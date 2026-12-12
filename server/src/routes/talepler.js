import { Router } from 'express';
import { z } from 'zod';
import { query, tx } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v } from '../middleware/dogrulama.js';
import { kimlikDogrula, rolGerekli } from '../middleware/kimlik.js';
import { denetimKaydi } from '../lib/denetim.js';
import { bildir } from '../lib/bildirim.js';
import { maskeleAd } from '../lib/gizlilik.js';

const router = Router();
router.use(kimlikDogrula);

export const TESLIMAT_ETIKET = {
  talep_alindi: 'Talep alındı', adres_onaylandi: 'Teslimat adresi onaylandı', yolda: 'Gönderildi / yolda',
  teslim_edildi: 'Teslim edildi', reddedildi: 'Reddedildi', iptal: 'İptal edildi',
};
// Kurum yöneticisi için izin verilen durum geçişleri
const GECISLER = {
  talep_alindi: ['adres_onaylandi', 'reddedildi'],
  adres_onaylandi: ['yolda', 'teslim_edildi', 'reddedildi'],
  yolda: ['teslim_edildi'],
};

const TALEP_SEC = `
  SELECT t.*, k.kitap_adi, k.ders_adi, k.sinif_sinav_turu, k.sinif, k.kondisyon_durumu, k.bagisci_id,
         (SELECT dosya_yolu FROM kitap_gorselleri g WHERE g.kitap_id=k.kitap_id AND g.gorsel_turu='kapak' LIMIT 1) AS kapak,
         og.ad_soyad AS ogrenci_ad, og.kurum_id, ku.acik_adres AS kurum_adresi
    FROM kitap_talepleri t
    JOIN kitaplar k ON k.kitap_id=t.kitap_id
    JOIN kullanicilar og ON og.kullanici_id=t.ogrenci_id
    JOIN sevgi_evleri_kurumlar ku ON ku.kurum_id=og.kurum_id`;

/** Öğrenci: kendi talepleri */
router.get('/benim', rolGerekli('ogrenci'), sar(async (req, res) => {
  const { rows } = await query(`${TALEP_SEC} WHERE t.ogrenci_id=$1 ORDER BY t.talep_tarihi DESC`, [req.kullanici.kullanici_id]);
  res.json({
    talepler: rows.map((r) => ({
      talep_id: r.talep_id, kitap_id: r.kitap_id, kitap_adi: r.kitap_adi, ders_adi: r.ders_adi, sinif_sinav_turu: r.sinif_sinav_turu,
      kapak: r.kapak ? `/uploads/${r.kapak}` : null, talep_tarihi: r.talep_tarihi, teslimat_durumu: r.teslimat_durumu,
      durum_etiketi: TESLIMAT_ETIKET[r.teslimat_durumu], kurum_notu: r.kurum_notu, guncelleme_tarihi: r.guncelleme_tarihi,
    })),
  });
}));

router.post('/:id/iptal', rolGerekli('ogrenci'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const t = await tx(async (c) => {
    const r = await c.query(`UPDATE kitap_talepleri SET teslimat_durumu='iptal', guncelleme_tarihi=now(), guncelleyen_id=$2
      WHERE talep_id=$1 AND ogrenci_id=$2 AND teslimat_durumu='talep_alindi' RETURNING kitap_id`, [id, req.kullanici.kullanici_id]);
    if (!r.rowCount) throw hata(409, 'Yalnızca henüz işleme alınmamış talepler iptal edilebilir.', 'DURUM');
    await c.query(`UPDATE kitaplar SET ilan_durumu='yayinda' WHERE kitap_id=$1 AND ilan_durumu='talep_edildi'`, [r.rows[0].kitap_id]);
    return r.rows[0];
  });
  await denetimKaydi(req, 'kitap_talebi_iptal', { hedefTuru: 'talep', hedefId: id, detay: { kitap_id: t.kitap_id } });
  res.json({ mesaj: 'Talebiniz iptal edildi; kitap yeniden diğer öğrencilere açıldı.' });
}));

/** Kurum yöneticisi: kendi öğrencilerinin talepleri (bağışçı iletişim bilgileri koordinasyon için görünür) */
router.get('/kurum', rolGerekli('kurum_yoneticisi'), sar(async (req, res) => {
  const { durum } = dogrula(z.object({ durum: z.string().max(30).optional() }), req.query);
  const { rows } = await query(`
    ${TALEP_SEC.replace('FROM kitap_talepleri t', `, bg.ad_soyad AS bagisci_ad, bg.eposta AS bagisci_eposta, bp.telefon AS bagisci_telefon
      FROM kitap_talepleri t`)}
    JOIN kullanicilar bg ON bg.kullanici_id=k.bagisci_id
    LEFT JOIN bagisci_profilleri bp ON bp.kullanici_id=k.bagisci_id
    WHERE og.kurum_id=$1 AND ($2::text IS NULL OR t.teslimat_durumu=$2)
    ORDER BY (t.teslimat_durumu IN ('talep_alindi','adres_onaylandi','yolda')) DESC, t.talep_tarihi DESC`, [req.kullanici.kurum_id, durum || null]);
  res.json({
    talepler: rows.map((r) => ({
      talep_id: r.talep_id, kitap_id: r.kitap_id, kitap_adi: r.kitap_adi, ders_adi: r.ders_adi, sinif_sinav_turu: r.sinif_sinav_turu,
      kapak: r.kapak ? `/uploads/${r.kapak}` : null, talep_tarihi: r.talep_tarihi, teslimat_durumu: r.teslimat_durumu,
      durum_etiketi: TESLIMAT_ETIKET[r.teslimat_durumu], ogrenci: maskeleAd(r.ogrenci_ad), ogrenci_id: r.ogrenci_id, ogrenci_notu: r.ogrenci_notu,
      kurum_notu: r.kurum_notu, teslimat_adresi: r.teslimat_adresi, onerilen_adres: r.kurum_adresi, guncelleme_tarihi: r.guncelleme_tarihi,
      bagisci: { ad_soyad: r.bagisci_ad, eposta: r.bagisci_eposta, telefon: r.bagisci_telefon },
      sonraki_durumlar: GECISLER[r.teslimat_durumu] || [],
    })),
  });
}));

