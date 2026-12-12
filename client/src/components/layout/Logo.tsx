import { Link } from 'react-router-dom';

export function LogoIsaret({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#1677C8" />
      <path d="M12 26 32 16l20 10-20 10z" fill="#fff" />
      <path d="M20 31v9c0 3.5 5.4 6.5 12 6.5S44 43.5 44 40v-9l-12 6z" fill="#EAF3FC" />
      <path d="M52 26v12" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="52" cy="40" r="2.6" fill="#fff" />
    </svg>
  );
}

export function Logo({ acik = false, to = '/' }: { acik?: boolean; to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-birincil" aria-label="Gönüllü Akademi ana sayfa">
      <LogoIsaret />
      <span className={`text-lg font-extrabold leading-none tracking-tight ${acik ? 'text-white' : 'text-lacivert'}`}>
        Gönüllü<span className={acik ? 'text-[#9CC9F0]' : 'text-birincil'}>Akademi</span>
      </span>
    </Link>
  );
}
