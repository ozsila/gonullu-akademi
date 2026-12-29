# Mimari

**Son güncelleme:** 29 Aralık 2026

Bu belge sistemin nasıl kurulduğunu anlatır. Projeye yeni katılan birinin kodu okumaya buradan başlaması önerilir. Kurallar için [RULES.md](../RULES.md), güvenlik için [SECURITY.md](../SECURITY.md).

---

## 1. Genel görünüm

```
 Tarayıcı (React SPA)
   │  HTTPS (REST, JSON)      WSS (Socket.io)          WebRTC (P2P)
   ▼                          ▼                         ▲
 ┌──────────────── Nginx (TLS 1.3, CSP, statik dosyalar) ─┐   │  görüntü/ses ve paylaşılan
 │   /            → React derlemesi (dist)                 │   │  ekran doğrudan iki tarayıcı
 │   /api, /socket.io → API                                │   │  arasında akar; sunucudan
 │   /uploads/kitaplar → yalnızca görseller                │   │  geçmez (TURN yoksa)
 └──────────────────────────┬─────────────────────────────┘   │
                            ▼                                  │
             Node.js 22 + Express 4 + Socket.io  ─── sinyal ───┘
                            │
                            ▼
                      PostgreSQL 16
```

| Katman | Teknoloji | Klasör |
|---|---|---|
| Ön yüz | React 18, TypeScript (strict), Vite, Tailwind CSS 3, React Router 7, lucide-react, Socket.io istemcisi | `client/` |
| Arka uç | Node.js 22, Express 4 (ES modülleri), Socket.io, zod, multer, nodemailer, helmet, express-rate-limit | `server/` |
| Veri | PostgreSQL 16 (`pg`), SQL migration dosyaları | `server/migrations/` |
| Kimlik | Argon2id (`@node-rs/argon2`), JWT (HS256) httpOnly çerezde | `server/src/middleware/kimlik.js` |
| Dağıtım | Docker Compose (db, api, web), Nginx 1.27, certbot | `docker-compose.yml`, `deploy/` |
| Test | Vitest + Supertest, Playwright, axe-core, yük testi betiği | `server/tests/`, `e2e/`, `server/scripts/` |

## 2. Klasör yapısı

```
gonullu-akademi/
├── client/                     React uygulaması
│   └── src/
│       ├── components/
│       │   ├── etut/           Canlı oda parçaları: useWebRTC, Tahta …
│       │   ├── layout/         Üst menü, panel düzeni, TemaDugmesi (koyu mod)
│       │   ├── ortak/          Rol bağımsız bileşenler: HizliRandevuModal, EtutKarti …
│       │   └── ui/             Temel bileşenler: Buton, Kart, Rozet, Secim …
│       ├── pages/              Rol başına sayfalar: ogrenci, egitmen, bagisci, kurum, ortak, genel, etut
│       ├── lib/                API istemcisi, biçimlendirme, sabitler, tipler
│       └── index.css           Tailwind + koyu mod kuralları
├── server/
│   ├── migrations/             001_temel_sema.sql, 002_hizli_randevu.sql
│   ├── src/
│   │   ├── app.js              Express uygulaması, ara katmanlar, yönlendiriciler
│   │   ├── index.js            HTTP + Socket.io sunucusu, zamanlanmış görevler
│   │   ├── config.js           Ortam değişkenleri (JWT anahtarı denetimi dahil)
│   │   ├── routes/             REST uç noktaları (13 modül)
│   │   ├── realtime/soket.js   Canlı oda olayları
│   │   ├── middleware/         kimlik (JWT, rol, CSRF), dogrulama (zod), hataYonetimi
│   │   ├── lib/                gizlilik (maskeleAd), mesajFiltresi, dosya, bildirim, denetim, eposta …
│   │   ├── gorevler.js         Dakikalık ve günlük görevler
│   │   ├── seed.js             Demo verisi
│   │   └── cli/                kurum-onayla
│   ├── scripts/                yuk-testi.js, yedekle.sh
│   └── tests/                  api, canli-etut, hizli-randevu
├── e2e/                        Playwright betikleri (gezinti, akislar, canli, ekran-paylasimi, hizli-randevu, axe, perf, mobil)
├── deploy/nginx/               Nginx yapılandırma şablonu
├── docs/                       TEST-RAPORU, ARCHITECTURE, TEAM, CONTRIBUTING
└── .github/                    CI, PR şablonu, CODEOWNERS
```

