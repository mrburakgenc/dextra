// Guard zincirinin başı (GV-190; TS-010 "Yapı" B 8–11, C 13, D 15; AK-5, AK-6, AK-7): genel hız sınırı,
// imza zorunluluğu ve arka yüzün en az başlık kümesi. Koşturma:
//   pnpm -C backend test:e2e test/genel-hiz-siniri.e2e-spec.ts --reporter=verbose
// Uygulama AppModule ve bu dosyanın sınama uçlarıyla, göçleri uygulanmış asıl ve iz geçici
// veritabanlarıyla açılır; main.ts'in kurduğu HTTP ayarı (httpUygulamasiniKur) burada da kurulur. Hız
// sınırının saati testte elle tutulur (gerçek bekleme yok): kovalar bütün dosya boyunca aynı
// uygulamada yaşadığı için her test kendi adresini ve oturumunu kullanır. Kullanıcı ve oturum
// satırları SQL ile yazılır; belirteci ve adres imzasını test, e2e-setup'ın ortama koyduğu anahtar ve
// sırla kendisi üretir.
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  type Type,
} from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { z } from 'zod';
import { AppModule } from '../src/app.module.js';
import { BelirtecServisi } from '../src/shared/guvenlik/application/belirtec.js';
import { GenelHizSiniri } from '../src/shared/guvenlik/application/genel-hiz-siniri.js';
import {
  HerkeseAcik,
  Izin,
  YalnizKendisi,
} from '../src/shared/guvenlik/application/isaretler.js';
import { ISTEMCI_BASLIKLARI } from '../src/shared/guvenlik/application/istemci-adresi-imzasi.js';
import {
  IMZASIZ_LISTESI,
  IMZASIZ_UCLAR,
} from '../src/shared/guvenlik/domain/imzasiz-uclar.js';
import {
  YALNIZ_KENDISI_LISTESI,
  YALNIZ_KENDISI_UCLARI,
} from '../src/shared/guvenlik/domain/yalniz-kendisi-listesi.js';
import { KimlikGuard } from '../src/shared/guvenlik/infrastructure/kimlik.guard.js';
import {
  GOVDE_BOYU_SINIRI,
  httpUygulamasiniKur,
} from '../src/shared/http/infrastructure/http-uygulamasi.js';
import { imzaliAdresBasliklari } from './kimlik-yardimci.js';
import { type AppDatabases, createAppDatabases } from './test-database.js';

const AYSE = '40000000-0000-4000-8000-000000000001';
const BORA = '40000000-0000-4000-8000-000000000002';
const SISTEM_AKTORU = '40000000-0000-4000-8000-000000000003';

// Oturum satırlarının adresi; oturumlu istekler bu adresten gelmelidir (adres uymazlığı oturumu kapatır).
const OTURUM_IP = '203.0.113.90';
const TARAYICI = 'Mozilla/5.0 hiz deneme';

const BASLANGIC = `
  truncate outbox_iz, outbox_olay, oturum_sirri, oturum, uyelik, yetenek, parola_baglantisi,
           bilinen_cihaz, kullanici_sirri, kullanici, grup, rol, izin, yetki_surumu;
  insert into yetki_surumu (id, sayac) values (1, 1);
  insert into kullanici (id, kullanici_adi, gorunen_ad, sistem_aktoru, yetki_surumu, pasif_zamani)
  values ('${AYSE}', 'ayse', 'Ayşe', false, 0, null),
         ('${BORA}', 'bora', 'Bora', false, 0, null),
         ('${SISTEM_AKTORU}', null, 'kimlik', true, 0, null);
`;

// Sınama uçlarının çağrı sayıları: isteğin denetleyiciye ulaşıp ulaşmadığını gösterir.
const cagrilar = { acik: 0, kendisi: 0, izinli: 0, govde: 0 };

@Controller('hiz-sinama')
class HizSinamaUclari {
  @Get('acik')
  @HerkeseAcik()
  acik(): { durum: string } {
    cagrilar.acik += 1;
    return { durum: 'acik' };
  }

  @Get('kendisi')
  @YalnizKendisi()
  kendisi(): { durum: string } {
    cagrilar.kendisi += 1;
    return { durum: 'kendisi' };
  }

  @Get('izinli')
  @Izin('Kullanici', 'oku')
  izinli(): { durum: string } {
    cagrilar.izinli += 1;
    return { durum: 'izinli' };
  }

