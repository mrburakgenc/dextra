import { accessibleBy } from '@casl/prisma/runtime';
import type {
  SartOgesi,
  YetenekSatiri,
} from '../../kimlik/domain/i-yetki-verisi.contract.js';
import type { AlanTipi } from '../domain/alan-tipi.js';
import type { KaynakKatalogu } from '../domain/kaynak-katalogu.js';
import { yetenekleriDerle } from './yetenek-derleyici.js';

const TALEP_TIPLERI: Record<string, AlanTipi> = {
  id: 'kimlik',
  durum: 'metin',
  tutar: 'sayi',
  sahibiId: 'kimlik',
  grupId: 'kimlik',
  acil: 'mantiksal',
  sonTarih: 'zaman',
  ekler: 'obur',
};

const KATALOG: KaynakKatalogu = {
  alanlar: (tur) => (tur === 'Talep' ? Object.keys(TALEP_TIPLERI) : undefined),
  alanTipleri: (tur) => (tur === 'Talep' ? TALEP_TIPLERI : undefined),
  bosOlabilirlik: () => undefined,
};

const KIMLIK = '60000000-0000-4000-8000-000000000001';

const ISTEYEN = 'kisi-1';

function satir(degisen: Partial<YetenekSatiri>): YetenekSatiri {
  return {
    yetenekId: 'y1',
    grupId: 'g1',
    rolId: 'r1',
    kaynak: 'Talep',
    eylem: 'oku',
    sart: [],
    butunKayitlar: false,
    butunBirimler: false,
    kolonlar: [],
    butunKolonlar: true,
    giremez: false,
    oncelik: 0,
    yasaktanMuaf: false,
    ...degisen,
  };
}

function derle(
  yetenekler: YetenekSatiri[],
  altGruplar: Record<string, string[]> = {},
) {
  return yetenekleriDerle({ yetenekler, altGruplar }, ISTEYEN, KATALOG);
}

