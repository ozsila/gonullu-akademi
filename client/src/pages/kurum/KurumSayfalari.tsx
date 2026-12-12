import { Fragment, useState } from 'react';
import {
  Users, UserCheck, GraduationCap, ClipboardCheck, CalendarClock, Radio, BookOpen, Truck, Eye, FileText, ShieldAlert, Target, Star,
  Check, X, MessageSquare, PauseCircle, PlayCircle, Pencil, LogIn, Lock, Info,
} from 'lucide-react';
import {
  Avatar, Buton, Kart, Rozet, SayfaBasligi, Sekmeler, IstatistikKarti, BosDurum, HataKutusu, Iskelet, Modal, OnayPenceresi,
  MetinAlani, Secim, Girdi, OnayKutusu, UyariKutusu, CubukGrafik, IlerlemeCubugu, YildizGoster, cx,
} from '../../components/ui';
import { TahtaOnizleme } from '../../components/ortak/TahtaOnizleme';
import { useVeri } from '../../lib/useVeri';
import { api, ApiHatasi, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { useKimlik } from '../../context/Kimlik';
import { ayAdi, sureMetni, tarih, tarihSaat, goreceli, OTURUM_DURUMU, HESAP_DURUMU, DOGRULAMA, ILAN_DURUMU, TESLIMAT, KONDISYON, COZUM, BELGE_TURU, ROL_ADI } from '../../lib/bicim';
import type { Cizim } from '../../lib/tahta';

const SINIFLAR = ['5. Sınıf', '6. Sınıf', '7. Sınıf', '8. Sınıf', '9. Sınıf', '10. Sınıf', '11. Sınıf', '12. Sınıf', 'Mezun'];
const basHarf = (ad: string) => ad.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toLocaleUpperCase('tr-TR');
const maske = (ad: string) => { const p = ad.trim().split(/\s+/); return p.length < 2 ? ad : `${p.slice(0, -1).join(' ')} ${p[p.length - 1][0]}.`; };

/** Tablo kapsayıcısı: küçük ekranda yatay kaydırma */
function Tablo({ basliklar, children, etiket }: { basliklar: string[]; children: React.ReactNode; etiket: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm" aria-label={etiket}>
        <thead className="border-b border-kenar bg-zemin text-xs uppercase tracking-wide text-soluk">
          <tr>{basliklar.map((b) => <th key={b} scope="col" className="px-4 py-3 font-semibold">{b}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-kenar">{children}</tbody>
      </table>
    </div>
  );
}

// ======================================================================================= GENEL BAKIŞ
interface Ozet {
  toplam_ogrenci: number; bekleyen_ogrenci: number; aktif_egitmen: number; bekleyen_basvuru: number; gunluk_etut: number; devam_eden_etut: number;
  tamamlanan_etut: number; bekleyen_kitap_talebi: number; bekleyen_kitap_ilani: number;
  yaklasan: { oturum_id: number; oturum_durumu: string; brans_adi: string; baslangic_zamani: string; ogrenci: string; egitmen: string }[];
}
interface Metrik {
  etut_hedefi: { hedef_dakika: number; ogrenciler: { kullanici_id: number; ogrenci: string; sinav_turu: string; dakika: number; hedefe_ulasti: boolean }[]; hedefe_ulasan: number; toplam: number };
  aylik: { ay: string; ogrenci_basi_saat: number; memnuniyet: number | null }[];
  kitap_hedefi: { hedef: number; baslangic: string; platform_ilk6ay: number; kurum_toplam: number };
  memnuniyet_hedefi: { hedef: number; ortalama: number | null; adet: number };
}

export function GenelBakis() {
  const { kullanici } = useKimlik();
  const ozet = useVeri<Ozet>('/kurum/ozet');
  const m = useVeri<Metrik>('/kurum/metrikler');
  const o = ozet.veri;
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-lacivert sm:text-3xl">Genel Bakış</h1>
        <p className="text-soluk">{kullanici?.kurum?.kurum_adi} · {kullanici?.kurum?.il_ilce}</p>
      </div>
      {ozet.hata ? <HataKutusu mesaj={ozet.hata} tekrar={ozet.yenile} /> : !o ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Iskelet key={i} className="h-[104px]" />)}</div> : (
        <section aria-label="Kurum özeti" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <IstatistikKarti ikon={Users} etiket="Aktif öğrenci" deger={o.toplam_ogrenci} alt={o.bekleyen_ogrenci ? `${o.bekleyen_ogrenci} kayıt onay bekliyor` : 'Onay bekleyen kayıt yok'} />
          <IstatistikKarti ikon={GraduationCap} etiket="Doğrulanmış eğitmen" deger={o.aktif_egitmen} alt={`${o.bekleyen_basvuru} başvuru incelemede`} ton="lacivert" />
          <IstatistikKarti ikon={CalendarClock} etiket="Bugünkü etüt" deger={o.gunluk_etut} alt={`${o.devam_eden_etut} tanesi şu an devam ediyor`} ton="yesil" />
          <IstatistikKarti ikon={BookOpen} etiket="Bekleyen kitap işi" deger={o.bekleyen_kitap_talebi + o.bekleyen_kitap_ilani} alt={`${o.bekleyen_kitap_talebi} talep · ${o.bekleyen_kitap_ilani} ilan onayı`} ton="sari" />
        </section>
      )}
      {o && (o.bekleyen_ogrenci > 0 || o.bekleyen_basvuru > 0 || o.bekleyen_kitap_ilani > 0) && (
        <div className="flex flex-wrap gap-2">
          {o.bekleyen_ogrenci > 0 && <Buton to="/kurum/ogrenciler" varyant="ikincil" ikon={UserCheck}>{o.bekleyen_ogrenci} öğrenci kaydını incele</Buton>}
          {o.bekleyen_basvuru > 0 && <Buton to="/kurum/egitmen-basvurulari" varyant="ikincil" ikon={ClipboardCheck}>{o.bekleyen_basvuru} eğitmen başvurusunu incele</Buton>}
          {o.bekleyen_kitap_ilani > 0 && <Buton to="/kurum/kitap-talepleri" varyant="ikincil" ikon={BookOpen}>{o.bekleyen_kitap_ilani} kitap ilanını incele</Buton>}
        </div>
      )}

      <section aria-labelledby="hedef-baslik">
        <h2 id="hedef-baslik" className="mb-4 text-lg font-bold text-lacivert">Başarı ölçütleri</h2>
        {m.hata ? <HataKutusu mesaj={m.hata} tekrar={m.yenile} /> : !m.veri ? <Iskelet className="h-72" /> : (
          <div className="grid gap-6 xl:grid-cols-3">
            <Kart className="p-6">
              <h3 className="flex items-center gap-2 font-bold text-lacivert"><Target className="h-5 w-5 text-birincil" aria-hidden />Aylık 8 saat etüt</h3>
              <p className="mb-4 text-sm text-soluk">Bu ay hedefe ulaşan öğrenci: <strong className="text-metin">{m.veri.etut_hedefi.hedefe_ulasan} / {m.veri.etut_hedefi.toplam}</strong></p>
              <CubukGrafik baslik="Öğrenci başına aylık etüt saati" birim=" sa" hedef={8} yukseklik={170} veriler={m.veri.aylik.map((a) => ({ etiket: ayAdi(a.ay), deger: Number(a.ogrenci_basi_saat) }))} />
              <ul className="mt-5 max-h-48 space-y-2.5 overflow-y-auto pr-1">
                {m.veri.etut_hedefi.ogrenciler.map((s) => <li key={s.kullanici_id}><IlerlemeCubugu etiket={`${s.ogrenci} · ${s.sinav_turu} — ${sureMetni(s.dakika)}`} deger={s.dakika} hedef={480} /></li>)}
              </ul>
            </Kart>
            <Kart className="p-6">
              <h3 className="flex items-center gap-2 font-bold text-lacivert"><BookOpen className="h-5 w-5 text-birincil" aria-hidden />İlk 6 ayda 500 kitap</h3>
              <p className="mb-4 text-sm text-soluk">Platform genelinde teslim edilen kitap ({tarih(m.veri.kitap_hedefi.baslangic)} itibarıyla)</p>
              <p className="text-4xl font-extrabold text-lacivert">{m.veri.kitap_hedefi.platform_ilk6ay}<span className="text-lg font-semibold text-soluk"> / 500</span></p>
              <div className="mt-4"><IlerlemeCubugu etiket="Hedefe ilerleme" deger={m.veri.kitap_hedefi.platform_ilk6ay} hedef={500} /></div>
              <p className="mt-5 rounded-xl bg-zemin p-3 text-sm">Kurumunuzdaki öğrencilere teslim edilen: <strong>{m.veri.kitap_hedefi.kurum_toplam}</strong></p>
            </Kart>
            <Kart className="p-6">
              <h3 className="flex items-center gap-2 font-bold text-lacivert"><Star className="h-5 w-5 text-uyari" aria-hidden />Memnuniyet ≥ 4,5</h3>
              <p className="mb-4 text-sm text-soluk">Kurum öğrencilerinin etüt değerlendirmeleri ({m.veri.memnuniyet_hedefi.adet} değerlendirme)</p>
              <div className="flex items-center gap-3">
                <p className="text-4xl font-extrabold text-lacivert">{m.veri.memnuniyet_hedefi.ortalama != null ? Number(m.veri.memnuniyet_hedefi.ortalama).toFixed(2) : '—'}</p>
                {m.veri.memnuniyet_hedefi.ortalama != null && <YildizGoster puan={Number(m.veri.memnuniyet_hedefi.ortalama)} boyut="h-5 w-5" />}
              </div>
              {m.veri.memnuniyet_hedefi.ortalama != null && <Rozet className="mt-2" ton={Number(m.veri.memnuniyet_hedefi.ortalama) >= 4.5 ? 'basari' : 'uyari'}>{Number(m.veri.memnuniyet_hedefi.ortalama) >= 4.5 ? 'Hedef karşılanıyor' : 'Hedefin altında'}</Rozet>}
              <div className="mt-5"><CubukGrafik baslik="Aylık ortalama memnuniyet" hedef={4.5} yukseklik={150} veriler={m.veri.aylik.map((a) => ({ etiket: ayAdi(a.ay), deger: a.memnuniyet != null ? Number(a.memnuniyet) : 0 }))} /></div>
            </Kart>
          </div>
        )}
      </section>

      <section aria-labelledby="yaklasan-k-baslik">
        <div className="mb-3 flex items-center justify-between"><h2 id="yaklasan-k-baslik" className="text-lg font-bold text-lacivert">Yaklaşan ve devam eden etütler</h2><Buton to="/kurum/etutler" varyant="hayalet" boyut="sm">Etüt takibi</Buton></div>
        {!o ? <Iskelet className="h-40" /> : !o.yaklasan.length ? <Kart className="p-5 text-sm text-soluk">Planlanmış etüt yok.</Kart> : (
          <Kart className="overflow-hidden">
            <Tablo etiket="Yaklaşan etütler" basliklar={['Zaman', 'Öğrenci', 'Eğitmen', 'Branş', 'Durum', '']}>
              {o.yaklasan.map((e) => (
                <tr key={e.oturum_id}>
                  <td className="px-4 py-3 font-medium">{tarihSaat(e.baslangic_zamani)}</td><td className="px-4 py-3">{e.ogrenci}</td><td className="px-4 py-3">{e.egitmen}</td><td className="px-4 py-3">{e.brans_adi}</td>
                  <td className="px-4 py-3"><Rozet ton={OTURUM_DURUMU[e.oturum_durumu]?.ton}>{OTURUM_DURUMU[e.oturum_durumu]?.etiket}</Rozet></td>
                  <td className="px-4 py-3 text-right">{e.oturum_durumu === 'devam_ediyor' && <Buton to={`/etut/${e.oturum_id}`} boyut="sm" varyant="cerceve" ikon={Eye}>Gözlemle</Buton>}</td>
                </tr>
              ))}
            </Tablo>
          </Kart>
        )}
      </section>
    </div>
  );
}

