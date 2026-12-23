import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { pool, query } from '../src/db.js';
import { dakikalikGorevler } from '../src/gorevler.js';
import {
  veritabaniniSifirla, kurumOlustur, kullaniciOlustur, girisYap, uygulama, H,
} from './yardimci.js';

let app, kurumA, kurumB;
let ogr, ogr2, egtUygun1, egtUygun2, egtFarkliBrans, egtFarkliSeviye, egtOnaysiz, yonA, yonB, bagisci;

/** Gelecekte tam saat başı (UTC ve İstanbul saati tam saat başıdır) */
function saatBasi(saatSonra) {
  const t = new Date(Date.now() + saatSonra * 3_600_000);
  t.setUTCMinutes(0, 0, 0);
  if (t.getTime() < Date.now() + 25 * 60_000) t.setUTCHours(t.getUTCHours() + 1);
  return t;
}

beforeAll(async () => {
  await veritabaniniSifirla();
  app = uygulama();
  kurumA = await kurumOlustur('Kurum A');
  kurumB = await kurumOlustur('Kurum B');

  ogr = await kullaniciOlustur('ogrenci', { kurumId: kurumA, ad: 'Ayşe Demir', sinav: 'TYT', sinif: '12. Sınıf' });
  ogr2 = await kullaniciOlustur('ogrenci', { kurumId: kurumA, ad: 'Can Kaya', sinav: 'LGS', sinif: '8. Sınıf' });

  egtUygun1 = await kullaniciOlustur('egitmen', { ad: 'Mehmet Yılmaz', branslar: ['Matematik', 'Fizik'], seviyeler: ['TYT', 'AYT'] });
  egtUygun2 = await kullaniciOlustur('egitmen', { ad: 'Zeynep Acar', branslar: ['Matematik'], seviyeler: ['TYT'] });
  egtFarkliBrans = await kullaniciOlustur('egitmen', { ad: 'Tarih Hoca', branslar: ['Tarih'], seviyeler: ['TYT'] });
  egtFarkliSeviye = await kullaniciOlustur('egitmen', { ad: 'LGS Hoca', branslar: ['Matematik'], seviyeler: ['LGS'] });
  egtOnaysiz = await kullaniciOlustur('egitmen', { ad: 'Onaysız Hoca', durum: 'beklemede', branslar: ['Matematik'], seviyeler: ['TYT'] });

  yonA = await kullaniciOlustur('kurum_yoneticisi', { kurumId: kurumA, ad: 'Yönetici A' });
  yonB = await kullaniciOlustur('kurum_yoneticisi', { kurumId: kurumB, ad: 'Yönetici B' });
  bagisci = await kullaniciOlustur('bagisci', { ad: 'Bağışçı Bir' });
});

afterAll(async () => { await pool.end(); });

describe('Hızlı randevu migration kısıtları', () => {
  it('saat başı olmayan zamanı ve tutarsız kabul durumunu veritabanı düzeyinde reddeder', async () => {
    const yarim = saatBasi(10);
    yarim.setUTCMinutes(30);
    await expect(query(
      `INSERT INTO hizli_randevu_talepleri (ogrenci_id, brans_adi, sinav_turu, baslangic_zamani) VALUES ($1,'Matematik','TYT',$2)`,
      [ogr.id, yarim]
    )).rejects.toThrow();

    await expect(query(
      `INSERT INTO hizli_randevu_talepleri (ogrenci_id, brans_adi, sinav_turu, baslangic_zamani, durum) VALUES ($1,'Matematik','TYT',$2,'kabul_edildi')`,
      [ogr.id, saatBasi(11)]
    )).rejects.toThrow();
  });
});

