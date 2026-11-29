// İz kayıtlarının saklama süresi (GV-193; TS-011 "Yapı" B 4; AK-4). Koşturma:
//   cd backend && node node_modules/vitest/vitest.mjs run --config ./vitest.config.e2e.ts test/iz-saklama.e2e-spec.ts
// Kayıtlar iz veritabanına doğrudan SQL ile, oluşma zamanı geriye çekilerek eklenir. Temizlik adımı
// aktarıcının kendisinden çağrılır; ortam değişkeninin okunması uygulama modülüyle sınanır.
import { Test, type TestingModule } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { AppModule } from '../src/app.module.js';
import { PrismaClient } from '../src/shared/database/generated/client.js';
import { PrismaClient as IzPrismaClient } from '../src/shared/database/iz/generated/client.js';
import { RepoKayitlari } from '../src/shared/database/infrastructure/registrar.js';
import { UnitOfWork } from '../src/shared/database/infrastructure/unit-of-work.js';
import {
  IzAktarici,
  izSaklamaGunu,
  TEMIZLIK_ARALIGI_MS,
  TEMIZLIK_PARTI_BOYU,
} from '../src/shared/observability/iz/iz-aktarici.js';
import { outboxIzRepoKaydet } from '../src/shared/observability/iz/outbox-iz.prisma-repository.js';
import { createTestDatabase, type TestDatabase } from './test-database.js';

let asil: TestDatabase;
let iz: TestDatabase;
let izSql: pg.Client;
let prisma: PrismaClient;
let izPrisma: IzPrismaClient;
let uow: UnitOfWork;

// Oluşma zamanı `gunOnce` gün önce olan değişiklik, erişim (birer yetenek ve üyelik satırıyla) ve ret
// kayıtlarından `adet` kadar ekler.
async function kayitEkle(gunOnce: number, adet = 1): Promise<void> {
  const zaman = `clock_timestamp() - make_interval(days => ${String(gunOnce)})`;
  await izSql.query(
    `insert into degisiklik_kaydi (id, kullanici_id, is_adi, kaynak, kayit_id, eylem, degisen, olusma_zamani)
     select gen_random_uuid(), gen_random_uuid(), 'ornek.guncelle', 'ornek', gen_random_uuid(),
            'guncelleme', '{}', ${zaman}
       from generate_series(1, $1)`,
    [adet],
  );
  await izSql.query(
    `with eklenen as (
       insert into erisim_kaydi (id, kullanici_id, is_adi, erisilen_yer, kayit_sayisi, olusma_zamani)
       select gen_random_uuid(), gen_random_uuid(), 'Ornek.oku', '/ornek', 1, ${zaman}
         from generate_series(1, $1)
       returning id),
     yetenek as (
       insert into erisim_kaydi_yetenek (erisim_kaydi_id, yetenek_id)
       select id, gen_random_uuid() from eklenen)
     insert into erisim_kaydi_uyelik (erisim_kaydi_id, uyelik_id)
     select id, gen_random_uuid() from eklenen`,
    [adet],
  );
  await izSql.query(
    `insert into ret_kaydi (id, istek_id, kullanici_id, eylem, kaynak, karar_veren_yasak_id, olusma_zamani)
     select gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'guncelle', 'Ornek',
            gen_random_uuid(), ${zaman}
       from generate_series(1, $1)`,
    [adet],
  );
}

// Tablo başına satır sayısı; erişim kaydının bağlı satırları dahil.
async function sayilar(): Promise<Record<string, number>> {
  const sonuc = await izSql.query<Record<string, number>>(
    `select (select count(*) from degisiklik_kaydi)::int as degisiklik,
            (select count(*) from erisim_kaydi)::int as erisim,
            (select count(*) from erisim_kaydi_yetenek)::int as erisim_yetenek,
            (select count(*) from erisim_kaydi_uyelik)::int as erisim_uyelik,
            (select count(*) from ret_kaydi)::int as ret`,
  );
  return sonuc.rows[0] ?? {};
}

// Değişiklik ve erişim tablolarında (bağlı satırlar dahil) `n`, ret tablosunda `ret` satır. Ret
// kayıtları saklama temizliğinin kapsamı dışındadır (TS-008 kapanan açık uç 31).
function hepsi(n: number, ret = n): Record<string, number> {
  return {
    degisiklik: n,
    erisim: n,
    erisim_yetenek: n,
    erisim_uyelik: n,
    ret,
  };
}

