const parcaBicim = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
});

/** Verilen anın İstanbul saatindeki bileşenleri */
export function istanbulZamani(tarih) {
  const p = Object.fromEntries(parcaBicim.formatToParts(tarih).map((x) => [x.type, x.value]));
  return { yil: Number(p.year), ay: Number(p.month), gun: Number(p.day), saat: Number(p.hour) % 24, dakika: Number(p.minute) };
}

export const tarihSaatMetni = (t) =>
  new Date(t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', weekday: 'long', hour: '2-digit', minute: '2-digit' });
