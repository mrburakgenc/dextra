import type { IncomingHttpHeaders } from 'node:http';
import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { DenemeSiniri } from '../../../../shared/guvenlik/application/deneme-siniri.js';
import {
  DenemeSinirli,
  HerkeseAcik,
  YalnizKendisi,
} from '../../../../shared/guvenlik/application/isaretler.js';
import { IstemciAdresiDogrulayici } from '../../../../shared/guvenlik/application/istemci-adresi-imzasi.js';
import { sahibinHesabi } from '../../../../shared/guvenlik/domain/deneme-siniri.js';
import { KodluHata } from '../../../../shared/http/domain/kodlu-hata.js';
import {
  istekBaglami,
  isteyenKimligi,
} from '../../../../shared/observability/istek-baglami/istek-baglami.js';
import {
  type ParolaBelirleKomutu,
  parolaBelirleKomutuSemasi,
} from '../application/commands/parola-belirle/parola-belirle.command.js';
import {
  gecersizBaglanti,
  ParolaBelirleHandler,
} from '../application/commands/parola-belirle/parola-belirle.handler.js';
import {
  type ParolaDegistirGovdesi,
  parolaDegistirGovdesiSemasi,
} from '../application/commands/parola-degistir/parola-degistir.command.js';
import { ParolaDegistirHandler } from '../application/commands/parola-degistir/parola-degistir.handler.js';

// Parola uçları. "Bağlantıyla parola belirle" oturumsuzdur (herkese açık; AK-12). İki uç da sır
// sınar ve deneme sınırı altındadır (TS-010; KR-009 Seçim 9).
@Controller('kimlik/parola')
export class ParolaController {
  constructor(
    private readonly parolaBelirle: ParolaBelirleHandler,
    private readonly parolaDegistir: ParolaDegistirHandler,
    private readonly adresler: IstemciAdresiDogrulayici,
    private readonly denemeSiniri: DenemeSiniri,
  ) {}

  // Başarıda gövdesiz 204 döner; bağlantı kendiliğinden oturum açmaz. Guard herkese açık uçta adrese
  // bakmadığı için aracı katmanın adres imzası burada doğrulanır (TS-010 AK-7); imzası doğrulanmayan
  // istek, geçersiz bağlantıyla aynı cevabı alır ve kod sınanmaz. Yanlış kodun sahibi bulunmadığı için
  // deneme yalnız adresle ve hesap eşiğiyle sayılır (TS-010 AK-11).
  @Post('belirle')
  @HerkeseAcik()
  @DenemeSinirli()
  @HttpCode(HttpStatus.NO_CONTENT)
  async belirle(
    @Body({ schema: parolaBelirleKomutuSemasi }) komut: ParolaBelirleKomutu,
    @Headers() basliklar: IncomingHttpHeaders,
  ): Promise<void> {
    const adres = this.adresler.dogrula(basliklar);
    if (!adres.gecerli) {
      throw gecersizBaglanti();
    }
    const anahtar = {
      hesap: sahibinHesabi('Adres', adres.istemci.adres),
      adres: null,
    };
    await this.denemeSiniri.hakAyir(anahtar);
    await this.parolaBelirle.calistir(komut);
    await this.denemeSiniri.basarili(anahtar);
  }

  // Oturumu açık kişinin parolasını değiştirir (AK-50); kişi ve oturum istek bağlamından gelir.
  // Başarıda gövdesiz 204 döner ve kişinin bütün oturumları, bu istekteki dahil, kapanır. Eski
  // parolayı sınadığı için deneme sınırı altındadır (TS-010): anahtar (kişi, adres) çifti ve kişidir.
  // Adres, guard'ın doğruladığı imzalı başlıktır; istek bağlamı adresi taşımadığı için imza burada
  // yeniden doğrulanır.
  @Post('degistir')
  @YalnizKendisi()
  @DenemeSinirli()
  @HttpCode(HttpStatus.NO_CONTENT)
  async degistir(
    @Body({ schema: parolaDegistirGovdesiSemasi }) govde: ParolaDegistirGovdesi,
    @Headers() basliklar: IncomingHttpHeaders,
  ): Promise<void> {
    const { oturum } = istekBaglami();
    // Yalnız kendisi işaretli uçta guard oturumu bağlama yazmadan isteği geçirmez.
    if (oturum === undefined) {
      throw new Error('İstek bağlamında oturum yok');
    }
    const isteyen = isteyenKimligi();
    const adres = this.adresler.dogrula(basliklar);
    // Guard imzayı az önce doğruladı; arada imzanın süresi dolduysa guard'ın cevabı verilir.
    if (!adres.gecerli) {
      throw new KodluHata('kimlik_gerekli', 'Kimlik doğrulanamadı');
    }
    const anahtar = {
      hesap: sahibinHesabi('Kullanici', isteyen),
      adres: adres.istemci.adres,
    };
    await this.denemeSiniri.hakAyir(anahtar);
    // Kimlik alanları gövdeden sonra yazılır: gövde onların üstüne yazamaz (KU-013).
    await this.parolaDegistir.calistir({
      ...govde,
      kullaniciId: isteyen,
      oturumId: oturum.oturumId,
    });
    await this.denemeSiniri.basarili(anahtar);
  }
}
