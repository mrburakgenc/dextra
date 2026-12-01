// İlk yönetici (GV-201; KR-019, KU-024): ilk kurulum göçü ilk SuperAdmin'in kullanıcı adını kurulum
// ortamındaki ILK_YONETICI_ADI değişkeninden alır; kurulum komutu bağlantıyı üreteceği kişiyi addan
// değil canlı (Kök, SuperAdmin) üyeliğinden bulur. Koşturma:
//   cd backend && node node_modules/vitest/vitest.mjs run --config ./vitest.config.e2e.ts test/kimlik-ilk-yonetici.e2e-spec.ts
// Göç bölümü göçleri uygulanmış boş geçici veritabanlarında, uygulamanın KimlikModule'üyle kurulmuş
// tohum koşucusunu çalıştırır; değişken her testte verilir ve sonra eski değerine döner. Kurulum
// komutu bölümü ortak kurulum yardımcısıyla (kimlik-yardimci.ts) açılır; adımlar sırayla koşar.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Test, type TestingModule } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import request from 'supertest';
import { KIMLIK_KAYNAKLARI } from '../src/features/kimlik/_shared/application/yetki-verisi.js';
import {
  ILK_YONETICI_ADI_DEGISKENI,
  KIMLIK_KURULUM_GOCU,
} from '../src/features/kimlik/_shared/infrastructure/tohum/kimlik-kurulum.goc.js';
import { KimlikModule } from '../src/features/kimlik/kimlik.module.js';
import { KurulumBaglantisiHandler } from '../src/features/kimlik/parola/application/commands/kurulum-baglantisi/kurulum-baglantisi.handler.js';
import { PRISMA_CLIENT } from '../src/shared/database/domain/istemci-belirtecleri.js';
import { PrismaClient } from '../src/shared/database/generated/client.js';
import { TohumKosucusu } from '../src/shared/tohum/infrastructure/tohum-kosucusu.js';
import { prismaKaynakKatalogu } from '../src/shared/yetki/infrastructure/prisma-kaynak-katalogu.js';
import { YetkiModule } from '../src/shared/yetki/yetki.module.js';
import { derle } from './derleme.js';
import { type KimlikOrtami, kimlikOrtamiKur } from './kimlik-yardimci.js';
import { createTestDatabase, type TestDatabase } from './test-database.js';

const backendDir = fileURLToPath(new URL('..', import.meta.url));

// Değişkeni verilen değere çevirir (undefined: siler) ve testin sonunda eski değerine döndürür.
function degiskenVer(deger: string | undefined): void {
  vi.stubEnv(ILK_YONETICI_ADI_DEGISKENI, deger);
  onTestFinished(() => {
    vi.unstubAllEnvs();
  });
}

