# Gönüllü Akademi – Yol Haritası

**Son güncelleme:** 29 Aralık 2026 · **Güncel sürüm:** v0.2.0 (geliştirme; henüz yayında değil)

Bu belge projenin hedeflerini, bitenleri, sürüm planını ve **öncelikli görev listesini** içerir. Görevler üç ekip üyesi arasında **eşit** dağıtılmıştır: her kişiye 7 görev. Fazların ayrıntısı ve bitirme kriterleri: [PHASES.md](PHASES.md). Ekip ve modül sahipliği: [docs/TEAM.md](docs/TEAM.md).

> **Durum dili:** ✅ Tamamlandı (testle doğrulandı) · 🔄 Devam ediyor · ⏳ Başlanmadı · 🚫 Engelli (dış etkene bağlı)

---

## 1. Hedefler

### 1.1 Proje amacı

Sevgi evlerinde kalan ve LGS / TYT / AYT'ye hazırlanan öğrencileri, doğrulanmış gönüllü eğitmenlerle **ücretsiz, 60 dakikalık birebir online etütlerde** buluşturmak ve ikinci el sınav kitaplarının **ücretsiz paylaşılmasını** sağlamak.

### 1.2 Ölçülebilir hedefler

| Hedef | Ölçüt | Durum |
|---|---|---|
| Çocuk verisinin korunması | Telefon, T.C. ve adres toplanmaz; soyad maskelenir; otomatik testle denetlenir | ✅ Testlerle doğrulandı |
| Erişilebilirlik | WCAG 2.1 AA, otomatik taramada 0 ihlal (açık ve koyu mod) | ✅ 35 sayfa + 3 ek ekran, iki modda 0 ihlal |
| Sayfa açılışı | LCP < 1,5 s | ✅ Yavaş profilde en çok 632 ms (yerel ölçüm) |
| Eşzamanlı etüt | 250 oda, sunucu gecikmesi < 150 ms | ✅ Tek makinede p95 1,8 ms · ⏳ üretim donanımında ölçülmedi |
| Gerçek ağda görüntülü bağlantı | Farklı ağlarda bağlantı kurulabilmesi | ⏳ TURN sunucusu yok (G-12) |
| Pilot | En az 1 sevgi evinde gerçek kullanım | ⏳ Faz 6 |

### 1.3 Kapsam dışı (bilinçli olarak yapılmayacaklar)

Ücretli üyelik, kart/sanal POS, nakdî bağış, kargo API'si, yapay zekâ soru çözücü, etüt kaydı, kontrolsüz kişisel iletişim.

## 2. Tamamlananlar

Ayrıntı ve tarihler: [CHANGELOG.md](CHANGELOG.md).

| Alan | Tamamlanan | Sürüm |
|---|---|---|
| Çekirdek platform | 4 rol (öğrenci, eğitmen, bağışçı, kurum), kayıt ve onay akışları, Argon2id, JWT çerez oturumu | v0.1.0 |
| Etüt | Eğitmen bulma, müsaitlik takvimi, randevu, 60 dk canlı oda (WebRTC görüntü/ses, tahta, sohbet, sayaç, gözlemci, düşük bant) | v0.1.0 |
| Kitap paylaşımı | Fotoğraflı ilan, kurum onayı, talep → adres onayı → yolda → teslim | v0.1.0 |
| Güvenlik | Mesaj filtresi, denetim kaydı, dosya imzası denetimi, saklama süreleri | v0.1.0 |
| Dağıtım | Docker Compose, Nginx, TLS 1.3, yedekleme betiği | v0.1.0 |
| Güvenlik düzeltmesi | Herkese açık örnek JWT anahtarı reddedildi; geliştirme sunucusu yalnızca yerelde dinliyor | v0.1.1 |
| Hızlı randevu (Ediba Uslu) | Saat başı talep, ilk kabul eden doğrulanmış eğitmenle oda, süre aşımı | v0.2.0 |
| Ekran paylaşımı (Ediba Uslu) | Canlı odada ekran paylaşma, karşı tarafta büyük görünüm | v0.2.0 |
| Mor tema ve koyu mod (Yeşim Şahintürk) | Yeni renk paleti, kalıcı koyu mod düğmesi | v0.2.0 |
| İnceleme düzeltmeleri | Düşük bantta ekran paylaşımı, koyu modda KVKK kontrastı, kararsız E2E testi | v0.2.0 |
| Ekip süreci | Kural seti, CI, PR şablonu, kod sahipliği, bu yol haritası | v0.2.0 |

## 3. Sürüm planı