## 3. REST API

Tüm uç noktalar `/api` altındadır. Durum değiştiren istekler `X-Requested-With: GonulluAkademi` başlığı ister.

| Modül | Yol | Başlıca uç noktalar |
|---|---|---|
| `kimlik.js` | `/api/kimlik` | Rol başına kayıt, giriş/çıkış, oturum, şifre sıfırlama ve değiştirme |
| `profil.js` | `/api/profil` | Profil görüntüleme ve güncelleme |
| `egitmenler.js` | `/api/egitmenler` | Eğitmen arama, boş dilimler, hızlı eşleştirme |
| `takvim.js` | `/api/takvim` | Eğitmen müsaitliği: tekil ve haftalık dilim |
| `oturumlar.js` | `/api/oturumlar` | Randevu oluştur, onayla, iptal, bitir, değerlendir |
| `hizliRandevular.js` | `/api/hizli-randevular` | `GET /benim` (öğrenci), `GET /acik` (eğitmen), `POST /`, `POST /:id/kabul`, `POST /:id/iptal` |
| `kitaplar.js` | `/api/kitaplar` | Kitap ilanı CRUD, talep oluşturma |
| `talepler.js` | `/api/talepler` | Kitap talebi ve teslimat durumu |
| `mesajlar.js` | `/api/mesajlar` | Filtreli mesajlaşma |
| `bildirimler.js` | `/api/bildirimler` | Bildirim listesi, okundu işaretleme |
| `kurum.js` | `/api/kurum` | Kurum paneli: öğrenci onayı, eğitmen doğrulama, belgeler, etütler, ilan onayı, denetim kaydı |
| `genel.js` | `/api/genel` | Kurum listesi, sabitler, istatistikler, iletişim formu |
| `app.js` | `/api/saglik` | Sağlık denetimi |

## 4. Veri modeli

21 tablo. Şema: `server/migrations/`.

| Alan | Tablolar |
|---|---|
| Kullanıcılar ve profiller | `kullanicilar`, `ogrenci_profilleri`, `egitmen_profilleri`, `bagisci_profilleri`, `sevgi_evleri_kurumlar` |
| Eğitmen doğrulama | `egitmen_belgeleri`, `egitmen_branslari`, `egitmen_seviyeleri` |
| Etüt | `musaitlik_takvimi`, `etut_oturumlari`, `degerlendirmeler`, `hizli_randevu_talepleri` |
| Kitap | `kitaplar`, `kitap_gorselleri`, `kitap_talepleri` |
| İletişim | `mesajlar`, `bildirimler`, `iletisim_mesajlari` |
| Güvenlik | `denetim_kayitlari`, `sifre_sifirlama` |

