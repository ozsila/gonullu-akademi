import { Video, Wifi, Mic, Camera, MonitorSmartphone, CalendarDays } from 'lucide-react';
import { Kart, SayfaBasligi, BosDurum, HataKutusu, Iskelet, UyariKutusu, Buton } from '../../components/ui';
import { EtutKarti } from '../../components/ortak/EtutKarti';
import { useVeri } from '../../lib/useVeri';
import { useKimlik } from '../../context/Kimlik';
import type { Oturum } from '../../lib/tipler';

export default function CanliEtutListe() {
  const { kullanici } = useKimlik();
  const { veri, yukleniyor, hata, yenile } = useVeri<{ oturumlar: Oturum[] }>('/oturumlar');
  const bugun = (veri?.oturumlar || [])
    .filter((o) => ['onaylandi', 'devam_ediyor'].includes(o.oturum_durumu) && +new Date(o.planlanan_bitis) > Date.now() - 30 * 60_000 && +new Date(o.planlanan_baslangic) < Date.now() + 24 * 3_600_000)
    .sort((a, b) => +new Date(a.planlanan_baslangic) - +new Date(b.planlanan_baslangic));
  return (
    <div>
      <SayfaBasligi baslik="Canlı Etüt" aciklama="Önümüzdeki 24 saat içindeki onaylı etütlerine buradan katılabilirsin. Oda, ders saatinden 15 dakika önce açılır." />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <section aria-label="Katılabileceğin etütler">
          {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? <Iskelet className="h-56" /> : !bugun.length ? (
            <Kart><BosDurum ikon={Video} baslik="Şu an katılabileceğin bir etüt yok" aciklama="Onaylanmış etütlerin ders saatine 24 saatten az kaldığında burada listelenir."
              eylem={<Buton to={kullanici?.rol === 'egitmen' ? '/egitmen/randevular' : '/ogrenci/etut-programim'} ikon={CalendarDays} varyant="cerceve">Tüm etütleri gör</Buton>} /></Kart>
          ) : <ul className="grid gap-4 md:grid-cols-2">{bugun.map((o) => <li key={o.oturum_id}><EtutKarti o={o} /></li>)}</ul>}
        </section>
        <aside>
          <Kart className="p-5">
            <h2 className="mb-3 font-bold text-lacivert">Derse girmeden önce</h2>
            <ul className="space-y-3 text-sm text-metin">
              <li className="flex gap-3"><Camera className="mt-0.5 h-5 w-5 shrink-0 text-birincil" aria-hidden />Tarayıcı kamera ve mikrofon izni isteyecek. İzin vermezsen yalnızca sohbet ve beyaz tahta ile devam edebilirsin.</li>
              <li className="flex gap-3"><Mic className="mt-0.5 h-5 w-5 shrink-0 text-birincil" aria-hidden />Sessiz bir ortam ve kulaklık ses kalitesini artırır.</li>
              <li className="flex gap-3"><Wifi className="mt-0.5 h-5 w-5 shrink-0 text-birincil" aria-hidden />Bağlantın zayıfsa odada “Düşük bant” moduna geçerek yalnızca sesle devam edebilirsin.</li>
              <li className="flex gap-3"><MonitorSmartphone className="mt-0.5 h-5 w-5 shrink-0 text-birincil" aria-hidden />Güncel Chrome, Edge, Firefox veya Safari önerilir.</li>
            </ul>
            <UyariKutusu className="mt-4" ton="bilgi">Etütler 60 dakikadır; süre dolduğunda oda otomatik kapanır. Görüntü ve ses kaydı alınmaz; yalnızca sohbet mesajları ve tahta çizimleri güvenlik amacıyla saklanır.</UyariKutusu>
          </Kart>
        </aside>
      </div>
    </div>
  );
}
