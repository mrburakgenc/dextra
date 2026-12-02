// @vitest-environment node
import { redirect } from 'next/navigation';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BackendSonucu } from '../../shared/backend/istek';
import { backendIstegi } from '../../shared/backend/istek';
import { GET } from './route';

vi.mock('server-only', () => ({}));
vi.mock('../../shared/backend/istek', () => ({ backendIstegi: vi.fn() }));
// Gerçek çerez modülü sahte çerez deposuyla koşar.
const depo = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(depo) }));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((yol: string) => {
    throw new Error(`yonlendirildi:${yol}`);
  }),
}));

const sahteFetch = vi.fn<typeof fetch>();

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  depo.get.mockReset();
});

function hata(kod: string, durum: number): BackendSonucu {
  return { basarili: false, hata: { kod, ileti: `${kod} iletisi`, ayrinti: null, durum } };
}

function istek(secFetchSite?: string): Request {
  return new Request(
    'http://localhost/oturum-bitti',
    secFetchSite === undefined ? {} : { headers: { 'sec-fetch-site': secFetchSite } },
  );
}

describe('/oturum-bitti', () => {
  it('üç oturum çerezini siler ve /giris adresine yönlendirir; backend\'e istek atmaz', async () => {
    vi.stubGlobal('fetch', sahteFetch);

    await expect(GET(istek())).rejects.toThrow('yonlendirildi:/giris');

    expect(depo.delete.mock.calls).toEqual([
      ['dextra_erisim'],
      ['dextra_yenileme'],
      ['dextra_cihaz'],
    ]);
    expect(depo.set).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledExactlyOnceWith('/giris');
    expect(sahteFetch).not.toHaveBeenCalled();
  });

  // KR-021 Seçenek C, AK-3: aynı kökenden, adres çubuğundan ya da başlığı göndermeyen tarayıcıdan
  // gelen istekte çerezler bugünkü gibi silinir.
  it.each(['same-origin', 'none', undefined])(
    'Sec-Fetch-Site %s iken arka yüze sormadan üç oturum çerezini siler ve /giris adresine yönlendirir',
    async (deger) => {
      depo.get.mockImplementation((ad: string) =>
        ad === 'dextra_erisim' ? { name: ad, value: 'erisim-belirteci' } : undefined,
      );

      await expect(GET(istek(deger))).rejects.toThrow('yonlendirildi:/giris');

      expect(backendIstegi).not.toHaveBeenCalled();
      expect(depo.delete.mock.calls).toEqual([
        ['dextra_erisim'],
        ['dextra_yenileme'],
        ['dextra_cihaz'],
      ]);
      expect(redirect).toHaveBeenCalledExactlyOnceWith('/giris');
    },
  );

  // KR-022: başka siteden ya da aynı alan adının başka alt alanından gelen istek açık bir oturumu
  // kapattıramaz; çerezler yalnız arka yüz oturumun kapalı olduğunu söylerse silinir.
  describe.each(['cross-site', 'same-site'])('Sec-Fetch-Site %s iken', (deger) => {
    function erisimCereziVar(): void {
      depo.get.mockImplementation((ad: string) =>
        ad === 'dextra_erisim' ? { name: ad, value: 'erisim-belirteci' } : undefined,
      );
    }

    it('erişim çerezi yoksa arka yüze gitmez, çerezlere dokunmaz ve ana sayfaya yönlendirir', async () => {
      await expect(GET(istek(deger))).rejects.toThrow('yonlendirildi:/');

      expect(backendIstegi).not.toHaveBeenCalled();
      expect(depo.delete).not.toHaveBeenCalled();
      expect(depo.set).not.toHaveBeenCalled();
      expect(redirect).toHaveBeenCalledExactlyOnceWith('/');
    });

    it('arka yüz oturumun açık olduğunu söylerse çerezlere dokunmaz ve ana sayfaya yönlendirir', async () => {
      erisimCereziVar();
      vi.mocked(backendIstegi).mockResolvedValue({ basarili: true, durum: 200, govde: { kurallar: [] } });

      await expect(GET(istek(deger))).rejects.toThrow('yonlendirildi:/');

      expect(backendIstegi).toHaveBeenCalledExactlyOnceWith({
        yol: '/kimlik/oturum/yetkilerim',
        yontem: 'GET',
        oturumlu: true,
      });
      expect(depo.delete).not.toHaveBeenCalled();
      expect(depo.set).not.toHaveBeenCalled();
      expect(redirect).toHaveBeenCalledExactlyOnceWith('/');
    });

    it('arka yüz kimlik_gerekli derse üç oturum çerezini siler ve /giris adresine yönlendirir', async () => {
      erisimCereziVar();
      vi.mocked(backendIstegi).mockResolvedValue(hata('kimlik_gerekli', 401));

      await expect(GET(istek(deger))).rejects.toThrow('yonlendirildi:/giris');

      expect(depo.delete.mock.calls).toEqual([
        ['dextra_erisim'],
        ['dextra_yenileme'],
        ['dextra_cihaz'],
      ]);
      expect(depo.delete).not.toHaveBeenCalledWith('dextra_bilinen_cihaz');
      expect(redirect).toHaveBeenCalledExactlyOnceWith('/giris');
    });

    it.each([
      ['ulaşılamadı', hata('ulasilamadi', 0)],
      ['JSON olmayan 401', hata('ulasilamadi', 401)],
      ['500', hata('beklenmeyen_hata', 500)],
      ['503', hata('beklenmeyen_hata', 503)],
    ])('arka yüz %s dönerse çerezlere dokunmaz ve ana sayfaya yönlendirir', async (_ad, sonuc) => {
      erisimCereziVar();
      vi.mocked(backendIstegi).mockResolvedValue(sonuc);

      await expect(GET(istek(deger))).rejects.toThrow('yonlendirildi:/');

      expect(depo.delete).not.toHaveBeenCalled();
      expect(depo.set).not.toHaveBeenCalled();
      expect(redirect).toHaveBeenCalledExactlyOnceWith('/');
    });
  });
});
