import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { query, tx } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v } from '../middleware/dogrulama.js';
import { kimlikDogrula, rolGerekli } from '../middleware/kimlik.js';
import { denetimKaydi } from '../lib/denetim.js';
import { bildir } from '../lib/bildirim.js';
import { maskeleAd, basHarfler } from '../lib/gizlilik.js';
import { tarihSaatMetni } from '../lib/zaman.js';
import { oturumGetir, erisimTuru, katilimPenceresi, oturumBitir, bitisZamani } from '../lib/etut.js';

const router = Router();
router.use(kimlikDogrula);

const SURE = config.etut.sureDakika;

function oturumOzeti(r, ben) {
  const ogrenciyim = ben.kullanici_id === r.ogrenci_id;
  const bas = new Date(r.planlanan_baslangic).getTime();
  const simdi = Date.now();
  const karsiAd = ogrenciyim ? r.egitmen_ad : r.ogrenci_ad;
  const egitmenIptalSiniri = bas - config.etut.egitmenIptalSaat * 3_600_000;
  return {
    oturum_id: r.oturum_id,
    oturum_durumu: r.oturum_durumu,
    brans_adi: r.brans_adi,
    planlanan_baslangic: r.planlanan_baslangic,
    planlanan_bitis: new Date(bas + SURE * 60_000),
    sure_dakika: SURE,
    baslama_zamani: r.baslama_zamani,
    bitis_zamani: r.bitis_zamani,
    gerceklesen_dakika: r.baslama_zamani && r.bitis_zamani ? Math.round((new Date(r.bitis_zamani) - new Date(r.baslama_zamani)) / 60_000) : null,
    karsi_taraf: { gorunen_ad: maskeleAd(karsiAd), bas_harfler: basHarfler(karsiAd), rol: ogrenciyim ? 'egitmen' : 'ogrenci' },
    ogrenci_bilgi: ogrenciyim ? null : { sinav_turu: r.sinav_turu, sinif: r.sinif },
    iptal_nedeni: r.iptal_nedeni,
    katilabilir: r.oturum_durumu === 'devam_ediyor' || (r.oturum_durumu === 'onaylandi' && katilimPenceresi(r.planlanan_baslangic, simdi)),
    iptal_edilebilir: ['beklemede', 'onaylandi'].includes(r.oturum_durumu) && bas > simdi &&
      (ogrenciyim || r.oturum_durumu === 'beklemede' || simdi <= egitmenIptalSiniri),
    egitmen_iptal_siniri: ogrenciyim ? null : new Date(egitmenIptalSiniri),
    degerlendirdim: Boolean(r.degerlendirdim),
  };
}

const LISTE_SQL = `
  SELECT o.*, t.baslangic_zamani AS planlanan_baslangic, t.brans_adi,
         og.ad_soyad AS ogrenci_ad, eg.ad_soyad AS egitmen_ad, op.sinav_turu, op.sinif,
         EXISTS (SELECT 1 FROM degerlendirmeler d WHERE d.oturum_id=o.oturum_id AND d.degerlendiren_id=$1) AS degerlendirdim
    FROM etut_oturumlari o
    JOIN musaitlik_takvimi t ON t.takvim_id=o.takvim_id
    JOIN kullanicilar og ON og.kullanici_id=o.ogrenci_id
    JOIN kullanicilar eg ON eg.kullanici_id=o.egitmen_id
    LEFT JOIN ogrenci_profilleri op ON op.kullanici_id=o.ogrenci_id`;

/** Kullanıcının kendi etütleri (öğrenci veya eğitmen) */
router.get('/', rolGerekli('ogrenci', 'egitmen'), sar(async (req, res) => {
  const ben = req.kullanici;
  const alan = ben.rol_tipi === 'ogrenci' ? 'o.ogrenci_id' : 'o.egitmen_id';
  const { rows } = await query(`${LISTE_SQL} WHERE ${alan} = $1 ORDER BY t.baslangic_zamani DESC LIMIT 300`, [ben.kullanici_id]);
  res.json({ oturumlar: rows.map((r) => oturumOzeti(r, ben)) });
}));

