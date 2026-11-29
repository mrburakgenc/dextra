// Parola ile girişin deneme sınırı (GV-188; TS-010 "Yapı" A 1–6, AK-5, AK-10, AK-12). Uygulama
// AppModule ile, göçleri uygulanmış asıl ve iz geçici veritabanlarıyla açılır (kimlik yardımcısı).
// Her test kendi kişilerini ve kendi adreslerini kullanır; sayaçlar testler arasında karışmaz.
// Parola sınamasının çalışıp çalışmadığı, parola özetleyicinin doğrulama çağrılarıyla gözlenir.
// Koşturma:
//   cd backend && node node_modules/vitest/vitest.mjs run --config ./vitest.config.e2e.ts \
//     test/kimlik-giris-deneme-siniri.e2e-spec.ts
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ParolaOzetleyici } from '../src/features/kimlik/parola/domain/parola-ozetleyici.port.js';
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
const GIRIS = '/kimlik/oturum/giris';
const RET_GOVDESI = {
  kod: 'kimlik_gerekli',
  ileti: 'Giriş yapılamadı',
  ayrinti: null,
};
// Pencere 15 dakikadır (TS-010 AU-5): yeniden deneme süresi 1 ile 900 saniye arasındadır.
const PENCERE_SN = 900;

let ortam: KimlikOrtami;

beforeAll(async () => {
  ortam = await kimlikOrtamiKur();
}, 60_000);

