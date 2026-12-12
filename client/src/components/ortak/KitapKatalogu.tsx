import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Filter, X, ChevronLeft, ChevronRight, Search, Images } from 'lucide-react';
import { Buton, Kart, Rozet, BosDurum, HataKutusu, Iskelet, Modal, MetinAlani, UyariKutusu, Girdi, cx } from '../ui';
import { useVeri } from '../../lib/useVeri';
import { api, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { useKimlik } from '../../context/Kimlik';
import { KONDISYON, COZUM, ILAN_DURUMU } from '../../lib/bicim';
import type { Kitap } from '../../lib/tipler';

const DERSLER = ['Matematik', 'Türkçe', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Edebiyat'];
const KONDISYONLAR = [['yeni_gibi', 'Yeni Gibi'], ['cok_iyi', 'Çok İyi'], ['hafif_yipranmis', 'Hafif Yıpranmış']];

function FiltreGrubu({ baslik, secenekler, secili, degistir }: { baslik: string; secenekler: string[][]; secili: string[]; degistir: (s: string[]) => void }) {
  return (
    <fieldset className="border-b border-kenar pb-5 last:border-0">
      <legend className="mb-3 text-sm font-bold text-lacivert">{baslik}</legend>
      <div className="space-y-2.5">
        {secenekler.map(([deger, etiket]) => (
          <label key={deger} className="flex cursor-pointer items-center gap-2.5 text-sm text-metin">
            <input type="checkbox" className="h-4 w-4 rounded border-kenar accent-[#1677C8]" checked={secili.includes(deger)} onChange={(e) => degistir(e.target.checked ? [...secili, deger] : secili.filter((x) => x !== deger))} />
            {etiket}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function KitapKatalogu({ ogrenciPaneli = false, talepSonrasi }: { ogrenciPaneli?: boolean; talepSonrasi?: () => void }) {
  const { kullanici } = useKimlik();
  const yonlendir = useNavigate();
  const toast = useToast();
  const [sinav, setSinav] = useState<string[]>(kullanici?.rol === 'ogrenci' && kullanici.profil?.sinav_turu ? [kullanici.profil.sinav_turu] : []);
  const [ders, setDers] = useState<string[]>([]);
  const [kondisyon, setKondisyon] = useState<string[]>([]);
  const [ara, setAra] = useState('');
  const [araGecikmeli, setAraGecikmeli] = useState('');
  const [sayfa, setSayfa] = useState(1);
  const [mobilFiltre, setMobilFiltre] = useState(false);
  const [secili, setSecili] = useState<Kitap | null>(null);
  const [not, setNot] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [talepHata, setTalepHata] = useState<string | null>(null);

  useEffect(() => { const t = setTimeout(() => setAraGecikmeli(ara), 350); return () => clearTimeout(t); }, [ara]);
  useEffect(() => setSayfa(1), [sinav, ders, kondisyon, araGecikmeli]);
  const sorgu = useMemo(() => {
    const p = new URLSearchParams();
    if (sinav.length) p.set('sinav_turu', sinav.join(','));
    if (ders.length) p.set('ders', ders.join(','));
    if (kondisyon.length) p.set('kondisyon', kondisyon.join(','));
    if (araGecikmeli) p.set('ara', araGecikmeli);
    p.set('sayfa', String(sayfa));
    return `/kitaplar?${p}`;
  }, [sinav, ders, kondisyon, araGecikmeli, sayfa]);
  const { veri, yukleniyor, hata, yenile } = useVeri<{ kitaplar: Kitap[]; toplam: number; sayfa_boyutu: number }>(sorgu);
  const filtreSayisi = sinav.length + ders.length + kondisyon.length;
  const toplamSayfa = veri ? Math.max(1, Math.ceil(veri.toplam / veri.sayfa_boyutu)) : 1;

  const iste = (k: Kitap) => {
    if (!kullanici) return yonlendir('/giris?yonlendir=%2Fogrenci%2Fkitap-paylasimi');
    if (kullanici.rol !== 'ogrenci') return toast.bilgi('Kitap talebi yalnızca öğrenci hesaplarıyla oluşturulabilir.');
    setTalepHata(null); setNot(''); setSecili(k);
  };
  const talepGonder = async () => {
    if (!secili) return;
    setGonderiliyor(true); setTalepHata(null);
    try {
      const r = await api(`/kitaplar/${secili.kitap_id}/talep`, { method: 'POST', govde: { not } });
      toast.basari(r.mesaj); setSecili(null); yenile(); talepSonrasi?.();
    } catch (e) { setTalepHata(hataMesaji(e)); } finally { setGonderiliyor(false); }
  };

  const filtreler = (
    <div className="space-y-5">
      <FiltreGrubu baslik="Sınav türü" secenekler={[['LGS', 'LGS'], ['TYT', 'TYT'], ['AYT', 'AYT']]} secili={sinav} degistir={setSinav} />
      <FiltreGrubu baslik="Ders" secenekler={DERSLER.map((d) => [d, d])} secili={ders} degistir={setDers} />
      <FiltreGrubu baslik="Kitap kondisyonu" secenekler={KONDISYONLAR} secili={kondisyon} degistir={setKondisyon} />
      {filtreSayisi > 0 && <Buton varyant="hayalet" boyut="sm" ikon={X} onClick={() => { setSinav([]); setDers([]); setKondisyon([]); }}>Filtreleri temizle</Buton>}
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
      <aside aria-label="Kitap filtreleri" className="hidden lg:block">
        <Kart className="sticky top-24 p-5"><h2 className="mb-4 flex items-center gap-2 font-bold text-lacivert"><Filter className="h-4 w-4" aria-hidden />Filtreler</h2>{filtreler}</Kart>
      </aside>
      <div>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1"><Girdi etiket="Kitap ara" gizliEtiket type="search" placeholder="Kitap adı veya yayınevi ara…" value={ara} onChange={(e) => setAra(e.target.value)} /></div>
          <Buton varyant="cerceve" ikon={Filter} className="lg:hidden" onClick={() => setMobilFiltre(true)}>Filtreler{filtreSayisi ? ` (${filtreSayisi})` : ''}</Buton>
        </div>
        <p className="mb-4 text-sm text-soluk" aria-live="polite">{veri ? `${veri.toplam} kitap bulundu` : ''}</p>
        {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor && !veri ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Iskelet key={i} className="h-[420px]" />)}</div>
        ) : veri && veri.kitaplar.length === 0 ? (
          <Kart><BosDurum ikon={BookOpen} baslik="Bu filtrelere uygun kitap bulunamadı" aciklama="Filtreleri değiştirerek tekrar deneyebilirsiniz. Yeni bağışlar onaylandıkça listeye eklenir." eylem={filtreSayisi > 0 ? <Buton varyant="cerceve" onClick={() => { setSinav([]); setDers([]); setKondisyon([]); setAra(''); }}>Filtreleri temizle</Buton> : undefined} /></Kart>
        ) : (
          <ul className={cx('grid gap-5 sm:grid-cols-2 xl:grid-cols-3', yukleniyor && 'opacity-60')}>
            {veri?.kitaplar.map((k) => {
              const durum = ILAN_DURUMU[k.ilan_durumu];
              return (
                <li key={k.kitap_id}>
                  <Kart as="article" className="flex h-full flex-col overflow-hidden">
                    <button className="relative block bg-zemin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-birincil" onClick={() => setSecili({ ...k, _onizleme: true } as any)}>
                      <img src={k.kapak || ''} alt={`${k.kitap_adi} kapak fotoğrafı`} loading="lazy" width={300} height={420} className="mx-auto aspect-[3/4] h-56 w-auto object-cover" />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-xs font-semibold text-lacivert shadow"><Images className="h-3.5 w-3.5" aria-hidden />{1 + k.ic_sayfalar.length} fotoğraf<span className="sr-only"> – görüntüle</span></span>
                    </button>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="mb-2 flex flex-wrap gap-1.5"><Rozet ton="lacivert">{k.sinif_sinav_turu}</Rozet><Rozet ton={durum.ton}>{durum.etiket}</Rozet></div>
                      <h3 className="font-bold leading-snug text-lacivert">{k.kitap_adi}</h3>
                      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-soluk">Ders</dt><dd className="font-semibold text-metin">{k.ders_adi}</dd>
                        <dt className="text-soluk">Sınıf</dt><dd className="font-semibold text-metin">{k.sinif}</dd>
                        <dt className="text-soluk">Kondisyon</dt><dd className="font-semibold text-metin">{KONDISYON[k.kondisyon_durumu]}</dd>
                        <dt className="text-soluk">Çözüm</dt><dd className="font-semibold text-metin">{COZUM[k.cozum_durumu]}</dd>
                      </dl>
                      <div className="mt-auto pt-4">
                        <Buton tamGenislik ikon={BookOpen} disabled={k.ilan_durumu !== 'yayinda'} onClick={() => iste(k)}>{k.ilan_durumu === 'yayinda' ? 'Kitap İste' : 'Talep edildi'}</Buton>
                      </div>
                    </div>
                  </Kart>
                </li>
              );
            })}
          </ul>
        )}
        {veri && toplamSayfa > 1 && (
          <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Sayfalama">
            <Buton varyant="cerceve" boyut="sm" ikon={ChevronLeft} disabled={sayfa === 1} onClick={() => setSayfa(sayfa - 1)}>Önceki</Buton>
            <span className="text-sm text-soluk">Sayfa {sayfa} / {toplamSayfa}</span>
            <Buton varyant="cerceve" boyut="sm" disabled={sayfa >= toplamSayfa} onClick={() => setSayfa(sayfa + 1)}>Sonraki<ChevronRight className="h-4 w-4" aria-hidden /></Buton>
          </nav>
        )}
      </div>

      {mobilFiltre && (
        <Modal acik kapat={() => setMobilFiltre(false)} baslik="Filtreler" altBilgi={<Buton onClick={() => setMobilFiltre(false)} ikon={Search}>Sonuçları göster</Buton>}>{filtreler}</Modal>
      )}
      {secili && (
        <Modal acik kapat={() => setSecili(null)} baslik={(secili as any)._onizleme ? secili.kitap_adi : 'Kitap talebi oluştur'} genislik="max-w-2xl"
          aciklama={`${secili.sinif_sinav_turu} · ${secili.ders_adi} · ${secili.sinif} · ${KONDISYON[secili.kondisyon_durumu]}`}
          altBilgi={(secili as any)._onizleme ? (
            <>{secili.ilan_durumu === 'yayinda' && <Buton onClick={() => iste(secili)} ikon={BookOpen}>Kitap İste</Buton>}<Buton varyant="cerceve" onClick={() => setSecili(null)}>Kapat</Buton></>
          ) : (<><Buton varyant="cerceve" onClick={() => setSecili(null)}>Vazgeç</Buton><Buton onClick={talepGonder} yukleniyor={gonderiliyor}>Talebi Gönder</Buton></>)}>
          {(secili as any)._onizleme ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[secili.kapak, ...secili.ic_sayfalar].map((u, i) => <img key={u || i} src={u || ''} alt={i === 0 ? 'Kapak fotoğrafı' : `İç sayfa fotoğrafı ${i}`} className="aspect-[3/4] w-full rounded-xl border border-kenar object-cover" loading="lazy" />)}
              </div>
              {secili.aciklama && <p className="text-sm text-metin">{secili.aciklama}</p>}
              {secili.yayinevi && <p className="text-sm text-soluk">Yayınevi: {secili.yayinevi}</p>}
            </div>
          ) : (
            <div className="space-y-4">
              {talepHata && <UyariKutusu ton="hata">{talepHata}</UyariKutusu>}
              <div className="flex gap-4"><img src={secili.kapak || ''} alt="" className="h-28 w-20 rounded-lg object-cover" /><div><p className="font-bold text-lacivert">{secili.kitap_adi}</p><p className="mt-1 text-sm text-soluk">{COZUM[secili.cozum_durumu]} · {KONDISYON[secili.kondisyon_durumu]}</p></div></div>
              <UyariKutusu ton="bilgi">Talebin kurum yöneticine iletilir. Kitap, kurumunun onayladığı teslim noktası üzerinden sana ulaştırılır; ev adresin paylaşılmaz.</UyariKutusu>
              <MetinAlani etiket="Kurum yöneticine not (isteğe bağlı)" maxLength={300} value={not} onChange={(e) => setNot(e.target.value)} placeholder="Örn. deneme sınavlarına hazırlanıyorum" />
            </div>
          )}
        </Modal>
      )}
      {ogrenciPaneli && null}
    </div>
  );
}
