// Bilinen cihaz kanıtı (GV-202; KR-018 Seçenek B, AK-3 … AK-6, Kapanan uçlar AU-1; KU-023). Uygulama
// AppModule ile, göçleri uygulanmış asıl ve iz geçici veritabanlarıyla açılır (kimlik yardımcısı).
// Her test kendi kişilerini ve kendi adreslerini kullanır; sayaçlar testler arasında karışmaz.
// Hangi sayaca yazıldığı deneme_sayaci satırlarından okunur.
// Koşturma:
//   cd backend && node node_modules/vitest/vitest.mjs run --config ./vitest.config.e2e.ts \
//     test/kimlik-bilinen-cihaz.e2e-spec.ts
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { ParolaOzetleyici } from '../src/features/kimlik/parola/domain/parola-ozetleyici.port.js';
import {
  imzaliAdresBasliklari,
  type KimlikOrtami,
  kimlikOrtamiKur,
} from './kimlik-yardimci.js';

const PAROLA = 'bilinen cihazin dogru parola cümlesi';
const YENI_PAROLA = 'bilinen cihazin yeni uzun parola cümlesi';
const YANLIS = 'bilinen cihazin yanlis parola cümlesi';
const GIRIS = '/kimlik/oturum/giris';
const RET_GOVDESI = {
  kod: 'kimlik_gerekli',
  ileti: 'Giriş yapılamadı',
  ayrinti: null,
};
const GUN_MS = 24 * 60 * 60 * 1000;

interface GirisGovdesi {
  erisimBelirteci: string;
  bilinenCihaz: string;
}

let ortam: KimlikOrtami;

beforeAll(async () => {
  ortam = await kimlikOrtamiKur();
}, 60_000);

afterAll(async () => {
  const { kalanBaglanti } = await ortam.kapat();
  expect(kalanBaglanti).toBe(0);
});

function ozeti(deger: string): string {
  return createHash('sha256').update(deger).digest('hex');
}

// SQL ile parolası PAROLA olan, temel üyelikli bir kişi açar; giriş yapmaz.
async function kisiAc(kullaniciAdi: string): Promise<string> {
  const id = randomUUID();
  const ozet = await ortam.app.get(ParolaOzetleyici).ozetle(PAROLA);
  await ortam.db.query(
    'insert into kullanici (id, kullanici_adi, gorunen_ad) values ($1, $2, $2)',
    [id, kullaniciAdi],
  );
  await ortam.db.query(
    `insert into uyelik (id, kullanici_id, grup_id, rol_id)
       select gen_random_uuid(), $1, g.id, r.id from grup g, rol r
        where g.ust_grup_id is null and g.silinme_zamani is null and r.kod = 'temel'`,
    [id],
  );
  await ortam.db.query(
    'insert into kullanici_sirri (kullanici_id, parola_ozeti) values ($1, $2)',
    [id, ozet],
  );
  return id;
}

function giris(
  kullaniciAdi: string,
  parola: string,
  adres: string,
  bilinenCihaz?: string,
): request.Test {
  return request(ortam.app.getHttpServer())
    .post(GIRIS)
    .set(imzaliAdresBasliklari(adres))
    .send(
      bilinenCihaz === undefined
        ? { kullaniciAdi, parola }
        : { kullaniciAdi, parola, bilinenCihaz },
    );
}

async function dogruGiris(
  kullaniciAdi: string,
  adres: string,
  bilinenCihaz?: string,
): Promise<GirisGovdesi> {
  const cevap = await giris(kullaniciAdi, PAROLA, adres, bilinenCihaz);
  expect(cevap.status).toBe(200);
  return cevap.body as GirisGovdesi;
}

