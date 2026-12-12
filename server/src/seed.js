/**
 * DEMO / GELİŞTİRME VERİSİ – gerçek kişi, kurum veya belge içermez.
 * Tüm hesaplar "@demo.test" alan adını kullanır; kurum adlarında "(Demo)" ibaresi bulunur.
 * Üretim ortamında çalıştırılamaz.
 *   npm run seed            -> veritabanını temizleyip demo verisini yükler
 *   npm run seed -- --canli -> yalnızca "şimdi katılınabilir" yeni bir demo etüt oluşturur
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { pool, tx } from './db.js';
import { migrationlariCalistir } from './migrate.js';
import { sifreHashle } from './routes/kimlik.js';

export const DEMO_SIFRE = 'DemoSifre2026!';
const SAAT = 3_600_000;
const GUN = 24 * SAAT;

if (config.isProd) {
  console.error('Demo verisi üretim ortamına yüklenemez.');
  process.exit(1);
}

/** İstanbul saatiyle (UTC+3) gün farkı ve saat -> Date */
function istanbul(gunFark, saat, dakika = 0) {
  const simdi = new Date(Date.now() + 3 * SAAT);
  return new Date(Date.UTC(simdi.getUTCFullYear(), simdi.getUTCMonth(), simdi.getUTCDate() + gunFark, saat - 3, dakika));
}

