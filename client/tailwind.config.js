/** Gönüllü Akademi tasarım sistemi – rapordaki renk paleti */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        lacivert: { DEFAULT: '#123F73', koyu: '#0C2E56', acik: '#1B4E8A' },
        birincil: { DEFAULT: '#1677C8', koyu: '#1265AA' },
        ikincil: '#328ED6',
        acikmavi: '#EAF3FC',
        zemin: '#F3F6FA',
        metin: '#25364A',
        // #6B7C91 küçük metinde 4,5:1 kontrastı sağlamadığından küçük metinler için koyulaştırılmış ton
        soluk: { DEFAULT: '#5B6B80', marka: '#6B7C91' },
        basari: { DEFAULT: '#16A36A', metin: '#0B7048', zemin: '#E7F6EF' },
        uyari: { DEFAULT: '#E5A329', metin: '#875300', zemin: '#FDF4E2' },
        hata: { DEFAULT: '#D94B4B', metin: '#B3302F', zemin: '#FCECEC', buton: '#C23D3D' },
        kenar: '#DCE5EF',
      },
      fontFamily: { sans: ['Inter Variable', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: {
        kart: '0 1px 2px rgba(18,63,115,.04), 0 4px 16px rgba(18,63,115,.06)',
        yukselt: '0 8px 30px rgba(18,63,115,.12)',
      },
      borderRadius: { xl: '0.875rem', '2xl': '1.125rem' },
      keyframes: {
        'iceri-kay': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: { 'iceri-kay': 'iceri-kay .18s ease-out' },
    },
  },
  plugins: [],
};
