import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v } from '../middleware/dogrulama.js';
import { kimlikDogrula, rolGerekli } from '../middleware/kimlik.js';
import { denetimKaydi } from '../lib/denetim.js';
import { ioAl } from '../lib/bildirim.js';
import { mesajiDenetle, filtreMesaji } from '../lib/mesajFiltresi.js';
import { maskeleAd, basHarfler } from '../lib/gizlilik.js';

const router = Router();
router.use(kimlikDogrula, rolGerekli('ogrenci', 'egitmen'));

/**
 * İzin verilen iletişim: yalnızca aralarında iptal edilmemiş en az bir etüt bulunan
 * öğrenci–eğitmen çiftleri platform içinde yazışabilir.
 */
async function izinliKisi(ben, kisiId) {
  const { rows } = await query(`
    SELECT k.kullanici_id, k.ad_soyad, k.kurum_id, og.kurum_id AS ogrenci_kurum
      FROM etut_oturumlari o
      JOIN kullanicilar k ON k.kullanici_id = $2
      JOIN kullanicilar og ON og.kullanici_id = o.ogrenci_id
     WHERE o.oturum_durumu <> 'iptal' AND k.hesap_durumu='aktif'
       AND ((o.ogrenci_id=$1 AND o.egitmen_id=$2) OR (o.egitmen_id=$1 AND o.ogrenci_id=$2))
     LIMIT 1`, [ben.kullanici_id, kisiId]);
  return rows[0] || null;
}

router.get('/kisiler', sar(async (req, res) => {
  const ben = req.kullanici;
  const karsi = ben.rol_tipi === 'ogrenci' ? 'egitmen_id' : 'ogrenci_id';
  const kendi = ben.rol_tipi === 'ogrenci' ? 'ogrenci_id' : 'egitmen_id';
  const { rows } = await query(`
    SELECT k.kullanici_id, k.ad_soyad,
      (SELECT icerik FROM mesajlar m WHERE (m.gonderen_id=k.kullanici_id AND m.alici_id=$1) OR (m.gonderen_id=$1 AND m.alici_id=k.kullanici_id) ORDER BY m.olusturma_tarihi DESC LIMIT 1) AS son_mesaj,
      (SELECT max(olusturma_tarihi) FROM mesajlar m WHERE (m.gonderen_id=k.kullanici_id AND m.alici_id=$1) OR (m.gonderen_id=$1 AND m.alici_id=k.kullanici_id)) AS son_tarih,
      (SELECT count(*) FROM mesajlar m WHERE m.gonderen_id=k.kullanici_id AND m.alici_id=$1 AND m.okundu=false) AS okunmamis
    FROM kullanicilar k
    WHERE k.hesap_durumu='aktif' AND k.kullanici_id IN (SELECT ${karsi} FROM etut_oturumlari WHERE ${kendi}=$1 AND oturum_durumu <> 'iptal')
    ORDER BY son_tarih DESC NULLS LAST`, [ben.kullanici_id]);
  res.json({ kisiler: rows.map((r) => ({ kullanici_id: r.kullanici_id, gorunen_ad: maskeleAd(r.ad_soyad), bas_harfler: basHarfler(r.ad_soyad), son_mesaj: r.son_mesaj, son_tarih: r.son_tarih, okunmamis: r.okunmamis })) });
}));

router.get('/:kisiId', sar(async (req, res) => {
  const kisiId = dogrula(v.id, req.params.kisiId);
  const ben = req.kullanici;
  if (!(await izinliKisi(ben, kisiId))) throw hata(403, 'Bu kullanıcıyla mesajlaşma izniniz yok.', 'YETKISIZ');
  const { rows } = await query(`
    SELECT mesaj_id, gonderen_id, icerik, olusturma_tarihi, okundu FROM mesajlar
     WHERE (gonderen_id=$1 AND alici_id=$2) OR (gonderen_id=$2 AND alici_id=$1)
     ORDER BY olusturma_tarihi DESC LIMIT 200`, [ben.kullanici_id, kisiId]);
  await query('UPDATE mesajlar SET okundu=true WHERE gonderen_id=$2 AND alici_id=$1 AND okundu=false', [ben.kullanici_id, kisiId]);
  res.json({ mesajlar: rows.reverse() });
}));

router.post('/:kisiId', sar(async (req, res) => {
  const kisiId = dogrula(v.id, req.params.kisiId);
  const { icerik } = dogrula(z.object({ icerik: v.metin('Mesaj', 1, 1000) }), req.body);
  const ben = req.kullanici;
  const kisi = await izinliKisi(ben, kisiId);
  if (!kisi) throw hata(403, 'Bu kullanıcıyla mesajlaşma izniniz yok.', 'YETKISIZ');
  const kurumId = ben.rol_tipi === 'ogrenci' ? ben.kurum_id : kisi.kurum_id;
  const denetim = mesajiDenetle(icerik);
  if (!denetim.uygun) {
    await denetimKaydi(req, 'mesaj_engellendi', { hedefTuru: 'kullanici', hedefId: kisiId, kurumId, detay: { nedenler: denetim.nedenler, icerik } });
    throw hata(422, filtreMesaji(denetim.nedenler), 'MESAJ_FILTRESI', { nedenler: denetim.nedenler });
  }
  const { rows } = await query(
    'INSERT INTO mesajlar (gonderen_id, alici_id, icerik) VALUES ($1,$2,$3) RETURNING mesaj_id, gonderen_id, alici_id, icerik, olusturma_tarihi, okundu',
    [ben.kullanici_id, kisiId, icerik]);
  ioAl()?.to(`kullanici:${kisiId}`).emit('mesaj:yeni', { ...rows[0], gonderen_ad: maskeleAd(ben.ad_soyad) });
  res.status(201).json({ mesaj: rows[0] });
}));

export default router;
