// Yönetim işlerinde hedef kaydın okuma süzgeci (GV-194; TS-011 "Yapı" 8): grup silme, taşıma ve
// oluşturma, üyelik verme ve kaldırma, yetenek oluşturma ve rol adını değiştirme, isteyenin göremediği
// hedefe (grup, üst grup, kullanıcı, rol, üyelik) var olmayan kayda verdiği cevabın aynısını verir
// (durum, kod, ileti, ayrıntı) ve hiçbir şeyi değiştirmez;
// görebildiği kayıtta davranış eskisi gibidir. Koşturma:
//   pnpm -C backend test:e2e test/kimlik-suzgecli-hedef.e2e-spec.ts --reporter=verbose
// Uygulama ortak kurulum yardımcısıyla (kimlik-yardimci.ts) açılır. Kısıtlı yönetici SuperAdmin
// değildir: A grubunda bir rolün üyesidir; grupları yalnız A ve altında, rolleri ve kişileri yalnız
// sayılan kimliklerde görür. Yazma yetenekleri bütün kayıtlıdır, böylece cevabı yalnız okuma süzgeci
// ayırır. Satırlar SQL ile yazılır; her hazırlıktan sonra genel sayaç artırılır (derlenmiş yetki
// yenilenir).
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { type KimlikOrtami, kimlikOrtamiKur } from './kimlik-yardimci.js';
import { localInfrastructure } from './local-infrastructure.js';

// Ağaç: kökün altında A ve B; A'nın altında A1, B'nin altında B1.
const G_A = 'a1000000-0000-4000-8000-00000000000a';
const G_A1 = 'a1000000-0000-4000-8000-0000000000a1';
const G_B = 'a1000000-0000-4000-8000-00000000000b';
const G_B1 = 'a1000000-0000-4000-8000-0000000000b1';
const ROL_YONETICI = 'a2000000-0000-4000-8000-000000000001';
const ROL_GORULEN = 'a2000000-0000-4000-8000-000000000002';
const ROL_GIZLI = 'a2000000-0000-4000-8000-000000000003';
const KISI_GORULEN = 'a3000000-0000-4000-8000-000000000001';
const KISI_GIZLI = 'a3000000-0000-4000-8000-000000000002';
const KISI_GIZLI_PASIF = 'a3000000-0000-4000-8000-000000000003';
const YOK = 'a4000000-0000-4000-8000-0000000000ff';
const UYELIK_GORULEN = 'a5000000-0000-4000-8000-000000000001';
const UYELIK_GIZLI = 'a5000000-0000-4000-8000-000000000002';

interface Cevap {
  readonly status: number;
  readonly body: unknown;
}

let ortam: KimlikOrtami;
let kok: string;
let superadminRol: string;
let kullaniciOku: string;
let grupOlusturIzni: string;
let yonetici: { id: string; erisimBelirteci: string };

function istek(
  yontem: 'post' | 'patch' | 'delete',
  yol: string,
  govde?: object,
): request.Test {
  const istemci = request(ortam.app.getHttpServer());
  const hazir = istemci[yontem](yol).set(
    ortam.basliklar(yonetici.erisimBelirteci),
  );
  return govde === undefined ? hazir : hazir.send(govde);
}

const sil = (id: string): request.Test => istek('delete', `/kimlik/grup/${id}`);
const tasi = (id: string, ustGrupId: string): request.Test =>
  istek('post', `/kimlik/grup/${id}/tasi`, { ustGrupId });
const olustur = (ustGrupId: string): request.Test =>
  istek('post', '/kimlik/grup', { ad: 'Yeni', ustGrupId });
const ver = (kullaniciId: string, grupId: string, rolId: string): request.Test =>
  istek('post', '/kimlik/uyelik', { kullaniciId, grupId, rolId });
const yetenekOlustur = (
  grupId: string,
  rolId: string,
  izinId: string,
): request.Test =>
  istek('post', '/kimlik/yetenek', {
    grupId,
    rolId,
    izinId,
    sart: null,
    butunKayitlar: true,
    butunBirimler: false,
    kolonlar: null,
    butunKolonlar: true,
  });
const rolAdiniDegistir = (id: string): request.Test =>
  istek('patch', `/kimlik/rol/${id}`, { ad: 'Yeni ad' });
const uyelikKaldir = (id: string): request.Test =>
  istek('delete', `/kimlik/uyelik/${id}`);

async function genelSayaciArtir(): Promise<void> {
  await ortam.db.query('update yetki_surumu set sayac = sayac + 1');
}

// Verilen üst grubun altına grup yazar; derlenmiş yetki yeni grubu görsün diye genel sayaç artar.
async function grupYaz(ustGrupId: string): Promise<string> {
  const id = randomUUID();
  await ortam.db.query(
    "insert into grup (id, ust_grup_id, ad) values ($1, $2, 'Grup')",
    [id, ustGrupId],
  );
  await genelSayaciArtir();
  return id;
}

