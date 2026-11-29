// Yenileme, bağlantıyla parola belirleme ve parola değiştirmenin deneme sınırı; dört ucun ret biçimi
// ve sınır işaretinin açılış denetimi (GV-189; TS-010 "Yapı" A 7, AK-7, AK-8, AK-11). Uygulama
// AppModule ile, göçleri uygulanmış asıl ve iz geçici veritabanlarıyla açılır (kimlik yardımcısı).
// Her test kendi kişisini ve kendi adresini kullanır; sayaçlar testler arasında karışmaz. Sırrın
// sınanmadığı, sınır dolmuşken doğru sırla gelen isteğin de reddedilmesi ve sırrın etkisinin
// (döndürme, parola yazımı, bağlantının kullanılması) görülmemesiyle gösterilir.
// Koşturma:
//   cd backend && node node_modules/vitest/vitest.mjs run --config ./vitest.config.e2e.ts \
//     test/kimlik-deneme-siniri-uclari.e2e-spec.ts
import { randomUUID } from 'node:crypto';
import { Controller, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import type { IzBilgisi } from '../src/features/kimlik/_shared/application/iz.js';
import { KisiKilidi } from '../src/features/kimlik/_shared/application/kisi-kilidi.js';
import { ParolaBaglantisi } from '../src/features/kimlik/_shared/application/parola-baglantisi.js';
import { ParolaOzetleyici } from '../src/features/kimlik/parola/domain/parola-ozetleyici.port.js';
import { UnitOfWork } from '../src/shared/database/infrastructure/unit-of-work.js';
import {
  DenemeSinirli,
  HerkeseAcik,
} from '../src/shared/guvenlik/application/isaretler.js';
import {
  SIR_SINAYAN_LISTESI,
  SIR_SINAYAN_UCLAR,
} from '../src/shared/guvenlik/domain/sir-sinayan-uclar.js';
import {
  imzaliAdresBasliklari,
  type KimlikOrtami,
  kimlikOrtamiKur,
} from './kimlik-yardimci.js';
import {
  asilHatayiSina,
  gunlukHatalari,
  sifirlamaKapaliyken,
} from './yardimci/deneme-siniri.js';

const PAROLA = 'deneme sinirinin dogru parola cümlesi';
const YANLIS = 'deneme sinirinin yanlis parola cümlesi';
const YENI = 'deneme sinirinin yepyeni parola cümlesi';
const GIRIS = '/kimlik/oturum/giris';
const YENILE = '/kimlik/oturum/yenile';
const BELIRLE = '/kimlik/parola/belirle';
const DEGISTIR = '/kimlik/parola/degistir';
// Uçların var olan başarısızlık cevapları.
const YENILEME_RETTI = {
  kod: 'kimlik_gerekli',
  ileti: 'Oturum yenilenemedi',
  ayrinti: null,
};
const GECERSIZ_BAGLANTI = {
  kod: 'bulunamadi',
  ileti: 'Parola bağlantısı geçersiz',
  ayrinti: null,
};
const ESKI_PAROLA_YANLIS = {
  kod: 'dogrulama_hatasi',
  ileti: 'Eski parola yanlış',
  ayrinti: [{ alan: 'eskiParola', neden: 'Eski parola yanlış' }],
};
// Pencere 15 dakikadır (TS-010 AU-5): yeniden deneme süresi 1 ile 900 saniye arasındadır.
const PENCERE_SN = 900;

interface Giris {
  erisimBelirteci: string;
  yenilemeBelirteci: string;
  cihazSirri: string;
  oturumId: string;
}

let ortam: KimlikOrtami;

beforeAll(async () => {
  ortam = await kimlikOrtamiKur();
}, 60_000);

afterAll(async () => {
  const { kalanBaglanti } = await ortam.kapat();
  expect(kalanBaglanti).toBe(0);
});

function sunucu(): ReturnType<KimlikOrtami['app']['getHttpServer']> {
  return ortam.app.getHttpServer();
}

// SQL ile parolası PAROLA olan, temel üyelikli bir kişi açar; kimliğini döner.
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
): request.Test {
  return request(sunucu())
    .post(GIRIS)
    .set(imzaliAdresBasliklari(adres))
    .send({ kullaniciAdi, parola });
}

