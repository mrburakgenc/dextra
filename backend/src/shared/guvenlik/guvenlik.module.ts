import {
  type BeforeApplicationShutdown,
  Inject,
  Module,
  type OnApplicationBootstrap,
  Optional,
} from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { DatabaseModule } from '../database/database.module.js';
import { Registrar } from '../database/infrastructure/registrar.js';
import { UnitOfWork } from '../database/infrastructure/unit-of-work.js';
import { Dongu } from '../messaging/infrastructure/aktarim/dongu.js';
import { KOMUT_BAGLAMI } from '../messaging/komut-baglami.module.js';
import { BelirtecServisi } from './application/belirtec.js';
import {
  DenemeSiniri,
  TEMIZLIK_PARTI_BOYU,
} from './application/deneme-siniri.js';
import { GenelHizSiniri } from './application/genel-hiz-siniri.js';
import { IstemciAdresiDogrulayici } from './application/istemci-adresi-imzasi.js';
import { IMZASIZ_LISTESI, IMZASIZ_UCLAR } from './domain/imzasiz-uclar.js';
import {
  SIR_SINAYAN_LISTESI,
  SIR_SINAYAN_UCLAR,
} from './domain/sir-sinayan-uclar.js';
import {
  YALNIZ_KENDISI_LISTESI,
  YALNIZ_KENDISI_UCLARI,
} from './domain/yalniz-kendisi-listesi.js';
import { denemeSayaciRepoKaydet } from './infrastructure/deneme-sayaci.prisma-repository.js';
import { IsaretDenetimi } from './infrastructure/isaret-denetimi.js';

// Deneme sayacının temizliği: iki koşu arasındaki süre (pencerenin uzunluğu) ve hata sonrası bekleme.
export const DENEME_TEMIZLIK_ARALIGI_MS = 15 * 60 * 1000;
const TEMIZLIK_HATASI_TABAN_BEKLEME_MS = 1000;
const TEMIZLIK_HATASI_UST_BEKLEME_MS = 60_000;

// Kimlik guard'ının ortak parçaları (TS-002 AK-6, AK-8, AK-12). Belirteç anahtarları ve aracı katman
// sırrı ortamdan, uygulama kurulurken okunur: eksik anahtar, eksik ya da 32 karakterden kısa sır
// uygulamayı açtırmaz. İşaret denetimi açılışta bütün uçlara bakar. Guard'ın kendisi kök modülde
// bağlanır, çünkü OturumDenetimi sözleşmesinin uygulaması orada bağlanır (shared feature'ı içe
// aktarmaz). Deneme sınırı (TS-010 "Yapı" A) da buradadır: sayacın repository'si kurulurken kaydedilir;
// penceresi geçmiş satırları silen döngü uygulama açılınca başlar (komut bağlamında başlamaz), kapanırken
// veritabanı bağlantıları kapanmadan önce durur (TS-010 AK-9). Genel hız sınırının kovaları (TS-010
// "Yapı" B) ve imzasız çağrılabilen uçlar listesi de buradadır; onları kullanan iki sayaç guard'ı kök
// modülde, kimlik guard'ının önüne ve arkasına bağlanır.
@Module({
  imports: [DiscoveryModule, DatabaseModule],
  providers: [
    {
      provide: BelirtecServisi,
      useFactory: () => new BelirtecServisi(process.env),
    },
    {
      provide: IstemciAdresiDogrulayici,
      useFactory: () => new IstemciAdresiDogrulayici(process.env),
    },
    {
      provide: DenemeSiniri,
      useFactory: (uow: UnitOfWork): DenemeSiniri => new DenemeSiniri(uow),
      inject: [UnitOfWork],
    },
    {
      provide: GenelHizSiniri,
      useFactory: (): GenelHizSiniri => new GenelHizSiniri(),
    },
    { provide: YALNIZ_KENDISI_LISTESI, useValue: YALNIZ_KENDISI_UCLARI },
    { provide: SIR_SINAYAN_LISTESI, useValue: SIR_SINAYAN_UCLAR },
    { provide: IMZASIZ_LISTESI, useValue: IMZASIZ_UCLAR },
    IsaretDenetimi,
  ],
  exports: [
    BelirtecServisi,
    IstemciAdresiDogrulayici,
    DenemeSiniri,
    GenelHizSiniri,
    IMZASIZ_LISTESI,
  ],
})
export class GuvenlikModule
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly temizlikDongusu: Dongu;

  constructor(
    registrar: Registrar,
    denemeSiniri: DenemeSiniri,
    @Optional()
    @Inject(KOMUT_BAGLAMI)
    private readonly komutBaglami: true | undefined,
  ) {
    denemeSayaciRepoKaydet(registrar);
    this.temizlikDongusu = new Dongu({
      ad: 'deneme-temizlik',
      adim: async () =>
        (await denemeSiniri.temizle()) === TEMIZLIK_PARTI_BOYU,
      bosBeklemeMs: DENEME_TEMIZLIK_ARALIGI_MS,
      hataBeklemeTabanMs: TEMIZLIK_HATASI_TABAN_BEKLEME_MS,
      hataBeklemeUstMs: TEMIZLIK_HATASI_UST_BEKLEME_MS,
    });
  }

  onApplicationBootstrap(): void {
    if (this.komutBaglami === undefined) {
      this.temizlikDongusu.baslat();
    }
  }

  beforeApplicationShutdown(): Promise<void> {
    return this.temizlikDongusu.durdur();
  }
}
