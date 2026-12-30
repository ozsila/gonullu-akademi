import { Server } from 'socket.io';
import { config } from '../config.js';
import { query } from '../db.js';
import { tokendenKullanici, CEREZ_ADI } from '../middleware/kimlik.js';
import { bildirimIoAyarla } from '../lib/bildirim.js';
import { oturumGetir, erisimTuru, oturumBaslat, oturumBitir, bitisZamani } from '../lib/etut.js';
import { tahtaAl, tahtaDegisti } from '../lib/tahta.js';
import { mesajiDenetle, filtreMesaji } from '../lib/mesajFiltresi.js';
import { maskeleAd, basHarfler } from '../lib/gizlilik.js';

const ARACLAR = new Set(['kalem', 'silgi', 'cizgi', 'dikdortgen', 'daire']);
const MAKS_NOKTA = 4000;
const MAKS_CIZIM = 4000;

function cerezOku(baslik, ad) {
  if (!baslik) return null;
  for (const parca of baslik.split(';')) {
    const [k, ...d] = parca.trim().split('=');
    if (k === ad) return decodeURIComponent(d.join('='));
  }
  return null;
}

const gecerliNokta = (n) => Array.isArray(n) && n.length === 2 && n.every((x) => Number.isFinite(x) && x > -200 && x < 1800);
function noktalariTemizle(noktalar) {
  if (!Array.isArray(noktalar)) return null;
  const temiz = noktalar.slice(0, MAKS_NOKTA).map((n) => [Math.round(n?.[0] * 10) / 10, Math.round(n?.[1] * 10) / 10]);
  return temiz.every(gecerliNokta) ? temiz : null;
}
function cizimTemizle(c, sahip) {
  if (!c || typeof c.id !== 'string' || c.id.length > 48 || !ARACLAR.has(c.arac)) return null;
  if (typeof c.renk !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(c.renk)) return null;
  const kalinlik = Number(c.kalinlik);
  if (!Number.isFinite(kalinlik) || kalinlik < 1 || kalinlik > 80) return null;
  const noktalar = noktalariTemizle(c.noktalar);
  if (!noktalar || !noktalar.length) return null;
  return { id: c.id, arac: c.arac, renk: c.renk, kalinlik, noktalar, sahip };
}

