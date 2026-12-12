const { chromium } = require('playwright');
const B = process.env.E2E_BASE || 'http://localhost:5173';
(async () => {
  const t = await chromium.launch();
  const bag = await t.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await bag.newPage();
  p.on('console', (m) => console.log('console', m.type(), m.text().slice(0, 150)));
  await p.goto(B + '/giris');
  await p.locator('input[type=email]').fill('ogrenci@demo.test');
  await p.locator('input[autocomplete=current-password]').fill('DemoSifre2026!');
  await p.getByRole('button', { name: /giriş yap/i }).last().click();
  await p.waitForTimeout(2000);
  console.log('URL', p.url(), await p.getByRole('button', { name: /giriş yap/i }).count());
  await p.screenshot({ path: 'ss/mobil-giris.png' });
  await t.close();
})();
