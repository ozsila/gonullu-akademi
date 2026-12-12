import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { pool, query } from '../src/db.js';
import { gonderilenler } from '../src/lib/eposta.js';
import {
  veritabaniniSifirla, kurumOlustur, kullaniciOlustur, girisYap, dilimOlustur, uygulama, H, PNG, PDF, SIFRE,
} from './yardimci.js';

let app, kurumId, kurum2Id, yonetici, yonetici2;

beforeAll(async () => {
  await veritabaniniSifirla();
  app = uygulama();
  kurumId = await kurumOlustur('Kurum A');
  kurum2Id = await kurumOlustur('Kurum B');
  yonetici = await kullaniciOlustur('kurum_yoneticisi', { kurumId, ad: 'Yonetici A' });
  yonetici2 = await kullaniciOlustur('kurum_yoneticisi', { kurumId: kurum2Id, ad: 'Yonetici B' });
});
afterAll(async () => { await pool.end(); });

describe('Kayıt, giriş ve kurum onayı', () => {
  it('öğrenci kaydı onay bekler; onaysız giriş yapılamaz; şifre Argon2id ile saklanır', async () => {
    const r = await request(app).post('/api/kimlik/kayit/ogrenci').set(H).send({
      ad: 'Ediba', soyad: 'Uslu', eposta: 'ediba@test.local', sifre: 'GucluSifre2026', sinav_turu: 'LGS', sinif: '8. Sınıf', kurum_id: kurumId, kvkk_onay: true,
    });
    expect(r.status).toBe(201);
    const { rows } = await query(`SELECT hesap_durumu, sifre_hash FROM kullanicilar WHERE eposta='ediba@test.local'`);
    expect(rows[0].hesap_durumu).toBe('beklemede');
    expect(rows[0].sifre_hash.startsWith('$argon2id$')).toBe(true);
    expect(rows[0].sifre_hash).not.toContain('GucluSifre2026');

    const g = await request(app).post('/api/kimlik/giris').set(H).send({ eposta: 'ediba@test.local', sifre: 'GucluSifre2026' });
    expect(g.status).toBe(403);
    expect(g.body.kod).toBe('HESAP_BEKLEMEDE');
    expect(g.headers['set-cookie']).toBeUndefined();
  });

  it('kurum yöneticisi kendi öğrencisini onaylar, başka kurumun yöneticisi onaylayamaz', async () => {
    const id = (await query(`SELECT kullanici_id FROM kullanicilar WHERE eposta='ediba@test.local'`)).rows[0].kullanici_id;
    const baskaKurum = await girisYap(app, yonetici2.eposta);
    expect((await baskaKurum.patch(`/api/kurum/ogrenciler/${id}`).set(H).send({ hesap_durumu: 'aktif' })).status).toBe(404);
    const ajan = await girisYap(app, yonetici.eposta);
    const r = await ajan.patch(`/api/kurum/ogrenciler/${id}`).set(H).send({ hesap_durumu: 'aktif' });
    expect(r.status).toBe(200);
    const g = await request(app).post('/api/kimlik/giris').set(H).send({ eposta: 'ediba@test.local', sifre: 'GucluSifre2026' });
    expect(g.status).toBe(200);
    expect(g.body.kullanici.gorunen_ad).toBe('Ediba U.');
    const cerez = g.headers['set-cookie'][0];
    expect(cerez).toMatch(/HttpOnly/i);
    expect(cerez).toMatch(/SameSite=Strict/i);
  });

  it('form doğrulaması, tekrar eden e-posta ve hatalı giriş', async () => {
    const zayif = await request(app).post('/api/kimlik/kayit/bagisci').set(H).send({ ad_soyad: 'Ali Veli', eposta: 'x', sifre: '123', kvkk_onay: true });
    expect(zayif.status).toBe(400);
    expect(zayif.body.alanlar.eposta).toBeTruthy();
    expect(zayif.body.alanlar.sifre).toBeTruthy();
    const tekrar = await request(app).post('/api/kimlik/kayit/bagisci').set(H).send({ ad_soyad: 'Ali Veli', eposta: 'ediba@test.local', sifre: 'GucluSifre2026', kvkk_onay: true });
    expect(tekrar.status).toBe(409);
    const hatali = await request(app).post('/api/kimlik/giris').set(H).send({ eposta: 'ediba@test.local', sifre: 'yanlis-sifre-1' });
    expect(hatali.status).toBe(401);
  });

  it('şifremi unuttum → sıfırlama bağlantısı ile yeni şifre ve eski oturumların geçersizleşmesi', async () => {
    const ajan = await girisYap(app, 'ediba@test.local', 'GucluSifre2026');
    await request(app).post('/api/kimlik/sifremi-unuttum').set(H).send({ eposta: 'ediba@test.local' }).expect(200);
    const token = gonderilenler.at(-1).metin.match(/token=([\w-]+)/)[1];
    await request(app).post('/api/kimlik/sifre-sifirla').set(H).send({ token, sifre: 'YeniSifre2026x' }).expect(200);
    expect((await ajan.get('/api/kimlik/ben')).status).toBe(401); // eski JWT geçersiz
    await request(app).post('/api/kimlik/sifre-sifirla').set(H).send({ token, sifre: 'YeniSifre2026y' }).expect(400); // tek kullanımlık
    await girisYap(app, 'ediba@test.local', 'YeniSifre2026x');
  });
});