async function girisYap(
  kullaniciAdi: string,
  adres: string,
  parola = PAROLA,
): Promise<Giris> {
  const cevap = await giris(kullaniciAdi, parola, adres);
  expect(cevap.status).toBe(200);
  return cevap.body as Giris;
}

function yenile(
  yenilemeBelirteci: string,
  cihazSirri: string,
  adres: string,
): request.Test {
  return request(sunucu())
    .post(YENILE)
    .set(imzaliAdresBasliklari(adres))
    .send({ yenilemeBelirteci, cihazSirri });
}

function belirle(
  kod: string,
  basliklar: Record<string, string>,
): request.Test {
  return request(sunucu())
    .post(BELIRLE)
    .set(basliklar)
    .send({ kod, parola: YENI });
}

function degistir(
  erisimBelirteci: string,
  adres: string,
  eskiParola: string,
): request.Test {
  return request(sunucu())
    .post(DEGISTIR)
    .set({
      ...imzaliAdresBasliklari(adres),
      authorization: `Bearer ${erisimBelirteci}`,
    })
    .send({ eskiParola, yeniParola: YENI });
}

// Yönetimin bağlantı üretme ucu yok; parça, kişi kilidi alınmış işlemde doğrudan çağrılır.
function baglantiUret(kullaniciId: string): Promise<string> {
  const iz: IzBilgisi = {
    yazanId: ortam.superadmin.id,
    isAdi: 'test:deneme-siniri-uclari',
  };
  return ortam.app.get(UnitOfWork).run(async (islem) => {
    await ortam.app.get(KisiKilidi).kilitle(islem, kullaniciId);
    return ortam.app
      .get(ParolaBaglantisi)
      .uret(islem, { kullaniciId, olusturanId: null }, iz);
  });
}

async function baglantiKullanildiMi(kullaniciId: string): Promise<boolean> {
  const { rows } = await ortam.db.query<{ kullanildi: boolean }>(
    `select kullanilma_zamani is not null as kullanildi from parola_baglantisi
      where kullanici_id = $1`,
    [kullaniciId],
  );
  return rows[0]?.kullanildi ?? false;
}

async function parolaOzeti(kullaniciId: string): Promise<string | undefined> {
  const { rows } = await ortam.db.query<{ parola_ozeti: string }>(
    'select parola_ozeti from kullanici_sirri where kullanici_id = $1',
    [kullaniciId],
  );
  return rows[0]?.parola_ozeti;
}

async function sayacSatiriSayisi(): Promise<number> {
  const { rows } = await ortam.db.query<{ sayi: number }>(
    'select count(*)::int as sayi from deneme_sayaci',
  );
  return rows[0]?.sayi ?? -1;
}

// Verilen sayıda isteği art arda yapar; her biri beklenen var olan başarısızlık cevabını almalıdır.
async function basarisizDene(
  sayi: number,
  istek: () => request.Test,
  durum: number,
  govde: unknown,
): Promise<void> {
  for (let i = 0; i < sayi; i += 1) {
    const cevap = await istek();
    expect({ durum: cevap.status, govde: cevap.body as unknown }).toEqual({
      durum,
      govde,
    });
  }
}

// Reddin biçimi (AK-5): 429, cok_deneme; gövdenin ayrıntısı ve Retry-After aynı saniyeyi taşır.
function reddiSina(cevap: request.Response): void {
  expect(cevap.status).toBe(429);
  const govde = cevap.body as {
    kod: string;
    ileti: string;
    ayrinti: { yenidenDenemeSn: number };
  };
  expect(govde).toEqual({
    kod: 'cok_deneme',
    ileti: expect.any(String) as unknown,
    ayrinti: { yenidenDenemeSn: expect.any(Number) as unknown },
  });
  const saniye = govde.ayrinti.yenidenDenemeSn;
  expect(Number.isInteger(saniye)).toBe(true);
  expect(saniye).toBeGreaterThanOrEqual(1);
  expect(saniye).toBeLessThanOrEqual(PENCERE_SN);
  expect(cevap.headers['retry-after']).toBe(String(saniye));
}

