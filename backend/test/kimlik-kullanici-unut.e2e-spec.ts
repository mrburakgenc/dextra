// Kullanıcıyı unut (GV-195; TS-011 "Yapı" 10 ve AK-8; TS-002 "İşlem sınırları", "Unutma isteğinde
// kimlik'in temizledikleri", değişmez 4, 15, 16 ve 17; KR-008 Seçim 47; KR-012 Seçim 4; izin
// Kullanici:unut). Koşturma:
//   cd backend && node node_modules/vitest/vitest.mjs run --config ./vitest.config.e2e.ts test/kimlik-kullanici-unut.e2e-spec.ts
// Uygulama ortak kurulum yardımcısıyla (kimlik-yardimci.ts) göçleri uygulanmış geçici veritabanlarında
// açılır: tohum, giriş yapmış ilk yönetici (superadmin). Hazırlık kişileri, rolleri, üyelikleri ve
// yetenekleri SQL ile yazılır. Notlar outbox_iz, olaylar outbox_olay tablosundan okunur. Reddedilen işte
// kullanıcı, üyelik, oturum, sır ve bağlantı satırları, notlar ve olaylar değişmez (işlem geri alınır).
import pg from 'pg';
import request from 'supertest';
import {
  imzaliAdresBasliklari,
  type KimlikOrtami,
  kimlikOrtamiKur,
} from './kimlik-yardimci.js';
import { localInfrastructure } from './local-infrastructure.js';

const YOL = '/kimlik/kullanici';
const IS_ADI = 'kimlik:kullanici-unut';
const UNUTULMUS_AD = 'Unutulmuş kullanıcı';
// Unutulan kişinin oturum satırlarında adresin ve tarayıcı bilgisinin yerini alan sabit değer.
const UNUTULMUS_OTURUM_DEGERI = 'unutuldu';
// Yardımcının açtığı kişilerin parolası (kimlik-yardimci.ts).
const PAROLA = 'yardimcinin uzun ve dogru parola cümlesi';
const YOK = '9a000000-0000-7000-8000-0000000000ff';

// Hazırlık kişileri (SQL ile yazılır).
const SA_HEDEF = '9a000000-0000-7000-8000-000000000001';
const SISTEM = '9a000000-0000-7000-8000-000000000002';

const ROL_EK = '9b000000-0000-7000-8000-000000000001';
const ROL_UNUT = '9b000000-0000-7000-8000-000000000002';

let ortam: KimlikOrtami;

// null: belirteçsiz istek.
function unut(
  id: string,
  belirtec: string | null = ortam.superadmin.erisimBelirteci,
  govde?: unknown,
): request.Test {
  const istek = request(ortam.app.getHttpServer()).post(`${YOL}/${id}/unut`);
  const basli =
    belirtec === null
      ? istek.set(imzaliAdresBasliklari())
      : istek.set(ortam.basliklar(belirtec));
  return govde === undefined ? basli : basli.send(govde as object);
}

function superadminIstegi(yol: string): request.Test {
  return request(ortam.app.getHttpServer())
    .post(yol)
    .set(ortam.basliklar(ortam.superadmin.erisimBelirteci));
}

// İmzalı istemci adresi başlıkları, Authorization olmadan (oturumsuz uçlar için).
function adresBasliklari(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(ortam.basliklar('')).filter(
      ([ad]) => ad !== 'authorization',
    ),
  );
}

function giris(kullaniciAdi: string): request.Test {
  return request(ortam.app.getHttpServer())
    .post('/kimlik/oturum/giris')
    .set(adresBasliklari())
    .send({ kullaniciAdi, parola: PAROLA });
}

async function satirlar<T extends pg.QueryResultRow>(
  sql: string,
  degerler: unknown[] = [],
): Promise<T[]> {
  return (await ortam.db.query<T>(sql, degerler)).rows;
}

async function sayi(sql: string, degerler: unknown[]): Promise<number> {
  const [satir] = await satirlar<{ sayi: number }>(sql, degerler);
  return satir?.sayi ?? -1;
}

