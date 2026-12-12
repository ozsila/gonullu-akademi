import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Target, Eye, HeartHandshake, ShieldCheck, Users, BookOpen, UserPlus, Search, CalendarCheck, Video, Star, Building2, FileCheck2,
  GraduationCap, Clock, MessageSquare, Bell, BookHeart, Truck, Camera, CheckCircle2, AlertTriangle, Sparkles, Ban, Layers,
} from 'lucide-react';
import { SayfaKahramani, Bolum, OzellikKarti, Adimlar, Akordeon } from '../../components/ortak/GenelBilesenler';
import { Buton, Girdi, cx } from '../../components/ui';
import { SSS } from '../../lib/sss';

// ============================================================== HAKKIMIZDA
export function Hakkimizda() {
  return (
    <>
      <SayfaKahramani ust="Hakkımızda" baslik="Eğitimde fırsat eşitliği için gönüllü bir dayanışma ağı" aciklama="Gönüllü Akademi; sevgi evlerinde kalan öğrencilerin sınavlara hazırlanırken ihtiyaç duyduğu akademik desteğe ücretsiz, güvenli ve düzenli biçimde ulaşabilmesi için tasarlanmış bir sosyal sorumluluk platformudur." />
      <Bolum baslik="Neden varız?" ust="Hikâyemiz" aciklama="Devlet koruması altındaki birçok öğrenci; özel ders, dershane veya güncel kaynaklara erişimde zorluk yaşar. Öte yandan üniversitelerde, okullarda ve akademide bilgisini paylaşmaya hazır binlerce gönüllü bulunur. Gönüllü Akademi bu iki tarafı, kurumların denetiminde güvenli bir dijital ortamda buluşturur.">
        <div className="grid gap-6 md:grid-cols-3">
          <OzellikKarti ikon={Target} baslik="Misyonumuz">Sevgi evlerindeki her öğrenciye; birebir etüt, nitelikli kaynak ve rol model gönüllülerle eşit bir eğitim fırsatı sunmak.</OzellikKarti>
          <OzellikKarti ikon={Eye} baslik="Vizyonumuz" ton="yesil">Ekonomik ve sosyal koşulların, hiçbir öğrencinin akademik hedeflerine ulaşmasının önünde engel olmadığı bir gelecek.</OzellikKarti>
          <OzellikKarti ikon={HeartHandshake} baslik="Değerlerimiz" ton="lacivert">Çocuğun üstün yararı, gönüllülük, gizlilik, şeffaflık, eşitlik ve sürdürülebilir dayanışma.</OzellikKarti>
        </div>
      </Bolum>
      <Bolum className="bg-zemin" ust="Paydaşlar" baslik="Platformdaki dört rol">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <OzellikKarti ikon={GraduationCap} baslik="Öğrenci">LGS, TYT, AYT’ye hazırlanan ve kurum onayıyla platforma katılan öğrenciler.</OzellikKarti>
          <OzellikKarti ikon={Users} baslik="Gönüllü Eğitmen" ton="yesil">Belgeleri ve adli sicil kaydı doğrulanmış üniversite öğrencileri, öğretmenler ve akademisyenler.</OzellikKarti>
          <OzellikKarti ikon={BookHeart} baslik="Kitap Bağışçısı" ton="sari">Çözümsüz veya az çözülmüş sınav kitaplarını paylaşan bireyler.</OzellikKarti>
          <OzellikKarti ikon={Building2} baslik="Kurum Yöneticisi" ton="lacivert">Öğrenci hesaplarını onaylayan, etütleri ve kitap teslimatını denetleyen sevgi evi sorumluları.</OzellikKarti>
        </div>
      </Bolum>
      <Bolum ust="Kapsam" baslik="Neleri yapmıyoruz?" aciklama="Platform tamamen ücretsiz ve gönüllülük esasına dayalıdır. Bu nedenle bazı özellikler bilinçli olarak kapsam dışında tutulmuştur.">
        <ul className="mx-auto grid max-w-4xl gap-3 sm:grid-cols-2">
          {['Ücretli üyelik, kredi kartı ödemesi veya sanal POS yoktur', 'Nakdî bağış kabul edilmez', 'Otomatik kargo entegrasyonu yoktur; teslimat kurumca koordine edilir', 'Yapay zekâ ile otomatik soru çözümü sunulmaz', 'Öğrenci ile gönüllü arasında platform dışı/kontrolsüz iletişime izin verilmez', 'Kitap satışı yapılmaz'].map((m) => (
            <li key={m} className="flex items-start gap-3 rounded-xl border border-kenar bg-white p-4 text-sm text-metin"><Ban className="mt-0.5 h-5 w-5 shrink-0 text-hata-metin" aria-hidden />{m}</li>
          ))}
        </ul>
      </Bolum>
    </>
  );
}

