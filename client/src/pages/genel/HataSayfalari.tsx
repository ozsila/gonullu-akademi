import { Link, useRouteError } from 'react-router-dom';
import { SearchX, ShieldAlert, ServerCrash, Home } from 'lucide-react';
import { Buton } from '../../components/ui';
import { LogoIsaret } from '../../components/layout/Logo';
import { useKimlik } from '../../context/Kimlik';
import { ROL_YOLU } from '../../lib/bicim';

function HataCercevesi({ kod, ikon: Ikon, baslik, aciklama, children }: { kod: string; ikon: typeof SearchX; baslik: string; aciklama: string; children?: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zemin px-4 py-16 text-center">
      <Link to="/" aria-label="Ana sayfa"><LogoIsaret className="mb-8 h-12 w-12" /></Link>
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-birincil shadow-kart"><Ikon className="h-10 w-10" aria-hidden /></div>
      <p className="text-sm font-bold uppercase tracking-widest text-birincil-koyu">Hata {kod}</p>
      <h1 className="mt-2 text-3xl font-extrabold text-lacivert sm:text-4xl">{baslik}</h1>
      <p className="mt-3 max-w-md text-soluk">{aciklama}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children ?? <Buton to="/" ikon={Home}>Ana sayfaya dön</Buton>}</div>
    </main>
  );
}

export function Sayfa404() {
  return <HataCercevesi kod="404" ikon={SearchX} baslik="Sayfa bulunamadı" aciklama="Aradığınız sayfa taşınmış, silinmiş veya hiç var olmamış olabilir." />;
}

export function Yetkisiz() {
  const { kullanici } = useKimlik();
  return (
    <HataCercevesi kod="403" ikon={ShieldAlert} baslik="Bu sayfaya erişim yetkiniz yok" aciklama="Her kullanıcı yalnızca kendi rolüne ait panele erişebilir. Farklı bir hesapla giriş yapmanız gerekiyorsa önce çıkış yapın.">
      {kullanici ? <Buton to={ROL_YOLU[kullanici.rol]}>Kendi panelime dön</Buton> : <Buton to="/giris">Giriş yap</Buton>}
      <Buton to="/" varyant="cerceve">Ana sayfa</Buton>
    </HataCercevesi>
  );
}

export function Sayfa500() {
  return (
    <HataCercevesi kod="500" ikon={ServerCrash} baslik="Bir şeyler ters gitti" aciklama="Beklenmeyen bir sunucu hatası oluştu. Ekibimiz bilgilendirildi; lütfen birkaç dakika sonra tekrar deneyin.">
      <Buton onClick={() => window.location.reload()}>Sayfayı yenile</Buton>
      <Buton to="/" varyant="cerceve">Ana sayfa</Buton>
    </HataCercevesi>
  );
}

export function YonlendiriciHatasi() {
  const hata = useRouteError() as any;
  if (hata?.status === 404) return <Sayfa404 />;
  console.error(hata);
  return <Sayfa500 />;
}
