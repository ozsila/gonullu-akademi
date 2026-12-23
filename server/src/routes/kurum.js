import { Router } from 'express';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../config.js';
import { query, tx } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v } from '../middleware/dogrulama.js';
import { kimlikDogrula, rolGerekli } from '../middleware/kimlik.js';
import { denetimKaydi } from '../lib/denetim.js';
import { bildir } from '../lib/bildirim.js';
import { epostaGonder } from '../lib/eposta.js';
import { maskeleAd } from '../lib/gizlilik.js';
import { tahtaOku } from '../lib/tahta.js';
import { ioAl } from '../lib/bildirim.js';

const router = Router();
router.use(kimlikDogrula, rolGerekli('kurum_yoneticisi'));

// --------------------------------------------------------------------- GENEL BAKIŞ
router.get('/ozet', sar(async (req, res) => {
  const k = req.kullanici.kurum_id;
  const { rows } = await query(`
    SELECT
      (SELECT count(*) FROM kullanicilar WHERE kurum_id=$1 AND rol_tipi='ogrenci' AND hesap_durumu='aktif') AS toplam_ogrenci,
      (SELECT count(*) FROM kullanicilar WHERE kurum_id=$1 AND rol_tipi='ogrenci' AND hesap_durumu='beklemede') AS bekleyen_ogrenci,
      (SELECT count(*) FROM kullanicilar u JOIN egitmen_profilleri p USING (kullanici_id)
        WHERE u.hesap_durumu='aktif' AND p.belge_dogrulama='dogrulandi' AND p.adli_sicil_durumu='dogrulandi') AS aktif_egitmen,
      (SELECT count(*) FROM kullanicilar WHERE rol_tipi='egitmen' AND hesap_durumu='beklemede') AS bekleyen_basvuru,
      (SELECT count(*) FROM etut_oturumlari o JOIN musaitlik_takvimi t USING (takvim_id) JOIN kullanicilar og ON og.kullanici_id=o.ogrenci_id
        WHERE og.kurum_id=$1 AND o.oturum_durumu <> 'iptal'
          AND (t.baslangic_zamani AT TIME ZONE 'Europe/Istanbul')::date = (now() AT TIME ZONE 'Europe/Istanbul')::date) AS gunluk_etut,
      (SELECT count(*) FROM etut_oturumlari o JOIN kullanicilar og ON og.kullanici_id=o.ogrenci_id
        WHERE og.kurum_id=$1 AND o.oturum_durumu='devam_ediyor') AS devam_eden_etut,
      (SELECT count(*) FROM etut_oturumlari o JOIN kullanicilar og ON og.kullanici_id=o.ogrenci_id
        WHERE og.kurum_id=$1 AND o.oturum_durumu='tamamlandi') AS tamamlanan_etut,
      (SELECT count(*) FROM kitap_talepleri t JOIN kullanicilar og ON og.kullanici_id=t.ogrenci_id
        WHERE og.kurum_id=$1 AND t.teslimat_durumu IN ('talep_alindi','adres_onaylandi','yolda')) AS bekleyen_kitap_talebi,
      (SELECT count(*) FROM kitaplar WHERE ilan_durumu='onay_bekliyor') AS bekleyen_kitap_ilani`, [k]);
  const yaklasan = await query(`
    SELECT o.oturum_id, o.oturum_durumu, t.brans_adi, t.baslangic_zamani, og.ad_soyad AS ogrenci_ad, eg.ad_soyad AS egitmen_ad
      FROM etut_oturumlari o JOIN musaitlik_takvimi t USING (takvim_id)
      JOIN kullanicilar og ON og.kullanici_id=o.ogrenci_id JOIN kullanicilar eg ON eg.kullanici_id=o.egitmen_id
     WHERE og.kurum_id=$1 AND o.oturum_durumu IN ('onaylandi','devam_ediyor','beklemede') AND t.baslangic_zamani + interval '60 minutes' > now()
     ORDER BY t.baslangic_zamani LIMIT 6`, [k]);
  res.json({ ...rows[0], yaklasan: yaklasan.rows.map(({ ogrenci_ad, egitmen_ad, ...r }) => ({ ...r, ogrenci: maskeleAd(ogrenci_ad), egitmen: maskeleAd(egitmen_ad) })) });
}));