// ======================================================================================= ÖĞRENCİ YÖNETİMİ
interface Ogrenci { kullanici_id: number; ad_soyad: string; eposta: string; hesap_durumu: string; olusturma_tarihi: string; son_giris: string | null; sinav_turu: string; sinif: string; tamamlanan_etut: number; toplam_dakika: number }

function OgrenciMesajlari({ ogrenci, kapat }: { ogrenci: Ogrenci; kapat: () => void }) {
  const { veri, yukleniyor, hata } = useVeri<{ mesajlar: { mesaj_id: number; icerik: string; olusturma_tarihi: string; gonderen_id: number; gonderen_ad: string; gonderen_rol: string }[] }>(`/kurum/ogrenciler/${ogrenci.kullanici_id}/mesajlar`);
  return (
    <Modal acik kapat={kapat} genislik="max-w-2xl" baslik={`${maske(ogrenci.ad_soyad)} – platform içi yazışmalar`} aciklama="Çocuk güvenliği denetimi için görüntülenir. Bu inceleme denetim kaydına işlenir.">
      {hata ? <HataKutusu mesaj={hata} /> : yukleniyor ? <Iskelet className="h-40" /> : !veri?.mesajlar.length ? <p className="py-6 text-center text-sm text-soluk">Yazışma bulunmuyor.</p> : (
        <ul className="max-h-[55vh] space-y-2 overflow-y-auto">
          {veri.mesajlar.map((m) => (
            <li key={m.mesaj_id} className={cx('rounded-xl p-3 text-sm', m.gonderen_id === ogrenci.kullanici_id ? 'bg-acikmavi' : 'bg-zemin')}>
              <p className="mb-1 flex justify-between gap-2 text-xs text-soluk"><span className="font-semibold text-metin">{m.gonderen_ad} · {ROL_ADI[m.gonderen_rol]}</span><span>{tarihSaat(m.olusturma_tarihi)}</span></p>
              <p className="whitespace-pre-wrap break-words">{m.icerik}</p>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function OgrenciDuzenle({ ogrenci, kapat, tamamlandi }: { ogrenci: Ogrenci; kapat: () => void; tamamlandi: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ ad_soyad: ogrenci.ad_soyad, sinav_turu: ogrenci.sinav_turu, sinif: ogrenci.sinif });
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [y, setY] = useState(false);
  const kaydet = async () => {
    setY(true);
    try { toast.basari((await api<{ mesaj: string }>(`/kurum/ogrenciler/${ogrenci.kullanici_id}`, { method: 'PATCH', govde: f })).mesaj); tamamlandi(); kapat(); }
    catch (e) { if (e instanceof ApiHatasi && e.alanlar) setHatalar(e.alanlar); toast.hata(hataMesaji(e)); } finally { setY(false); }
  };
  return (
    <Modal acik kapat={kapat} baslik="Öğrenci bilgilerini düzenle" altBilgi={<><Buton varyant="cerceve" onClick={kapat}>Vazgeç</Buton><Buton yukleniyor={y} onClick={kaydet}>Kaydet</Buton></>}>
      <div className="space-y-4">
        <Girdi etiket="Ad soyad" value={f.ad_soyad} onChange={(e) => setF({ ...f, ad_soyad: e.target.value })} hata={hatalar.ad_soyad} ipucu="Diğer kullanıcılara yalnızca soyadının baş harfi gösterilir." />
        <div className="grid gap-4 sm:grid-cols-2">
          <Secim etiket="Sınav türü" value={f.sinav_turu} onChange={(e) => setF({ ...f, sinav_turu: e.target.value })} secenekler={['LGS', 'TYT', 'AYT']} hata={hatalar.sinav_turu} />
          <Secim etiket="Sınıf" value={f.sinif} onChange={(e) => setF({ ...f, sinif: e.target.value })} secenekler={SINIFLAR} hata={hatalar.sinif} />
        </div>
      </div>
    </Modal>
  );
}

export function OgrenciYonetimi() {
  const toast = useToast();
  const [durum, setDurum] = useState<'' | 'beklemede' | 'aktif' | 'pasif' | 'reddedildi'>('');
  const { veri, yukleniyor, hata, yenile } = useVeri<{ ogrenciler: Ogrenci[] }>(`/kurum/ogrenciler${durum ? `?durum=${durum}` : ''}`);
  const [islem, setIslem] = useState<{ o: Ogrenci; durum: 'aktif' | 'pasif' | 'reddedildi' } | null>(null);
  const [y, setY] = useState(false);
  const [mesaj, setMesaj] = useState<Ogrenci | null>(null);
  const [duzenle, setDuzenle] = useState<Ogrenci | null>(null);
  const uygula = async () => {
    if (!islem) return;
    setY(true);
    try { toast.basari((await api<{ mesaj: string }>(`/kurum/ogrenciler/${islem.o.kullanici_id}`, { method: 'PATCH', govde: { hesap_durumu: islem.durum } })).mesaj); setIslem(null); yenile(); }
    catch (e) { toast.hata(hataMesaji(e)); } finally { setY(false); }
  };
  const ISLEM_METNI = { aktif: 'Hesabı onayla / etkinleştir', pasif: 'Hesabı askıya al', reddedildi: 'Kaydı reddet' };
  return (
    <div>
      <SayfaBasligi baslik="Öğrenci Yönetimi" aciklama="Kurumunuza bağlı öğrenci kayıtlarını onaylayın, bilgilerini güncelleyin ve güvenliklerini takip edin." />
      <UyariKutusu className="mb-5"><span className="inline-flex gap-2"><Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Öğrenci kayıtlarını, yalnızca öğrencinin gerçekten kurumunuzda kaldığını doğruladıktan sonra onaylayın. Öğrencilerin telefon, T.C. kimlik ve açık adres bilgisi platformda tutulmaz.</span></UyariKutusu>
      <Sekmeler etiket="Hesap durumu" aktif={durum} degistir={setDurum} sekmeler={[{ id: '', etiket: 'Tümü' }, { id: 'beklemede', etiket: 'Onay bekleyen' }, { id: 'aktif', etiket: 'Aktif' }, { id: 'pasif', etiket: 'Askıda' }, { id: 'reddedildi', etiket: 'Reddedilen' }]} />
      <Kart className="mt-5 overflow-hidden">
        {hata ? <div className="p-5"><HataKutusu mesaj={hata} tekrar={yenile} /></div> : yukleniyor ? <Iskelet className="m-5 h-48" /> : !veri?.ogrenciler.length ? <BosDurum ikon={Users} baslik="Bu durumda öğrenci yok" /> : (
          <Tablo etiket="Öğrenciler" basliklar={['Öğrenci', 'Sınav / sınıf', 'Durum', 'Etüt', 'Son giriş', 'İşlemler']}>
            {veri.ogrenciler.map((o) => (
              <tr key={o.kullanici_id} className={o.hesap_durumu === 'beklemede' ? 'bg-[#FFFBF0]' : undefined}>
                <td className="px-4 py-3"><div className="flex items-center gap-3"><Avatar harfler={basHarf(o.ad_soyad)} boyut="sm" /><div><p className="font-semibold">{o.ad_soyad}</p><p className="text-xs text-soluk">{o.eposta} · Kayıt {tarih(o.olusturma_tarihi)}</p></div></div></td>
                <td className="px-4 py-3">{o.sinav_turu} · {o.sinif}</td>
                <td className="px-4 py-3"><Rozet ton={HESAP_DURUMU[o.hesap_durumu]?.ton}>{HESAP_DURUMU[o.hesap_durumu]?.etiket}</Rozet></td>
                <td className="px-4 py-3">{o.tamamlanan_etut} · {sureMetni(o.toplam_dakika)}</td>
                <td className="px-4 py-3 text-soluk">{o.son_giris ? goreceli(o.son_giris) : '—'}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {o.hesap_durumu === 'beklemede' && <><Buton boyut="sm" varyant="basari" ikon={Check} onClick={() => setIslem({ o, durum: 'aktif' })}>Onayla</Buton><Buton boyut="sm" varyant="cerceve" ikon={X} onClick={() => setIslem({ o, durum: 'reddedildi' })}>Reddet</Buton></>}
                    {o.hesap_durumu === 'aktif' && <Buton boyut="sm" varyant="cerceve" ikon={PauseCircle} onClick={() => setIslem({ o, durum: 'pasif' })}>Askıya al</Buton>}
                    {['pasif', 'reddedildi'].includes(o.hesap_durumu) && <Buton boyut="sm" varyant="cerceve" ikon={PlayCircle} onClick={() => setIslem({ o, durum: 'aktif' })}>Etkinleştir</Buton>}
                    <Buton boyut="sm" varyant="hayalet" ikon={Pencil} onClick={() => setDuzenle(o)} aria-label={`${o.ad_soyad} bilgilerini düzenle`} />
                    <Buton boyut="sm" varyant="hayalet" ikon={MessageSquare} onClick={() => setMesaj(o)} aria-label={`${o.ad_soyad} yazışmalarını incele`} />
                  </div>
                </td>
              </tr>
            ))}
          </Tablo>
        )}
      </Kart>
      <OnayPenceresi acik={!!islem} kapat={() => setIslem(null)} onayla={uygula} yukleniyor={y} tehlike={islem?.durum !== 'aktif'} baslik={islem ? ISLEM_METNI[islem.durum] : ''} onayMetni={islem ? ISLEM_METNI[islem.durum] : ''}
        mesaj={islem?.durum === 'aktif' ? `${islem.o.ad_soyad} adlı öğrencinin kurumunuzda kaldığını doğruladınız mı? Onaylandığında öğrenci giriş yapıp etüt planlayabilir.` : `${islem?.o.ad_soyad} adlı öğrencinin oturumları kapatılacak ve yaklaşan etütleri iptal edilecek.`} />
      {mesaj && <OgrenciMesajlari ogrenci={mesaj} kapat={() => setMesaj(null)} />}
      {duzenle && <OgrenciDuzenle ogrenci={duzenle} kapat={() => setDuzenle(null)} tamamlandi={yenile} />}
    </div>
  );
}

// ======================================================================================= EĞİTMEN BAŞVURULARI / YÖNETİMİ
interface Egitmen {
  kullanici_id: number; ad_soyad: string; eposta: string; hesap_durumu: string; olusturma_tarihi: string; son_giris: string | null;
  universite_kurum: string; uzmanlik_alani: string; belge_turu: string; haftalik_musaitlik: string | null; tanitim: string | null;
  belge_dogrulama: string; adli_sicil_durumu: string; inceleme_tarihi: string | null; inceleme_notu: string | null; inceleyen: string | null;
  branslar: string[] | null; seviyeler: string[] | null; tamamlanan_etut: number; ortalama_puan: number | null;
  belgeler?: { belge_id: number; belge_kategorisi: string; mime_turu: string; boyut_bayt: number; yukleme_tarihi: string }[];
}
const BELGE_KAT: Record<string, string> = { kimlik_belgesi: 'Öğrenci / öğretmen / akademisyen belgesi', adli_sicil: 'Adli sicil kaydı' };

function EgitmenDetay({ id, kapat, tamamlandi }: { id: number; kapat: () => void; tamamlandi: () => void }) {
  const toast = useToast();
  const { veri, yukleniyor, hata } = useVeri<{ egitmen: Egitmen }>(`/kurum/egitmenler/${id}`);
  const e = veri?.egitmen;
  const [belge, setBelge] = useState<string | null>(null);
  const [adli, setAdli] = useState<string | null>(null);
  const [not, setNot] = useState<string | null>(null);
  const [incelendi, setIncelendi] = useState<Set<number>>(new Set());
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [y, setY] = useState(false);
  const bd = belge ?? e?.belge_dogrulama ?? 'beklemede';
  const ad = adli ?? e?.adli_sicil_durumu ?? 'beklemede';
  const nt = not ?? e?.inceleme_notu ?? '';
  const tumBelgelerIncelendi = !!e?.belgeler?.length && e.belgeler.every((b) => incelendi.has(b.belge_id));
  const dogrulamaIstiyor = bd === 'dogrulandi' || ad === 'dogrulandi';

  const belgeAc = (belgeId: number) => { window.open(`/api/kurum/belgeler/${belgeId}`, '_blank', 'noopener'); setIncelendi(new Set(incelendi).add(belgeId)); };
  const kaydet = async () => {
    if (dogrulamaIstiyor && !tumBelgelerIncelendi) { setHatalar({ belgeler: 'Doğrulamadan önce tüm belgeleri açıp inceleyin.' }); return; }
    setY(true); setHatalar({});
    try { toast.basari((await api<{ mesaj: string }>(`/kurum/egitmenler/${id}/dogrulama`, { method: 'PATCH', govde: { belge_dogrulama: bd, adli_sicil_durumu: ad, not: nt } })).mesaj); tamamlandi(); kapat(); }
    catch (er) { if (er instanceof ApiHatasi && er.alanlar) setHatalar(er.alanlar); toast.hata(hataMesaji(er)); } finally { setY(false); }
  };
  const durumSecenek = Object.entries(DOGRULAMA).map(([d, x]) => ({ deger: d, etiket: x.etiket }));
  return (
    <Modal acik kapat={kapat} genislik="max-w-3xl" baslik="Eğitmen başvurusu" altBilgi={e && <><Buton varyant="cerceve" onClick={kapat}>Kapat</Buton><Buton yukleniyor={y} onClick={kaydet}>Kararı kaydet</Buton></>}>
      {hata ? <HataKutusu mesaj={hata} /> : yukleniyor || !e ? <Iskelet className="h-64" /> : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start gap-4">
            <Avatar harfler={basHarf(e.ad_soyad)} boyut="lg" />
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-bold text-lacivert">{e.ad_soyad}</h3>
              <p className="text-sm text-soluk">{e.eposta} · Başvuru: {tarih(e.olusturma_tarihi)}</p>
              <div className="mt-1"><Rozet ton={HESAP_DURUMU[e.hesap_durumu]?.ton}>{HESAP_DURUMU[e.hesap_durumu]?.etiket}</Rozet></div>
            </div>
          </div>
          <dl className="grid gap-3 rounded-xl bg-zemin p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-soluk">Üniversite / kurum</dt><dd className="font-semibold">{e.universite_kurum}</dd></div>
            <div><dt className="text-xs text-soluk">Uzmanlık alanı</dt><dd className="font-semibold">{e.uzmanlik_alani}</dd></div>
            <div><dt className="text-xs text-soluk">Belge türü</dt><dd className="font-semibold">{BELGE_TURU[e.belge_turu] || e.belge_turu}</dd></div>
            <div><dt className="text-xs text-soluk">Branşlar / seviyeler</dt><dd className="font-semibold">{(e.branslar || []).join(', ')} · {(e.seviyeler || []).join(', ')}</dd></div>
            {e.haftalik_musaitlik && <div className="sm:col-span-2"><dt className="text-xs text-soluk">Haftalık müsaitlik</dt><dd>{e.haftalik_musaitlik}</dd></div>}
            {e.tanitim && <div className="sm:col-span-2"><dt className="text-xs text-soluk">Tanıtım</dt><dd>{e.tanitim}</dd></div>}
          </dl>
          <div>
            <h4 className="mb-2 font-bold text-lacivert">Yüklenen belgeler</h4>
            <ul className="space-y-2">
              {(e.belgeler || []).map((b) => (
                <li key={b.belge_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-kenar p-3 text-sm">
                  <span className="flex items-center gap-2"><FileText className="h-4 w-4 text-birincil" aria-hidden />{BELGE_KAT[b.belge_kategorisi] || b.belge_kategorisi} <span className="text-xs text-soluk">({Math.round(b.boyut_bayt / 1024)} KB)</span></span>
                  <span className="flex items-center gap-2">{incelendi.has(b.belge_id) && <Rozet ton="basari" ikon={Check}>İncelendi</Rozet>}<Buton boyut="sm" varyant="cerceve" ikon={Eye} onClick={() => belgeAc(b.belge_id)}>Belgeyi aç</Buton></span>
                </li>
              ))}
            </ul>
            {hatalar.belgeler && <p className="mt-2 text-sm text-hata-metin" role="alert">{hatalar.belgeler}</p>}
            <p className="mt-2 text-xs text-soluk">Belgeler yalnızca yetkili kurum yöneticilerine gösterilir; her görüntüleme denetim kaydına işlenir. Adli sicil kaydının e-Devlet barkodunu resmi doğrulama ekranından kontrol edin.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Secim etiket="Belge doğrulaması" value={bd} onChange={(x) => setBelge(x.target.value)} secenekler={durumSecenek} />
            <Secim etiket="Adli sicil kaydı" value={ad} onChange={(x) => setAdli(x.target.value)} secenekler={durumSecenek} />
          </div>
          <MetinAlani etiket="İnceleme notu" rows={3} value={nt} onChange={(x) => setNot(x.target.value)} hata={hatalar.not} ipucu="Reddederken gerekçe zorunludur; gerekçe eğitmene e-postayla iletilir." />
          {e.inceleyen && <p className="text-xs text-soluk">Son inceleme: {e.inceleyen} · {e.inceleme_tarihi && tarihSaat(e.inceleme_tarihi)}</p>}
          <UyariKutusu ton="uyari">Hesap yalnızca belge ve adli sicil doğrulamasının ikisi de “Doğrulandı” olduğunda etkinleşir.</UyariKutusu>
        </div>
      )}
    </Modal>
  );
}

function EgitmenListesi({ basvuru }: { basvuru: boolean }) {
  const toast = useToast();
  const [durum, setDurum] = useState<string>(basvuru ? 'beklemede' : 'aktif');
  const { veri, yukleniyor, hata, yenile } = useVeri<{ egitmenler: Egitmen[] }>(`/kurum/egitmenler${durum ? `?durum=${durum}` : ''}`);
  const [detay, setDetay] = useState<number | null>(null);
  const [askiya, setAskiya] = useState<{ e: Egitmen; durum: 'aktif' | 'pasif' } | null>(null);
  const [gerekce, setGerekce] = useState('');
  const [gHata, setGHata] = useState('');
  const [y, setY] = useState(false);
  const durumUygula = async () => {
    if (!askiya) return;
    if (gerekce.trim().length < 3) { setGHata('Gerekçe en az 3 karakter olmalıdır.'); return; }
    setY(true);
    try { toast.basari((await api<{ mesaj: string }>(`/kurum/egitmenler/${askiya.e.kullanici_id}/durum`, { method: 'PATCH', govde: { hesap_durumu: askiya.durum, not: gerekce } })).mesaj); setAskiya(null); yenile(); }
    catch (er) { setGHata(hataMesaji(er)); } finally { setY(false); }
  };
  const sekmeler = basvuru
    ? [{ id: 'beklemede', etiket: 'İncelemede' }, { id: 'reddedildi', etiket: 'Reddedilen' }]
    : [{ id: 'aktif', etiket: 'Aktif' }, { id: 'pasif', etiket: 'Askıda' }, { id: '', etiket: 'Tümü' }];
  return (
    <div>
      <SayfaBasligi baslik={basvuru ? 'Eğitmen Başvuruları' : 'Eğitmen Yönetimi'} aciklama={basvuru ? 'Gönüllü eğitmen adaylarının belge ve adli sicil kayıtlarını inceleyin. Doğrulama tamamlanmadan hesap etkinleşmez.' : 'Doğrulanmış gönüllü eğitmenlerin performansını izleyin; gerekirse hesabı askıya alın.'} />
      <Sekmeler etiket="Eğitmen durumu" aktif={durum} degistir={setDurum} sekmeler={sekmeler} />
      <Kart className="mt-5 overflow-hidden">
        {hata ? <div className="p-5"><HataKutusu mesaj={hata} tekrar={yenile} /></div> : yukleniyor ? <Iskelet className="m-5 h-48" /> : !veri?.egitmenler.length ? <BosDurum ikon={GraduationCap} baslik={basvuru ? 'İncelenecek başvuru yok' : 'Bu durumda eğitmen yok'} /> : (
          <Tablo etiket="Eğitmenler" basliklar={['Eğitmen', 'Branşlar', 'Belge', 'Adli sicil', basvuru ? 'Başvuru' : 'Etüt / puan', 'İşlemler']}>
            {veri.egitmenler.map((e) => (
              <tr key={e.kullanici_id}>
                <td className="px-4 py-3"><div className="flex items-center gap-3"><Avatar harfler={basHarf(e.ad_soyad)} boyut="sm" /><div><p className="font-semibold">{e.ad_soyad}</p><p className="text-xs text-soluk">{e.universite_kurum}</p></div></div></td>
                <td className="px-4 py-3 text-xs">{(e.branslar || []).join(', ')}<br /><span className="text-soluk">{(e.seviyeler || []).join(' · ')}</span></td>
                <td className="px-4 py-3"><Rozet ton={DOGRULAMA[e.belge_dogrulama]?.ton}>{DOGRULAMA[e.belge_dogrulama]?.etiket}</Rozet></td>
                <td className="px-4 py-3"><Rozet ton={DOGRULAMA[e.adli_sicil_durumu]?.ton}>{DOGRULAMA[e.adli_sicil_durumu]?.etiket}</Rozet></td>
                <td className="px-4 py-3">{basvuru ? tarih(e.olusturma_tarihi) : <span className="flex items-center gap-2">{e.tamamlanan_etut} etüt {e.ortalama_puan != null && <><Star className="h-4 w-4 fill-uyari text-uyari" aria-hidden />{Number(e.ortalama_puan).toFixed(2)}</>}</span>}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    <Buton boyut="sm" varyant={basvuru ? 'birincil' : 'cerceve'} ikon={ClipboardCheck} onClick={() => setDetay(e.kullanici_id)}>{basvuru ? 'İncele' : 'Ayrıntı'}</Buton>
                    {!basvuru && e.hesap_durumu === 'aktif' && <Buton boyut="sm" varyant="cerceve" ikon={PauseCircle} onClick={() => { setAskiya({ e, durum: 'pasif' }); setGerekce(''); setGHata(''); }}>Askıya al</Buton>}
                    {!basvuru && e.hesap_durumu === 'pasif' && <Buton boyut="sm" varyant="cerceve" ikon={PlayCircle} onClick={() => { setAskiya({ e, durum: 'aktif' }); setGerekce(''); setGHata(''); }}>Etkinleştir</Buton>}
                  </div>
                </td>
              </tr>
            ))}
          </Tablo>
        )}
      </Kart>
      {detay && <EgitmenDetay id={detay} kapat={() => setDetay(null)} tamamlandi={yenile} />}
      <OnayPenceresi acik={!!askiya} kapat={() => setAskiya(null)} onayla={durumUygula} yukleniyor={y} tehlike={askiya?.durum === 'pasif'}
        baslik={askiya?.durum === 'pasif' ? 'Eğitmeni askıya al' : 'Eğitmeni etkinleştir'} onayMetni={askiya?.durum === 'pasif' ? 'Askıya al' : 'Etkinleştir'}
        mesaj={askiya?.durum === 'pasif' ? `${askiya.e.ad_soyad} adlı eğitmenin oturumu kapatılacak ve yaklaşan tüm etütleri iptal edilerek öğrencilere bildirilecek.` : `${askiya?.e.ad_soyad} adlı eğitmen yeniden randevu alabilecek.`}>
        <MetinAlani etiket="Gerekçe" zorunlu rows={2} value={gerekce} onChange={(x) => { setGerekce(x.target.value); setGHata(''); }} hata={gHata} />
      </OnayPenceresi>
    </div>
  );
}
export const EgitmenBasvurulari = () => <EgitmenListesi basvuru />;
export const EgitmenYonetimi = () => <EgitmenListesi basvuru={false} />;

// ======================================================================================= ETÜT TAKİBİ
interface Etut { oturum_id: number; oturum_durumu: string; baslama_zamani: string | null; bitis_zamani: string | null; iptal_nedeni: string | null; brans_adi: string; baslangic_zamani: string; ogrenci: string; egitmen: string; sinav_turu: string; sohbet_mesaji: number; tahta_kaydi_var: boolean }

function EtutDetay({ id, kapat }: { id: number; kapat: () => void }) {
  const { veri, yukleniyor, hata } = useVeri<{
    etut: { oturum_id: number; oturum_durumu: string; brans_adi: string; baslangic_zamani: string; baslama_zamani: string | null; bitis_zamani: string | null; iptal_nedeni: string | null; ogrenci: string; egitmen: string };
    sohbet: { mesaj_id: number; icerik: string; olusturma_tarihi: string; gonderen: string }[];
    degerlendirmeler: { puan: number; verimlilik: number; aciklama: string | null; degerlendiren: string }[];
    tahta: { cizimler: Cizim[] } | null;
  }>(`/kurum/etutler/${id}`);
  return (
    <Modal acik kapat={kapat} genislik="max-w-4xl" baslik="Etüt kaydı" aciklama="Görüntü ve ses kaydı alınmaz. Saklanan kayıtlar: oturum süreleri, sohbet mesajları, beyaz tahta çizimleri ve değerlendirmeler. Bu inceleme denetim kaydına işlenir.">
      {hata ? <HataKutusu mesaj={hata} /> : yukleniyor || !veri ? <Iskelet className="h-64" /> : (
        <div className="space-y-5">
          <dl className="grid gap-3 rounded-xl bg-zemin p-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-soluk">Öğrenci / eğitmen</dt><dd className="font-semibold">{veri.etut.ogrenci} · {veri.etut.egitmen}</dd></div>
            <div><dt className="text-xs text-soluk">Branş · planlanan</dt><dd className="font-semibold">{veri.etut.brans_adi} · {tarihSaat(veri.etut.baslangic_zamani)}</dd></div>
            <div><dt className="text-xs text-soluk">Gerçekleşen</dt><dd className="font-semibold">{veri.etut.baslama_zamani ? `${tarihSaat(veri.etut.baslama_zamani)} → ${veri.etut.bitis_zamani ? tarihSaat(veri.etut.bitis_zamani) : 'devam ediyor'}` : '—'}</dd></div>
            {veri.etut.iptal_nedeni && <div className="sm:col-span-3"><dt className="text-xs text-soluk">İptal nedeni</dt><dd>{veri.etut.iptal_nedeni}</dd></div>}
          </dl>
          <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <section aria-label="Beyaz tahta kaydı"><h3 className="mb-2 font-bold text-lacivert">Beyaz tahta</h3>{veri.tahta?.cizimler.length ? <TahtaOnizleme cizimler={veri.tahta.cizimler} /> : <p className="rounded-xl border border-dashed border-kenar p-6 text-center text-sm text-soluk">Kaydedilmiş tahta çizimi yok.</p>}</section>
            <section aria-label="Sohbet kaydı">
              <h3 className="mb-2 font-bold text-lacivert">Sohbet ({veri.sohbet.length})</h3>
              {!veri.sohbet.length ? <p className="text-sm text-soluk">Sohbet mesajı yok.</p> : (
                <ul className="max-h-72 space-y-2 overflow-y-auto">{veri.sohbet.map((m) => <li key={m.mesaj_id} className="rounded-lg bg-zemin p-2.5 text-sm"><p className="text-xs text-soluk"><strong className="text-metin">{m.gonderen}</strong> · {tarihSaat(m.olusturma_tarihi)}</p><p className="break-words">{m.icerik}</p></li>)}</ul>
              )}
            </section>
          </div>
          {veri.degerlendirmeler.length > 0 && (
            <section aria-label="Değerlendirmeler"><h3 className="mb-2 font-bold text-lacivert">Değerlendirmeler</h3>
              <ul className="grid gap-2 sm:grid-cols-2">{veri.degerlendirmeler.map((d, i) => <li key={i} className="rounded-xl border border-kenar p-3 text-sm"><p className="flex items-center gap-2"><YildizGoster puan={d.puan} /> <span className="text-xs text-soluk">{d.degerlendiren} · verimlilik {d.verimlilik}/5</span></p>{d.aciklama && <p className="mt-1">“{d.aciklama}”</p>}</li>)}</ul>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}

export function EtutTakibi() {
  const toast = useToast();
  const [durum, setDurum] = useState('');
  const { veri, yukleniyor, hata, yenile } = useVeri<{ etutler: Etut[] }>(`/kurum/etutler${durum ? `?durum=${durum}` : ''}`);
  const [detay, setDetay] = useState<number | null>(null);
  const [iptal, setIptal] = useState<Etut | null>(null);
  const [neden, setNeden] = useState('');
  const [nHata, setNHata] = useState('');
  const [y, setY] = useState(false);
  const iptalEt = async () => {
    if (!iptal) return;
    if (neden.trim().length < 3) { setNHata('İptal nedeni en az 3 karakter olmalıdır.'); return; }
    setY(true);
    try { toast.basari((await api<{ mesaj: string }>(`/oturumlar/${iptal.oturum_id}/iptal`, { method: 'POST', govde: { neden } })).mesaj); setIptal(null); yenile(); }
    catch (e) { setNHata(hataMesaji(e)); } finally { setY(false); }
  };
  return (
    <div>
      <SayfaBasligi baslik="Etüt Takibi" aciklama="Kurumunuzdaki öğrencilerin etütlerini izleyin. Devam eden etütlere gözlemci olarak katılabilirsiniz; gözlemci olduğunuz katılımcılara gösterilir." />
      <Sekmeler etiket="Etüt durumu" aktif={durum} degistir={setDurum} sekmeler={[{ id: '', etiket: 'Tümü' }, { id: 'devam_ediyor', etiket: 'Devam eden' }, { id: 'onaylandi', etiket: 'Onaylı' }, { id: 'beklemede', etiket: 'Onay bekleyen' }, { id: 'tamamlandi', etiket: 'Tamamlanan' }, { id: 'iptal', etiket: 'İptal' }]} />
      <Kart className="mt-5 overflow-hidden">
        {hata ? <div className="p-5"><HataKutusu mesaj={hata} tekrar={yenile} /></div> : yukleniyor ? <Iskelet className="m-5 h-48" /> : !veri?.etutler.length ? <BosDurum ikon={CalendarClock} baslik="Etüt bulunamadı" /> : (
          <Tablo etiket="Etütler" basliklar={['Planlanan', 'Öğrenci', 'Eğitmen', 'Branş', 'Durum', 'Kayıt', 'İşlemler']}>
            {veri.etutler.map((e) => (
              <tr key={e.oturum_id}>
                <td className="px-4 py-3 font-medium">{tarihSaat(e.baslangic_zamani)}</td>
                <td className="px-4 py-3">{e.ogrenci} <span className="text-xs text-soluk">· {e.sinav_turu}</span></td>
                <td className="px-4 py-3">{e.egitmen}</td>
                <td className="px-4 py-3">{e.brans_adi}</td>
                <td className="px-4 py-3"><Rozet ton={OTURUM_DURUMU[e.oturum_durumu]?.ton} ikon={e.oturum_durumu === 'devam_ediyor' ? Radio : undefined}>{OTURUM_DURUMU[e.oturum_durumu]?.etiket}</Rozet></td>
                <td className="px-4 py-3 text-xs text-soluk">{e.sohbet_mesaji} mesaj{e.tahta_kaydi_var ? ' · tahta' : ''}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {e.oturum_durumu === 'devam_ediyor' && <Buton to={`/etut/${e.oturum_id}`} boyut="sm" ikon={Eye}>Gözlemle</Buton>}
                    {['tamamlandi', 'devam_ediyor', 'iptal'].includes(e.oturum_durumu) && <Buton boyut="sm" varyant="cerceve" ikon={FileText} onClick={() => setDetay(e.oturum_id)}>Kayıt</Buton>}
                    {['beklemede', 'onaylandi'].includes(e.oturum_durumu) && +new Date(e.baslangic_zamani) > Date.now() && <Buton boyut="sm" varyant="cerceve" ikon={X} onClick={() => { setIptal(e); setNeden(''); setNHata(''); }}>İptal</Buton>}
                  </div>
                </td>
              </tr>
            ))}
          </Tablo>
        )}
      </Kart>
      {detay && <EtutDetay id={detay} kapat={() => setDetay(null)} />}
      <OnayPenceresi acik={!!iptal} kapat={() => setIptal(null)} onayla={iptalEt} yukleniyor={y} tehlike baslik="Etüdü iptal et" onayMetni="İptal et" mesaj={`${iptal?.ogrenci} – ${iptal?.egitmen} etüdü iptal edilecek ve her iki tarafa bildirim gönderilecek.`}>
        <MetinAlani etiket="İptal nedeni" zorunlu rows={2} value={neden} onChange={(x) => { setNeden(x.target.value); setNHata(''); }} hata={nHata} />
      </OnayPenceresi>
    </div>
  );
}

// ======================================================================================= KİTAP İLANLARI + TALEPLER
interface Ilan { kitap_id: number; kitap_adi: string; sinif_sinav_turu: string; ders_adi: string; sinif: string; kondisyon_durumu: string; cozum_durumu: string; yayinevi: string | null; aciklama: string | null; ilan_durumu: string; olusturma_tarihi: string; bagisci_ad: string; inceleme_notu: string | null; gorseller: { tur: string; url: string }[] | null }

function IlanInceleme({ ilan, kapat, tamamlandi }: { ilan: Ilan; kapat: () => void; tamamlandi: () => void }) {
  const toast = useToast();
  const [teyit, setTeyit] = useState(false);
  const [not, setNot] = useState('');
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [y, setY] = useState<'' | 'onayla' | 'reddet'>('');
  const [buyuk, setBuyuk] = useState<string | null>(null);
  const karar = async (k: 'onayla' | 'reddet') => {
    setY(k); setHatalar({});
    try { toast.basari((await api<{ mesaj: string }>(`/kurum/kitap-ilanlari/${ilan.kitap_id}`, { method: 'PATCH', govde: { karar: k, not, kullanilabilirlik_onayi: teyit } })).mesaj); tamamlandi(); kapat(); }
    catch (e) { if (e instanceof ApiHatasi && e.alanlar) setHatalar(e.alanlar); toast.hata(hataMesaji(e)); } finally { setY(''); }
  };
  const bekliyor = ilan.ilan_durumu === 'onay_bekliyor';
  return (
    <Modal acik kapat={kapat} genislik="max-w-3xl" baslik={ilan.kitap_adi} aciklama={`${ilan.sinif_sinav_turu} · ${ilan.ders_adi} · ${ilan.sinif} · Bağışçı: ${ilan.bagisci_ad}`}
      altBilgi={bekliyor ? <><Buton varyant="cerceve" ikon={X} yukleniyor={y === 'reddet'} onClick={() => karar('reddet')}>Reddet</Buton><Buton varyant="basari" ikon={Check} yukleniyor={y === 'onayla'} onClick={() => karar('onayla')}>Onayla ve yayına al</Buton></> : <Buton varyant="cerceve" onClick={kapat}>Kapat</Buton>}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2"><Rozet ton={ILAN_DURUMU[ilan.ilan_durumu]?.ton}>{ILAN_DURUMU[ilan.ilan_durumu]?.etiket}</Rozet><Rozet ton="notr">{KONDISYON[ilan.kondisyon_durumu]}</Rozet><Rozet ton="notr">{COZUM[ilan.cozum_durumu]}</Rozet>{ilan.yayinevi && <Rozet ton="notr">{ilan.yayinevi}</Rozet>}</div>
        {ilan.aciklama && <p className="text-sm">{ilan.aciklama}</p>}
        <div>
          <h3 className="mb-2 text-sm font-bold text-lacivert">Fotoğraflar (kapak ve iç sayfalar)</h3>
          <ul className="flex flex-wrap gap-3">
            {(ilan.gorseller || []).map((g) => (
              <li key={g.url}><button type="button" onClick={() => setBuyuk(g.url)} className="block overflow-hidden rounded-lg border border-kenar focus-visible:outline focus-visible:outline-2 focus-visible:outline-birincil" aria-label={`${g.tur === 'kapak' ? 'Kapak' : 'İç sayfa'} fotoğrafını büyüt`}>
                <img src={g.url} alt="" className="h-32 w-24 object-cover" /><span className="block bg-zemin py-0.5 text-center text-[11px] text-soluk">{g.tur === 'kapak' ? 'Kapak' : 'İç sayfa'}</span>
              </button></li>
            ))}
          </ul>
          {buyuk && <div className="mt-3 rounded-xl border border-kenar bg-zemin p-2"><img src={buyuk} alt="Seçilen fotoğrafın büyük görünümü" className="mx-auto max-h-[50vh] rounded" /></div>}
        </div>
        {bekliyor && (<>
          <OnayKutusu checked={teyit} onChange={(e) => setTeyit(e.target.checked)} hata={hatalar.kullanilabilirlik_onayi} etiket="Fotoğrafları inceledim; kitap çözümsüz veya az çözülmüş ve öğrenciler için kullanılabilir durumda." />
          <MetinAlani etiket="İnceleme notu" rows={2} value={not} onChange={(e) => setNot(e.target.value)} hata={hatalar.not} ipucu="Reddederken gerekçe zorunludur ve bağışçıya iletilir." />
        </>)}
        {ilan.inceleme_notu && !bekliyor && <p className="rounded-lg bg-zemin p-3 text-sm"><strong>İnceleme notu:</strong> {ilan.inceleme_notu}</p>}
      </div>
    </Modal>
  );
}

function IlanOnaylari() {
  const [durum, setDurum] = useState('onay_bekliyor');
  const { veri, yukleniyor, hata, yenile } = useVeri<{ ilanlar: Ilan[] }>(`/kurum/kitap-ilanlari${durum ? `?durum=${durum}` : ''}`);
  const [secili, setSecili] = useState<Ilan | null>(null);
  return (
    <>
      <Sekmeler etiket="İlan durumu" aktif={durum} degistir={setDurum} sekmeler={[{ id: 'onay_bekliyor', etiket: 'Onay bekleyen' }, { id: 'yayinda', etiket: 'Yayında' }, { id: 'reddedildi', etiket: 'Reddedilen' }, { id: '', etiket: 'Tümü' }]} />
      <div className="mt-5">
        {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? <Iskelet className="h-48" /> : !veri?.ilanlar.length ? <Kart><BosDurum ikon={BookOpen} baslik="Bu durumda ilan yok" /></Kart> : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {veri.ilanlar.map((i) => {
              const kapak = i.gorseller?.find((g) => g.tur === 'kapak')?.url;
              return (
                <li key={i.kitap_id}>
                  <Kart className="flex gap-4 p-4">
                    <div className="h-32 w-24 shrink-0 overflow-hidden rounded-lg bg-acikmavi">{kapak && <img src={kapak} alt="" className="h-full w-full object-cover" />}</div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <Rozet ton={ILAN_DURUMU[i.ilan_durumu]?.ton} className="self-start">{ILAN_DURUMU[i.ilan_durumu]?.etiket}</Rozet>
                      <h3 className="mt-1.5 line-clamp-2 font-bold text-lacivert">{i.kitap_adi}</h3>
                      <p className="text-xs text-soluk">{i.sinif_sinav_turu} · {i.ders_adi} · {KONDISYON[i.kondisyon_durumu]}</p>
                      <p className="text-xs text-soluk">{i.bagisci_ad} · {tarih(i.olusturma_tarihi)}</p>
                      <Buton className="mt-auto self-start" boyut="sm" varyant={i.ilan_durumu === 'onay_bekliyor' ? 'birincil' : 'cerceve'} ikon={Eye} onClick={() => setSecili(i)}>{i.ilan_durumu === 'onay_bekliyor' ? 'İncele' : 'Görüntüle'}</Buton>
                    </div>
                  </Kart>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {secili && <IlanInceleme ilan={secili} kapat={() => setSecili(null)} tamamlandi={yenile} />}
    </>
  );
}

interface KurumTalep { talep_id: number; kitap_adi: string; ders_adi: string; sinif_sinav_turu: string; kapak: string | null; talep_tarihi: string; teslimat_durumu: string; ogrenci: string; ogrenci_notu: string | null; kurum_notu: string | null; teslimat_adresi: string | null; onerilen_adres: string; guncelleme_tarihi: string | null; bagisci: { ad_soyad: string; eposta: string; telefon: string | null }; sonraki_durumlar: string[] }

function TalepGuncelle({ t, durum, kapat, tamamlandi }: { t: KurumTalep; durum: string; kapat: () => void; tamamlandi: () => void }) {
  const toast = useToast();
  const [adres, setAdres] = useState(t.teslimat_adresi || t.onerilen_adres || '');
  const [not, setNot] = useState(t.kurum_notu || '');
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [y, setY] = useState(false);
  const kaydet = async () => {
    setY(true);
    try { toast.basari((await api<{ mesaj: string }>(`/talepler/${t.talep_id}/durum`, { method: 'PATCH', govde: { teslimat_durumu: durum, teslimat_adresi: durum === 'adres_onaylandi' ? adres : undefined, kurum_notu: not || undefined } })).mesaj); tamamlandi(); kapat(); }
    catch (e) { if (e instanceof ApiHatasi && e.alanlar) setHatalar(e.alanlar); toast.hata(hataMesaji(e)); } finally { setY(false); }
  };
  return (
    <Modal acik kapat={kapat} baslik={`“${TESLIMAT[durum]?.etiket}” olarak güncelle`} aciklama={`${t.kitap_adi} · ${t.ogrenci}`}
      altBilgi={<><Buton varyant="cerceve" onClick={kapat}>Vazgeç</Buton><Buton varyant={durum === 'reddedildi' ? 'tehlike' : 'birincil'} yukleniyor={y} onClick={kaydet}>Kaydet</Buton></>}>
      <div className="space-y-4">
        {durum === 'adres_onaylandi' && <MetinAlani etiket="Teslim noktası adresi (kurum adresi)" zorunlu rows={3} value={adres} onChange={(e) => setAdres(e.target.value)} hata={hatalar.teslimat_adresi} ipucu="Öğrencinin kişisel adresini değil, sevgi evi / kurum teslim noktasını yazın. Bu adres bağışçıya gösterilir." />}
        <MetinAlani etiket={durum === 'reddedildi' ? 'Ret gerekçesi (öğrenciye gösterilir)' : 'Kurum notu (öğrenciye gösterilir)'} rows={2} value={not} onChange={(e) => setNot(e.target.value)} hata={hatalar.kurum_notu} />
      </div>
    </Modal>
  );
}

function TalepListesi({ teslimat }: { teslimat: boolean }) {
  const [durum, setDurum] = useState(teslimat ? 'adres_onaylandi' : 'talep_alindi');
  const { veri, yukleniyor, hata, yenile } = useVeri<{ talepler: KurumTalep[] }>(`/talepler/kurum${durum ? `?durum=${durum}` : ''}`);
  const [islem, setIslem] = useState<{ t: KurumTalep; durum: string } | null>(null);
  const sekmeler = teslimat
    ? [{ id: 'adres_onaylandi', etiket: 'Gönderim bekleyen' }, { id: 'yolda', etiket: 'Yolda' }, { id: 'teslim_edildi', etiket: 'Teslim edildi' }]
    : [{ id: 'talep_alindi', etiket: 'Yeni talepler' }, { id: 'reddedildi', etiket: 'Reddedilen' }, { id: 'iptal', etiket: 'İptal edilen' }, { id: '', etiket: 'Tümü' }];
  return (
    <>
      <Sekmeler etiket="Talep durumu" aktif={durum} degistir={setDurum} sekmeler={sekmeler} />
      <div className="mt-5">
        {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? <Iskelet className="h-48" /> : !veri?.talepler.length ? <Kart><BosDurum ikon={teslimat ? Truck : BookOpen} baslik="Bu durumda talep yok" /></Kart> : (
          <ul className="space-y-3">
            {veri.talepler.map((t) => (
              <li key={t.talep_id}>
                <Kart className="flex flex-col gap-4 p-5 lg:flex-row">
                  <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-acikmavi">{t.kapak && <img src={t.kapak} alt="" className="h-full w-full object-cover" />}</div>
                  <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                    <div>
                      <h3 className="font-bold text-lacivert">{t.kitap_adi}</h3>
                      <p className="text-xs text-soluk">{t.sinif_sinav_turu} · {t.ders_adi} · Talep {tarih(t.talep_tarihi)}</p>
                      <p className="mt-1 text-sm">Öğrenci: <strong>{t.ogrenci}</strong></p>
                      {t.ogrenci_notu && <p className="mt-1 text-xs text-soluk">Öğrenci notu: “{t.ogrenci_notu}”</p>}
                      <Rozet className="mt-2" ton={TESLIMAT[t.teslimat_durumu]?.ton}>{TESLIMAT[t.teslimat_durumu]?.etiket}</Rozet>
                    </div>
                    <div className="rounded-xl bg-zemin p-3 text-sm">
                      <p className="text-xs font-semibold text-soluk">Bağışçı iletişimi (yalnızca koordinasyon için)</p>
                      <p className="font-semibold">{t.bagisci.ad_soyad}</p>
                      <p className="break-all text-xs">{t.bagisci.eposta}{t.bagisci.telefon ? ` · ${t.bagisci.telefon}` : ''}</p>
                      {t.teslimat_adresi && <p className="mt-2 text-xs"><strong>Teslim noktası:</strong> {t.teslimat_adresi}</p>}
                    </div>
                  </div>
                  {t.sonraki_durumlar.length > 0 && (
                    <div className="flex shrink-0 flex-wrap items-start gap-2 lg:w-48 lg:flex-col">
                      {t.sonraki_durumlar.map((d) => <Buton key={d} boyut="sm" tamGenislik varyant={d === 'reddedildi' ? 'cerceve' : 'birincil'} onClick={() => setIslem({ t, durum: d })}>{d === 'adres_onaylandi' ? 'Onayla ve adres belirle' : d === 'reddedildi' ? 'Reddet' : TESLIMAT[d]?.etiket}</Buton>)}
                    </div>
                  )}
                </Kart>
              </li>
            ))}
          </ul>
        )}
      </div>
      {islem && <TalepGuncelle t={islem.t} durum={islem.durum} kapat={() => setIslem(null)} tamamlandi={yenile} />}
    </>
  );
}

export function KitapTalepleri() {
  const [sekme, setSekme] = useState<'talepler' | 'ilanlar'>('talepler');
  return (
    <div>
      <SayfaBasligi baslik="Kitap Talepleri" aciklama="Öğrencilerinizin kitap taleplerini yönetin ve bağışçı ilanlarını fotoğraflar üzerinden kullanılabilirlik açısından denetleyin." />
      <div className="mb-5 flex gap-2" role="group" aria-label="Görünüm">
        <Buton varyant={sekme === 'talepler' ? 'birincil' : 'cerceve'} onClick={() => setSekme('talepler')} aria-pressed={sekme === 'talepler'}>Öğrenci talepleri</Buton>
        <Buton varyant={sekme === 'ilanlar' ? 'birincil' : 'cerceve'} onClick={() => setSekme('ilanlar')} aria-pressed={sekme === 'ilanlar'}>İlan onayları</Buton>
      </div>
      {sekme === 'talepler' ? <TalepListesi teslimat={false} /> : <IlanOnaylari />}
    </div>
  );
}

export function TeslimatYonetimi() {
  return (
    <div>
      <SayfaBasligi baslik="Teslimat Yönetimi" aciklama="Onaylanan taleplerin bağışçıdan kurum teslim noktasına ulaşmasını takip edin." />
      <UyariKutusu className="mb-5"><span className="inline-flex gap-2"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Platformda kargo entegrasyonu ve ödeme yoktur. Teslimat, bağışçı ile kurum arasında elden veya bağışçının tercih ettiği yöntemle yapılır; durumları burada güncelleyin.</span></UyariKutusu>
      <TalepListesi teslimat />
    </div>
  );
}

// ======================================================================================= GÜVENLİK VE DENETİM
interface DenetimKaydi { kayit_id: number; islem: string; hedef_turu: string | null; hedef_id: number | null; detay: any; ip_adresi: string | null; olusturma_tarihi: string; kullanici: string | null; rol_tipi: string | null }
const ISLEM_ADI: Record<string, string> = {
  giris: 'Başarılı giriş', giris_basarisiz: 'Başarısız giriş', mesaj_engellendi: 'Mesaj filtresi engeli', etut_gozlem: 'Etüt gözlemi', etut_kaydi_incelendi: 'Etüt kaydı incelendi',
  belge_goruntulendi: 'Belge görüntülendi', egitmen_dogrulama: 'Eğitmen doğrulama', egitmen_durum: 'Eğitmen durumu', ogrenci_guncellendi: 'Öğrenci güncellendi', ogrenci_mesajlari_incelendi: 'Öğrenci yazışmaları incelendi',
  randevu_olusturuldu: 'Randevu oluşturuldu', randevu_iptal: 'Randevu iptali', randevu_onaylandi: 'Randevu onayı', kitap_talebi: 'Kitap talebi', kitap_talebi_iptal: 'Kitap talebi iptali', kitap_teslimat_durumu: 'Teslimat durumu',
  kitap_ilani_inceleme: 'Kitap ilanı inceleme', degerlendirme: 'Değerlendirme', sifre_degistirildi: 'Şifre değişikliği', sifre_sifirlandi: 'Şifre sıfırlama', kayit_ogrenci: 'Öğrenci kaydı', etut_tamamlandi: 'Etüt tamamlandı', profil_guncellendi: 'Profil güncellendi',
};

export function GuvenlikDenetim() {
  const [islem, setIslem] = useState('');
  const [sayfa, setSayfa] = useState(1);
  const { veri, yukleniyor, hata, yenile } = useVeri<{ kayitlar: DenetimKaydi[]; ozet: { engellenen_mesaj_30g: number; basarisiz_giris_7g: number; devam_eden_etut: number }; saklama: { denetimGun: number; sohbetGun: number; bildirimGun: number } }>(`/kurum/denetim?sayfa=${sayfa}${islem ? `&islem=${islem}` : ''}`);
  const [acik, setAcik] = useState<number | null>(null);
  return (
    <div>
      <SayfaBasligi baslik="Güvenlik ve Denetim" aciklama="Kurumunuzla ilgili güvenlik olayları ve yönetim işlemlerinin değiştirilemez kayıtları." />
      {veri && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <IstatistikKarti ikon={ShieldAlert} etiket="Engellenen mesaj (30 gün)" deger={veri.ozet.engellenen_mesaj_30g} alt="Telefon, adres, sosyal medya paylaşım girişimi" ton="kirmizi" />
          <IstatistikKarti ikon={LogIn} etiket="Başarısız giriş (7 gün)" deger={veri.ozet.basarisiz_giris_7g} alt="Kurum kullanıcılarında" ton="sari" />
          <IstatistikKarti ikon={Radio} etiket="Devam eden etüt" deger={veri.ozet.devam_eden_etut} alt="Gözlemlenebilir" ton="yesil" />
        </div>
      )}
      <Kart className="mb-5 p-5">
        <h2 className="mb-2 font-bold text-lacivert">Uygulanan güvenlik önlemleri</h2>
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {['Şifreler Argon2id ile tek yönlü özetlenir', 'Oturumlar httpOnly, SameSite çerezli JWT ile yönetilir', 'Öğrenci soyadları yalnızca baş harfle gösterilir', 'Öğrenci telefon, T.C. kimlik ve ev adresi tutulmaz',
            'Mesajlarda telefon/adres/sosyal medya paylaşımı otomatik engellenir', 'Etütlerde görüntü/ses kaydı alınmaz; sohbet ve tahta saklanır', 'Eğitmen belgeleri herkese açık sunulmaz; görüntülemeler kaydedilir', 'Gözlemci katılımı katılımcılara gösterilir ve kaydedilir',
          ].map((m) => <li key={m} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-basari" aria-hidden />{m}</li>)}
        </ul>
        {veri && <p className="mt-3 text-xs text-soluk">Saklama süreleri (KVKK): denetim kayıtları {veri.saklama.denetimGun} gün, etüt sohbetleri {veri.saklama.sohbetGun} gün, bildirimler {veri.saklama.bildirimGun} gün. Süresi dolan kayıtlar otomatik silinir.</p>}
      </Kart>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-72"><Secim etiket="İşlem türü" value={islem} onChange={(e) => { setIslem(e.target.value); setSayfa(1); }} bosSecenek="Tüm işlemler" secenekler={Object.entries(ISLEM_ADI).map(([d, e]) => ({ deger: d, etiket: e }))} /></div>
      </div>
      <Kart className="overflow-hidden">
        {hata ? <div className="p-5"><HataKutusu mesaj={hata} tekrar={yenile} /></div> : yukleniyor ? <Iskelet className="m-5 h-48" /> : !veri?.kayitlar.length ? <BosDurum ikon={ShieldAlert} baslik="Kayıt bulunamadı" /> : (
          <Tablo etiket="Denetim kayıtları" basliklar={['Zaman', 'İşlem', 'Kullanıcı', 'Hedef', 'IP', '']}>
            {veri.kayitlar.map((k) => (<Fragment key={k.kayit_id}>
              <tr key={k.kayit_id} className={k.islem === 'mesaj_engellendi' ? 'bg-[#FDF2F2]' : undefined}>
                <td className="whitespace-nowrap px-4 py-3">{tarihSaat(k.olusturma_tarihi)}</td>
                <td className="px-4 py-3 font-medium">{ISLEM_ADI[k.islem] || k.islem}</td>
                <td className="px-4 py-3">{k.kullanici || '—'}{k.rol_tipi && <span className="block text-xs text-soluk">{ROL_ADI[k.rol_tipi]}</span>}</td>
                <td className="px-4 py-3 text-xs text-soluk">{k.hedef_turu ? `${k.hedef_turu} #${k.hedef_id}` : '—'}</td>
                <td className="px-4 py-3 text-xs text-soluk">{k.ip_adresi || '—'}</td>
                <td className="px-4 py-3 text-right">{k.detay && <Buton boyut="sm" varyant="hayalet" onClick={() => setAcik(acik === k.kayit_id ? null : k.kayit_id)} aria-expanded={acik === k.kayit_id}>Ayrıntı</Buton>}</td>
              </tr>
              {acik === k.kayit_id && <tr key={`${k.kayit_id}-d`}><td colSpan={6} className="bg-zemin px-4 py-3"><pre className="whitespace-pre-wrap break-words text-xs">{JSON.stringify(k.detay, null, 2)}</pre></td></tr>}
            </Fragment>))}
          </Tablo>
        )}
      </Kart>
      <div className="mt-4 flex justify-end gap-2">
        <Buton varyant="cerceve" boyut="sm" disabled={sayfa === 1} onClick={() => setSayfa(sayfa - 1)}>Önceki</Buton>
        <span className="self-center text-sm text-soluk">Sayfa {sayfa}</span>
        <Buton varyant="cerceve" boyut="sm" disabled={(veri?.kayitlar.length || 0) < 50} onClick={() => setSayfa(sayfa + 1)}>Sonraki</Buton>
      </div>
    </div>
  );
}