/** Öğrenci paneli özet istatistikleri ve aylık çalışma süresi */
router.get('/ozet', rolGerekli('ogrenci', 'egitmen'), sar(async (req, res) => {
  const ben = req.kullanici;
  const alan = ben.rol_tipi === 'ogrenci' ? 'ogrenci_id' : 'egitmen_id';
  const { rows } = await query(`
    SELECT
      (SELECT coalesce(sum(extract(epoch FROM (bitis_zamani - baslama_zamani)))/60, 0) FROM etut_oturumlari WHERE ${alan}=$1 AND oturum_durumu='tamamlandi') AS toplam_dakika,
      (SELECT count(*) FROM etut_oturumlari WHERE ${alan}=$1 AND oturum_durumu='tamamlandi') AS tamamlanan,
      (SELECT count(*) FROM etut_oturumlari o JOIN musaitlik_takvimi t USING (takvim_id)
        WHERE o.${alan}=$1 AND o.oturum_durumu IN ('beklemede','onaylandi','devam_ediyor') AND t.baslangic_zamani + interval '60 minutes' > now()) AS yaklasan,
      (SELECT count(*) FROM etut_oturumlari WHERE ${alan}=$1 AND oturum_durumu='beklemede') AS onay_bekleyen,
      (SELECT count(*) FROM kitap_talepleri WHERE ogrenci_id=$1 AND teslimat_durumu IN ('talep_alindi','adres_onaylandi','yolda')) AS bekleyen_kitap`, [ben.kullanici_id]);
  const aylik = await query(`
    WITH aylar AS (
      SELECT generate_series(date_trunc('month', now() AT TIME ZONE 'Europe/Istanbul') - interval '5 months',
                             date_trunc('month', now() AT TIME ZONE 'Europe/Istanbul'), interval '1 month') AS ay)
    SELECT to_char(a.ay, 'YYYY-MM') AS ay,
           coalesce(round(sum(extract(epoch FROM (o.bitis_zamani - o.baslama_zamani)))/60), 0) AS dakika
      FROM aylar a
      LEFT JOIN etut_oturumlari o ON o.${alan}=$1 AND o.oturum_durumu='tamamlandi'
           AND date_trunc('month', o.baslama_zamani AT TIME ZONE 'Europe/Istanbul') = a.ay
     GROUP BY a.ay ORDER BY a.ay`, [ben.kullanici_id]);
  res.json({ ...rows[0], toplam_dakika: Math.round(rows[0].toplam_dakika), aylik: aylik.rows, aylik_hedef_dakika: 480 });
}));

