import nodemailer from 'nodemailer';
import { config } from '../config.js';

let tasiyici = null;
if (config.smtp) {
  tasiyici = nodemailer.createTransport({
    host: config.smtp.host, port: config.smtp.port, secure: config.smtp.secure, auth: config.smtp.auth,
  });
}

/** Testlerde son gönderilen e-postalar burada tutulur. */
export const gonderilenler = [];

export async function epostaGonder({ kime, konu, metin }) {
  if (config.isTest) { gonderilenler.push({ kime, konu, metin }); return; }
  if (!tasiyici) {
    // SMTP yapılandırılmamış (geliştirme): e-posta yalnızca sunucu günlüğüne yazılır.
    console.log(`\n[eposta:gelistirme] Kime: ${kime}\nKonu: ${konu}\n${metin}\n`);
    return;
  }
  await tasiyici.sendMail({ from: config.smtp.from, to: kime, subject: konu, text: metin });
}
