import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Mic, MicOff, Video, VideoOff, MonitorUp, MonitorOff, Wifi, WifiOff, PhoneOff, LogOut, Eye, Clock, CalendarClock, CheckCircle2, AlertTriangle,
  Signal, MessageSquare, PenTool, RefreshCw, Users,
} from 'lucide-react';
import { Avatar, Buton, Kart, Rozet, OnayPenceresi, Yukleniyor, HataKutusu, UyariKutusu, cx } from '../../components/ui';
import { Logo } from '../../components/layout/Logo';
import { Tahta } from '../../components/etut/Tahta';
import { Sohbet, type SohbetMesaji } from '../../components/etut/Sohbet';
import { useWebRTC, type BaglantiDurumu } from '../../components/etut/useWebRTC';
import { DegerlendirmeModal } from '../../components/ortak/DegerlendirmeModal';
import { useVeri } from '../../lib/useVeri';
import { soketAl } from '../../lib/soket';
import { useKimlik } from '../../context/Kimlik';
import { useToast } from '../../context/Bildirimler';
import { gunAyGun, saat, ROL_YOLU } from '../../lib/bicim';
import type { Cizim } from '../../lib/tahta';

interface Kisi { kullanici_id: number; gorunen_ad: string; bas_harfler: string }
interface OdaBilgi {
  oturum_id: number; oturum_durumu: string; brans_adi: string; planlanan_baslangic: string; baslama_zamani: string | null; bitis_zamani: string | null;
  ogrenci: Kisi & { sinav_turu: string; sinif: string }; egitmen: Kisi; erisim: 'katilimci' | 'gozlemci'; rolum: 'ogrenci' | 'egitmen' | 'gozlemci'; katilabilir: boolean; degerlendirdim: boolean;
}
interface Katilimci extends Kisi { rol: string; medya: { kamera: boolean; mikrofon: boolean; dusuk_bant: boolean; ekran_paylasimi?: boolean } | null }
interface Bitis { neden: string; bitiren_id: number | null; sure_dakika: number }

const ikiHane = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
const sureMetni = (ms: number) => `${ikiHane(ms / 60000)}:${ikiHane((ms % 60000) / 1000)}`;

/** <video> öğesine MediaStream bağlar */
function VideoKutusu({ akis, ad, harfler, sessiz, kamera, mikrofon, etiket, ayna, sigdir }: { akis: MediaStream | null; ad: string; harfler: string; sessiz?: boolean; kamera: boolean; mikrofon: boolean; etiket: string; ayna?: boolean; sigdir?: 'cover' | 'contain' }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current && ref.current.srcObject !== akis) ref.current.srcObject = akis; }, [akis]);
  const goruntuVar = !!akis && kamera && akis.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted);
  return (
    <figure className="relative aspect-video overflow-hidden rounded-xl bg-lacivert" aria-label={etiket}>
      <video ref={ref} autoPlay playsInline muted={sessiz} className={cx('h-full w-full', sigdir === 'contain' ? 'object-contain' : 'object-cover', !goruntuVar && 'invisible', ayna && '-scale-x-100')} />
      {!goruntuVar && <div className="absolute inset-0 flex items-center justify-center"><Avatar harfler={harfler} boyut="lg" className="!bg-white/15 !text-white" /></div>}
      <figcaption className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-md bg-black/55 px-2 py-0.5 text-xs font-medium text-white">
        {!mikrofon && <MicOff className="h-3 w-3" aria-label="Mikrofon kapalı" />}{ad}
      </figcaption>
    </figure>
  );
}

function BaglantiRozeti({ durum, rtt }: { durum: BaglantiDurumu; rtt: number | null }) {
  const m: Record<BaglantiDurumu, [string, 'basari' | 'uyari' | 'hata' | 'notr']> = {
    bekleniyor: ['Karşı taraf bekleniyor', 'notr'], baglaniyor: ['Bağlanıyor…', 'uyari'], bagli: ['Görüntülü bağlantı kuruldu', 'basari'], kesildi: ['Bağlantı zayıf, yeniden deneniyor…', 'uyari'], basarisiz: ['Bağlantı kurulamadı', 'hata'],
  };
  return <Rozet ton={m[durum][1]} ikon={durum === 'bagli' ? Signal : durum === 'bekleniyor' ? Users : WifiOff}>{m[durum][0]}{durum === 'bagli' && rtt != null ? ` · ${rtt} ms` : ''}</Rozet>;
}

// ------------------------------------------------------------------ CİHAZ HAZIRLIĞI
async function medyaAl(video: boolean): Promise<{ akis: MediaStream | null; hata: string | null }> {
  if (!navigator.mediaDevices?.getUserMedia) return { akis: null, hata: 'Tarayıcınız kamera/mikrofon erişimini desteklemiyor ya da sayfa güvenli (HTTPS) bağlantıyla açılmadı.' };
  const ses = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  try {
    return { akis: await navigator.mediaDevices.getUserMedia({ audio: ses, video: video ? { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 } } : false }), hata: null };
  } catch (e) {
    if (video) {
      try { return { akis: await navigator.mediaDevices.getUserMedia({ audio: ses }), hata: 'Kameraya erişilemedi; yalnızca sesle katılabilirsiniz.' }; } catch { /* devam */ }
    }
    const ad = (e as DOMException).name;
    return { akis: null, hata: ad === 'NotAllowedError' ? 'Kamera ve mikrofon izni verilmedi. Tarayıcı adres çubuğundaki izin simgesinden izin verebilir veya yalnızca sohbet ve tahta ile katılabilirsiniz.' : 'Kamera veya mikrofon bulunamadı. Yalnızca sohbet ve beyaz tahta ile katılabilirsiniz.' };
  }
}

