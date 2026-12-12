import { Router } from 'express';
import { z } from 'zod';
import { query, tx } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v, KITAP_DERSLERI, SINIFLAR } from '../middleware/dogrulama.js';
import { kimlikDogrula, rolGerekli } from '../middleware/kimlik.js';
import { denetimKaydi } from '../lib/denetim.js';
import { bildir, cokluBildir, kurumYoneticileri } from '../lib/bildirim.js';
import { yukleyici, dosyaKaydet, dosyaSil, GORSEL_TURLERI } from '../lib/dosya.js';
import { maskeleAd } from '../lib/gizlilik.js';

const router = Router();

const KONDISYONLAR = ['yeni_gibi', 'cok_iyi', 'hafif_yipranmis'];
const coklu = (izinli) => z.preprocess((x) => (x === undefined || x === '' ? [] : Array.isArray(x) ? x : String(x).split(',')), z.array(z.enum(izinli)).max(20));

const KITAP_SEC = `
  SELECT k.kitap_id, k.kitap_adi, k.sinif_sinav_turu, k.kondisyon_durumu, k.ders_adi, k.sinif, k.yayinevi, k.aciklama,
         k.cozum_durumu, k.ilan_durumu, k.olusturma_tarihi, k.inceleme_notu,
         (SELECT dosya_yolu FROM kitap_gorselleri g WHERE g.kitap_id=k.kitap_id AND g.gorsel_turu='kapak' ORDER BY sira LIMIT 1) AS kapak,
         (SELECT coalesce(json_agg(dosya_yolu ORDER BY sira), '[]') FROM kitap_gorselleri g WHERE g.kitap_id=k.kitap_id AND g.gorsel_turu='ic_sayfa') AS ic_sayfalar
    FROM kitaplar k`;

const gorselUrl = (yol) => (yol ? `/uploads/${yol}` : null);
const kitapCikti = (r) => ({ ...r, kapak: gorselUrl(r.kapak), ic_sayfalar: (r.ic_sayfalar || []).map(gorselUrl) });

// ------------------------------------------------------------------ HERKESE AÇIK LİSTE
router.get('/', sar(async (req, res) => {
  const f = dogrula(z.object({
    sinav_turu: coklu(['LGS', 'TYT', 'AYT']),
    ders: coklu(KITAP_DERSLERI),
    kondisyon: coklu(KONDISYONLAR),
    ara: z.string().trim().max(80).optional().transform((x) => x || null),
    sayfa: z.coerce.number().int().min(1).max(500).default(1),
  }), req.query);
  const limit = 24;
  const params = [f.sinav_turu.length ? f.sinav_turu : null, f.ders.length ? f.ders : null, f.kondisyon.length ? f.kondisyon : null,
    f.ara ? `%${f.ara.replace(/[%_\\]/g, '\\$&')}%` : null];
  const kosul = `WHERE k.ilan_durumu IN ('yayinda','talep_edildi')
      AND ($1::text[] IS NULL OR k.sinif_sinav_turu = ANY($1))
      AND ($2::text[] IS NULL OR k.ders_adi = ANY($2))
      AND ($3::text[] IS NULL OR k.kondisyon_durumu = ANY($3))
      AND ($4::text IS NULL OR k.kitap_adi ILIKE $4 OR k.yayinevi ILIKE $4)`;
  const [liste, sayi] = await Promise.all([
    query(`${KITAP_SEC} ${kosul} ORDER BY (k.ilan_durumu='yayinda') DESC, k.olusturma_tarihi DESC LIMIT ${limit} OFFSET ${(f.sayfa - 1) * limit}`, params),
    query(`SELECT count(*) AS n FROM kitaplar k ${kosul}`, params),
  ]);
  res.json({ kitaplar: liste.rows.map(kitapCikti), toplam: sayi.rows[0].n, sayfa: f.sayfa, sayfa_boyutu: limit });
}));

