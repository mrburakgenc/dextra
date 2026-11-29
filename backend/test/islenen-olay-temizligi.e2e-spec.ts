// İşlenen olay kayıtlarının temizliği (GV-196; TS-012 Yapı 5, AK-3). Koşturma:
//   pnpm -C backend test:e2e test/islenen-olay-temizligi.e2e-spec.ts --reporter=verbose
// Uygulama AppModule ile, göçleri uygulanmış asıl ve iz geçici veritabanlarıyla açılır. Satırlar ayrı
// bir bağlantıdan (gözlemci) SQL ile, zamanları veritabanının saatine göre geriye kurularak yazılır ve
// okunur. Temizliğin ilk adımı uygulama açılınca kendiliğinden koşar; sonraki adımlar testte temizliğin
// kendi yöntemiyle çağrılır (döngünün aralığı bir saattir).
import { randomUUIDv7 } from 'node:crypto';
import { setTimeout as uyu } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { AppModule } from '../src/app.module.js';
import {
  ISLENEN_OLAY_TEMIZLIK_PARTI_BOYU as TEMIZLIK_PARTI_BOYU,
  IslenenOlayTemizligi,
} from '../src/shared/messaging/infrastructure/tuketici/islenen-olay-temizligi.js';
import { type AppDatabases, createAppDatabases } from './test-database.js';

let databases: AppDatabases;
let app: INestApplication;
let gozlemci: pg.Client;
// Uygulama açılmadan önce yazılan, saklama süresini aşmış tamamlanmış kayıt.
const acilistanOnce = randomUUIDv7();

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
    await uyu(25);
  }
}

// Tamamlanma zamanı verilen gün kadar önce olan tamamlanmış kayıtlar yazar; olay kimliklerini döner.
async function tamamlanmisYaz(
  tuketici: string,
  gunOnce: number,
  sayi = 1,
): Promise<string[]> {
  const { rows } = await gozlemci.query<{ olay_id: string }>(
    `insert into islenen_olay (tuketici, olay_id, durum, sahiplenme_bitis_zamani,
                               tamamlanma_zamani, olusturma_zamani, sahip_id)
     select $1, gen_random_uuid(), 'tamamlandi', z, z, z, gen_random_uuid()
       from (select clock_timestamp() - make_interval(days => $2) as z) zaman,
            generate_series(1, $3)
     returning olay_id`,
    [tuketici, gunOnce, sayi],
  );
  return rows.map((satir) => satir.olay_id);
}

async function kalanlar(tuketici: string): Promise<string[]> {
  const { rows } = await gozlemci.query<{ olay_id: string }>(
    'select olay_id from islenen_olay where tuketici = $1',
    [tuketici],
  );
  return rows.map((satir) => satir.olay_id);
}

beforeAll(async () => {
  databases = await createAppDatabases({ migrations: true });
  try {
    gozlemci = new pg.Client({ connectionString: databases.asil.url });
    await gozlemci.connect();
    await gozlemci.query(
      `insert into islenen_olay (tuketici, olay_id, durum, sahiplenme_bitis_zamani,
                                 tamamlanma_zamani, sahip_id)
       values ('acilis', $1, 'tamamlandi', clock_timestamp() - interval '31 days',
               clock_timestamp() - interval '31 days', gen_random_uuid())`,
      [acilistanOnce],
    );
    const modul = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modul.createNestApplication();
    await app.init();
  } catch (error) {
    await gozlemci.end();
    await databases.drop();
    throw error;
  }
}, 60_000);

afterAll(async () => {
  await gozlemci.end();
  await app.close();
  await databases.drop();
});

describe('işlenen olay temizliği (TS-012 Yapı 5)', () => {
  it('a) uygulama açılınca temizlik kendiliğinden koşar: tamamlanma zamanı 31 gün önce olan kayıt silinir', async () => {
    await bekle(
      'açılıştan önceki eski kayıt silinir',
      10_000,
      async () => (await kalanlar('acilis')).length === 0,
    );
  }, 15_000);

  it('b) 31 günlük tamamlanmış kayıt silinir; 29 günlük tamamlanmış kayıt ve tamamlanmamış (sahiplenilmiş) kayıt durur', async () => {
    const tuketici = 'b-sinir';
    const [eski] = await tamamlanmisYaz(tuketici, 31);
    const [yeni] = await tamamlanmisYaz(tuketici, 29);
    // Tamamlanmamış kayıt: 40 gün önce sahiplenilmiş, sahiplenmesi dolmuş.
    const { rows } = await gozlemci.query<{ olay_id: string }>(
      `insert into islenen_olay (tuketici, olay_id, durum, sahiplenme_bitis_zamani,
                                 olusturma_zamani, sahip_id)
       values ($1, gen_random_uuid(), 'isleniyor', clock_timestamp() - interval '40 days',
               clock_timestamp() - interval '40 days', gen_random_uuid())
       returning olay_id`,
      [tuketici],
    );
    const sahiplenilmis = rows[0]?.olay_id;

    await app.get(IslenenOlayTemizligi).temizle();

    const kalan = await kalanlar(tuketici);
    expect(kalan).not.toContain(eski);
    expect(kalan).toContain(yeni);
    expect(kalan).toContain(sahiplenilmis);
  });

  it(`c) parti boyundan (${String(TEMIZLIK_PARTI_BOYU)}) çok eski kayıt varken bir adım en çok parti boyu kadar siler; sonraki adım kalanı siler`, async () => {
    const tuketici = 'c-parti';
    await tamamlanmisYaz(tuketici, 45, TEMIZLIK_PARTI_BOYU + 5);
    const temizlik = app.get(IslenenOlayTemizligi);

    expect(await temizlik.temizle()).toBe(TEMIZLIK_PARTI_BOYU);
    expect(await kalanlar(tuketici)).toHaveLength(5);
    expect(await temizlik.temizle()).toBe(5);
    expect(await kalanlar(tuketici)).toHaveLength(0);
  });
});