describe('ilk kurulum göçü', () => {
  let db: TestDatabase;
  let moduleRef: TestingModule;
  let gozlemci: pg.Client;

  // Göçü tohum defterine KimlikModule'ün kendisi bildirir (kimlik-kurulum.e2e-spec.ts'teki gibi).
  async function kur(): Promise<void> {
    db = await createTestDatabase([], { migrations: true });
    try {
      moduleRef = await Test.createTestingModule({
        imports: [
          KimlikModule,
          YetkiModule.forRoot(prismaKaynakKatalogu(KIMLIK_KAYNAKLARI)),
        ],
      })
        .overrideProvider(PRISMA_CLIENT)
        .useValue(
          new PrismaClient({
            adapter: new PrismaPg({ connectionString: db.url }),
          }),
        )
        .compile();
      gozlemci = new pg.Client({ connectionString: db.url });
      await gozlemci.connect();
    } catch (error) {
      await db.drop();
      throw error;
    }
  }

  async function kapat(): Promise<void> {
    await moduleRef.close();
    await gozlemci.end();
    await db.drop();
  }

  // Prisma'nın kendi defteri hariç satırı olan tabloların adları.
  async function doluTablolar(): Promise<string[]> {
    const { rows } = await gozlemci.query<{ ad: string }>(
      `select table_name as ad from information_schema.tables
        where table_schema = 'public' and table_type = 'BASE TABLE'
          and table_name <> '_prisma_migrations'`,
    );
    const dolu: string[] = [];
    for (const { ad } of rows) {
      const sonuc = await gozlemci.query(`select 1 from "${ad}" limit 1`);
      if (sonuc.rows.length > 0) {
        dolu.push(ad);
      }
    }
    return dolu;
  }

  // Canlı (Kök, SuperAdmin) üyeliği olan kişilerin kullanıcı adları.
  async function superAdminAdlari(): Promise<(string | null)[]> {
    const { rows } = await gozlemci.query<{ kullanici_adi: string | null }>(
      `select k.kullanici_adi from kullanici k
         join uyelik u on u.kullanici_id = k.id and u.silinme_zamani is null
         join grup g on g.id = u.grup_id and g.ust_grup_id is null
         join rol r on r.id = u.rol_id and r.kod = 'superadmin'`,
    );
    return rows.map((satir) => satir.kullanici_adi);
  }

  // Koşucu göçün hatasını adını taşıyan bir hatayla sarar; göçün kendi iletisi nedendedir (tohum
  // komutu ikisini de yazar).
  async function gocunHatasi(): Promise<unknown> {
    try {
      await moduleRef.get(TohumKosucusu).kos();
    } catch (hata) {
      return hata;
    }
    throw new Error('göç durmadı');
  }

  describe('boş veritabanında', () => {
    beforeAll(kur, 60_000);
    afterAll(kapat);

    it('b) değişken yokken göç değişkeni adıyla anan bir iletiyle durur ve hiçbir satır yazılmaz', async () => {
      degiskenVer(undefined);

      expect(await gocunHatasi()).toMatchObject({
        message: `${KIMLIK_KURULUM_GOCU} tohum göçü uygulanamadı`,
        cause: {
          message: expect.stringContaining(
            ILK_YONETICI_ADI_DEGISKENI,
          ) as string,
        },
      });
      expect(await doluTablolar()).toEqual([]);
    });

    it('b) değişken boşken de göç durur ve hiçbir satır yazılmaz', async () => {
      degiskenVer('  ');

      expect(await gocunHatasi()).toMatchObject({
        cause: {
          message: expect.stringContaining(
            ILK_YONETICI_ADI_DEGISKENI,
          ) as string,
        },
      });
      expect(await doluTablolar()).toEqual([]);
    });

    it('kullanıcı adı kuralına uymayan değerde göç durur ve hiçbir satır yazılmaz', async () => {
      degiskenVer('yönetici x');

      expect(await gocunHatasi()).toMatchObject({
        cause: {
          message: expect.stringContaining(
            ILK_YONETICI_ADI_DEGISKENI,
          ) as string,
        },
      });
      expect(await doluTablolar()).toEqual([]);
    });

    it("a) ILK_YONETICI_ADI='yonetici-x' verilince ilk SuperAdmin'in kullanıcı adı yonetici-x'tir", async () => {
      degiskenVer('yonetici-x');

      await moduleRef.get(TohumKosucusu).kos();

      expect(await superAdminAdlari()).toEqual(['yonetici-x']);
    });
  });

  describe('büyük harfli değer', () => {
    beforeAll(kur, 60_000);
    afterAll(kapat);

    it('ad giriş ucunun normalleştirmesinden (küçük harf) geçmiş hâliyle yazılır', async () => {
      degiskenVer('Yonetici.Y');

      await moduleRef.get(TohumKosucusu).kos();

      expect(await superAdminAdlari()).toEqual(['yonetici.y']);
    });
  });
});