// ============================================================== NASIL ÇALIŞIR
export function NasilCalisir() {
  return (
    <>
      <SayfaKahramani ust="Nasıl Çalışır?" baslik="Kayıttan canlı etüde, şeffaf ve güvenli bir süreç" aciklama="Her adım; kurum onayı, belge doğrulaması ve denetim kayıtlarıyla desteklenir." />
      <Bolum ust="Öğrenciler" baslik="Öğrenci yolculuğu">
        <Adimlar adimlar={[
          { ikon: UserPlus, baslik: 'Kaydol', aciklama: 'Ad, soyad, e-posta, sınav türü, sınıf ve bağlı olduğun sevgi evini seç.' },
          { ikon: Building2, baslik: 'Kurum onayı', aciklama: 'Kurum yöneticin hesabını onayladığında giriş yapabilirsin; bu sırada bildirim alırsın.' },
          { ikon: Search, baslik: 'Eğitmen bul', aciklama: 'Filtrele ya da Hızlı Eşleş ile en uygun gönüllüyü bul, 60 dakikalık saat dilimini seç.' },
          { ikon: Video, baslik: 'Derse katıl', aciklama: 'Ders saatinde “Derse Katıl”a bas; 60:00 sayaç başlar. Etüt sonunda değerlendirme yap.' },
        ]} />
      </Bolum>
      <Bolum className="bg-zemin" ust="Gönüllü eğitmenler" baslik="Gönüllü yolculuğu">
        <Adimlar adimlar={[
          { ikon: FileCheck2, baslik: 'Başvur', aciklama: 'Öğrenci belgesi / öğretmenlik kimliği ve e-Devlet adli sicil kaydını yükle; branş ve seviyelerini seç.' },
          { ikon: ShieldCheck, baslik: 'Doğrulama', aciklama: 'Kurum yöneticileri belgelerini inceler. İki doğrulama tamamlanmadan öğrencilere erişim açılmaz.' },
          { ikon: CalendarCheck, baslik: 'Müsaitlik ekle', aciklama: 'Haftalık takvimine 60 dakikalık dilimler ekle; gelen randevu taleplerini onayla.' },
          { ikon: Star, baslik: 'Etüt ver', aciklama: 'Canlı etüt odasında ders ver, öğrenci geri bildirimlerini panelinden takip et.' },
        ]} />
      </Bolum>
      <Bolum ust="Kitap paylaşımı" baslik="Kitap bağışı ve teslimat">
        <Adimlar adimlar={[
          { ikon: Camera, baslik: 'İlan oluştur', aciklama: 'Bağışçı; kitap bilgisi, kondisyon ve zorunlu kapak + iç sayfa fotoğraflarıyla ilan açar.' },
          { ikon: CheckCircle2, baslik: 'Kurum incelemesi', aciklama: 'Yalnızca çözümsüz veya az çözülmüş kitaplar onaylanır ve yayına alınır.' },
          { ikon: BookOpen, baslik: 'Öğrenci talebi', aciklama: 'Öğrenci filtrelerle uygun kitabı bulur ve “Kitap İste” ile talep oluşturur.' },
          { ikon: Truck, baslik: 'Kurum koordinasyonu', aciklama: 'Kurum teslim noktasını onaylar; gönderim ve teslim durumları adım adım güncellenir.' },
        ]} />
      </Bolum>
    </>
  );
}

