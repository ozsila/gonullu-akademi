import {
  forwardRef, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, Loader2, Star, X, XCircle, RefreshCw, type LucideIcon } from 'lucide-react';

const cx = (...s: (string | false | null | undefined)[]) => s.filter(Boolean).join(' ');
export { cx };

// ------------------------------------------------------------------ BUTON
type Varyant = 'birincil' | 'ikincil' | 'cerceve' | 'hayalet' | 'tehlike' | 'basari' | 'beyaz';
const VARYANT: Record<Varyant, string> = {
  birincil: 'bg-birincil text-white hover:bg-birincil-koyu active:bg-[#F6E3A1] active:text-lacivert-koyu shadow-sm',
  ikincil: 'bg-acikmavi text-lacivert hover:bg-[#E9DFFD] active:bg-[#F6E3A1] active:text-lacivert-koyu',
  cerceve: 'border border-kenar bg-white text-metin hover:border-birincil hover:text-birincil active:border-[#E5C96B] active:bg-[#F6E3A1] active:text-lacivert-koyu',
  hayalet: 'text-metin hover:bg-acikmavi active:bg-[#F6E3A1] active:text-lacivert-koyu',
  tehlike: 'bg-hata-buton text-white hover:bg-[#A93434]',
  basari: 'bg-basari-metin text-white hover:bg-[#095E3C]',
  beyaz: 'bg-white text-lacivert hover:bg-acikmavi active:bg-[#F6E3A1] active:text-lacivert-koyu shadow-sm',
};
const BOYUT = { sm: 'h-9 px-3 text-sm gap-1.5', md: 'h-11 px-4 text-sm gap-2', lg: 'h-12 px-6 text-base gap-2' };

type ButonProps = ButtonHTMLAttributes<HTMLButtonElement> & { varyant?: Varyant; boyut?: keyof typeof BOYUT; yukleniyor?: boolean; ikon?: LucideIcon; to?: string; tamGenislik?: boolean };
export const Buton = forwardRef<HTMLButtonElement, ButonProps>(function Buton(
  { varyant = 'birincil', boyut = 'md', yukleniyor, ikon: Ikon, to, tamGenislik, className, children, disabled, type = 'button', ...p }, ref,
) {
  const sinif = cx('inline-flex select-none items-center justify-center rounded-full font-semibold transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60', VARYANT[varyant], BOYUT[boyut], tamGenislik && 'w-full', className);
  const ic = (<>{yukleniyor ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : Ikon && <Ikon className="h-4 w-4 shrink-0" aria-hidden />}{children}</>);
  if (to) return <Link to={to} className={sinif}>{ic}</Link>;
  return <button ref={ref} type={type} className={sinif} disabled={disabled || yukleniyor} aria-busy={yukleniyor || undefined} {...p}>{ic}</button>;
});

// ------------------------------------------------------------------ KART / ROZET
export function Kart({ className, children, as: Etiket = 'div', ...p }: { className?: string; children: ReactNode; as?: any; [k: string]: any }) {
  return <Etiket className={cx('rounded-2xl border border-kenar bg-white shadow-kart', className)} {...p}>{children}</Etiket>;
}

export type Ton = 'bilgi' | 'basari' | 'uyari' | 'hata' | 'notr' | 'lacivert';
const TON: Record<Ton, string> = {
  bilgi: 'bg-acikmavi text-birincil-koyu', basari: 'bg-basari-zemin text-basari-metin', uyari: 'bg-uyari-zemin text-uyari-metin',
  hata: 'bg-hata-zemin text-hata-metin', notr: 'bg-zemin text-soluk', lacivert: 'bg-lacivert text-white',
};
export function Rozet({ ton = 'bilgi', children, className, ikon: Ikon }: { ton?: Ton; children: ReactNode; className?: string; ikon?: LucideIcon }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', TON[ton], className)}>{Ikon && <Ikon className="h-3.5 w-3.5" aria-hidden />}{children}</span>;
}