// Reddedilen işin dokunmaması gereken her şey.
async function durum(): Promise<unknown> {
  const { rows } = await ortam.db.query(
    `select (select sayac from yetki_surumu) as sayac,
            (select count(*)::int from outbox_iz) as notlar,
            (select json_agg(g order by g.id) from grup g) as gruplar,
            (select json_agg(u order by u.id) from uyelik u) as uyelikler,
            (select json_agg(r order by r.id) from rol r) as roller,
            (select count(*)::int from yetenek) as yetenekler`,
  );
  return rows[0];
}

async function cevap(istekYap: () => request.Test): Promise<Cevap> {
  const yanit = await istekYap();
  return { status: yanit.status, body: yanit.body as unknown };
}

// Görülemeyen kaydı hedefleyen istek, var olmayan kaydı hedefleyenle birebir aynı cevabı alır ve
// ikisi de hiçbir şeyi değiştirmez.
async function yokGibi(
  gorulemeyen: () => request.Test,
  varOlmayan: () => request.Test,
): Promise<void> {
  const once = await durum();
  const yok = await cevap(varOlmayan);
  const gizli = await cevap(gorulemeyen);
  expect(gizli).toEqual(yok);
  expect(await durum()).toEqual(once);
}

// (A, yönetici rolü) kümesine yetenek yazar; şart verilmezse bütün kayıtlar.
async function yetenekYaz(
  kaynak: string,
  eylem: string,
  sart?: unknown,
): Promise<void> {
  await ortam.db.query(
    `insert into yetenek (id, grup_id, rol_id, izin_id, sart, butun_kayitlar, butun_kolonlar, koken)
     select gen_random_uuid(), $1, $2, i.id, $3::jsonb, $3::jsonb is null, true, 'yonetici'
       from izin i where i.kaynak = $4 and i.eylem = $5`,
    [
      G_A,
      ROL_YONETICI,
      sart === undefined ? null : JSON.stringify(sart),
      kaynak,
      eylem,
    ],
  );
}

async function kalanVeritabanlari(adlar: readonly string[]): Promise<string[]> {
  const sunucu = new pg.Client({
    connectionString: localInfrastructure.databaseUrl,
  });
  await sunucu.connect();
  try {
    const { rows } = await sunucu.query<{ datname: string }>(
      'select datname from pg_database where datname = any($1)',
      [adlar],
    );
    return rows.map((satir) => satir.datname);
  } finally {
    await sunucu.end();
  }
}

beforeAll(async () => {
  ortam = await kimlikOrtamiKur();
  const { rows } = await ortam.db.query<{ kok: string; sa: string }>(
    `select (select id from grup where ust_grup_id is null and silinme_zamani is null) as kok,
            (select id from rol where kod = 'superadmin') as sa`,
  );
  kok = rows[0]?.kok ?? '';
  superadminRol = rows[0]?.sa ?? '';
  const izinler = await ortam.db.query<{ ko: string; go: string }>(
    `select (select id from izin where kaynak = 'Kullanici' and eylem = 'oku') as ko,
            (select id from izin where kaynak = 'Grup' and eylem = 'olustur') as go`,
  );
  kullaniciOku = izinler.rows[0]?.ko ?? '';
  grupOlusturIzni = izinler.rows[0]?.go ?? '';
  for (const [id, ust, ad] of [
    [G_A, kok, 'A'],
    [G_B, kok, 'B'],
    [G_A1, G_A, 'A1'],
    [G_B1, G_B, 'B1'],
  ] as const) {
    await ortam.db.query(
      'insert into grup (id, ust_grup_id, ad) values ($1, $2, $3)',
      [id, ust, ad],
    );
  }
  await ortam.db.query(
    `insert into rol (id, ad) values ($1, 'Yönetici'), ($2, 'Görülen'), ($3, 'Gizli')`,
    [ROL_YONETICI, ROL_GORULEN, ROL_GIZLI],
  );
  await ortam.db.query(
    `insert into kullanici (id, kullanici_adi, gorunen_ad, pasif_zamani)
     values ($1, 'gorulen-kisi', 'Görülen', null),
            ($2, 'gizli-kisi', 'Gizli', null),
            ($3, 'gizli-pasif', 'Gizli pasif', now())`,
    [KISI_GORULEN, KISI_GIZLI, KISI_GIZLI_PASIF],
  );
  yonetici = await ortam.kullaniciAc('suzgecli-yonetici');
  await ortam.db.query(
    `insert into uyelik (id, kullanici_id, grup_id, rol_id)
     values (gen_random_uuid(), $1, $2, $3)`,
    [yonetici.id, G_A, ROL_YONETICI],
  );
  await yetenekYaz('Grup', 'oku', [
    { alan: 'id', islec: 'listede', deger: { yerTutucu: 'yetenek_grubu_ve_alti' } },
  ]);
  await yetenekYaz('Rol', 'oku', [
    { alan: 'id', islec: 'listede', deger: [ROL_YONETICI, ROL_GORULEN] },
  ]);
  await yetenekYaz('Kullanici', 'oku', [
    { alan: 'id', islec: 'listede', deger: [yonetici.id, KISI_GORULEN] },
  ]);
  for (const eylem of ['olustur', 'sil', 'tasi']) {
    await yetenekYaz('Grup', eylem);
  }
  await yetenekYaz('Uyelik', 'olustur');
  // Yetenek oluşturma, rol adını değiştirme ve üyelik kaldırma için: izinler ve yazma yetenekleri
  // bütün kayıtlı; üyeliklerden yalnız görülen üyelik okunur.
  await ortam.db.query(
    `insert into uyelik (id, kullanici_id, grup_id, rol_id)
     values ($1, $2, $3, $4), ($5, $6, $7, $8)`,
    [
      UYELIK_GORULEN,
      KISI_GORULEN,
      G_A,
      ROL_GORULEN,
      UYELIK_GIZLI,
      KISI_GIZLI,
      G_B,
      ROL_GIZLI,
    ],
  );
  await yetenekYaz('Izin', 'oku');
  await yetenekYaz('Yetenek', 'olustur');
  await yetenekYaz('Rol', 'guncelle');
  await yetenekYaz('Uyelik', 'sil');
  await yetenekYaz('Uyelik', 'oku', [
    { alan: 'id', islec: 'listede', deger: [UYELIK_GORULEN] },
  ]);
  await genelSayaciArtir();
}, 60_000);

