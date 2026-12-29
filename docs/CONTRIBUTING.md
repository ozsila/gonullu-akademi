# Katkı Rehberi

Bu rehber, projeye ilk kez katkı verecek birinin baştan sona izleyeceği adımları anlatır. Kurallar: [RULES.md](../RULES.md). Sistemin yapısı: [ARCHITECTURE.md](ARCHITECTURE.md).

---

## 1. Kurulum

**Gereksinimler:** Node.js 22 veya üstü, PostgreSQL 16, Git.

Kurulum adımları [README.md – Yerel geliştirme kurulumu](../README.md#yerel-geliştirme-kurulumu) bölümündedir. Kısaca:

```bash
git clone https://github.com/ozsila/gonullu-akademi.git
cd gonullu-akademi
# Veritabanlarını oluşturun: gonullu_akademi ve gonullu_test (README'ye bakın)
cd server && cp .env.example .env && npm ci && npm run seed && npm run dev
# ikinci terminal:
cd client && npm ci && npm run dev        # http://localhost:5173
```

**Windows:** PowerShell'de `npm` komutu "running scripts is disabled" hatası verirse `npm.cmd` kullanın ya da bir kez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` çalıştırın. Projeyi OneDrive klasörünün **dışında** tutun. Uygulamayı tek tıkla başlatmak için `baslat.bat` veya VS Code'da `Ctrl+Shift+B`.

`.env` dosyanıza gerçek parola veya anahtar yazdıysanız bu dosyayı **hiçbir yere** göndermeyin ([SECURITY.md §5](../SECURITY.md#5-gizli-bilgi-ve-ortam-değişkenleri)).

## 2. Görev seçme

1. [ROADMAP.md §4](../ROADMAP.md#4-öncelikli-görev-listesi) listesinden size atanmış bir görevi seçin (ör. `G-06`).
2. GitHub Issues'da bu görev için issue yoksa açın: başlık `G-06: E2E testlerini CI'a ekle`.
3. Kendinizi issue'ya "Assignee" olarak ekleyin.

## 3. Dal açma ve geliştirme

```bash
git checkout main
git pull
git checkout -b test/e2e-ci          # biçim: tur/kisa-aciklama (RULES.md §4.1)
```

* Küçük ve anlamlı commit'ler atın. Mesaj biçimi `tür: kısa açıklama`:

  ```bash
  git commit -m "altyapı: CI'a Playwright işini ekle"
  ```

* Veritabanı değişikliği gerekiyorsa yeni bir migration dosyası ekleyin (ör. `server/migrations/003_...sql`). Eski migration dosyalarını düzenlemeyin.
* Arayüzde yeni renk kullanıyorsanız koyu mod karşılığını `client/src/index.css` dosyasına ekleyin.

## 4. Testleri çalıştırma

PR açmadan önce **zorunlu** olanlar:

```bash
cd server && npm test                 # API testleri: hepsi geçmeli
cd client && npm run build            # tip denetimi + derleme: hatasız olmalı
```

Uygulama çalışırken (`npm run dev`), ilgili olduğunda:

```bash
cd e2e && npm install                 # ilk seferde
npm run gezinti                       # tüm sayfalar açılıyor mu
npm run akislar                       # randevu, ilan, talep, mesaj filtresi, onaylar
npm run hizli-randevu                 # hızlı randevu: talep → kabul
npm run erisilebilirlik               # WCAG taraması, açık mod
KOYU=1 node axe.cjs                   # WCAG taraması, koyu mod (Windows PowerShell: $env:KOYU=1; node axe.cjs)
npm run mobil                         # 390 px genişlikte taşma
```

Canlı oda testleri için önce bir canlı etüt oluşturun:

```bash
cd server && npm run seed -- --canli  # çıktıdaki /etut/<id> numarasını alın
cd e2e && node canli.cjs <id>
cd server && npm run seed -- --canli  # ekran paylaşımı için yeni bir etüt
cd e2e && node ekran-paylasimi.cjs <id>
```

Performans ve yük testleri (sürüm öncesinde):

```bash
cd client && npm run build && npm run preview     # ayrı terminalde açık kalsın
cd e2e && npm run performans
cd server && npm run test:yuk                     # 250 oda, test veritabanını kullanır
```

Sonuçları değiştiren bir iş yaptıysanız [TEST-RAPORU.md](TEST-RAPORU.md)'yi yalnızca **gerçekten çalıştırdığınız** testlerin çıktısıyla güncelleyin.

## 5. Pull Request açma

```bash
git push -u origin test/e2e-ci
```

1. GitHub'da **Compare & pull request** düğmesine basın. Hedef dal: `main`.
2. Açılan şablonu ([`.github/pull_request_template.md`](../.github/pull_request_template.md)) eksiksiz doldurun. Görev kodunu yazın.
3. İnceleyen olarak sıradaki kişiyi ekleyin ([RULES.md §5.1](../RULES.md#51-inceleme-sırası-zorunlu-iş-yükü-eşit-dağılsın-diye)). CODEOWNERS modül sahibini otomatik ekler.
4. CI'ın yeşil olmasını bekleyin. Kırmızıysa ayrıntıya tıklayın, hatayı yerelde tekrar oluşturup düzeltin.
5. Aynı PR'da `CHANGELOG.md` dosyasının "Yayımlanmadı" bölümüne bir satır ekleyin ve `ROADMAP.md`'de görevin durumunu güncelleyin.

## 6. İnceleme ve birleştirme

* İnceleyen "Gerekli:" diye başlayan yorum yazdıysa düzeltip yeni commit gönderin; yorumu "Resolve" etmeyi inceleyene bırakın.
* Onay alındı **ve** CI yeşilse PR'ı **siz** birleştirin: **Squash and merge**. Başlığın commit biçimine uyduğunu kontrol edin.
* Birleştirdikten sonra dalı silin ve yerelde `main`'e dönün:

  ```bash
  git checkout main && git pull && git branch -d test/e2e-ci
  ```

## 7. Yapay zekâ aracıyla çalışırken

[RULES.md §7](../RULES.md#7-yapay-zekâ-araçlarının-kullanımı) kuralları geçerlidir. Özetle: çıktıyı okuyup anlayın ve test edin; araca gizli bilgi veya gerçek kişisel veri vermeyin; PR açıklamasında yapay zekâ kullandığınızı belirtin.

## 8. Yardım

Takıldığınız bir konu 2 iş gününden uzun sürerse issue'ya yazın ve teknik koordinatörü (Özlem Sıla Yazıcı) etiketleyin. Güvenlik açığı bulduysanız herkese açık issue **açmayın**: [SECURITY.md §11](../SECURITY.md#11-güvenlik-açığı-bildirme).