| Sürüm | İçerik | Faz | Durum |
|---|---|---|---|
| **v0.1.0** | İlk tam sürüm | Faz 1 | ✅ |
| **v0.1.1** | Güvenlik düzeltmesi | Faz 2 | ✅ |
| **v0.2.0** | Ekip özellikleri + inceleme düzeltmeleri + ekip kural seti | Faz 3–4 | 🔄 Bu PR ile tamamlanacak |
| **v0.3.0** | Dal koruması, E2E'nin CI'a girmesi, belge erişim kararı, tarayıcı uyumluluk testleri | Faz 4 | ⏳ |
| **v0.4.0** | Pilot hazırlığı: hukuk incelemesi, SMTP, TURN, staging sunucusu, yedekleme takvimi | Faz 5 | ⏳ |
| **v1.0.0** | İlk pilot kurumda gerçek kullanım | Faz 6 | ⏳ |

Sürüm numaraları [Semantik Sürümleme](https://semver.org/lang/tr/) kuralına uyar. Her sürüm GitHub'da `vX.Y.Z` etiketiyle işaretlenir (görev G-02).

## 4. Öncelikli görev listesi

**Öncelik:** P0 = hemen, sonraki işlerin önünü açar · P1 = sonraki sürüm · P2 = pilot öncesi · P3 = pilot sonrası

Her görev için bir GitHub Issue açılır ve başlığa görev kodu yazılır (ör. `G-07: Kurum belge erişim kapsamı`).

### P0 – Hemen

| Kod | Görev | Sorumlu | Bitirme kriteri | Durum |
|---|---|---|---|---|
| G-01 | `main` dal korumasını aç: PR zorunlu, 1 onay, CI geçmeden birleştirme yok, CODEOWNERS incelemesi zorunlu | Özlem | GitHub ayarlarında kural etkin; doğrudan push reddediliyor | ✅ 29.12.2026 (doğrudan push denendi, reddedildi) |
| G-02 | Bu PR'daki CI'ın GitHub'da yeşil çalıştığını doğrula; Dependabot uyarılarını aç; `v0.2.0` etiketini oluştur | Özlem | CI yeşil, Dependabot açık, etiket var | 🔄 CI yeşil, Dependabot açık; `v0.2.0` etiketi PR #3 birleşince |
| G-03 | Ekran paylaşımı düzeltmesini incele (karşı taraf düşük bantta iken ekran görüntüsü gönderilmemesi) | Ediba | PR'da onay; `e2e/ekran-paylasimi.cjs` yerelde geçti | ⏳ |
| G-04 | Koyu mod kontrast düzeltmesini incele (`/kvkk` başlıkları) | Yeşim | PR'da onay; `KOYU=1 node axe.cjs` yerelde 0 ihlal | ⏳ |

### P1 – Sonraki sürüm (v0.3.0 – v0.4.0)

| Kod | Görev | Sorumlu | Bitirme kriteri | Durum |
|---|---|---|---|---|
| G-05 | Ekran paylaşımı ve hızlı randevu için tarayıcı uyumluluk testi: Chrome, Firefox, Edge, Safari, Android Chrome, iOS Safari | Ediba | Sonuç tablosu TEST-RAPORU'nda; desteklenmeyen tarayıcıda düğmenin devre dışı ve açıklamalı olduğu doğrulandı | ⏳ |
| G-06 | E2E testlerini CI'a ekle: `gezinti`, `akislar`, `hizli-randevu`, `axe` (açık + koyu) | Yeşim | CI'da Playwright işi yeşil | ⏳ |
| G-07 | Kurum yöneticilerinin eğitmen belgelerine erişim kapsamına karar ver ve uygula (bkz. SECURITY R-1) | Özlem | Karar issue'da yazılı; gerekiyorsa migration + test | ⏳ |
| G-08 | KVKK aydınlatma ve açık rıza metinlerini hukukçuya inceletmek; sevgi evi ile protokol taslağı | Özlem | Hukuki görüş yazılı; metinler güncellendi | 🚫 Hukukçuya bağlı |
| G-09 | Gerçek SMTP sağlayıcısı ile e-posta: kayıt onayı ve şifre sıfırlama uçtan uca denemesi | Ediba | Test hesabına e-posta ulaştı; SPF/DKIM ayarlı | ⏳ |
| G-10 | Tasarım kararını belgele: mor tema kalıcı palet olarak `docs/TASARIM.md`; istemdeki lacivert paletten farkı kayda geçir | Yeşim | Belge birleştirildi; renk tablosu ve kontrast oranları içinde | ⏳ |
| G-11 | Staging sunucusu: alan adı, Docker Compose, Let's Encrypt sertifikası | Özlem | `https://` staging adresi çalışıyor; TLS 1.3 doğrulandı | ⏳ |

### P2 – Pilot öncesi (v0.4.0)

| Kod | Görev | Sorumlu | Bitirme kriteri | Durum |
|---|---|---|---|---|
| G-12 | TURN sunucusu (coturn) kur ve `ICE_SERVERS` ayarını yap | Ediba | Farklı ağlardaki (ör. mobil veri ↔ ev Wi-Fi) iki cihaz arasında görüntülü bağlantı kuruldu | ⏳ |
| G-13 | Ekran okuyucu (NVDA) ile elle erişilebilirlik testi: kayıt, randevu, canlı oda | Yeşim | Bulgular TEST-RAPORU'nda; engelleyici bulgu kalmadı | ⏳ |
| G-14 | Staging sunucusunda 250 odalı yük testi | Ediba | `npm run test:yuk` sonucu TEST-RAPORU'nda | ⏳ (G-11'e bağlı) |
| G-15 | Gerçek telefonlarda (Android + iPhone) mobil kullanılabilirlik testi | Yeşim | Bulgular ve düzeltmeler TEST-RAPORU'nda | ⏳ |
| G-16 | Otomatik günlük yedekleme (zamanlayıcı) ve geri yükleme tatbikatı | Özlem | Yedek sunucu dışına kopyalanıyor; geri yükleme denendi ve süresi kayıtlı | ⏳ (G-11'e bağlı) |

### P3 – Pilot sonrası (v1.x)

| Kod | Görev | Sorumlu | Bitirme kriteri | Durum |
|---|---|---|---|---|
| G-17 | Kurum yöneticileri için iki aşamalı doğrulama (2FA) | Özlem | Kurum girişinde ikinci adım zorunlu; testli | ⏳ |
| G-18 | Socket.io Redis adapter: birden fazla API kopyasıyla çalışma | Ediba | İki API kopyasıyla canlı oda testi geçti | ⏳ |
| G-19 | Koyu mod başlangıç değerini işletim sistemi tercihinden almak (`prefers-color-scheme`) | Yeşim | Kayıtlı tercih yoksa sistem teması kullanılıyor; testli | ⏳ |
| G-20 | Hızlı randevu: kabul sonrası iptal ve "eğitmen gelmedi" durumları için API testlerini genişlet | Ediba | Yeni testler `server/tests/hizli-randevu.test.js` içinde | ⏳ |
| G-21 | README ve önizleme ekran görüntülerini yeni temayla (açık + koyu) yenile | Yeşim | Görseller güncel temayı gösteriyor | ⏳ |

### Görev dağılımı özeti

| Kişi | P0 | P1 | P2 | P3 | Toplam |
|---|---|---|---|---|---|
| Özlem Sıla Yazıcı | G-01, G-02 | G-07, G-08, G-11 | G-16 | G-17 | **7** |
| Ediba Uslu | G-03 | G-05, G-09 | G-12, G-14 | G-18, G-20 | **7** |
| Yeşim Şahintürk | G-04 | G-06, G-10 | G-13, G-15 | G-19, G-21 | **7** |

Dağılım, her kişinin sahip olduğu modüle göre yapılmıştır ([docs/TEAM.md](docs/TEAM.md)). Ekip isterse görevleri değiş tokuş edebilir; değişiklik bu tabloya ve TEAM.md'ye aynı PR'da işlenir.

## 5. Uzun vadeli strateji

1. **Önce güven, sonra büyüme.** Yeni sevgi evi eklenmeden önce her kurumla yazılı protokol, eğitmen belge doğrulaması ve hukuki metinler tamamlanır.
2. **Tek pilot, ölç, sonra genişle.** v1.0 tek kurumda başlar. Etüt tamamlanma oranı, bağlantı başarısı ve kullanıcı geri bildirimi ölçülmeden ikinci kuruma geçilmez.
3. **Basit altyapı.** Pilot ölçeğinde tek sunucu + Docker Compose yeterlidir. Yatay ölçek (Redis adapter, birden fazla API kopyası) yalnızca ölçülen ihtiyaç ortaya çıkınca yapılır.
4. **Gönüllü sürdürülebilirliği.** Kod, belgeler ve kurallar; ekibe sonradan katılan biri tek başına kurulum yapıp katkı verebilecek açıklıkta tutulur.
5. **Kapsamı koru.** §1.3'teki "kapsam dışı" maddeleri, ekip kararı ve güvenlik değerlendirmesi olmadan yol haritasına alınmaz.
