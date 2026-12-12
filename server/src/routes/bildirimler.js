import { Router } from 'express';
import { query } from '../db.js';
import { sar } from '../lib/hatalar.js';
import { dogrula, v } from '../middleware/dogrulama.js';
import { kimlikDogrula } from '../middleware/kimlik.js';

const router = Router();
router.use(kimlikDogrula);

router.get('/', sar(async (req, res) => {
  const filtre = req.query.filtre === 'okunmamis' ? 'AND okundu=false' : req.query.filtre === 'okunmus' ? 'AND okundu=true' : '';
  const [liste, sayi] = await Promise.all([
    query(`SELECT * FROM bildirimler WHERE kullanici_id=$1 ${filtre} ORDER BY olusturma_tarihi DESC LIMIT 100`, [req.kullanici.kullanici_id]),
    query('SELECT count(*) AS n FROM bildirimler WHERE kullanici_id=$1 AND okundu=false', [req.kullanici.kullanici_id]),
  ]);
  res.json({ bildirimler: liste.rows, okunmamis: sayi.rows[0].n });
}));

router.post('/tumunu-oku', sar(async (req, res) => {
  await query('UPDATE bildirimler SET okundu=true WHERE kullanici_id=$1 AND okundu=false', [req.kullanici.kullanici_id]);
  res.json({ mesaj: 'Tüm bildirimler okundu olarak işaretlendi.' });
}));

router.post('/:id/okundu', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  await query('UPDATE bildirimler SET okundu=true WHERE bildirim_id=$1 AND kullanici_id=$2', [id, req.kullanici.kullanici_id]);
  res.json({ mesaj: 'Bildirim okundu.' });
}));

export default router;
