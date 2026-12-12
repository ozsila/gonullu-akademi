import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { createBrowserRouter, RouterProvider, Outlet, useNavigate } from 'react-router-dom';
import { ToastSaglayici, useToast } from './context/Bildirimler';
import { KimlikSaglayici } from './context/Kimlik';
import { GenelDuzen } from './components/layout/GenelDuzen';
import { PanelDuzen } from './components/layout/PanelDuzen';
import { Yukleniyor } from './components/ui';
import AnaSayfa from './pages/genel/AnaSayfa';
import { Sayfa404, Sayfa500, Yetkisiz, YonlendiriciHatasi } from './pages/genel/HataSayfalari';

const ad = <T,>(yukle: () => Promise<T>, isim: keyof T) => lazy(() => yukle().then((m) => ({ default: m[isim] as any })));
const Bilgi = () => import('./pages/genel/BilgiSayfalari');
const Kimlik = () => import('./pages/genel/KimlikSayfalari');
const Hakkimizda = ad(Bilgi, 'Hakkimizda');
const NasilCalisir = ad(Bilgi, 'NasilCalisir');
const OgrencilerIcin = ad(Bilgi, 'OgrencilerIcin');
const GonulluEgitmenlerIcin = ad(Bilgi, 'GonulluEgitmenlerIcin');
const SSSSayfasi = ad(Bilgi, 'SSSSayfasi');
const Kvkk = ad(Bilgi, 'Kvkk');
const KullanimKosullari = ad(Bilgi, 'KullanimKosullari');
const Giris = ad(Kimlik, 'Giris');
const KayitSecim = ad(Kimlik, 'KayitSecim');
const Kayit = ad(Kimlik, 'Kayit');
const SifremiUnuttum = ad(Kimlik, 'SifremiUnuttum');
const SifreSifirla = ad(Kimlik, 'SifreSifirla');
const Iletisim = ad(Kimlik, 'Iletisim');
const KitapPaylasimiGenel = lazy(() => import('./pages/genel/KitapPaylasimiGenel'));

const OgrenciPanel = lazy(() => import('./pages/ogrenci/OgrenciPanel'));
const EgitmenBul = lazy(() => import('./pages/ogrenci/EgitmenBul'));
const EtutProgrami = lazy(() => import('./pages/ortak/EtutListesi'));
const CanliEtutListe = lazy(() => import('./pages/ortak/CanliEtutListe'));
const OgrenciKitap = lazy(() => import('./pages/ogrenci/OgrenciKitap'));
const Mesajlar = lazy(() => import('./pages/ortak/Mesajlar'));
const Bildirimler = lazy(() => import('./pages/ortak/Bildirimler'));
const Profil = lazy(() => import('./pages/ortak/Profil'));
const EgitmenPanel = lazy(() => import('./pages/egitmen/EgitmenPanel'));
const Musaitlik = lazy(() => import('./pages/egitmen/Musaitlik'));
const GeriBildirimler = lazy(() => import('./pages/egitmen/GeriBildirimler'));
const BagisciPanel = lazy(() => import('./pages/bagisci/BagisciPanel'));
const Ilanlarim = lazy(() => import('./pages/bagisci/Ilanlarim'));
const BagisciTalepler = lazy(() => import('./pages/bagisci/BagisciTalepler'));
const Kurum = () => import('./pages/kurum/KurumSayfalari');
const KurumGenel = ad(Kurum, 'GenelBakis');
const KurumOgrenciler = ad(Kurum, 'OgrenciYonetimi');
const KurumBasvurular = ad(Kurum, 'EgitmenBasvurulari');
const KurumEgitmenler = ad(Kurum, 'EgitmenYonetimi');
const KurumEtutler = ad(Kurum, 'EtutTakibi');
const KurumKitap = ad(Kurum, 'KitapTalepleri');
const KurumTeslimat = ad(Kurum, 'TeslimatYonetimi');
const KurumDenetim = ad(Kurum, 'GuvenlikDenetim');
const CanliEtutOdasi = lazy(() => import('./pages/etut/CanliEtutOdasi'));

const S = ({ children }: { children: ReactNode }) => <Suspense fallback={<Yukleniyor />}>{children}</Suspense>;

/** Global olaylar: sunucu hatası, ağ hatası bildirimleri */
function KokDuzen() {
  const toast = useToast();
  const yonlendir = useNavigate();
  useEffect(() => {
    const ag = () => toast.goster('hata', 'Sunucuya ulaşılamıyor. İnternet bağlantınızı kontrol edin.', 'Bağlantı hatası');
    const sunucu = () => toast.goster('hata', 'Sunucuda beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.', 'Sunucu hatası');
    const doldu = () => yonlendir(`/giris?yonlendir=${encodeURIComponent(location.pathname)}`);
    window.addEventListener('ga:ag-hatasi', ag);
    window.addEventListener('ga:sunucu-hatasi', sunucu);
    window.addEventListener('ga:oturum-doldu', doldu);
    return () => { window.removeEventListener('ga:ag-hatasi', ag); window.removeEventListener('ga:sunucu-hatasi', sunucu); window.removeEventListener('ga:oturum-doldu', doldu); };
  }, [toast, yonlendir]);
  return <S><Outlet /></S>;
}

