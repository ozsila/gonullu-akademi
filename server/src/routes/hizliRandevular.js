import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { query, tx } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v } from '../middleware/dogrulama.js';
import { kimlikDogrula, rolGerekli } from '../middleware/kimlik.js';
import { denetimKaydi } from '../lib/denetim.js';
import { bildir, cokluBildir, ioAl } from '../lib/bildirim.js';
import { maskeleAd, basHarfler } from '../lib/gizlilik.js';
import { tarihSaatMetni } from '../lib/zaman.js';

const router = Router();
router.use(kimlikDogrula);

const SURE = config.etut.sureDakika;
const DOGRULANMIS = `k.rol_tipi='egitmen' AND k.hesap_durumu='aktif' AND p.belge_dogrulama='dogrulandi' AND p.adli_sicil_durumu='dogrulandi'`;

function tamSaatBasiMi(tarih) {
  return tarih.getUTCMinutes() === 0 && tarih.getUTCSeconds() === 0 && tarih.getUTCMilliseconds() === 0;
}

async function uygunEgitmenIdleri(c, brans, sinavTuru) {
  const { rows } = await c.query(`
    SELECT k.kullanici_id
      FROM kullanicilar k
      JOIN egitmen_profilleri p ON p.kullanici_id = k.kullanici_id
     WHERE ${DOGRULANMIS}
       AND EXISTS (SELECT 1 FROM egitmen_branslari b WHERE b.egitmen_id = k.kullanici_id AND b.brans_adi = $1)
       AND EXISTS (SELECT 1 FROM egitmen_seviyeleri s WHERE s.egitmen_id = k.kullanici_id AND s.sinav_turu = $2)`,
  [brans, sinavTuru]);
  return rows.map((r) => r.kullanici_id);
}

function kapandiYayinla(egitmenIdleri, talepId) {
  const io = ioAl();
  if (!io) return;
  for (const id of new Set(egitmenIdleri)) {
    io.to(`kullanici:${id}`).emit('hizli-randevu:kapandi', { talep_id: talepId });
  }
}

function talepOzetiOgrenci(r) {
  const bas = new Date(r.baslangic_zamani).getTime();
  return {
    talep_id: r.talep_id,
    brans_adi: r.brans_adi,
    sinav_turu: r.sinav_turu,
    baslangic_zamani: r.baslangic_zamani,
    bitis_zamani: new Date(bas + SURE * 60_000),
    sure_dakika: SURE,
    durum: r.durum,
    oturum_id: r.oturum_id,
    oturum_durumu: r.oturum_durumu || null,
    egitmen: r.egitmen_ad ? { gorunen_ad: maskeleAd(r.egitmen_ad), bas_harfler: basHarfler(r.egitmen_ad) } : null,
    iptal_nedeni: r.iptal_nedeni,
    iptal_edilebilir: r.durum === 'beklemede' && bas > Date.now(),
    kabul_tarihi: r.kabul_tarihi,
    olusturma_tarihi: r.olusturma_tarihi,
  };
}

/** Öğrenci: kendi hızlı randevu taleplerini listeler */
router.get('/benim', rolGerekli('ogrenci'), sar(async (req, res) => {
  const { rows } = await query(`
    SELECT h.*, eg.ad_soyad AS egitmen_ad, o.oturum_durumu
      FROM hizli_randevu_talepleri h
      LEFT JOIN kullanicilar eg ON eg.kullanici_id = h.egitmen_id
      LEFT JOIN etut_oturumlari o ON o.oturum_id = h.oturum_id
     WHERE h.ogrenci_id = $1
     ORDER BY (h.durum = 'beklemede') DESC, h.baslangic_zamani DESC
     LIMIT 200`, [req.kullanici.kullanici_id]);
  res.json({ talepler: rows.map(talepOzetiOgrenci) });
}));