describe('Güvenlik ve rol bazlı erişim', () => {
  it('kimliksiz 401, yanlış rol 403, CSRF başlığı olmadan 403', async () => {
    expect((await request(app).get('/api/kurum/ozet')).status).toBe(401);
    const o = await kullaniciOlustur('ogrenci', { kurumId });
    const ajan = await girisYap(app, o.eposta);
    expect((await ajan.get('/api/kurum/ozet')).status).toBe(403);
    expect((await ajan.get('/api/takvim')).status).toBe(403);
    expect((await ajan.post('/api/kitaplar').set(H)).status).toBe(403);
    expect((await ajan.post('/api/egitmenler/hizli-eslestir').send({ brans: 'Matematik' })).status).toBe(403);
  });

  it('pasif yapılan hesabın oturumu anında geçersiz olur', async () => {
    const o = await kullaniciOlustur('ogrenci', { kurumId });
    const ajan = await girisYap(app, o.eposta);
    expect((await ajan.get('/api/kimlik/ben')).status).toBe(200);
    const y = await girisYap(app, yonetici.eposta);
    await y.patch(`/api/kurum/ogrenciler/${o.id}`).set(H).send({ hesap_durumu: 'pasif' }).expect(200);
    expect((await ajan.get('/api/kimlik/ben')).status).toBe(401);
  });
});

