import { Link } from 'react-router-dom';
import {
  Search, HeartHandshake, UserPlus, CalendarCheck, Video, BookOpen, ShieldCheck, Lock, EyeOff, FileCheck2, MessageSquareOff,
  Scale, GraduationCap, Clock, Users, Star, ArrowRight, Sparkles, BookHeart, Building2, CheckCircle2, Mail, PenTool,
} from 'lucide-react';
import { HeroGorseli } from '../../components/layout/HeroGorseli';
import { Bolum, OzellikKarti, Adimlar, Akordeon } from '../../components/ortak/GenelBilesenler';
import { Buton, Rozet, Iskelet } from '../../components/ui';
import { useVeri } from '../../lib/useVeri';
import { useKimlik } from '../../context/Kimlik';
import { SSS } from '../../lib/sss';
import { KONDISYON } from '../../lib/bicim';
import type { Kitap } from '../../lib/tipler';

interface Istatistik { demo: boolean; aktif_egitmen: number; tamamlanan_etut: number; etut_saati: number; teslim_edilen_kitap: number; ortalama_puan: number | null; kurum_sayisi: number }

export default function AnaSayfa() {
  const { kullanici } = useKimlik();
  const { veri: ist, yukleniyor } = useVeri<Istatistik>('/genel/istatistikler');
  const { veri: kitaplar } = useVeri<{ kitaplar: Kitap[] }>('/kitaplar?sayfa=1');
  const egitmenBulYolu = kullanici?.rol === 'ogrenci' ? '/ogrenci/egitmen-bul' : '/giris?yonlendir=%2Fogrenci%2Fegitmen-bul';
  const veriYok = ist && ist.tamamlanan_etut === 0 && ist.aktif_egitmen === 0;

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-lacivert via-lacivert-acik to-birincil text-white">
        <div className="pointer-events-none absolute inset-0 opacity-[.07]" aria-hidden style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '28px 28px' }} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:px-8 lg:py-24">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-white ring-1 ring-white/20"><Sparkles className="h-4 w-4" aria-hidden />Birlikte öğreniyor, birlikte güçleniyoruz.</p>
            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-[58px]">Her Öğrenci İçin Eşit Bir Eğitim Fırsatı.</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/90">Gönüllü Akademi, sevgi evlerinde kalan öğrencileri gönüllü eğitmenlerle buluşturan, ücretsiz etüt ve sınav hazırlık kaynakları sunan güvenli bir eğitim dayanışma platformudur.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Buton to={egitmenBulYolu} varyant="beyaz" boyut="lg" ikon={Search}>Eğitmen Bul</Buton>
              <Buton to="/gonullu-egitmenler-icin" boyut="lg" ikon={HeartHandshake} className="bg-white/10 ring-1 ring-white/40 hover:bg-white/20">Gönüllü Ol</Buton>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/90">
              {['60 dakikalık birebir etüt', 'LGS · TYT · AYT', 'Tamamen ücretsiz', 'Kurum denetiminde güvenli ortam'].map((m) => (
                <li key={m} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#7FD3AE]" aria-hidden />{m}</li>
              ))}
            </ul>
          </div>
          <HeroGorseli className="mx-auto w-full max-w-[560px] drop-shadow-xl" />
        </div>
      </section>

      {/* 1. NEDİR */}
      <Bolum id="nedir" ust="Gönüllü Akademi Nedir?" baslik="Akademik desteğe ihtiyacı olan öğrencilerle, bilgisini paylaşmak isteyen gönüllüleri buluşturuyoruz." aciklama="Sevgi evlerinde kalan ve LGS, TYT, AYT sınavlarına hazırlanan öğrenciler; üniversite öğrencileri, öğretmenler ve akademisyenlerden oluşan doğrulanmış gönüllülerle birebir çevrim içi etüt yapar ve ücretsiz sınav hazırlık kitaplarına ulaşır.">
        <div className="grid gap-6 md:grid-cols-3">
          <OzellikKarti ikon={GraduationCap} baslik="Ücretsiz birebir etüt">Her biri 60 dakika süren, dijital beyaz tahta ve görüntülü görüşme destekli birebir çevrim içi etüt oturumları.</OzellikKarti>
          <OzellikKarti ikon={BookHeart} baslik="Ücretsiz kaynak paylaşımı" ton="yesil">Bağışçıların paylaştığı çözümsüz veya az çözülmüş sınav hazırlık kitapları, kurum koordinasyonunda öğrencilere ulaştırılır.</OzellikKarti>
          <OzellikKarti ikon={ShieldCheck} baslik="Denetlenebilir güvenli ortam" ton="lacivert">Kurum onaylı öğrenci hesapları, belge ve adli sicil doğrulamalı gönüllüler, filtrelenen mesajlar ve denetim kayıtları.</OzellikKarti>
        </div>
      </Bolum>

      {/* 2. NASIL ÇALIŞIR */}
      <section aria-labelledby="nasil-baslik" className="bg-zemin py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center">
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-birincil-koyu">Platform Nasıl Çalışır?</p>
            <h2 id="nasil-baslik" className="text-3xl font-extrabold tracking-tight text-lacivert sm:text-4xl">Dört adımda birebir etüt</h2>
          </div>
          <Adimlar adimlar={[
            { ikon: UserPlus, baslik: 'Kayıt ve kurum onayı', aciklama: 'Öğrenci kaydolur; bağlı olduğu sevgi evinin yöneticisi hesabı onaylar. Gönüllülerin belgeleri ve adli sicil kaydı doğrulanır.' },
            { ikon: Search, baslik: 'Eğitmen bul veya Hızlı Eşleş', aciklama: 'Branş, sınav türü, gün ve saate göre filtrele ya da tek tıkla sana en uygun gönüllü eğitmeni bul.' },
            { ikon: CalendarCheck, baslik: '60 dakikalık randevu', aciklama: 'Uygun saat dilimini seç, randevunu oluştur. Eğitmen onayladığında hem sana hem eğitmene bildirim gider.' },
            { ikon: Video, baslik: 'Canlı etüde katıl', aciklama: 'Görüntülü görüşme, anlık sohbet ve ortak dijital beyaz tahta ile çalış; etüt sonunda değerlendirmeni paylaş.' },
          ]} />
          <div className="mt-10 text-center"><Buton to="/nasil-calisir" varyant="cerceve" ikon={ArrowRight}>Ayrıntılı bilgi</Buton></div>
        </div>
      </section>

      {/* 3. ÖĞRENCİLER İÇİN */}
      <section aria-labelledby="ogr-baslik" className="py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-birincil-koyu">Öğrenciler İçin Akademik Destek</p>
            <h2 id="ogr-baslik" className="text-3xl font-extrabold tracking-tight text-lacivert sm:text-4xl">Sınava hazırlanırken yalnız değilsin.</h2>
            <p className="mt-4 text-lg leading-relaxed text-soluk">LGS, TYT ve AYT için matematikten edebiyata kadar ihtiyaç duyduğun derste destek al. Kişisel panelinde etüt saatlerini, yaklaşan derslerini ve aylık çalışma hedefini takip et.</p>
            <ul className="mt-6 space-y-3">
              {['Ayda en az 8 saat birebir etüt hedefi ve ilerleme grafiği', 'Hızlı Eşleş ile saniyeler içinde uygun eğitmen', 'Ücretsiz kitap talebi ve teslimat takibi', 'Yalnızca adının ve soyadının baş harfi görünür'].map((m) => (
                <li key={m} className="flex gap-3 text-metin"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-basari" aria-hidden />{m}</li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3"><Buton to="/kayit/ogrenci" ikon={UserPlus}>Öğrenci olarak kaydol</Buton><Buton to="/ogrenciler-icin" varyant="cerceve">Öğrenciler için</Buton></div>
          </div>
          <div className="rounded-3xl bg-acikmavi p-6 sm:p-8">
            <div className="rounded-2xl bg-white p-5 shadow-kart">
              <p className="text-lg font-bold text-lacivert">Hoş Geldin, Ediba!</p>
              <p className="text-sm text-soluk">Bugün öğrenmek ve gelişmek için güzel bir gün.</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[['Tamamlanan etüt saati', '12 sa', Clock], ['Yaklaşan ders', '3', CalendarCheck]].map(([e, d, I]: any) => (
                  <div key={e} className="rounded-xl border border-kenar p-3"><I className="mb-1 h-5 w-5 text-birincil" aria-hidden /><p className="text-xs text-soluk">{e}</p><p className="text-xl font-bold text-lacivert">{d}</p></div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-lacivert p-4 text-white">
                <div><p className="font-semibold">Hızlı Eşleş</p><p className="text-xs text-white/80">Matematik · LGS</p></div>
                <span className="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-lacivert">Eşleş</span>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-soluk">Öğrenci paneli önizlemesi (örnek görünüm)</p>
          </div>
        </div>
      </section>

      {/* 4. BİREBİR ETÜT */}
      <Bolum id="birebir" ust="Gönüllü Eğitmenlerle Birebir Etüt" baslik="Gerçek bir sınıf deneyimi, ekranın iki tarafında." aciklama="Canlı etüt odası; görüntülü ve sesli görüşme, anlık sohbet ve iki tarafın eş zamanlı çizebildiği dijital beyaz tahtadan oluşur. 60 dakikalık sayaç süreyi takip eder." className="bg-zemin">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <OzellikKarti ikon={Video} baslik="Görüntülü görüşme">Kamera ve mikrofon kontrolü; zayıf bağlantıda yalnızca ses ve tahta ile devam edebilme.</OzellikKarti>
          <OzellikKarti ikon={PenTool} baslik="Ortak beyaz tahta" ton="yesil">Kalem, silgi, çizgi, dikdörtgen, daire ve renk seçimi; çizimler iki tarafta anında görünür.</OzellikKarti>
          <OzellikKarti ikon={Clock} baslik="60:00 sayaç" ton="sari">Derse katıldığında geri sayım başlar; süre dolunca oturum otomatik tamamlanır.</OzellikKarti>
          <OzellikKarti ikon={Star} baslik="Değerlendirme" ton="lacivert">Her etüt sonunda öğrenci ve eğitmen ayrı ayrı 1–5 yıldız ve verimlilik puanı verir.</OzellikKarti>
        </div>
      </Bolum>

      {/* 5. KİTAPLAR */}
      <Bolum id="kitaplar" ust="Ücretsiz Sınav Hazırlık Kitapları" baslik="Bir kitabın ikinci hayatı, bir öğrencinin yeni başlangıcı." aciklama="Bağışçılar çözümsüz veya az çözülmüş kitaplarını kapak ve iç sayfa fotoğraflarıyla paylaşır; kurum onayından sonra öğrenciler ücretsiz talep eder.">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {!kitaplar && Array.from({ length: 6 }).map((_, i) => <Iskelet key={i} className="aspect-[3/4]" />)}
          {kitaplar?.kitaplar.slice(0, 6).map((k) => (
            <Link key={k.kitap_id} to="/kitap-paylasimi" className="group overflow-hidden rounded-2xl border border-kenar bg-white shadow-kart transition-shadow hover:shadow-yukselt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil">
              <img src={k.kapak || ''} alt={`${k.kitap_adi} kapak fotoğrafı`} loading="lazy" width={300} height={420} className="aspect-[3/4] w-full object-cover" />
              <div className="p-3"><p className="line-clamp-2 text-sm font-semibold text-lacivert">{k.kitap_adi}</p><p className="mt-1 text-xs text-soluk">{k.sinif_sinav_turu} · {KONDISYON[k.kondisyon_durumu]}</p></div>
            </Link>
          ))}
        </div>
        {kitaplar && kitaplar.kitaplar.length === 0 && <p className="text-center text-soluk">Henüz yayında kitap ilanı yok. İlk bağışı sen yapabilirsin!</p>}
        <div className="mt-10 flex flex-wrap justify-center gap-3"><Buton to="/kitap-paylasimi" ikon={BookOpen}>Kitapları incele</Buton><Buton to="/kayit/bagisci" varyant="cerceve">Kitap bağışla</Buton></div>
      </Bolum>

      {/* 6. GÜVENLİK */}
      <section aria-labelledby="guvenlik-baslik" className="bg-lacivert py-16 text-white sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center">
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-[#C9B6F7]">Güvenli Eğitim Ortamı</p>
            <h2 id="guvenlik-baslik" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Çocukların güvenliği her şeyden önce gelir.</h2>
            <p className="mt-4 text-lg text-white/85">Platform 18 yaş altındaki, devlet koruması altındaki çocuklara hizmet verdiği için güvenlik ve KVKK ilkeleri tasarımın merkezindedir.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              [Building2, 'Kurum onaylı hesaplar', 'Öğrenci hesapları yalnızca bağlı olduğu sevgi evinin yöneticisi onayladıktan sonra etkinleşir.'],
              [FileCheck2, 'Doğrulanmış gönüllüler', 'Öğrenci belgesi / öğretmenlik kimliği ve adli sicil kaydı doğrulanmadan hiçbir gönüllü öğrencilerle eşleşemez.'],
              [EyeOff, 'Gizlilik varsayılan', 'Telefon, T.C. kimlik numarası ve ikamet adresi toplanmaz; soyadlar yalnızca baş harfiyle gösterilir.'],
              [MessageSquareOff, 'Filtrelenen iletişim', 'Telefon numarası, e-posta, sosyal medya, bağlantı ve adres paylaşımı otomatik olarak engellenir.'],
              [ShieldCheck, 'Kurum denetimi', 'Etüt sohbetleri ve beyaz tahta kayıtları kurum yöneticisince incelenebilir; işlemler denetim kaydına alınır.'],
              [Lock, 'Şifreli ve güvenli', 'TLS 1.3 ile şifreli iletişim, Argon2 ile saklanan parolalar ve rol bazlı erişim kontrolü.'],
            ].map(([I, b, a]: any) => (
              <div key={b} className="rounded-2xl bg-white/[.06] p-6 ring-1 ring-white/10">
                <I className="mb-4 h-7 w-7 text-[#C9B6F7]" aria-hidden />
                <h3 className="font-bold">{b}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/80">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FIRSAT EŞİTLİĞİ */}
      <section aria-labelledby="esitlik-baslik" className="py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="order-2 grid grid-cols-2 gap-4 lg:order-1">
            {[[Scale, 'Eşit erişim', 'Ücretli dershane ve özel ders imkânına erişemeyen öğrenciler için nitelikli destek.'], [Users, 'Rol model', 'Üniversiteli gönüllülerle tanışmak, hedefleri somutlaştırır.'], [BookOpen, 'Kaynak paylaşımı', 'Kullanılmayan kitaplar ihtiyacı olan öğrencilerle buluşur.'], [HeartHandshake, 'Toplumsal dayanışma', 'Bilgisini paylaşan herkes bu değişimin bir parçası olur.']].map(([I, b, a]: any) => (
              <div key={b} className="rounded-2xl border border-kenar bg-white p-5 shadow-kart"><I className="mb-3 h-6 w-6 text-birincil" aria-hidden /><h3 className="font-bold text-lacivert">{b}</h3><p className="mt-1 text-sm text-soluk">{a}</p></div>
            ))}
          </div>
          <div className="order-1 lg:order-2">
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-birincil-koyu">Eğitimde Fırsat Eşitliği</p>
            <h2 id="esitlik-baslik" className="text-3xl font-extrabold tracking-tight text-lacivert sm:text-4xl">Başarı, imkânlara değil emeğe bağlı olmalı.</h2>
            <p className="mt-4 text-lg leading-relaxed text-soluk">Her öğrencinin hayalindeki liseye ya da üniversiteye ulaşma hakkı vardır. Gönüllü Akademi, akademik desteği ücretsiz ve erişilebilir kılarak bu hakkın hayata geçmesine katkıda bulunur.</p>
          </div>
        </div>
      </section>

      {/* 8. ETKİ GÖSTERGELERİ */}
      <section aria-labelledby="etki-baslik" className="bg-zemin py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-10 max-w-3xl text-center">
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-birincil-koyu">Başarı ve Etki Göstergeleri</p>
            <h2 id="etki-baslik" className="text-3xl font-extrabold tracking-tight text-lacivert sm:text-4xl">Birlikte oluşturduğumuz etki</h2>
            <p className="mt-3 text-soluk">Göstergeler platform veritabanından anlık olarak hesaplanır.</p>
            {ist?.demo && <div className="mt-4 flex justify-center"><Rozet ton="uyari" className="px-3 py-1 text-sm">Demo verisi – gerçek kullanım verisi değildir</Rozet></div>}
          </div>
          {veriYok ? (
            <p className="rounded-2xl border border-dashed border-kenar bg-white p-8 text-center text-soluk">Henüz tamamlanmış etüt verisi yok. İlk etütler tamamlandıkça göstergeler burada görünecek.</p>
          ) : (
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              {[
                ['Doğrulanmış gönüllü eğitmen', ist?.aktif_egitmen],
                ['Tamamlanan etüt', ist?.tamamlanan_etut],
                ['Toplam etüt saati', ist?.etut_saati],
                ['Ulaştırılan kitap', ist?.teslim_edilen_kitap],
                ['Öğrenci memnuniyeti (5 üzerinden)', ist?.ortalama_puan != null ? Number(ist.ortalama_puan).toFixed(1).replace('.', ',') : '–'],
              ].map(([e, d]) => (
                <div key={e as string} className="flex flex-col rounded-2xl border border-kenar bg-white p-6 text-center shadow-kart">
                  <dt className="order-2 mt-2 text-sm font-medium text-soluk">{e}</dt>
                  <dd className="order-1 text-3xl font-extrabold text-birincil sm:text-4xl">{yukleniyor ? <Iskelet className="mx-auto h-9 w-16" /> : d ?? '–'}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-6 text-center text-sm text-soluk">Hedeflerimiz: her öğrenci için ayda en az 8 saat birebir etüt · ilk 6 ayda 500 soru bankası · en az 4,5/5 memnuniyet</p>
        </div>
      </section>

      {/* 9. GÖNÜLLÜ DAVETİ */}
      <section aria-labelledby="davet-baslik" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-birincil to-lacivert px-6 py-14 text-center text-white sm:px-12">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10" aria-hidden />
            <HeartHandshake className="mx-auto mb-4 h-12 w-12" aria-hidden />
            <h2 id="davet-baslik" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Haftada bir saatin, bir öğrencinin geleceğini değiştirebilir.</h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-white/90">Üniversite öğrencisi, öğretmen ya da akademisyen misin? Gönüllü eğitmen ol, uzman olduğun derste birebir etüt ver. Kitaplarını paylaşmak istersen bağışçı olarak katıl.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Buton to="/kayit/egitmen" varyant="beyaz" boyut="lg" ikon={GraduationCap}>Gönüllü Eğitmen Ol</Buton>
              <Buton to="/kayit/bagisci" boyut="lg" ikon={BookHeart} className="bg-white/10 ring-1 ring-white/40 hover:bg-white/20">Kitap Bağışçısı Ol</Buton>
            </div>
          </div>
        </div>
      </section>

      {/* 10. SSS */}
      <Bolum id="sss" ust="Sıkça Sorulan Sorular" baslik="Merak ettikleriniz" className="bg-zemin">
        <div className="mx-auto max-w-3xl">
          <Akordeon sorular={SSS.slice(0, 6)} />
          <div className="mt-8 text-center"><Buton to="/sss" varyant="cerceve" ikon={ArrowRight}>Tüm soruları gör</Buton></div>
        </div>
      </Bolum>

      {/* 11. İLETİŞİM */}
      <section aria-labelledby="iletisim-baslik" className="py-16">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 rounded-3xl border border-kenar bg-acikmavi px-6 py-10 sm:flex-row sm:px-10">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-birincil"><Mail className="h-6 w-6" aria-hidden /></div>
            <div>
              <h2 id="iletisim-baslik" className="text-2xl font-bold text-lacivert">Sorunuz mu var? Kurum olarak katılmak mı istiyorsunuz?</h2>
              <p className="mt-1 text-soluk">İletişim formu üzerinden bize ulaşın; en kısa sürede dönüş yapalım.</p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2"><Buton to="/iletisim">İletişime geç</Buton><Buton to="/kayit/kurum" varyant="cerceve">Kurum başvurusu</Buton></div>
        </div>
      </section>
    </>
  );
}