/** Randevu oluşturma (öğrenci). Çakışma hem satır kilidiyle hem kısmi benzersiz indeksle engellenir. */
router.post('/', rolGerekli('ogrenci'), sar(async (req, res) => {
  const { takvim_id } = dogrula(z.object({ takvim_id: v.id }), req.body);
  const ogrenciId = req.kullanici.kullanici_id;
  const sonuc = await tx(async (c) => {
    const onBilgi = (await c.query('SELECT egitmen_id FROM musaitlik_takvimi WHERE takvim_id=$1', [takvim_id])).rows[0];
    if (!onBilgi) throw hata(404, 'Seçilen zaman dilimi bulunamadı.', 'BULUNAMADI');
    // Deadlock önleme: hızlı randevu kabulüyle aynı kilit sırası (kullanicilar artan ID -> musaitlik_takvimi)
    const kilitIdler = [ogrenciId, onBilgi.egitmen_id].sort((a, b) => a - b);
    await c.query('SELECT kullanici_id FROM kullanicilar WHERE kullanici_id = ANY($1::int[]) ORDER BY kullanici_id FOR UPDATE', [kilitIdler]);

    const dilim = (await c.query(`
      SELECT t.*, k.ad_soyad AS egitmen_ad, k.hesap_durumu, p.belge_dogrulama, p.adli_sicil_durumu
        FROM musaitlik_takvimi t JOIN kullanicilar k ON k.kullanici_id=t.egitmen_id
        JOIN egitmen_profilleri p ON p.kullanici_id=t.egitmen_id
       WHERE t.takvim_id=$1 FOR UPDATE OF t`, [takvim_id])).rows[0];
    if (!dilim) throw hata(404, 'Seçilen zaman dilimi bulunamadı.', 'BULUNAMADI');
    if (dilim.hesap_durumu !== 'aktif' || dilim.belge_dogrulama !== 'dogrulandi' || dilim.adli_sicil_durumu !== 'dogrulandi') {
      throw hata(409, 'Bu eğitmen şu anda randevu kabul etmiyor.', 'EGITMEN_UYGUN_DEGIL');
    }
    if (dilim.rezerve_durumu) throw hata(409, 'Bu saat dilimi başka bir öğrenci tarafından alındı. Lütfen başka bir saat seçin.', 'DILIM_DOLU');
    if (new Date(dilim.baslangic_zamani).getTime() < Date.now() + config.etut.minRezervasyonDakika * 60_000) {
      throw hata(409, `Randevular en az ${config.etut.minRezervasyonDakika} dakika önceden oluşturulmalıdır.`, 'GEC_REZERVASYON');
    }
    const profil = (await c.query('SELECT sinav_turu FROM ogrenci_profilleri WHERE kullanici_id=$1', [ogrenciId])).rows[0];
    const seviye = await c.query('SELECT 1 FROM egitmen_seviyeleri WHERE egitmen_id=$1 AND sinav_turu=$2', [dilim.egitmen_id, profil?.sinav_turu]);
    if (!seviye.rowCount) throw hata(409, `Bu eğitmen ${profil?.sinav_turu} seviyesinde destek vermiyor.`, 'SEVIYE');
    const cakisma = await c.query(`
      SELECT 1 FROM etut_oturumlari o JOIN musaitlik_takvimi t ON t.takvim_id=o.takvim_id
       WHERE o.ogrenci_id=$1 AND o.oturum_durumu IN ('beklemede','onaylandi','devam_ediyor')
         AND abs(extract(epoch FROM (t.baslangic_zamani - $2::timestamptz))) < 3600`, [ogrenciId, dilim.baslangic_zamani]);
    if (cakisma.rowCount) throw hata(409, 'Bu saatte başka bir etüdünüz var. Aynı anda iki etüde katılamazsınız.', 'OGRENCI_CAKISMA');
    const talepCakisma = await c.query(`
      SELECT 1 FROM hizli_randevu_talepleri
       WHERE ogrenci_id=$1 AND durum='beklemede'
         AND abs(extract(epoch FROM (baslangic_zamani - $2::timestamptz))) < 3600`, [ogrenciId, dilim.baslangic_zamani]);
    if (talepCakisma.rowCount) throw hata(409, 'Bu saatte bekleyen bir hızlı randevu talebiniz var. Önce talebinizi iptal edin veya farklı bir saat seçin.', 'OGRENCI_CAKISMA');
    const gunluk = await c.query(`
      SELECT (
        (SELECT count(*)::int FROM etut_oturumlari o JOIN musaitlik_takvimi t ON t.takvim_id=o.takvim_id
          WHERE o.ogrenci_id=$1 AND o.oturum_durumu IN ('beklemede','onaylandi')
            AND (t.baslangic_zamani AT TIME ZONE 'Europe/Istanbul')::date = ($2::timestamptz AT TIME ZONE 'Europe/Istanbul')::date)
        +
        (SELECT count(*)::int FROM hizli_randevu_talepleri h
          WHERE h.ogrenci_id=$1 AND h.durum='beklemede'
            AND (h.baslangic_zamani AT TIME ZONE 'Europe/Istanbul')::date = ($2::timestamptz AT TIME ZONE 'Europe/Istanbul')::date)
      ) AS n`, [ogrenciId, dilim.baslangic_zamani]);
    if (gunluk.rows[0].n >= 3) throw hata(409, 'Aynı gün için en fazla 3 etüt planlayabilirsiniz.', 'GUNLUK_SINIR');

    await c.query('UPDATE musaitlik_takvimi SET rezerve_durumu=true WHERE takvim_id=$1', [takvim_id]);
    const { rows } = await c.query(
      `INSERT INTO etut_oturumlari (ogrenci_id, egitmen_id, takvim_id, oturum_durumu) VALUES ($1,$2,$3,'beklemede') RETURNING oturum_id`,
      [ogrenciId, dilim.egitmen_id, takvim_id]);
    return { oturumId: rows[0].oturum_id, dilim };
  }).catch((err) => {
    if (err.code === '23505') throw hata(409, 'Bu saat dilimi başka bir öğrenci tarafından alındı. Lütfen başka bir saat seçin.', 'DILIM_DOLU');
    throw err;
  });

  const zaman = tarihSaatMetni(sonuc.dilim.baslangic_zamani);
  await bildir(sonuc.dilim.egitmen_id, { tur: 'randevu_olusturuldu', baslik: 'Yeni randevu talebi', icerik: `${maskeleAd(req.kullanici.ad_soyad)} – ${sonuc.dilim.brans_adi}, ${zaman} (60 dk). Lütfen onaylayın.`, baglanti: '/egitmen/randevular' });
  await bildir(ogrenciId, { tur: 'randevu_olusturuldu', baslik: 'Randevunuz oluşturuldu', icerik: `${maskeleAd(sonuc.dilim.egitmen_ad)} – ${sonuc.dilim.brans_adi}, ${zaman}. Eğitmen onayı bekleniyor.`, baglanti: '/ogrenci/etut-programim' });
  await denetimKaydi(req, 'randevu_olusturuldu', { hedefTuru: 'oturum', hedefId: sonuc.oturumId });
  res.status(201).json({ oturum_id: sonuc.oturumId, mesaj: 'Randevunuz oluşturuldu. Eğitmen onayladığında bildirim alacaksınız.' });
}));

