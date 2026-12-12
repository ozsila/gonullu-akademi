-- =====================================================================
-- Gönüllü Akademi – 001: Temel şema (PostgreSQL 16, 3NF)
-- Rapordaki 6 temel tablo (ER diyagramı) korunmuştur:
--   1) sevgi_evleri_kurumlar  2) kullanicilar  3) musaitlik_takvimi
--   4) etut_oturumlari        5) kitaplar      6) kitap_talepleri
-- Ek alanlar ve yardımcı tablolar; onay akışları, gizlilik, denetim,
-- değerlendirme, bildirim ve mesajlaşma ihtiyaçları için eklenmiştir.
-- Zaman sütunlarında TIMESTAMPTZ (saat dilimli TIMESTAMP) kullanılır;
-- arayüzde Europe/Istanbul saatine çevrilir.
-- =====================================================================

-- 1) SEVGİ EVLERİ / KURUMLAR -------------------------------------------
CREATE TABLE sevgi_evleri_kurumlar (
  kurum_id          SERIAL PRIMARY KEY,
  kurum_adi         VARCHAR(150) NOT NULL,
  il_ilce           VARCHAR(80)  NOT NULL,
  acik_adres        TEXT         NOT NULL,           -- yalnızca kurum yöneticisi görür
  sorumlu_eposta    VARCHAR(120) NOT NULL UNIQUE,
  kurum_telefon     VARCHAR(20),
  onay_durumu       VARCHAR(20)  NOT NULL DEFAULT 'beklemede'
                    CHECK (onay_durumu IN ('beklemede','aktif','pasif')),
  olusturma_tarihi  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 2) KULLANICILAR -------------------------------------------------------
CREATE TABLE kullanicilar (
  kullanici_id      SERIAL PRIMARY KEY,
  kurum_id          INT REFERENCES sevgi_evleri_kurumlar(kurum_id) ON DELETE RESTRICT,
  rol_tipi          VARCHAR(20)  NOT NULL
                    CHECK (rol_tipi IN ('ogrenci','egitmen','bagisci','kurum_yoneticisi')),
  ad_soyad          VARCHAR(100) NOT NULL,
  eposta            VARCHAR(120) NOT NULL UNIQUE,
  sifre_hash        VARCHAR(255) NOT NULL,             -- Argon2id özeti, düz metin asla saklanmaz
  hesap_durumu      VARCHAR(20)  NOT NULL DEFAULT 'beklemede'
                    CHECK (hesap_durumu IN ('beklemede','aktif','pasif','reddedildi')),
  token_surumu      INT          NOT NULL DEFAULT 0,   -- artınca eski JWT'ler geçersizleşir
  son_giris         TIMESTAMPTZ,
  olusturma_tarihi  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT kurum_zorunlu CHECK (
    rol_tipi NOT IN ('ogrenci','kurum_yoneticisi') OR kurum_id IS NOT NULL
  ),
  CONSTRAINT eposta_kucuk_harf CHECK (eposta = lower(eposta))
);
CREATE INDEX idx_kullanicilar_kurum_rol ON kullanicilar(kurum_id, rol_tipi);
CREATE INDEX idx_kullanicilar_rol_durum ON kullanicilar(rol_tipi, hesap_durumu);

-- Öğrenci profili (T.C. kimlik no, telefon, ikamet adresi bilinçli olarak TOPLANMAZ)
CREATE TABLE ogrenci_profilleri (
  kullanici_id  INT PRIMARY KEY REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  sinav_turu    VARCHAR(5)  NOT NULL CHECK (sinav_turu IN ('LGS','TYT','AYT')),
  sinif         VARCHAR(20) NOT NULL
);