/** Doğrulanmış eğitmen: branş ve seviyesine uyan açık hızlı randevu talepleri */
router.get('/acik', rolGerekli('egitmen'), sar(async (req, res) => {
  const egitmenId = req.kullanici.kullanici_id;
  const { rows: dogru } = await query(`
    SELECT 1 FROM kullanicilar k JOIN egitmen_profilleri p ON p.kullanici_id = k.kullanici_id
     WHERE k.kullanici_id = $1 AND ${DOGRULANMIS}`, [egitmenId]);
  if (!dogru.length) throw hata(403, 'Hızlı randevu taleplerini yalnızca doğrulanmış eğitmenler görüntüleyebilir.', 'DOGRULANMAMIS');

  const { rows } = await query(`
    SELECT h.talep_id, h.brans_adi, h.sinav_turu, h.baslangic_zamani, h.olusturma_tarihi,
           og.ad_soyad AS ogrenci_ad, op.sinif,
           EXISTS (
             SELECT 1 FROM etut_oturumlari o JOIN musaitlik_takvimi t ON t.takvim_id = o.takvim_id
              WHERE o.egitmen_id = $1
                AND o.oturum_durumu IN ('beklemede','onaylandi','devam_ediyor')
                AND abs(extract(epoch FROM (t.baslangic_zamani - h.baslangic_zamani))) < 3600
           ) AS cakisma_var
      FROM hizli_randevu_talepleri h
      JOIN kullanicilar og ON og.kullanici_id = h.ogrenci_id AND og.hesap_durumu = 'aktif'
      LEFT JOIN ogrenci_profilleri op ON op.kullanici_id = h.ogrenci_id
     WHERE h.durum = 'beklemede'
       AND h.baslangic_zamani > now()
       AND EXISTS (SELECT 1 FROM egitmen_branslari b WHERE b.egitmen_id = $1 AND b.brans_adi = h.brans_adi)
       AND EXISTS (SELECT 1 FROM egitmen_seviyeleri s WHERE s.egitmen_id = $1 AND s.sinav_turu = h.sinav_turu)
     ORDER BY h.baslangic_zamani ASC
     LIMIT 100`, [egitmenId]);

  res.json({
    talepler: rows.map((r) => ({
      talep_id: r.talep_id,
      brans_adi: r.brans_adi,
      sinav_turu: r.sinav_turu,
      baslangic_zamani: r.baslangic_zamani,
      bitis_zamani: new Date(new Date(r.baslangic_zamani).getTime() + SURE * 60_000),
      sure_dakika: SURE,
      ogrenci: {
        gorunen_ad: maskeleAd(r.ogrenci_ad),
        bas_harfler: basHarfler(r.ogrenci_ad),
        sinav_turu: r.sinav_turu,
        sinif: r.sinif,
      },
      cakisma_var: r.cakisma_var,
      olusturma_tarihi: r.olusturma_tarihi,
    })),
  });
}));

