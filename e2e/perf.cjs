const { chromium } = require('playwright');
const B = process.env.E2E_BASE || 'http://localhost:4173';
const olc = async (t, yol, profil) => {
  const bag = await t.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 1366, height: 860 } });
  const p = await bag.newPage();
  const cdp = await bag.newCDPSession(p);
  if (profil) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 10 * 1024 * 1024 / 8, uploadThroughput: 5 * 1024 * 1024 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await p.addInitScript(() => { window.__lcp = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); });
  await p.goto(B + yol, { waitUntil: 'networkidle' });
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const fcp = performance.getEntriesByName('first-contentful-paint')[0]; return { fcp: Math.round(fcp?.startTime || 0), lcp: Math.round(window.__lcp), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), kb: Math.round(performance.getEntriesByType('resource').reduce((t, x) => t + (x.transferSize || 0), n.transferSize) / 1024) }; });
  await bag.close();
  return r;
};
(async () => {
  const t = await chromium.launch();
  for (const profil of [false, true]) {
    console.log(profil ? '\n— Profil: 4× yavaş CPU + 10 Mbit/s, 40 ms gecikme' : '— Profil: kısıtlamasız (yerel)');
    for (const y of ['/', '/kitap-paylasimi', '/giris', '/nasil-calisir']) {
      const r = await olc(t, y, profil);
      console.log(`${y.padEnd(18)} FCP ${String(r.fcp).padStart(4)} ms · LCP ${String(r.lcp).padStart(4)} ms · load ${String(r.load).padStart(4)} ms · aktarım ${r.kb} KB`);
    }
  }
  await t.close();
})();