// Verilen sayıda yanlış parolalı girişi art arda yapar; her biri olağan ret cevabını almalıdır.
async function yanlisDene(
  kullaniciAdi: string,
  adres: string,
  sayi: number,
  bilinenCihaz?: string,
): Promise<void> {
  for (let i = 0; i < sayi; i += 1) {
    const cevap = await giris(kullaniciAdi, YANLIS, adres, bilinenCihaz);
    expect({ durum: cevap.status, govde: cevap.body as unknown }).toEqual({
      durum: 401,
      govde: RET_GOVDESI,
    });
  }
}

// Hesabın sayaç satırları, "tür:sayı" olarak; kanıt satırının adresi (kanıtın kimliği) yazılmaz.
async function sayaclar(hesap: string): Promise<string[]> {
  const { rows } = await ortam.db.query<{ satir: string }>(
    `select tur || ':' || sayi as satir from deneme_sayaci where hesap = $1 order by tur, adres`,
    [hesap],
  );
  return rows.map((r) => r.satir);
}

async function kanitSayisi(kullaniciId: string): Promise<number> {
  const { rows } = await ortam.db.query<{ sayi: number }>(
    'select count(*)::int as sayi from bilinen_cihaz where kullanici_id = $1',
    [kullaniciId],
  );
  return rows[0]?.sayi ?? -1;
}

async function ozetVarMi(kanit: string): Promise<boolean> {
  const { rows } = await ortam.db.query(
    'select 1 from bilinen_cihaz where sir_ozeti = $1',
    [ozeti(kanit)],
  );
  return rows.length === 1;
}

describe('a) lab senaryosu', () => {
  it('dört adresten 5er yanlış deneme hesap eşiğini doldurunca kanıtsız doğru giriş 429, sahibin kanıtıyla doğru giriş 200 alır', async () => {
    await kisiAc('bc-a');
    const { bilinenCihaz } = await dogruGiris('bc-a', '198.18.1.1');
    for (const son of [11, 12, 13, 14]) {
      await yanlisDene('bc-a', `198.18.1.${String(son)}`, 5);
    }

    expect((await giris('bc-a', PAROLA, '198.18.1.20')).status).toBe(429);
    expect(
      (await giris('bc-a', PAROLA, '198.18.1.20', bilinenCihaz)).status,
    ).toBe(200);
  });
});

describe('b) kanıtın kendi sayacı', () => {
  it('kanıtla 5 yanlış denemeden sonra aynı kanıt 429 alır; hesap ve çift sayacına yazılmaz; başka kanıt ve kanıtsız istek etkilenmez', async () => {
    await kisiAc('bc-b');
    const birinci = (await dogruGiris('bc-b', '198.18.2.1')).bilinenCihaz;
    const ikinci = (await dogruGiris('bc-b', '198.18.2.2')).bilinenCihaz;

    await yanlisDene('bc-b', '198.18.2.3', 5, birinci);
    // Hesabın satırı önceki başarılı girişlerden kalır ve 0'dır; çiftin satırı açılmaz.
    expect(await sayaclar('bc-b')).toEqual(['hesap:0', 'kanit:5']);
    expect(
      (await giris('bc-b', PAROLA, '198.18.2.3', birinci)).status,
    ).toBe(429);

    expect(
      (await giris('bc-b', PAROLA, '198.18.2.3', ikinci)).status,
    ).toBe(200);
    expect((await giris('bc-b', PAROLA, '198.18.2.3')).status).toBe(200);
  });

  it('kanıt parolanın yerine geçmez: geçerli kanıt ve yanlış parola olağan ret cevabını alır, oturum açılmaz', async () => {
    const id = await kisiAc('bc-b2');
    const { bilinenCihaz } = await dogruGiris('bc-b2', '198.18.2.10');
    const { rows: once } = await ortam.db.query(
      'select id from oturum where kullanici_id = $1',
      [id],
    );

    await yanlisDene('bc-b2', '198.18.2.10', 1, bilinenCihaz);

    const { rows: sonra } = await ortam.db.query(
      'select id from oturum where kullanici_id = $1',
      [id],
    );
    expect(sonra).toHaveLength(once.length);
  });
});

