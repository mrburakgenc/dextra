import {
  type BeforeApplicationShutdown,
  Inject,
  Module,
  type OnApplicationBootstrap,
  Optional,
} from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { Registrar } from '../database/infrastructure/registrar.js';
import { UnitOfWork } from '../database/infrastructure/unit-of-work.js';
import { KOMUT_BAGLAMI } from './komut-baglami.module.js';
import { IS_KUYRUGU, type IsKuyrugu } from './domain/kuyruk/is-kuyrugu.js';
import { KuyrukModule } from './kuyruk.module.js';
import { islenenOlayRepoKaydet } from './infrastructure/tuketici/islenen-olay.prisma-repository.js';
import { IslenenOlayTemizligi } from './infrastructure/tuketici/islenen-olay-temizligi.js';
import { AboneDefteri } from './application/olay/abone-defteri.js';
import { OlayAktarici } from './infrastructure/olay/olay-aktarici.js';
import { outboxOlayRepoKaydet } from './infrastructure/olay/outbox-olay.prisma-repository.js';

// Olay yolu: abone defteri, olay aktarıcısı ve kuyruk kapısı. Dışa abone defteri ve kuyruk kapısı
// verilir; tüketici tabanı (tuketiciBaslat) Unit of Work ile kuyruk kapısını bunlardan alır. Aktarıcı
// yalnız ölçülerini okuyan ölçü ucu için dışa verilir (TS-011 "Yapı" A 2).
// Aktarıcının ve işlenen olay temizliğinin döngüleri uygulama açılınca başlar (komut bağlamında
// başlamaz; komut-baglami.module.ts), kapanırken veritabanı ve kuyruk bağlantıları kapanmadan
// (onApplicationShutdown) önce durur.
// Kuyruk göçü burada koşmaz.
@Module({
  imports: [DatabaseModule, KuyrukModule],
  providers: [
    AboneDefteri,
    {
      provide: OlayAktarici,
      useFactory: (
        uow: UnitOfWork,
        defter: AboneDefteri,
        kuyruk: IsKuyrugu,
      ): OlayAktarici => new OlayAktarici(uow, defter, kuyruk),
      inject: [UnitOfWork, AboneDefteri, IS_KUYRUGU],
    },
    {
      provide: IslenenOlayTemizligi,
      useFactory: (uow: UnitOfWork): IslenenOlayTemizligi =>
        new IslenenOlayTemizligi(uow),
      inject: [UnitOfWork],
    },
  ],
  exports: [AboneDefteri, KuyrukModule, OlayAktarici],
})
export class OlayModule
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  constructor(
    registrar: Registrar,
    private readonly aktarici: OlayAktarici,
    private readonly temizlik: IslenenOlayTemizligi,
    @Optional()
    @Inject(KOMUT_BAGLAMI)
    private readonly komutBaglami: true | undefined,
  ) {
    outboxOlayRepoKaydet(registrar);
    islenenOlayRepoKaydet(registrar);
  }

  onApplicationBootstrap(): void {
    if (this.komutBaglami === undefined) {
      this.aktarici.baslat();
      this.temizlik.baslat();
    }
  }

  async beforeApplicationShutdown(): Promise<void> {
    await Promise.all([this.aktarici.durdur(), this.temizlik.durdur()]);
  }
}
