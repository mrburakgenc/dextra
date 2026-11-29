// Olay yolunun iki işletme komutu (GV-197; TS-012 Yapı 3 ve 4, AK-1, AK-2). Koşturma:
//   pnpm -C backend test:e2e test/kuyruk-komutlari.e2e-spec.ts --reporter=verbose
// Komutlar derlenmiş hâlleriyle, alt süreç olarak, geçici veritabanlarında koşar. Örnek tüketiciler bu
// süreçte tüketici tabanıyla açılır; komutun süreci kuyruğu dinlemez. Yeniden deneme ayarı testten
// değiştirilmez: denemesi biten iş ürünün sabitleriyle (8 deneme, 1 sn'den üstel) "başarısız" olur.
import { execFile } from 'node:child_process';
import { randomUUIDv7 } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as uyu } from 'node:timers/promises';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { DatabaseModule } from '../src/shared/database/database.module.js';
import { Registrar } from '../src/shared/database/infrastructure/registrar.js';
import { UnitOfWork } from '../src/shared/database/infrastructure/unit-of-work.js';
import {
  IS_KUYRUGU,
  type IsKuyrugu,
} from '../src/shared/messaging/domain/kuyruk/is-kuyrugu.js';
import { ISLENEN_OLAY_REPO } from '../src/shared/messaging/domain/tuketici/i-islenen-olay.repository.js';
import {
  DENEME_SAYISI,
  ILK_ARALIK_MS,
} from '../src/shared/messaging/infrastructure/kuyruk/bullmq-is-kuyrugu.js';
import { islenenOlayRepoKaydet } from '../src/shared/messaging/infrastructure/tuketici/islenen-olay.prisma-repository.js';
import {
  SAHIPLENME_SURESI_SN,
  type Tuketici,
  tuketiciBaslat,
} from '../src/shared/messaging/infrastructure/tuketici/tuketici-tabani.js';
import { KuyrukModule } from '../src/shared/messaging/kuyruk.module.js';
import { type Derleme, derle } from './derleme.js';
import { createTestDatabase, type TestDatabase } from './test-database.js';
import { kuralsizYetkiBellegi, ornekKayit } from './yardimci/ornek-aktor.js';

const backendDir = fileURLToPath(new URL('..', import.meta.url));

// Üstel yeniden deneme penceresi: ILK_ARALIK_MS * (1 + 2 + … + 2^(DENEME_SAYISI - 2)).
const yenidenDenemePenceresiMs = ILK_ARALIK_MS * (2 ** (DENEME_SAYISI - 1) - 1);
const pencerePayiMs = 15_000;

// Olayın gövdesinde duran ve hiçbir çıktıda görünmemesi gereken değer.
const GIZLI_GOVDE = 'gizli-govde-degeri';
const HATA_METNI = 'ornek-tuketici-hatasi';

interface KomutSonucu {
  readonly kod: number;
  // Uygulamanın açılış günlüğü ([Nest] satırları) atılmış çıktı; sayı satırı burada aranır.
  readonly cikti: string;
  // Süzülmemiş standart çıktı ve hata çıktısı; gövdenin ve hata metninin yokluğu burada sınanır.
  readonly ham: string;
}

let derleme: Derleme;
const asilAdres = process.env['DATABASE_URL'];

// Derlenmiş komutu alt süreç olarak koşturur; DATABASE_URL verilen veritabanını gösterir. Çıktı hem
// süzülmüş (açılış günlüğü atılmış) hem ham hâliyle döner.
function komut(
  dosya: string,
  url: string,
  args: readonly string[] = [],
): Promise<KomutSonucu> {
  return new Promise((coz) => {
    execFile(
      process.execPath,
      [join(derleme.klasor, dosya), ...args],
      { cwd: backendDir, env: { ...process.env, DATABASE_URL: url } },
      (hata, stdout, stderr) => {
        const ham = `${stdout}${stderr}`;
        coz({
          kod: hata === null ? 0 : Number(hata.code),
          cikti: ham
            .split('\n')
            .filter((satir) => satir !== '' && !satir.includes('[Nest]'))
            .join('\n'),
          ham,
        });
      },
    );
  });
}

async function bekle(
  ne: string,
  sinirMs: number,
  kosul: () => Promise<boolean> | boolean,
): Promise<void> {
  const son = Date.now() + sinirMs;
  while (!(await kosul())) {
    if (Date.now() > son) {
      throw new Error(`${ne}: ${String(sinirMs)} ms içinde gerçekleşmedi`);
    }
    await uyu(50);
  }
}

// Kuyruk şemasındaki nesnelerin adları ve göç kayıtları; ikinci göç koşusunun bir şey
// değiştirmediğini göstermek için karşılaştırılır.
async function kuyrukSemasiResmi(istemci: pg.Client): Promise<unknown> {
  const { rows: nesneler } = await istemci.query<{ ad: string }>(
    `select tur || ':' || ad as ad from (
       select 'sinif' as tur, relname::text as ad from pg_class where relnamespace = 'kuyruk'::regnamespace
       union all
       select 'islev', proname::text from pg_proc where pronamespace = 'kuyruk'::regnamespace
       union all
       select 'tur', typname::text from pg_type where typnamespace = 'kuyruk'::regnamespace
     ) n order by 1`,
  );
  const { rows: goclar } = await istemci.query(
    'select * from kuyruk.migration order by 1',
  );
  return { nesneler: nesneler.map((n) => n.ad), goclar };
}

