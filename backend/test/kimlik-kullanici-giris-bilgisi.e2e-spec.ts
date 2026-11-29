// Kullanıcının giriş bilgisini değiştir (GV-195; TS-011 "Yapı" 9 ve AK-7; TS-002 değişmez 15, 16, 19,
// "İşlem sınırları"; KR-008 Seçim 47; izin Kullanici:giris_bilgisini_degistir). Koşturma:
//   cd backend && node node_modules/vitest/vitest.mjs run --config ./vitest.config.e2e.ts test/kimlik-kullanici-giris-bilgisi.e2e-spec.ts
// Uygulama ortak kurulum yardımcısıyla (kimlik-yardimci.ts) göçleri uygulanmış geçici veritabanlarında
// açılır: tohum, giriş yapmış ilk yönetici (superadmin). Hazırlık kişileri, rolleri, üyelikleri ve
// yetenekleri SQL ile yazılır. Notlar outbox_iz tablosundan okunur. Reddedilen işte kullanıcı, üyelik,
// oturum ve bağlantı satırları, notlar ve olaylar değişmez (işlem geri alınır).
import pg from 'pg';
import request from 'supertest';
import { ButunlukSorusu } from '../src/features/kimlik/_shared/application/butunluk-sorusu.js';
import { ParolaOzetleyici } from '../src/features/kimlik/parola/domain/parola-ozetleyici.port.js';
import {
  imzaliAdresBasliklari,
  type KimlikOrtami,
  kimlikOrtamiKur,
} from './kimlik-yardimci.js';
import { localInfrastructure } from './local-infrastructure.js';

const YOL = '/kimlik/kullanici';
const IS_ADI = 'kimlik:kullanici-giris-bilgisini-degistir';
// Yardımcının açtığı kişilerin parolası (kimlik-yardimci.ts).
const PAROLA = 'yardimcinin uzun ve dogru parola cümlesi';
const YOK = '9e000000-0000-7000-8000-0000000000ff';

// Hazırlık kişileri (SQL ile yazılır).
const SA_HEDEF = '9e000000-0000-7000-8000-000000000001';
const SISTEM = '9e000000-0000-7000-8000-000000000002';
const UNUTULMUS = '9e000000-0000-7000-8000-000000000003';
const BASKA = '9e000000-0000-7000-8000-000000000004';

const ROL_GIRIS = '9f000000-0000-7000-8000-000000000001';

interface Not {
  kullanici_id: string;
  is_adi: string;
  kaynak: string;
  kayit_id: string;
  eylem: string;
  degisen: Record<string, { eski?: unknown; yeni?: unknown }>;
}

let ortam: KimlikOrtami;

