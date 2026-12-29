## Ne değişti?

<!-- Kısa açıklama. İlgili görev: ROADMAP.md'deki görev kodu (ör. G-07) veya issue numarası. -->

## Neden?

## Nasıl test edildi?

<!-- Çalıştırdığınız komutlar ve sonuçları. Arayüz değişikliğinde açık ve koyu moddan ekran görüntüsü ekleyin. -->

## Kontrol listesi (RULES.md)

- [ ] `server` klasöründe `npm test` geçti
- [ ] `client` klasöründe `npm run build` geçti
- [ ] Arayüz değiştiyse açık **ve** koyu modda denetlendi (`e2e/axe.cjs`, `KOYU=1`)
- [ ] Veritabanı değiştiyse yeni migration eklendi (eski migration düzenlenmedi)
- [ ] Gizli bilgi (parola, anahtar, `.env`, gerçek kişisel veri) eklenmedi
- [ ] Öğrenci gizlilik kuralları korunuyor (telefon / T.C. / adres gizli, soyad baş harfli)
- [ ] Gerekirse belgeler (README, CHANGELOG, ROADMAP) güncellendi
- [ ] Yapay zekâ aracı kullanıldıysa çıktısı satır satır okundu ve test edildi