describe('yetenek derleyici', () => {
  describe('kayıt sınırı', () => {
    it('bütün kayıtlar işaretli satır koşulsuz kural üretir', () => {
      const sonuc = derle([satir({ butunKayitlar: true })]);

      expect(sonuc.kurallar).toEqual([
        { yetenekId: 'y1', action: 'oku', subject: 'Talep' },
      ]);
      // Koşulsuz kural sorguya süzgeç eklemez.
      expect(accessibleBy(sonuc.yetenek, 'oku').ofType('Talep')).toEqual({});
    });

    it('işareti de şartı da olmayan satır kural üretmez ve bildirilmez', () => {
      const sonuc = derle([satir({})]);

      expect(sonuc.kurallar).toEqual([]);
      expect(sonuc.derlenmeyenler).toEqual([]);
      expect(accessibleBy(sonuc.yetenek, 'oku').ofType('Talep')).toEqual({
        OR: [],
      });
    });

    it('işaret ile şart birlikte gelen satır derlenmez ve bildirilir', () => {
      const sonuc = derle([
        satir({
          butunKayitlar: true,
          sart: [{ alan: 'durum', islec: 'esit', deger: 'acik' }],
        }),
      ]);

      expect(sonuc.kurallar).toEqual([]);
      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'y1', neden: 'bütün kayıtlar işareti şartla birlikte' },
      ]);
    });

    it('bütün kolonlar işareti kolon listesiyle birlikte gelen satır derlenmez ve bildirilir', () => {
      const sonuc = derle([
        satir({
          butunKayitlar: true,
          butunKolonlar: true,
          kolonlar: ['durum'],
        }),
      ]);

      expect(sonuc.kurallar).toEqual([]);
      expect(sonuc.derlenmeyenler).toEqual([
        {
          yetenekId: 'y1',
          neden: 'bütün kolonlar işareti kolon listesiyle birlikte',
        },
      ]);
    });

    it('şartlı satırın kuralı çevrilmiş koşulu taşır', () => {
      const sonuc = derle([
        satir({
          sart: [
            { alan: 'durum', islec: 'esit', deger: 'acik' },
            { alan: 'tutar', islec: 'kucuk', deger: 100 },
          ],
        }),
      ]);

      expect(sonuc.kurallar[0]?.conditions).toEqual({
        AND: [{ durum: { equals: 'acik' } }, { tutar: { lt: 100 } }],
      });
    });
  });

  describe('kolon sınırı', () => {
    it('kolonları sayan satırın kuralı yalnız o kolonları taşır', () => {
      const sonuc = derle([
        satir({
          butunKayitlar: true,
          butunKolonlar: false,
          kolonlar: ['id', 'durum'],
        }),
      ]);

      expect(sonuc.kurallar[0]?.fields).toEqual(['id', 'durum']);
    });

    it('bütün kolonlar işaretli satırın kuralı kolon sınırı taşımaz', () => {
      const sonuc = derle([satir({ butunKayitlar: true })]);

      expect(sonuc.kurallar[0]).not.toHaveProperty('fields');
    });

    it('bilinmeyen kolon adı atlanır, kalanlarla kural üretilir', () => {
      const sonuc = derle([
        satir({
          butunKayitlar: true,
          butunKolonlar: false,
          kolonlar: ['durum', 'yok'],
        }),
      ]);

      expect(sonuc.kurallar[0]?.fields).toEqual(['durum']);
    });

    it('atılınca dizisi boşalan satır kural üretmez', () => {
      const sonuc = derle([
        satir({ butunKayitlar: true, butunKolonlar: false, kolonlar: ['yok'] }),
      ]);

      expect(sonuc.kurallar).toEqual([]);
      expect(accessibleBy(sonuc.yetenek, 'oku').ofType('Talep')).toEqual({
        OR: [],
      });
    });

    it('kolonu da bütün kolonlar işareti de olmayan satır kural üretmez', () => {
      const sonuc = derle([
        satir({ butunKayitlar: true, butunKolonlar: false }),
      ]);

      expect(sonuc.kurallar).toEqual([]);
    });
  });

  describe('şemayla uyum', () => {
    it('şartında bilinmeyen alan olan satır derlenmez ve kimliğiyle bildirilir', () => {
      const sonuc = derle([
        satir({
          yetenekId: 'bozuk',
          sart: [{ alan: 'yok', islec: 'esit', deger: 'x' }],
        }),
        satir({ yetenekId: 'saglam', butunKayitlar: true }),
      ]);

      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'bozuk', neden: 'bilinmeyen alan: yok' },
      ]);
      expect(sonuc.kurallar.map((k) => k.yetenekId)).toEqual(['saglam']);
    });

    it('kolonlarının hepsi bilinmeyen satırda da şarttaki bilinmeyen alan kimliğiyle bildirilir ve kural üretmez', () => {
      const sonuc = derle([
        satir({
          yetenekId: 'bozuk',
          sart: [{ alan: 'yok', islec: 'esit', deger: 'x' }],
          butunKolonlar: false,
          kolonlar: ['olmayan'],
        }),
      ]);

      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'bozuk', neden: 'bilinmeyen alan: yok' },
      ]);
      expect(sonuc.kurallar).toEqual([]);
      expect(accessibleBy(sonuc.yetenek, 'oku').ofType('Talep')).toEqual({
        OR: [],
      });
    });

    it('bilinmeyen kaynağın satırı derlenmez ve bildirilir', () => {
      const sonuc = derle([satir({ kaynak: 'Yok', butunKayitlar: true })]);

      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'y1', neden: 'bilinmeyen kaynak: Yok' },
      ]);
    });
  });

  // TS-002 AK-44: her girdide bozuk satırın yanında sağlam bir satır vardır; bozuk satır derlenmez ve
  // nedeniyle bildirilir, sağlam satır derlenir.
  describe('şart değerinin ve işlecin kolon tipine uyumu', () => {
    function bozukVeSaglam(bozuk: SartOgesi) {
      return derle([
        satir({ yetenekId: 'bozuk', sart: [bozuk] }),
        satir({
          yetenekId: 'saglam',
          sart: [{ alan: 'durum', islec: 'esit', deger: 'acik' }],
        }),
      ]);
    }

    it.each<[AlanTipi, SartOgesi]>([
      ['metin', { alan: 'durum', islec: 'esit', deger: 'acik' }],
      ['sayi', { alan: 'tutar', islec: 'buyuk', deger: 100 }],
      ['mantiksal', { alan: 'acil', islec: 'esit', deger: true }],
      ['kimlik', { alan: 'sahibiId', islec: 'esit', deger: KIMLIK }],
      [
        'zaman',
        { alan: 'sonTarih', islec: 'kucuk', deger: '2026-11-25T10:00:00+03:00' },
      ],
    ])('%s alanında uyan değer derlenir', (_tip, oge) => {
      const sonuc = derle([satir({ sart: [oge] })]);

      expect(sonuc.derlenmeyenler).toEqual([]);
      expect(sonuc.kurallar).toHaveLength(1);
    });

    it.each<[string, SartOgesi]>([
      ['metin alanında sayı', { alan: 'durum', islec: 'esit', deger: 5 }],
      ['sayı alanında metin', { alan: 'tutar', islec: 'esit', deger: '100' }],
      ['sayı alanında ondalık', { alan: 'tutar', islec: 'esit', deger: 1.5 }],
      [
        'sayı alanında integer aralığının dışı',
        { alan: 'tutar', islec: 'buyuk', deger: 1e300 },
      ],
      [
        'mantıksal alanında metin',
        { alan: 'acil', islec: 'esit', deger: 'evet' },
      ],
      [
        'kimlik alanında kimlik biçiminde olmayan metin',
        { alan: 'sahibiId', islec: 'esit', deger: 'kisi-1' },
      ],
      ['kimlik alanında sayı', { alan: 'sahibiId', islec: 'esit', deger: 7 }],
      [
        'zaman alanında takvimde olmayan gün',
        { alan: 'sonTarih', islec: 'esit', deger: '2026-02-30T00:00:00Z' },
      ],
      [
        'zaman alanında saat dilimi olmayan yazım',
        { alan: 'sonTarih', islec: 'buyuk', deger: '2026-11-25T10:00:00' },
      ],
      [
        'zaman alanında yalnız tarih',
        { alan: 'sonTarih', islec: 'buyuk', deger: '2026-11-25' },
      ],
      [
        'zaman alanında 0000 yılı',
        { alan: 'sonTarih', islec: 'buyuk', deger: '0000-06-01T00:00:00Z' },
      ],
    ])('%s derlenmez ve bildirilir', (_ad, oge) => {
      const sonuc = bozukVeSaglam(oge);

      expect(sonuc.derlenmeyenler).toEqual([
        {
          yetenekId: 'bozuk',
          neden: `değer alanın tipine uymuyor: ${oge.alan}`,
        },
      ]);
      expect(sonuc.kurallar.map((k) => k.yetenekId)).toEqual(['saglam']);
    });

    it('listeli işleçte her öğe sınanır: uymayan tek öğe satırı derlenmez kılar', () => {
      const sonuc = bozukVeSaglam({
        alan: 'sahibiId',
        islec: 'listede',
        deger: [KIMLIK, 'kisi-1'],
      });

      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'bozuk', neden: 'değer alanın tipine uymuyor: sahibiId' },
      ]);
      expect(sonuc.kurallar.map((k) => k.yetenekId)).toEqual(['saglam']);
    });

    it('listeli işleçte öğelerin hepsi uyarsa satır derlenir', () => {
      const sonuc = derle([
        satir({
          sart: [
            { alan: 'tutar', islec: 'listede_degil', deger: [1, 2] },
            { alan: 'sahibiId', islec: 'listede', deger: [KIMLIK] },
          ],
        }),
      ]);

      expect(sonuc.derlenmeyenler).toEqual([]);
      expect(sonuc.kurallar[0]?.conditions).toEqual({
        AND: [{ tutar: { notIn: [1, 2] } }, { sahibiId: { in: [KIMLIK] } }],
      });
    });

    it('boş liste derlenmez ve bildirilir', () => {
      const sonuc = bozukVeSaglam({
        alan: 'durum',
        islec: 'listede',
        deger: [],
      });

      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'bozuk', neden: 'boş liste: durum' },
      ]);
      expect(sonuc.kurallar.map((k) => k.yetenekId)).toEqual(['saglam']);
    });

    it("'öbür' tipindeki alan şartta kullanılamaz", () => {
      const sonuc = bozukVeSaglam({ alan: 'ekler', islec: 'esit', deger: 'x' });

      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'bozuk', neden: 'şartta kullanılamayan alan: ekler' },
      ]);
      expect(sonuc.kurallar.map((k) => k.yetenekId)).toEqual(['saglam']);
    });

    it.each<[string, SartOgesi]>([
      ['metin alanında büyük', { alan: 'durum', islec: 'buyuk', deger: 'a' }],
      [
        'kimlik alanında küçük',
        { alan: 'sahibiId', islec: 'kucuk', deger: KIMLIK },
      ],
      [
        'mantıksal alanında listede',
        { alan: 'acil', islec: 'listede', deger: [true] },
      ],
      [
        'mantıksal alanında büyük ya da eşit',
        { alan: 'acil', islec: 'buyuk_esit', deger: true },
      ],
    ])('tipe uymayan işleç (%s) derlenmez ve bildirilir', (_ad, oge) => {
      const sonuc = bozukVeSaglam(oge);

      expect(sonuc.derlenmeyenler).toEqual([
        {
          yetenekId: 'bozuk',
          neden: `işleç alanın tipine uymuyor: ${oge.alan}`,
        },
      ]);
      expect(sonuc.kurallar.map((k) => k.yetenekId)).toEqual(['saglam']);
    });

    it('yer tutucu yalnız kimlik alanında yazılır', () => {
      const sonuc = bozukVeSaglam({
        alan: 'durum',
        islec: 'esit',
        deger: { yerTutucu: 'isteyen' },
      });

      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'bozuk', neden: 'yer tutucu alanın tipine uymuyor: durum' },
      ]);
      expect(sonuc.kurallar.map((k) => k.yetenekId)).toEqual(['saglam']);
    });
  });

  // Kullanıcı kararı (2026-11-28, GV-187): zaman değeri derlenirken tek yazıma (UTC, milisaniyeli, Z)
  // çevrilir; ekrana giden kural ile sunucunun koşulu aynı yazımı taşır.
  describe('zaman değerinin tek yazımı', () => {
    function kosulu(sart: SartOgesi[]) {
      return derle([satir({ sart })]).kurallar[0]?.conditions;
    }

    it('saat dilimli değer UTC yazımına çevrilir', () => {
      expect(
        kosulu([
          { alan: 'sonTarih', islec: 'kucuk', deger: '2026-06-01T02:00:00+03:00' },
        ]),
      ).toEqual({ AND: [{ sonTarih: { lt: '2026-05-31T23:00:00.000Z' } }] });
    });

    it('milisaniyesiz değer milisaniyeli yazıma çevrilir', () => {
      expect(
        kosulu([{ alan: 'sonTarih', islec: 'esit', deger: '2026-06-01T00:00:00Z' }]),
      ).toEqual({ AND: [{ sonTarih: { equals: '2026-06-01T00:00:00.000Z' } }] });
    });

    it('listeli işleçte her öğe çevrilir', () => {
      expect(
        kosulu([
          {
            alan: 'sonTarih',
            islec: 'listede',
            deger: ['2026-06-01T03:00:00+03:00', '2026-07-01T00:00:00Z'],
          },
        ]),
      ).toEqual({
        AND: [
          {
            sonTarih: {
              in: ['2026-06-01T00:00:00.000Z', '2026-07-01T00:00:00.000Z'],
            },
          },
        ],
      });
    });

    it('zaten tek yazımda olan değer aynı kalır', () => {
      expect(
        kosulu([
          { alan: 'sonTarih', islec: 'buyuk', deger: '2026-06-01T00:00:00.000Z' },
        ]),
      ).toEqual({ AND: [{ sonTarih: { gt: '2026-06-01T00:00:00.000Z' } }] });
    });

    it('metin, sayı ve kimlik değerleri olduğu gibi kalır', () => {
      expect(
        kosulu([
          { alan: 'durum', islec: 'esit', deger: '2026-06-01T00:00:00Z' },
          { alan: 'tutar', islec: 'buyuk', deger: 100 },
          { alan: 'sahibiId', islec: 'listede', deger: [KIMLIK] },
        ]),
      ).toEqual({
        AND: [
          { durum: { equals: '2026-06-01T00:00:00Z' } },
          { tutar: { gt: 100 } },
          { sahibiId: { in: [KIMLIK] } },
        ],
      });
    });

    it('bilinmeyen işleçli zaman öğesi çevrilmez; satır derlenmez ve bildirilir', () => {
      const sonuc = derle([
        satir({
          sart: [
            { alan: 'sonTarih', islec: 'bos', deger: true } as unknown as SartOgesi,
          ],
        }),
      ]);

      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'y1', neden: 'bilinmeyen işleç: bos' },
      ]);
    });

    it('yasakta hem kuralın koşulu hem "kesin tutmuyor" koşulu tek yazımı taşır', () => {
      const yasak = derle([
        satir({
          giremez: true,
          sart: [
            { alan: 'sonTarih', islec: 'esit', deger: '2026-06-01T03:00:00+03:00' },
          ],
        }),
      ]).butunKurallar[0];

      expect(yasak?.conditions).toEqual({
        AND: [{ sonTarih: { equals: '2026-06-01T00:00:00.000Z' } }],
      });
      expect(yasak?.kesinTutmuyor).toEqual({
        OR: [{ sonTarih: { not: '2026-06-01T00:00:00.000Z' } }],
      });
    });
  });

  describe('yer tutucular', () => {
    it('üç yer tutucu verilen değerlere çözülür', () => {
      const sonuc = derle(
        [
          satir({
            sart: [
              {
                alan: 'sahibiId',
                islec: 'esit',
                deger: { yerTutucu: 'isteyen' },
              },
              {
                alan: 'grupId',
                islec: 'esit',
                deger: { yerTutucu: 'yetenek_grubu' },
              },
              {
                alan: 'grupId',
                islec: 'listede',
                deger: { yerTutucu: 'yetenek_grubu_ve_alti' },
              },
            ],
          }),
        ],
        { g1: ['g1', 'g2', 'g3'] },
      );

      expect(sonuc.derlenmeyenler).toEqual([]);
      expect(sonuc.kurallar[0]?.conditions).toEqual({
        AND: [
          { sahibiId: { equals: ISTEYEN } },
          { grupId: { equals: 'g1' } },
          { grupId: { in: ['g1', 'g2', 'g3'] } },
        ],
      });
    });

    it('çözülemeyen yer tutucu satırı derlenmez kılar', () => {
      const sonuc = derle([
        satir({
          sart: [
            {
              alan: 'grupId',
              islec: 'listede',
              deger: { yerTutucu: 'yetenek_grubu_ve_alti' },
            },
          ],
        }),
      ]);

      expect(sonuc.kurallar).toEqual([]);
      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'y1', neden: 'yer tutucu çözülemedi: grupId' },
      ]);
    });

    it('boş listeye çözülen yer tutucu satırı derlenmez kılar', () => {
      const sonuc = derle(
        [
          satir({
            sart: [
              {
                alan: 'grupId',
                islec: 'listede',
                deger: { yerTutucu: 'yetenek_grubu_ve_alti' },
              },
            ],
          }),
        ],
        { g1: [] },
      );

      expect(sonuc.kurallar).toEqual([]);
      expect(sonuc.derlenmeyenler).toEqual([
        { yetenekId: 'y1', neden: 'yer tutucu çözülemedi: grupId' },
      ]);
    });
  });

  // Sözleşme: alt grup listesi grubun kendisini içerir. Derleyici listeyi olduğu gibi kullanır.
  describe('alt grup listesi', () => {
    const grupVeAltiSarti = [
      {
        alan: 'grupId',
        islec: 'listede' as const,
        deger: { yerTutucu: 'yetenek_grubu_ve_alti' as const },
      },
    ];

    it('grubun kendisini içeren liste kapsamı grubun kendisi ve altındakiler yapar', () => {
      const sonuc = derle([satir({ sart: grupVeAltiSarti })], {
        g1: ['g1', 'g2'],
      });

      expect(sonuc.derlenmeyenler).toEqual([]);
      expect(sonuc.kurallar[0]?.conditions).toEqual({
        AND: [{ grupId: { in: ['g1', 'g2'] } }],
      });
    });

    it('grubun kendisini içermeyen liste de derlenir; derleyici grubu eklemez, kapsam yalnız listedekilerdir', () => {
      const sonuc = derle([satir({ sart: grupVeAltiSarti })], { g1: ['g2'] });

      expect(sonuc.derlenmeyenler).toEqual([]);
      expect(sonuc.kurallar[0]?.conditions).toEqual({
        AND: [{ grupId: { in: ['g2'] } }],
      });
    });
  });

  describe('birleştirmeme', () => {
    const sonuc = derle([
      satir({
        yetenekId: 'y1',
        sart: [{ alan: 'durum', islec: 'esit', deger: 'acik' }],
      }),
      satir({
        yetenekId: 'y2',
        sart: [
          { alan: 'sahibiId', islec: 'esit', deger: { yerTutucu: 'isteyen' } },
        ],
      }),
    ]);
    const kosul1 = { AND: [{ durum: { equals: 'acik' } }] };
    const kosul2 = { AND: [{ sahibiId: { equals: ISTEYEN } }] };

    it('aynı tür ve eylem için iki satır kimliklerini taşıyan iki ayrı kural kalır', () => {
      expect(sonuc.kurallar).toEqual([
        {
          yetenekId: 'y1',
          action: 'oku',
          subject: 'Talep',
          conditions: kosul1,
        },
        {
          yetenekId: 'y2',
          action: 'oku',
          subject: 'Talep',
          conditions: kosul2,
        },
      ]);
      expect(sonuc.yetenek.rules).toEqual(sonuc.kurallar);
    });

    it('birleşik nesnenin koşulu ikisini veya ile taşır', () => {
      const kosul = accessibleBy(sonuc.yetenek, 'oku').ofType('Talep');

      expect(kosul).toEqual({
        OR: expect.arrayContaining([kosul1, kosul2]) as unknown,
      });
      expect((kosul as { OR: unknown[] }).OR).toHaveLength(2);
    });
  });

  // TS-008 "Derleme": kural önceliğini, etkisini ve muafiyetini taşır; yasak izin sayılmaz (KU-019).
  describe('etki, öncelik ve muafiyet', () => {
    it('satırın önceliği, etkisi ve muafiyeti bütün kurallardaki kurala geçer; izin kuralları bugünkü biçimde kalır', () => {
      const sonuc = derle([
        satir({ yetenekId: 'izin', butunKayitlar: true, oncelik: 20 }),
        satir({
          yetenekId: 'muaf',
          butunKayitlar: true,
          yasaktanMuaf: true,
        }),
        satir({
          yetenekId: 'yasak',
          sart: [{ alan: 'durum', islec: 'esit', deger: 'acik' }],
          kolonlar: ['tutar'],
          butunKolonlar: false,
          giremez: true,
          oncelik: 10,
        }),
      ]);

      expect(sonuc.butunKurallar).toEqual([
        {
          yetenekId: 'izin',
          action: 'oku',
          subject: 'Talep',
          giremez: false,
          oncelik: 20,
          yasaktanMuaf: false,
        },
        {
          yetenekId: 'muaf',
          action: 'oku',
          subject: 'Talep',
          giremez: false,
          oncelik: 0,
          yasaktanMuaf: true,
        },
        {
          yetenekId: 'yasak',
          action: 'oku',
          subject: 'Talep',
          fields: ['tutar'],
          conditions: { AND: [{ durum: { equals: 'acik' } }] },
          giremez: true,
          oncelik: 10,
          yasaktanMuaf: false,
          kesinTutmuyor: { OR: [{ durum: { not: 'acik' } }] },
        },
      ]);
      expect(sonuc.kurallar).toEqual([
        { yetenekId: 'izin', action: 'oku', subject: 'Talep' },
        { yetenekId: 'muaf', action: 'oku', subject: 'Talep' },
      ]);
      expect(sonuc.yetenek.rules).toEqual(sonuc.kurallar);
    });

    it('yalnız yasağı olan kişide kurallar ve yetenek nesnesi boştur: yasak izin sayılmaz', () => {
      const sonuc = derle([
        satir({ yetenekId: 'yasak', butunKayitlar: true, giremez: true }),
      ]);

      expect(sonuc.butunKurallar.map((k) => k.yetenekId)).toEqual(['yasak']);
      expect(sonuc.kurallar).toEqual([]);
      expect(sonuc.yetenek.possibleRulesFor('oku', 'Talep')).toEqual([]);
      expect(accessibleBy(sonuc.yetenek, 'oku').ofType('Talep')).toEqual({
        OR: [],
      });
    });
  });

  // TS-008 "Derleme"; KU-017; AK-2: yazıldığı hâliyle eksiksiz kural üretmeyen her yasak bozuktur ve o
  // eylem ve kaynak için koşulsuz, bütün kolonlu, öncelik 100 yasak olarak derlenir. Aynı bozukluk izin
  // satırında bugünkü sonucu verir.
  describe('bozuk yasak', () => {
    const GRUPLU: KaynakKatalogu = {
      alanlar: (tur) =>
        tur === 'Talep' || tur === 'Grup'
          ? Object.keys(TALEP_TIPLERI)
          : undefined,
      alanTipleri: (tur) =>
        tur === 'Talep' || tur === 'Grup' ? TALEP_TIPLERI : undefined,
      bosOlabilirlik: () => undefined,
    };
    const grupVeAlti = {
      alan: 'grupId',
      islec: 'listede' as const,
      deger: { yerTutucu: 'yetenek_grubu_ve_alti' as const },
    };
    const kural = (degisen: Record<string, unknown> = {}) => ({
      yetenekId: 'y1',
      action: 'oku',
      subject: 'Talep',
      ...degisen,
    });
    const derlenmez = (neden: string) => ({
      kurallar: [],
      derlenmeyenler: [{ yetenekId: 'y1', neden }],
    });
    const kuralYok = { kurallar: [], derlenmeyenler: [] };
    // Koşulsuz yasağın "kesin tutmuyor" koşulu hiçbir kaydı tutmaz (sart-cevirici.ts).
    const HICBIR_KAYIT = { id: { in: [] } };

    // [ad, satır, alt gruplar, bozukluğun türü ve nedeni, aynı satırın izin olarak bugünkü sonucu]
    it.each<
      [
        string,
        Partial<YetenekSatiri>,
        Record<string, string[]>,
        { tur: string; neden: string },
        { kurallar: unknown[]; derlenmeyenler: unknown[] },
      ]
    >([
      [
        'şartı çözülemeyen (yer tutucunun alt grup listesi yok)',
        { sart: [grupVeAlti] },
        {},
        { tur: 'derleme', neden: 'yer tutucu çözülemedi: grupId' },
        derlenmez('yer tutucu çözülemedi: grupId'),
      ],
      [
        'yer tutucusu boş listeye çözülen',
        { sart: [grupVeAlti] },
        { g1: [] },
        { tur: 'derleme', neden: 'yer tutucu çözülemedi: grupId' },
        derlenmez('yer tutucu çözülemedi: grupId'),
      ],
      [
        'şartının değer tipi bozuk',
        { sart: [{ alan: 'durum', islec: 'esit', deger: 5 }] },
        {},
        { tur: 'derleme', neden: 'değer alanın tipine uymuyor: durum' },
        derlenmez('değer alanın tipine uymuyor: durum'),
      ],
      [
        'şartının işleci alanın tipine uymayan',
        { sart: [{ alan: 'durum', islec: 'buyuk', deger: 'a' }] },
        {},
        { tur: 'derleme', neden: 'işleç alanın tipine uymuyor: durum' },
        derlenmez('işleç alanın tipine uymuyor: durum'),
      ],
      [
        'şartında boş liste olan',
        { sart: [{ alan: 'durum', islec: 'listede', deger: [] }] },
        {},
        { tur: 'derleme', neden: 'boş liste: durum' },
        derlenmez('boş liste: durum'),
      ],
      [
        'şartında şemada olmayan alan olan',
        { sart: [{ alan: 'yok', islec: 'esit', deger: 'x' }] },
        {},
        { tur: 'derleme', neden: 'bilinmeyen alan: yok' },
        derlenmez('bilinmeyen alan: yok'),
      ],
      [
        'bütün kayıtlar işaretini şartla taşıyan',
        {
          butunKayitlar: true,
          sart: [{ alan: 'durum', islec: 'esit', deger: 'acik' }],
        },
        {},
        { tur: 'derleme', neden: 'bütün kayıtlar işareti şartla birlikte' },
        derlenmez('bütün kayıtlar işareti şartla birlikte'),
      ],
      [
        'bütün kolonlar işaretini kolon listesiyle taşıyan',
        { butunKayitlar: true, kolonlar: ['durum'] },
        {},
        {
          tur: 'derleme',
          neden: 'bütün kolonlar işareti kolon listesiyle birlikte',
        },
        derlenmez('bütün kolonlar işareti kolon listesiyle birlikte'),
      ],
      [
        'kaynağı bilinmeyen',
        { kaynak: 'Yok', butunKayitlar: true },
        {},
        { tur: 'derleme', neden: 'bilinmeyen kaynak: Yok' },
        derlenmez('bilinmeyen kaynak: Yok'),
      ],
      [
        'ne bütün kayıtlar işareti ne şartı olan',
        {},
        {},
        { tur: 'bicim', neden: 'yasağın biçimi: kayit_siniri_yok' },
        kuralYok,
      ],
      [
        'ne bütün kolonlar işareti ne kolon listesi olan',
        { butunKayitlar: true, butunKolonlar: false },
        {},
        { tur: 'bicim', neden: 'yasağın biçimi: kolon_siniri_yok' },
        kuralYok,
      ],
      [
        'kolon listesinden tek ad düşen (liste boşalmasa da)',
        {
          butunKayitlar: true,
          butunKolonlar: false,
          kolonlar: ['durum', 'yok'],
        },
        {},
        { tur: 'kolon', neden: 'şemada olmayan kolon: yok' },
        { kurallar: [kural({ fields: ['durum'] })], derlenmeyenler: [] },
      ],
      [
        'kolon listesinin bütün adları düşen',
        { butunKayitlar: true, butunKolonlar: false, kolonlar: ['yok'] },
        {},
        { tur: 'kolon', neden: 'şemada olmayan kolon: yok' },
        kuralYok,
      ],
      [
        'kolon listesinde kimlik kolonu olan',
        {
          butunKayitlar: true,
          butunKolonlar: false,
          kolonlar: ['id', 'durum'],
        },
        {},
        { tur: 'bicim', neden: 'yasağın biçimi: kimlik_kolonu' },
        {
          kurallar: [kural({ fields: ['id', 'durum'] })],
          derlenmeyenler: [],
        },
      ],
      [
        'silme eylemine kolon listesiyle yazılmış',
        {
          eylem: 'sil',
          butunKayitlar: true,
          butunKolonlar: false,
          kolonlar: ['durum'],
        },
        {},
        { tur: 'bicim', neden: 'yasağın biçimi: kayit_duzeyi_eylemde_kolon' },
        {
          kurallar: [kural({ action: 'sil', fields: ['durum'] })],
          derlenmeyenler: [],
        },
      ],
      [
        'korunan kaynağın yazma eylemine yazılmış',
        { kaynak: 'Grup', eylem: 'sil', butunKayitlar: true },
        {},
        { tur: 'bicim', neden: 'yasağın biçimi: korunan_kaynak' },
        {
          kurallar: [kural({ action: 'sil', subject: 'Grup' })],
          derlenmeyenler: [],
        },
      ],
      [
        'önceliği 0–100 dışında olan',
        { butunKayitlar: true, oncelik: 101 },
        {},
        { tur: 'bicim', neden: 'yasağın biçimi: oncelik_araligi' },
        { kurallar: [kural()], derlenmeyenler: [] },
      ],
    ])('%s yasak', (_ad, degisen, altGruplar, bozukluk, izinSonucu) => {
      const ham = satir(degisen);
      const yasak = yetenekleriDerle(
        { yetenekler: [{ ...ham, giremez: true }], altGruplar },
        ISTEYEN,
        GRUPLU,
      );
      const izin = yetenekleriDerle(
        { yetenekler: [ham], altGruplar },
        ISTEYEN,
        GRUPLU,
      );

      expect(yasak.bozukYasaklar).toEqual([{ yetenekId: 'y1', ...bozukluk }]);
      expect(yasak.butunKurallar).toEqual([
        {
          yetenekId: 'y1',
          action: ham.eylem,
          subject: ham.kaynak,
          giremez: true,
          oncelik: 100,
          yasaktanMuaf: false,
          kesinTutmuyor: HICBIR_KAYIT,
        },
      ]);
      expect(yasak.kurallar).toEqual([]);
      expect(yasak.derlenmeyenler).toEqual([]);
      expect({
        kurallar: izin.kurallar,
        derlenmeyenler: izin.derlenmeyenler,
      }).toEqual(izinSonucu);
      expect(izin.bozukYasaklar).toEqual([]);
    });

    it('şartının biçimi bozuk gelen yasak atılmaz, bozuk yasak olarak derlenir', () => {
      const sonuc = derle([
        satir({ giremez: true, oncelik: 10, sartBicimiBozuk: true }),
      ]);

      expect(sonuc.bozukYasaklar).toEqual([
        { yetenekId: 'y1', tur: 'derleme', neden: 'şartın biçimi bozuk' },
      ]);
      expect(sonuc.butunKurallar).toEqual([
        {
          yetenekId: 'y1',
          action: 'oku',
          subject: 'Talep',
          giremez: true,
          oncelik: 100,
          yasaktanMuaf: false,
          kesinTutmuyor: HICBIR_KAYIT,
        },
      ]);
    });

    it('bozuk yasak muaflık bilgisini taşır; sağlam yasak ve izin bozuk sayılmaz, izin kurallarda kalır', () => {
      const sonuc = derle([
        satir({ yetenekId: 'izin', butunKayitlar: true }),
        satir({
          yetenekId: 'saglam',
          butunKayitlar: true,
          giremez: true,
          oncelik: 10,
        }),
        satir({
          yetenekId: 'bozuk',
          giremez: true,
          yasaktanMuaf: true,
          sart: [{ alan: 'yok', islec: 'esit', deger: 'x' }],
        }),
      ]);

      expect(sonuc.bozukYasaklar.map((y) => y.yetenekId)).toEqual(['bozuk']);
      expect(sonuc.butunKurallar.map((k) => [k.yetenekId, k.oncelik])).toEqual([
        ['izin', 0],
        ['saglam', 10],
        ['bozuk', 100],
      ]);
      expect(sonuc.butunKurallar[2]).toMatchObject({ yasaktanMuaf: true });
      expect(sonuc.butunKurallar[2]).not.toHaveProperty('conditions');
      expect(sonuc.butunKurallar[2]).not.toHaveProperty('fields');
      expect(sonuc.kurallar.map((k) => k.yetenekId)).toEqual(['izin']);
    });

    // Okuma, Prisma koşulunu geri ayrıştırmaz: koşul derlenirken çözülmüş şarttan üretilir.
    it('sağlam yasak "kesin tutmuyor" koşulunu çözülmüş şarttan hazır taşır; izin taşımaz', () => {
      const sonuc = yetenekleriDerle(
        {
          yetenekler: [
            satir({ yetenekId: 'izin', butunKayitlar: true }),
            satir({ yetenekId: 'butun', butunKayitlar: true, giremez: true }),
            satir({
              yetenekId: 'sartli',
              giremez: true,
              sart: [grupVeAlti, { alan: 'tutar', islec: 'buyuk', deger: 5 }],
            }),
          ],
          altGruplar: { g1: ['g1', 'g2'] },
        },
        ISTEYEN,
        { ...GRUPLU, bosOlabilirlik: () => ({ grupId: false, tutar: true }) },
      );

      expect(sonuc.bozukYasaklar).toEqual([]);
      expect(sonuc.butunKurallar[0]).not.toHaveProperty('kesinTutmuyor');
      expect(sonuc.butunKurallar[1]?.kesinTutmuyor).toEqual(HICBIR_KAYIT);
      expect(sonuc.butunKurallar[2]?.kesinTutmuyor).toEqual({
        OR: [
          { grupId: { notIn: ['g1', 'g2'] } },
          { tutar: { lte: 5 } },
          { tutar: { equals: null } },
        ],
      });
    });
  });

  it('hiç kuralı olmayan tür için koşulun OR anahtarı boş dizidir', () => {
    const sonuc = derle([satir({ butunKayitlar: true })]);

    expect(accessibleBy(sonuc.yetenek, 'oku').ofType('Baska')).toEqual({
      OR: [],
    });
    expect(accessibleBy(sonuc.yetenek, 'sil').ofType('Talep')).toEqual({
      OR: [],
    });
  });
});
