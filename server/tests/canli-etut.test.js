import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { io as istemci } from 'socket.io-client';
import request from 'supertest';
import { pool, query } from '../src/db.js';
import { mesajiDenetle } from '../src/lib/mesajFiltresi.js';
import { oturumBitir } from '../src/lib/etut.js';
import { veritabaniniSifirla, kurumOlustur, kullaniciOlustur, girisYap, canliSunucu, H } from './yardimci.js';

let s, ogr, egt, yon, yabanci, oturumId, cerezler = {};

function baglan(cerez) {
  return new Promise((coz, red) => {
    const c = istemci(`http://localhost:${s.port}`, { extraHeaders: { cookie: cerez }, transports: ['websocket'], forceNew: true });
    c.on('connect', () => coz(c));
    c.on('connect_error', red);
  });
}
const emitAck = (c, ad, veri) => new Promise((r) => c.emit(ad, veri, r));
const bekle = (c, ad, ms = 2000) => new Promise((coz, red) => {
  const t = setTimeout(() => red(new Error(`${ad} olayı gelmedi`)), ms);
  c.once(ad, (v) => { clearTimeout(t); coz(v); });
});

beforeAll(async () => {
  await veritabaniniSifirla();
  s = await canliSunucu();
  const kurum = await kurumOlustur();
  const kurum2 = await kurumOlustur('Diğer');
  ogr = await kullaniciOlustur('ogrenci', { kurumId: kurum, ad: 'Ediba Uslu', sinav: 'LGS', sinif: '8. Sınıf' });
  egt = await kullaniciOlustur('egitmen', { ad: 'Ahmet Yılmaz' });
  yon = await kullaniciOlustur('kurum_yoneticisi', { kurumId: kurum });
  yabanci = await kullaniciOlustur('kurum_yoneticisi', { kurumId: kurum2 });
  const t = await query(`INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani, rezerve_durumu) VALUES ($1,'Matematik', now() - interval '2 minutes', true) RETURNING takvim_id`, [egt.id]);
  oturumId = (await query(`INSERT INTO etut_oturumlari (ogrenci_id, egitmen_id, takvim_id, oturum_durumu) VALUES ($1,$2,$3,'onaylandi') RETURNING oturum_id`, [ogr.id, egt.id, t.rows[0].takvim_id])).rows[0].oturum_id;
  for (const [ad, k] of Object.entries({ ogr, egt, yon, yabanci })) cerezler[ad] = (await girisYap(s.app, k.eposta)).cerez;
});
afterAll(async () => { await s.kapat(); await pool.end(); });

