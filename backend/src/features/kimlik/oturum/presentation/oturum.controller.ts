import type { IncomingHttpHeaders } from 'node:http';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  DenemeSinirli,
  HerkeseAcik,
  Izin,
  YalnizKendisi,
} from '../../../../shared/guvenlik/application/isaretler.js';
import { DenemeSiniri } from '../../../../shared/guvenlik/application/deneme-siniri.js';
import type { DenemeAnahtari } from '../../../../shared/guvenlik/domain/deneme-siniri.js';
import { IstemciAdresiDogrulayici } from '../../../../shared/guvenlik/application/istemci-adresi-imzasi.js';
import { istekBaglami } from '../../../../shared/observability/istek-baglami/istek-baglami.js';
import { ekranKurallari } from '../../../../shared/yetki/application/ekran-kurallari.js';
import type { YetenekKurali } from '../../../../shared/yetki/application/yetenek-derleyici.js';
import { BilinenCihaz } from '../../_shared/application/bilinen-cihaz.js';
import { parolaGirisSemasi } from '../../parola/application/commands/parola-giris/parola-giris.command.js';
import { ParolaGirisYontemi } from '../../parola/application/commands/parola-giris/parola-giris.handler.js';
import { CikisHandler } from '../application/commands/cikis/cikis.handler.js';
import { bilinenCihazAlani } from '../application/commands/giris/giris.command.js';
import {
  GirisHandler,
  girisBasarisiz,
} from '../application/commands/giris/giris.handler.js';
import type { GirisSonucu } from '../application/commands/giris/giris.result.js';
import {
  oturumKapatGovdesiSemasi,
  oturumKapatIdSemasi,
} from '../application/commands/oturum-kapat/oturum-kapat.command.js';
import { OturumKapatHandler } from '../application/commands/oturum-kapat/oturum-kapat.handler.js';
import {
  type YenileGovdesi,
  yenileGovdesiSemasi,
} from '../application/commands/yenile/yenile.command.js';
import {
  YenileHandler,
  yenilemeBasarisiz,
} from '../application/commands/yenile/yenile.handler.js';
import type { YenileSonucu } from '../application/commands/yenile/yenile.result.js';
import { OturumListeleHandler } from '../application/queries/oturum-listele/oturum-listele.handler.js';
import {
  type OturumListeleParametreleri,
  oturumListeleSemasi,
} from '../application/queries/oturum-listele/oturum-listele.query.js';
import type { OturumListeleSonucu } from '../application/queries/oturum-listele/oturum-listele.result.js';
import { OturumOkuHandler } from '../application/queries/oturum-oku/oturum-oku.handler.js';
import { oturumOkuIdSemasi } from '../application/queries/oturum-oku/oturum-oku.query.js';
import type { OturumOkuSonucu } from '../application/queries/oturum-oku/oturum-oku.result.js';

// Parola ile girişin gövdesi: yöntemin girdisi ve isteğe bağlı bilinen cihaz kanıtı (KR-018).
const parolaGirisGovdesiSemasi = parolaGirisSemasi.extend(bilinenCihazAlani);
type ParolaGirisGovdesi = z.infer<typeof parolaGirisGovdesiSemasi>;

// Oturum uçları (TS-002 "Uçlar ve izinler"; AK-7). Giriş ve yenileme oturumsuzdur (herkese açık) ve
// deneme sınırı altındadır (TS-010). Belirteçler cevap gövdesinde verilir.
@Controller('kimlik/oturum')
export class OturumController {
  constructor(
    private readonly girisHandler: GirisHandler,
    private readonly cikisHandler: CikisHandler,
    private readonly yenileHandler: YenileHandler,
    private readonly parolaYontemi: ParolaGirisYontemi,
    private readonly adresler: IstemciAdresiDogrulayici,
    private readonly denemeSiniri: DenemeSiniri,
    private readonly listeleHandler: OturumListeleHandler,
    private readonly okuHandler: OturumOkuHandler,
    private readonly kapatHandler: OturumKapatHandler,
    private readonly bilinenCihazlar: BilinenCihaz,
  ) {}

  // Parola ile giriş. Guard herkese açık uçta adrese bakmadığı için imza burada doğrulanır; imzası
  // doğrulanmayan istek, öbür başarısızlıklarla aynı cevabı alır ve yöntem çağrılmaz. Sonra deneme
  // sınırından hak ayrılır (TS-010 "Yapı" A): sınır doluysa ya da sayaca ulaşılamıyorsa parola
  // sınanmaz. Hesap, yöntemin aradığı gibi küçük harfe çevrilmiş kullanıcı adıdır; böylece yazımı
  // değiştirmek yeni bir hesap sayacı açmaz. Bilinen cihaz kanıtı bu hesabın kişisine ait ve süresi
  // dolmamışsa deneme hesap ve çift sayaçlarına değil yalnız kanıtın kendi sayacına yazılır; geçersiz
  // kanıt verilmemiş sayılır (KR-018; KU-023).
  @Post('giris')
  @HerkeseAcik()
  @DenemeSinirli()
  @HttpCode(HttpStatus.OK)
  async giris(
    @Body({ schema: parolaGirisGovdesiSemasi })
    { bilinenCihaz, ...girdi }: ParolaGirisGovdesi,
    @Headers() basliklar: IncomingHttpHeaders,
  ): Promise<GirisSonucu> {
    const adres = this.adresler.dogrula(basliklar);
    if (!adres.gecerli) {
      throw girisBasarisiz();
    }
    const hesap = girdi.kullaniciAdi.toLowerCase();
    const bilinenCihazId =
      bilinenCihaz === undefined
        ? null
        : await this.bilinenCihazlar.tani(bilinenCihaz, hesap);
    const anahtar: DenemeAnahtari =
      bilinenCihazId === null
        ? { hesap, adres: adres.istemci.adres }
        : { hesap, kanit: bilinenCihazId };
    await this.denemeSiniri.hakAyir(anahtar);
    const sonuc = await this.girisHandler.calistir({
      yontem: this.parolaYontemi,
      girdi,
      ipAdresi: adres.istemci.adres,
      tarayiciBilgisi: adres.istemci.tarayici,
      bilinenCihazId,
    });
    await this.denemeSiniri.basarili(anahtar);
    return sonuc;
  }