/** Kurum yöneticisi: teslimat durumu güncelleme; bağışçı: adres onaylandıktan sonra "gönderdim" */
router.patch('/:id/durum', rolGerekli('kurum_yoneticisi', 'bagisci'), sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const d = dogrula(z.object({
    teslimat_durumu: z.enum(['adres_onaylandi', 'yolda', 'teslim_edildi', 'reddedildi'], { error: 'Geçersiz teslimat durumu.' }),
    teslimat_adresi: v.istegeBagliMetin(500),
    kurum_notu: v.istegeBagliMetin(300),
  }), req.body);
  const ben = req.kullanici;
  const t = (await query(`${TALEP_SEC} WHERE t.talep_id=$1`, [id])).rows[0];
  if (!t) throw hata(404, 'Talep bulunamadı.', 'BULUNAMADI');
  if (ben.rol_tipi === 'kurum_yoneticisi') {
    if (t.kurum_id !== ben.kurum_id) throw hata(404, 'Talep bulunamadı.', 'BULUNAMADI');
    if (!(GECISLER[t.teslimat_durumu] || []).includes(d.teslimat_durumu)) {
      throw hata(409, `“${TESLIMAT_ETIKET[t.teslimat_durumu]}” durumundan “${TESLIMAT_ETIKET[d.teslimat_durumu]}” durumuna geçilemez.`, 'GECIS');
    }
    if (d.teslimat_durumu === 'adres_onaylandi' && !d.teslimat_adresi) {
      throw hata(400, 'Teslimat adresini onaylamak için kurum teslim noktası adresini girin.', 'DOGRULAMA', { teslimat_adresi: 'Teslimat adresi zorunludur.' });
    }
  } else {
    if (t.bagisci_id !== ben.kullanici_id) throw hata(404, 'Talep bulunamadı.', 'BULUNAMADI');
    if (d.teslimat_durumu !== 'yolda' || t.teslimat_durumu !== 'adres_onaylandi') {
      throw hata(409, 'Bağışçılar yalnızca adresi onaylanmış talepleri “gönderildi” olarak işaretleyebilir.', 'GECIS');
    }
  }
  await tx(async (c) => {
    await c.query(`UPDATE kitap_talepleri SET teslimat_durumu=$2, guncelleyen_id=$3, guncelleme_tarihi=now(),
        teslimat_adresi = COALESCE($4, teslimat_adresi), kurum_notu = COALESCE($5, kurum_notu) WHERE talep_id=$1`,
      [id, d.teslimat_durumu, ben.kullanici_id, ben.rol_tipi === 'kurum_yoneticisi' ? d.teslimat_adresi : null, ben.rol_tipi === 'kurum_yoneticisi' ? d.kurum_notu : null]);
    if (d.teslimat_durumu === 'teslim_edildi') await c.query(`UPDATE kitaplar SET ilan_durumu='teslim_edildi', guncelleme_tarihi=now() WHERE kitap_id=$1`, [t.kitap_id]);
    if (d.teslimat_durumu === 'reddedildi') await c.query(`UPDATE kitaplar SET ilan_durumu='yayinda', guncelleme_tarihi=now() WHERE kitap_id=$1 AND ilan_durumu='talep_edildi'`, [t.kitap_id]);
  });
  const etiket = TESLIMAT_ETIKET[d.teslimat_durumu];
  await bildir(t.ogrenci_id, { tur: 'kitap_teslimat', baslik: d.teslimat_durumu === 'adres_onaylandi' ? 'Kitap talebiniz onaylandı' : 'Kitap teslimat durumu güncellendi', icerik: `“${t.kitap_adi}”: ${etiket}.`, baglanti: '/ogrenci/kitap-paylasimi?sekme=taleplerim' });
  if (ben.rol_tipi === 'kurum_yoneticisi') {
    await bildir(t.bagisci_id, { tur: 'kitap_teslimat', baslik: 'Bağışınızın durumu güncellendi', icerik: `“${t.kitap_adi}”: ${etiket}.${d.teslimat_durumu === 'adres_onaylandi' ? ' Teslim noktası adresini Talepler sayfasında görebilirsiniz.' : ''}`, baglanti: '/bagisci/talepler' });
  } else {
    const { rows } = await query(`SELECT kullanici_id FROM kullanicilar WHERE rol_tipi='kurum_yoneticisi' AND hesap_durumu='aktif' AND kurum_id=$1`, [t.kurum_id]);
    for (const r of rows) await bildir(r.kullanici_id, { tur: 'kitap_teslimat', baslik: 'Bağışçı kitabı gönderdi', icerik: `“${t.kitap_adi}” bağışçı tarafından gönderildi olarak işaretlendi.`, baglanti: '/kurum/teslimat' });
  }
  await denetimKaydi(req, 'kitap_teslimat_durumu', { hedefTuru: 'talep', hedefId: id, kurumId: t.kurum_id, detay: { onceki: t.teslimat_durumu, yeni: d.teslimat_durumu } });
  res.json({ mesaj: `Teslimat durumu “${etiket}” olarak güncellendi.` });
}));

export default router;
