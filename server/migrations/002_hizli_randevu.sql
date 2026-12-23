-- =====================================================================
-- Gönüllü Akademi – 002: Hızlı randevu talepleri
-- Öğrenciler her gün, her saat başı ve her branş için talep açabilir.
-- Eğitmen kabul edene kadar etut_oturumlari kaydı (oda) oluşturulmaz.
-- =====================================================================

CREATE TABLE hizli_randevu_talepleri (
  talep_id          SERIAL PRIMARY KEY,
  ogrenci_id        INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE RESTRICT,
  brans_adi         VARCHAR(50) NOT NULL,
  sinav_turu        VARCHAR(5)  NOT NULL CHECK (sinav_turu IN ('LGS','TYT','AYT')),
  baslangic_zamani  TIMESTAMPTZ NOT NULL,
  durum             VARCHAR(20) NOT NULL DEFAULT 'beklemede'
                    CHECK (durum IN ('beklemede','kabul_edildi','iptal','suresi_doldu')),
  egitmen_id        INT REFERENCES kullanicilar(kullanici_id) ON DELETE RESTRICT,
  oturum_id         INT UNIQUE REFERENCES etut_oturumlari(oturum_id) ON DELETE SET NULL,
  iptal_eden_id     INT REFERENCES kullanicilar(kullanici_id) ON DELETE SET NULL,
  iptal_nedeni      VARCHAR(300),
  kabul_tarihi      TIMESTAMPTZ,
  olusturma_tarihi  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT hizli_saat_basi CHECK (
    extract(minute FROM baslangic_zamani) = 0
    AND extract(second FROM baslangic_zamani) = 0
  ),
  CONSTRAINT hizli_kabul_tutarli CHECK (
    (durum = 'kabul_edildi' AND egitmen_id IS NOT NULL AND oturum_id IS NOT NULL)
    OR (durum <> 'kabul_edildi' AND egitmen_id IS NULL AND oturum_id IS NULL)
  ),
  CONSTRAINT hizli_farkli_katilimcilar CHECK (
    egitmen_id IS NULL OR ogrenci_id <> egitmen_id
  )
);

-- Aynı öğrenci aynı saat başı için birden fazla aktif talep açamaz
CREATE UNIQUE INDEX uq_hizli_ogrenci_aktif_saat
  ON hizli_randevu_talepleri(ogrenci_id, baslangic_zamani)
  WHERE durum = 'beklemede';

CREATE INDEX idx_hizli_durum_saat
  ON hizli_randevu_talepleri(durum, baslangic_zamani)
  WHERE durum = 'beklemede';

CREATE INDEX idx_hizli_ogrenci
  ON hizli_randevu_talepleri(ogrenci_id, durum);

CREATE INDEX idx_hizli_eslesme
  ON hizli_randevu_talepleri(brans_adi, sinav_turu, baslangic_zamani)
  WHERE durum = 'beklemede';
