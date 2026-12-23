import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X, Mail, MapPin, ShieldCheck, Heart, LayoutDashboard } from 'lucide-react';
import { Logo } from './Logo';
import { TemaDugmesi } from './TemaDugmesi';
import { Buton, cx } from '../ui';
import { useKimlik } from '../../context/Kimlik';
import { ROL_YOLU } from '../../lib/bicim';

const MENU = [
  { to: '/', etiket: 'Ana Sayfa', son: true },
  { to: '/hakkimizda', etiket: 'Hakkımızda' },
  { to: '/nasil-calisir', etiket: 'Nasıl Çalışır?' },
  { to: '/gonullu-egitmenler-icin', etiket: 'Gönüllü Ol' },
  { to: '/kitap-paylasimi', etiket: 'Kitap Paylaşımı' },
  { to: '/iletisim', etiket: 'İletişim' },
];

function UstMenu() {
  const [acik, setAcik] = useState(false);
  const konum = useLocation();
  const { kullanici } = useKimlik();
  useEffect(() => setAcik(false), [konum.pathname]);
  useEffect(() => {
    const t = (e: KeyboardEvent) => e.key === 'Escape' && setAcik(false);
    document.addEventListener('keydown', t);
    return () => document.removeEventListener('keydown', t);
  }, []);
  const link = ({ isActive }: { isActive: boolean }) => cx('rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil', isActive ? 'text-birincil-koyu' : 'text-metin hover:text-birincil-koyu');
  return (
    <header className="sticky top-0 z-50 border-b border-kenar/80 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label="Ana menü" className="hidden items-center gap-0.5 lg:flex">
          {MENU.map((m) => <NavLink key={m.to} to={m.to} end={m.son} className={link}>{m.etiket}</NavLink>)}
        </nav>
        <div className="ml-auto lg:ml-0 lg:order-last"><TemaDugmesi /></div>
        <div className="hidden items-center gap-2 lg:flex">
          {kullanici ? (
            <Buton to={ROL_YOLU[kullanici.rol]} ikon={LayoutDashboard}>Panelime Git</Buton>
          ) : (
            <>
              <Buton to="/giris" varyant="hayalet">Giriş Yap</Buton>
              <Buton to="/kayit">Ücretsiz Kayıt Ol</Buton>
            </>
          )}
        </div>
        <button className="rounded-lg p-2 text-lacivert hover:bg-acikmavi focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil lg:hidden" onClick={() => setAcik(!acik)} aria-expanded={acik} aria-controls="mobil-menu" aria-label={acik ? 'Menüyü kapat' : 'Menüyü aç'}>
          {acik ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {acik && (
        <div id="mobil-menu" className="animate-iceri-kay border-t border-kenar bg-white px-4 pb-5 pt-2 lg:hidden">
          <nav aria-label="Mobil menü" className="flex flex-col">
            {MENU.map((m) => <NavLink key={m.to} to={m.to} end={m.son} className={({ isActive }) => cx('rounded-lg px-3 py-3 text-base font-semibold', isActive ? 'bg-acikmavi text-birincil-koyu' : 'text-metin')}>{m.etiket}</NavLink>)}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {kullanici ? <Buton to={ROL_YOLU[kullanici.rol]} className="col-span-2">Panelime Git</Buton> : <><Buton to="/giris" varyant="cerceve">Giriş Yap</Buton><Buton to="/kayit">Ücretsiz Kayıt Ol</Buton></>}
          </div>
        </div>
      )}
    </header>
  );
}

function AltBilgi() {
  return (
    <footer className="bg-lacivert text-white" aria-labelledby="altbilgi-baslik">
      <h2 id="altbilgi-baslik" className="sr-only">Site alt bilgisi</h2>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div className="space-y-4">
          <Logo acik />
          <p className="text-sm leading-relaxed text-white/80">Birlikte öğreniyor, birlikte güçleniyoruz. Sevgi evlerinde kalan öğrenciler için ücretsiz, güvenli ve gönüllülüğe dayalı eğitim dayanışma platformu.</p>
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium"><Heart className="h-3.5 w-3.5" aria-hidden />Tamamen ücretsiz · Reklamsız · Bağış/ödeme alınmaz</p>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-white/70">Platform</h3>
          <ul className="space-y-2.5 text-sm">
            {[['/hakkimizda', 'Hakkımızda'], ['/nasil-calisir', 'Nasıl Çalışır?'], ['/ogrenciler-icin', 'Öğrenciler İçin'], ['/gonullu-egitmenler-icin', 'Gönüllü Eğitmenler İçin'], ['/kitap-paylasimi', 'Ücretsiz Kitap Paylaşımı']].map(([to, e]) => <li key={to}><Link to={to} className="text-white/85 hover:text-white hover:underline">{e}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-white/70">Destek</h3>
          <ul className="space-y-2.5 text-sm">
            {[['/sss', 'Sıkça Sorulan Sorular'], ['/iletisim', 'İletişim'], ['/kvkk', 'Gizlilik ve KVKK Politikası'], ['/kullanim-kosullari', 'Kullanım Koşulları'], ['/kayit/kurum', 'Kurum Başvurusu']].map(([to, e]) => <li key={to}><Link to={to} className="text-white/85 hover:text-white hover:underline">{e}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-white/70">İletişim</h3>
          <ul className="space-y-3 text-sm text-white/85">
            <li className="flex gap-2"><Mail className="h-4 w-4 shrink-0 translate-y-0.5" aria-hidden />İletişim formu üzerinden bize yazabilirsiniz.</li>
            <li className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 translate-y-0.5" aria-hidden />Türkiye genelinde çevrim içi hizmet</li>
            <li className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 translate-y-0.5" aria-hidden />KVKK uyumlu · TLS 1.3 ile şifreli iletişim</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-white/70 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Gönüllü Akademi. Eğitimde fırsat eşitliği için.</p>
          <p>Bu platform hiçbir ücret, üyelik bedeli veya nakdî bağış talep etmez.</p>
        </div>
      </div>
    </footer>
  );
}

export function GenelDuzen() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col bg-zemin">
      <a href="#icerik" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-lacivert focus:px-4 focus:py-2 focus:text-white">İçeriğe geç</a>
      <UstMenu />
      <main id="icerik" className="flex-1" tabIndex={-1}><Outlet /></main>
      <AltBilgi />
    </div>
  );
}