const ortak = (rol: 'ogrenci' | 'egitmen' | 'bagisci' | 'kurum_yoneticisi') => [
  { path: 'bildirimler', element: <S><Bildirimler /></S> },
  { path: 'profil', element: <S><Profil /></S> },
  ...(rol === 'ogrenci' || rol === 'egitmen' ? [
    { path: 'mesajlar', element: <S><Mesajlar /></S> },
    { path: 'canli-etut', element: <S><CanliEtutListe /></S> },
  ] : []),
];

const router = createBrowserRouter([
  {
    element: <KokDuzen />,
    errorElement: <YonlendiriciHatasi />,
    children: [
      {
        element: <GenelDuzen />,
        children: [
          { path: '/', element: <AnaSayfa /> },
          { path: '/hakkimizda', element: <S><Hakkimizda /></S> },
          { path: '/nasil-calisir', element: <S><NasilCalisir /></S> },
          { path: '/ogrenciler-icin', element: <S><OgrencilerIcin /></S> },
          { path: '/gonullu-egitmenler-icin', element: <S><GonulluEgitmenlerIcin /></S> },
          { path: '/kitap-paylasimi', element: <S><KitapPaylasimiGenel /></S> },
          { path: '/sss', element: <S><SSSSayfasi /></S> },
          { path: '/iletisim', element: <S><Iletisim /></S> },
          { path: '/giris', element: <S><Giris /></S> },
          { path: '/kayit', element: <S><KayitSecim /></S> },
          { path: '/kayit/:rol', element: <S><Kayit /></S> },
          { path: '/sifremi-unuttum', element: <S><SifremiUnuttum /></S> },
          { path: '/sifre-sifirla', element: <S><SifreSifirla /></S> },
          { path: '/kvkk', element: <S><Kvkk /></S> },
          { path: '/kullanim-kosullari', element: <S><KullanimKosullari /></S> },
        ],
      },
      {
        path: '/ogrenci', element: <PanelDuzen rol="ogrenci" />,
        children: [
          { index: true, element: <S><OgrenciPanel /></S> },
          { path: 'egitmen-bul', element: <S><EgitmenBul /></S> },
          { path: 'etut-programim', element: <S><EtutProgrami /></S> },
          { path: 'kitap-paylasimi', element: <S><OgrenciKitap /></S> },
          ...ortak('ogrenci'),
        ],
      },
      {
        path: '/egitmen', element: <PanelDuzen rol="egitmen" />,
        children: [
          { index: true, element: <S><EgitmenPanel /></S> },
          { path: 'musaitlik', element: <S><Musaitlik /></S> },
          { path: 'randevular', element: <S><EtutProgrami /></S> },
          { path: 'geri-bildirimler', element: <S><GeriBildirimler /></S> },
          ...ortak('egitmen'),
        ],
      },
      {
        path: '/bagisci', element: <PanelDuzen rol="bagisci" />,
        children: [
          { index: true, element: <S><BagisciPanel /></S> },
          { path: 'ilanlarim', element: <S><Ilanlarim /></S> },
          { path: 'talepler', element: <S><BagisciTalepler /></S> },
          ...ortak('bagisci'),
        ],
      },
      {
        path: '/kurum', element: <PanelDuzen rol="kurum_yoneticisi" />,
        children: [
          { index: true, element: <S><KurumGenel /></S> },
          { path: 'ogrenciler', element: <S><KurumOgrenciler /></S> },
          { path: 'egitmen-basvurulari', element: <S><KurumBasvurular /></S> },
          { path: 'egitmenler', element: <S><KurumEgitmenler /></S> },
          { path: 'etutler', element: <S><KurumEtutler /></S> },
          { path: 'kitap-talepleri', element: <S><KurumKitap /></S> },
          { path: 'teslimat', element: <S><KurumTeslimat /></S> },
          { path: 'denetim', element: <S><KurumDenetim /></S> },
          ...ortak('kurum_yoneticisi'),
        ],
      },
      { path: '/etut/:id', element: <S><CanliEtutOdasi /></S> },
      { path: '/yetkisiz', element: <Yetkisiz /> },
      { path: '/hata', element: <Sayfa500 /> },
      { path: '*', element: <Sayfa404 /> },
    ],
  },
]);

export default function App() {
  return (
    <ToastSaglayici>
      <KimlikSaglayici>
        <RouterProvider router={router} />
      </KimlikSaglayici>
    </ToastSaglayici>
  );
}
