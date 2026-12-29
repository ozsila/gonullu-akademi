# Gönüllü Akademi – Ekip Kuralları

Bu dosya ekibin **bağlayıcı kural setidir**. Her katkı (kod, belge, tasarım, yapay zekâ çıktısı) bu kurallara uymak zorundadır. Kurallar değişecekse önce bu dosyayı değiştiren bir PR açılır ve **üç ekip üyesinin de onayı** alınır.

İlgili belgeler: [ROADMAP.md](ROADMAP.md) · [PHASES.md](PHASES.md) · [SECURITY.md](SECURITY.md) · [docs/TEAM.md](docs/TEAM.md) · [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [CHANGELOG.md](CHANGELOG.md)

> **Kuralların dili:** "**Zorunlu**" yazan kurala istisnasız uyulur. "**Önerilir**" yazan kural varsayılandır; uymamak için PR açıklamasında gerekçe yazılır.

---

## 1. Temel ilkeler (zorunlu)

1. **Çalışan sistemi bozma.** `main` dalı her an çalışır durumda olmalıdır. Testleri kırmızı olan kod `main`'e girmez.
2. **Çocukların güvenliği her şeyden önce gelir.** Aşağıdaki kurallar hiçbir gerekçeyle gevşetilemez:
   * Öğrencilerin telefon numarası gönüllülere **hiçbir zaman** gösterilmez.
   * Öğrencilerin T.C. kimlik numarası **toplanmaz ve paylaşılmaz**.
   * Öğrencilerin açık ikamet adresi **gizlenir**. Kitaplar kurumun onayladığı teslim noktasına gider.
   * Öğrenci soyadı başka kullanıcılara **yalnızca baş harfiyle** gösterilir (`maskeleAd`, ör. "Ediba U.").
   * Etütlerin ses ve görüntüsü kaydedilmez. Arayüz kayıt yapılıyormuş izlenimi vermez; kayıt özelliği eklenmesi ancak hukuki inceleme ve yazılı ekip kararıyla mümkündür.
3. **Sahte özellik, sahte veri, sahte istatistik yok.**
   * Gerçekte çalışmayan bir özellik "var" gibi gösterilmez.
   * Gerçek veri oluşmadan sayılar gerçekmiş gibi gösterilmez; örnek veri her zaman **"demo"** etiketi taşır.
   * Doğrulama ve kurum onayı tamamlanmamış bir hesap onaylanmış gibi gösterilmez.
4. **Gerçek kişisel belge ve hassas çocuk verisi geliştirme ortamında kullanılmaz.** Testlerde yalnızca uydurma kişiler ve `@demo.test` / `@test.local` adresleri kullanılır.
5. **Gizli bilgi depoya girmez:** parola, `JWT_SECRET`, SMTP parolası, API anahtarı, `.env` dosyası, sertifika anahtarı, veritabanı yedeği. Ayrıntı: [SECURITY.md §5](SECURITY.md#5-gizli-bilgi-ve-ortam-değişkenleri).
6. **Ölçülmeden "tamamlandı" denmez.** Performans, erişilebilirlik ve yük hedefleri yalnızca test sonucu ile "karşılandı" sayılır. Sonuç [docs/TEST-RAPORU.md](docs/TEST-RAPORU.md)'ye yazılır.
7. **Gereksiz değişiklik yapılmaz.** Bir PR tek bir amaca hizmet eder. "Hazır dokunmuşken" yapılan ilgisiz biçimlendirme ve yeniden adlandırma ayrı PR'a gider.

## 2. Kodlama standartları

### 2.1 Genel (zorunlu)

* **Dil:** Kod tanımlayıcıları, yorumlar, hata mesajları, commit mesajları ve belgeler **Türkçe** yazılır. Kütüphane ve standart API adları (ör. `useState`, `addTrack`) olduğu gibi kalır.
* **TypeScript:** İstemci `strict` modda derlenir. `any` yalnızca dış kaynaklı ve tipi bilinmeyen veri için, gerekçe yorumuyla kullanılır.
* **SQL:** Her sorgu **parametreli** yazılır (`$1, $2…`). Kullanıcı girdisi hiçbir zaman sorgu metnine birleştirilmez.
* **Girdi doğrulama:** Sunucuya gelen her gövde, parametre ve sorgu dizesi `zod` ile doğrulanır (`middleware/dogrulama.js`).
* **Yetki:** Her yeni uç nokta `rolGerekli(...)` ile rol denetimi **ve** gerekiyorsa sahiplik denetimi yapar ("bu kayıt bu kullanıcıya mı ait?").
* **Hata mesajları:** Kullanıcıya giden mesajlar Türkçe ve anlaşılır olur. Yığın izi (stack trace) veya SQL hatası kullanıcıya gönderilmez.
* **Gizlilik:** Öğrenci adını başka role gönderen her yanıt `maskeleAd` kullanır.
* **Ölü kod:** Yorum satırına alınmış eski kod bırakılmaz; geçmiş Git'te durur.

### 2.2 Veritabanı (zorunlu)

* Şema değişikliği yalnızca **yeni migration dosyası** ile yapılır: `server/migrations/NNN_kisa_aciklama.sql` (ör. `003_kurum_belge_yetkisi.sql`).
* `main`'e girmiş bir migration dosyası **asla düzenlenmez**; düzeltme için yeni migration yazılır.
* Kısıtlar (CHECK, UNIQUE, FOREIGN KEY) mümkün olduğunca veritabanında da tanımlanır; yalnızca uygulama koduna güvenilmez.

### 2.3 Arayüz (zorunlu)

* Renkler **yalnızca** `tailwind.config.js` içindeki tema adlarıyla kullanılır (`lacivert`, `birincil`, `metin`, `soluk`…). Koda doğrudan yeni renk kodu (`#xxxxxx`) yazılmaz; gerekiyorsa önce temaya eklenir.
* Her yeni renk veya bileşen **açık ve koyu modda** denetlenir. Koyu mod kuralları `client/src/index.css` içindedir; Tailwind'in keyfi sınıfları (`[&_h2]:text-…` gibi) koyu mod kuralına ayrıca eklenmelidir.
* Erişilebilirlik hedefi **WCAG 2.1 AA**: görünür odak halkası, etiketli form alanları, klavyeyle kullanılabilirlik, küçük metinde en az 4,5:1, büyük metinde en az 3:1 kontrast.
* Arayüz metni gerçeği söyler: çalışmayan bir düğme etkin görünmez; devre dışı ise nedeni `title` veya yardım metniyle açıklanır.

### 2.4 Biçim (önerilir)

* Girinti 2 boşluk, tek tırnak, satır sonunda noktalı virgül. Mevcut dosyanın biçimine uyulur.
* Bir fonksiyon tek bir iş yapar; 80 satırı geçiyorsa bölünmesi değerlendirilir.

## 3. Adlandırma kuralları (zorunlu)

| Ne | Kural | Örnek |
|---|---|---|
| React bileşeni ve dosyası | PascalCase, Türkçe | `HizliRandevuModal.tsx`, `TemaDugmesi.tsx` |
| Hook | `use` + PascalCase | `useWebRTC.ts`, `useVeri` |
| Fonksiyon, değişken | camelCase, Türkçe, ASCII harf | `ekranPaylasiminiBaslat`, `talepCakisma` |
| Sabit | BÜYÜK_HARF | `TUM_BRANSLAR`, `DOGRULANMIS` |
| Sunucu modülü | camelCase `.js` | `hizliRandevular.js`, `mesajFiltresi.js` |
| Veritabanı tablo ve sütunu | snake_case, Türkçe, ASCII | `hizli_randevu_talepleri`, `baslangic_zamani` |
| API yolu | kebap-case, Türkçe | `/api/hizli-randevular/:id/kabul` |
| Socket.io olayı | `alan:eylem` | `tahta:ekle`, `medya:durum` |
| Migration | `NNN_snake_case.sql` | `002_hizli_randevu.sql` |
| E2E betiği | kebap-case `.cjs` | `ekran-paylasimi.cjs` |

Tanımlayıcılarda Türkçe karakter (ç, ğ, ı, ö, ş, ü) **kullanılmaz** (`baslangic`, `başlangıç` değil). Kullanıcıya görünen metinlerde Türkçe karakter **zorunludur**.

## 4. Git ve GitHub kuralları

### 4.1 Dallar (zorunlu)

* `main` korunan daldır. `main`'e **doğrudan gönderim (push) yapılmaz**; her değişiklik Pull Request ile gelir.
* Dal adı biçimi: `tur/kisa-aciklama` (küçük harf, Türkçe karakter yok, kelimeler `-` ile).

| Önek | Ne için | Örnek |
|---|---|---|
| `ozellik/` | Yeni özellik | `ozellik/kurum-belge-yetkisi` |
| `duzeltme/` | Hata düzeltme | `duzeltme/koyu-mod-kvkk-kontrast` |
| `guvenlik/` | Güvenlik düzeltmesi | `guvenlik/oturum-suresi` |
| `tasarim/` | Görsel ve tema değişikliği | `tasarim/buton-renkleri` |
| `belge/` | Yalnızca belge | `belge/kural-seti` |
| `test/` | Yalnızca test | `test/hizli-randevu-e2e` |
| `altyapi/` | CI, Docker, Nginx, betikler | `altyapi/turn-sunucusu` |

* Dal kısa ömürlüdür: birleştirilince silinir. Bir haftadan uzun süren işte `main` düzenli olarak dala alınır.
* Herkes kendi dalında çalışır. Başkasının dalına ona sormadan gönderim yapılmaz.

### 4.2 Commit mesajları (zorunlu)

Biçim: **`tür: kısa açıklama`** (Türkçe, Türkçe karakterli, emir kipinde, en çok 72 karakter, sonda nokta yok).

```
özellik: hızlı randevu talebine iptal nedeni ekle
düzeltme: koyu modda KVKK başlıklarının kontrastını düzelt
güvenlik: kurum yöneticisinin belge erişimini kendi eğitmenleriyle sınırla
tasarım: birincil buton rengini temaya taşı
belge: ROADMAP'e pilot fazını ekle
test: ekran paylaşımı uçtan uca testi
altyapı: CI'a Playwright testlerini ekle
```

* Gerekirse boş bir satırdan sonra **neden** yapıldığını anlatan gövde yazılır.
* Bir commit tek bir mantıksal değişiklik içerir. "değişiklikler", "düzeltmeler", "son hali" gibi mesajlar kabul edilmez.
* Yapay zekâ aracıyla üretilen commit'lerde araç, `Co-Authored-By:` satırıyla belirtilir.

### 4.3 Pull Request politikası (zorunlu)

1. Her PR, [`.github/pull_request_template.md`](.github/pull_request_template.md) şablonunu eksiksiz doldurur ve ilgili görev kodunu (ör. `G-07`) belirtir.
2. **CI yeşil olmadan birleştirilmez.** CI: sunucu testleri, istemci derlemesi, bağımlılık taraması (`.github/workflows/ci.yml`).
3. **En az 1 onay zorunludur.** PR sahibi kendi PR'ını onaylayamaz.
4. **Kendi PR'ını incelemesiz birleştirmek yasaktır.** (Geçmiş not: PR #1 ve PR #2 bu kural yokken incelemesiz birleştirildi; sonradan incelendi, bulunan iki hata düzeltildi. Bkz. [CHANGELOG.md](CHANGELOG.md).)
5. Şu alanlara dokunan PR'lar **proje sahibinin (Özlem Sıla Yazıcı) onayını** da gerektirir: kimlik doğrulama ve yetki, `server/src/config.js`, migration'lar, `deploy/`, `docker-compose.yml`, `.github/`, `SECURITY.md`, `RULES.md`.
6. Birleştirme yöntemi: **Squash and merge**. Birleştirilen commit başlığı §4.2 biçimine uyar.
7. Birleştirmeyi, onay alındıktan ve CI yeşil olduktan sonra **PR sahibi** yapar.
8. PR küçük tutulur (önerilir: 400 satırdan az değişiklik). Büyük işler parçalara bölünür.

> **Uygulama notu:** Kural 2 ve 3, 29 Aralık 2026'dan beri GitHub dal korumasıyla (`main-koruma` kural seti) zorunlu tutulur; kuralı atlayabilen kimse yoktur. Kural 5 (proje sahibi onayı) şimdilik ekip sözüdür: tüm modüllere ikinci kod sahibi eklendiğinde "Require review from Code Owners" açılabilir.

## 5. Kod inceleme (code review)

### 5.1 İnceleme sırası (zorunlu, iş yükü eşit dağılsın diye)

| PR'ı açan | Birincil inceleyen | Yedek inceleyen |
|---|---|---|
| Özlem Sıla Yazıcı | Ediba Uslu | Yeşim Şahintürk |
| Ediba Uslu | Yeşim Şahintürk | Özlem Sıla Yazıcı |
| Yeşim Şahintürk | Özlem Sıla Yazıcı | Ediba Uslu |

Birincil inceleyen **2 iş günü** içinde dönmezse PR sahibi yedek inceleyeni ekler. `.github/CODEOWNERS` ilgili modül sahibini ayrıca otomatik ekler.

### 5.2 İnceleyenin kontrol listesi (zorunlu)

* [ ] Kod, PR açıklamasında söylenen işi yapıyor mu? Kod yerelde çalıştırıldı mı?
* [ ] Öğrenci gizlilik kuralları (§1.2) korunuyor mu? Yanıtlarda telefon, T.C., adres, tam soyad var mı?
* [ ] Yeni uç noktada rol ve sahiplik denetimi var mı? SQL parametreli mi? Girdi `zod` ile doğrulanıyor mu?
* [ ] Yeni davranış için test eklendi mi? Hata düzeltmesinde, hatayı yakalayan bir test var mı?
* [ ] Arayüz değişikliği açık **ve** koyu modda denetlendi mi?
* [ ] Depoya gizli bilgi, `.env`, derleme çıktısı veya gerçek kişisel veri girdi mi?
* [ ] Belgeler (README, CHANGELOG, ROADMAP görev durumu) güncellendi mi?

### 5.3 İnceleme dili

Yorum kişiye değil koda yapılır. Engelleyici yorumlar **"Gerekli:"**, öneri yorumları **"Öneri:"** ile başlar. "Gerekli" yorumlar çözülmeden onay verilmez.

## 6. Test kuralları (zorunlu)

* `server` klasöründe `npm test` ve `client` klasöründe `npm run build` her PR'dan önce yerelde çalıştırılır.
* Yeni API davranışı → `server/tests/` altında test. Yeni kullanıcı akışı → `e2e/` altında betik (önerilir).
* Hata düzeltmesinde önce hatayı gösteren test yazılır; test düzeltmesiz kalmalı, düzeltmeyle geçmelidir.
* Arayüz değişikliğinde erişilebilirlik taraması açık ve koyu modda çalıştırılır: `node axe.cjs` ve `KOYU=1 node axe.cjs`.
* Test raporundaki sayılar elle "tahmin" edilmez; yalnızca çalıştırılan testin çıktısı yazılır.

## 7. Yapay zekâ araçlarının kullanımı

Yapay zekâ araçları (Claude, ChatGPT, Copilot vb.) kullanılabilir. Ancak:

1. **Sorumluluk insandadır.** Yapay zekâ ile üretilen her satır, PR'ı açan kişi tarafından okunur, anlaşılır ve çalıştırılır. "Yapay zekâ yazdı" bir gerekçe değildir.
2. **Gizli bilgi verilmez.** Yapay zekâ aracına `.env` içeriği, parola, anahtar, gerçek öğrenci veya eğitmen verisi, kurum belgesi yapıştırılmaz.
3. **Uydurma kabul edilmez.** Yapay zekânın önerdiği kütüphane, API, komut veya ayarın gerçekten var olduğu resmi belgesinden doğrulanır.
4. **Testsiz yapay zekâ kodu birleştirilmez.** Yapay zekâ çıktısı da §6 test kurallarına tabidir.
5. **Şeffaflık:** Yapay zekâ ile önemli ölçüde üretilen PR'ların açıklamasında bu belirtilir ve commit'e `Co-Authored-By:` satırı eklenir.
6. **Kapsam sınırı:** Yapay zekâ aracına bir görev verilirken yalnızca o görevin dosyaları değiştirilir; aracın "iyileştirme" amacıyla ilgisiz dosyalara dokunması kabul edilmez.
7. Güvenlik açısından kritik kod (kimlik doğrulama, yetki, dosya yükleme, gizlilik maskelemesi) yapay zekâ ile değiştirildiyse **proje sahibinin incelemesi** zorunludur.

## 8. Ekip iletişimi ve sorumluluklar

* **Görev takibi:** Her görev GitHub Issues'da açılır ve [ROADMAP.md](ROADMAP.md)'deki görev koduyla etiketlenir. Görevi alan kişi kendini "Assignee" olarak ekler.
* **Görev dağılımı:** Görevler üç ekip üyesi arasında **eşit** dağıtılır. Güncel dağılım ve modül sahiplikleri: [docs/TEAM.md](docs/TEAM.md).
* **Kararlar:** Mimariyi, güvenliği veya kullanıcı deneyimini etkileyen kararlar bir issue'da yazılı alınır ve ilgili belgeye (ROADMAP, SECURITY, ARCHITECTURE) işlenir. Sözlü karar belgelenmeden geçerli sayılmaz.
* **Haftalık eşgüdüm (önerilir):** Haftada bir kez kısa toplantı: bitenler, engeller, sonraki hafta. Notlar ilgili issue'ya yazılır.
* **Engel bildirimi:** 2 iş gününden uzun süren bir engel, teknik koordinatöre (Özlem Sıla Yazıcı) bildirilir.
* **Güvenlik açığı** bulunduğunda herkese açık issue **açılmaz**; [SECURITY.md §11](SECURITY.md#11-güvenlik-açığı-bildirme) izlenir.
* **Belge tutarlılığı:** Bir görev bittiğinde PR sahibi, ROADMAP'teki görev durumunu ve CHANGELOG'u aynı PR'da günceller.

## 9. Kuralların ihlali

* CI'ı veya dal korumasını atlatarak yapılan bir değişiklik fark edildiğinde geri alınır (`git revert`) ve PR ile yeniden açılır.
* Depoya gizli bilgi girmişse yalnızca silmek yetmez: o bilgi **hemen geçersiz kılınır ve yenilenir** (bkz. [SECURITY.md §5](SECURITY.md#5-gizli-bilgi-ve-ortam-değişkenleri)).