  // Oturum yenileme (TS-002 AK-49). Herkese açıktır: erişim belirtecinin süresi dolmuş olabilir.
  // Adres imzası girişteki gibi burada doğrulanır; imzasız istek hiçbir satıra dokunmadan, öbür
  // başarısızlıklarla aynı cevabı alır. Deneme sınırının anahtarı belirteçteki oturumdur; belirteç
  // işleyicide doğrulandığı için sınır orada denetlenir (TS-010 AK-13).
  @Post('yenile')
  @HerkeseAcik()
  @DenemeSinirli()
  @HttpCode(HttpStatus.OK)
  yenile(
    @Body({ schema: yenileGovdesiSemasi }) govde: YenileGovdesi,
    @Headers() basliklar: IncomingHttpHeaders,
  ): Promise<YenileSonucu> {
    const adres = this.adresler.dogrula(basliklar);
    if (!adres.gecerli) {
      throw yenilemeBasarisiz();
    }
    return this.yenileHandler.calistir({
      ...govde,
      ipAdresi: adres.istemci.adres,
      tarayiciBilgisi: adres.istemci.tarayici,
    });
  }

  // İsteği yapan oturumu kapatır; başarıda gövdesiz 204 döner.
  @Post('cikis')
  @YalnizKendisi()
  @HttpCode(HttpStatus.NO_CONTENT)
  cikis(): Promise<void> {
    const { oturum } = istekBaglami();
    // Yalnız kendisi işaretli uçta guard oturumu bağlama yazmadan isteği geçirmez.
    if (oturum === undefined) {
      throw new Error('İstek bağlamında oturum yok');
    }
    return this.cikisHandler.calistir(oturum);
  }

  // Yetkilerim (TS-002 AK-18; KR-008 Seçim 46): isteği yapanın derlenmiş kuralları, yetki guard'ının
  // istek bağlamına yazdığı hâliyle. Her kural CASL kuralıdır: kaynak (subject), eylem (action),
  // koşul (conditions; bütün kayıtlarda yok), kolonlar (fields; bütün kolonlarda yok) ve yetenek
  // kimliği (yetenekId). Yasağı olan kişide sıra ve ters kural (inverted) ekranKurallari'ndadır
  // (TS-008 "Ekran").
  @Get('yetkilerim')
  @YalnizKendisi()
  yetkilerim(): { kurallar: readonly YetenekKurali[] } {
    const { yetki } = istekBaglami();
    // Oturumlu istekte yetki guard'ı yetkiyi bağlama yazmadan isteği geçirmez.
    if (yetki === undefined) {
      throw new Error('İstek bağlamında yetki yok');
    }
    return { kurallar: ekranKurallari(yetki) };
  }

  // Oturum yönetiminin uçları (TS-002 AK-39, AK-51). Kişinin kendi oturumları da bu uçlardan, temel
  // üyeliğe tohumlanmış yeteneklerle okunur ve kapatılır. ':id' yolları sabit yollardan (giris,
  // yenile, cikis, yetkilerim) sonra tanımlanır ve kimlik biçimini ister; onları gölgelemez.
  @Get()
  @Izin('Oturum', 'oku')
  listele(
    @Query({ schema: oturumListeleSemasi })
    { sayfa, boyut, sirala, kullaniciId, acik }: OturumListeleParametreleri,
  ): Promise<OturumListeleSonucu> {
    return this.listeleHandler.calistir({
      sayfa,
      boyut,
      siralama: sirala,
      ...(kullaniciId === undefined ? {} : { kullaniciId }),
      ...(acik === undefined ? {} : { acik }),
    });
  }

  @Get(':id')
  @Izin('Oturum', 'oku')
  oku(
    @Param('id', { schema: oturumOkuIdSemasi }) id: string,
  ): Promise<OturumOkuSonucu> {
    return this.okuHandler.calistir({ id });
  }

  // Gövdesizdir (alan taşıyan gövde reddedilir); 204 döner.
  @Post(':id/kapat')
  @Izin('Oturum', 'kapat')
  @HttpCode(HttpStatus.NO_CONTENT)
  kapat(
    @Body({ schema: oturumKapatGovdesiSemasi }) _govde: unknown,
    @Param('id', { schema: oturumKapatIdSemasi }) id: string,
  ): Promise<void> {
    return this.kapatHandler.calistir({ id });
  }
}
