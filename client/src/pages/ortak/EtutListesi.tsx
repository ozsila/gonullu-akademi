import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, X, Star, Search, CalendarPlus, Zap, Clock } from 'lucide-react';
import { Avatar, Buton, Kart, SayfaBasligi, Sekmeler, BosDurum, HataKutusu, Iskelet, OnayPenceresi, MetinAlani, Rozet, UyariKutusu } from '../../components/ui';
import { EtutKarti } from '../../components/ortak/EtutKarti';
import { DegerlendirmeModal } from '../../components/ortak/DegerlendirmeModal';
import { HizliRandevuModal } from '../../components/ortak/HizliRandevuModal';
import { useVeri } from '../../lib/useVeri';
import { api, hataMesaji } from '../../lib/api';
import { soketAl } from '../../lib/soket';
import { useToast } from '../../context/Bildirimler';
import { useKimlik } from '../../context/Kimlik';
import { saat, tarihSaat } from '../../lib/bicim';
import type { AcikHizliTalep, Bildirim, HizliRandevuTalebi, Oturum } from '../../lib/tipler';

type Sekme = 'yaklasan' | 'bekleyen' | 'hizli' | 'gecmis' | 'iptal';

const TALEP_DURUMU: Record<HizliRandevuTalebi['durum'], { etiket: string; ton: 'bilgi' | 'basari' | 'uyari' | 'hata' | 'notr' }> = {
  beklemede: { etiket: 'Eğitmen bekleniyor', ton: 'uyari' },
  kabul_edildi: { etiket: 'Kabul edildi', ton: 'basari' },
  iptal: { etiket: 'İptal edildi', ton: 'hata' },
  suresi_doldu: { etiket: 'Süresi doldu', ton: 'notr' },
};

