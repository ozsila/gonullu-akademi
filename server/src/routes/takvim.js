import { Router } from 'express';
import { z } from 'zod';
import { query, tx } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v } from '../middleware/dogrulama.js';
import { kimlikDogrula, rolGerekli } from '../middleware/kimlik.js';
import { denetimKaydi } from '../lib/denetim.js';
import { istanbulZamani } from '../lib/zaman.js';

const router = Router();
router.use(kimlikDogrula, rolGerekli('egitmen'));

async function egitmenBranslari(id) {
  const { rows } = await query('SELECT brans_adi FROM egitmen_branslari WHERE egitmen_id=$1', [id]);
  return rows.map((r) => r.brans_adi);
}

function saatBasiMi(tarih) {
  return tarih.getUTCMinutes() % 30 === 0 && tarih.getUTCSeconds() === 0 && tarih.getUTCMilliseconds() === 0;
}

/** Müsaitlik takvimi: geçmiş 7 gün + gelecek 8 hafta, rezervasyon bilgileriyle */
router.get('/', sar(async (req, res) => {
  const { rows } = await query(`
    SELECT t.takvim_id, t.brans_adi, t.baslangic_zamani, t.rezerve_durumu,
           o.oturum_id, o.oturum_durumu
      FROM musaitlik_takvimi t
      LEFT JOIN etut_oturumlari o ON o.takvim_id = t.takvim_id AND o.oturum_durumu <> 'iptal'
     WHERE t.egitmen_id = $1 AND t.baslangic_zamani > now() - interval '7 days' AND t.baslangic_zamani < now() + interval '56 days'
     ORDER BY t.baslangic_zamani`, [req.kullanici.kullanici_id]);
  res.json({ dilimler: rows, branslar: await egitmenBranslari(req.kullanici.kullanici_id) });
}));

const dilimSemasi = z.object({
  brans_adi: v.brans,
  baslangic_zamani: z.coerce.date({ error: 'Geçerli bir tarih ve saat seçin.' }),
});

/** Tek 60 dakikalık dilim ekleme */
router.post('/', sar(async (req, res) => {
  const d = dogrula(dilimSemasi, req.body);
  const id = req.kullanici.kullanici_id;
  if (!(await egitmenBranslari(id)).includes(d.brans_adi)) throw hata(400, 'Yalnızca profilinizdeki branşlar için müsaitlik ekleyebilirsiniz.', 'DOGRULAMA', { brans_adi: 'Profilinizde olmayan branş.' });
  if (!saatBasiMi(d.baslangic_zamani)) throw hata(400, 'Dilimler saat başı veya buçukta başlamalıdır.', 'DOGRULAMA', { baslangic_zamani: 'Saat başı veya buçuk seçin.' });
  if (d.baslangic_zamani.getTime() < Date.now() + 30 * 60_000) throw hata(400, 'Müsaitlik en az 30 dakika sonrası için eklenebilir.', 'DOGRULAMA', { baslangic_zamani: 'Gelecekte bir zaman seçin.' });
  if (d.baslangic_zamani.getTime() > Date.now() + 56 * 86_400_000) throw hata(400, 'En fazla 8 hafta sonrasına kadar müsaitlik eklenebilir.', 'DOGRULAMA');
  const cakisma = await query(`SELECT 1 FROM musaitlik_takvimi WHERE egitmen_id=$1 AND abs(extract(epoch FROM (baslangic_zamani - $2::timestamptz))) < 3600`, [id, d.baslangic_zamani]);
  if (cakisma.rowCount) throw hata(409, 'Bu saat, mevcut bir 60 dakikalık diliminizle çakışıyor.', 'CAKISMA');
  const { rows } = await query(`INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani) VALUES ($1,$2,$3) RETURNING *`, [id, d.brans_adi, d.baslangic_zamani]);
  await denetimKaydi(req, 'musaitlik_eklendi', { hedefTuru: 'takvim', hedefId: rows[0].takvim_id });
  res.status(201).json({ dilim: rows[0], mesaj: '60 dakikalık müsaitlik dilimi eklendi.' });
}));

