import { z } from 'zod';
import { hata } from '../lib/hatalar.js';

/** zod şemasıyla doğrular, Türkçe alan hatalarıyla 400 döndürür. */
export function dogrula(sema, veri) {
  const sonuc = sema.safeParse(veri);
  if (!sonuc.success) {
    const alanlar = {};
    for (const s of sonuc.error.issues) {
      const anahtar = s.path.join('.') || '_';
      if (!alanlar[anahtar]) alanlar[anahtar] = s.message;
    }
    throw hata(400, 'Lütfen form alanlarını kontrol edin.', 'DOGRULAMA', alanlar);
  }
  return sonuc.data;
}

export const v = {
  eposta: z.string({ error: 'E-posta zorunludur.' }).trim().toLowerCase().max(120, 'E-posta çok uzun.')
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Geçerli bir e-posta adresi girin.'),
  sifre: z.string({ error: 'Şifre zorunludur.' })
    .min(10, 'Şifre en az 10 karakter olmalıdır.').max(128, 'Şifre en fazla 128 karakter olabilir.')
    .regex(/[A-Za-zÇĞİÖŞÜçğıöşü]/, 'Şifre en az bir harf içermelidir.')
    .regex(/\d/, 'Şifre en az bir rakam içermelidir.'),
  isim: (etiket = 'Bu alan') => z.string({ error: `${etiket} zorunludur.` }).trim()
    .min(2, `${etiket} en az 2 karakter olmalıdır.`).max(60, `${etiket} çok uzun.`)
    .regex(/^[\p{L}][\p{L} '.-]*$/u, `${etiket} yalnızca harf içermelidir.`),
  metin: (etiket, min, max) => z.string({ error: `${etiket} zorunludur.` }).trim()
    .min(min, `${etiket} en az ${min} karakter olmalıdır.`).max(max, `${etiket} en fazla ${max} karakter olabilir.`),
  istegeBagliMetin: (max) => z.string().trim().max(max, `En fazla ${max} karakter girilebilir.`).optional().or(z.literal('')).transform((x) => x || null),
  sinavTuru: z.enum(['LGS', 'TYT', 'AYT'], { error: 'Geçerli bir sınav türü seçin.' }),
  id: z.coerce.number({ error: 'Geçersiz kimlik.' }).int().positive(),
  onay: z.union([z.literal(true), z.literal('true')], { error: 'KVKK aydınlatma metnini onaylamanız gerekir.' }),
};

export const BRANSLAR = ['Matematik', 'Türkçe', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Edebiyat', 'Fen Bilimleri', 'İngilizce', 'Felsefe', 'Din Kültürü', 'İnkılap Tarihi'];
export const KITAP_DERSLERI = ['Matematik', 'Türkçe', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Edebiyat'];
export const SINIFLAR = ['5. Sınıf', '6. Sınıf', '7. Sınıf', '8. Sınıf', '9. Sınıf', '10. Sınıf', '11. Sınıf', '12. Sınıf', 'Mezun'];
v.brans = z.enum(BRANSLAR, { error: 'Geçerli bir branş seçin.' });
v.sinif = z.enum(SINIFLAR, { error: 'Geçerli bir sınıf seçin.' });