describe('Gönüllü eğitmen başvurusu ve doğrulama', () => {
  it('belge türü içerikten doğrulanır; doğrulanmadan aramada görünmez; doğrulanınca görünür', async () => {
    const alanlar = { ad_soyad: 'Deniz Koç', eposta: 'deniz@test.local', sifre: 'GucluSifre2026', universite_kurum: 'Test Üniversitesi', belge_turu: 'ogrenci_belgesi', uzmanlik_alani: 'İngilizce', branslar: JSON.stringify(['Matematik']), seviyeler: JSON.stringify(['TYT']), haftalik_musaitlik: 'Hafta içi akşam', adli_sicil_beyan: 'true', kvkk_onay: 'true' };
    const kotu = request(app).post('/api/kimlik/kayit/egitmen').set(H);
    for (const [k, v] of Object.entries(alanlar)) kotu.field(k, v);
    const r1 = await kotu.attach('kimlik_belgesi', Buffer.from('#!/bin/sh\necho kotu amacli dosya'), 'belge.pdf').attach('adli_sicil', PDF, 'sicil.pdf');
    expect(r1.status).toBe(400);
    expect(r1.body.kod).toBe('DOSYA_TURU');

    const iyi = request(app).post('/api/kimlik/kayit/egitmen').set(H);
    for (const [k, v] of Object.entries(alanlar)) iyi.field(k, v);
    const r2 = await iyi.attach('kimlik_belgesi', PDF, 'belge.pdf').attach('adli_sicil', PDF, 'sicil.pdf');
    expect(r2.status).toBe(201);
    const id = (await query(`SELECT kullanici_id FROM kullanicilar WHERE eposta='deniz@test.local'`)).rows[0].kullanici_id;
    await dilimOlustur(id, 600);

    const ogr = await kullaniciOlustur('ogrenci', { kurumId, sinav: 'TYT' });
    const oa = await girisYap(app, ogr.eposta);
    const ara1 = await oa.get('/api/egitmenler?sinav_turu=TYT');
    expect(ara1.body.egitmenler.find((e) => e.egitmen_id === id)).toBeUndefined();

    const y = await girisYap(app, yonetici.eposta);
    const detay = await y.get(`/api/kurum/egitmenler/${id}`);
    expect(detay.body.egitmen.belgeler).toHaveLength(2);
    const belge = await y.get(`/api/kurum/belgeler/${detay.body.egitmen.belgeler[0].belge_id}`);
    expect(belge.status).toBe(200);
    expect(belge.headers['content-type']).toBe('application/pdf');
    expect((await oa.get(`/api/kurum/belgeler/${detay.body.egitmen.belgeler[0].belge_id}`)).status).toBe(403);

    // Yalnızca belge doğrulandı, adli sicil beklemede → hâlâ pasif
    await y.patch(`/api/kurum/egitmenler/${id}/dogrulama`).set(H).send({ belge_dogrulama: 'dogrulandi', adli_sicil_durumu: 'beklemede' }).expect(200);
    expect((await query('SELECT hesap_durumu FROM kullanicilar WHERE kullanici_id=$1', [id])).rows[0].hesap_durumu).toBe('beklemede');
    await y.patch(`/api/kurum/egitmenler/${id}/dogrulama`).set(H).send({ belge_dogrulama: 'dogrulandi', adli_sicil_durumu: 'dogrulandi' }).expect(200);
    const ara2 = await oa.get('/api/egitmenler?sinav_turu=TYT');
    const kart = ara2.body.egitmenler.find((e) => e.egitmen_id === id);
    expect(kart.gorunen_ad).toBe('Deniz K.');
    expect(JSON.stringify(ara2.body)).not.toContain('deniz@test.local');
  });
});

