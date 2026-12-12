import multer from 'multer';
import { config } from '../config.js';
import { HttpHatasi } from '../lib/hatalar.js';

export function bulunamadi(req, res) {
  res.status(404).json({ hata: 'İstenen kaynak bulunamadı.', kod: 'BULUNAMADI' });
}

// eslint-disable-next-line no-unused-vars
export function hataYakalayici(err, req, res, _next) {
  if (err instanceof HttpHatasi) {
    return res.status(err.durum).json({ hata: err.message, kod: err.kod, alanlar: err.detay });
  }
  if (err instanceof multer.MulterError) {
    const mesaj = err.code === 'LIMIT_FILE_SIZE' ? 'Dosya boyutu en fazla 5 MB olabilir.'
      : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE' ? 'Beklenmeyen veya fazla sayıda dosya gönderildi.'
      : 'Dosya yüklenemedi.';
    return res.status(400).json({ hata: mesaj, kod: 'DOSYA' });
  }
  if (err?.type === 'entity.too.large') return res.status(413).json({ hata: 'İstek boyutu çok büyük.', kod: 'BOYUT' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ hata: 'Geçersiz istek gövdesi.', kod: 'GOVDE' });
  if (err?.code === '23505') return res.status(409).json({ hata: 'Bu kayıt zaten mevcut.', kod: 'CAKISMA' });
  if (err?.code === '23503') return res.status(409).json({ hata: 'İlişkili kayıtlar nedeniyle işlem yapılamadı.', kod: 'ILISKI' });
  if (err?.code === '23514' || err?.code === '22P02') return res.status(400).json({ hata: 'Geçersiz veri gönderildi.', kod: 'GECERSIZ' });
  console.error('[hata]', req.method, req.originalUrl, err);
  res.status(500).json({ hata: 'Beklenmeyen bir sunucu hatası oluştu. Lütfen daha sonra tekrar deneyin.', kod: 'SUNUCU', ...(config.isProd ? {} : { ayrinti: err?.message }) });
}