// ------------------------------------------------------------------ BAĞIŞÇI: KENDİ İLANLARI
router.get('/benim', kimlikDogrula, rolGerekli('bagisci'), sar(async (req, res) => {
  const { rows } = await query(`${KITAP_SEC} WHERE k.bagisci_id=$1 ORDER BY k.olusturma_tarihi DESC`, [req.kullanici.kullanici_id]);
  const talepler = await query(`
    SELECT t.talep_id, t.kitap_id, t.talep_tarihi, t.teslimat_durumu, t.guncelleme_tarihi,
           CASE WHEN t.teslimat_durumu IN ('adres_onaylandi','yolda') THEN t.teslimat_adresi END AS teslimat_adresi,
           ku.kurum_adi, ku.sorumlu_eposta, op.sinav_turu
      FROM kitap_talepleri t JOIN kitaplar k ON k.kitap_id=t.kitap_id
      JOIN kullanicilar og ON og.kullanici_id=t.ogrenci_id
      JOIN sevgi_evleri_kurumlar ku ON ku.kurum_id=og.kurum_id
      LEFT JOIN ogrenci_profilleri op ON op.kullanici_id=t.ogrenci_id
     WHERE k.bagisci_id=$1 ORDER BY t.talep_tarihi DESC`, [req.kullanici.kullanici_id]);
  // Bağışçı öğrencinin kimliğini görmez; yalnızca koordinasyonu yürüten kurumu görür.
  res.json({ kitaplar: rows.map(kitapCikti), talepler: talepler.rows.map((t) => ({ ...t, sorumlu_eposta: ['adres_onaylandi', 'yolda'].includes(t.teslimat_durumu) ? t.sorumlu_eposta : null })) });
}));

router.get('/:id', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const { rows } = await query(`${KITAP_SEC} WHERE k.kitap_id=$1 AND k.ilan_durumu IN ('yayinda','talep_edildi')`, [id]);
  if (!rows[0]) throw hata(404, 'Kitap ilanı bulunamadı.', 'BULUNAMADI');
  res.json({ kitap: kitapCikti(rows[0]) });
}));

// ------------------------------------------------------------------ BAĞIŞÇI: İLAN OLUŞTUR / GÜNCELLE / SİL
const ilanSemasi = z.object({
  kitap_adi: v.metin('Kitap adı', 3, 150),
  ders_adi: z.enum(KITAP_DERSLERI, { error: 'Ders seçin.' }),
  sinif_sinav_turu: v.sinavTuru,
  sinif: z.enum(SINIFLAR, { error: 'Sınıf seçin.' }),
  kondisyon_durumu: z.enum(KONDISYONLAR, { error: 'Kondisyon seçin.' }),
  cozum_durumu: z.enum(['cozumsuz', 'az_cozulmus'], { error: 'Yalnızca çözümsüz veya az çözülmüş kitaplar kabul edilir.' }),
  yayinevi: v.istegeBagliMetin(100),
  aciklama: v.istegeBagliMetin(600),
});
const gorselAlanlari = yukleyici.fields([{ name: 'kapak', maxCount: 1 }, { name: 'ic_sayfalar', maxCount: 5 }]);

async function gorselleriKaydet(c, kitapId, kapak, icSayfalar, kaydedilenler) {
  if (kapak) {
    const k = await dosyaKaydet(kapak, { izinliTurler: GORSEL_TURLERI, altDizin: 'kitaplar' });
    kaydedilenler.push(k.goreliYol);
    await c.query(`INSERT INTO kitap_gorselleri (kitap_id, gorsel_turu, dosya_yolu, sira) VALUES ($1,'kapak',$2,0)`, [kitapId, k.goreliYol]);
  }
  for (const [i, f] of (icSayfalar || []).entries()) {
    const k = await dosyaKaydet(f, { izinliTurler: GORSEL_TURLERI, altDizin: 'kitaplar' });
    kaydedilenler.push(k.goreliYol);
    await c.query(`INSERT INTO kitap_gorselleri (kitap_id, gorsel_turu, dosya_yolu, sira) VALUES ($1,'ic_sayfa',$2,$3)`, [kitapId, k.goreliYol, i + 1]);
  }
}

