// @vitest-environment node
import { createHmac } from 'node:crypto';
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest, type NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config, proxy } from './proxy';

vi.mock('server-only', () => ({}));

const SIR = 'sinama-sirri-0123456789abcdefghijklmnop';
const SIMDI = 1768512600000;
const ADRES = '203.0.113.7';
const TARAYICI = 'Mozilla/5.0 (deneme)';

const sahteFetch = vi.fn<typeof fetch>();

function jsonCevap(govde: unknown, durum: number): Response {
  return new Response(JSON.stringify(govde), {
    status: durum,
    headers: { 'content-type': 'application/json' },
  });
}

// Panel sayfasına gelen istek; cerez: tarayıcının gönderdiği çerez başlığı.
function panelIstegi(cerez: string | null): NextRequest {
  const basliklar = new Headers({
    // İstemcinin yazdığı değer başta, güvenilen vekilin yazdığı değer sonda (TS-011 AK-5).
    'x-forwarded-for': `10.0.0.1, ${ADRES}`,
    'user-agent': TARAYICI,
  });
  if (cerez !== null) {
    basliklar.set('cookie', cerez);
  }
  return new NextRequest('http://localhost:3100/kullanicilar', {
    headers: basliklar,
  });
}

const UC_CEREZ = 'dextra_yenileme=eski-yenileme; dextra_cihaz=cihaz-sirri';

// Çatı, süren isteğin değişen başlıklarını cevabın x-middleware-request-* başlıklarıyla taşır.
function surenIstekCerezi(cevap: NextResponse): string | null {
  return cevap.headers.get('x-middleware-request-cookie');
}

// İstek değişmeden sürer: çatıya "devam" der, çerez yazmaz; süren isteğe yalnız içerik güvenliği
// politikası eklenir (çatı tek kullanımlık değeri oradan okur), gelen başlıklar ve çerez aynı kalır.
// once: proxy() çağrısından ÖNCE alınmış gelen başlıkların kopyası; ara katman istek nesnesinin
// çerezini değiştirebildiği için beklenen değer aynı nesneden okunmaz.
function degismedenSurer(cevap: NextResponse, once: Headers): void {
  expect(cevap.headers.get('x-middleware-next')).toBe('1');
  expect(cevap.headers.get('set-cookie')).toBeNull();
  const gelen = [...once.keys()];
  const suren = (cevap.headers.get('x-middleware-override-headers') ?? '').split(',');
  expect(suren.sort()).toEqual([...gelen, 'content-security-policy'].sort());
  for (const ad of gelen) {
    expect(cevap.headers.get(`x-middleware-request-${ad}`)).toBe(once.get(ad));
  }
  expect(cevap.headers.get('x-middleware-request-content-security-policy')).toBe(
    cevap.headers.get('content-security-policy'),
  );
}

