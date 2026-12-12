import { config } from '../config.js';
import { query } from '../db.js';
import { bildir, ioAl } from './bildirim.js';
import { tahtaKapat } from './tahta.js';
import { maskeleAd } from './gizlilik.js';

const SURE_MS = config.etut.sureDakika * 60_000;
const zamanlayicilar = new Map();

export async function oturumGetir(oturumId) {
  const { rows } = await query(`
    SELECT o.*, t.baslangic_zamani AS planlanan_baslangic, t.brans_adi,
           og.ad_soyad AS ogrenci_ad, og.kurum_id AS ogrenci_kurum_id, eg.ad_soyad AS egitmen_ad,
           op.sinav_turu, op.sinif
      FROM etut_oturumlari o
      JOIN musaitlik_takvimi t ON t.takvim_id = o.takvim_id
      JOIN kullanicilar og ON og.kullanici_id = o.ogrenci_id
      JOIN kullanicilar eg ON eg.kullanici_id = o.egitmen_id
      LEFT JOIN ogrenci_profilleri op ON op.kullanici_id = o.ogrenci_id
     WHERE o.oturum_id = $1`, [oturumId]);
  return rows[0] || null;
}

/** 'katilimci' | 'gozlemci' (öğrencinin bağlı olduğu kurumun yöneticisi) | null */
export function erisimTuru(kullanici, oturum) {
  if (!oturum || !kullanici) return null;
  if (kullanici.kullanici_id === oturum.ogrenci_id || kullanici.kullanici_id === oturum.egitmen_id) return 'katilimci';
  if (kullanici.rol_tipi === 'kurum_yoneticisi' && kullanici.kurum_id === oturum.ogrenci_kurum_id) return 'gozlemci';
  return null;
}

export function katilimPenceresi(planlanan, simdi = Date.now()) {
  const bas = new Date(planlanan).getTime();
  return simdi >= bas - config.etut.katilimOncesiDakika * 60_000 && simdi <= bas + config.etut.gecKatilimDakika * 60_000;
}

export function bitisZamani(oturum) {
  return oturum.baslama_zamani ? new Date(new Date(oturum.baslama_zamani).getTime() + SURE_MS) : null;
}

/** "Derse Katıl" ile ilk katılımcı girdiğinde 60:00 geri sayım başlar. */
export async function oturumBaslat(oturum) {
  if (oturum.oturum_durumu === 'devam_ediyor') return oturum;
  if (oturum.oturum_durumu !== 'onaylandi') {
    const m = { beklemede: 'Bu randevu henüz eğitmen tarafından onaylanmadı.', tamamlandi: 'Bu etüt tamamlandı.', iptal: 'Bu etüt iptal edildi.' };
    throw Object.assign(new Error(m[oturum.oturum_durumu] || 'Oturum başlatılamaz.'), { kod: 'DURUM' });
  }
  if (!katilimPenceresi(oturum.planlanan_baslangic)) {
    throw Object.assign(new Error(`Derse planlanan saatten en erken ${config.etut.katilimOncesiDakika} dakika önce, en geç ${config.etut.gecKatilimDakika} dakika sonra katılabilirsiniz.`), { kod: 'ZAMAN' });
  }
  const { rows } = await query(
    `UPDATE etut_oturumlari SET oturum_durumu='devam_ediyor', baslama_zamani=now()
      WHERE oturum_id=$1 AND oturum_durumu='onaylandi' RETURNING baslama_zamani`, [oturum.oturum_id]);
  const guncel = await oturumGetir(oturum.oturum_id);
  if (rows[0]) bitisZamanlayicisiKur(guncel);
  return guncel;
}

export function bitisZamanlayicisiKur(oturum) {
  if (zamanlayicilar.has(oturum.oturum_id)) return;
  const kalan = bitisZamani(oturum).getTime() - Date.now();
  const z = setTimeout(() => oturumBitir(oturum.oturum_id, 'sure_doldu').catch((e) => console.error('[etut] bitirme hatası', e)), Math.max(0, kalan));
  z.unref?.();
  zamanlayicilar.set(oturum.oturum_id, z);
}

/** Oturumu tamamlar: tahta kaydı, durum, bildirimler ve değerlendirme çağrısı */
export async function oturumBitir(oturumId, neden = 'sure_doldu', bitirenId = null) {
  const z = zamanlayicilar.get(oturumId);
  if (z) clearTimeout(z);
  zamanlayicilar.delete(oturumId);
  const tahtaYolu = await tahtaKapat(oturumId).catch(() => null);
  const { rows } = await query(
    `UPDATE etut_oturumlari
        SET oturum_durumu='tamamlandi',
            bitis_zamani = LEAST(now(), baslama_zamani + interval '${config.etut.sureDakika} minutes'),
            tahta_kayit_url = COALESCE($2, tahta_kayit_url)
      WHERE oturum_id=$1 AND oturum_durumu='devam_ediyor' RETURNING *`, [oturumId, tahtaYolu]);
  if (!rows[0]) return null;
  const o = await oturumGetir(oturumId);
  const sureDk = Math.round((new Date(o.bitis_zamani) - new Date(o.baslama_zamani)) / 60_000);
  const io = ioAl();
  if (io) io.to(`oturum:${oturumId}`).emit('oturum:bitti', { neden, bitiren_id: bitirenId, sure_dakika: sureDk });
  const metin = neden === 'sure_doldu' ? '60 dakikalık etüt süresi doldu.' : 'Etüt katılımcı tarafından sonlandırıldı.';
  await bildir(o.ogrenci_id, { tur: 'etut_tamamlandi', baslik: `${o.brans_adi} etüdü tamamlandı`, icerik: `${metin} ${maskeleAd(o.egitmen_ad)} ile yaptığınız etüdü değerlendirmeyi unutmayın.`, baglanti: '/ogrenci/etut-programim' });
  await bildir(o.egitmen_id, { tur: 'etut_tamamlandi', baslik: `${o.brans_adi} etüdü tamamlandı`, icerik: `${metin} ${maskeleAd(o.ogrenci_ad)} ile yaptığınız etüdü değerlendirebilirsiniz.`, baglanti: '/egitmen/randevular' });
  await query(
    `INSERT INTO denetim_kayitlari (kullanici_id, kurum_id, islem, hedef_turu, hedef_id, detay) VALUES ($1,$2,'etut_tamamlandi','oturum',$3,$4)`,
    [bitirenId, o.ogrenci_kurum_id, oturumId, JSON.stringify({ neden, sure_dakika: sureDk })]);
  return o;
}

/** Sunucu yeniden başladığında devam eden oturumların zamanlayıcılarını geri yükler. */
export async function zamanlayicilariGeriYukle() {
  const { rows } = await query(`SELECT oturum_id FROM etut_oturumlari WHERE oturum_durumu='devam_ediyor'`);
  for (const r of rows) {
    const o = await oturumGetir(r.oturum_id);
    bitisZamanlayicisiKur(o);
  }
}
