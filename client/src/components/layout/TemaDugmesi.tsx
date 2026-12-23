import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const ANAHTAR = 'tema';
const okuKoyu = () => { try { return localStorage.getItem(ANAHTAR) === 'koyu'; } catch { return false; } };
// Sayfa açılırken kayıtlı temayı uygular
if (okuKoyu()) document.documentElement.classList.add('dark');

/** Açık / koyu mod düğmesi */
export function TemaDugmesi() {
  const [koyu, setKoyu] = useState(() => document.documentElement.classList.contains('dark'));
  const degistir = () => {
    const yeni = !koyu;
    document.documentElement.classList.toggle('dark', yeni);
    try { localStorage.setItem(ANAHTAR, yeni ? 'koyu' : 'acik'); } catch { /* depolama kapalı olabilir */ }
    setKoyu(yeni);
  };
  return (
    <button type="button" onClick={degistir} aria-pressed={koyu} aria-label="Koyu mod" title={koyu ? 'Açık moda geç' : 'Koyu moda geç'}
      className="rounded-full p-2.5 text-lacivert hover:bg-acikmavi active:bg-[#F6E3A1] active:text-lacivert-koyu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil">
      {koyu ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
    </button>
  );
}
