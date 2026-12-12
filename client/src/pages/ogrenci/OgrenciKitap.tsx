import { useSearchParams } from 'react-router-dom';
import { BookOpen, PackageCheck, X } from 'lucide-react';
import { useState } from 'react';
import { Buton, Kart, SayfaBasligi, Sekmeler, BosDurum, HataKutusu, Iskelet, Rozet, OnayPenceresi, UyariKutusu } from '../../components/ui';
import { KitapKatalogu } from '../../components/ortak/KitapKatalogu';
import { useVeri } from '../../lib/useVeri';
import { api, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { TESLIMAT, tarih, tarihSaat } from '../../lib/bicim';

interface Talep { talep_id: number; kitap_id: number; kitap_adi: string; ders_adi: string; sinif_sinav_turu: string; kapak: string | null; talep_tarihi: string; teslimat_durumu: string; durum_etiketi: string; kurum_notu: string | null; guncelleme_tarihi: string | null }
const ADIMLAR = ['talep_alindi', 'adres_onaylandi', 'yolda', 'teslim_edildi'];

function Taleplerim() {
  const toast = useToast();
  const { veri, yukleniyor, hata, yenile } = useVeri<{ talepler: Talep[] }>('/talepler/benim');
  const [iptal, setIptal] = useState<Talep | null>(null);
  const [isleniyor, setIsleniyor] = useState(false);
  const iptalEt = async () => {
    if (!iptal) return;
    setIsleniyor(true);
    try { toast.basari((await api<{ mesaj: string }>(`/talepler/${iptal.talep_id}/iptal`, { method: 'POST' })).mesaj); setIptal(null); yenile(); }
    catch (e) { toast.hata(hataMesaji(e)); } finally { setIsleniyor(false); }
  };
  if (hata) return <HataKutusu mesaj={hata} tekrar={yenile} />;
  if (yukleniyor) return <div className="space-y-3"><Iskelet className="h-32" /><Iskelet className="h-32" /></div>;
  if (!veri?.talepler.length) return <Kart><BosDurum ikon={PackageCheck} baslik="Henüz kitap talebin yok" aciklama="Katalogdan ihtiyacın olan kitabı seçip talep oluşturabilirsin. Kitaplar sevgi evine teslim edilir." /></Kart>;
  return (
    <>
      <UyariKutusu className="mb-4">Kitaplar kurum yöneticinin onayladığı sevgi evi adresine teslim edilir. Kendi adresini veya telefonunu kimseyle paylaşmana gerek yoktur.</UyariKutusu>
      <ul className="space-y-4">
        {veri.talepler.map((t) => {
          const d = TESLIMAT[t.teslimat_durumu];
          const adim = ADIMLAR.indexOf(t.teslimat_durumu);
          return (
            <li key={t.talep_id}>
              <Kart className="flex flex-col gap-4 p-5 sm:flex-row">
                <div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg bg-acikmavi">{t.kapak ? <img src={t.kapak} alt="" className="h-full w-full object-cover" /> : <BookOpen className="m-auto mt-9 h-8 w-8 text-birincil" aria-hidden />}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><h3 className="font-bold text-lacivert">{t.kitap_adi}</h3><p className="text-sm text-soluk">{t.ders_adi} · {t.sinif_sinav_turu} · Talep: {tarih(t.talep_tarihi)}</p></div>
                    <Rozet ton={d?.ton}>{t.durum_etiketi}</Rozet>
                  </div>
                  {adim >= 0 && (
                    <ol className="mt-4 grid grid-cols-4 gap-1" aria-label="Teslimat adımları">
                      {ADIMLAR.map((a, i) => (
                        <li key={a} className="text-center">
                          <div className={`h-1.5 rounded-full ${i <= adim ? 'bg-basari' : 'bg-kenar'}`} />
                          <span className={`mt-1 block text-[11px] leading-tight ${i <= adim ? 'font-semibold text-basari-metin' : 'text-soluk'}`}>{TESLIMAT[a].etiket}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                  {t.kurum_notu && <p className="mt-3 rounded-lg bg-zemin p-3 text-sm"><strong>Kurum notu:</strong> {t.kurum_notu}</p>}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-soluk">
                    <span>{t.guncelleme_tarihi ? `Son güncelleme: ${tarihSaat(t.guncelleme_tarihi)}` : ''}</span>
                    {t.teslimat_durumu === 'talep_alindi' && <Buton boyut="sm" varyant="cerceve" ikon={X} onClick={() => setIptal(t)}>Talebi iptal et</Buton>}
                  </div>
                </div>
              </Kart>
            </li>
          );
        })}
      </ul>
      <OnayPenceresi acik={!!iptal} kapat={() => setIptal(null)} onayla={iptalEt} yukleniyor={isleniyor} tehlike baslik="Talebi iptal et" onayMetni="Talebi iptal et"
        mesaj={`“${iptal?.kitap_adi}” için oluşturduğun talep iptal edilecek ve kitap diğer öğrencilere yeniden açılacak.`} />
    </>
  );
}

export default function OgrenciKitap() {
  const [p, setP] = useSearchParams();
  const sekme = p.get('sekme') === 'taleplerim' ? 'taleplerim' : 'katalog';
  return (
    <div>
      <SayfaBasligi baslik="Kitap Paylaşımı" aciklama="Bağışçıların paylaştığı, kurum tarafından kontrol edilmiş ücretsiz deneme ve soru bankası kitapları." />
      <Sekmeler etiket="Kitap paylaşımı" aktif={sekme} degistir={(s) => setP(s === 'katalog' ? {} : { sekme: s })} sekmeler={[{ id: 'katalog', etiket: 'Kitap kataloğu' }, { id: 'taleplerim', etiket: 'Taleplerim' }]} />
      <div className="mt-5">{sekme === 'katalog' ? <KitapKatalogu ogrenciPaneli talepSonrasi={() => setP({ sekme: 'taleplerim' })} /> : <Taleplerim />}</div>
    </div>
  );
}
