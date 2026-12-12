import { BookHeart } from 'lucide-react';
import { SayfaKahramani } from '../../components/ortak/GenelBilesenler';
import { KitapKatalogu } from '../../components/ortak/KitapKatalogu';
import { Buton } from '../../components/ui';

export default function KitapPaylasimiGenel() {
  return (
    <>
      <SayfaKahramani ust="Ücretsiz Kitap Paylaşımı" baslik="Ücretsiz sınav hazırlık kitapları" aciklama="Bağışçıların paylaştığı, kurum incelemesinden geçmiş çözümsüz veya az çözülmüş LGS, TYT ve AYT kaynakları. Satış yapılmaz; tüm kitaplar ücretsizdir.">
        <Buton to="/kayit/bagisci" varyant="beyaz" ikon={BookHeart}>Kitap bağışla</Buton>
      </SayfaKahramani>
      <section className="bg-zemin py-10"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><KitapKatalogu /></div></section>
    </>
  );
}