describe('c) geçersiz kanıt kanıtsız sayılır', () => {
  it('başka kişinin kanıtı hesap ve çift sayacına yazılır', async () => {
    await kisiAc('bc-c1');
    await kisiAc('bc-c1-baska');
    const baskasininki = (await dogruGiris('bc-c1-baska', '198.18.3.1'))
      .bilinenCihaz;

    await yanlisDene('bc-c1', '198.18.3.2', 1, baskasininki);

    expect(await sayaclar('bc-c1')).toEqual(['cift:1', 'hesap:1']);
  });

  // Ömür son başarılı kullanımdan sayılır (kullanıcının kararı, 2026-12-02): verilmesinden 90 günden
  // çok geçmiş ama yakın zamanda kullanılmış kanıt geçerlidir; 90 günden uzun süredir kullanılmayan
  // kanıt süresi dolmuş sayılır.
  it('süresi dolmuş kanıt (son kullanımından 90 gün geçmiş) hesap ve çift sayacına yazılır; 200 gün önce verilmiş ama 89 gün önce kullanılmış kanıt kendi sayacına yazılır', async () => {
    const id = await kisiAc('bc-c2');
    const { bilinenCihaz } = await dogruGiris('bc-c2', '198.18.3.3');
    await ortam.db.query(
      'update bilinen_cihaz set verilme_zamani = $2, son_kullanim_zamani = $3 where kullanici_id = $1',
      [
        id,
        new Date(Date.now() - 200 * GUN_MS),
        new Date(Date.now() - 89 * GUN_MS),
      ],
    );
    await yanlisDene('bc-c2', '198.18.3.4', 1, bilinenCihaz);
    expect(await sayaclar('bc-c2')).toEqual(['hesap:0', 'kanit:1']);

    await ortam.db.query(
      'update bilinen_cihaz set son_kullanim_zamani = $2 where kullanici_id = $1',
      [id, new Date(Date.now() - 90 * GUN_MS - 60_000)],
    );
    await yanlisDene('bc-c2', '198.18.3.4', 1, bilinenCihaz);

    expect(await sayaclar('bc-c2')).toEqual(['cift:1', 'hesap:1', 'kanit:1']);
  });

  it('başarısız deneme son kullanımı ilerletmez; kanıtla başarılı giriş ömrü yeniden başlatır, verilme zamanı değişmez', async () => {
    const id = await kisiAc('bc-c5');
    const { bilinenCihaz } = await dogruGiris('bc-c5', '198.18.3.7');
    const verilme = new Date(Date.now() - 200 * GUN_MS);
    const sonKullanim = new Date(Date.now() - 89 * GUN_MS);
    await ortam.db.query(
      'update bilinen_cihaz set verilme_zamani = $2, son_kullanim_zamani = $3 where kullanici_id = $1',
      [id, verilme, sonKullanim],
    );
    const zamanlar = async (): Promise<{ verilme: Date; son: Date }[]> =>
      (
        await ortam.db.query<{ verilme: Date; son: Date }>(
          'select verilme_zamani as verilme, son_kullanim_zamani as son from bilinen_cihaz where kullanici_id = $1',
          [id],
        )
      ).rows;

    await yanlisDene('bc-c5', '198.18.3.7', 1, bilinenCihaz);
    expect(await zamanlar()).toEqual([{ verilme, son: sonKullanim }]);

    const once = Date.now();
    await dogruGiris('bc-c5', '198.18.3.7', bilinenCihaz);
    const satirlar = await zamanlar();
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0]?.verilme).toEqual(verilme);
    expect(satirlar[0]?.son.getTime()).toBeGreaterThanOrEqual(once - 1000);
  });

  it('uydurma kanıt hesap ve çift sayacına yazılır', async () => {
    await kisiAc('bc-c3');

    await yanlisDene(
      'bc-c3',
      '198.18.3.5',
      1,
      randomBytes(32).toString('base64url'),
    );

    expect(await sayaclar('bc-c3')).toEqual(['cift:1', 'hesap:1']);
  });

  it('var olmayan kullanıcı adına verilen gerçek kanıt aynı ret cevabını alır ve hesap sayacına yazılır', async () => {
    await kisiAc('bc-c4');
    const { bilinenCihaz } = await dogruGiris('bc-c4', '198.18.3.6');

    await yanlisDene('bc-c4-olmayan', '198.18.3.6', 1, bilinenCihaz);

    expect(await sayaclar('bc-c4-olmayan')).toEqual(['cift:1', 'hesap:1']);
  });
});

