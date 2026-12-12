import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { query } from '../db.js';
import { sar } from '../lib/hatalar.js';
import { dogrula, v, BRANSLAR, KITAP_DERSLERI, SINIFLAR } from '../middleware/dogrulama.js';

const router = Router();

/** Kayıt formunda seçilebilecek aktif kurumlar (yalnızca ad ve il/ilçe – adres paylaşılmaz). */
router.get('/kurumlar', sar(async (_req, res) => {
  const { rows } = await query(`SELECT kurum_id, kurum_adi, il_ilce FROM sevgi_evleri_kurumlar WHERE onay_durumu='aktif' ORDER BY kurum_adi`);
  res.set('Cache-Control', 'public, max-age=300').json({ kurumlar: rows });
}));

router.get('/sabitler', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=3600').json({
    branslar: BRANSLAR, kitap_dersleri: KITAP_DERSLERI, siniflar: SINIFLAR, sinav_turleri: ['LGS', 'TYT', 'AYT'],
    etut_suresi_dakika: config.etut.sureDakika, ice_sunuculari: config.iceServers,
  });
});

/**
 * Ana sayfa etki göstergeleri – her zaman veritabanındaki gerçek sayımlardır.
 * DEMO_MODE açıkken veriler örnek (seed) verisidir ve arayüzde "Demo verisi" olarak etiketlenir.
 */
let onbellek = { zaman: 0, veri: null };
router.get('/istatistikler', sar(async (_req, res) => {
  if (Date.now() - onbellek.zaman > 60_000) {
    const { rows } = await query(`
      SELECT
        (SELECT count(*) FROM kullanicilar k JOIN egitmen_profilleri p USING (kullanici_id)
          WHERE k.hesap_durumu='aktif' AND p.belge_dogrulama='dogrulandi' AND p.adli_sicil_durumu='dogrulandi') AS aktif_egitmen,
        (SELECT count(*) FROM etut_oturumlari WHERE oturum_durumu='tamamlandi') AS tamamlanan_etut,
        (SELECT coalesce(round(sum(extract(epoch FROM (bitis_zamani - baslama_zamani)))/3600.0, 1), 0)
           FROM etut_oturumlari WHERE oturum_durumu='tamamlandi' AND baslama_zamani IS NOT NULL) AS etut_saati,
        (SELECT count(*) FROM kitap_talepleri WHERE teslimat_durumu='teslim_edildi') AS teslim_edilen_kitap,
        (SELECT round(avg(d.puan)::numeric, 2) FROM degerlendirmeler d JOIN etut_oturumlari o USING (oturum_id)
          WHERE d.degerlendiren_id = o.ogrenci_id) AS ortalama_puan,
        (SELECT count(*) FROM sevgi_evleri_kurumlar WHERE onay_durumu='aktif') AS kurum_sayisi`);
    onbellek = { zaman: Date.now(), veri: rows[0] };
  }
  res.json({ demo: config.demoModu, ...onbellek.veri });
}));

router.post('/iletisim', rateLimit({ windowMs: 60 * 60_000, max: 5, skip: () => config.isTest, message: { hata: 'Çok fazla mesaj gönderildi. Lütfen daha sonra tekrar deneyin.' } }),
  sar(async (req, res) => {
    const d = dogrula(z.object({
      ad_soyad: v.metin('Ad soyad', 3, 100), eposta: v.eposta,
      konu: v.metin('Konu', 3, 150), mesaj: v.metin('Mesaj', 10, 2000), kvkk_onay: v.onay,
    }), req.body);
    await query('INSERT INTO iletisim_mesajlari (ad_soyad, eposta, konu, mesaj) VALUES ($1,$2,$3,$4)', [d.ad_soyad, d.eposta, d.konu, d.mesaj]);
    res.status(201).json({ mesaj: 'Mesajınız bize ulaştı. En kısa sürede e-posta ile dönüş yapacağız.' });
  }));

export default router;
