import { useEffect, useRef } from 'react';
import { SANAL_G, SANAL_Y, tumunuCiz, type Cizim } from '../../lib/tahta';

/** Kaydedilmiş tahta çizimlerinin salt okunur görünümü (kurum denetimi için) */
export function TahtaOnizleme({ cizimler }: { cizimler: Cizim[] }) {
  const tuval = useRef<HTMLCanvasElement>(null);
  const kap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ciz = () => {
      if (!tuval.current || !kap.current) return;
      const g = kap.current.clientWidth;
      const dpr = window.devicePixelRatio || 1;
      tuval.current.width = g * dpr;
      tuval.current.height = (g * SANAL_Y / SANAL_G) * dpr;
      tuval.current.style.width = `${g}px`;
      tuval.current.style.height = `${g * SANAL_Y / SANAL_G}px`;
      tumunuCiz(tuval.current, cizimler);
    };
    ciz();
    const ro = new ResizeObserver(ciz);
    if (kap.current) ro.observe(kap.current);
    return () => ro.disconnect();
  }, [cizimler]);
  return <div ref={kap} className="overflow-hidden rounded-xl border border-kenar bg-[#ffffff]"><canvas ref={tuval} role="img" aria-label={`Kaydedilmiş beyaz tahta, ${cizimler.length} çizim`} /></div>;
}
