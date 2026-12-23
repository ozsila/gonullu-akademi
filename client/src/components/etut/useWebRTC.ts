import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

type Sinyal = { aciklama?: RTCSessionDescriptionInit; aday?: RTCIceCandidateInit; yeni?: boolean; hazir?: boolean; merhaba?: boolean; no?: number };
export type BaglantiDurumu = 'bekleniyor' | 'baglaniyor' | 'bagli' | 'kesildi' | 'basarisiz';

/**
 * 1:1 WebRTC bağlantısı. Eğitmen teklif (offer) eden taraftır; öğrenci yanıtlar.
 * Sinyalleşme Socket.io üzerinden yalnızca oturum katılımcıları arasında iletilir.
 * Kamera/mikrofon kapatma ve düşük bant modu yeniden müzakere gerektirmez (track.enabled).
 */
export function useWebRTC({ soket, etkin, teklifci, yerelAkis, iceSunuculari, karsiId }: { soket: Socket; etkin: boolean; teklifci: boolean; yerelAkis: MediaStream | null; iceSunuculari: RTCIceServer[]; karsiId: number }) {
  const pc = useRef<RTCPeerConnection | null>(null);
  const bekleyenAdaylar = useRef<RTCIceCandidateInit[]>([]);
  const kesintiZamani = useRef<number | null>(null);
  const no = useRef(0); // müzakere numarası: eski bağlantıya ait yanıt/adayları ayıklar
  const yenidenDeneRef = useRef<() => void>(() => {});
  const [uzakAkis, setUzakAkis] = useState<MediaStream | null>(null);
  const [durum, setDurum] = useState<BaglantiDurumu>('bekleniyor');
  const yerel = useRef(yerelAkis);
  yerel.current = yerelAkis;
  const ekranIzi = useRef<MediaStreamTrack | null>(null);
  const ice = useRef(iceSunuculari);
  ice.current = iceSunuculari;

  const gonder = useCallback((veri: Sinyal) => soket.emit('rtc:sinyal', { ...veri, no: no.current }), [soket]);

  const kapat = useCallback(() => {
    if (kesintiZamani.current) { clearTimeout(kesintiZamani.current); kesintiZamani.current = null; }
    pc.current?.getSenders().forEach((s) => { try { pc.current?.removeTrack(s); } catch { /* yok say */ } });
    pc.current?.close();
    pc.current = null;
    bekleyenAdaylar.current = [];
    setUzakAkis(null);
  }, []);

  const olustur = useCallback(() => {
    kapat();
    const p = new RTCPeerConnection({ iceServers: ice.current, bundlePolicy: 'max-bundle' });
    pc.current = p;
    const akis = yerel.current;
    const turler = new Set<string>();
    akis?.getTracks().forEach((t) => {
      const iz = t.kind === 'video' && ekranIzi.current ? ekranIzi.current : t;
      p.addTrack(iz, akis);
      turler.add(t.kind);
    });
    if (!turler.has('video') && ekranIzi.current) {
      p.addTrack(ekranIzi.current, akis || new MediaStream([ekranIzi.current]));
      turler.add('video');
    }
    if (teklifci) {
      // Yerel cihaz yoksa da karşı tarafın görüntü/sesini alabilmek için
      if (!turler.has('audio')) p.addTransceiver('audio', { direction: 'recvonly' });
      if (!turler.has('video')) p.addTransceiver('video', { direction: 'recvonly' });
    }
    const uzak = new MediaStream();
    p.ontrack = (e) => { uzak.addTrack(e.track); setUzakAkis(new MediaStream(uzak.getTracks())); e.track.onunmute = () => setUzakAkis(new MediaStream(uzak.getTracks())); };
    p.onicecandidate = (e) => { if (e.candidate) gonder({ aday: e.candidate.toJSON() }); };
    p.onconnectionstatechange = () => {
      const s = p.connectionState;
      if (pc.current !== p) return;
      if (s === 'connected') { setDurum('bagli'); if (kesintiZamani.current) { clearTimeout(kesintiZamani.current); kesintiZamani.current = null; } }
      else if (s === 'connecting' || s === 'new') setDurum('baglaniyor');
      else if (s === 'disconnected') {
        setDurum('kesildi');
        // Kısa kesintilerde ICE kendiliğinden toparlanır; 6 sn içinde düzelmezse yeniden kur
        kesintiZamani.current = window.setTimeout(() => { if (pc.current === p && p.connectionState !== 'connected') yenidenDeneRef.current(); }, 6000);
      } else if (s === 'failed') { setDurum('basarisiz'); yenidenDeneRef.current(); }
    };
    return p;
  }, [kapat, gonder, teklifci]); // eslint-disable-line react-hooks/exhaustive-deps

  const sonTeklif = useRef(0);
  const teklifEt = useCallback(async () => {
    if (Date.now() - sonTeklif.current < 1500 && pc.current && pc.current.connectionState !== 'failed') return; // yinelenen "hazır" sinyalleri
    sonTeklif.current = Date.now();
    no.current += 1;
    const p = olustur();
    setDurum('baglaniyor');
    const teklif = await p.createOffer();
    await p.setLocalDescription(teklif);
    gonder({ aciklama: p.localDescription!.toJSON(), yeni: true });
  }, [olustur, gonder]);

  const yenidenDene = useCallback(() => {
    if (teklifci) teklifEt().catch(() => setDurum('basarisiz'));
    else gonder({ hazir: true });
  }, [teklifci, teklifEt, gonder]);
  yenidenDeneRef.current = yenidenDene;

  useEffect(() => {
    if (!etkin) return;
    const sinyal = async ({ veri }: { gonderen: number; veri: Sinyal }) => {
      try {
        if (veri.merhaba && !teklifci) gonder({ hazir: true });
        if (veri.hazir && teklifci) await teklifEt();
        if (teklifci && veri.no !== undefined && (veri.aciklama || veri.aday) && veri.no !== no.current) return; // eski müzakere
        if (!teklifci && veri.aday && veri.no !== no.current) return;
        if (veri.aciklama) {
          if (veri.aciklama.type === 'offer') {
            if (teklifci) return; // teklifçi teklif kabul etmez
            if (veri.yeni || !pc.current) { no.current = veri.no ?? 0; olustur(); }
            const p = pc.current!;
            setDurum('baglaniyor');
            await p.setRemoteDescription(veri.aciklama);
            for (const a of bekleyenAdaylar.current.splice(0)) await p.addIceCandidate(a).catch(() => {});
            await p.setLocalDescription(await p.createAnswer());
            gonder({ aciklama: p.localDescription!.toJSON() });
          } else if (veri.aciklama.type === 'answer' && pc.current?.signalingState === 'have-local-offer') {
            await pc.current.setRemoteDescription(veri.aciklama);
            for (const a of bekleyenAdaylar.current.splice(0)) await pc.current.addIceCandidate(a).catch(() => {});
          }
        }
        if (veri.aday) {
          if (pc.current?.remoteDescription) await pc.current.addIceCandidate(veri.aday).catch(() => {});
          else bekleyenAdaylar.current.push(veri.aday);
        }
      } catch (e) {
        console.warn('[webrtc]', e);
      }
    };
    const ayrildi = ({ kullanici_id }: { kullanici_id: number }) => { if (kullanici_id === karsiId) { kapat(); setDurum('bekleniyor'); } };
    soket.on('rtc:sinyal', sinyal);
    soket.on('rtc:katilimci-ayrildi', ayrildi);
    // Odaya girince karşı tarafa haber ver: öğrenci "hazırım", eğitmen "merhaba" der
    gonder(teklifci ? { merhaba: true } : { hazir: true });
    return () => { soket.off('rtc:sinyal', sinyal); soket.off('rtc:katilimci-ayrildi', ayrildi); };
  }, [etkin, soket, teklifci, teklifEt, olustur, gonder, kapat, karsiId]);

  // Yerel akış değişince (ör. izin sonradan verildi) bağlantıyı yenile
  useEffect(() => {
    if (!etkin || !pc.current) return;
    const mevcut = pc.current.getSenders().map((s) => s.track?.id).filter(Boolean).sort().join();
    const beklenen = (yerelAkis?.getTracks() || []).map((t) => (t.kind === 'video' && ekranIzi.current ? ekranIzi.current.id : t.id));
    if (ekranIzi.current && !beklenen.includes(ekranIzi.current.id)) beklenen.push(ekranIzi.current.id);
    const yeni = beklenen.sort().join();
    if (mevcut !== yeni) yenidenDene();
  }, [yerelAkis, etkin, yenidenDene]);

  /** Mevcut video göndericisini replaceTrack ile değiştirir (yeniden müzakere gerekmez). */
  const videoTrackDegistir = useCallback(async (yeniTrack: MediaStreamTrack | null) => {
    ekranIzi.current = yeniTrack;
    const p = pc.current;
    if (!p) return;
    const videoTr = p.getTransceivers().find((t) => t.receiver.track?.kind === 'video');
    const sender = videoTr?.sender || p.getSenders().find((s) => s.track?.kind === 'video');
    const hedef = yeniTrack ?? yerel.current?.getVideoTracks()[0] ?? null;
    if (sender) {
      if (videoTr && hedef && (videoTr.direction === 'recvonly' || videoTr.direction === 'inactive')) {
        videoTr.direction = 'sendrecv';
        await sender.replaceTrack(hedef);
        await yenidenDene();
        return;
      }
      await sender.replaceTrack(hedef);
      return;
    }
    if (hedef) {
      p.addTrack(hedef, yerel.current || new MediaStream([hedef]));
      await yenidenDene();
    }
  }, [yenidenDene]);

  useEffect(() => () => kapat(), [kapat]);

  /** Bağlantı kalitesi: RTT (ms) */
  const rttOlc = useCallback(async () => {
    if (!pc.current) return null;
    const rapor = await pc.current.getStats();
    let rtt: number | null = null;
    rapor.forEach((s) => { if (s.type === 'candidate-pair' && s.state === 'succeeded' && s.currentRoundTripTime != null) rtt = Math.round(s.currentRoundTripTime * 1000); });
    return rtt;
  }, []);

  return { uzakAkis, durum, kapat, rttOlc, yenidenDene, videoTrackDegistir };
}
