const { chromium } = require('playwright');
const B = process.env.E2E_BASE || 'http://localhost:5173';
const giris = async (t, eposta, opt = {}) => {
  const bag = await t.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 1366, height: 860 }, ...opt });
  const p = await bag.newPage();
  await p.goto(B + '/giris');
  await p.locator('input[type=email]').fill(eposta);
  await p.locator('input[autocomplete=current-password]').fill('DemoSifre2026!');
  await p.locator('form button[type=submit]').click();
  await p.waitForURL((u) => !u.pathname.startsWith('/giris'));
  return p;
};
(async () => {
  const t = await chromium.launch();
  const eg = await giris(t, 'egitmen@demo.test');
  await eg.goto(B + '/egitmen/randevular'); await eg.waitForLoadState('networkidle');
  const onayla = eg.getByRole('button', { name: 'Onayla', exact: true });
  console.log('Eğitmen bekleyen talep:', await onayla.count());
  await onayla.first().click(); await eg.waitForTimeout(800);
  console.log('Onay sonrası bekleyen:', await onayla.count());
  // 6 saat kuralı: yakın onaylı randevuda iptal butonu pasif mi?
  await eg.getByRole('tab', { name: /Onaylı/ }).click(); await eg.waitForTimeout(300);
  const iptaller = eg.getByRole('button', { name: 'İptal et' });
  const n = await iptaller.count(); let pasif = 0;
  for (let i = 0; i < n; i++) if (await iptaller.nth(i).isDisabled()) pasif++;
  console.log(`Onaylı randevularda iptal butonu: ${n} adet, ${pasif} tanesi 6 saat kuralı nedeniyle pasif`);
  await eg.screenshot({ path: 'ss/egitmen-randevular.png', fullPage: true });

  const mob = await giris(t, 'ogrenci@demo.test', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mob.goto(B + '/ogrenci'); await mob.waitForLoadState('networkidle');
  await mob.screenshot({ path: 'ss/mobil-ogrenci.png' });
  const menu = mob.getByRole('button', { name: /menü/i }).first();
  console.log('Mobil menü butonu:', await menu.count());
  if (await menu.count()) { await menu.click(); await mob.waitForTimeout(300); await mob.screenshot({ path: 'ss/mobil-menu.png' }); }
  for (const y of ['/ogrenci', '/ogrenci/egitmen-bul', '/ogrenci/kitap-paylasimi', '/ogrenci/mesajlar', '/', '/kitap-paylasimi']) {
    await mob.goto(B + y); await mob.waitForLoadState('networkidle');
    const tasma = await mob.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log(`Mobil ${y.padEnd(26)} yatay taşma: ${tasma}px`);
  }
  await mob.goto(B + '/'); await mob.screenshot({ path: 'ss/mobil-ana.png', fullPage: true });
  await t.close();
})();
