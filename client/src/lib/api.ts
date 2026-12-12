export class ApiHatasi extends Error {
  constructor(
    public durum: number,
    mesaj: string,
    public kod?: string,
    public alanlar?: Record<string, string>,
    public veri?: any,
  ) {
    super(mesaj);
  }
}

type Secenek = { method?: string; govde?: unknown; form?: FormData; sinyal?: AbortSignal };

/** Tüm API çağrıları: çerez tabanlı oturum, CSRF başlığı, Türkçe hata mesajları */
export async function api<T = any>(yol: string, { method = 'GET', govde, form, sinyal }: Secenek = {}): Promise<T> {
  const basliklar: Record<string, string> = { 'X-Requested-With': 'GonulluAkademi', Accept: 'application/json' };
  if (govde !== undefined) basliklar['Content-Type'] = 'application/json';
  let yanit: Response;
  try {
    yanit = await fetch(`/api${yol}`, {
      method,
      headers: basliklar,
      body: form ?? (govde !== undefined ? JSON.stringify(govde) : undefined),
      credentials: 'same-origin',
      signal: sinyal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    window.dispatchEvent(new CustomEvent('ga:ag-hatasi'));
    throw new ApiHatasi(0, 'Sunucuya ulaşılamıyor. İnternet bağlantınızı kontrol edip tekrar deneyin.', 'AG');
  }
  const tur = yanit.headers.get('content-type') || '';
  const veri = tur.includes('application/json') ? await yanit.json().catch(() => ({})) : {};
  if (!yanit.ok) {
    if (yanit.status === 401 && veri.kod === 'OTURUM_GECERSIZ' && !yol.startsWith('/kimlik/ben')) {
      window.dispatchEvent(new CustomEvent('ga:oturum-doldu'));
    }
    if (yanit.status >= 500) window.dispatchEvent(new CustomEvent('ga:sunucu-hatasi'));
    throw new ApiHatasi(yanit.status, veri.hata || 'İşlem gerçekleştirilemedi.', veri.kod, veri.alanlar, veri);
  }
  return veri as T;
}

export const hataMesaji = (e: unknown) => (e instanceof Error ? e.message : 'Beklenmeyen bir hata oluştu.');
