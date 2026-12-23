import { useMemo, useState } from 'react';
import { CalendarCheck, Clock, CheckCircle2 } from 'lucide-react';
import { Modal, Buton, Avatar, Yukleniyor, HataKutusu, UyariKutusu, BosDurum, cx } from '../ui';
import { useVeri } from '../../lib/useVeri';
import { api, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { gunAnahtari, gunAyGun, saat } from '../../lib/bicim';
import type { Dilim } from '../../lib/tipler';

interface Yanit { egitmen: { egitmen_id: number; gorunen_ad: string; bas_harfler: string; uzmanlik_alani: string; branslar: string[] }; dilimler: Dilim[] }

/** Rezervasyon akışı: 1) ders branşı → 2) gün → 3) saat → 4) onay */
export function RandevuModal({ egitmenId, varsayilanBrans, kapat, tamamlandi }: { egitmenId: number; varsayilanBrans?: string; kapat: () => void; tamamlandi: () => void }) {
  const { veri, yukleniyor, hata, yenile } = useVeri<Yanit>(`/egitmenler/${egitmenId}/dilimler`);
  const toast = useToast();
  const [brans, setBrans] = useState<string>(varsayilanBrans || '');
  const [gun, setGun] = useState('');
  const [dilim, setDilim] = useState<Dilim | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [islemHata, setIslemHata] = useState<string | null>(null);

  const branslar = useMemo(() => [...new Set((veri?.dilimler || []).map((d) => d.brans_adi))].sort(), [veri]);
  const aktifBrans = brans && branslar.includes(brans) ? brans : branslar.length === 1 ? branslar[0] : brans;
  const gunler = useMemo(() => {
    const m = new Map<string, Dilim[]>();
    for (const d of veri?.dilimler || []) if (d.brans_adi === aktifBrans) m.set(gunAnahtari(d.baslangic_zamani), [...(m.get(gunAnahtari(d.baslangic_zamani)) || []), d]);
    return m;
  }, [veri, aktifBrans]);
  const aktifGun = gun && gunler.has(gun) ? gun : '';

  const onayla = async () => {
    if (!dilim) return;
    setGonderiliyor(true); setIslemHata(null);
    try {
      const r = await api('/oturumlar', { method: 'POST', govde: { takvim_id: dilim.takvim_id } });
      toast.basari(r.mesaj); tamamlandi(); kapat();
    } catch (e) { setIslemHata(hataMesaji(e)); setDilim(null); yenile(); } finally { setGonderiliyor(false); }
  };

  const Adim = ({ no, baslik, aktif }: { no: number; baslik: string; aktif: boolean }) => (
    <h3 className={cx('mb-3 flex items-center gap-2 text-sm font-bold', aktif ? 'text-lacivert' : 'text-soluk')}><span className={cx('flex h-6 w-6 items-center justify-center rounded-full text-xs', aktif ? 'bg-birincil text-white' : 'bg-zemin')}>{no}</span>{baslik}</h3>
  );

  return (
    <Modal acik kapat={kapat} baslik="Randevu Oluştur" aciklama="60 dakikalık birebir çevrim içi etüt" genislik="max-w-2xl" gri
      altBilgi={<><Buton varyant="cerceve" onClick={kapat}>Vazgeç</Buton><Buton ikon={CalendarCheck} disabled={!dilim} yukleniyor={gonderiliyor} onClick={onayla}>Randevuyu Onayla</Buton></>}>
      {yukleniyor ? <Yukleniyor /> : hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : veri && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 rounded-xl bg-acikmavi p-3"><Avatar harfler={veri.egitmen.bas_harfler} /><div><p className="font-bold text-lacivert">{veri.egitmen.gorunen_ad}</p><p className="text-sm text-soluk">{veri.egitmen.uzmanlik_alani}</p></div></div>
          {islemHata && <UyariKutusu ton="hata">{islemHata}</UyariKutusu>}
          {!veri.dilimler.length ? <BosDurum ikon={Clock} baslik="Müsait saat yok" aciklama="Bu eğitmenin önümüzdeki 4 hafta içinde boş zaman dilimi bulunmuyor." /> : (<>
            <section>
              <Adim no={1} baslik="Ders branşını seçin" aktif />
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Ders branşı">
                {branslar.map((b) => <button key={b} role="radio" aria-checked={aktifBrans === b} onClick={() => { setBrans(b); setGun(''); setDilim(null); }} className={cx('rounded-full border px-4 py-2 text-sm font-semibold', aktifBrans === b ? 'border-[#E5C96B] bg-[#F6E3A1] text-lacivert-koyu' : 'border-kenar hover:border-birincil')}>{b}</button>)}
              </div>
            </section>
            <section>
              <Adim no={2} baslik="Uygun günü seçin" aktif={Boolean(aktifBrans)} />
              {aktifBrans ? (
                <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="Gün">
                  {[...gunler.entries()].map(([k, l]) => (
                    <button key={k} role="radio" aria-checked={aktifGun === k} onClick={() => { setGun(k); setDilim(null); }} className={cx('min-w-[104px] shrink-0 rounded-xl border px-3 py-2.5 text-left', aktifGun === k ? 'border-birincil bg-acikmavi ring-2 ring-birincil' : 'border-kenar hover:border-birincil')}>
                      <span className="block text-sm font-bold text-lacivert">{gunAyGun(l[0].baslangic_zamani).split(' ').slice(0, 2).join(' ')}</span>
                      <span className="block text-xs text-soluk">{gunAyGun(l[0].baslangic_zamani).split(' ').slice(2).join(' ')} · {l.length} saat</span>
                    </button>
                  ))}
                </div>
              ) : <p className="text-sm text-soluk">Önce branş seçin.</p>}
            </section>
            <section>
              <Adim no={3} baslik="Müsait saat dilimini seçin" aktif={Boolean(aktifGun)} />
              {aktifGun ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Saat dilimi">
                  {gunler.get(aktifGun)!.map((d) => (
                    <button key={d.takvim_id} role="radio" aria-checked={dilim?.takvim_id === d.takvim_id} onClick={() => setDilim(d)} className={cx('rounded-xl border px-2 py-2.5 text-sm font-semibold', dilim?.takvim_id === d.takvim_id ? 'border-[#E5C96B] bg-[#F6E3A1] text-lacivert-koyu' : 'border-kenar hover:border-birincil')}>{saat(d.baslangic_zamani)}</button>
                  ))}
                </div>
              ) : <p className="text-sm text-soluk">Önce gün seçin.</p>}
            </section>
            {dilim && (
              <section className="rounded-xl border border-basari/30 bg-basari-zemin p-4" aria-live="polite">
                <Adim no={4} baslik="Randevuyu onaylayın" aktif />
                <p className="flex items-start gap-2 text-sm text-metin"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-basari-metin" aria-hidden /><span><strong>{dilim.brans_adi}</strong> · {gunAyGun(dilim.baslangic_zamani)} · {saat(dilim.baslangic_zamani)}–{saat(new Date(dilim.baslangic_zamani).getTime() + 3600_000)} (60 dakika). Onayladığınızda eğitmene bildirim gönderilir.</span></p>
              </section>
            )}
          </>)}
        </div>
      )}
    </Modal>
  );
}
