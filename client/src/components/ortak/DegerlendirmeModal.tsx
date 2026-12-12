import { useState } from 'react';
import { Buton, MetinAlani, Modal, YildizSecici } from '../ui';
import { api, ApiHatasi, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';

/** Yalnızca tamamlanmış etütler için 1–5 yıldız + verimlilik + açıklama değerlendirmesi */
export function DegerlendirmeModal({ oturumId, karsiTaraf, kapat, tamamlandi }: { oturumId: number; karsiTaraf: string; kapat: () => void; tamamlandi: () => void }) {
  const toast = useToast();
  const [puan, setPuan] = useState(0);
  const [verimlilik, setVerimlilik] = useState(0);
  const [aciklama, setAciklama] = useState('');
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const gonder = async () => {
    const h: Record<string, string> = {};
    if (!puan) h.puan = 'Lütfen 1–5 arasında bir puan seçin.';
    if (!verimlilik) h.verimlilik = 'Lütfen etüt verimliliğini puanlayın.';
    setHatalar(h);
    if (Object.keys(h).length) return;
    setGonderiliyor(true);
    try {
      const r = await api<{ mesaj: string }>(`/oturumlar/${oturumId}/degerlendir`, { method: 'POST', govde: { puan, verimlilik, aciklama } });
      toast.basari(r.mesaj);
      tamamlandi();
      kapat();
    } catch (e) {
      if (e instanceof ApiHatasi && e.alanlar) setHatalar(e.alanlar);
      toast.hata(hataMesaji(e));
    } finally { setGonderiliyor(false); }
  };
  return (
    <Modal acik kapat={kapat} baslik="Etüdü değerlendir" aciklama={`${karsiTaraf} ile yaptığınız etüt nasıl geçti? Değerlendirmeniz eşleştirme kalitesini artırmak için kullanılır.`}
      altBilgi={<><Buton varyant="cerceve" onClick={kapat}>Daha sonra</Buton><Buton yukleniyor={gonderiliyor} onClick={gonder}>Değerlendirmeyi gönder</Buton></>}>
      <div className="space-y-5">
        <YildizSecici etiket="Genel memnuniyet" deger={puan} degistir={setPuan} hata={hatalar.puan} />
        <YildizSecici etiket="Etüt verimliliği" deger={verimlilik} degistir={setVerimlilik} hata={hatalar.verimlilik} />
        <MetinAlani etiket="Açıklama (isteğe bağlı)" rows={4} maxLength={1000} value={aciklama} onChange={(e) => setAciklama(e.target.value)} ipucu="Kişisel iletişim bilgisi paylaşmayın." hata={hatalar.aciklama} />
      </div>
    </Modal>
  );
}