// Dört ucun reddi aynı biçimde karşılaştırılmak üzere burada toplanır (d bölümü).
const retler: Record<string, request.Response> = {};

describe('a) yenile', () => {
  it('aynı oturum ve adresten 5 başarısız yenilemeden sonra 6. deneme, belirteç ve cihaz sırrı doğru olsa da 429 alır; belirteç sınanmaz (oturum dönmez)', async () => {
    await kisiAc('sinir-yenile-a');
    const adres = '192.0.2.11';
    const a = await girisYap('sinir-yenile-a', adres);

    // Yanlış cihaz sırrı oturumu kapatır (var olan davranış); kapalı oturuma gelen sonraki denemeler de
    // başarısız sayılır.
    await basarisizDene(
      5,
      () => yenile(a.yenilemeBelirteci, 'yanlis-cihaz-sirri', adres),
      401,
      YENILEME_RETTI,
    );
    // Oturum SQL ile yeniden açılır: belirteç sınansaydı bu istek oturumu döndürürdü.
    await ortam.db.query(
      'update oturum set kapatilma_zamani = null, kapatilma_nedeni = null where id = $1',
      [a.oturumId],
    );
    // Belirteç oturumla, kişi kilidi alınmış işlemde sınanır (GV-198): kilit alınmadıysa sınanmamıştır.
    const kilit = vi.spyOn(ortam.app.get(KisiKilidi), 'kilitle');
    const cevap = await yenile(a.yenilemeBelirteci, a.cihazSirri, adres);

    reddiSina(cevap);
    expect(kilit).not.toHaveBeenCalled();
    kilit.mockRestore();
    retler['yenile'] = cevap;
    const { rows } = await ortam.db.query<{ nesil: number }>(
      'select nesil from oturum_sirri where oturum_id = $1',
      [a.oturumId],
    );
    expect(rows[0]?.nesil).toBe(1);

    // Pencere geçince aynı istek yenilenir: reddin nedeni sınırdı.
    await ortam.db.query(
      `update deneme_sayaci set pencere_baslangici = pencere_baslangici - interval '15 minutes'
        where position($1 in hesap) > 0`,
      [a.oturumId],
    );
    expect(
      (await yenile(a.yenilemeBelirteci, a.cihazSirri, adres)).status,
    ).toBe(200);
  });

  it('başarılı yenileme çiftin sayacını sıfırlar: 4 başarısız, 1 başarılı, sonra 5 başarısız denemede ret yoktur, 6. deneme 429 alır', async () => {
    await kisiAc('sinir-yenile-d');
    const adres = '192.0.2.14';
    const a = await girisYap('sinir-yenile-d', adres);
    const oturumuAc = (): Promise<unknown> =>
      ortam.db.query(
        'update oturum set kapatilma_zamani = null, kapatilma_nedeni = null where id = $1',
        [a.oturumId],
      );

    await basarisizDene(
      4,
      () => yenile(a.yenilemeBelirteci, 'yanlis-cihaz-sirri', adres),
      401,
      YENILEME_RETTI,
    );
    await oturumuAc();
    const basari = await yenile(a.yenilemeBelirteci, a.cihazSirri, adres);
    expect(basari.status).toBe(200);
    const { yenilemeBelirteci } = basari.body as { yenilemeBelirteci: string };

    await basarisizDene(
      5,
      () => yenile(yenilemeBelirteci, 'yanlis-cihaz-sirri', adres),
      401,
      YENILEME_RETTI,
    );
    await oturumuAc();
    reddiSina(await yenile(yenilemeBelirteci, a.cihazSirri, adres));
  });

  // GV-198 (TS-010 AK-13): ön yüz eşzamanlı yenilemeyi kilitsiz yapar ve pencere içi tekrara güvenir;
  // yenilemede hak önceden ayrılmaz, başarı ve pencere içi tekrar sayacı artırmaz.
  it('aynı geçerli belirteç ve aynı adresle eşzamanlı 12 yenilemenin hiçbiri 429 almaz: hepsi 200 ve aynı yenileme belirtecini taşır, oturum bir kez döner', async () => {
    await kisiAc('sinir-yenile-c');
    const adres = '192.0.2.13';
    const a = await girisYap('sinir-yenile-c', adres);

    const cevaplar = await Promise.all(
      Array.from({ length: 12 }, () =>
        yenile(a.yenilemeBelirteci, a.cihazSirri, adres),
      ),
    );

    expect(cevaplar.map((c) => c.status)).toEqual(Array(12).fill(200));
    const belirtecler = new Set(
      cevaplar.map(
        (c) => (c.body as { yenilemeBelirteci: string }).yenilemeBelirteci,
      ),
    );
    expect(belirtecler.size).toBe(1);
    const { rows } = await ortam.db.query<{ nesil: number }>(
      'select nesil from oturum_sirri where oturum_id = $1',
      [a.oturumId],
    );
    expect(rows[0]?.nesil).toBe(2);
  });

  it('imzası bozuk belirteçle yapılan denemeler sayaca girmez (sayaç tablosunda satır oluşmaz) ve var olan başarısızlık cevabını alır', async () => {
    await kisiAc('sinir-yenile-b');
    const adres = '192.0.2.12';
    const a = await girisYap('sinir-yenile-b', adres);
    const [baslik, yuk, imza = ''] = a.yenilemeBelirteci.split('.');
    const bozuk = `${String(baslik)}.${String(yuk)}.${imza.slice(0, 10)}${imza[10] === 'A' ? 'B' : 'A'}${imza.slice(11)}`;
    const once = await sayacSatiriSayisi();

    await basarisizDene(
      6,
      () => yenile(bozuk, a.cihazSirri, adres),
      401,
      YENILEME_RETTI,
    );

    expect(await sayacSatiriSayisi()).toBe(once);
    expect(
      (await yenile(a.yenilemeBelirteci, a.cihazSirri, adres)).status,
    ).toBe(200);
  });
});