/** Öğrenci: “Etüt Programım” · Eğitmen: “Randevular” (onay, iptal, hızlı randevu talepleri, değerlendirme) */
export default function EtutListesi() {
  const { kullanici } = useKimlik();
  const egitmen = kullanici?.rol === 'egitmen';
  const toast = useToast();
  const { veri, yukleniyor, hata, yenile } = useVeri<{ oturumlar: Oturum[] }>('/oturumlar');
  const hizliListe = useVeri<{ talepler: (AcikHizliTalep | HizliRandevuTalebi)[] }>(egitmen ? '/hizli-randevular/acik' : '/hizli-randevular/benim');
  const [sekme, setSekme] = useState<Sekme>(egitmen ? 'bekleyen' : 'yaklasan');
  const [iptal, setIptal] = useState<Oturum | null>(null);
  const [neden, setNeden] = useState('');
  const [nedenHata, setNedenHata] = useState('');
  const [islem, setIslem] = useState<number | null>(null);
  const [talepIslem, setTalepIslem] = useState<number | null>(null);
  const [degerlendir, setDegerlendir] = useState<Oturum | null>(null);
  const [hizliModal, setHizliModal] = useState(false);

  // Hızlı randevu talepleri için gerçek zamanlı güncelleme
  useEffect(() => {
    const s = soketAl();
    const kapandi = () => hizliListe.yenile();
    const yeniBildirim = (b: Bildirim) => {
      if (['hizli_randevu_talebi', 'hizli_randevu_kabul', 'hizli_randevu_iptal', 'hizli_randevu_suresi_doldu'].includes(b.tur)) {
        hizliListe.yenile();
        if (b.tur === 'hizli_randevu_kabul') yenile();
      }
    };
    s.on('hizli-randevu:kapandi', kapandi);
    s.on('bildirim:yeni', yeniBildirim);
    return () => { s.off('hizli-randevu:kapandi', kapandi); s.off('bildirim:yeni', yeniBildirim); };
  }, [hizliListe.yenile, yenile]); // eslint-disable-line react-hooks/exhaustive-deps

  const talepler = (hizliListe.veri?.talepler || []) as (AcikHizliTalep | HizliRandevuTalebi)[];
  const aktifTalepSayisi = egitmen
    ? talepler.length
    : (talepler as HizliRandevuTalebi[]).filter((t) => t.durum === 'beklemede').length;

  const talepKabul = async (id: number) => {
    setTalepIslem(id);
    try {
      const r = await api<{ mesaj: string }>(`/hizli-randevular/${id}/kabul`, { method: 'POST' });
      toast.basari(r.mesaj);
      hizliListe.yenile();
      yenile();
    } catch (e) {
      toast.hata(hataMesaji(e));
      hizliListe.yenile();
    } finally {
      setTalepIslem(null);
    }
  };

  const talepIptal = async (id: number) => {
    setTalepIslem(id);
    try {
      const r = await api<{ mesaj: string }>(`/hizli-randevular/${id}/iptal`, { method: 'POST', govde: {} });
      toast.basari(r.mesaj);
      hizliListe.yenile();
    } catch (e) {
      toast.hata(hataMesaji(e));
    } finally {
      setTalepIslem(null);
    }
  };

  const gruplar = useMemo(() => {
    const l = veri?.oturumlar || [];
    const simdi = Date.now();
    const sira = (a: Oturum, b: Oturum) => +new Date(a.planlanan_baslangic) - +new Date(b.planlanan_baslangic);
    return {
      bekleyen: l.filter((o) => o.oturum_durumu === 'beklemede' && +new Date(o.planlanan_baslangic) > simdi).sort(sira),
      yaklasan: l.filter((o) => ['onaylandi', 'devam_ediyor', ...(egitmen ? [] : ['beklemede'])].includes(o.oturum_durumu) && +new Date(o.planlanan_bitis) > simdi - 30 * 60_000).sort(sira),
      gecmis: l.filter((o) => o.oturum_durumu === 'tamamlandi').sort((a, b) => sira(b, a)),
      iptal: l.filter((o) => o.oturum_durumu === 'iptal').sort((a, b) => sira(b, a)),
    };
  }, [veri, egitmen]);

  const onayla = async (o: Oturum) => {
    setIslem(o.oturum_id);
    try { toast.basari((await api<{ mesaj: string }>(`/oturumlar/${o.oturum_id}/onayla`, { method: 'POST' })).mesaj); yenile(); }
    catch (e) { toast.hata(hataMesaji(e)); } finally { setIslem(null); }
  };
  const iptalEt = async () => {
    if (!iptal) return;
    if (neden.trim().length < 3) { setNedenHata('Lütfen en az 3 karakterlik bir iptal nedeni yazın.'); return; }
    setIslem(iptal.oturum_id);
    try {
      toast.basari((await api<{ mesaj: string }>(`/oturumlar/${iptal.oturum_id}/iptal`, { method: 'POST', govde: { neden } })).mesaj);
      setIptal(null); setNeden(''); yenile();
    } catch (e) { setNedenHata(hataMesaji(e)); } finally { setIslem(null); }
  };

  const liste = sekme === 'hizli' ? [] : gruplar[sekme];
  const sekmeler = (egitmen
    ? [
      { id: 'bekleyen', etiket: 'Onay bekleyen', sayi: gruplar.bekleyen.length },
      { id: 'hizli', etiket: 'Açık hızlı talepler', sayi: aktifTalepSayisi },
      { id: 'yaklasan', etiket: 'Onaylı / yaklaşan', sayi: gruplar.yaklasan.length },
    ]
    : [
      { id: 'yaklasan', etiket: 'Yaklaşan', sayi: gruplar.yaklasan.length },
      { id: 'hizli', etiket: 'Hızlı taleplerim', sayi: aktifTalepSayisi },
    ]
  ).concat([{ id: 'gecmis', etiket: 'Tamamlanan', sayi: gruplar.gecmis.length }, { id: 'iptal', etiket: 'İptal edilen', sayi: gruplar.iptal.length }]) as { id: Sekme; etiket: string; sayi: number }[];

  return (
    <div>
      <SayfaBasligi baslik={egitmen ? 'Randevular' : 'Etüt Programım'}
        aciklama={egitmen ? 'Öğrencilerden gelen randevu taleplerini onaylayın, açık hızlı randevu taleplerini kabul edin.' : 'Planlanan, tamamlanan ve iptal edilen 60 dakikalık birebir etütleriniz ve hızlı randevu talepleriniz.'}
        eylem={egitmen ? <Buton to="/egitmen/musaitlik" ikon={CalendarPlus} varyant="cerceve">Müsaitlik ekle</Buton> : <div className="flex flex-wrap gap-2"><Buton ikon={Zap} onClick={() => setHizliModal(true)}>Hızlı Randevu</Buton><Buton to="/ogrenci/egitmen-bul" varyant="cerceve" ikon={Search}>Eğitmen Bul</Buton></div>} />
      {egitmen && <UyariKutusu className="mb-5" baslik="İptal kuralı">Onaylanmış randevuları ders saatinden en az 6 saat önce iptal edebilirsiniz. Daha kısa sürede iptal gerekiyorsa öğrencinin kurum yöneticisiyle iletişime geçin.</UyariKutusu>}
      <Sekmeler etiket="Etüt listesi" sekmeler={sekmeler} aktif={sekme} degistir={setSekme} />
      <div className="mt-5">
        {sekme === 'hizli' ? (
          hizliListe.hata ? <HataKutusu mesaj={hizliListe.hata} tekrar={hizliListe.yenile} />
            : hizliListe.yukleniyor ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((i) => <Iskelet key={i} className="h-44" />)}</div>
              : !talepler.length ? (
                <Kart><BosDurum ikon={Zap}
                  baslik={egitmen ? 'Şu anda açık hızlı randevu talebi yok' : 'Henüz hızlı randevu talebin yok'}
                  aciklama={egitmen ? 'Branş ve seviyenize uyan yeni talepler geldiğinde bildirim alacak ve burada görebileceksiniz.' : 'Her gün, her saat başı ve her branş için hızlı randevu talebi açabilirsin.'}
                  eylem={!egitmen ? <Buton ikon={Zap} onClick={() => setHizliModal(true)}>Hızlı Randevu Talebi Aç</Buton> : undefined} /></Kart>
              ) : egitmen ? (
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {(talepler as AcikHizliTalep[]).map((t) => (
                    <li key={t.talep_id}>
                      <Kart as="article" className="flex h-full flex-col gap-4 p-5">
                        <div className="flex items-start gap-3">
                          <Avatar harfler={t.ogrenci.bas_harfler} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-bold text-lacivert">{t.ogrenci.gorunen_ad}</p>
                            <p className="text-sm text-soluk">{t.brans_adi} · {t.sinav_turu}{t.ogrenci.sinif ? ` · ${t.ogrenci.sinif}` : ''}</p>
                          </div>
                          <Rozet ton="uyari" ikon={Zap}>Açık talep</Rozet>
                        </div>
                        <dl className="grid grid-cols-2 gap-2 rounded-xl bg-zemin p-3 text-sm">
                          <div><dt className="text-xs text-soluk">Tarih ve saat</dt><dd className="font-semibold text-metin">{tarihSaat(t.baslangic_zamani)}</dd></div>
                          <div><dt className="text-xs text-soluk">Süre</dt><dd className="font-semibold text-metin">{saat(t.baslangic_zamani)}–{saat(t.bitis_zamani)} ({t.sure_dakika} dk)</dd></div>
                        </dl>
                        {t.cakisma_var && <UyariKutusu ton="uyari">Bu saatte başka bir etüdünüz bulunuyor.</UyariKutusu>}
                        <Buton
                          className="mt-auto"
                          varyant="birincil"
                          ikon={Check}
                          disabled={t.cakisma_var}
                          yukleniyor={talepIslem === t.talep_id}
                          onClick={() => talepKabul(t.talep_id)}
                        >
                          Kabul Et ve Odayı Oluştur
                        </Buton>
                      </Kart>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {(talepler as HizliRandevuTalebi[]).map((t) => {
                    const dr = TALEP_DURUMU[t.durum];
                    return (
                      <li key={t.talep_id}>
                        <Kart as="article" className="flex h-full flex-col gap-4 p-5">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-bold text-lacivert">{t.brans_adi}</p>
                              <p className="text-sm text-soluk">{t.sinav_turu} · 60 dakika</p>
                            </div>
                            <Rozet ton={dr.ton}>{dr.etiket}</Rozet>
                          </div>
                          <div className="flex items-center gap-2 rounded-xl bg-zemin p-3 text-sm font-medium text-metin">
                            <Clock className="h-4 w-4 shrink-0 text-birincil" aria-hidden />
                            <span>{tarihSaat(t.baslangic_zamani)} ({saat(t.baslangic_zamani)}–{saat(t.bitis_zamani)})</span>
                          </div>
                          {t.egitmen && <p className="text-sm text-soluk">Eğitmen: <strong className="text-metin">{t.egitmen.gorunen_ad}</strong></p>}
                          {t.iptal_nedeni && <p className="text-xs text-hata-metin">Neden: {t.iptal_nedeni}</p>}
                          {t.durum === 'beklemede' && <p className="text-xs text-soluk">Eğitmen kabul edene kadar etüt odası açılmaz.</p>}
                          <div className="mt-auto flex flex-wrap gap-2">
                            {t.iptal_edilebilir && (
                              <Buton varyant="cerceve" ikon={X} yukleniyor={talepIslem === t.talep_id} onClick={() => talepIptal(t.talep_id)}>
                                Talebi iptal et
                              </Buton>
                            )}
                            {t.durum === 'kabul_edildi' && t.oturum_id && (
                              <Buton varyant="ikincil" onClick={() => setSekme('yaklasan')}>Etüt programında gör</Buton>
                            )}
                          </div>
                        </Kart>
                      </li>
                    );
                  })}
                </ul>
              )
        ) : hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((i) => <Iskelet key={i} className="h-56" />)}</div>
        ) : !liste.length ? (
          <Kart><BosDurum ikon={CalendarDays} baslik={{ yaklasan: 'Yaklaşan etüt yok', bekleyen: 'Onay bekleyen randevu yok', hizli: 'Talep yok', gecmis: 'Henüz tamamlanan etüt yok', iptal: 'İptal edilen etüt yok' }[sekme]}
            aciklama={sekme === 'yaklasan' && !egitmen ? 'Eğitmen Bul sayfasından veya Hızlı Randevu ile 60 dakikalık birebir etüt planlayabilirsin.' : sekme === 'bekleyen' ? 'Öğrenciler müsait dilimlerinizden randevu aldığında burada görünür.' : undefined}
            eylem={sekme === 'yaklasan' && !egitmen ? <div className="flex flex-wrap justify-center gap-2"><Buton ikon={Zap} onClick={() => setHizliModal(true)}>Hızlı Randevu</Buton><Buton to="/ogrenci/egitmen-bul" varyant="cerceve" ikon={Search}>Eğitmen Bul</Buton></div> : undefined} /></Kart>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {liste.map((o) => (
              <li key={o.oturum_id}>
                <EtutKarti o={o} eylemler={<>
                  {egitmen && o.oturum_durumu === 'beklemede' && <Buton varyant="birincil" ikon={Check} yukleniyor={islem === o.oturum_id} onClick={() => onayla(o)}>Onayla</Buton>}
                  {['beklemede', 'onaylandi'].includes(o.oturum_durumu) && (
                    <Buton varyant="cerceve" ikon={X} disabled={!o.iptal_edilebilir} title={!o.iptal_edilebilir && o.egitmen_iptal_siniri ? `İptal süresi ${tarihSaat(o.egitmen_iptal_siniri)} itibarıyla doldu` : undefined}
                      onClick={() => { setIptal(o); setNeden(''); setNedenHata(''); }}>{egitmen && o.oturum_durumu === 'beklemede' ? 'Reddet' : 'İptal et'}</Buton>)}
                  {o.oturum_durumu === 'tamamlandi' && (o.degerlendirdim
                    ? <Rozet ton="basari" ikon={Star}>Değerlendirildi</Rozet>
                    : <Buton varyant="ikincil" ikon={Star} onClick={() => setDegerlendir(o)}>Değerlendir</Buton>)}
                </>} />
                {egitmen && o.oturum_durumu === 'onaylandi' && o.egitmen_iptal_siniri && o.iptal_edilebilir && (
                  <p className="mt-2 px-1 text-xs text-soluk">Son iptal zamanı: {tarihSaat(o.egitmen_iptal_siniri)}</p>)}
                {o.oturum_durumu === 'tamamlandi' && o.gerceklesen_dakika != null && <p className="mt-2 px-1 text-xs text-soluk">Gerçekleşen süre: {o.gerceklesen_dakika} dakika</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <OnayPenceresi acik={!!iptal} kapat={() => setIptal(null)} onayla={iptalEt} tehlike yukleniyor={islem === iptal?.oturum_id}
        baslik={egitmen && iptal?.oturum_durumu === 'beklemede' ? 'Randevu talebini reddet' : 'Randevuyu iptal et'} onayMetni="İptal et"
        mesaj={iptal ? `${iptal.brans_adi} – ${tarihSaat(iptal.planlanan_baslangic)} etüdü iptal edilecek ve karşı tarafa bildirim gönderilecek.` : ''}>
        <MetinAlani etiket="İptal nedeni" zorunlu rows={3} maxLength={300} value={neden} onChange={(e) => { setNeden(e.target.value); setNedenHata(''); }} hata={nedenHata} />
      </OnayPenceresi>
      {degerlendir && <DegerlendirmeModal oturumId={degerlendir.oturum_id} karsiTaraf={degerlendir.karsi_taraf.gorunen_ad} kapat={() => setDegerlendir(null)} tamamlandi={yenile} />}
      {hizliModal && <HizliRandevuModal kapat={() => setHizliModal(false)} tamamlandi={() => { hizliListe.yenile(); setSekme('hizli'); }} />}
    </div>
  );
}
