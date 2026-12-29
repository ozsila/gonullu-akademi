# Test Raporu

**İlk ölçüm:** 12–23 Aralık 2026 (v0.1.x) · **Son ölçüm:** 29 Aralık 2026 (v0.2.0: hızlı randevu, ekran paylaşımı, mor tema, koyu mod dahil)
**Ortam:** Linux, tek makine. API, PostgreSQL 16 ve tarayıcılar aynı makinede çalıştı.

Bu nedenle ağ gecikmesi içeren hedefler, yalnızca sunucu tarafı ve benzetimli ağ koşullarıyla doğrulandı. Gerçek kullanıcı ağlarında yeniden ölçülmelidir.

## 0. Son ölçüm özeti – 29 Aralık 2026 (v0.2.0)

Ekibin PR #1 (hızlı randevu, ekran paylaşımı) ve PR #2 (mor tema, koyu mod) değişiklikleri birleştirildikten sonra **tüm** test seti yeniden çalıştırıldı.

| Test | Sonuç |
|---|---|
| API testleri | **50 / 50** başarılı (önceki 41 + hızlı randevu 8 + ekran paylaşımı soket testi 1) |
| Tip denetimi ve üretim derlemesi | Hatasız |
| `npm audit --omit=dev` | Sunucu ve istemcide 0 açık |
| `gezinti.cjs` | Tüm sayfalar açıldı, sorun 0 |
| `akislar.cjs` | Tüm akışlar çalıştı (test betiğindeki bir hata düzeltildikten sonra, aşağıya bakın) |
| `canli.cjs` (Docker + TLS üzerinden) | Sorun 0 |
| `hizli-randevu.cjs` (yeni, Docker + TLS üzerinden) | **6 / 6** kontrol geçti |
| `ekran-paylasimi.cjs` (yeni, Docker + TLS üzerinden) | **7 / 7** kontrol geçti (bulunan hata düzeltildikten sonra) |
| `axe.cjs` açık mod, 35 sayfa | 0 ihlal |
| `axe.cjs` **koyu mod**, 35 sayfa | 0 ihlal (bulunan hata düzeltildikten sonra) |
| Ek ekranlar: hızlı randevu penceresi, etüt ön odası, canlı oda (açık + koyu) | 0 ihlal |
| Yük testi, 250 oda | 500/500 soket, 146 321 tahta olayı **0 kayıp**, p95 **1,8 ms**, sohbet p95 5,8 ms, HTTP 1 245 istek/s, %54,7 CPU, 309 MB |
| Performans (Docker + Nginx, yavaş profil) | LCP en çok **632 ms** (`/`) |
| Docker yığını | TLS 1.2 reddedildi, HSTS/CSP/nosniff mevcut, `/uploads/ozel/...` → 404, sağlık denetimi `ok` |

**Bu ölçümde bulunan ve düzeltilen hatalar:**

1. **Ekran paylaşımı, düşük bant:** Karşı taraf düşük bant modunu açtığında paylaşılan ekran yine tam hızda gönderiliyordu: 3 saniyede ~188 000 bayt, normal paylaşımla aynı. Düzeltmeden sonra ~25 000 bayt; bu, kapatılmış video izinin gönderdiği seyrek boş karelerdir. `ekran-paylasimi.cjs` düzeltme geri alındığında **kalıyor**, düzeltmeyle **geçiyor**.
2. **Koyu mod, `/kvkk`:** `h2` başlıkları koyu zeminde #3B1F6B renginde kaldı; kontrast 1,29:1 (gereken en az 3:1). Koyu mod kuralı eklendi; tarama 0 ihlal.
3. **Test betiği `akislar.cjs`:** Randevunun her zaman aynı eğitmene gittiğini varsayıyordu. Eğitmen listesinin sırası değişince yanlış eğitmenle giriş yapıp onay adımını sessizce atlıyordu ("bekleyen talep: 0"). Eğitmen artık randevu mesajından bulunuyor.

Aşağıdaki bölümler ilk ölçümün (v0.1.x) ayrıntılarıdır; değerler v0.2.0'da da geçerliliğini korudu veya yukarıda güncellendi.

## 1. API testleri (Vitest + Supertest)

`cd server && npm test`: v0.1.x'te **41 / 41**, v0.2.0'da **50 / 50 başarılı.**

Kapsanan konular:

* Kayıt, giriş, parola değiştirme ve sıfırlama.
* Argon2id özeti (veritabanında düz metin parola yok).
* Rol ve sahiplik yetkileri.
* Kurum yöneticisinin yalnızca kendi sevgi evini görmesi.
* Soyadı maskeleme: başka role giden yanıtlarda telefon ya da tam soyad olmaması.
* Mesaj filtresi: telefon, e-posta, sosyal medya ve dış buluşma.
* Randevu çakışması ve iptal kuralları.
* Kitap ilanında zorunlu kapak ve iç sayfa fotoğrafı, dosya imzası denetimi.
* Talep ve teslimat durum geçişleri.
* Canlı etüt Socket.io akışı:
  * Katılım penceresi ve yetkisiz katılımın reddi.
  * Sinyalin yalnızca katılımcılara gitmesi.
  * Tahta ve sohbet olayları.
  * 60 dakikada otomatik bitiş.
  * Değerlendirme.
