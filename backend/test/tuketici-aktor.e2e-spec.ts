// Tüketicinin aktör bağlamı ve kuralsız kaynak (GV-196; TS-012 Yapı 1 ve 2, AK-4). Koşturma:
//   pnpm -C backend test:e2e test/tuketici-aktor.e2e-spec.ts --reporter=verbose
// Uygulama AppModule ile, göçleri ve kuyruk göçü uygulanmış asıl ve iz geçici veritabanlarıyla açılır;
// tohum koşucusu ilk kurulum göçünü uygular (kimliğin sistem aktörü ondan gelir). Gerçek tüketici ve
// olay türü yoktur: örnek tüketiciler tüketici tabanıyla buradan başlatılır, olaylar kuyruğa kuyruk
// kapısıyla konur ve işleyiciler kimliğin gerçek komutlarını çağırır. Kimliğin aktörünün yeteneği
// (KR-012 Seçim 3: kök grupta kendi rolüyle üyelik) bugün tohumlanmadığı için burada SQL ile yazılır;
// ikinci aktör hiç yeteneği olmayan bir sistem aktörüdür. Yeniden deneme aralığı kısaltılmaz.
import { randomUUIDv7 } from 'node:crypto';
import { setTimeout as uyu } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import { AppModule } from '../src/app.module.js';
import { grupOlusturKomutuSemasi } from '../src/features/kimlik/grup/application/commands/grup-olustur/grup-olustur.command.js';
import { GrupOlusturHandler } from '../src/features/kimlik/grup/application/commands/grup-olustur/grup-olustur.handler.js';
import { GrupListeleHandler } from '../src/features/kimlik/grup/application/queries/grup-listele/grup-listele.handler.js';
import { kullaniciAcKomutuSemasi } from '../src/features/kimlik/kullanici/application/commands/kullanici-ac/kullanici-ac.command.js';
import { KullaniciAcHandler } from '../src/features/kimlik/kullanici/application/commands/kullanici-ac/kullanici-ac.handler.js';
import { OturumController } from '../src/features/kimlik/oturum/presentation/oturum.controller.js';
import { UnitOfWork } from '../src/shared/database/infrastructure/unit-of-work.js';
import {
  IS_KUYRUGU,
  type IsKuyrugu,
} from '../src/shared/messaging/domain/kuyruk/is-kuyrugu.js';
import {
  DENEME_SAYISI,
  ILK_ARALIK_MS,
} from '../src/shared/messaging/infrastructure/kuyruk/bullmq-is-kuyrugu.js';
import { kuyrukGocunuKos } from '../src/shared/messaging/infrastructure/kuyruk/kuyruk-gocu.js';
import {
  type OlayIsleyici,
  type Tuketici,
  tuketiciBaslat,
} from '../src/shared/messaging/infrastructure/tuketici/tuketici-tabani.js';
import {
  type IstekBaglami,
  istekBaglami,
} from '../src/shared/observability/istek-baglami/istek-baglami.js';
import { TohumKosucusu } from '../src/shared/tohum/infrastructure/tohum-kosucusu.js';
import { YetkiBellegi } from '../src/shared/yetki/infrastructure/yetki-bellegi.js';
import { type AppDatabases, createAppDatabases } from './test-database.js';

// Üstel aralık 1 + 2 + … + 64 sn: son deneme yaklaşık 127 sn sonra olur (kuyruk.e2e-spec.ts ile aynı).
const yenidenDenemePenceresiMs =
  ILK_ARALIK_MS * (2 ** (DENEME_SAYISI - 1) - 1);
const pencerePayiMs = 10_000;

// Kimliğin aktörüne yazılan rol, üyelik ve yetenekler; kuralsız aktör.
const AKTOR_ROLU = '7b000000-0000-4000-8000-000000000001';
const AKTOR_UYELIGI = '7b000000-0000-4000-8000-000000000002';
const GRUP_OKU_YETENEGI = '7b000000-0000-4000-8000-000000000003';
const GRUP_OLUSTUR_YETENEGI = '7b000000-0000-4000-8000-000000000004';
const KURALSIZ_AKTOR = '7b000000-0000-4000-8000-000000000005';
const KULLANICI_OLUSTUR_YETENEGI = '7b000000-0000-4000-8000-000000000006';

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

let databases: AppDatabases;
let app: INestApplication;
let gozlemci: pg.Client;
let kuyruk: IsKuyrugu;
let kimlikAktoru: string;
let kokGrup: string;
const tuketiciler: Tuketici[] = [];

function baslat(
  ad: string,
  aktorId: string,
  isleyici: OlayIsleyici,
): Promise<Tuketici> {
  return tuketiciBaslat(
    app.get(UnitOfWork),
    kuyruk,
    app.get(YetkiBellegi),
    { ad, aktorId },
    isleyici,
  ).then((tuketici) => {
    tuketiciler.push(tuketici);
    return tuketici;
  });
}