describe('d) kanıtın geçersiz olduğu işler', () => {
  it('parola değiştikten sonra eski kanıt kanıtsız sayılır', async () => {
    await kisiAc('bc-d1');
    const { erisimBelirteci, bilinenCihaz } = await dogruGiris(
      'bc-d1',
      '198.18.4.1',
    );
    const degistir = await request(ortam.app.getHttpServer())
      .post('/kimlik/parola/degistir')
      .set(imzaliAdresBasliklari('198.18.4.1'))
      .set('authorization', `Bearer ${erisimBelirteci}`)
      .send({ eskiParola: PAROLA, yeniParola: YENI_PAROLA });
    expect(degistir.status).toBe(204);

    await yanlisDene('bc-d1', '198.18.4.2', 1, bilinenCihaz);

    expect(await sayaclar('bc-d1')).toEqual(['cift:1', 'hesap:1']);
  });

  it('parola bağlantıyla belirlenince kişinin kanıt satırı kalmaz', async () => {
    const id = await kisiAc('bc-d2');
    await dogruGiris('bc-d2', '198.18.4.3');
    const baglanti = await request(ortam.app.getHttpServer())
      .post(`/kimlik/kullanici/${id}/parola-baglantisi`)
      .set(ortam.basliklar(ortam.superadmin.erisimBelirteci))
      .send({});
    expect(baglanti.status).toBe(201);
    const belirle = await request(ortam.app.getHttpServer())
      .post('/kimlik/parola/belirle')
      .set(imzaliAdresBasliklari('198.18.4.3'))
      .send({
        kod: (baglanti.body as { parolaBaglantisiKodu: string })
          .parolaBaglantisiKodu,
        parola: YENI_PAROLA,
      });
    expect(belirle.status).toBe(204);

    expect(await kanitSayisi(id)).toBe(0);
  });

  it('pasife alma ve unutma sonrası kişinin kanıt satırı kalmaz', async () => {
    const pasif = await kisiAc('bc-d3');
    const unutulan = await kisiAc('bc-d4');
    await dogruGiris('bc-d3', '198.18.4.4');
    await dogruGiris('bc-d4', '198.18.4.5');
    expect(await kanitSayisi(pasif)).toBe(1);
    expect(await kanitSayisi(unutulan)).toBe(1);

    for (const [id, eylem] of [
      [pasif, 'pasife-al'],
      [unutulan, 'unut'],
    ] as const) {
      const cevap = await request(ortam.app.getHttpServer())
        .post(`/kimlik/kullanici/${id}/${eylem}`)
        .set(ortam.basliklar(ortam.superadmin.erisimBelirteci));
      expect(cevap.status).toBe(204);
    }

    expect(await kanitSayisi(pasif)).toBe(0);
    expect(await kanitSayisi(unutulan)).toBe(0);
  });
});

