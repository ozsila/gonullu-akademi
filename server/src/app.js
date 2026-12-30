import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import path from 'node:path';
import { config } from './config.js';
import { pool } from './db.js';
import { csrfKorumasi } from './middleware/kimlik.js';
import { bulunamadi, hataYakalayici } from './middleware/hataYonetimi.js';
import kimlik from './routes/kimlik.js';
import genel from './routes/genel.js';
import egitmenler from './routes/egitmenler.js';
import takvim from './routes/takvim.js';
import oturumlar from './routes/oturumlar.js';
import hizliRandevular from './routes/hizliRandevular.js';
import kitaplar from './routes/kitaplar.js';
import talepler from './routes/talepler.js';
import mesajlar from './routes/mesajlar.js';
import bildirimler from './routes/bildirimler.js';
import profil from './routes/profil.js';
import kurum from './routes/kurum.js';

export function uygulamaOlustur() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy); // Vekil (Nginx / Vercel + Render) arkasında gerçek istemci IP'si

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-origin' } }));
  app.use(cors({ origin: config.istemciKokeni, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());

  // Kitap görselleri herkese açıktır; özel (ozel/) dizin asla statik sunulmaz.
  app.use('/uploads/kitaplar', express.static(path.join(config.yuklemeDizini, 'kitaplar'), {
    maxAge: '7d', immutable: true, index: false, dotfiles: 'deny',
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
  }));

  app.get('/api/saglik', async (_req, res) => {
    try { await pool.query('SELECT 1'); res.json({ durum: 'ok', veritabani: 'ok', zaman: new Date().toISOString() }); }
    catch { res.status(503).json({ durum: 'hata', veritabani: 'erisilemiyor' }); }
  });

  const api = express.Router();
  api.use(rateLimit({ windowMs: 60_000, max: 300, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => config.isTest || process.env.HIZ_SINIRI_KAPALI === 'true', message: { hata: 'Çok fazla istek gönderildi. Lütfen biraz bekleyin.', kod: 'HIZ_SINIRI' } }));
  api.use(csrfKorumasi);
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use('/kimlik', kimlik);
  api.use('/genel', genel);
  api.use('/egitmenler', egitmenler);
  api.use('/takvim', takvim);
  api.use('/oturumlar', oturumlar);
  api.use('/hizli-randevular', hizliRandevular);
  api.use('/kitaplar', kitaplar);
  api.use('/talepler', talepler);
  api.use('/mesajlar', mesajlar);
  api.use('/bildirimler', bildirimler);
  api.use('/profil', profil);
  api.use('/kurum', kurum);
  app.use('/api', api);

  app.use(bulunamadi);
  app.use(hataYakalayici);
  return app;
}
