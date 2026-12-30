import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const env = process.env;
const nodeEnv = env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

function gerekli(ad, gelistirmeVarsayilani) {
  const deger = env[ad] ?? (isProd ? undefined : gelistirmeVarsayilani);
  if (!deger) throw new Error(`Gerekli ortam değişkeni eksik: ${ad}`);
  return deger;
}

// Depoda (GitHub'da) herkese açık duran örnek değerler: bunlarla imzalanan oturumları herkes taklit edebilir.
const HERKESE_ACIK_ANAHTARLAR = new Set([
  'gelistirme-icin-uzun-rastgele-bir-anahtar-degistirin-123456',
  'yalnizca-gelistirme-icin-gizli-anahtar-0123456789abcdef',
]);
const YEREL_ANAHTAR_DOSYASI = fileURLToPath(new URL('../.yerel-jwt-anahtari', import.meta.url));

function jwtAnahtari() {
  const tanimli = (env.JWT_SECRET || '').trim();
  if (tanimli && tanimli.length >= 32 && !HERKESE_ACIK_ANAHTARLAR.has(tanimli)) return tanimli;
  if (isProd) {
    throw new Error('JWT_SECRET tanımsız, 32 karakterden kısa ya da örnek dosyadaki herkese açık değer. '
      + 'Rastgele bir değer üretin: openssl rand -base64 48');
  }
  // Geliştirme/test: bu bilgisayara özel rastgele anahtar (depoya girmez, .gitignore'da).
  let anahtar = '';
  try { anahtar = fs.readFileSync(YEREL_ANAHTAR_DOSYASI, 'utf8').trim(); } catch { /* ilk çalıştırma */ }
  if (anahtar.length < 32) {
    anahtar = crypto.randomBytes(48).toString('base64');
    fs.writeFileSync(YEREL_ANAHTAR_DOSYASI, anahtar + '\n', { mode: 0o600 });
  }
  if (tanimli && !isTest) console.warn('[guvenlik] .env içindeki JWT_SECRET güvenli değil (örnek değer ya da çok kısa); bu bilgisayara özel rastgele anahtar kullanılıyor.');
  return anahtar;
}

const jwtSecret = jwtAnahtari();

let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
if (env.ICE_SERVERS) {
  try { iceServers = JSON.parse(env.ICE_SERVERS); } catch { throw new Error('ICE_SERVERS geçerli JSON olmalıdır.'); }
}

export const config = {
  env: nodeEnv,
  isProd,
  isTest,
  port: Number(env.PORT || 4000),
  // Geliştirmede yalnızca bu bilgisayardan erişilebilir; Docker/üretimde konteyner ağına açılır.
  host: env.HOST || (isProd ? '0.0.0.0' : '127.0.0.1'),
  // Uygulamanın önündeki vekil (proxy) sayısı: Docker/Nginx = 1, Vercel + Render = 2.
  // Doğru olmazsa hız sınırları tüm kullanıcıları tek IP sanar.
  trustProxy: Number(env.TRUST_PROXY || 1),
  // Testler hiçbir zaman DATABASE_URL'e (geliştirme/üretim) bağlanmaz
  databaseUrl: isTest
    ? env.TEST_DATABASE_URL || 'postgres://gonullu:gonullu_dev@localhost:5432/gonullu_test'
    : gerekli('DATABASE_URL', 'postgres://gonullu:gonullu_dev@localhost:5432/gonullu_akademi'),
  dbPoolMax: Number(env.DB_POOL_MAX || 20),
  jwtSecret,
  oturumSaat: Number(env.OTURUM_SURESI_SAAT || 8),
  istemciKokeni: (env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  uygulamaUrl: env.APP_URL || 'http://localhost:5173',
  yuklemeDizini: path.resolve(env.UPLOAD_DIR || (isTest ? '.test-uploads' : 'uploads')),
  demoModu: !isTest && env.DEMO_MODE === 'true',
  platformBaslangic: env.PLATFORM_BASLANGIC || null,
  saatDilimi: 'Europe/Istanbul',
  smtp: env.SMTP_HOST
    ? {
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT || 587),
        secure: env.SMTP_SECURE === 'true',
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
        from: env.SMTP_FROM || 'Gönüllü Akademi <no-reply@gonulluakademi.org>',
      }
    : null,
  iceServers,
  saklama: {
    denetimGun: Number(env.SAKLAMA_DENETIM_GUN || 730),
    sohbetGun: Number(env.SAKLAMA_SOHBET_GUN || 365),
    bildirimGun: Number(env.SAKLAMA_BILDIRIM_GUN || 180),
  },
  etut: {
    sureDakika: 60,
    katilimOncesiDakika: 15, // planlanan saatten bu kadar önce odaya girilebilir
    gecKatilimDakika: 30, // planlanan saatten bu kadar sonrasına kadar başlatılabilir
    egitmenIptalSaat: 6,
    minRezervasyonDakika: 15,
  },
};
