// Gözlem (GV-192; TS-011 "Yapı" A 1–3; AK-1, AK-2, AK-3): hazır olma ucu, ölçü ucu ve günlük biçimi.
// Koşturma:
//   pnpm -C backend test:e2e test/gozlem.e2e-spec.ts --reporter=verbose
// Uygulama AppModule ve bu dosyanın sınama ucuyla, göçleri (kuyruk göçü dahil) uygulanmış asıl ve iz
// geçici veritabanlarıyla açılır. Bağımlılığı cevap vermeyen uygulama ayrıca açılır: veritabanı adresi
// ya dinlenmeyen bir kapıyı (bağlantı reddedilir) ya da bağlantıyı kabul edip hiç cevap vermeyen bir
// sunucuyu (asılı bağımlılık) gösterir. Günlük biçimi derlenmiş uygulamanın alt süreç olarak
// başlatılmasıyla sınanır (test/derleme.ts).
import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { type AddressInfo, createServer, type Server, type Socket } from 'node:net';
import { join } from 'node:path';
import { setTimeout as uyu } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import pg from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { GenelHizSiniri } from '../src/shared/guvenlik/application/genel-hiz-siniri.js';
import { HerkeseAcik } from '../src/shared/guvenlik/application/isaretler.js';
import { httpUygulamasiniKur } from '../src/shared/http/infrastructure/http-uygulamasi.js';
import { AboneDefteri } from '../src/shared/messaging/application/olay/abone-defteri.js';
import {
  IS_KUYRUGU,
  type IsKuyrugu,
} from '../src/shared/messaging/domain/kuyruk/is-kuyrugu.js';
import { kuyrukGocunuKos } from '../src/shared/messaging/infrastructure/kuyruk/kuyruk-gocu.js';
import { HAZIR_OLMA_SURE_SINIRI_MS } from '../src/shared/observability/health/hazir-olma.controller.js';
import { IzAktarici } from '../src/shared/observability/iz/iz-aktarici.js';
import { OLCU_OKUMA_SURE_SINIRI_MS } from '../src/shared/observability/olcu/olcu.controller.js';
import { KARANTINA_DENEME_SINIRI } from '../src/shared/observability/iz/outbox-iz.prisma-repository.js';
import { type Derleme, derle } from './derleme.js';
import { imzaliAdresBasliklari } from './kimlik-yardimci.js';
import { type AppDatabases, createAppDatabases } from './test-database.js';

const backendDir = fileURLToPath(new URL('..', import.meta.url));
const TARAYICI = 'Mozilla/5.0 gozlem deneme';

// Hız sınırını doldurmak için imzalı adresle çağrılan sınama ucu.
@Controller('gozlem-sinama')
class GozlemSinamaUcu {
  @Get('acik')
  @HerkeseAcik()
  acik(): { durum: string } {
    return { durum: 'acik' };
  }
}

// Hız sınırının saati: ilerletilmez, dolan kova testte boşalmaz.
const an = 1_000_000;
let databases: AppDatabases;
let app: NestExpressApplication | undefined;
let db: pg.Client;

function sunucu(): App {
  if (app === undefined) {
    throw new Error('uygulama açılmadı');
  }
  return app.getHttpServer();
}

