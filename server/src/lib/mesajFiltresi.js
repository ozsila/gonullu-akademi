/**
 * Platform dışı kişisel iletişim bilgisi paylaşımını engelleyen filtre.
 * Telefon numarası, e-posta, sosyal medya hesabı/bağlantısı, açık adres ve
 * platform dışı buluşma/iletişim talepleri tespit edilir. Eşleşen mesaj iletilmez,
 * denetim kaydına yazılır.
 */
const KURALLAR = [
  {
    neden: 'telefon',
    test: (m) => {
      // Rakamlar arasındaki boşluk, tire, nokta, parantez gibi ayraçları kaldır
      const normal = m.replace(/(?<=\d)[\s\-–.()/_]+(?=\d)/g, '');
      return /\d{10,}/.test(normal) || /(\+|00)\s*90\s*\d/.test(m);
    },
  },
  { neden: 'eposta', test: (m) => /[\p{L}\d._%+-]+\s*(@|\(at\)|\[at\])\s*[\p{L}\d-]+\s*(\.|\(dot\)|nokta)\s*[a-z]{2,}/iu.test(m) },
  {
    neden: 'sosyal_medya',
    test: (m) =>
      /\b(instagram|insta|ig|facebook|fb|twitter|tiktok|snapchat|snap|telegram|whatsapp|whatsap|watsap|wp|discord|youtube|linkedin|signal|bip)\b/iu.test(m) ||
      /(t\.me|wa\.me|x\.com|fb\.com)/i.test(m) ||
      /(^|\s)@[a-z0-9_.]{3,}/i.test(m),
  },
  { neden: 'baglanti', test: (m) => /(https?:\/\/|www\.)|\b[a-z0-9-]+\.(com|net|org|me|io|tr|co)\b/i.test(m) },
  {
    neden: 'adres',
    test: (m) =>
      /(mahalle(si)?|\bmah\.|sokak|sokağ[ıi]|\bsok\.|\bsk\.|cadde(si)?|\bcad\.|\bcd\.|bulvar[ıi]?|apartman[ıi]?|\bapt\.|kap[ıi] no|posta kodu)/iu.test(m) ||
      /\bno\s*[:.]\s*\d+/i.test(m) ||
      /\bdaire\s*[:.]?\s*\d+\b/i.test(m),
  },
  {
    neden: 'kisisel_iletisim_talebi',
    test: (m) =>
      /(buluşal[ıi]m|yüz ?yüze (görüş|buluş)|numara(n[ıi]|m[ıi]?)\b|telefon(un|um)|adres(in[ie]?|im)\b|evin(in)? (yeri|adresi)|beni ara|seni arayay[ıi]m|özelden yaz|dm at)/iu.test(m),
  },
];

export const FILTRE_ACIKLAMALARI = {
  telefon: 'telefon numarası',
  eposta: 'e-posta adresi',
  sosyal_medya: 'sosyal medya bilgisi',
  baglanti: 'platform dışı bağlantı',
  adres: 'açık adres bilgisi',
  kisisel_iletisim_talebi: 'platform dışı iletişim/buluşma talebi',
};

export function mesajiDenetle(metin) {
  const m = String(metin || '');
  const nedenler = KURALLAR.filter((k) => k.test(m)).map((k) => k.neden);
  return { uygun: nedenler.length === 0, nedenler };
}

export function filtreMesaji(nedenler) {
  const liste = nedenler.map((n) => FILTRE_ACIKLAMALARI[n] || n).join(', ');
  return `Mesajınız gönderilmedi: güvenlik kuralları gereği ${liste} paylaşılamaz. Tüm iletişim platform içinde kalmalıdır.`;
}