// ============================================================== ÖĞRENCİLER İÇİN
export function OgrencilerIcin() {
  return (
    <>
      <SayfaKahramani ust="Öğrenciler İçin" baslik="Hedeflerine giden yolda yanındayız" aciklama="LGS, TYT ve AYT hazırlığında ihtiyaç duyduğun her derste ücretsiz birebir etüt ve ücretsiz kaynak.">
        <Buton to="/kayit/ogrenci" varyant="beyaz" boyut="lg" ikon={UserPlus}>Öğrenci olarak kaydol</Buton>
        <Buton to="/giris" boyut="lg" className="bg-white/10 ring-1 ring-white/40 hover:bg-white/20">Giriş yap</Buton>
      </SayfaKahramani>
      <Bolum ust="Seni neler bekliyor?" baslik="Öğrenci panelindeki araçlar">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <OzellikKarti ikon={Sparkles} baslik="Hızlı Eşleş">Sınav türün ve seçtiğin derse göre en uygun gönüllü eğitmeni ve saatleri tek tıkla bul.</OzellikKarti>
          <OzellikKarti ikon={Search} baslik="Eğitmen Bul" ton="yesil">Branş, sınav türü, gün, saat aralığı ve müsaitliğe göre filtrele; kartlardan randevu oluştur.</OzellikKarti>
          <OzellikKarti ikon={Clock} baslik="Aylık çalışma hedefi" ton="sari">Ayda en az 8 saat birebir etüt hedefini grafikle takip et.</OzellikKarti>
          <OzellikKarti ikon={Video} baslik="Canlı etüt odası" ton="lacivert">Görüntülü görüşme, sohbet ve ortak beyaz tahta ile 60 dakikalık etüt.</OzellikKarti>
          <OzellikKarti ikon={BookOpen} baslik="Ücretsiz kitaplar">Kondisyonu ve iç sayfası görülebilen kitapları talep et, teslimatı takip et.</OzellikKarti>
          <OzellikKarti ikon={Bell} baslik="Bildirimler" ton="yesil">Randevu onayı, hatırlatmalar ve kitap teslimat durumları anında bildirim olarak gelir.</OzellikKarti>
        </div>
      </Bolum>
      <Bolum className="bg-zemin" ust="Güvenliğin" baslik="Bilgilerin korunur">
        <ul className="mx-auto grid max-w-4xl gap-3 sm:grid-cols-2">
          {['Telefon numarası, T.C. kimlik numarası ve ev adresi istenmez', 'Eğitmenler adını ve soyadının yalnızca baş harfini görür', 'Mesajlarda kişisel iletişim bilgisi paylaşımı engellenir', 'Etüt sohbetleri ve tahta kayıtları kurumunca denetlenebilir', 'Kitap teslimatında ev adresin bağışçıyla paylaşılmaz', 'Bir sorun yaşarsan kurum yöneticine hemen bildirebilirsin'].map((m) => (
            <li key={m} className="flex items-start gap-3 rounded-xl border border-kenar bg-white p-4 text-sm"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-basari" aria-hidden />{m}</li>
          ))}
        </ul>
      </Bolum>
    </>
  );
}