interface Kisi {
  kullanici_adi: string | null;
  telefon: string | null;
  gorunen_ad: string;
  pasif_zamani: Date | null;
  unutulma_zamani: Date | null;
  yetki_surumu: number;
}

async function kisi(id: string): Promise<Kisi> {
  const [satir] = await satirlar<Kisi>(
    `select kullanici_adi, telefon, gorunen_ad, pasif_zamani, unutulma_zamani, yetki_surumu
       from kullanici where id = $1`,
    [id],
  );
  if (satir === undefined) {
    throw new Error(`kişi yok: ${id}`);
  }
  return satir;
}

async function durum(): Promise<unknown> {
  const [sonuc] = await satirlar(
    `select (select count(*)::int from outbox_iz) as notlar,
            (select count(*)::int from outbox_olay) as olaylar,
            (select sayac from yetki_surumu) as sayac,
            (select json_agg(k order by k.id) from kullanici k) as kullanicilar,
            (select json_agg(u order by u.id) from uyelik u) as uyelikler,
            (select coalesce(json_agg(s.kullanici_id order by s.kullanici_id), '[]'::json)
               from kullanici_sirri s) as sirlar,
            (select coalesce(json_agg(b order by b.id), '[]'::json) from parola_baglantisi b) as baglantilar,
            (select coalesce(json_agg(o order by o.id), '[]'::json) from oturum o) as oturumlar`,
  );
  return sonuc;
}

// İstek reddedilir ve hiçbir şey değişmez.
async function reddedilir(
  istek: () => request.Test,
  durumKodu: number,
  kod: string,
): Promise<void> {
  const once = await durum();
  const cevap = await istek();
  expect(cevap.status).toBe(durumKodu);
  expect(cevap.body).toMatchObject({ kod });
  expect(await durum()).toEqual(once);
}

async function kokUyeligiYaz(
  kullaniciId: string,
  rolKodu: string,
): Promise<void> {
  await ortam.db.query(
    `insert into uyelik (id, kullanici_id, grup_id, rol_id)
       select gen_random_uuid(), $1, g.id, r.id from grup g, rol r
        where g.ust_grup_id is null and g.silinme_zamani is null and r.kod = $2`,
    [kullaniciId, rolKodu],
  );
}

// Kişiye kök grupta verilen rolün üyeliğini yazar; rol yoksa açılır.
async function rolUyeligiYaz(
  kullaniciId: string,
  rolId: string,
): Promise<void> {
  await ortam.db.query(
    'insert into rol (id, ad) values ($1, $2) on conflict (id) do nothing',
    [rolId, rolId],
  );
  await ortam.db.query(
    `insert into uyelik (id, kullanici_id, grup_id, rol_id)
       select gen_random_uuid(), $1, g.id, $2 from grup g
        where g.ust_grup_id is null and g.silinme_zamani is null`,
    [kullaniciId, rolId],
  );
}

async function yetkiVer(
  kullaniciId: string,
  rolId: string,
  eylem: string,
): Promise<void> {
  await rolUyeligiYaz(kullaniciId, rolId);
  await ortam.db.query(
    `insert into yetenek (id, grup_id, rol_id, izin_id, butun_kayitlar, butun_kolonlar, koken)
       select gen_random_uuid(), g.id, $1, i.id, true, true, 'yonetici'
         from grup g, izin i
        where g.ust_grup_id is null and g.silinme_zamani is null
          and i.kaynak = 'Kullanici' and i.eylem = $2`,
    [rolId, eylem],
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
  await ortam.db.query(
    `insert into kullanici (id, kullanici_adi, gorunen_ad) values ($1, 'un-sa-hedef', 'Hazırlık')`,
    [SA_HEDEF],
  );
  await kokUyeligiYaz(SA_HEDEF, 'temel');
  await kokUyeligiYaz(SA_HEDEF, 'superadmin');
  await ortam.db.query(
    `insert into kullanici (id, kullanici_adi, gorunen_ad, sistem_aktoru)
     values ($1, 'un-sistem-aktoru', 'Hazırlık', true)`,
    [SISTEM],
  );
}, 60_000);