  @Post('govde')
  @HerkeseAcik()
  @HttpCode(200)
  govde(@Body({ schema: z.object({ ad: z.string() }) }) govde: { ad: string }): {
    uzunluk: number;
  } {
    cagrilar.govde += 1;
    return { uzunluk: govde.ad.length };
  }
}

// Hız sınırının saati: testler ilerletmedikçe durur.
let an = 1_000_000;
let databases: AppDatabases;
let app: NestExpressApplication | undefined;
let db: pg.Client;

function sunucu(): App {
  if (app === undefined) {
    throw new Error('uygulama açılmadı');
  }
  return app.getHttpServer();
}

// Verilen adresin, bu dosyanın tarayıcı bilgisiyle imzalanmış istemci başlıkları.
function imza(ip: string): Record<string, string> {
  return imzaliAdresBasliklari(ip, TARAYICI);
}

async function oturumAc(id: string, kullaniciId: string): Promise<string> {
  await db.query(
    `insert into oturum (id, kullanici_id, giris_yontemi, mutlak_bitis_zamani, son_dondurme_zamani,
                         ip_adresi, tarayici_bilgisi)
     values ($1, $2, 'parola', clock_timestamp() + interval '7 days', clock_timestamp(), $3, $4)`,
    [id, kullaniciId, OTURUM_IP, TARAYICI],
  );
  return new BelirtecServisi(process.env).erisimBelirteciUret({
    kullaniciId,
    oturumId: id,
  });
}

function getir(
  yol: string,
  baslik: Record<string, string> = {},
): request.Test {
  return request(sunucu()).get(yol).set(baslik);
}

// Aynı başlıklarla sırayla n istek atar; durum kodlarını döner.
async function tekrarla(
  n: number,
  yol: string,
  baslik: () => Record<string, string>,
): Promise<number[]> {
  const durumlar: number[] = [];
  for (let i = 0; i < n; i += 1) {
    durumlar.push((await getir(yol, baslik())).status);
  }
  return durumlar;
}

const KIMLIK_GEREKLI = {
  kod: 'kimlik_gerekli',
  ileti: 'Kimlik doğrulanamadı',
  ayrinti: null,
};

beforeAll(async () => {
  databases = await createAppDatabases({ migrations: true });
  try {
    const modul = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [HizSinamaUclari],
    })
      .overrideProvider(YALNIZ_KENDISI_LISTESI)
      .useValue([...YALNIZ_KENDISI_UCLARI, 'HizSinamaUclari.kendisi'])
      .overrideProvider(GenelHizSiniri)
      .useValue(new GenelHizSiniri(() => an))
      .compile();
    app = modul.createNestApplication<NestExpressApplication>();
    httpUygulamasiniKur(app);
    await app.init();
    db = new pg.Client({ connectionString: databases.asil.url });
    await db.connect();
    await db.query(BASLANGIC);
  } catch (error) {
    await app?.close();
    await databases.drop();
    throw error;
  }
});

afterAll(async () => {
  await app?.close();
  await db.end();
  await databases.drop();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a) oturumsuz istek adrese göre sayılır', () => {
  it('aynı imzalı adresten 300 istek kabul edilir; 301. istek denetleyiciye ulaşmadan 429 cok_istek alır, Retry-After ve gövde saniye taşır; başka adresin hakkı etkilenmez', async () => {
    const ip = '198.51.100.1';
    const once = cagrilar.acik;

    const durumlar = await tekrarla(300, '/hiz-sinama/acik', () => imza(ip));
    const ret = await getir('/hiz-sinama/acik', imza(ip));

    expect(durumlar.every((d) => d === 200)).toBe(true);
    expect(ret.status).toBe(429);
    expect(ret.body).toEqual({
      kod: 'cok_istek',
      ileti: expect.any(String) as string,
      ayrinti: { yenidenDenemeSn: 1 },
    });
    expect(ret.headers['retry-after']).toBe('1');
    expect(cagrilar.acik - once).toBe(300);
    expect((await getir('/hiz-sinama/acik', imza('198.51.100.2'))).status).toBe(
      200,
    );
  });

  it('saat ilerleyince dolan jetonla istek yeniden kabul edilir (dakikada 300: 200 ms başına bir jeton)', async () => {
    const ip = '198.51.100.3';
    await tekrarla(300, '/hiz-sinama/acik', () => imza(ip));
    expect((await getir('/hiz-sinama/acik', imza(ip))).status).toBe(429);

    an += 200;

    expect((await getir('/hiz-sinama/acik', imza(ip))).status).toBe(200);
    expect((await getir('/hiz-sinama/acik', imza(ip))).status).toBe(429);
  });
});