describe('Hızlı randevu güvenlik ve rol kontrolleri', () => {
  it('kimliksiz 401, CSRF başlığı olmadan 403, yanlış rol 403', async () => {
    expect((await request(app).get('/api/hizli-randevular/benim')).status).toBe(401);
    const oa = await girisYap(app, ogr.eposta);
    expect((await oa.post('/api/hizli-randevular').send({ brans_adi: 'Matematik', baslangic_zamani: saatBasi(5).toISOString() })).status).toBe(403);
    expect((await oa.get('/api/hizli-randevular/acik')).status).toBe(403);

    const ea = await girisYap(app, egtUygun1.eposta);
    expect((await ea.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: saatBasi(5).toISOString() })).status).toBe(403);

    const ba = await girisYap(app, bagisci.eposta);
    expect((await ba.get('/api/hizli-randevular/acik')).status).toBe(403);
    expect((await ba.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: saatBasi(5).toISOString() })).status).toBe(403);
  });

  it('saat başı dışı ve geçmiş zamanlı talepler reddedilir', async () => {
    const oa = await girisYap(app, ogr.eposta);
    const bucuk = saatBasi(6);
    bucuk.setUTCMinutes(30);
    expect((await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: bucuk.toISOString() })).status).toBe(400);

    const gecmis = saatBasi(-2);
    expect((await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: gecmis.toISOString() })).status).toBe(409);

    expect((await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'GecersizBrans', baslangic_zamani: saatBasi(6).toISOString() })).status).toBe(400);
  });
});

