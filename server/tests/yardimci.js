import http from 'node:http';
import fs from 'node:fs/promises';
import request from 'supertest';
import { pool, query } from '../src/db.js';
import { config } from '../src/config.js';
import { migrationlariCalistir } from '../src/migrate.js';
import { uygulamaOlustur } from '../src/app.js';
import { soketSunucusu } from '../src/realtime/soket.js';
import { sifreHashle } from '../src/routes/kimlik.js';

export const SIFRE = 'TestSifresi123';
export const H = { 'X-Requested-With': 'GonulluAkademi' };
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
export const PDF = Buffer.from('%PDF-1.4\n%test belge\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');

let hash;
export async function veritabaniniSifirla() {
  if (!config.databaseUrl.includes('test')) throw new Error('Testler yalnızca test veritabanında çalışır!');
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrationlariCalistir({ sessiz: true });
  await fs.rm(config.yuklemeDizini, { recursive: true, force: true });
  hash ??= await sifreHashle(SIFRE);
}

let sayac = 0;
export async function kurumOlustur(ad = 'Test Kurumu') {
  sayac++;
  const { rows } = await query(`INSERT INTO sevgi_evleri_kurumlar (kurum_adi, il_ilce, acik_adres, sorumlu_eposta, onay_durumu)
    VALUES ($1,'Test / Test','Test adresi 123',$2,'aktif') RETURNING kurum_id`, [ad, `kurum${sayac}@test.local`]);
  return rows[0].kurum_id;
}

export async function kullaniciOlustur(rol, { kurumId = null, ad = 'Test Kullanici', durum = 'aktif', sinav = 'TYT', sinif = '12. Sınıf', branslar = ['Matematik'], seviyeler = ['LGS', 'TYT', 'AYT'] } = {}) {
  sayac++;
  const eposta = `${rol}${sayac}@test.local`;
  const { rows } = await query(`INSERT INTO kullanicilar (kurum_id, rol_tipi, ad_soyad, eposta, sifre_hash, hesap_durumu) VALUES ($1,$2,$3,$4,$5,$6) RETURNING kullanici_id`,
    [kurumId, rol, ad, eposta, hash, durum]);
  const id = rows[0].kullanici_id;
  if (rol === 'ogrenci') await query('INSERT INTO ogrenci_profilleri VALUES ($1,$2,$3)', [id, sinav, sinif]);
  if (rol === 'egitmen') {
    await query(`INSERT INTO egitmen_profilleri (kullanici_id, universite_kurum, uzmanlik_alani, belge_turu, belge_dogrulama, adli_sicil_durumu)
      VALUES ($1,'Test Üniv.','Test','ogrenci_belgesi',$2,$2)`, [id, durum === 'aktif' ? 'dogrulandi' : 'beklemede']);
    for (const b of branslar) await query('INSERT INTO egitmen_branslari VALUES ($1,$2)', [id, b]);
    for (const s of seviyeler) await query('INSERT INTO egitmen_seviyeleri VALUES ($1,$2)', [id, s]);
  }
  if (rol === 'bagisci') await query('INSERT INTO bagisci_profilleri VALUES ($1,$2,NULL)', [id, '05001112233']);
  return { id, eposta };
}

export async function girisYap(app, eposta, sifre = SIFRE) {
  const ajan = request.agent(app);
  const r = await ajan.post('/api/kimlik/giris').set(H).send({ eposta, sifre });
  if (r.status !== 200) throw new Error(`Giriş başarısız: ${r.status} ${JSON.stringify(r.body)}`);
  ajan.cerez = r.headers['set-cookie'][0].split(';')[0];
  return ajan;
}

export async function dilimOlustur(egitmenId, dakikaSonra, brans = 'Matematik') {
  const an = new Date(Math.round((Date.now() + dakikaSonra * 60_000) / 60_000) * 60_000);
  // API'nin (tekil/haftalık) oluşturduğu dilimler hep saat başındadır. Testin çalıştığı saate göre
  // bu dilim tam saat başına denk gelirse aynı eğitmende UNIQUE (egitmen_id, baslangic_zamani) çakışır.
  if (an.getUTCMinutes() === 0) an.setUTCMinutes(1);
  const { rows } = await query('INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani) VALUES ($1,$2,$3) RETURNING takvim_id, baslangic_zamani', [egitmenId, brans, an]);
  return rows[0];
}

export function uygulama() { return uygulamaOlustur(); }

export async function canliSunucu() {
  const app = uygulamaOlustur();
  const sunucu = http.createServer(app);
  const io = soketSunucusu(sunucu);
  await new Promise((r) => sunucu.listen(0, r));
  return { app, sunucu, io, port: sunucu.address().port, kapat: () => new Promise((r) => { io.close(); sunucu.close(r); }) };
}
