import { Router } from 'express';
import crypto from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { query, tx } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v, BRANSLAR } from '../middleware/dogrulama.js';
import { kimlikDogrula, tokenUret, cerezAyarla, cerezTemizle, tokendenKullanici, soketAnahtariUret, CEREZ_ADI } from '../middleware/kimlik.js';
import { denetimKaydi } from '../lib/denetim.js';
import { bildir, cokluBildir, kurumYoneticileri } from '../lib/bildirim.js';
import { epostaGonder } from '../lib/eposta.js';
import { yukleyici, dosyaKaydet, BELGE_TURLERI, dosyaSil } from '../lib/dosya.js';
import { maskeleAd } from '../lib/gizlilik.js';

const router = Router();

// Argon2id parametreleri (OWASP önerisi: m=19 MiB, t=2, p=1)
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1, algorithm: 2 };
export const sifreHashle = (s) => hash(s, ARGON);
const SAHTE_HASH = await hash('zamanlama-esitleme-icin-sahte', ARGON);

const sinirlayici = (max, dk, ek = {}) => rateLimit({
  windowMs: dk * 60_000, max, standardHeaders: 'draft-7', legacyHeaders: false,
  skip: () => config.isTest || process.env.HIZ_SINIRI_KAPALI === 'true',
  message: { hata: 'Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.', kod: 'HIZ_SINIRI' },
  ...ek,
});
// Sevgi evlerinde çok sayıda öğrenci aynı IP'yi paylaşır: yalnızca BAŞARISIZ girişler sayılır.
// Hesap bazlı (IP + e-posta) sınır kaba kuvveti, IP bazlı geniş sınır parola püskürtmeyi engeller.
const girisHesapSiniri = sinirlayici(10, 15, {
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.eposta || '').trim().toLowerCase().slice(0, 120)}`,
});
const girisIpSiniri = sinirlayici(60, 15, { skipSuccessfulRequests: true });
const girisSiniri = [girisIpSiniri, girisHesapSiniri];
const kayitSiniri = sinirlayici(30, 60);

async function epostaKullanimda(eposta) {
  const { rowCount } = await query('SELECT 1 FROM kullanicilar WHERE eposta=$1', [eposta]);
  if (rowCount) throw hata(409, 'Bu e-posta adresiyle kayıtlı bir hesap zaten var.', 'EPOSTA_KAYITLI', { eposta: 'Bu e-posta adresi kullanımda.' });
}

/** Oturum açmış kullanıcının kendi profil bilgileri (kendisi tam adını görür). */
export async function kullaniciOzeti(kullaniciId) {
  const { rows } = await query(
    `SELECT k.kullanici_id, k.rol_tipi, k.ad_soyad, k.eposta, k.hesap_durumu, k.olusturma_tarihi, k.kurum_id,
            ku.kurum_adi, ku.il_ilce,
            op.sinav_turu, op.sinif,
            ep.universite_kurum, ep.uzmanlik_alani, ep.belge_turu, ep.belge_dogrulama, ep.adli_sicil_durumu,
            ep.tanitim, ep.haftalik_musaitlik,
            (SELECT array_agg(brans_adi ORDER BY brans_adi) FROM egitmen_branslari b WHERE b.egitmen_id=k.kullanici_id) AS branslar,
            (SELECT array_agg(sinav_turu ORDER BY sinav_turu) FROM egitmen_seviyeleri s WHERE s.egitmen_id=k.kullanici_id) AS seviyeler,
            bp.telefon, bp.iletisim_notu
       FROM kullanicilar k
       LEFT JOIN sevgi_evleri_kurumlar ku ON ku.kurum_id = k.kurum_id
       LEFT JOIN ogrenci_profilleri op ON op.kullanici_id = k.kullanici_id
       LEFT JOIN egitmen_profilleri ep ON ep.kullanici_id = k.kullanici_id
       LEFT JOIN bagisci_profilleri bp ON bp.kullanici_id = k.kullanici_id
      WHERE k.kullanici_id = $1`,
    [kullaniciId]
  );
  const k = rows[0];
  if (!k) return null;
  const ozet = {
    kullanici_id: k.kullanici_id, rol: k.rol_tipi, ad_soyad: k.ad_soyad, ad: k.ad_soyad.split(' ')[0],
    gorunen_ad: maskeleAd(k.ad_soyad), eposta: k.eposta, hesap_durumu: k.hesap_durumu, olusturma_tarihi: k.olusturma_tarihi,
    kurum: k.kurum_id ? { kurum_id: k.kurum_id, kurum_adi: k.kurum_adi, il_ilce: k.il_ilce } : null,
    demo_ortami: config.demoModu,
  };
  if (k.rol_tipi === 'ogrenci') ozet.profil = { sinav_turu: k.sinav_turu, sinif: k.sinif };
  if (k.rol_tipi === 'egitmen') ozet.profil = {
    universite_kurum: k.universite_kurum, uzmanlik_alani: k.uzmanlik_alani, belge_turu: k.belge_turu,
    belge_dogrulama: k.belge_dogrulama, adli_sicil_durumu: k.adli_sicil_durumu, tanitim: k.tanitim,
    haftalik_musaitlik: k.haftalik_musaitlik, branslar: k.branslar || [], seviyeler: k.seviyeler || [],
  };
  if (k.rol_tipi === 'bagisci') ozet.profil = { telefon: k.telefon, iletisim_notu: k.iletisim_notu };
  return ozet;
}

// ---------------------------------------------------------------- ÖĞRENCİ KAYDI
router.post('/kayit/ogrenci', kayitSiniri, sar(async (req, res) => {
  const d = dogrula(z.object({
    ad: v.isim('Ad'), soyad: v.isim('Soyad'), eposta: v.eposta, sifre: v.sifre,
    sinav_turu: v.sinavTuru, sinif: v.sinif, kurum_id: v.id, kvkk_onay: v.onay,
  }), req.body);
  const lgsSinif = ['5. Sınıf', '6. Sınıf', '7. Sınıf', '8. Sınıf'].includes(d.sinif);
  if (d.sinav_turu === 'LGS' && !lgsSinif) throw hata(400, 'LGS için sınıf 5–8 arasında olmalıdır.', 'DOGRULAMA', { sinif: 'LGS için 5–8. sınıf seçin.' });
  if (d.sinav_turu !== 'LGS' && lgsSinif) throw hata(400, 'TYT/AYT için sınıf 9 ve üzeri olmalıdır.', 'DOGRULAMA', { sinif: 'TYT/AYT için 9. sınıf ve üzerini seçin.' });
  await epostaKullanimda(d.eposta);
  const kurum = (await query(`SELECT kurum_id FROM sevgi_evleri_kurumlar WHERE kurum_id=$1 AND onay_durumu='aktif'`, [d.kurum_id])).rows[0];
  if (!kurum) throw hata(400, 'Seçilen kurum bulunamadı veya aktif değil.', 'DOGRULAMA', { kurum_id: 'Geçerli bir kurum seçin.' });
  const sifreHash = await sifreHashle(d.sifre);
  const id = await tx(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO kullanicilar (kurum_id, rol_tipi, ad_soyad, eposta, sifre_hash, hesap_durumu)
       VALUES ($1,'ogrenci',$2,$3,$4,'beklemede') RETURNING kullanici_id`,
      [d.kurum_id, `${d.ad} ${d.soyad}`, d.eposta, sifreHash]
    );
    await c.query('INSERT INTO ogrenci_profilleri (kullanici_id, sinav_turu, sinif) VALUES ($1,$2,$3)', [rows[0].kullanici_id, d.sinav_turu, d.sinif]);
    return rows[0].kullanici_id;
  });
  await denetimKaydi(req, 'kayit_ogrenci', { hedefTuru: 'kullanici', hedefId: id, kurumId: d.kurum_id, kullaniciId: id });
  await cokluBildir(await kurumYoneticileri(d.kurum_id), {
    tur: 'yeni_basvuru', baslik: 'Yeni öğrenci kaydı onay bekliyor',
    icerik: `${maskeleAd(`${d.ad} ${d.soyad}`)} (${d.sinav_turu}, ${d.sinif}) kurum onayı bekliyor.`, baglanti: '/kurum/ogrenciler',
  });
  res.status(201).json({ mesaj: 'Kaydınız alındı. Hesabınız, bağlı olduğunuz kurumun yöneticisi tarafından onaylandıktan sonra etkinleşecektir.' });
}));