describe('b) belirle', () => {
  // GV-190 (TS-010 "Yapı" C 13; AK-7): imzasız istek uca ulaşmaz; guard zincirinin ilk halkası (adres
  // sayacı) kimlik guard'ının cevabıyla (401) reddeder, ucun geçersiz bağlantı cevabını (404) değil.
  it('imza başlıkları olmayan istek, kod doğru olsa da zincirin ilk halkasında reddedilir; kod sınanmaz (bağlantı kullanılmaz)', async () => {
    const kisi = await kisiAc('sinir-belirle-a');
    const kod = await baglantiUret(kisi);
    const once = await parolaOzeti(kisi);

    const cevap = await belirle(kod, {});

    expect({ durum: cevap.status, govde: cevap.body as unknown }).toEqual({
      durum: 401,
      govde: {
        kod: 'kimlik_gerekli',
        ileti: 'Kimlik doğrulanamadı',
        ayrinti: null,
      },
    });
    expect(await baglantiKullanildiMi(kisi)).toBe(false);
    expect(await parolaOzeti(kisi)).toBe(once);
    expect(
      (await belirle(kod, imzaliAdresBasliklari('192.0.2.21'))).status,
    ).toBe(204);
  });

  it('5 yanlış koddan sonra 6. deneme hâlâ sınanır: doğru kod parolayı belirler (çift eşiği bu uçta uygulanmaz)', async () => {
    const kisi = await kisiAc('sinir-belirle-b');
    const kod = await baglantiUret(kisi);
    const adres = '192.0.2.22';

    await basarisizDene(
      5,
      () => belirle(`yanlis-${randomUUID()}`, imzaliAdresBasliklari(adres)),
      404,
      GECERSIZ_BAGLANTI,
    );

    expect((await belirle(kod, imzaliAdresBasliklari(adres))).status).toBe(
      204,
    );
    expect(await baglantiKullanildiMi(kisi)).toBe(true);
  });

  it('geçerli imzayla aynı adresten 20 yanlış koddan sonra 21. deneme 429 alır; sınır dolmuşken doğru kod da 429 alır ve bağlantı kullanılmaz', async () => {
    const kisi = await kisiAc('sinir-belirle-c');
    const kod = await baglantiUret(kisi);
    const adres = '192.0.2.23';

    await basarisizDene(
      20,
      () => belirle(`yanlis-${randomUUID()}`, imzaliAdresBasliklari(adres)),
      404,
      GECERSIZ_BAGLANTI,
    );
    reddiSina(
      await belirle(`yanlis-${randomUUID()}`, imzaliAdresBasliklari(adres)),
    );
    const cevap = await belirle(kod, imzaliAdresBasliklari(adres));

    reddiSina(cevap);
    retler['belirle'] = cevap;
    expect(await baglantiKullanildiMi(kisi)).toBe(false);
    // Başka adresten aynı kod sınanır: sayılan, kod değil adrestir.
    expect(
      (await belirle(kod, imzaliAdresBasliklari('192.0.2.24'))).status,
    ).toBe(204);
  });
});

