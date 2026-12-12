/**
 * Yük testi: N eşzamanlı canlı etüt (varsayılan 250 → 500 Socket.io bağlantısı) + HTTP yükü.
 *
 *  - Test veritabanını (gonullu_test / TEST_DATABASE_URL) SIFIRLAR; geliştirme/üretim verisine dokunmaz.
 *  - Sunucuyu ayrı bir süreçte başlatır; istemciler bu süreçte çalışır (ölçüm sunucu CPU'sunu paylaşmaz).
 *  - Her odada eğitmen 20 Hz ile kalem çizer (gerçek kalem hareketi), öğrenci 5 sn'de bir sohbet mesajı yollar.
 *  - Tahta olayının öğrenciye ulaşma gecikmesi ölçülür (aynı makine saati; ağ gecikmesi hariç sunucu işleme süresi).
 *
 * Kullanım:  npm run test:yuk               (250 oda, 30 sn)
 *            ODA=100 SURE=20 npm run test:yuk
 */
import { spawn } from 'node:child_process';
import { io as baglan } from 'socket.io-client';
import autocannon from 'autocannon';

process.env.NODE_ENV = 'test';
const ODA = Number(process.env.ODA || 250);
const SURE = Number(process.env.SURE || 30) * 1000;
const PORT = Number(process.env.YUK_PORT || 4123);
const URL = `http://127.0.0.1:${PORT}`;

const { config } = await import('../src/config.js');
const { pool, query } = await import('../src/db.js');
const { migrationlariCalistir } = await import('../src/migrate.js');
const { tokenUret } = await import('../src/middleware/kimlik.js');

if (!config.databaseUrl.includes('test')) throw new Error('Yük testi yalnızca test veritabanında çalışır.');

const yuzdelik = (dizi, p) => { if (!dizi.length) return NaN; const s = [...dizi].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; };
const yaz = (...a) => console.log('[yük]', ...a);

// ---------------------------------------------------------------- 1) Veri hazırlığı
yaz(`Test veritabanı hazırlanıyor (${ODA} oda)…`);
await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
await migrationlariCalistir({ sessiz: true });
const kurum = (await query(`INSERT INTO sevgi_evleri_kurumlar (kurum_adi, il_ilce, acik_adres, sorumlu_eposta, onay_durumu) VALUES ('Yük Kurumu','Test','Test','yuk@test.local','aktif') RETURNING kurum_id`)).rows[0].kurum_id;
const odalar = [];
const simdi = Math.floor(Date.now() / 60_000) * 60_000;
for (let i = 0; i < ODA; i++) {
  const o = (await query(`INSERT INTO kullanicilar (kurum_id, rol_tipi, ad_soyad, eposta, sifre_hash, hesap_durumu) VALUES ($1,'ogrenci',$2,$3,'yok','aktif') RETURNING *`, [kurum, `Öğrenci Yük${i}`, `o${i}@yuk.test`])).rows[0];
  await query(`INSERT INTO ogrenci_profilleri VALUES ($1,'TYT','12. Sınıf')`, [o.kullanici_id]);
  const e = (await query(`INSERT INTO kullanicilar (rol_tipi, ad_soyad, eposta, sifre_hash, hesap_durumu) VALUES ('egitmen',$1,$2,'yok','aktif') RETURNING *`, [`Eğitmen Yük${i}`, `e${i}@yuk.test`])).rows[0];
  await query(`INSERT INTO egitmen_profilleri (kullanici_id, universite_kurum, uzmanlik_alani, belge_turu, belge_dogrulama, adli_sicil_durumu) VALUES ($1,'Test','Test','ogrenci_belgesi','dogrulandi','dogrulandi')`, [e.kullanici_id]);
  const t = (await query(`INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani, rezerve_durumu) VALUES ($1,'Matematik',$2,true) RETURNING takvim_id`, [e.kullanici_id, new Date(simdi - 60_000)])).rows[0];
  const ot = (await query(`INSERT INTO etut_oturumlari (ogrenci_id, egitmen_id, takvim_id, oturum_durumu, hatirlatma_gonderildi) VALUES ($1,$2,$3,'onaylandi',true) RETURNING oturum_id`, [o.kullanici_id, e.kullanici_id, t.takvim_id])).rows[0];
  odalar.push({ id: ot.oturum_id, ogrenciCerez: `ga_oturum=${tokenUret(o)}`, egitmenCerez: `ga_oturum=${tokenUret(e)}` });
}
await pool.end();

