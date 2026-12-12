import { Star, MessageSquareQuote, Gauge, Target } from 'lucide-react';
import { Kart, SayfaBasligi, IstatistikKarti, BosDurum, HataKutusu, Iskelet, YildizGoster, Rozet } from '../../components/ui';
import { useVeri } from '../../lib/useVeri';
import { tarih } from '../../lib/bicim';

interface Gb { degerlendirme_id: number; puan: number; verimlilik: number; aciklama: string | null; olusturma_tarihi: string; brans_adi: string; baslangic_zamani: string; ogrenci: string }

export default function GeriBildirimler() {
  const { veri, yukleniyor, hata, yenile } = useVeri<{ ortalama_puan: number | null; ortalama_verimlilik: number | null; hedef: number; geri_bildirimler: Gb[] }>('/oturumlar/geri-bildirim/hakkimda');
  const dagilim = [5, 4, 3, 2, 1].map((p) => ({ p, n: veri?.geri_bildirimler.filter((g) => g.puan === p).length || 0 }));
  const toplam = veri?.geri_bildirimler.length || 0;
  return (
    <div>
      <SayfaBasligi baslik="Geri Bildirimler" aciklama="Tamamlanan etütlerin ardından öğrencilerin verdiği puan ve yorumlar." />
      {hata ? <HataKutusu mesaj={hata} tekrar={yenile} /> : yukleniyor ? <Iskelet className="h-64" /> : veri && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <IstatistikKarti ikon={Star} etiket="Ortalama memnuniyet" deger={veri.ortalama_puan ? `${veri.ortalama_puan.toFixed(2)} / 5` : '—'} alt={`${toplam} değerlendirme`} />
            <IstatistikKarti ikon={Gauge} etiket="Ortalama verimlilik" deger={veri.ortalama_verimlilik ? `${veri.ortalama_verimlilik.toFixed(2)} / 5` : '—'} ton="lacivert" />
            <IstatistikKarti ikon={Target} etiket="Platform hedefi" deger="≥ 4,5" alt={veri.ortalama_puan == null ? 'Henüz veri yok' : veri.ortalama_puan >= veri.hedef ? 'Hedefin üzerindesiniz' : 'Hedefin altında'} ton={veri.ortalama_puan != null && veri.ortalama_puan >= veri.hedef ? 'yesil' : 'sari'} />
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-[300px_1fr]">
            <Kart className="h-fit p-5">
              <h2 className="mb-4 font-bold text-lacivert">Puan dağılımı</h2>
              <ul className="space-y-2.5">
                {dagilim.map(({ p, n }) => (
                  <li key={p} className="flex items-center gap-3 text-sm">
                    <span className="w-12 shrink-0 font-semibold">{p} yıldız</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-zemin" role="img" aria-label={`${p} yıldız: ${n} değerlendirme`}><div className="h-full rounded-full bg-uyari" style={{ width: `${toplam ? (n / toplam) * 100 : 0}%` }} /></div>
                    <span className="w-6 text-right text-soluk">{n}</span>
                  </li>
                ))}
              </ul>
            </Kart>
            {!toplam ? <Kart><BosDurum ikon={MessageSquareQuote} baslik="Henüz geri bildirim yok" aciklama="Öğrenciler tamamlanan etütlerin ardından sizi değerlendirebilir." /></Kart> : (
              <ul className="space-y-3">
                {veri.geri_bildirimler.map((g) => (
                  <li key={g.degerlendirme_id}>
                    <Kart className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3"><YildizGoster puan={g.puan} /><span className="text-sm font-semibold">{g.ogrenci}</span><Rozet ton="bilgi">{g.brans_adi}</Rozet></div>
                        <span className="text-xs text-soluk">{tarih(g.baslangic_zamani)} · Verimlilik {g.verimlilik}/5</span>
                      </div>
                      {g.aciklama ? <p className="mt-3 text-sm text-metin">“{g.aciklama}”</p> : <p className="mt-3 text-sm italic text-soluk">Yorum bırakılmadı.</p>}
                    </Kart>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
