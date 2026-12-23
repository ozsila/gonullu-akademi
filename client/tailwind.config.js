/** Gönüllü Akademi tasarım sistemi – rapordaki renk paleti */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        lacivert: { DEFAULT: '#3B1F6B', koyu: '#2A1450', acik: '#4C2A85' },
        birincil: { DEFAULT: '#7C3AED', koyu: '#6D28D9' },
        ikincil: '#8B5CF6',
        acikmavi: '#F3EEFE',
        zemin: '#DDD2E4',
        metin: '#25364A',
        // #6B7C91 küçük metinde 4,5:1 kontrastı sağlamadığından küçük metinler için koyulaştırılmış ton
        soluk: { DEFAULT: '#4A4E66', marka: '#6B7C91' },
        basari: { DEFAULT: '#16A36A', metin: '#0B7048', zemin: '#E7F6EF' },
        uyari: { DEFAULT: '#E5A329', metin: '#875300', zemin: '#FDF4E2' },
        hata: { DEFAULT: '#D94B4B', metin: '#B3302F', zemin: '#FCECEC', buton: '#C23D3D' },
        kenar: '#E6DFF2',
      },
      fontFamily: { sans: ['Inter Variable', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: {
        kart: '0 1px 2px rgba(59,31,107,.04), 0 4px 16px rgba(59,31,107,.06)',
        yukselt: '0 8px 30px rgba(59,31,107,.12)',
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