/** Rapordaki başarı ölçütleri: aylık 8 saat etüt, 6 ayda 500 kitap, ≥4,5 memnuniyet */
router.get('/metrikler', sar(async (req, res) => {
  const k = req.kullanici.kurum_id;
  const ogrenciSaat = await query(`
    SELECT u.kullanici_id, u.ad_soyad, op.sinav_turu,
      coalesce(round(sum(extract(epoch FROM (o.bitis_zamani - o.baslama_zamani)))/60), 0) AS dakika
      FROM kullanicilar u
      LEFT JOIN ogrenci_profilleri op ON op.kullanici_id=u.kullanici_id
      LEFT JOIN etut_oturumlari o ON o.ogrenci_id=u.kullanici_id AND o.oturum_durumu='tamamlandi'
           AND date_trunc('month', o.baslama_zamani AT TIME ZONE 'Europe/Istanbul') = date_trunc('month', now() AT TIME ZONE 'Europe/Istanbul')
     WHERE u.kurum_id=$1 AND u.rol_tipi='ogrenci' AND u.hesap_durumu='aktif'
     GROUP BY u.kullanici_id, u.ad_soyad, op.sinav_turu ORDER BY dakika DESC`, [k]);
  const aylik = await query(`
    WITH aylar AS (SELECT generate_series(date_trunc('month', now() AT TIME ZONE 'Europe/Istanbul') - interval '5 months',
                                          date_trunc('month', now() AT TIME ZONE 'Europe/Istanbul'), interval '1 month') AS ay),
         ogr AS (SELECT count(*)::numeric AS n FROM kullanicilar WHERE kurum_id=$1 AND rol_tipi='ogrenci' AND hesap_durumu='aktif')
    SELECT to_char(a.ay,'YYYY-MM') AS ay,
      coalesce(round((sum(extract(epoch FROM (o.bitis_zamani - o.baslama_zamani)))/3600.0 / NULLIF((SELECT n FROM ogr),0))::numeric, 2), 0) AS ogrenci_basi_saat,
      (SELECT round(avg(d.puan)::numeric,2) FROM degerlendirmeler d JOIN etut_oturumlari o2 USING (oturum_id) JOIN kullanicilar u2 ON u2.kullanici_id=o2.ogrenci_id
        WHERE u2.kurum_id=$1 AND d.degerlendiren_id=o2.ogrenci_id AND date_trunc('month', d.olusturma_tarihi AT TIME ZONE 'Europe/Istanbul') = a.ay) AS memnuniyet
      FROM aylar a
      LEFT JOIN (etut_oturumlari o JOIN kullanicilar u ON u.kullanici_id=o.ogrenci_id AND u.kurum_id=$1)
             ON o.oturum_durumu='tamamlandi' AND date_trunc('month', o.baslama_zamani AT TIME ZONE 'Europe/Istanbul') = a.ay
     GROUP BY a.ay ORDER BY a.ay`, [k]);
  const kitap = await query(`
    WITH bas AS (SELECT coalesce($2::timestamptz, (SELECT min(olusturma_tarihi) FROM sevgi_evleri_kurumlar WHERE onay_durumu='aktif'), now()) AS t)
    SELECT (SELECT t FROM bas) AS baslangic,
      (SELECT count(*) FROM kitap_talepleri WHERE teslimat_durumu='teslim_edildi'
          AND guncelleme_tarihi BETWEEN (SELECT t FROM bas) AND (SELECT t FROM bas) + interval '6 months') AS platform_ilk6ay,
      (SELECT count(*) FROM kitap_talepleri tt JOIN kullanicilar u ON u.kullanici_id=tt.ogrenci_id WHERE u.kurum_id=$1 AND tt.teslimat_durumu='teslim_edildi') AS kurum_toplam`,
  [k, config.platformBaslangic]);
  const memnuniyet = await query(`
    SELECT round(avg(d.puan)::numeric,2) AS ortalama, count(*) AS adet
      FROM degerlendirmeler d JOIN etut_oturumlari o USING (oturum_id) JOIN kullanicilar u ON u.kullanici_id=o.ogrenci_id
     WHERE u.kurum_id=$1 AND d.degerlendiren_id=o.ogrenci_id`, [k]);
  const ogrenciler = ogrenciSaat.rows.map((r) => ({ kullanici_id: r.kullanici_id, ogrenci: maskeleAd(r.ad_soyad), sinav_turu: r.sinav_turu, dakika: r.dakika, hedefe_ulasti: r.dakika >= 480 }));
  res.json({
    etut_hedefi: { hedef_dakika: 480, ogrenciler, hedefe_ulasan: ogrenciler.filter((o) => o.hedefe_ulasti).length, toplam: ogrenciler.length },
    aylik: aylik.rows,
    kitap_hedefi: { hedef: 500, ...kitap.rows[0] },
    memnuniyet_hedefi: { hedef: 4.5, ...memnuniyet.rows[0] },
  });
}));

