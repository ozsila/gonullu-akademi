import { useMemo, useState } from 'react';
import { Search, CalendarPlus, Sparkles, Users, Clock, GraduationCap, SlidersHorizontal, RotateCcw, Zap } from 'lucide-react';
import { Avatar, Buton, Kart, Rozet, Secim, SayfaBasligi, BosDurum, HataKutusu, Iskelet, YildizGoster, OnayKutusu } from '../../components/ui';
import { RandevuModal } from '../../components/ortak/RandevuModal';
import { HizliEslesModal } from '../../components/ortak/HizliEslesModal';
import { HizliRandevuModal } from '../../components/ortak/HizliRandevuModal';
import { useVeri } from '../../lib/useVeri';
import { useKimlik } from '../../context/Kimlik';
import { tarihSaat } from '../../lib/bicim';
import type { EgitmenKarti } from '../../lib/tipler';

const BRANSLAR = ['Matematik', 'Türkçe', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Edebiyat', 'Fen Bilimleri', 'İngilizce', 'Felsefe', 'Din Kültürü', 'İnkılap Tarihi'];
const GUNLER = [[1, 'Pazartesi'], [2, 'Salı'], [3, 'Çarşamba'], [4, 'Perşembe'], [5, 'Cuma'], [6, 'Cumartesi'], [7, 'Pazar']] as const;
const SAAT_ARALIKLARI = [['', 'Tüm saatler'], ['8-12', 'Sabah (08:00–12:00)'], ['12-17', 'Öğleden sonra (12:00–17:00)'], ['17-22', 'Akşam (17:00–22:00)']];

export default function EgitmenBul() {
  const { kullanici } = useKimlik();
  const [brans, setBrans] = useState('');
  const [sinav, setSinav] = useState(kullanici?.profil?.sinav_turu || '');
  const [gun, setGun] = useState('');
  const [aralik, setAralik] = useState('');
  const [musait, setMusait] = useState(true);
  const [randevu, setRandevu] = useState<number | null>(null);
  const [hizli, setHizli] = useState(false);
  const [hizliRandevu, setHizliRandevu] = useState(false);
  const sorgu = useMemo(() => {
    const p = new URLSearchParams();
    if (brans) p.set('brans', brans);
    if (sinav) p.set('sinav_turu', sinav);
    if (gun) p.set('gun', gun);
    if (aralik) { const [a, b] = aralik.split('-'); p.set('saat_bas', a); p.set('saat_bit', b); }
    p.set('musait', String(musait));
    return `/egitmenler?${p}`;
  }, [brans, sinav, gun, aralik, musait]);
  const { veri, yukleniyor, hata, yenile } = useVeri<{ egitmenler: EgitmenKarti[] }>(sorgu);
  const temizle = () => { setBrans(''); setSinav(kullanici?.profil?.sinav_turu || ''); setGun(''); setAralik(''); setMusait(true); };

  return (
    <div>
      <SayfaBasligi baslik="Eğitmen Bul" aciklama="Doğrulanmış gönüllü eğitmenleri filtrele ve 60 dakikalık birebir etüt randevusu oluştur." eylem={<div className="flex flex-wrap gap-2"><Buton ikon={Zap} onClick={() => setHizliRandevu(true)}>Hızlı Randevu</Buton><Buton varyant="cerceve" ikon={Sparkles} onClick={() => setHizli(true)}>Hızlı Eşleş</Buton></div>} />
      <Kart className="mb-6 p-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-lacivert"><SlidersHorizontal className="h-4 w-4" aria-hidden />Filtreler</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Secim etiket="Ders branşı" value={brans} onChange={(e) => setBrans(e.target.value)} bosSecenek="Tüm branşlar" secenekler={BRANSLAR} />
          <Secim etiket="Sınav türü" value={sinav} onChange={(e) => setSinav(e.target.value)} bosSecenek="Tümü" secenekler={['LGS', 'TYT', 'AYT']} />
          <Secim etiket="Gün" value={gun} onChange={(e) => setGun(e.target.value)} bosSecenek="Tüm günler" secenekler={GUNLER.map(([d, e]) => ({ deger: d, etiket: e }))} />
          <Secim etiket="Saat aralığı" value={aralik} onChange={(e) => setAralik(e.target.value)} secenekler={SAAT_ARALIKLARI.map(([d, e]) => ({ deger: d, etiket: e }))} />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <OnayKutusu etiket="Yalnızca müsait zaman dilimi olan eğitmenleri göster" checked={musait} onChange={(e) => setMusait(e.target.checked)} />
          <Buton varyant="hayalet" boyut="sm" ikon={RotateCcw} onClick={temizle}>Filtreleri sıfırla</Buton>
        </div>
      </Kart>

      <p className="mb-4 text-sm text-soluk" aria-live="polite">{veri ? `${veri.egitmenler.length} gönüllü eğitmen listeleniyor` : ''}</p>
      {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor && !veri ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Iskelet key={i} className="h-80" />)}</div>
      ) : veri && !veri.egitmenler.length ? (
        <Kart><BosDurum ikon={Users} baslik="Bu filtrelere uygun eğitmen bulunamadı" aciklama="Farklı bir gün, saat aralığı veya branş seçerek tekrar deneyin. Hızlı Eşleş de size alternatif önerebilir." eylem={<div className="flex gap-2"><Buton varyant="cerceve" onClick={temizle}>Filtreleri sıfırla</Buton><Buton ikon={Sparkles} onClick={() => setHizli(true)}>Hızlı Eşleş</Buton></div>} /></Kart>
      ) : (
        <ul className={`grid gap-5 md:grid-cols-2 xl:grid-cols-3 ${yukleniyor ? 'opacity-60' : ''}`}>
          {veri?.egitmenler.map((e) => (
            <li key={e.egitmen_id}>
              <Kart as="article" className="flex h-full flex-col p-5">
                <div className="flex items-start gap-3">
                  <Avatar harfler={e.bas_harfler} boyut="lg" />
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-lacivert">{e.gorunen_ad}</h3>
                    <p className="text-sm text-soluk">{e.uzmanlik_alani}</p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-soluk">
                      {e.ortalama_puan ? <><YildizGoster puan={e.ortalama_puan} boyut="h-3.5 w-3.5" /><span className="font-semibold text-metin">{e.ortalama_puan.toFixed(1)}</span><span>({e.degerlendirme_sayisi})</span></> : <Rozet ton="bilgi">Yeni gönüllü</Rozet>}
                    </div>
                  </div>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  <div><dt className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-soluk"><GraduationCap className="h-3.5 w-3.5" aria-hidden />Verdiği dersler</dt><dd className="flex flex-wrap gap-1.5">{e.branslar.map((b) => <Rozet key={b} ton={b === brans ? 'lacivert' : 'bilgi'}>{b}</Rozet>)}</dd></div>
                  <div><dt className="mb-1 text-xs font-semibold text-soluk">Sınav türleri</dt><dd className="flex gap-1.5">{e.seviyeler.map((s) => <Rozet key={s} ton="notr" className="border border-kenar">{s}</Rozet>)}</dd></div>
                  <div><dt className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-soluk"><CalendarPlus className="h-3.5 w-3.5" aria-hidden />Müsait günler</dt><dd className="text-metin">{e.musait_gunler.length ? e.musait_gunler.join(', ') : 'Şu an boş gün yok'}</dd></div>
                  <div><dt className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-soluk"><Clock className="h-3.5 w-3.5" aria-hidden />Müsait saatler</dt><dd className="text-metin">{e.musait_saatler.length ? e.musait_saatler.join(' · ') : '—'}</dd></div>
                </dl>
                <div className="mt-auto pt-5">
                  <div className="mb-3 flex items-center justify-between rounded-xl bg-zemin px-3 py-2 text-xs">
                    <span className="text-soluk">Etüt süresi: <strong className="text-metin">60 dakika</strong></span>
                    {e.ilk_musait && <span className="text-soluk">İlk: <strong className="text-metin">{tarihSaat(e.ilk_musait)}</strong></span>}
                  </div>
                  <Buton tamGenislik ikon={CalendarPlus} disabled={!e.bos_dilim_sayisi} onClick={() => setRandevu(e.egitmen_id)}>Randevu Oluştur</Buton>
                </div>
              </Kart>
            </li>
          ))}
        </ul>
      )}
      {randevu && <RandevuModal egitmenId={randevu} varsayilanBrans={brans || undefined} kapat={() => setRandevu(null)} tamamlandi={yenile} />}
      {hizli && <HizliEslesModal kapat={() => setHizli(false)} tamamlandi={yenile} />}
      {hizliRandevu && <HizliRandevuModal varsayilanBrans={brans || undefined} kapat={() => setHizliRandevu(false)} tamamlandi={yenile} />}
      <span className="sr-only"><Search aria-hidden /></span>
    </div>
  );
}
