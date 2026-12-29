# Ekip ve Sorumluluklar

**Son güncelleme:** 29 Aralık 2026

Bu belge ekip üyelerini, modül sahipliklerini, görev dağılımını ve sorumluluk matrisini içerir. **Düzenlenebilir bir belgedir:** ekip dağılımı değiştirmek isterse bu dosya ile [`.github/CODEOWNERS`](../.github/CODEOWNERS) ve [ROADMAP.md §4](../ROADMAP.md#4-öncelikli-görev-listesi) **aynı PR'da** güncellenir.

---

## 1. Ekip

| Kişi | Rol | GitHub |
|---|---|---|
| **Özlem Sıla Yazıcı** | Proje sahibi ve teknik koordinatör | `@ozsila` |
| **Ediba Uslu** | Ekip üyesi | `@usluediba` |
| **Yeşim Şahintürk** | Ekip üyesi | `@yesimsahinturk` |

> **Not:** Ekip üyelerinin uzmanlık alanları ayrıca doğrulanmamıştır. Aşağıdaki modül dağılımı, **her kişinin projede şimdiye kadar yaptığı katkıya** dayanır: Ediba hızlı randevu ve ekran paylaşımını (PR #1), Yeşim mor tema ve koyu modu (PR #2) geliştirdi; Özlem güvenlik bildirimini yaptı ve projeyi yönetiyor. Bu dağılım bir öneridir; ekip üyeleri istedikleri zaman değiştirebilir.

## 2. Modüller ve sahipleri

Proje üç **eşit ağırlıklı** modüle bölünmüştür. Modül sahibi, o alandaki PR'ları inceler (CODEOWNERS otomatik ekler), o alanın testlerini ve belgelerini güncel tutar. Sahiplik "yalnızca o kişi dokunabilir" demek **değildir**; herkes her alana katkı verebilir.

| Modül | Sahibi | Kapsam |
|---|---|---|
| **A – Kimlik, güvenlik, kurum, dağıtım** | Özlem Sıla Yazıcı | Kayıt/giriş, JWT, yetki ara katmanları, `config.js`, migration'lar, kurum paneli, mesajlaşma ve filtre, Docker/Nginx, yedekleme, CI, `SECURITY.md`, `RULES.md` |
| **B – Etüt ve gerçek zamanlı iletişim** | Ediba Uslu | Eğitmen arama, müsaitlik, randevu, hızlı randevu, canlı oda (WebRTC, ekran paylaşımı, tahta, sohbet), Socket.io, zamanlanmış görevler, bildirimler, API testleri |
| **C – Arayüz, tema, erişilebilirlik, kitap paylaşımı** | Yeşim Şahintürk | Tema ve koyu mod, temel UI bileşenleri, genel sayfalar, kitap ilanı/talep akışı (sunucu + arayüz), bağışçı paneli, E2E ve erişilebilirlik testleri, `TEST-RAPORU.md` |

Dosya düzeyindeki ayrıntı: [`.github/CODEOWNERS`](../.github/CODEOWNERS).

## 3. Görev dağılımı (eşit: kişi başı 7 görev)

Görevlerin tanımı ve bitirme kriterleri: [ROADMAP.md §4](../ROADMAP.md#4-öncelikli-görev-listesi).

| Kişi | P0 (hemen) | P1 | P2 | P3 | Toplam |
|---|---|---|---|---|---|
| Özlem Sıla Yazıcı | G-01 dal koruması · G-02 CI doğrulama, Dependabot, sürüm etiketi | G-07 belge erişim kararı · G-08 hukuk incelemesi · G-11 staging sunucusu | G-16 yedekleme | G-17 2FA | **7** |
| Ediba Uslu | G-03 ekran paylaşımı düzeltmesini inceleme | G-05 tarayıcı uyumluluk testi · G-09 SMTP | G-12 TURN · G-14 staging yük testi | G-18 Redis adapter · G-20 hızlı randevu testleri | **7** |
| Yeşim Şahintürk | G-04 koyu mod düzeltmesini inceleme | G-06 E2E'yi CI'a ekleme · G-10 tasarım belgesi | G-13 ekran okuyucu testi · G-15 gerçek cihaz testi | G-19 sistem teması · G-21 ekran görüntüleri | **7** |

## 4. Kod inceleme sırası (eşit inceleme yükü)

| PR'ı açan | Birincil inceleyen | Yedek |
|---|---|---|
| Özlem | Ediba | Yeşim |
| Ediba | Yeşim | Özlem |
| Yeşim | Özlem | Ediba |

Her kişi, her sürümde yaklaşık aynı sayıda PR inceler. Ayrıntı: [RULES.md §5](../RULES.md#5-kod-inceleme-code-review).

## 5. Sorumluluk matrisi (RACI)

**S** = Sorumlu (işi yapar) · **O** = Onaylayan (son kararı verir, tek kişi) · **D** = Danışılan (görüşü alınır) · **B** = Bilgilendirilen

| İş | Özlem | Ediba | Yeşim |
|---|---|---|---|
| Yol haritası ve sürüm planı | O, S | D | D |
| Kural seti (`RULES.md`) değişikliği | S | O¹ | O¹ |
| Güvenlik politikası ve açık yönetimi | O, S | D | D |
| Kimlik, yetki, migration değişikliği | O, S | D | B |
| Randevu, hızlı randevu, canlı oda değişikliği | O² | S | D |
| Tema, UI bileşeni, erişilebilirlik değişikliği | O² | D | S |
| Kitap paylaşımı değişikliği | O² | B | S |
| API testleri | B | S | D |
| E2E ve erişilebilirlik testleri | B | D | S |
| Test raporu (`TEST-RAPORU.md`) | D | D | S |
| CI ve GitHub ayarları | O, S | B | D |
| Sunucu, dağıtım, yedekleme | O, S | D | B |
| Hukuki metinler ve kurum protokolü | O, S | B | B |
| PR incelemesi | S (sırayla) | S (sırayla) | S (sırayla) |
| CHANGELOG ve ROADMAP durum güncellemesi | S (kendi PR'ı) | S (kendi PR'ı) | S (kendi PR'ı) |

¹ Kural seti değişikliği **üç kişinin de onayını** gerektirir ([RULES.md](../RULES.md) giriş).
² Proje sahibi bu alanlarda yalnızca güvenliği veya mimariyi etkileyen kararlarda onaylayıcıdır; günlük PR'larda onayı modül sahibinin incelemesi verir.

## 6. Dağılımı değiştirme

1. Değişiklik isteyen kişi bir issue açar: hangi görev veya modül, kimden kime, neden.
2. İlgili iki kişi issue'da kabul eder.
3. Bu dosya, `.github/CODEOWNERS` ve `ROADMAP.md` aynı PR'da güncellenir.
4. Eşitlik korunur: bir kişiye görev eklenirse karşılığında bir görev başka birine geçer, ya da gerekçe yazılır.
