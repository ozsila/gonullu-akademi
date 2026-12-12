const { chromium } = require('playwright');
const B = process.env.E2E_BASE || 'http://localhost:5173';
const ID = process.argv[2];
const giris = async (bag, eposta) => {
  const p = await bag.newPage();
  await p.goto(B + '/giris');
  await p.locator('input[type=email]').fill(eposta);
  await p.locator('input[autocomplete=current-password]').fill('DemoSifre2026!');
  await p.getByRole('button', { name: /giriş yap/i }).click();
  await p.waitForURL((u) => !u.pathname.startsWith('/giris'));
  return p;
};
(async () => {
  const tarayici = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const yeni = () => tarayici.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 1366, height: 820 }, permissions: ['camera', 'microphone'] });
  const sorun = [];
  const izle = (p, ad) => { p.on('pageerror', (e) => sorun.push(`${ad} pageerror ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error') sorun.push(`${ad} console ${m.text().slice(0, 200)}`); }); };
  const og = await giris(await yeni(), 'ogrenci@demo.test'); izle(og, 'ogr');
  const eg = await giris(await yeni(), 'egitmen@demo.test'); izle(eg, 'egt');
  await og.goto(`${B}/etut/${ID}`); await eg.goto(`${B}/etut/${ID}`);
  await og.getByRole('button', { name: 'Odaya katıl' }).click();
  await og.waitForSelector('canvas');
  await eg.getByRole('button', { name: 'Odaya katıl' }).click();
  await eg.waitForSelector('canvas');
  // WebRTC bağlantısı
  const t0 = Date.now();
  await og.getByText('Görüntülü bağlantı kuruldu').waitFor({ timeout: 20000 }).then(() => console.log('WebRTC öğrenci: bağlandı', Date.now() - t0, 'ms')).catch(() => console.log('WebRTC öğrenci: BAĞLANAMADI'));
  await eg.getByText('Görüntülü bağlantı kuruldu').waitFor({ timeout: 10000 }).then(() => console.log('WebRTC eğitmen: bağlandı')).catch(() => console.log('WebRTC eğitmen: BAĞLANAMADI'));
  await og.waitForTimeout(1500);
  const uzakVideo = await og.evaluate(() => { const v = document.querySelectorAll('video')[0]; return v && v.srcObject ? { izler: v.srcObject.getTracks().map((t) => t.kind + ':' + t.readyState), genislik: v.videoWidth } : null; });
  console.log('Öğrencide uzak video:', JSON.stringify(uzakVideo));
  // Tahta: eğitmen çizer, öğrencide görünür mü?
  const c = await eg.locator('canvas').boundingBox();
  await eg.mouse.move(c.x + 100, c.y + 100); await eg.mouse.down();
  for (let i = 0; i < 20; i++) await eg.mouse.move(c.x + 100 + i * 15, c.y + 100 + Math.sin(i / 3) * 40);
  await eg.mouse.up();
  await eg.getByRole('button', { name: 'Dikdörtgen' }).click();
  await eg.mouse.move(c.x + 400, c.y + 200); await eg.mouse.down(); await eg.mouse.move(c.x + 600, c.y + 320, { steps: 5 }); await eg.mouse.up();
  await og.waitForTimeout(600);
  const piksel = async (p) => p.evaluate(() => { const cv = document.querySelector('canvas'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
  console.log('Tahta boyalı piksel — eğitmen:', await piksel(eg), 'öğrenci:', await piksel(og));
  // Geri al
  await eg.getByRole('button', { name: 'Son çizimimi geri al' }).click();
  await og.waitForTimeout(400);
  console.log('Geri al sonrası öğrenci piksel:', await piksel(og));
  // Sohbet + filtre
  await og.locator('#sohbet-girdi').fill('Hocam 3. soruyu anlamadım');
  await og.locator('#sohbet-girdi').press('Enter');
  await eg.getByText('Hocam 3. soruyu anlamadım').waitFor({ timeout: 5000 }).then(() => console.log('Sohbet: eğitmene ulaştı')).catch(() => console.log('Sohbet: ULAŞMADI'));
  await og.waitForTimeout(500); // sohbet hız sınırı (400 ms) dolsun
  await og.locator('#sohbet-girdi').fill('numaram 0532 123 45 67 beni ara');
  await og.locator('#sohbet-girdi').press('Enter');
  await og.waitForTimeout(700);
  console.log('Filtre uyarısı:', (await og.locator('form [role=alert]').allTextContents()).join(' | '));
  // Gözlemci
  const ku = await giris(await yeni(), 'kurum@demo.test'); izle(ku, 'kurum');
  await ku.goto(`${B}/etut/${ID}`);
  await ku.waitForSelector('canvas');
  await og.getByText('Kurum gözlemcisi odada').waitFor({ timeout: 5000 }).then(() => console.log('Gözlemci rozeti katılımcıda görünüyor')).catch(() => console.log('Gözlemci rozeti GÖRÜNMÜYOR'));
  console.log('Gözlemci tahta piksel:', await piksel(ku), '· gözlemcide video öğesi:', await ku.locator('video').count());
  await og.screenshot({ path: 'ss/canli-ogrenci.png' });
  await eg.screenshot({ path: 'ss/canli-egitmen.png' });
  await ku.screenshot({ path: 'ss/canli-gozlemci.png' });
  // Düşük bant
  await og.getByRole('button', { name: 'Düşük bant' }).click();
  await eg.waitForTimeout(800);
  const egVideoAcik = await eg.evaluate(() => { const v = document.querySelectorAll('video'); return [...v].map((x) => x.className.includes('invisible') ? 'gizli' : 'görünür'); });
  console.log('Öğrenci düşük bant → eğitmen video kutuları (uzak, yerel):', egVideoAcik.join(', '));
  // Bitir
  await eg.getByRole('button', { name: 'Etüdü bitir' }).click();
  await eg.getByRole('dialog').getByRole('button', { name: 'Etüdü bitir' }).click();
  await og.getByText('Etüt tamamlandı').waitFor({ timeout: 8000 }).then(() => console.log('Bitiş ekranı öğrencide göründü')).catch(() => console.log('Bitiş ekranı GÖRÜNMEDİ'));
  await og.getByRole('button', { name: 'Etüdü değerlendir' }).click();
  const yildizlar = og.getByRole('dialog').getByRole('radio');
  console.log('Yıldız seçici sayısı:', await yildizlar.count());
  await yildizlar.nth(4).check({ force: true }); await yildizlar.nth(8).check({ force: true });
  await og.getByRole('dialog').locator('textarea').fill('Çok verimli bir etüttü, teşekkürler.');
  await og.getByRole('button', { name: 'Değerlendirmeyi gönder' }).click();
  await og.getByText('Değerlendirmeniz alındı').waitFor({ timeout: 5000 }).then(() => console.log('Değerlendirme kaydedildi')).catch(async () => console.log('Değerlendirme HATA', await og.locator('[role=alert]').allTextContents()));
  await og.screenshot({ path: 'ss/canli-bitti.png' });
  console.log('\nSORUNLAR:', sorun.length); sorun.forEach((s) => console.log(' ', s));
  await tarayici.close();
})();