// --------------------------------------------------------------------- ÖĞRENCİ YÖNETİMİ
router.get('/ogrenciler', sar(async (req, res) => {
  const { durum } = dogrula(z.object({ durum: z.enum(['beklemede', 'aktif', 'pasif', 'reddedildi', '']).optional() }), req.query);
  const { rows } = await query(`
    SELECT u.kullanici_id, u.ad_soyad, u.eposta, u.hesap_durumu, u.olusturma_tarihi, u.son_giris, op.sinav_turu, op.sinif,
      (SELECT count(*) FROM etut_oturumlari o WHERE o.ogrenci_id=u.kullanici_id AND o.oturum_durumu='tamamlandi') AS tamamlanan_etut,
      (SELECT coalesce(round(sum(extract(epoch FROM (o.bitis_zamani-o.baslama_zamani)))/60),0) FROM etut_oturumlari o WHERE o.ogrenci_id=u.kullanici_id AND o.oturum_durumu='tamamlandi') AS toplam_dakika
      FROM kullanicilar u LEFT JOIN ogrenci_profilleri op ON op.kullanici_id=u.kullanici_id
     WHERE u.kurum_id=$1 AND u.rol_tipi='ogrenci' AND ($2::text IS NULL OR u.hesap_durumu=$2)
     ORDER BY (u.hesap_durumu='beklemede') DESC, u.olusturma_tarihi DESC`, [req.kullanici.kurum_id, durum || null]);
  res.json({ ogrenciler: rows });
}));

router.patch('/ogrenciler/:id', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const d = dogrula(z.object({
    hesap_durumu: z.enum(['aktif', 'pasif', 'reddedildi']).optional(),
    ad_soyad: v.metin('Ad soyad', 5, 100).optional(),
    sinav_turu: v.sinavTuru.optional(),
    sinif: v.sinif.optional(),
    not: v.istegeBagliMetin(300),
  }), req.body);
  const o = (await query(`SELECT u.*, op.sinav_turu FROM kullanicilar u LEFT JOIN ogrenci_profilleri op USING (kullanici_id)
      WHERE u.kullanici_id=$1 AND u.kurum_id=$2 AND u.rol_tipi='ogrenci'`, [id, req.kullanici.kurum_id])).rows[0];
  if (!o) throw hata(404, 'Öğrenci bulunamadı.', 'BULUNAMADI');
  const iptalEdilenler = [];
  await tx(async (c) => {
    if (d.ad_soyad) await c.query('UPDATE kullanicilar SET ad_soyad=$2 WHERE kullanici_id=$1', [id, d.ad_soyad]);
    if (d.sinav_turu || d.sinif) await c.query('UPDATE ogrenci_profilleri SET sinav_turu=coalesce($2,sinav_turu), sinif=coalesce($3,sinif) WHERE kullanici_id=$1', [id, d.sinav_turu, d.sinif]);
    if (d.hesap_durumu && d.hesap_durumu !== o.hesap_durumu) {
      await c.query('UPDATE kullanicilar SET hesap_durumu=$2, token_surumu=token_surumu+1 WHERE kullanici_id=$1', [id, d.hesap_durumu]);
      if (d.hesap_durumu !== 'aktif') {
        const r = await c.query(`UPDATE etut_oturumlari SET oturum_durumu='iptal', iptal_eden_id=$2, iptal_nedeni='Öğrenci hesabı kurum tarafından devre dışı bırakıldı'
            WHERE ogrenci_id=$1 AND oturum_durumu IN ('beklemede','onaylandi') RETURNING takvim_id, egitmen_id`, [id, req.kullanici.kullanici_id]);
        for (const x of r.rows) {
          await c.query('UPDATE musaitlik_takvimi SET rezerve_durumu=false WHERE takvim_id=$1 AND baslangic_zamani > now()', [x.takvim_id]);
          iptalEdilenler.push(x.egitmen_id);
        }
        await c.query(`UPDATE hizli_randevu_talepleri SET durum='iptal', iptal_eden_id=$2, iptal_nedeni='Öğrenci hesabı kurum tarafından devre dışı bırakıldı'
            WHERE ogrenci_id=$1 AND durum='beklemede'`, [id, req.kullanici.kullanici_id]);
      }
    }
  });
  for (const e of new Set(iptalEdilenler)) await bildir(e, { tur: 'randevu_iptal', baslik: 'Randevu iptal edildi', icerik: 'Bir öğrencinizin yaklaşan randevuları kurum tarafından iptal edildi.', baglanti: '/egitmen/randevular' });
  if (d.hesap_durumu === 'aktif' && o.hesap_durumu !== 'aktif') {
    await bildir(id, { tur: 'hesap_onay', baslik: 'Hesabınız etkinleştirildi', icerik: 'Kurum yöneticiniz hesabınızı onayladı. Gönüllü eğitmenlerle etüt planlayabilirsiniz.', baglanti: '/ogrenci' });
    await epostaGonder({ kime: o.eposta, konu: 'Gönüllü Akademi hesabınız etkinleştirildi', metin: `Merhaba ${o.ad_soyad.split(' ')[0]},\n\nHesabınız kurum yöneticiniz tarafından onaylandı. ${config.uygulamaUrl}/giris adresinden giriş yapabilirsiniz.` });
  }
  if (d.hesap_durumu && d.hesap_durumu !== 'aktif') ioAl()?.to(`kullanici:${id}`).disconnectSockets(true);
  await denetimKaydi(req, 'ogrenci_guncellendi', { hedefTuru: 'kullanici', hedefId: id, detay: { ...d, onceki_durum: o.hesap_durumu } });
  res.json({ mesaj: d.hesap_durumu === 'aktif' && o.hesap_durumu !== 'aktif' ? 'Öğrenci hesabı onaylandı ve etkinleştirildi.' : 'Öğrenci bilgileri güncellendi.' });
}));

