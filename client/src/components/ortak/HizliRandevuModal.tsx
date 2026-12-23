import { useMemo, useState } from 'react';
import { CalendarPlus, Clock, Zap } from 'lucide-react';
import { Modal, Buton, Secim, UyariKutusu, Rozet, cx } from '../ui';
import { api, hataMesaji } from '../../lib/api';
import { useToast } from '../../context/Bildirimler';
import { useKimlik } from '../../context/Kimlik';

const TUM_BRANSLAR = [
  'Matematik', 'Türkçe', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih',
  'Coğrafya', 'Edebiyat', 'Fen Bilimleri', 'İngilizce', 'Felsefe', 'Din Kültürü', 'İnkılap Tarihi',
];

const SAATLER = Array.from({ length: 24 }, (_, i) => i);
const ikiHane = (n: number) => String(n).padStart(2, '0');

function istanbulBugun(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
}

function tarihEkle(gunStr: string, gunFark: number): string {
  const [y, m, d] = gunStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + gunFark));
  return `${t.getUTCFullYear()}-${ikiHane(t.getUTCMonth() + 1)}-${ikiHane(t.getUTCDate())}`;
}

/** Türkiye kalıcı olarak UTC+3'tür */
function istanbulIso(gunStr: string, saat: number): Date {
  const [y, m, d] = gunStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, saat - 3, 0, 0, 0));
}

export function HizliRandevuModal({ kapat, tamamlandi, varsayilanBrans }: { kapat: () => void; tamamlandi: () => void; varsayilanBrans?: string }) {
  const { kullanici } = useKimlik();
  const toast = useToast();
  const sinav = kullanici?.profil?.sinav_turu || 'TYT';
  const bugun = useMemo(() => istanbulBugun(), []);
  const maksGun = useMemo(() => tarihEkle(bugun, 56), [bugun]);

  const [brans, setBrans] = useState(varsayilanBrans && TUM_BRANSLAR.includes(varsayilanBrans) ? varsayilanBrans : TUM_BRANSLAR[0]);
  const [gun, setGun] = useState(bugun);
  const [seciliSaat, setSeciliSaat] = useState<number | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const simdi = Date.now();
  const enErkenMs = simdi + 15 * 60_000;

  const secilenZaman = seciliSaat !== null ? istanbulIso(gun, seciliSaat) : null;
  const gecerliSaat = secilenZaman ? secilenZaman.getTime() >= enErkenMs : false;

  const gonder = async () => {
    if (!secilenZaman || !gecerliSaat) return;
    setGonderiliyor(true);
    setHata(null);
    try {
      const r = await api<{ mesaj: string; bildirilen_egitmen_sayisi: number }>('/hizli-randevular', {
        method: 'POST',
        govde: { brans_adi: brans, baslangic_zamani: secilenZaman.toISOString() },
      });
      if (r.bildirilen_egitmen_sayisi > 0) toast.basari(r.mesaj);
      else toast.bilgi(r.mesaj);
      tamamlandi();
      kapat();
    } catch (e) {
      setHata(hataMesaji(e));
    } finally {
      setGonderiliyor(false);
    }
  };

  return (
    <Modal
      acik
      kapat={kapat}
      baslik="Hızlı Randevu Talebi"
      aciklama="Her gün, her saat başı ve her branş için 60 dakikalık talep açabilirsin."
      genislik="max-w-2xl"
      altBilgi={
        <>
          <Buton varyant="cerceve" onClick={kapat}>Vazgeç</Buton>
          <Buton ikon={Zap} disabled={!secilenZaman || !gecerliSaat} yukleniyor={gonderiliyor} onClick={gonder}>
            Talep Oluştur
          </Buton>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-acikmavi px-4 py-3 text-sm text-lacivert">
          <Rozet ton="lacivert">{sinav}</Rozet>
          <span>Bu branş ve seviyedeki doğrulanmış eğitmenlere anlık bildirim gider. İlk kabul eden eğitmenle 60 dakikalık birebir oda oluşur; eğitmen kabul edene kadar oda açılmaz.</span>
        </div>

        {hata && <UyariKutusu ton="hata">{hata}</UyariKutusu>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Secim
            etiket="Ders branşı"
            value={brans}
            onChange={(e) => setBrans(e.target.value)}
            secenekler={TUM_BRANSLAR}
          />
          <div>
            <label htmlFor="hizli-randevu-tarih" className="mb-1.5 block text-sm font-semibold text-lacivert">
              Tarih
            </label>
            <input
              id="hizli-randevu-tarih"
              type="date"
              min={bugun}
              max={maksGun}
              value={gun}
              onChange={(e) => {
                setGun(e.target.value);
                setSeciliSaat(null);
                setHata(null);
              }}
              className="w-full rounded-xl border border-kenar bg-white px-3.5 py-2.5 text-sm text-metin outline-none transition focus:border-birincil focus:ring-2 focus:ring-birincil/20"
            />
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-lacivert">
            <Clock className="h-4 w-4 text-birincil" aria-hidden />
            Saat başı seçin (60 dakika · Türkiye saati)
          </legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {SAATLER.map((s) => {
              const dt = istanbulIso(gun, s);
              const uygun = dt.getTime() >= enErkenMs;
              const secili = seciliSaat === s && uygun;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={!uygun}
                  onClick={() => { setSeciliSaat(s); setHata(null); }}
                  className={cx(
                    'rounded-xl border px-2 py-2.5 text-sm font-semibold tabular-nums transition',
                    !uygun
                      ? 'cursor-not-allowed border-kenar bg-zemin text-soluk/60 line-through'
                      : secili
                        ? 'border-birincil bg-birincil text-white shadow-sm'
                        : 'border-kenar bg-white text-metin hover:border-birincil hover:bg-acikmavi'
                  )}
                  aria-pressed={secili}
                >
                  {ikiHane(s)}:00
                </button>
              );
            })}
          </div>
        </fieldset>

        {secilenZaman && gecerliSaat && (
          <div className="flex items-start gap-2 rounded-xl border border-birincil/30 bg-acikmavi/60 p-3.5 text-sm text-lacivert" aria-live="polite">
            <CalendarPlus className="mt-0.5 h-4 w-4 shrink-0 text-birincil" aria-hidden />
            <p>
              <strong>{brans}</strong> ({sinav}) ·{' '}
              {secilenZaman.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', weekday: 'long', day: 'numeric', month: 'long' })}{' '}
              · <strong>{ikiHane(seciliSaat!)}:00–{ikiHane((seciliSaat! + 1) % 24)}:00</strong> (60 dakika)
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
