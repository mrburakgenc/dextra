// Deneme sınırının ortak parçası (GV-188; TS-010 "Yapı" A 1–6, AK-9, AK-10, AK-12): hakkın ayrılması,
// başarıda sıfırlama, kalan süre ve penceresi geçmiş satırların temizliği. Parça, AppModule ile açılan
// uygulamadan alınır ve göçleri uygulanmış geçici asıl veritabanında koşar; satırlar ayrı bir
// bağlantıdan (gözlemci) hazırlanır ve okunur. Her test kendi hesabını kullanır.
// Koşturma:
//   cd backend && node node_modules/vitest/vitest.mjs run --config ./vitest.config.e2e.ts \
//     test/deneme-siniri.e2e-spec.ts
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { AppModule } from '../src/app.module.js';
import { DenemeSiniri } from '../src/shared/guvenlik/application/deneme-siniri.js';
import type { DenemeAnahtari } from '../src/shared/guvenlik/domain/deneme-siniri.js';
import { SinirHatasi } from '../src/shared/http/domain/kodlu-hata.js';
import { type AppDatabases, createAppDatabases } from './test-database.js';

let databases: AppDatabases;
let app: INestApplication | undefined;
let gozlemci: pg.Client;

function siniri(): DenemeSiniri {
  if (app === undefined) {
    throw new Error('uygulama açılmadı');
  }
  return app.get(DenemeSiniri);
}

// Hak ayrılırsa 'hak', sınır doluysa reddin yeniden deneme süresi.
async function dene(
  hesap: string,
  adres: string,
): Promise<'hak' | { yenidenDenemeSn: number }> {
  try {
    await siniri().hakAyir({ hesap, adres });
    return 'hak';
  } catch (hata) {
    if (hata instanceof SinirHatasi) {
      return { yenidenDenemeSn: hata.yenidenDenemeSn };
    }
    throw hata;
  }
}

async function sayilar(hesap: string): Promise<Record<string, number>> {
  const { rows } = await gozlemci.query<{ anahtar: string; sayi: number }>(
    `select tur || ':' || adres as anahtar, sayi from deneme_sayaci where hesap = $1`,
    [hesap],
  );
  return Object.fromEntries(rows.map((r) => [r.anahtar, r.sayi]));
}

beforeAll(async () => {
  databases = await createAppDatabases({ migrations: true });
  try {
    const modul = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modul.createNestApplication();
    await app.init();
    gozlemci = new pg.Client({ connectionString: databases.asil.url });
    await gozlemci.connect();
  } catch (error) {
    await app?.close();
    await databases.drop();
    throw error;
  }
}, 60_000);

afterAll(async () => {
  await app?.close();
  await gozlemci.end();
  await databases.drop();
});

describe('hakkın ayrılması', () => {
  it('çift için 5 hak ayrılır; 6. istek 1 ile 900 saniye arası yeniden deneme süresiyle reddedilir', async () => {
    const sonuclar = [];
    for (let i = 0; i < 6; i += 1) {
      sonuclar.push(await dene('ortak-a', '192.0.2.1'));
    }

    expect(sonuclar.slice(0, 5)).toEqual(Array(5).fill('hak'));
    const ret = sonuclar[5] as { yenidenDenemeSn: number };
    expect(ret.yenidenDenemeSn).toBeGreaterThanOrEqual(1);
    expect(ret.yenidenDenemeSn).toBeLessThanOrEqual(900);
  });

  it('dolu çiftten gelen ret hesabın sayacını artırmaz', async () => {
    for (let i = 0; i < 8; i += 1) {
      await dene('ortak-b', '192.0.2.2');
    }

    expect(await sayilar('ortak-b')).toEqual({
      'cift:192.0.2.2': 5,
      'hesap:': 5,
    });
  });

  it('hesap için 20 hak ayrılır; sonra hiç denememiş adres de reddedilir', async () => {
    for (let i = 0; i < 20; i += 1) {
      expect(await dene('ortak-c', `192.0.2.${String(10 + (i % 5))}`)).toBe(
        'hak',
      );
    }

    expect(await dene('ortak-c', '192.0.2.99')).toEqual({
      yenidenDenemeSn: expect.any(Number) as unknown,
    });
  });

  it('kalan süre pencerenin dolmasına kalan saniyedir', async () => {
    for (let i = 0; i < 5; i += 1) {
      await dene('ortak-d', '192.0.2.3');
    }
    // Pencere 10 dakika önce başlamış olsun: dolmasına 300 saniye kalır.
    await gozlemci.query(
      `update deneme_sayaci set pencere_baslangici = clock_timestamp() - interval '10 minutes'
        where hesap = 'ortak-d'`,
    );

    const ret = (await dene('ortak-d', '192.0.2.3')) as {
      yenidenDenemeSn: number;
    };
    expect(ret.yenidenDenemeSn).toBeGreaterThanOrEqual(299);
    expect(ret.yenidenDenemeSn).toBeLessThanOrEqual(300);
  });
});

