import { useCallback, useEffect, useRef, useState } from 'react';
import { api, hataMesaji } from './api';

/** Basit veri çekme kancası: yükleniyor / hata / yenile; bileşen kaldırılınca istek iptal edilir. */
export function useVeri<T>(yol: string | null) {
  const [veri, setVeri] = useState<T | null>(null);
  const [yukleniyor, setYukleniyor] = useState(Boolean(yol));
  const [hata, setHata] = useState<string | null>(null);
  const iptal = useRef<AbortController | null>(null);

  const yukle = useCallback(async (sessiz = false) => {
    if (!yol) return;
    iptal.current?.abort();
    const ac = new AbortController();
    iptal.current = ac;
    if (!sessiz) setYukleniyor(true);
    setHata(null);
    try {
      const r = await api<T>(yol, { sinyal: ac.signal });
      if (!ac.signal.aborted) setVeri(r);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setHata(hataMesaji(e));
    } finally {
      if (!ac.signal.aborted) setYukleniyor(false);
    }
  }, [yol]);

  useEffect(() => { yukle(); return () => iptal.current?.abort(); }, [yukle]);
  return { veri, yukleniyor, hata, yenile: () => yukle(true), setVeri };
}
