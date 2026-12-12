const TZ = 'Europe/Istanbul';
export const tarihSaat = (t: string | number | Date) =>
  new Date(t).toLocaleString('tr-TR', { timeZone: TZ, day: 'numeric', month: 'long', weekday: 'short', hour: '2-digit', minute: '2-digit' });
export const tarih = (t: string | number | Date) => new Date(t).toLocaleDateString('tr-TR', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' });
export const kisaTarih = (t: string | number | Date) => new Date(t).toLocaleDateString('tr-TR', { timeZone: TZ, day: 'numeric', month: 'short' });
export const gunAyGun = (t: string | number | Date) => new Date(t).toLocaleDateString('tr-TR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
export const saat = (t: string | number | Date) => new Date(t).toLocaleTimeString('tr-TR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
export const gunAnahtari = (t: string | number | Date) => new Date(t).toLocaleDateString('en-CA', { timeZone: TZ });
export const ayAdi = (yyyymm: string) => {
  const [y, m] = yyyymm.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('tr-TR', { month: 'short' });
};

export function goreceli(t: string | number | Date) {
  const fark = (Date.now() - new Date(t).getTime()) / 1000;
  if (fark < 60) return 'az önce';
  if (fark < 3600) return `${Math.floor(fark / 60)} dk önce`;
  if (fark < 86400) return `${Math.floor(fark / 3600)} sa önce`;
  if (fark < 7 * 86400) return `${Math.floor(fark / 86400)} gün önce`;
  return kisaTarih(t);
}

export const sureMetni = (dakika: number) => {
  const s = Math.floor(dakika / 60);
  const d = Math.round(dakika % 60);
  return s ? `${s} sa${d ? ` ${d} dk` : ''}` : `${d} dk`;
};

export const OTURUM_DURUMU: Record<string, { etiket: string; ton: 'bilgi' | 'basari' | 'uyari' | 'hata' | 'notr' }> = {
  beklemede: { etiket: 'Onay bekliyor', ton: 'uyari' },
  onaylandi: { etiket: 'Onaylandı', ton: 'bilgi' },
  devam_ediyor: { etiket: 'Devam ediyor', ton: 'basari' },
  tamamlandi: { etiket: 'Tamamlandı', ton: 'basari' },
  iptal: { etiket: 'İptal edildi', ton: 'hata' },
};

export const KONDISYON: Record<string, string> = { yeni_gibi: 'Yeni Gibi', cok_iyi: 'Çok İyi', hafif_yipranmis: 'Hafif Yıpranmış' };
export const COZUM: Record<string, string> = { cozumsuz: 'Çözümsüz', az_cozulmus: 'Az çözülmüş' };
export const ILAN_DURUMU: Record<string, { etiket: string; ton: 'bilgi' | 'basari' | 'uyari' | 'hata' | 'notr' }> = {
  onay_bekliyor: { etiket: 'İncelemede', ton: 'uyari' },
  yayinda: { etiket: 'Bağışa açık', ton: 'basari' },
  talep_edildi: { etiket: 'Talep edildi', ton: 'bilgi' },
  teslim_edildi: { etiket: 'Teslim edildi', ton: 'notr' },
  reddedildi: { etiket: 'Onaylanmadı', ton: 'hata' },
};
export const TESLIMAT: Record<string, { etiket: string; ton: 'bilgi' | 'basari' | 'uyari' | 'hata' | 'notr' }> = {
  talep_alindi: { etiket: 'Talep alındı', ton: 'uyari' },
  adres_onaylandi: { etiket: 'Adres onaylandı', ton: 'bilgi' },
  yolda: { etiket: 'Gönderildi', ton: 'bilgi' },
  teslim_edildi: { etiket: 'Teslim edildi', ton: 'basari' },
  reddedildi: { etiket: 'Reddedildi', ton: 'hata' },
  iptal: { etiket: 'İptal edildi', ton: 'notr' },
};
export const HESAP_DURUMU: Record<string, { etiket: string; ton: 'bilgi' | 'basari' | 'uyari' | 'hata' | 'notr' }> = {
  beklemede: { etiket: 'Onay bekliyor', ton: 'uyari' },
  aktif: { etiket: 'Aktif', ton: 'basari' },
  pasif: { etiket: 'Devre dışı', ton: 'notr' },
  reddedildi: { etiket: 'Reddedildi', ton: 'hata' },
};
export const DOGRULAMA: Record<string, { etiket: string; ton: 'bilgi' | 'basari' | 'uyari' | 'hata' | 'notr' }> = {
  beklemede: { etiket: 'Doğrulama bekliyor', ton: 'uyari' },
  dogrulandi: { etiket: 'Doğrulandı', ton: 'basari' },
  reddedildi: { etiket: 'Reddedildi', ton: 'hata' },
};
export const ROL_ADI: Record<string, string> = { ogrenci: 'Öğrenci', egitmen: 'Gönüllü Eğitmen', bagisci: 'Kitap Bağışçısı', kurum_yoneticisi: 'Kurum Yöneticisi' };
export const ROL_YOLU: Record<string, string> = { ogrenci: '/ogrenci', egitmen: '/egitmen', bagisci: '/bagisci', kurum_yoneticisi: '/kurum' };
export const BELGE_TURU: Record<string, string> = { ogrenci_belgesi: 'Üniversite öğrenci belgesi', ogretmenlik_kimligi: 'Öğretmenlik kimliği', akademisyen_kimligi: 'Akademisyen kimliği' };