// ------------------------------------------------------------------ FORM ALANLARI
const girdiSinif = 'block w-full rounded-xl border border-kenar bg-white px-3.5 text-sm text-metin placeholder:text-soluk/80 transition-colors focus:border-birincil focus:outline-none focus:ring-2 focus:ring-birincil/25 disabled:bg-zemin aria-[invalid=true]:border-hata aria-[invalid=true]:ring-hata/20';

interface AlanOrtak { etiket: string; hata?: string; ipucu?: string; zorunlu?: boolean; gizliEtiket?: boolean }
function AlanSarici({ id, etiket, hata, ipucu, zorunlu, gizliEtiket, children }: AlanOrtak & { id: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={cx('block text-sm font-medium text-metin', gizliEtiket && 'sr-only')}>
        {etiket}{zorunlu && <span className="text-hata-metin" aria-hidden> *</span>}
      </label>
      {children}
      {ipucu && !hata && <p id={`${id}-ipucu`} className="text-xs text-soluk">{ipucu}</p>}
      {hata && <p id={`${id}-hata`} className="flex items-center gap-1 text-xs font-medium text-hata-metin" role="alert"><XCircle className="h-3.5 w-3.5" aria-hidden />{hata}</p>}
    </div>
  );
}
const aria = (id: string, hata?: string, ipucu?: string) => ({ 'aria-invalid': hata ? true : undefined, 'aria-describedby': hata ? `${id}-hata` : ipucu ? `${id}-ipucu` : undefined });

export const Girdi = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & AlanOrtak>(function Girdi({ etiket, hata, ipucu, zorunlu, gizliEtiket, className, id: dis, ...p }, ref) {
  const uid = useId(); const id = dis || uid;
  return <AlanSarici {...{ id, etiket, hata, ipucu, zorunlu, gizliEtiket }}><input ref={ref} id={id} required={zorunlu} className={cx(girdiSinif, 'h-11', className)} {...aria(id, hata, ipucu)} {...p} /></AlanSarici>;
});

export function Secim({ etiket, hata, ipucu, zorunlu, gizliEtiket, secenekler, bosSecenek, className, id: dis, ...p }: SelectHTMLAttributes<HTMLSelectElement> & AlanOrtak & { secenekler: (string | { deger: string | number; etiket: string })[]; bosSecenek?: string }) {
  const uid = useId(); const id = dis || uid;
  return (
    <AlanSarici {...{ id, etiket, hata, ipucu, zorunlu, gizliEtiket }}>
      <select id={id} required={zorunlu} className={cx(girdiSinif, 'h-11 pr-8', className)} {...aria(id, hata, ipucu)} {...p}>
        {bosSecenek !== undefined && <option value="">{bosSecenek}</option>}
        {secenekler.map((s) => typeof s === 'string' ? <option key={s} value={s}>{s}</option> : <option key={s.deger} value={s.deger}>{s.etiket}</option>)}
      </select>
    </AlanSarici>
  );
}

