import { query } from '../db.js';

/**
 * Kullanıcı işlemlerini denetim kaydına yazar. Hata olursa ana işlemi bozmaz.
 * kurumId: kaydın hangi kurum yöneticisi tarafından görülebileceğini belirler.
 */
export async function denetimKaydi(req, islem, { hedefTuru = null, hedefId = null, kurumId, detay = null, kullaniciId } = {}) {
  try {
    const kullanici = req?.kullanici;
    await query(
      `INSERT INTO denetim_kayitlari (kullanici_id, kurum_id, islem, hedef_turu, hedef_id, detay, ip_adresi)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        kullaniciId ?? kullanici?.kullanici_id ?? null,
        kurumId === undefined ? kullanici?.kurum_id ?? null : kurumId,
        islem,
        hedefTuru,
        hedefId,
        detay ? JSON.stringify(detay) : null,
        req?.ip ? String(req.ip).slice(0, 45) : null,
      ]
    );
  } catch (err) {
    console.error('[denetim] kayıt yazılamadı:', err.message);
  }
}