describe('e) kişi başına sınır ve döndürme', () => {
  it('11. başarılı girişte kişinin kanıt sayısı 10da kalır ve en eskisi silinmiştir', async () => {
    const id = await kisiAc('bc-e1');
    const kanitlar: string[] = [];
    for (let i = 0; i < 11; i += 1) {
      kanitlar.push((await dogruGiris('bc-e1', '198.18.5.1')).bilinenCihaz);
    }

    expect(await kanitSayisi(id)).toBe(10);
    expect(await ozetVarMi(kanitlar[0] ?? '')).toBe(false);
    expect(await ozetVarMi(kanitlar[1] ?? '')).toBe(true);
    expect(await ozetVarMi(kanitlar[10] ?? '')).toBe(true);
  });

  it('11. cihazda en uzun süredir kullanılmayan kanıt silinir; en önce verilmiş ama yakın zamanda kullanılmış kanıt kalır', async () => {
    const id = await kisiAc('bc-e3');
    const kanitlar: string[] = [];
    for (let i = 0; i < 10; i += 1) {
      kanitlar.push((await dogruGiris('bc-e3', '198.18.5.4')).bilinenCihaz);
    }
    // kanitlar[0] en önce verilmiş ve en yakın zamanda kullanılmış; kanitlar[9] en son verilmiş ve
    // en uzun süredir kullanılmayan kanıttır.
    for (const [i, kanit] of kanitlar.entries()) {
      await ortam.db.query(
        'update bilinen_cihaz set verilme_zamani = $2, son_kullanim_zamani = $3 where sir_ozeti = $1',
        [
          ozeti(kanit),
          new Date(Date.now() - (10 - i) * GUN_MS),
          new Date(Date.now() - (i + 1) * 60 * 60 * 1000),
        ],
      );
    }

    await dogruGiris('bc-e3', '198.18.5.4');

    expect(await kanitSayisi(id)).toBe(10);
    expect(await ozetVarMi(kanitlar[9] ?? '')).toBe(false);
    expect(await ozetVarMi(kanitlar[0] ?? '')).toBe(true);
    expect(await ozetVarMi(kanitlar[8] ?? '')).toBe(true);
  });

  it('kanıtla başarılı girişte sunulan kanıt yenisiyle değişir; eskisi geçersizdir', async () => {
    const id = await kisiAc('bc-e2');
    const eski = (await dogruGiris('bc-e2', '198.18.5.2')).bilinenCihaz;

    const yeni = (await dogruGiris('bc-e2', '198.18.5.2', eski)).bilinenCihaz;

    expect(yeni).not.toBe(eski);
    expect(await kanitSayisi(id)).toBe(1);
    expect(await ozetVarMi(eski)).toBe(false);
    expect(await ozetVarMi(yeni)).toBe(true);
    await yanlisDene('bc-e2', '198.18.5.3', 1, eski);
    expect(await sayaclar('bc-e2')).toEqual(['cift:1', 'hesap:1']);
  });
});

describe('f) tabloda yalnız özet durur', () => {
  it('kanıtın özeti bilinen_cihaz tablosundadır; ham hâli hiçbir tabloda yoktur', async () => {
    await kisiAc('bc-f');
    const { bilinenCihaz } = await dogruGiris('bc-f', '198.18.6.1');
    // Kanıtlı bir deneme de sayaca yazılsın: sayacın satırı ham kanıtı taşımamalıdır.
    await yanlisDene('bc-f', '198.18.6.1', 1, bilinenCihaz);

    expect(Buffer.from(bilinenCihaz, 'base64url')).toHaveLength(32);
    expect(await ozetVarMi(bilinenCihaz)).toBe(true);
    const { rows: tablolar } = await ortam.db.query<{ table_name: string }>(
      `select table_name from information_schema.tables
        where table_schema = 'public' and table_type = 'BASE TABLE'`,
    );
    const gecenler: string[] = [];
    for (const { table_name } of tablolar) {
      const { rows } = await ortam.db.query(
        `select 1 from "${table_name}" t where position($1 in t::text) > 0 limit 1`,
        [bilinenCihaz],
      );
      if (rows.length > 0) {
        gecenler.push(table_name);
      }
    }
    expect(gecenler).toEqual([]);
  });
});
