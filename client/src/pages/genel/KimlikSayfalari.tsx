import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams, useParams, Navigate } from 'react-router-dom';
import { LogIn, Eye, EyeOff, GraduationCap, Users, BookHeart, Building2, CheckCircle2, Upload, Mail, KeyRound, ArrowLeft, Send } from 'lucide-react';
import { Logo, LogoIsaret } from '../../components/layout/Logo';
import { Buton, Girdi, Secim, MetinAlani, OnayKutusu, CipSecici, UyariKutusu, Kart, cx } from '../../components/ui';
import { SayfaKahramani } from '../../components/ortak/GenelBilesenler';
import { api, ApiHatasi, hataMesaji } from '../../lib/api';
import { useKimlik } from '../../context/Kimlik';
import { useToast } from '../../context/Bildirimler';
import { useVeri } from '../../lib/useVeri';
import { ROL_YOLU } from '../../lib/bicim';

const BRANSLAR = ['Matematik', 'Türkçe', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Edebiyat', 'Fen Bilimleri', 'İngilizce', 'Felsefe', 'Din Kültürü', 'İnkılap Tarihi'];
const SINIFLAR = ['5. Sınıf', '6. Sınıf', '7. Sınıf', '8. Sınıf', '9. Sınıf', '10. Sınıf', '11. Sınıf', '12. Sınıf', 'Mezun'];

/** Form durumu + sunucudan gelen alan hataları */
function useForm<T extends Record<string, any>>(baslangic: T) {
  const [d, setD] = useState<T>(baslangic);
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [genelHata, setGenelHata] = useState<string | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const alan = (ad: keyof T) => ({
    name: String(ad), value: d[ad] ?? '', hata: hatalar[ad as string],
    onChange: (e: { target: { value: string } }) => { setD((x) => ({ ...x, [ad]: e.target.value })); setHatalar((h) => ({ ...h, [ad]: '' })); },
  });
  const gonder = async (fn: () => Promise<void>, yerelDogrulama?: () => Record<string, string>) => {
    setGenelHata(null);
    const yerel = yerelDogrulama?.() || {};
    if (Object.values(yerel).some(Boolean)) { setHatalar(yerel); setGenelHata('Lütfen işaretli alanları kontrol edin.'); return; }
    setGonderiliyor(true);
    try { await fn(); } catch (e) {
      if (e instanceof ApiHatasi && e.alanlar) setHatalar(e.alanlar);
      setGenelHata(hataMesaji(e));
    } finally { setGonderiliyor(false); }
  };
  return { d, setD, alan, hatalar, setHatalar, genelHata, gonderiliyor, gonder };
}

function KimlikCercevesi({ baslik, aciklama, children, genis }: { baslik: string; aciklama?: ReactNode; children: ReactNode; genis?: boolean }) {
  return (
    <div className="grid min-h-[calc(100vh-72px)] lg:grid-cols-[1fr_minmax(0,1.1fr)]">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-lacivert to-birincil p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 top-24 h-96 w-96 rounded-full bg-white/5" aria-hidden />
        <LogoIsaret className="h-14 w-14" />
        <div>
          <p className="text-3xl font-extrabold leading-tight">Birlikte öğreniyor,<br />birlikte güçleniyoruz.</p>
          <ul className="mt-8 space-y-3 text-white/90">
            {['60 dakikalık ücretsiz birebir etüt', 'Doğrulanmış gönüllü eğitmenler', 'Ücretsiz sınav hazırlık kitapları', 'Kurum denetiminde güvenli ortam'].map((m) => <li key={m} className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-[#7FD3AE]" aria-hidden />{m}</li>)}
          </ul>
        </div>
        <p className="text-sm text-white/70">Tüm bağlantılar TLS ile şifrelenir. Parolalar Argon2 ile korunur.</p>
      </div>
      <div className="flex items-start justify-center bg-zemin px-4 py-10 sm:px-8 lg:items-center">
        <div className={cx('w-full', genis ? 'max-w-2xl' : 'max-w-md')}>
          <Kart className="p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-lacivert">{baslik}</h1>
            {aciklama && <p className="mt-1 text-sm text-soluk">{aciklama}</p>}
            <div className="mt-6">{children}</div>
          </Kart>
        </div>
      </div>
    </div>
  );
}

function SifreGirdisi(p: any) {
  const [goster, setGoster] = useState(false);
  return (
    <div className="relative">
      <Girdi type={goster ? 'text' : 'password'} {...p} />
      <button type="button" onClick={() => setGoster(!goster)} className="absolute right-2 top-[34px] rounded-lg p-1.5 text-soluk hover:bg-zemin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil" aria-label={goster ? 'Şifreyi gizle' : 'Şifreyi göster'}>
        {goster ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

// ============================================================== GİRİŞ
export function Giris() {
  const { girisYap, kullanici, oturumDoldu, oturumDolduKapat } = useKimlik();
  const [params] = useSearchParams();
  const konum = useLocation();
  const yonlendir = useNavigate();
  const f = useForm({ eposta: '', sifre: '' });
  const [beklemede, setBeklemede] = useState<string | null>(null);
  useEffect(() => () => oturumDolduKapat(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const hedef = (rol: string) => {
    const y = params.get('yonlendir');
    return y && y.startsWith('/') && !y.startsWith('//') && (y.startsWith(ROL_YOLU[rol]) || y.startsWith('/etut/')) ? y : ROL_YOLU[rol];
  };
  if (kullanici) return <Navigate to={hedef(kullanici.rol)} replace />;
  return (
    <KimlikCercevesi baslik="Giriş Yap" aciklama="Hesabınıza e-posta adresiniz ve şifrenizle giriş yapın.">
      {oturumDoldu && <UyariKutusu ton="uyari" className="mb-4" baslik="Oturum süresi doldu">Güvenliğiniz için oturumunuz sonlandırıldı. Lütfen tekrar giriş yapın.</UyariKutusu>}
      {(konum.state as any)?.cikis && <UyariKutusu ton="basari" className="mb-4">Güvenli bir şekilde çıkış yaptınız.</UyariKutusu>}
      {beklemede && <UyariKutusu ton="uyari" className="mb-4" baslik="Hesap onayı bekleniyor">{beklemede}</UyariKutusu>}
      {f.genelHata && !beklemede && <UyariKutusu ton="hata" className="mb-4">{f.genelHata}</UyariKutusu>}
      <form noValidate className="space-y-4" onSubmit={(e: FormEvent) => {
        e.preventDefault(); setBeklemede(null);
        f.gonder(async () => {
          try {
            const k = await girisYap(f.d.eposta, f.d.sifre);
            yonlendir(hedef(k.rol), { replace: true });
          } catch (err) {
            if (err instanceof ApiHatasi && err.kod === 'HESAP_BEKLEMEDE') { setBeklemede(err.message); return; }
            throw err;
          }
        }, () => ({ eposta: f.d.eposta ? '' : 'E-posta adresinizi girin.', sifre: f.d.sifre ? '' : 'Şifrenizi girin.' }));
      }}>
        <Girdi etiket="E-posta" type="email" autoComplete="email" zorunlu {...f.alan('eposta')} />
        <SifreGirdisi etiket="Şifre" autoComplete="current-password" zorunlu {...f.alan('sifre')} />
        <div className="flex justify-end"><Link to="/sifremi-unuttum" className="text-sm font-semibold text-birincil-koyu hover:underline">Şifremi unuttum</Link></div>
        <Buton type="submit" tamGenislik boyut="lg" ikon={LogIn} yukleniyor={f.gonderiliyor}>Giriş Yap</Buton>
      </form>
      <p className="mt-6 text-center text-sm text-soluk">Hesabınız yok mu? <Link to="/kayit" className="font-semibold text-birincil-koyu hover:underline">Ücretsiz kayıt olun</Link></p>
    </KimlikCercevesi>
  );
}

// ============================================================== KAYIT – ROL SEÇİMİ
const ROLLER = [
  { yol: 'ogrenci', ikon: GraduationCap, baslik: 'Öğrenci', aciklama: 'Sevgi evinde kalıyor ve LGS/TYT/AYT’ye hazırlanıyorum.', not: 'Kurum onayı gerekir' },
  { yol: 'egitmen', ikon: Users, baslik: 'Gönüllü Eğitmen', aciklama: 'Üniversite öğrencisi, öğretmen veya akademisyenim; etüt vermek istiyorum.', not: 'Belge + adli sicil doğrulaması' },
  { yol: 'bagisci', ikon: BookHeart, baslik: 'Kitap Bağışçısı', aciklama: 'Çözümsüz/az çözülmüş sınav kitaplarımı paylaşmak istiyorum.', not: 'Anında etkin' },
  { yol: 'kurum', ikon: Building2, baslik: 'Kurum Yöneticisi', aciklama: 'Bir sevgi evi / çocuk evleri sitesinin yetkilisiyim.', not: 'Resmî kurum doğrulaması' },
];

export function KayitSecim() {
  return (
    <>
      <SayfaKahramani ust="Ücretsiz Kayıt" baslik="Gönüllü Akademi’ye katılın" aciklama="Size uygun hesap türünü seçin. Tüm hesaplar ücretsizdir." />
      <div className="mx-auto grid max-w-5xl gap-5 px-4 py-14 sm:grid-cols-2 sm:px-6">
        {ROLLER.map(({ yol, ikon: Ikon, baslik, aciklama, not }) => (
          <Link key={yol} to={`/kayit/${yol}`} className="group flex gap-4 rounded-2xl border border-kenar bg-white p-6 shadow-kart transition-all hover:border-birincil hover:shadow-yukselt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-acikmavi text-birincil group-hover:bg-birincil group-hover:text-white"><Ikon className="h-6 w-6" aria-hidden /></div>
            <div><h2 className="text-lg font-bold text-lacivert">{baslik}</h2><p className="mt-1 text-sm text-soluk">{aciklama}</p><p className="mt-3 text-xs font-semibold text-birincil-koyu">{not} →</p></div>
          </Link>
        ))}
        <p className="text-center text-sm text-soluk sm:col-span-2">Zaten hesabınız var mı? <Link to="/giris" className="font-semibold text-birincil-koyu hover:underline">Giriş yapın</Link></p>
      </div>
    </>
  );
}

function KayitTamam({ mesaj }: { mesaj: string }) {
  return (
    <div className="space-y-5 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-basari-zemin text-basari-metin"><CheckCircle2 className="h-8 w-8" aria-hidden /></div>
      <p className="text-metin" role="status">{mesaj}</p>
      <Buton to="/giris" tamGenislik>Giriş sayfasına git</Buton>
    </div>
  );
}

const sifreKontrol = (s: string) => (s.length < 10 ? 'Şifre en az 10 karakter olmalıdır.' : !/\d/.test(s) || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s) ? 'Şifre en az bir harf ve bir rakam içermelidir.' : '');
const SIFRE_IPUCU = 'En az 10 karakter; en az bir harf ve bir rakam.';
const KvkkMetni = () => <><Link to="/kvkk" target="_blank" className="font-semibold text-birincil-koyu underline">KVKK Aydınlatma Metni</Link>’ni ve <Link to="/kullanim-kosullari" target="_blank" className="font-semibold text-birincil-koyu underline">Kullanım Koşulları</Link>’nı okudum, kabul ediyorum.</>;

// ============================================================== KAYIT FORMLARI
export function Kayit() {
  const { rol } = useParams();
  if (rol === 'ogrenci') return <OgrenciKayit />;
  if (rol === 'egitmen') return <EgitmenKayit />;
  if (rol === 'bagisci') return <BagisciKayit />;
  if (rol === 'kurum') return <KurumKayit />;
  return <Navigate to="/kayit" replace />;
}

function OgrenciKayit() {
  const { veri } = useVeri<{ kurumlar: { kurum_id: number; kurum_adi: string; il_ilce: string }[] }>('/genel/kurumlar');
  const f = useForm({ ad: '', soyad: '', eposta: '', sifre: '', sinav_turu: '', sinif: '', kurum_id: '' });
  const [kvkk, setKvkk] = useState(false);
  const [tamam, setTamam] = useState<string | null>(null);
  const lgs = f.d.sinav_turu === 'LGS';
  const siniflar = f.d.sinav_turu ? (lgs ? SINIFLAR.slice(0, 4) : SINIFLAR.slice(4)) : SINIFLAR;
  return (
    <KimlikCercevesi baslik="Öğrenci Kaydı" aciklama="Hesabınız, bağlı olduğunuz kurumun yöneticisi onayladıktan sonra etkinleşir." genis>
      {tamam ? <KayitTamam mesaj={tamam} /> : (
        <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.gonder(async () => {
          const r = await api('/kimlik/kayit/ogrenci', { method: 'POST', govde: { ...f.d, kurum_id: Number(f.d.kurum_id), kvkk_onay: kvkk } });
          setTamam(r.mesaj);
        }, () => ({ ad: f.d.ad.trim().length < 2 ? 'Adınızı girin.' : '', soyad: f.d.soyad.trim().length < 2 ? 'Soyadınızı girin.' : '', eposta: /\S+@\S+\.\S+/.test(f.d.eposta) ? '' : 'Geçerli bir e-posta girin.', sifre: sifreKontrol(f.d.sifre), sinav_turu: f.d.sinav_turu ? '' : 'Sınav türü seçin.', sinif: f.d.sinif ? '' : 'Sınıf seçin.', kurum_id: f.d.kurum_id ? '' : 'Kurumunuzu seçin.', kvkk_onay: kvkk ? '' : 'Devam etmek için onaylamanız gerekir.' })); }}>
          {f.genelHata && <UyariKutusu ton="hata">{f.genelHata}</UyariKutusu>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Girdi etiket="Ad" autoComplete="given-name" zorunlu {...f.alan('ad')} />
            <Girdi etiket="Soyad" autoComplete="family-name" zorunlu ipucu="Diğer kullanıcılara yalnızca baş harfi gösterilir." {...f.alan('soyad')} />
          </div>
          <Girdi etiket="E-posta" type="email" autoComplete="email" zorunlu {...f.alan('eposta')} />
          <SifreGirdisi etiket="Şifre" autoComplete="new-password" zorunlu ipucu={SIFRE_IPUCU} {...f.alan('sifre')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Secim etiket="Sınav türü" zorunlu bosSecenek="Seçin" secenekler={['LGS', 'TYT', 'AYT']} {...f.alan('sinav_turu')} onChange={(e) => { f.setD((x) => ({ ...x, sinav_turu: e.target.value, sinif: '' })); f.setHatalar((h) => ({ ...h, sinav_turu: '' })); }} />
            <Secim etiket="Sınıf" zorunlu bosSecenek="Seçin" secenekler={siniflar} {...f.alan('sinif')} />
          </div>
          <Secim etiket="Bağlı olduğunuz sevgi evi kurumu" zorunlu bosSecenek={veri ? 'Kurum seçin' : 'Yükleniyor…'} secenekler={(veri?.kurumlar || []).map((k) => ({ deger: k.kurum_id, etiket: `${k.kurum_adi} – ${k.il_ilce}` }))} {...f.alan('kurum_id')} />
          <UyariKutusu ton="bilgi">Gizliliğin için T.C. kimlik numarası, telefon numarası veya ev adresi istemiyoruz.</UyariKutusu>
          <OnayKutusu etiket={<KvkkMetni />} checked={kvkk} onChange={(e) => setKvkk(e.target.checked)} hata={f.hatalar.kvkk_onay} />
          <Buton type="submit" tamGenislik boyut="lg" yukleniyor={f.gonderiliyor}>Kaydımı Oluştur</Buton>
          <p className="text-center text-sm"><Link to="/kayit" className="inline-flex items-center gap-1 font-semibold text-birincil-koyu"><ArrowLeft className="h-4 w-4" aria-hidden />Hesap türünü değiştir</Link></p>
        </form>
      )}
    </KimlikCercevesi>
  );
}

function DosyaSecici({ etiket, ipucu, dosya, degistir, hata, kabul = '.pdf,.jpg,.jpeg,.png' }: { etiket: string; ipucu: string; dosya: File | null; degistir: (f: File | null) => void; hata?: string; kabul?: string }) {
  const id = etiket.replace(/\W/g, '');
  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-medium text-metin">{etiket} <span className="text-hata-metin" aria-hidden>*</span></span>
      <label htmlFor={id} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-birincil hover:border-birincil', hata ? 'border-hata bg-hata-zemin/40' : dosya ? 'border-basari bg-basari-zemin/50' : 'border-kenar bg-zemin/50')}>
        {dosya ? <CheckCircle2 className="h-5 w-5 shrink-0 text-basari-metin" aria-hidden /> : <Upload className="h-5 w-5 shrink-0 text-birincil" aria-hidden />}
        <span className="min-w-0 flex-1 truncate">{dosya ? `${dosya.name} (${(dosya.size / 1024 / 1024).toFixed(2)} MB)` : 'Dosya seçin'}</span>
        <input id={id} type="file" accept={kabul} className="sr-only" aria-invalid={hata ? true : undefined} onChange={(e) => degistir(e.target.files?.[0] || null)} />
      </label>
      {hata ? <p className="text-xs font-medium text-hata-metin" role="alert">{hata}</p> : <p className="text-xs text-soluk">{ipucu}</p>}
    </div>
  );
}

const dosyaKontrol = (f: File | null, zorunluMesaj: string) => (!f ? zorunluMesaj : f.size > 5 * 1024 * 1024 ? 'Dosya en fazla 5 MB olabilir.' : !/\.(pdf|jpe?g|png)$/i.test(f.name) ? 'Yalnızca PDF, JPG veya PNG yükleyebilirsiniz.' : '');

function EgitmenKayit() {
  const f = useForm({ ad_soyad: '', eposta: '', sifre: '', universite_kurum: '', belge_turu: '', uzmanlik_alani: '', haftalik_musaitlik: '' });
  const [branslar, setBranslar] = useState<string[]>([]);
  const [seviyeler, setSeviyeler] = useState<string[]>([]);
  const [belge, setBelge] = useState<File | null>(null);
  const [sicil, setSicil] = useState<File | null>(null);
  const [beyan, setBeyan] = useState(false);
  const [kvkk, setKvkk] = useState(false);
  const [tamam, setTamam] = useState<string | null>(null);
  return (
    <KimlikCercevesi baslik="Gönüllü Eğitmen Başvurusu" aciklama="Belgeleriniz ve adli sicil kaydınız doğrulanmadan öğrencilere erişim verilmez." genis>
      {tamam ? <KayitTamam mesaj={tamam} /> : (
        <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); f.gonder(async () => {
          const form = new FormData();
          Object.entries(f.d).forEach(([k, v]) => form.append(k, v));
          form.append('branslar', JSON.stringify(branslar)); form.append('seviyeler', JSON.stringify(seviyeler));
          form.append('adli_sicil_beyan', String(beyan)); form.append('kvkk_onay', String(kvkk));
          if (belge) form.append('kimlik_belgesi', belge);
          if (sicil) form.append('adli_sicil', sicil);
          const r = await api('/kimlik/kayit/egitmen', { method: 'POST', form });
          setTamam(r.mesaj);
        }, () => ({
          ad_soyad: f.d.ad_soyad.trim().split(/\s+/).length < 2 ? 'Adınızı ve soyadınızı girin.' : '', eposta: /\S+@\S+\.\S+/.test(f.d.eposta) ? '' : 'Geçerli bir e-posta girin.', sifre: sifreKontrol(f.d.sifre),
          universite_kurum: f.d.universite_kurum.trim().length < 3 ? 'Üniversite veya kurumunuzu girin.' : '', belge_turu: f.d.belge_turu ? '' : 'Belge türü seçin.', uzmanlik_alani: f.d.uzmanlik_alani.trim().length < 3 ? 'Uzmanlık alanınızı girin.' : '',
          branslar: branslar.length ? (branslar.length > 6 ? 'En fazla 6 branş seçebilirsiniz.' : '') : 'En az bir branş seçin.', seviyeler: seviyeler.length ? '' : 'En az bir seviye seçin.', haftalik_musaitlik: f.d.haftalik_musaitlik.trim().length < 5 ? 'Haftalık müsaitliğinizi kısaca yazın.' : '',
          kimlik_belgesi: dosyaKontrol(belge, 'Belge yüklemelisiniz.'), adli_sicil: dosyaKontrol(sicil, 'Adli sicil kaydı yüklemelisiniz.'),
          adli_sicil_beyan: beyan ? '' : 'Beyanı onaylamalısınız.', kvkk_onay: kvkk ? '' : 'Devam etmek için onaylamanız gerekir.',
        })); }}>
          {f.genelHata && <UyariKutusu ton="hata">{f.genelHata}</UyariKutusu>}
          <fieldset className="space-y-4"><legend className="mb-1 text-sm font-bold uppercase tracking-wide text-birincil-koyu">Hesap bilgileri</legend>
            <Girdi etiket="Ad ve soyad" autoComplete="name" zorunlu {...f.alan('ad_soyad')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Girdi etiket="E-posta" type="email" autoComplete="email" zorunlu {...f.alan('eposta')} />
              <SifreGirdisi etiket="Şifre" autoComplete="new-password" zorunlu ipucu={SIFRE_IPUCU} {...f.alan('sifre')} />
            </div>
          </fieldset>
          <fieldset className="space-y-4"><legend className="mb-1 text-sm font-bold uppercase tracking-wide text-birincil-koyu">Akademik bilgiler</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Girdi etiket="Üniversite veya kurum" zorunlu placeholder="Örn. … Üniversitesi, Matematik Öğretmenliği" {...f.alan('universite_kurum')} />
              <Girdi etiket="Uzmanlık alanı" zorunlu placeholder="Örn. LGS matematik, problem çözme" {...f.alan('uzmanlik_alani')} />
            </div>
            <CipSecici etiket="Ders verebildiğiniz branşlar *" secenekler={BRANSLAR} secili={branslar} degistir={(s) => { setBranslar(s); f.setHatalar((h) => ({ ...h, branslar: '' })); }} hata={f.hatalar.branslar} />
            <CipSecici etiket="Destek verebildiğiniz seviyeler *" secenekler={['LGS', 'TYT', 'AYT']} secili={seviyeler} degistir={(s) => { setSeviyeler(s); f.setHatalar((h) => ({ ...h, seviyeler: '' })); }} hata={f.hatalar.seviyeler} />
            <MetinAlani etiket="Haftalık müsaitlik bilgileri" zorunlu placeholder="Örn. Hafta içi 18:00–21:00, cumartesi 10:00–14:00" ipucu="Onaylandıktan sonra panelinizden 60 dakikalık dilimler ekleyeceksiniz." {...f.alan('haftalik_musaitlik')} />
          </fieldset>
          <fieldset className="space-y-4"><legend className="mb-1 text-sm font-bold uppercase tracking-wide text-birincil-koyu">Doğrulama belgeleri</legend>
            <Secim etiket="Belge türü" zorunlu bosSecenek="Seçin" secenekler={[{ deger: 'ogrenci_belgesi', etiket: 'Üniversite öğrenci belgesi' }, { deger: 'ogretmenlik_kimligi', etiket: 'Öğretmenlik kimliği' }, { deger: 'akademisyen_kimligi', etiket: 'Akademisyen kimliği' }]} {...f.alan('belge_turu')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <DosyaSecici etiket="Öğrenci belgesi / öğretmenlik kimliği" ipucu="PDF, JPG veya PNG · en fazla 5 MB" dosya={belge} degistir={(x) => { setBelge(x); f.setHatalar((h) => ({ ...h, kimlik_belgesi: '' })); }} hata={f.hatalar.kimlik_belgesi} />
              <DosyaSecici etiket="Adli sicil kaydı (e-Devlet, barkodlu)" ipucu="PDF, JPG veya PNG · en fazla 5 MB" dosya={sicil} degistir={(x) => { setSicil(x); f.setHatalar((h) => ({ ...h, adli_sicil: '' })); }} hata={f.hatalar.adli_sicil} />
            </div>
            <p className="text-xs text-soluk">Belgeleriniz herkese açık olarak saklanmaz; yalnızca doğrulama yapan kurum yöneticileri görüntüleyebilir ve her görüntüleme kayıt altına alınır.</p>
          </fieldset>
          <OnayKutusu etiket="Adli sicil kaydımın doğru ve güncel olduğunu, çocuk koruma ilkelerine uyacağımı ve öğrencilerle yalnızca platform içinden iletişim kuracağımı beyan ederim." checked={beyan} onChange={(e) => setBeyan(e.target.checked)} hata={f.hatalar.adli_sicil_beyan} />
          <OnayKutusu etiket={<KvkkMetni />} checked={kvkk} onChange={(e) => setKvkk(e.target.checked)} hata={f.hatalar.kvkk_onay} />
          <Buton type="submit" tamGenislik boyut="lg" yukleniyor={f.gonderiliyor}>Başvurumu Gönder</Buton>
        </form>
      )}
    </KimlikCercevesi>
  );
}

function BagisciKayit() {
  const f = useForm({ ad_soyad: '', eposta: '', sifre: '', telefon: '', iletisim_notu: '' });
  const [kvkk, setKvkk] = useState(false);
  const [tamam, setTamam] = useState<string | null>(null);
  return (
    <KimlikCercevesi baslik="Kitap Bağışçısı Kaydı" aciklama="Çözümsüz veya az çözülmüş sınav kitaplarınızı ihtiyaç sahibi öğrencilerle buluşturun." genis>
      {tamam ? <KayitTamam mesaj={tamam} /> : (
        <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.gonder(async () => { setTamam((await api('/kimlik/kayit/bagisci', { method: 'POST', govde: { ...f.d, kvkk_onay: kvkk } })).mesaj); },
          () => ({ ad_soyad: f.d.ad_soyad.trim().split(/\s+/).length < 2 ? 'Adınızı ve soyadınızı girin.' : '', eposta: /\S+@\S+\.\S+/.test(f.d.eposta) ? '' : 'Geçerli bir e-posta girin.', sifre: sifreKontrol(f.d.sifre), kvkk_onay: kvkk ? '' : 'Devam etmek için onaylamanız gerekir.' })); }}>
          {f.genelHata && <UyariKutusu ton="hata">{f.genelHata}</UyariKutusu>}
          <Girdi etiket="Ad ve soyad" autoComplete="name" zorunlu {...f.alan('ad_soyad')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Girdi etiket="E-posta" type="email" autoComplete="email" zorunlu {...f.alan('eposta')} />
            <SifreGirdisi etiket="Şifre" autoComplete="new-password" zorunlu ipucu={SIFRE_IPUCU} {...f.alan('sifre')} />
          </div>
          <Girdi etiket="Telefon (isteğe bağlı)" type="tel" autoComplete="tel" placeholder="05XX XXX XX XX" ipucu="Özel tutulur; yalnızca teslimatı koordine eden kurum yöneticisi görür." {...f.alan('telefon')} />
          <MetinAlani etiket="İletişim notu (isteğe bağlı)" placeholder="Örn. hafta içi 18:00 sonrası ulaşılabilir" {...f.alan('iletisim_notu')} />
          <OnayKutusu etiket={<KvkkMetni />} checked={kvkk} onChange={(e) => setKvkk(e.target.checked)} hata={f.hatalar.kvkk_onay} />
          <Buton type="submit" tamGenislik boyut="lg" yukleniyor={f.gonderiliyor}>Hesabımı Oluştur</Buton>
        </form>
      )}
    </KimlikCercevesi>
  );
}

function KurumKayit() {
  const f = useForm({ kurum_adi: '', il_ilce: '', acik_adres: '', kurum_telefon: '', ad_soyad: '', eposta: '', sifre: '' });
  const [kvkk, setKvkk] = useState(false);
  const [tamam, setTamam] = useState<string | null>(null);
  return (
    <KimlikCercevesi baslik="Kurum Yöneticisi Başvurusu" aciklama="Kurum hesapları, resmî kurum doğrulaması tamamlandıktan sonra platform yöneticisi tarafından güvenli şekilde etkinleştirilir." genis>
      {tamam ? <KayitTamam mesaj={tamam} /> : (
        <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.gonder(async () => { setTamam((await api('/kimlik/kayit/kurum', { method: 'POST', govde: { ...f.d, kvkk_onay: kvkk } })).mesaj); },
          () => ({ kurum_adi: f.d.kurum_adi.trim().length < 5 ? 'Kurum adını girin.' : '', il_ilce: f.d.il_ilce.trim().length < 3 ? 'İl / ilçe girin.' : '', acik_adres: f.d.acik_adres.trim().length < 10 ? 'Kurum adresini girin.' : '', kurum_telefon: f.d.kurum_telefon.replace(/\D/g, '').length < 10 ? 'Geçerli bir kurum telefonu girin.' : '', ad_soyad: f.d.ad_soyad.trim().length < 5 ? 'Yetkili adı ve soyadını girin.' : '', eposta: /\S+@\S+\.\S+/.test(f.d.eposta) ? '' : 'Geçerli bir kurum e-postası girin.', sifre: sifreKontrol(f.d.sifre), kvkk_onay: kvkk ? '' : 'Devam etmek için onaylamanız gerekir.' })); }}>
          {f.genelHata && <UyariKutusu ton="hata">{f.genelHata}</UyariKutusu>}
          <fieldset className="space-y-4"><legend className="mb-1 text-sm font-bold uppercase tracking-wide text-birincil-koyu">Kurum bilgileri</legend>
            <Girdi etiket="Kurum adı" zorunlu placeholder="Örn. … Sevgi Evleri Sitesi" {...f.alan('kurum_adi')} />
            <div className="grid gap-4 sm:grid-cols-2"><Girdi etiket="İl / ilçe" zorunlu {...f.alan('il_ilce')} /><Girdi etiket="Kurum telefonu" type="tel" zorunlu {...f.alan('kurum_telefon')} /></div>
            <MetinAlani etiket="Kurum adresi" zorunlu ipucu="Yalnızca platform yönetimi ve kendi kurum yöneticileriniz görür." {...f.alan('acik_adres')} />
          </fieldset>
          <fieldset className="space-y-4"><legend className="mb-1 text-sm font-bold uppercase tracking-wide text-birincil-koyu">Yetkili bilgileri</legend>
            <Girdi etiket="Yetkili adı ve soyadı" zorunlu {...f.alan('ad_soyad')} />
            <div className="grid gap-4 sm:grid-cols-2"><Girdi etiket="Kurum e-posta adresi" type="email" zorunlu {...f.alan('eposta')} /><SifreGirdisi etiket="Şifre" autoComplete="new-password" zorunlu ipucu={SIFRE_IPUCU} {...f.alan('sifre')} /></div>
          </fieldset>
          <OnayKutusu etiket={<KvkkMetni />} checked={kvkk} onChange={(e) => setKvkk(e.target.checked)} hata={f.hatalar.kvkk_onay} />
          <Buton type="submit" tamGenislik boyut="lg" yukleniyor={f.gonderiliyor}>Başvuruyu Gönder</Buton>
        </form>
      )}
    </KimlikCercevesi>
  );
}

// ============================================================== ŞİFRE İŞLEMLERİ
export function SifremiUnuttum() {
  const f = useForm({ eposta: '' });
  const [mesaj, setMesaj] = useState<string | null>(null);
  return (
    <KimlikCercevesi baslik="Şifremi Unuttum" aciklama="Kayıtlı e-posta adresinizi girin; şifre sıfırlama bağlantısı gönderelim.">
      {mesaj ? <div className="space-y-4"><UyariKutusu ton="basari">{mesaj}</UyariKutusu><Buton to="/giris" varyant="cerceve" tamGenislik>Girişe dön</Buton></div> : (
        <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.gonder(async () => setMesaj((await api('/kimlik/sifremi-unuttum', { method: 'POST', govde: f.d })).mesaj), () => ({ eposta: /\S+@\S+\.\S+/.test(f.d.eposta) ? '' : 'Geçerli bir e-posta girin.' })); }}>
          {f.genelHata && <UyariKutusu ton="hata">{f.genelHata}</UyariKutusu>}
          <Girdi etiket="E-posta" type="email" autoComplete="email" zorunlu {...f.alan('eposta')} />
          <Buton type="submit" tamGenislik boyut="lg" ikon={Mail} yukleniyor={f.gonderiliyor}>Bağlantı Gönder</Buton>
          <p className="text-center text-sm"><Link to="/giris" className="font-semibold text-birincil-koyu hover:underline">Girişe dön</Link></p>
        </form>
      )}
    </KimlikCercevesi>
  );
}

export function SifreSifirla() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const f = useForm({ sifre: '', tekrar: '' });
  const toast = useToast();
  const yonlendir = useNavigate();
  return (
    <KimlikCercevesi baslik="Yeni Şifre Belirle" aciklama="Hesabınız için yeni bir şifre oluşturun.">
      {!token ? <UyariKutusu ton="hata">Sıfırlama bağlantısı geçersiz. Lütfen <Link to="/sifremi-unuttum" className="font-semibold underline">yeni bir bağlantı isteyin</Link>.</UyariKutusu> : (
        <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.gonder(async () => {
          const r = await api('/kimlik/sifre-sifirla', { method: 'POST', govde: { token, sifre: f.d.sifre } });
          toast.basari(r.mesaj); yonlendir('/giris', { replace: true });
        }, () => ({ sifre: sifreKontrol(f.d.sifre), tekrar: f.d.sifre === f.d.tekrar ? '' : 'Şifreler eşleşmiyor.' })); }}>
          {f.genelHata && <UyariKutusu ton="hata">{f.genelHata}</UyariKutusu>}
          <SifreGirdisi etiket="Yeni şifre" autoComplete="new-password" zorunlu ipucu={SIFRE_IPUCU} {...f.alan('sifre')} />
          <SifreGirdisi etiket="Yeni şifre (tekrar)" autoComplete="new-password" zorunlu {...f.alan('tekrar')} />
          <Buton type="submit" tamGenislik boyut="lg" ikon={KeyRound} yukleniyor={f.gonderiliyor}>Şifremi Güncelle</Buton>
        </form>
      )}
    </KimlikCercevesi>
  );
}

