// Hızlı randevu: öğrenci talep açar → doğrulanmış eğitmen kabul eder → etüt iki tarafta da görünür.
// Kullanım (tohum verisiyle): node hizli-randevu.cjs
const { chromium } = require('playwright');
const B = process.env.E2E_BASE || 'http://localhost:5173';

const giris = async (tarayici, eposta) => {
  const bag = await tarayici.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 1366, height: 900 } });
  const p = await bag.newPage();
  await p.goto(B + '/giris');
  await p.locator('input[type=email]').fill(eposta);
  await p.locator('input[autocomplete=current-password]').fill('DemoSifre2026!');
  await p.getByRole('button', { name: /giriş yap/i }).click();
  await p.waitForURL((u) => !u.pathname.startsWith('/giris'));
  return p;
};
const toast = async (p) => { await p.waitForTimeout(900); return (await p.locator('[role=status], [role=alert]').allInnerTexts()).join(' | ').replace(/\s+/g, ' ').trim(); };

(async () => {
  const tarayici = await chromium.launch();
  let basarisiz = 0;
  const kontrol = (ad, kosul, ek = '') => { console.log(`${kosul ? 'GEÇTİ ' : 'KALDI '} ${ad}${ek ? ' – ' + ek : ''}`); if (!kosul) basarisiz++; };

  // Tarih: 6 gün sonrası (tohum verisindeki etütlerle çakışmasın), Türkiye saatiyle
  const gun = new Date(Date.now() + 6 * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

  // 1) Öğrenci (LGS) Matematik için talep açar
  const og = await giris(tarayici, 'ogrenci@demo.test');
  await og.goto(B + '/ogrenci/etut-programim');
  await og.getByRole('button', { name: 'Hızlı Randevu', exact: true }).click();
  const m = og.getByRole('dialog');
  await m.getByLabel('Ders branşı').selectOption('Matematik');
  await m.getByLabel('Tarih').fill(gun);
  await m.getByRole('button', { name: '07:00', exact: true }).click();
  await m.getByRole('button', { name: 'Talep Oluştur' }).click();
  const t1 = await toast(og);
  kontrol('Öğrenci talebi oluşturuldu', !/hata|olmadı|zaten/i.test(t1) && (await og.getByRole('dialog').count()) === 0, t1);

  await og.getByRole('tab', { name: /Hızlı taleplerim/ }).click().catch(() => og.getByRole('button', { name: /Hızlı taleplerim/ }).click());
  kontrol('Öğrenci listesinde "Eğitmen bekleniyor"', (await og.getByText('Eğitmen bekleniyor').count()) > 0);

  // 2) Doğrulanmış Matematik eğitmeni açık talebi görür ve kabul eder
  const eg = await giris(tarayici, 'egitmen@demo.test');
  await eg.goto(B + '/egitmen/randevular');
  await eg.getByRole('tab', { name: /Açık hızlı talepler/ }).click().catch(() => eg.getByRole('button', { name: /Açık hızlı talepler/ }).click());
  const kabul = eg.getByRole('button', { name: 'Kabul Et ve Odayı Oluştur' });
  kontrol('Eğitmen açık talebi görüyor', (await kabul.count()) > 0);
  if (await kabul.count()) { await kabul.first().click(); }
  const t2 = await toast(eg);
  kontrol('Eğitmen kabulü başarılı', /kabul|oluştur/i.test(t2), t2);

  // 3) Branşı uymayan eğitmen (Edebiyat/Türkçe) aynı talebi görmez
  const eg2 = await giris(tarayici, 'egitmen2@demo.test');
  await eg2.goto(B + '/egitmen/randevular');
  await eg2.getByRole('tab', { name: /Açık hızlı talepler/ }).click().catch(() => eg2.getByRole('button', { name: /Açık hızlı talepler/ }).click());
  await eg2.waitForTimeout(600);
  kontrol('Branşı uymayan eğitmen talebi görmüyor', (await eg2.getByText('Matematik').count()) === 0);

  // 4) Öğrenci tarafında talep kabul edildi
  await og.reload();
  await og.getByRole('tab', { name: /Hızlı taleplerim/ }).click().catch(() => og.getByRole('button', { name: /Hızlı taleplerim/ }).click());
  await og.waitForTimeout(600);
  kontrol('Öğrencide talep "kabul edildi" görünüyor', (await og.getByText(/kabul edildi/i).count()) > 0);

  await tarayici.close();
  console.log(basarisiz ? `\n${basarisiz} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER GEÇTİ');
  process.exit(basarisiz ? 1 : 0);
})();