router.post('/', kimlikDogrula, rolGerekli('bagisci'), gorselAlanlari, sar(async (req, res) => {
  const d = dogrula(ilanSemasi, req.body);
  const kapak = req.files?.kapak?.[0];
  const ic = req.files?.ic_sayfalar || [];
  const eksik = {};
  if (!kapak) eksik.kapak = 'Kitap kapak fotoğrafı zorunludur.';
  if (!ic.length) eksik.ic_sayfalar = 'En az bir iç sayfa fotoğrafı zorunludur (kullanılabilirlik kontrolü için).';
  if (Object.keys(eksik).length) throw hata(400, 'Kapak ve iç sayfa fotoğrafları zorunludur.', 'DOGRULAMA', eksik);
  const kaydedilenler = [];
  try {
    const kitapId = await tx(async (c) => {
      const { rows } = await c.query(
        `INSERT INTO kitaplar (bagisci_id, kitap_adi, sinif_sinav_turu, kondisyon_durumu, ders_adi, sinif, yayinevi, aciklama, cozum_durumu)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING kitap_id`,
        [req.kullanici.kullanici_id, d.kitap_adi, d.sinif_sinav_turu, d.kondisyon_durumu, d.ders_adi, d.sinif, d.yayinevi, d.aciklama, d.cozum_durumu]);
      await gorselleriKaydet(c, rows[0].kitap_id, kapak, ic, kaydedilenler);
      return rows[0].kitap_id;
    });
    await denetimKaydi(req, 'kitap_ilani_olusturuldu', { hedefTuru: 'kitap', hedefId: kitapId, kurumId: null });
    await cokluBildir(await kurumYoneticileri(null), { tur: 'kitap_ilani', baslik: 'Yeni kitap ilanı onay bekliyor', icerik: `“${d.kitap_adi}” (${d.sinif_sinav_turu} – ${d.ders_adi}) incelenmeyi bekliyor.`, baglanti: '/kurum/kitap-talepleri' });
    res.status(201).json({ kitap_id: kitapId, mesaj: 'İlanınız oluşturuldu. Kurum incelemesinden sonra yayına alınacaktır.' });
  } catch (err) {
    await Promise.all(kaydedilenler.map(dosyaSil));
    throw err;
  }
}));

router.put('/:id', kimlikDogrula, rolGerekli('bagisci'), gorselAlanlari, sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const d = dogrula(ilanSemasi, req.body);
  const mevcut = (await query('SELECT * FROM kitaplar WHERE kitap_id=$1 AND bagisci_id=$2', [id, req.kullanici.kullanici_id])).rows[0];
  if (!mevcut) throw hata(404, 'İlan bulunamadı.', 'BULUNAMADI');
  if (['talep_edildi', 'teslim_edildi'].includes(mevcut.ilan_durumu)) throw hata(409, 'Talep edilmiş veya teslim edilmiş bir ilan düzenlenemez.', 'DURUM');
  const kapak = req.files?.kapak?.[0];
  const ic = req.files?.ic_sayfalar || [];
  const kaydedilenler = [];
  const silinecekler = [];
  try {
    await tx(async (c) => {
      await c.query(
        `UPDATE kitaplar SET kitap_adi=$1, sinif_sinav_turu=$2, kondisyon_durumu=$3, ders_adi=$4, sinif=$5, yayinevi=$6, aciklama=$7, cozum_durumu=$8,
                ilan_durumu='onay_bekliyor', inceleme_notu=NULL, guncelleme_tarihi=now() WHERE kitap_id=$9`,
        [d.kitap_adi, d.sinif_sinav_turu, d.kondisyon_durumu, d.ders_adi, d.sinif, d.yayinevi, d.aciklama, d.cozum_durumu, id]);
      if (kapak) {
        const eski = await c.query(`DELETE FROM kitap_gorselleri WHERE kitap_id=$1 AND gorsel_turu='kapak' RETURNING dosya_yolu`, [id]);
        silinecekler.push(...eski.rows.map((r) => r.dosya_yolu));
      }
      if (ic.length) {
        const eski = await c.query(`DELETE FROM kitap_gorselleri WHERE kitap_id=$1 AND gorsel_turu='ic_sayfa' RETURNING dosya_yolu`, [id]);
        silinecekler.push(...eski.rows.map((r) => r.dosya_yolu));
      }
      await gorselleriKaydet(c, id, kapak, ic, kaydedilenler);
    });
  } catch (err) {
    await Promise.all(kaydedilenler.map(dosyaSil));
    throw err;
  }
  await Promise.all(silinecekler.map(dosyaSil));
  await denetimKaydi(req, 'kitap_ilani_guncellendi', { hedefTuru: 'kitap', hedefId: id, kurumId: null });
  res.json({ mesaj: 'İlanınız güncellendi ve yeniden incelemeye gönderildi.' });
}));

