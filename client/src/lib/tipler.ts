export type Rol = 'ogrenci' | 'egitmen' | 'bagisci' | 'kurum_yoneticisi';
export type SinavTuru = 'LGS' | 'TYT' | 'AYT';

export interface Kullanici {
  kullanici_id: number;
  rol: Rol;
  ad_soyad: string;
  ad: string;
  gorunen_ad: string;
  eposta: string;
  hesap_durumu: string;
  olusturma_tarihi: string;
  kurum: { kurum_id: number; kurum_adi: string; il_ilce: string } | null;
  profil?: any;
  demo_ortami?: boolean;
}

export interface Oturum {
  oturum_id: number;
  oturum_durumu: 'beklemede' | 'onaylandi' | 'devam_ediyor' | 'tamamlandi' | 'iptal';
  brans_adi: string;
  planlanan_baslangic: string;
  planlanan_bitis: string;
  sure_dakika: number;
  baslama_zamani: string | null;
  bitis_zamani: string | null;
  gerceklesen_dakika: number | null;
  karsi_taraf: { gorunen_ad: string; bas_harfler: string; rol: 'egitmen' | 'ogrenci' };
  ogrenci_bilgi: { sinav_turu: string; sinif: string } | null;
  iptal_nedeni: string | null;
  katilabilir: boolean;
  iptal_edilebilir: boolean;
  egitmen_iptal_siniri: string | null;
  degerlendirdim: boolean;
}

export interface EgitmenKarti {
  egitmen_id: number;
  gorunen_ad: string;
  bas_harfler: string;
  uzmanlik_alani: string;
  universite_kurum: string;
  tanitim: string | null;
  branslar: string[];
  seviyeler: SinavTuru[];
  musait_gunler: string[];
  musait_saatler: string[];
  bos_dilim_sayisi: number;
  ilk_musait: string | null;
  ortalama_puan: number | null;
  degerlendirme_sayisi: number;
  tamamlanan_etut: number;
  etut_suresi_dakika: number;
}

export interface Dilim { takvim_id: number; brans_adi: string; baslangic_zamani: string; rezerve_durumu?: boolean; oturum_id?: number | null; oturum_durumu?: string | null }

export interface Kitap {
  kitap_id: number;
  kitap_adi: string;
  sinif_sinav_turu: SinavTuru;
  kondisyon_durumu: 'yeni_gibi' | 'cok_iyi' | 'hafif_yipranmis';
  ders_adi: string;
  sinif: string;
  yayinevi: string | null;
  aciklama: string | null;
  cozum_durumu: 'cozumsuz' | 'az_cozulmus';
  ilan_durumu: 'onay_bekliyor' | 'yayinda' | 'talep_edildi' | 'teslim_edildi' | 'reddedildi';
  olusturma_tarihi: string;
  inceleme_notu: string | null;
  kapak: string | null;
  ic_sayfalar: string[];
}

export interface Bildirim { bildirim_id: number; tur: string; baslik: string; icerik: string | null; baglanti: string | null; okundu: boolean; olusturma_tarihi: string }

export interface HizliRandevuTalebi {
  talep_id: number;
  brans_adi: string;
  sinav_turu: SinavTuru;
  baslangic_zamani: string;
  bitis_zamani: string;
  sure_dakika: number;
  durum: 'beklemede' | 'kabul_edildi' | 'iptal' | 'suresi_doldu';
  oturum_id: number | null;
  oturum_durumu: string | null;
  egitmen: { gorunen_ad: string; bas_harfler: string } | null;
  iptal_nedeni: string | null;
  iptal_edilebilir: boolean;
  kabul_tarihi: string | null;
  olusturma_tarihi: string;
}

export interface AcikHizliTalep {
  talep_id: number;
  brans_adi: string;
  sinav_turu: SinavTuru;
  baslangic_zamani: string;
  bitis_zamani: string;
  sure_dakika: number;
  ogrenci: { gorunen_ad: string; bas_harfler: string; sinav_turu: SinavTuru; sinif: string | null };
  cakisma_var: boolean;
  olusturma_tarihi: string;
}