// ============================================================== İLETİŞİM
export function Iletisim() {
  const f = useForm({ ad_soyad: '', eposta: '', konu: '', mesaj: '' });
  const [kvkk, setKvkk] = useState(false);
  const [tamam, setTamam] = useState<string | null>(null);
  return (
    <>
      <SayfaKahramani ust="İletişim" baslik="Bize ulaşın" aciklama="Gönüllülük, kurum başvurusu, kitap bağışı veya platformla ilgili tüm sorularınız için formu doldurun." />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          {[[Building2, 'Kurumlar için', 'Sevgi evi / çocuk evleri siteleri, kurum başvuru formuyla platforma katılabilir.', '/kayit/kurum', 'Kurum başvurusu'], [Users, 'Gönüllüler için', 'Üniversite öğrencileri, öğretmenler ve akademisyenler başvurabilir.', '/kayit/egitmen', 'Gönüllü başvurusu'], [BookHeart, 'Bağışçılar için', 'Kitap bağışı yalnızca kitap olarak kabul edilir; nakdî bağış alınmaz.', '/kayit/bagisci', 'Bağışçı kaydı']].map(([I, b, a, to, e]: any) => (
            <Kart key={b} className="flex gap-4 p-5"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-acikmavi text-birincil"><I className="h-5 w-5" aria-hidden /></div><div><h2 className="font-bold text-lacivert">{b}</h2><p className="mt-1 text-sm text-soluk">{a}</p><Link to={to} className="mt-2 inline-block text-sm font-semibold text-birincil-koyu hover:underline">{e} →</Link></div></Kart>
          ))}
        </div>
        <Kart className="p-6 sm:p-8">
          <h2 className="mb-5 text-xl font-bold text-lacivert">İletişim formu</h2>
          {tamam ? <div className="space-y-4"><UyariKutusu ton="basari" baslik="Teşekkürler!">{tamam}</UyariKutusu><Buton varyant="cerceve" onClick={() => { setTamam(null); f.setD({ ad_soyad: '', eposta: '', konu: '', mesaj: '' }); setKvkk(false); }}>Yeni mesaj</Buton></div> : (
            <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.gonder(async () => setTamam((await api('/genel/iletisim', { method: 'POST', govde: { ...f.d, kvkk_onay: kvkk } })).mesaj),
              () => ({ ad_soyad: f.d.ad_soyad.trim().length < 3 ? 'Adınızı girin.' : '', eposta: /\S+@\S+\.\S+/.test(f.d.eposta) ? '' : 'Geçerli bir e-posta girin.', konu: f.d.konu.trim().length < 3 ? 'Konu girin.' : '', mesaj: f.d.mesaj.trim().length < 10 ? 'Mesajınız en az 10 karakter olmalıdır.' : '', kvkk_onay: kvkk ? '' : 'Onaylamanız gerekir.' })); }}>
              {f.genelHata && <UyariKutusu ton="hata">{f.genelHata}</UyariKutusu>}
              <div className="grid gap-4 sm:grid-cols-2"><Girdi etiket="Ad soyad" zorunlu autoComplete="name" {...f.alan('ad_soyad')} /><Girdi etiket="E-posta" type="email" zorunlu autoComplete="email" {...f.alan('eposta')} /></div>
              <Secim etiket="Konu" zorunlu bosSecenek="Seçin" secenekler={['Gönüllü eğitmenlik', 'Kurum başvurusu', 'Kitap bağışı', 'Öğrenci desteği', 'KVKK / kişisel veri talebi', 'Teknik sorun', 'Diğer']} {...f.alan('konu')} />
              <MetinAlani etiket="Mesajınız" zorunlu rows={5} {...f.alan('mesaj')} />
              <OnayKutusu etiket={<>Mesajıma yanıt verilebilmesi için verilerimin işlenmesine ilişkin <Link to="/kvkk" className="font-semibold text-birincil-koyu underline">KVKK metnini</Link> okudum.</>} checked={kvkk} onChange={(e) => setKvkk(e.target.checked)} hata={f.hatalar.kvkk_onay} />
              <Buton type="submit" ikon={Send} yukleniyor={f.gonderiliyor}>Gönder</Buton>
            </form>
          )}
        </Kart>
      </div>
    </>
  );
}

export { Logo };
