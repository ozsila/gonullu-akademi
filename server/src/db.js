import pg from 'pg';
import { config } from './config.js';

// BIGINT (COUNT vb.) değerlerini sayı olarak döndür
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: config.dbPoolMax,
  idleTimeoutMillis: 30_000,
});

pool.on('error', (err) => console.error('[db] Beklenmeyen havuz hatası:', err.message));

export const query = (text, params) => pool.query(text, params);

export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const sonuc = await fn(client);
    await client.query('COMMIT');
    return sonuc;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