// Verilen veritabanı adresleriyle (verilmeyen değişken geçici veritabanını gösterir) uygulamayı açar.
// İstemciler adresi kurulurken okur; ortam açılıştan sonra geri yüklenir.
async function uygulamaAc(
  ortam: Readonly<Record<string, string>> = {},
  degistir: (b: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
): Promise<NestExpressApplication> {
  const saklanan = Object.fromEntries(
    Object.keys(ortam).map((ad) => [ad, process.env[ad]]),
  );
  Object.assign(process.env, ortam);
  try {
    const modul = await degistir(
      Test.createTestingModule({
        imports: [AppModule],
        controllers: [GozlemSinamaUcu],
      }),
    ).compile();
    const acilan = modul.createNestApplication<NestExpressApplication>();
    // Cevap vermeyen veritabanındaki döngü hataları sınama çıktısına yazılmaz.
    acilan.useLogger(false);
    httpUygulamasiniKur(acilan);
    await acilan.init();
    return acilan;
  } finally {
    Object.assign(process.env, saklanan);
  }
}

// Bu makinede o an boş olan bir kapı numarası; dinleyen kalmaz, bağlantı reddedilir.
async function bosPort(): Promise<number> {
  const s = createServer();
  s.listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address() as AddressInfo;
  s.close();
  await once(s, 'close');
  return port;
}

function veritabaniAdresi(port: number): string {
  return `postgresql://gizli_kullanici:gizli_parola@127.0.0.1:${String(port)}/gizli_veritabani`;
}

// Bağlantıyı kabul eden, hiçbir şey yazmayan sunucu; kapatılınca açık bağlantıları da keser.
async function asiliSunucu(): Promise<{
  port: number;
  kapat: () => Promise<void>;
}> {
  const baglantilar = new Set<Socket>();
  const s: Server = createServer((soket) => {
    baglantilar.add(soket);
    soket.on('close', () => baglantilar.delete(soket));
  });
  s.listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address() as AddressInfo;
  return {
    port,
    kapat: async () => {
      for (const soket of baglantilar) {
        soket.destroy();
      }
      s.close();
      await once(s, 'close');
    },
  };
}

// Ölçü ucunun değer satırları: `ad{etiketler}` -> sayı.
function degerler(metin: string): Map<string, number> {
  const sonuc = new Map<string, number>();
  for (const satir of metin.split('\n')) {
    if (satir === '' || satir.startsWith('#')) {
      continue;
    }
    const bosluk = satir.lastIndexOf(' ');
    sonuc.set(satir.slice(0, bosluk), Number(satir.slice(bosluk + 1)));
  }
  return sonuc;
}

async function olculeriOku(
  hedef: App = sunucu(),
): Promise<{ metin: string; degerler: Map<string, number> }> {
  const cevap = await request(hedef).get('/metrics');
  expect(cevap.status).toBe(200);
  return { metin: cevap.text, degerler: degerler(cevap.text) };
}

const IZ_OLCULERI = [
  'dextra_outbox_iz_en_eski_denenmemis_yas_saniye',
  'dextra_outbox_iz_denenmis_bekleyen_not',
  'dextra_outbox_iz_karantinadaki_not',
];
const OLAY_OLCULERI = [
  'dextra_outbox_olay_en_eski_denenmemis_yas_saniye',
  'dextra_outbox_olay_denenmis_bekleyen_not',
];

beforeAll(async () => {
  databases = await createAppDatabases({ migrations: true });
  try {
    await kuyrukGocunuKos(databases.asil.url);
    app = await uygulamaAc({}, (b) =>
      b.overrideProvider(GenelHizSiniri).useValue(new GenelHizSiniri(() => an)),
    );
    db = new pg.Client({ connectionString: databases.asil.url });
    await db.connect();
  } catch (error) {
    await app?.close();
    await databases.drop();
    throw error;
  }
}, 60_000);

afterAll(async () => {
  await app?.close();
  await db.end();
  await databases.drop();
});

describe('a) hazır olma ucu', () => {
  it('iki veritabanı ayaktayken GET /health/ready 200 döner', async () => {
    const cevap = await request(sunucu()).get('/health/ready');

    expect(cevap.status).toBe(200);
    expect(cevap.body).toEqual({ status: 'ok' });
  });

  it.each([
    ['iz veritabanı', 'IZ_DATABASE_URL', 'iz_veritabani'],
    ['asıl veritabanı', 'DATABASE_URL', 'asil_veritabani'],
  ])(
    '%s bağlantıyı reddederken 503 ve o bağımlılığın adı döner; gövde adres ve hata metni taşımaz; GET /health 200 kalır',
    async (_ad, degisken, bagimlilik) => {
      const port = await bosPort();
      const dusuk = await uygulamaAc({ [degisken]: veritabaniAdresi(port) });
      try {
        const hazir = await request(dusuk.getHttpServer()).get('/health/ready');
        const saglik = await request(dusuk.getHttpServer()).get('/health');

        expect(hazir.status).toBe(503);
        expect(hazir.body).toEqual({
          kod: 'yeniden_dene',
          ileti: expect.any(String) as string,
          ayrinti: { hazirOlmayanlar: [bagimlilik] },
        });
        for (const gizli of [
          '127.0.0.1',
          String(port),
          'gizli',
          'ECONNREFUSED',
          'connect',
        ]) {
          expect(hazir.text).not.toContain(gizli);
        }
        expect(saglik.status).toBe(200);
        expect(saglik.body).toEqual({ status: 'ok' });
      } finally {
        await dusuk.close();
      }
    },
    20_000,
  );

  it('asılı kalan asıl veritabanında uç süre sınırı içinde 503 döner', async () => {
    const asili = await asiliSunucu();
    const dusuk = await uygulamaAc({
      DATABASE_URL: veritabaniAdresi(asili.port),
    });
    try {
      const baslangic = performance.now();
      const hazir = await request(dusuk.getHttpServer()).get('/health/ready');
      const sure = performance.now() - baslangic;

      expect(hazir.status).toBe(503);
      expect(hazir.body).toMatchObject({
        ayrinti: { hazirOlmayanlar: ['asil_veritabani'] },
      });
      expect(sure).toBeGreaterThanOrEqual(HAZIR_OLMA_SURE_SINIRI_MS - 50);
      expect(sure).toBeLessThan(HAZIR_OLMA_SURE_SINIRI_MS + 1000);
      expect((await request(dusuk.getHttpServer()).get('/health')).status).toBe(
        200,
      );
    } finally {
      // Önce asılı bağlantılar kesilir: döngülerin asılı adımları hatayla biter, kapanış beklemez.
      await asili.kapat();
      await dusuk.close();
    }
  }, 20_000);
});

describe('b) ölçü ucu', () => {
  it('200 ve Prometheus metni döner; beklenen ölçüler vardır; her ölçü HELP ve TYPE satırı taşır', async () => {
    const cevap = await request(sunucu()).get('/metrics');

    expect(cevap.status).toBe(200);
    expect(cevap.headers['content-type']).toMatch(
      /^text\/plain; version=0\.0\.4(;|$)/,
    );
    const yardimli = [...cevap.text.matchAll(/^# HELP (\S+) /gm)].map(
      (e) => e[1],
    );
    const turlu = [...cevap.text.matchAll(/^# TYPE (\S+) (gauge|counter)$/gm)].map(
      (e) => e[1],
    );
    expect(yardimli).toEqual(
      expect.arrayContaining([
        ...OLAY_OLCULERI,
        ...IZ_OLCULERI,
        'dextra_kuyruk_basarisiz_is',
        'dextra_surec_calisma_suresi_saniye',
        'dextra_olcu_okunamayan_toplam',
      ]),
    );
    // Her ölçünün HELP ve TYPE satırı birlikte bulunur.
    expect([...turlu].sort()).toEqual([...yardimli].sort());
    for (const ad of degerler(cevap.text).keys()) {
      expect(yardimli, ad).toContain(ad.replace(/\{.*$/, ''));
    }
    const olculer = degerler(cevap.text);
    expect(olculer.get('dextra_surec_calisma_suresi_saniye')).toBeGreaterThan(0);
    for (const kaynak of ['olay_aktarici', 'iz_aktarici', 'kuyruk']) {
      expect(
        olculer.get(`dextra_olcu_okunamayan_toplam{kaynak="${kaynak}"}`),
      ).toBe(0);
    }
    expect(cevap.text).not.toContain(databases.asil.name);
    expect(cevap.text).not.toContain(databases.iz.name);
  });

  it('karantinaya alınmış bir iz notu yazılınca karantina ölçüsü 1 artar', async () => {
    const ad = 'dextra_outbox_iz_karantinadaki_not';
    const once = (await olculeriOku()).degerler.get(ad);

    await db.query(
      `insert into outbox_iz (id, surum, govde, deneme_sayisi)
       values (gen_random_uuid(), 1, '{}', $1)`,
      [KARANTINA_DENEME_SINIRI],
    );

    expect(once).toBeTypeOf('number');
    expect((await olculeriOku()).degerler.get(ad)).toBe((once ?? 0) + 1);
  });

  it('denenmiş bekleyen bir olay notu kendi ölçüsünde görünür', async () => {
    const ad = 'dextra_outbox_olay_denenmis_bekleyen_not';
    const once = (await olculeriOku()).degerler.get(ad);

    // Sonraki denemesi ileride: aktarıcı onu bu sınamada almaz.
    await db.query(
      `insert into outbox_olay (id, ad, surum, govde, deneme_sayisi, sonraki_deneme_zamani)
       values (gen_random_uuid(), 'gozlem.olay', 1, '{}', 1, clock_timestamp() + interval '1 hour')`,
    );

    expect(once).toBeTypeOf('number');
    expect((await olculeriOku()).degerler.get(ad)).toBe((once ?? 0) + 1);
  });

  it('kayıtlı kuyruğun başarısız işi kuyruğun adıyla görünür', async () => {
    const kuyruk = 'gozlem-sinama';
    const ad = `dextra_kuyruk_basarisiz_is{kuyruk="${kuyruk}"}`;
    app?.get(AboneDefteri).bildir(kuyruk, 'gozlem.olay');
    expect((await olculeriOku()).degerler.get(ad)).toBe(0);

    await app
      ?.get<IsKuyrugu>(IS_KUYRUGU)
      .koy(kuyruk, { kimlik: 'basarisiz-is', ad: 'is', veri: {} });
    // Yeniden deneme penceresini (yaklaşık 127 sn) beklememek için iş başarısız duruma SQL ile alınır.
    await db.query(
      `update kuyruk.job set state = 'failed' where queue = $1 and id = 'basarisiz-is'`,
      [kuyruk],
    );

    expect((await olculeriOku()).degerler.get(ad)).toBe(1);
  });
});

// İmzasız çağrılabilen uçlar listesinin tam olarak bu üç ucu taşıdığı genel-hiz-siniri.e2e-spec.ts'te sınanır.
describe('c) imzasız ve hız sınırı dışı', () => {
  it('iki uç imza başlıkları olmadan ve adresin genel hız sınırı dolmuşken de cevap verir; istekleri hakkı tüketmez', async () => {
    const dolu = '198.51.100.40';
    for (let i = 0; i < 300; i += 1) {
      await request(sunucu())
        .get('/gozlem-sinama/acik')
        .set(imzaliAdresBasliklari(dolu, TARAYICI));
    }
    expect(
      (
        await request(sunucu())
          .get('/gozlem-sinama/acik')
          .set(imzaliAdresBasliklari(dolu, TARAYICI))
      ).status,
    ).toBe(429);
    const bos = '198.51.100.41';

    for (const yol of ['/health/ready', '/metrics']) {
      expect((await request(sunucu()).get(yol)).status, yol).toBe(200);
      expect(
        (
          await request(sunucu())
            .get(yol)
            .set(imzaliAdresBasliklari(dolu, TARAYICI))
        ).status,
        yol,
      ).toBe(200);
      for (let i = 0; i < 160; i += 1) {
        await request(sunucu())
          .get(yol)
          .set(imzaliAdresBasliklari(bos, TARAYICI));
      }
    }

    expect(
      (
        await request(sunucu())
          .get('/gozlem-sinama/acik')
          .set(imzaliAdresBasliklari(bos, TARAYICI))
      ).status,
    ).toBe(200);
  }, 60_000);
});

describe('d) okunamayan ölçü', () => {
  it('bir ölçü kaynağı hata verince uç 200 döner, öbür ölçüler yazılır, okunamayan ölçünün sayacı artar; hata metni yazılmaz', async () => {
    const bozuk = await uygulamaAc({}, (b) =>
      b.overrideProvider(IzAktarici).useValue({
        baslat: () => undefined,
        durdur: () => Promise.resolve(),
        olculer: () => Promise.reject(new Error('gizli hata metni 10.0.0.9')),
      }),
    );
    try {
      const ilk = await olculeriOku(bozuk.getHttpServer());
      const ikinci = await olculeriOku(bozuk.getHttpServer());

      for (const ad of IZ_OLCULERI) {
        expect(ilk.degerler.has(ad), ad).toBe(false);
        expect(ilk.metin).toContain(`# TYPE ${ad} gauge`);
      }
      for (const ad of OLAY_OLCULERI) {
        expect(ilk.degerler.get(ad), ad).toBeTypeOf('number');
      }
      expect(ilk.degerler.get('dextra_surec_calisma_suresi_saniye')).toBeGreaterThan(0);
      expect(
        ilk.degerler.get('dextra_olcu_okunamayan_toplam{kaynak="iz_aktarici"}'),
      ).toBe(1);
      expect(
        ikinci.degerler.get('dextra_olcu_okunamayan_toplam{kaynak="iz_aktarici"}'),
      ).toBe(2);
      expect(
        ikinci.degerler.get('dextra_olcu_okunamayan_toplam{kaynak="olay_aktarici"}'),
      ).toBe(0);
      expect(ikinci.metin).not.toContain('gizli');
      expect(ikinci.metin).not.toContain('10.0.0.9');
    } finally {
      await bozuk.close();
    }
  }, 20_000);

  it('asılı kalan ölçü kaynağında uç süre sınırı içinde 200 döner, öbür ölçüler yazılır, okunamayan sayacı artar', async () => {
    const asili = await uygulamaAc({}, (b) =>
      b.overrideProvider(IzAktarici).useValue({
        baslat: () => undefined,
        durdur: () => Promise.resolve(),
        // Hiç çözülmeyen söz: cevap vermeyen veritabanına giden okuma.
        olculer: () => new Promise<never>(() => undefined),
      }),
    );
    try {
      const baslangic = performance.now();
      const { degerler: olculer } = await olculeriOku(asili.getHttpServer());
      const sure = performance.now() - baslangic;

      expect(sure).toBeLessThan(OLCU_OKUMA_SURE_SINIRI_MS + 1000);
      for (const ad of IZ_OLCULERI) {
        expect(olculer.has(ad), ad).toBe(false);
      }
      for (const ad of OLAY_OLCULERI) {
        expect(olculer.get(ad), ad).toBeTypeOf('number');
      }
      expect(olculer.get('dextra_surec_calisma_suresi_saniye')).toBeGreaterThan(0);
      expect(
        olculer.get('dextra_olcu_okunamayan_toplam{kaynak="iz_aktarici"}'),
      ).toBe(1);
    } finally {
      await asili.close();
    }
  }, 10_000);
});

describe('e) günlük biçimi (derlenmiş uygulama)', () => {
  let derleme: Derleme;
  let surec: ChildProcess | undefined;

  beforeAll(async () => {
    derleme = await derle();
  }, 120_000);

  afterAll(async () => {
    if (surec?.exitCode === null && surec.signalCode === null) {
      surec.kill('SIGKILL');
      await once(surec, 'exit');
    }
    await derleme.sil();
  });

  // Uygulamayı başlatır; sağlık ucu cevap verince hazır olma ucunu çağırıp SIGTERM gönderir. Açılmadan
  // çıkarsa beklemez. Çıkış kodunu ve bütün çıktıyı (stdout ve stderr) döner.
  async function kostur(
    bicim: string | undefined,
  ): Promise<{ kod: number | null; cikti: string }> {
    const port = await bosPort();
    const ortam: Record<string, string | undefined> = {
      ...process.env,
      DATABASE_URL: databases.asil.url,
      IZ_DATABASE_URL: databases.iz.url,
      PORT: String(port),
    };
    Reflect.deleteProperty(ortam, 'GUNLUK_BICIMI');
    if (bicim !== undefined) {
      ortam['GUNLUK_BICIMI'] = bicim;
    }
    const calisan = spawn(process.execPath, [join(derleme.klasor, 'main.js')], {
      cwd: backendDir,
      env: ortam,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    surec = calisan;
    let cikti = '';
    calisan.stdout.on('data', (parca: Buffer) => (cikti += parca.toString()));
    calisan.stderr.on('data', (parca: Buffer) => (cikti += parca.toString()));
    const cikis = once(calisan, 'exit') as Promise<[number | null]>;
    const son = Date.now() + 15_000;
    let acildi = false;
    while (!acildi && calisan.exitCode === null && Date.now() < son) {
      acildi = await fetch(`http://127.0.0.1:${String(port)}/health`)
        .then((c) => c.status === 200)
        .catch(() => false);
      if (!acildi) {
        await uyu(50);
      }
    }
    if (acildi) {
      await fetch(`http://127.0.0.1:${String(port)}/health/ready`);
      calisan.kill('SIGTERM');
    } else if (calisan.exitCode === null) {
      calisan.kill('SIGKILL');
    }
    const [kod] = await cikis;
    return { kod, cikti };
  }

  it('GUNLUK_BICIMI=json ile yazılan her günlük satırı geçerli JSON\'dur', async () => {
    const { kod, cikti } = await kostur('json');
    const satirlar = cikti.split('\n').filter((s) => s !== '');

    expect(kod, cikti).toBe(0);
    expect(satirlar.length).toBeGreaterThan(0);
    for (const satir of satirlar) {
      expect(() => JSON.parse(satir) as unknown, satir).not.toThrow();
    }
    expect(satirlar.map((s) => JSON.parse(s) as { context?: string })).toContainEqual(
      expect.objectContaining({ context: 'NestFactory', level: 'log' }),
    );
  }, 30_000);

  it.each([
    ['değişken verilmeyince', undefined],
    ['GUNLUK_BICIMI=metin ile', 'metin'],
  ])('%s günlük bugünkü okunur biçimdedir', async (_ad, bicim) => {
    const { kod, cikti: renkli } = await kostur(bicim);
    // Okunur biçim renk kodu taşıyabilir (çatı alt süreçte rengi ortama göre açar); kodlar atılır.
    // eslint-disable-next-line no-control-regex
    const cikti = renkli.replaceAll(/\u001b\[[0-9;]*m/g, '');
    const satirlar = cikti.split('\n').filter((s) => s !== '');

    expect(kod, cikti).toBe(0);
    expect(satirlar.length).toBeGreaterThan(0);
    for (const satir of satirlar) {
      expect(satir).toMatch(/^\[Nest\] \d+ {2}- /);
    }
    expect(cikti).toMatch(/LOG \[NestFactory\] Starting Nest application/);
  }, 30_000);

  it('GUNLUK_BICIMI=xml ile uygulama açılmaz ve hata değişkenin adını söyler', async () => {
    const { kod, cikti } = await kostur('xml');

    expect(kod).not.toBe(0);
    expect(kod).not.toBeNull();
    expect(cikti).toContain('GUNLUK_BICIMI');
    expect(cikti).not.toContain('Nest application successfully started');
  }, 30_000);
});
