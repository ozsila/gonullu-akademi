export class HttpHatasi extends Error {
  constructor(durum, mesaj, kod = undefined, detay = undefined) {
    super(mesaj);
    this.durum = durum;
    this.kod = kod;
    this.detay = detay;
  }
}

export const hata = (durum, mesaj, kod, detay) => new HttpHatasi(durum, mesaj, kod, detay);

/** async route sarmalayıcı */
export const sar = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