/** Haftalık tekrar: seçilen günler × saatler × hafta sayısı kadar dilim oluşturur (çakışanları atlar) */
router.post('/haftalik', sar(async (req, res) => {
  const d = dogrula(z.object({
    brans_adi: v.brans,
    gunler: z.array(z.number().int().min(1).max(7)).min(1, 'En az bir gün seçin.').max(7),
    saatler: z.array(z.string().regex(/^([01]\d|2[0-3]):(00|30)$/, 'Saat SS:00 veya SS:30 biçiminde olmalıdır.')).min(1, 'En az bir saat seçin.').max(12),
    hafta_sayisi: z.number().int().min(1).max(8),
  }), req.body);
  const id = req.kullanici.kullanici_id;
  if (!(await egitmenBranslari(id)).includes(d.brans_adi)) throw hata(400, 'Yalnızca profilinizdeki branşlar için müsaitlik ekleyebilirsiniz.', 'DOGRULAMA', { brans_adi: 'Profilinizde olmayan branş.' });

  const adaylar = [];
  const bugun = istanbulZamani(new Date());
  for (let gunFark = 0; gunFark < d.hafta_sayisi * 7; gunFark++) {
    const tarih = new Date(Date.UTC(bugun.yil, bugun.ay - 1, bugun.gun + gunFark));
    const isoGun = ((tarih.getUTCDay() + 6) % 7) + 1;
    if (!d.gunler.includes(isoGun)) continue;
    for (const saat of d.saatler) {
      const [s, dk] = saat.split(':').map(Number);
      // Türkiye kalıcı olarak UTC+3'tür
      const an = new Date(Date.UTC(tarih.getUTCFullYear(), tarih.getUTCMonth(), tarih.getUTCDate(), s - 3, dk));
      if (an.getTime() > Date.now() + 30 * 60_000) adaylar.push(an);
    }
  }
  const sonuc = await tx(async (c) => {
    let eklenen = 0;
    for (const an of adaylar.sort((a, b) => a - b)) {
      const cak = await c.query(`SELECT 1 FROM musaitlik_takvimi WHERE egitmen_id=$1 AND abs(extract(epoch FROM (baslangic_zamani - $2::timestamptz))) < 3600`, [id, an]);
      if (cak.rowCount) continue;
      await c.query('INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani) VALUES ($1,$2,$3)', [id, d.brans_adi, an]);
      eklenen++;
    }
    return eklenen;
  });
  await denetimKaydi(req, 'musaitlik_haftalik', { detay: { eklenen: sonuc, aday: adaylar.length } });
  res.status(201).json({
    eklenen: sonuc, atlanan: adaylar.length - sonuc,
    mesaj: sonuc ? `${sonuc} adet 60 dakikalık dilim eklendi.${adaylar.length - sonuc ? ` ${adaylar.length - sonuc} dilim çakışma nedeniyle atlandı.` : ''}` : 'Eklenebilecek yeni dilim bulunamadı (tümü mevcut dilimlerle çakışıyor veya geçmişte).',
  });
}));

/** Rezerve edilmemiş dilimi güncelleme */
router.patch('/:id', sar(async (req, res) => {
  const takvimId = dogrula(v.id, req.params.id);
  const d = dogrula(dilimSemasi, req.body);
  const id = req.kullanici.kullanici_id;
  const dilim = (await query('SELECT * FROM musaitlik_takvimi WHERE takvim_id=$1 AND egitmen_id=$2', [takvimId, id])).rows[0];
  if (!dilim) throw hata(404, 'Dilim bulunamadı.', 'BULUNAMADI');
  if (dilim.rezerve_durumu) throw hata(409, 'Rezerve edilmiş bir dilim değiştirilemez. Önce randevuyu iptal etmelisiniz.', 'REZERVE');
  if (!(await egitmenBranslari(id)).includes(d.brans_adi)) throw hata(400, 'Profilinizde olmayan branş.', 'DOGRULAMA', { brans_adi: 'Profilinizde olmayan branş.' });
  if (!saatBasiMi(d.baslangic_zamani) || d.baslangic_zamani.getTime() < Date.now() + 30 * 60_000) throw hata(400, 'Gelecekte, saat başı veya buçukta bir zaman seçin.', 'DOGRULAMA', { baslangic_zamani: 'Geçersiz zaman.' });
  const cak = await query(`SELECT 1 FROM musaitlik_takvimi WHERE egitmen_id=$1 AND takvim_id<>$3 AND abs(extract(epoch FROM (baslangic_zamani - $2::timestamptz))) < 3600`, [id, d.baslangic_zamani, takvimId]);
  if (cak.rowCount) throw hata(409, 'Bu saat başka bir diliminizle çakışıyor.', 'CAKISMA');
  const { rows } = await query(`UPDATE musaitlik_takvimi SET brans_adi=$1, baslangic_zamani=$2 WHERE takvim_id=$3 AND rezerve_durumu=false RETURNING *`, [d.brans_adi, d.baslangic_zamani, takvimId]);
  if (!rows[0]) throw hata(409, 'Dilim bu sırada rezerve edildi.', 'REZERVE');
  await denetimKaydi(req, 'musaitlik_guncellendi', { hedefTuru: 'takvim', hedefId: takvimId });
  res.json({ dilim: rows[0], mesaj: 'Müsaitlik güncellendi.' });
}));

router.delete('/:id', sar(async (req, res) => {
  const takvimId = dogrula(v.id, req.params.id);
  const dilim = (await query('SELECT * FROM musaitlik_takvimi WHERE takvim_id=$1 AND egitmen_id=$2', [takvimId, req.kullanici.kullanici_id])).rows[0];
  if (!dilim) throw hata(404, 'Dilim bulunamadı.', 'BULUNAMADI');
  if (dilim.rezerve_durumu) throw hata(409, 'Rezerve edilmiş dilim silinemez. Önce randevuyu iptal etmelisiniz.', 'REZERVE');
  const gecmis = await query('SELECT 1 FROM etut_oturumlari WHERE takvim_id=$1', [takvimId]);
  if (gecmis.rowCount) {
    // İptal edilmiş oturum geçmişi olan dilim: kayıt bütünlüğü için silinmez, kapatılır
    await query(`UPDATE musaitlik_takvimi SET rezerve_durumu=true WHERE takvim_id=$1`, [takvimId]);
  } else {
    await query('DELETE FROM musaitlik_takvimi WHERE takvim_id=$1 AND rezerve_durumu=false', [takvimId]);
  }
  await denetimKaydi(req, 'musaitlik_silindi', { hedefTuru: 'takvim', hedefId: takvimId });
  res.json({ mesaj: 'Müsaitlik dilimi kaldırıldı.' });
}));

export default router;