describe('Müsaitlik, rezervasyon, çakışma ve iptal kuralları', () => {
  let egitmen, ea, o1, o2, a1, a2;
  beforeAll(async () => {
    egitmen = await kullaniciOlustur('egitmen', { ad: 'Ahmet Yılmaz', branslar: ['Matematik', 'Geometri'] });
    ea = await girisYap(app, egitmen.eposta);
    o1 = await kullaniciOlustur('ogrenci', { kurumId, ad: 'Ayşe Kara', sinav: 'TYT' });
    o2 = await kullaniciOlustur('ogrenci', { kurumId, ad: 'Mehmet Ak', sinav: 'TYT' });
    a1 = await girisYap(app, o1.eposta);
    a2 = await girisYap(app, o2.eposta);
  });

  it('eğitmen 60 dakikalık dilim ve haftalık tekrar ekler; çakışan dilim reddedilir', async () => {
    const an = new Date(Date.now() + 3 * 86_400_000); an.setUTCMinutes(0, 0, 0);
    const r = await ea.post('/api/takvim').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: an.toISOString() });
    expect(r.status).toBe(201);
    const cak = await ea.post('/api/takvim').set(H).send({ brans_adi: 'Geometri', baslangic_zamani: new Date(an.getTime() + 30 * 60_000).toISOString() });
    expect(cak.status).toBe(409);
    const brans = await ea.post('/api/takvim').set(H).send({ brans_adi: 'Fizik', baslangic_zamani: new Date(an.getTime() + 5 * 3600_000).toISOString() });
    expect(brans.status).toBe(400);
    const h = await ea.post('/api/takvim/haftalik').set(H).send({ brans_adi: 'Geometri', gunler: [1, 3, 5], saatler: ['18:00', '19:00'], hafta_sayisi: 2 });
    expect(h.status).toBe(201);
    expect(h.body.eklenen).toBeGreaterThan(5);
    const g = await ea.patch(`/api/takvim/${r.body.dilim.takvim_id}`).set(H).send({ brans_adi: 'Geometri', baslangic_zamani: an.toISOString() });
    expect(g.status).toBe(200);
  });

  it('aynı saat dilimine eş zamanlı iki rezervasyondan yalnızca biri kabul edilir', async () => {
    const d = await dilimOlustur(egitmen.id, 24 * 60 + 7);
    const [r1, r2] = await Promise.all([
      a1.post('/api/oturumlar').set(H).send({ takvim_id: d.takvim_id }),
      a2.post('/api/oturumlar').set(H).send({ takvim_id: d.takvim_id }),
    ]);
    const durumlar = [r1.status, r2.status].sort();
    expect(durumlar).toEqual([201, 409]);
    const { rows } = await query(`SELECT count(*)::int AS n FROM etut_oturumlari WHERE takvim_id=$1 AND oturum_durumu<>'iptal'`, [d.takvim_id]);
    expect(rows[0].n).toBe(1);
    // Eğitmene ve öğrenciye bildirim gönderildi
    const b = await query(`SELECT count(*)::int AS n FROM bildirimler WHERE kullanici_id=$1 AND tur='randevu_olusturuldu'`, [egitmen.id]);
    expect(b.rows[0].n).toBeGreaterThan(0);
  });

  it('öğrenci aynı saatte ikinci etüt alamaz', async () => {
    const e2 = await kullaniciOlustur('egitmen', { branslar: ['Matematik'] });
    const d1 = await dilimOlustur(egitmen.id, 48 * 60 + 11);
    const d2 = await dilimOlustur(e2.id, 48 * 60 + 41);
    expect((await a1.post('/api/oturumlar').set(H).send({ takvim_id: d1.takvim_id })).status).toBe(201);
    const r = await a1.post('/api/oturumlar').set(H).send({ takvim_id: d2.takvim_id });
    expect(r.status).toBe(409);
    expect(r.body.kod).toBe('OGRENCI_CAKISMA');
  });

  it('eğitmen onaylı randevuyu 6 saatten az kala iptal edemez; öğrenci edebilir ve dilim boşalır', async () => {
    const d = await dilimOlustur(egitmen.id, 3 * 60 + 13);
    const r = await a2.post('/api/oturumlar').set(H).send({ takvim_id: d.takvim_id });
    const id = r.body.oturum_id;
    await ea.post(`/api/oturumlar/${id}/onayla`).set(H).expect(200);
    const iptal = await ea.post(`/api/oturumlar/${id}/iptal`).set(H).send({ neden: 'Acil durum' });
    expect(iptal.status).toBe(409);
    expect(iptal.body.kod).toBe('IPTAL_SURESI');
    await a2.post(`/api/oturumlar/${id}/iptal`).set(H).send({ neden: 'Hastayım' }).expect(200);
    expect((await query('SELECT rezerve_durumu FROM musaitlik_takvimi WHERE takvim_id=$1', [d.takvim_id])).rows[0].rezerve_durumu).toBe(false);
    // 6 saatten fazla varken eğitmen iptali serbest
    const d2 = await dilimOlustur(egitmen.id, 10 * 60 + 17);
    const r2 = await a2.post('/api/oturumlar').set(H).send({ takvim_id: d2.takvim_id });
    await ea.post(`/api/oturumlar/${r2.body.oturum_id}/onayla`).set(H).expect(200);
    await ea.post(`/api/oturumlar/${r2.body.oturum_id}/iptal`).set(H).send({ neden: 'Sınavım var' }).expect(200);
  });

  it('eğitmenin gördüğü randevularda öğrencinin soyadı yalnızca baş harfle yer alır', async () => {
    const r = await ea.get('/api/oturumlar');
    const metin = JSON.stringify(r.body);
    expect(metin).toContain('Ayşe K.');
    expect(metin).not.toContain('Kara');
    expect(metin).not.toContain(o1.eposta);
  });

  it('Hızlı Eşleş uygun eğitmeni bulur; bulamazsa açıklayıcı mesaj verir', async () => {
    const r = await a2.post('/api/egitmenler/hizli-eslestir').set(H).send({ brans: 'Geometri' });
    expect(r.status).toBe(200);
    expect(r.body.egitmen.gorunen_ad).toBe('Ahmet Y.');
    expect(r.body.dilimler.length).toBeGreaterThan(0);
    const yok = await a2.post('/api/egitmenler/hizli-eslestir').set(H).send({ brans: 'Felsefe' });
    expect(yok.status).toBe(404);
    expect(yok.body.kod).toBe('ESLESME_YOK');
    expect(yok.body.hata).toContain('Felsefe');
  });

  it('değerlendirme yalnızca tamamlanmış oturum için ve kişi başı bir kez yapılır', async () => {
    const d = await dilimOlustur(egitmen.id, 30 * 60 + 23);
    const r = await a1.post('/api/oturumlar').set(H).send({ takvim_id: d.takvim_id });
    const id = r.body.oturum_id;
    const once = await a1.post(`/api/oturumlar/${id}/degerlendir`).set(H).send({ puan: 5, verimlilik: 5 });
    expect(once.status).toBe(409);
    await query(`UPDATE etut_oturumlari SET oturum_durumu='tamamlandi', baslama_zamani=now()-interval '60 minutes', bitis_zamani=now() WHERE oturum_id=$1`, [id]);
    expect((await a1.post(`/api/oturumlar/${id}/degerlendir`).set(H).send({ puan: 6, verimlilik: 5 })).status).toBe(400);
    expect((await a1.post(`/api/oturumlar/${id}/degerlendir`).set(H).send({ puan: 5, verimlilik: 4, aciklama: 'Çok verimli' })).status).toBe(201);
    expect((await a1.post(`/api/oturumlar/${id}/degerlendir`).set(H).send({ puan: 4, verimlilik: 4 })).status).toBe(409);
    expect((await ea.post(`/api/oturumlar/${id}/degerlendir`).set(H).send({ puan: 5, verimlilik: 5 })).status).toBe(201);
    expect((await a2.post(`/api/oturumlar/${id}/degerlendir`).set(H).send({ puan: 5, verimlilik: 5 })).status).toBe(404);
    const gb = await ea.get('/api/oturumlar/geri-bildirim/hakkimda');
    expect(gb.body.ortalama_puan).toBe(5);
    expect(gb.body.geri_bildirimler[0].ogrenci).toBe('Ayşe K.');
  });

  it('mesajlaşma: yalnızca eşleşmiş kişilerle; kişisel iletişim bilgisi filtrelenir', async () => {
    const yabanci = await kullaniciOlustur('egitmen');
    expect((await a1.post(`/api/mesajlar/${yabanci.id}`).set(H).send({ icerik: 'merhaba' })).status).toBe(403);
    const ok = await a1.post(`/api/mesajlar/${egitmen.id}`).set(H).send({ icerik: 'Hocam türev konusunu tekrar edebilir miyiz?' });
    expect(ok.status).toBe(201);
    for (const kotu of ['numaram 0532 123 45 67', 'instagram hesabım ayse_123', 'Atatürk Mahallesi Gül Sokak no: 5', 'mail at: ayse@gmail.com', 'yüz yüze buluşalım mı']) {
      const r = await a1.post(`/api/mesajlar/${egitmen.id}`).set(H).send({ icerik: kotu });
      expect(r.status, kotu).toBe(422);
      expect(r.body.kod).toBe('MESAJ_FILTRESI');
    }
    const log = await query(`SELECT count(*)::int AS n FROM denetim_kayitlari WHERE islem='mesaj_engellendi' AND kurum_id=$1`, [kurumId]);
    expect(log.rows[0].n).toBe(5);
    const liste = await ea.get(`/api/mesajlar/${o1.id}`);
    expect(liste.body.mesajlar).toHaveLength(1);
  });
});