describe('b) oturumlu istek oturuma göre sayılır', () => {
  it('oturumun hakkı 600 istektir ve adres hakkından bağımsızdır: aynı adresi paylaşan iki oturumdan biri sınırı doldurunca öbürü reddedilmez', async () => {
    const belirtecA = await oturumAc(
      '41000000-0000-4000-8000-0000000000a1',
      AYSE,
    );
    const belirtecB = await oturumAc(
      '41000000-0000-4000-8000-0000000000b1',
      BORA,
    );
    // Adresin oturumsuz hakkı önce tükenir; oturumlu istekler ondan etkilenmez.
    await tekrarla(300, '/hiz-sinama/acik', () => imza(OTURUM_IP));
    expect((await getir('/hiz-sinama/acik', imza(OTURUM_IP))).status).toBe(429);
    const once = cagrilar.kendisi;

    const durumlar = await tekrarla(600, '/hiz-sinama/kendisi', () => ({
      ...imza(OTURUM_IP),
      authorization: `Bearer ${belirtecA}`,
    }));
    const ret = await getir('/hiz-sinama/kendisi', {
      ...imza(OTURUM_IP),
      authorization: `Bearer ${belirtecA}`,
    });
    const obur = await getir('/hiz-sinama/kendisi', {
      ...imza(OTURUM_IP),
      authorization: `Bearer ${belirtecB}`,
    });

    expect(durumlar.every((d) => d === 200)).toBe(true);
    expect(ret.status).toBe(429);
    expect(ret.body).toMatchObject({ kod: 'cok_istek' });
    expect(ret.headers['retry-after']).toBe('1');
    expect(cagrilar.kendisi - once).toBe(601);
    expect(obur.status).toBe(200);
  });
});

describe('c) sıra: adres sayacı kimlikten önce, oturum sayacı kimlikten sonra', () => {
  it('belirteç taşımayan taşkın kimlik doğrulamasına hiç girmeden reddedilir', async () => {
    const ip = '198.51.100.4';
    await tekrarla(300, '/hiz-sinama/kendisi', () => imza(ip));
    const kimlik = vi.spyOn(KimlikGuard.prototype, 'canActivate');

    const ret = await getir('/hiz-sinama/kendisi', imza(ip));
    const tanik = await getir('/hiz-sinama/kendisi', imza('198.51.100.5'));

    expect(ret.status).toBe(429);
    expect(ret.body).toMatchObject({ kod: 'cok_istek' });
    // Başka adresten gelen tanık istek kimlik guard'ına girer (casus çalışır) ve 401 alır.
    expect(tanik.status).toBe(401);
    expect(kimlik).toHaveBeenCalledTimes(1);
  });

  it('geçersiz belirteç taşıyan istek adrese göre sayılır: oturumlu uçta 300 geçersiz belirteçten sonra o adres reddedilir', async () => {
    const ip = '198.51.100.6';
    const bozuk = () => ({ ...imza(ip), authorization: 'Bearer bozuk' });

    const durumlar = await tekrarla(300, '/hiz-sinama/kendisi', bozuk);

    expect(durumlar.every((d) => d === 401)).toBe(true);
    expect((await getir('/hiz-sinama/kendisi', bozuk())).status).toBe(429);
    expect((await getir('/hiz-sinama/acik', imza(ip))).status).toBe(429);
  });

  it('herkese açık uçta belirteç doğrulanmaz; belirteç taşıyan istek adrese göre sayılır', async () => {
    const ip = '198.51.100.7';
    const bozuk = () => ({ ...imza(ip), authorization: 'Bearer bozuk' });

    const durumlar = await tekrarla(300, '/hiz-sinama/acik', bozuk);

    expect(durumlar.every((d) => d === 200)).toBe(true);
    expect((await getir('/hiz-sinama/acik', bozuk())).status).toBe(429);
    expect((await getir('/hiz-sinama/acik', imza(ip))).status).toBe(429);
  });
});

