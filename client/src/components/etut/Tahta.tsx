import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { Pencil, Eraser, Minus, Square, Circle, Undo2, Trash2 } from 'lucide-react';
import { OnayPenceresi, cx } from '../ui';
import { SANAL_G, SANAL_Y, cizimCiz, tumunuCiz, type Arac, type Cizim } from '../../lib/tahta';
import { useToast } from '../../context/Bildirimler';

const RENKLER = [['#25364A', 'Koyu gri'], ['#3B1F6B', 'Lacivert'], ['#7C3AED', 'Mavi'], ['#D94B4B', 'Kırmızı'], ['#16A36A', 'Yeşil'], ['#E5A329', 'Turuncu']];
const KALINLIKLAR = [2, 4, 8];
const ARACLAR: { id: Arac; etiket: string; ikon: typeof Pencil }[] = [
  { id: 'kalem', etiket: 'Kalem', ikon: Pencil }, { id: 'silgi', etiket: 'Silgi', ikon: Eraser }, { id: 'cizgi', etiket: 'Çizgi', ikon: Minus },
  { id: 'dikdortgen', etiket: 'Dikdörtgen', ikon: Square }, { id: 'daire', etiket: 'Daire / elips', ikon: Circle },
];
const yeniId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Gerçek zamanlı, paylaşımlı beyaz tahta (Canvas + Socket.io) */
export function Tahta({ soket, baslangic, saltOkunur, benimId }: { soket: Socket; baslangic: Cizim[]; saltOkunur?: boolean; benimId: number }) {
  const toast = useToast();
  const tuval = useRef<HTMLCanvasElement>(null);
  const kap = useRef<HTMLDivElement>(null);
  const cizimler = useRef(new Map<string, Cizim>(baslangic.map((c) => [c.id, c])));
  const aktif = useRef<Cizim | null>(null);
  const bekleyen = useRef<[number, number][]>([]);
  const gonderZaman = useRef<number | null>(null);
  const benimkiler = useRef<string[]>(baslangic.filter((c) => c.sahip === benimId).map((c) => c.id));
  const kare = useRef<number | null>(null);
  const [arac, setArac] = useState<Arac>('kalem');
  const [renk, setRenk] = useState('#3B1F6B');
  const [kalinlik, setKalinlik] = useState(4);
  const [temizleOnay, setTemizleOnay] = useState(false);

  const yenidenCiz = useCallback(() => {
    if (kare.current) return;
    kare.current = requestAnimationFrame(() => { kare.current = null; if (tuval.current) tumunuCiz(tuval.current, cizimler.current.values()); });
  }, []);

  // Boyutlandırma (16:10 sanal tuvali kapsayıcıya sığdır)
  useEffect(() => {
    const boyutla = () => {
      const t = tuval.current, k = kap.current;
      if (!t || !k) return;
      const oran = SANAL_Y / SANAL_G;
      let g = k.clientWidth, y = g * oran;
      if (y > k.clientHeight) { y = k.clientHeight; g = y / oran; }
      const dpr = window.devicePixelRatio || 1;
      t.width = Math.round(g * dpr); t.height = Math.round(y * dpr);
      t.style.width = `${g}px`; t.style.height = `${y}px`;
      tumunuCiz(t, cizimler.current.values());
    };
    boyutla();
    const ro = new ResizeObserver(boyutla);
    if (kap.current) ro.observe(kap.current);
    return () => ro.disconnect();
  }, []);

  // Uzak olaylar
  useEffect(() => {
    const baslat = (c: Cizim) => { cizimler.current.set(c.id, c); yenidenCiz(); };
    const ekle = ({ id, noktalar }: { id: string; noktalar: [number, number][] }) => { const c = cizimler.current.get(id); if (c) { c.noktalar.push(...noktalar); yenidenCiz(); } };
    const sil = ({ id }: { id: string }) => { cizimler.current.delete(id); benimkiler.current = benimkiler.current.filter((x) => x !== id); yenidenCiz(); };
    const temizlendi = ({ temizleyen }: { temizleyen: string }) => { cizimler.current.clear(); benimkiler.current = []; yenidenCiz(); toast.bilgi(`Tahta ${temizleyen} tarafından temizlendi.`); };
    const uyari = (m: string) => toast.hata(m);
    soket.on('tahta:baslat', baslat); soket.on('tahta:degistir', baslat); soket.on('tahta:ekle', ekle); soket.on('tahta:sil', sil); soket.on('tahta:temizlendi', temizlendi); soket.on('tahta:uyari', uyari);
    return () => { soket.off('tahta:baslat', baslat); soket.off('tahta:degistir', baslat); soket.off('tahta:ekle', ekle); soket.off('tahta:sil', sil); soket.off('tahta:temizlendi', temizlendi); soket.off('tahta:uyari', uyari); };
  }, [soket, yenidenCiz, toast]);

  // Yeniden bağlanınca sunucudaki tam durumla eşitle
  useEffect(() => {
    cizimler.current = new Map(baslangic.map((c) => [c.id, c]));
    benimkiler.current = baslangic.filter((c) => c.sahip === benimId).map((c) => c.id);
    yenidenCiz();
  }, [baslangic, benimId, yenidenCiz]);

  const nokta = (e: React.PointerEvent): [number, number] => {
    const r = tuval.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * SANAL_G * 10) / 10, Math.round(((e.clientY - r.top) / r.height) * SANAL_Y * 10) / 10];
  };
  const bosalt = () => {
    gonderZaman.current = null;
    const c = aktif.current;
    if (!c) return;
    if (c.arac === 'kalem' || c.arac === 'silgi') {
      if (bekleyen.current.length) soket.emit('tahta:ekle', { id: c.id, noktalar: bekleyen.current });
      bekleyen.current = [];
    } else soket.emit('tahta:degistir', c);
  };
  const planla = () => { if (gonderZaman.current == null) gonderZaman.current = window.setTimeout(bosalt, 30); };

  const asagi = (e: React.PointerEvent) => {
    if (saltOkunur || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = nokta(e);
    const c: Cizim = { id: yeniId(), arac, renk: arac === 'silgi' ? '#000000' : renk, kalinlik: arac === 'silgi' ? kalinlik * 5 : kalinlik, noktalar: arac === 'kalem' || arac === 'silgi' ? [p] : [p, p], sahip: benimId };
    aktif.current = c;
    cizimler.current.set(c.id, c);
    benimkiler.current.push(c.id);
    soket.emit('tahta:baslat', c);
    yenidenCiz();
  };
  const hareket = (e: React.PointerEvent) => {
    const c = aktif.current;
    if (!c) return;
    const olaylar = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() || [e.nativeEvent];
    if (c.arac === 'kalem' || c.arac === 'silgi') {
      for (const ev of olaylar) {
        const p = nokta(ev as unknown as React.PointerEvent);
        const son = c.noktalar[c.noktalar.length - 1];
        if (Math.hypot(p[0] - son[0], p[1] - son[1]) < 1.5) continue;
        c.noktalar.push(p); bekleyen.current.push(p);
      }
      // hızlı yerel önizleme: yalnızca son parçayı çiz
      const ctx = tuval.current?.getContext('2d');
      if (ctx && tuval.current) cizimCiz(ctx, { ...c, arac: c.arac, noktalar: c.noktalar.slice(-3) }, tuval.current.width / (window.devicePixelRatio || 1) / SANAL_G);
    } else {
      c.noktalar = [c.noktalar[0], nokta(e)];
      yenidenCiz();
    }
    planla();
  };
  const yukari = () => {
    if (!aktif.current) return;
    bosalt();
    aktif.current = null;
    yenidenCiz();
  };
  const geriAl = () => {
    const id = benimkiler.current.pop();
    if (!id) return;
    cizimler.current.delete(id);
    yenidenCiz();
    soket.emit('tahta:geri-al', { id });
  };

  useEffect(() => {
    if (saltOkunur) return;
    const tus = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); geriAl(); }
    };
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      {!saltOkunur && (
        <div role="toolbar" aria-label="Beyaz tahta araçları" className="flex flex-wrap items-center gap-1 border-b border-kenar bg-white px-2 py-1.5">
          {ARACLAR.map((a) => (
            <button key={a.id} type="button" onClick={() => setArac(a.id)} aria-pressed={arac === a.id} title={a.etiket} aria-label={a.etiket}
              className={cx('flex h-9 w-9 items-center justify-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-birincil', arac === a.id ? 'bg-birincil text-white' : 'text-metin hover:bg-acikmavi')}>
              <a.ikon className="h-4 w-4" aria-hidden />
            </button>
          ))}
          <span className="mx-1 h-6 w-px bg-kenar" aria-hidden />
          <div role="radiogroup" aria-label="Renk" className="flex items-center gap-1">
            {RENKLER.map(([r, ad]) => (
              <button key={r} type="button" role="radio" aria-checked={renk === r} aria-label={ad} title={ad} onClick={() => { setRenk(r); if (arac === 'silgi') setArac('kalem'); }}
                className={cx('h-7 w-7 rounded-full border-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-birincil', renk === r ? 'border-metin ring-2 ring-white' : 'border-transparent')} style={{ background: r }} />
            ))}
          </div>
          <span className="mx-1 h-6 w-px bg-kenar" aria-hidden />
          <div role="radiogroup" aria-label="Kalınlık" className="flex items-center gap-1">
            {KALINLIKLAR.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kalinlik === k} aria-label={`Kalınlık ${k}`} onClick={() => setKalinlik(k)}
                className={cx('flex h-9 w-9 items-center justify-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-birincil', kalinlik === k ? 'bg-acikmavi' : 'hover:bg-zemin')}>
                <span className="rounded-full bg-metin" style={{ width: k + 3, height: k + 3 }} />
              </button>
            ))}
          </div>
          <span className="mx-1 h-6 w-px bg-kenar" aria-hidden />
          <button type="button" onClick={geriAl} title="Geri al (Ctrl+Z)" aria-label="Son çizimimi geri al" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-acikmavi focus-visible:outline focus-visible:outline-2 focus-visible:outline-birincil"><Undo2 className="h-4 w-4" aria-hidden /></button>
          <button type="button" onClick={() => setTemizleOnay(true)} title="Tahtayı temizle" aria-label="Tahtayı temizle" className="flex h-9 w-9 items-center justify-center rounded-lg text-hata-metin hover:bg-[#FDECEC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-birincil"><Trash2 className="h-4 w-4" aria-hidden /></button>
        </div>
      )}
      <div ref={kap} className="relative flex min-h-0 flex-1 items-center justify-center bg-zemin p-2">
        <canvas ref={tuval} onPointerDown={asagi} onPointerMove={hareket} onPointerUp={yukari} onPointerCancel={yukari} onLostPointerCapture={yukari}
          className={cx('rounded-lg bg-white shadow-kart', saltOkunur ? 'cursor-default' : arac === 'silgi' ? 'cursor-cell' : 'cursor-crosshair')}
          style={{ touchAction: 'none', backgroundImage: 'radial-gradient(#E6DFF2 1px, transparent 1px)', backgroundSize: '24px 24px' }}
          role="img" aria-label={saltOkunur ? 'Paylaşılan beyaz tahta (salt okunur)' : 'Paylaşılan beyaz tahta. Fare, kalem veya dokunmayla çizim yapabilirsiniz.'} />
      </div>
      <OnayPenceresi acik={temizleOnay} kapat={() => setTemizleOnay(false)} tehlike baslik="Tahtayı temizle" onayMetni="Temizle"
        mesaj="Tahtadaki tüm çizimler her iki katılımcı için de silinecek. Bu işlem geri alınamaz."
        onayla={() => { soket.emit('tahta:temizle'); setTemizleOnay(false); }} />
    </div>
  );
}