describe('Ücretsiz kitap paylaşımı ve teslimat', () => {
  let bagisci, ba, ogr, oa, ya, kitapId;
  beforeAll(async () => {
    bagisci = await kullaniciOlustur('bagisci', { ad: 'Murat Demir' });
    ba = await girisYap(app, bagisci.eposta);
    ogr = await kullaniciOlustur('ogrenci', { kurumId, ad: 'Zeynep Aydın', sinav: 'LGS', sinif: '8. Sınıf' });
    oa = await girisYap(app, ogr.eposta);
    ya = await girisYap(app, yonetici.eposta);
  });
  const alanlar = { kitap_adi: 'LGS Matematik Soru Bankası', ders_adi: 'Matematik', sinif_sinav_turu: 'LGS', sinif: '8. Sınıf', kondisyon_durumu: 'yeni_gibi', cozum_durumu: 'cozumsuz' };

  it('kapak ve iç sayfa fotoğrafı zorunludur; yalnızca görsel kabul edilir', async () => {
    const r = ba.post('/api/kitaplar').set(H);
    for (const [k, v] of Object.entries(alanlar)) r.field(k, v);
    expect((await r.attach('kapak', PNG, 'kapak.png')).status).toBe(400);
    const r2 = ba.post('/api/kitaplar').set(H);
    for (const [k, v] of Object.entries(alanlar)) r2.field(k, v);
    expect((await r2.attach('kapak', PDF, 'kapak.png').attach('ic_sayfalar', PNG, 'ic.png')).status).toBe(400);
    const r3 = ba.post('/api/kitaplar').set(H);
    for (const [k, v] of Object.entries({ ...alanlar, cozum_durumu: 'cok_cozulmus' })) r3.field(k, v);
    expect((await r3.attach('kapak', PNG, 'k.png').attach('ic_sayfalar', PNG, 'i.png')).status).toBe(400);
  });

  it('ilan → kurum onayı → öğrenci talebi → adres onayı → gönderim → teslim', async () => {
    const r = ba.post('/api/kitaplar').set(H);
    for (const [k, v] of Object.entries(alanlar)) r.field(k, v);
    const olustur = await r.attach('kapak', PNG, 'kapak.png').attach('ic_sayfalar', PNG, 'ic1.png').attach('ic_sayfalar', PNG, 'ic2.png');
    expect(olustur.status).toBe(201);
    kitapId = olustur.body.kitap_id;
    expect((await request(app).get('/api/kitaplar')).body.kitaplar.find((k) => k.kitap_id === kitapId)).toBeUndefined();

    expect((await ya.patch(`/api/kurum/kitap-ilanlari/${kitapId}`).set(H).send({ karar: 'onayla' })).status).toBe(400);
    await ya.patch(`/api/kurum/kitap-ilanlari/${kitapId}`).set(H).send({ karar: 'onayla', kullanilabilirlik_onayi: true }).expect(200);
    const liste = await request(app).get('/api/kitaplar?sinav_turu=LGS&ders=Matematik&kondisyon=yeni_gibi');
    const kart = liste.body.kitaplar.find((k) => k.kitap_id === kitapId);
    expect(kart.kapak).toMatch(/^\/uploads\/kitaplar\/.+\.png$/);
    expect(kart.ic_sayfalar).toHaveLength(2);
    expect((await request(app).get(kart.kapak)).status).toBe(200);
    expect((await request(app).get('/api/kitaplar?sinav_turu=AYT')).body.kitaplar.find((k) => k.kitap_id === kitapId)).toBeUndefined();

    const talep = await oa.post(`/api/kitaplar/${kitapId}/talep`).set(H).send({});
    expect(talep.status).toBe(201);
    const ogr2 = await girisYap(app, (await kullaniciOlustur('ogrenci', { kurumId })).eposta);
    expect((await ogr2.post(`/api/kitaplar/${kitapId}/talep`).set(H).send({})).status).toBe(409);
    expect((await ba.delete(`/api/kitaplar/${kitapId}`).set(H)).status).toBe(409);

    const talepId = talep.body.talep_id;
    const kt = await ya.get('/api/talepler/kurum');
    const t = kt.body.talepler.find((x) => x.talep_id === talepId);
    expect(t.ogrenci).toBe('Zeynep A.');
    expect(t.bagisci.eposta).toBe(bagisci.eposta);
    // Bağışçı öğrenciyi göremez
    const bt = await ba.get('/api/kitaplar/benim');
    expect(JSON.stringify(bt.body)).not.toContain('Zeynep');
    expect(bt.body.talepler[0].teslimat_adresi).toBeNull();

    expect((await ya.patch(`/api/talepler/${talepId}/durum`).set(H).send({ teslimat_durumu: 'teslim_edildi' })).status).toBe(409);
    expect((await ya.patch(`/api/talepler/${talepId}/durum`).set(H).send({ teslimat_durumu: 'adres_onaylandi' })).status).toBe(400);
    await ya.patch(`/api/talepler/${talepId}/durum`).set(H).send({ teslimat_durumu: 'adres_onaylandi', teslimat_adresi: 'Kurum teslim noktası' }).expect(200);
    expect((await ba.get('/api/kitaplar/benim')).body.talepler[0].teslimat_adresi).toBe('Kurum teslim noktası');
    await ba.patch(`/api/talepler/${talepId}/durum`).set(H).send({ teslimat_durumu: 'yolda' }).expect(200);
    await ya.patch(`/api/talepler/${talepId}/durum`).set(H).send({ teslimat_durumu: 'teslim_edildi' }).expect(200);
    expect((await yonetici2Ajan()).status).toBe(404);
    const benim = await oa.get('/api/talepler/benim');
    expect(benim.body.talepler[0].teslimat_durumu).toBe('teslim_edildi');
    const bild = await query(`SELECT count(*)::int AS n FROM bildirimler WHERE kullanici_id=$1 AND tur='kitap_teslimat'`, [ogr.id]);
    expect(bild.rows[0].n).toBe(3);

    async function yonetici2Ajan() {
      const y2 = await girisYap(app, yonetici2.eposta);
      return y2.patch(`/api/talepler/${talepId}/durum`).set(H).send({ teslimat_durumu: 'reddedildi' });
    }
  });

  it('bağışçı ilanını güncelleyebilir (yeniden incelemeye düşer) ve talepsiz ilanı silebilir', async () => {
    const r = ba.post('/api/kitaplar').set(H);
    for (const [k, v] of Object.entries({ ...alanlar, kitap_adi: 'Silinecek Kitap' })) r.field(k, v);
    const { body } = await r.attach('kapak', PNG, 'k.png').attach('ic_sayfalar', PNG, 'i.png');
    const g = ba.put(`/api/kitaplar/${body.kitap_id}`).set(H);
    for (const [k, v] of Object.entries({ ...alanlar, kitap_adi: 'Güncellenen Kitap', kondisyon_durumu: 'cok_iyi' })) g.field(k, v);
    expect((await g).status).toBe(200);
    expect((await query('SELECT kitap_adi, ilan_durumu FROM kitaplar WHERE kitap_id=$1', [body.kitap_id])).rows[0]).toEqual({ kitap_adi: 'Güncellenen Kitap', ilan_durumu: 'onay_bekliyor' });
    await ba.delete(`/api/kitaplar/${body.kitap_id}`).set(H).expect(200);
  });
});