// ---------------------------------------------------------------- EĞİTMEN KAYDI
const jsonDizi = (sema) => z.preprocess((x) => {
  if (Array.isArray(x)) return x;
  if (typeof x === 'string') { try { return JSON.parse(x); } catch { return x.split(',').map((s) => s.trim()).filter(Boolean); } }
  return x;
}, sema);

router.post('/kayit/egitmen', kayitSiniri,
  yukleyici.fields([{ name: 'kimlik_belgesi', maxCount: 1 }, { name: 'adli_sicil', maxCount: 1 }]),
  sar(async (req, res) => {
    const d = dogrula(z.object({
      ad_soyad: v.metin('Ad soyad', 5, 100).regex(/^[\p{L}][\p{L} '.-]*\s+[\p{L}][\p{L} '.-]*$/u, 'Ad ve soyadınızı girin.'),
      eposta: v.eposta, sifre: v.sifre,
      universite_kurum: v.metin('Üniversite / kurum', 3, 150),
      belge_turu: z.enum(['ogrenci_belgesi', 'ogretmenlik_kimligi', 'akademisyen_kimligi'], { error: 'Belge türü seçin.' }),
      uzmanlik_alani: v.metin('Uzmanlık alanı', 3, 150),
      branslar: jsonDizi(z.array(z.enum(BRANSLAR), { error: 'Branş seçin.' }).min(1, 'En az bir branş seçin.').max(6, 'En fazla 6 branş seçebilirsiniz.')),
      seviyeler: jsonDizi(z.array(v.sinavTuru, { error: 'Seviye seçin.' }).min(1, 'En az bir sınav seviyesi seçin.')),
      haftalik_musaitlik: v.metin('Haftalık müsaitlik', 5, 500),
      adli_sicil_beyan: v.onay,
      kvkk_onay: v.onay,
    }), req.body);
    const belge = req.files?.kimlik_belgesi?.[0];
    const adliSicil = req.files?.adli_sicil?.[0];
    const eksik = {};
    if (!belge) eksik.kimlik_belgesi = 'Öğrenci belgesi veya öğretmenlik/akademisyen kimliği yüklenmelidir.';
    if (!adliSicil) eksik.adli_sicil = 'e-Devlet barkodlu adli sicil kaydı yüklenmelidir.';
    if (Object.keys(eksik).length) throw hata(400, 'Doğrulama belgeleri zorunludur.', 'DOGRULAMA', eksik);
    await epostaKullanimda(d.eposta);

    const kayitlar = [];
    try {
      kayitlar.push({ kategori: 'kimlik_belgesi', ...(await dosyaKaydet(belge, { izinliTurler: BELGE_TURLERI, altDizin: 'ozel/belgeler' })) });
      kayitlar.push({ kategori: 'adli_sicil', ...(await dosyaKaydet(adliSicil, { izinliTurler: BELGE_TURLERI, altDizin: 'ozel/belgeler' })) });
      const sifreHash = await sifreHashle(d.sifre);
      const id = await tx(async (c) => {
        const { rows } = await c.query(
          `INSERT INTO kullanicilar (rol_tipi, ad_soyad, eposta, sifre_hash, hesap_durumu)
           VALUES ('egitmen',$1,$2,$3,'beklemede') RETURNING kullanici_id`, [d.ad_soyad, d.eposta, sifreHash]);
        const kid = rows[0].kullanici_id;
        await c.query(
          `INSERT INTO egitmen_profilleri (kullanici_id, universite_kurum, uzmanlik_alani, belge_turu, haftalik_musaitlik)
           VALUES ($1,$2,$3,$4,$5)`, [kid, d.universite_kurum, d.uzmanlik_alani, d.belge_turu, d.haftalik_musaitlik]);
        for (const b of new Set(d.branslar)) await c.query('INSERT INTO egitmen_branslari VALUES ($1,$2)', [kid, b]);
        for (const s of new Set(d.seviyeler)) await c.query('INSERT INTO egitmen_seviyeleri VALUES ($1,$2)', [kid, s]);
        for (const k of kayitlar) {
          await c.query(
            `INSERT INTO egitmen_belgeleri (egitmen_id, belge_kategorisi, dosya_yolu, mime_turu, boyut_bayt) VALUES ($1,$2,$3,$4,$5)`,
            [kid, k.kategori, k.goreliYol, k.mime, k.boyut]);
        }
        return kid;
      });
      await denetimKaydi(req, 'kayit_egitmen', { hedefTuru: 'kullanici', hedefId: id, kurumId: null, kullaniciId: id });
      await cokluBildir(await kurumYoneticileri(null), {
        tur: 'yeni_basvuru', baslik: 'Yeni gönüllü eğitmen başvurusu',
        icerik: `${d.ad_soyad} (${d.branslar.join(', ')}) başvurusu belge ve adli sicil doğrulaması bekliyor.`,
        baglanti: '/kurum/egitmen-basvurulari',
      });
      res.status(201).json({ mesaj: 'Başvurunuz alındı. Belgeleriniz ve adli sicil kaydınız doğrulandıktan sonra hesabınız etkinleştirilecek ve öğrencilerle eşleşebileceksiniz.' });
    } catch (err) {
      await Promise.all(kayitlar.map((k) => dosyaSil(k.goreliYol)));
      throw err;
    }
  }));

