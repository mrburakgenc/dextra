// Korunan hesap (GV-200; KR-020, KU-025): hesap yönetimi izni taşıyan bir yeteneğe canlı üyelikle bağlı
// kişinin hesabına parola bağlantısı üretmeyi, giriş bilgisini değiştirmeyi, pasife almayı ve unutmayı
// yalnız (Kök, SuperAdmin) üyesi yapar. Denetimin lab senaryosu (2026-12-01) tekrarlanır: SuperAdmin
// uçlardan bir grup, bir "Operatör" rolü ve bu role Kullanici:parola_baglantisi_uret (bütün kayıtlar,
// şartsız) yeteneği yazar; operatörler bu rolün üyesidir, kurban hiçbir yetenek taşımaz. Koşturma:
//   pnpm -C backend test:e2e test/kimlik-korunan-hesap.e2e-spec.ts --reporter=verbose
// Uygulama ortak kurulum yardımcısıyla (kimlik-yardimci.ts) açılır; kişiler yardımcıyla açılır. Yasak
// yazımı uçta kapalı olduğu için e) yasağı SQL ile yazar (geçici kısıt düşürülür) ve genel sayacı artırır.
// Adımlar sırayla koşar; her adım öncekinin bıraktığı durumu kullanır.
import pg from 'pg';
import request from 'supertest';
import {
  type KimlikOrtami,
  kimlikOrtamiKur,
  type Oturumlu,
} from './kimlik-yardimci.js';
import { localInfrastructure } from './local-infrastructure.js';
import { yasakKisitiniBaglantiylaDusur } from './yardimci/yasak-kisiti.js';

// Hesap yönetimi işaretini taşıyan izinler (KR-020 AK-3; görev kartı (b)).
const ISARETLI = [
  'Grup:guncelle',
  'Grup:olustur',
  'Grup:sil',
  'Grup:tasi',
  'Kullanici:giris_bilgisini_degistir',
  'Kullanici:parola_baglantisi_uret',
  'Kullanici:pasife_al',
  'Kullanici:unut',
  'Kullanici:yeniden_ac',
  'Rol:guncelle',
  'Rol:olustur',
  'Rol:sil',
  'Uyelik:olustur',
  'Uyelik:sil',
  'Yetenek:olustur',
  'Yetenek:sil',
  'Yetenek:yasakla',
  'Yetenek:yenile',
];

// SuperAdmin hedefindeki retle aynı olması gereken cevap.
const YETKI_YOK = {
  kod: 'yetki_yok',
  ileti: 'Bu işlem için yetki yok',
  ayrinti: null,
};

interface Cevap {
  readonly status: number;
  readonly body: unknown;
}

let ortam: KimlikOrtami;
let kok: string;
let grup: string;
let operatorRolu: string;
let operator1: Oturumlu;
let operator2: Oturumlu;
let operator3: Oturumlu;
let operator4: Oturumlu;
let kurban: Oturumlu;

async function izinId(cift: string): Promise<string> {
  const [kaynak, eylem] = cift.split(':');
  const { rows } = await ortam.db.query<{ id: string }>(
    'select id from izin where kaynak = $1 and eylem = $2',
    [kaynak, eylem],
  );
  const id = rows[0]?.id;
  if (id === undefined) {
    throw new Error(`${cift} izni yok`);
  }
  return id;
}

// SuperAdmin olarak uca yazar ve 201 bekleyip dönen kimliği verir.
async function yonetici(yol: string, govde: object): Promise<string> {
  const cevap = await request(ortam.app.getHttpServer())
    .post(yol)
    .set(ortam.basliklar(ortam.superadmin.erisimBelirteci))
    .send(govde);
  if (cevap.status !== 201) {
    throw new Error(
      `${yol} yazılamadı: ${String(cevap.status)} ${JSON.stringify(cevap.body)}`,
    );
  }
  return (cevap.body as { id: string }).id;
}

const uyelikVer = (kullaniciId: string, rolId: string): Promise<string> =>
  yonetici('/kimlik/uyelik', { kullaniciId, grupId: grup, rolId });

const yetenekVer = async (rolId: string, cift: string): Promise<string> =>
  yonetici('/kimlik/yetenek', {
    grupId: grup,
    rolId,
    izinId: await izinId(cift),
    sart: null,
    butunKayitlar: true,
    butunBirimler: false,
    kolonlar: null,
    butunKolonlar: true,
  });

type Is =
  'parola-baglantisi' | 'giris-bilgisini-degistir' | 'pasife-al' | 'unut';

async function is(
  isteyen: Oturumlu,
  hedefId: string,
  yol: Is,
  govde: object = {},
): Promise<Cevap> {
  const cevap = await request(ortam.app.getHttpServer())
    .post(`/kimlik/kullanici/${hedefId}/${yol}`)
    .set(ortam.basliklar(isteyen.erisimBelirteci))
    .send(govde);
  return { status: cevap.status, body: cevap.body as unknown };
}

