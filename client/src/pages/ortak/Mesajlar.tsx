import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MessageSquare, Send, ShieldCheck, ArrowLeft } from 'lucide-react';
import { Avatar, Buton, Kart, SayfaBasligi, BosDurum, HataKutusu, Iskelet, UyariKutusu, cx } from '../../components/ui';
import { useVeri } from '../../lib/useVeri';
import { api, ApiHatasi, hataMesaji } from '../../lib/api';
import { soketAl } from '../../lib/soket';
import { useKimlik } from '../../context/Kimlik';
import { goreceli, saat, kisaTarih } from '../../lib/bicim';

interface Kisi { kullanici_id: number; gorunen_ad: string; bas_harfler: string; son_mesaj: string | null; son_tarih: string | null; okunmamis: number }
interface Mesaj { mesaj_id: number; gonderen_id: number; icerik: string; olusturma_tarihi: string; okundu?: boolean }

export default function Mesajlar() {
  const { kullanici, mesajlarGoruldu } = useKimlik();
  const kisiler = useVeri<{ kisiler: Kisi[] }>('/mesajlar/kisiler');
  const [secili, setSecili] = useState<Kisi | null>(null);
  const [mesajlar, setMesajlar] = useState<Mesaj[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [metin, setMetin] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [filtreHata, setFiltreHata] = useState<string | null>(null);
  const alt = useRef<HTMLDivElement>(null);
  const seciliId = useRef<number | null>(null);

  useEffect(() => { mesajlarGoruldu(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sohbetiAc = async (k: Kisi) => {
    setSecili(k); seciliId.current = k.kullanici_id; setYukleniyor(true); setHata(null); setFiltreHata(null);
    try {
      setMesajlar((await api<{ mesajlar: Mesaj[] }>(`/mesajlar/${k.kullanici_id}`)).mesajlar);
      kisiler.setVeri((v) => v && { kisiler: v.kisiler.map((x) => (x.kullanici_id === k.kullanici_id ? { ...x, okunmamis: 0 } : x)) });
    } catch (e) { setHata(hataMesaji(e)); } finally { setYukleniyor(false); }
  };

  useEffect(() => {
    const s = soketAl();
    const yeni = (m: Mesaj & { alici_id: number }) => {
      if (m.gonderen_id === seciliId.current) {
        setMesajlar((l) => [...l, m]);
        api(`/mesajlar/${m.gonderen_id}`).catch(() => {}); // okundu işaretle
      }
      kisiler.yenile();
      mesajlarGoruldu();
    };
    s.on('mesaj:yeni', yeni);
    return () => { s.off('mesaj:yeni', yeni); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { alt.current?.scrollIntoView({ block: 'end' }); }, [mesajlar]);

  const gonder = async (e: FormEvent) => {
    e.preventDefault();
    if (!secili || !metin.trim()) return;
    setGonderiliyor(true); setFiltreHata(null);
    try {
      const r = await api<{ mesaj: Mesaj }>(`/mesajlar/${secili.kullanici_id}`, { method: 'POST', govde: { icerik: metin.trim() } });
      setMesajlar((l) => [...l, r.mesaj]); setMetin(''); kisiler.yenile();
    } catch (er) {
      if (er instanceof ApiHatasi && er.kod === 'MESAJ_FILTRESI') setFiltreHata(er.message);
      else setFiltreHata(hataMesaji(er));
    } finally { setGonderiliyor(false); }
  };

  return (
    <div>
      <SayfaBasligi baslik="Mesajlar" aciklama={kullanici?.rol === 'ogrenci' ? 'Yalnızca etüt planladığın gönüllü eğitmenlerle platform içinden yazışabilirsin.' : 'Yalnızca etüt planladığınız öğrencilerle platform içinden yazışabilirsiniz.'} />
      <Kart className="grid h-[calc(100vh-15rem)] min-h-[480px] overflow-hidden md:grid-cols-[300px_1fr]">
        <aside className={cx('flex flex-col border-r border-kenar', secili && 'hidden md:flex')} aria-label="Kişiler">
          <h2 className="border-b border-kenar px-4 py-3 text-sm font-bold text-lacivert">Sohbetler</h2>
          <div className="flex-1 overflow-y-auto">
            {kisiler.hata ? <div className="p-3"><HataKutusu mesaj={kisiler.hata} tekrar={kisiler.yenile} /></div>
              : kisiler.yukleniyor ? <div className="space-y-2 p-3">{[1, 2, 3].map((i) => <Iskelet key={i} className="h-14" />)}</div>
              : !kisiler.veri?.kisiler.length ? <BosDurum ikon={MessageSquare} baslik="Henüz kişi yok" aciklama="Bir etüt planlandığında karşı tarafla burada yazışabilirsiniz." />
              : <ul>{kisiler.veri.kisiler.map((k) => (
                <li key={k.kullanici_id}>
                  <button type="button" onClick={() => sohbetiAc(k)} aria-current={secili?.kullanici_id === k.kullanici_id || undefined}
                    className={cx('flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-acikmavi focus-visible:bg-acikmavi focus-visible:outline-none', secili?.kullanici_id === k.kullanici_id && 'bg-acikmavi')}>
                    <Avatar harfler={k.bas_harfler} boyut="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><span className="truncate font-semibold text-metin">{k.gorunen_ad}</span>{k.son_tarih && <span className="shrink-0 text-[11px] text-soluk">{goreceli(k.son_tarih)}</span>}</span>
                      <span className="block truncate text-xs text-soluk">{k.son_mesaj || 'Henüz mesaj yok'}</span>
                    </span>
                    {k.okunmamis > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-birincil px-1.5 text-[11px] font-bold text-white" aria-label={`${k.okunmamis} okunmamış`}>{k.okunmamis}</span>}
                  </button>
                </li>))}</ul>}
          </div>
        </aside>
        <section className={cx('flex min-w-0 flex-col', !secili && 'hidden md:flex')} aria-label="Sohbet">
          {!secili ? <div className="m-auto"><BosDurum ikon={MessageSquare} baslik="Bir sohbet seçin" aciklama="Soldaki listeden yazışmak istediğiniz kişiyi seçin." /></div> : (<>
            <header className="flex items-center gap-3 border-b border-kenar px-4 py-3">
              <button type="button" className="rounded-lg p-1.5 hover:bg-acikmavi md:hidden" onClick={() => { setSecili(null); seciliId.current = null; }} aria-label="Sohbet listesine dön"><ArrowLeft className="h-5 w-5" /></button>
              <Avatar harfler={secili.bas_harfler} boyut="sm" />
              <h2 className="font-bold text-lacivert">{secili.gorunen_ad}</h2>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto bg-zemin p-4" aria-live="polite">
              {hata ? <HataKutusu mesaj={hata} tekrar={() => sohbetiAc(secili)} /> : yukleniyor ? <Iskelet className="h-24" /> : !mesajlar.length ? <p className="py-10 text-center text-sm text-soluk">Henüz mesaj yok. İlk mesajı siz gönderin.</p>
                : mesajlar.map((m) => {
                  const ben = m.gonderen_id === kullanici?.kullanici_id;
                  return (
                    <div key={m.mesaj_id} className={cx('flex', ben ? 'justify-end' : 'justify-start')}>
                      <div className={cx('max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm', ben ? 'rounded-br-md bg-birincil text-white' : 'rounded-bl-md bg-white text-metin')}>
                        <p className="whitespace-pre-wrap break-words">{m.icerik}</p>
                        <p className={cx('mt-1 text-right text-[11px]', ben ? 'text-white/80' : 'text-soluk')}>{kisaTarih(m.olusturma_tarihi)} {saat(m.olusturma_tarihi)}</p>
                      </div>
                    </div>
                  );
                })}
              <div ref={alt} />
            </div>
            <form onSubmit={gonder} className="border-t border-kenar p-3">
              {filtreHata && <UyariKutusu ton="hata" className="mb-2">{filtreHata}</UyariKutusu>}
              <div className="flex gap-2">
                <label htmlFor="mesaj-girdi" className="sr-only">Mesajınız</label>
                <input id="mesaj-girdi" value={metin} onChange={(e) => { setMetin(e.target.value); setFiltreHata(null); }} maxLength={1000} autoComplete="off"
                  className="h-11 flex-1 rounded-xl border border-kenar bg-white px-4 text-sm focus:border-birincil focus:outline-none focus:ring-2 focus:ring-birincil/30" placeholder="Mesajınızı yazın…" />
                <Buton type="submit" ikon={Send} yukleniyor={gonderiliyor} disabled={!metin.trim()}>Gönder</Buton>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-soluk"><ShieldCheck className="h-3.5 w-3.5" aria-hidden />Güvenliğiniz için telefon, adres, e-posta ve sosyal medya bilgisi içeren mesajlar otomatik engellenir ve kayıt altına alınır.</p>
            </form>
          </>)}
        </section>
      </Kart>
    </div>
  );
}
