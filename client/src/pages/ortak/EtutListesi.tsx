import { useMemo, useState } from 'react';
import { CalendarDays, Check, X, Star, Search, CalendarPlus } from 'lucide-react';
import { Buton, Kart, SayfaBasligi, Sekmeler, BosDurum, HataKutusu, Iskelet, OnayPenceresi, MetinAlani, Rozet, UyariKutusu } from '../../components/ui';
import { EtutKarti } from '../../components/ortak/EtutKarti';
import { DegerlendirmeModal } from '../../components/ortak/DegerlendirmeModal';
import { useVeri } from '../../lib/useVeri';
import { api, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { useKimlik } from '../../context/Kimlik';
import { tarihSaat } from '../../lib/bicim';
import type { Oturum } from '../../lib/tipler';

type Sekme = 'yaklasan' | 'bekleyen' | 'gecmis' | 'iptal';

/** Öğrenci: “Etüt Programım” · Eğitmen: “Randevular” (onay, iptal, değerlendirme) */
export default function EtutListesi() {
  const { kullanici } = useKimlik();
  const egitmen = kullanici?.rol === 'egitmen';
  const toast = useToast();
  const { veri, yukleniyor, hata, yenile } = useVeri<{ oturumlar: Oturum[] }>('/oturumlar');
  const [sekme, setSekme] = useState<Sekme>(egitmen ? 'bekleyen' : 'yaklasan');
  const [iptal, setIptal] = useState<Oturum | null>(null);
  const [neden, setNeden] = useState('');
  const [nedenHata, setNedenHata] = useState('');
  const [islem, setIslem] = useState<number | null>(null);
  const [degerlendir, setDegerlendir] = useState<Oturum | null>(null);

  const gruplar = useMemo(() => {
    const l = veri?.oturumlar || [];
    const simdi = Date.now();
    const sira = (a: Oturum, b: Oturum) => +new Date(a.planlanan_baslangic) - +new Date(b.planlanan_baslangic);
    return {
      bekleyen: l.filter((o) => o.oturum_durumu === 'beklemede' && +new Date(o.planlanan_baslangic) > simdi).sort(sira),
      yaklasan: l.filter((o) => ['onaylandi', 'devam_ediyor', ...(egitmen ? [] : ['beklemede'])].includes(o.oturum_durumu) && +new Date(o.planlanan_bitis) > simdi - 30 * 60_000).sort(sira),
      gecmis: l.filter((o) => o.oturum_durumu === 'tamamlandi').sort((a, b) => sira(b, a)),
      iptal: l.filter((o) => o.oturum_durumu === 'iptal').sort((a, b) => sira(b, a)),
    };
  }, [veri, egitmen]);

  const onayla = async (o: Oturum) => {
    setIslem(o.oturum_id);
    try { toast.basari((await api<{ mesaj: string }>(`/oturumlar/${o.oturum_id}/onayla`, { method: 'POST' })).mesaj); yenile(); }
    catch (e) { toast.hata(hataMesaji(e)); } finally { setIslem(null); }
  };
  const iptalEt = async () => {
    if (!iptal) return;
    if (neden.trim().length < 3) { setNedenHata('Lütfen en az 3 karakterlik bir iptal nedeni yazın.'); return; }
    setIslem(iptal.oturum_id);
    try {
      toast.basari((await api<{ mesaj: string }>(`/oturumlar/${iptal.oturum_id}/iptal`, { method: 'POST', govde: { neden } })).mesaj);
      setIptal(null); setNeden(''); yenile();
    } catch (e) { setNedenHata(hataMesaji(e)); } finally { setIslem(null); }
  };

  const liste = gruplar[sekme];
  const sekmeler = (egitmen
    ? [{ id: 'bekleyen', etiket: 'Onay bekleyen', sayi: gruplar.bekleyen.length }, { id: 'yaklasan', etiket: 'Onaylı / yaklaşan', sayi: gruplar.yaklasan.length }]
    : [{ id: 'yaklasan', etiket: 'Yaklaşan', sayi: gruplar.yaklasan.length }]
  ).concat([{ id: 'gecmis', etiket: 'Tamamlanan', sayi: gruplar.gecmis.length }, { id: 'iptal', etiket: 'İptal edilen', sayi: gruplar.iptal.length }]) as { id: Sekme; etiket: string; sayi: number }[];

  return (
    <div>
      <SayfaBasligi baslik={egitmen ? 'Randevular' : 'Etüt Programım'}
        aciklama={egitmen ? 'Öğrencilerden gelen randevu taleplerini onaylayın, yaklaşan etütlerinizi yönetin.' : 'Planlanan, tamamlanan ve iptal edilen 60 dakikalık birebir etütleriniz.'}
        eylem={egitmen ? <Buton to="/egitmen/musaitlik" ikon={CalendarPlus} varyant="cerceve">Müsaitlik ekle</Buton> : <Buton to="/ogrenci/egitmen-bul" ikon={Search}>Eğitmen Bul</Buton>} />
      {egitmen && <UyariKutusu className="mb-5" baslik="İptal kuralı">Onaylanmış randevuları ders saatinden en az 6 saat önce iptal edebilirsiniz. Daha kısa sürede iptal gerekiyorsa öğrencinin kurum yöneticisiyle iletişime geçin.</UyariKutusu>}
      <Sekmeler etiket="Etüt listesi" sekmeler={sekmeler} aktif={sekme} degistir={setSekme} />
      <div className="mt-5">
        {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((i) => <Iskelet key={i} className="h-56" />)}</div>
        ) : !liste.length ? (
          <Kart><BosDurum ikon={CalendarDays} baslik={{ yaklasan: 'Yaklaşan etüt yok', bekleyen: 'Onay bekleyen randevu yok', gecmis: 'Henüz tamamlanan etüt yok', iptal: 'İptal edilen etüt yok' }[sekme]}
            aciklama={sekme === 'yaklasan' && !egitmen ? 'Eğitmen Bul sayfasından uygun bir gönüllü eğitmenle randevu oluşturabilirsin.' : sekme === 'bekleyen' ? 'Öğrenciler müsait dilimlerinizden randevu aldığında burada görünür.' : undefined}
            eylem={sekme === 'yaklasan' && !egitmen ? <Buton to="/ogrenci/egitmen-bul" ikon={Search}>Eğitmen Bul</Buton> : undefined} /></Kart>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {liste.map((o) => (
              <li key={o.oturum_id}>
                <EtutKarti o={o} eylemler={<>
                  {egitmen && o.oturum_durumu === 'beklemede' && <Buton varyant="birincil" ikon={Check} yukleniyor={islem === o.oturum_id} onClick={() => onayla(o)}>Onayla</Buton>}
                  {['beklemede', 'onaylandi'].includes(o.oturum_durumu) && (
                    <Buton varyant="cerceve" ikon={X} disabled={!o.iptal_edilebilir} title={!o.iptal_edilebilir && o.egitmen_iptal_siniri ? `İptal süresi ${tarihSaat(o.egitmen_iptal_siniri)} itibarıyla doldu` : undefined}
                      onClick={() => { setIptal(o); setNeden(''); setNedenHata(''); }}>{egitmen && o.oturum_durumu === 'beklemede' ? 'Reddet' : 'İptal et'}</Buton>)}
                  {o.oturum_durumu === 'tamamlandi' && (o.degerlendirdim
                    ? <Rozet ton="basari" ikon={Star}>Değerlendirildi</Rozet>
                    : <Buton varyant="ikincil" ikon={Star} onClick={() => setDegerlendir(o)}>Değerlendir</Buton>)}
                </>} />
                {egitmen && o.oturum_durumu === 'onaylandi' && o.egitmen_iptal_siniri && o.iptal_edilebilir && (
                  <p className="mt-2 px-1 text-xs text-soluk">Son iptal zamanı: {tarihSaat(o.egitmen_iptal_siniri)}</p>)}
                {o.oturum_durumu === 'tamamlandi' && o.gerceklesen_dakika != null && <p className="mt-2 px-1 text-xs text-soluk">Gerçekleşen süre: {o.gerceklesen_dakika} dakika</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <OnayPenceresi acik={!!iptal} kapat={() => setIptal(null)} onayla={iptalEt} tehlike yukleniyor={islem === iptal?.oturum_id}
        baslik={egitmen && iptal?.oturum_durumu === 'beklemede' ? 'Randevu talebini reddet' : 'Randevuyu iptal et'} onayMetni="İptal et"
        mesaj={iptal ? `${iptal.brans_adi} – ${tarihSaat(iptal.planlanan_baslangic)} etüdü iptal edilecek ve karşı tarafa bildirim gönderilecek.` : ''}>
        <MetinAlani etiket="İptal nedeni" zorunlu rows={3} maxLength={300} value={neden} onChange={(e) => { setNeden(e.target.value); setNedenHata(''); }} hata={nedenHata} />
      </OnayPenceresi>
      {degerlendir && <DegerlendirmeModal oturumId={degerlendir.oturum_id} karsiTaraf={degerlendir.karsi_taraf.gorunen_ad} kapat={() => setDegerlendir(null)} tamamlandi={yenile} />}
    </div>
  );
}
