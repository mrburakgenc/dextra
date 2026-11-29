// @vitest-environment node
import { refresh } from 'next/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOS_KULLANICI_IS_DURUMU } from '../_shared/form-durumu';
import {
  kullaniciAc,
  kullaniciAdiniDegistir,
  kullaniciyiUnut,
  parolaKoduUret,
} from './kullanici-eylemleri';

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

function bosCevap(): Response {
  return new Response(null, { status: 204 });
}

function hataCevabi(kod: string, ileti: string, durum: number, ayrinti: unknown = null): Response {
  return new Response(JSON.stringify({ kod, ileti, ayrinti }), {
    status: durum,
    headers: { 'content-type': 'application/json' },
  });
}

// Backend'e giden isteklerin yolu, yöntemi ve gövdesi.
function istekler() {
  return sahteFetch.mock.calls.map(([adres, init]) => {
    if (!(adres instanceof URL)) {
      throw new Error('backend isteği URL nesnesiyle atılmadı');
    }
    const govde: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    return { yol: adres.pathname, yontem: init?.method, govde };
  });
}

// Bu işlerin backend reddi genel hata olur (409 çakışma, 404, 403, 429).
const RETLER = [
  ['409 cakisma', () => hataCevabi('cakisma', 'Bu kullanıcı adı kullanılıyor', 409), 'Bu kullanıcı adı kullanılıyor'],
  ['404 bulunamadi', () => hataCevabi('bulunamadi', 'Bulunamadı', 404), 'Kayıt bulunamadı'],
  ['403 yetki_yok', () => hataCevabi('yetki_yok', 'Yetki yok', 403), 'Bu iş için yetkin yok'],
  [
    '429 cok_istek',
    () => hataCevabi('cok_istek', 'Çok istek', 429, { yenidenDenemeSn: 90 }),
    'Çok fazla istek yapıldı; 1 dakika 30 saniye sonra yeniden deneyin',
  ],
] as const;

describe('kullaniciAdiniDegistir', () => {
  function degistir(kullaniciAdi: string) {
    return kullaniciAdiniDegistir(BOS_KULLANICI_IS_DURUMU, form({ id: KIMLIK, kullaniciAdi }));
  }

  it('geçerli ad küçük harfle POST .../giris-bilgisini-degistir gövdesiyle gider; 204 başarıdır ve sayfa tazelenir', async () => {
    sahteFetch.mockResolvedValueOnce(bosCevap());

    const durum = await degistir('Ada.Yeni');

    expect(istekler()).toEqual([
      {
        yol: `/kimlik/kullanici/${KIMLIK}/giris-bilgisini-degistir`,
        yontem: 'POST',
        govde: { kullaniciAdi: 'ada.yeni' },
      },
    ]);
    expect(durum).toEqual(BOS_KULLANICI_IS_DURUMU);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it.each(['', 'ad', 'ada yeni', 'ada/yeni'])(
    'kurala uymayan ad (%j) backend çağrılmadan alan hatası verir',
    async (ad) => {
      const durum = await degistir(ad);

      expect(durum.alanHatalari['kullaniciAdi']).toBe(
        'Kullanıcı adı 3-64 karakter olmalı; yalnız a-z harfleri, rakam, nokta, tire ve alt çizgi taşıyabilir',
      );
      expect(durum.genelHata).toBeNull();
      expect(sahteFetch).not.toHaveBeenCalled();
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  it('uuid olmayan kimlikte backend çağrılmadan Kayıt bulunamadı döner', async () => {
    const durum = await kullaniciAdiniDegistir(
      BOS_KULLANICI_IS_DURUMU,
      form({ id: '..', kullaniciAdi: 'ada' }),
    );

    expect(durum.genelHata).toBe('Kayıt bulunamadı');
    expect(sahteFetch).not.toHaveBeenCalled();
  });

  it.each(RETLER)('%s genel hata olarak döner; sayfa tazelenmez', async (_ad, cevap, ileti) => {
    sahteFetch.mockResolvedValueOnce(cevap());

    const durum = await degistir('ada.yeni');

    expect(durum).toEqual({ ...BOS_KULLANICI_IS_DURUMU, genelHata: ileti });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('kullaniciyiUnut', () => {
  function unut(onayAdi: string, kayitAdi = 'Ada Yılmaz') {
    return kullaniciyiUnut(BOS_KULLANICI_IS_DURUMU, form({ id: KIMLIK, kayitAdi, onayAdi }));
  }

  it('yazılan ad kaydın görünen adıyla aynıysa gövdesiz POST .../unut gider; 204 başarıdır ve sayfa tazelenir', async () => {
    sahteFetch.mockResolvedValueOnce(bosCevap());

    const durum = await unut(' Ada Yılmaz ');

    expect(istekler()).toEqual([
      { yol: `/kimlik/kullanici/${KIMLIK}/unut`, yontem: 'POST', govde: null },
    ]);
    expect(durum).toEqual(BOS_KULLANICI_IS_DURUMU);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it.each(['', 'Ada', 'ada yılmaz', 'Ada Yılmaz2'])(
    'yazılan ad (%j) kaydın görünen adı değilse backend çağrılmaz ve alan hatası döner',
    async (onayAdi) => {
      const durum = await unut(onayAdi);

      expect(durum.alanHatalari['onayAdi']).toBe(
        'Yazdığın ad kişinin görünen adıyla aynı değil',
      );
      expect(durum.genelHata).toBeNull();
      expect(sahteFetch).not.toHaveBeenCalled();
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  it('kaydın adı gelmediyse backend çağrılmaz ve alan hatası döner', async () => {
    const durum = await kullaniciyiUnut(
      BOS_KULLANICI_IS_DURUMU,
      form({ id: KIMLIK, onayAdi: '' }),
    );

    expect(durum.alanHatalari['onayAdi']).toBe('Yazdığın ad kişinin görünen adıyla aynı değil');
    expect(sahteFetch).not.toHaveBeenCalled();
  });

  it('uuid olmayan kimlikte backend çağrılmadan Kayıt bulunamadı döner', async () => {
    const durum = await kullaniciyiUnut(
      BOS_KULLANICI_IS_DURUMU,
      form({ id: '..', kayitAdi: 'Ada', onayAdi: 'Ada' }),
    );

    expect(durum.genelHata).toBe('Kayıt bulunamadı');
    expect(sahteFetch).not.toHaveBeenCalled();
  });

  it.each(RETLER)('%s genel hata olarak döner; sayfa tazelenmez', async (_ad, cevap, ileti) => {
    sahteFetch.mockResolvedValueOnce(cevap());

    const durum = await unut('Ada Yılmaz');

    expect(durum).toEqual({ ...BOS_KULLANICI_IS_DURUMU, genelHata: ileti });
    expect(refresh).not.toHaveBeenCalled();
  });
});
