// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOS_KULLANICI_IS_DURUMU } from '../_shared/form-durumu';
import { uyelikVer } from './uyelik-eylemleri';

vi.mock('server-only', () => ({}));
// Gerçek backend isteği sahte çerez deposu ve sahte fetch ile koşar; isteğin Origin başlığı
// uygulamanın adresinden başka bir adres taşır.
const depo = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }));
vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve(depo),
  headers: () =>
    Promise.resolve(
      new Headers({ 'user-agent': 'deneme', origin: 'https://baska.ornek' }),
    ),
}));
vi.mock('next/cache', () => ({ refresh: vi.fn() }));

const sahteFetch = vi.fn<typeof fetch>();
const KOD = 'kod-0123456789';

// Kök gruptaki SuperAdmin üyeliği: cevap parola belirleme kodunu taşır.
function superAdminUyeligiVer() {
  const form = new FormData();
  form.set('kullaniciId', '0b8f6c1e-6a3d-4f2b-9c7e-1d2a3b4c5d6e');
  form.set('grupId', '1c9a7d2f-7b4e-4a3c-8d8f-2e3b4c5d6e7f');
  form.set('rolId', '2d0b8e3a-8c5f-4b4d-9e9a-3f4c5d6e7f80');
  return uyelikVer(BOS_KULLANICI_IS_DURUMU, form);
}

beforeEach(() => {
  vi.stubEnv('BACKEND_ADRESI', 'http://backend.sinama:3001');
  vi.stubEnv('ARACI_KATMAN_SIRRI', 'sinama-sirri-0123456789abcdefghijklmnop');
  vi.stubGlobal('fetch', sahteFetch);
  sahteFetch.mockImplementation(() =>
    Promise.resolve(
      new Response(
        JSON.stringify({ id: '3e1c9f4b-9d6a-4c5e-8f0b-4a5d6e7f8091', parolaBaglantisiKodu: KOD }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      ),
    ),
  );
  depo.get.mockImplementation((ad: string) =>
    ad === 'dextra_erisim' ? { name: ad, value: 'erisim' } : undefined,
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('uyelikVer parola belirleme bağlantısı', () => {
  it('bağlantı UYGULAMA_ADRESI ile kurulur; isteğin Origin başlığı bağlantıyı değiştirmez', async () => {
    vi.stubEnv('UYGULAMA_ADRESI', 'https://dextra.ornek.tr');

    const durum = await superAdminUyeligiVer();

    expect(durum.parolaAdresi).toBe(`https://dextra.ornek.tr/parola-belirle?kod=${KOD}`);
  });

  it('sonda tek / taşıyan değer bağlantıda çift / oluşturmaz', async () => {
    vi.stubEnv('UYGULAMA_ADRESI', 'https://dextra.ornek.tr/');

    const durum = await superAdminUyeligiVer();

    expect(durum.parolaAdresi).toBe(`https://dextra.ornek.tr/parola-belirle?kod=${KOD}`);
  });

  // Kod tek kullanımlıktır: adres kurulamazsa backend kod üretmeden önce eylem durur.
  it.each([
    ['tanımsız', undefined],
    ['boş', ''],
    ['şemasız', 'dextra.ornek.tr'],
    ['başka şemalı', 'ftp://dextra.ornek.tr'],
    ['yol taşıyan', 'https://a.b/c'],
  ])('UYGULAMA_ADRESI %s iken eylem adı söyleyen hatayla durur ve backend çağrılmaz', async (_durum, deger) => {
    vi.stubEnv('UYGULAMA_ADRESI', deger);

    await expect(superAdminUyeligiVer()).rejects.toThrow('UYGULAMA_ADRESI');
    expect(sahteFetch).toHaveBeenCalledTimes(0);
  });
});
