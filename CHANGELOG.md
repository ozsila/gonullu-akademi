# Değişiklik Günlüğü

Bu dosya projedeki önemli değişiklikleri sürüm sürüm listeler. Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/) önerisine, sürüm numaraları [Semantik Sürümleme](https://semver.org/lang/tr/) kuralına uyar.

Başlıklar: **Eklendi** · **Değişti** · **Düzeltildi** · **Güvenlik** · **Kaldırıldı**

Kural: Her PR, kendi değişikliğini "Yayımlanmadı" bölümüne ekler ([RULES.md §8](RULES.md#8-ekip-iletişimi-ve-sorumluluklar)). Sürüm etiketlenirken bu bölüm sürüm numarasıyla yeniden adlandırılır.

---

## [Yayımlanmadı]

### Eklendi
- Vercel (site) + Render (API, PostgreSQL) ile yayın desteği: `client/vercel.json`, README'de kurulum adımları.
- Canlı oda için kısa ömürlü bağlantı anahtarı (`GET /api/kimlik/soket-anahtari`, 2 dakika). Site ve API ayrı alan adlarında çalışırken Socket.io bu anahtarla doğrulanır; anahtar oturum çerezi yerine, oturum tokenı da anahtar yerine kullanılamaz (testli).
- `TRUST_PROXY` ortam değişkeni (varsayılan 1; Vercel + Render için 2) ve istemcide `VITE_SOKET_URL`.

## [0.2.0] – 2026-12-29

Ekip özellikleri, bu özelliklerin incelenmesi ve ekip kural seti.

### Eklendi
- **Hızlı randevu** (Ediba Uslu, PR #1): Öğrenci saat başı için talep açar. Branşı ve sınav seviyesi uyan, doğrulanmış eğitmenlere bildirim gider. İlk kabul eden eğitmenle 60 dakikalık oda oluşur. Kabul edilmeyen talebin süresi, başlangıç saati geçince dolar. Migration `002_hizli_randevu.sql`, 8 API testi.
- **Ekran paylaşımı** (Ediba Uslu, PR #1): Canlı etüt odasında "Ekranı paylaş" düğmesi; karşı tarafta paylaşılan ekran büyük görünümde açılır; mobilde ayrı sekme. 1 soket testi (`canli-etut.test.js`).
- **Mor tema ve koyu mod** (Yeşim Şahintürk, PR #2): Yeni renk paleti ve yeni buton renkleri; tercihi tarayıcıda saklanan koyu mod düğmesi.
- Uçtan uca testler: `e2e/ekran-paylasimi.cjs` (7 kontrol), `e2e/hizli-randevu.cjs` (6 kontrol).
- Erişilebilirlik taramasına koyu mod desteği: `KOYU=1 node axe.cjs`.
- Ekip kural seti ve belgeleri: `RULES.md`, `ROADMAP.md`, `PHASES.md`, `SECURITY.md`, `CHANGELOG.md`, `docs/ARCHITECTURE.md`, `docs/TEAM.md`, `docs/CONTRIBUTING.md`.
- GitHub: CI iş akışı (`.github/workflows/ci.yml`), PR şablonu, `CODEOWNERS`.

### Düzeltildi
- **Ekran paylaşımı, düşük bant:** Karşı taraf düşük bant modundayken paylaşılan ekran görüntüsü tam hızda göndermeye devam ediyordu (3 saniyede ~188 KB). Kamera için geçerli olan kural ekran paylaşımına da uygulandı; artık yalnızca seyrek boş kare gidiyor (~25 KB). `client/src/pages/etut/CanliEtutOdasi.tsx`.
- **Koyu mod, KVKK sayfası:** Bilgi sayfalarındaki başlıklar koyu zeminde koyu mor kaldığı için okunmuyordu (kontrast 1,29:1). Koyu mod kuralı eklendi. `client/src/index.css`.
- **API testi, saate bağlı çakışma:** `tests/yardimci.js` içindeki `dilimOlustur`, testin çalıştığı saate göre tam saat başına denk gelebiliyor ve aynı eğitmenin haftalık dilimiyle çakışıyordu. CI'ın ilk çalışmasında (Salı 09:36 UTC) yakalandı. Saat başına denk gelen test dilimi 1 dakika kaydırılıyor.
- **E2E testi `akislar.cjs`:** Randevunun hangi eğitmene gittiğini sabit varsayıyordu; eğitmen listesinin sırası değiştiğinde onay adımını sessizce atlıyordu. Eğitmen artık randevu mesajından bulunuyor.

### Kaldırıldı
- `client/tsconfig.tsbuildinfo` derleme çıktısı depodan çıkarıldı ve `.gitignore`'a eklendi.

### Not
- PR #1 ve PR #2, PR inceleme kuralı yazılmadan önce yazarları tarafından incelemesiz birleştirildi. İnceleme 29 Aralık 2026'da sonradan yapıldı; bulunan iki hata yukarıda "Düzeltildi" altındadır.

## [0.1.1] – 2026-12-23

### Güvenlik
- Örnek `.env` dosyasındaki herkese açık `JWT_SECRET` değeriyle sahte oturum (ör. kurum yöneticisi) açılabiliyordu. Bu değerler ve 32 karakterden kısa anahtarlar artık reddediliyor: üretimde sunucu başlamıyor, geliştirmede bilgisayara özel rastgele anahtar üretiliyor (`server/.yerel-jwt-anahtari`, depoya girmez).
- Geliştirme modunda API yalnızca `127.0.0.1` adresini dinliyor; aynı ağdaki başka cihazlar erişemiyor.

### Kaldırıldı
- `server/.test-uploads` test klasörü depodan çıkarıldı.

## [0.1.0] – 2026-12-12

İlk tam sürüm.

### Eklendi
- Dört rol: öğrenci, gönüllü eğitmen, kitap bağışçısı, kurum yöneticisi (sevgi evi). Kayıt ve onay akışları.
- Eğitmen bulma, müsaitlik takvimi, randevu oluşturma, onay ve iptal kuralları.
- 60 dakikalık canlı etüt odası: WebRTC görüntü/ses, ortak beyaz tahta, sohbet, sunucu saatine bağlı sayaç, kurum gözlemcisi, düşük bant modu, değerlendirme.
- Kitap paylaşımı: fotoğraflı ilan, kurum onayı, talep → adres onayı → yolda → teslim.
- Mesajlaşma (sunucu tarafı filtreli), bildirimler, denetim kaydı, saklama süreleri.
- Docker Compose + Nginx (TLS 1.3) dağıtımı, yedekleme betiği.
- API testleri, yük testi, uçtan uca, erişilebilirlik ve performans betikleri; sonuçlar `docs/TEST-RAPORU.md`.
- Windows için `baslat.bat` ve VS Code görevleri (2026-12-15: Windows'ta `npm.cmd` kullanımı).
