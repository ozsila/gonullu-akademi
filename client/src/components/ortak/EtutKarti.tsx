import { CalendarDays, Clock, Video, Timer } from 'lucide-react';
import { Avatar, Buton, Kart, Rozet } from '../ui';
import { saat, OTURUM_DURUMU } from '../../lib/bicim';

const kisaGun = (t: string) => new Date(t).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', weekday: 'short' });
import type { Oturum } from '../../lib/tipler';

export function EtutKarti({ o, eylemler }: { o: Oturum; eylemler?: React.ReactNode }) {
  const durum = OTURUM_DURUMU[o.oturum_durumu];
  return (
    <Kart as="article" className="flex flex-col gap-4 p-5" aria-label={`${o.brans_adi} etüdü, ${o.karsi_taraf.gorunen_ad}`}>
      <div className="flex items-start gap-3">
        <Avatar harfler={o.karsi_taraf.bas_harfler} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-lacivert">{o.karsi_taraf.gorunen_ad}</p>
          <p className="text-sm text-soluk">{o.brans_adi}{o.ogrenci_bilgi ? ` · ${o.ogrenci_bilgi.sinav_turu} · ${o.ogrenci_bilgi.sinif}` : ''}</p>
        </div>
        <Rozet ton={durum.ton}>{durum.etiket}</Rozet>
      </div>
      <dl className="grid grid-cols-3 gap-2 rounded-xl bg-zemin p-3 text-sm">
        <div><dt className="flex items-center gap-1 text-xs text-soluk"><CalendarDays className="h-3.5 w-3.5" aria-hidden />Tarih</dt><dd className="font-semibold text-metin">{kisaGun(o.planlanan_baslangic)}</dd></div>
        <div><dt className="flex items-center gap-1 text-xs text-soluk"><Clock className="h-3.5 w-3.5" aria-hidden />Saat</dt><dd className="font-semibold text-metin">{saat(o.planlanan_baslangic)}–{saat(o.planlanan_bitis)}</dd></div>
        <div><dt className="flex items-center gap-1 text-xs text-soluk"><Timer className="h-3.5 w-3.5" aria-hidden />Süre</dt><dd className="font-semibold text-metin">{o.sure_dakika} dakika</dd></div>
      </dl>
      {o.iptal_nedeni && <p className="text-xs text-hata-metin">İptal nedeni: {o.iptal_nedeni}</p>}
      <div className="flex flex-wrap gap-2">
        {o.katilabilir ? (
          <Buton to={`/etut/${o.oturum_id}`} ikon={Video} varyant="basari">Derse Katıl</Buton>
        ) : ['onaylandi', 'beklemede'].includes(o.oturum_durumu) ? (
          <Buton ikon={Video} disabled title="Derse planlanan saatten 15 dakika önce katılabilirsiniz">Derse Katıl</Buton>
        ) : null}
        {eylemler}
      </div>
      {['onaylandi'].includes(o.oturum_durumu) && !o.katilabilir && <p className="-mt-2 text-xs text-soluk">“Derse Katıl” butonu ders saatinden 15 dakika önce etkinleşir.</p>}
    </Kart>
  );
}
