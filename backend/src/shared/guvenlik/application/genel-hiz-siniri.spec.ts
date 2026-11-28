import { SinirHatasi } from '../../http/domain/kodlu-hata.js';
import { GENEL_HIZ_SINIRLARI } from '../domain/genel-hiz-siniri.js';
import { GenelHizSiniri, JetonKovalari } from './genel-hiz-siniri.js';

// Genel hız sınırının birim testi (TS-010 "Yapı" B 8–9; AK-5). Saat testte elle ilerletilir; gerçek
// bekleme yoktur. Beklenen sayılar kullanıcının seçimidir (AU-8): oturum başına dakikada 600, adres
// başına dakikada 300.

function saat(): { simdi: () => number; ilerlet: (ms: number) => void } {
  let an = 1_000_000;
  return {
    simdi: () => an,
    ilerlet: (ms) => {
      an += ms;
    },
  };
}

// Bir isteği sayar; reddedildiyse sınır hatasını, kabul edildiyse tanımsız döner.
function say(
  sinir: GenelHizSiniri,
  tur: 'adres' | 'oturum',
  anahtar: string,
): SinirHatasi | undefined {
  try {
    if (tur === 'adres') {
      sinir.adresSay(anahtar);
    } else {
      sinir.oturumSay(anahtar);
    }
    return undefined;
  } catch (hata) {
    if (hata instanceof SinirHatasi) {
      return hata;
    }
    throw hata;
  }
}

describe('genel hız sınırı: sayılar', () => {
  it('sayılar kullanıcının seçimidir: oturum dakikada 600, adres dakikada 300', () => {
    expect(GENEL_HIZ_SINIRLARI).toEqual({
      oturum: { enCok: 600, dolumMs: 60_000 },
      adres: { enCok: 300, dolumMs: 60_000 },
    });
  });

  it('aynı adresten 300 istek kabul edilir, 301. istek cok_istek ile reddedilir ve saniye taşır', () => {
    const sinir = new GenelHizSiniri(saat().simdi);
    for (let i = 0; i < 300; i += 1) {
      sinir.adresSay('203.0.113.1');
    }

    const ret = say(sinir, 'adres', '203.0.113.1');

    expect(ret?.kod).toBe('cok_istek');
    // Dakikada 300 jeton: bir jeton 200 ms'de dolar; yukarı yuvarlanmış saniye 1'dir.
    expect(ret?.yenidenDenemeSn).toBe(1);
    expect(ret?.ayrinti).toEqual({ yenidenDenemeSn: 1 });
  });

  it('başka adresin hakkı etkilenmez', () => {
    const sinir = new GenelHizSiniri(saat().simdi);
    for (let i = 0; i < 300; i += 1) {
      sinir.adresSay('203.0.113.1');
    }

    expect(say(sinir, 'adres', '203.0.113.2')).toBeUndefined();
  });

  it('oturumun hakkı 600 istektir ve adres hakkından bağımsızdır', () => {
    const sinir = new GenelHizSiniri(saat().simdi);
    for (let i = 0; i < 300; i += 1) {
      sinir.adresSay('203.0.113.1');
    }
    for (let i = 0; i < 600; i += 1) {
      sinir.oturumSay('oturum-a');
    }

    expect(say(sinir, 'oturum', 'oturum-a')?.kod).toBe('cok_istek');
    expect(say(sinir, 'oturum', 'oturum-b')).toBeUndefined();
  });
});

describe('genel hız sınırı: dolum', () => {
  it('sınır dolduktan sonra zaman ilerleyince istekler yeniden kabul edilir; dolum hızı sabitle tutarlıdır', () => {
    const { simdi, ilerlet } = saat();
    const sinir = new GenelHizSiniri(simdi);
    for (let i = 0; i < 300; i += 1) {
      sinir.adresSay('203.0.113.1');
    }
    expect(say(sinir, 'adres', '203.0.113.1')).toBeDefined();

    // 60 000 ms / 300 = 200 ms'de bir jeton: 199 ms'de henüz yok, 200 ms'de bir tane var.
    ilerlet(199);
    expect(say(sinir, 'adres', '203.0.113.1')).toBeDefined();
    ilerlet(1);
    expect(say(sinir, 'adres', '203.0.113.1')).toBeUndefined();
    expect(say(sinir, 'adres', '203.0.113.1')).toBeDefined();

    // Bir dakika boşta kalan kova tümüyle dolar: yine 300 istek, 301. reddedilir.
    ilerlet(60_000);
    for (let i = 0; i < 300; i += 1) {
      expect(say(sinir, 'adres', '203.0.113.1')).toBeUndefined();
    }
    expect(say(sinir, 'adres', '203.0.113.1')).toBeDefined();
  });

  it('oturum kovası 100 ms başına bir jeton dolar (60 000 / 600)', () => {
    const { simdi, ilerlet } = saat();
    const sinir = new GenelHizSiniri(simdi);
    for (let i = 0; i < 600; i += 1) {
      sinir.oturumSay('oturum-a');
    }

    ilerlet(99);
    expect(say(sinir, 'oturum', 'oturum-a')).toBeDefined();
    ilerlet(1);
    expect(say(sinir, 'oturum', 'oturum-a')).toBeUndefined();
  });

  it('bekleme süresi eksik jetonun dolum süresidir, yukarı yuvarlanmış saniye', () => {
    const { simdi } = saat();
    // Dakikada 2 jeton: bir jeton 30 s'de dolar.
    const kovalar = new JetonKovalari(2, 60_000, simdi);
    expect(kovalar.al('a')).toBeUndefined();
    expect(kovalar.al('a')).toBeUndefined();

    expect(kovalar.al('a')).toBe(30);
  });
});

describe('genel hız sınırı: bellek', () => {
  it('boşta kalan anahtarların kovaları atılır: çok sayıda farklı anahtardan sonra tutulan kova sayısı sınırlı kalır', () => {
    const { simdi, ilerlet } = saat();
    const kovalar = new JetonKovalari(300, 60_000, simdi);

    // Her 10 ms'de yeni bir anahtar: 100 000 anahtar 1 000 saniyeye yayılır. Bir dakikada 6 000
    // anahtar gelir; bir dakika boşta kalan kova dolmuştur ve atılır.
    for (let i = 0; i < 100_000; i += 1) {
      kovalar.al(`anahtar-${String(i)}`);
      ilerlet(10);
    }

    expect(kovalar.boyut).toBeLessThanOrEqual(6_001);
  });

  it('atılan kova yeni kovayla aynıdır: bir dakika boşta kalan anahtar tam hakla başlar', () => {
    const { simdi, ilerlet } = saat();
    const kovalar = new JetonKovalari(3, 60_000, simdi);
    kovalar.al('a');
    kovalar.al('a');
    kovalar.al('a');

    ilerlet(60_000);
    kovalar.al('b');

    expect(kovalar.boyut).toBe(1);
    expect([kovalar.al('a'), kovalar.al('a'), kovalar.al('a')]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(kovalar.al('a')).toBeDefined();
  });

  it('kullanılmaya devam eden anahtarın kovası atılmaz', () => {
    const { simdi, ilerlet } = saat();
    const kovalar = new JetonKovalari(3, 60_000, simdi);
    kovalar.al('a');
    kovalar.al('a');
    kovalar.al('a');

    // 'a' her 20 s'de bir istek yapar (jeton 20 s'de dolar); 'b' arada gelir.
    for (let i = 0; i < 10; i += 1) {
      ilerlet(20_000);
      kovalar.al('b');
      expect(kovalar.al('a')).toBeUndefined();
    }

    expect(kovalar.al('a')).toBeDefined();
  });
});