router.delete('/:id', kimlikDogrula, rolGerekli('bagisci'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const mevcut = (await query('SELECT * FROM kitaplar WHERE kitap_id=$1 AND bagisci_id=$2', [id, req.kullanici.kullanici_id])).rows[0];
  if (!mevcut) throw hata(404, 'İlan bulunamadı.', 'BULUNAMADI');
  const aktif = await query(`SELECT 1 FROM kitap_talepleri WHERE kitap_id=$1 AND teslimat_durumu NOT IN ('reddedildi','iptal')`, [id]);
  if (aktif.rowCount) throw hata(409, 'Aktif bir talebi veya teslimat geçmişi olan ilan silinemez.', 'AKTIF_TALEP');
  const yollar = await tx(async (c) => {
    await c.query('DELETE FROM kitap_talepleri WHERE kitap_id=$1', [id]);
    const g = await c.query('DELETE FROM kitap_gorselleri WHERE kitap_id=$1 RETURNING dosya_yolu', [id]);
    await c.query('DELETE FROM kitaplar WHERE kitap_id=$1', [id]);
    return g.rows.map((r) => r.dosya_yolu);
  });
  await Promise.all(yollar.map(dosyaSil));
  await denetimKaydi(req, 'kitap_ilani_silindi', { hedefTuru: 'kitap', hedefId: id, kurumId: null, detay: { kitap_adi: mevcut.kitap_adi } });
  res.json({ mesaj: 'İlan silindi.' });
}));

// ------------------------------------------------------------------ ÖĞRENCİ: KİTAP İSTE
router.post('/:id/talep', kimlikDogrula, rolGerekli('ogrenci'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const { not } = dogrula(z.object({ not: v.istegeBagliMetin(300) }), req.body || {});
  const ben = req.kullanici;
  const sonuc = await tx(async (c) => {
    const kitap = (await c.query('SELECT * FROM kitaplar WHERE kitap_id=$1 FOR UPDATE', [id])).rows[0];
    if (!kitap) throw hata(404, 'Kitap bulunamadı.', 'BULUNAMADI');
    if (kitap.ilan_durumu !== 'yayinda') throw hata(409, 'Bu kitap şu anda talep edilemez (başka bir öğrenci tarafından talep edilmiş olabilir).', 'KITAP_UYGUN_DEGIL');
    const aktif = await c.query(`SELECT count(*)::int AS n FROM kitap_talepleri WHERE ogrenci_id=$1 AND teslimat_durumu IN ('talep_alindi','adres_onaylandi','yolda')`, [ben.kullanici_id]);
    if (aktif.rows[0].n >= 5) throw hata(409, 'Aynı anda en fazla 5 aktif kitap talebiniz olabilir.', 'TALEP_SINIRI');
    const { rows } = await c.query(`INSERT INTO kitap_talepleri (kitap_id, ogrenci_id, ogrenci_notu) VALUES ($1,$2,$3) RETURNING talep_id`, [id, ben.kullanici_id, not]);
    await c.query(`UPDATE kitaplar SET ilan_durumu='talep_edildi', guncelleme_tarihi=now() WHERE kitap_id=$1`, [id]);
    return { talepId: rows[0].talep_id, kitap };
  });
  await bildir(ben.kullanici_id, { tur: 'kitap_talebi', baslik: 'Kitap talebiniz oluşturuldu', icerik: `“${sonuc.kitap.kitap_adi}” talebiniz kurum yöneticinize iletildi.`, baglanti: '/ogrenci/kitap-paylasimi?sekme=taleplerim' });
  await bildir(sonuc.kitap.bagisci_id, { tur: 'kitap_talebi', baslik: 'Kitabınız talep edildi', icerik: `“${sonuc.kitap.kitap_adi}” bir öğrenci tarafından talep edildi. Teslimat kurum koordinasyonunda yapılacaktır.`, baglanti: '/bagisci/talepler' });
  await cokluBildir(await kurumYoneticileri(ben.kurum_id), { tur: 'kitap_talebi', baslik: 'Yeni kitap talebi', icerik: `${maskeleAd(ben.ad_soyad)} “${sonuc.kitap.kitap_adi}” kitabını talep etti. Teslimat adresini onaylayın.`, baglanti: '/kurum/kitap-talepleri' });
  await denetimKaydi(req, 'kitap_talebi', { hedefTuru: 'talep', hedefId: sonuc.talepId });
  res.status(201).json({ talep_id: sonuc.talepId, mesaj: 'Kitap talebiniz oluşturuldu. Durumunu “Taleplerim” sekmesinden takip edebilirsiniz.' });
}));

export default router;
