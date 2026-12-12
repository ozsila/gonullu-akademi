import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { soketAl, soketKapat } from '../lib/soket';
import type { Bildirim, Kullanici } from '../lib/tipler';
import { useToast } from './Bildirimler';

interface Ctx {
  kullanici: Kullanici | null;
  yukleniyor: boolean;
  oturumDoldu: boolean;
  okunmamis: number;
  yeniMesaj: number;
  girisYap: (eposta: string, sifre: string) => Promise<Kullanici>;
  cikisYap: () => Promise<void>;
  yenile: () => Promise<void>;
  okunmamisYenile: () => Promise<void>;
  oturumDolduKapat: () => void;
  mesajlarGoruldu: () => void;
}
const KimlikCtx = createContext<Ctx>(null!);
export const useKimlik = () => useContext(KimlikCtx);

export function KimlikSaglayici({ children }: { children: ReactNode }) {
  const [kullanici, setKullanici] = useState<Kullanici | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [oturumDoldu, setOturumDoldu] = useState(false);
  const [okunmamis, setOkunmamis] = useState(0);
  const [yeniMesaj, setYeniMesaj] = useState(0);
  const [bitis, setBitis] = useState<number | null>(null);
  const uyarildi = useRef(false);
  const toast = useToast();

  const yenile = useCallback(async () => {
    try {
      const r = await api<{ kullanici: Kullanici | null; oturum_bitis?: number }>('/kimlik/oturum');
      setKullanici(r.kullanici);
      setBitis(r.oturum_bitis ?? null);
    } catch {
      setKullanici(null);
    } finally {
      setYukleniyor(false);
    }
  }, []);

  const okunmamisYenile = useCallback(async () => {
    try { setOkunmamis((await api<{ okunmamis: number }>('/bildirimler?filtre=okunmamis')).okunmamis); } catch { /* sessiz */ }
  }, []);

  useEffect(() => { yenile(); }, [yenile]);

  // Oturum süresi doldu olayı (herhangi bir API 401 döndüğünde)
  useEffect(() => {
    const f = () => { setKullanici((k) => { if (k) setOturumDoldu(true); return null; }); soketKapat(); };
    window.addEventListener('ga:oturum-doldu', f);
    return () => window.removeEventListener('ga:oturum-doldu', f);
  }, []);

  // Oturum bitmeden 5 dk önce uyarı, bitince oturum sonu
  useEffect(() => {
    if (!bitis || !kullanici) return;
    uyarildi.current = false;
    const t = setInterval(() => {
      const kalan = bitis - Date.now();
      if (kalan < 5 * 60_000 && !uyarildi.current) { uyarildi.current = true; toast.goster('uyari', 'Güvenliğiniz için oturumunuz 5 dakika içinde sona erecek. Kaydedilmemiş işlemlerinizi tamamlayın.', 'Oturum süresi'); }
      if (kalan <= 0) { clearInterval(t); setKullanici(null); setOturumDoldu(true); soketKapat(); }
    }, 30_000);
    return () => clearInterval(t);
  }, [bitis, kullanici, toast]);

  // Gerçek zamanlı bildirimler
  useEffect(() => {
    if (!kullanici) return;
    okunmamisYenile();
    const s = soketAl();
    const yeni = (b: Bildirim) => { setOkunmamis((n) => n + 1); toast.goster('bilgi', b.icerik || '', b.baslik); };
    const mesaj = () => setYeniMesaj((n) => n + 1);
    const hata = (e: Error) => { if (e.message === 'OTURUM_GECERSIZ') window.dispatchEvent(new CustomEvent('ga:oturum-doldu')); };
    s.on('bildirim:yeni', yeni);
    s.on('mesaj:yeni', mesaj);
    s.on('connect_error', hata);
    return () => { s.off('bildirim:yeni', yeni); s.off('mesaj:yeni', mesaj); s.off('connect_error', hata); };
  }, [kullanici?.kullanici_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const girisYap = async (eposta: string, sifre: string) => {
    const r = await api<{ kullanici: Kullanici; oturum_bitis: number }>('/kimlik/giris', { method: 'POST', govde: { eposta, sifre } });
    soketKapat();
    setKullanici(r.kullanici);
    setBitis(r.oturum_bitis);
    setOturumDoldu(false);
    return r.kullanici;
  };
  const cikisYap = async () => {
    await api('/kimlik/cikis', { method: 'POST' }).catch(() => {});
    soketKapat();
    setKullanici(null);
    setOkunmamis(0);
  };

  return (
    <KimlikCtx.Provider value={{ kullanici, yukleniyor, oturumDoldu, okunmamis, yeniMesaj, girisYap, cikisYap, yenile, okunmamisYenile, oturumDolduKapat: () => setOturumDoldu(false), mesajlarGoruldu: () => setYeniMesaj(0) }}>
      {children}
    </KimlikCtx.Provider>
  );
}