/** Öğrenci: her gün, her saat başı ve her branş için hızlı randevu talebi açar (oda açılmaz). */
router.post('/', rolGerekli('ogrenci'), sar(async (req, res) => {
  const d = dogrula(z.object({
    brans_adi: v.brans,
    baslangic_zamani: z.coerce.date({ error: 'Geçerli bir tarih ve saat seçin.' }),
  }), req.body);

  if (!tamSaatBasiMi(d.baslangic_zamani)) {
    throw hata(400, 'Hızlı randevu talepleri yalnızca saat başı için oluşturulabilir (örn. 14:00, 15:00).', 'DOGRULAMA', { baslangic_zamani: 'Saat başı seçin.' });
  }
  const basMs = d.baslangic_zamani.getTime();
  if (basMs < Date.now() + config.etut.minRezervasyonDakika * 60_000) {
    throw hata(409, `Talepler en az ${config.etut.minRezervasyonDakika} dakika önceden oluşturulmalıdır.`, 'GEC_REZERVASYON');
  }
  if (basMs > Date.now() + 56 * 86_400_000) {
    throw hata(400, 'En fazla 8 hafta sonrasına kadar talep açabilirsiniz.', 'DOGRULAMA', { baslangic_zamani: 'En fazla 56 gün sonrası seçilebilir.' });
  }

  const ogrenciId = req.kullanici.kullanici_id;
  const sonuc = await tx(async (c) => {
    const k = (await c.query(`
      SELECT k.kullanici_id, k.hesap_durumu, op.sinav_turu
        FROM kullanicilar k
        LEFT JOIN ogrenci_profilleri op ON op.kullanici_id = k.kullanici_id
       WHERE k.kullanici_id = $1 FOR UPDATE OF k`, [ogrenciId])).rows[0];
    if (!k?.sinav_turu) throw hata(400, 'Öğrenci profiliniz eksik. Lütfen sınav türünüzü güncelleyin.', 'PROFIL_EKSIK');

    const etutCakisma = await c.query(`
      SELECT 1 FROM etut_oturumlari o JOIN musaitlik_takvimi t ON t.takvim_id = o.takvim_id
       WHERE o.ogrenci_id = $1 AND o.oturum_durumu IN ('beklemede','onaylandi','devam_ediyor')
         AND abs(extract(epoch FROM (t.baslangic_zamani - $2::timestamptz))) < 3600`, [ogrenciId, d.baslangic_zamani]);
    if (etutCakisma.rowCount) {
      throw hata(409, 'Bu saatte başka bir etüdünüz var. Aynı anda iki etüde katılamazsınız.', 'OGRENCI_CAKISMA');
    }

    const talepCakisma = await c.query(`
      SELECT 1 FROM hizli_randevu_talepleri
       WHERE ogrenci_id = $1 AND durum = 'beklemede'
         AND abs(extract(epoch FROM (baslangic_zamani - $2::timestamptz))) < 3600`, [ogrenciId, d.baslangic_zamani]);
    if (talepCakisma.rowCount) {
      throw hata(409, 'Bu saatte zaten bekleyen bir hızlı randevu talebiniz var.', 'OGRENCI_CAKISMA');
    }

    const gunluk = await c.query(`
      SELECT (
        (SELECT count(*)::int FROM etut_oturumlari o JOIN musaitlik_takvimi t ON t.takvim_id = o.takvim_id
          WHERE o.ogrenci_id = $1 AND o.oturum_durumu IN ('beklemede','onaylandi')
            AND (t.baslangic_zamani AT TIME ZONE 'Europe/Istanbul')::date = ($2::timestamptz AT TIME ZONE 'Europe/Istanbul')::date)
        +
        (SELECT count(*)::int FROM hizli_randevu_talepleri h
          WHERE h.ogrenci_id = $1 AND h.durum = 'beklemede'
            AND (h.baslangic_zamani AT TIME ZONE 'Europe/Istanbul')::date = ($2::timestamptz AT TIME ZONE 'Europe/Istanbul')::date)
      ) AS n`, [ogrenciId, d.baslangic_zamani]);
    if (gunluk.rows[0].n >= 3) {
      throw hata(409, 'Aynı gün için en fazla 3 etüt veya bekleyen talep planlayabilirsiniz.', 'GUNLUK_SINIR');
    }

    const { rows } = await c.query(`
      INSERT INTO hizli_randevu_talepleri (ogrenci_id, brans_adi, sinav_turu, baslangic_zamani)
      VALUES ($1, $2, $3, $4)
      RETURNING *`, [ogrenciId, d.brans_adi, k.sinav_turu, d.baslangic_zamani]);

    const egitmenler = await uygunEgitmenIdleri(c, d.brans_adi, k.sinav_turu);
    return { talep: rows[0], egitmenler };
  }).catch((err) => {
    if (err.code === '23505') throw hata(409, 'Bu saatte zaten bekleyen bir hızlı randevu talebiniz var.', 'OGRENCI_CAKISMA');
    throw err;
  });

  const zaman = tarihSaatMetni(sonuc.talep.baslangic_zamani);
  if (sonuc.egitmenler.length) {
    await cokluBildir(sonuc.egitmenler, {
      tur: 'hizli_randevu_talebi',
      baslik: 'Yeni hızlı randevu talebi',
      icerik: `${maskeleAd(req.kullanici.ad_soyad)} – ${sonuc.talep.brans_adi} (${sonuc.talep.sinav_turu}), ${zaman} (60 dk). İlk kabul eden eğitmenle birebir oda oluşturulur.`,
      baglanti: '/egitmen/randevular',
    });
  }

  await denetimKaydi(req, 'hizli_randevu_olusturuldu', {
    hedefTuru: 'hizli_randevu',
    hedefId: sonuc.talep.talep_id,
    detay: { brans_adi: sonuc.talep.brans_adi, sinav_turu: sonuc.talep.sinav_turu, bildirilen: sonuc.egitmenler.length },
  });

  const mesaj = sonuc.egitmenler.length
    ? `Talebiniz oluşturuldu ve uygun ${sonuc.egitmenler.length} doğrulanmış eğitmene bildirim gönderildi. İlk kabul eden eğitmenle 60 dakikalık oda oluşturulacak.`
    : 'Talebiniz kaydedildi ancak şu anda bu branş ve seviyede doğrulanmış eğitmen bulunmuyor. Eğitmen kabul edene kadar oda açılmayacaktır.';

  res.status(201).json({
    talep: talepOzetiOgrenci(sonuc.talep),
    bildirilen_egitmen_sayisi: sonuc.egitmenler.length,
    mesaj,
  });
}));

