const { chromium } = require('playwright');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const B = process.env.E2E_BASE || 'http://localhost:5173';
const SAYFALAR = {
  anonim: ['/', '/hakkimizda', '/nasil-calisir', '/ogrenciler-icin', '/gonullu-egitmenler-icin', '/kitap-paylasimi', '/sss', '/iletisim', '/giris', '/kayit', '/kayit/ogrenci', '/kayit/egitmen', '/kvkk', '/yok'],
  'ogrenci@demo.test': ['/ogrenci', '/ogrenci/egitmen-bul', '/ogrenci/etut-programim', '/ogrenci/kitap-paylasimi', '/ogrenci/mesajlar', '/ogrenci/bildirimler', '/ogrenci/profil'],
  'egitmen@demo.test': ['/egitmen', '/egitmen/musaitlik', '/egitmen/randevular', '/egitmen/geri-bildirimler'],
  'bagisci@demo.test': ['/bagisci', '/bagisci/ilanlarim', '/bagisci/talepler'],
  'kurum@demo.test': ['/kurum', '/kurum/ogrenciler', '/kurum/egitmen-basvurulari', '/kurum/etutler', '/kurum/kitap-talepleri', '/kurum/teslimat', '/kurum/denetim'],
};
(async () => {
  const t = await chromium.launch();
  let toplam = 0;
  for (const [kim, yollar] of Object.entries(SAYFALAR)) {
    const bag = await t.newContext({ bypassCSP: true, ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 1366, height: 860 } });
    const p = await bag.newPage(); if (process.env.KOYU) await bag.addInitScript(() => { try { localStorage.setItem('tema', 'koyu'); } catch { /* yok say */ } }); // KOYU=1: koyu modda denetle
    if (kim !== 'anonim') {
      await p.goto(B + '/giris');
      await p.locator('input[type=email]').fill(kim);
      await p.locator('input[autocomplete=current-password]').fill('DemoSifre2026!');
      await p.locator('form button[type=submit]').click();
      await p.waitForURL((u) => !u.pathname.startsWith('/giris'));
    }
    for (const y of yollar) {
      await p.goto(B + y); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300);
      await p.addScriptTag({ content: axe });
      const r = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map((v) => ({ id: v.id, etki: v.impact, n: v.nodes.length, ornek: v.nodes.slice(0, 2).map((x) => x.target.join(' ') + ' :: ' + (x.failureSummary || '').split('\n')[1]?.trim()) })));
      toplam += r.length;
      console.log(`${kim.split('@')[0].padEnd(8)} ${y.padEnd(30)} ${r.length ? 'İHLAL ' + r.map((v) => `${v.id}(${v.etki},${v.n})`).join(', ') : 'temiz'}`);
      r.forEach((v) => v.ornek.forEach((o) => console.log('      ', o.slice(0, 220))));
    }
    await bag.close();
  }
  console.log('Toplam ihlal türü:', toplam);
  await t.close();
})();