export function soketSunucusu(httpSunucu) {
  const io = new Server(httpSunucu, {
    cors: { origin: config.istemciKokeni, credentials: true },
    maxHttpBufferSize: 256 * 1024,
    pingInterval: 10_000,
    pingTimeout: 8_000,
    // connectionStateRecovery kullanılmaz: istemci yeniden bağlandığında 'oturum:katil' ile tahta ve sohbetin
    // tam durumunu zaten alır; kurtarma tamponu yoğun tahta trafiğinde gereksiz bellek tüketir.
  });
  bildirimIoAyarla(io);

  io.use(async (socket, next) => {
    try {
      const token = cerezOku(socket.handshake.headers.cookie, CEREZ_ADI);
      let k = await tokendenKullanici(token);
      // Çerez yoksa (site başka alan adında): /api/kimlik/soket-anahtari ile alınan kısa ömürlü anahtar
      const anahtar = socket.handshake.auth?.anahtar;
      if (!k && typeof anahtar === 'string' && anahtar.length < 2000) k = await tokendenKullanici(anahtar, { amac: 'soket' });
      if (!k) return next(new Error('OTURUM_GECERSIZ'));
      socket.data.kullanici = k;
      next();
    } catch (e) { next(e); }
  });

  async function katilimcilar(oda) {
    const soketler = await io.in(oda).fetchSockets();
    const harita = new Map();
    for (const s of soketler) {
      const k = s.data.kullanici;
      if (!harita.has(k.kullanici_id)) harita.set(k.kullanici_id, { kullanici_id: k.kullanici_id, gorunen_ad: maskeleAd(k.ad_soyad), bas_harfler: basHarfler(k.ad_soyad), rol: s.data.rol, medya: s.data.medya || null });
    }
    return [...harita.values()];
  }
  const katilimcilariYayinla = async (oda) => io.to(oda).emit('oturum:katilimcilar', await katilimcilar(oda));

  io.on('connection', (socket) => {
    const ben = socket.data.kullanici;
    socket.join(`kullanici:${ben.kullanici_id}`);
    let sonSohbet = 0;

    const katilimciMi = () => socket.data.erisim === 'katilimci';
    const oda = () => (socket.data.oturumId ? `oturum:${socket.data.oturumId}` : null);

    socket.on('oturum:katil', async ({ oturum_id } = {}, ack = () => {}) => {
      try {
        const id = Number(oturum_id);
        let o = await oturumGetir(id);
        const erisim = erisimTuru(ben, o);
        if (!erisim) return ack({ hata: 'Bu etüde erişim yetkiniz yok.' });
        if (erisim === 'katilimci') {
          o = await oturumBaslat(o);
        } else if (o.oturum_durumu !== 'devam_ediyor') {
          return ack({ hata: 'Gözlem yalnızca devam eden etütler için yapılabilir.' });
        }
        if (socket.data.oturumId && socket.data.oturumId !== id) socket.leave(oda());
        socket.data.oturumId = id;
        socket.data.erisim = erisim;
        socket.data.rol = erisim === 'gozlemci' ? 'gozlemci' : ben.kullanici_id === o.ogrenci_id ? 'ogrenci' : 'egitmen';
        socket.join(`oturum:${id}`);
        const tahta = await tahtaAl(id);
        const sohbet = await query(`SELECT m.mesaj_id, m.gonderen_id, m.icerik, m.olusturma_tarihi, k.ad_soyad FROM mesajlar m
             JOIN kullanicilar k ON k.kullanici_id=m.gonderen_id WHERE m.oturum_id=$1 ORDER BY m.olusturma_tarihi LIMIT 500`, [id]);
        if (erisim === 'gozlemci') {
          await query(`INSERT INTO denetim_kayitlari (kullanici_id, kurum_id, islem, hedef_turu, hedef_id) VALUES ($1,$2,'etut_gozlem','oturum',$3)`, [ben.kullanici_id, ben.kurum_id, id]);
        }
        ack({
          tamam: true,
          rol: socket.data.rol,
          sunucu_zamani: Date.now(),
          bitis_zamani: bitisZamani(o)?.getTime(),
          baslama_zamani: o.baslama_zamani,
          cizimler: [...tahta.cizimler.values()],
          sohbet: sohbet.rows.map((m) => ({ mesaj_id: m.mesaj_id, gonderen_id: m.gonderen_id, gonderen_ad: maskeleAd(m.ad_soyad), icerik: m.icerik, olusturma_tarihi: m.olusturma_tarihi })),
          ice_sunuculari: config.iceServers,
        });
        socket.to(`oturum:${id}`).emit('rtc:katilimci-geldi', { kullanici_id: ben.kullanici_id, rol: socket.data.rol });
        await katilimcilariYayinla(`oturum:${id}`);
      } catch (e) {
        ack({ hata: e.kod ? e.message : 'Etüde katılırken bir hata oluştu.' });
        if (!e.kod) console.error('[soket] katılım hatası', e);
      }
    });

    // --------------------------------------------------------------- BEYAZ TAHTA
    socket.on('tahta:baslat', async (cizim) => {
      if (!katilimciMi()) return;
      const t = await tahtaAl(socket.data.oturumId);
      if (t.cizimler.size >= MAKS_CIZIM) return socket.emit('tahta:uyari', 'Tahta kapasitesi doldu. Lütfen tahtayı temizleyin.');
      const temiz = cizimTemizle(cizim, ben.kullanici_id);
      if (!temiz) return;
      t.cizimler.set(temiz.id, temiz);
      socket.to(oda()).emit('tahta:baslat', temiz);
      tahtaDegisti(socket.data.oturumId);
    });
    socket.on('tahta:ekle', async ({ id, noktalar } = {}) => {
      if (!katilimciMi()) return;
      const t = await tahtaAl(socket.data.oturumId);
      const c = t.cizimler.get(id);
      const yeni = noktalariTemizle(noktalar);
      if (!c || c.sahip !== ben.kullanici_id || !yeni || c.noktalar.length + yeni.length > MAKS_NOKTA) return;
      c.noktalar.push(...yeni);
      socket.to(oda()).emit('tahta:ekle', { id, noktalar: yeni });
      tahtaDegisti(socket.data.oturumId);
    });
    socket.on('tahta:degistir', async (cizim) => {
      if (!katilimciMi()) return;
      const t = await tahtaAl(socket.data.oturumId);
      const temiz = cizimTemizle(cizim, ben.kullanici_id);
      const mevcut = temiz && t.cizimler.get(temiz.id);
      if (!temiz || (mevcut && mevcut.sahip !== ben.kullanici_id)) return;
      t.cizimler.set(temiz.id, temiz);
      socket.to(oda()).emit('tahta:degistir', temiz);
      tahtaDegisti(socket.data.oturumId);
    });
    socket.on('tahta:geri-al', async ({ id } = {}) => {
      if (!katilimciMi()) return;
      const t = await tahtaAl(socket.data.oturumId);
      const c = t.cizimler.get(id);
      if (!c || c.sahip !== ben.kullanici_id) return;
      t.cizimler.delete(id);
      io.to(oda()).emit('tahta:sil', { id });
      tahtaDegisti(socket.data.oturumId);
    });
    socket.on('tahta:temizle', async () => {
      if (!katilimciMi()) return;
      const t = await tahtaAl(socket.data.oturumId);
      t.cizimler.clear();
      io.to(oda()).emit('tahta:temizlendi', { temizleyen: maskeleAd(ben.ad_soyad) });
      tahtaDegisti(socket.data.oturumId);
    });
    socket.on('gecikme:olc', (t0, ack) => typeof ack === 'function' && ack(t0));

    // --------------------------------------------------------------- SOHBET
    socket.on('sohbet:gonder', async ({ icerik } = {}, ack = () => {}) => {
      try {
        if (!katilimciMi()) return ack({ hata: 'Gözlemciler sohbete yazamaz.' });
        const metin = String(icerik || '').trim();
        if (!metin) return ack({ hata: 'Boş mesaj gönderilemez.' });
        if (metin.length > 1000) return ack({ hata: 'Mesaj en fazla 1000 karakter olabilir.' });
        if (Date.now() - sonSohbet < 400) return ack({ hata: 'Çok hızlı mesaj gönderiyorsunuz.' });
        sonSohbet = Date.now();
        const o = await oturumGetir(socket.data.oturumId);
        if (o.oturum_durumu !== 'devam_ediyor') return ack({ hata: 'Etüt sona erdi.' });
        const d = mesajiDenetle(metin);
        if (!d.uygun) {
          await query(`INSERT INTO denetim_kayitlari (kullanici_id, kurum_id, islem, hedef_turu, hedef_id, detay) VALUES ($1,$2,'mesaj_engellendi','oturum',$3,$4)`,
            [ben.kullanici_id, o.ogrenci_kurum_id, o.oturum_id, JSON.stringify({ nedenler: d.nedenler, icerik: metin, kanal: 'canli_etut' })]);
          return ack({ hata: filtreMesaji(d.nedenler), filtre: true });
        }
        const { rows } = await query('INSERT INTO mesajlar (gonderen_id, oturum_id, icerik) VALUES ($1,$2,$3) RETURNING mesaj_id, olusturma_tarihi', [ben.kullanici_id, o.oturum_id, metin]);
        const mesaj = { mesaj_id: rows[0].mesaj_id, gonderen_id: ben.kullanici_id, gonderen_ad: maskeleAd(ben.ad_soyad), icerik: metin, olusturma_tarihi: rows[0].olusturma_tarihi };
        io.to(oda()).emit('sohbet:mesaj', mesaj);
        ack({ tamam: true, mesaj });
      } catch (e) {
        console.error('[soket] sohbet', e);
        ack({ hata: 'Mesaj gönderilemedi.' });
      }
    });

    // --------------------------------------------------------------- WebRTC SİNYALLEŞME (yalnızca katılımcılar arasında)
    socket.on('rtc:sinyal', async (veri) => {
      if (!katilimciMi() || !veri || JSON.stringify(veri).length > 100_000) return;
      const soketler = await io.in(oda()).fetchSockets();
      for (const s of soketler) {
        if (s.id !== socket.id && s.data.erisim === 'katilimci' && s.data.kullanici.kullanici_id !== ben.kullanici_id) {
          s.emit('rtc:sinyal', { gonderen: ben.kullanici_id, veri });
        }
      }
    });
    socket.on('medya:durum', async (durum = {}) => {
      if (!oda()) return;
      socket.data.medya = {
        kamera: Boolean(durum.kamera),
        mikrofon: Boolean(durum.mikrofon),
        dusuk_bant: Boolean(durum.dusuk_bant),
        ekran_paylasimi: Boolean(durum.ekran_paylasimi),
      };
      await katilimcilariYayinla(oda());
    });

    socket.on('oturum:bitir', async (_v, ack = () => {}) => {
      try {
        if (!katilimciMi()) return ack({ hata: 'Yetkiniz yok.' });
        const sonuc = await oturumBitir(socket.data.oturumId, 'katilimci_bitirdi', ben.kullanici_id);
        ack(sonuc ? { tamam: true } : { hata: 'Etüt zaten sona ermiş.' });
      } catch (e) { console.error(e); ack({ hata: 'Etüt sonlandırılamadı.' }); }
    });

    socket.on('oturum:ayril', async () => {
      const o = oda();
      if (!o) return;
      socket.leave(o);
      socket.to(o).emit('rtc:katilimci-ayrildi', { kullanici_id: ben.kullanici_id });
      socket.data.oturumId = null;
      socket.data.erisim = null;
      await katilimcilariYayinla(o);
    });

    socket.on('disconnecting', () => {
      for (const o of socket.rooms) {
        if (o.startsWith('oturum:')) {
          socket.to(o).emit('rtc:katilimci-ayrildi', { kullanici_id: ben.kullanici_id });
          setTimeout(() => katilimcilariYayinla(o).catch(() => {}), 50);
        }
      }
    });
  });

  return io;
}
