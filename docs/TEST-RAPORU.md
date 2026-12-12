# Test Raporu

**Ölçüm tarihi:** Aralık 2026
**Ortam:** Linux, tek makine. API, PostgreSQL 16 ve tarayıcılar aynı makinede çalıştı.

Bu nedenle ağ gecikmesi içeren hedefler, yalnızca sunucu tarafı ve benzetimli ağ koşullarıyla doğrulandı. Gerçek kullanıcı ağlarında yeniden ölçülmelidir.

## 1. API testleri (Vitest + Supertest)

`cd server && npm test`: **41 / 41 başarılı.**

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
  * Gözlemcide video öğesi yoktu; tahta gözlemcide görüntülendi.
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

`axe.cjs`: anonim kullanıcı ve 4 rol için **35 sayfa, 0 ihlal**.

İlk taramada 11 ihlal türü bulundu. Hepsi giderildi:

* **Kontrast:**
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