/** Doğrulanmış eğitmen: talebi ilk kabul eden kişi olarak 60 dakikalık onaylı oda oluşturur */
router.post('/:id/kabul', rolGerekli('egitmen'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const egitmenId = req.kullanici.kullanici_id;

  const sonuc = await tx(async (c) => {
    // Deadlock önleme: önce ilgili kullanıcı satırlarını artan ID sırasıyla kilitle
    const ilk = (await c.query('SELECT talep_id, ogrenci_id FROM hizli_randevu_talepleri WHERE talep_id = $1', [id])).rows[0];
    if (!ilk) throw hata(404, 'Hızlı randevu talebi bulunamadı.', 'BULUNAMADI');
    if (ilk.ogrenci_id === egitmenId) throw hata(403, 'Kendi talebinizi kabul edemezsiniz.', 'YETKISIZ');

    const kilitIdler = [ilk.ogrenci_id, egitmenId].sort((a, b) => a - b);
    const { rows: kilitSatirlari } = await c.query(
      'SELECT kullanici_id, ad_soyad, hesap_durumu, kurum_id FROM kullanicilar WHERE kullanici_id = ANY($1::int[]) ORDER BY kullanici_id FOR UPDATE',
      [kilitIdler]
    );
    const ogrenci = kilitSatirlari.find((k) => k.kullanici_id === ilk.ogrenci_id);
    const egitmen = kilitSatirlari.find((k) => k.kullanici_id === egitmenId);

    const talep = (await c.query('SELECT * FROM hizli_randevu_talepleri WHERE talep_id = $1 FOR UPDATE', [id])).rows[0];
    if (!talep) throw hata(404, 'Hızlı randevu talebi bulunamadı.', 'BULUNAMADI');
    if (talep.durum === 'kabul_edildi') {
      throw hata(409, 'Bu talep başka bir eğitmen tarafından kabul edildi.', 'TALEP_ALINDI');
    }
    if (talep.durum !== 'beklemede') {
      throw hata(409, 'Bu talep artık kabul edilemez (iptal edilmiş veya süresi dolmuş).', 'DURUM');
    }
    if (new Date(talep.baslangic_zamani).getTime() <= Date.now()) {
      throw hata(409, 'Başlangıç saati geçmiş bir talep kabul edilemez.', 'GECMIS');
    }

    const ep = (await c.query('SELECT belge_dogrulama, adli_sicil_durumu FROM egitmen_profilleri WHERE kullanici_id = $1', [egitmenId])).rows[0];
    if (!egitmen || egitmen.hesap_durumu !== 'aktif' || ep?.belge_dogrulama !== 'dogrulandi' || ep?.adli_sicil_durumu !== 'dogrulandi') {
      throw hata(403, 'Hızlı randevu taleplerini yalnızca doğrulanmış eğitmenler kabul edebilir.', 'DOGRULANMAMIS');
    }
    const bransUygun = await c.query('SELECT 1 FROM egitmen_branslari WHERE egitmen_id = $1 AND brans_adi = $2', [egitmenId, talep.brans_adi]);
    if (!bransUygun.rowCount) throw hata(403, `${talep.brans_adi} branşı profilinizde bulunmuyor.`, 'BRANS');
    const seviyeUygun = await c.query('SELECT 1 FROM egitmen_seviyeleri WHERE egitmen_id = $1 AND sinav_turu = $2', [egitmenId, talep.sinav_turu]);
    if (!seviyeUygun.rowCount) throw hata(403, `${talep.sinav_turu} sınav seviyesi profilinizde bulunmuyor.`, 'SEVIYE');
    if (!ogrenci || ogrenci.hesap_durumu !== 'aktif') {
      throw hata(409, 'Öğrenci hesabı artık aktif değil.', 'OGRENCI_PASIF');
    }

    const ogrenciCakisma = await c.query(`
      SELECT 1 FROM etut_oturumlari o JOIN musaitlik_takvimi t ON t.takvim_id = o.takvim_id
       WHERE o.ogrenci_id = $1 AND o.oturum_durumu IN ('beklemede','onaylandi','devam_ediyor')
         AND abs(extract(epoch FROM (t.baslangic_zamani - $2::timestamptz))) < 3600`, [talep.ogrenci_id, talep.baslangic_zamani]);
    if (ogrenciCakisma.rowCount) {
      throw hata(409, 'Öğrencinin bu saatte başka bir etüdü bulunduğu için talep kabul edilemedi.', 'OGRENCI_CAKISMA');
    }

    const egitmenCakisma = await c.query(`
      SELECT 1 FROM etut_oturumlari o JOIN musaitlik_takvimi t ON t.takvim_id = o.takvim_id
       WHERE o.egitmen_id = $1 AND o.oturum_durumu IN ('beklemede','onaylandi','devam_ediyor')
         AND abs(extract(epoch FROM (t.baslangic_zamani - $2::timestamptz))) < 3600`, [egitmenId, talep.baslangic_zamani]);
    if (egitmenCakisma.rowCount) {
      throw hata(409, 'Bu saatte başka bir etüdünüz bulunuyor.', 'EGITMEN_CAKISMA');
    }

    // Aynı saat başı için mevcut müsaitlik dilimini kullan veya yeni rezerve dilim oluştur
    let takvimId;
    const mevcutDilim = (await c.query(
      'SELECT * FROM musaitlik_takvimi WHERE egitmen_id = $1 AND baslangic_zamani = $2 FOR UPDATE',
      [egitmenId, talep.baslangic_zamani]
    )).rows[0];
    if (mevcutDilim) {
      if (mevcutDilim.rezerve_durumu) {
        throw hata(409, 'Bu saat diliminiz zaten rezerve edilmiş veya kapatılmış.', 'EGITMEN_CAKISMA');
      }
      if (mevcutDilim.brans_adi !== talep.brans_adi) {
        const gecmis = await c.query('SELECT 1 FROM etut_oturumlari WHERE takvim_id = $1', [mevcutDilim.takvim_id]);
        if (gecmis.rowCount) {
          throw hata(409, 'Bu saatte farklı bir branşta geçmiş oturumu olan diliminiz bulunuyor.', 'DILIM_FARKLI_BRANS');
        }
        await c.query('UPDATE musaitlik_takvimi SET brans_adi = $2, rezerve_durumu = true WHERE takvim_id = $1', [mevcutDilim.takvim_id, talep.brans_adi]);
      } else {
        await c.query('UPDATE musaitlik_takvimi SET rezerve_durumu = true WHERE takvim_id = $1', [mevcutDilim.takvim_id]);
      }
      takvimId = mevcutDilim.takvim_id;
    } else {
      const yeniDilim = await c.query(
        'INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani, rezerve_durumu) VALUES ($1,$2,$3,true) RETURNING takvim_id',
        [egitmenId, talep.brans_adi, talep.baslangic_zamani]
      );
      takvimId = yeniDilim.rows[0].takvim_id;
    }

    const oturum = (await c.query(
      `INSERT INTO etut_oturumlari (ogrenci_id, egitmen_id, takvim_id, oturum_durumu)
       VALUES ($1,$2,$3,'onaylandi') RETURNING oturum_id`,
      [talep.ogrenci_id, egitmenId, takvimId]
    )).rows[0];

    const guncel = (await c.query(
      `UPDATE hizli_randevu_talepleri
          SET durum = 'kabul_edildi', egitmen_id = $2, oturum_id = $3, kabul_tarihi = now()
        WHERE talep_id = $1 AND durum = 'beklemede'
        RETURNING *`,
      [id, egitmenId, oturum.oturum_id]
    )).rows[0];
    if (!guncel) throw hata(409, 'Bu talep başka bir eğitmen tarafından kabul edildi.', 'TALEP_ALINDI');

    const digerEgitmenler = (await uygunEgitmenIdleri(c, talep.brans_adi, talep.sinav_turu)).filter((x) => x !== egitmenId);
    return { talep: guncel, oturumId: oturum.oturum_id, ogrenci, egitmen, digerEgitmenler };
  }).catch((err) => {
    if (err.code === '23505') throw hata(409, 'Bu talep veya saat dilimi bu sırada başka bir işlemle alındı.', 'TALEP_ALINDI');
    throw err;
  });

  const zaman = tarihSaatMetni(sonuc.talep.baslangic_zamani);
  await bildir(sonuc.talep.ogrenci_id, {
    tur: 'hizli_randevu_kabul',
    baslik: 'Hızlı randevunuz kabul edildi',
    icerik: `${maskeleAd(sonuc.egitmen.ad_soyad)} – ${sonuc.talep.brans_adi}, ${zaman} (60 dk). Ders saatinde “Derse Katıl” butonunu kullanabilirsiniz.`,
    baglanti: '/ogrenci/etut-programim',
  });
  await bildir(egitmenId, {
    tur: 'hizli_randevu_kabul',
    baslik: 'Hızlı randevu onaylandı',
    icerik: `${maskeleAd(sonuc.ogrenci.ad_soyad)} – ${sonuc.talep.brans_adi}, ${zaman} (60 dk) birebir etüdünüz oluşturuldu.`,
    baglanti: '/egitmen/randevular',
  });
  kapandiYayinla(sonuc.digerEgitmenler, id);

  await denetimKaydi(req, 'hizli_randevu_kabul', {
    hedefTuru: 'hizli_randevu',
    hedefId: id,
    kurumId: sonuc.ogrenci.kurum_id,
    detay: { oturum_id: sonuc.oturumId },
  });

  res.json({
    talep_id: id,
    oturum_id: sonuc.oturumId,
    mesaj: 'Talebi kabul ettiniz! 60 dakikalık birebir etüt odası oluşturuldu.',
  });
}));

