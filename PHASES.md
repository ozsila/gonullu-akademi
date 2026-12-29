# Gönüllü Akademi – Proje Fazları

**Son güncelleme:** 29 Aralık 2026 · **Şu anki faz:** Faz 4 – Kararlılık ve ekip süreci (🔄)

Bu belge projenin geçmiş, şimdiki ve gelecek fazlarını, her fazın **bitirme kriterlerini** ve kriterlerin karşılanıp karşılanmadığını gösterir. Bir faz, kriterlerinin **tamamı** testle veya yazılı kanıtla doğrulanmadan "tamamlandı" sayılmaz.

Görev kodları (G-xx) [ROADMAP.md](ROADMAP.md)'ye aittir.

> ✅ Karşılandı · 🔄 Devam ediyor · ⏳ Başlanmadı · ⚠️ Kısmen karşılandı (açıklamalı) · 🚫 Dış etkene bağlı

---

## Genel görünüm

| Faz | Ad | Tarih | Durum |
|---|---|---|---|
| 0 | Gereksinim ve kapsam | Aralık 2026 | ✅ (bir eksikle, bkz. aşağı) |
| 1 | Çekirdek platform | 12 Aralık 2026 | ✅ |
| 2 | Güvenlik sertleştirme | 23 Aralık 2026 | ✅ |
| 3 | Ekip özellikleri | 23 Aralık 2026 | ✅ (Faz 4'teki incelemeyle) |
| 4 | Kararlılık ve ekip süreci | 29 Aralık 2026 – | 🔄 **Şu an** |
| 5 | Pilot hazırlığı | – | ⏳ |
| 6 | Pilot ve geri bildirim | – | ⏳ |

---

## Faz 0 – Gereksinim ve kapsam ✅

**Yapılanlar:** Proje istemi (roller, etüt kuralları, gizlilik kuralları, renk paleti, teknoloji yığını, performans hedefleri) belirlendi.

| Bitirme kriteri | Durum |
|---|---|
| Roller ve kullanıcı akışları yazılı | ✅ İstem metni |
| Gizlilik kuralları yazılı | ✅ İstem metni → [RULES.md §1](RULES.md#1-temel-ilkeler-zorunlu) |
| Ekran taslakları ve ER diyagramı | ⚠️ *Proje Analiz ve Tasarım Raporu* geliştiriciye iletilmedi. Arayüz ve veri modeli istem metnine göre tasarlandı. Rapor sağlanırsa karşılaştırılmalıdır. |

## Faz 1 – Çekirdek platform ✅ (v0.1.0)

**Yapılanlar:** React + Express + PostgreSQL uygulaması; 4 rol paneli; randevu ve canlı etüt; kitap paylaşımı; Docker dağıtımı; testler.

| Bitirme kriteri | Kanıt | Durum |
|---|---|---|
| 4 rolün tüm menü sayfaları açılıyor | `e2e/gezinti.cjs`: tüm sayfalar, konsol hatası 0 | ✅ |
| Canlı etüt iki tarayıcı arasında çalışıyor | `e2e/canli.cjs`: WebRTC bağlandı, tahta ve sohbet eşit, gözlemci çalışıyor | ✅ |
| Öğrenci gizliliği testle denetleniyor | `server/tests/api.test.js`: telefon/tam soyad sızmıyor | ✅ |
| WCAG 2.1 AA | `e2e/axe.cjs`: 35 sayfa 0 ihlal | ✅ |
| LCP < 1,5 s | `e2e/perf.cjs`: en çok 600 ms | ✅ |
| 250 eşzamanlı etüt | `npm run test:yuk`: 0 kayıp, p95 1,3 ms | ✅ (tek makine) |
| TLS 1.3 dağıtım | docker compose + curl: TLS 1.2 reddedildi | ✅ |

## Faz 2 – Güvenlik sertleştirme ✅ (v0.1.1)

**Yapılanlar:** Ekip üyesinin bildirimi üzerine yapılan incelemede, örnek `.env` dosyasındaki herkese açık JWT anahtarıyla sahte oturum açılabildiği bulundu ve kapatıldı. Geliştirme sunucusunun ağa açık olması da kapatıldı.

| Bitirme kriteri | Kanıt | Durum |
|---|---|---|
| Örnek anahtarla üretilen sahte oturum reddediliyor | Sahte token → 401 | ✅ |
| Üretimde zayıf anahtarla sunucu başlamıyor | Üretim modunda hata verip duruyor | ✅ |
| Geliştirme API'si yalnızca `127.0.0.1` dinliyor | Dış IP'den bağlantı reddedildi | ✅ |
| Rol taraması: parola özeti, token, telefon sızmıyor | 6 rol ile tarama | ✅ |

## Faz 3 – Ekip özellikleri ✅ (v0.2.0'ın parçası)

**Yapılanlar:**
* Ediba Uslu: **hızlı randevu** (PR #1) ve **ekran paylaşımı** (PR #1).
* Yeşim Şahintürk: **mor tema** ve **koyu mod** (PR #2).

| Bitirme kriteri | Kanıt | Durum |
|---|---|---|
| Hızlı randevu API'si testli | `server/tests/hizli-randevu.test.js`: 8 test (toplam 50/50) | ✅ |
| Hızlı randevu arayüzü uçtan uca çalışıyor | `e2e/hizli-randevu.cjs`: talep → kabul → iki tarafta görünür; branşı uymayan eğitmen görmüyor | ✅ (Faz 4'te eklendi) |
| Ekran paylaşımı iki tarayıcı arasında çalışıyor | `e2e/ekran-paylasimi.cjs`: 7/7 kontrol | ✅ (Faz 4'te bulunan hata düzeltildikten sonra) |
| Koyu mod erişilebilir | `KOYU=1 node axe.cjs`: 35 sayfa 0 ihlal | ✅ (Faz 4'te bulunan hata düzeltildikten sonra) |
| PR'lar incelenerek birleştirildi | PR #1 ve #2 yazarı tarafından incelemesiz birleştirildi | ⚠️ Kural o tarihte yoktu; inceleme Faz 4'te sonradan yapıldı |

## Faz 4 – Kararlılık ve ekip süreci 🔄 (v0.2.0 → v0.3.0)

**Amaç:** Ekip özelliklerini doğrulamak, bulunan hataları gidermek, ekibin birlikte güvenle çalışabileceği kuralları ve otomasyonu kurmak.

**Bu fazda tamamlananlar (29 Aralık 2026):**
* Tüm proje incelendi. 2 uygulama hatası ve 1 test hatası bulunup düzeltildi; ayrıntı [CHANGELOG.md](CHANGELOG.md).
* Kural seti ve belgeler yazıldı: RULES, ROADMAP, PHASES, SECURITY, CHANGELOG, ARCHITECTURE, TEAM, CONTRIBUTING.
* CI iş akışı, PR şablonu ve CODEOWNERS eklendi.
* Derleme çıktısı (`tsconfig.tsbuildinfo`) depodan çıkarıldı.

| Bitirme kriteri | Görev | Durum |
|---|---|---|
| Tüm testler yeşil (API, derleme, E2E, erişilebilirlik açık + koyu, yük, Docker) | – | ✅ 29 Aralık 2026, yerelde |
| Kural seti ve belgeler `main`'de | PR #3 | 🔄 İnceleme bekliyor |
| CI GitHub'da yeşil çalışıyor | G-02 | ✅ PR #3'te iki iş de yeşil (ilk çalışmada saate bağlı bir test hatası yakalandı ve düzeltildi) |
| `main` dal koruması etkin | G-01 | ✅ 29.12.2026: PR + 1 onay + 2 CI kontrolü zorunlu; doğrudan push reddediliyor |
| Düzeltmeler modül sahiplerince incelendi | G-03, G-04 | ⏳ |
| E2E testleri CI'da | G-06 | ⏳ |
| Kurum belge erişimi kararı | G-07 | ⏳ |
| Tarayıcı uyumluluk tablosu | G-05 | ⏳ |
| Tasarım kararı belgelendi | G-10 | ⏳ |

## Faz 5 – Pilot hazırlığı ⏳ (v0.4.0)

**Amaç:** Gerçek kullanıcıların güvenle kullanabileceği bir staging ortamı.

| Bitirme kriteri | Görev | Durum |
|---|---|---|
| Hukuki metinler incelendi, kurum protokolü hazır | G-08 | 🚫 Hukukçuya bağlı |
| E-posta gerçek sağlayıcıyla gidiyor | G-09 | ⏳ |
| Staging sunucusu HTTPS ile çalışıyor | G-11 | ⏳ |
| TURN ile farklı ağlarda görüntülü bağlantı | G-12 | ⏳ |
| Ekran okuyucu testi | G-13 | ⏳ |
| Staging'de 250 odalı yük testi | G-14 | ⏳ |
| Gerçek telefonlarda mobil test | G-15 | ⏳ |
| Otomatik yedekleme + geri yükleme tatbikatı | G-16 | ⏳ |
| SECURITY.md'deki "yüksek" riskler kapatıldı veya yazılı kabul edildi | – | ⏳ |

## Faz 6 – Pilot ve geri bildirim ⏳ (v1.0.0)

**Amaç:** Tek bir sevgi evinde, gerçek öğrenci ve doğrulanmış gönüllülerle sınırlı kullanım.

| Bitirme kriteri | Durum |
|---|---|
| Kurum resmî olarak doğrulandı ve protokol imzalandı (çevrim dışı süreç) | ⏳ |
| Gönüllü eğitmen belgeleri (kimlik, adli sicil) kurumca incelendi | ⏳ |
| En az 4 hafta kullanım; tamamlanan etüt, bağlantı başarısı, geri bildirim ölçüldü | ⏳ |
| Pilot sonuç raporu yazıldı ve ikinci kurum kararı alındı | ⏳ |

Pilot sonrası iyileştirmeler: G-17 (2FA), G-18 (Redis adapter), G-19, G-20, G-21.

---

## Test fazları

Her faz geçişinde aşağıdaki test seti çalıştırılır. Komutlar: [docs/CONTRIBUTING.md §4](docs/CONTRIBUTING.md#4-testleri-çalıştırma).

| Test | Araç | Ne zaman | Son sonuç (29 Aralık 2026) |
|---|---|---|---|
| API birim ve entegrasyon | Vitest + Supertest | Her PR (CI) | **50/50** ✅ |
| Tip denetimi ve derleme | tsc + Vite | Her PR (CI) | Hatasız ✅ |
| Bağımlılık taraması | npm audit | Her PR (CI) | 0 açık ✅ |
| Sayfa gezintisi ve akışlar | Playwright | Her sürüm (G-06 ile her PR) | Sorun 0 ✅ |
| Canlı oda, ekran paylaşımı, hızlı randevu | Playwright, iki tarayıcı | Her sürüm | Hepsi geçti ✅ |
| Erişilebilirlik (açık + koyu) | axe-core | Her arayüz PR'ı | 0 ihlal ✅ |
| Performans | Playwright + CDP | Her sürüm | LCP ≤ 632 ms ✅ |
| Yük | `scripts/yuk-testi.js` | Her sürüm + staging'de | 250 oda, 0 kayıp, p95 1,8 ms ✅ (tek makine) |
| Dağıtım | docker compose + curl | Her sürüm | TLS 1.3, başlıklar, özel dosya 404 ✅ |
| Elle testler: ekran okuyucu, gerçek cihaz, gerçek ağ | İnsan | Faz 5 | ⏳ Yapılmadı |