-- Gönüllü eğitmen profili ve doğrulama durumu
CREATE TABLE egitmen_profilleri (
  kullanici_id        INT PRIMARY KEY REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  universite_kurum    VARCHAR(150) NOT NULL,
  uzmanlik_alani      VARCHAR(150) NOT NULL,
  belge_turu          VARCHAR(30)  NOT NULL
                      CHECK (belge_turu IN ('ogrenci_belgesi','ogretmenlik_kimligi','akademisyen_kimligi')),
  haftalik_musaitlik  VARCHAR(500),
  tanitim             VARCHAR(600),
  belge_dogrulama     VARCHAR(20) NOT NULL DEFAULT 'beklemede'
                      CHECK (belge_dogrulama IN ('beklemede','dogrulandi','reddedildi')),
  adli_sicil_durumu   VARCHAR(20) NOT NULL DEFAULT 'beklemede'
                      CHECK (adli_sicil_durumu IN ('beklemede','dogrulandi','reddedildi')),
  inceleyen_id        INT REFERENCES kullanicilar(kullanici_id) ON DELETE SET NULL,
  inceleme_tarihi     TIMESTAMPTZ,
  inceleme_notu       VARCHAR(500)
);

CREATE TABLE egitmen_belgeleri (
  belge_id          SERIAL PRIMARY KEY,
  egitmen_id        INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  belge_kategorisi  VARCHAR(20) NOT NULL CHECK (belge_kategorisi IN ('kimlik_belgesi','adli_sicil')),
  dosya_yolu        VARCHAR(255) NOT NULL,             -- özel dizin, statik olarak sunulmaz
  mime_turu         VARCHAR(40)  NOT NULL,
  boyut_bayt        INT          NOT NULL,
  yukleme_tarihi    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_egitmen_belgeleri_egitmen ON egitmen_belgeleri(egitmen_id);

CREATE TABLE egitmen_branslari (
  egitmen_id  INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  brans_adi   VARCHAR(50) NOT NULL,
  PRIMARY KEY (egitmen_id, brans_adi)
);
CREATE INDEX idx_egitmen_branslari_brans ON egitmen_branslari(brans_adi);

CREATE TABLE egitmen_seviyeleri (
  egitmen_id  INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  sinav_turu  VARCHAR(5) NOT NULL CHECK (sinav_turu IN ('LGS','TYT','AYT')),
  PRIMARY KEY (egitmen_id, sinav_turu)
);

-- Bağışçı iletişim bilgileri – özel; yalnızca kurum yöneticisi koordinasyon için görür
CREATE TABLE bagisci_profilleri (
  kullanici_id  INT PRIMARY KEY REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  telefon       VARCHAR(20),
  iletisim_notu VARCHAR(300)
);

-- 3) MÜSAİTLİK TAKVİMİ (60 dakikalık dilimler) ---------------------------
CREATE TABLE musaitlik_takvimi (
  takvim_id         SERIAL PRIMARY KEY,
  egitmen_id        INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  brans_adi         VARCHAR(50) NOT NULL,
  baslangic_zamani  TIMESTAMPTZ NOT NULL,
  rezerve_durumu    BOOLEAN     NOT NULL DEFAULT false,
  CONSTRAINT egitmen_ayni_saat_tek_dilim UNIQUE (egitmen_id, baslangic_zamani)
);
CREATE INDEX idx_takvim_bos_dilimler ON musaitlik_takvimi(baslangic_zamani) WHERE rezerve_durumu = false;

-- 4) ETÜT OTURUMLARI ------------------------------------------------------
CREATE TABLE etut_oturumlari (
  oturum_id              SERIAL PRIMARY KEY,
  ogrenci_id             INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE RESTRICT,
  egitmen_id             INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE RESTRICT,
  takvim_id              INT NOT NULL REFERENCES musaitlik_takvimi(takvim_id) ON DELETE RESTRICT,
  oturum_durumu          VARCHAR(20) NOT NULL DEFAULT 'beklemede'
                         CHECK (oturum_durumu IN ('beklemede','onaylandi','devam_ediyor','tamamlandi','iptal')),
  tahta_kayit_url        VARCHAR(255),                 -- beyaz tahta vektör kaydı (JSON)
  baslama_zamani         TIMESTAMPTZ,
  bitis_zamani           TIMESTAMPTZ,
  iptal_eden_id          INT REFERENCES kullanicilar(kullanici_id) ON DELETE SET NULL,
  iptal_nedeni           VARCHAR(300),
  hatirlatma_gonderildi  BOOLEAN NOT NULL DEFAULT false,
  olusturma_tarihi       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT farkli_katilimcilar CHECK (ogrenci_id <> egitmen_id)
);
-- Aynı zaman dilimine iki farklı aktif rezervasyon yapılamaz (veritabanı düzeyinde garanti)
CREATE UNIQUE INDEX uq_etut_aktif_dilim ON etut_oturumlari(takvim_id) WHERE oturum_durumu <> 'iptal';
CREATE INDEX idx_etut_ogrenci ON etut_oturumlari(ogrenci_id, oturum_durumu);
CREATE INDEX idx_etut_egitmen ON etut_oturumlari(egitmen_id, oturum_durumu);
CREATE INDEX idx_etut_durum ON etut_oturumlari(oturum_durumu);