afterAll(async () => {
  const adlar = ortam.veritabanlari;
  expect(await ortam.kapat()).toEqual({ kalanBaglanti: 0 });
  expect(await kalanVeritabanlari(adlar)).toEqual([]);
});

describe('h), i), k) ve l) kişi unutulur', () => {
  let hedef: { id: string; erisimBelirteci: string };
  let ikinciBelirtec: string;
  let surum: number;
  let olaylarOnce: number;
  let olaylarSonra: number;
  let cevap: request.Response;
  const ciktilar: string[] = [];
  // Unutmadan önce kişinin oturum satırlarında duran adres ve tarayıcı bilgisi.
  let eskiOturumDegerleri: string[];

  beforeAll(async () => {
    hedef = await ortam.kullaniciAc('un-hedef');
    await ortam.db.query(
      'update kullanici set telefon = $2, gorunen_ad = $3 where id = $1',
      [hedef.id, '+905551112233', 'Unutulacak Ayşe Örnek'],
    );
    await rolUyeligiYaz(hedef.id, ROL_EK);
    const ikinci = await giris('un-hedef');
    expect(ikinci.status).toBe(200);
    ikinciBelirtec = (ikinci.body as { erisimBelirteci: string })
      .erisimBelirteci;
    const baglanti = await superadminIstegi(
      `${YOL}/${hedef.id}/parola-baglantisi`,
    );
    expect(baglanti.status).toBe(201);
    surum = (await kisi(hedef.id)).yetki_surumu;
    eskiOturumDegerleri = (
      await satirlar<{ ip_adresi: string; tarayici_bilgisi: string }>(
        'select ip_adresi, tarayici_bilgisi from oturum where kullanici_id = $1',
        [hedef.id],
      )
    ).flatMap((s) => [s.ip_adresi, s.tarayici_bilgisi]);
    expect(eskiOturumDegerleri).toHaveLength(4);
    expect(eskiOturumDegerleri).not.toContain(UNUTULMUS_OTURUM_DEGERI);
    expect(
      await sayi(
        `select count(*)::int as sayi from oturum_sirri s join oturum o on o.id = s.oturum_id
          where o.kullanici_id = $1`,
        [hedef.id],
      ),
    ).toBe(2);
    olaylarOnce = await sayi(
      'select count(*)::int as sayi from outbox_olay',
      [],
    );

    // Kişisel değerler günlüğe yazılmaz: istek boyunca standart çıktı ve hata akışı toplanır.
    const yakala = (akis: NodeJS.WriteStream) =>
      vi.spyOn(akis, 'write').mockImplementation((parca: unknown) => {
        ciktilar.push(String(parca));
        return true;
      });
    const casuslar = [yakala(process.stdout), yakala(process.stderr)];
    try {
      cevap = await unut(hedef.id, undefined, {});
    } finally {
      for (const casus of casuslar) {
        casus.mockRestore();
      }
    }
    // Sayı isteğin hemen ardından alınır: sonraki testlerin işleri onu etkilemez.
    olaylarSonra = await sayi(
      'select count(*)::int as sayi from outbox_olay',
      [],
    );
  });

  it('h) 204 gövdesiz; satırda kullanıcı adı ve telefon boş, görünen ad sabit değer, unutulma ve pasif zamanı dolu; kişinin sayısı artmıştır', async () => {
    expect(cevap.status).toBe(204);
    expect(cevap.text).toBe('');
    const sonra = await kisi(hedef.id);
    expect(sonra).toMatchObject({
      kullanici_adi: null,
      telefon: null,
      gorunen_ad: UNUTULMUS_AD,
      yetki_surumu: surum + 1,
    });
    expect(sonra.unutulma_zamani).toBeInstanceOf(Date);
    expect(sonra.pasif_zamani).toBeInstanceOf(Date);
  });

  it('h) parola sırrı ve kullanılmamış parola bağlantısı yoktur; oturumlar unutma ile kapalıdır, oturum sırları silinmiştir, adres ve tarayıcı bilgisi sabit değerdir; canlı üyelik kalmamıştır', async () => {
    expect(
      await sayi(
        'select count(*)::int as sayi from kullanici_sirri where kullanici_id = $1',
        [hedef.id],
      ),
    ).toBe(0);
    expect(
      await sayi(
        `select count(*)::int as sayi from parola_baglantisi
          where kullanici_id = $1 and kullanilma_zamani is null`,
        [hedef.id],
      ),
    ).toBe(0);
    const oturumlar = await satirlar<{
      neden: string | null;
      ip_adresi: string;
      tarayici_bilgisi: string;
    }>(
      `select kapatilma_nedeni as neden, ip_adresi, tarayici_bilgisi
         from oturum where kullanici_id = $1`,
      [hedef.id],
    );
    expect(oturumlar).toHaveLength(2);
    for (const oturum of oturumlar) {
      expect(oturum).toEqual({
        neden: 'unutma',
        ip_adresi: UNUTULMUS_OTURUM_DEGERI,
        tarayici_bilgisi: UNUTULMUS_OTURUM_DEGERI,
      });
    }
    expect(
      await sayi(
        `select count(*)::int as sayi from oturum_sirri s join oturum o on o.id = s.oturum_id
          where o.kullanici_id = $1`,
        [hedef.id],
      ),
    ).toBe(0);
    expect(
      await sayi(
        'select count(*)::int as sayi from uyelik where kullanici_id = $1 and silinme_zamani is null',
        [hedef.id],
      ),
    ).toBe(0);
  });

  it('i) eski belirteçler 401 alır; eski adla giriş yapılamaz; eski ad başka kişiye verilir', async () => {
    for (const belirtec of [hedef.erisimBelirteci, ikinciBelirtec]) {
      const okuma = await request(ortam.app.getHttpServer())
        .get(`${YOL}/${hedef.id}`)
        .set(ortam.basliklar(belirtec));
      expect(okuma.status).toBe(401);
    }
    expect((await giris('un-hedef')).status).toBe(401);
    const yeni = await superadminIstegi(YOL).send({
      kullaniciAdi: 'un-hedef',
      gorunenAd: 'Yeni Sahip',
    });
    expect(yeni.status).toBe(201);
  });

  it('i) unutulan kişi yeniden açılamaz, parola bağlantısı üretilemez; ikinci unutma isteği 409 cakisma alır; hiçbir şey değişmez', async () => {
    await reddedilir(
      () => superadminIstegi(`${YOL}/${hedef.id}/yeniden-ac`),
      409,
      'cakisma',
    );
    await reddedilir(
      () => superadminIstegi(`${YOL}/${hedef.id}/parola-baglantisi`),
      409,
      'cakisma',
    );
    await reddedilir(() => unut(hedef.id), 409, 'cakisma');
  });

  it('k) outbox_olay tablosunda kullanici.unutuldu (sürüm 1) olayı vardır; verisi yalnız kişinin kimliğidir', async () => {
    const olaylar = await satirlar<{
      ad: string;
      surum: number;
      govde: Record<string, unknown>;
    }>(
      `select ad, surum, govde from outbox_olay
        where govde->'veri'->>'kullanici_id' = $1`,
      [hedef.id],
    );
    expect(olaylar).toHaveLength(1);
    const [olay] = olaylar;
    expect(olay?.ad).toBe('kullanici.unutuldu');
    expect(olay?.surum).toBe(1);
    expect(olay?.govde['veri']).toEqual({ kullanici_id: hedef.id });
    expect(olay?.govde['baslatan_kullanici_id']).toBe(ortam.superadmin.id);
    // Unutma isteği tam bir olay yazmıştır.
    expect(olaylarSonra).toBe(olaylarOnce + 1);
  });

  it('l) unutmanın notlarında eski kullanıcı adı, telefon, görünen ad, adres ve tarayıcı bilgisi geçmez; kişinin satırının notu unutulma zamanını taşır', async () => {
    const notlar = await satirlar<{ metin: string; govde: unknown }>(
      `select govde::text as metin, govde from outbox_iz
        where govde->>'is_adi' = $1`,
      [IS_ADI],
    );
    expect(notlar.length).toBeGreaterThan(0);
    for (const { metin } of notlar) {
      for (const deger of [
        'un-hedef',
        '905551112233',
        'Unutulacak Ayşe Örnek',
        ...eskiOturumDegerleri,
      ]) {
        expect(metin).not.toContain(deger);
      }
    }
    expect(notlar.map((n) => n.govde)).toContainEqual(
      expect.objectContaining({
        kaynak: 'Kullanici',
        kayit_id: hedef.id,
        degisen: expect.objectContaining({
          unutulma_zamani: expect.objectContaining({ eski: null }) as unknown,
        }) as unknown,
      }),
    );
  });

  it('günlüğe kişinin eski değerleri yazılmaz', () => {
    const metin = ciktilar.join('');
    for (const deger of [
      'un-hedef',
      '905551112233',
      'Unutulacak Ayşe Örnek',
    ]) {
      expect(metin).not.toContain(deger);
    }
  });
});

