import { useState } from 'react';
import { Sparkles, CheckCircle2, CalendarCheck, Search } from 'lucide-react';
import { Modal, Buton, Avatar, Secim, UyariKutusu, YildizGoster, Rozet, cx } from '../ui';
import { api, ApiHatasi, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { useKimlik } from '../../context/Kimlik';
import { gunAyGun, saat } from '../../lib/bicim';

const DERSLER: Record<string, string[]> = {
  LGS: ['Matematik', 'Türkçe', 'Fen Bilimleri', 'İnkılap Tarihi', 'İngilizce', 'Din Kültürü'],
  TYT: ['Matematik', 'Türkçe', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya', 'Felsefe'],
  AYT: ['Matematik', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Edebiyat', 'Tarih', 'Coğrafya', 'Felsefe'],
};

interface Sonuc { sinav_turu: string; brans: string; egitmen: { egitmen_id: number; gorunen_ad: string; bas_harfler: string; uzmanlik_alani: string; ortalama_puan: number | null }; dilimler: { takvim_id: number; baslangic_zamani: string; brans_adi: string }[]; neden: string[]; alternatif_egitmen_sayisi: number }

export function HizliEslesModal({ kapat, tamamlandi }: { kapat: () => void; tamamlandi: () => void }) {
  const { kullanici } = useKimlik();
  const sinav = kullanici?.profil?.sinav_turu || 'TYT';
  const [ders, setDers] = useState(DERSLER[sinav][0]);
  const [sonuc, setSonuc] = useState<Sonuc | null>(null);
  const [bulunamadi, setBulunamadi] = useState<{ hata: string; oneriler: string[] } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [araniyor, setAraniyor] = useState(false);
  const [secili, setSecili] = useState<number | null>(null);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const toast = useToast();

  const esles = async () => {
    setAraniyor(true); setHata(null); setBulunamadi(null); setSonuc(null); setSecili(null);
    try { setSonuc(await api<Sonuc>('/egitmenler/hizli-eslestir', { method: 'POST', govde: { brans: ders } })); }
    catch (e) { if (e instanceof ApiHatasi && e.kod === 'ESLESME_YOK') setBulunamadi({ hata: e.message, oneriler: e.veri?.oneriler || [] }); else setHata(hataMesaji(e)); }
    finally { setAraniyor(false); }
  };
  const rezerve = async () => {
    if (!secili) return;
    setKaydediliyor(true); setHata(null);
    try { const r = await api('/oturumlar', { method: 'POST', govde: { takvim_id: secili } }); toast.basari(r.mesaj); tamamlandi(); kapat(); }
    catch (e) { setHata(hataMesaji(e)); } finally { setKaydediliyor(false); }
  };

  return (
    <Modal acik kapat={kapat} baslik="Hızlı Eşleş" aciklama={`${sinav} seviyesinde, ihtiyaç duyduğun derste sana en uygun gönüllü eğitmeni bulalım.`} genislik="max-w-xl"
      altBilgi={sonuc ? <><Buton varyant="cerceve" onClick={() => setSonuc(null)}>Başka ders</Buton><Buton ikon={CalendarCheck} disabled={!secili} yukleniyor={kaydediliyor} onClick={rezerve}>Randevuyu Oluştur</Buton></> : <><Buton varyant="cerceve" onClick={kapat}>Kapat</Buton><Buton ikon={Sparkles} yukleniyor={araniyor} onClick={esles}>Eşleş</Buton></>}>
      <div className="space-y-5">
        {!sonuc && <Secim etiket="Hangi derste desteğe ihtiyacın var?" value={ders} onChange={(e) => setDers(e.target.value)} secenekler={DERSLER[sinav]} />}
        {hata && <UyariKutusu ton="hata">{hata}</UyariKutusu>}
        {bulunamadi && (
          <UyariKutusu ton="uyari" baslik="Uygun eğitmen bulunamadı">
            <p>{bulunamadi.hata}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{bulunamadi.oneriler.map((o) => <li key={o}>{o}</li>)}</ul>
            <Buton to="/ogrenci/egitmen-bul" varyant="cerceve" boyut="sm" ikon={Search} className="mt-3">Eğitmen Bul’a git</Buton>
          </UyariKutusu>
        )}
        {sonuc && (
          <div className="space-y-4" aria-live="polite">
            <div className="rounded-2xl border border-basari/30 bg-basari-zemin p-4">
              <p className="mb-3 flex items-center gap-2 text-sm font-bold text-basari-metin"><CheckCircle2 className="h-4 w-4" aria-hidden />Sana uygun bir eğitmen bulundu!</p>
              <div className="flex items-center gap-3">
                <Avatar harfler={sonuc.egitmen.bas_harfler} boyut="lg" />
                <div>
                  <p className="text-lg font-bold text-lacivert">{sonuc.egitmen.gorunen_ad}</p>
                  <p className="text-sm text-soluk">{sonuc.egitmen.uzmanlik_alani}</p>
                  <div className="mt-1 flex items-center gap-2">{sonuc.egitmen.ortalama_puan && <YildizGoster puan={sonuc.egitmen.ortalama_puan} />}<Rozet>{sonuc.brans}</Rozet><Rozet ton="lacivert">{sonuc.sinav_turu}</Rozet></div>
                </div>
              </div>
              <ul className="mt-3 space-y-1 text-sm text-metin">{sonuc.neden.map((n) => <li key={n} className="flex gap-2"><span aria-hidden>•</span>{n}</li>)}</ul>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-bold text-lacivert">Uygun saatlerden birini seç (60 dakika)</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {sonuc.dilimler.map((d) => (
                  <label key={d.takvim_id} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm', secili === d.takvim_id ? 'border-birincil bg-acikmavi ring-2 ring-birincil' : 'border-kenar hover:border-birincil')}>
                    <input type="radio" name="dilim" className="accent-[#7C3AED]" checked={secili === d.takvim_id} onChange={() => setSecili(d.takvim_id)} />
                    <span><span className="block font-semibold text-lacivert">{gunAyGun(d.baslangic_zamani)}</span><span className="text-soluk">{saat(d.baslangic_zamani)} – {saat(new Date(d.baslangic_zamani).getTime() + 3600_000)}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            {sonuc.alternatif_egitmen_sayisi > 0 && <p className="text-xs text-soluk">Bu ders için {sonuc.alternatif_egitmen_sayisi} başka uygun eğitmen daha var; Eğitmen Bul sayfasından inceleyebilirsin.</p>}
          </div>
        )}
      </div>
    </Modal>
  );
}