function kapakSvg(baslik, ders, sinav, renk1, renk2) {
  const kelimeler = baslik.split(' ');
  const satirlar = [];
  let s = '';
  for (const k of kelimeler) {
    if ((s + ' ' + k).trim().length > 16) { satirlar.push(s.trim()); s = k; } else s += ' ' + k;
  }
  if (s.trim()) satirlar.push(s.trim());
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420" viewBox="0 0 300 420">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${renk1}"/><stop offset="1" stop-color="${renk2}"/></linearGradient></defs>
<rect width="300" height="420" fill="url(#g)"/><rect x="18" y="18" width="264" height="384" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" rx="6"/>
<rect x="30" y="34" width="70" height="26" rx="13" fill="#fff" fill-opacity=".9"/><text x="65" y="52" font-family="Arial" font-size="13" font-weight="700" fill="${renk2}" text-anchor="middle">${sinav}</text>
${satirlar.map((l, i) => `<text x="30" y="${150 + i * 34}" font-family="Arial" font-size="28" font-weight="700" fill="#fff">${esc(l)}</text>`).join('')}
<text x="30" y="360" font-family="Arial" font-size="16" fill="#fff" fill-opacity=".9">${esc(ders)}</text>
<text x="30" y="386" font-family="Arial" font-size="11" fill="#fff" fill-opacity=".75">DEMO KAPAK GÖRSELİ</text></svg>`;
}

function icSayfaSvg(baslik) {
  const satir = Array.from({ length: 14 }, (_, i) => `<rect x="30" y="${70 + i * 22}" width="${200 + ((i * 37) % 40)}" height="8" rx="4" fill="#C9D6E5"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420" viewBox="0 0 300 420"><rect width="300" height="420" fill="#FDFDFB"/>
<text x="30" y="45" font-family="Arial" font-size="14" font-weight="700" fill="#25364A">${baslik.replace(/&/g, '&amp;').replace(/</g, '&lt;')} – Test 1</text>${satir}
<text x="30" y="400" font-family="Arial" font-size="11" fill="#5B6B80">DEMO İÇ SAYFA – çözümsüz</text></svg>`;
}

const DEMO_PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 595 842]/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 66>>stream\nBT /F1 22 Tf 72 760 Td (DEMO BELGE - GERCEK DEGILDIR) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

async function canliEtutOlustur(c, ogrenciId, egitmenId, brans = 'Matematik') {
  const simdi = Math.floor(Date.now() / 60_000) * 60_000;
  // Aynı dakikada tekrar çalıştırılırsa bir önceki boş dakikayı dene (eğitmenin 60 dk çakışma kuralı demo için esnetilir)
  for (let geri = 1; geri <= 10; geri++) {
    const bas = new Date(simdi - geri * 60_000);
    const varOlan = await c.query(`SELECT o.oturum_id, o.oturum_durumu FROM etut_oturumlari o JOIN musaitlik_takvimi t USING (takvim_id)
      WHERE t.egitmen_id=$1 AND t.baslangic_zamani=$2 AND o.oturum_durumu <> 'iptal'`, [egitmenId, bas]);
    if (varOlan.rows[0]) {
      if (['onaylandi', 'devam_ediyor'].includes(varOlan.rows[0].oturum_durumu)) return varOlan.rows[0].oturum_id;
      continue;
    }
    const t = await c.query(`INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani, rezerve_durumu) VALUES ($1,$2,$3,true)
      ON CONFLICT (egitmen_id, baslangic_zamani) DO UPDATE SET rezerve_durumu=true RETURNING takvim_id`, [egitmenId, brans, bas]);
    const o = await c.query(`INSERT INTO etut_oturumlari (ogrenci_id, egitmen_id, takvim_id, oturum_durumu, hatirlatma_gonderildi) VALUES ($1,$2,$3,'onaylandi',true) RETURNING oturum_id`,
      [ogrenciId, egitmenId, t.rows[0].takvim_id]);
    return o.rows[0].oturum_id;
  }
  throw new Error('Son 10 dakikada boş demo dilimi bulunamadı; biraz sonra tekrar deneyin.');
}

async function tamSeed() {
  const hash = await sifreHashle(DEMO_SIFRE);
  const yukleme = config.yuklemeDizini;
  await fs.rm(path.join(yukleme, 'kitaplar'), { recursive: true, force: true });
  await fs.rm(path.join(yukleme, 'ozel'), { recursive: true, force: true });
  await fs.mkdir(path.join(yukleme, 'kitaplar'), { recursive: true });
  await fs.mkdir(path.join(yukleme, 'ozel', 'belgeler'), { recursive: true });

  await tx(async (c) => {
    await c.query(`TRUNCATE denetim_kayitlari, bildirimler, mesajlar, degerlendirmeler, kitap_talepleri, kitap_gorselleri, kitaplar,
      etut_oturumlari, musaitlik_takvimi, egitmen_belgeleri, egitmen_branslari, egitmen_seviyeleri, egitmen_profilleri,
      ogrenci_profilleri, bagisci_profilleri, sifre_sifirlama, iletisim_mesajlari, kullanicilar, sevgi_evleri_kurumlar RESTART IDENTITY CASCADE`);

    const kurum = async (ad, il, durum, eposta) => (await c.query(
      `INSERT INTO sevgi_evleri_kurumlar (kurum_adi, il_ilce, acik_adres, sorumlu_eposta, kurum_telefon, onay_durumu, olusturma_tarihi)
       VALUES ($1,$2,'Demo adres – gerçek bir adres değildir',$3,'0000 000 00 00',$4, now() - interval '150 days') RETURNING kurum_id`, [ad, il, eposta, durum])).rows[0].kurum_id;
    const k1 = await kurum('Örnek Sevgi Evleri Sitesi (Demo)', 'İstanbul / Üsküdar', 'aktif', 'kurum@demo.test');
    const k2 = await kurum('Örnek Çocuk Evleri Sitesi (Demo)', 'Ankara / Çankaya', 'aktif', 'kurum2@demo.test');
    const k3 = await kurum('Başvuru Aşamasındaki Kurum (Demo)', 'İzmir / Bornova', 'beklemede', 'kurum-bekleyen@demo.test');

    const kullanici = async (rol, ad, eposta, durum, kurumId = null) => (await c.query(
      `INSERT INTO kullanicilar (kurum_id, rol_tipi, ad_soyad, eposta, sifre_hash, hesap_durumu) VALUES ($1,$2,$3,$4,$5,$6) RETURNING kullanici_id`,
      [kurumId, rol, ad, eposta, hash, durum])).rows[0].kullanici_id;

    await kullanici('kurum_yoneticisi', 'Hatice Demir', 'kurum@demo.test', 'aktif', k1);
    await kullanici('kurum_yoneticisi', 'Osman Kurt', 'kurum2@demo.test', 'aktif', k2);
    await kullanici('kurum_yoneticisi', 'Gül Yaman', 'kurum-bekleyen@demo.test', 'beklemede', k3);

    const ogrenci = async (ad, eposta, sinav, sinif, durum, kurumId = k1) => {
      const id = await kullanici('ogrenci', ad, eposta, durum, kurumId);
      await c.query('INSERT INTO ogrenci_profilleri VALUES ($1,$2,$3)', [id, sinav, sinif]);
      return id;
    };
    const ediba = await ogrenci('Ediba Uslu', 'ogrenci@demo.test', 'LGS', '8. Sınıf', 'aktif');
    const mert = await ogrenci('Mert Kaya', 'ogrenci2@demo.test', 'TYT', '12. Sınıf', 'aktif');
    const zeynep = await ogrenci('Zeynep Aydın', 'ogrenci3@demo.test', 'AYT', '12. Sınıf', 'aktif');
    await ogrenci('Elif Demirci', 'bekleyen-ogrenci@demo.test', 'LGS', '7. Sınıf', 'beklemede');
    await ogrenci('Emre Toprak', 'ogrenci-ankara@demo.test', 'TYT', '11. Sınıf', 'aktif', k2);

    const egitmenler = {};
    const egitmen = async (ad, eposta, uni, uzm, branslar, seviyeler, durum = 'aktif', dogrulama = 'dogrulandi', tanitim = null) => {
      const id = await kullanici('egitmen', ad, eposta, durum);
      await c.query(`INSERT INTO egitmen_profilleri (kullanici_id, universite_kurum, uzmanlik_alani, belge_turu, haftalik_musaitlik, tanitim, belge_dogrulama, adli_sicil_durumu, inceleme_tarihi)
        VALUES ($1,$2,$3,$4,$5,$6,$7::varchar,$7::varchar, CASE WHEN $7::varchar='dogrulandi' THEN now() END)`,
      [id, uni, uzm, uni.includes('Öğretmen') ? 'ogretmenlik_kimligi' : 'ogrenci_belgesi', 'Hafta içi akşamları ve cumartesi', tanitim, dogrulama]);
      for (const b of branslar) await c.query('INSERT INTO egitmen_branslari VALUES ($1,$2)', [id, b]);
      for (const s of seviyeler) await c.query('INSERT INTO egitmen_seviyeleri VALUES ($1,$2)', [id, s]);
      for (const kat of ['kimlik_belgesi', 'adli_sicil']) {
        const yol = `ozel/belgeler/demo-${id}-${kat}.pdf`;
        await fs.writeFile(path.join(yukleme, yol), DEMO_PDF);
        await c.query(`INSERT INTO egitmen_belgeleri (egitmen_id, belge_kategorisi, dosya_yolu, mime_turu, boyut_bayt) VALUES ($1,$2,$3,'application/pdf',$4)`, [id, kat, yol, DEMO_PDF.length]);
      }
      egitmenler[eposta] = { id, branslar };
      return id;
    };
    const ahmet = await egitmen('Ahmet Yılmaz', 'egitmen@demo.test', 'Örnek Üniversitesi – Matematik Öğretmenliği (Demo)', 'Matematik ve geometri, LGS/YKS problem çözme', ['Matematik', 'Geometri'], ['LGS', 'TYT', 'AYT'], 'aktif', 'dogrulandi', 'Problem çözme stratejileri ve konu tekrarı üzerine çalışıyorum.');
    const selin = await egitmen('Selin Arslan', 'egitmen2@demo.test', 'Örnek Üniversitesi – Türk Dili ve Edebiyatı (Demo)', 'Paragraf, dil bilgisi ve edebiyat', ['Türkçe', 'Edebiyat'], ['LGS', 'TYT', 'AYT']);
    const can = await egitmen('Can Öztürk', 'egitmen3@demo.test', 'Örnek Teknik Üniversitesi – Fizik (Demo)', 'Fizik ve ileri matematik', ['Fizik', 'Matematik'], ['TYT', 'AYT']);
    const ayse = await egitmen('Ayşe Nur Çelik', 'egitmen4@demo.test', 'Örnek Lisesi – Biyoloji Öğretmeni (Demo)', 'Fen bilimleri, biyoloji ve kimya', ['Biyoloji', 'Kimya', 'Fen Bilimleri'], ['LGS', 'TYT', 'AYT']);
    const burak = await egitmen('Burak Şahin', 'egitmen5@demo.test', 'Örnek Üniversitesi – Tarih (Demo)', 'Tarih, coğrafya ve inkılap tarihi', ['Tarih', 'Coğrafya', 'İnkılap Tarihi'], ['LGS', 'TYT']);
    await egitmen('Deniz Koç', 'basvuru@demo.test', 'Örnek Üniversitesi – İngilizce Öğretmenliği (Demo)', 'İngilizce dil bilgisi ve okuma', ['İngilizce'], ['LGS', 'TYT'], 'beklemede', 'beklemede');

    // Gelecek 14 gün için 60 dakikalık müsaitlik dilimleri
    const plan = { [ahmet]: [17, 18, 19, 20], [selin]: [16, 18, 20], [can]: [19, 20, 21], [ayse]: [17, 19], [burak]: [18, 19] };
    for (const [eid, saatler] of Object.entries(plan)) {
      const e = Object.values(egitmenler).find((x) => x.id === Number(eid));
      for (let g = 0; g <= 14; g++) {
        const gun = istanbul(g, 12);
        const haftaSonu = [0, 6].includes(gun.getUTCDay());
        const liste = haftaSonu ? [10, 11, 13, 14] : saatler;
        if (!haftaSonu && (g + Number(eid)) % 4 === 0) continue;
        for (const [i, s] of liste.entries()) {
          const an = istanbul(g, s);
          if (an.getTime() < Date.now() + 60 * 60_000) continue;
          await c.query('INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [eid, e.branslar[(g + i) % e.branslar.length], an]);
        }
      }
    }

    // Geçmiş tamamlanmış etütler + değerlendirmeler (aylık grafik ve memnuniyet ölçütleri için)
    const gecmis = async (ogr, egt, brans, gunOnce, saat, puan, sure = 60, egtPuan = 5, yorum = null) => {
      const bas = istanbul(-gunOnce, saat);
      const t = await c.query('INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani, rezerve_durumu) VALUES ($1,$2,$3,true) RETURNING takvim_id', [egt, brans, bas]);
      const o = await c.query(`INSERT INTO etut_oturumlari (ogrenci_id, egitmen_id, takvim_id, oturum_durumu, baslama_zamani, bitis_zamani, hatirlatma_gonderildi)
        VALUES ($1,$2,$3,'tamamlandi',$4,$5,true) RETURNING oturum_id`, [ogr, egt, t.rows[0].takvim_id, bas, new Date(bas.getTime() + sure * 60_000)]);
      if (puan) {
        await c.query('INSERT INTO degerlendirmeler (oturum_id, degerlendiren_id, puan, verimlilik, aciklama, olusturma_tarihi) VALUES ($1,$2,$3,$4,$5,$6)', [o.rows[0].oturum_id, ogr, puan, Math.max(3, puan - (gunOnce % 2)), yorum, new Date(bas.getTime() + sure * 60_000)]);
        await c.query('INSERT INTO degerlendirmeler (oturum_id, degerlendiren_id, puan, verimlilik, olusturma_tarihi) VALUES ($1,$2,$3,$4,$5)', [o.rows[0].oturum_id, egt, egtPuan, egtPuan, new Date(bas.getTime() + sure * 60_000)]);
      }
      return o.rows[0].oturum_id;
    };
    const bugunGun = new Date(Date.now() + 3 * SAAT).getUTCDate();
    const buAy = [1, 3, 5, 8, 10, 12].filter((g) => g < bugunGun);
    for (const [i, g] of buAy.entries()) await gecmis(ediba, [ahmet, selin, ayse][i % 3], ['Matematik', 'Türkçe', 'Fen Bilimleri'][i % 3], g, 18, [5, 5, 4, 5, 5, 4][i], 60, 5, i === 0 ? 'Kesirler konusunu çok iyi anlattı, teşekkürler!' : null);
    for (let ay = 1; ay <= 4; ay++) {
      const adet = [0, 9, 8, 6, 5][ay];
      for (let i = 0; i < adet; i++) await gecmis(ediba, [ahmet, selin, ayse, burak][i % 4], ['Matematik', 'Türkçe', 'Fen Bilimleri', 'İnkılap Tarihi'][i % 4], bugunGun + (ay - 1) * 30 + 2 + i * 3, 17 + (i % 3), [5, 4, 5, 5, 4, 5, 5, 4, 5][i % 9]);
    }
    for (let i = 0; i < 7; i++) await gecmis(mert, i % 2 ? can : ahmet, i % 2 ? 'Fizik' : 'Matematik', 2 + i * 4, 19, [5, 4, 5, 4, 5, 5, 4][i], 60, 4);
    for (let i = 0; i < 9; i++) await gecmis(zeynep, i % 2 ? selin : ayse, i % 2 ? 'Edebiyat' : 'Biyoloji', 1 + i * 3, 20, [5, 5, 4, 5, 5, 4, 5, 5, 5][i], 60, 5);

    // Yaklaşan etütler
    const yaklasan = async (ogr, egt, brans, gunFark, saat, durum) => {
      const an = istanbul(gunFark, saat);
      const t = await c.query(`INSERT INTO musaitlik_takvimi (egitmen_id, brans_adi, baslangic_zamani, rezerve_durumu) VALUES ($1,$2,$3,true)
        ON CONFLICT (egitmen_id, baslangic_zamani) DO UPDATE SET rezerve_durumu=true, brans_adi=EXCLUDED.brans_adi RETURNING takvim_id`, [egt, brans, an]);
      await c.query(`INSERT INTO etut_oturumlari (ogrenci_id, egitmen_id, takvim_id, oturum_durumu) VALUES ($1,$2,$3,$4)`, [ogr, egt, t.rows[0].takvim_id, durum]);
    };
    await yaklasan(ediba, ahmet, 'Matematik', 1, 18, 'onaylandi');
    await yaklasan(ediba, selin, 'Türkçe', 2, 16, 'beklemede');
    await yaklasan(ediba, ayse, 'Fen Bilimleri', 3, 17, 'onaylandi');
    await yaklasan(mert, can, 'Fizik', 1, 20, 'onaylandi');
    const canliId = await canliEtutOlustur(c, ediba, ahmet, 'Matematik');

    // Platform içi mesajlar
    const msj = async (g, a, metin, dkOnce) => c.query('INSERT INTO mesajlar (gonderen_id, alici_id, icerik, olusturma_tarihi, okundu) VALUES ($1,$2,$3,$4,$5)', [g, a, metin, new Date(Date.now() - dkOnce * 60_000), dkOnce > 30]);
    await msj(ahmet, ediba, 'Merhaba Ediba, yarınki derste kesirler ve ondalık sayılar üzerine çalışalım mı?', 300);
    await msj(ediba, ahmet, 'Olur hocam, özellikle problem sorularında zorlanıyorum.', 280);
    await msj(ahmet, ediba, 'Harika, birkaç örnek soru hazırlayacağım. Tahtada birlikte çözeriz.', 20);

    // Kitaplar (yalnızca çözümsüz / az çözülmüş)
    const bagisci = await kullanici('bagisci', 'Murat Demirtaş', 'bagisci@demo.test', 'aktif');
    await c.query(`INSERT INTO bagisci_profilleri VALUES ($1,'0500 000 00 00','Hafta içi 18:00 sonrası ulaşılabilir (demo)')`, [bagisci]);
    const bagisci2 = await kullanici('bagisci', 'Seda Yıldız', 'bagisci2@demo.test', 'aktif');
    await c.query(`INSERT INTO bagisci_profilleri VALUES ($1,NULL,NULL)`, [bagisci2]);
    const kitaplar = [
      ['LGS Matematik Soru Bankası', 'Matematik', 'LGS', '8. Sınıf', 'yeni_gibi', 'cozumsuz', 'yayinda', '#1677C8', '#123F73'],
      ['LGS Türkçe Paragraf Kampı', 'Türkçe', 'LGS', '8. Sınıf', 'cok_iyi', 'az_cozulmus', 'yayinda', '#16A36A', '#0E5C3D'],
      ['TYT Geometri Temel Kavramlar', 'Geometri', 'TYT', '11. Sınıf', 'cok_iyi', 'cozumsuz', 'yayinda', '#328ED6', '#123F73'],
      ['AYT Fizik Konu Anlatımlı', 'Fizik', 'AYT', '12. Sınıf', 'hafif_yipranmis', 'az_cozulmus', 'yayinda', '#7A5AF8', '#3E2A99'],
      ['TYT Kimya Soru Bankası', 'Kimya', 'TYT', '12. Sınıf', 'yeni_gibi', 'cozumsuz', 'yayinda', '#E5A329', '#9A5B00'],
      ['AYT Biyoloji 40 Deneme', 'Biyoloji', 'AYT', 'Mezun', 'cok_iyi', 'cozumsuz', 'yayinda', '#16A36A', '#123F73'],
      ['TYT Tarih Kronoloji', 'Tarih', 'TYT', '11. Sınıf', 'yeni_gibi', 'cozumsuz', 'yayinda', '#D94B4B', '#7A1F1F'],
      ['LGS Fen ve Matematik Deneme Seti', 'Matematik', 'LGS', '8. Sınıf', 'cok_iyi', 'az_cozulmus', 'talep_edildi', '#123F73', '#0A2747'],
      ['AYT Edebiyat Kavram Haritaları', 'Edebiyat', 'AYT', '12. Sınıf', 'hafif_yipranmis', 'az_cozulmus', 'yayinda', '#B45309', '#123F73'],
      ['TYT Coğrafya Harita Bilgisi', 'Coğrafya', 'TYT', '10. Sınıf', 'yeni_gibi', 'cozumsuz', 'onay_bekliyor', '#0F766E', '#123F73'],
      ['LGS Türkçe Sözcükte Anlam', 'Türkçe', 'LGS', '7. Sınıf', 'cok_iyi', 'cozumsuz', 'teslim_edildi', '#1677C8', '#16A36A'],
    ];
    const kitapIdleri = {};
    for (const [i, [ad, ders, sinav, sinif, kond, cozum, durum, r1, r2]] of kitaplar.entries()) {
      const { rows } = await c.query(`INSERT INTO kitaplar (bagisci_id, kitap_adi, sinif_sinav_turu, kondisyon_durumu, ders_adi, sinif, yayinevi, aciklama, cozum_durumu, ilan_durumu, olusturma_tarihi)
        VALUES ($1,$2,$3,$4,$5,$6,'Örnek Yayınları (Demo)',$7,$8,$9, now() - make_interval(days => $10)) RETURNING kitap_id`,
      [i % 3 === 2 ? bagisci2 : bagisci, ad, sinav, kond, ders, sinif, 'Demo ilan açıklaması: sayfalar temiz, yalnızca ilk testlerde kurşun kalem izleri olabilir.', cozum, durum, i]);
      const id = rows[0].kitap_id;
      kitapIdleri[ad] = id;
      await fs.writeFile(path.join(yukleme, 'kitaplar', `demo-kapak-${id}.svg`), kapakSvg(ad, ders, sinav, r1, r2));
      await fs.writeFile(path.join(yukleme, 'kitaplar', `demo-ic-${id}.svg`), icSayfaSvg(ad));
      await c.query(`INSERT INTO kitap_gorselleri (kitap_id, gorsel_turu, dosya_yolu, sira) VALUES ($1,'kapak',$2,0), ($1,'ic_sayfa',$3,1)`, [id, `kitaplar/demo-kapak-${id}.svg`, `kitaplar/demo-ic-${id}.svg`]);
    }
    await c.query(`INSERT INTO kitap_talepleri (kitap_id, ogrenci_id, teslimat_durumu, ogrenci_notu) VALUES ($1,$2,'talep_alindi','Deneme sınavlarına hazırlanmak istiyorum.')`, [kitapIdleri['LGS Fen ve Matematik Deneme Seti'], ediba]);
    await c.query(`INSERT INTO kitap_talepleri (kitap_id, ogrenci_id, teslimat_durumu, teslimat_adresi, talep_tarihi, guncelleme_tarihi) VALUES ($1,$2,'teslim_edildi','Kurum teslim noktası (demo)', now() - interval '20 days', now() - interval '12 days')`, [kitapIdleri['LGS Türkçe Sözcükte Anlam'], ediba]);

    // Hoş geldin bildirimleri
    const bildirim = (k, tur, baslik, icerik, baglanti, okundu = false) => c.query('INSERT INTO bildirimler (kullanici_id, tur, baslik, icerik, baglanti, okundu) VALUES ($1,$2,$3,$4,$5,$6)', [k, tur, baslik, icerik, baglanti, okundu]);
    await bildirim(ediba, 'randevu_onaylandi', 'Randevunuz onaylandı', 'Ahmet Y. – Matematik, yarın 18:00. Ders saatinde “Derse Katıl” butonunu kullanabilirsiniz.', '/ogrenci/etut-programim');
    await bildirim(ediba, 'etut_hatirlatma', 'Canlı etüdünüz başladı (demo)', 'Ahmet Y. ile Matematik etüdünüze şimdi katılabilirsiniz.', `/etut/${canliId}`);
    await bildirim(ahmet, 'randevu_olusturuldu', 'Yeni randevu talebi', 'Ediba U. – Matematik etüdü için randevu oluşturdu.', '/egitmen/randevular', true);
  });
}

async function main() {
  await migrationlariCalistir({ sessiz: true });
  if (process.argv.includes('--canli')) {
    const { rows } = await pool.query(`SELECT (SELECT kullanici_id FROM kullanicilar WHERE eposta='ogrenci@demo.test') AS o, (SELECT kullanici_id FROM kullanicilar WHERE eposta='egitmen@demo.test') AS e`);
    if (!rows[0].o || !rows[0].e) throw new Error('Önce tam demo verisini yükleyin: npm run seed');
    const id = await tx((c) => canliEtutOlustur(c, rows[0].o, rows[0].e));
    console.log(`Yeni demo canlı etüt oluşturuldu: /etut/${id} (30 dakika içinde katılınabilir)`);
  } else {
    await tamSeed();
    console.log('\nDemo verisi yüklendi. Tüm demo hesapların şifresi:', DEMO_SIFRE);
    console.log('  Öğrenci          : ogrenci@demo.test');
    console.log('  Gönüllü eğitmen  : egitmen@demo.test');
    console.log('  Kitap bağışçısı  : bagisci@demo.test');
    console.log('  Kurum yöneticisi : kurum@demo.test');
    console.log('  Onay bekleyen    : bekleyen-ogrenci@demo.test, basvuru@demo.test, kurum-bekleyen@demo.test\n');
  }
  await pool.end();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(async (e) => { console.error(e); await pool.end(); process.exit(1); });
}
