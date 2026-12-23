import { useState, type ReactNode } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { cx } from '../ui';

export function Bolum({ id, ust, baslik, aciklama, children, className, ortali = true, koyu }: { id?: string; ust?: string; baslik: string; aciklama?: ReactNode; children?: ReactNode; className?: string; ortali?: boolean; koyu?: boolean }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-baslik` : undefined} className={cx('py-16 sm:py-20', className)}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className={cx('mb-10 max-w-3xl', ortali && 'mx-auto text-center')}>
          {ust && <p className={cx('mb-2 text-sm font-bold uppercase tracking-wider', koyu ? 'text-[#C9B6F7]' : 'text-birincil-koyu')}>{ust}</p>}
          <h2 id={id ? `${id}-baslik` : undefined} className={cx('text-3xl font-extrabold tracking-tight sm:text-4xl', koyu ? 'text-white' : 'text-lacivert')}>{baslik}</h2>
          {aciklama && <p className={cx('mt-4 text-base leading-relaxed sm:text-lg', koyu ? 'text-white/85' : 'text-soluk')}>{aciklama}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

export function SayfaKahramani({ ust, baslik, aciklama, children }: { ust?: string; baslik: string; aciklama?: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-lacivert via-lacivert-acik to-birincil text-white">
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/5" aria-hidden />
      <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-white/5" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        {ust && <p className="mb-3 text-sm font-bold uppercase tracking-wider text-[#C9B6F7]">{ust}</p>}
        <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">{baslik}</h1>
        {aciklama && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/90">{aciklama}</p>}
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}

export function OzellikKarti({ ikon: Ikon, baslik, children, ton = 'mavi' }: { ikon: LucideIcon; baslik: string; children: ReactNode; ton?: 'mavi' | 'yesil' | 'sari' | 'lacivert' }) {
  const r = { mavi: 'bg-acikmavi text-birincil', yesil: 'bg-basari-zemin text-basari-metin', sari: 'bg-uyari-zemin text-uyari-metin', lacivert: 'bg-lacivert text-white' }[ton];
  return (
    <div className="rounded-2xl border border-kenar bg-white p-6 shadow-kart transition-shadow hover:shadow-yukselt">
      <div className={cx('mb-4 flex h-12 w-12 items-center justify-center rounded-xl', r)}><Ikon className="h-6 w-6" aria-hidden /></div>
      <h3 className="text-lg font-bold text-lacivert">{baslik}</h3>
      <div className="mt-2 text-sm leading-relaxed text-soluk">{children}</div>
    </div>
  );
}

export function Akordeon({ sorular }: { sorular: { soru: string; cevap: string }[] }) {
  const [acik, setAcik] = useState<number | null>(0);
  return (
    <div className="divide-y divide-kenar overflow-hidden rounded-2xl border border-kenar bg-white shadow-kart">
      {sorular.map((s, i) => (
        <div key={s.soru}>
          <h3>
            <button id={`sss-b-${i}`} aria-expanded={acik === i} aria-controls={`sss-c-${i}`} onClick={() => setAcik(acik === i ? null : i)}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-base font-semibold text-lacivert hover:bg-zemin/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-birincil">
              {s.soru}
              <ChevronDown className={cx('h-5 w-5 shrink-0 text-birincil transition-transform', acik === i && 'rotate-180')} aria-hidden />
            </button>
          </h3>
          <div id={`sss-c-${i}`} role="region" aria-labelledby={`sss-b-${i}`} hidden={acik !== i} className="px-6 pb-5 text-sm leading-relaxed text-soluk">{s.cevap}</div>
        </div>
      ))}
    </div>
  );
}

export function Adimlar({ adimlar }: { adimlar: { baslik: string; aciklama: string; ikon: LucideIcon }[] }) {
  return (
    <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      {adimlar.map((a, i) => (
        <li key={a.baslik} className="relative rounded-2xl border border-kenar bg-white p-6 shadow-kart">
          <span className="absolute -top-3 left-6 rounded-full bg-birincil px-2.5 py-0.5 text-xs font-bold text-white">{i + 1}. adım</span>
          <a.ikon className="mb-4 mt-2 h-8 w-8 text-birincil" aria-hidden />
          <h3 className="font-bold text-lacivert">{a.baslik}</h3>
          <p className="mt-2 text-sm leading-relaxed text-soluk">{a.aciklama}</p>
        </li>
      ))}
    </ol>
  );
}
