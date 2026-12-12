import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { config } from '../config.js';
import { hata } from './hatalar.js';

export const MAKS_DOSYA_BAYT = 5 * 1024 * 1024; // 5 MB

/** Dosya türü, uzantıya değil içerik imzasına (magic bytes) göre belirlenir. */
export function dosyaTuruBelirle(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', uzanti: 'jpg' };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', uzanti: 'png' };
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return { mime: 'image/webp', uzanti: 'webp' };
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') return { mime: 'application/pdf', uzanti: 'pdf' };
  return null;
}

export const GORSEL_TURLERI = ['image/jpeg', 'image/png', 'image/webp'];
export const BELGE_TURLERI = [...GORSEL_TURLERI, 'application/pdf'];

/** Bellek tabanlı yükleme; dosyalar doğrulandıktan sonra diske yazılır. */
export const yukleyici = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAKS_DOSYA_BAYT, files: 8, fields: 30, fieldSize: 64 * 1024 },
});

/** Dosyayı doğrular ve güvenli, rastgele adla kaydeder. Göreli yolu döndürür. */
export async function dosyaKaydet(dosya, { izinliTurler, altDizin }) {
  const tur = dosyaTuruBelirle(dosya.buffer);
  if (!tur || !izinliTurler.includes(tur.mime)) {
    throw hata(400, `"${dosya.originalname}" desteklenmeyen bir dosya türünde. İzin verilenler: ${izinliTurler.map((t) => t.split('/')[1].toUpperCase()).join(', ')}.`, 'DOSYA_TURU');
  }
  if (dosya.size > MAKS_DOSYA_BAYT) throw hata(400, 'Dosya boyutu en fazla 5 MB olabilir.', 'DOSYA_BOYUTU');
  const ad = `${crypto.randomUUID()}.${tur.uzanti}`;
  const hedefDizin = path.join(config.yuklemeDizini, altDizin);
  await fs.mkdir(hedefDizin, { recursive: true });
  await fs.writeFile(path.join(hedefDizin, ad), dosya.buffer, { mode: 0o640 });
  return { goreliYol: `${altDizin}/${ad}`, mime: tur.mime, boyut: dosya.size };
}

export async function dosyaSil(goreliYol) {
  if (!goreliYol) return;
  const tam = path.resolve(config.yuklemeDizini, goreliYol);
  if (!tam.startsWith(config.yuklemeDizini)) return;
  await fs.unlink(tam).catch(() => {});
}