beforeAll(async () => {
  derleme = await derle();
}, 120_000);

afterAll(async () => {
  process.env['DATABASE_URL'] = asilAdres;
  await derleme.sil();
});

describe('a) kuyruk göçü komutu', () => {
  let db: TestDatabase;
  let istemci: pg.Client;

  beforeAll(async () => {
    db = await createTestDatabase();
    istemci = new pg.Client({ connectionString: db.url });
    await istemci.connect();
  });

  afterAll(async () => {
    process.env['DATABASE_URL'] = asilAdres;
    await istemci.end();
    await db.drop();
  });

  it('a) boş veritabanında kuyruğun şemasını kurar ve 0 ile çıkar; ardından bir iş konup işlenir', async ({
    annotate,
  }) => {
    const { rows: once } = await istemci.query(
      "select 1 from pg_namespace where nspname = 'kuyruk'",
    );
    expect(once).toHaveLength(0);

    const sonuc = await komut('kuyruk-gocu.js', db.url);
    await annotate(`çıktı: ${sonuc.cikti}`);
    expect(sonuc.kod).toBe(0);

    process.env['DATABASE_URL'] = db.url;
    const modul = await Test.createTestingModule({
      imports: [KuyrukModule],
    }).compile();
    try {
      const kuyruk = modul.get<IsKuyrugu>(IS_KUYRUGU);
      let islenen = 0;
      const dinleyici = await kuyruk.dinle('a-goc', () => {
        islenen += 1;
        return Promise.resolve();
      });
      await kuyruk.koy('a-goc', { kimlik: 'a-is', ad: 'is', veri: {} });
      await bekle('iş işlenir', 5_000, () => islenen === 1);
      await dinleyici.kapat();
    } finally {
      await modul.close();
    }
  }, 60_000);

  it('a) ikinci koşu 0 ile çıkar ve kuyruk şemasında bir şey değiştirmez', async ({
    annotate,
  }) => {
    const once = await kuyrukSemasiResmi(istemci);
    const sonuc = await komut('kuyruk-gocu.js', db.url);
    await annotate(`çıktı: ${sonuc.cikti}`);
    expect(sonuc.kod).toBe(0);
    expect(await kuyrukSemasiResmi(istemci)).toEqual(once);
  }, 60_000);
});

