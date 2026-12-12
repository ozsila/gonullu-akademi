/**
 * Gizlilik kuralı: soyadı yalnızca baş harfiyle gösterilir. "Ediba Uslu" -> "Ediba U."
 * Hem öğrenci hem eğitmen adları karşı tarafa bu biçimde gösterilir.
 */
export function maskeleAd(adSoyad) {
  if (!adSoyad) return '';
  const parcalar = String(adSoyad).trim().split(/\s+/);
  if (parcalar.length === 1) return parcalar[0];
  const soyad = parcalar.pop();
  return `${parcalar.join(' ')} ${soyad.charAt(0).toLocaleUpperCase('tr-TR')}.`;
}

export function basHarfler(adSoyad) {
  const p = String(adSoyad || '').trim().split(/\s+/);
  return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toLocaleUpperCase('tr-TR');
}