describe('Canlı etüt odası (Socket.io)', () => {
  let co, ce, cy;

  it('kimliksiz bağlantı reddedilir', async () => {
    await expect(baglan('ga_oturum=gecersiz')).rejects.toThrow();
  });

  it('site ayrı alan adındayken: kısa ömürlü anahtarla çerezsiz bağlanılır; anahtar oturum yerine geçmez', async () => {
    expect((await request(s.app).get('/api/kimlik/soket-anahtari')).status).toBe(401);
    const r = await request(s.app).get('/api/kimlik/soket-anahtari').set('Cookie', cerezler.ogr);
    expect(r.status).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    const anahtarla = (auth) => new Promise((coz, red) => {
      const c = istemci(`http://localhost:${s.port}`, { auth, transports: ['websocket'], forceNew: true });
      c.on('connect', () => coz(c));
      c.on('connect_error', red);
    });
    const c = await anahtarla({ anahtar: r.body.anahtar });
    expect(c.connected).toBe(true);
    c.close();
    await expect(anahtarla({ anahtar: 'sahte.anahtar.degeri' })).rejects.toThrow();
    // Bağlantı anahtarı oturum çerezi olarak kullanılamaz
    expect((await request(s.app).get('/api/kimlik/ben').set('Cookie', `ga_oturum=${r.body.anahtar}`)).status).toBe(401);
    // Oturum tokenı da bağlantı anahtarı olarak kabul edilmez
    await expect(anahtarla({ anahtar: cerezler.ogr.split('=')[1] })).rejects.toThrow();
  });

  it('“Derse Katıl” ile 60:00 geri sayım başlar ve sunucu bitiş zamanını belirler', async () => {
    co = await baglan(cerezler.ogr);
    const a = await emitAck(co, 'oturum:katil', { oturum_id: oturumId });
    expect(a.tamam).toBe(true);
    expect(a.rol).toBe('ogrenci');
    const kalanDk = (a.bitis_zamani - a.sunucu_zamani) / 60_000;
    expect(kalanDk).toBeGreaterThan(59.9);
    expect(kalanDk).toBeLessThanOrEqual(60);
    const { rows } = await query('SELECT oturum_durumu FROM etut_oturumlari WHERE oturum_id=$1', [oturumId]);
    expect(rows[0].oturum_durumu).toBe('devam_ediyor');
    ce = await baglan(cerezler.egt);
    const b = await emitAck(ce, 'oturum:katil', { oturum_id: oturumId });
    expect(b.bitis_zamani).toBe(a.bitis_zamani); // ikinci katılımcı sayacı sıfırlamaz
  });

  it('yetkisiz kullanıcı (başka kurumun yöneticisi) odaya giremez', async () => {
    const c = await baglan(cerezler.yabanci);
    const a = await emitAck(c, 'oturum:katil', { oturum_id: oturumId });
    expect(a.hata).toBeTruthy();
    c.close();
  });

  it('beyaz tahta çizimleri iki tarafta eş zamanlı görünür (gecikme < 150 ms)', async () => {
    const gecikmeler = [];
    for (let i = 0; i < 30; i++) {
      const gel = bekle(ce, 'tahta:baslat');
      const t0 = performance.now();
      co.emit('tahta:baslat', { id: `c${i}`, arac: 'kalem', renk: '#1677C8', kalinlik: 4, noktalar: [[10, 10], [20 + i, 30]] });
      const c = await gel;
      gecikmeler.push(performance.now() - t0);
      expect(c.id).toBe(`c${i}`);
    }
    const gel2 = bekle(co, 'tahta:ekle');
    ce.emit('tahta:baslat', { id: 'e1', arac: 'dikdortgen', renk: '#D94B4B', kalinlik: 3, noktalar: [[100, 100]] });
    await new Promise((r) => setTimeout(r, 30));
    ce.emit('tahta:ekle', { id: 'e1', noktalar: [[300, 200]] });
    expect((await gel2).noktalar).toEqual([[300, 200]]);
    gecikmeler.sort((a, b) => a - b);
    const p95 = gecikmeler[Math.floor(gecikmeler.length * 0.95)];
    console.log(`[ölçüm] tahta gecikmesi p50=${gecikmeler[15].toFixed(1)}ms p95=${p95.toFixed(1)}ms`);
    expect(p95).toBeLessThan(150);
  });

  it('kurum gözlemcisi tahtayı ve sohbeti izler ama yazamaz/çizemez; sonradan gelen tahtanın tamamını alır', async () => {
    cy = await baglan(cerezler.yon);
    const a = await emitAck(cy, 'oturum:katil', { oturum_id: oturumId });
    expect(a.rol).toBe('gozlemci');
    expect(a.cizimler.length).toBe(31);
    let geldi = false;
    co.once('tahta:baslat', () => { geldi = true; });
    cy.emit('tahta:baslat', { id: 'g1', arac: 'kalem', renk: '#000000', kalinlik: 2, noktalar: [[1, 1]] });
    const s2 = await emitAck(cy, 'sohbet:gonder', { icerik: 'merhaba' });
    expect(s2.hata).toBeTruthy();
    await new Promise((r) => setTimeout(r, 150));
    expect(geldi).toBe(false);
  });

  it('sohbet gerçek zamanlıdır, kaydedilir ve kişisel iletişim bilgisi filtrelenir', async () => {
    const gel = Promise.all([bekle(ce, 'sohbet:mesaj'), bekle(cy, 'sohbet:mesaj')]);
    const a = await emitAck(co, 'sohbet:gonder', { icerik: 'Hocam bu soruyu anlamadım' });
    expect(a.tamam).toBe(true);
    const [m1, m2] = await gel;
    expect(m1.icerik).toBe('Hocam bu soruyu anlamadım');
    expect(m2.gonderen_ad).toBe('Ediba U.');
    await new Promise((r) => setTimeout(r, 450));
    const f = await emitAck(co, 'sohbet:gonder', { icerik: 'whatsapptan yazar mısınız 05321234567' });
    expect(f.filtre).toBe(true);
    const { rows } = await query('SELECT count(*)::int AS n FROM mesajlar WHERE oturum_id=$1', [oturumId]);
    expect(rows[0].n).toBe(1);
  });

  it('kullanıcı yalnızca kendi çizimini geri alabilir; tahta temizlenebilir', async () => {
    let silindi = null;
    co.once('tahta:sil', (v) => { silindi = v; });
    co.emit('tahta:geri-al', { id: 'e1' }); // eğitmenin çizimi – öğrenci geri alamaz
    await new Promise((r) => setTimeout(r, 100));
    expect(silindi).toBeNull();
    const gel = bekle(co, 'tahta:sil');
    ce.emit('tahta:geri-al', { id: 'e1' });
    expect((await gel).id).toBe('e1');
    const t = bekle(co, 'tahta:temizlendi');
    ce.emit('tahta:temizle');
    await t;
  });

  it('WebRTC sinyalleri yalnızca diğer katılımcıya iletilir (gözlemciye değil)', async () => {
    let gozlemciAldi = false;
    cy.once('rtc:sinyal', () => { gozlemciAldi = true; });
    const gel = bekle(ce, 'rtc:sinyal');
    co.emit('rtc:sinyal', { tur: 'offer', sdp: 'v=0' });
    expect((await gel).veri.tur).toBe('offer');
    await new Promise((r) => setTimeout(r, 100));
    expect(gozlemciAldi).toBe(false);
  });

  it('medya:durum ekran paylaşımı bilgisini odadaki katılımcılara iletir', async () => {
    const gelAcik = bekle(co, 'oturum:katilimcilar');
    ce.emit('medya:durum', { kamera: true, mikrofon: true, dusuk_bant: false, ekran_paylasimi: true });
    const listeAcik = await gelAcik;
    expect(listeAcik.find((k) => k.kullanici_id === egt.id)?.medya?.ekran_paylasimi).toBe(true);

    const gelKapali = bekle(co, 'oturum:katilimcilar');
    ce.emit('medya:durum', { kamera: true, mikrofon: true, dusuk_bant: false, ekran_paylasimi: false });
    const listeKapali = await gelKapali;
    expect(listeKapali.find((k) => k.kullanici_id === egt.id)?.medya?.ekran_paylasimi).toBe(false);
  });

  it('süre dolunca oturum otomatik sonlanır: durum tamamlandı, tahta kaydı ve bildirim', async () => {
    co.emit('tahta:baslat', { id: 'son', arac: 'daire', renk: '#16A36A', kalinlik: 3, noktalar: [[500, 500], [600, 600]] });
    await new Promise((r) => setTimeout(r, 100));
    const gel = Promise.all([bekle(co, 'oturum:bitti'), bekle(ce, 'oturum:bitti')]);
    await oturumBitir(oturumId, 'sure_doldu'); // zamanlayıcının çağırdığı fonksiyon
    const [b] = await gel;
    expect(b.neden).toBe('sure_doldu');
    const { rows } = await query('SELECT oturum_durumu, tahta_kayit_url, bitis_zamani FROM etut_oturumlari WHERE oturum_id=$1', [oturumId]);
    expect(rows[0].oturum_durumu).toBe('tamamlandi');
    expect(rows[0].tahta_kayit_url).toBe(`ozel/tahta/oturum-${oturumId}.json`);
    const bild = await query(`SELECT count(*)::int AS n FROM bildirimler WHERE tur='etut_tamamlandi'`);
    expect(bild.rows[0].n).toBe(2);
    const y = await girisYap(s.app, yon.eposta);
    const det = await y.get(`/api/kurum/etutler/${oturumId}`);
    expect(det.body.tahta.cizimler.map((c) => c.id)).toEqual(['son']);
    expect(det.body.sohbet).toHaveLength(1);
    // Tamamlanan oturuma tekrar katılım ve çizim yapılamaz
    const a = await emitAck(co, 'oturum:katil', { oturum_id: oturumId });
    expect(a.hata).toMatch(/tamamlandı/);
    // Değerlendirme artık mümkün
    const oa = await girisYap(s.app, ogr.eposta);
    await oa.post(`/api/oturumlar/${oturumId}/degerlendir`).set(H).send({ puan: 5, verimlilik: 5 }).expect(201);
    for (const c of [co, ce, cy]) c.close();
  });
});

describe('Mesaj filtresi', () => {
  it.each([
    ['0 532 123 45 67', 'telefon'], ['+90 532 1234567', 'telefon'], ['ayse.k@hotmail.com', 'eposta'],
    ['insta: @ayse.k', 'sosyal_medya'], ['https://example.com', 'baglanti'], ['Çiçek Mah. Lale Sk. No:4', 'adres'],
    ['telefonunu verir misin', 'kisisel_iletisim_talebi'],
  ])('“%s” → %s', (m, neden) => {
    const d = mesajiDenetle(m);
    expect(d.uygun).toBe(false);
    expect(d.nedenler).toContain(neden);
  });
  it.each(['x² + 3x = 10 denklemini çözelim', 'Dairenin alanı πr² olur', 'Cevap 1250 mi?', 'Paragraftaki ana fikir nedir?', '2023 yılında 4 soru çıkmıştı'])('normal ders mesajı geçer: %s', (m) => {
    expect(mesajiDenetle(m).uygun).toBe(true);
  });
});