describe('d) sağlık ucu sayılmaz ve imza istemez', () => {
  it('adresin hakkı dolmuşken de sağlık ucu imzalı ve imzasız 200 döner; sağlık istekleri hakkı tüketmez', async () => {
    const dolu = '198.51.100.8';
    await tekrarla(301, '/hiz-sinama/acik', () => imza(dolu));
    const bos = '198.51.100.9';

    const saglik = await tekrarla(400, '/health', () => imza(bos));

    expect((await getir('/health', imza(dolu))).status).toBe(200);
    expect((await getir('/health')).status).toBe(200);
    expect(saglik.every((d) => d === 200)).toBe(true);
    expect((await getir('/hiz-sinama/acik', imza(bos))).status).toBe(200);
  });
});

describe('g) imza zorunluluğu', () => {
  it('imzasız çağrılabilen uçların listesi yalnız sağlık, hazır olma ve ölçü uçlarını taşır', () => {
    expect(IMZASIZ_UCLAR).toEqual([
      'HealthController.check',
      'HazirOlmaController.hazir',
      'OlcuController.olculer',
    ]);
  });

  it.each([
    ['herkese açık', 'acik', '41000000-0000-4000-8000-0000000000c1'],
    ['yalnız kendisi', 'kendisi', '41000000-0000-4000-8000-0000000000c2'],
    ['izinli', 'izinli', '41000000-0000-4000-8000-0000000000c3'],
  ] as const)(
    '%s uca imza başlıkları olmadan gelen istek ilk halkada reddedilir; kimlik guardına ve denetleyiciye ulaşmaz',
    async (_ad, uc, oturumId) => {
      const yol = `/hiz-sinama/${uc}`;
      const belirtec = await oturumAc(oturumId, AYSE);
      const kimlik = vi.spyOn(KimlikGuard.prototype, 'canActivate');
      const once = cagrilar[uc];

      const imzasiz = await getir(yol, { authorization: `Bearer ${belirtec}` });
      const bozuk = await getir(yol, {
        ...imza(OTURUM_IP),
        [ISTEMCI_BASLIKLARI.adres]: '198.51.100.250',
        authorization: `Bearer ${belirtec}`,
      });

      for (const cevap of [imzasiz, bozuk]) {
        expect({ durum: cevap.status, govde: cevap.body as unknown }).toEqual({
          durum: 401,
          govde: KIMLIK_GEREKLI,
        });
      }
      expect(kimlik).not.toHaveBeenCalled();
      expect(cagrilar[uc]).toBe(once);
    },
  );

  it('imzalı istek aynı uçlara geçer (ret imzadan gelir)', async () => {
    const belirtec = await oturumAc(
      '41000000-0000-4000-8000-0000000000d1',
      AYSE,
    );

    expect((await getir('/hiz-sinama/acik', imza('198.51.100.10'))).status).toBe(
      200,
    );
    expect(
      (
        await getir('/hiz-sinama/kendisi', {
          ...imza(OTURUM_IP),
          authorization: `Bearer ${belirtec}`,
        })
      ).status,
    ).toBe(200);
  });
});

describe('g) imzasız uçlar listesinin açılış denetimi', () => {
  @Controller('imzasiz-sinama')
  class ImzasizSinamaUclari {
    @Get('kendisi')
    @YalnizKendisi()
    kendisi(): void {
      return undefined;
    }
  }

  // Sağlık ucuyla aynı sınıf ve yöntem adını taşıyan ikinci uç: liste ada baktığı için o da imzasız geçerdi.
  @Controller('ikinci-saglik')
  class HealthController {
    @Get()
    @HerkeseAcik()
    check(): void {
      return undefined;
    }
  }

  it.each<[string, string[], Type[], RegExp]>([
    [
      'listede uygulamada olmayan uç',
      ['HealthController.check', 'YokController.uc'],
      [],
      /YokController\.uc .*imzasız/,
    ],
    [
      'listede herkese açık olmayan uç',
      ['HealthController.check', 'ImzasizSinamaUclari.kendisi'],
      [ImzasizSinamaUclari],
      /ImzasizSinamaUclari\.kendisi .*imzasız/,
    ],
    [
      'listedeki adı taşıyan ikinci uç',
      ['HealthController.check'],
      [HealthController],
      /HealthController\.check .*2 uç/,
    ],
  ])(
    '%s varsa uygulama açılmaz; hata ucun adını söyler',
    async (_ad, liste, controllers, hata) => {
      const modul = await Test.createTestingModule({
        imports: [AppModule],
        controllers,
      })
        .overrideProvider(YALNIZ_KENDISI_LISTESI)
        .useValue([...YALNIZ_KENDISI_UCLARI, 'ImzasizSinamaUclari.kendisi'])
        .overrideProvider(IMZASIZ_LISTESI)
        .useValue(liste)
        .compile();
      const deneme = modul.createNestApplication();
      try {
        await expect(deneme.init()).rejects.toThrow(hata);
      } finally {
        await deneme.close();
      }
    },
  );
});

