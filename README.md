# Gönüllü Akademi

Sevgi evlerinde kalan ve LGS / TYT / AYT'ye hazırlanan öğrencileri gönüllü eğitmenlerle **ücretsiz, 60 dakikalık birebir online etütlerde** buluşturan ve ikinci el sınav kitaplarının **ücretsiz paylaşılmasını** sağlayan platform.

* **Roller:** Öğrenci · Gönüllü Eğitmen · Kitap Bağışçısı · Kurum Yöneticisi (sevgi evi)
* **Canlı etüt:** WebRTC görüntü/ses + **ekran paylaşımı** + Socket.io sohbet + ortak beyaz tahta, sunucu saatine bağlı 60:00 sayaç, süre dolunca otomatik bitiş ve değerlendirme
* **Hızlı randevu:** Öğrenci saat başı için talep açar; branşı ve seviyesi uyan doğrulanmış eğitmenlerden ilk kabul edenle oda oluşur
* **Görünüm:** Mor tema ve kalıcı **koyu mod** (açık ve koyu modda WCAG 2.1 AA taraması 0 ihlal)
* **Kitap paylaşımı:** kapak ve iç sayfa fotoğrafı zorunlu ilanlar, kurum onayı, talep → adres onayı → yolda → teslim akışı
* **Kapsam dışı (bilinçli olarak yok):** ücretli üyelik, kart/sanal POS, nakdî bağış, kargo API'si, yapay zekâ soru çözücü, kontrolsüz kişisel iletişim

> **Ekip belgeleri:** [RULES.md](RULES.md) (bağlayıcı kurallar) · [ROADMAP.md](ROADMAP.md) (görevler ve sürümler) · [PHASES.md](PHASES.md) (fazlar) · [SECURITY.md](SECURITY.md) (güvenlik ve gerçek durum) · [CHANGELOG.md](CHANGELOG.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/TEAM.md](docs/TEAM.md) · [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)

> **Not:** İstemde atıf yapılan *Proje Analiz ve Tasarım Raporu* (s. 11–12 ekran taslakları, s. 13 ER diyagramı) bu çalışmaya iletilmedi. Arayüz ve veri modeli, istem metnindeki tanımlar esas alınarak tasarlandı. Rapor sağlanırsa farklar karşılaştırılıp giderilmelidir.

---

## İçindekiler

