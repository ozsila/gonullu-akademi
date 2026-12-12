import { useState } from 'react';
import { Truck, PackageCheck, MapPin, Mail, ShieldCheck } from 'lucide-react';
import { Buton, Kart, SayfaBasligi, HataKutusu, Iskelet, Rozet, BosDurum, OnayPenceresi, UyariKutusu } from '../../components/ui';
import { useVeri } from '../../lib/useVeri';
import { api, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { TESLIMAT, tarih, tarihSaat } from '../../lib/bicim';
import type { BenimKitaplar, BagisTalebi } from '../../lib/bagisci';

export default function BagisciTalepler() {
  const toast = useToast();
  const { veri, yukleniyor, hata, yenile } = useVeri<BenimKitaplar>('/kitaplar/benim');
  const [gonder, setGonder] = useState<BagisTalebi | null>(null);
  const [isleniyor, setIsleniyor] = useState(false);
  const kitap = (id: number) => veri?.kitaplar.find((k) => k.kitap_id === id);
  const onayla = async () => {
    if (!gonder) return;
    setIsleniyor(true);
    try { toast.basari((await api<{ mesaj: string }>(`/talepler/${gonder.talep_id}/durum`, { method: 'PATCH', govde: { teslimat_durumu: 'yolda' } })).mesaj); setGonder(null); yenile(); }
    catch (e) { toast.hata(hataMesaji(e)); } finally { setIsleniyor(false); }
  };
  return (
    <div>
      <SayfaBasligi baslik="Kitap Talepleri" aciklama="Kitaplarınıza gelen talepler ve teslimat süreci. Öğrenci kimliği gizlidir; teslimatı sevgi evi kurumu koordine eder." />
      <UyariKutusu className="mb-5"><span className="inline-flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Teslim noktası adresi yalnızca kurum yöneticisi talebi onayladıktan sonra görünür. Kargo veya kurye ücretini platform karşılamaz; elden teslim veya kendi tercih ettiğiniz yöntemle gönderebilirsiniz.</span></UyariKutusu>
      {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? <Iskelet className="h-48" /> : !veri?.talepler.length ? (
        <Kart><BosDurum ikon={PackageCheck} baslik="Henüz talep yok" aciklama="Yayındaki kitaplarınız bir öğrenci tarafından talep edildiğinde burada görünür." /></Kart>
      ) : (
        <ul className="space-y-4">
          {veri.talepler.map((t) => {
            const k = kitap(t.kitap_id);
            return (
              <li key={t.talep_id}>
                <Kart className="flex flex-col gap-4 p-5 sm:flex-row">
                  <div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg bg-acikmavi">{k?.kapak && <img src={k.kapak} alt="" className="h-full w-full object-cover" />}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><h2 className="font-bold text-lacivert">{k?.kitap_adi}</h2><p className="text-sm text-soluk">Talep eden: {t.sinav_turu ? `${t.sinav_turu} öğrencisi` : 'Öğrenci'} · {t.kurum_adi} · {tarih(t.talep_tarihi)}</p></div>
                      <Rozet ton={TESLIMAT[t.teslimat_durumu]?.ton}>{TESLIMAT[t.teslimat_durumu]?.etiket}</Rozet>
                    </div>
                    {t.teslimat_adresi && (
                      <div className="mt-3 space-y-1 rounded-xl bg-zemin p-3 text-sm">
                        <p className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-birincil" aria-hidden /><span><strong>Teslim noktası (kurum):</strong> {t.teslimat_adresi}</span></p>
                        {t.sorumlu_eposta && <p className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-birincil" aria-hidden /><span><strong>Kurum sorumlusu:</strong> {t.sorumlu_eposta}</span></p>}
                      </div>
                    )}
                    {t.teslimat_durumu === 'talep_alindi' && <p className="mt-3 text-sm text-soluk">Kurum yöneticisinin talebi ve teslim noktasını onaylaması bekleniyor.</p>}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-soluk">{t.guncelleme_tarihi ? `Son güncelleme: ${tarihSaat(t.guncelleme_tarihi)}` : ''}</span>
                      {t.teslimat_durumu === 'adres_onaylandi' && <Buton boyut="sm" ikon={Truck} onClick={() => setGonder(t)}>Gönderdim olarak işaretle</Buton>}
                    </div>
                  </div>
                </Kart>
              </li>
            );
          })}
        </ul>
      )}
      <OnayPenceresi acik={!!gonder} kapat={() => setGonder(null)} onayla={onayla} yukleniyor={isleniyor} baslik="Kitabı gönderdiniz mi?" onayMetni="Evet, gönderdim"
        mesaj="Kitabı kurum teslim noktasına gönderdiyseniz onaylayın. Kurum yöneticisi ve öğrenci bilgilendirilecek; teslimatı kurum onaylayacak." />
    </div>
  );
}
