/**
 * Kurum yöneticisi hesaplarının güvenli onayı (platform operatörü tarafından sunucuda çalıştırılır).
 * Kurumun resmî doğrulaması (ör. Aile ve Sosyal Hizmetler İl Müdürlüğü yazısı) çevrim dışı yapılmalı,
 * ardından bu komut çalıştırılmalıdır:
 *   npm run kurum:onayla -- --liste
 *   npm run kurum:onayla -- yetkili@kurum.gov.tr
 */
import { pool } from '../db.js';

const arg = process.argv[2];
try {
  if (!arg || arg === '--liste') {
    const { rows } = await pool.query(`SELECT k.eposta, k.ad_soyad, ku.kurum_adi, ku.il_ilce, k.olusturma_tarihi
      FROM kullanicilar k JOIN sevgi_evleri_kurumlar ku USING (kurum_id)
      WHERE k.rol_tipi='kurum_yoneticisi' AND k.hesap_durumu='beklemede' ORDER BY k.olusturma_tarihi`);
    if (!rows.length) console.log('Onay bekleyen kurum başvurusu yok.');
    else console.table(rows);
  } else {
    const { rows } = await pool.query(`SELECT kullanici_id, kurum_id FROM kullanicilar WHERE eposta=$1 AND rol_tipi='kurum_yoneticisi'`, [arg.toLowerCase()]);
    if (!rows[0]) { console.error('Bu e-postaya ait kurum yöneticisi başvurusu bulunamadı.'); process.exitCode = 1; }
    else {
      await pool.query(`UPDATE sevgi_evleri_kurumlar SET onay_durumu='aktif' WHERE kurum_id=$1`, [rows[0].kurum_id]);
      await pool.query(`UPDATE kullanicilar SET hesap_durumu='aktif' WHERE kullanici_id=$1`, [rows[0].kullanici_id]);
      await pool.query(`INSERT INTO denetim_kayitlari (kullanici_id, kurum_id, islem, hedef_turu, hedef_id, detay) VALUES (NULL,$1,'kurum_onaylandi','kurum',$1,'{"kaynak":"cli"}')`, [rows[0].kurum_id]);
      console.log('Kurum ve yönetici hesabı etkinleştirildi.');
    }
  }
} finally {
  await pool.end();
}
