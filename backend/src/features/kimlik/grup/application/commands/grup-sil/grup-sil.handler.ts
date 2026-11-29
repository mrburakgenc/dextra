// Grubu sil işinin işleyicisi (TS-002 "İşlem sınırları"; AK-39; KR-008 Seçim 22 ve 27).
import { Inject, Injectable } from '@nestjs/common';
import { yeniKimlik } from '../../../../../../shared/database/domain/kimlik.js';
import { UnitOfWork } from '../../../../../../shared/database/infrastructure/unit-of-work.js';
import { KodluHata } from '../../../../../../shared/http/domain/kodlu-hata.js';
import { ButunlukSorusu } from '../../../../_shared/application/butunluk-sorusu.js';
import { GenelSayac } from '../../../../_shared/application/genel-sayac.js';
import {
  type GrupSilmeReddi,
  grupSilmeKarari,
} from '../../../domain/entities/grup.entity.js';
import {
  GRUP_OKUMA_REPO,
  GRUP_YAZMA_REPO,
  type IGrupYazmaRepo,
} from '../../../domain/repositories/i-grup.repository.js';
import type { GrupSilKomutu } from './grup-sil.command.js';

// İşin adı; kapının notuna yazılır.
const IS_ADI = 'kimlik:grup-sil';

// Varlığın reddi bugünkü HTTP cevabına çevrilir.
const RET_ILETISI: Record<GrupSilmeReddi, string> = {
  kok: 'Kök grup silinemez',
  dolu: 'Dolu grup silinemez',
};

// Tek işlemde: genel sayaç satırı kilitlenir ve artırılır; kök grup ve dolu grup (canlı alt grubu,
// üyeliği ya da yeteneği olan) kilit altında bütünlük sorusuyla sorulup varlığın kararıyla reddedilir
// (cakisma); grup oluşturma, taşıma, üyelik verme ve yetenek yazma da aynı satırı kilitlediği için
// arada grup dolmaz. Satır yetki kapısından (Grup:sil yeteneğiyle) yumuşak silinir. Olay yazılmaz (AK-39).
@Injectable()
export class GrupSilHandler {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly genelSayac: GenelSayac,
    private readonly butunluk: ButunlukSorusu,
    @Inject(GRUP_YAZMA_REPO) private readonly yazma: IGrupYazmaRepo,
  ) {}

  calistir({ id: istenen }: GrupSilKomutu): Promise<void> {
    return this.uow.run(async (islem) => {
      await this.genelSayac.kilitle(islem, { artir: true });
      // İsteyenin göremediği grup var olmayan grup gibi işlenir (TS-011 "Yapı" 8): kimliği hiçbir
      // kayda karşılık gelmeyen yeni bir kimlikle değişir, cevap var olmayan kayıttakiyle aynıdır.
      // Bu kalıp (grup taşı, grup oluştur, üyelik ver ve kaldır, yetenek oluştur ve rol adını
      // değiştir de kullanır) "yok gibi" değişmezine dayanır: kimliğin aşağıdaki her yolu
      // bilinmeyen kimliği var olmayan kimlik gibi işler ve kimliği cevaba (iletiye, ayrıntıya)
      // hiç yansıtmaz. Bir ret cevabına kimlik eklenirse görülemeyen istekte rastgele kimlik görünür ve
      // fark yeniden açılır; bekçisi test/kimlik-suzgecli-hedef.e2e-spec.ts içindeki yokGibi'dir.
      const id = (await islem.repo(GRUP_OKUMA_REPO).gorunurMu(istenen))
        ? istenen
        : yeniKimlik();
      const karar = grupSilmeKarari({
        kokMu: await this.butunluk.grupKokMu(islem, id),
        bosMu: await this.butunluk.grupBosMu(islem, id),
      });
      if (karar.tur === 'ret') {
        throw new KodluHata('cakisma', RET_ILETISI[karar.neden]);
      }
      await this.yazma.sil(islem, IS_ADI, id);
    });
  }
}