describe('h) kullanılmış parola bağlantısı', () => {
  it('parolasını bağlantıyla belirlemiş kişi unutulunca kullanılmış bağlantı satırı kalır, kullanılmamış bağlantısı silinir', async () => {
    const ac = await superadminIstegi(YOL).send({
      kullaniciAdi: 'un-baglantili',
      gorunenAd: 'Bağlantılı Kişi',
    });
    expect(ac.status).toBe(201);
    const { id, parolaBaglantisiKodu } = ac.body as {
      id: string;
      parolaBaglantisiKodu: string;
    };
    const belirle = await request(ortam.app.getHttpServer())
      .post('/kimlik/parola/belirle')
      .set(adresBasliklari())
      .send({ kod: parolaBaglantisiKodu, parola: PAROLA });
    expect(belirle.status).toBe(204);
    expect(
      (await superadminIstegi(`${YOL}/${id}/parola-baglantisi`)).status,
    ).toBe(201);
    const baglantilar = (kullanilmis: boolean) =>
      sayi(
        `select count(*)::int as sayi from parola_baglantisi
          where kullanici_id = $1 and (kullanilma_zamani is not null) = $2`,
        [id, kullanilmis],
      );
    expect([await baglantilar(true), await baglantilar(false)]).toEqual([1, 1]);

    expect((await unut(id)).status).toBe(204);

    expect([await baglantilar(true), await baglantilar(false)]).toEqual([1, 0]);
  });
});

