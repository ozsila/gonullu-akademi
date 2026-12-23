import http from 'node:http';
import { config } from './config.js';
import { pool } from './db.js';
import { migrationlariCalistir } from './migrate.js';
import { uygulamaOlustur } from './app.js';
import { soketSunucusu } from './realtime/soket.js';
import { gorevleriBaslat } from './gorevler.js';
import { zamanlayicilariGeriYukle } from './lib/etut.js';

async function basla() {
  if (process.env.OTOMATIK_MIGRATION !== 'false') await migrationlariCalistir();
  const app = uygulamaOlustur();
  const sunucu = http.createServer(app);
  sunucu.keepAliveTimeout = 65_000;
  const io = soketSunucusu(sunucu);
  await zamanlayicilariGeriYukle();
  const gorevleriDurdur = gorevleriBaslat();
  sunucu.listen(config.port, config.host, () => console.log(`[sunucu] Gönüllü Akademi API ${config.port} portunda (${config.env})${config.demoModu ? ' – DEMO MODU' : ''}`));

  const kapat = async (sinyal) => {
    console.log(`[sunucu] ${sinyal} alındı, kapatılıyor...`);
    gorevleriDurdur();
    io.close();
    sunucu.close(async () => { await pool.end(); process.exit(0); });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => kapat('SIGTERM'));
  process.on('SIGINT', () => kapat('SIGINT'));
}

basla().catch((err) => { console.error('[sunucu] başlatılamadı:', err); process.exit(1); });