// ---------------------------------------------------------------- 2) Sunucuyu ayrı süreçte başlat
const sunucu = spawn(process.execPath, ['src/index.js'], { env: { ...process.env, NODE_ENV: 'test', PORT: String(PORT), OTOMATIK_MIGRATION: 'false' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, red) => { sunucu.stdout.on('data', (d) => { if (String(d).includes('portunda')) ok(); }); sunucu.on('exit', (k) => red(new Error(`Sunucu kapandı (${k})`))); setTimeout(() => red(new Error('Sunucu 20 sn içinde başlamadı')), 20_000); });
yaz('Sunucu başladı, pid', sunucu.pid);

const kaynakOrnekleri = [];
const kaynakOlc = setInterval(async () => {
  try {
    const fs = await import('node:fs/promises');
    const stat = (await fs.readFile(`/proc/${sunucu.pid}/stat`, 'utf8')).split(' ');
    const rss = Number((await fs.readFile(`/proc/${sunucu.pid}/statm`, 'utf8')).split(' ')[1]) * 4096;
    kaynakOrnekleri.push({ t: Date.now(), cpu: Number(stat[13]) + Number(stat[14]), rss });
  } catch { /* /proc yoksa atla */ }
}, 1000);

// ---------------------------------------------------------------- 3) Soket bağlantıları
const istemci = (cerez) => baglan(URL, { transports: ['websocket'], extraHeaders: { cookie: cerez }, reconnection: false, forceNew: true });
const katil = (s, id) => new Promise((ok, red) => (s.once('connect_error', (e) => red(new Error('bağlantı: ' + e.message))), s).timeout(15_000).emit('oturum:katil', { oturum_id: id }, (err, r) => (err || r?.hata ? red(err || new Error(r.hata)) : ok(r))));
const tBaglanti = Date.now();
const soketler = [];
let katilimHatasi = 0;
await Promise.all(odalar.map(async (oda) => {
  oda.og = istemci(oda.ogrenciCerez);
  oda.eg = istemci(oda.egitmenCerez);
  soketler.push(oda.og, oda.eg);
  try { await Promise.all([katil(oda.og, oda.id), katil(oda.eg, oda.id)]); oda.hazir = true; } catch (e) { katilimHatasi++; if (katilimHatasi < 4) yaz('katılım hatası', e.message); }
}));
const hazir = odalar.filter((o) => o.hazir);
yaz(`${hazir.length * 2}/${ODA * 2} soket ${Date.now() - tBaglanti} ms içinde bağlandı ve odaya katıldı (${katilimHatasi} hata).`);

// ---------------------------------------------------------------- 4) Trafik + gecikme ölçümü
const tahtaGecikme = [];
const sohbetAck = [];
let gonderilen = 0, alinan = 0, sohbetHata = 0;
for (const oda of hazir) {
  oda.kuyruk = [];
  oda.og.on('tahta:ekle', () => { const t0 = oda.kuyruk.shift(); if (t0 != null) { tahtaGecikme.push(performance.now() - t0); alinan++; } });
  oda.og.on('tahta:baslat', () => { const t0 = oda.kuyruk.shift(); if (t0 != null) { tahtaGecikme.push(performance.now() - t0); alinan++; } });
}
const bitis = Date.now() + SURE;
const zamanlayicilar = [];
hazir.forEach((oda, i) => {
  let cizimNo = 0, adim = 0, cizimId = null;
  const gecikmeliBasla = setTimeout(() => {
    zamanlayicilar.push(setInterval(() => {
      if (Date.now() > bitis) return;
      if (!cizimId || adim >= 40) { // her 2 sn'de yeni çizgi
        cizimId = `y${i}-${cizimNo++}`; adim = 0;
        oda.kuyruk.push(performance.now()); gonderilen++;
        oda.eg.emit('tahta:baslat', { id: cizimId, arac: 'kalem', renk: '#123F73', kalinlik: 4, noktalar: [[100, 100]] });
      } else {
        adim++;
        oda.kuyruk.push(performance.now()); gonderilen++;
        oda.eg.emit('tahta:ekle', { id: cizimId, noktalar: [[100 + adim * 10, 100 + (adim % 7) * 5]] });
      }
    }, 50));
    zamanlayicilar.push(setInterval(() => {
      if (Date.now() > bitis) return;
      const t0 = performance.now();
      oda.og.timeout(10_000).emit('sohbet:gonder', { icerik: `Yük testi mesajı ${t0.toFixed(0)}` }, (err, r) => { if (err || r?.hata) sohbetHata++; else sohbetAck.push(performance.now() - t0); });
    }, 5000));
  }, Math.random() * 1000);
  zamanlayicilar.push(gecikmeliBasla);
});
yaz(`${SURE / 1000} sn boyunca trafik: ${hazir.length} eğitmen × 20 olay/sn tahta + ${hazir.length} öğrenci × 0,2 mesaj/sn sohbet`);
await new Promise((r) => setTimeout(r, SURE + 1500));
zamanlayicilar.forEach((z) => { clearInterval(z); clearTimeout(z); });

// ---------------------------------------------------------------- 5) Aynı anda HTTP yükü (herkese açık kitap kataloğu)
yaz('HTTP yükü: GET /api/kitaplar, 50 bağlantı, 10 sn (soketler açıkken)…');
const http = await autocannon({ url: `${URL}/api/kitaplar?sinav_turu=TYT`, connections: 50, duration: 10, headers: { 'X-Requested-With': 'GonulluAkademi' } });

clearInterval(kaynakOlc);
soketler.forEach((s) => s.close());
sunucu.kill('SIGTERM');

const cpu = kaynakOrnekleri.length > 1 ? ((kaynakOrnekleri.at(-1).cpu - kaynakOrnekleri[0].cpu) / 100) / ((kaynakOrnekleri.at(-1).t - kaynakOrnekleri[0].t) / 1000) * 100 : NaN;
const sonuc = {
  oda: hazir.length, soket: hazir.length * 2, katilim_hatasi: katilimHatasi,
  tahta: { gonderilen, alinan, kayip: gonderilen - alinan, p50_ms: +yuzdelik(tahtaGecikme, 50).toFixed(1), p95_ms: +yuzdelik(tahtaGecikme, 95).toFixed(1), p99_ms: +yuzdelik(tahtaGecikme, 99).toFixed(1), maks_ms: +tahtaGecikme.reduce((a, b) => Math.max(a, b), 0).toFixed(1) },
  sohbet_ack: { adet: sohbetAck.length, hata: sohbetHata, p50_ms: +yuzdelik(sohbetAck, 50).toFixed(1), p95_ms: +yuzdelik(sohbetAck, 95).toFixed(1) },
  http_kitaplar: { istek_sn: Math.round(http.requests.average), p50_ms: http.latency.p50, p99_ms: http.latency.p99, hata: http.errors + http.non2xx },
  sunucu: { ort_cpu_yuzde: +cpu.toFixed(1), maks_bellek_mb: Math.round(kaynakOrnekleri.reduce((a, k) => Math.max(a, k.rss), 0) / 1048576) },
};
console.log('\n' + JSON.stringify(sonuc, null, 2));
const basarili = sonuc.katilim_hatasi === 0 && sonuc.tahta.p95_ms < 150 && sonuc.tahta.kayip === 0 && sonuc.sohbet_ack.hata === 0;
console.log(basarili ? `\n✔ ${sonuc.oda} eşzamanlı etüt: tahta gecikmesi p95 ${sonuc.tahta.p95_ms} ms (< 150 ms hedefi).` : '\n✘ Hedefler karşılanmadı (yukarıdaki değerlere bakın).');
process.exit(basarili ? 0 : 1);
