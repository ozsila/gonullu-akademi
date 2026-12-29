const { chromium } = require('playwright');
const B = process.env.E2E_BASE || 'http://localhost:5173';
const giris = async (tarayici, eposta, opt = {}) => {
  const bag = await tarayici.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 1366, height: 860 }, ...opt });
  const p = await bag.newPage();
  p.on('pageerror', (e) => console.log('  !! pageerror', eposta, e.message));
  await p.goto(B + '/giris');
  await p.locator('input[type=email]').fill(eposta);
  await p.locator('input[autocomplete=current-password]').fill('DemoSifre2026!');
  await p.getByRole('button', { name: /giriş yap/i }).click();
  await p.waitForURL((u) => !u.pathname.startsWith('/giris'));
  return p;
};
const toast = async (p) => (await p.locator('[role=status], [role=alert]').allTextContents()).filter(Boolean).join(' | ').slice(0, 200);
(async () => {
  const t = await chromium.launch();
  // 1) Randevu akışı
  const og = await giris(t, 'ogrenci2@demo.test');
  await og.goto(B + '/ogrenci/egitmen-bul');
  await og.getByRole('button', { name: 'Randevu Oluştur' }).first().click();
  const m = og.getByRole('dialog');
  await m.getByRole('radiogroup', { name: 'Ders branşı' }).getByRole('radio').first().click();
  await m.getByRole('radiogroup', { name: 'Gün' }).getByRole('radio').nth(1).click();
  await m.getByRole('radiogroup', { name: 'Saat dilimi' }).getByRole('radio').first().click();
  await m.getByRole('button', { name: 'Randevuyu Onayla' }).click();
  await og.waitForTimeout(800);
  const randevuMesaji = await toast(og);
  console.log('Randevu:', randevuMesaji);
  await og.goto(B + '/ogrenci/etut-programim');
  await og.waitForLoadState('networkidle');
  console.log('Öğrenci programında "Onay bekliyor":', await og.getByText('Onay bekliyor').count());

  // Randevu, katalogdaki ilk eğitmene gider; sıralama değişebileceği için eğitmeni mesajdan bul
  const EGITMENLER = { 'Ahmet Y.': 'egitmen@demo.test', 'Selin A.': 'egitmen2@demo.test', 'Can Ö.': 'egitmen3@demo.test', 'Ayşe Nur Ç.': 'egitmen4@demo.test', 'Burak Ş.': 'egitmen5@demo.test' };
  const egitmenAdi = Object.keys(EGITMENLER).find((ad) => randevuMesaji.includes(ad)) || 'Ahmet Y.';
  const eg = await giris(t, EGITMENLER[egitmenAdi]);
  await eg.goto(B + '/egitmen/randevular');
  await eg.waitForLoadState('networkidle');
  const onayla = eg.getByRole('button', { name: 'Onayla' });
  console.log('Eğitmen bekleyen talep sayısı:', await onayla.count());
  if (await onayla.count()) { await onayla.first().click(); await eg.waitForTimeout(700); console.log('Onay:', await toast(eg)); }
  // Müsaitlik ekle (tek dilim)
  await eg.goto(B + '/egitmen/musaitlik');
  await eg.getByRole('button', { name: 'Dilim ekle' }).click();
  const d = eg.getByRole('dialog');
  const yarin = new Date(Date.now() + 3 * 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
  await d.locator('input[type=date]').fill(yarin);
  await d.locator('select').nth(1).selectOption('21:30');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await eg.waitForTimeout(700);
  console.log('Dilim ekle:', await toast(eg));
  // Haftalık
  await eg.getByRole('button', { name: 'Haftalık tekrar' }).click();
  const h = eg.getByRole('dialog');
  await h.getByRole('button', { name: 'Cumartesi' }).click().catch(async () => h.getByText('Cumartesi', { exact: true }).click());
  await h.getByRole('button', { name: '08:00' }).click().catch(async () => h.getByText('08:00', { exact: true }).click());
  await h.getByRole('button', { name: 'Kaydet' }).click();
  await eg.waitForTimeout(700);
  console.log('Haftalık:', await toast(eg));

  // 2) Kitap ilanı → kurum onayı → öğrenci talebi → kurum adres onayı → bağışçı gönderdi
  const bg = await giris(t, 'bagisci@demo.test');
  await bg.goto(B + '/bagisci/ilanlarim');
  await bg.getByRole('button', { name: 'Yeni ilan' }).click();
  const f = bg.getByRole('dialog');
  await f.getByLabel('Kitap adı').fill('Test TYT Matematik Soru Bankası');
  const sec = f.locator('select');
  await sec.nth(0).selectOption('TYT'); await sec.nth(1).selectOption('Matematik'); await sec.nth(2).selectOption('11. Sınıf'); await sec.nth(3).selectOption('cok_iyi'); await sec.nth(4).selectOption('cozumsuz');
  const dosyalar = f.locator('input[type=file]');
  await dosyalar.nth(0).setInputFiles('kapak.png'); await dosyalar.nth(1).setInputFiles(['kapak.png', 'kapak.png']);
  await f.locator('input[type=checkbox]').check();
  await f.getByRole('button', { name: 'İlanı oluştur' }).click();
  await bg.waitForTimeout(1000);
  console.log('İlan:', await toast(bg));

  const ku = await giris(t, 'kurum@demo.test');
  await ku.goto(B + '/kurum/kitap-talepleri');
  await ku.getByRole('button', { name: 'İlan onayları' }).click();
  const kart = ku.locator('li', { hasText: 'Test TYT Matematik Soru Bankası' });
  await kart.getByRole('button', { name: 'İncele' }).click();
  const im = ku.getByRole('dialog');
  await im.getByRole('button', { name: 'Onayla ve yayına al' }).click();
  await ku.waitForTimeout(500);
  console.log('Teyitsiz onay denemesi (hata beklenir):', await toast(ku));
  await im.locator('input[type=checkbox]').check();
  await im.getByRole('button', { name: 'Onayla ve yayına al' }).click();
  await ku.waitForTimeout(800);
  console.log('İlan onayı:', await toast(ku));

  await og.goto(B + '/ogrenci/kitap-paylasimi');
  await og.waitForTimeout(800);
  const kk = og.locator('article, li', { hasText: 'Test TYT Matematik Soru Bankası' }).first();
  console.log('Öğrenci katalogunda yeni kitap görünüyor:', await kk.count() > 0, '(öğrenci sınav türü filtresi uygulanmış olabilir)');
  // filtreyi temizle ve ara
  await og.getByPlaceholder(/ara/i).fill('Test TYT').catch(() => {});
  await og.waitForTimeout(800);
  const istek = og.getByRole('button', { name: 'Kitap İste' }).first();
  if (await istek.count()) {
    await istek.click();
    await og.getByRole('dialog').getByRole('button', { name: 'Talebi Gönder' }).click();
    await og.waitForTimeout(900);
    console.log('Kitap talebi → URL:', og.url());
  }
  await ku.goto(B + '/kurum/kitap-talepleri');
  await ku.waitForTimeout(600);
  const tk = ku.locator('li', { hasText: 'Test TYT Matematik Soru Bankası' });
  if (await tk.count()) {
    await tk.getByRole('button', { name: 'Onayla ve adres belirle' }).click();
    await ku.getByRole('dialog').getByRole('button', { name: 'Kaydet' }).click();
    await ku.waitForTimeout(700);
    console.log('Kurum adres onayı:', await toast(ku));
  } else console.log('Kurum talep listesinde yok');
  await bg.goto(B + '/bagisci/talepler');
  await bg.waitForTimeout(600);
  const gt = bg.getByRole('button', { name: 'Gönderdim olarak işaretle' });
  console.log('Bağışçıda gönderilecek:', await gt.count(), '· teslim noktası görünüyor:', await bg.getByText('Teslim noktası (kurum)').count() > 0);
  if (await gt.count()) { await gt.first().click(); await bg.getByRole('dialog').getByRole('button', { name: 'Evet, gönderdim' }).click(); await bg.waitForTimeout(700); console.log('Bağışçı gönderdi:', await toast(bg)); }

  // 3) Mesaj filtresi (platform içi mesajlaşma)
  await og.goto(B + '/ogrenci/mesajlar');
  await og.locator('aside li button').first().click();
  await og.locator('#mesaj-girdi').fill('instagram hesabım @ediba_123 oradan yaz');
  await og.getByRole('button', { name: 'Gönder' }).click();
  await og.waitForTimeout(600);
  console.log('Mesaj filtresi:', (await og.locator('form').innerText()).split('\n')[0]);
  await og.locator('#mesaj-girdi').fill('Hocam yarınki derse kadar 10 soru çözeceğim');
  await og.getByRole('button', { name: 'Gönder' }).click();
  await og.waitForTimeout(600);
  console.log('Normal mesaj gönderildi:', await og.getByText('10 soru çözeceğim').count() > 0);

  // 4) Kurum: öğrenci kaydı onayı, eğitmen başvuru inceleme (belge açılmadan onay engeli)
  await ku.goto(B + '/kurum/ogrenciler');
  await ku.getByRole('button', { name: 'Onayla' }).first().click();
  await ku.getByRole('dialog').getByRole('button', { name: /etkinleştir/i }).click();
  await ku.waitForTimeout(700);
  console.log('Öğrenci onayı:', await toast(ku));
  await ku.goto(B + '/kurum/egitmen-basvurulari');
  await ku.getByRole('button', { name: 'İncele' }).first().click();
  const bd = ku.getByRole('dialog');
  await bd.locator('select').nth(0).selectOption('dogrulandi'); await bd.locator('select').nth(1).selectOption('dogrulandi');
  await bd.getByRole('button', { name: 'Kararı kaydet' }).click();
  await ku.waitForTimeout(400);
  console.log('Belgeler incelenmeden doğrulama:', (await bd.locator('[role=alert]').allTextContents()).join(' '));

  // 5) Mobil görünüm
  const mob = await giris(t, 'ogrenci@demo.test', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mob.goto(B + '/ogrenci'); await mob.waitForTimeout(800);
  await mob.screenshot({ path: 'ss/mobil-ogrenci.png' });
  const menu = mob.getByRole('button', { name: /menü/i }).first();
  console.log('Mobil hamburger menü butonu:', await menu.count());
  if (await menu.count()) { await menu.click(); await mob.waitForTimeout(300); await mob.screenshot({ path: 'ss/mobil-menu.png' }); }
  const g = await t.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 390, height: 844 }, isMobile: true });
  const gp = await g.newPage(); await gp.goto(B + '/'); await gp.waitForTimeout(800); await gp.screenshot({ path: 'ss/mobil-ana.png', fullPage: true });
  const yatay = await gp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  console.log('Mobil ana sayfada yatay taşma:', yatay);
  await t.close();
})();