// Örnek olayı tüketicinin kuyruğuna koyar; kimliğini döner.
async function olayKoy(tuketici: string): Promise<string> {
  const kimlik = randomUUIDv7();
  await kuyruk.koy(tuketici, {
    kimlik,
    ad: 'ornek.oldu',
    veri: { surum: 1, govde: {} },
  });
  return kimlik;
}

async function islenenDurum(
  tuketici: string,
  olayId: string,
): Promise<string | undefined> {
  const { rows } = await gozlemci.query<{ durum: string }>(
    'select durum from islenen_olay where tuketici = $1 and olay_id = $2',
    [tuketici, olayId],
  );
  return rows[0]?.durum;
}

async function tekDeger(sql: string, degerler: unknown[] = []): Promise<string> {
  const { rows } = await gozlemci.query<{ deger: string }>(sql, degerler);
  const deger = rows[0]?.deger;
  if (deger === undefined) {
    throw new Error(`satır yok: ${sql}`);
  }
  return deger;
}

beforeAll(async () => {
  databases = await createAppDatabases({ migrations: true });
  // Kurulum yarıda kalırsa açılmış uygulama kapanır ve geçici veritabanları silinir.
  let acilan: INestApplication | undefined;
  try {
    await kuyrukGocunuKos(databases.asil.url);
    const modul = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    acilan = modul.createNestApplication();
    app = acilan;
    await app.init();
    await app.get(TohumKosucusu).kos();
    kuyruk = app.get<IsKuyrugu>(IS_KUYRUGU);
    gozlemci = new pg.Client({ connectionString: databases.asil.url });
    await gozlemci.connect();

    kimlikAktoru = await tekDeger(
      "select id as deger from kullanici where sistem_aktoru and gorunen_ad = 'kimlik'",
    );
    kokGrup = await tekDeger(
      'select id as deger from grup where ust_grup_id is null',
    );
    // Kimliğin aktörü kök grupta kendi rolüyle üyedir ve grupları okuyup oluşturabilir.
    await gozlemci.query("insert into rol (id, ad) values ($1, 'Kimlik aktörü')", [
      AKTOR_ROLU,
    ]);
    await gozlemci.query(
      'insert into uyelik (id, kullanici_id, grup_id, rol_id) values ($1, $2, $3, $4)',
      [AKTOR_UYELIGI, kimlikAktoru, kokGrup, AKTOR_ROLU],
    );
    for (const [id, kaynak, eylem] of [
      [GRUP_OKU_YETENEGI, 'Grup', 'oku'],
      [GRUP_OLUSTUR_YETENEGI, 'Grup', 'olustur'],
      [KULLANICI_OLUSTUR_YETENEGI, 'Kullanici', 'olustur'],
    ] as const) {
      await gozlemci.query(
        `insert into yetenek (id, grup_id, rol_id, izin_id, butun_kayitlar, butun_birimler,
                              butun_kolonlar, koken)
         select $1, $2, $3, i.id, true, true, true, 'goc' from izin i
          where i.kaynak = $4 and i.eylem = $5`,
        [id, kokGrup, AKTOR_ROLU, kaynak, eylem],
      );
    }
    // Hiç üyeliği ve yeteneği olmayan sistem aktörü.
    await gozlemci.query(
      "insert into kullanici (id, gorunen_ad, sistem_aktoru) values ($1, 'ornek', true)",
      [KURALSIZ_AKTOR],
    );
  } catch (error) {
    await acilan?.close();
    await databases.drop();
    throw error;
  }
}, 60_000);

afterAll(async () => {
  for (const tuketici of tuketiciler) {
    await tuketici.durdur();
  }
  await gozlemci.end();
  await app.close();
  await databases.drop();
});