describe('pasif kişi', () => {
  it('pasif kişi unutulur; pasif zamanı değişmez', async () => {
    const hedef = await ortam.kullaniciAc('un-pasif');
    expect(
      (await superadminIstegi(`${YOL}/${hedef.id}/pasife-al`)).status,
    ).toBe(204);
    const { pasif_zamani: pasifZamani } = await kisi(hedef.id);
    expect((await unut(hedef.id)).status).toBe(204);
    const sonra = await kisi(hedef.id);
    expect(sonra.pasif_zamani).toEqual(pasifZamani);
    expect(sonra.unutulma_zamani).toBeInstanceOf(Date);
    expect(sonra.kullanici_adi).toBeNull();
  });
});

describe('k) işlem geri alınırsa olay da yoktur', () => {
  it('olay yazılamayınca unutma bütünüyle geri alınır: satır, üyelik, oturum, sır, not ve olay değişmez', async () => {
    const hedef = await ortam.kullaniciAc('un-geri-alinan');
    // Bu kişinin olayının yazılmasını veritabanı reddeder; işin bütün yazmaları onunla aynı işlemdedir.
    await ortam.db.query(`
      create function olay_reddet() returns trigger language plpgsql as $$
      begin
        if new.govde->'veri'->>'kullanici_id' = '${hedef.id}' then
          raise exception 'sinama: olay reddedildi';
        end if;
        return new;
      end $$`);
    await ortam.db.query(
      'create trigger olay_reddet before insert on outbox_olay for each row execute function olay_reddet()',
    );
    try {
      await reddedilir(() => unut(hedef.id), 500, 'beklenmeyen_hata');
    } finally {
      await ortam.db.query('drop trigger olay_reddet on outbox_olay');
      await ortam.db.query('drop function olay_reddet()');
    }
    expect(await kisi(hedef.id)).toMatchObject({
      kullanici_adi: 'un-geri-alinan',
      unutulma_zamani: null,
    });
  });
});