// --------------------------------------------------------------------- EĞİTMEN BAŞVURULARI / YÖNETİMİ
const EGITMEN_SEC = `
  SELECT u.kullanici_id, u.ad_soyad, u.eposta, u.hesap_durumu, u.olusturma_tarihi, u.son_giris,
         p.universite_kurum, p.uzmanlik_alani, p.belge_turu, p.haftalik_musaitlik, p.tanitim, p.belge_dogrulama, p.adli_sicil_durumu,
         p.inceleme_tarihi, p.inceleme_notu, ins.ad_soyad AS inceleyen,
         (SELECT array_agg(brans_adi ORDER BY brans_adi) FROM egitmen_branslari b WHERE b.egitmen_id=u.kullanici_id) AS branslar,
         (SELECT array_agg(sinav_turu ORDER BY sinav_turu) FROM egitmen_seviyeleri s WHERE s.egitmen_id=u.kullanici_id) AS seviyeler,
         (SELECT count(*) FROM etut_oturumlari o WHERE o.egitmen_id=u.kullanici_id AND o.oturum_durumu='tamamlandi') AS tamamlanan_etut,
         (SELECT round(avg(d.puan)::numeric,2) FROM degerlendirmeler d JOIN etut_oturumlari o USING (oturum_id) WHERE o.egitmen_id=u.kullanici_id AND d.degerlendiren_id=o.ogrenci_id) AS ortalama_puan
    FROM kullanicilar u JOIN egitmen_profilleri p ON p.kullanici_id=u.kullanici_id
    LEFT JOIN kullanicilar ins ON ins.kullanici_id=p.inceleyen_id`;

router.get('/egitmenler', sar(async (req, res) => {
  const { durum } = dogrula(z.object({ durum: z.enum(['beklemede', 'aktif', 'pasif', 'reddedildi', '']).optional() }), req.query);
  const { rows } = await query(`${EGITMEN_SEC} WHERE ($1::text IS NULL OR u.hesap_durumu=$1) ORDER BY u.olusturma_tarihi DESC`, [durum || null]);
  res.json({ egitmenler: rows });
}));

router.get('/egitmenler/:id', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const { rows } = await query(`${EGITMEN_SEC} WHERE u.kullanici_id=$1`, [id]);
  if (!rows[0]) throw hata(404, 'Eğitmen bulunamadı.', 'BULUNAMADI');
  const belgeler = await query('SELECT belge_id, belge_kategorisi, mime_turu, boyut_bayt, yukleme_tarihi FROM egitmen_belgeleri WHERE egitmen_id=$1 ORDER BY belge_id', [id]);
  res.json({ egitmen: { ...rows[0], belgeler: belgeler.rows } });
}));