/** İptal: öğrenci kendi talebini, kurum yöneticisi kendi kurumundaki öğrencinin talebini iptal eder */
router.post('/:id/iptal', rolGerekli('ogrenci', 'kurum_yoneticisi'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const ben = req.kullanici;
  const { neden } = dogrula(
    z.object({
      neden: ben.rol_tipi === 'kurum_yoneticisi'
        ? v.metin('İptal nedeni', 3, 300)
        : v.istegeBagliMetin(300),
    }),
    req.body || {}
  );
  const kayitNedeni = neden || 'Öğrenci talebi iptal etti';

  const sonuc = await tx(async (c) => {
    const t = (await c.query(`
      SELECT h.*, og.kurum_id
        FROM hizli_randevu_talepleri h
        JOIN kullanicilar og ON og.kullanici_id = h.ogrenci_id
       WHERE h.talep_id = $1 FOR UPDATE OF h`, [id])).rows[0];
    if (!t) throw hata(404, 'Talep bulunamadı.', 'BULUNAMADI');
    if (ben.rol_tipi === 'ogrenci' && t.ogrenci_id !== ben.kullanici_id) {
      throw hata(404, 'Talep bulunamadı.', 'BULUNAMADI');
    }
    if (ben.rol_tipi === 'kurum_yoneticisi' && t.kurum_id !== ben.kurum_id) {
      throw hata(404, 'Talep bulunamadı.', 'BULUNAMADI');
    }
    if (t.durum !== 'beklemede') {
      throw hata(409, 'Yalnızca bekleyen hızlı randevu talepleri iptal edilebilir.', 'DURUM');
    }
    await c.query(
      `UPDATE hizli_randevu_talepleri
          SET durum = 'iptal', iptal_eden_id = $2, iptal_nedeni = $3
        WHERE talep_id = $1`,
      [id, ben.kullanici_id, kayitNedeni]
    );
    const egitmenler = await uygunEgitmenIdleri(c, t.brans_adi, t.sinav_turu);
    return { talep: t, egitmenler };
  });

  if (ben.rol_tipi === 'kurum_yoneticisi') {
    await bildir(sonuc.talep.ogrenci_id, {
      tur: 'hizli_randevu_iptal',
      baslik: 'Hızlı randevu talebiniz iptal edildi',
      icerik: `${sonuc.talep.brans_adi}, ${tarihSaatMetni(sonuc.talep.baslangic_zamani)} talebiniz kurum yöneticisi tarafından iptal edildi. Neden: ${kayitNedeni}`,
      baglanti: '/ogrenci/etut-programim',
    });
  }
  kapandiYayinla(sonuc.egitmenler, id);

  await denetimKaydi(req, 'hizli_randevu_iptal', {
    hedefTuru: 'hizli_randevu',
    hedefId: id,
    kurumId: sonuc.talep.kurum_id,
    detay: { neden: kayitNedeni },
  });

  res.json({ mesaj: 'Hızlı randevu talebi iptal edildi.' });
}));

export default router;