* Hızlı randevu (v0.2.0, `hizli-randevu.test.js`, 8 test):
  * Saat başı olmayan ve geçmiş zamanlı talebin reddi; veritabanı kısıtları.
  * Kimliksiz 401, CSRF başlığı olmadan 403, yanlış rol 403.
  * Yalnızca aynı branş ve seviyedeki doğrulanmış eğitmenlere bildirim; öğrenci adının maskelenmesi.
  * Günlük 3 etüt / bekleyen talep sınırı; iptal yetkileri; süre aşımı görevi; mevcut boş dilimin yeniden kullanılması.

## 2. Yük testi: 250 eşzamanlı etüt

`cd server && npm run test:yuk -- 250`

* **Kurulum:** 250 oda, 500 Socket.io istemcisi (her odada bir eğitmen ve bir öğrenci).
* **Trafik:** Her eğitmen tahtaya saniyede 20 olay gönderdi; her öğrenci 5 saniyede bir sohbet mesajı attı.
* **HTTP ölçümü:** Soket trafiği bittikten sonra, 500 soket açık ama boştayken autocannon ile `/api/kitaplar` ölçüldü.

| Ölçüm | Sonuç |
|---|---|
| Odaya katılım | 500/500 istemci yaklaşık 1 s içinde, 0 hata |
| Tahta olayı iletimi | 146 325 olay, **0 kayıp**; gecikme p50 0,4 ms · **p95 1,3 ms** · p99 3 ms · en çok 11,7 ms |
| Sohbet (onaylı gönderim) | p50 2,2 ms · p95 4,7 ms · 0 hata |
| HTTP `/api/kitaplar` | yaklaşık 1 294 istek/s · p50 35 ms · p99 63 ms · 0 hata |
| Sunucu kaynakları | yaklaşık %50 CPU (tek çekirdek eşdeğeri) · en çok 314 MB RSS |

**150 ms hedefi:** Sunucunun eklediği gecikme 150 ms hedefinin çok altında kaldı. Ses ve görüntü P2P (WebRTC) aktığı için sunucu yükünden etkilenmez. Uçtan uca gecikme kullanıcıların ağına bağlıdır; odadaki bağlantı rozeti ölçülen RTT'yi gösterir.

**Bulgu ve düzeltme:** Socket.io `connectionStateRecovery` özelliği bellek kullanımını 708 MB'a çıkarıyordu. Oda istemci tarafında zaten yeniden kurulduğu için özellik kapatıldı; bellek 314 MB'a indi.

## 3. Uçtan uca testler (Playwright, Chromium)

| Betik | Sonuç |
|---|---|
| `gezinti.cjs` | Tüm genel sayfalar ve 4 rol panelinin tüm menü sayfaları doğru başlıkla açıldı. Konsol hatası: **0** |
| `canli.cjs` | Aşağıda ayrıntılı |
| `akislar.cjs` | Aşağıda ayrıntılı |
| `mobil.cjs` | 390 px genişlikte hamburger menü çalışıyor; 6 sayfada yatay taşma 0 px |

**`canli.cjs`:** İki ayrı tarayıcı bağlamı, sahte kamera ve mikrofonla çalıştı.