afterAll(async () => {
  const { kalanBaglanti } = await ortam.kapat();
  expect(kalanBaglanti).toBe(0);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// SQL ile parolası PAROLA olan, temel üyelikli bir kişi açar; giriş yapmaz.
async function kisiAc(kullaniciAdi: string): Promise<void> {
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
}

function giris(
  kullaniciAdi: string,
  parola: string,
  adres: string,
): request.Test {
  return request(ortam.app.getHttpServer())
    .post(GIRIS)
    .set(imzaliAdresBasliklari(adres))
    .send({ kullaniciAdi, parola });
}

// Verilen sayıda yanlış parolalı girişi art arda yapar; her biri olağan ret cevabını almalıdır.
async function yanlisDene(
  kullaniciAdi: string,
  adres: string,
  sayi: number,
): Promise<void> {
  for (let i = 0; i < sayi; i += 1) {
    const cevap = await giris(kullaniciAdi, YANLIS, adres);
    expect({ durum: cevap.status, govde: cevap.body as unknown }).toEqual({
      durum: 401,
      govde: RET_GOVDESI,
    });
  }
}

// Reddin biçimi (AK-5): 429, cok_deneme; gövdenin ayrıntısı ve Retry-After aynı saniyeyi taşır.
function reddiSina(cevap: request.Response): number {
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
  return saniye;
}

describe('a) çiftin eşiği', () => {
  it('aynı (hesap, adres) çiftinden 5 başarısız girişten sonra 6. deneme parola sınanmadan 429 ve cok_deneme alır', async () => {
    await kisiAc('esik-a');
    const dogrula = vi.spyOn(ortam.app.get(ParolaOzetleyici), 'dogrula');

    await yanlisDene('esik-a', '198.51.100.11', 5);
    expect(dogrula).toHaveBeenCalledTimes(5);
    const cevap = await giris('esik-a', YANLIS, '198.51.100.11');

    reddiSina(cevap);
    expect(dogrula).toHaveBeenCalledTimes(5);
  });

  it('kullanıcı adının büyük harfli yazımı aynı hesabın sayacına girer', async () => {
    await kisiAc('esik-a2');

    await yanlisDene('ESIK-A2', '198.51.100.12', 3);
    await yanlisDene('Esik-A2', '198.51.100.12', 2);

    reddiSina(await giris('esik-a2', PAROLA, '198.51.100.12'));
  });
});

describe('b) ret hesabın varlığından bağımsızdır', () => {
  it('var olmayan kullanıcı adıyla 5 denemeden sonra aynı durum, aynı kod ve aynı gövde biçimi döner; parola sınanmaz', async () => {
    await kisiAc('esik-b');
    await yanlisDene('esik-b', '198.51.100.21', 5);
    const varOlan = await giris('esik-b', YANLIS, '198.51.100.21');
    const dogrula = vi.spyOn(ortam.app.get(ParolaOzetleyici), 'dogrula');

    await yanlisDene('olmayan-b', '198.51.100.21', 5);
    expect(dogrula).toHaveBeenCalledTimes(5);
    const olmayan = await giris('olmayan-b', YANLIS, '198.51.100.21');

    reddiSina(varOlan);
    reddiSina(olmayan);
    expect(dogrula).toHaveBeenCalledTimes(5);
    // Saniye anlar arasında değişebilir; kod ve ileti aynıdır.
    const kodVeIleti = (govde: unknown): unknown => {
      const { kod, ileti } = govde as { kod: string; ileti: string };
      return { kod, ileti };
    };
    expect(kodVeIleti(olmayan.body)).toEqual(kodVeIleti(varOlan.body));
  });
});

describe('c) sınır dolmuşken doğru parola', () => {
  it('doğru parola da 429 alır; pencere geçince giriş başarılıdır', async () => {
    await kisiAc('esik-c');
    await yanlisDene('esik-c', '198.51.100.31', 5);

    reddiSina(await giris('esik-c', PAROLA, '198.51.100.31'));

    // Satırların pencere başlangıcı pencerenin uzunluğu kadar geçmişe çekilir.
    await ortam.db.query(
      `update deneme_sayaci set pencere_baslangici = pencere_baslangici - interval '15 minutes'
        where hesap = 'esik-c'`,
    );
    expect((await giris('esik-c', PAROLA, '198.51.100.31')).status).toBe(200);
  });
});

describe('d) başarılı giriş', () => {
  it('çiftin sayacını sıfırlar: 4 başarısız, 1 başarılı, 4 başarısız denemede ret yoktur', async () => {
    await kisiAc('esik-d');

    await yanlisDene('esik-d', '198.51.100.41', 4);
    expect((await giris('esik-d', PAROLA, '198.51.100.41')).status).toBe(200);
    await yanlisDene('esik-d', '198.51.100.41', 4);
  });

  it('hesap sayacını sıfırlamaz: önce ve sonra toplam 20 başarısız denemeden sonra yeni adres de 429 alır', async () => {
    await kisiAc('esik-d2');
    for (const adres of ['198.51.100.42', '198.51.100.43', '198.51.100.44']) {
      await yanlisDene('esik-d2', adres, 4);
    }
    await yanlisDene('esik-d2', '198.51.100.45', 4);

    expect((await giris('esik-d2', PAROLA, '198.51.100.45')).status).toBe(200);
    // Başarılı girişin kendisi başarısız sayılmaz: 4 deneme daha hesap eşiğine (20) kadar reddedilmez.
    await yanlisDene('esik-d2', '198.51.100.45', 4);

    reddiSina(await giris('esik-d2', PAROLA, '198.51.100.46'));
  });
});

describe('e) hesabın eşiği', () => {
  it('aynı hesaba farklı adreslerden toplam 20 başarısız denemeden sonra hiç denememiş bir adres de 429 alır', async () => {
    await kisiAc('esik-e');
    for (const son of [51, 52, 53, 54, 55]) {
      await yanlisDene('esik-e', `198.51.100.${String(son)}`, 4);
    }
    const dogrula = vi.spyOn(ortam.app.get(ParolaOzetleyici), 'dogrula');

    reddiSina(await giris('esik-e', PAROLA, '198.51.100.59'));
    expect(dogrula).not.toHaveBeenCalled();
  });
});

describe('f) dolan çift başkasını etkilemez', () => {
  it('aynı adresten başka hesaba ve aynı hesaba başka adresten giriş olur', async () => {
    await kisiAc('esik-f');
    await kisiAc('esik-f2');
    await yanlisDene('esik-f', '198.51.100.61', 5);
    reddiSina(await giris('esik-f', PAROLA, '198.51.100.61'));

    expect((await giris('esik-f2', PAROLA, '198.51.100.61')).status).toBe(200);
    expect((await giris('esik-f', PAROLA, '198.51.100.62')).status).toBe(200);
  });
});

describe('g) yarış', () => {
  it('aynı çift için eşzamanlı 20 yanlış parolalı istekte parolası sınanan istek sayısı 5i geçmez', async () => {
    await kisiAc('esik-g');
    const dogrula = vi.spyOn(ortam.app.get(ParolaOzetleyici), 'dogrula');

    const cevaplar = await Promise.all(
      Array.from({ length: 20 }, () =>
        giris('esik-g', YANLIS, '198.51.100.71'),
      ),
    );

    expect(dogrula.mock.calls.length).toBeLessThanOrEqual(5);
    const durumlar = cevaplar.map((c) => c.status);
    expect(durumlar.filter((d) => d === 401)).toHaveLength(
      dogrula.mock.calls.length,
    );
    expect(durumlar.filter((d) => d !== 401 && d !== 429)).toEqual([]);
  });
});

// GV-198 (TS-010 AK-14): sır doğru çıktıktan sonra sıfırlama hata verirse istek reddedilmez.
describe('i) başarıdan sonraki sıfırlama hata verince', () => {
  it('parola doğruysa giriş 200 ve belirteçleri döner; hatanın sınıfı günlüğe yazılır', async () => {
    await kisiAc('esik-i');
    await yanlisDene('esik-i', '198.51.100.91', 2);
    const hatalar = gunlukHatalari();

    const cevap = await sifirlamaKapaliyken(ortam.db, () =>
      giris('esik-i', PAROLA, '198.51.100.91'),
    );

    expect(cevap.status).toBe(200);
    expect(cevap.body).toMatchObject({
      erisimBelirteci: expect.any(String) as unknown,
      yenilemeBelirteci: expect.any(String) as unknown,
    });
    asilHatayiSina(hatalar(), ['esik-i', '198.51.100.91']);
  });
});

describe('h) sayaç deposu hata verince', () => {
  it('parola sınanmaz ve istek yeniden_dene ile reddedilir', async () => {
    await kisiAc('esik-h');
    const dogrula = vi.spyOn(ortam.app.get(ParolaOzetleyici), 'dogrula');
    const hatalar = gunlukHatalari();

    // Sayaç tablosu geçici olarak adını değiştirir: depo her sorguda hata verir.
    await ortam.db.query(
      'alter table deneme_sayaci rename to deneme_sayaci_kapali',
    );
    try {
      const cevap = await giris('esik-h', PAROLA, '198.51.100.81');

      expect({ durum: cevap.status, govde: cevap.body as unknown }).toEqual({
        durum: 503,
        govde: {
          kod: 'yeniden_dene',
          ileti: expect.any(String) as unknown,
          ayrinti: null,
        },
      });
      expect(dogrula).not.toHaveBeenCalled();
      // GV-198 (TS-010 AK-14): asıl hatanın sınıfı günlüğe yazılır; metni, kullanıcı adı ve adres yazılmaz.
      asilHatayiSina(hatalar(), ['esik-h', '198.51.100.81']);
    } finally {
      await ortam.db.query(
        'alter table deneme_sayaci_kapali rename to deneme_sayaci',
      );
    }
  });
});