function degistir(
  id: string,
  govde: unknown,
  // null: belirteçsiz istek.
  belirtec: string | null = ortam.superadmin.erisimBelirteci,
): request.Test {
  const istek = request(ortam.app.getHttpServer()).post(
    `${YOL}/${id}/giris-bilgisini-degistir`,
  );
  const basli =
    belirtec === null
      ? istek.set(imzaliAdresBasliklari())
      : istek.set(ortam.basliklar(belirtec));
  return govde === undefined ? basli : basli.send(govde as object);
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

// Oturumlu bir okuma: geçerli oturum 403 (okuma yeteneği yok) ya da 200, kapalı oturum 401 alır.
function oku(id: string, belirtec: string): request.Test {
  return request(ortam.app.getHttpServer())
    .get(`${YOL}/${id}`)
    .set(ortam.basliklar(belirtec));
}

async function satirlar<T extends pg.QueryResultRow>(
  sql: string,
  degerler: unknown[] = [],
): Promise<T[]> {
  return (await ortam.db.query<T>(sql, degerler)).rows;
}

interface Kisi {
  kullanici_adi: string | null;
  telefon: string | null;
  yetki_surumu: number;
}

async function kisi(id: string): Promise<Kisi> {
  const [satir] = await satirlar<Kisi>(
    'select kullanici_adi, telefon, yetki_surumu from kullanici where id = $1',
    [id],
  );
  if (satir === undefined) {
    throw new Error(`kişi yok: ${id}`);
  }
  return satir;
}

async function oturumlar(
  kullaniciId: string,
): Promise<{ kapali: boolean; neden: string | null }[]> {
  return satirlar(
    `select kapatilma_zamani is not null as kapali, kapatilma_nedeni as neden
       from oturum where kullanici_id = $1 order by baslangic_zamani, id`,
    [kullaniciId],
  );
}

async function kullanilmamisBaglantiSayisi(
  kullaniciId: string,
): Promise<number> {
  const [satir] = await satirlar<{ sayi: number }>(
    `select count(*)::int as sayi from parola_baglantisi
      where kullanici_id = $1 and kullanilma_zamani is null`,
    [kullaniciId],
  );
  return satir?.sayi ?? -1;
}

async function notlar(kullaniciId: string): Promise<Not[]> {
  return (
    await satirlar<{ govde: Not }>(
      `select govde from outbox_iz
        where govde->>'is_adi' = $1
          and (govde->>'kayit_id' = $2 or govde->>'veri_sahibi_kullanici_id' = $2)
        order by olusturma_zamani, id`,
      [IS_ADI, kullaniciId],
    )
  ).map((s) => s.govde);
}

async function durum(): Promise<unknown> {
  const [sonuc] = await satirlar(
    `select (select count(*)::int from outbox_iz) as notlar,
            (select count(*)::int from outbox_olay) as olaylar,
            (select sayac from yetki_surumu) as sayac,
            (select json_agg(k order by k.id) from kullanici k) as kullanicilar,
            (select json_agg(u order by u.id) from uyelik u) as uyelikler,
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

async function kisiYaz(
  id: string,
  kullaniciAdi: string,
  {
    sistemAktoru = false,
    unutulmus = false,
    telefon = null,
  }: {
    sistemAktoru?: boolean;
    unutulmus?: boolean;
    telefon?: string | null;
  } = {},
): Promise<void> {
  await ortam.db.query(
    `insert into kullanici (id, kullanici_adi, telefon, gorunen_ad, sistem_aktoru, pasif_zamani, unutulma_zamani)
     values ($1, $2, $3, 'Hazırlık', $4, $5, $5)`,
    [id, kullaniciAdi, telefon, sistemAktoru, unutulmus ? new Date() : null],
  );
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

// Kişiye yeni bir rolle kök grupta üyelik verir; role Kullanici:<eylem> yeteneği (bütün kayıtlar,
// bütün kolonlar) yazılır.
async function yetkiVer(
  kullaniciId: string,
  rolId: string,
  eylem: string,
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
  await kisiYaz(SA_HEDEF, 'gb-sa-hedef');
  await kokUyeligiYaz(SA_HEDEF, 'temel');
  await kokUyeligiYaz(SA_HEDEF, 'superadmin');
  await kisiYaz(SISTEM, 'gb-sistem-aktoru', { sistemAktoru: true });
  await kisiYaz(UNUTULMUS, 'gb-unutulmus', { unutulmus: true });
  await kisiYaz(BASKA, 'gb-baska', { telefon: '+905550000001' });
}, 60_000);

afterAll(async () => {
  const adlar = ortam.veritabanlari;
  expect(await ortam.kapat()).toEqual({ kalanBaglanti: 0 });
  expect(await kalanVeritabanlari(adlar)).toEqual([]);
});

describe('a), b) ve g) kullanıcı adı değişir', () => {
  let hedef: { id: string; erisimBelirteci: string };
  let ikinciBelirtec: string;
  let surum: number;
  const ciktilar: string[] = [];
  let cevap: request.Response;

  beforeAll(async () => {
    hedef = await ortam.kullaniciAc('gb-eski-ad');
    const ikinci = await giris('gb-eski-ad');
    expect(ikinci.status).toBe(200);
    ikinciBelirtec = (ikinci.body as { erisimBelirteci: string })
      .erisimBelirteci;
    // Kişinin bekleyen bir parola bağlantısı vardır.
    const baglanti = await request(ortam.app.getHttpServer())
      .post(`${YOL}/${hedef.id}/parola-baglantisi`)
      .set(ortam.basliklar(ortam.superadmin.erisimBelirteci));
    expect(baglanti.status).toBe(201);
    expect(await kullanilmamisBaglantiSayisi(hedef.id)).toBe(1);
    expect((await oku(hedef.id, hedef.erisimBelirteci)).status).toBe(403);
    surum = (await kisi(hedef.id)).yetki_surumu;

    // Giriş bilgisi günlüğe yazılmaz: istek boyunca standart çıktı ve hata akışı toplanır.
    const yakala = (akis: NodeJS.WriteStream) =>
      vi.spyOn(akis, 'write').mockImplementation((parca: unknown) => {
        ciktilar.push(String(parca));
        return true;
      });
    const casuslar = [yakala(process.stdout), yakala(process.stderr)];
    try {
      cevap = await degistir(hedef.id, { kullaniciAdi: 'GB-Yeni-Ad' });
    } finally {
      for (const casus of casuslar) {
        casus.mockRestore();
      }
    }
  });

  it('a) 204 gövdesiz; satırda küçük harfli yeni ad durur, telefon değişmez; yeni adla giriş yapılır, eski adla yapılamaz', async () => {
    expect(cevap.status).toBe(204);
    expect(cevap.text).toBe('');
    expect(await kisi(hedef.id)).toMatchObject({
      kullanici_adi: 'gb-yeni-ad',
      telefon: null,
    });
    expect((await giris('gb-eski-ad')).status).toBe(401);
    const yeni = await giris('gb-yeni-ad');
    expect(yeni.status).toBe(200);
  });

  it('b) önceki bütün oturumlar giris_bilgisi_degisti ile kapalıdır, eski belirteçler 401 alır; yetki sürümü artmıştır; bekleyen bağlantı silinmiştir', async () => {
    const hepsi = await oturumlar(hedef.id);
    // İlk ikisi değişiklikten önce açılmıştı; sonuncusu a) testindeki yeni giriştir.
    expect(hepsi.slice(0, 2)).toEqual([
      { kapali: true, neden: 'giris_bilgisi_degisti' },
      { kapali: true, neden: 'giris_bilgisi_degisti' },
    ]);
    for (const belirtec of [hedef.erisimBelirteci, ikinciBelirtec]) {
      const okuma = await oku(hedef.id, belirtec);
      expect(okuma.status).toBe(401);
      expect(okuma.body).toMatchObject({ kod: 'kimlik_gerekli' });
    }
    expect((await kisi(hedef.id)).yetki_surumu).toBe(surum + 1);
    expect(await kullanilmamisBaglantiSayisi(hedef.id)).toBe(0);
  });

  it('g) kullanıcı satırının notu eski ve yeni adı taşır; oturumların ve sürümün notları yazılmıştır', async () => {
    const hepsi = await notlar(hedef.id);
    for (const not of hepsi) {
      expect(not).toMatchObject({
        is_adi: IS_ADI,
        kullanici_id: ortam.superadmin.id,
      });
    }
    expect(hepsi).toContainEqual(
      expect.objectContaining({
        kaynak: 'Kullanici',
        kayit_id: hedef.id,
        eylem: 'guncelleme',
        degisen: {
          kullanici_adi: { eski: 'gb-eski-ad', yeni: 'gb-yeni-ad' },
        },
      }),
    );
    expect(
      hepsi.filter(
        (n) => n.kaynak === 'Oturum' && 'kapatilma_nedeni' in n.degisen,
      ),
    ).toHaveLength(2);
    expect(hepsi).toContainEqual(
      expect.objectContaining({
        kaynak: 'Kullanici',
        degisen: { yetki_surumu: { eski: surum, yeni: surum + 1 } },
      }),
    );
  });

  it('günlüğe eski ya da yeni giriş bilgisi yazılmaz', () => {
    const metin = ciktilar.join('');
    for (const deger of ['gb-eski-ad', 'gb-yeni-ad', 'GB-Yeni-Ad']) {
      expect(metin).not.toContain(deger);
    }
  });
});

describe('b) giriş ile yarış', () => {
  it('eski adla başlayan giriş, parola doğrulandıktan sonra ad değişirse oturum açmaz: 401 kimlik_gerekli; kişinin açık oturumu kalmaz; yeni adla giriş yapılır', async () => {
    const hedef = await ortam.kullaniciAc('gb-yaris-eski');
    const ozetleyici = ortam.app.get(ParolaOzetleyici);
    const asil = ozetleyici.dogrula.bind(ozetleyici);
    let degisiklik: number | undefined;
    // Yol: girişin iki adımı arasına girilir (parola işlemin dışında doğrulandı, kişinin kilidi henüz
    // alınmadı); giriş bilgisi uçtan değiştirilir.
    vi.spyOn(ozetleyici, 'dogrula').mockImplementationOnce(
      async (parola, saklanan) => {
        const sonuc = await asil(parola, saklanan);
        degisiklik = (
          await degistir(hedef.id, { kullaniciAdi: 'gb-yaris-yeni' })
        ).status;
        return sonuc;
      },
    );

    const cevap = await giris('gb-yaris-eski');

    expect(degisiklik).toBe(204);
    expect(cevap.status).toBe(401);
    expect(cevap.body).toMatchObject({ kod: 'kimlik_gerekli' });
    expect(await oturumlar(hedef.id)).toEqual([
      { kapali: true, neden: 'giris_bilgisi_degisti' },
    ]);
    expect((await giris('gb-yaris-yeni')).status).toBe(200);
  });
});

describe('c) tekillik', () => {
  it.each([
    ['başka kullanıcının adı', { kullaniciAdi: 'gb-baska' }],
    ['başka kullanıcının adı, büyük harfle', { kullaniciAdi: 'GB-BASKA' }],
  ])('%s 409 cakisma; hiçbir şey değişmez', async (_ad, govde) => {
    const hedef = await ortam.kullaniciAc(`gb-tekil-${String(Date.now())}`);
    await reddedilir(() => degistir(hedef.id, govde), 409, 'cakisma');
  });
});

describe('d) reddedilen hedefler', () => {
  it.each([
    ['SQL ile yazılmış sistem aktörü', SISTEM],
    ['unutulmuş kişi', UNUTULMUS],
  ])('%s için 409 cakisma; hiçbir şey değişmez', async (_ad, id) => {
    await reddedilir(
      () => degistir(id, { kullaniciAdi: 'gb-reddedilen' }),
      409,
      'cakisma',
    );
  });

  it('tohumun yazdığı sistem aktörleri için 409 cakisma', async () => {
    const aktorler = await satirlar<{ id: string }>(
      'select id from kullanici where sistem_aktoru and id <> $1',
      [SISTEM],
    );
    expect(aktorler.length).toBeGreaterThan(0);
    for (const { id } of aktorler) {
      await reddedilir(
        () => degistir(id, { kullaniciAdi: 'gb-aktor-yeni' }),
        409,
        'cakisma',
      );
    }
  });
});

describe('e) SuperAdmin koruması', () => {
  let yonetici: string;

  beforeAll(async () => {
    const kisi = await ortam.kullaniciAc('gb-yonetici');
    await yetkiVer(kisi.id, ROL_GIRIS, 'giris_bilgisini_degistir');
    yonetici = kisi.erisimBelirteci;
  });

  it("SuperAdmin olmayan, Kullanici:giris_bilgisini_degistir yeteneği olan yönetici bir SuperAdmin'in giriş bilgisini değiştiremez (403 yetki_yok); hiçbir şey değişmez", async () => {
    for (const hedef of [SA_HEDEF, ortam.superadmin.id]) {
      await reddedilir(
        () => degistir(hedef, { kullaniciAdi: 'gb-sa-yeni' }, yonetici),
        403,
        'yetki_yok',
      );
    }
  });

  it("aynı yönetici SuperAdmin'in bugünkü adıyla da 403 yetki_yok alır: etkisiz istek korumadan önce gelmez, ad tahminle sınanamaz", async () => {
    await reddedilir(
      () => degistir(SA_HEDEF, { kullaniciAdi: 'GB-SA-Hedef' }, yonetici),
      403,
      'yetki_yok',
    );
  });

  it('aynı yönetici sıradan kullanıcının giriş bilgisini değiştirir', async () => {
    const hedef = await ortam.kullaniciAc('gb-siradan');
    const cevap = await degistir(
      hedef.id,
      { kullaniciAdi: 'gb-siradan-yeni' },
      yonetici,
    );
    expect(cevap.status).toBe(204);
    expect(await kisi(hedef.id)).toMatchObject({
      kullanici_adi: 'gb-siradan-yeni',
    });
  });
});

describe('değişmeyen giriş bilgisi (TS-011 AK-10)', () => {
  it('kişinin bugünkü adıyla (büyük harfle de) gelen istek etkisizdir: 204; satır ve yetki sürümü değişmez; oturumu açık kalır, bekleyen bağlantısı durur', async () => {
    const hedef = await ortam.kullaniciAc('gb-ayni-ad');
    const baglanti = await request(ortam.app.getHttpServer())
      .post(`${YOL}/${hedef.id}/parola-baglantisi`)
      .set(ortam.basliklar(ortam.superadmin.erisimBelirteci));
    expect(baglanti.status).toBe(201);
    const once = await kisi(hedef.id);

    for (const kullaniciAdi of ['gb-ayni-ad', 'GB-Ayni-Ad']) {
      const cevap = await degistir(hedef.id, { kullaniciAdi });
      expect(cevap.status).toBe(204);
    }

    expect(await kisi(hedef.id)).toEqual(once);
    expect(await oturumlar(hedef.id)).toEqual([{ kapali: false, neden: null }]);
    expect((await oku(hedef.id, hedef.erisimBelirteci)).status).toBe(403);
    expect(await kullanilmamisBaglantiSayisi(hedef.id)).toBe(1);
  });
});

describe('üyelik verme ile eşzamanlılık (TS-011 AK-10)', () => {
  // Üyelik kök grupta, her seferinde yeni bir rolle verilir: (Kök, SuperAdmin) dışı küme.
  async function yeniRol(): Promise<string> {
    const [satir] = await satirlar<{ id: string }>(
      `insert into rol (id, ad) values (gen_random_uuid(), 'gb-rol-' || gen_random_uuid())
       returning id`,
    );
    if (satir === undefined) {
      throw new Error('rol yazılmadı');
    }
    return satir.id;
  }

  async function uyelikVer(
    kullaniciId: string,
    rolId: string,
  ): Promise<request.Response> {
    const [kok] = await satirlar<{ id: string }>(
      'select id from grup where ust_grup_id is null and silinme_zamani is null',
    );
    return request(ortam.app.getHttpServer())
      .post('/kimlik/uyelik')
      .set(ortam.basliklar(ortam.superadmin.erisimBelirteci))
      .send({ kullaniciId, grupId: kok?.id, rolId });
  }

  async function uyelikSayisi(
    kullaniciId: string,
    rolId: string,
  ): Promise<number> {
    const [satir] = await satirlar<{ sayi: number }>(
      `select count(*)::int as sayi from uyelik
        where kullanici_id = $1 and rol_id = $2 and silinme_zamani is null`,
      [kullaniciId, rolId],
    );
    return satir?.sayi ?? -1;
  }

  // Veritabanında bir sorgu satır kilidini bekleyene kadar bekler.
  async function kilitBeklenir(): Promise<void> {
    for (let deneme = 0; deneme < 200; deneme += 1) {
      const [satir] = await satirlar<{ sayi: number }>(
        `select count(*)::int as sayi from pg_stat_activity
          where datname = current_database() and wait_event_type = 'Lock'`,
      );
      if ((satir?.sayi ?? 0) > 0) {
        return;
      }
      await new Promise((bitti) => setTimeout(bitti, 25));
    }
    throw new Error('kilit beklenmedi');
  }

  it('giriş bilgisi işi kişiyi kilitledikten sonra gelen üyelik verme kilitlenme hatası doğurmaz: iki istek de başarır ve uygulanır', async () => {
    const hedef = await ortam.kullaniciAc('gb-esz-eski');
    const rol = await yeniRol();
    const butunluk = ortam.app.get(ButunlukSorusu);
    const asil = butunluk.kisiUnutulmusMu.bind(butunluk);
    let verme: Promise<request.Response> | undefined;
    // Yol: giriş bilgisi işi kişiyi kilitledi, adı henüz yazmadı; üyelik verme başlar ve kişinin
    // kilidini bekleyene kadar ilerler, sonra giriş bilgisi işi sürer.
    vi.spyOn(butunluk, 'kisiUnutulmusMu').mockImplementationOnce(
      async (islem, id) => {
        verme = uyelikVer(hedef.id, rol);
        await kilitBeklenir();
        return asil(islem, id);
      },
    );

    const degisiklik = await degistir(hedef.id, { kullaniciAdi: 'gb-esz-yeni' });

    expect(degisiklik.status).toBe(204);
    expect((await verme)?.status).toBe(201);
    expect((await kisi(hedef.id)).kullanici_adi).toBe('gb-esz-yeni');
    expect(await uyelikSayisi(hedef.id, rol)).toBe(1);
  });

  it('aynı kişiye eşzamanlı giriş bilgisi değişikliği ve üyelik verme beş tur: hiçbir istek 503 almaz, iki iş de uygulanır', async () => {
    const hedef = await ortam.kullaniciAc('gb-esz-tur');
    for (let tur = 0; tur < 5; tur += 1) {
      const rol = await yeniRol();
      const ad = `gb-esz-tur-${String(tur)}`;
      const [degisiklik, verme] = await Promise.all([
        degistir(hedef.id, { kullaniciAdi: ad }).then((cevap) => cevap),
        uyelikVer(hedef.id, rol),
      ]);
      expect([degisiklik.status, verme.status]).toEqual([204, 201]);
      expect((await kisi(hedef.id)).kullanici_adi).toBe(ad);
      expect(await uyelikSayisi(hedef.id, rol)).toBe(1);
    }
  });
});

describe('f) giriş bilgisiz bırakılmaz (değişmez 19)', () => {
  it('parola yöntemi açıkken kullanıcı adı boşaltılamaz: 409 cakisma; hiçbir şey değişmez', async () => {
    const hedef = await ortam.kullaniciAc('gb-adsiz-kalmaz');
    await reddedilir(
      () => degistir(hedef.id, { kullaniciAdi: null }),
      409,
      'cakisma',
    );
  });
});

describe('ortak', () => {
  it('belirteçsiz istek 401 kimlik_gerekli', async () => {
    await reddedilir(
      () => degistir(BASKA, { kullaniciAdi: 'gb-ortak-1' }, null),
      401,
      'kimlik_gerekli',
    );
  });

  it('n) izni olmayan giriş yapmış kişi 403 yetki_yok; hiçbir şey değişmez', async () => {
    const kisi = await ortam.kullaniciAc('gb-yetkisiz');
    await reddedilir(
      () =>
        degistir(BASKA, { kullaniciAdi: 'gb-ortak-2' }, kisi.erisimBelirteci),
      403,
      'yetki_yok',
    );
  });

  it('n) var olmayan kimlik 404 bulunamadi', async () => {
    await reddedilir(
      () => degistir(YOK, { kullaniciAdi: 'gb-ortak-3' }),
      404,
      'bulunamadi',
    );
  });

  it('boş gövde, şemada olmayan alan, telefon alanı (yazım kanonu kararlaştırılmadı), kurala uymayan ad ve kimlik olmayan yol 400 dogrulama_hatasi', async () => {
    for (const govde of [
      {},
      undefined,
      { gorunenAd: 'x' },
      { kullaniciAdi: 'gb-ortak-4', sistemAktoru: true },
      { kullaniciAdi: 'a' },
      { telefon: '+905550000014' },
      { telefon: null },
      { kullaniciAdi: 'gb-ortak-5', telefon: '+905550000014' },
      { kullaniciAdi: 'gb-ortak-6', telefon: null },
      [1],
    ]) {
      await reddedilir(() => degistir(BASKA, govde), 400, 'dogrulama_hatasi');
    }
    await reddedilir(
      () => degistir('abc', { kullaniciAdi: 'gb-ortak-7' }),
      400,
      'dogrulama_hatasi',
    );
  });
});
