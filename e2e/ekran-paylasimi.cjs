// Canlı etüt odasında ekran paylaşımı: iki ayrı tarayıcı bağlamıyla uçtan uca test.
// Kullanım: önce `npm run seed -- --canli` (server klasöründe) ile bir canlı etüt oluşturun,
// ardından: node ekran-paylasimi.cjs <etut-id>
const { chromium } = require('playwright');
const B = process.env.E2E_BASE || 'http://localhost:5173';
const ID = process.argv[2];
if (!ID) { console.error('Kullanım: node ekran-paylasimi.cjs <etut-id>'); process.exit(1); }

const giris = async (bag, eposta) => {
  const p = await bag.newPage();
  await p.goto(B + '/giris');
  await p.locator('input[type=email]').fill(eposta);
  await p.locator('input[autocomplete=current-password]').fill('DemoSifre2026!');
  await p.getByRole('button', { name: /giriş yap/i }).click();
  await p.waitForURL((u) => !u.pathname.startsWith('/giris'));
  return p;
};

// Sayfadaki RTCPeerConnection örneklerini window.__pcs içinde toplar (gönderilen bayt ölçümü için)
const pcIzle = () => {
  const Asil = window.RTCPeerConnection;
  window.__pcs = [];
  function Izlenen(...a) { const p = new Asil(...a); window.__pcs.push(p); return p; }
  Izlenen.prototype = Asil.prototype;
  Object.setPrototypeOf(Izlenen, Asil);
  window.RTCPeerConnection = Izlenen;
};
const gonderilenVideoBayt = (p) => p.evaluate(async () => {
  let toplam = 0;
  for (const pc of window.__pcs || []) {
    if (pc.connectionState === 'closed') continue;
    (await pc.getStats()).forEach((r) => { if (r.type === 'outbound-rtp' && r.kind === 'video') toplam += r.bytesSent || 0; });
  }
  return toplam;
});

(async () => {
  const tarayici = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen'] });
  const yeni = async () => {
    const b = await tarayici.newContext({ ignoreHTTPSErrors: !!process.env.E2E_GUVENSIZ_SERTIFIKA, viewport: { width: 1366, height: 820 }, permissions: ['camera', 'microphone'] });
    await b.addInitScript(pcIzle);
    return b;
  };
  const sorunlar = [];
  let basarisiz = 0;
  const kontrol = (ad, kosul, ek = '') => { console.log(`${kosul ? 'GEÇTİ ' : 'KALDI '} ${ad}${ek ? ' – ' + ek : ''}`); if (!kosul) basarisiz++; };
  const izle = (p, ad) => p.on('pageerror', (e) => sorunlar.push(`${ad}: ${e.message}`));

  const og = await giris(await yeni(), 'ogrenci@demo.test'); izle(og, 'öğrenci');
  const eg = await giris(await yeni(), 'egitmen@demo.test'); izle(eg, 'eğitmen');
  await og.goto(`${B}/etut/${ID}`); await eg.goto(`${B}/etut/${ID}`);
  await og.getByRole('button', { name: 'Odaya katıl' }).click(); await og.waitForSelector('canvas');
  await eg.getByRole('button', { name: 'Odaya katıl' }).click(); await eg.waitForSelector('canvas');
  await og.getByText('Görüntülü bağlantı kuruldu').waitFor({ timeout: 20000 });

  // 1) Eğitmen ekranını paylaşır
  await eg.getByRole('button', { name: 'Ekranı paylaş' }).click();
  await eg.getByRole('button', { name: 'Paylaşımı durdur' }).waitFor({ timeout: 10000 }).catch(() => {});
  kontrol('Eğitmende "Paylaşımı durdur" düğmesi', await eg.getByRole('button', { name: 'Paylaşımı durdur' }).count() === 1);

  // 2) Öğrenci paylaşılan ekranı görür
  const serit = og.getByText(/ekranını paylaşıyor/);
  await serit.waitFor({ timeout: 10000 }).catch(() => {});
  kontrol('Öğrencide "ekranını paylaşıyor" şeridi', await serit.count() > 0);
  await og.waitForTimeout(1500);
  const genislik = await og.evaluate(() => document.querySelector('video[aria-label$="paylaşılan ekranı"]')?.videoWidth || 0);
  kontrol('Öğrencide paylaşılan ekran görüntüsü geliyor', genislik > 0, `genişlik ${genislik}px`);

  // 3) Öğrenci düşük bant moduna geçer: eğitmen paylaşılan ekranı göndermeyi durdurmalı.
  //    Önce normal paylaşım hızını ölç, sonra düşük bantta ölç ve karşılaştır.
  await eg.waitForTimeout(1500);
  const n0 = await gonderilenVideoBayt(eg);
  await eg.waitForTimeout(3000);
  const normal = (await gonderilenVideoBayt(eg)) - n0;
  await og.getByRole('button', { name: 'Düşük bant' }).click();
  await eg.waitForTimeout(2000);
  const once = await gonderilenVideoBayt(eg);
  await eg.waitForTimeout(3000);
  const sonra = await gonderilenVideoBayt(eg);
  const artis = sonra - once;
  // Kapatılan iz yalnızca seyrek siyah kare gönderir. Ölçüt: normal paylaşımın en fazla %30'u.
  // (Düzeltme öncesi düşük bantta da normal hızda gönderiliyordu.)
  kontrol('Karşı taraf düşük banttayken ekran görüntüsü gönderilmiyor', artis <= normal * 0.3, `3 sn'de ${artis} bayt (normal paylaşım ${normal} bayt)`);
  await og.getByRole('button', { name: 'Düşük bant açık' }).click();

  // 4) Eğitmen paylaşımı durdurur: öğrencide şerit kaybolur
  await eg.getByRole('button', { name: 'Paylaşımı durdur' }).click();
  await og.waitForTimeout(2000);
  kontrol('Paylaşım bitince öğrencide şerit kayboluyor', await og.getByText(/ekranını paylaşıyor/).count() === 0);
  kontrol('Eğitmende "Ekranı paylaş" düğmesi geri geldi', await eg.getByRole('button', { name: 'Ekranı paylaş' }).count() === 1);

  kontrol('Sayfa hatası yok', sorunlar.length === 0, sorunlar.join(' | '));
  await tarayici.close();
  console.log(basarisiz ? `\n${basarisiz} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER GEÇTİ');
  process.exit(basarisiz ? 1 : 0);
})();