describe('aktör bağlamı (TS-012 Yapı 1)', () => {
  it('a) örnek tüketici kimliğin aktörünün yeteneğiyle grup oluşturan komutu çalıştırır; değişiklik kaydı notunun yazanı aktördür', async () => {
    const ad = 'a-aktor-yazar';
    const olusan: string[] = [];
    await baslat(ad, kimlikAktoru, async (zarf) => {
      const { id } = await app.get(GrupOlusturHandler).calistir(
        grupOlusturKomutuSemasi.parse({
          ad: `Aktörün grubu ${zarf.id}`,
          ustGrupId: kokGrup,
        }),
      );
      olusan.push(id);
    });
    const olayId = await olayKoy(ad);
    await bekle(
      'olay işlenir',
      10_000,
      async () => (await islenenDurum(ad, olayId)) === 'tamamlandi',
    );

    expect(olusan).toHaveLength(1);
    const { rows: notlar } = await gozlemci.query<{
      kullanici_id: string;
      uyelik_id: string | null;
      yetenek_id: string | null;
      is_adi: string;
      eylem: string;
    }>(
      `select govde->>'kullanici_id' as kullanici_id, govde->>'uyelik_id' as uyelik_id,
              govde->>'yetenek_id' as yetenek_id, govde->>'is_adi' as is_adi,
              govde->>'eylem' as eylem
         from outbox_iz
        where govde->>'kaynak' = 'Grup' and govde->>'kayit_id' = $1`,
      [olusan[0]],
    );
    expect(notlar).toEqual([
      {
        kullanici_id: kimlikAktoru,
        uyelik_id: AKTOR_UYELIGI,
        yetenek_id: GRUP_OLUSTUR_YETENEGI,
        is_adi: 'kimlik:grup-olustur',
        eylem: 'olusturma',
      },
    ]);
  }, 20_000);

  it('b) aktör bağlamında isteyen aktörün kimliğidir ve oturum yoktur; yalnız isteyeni gereken komut aktörün yeteneğiyle koşar ve yazanı aktördür, oturumun kendisini gereken çıkış açık hata verir', async () => {
    const ad = 'b-aktor-baglam';
    const gorulen: IstekBaglami[] = [];
    const acilan: string[] = [];
    const hatalar: unknown[] = [];
    await baslat(ad, kimlikAktoru, async () => {
      gorulen.push(istekBaglami());
      const { id } = await app.get(KullaniciAcHandler).calistir(
        kullaniciAcKomutuSemasi.parse({
          kullaniciAdi: 'aktorun-actigi',
          gorunenAd: 'Aktörün açtığı',
        }),
      );
      acilan.push(id);
      try {
        await app.get(OturumController).cikis();
      } catch (hata) {
        hatalar.push(hata);
      }
    });
    const olayId = await olayKoy(ad);
    await bekle(
      'olay işlenir',
      10_000,
      async () => (await islenenDurum(ad, olayId)) === 'tamamlandi',
    );

    expect(gorulen).toHaveLength(1);
    expect(gorulen[0]?.isteyen).toEqual({
      kullaniciId: kimlikAktoru,
      tur: 'aktor',
    });
    expect(gorulen[0]?.oturum).toBeUndefined();

    // Kapının yazdığı not (yetenekli) ile çekirdek parçaların notları (yeteneksiz) aynı yazanı taşır.
    expect(acilan).toHaveLength(1);
    const { rows: notlar } = await gozlemci.query<{
      kaynak: string;
      kullanici_id: string;
      yetenek_id: string | null;
    }>(
      `select govde->>'kaynak' as kaynak, govde->>'kullanici_id' as kullanici_id,
              govde->>'yetenek_id' as yetenek_id
         from outbox_iz
        where govde->>'is_adi' = 'kimlik:kullanici-ac'
        order by govde->>'kaynak'`,
    );
    expect(notlar.map((n) => n.kullanici_id)).not.toHaveLength(0);
    expect(new Set(notlar.map((n) => n.kullanici_id))).toEqual(
      new Set([kimlikAktoru]),
    );
    expect(notlar).toContainEqual({
      kaynak: 'Kullanici',
      kullanici_id: kimlikAktoru,
      yetenek_id: KULLANICI_OLUSTUR_YETENEGI,
    });
    expect(notlar.some((n) => n.yetenek_id === null)).toBe(true);
    const { rows: baglantilar } = await gozlemci.query<{
      olusturan_id: string;
    }>('select olusturan_id from parola_baglantisi where kullanici_id = $1', [
      acilan[0],
    ]);
    expect(baglantilar).toEqual([{ olusturan_id: kimlikAktoru }]);

    expect(hatalar).toHaveLength(1);
    expect(hatalar[0]).toBeInstanceOf(Error);
    expect((hatalar[0] as Error).message).toBe('İstek bağlamında oturum yok');
  }, 20_000);
});

describe('kuralsız kaynak (TS-012 Yapı 2, AK-4)', () => {
  it(`c) yeteneği tohumlanmamış aktörün tüketicisi grup listesini boş almaz: her denemede yapılandırma hatası, ${String(DENEME_SAYISI)} denemeden sonra iş başarısız, "işlendi" tamamlanmış yazılmaz`, async ({
    annotate,
  }) => {
    const ad = 'c-aktor-kuralsiz';
    const sonuclar: unknown[] = [];
    const hatalar: unknown[] = [];
    await baslat(ad, KURALSIZ_AKTOR, async () => {
      try {
        sonuclar.push(
          await app
            .get(GrupListeleHandler)
            .calistir({ sayfa: 1, boyut: 20 }),
        );
      } catch (hata) {
        hatalar.push(hata);
        throw hata;
      }
    });
    const once = await kuyruk.basarisizSayisi(ad);
    const baslangic = Date.now();
    const olayId = await olayKoy(ad);
    await bekle(
      'başarısız sayısı artar',
      yenidenDenemePenceresiMs + pencerePayiMs,
      async () => (await kuyruk.basarisizSayisi(ad)) === once + 1,
    );
    await annotate(
      `başarısız sayısı artana kadar ${String(Date.now() - baslangic)} ms`,
    );

    expect(sonuclar).toEqual([]);
    expect(hatalar).toHaveLength(DENEME_SAYISI);
    for (const hata of hatalar) {
      expect((hata as Error).name).toBe('AktorunKuraliYokHatasi');
    }
    expect(await islenenDurum(ad, olayId)).toBeUndefined();
  }, yenidenDenemePenceresiMs + 3 * pencerePayiMs);
});
