import { Router } from 'express';
import { z } from 'zod';
import { query, tx } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v, BRANSLAR } from '../middleware/dogrulama.js';
import { kimlikDogrula } from '../middleware/kimlik.js';
import { denetimKaydi } from '../lib/denetim.js';
import { kullaniciOzeti } from './kimlik.js';

const router = Router();
router.use(kimlikDogrula);

router.get('/', sar(async (req, res) => res.json({ kullanici: await kullaniciOzeti(req.kullanici.kullanici_id) })));

/** Rol bazlı güncellenebilir alanlar. Öğrencinin kimlik/kurum bilgileri yalnızca kurum yöneticisince değiştirilir. */
router.patch('/', sar(async (req, res) => {
  const ben = req.kullanici;
  if (ben.rol_tipi === 'egitmen') {
    const d = dogrula(z.object({
      uzmanlik_alani: v.metin('Uzmanlık alanı', 3, 150),
      tanitim: v.istegeBagliMetin(600),
      haftalik_musaitlik: v.istegeBagliMetin(500),
      branslar: z.array(z.enum(BRANSLAR)).min(1, 'En az bir branş seçin.').max(6),
      seviyeler: z.array(v.sinavTuru).min(1, 'En az bir seviye seçin.'),
    }), req.body);
    await tx(async (c) => {
      await c.query('UPDATE egitmen_profilleri SET uzmanlik_alani=$2, tanitim=$3, haftalik_musaitlik=$4 WHERE kullanici_id=$1', [ben.kullanici_id, d.uzmanlik_alani, d.tanitim, d.haftalik_musaitlik]);
      await c.query('DELETE FROM egitmen_branslari WHERE egitmen_id=$1', [ben.kullanici_id]);
      await c.query('DELETE FROM egitmen_seviyeleri WHERE egitmen_id=$1', [ben.kullanici_id]);
      for (const b of new Set(d.branslar)) await c.query('INSERT INTO egitmen_branslari VALUES ($1,$2)', [ben.kullanici_id, b]);
      for (const s of new Set(d.seviyeler)) await c.query('INSERT INTO egitmen_seviyeleri VALUES ($1,$2)', [ben.kullanici_id, s]);
    });
  } else if (ben.rol_tipi === 'bagisci') {
    const d = dogrula(z.object({
      ad_soyad: v.metin('Ad soyad', 5, 100),
      telefon: z.string().trim().regex(/^(\+90|0)?\s?5\d{2}\s?\d{3}\s?\d{2}\s?\d{2}$/, 'Geçerli bir cep telefonu girin.').optional().or(z.literal('')).transform((x) => x || null),
      iletisim_notu: v.istegeBagliMetin(300),
    }), req.body);
    await tx(async (c) => {
      await c.query('UPDATE kullanicilar SET ad_soyad=$2 WHERE kullanici_id=$1', [ben.kullanici_id, d.ad_soyad]);
      await c.query('UPDATE bagisci_profilleri SET telefon=$2, iletisim_notu=$3 WHERE kullanici_id=$1', [ben.kullanici_id, d.telefon, d.iletisim_notu]);
    });
  } else if (ben.rol_tipi === 'kurum_yoneticisi') {
    const d = dogrula(z.object({ ad_soyad: v.metin('Ad soyad', 5, 100) }), req.body);
    await query('UPDATE kullanicilar SET ad_soyad=$2 WHERE kullanici_id=$1', [ben.kullanici_id, d.ad_soyad]);
  } else {
    throw hata(403, 'Öğrenci profil bilgileri kurum yöneticiniz tarafından güncellenir.', 'YETKISIZ');
  }
  await denetimKaydi(req, 'profil_guncellendi');
  res.json({ kullanici: await kullaniciOzeti(ben.kullanici_id), mesaj: 'Profiliniz güncellendi.' });
}));

export default router;
