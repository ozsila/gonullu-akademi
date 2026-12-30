import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { query } from '../db.js';
import { hata } from '../lib/hatalar.js';

export const CEREZ_ADI = 'ga_oturum';

export function tokenUret(kullanici) {
  return jwt.sign(
    { sub: String(kullanici.kullanici_id), rol: kullanici.rol_tipi, v: kullanici.token_surumu },
    config.jwtSecret,
    { expiresIn: `${config.oturumSaat}h`, algorithm: 'HS256', issuer: 'gonullu-akademi' }
  );
}

/**
 * Canlı oda (Socket.io) için kısa ömürlü bağlantı anahtarı. Site ve API ayrı alan adlarında
 * çalıştığında (ör. Vercel + Render) oturum çerezi Socket.io sunucusuna gitmez; istemci bu anahtarı
 * kendi alan adındaki /api üzerinden alıp bağlantı kurarken gönderir. Yalnızca soket bağlantısında
 * geçerlidir; oturum çerezi yerine kullanılamaz (amac alanı denetlenir).
 */
export function soketAnahtariUret(kullanici) {
  return jwt.sign(
    { sub: String(kullanici.kullanici_id), rol: kullanici.rol_tipi, v: kullanici.token_surumu, amac: 'soket' },
    config.jwtSecret,
    { expiresIn: '2m', algorithm: 'HS256', issuer: 'gonullu-akademi' }
  );
}

export function cerezAyarla(res, token) {
  res.cookie(CEREZ_ADI, token, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'strict',
    maxAge: config.oturumSaat * 3600 * 1000,
    path: '/',
  });
}

export function cerezTemizle(res) {
  res.clearCookie(CEREZ_ADI, { httpOnly: true, secure: config.isProd, sameSite: 'strict', path: '/' });
}

/**
 * Token'ı doğrular ve kullanıcıyı veritabanından (durum + sürüm kontrolüyle) yükler.
 * amac: undefined = oturum tokenı, 'soket' = canlı oda bağlantı anahtarı. Biri diğerinin yerine geçemez.
 */
export async function tokendenKullanici(token, { amac } = {}) {
  if (!token) return null;
  let yuk;
  try {
    yuk = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], issuer: 'gonullu-akademi' });
  } catch {
    return null;
  }
  if (yuk.amac !== amac) return null;
  const { rows } = await query(
    `SELECT k.kullanici_id, k.rol_tipi, k.kurum_id, k.ad_soyad, k.eposta, k.hesap_durumu, k.token_surumu
       FROM kullanicilar k WHERE k.kullanici_id = $1`,
    [Number(yuk.sub)]
  );
  const k = rows[0];
  if (!k || k.hesap_durumu !== 'aktif' || k.token_surumu !== yuk.v) return null;
  k.tokenBitis = yuk.exp * 1000;
  return k;
}

export async function kimlikDogrula(req, _res, next) {
  try {
    const k = await tokendenKullanici(req.cookies?.[CEREZ_ADI]);
    if (!k) return next(hata(401, 'Oturumunuzun süresi doldu veya geçersiz. Lütfen tekrar giriş yapın.', 'OTURUM_GECERSIZ'));
    req.kullanici = k;
    next();
  } catch (err) {
    next(err);
  }
}

export const rolGerekli = (...roller) => (req, _res, next) => {
  if (!req.kullanici || !roller.includes(req.kullanici.rol_tipi)) {
    return next(hata(403, 'Bu işlem için yetkiniz bulunmuyor.', 'YETKISIZ'));
  }
  next();
};

/**
 * CSRF savunması: Çerezler SameSite=Strict'tir; ek olarak durum değiştiren tüm
 * isteklerde tarayıcıların çapraz siteden ekleyemeyeceği özel bir başlık aranır.
 */
export function csrfKorumasi(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'GonulluAkademi') {
    return next(hata(403, 'İstek doğrulanamadı.', 'CSRF'));
  }
  next();
}