describe('Kurum paneli ve herkese açık uçlar', () => {
  it('özet, metrikler ve denetim kayıtları yalnızca kendi kurumunu kapsar', async () => {
    const y = await girisYap(app, yonetici.eposta);
    const ozet = await y.get('/api/kurum/ozet');
    expect(ozet.status).toBe(200);
    expect(ozet.body.toplam_ogrenci).toBeGreaterThan(0);
    const m = await y.get('/api/kurum/metrikler');
    expect(m.body.etut_hedefi.hedef_dakika).toBe(480);
    expect(m.body.kitap_hedefi.hedef).toBe(500);
    expect(m.body.memnuniyet_hedefi.hedef).toBe(4.5);
    const d = await y.get('/api/kurum/denetim');
    expect(d.body.kayitlar.length).toBeGreaterThan(0);
    const y2 = await girisYap(app, yonetici2.eposta);
    const d2 = await y2.get('/api/kurum/denetim?islem=mesaj_engellendi');
    expect(d2.body.kayitlar).toHaveLength(0);
  });

  it('istatistikler gerçek sayımlardır; iletişim formu kaydedilir; bilinmeyen uç 404', async () => {
    const s = await request(app).get('/api/genel/istatistikler');
    expect(s.body).toHaveProperty('demo', false);
    expect(typeof s.body.aktif_egitmen).toBe('number');
    await request(app).post('/api/genel/iletisim').set(H).send({ ad_soyad: 'Ziyaretçi', eposta: 'z@test.local', konu: 'Gönüllülük', mesaj: 'Nasıl gönüllü olabilirim?', kvkk_onay: true }).expect(201);
    expect((await request(app).get('/api/olmayan')).status).toBe(404);
    const k = await request(app).get('/api/genel/kurumlar');
    expect(k.body.kurumlar[0]).not.toHaveProperty('acik_adres');
  });
});

export { SIFRE };
