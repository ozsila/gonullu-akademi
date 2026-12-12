import { query } from '../db.js';

let io = null;
export const bildirimIoAyarla = (sunucu) => { io = sunucu; };
export const ioAl = () => io;

/** Veritabanına bildirim yazar ve kullanıcı çevrim içiyse anlık iletir. */
export async function bildir(kullaniciId, { tur, baslik, icerik = null, baglanti = null }, istemci = null) {
  const db = istemci || { query };
  const { rows } = await db.query(
    `INSERT INTO bildirimler (kullanici_id, tur, baslik, icerik, baglanti)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [kullaniciId, tur, baslik, icerik, baglanti]
  );
  if (io) io.to(`kullanici:${kullaniciId}`).emit('bildirim:yeni', rows[0]);
  return rows[0];
}

export async function cokluBildir(kullaniciIdleri, veri) {
  await Promise.all([...new Set(kullaniciIdleri)].map((id) => bildir(id, veri)));
}

export async function kurumYoneticileri(kurumId) {
  const { rows } = await query(
    `SELECT kullanici_id FROM kullanicilar WHERE rol_tipi='kurum_yoneticisi' AND hesap_durumu='aktif' AND ($1::int IS NULL OR kurum_id=$1)`,
    [kurumId ?? null]
  );
  return rows.map((r) => r.kullanici_id);
}