1. [Teknoloji yığını](#teknoloji-yığını)
2. [Dizin yapısı](#dizin-yapısı)
3. [Yerel geliştirme kurulumu](#yerel-geliştirme-kurulumu)
4. [Demo verisi ve demo hesapları](#demo-verisi-ve-demo-hesapları)
5. [Üretim kurulumu (Docker + Nginx + TLS 1.3)](#üretim-kurulumu-docker--nginx--tls-13)
6. [Hesap onay süreçleri](#hesap-onay-süreçleri)
7. [Mimari](#mimari)
8. [Veri modeli](#veri-modeli)
9. [Güvenlik ve KVKK önlemleri](#güvenlik-ve-kvkk-önlemleri)
10. [Testler](#testler)
11. [Yedekleme ve geri yükleme](#yedekleme-ve-geri-yükleme)
12. [Bilinen sınırlar ve üretime geçmeden önce](#bilinen-sınırlar-ve-üretime-geçmeden-önce)

---

## Teknoloji yığını

| Katman | Kullanılan |
|---|---|
| Ön yüz | React 18 · TypeScript (strict) · Vite · Tailwind CSS · React Router · lucide-react · socket.io-client · Inter (variable, latin + latin-ext) |
| Arka uç | Node.js 22 · Express 4 · Socket.io 4 · zod (doğrulama) · multer (dosya yükleme) · nodemailer |
| Veritabanı | PostgreSQL 16 (3NF şema, SQL migration) |
| Kimlik | JWT (HS256, httpOnly + SameSite=Strict çerez) · Argon2id parola özeti |
| Gerçek zamanlı | WebRTC (P2P, STUN/TURN), Socket.io (sinyal, sohbet, tahta, sayaç) |
| Dağıtım | Docker Compose · Nginx 1.27 (yalnızca TLS 1.3, HSTS, CSP) · Let's Encrypt (certbot webroot) |
| Test | Vitest + Supertest (API), Playwright (uçtan uca, mobil, performans), axe-core (WCAG 2.1 AA), Socket.io + autocannon yük testi |

## Dizin yapısı

```
gonullu-akademi/
├── client/                 React uygulaması
│   ├── src/pages/          genel/, ogrenci/, egitmen/, bagisci/, kurum/, ortak/, etut/
│   ├── src/components/     ui/, layout/, ortak/, etut/ (Tahta, Sohbet, useWebRTC)
│   └── Dockerfile          derleme + nginx imajı
├── server/                 Express + Socket.io API
│   ├── migrations/         001_temel_sema.sql, 002_hizli_randevu.sql
│   ├── src/routes/         kimlik, genel, egitmenler, takvim, oturumlar, hizliRandevular, kitaplar, talepler, mesajlar, bildirimler, profil, kurum
│   ├── src/realtime/       soket.js (oda, sinyal, sohbet, tahta, sayaç)
│   ├── src/lib/            gizlilik (ad maskeleme), mesajFiltresi, dosya (imza kontrolü), denetim, etut ...
│   ├── src/cli/            kurum-onayla.js
│   ├── scripts/            yuk-testi.js, yedekle.sh
│   └── tests/              API, canlı etüt ve hızlı randevu testleri
├── e2e/                    Playwright betikleri (gezinti, akışlar, hızlı randevu, canlı oda, ekran paylaşımı, mobil, axe, performans)
├── deploy/nginx/           gonullu-akademi.conf.template
├── docs/                   TEST-RAPORU, ARCHITECTURE, TEAM, CONTRIBUTING
├── .github/                CI iş akışı, PR şablonu, CODEOWNERS
├── RULES.md · ROADMAP.md · PHASES.md · SECURITY.md · CHANGELOG.md
└── docker-compose.yml
```

## Yerel geliştirme kurulumu

**Gereksinimler:** Node.js ≥ 22, PostgreSQL 16.

```bash
# 1) Veritabanı (örnek: yerel PostgreSQL)
sudo -u postgres psql -c "CREATE USER gonullu WITH PASSWORD 'gonullu_dev';"
sudo -u postgres psql -c "CREATE DATABASE gonullu_akademi OWNER gonullu;"
sudo -u postgres psql -c "CREATE DATABASE gonullu_test OWNER gonullu;"   # yalnızca testler için

# 2) API
cd server
cp .env.example .env          # JWT_SECRET boş kalırsa bu bilgisayara özel rastgele anahtar üretilir
npm ci
npm run migrate               # sunucu açılışta da migration'ları uygular
npm run seed                  # isteğe bağlı: DEMO verisi (aşağıya bakın)
npm run dev                   # http://localhost:4000

# 3) Ön yüz (ayrı terminal)
cd client
npm ci
npm run dev                   # http://localhost:5173  (/api ve /socket.io 4000'e yönlendirilir)
```

Canlı etütte kamera ve mikrofon için tarayıcı **güvenli bağlam** ister: `localhost` ya da HTTPS.

## Demo verisi ve demo hesapları

`npm run seed`, tanıtım için **kurgusal** veriler üretir. İsimler uydurmadır, gerçek kişisel ya da çocuk verisi kullanılmaz.

* Seed betiği `NODE_ENV=production` iken çalışmayı **reddeder**.
* `DEMO_MODE=true` iken panellerin üstünde sürekli bir **"Demo ortamı – veriler örnektir"** şeridi gösterilir. Üretimde `DEMO_MODE=false` olmalıdır.

Tüm demo hesaplarının parolası `DemoSifre2026!`:

| Rol | E-posta |
|---|---|
| Öğrenci | `ogrenci@demo.test` |
| Gönüllü eğitmen | `egitmen@demo.test` |
| Kitap bağışçısı | `bagisci@demo.test` |
| Kurum yöneticisi | `kurum@demo.test` |
| Onay bekleyen hesaplar | `bekleyen-ogrenci@demo.test`, `basvuru@demo.test`, `kurum-bekleyen@demo.test` |

Canlı etüt odasını hemen denemek için şu komut, şu andan başlayan bir etüt oluşturur ve oda adresini yazdırır:

```bash
npm run seed -- --canli       # → /etut/<id>
```

Öğrenci ve eğitmen hesaplarıyla iki ayrı tarayıcıda (ya da biri gizli pencerede) bu adresi açın. Kurum hesabı odaya **gözlemci** olarak girer. Gözlemci yalnızca izler ve girişi denetim kaydına yazılır.

## Üretim kurulumu (Docker + Nginx + TLS 1.3)

```bash
cp .env.example .env
# .env: ALAN_ADI, POSTGRES_PASSWORD, JWT_SECRET (openssl rand -base64 48), ICE_SERVERS (TURN), SMTP_*
```

**1. İlk TLS sertifikası (Let's Encrypt, webroot):** Nginx, sertifika dosyaları olmadan başlamaz. İlk sertifikayı alan adının 80. portundan alın:

```bash
sudo certbot certonly --standalone -d $ALAN_ADI     # 80 portu boşken bir kez
```

**2. Yığını başlatın:**

```bash
docker compose up -d --build
docker compose logs -f api           # "[migrate] veritabanı güncel." görülmeli
```

**3. Sertifika yenileme** (cron, örneğin günde bir). `/.well-known/acme-challenge/` yolu 80. portta zaten sunuluyor:

```bash
certbot renew --webroot -w /var/lib/docker/volumes/gonullu-akademi_certbot-webroot/_data \
  && docker compose exec web nginx -s reload
```

**Nginx yapılandırmasının** (`deploy/nginx/gonullu-akademi.conf.template`) sağladıkları:

* Yalnızca **TLS 1.3**; HTTP → HTTPS 301 yönlendirmesi.
* Güvenlik başlıkları: HSTS (2 yıl), sıkı **CSP** (`script-src 'self'`), `Permissions-Policy` (kamera ve mikrofon yalnızca kendi alan adı), `nosniff`, `Referrer-Policy`.
* `/api` için istek hız sınırı; `/socket.io` için WebSocket yükseltmesi.
* `/uploads/kitaplar/` altında yalnızca görsel uzantıları sunulur. **Eğitmen belgeleri (`uploads/ozel`) hiçbir zaman statik sunulmaz**: yalnızca yetkili kurum yöneticisine, API üzerinden ve denetim kaydıyla açılır.
* gzip; içerik özetli `/assets` dosyalarında `immutable` önbellek.

**TURN sunucusu:** Okul ve kurum ağlarında P2P bağlantıların bir kısmı STUN ile kurulamaz. Üretimde bir TURN sunucusu (ör. coturn) kurup `ICE_SERVERS` değişkenine yazın. Biçimin örneği `.env.example` dosyasında.

**E-posta:** `SMTP_*` boşsa e-postalar (şifre sıfırlama, onay bildirimleri) gönderilmez, yalnızca sunucu günlüğüne yazılır.

## Alternatif yayın: Vercel (site) + Render (API ve veritabanı)

Vercel yalnızca siteyi (`client`) barındırır. Canlı etüt odası sürekli açık bağlantı (Socket.io), dosya yükleme ve dakikalık görevler gerektirdiği için API (`server`) ve PostgreSQL **Render**'da çalışır.

* Vercel, `/api` ve `/uploads` isteklerini Render'a aktarır (`client/vercel.json`). Oturum çerezi sitenin kendi alan adında kalır.
* Canlı oda bağlantısı Vercel'den geçemez; doğrudan Render'a gider ve `/api/kimlik/soket-anahtari` ile alınan **2 dakikalık** bir anahtarla doğrulanır. Bu anahtar oturum çerezi yerine kullanılamaz.

**Render – PostgreSQL:** New → Postgres. Oluşunca **Internal Database URL** değerini kopyalayın.

**Render – Web Service** (GitHub deposuna bağlanarak):

| Ayar | Değer |
|---|---|
| Name | `gonullu-akademi-api` (adres `https://gonullu-akademi-api.onrender.com` olur; farklı olursa `client/vercel.json` içindeki adres güncellenmelidir) |
| Root Directory | `server` |
| Build Command | `npm ci` |
| Start Command | `node src/index.js` |
| Health Check Path | `/api/saglik` |
| Disk | Mount path `/var/data` (kitap fotoğrafları ve eğitmen belgeleri için kalıcı disk; ücretsiz planda yoktur) |

Ortam değişkenleri: `NODE_ENV=production`, `NODE_VERSION=22`, `DATABASE_URL=<Internal Database URL>`, `JWT_SECRET=<openssl rand -base64 48>`, `TRUST_PROXY=2`, `UPLOAD_DIR=/var/data/uploads`, `CLIENT_ORIGIN=https://<vercel-adresi>`, `APP_URL=https://<vercel-adresi>`, `DEMO_MODE=false`.

**Vercel:** Add New → Project → depoyu seçin. **Root Directory: `client`**. Ortam değişkeni: `VITE_SOKET_URL=https://gonullu-akademi-api.onrender.com`. Deploy.

**Farklar (Docker kurulumuna göre):** TLS sürümünü Vercel ve Render belirler (TLS 1.2 de kabul edilir; Docker kurulumundaki "yalnızca TLS 1.3" burada uygulanamaz). Yedekleme ve kurum onay komutu Render'ın Shell ekranından çalıştırılır (`npm run kurum:onayla -- <eposta>`).

## Hesap onay süreçleri

Hiçbir hesap, gerçek doğrulama yapılmadan onaylanmış gibi gösterilmez.

| Hesap | Kayıt sonrası durum | Onaylayan |
|---|---|---|
| Öğrenci | `beklemede` | Kendi sevgi evinin kurum yöneticisi (Öğrenci Yönetimi) |
| Gönüllü eğitmen | `beklemede` | Kurum yöneticisi (Eğitmen Başvuruları). Yüklenen **her belge açılıp incelenmeden** doğrulama düğmesi etkinleşmez. |
| Kitap bağışçısı | `aktif`; ilanları kurum onayından sonra yayınlanır | Kurum yöneticisi (Kitap Talepleri → İlan onayları, kullanılabilirlik beyanı zorunlu) |
| Kurum yöneticisi | `beklemede` | Platform operatörü, kurumun resmî doğrulaması çevrim dışı yapıldıktan sonra **sunucu komutuyla** |

```bash
docker compose exec api npm run kurum:onayla -- --liste
docker compose exec api npm run kurum:onayla -- yetkili@kurum.gov.tr
```

## Mimari

```
Tarayıcı ──HTTPS/WSS (TLS 1.3)──► Nginx ──► /api, /socket.io ──► Node.js (Express + Socket.io) ──► PostgreSQL 16
   │                                 └─► statik SPA + /uploads/kitaplar
   └──── WebRTC (P2P medya, gerektiğinde TURN üzerinden) ────► karşı katılımcı
```

* **Ses ve görüntü sunucudan geçmez.** Sunucu yalnızca sinyali, yalnızca o etüdün katılımcıları arasında taşır.
* **Canlı etüt:**
  * Odaya katılım planlanan başlangıçtan 15 dk önce ile 30 dk sonra arasında açıktır.
  * 60 dakikalık süre, ilk katılımcı girdiğinde sunucuda başlar. İstemci sayacı sunucu saatine göre düzeltilir.
  * Süre dolduğunda sunucu oturumu kapatır ve iki tarafa `oturum:bitti` gönderir; değerlendirme ekranı açılır.
* **Bağlantı dayanıklılığı:**
  * Socket kopup yeniden bağlanınca oda yeniden kurulur, tahta ve sohbet geçmişi yeniden yüklenir.
  * WebRTC bağlantısı 6 s `disconnected` kalırsa ya da `failed` olursa ICE yeniden başlatılır.
* **Düşük bant modu** görüntüyü kapatıp yalnızca sesi bırakır; karşı tarafa da görüntü (kamera **ve** paylaşılan ekran) göndermemesi bildirilir.
* **Ekran paylaşımı:** Ekran izi, kameranın yerine `replaceTrack` ile gönderilir (yeniden müzakere gerekmez). Karşı tarafta paylaşılan ekran büyük görünümde açılır. Tarayıcı desteklemiyorsa (ör. çoğu mobil tarayıcı) düğme devre dışıdır.
* **Beyaz tahta:**
  * 1600×1000 sanal tuval üzerinde vektör çizimler tutulur. Araçlar: kalem, silgi, çizgi, dikdörtgen, daire, renk ve kalınlık. Ctrl+Z ile kişi kendi çizimini geri alır.
  * Çizimler sunucuda tutulur ve oturum bitince JSON olarak saklanır. Kurum, Etüt Takibi'nden önizleme olarak görebilir.
* **Zamanlanmış görevler:**
  * Dakikalık: etüt hatırlatmaları; süresi dolan ya da katılımsız etütlerin kapatılması; başlangıç saati geçen ve kabul edilmeyen hızlı randevu taleplerinin "süresi doldu" yapılması.
  * Günlük: saklama süresi dolan denetim, sohbet ve bildirim kayıtlarının silinmesi (`SAKLAMA_*_GUN`).
* **Yatay ölçek:** Tek API süreci 250 eşzamanlı etüdü (500 soket) ölçülen değerlerle karşıladı (bkz. test raporu). Birden çok API kopyası için Socket.io Redis adapter'ı eklenmelidir. Oda durumu şu an süreç belleğinde tutuluyor.

## Veri modeli

PostgreSQL 16, 3NF. Şema `server/migrations/` klasöründe: `001_temel_sema.sql` ve `002_hizli_randevu.sql`. Ayrıntı: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#4-veri-modeli).

* **Ana tablolar:** `sevgi_evleri_kurumlar`, `kullanicilar`, `etut_oturumlari`, `musaitlik_takvimi`, `hizli_randevu_talepleri`, `kitaplar`, `kitap_talepleri`
* **Rol profilleri:** `ogrenci_profilleri`, `egitmen_profilleri`, `egitmen_branslari`, `egitmen_seviyeleri`, `egitmen_belgeleri`, `bagisci_profilleri`
* **Destek tabloları:** `kitap_gorselleri`, `degerlendirmeler`, `mesajlar`, `bildirimler`, `denetim_kayitlari`, `sifre_sifirlama`, `iletisim_mesajlari`

Çakışan randevular veritabanı düzeyinde engellenir. Örneğin bir eğitmenin aynı dilimde birden fazla etkin etüdü olamaz.

## Güvenlik ve KVKK önlemleri

| Kural | Uygulama |
|---|---|
| Öğrenci telefonu, T.C. kimlik no, ikamet adresi gösterilmez | Bu alanlar **hiç toplanmaz**: öğrenci profilinde böyle sütun yoktur. Kitap teslimatı öğrenci adresine değil, kurumun onayladığı teslim noktasına yapılır. |
| Soyadı yalnızca baş harfle | Karşı tarafa giden her yanıtta ad sunucuda maskelenir (`lib/gizlilik.js` → "Ediba U."). |
| Parolalar düz metin saklanmaz | Argon2id; en az 10 karakter, harf ve rakam şartı. Parola değişince `token_surumu` artar, eski oturumlar geçersiz olur. |
| Kontrolsüz kişisel iletişim yok | Mesajlar ve etüt sohbeti, telefon, e-posta, sosyal medya hesabı ve dış buluşma taleplerini **sunucuda** engeller. Mesajlaşma yalnızca etüt ilişkisi olan kişiler arasında açıktır ve kurum tarafından görüntülenebilir. |
| Oturum anahtarı | `JWT_SECRET` depoda hiçbir zaman yer almaz. Örnek dosyadaki ya da 32 karakterden kısa bir değer reddedilir: geliştirmede bilgisayara özel rastgele anahtar üretilir (`server/.yerel-jwt-anahtari`, depoya girmez), üretimde sunucu başlamaz. |
| Ağ erişimi | Geliştirme modunda API yalnızca `127.0.0.1` adresini dinler; aynı Wi-Fi'deki başka cihazlar erişemez. Üretimde yalnızca Nginx üzerinden yayınlanır. |
| Oturum güvenliği | httpOnly + Secure + SameSite=Strict çerez. CSRF için zorunlu `X-Requested-With` başlığı. Giriş deneme sınırı IP ve hesap başına ayrı tutulur (sevgi evinde birçok öğrenci aynı IP'yi paylaşır). |
| Dosya yükleme | MIME **ve dosya imzası (magic byte)** denetimi, boyut sınırı, rastgele dosya adı. Belgeler herkese açık dizinin dışında tutulur. |
| Rol tabanlı erişim | Her uç nokta rol ve sahiplik denetimi yapar. Kurum yöneticisi yalnızca kendi sevgi evinin öğrenci ve etüt verisini görür (eğitmen belgeleri istisnası: [SECURITY.md R-1](SECURITY.md#13-bilinen-riskler-ve-açık-kararlar)). |
| Denetim kaydı | Giriş, onay/ret, belge görüntüleme, gözlemci girişi, etüt iptali, ilan onayı ve teslimat değişiklikleri `denetim_kayitlari` tablosuna yazılır ve Güvenlik ve Denetim ekranında listelenir. |
| Kayıt yok | Etütlerin ses ve görüntüsü **kaydedilmez**. Arayüz de kayıt yapılıyormuş gibi bir izlenim vermez. |
| İstatistikler | Panellerdeki sayılar canlı veritabanı sorgularından gelir. Veri yoksa sıfır ya da "henüz veri yok" gösterilir. Demo verisi demo şeridiyle işaretlenir. |

## Testler

```bash
# API birim/entegrasyon testleri (TEST_DATABASE_URL veritabanını her çalıştırmada sıfırlar)
cd server && npm test                       # 50 test

# Yük testi: 250 etüt odası = 500 Socket.io istemcisi + HTTP yükü (test veritabanını kullanır)
cd server && npm run test:yuk -- 250

# Uçtan uca (uygulama çalışırken)
cd e2e && npm install
E2E_BASE=http://localhost:5173 node gezinti.cjs          # tüm sayfalar ve 4 rol paneli
E2E_BASE=http://localhost:5173 node akislar.cjs          # randevu, müsaitlik, ilan, talep, teslimat, mesaj filtresi, onaylar
E2E_BASE=http://localhost:5173 node hizli-randevu.cjs    # hızlı randevu: talep → kabul → iki tarafta görünür
node canli.cjs <etut-id>                                  # iki tarayıcıyla canlı oda (seed -- --canli)
node ekran-paylasimi.cjs <etut-id>                        # ekran paylaşımı + düşük bant (seed -- --canli)
E2E_BASE=http://localhost:5173 node axe.cjs              # WCAG 2.1 A/AA, 35 sayfa (KOYU=1 ile koyu modda)
E2E_BASE=http://localhost:4173 node perf.cjs             # LCP/FCP (npm run build && npm run preview)
# Docker yığınına karşı: E2E_BASE=https://alan-adi  (yerel öz imzalı sertifika için E2E_GUVENSIZ_SERTIFIKA=1)
```

Ölçülen sonuçlar: **[docs/TEST-RAPORU.md](docs/TEST-RAPORU.md)**.

## Yedekleme ve geri yükleme

```bash
docker compose exec api npm run yedekle          # → ./yedekler/yedek-<tarih>.dump
```

* Yedek `pg_dump` özel biçimindedir. Dosya izni 600 olarak ayarlanır ve `pg_restore --list` ile doğrulanır.
* `YEDEK_SAKLAMA_GUN` (varsayılan 14) günden eski yedekler silinir.
* `YEDEK_GPG_ALICI` tanımlıysa yedek GPG ile şifrelenir.
* Yedekleri sunucu dışına kopyalayın. Yüklenen dosyalar `yuklemeler` biriminde tutulur ve ayrıca yedeklenmelidir.

Geri yükleme:

```bash
docker compose exec -T db pg_restore --clean --if-exists -U gonullu -d gonullu_akademi < yedekler/yedek-<tarih>.dump
```

## Bilinen sınırlar ve üretime geçmeden önce

* **Tasarım raporu:** Rapor (ekran taslakları ve ER diyagramı) iletilmedi. Raporla birebir uyum doğrulanmadı.
* **TURN:** TURN sunucusu olmadan bazı ağlarda görüntülü bağlantı kurulamaz. Sohbet ve tahta Socket.io üzerinden çalışmaya devam eder.
* **Gecikme ölçümü:** 150 ms altı gecikme hedefi sunucu tarafında ölçüldü: tahta olaylarında p95 1,3–1,8 ms (ölçümler arasında), yerel ağda. Gerçek uçtan uca gecikme kullanıcıların ağına bağlıdır. Oda, bağlantı rozetinde ölçülen RTT'yi gösterir.
* **Yük testi:** Yük testi tek makinede yapıldı. Üretim donanımında 250 eşzamanlı etütle yeniden çalıştırılmalıdır (`npm run test:yuk`).
* **Yatay ölçek:** Birden fazla API kopyası için Socket.io Redis adapter'ı gerekir.
* **E-posta:** SMTP tanımlanmadan e-posta gönderilmez.
* **Hukuki metinler:** KVKK aydınlatma metni ve açık rıza metinleri kurumun hukuk birimince gözden geçirilmelidir. Uygulamadaki metinler taslaktır.
* **Kurum doğrulaması:** Kurumun resmî doğrulaması çevrim dışı yapılmalıdır. Uygulama bunu otomatik yapmaz.
* **Eğitmen belgelerine erişim:** Eğitmenler bir kuruma bağlı olmadığından her kurum yöneticisi tüm eğitmenlerin belgelerini görebilir. Karar bekliyor (SECURITY.md R-1, ROADMAP G-07).
* **Tüm açık riskler ve gerçek güvenlik durumu:** [SECURITY.md §12–13](SECURITY.md#12-gerçek-güvenlik-durumu).
