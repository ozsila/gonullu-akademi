import { useMemo, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Plus, Repeat, Pencil, Trash2, CalendarDays, Lock } from 'lucide-react';
import { Buton, Kart, SayfaBasligi, Secim, Girdi, Modal, OnayPenceresi, HataKutusu, Iskelet, Rozet, UyariKutusu, CipSecici, cx } from '../../components/ui';
import { useVeri } from '../../lib/useVeri';
import { api, ApiHatasi, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { gunAnahtari, saat, OTURUM_DURUMU } from '../../lib/bicim';
import type { Dilim } from '../../lib/tipler';

const SAATLER = Array.from({ length: 29 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const GUN_ADLARI = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const GUN_KISA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const isoZaman = (tarih: string, s: string) => `${tarih}T${s}:00+03:00`;

/** Bugünün İstanbul tarihine göre haftanın pazartesisi (YYYY-MM-DD) */
function haftaBasi(kaydir: number) {
  const bugun = new Date(`${gunAnahtari(new Date())}T12:00:00+03:00`);
  const gun = (bugun.getUTCDay() + 6) % 7;
  return new Date(bugun.getTime() - gun * 86_400_000 + kaydir * 7 * 86_400_000);
}

type Form = { mod: 'tek' | 'haftalik' | 'duzenle'; dilim?: Dilim };

function DilimFormu({ form, branslar, kapat, tamamlandi }: { form: Form; branslar: string[]; kapat: () => void; tamamlandi: () => void }) {
  const toast = useToast();
  const d = form.dilim;
  const [brans, setBrans] = useState(d?.brans_adi || branslar[0] || '');
  const [tarih, setTarih] = useState(d ? gunAnahtari(d.baslangic_zamani) : gunAnahtari(Date.now() + 86_400_000));
  const [s, setS] = useState(d ? saat(d.baslangic_zamani) : '18:00');
  const [gunler, setGunler] = useState<string[]>([]);
  const [saatler, setSaatler] = useState<string[]>([]);
  const [hafta, setHafta] = useState('4');
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [yukleniyor, setYukleniyor] = useState(false);

  const gonder = async (e: FormEvent) => {
    e.preventDefault(); setHatalar({});
    if (form.mod === 'haftalik' && (!gunler.length || !saatler.length)) { setHatalar({ gunler: !gunler.length ? 'En az bir gün seçin.' : '', saatler: !saatler.length ? 'En az bir saat seçin.' : '' }); return; }
    setYukleniyor(true);
    try {
      const r = form.mod === 'haftalik'
        ? await api<{ mesaj: string }>('/takvim/haftalik', { method: 'POST', govde: { brans_adi: brans, gunler: gunler.map((g) => GUN_ADLARI.indexOf(g) + 1), saatler, hafta_sayisi: Number(hafta) } })
        : await api<{ mesaj: string }>(form.mod === 'duzenle' ? `/takvim/${d!.takvim_id}` : '/takvim', { method: form.mod === 'duzenle' ? 'PATCH' : 'POST', govde: { brans_adi: brans, baslangic_zamani: isoZaman(tarih, s) } });
      toast.basari(r.mesaj); tamamlandi(); kapat();
    } catch (er) { if (er instanceof ApiHatasi && er.alanlar) setHatalar(er.alanlar); toast.hata(hataMesaji(er)); }
    finally { setYukleniyor(false); }
  };

  return (
    <Modal acik kapat={kapat} genislik="max-w-xl" baslik={form.mod === 'haftalik' ? 'Haftalık müsaitlik oluştur' : form.mod === 'duzenle' ? 'Müsaitliği düzenle' : '60 dakikalık dilim ekle'}
      aciklama="Her dilim 60 dakikalık birebir etüt içindir. Öğrenciler yalnızca bu dilimlerden randevu alabilir."
      altBilgi={<><Buton varyant="cerceve" onClick={kapat}>Vazgeç</Buton><Buton type="submit" form="dilim-formu" yukleniyor={yukleniyor}>{form.mod === 'duzenle' ? 'Güncelle' : 'Kaydet'}</Buton></>}>
      <form id="dilim-formu" onSubmit={gonder} noValidate className="space-y-4">
        <Secim etiket="Branş" zorunlu value={brans} onChange={(e) => setBrans(e.target.value)} secenekler={branslar} hata={hatalar.brans_adi} />
        {form.mod === 'haftalik' ? (<>
          <CipSecici etiket="Günler" secenekler={GUN_ADLARI} secili={gunler} degistir={setGunler} hata={hatalar.gunler} />
          <CipSecici etiket="Başlangıç saatleri" secenekler={SAATLER} secili={saatler} degistir={setSaatler} hata={hatalar.saatler} />
          <Secim etiket="Kaç hafta tekrarlansın?" value={hafta} onChange={(e) => setHafta(e.target.value)} secenekler={[1, 2, 3, 4, 6, 8].map((n) => ({ deger: n, etiket: `${n} hafta` }))} />
          <p className="text-xs text-soluk">Mevcut dilimlerinizle çakışan saatler otomatik olarak atlanır.</p>
        </>) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Girdi etiket="Tarih" type="date" zorunlu value={tarih} min={gunAnahtari(new Date())} onChange={(e) => setTarih(e.target.value)} hata={hatalar.baslangic_zamani} />
            <Secim etiket="Başlangıç saati" zorunlu value={s} onChange={(e) => setS(e.target.value)} secenekler={SAATLER.map((x) => ({ deger: x, etiket: `${x} – ${String(Number(x.slice(0, 2)) + 1).padStart(2, '0')}${x.slice(2)}` }))} />
          </div>
        )}
      </form>
    </Modal>
  );
}

export default function Musaitlik() {
  const toast = useToast();
  const { veri, yukleniyor, hata, yenile } = useVeri<{ dilimler: Dilim[]; branslar: string[] }>('/takvim');
  const [kaydir, setKaydir] = useState(0);
  const [form, setForm] = useState<Form | null>(null);
  const [sil, setSil] = useState<Dilim | null>(null);
  const [siliniyor, setSiliniyor] = useState(false);
  const bas = haftaBasi(kaydir);
  const gunler = useMemo(() => Array.from({ length: 7 }, (_, i) => gunAnahtari(bas.getTime() + i * 86_400_000)), [bas.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const grup = useMemo(() => {
    const m: Record<string, Dilim[]> = {};
    for (const d of veri?.dilimler || []) (m[gunAnahtari(d.baslangic_zamani)] ||= []).push(d);
    return m;
  }, [veri]);
  const haftaToplam = gunler.reduce((t, g) => t + (grup[g]?.length || 0), 0);
  const silOnay = async () => {
    if (!sil) return;
    setSiliniyor(true);
    try { toast.basari((await api<{ mesaj: string }>(`/takvim/${sil.takvim_id}`, { method: 'DELETE' })).mesaj); setSil(null); yenile(); }
    catch (e) { toast.hata(hataMesaji(e)); } finally { setSiliniyor(false); }
  };
  const bugun = gunAnahtari(new Date());
  const baslik = `${new Date(gunler[0] + 'T12:00:00+03:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} – ${new Date(gunler[6] + 'T12:00:00+03:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}`;

  return (
    <div>
      <SayfaBasligi baslik="Müsaitlik Takvimi" aciklama="Haftalık müsaitliğinizi 60 dakikalık dilimler halinde yönetin. Rezerve edilen dilimler kilitlenir."
        eylem={<div className="flex flex-wrap gap-2"><Buton varyant="cerceve" ikon={Repeat} onClick={() => setForm({ mod: 'haftalik' })} disabled={!veri?.branslar.length}>Haftalık tekrar</Buton><Buton ikon={Plus} onClick={() => setForm({ mod: 'tek' })} disabled={!veri?.branslar.length}>Dilim ekle</Buton></div>} />
      {veri && !veri.branslar.length && <UyariKutusu ton="uyari" className="mb-4">Müsaitlik ekleyebilmek için önce Profilim sayfasından en az bir branş seçin.</UyariKutusu>}
      <Kart className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Buton varyant="cerceve" boyut="sm" onClick={() => setKaydir(kaydir - 1)} disabled={kaydir <= -1} aria-label="Önceki hafta"><ChevronLeft className="h-4 w-4" /></Buton>
            <Buton varyant="cerceve" boyut="sm" onClick={() => setKaydir(kaydir + 1)} disabled={kaydir >= 7} aria-label="Sonraki hafta"><ChevronRight className="h-4 w-4" /></Buton>
            {kaydir !== 0 && <Buton varyant="hayalet" boyut="sm" onClick={() => setKaydir(0)}>Bu hafta</Buton>}
          </div>
          <h2 className="font-bold text-lacivert" aria-live="polite">{baslik}</h2>
          <span className="text-sm text-soluk">{haftaToplam} dilim</span>
        </div>
        <div className="mb-4 flex flex-wrap gap-3 text-xs text-soluk" aria-hidden>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-acikmavi ring-1 ring-birincil/40" />Boş</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#FFF4DB] ring-1 ring-uyari/50" />Onay bekliyor</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#E3F6EC] ring-1 ring-basari/50" />Rezerve</span>
        </div>
        {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? <Iskelet className="h-80" /> : (
          <div className="grid gap-3 md:grid-cols-7">
            {gunler.map((g, i) => {
              const liste = grup[g] || [];
              const gecmis = g < bugun;
              return (
                <section key={g} aria-label={`${GUN_ADLARI[i]} ${g}`} className={cx('min-h-[120px] rounded-xl border p-2', g === bugun ? 'border-birincil bg-acikmavi/30' : 'border-kenar', gecmis && 'bg-zemin')}>
                  <h3 className="mb-2 flex items-baseline justify-between px-1 text-sm"><span className="font-bold text-lacivert"><abbr title={GUN_ADLARI[i]} className="no-underline">{GUN_KISA[i]}</abbr></span><span className="text-xs text-soluk">{Number(g.slice(8))}.{g.slice(5, 7)}</span></h3>
                  {!liste.length ? <p className="px-1 text-xs text-soluk">—</p> : (
                    <ul className="space-y-1.5">
                      {liste.map((d) => {
                        const durum = d.oturum_durumu ? OTURUM_DURUMU[d.oturum_durumu] : null;
                        const kilitli = d.rezerve_durumu || +new Date(d.baslangic_zamani) < Date.now();
                        return (
                          <li key={d.takvim_id} className={cx('rounded-lg p-2 text-xs ring-1', d.oturum_durumu === 'beklemede' ? 'bg-[#FFF4DB] ring-uyari/50' : d.rezerve_durumu ? 'bg-[#E3F6EC] ring-basari/50' : 'bg-acikmavi ring-birincil/30')}>
                            <p className="font-bold text-metin">{saat(d.baslangic_zamani)}–{saat(+new Date(d.baslangic_zamani) + 3_600_000)}</p>
                            <p className="truncate text-metin">{d.brans_adi}</p>
                            {durum ? <Rozet ton={durum.ton} className="mt-1 !px-1.5 !py-0 !text-[10px]">{durum.etiket}</Rozet> : d.rezerve_durumu && <span className="mt-1 flex items-center gap-1 text-soluk"><Lock className="h-3 w-3" aria-hidden />Kapalı</span>}
                            {!kilitli && (
                              <div className="mt-1.5 flex gap-1">
                                <button type="button" className="rounded p-1 text-birincil-koyu hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-birincil" onClick={() => setForm({ mod: 'duzenle', dilim: d })} aria-label={`${saat(d.baslangic_zamani)} dilimini düzenle`}><Pencil className="h-3.5 w-3.5" /></button>
                                <button type="button" className="rounded p-1 text-hata-metin hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-birincil" onClick={() => setSil(d)} aria-label={`${saat(d.baslangic_zamani)} dilimini sil`}><Trash2 className="h-3.5 w-3.5" /></button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
        {!yukleniyor && !hata && !haftaToplam && <p className="mt-4 flex items-center justify-center gap-2 text-sm text-soluk"><CalendarDays className="h-4 w-4" aria-hidden />Bu hafta için müsaitlik eklenmemiş.</p>}
      </Kart>
      {form && veri && <DilimFormu form={form} branslar={veri.branslar} kapat={() => setForm(null)} tamamlandi={yenile} />}
      <OnayPenceresi acik={!!sil} kapat={() => setSil(null)} onayla={silOnay} tehlike yukleniyor={siliniyor} baslik="Dilimi sil" onayMetni="Sil"
        mesaj={sil ? `${new Date(sil.baslangic_zamani).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'long', timeStyle: 'short' })} – ${sil.brans_adi} dilimi takviminizden kaldırılacak.` : ''} />
    </div>
  );
}
