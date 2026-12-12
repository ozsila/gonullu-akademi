import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

const dizin = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations');

export async function migrationlariCalistir({ sessiz = false } = {}) {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    surum VARCHAR(100) PRIMARY KEY, uygulama_tarihi TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const { rows } = await pool.query('SELECT surum FROM schema_migrations');
  const uygulanan = new Set(rows.map((r) => r.surum));
  const dosyalar = (await fs.readdir(dizin)).filter((f) => f.endsWith('.sql')).sort();
  for (const dosya of dosyalar) {
    if (uygulanan.has(dosya)) continue;
    const sql = await fs.readFile(path.join(dizin, dosya), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(surum) VALUES ($1)', [dosya]);
      await client.query('COMMIT');
      if (!sessiz) console.log(`[migrate] uygulandı: ${dosya}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Migration başarısız (${dosya}): ${err.message}`);
    } finally {
      client.release();
    }
  }
  if (!sessiz) console.log('[migrate] veritabanı güncel.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrationlariCalistir()
    .then(() => pool.end())
    .catch((err) => { console.error(err.message); process.exit(1); });
}
