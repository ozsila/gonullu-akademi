import { useState } from 'react';
import { Clock, CalendarClock, CheckCircle2, BookOpen, Sparkles, ArrowRight, CalendarDays, Target, Zap } from 'lucide-react';
import { Buton, Kart, IstatistikKarti, CubukGrafik, BosDurum, HataKutusu, Iskelet, IlerlemeCubugu, UyariKutusu } from '../../components/ui';
import { EtutKarti } from '../../components/ortak/EtutKarti';
import { HizliEslesModal } from '../../components/ortak/HizliEslesModal';
import { HizliRandevuModal } from '../../components/ortak/HizliRandevuModal';
import { useVeri } from '../../lib/useVeri';
import { useKimlik } from '../../context/Kimlik';
import { ayAdi, sureMetni } from '../../lib/bicim';
import type { Oturum } from '../../lib/tipler';

interface Ozet { toplam_dakika: number; tamamlanan: number; yaklasan: number; onay_bekleyen: number; bekleyen_kitap: number; aylik: { ay: string; dakika: number }[]; aylik_hedef_dakika: number }

export default function OgrenciPanel() {
  const { kullanici } = useKimlik();
  const ozet = useVeri<Ozet>('/oturumlar/ozet');
  const oturumlar = useVeri<{ oturumlar: Oturum[] }>('/oturumlar');
  const [hizli, setHizli] = useState(false);
  const [hizliRandevu, setHizliRandevu] = useState(false);
  const yaklasan = (oturumlar.veri?.oturumlar || [])
    .filter((o) => ['beklemede', 'onaylandi', 'devam_ediyor'].includes(o.oturum_durumu) && new Date(o.planlanan_bitis).getTime() > Date.now())
    .sort((a, b) => +new Date(a.planlanan_baslangic) - +new Date(b.planlanan_baslangic));
  const buAy = ozet.veri?.aylik.at(-1)?.dakika ?? 0;
  const yenile = () => { ozet.yenile(); oturumlar.yenile(); };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-lacivert sm:text-3xl">Hoş Geldin, {kullanici?.ad}!</h1>
        <p className="text-soluk">Bugün öğrenmek ve gelişmek için güzel bir gün.</p>
      </div>

      <section aria-label="Özet bilgiler" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ozet.yukleniyor ? Array.from({ length: 4 }).map((_, i) => <Iskelet key={i} className="h-[104px]" />) : ozet.hata ? <div className="sm:col-span-2 xl:col-span-4"><HataKutusu mesaj={ozet.hata} tekrar={ozet.yenile} /></div> : ozet.veri && (<>
          <IstatistikKarti ikon={Clock} etiket="Tamamlanan etüt saati" deger={sureMetni(ozet.veri.toplam_dakika)} alt="Toplam birebir çalışma" />
          <IstatistikKarti ikon={CalendarClock} etiket="Yaklaşan ders" deger={ozet.veri.yaklasan} alt={ozet.veri.onay_bekleyen ? `${ozet.veri.onay_bekleyen} tanesi onay bekliyor` : 'Planlanan etütler'} ton="lacivert" />
          <IstatistikKarti ikon={CheckCircle2} etiket="Tamamlanan etüt" deger={ozet.veri.tamamlanan} alt="60 dakikalık oturum" ton="yesil" />
          <IstatistikKarti ikon={BookOpen} etiket="Bekleyen kitap talebi" deger={ozet.veri.bekleyen_kitap} alt="Teslimat sürecinde" ton="sari" />
        </>)}
      </section>

      <section aria-labelledby="hizli-baslik" className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-lacivert to-birincil p-6 text-white shadow-kart sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10" aria-hidden />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15"><Sparkles className="h-7 w-7" aria-hidden /></div>
            <div>
              <h2 id="hizli-baslik" className="text-xl font-bold">Hızlı Eşleş</h2>
              <p className="mt-1 max-w-xl text-white/85">{kullanici?.profil?.sinav_turu} sınav türüne ve ihtiyaç duyduğun derse göre müsait gönüllü eğitmenler arasından sana en uygun olanı bulalım.</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Buton varyant="beyaz" boyut="lg" ikon={Zap} onClick={() => setHizliRandevu(true)}>Hızlı Randevu</Buton>
            <Buton varyant="ikincil" boyut="lg" ikon={Sparkles} onClick={() => setHizli(true)}>Hızlı Eşleş</Buton>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <section aria-labelledby="yaklasan-baslik">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="yaklasan-baslik" className="text-lg font-bold text-lacivert">Yaklaşan dersler</h2>
            <Buton to="/ogrenci/etut-programim" varyant="hayalet" boyut="sm">Tümünü gör<ArrowRight className="h-4 w-4" aria-hidden /></Buton>
          </div>
          {oturumlar.yukleniyor ? <div className="grid gap-4 md:grid-cols-2"><Iskelet className="h-56" /><Iskelet className="h-56" /></div>
            : oturumlar.hata ? <HataKutusu mesaj={oturumlar.hata} tekrar={oturumlar.yenile} />
            : yaklasan.length === 0 ? <Kart><BosDurum ikon={CalendarDays} baslik="Planlanmış dersin yok" aciklama="Hızlı Eşleş ile birkaç saniyede uygun bir gönüllü eğitmen bulabilirsin." eylem={<Buton ikon={Sparkles} onClick={() => setHizli(true)}>Hızlı Eşleş</Buton>} /></Kart>
            : <div className="grid gap-4 md:grid-cols-2">{yaklasan.slice(0, 4).map((o) => <EtutKarti key={o.oturum_id} o={o} />)}</div>}
        </section>

        <section aria-labelledby="aylik-baslik">
          <Kart className="h-full p-6">
            <div className="mb-1 flex items-center justify-between gap-3">
              <h2 id="aylik-baslik" className="text-lg font-bold text-lacivert">Aylık çalışma süresi</h2>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-soluk"><Target className="h-4 w-4 text-uyari" aria-hidden />Hedef: ayda 8 saat</span>
            </div>
            <p className="mb-5 text-sm text-soluk">Son 6 ayda tamamladığın birebir etüt saatleri</p>
            {ozet.veri ? (<>
              <CubukGrafik baslik="Aylık etüt saatleri" birim=" sa" hedef={8} veriler={ozet.veri.aylik.map((a) => ({ etiket: ayAdi(a.ay), deger: Math.round((a.dakika / 60) * 10) / 10 }))} />
              <div className="mt-6"><IlerlemeCubugu etiket={`Bu ay: ${sureMetni(buAy)} / 8 sa`} deger={buAy} hedef={480} /></div>
              {buAy >= 480 ? <UyariKutusu ton="basari" className="mt-4">Tebrikler! Bu ayki 8 saatlik etüt hedefine ulaştın.</UyariKutusu> : <p className="mt-3 text-xs text-soluk">Hedefe ulaşmak için bu ay {sureMetni(480 - buAy)} daha etüt planlayabilirsin.</p>}
            </>) : <Iskelet className="h-64" />}
          </Kart>
        </section>
      </div>
      {hizli && <HizliEslesModal kapat={() => setHizli(false)} tamamlandi={yenile} />}
      {hizliRandevu && <HizliRandevuModal kapat={() => setHizliRandevu(false)} tamamlandi={yenile} />}
    </div>
  );
}