async function baglantiSayisi(kullaniciId: string): Promise<number> {
  const { rows } = await ortam.db.query<{ sayi: number }>(
    'select count(*)::int as sayi from parola_baglantisi where kullanici_id = $1',
    [kullaniciId],
  );
  return rows[0]?.sayi ?? -1;
}

async function kisi(kullaniciId: string): Promise<unknown> {
  const { rows } = await ortam.db.query(
    'select kullanici_adi, pasif_zamani, unutulma_zamani from kullanici where id = $1',
    [kullaniciId],
  );
  return rows[0];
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
  const { rows } = await ortam.db.query<{ kok: string }>(
    'select id as kok from grup where ust_grup_id is null and silinme_zamani is null',
  );
  kok = rows[0]?.kok ?? '';
}, 60_000);

afterAll(async () => {
  const adlar = ortam.veritabanlari;
  expect(await ortam.kapat()).toEqual({ kalanBaglanti: 0 });
  expect(await kalanVeritabanlari(adlar)).toEqual([]);
});

it('g) göçlerden sonra hesap yönetimi işaretli izinler beklenen kümedir; Kullanici:oku, olustur ve guncelle işaretsizdir', async () => {
  const { rows } = await ortam.db.query<{ cift: string; isaretli: boolean }>(
    "select kaynak || ':' || eylem as cift, hesap_yonetimi as isaretli from izin order by cift",
  );
  expect(rows.filter((s) => s.isaretli).map((s) => s.cift)).toEqual(ISARETLI);
  expect(
    rows.filter((s) =>
      ['Kullanici:oku', 'Kullanici:olustur', 'Kullanici:guncelle'].includes(
        s.cift,
      ),
    ),
  ).toEqual([
    { cift: 'Kullanici:guncelle', isaretli: false },
    { cift: 'Kullanici:oku', isaretli: false },
    { cift: 'Kullanici:olustur', isaretli: false },
  ]);
});

