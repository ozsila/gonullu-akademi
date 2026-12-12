import type { Kitap } from './tipler';
export interface BagisTalebi { talep_id: number; kitap_id: number; talep_tarihi: string; teslimat_durumu: string; guncelleme_tarihi: string | null; teslimat_adresi: string | null; kurum_adi: string; sorumlu_eposta: string | null; sinav_turu: string | null }
export type BenimKitaplar = { kitaplar: Kitap[]; talepler: BagisTalebi[] };
