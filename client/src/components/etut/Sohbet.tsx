import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Socket } from 'socket.io-client';
import { Send, ShieldCheck } from 'lucide-react';
import { cx } from '../ui';
import { saat } from '../../lib/bicim';

export interface SohbetMesaji { mesaj_id: number; gonderen_id: number; gonderen_ad: string; icerik: string; olusturma_tarihi: string }

export function Sohbet({ soket, mesajlar, benimId, saltOkunur, kapali }: { soket: Socket; mesajlar: SohbetMesaji[]; benimId: number; saltOkunur?: boolean; kapali?: boolean }) {
  const [metin, setMetin] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const alt = useRef<HTMLDivElement>(null);
  useEffect(() => { alt.current?.scrollIntoView({ block: 'end' }); }, [mesajlar.length]);
  const gonder = (e: FormEvent) => {
    e.preventDefault();
    const m = metin.trim();
    if (!m || gonderiliyor) return;
    setGonderiliyor(true); setHata(null);
    soket.timeout(8000).emit('sohbet:gonder', { icerik: m }, (err: unknown, yanit: { hata?: string; tamam?: boolean }) => {
      setGonderiliyor(false);
      if (err) return setHata('Mesaj gönderilemedi. Bağlantınızı kontrol edin.');
      if (yanit?.hata) return setHata(yanit.hata);
      setMetin('');
    });
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <h2 className="border-b border-kenar px-4 py-2.5 text-sm font-bold text-lacivert">Sohbet</h2>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3" aria-live="polite" aria-label="Sohbet mesajları">
        {!mesajlar.length && <p className="py-6 text-center text-xs text-soluk">Henüz mesaj yok.</p>}
        {mesajlar.map((m) => {
          const ben = m.gonderen_id === benimId;
          return (
            <div key={m.mesaj_id} className={cx('flex flex-col', ben ? 'items-end' : 'items-start')}>
              <span className="mb-0.5 px-1 text-[11px] text-soluk">{ben ? 'Siz' : m.gonderen_ad} · {saat(m.olusturma_tarihi)}</span>
              <p className={cx('max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm', ben ? 'rounded-br-md bg-birincil text-white' : 'rounded-bl-md bg-zemin text-metin')}>{m.icerik}</p>
            </div>
          );
        })}
        <div ref={alt} />
      </div>
      {saltOkunur ? <p className="border-t border-kenar p-3 text-xs text-soluk">Gözlemci olarak sohbete yazamazsınız.</p> : (
        <form onSubmit={gonder} className="border-t border-kenar p-2">
          {hata && <p className="mb-1.5 rounded-lg bg-[#FDECEC] px-2.5 py-1.5 text-xs text-hata-metin" role="alert">{hata}</p>}
          <div className="flex gap-1.5">
            <label htmlFor="sohbet-girdi" className="sr-only">Sohbet mesajı</label>
            <input id="sohbet-girdi" value={metin} onChange={(e) => { setMetin(e.target.value); setHata(null); }} disabled={kapali} maxLength={1000} autoComplete="off" placeholder="Mesaj yazın…"
              className="h-10 min-w-0 flex-1 rounded-xl border border-kenar px-3 text-sm focus:border-birincil focus:outline-none focus:ring-2 focus:ring-birincil/30 disabled:bg-zemin" />
            <button type="submit" disabled={!metin.trim() || gonderiliyor || kapali} aria-label="Gönder" className="flex h-10 w-10 items-center justify-center rounded-xl bg-birincil text-white hover:bg-birincil-koyu disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-birincil"><Send className="h-4 w-4" aria-hidden /></button>
          </div>
          <p className="mt-1.5 flex items-center gap-1 text-[10px] leading-tight text-soluk"><ShieldCheck className="h-3 w-3 shrink-0" aria-hidden />Kişisel iletişim bilgisi içeren mesajlar engellenir.</p>
        </form>
      )}
    </div>
  );
}