export function MetinAlani({ etiket, hata, ipucu, zorunlu, gizliEtiket, className, id: dis, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & AlanOrtak) {
  const uid = useId(); const id = dis || uid;
  return <AlanSarici {...{ id, etiket, hata, ipucu, zorunlu, gizliEtiket }}><textarea id={id} required={zorunlu} className={cx(girdiSinif, 'min-h-[96px] py-2.5', className)} {...aria(id, hata, ipucu)} {...p} /></AlanSarici>;
}

export function OnayKutusu({ etiket, hata, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { etiket: ReactNode; hata?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 text-sm text-metin">
        <input id={id} type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 rounded border-kenar text-birincil accent-[#7C3AED] focus:ring-birincil" aria-invalid={hata ? true : undefined} aria-describedby={hata ? `${id}-h` : undefined} {...p} />
        <span>{etiket}</span>
      </label>
      {hata && <p id={`${id}-h`} className="mt-1 text-xs font-medium text-hata-metin" role="alert">{hata}</p>}
    </div>
  );
}

/** Çoklu seçim çipleri (branş, seviye vb.) */
export function CipSecici({ etiket, secenekler, secili, degistir, hata, tekli }: { etiket: string; secenekler: string[]; secili: string[]; degistir: (s: string[]) => void; hata?: string; tekli?: boolean }) {
  const id = useId();
  return (
    <fieldset className="space-y-1.5" aria-describedby={hata ? `${id}-h` : undefined}>
      <legend className="text-sm font-medium text-metin">{etiket}</legend>
      <div className="flex flex-wrap gap-2">
        {secenekler.map((s) => {
          const aktif = secili.includes(s);
          return (
            <button key={s} type="button" aria-pressed={aktif}
              onClick={() => degistir(tekli ? [s] : aktif ? secili.filter((x) => x !== s) : [...secili, s])}
              className={cx('rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil', aktif ? 'border-birincil bg-birincil text-white' : 'border-kenar bg-white text-metin hover:border-birincil')}>
              {s}
            </button>
          );
        })}
      </div>
      {hata && <p id={`${id}-h`} className="text-xs font-medium text-hata-metin" role="alert">{hata}</p>}
    </fieldset>
  );
}

// ------------------------------------------------------------------ MODAL / ONAY
export function Modal({ acik, kapat, baslik, aciklama, children, genislik = 'max-w-lg', altBilgi, gri }: { acik: boolean; kapat: () => void; baslik: string; aciklama?: string; children?: ReactNode; genislik?: string; altBilgi?: ReactNode; gri?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const baslikId = useId();
  useEffect(() => {
    if (!acik) return;
    const onceki = document.activeElement as HTMLElement | null;
    const odaklanabilir = () => ref.current?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    setTimeout(() => (ref.current?.querySelector<HTMLElement>('[data-ilk-odak]') || odaklanabilir()?.[1] || ref.current)?.focus(), 20);
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape') kapat();
      if (e.key === 'Tab') {
        const l = odaklanabilir(); if (!l?.length) return;
        const ilk = l[0], son = l[l.length - 1];
        if (e.shiftKey && document.activeElement === ilk) { e.preventDefault(); son.focus(); }
        else if (!e.shiftKey && document.activeElement === son) { e.preventDefault(); ilk.focus(); }
      }
    };
    document.addEventListener('keydown', tus);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', tus); document.body.style.overflow = ''; onceki?.focus?.(); };
  }, [acik, kapat]);
  if (!acik) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-lacivert-koyu/50 backdrop-blur-[2px]" onClick={kapat} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={baslikId} tabIndex={-1}
        className={cx('animate-iceri-kay relative flex max-h-[92vh] w-full flex-col rounded-t-2xl shadow-yukselt focus:outline-none sm:rounded-2xl', gri ? 'bg-zemin' : 'bg-white', genislik)}>
        <div className="flex items-start justify-between gap-4 border-b border-kenar px-6 py-4">
          <div>
            <h2 id={baslikId} className="text-lg font-bold text-lacivert">{baslik}</h2>
            {aciklama && <p className="mt-0.5 text-sm text-soluk">{aciklama}</p>}
          </div>
          <button onClick={kapat} className="-mr-2 rounded-lg p-2 text-soluk hover:bg-zemin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil" aria-label="Pencereyi kapat"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {altBilgi && <div className="flex flex-wrap justify-end gap-2 border-t border-kenar bg-zemin/60 px-6 py-4">{altBilgi}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function OnayPenceresi({ acik, kapat, onayla, baslik, mesaj, onayMetni = 'Onayla', tehlike, yukleniyor, children }: { acik: boolean; kapat: () => void; onayla: () => void; baslik: string; mesaj: ReactNode; onayMetni?: string; tehlike?: boolean; yukleniyor?: boolean; children?: ReactNode }) {
  return (
    <Modal acik={acik} kapat={kapat} baslik={baslik} genislik="max-w-md"
      altBilgi={<><Buton varyant="cerceve" onClick={kapat}>Vazgeç</Buton><Buton varyant={tehlike ? 'tehlike' : 'birincil'} onClick={onayla} yukleniyor={yukleniyor} data-ilk-odak>{onayMetni}</Buton></>}>
      <div className="flex gap-3">
        <div className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', tehlike ? 'bg-hata-zemin text-hata-metin' : 'bg-acikmavi text-birincil')}><AlertTriangle className="h-5 w-5" aria-hidden /></div>
        <div className="space-y-3 text-sm text-metin">{typeof mesaj === 'string' ? <p>{mesaj}</p> : mesaj}{children}</div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ DURUM BİLEŞENLERİ
export function Yukleniyor({ metin = 'Yükleniyor…', className }: { metin?: string; className?: string }) {
  return <div className={cx('flex items-center justify-center gap-3 py-12 text-sm text-soluk', className)} role="status"><Loader2 className="h-5 w-5 animate-spin text-birincil" aria-hidden />{metin}</div>;
}

export function Iskelet({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-[#ECE7F5]', className)} aria-hidden />;
}

export function BosDurum({ ikon: Ikon = Info, baslik, aciklama, eylem }: { ikon?: LucideIcon; baslik: string; aciklama?: ReactNode; eylem?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-acikmavi text-birincil"><Ikon className="h-7 w-7" aria-hidden /></div>
      <h3 className="text-base font-semibold text-lacivert">{baslik}</h3>
      {aciklama && <p className="mt-1 max-w-md text-sm text-soluk">{aciklama}</p>}
      {eylem && <div className="mt-5">{eylem}</div>}
    </div>
  );
}

export function HataKutusu({ mesaj, tekrar }: { mesaj: string; tekrar?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-hata/30 bg-hata-zemin px-6 py-8 text-center" role="alert">
      <XCircle className="h-8 w-8 text-hata-metin" aria-hidden />
      <p className="text-sm font-medium text-hata-metin">{mesaj}</p>
      {tekrar && <Buton varyant="cerceve" boyut="sm" ikon={RefreshCw} onClick={tekrar}>Tekrar dene</Buton>}
    </div>
  );
}

export function UyariKutusu({ ton = 'bilgi', baslik, children, className }: { ton?: 'bilgi' | 'basari' | 'uyari' | 'hata'; baslik?: string; children: ReactNode; className?: string }) {
  const s = { bilgi: [Info, 'border-birincil/25 bg-acikmavi text-lacivert'], basari: [CheckCircle2, 'border-basari/30 bg-basari-zemin text-basari-metin'], uyari: [AlertTriangle, 'border-uyari/40 bg-uyari-zemin text-uyari-metin'], hata: [XCircle, 'border-hata/30 bg-hata-zemin text-hata-metin'] }[ton] as [LucideIcon, string];
  const Ikon = s[0];
  return (
    <div className={cx('flex gap-3 rounded-xl border p-4 text-sm', s[1], className)} role={ton === 'hata' ? 'alert' : undefined}>
      <Ikon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="space-y-1">{baslik && <p className="font-semibold">{baslik}</p>}<div className="text-metin">{children}</div></div>
    </div>
  );
}

export function IstatistikKarti({ ikon: Ikon, etiket, deger, alt, ton = 'mavi' }: { ikon: LucideIcon; etiket: string; deger: ReactNode; alt?: ReactNode; ton?: 'mavi' | 'yesil' | 'sari' | 'lacivert' | 'kirmizi' }) {
  const renk = { mavi: 'bg-acikmavi text-birincil', yesil: 'bg-basari-zemin text-basari-metin', sari: 'bg-uyari-zemin text-uyari-metin', lacivert: 'bg-lacivert text-white', kirmizi: 'bg-hata-zemin text-hata-metin' }[ton];
  return (
    <Kart className="flex items-start gap-4 p-5">
      <div className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', renk)}><Ikon className="h-6 w-6" aria-hidden /></div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-soluk">{etiket}</p>
        <p className="mt-0.5 text-2xl font-bold tracking-tight text-lacivert">{deger}</p>
        {alt && <p className="mt-0.5 text-xs text-soluk">{alt}</p>}
      </div>
    </Kart>
  );
}

const AVATAR_RENK = ['bg-birincil', 'bg-lacivert', 'bg-[#0F766E]', 'bg-[#7A5AF8]', 'bg-[#B45309]', 'bg-[#0B7048]'];
export function Avatar({ harfler, boyut = 'md', className }: { harfler: string; boyut?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const renk = AVATAR_RENK[(harfler.charCodeAt(0) + (harfler.charCodeAt(1) || 0)) % AVATAR_RENK.length];
  const b = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg', xl: 'h-20 w-20 text-2xl' }[boyut];
  return <div className={cx('flex shrink-0 items-center justify-center rounded-full font-bold text-white', renk, b, className)} aria-hidden>{harfler}</div>;
}

export function SayfaBasligi({ baslik, aciklama, eylem }: { baslik: string; aciklama?: ReactNode; eylem?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-lacivert sm:text-[28px]">{baslik}</h1>
        {aciklama && <p className="mt-1 text-sm text-soluk sm:text-base">{aciklama}</p>}
      </div>
      {eylem && <div className="flex flex-wrap gap-2">{eylem}</div>}
    </div>
  );
}

export function Sekmeler<T extends string>({ sekmeler, aktif, degistir, etiket }: { sekmeler: { id: T; etiket: string; sayi?: number }[]; aktif: T; degistir: (id: T) => void; etiket: string }) {
  const refler = useRef<(HTMLButtonElement | null)[]>([]);
  const tus = (e: React.KeyboardEvent, i: number) => {
    const yon = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!yon) return;
    const n = (i + yon + sekmeler.length) % sekmeler.length;
    degistir(sekmeler[n].id); refler.current[n]?.focus();
  };
  return (
    <div role="tablist" aria-label={etiket} className="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-kenar bg-white p-1">
      {sekmeler.map((s, i) => (
        <button key={s.id} ref={(el) => { refler.current[i] = el; }} role="tab" aria-selected={aktif === s.id} tabIndex={aktif === s.id ? 0 : -1}
          onClick={() => degistir(s.id)} onKeyDown={(e) => tus(e, i)}
          className={cx('flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil', aktif === s.id ? 'bg-birincil text-white' : 'text-soluk hover:bg-acikmavi hover:text-lacivert')}>
          {s.etiket}
          {s.sayi !== undefined && <span className={cx('rounded-full px-1.5 text-xs', aktif === s.id ? 'bg-white/25' : 'bg-zemin')}>{s.sayi}</span>}
        </button>
      ))}
    </div>
  );
}

export function YildizGoster({ puan, boyut = 'h-4 w-4' }: { puan: number; boyut?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`5 üzerinden ${puan.toFixed(1)} puan`} role="img">
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cx(boyut, i <= Math.round(puan) ? 'fill-uyari text-uyari' : 'text-kenar')} aria-hidden />)}
    </span>
  );
}

export function YildizSecici({ etiket, deger, degistir, hata }: { etiket: string; deger: number; degistir: (n: number) => void; hata?: string }) {
  const [uzerinde, setUzerinde] = useState(0);
  const ad = useId();
  const aciklama = ['', 'Çok zayıf', 'Zayıf', 'Orta', 'İyi', 'Mükemmel'];
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-metin">{etiket}</legend>
      <div className="flex items-center gap-1" onMouseLeave={() => setUzerinde(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <label key={i} className="cursor-pointer rounded-md p-0.5 focus-within:ring-2 focus-within:ring-birincil" onMouseEnter={() => setUzerinde(i)}>
            <input type="radio" name={ad} value={i} checked={deger === i} onChange={() => degistir(i)} className="sr-only" />
            <Star className={cx('h-8 w-8 transition-colors', i <= (uzerinde || deger) ? 'fill-uyari text-uyari' : 'text-kenar')} aria-hidden />
            <span className="sr-only">{i} yıldız – {aciklama[i]}</span>
          </label>
        ))}
        <span className="ml-2 text-sm font-medium text-soluk" aria-hidden>{aciklama[uzerinde || deger]}</span>
      </div>
      {hata && <p className="mt-1 text-xs font-medium text-hata-metin" role="alert">{hata}</p>}
    </fieldset>
  );
}

/** Basit, erişilebilir SVG çubuk grafik (harici kütüphane yükü olmadan) */
export function CubukGrafik({ veriler, hedef, birim = '', yukseklik = 200, baslik }: { veriler: { etiket: string; deger: number }[]; hedef?: number; birim?: string; yukseklik?: number; baslik: string }) {
  const maks = Math.max(hedef ?? 0, ...veriler.map((v) => v.deger), 1) * 1.15;
  const g = 100 / veriler.length;
  return (
    <figure>
      <div className="relative" style={{ height: yukseklik }} role="img" aria-label={`${baslik}: ${veriler.map((v) => `${v.etiket} ${v.deger}${birim}`).join(', ')}${hedef ? `. Hedef ${hedef}${birim}` : ''}`}>
        <svg viewBox={`0 0 100 ${yukseklik}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          {[0.25, 0.5, 0.75, 1].map((o) => <line key={o} x1="0" x2="100" y1={yukseklik - (yukseklik - 24) * o} y2={yukseklik - (yukseklik - 24) * o} stroke="#F1EDF8" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          {veriler.map((v, i) => {
            const h = ((yukseklik - 24) * v.deger) / maks;
            const ulasti = hedef !== undefined && v.deger >= hedef;
            return <rect key={v.etiket + i} x={i * g + g * 0.22} width={g * 0.56} y={yukseklik - 24 - h} height={Math.max(h, 0.5)} rx="1.2" fill={ulasti ? '#16A36A' : i === veriler.length - 1 ? '#7C3AED' : '#C4B0F5'} />;
          })}
          {hedef !== undefined && <line x1="0" x2="100" y1={yukseklik - 24 - ((yukseklik - 24) * hedef) / maks} y2={yukseklik - 24 - ((yukseklik - 24) * hedef) / maks} stroke="#E5A329" strokeWidth="2" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />}
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex">
          {veriler.map((v, i) => <div key={i} className="flex-1 text-center text-xs font-medium text-soluk">{v.etiket}</div>)}
        </div>
        <div className="absolute inset-x-0 top-0 flex" style={{ height: yukseklik - 24 }}>
          {veriler.map((v, i) => {
            const h = ((yukseklik - 24) * v.deger) / maks;
            return <div key={i} className="relative flex-1"><span className="absolute inset-x-0 text-center text-xs font-semibold text-lacivert" style={{ bottom: h + 4 }}>{v.deger}{birim}</span></div>;
          })}
        </div>
      </div>
      {hedef !== undefined && (
        <figcaption className="mt-3 flex flex-wrap items-center gap-4 text-xs text-soluk">
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5 border-t-2 border-dashed border-uyari" />Hedef: {hedef}{birim}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-basari" />Hedefe ulaşıldı</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-birincil" />Bu ay</span>
        </figcaption>
      )}
    </figure>
  );
}

export function IlerlemeCubugu({ deger, hedef, etiket }: { deger: number; hedef: number; etiket: string }) {
  const oran = Math.min(100, Math.round((deger / hedef) * 100));
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs font-medium"><span className="text-soluk">{etiket}</span><span className="text-lacivert">%{oran}</span></div>
      <div className="h-2.5 overflow-hidden rounded-full bg-acikmavi" role="progressbar" aria-valuenow={oran} aria-valuemin={0} aria-valuemax={100} aria-label={etiket}>
        <div className={cx('h-full rounded-full transition-all', oran >= 100 ? 'bg-basari' : 'bg-birincil')} style={{ width: `${oran}%` }} />
      </div>
    </div>
  );
}