describe('c) degistir', () => {
  it('aynı kişi aynı adresten 5 kez yanlış eski parola girince 6. deneme, eski parola doğru olsa da 429 alır; eski parola sınanmaz (parola değişmez)', async () => {
    const kisi = await kisiAc('sinir-degistir-a');
    const adres = '192.0.2.31';
    const a = await girisYap('sinir-degistir-a', adres);
    const once = await parolaOzeti(kisi);
    const dogrula = vi.spyOn(ortam.app.get(ParolaOzetleyici), 'dogrula');

    await basarisizDene(
      5,
      () => degistir(a.erisimBelirteci, adres, YANLIS),
      400,
      ESKI_PAROLA_YANLIS,
    );
    expect(dogrula).toHaveBeenCalledTimes(5);
    const cevap = await degistir(a.erisimBelirteci, adres, PAROLA);

    reddiSina(cevap);
    expect(dogrula).toHaveBeenCalledTimes(5);
    dogrula.mockRestore();
    retler['degistir'] = cevap;
    expect(await parolaOzeti(kisi)).toBe(once);
  });

  it('doğru eski parolayla başarılı değişiklik çiftin sayacını sıfırlar: 4 yanlış, 1 başarılı, sonra 5 yanlış denemede ret yoktur', async () => {
    await kisiAc('sinir-degistir-b');
    const adres = '192.0.2.32';
    const a = await girisYap('sinir-degistir-b', adres);

    await basarisizDene(
      4,
      () => degistir(a.erisimBelirteci, adres, YANLIS),
      400,
      ESKI_PAROLA_YANLIS,
    );
    expect((await degistir(a.erisimBelirteci, adres, PAROLA)).status).toBe(
      204,
    );
    // Değişiklik kişinin bütün oturumlarını kapatır; kişi yeni parolayla yeniden girer.
    const b = await girisYap('sinir-degistir-b', adres, YENI);

    await basarisizDene(
      5,
      () => degistir(b.erisimBelirteci, adres, YANLIS),
      400,
      ESKI_PAROLA_YANLIS,
    );
  });
});

// GV-198 (TS-010 AK-14): sır doğru çıktıktan sonra sıfırlama hata verirse istek reddedilmez.
describe('c2) degistir: başarıdan sonraki sıfırlama hata verince', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('eski parola doğruysa 204 döner ve parola değişir; hatanın sınıfı günlüğe yazılır', async () => {
    const kisi = await kisiAc('sinir-degistir-c');
    const adres = '192.0.2.33';
    const a = await girisYap('sinir-degistir-c', adres);
    const once = await parolaOzeti(kisi);
    const hatalar = gunlukHatalari();

    const cevap = await sifirlamaKapaliyken(ortam.db, () =>
      degistir(a.erisimBelirteci, adres, PAROLA),
    );

    expect(cevap.status).toBe(204);
    expect(await parolaOzeti(kisi)).not.toBe(once);
    asilHatayiSina(hatalar(), [kisi, adres]);
  });
});

