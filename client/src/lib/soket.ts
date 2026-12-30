import { io, type Socket } from 'socket.io-client';

let soket: Socket | null = null;

/**
 * Canlı oda sunucusunun adresi. Boşsa site ile aynı adres kullanılır (Docker/Nginx, yerel geliştirme).
 * Site ve API ayrı yerlerde çalışıyorsa (ör. Vercel + Render) derleme sırasında VITE_SOKET_URL verilir.
 */
const SOKET_URL = import.meta.env.VITE_SOKET_URL as string | undefined;

/** Ayrı alan adındaki sunucu için kısa ömürlü bağlantı anahtarı; her (yeniden) bağlanmada yenisi alınır. */
function anahtarAl(cb: (veri: object) => void) {
  fetch('/api/kimlik/soket-anahtari', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : {}))
    .then((d: { anahtar?: string }) => cb({ anahtar: d.anahtar }))
    .catch(() => cb({}));
}

/** Oturum açmış kullanıcı için tek bir Socket.io bağlantısı (kimlik httpOnly çerezle veya kısa ömürlü anahtarla doğrulanır). */
export function soketAl(): Socket {
  if (!soket) {
    const ortak = { path: '/socket.io', transports: ['websocket', 'polling'], reconnectionDelayMax: 5000 };
    soket = SOKET_URL
      ? io(SOKET_URL, { ...ortak, auth: anahtarAl })
      : io({ ...ortak, withCredentials: true });
  }
  return soket;
}

export function soketKapat() {
  soket?.disconnect();
  soket = null;
}