/** Eğitmen randevuyu onaylar */
router.post('/:id/onayla', rolGerekli('egitmen'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const o = await oturumGetir(id);
  if (!o || o.egitmen_id !== req.kullanici.kullanici_id) throw hata(404, 'Randevu bulunamadı.', 'BULUNAMADI');
  if (o.oturum_durumu !== 'beklemede') throw hata(409, 'Yalnızca onay bekleyen randevular onaylanabilir.', 'DURUM');
  if (new Date(o.planlanan_baslangic) < new Date()) throw hata(409, 'Başlangıç saati geçmiş bir randevu onaylanamaz.', 'GECMIS');
  await query(`UPDATE etut_oturumlari SET oturum_durumu='onaylandi' WHERE oturum_id=$1 AND oturum_durumu='beklemede'`, [id]);
  await bildir(o.ogrenci_id, { tur: 'randevu_onaylandi', baslik: 'Randevunuz onaylandı', icerik: `${maskeleAd(o.egitmen_ad)} – ${o.brans_adi}, ${tarihSaatMetni(o.planlanan_baslangic)}. Ders saatinde “Derse Katıl” butonunu kullanabilirsiniz.`, baglanti: '/ogrenci/etut-programim' });
  await denetimKaydi(req, 'randevu_onaylandi', { hedefTuru: 'oturum', hedefId: id, kurumId: o.ogrenci_kurum_id });
  res.json({ mesaj: 'Randevu onaylandı. Öğrenciye bildirim gönderildi.' });
}));

