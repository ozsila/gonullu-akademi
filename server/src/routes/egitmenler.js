import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { sar, hata } from '../lib/hatalar.js';
import { dogrula, v } from '../middleware/dogrulama.js';
import { kimlikDogrula, rolGerekli } from '../middleware/kimlik.js';
import { maskeleAd, basHarfler } from '../lib/gizlilik.js';

const router = Router();
router.use(kimlikDogrula, rolGerekli('ogrenci'));

const GUNLER = ['', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const saatBicim = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false });
const gunNo = (tarih) => {
  const ad = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Istanbul', weekday: 'short' }).format(tarih);
  return { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[ad];
};

/** Doğrulanmış (belge + adli sicil) ve aktif eğitmen koşulu */
const DOGRULANMIS = `k.rol_tipi='egitmen' AND k.hesap_durumu='aktif' AND p.belge_dogrulama='dogrulandi' AND p.adli_sicil_durumu='dogrulandi'`;

function egitmenKarti(r) {
  const slotlar = (r.slotlar || []).map((s) => ({ ...s, baslangic: new Date(s.baslangic) }));
  const gunler = [...new Set(slotlar.map((s) => gunNo(s.baslangic)))].sort().map((g) => GUNLER[g]);
  const saatler = [...new Set(slotlar.map((s) => saatBicim.format(s.baslangic)))].sort();
  return {
    egitmen_id: r.kullanici_id,
    gorunen_ad: maskeleAd(r.ad_soyad),
    bas_harfler: basHarfler(r.ad_soyad),
    uzmanlik_alani: r.uzmanlik_alani,
    universite_kurum: r.universite_kurum,
    tanitim: r.tanitim,
    branslar: r.branslar || [],
    seviyeler: r.seviyeler || [],
    musait_gunler: gunler,
    musait_saatler: saatler,
    bos_dilim_sayisi: slotlar.length,
    ilk_musait: slotlar[0]?.baslangic ?? null,
    ortalama_puan: r.puan,
    degerlendirme_sayisi: r.puan_sayisi,
    tamamlanan_etut: r.tamamlanan,
    etut_suresi_dakika: 60,
  };
}

// --------------------------------------------------------------- EĞİTMEN BUL (filtreli)
router.get('/', sar(async (req, res) => {
  const f = dogrula(z.object({
    brans: v.brans.optional().or(z.literal('')).transform((x) => x || null),
    sinav_turu: v.sinavTuru.optional().or(z.literal('')).transform((x) => x || null),
    gun: z.coerce.number().int().min(1).max(7).optional().or(z.literal('')).transform((x) => x || null),
    saat_bas: z.coerce.number().int().min(0).max(23).optional().or(z.literal('')).transform((x) => (x === '' || x === undefined ? null : x)),
    saat_bit: z.coerce.number().int().min(1).max(24).optional().or(z.literal('')).transform((x) => (x === '' || x === undefined ? null : x)),
    musait: z.enum(['true', 'false', '']).optional().transform((x) => x === 'true'),
  }), req.query);
  const zamanFiltresi = f.gun !== null || f.saat_bas !== null || f.saat_bit !== null;
  const { rows } = await query(`
    WITH uygun AS (
      SELECT t.takvim_id, t.egitmen_id, t.brans_adi, t.baslangic_zamani
        FROM musaitlik_takvimi t
       WHERE t.rezerve_durumu = false
         AND t.baslangic_zamani > now() + interval '15 minutes'
         AND t.baslangic_zamani < now() + interval '28 days'
         AND ($1::text IS NULL OR t.brans_adi = $1)
         AND ($3::int IS NULL OR extract(isodow FROM t.baslangic_zamani AT TIME ZONE 'Europe/Istanbul') = $3)
         AND ($4::int IS NULL OR extract(hour FROM t.baslangic_zamani AT TIME ZONE 'Europe/Istanbul') >= $4)
         AND ($5::int IS NULL OR extract(hour FROM t.baslangic_zamani AT TIME ZONE 'Europe/Istanbul') + 1 <= $5)
    )
    SELECT k.kullanici_id, k.ad_soyad, p.uzmanlik_alani, p.universite_kurum, p.tanitim,
      (SELECT array_agg(brans_adi ORDER BY brans_adi) FROM egitmen_branslari b WHERE b.egitmen_id=k.kullanici_id) AS branslar,
      (SELECT array_agg(sinav_turu ORDER BY sinav_turu) FROM egitmen_seviyeleri s WHERE s.egitmen_id=k.kullanici_id) AS seviyeler,
      (SELECT json_agg(json_build_object('takvim_id',u.takvim_id,'baslangic',u.baslangic_zamani,'brans',u.brans_adi) ORDER BY u.baslangic_zamani)
         FROM uygun u WHERE u.egitmen_id=k.kullanici_id) AS slotlar,
      (SELECT round(avg(d.puan)::numeric,1) FROM degerlendirmeler d JOIN etut_oturumlari o USING (oturum_id)
        WHERE o.egitmen_id=k.kullanici_id AND d.degerlendiren_id=o.ogrenci_id) AS puan,
      (SELECT count(*) FROM degerlendirmeler d JOIN etut_oturumlari o USING (oturum_id)
        WHERE o.egitmen_id=k.kullanici_id AND d.degerlendiren_id=o.ogrenci_id) AS puan_sayisi,
      (SELECT count(*) FROM etut_oturumlari o WHERE o.egitmen_id=k.kullanici_id AND o.oturum_durumu='tamamlandi') AS tamamlanan
    FROM kullanicilar k JOIN egitmen_profilleri p ON p.kullanici_id = k.kullanici_id
    WHERE ${DOGRULANMIS}
      AND ($1::text IS NULL OR EXISTS (SELECT 1 FROM egitmen_branslari b WHERE b.egitmen_id=k.kullanici_id AND b.brans_adi=$1))
      AND ($2::text IS NULL OR EXISTS (SELECT 1 FROM egitmen_seviyeleri s WHERE s.egitmen_id=k.kullanici_id AND s.sinav_turu=$2))
      AND (NOT $6::boolean OR EXISTS (SELECT 1 FROM uygun u WHERE u.egitmen_id=k.kullanici_id))
    ORDER BY (SELECT min(u.baslangic_zamani) FROM uygun u WHERE u.egitmen_id=k.kullanici_id) NULLS LAST, k.kullanici_id
    LIMIT 60`,
  [f.brans, f.sinav_turu, f.gun, f.saat_bas, f.saat_bit, f.musait || zamanFiltresi]);
  res.json({ egitmenler: rows.map(egitmenKarti) });
}));

// --------------------------------------------------------------- BİR EĞİTMENİN BOŞ DİLİMLERİ
router.get('/:id/dilimler', sar(async (req, res) => {
  const id = dogrula(v.id, req.params.id);
  const { rows: e } = await query(`SELECT k.kullanici_id, k.ad_soyad, p.uzmanlik_alani,
      (SELECT array_agg(brans_adi ORDER BY brans_adi) FROM egitmen_branslari b WHERE b.egitmen_id=k.kullanici_id) AS branslar,
      (SELECT array_agg(sinav_turu ORDER BY sinav_turu) FROM egitmen_seviyeleri s WHERE s.egitmen_id=k.kullanici_id) AS seviyeler
    FROM kullanicilar k JOIN egitmen_profilleri p ON p.kullanici_id=k.kullanici_id WHERE k.kullanici_id=$1 AND ${DOGRULANMIS}`, [id]);
  if (!e[0]) throw hata(404, 'Eğitmen bulunamadı.', 'BULUNAMADI');
  const { rows } = await query(`SELECT takvim_id, brans_adi, baslangic_zamani FROM musaitlik_takvimi
     WHERE egitmen_id=$1 AND rezerve_durumu=false AND baslangic_zamani > now() + interval '15 minutes'
       AND baslangic_zamani < now() + interval '28 days' ORDER BY baslangic_zamani`, [id]);
  res.json({
    egitmen: { egitmen_id: e[0].kullanici_id, gorunen_ad: maskeleAd(e[0].ad_soyad), bas_harfler: basHarfler(e[0].ad_soyad), uzmanlik_alani: e[0].uzmanlik_alani, branslar: e[0].branslar || [], seviyeler: e[0].seviyeler || [] },
    dilimler: rows,
  });
}));

// --------------------------------------------------------------- HIZLI EŞLEŞ
router.post('/hizli-eslestir', sar(async (req, res) => {
  const { brans } = dogrula(z.object({ brans: v.brans }), req.body);
  const ogrenciId = req.kullanici.kullanici_id;
  const profil = (await query('SELECT sinav_turu, sinif FROM ogrenci_profilleri WHERE kullanici_id=$1', [ogrenciId])).rows[0];
  if (!profil) throw hata(400, 'Öğrenci profiliniz eksik. Lütfen profil bilgilerinizi tamamlayın.', 'PROFIL_EKSIK');

  // 1) Sınav türü ve branşa uyan, doğrulanmış eğitmenlerin önümüzdeki 14 gündeki boş dilimleri
  //    (öğrencinin kendi randevularıyla çakışanlar hariç)
  const { rows } = await query(`
    SELECT t.takvim_id, t.baslangic_zamani, t.brans_adi, k.kullanici_id AS egitmen_id, k.ad_soyad, p.uzmanlik_alani,
      (SELECT avg(d.puan) FROM degerlendirmeler d JOIN etut_oturumlari o USING (oturum_id)
        WHERE o.egitmen_id=k.kullanici_id AND d.degerlendiren_id=o.ogrenci_id) AS puan,
      (SELECT count(*) FROM etut_oturumlari o WHERE o.egitmen_id=k.kullanici_id AND o.ogrenci_id=$3 AND o.oturum_durumu='tamamlandi') AS ortak_etut,
      (SELECT count(*) FROM etut_oturumlari o JOIN musaitlik_takvimi mt USING (takvim_id)
        WHERE o.egitmen_id=k.kullanici_id AND o.oturum_durumu IN ('beklemede','onaylandi') AND mt.baslangic_zamani > now()) AS yuk
    FROM musaitlik_takvimi t
    JOIN kullanicilar k ON k.kullanici_id = t.egitmen_id
    JOIN egitmen_profilleri p ON p.kullanici_id = k.kullanici_id
    WHERE ${DOGRULANMIS}
      AND t.rezerve_durumu = false AND t.brans_adi = $1
      AND t.baslangic_zamani > now() + interval '15 minutes' AND t.baslangic_zamani < now() + interval '14 days'
      AND EXISTS (SELECT 1 FROM egitmen_seviyeleri s WHERE s.egitmen_id = k.kullanici_id AND s.sinav_turu = $2)
      AND NOT EXISTS (
        SELECT 1 FROM etut_oturumlari o2 JOIN musaitlik_takvimi t2 ON t2.takvim_id = o2.takvim_id
         WHERE o2.ogrenci_id = $3 AND o2.oturum_durumu IN ('beklemede','onaylandi','devam_ediyor')
           AND abs(extract(epoch FROM (t2.baslangic_zamani - t.baslangic_zamani))) < 3600)
    ORDER BY t.baslangic_zamani`, [brans, profil.sinav_turu, ogrenciId]);

  if (!rows.length) {
    const alternatif = await query(`
      SELECT t.brans_adi, count(*) AS dilim FROM musaitlik_takvimi t
        JOIN kullanicilar k ON k.kullanici_id=t.egitmen_id JOIN egitmen_profilleri p ON p.kullanici_id=k.kullanici_id
       WHERE ${DOGRULANMIS} AND t.rezerve_durumu=false AND t.baslangic_zamani > now() + interval '15 minutes'
         AND t.baslangic_zamani < now() + interval '14 days'
         AND EXISTS (SELECT 1 FROM egitmen_seviyeleri s WHERE s.egitmen_id=k.kullanici_id AND s.sinav_turu=$1)
       GROUP BY t.brans_adi ORDER BY dilim DESC LIMIT 4`, [profil.sinav_turu]);
    return res.status(404).json({
      hata: `Şu anda ${profil.sinav_turu} seviyesinde ${brans} dersi için önümüzdeki 14 gün içinde müsait bir gönüllü eğitmen bulunamadı.`,
      kod: 'ESLESME_YOK',
      oneriler: [
        'Eğitmen Bul sayfasında farklı gün ve saatleri inceleyebilirsiniz.',
        'Yeni müsaitlikler eklendiğinde Hızlı Eşleş’i tekrar deneyebilirsiniz.',
        ...(alternatif.rows.length ? [`Şu branşlarda müsait eğitmen var: ${alternatif.rows.map((r) => r.brans_adi).join(', ')}.`] : []),
      ],
    });
  }

  // 2) Puanlama: en yakın zaman, memnuniyet, süreklilik (daha önce birlikte çalışma), yük dengesi
  const simdi = Date.now();
  const egitmenler = new Map();
  for (const r of rows) {
    if (!egitmenler.has(r.egitmen_id)) egitmenler.set(r.egitmen_id, { ...r, dilimler: [] });
    egitmenler.get(r.egitmen_id).dilimler.push({ takvim_id: r.takvim_id, baslangic_zamani: r.baslangic_zamani, brans_adi: r.brans_adi });
  }
  const puanli = [...egitmenler.values()].map((e) => {
    const saatSonra = (new Date(e.dilimler[0].baslangic_zamani).getTime() - simdi) / 3_600_000;
    const skor = -Math.min(saatSonra, 336) * 0.25 + (e.puan ?? 4.5) * 6 + Math.min(e.ortak_etut, 5) * 3 - e.yuk * 1.5;
    return { ...e, skor };
  }).sort((a, b) => b.skor - a.skor);
  const en = puanli[0];
  res.json({
    sinav_turu: profil.sinav_turu,
    brans,
    egitmen: { egitmen_id: en.egitmen_id, gorunen_ad: maskeleAd(en.ad_soyad), bas_harfler: basHarfler(en.ad_soyad), uzmanlik_alani: en.uzmanlik_alani, ortalama_puan: en.puan ? Number(Number(en.puan).toFixed(1)) : null, ortak_etut: en.ortak_etut },
    dilimler: en.dilimler.slice(0, 6),
    neden: [
      `${profil.sinav_turu} seviyesinde ${brans} dersi veriyor`,
      `En yakın müsait saat: ${new Date(en.dilimler[0].baslangic_zamani).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short' })}`,
      ...(en.ortak_etut > 0 ? [`Daha önce birlikte ${en.ortak_etut} etüt tamamladınız`] : []),
      ...(en.puan ? [`Öğrenci memnuniyeti: ${Number(en.puan).toFixed(1)} / 5`] : []),
    ],
    alternatif_egitmen_sayisi: puanli.length - 1,
  });
}));

export default router;