afterAll(async () => {
  const adlar = ortam.veritabanlari;
  expect(await ortam.kapat()).toEqual({ kalanBaglanti: 0 });
  expect(await kalanVeritabanlari(adlar)).toEqual([]);
});

describe('grup sil', () => {
  it('görülemeyen kök, dolu ve boş grup var olmayan grupla aynı cevabı alır', async () => {
    for (const gizli of [kok, G_B, G_B1]) {
      await yokGibi(
        () => sil(gizli),
        () => sil(YOK),
      );
    }
  });

  it('görülen grupta davranış eskisi gibidir: boş grup silinir, dolu grup 409', async () => {
    const bos = await grupYaz(G_A1);
    expect((await sil(bos)).status).toBe(204);
    expect(await cevap(() => sil(G_A))).toEqual({
      status: 409,
      body: { kod: 'cakisma', ileti: 'Dolu grup silinemez', ayrinti: null },
    });
  });
});

describe('grup taşı', () => {
  it('görülemeyen kök ve olağan grubu taşımak var olmayan grubu taşımakla aynı cevabı alır', async () => {
    for (const gizli of [kok, G_B1]) {
      await yokGibi(
        () => tasi(gizli, G_A1),
        () => tasi(YOK, G_A1),
      );
    }
  });

  it('görülemeyen hedefin altına taşımak var olmayan hedefin altına taşımakla aynı cevabı alır', async () => {
    const tasinan = await grupYaz(G_A);
    for (const gizli of [kok, G_B]) {
      await yokGibi(
        () => tasi(tasinan, gizli),
        () => tasi(tasinan, YOK),
      );
    }
  });

  it('görülen gruplarda davranış eskisi gibidir: taşınır; döngü 409', async () => {
    const tasinan = await grupYaz(G_A);
    expect((await tasi(tasinan, G_A1)).status).toBe(204);
    const { rows } = await ortam.db.query<{ ust_grup_id: string }>(
      'select ust_grup_id from grup where id = $1',
      [tasinan],
    );
    expect(rows[0]?.ust_grup_id).toBe(G_A1);
    expect(await cevap(() => tasi(G_A, G_A1))).toEqual({
      status: 409,
      body: {
        kod: 'cakisma',
        ileti: 'Grup kendisinin ya da altındakilerden birinin altına taşınamaz',
        ayrinti: null,
      },
    });
  });
});

describe('grup oluştur', () => {
  it('görülemeyen üst grubun altına açmak var olmayan üst grubun altına açmakla aynı cevabı alır', async () => {
    for (const gizli of [kok, G_B]) {
      await yokGibi(
        () => olustur(gizli),
        () => olustur(YOK),
      );
    }
  });

  it('görülen üst grubun altına grup açılır', async () => {
    const acilan = await olustur(G_A1);
    expect(acilan.status).toBe(201);
  });
});

