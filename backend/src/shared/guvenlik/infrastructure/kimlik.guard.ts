import type { IncomingMessage } from 'node:http';
import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { istekOturumunuYaz } from '../../observability/istek-baglami/istek-baglami.js';
import { KodluHata } from '../../http/domain/kodlu-hata.js';
import {
  OTURUM_DENETIMI,
  type OturumDenetimi,
} from '../../kimlik/domain/i-oturum-denetimi.contract.js';
import {
  BelirtecServisi,
  erisimBelirteciniOku,
} from '../application/belirtec.js';
import { GenelHizSiniri } from '../application/genel-hiz-siniri.js';
import { isaretleriOku } from '../application/isaretler.js';
import { IstemciAdresiDogrulayici } from '../application/istemci-adresi-imzasi.js';

// Kimlik guard'ı (TS-002 AK-12, AK-18): bütün uçlara bağlanır. Herkese açık uçta hiçbir şey istemez.
// Öbürlerinde sırayla erişim belirtecini, istemci adresi imzasını ve oturumu (OturumDenetimi)
// doğrular ve oturumu istek bağlamına yazar. Biri tutmazsa kimlik_gerekli döner; cevap nedeni
// taşımaz. Adres imzası geçersizse oturuma gidilmez, adres uymazlığında oturumu sözleşmenin
// uygulaması kapatır (KR-009 Kural 8). İzin işaretli uçta yeteneği ardından çalışan yetki guard'ı
// sorar. İşaretsiz uç açılışta reddedildiği için burada yalnız kapalı düşer (oturum doğrulanır,
// sonra yetki_yok). Genel hız sınırının ikinci adımı (TS-010 AK-6): belirteç taşıyıp doğrulanamayan
// istek, kimlik_gerekli dönmeden önce adrese göre sayılır; hak dolmuşsa cok_istek döner. Belirteçsiz
// istek zincirin başında (AdresSayaciGuard) sayıldığı için burada yeniden sayılmaz.
@Injectable()
export class KimlikGuard implements CanActivate {
  constructor(
    private readonly belirtecler: BelirtecServisi,
    private readonly adresler: IstemciAdresiDogrulayici,
    private readonly hiz: GenelHizSiniri,
    @Inject(OTURUM_DENETIMI) private readonly oturumlar: OturumDenetimi,
  ) {}

  async canActivate(baglam: ExecutionContext): Promise<boolean> {
    const [isaret] = isaretleriOku(baglam.getHandler());
    if (isaret?.tur === 'herkese_acik') {
      return true;
    }
    const istek = baglam.switchToHttp().getRequest<IncomingMessage>();
    if (!(await this.oturumuDogrula(istek))) {
      this.dogrulanamayaniSay(istek);
      throw new KodluHata('kimlik_gerekli', 'Kimlik doğrulanamadı');
    }
    if (isaret !== undefined) {
      return true;
    }
    throw new KodluHata('yetki_yok', 'Bu işlem için yetki yok');
  }

  private dogrulanamayaniSay(istek: IncomingMessage): void {
    if (erisimBelirteciniOku(istek.headers.authorization) === undefined) {
      return;
    }
    const adres = this.adresler.dogrula(istek.headers);
    if (adres.gecerli) {
      this.hiz.adresSay(adres.istemci.adres);
    }
  }

  private async oturumuDogrula(istek: IncomingMessage): Promise<boolean> {
    const erisim = erisimBelirteciniOku(istek.headers.authorization);
    if (erisim === undefined) {
      return false;
    }
    const belirtec = await this.belirtecler.erisimBelirteciDogrula(erisim);
    if (!belirtec.gecerli) {
      return false;
    }
    const adres = this.adresler.dogrula(istek.headers);
    if (!adres.gecerli) {
      return false;
    }
    const { kullaniciId, oturumId } = belirtec.icerik;
    const oturum = await this.oturumlar.denetle({
      oturumId,
      ipAdresi: adres.istemci.adres,
      tarayiciBilgisi: adres.istemci.tarayici,
    });
    // Belirteç oturumun sahibinden başkasını söylüyorsa kabul edilmez.
    if (!oturum.gecerli || oturum.kullaniciId !== kullaniciId) {
      return false;
    }
    istekOturumunuYaz({
      kullaniciId,
      oturumId,
      kisiSurumu: oturum.kisiSurumu,
      genelSurum: oturum.genelSurum,
    });
    return true;
  }
}
