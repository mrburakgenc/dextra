// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOS_KULLANICI_IS_DURUMU } from '../_shared/form-durumu';
import { kullaniciAc, parolaKoduUret } from './kullanici-eylemleri';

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
const KIMLIK = '0b8f6c1e-6a3d-4f2b-9c7e-1d2a3b4c5d6e';

function form(alanlar: Record<string, string>): FormData {
  const veri = new FormData();
  for (const [ad, deger] of Object.entries(alanlar)) {
    veri.set(ad, deger);
  }
  return veri;
}

function kodCevabi(): Response {
  return new Response(JSON.stringify({ id: KIMLIK, parolaBaglantisiKodu: KOD }), {
    status: 201,
    headers: { 'content-type': 'application/json' },
  });
}

const EYLEMLER = [
  {
    ad: 'kullaniciAc',
    calistir: () =>
      kullaniciAc(BOS_KULLANICI_IS_DURUMU, form({ kullaniciAdi: 'ada', gorunenAd: 'Ada' })),
  },
  {
    ad: 'parolaKoduUret',
    calistir: () => parolaKoduUret(BOS_KULLANICI_IS_DURUMU, form({ id: KIMLIK })),
  },
];

beforeEach(() => {
  vi.stubEnv('BACKEND_ADRESI', 'http://backend.sinama:3001');
  vi.stubEnv('ARACI_KATMAN_SIRRI', 'sinama-sirri-0123456789abcdefghijklmnop');
  vi.stubGlobal('fetch', sahteFetch);
  sahteFetch.mockImplementation(() => Promise.resolve(kodCevabi()));
  depo.get.mockImplementation((ad: string) =>
    ad === 'dextra_erisim' ? { name: ad, value: 'erisim' } : undefined,
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe.each(EYLEMLER)('$ad parola belirleme bağlantısı', ({ calistir }) => {
  it('bağlantı UYGULAMA_ADRESI ile kurulur; isteğin Origin başlığı bağlantıyı değiştirmez', async () => {
    vi.stubEnv('UYGULAMA_ADRESI', 'https://dextra.ornek.tr');

    const durum = await calistir();

    expect(durum.parolaAdresi).toBe(`https://dextra.ornek.tr/parola-belirle?kod=${KOD}`);
  });

  it('sonda tek / taşıyan değer bağlantıda çift / oluşturmaz', async () => {
    vi.stubEnv('UYGULAMA_ADRESI', 'https://dextra.ornek.tr/');

    const durum = await calistir();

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

    await expect(calistir()).rejects.toThrow('UYGULAMA_ADRESI');
    expect(sahteFetch).toHaveBeenCalledTimes(0);
  });
});