/** Doğrulama belgeleri statik sunulmaz; yalnızca kurum yöneticisine, denetim kaydıyla akıtılır. */
router.get('/belgeler/:id', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const b = (await query('SELECT * FROM egitmen_belgeleri WHERE belge_id=$1', [id])).rows[0];
  if (!b) throw hata(404, 'Belge bulunamadı.', 'BULUNAMADI');
  const tam = path.resolve(config.yuklemeDizini, b.dosya_yolu);
  if (!tam.startsWith(config.yuklemeDizini)) throw hata(400, 'Geçersiz belge yolu.');
  await denetimKaydi(req, 'belge_goruntulendi', { hedefTuru: 'belge', hedefId: id, detay: { egitmen_id: b.egitmen_id } });
  res.set({ 'Content-Type': b.mime_turu, 'Content-Disposition': `inline; filename="belge-${id}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.sendFile(tam, (err) => { if (err && !res.headersSent) res.status(404).json({ hata: 'Belge dosyası bulunamadı.' }); });
}));

router.patch('/egitmenler/:id/dogrulama', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const d = dogrula(z.object({
    belge_dogrulama: z.enum(['beklemede', 'dogrulandi', 'reddedildi']),
    adli_sicil_durumu: z.enum(['beklemede', 'dogrulandi', 'reddedildi']),
    not: v.istegeBagliMetin(500),
  }), req.body);
  const e = (await query(`${EGITMEN_SEC} WHERE u.kullanici_id=$1`, [id])).rows[0];
  if (!e) throw hata(404, 'Eğitmen bulunamadı.', 'BULUNAMADI');
  const reddedildi = d.belge_dogrulama === 'reddedildi' || d.adli_sicil_durumu === 'reddedildi';
  if (reddedildi && !d.not) throw hata(400, 'Ret gerekçesi yazmalısınız.', 'DOGRULAMA', { not: 'Ret gerekçesi zorunludur.' });
  const tamam = d.belge_dogrulama === 'dogrulandi' && d.adli_sicil_durumu === 'dogrulandi';
  const yeniHesap = reddedildi ? 'reddedildi' : tamam ? (e.hesap_durumu === 'pasif' ? 'pasif' : 'aktif') : 'beklemede';
  await tx(async (c) => {
    await c.query(`UPDATE egitmen_profilleri SET belge_dogrulama=$2, adli_sicil_durumu=$3, inceleyen_id=$4, inceleme_tarihi=now(), inceleme_notu=$5 WHERE kullanici_id=$1`,
      [id, d.belge_dogrulama, d.adli_sicil_durumu, req.kullanici.kullanici_id, d.not]);
    await c.query('UPDATE kullanicilar SET hesap_durumu=$2::varchar, token_surumu = token_surumu + CASE WHEN $2::varchar <> hesap_durumu THEN 1 ELSE 0 END WHERE kullanici_id=$1', [id, yeniHesap]);
  });
  if (yeniHesap === 'aktif' && e.hesap_durumu !== 'aktif') {
    await bildir(id, { tur: 'basvuru_durumu', baslik: 'Başvurunuz onaylandı', icerik: 'Belgeleriniz ve adli sicil kaydınız doğrulandı. Müsaitlik takviminizi oluşturarak öğrencilerle eşleşebilirsiniz.', baglanti: '/egitmen/musaitlik' });
    await epostaGonder({ kime: e.eposta, konu: 'Gönüllü Akademi başvurunuz onaylandı', metin: `Merhaba ${e.ad_soyad.split(' ')[0]},\n\nGönüllü eğitmen başvurunuz onaylandı. ${config.uygulamaUrl}/giris adresinden giriş yapabilirsiniz.\n\nTeşekkür ederiz!` });
  } else if (reddedildi) {
    await epostaGonder({ kime: e.eposta, konu: 'Gönüllü Akademi başvurunuz hakkında', metin: `Merhaba ${e.ad_soyad.split(' ')[0]},\n\nBaşvurunuz şu gerekçeyle onaylanamadı: ${d.not}\n\nSorularınız için iletişim sayfamızdan bize ulaşabilirsiniz.` });
  }
  await denetimKaydi(req, 'egitmen_dogrulama', { hedefTuru: 'kullanici', hedefId: id, detay: { ...d, hesap_durumu: yeniHesap } });
  res.json({ mesaj: tamam ? 'Eğitmen doğrulandı ve hesabı etkinleştirildi.' : reddedildi ? 'Başvuru reddedildi ve eğitmene bildirildi.' : 'Doğrulama durumu kaydedildi.' , hesap_durumu: yeniHesap });
}));

router.patch('/egitmenler/:id/durum', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const d = dogrula(z.object({ hesap_durumu: z.enum(['aktif', 'pasif']), not: v.metin('Gerekçe', 3, 300) }), req.body);
  const e = (await query(`${EGITMEN_SEC} WHERE u.kullanici_id=$1`, [id])).rows[0];
  if (!e) throw hata(404, 'Eğitmen bulunamadı.', 'BULUNAMADI');
  if (d.hesap_durumu === 'aktif' && (e.belge_dogrulama !== 'dogrulandi' || e.adli_sicil_durumu !== 'dogrulandi')) {
    throw hata(409, 'Belge ve adli sicil doğrulaması tamamlanmadan eğitmen etkinleştirilemez.', 'DOGRULANMAMIS');
  }
  const ogrenciler = [];
  await tx(async (c) => {
    await c.query('UPDATE kullanicilar SET hesap_durumu=$2, token_surumu=token_surumu+1 WHERE kullanici_id=$1', [id, d.hesap_durumu]);
    if (d.hesap_durumu === 'pasif') {
      const r = await c.query(`UPDATE etut_oturumlari SET oturum_durumu='iptal', iptal_eden_id=$2, iptal_nedeni='Eğitmen hesabı kurum tarafından askıya alındı'
          WHERE egitmen_id=$1 AND oturum_durumu IN ('beklemede','onaylandi') RETURNING ogrenci_id`, [id, req.kullanici.kullanici_id]);
      ogrenciler.push(...r.rows.map((x) => x.ogrenci_id));
    }
  });
  if (d.hesap_durumu === 'pasif') ioAl()?.to(`kullanici:${id}`).disconnectSockets(true);
  for (const o of new Set(ogrenciler)) await bildir(o, { tur: 'randevu_iptal', baslik: 'Randevunuz iptal edildi', icerik: 'Eğitmeninizin hesabı askıya alındığı için yaklaşan etüdünüz iptal edildi. Hızlı Eşleş ile yeni bir eğitmen bulabilirsiniz.', baglanti: '/ogrenci/egitmen-bul' });
  await denetimKaydi(req, 'egitmen_durum', { hedefTuru: 'kullanici', hedefId: id, detay: d });
  res.json({ mesaj: d.hesap_durumu === 'pasif' ? 'Eğitmen hesabı askıya alındı; yaklaşan etütleri iptal edildi.' : 'Eğitmen hesabı yeniden etkinleştirildi.' });
}));

// --------------------------------------------------------------------- ETÜT TAKİBİ / DENETİMİ
router.get('/etutler', sar(async (req, res) => {
  const { durum } = dogrula(z.object({ durum: z.enum(['beklemede', 'onaylandi', 'devam_ediyor', 'tamamlandi', 'iptal', '']).optional() }), req.query);
  const { rows } = await query(`
    SELECT o.oturum_id, o.oturum_durumu, o.baslama_zamani, o.bitis_zamani, o.iptal_nedeni, o.tahta_kayit_url, t.brans_adi, t.baslangic_zamani,
           og.ad_soyad AS ogrenci_ad, eg.ad_soyad AS egitmen_ad, op.sinav_turu,
           (SELECT count(*) FROM mesajlar m WHERE m.oturum_id=o.oturum_id) AS sohbet_mesaji
      FROM etut_oturumlari o JOIN musaitlik_takvimi t USING (takvim_id)
      JOIN kullanicilar og ON og.kullanici_id=o.ogrenci_id JOIN kullanicilar eg ON eg.kullanici_id=o.egitmen_id
      LEFT JOIN ogrenci_profilleri op ON op.kullanici_id=o.ogrenci_id
     WHERE og.kurum_id=$1 AND ($2::text IS NULL OR o.oturum_durumu=$2)
     ORDER BY (o.oturum_durumu='devam_ediyor') DESC, t.baslangic_zamani DESC LIMIT 300`, [req.kullanici.kurum_id, durum || null]);
  res.json({ etutler: rows.map(({ ogrenci_ad, egitmen_ad, ...r }) => ({ ...r, ogrenci: maskeleAd(ogrenci_ad), egitmen: egitmen_ad, tahta_kaydi_var: Boolean(r.tahta_kayit_url) })) });
}));

router.get('/etutler/:id', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const o = (await query(`
    SELECT o.*, t.brans_adi, t.baslangic_zamani, og.ad_soyad AS ogrenci_ad, eg.ad_soyad AS egitmen_ad, og.kurum_id
      FROM etut_oturumlari o JOIN musaitlik_takvimi t USING (takvim_id)
      JOIN kullanicilar og ON og.kullanici_id=o.ogrenci_id JOIN kullanicilar eg ON eg.kullanici_id=o.egitmen_id
     WHERE o.oturum_id=$1`, [id])).rows[0];
  if (!o || o.kurum_id !== req.kullanici.kurum_id) throw hata(404, 'Etüt bulunamadı.', 'BULUNAMADI');
  const [sohbet, deg] = await Promise.all([
    query(`SELECT m.mesaj_id, m.icerik, m.olusturma_tarihi, m.gonderen_id FROM mesajlar m WHERE m.oturum_id=$1 ORDER BY m.olusturma_tarihi`, [id]),
    query(`SELECT d.puan, d.verimlilik, d.aciklama, d.olusturma_tarihi, d.degerlendiren_id FROM degerlendirmeler d WHERE d.oturum_id=$1`, [id]),
  ]);
  const ad = (kid) => (kid === o.ogrenci_id ? `${maskeleAd(o.ogrenci_ad)} (öğrenci)` : `${o.egitmen_ad} (eğitmen)`);
  await denetimKaydi(req, 'etut_kaydi_incelendi', { hedefTuru: 'oturum', hedefId: id });
  res.json({
    etut: {
      oturum_id: o.oturum_id, oturum_durumu: o.oturum_durumu, brans_adi: o.brans_adi, baslangic_zamani: o.baslangic_zamani,
      baslama_zamani: o.baslama_zamani, bitis_zamani: o.bitis_zamani, iptal_nedeni: o.iptal_nedeni,
      ogrenci: maskeleAd(o.ogrenci_ad), egitmen: o.egitmen_ad,
    },
    sohbet: sohbet.rows.map((m) => ({ ...m, gonderen: ad(m.gonderen_id) })),
    degerlendirmeler: deg.rows.map((d) => ({ ...d, degerlendiren: ad(d.degerlendiren_id) })),
    tahta: o.tahta_kayit_url ? await tahtaOku(o.oturum_id) : null,
  });
}));

// --------------------------------------------------------------------- KİTAP İLANLARI
router.get('/kitap-ilanlari', sar(async (req, res) => {
  const { durum } = dogrula(z.object({ durum: z.enum(['onay_bekliyor', 'yayinda', 'talep_edildi', 'teslim_edildi', 'reddedildi', '']).optional() }), req.query);
  const { rows } = await query(`
    SELECT k.*, b.ad_soyad AS bagisci_ad,
      (SELECT json_agg(json_build_object('tur', g.gorsel_turu, 'url', '/uploads/' || g.dosya_yolu) ORDER BY g.gorsel_turu, g.sira) FROM kitap_gorselleri g WHERE g.kitap_id=k.kitap_id) AS gorseller
      FROM kitaplar k JOIN kullanicilar b ON b.kullanici_id=k.bagisci_id
     WHERE ($1::text IS NULL OR k.ilan_durumu=$1)
     ORDER BY (k.ilan_durumu='onay_bekliyor') DESC, k.olusturma_tarihi DESC LIMIT 200`, [durum || null]);
  res.json({ ilanlar: rows });
}));

router.patch('/kitap-ilanlari/:id', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const d = dogrula(z.object({
    karar: z.enum(['onayla', 'reddet']),
    not: v.istegeBagliMetin(300),
    kullanilabilirlik_onayi: z.boolean().optional(),
  }), req.body);
  if (d.karar === 'onayla' && d.kullanilabilirlik_onayi !== true) {
    throw hata(400, 'Onay için kapak ve iç sayfa fotoğraflarını inceleyip kitabın çözümsüz veya az çözülmüş olduğunu teyit etmelisiniz.', 'DOGRULAMA', { kullanilabilirlik_onayi: 'Kullanılabilirlik teyidi gerekli.' });
  }
  if (d.karar === 'reddet' && !d.not) throw hata(400, 'Ret gerekçesi yazmalısınız.', 'DOGRULAMA', { not: 'Ret gerekçesi zorunludur.' });
  const k = (await query('SELECT * FROM kitaplar WHERE kitap_id=$1', [id])).rows[0];
  if (!k) throw hata(404, 'İlan bulunamadı.', 'BULUNAMADI');
  if (k.ilan_durumu !== 'onay_bekliyor') throw hata(409, 'Yalnızca onay bekleyen ilanlar incelenebilir.', 'DURUM');
  await query(`UPDATE kitaplar SET ilan_durumu=$2, inceleyen_id=$3, inceleme_notu=$4, guncelleme_tarihi=now() WHERE kitap_id=$1`,
    [id, d.karar === 'onayla' ? 'yayinda' : 'reddedildi', req.kullanici.kullanici_id, d.not]);
  await bildir(k.bagisci_id, {
    tur: 'kitap_ilani', baslik: d.karar === 'onayla' ? 'Kitap ilanınız yayına alındı' : 'Kitap ilanınız onaylanmadı',
    icerik: d.karar === 'onayla' ? `“${k.kitap_adi}” artık öğrenciler tarafından görülebilir.` : `“${k.kitap_adi}”: ${d.not}`, baglanti: '/bagisci/ilanlarim',
  });
  await denetimKaydi(req, 'kitap_ilani_inceleme', { hedefTuru: 'kitap', hedefId: id, detay: d });
  res.json({ mesaj: d.karar === 'onayla' ? 'İlan onaylandı ve yayına alındı.' : 'İlan reddedildi; bağışçıya bildirildi.' });
}));

// --------------------------------------------------------------------- GÜVENLİK VE DENETİM
router.get('/denetim', sar(async (req, res) => {
  const f = dogrula(z.object({ islem: z.string().max(60).optional(), sayfa: z.coerce.number().int().min(1).default(1) }), req.query);
  const { rows } = await query(`
    SELECT d.kayit_id, d.islem, d.hedef_turu, d.hedef_id, d.detay, d.ip_adresi, d.olusturma_tarihi, u.ad_soyad, u.rol_tipi
      FROM denetim_kayitlari d LEFT JOIN kullanicilar u ON u.kullanici_id=d.kullanici_id
     WHERE d.kurum_id=$1 AND ($2::text IS NULL OR d.islem=$2)
     ORDER BY d.olusturma_tarihi DESC LIMIT 50 OFFSET $3`, [req.kullanici.kurum_id, f.islem || null, (f.sayfa - 1) * 50]);
  const ozet = await query(`
    SELECT
      (SELECT count(*) FROM denetim_kayitlari WHERE kurum_id=$1 AND islem='mesaj_engellendi' AND olusturma_tarihi > now() - interval '30 days') AS engellenen_mesaj_30g,
      (SELECT count(*) FROM denetim_kayitlari WHERE kurum_id=$1 AND islem='giris_basarisiz' AND olusturma_tarihi > now() - interval '7 days') AS basarisiz_giris_7g,
      (SELECT count(*) FROM etut_oturumlari o JOIN kullanicilar og ON og.kullanici_id=o.ogrenci_id WHERE og.kurum_id=$1 AND o.oturum_durumu='devam_ediyor') AS devam_eden_etut`, [req.kullanici.kurum_id]);
  res.json({
    kayitlar: rows.map((r) => ({ ...r, kullanici: r.rol_tipi === 'ogrenci' ? maskeleAd(r.ad_soyad) : r.ad_soyad })),
    ozet: ozet.rows[0],
    saklama: config.saklama,
  });
}));

/** Kurum öğrencisinin platform içi yazışmaları (çocuk güvenliği denetimi) */
router.get('/ogrenciler/:id/mesajlar', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const o = (await query(`SELECT ad_soyad FROM kullanicilar WHERE kullanici_id=$1 AND kurum_id=$2 AND rol_tipi='ogrenci'`, [id, req.kullanici.kurum_id])).rows[0];
  if (!o) throw hata(404, 'Öğrenci bulunamadı.', 'BULUNAMADI');
  const { rows } = await query(`
    SELECT m.mesaj_id, m.icerik, m.olusturma_tarihi, m.gonderen_id, m.alici_id, g.ad_soyad AS gonderen_ad, g.rol_tipi AS gonderen_rol
      FROM mesajlar m JOIN kullanicilar g ON g.kullanici_id=m.gonderen_id
     WHERE (m.gonderen_id=$1 OR m.alici_id=$1) AND m.alici_id IS NOT NULL
     ORDER BY m.olusturma_tarihi DESC LIMIT 300`, [id]);
  await denetimKaydi(req, 'ogrenci_mesajlari_incelendi', { hedefTuru: 'kullanici', hedefId: id });
  res.json({ ogrenci: maskeleAd(o.ad_soyad), mesajlar: rows.map((m) => ({ ...m, gonderen_ad: m.gonderen_rol === 'ogrenci' ? maskeleAd(m.gonderen_ad) : m.gonderen_ad })) });
}));

export default router;