-- 5) KİTAPLAR -------------------------------------------------------------
CREATE TABLE kitaplar (
  kitap_id           SERIAL PRIMARY KEY,
  bagisci_id         INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE RESTRICT,
  kitap_adi          VARCHAR(150) NOT NULL,
  sinif_sinav_turu   VARCHAR(30)  NOT NULL CHECK (sinif_sinav_turu IN ('LGS','TYT','AYT')),
  kondisyon_durumu   VARCHAR(30)  NOT NULL CHECK (kondisyon_durumu IN ('yeni_gibi','cok_iyi','hafif_yipranmis')),
  ders_adi           VARCHAR(30)  NOT NULL,
  sinif              VARCHAR(30)  NOT NULL,
  yayinevi           VARCHAR(100),
  aciklama           VARCHAR(600),
  cozum_durumu       VARCHAR(20)  NOT NULL CHECK (cozum_durumu IN ('cozumsuz','az_cozulmus')),
  ilan_durumu        VARCHAR(20)  NOT NULL DEFAULT 'onay_bekliyor'
                     CHECK (ilan_durumu IN ('onay_bekliyor','yayinda','talep_edildi','teslim_edildi','reddedildi')),
  inceleyen_id       INT REFERENCES kullanicilar(kullanici_id) ON DELETE SET NULL,
  inceleme_notu      VARCHAR(300),
  olusturma_tarihi   TIMESTAMPTZ NOT NULL DEFAULT now(),
  guncelleme_tarihi  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_kitaplar_filtre ON kitaplar(ilan_durumu, sinif_sinav_turu, ders_adi, kondisyon_durumu);
CREATE INDEX idx_kitaplar_bagisci ON kitaplar(bagisci_id);

CREATE TABLE kitap_gorselleri (
  gorsel_id    SERIAL PRIMARY KEY,
  kitap_id     INT NOT NULL REFERENCES kitaplar(kitap_id) ON DELETE CASCADE,
  gorsel_turu  VARCHAR(10) NOT NULL CHECK (gorsel_turu IN ('kapak','ic_sayfa')),
  dosya_yolu   VARCHAR(255) NOT NULL,
  sira         SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX idx_kitap_gorselleri_kitap ON kitap_gorselleri(kitap_id);

-- 6) KİTAP TALEPLERİ -----------------------------------------------------
CREATE TABLE kitap_talepleri (
  talep_id           SERIAL PRIMARY KEY,
  kitap_id           INT NOT NULL REFERENCES kitaplar(kitap_id) ON DELETE RESTRICT,
  ogrenci_id         INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE RESTRICT,
  talep_tarihi       TIMESTAMPTZ NOT NULL DEFAULT now(),
  teslimat_durumu    VARCHAR(25) NOT NULL DEFAULT 'talep_alindi'
                     CHECK (teslimat_durumu IN ('talep_alindi','adres_onaylandi','yolda','teslim_edildi','reddedildi','iptal')),
  teslimat_adresi    TEXT,                            -- kurumun onayladığı teslim noktası (öğrenci ikamet adresi değil)
  ogrenci_notu       VARCHAR(300),
  kurum_notu         VARCHAR(300),
  guncelleyen_id     INT REFERENCES kullanicilar(kullanici_id) ON DELETE SET NULL,
  guncelleme_tarihi  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Bir kitap için aynı anda yalnızca bir aktif talep olabilir
CREATE UNIQUE INDEX uq_kitap_aktif_talep ON kitap_talepleri(kitap_id)
  WHERE teslimat_durumu NOT IN ('reddedildi','iptal');
CREATE INDEX idx_talepler_ogrenci ON kitap_talepleri(ogrenci_id);
CREATE INDEX idx_talepler_durum ON kitap_talepleri(teslimat_durumu);

-- YARDIMCI TABLOLAR --------------------------------------------------------
CREATE TABLE degerlendirmeler (
  degerlendirme_id  SERIAL PRIMARY KEY,
  oturum_id         INT NOT NULL REFERENCES etut_oturumlari(oturum_id) ON DELETE CASCADE,
  degerlendiren_id  INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  puan              SMALLINT NOT NULL CHECK (puan BETWEEN 1 AND 5),
  verimlilik        SMALLINT NOT NULL CHECK (verimlilik BETWEEN 1 AND 5),
  aciklama          VARCHAR(1000),
  olusturma_tarihi  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tek_degerlendirme UNIQUE (oturum_id, degerlendiren_id)
);

CREATE TABLE mesajlar (
  mesaj_id          BIGSERIAL PRIMARY KEY,
  gonderen_id       INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  alici_id          INT REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  oturum_id         INT REFERENCES etut_oturumlari(oturum_id) ON DELETE CASCADE,
  icerik            VARCHAR(1000) NOT NULL,
  okundu            BOOLEAN NOT NULL DEFAULT false,
  olusturma_tarihi  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT mesaj_hedefi CHECK (alici_id IS NOT NULL OR oturum_id IS NOT NULL)
);
CREATE INDEX idx_mesajlar_konusma ON mesajlar(LEAST(gonderen_id, alici_id), GREATEST(gonderen_id, alici_id), olusturma_tarihi)
  WHERE alici_id IS NOT NULL;
CREATE INDEX idx_mesajlar_oturum ON mesajlar(oturum_id, olusturma_tarihi) WHERE oturum_id IS NOT NULL;

CREATE TABLE bildirimler (
  bildirim_id       BIGSERIAL PRIMARY KEY,
  kullanici_id      INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  tur               VARCHAR(40)  NOT NULL,
  baslik            VARCHAR(150) NOT NULL,
  icerik            VARCHAR(500),
  baglanti          VARCHAR(255),
  okundu            BOOLEAN NOT NULL DEFAULT false,
  olusturma_tarihi  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_bildirimler_kullanici ON bildirimler(kullanici_id, okundu, olusturma_tarihi DESC);

CREATE TABLE denetim_kayitlari (
  kayit_id          BIGSERIAL PRIMARY KEY,
  kullanici_id      INT REFERENCES kullanicilar(kullanici_id) ON DELETE SET NULL,
  kurum_id          INT REFERENCES sevgi_evleri_kurumlar(kurum_id) ON DELETE SET NULL,
  islem             VARCHAR(60) NOT NULL,
  hedef_turu        VARCHAR(40),
  hedef_id          INT,
  detay             JSONB,
  ip_adresi         VARCHAR(45),
  olusturma_tarihi  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_denetim_kurum ON denetim_kayitlari(kurum_id, olusturma_tarihi DESC);
CREATE INDEX idx_denetim_islem ON denetim_kayitlari(islem);

CREATE TABLE sifre_sifirlama (
  token_id       SERIAL PRIMARY KEY,
  kullanici_id   INT NOT NULL REFERENCES kullanicilar(kullanici_id) ON DELETE CASCADE,
  token_hash     CHAR(64) NOT NULL UNIQUE,
  son_kullanma   TIMESTAMPTZ NOT NULL,
  kullanildi     BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE iletisim_mesajlari (
  iletisim_id       SERIAL PRIMARY KEY,
  ad_soyad          VARCHAR(100) NOT NULL,
  eposta            VARCHAR(120) NOT NULL,
  konu              VARCHAR(150) NOT NULL,
  mesaj             VARCHAR(2000) NOT NULL,
  olusturma_tarihi  TIMESTAMPTZ NOT NULL DEFAULT now()
);
