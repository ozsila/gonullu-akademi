import { BookPlus, BookOpen, Clock, PackageCheck, Truck, ArrowRight, ShieldCheck } from 'lucide-react';
import { Buton, Kart, IstatistikKarti, HataKutusu, Iskelet, Rozet, BosDurum, UyariKutusu } from '../../components/ui';
import { useVeri } from '../../lib/useVeri';
import { useKimlik } from '../../context/Kimlik';
import { ILAN_DURUMU, TESLIMAT, tarih } from '../../lib/bicim';
import type { BenimKitaplar } from '../../lib/bagisci';

export default function BagisciPanel() {
  const { kullanici } = useKimlik();
  const { veri, yukleniyor, hata, yenile } = useVeri<BenimKitaplar>('/kitaplar/benim');
  const k = veri?.kitaplar || [];
  const say = (d: string) => k.filter((x) => x.ilan_durumu === d).length;
  const aktifTalep = (veri?.talepler || []).filter((t) => ['talep_alindi', 'adres_onaylandi', 'yolda'].includes(t.teslimat_durumu));
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold tracking-tight text-lacivert sm:text-3xl">Hoş Geldiniz, {kullanici?.ad}!</h1><p className="text-soluk">Paylaştığınız her kitap bir öğrencinin hazırlığına güç katıyor.</p></div>
        <Buton to="/bagisci/ilanlarim?yeni=1" ikon={BookPlus}>Yeni kitap ilanı</Buton>
      </div>
      {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((i) => <Iskelet key={i} className="h-[104px]" />)}</div> : (
        <section aria-label="Özet bilgiler" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <IstatistikKarti ikon={BookOpen} etiket="Toplam ilan" deger={k.length} alt={`${say('yayinda')} tanesi yayında`} />
          <IstatistikKarti ikon={Clock} etiket="Onay bekleyen" deger={say('onay_bekliyor')} alt="Kurum incelemesinde" ton="sari" />
          <IstatistikKarti ikon={Truck} etiket="Aktif talep" deger={aktifTalep.length} alt="Teslimat sürecinde" ton="lacivert" />
          <IstatistikKarti ikon={PackageCheck} etiket="Teslim edilen" deger={say('teslim_edildi')} alt="Öğrenciye ulaşan kitap" ton="yesil" />
        </section>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Kart className="p-6">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-lacivert">Son ilanlarım</h2><Buton to="/bagisci/ilanlarim" varyant="hayalet" boyut="sm">Tümü<ArrowRight className="h-4 w-4" aria-hidden /></Buton></div>
          {!k.length && !yukleniyor ? <BosDurum ikon={BookPlus} baslik="Henüz ilanınız yok" aciklama="Kapak ve iç sayfa fotoğraflarıyla ilk kitabınızı paylaşın." eylem={<Buton to="/bagisci/ilanlarim?yeni=1" ikon={BookPlus}>İlan oluştur</Buton>} /> : (
            <ul className="divide-y divide-kenar">
              {k.slice(0, 5).map((x) => (
                <li key={x.kitap_id} className="flex items-center gap-3 py-3">
                  <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-acikmavi">{x.kapak && <img src={x.kapak} alt="" className="h-full w-full object-cover" />}</div>
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold">{x.kitap_adi}</p><p className="text-xs text-soluk">{x.sinif_sinav_turu} · {x.ders_adi} · {tarih(x.olusturma_tarihi)}</p></div>
                  <Rozet ton={ILAN_DURUMU[x.ilan_durumu]?.ton}>{ILAN_DURUMU[x.ilan_durumu]?.etiket}</Rozet>
                </li>
              ))}
            </ul>
          )}
        </Kart>
        <Kart className="p-6">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-lacivert">Teslimat süreci</h2><Buton to="/bagisci/talepler" varyant="hayalet" boyut="sm">Tümü<ArrowRight className="h-4 w-4" aria-hidden /></Buton></div>
          {!aktifTalep.length ? <p className="text-sm text-soluk">Teslimat sürecinde talep yok.</p> : (
            <ul className="divide-y divide-kenar">
              {aktifTalep.slice(0, 5).map((t) => (
                <li key={t.talep_id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0"><p className="truncate font-semibold">{k.find((x) => x.kitap_id === t.kitap_id)?.kitap_adi}</p><p className="text-xs text-soluk">{t.kurum_adi} · {tarih(t.talep_tarihi)}</p></div>
                  <Rozet ton={TESLIMAT[t.teslimat_durumu]?.ton}>{TESLIMAT[t.teslimat_durumu]?.etiket}</Rozet>
                </li>
              ))}
            </ul>
          )}
          <UyariKutusu className="mt-5" ton="bilgi"><span className="inline-flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Öğrencilerin kimlik ve iletişim bilgileri gizlidir. Kitaplar, kurum yöneticisinin onayladığı sevgi evi teslim noktasına gönderilir.</span></UyariKutusu>
        </Kart>
      </div>
    </div>
  );
}
