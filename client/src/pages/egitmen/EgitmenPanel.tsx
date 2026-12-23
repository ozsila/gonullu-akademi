import { useEffect } from 'react';
import { CalendarClock, CheckCircle2, Clock, Star, CalendarPlus, ArrowRight, Inbox, Zap } from 'lucide-react';
import { Buton, Kart, IstatistikKarti, CubukGrafik, BosDurum, HataKutusu, Iskelet, Rozet } from '../../components/ui';
import { EtutKarti } from '../../components/ortak/EtutKarti';
import { useVeri } from '../../lib/useVeri';
import { useKimlik } from '../../context/Kimlik';
import { soketAl } from '../../lib/soket';
import { ayAdi, sureMetni, tarihSaat } from '../../lib/bicim';
import type { AcikHizliTalep, Bildirim, Oturum } from '../../lib/tipler';

interface Ozet { toplam_dakika: number; tamamlanan: number; yaklasan: number; onay_bekleyen: number; aylik: { ay: string; dakika: number }[] }

export default function EgitmenPanel() {
  const { kullanici } = useKimlik();
  const ozet = useVeri<Ozet>('/oturumlar/ozet');
  const oturumlar = useVeri<{ oturumlar: Oturum[] }>('/oturumlar');
  const gb = useVeri<{ ortalama_puan: number | null; hedef: number; geri_bildirimler: { degerlendirme_id: number }[] }>('/oturumlar/geri-bildirim/hakkimda');
  const acikTalepler = useVeri<{ talepler: AcikHizliTalep[] }>('/hizli-randevular/acik');
  useEffect(() => {
    const s = soketAl();
    const kapandi = () => acikTalepler.yenile();
    const yeniBildirim = (b: Bildirim) => { if (b.tur === 'hizli_randevu_talebi') acikTalepler.yenile(); };
    s.on('hizli-randevu:kapandi', kapandi);
    s.on('bildirim:yeni', yeniBildirim);
    return () => { s.off('hizli-randevu:kapandi', kapandi); s.off('bildirim:yeni', yeniBildirim); };
  }, [acikTalepler.yenile]); // eslint-disable-line react-hooks/exhaustive-deps
  const l = oturumlar.veri?.oturumlar || [];
  const bekleyen = l.filter((o) => o.oturum_durumu === 'beklemede' && +new Date(o.planlanan_baslangic) > Date.now()).sort((a, b) => +new Date(a.planlanan_baslangic) - +new Date(b.planlanan_baslangic));
  const yaklasan = l.filter((o) => ['onaylandi', 'devam_ediyor'].includes(o.oturum_durumu) && +new Date(o.planlanan_bitis) > Date.now()).sort((a, b) => +new Date(a.planlanan_baslangic) - +new Date(b.planlanan_baslangic));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-lacivert sm:text-3xl">Hoş Geldiniz, {kullanici?.ad}!</h1>
        <p className="text-soluk">Gönüllü emeğiniz bir öğrencinin hayaline dokunuyor. Teşekkür ederiz.</p>
      </div>
      <section aria-label="Özet bilgiler" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ozet.yukleniyor ? [1, 2, 3, 4].map((i) => <Iskelet key={i} className="h-[104px]" />) : ozet.hata ? <div className="sm:col-span-2 xl:col-span-4"><HataKutusu mesaj={ozet.hata} tekrar={ozet.yenile} /></div> : ozet.veri && (<>
          <IstatistikKarti ikon={Inbox} etiket="Onay bekleyen talep" deger={ozet.veri.onay_bekleyen} alt="Öğrenci randevu talepleri" ton="sari" />
          <IstatistikKarti ikon={CalendarClock} etiket="Yaklaşan etüt" deger={ozet.veri.yaklasan} alt="Planlanan oturumlar" ton="lacivert" />
          <IstatistikKarti ikon={Clock} etiket="Gönüllü ders saati" deger={sureMetni(ozet.veri.toplam_dakika)} alt={`${ozet.veri.tamamlanan} tamamlanan etüt`} ton="yesil" />
          <IstatistikKarti ikon={Star} etiket="Ortalama puan" deger={gb.veri?.ortalama_puan ? `${gb.veri.ortalama_puan.toFixed(2)} / 5` : '—'} alt={gb.veri?.geri_bildirimler.length ? `${gb.veri.geri_bildirimler.length} değerlendirme · hedef ≥ 4,5` : 'Henüz değerlendirme yok'} />
        </>)}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          <section aria-labelledby="bekleyen-baslik">
            <div className="mb-3 flex items-center justify-between"><h2 id="bekleyen-baslik" className="text-lg font-bold text-lacivert">Onay bekleyen randevular</h2><Buton to="/egitmen/randevular" varyant="hayalet" boyut="sm">Tümü<ArrowRight className="h-4 w-4" aria-hidden /></Buton></div>
            {oturumlar.yukleniyor ? <Iskelet className="h-24" /> : !bekleyen.length ? <Kart className="p-5 text-sm text-soluk">Onay bekleyen randevu talebi yok.</Kart> : (
              <Kart as="ul" className="divide-y divide-kenar">
                {bekleyen.slice(0, 5).map((o) => (
                  <li key={o.oturum_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                    <div><p className="font-semibold text-metin">{o.karsi_taraf.gorunen_ad} <span className="font-normal text-soluk">· {o.brans_adi}{o.ogrenci_bilgi ? ` · ${o.ogrenci_bilgi.sinav_turu}` : ''}</span></p><p className="text-sm text-soluk">{tarihSaat(o.planlanan_baslangic)}</p></div>
                    <Buton to="/egitmen/randevular" boyut="sm" varyant="ikincil">İncele</Buton>
                  </li>
                ))}
              </Kart>)}
          </section>
          {(acikTalepler.veri?.talepler.length || 0) > 0 && (
            <section aria-labelledby="hizli-talep-baslik">
              <div className="mb-3 flex items-center justify-between">
                <h2 id="hizli-talep-baslik" className="flex items-center gap-2 text-lg font-bold text-lacivert">
                  <Zap className="h-5 w-5 text-birincil" aria-hidden />Açık hızlı randevu talepleri
                </h2>
                <Buton to="/egitmen/randevular" varyant="hayalet" boyut="sm">Tümü<ArrowRight className="h-4 w-4" aria-hidden /></Buton>
              </div>
              <Kart as="ul" className="divide-y divide-kenar">
                {acikTalepler.veri!.talepler.slice(0, 4).map((t) => (
                  <li key={t.talep_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                    <div>
                      <p className="font-semibold text-metin">{t.ogrenci.gorunen_ad} <span className="font-normal text-soluk">· {t.brans_adi} · {t.sinav_turu}</span></p>
                      <p className="text-sm text-soluk">{tarihSaat(t.baslangic_zamani)} · 60 dk</p>
                    </div>
                    <Buton to="/egitmen/randevular" boyut="sm" varyant="birincil">İncele</Buton>
                  </li>
                ))}
              </Kart>
            </section>
          )}
          <section aria-labelledby="yaklasan-baslik">
            <h2 id="yaklasan-baslik" className="mb-3 text-lg font-bold text-lacivert">Yaklaşan etütler</h2>
            {oturumlar.hata ? <HataKutusu mesaj={oturumlar.hata} tekrar={oturumlar.yenile} /> : oturumlar.yukleniyor ? <Iskelet className="h-56" /> : !yaklasan.length ? (
              <Kart><BosDurum ikon={CalendarPlus} baslik="Yaklaşan etüdünüz yok" aciklama="Haftalık müsaitlik ekleyerek öğrencilerin size randevu alabilmesini sağlayın." eylem={<Buton to="/egitmen/musaitlik" ikon={CalendarPlus}>Müsaitlik ekle</Buton>} /></Kart>
            ) : <div className="grid gap-4 md:grid-cols-2">{yaklasan.slice(0, 4).map((o) => <EtutKarti key={o.oturum_id} o={o} />)}</div>}
          </section>
        </div>
        <Kart className="h-fit p-6">
          <h2 className="text-lg font-bold text-lacivert">Aylık gönüllü ders saati</h2>
          <p className="mb-5 text-sm text-soluk">Son 6 ayda tamamladığınız birebir etütler</p>
          {ozet.veri ? <CubukGrafik baslik="Aylık gönüllü ders saati" birim=" sa" veriler={ozet.veri.aylik.map((a) => ({ etiket: ayAdi(a.ay), deger: Math.round((a.dakika / 60) * 10) / 10 }))} /> : <Iskelet className="h-56" />}
          <div className="mt-5 flex items-center gap-2 rounded-xl bg-zemin p-3 text-sm"><CheckCircle2 className="h-5 w-5 text-basari" aria-hidden /><span>Hesabınız doğrulandı</span><Rozet ton="basari" className="ml-auto">Aktif</Rozet></div>
        </Kart>
      </div>
    </div>
  );
}
