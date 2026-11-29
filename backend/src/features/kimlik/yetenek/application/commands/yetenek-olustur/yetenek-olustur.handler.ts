// Yetenek yaz işinin işleyicisi (TS-002 "İşlem sınırları", AK-39; KR-008 Seçim 5, 7, 11, 17, 21, 34).
import { Inject, Injectable } from '@nestjs/common';
import { yeniKimlik } from '../../../../../../shared/database/domain/kimlik.js';
import { UnitOfWork } from '../../../../../../shared/database/infrastructure/unit-of-work.js';
import { GenelSayac } from '../../../../_shared/application/genel-sayac.js';
import { YAZILMAMIS_ETKI } from '../../../domain/entities/yetenek.entity.js';
import {
  type IYetenekYazmaRepo,
  YETENEK_REPO,
  YETENEK_YAZMA_REPO,
} from '../../../domain/repositories/i-yetenek.repository.js';
import { YetenekYazimi } from '../../_shared/yetenek-yazimi.js';
import type { YetenekOlusturKomutu } from './yetenek-olustur.command.js';
import type { YetenekOlusturSonucu } from './yetenek-olustur.result.js';

// İşin adı; kapının notuna yazılır.
const IS_ADI = 'kimlik:yetenek-olustur';

// Tek işlemde: genel sayaç satırı kilitlenir ve artırılır; satır yazma kararından geçer (grup ve rol
// canlılığı, izin, kolonlar, şartın derlenmesi, korunan kaynak); satır yetki kapısından
// (Yetenek:olustur yeteneğiyle) yazılır. Olay yazılmaz (AK-39).
@Injectable()
export class YetenekOlusturHandler {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly genelSayac: GenelSayac,
    private readonly yazim: YetenekYazimi,
    @Inject(YETENEK_YAZMA_REPO) private readonly yazma: IYetenekYazmaRepo,
  ) {}

  calistir({
    grupId,
    rolId,
    izinId,
    giremez = YAZILMAMIS_ETKI.giremez,
    oncelik = YAZILMAMIS_ETKI.oncelik,
    icerik,
  }: YetenekOlusturKomutu): Promise<YetenekOlusturSonucu> {
    return this.uow.run(async (islem) => {
      await this.genelSayac.kilitle(islem, { artir: true });
      // İsteyenin göremediği grup ya da rol var olmayan kayıt gibi işlenir (TS-011 "Yapı" 8; değişmez:
      // grup-sil). İzni yazım zaten okuma süzgecinden okur.
      const gorunur = await islem
        .repo(YETENEK_REPO)
        .hedeflerGorunurMu({ grupId, rolId });
      const yetenek = await this.yazim.kur(
        islem,
        {
          grupId: gorunur.grupId ? grupId : yeniKimlik(),
          rolId: gorunur.rolId ? rolId : yeniKimlik(),
          izinId,
        },
        icerik,
        { giremez, oncelik },
      );
      return { id: await this.yazma.olustur(islem, IS_ADI, yetenek) };
    });
  }
}