describe('b-d) yeniden sürme komutu', () => {
  let db: TestDatabase;
  let gozlemci: pg.Client;
  let uow: UnitOfWork;
  let kuyruk: IsKuyrugu;
  let kapat: () => Promise<void>;
  const tuketiciler: Tuketici[] = [];
  // Tüketici "düzeltilene" kadar hata atar; etkiler düzeltildikten sonraki çağrılardır.
  const bozuk = { b: true, c: true };
  const etki = { b: 0, c: 0 };
  const olay = { b: randomUUIDv7(), c: randomUUIDv7() };

  async function basarisizlar(kuyrukAdi: string): Promise<number> {
    return kuyruk.basarisizSayisi(kuyrukAdi);
  }

  beforeAll(async () => {
    db = await createTestDatabase([], { migrations: true });
    try {
      gozlemci = new pg.Client({ connectionString: db.url });
      await gozlemci.connect();
      const goc = await komut('kuyruk-gocu.js', db.url);
      expect(goc.kod).toBe(0);
      process.env['DATABASE_URL'] = db.url;
      const modul = await Test.createTestingModule({
        imports: [DatabaseModule, KuyrukModule],
      }).compile();
      islenenOlayRepoKaydet(modul.get(Registrar));
      uow = modul.get(UnitOfWork);
      kuyruk = modul.get<IsKuyrugu>(IS_KUYRUGU);
      kapat = () => modul.close();
    } catch (error) {
      await db.drop();
      throw error;
    }
  }, 120_000);

  afterAll(async () => {
    await Promise.all(tuketiciler.map((t) => t.durdur()));
    await kapat();
    process.env['DATABASE_URL'] = asilAdres;
    await gozlemci.end();
    await db.drop();
  });

  it('d) hiç kuyruk yokken komut "0" yazar ve 0 ile çıkar', async ({
    annotate,
  }) => {
    const sonuc = await komut('kuyruk-yeniden-sur.js', db.url);
    await annotate(`çıktı: ${sonuc.cikti}`);
    expect(sonuc.kod).toBe(0);
    expect(sonuc.cikti).toMatch(/^Yeniden sürülen iş: 0$/m);
  }, 30_000);

  it('d) var olmayan kuyruk adı açık hata ve sıfır olmayan çıkış kodu verir', async ({
    annotate,
  }) => {
    const sonuc = await komut('kuyruk-yeniden-sur.js', db.url, ['olmayan-kuyruk']);
    await annotate(`çıktı: ${sonuc.cikti}`);
    expect(sonuc.kod).not.toBe(0);
    expect(sonuc.cikti).toContain('olmayan-kuyruk kuyruğu yok');
  }, 30_000);

  it(`b, c) hata veren örnek tüketicinin işi ${String(DENEME_SAYISI)} denemeden sonra "başarısız" durur`, async ({
    annotate,
  }) => {
    for (const ad of ['b', 'c'] as const) {
      tuketiciler.push(
        await tuketiciBaslat(
          uow,
          kuyruk,
          kuralsizYetkiBellegi(),
          ornekKayit(`${ad}-tuketici`),
          () => {
            if (bozuk[ad]) {
              return Promise.reject(new Error(HATA_METNI));
            }
            etki[ad] += 1;
            return Promise.resolve();
          },
        ),
      );
      await kuyruk.koy(`${ad}-tuketici`, {
        kimlik: olay[ad],
        ad: 'ornek.olustu',
        veri: { surum: 1, govde: { not: GIZLI_GOVDE } },
      });
    }
    const baslangic = Date.now();
    await bekle(
      'iki iş de başarısız olur',
      yenidenDenemePenceresiMs + pencerePayiMs,
      async () =>
        (await basarisizlar('b-tuketici')) === 1 &&
        (await basarisizlar('c-tuketici')) === 1,
    );
    await annotate(`başarısız olana kadar ${String(Date.now() - baslangic)} ms`);
    expect(etki).toEqual({ b: 0, c: 0 });
  }, yenidenDenemePenceresiMs + 2 * pencerePayiMs);

  it('b) tüketici düzeltildikten sonra adı verilen kuyrukta komut işi yeniden sürer: iş bir kez işlenir, başarısız sayısı 0 olur; çıktı sürülen iş sayısını taşır, gövdeyi ve hata metnini taşımaz', async ({
    annotate,
  }) => {
    bozuk.b = false;
    const sonuc = await komut('kuyruk-yeniden-sur.js', db.url, ['b-tuketici']);
    await annotate(`çıktı: ${sonuc.cikti}`);
    expect(sonuc.kod).toBe(0);
    expect(sonuc.cikti).toMatch(/^Yeniden sürülen iş: 1$/m);
    expect(sonuc.ham).not.toContain(GIZLI_GOVDE);
    expect(sonuc.ham).not.toContain(HATA_METNI);

    await bekle('iş işlenir', 10_000, () => etki.b === 1);
    await bekle(
      'başarısız sayısı 0 olur',
      10_000,
      async () => (await basarisizlar('b-tuketici')) === 0,
    );
    await uyu(500);
    expect(etki.b).toBe(1);
    // Öbür kuyruk adı verilmediği için sürülmedi.
    expect(await basarisizlar('c-tuketici')).toBe(1);
  }, 30_000);

  it('c) aynı olayı daha önce tamamlamış tüketicide kuyruk adı verilmeden (bütün kuyruklar) yeniden sürme ikinci etki üretmez; iş kuyruktan çıkar', async ({
    annotate,
  }) => {
    // Tüketicinin bu olayı tamamladığı kaydı, tüketici tabanının kullandığı repository ile yazılır.
    const sahip = randomUUIDv7();
    await uow.run(async (islem) => {
      const repo = islem.repo(ISLENEN_OLAY_REPO);
      expect(
        await repo.sahiplen('c-tuketici', olay.c, sahip, SAHIPLENME_SURESI_SN),
      ).toBe('sahiplenildi');
      await repo.tamamla('c-tuketici', olay.c, sahip);
    });
    bozuk.c = false;

    const sonuc = await komut('kuyruk-yeniden-sur.js', db.url);
    await annotate(`çıktı: ${sonuc.cikti}`);
    expect(sonuc.kod).toBe(0);
    expect(sonuc.cikti).toMatch(/^Yeniden sürülen iş: 1$/m);
    expect(sonuc.ham).not.toContain(GIZLI_GOVDE);

    await bekle(
      'iş kuyruktan çıkar',
      10_000,
      async () =>
        (
          await gozlemci.query(
            "select 1 from kuyruk.job where queue = 'c-tuketici'",
          )
        ).rows.length === 0,
    );
    await uyu(500);
    expect(await basarisizlar('c-tuketici')).toBe(0);
    expect(etki.c).toBe(0);
  }, 30_000);

  it('d) başarısız iş yokken komut "0" yazar ve 0 ile çıkar; var olan kuyruğun adı verilince de', async ({
    annotate,
  }) => {
    const butun = await komut('kuyruk-yeniden-sur.js', db.url);
    const adli = await komut('kuyruk-yeniden-sur.js', db.url, ['b-tuketici']);
    await annotate(`çıktılar: ${butun.cikti} | ${adli.cikti}`);
    expect(butun.kod).toBe(0);
    expect(butun.cikti).toMatch(/^Yeniden sürülen iş: 0$/m);
    expect(adli.kod).toBe(0);
    expect(adli.cikti).toMatch(/^Yeniden sürülen iş: 0$/m);
  }, 30_000);
});