// Değişiklik, erişim ve ret tablolarında kalan kayıtların en eskisinin yaşı (gün, aşağı
// yuvarlanmış); kayıt yoksa null.
async function enEskiYasGun(): Promise<(number | null)[]> {
  const yas = (tablo: string) =>
    `select floor(extract(epoch from clock_timestamp() - min(olusma_zamani)) / 86400)::int as yas
       from ${tablo}`;
  const sonuc = await izSql.query<{ yas: number | null }>(
    ['degisiklik_kaydi', 'erisim_kaydi', 'ret_kaydi']
      .map((tablo) => `(${yas(tablo)})`)
      .join(' union all '),
  );
  return sonuc.rows.map((satir) => satir.yas);
}

async function bekle(
  kosul: () => Promise<boolean>,
  enCokMs: number,
): Promise<boolean> {
  const son = performance.now() + enCokMs;
  while (performance.now() < son) {
    if (await kosul()) return true;
    await new Promise((coz) => setTimeout(coz, 20));
  }
  return kosul();
}

beforeAll(async () => {
  asil = await createTestDatabase([], { migrations: true });
  iz = await createTestDatabase([], { izMigrations: true });
  izSql = new pg.Client({ connectionString: iz.url });
  await izSql.connect();
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: asil.url }),
  });
  izPrisma = new IzPrismaClient({
    adapter: new PrismaPg({ connectionString: iz.url }),
  });
  const kayitlar = new RepoKayitlari();
  outboxIzRepoKaydet(kayitlar);
  uow = new UnitOfWork(prisma, kayitlar);
});

afterAll(async () => {
  // Açılış yarıda kaldıysa yalnız açılanlar kapatılır.
  await (izSql as pg.Client | undefined)?.end();
  await (prisma as PrismaClient | undefined)?.$disconnect();
  await (izPrisma as IzPrismaClient | undefined)?.$disconnect();
  await (asil as TestDatabase | undefined)?.drop();
  await (iz as TestDatabase | undefined)?.drop();
});

beforeEach(async () => {
  await izSql.query(
    'truncate degisiklik_kaydi, erisim_kaydi, erisim_kaydi_yetenek, erisim_kaydi_uyelik, ret_kaydi',
  );
});

describe('saklama süresi verilince', () => {
  it('IZ_SAKLAMA_GUN=30 iken 31 günlük değişiklik ve erişim (bağlı satırlarıyla) kayıtları silinir; 29 günlükler ve 31 günlük ret kayıtları durur', async () => {
    await kayitEkle(31, 2);
    await kayitEkle(29, 3);
    const aktarici = new IzAktarici(uow, izPrisma, 30);

    expect(await aktarici.saklamaTemizligi()).toBe(4);

    expect(await sayilar()).toEqual(hepsi(3, 5));
    expect(await enEskiYasGun()).toEqual([29, 29, 31]);
    expect(await aktarici.saklamaTemizligi()).toBe(0);
    expect(await sayilar()).toEqual(hepsi(3, 5));
  });

  it('ret kayıtları ne kadar eski olursa olsun silinmez', async () => {
    await kayitEkle(400, 2);
    const aktarici = new IzAktarici(uow, izPrisma, 1);

    expect(await aktarici.saklamaTemizligi()).toBe(4);

    expect(await sayilar()).toEqual(hepsi(0, 2));
  });

  it('değişiklik ve erişim kayıtlarının oluşma zamanı kolonunu ilk kolon olarak taşıyan birer dizin vardır (katalogdan)', async () => {
    const { rows } = await izSql.query<{ tablo: string; dizin: string }>(
      `select t.relname as tablo, d.relname as dizin
         from pg_index i
         join pg_class d on d.oid = i.indexrelid
         join pg_class t on t.oid = i.indrelid
         join pg_attribute a on a.attrelid = t.oid and a.attnum = i.indkey[0]
        where t.relname in ('degisiklik_kaydi', 'erisim_kaydi') and a.attname = 'olusma_zamani'
        order by 1`,
    );
    expect(rows).toEqual([
      {
        tablo: 'degisiklik_kaydi',
        dizin: 'degisiklik_kaydi_olusma_zamani_dizin',
      },
      { tablo: 'erisim_kaydi', dizin: 'erisim_kaydi_olusma_zamani_dizin' },
    ]);
  });

  it('parti boyundan çok eski kayıt varken bir adım en çok parti boyu kadar siler; döngü beklemeden yeniden koşar ve hepsini siler', async () => {
    // Silinen iki türün toplamı parti boyunun iki katından fazladır.
    const turBasina = TEMIZLIK_PARTI_BOYU + 1;
    await kayitEkle(31, turBasina);
    await kayitEkle(29, 1);
    const aktarici = new IzAktarici(uow, izPrisma, 30);

    expect(await aktarici.saklamaTemizligi()).toBe(TEMIZLIK_PARTI_BOYU);
    const kalan = await sayilar();
    expect((kalan['degisiklik'] ?? 0) + (kalan['erisim'] ?? 0)).toBe(
      2 * (turBasina + 1) - TEMIZLIK_PARTI_BOYU,
    );
    expect(kalan['ret']).toBe(turBasina + 1);

    // Dolu partiler arasında beklenseydi kalanlar temizlik aralığı (bir saat) dolmadan silinmezdi.
    expect(TEMIZLIK_ARALIGI_MS).toBeGreaterThan(10_000);
    aktarici.baslat();
    try {
      expect(
        await bekle(
          async () =>
            JSON.stringify(await sayilar()) ===
            JSON.stringify(hepsi(1, turBasina + 1)),
          10_000,
        ),
      ).toBe(true);
    } finally {
      await aktarici.durdur();
    }
    expect(await enEskiYasGun()).toEqual([29, 29, 31]);
  });
});