// ---------------------------------------------------------------- BAĞIŞÇI KAYDI
router.post('/kayit/bagisci', kayitSiniri, sar(async (req, res) => {
  const d = dogrula(z.object({
    ad_soyad: v.metin('Ad soyad', 5, 100).regex(/^[\p{L}][\p{L} '.-]*\s+[\p{L}][\p{L} '.-]*$/u, 'Ad ve soyadınızı girin.'),
    eposta: v.eposta, sifre: v.sifre,
    telefon: z.string().trim().regex(/^(\+90|0)?\s?5\d{2}\s?\d{3}\s?\d{2}\s?\d{2}$/, 'Geçerli bir cep telefonu girin (05XX XXX XX XX).').optional().or(z.literal('')).transform((x) => x || null),
    iletisim_notu: v.istegeBagliMetin(300),
    kvkk_onay: v.onay,
  }), req.body);
  await epostaKullanimda(d.eposta);
  const sifreHash = await sifreHashle(d.sifre);
  const id = await tx(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO kullanicilar (rol_tipi, ad_soyad, eposta, sifre_hash, hesap_durumu) VALUES ('bagisci',$1,$2,$3,'aktif') RETURNING kullanici_id`,
      [d.ad_soyad, d.eposta, sifreHash]);
    await c.query('INSERT INTO bagisci_profilleri (kullanici_id, telefon, iletisim_notu) VALUES ($1,$2,$3)', [rows[0].kullanici_id, d.telefon, d.iletisim_notu]);
    return rows[0].kullanici_id;
  });
  await denetimKaydi(req, 'kayit_bagisci', { hedefTuru: 'kullanici', hedefId: id, kurumId: null, kullaniciId: id });
  res.status(201).json({ mesaj: 'Hesabınız oluşturuldu. Giriş yaparak kitap bağış ilanı oluşturabilirsiniz. İlanlar yayına alınmadan önce kurum tarafından incelenir.' });
}));

// ---------------------------------------------------------------- KURUM YÖNETİCİSİ BAŞVURUSU
router.post('/kayit/kurum', kayitSiniri, sar(async (req, res) => {
  const d = dogrula(z.object({
    kurum_adi: v.metin('Kurum adı', 5, 150), il_ilce: v.metin('İl / ilçe', 3, 80), acik_adres: v.metin('Kurum adresi', 10, 500),
    kurum_telefon: z.string().trim().regex(/^[0-9 +()-]{10,20}$/, 'Geçerli bir kurum telefonu girin.'),
    ad_soyad: v.metin('Yetkili ad soyad', 5, 100), eposta: v.eposta, sifre: v.sifre, kvkk_onay: v.onay,
  }), req.body);
  await epostaKullanimda(d.eposta);
  const sifreHash = await sifreHashle(d.sifre);
  const id = await tx(async (c) => {
    const kurum = await c.query(
      `INSERT INTO sevgi_evleri_kurumlar (kurum_adi, il_ilce, acik_adres, sorumlu_eposta, kurum_telefon, onay_durumu)
       VALUES ($1,$2,$3,$4,$5,'beklemede') RETURNING kurum_id`, [d.kurum_adi, d.il_ilce, d.acik_adres, d.eposta, d.kurum_telefon]);
    const { rows } = await c.query(
      `INSERT INTO kullanicilar (kurum_id, rol_tipi, ad_soyad, eposta, sifre_hash, hesap_durumu)
       VALUES ($1,'kurum_yoneticisi',$2,$3,$4,'beklemede') RETURNING kullanici_id`, [kurum.rows[0].kurum_id, d.ad_soyad, d.eposta, sifreHash]);
    return rows[0].kullanici_id;
  });
  await denetimKaydi(req, 'kayit_kurum_yoneticisi', { hedefTuru: 'kullanici', hedefId: id, kurumId: null, kullaniciId: id });
  res.status(201).json({ mesaj: 'Kurum başvurunuz alındı. Resmî kurum doğrulaması platform yöneticisi tarafından tamamlandıktan sonra hesabınız etkinleştirilecektir.' });
}));

// ---------------------------------------------------------------- GİRİŞ / ÇIKIŞ
router.post('/giris', girisSiniri, sar(async (req, res) => {
  const d = dogrula(z.object({ eposta: v.eposta, sifre: z.string({ error: 'Şifre zorunludur.' }).min(1, 'Şifre zorunludur.').max(128) }), req.body);
  const { rows } = await query(
    `SELECT k.*, ku.onay_durumu AS kurum_durumu FROM kullanicilar k
       LEFT JOIN sevgi_evleri_kurumlar ku ON ku.kurum_id = k.kurum_id WHERE k.eposta = $1`, [d.eposta]);
  const k = rows[0];
  const dogru = await verify(k ? k.sifre_hash : SAHTE_HASH, d.sifre).catch(() => false);
  if (!k || !dogru) {
    await denetimKaydi(req, 'giris_basarisiz', { kullaniciId: k?.kullanici_id ?? null, kurumId: k?.kurum_id ?? null, detay: { eposta: d.eposta.replace(/(.{2}).*(@.*)/, '$1***$2') } });
    throw hata(401, 'E-posta adresi veya şifre hatalı.', 'GIRIS_HATALI');
  }
  if (k.hesap_durumu === 'beklemede') {
    const mesajlar = {
      ogrenci: 'Hesabınız kurum yöneticinizin onayını bekliyor. Onaylandığında giriş yapabileceksiniz.',
      egitmen: 'Başvurunuz inceleniyor. Belge ve adli sicil doğrulaması tamamlandığında giriş yapabileceksiniz.',
      kurum_yoneticisi: 'Kurum başvurunuz doğrulama aşamasında. Onaylandığında giriş yapabileceksiniz.',
      bagisci: 'Hesabınız onay bekliyor.',
    };
    throw hata(403, mesajlar[k.rol_tipi], 'HESAP_BEKLEMEDE');
  }
  if (k.hesap_durumu === 'reddedildi') throw hata(403, 'Başvurunuz onaylanmadı. Ayrıntılar için iletişim sayfasından bize ulaşabilirsiniz.', 'HESAP_REDDEDILDI');
  if (k.hesap_durumu === 'pasif') throw hata(403, 'Hesabınız devre dışı bırakılmıştır. Kurum yöneticinizle iletişime geçin.', 'HESAP_PASIF');
  if (k.rol_tipi === 'kurum_yoneticisi' && k.kurum_durumu !== 'aktif') throw hata(403, 'Kurumunuz aktif değil.', 'KURUM_PASIF');

  const token = tokenUret(k);
  cerezAyarla(res, token);
  await query('UPDATE kullanicilar SET son_giris = now() WHERE kullanici_id=$1', [k.kullanici_id]);
  await denetimKaydi(req, 'giris', { kullaniciId: k.kullanici_id, kurumId: k.kurum_id });
  res.json({ kullanici: await kullaniciOzeti(k.kullanici_id), oturum_bitis: Date.now() + config.oturumSaat * 3600_000 });
}));

router.post('/cikis', sar(async (req, res) => {
  cerezTemizle(res);
  res.json({ mesaj: 'Güvenli bir şekilde çıkış yaptınız.' });
}));

/** Sayfa açılışında oturum sorgusu: giriş yapılmamışsa 401 yerine boş yanıt döner (konsol gürültüsünü önler). */
router.get('/oturum', sar(async (req, res) => {
  const k = await tokendenKullanici(req.cookies?.[CEREZ_ADI]);
  if (!k) {
    if (req.cookies?.[CEREZ_ADI]) cerezTemizle(res);
    return res.json({ kullanici: null });
  }
  res.json({ kullanici: await kullaniciOzeti(k.kullanici_id), oturum_bitis: k.tokenBitis });
}));

// Canlı oda bağlantısı için 2 dakikalık anahtar (site ve API ayrı alan adlarındaysa kullanılır)
router.get('/soket-anahtari', kimlikDogrula, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ anahtar: soketAnahtariUret(req.kullanici) });
});

router.get('/ben', kimlikDogrula, sar(async (req, res) => {
  res.json({ kullanici: await kullaniciOzeti(req.kullanici.kullanici_id), oturum_bitis: req.kullanici.tokenBitis });
}));

// ---------------------------------------------------------------- ŞİFRE İŞLEMLERİ
const tokenHash = (t) => crypto.createHash('sha256').update(t).digest('hex');

router.post('/sifremi-unuttum', sinirlayici(5, 15), sar(async (req, res) => {
  const d = dogrula(z.object({ eposta: v.eposta }), req.body);
  const k = (await query(`SELECT kullanici_id, ad_soyad, kurum_id FROM kullanicilar WHERE eposta=$1 AND hesap_durumu='aktif'`, [d.eposta])).rows[0];
  if (k) {
    const token = crypto.randomBytes(32).toString('base64url');
    await query('UPDATE sifre_sifirlama SET kullanildi=true WHERE kullanici_id=$1 AND kullanildi=false', [k.kullanici_id]);
    await query(`INSERT INTO sifre_sifirlama (kullanici_id, token_hash, son_kullanma) VALUES ($1,$2, now() + interval '1 hour')`, [k.kullanici_id, tokenHash(token)]);
    await epostaGonder({
      kime: d.eposta, konu: 'Gönüllü Akademi – Şifre sıfırlama',
      metin: `Merhaba ${k.ad_soyad.split(' ')[0]},\n\nŞifrenizi sıfırlamak için aşağıdaki bağlantıyı 1 saat içinde kullanın:\n${config.uygulamaUrl}/sifre-sifirla?token=${token}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.`,
    });
    await denetimKaydi(req, 'sifre_sifirlama_istegi', { kullaniciId: k.kullanici_id, kurumId: k.kurum_id });
  }
  res.json({ mesaj: 'Bu e-posta adresiyle kayıtlı aktif bir hesap varsa şifre sıfırlama bağlantısı gönderildi.' });
}));

router.post('/sifre-sifirla', sinirlayici(10, 15), sar(async (req, res) => {
  const d = dogrula(z.object({ token: z.string().min(20).max(200), sifre: v.sifre }), req.body);
  const kayit = (await query(
    `SELECT token_id, kullanici_id FROM sifre_sifirlama WHERE token_hash=$1 AND kullanildi=false AND son_kullanma > now()`, [tokenHash(d.token)])).rows[0];
  if (!kayit) throw hata(400, 'Bağlantı geçersiz veya süresi dolmuş. Lütfen yeni bir sıfırlama isteği oluşturun.', 'TOKEN_GECERSIZ');
  const yeni = await sifreHashle(d.sifre);
  await tx(async (c) => {
    await c.query('UPDATE sifre_sifirlama SET kullanildi=true WHERE token_id=$1', [kayit.token_id]);
    await c.query('UPDATE kullanicilar SET sifre_hash=$1, token_surumu=token_surumu+1 WHERE kullanici_id=$2', [yeni, kayit.kullanici_id]);
  });
  await denetimKaydi(req, 'sifre_sifirlandi', { kullaniciId: kayit.kullanici_id, kurumId: undefined });
  res.json({ mesaj: 'Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.' });
}));

router.post('/sifre-degistir', kimlikDogrula, sar(async (req, res) => {
  const d = dogrula(z.object({ mevcut_sifre: z.string().min(1, 'Mevcut şifrenizi girin.'), yeni_sifre: v.sifre }), req.body);
  const { rows } = await query('SELECT sifre_hash FROM kullanicilar WHERE kullanici_id=$1', [req.kullanici.kullanici_id]);
  if (!(await verify(rows[0].sifre_hash, d.mevcut_sifre).catch(() => false))) {
    throw hata(400, 'Mevcut şifreniz hatalı.', 'DOGRULAMA', { mevcut_sifre: 'Mevcut şifreniz hatalı.' });
  }
  const yeni = await sifreHashle(d.yeni_sifre);
  const { rows: g } = await query(
    'UPDATE kullanicilar SET sifre_hash=$1, token_surumu=token_surumu+1 WHERE kullanici_id=$2 RETURNING *', [yeni, req.kullanici.kullanici_id]);
  cerezAyarla(res, tokenUret(g[0]));
  await denetimKaydi(req, 'sifre_degistirildi');
  await bildir(req.kullanici.kullanici_id, { tur: 'guvenlik', baslik: 'Şifreniz değiştirildi', icerik: 'Bu işlemi siz yapmadıysanız hemen kurumunuzla iletişime geçin.' });
  res.json({ mesaj: 'Şifreniz başarıyla değiştirildi.' });
}));

export default router;
