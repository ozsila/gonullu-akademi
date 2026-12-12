const { chromium } = require('playwright');
const B = process.env.E2E_BASE || 'http://localhost:5173';
const SIFRE = 'DemoSifre2026!';
const ROLLER = {
  'ogrenci@demo.test': ['/ogrenci', '/ogrenci/egitmen-bul', '/ogrenci/etut-programim', '/ogrenci/canli-etut', '/ogrenci/kitap-paylasimi', '/ogrenci/kitap-paylasimi?sekme=taleplerim', '/ogrenci/mesajlar', '/ogrenci/bildirimler', '/ogrenci/profil'],
  'egitmen@demo.test': ['/egitmen', '/egitmen/musaitlik', '/egitmen/randevular', '/egitmen/canli-etut', '/egitmen/geri-bildirimler', '/egitmen/mesajlar', '/egitmen/bildirimler', '/egitmen/profil'],
  'bagisci@demo.test': ['/bagisci', '/bagisci/ilanlarim', '/bagisci/talepler', '/bagisci/bildirimler', '/bagisci/profil'],
  'kurum@demo.test': ['/kurum', '/kurum/ogrenciler', '/kurum/egitmen-basvurulari', '/kurum/egitmenler', '/kurum/etutler', '/kurum/kitap-talepleri', '/kurum/teslimat', '/kurum/denetim', '/kurum/bildirimler', '/kurum/profil'],
};
const GENEL = ['/', '/hakkimizda', '/nasil-calisir', '/ogrenciler-icin', '/gonullu-egitmenler-icin', '/kitap-paylasimi', '/sss', '/iletisim', '/giris', '/kayit', '/kayit/ogrenci', '/kayit/egitmen', '/kayit/bagisci', '/kayit/kurum', '/sifremi-unuttum', '/kvkk', '/kullanim-kosullari', '/yok-boyle-sayfa', '/ogrenci'];
(async () => {
  const tarayici = await chromium.launch();
  const sorunlar = [];
  const sayfaAc = async (bag, yol, ad) => {
    const p = await bag.newPage();
    p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) sorunlar.push(`${ad} ${yol} [${m.type()}] ${m.text().slice(0, 200)}`); });
    p.on('pageerror', (e) => sorunlar.push(`${ad} ${yol} [pageerror] ${e.message}`));
    await p.goto(B + yol, { waitUntil: 'networkidle' });
    await p.waitForTimeout(400);
    const h1 = await p.locator('h1').first().textContent().catch(() => '(h1 yok)');
    const hata = await p.locator('[role=alert]').allTextContents();
    console.log(`${ad.padEnd(8)} ${yol.padEnd(42)} h1="${(h1 || '').trim().slice(0, 50)}" ${hata.length ? 'ALERT:' + hata.join('|').slice(0, 120) : ''}`);
    await p.screenshot({ path: `ss/${ad}${yol.replace(/[/?=]/g, '_')}.png`, fullPage: true });
    await p.close();
  };
  const g = await tarayici.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 1366, height: 860 } });
  for (const y of GENEL) await sayfaAc(g, y, 'genel');
  for (const [eposta, yollar] of Object.entries(ROLLER)) {
    const bag = await tarayici.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 1366, height: 860 } });
    const p = await bag.newPage();
    await p.goto(B + '/giris');
    await p.locator('input[type=email]').fill(eposta);
    await p.locator('input[autocomplete=current-password]').fill(SIFRE);
    await p.getByRole('button', { name: /giriş yap/i }).click();
    await p.waitForURL((u) => !u.pathname.startsWith('/giris'), { timeout: 8000 }).catch(() => sorunlar.push(`${eposta} giriş yönlendirmesi olmadı: ${p.url()}`));
    await p.close();
    const ad = eposta.split('@')[0];
    for (const y of yollar) await sayfaAc(bag, y, ad);
    await bag.close();
  }
  console.log('\n--- SORUNLAR (' + sorunlar.length + ')');
  sorunlar.forEach((s) => console.log(s));
  await tarayici.close();
})();