describe('Hızlı randevu talep, bildirim, eşzamanlı kabul ve çakışma kontrolleri', () => {
  it('öğrenci uygun eğitmeni olmayan branş/saatte de talep açabilir; oda açılmaz', async () => {
    const oa = await girisYap(app, ogr.eposta);
    const zaman = saatBasi(8);
    const r = await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Felsefe', baslangic_zamani: zaman.toISOString() });
    expect(r.status).toBe(201);
    expect(r.body.bildirilen_egitmen_sayisi).toBe(0);
    expect(r.body.talep.durum).toBe('beklemede');
    expect(r.body.talep.oturum_id).toBeNull();

    const oturumSayisi = await query('SELECT count(*)::int AS n FROM etut_oturumlari');
    expect(oturumSayisi.rows[0].n).toBe(0);

    // Aynı öğrenci aynı saate tekrar talep açamaz
    const c = await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: zaman.toISOString() });
    expect(c.status).toBe(409);
    expect(c.body.kod).toBe('OGRENCI_CAKISMA');

    // Talebi iptal et (temiz kalsın)
    await oa.post(`/api/hizli-randevular/${r.body.talep.talep_id}/iptal`).set(H).send({}).expect(200);
  });

  it('yalnızca aynı branş ve seviyedeki doğrulanmış eğitmenlere bildirim gider; öğrenci adı maskelenir', async () => {
    await query('DELETE FROM bildirimler');
    const oa = await girisYap(app, ogr.eposta);
    const zaman = saatBasi(12);
    const r = await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: zaman.toISOString() });
    expect(r.status).toBe(201);
    expect(r.body.bildirilen_egitmen_sayisi).toBe(2);
    const talepId = r.body.talep.talep_id;

    const bild = await query(`SELECT kullanici_id FROM bildirimler WHERE tur = 'hizli_randevu_talebi' ORDER BY kullanici_id`);
    expect(bild.rows.map((x) => x.kullanici_id).sort((a, b) => a - b)).toEqual([egtUygun1.id, egtUygun2.id].sort((a, b) => a - b));

    // Uygun eğitmen görür ve ad maskelidir
    const e1 = await girisYap(app, egtUygun1.eposta);
    const l1 = await e1.get('/api/hizli-randevular/acik');
    expect(l1.status).toBe(200);
    const kayit = l1.body.talepler.find((t) => t.talep_id === talepId);
    expect(kayit).toBeTruthy();
    expect(kayit.ogrenci.gorunen_ad).toBe('Ayşe D.');

    // Farklı branş ve farklı seviyedeki eğitmenler göremez ve kabul edemez
    const eb = await girisYap(app, egtFarkliBrans.eposta);
    expect((await eb.get('/api/hizli-randevular/acik')).body.talepler).toHaveLength(0);
    expect((await eb.post(`/api/hizli-randevular/${talepId}/kabul`).set(H)).status).toBe(403);

    const es = await girisYap(app, egtFarkliSeviye.eposta);
    expect((await es.get('/api/hizli-randevular/acik')).body.talepler).toHaveLength(0);
    expect((await es.post(`/api/hizli-randevular/${talepId}/kabul`).set(H)).status).toBe(403);

    // Doğrulanmamış eğitmen giriş yapamadığından doğrudan profil durumunu aktif yapmadan test et
    await query(`UPDATE kullanicilar SET hesap_durumu='aktif' WHERE kullanici_id=$1`, [egtOnaysiz.id]);
    const eo = await girisYap(app, egtOnaysiz.eposta);
    expect((await eo.get('/api/hizli-randevular/acik')).status).toBe(403);
    expect((await eo.post(`/api/hizli-randevular/${talepId}/kabul`).set(H)).status).toBe(403);

    // Aynı öğrenci normal randevu ile de bu saatle çakışamaz
    const musaitDilim = (await query(
      `INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani) VALUES ($1,'Fizik',$2) RETURNING takvim_id`,
      [egtUygun1.id, zaman]
    )).rows[0].takvim_id;
    const norm = await oa.post('/api/oturumlar').set(H).send({ takvim_id: musaitDilim });
    expect(norm.status).toBe(409);
    expect(norm.body.kod).toBe('OGRENCI_CAKISMA');

    // İki doğrulanmış eğitmen aynı anda kabul etmeyi denerse yalnızca biri kazanır
    const e2 = await girisYap(app, egtUygun2.eposta);
    const [k1, k2] = await Promise.all([
      e1.post(`/api/hizli-randevular/${talepId}/kabul`).set(H),
      e2.post(`/api/hizli-randevular/${talepId}/kabul`).set(H),
    ]);
    const durumlar = [k1.status, k2.status].sort();
    expect(durumlar).toEqual([200, 409]);
    const kazananYanit = k1.status === 200 ? k1 : k2;
    const kaybedenYanit = k1.status === 409 ? k1 : k2;
    expect(kaybedenYanit.body.kod).toBe('TALEP_ALINDI');
    expect(kazananYanit.body.oturum_id).toBeGreaterThan(0);

    // Veritabanında tek onaylı oturum oluşur
    const { rows: oturumlar } = await query('SELECT * FROM etut_oturumlari WHERE oturum_id = $1', [kazananYanit.body.oturum_id]);
    expect(oturumlar).toHaveLength(1);
    expect(oturumlar[0].oturum_durumu).toBe('onaylandi');
    expect(oturumlar[0].ogrenci_id).toBe(ogr.id);

    // Başka talep kalmadığı için açık listesinde görünmez
    expect((await e1.get('/api/hizli-randevular/acik')).body.talepler.find((t) => t.talep_id === talepId)).toBeUndefined();

    // Öğrenci kabul edilen saatte normal randevu alamaz ve yeni hızlı randevu açamaz
    const cakisanTalep = await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Fizik', baslangic_zamani: zaman.toISOString() });
    expect(cakisanTalep.status).toBe(409);
    expect(cakisanTalep.body.kod).toBe('OGRENCI_CAKISMA');

    // Kazanan eğitmen aynı saatte başka öğrencinin talebini kabul edemez
    const kazananId = oturumlar[0].egitmen_id;
    const kazananAjan = kazananId === egtUygun1.id ? e1 : e2;
    await query('DELETE FROM egitmen_seviyeleri WHERE egitmen_id = $1', [kazananId]);
    await query(`INSERT INTO egitmen_seviyeleri VALUES ($1,'LGS'), ($1,'TYT')`, [kazananId]);
    const o2 = await girisYap(app, ogr2.eposta);
    const t2 = await o2.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: zaman.toISOString() });
    expect(t2.status).toBe(201);
    const cakismaEgitmen = await kazananAjan.post(`/api/hizli-randevular/${t2.body.talep.talep_id}/kabul`).set(H);
    expect(cakismaEgitmen.status).toBe(409);
    expect(cakismaEgitmen.body.kod).toBe('EGITMEN_CAKISMA');
  });

  it('günlük 3 etüt / bekleyen talep sınırı uygulanır', async () => {
    const oYeni = await kullaniciOlustur('ogrenci', { kurumId: kurumA, ad: 'Sınır Test', sinav: 'TYT', sinif: '11. Sınıf' });
    const oa = await girisYap(app, oYeni.eposta);
    // 3 gün sonrasına aynı günde 4 ayrı saat başı
    const gunBas = new Date(Date.now() + 3 * 86_400_000);
    gunBas.setUTCHours(7, 0, 0, 0); // İstanbul 10:00
    for (let i = 0; i < 3; i++) {
      const t = new Date(gunBas.getTime() + i * 3_600_000);
      await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: t.toISOString() }).expect(201);
    }
    const dorduncu = new Date(gunBas.getTime() + 3 * 3_600_000);
    const r = await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: dorduncu.toISOString() });
    expect(r.status).toBe(409);
    expect(r.body.kod).toBe('GUNLUK_SINIR');
  });

  it('iptal yetkisi, kurum yöneticisi ve süre aşımı görevi', async () => {
    const oa = await girisYap(app, ogr.eposta);
    const o2 = await girisYap(app, ogr2.eposta);
    const ya = await girisYap(app, yonA.eposta);
    const yb = await girisYap(app, yonB.eposta);

    const zaman = saatBasi(24);
    const r = await oa.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Matematik', baslangic_zamani: zaman.toISOString() }).expect(201);
    const id = r.body.talep.talep_id;

    // Başka öğrenci veya başka kurum yöneticisi iptal edemez
    expect((await o2.post(`/api/hizli-randevular/${id}/iptal`).set(H).send({})).status).toBe(404);
    expect((await yb.post(`/api/hizli-randevular/${id}/iptal`).set(H).send({ neden: 'Yetkisiz deneme' })).status).toBe(404);

    // Kendi kurum yöneticisi iptal edebilir
    expect((await ya.post(`/api/hizli-randevular/${id}/iptal`).set(H).send({ neden: 'Program değişikliği' })).status).toBe(200);
    expect((await query('SELECT durum FROM hizli_randevu_talepleri WHERE talep_id=$1', [id])).rows[0].durum).toBe('iptal');

    // Süresi geçmiş bekleyen talep dakikalikGorevler ile suresi_doldu yapılır
    const gecmisSaat = new Date(Date.now() - 2 * 3_600_000);
    gecmisSaat.setUTCMinutes(0, 0, 0);
    const eski = (await query(
      `INSERT INTO hizli_randevu_talepleri (ogrenci_id, brans_adi, sinav_turu, baslangic_zamani) VALUES ($1,'Kimya','TYT',$2) RETURNING talep_id`,
      [ogr.id, gecmisSaat]
    )).rows[0].talep_id;
    await dakikalikGorevler();
    const { rows } = await query('SELECT durum, oturum_id FROM hizli_randevu_talepleri WHERE talep_id=$1', [eski]);
    expect(rows[0].durum).toBe('suresi_doldu');
    expect(rows[0].oturum_id).toBeNull();
  });

  it('eğitmenin aynı saatte mevcut boş müsaitlik dilimi varsa yeniden kullanılır', async () => {
    const eYeni = await kullaniciOlustur('egitmen', { ad: 'Dilim Hoca', branslar: ['Biyoloji'], seviyeler: ['LGS'] });
    const zaman = saatBasi(40);
    const dilimId = (await query(
      `INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani, rezerve_durumu) VALUES ($1,'Biyoloji',$2,false) RETURNING takvim_id`,
      [eYeni.id, zaman]
    )).rows[0].takvim_id;

    const o2 = await girisYap(app, ogr2.eposta);
    const r = await o2.post('/api/hizli-randevular').set(H).send({ brans_adi: 'Biyoloji', baslangic_zamani: zaman.toISOString() }).expect(201);
    const ea = await girisYap(app, eYeni.eposta);
    const k = await ea.post(`/api/hizli-randevular/${r.body.talep.talep_id}/kabul`).set(H).expect(200);

    const { rows } = await query('SELECT takvim_id FROM etut_oturumlari WHERE oturum_id=$1', [k.body.oturum_id]);
    expect(rows[0].takvim_id).toBe(dilimId);
    const { rows: d } = await query('SELECT rezerve_durumu FROM musaitlik_takvimi WHERE takvim_id=$1', [dilimId]);
    expect(d[0].rezerve_durumu).toBe(true);
  });
});
