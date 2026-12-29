# Gönüllü Akademi – Güvenlik Politikası

**Son güncelleme:** 29 Aralık 2026 · **Sorumlu:** Özlem Sıla Yazıcı (proje sahibi ve teknik koordinatör)

> ⚠️ **Gerçek güvenlik durumu (özet):** Bu belge **"sistem güvenlidir" demez.** Aşağıda uygulanmış ve test edilmiş önlemler, **bilinen riskler** ve **henüz doğrulanmamış alanlar** ayrı ayrı yazılmıştır. Platform henüz yayında değildir. Bağımsız bir güvenlik testi (sızma testi) yapılmamıştır. Gerçek çocuk verisiyle kullanılmadan önce [§12](#12-gerçek-güvenlik-durumu) ve [§13](#13-bilinen-riskler-ve-açık-kararlar) maddeleri ele alınmalıdır.

Bu belgedeki kurallar [RULES.md](RULES.md)'nin parçasıdır ve **zorunludur**.

---

## 1. Politika

1. **Veri en aza indirilir:** Bir bilgi işlevsel olarak gerekmiyorsa toplanmaz.
2. **Çocuk verisi en yüksek koruma düzeyindedir.** Şüphede kalındığında daha kısıtlayıcı seçenek uygulanır.
3. **Varsayılan reddet:** Her uç nokta rol ve sahiplik denetimi yapar. İzin açıkça verilmedikçe erişim yoktur.
4. **Savunma katmanlıdır:** Kural hem arayüzde, hem API'de, hem de mümkünse veritabanı kısıtıyla uygulanır.
5. **Güvenlik iddiası kanıt ister:** "Güvenli" denen her önlemin bir testi veya doğrulama kaydı vardır.

## 2. Kullanıcı verilerinin korunması

### 2.1 Öğrenci gizlilik kuralları (değişmez)

| Kural | Nasıl uygulanıyor | Kanıt |
|---|---|---|
| Telefon numarası gönüllülere gösterilmez | Öğrenci profilinde telefon sütunu **yoktur**; toplanmaz | Şema: `server/migrations/001_temel_sema.sql` |
| T.C. kimlik numarası paylaşılmaz | Öğrenciden **toplanmaz** | Şema |
| Açık ikamet adresi gizlenir | Öğrenci adresi toplanmaz; kitaplar kurumun onayladığı teslim noktasına gider | `routes/talepler.js` |
| Soyad yalnızca baş harfle | Başka role giden her yanıtta `maskeleAd` (`lib/gizlilik.js`) | `server/tests/api.test.js`, `hizli-randevu.test.js` |
| Kontrolsüz iletişim yok | Mesajlar ve etüt sohbetinde telefon, e-posta, sosyal medya ve dış buluşma ifadeleri **sunucuda** engellenir (`lib/mesajFiltresi.js`) | API testleri, `e2e/akislar.cjs` |
| Etüt kaydı yok | Ses ve görüntü kaydedilmez; WebRTC akışı doğrudan iki tarayıcı arasındadır | Mimari: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |

### 2.2 Saklama süreleri

`server/src/gorevler.js` günlük görevi şu kayıtları siler (ortam değişkeniyle değiştirilebilir):

| Veri | Süre | Değişken |
|---|---|---|
| Denetim kayıtları | 730 gün | `SAKLAMA_DENETIM_GUN` |
| Mesajlar | 365 gün | `SAKLAMA_SOHBET_GUN` |
| Okunmuş bildirimler | 180 gün | `SAKLAMA_BILDIRIM_GUN` |
| Süresi dolmuş şifre sıfırlama kayıtları | 1 gün sonra | – |
| İletişim formu mesajları | 365 gün | – |

### 2.3 Geliştirme ve test verisi

* Gerçek kişisel belge ve gerçek çocuk verisi geliştirme ortamında **kullanılmaz** ([RULES.md §1](RULES.md#1-temel-ilkeler-zorunlu)).
* Demo verisi (`npm run seed`) kurgusal kişiler ve `@demo.test` adresleri içerir; arayüzde "Demo ortamı" şeridiyle işaretlenir.
* Not: Demo verisindeki örnek öğrenci adı ("Ediba U.") proje isteminden gelmektedir ve bir ekip üyesinin adıyla aynıdır. Kişisel veri değildir; değiştirilmesi ilgili ekip üyesinin tercihine bırakılmıştır.

## 3. Kimlik doğrulama (authentication)

| Önlem | Uygulama |
|---|---|
| Parola saklama | **Argon2id** (`@node-rs/argon2`). Düz metin parola hiçbir yerde saklanmaz ve günlüğe yazılmaz |
| Parola kuralı | En az 10 karakter, harf ve rakam içermeli |
| Oturum | HS256 imzalı JWT, `issuer: gonullu-akademi`, varsayılan 8 saat (`OTURUM_SURESI_SAAT`) |
| Çerez | `ga_oturum`: `httpOnly`, `SameSite=Strict`, üretimde `Secure` |
| Oturum iptali | Parola değişince `token_surumu` artar; eski oturumlar geçersiz olur |
| Kaba kuvvet koruması | Başarısız giriş: hesap (IP + e-posta) başına 15 dakikada 10, IP başına 15 dakikada 60. Şifre sıfırlama isteği 15 dakikada 5. Kayıt 60 dakikada 30 |
| Hesap onayı | Öğrenci kurum tarafından; eğitmen belge ve adli sicil incelemesinden sonra; kurum çevrim dışı doğrulamayla (`npm run kurum:onayla`) onaylanır. Onaylanmamış hesap onaylı gibi gösterilmez |

**Yok olanlar:** İki aşamalı doğrulama (2FA) yok (G-17). E-posta doğrulaması SMTP ayarlanmadan çalışmaz (G-09).

## 4. Yetkilendirme (authorization)

* Her uç nokta `rolGerekli(...)` ile rol denetimi yapar (`middleware/kimlik.js`).
* Kayıt bazlı sahiplik denetimi yapılır: öğrenci yalnızca kendi etütlerini, kurum yöneticisi yalnızca kendi sevgi evinin öğrencilerini ve etütlerini görür.
* Canlı etüt odasına yalnızca o etüdün öğrencisi, eğitmeni ve öğrencinin kurum yöneticisi (gözlemci olarak) katılabilir. WebRTC sinyali yalnızca katılımcılara iletilir.
* Hızlı randevu taleplerini yalnızca **belge ve adli sicili doğrulanmış**, branşı ve sınav seviyesi uyan eğitmenler görür ve kabul eder.
* Özel dosyalar (eğitmen belgeleri) `uploads/ozel` altında tutulur ve **statik olarak sunulmaz**; yalnızca yetkili API çağrısıyla, denetim kaydı yazılarak açılır.

Bilinen istisna: bkz. [§13, R-1](#13-bilinen-riskler-ve-açık-kararlar).

## 5. Gizli bilgi ve ortam değişkenleri

### 5.1 Kurallar (zorunlu)

1. `.env` dosyaları, `server/.yerel-jwt-anahtari`, sertifika anahtarları ve yedekler **depoya girmez** (`.gitignore` ile engellenir).
2. Depoda yalnızca **örnek** dosyalar bulunur (`.env.example`, `server/.env.example`). Bunlarda gerçek değer **yoktur**; gizli alanlar boş bırakılır.
3. Gizli değerler belgelere, issue'lara, PR açıklamalarına, ekran görüntülerine ve yapay zekâ araçlarına **yazılmaz**.
4. Üretim anahtarları rastgele üretilir: `openssl rand -base64 48`.
5. Bir gizli bilgi yanlışlıkla depoya, sohbete veya ekran görüntüsüne girdiyse: **hemen yenilenir** (yeni anahtar üretilir, eski geçersiz kılınır), ardından proje sahibine bildirilir. Yalnızca dosyayı silmek yetmez; Git geçmişinde kalır.

### 5.2 Ortam değişkenleri

| Değişken | Gizli mi? | Açıklama |
|---|---|---|
| `JWT_SECRET` | **Evet** | En az 32 karakter. Örnek dosyadaki herkese açık değerler ve kısa değerler reddedilir. Üretimde yoksa sunucu başlamaz; geliştirmede bilgisayara özel rastgele anahtar üretilir |
| `POSTGRES_PASSWORD` | **Evet** | Veritabanı parolası (Docker) |
| `DATABASE_URL`, `TEST_DATABASE_URL` | **Evet** (parola içerir) | Veritabanı bağlantısı. Testler hiçbir zaman `DATABASE_URL`'e bağlanmaz |
| `SMTP_PASS`, `SMTP_USER` | **Evet** | E-posta sağlayıcısı |
| `ICE_SERVERS` | **Evet** (TURN parolası içerebilir) | WebRTC STUN/TURN sunucuları |
| `ALAN_ADI`, `APP_URL`, `CLIENT_ORIGIN` | Hayır | Alan adı ve izinli kökenler |
| `DEMO_MODE`, `PLATFORM_BASLANGIC` | Hayır | Demo şeridi ve istatistik başlangıcı |
| `SAKLAMA_*`, `OTURUM_SURESI_SAAT`, `DB_POOL_MAX`, `HOST`, `PORT` | Hayır | İşletim ayarları |

CI'daki veritabanı parolası (`gonullu_dev`), yalnızca her çalıştırmada sıfırdan oluşturulup silinen geçici test veritabanına aittir; gerçek bir sisteme erişim sağlamaz.

## 6. SQL injection önlemleri

* Tüm sorgular `pg` kütüphanesiyle **parametreli** yazılır (`$1, $2…`); kullanıcı girdisi sorgu metnine birleştirilmez ([RULES.md §2.1](RULES.md#21-genel-zorunlu)).
* Kimlik numaraları ve sayısal girdiler `zod` ile tip denetiminden geçer.
* Kod incelemesinde parametresiz sorgu **engelleyici bulgu** sayılır.

## 7. XSS önlemleri

* React, metni varsayılan olarak kaçışlar (escape). `dangerouslySetInnerHTML` kullanılmaz; kullanılması gerekirse proje sahibinin onayı zorunludur.
* Nginx katı **Content-Security-Policy** gönderir: `default-src 'self'; script-src 'self'` (satır içi betik çalışmaz).
* Ek başlıklar: `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS (`deploy/nginx/gonullu-akademi.conf.template`, `helmet`).
* Yüklenen dosyalar MIME türü **ve dosya imzası (magic byte)** ile denetlenir, rastgele adla saklanır; `/uploads/kitaplar` altında yalnızca görüntü uzantıları sunulur, diğer her şey 404 döner.

## 8. CSRF önlemleri

* Oturum çerezi `SameSite=Strict`'tir; başka siteden gelen isteklere eklenmez.
* Durum değiştiren her API isteği `X-Requested-With: GonulluAkademi` başlığını taşımak zorundadır; başlıksız istek 403 ile reddedilir (`middleware/kimlik.js`). Testi: `hizli-randevu.test.js` "CSRF başlığı olmadan 403".
* CORS yalnızca `CLIENT_ORIGIN` içindeki kökenlere izin verir.

## 9. Bağımlılık güvenliği

* Bağımlılıklar `package-lock.json` ile sabitlenir; kurulum `npm ci` ile yapılır.
* CI her PR'da `npm audit --omit=dev --audit-level=high` çalıştırır; yüksek veya kritik açık varsa CI kırmızı olur.
* Son durum (29 Aralık 2026): sunucu ve istemcide **0 bilinen açık**.
* Yeni bağımlılık eklemek PR açıklamasında gerekçelendirilir: neden gerekli, bakımı sürüyor mu, lisansı uygun mu.
* GitHub'da Dependabot uyarıları, gizli bilgi taraması (secret scanning) ve gizli bilgi içeren gönderimin engellenmesi (push protection) açıktır (29.12.2026).

## 10. Yedekleme politikası

* Yedek: `docker compose exec api npm run yedekle` → `pg_dump` özel biçimi, dosya izni 600, `pg_restore --list` ile otomatik doğrulama.
* `YEDEK_SAKLAMA_GUN` (varsayılan 14) günden eski yedekler silinir. `YEDEK_GPG_ALICI` tanımlıysa yedek GPG ile şifrelenir.
* Yedekler **sunucu dışına** kopyalanmalı ve şifreli saklanmalıdır. Yüklenen dosyalar (`yuklemeler` birimi) ayrıca yedeklenmelidir.
* Yedek dosyaları depoya, paylaşılan klasörlere veya e-postaya konmaz.
* **Henüz yok:** Otomatik zamanlanmış yedekleme ve belgelenmiş geri yükleme tatbikatı. Görev: G-16.

## 11. Güvenlik açığı bildirme

Bir güvenlik açığı bulduysanız (ekip üyesi veya dışarıdan):

1. **Herkese açık GitHub issue açmayın**, açığı sosyal medyada veya ortak sohbet gruplarında paylaşmayın.
2. GitHub'da depo sayfasındaki **Security → Report a vulnerability** (özel güvenlik bildirimi) özelliğini kullanın veya doğrudan proje sahibine (Özlem Sıla Yazıcı) özel mesaj gönderin.
3. Bildirimde şunları yazın: açığın ne olduğu, nasıl tekrar oluşturulduğu (adım adım), etkilenen sayfa veya uç nokta. **Gerçek kullanıcı verisi eklemeyin.**
4. Başkasının hesabına girmek, veri indirmek veya hizmeti aksatmak için açığı kullanmayın; yalnızca varlığını gösterecek kadar deneyin.

**Ekip içi süreç:**

| Adım | Süre hedefi | Sorumlu |
|---|---|---|
| Bildirimin alındığının teyidi | 2 iş günü | Proje sahibi |
| Etki değerlendirmesi (kritik / yüksek / orta / düşük) | 5 iş günü | Proje sahibi + ilgili modül sahibi |
| Kritik ve yüksek açıkların düzeltilmesi | Mümkün olan en kısa sürede; düzeltme `guvenlik/` dalında, özel olarak | Modül sahibi |
| Düzeltmenin CHANGELOG'a "Güvenlik" başlığıyla yazılması | Düzeltmeyle birlikte | PR sahibi |

GitHub'ın özel güvenlik bildirimi (Private vulnerability reporting) özelliği depoda açıktır (29.12.2026).

## 12. Gerçek güvenlik durumu

### 12.1 Uygulanmış ve test edilmiş

* Argon2id parola özeti; veritabanında düz metin parola yok (API testi).
* Örnek/zayıf JWT anahtarı reddi; sahte oturum tokenı → 401 (Faz 2 doğrulaması).
* Rol ve sahiplik denetimi; kurumlar arası öğrenci verisi sızmıyor (API testleri + 6 rollü tarama).
* Öğrenci soyad maskeleme ve telefon/adres yokluğu (API testleri).
* Mesaj filtresi (API ve E2E testi).
* CSRF başlığı zorunluluğu (API testi).
* Dosya imzası denetimi (API testi); özel dosyaların 404 döndüğü (Docker doğrulaması).
* TLS 1.3 zorunluluğu, HSTS, CSP (Docker doğrulaması, 29 Aralık 2026).
* `main` dal koruması: doğrudan gönderim reddediliyor; PR, 1 onay ve CI zorunlu (29 Aralık 2026'da denendi).
* Bilinen açığı olan bağımlılık yok (npm audit, 29 Aralık 2026).

### 12.2 Uygulanmış ama bağımsız olarak doğrulanmamış

* Hız sınırlarının gerçek saldırı trafiğine dayanıklılığı.
* Mesaj filtresinin, filtreyi atlatmaya yönelik yaratıcı yazımlara karşı başarısı (ör. rakamları harfle yazma). Filtre bir **caydırıcıdır**, kesin koruma değildir; kurum yöneticisinin mesajları görebilmesi ikinci katmandır.
* Nginx yapılandırmasının gerçek bir sunucuda ve gerçek sertifikayla çalışması (yalnızca öz imzalı sertifikayla yerelde denendi).

### 12.3 Yapılmamış

* Bağımsız sızma testi (penetration test).
* KVKK uyumunun hukuki incelemesi (G-08).
* İki aşamalı doğrulama (G-17).
* Zamanlanmış yedekleme ve geri yükleme tatbikatı (G-16).

## 13. Bilinen riskler ve açık kararlar

| Kod | Risk | Etki | Durum / Görev |
|---|---|---|---|
| R-1 | Eğitmenler bir kuruma bağlı olmadığından, **her kurum yöneticisi tüm eğitmenlerin** e-posta adreslerini ve doğrulama belgelerini (kimlik, adli sicil) görebiliyor | Yüksek: eğitmen kişisel verisinin gereğinden geniş erişimi | Karar bekliyor · G-07 |
| R-2 | 2FA yok; kurum yöneticisi parolası ele geçirilirse kendi sevgi evinin öğrenci verisine erişilir | Yüksek | G-17 (pilot sonrası); pilot öncesi güçlü parola ve kısa oturum süresi önerilir |
| R-3 | TURN sunucusu yok; bazı ağlarda görüntülü bağlantı kurulamaz | Orta (kullanılabilirlik) | G-12 |
| R-4 | Kitap teslimatında, adres onaylandıktan sonra bağışçı kurumun teslim noktası e-postasını (`sorumlu_eposta`) görür | Düşük: kurum iletişim bilgisi, öğrenci bilgisi değil; tasarım gereği | Kabul edildi; G-08 hukuk incelemesinde teyit edilecek |
| R-5 | `main` dalı korumasız; incelemesiz kod girebilir | Orta | ✅ Kapatıldı (29.12.2026): dal koruması etkin, G-01 |
| R-6 | Hukuki metinler taslak | Yüksek (yasal) | G-08 |
| R-7 | Tek sunucu, otomatik yedek yok | Orta (veri kaybı) | G-16 |