beforeEach(() => {
  vi.useFakeTimers({ now: SIMDI, toFake: ['Date'] });
  vi.stubEnv('BACKEND_ADRESI', 'http://backend.sinama:3001');
  vi.stubEnv('ARACI_KATMAN_SIRRI', SIR);
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubGlobal('fetch', sahteFetch);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('ara katman: oturumun sessiz yenilenmesi', () => {
  it("erişim çerezi yokken backend'e doğru yol, yöntem, gövde ve imzayla tek istek atar", async () => {
    sahteFetch.mockResolvedValue(
      jsonCevap(
        { erisimBelirteci: 'yeni-erisim', yenilemeBelirteci: 'yeni-yenileme' },
        200,
      ),
    );

    await proxy(panelIstegi(UC_CEREZ));

    expect(sahteFetch).toHaveBeenCalledTimes(1);
    const [url, init = {}] = sahteFetch.mock.calls[0] ?? [];
    expect(url instanceof URL ? url.href : url).toBe(
      'http://backend.sinama:3001/kimlik/oturum/yenile',
    );
    expect(init.method).toBe('POST');
    expect(init.body).toBe(
      JSON.stringify({
        yenilemeBelirteci: 'eski-yenileme',
        cihazSirri: 'cihaz-sirri',
      }),
    );
    const basliklar = new Headers(init.headers);
    const imza = createHmac('sha256', SIR)
      .update(`${ADRES}\n${TARAYICI}\n${String(SIMDI)}`, 'utf8')
      .digest('hex');
    expect(basliklar.get('x-istemci-adresi')).toBe(ADRES);
    expect(basliklar.get('x-istemci-tarayici')).toBe(TARAYICI);
    expect(basliklar.get('x-istemci-zaman')).toBe(String(SIMDI));
    expect(basliklar.get('x-istemci-imza')).toBe(imza);
    expect(basliklar.get('content-type')).toBe('application/json');
    expect(basliklar.get('authorization')).toBeNull();
  });

  it('başarıda süren istek yeni belirteçleri taşır, cevap iki yeni çerezi doğru özniteliklerle yazar', async () => {
    sahteFetch.mockResolvedValue(
      jsonCevap(
        { erisimBelirteci: 'yeni-erisim', yenilemeBelirteci: 'yeni-yenileme' },
        200,
      ),
    );

    const cevap = await proxy(panelIstegi(UC_CEREZ));

    expect(cevap.headers.get('x-middleware-next')).toBe('1');
    expect(cevap.headers.get('x-middleware-override-headers')).toContain(
      'cookie',
    );
    const suren = (surenIstekCerezi(cevap) ?? '').split('; ').map((c) => {
      const [ad = '', deger = ''] = c.split('=');
      return [ad, deger];
    });
    expect(Object.fromEntries(suren)).toEqual({
      dextra_yenileme: 'yeni-yenileme',
      dextra_cihaz: 'cihaz-sirri',
      dextra_erisim: 'yeni-erisim',
    });

    const ortak = { httpOnly: true, sameSite: 'lax', path: '/', secure: false };
    expect(cevap.cookies.getAll()).toEqual([
      {
        name: 'dextra_erisim',
        value: 'yeni-erisim',
        ...ortak,
        maxAge: 840,
        expires: new Date(SIMDI + 840 * 1000),
      },
      {
        name: 'dextra_yenileme',
        value: 'yeni-yenileme',
        ...ortak,
        maxAge: 604800,
        expires: new Date(SIMDI + 604800 * 1000),
      },
    ]);
    const setCookie = cevap.headers.getSetCookie();
    expect(setCookie).toHaveLength(2);
    for (const satir of setCookie) {
      expect(satir).toContain('HttpOnly');
    }
    expect(setCookie[0]).toContain('Max-Age=840');
    expect(setCookie[1]).toContain('Max-Age=604800');
  });

  it('backend 401 dönerse üç çerezi siler ve /giris adresine yönlendirir', async () => {
    sahteFetch.mockResolvedValue(
      jsonCevap(
        { kod: 'kimlik_gerekli', ileti: 'Oturum yenilenemedi', ayrinti: null },
        401,
      ),
    );

    const cevap = await proxy(panelIstegi(UC_CEREZ));

    expect(cevap.status).toBe(307);
    expect(cevap.headers.get('location')).toBe('http://localhost:3100/giris');
    const silinen = cevap.cookies.getAll();
    expect(silinen.map((c) => c.name)).toEqual([
      'dextra_erisim',
      'dextra_yenileme',
      'dextra_cihaz',
    ]);
    for (const cerez of silinen) {
      expect(cerez).toMatchObject({
        value: '',
        path: '/',
        expires: new Date(0),
      });
    }
  });

  it.each([
    [
      "backend'e ulaşılamaz",
      () => sahteFetch.mockRejectedValue(new TypeError('fetch failed')),
    ],
    [
      'backend 500 döner',
      () =>
        sahteFetch.mockResolvedValue(
          jsonCevap(
            { kod: 'beklenmeyen_hata', ileti: 'x', ayrinti: null },
            500,
          ),
        ),
    ],
    [
      'backend 200 ile sözleşmeye uymayan gövde döner',
      () =>
        sahteFetch.mockResolvedValue(
          jsonCevap({ erisimBelirteci: 'yeni-erisim' }, 200),
        ),
    ],
  ])('%s: çerezler değişmez ve istek sürer', async (_ad, kur) => {
    kur();

    const istek = panelIstegi(UC_CEREZ);
    const once = new Headers(istek.headers);
    const cevap = await proxy(istek);

    expect(sahteFetch).toHaveBeenCalledTimes(1);
    degismedenSurer(cevap, once);
  });

  it("erişim çerezi varsa backend'e yenileme isteği gitmez", async () => {
    const istek = panelIstegi(`dextra_erisim=erisim; ${UC_CEREZ}`);
    const once = new Headers(istek.headers);
    const cevap = await proxy(istek);

    expect(sahteFetch).not.toHaveBeenCalled();
    degismedenSurer(cevap, once);
  });

  it('üç çerez de yoksa backend çağrılmaz ve istek değişmeden sürer', async () => {
    const istek = panelIstegi(null);
    const once = new Headers(istek.headers);
    const cevap = await proxy(istek);

    expect(sahteFetch).not.toHaveBeenCalled();
    degismedenSurer(cevap, once);
  });

  it.each(['/giris', '/giris/', '/parola-belirle?kod=abc'])(
    "açık sayfada (%s) yenileme ve cihaz çerezi olsa da backend'e yenileme isteği gitmez",
    async (yol) => {
      const istek = sayfaIstegi(yol, UC_CEREZ);
      const once = new Headers(istek.headers);
      const cevap = await proxy(istek);

      expect(sahteFetch).not.toHaveBeenCalled();
      degismedenSurer(cevap, once);
    },
  );
});

// Tarayıcıya giden sayfa cevabının güvenlik başlıkları (TS-010 Yapı 14).
function sayfaIstegi(yol: string, cerez: string | null): NextRequest {
  const basliklar = new Headers({ 'user-agent': TARAYICI });
  if (cerez !== null) {
    basliklar.set('cookie', cerez);
  }
  return new NextRequest(`http://localhost:3100${yol}`, { headers: basliklar });
}

// İçerik güvenliği politikasının yönergeleri: ad -> kaynaklar.
function yonergeler(cevap: NextResponse): Map<string, string[]> {
  const politika = cevap.headers.get('content-security-policy') ?? '';
  return new Map(
    politika
      .split(';')
      .map((y) => y.trim().split(/\s+/))
      .filter((y) => y[0] !== undefined && y[0] !== '')
      .map(([ad = '', ...kaynaklar]) => [ad, kaynaklar]),
  );
}

function tekKullanimlikDeger(cevap: NextResponse): string {
  const kaynak = (yonergeler(cevap).get('script-src') ?? []).find((k) =>
    k.startsWith("'nonce-"),
  );
  const eslesme = /^'nonce-([A-Za-z0-9+/]+={0,2})'$/.exec(kaynak ?? '');
  if (eslesme?.[1] === undefined) {
    throw new Error(`script-src tek kullanımlık değer taşımıyor: ${String(kaynak)}`);
  }
  return eslesme[1];
}

function besBasligiTasir(cevap: NextResponse, uretim: boolean): void {
  const politika = yonergeler(cevap);
  const betik = politika.get('script-src') ?? [];
  expect(betik).toContain(`'nonce-${tekKullanimlikDeger(cevap)}'`);
  expect(betik).not.toContain("'unsafe-inline'");
  expect(politika.get('frame-ancestors')).toEqual(["'none'"]);
  expect(politika.get('object-src')).toEqual(["'none'"]);
  expect(cevap.headers.get('x-frame-options')).toBe('DENY');
  expect(cevap.headers.get('x-content-type-options')).toBe('nosniff');
  expect(cevap.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
  if (uretim) {
    expect(betik).not.toContain("'unsafe-eval'");
    expect(politika.get('style-src') ?? []).not.toContain("'unsafe-inline'");
    expect(cevap.headers.get('strict-transport-security')).toMatch(
      /^max-age=\d{8,}; includeSubDomains$/,
    );
  } else {
    expect(cevap.headers.get('strict-transport-security')).toBeNull();
  }
}

describe('ara katman: güvenlik başlıkları', () => {
  it.each(['/', '/kullanicilar', '/giris', '/parola-belirle?kod=abc'])(
    'üretim kipinde sayfa cevabı (%s) beş başlığı taşır; HSTS vardır',
    async (yol) => {
      vi.stubEnv('NODE_ENV', 'production');

      besBasligiTasir(await proxy(sayfaIstegi(yol, null)), true);
    },
  );

  it('geliştirme kipinde HSTS gönderilmez; betikte unsafe-inline yine yoktur', async () => {
    vi.stubEnv('NODE_ENV', 'development');

    besBasligiTasir(await proxy(sayfaIstegi('/kullanicilar', null)), false);
  });

  it('tek kullanımlık değer her istekte yenidir, en az 128 bittir ve süren isteğe gider', async () => {
    vi.stubEnv('NODE_ENV', 'production');

    const birinci = await proxy(sayfaIstegi('/giris', null));
    const ikinci = await proxy(sayfaIstegi('/giris', null));

    const degerler = [tekKullanimlikDeger(birinci), tekKullanimlikDeger(ikinci)];
    expect(degerler[0]).not.toBe(degerler[1]);
    for (const deger of degerler) {
      expect(Buffer.from(deger, 'base64').length).toBeGreaterThanOrEqual(16);
    }
    // Çatı değeri süren isteğin politika başlığından okuyup kendi betiklerine koyar.
    expect(birinci.headers.get('x-middleware-request-content-security-policy')).toBe(
      birinci.headers.get('content-security-policy'),
    );
  });

  it('yenilenemeyen oturumun girişe yönlendirmesi de başlıkları taşır', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    sahteFetch.mockResolvedValue(
      jsonCevap({ kod: 'kimlik_gerekli', ileti: 'x', ayrinti: null }, 401),
    );

    const cevap = await proxy(panelIstegi(UC_CEREZ));

    expect(cevap.status).toBe(307);
    besBasligiTasir(cevap, true);
  });

  it('yenilenen oturumun cevabı başlıkları taşır; süren istek yeni çerezle politikayı taşır', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    sahteFetch.mockResolvedValue(
      jsonCevap(
        { erisimBelirteci: 'yeni-erisim', yenilemeBelirteci: 'yeni-yenileme' },
        200,
      ),
    );

    const cevap = await proxy(panelIstegi(UC_CEREZ));

    besBasligiTasir(cevap, true);
    expect(surenIstekCerezi(cevap)).toContain('dextra_erisim=yeni-erisim');
    expect(cevap.headers.get('x-middleware-request-content-security-policy')).toBe(
      cevap.headers.get('content-security-policy'),
    );
  });
});

describe('ara katmanın eşleme kuralı', () => {
  it.each([
    '/',
    '/kullanicilar',
    '/kullanicilar/yeni',
    '/kullanicilar/0b6f3c2e-1a2b-4c5d-8e9f-0a1b2c3d4e5f',
    '/roller?sayfa=2',
    '/kullanicilar.rsc',
    '/girisler',
  ])('panel yolunda (%s) çalışır', (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
  });

  // Açık sayfalar da güvenlik başlıklarını alır (TS-010 Yapı 14); oturum orada yenilenmez.
  it.each(['/giris', '/giris/', '/parola-belirle', '/parola-belirle?kod=abc'])(
    'açık sayfada (%s) çalışır',
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    },
  );

  it.each([
    '/oturum-bitti',
    '/_next/static/chunks/main.js',
    '/_next/image?url=%2Flogo.png&w=64&q=75',
    '/favicon.ico',
    '/robots.txt',
  ])(
    '/oturum-bitti, çatının iç yolu ya da durağan dosyada (%s) çalışmaz',
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    },
  );
});