// ============================================================== GÖNÜLLÜ EĞİTMENLER İÇİN
export function GonulluEgitmenlerIcin() {
  return (
    <>
      <SayfaKahramani ust="Gönüllü Eğitmenler İçin" baslik="Bilgini paylaş, bir öğrencinin hayatına dokun" aciklama="Üniversite öğrencileri, öğretmenler ve akademisyenler; haftada birkaç saatlik gönüllülükle sevgi evlerindeki öğrencilere birebir etüt verebilir.">
        <Buton to="/kayit/egitmen" varyant="beyaz" boyut="lg" ikon={GraduationCap}>Gönüllü eğitmen başvurusu</Buton>
        <Buton to="/kayit/bagisci" boyut="lg" className="bg-white/10 ring-1 ring-white/40 hover:bg-white/20">Kitap bağışçısı ol</Buton>
      </SayfaKahramani>
      <Bolum ust="Kimler başvurabilir?" baslik="Başvuru koşulları">
        <div className="grid gap-6 md:grid-cols-3">
          <OzellikKarti ikon={GraduationCap} baslik="Kimlik/öğrenim belgesi">Üniversite öğrenci belgesi, öğretmenlik kimliği veya akademisyen kimliği (PDF, JPG, PNG; en fazla 5 MB).</OzellikKarti>
          <OzellikKarti ikon={FileCheck2} baslik="Adli sicil kaydı" ton="yesil">e-Devlet üzerinden alınmış, doğrulanabilir barkodlu güncel adli sicil kaydı.</OzellikKarti>
          <OzellikKarti ikon={Layers} baslik="Branş ve seviye" ton="sari">Ders verebildiğin branşlar, LGS/TYT/AYT seviyeleri ve haftalık müsaitlik bilgisi.</OzellikKarti>
        </div>
      </Bolum>
      <Bolum className="bg-zemin" ust="Gönüllü paneli" baslik="Seni neler bekliyor?">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <OzellikKarti ikon={CalendarCheck} baslik="Haftalık takvim">60 dakikalık dilimler ekle, haftalık tekrar oluştur, müsaitliğini güncelle.</OzellikKarti>
          <OzellikKarti ikon={Bell} baslik="Randevu yönetimi" ton="yesil">Talepleri onayla; zorunlu hallerde en az 6 saat önceden iptal et.</OzellikKarti>
          <OzellikKarti ikon={Video} baslik="Canlı etüt" ton="sari">Görüntülü görüşme, sohbet ve ortak beyaz tahta.</OzellikKarti>
          <OzellikKarti ikon={MessageSquare} baslik="Geri bildirim" ton="lacivert">Öğrenci değerlendirmelerini ve ortalama memnuniyetini gör.</OzellikKarti>
        </div>
      </Bolum>
      <Bolum ust="Etik ilkeler" baslik="Çocuk koruma taahhüdü">
        <ul className="mx-auto max-w-3xl space-y-3">
          {['Öğrencilerle yalnızca platform içinden iletişim kurarım; kişisel iletişim bilgisi istemem veya paylaşmam.', 'Öğrencinin kişisel hayatına dair bilgi talep etmem; yalnızca akademik destek veririm.', 'Etütleri zamanında başlatır, iptal gerekirse en az 6 saat önceden bildiririm.', 'Uygunsuz bir durumla karşılaşırsam kurum yöneticisine bildiririm.'].map((m) => (
            <li key={m} className="flex gap-3 rounded-xl border border-kenar bg-white p-4 text-sm"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-birincil" aria-hidden />{m}</li>
          ))}
        </ul>
      </Bolum>
    </>
  );
}

// ============================================================== SSS
export function SSSSayfasi() {
  const [ara, setAra] = useState('');
  const [kategori, setKategori] = useState('Tümü');
  const kategoriler = ['Tümü', ...new Set(SSS.map((s) => s.kategori))];
  const liste = useMemo(() => SSS.filter((s) => (kategori === 'Tümü' || s.kategori === kategori) && (s.soru + s.cevap).toLocaleLowerCase('tr').includes(ara.toLocaleLowerCase('tr'))), [ara, kategori]);
  return (
    <>
      <SayfaKahramani ust="Sıkça Sorulan Sorular" baslik="Size nasıl yardımcı olabiliriz?" />
      <section className="py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Girdi etiket="Sorularda ara" placeholder="Örn. iptal, kitap, güvenlik…" value={ara} onChange={(e) => setAra(e.target.value)} type="search" />
          <div className="my-6 flex flex-wrap gap-2" role="group" aria-label="Kategori">
            {kategoriler.map((k) => <button key={k} aria-pressed={kategori === k} onClick={() => setKategori(k)} className={cx('rounded-full border px-4 py-1.5 text-sm font-semibold', kategori === k ? 'border-birincil bg-birincil text-white' : 'border-kenar bg-white text-metin hover:border-birincil')}>{k}</button>)}
          </div>
          {liste.length ? <Akordeon key={kategori + ara} sorular={liste} /> : <p className="rounded-2xl border border-dashed border-kenar p-8 text-center text-soluk">Aramanızla eşleşen soru bulunamadı. <Link to="/iletisim" className="font-semibold text-birincil-koyu underline">Bize sorun</Link>.</p>}
        </div>
      </section>
    </>
  );
}

