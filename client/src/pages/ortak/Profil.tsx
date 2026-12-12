import { useState, type FormEvent } from 'react';
import { KeyRound, Save, ShieldCheck, Building2, Mail, Calendar } from 'lucide-react';
import { Avatar, Buton, Kart, SayfaBasligi, Girdi, MetinAlani, CipSecici, Rozet, UyariKutusu } from '../../components/ui';
import { api, ApiHatasi, hataMesaji } from '../../lib/api';
import { useKimlik } from '../../context/Kimlik';
import { useToast } from '../../context/Bildirimler';
import { DOGRULAMA, HESAP_DURUMU, ROL_ADI, BELGE_TURU, tarih } from '../../lib/bicim';

const BRANSLAR = ['Matematik', 'Türkçe', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Edebiyat', 'Fen Bilimleri', 'İngilizce', 'Felsefe', 'Din Kültürü', 'İnkılap Tarihi'];
const basHarf = (ad: string) => ad.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toLocaleUpperCase('tr-TR');

function ProfilFormu() {
  const { kullanici, yenile } = useKimlik();
  const toast = useToast();
  const p = kullanici?.profil || {};
  const [f, setF] = useState({
    ad_soyad: kullanici?.ad_soyad || '', telefon: p.telefon || '', iletisim_notu: p.iletisim_notu || '',
    uzmanlik_alani: p.uzmanlik_alani || '', tanitim: p.tanitim || '', haftalik_musaitlik: p.haftalik_musaitlik || '',
    branslar: (p.branslar || []) as string[], seviyeler: (p.seviyeler || []) as string[],
  });
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [kaydediliyor, setKaydediliyor] = useState(false);
  if (!kullanici) return null;
  const rol = kullanici.rol;
  if (rol === 'ogrenci') return <UyariKutusu>Öğrenci profil bilgilerin (ad, sınıf, sınav türü, kurum) güvenliğin için yalnızca kurum yöneticin tarafından güncellenebilir. Bir değişiklik gerekiyorsa sevgi evi sorumlunla konuş.</UyariKutusu>;
  const ayarla = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const kaydet = async (e: FormEvent) => {
    e.preventDefault(); setHatalar({}); setKaydediliyor(true);
    const govde = rol === 'egitmen' ? { uzmanlik_alani: f.uzmanlik_alani, tanitim: f.tanitim, haftalik_musaitlik: f.haftalik_musaitlik, branslar: f.branslar, seviyeler: f.seviyeler }
      : rol === 'bagisci' ? { ad_soyad: f.ad_soyad, telefon: f.telefon, iletisim_notu: f.iletisim_notu } : { ad_soyad: f.ad_soyad };
    try { toast.basari((await api<{ mesaj: string }>('/profil', { method: 'PATCH', govde })).mesaj); await yenile(); }
    catch (er) { if (er instanceof ApiHatasi && er.alanlar) setHatalar(er.alanlar); toast.hata(hataMesaji(er)); }
    finally { setKaydediliyor(false); }
  };

  return (
    <form onSubmit={kaydet} noValidate className="space-y-4">
      {rol !== 'egitmen' && <Girdi etiket="Ad soyad" zorunlu value={f.ad_soyad} onChange={ayarla('ad_soyad')} hata={hatalar.ad_soyad} autoComplete="name" />}
      {rol === 'bagisci' && (<>
        <Girdi etiket="Cep telefonu (isteğe bağlı)" type="tel" value={f.telefon} onChange={ayarla('telefon')} hata={hatalar.telefon} ipucu="Yalnızca teslimat koordinasyonu için kurum yöneticisi görebilir; öğrencilere gösterilmez." autoComplete="tel" />
        <MetinAlani etiket="İletişim notu (isteğe bağlı)" rows={3} value={f.iletisim_notu} onChange={ayarla('iletisim_notu')} hata={hatalar.iletisim_notu} />
      </>)}
      {rol === 'egitmen' && (<>
        <Girdi etiket="Uzmanlık alanı" zorunlu value={f.uzmanlik_alani} onChange={ayarla('uzmanlik_alani')} hata={hatalar.uzmanlik_alani} />
        <CipSecici etiket="Verdiğiniz dersler" secenekler={BRANSLAR} secili={f.branslar} degistir={(s) => setF({ ...f, branslar: s })} hata={hatalar.branslar} />
        <CipSecici etiket="Sınav türleri" secenekler={['LGS', 'TYT', 'AYT']} secili={f.seviyeler} degistir={(s) => setF({ ...f, seviyeler: s })} hata={hatalar.seviyeler} />
        <MetinAlani etiket="Kısa tanıtım (öğrencilere gösterilir)" rows={3} maxLength={600} value={f.tanitim} onChange={ayarla('tanitim')} hata={hatalar.tanitim} ipucu="Telefon, e-posta veya sosyal medya bilgisi eklemeyin." />
        <MetinAlani etiket="Genel haftalık müsaitlik notu" rows={2} maxLength={500} value={f.haftalik_musaitlik} onChange={ayarla('haftalik_musaitlik')} hata={hatalar.haftalik_musaitlik} />
      </>)}
      <Buton type="submit" ikon={Save} yukleniyor={kaydediliyor}>Değişiklikleri kaydet</Buton>
    </form>
  );
}

function SifreDegistir() {
  const toast = useToast();
  const [f, setF] = useState({ mevcut_sifre: '', yeni_sifre: '', tekrar: '' });
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [yukleniyor, setYukleniyor] = useState(false);
  const gonder = async (e: FormEvent) => {
    e.preventDefault();
    if (f.yeni_sifre !== f.tekrar) { setHatalar({ tekrar: 'Şifreler eşleşmiyor.' }); return; }
    setHatalar({}); setYukleniyor(true);
    try { toast.basari((await api<{ mesaj: string }>('/kimlik/sifre-degistir', { method: 'POST', govde: { mevcut_sifre: f.mevcut_sifre, yeni_sifre: f.yeni_sifre } })).mesaj); setF({ mevcut_sifre: '', yeni_sifre: '', tekrar: '' }); }
    catch (er) { if (er instanceof ApiHatasi && er.alanlar) setHatalar(er.alanlar); else toast.hata(hataMesaji(er)); }
    finally { setYukleniyor(false); }
  };
  return (
    <form onSubmit={gonder} noValidate className="space-y-4">
      <Girdi etiket="Mevcut şifre" type="password" autoComplete="current-password" value={f.mevcut_sifre} onChange={(e) => setF({ ...f, mevcut_sifre: e.target.value })} hata={hatalar.mevcut_sifre} zorunlu />
      <Girdi etiket="Yeni şifre" type="password" autoComplete="new-password" value={f.yeni_sifre} onChange={(e) => setF({ ...f, yeni_sifre: e.target.value })} hata={hatalar.yeni_sifre} ipucu="En az 10 karakter; en az bir harf ve bir rakam içermeli." zorunlu />
      <Girdi etiket="Yeni şifre (tekrar)" type="password" autoComplete="new-password" value={f.tekrar} onChange={(e) => setF({ ...f, tekrar: e.target.value })} hata={hatalar.tekrar} zorunlu />
      <Buton type="submit" ikon={KeyRound} yukleniyor={yukleniyor} varyant="cerceve">Şifreyi değiştir</Buton>
      <p className="text-xs text-soluk">Şifre değiştiğinde diğer cihazlardaki açık oturumlar kapanır.</p>
    </form>
  );
}

export default function Profil() {
  const { kullanici } = useKimlik();
  if (!kullanici) return null;
  const p = kullanici.profil || {};
  const hd = HESAP_DURUMU[kullanici.hesap_durumu];
  return (
    <div>
      <SayfaBasligi baslik="Profilim" aciklama="Hesap bilgileriniz ve güvenlik ayarlarınız." />
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <Kart className="h-fit p-6">
          <div className="flex flex-col items-center text-center">
            <Avatar harfler={basHarf(kullanici.ad_soyad)} boyut="xl" />
            <h2 className="mt-3 text-xl font-bold text-lacivert">{kullanici.rol === 'ogrenci' ? kullanici.gorunen_ad : kullanici.ad_soyad}</h2>
            <p className="text-sm text-soluk">{ROL_ADI[kullanici.rol]}</p>
            <div className="mt-2">{hd && <Rozet ton={hd.ton}>{hd.etiket}</Rozet>}</div>
          </div>
          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex gap-3"><dt><Mail className="h-4 w-4 shrink-0 text-soluk" aria-hidden /><span className="sr-only">E-posta</span></dt><dd className="break-all">{kullanici.eposta}</dd></div>
            {kullanici.kurum && <div className="flex gap-3"><dt><Building2 className="h-4 w-4 shrink-0 text-soluk" aria-hidden /><span className="sr-only">Kurum</span></dt><dd>{kullanici.kurum.kurum_adi} · {kullanici.kurum.il_ilce}</dd></div>}
            <div className="flex gap-3"><dt><Calendar className="h-4 w-4 shrink-0 text-soluk" aria-hidden /><span className="sr-only">Kayıt tarihi</span></dt><dd>Kayıt: {tarih(kullanici.olusturma_tarihi)}</dd></div>
            {kullanici.rol === 'ogrenci' && <div className="rounded-xl bg-zemin p-3"><dt className="text-xs text-soluk">Sınav / sınıf</dt><dd className="font-semibold">{p.sinav_turu} · {p.sinif}</dd></div>}
          </dl>
          {kullanici.rol === 'egitmen' && (
            <div className="mt-5 space-y-2 border-t border-kenar pt-5 text-sm">
              <h3 className="flex items-center gap-2 font-bold text-lacivert"><ShieldCheck className="h-4 w-4" aria-hidden />Doğrulama durumu</h3>
              <p className="text-soluk">{BELGE_TURU[p.belge_turu] || p.belge_turu} · {p.universite_kurum}</p>
              <div className="flex items-center justify-between"><span>Belge doğrulaması</span><Rozet ton={DOGRULAMA[p.belge_dogrulama]?.ton}>{DOGRULAMA[p.belge_dogrulama]?.etiket}</Rozet></div>
              <div className="flex items-center justify-between"><span>Adli sicil kaydı</span><Rozet ton={DOGRULAMA[p.adli_sicil_durumu]?.ton}>{DOGRULAMA[p.adli_sicil_durumu]?.etiket}</Rozet></div>
            </div>
          )}
        </Kart>
        <div className="space-y-6">
          <Kart className="p-6"><h2 className="mb-4 text-lg font-bold text-lacivert">Profil bilgileri</h2><ProfilFormu /></Kart>
          <Kart className="p-6"><h2 className="mb-4 text-lg font-bold text-lacivert">Şifre değiştir</h2><SifreDegistir /></Kart>
        </div>
      </div>
    </div>
  );
}
