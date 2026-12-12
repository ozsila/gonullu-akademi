import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

type Ton = 'basari' | 'hata' | 'uyari' | 'bilgi';
interface Toast { id: number; ton: Ton; mesaj: string; baslik?: string }
interface Ctx { goster: (ton: Ton, mesaj: string, baslik?: string) => void; basari: (m: string) => void; hata: (m: string) => void; bilgi: (m: string) => void }

const ToastCtx = createContext<Ctx>(null!);
export const useToast = () => useContext(ToastCtx);

const STIL: Record<Ton, { ikon: typeof Info; sinif: string }> = {
  basari: { ikon: CheckCircle2, sinif: 'border-basari text-basari-metin' },
  hata: { ikon: XCircle, sinif: 'border-hata text-hata-metin' },
  uyari: { ikon: AlertTriangle, sinif: 'border-uyari text-uyari-metin' },
  bilgi: { ikon: Info, sinif: 'border-birincil text-birincil-koyu' },
};

export function ToastSaglayici({ children }: { children: ReactNode }) {
  const [liste, setListe] = useState<Toast[]>([]);
  const kapat = useCallback((id: number) => setListe((l) => l.filter((t) => t.id !== id)), []);
  const goster = useCallback((ton: Ton, mesaj: string, baslik?: string) => {
    const id = Date.now() + Math.random();
    setListe((l) => [...l.slice(-3), { id, ton, mesaj, baslik }]);
    setTimeout(() => kapat(id), ton === 'hata' ? 7000 : 4500);
  }, [kapat]);
  const deger: Ctx = {
    goster,
    basari: (m) => goster('basari', m),
    hata: (m) => goster('hata', m),
    bilgi: (m) => goster('bilgi', m),
  };
  return (
    <ToastCtx.Provider value={deger}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2" role="region" aria-label="Bildirim mesajları">
        <div aria-live="polite" className="sr-only">{liste.at(-1)?.mesaj}</div>
        {liste.map((t) => {
          const { ikon: Ikon, sinif } = STIL[t.ton];
          return (
            <div key={t.id} className={`animate-iceri-kay flex items-start gap-3 rounded-xl border-l-4 bg-white p-4 shadow-yukselt ${sinif}`} role={t.ton === 'hata' ? 'alert' : 'status'}>
              <Ikon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1 text-sm text-metin">
                {t.baslik && <p className="font-semibold">{t.baslik}</p>}
                <p>{t.mesaj}</p>
              </div>
              <button onClick={() => kapat(t.id)} className="rounded p-1 text-soluk hover:bg-zemin" aria-label="Mesajı kapat"><X className="h-4 w-4" /></button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}
