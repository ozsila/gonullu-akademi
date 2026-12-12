import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

/**
 * Beyaz tahta durumu (vektör çizimler) oturum başına bellekte tutulur ve
 * periyodik olarak diske yazılır; oturum bitince kalıcı kayıt (tahta_kayit_url) olur.
 */
const tahtalar = new Map(); // oturumId -> { cizimler: Map<id, cizim>, kirli, zamanlayici }
const DIZIN = () => path.join(config.yuklemeDizini, 'ozel', 'tahta');
const dosyaYolu = (id) => path.join(DIZIN(), `oturum-${id}.json`);
export const tahtaGoreliYol = (id) => `ozel/tahta/oturum-${id}.json`;

export async function tahtaAl(oturumId) {
  let t = tahtalar.get(oturumId);
  if (t) return t;
  t = { cizimler: new Map(), kirli: false, zamanlayici: null };
  try {
    const veri = JSON.parse(await fs.readFile(dosyaYolu(oturumId), 'utf8'));
    for (const c of veri.cizimler || []) t.cizimler.set(c.id, c);
  } catch { /* yeni tahta */ }
  if (!tahtalar.has(oturumId)) tahtalar.set(oturumId, t);
  return tahtalar.get(oturumId);
}

export function tahtaDegisti(oturumId) {
  const t = tahtalar.get(oturumId);
  if (!t) return;
  t.kirli = true;
  if (!t.zamanlayici) {
    t.zamanlayici = setTimeout(() => { t.zamanlayici = null; tahtaKaydet(oturumId).catch(() => {}); }, 5000);
  }
}

export async function tahtaKaydet(oturumId) {
  const t = tahtalar.get(oturumId);
  if (!t) return null;
  await fs.mkdir(DIZIN(), { recursive: true });
  await fs.writeFile(dosyaYolu(oturumId), JSON.stringify({ oturum_id: oturumId, kaydedildi: new Date().toISOString(), sanal_boyut: { genislik: 1600, yukseklik: 1000 }, cizimler: [...t.cizimler.values()] }));
  t.kirli = false;
  return tahtaGoreliYol(oturumId);
}

export async function tahtaKapat(oturumId) {
  const t = tahtalar.get(oturumId);
  if (t?.zamanlayici) clearTimeout(t.zamanlayici);
  const yol = await tahtaKaydet(oturumId);
  tahtalar.delete(oturumId);
  return yol;
}

export async function tahtaOku(oturumId) {
  try { return JSON.parse(await fs.readFile(dosyaYolu(oturumId), 'utf8')); } catch { return null; }
}