describe('j) unutulamayanlar', () => {
  it('SQL ile yazılmış sistem aktörü ve tohumun yazdığı sistem aktörleri için 409 cakisma; hiçbir şey değişmez', async () => {
    const aktorler = await satirlar<{ id: string }>(
      'select id from kullanici where sistem_aktoru',
    );
    expect(aktorler.map((a) => a.id)).toContain(SISTEM);
    expect(aktorler.length).toBeGreaterThan(1);
    for (const { id } of aktorler) {
      await reddedilir(() => unut(id), 409, 'cakisma');
    }
  });

  it("SuperAdmin koruması: SuperAdmin olmayan, Kullanici:unut yeteneği olan yönetici bir SuperAdmin'i unutamaz (403 yetki_yok); hiçbir şey değişmez; sıradan kişiyi unutur", async () => {
    const yonetici = await ortam.kullaniciAc('un-yonetici');
    await yetkiVer(yonetici.id, ROL_UNUT, 'unut');
    for (const hedef of [SA_HEDEF, ortam.superadmin.id]) {
      await reddedilir(
        () => unut(hedef, yonetici.erisimBelirteci),
        403,
        'yetki_yok',
      );
    }
    const siradan = await ortam.kullaniciAc('un-siradan');
    expect((await unut(siradan.id, yonetici.erisimBelirteci)).status).toBe(
      204,
    );
    expect((await kisi(siradan.id)).unutulma_zamani).toBeInstanceOf(Date);
  });

  it('girebilen son (Kök, SuperAdmin) üyesi unutulamaz (409 cakisma); hiçbir şey değişmez', async () => {
    // SA_HEDEF'in parola sırrı yoktur, girebilen değildir; girebilen tek SuperAdmin ilk yöneticidir.
    await reddedilir(() => unut(ortam.superadmin.id), 409, 'cakisma');
  });
});

describe('ortak', () => {
  it('belirteçsiz istek 401 kimlik_gerekli', async () => {
    await reddedilir(() => unut(SA_HEDEF, null), 401, 'kimlik_gerekli');
  });

  it('n) izni olmayan giriş yapmış kişi 403 yetki_yok; hiçbir şey değişmez', async () => {
    const kisi = await ortam.kullaniciAc('un-yetkisiz');
    const hedef = await ortam.kullaniciAc('un-yetkisiz-hedef');
    await reddedilir(
      () => unut(hedef.id, kisi.erisimBelirteci),
      403,
      'yetki_yok',
    );
  });

  it('n) var olmayan kimlik 404 bulunamadi', async () => {
    await reddedilir(() => unut(YOK), 404, 'bulunamadi');
  });

  it('alan taşıyan gövde ve kimlik olmayan yol 400 dogrulama_hatasi', async () => {
    for (const govde of [{ neden: 'x' }, { kullaniciAdi: null }, [1]]) {
      await reddedilir(
        () => unut(SA_HEDEF, undefined, govde),
        400,
        'dogrulama_hatasi',
      );
    }
    await reddedilir(() => unut('abc'), 400, 'dogrulama_hatasi');
  });
});
