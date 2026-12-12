/** Beyaz tahta vektör çizimleri: sanal tuval 1600×1000; her istemci kendi boyutuna ölçekler. */
export const SANAL_G = 1600;
export const SANAL_Y = 1000;
export type Arac = 'kalem' | 'silgi' | 'cizgi' | 'dikdortgen' | 'daire';
export interface Cizim { id: string; arac: Arac; renk: string; kalinlik: number; noktalar: [number, number][]; sahip?: number }

export function cizimCiz(ctx: CanvasRenderingContext2D, c: Cizim, olcek: number) {
  const n = c.noktalar;
  if (!n.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = c.kalinlik * olcek;
  ctx.strokeStyle = c.renk;
  ctx.globalCompositeOperation = c.arac === 'silgi' ? 'destination-out' : 'source-over';
  ctx.beginPath();
  const [x0, y0] = [n[0][0] * olcek, n[0][1] * olcek];
  const son = n[n.length - 1];
  const [x1, y1] = [son[0] * olcek, son[1] * olcek];
  if (c.arac === 'kalem' || c.arac === 'silgi') {
    ctx.moveTo(x0, y0);
    if (n.length === 1) ctx.lineTo(x0 + 0.01, y0);
    for (let i = 1; i < n.length - 1; i++) {
      const xc = ((n[i][0] + n[i + 1][0]) / 2) * olcek;
      const yc = ((n[i][1] + n[i + 1][1]) / 2) * olcek;
      ctx.quadraticCurveTo(n[i][0] * olcek, n[i][1] * olcek, xc, yc);
    }
    if (n.length > 1) ctx.lineTo(x1, y1);
  } else if (c.arac === 'cizgi') {
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  } else if (c.arac === 'dikdortgen') {
    ctx.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
  } else if (c.arac === 'daire') {
    ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
}

export function tumunuCiz(tuval: HTMLCanvasElement, cizimler: Iterable<Cizim>) {
  const ctx = tuval.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, tuval.width, tuval.height);
  const olcek = tuval.width / dpr / SANAL_G;
  for (const c of cizimler) cizimCiz(ctx, c, olcek);
}
