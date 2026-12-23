import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Home, Search, CalendarDays, Video, BookOpen, MessageSquare, Bell, UserCircle, LogOut, Menu, X, CalendarClock, Star,
  LayoutDashboard, Users, UserCheck, GraduationCap, ClipboardList, Truck, ShieldCheck, BookPlus, Inbox, type LucideIcon,
} from 'lucide-react';
import { useKimlik } from '../../context/Kimlik';
import { Logo } from './Logo';
import { TemaDugmesi } from './TemaDugmesi';
import { Avatar, Yukleniyor, cx } from '../ui';
import { ROL_ADI } from '../../lib/bicim';
import type { Rol } from '../../lib/tipler';

type Oge = { to: string; etiket: string; ikon: LucideIcon; son?: boolean; rozet?: 'bildirim' | 'mesaj' };
export const MENULER: Record<Rol, Oge[]> = {
  ogrenci: [
    { to: '/ogrenci', etiket: 'Ana Sayfa', ikon: Home, son: true },
    { to: '/ogrenci/egitmen-bul', etiket: 'Eğitmen Bul', ikon: Search },
    { to: '/ogrenci/etut-programim', etiket: 'Etüt Programım', ikon: CalendarDays },
    { to: '/ogrenci/canli-etut', etiket: 'Canlı Etüt', ikon: Video },
    { to: '/ogrenci/kitap-paylasimi', etiket: 'Kitap Paylaşımı', ikon: BookOpen },
    { to: '/ogrenci/mesajlar', etiket: 'Mesajlar', ikon: MessageSquare, rozet: 'mesaj' },
    { to: '/ogrenci/bildirimler', etiket: 'Bildirimler', ikon: Bell, rozet: 'bildirim' },
    { to: '/ogrenci/profil', etiket: 'Profilim', ikon: UserCircle },
  ],
  egitmen: [
    { to: '/egitmen', etiket: 'Genel Bakış', ikon: LayoutDashboard, son: true },
    { to: '/egitmen/musaitlik', etiket: 'Müsaitlik Takvimi', ikon: CalendarClock },
    { to: '/egitmen/randevular', etiket: 'Randevularım', ikon: CalendarDays },
    { to: '/egitmen/canli-etut', etiket: 'Canlı Etüt', ikon: Video },
    { to: '/egitmen/geri-bildirimler', etiket: 'Geri Bildirimler', ikon: Star },
    { to: '/egitmen/mesajlar', etiket: 'Mesajlar', ikon: MessageSquare, rozet: 'mesaj' },
    { to: '/egitmen/bildirimler', etiket: 'Bildirimler', ikon: Bell, rozet: 'bildirim' },
    { to: '/egitmen/profil', etiket: 'Profilim', ikon: UserCircle },
  ],
  bagisci: [
    { to: '/bagisci', etiket: 'Genel Bakış', ikon: LayoutDashboard, son: true },
    { to: '/bagisci/ilanlarim', etiket: 'Kitap İlanlarım', ikon: BookPlus },
    { to: '/bagisci/talepler', etiket: 'Kitap Talepleri', ikon: Inbox },
    { to: '/bagisci/bildirimler', etiket: 'Bildirimler', ikon: Bell, rozet: 'bildirim' },
    { to: '/bagisci/profil', etiket: 'Profilim', ikon: UserCircle },
  ],
  kurum_yoneticisi: [
    { to: '/kurum', etiket: 'Genel Bakış', ikon: LayoutDashboard, son: true },
    { to: '/kurum/ogrenciler', etiket: 'Öğrenci Yönetimi', ikon: Users },
    { to: '/kurum/egitmen-basvurulari', etiket: 'Eğitmen Başvuruları', ikon: UserCheck },
    { to: '/kurum/egitmenler', etiket: 'Eğitmen Yönetimi', ikon: GraduationCap },
    { to: '/kurum/etutler', etiket: 'Etüt Takibi', ikon: ClipboardList },
    { to: '/kurum/kitap-talepleri', etiket: 'Kitap Talepleri', ikon: BookOpen },
    { to: '/kurum/teslimat', etiket: 'Teslimat Yönetimi', ikon: Truck },
    { to: '/kurum/bildirimler', etiket: 'Bildirimler', ikon: Bell, rozet: 'bildirim' },
    { to: '/kurum/denetim', etiket: 'Güvenlik ve Denetim', ikon: ShieldCheck },
    { to: '/kurum/profil', etiket: 'Profil', ikon: UserCircle },
  ],
};

