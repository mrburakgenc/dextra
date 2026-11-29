import type { IncomingMessage } from 'node:http';
import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { KodluHata } from '../../http/domain/kodlu-hata.js';
import { erisimBelirteciniOku } from '../application/belirtec.js';
import { GenelHizSiniri } from '../application/genel-hiz-siniri.js';
import { IstemciAdresiDogrulayici } from '../application/istemci-adresi-imzasi.js';
import { IMZASIZ_LISTESI } from '../domain/imzasiz-uclar.js';

// Ucun imzasız çağrılabilen uçlar listesindeki adı (`Sinif.yontem`) listede mi.
export function imzasizUcMu(
  liste: readonly string[],
  baglam: ExecutionContext,
): boolean {
  return liste.includes(`${baglam.getClass().name}.${baglam.getHandler().name}`);
}

// Guard zincirinin ilk halkası (TS-010 "Yapı" B 10, C 13; AK-6, AK-7). İmzasız çağrılabilen uçlar
// listesindeki uca (sağlık ucu) hiçbir şey sormaz ve onu saymaz. Öbür her istekte önce aracı katmanın
// adres imzasını doğrular: imza yoksa ya da tutmuyorsa istek başka hiçbir işe dokunmadan kimlik
// guard'ıyla aynı cevabı (kimlik_gerekli) alır. Sonra belirteç taşımayan isteği imzalı adrese göre
// sayar; hak dolmuşsa cok_istek döner ve kimlik doğrulamasına girilmez. Belirteç taşıyan istek burada
// sayılmaz: kimlik guard'ından sonra oturuma ya da adrese göre sayılır.
@Injectable()
export class AdresSayaciGuard implements CanActivate {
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
    const adres = this.adresler.dogrula(istek.headers);
    if (!adres.gecerli) {
      throw new KodluHata('kimlik_gerekli', 'Kimlik doğrulanamadı');
    }
    if (erisimBelirteciniOku(istek.headers.authorization) === undefined) {
      this.hiz.adresSay(adres.istemci.adres);
    }
    return true;
  }
}