// ============================================================== YASAL METİNLER
function Metin({ baslik, guncelleme, children }: { baslik: string; guncelleme: string; children: ReactNode }) {
  return (
    <>
      <SayfaKahramani baslik={baslik} aciklama={`Son güncelleme: ${guncelleme}`} />
      <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6 [&_h2]:mb-3 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-lacivert [&_li]:mb-1.5 [&_p]:mb-4 [&_p]:leading-relaxed [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 text-metin">
        {children}
      </article>
    </>
  );
}

export function Kvkk() {
  return (
    <Metin baslik="Gizlilik ve KVKK Politikası" guncelleme="Aralık 2026">
      <div className="mb-8 flex gap-3 rounded-xl border border-uyari/40 bg-uyari-zemin p-4 text-sm"><AlertTriangle className="h-5 w-5 shrink-0 text-uyari-metin" aria-hidden /><p className="!mb-0">Bu metin, platformun uyguladığı teknik ve idari tedbirleri açıklayan bir şablondur. Canlı kullanıma geçmeden önce veri sorumlusu bilgileri ve hukuki dayanaklar bir hukuk danışmanı tarafından gözden geçirilmelidir.</p></div>
      <h2>1. Veri sorumlusu</h2>
      <p>6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında veri sorumlusu, Gönüllü Akademi platformunu işleten kuruluştur. Öğrencilere ilişkin veriler, öğrencinin bağlı olduğu sevgi evi kurumunun onayı ve koordinasyonuyla işlenir.</p>
      <h2>2. İşlenen veriler ve veri minimizasyonu</h2>
      <ul>
        <li><strong>Öğrenciler:</strong> ad, soyad, e-posta, sınav türü, sınıf, bağlı olunan kurum, etüt ve kitap talebi kayıtları. <strong>T.C. kimlik numarası, telefon numarası ve ikamet adresi toplanmaz.</strong></li>
        <li><strong>Gönüllü eğitmenler:</strong> ad soyad, e-posta, üniversite/kurum, uzmanlık, branş ve seviyeler, müsaitlik, doğrulama belgeleri ve adli sicil kaydı.</li>
        <li><strong>Bağışçılar:</strong> ad soyad, e-posta, isteğe bağlı telefon (yalnızca teslimat koordinasyonu için kurum yöneticisine görünür).</li>
        <li><strong>Kurum yöneticileri:</strong> kurum bilgileri, yetkili ad soyad ve kurum e-postası.</li>
        <li><strong>Güvenlik kayıtları:</strong> giriş denemeleri, işlem kayıtları ve IP adresi.</li>
      </ul>
      <h2>3. İşleme amaçları</h2>
      <p>Hesap oluşturma ve kurum onayı, gönüllü doğrulaması, etüt eşleştirmesi ve randevu yönetimi, canlı etüt hizmeti, kitap bağışı ve teslimat koordinasyonu, çocukların korunmasına yönelik denetim ve platform güvenliği.</p>
      <h2>4. Çocukların korunmasına yönelik tedbirler</h2>
      <ul>
        <li>Öğrenci soyadları diğer kullanıcılara yalnızca baş harfiyle gösterilir (ör. “Ediba U.”).</li>
        <li>Mesajlarda telefon, e-posta, sosyal medya, bağlantı ve adres paylaşımı otomatik olarak engellenir; engellenen denemeler denetim kaydına alınır.</li>
        <li>Canlı etütlerde ses ve görüntü <strong>kaydedilmez</strong>; sohbet ve dijital beyaz tahta içerikleri kaydedilir ve öğrencinin kurum yöneticisi tarafından incelenebilir.</li>
        <li>Kurum yöneticisi devam eden etütleri sohbet ve tahta üzerinden gözlemleyebilir; gözlemci bağlandığında katılımcılara gösterilir.</li>
        <li>Gönüllüler, belge ve adli sicil doğrulaması tamamlanmadan öğrencilere erişemez.</li>
      </ul>
      <h2>5. Saklama süreleri</h2>
      <ul>
        <li>Platform içi mesajlar ve etüt sohbetleri: 1 yıl</li>
        <li>Denetim (log) kayıtları: 2 yıl</li>
        <li>Okunmuş bildirimler: 6 ay · İletişim formu mesajları: 1 yıl</li>
      </ul>
      <p>Süresi dolan kayıtlar otomatik olarak silinir. Hesap kapatma taleplerinde yasal saklama yükümlülükleri saklı kalmak kaydıyla veriler silinir veya anonimleştirilir.</p>
      <h2>6. Güvenlik</h2>
      <p>Tüm veri iletişimi TLS 1.3 ile şifrelenir. Parolalar Argon2id algoritmasıyla özetlenerek saklanır; düz metin olarak hiçbir zaman tutulmaz. Oturumlar httpOnly çerezde tutulan, süreli JWT ile yönetilir. Rol bazlı erişim kontrolü, hız sınırlama, dosya türü ve boyutu doğrulaması uygulanır. Doğrulama belgeleri herkese açık sunulmaz.</p>
      <h2>7. Aktarım</h2>
      <p>Kişisel veriler reklam veya pazarlama amacıyla üçüncü kişilere aktarılmaz. Görüntülü görüşmeler mümkün olduğunda katılımcılar arasında uçtan uca (WebRTC, DTLS-SRTP) şifreli olarak kurulur.</p>
      <h2>8. Haklarınız</h2>
      <p>KVKK’nın 11. maddesi uyarınca verilerinizin işlenip işlenmediğini öğrenme, düzeltilmesini veya silinmesini isteme ve itiraz etme haklarına sahipsiniz. Başvurularınızı <Link to="/iletisim" className="font-semibold text-birincil-koyu underline">iletişim formu</Link> üzerinden iletebilirsiniz. 18 yaş altı kullanıcılar adına başvurular bağlı oldukları kurum aracılığıyla yapılır.</p>
    </Metin>
  );
}

export function KullanimKosullari() {
  return (
    <Metin baslik="Kullanım Koşulları" guncelleme="Aralık 2026">
      <h2>1. Hizmetin niteliği</h2>
      <p>Gönüllü Akademi, ücretsiz ve gönüllülük esasına dayalı bir eğitim dayanışma platformudur. Platformda ücretli üyelik, ödeme, nakdî bağış veya kitap satışı bulunmaz.</p>
      <h2>2. Hesaplar</h2>
      <ul>
        <li>Öğrenci hesapları kurum yöneticisinin onayıyla, gönüllü eğitmen hesapları belge ve adli sicil doğrulamasıyla, kurum yöneticisi hesapları resmî kurum doğrulamasıyla etkinleşir.</li>
        <li>Hesap bilgilerinizin gizliliğinden siz sorumlusunuz; şifrenizi kimseyle paylaşmayın.</li>
      </ul>
      <h2>3. Etüt kuralları</h2>
      <ul>
        <li>Her etüt 60 dakikadır; derse planlanan saatten en erken 15 dakika önce, en geç 30 dakika sonra katılınabilir.</li>
        <li>Gönüllü eğitmenler onaylanmış randevuları en az 6 saat önceden iptal edebilir.</li>
        <li>Aynı saat dilimine yalnızca bir öğrenci rezervasyon yapabilir.</li>
      </ul>
      <h2>4. İletişim ve davranış</h2>
      <ul>
        <li>Tüm iletişim platform içinde kalmalıdır. Kişisel iletişim bilgisi paylaşımı yasaktır ve otomatik olarak engellenir.</li>
        <li>Saygısız, ayrımcı, uygunsuz içerik ve davranışlar hesabın askıya alınmasına neden olur.</li>
      </ul>
      <h2>5. Kitap bağışları</h2>
      <p>Yalnızca çözümsüz veya az çözülmüş kitaplar kabul edilir; kapak ve iç sayfa fotoğrafları zorunludur. Teslimat, kurum sorumlusunun koordinasyonunda fiziksel olarak yapılır.</p>
      <h2>6. Değişiklikler</h2>
      <p>Bu koşullar güncellenebilir; önemli değişiklikler platform üzerinden duyurulur.</p>
    </Metin>
  );
}
