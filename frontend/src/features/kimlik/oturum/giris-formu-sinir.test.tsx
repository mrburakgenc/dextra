import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GirisFormu } from './giris-formu';

// Gerçek form, gerçek Server Action ve gerçek backend isteği sahte fetch ile koşar: backend'in
// 429 cevabı hata eşlemesinden geçip formun tek hata kalıbıyla çizilir (TS-010 AK-5).
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }),
  headers: () => Promise.resolve(new Headers({ 'user-agent': 'deneme' })),
}));

const sahteFetch = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv('BACKEND_ADRESI', 'http://backend.sinama:3001');
  vi.stubEnv('ARACI_KATMAN_SIRRI', 'sinama-sirri-0123456789abcdefghijklmnop');
  vi.stubGlobal('fetch', sahteFetch);
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  sahteFetch.mockReset();
});

describe('GirisFormu sınır reddi', () => {
  it('429 cok_deneme cevabında genel hata süreyle ve tek kalıpla görünür', async () => {
    sahteFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          kod: 'cok_deneme',
          ileti: 'Çok fazla deneme yapıldı; bir süre sonra yeniden deneyin',
          ayrinti: { yenidenDenemeSn: 90 },
        }),
        {
          status: 429,
          headers: { 'content-type': 'application/json', 'retry-after': '90' },
        },
      ),
    );
    render(<GirisFormu />);

    await userEvent.type(screen.getByLabelText('Kullanıcı adı'), 'ali');
    await userEvent.type(screen.getByLabelText('Parola'), 'yanlis-parola');
    await userEvent.click(screen.getByRole('button', { name: 'Giriş yap' }));

    const uyarilar = await screen.findAllByRole('alert');
    expect(uyarilar.map((u) => u.textContent)).toEqual([
      'Çok fazla deneme yapıldı; 1 dakika 30 saniye sonra yeniden deneyin',
    ]);
    expect(screen.getByLabelText('Parola').getAttribute('aria-invalid')).toBe('false');
  });
});
