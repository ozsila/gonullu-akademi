import { io, type Socket } from 'socket.io-client';

let soket: Socket | null = null;

/** Oturum açmış kullanıcı için tek bir Socket.io bağlantısı (kimlik httpOnly çerezle doğrulanır). */
export function soketAl(): Socket {
  if (!soket) {
    soket = io({ path: '/socket.io', withCredentials: true, transports: ['websocket', 'polling'], reconnectionDelayMax: 5000 });
  }
  return soket;
}

export function soketKapat() {
  soket?.disconnect();
  soket = null;
}