// GV-198 (TS-010 AK-14 eki): pencere kararı ve yeni değerler tek saat okumasından türer; iki okuma
// arasına düşen pencere sınırı sayıyı eski bırakıp pencereyi yeniden başlatamaz.
describe('saat', () => {
  it('kilitleme ifadesi saati tek kez okur', async () => {
    // Uygulamanın sürücüye gönderdiği sorgu metinleri yakalanır (mockRestore kayıtları da sildiği için
    // geri yüklemeden önce okunur).
    const sorgu = vi.spyOn(pg.Client.prototype, 'query');
    let ilkler: unknown[];
    try {
      await dene('ortak-s', '192.0.2.8');
      ilkler = sorgu.mock.calls.map(([ilk]) => ilk as unknown);
    } finally {
      sorgu.mockRestore();
    }

    const metinler = ilkler
      .map((ilk) =>
        typeof ilk === 'string' ? ilk : (ilk as { text?: unknown }).text,
      )
      .filter(
        (metin): metin is string =>
          typeof metin === 'string' && metin.includes('insert into deneme_sayaci'),
      );
    expect(metinler).toHaveLength(1);
    expect(metinler[0]?.match(/clock_timestamp\(\)/g)).toHaveLength(1);
  });

  it('penceresi tam sınırda biten dolu satırda sayı ile pencere birlikte yenilenir: hak ayrılır, sayı 1 olur, pencere şimdi başlar', async () => {
    for (let i = 0; i < 5; i += 1) {
      await dene('ortak-u', '192.0.2.9');
    }
    await gozlemci.query(
      `update deneme_sayaci set pencere_baslangici = clock_timestamp() - interval '15 minutes'
        where hesap = 'ortak-u' and tur = 'cift'`,
    );

    expect(await dene('ortak-u', '192.0.2.9')).toBe('hak');

    const { rows } = await gozlemci.query<{ sayi: number; yeni: boolean }>(
      `select sayi, pencere_baslangici > clock_timestamp() - interval '1 minute' as yeni
         from deneme_sayaci where hesap = 'ortak-u' and tur = 'cift'`,
    );
    expect(rows).toEqual([{ sayi: 1, yeni: true }]);
  });
});

// GV-198: adresli ve adressiz sayım tür düzeyinde ayrılır; adresi unutmak derleme hatasıdır (tip
// denetimi bu dosyayı da sınar: yönerge gereksiz kalırsa tsc hata verir).
describe('anahtar', () => {
  it('adres alanı verilmeden anahtar kurulmaz; adressiz sayım adres: null ile açıkça seçilir', () => {
    // @ts-expect-error adres alanı zorunludur
    const unutulmus: DenemeAnahtari = { hesap: 'ortak-x' };
    const adressiz: DenemeAnahtari = { hesap: 'ortak-x', adres: null };

    expect([unutulmus, adressiz]).toHaveLength(2);
  });
});

describe('başarı', () => {
  it('çiftin sayacını sıfırlar; hesabın sayacından yalnız kendi payını düşer', async () => {
    for (let i = 0; i < 3; i += 1) {
      await dene('ortak-e', '192.0.2.4');
    }
    await dene('ortak-e', '192.0.2.5');

    await siniri().basarili({ hesap: 'ortak-e', adres: '192.0.2.4' });

    expect(await sayilar('ortak-e')).toEqual({
      'cift:192.0.2.5': 1,
      'hesap:': 3,
    });
  });
});

describe('i) temizlik', () => {
  it('penceresi geçmiş satırları siler, penceresi süren satırı bırakır', async () => {
    await gozlemci.query(
      `insert into deneme_sayaci (tur, hesap, adres, sayi, pencere_baslangici) values
         ('cift', 'ortak-t', '192.0.2.6', 3, clock_timestamp() - interval '16 minutes'),
         ('hesap', 'ortak-t', '', 3, clock_timestamp() - interval '16 minutes'),
         ('cift', 'ortak-t', '192.0.2.7', 2, clock_timestamp() - interval '14 minutes')`,
    );

    await siniri().temizle();

    expect(await sayilar('ortak-t')).toEqual({ 'cift:192.0.2.7': 2 });
  });
});