`ogrenci_profilleri` tablosunda **telefon, T.C. kimlik numarası ve adres sütunu yoktur** (bilinçli tasarım; [SECURITY.md §2.1](../SECURITY.md#21-öğrenci-gizlilik-kuralları-değişmez)).

## 5. Canlı etüt akışı

1. Öğrenci randevu alır **veya** hızlı randevu talebi açar → eğitmen onaylar / kabul eder → `etut_oturumlari` kaydı `onaylandi` olur.
2. Planlanan saatten 15 dakika önce "Derse Katıl" etkinleşir. Tarayıcı Socket.io ile bağlanır, `oturum:katil` olayıyla `oturum:<id>` odasına girer. Sunucu kullanıcının o etüdün katılımcısı veya gözlemcisi olduğunu denetler.
3. **WebRTC:** Eğitmen teklif eden (offerer) taraftır. SDP ve ICE adayları `rtc:sinyal` ile yalnızca karşı katılımcıya iletilir. Bağlantı koparsa ICE yeniden başlatılır.
4. **Ekran paylaşımı:** `getDisplayMedia` ile alınan ekran izi, mevcut video göndericisinde `replaceTrack` ile kameranın yerine konur (yeniden müzakere gerekmez). Durum `medya:durum` olayındaki `ekran_paylasimi` alanıyla karşı tarafa bildirilir. Karşı taraf düşük bant modundaysa ekran izi de kapatılır.
5. **Tahta:** 1600×1000 sanal tuval; `tahta:ekle`, `tahta:degistir`, `tahta:geri-al`, `tahta:temizle` olayları odaya yayınlanır ve sunucuda saklanır (geç katılan aynı tahtayı görür).
6. **Sohbet:** `sohbet:gonder` → sunucuda mesaj filtresi → odaya yayın.
7. **Süre:** Sunucu saati esas alınır; 60 dakikada oturum sunucuda otomatik biter (`oturum:bitir`). Ardından değerlendirme ekranı açılır.
8. **Gözlemci:** Öğrencinin kurum yöneticisi gözlemci olarak katılabilir; görüntü/ses almaz, tahtayı salt okunur görür; katılımcılar gözlemci rozetini görür.

## 6. Hızlı randevu akışı

```
Öğrenci POST /hizli-randevular ──► talep (beklemede) ──► uygun eğitmenlere bildirim
                                        │
         ┌──────────────────────────────┼───────────────────────────┐
         ▼                              ▼                           ▼
 Eğitmen POST /:id/kabul        Öğrenci/kurum POST /:id/iptal   Saat geçti (dakikalık görev)
 → etut_oturumlari (onaylandi)   → iptal                         → suresi_doldu + bildirim
 → diğer eğitmenlere "kapandı"
```

* Yarış durumu: Kabul işlemi tek bir veritabanı işleminde yapılır. Kullanıcı satırları artan ID sırasıyla kilitlenir; bu, normal randevu oluşturmayla aynı kilit sırasıdır ve kilitlenmeyi (deadlock) önler. Aynı talebi iki eğitmen aynı anda kabul ederse yalnızca biri başarılı olur.
* Kurallar: saat başı başlangıç, en az 15 dakika önceden, en çok 56 gün sonrası, öğrenci başına günde en çok 3 etüt veya bekleyen talep.

## 7. Zamanlanmış görevler (`server/src/gorevler.js`)

| Sıklık | Görev |
|---|---|
| Her dakika | Etüt hatırlatmaları; süresi geçen bekleyen randevuların iptali; başlangıcı geçmiş hızlı randevu taleplerinin `suresi_doldu` yapılması |
| Her gün | Saklama süresi dolan kayıtların silinmesi ([SECURITY.md §2.2](../SECURITY.md#22-saklama-süreleri)) |

## 8. Tema ve koyu mod

* Renkler `client/tailwind.config.js` içinde adlandırılmıştır. Adlar ilk paletten kalmıştır (`lacivert`, `birincil`…) ama değerler mor temadır (ör. `lacivert` = `#3B1F6B`, `birincil` = `#7C3AED`).
* Koyu mod `<html class="dark">` ile açılır; tercih `localStorage` içinde `tema` anahtarıyla saklanır (`TemaDugmesi.tsx`).
* Koyu mod renkleri `client/src/index.css` içinde `.dark .<sınıf>` kurallarıyla verilir. **Yeni bir renk sınıfı kullanıldığında koyu mod karşılığı da eklenmelidir**; aksi hâlde kontrast hatası oluşur (29 Aralık 2026'da KVKK sayfasında yaşanan hata buydu).

## 9. Ölçeklenebilirlik sınırları

* Socket.io odaları tek süreç belleğindedir. Birden fazla API kopyası çalıştırmak için Redis adapter gerekir (G-18).
* TURN sunucusu olmadan simetrik NAT arkasındaki kullanıcılar görüntülü bağlanamaz (G-12). Sohbet ve tahta etkilenmez.
* Tek makinede ölçülen kapasite: 250 eşzamanlı oda, %55 CPU, 310 MB bellek ([TEST-RAPORU.md](TEST-RAPORU.md)).
