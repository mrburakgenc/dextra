// İşlenen olay kayıtlarının dönemsel temizliği (TS-012 Yapı 5, AK-3): tamamlanmasının üzerinden
// saklama süresi geçmiş kayıtlar partiler hâlinde silinir; tamamlanmamış (sahiplenilmiş) kayıt
// silinmez. Döngü olay aktarıcısının temizliğiyle aynı kalıptadır: dolu parti silindiyse beklemeden,
// değilse aralık kadar sonra yeniden koşar.
import type { UnitOfWork } from '../../../database/infrastructure/unit-of-work.js';
import { Dongu } from '../aktarim/dongu.js';
import { ISLENEN_OLAY_REPO } from '../../domain/tuketici/i-islenen-olay.repository.js';

// Temizliğin iki koşusu arasındaki süre ve bir partide en çok silinen işlenen olay kaydı.
export const ISLENEN_OLAY_TEMIZLIK_ARALIGI_MS = 3_600_000;
export const ISLENEN_OLAY_TEMIZLIK_PARTI_BOYU = 1000;
// Adım hata verdiyse bekleme: ilk seferde taban, her ardışık seferde iki katı, üst sınırda durur.
export const ISLENEN_OLAY_TEMIZLIK_HATA_TABAN_MS = 1000;
export const ISLENEN_OLAY_TEMIZLIK_HATA_UST_MS = 60_000;

export class IslenenOlayTemizligi {
  private readonly dongu = new Dongu({
    adim: async () =>
      (await this.temizle()) === ISLENEN_OLAY_TEMIZLIK_PARTI_BOYU,
    bosBeklemeMs: ISLENEN_OLAY_TEMIZLIK_ARALIGI_MS,
    hataBeklemeTabanMs: ISLENEN_OLAY_TEMIZLIK_HATA_TABAN_MS,
    hataBeklemeUstMs: ISLENEN_OLAY_TEMIZLIK_HATA_UST_MS,
    ad: IslenenOlayTemizligi.name,
  });

  constructor(private readonly uow: UnitOfWork) {}

  // Döngüyü başlatır; ilk adım hemen koşar.
  baslat(): void {
    this.dongu.baslat();
  }

  // Süren adımı bitirir; döndükten sonra açık zamanlayıcı kalmaz.
  durdur(): Promise<void> {
    return this.dongu.durdur();
  }

  // Bir parti eski kaydı siler, silinen sayıyı döner.
  temizle(): Promise<number> {
    return this.uow.run((islem) =>
      islem
        .repo(ISLENEN_OLAY_REPO)
        .eskileriSil(ISLENEN_OLAY_TEMIZLIK_PARTI_BOYU),
    );
  }
}
