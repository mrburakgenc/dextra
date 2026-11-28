import type { IncomingMessage } from 'node:http';
import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { istekBaglami } from '../../observability/istek-baglami/istek-baglami.js';
import { erisimBelirteciniOku } from '../application/belirtec.js';
import { GenelHizSiniri } from '../application/genel-hiz-siniri.js';
import { IstemciAdresiDogrulayici } from '../application/istemci-adresi-imzasi.js';
import { IMZASIZ_LISTESI } from '../domain/imzasiz-uclar.js';
import { imzasizUcMu } from './adres-sayaci.guard.js';

// Genel hız sınırının kimlikten sonraki adımı (TS-010 "Yapı" B 10; AK-6); kimlik guard'ı ile yetki
// guard'ı arasında çalışır. Belirteç taşıyan isteği sayar: kimlik guard'ı oturumu doğrulayıp bağlama
// yazdıysa oturuma göre, yazmadıysa (herkese açık uçta belirteç doğrulanmaz) imzalı adrese göre. Hak
// dolmuşsa cok_istek döner ve denetleyiciye ulaşılmaz. Belirteçsiz istek zincirin başında sayıldı;
// imzasız uçlar listesindeki uç sayılmaz.
@Injectable()
export class OturumSayaciGuard implements CanActivate {
  constructor(
    private readonly adresler: IstemciAdresiDogrulayici,
    private readonly hiz: GenelHizSiniri,
    @Inject(IMZASIZ_LISTESI) private readonly imzasizlar: readonly string[],
  ) {}

  canActivate(baglam: ExecutionContext): boolean {
    if (imzasizUcMu(this.imzasizlar, baglam)) {
      return true;
    }
    const istek = baglam.switchToHttp().getRequest<IncomingMessage>();
    if (erisimBelirteciniOku(istek.headers.authorization) === undefined) {
      return true;
    }
    const { oturum } = istekBaglami();
    if (oturum !== undefined) {
      this.hiz.oturumSay(oturum.oturumId);
      return true;
    }
    const adres = this.adresler.dogrula(istek.headers);
    if (adres.gecerli) {
      this.hiz.adresSay(adres.istemci.adres);
    }
    return true;
  }
}