* WebRTC 87–96 ms içinde bağlandı; uzak ses ve görüntü izleri canlı (640 px).
* Tahta pikselleri iki tarafta aynıydı (3764 = 3764). Geri alma eşitlendi.
* Sohbet karşıya ulaştı; telefon numarası içeren mesaj engellendi.
* Kurum gözlemcisi:
  * Katılımcılar gözlemci rozetini gördü.
  * Gözlemciye WebRTC sinyali iletilmediği için gözlemci görüntü ve ses almadı; tahta gözlemcide görüntülendi. (v0.2.0'dan itibaren sayfada ekran paylaşımı için boş ve gizli bir `<video>` öğesi bulunur; akış bağlanmaz.)
* Düşük bant modunda görüntü karşı tarafta da kapandı.
* Eğitmen "Etüdü bitir" deyince öğrencide bitiş ekranı açıldı; değerlendirme kaydedildi.
* Sayfa hatası: **0**.

**`akislar.cjs`:** Şu akışlar uçtan uca çalıştı:

* Randevu oluşturma ve eğitmen onayı.
* Tekil ve haftalık müsaitlik ekleme.
* Bağışçının fotoğraflı ilanı. Kurum onayı, kullanılabilirlik beyanı işaretlenmeden reddedildi, işaretlenince yapıldı.
* Öğrencinin kitap talebi; kurumun teslim noktası onayı; bağışçının "yolda" işaretlemesi.
* Mesaj filtresi.
* Öğrenci onayı.
* Belgeler açılmadan eğitmen doğrulamasının engellenmesi.

**Docker yığını üzerinden doğrulama:** `canli.cjs`, `gezinti.cjs`, `axe.cjs` ve `perf.cjs`, Nginx + TLS 1.3 + CSP arkasındaki `docker compose` yığınına karşı yeniden çalıştırıldı ve aynı sonuçları verdi.

## 4. Erişilebilirlik: WCAG 2.1 A/AA (axe-core)

`axe.cjs`: anonim kullanıcı ve 4 rol için **35 sayfa, 0 ihlal**. v0.2.0'dan itibaren koyu modda da çalıştırılır: `KOYU=1 node axe.cjs` → 0 ihlal.

İlk ölçüm (v0.1.x, mavi tema) bulguları:

İlk taramada 11 ihlal türü bulundu. Hepsi giderildi:

* **Kontrast (mavi tema, artık kullanılmıyor):**
  * Birincil mavinin #1677C8 küçük metindeki oranı 4,29 idi. Küçük metinler için #1265AA kullanıldı.
  * Durum renklerine koyu metin tonları eklendi.
* **Erişilebilir adlar:** Görünür etiketle uyumsuz `aria-label` değerleri düzeltildi.
* **Yapı:** Profil sayfasındaki `dl` yapısı düzeltildi.
* **Opaklık:** Takvimde opaklıkla soluklaştırılan geçmiş günler, kontrastı korunan bir zemin rengiyle gösterildi.

Ek olarak:

* Tüm formlarda etiketler kullanıldı; hatalar `role="alert"` ile duyuruluyor.
* Tahta araç çubuğu `role="toolbar"` ve radyo grupları ile klavyeyle kullanılabiliyor.
* Odak halkaları görünür.

## 5. Sayfa yükleme performansı (hedef < 1,5 s)

Üretim derlemesi, Nginx (gzip, TLS 1.3) arkasında ölçüldü.

| Sayfa | Kısıtlamasız LCP | 4× yavaş CPU + 10 Mbit/s, 40 ms gecikme LCP | Aktarım |
|---|---|---|---|
| `/` | 164 ms | 600 ms | ~290 KB |
| `/kitap-paylasimi` | 120 ms | 496 ms | ~298 KB |
| `/giris` | 104 ms | 480 ms | ~294 KB |
| `/nasil-calisir` | 132 ms | 540 ms | ~293 KB |

**İyileştirme:** Beş ayrı Inter yazı tipi ağırlığı yerine değişken (variable) Inter yazı tipine geçildi. Aktarım yaklaşık 457 KB'tan yaklaşık 293 KB'a indi. Paneller ve canlı etüt odası ayrı parçalar (lazy chunk) olarak yükleniyor.

## 6. Dağıtım doğrulaması (docker compose)

* HTTP → HTTPS 301 yönlendirmesi çalışıyor.
* TLS bağlantısı **TLSv1.3 / TLS_AES_256_GCM_SHA384** ile kuruldu. `--tls-max 1.2` ile bağlantı **reddedildi**.
* HSTS, CSP, Permissions-Policy, nosniff ve Referrer-Policy başlıkları mevcut.
* `/api/saglik` → `{"durum":"ok","veritabani":"ok"}`; Socket.io el sıkışması ve WebSocket yükseltmesi çalışıyor.
* `/uploads/ozel/...`, `..%2f` ile dizin dışına çıkma denemesi ve `/uploads/kitaplar/x.php` → **404**.
* `/assets/*`: gzip ve `Cache-Control: public, max-age=31536000, immutable`.
* `npm run yedekle`: dump üretildi ve `pg_restore --list` ile doğrulandı.

**Ortam notu:** Ölçüm yapılan ortamın ağ kısıtları nedeniyle imajlar, ortamın kök sertifikası eklenmiş geçici bir Dockerfile kopyasıyla derlendi. API imajındaki `postgresql16-client` paketi o ortamda indirilemediği için yedekleme ayrıca ana makinede doğrulandı. Depodaki Dockerfile'lar değiştirilmedi; normal bir sunucuda olduğu gibi çalışır.

## 7. Doğrulanamayanlar

* Gerçek kullanıcı ağlarında, farklı NAT ve güvenlik duvarlarında WebRTC bağlantı oranı. TURN sunucusu gereklidir.
* Üretim donanımında yük testi. Aynı betik orada yeniden çalıştırılmalıdır.
* Ekran okuyucu ile elle kullanılabilirlik testi. axe otomatik denetimi WCAG kriterlerinin yalnızca bir kısmını kapsar.
* Gerçek SMTP ile e-posta teslimi.
* Ekran paylaşımının Firefox, Safari ve mobil tarayıcılarda çalışması (yalnızca Chromium ile test edildi; G-05).
* Koyu modun gerçek ekranlarda görsel değerlendirmesi (otomatik kontrast taraması dışında).

Planlanan elle testler ve sorumluları: [ROADMAP.md](../ROADMAP.md) G-05, G-12, G-13, G-14, G-15.
