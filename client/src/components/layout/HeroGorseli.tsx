/** Eğitim, dayanışma, kitap ve dijital öğrenme temalı özgün vektör illüstrasyon (harici görsel yükü yok). */
export function HeroGorseli({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 560 480" className={className} role="img" aria-labelledby="hero-svg-baslik">
      <title id="hero-svg-baslik">Bir öğrenci ve gönüllü eğitmenin dijital beyaz tahta üzerinden birlikte çalıştığı, yanında sınav hazırlık kitaplarının bulunduğu illüstrasyon</title>
      <defs>
        <linearGradient id="hg-ekran" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#F8F5FE" /></linearGradient>
        <filter id="hg-golge" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="12" stdDeviation="16" floodColor="#2A1450" floodOpacity=".28" /></filter>
      </defs>
      <circle cx="300" cy="230" r="200" fill="#FFFFFF" opacity=".06" />
      <circle cx="300" cy="230" r="150" fill="#FFFFFF" opacity=".06" />
      {/* dizüstü bilgisayar */}
      <g filter="url(#hg-golge)">
        <rect x="120" y="92" width="340" height="226" rx="16" fill="#2A1450" />
        <rect x="132" y="104" width="316" height="202" rx="8" fill="url(#hg-ekran)" />
        <path d="M86 318h408l-22 26H108z" fill="#E6DFF2" />
        <rect x="262" y="320" width="56" height="6" rx="3" fill="#C9BEDD" />
      </g>
      {/* ekran içeriği: beyaz tahta + video */}
      <rect x="144" y="116" width="200" height="178" rx="8" fill="#FFFFFF" stroke="#E6DFF2" />
      <path d="M162 250c20-40 40-70 70-70s40 40 60 30 18-40 34-48" stroke="#7C3AED" strokeWidth="4" fill="none" strokeLinecap="round" />
      <text x="162" y="150" fontFamily="Inter Variable, Inter, Arial" fontSize="17" fontWeight="700" fill="#3B1F6B">x² + 5x + 6 = 0</text>
      <text x="162" y="176" fontFamily="Inter Variable, Inter, Arial" fontSize="14" fill="#16A36A" fontWeight="600">(x + 2)(x + 3) = 0 ✓</text>
      <circle cx="300" cy="262" r="16" fill="none" stroke="#E5A329" strokeWidth="3.5" />
      <rect x="354" y="116" width="82" height="62" rx="8" fill="#7C3AED" />
      <circle cx="395" cy="140" r="11" fill="#FCD9B8" /><path d="M375 172c4-14 12-20 20-20s16 6 20 20z" fill="#3B1F6B" />
      <rect x="354" y="186" width="82" height="62" rx="8" fill="#8B5CF6" />
      <circle cx="395" cy="210" r="11" fill="#E8B48F" /><path d="M383 204c2-9 22-11 24 2-6-5-18-6-24-2z" fill="#3B2A20" /><path d="M375 242c4-14 12-20 20-20s16 6 20 20z" fill="#16A36A" />
      <rect x="354" y="256" width="82" height="38" rx="8" fill="#F3EEFE" />
      <text x="395" y="280" textAnchor="middle" fontFamily="Inter Variable, Inter, Arial" fontSize="14" fontWeight="700" fill="#3B1F6B">42:18</text>
      {/* kitap yığını */}
      <g filter="url(#hg-golge)">
        <rect x="24" y="356" width="150" height="26" rx="4" fill="#16A36A" /><rect x="34" y="362" width="80" height="4" rx="2" fill="#fff" opacity=".7" />
        <rect x="36" y="330" width="140" height="26" rx="4" fill="#E5A329" /><rect x="46" y="336" width="70" height="4" rx="2" fill="#fff" opacity=".7" />
        <rect x="18" y="304" width="148" height="26" rx="4" fill="#FFFFFF" /><rect x="28" y="310" width="90" height="4" rx="2" fill="#7C3AED" />
        <rect x="30" y="278" width="132" height="26" rx="4" fill="#8B5CF6" /><rect x="40" y="284" width="64" height="4" rx="2" fill="#fff" opacity=".8" />
      </g>
      {/* yüzen kartlar */}
      <g filter="url(#hg-golge)">
        <rect x="372" y="20" width="176" height="62" rx="14" fill="#FFFFFF" />
        <circle cx="402" cy="51" r="16" fill="#F3EEFE" /><path d="M395 51l5 5 10-10" stroke="#7C3AED" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <text x="426" y="46" fontFamily="Inter Variable, Inter, Arial" fontSize="13" fontWeight="700" fill="#3B1F6B">60 dk birebir</text>
        <text x="426" y="64" fontFamily="Inter Variable, Inter, Arial" fontSize="11.5" fill="#5B6B80">ücretsiz etüt</text>
      </g>
      <g filter="url(#hg-golge)">
        <rect x="392" y="384" width="160" height="62" rx="14" fill="#FFFFFF" />
        <circle cx="422" cy="415" r="16" fill="#E7F6EF" /><path d="M414 408h8a4 4 0 014 4v12a3 3 0 00-3-3h-9zM430 408h-0" stroke="#0B7048" strokeWidth="2.6" fill="none" strokeLinejoin="round" />
        <text x="446" y="410" fontFamily="Inter Variable, Inter, Arial" fontSize="13" fontWeight="700" fill="#3B1F6B">Ücretsiz kitap</text>
        <text x="446" y="428" fontFamily="Inter Variable, Inter, Arial" fontSize="11.5" fill="#5B6B80">LGS · TYT · AYT</text>
      </g>
      <g filter="url(#hg-golge)">
        <rect x="0" y="150" width="122" height="44" rx="22" fill="#FFFFFF" />
        <path d="M28 172l-6-6a5 5 0 017-7l-1 1 1-1a5 5 0 017 7z" fill="#D94B4B" transform="translate(-4 2)" />
        <text x="40" y="177" fontFamily="Inter Variable, Inter, Arial" fontSize="12.5" fontWeight="700" fill="#3B1F6B">Dayanışma</text>
      </g>
    </svg>
  );
}
