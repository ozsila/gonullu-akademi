import { config } from './config.js';
import { query } from './db.js';
import { bildir } from './lib/bildirim.js';
import { oturumBitir } from './lib/etut.js';
import { maskeleAd } from './lib/gizlilik.js';
import { tarihSaatMetni } from './lib/zaman.js';

/** Hatırlatma, süre aşımı ve KVKK saklama görevleri */
export async function dakikalikGorevler() {
  // 1) 30 dakika içinde başlayacak onaylı etütler için hatırlatma
  const { rows: yakin } = await query(`
    UPDATE etut_oturumlari o SET hatirlatma_gonderildi=true
      FROM musaitlik_takvimi t, kullanicilar og, kullanicilar eg
     WHERE t.takvim_id=o.takvim_id AND og.kullanici_id=o.ogrenci_id AND eg.kullanici_id=o.egitmen_id
       AND o.oturum_durumu='onaylandi' AND o.hatirlatma_gonderildi=false
       AND t.baslangic_zamani BETWEEN now() AND now() + interval '30 minutes'
    RETURNING o.oturum_id, o.ogrenci_id, o.egitmen_id, t.brans_adi, t.baslangic_zamani, og.ad_soyad AS ogrenci_ad, eg.ad_soyad AS egitmen_ad`);
  for (const r of yakin) {
    const z = tarihSaatMetni(r.baslangic_zamani);
    await bildir(r.ogrenci_id, { tur: 'etut_hatirlatma', baslik: 'Etüdünüz yaklaşıyor', icerik: `${r.brans_adi} – ${maskeleAd(r.egitmen_ad)}, ${z}. Derse 15 dakika önceden katılabilirsiniz.`, baglanti: '/ogrenci/canli-etut' });
    await bildir(r.egitmen_id, { tur: 'etut_hatirlatma', baslik: 'Etüdünüz yaklaşıyor', icerik: `${r.brans_adi} – ${maskeleAd(r.ogrenci_ad)}, ${z}.`, baglanti: '/egitmen/canli-etut' });
  }

  // 2) Süresi dolmuş ama kapanmamış oturumlar (ör. sunucu yeniden başlatıldıysa)
  const { rows: suresiDolan } = await query(`SELECT oturum_id FROM etut_oturumlari WHERE oturum_durumu='devam_ediyor' AND baslama_zamani + interval '${config.etut.sureDakika} minutes' < now()`);
  for (const r of suresiDolan) await oturumBitir(r.oturum_id, 'sure_doldu');

  // 3) Zamanında başlatılmayan veya onaylanmayan randevular
  const { rows: kacan } = await query(`
    UPDATE etut_oturumlari o SET oturum_durumu='iptal',
           iptal_nedeni = CASE WHEN o.oturum_durumu='beklemede' THEN 'Eğitmen onayı zamanında alınamadı' ELSE 'Etüt zamanında başlatılmadı (katılım olmadı)' END
      FROM musaitlik_takvimi t
     WHERE t.takvim_id=o.takvim_id AND (
           (o.oturum_durumu='beklemede' AND t.baslangic_zamani < now())
        OR (o.oturum_durumu='onaylandi' AND t.baslangic_zamani + interval '${config.etut.gecKatilimDakika} minutes' < now()))
    RETURNING o.oturum_id, o.ogrenci_id, o.egitmen_id, t.brans_adi, o.iptal_nedeni`);
  for (const r of kacan) {
    for (const k of [r.ogrenci_id, r.egitmen_id]) {
      await bildir(k, { tur: 'randevu_iptal', baslik: 'Randevu iptal edildi', icerik: `${r.brans_adi} etüdü: ${r.iptal_nedeni}.` });
    }
  }

  // 4) Başlangıç saati geçmiş, hiçbir eğitmen tarafından kabul edilmemiş hızlı randevu talepleri
  const { rows: dolanTalepler } = await query(`
    UPDATE hizli_randevu_talepleri
       SET durum = 'suresi_doldu'
     WHERE durum = 'beklemede' AND baslangic_zamani < now()
    RETURNING talep_id, ogrenci_id, brans_adi, baslangic_zamani`);
  for (const r of dolanTalepler) {
    await bildir(r.ogrenci_id, {
      tur: 'hizli_randevu_suresi_doldu',
      baslik: 'Hızlı randevu talebinizin süresi doldu',
      icerik: `${r.brans_adi} – ${tarihSaatMetni(r.baslangic_zamani)} talebiniz kabul edilmediği için süresi doldu. Yeni bir talep oluşturabilirsiniz.`,
      baglanti: '/ogrenci/etut-programim',
    });
  }
}

export async function gunlukSaklamaGorevi() {
  // KVKK veri minimizasyonu: saklama süresi dolan kayıtların silinmesi
  await query(`DELETE FROM denetim_kayitlari WHERE olusturma_tarihi < now() - make_interval(days => $1)`, [config.saklama.denetimGun]);
  await query(`DELETE FROM mesajlar WHERE olusturma_tarihi < now() - make_interval(days => $1)`, [config.saklama.sohbetGun]);
  await query(`DELETE FROM bildirimler WHERE okundu = true AND olusturma_tarihi < now() - make_interval(days => $1)`, [config.saklama.bildirimGun]);
  await query(`DELETE FROM sifre_sifirlama WHERE son_kullanma < now() - interval '1 day'`);
  await query(`DELETE FROM iletisim_mesajlari WHERE olusturma_tarihi < now() - interval '365 days'`);
}

export function gorevleriBaslat() {
  const calistir = (fn, ad) => fn().catch((e) => console.error(`[gorev:${ad}]`, e.message));
  const a = setInterval(() => calistir(dakikalikGorevler, 'dakikalik'), 60_000);
  const b = setInterval(() => calistir(gunlukSaklamaGorevi, 'saklama'), 24 * 3600_000);
  calistir(dakikalikGorevler, 'dakikalik');
  calistir(gunlukSaklamaGorevi, 'saklama');
  return () => { clearInterval(a); clearInterval(b); };
}