describe('d) dört ucun reddi', () => {
  it('giriş, yenile, belirle ve degistir aynı durum, aynı kod, aynı ileti, Retry-After ve gövdedeki saniyeyle reddeder', async () => {
    await kisiAc('sinir-giris-d');
    const adres = '192.0.2.41';
    await basarisizDene(
      5,
      () => giris('sinir-giris-d', YANLIS, adres),
      401,
      { kod: 'kimlik_gerekli', ileti: 'Giriş yapılamadı', ayrinti: null },
    );
    const girisReddi = await giris('sinir-giris-d', PAROLA, adres);
    reddiSina(girisReddi);

    const bicim = (cevap: request.Response): unknown => {
      const { kod, ileti, ayrinti } = cevap.body as {
        kod: string;
        ileti: string;
        ayrinti: object;
      };
      return {
        durum: cevap.status,
        kod,
        ileti,
        ayrintiAlanlari: Object.keys(ayrinti),
        retryAfterVar: cevap.headers['retry-after'] !== undefined,
      };
    };
    const uclar = ['yenile', 'belirle', 'degistir'];
    expect(uclar.filter((uc) => retler[uc] === undefined)).toEqual([]);
    for (const uc of uclar) {
      const cevap = retler[uc];
      if (cevap === undefined) {
        continue;
      }
      reddiSina(cevap);
      expect(bicim(cevap)).toEqual(bicim(girisReddi));
    }
  });
});

describe('e) açılış denetimi', () => {
  @Controller('sir-sinama')
  class SirSinamaUclari {
    @Post('isaretli')
    @HerkeseAcik()
    @DenemeSinirli()
    isaretli(): void {
      return undefined;
    }

    @Post('isaretsiz')
    @HerkeseAcik()
    isaretsiz(): void {
      return undefined;
    }
  }

  async function acilis(liste: readonly string[]): Promise<() => Promise<void>> {
    const modul = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [SirSinamaUclari],
    })
      .overrideProvider(SIR_SINAYAN_LISTESI)
      .useValue(liste)
      .compile();
    const deneme = modul.createNestApplication();
    return async () => {
      try {
        await deneme.init();
      } finally {
        await deneme.close();
      }
    };
  }

  it('sır sınayan uçlar listesindeki bir uç sınır işaretini taşımıyorsa uygulama açılmaz; hata ucu söyler', async () => {
    const ac = await acilis([...SIR_SINAYAN_UCLAR, 'SirSinamaUclari.isaretsiz']);

    await expect(ac()).rejects.toThrow(
      /SirSinamaUclari\.isaretsiz .*DenemeSinirli/,
    );
  });

  it('listedeki bir uç uygulamada yoksa (adı değişmişse) uygulama açılmaz; hata ucu söyler', async () => {
    const ac = await acilis([...SIR_SINAYAN_UCLAR, 'SirSinamaUclari.olmayan']);

    await expect(ac()).rejects.toThrow(/SirSinamaUclari\.olmayan/);
  });

  it('listedeki uçların hepsi işaretliyse uygulama açılır', async () => {
    const ac = await acilis([...SIR_SINAYAN_UCLAR, 'SirSinamaUclari.isaretli']);

    await expect(ac()).resolves.toBeUndefined();
  });

  it('listede sır sınayan dört uç vardır', () => {
    for (const uc of [
      'OturumController.giris',
      'OturumController.yenile',
      'ParolaController.belirle',
      'ParolaController.degistir',
    ]) {
      expect(SIR_SINAYAN_UCLAR).toContain(uc);
    }
  });
});
