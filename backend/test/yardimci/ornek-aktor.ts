// Yetki kapısına dokunmayan tüketici testlerinin sistem aktörü (GV-196; ürün kodu değil). Tüketici
// tabanı her işi bir aktörün yetkisiyle çalıştırır (TS-012 Yapı 1); bu testlerin işleyicileri yetki
// okumadığı için aktör kuralsızdır ve yetki belleği yetki verisinin sınırında boş veriyle kurulur.
import type { TuketiciKaydi } from '../../src/shared/messaging/infrastructure/tuketici/tuketici-tabani.js';
import { prismaKaynakKatalogu } from '../../src/shared/yetki/infrastructure/prisma-kaynak-katalogu.js';
import { YetkiBellegi } from '../../src/shared/yetki/infrastructure/yetki-bellegi.js';

export const ORNEK_AKTOR_ID = '7a000000-0000-4000-8000-000000000001';

// Hiçbir kişinin üyeliği ve yeteneği olmayan yetki verisiyle kurulmuş yetki belleği.
export function kuralsizYetkiBellegi(): YetkiBellegi {
  const surumler = { kisiSurumu: 0, genelSurum: 0 };
  return new YetkiBellegi(
    {
      surumler: () => Promise.resolve(surumler),
      kisininSatirlari: () =>
        Promise.resolve({
          ...surumler,
          uyelikler: [],
          yetenekler: [],
          altGruplar: {},
        }),
    },
    prismaKaynakKatalogu([]),
  );
}

// Örnek aktörle çalışan tüketicinin kaydı.
export function ornekKayit(ad: string): TuketiciKaydi {
  return { ad, aktorId: ORNEK_AKTOR_ID };
}
