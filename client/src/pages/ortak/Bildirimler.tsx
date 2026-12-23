import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, CalendarCheck, CalendarX, BookOpen, ShieldAlert, Star, Info, UserCheck } from 'lucide-react';
import { Buton, Kart, SayfaBasligi, Sekmeler, BosDurum, HataKutusu, Iskelet, cx } from '../../components/ui';
import { useVeri } from '../../lib/useVeri';
import { api, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { useKimlik } from '../../context/Kimlik';
import { goreceli, tarihSaat } from '../../lib/bicim';
import type { Bildirim } from '../../lib/tipler';

const IKON: Record<string, typeof Bell> = { randevu_iptal: CalendarX, randevu_onaylandi: CalendarCheck, randevu_olusturuldu: CalendarCheck, hizli_randevu_talebi: CalendarCheck, hizli_randevu_kabul: CalendarCheck, hizli_randevu_iptal: CalendarX, hizli_randevu_suresi_doldu: CalendarX, etut_hatirlatma: CalendarCheck, etut_tamamlandi: CalendarCheck, kitap_ilani: BookOpen, kitap_talebi: BookOpen, kitap_teslimat: BookOpen, guvenlik: ShieldAlert, geri_bildirim: Star, hesap_onay: UserCheck, basvuru_durumu: UserCheck, yeni_basvuru: UserCheck };

export default function Bildirimler() {
  const toast = useToast();
  const { okunmamisYenile } = useKimlik();
  const [filtre, setFiltre] = useState<'tumu' | 'okunmamis' | 'okunmus'>('tumu');
  const { veri, yukleniyor, hata, yenile, setVeri } = useVeri<{ bildirimler: Bildirim[]; okunmamis: number }>(`/bildirimler${filtre === 'tumu' ? '' : `?filtre=${filtre}`}`);
  const [isleniyor, setIsleniyor] = useState(false);

  const oku = async (b: Bildirim) => {
    if (b.okundu) return;
    setVeri((v) => v && { okunmamis: Math.max(0, v.okunmamis - 1), bildirimler: v.bildirimler.map((x) => (x.bildirim_id === b.bildirim_id ? { ...x, okundu: true } : x)) });
    await api(`/bildirimler/${b.bildirim_id}/okundu`, { method: 'POST' }).catch(() => {});
    okunmamisYenile();
  };
  const tumunuOku = async () => {
    setIsleniyor(true);
    try { toast.basari((await api<{ mesaj: string }>('/bildirimler/tumunu-oku', { method: 'POST' })).mesaj); yenile(); okunmamisYenile(); }
    catch (e) { toast.hata(hataMesaji(e)); } finally { setIsleniyor(false); }
  };

  return (
    <div>
      <SayfaBasligi baslik="Bildirimler" aciklama="Randevu, etüt, kitap talebi ve hesap güvenliğiyle ilgili gerçek zamanlı bildirimleriniz."
        eylem={<Buton varyant="cerceve" ikon={CheckCheck} onClick={tumunuOku} yukleniyor={isleniyor} disabled={!veri?.okunmamis}>Tümünü okundu işaretle</Buton>} />
      <Sekmeler etiket="Bildirim filtresi" aktif={filtre} degistir={setFiltre} sekmeler={[{ id: 'tumu', etiket: 'Tümü' }, { id: 'okunmamis', etiket: 'Okunmamış', sayi: veri?.okunmamis }, { id: 'okunmus', etiket: 'Okunmuş' }]} />
      <div className="mt-5">
        {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? <div className="space-y-2">{[1, 2, 3, 4].map((i) => <Iskelet key={i} className="h-20" />)}</div>
          : !veri?.bildirimler.length ? <Kart><BosDurum ikon={Bell} baslik={filtre === 'okunmamis' ? 'Okunmamış bildiriminiz yok' : 'Bildirim yok'} aciklama="Yeni bir gelişme olduğunda burada ve üst menüdeki zil simgesinde göreceksiniz." /></Kart>
          : <Kart as="ul" className="divide-y divide-kenar overflow-hidden">
            {veri.bildirimler.map((b) => {
              const Ikon = IKON[b.tur] || Info;
              const ic = (<>
                <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', b.okundu ? 'bg-zemin text-soluk' : 'bg-acikmavi text-birincil')}><Ikon className="h-5 w-5" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2"><span className={cx('text-sm', b.okundu ? 'font-medium text-metin' : 'font-bold text-lacivert')}>{b.baslik}</span>{!b.okundu && <span className="h-2 w-2 rounded-full bg-birincil" aria-label="Okunmamış" />}</span>
                  {b.icerik && <span className="mt-0.5 block text-sm text-soluk">{b.icerik}</span>}
                  <time dateTime={b.olusturma_tarihi} title={tarihSaat(b.olusturma_tarihi)} className="mt-1 block text-xs text-soluk">{goreceli(b.olusturma_tarihi)}</time>
                </span>
              </>);
              const sinif = cx('flex w-full gap-3 px-5 py-4 text-left transition-colors hover:bg-zemin focus-visible:bg-acikmavi focus-visible:outline-none', !b.okundu && 'bg-acikmavi/40');
              return <li key={b.bildirim_id}>{b.baglanti ? <Link to={b.baglanti} className={sinif} onClick={() => oku(b)}>{ic}</Link> : <button type="button" className={sinif} onClick={() => oku(b)}>{ic}</button>}</li>;
            })}
          </Kart>}
      </div>
    </div>
  );
}