describe('lab senaryosu', () => {
  beforeAll(async () => {
    grup = await yonetici('/kimlik/grup', { ad: 'Operasyon', ustGrupId: kok });
    operatorRolu = await yonetici('/kimlik/rol', { ad: 'Operatör' });
    operator1 = await ortam.kullaniciAc('operator1');
    operator2 = await ortam.kullaniciAc('operator2');
    operator3 = await ortam.kullaniciAc('operator3');
    operator4 = await ortam.kullaniciAc('operator4');
    kurban = await ortam.kullaniciAc('kurban');
    for (const operator of [operator1, operator2, operator3, operator4]) {
      await uyelikVer(operator.id, operatorRolu);
    }
    await yetenekVer(operatorRolu, 'Kullanici:parola_baglantisi_uret');
  });

  it('a) operator1 → operator2 için parola bağlantısı SuperAdmin hedefindeki retle aynı cevapla reddedilir; bağlantı satırı yazılmaz', async () => {
    const superadminHedefi = await is(
      operator1,
      ortam.superadmin.id,
      'parola-baglantisi',
    );
    const once = await baglantiSayisi(operator2.id);

    const ret = await is(operator1, operator2.id, 'parola-baglantisi');

    expect(superadminHedefi).toEqual({ status: 403, body: YETKI_YOK });
    expect(ret).toEqual(superadminHedefi);
    expect(once).toBe(0);
    expect(await baglantiSayisi(operator2.id)).toBe(0);
  });

  it('b) operator1 → kurban için parola bağlantısı 201 alır (izin gereği açık kalır)', async () => {
    const cevap = await is(operator1, kurban.id, 'parola-baglantisi');

    expect(cevap.status).toBe(201);
    expect(await baglantiSayisi(kurban.id)).toBe(1);
  });

  it('c) SuperAdmin → operator2 için parola bağlantısı 201 alır', async () => {
    const cevap = await is(ortam.superadmin, operator2.id, 'parola-baglantisi');

    expect(cevap.status).toBe(201);
    expect(await baglantiSayisi(operator2.id)).toBe(1);
  });

  describe('d) aynı ayrım öbür üç işte', () => {
    beforeAll(async () => {
      for (const cift of [
        'Kullanici:giris_bilgisini_degistir',
        'Kullanici:pasife_al',
        'Kullanici:unut',
      ]) {
        await yetenekVer(operatorRolu, cift);
      }
    });

    // Satır: iş, korunan hedef, korunan hedefe gövde, yeteneksiz kişinin adı ve ona gövde.
    it.each<[Is, () => Oturumlu, object, string, object]>([
      [
        'giris-bilgisini-degistir',
        () => operator2,
        { kullaniciAdi: 'operator2.yeni' },
        'sade1',
        { kullaniciAdi: 'sade1.yeni' },
      ],
      ['pasife-al', () => operator3, {}, 'sade2', {}],
      ['unut', () => operator4, {}, 'sade3', {}],
    ])(
      '%s: operator1 yeteneksiz kişiye yapar; korunan hedefte SuperAdmin hedefindeki retle aynı cevapla reddedilir ve kişi değişmez; SuperAdmin aynı hedefe yapar',
      async (yol, hedef, govde, sadeAdi, sadeGovde) => {
        const superadminHedefi = await is(
          operator1,
          ortam.superadmin.id,
          yol,
          govde,
        );
        // operator1 bu iş için yetkilidir: ret korumadan gelir, guard'dan değil.
        const sade = await ortam.kullaniciAc(sadeAdi);
        const sadeOnce = await kisi(sade.id);
        expect((await is(operator1, sade.id, yol, sadeGovde)).status).toBe(204);
        expect(await kisi(sade.id)).not.toEqual(sadeOnce);
        const once = await kisi(hedef().id);

        const ret = await is(operator1, hedef().id, yol, govde);

        expect(superadminHedefi).toEqual({ status: 403, body: YETKI_YOK });
        expect(ret).toEqual(superadminHedefi);
        expect(await kisi(hedef().id)).toEqual(once);

        const kabul = await is(ortam.superadmin, hedef().id, yol, govde);
        expect(kabul.status).toBe(204);
        expect(await kisi(hedef().id)).not.toEqual(once);
      },
    );
  });

  it('e) korunan hedefin yeteneğine yasak yazılmış olsa da hedef korunur (KR-020 AK-5)', async () => {
    const operator5 = await ortam.kullaniciAc('operator5');
    await uyelikVer(operator5.id, operatorRolu);
    const yasakliRol = await yonetici('/kimlik/rol', { ad: 'Yasaklı' });
    await uyelikVer(operator5.id, yasakliRol);
    await yasakKisitiniBaglantiylaDusur(ortam.db);
    await ortam.db.query(
      `insert into yetenek (id, grup_id, rol_id, izin_id, butun_kayitlar, butun_kolonlar, giremez,
                            oncelik, koken)
       values (gen_random_uuid(), $1, $2, $3, true, true, true, 100, 'yonetici')`,
      [grup, yasakliRol, await izinId('Kullanici:parola_baglantisi_uret')],
    );
    await ortam.db.query('update yetki_surumu set sayac = sayac + 1');

    // Yasak işler: operator5 kurbana bağlantı üretemez.
    expect(
      (await is(operator5, kurban.id, 'parola-baglantisi')).status,
    ).not.toBe(201);
    const ret = await is(operator1, operator5.id, 'parola-baglantisi');

    expect(ret).toEqual({ status: 403, body: YETKI_YOK });
    expect(await baglantiSayisi(operator5.id)).toBe(0);
  });

  // e)'nin düşürdüğü geçici kısıta dayanır: yasak satırı yine SQL ile yazılır.
  it('e) hesap yönetimi izninde yalnız yasak yeteneği olan (izin etkili yeteneği olmayan) kişi korunmaz (KR-020 AK-5)', async () => {
    const yalnizYasakli = await ortam.kullaniciAc('yalniz-yasakli');
    const yasakRolu = await yonetici('/kimlik/rol', { ad: 'Yalnız yasak' });
    await uyelikVer(yalnizYasakli.id, yasakRolu);
    await ortam.db.query(
      `insert into yetenek (id, grup_id, rol_id, izin_id, butun_kayitlar, butun_kolonlar, giremez,
                            oncelik, koken)
       values (gen_random_uuid(), $1, $2, $3, true, true, true, 100, 'yonetici')`,
      [grup, yasakRolu, await izinId('Kullanici:parola_baglantisi_uret')],
    );
    await ortam.db.query('update yetki_surumu set sayac = sayac + 1');

    const cevap = await is(operator1, yalnizYasakli.id, 'parola-baglantisi');

    expect(cevap.status).toBe(201);
    expect(await baglantiSayisi(yalnizYasakli.id)).toBe(1);
  });

  it('f) izin role yetenek satırıyla verildikten sonra koruma ilk istekte işler', async () => {
    const denetci = await ortam.kullaniciAc('denetci');
    const denetciRolu = await yonetici('/kimlik/rol', { ad: 'Denetçi' });
    await uyelikVer(denetci.id, denetciRolu);
    expect((await is(operator1, denetci.id, 'parola-baglantisi')).status).toBe(
      201,
    );

    await yetenekVer(denetciRolu, 'Kullanici:parola_baglantisi_uret');

    expect(await is(operator1, denetci.id, 'parola-baglantisi')).toEqual({
      status: 403,
      body: YETKI_YOK,
    });
    expect(await baglantiSayisi(denetci.id)).toBe(1);
  });
});