describe('saklama süresi verilmeyince', () => {
  it('temizlik adımı hiçbir kaydı silmez', async () => {
    await kayitEkle(400, 2);
    await kayitEkle(31, 2);
    const aktarici = new IzAktarici(uow, izPrisma);

    expect(await aktarici.saklamaTemizligi()).toBe(0);

    expect(await sayilar()).toEqual(hepsi(4));
  });
});

describe('ortam değişkeni', () => {
  // Uygulama modülünü verilen ortamla kurar; ortam kurulumdan sonra geri yüklenir.
  async function kur(deger: string | undefined): Promise<TestingModule> {
    const adlar = ['IZ_SAKLAMA_GUN', 'DATABASE_URL', 'IZ_DATABASE_URL'];
    const saklanan = adlar.map((ad) => [ad, process.env[ad]] as const);
    if (deger === undefined) {
      Reflect.deleteProperty(process.env, 'IZ_SAKLAMA_GUN');
    } else {
      process.env['IZ_SAKLAMA_GUN'] = deger;
    }
    process.env['DATABASE_URL'] = asil.url;
    process.env['IZ_DATABASE_URL'] = iz.url;
    try {
      return await Test.createTestingModule({ imports: [AppModule] }).compile();
    } finally {
      for (const [ad, eski] of saklanan) {
        if (eski === undefined) {
          Reflect.deleteProperty(process.env, ad);
        } else {
          process.env[ad] = eski;
        }
      }
    }
  }

  it.each(['0', '-1', '1.5', 'abc', '', '36501'])(
    'IZ_SAKLAMA_GUN=%j ile uygulama açılmaz ve hata değişkenin adını söyler',
    async (deger) => {
      const hata: unknown = await kur(deger).then(
        async (modul) => {
          await modul.close();
          return undefined;
        },
        (e: unknown) => e,
      );
      expect(hata).toBeInstanceOf(Error);
      expect((hata as Error).message).toContain('IZ_SAKLAMA_GUN');
    },
  );

  it('üst sınır 36500 gündür; sınırdaki değer kabul edilir', () => {
    expect(izSaklamaGunu({ IZ_SAKLAMA_GUN: '36500' })).toBe(36500);
  });

  it('IZ_SAKLAMA_GUN=30 ile kurulan uygulamanın aktarıcısı süreyi uygular; değişken yokken uygulamaz', async () => {
    await kayitEkle(31);
    await kayitEkle(29);

    const degiskensiz = await kur(undefined);
    try {
      expect(await degiskensiz.get(IzAktarici).saklamaTemizligi()).toBe(0);
    } finally {
      await degiskensiz.close();
    }
    expect(await sayilar()).toEqual(hepsi(2));

    const otuzGun = await kur('30');
    try {
      expect(await otuzGun.get(IzAktarici).saklamaTemizligi()).toBe(2);
    } finally {
      await otuzGun.close();
    }
    expect(await sayilar()).toEqual(hepsi(1, 2));
  });
});