function YanMenu({ rol, kapat }: { rol: Rol; kapat?: () => void }) {
  const { okunmamis, yeniMesaj, cikisYap, kullanici } = useKimlik();
  const yonlendir = useNavigate();
  return (
    <div className="flex h-full flex-col bg-lacivert text-white">
      <div className="flex h-[72px] items-center justify-between px-5"><Logo acik to={MENULER[rol][0].to} />
        {kapat && <button onClick={kapat} className="rounded-lg p-2 text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="Menüyü kapat"><X className="h-5 w-5" /></button>}
      </div>
      <div className="mx-4 mb-4 rounded-xl bg-white/[.07] px-3 py-2.5 text-xs">
        <p className="font-semibold text-white/90">{ROL_ADI[rol]} Paneli</p>
        {kullanici?.kurum && <p className="truncate text-white/70">{kullanici.kurum.kurum_adi}</p>}
      </div>
      <nav aria-label={`${ROL_ADI[rol]} menüsü`} className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {MENULER[rol].map(({ to, etiket, ikon: Ikon, son, rozet }) => {
          const sayi = rozet === 'bildirim' ? okunmamis : rozet === 'mesaj' ? yeniMesaj : 0;
          return (
            <NavLink key={to} to={to} end={son} onClick={kapat}
              className={({ isActive }) => cx('group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                isActive ? 'bg-birincil text-white shadow-sm' : 'text-white/80 hover:bg-white/10 hover:text-white')}>
              <Ikon className="h-5 w-5 shrink-0" aria-hidden />
              <span className="flex-1">{etiket}</span>
              {sayi > 0 && <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-lacivert" aria-label={`${sayi} yeni`}>{sayi > 99 ? '99+' : sayi}</span>}
            </NavLink>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <button onClick={async () => { await cikisYap(); yonlendir('/giris', { replace: true, state: { cikis: true } }); }}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <LogOut className="h-5 w-5" aria-hidden />Çıkış Yap
        </button>
      </div>
    </div>
  );
}

export function CevrimdisiUyari() {
  const [cevrimici, setCevrimici] = useState(navigator.onLine);
  useEffect(() => {
    const a = () => setCevrimici(true); const k = () => setCevrimici(false);
    window.addEventListener('online', a); window.addEventListener('offline', k);
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', k); };
  }, []);
  if (cevrimici) return null;
  return <div className="sticky top-0 z-[70] bg-uyari-metin px-4 py-2 text-center text-sm font-semibold text-white" role="alert">İnternet bağlantınız kesildi. Bağlantı geri geldiğinde işlemlerinize devam edebilirsiniz.</div>;
}

export function PanelDuzen({ rol }: { rol: Rol }) {
  const { kullanici, yukleniyor, okunmamis } = useKimlik();
  const [mobil, setMobil] = useState(false);
  const konum = useLocation();
  useEffect(() => { setMobil(false); window.scrollTo(0, 0); }, [konum.pathname]);

  if (yukleniyor) return <div className="flex min-h-screen items-center justify-center bg-zemin"><Yukleniyor metin="Oturumunuz doğrulanıyor…" /></div>;
  if (!kullanici) return <Navigate to={`/giris?yonlendir=${encodeURIComponent(konum.pathname + konum.search)}`} replace />;
  if (kullanici.rol !== rol) return <Navigate to="/yetkisiz" replace />;

  const bildirimYolu = MENULER[rol].find((m) => m.rozet === 'bildirim')!.to;
  const profilYolu = MENULER[rol].find((m) => m.ikon === UserCircle)!.to;
  return (
    <div className="min-h-screen bg-zemin">
      <a href="#panel-icerik" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-lacivert">İçeriğe geç</a>
      <CevrimdisiUyari />
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block"><YanMenu rol={rol} /></aside>
      {mobil && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Panel menüsü">
          <div className="absolute inset-0 bg-lacivert-koyu/60" onClick={() => setMobil(false)} aria-hidden />
          <div className="animate-iceri-kay absolute inset-y-0 left-0 w-[280px] max-w-[85vw]"><YanMenu rol={rol} kapat={() => setMobil(false)} /></div>
        </div>
      )}
      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-kenar bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <button className="rounded-lg p-2 text-lacivert hover:bg-acikmavi focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil lg:hidden" onClick={() => setMobil(true)} aria-label="Menüyü aç" aria-expanded={mobil}><Menu className="h-6 w-6" /></button>
            <span className="hidden text-sm font-medium text-soluk sm:block">{new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Istanbul' })}</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <TemaDugmesi />
            <Link to={bildirimYolu} className="relative rounded-xl p-2.5 text-lacivert hover:bg-acikmavi focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil" aria-label={`Bildirimler${okunmamis ? `, ${okunmamis} okunmamış` : ''}`}>
              <Bell className="h-5 w-5" aria-hidden />
              {okunmamis > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-hata-buton px-1 text-[10px] font-bold text-white">{okunmamis > 9 ? '9+' : okunmamis}</span>}
            </Link>
            <Link to={profilYolu} className="flex items-center gap-2.5 rounded-xl p-1 pr-2 hover:bg-acikmavi focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil">
              <Avatar harfler={kullanici.gorunen_ad.split(' ').map((p) => p[0]).slice(0, 2).join('')} boyut="sm" />
              <span className="hidden text-left sm:block">
                <span className="block text-sm font-semibold leading-tight text-lacivert">{rol === 'ogrenci' ? kullanici.gorunen_ad : kullanici.ad_soyad}</span>
                <span className="block text-xs text-soluk">{ROL_ADI[rol]}</span>
              </span>
            </Link>
          </div>
        </header>
        <main id="panel-icerik" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8">
          {kullanici?.demo_ortami && <p className="mb-5 rounded-xl border border-uyari/40 bg-[#FFF8E6] px-4 py-2 text-sm text-uyari-metin" role="note"><strong>Demo ortamı:</strong> Bu paneldeki kişiler, etütler, kitaplar ve istatistikler örnek (kurgusal) verilerdir; gerçek kullanım verisi değildir.</p>}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