describe('i) arka yüzün en az başlık kümesi', () => {
  it('başarılı, 4xx, 429 ve eşleşmeyen yol cevapları X-Content-Type-Options: nosniff taşır; hiçbiri Access-Control-Allow-Origin taşımaz', async () => {
    const ip = '198.51.100.11';
    const koken = { origin: 'https://saldirgan.example' };
    const basarili = await getir('/hiz-sinama/acik', { ...imza(ip), ...koken });
    const kimliksiz = await getir('/hiz-sinama/kendisi', {
      ...imza(ip),
      ...koken,
    });
    const imzasiz = await getir('/hiz-sinama/acik', koken);
    const yok = await getir('/yok', koken);
    const saglik = await getir('/health', koken);
    await tekrarla(300, '/hiz-sinama/acik', () => imza(ip));
    const sinir = await getir('/hiz-sinama/acik', { ...imza(ip), ...koken });

    const cevaplar = { basarili, kimliksiz, imzasiz, yok, saglik, sinir };
    expect(
      Object.fromEntries(
        Object.entries(cevaplar).map(([ad, c]) => [
          ad,
          {
            durum: c.status,
            nosniff: c.headers['x-content-type-options'],
            koken: c.headers['access-control-allow-origin'],
          },
        ]),
      ),
    ).toEqual({
      basarili: { durum: 200, nosniff: 'nosniff', koken: undefined },
      kimliksiz: { durum: 401, nosniff: 'nosniff', koken: undefined },
      imzasiz: { durum: 401, nosniff: 'nosniff', koken: undefined },
      yok: { durum: 404, nosniff: 'nosniff', koken: undefined },
      saglik: { durum: 200, nosniff: 'nosniff', koken: undefined },
      sinir: { durum: 429, nosniff: 'nosniff', koken: undefined },
    });
  });

  it('CORS ön isteği (OPTIONS) izin başlığı almaz', async () => {
    const cevap = await request(sunucu())
      .options('/hiz-sinama/acik')
      .set('origin', 'https://saldirgan.example')
      .set('access-control-request-method', 'GET');

    expect(cevap.headers['access-control-allow-origin']).toBeUndefined();
    expect(cevap.headers['access-control-allow-methods']).toBeUndefined();
  });

  it('gövde boyu sınırı 100 kB (102 400 bayt) olarak açıkça verilir: sınırdaki gövde kabul edilir, bir bayt fazlası 4xx alır ve nosniff taşır', async () => {
    expect(GOVDE_BOYU_SINIRI).toBe(102_400);
    const kalip = '{"ad":""}'.length;
    const sinirda = JSON.stringify({ ad: 'a'.repeat(102_400 - kalip) });
    const fazla = JSON.stringify({ ad: 'a'.repeat(102_400 - kalip + 1) });
    const once = cagrilar.govde;

    const kabul = await request(sunucu())
      .post('/hiz-sinama/govde')
      .set(imza('198.51.100.12'))
      .set('content-type', 'application/json')
      .send(sinirda);
    const ret = await request(sunucu())
      .post('/hiz-sinama/govde')
      .set(imza('198.51.100.12'))
      .set('content-type', 'application/json')
      .send(fazla);

    expect(Buffer.byteLength(sinirda)).toBe(102_400);
    expect(kabul.status).toBe(200);
    expect(kabul.body).toEqual({ uzunluk: 102_400 - kalip });
    expect(ret.status).toBeGreaterThanOrEqual(400);
    expect(ret.status).toBeLessThan(500);
    expect(ret.headers['x-content-type-options']).toBe('nosniff');
    expect(cagrilar.govde - once).toBe(1);
  });
});