function Hazirlik({ bilgi, akis, setAkis, katil }: { bilgi: OdaBilgi; akis: MediaStream | null; setAkis: (a: MediaStream | null) => void; katil: (ayar: { kamera: boolean; mikrofon: boolean; dusukBant: boolean }) => void }) {
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [kamera, setKamera] = useState(true);
  const [mikrofon, setMikrofon] = useState(true);
  const [dusukBant, setDusukBant] = useState(false);
  const iste = useCallback(async () => {
    setYukleniyor(true);
    akis?.getTracks().forEach((t) => t.stop());
    const r = await medyaAl(true);
    setAkis(r.akis); setHata(r.hata); setYukleniyor(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { iste(); }, [iste]);
  useEffect(() => { akis?.getVideoTracks().forEach((t) => (t.enabled = kamera && !dusukBant)); }, [kamera, dusukBant, akis]);
  useEffect(() => { akis?.getAudioTracks().forEach((t) => (t.enabled = mikrofon)); }, [mikrofon, akis]);
  const karsi = bilgi.rolum === 'ogrenci' ? bilgi.egitmen : bilgi.ogrenci;
  const kameraVar = !!akis?.getVideoTracks().length;
  const mikVar = !!akis?.getAudioTracks().length;
  return (
    <main id="ana-icerik" className="mx-auto grid w-full max-w-5xl gap-6 p-4 py-8 lg:grid-cols-[1.3fr_1fr]">
      <Kart className="p-4">
        <VideoKutusu akis={akis} ad="Siz" harfler="SİZ" sessiz ayna kamera={kamera && !dusukBant && kameraVar} mikrofon={mikrofon && mikVar} etiket="Kamera önizlemesi" />
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Buton varyant={mikrofon && mikVar ? 'ikincil' : 'cerceve'} ikon={mikrofon && mikVar ? Mic : MicOff} disabled={!mikVar} onClick={() => setMikrofon(!mikrofon)} aria-pressed={mikrofon}>{mikrofon ? 'Mikrofon açık' : 'Mikrofon kapalı'}</Buton>
          <Buton varyant={kamera && kameraVar ? 'ikincil' : 'cerceve'} ikon={kamera && kameraVar ? Video : VideoOff} disabled={!kameraVar || dusukBant} onClick={() => setKamera(!kamera)} aria-pressed={kamera}>{kamera ? 'Kamera açık' : 'Kamera kapalı'}</Buton>
          <Buton varyant={dusukBant ? 'ikincil' : 'cerceve'} ikon={dusukBant ? WifiOff : Wifi} onClick={() => setDusukBant(!dusukBant)} aria-pressed={dusukBant}>Düşük bant (yalnızca ses)</Buton>
        </div>
        {hata && <UyariKutusu ton="uyari" className="mt-4">{hata} <button type="button" onClick={iste} className="ml-1 font-semibold underline">Tekrar dene</button></UyariKutusu>}
      </Kart>
      <Kart className="flex flex-col p-6">
        <p className="text-sm font-semibold text-birincil-koyu">Canlı etüde katılmak üzeresiniz</p>
        <h1 className="mt-1 text-2xl font-bold text-lacivert">{bilgi.brans_adi} etüdü</h1>
        <div className="mt-4 flex items-center gap-3"><Avatar harfler={karsi.bas_harfler} /><div><p className="font-semibold">{karsi.gorunen_ad}</p><p className="text-sm text-soluk">{bilgi.rolum === 'ogrenci' ? 'Gönüllü eğitmen' : `${bilgi.ogrenci.sinav_turu} · ${bilgi.ogrenci.sinif}`}</p></div></div>
        <dl className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-zemin p-3 text-sm">
          <div><dt className="text-xs text-soluk">Tarih</dt><dd className="font-semibold">{gunAyGun(bilgi.planlanan_baslangic)}</dd></div>
          <div><dt className="text-xs text-soluk">Saat · süre</dt><dd className="font-semibold">{saat(bilgi.planlanan_baslangic)} · 60 dk</dd></div>
        </dl>
        <ul className="mt-4 space-y-1.5 text-sm text-soluk">
          <li>• 60 dakikalık süre odaya ilk katılımla başlar ve dolduğunda oda otomatik kapanır.</li>
          <li>• Görüntü ve ses kaydedilmez. Sohbet ve tahta güvenlik amacıyla saklanır.</li>
          <li>• Kişisel iletişim bilgisi (telefon, adres, sosyal medya) paylaşmayın.</li>
        </ul>
        <Buton className="mt-auto" boyut="lg" tamGenislik ikon={Video} disabled={yukleniyor} yukleniyor={yukleniyor} onClick={() => katil({ kamera, mikrofon, dusukBant })}>Odaya katıl</Buton>
      </Kart>
    </main>
  );
}

// ------------------------------------------------------------------ ODA
function Oda({ bilgi, yerelAkis, ayar, bitti }: { bilgi: OdaBilgi; yerelAkis: MediaStream | null; ayar: { kamera: boolean; mikrofon: boolean; dusukBant: boolean }; bitti: (b: Bitis) => void }) {
  const { kullanici } = useKimlik();
  const toast = useToast();
  const yonlendir = useNavigate();
  const soket = useMemo(() => soketAl(), []);
  const gozlemci = bilgi.rolum === 'gozlemci';
  const benimId = kullanici!.kullanici_id;
  const karsi = bilgi.rolum === 'egitmen' ? bilgi.ogrenci : bilgi.egitmen;
  const [katildi, setKatildi] = useState(false);
  const [katilHata, setKatilHata] = useState<string | null>(null);
  const [cizimler, setCizimler] = useState<Cizim[]>([]);
  const [mesajlar, setMesajlar] = useState<SohbetMesaji[]>([]);
  const [bitis, setBitis] = useState<number | null>(null);
  const [ofset, setOfset] = useState(0);
  const [simdi, setSimdi] = useState(Date.now());
  const [katilimcilar, setKatilimcilar] = useState<Katilimci[]>([]);
  const [ice, setIce] = useState<RTCIceServer[]>([]);
  const [kamera, setKamera] = useState(ayar.kamera);
  const [mikrofon, setMikrofon] = useState(ayar.mikrofon);
  const [dusukBant, setDusukBant] = useState(ayar.dusukBant);
  const [ekranPaylasimi, setEkranPaylasimi] = useState(false);
  const [ekranAkisi, setEkranAkisi] = useState<MediaStream | null>(null);
  const ekranAkisRef = useRef<MediaStream | null>(null);
  ekranAkisRef.current = ekranAkisi;
  const uzakEkranRef = useRef<HTMLVideoElement>(null);
  const [anaGorunum, setAnaGorunum] = useState<'tahta' | 'ekran'>('tahta');
  const [soketBagli, setSoketBagli] = useState(soket.connected);
  const [gecikme, setGecikme] = useState<number | null>(null);
  const [rtt, setRtt] = useState<number | null>(null);
  const [bitirOnay, setBitirOnay] = useState(false);
  const [mobilPanel, setMobilPanel] = useState<'tahta' | 'sohbet' | 'ekran'>('tahta');
  const [okunmamis, setOkunmamis] = useState(0);
  const uyarildi = useRef(false);
  const ekranDestegi = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

  const katil = useCallback(() => {
    soket.timeout(10000).emit('oturum:katil', { oturum_id: bilgi.oturum_id }, (err: unknown, r: any) => {
      if (err) { setKatilHata('Sunucuya bağlanılamadı. Bağlantınız geri geldiğinde otomatik olarak yeniden denenecek.'); return; }
      if (r?.hata) { setKatilHata(r.hata); return; }
      setKatilHata(null);
      setOfset(r.sunucu_zamani - Date.now());
      setBitis(r.bitis_zamani);
      setCizimler(r.cizimler);
      setMesajlar(r.sohbet);
      setIce(r.ice_sunuculari || []);
      setKatildi(true);
    });
  }, [soket, bilgi.oturum_id]);

  useEffect(() => {
    const baglandi = () => { setSoketBagli(true); katil(); };
    const koptu = () => setSoketBagli(false);
    const sohbet = (m: SohbetMesaji) => { setMesajlar((l) => (l.some((x) => x.mesaj_id === m.mesaj_id) ? l : [...l, m])); if (m.gonderen_id !== benimId) setOkunmamis((n) => n + 1); };
    const kisiler = (l: Katilimci[]) => setKatilimcilar(l);
    const sonlandi = (b: Bitis) => bitti(b);
    soket.on('connect', baglandi); soket.on('disconnect', koptu); soket.on('sohbet:mesaj', sohbet); soket.on('oturum:katilimcilar', kisiler); soket.on('oturum:bitti', sonlandi);
    if (soket.connected) katil(); else soket.connect();
    return () => {
      soket.off('connect', baglandi); soket.off('disconnect', koptu); soket.off('sohbet:mesaj', sohbet); soket.off('oturum:katilimcilar', kisiler); soket.off('oturum:bitti', sonlandi);
      soket.emit('oturum:ayril');
    };
  }, [soket, katil, benimId, bitti]);

  // Saat & gecikme ölçümü
  useEffect(() => { const t = setInterval(() => setSimdi(Date.now()), 1000); return () => clearInterval(t); }, []);
  const rtc = useWebRTC({ soket, etkin: katildi && !gozlemci, teklifci: bilgi.rolum === 'egitmen', yerelAkis, iceSunuculari: ice, karsiId: karsi.kullanici_id });
  useEffect(() => {
    const olc = async () => {
      const t0 = performance.now();
      soket.timeout(3000).emit('gecikme:olc', t0, (err: unknown) => { if (!err) setGecikme(Math.round((performance.now() - t0) / 2)); });
      setRtt(await rtc.rttOlc());
    };
    olc();
    const t = setInterval(olc, 5000);
    return () => clearInterval(t);
  }, [soket, rtc.rttOlc]); // eslint-disable-line react-hooks/exhaustive-deps

  // Yerel medya ayarları + karşı tarafın düşük bant isteği / ekran paylaşımı durumu
  const karsiMedya = katilimcilar.find((k) => k.kullanici_id === karsi.kullanici_id)?.medya;
  const karsiOdada = katilimcilar.some((k) => k.kullanici_id === karsi.kullanici_id);
  const karsiEkran = !dusukBant && karsiOdada && !!karsiMedya?.ekran_paylasimi;

  useEffect(() => {
    yerelAkis?.getVideoTracks().forEach((t) => (t.enabled = kamera && !dusukBant && !karsiMedya?.dusuk_bant));
    // Karşı taraf düşük bantta ise paylaşılan ekran da gönderilmez (kamerayla aynı kural)
    ekranAkisi?.getVideoTracks().forEach((t) => (t.enabled = !dusukBant && !karsiMedya?.dusuk_bant));
    yerelAkis?.getAudioTracks().forEach((t) => (t.enabled = mikrofon));
    if (katildi && !gozlemci) {
      soket.emit('medya:durum', {
        kamera: kamera && !!yerelAkis?.getVideoTracks().length && !dusukBant,
        mikrofon: mikrofon && !!yerelAkis?.getAudioTracks().length,
        dusuk_bant: dusukBant,
        ekran_paylasimi: ekranPaylasimi && !dusukBant,
      });
    }
  }, [kamera, mikrofon, dusukBant, ekranPaylasimi, ekranAkisi, karsiMedya?.dusuk_bant, yerelAkis, katildi, gozlemci, soket]);

  // Ekran paylaşımı durdurma: replaceTrack ile kameraya dön
  const ekranPaylasiminiDurdur = useCallback(async () => {
    const ak = ekranAkisRef.current;
    ekranAkisRef.current = null;
    if (ak) {
      ak.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
    }
    setEkranAkisi(null);
    setEkranPaylasimi(false);
    await rtc.videoTrackDegistir(null).catch(() => {});
  }, [rtc.videoTrackDegistir]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ekran paylaşımı başlatma: getDisplayMedia + replaceTrack
  const ekranPaylasiminiBaslat = useCallback(async () => {
    if (!ekranDestegi) {
      toast.hata('Tarayıcınız ekran paylaşımını desteklemiyor.');
      return;
    }
    if (dusukBant) {
      toast.bilgi('Ekran paylaşmak için önce düşük bant modunu kapatın.');
      return;
    }
    try {
      const akis = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const ekranIzi = akis.getVideoTracks()[0];
      if (!ekranIzi) {
        akis.getTracks().forEach((t) => t.stop());
        return;
      }
      if ('contentHint' in ekranIzi) {
        try { ekranIzi.contentHint = 'detail'; } catch { /* tarayıcı desteklemiyorsa yok say */ }
      }
      ekranIzi.onended = () => { void ekranPaylasiminiDurdur(); };
      await rtc.videoTrackDegistir(ekranIzi);
      setEkranAkisi(akis);
      setEkranPaylasimi(true);
    } catch (e) {
      const ad = (e as DOMException)?.name;
      if (ad === 'NotAllowedError' || ad === 'AbortError') return; // kullanıcı seçimi iptal etti
      await ekranPaylasiminiDurdur();
      toast.hata('Ekran paylaşımı başlatılamadı. Lütfen tekrar deneyin.');
    }
  }, [ekranDestegi, dusukBant, rtc.videoTrackDegistir, ekranPaylasiminiDurdur, toast]); // eslint-disable-line react-hooks/exhaustive-deps

  // Düşük bant açılırsa ekran paylaşımını kapat
  useEffect(() => {
    if (dusukBant && ekranPaylasimi) void ekranPaylasiminiDurdur();
  }, [dusukBant, ekranPaylasimi, ekranPaylasiminiDurdur]);

  // Odadan çıkılırken aktif ekran paylaşımı izini temizle
  useEffect(() => () => {
    ekranAkisRef.current?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  }, []);

  // Karşı taraf ekran paylaştığında büyük görünüme otomatik geç, bitince tahtaya dön
  useEffect(() => {
    if (karsiEkran) {
      setAnaGorunum('ekran');
      setMobilPanel('ekran');
    } else {
      setAnaGorunum('tahta');
      setMobilPanel((m) => (m === 'ekran' ? 'tahta' : m));
    }
  }, [karsiEkran]);

  // Büyük uzak ekran <video> öğesine MediaStream bağla (ses çiftlenmesin diye muted)
  useEffect(() => {
    if (uzakEkranRef.current && uzakEkranRef.current.srcObject !== rtc.uzakAkis) {
      uzakEkranRef.current.srcObject = rtc.uzakAkis;
    }
  }, [rtc.uzakAkis, karsiEkran]);

  // Düşük bant modunda gelen görüntüyü gösterme (karşı taraf da göndermeyi durdurur)
  const uzakVideoGoster = !dusukBant && (!!karsiMedya?.kamera || karsiEkran);

  const kalan = bitis ? bitis - (simdi + ofset) : null;
  useEffect(() => {
    if (kalan != null && kalan < 5 * 60_000 && kalan > 0 && !uyarildi.current) { uyarildi.current = true; toast.bilgi('Etüdün bitmesine 5 dakika kaldı.'); }
  }, [kalan, toast]);

  const bitir = () => {
    soket.timeout(8000).emit('oturum:bitir', null, (err: unknown, r: { hata?: string }) => {
      setBitirOnay(false);
      if (err || r?.hata) toast.hata(r?.hata || 'Etüt sonlandırılamadı, tekrar deneyin.');
    });
  };
  const ayril = () => yonlendir(gozlemci ? '/kurum/etutler' : ROL_YOLU[kullanici!.rol]);
  const gozlemciVar = katilimcilar.some((k) => k.rol === 'gozlemci');

  if (katilHata && !katildi) {
    return <main id="ana-icerik" className="mx-auto max-w-lg p-6"><HataKutusu mesaj={katilHata} tekrar={katil} /><Buton className="mt-4" varyant="cerceve" onClick={ayril}>Panele dön</Buton></main>;
  }
  if (!katildi) return <Yukleniyor metin="Etüt odasına bağlanılıyor…" className="min-h-[60vh]" />;

  return (
    <div className="flex h-[100dvh] flex-col bg-zemin">
      {/* Üst bilgi */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-kenar bg-white px-3 py-2 sm:px-4">
        <div className="hidden sm:block"><Logo /></div>
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold text-lacivert">{bilgi.brans_adi} · Canlı Etüt</h1>
          <p className="truncate text-xs text-soluk">{bilgi.egitmen.gorunen_ad} (eğitmen) · {bilgi.ogrenci.gorunen_ad} ({bilgi.ogrenci.sinav_turu})</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {gozlemci ? <Rozet ton="lacivert" ikon={Eye}>Gözlemci modu</Rozet> : gozlemciVar && <Rozet ton="uyari" ikon={Eye}>Kurum gözlemcisi odada</Rozet>}
          {!soketBagli && <Rozet ton="hata" ikon={WifiOff}>Bağlantı koptu, yeniden bağlanılıyor…</Rozet>}
          {!gozlemci && <BaglantiRozeti durum={karsiOdada ? rtc.durum : 'bekleniyor'} rtt={rtt} />}
          {gecikme != null && <span className="hidden text-xs text-soluk md:inline" title="Sunucu gecikmesi (tahta/sohbet)">Gecikme {gecikme} ms</span>}
          <div className={cx('flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-lg font-bold tabular-nums', kalan != null && kalan < 5 * 60_000 ? 'bg-[#FDECEC] text-hata-metin' : 'bg-acikmavi text-lacivert')} role="timer" aria-label={`Kalan süre ${kalan != null ? sureMetni(kalan) : ''}`}>
            <Clock className="h-4 w-4" aria-hidden />{kalan != null ? sureMetni(Math.max(0, kalan)) : '60:00'}
          </div>
        </div>
      </header>

      {/* Mobil sekmeler */}
      <div className="flex border-b border-kenar bg-white lg:hidden" role="tablist" aria-label="Oda görünümü">
        {([
          ...(karsiEkran ? ([['ekran', 'Paylaşılan ekran', MonitorUp]] as const) : []),
          ['tahta', 'Beyaz tahta', PenTool] as const,
          ['sohbet', `Sohbet${okunmamis ? ` (${okunmamis})` : ''}`, MessageSquare] as const,
        ]).map(([id, et, Ik]) => (
          <button key={id} role="tab" aria-selected={mobilPanel === id} onClick={() => { setMobilPanel(id); if (id === 'sohbet') setOkunmamis(0); }} className={cx('flex flex-1 items-center justify-center gap-2 py-2.5 text-sm font-semibold', mobilPanel === id ? 'border-b-2 border-birincil text-birincil-koyu' : 'text-soluk')}><Ik className="h-4 w-4" aria-hidden />{et}</button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 gap-3 p-2 sm:p-3 lg:grid-cols-[1fr_320px]">
        <section aria-label={karsiEkran && anaGorunum === 'ekran' ? 'Paylaşılan ekran' : 'Beyaz tahta'} className={cx('flex min-h-0 flex-col overflow-hidden rounded-2xl border border-kenar bg-white', mobilPanel === 'sohbet' && 'hidden lg:flex')}>
          {karsiEkran && (
            <div className="flex items-center justify-between gap-2 border-b border-kenar bg-acikmavi px-3 py-2 text-xs font-semibold text-lacivert">
              <span className="flex items-center gap-1.5"><MonitorUp className="h-4 w-4 text-birincil" aria-hidden />{karsi.gorunen_ad} ekranını paylaşıyor</span>
              <div className="hidden gap-1 lg:flex" role="group" aria-label="Ana alan görünümü">
                <button type="button" onClick={() => setAnaGorunum('ekran')} className={cx('rounded-lg px-2.5 py-1 transition', anaGorunum === 'ekran' ? 'bg-birincil text-white' : 'bg-white text-lacivert hover:bg-white/80')}>Ekran</button>
                <button type="button" onClick={() => setAnaGorunum('tahta')} className={cx('rounded-lg px-2.5 py-1 transition', anaGorunum === 'tahta' ? 'bg-birincil text-white' : 'bg-white text-lacivert hover:bg-white/80')}>Tahta</button>
              </div>
            </div>
          )}
          <div className={cx('relative min-h-0 flex-1 items-center justify-center bg-[#0F1E33]', karsiEkran && mobilPanel === 'ekran' ? 'flex' : 'hidden', karsiEkran && anaGorunum === 'ekran' ? 'lg:flex' : 'lg:hidden')}>
            <video ref={uzakEkranRef} autoPlay playsInline muted className="h-full w-full object-contain" aria-label={`${karsi.gorunen_ad} paylaşılan ekranı`} />
          </div>
          <div className={cx('min-h-0 flex-1', karsiEkran && mobilPanel === 'ekran' ? 'hidden' : 'block', karsiEkran && anaGorunum === 'ekran' ? 'lg:hidden' : 'lg:block')}>
            <Tahta soket={soket} baslangic={cizimler} saltOkunur={gozlemci} benimId={benimId} />
          </div>
        </section>
        <aside className={cx('flex min-h-0 flex-col gap-3', mobilPanel !== 'sohbet' && 'hidden lg:flex')} aria-label="Katılımcılar ve sohbet">
          {gozlemci ? (
            <Kart className="p-3 text-sm">
              <p className="mb-2 font-bold text-lacivert">Odadakiler</p>
              <ul className="space-y-1.5">{katilimcilar.map((k) => <li key={k.kullanici_id} className="flex items-center gap-2"><Avatar harfler={k.bas_harfler} boyut="sm" />{k.gorunen_ad}<span className="text-xs text-soluk">({k.rol === 'gozlemci' ? 'gözlemci' : k.rol === 'egitmen' ? 'eğitmen' : 'öğrenci'})</span></li>)}</ul>
              <p className="mt-3 text-xs text-soluk">Görüntü ve ses yalnızca öğrenci ile eğitmen arasında iletilir; gözlemciye aktarılmaz ve kaydedilmez. Katılımınız katılımcılara gösterilir ve denetim kaydına işlenir.</p>
            </Kart>
          ) : (
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              <VideoKutusu akis={uzakVideoGoster || karsiMedya?.mikrofon ? rtc.uzakAkis : null} ad={karsiEkran ? `${karsi.gorunen_ad} (ekran)` : karsi.gorunen_ad} harfler={karsi.bas_harfler} kamera={uzakVideoGoster} mikrofon={karsiMedya?.mikrofon ?? false} sigdir={karsiEkran ? 'contain' : 'cover'} etiket={`${karsi.gorunen_ad} görüntüsü`} />
              <VideoKutusu akis={ekranPaylasimi && ekranAkisi ? ekranAkisi : yerelAkis} ad={ekranPaylasimi ? 'Ekranınız paylaşılıyor' : 'Siz'} harfler={kullanici!.gorunen_ad.split(' ').map((p) => p[0]).join('').slice(0, 2)} sessiz ayna={!ekranPaylasimi} sigdir={ekranPaylasimi ? 'contain' : 'cover'} kamera={ekranPaylasimi ? !dusukBant : kamera && !dusukBant && !karsiMedya?.dusuk_bant} mikrofon={mikrofon && !!yerelAkis?.getAudioTracks().length} etiket={ekranPaylasimi ? 'Paylaştığınız ekran önizlemesi' : 'Sizin görüntünüz'} />
            </div>
          )}
          {!gozlemci && !karsiOdada && <p className="rounded-xl bg-white p-3 text-center text-xs text-soluk shadow-kart">{karsi.gorunen_ad} henüz odaya katılmadı.</p>}
          {!gozlemci && rtc.durum === 'basarisiz' && <UyariKutusu ton="uyari">Görüntülü bağlantı kurulamadı. Ağınız doğrudan bağlantıyı engelliyor olabilir. <button type="button" className="font-semibold underline" onClick={rtc.yenidenDene}>Yeniden dene</button> — tahta ve sohbet çalışmaya devam eder.</UyariKutusu>}
          <Kart className="min-h-[240px] flex-1 overflow-hidden"><Sohbet soket={soket} mesajlar={mesajlar} benimId={benimId} saltOkunur={gozlemci} kapali={!soketBagli} /></Kart>
        </aside>
      </div>

      {/* Kontroller */}
      <footer className="flex flex-wrap items-center justify-center gap-2 border-t border-kenar bg-white px-3 py-2.5" aria-label="Etüt kontrolleri">
        {!gozlemci && (<>
          <Buton varyant={mikrofon ? 'ikincil' : 'tehlike'} ikon={mikrofon ? Mic : MicOff} onClick={() => setMikrofon(!mikrofon)} disabled={!yerelAkis?.getAudioTracks().length} aria-pressed={!mikrofon}>{mikrofon ? 'Sesi kapat' : 'Sesi aç'}</Buton>
          <Buton varyant={kamera && !dusukBant ? 'ikincil' : 'cerceve'} ikon={kamera && !dusukBant ? Video : VideoOff} onClick={() => setKamera(!kamera)} disabled={!yerelAkis?.getVideoTracks().length || dusukBant || ekranPaylasimi} aria-pressed={!kamera}>{kamera ? 'Kamerayı kapat' : 'Kamerayı aç'}</Buton>
          <Buton
            varyant={ekranPaylasimi ? 'birincil' : 'cerceve'}
            ikon={ekranPaylasimi ? MonitorOff : MonitorUp}
            onClick={() => { if (ekranPaylasimi) void ekranPaylasiminiDurdur(); else void ekranPaylasiminiBaslat(); }}
            disabled={!ekranDestegi || dusukBant}
            aria-pressed={ekranPaylasimi}
            title={!ekranDestegi ? 'Tarayıcınız ekran paylaşımını desteklemiyor.' : dusukBant ? 'Düşük bant modunda ekran paylaşılamaz.' : undefined}
          >
            {ekranPaylasimi ? 'Paylaşımı durdur' : 'Ekranı paylaş'}
          </Buton>
          <Buton varyant={dusukBant ? 'ikincil' : 'cerceve'} ikon={dusukBant ? WifiOff : Wifi} onClick={() => setDusukBant(!dusukBant)} aria-pressed={dusukBant} title="Görüntüyü kapatıp yalnızca sesle devam eder">{dusukBant ? 'Düşük bant açık' : 'Düşük bant'}</Buton>
          {rtc.durum !== 'bagli' && karsiOdada && <Buton varyant="cerceve" ikon={RefreshCw} onClick={rtc.yenidenDene}>Bağlantıyı yenile</Buton>}
          <Buton varyant="tehlike" ikon={PhoneOff} onClick={() => setBitirOnay(true)}>Etüdü bitir</Buton>
        </>)}
        <Buton varyant="hayalet" ikon={LogOut} onClick={ayril}>{gozlemci ? 'Gözlemden çık' : 'Odadan ayrıl'}</Buton>
      </footer>
      <OnayPenceresi acik={bitirOnay} kapat={() => setBitirOnay(false)} onayla={bitir} tehlike baslik="Etüdü bitir" onayMetni="Etüdü bitir"
        mesaj="Etüt her iki katılımcı için de sonlandırılacak ve tamamlandı olarak kaydedilecek. Yalnızca bağlantınız koptuysa “Odadan ayrıl” seçeneğini kullanın; süre devam eder ve geri dönebilirsiniz." />
    </div>
  );
}

function Cerceve({ panel, children }: { panel: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zemin">
      <header className="flex items-center justify-between border-b border-kenar bg-white px-4 py-3"><Logo /><Buton varyant="hayalet" to={panel}>Panele dön</Buton></header>
      {children}
    </div>
  );
}

// ------------------------------------------------------------------ SAYFA
export default function CanliEtutOdasi() {
  const { id } = useParams();
  const oturumId = Number(id);
  const { kullanici, yukleniyor: kimlikYukleniyor } = useKimlik();
  const yonlendir = useNavigate();
  const { veri, yukleniyor, hata, yenile } = useVeri<{ oturum: OdaBilgi }>(kullanici && Number.isInteger(oturumId) ? `/oturumlar/${oturumId}` : null);
  const [asama, setAsama] = useState<'hazirlik' | 'oda' | 'bitti'>('hazirlik');
  const [akis, setAkis] = useState<MediaStream | null>(null);
  const [ayar, setAyar] = useState({ kamera: true, mikrofon: true, dusukBant: false });
  const [bitisBilgi, setBitisBilgi] = useState<Bitis | null>(null);
  const [degerlendir, setDegerlendir] = useState(false);
  const [degerlendirildi, setDegerlendirildi] = useState(false);
  const akisRef = useRef(akis);
  akisRef.current = akis;

  useEffect(() => { document.title = 'Canlı Etüt · Gönüllü Akademi'; }, []);
  useEffect(() => () => akisRef.current?.getTracks().forEach((t) => t.stop()), []);
  // Oda henüz açılmadıysa periyodik kontrol
  const bilgi = veri?.oturum;
  useEffect(() => {
    if (!bilgi || bilgi.katilabilir || !['onaylandi', 'beklemede'].includes(bilgi.oturum_durumu)) return;
    const t = setInterval(yenile, 20_000);
    return () => clearInterval(t);
  }, [bilgi, yenile]);

  const bitti = useCallback((b: Bitis) => {
    akisRef.current?.getTracks().forEach((t) => t.stop());
    setAkis(null);
    setBitisBilgi(b);
    setAsama('bitti');
  }, []);

  if (kimlikYukleniyor) return <Yukleniyor className="min-h-screen" />;
  if (!kullanici) return <Navigate to={`/giris?yonlendir=${encodeURIComponent(`/etut/${id}`)}`} replace />;
  const panel = ROL_YOLU[kullanici.rol];
  if (yukleniyor) return <Yukleniyor metin="Etüt bilgileri yükleniyor…" className="min-h-screen" />;
  if (hata || !bilgi) return <Cerceve panel={panel}><main id="ana-icerik" className="mx-auto max-w-lg p-6"><HataKutusu mesaj={hata || 'Etüt bulunamadı.'} tekrar={yenile} /></main></Cerceve>;

  if (asama === 'bitti' || bilgi.oturum_durumu === 'tamamlandi') {
    const katilimci = bilgi.rolum !== 'gozlemci';
    const karsi = bilgi.rolum === 'egitmen' ? bilgi.ogrenci : bilgi.egitmen;
    const degerlendirdi = bilgi.degerlendirdim || degerlendirildi;
    return (
      <Cerceve panel={panel}>
        <main id="ana-icerik" className="mx-auto max-w-lg p-6">
          <Kart className="p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E3F6EC]"><CheckCircle2 className="h-9 w-9 text-basari" aria-hidden /></div>
            <h1 className="mt-4 text-2xl font-bold text-lacivert">Etüt tamamlandı</h1>
            <p className="mt-2 text-soluk">{bitisBilgi ? (bitisBilgi.neden === 'sure_doldu' ? '60 dakikalık etüt süresi doldu.' : bitisBilgi.bitiren_id === kullanici.kullanici_id ? 'Etüdü siz sonlandırdınız.' : 'Etüt karşı taraf tarafından sonlandırıldı.') : 'Bu etüt sona erdi.'}
              {bitisBilgi && ` Toplam süre: ${bitisBilgi.sure_dakika} dakika.`}</p>
            <p className="mt-1 text-sm text-soluk">Etüt kaydı “tamamlandı” olarak güncellendi ve ilgili kişilere bildirim gönderildi.</p>
            <div className="mt-6 flex flex-col gap-2">
              {katilimci && !degerlendirdi && <Buton boyut="lg" onClick={() => setDegerlendir(true)}>Etüdü değerlendir</Buton>}
              {katilimci && degerlendirdi && <Rozet ton="basari" className="mx-auto">Değerlendirmeniz alındı, teşekkürler!</Rozet>}
              <Buton varyant="cerceve" onClick={() => yonlendir(bilgi.rolum === 'gozlemci' ? '/kurum/etutler' : panel)}>Panele dön</Buton>
            </div>
          </Kart>
        </main>
        {degerlendir && <DegerlendirmeModal oturumId={bilgi.oturum_id} karsiTaraf={karsi.gorunen_ad} kapat={() => setDegerlendir(false)} tamamlandi={() => setDegerlendirildi(true)} />}
      </Cerceve>
    );
  }

  if (bilgi.oturum_durumu === 'iptal') return <Cerceve panel={panel}><main id="ana-icerik" className="mx-auto max-w-lg p-6"><Kart className="p-8 text-center"><AlertTriangle className="mx-auto h-10 w-10 text-uyari" aria-hidden /><h1 className="mt-3 text-xl font-bold text-lacivert">Bu etüt iptal edildi</h1><Buton className="mt-5" to={panel}>Panele dön</Buton></Kart></main></Cerceve>;

  if (bilgi.rolum === 'gozlemci') {
    if (bilgi.oturum_durumu !== 'devam_ediyor') return <Cerceve panel={panel}><main id="ana-icerik" className="mx-auto max-w-lg p-6"><UyariKutusu>Gözlem yalnızca devam eden etütler için yapılabilir.</UyariKutusu></main></Cerceve>;
    return <Oda bilgi={bilgi} yerelAkis={null} ayar={{ kamera: false, mikrofon: false, dusukBant: true }} bitti={bitti} />;
  }

  if (!bilgi.katilabilir) {
    const acilis = new Date(bilgi.planlanan_baslangic).getTime() - 15 * 60_000;
    return (
      <Cerceve panel={panel}>
        <main id="ana-icerik" className="mx-auto max-w-lg p-6">
          <Kart className="p-8 text-center">
            <CalendarClock className="mx-auto h-10 w-10 text-birincil" aria-hidden />
            <h1 className="mt-3 text-xl font-bold text-lacivert">{bilgi.oturum_durumu === 'beklemede' ? 'Randevu eğitmen onayı bekliyor' : 'Etüt odası henüz açılmadı'}</h1>
            <p className="mt-2 text-soluk">{bilgi.brans_adi} · {gunAyGun(bilgi.planlanan_baslangic)} {saat(bilgi.planlanan_baslangic)}</p>
            <p className="mt-2 text-sm text-soluk">{bilgi.oturum_durumu === 'beklemede' ? 'Eğitmen randevuyu onayladığında bildirim alacaksınız.' : acilis > Date.now() ? `Oda ${saat(acilis)} itibarıyla (ders saatinden 15 dakika önce) açılır. Bu sayfa otomatik yenilenir.` : 'Katılım süresi geçti. Bu etüde artık katılamazsınız.'}</p>
            <Buton className="mt-5" varyant="cerceve" to={panel}>Panele dön</Buton>
          </Kart>
        </main>
      </Cerceve>
    );
  }

  if (asama === 'hazirlik') {
    return <Cerceve panel={panel}><Hazirlik bilgi={bilgi} akis={akis} setAkis={setAkis} katil={(a) => { setAyar(a); setAsama('oda'); }} /></Cerceve>;
  }
  return <Oda bilgi={bilgi} yerelAkis={akis} ayar={ayar} bitti={bitti} />;
}
