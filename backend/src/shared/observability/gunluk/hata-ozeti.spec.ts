// Hata özetinin testi (KR-013 Seçim 9, taslak: "Metin hiç yazılmasın"). Özet hatanın sınıfını, varsa
// metin türündeki kodunu ve yığının çerçeve satırlarını taşır; hatanın metninin hiçbir satırını ve
// Error olmayan değerin kendisini taşımaz. Koşturma:
//   node backend/node_modules/vitest/vitest.mjs run --root backend src/shared/observability/gunluk/hata-ozeti.spec.ts
import { hataOzeti } from './hata-ozeti.js';

const ISARET = 'SIZINTI5551234';
// Testin kendi dosyasını gösteren gerçek bir yığın çerçevesi.
const KENDI_CERCEVEM = /^\s+at .*hata-ozeti\.spec\.ts/m;

function isaretsiz(satir: string): void {
  expect(satir).not.toContain(ISARET);
}

describe('hataOzeti', () => {
  it('tek satırlı metin özete girmez; sınıf ve testin kendi çerçevesi girer', () => {
    const satir = hataOzeti(new TypeError(`değer ${ISARET} geçersiz`));

    isaretsiz(satir);
    expect(satir.split('\n')[0]).toBe('TypeError');
    expect(satir).toMatch(KENDI_CERCEVEM);
  });

  it('çok satırlı metnin hiçbir satırı özete girmez (işaret ikinci ve sonraki satırlarda)', () => {
    const satir = hataOzeti(
      new Error(`ilk satır\nikinci ${ISARET}\nüçüncü ${ISARET}\n}`),
    );

    isaretsiz(satir);
    expect(satir).not.toContain('ikinci');
    expect(satir).not.toContain('üçüncü');
    expect(satir).toMatch(KENDI_CERCEVEM);
  });

  it('metninde çerçeveye benzeyen satır taşıyan hatada o satır özete girmez', () => {
    const satir = hataOzeti(
      new Error(`ilk satır\n    at ${ISARET} (/sahte/yol.ts:1:1)\nson`),
    );

    isaretsiz(satir);
    expect(satir).not.toContain('/sahte/yol.ts');
    expect(satir).toMatch(KENDI_CERCEVEM);
  });

  it('adı kurulduktan sonra değiştirilmiş hatada metin girmez; güncel ad girer', () => {
    const hata = new Error(`satır ${ISARET}\n    at ${ISARET} (/sahte.ts:1:1)`);
    hata.name = 'DegisikAd';

    const satir = hataOzeti(hata);

    isaretsiz(satir);
    expect(satir.split('\n')[0]).toBe('DegisikAd');
    expect(satir).toMatch(KENDI_CERCEVEM);
  });

  it('metin türündeki kod sınıfın yanına yazılır; metin türünde olmayan kod yazılmaz', () => {
    const kodlu = Object.assign(new TypeError(`ham sorgu ${ISARET}`), {
      code: 'P2010',
    });
    const sayiKodlu = Object.assign(new Error(ISARET), { code: 42 });

    const satir = hataOzeti(kodlu);

    isaretsiz(satir);
    expect(satir.split('\n')[0]).toBe('TypeError (kod P2010)');
    expect(satir).toMatch(KENDI_CERCEVEM);
    expect(hataOzeti(sayiKodlu).split('\n')[0]).toBe('Error');
  });

  it('meta ve cause içeriği özete girmez', () => {
    const hata = Object.assign(
      new Error('üst', { cause: new Error(`neden ${ISARET}`) }),
      { meta: { deger: ISARET } },
    );

    isaretsiz(hataOzeti(hata));
  });

  it.each([
    ['dizgi', `atılan ${ISARET}`, 'string'],
    ['nesne', { ileti: ISARET }, 'object'],
  ])('Error olmayan atılan değerde (%s) yalnız tür yazılır', (_ad, deger, tur) => {
    expect(hataOzeti(deger)).toBe(tur);
  });
});