/** İptal: öğrenci başlangıca kadar; eğitmen onaylı randevuyu en az 6 saat önceden; kurum yöneticisi kendi öğrencilerinin etütlerini */
router.post('/:id/iptal', rolGerekli('ogrenci', 'egitmen', 'kurum_yoneticisi'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const { neden } = dogrula(z.object({ neden: v.metin('İptal nedeni', 3, 300) }), req.body);
  const ben = req.kullanici;
  const o = await oturumGetir(id);
  const erisim = erisimTuru(ben, o);
  if (!erisim) throw hata(404, 'Randevu bulunamadı.', 'BULUNAMADI');
  if (!['beklemede', 'onaylandi'].includes(o.oturum_durumu)) throw hata(409, 'Bu etüt iptal edilemez (başlamış, tamamlanmış veya zaten iptal edilmiş).', 'DURUM');
  const bas = new Date(o.planlanan_baslangic).getTime();
  if (bas <= Date.now()) throw hata(409, 'Başlangıç saati geçmiş bir etüt iptal edilemez.', 'GECMIS');
  if (ben.kullanici_id === o.egitmen_id && o.oturum_durumu === 'onaylandi' && bas - Date.now() < config.etut.egitmenIptalSaat * 3_600_000) {
    throw hata(409, `Eğitmenler onaylı randevuları en az ${config.etut.egitmenIptalSaat} saat önceden iptal edebilir. Acil durumlarda kurum yöneticisiyle iletişime geçin.`, 'IPTAL_SURESI');
  }
  await tx(async (c) => {
    const r = await c.query(`UPDATE etut_oturumlari SET oturum_durumu='iptal', iptal_eden_id=$2, iptal_nedeni=$3
       WHERE oturum_id=$1 AND oturum_durumu IN ('beklemede','onaylandi') RETURNING takvim_id`, [id, ben.kullanici_id, neden]);
    if (!r.rowCount) throw hata(409, 'Etüt durumu değişti, lütfen sayfayı yenileyin.', 'DURUM');
    await c.query('UPDATE musaitlik_takvimi SET rezerve_durumu=false WHERE takvim_id=$1 AND baslangic_zamani > now()', [o.takvim_id]);
  });
  const zaman = tarihSaatMetni(o.planlanan_baslangic);
  const iptalEden = erisim === 'gozlemci' ? 'Kurum yöneticisi' : ben.kullanici_id === o.ogrenci_id ? maskeleAd(o.ogrenci_ad) : maskeleAd(o.egitmen_ad);
  for (const hedef of [o.ogrenci_id, o.egitmen_id].filter((x) => x !== ben.kullanici_id)) {
    await bildir(hedef, { tur: 'randevu_iptal', baslik: 'Randevu iptal edildi', icerik: `${o.brans_adi}, ${zaman} etüdü ${iptalEden} tarafından iptal edildi. Neden: ${neden}`, baglanti: hedef === o.ogrenci_id ? '/ogrenci/etut-programim' : '/egitmen/randevular' });
  }
  await denetimKaydi(req, 'randevu_iptal', { hedefTuru: 'oturum', hedefId: id, kurumId: o.ogrenci_kurum_id, detay: { neden } });
  res.json({ mesaj: 'Randevu iptal edildi ve karşı tarafa bildirim gönderildi.' });
}));

/** Oturum ayrıntısı (canlı oda için) */
router.get('/:id', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const o = await oturumGetir(id);
  const erisim = erisimTuru(req.kullanici, o);
  if (!erisim) throw hata(404, 'Etüt bulunamadı.', 'BULUNAMADI');
  const ben = req.kullanici;
  res.json({
    oturum: {
      oturum_id: o.oturum_id, oturum_durumu: o.oturum_durumu, brans_adi: o.brans_adi,
      planlanan_baslangic: o.planlanan_baslangic, baslama_zamani: o.baslama_zamani, bitis_zamani: o.bitis_zamani,
      planlanan_bitis_sayac: bitisZamani(o),
      ogrenci: { kullanici_id: o.ogrenci_id, gorunen_ad: maskeleAd(o.ogrenci_ad), bas_harfler: basHarfler(o.ogrenci_ad), sinav_turu: o.sinav_turu, sinif: o.sinif },
      egitmen: { kullanici_id: o.egitmen_id, gorunen_ad: maskeleAd(o.egitmen_ad), bas_harfler: basHarfler(o.egitmen_ad) },
      erisim, rolum: erisim === 'gozlemci' ? 'gozlemci' : ben.kullanici_id === o.ogrenci_id ? 'ogrenci' : 'egitmen',
      katilabilir: o.oturum_durumu === 'devam_ediyor' || (o.oturum_durumu === 'onaylandi' && katilimPenceresi(o.planlanan_baslangic)),
      degerlendirdim: (await query('SELECT 1 FROM degerlendirmeler WHERE oturum_id=$1 AND degerlendiren_id=$2', [id, ben.kullanici_id])).rowCount > 0,
    },
  });
}));

