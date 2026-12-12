import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookPlus, Pencil, Trash2, ImagePlus, BookOpen, Info } from 'lucide-react';
import { Buton, Kart, SayfaBasligi, Girdi, Secim, MetinAlani, Modal, OnayPenceresi, HataKutusu, Iskelet, Rozet, BosDurum, UyariKutusu, OnayKutusu, Sekmeler } from '../../components/ui';
import { useVeri } from '../../lib/useVeri';
import { api, ApiHatasi, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { ILAN_DURUMU, KONDISYON, COZUM, tarih } from '../../lib/bicim';
import type { Kitap } from '../../lib/tipler';
import type { BenimKitaplar } from '../../lib/bagisci';

const DERSLER = ['Matematik', 'Türkçe', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Edebiyat'];
const SINIFLAR = ['5. Sınıf', '6. Sınıf', '7. Sınıf', '8. Sınıf', '9. Sınıf', '10. Sınıf', '11. Sınıf', '12. Sınıf', 'Mezun'];
const IZINLI = ['image/jpeg', 'image/png', 'image/webp'];
const MAKS = 5 * 1024 * 1024;

function Onizleme({ dosyalar, mevcut }: { dosyalar: File[]; mevcut: string[] }) {
  const [url, setUrl] = useState<string[]>([]);
  useEffect(() => { const u = dosyalar.map((f) => URL.createObjectURL(f)); setUrl(u); return () => u.forEach(URL.revokeObjectURL); }, [dosyalar]);
  const liste = dosyalar.length ? url : mevcut;
  if (!liste.length) return null;
  return <div className="mt-2 flex flex-wrap gap-2">{liste.map((u, i) => <img key={u} src={u} alt={`Önizleme ${i + 1}`} className="h-20 w-16 rounded-lg border border-kenar object-cover" />)}</div>;
}

function IlanFormu({ kitap, kapat, tamamlandi }: { kitap: Kitap | null; kapat: () => void; tamamlandi: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({
    kitap_adi: kitap?.kitap_adi || '', ders_adi: kitap?.ders_adi || '', sinif_sinav_turu: kitap?.sinif_sinav_turu || '', sinif: kitap?.sinif || '',
    kondisyon_durumu: kitap?.kondisyon_durumu || '', cozum_durumu: kitap?.cozum_durumu || '', yayinevi: kitap?.yayinevi || '', aciklama: kitap?.aciklama || '',
  });
  const [kapak, setKapak] = useState<File[]>([]);
  const [ic, setIc] = useState<File[]>([]);
  const [beyan, setBeyan] = useState(false);
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [yukleniyor, setYukleniyor] = useState(false);
  const ayarla = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const dosyaKontrol = (liste: File[]) => liste.find((d) => !IZINLI.includes(d.type)) ? 'Yalnızca JPG, PNG veya WEBP görseller yüklenebilir.' : liste.find((d) => d.size > MAKS) ? 'Her görsel en fazla 5 MB olabilir.' : '';

  const gonder = async (e: FormEvent) => {
    e.preventDefault();
    const h: Record<string, string> = {};
    if (f.kitap_adi.trim().length < 3) h.kitap_adi = 'Kitap adı en az 3 karakter olmalıdır.';
    for (const k of ['ders_adi', 'sinif_sinav_turu', 'sinif', 'kondisyon_durumu', 'cozum_durumu'] as const) if (!f[k]) h[k] = 'Bu alan zorunludur.';
    if (!kitap && !kapak.length) h.kapak = 'Kapak fotoğrafı zorunludur.';
    if (!kitap && !ic.length) h.ic_sayfalar = 'En az bir iç sayfa fotoğrafı zorunludur.';
    if (ic.length > 5) h.ic_sayfalar = 'En fazla 5 iç sayfa fotoğrafı yükleyebilirsiniz.';
    const dk = dosyaKontrol(kapak); if (dk) h.kapak = dk;
    const di = dosyaKontrol(ic); if (di) h.ic_sayfalar = di;
    if (!beyan) h.beyan = 'Kitabın çözümsüz veya az çözülmüş olduğunu onaylamalısınız.';
    setHatalar(h);
    if (Object.keys(h).length) return;
    const form = new FormData();
    Object.entries(f).forEach(([k, v]) => form.append(k, v));
    if (kapak[0]) form.append('kapak', kapak[0]);
    ic.forEach((d) => form.append('ic_sayfalar', d));
    setYukleniyor(true);
    try {
      const r = await api<{ mesaj: string }>(kitap ? `/kitaplar/${kitap.kitap_id}` : '/kitaplar', { method: kitap ? 'PUT' : 'POST', form });
      toast.basari(r.mesaj); tamamlandi(); kapat();
    } catch (er) { if (er instanceof ApiHatasi && er.alanlar) setHatalar(er.alanlar); toast.hata(hataMesaji(er)); }
    finally { setYukleniyor(false); }
  };

  return (
    <Modal acik kapat={kapat} genislik="max-w-2xl" baslik={kitap ? 'İlanı düzenle' : 'Yeni kitap ilanı'} aciklama="İlanlar kurum yöneticisi tarafından fotoğraflar üzerinden kontrol edildikten sonra yayına alınır."
      altBilgi={<><Buton varyant="cerceve" onClick={kapat}>Vazgeç</Buton><Buton type="submit" form="ilan-formu" yukleniyor={yukleniyor}>{kitap ? 'Güncelle ve incelemeye gönder' : 'İlanı oluştur'}</Buton></>}>
      <form id="ilan-formu" onSubmit={gonder} noValidate className="space-y-4">
        <Girdi etiket="Kitap adı" zorunlu value={f.kitap_adi} onChange={ayarla('kitap_adi')} hata={hatalar.kitap_adi} maxLength={150} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Secim etiket="Sınav türü" zorunlu value={f.sinif_sinav_turu} onChange={ayarla('sinif_sinav_turu')} bosSecenek="Seçin" secenekler={['LGS', 'TYT', 'AYT']} hata={hatalar.sinif_sinav_turu} />
          <Secim etiket="Ders" zorunlu value={f.ders_adi} onChange={ayarla('ders_adi')} bosSecenek="Seçin" secenekler={DERSLER} hata={hatalar.ders_adi} />
          <Secim etiket="Sınıf düzeyi" zorunlu value={f.sinif} onChange={ayarla('sinif')} bosSecenek="Seçin" secenekler={SINIFLAR} hata={hatalar.sinif} />
          <Girdi etiket="Yayınevi" value={f.yayinevi} onChange={ayarla('yayinevi')} hata={hatalar.yayinevi} maxLength={100} />
          <Secim etiket="Kondisyon" zorunlu value={f.kondisyon_durumu} onChange={ayarla('kondisyon_durumu')} bosSecenek="Seçin" secenekler={Object.entries(KONDISYON).map(([d, e]) => ({ deger: d, etiket: e }))} hata={hatalar.kondisyon_durumu} />
          <Secim etiket="Çözüm durumu" zorunlu value={f.cozum_durumu} onChange={ayarla('cozum_durumu')} bosSecenek="Seçin" secenekler={Object.entries(COZUM).map(([d, e]) => ({ deger: d, etiket: e }))} hata={hatalar.cozum_durumu} ipucu="Çok çözülmüş kitaplar kabul edilmez." />
        </div>
        <MetinAlani etiket="Açıklama" rows={3} maxLength={600} value={f.aciklama} onChange={ayarla('aciklama')} hata={hatalar.aciklama} ipucu="Kişisel iletişim bilgisi eklemeyin." />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Girdi etiket={`Kapak fotoğrafı${kitap ? ' (değiştirmek için seçin)' : ''}`} zorunlu={!kitap} type="file" accept={IZINLI.join(',')} onChange={(e) => setKapak(Array.from(e.target.files || []).slice(0, 1))} hata={hatalar.kapak} ipucu="JPG, PNG veya WEBP · en fazla 5 MB" />
            <Onizleme dosyalar={kapak} mevcut={kitap?.kapak ? [kitap.kapak] : []} />
          </div>
          <div>
            <Girdi etiket={`İç sayfa fotoğrafları${kitap ? ' (değiştirmek için seçin)' : ''}`} zorunlu={!kitap} type="file" multiple accept={IZINLI.join(',')} onChange={(e) => setIc(Array.from(e.target.files || []))} hata={hatalar.ic_sayfalar} ipucu="1–5 görsel · kullanılabilirlik kontrolü için" />
            <Onizleme dosyalar={ic} mevcut={kitap?.ic_sayfalar || []} />
          </div>
        </div>
        <OnayKutusu checked={beyan} onChange={(e) => setBeyan(e.target.checked)} hata={hatalar.beyan} etiket="Kitabın çözümsüz veya az çözülmüş olduğunu, ücretsiz bağışladığımı ve fotoğrafların kitaba ait olduğunu beyan ederim." />
      </form>
    </Modal>
  );
}

export default function Ilanlarim() {
  const toast = useToast();
  const [p, setP] = useSearchParams();
  const { veri, yukleniyor, hata, yenile } = useVeri<BenimKitaplar>('/kitaplar/benim');
  const [form, setForm] = useState<{ kitap: Kitap | null } | null>(p.get('yeni') ? { kitap: null } : null);
  const [sil, setSil] = useState<Kitap | null>(null);
  const [siliniyor, setSiliniyor] = useState(false);
  const [filtre, setFiltre] = useState<'tumu' | 'onay_bekliyor' | 'yayinda' | 'talep_edildi' | 'teslim_edildi' | 'reddedildi'>('tumu');
  const kapatForm = () => { setForm(null); if (p.get('yeni')) setP({}); };
  const silOnay = async () => {
    if (!sil) return;
    setSiliniyor(true);
    try { toast.basari((await api<{ mesaj: string }>(`/kitaplar/${sil.kitap_id}`, { method: 'DELETE' })).mesaj); setSil(null); yenile(); }
    catch (e) { toast.hata(hataMesaji(e)); setSil(null); } finally { setSiliniyor(false); }
  };
  const k = veri?.kitaplar || [];
  const liste = filtre === 'tumu' ? k : k.filter((x) => x.ilan_durumu === filtre);
  return (
    <div>
      <SayfaBasligi baslik="Kitap İlanlarım" aciklama="Bağışladığınız kitapları ekleyin, düzenleyin ve inceleme durumlarını takip edin." eylem={<Buton ikon={BookPlus} onClick={() => setForm({ kitap: null })}>Yeni ilan</Buton>} />
      <UyariKutusu className="mb-5"><span className="inline-flex gap-2"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Yalnızca çözümsüz veya az çözülmüş kitaplar kabul edilir. Platformda satış, ücret veya kargo ödemesi yoktur.</span></UyariKutusu>
      <Sekmeler etiket="İlan durumu" aktif={filtre} degistir={setFiltre} sekmeler={[{ id: 'tumu', etiket: 'Tümü', sayi: k.length }, ...(['onay_bekliyor', 'yayinda', 'talep_edildi', 'teslim_edildi', 'reddedildi'] as const).map((d) => ({ id: d, etiket: ILAN_DURUMU[d].etiket, sayi: k.filter((x) => x.ilan_durumu === d).length }))]} />
      <div className="mt-5">
        {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((i) => <Iskelet key={i} className="h-64" />)}</div>
          : !liste.length ? <Kart><BosDurum ikon={BookOpen} baslik={k.length ? 'Bu durumda ilan yok' : 'Henüz kitap ilanınız yok'} aciklama={k.length ? undefined : 'İlk kitabınızı kapak ve iç sayfa fotoğraflarıyla paylaşın.'} eylem={!k.length ? <Buton ikon={BookPlus} onClick={() => setForm({ kitap: null })}>İlan oluştur</Buton> : undefined} /></Kart>
          : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {liste.map((x) => {
                const kilit = ['talep_edildi', 'teslim_edildi'].includes(x.ilan_durumu);
                return (
                  <li key={x.kitap_id}>
                    <Kart as="article" className="flex h-full gap-4 p-4">
                      <div className="h-36 w-24 shrink-0 overflow-hidden rounded-lg bg-acikmavi">{x.kapak ? <img src={x.kapak} alt={`${x.kitap_adi} kapağı`} className="h-full w-full object-cover" /> : <ImagePlus className="m-auto mt-14 h-6 w-6 text-birincil" aria-hidden />}</div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <Rozet ton={ILAN_DURUMU[x.ilan_durumu]?.ton} className="self-start">{ILAN_DURUMU[x.ilan_durumu]?.etiket}</Rozet>
                        <h2 className="mt-2 line-clamp-2 font-bold text-lacivert">{x.kitap_adi}</h2>
                        <p className="text-xs text-soluk">{x.sinif_sinav_turu} · {x.ders_adi} · {x.sinif}</p>
                        <p className="text-xs text-soluk">{KONDISYON[x.kondisyon_durumu]} · {COZUM[x.cozum_durumu]} · {x.ic_sayfalar.length} iç sayfa</p>
                        <p className="text-xs text-soluk">{tarih(x.olusturma_tarihi)}</p>
                        {x.inceleme_notu && <p className="mt-2 rounded-lg bg-zemin p-2 text-xs"><strong>Kurum notu:</strong> {x.inceleme_notu}</p>}
                        <div className="mt-auto flex gap-2 pt-3">
                          <Buton boyut="sm" varyant="cerceve" ikon={Pencil} disabled={kilit} onClick={() => setForm({ kitap: x })} title={kilit ? 'Talep edilmiş ilan düzenlenemez' : undefined}>Düzenle</Buton>
                          <Buton boyut="sm" varyant="hayalet" ikon={Trash2} disabled={kilit} onClick={() => setSil(x)} className="text-hata-metin">Sil</Buton>
                        </div>
                      </div>
                    </Kart>
                  </li>
                );
              })}
            </ul>
          )}
      </div>
      {form && <IlanFormu kitap={form.kitap} kapat={kapatForm} tamamlandi={yenile} />}
      <OnayPenceresi acik={!!sil} kapat={() => setSil(null)} onayla={silOnay} tehlike yukleniyor={siliniyor} baslik="İlanı sil" onayMetni="Kalıcı olarak sil"
        mesaj={`“${sil?.kitap_adi}” ilanı ve fotoğrafları kalıcı olarak silinecek. Bu işlem geri alınamaz.`} />
    </div>
  );
}