describe('üyelik ver', () => {
  it('görülemeyen grup ya da rol var olmayanla aynı cevabı alır; (Kök, SuperAdmin) kümesi de', async () => {
    await yokGibi(
      () => ver(KISI_GORULEN, G_B, ROL_GORULEN),
      () => ver(KISI_GORULEN, YOK, ROL_GORULEN),
    );
    await yokGibi(
      () => ver(KISI_GORULEN, G_A, ROL_GIZLI),
      () => ver(KISI_GORULEN, G_A, YOK),
    );
    await yokGibi(
      () => ver(KISI_GORULEN, kok, superadminRol),
      () => ver(KISI_GORULEN, YOK, YOK),
    );
  });

  it('görülemeyen kişi, pasif olsa da, var olmayan kişiyle aynı cevabı alır', async () => {
    for (const gizli of [KISI_GIZLI, KISI_GIZLI_PASIF]) {
      await yokGibi(
        () => ver(gizli, G_A, ROL_GORULEN),
        () => ver(YOK, G_A, ROL_GORULEN),
      );
    }
  });

  it('görülen kişi, grup ve rolde üyelik verilir', async () => {
    const verilen = await ver(KISI_GORULEN, G_A1, ROL_GORULEN);
    expect(verilen.status).toBe(201);
  });
});

describe('yetenek oluştur', () => {
  it('görülemeyen grup ya da rol var olmayanla aynı cevabı alır; (Kök, SuperAdmin) kümesi de', async () => {
    await yokGibi(
      () => yetenekOlustur(G_B, ROL_GORULEN, kullaniciOku),
      () => yetenekOlustur(YOK, ROL_GORULEN, kullaniciOku),
    );
    await yokGibi(
      () => yetenekOlustur(G_A, ROL_GIZLI, kullaniciOku),
      () => yetenekOlustur(G_A, YOK, kullaniciOku),
    );
    // Korunan kaynağın izni: küme görülseydi yazılırdı, var olmasaydı grup ya da rol yok.
    await yokGibi(
      () => yetenekOlustur(kok, superadminRol, grupOlusturIzni),
      () => yetenekOlustur(YOK, YOK, grupOlusturIzni),
    );
  });

  it('görülen grup ve rolde yetenek yazılır', async () => {
    const yazilan = await yetenekOlustur(G_A1, ROL_GORULEN, kullaniciOku);
    expect(yazilan.status).toBe(201);
  });
});

describe('rol adını değiştir', () => {
  it('görülemeyen rol var olmayan rolle aynı cevabı alır', async () => {
    for (const gizli of [ROL_GIZLI, superadminRol]) {
      await yokGibi(
        () => rolAdiniDegistir(gizli),
        () => rolAdiniDegistir(YOK),
      );
    }
  });

  it('görülen rolün adı değişir', async () => {
    expect((await rolAdiniDegistir(ROL_GORULEN)).status).toBe(204);
    const { rows } = await ortam.db.query<{ ad: string }>(
      'select ad from rol where id = $1',
      [ROL_GORULEN],
    );
    expect(rows[0]?.ad).toBe('Yeni ad');
  });
});

describe('üyelik kaldır', () => {
  it('görülemeyen üyelik var olmayan üyelikle aynı cevabı alır', async () => {
    await yokGibi(
      () => uyelikKaldir(UYELIK_GIZLI),
      () => uyelikKaldir(YOK),
    );
  });

  it('görülen üyelik kaldırılır', async () => {
    expect((await uyelikKaldir(UYELIK_GORULEN)).status).toBe(204);
    const { rows } = await ortam.db.query<{ silinmis: boolean }>(
      'select silinme_zamani is not null as silinmis from uyelik where id = $1',
      [UYELIK_GORULEN],
    );
    expect(rows[0]?.silinmis).toBe(true);
  });
});

describe('yarış', () => {
  // Süzgeçli okuma genel sayaç kilidinin altındadır: boş grubu silme ile o gruba üyelik verme aynı
  // anda gelince ikisi birden başarmaz ve silinmiş grupta canlı üyelik kalmaz.
  it('boş grubu silme ile o gruba üyelik verme aynı anda gelince yalnız biri başarır', async () => {
    for (let tur = 0; tur < 5; tur += 1) {
      const grup = await grupYaz(G_A1);
      const [silme, verme] = await Promise.all([
        cevap(() => sil(grup)),
        cevap(() => ver(KISI_GORULEN, grup, ROL_GORULEN)),
      ]);
      expect([silme.status, verme.status]).toEqual(
        silme.status === 204 ? [204, 409] : [409, 201],
      );
      const { rows } = await ortam.db.query<{
        silinmis: boolean;
        canli: number;
      }>(
        `select g.silinme_zamani is not null as silinmis,
                (select count(*)::int from uyelik u
                  where u.grup_id = g.id and u.silinme_zamani is null) as canli
           from grup g where g.id = $1`,
        [grup],
      );
      expect(rows[0]?.silinmis === true && rows[0].canli > 0).toBe(false);
    }
  });
});