/** Katılımcı oturumu süresinden önce bitirir */
router.post('/:id/bitir', rolGerekli('ogrenci', 'egitmen'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const o = await oturumGetir(id);
  if (erisimTuru(req.kullanici, o) !== 'katilimci') throw hata(404, 'Etüt bulunamadı.', 'BULUNAMADI');
  if (o.oturum_durumu !== 'devam_ediyor') throw hata(409, 'Yalnızca devam eden etütler sonlandırılabilir.', 'DURUM');
  await oturumBitir(id, 'katilimci_bitirdi', req.kullanici.kullanici_id);
  res.json({ mesaj: 'Etüt sonlandırıldı.' });
}));

/** Oturum sonu değerlendirme – yalnızca tamamlanmış oturumlar, kişi başı bir kez */
router.post('/:id/degerlendir', rolGerekli('ogrenci', 'egitmen'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const d = dogrula(z.object({
    puan: z.coerce.number().int().min(1, 'Puan 1–5 arasında olmalıdır.').max(5, 'Puan 1–5 arasında olmalıdır.'),
    verimlilik: z.coerce.number().int().min(1, 'Verimlilik 1–5 arasında olmalıdır.').max(5, 'Verimlilik 1–5 arasında olmalıdır.'),
    aciklama: v.istegeBagliMetin(1000),
  }), req.body);
  const o = await oturumGetir(id);
  if (erisimTuru(req.kullanici, o) !== 'katilimci') throw hata(404, 'Etüt bulunamadı.', 'BULUNAMADI');
  if (o.oturum_durumu !== 'tamamlandi') throw hata(409, 'Yalnızca tamamlanmış etütler değerlendirilebilir.', 'DURUM');
  try {
    await query('INSERT INTO degerlendirmeler (oturum_id, degerlendiren_id, puan, verimlilik, aciklama) VALUES ($1,$2,$3,$4,$5)',
      [id, req.kullanici.kullanici_id, d.puan, d.verimlilik, d.aciklama]);
  } catch (err) {
    if (err.code === '23505') throw hata(409, 'Bu etüdü zaten değerlendirdiniz.', 'TEKRAR');
    throw err;
  }
  if (req.kullanici.kullanici_id === o.ogrenci_id) {
    await bildir(o.egitmen_id, { tur: 'geri_bildirim', baslik: 'Yeni öğrenci geri bildirimi', icerik: `${o.brans_adi} etüdünüz ${d.puan}/5 puan aldı.`, baglanti: '/egitmen/geri-bildirimler' });
  }
  await denetimKaydi(req, 'degerlendirme', { hedefTuru: 'oturum', hedefId: id, kurumId: o.ogrenci_kurum_id });
  res.status(201).json({ mesaj: 'Değerlendirmeniz için teşekkürler!' });
}));

/** Eğitmenin aldığı öğrenci geri bildirimleri */
router.get('/geri-bildirim/hakkimda', rolGerekli('egitmen'), sar(async (req, res) => {
  const { rows } = await query(`
    SELECT d.degerlendirme_id, d.puan, d.verimlilik, d.aciklama, d.olusturma_tarihi, t.brans_adi, t.baslangic_zamani, og.ad_soyad AS ogrenci_ad
      FROM degerlendirmeler d JOIN etut_oturumlari o USING (oturum_id)
      JOIN musaitlik_takvimi t ON t.takvim_id=o.takvim_id
      JOIN kullanicilar og ON og.kullanici_id=o.ogrenci_id
     WHERE o.egitmen_id=$1 AND d.degerlendiren_id=o.ogrenci_id ORDER BY d.olusturma_tarihi DESC`, [req.kullanici.kullanici_id]);
  const ort = rows.length ? rows.reduce((t, r) => t + r.puan, 0) / rows.length : null;
  const ortV = rows.length ? rows.reduce((t, r) => t + r.verimlilik, 0) / rows.length : null;
  res.json({
    ortalama_puan: ort && Number(ort.toFixed(2)), ortalama_verimlilik: ortV && Number(ortV.toFixed(2)), hedef: 4.5,
    geri_bildirimler: rows.map(({ ogrenci_ad, ...r }) => ({ ...r, ogrenci: maskeleAd(ogrenci_ad) })),
  });
}));

export default router;