describe('kurulum komutu', () => {
  let ortam: KimlikOrtami;
  let ikinci: string;

  function ozeti(kod: string): string {
    return createHash('sha256').update(kod).digest('hex');
  }

  async function baglantiSayisi(): Promise<number> {
    const { rows } = await ortam.db.query<{ sayi: number }>(
      'select count(*)::int as sayi from parola_baglantisi',
    );
    return rows[0]?.sayi ?? -1;
  }

  // Kodun özetini taşıyan bağlantının sahibi.
  async function kodunSahibi(kod: string): Promise<string | undefined> {
    const { rows } = await ortam.db.query<{ kullanici_id: string }>(
      'select kullanici_id from parola_baglantisi where kod_ozeti = $1',
      [ozeti(kod)],
    );
    return rows[0]?.kullanici_id;
  }

  const calistir = (kullaniciAdi?: string): Promise<string> =>
    ortam.app.get(KurulumBaglantisiHandler).calistir({ kullaniciAdi });

  beforeAll(async () => {
    ortam = await kimlikOrtamiKur();
  }, 60_000);

  afterAll(async () => {
    expect(await ortam.kapat()).toEqual({ kalanBaglanti: 0 });
  });

  it('c) SuperAdmin kendi adını giriş bilgisi değiştirme ucuyla değiştirdikten sonra komut yine ona bağlantı üretir', async () => {
    const cevap = await request(ortam.app.getHttpServer())
      .post(`/kimlik/kullanici/${ortam.superadmin.id}/giris-bilgisini-degistir`)
      .set(ortam.basliklar(ortam.superadmin.erisimBelirteci))
      .send({ kullaniciAdi: 'kok-yonetici' });
    expect(cevap.status).toBe(204);

    const kod = await calistir();

    expect(await kodunSahibi(kod)).toBe(ortam.superadmin.id);
  });

  describe('d) iki canlı SuperAdmin varken', () => {
    beforeAll(async () => {
      ikinci = (await ortam.kullaniciAc('ikinci-sa')).id;
      await ortam.kullaniciAc('sade');
      await ortam.db.query(
        `insert into uyelik (id, kullanici_id, grup_id, rol_id)
           select gen_random_uuid(), $1, g.id, r.id from grup g, rol r
            where g.ust_grup_id is null and g.silinme_zamani is null and r.kod = 'superadmin'`,
        [ikinci],
      );
    });

    it('argümansız çağrı bağlantı üretmeden durur ve kullanıcı adını argüman olarak ister', async () => {
      const once = await baglantiSayisi();

      await expect(calistir()).rejects.toThrow('argüman');
      expect(await baglantiSayisi()).toBe(once);
    });

    it('argümanla verilen ad SuperAdmin değilse durur ve bağlantı üretmez', async () => {
      const once = await baglantiSayisi();

      await expect(calistir('sade')).rejects.toThrow('"sade"');
      await expect(calistir('olmayan-kisi')).rejects.toThrow('"olmayan-kisi"');
      expect(await baglantiSayisi()).toBe(once);
    });

    it('argümanla verilen doğru adla (büyük harfle yazılsa da) o kişiye bağlantı üretir', async () => {
      expect(await kodunSahibi(await calistir('Ikinci-SA'))).toBe(ikinci);
      expect(await kodunSahibi(await calistir('kok-yonetici'))).toBe(
        ortam.superadmin.id,
      );
    });

    it('derlenmiş komut argümanı alır: argümansız 1 ile çıkar, adla 0 ile çıkar ve o kişiye bağlantı üretir', async () => {
      const derleme = await derle();
      onTestFinished(() => derleme.sil());
      // Alt süreç, createAppDatabases'in geçici veritabanlarına çevirdiği adresleri miras alır.
      const kos = (...args: string[]) =>
        promisify(execFile)(
          process.execPath,
          [join(derleme.klasor, 'kurulum.js'), ...args],
          { cwd: backendDir },
        );

      await expect(kos()).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringContaining('argüman') as string,
      });
      const { stdout } = await kos('ikinci-sa');
      const kodlar = stdout.match(/[A-Za-z0-9_-]{43}/g) ?? [];
      const sahipler = await Promise.all(kodlar.map(kodunSahibi));
      expect(sahipler).toContain(ikinci);
    }, 120_000);
  });

  it('canlı (Kök, SuperAdmin) üyeliği olan kişi kalmayınca açık bir iletiyle durur ve bağlantı üretmez', async () => {
    await ortam.db.query(
      `update uyelik set silinme_zamani = clock_timestamp()
        where rol_id = (select id from rol where kod = 'superadmin')`,
    );
    const once = await baglantiSayisi();

    await expect(calistir()).rejects.toThrow('SuperAdmin');
    expect(await baglantiSayisi()).toBe(once);
  });
});
