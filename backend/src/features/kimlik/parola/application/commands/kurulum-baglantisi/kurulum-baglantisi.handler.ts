// Kurulum komutunun işleyicisi (TS-002 AK-15; KR-009 Seçim 9).
import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../../../../shared/database/infrastructure/unit-of-work.js';
import { ParolaBaglantisi } from '../../../../_shared/application/parola-baglantisi.js';
import type { IzBilgisi } from '../../../../_shared/application/iz.js';
import { KisiKilidi } from '../../../../_shared/application/kisi-kilidi.js';
import { PAROLA_REPO } from '../../../domain/repositories/i-parola.repository.js';
import type { KurulumBaglantisiKomutu } from './kurulum-baglantisi.command.js';
import type { KurulumBaglantisiSonucu } from './kurulum-baglantisi.result.js';

// Çekirdek yolun adı; notların işin adı alanına yazılır (TS-002 AK-2).
const IS_ADI = 'kimlik:kurulum';

// Kurulum komutunun işi (TS-002 AK-15; KR-009 Seçim 9): SuperAdmin için parola bağlantısı üretir ve
// kodu döner. Kişi addan değil üyelikten bulunur (KR-019): tek aday varsa ona üretilir; birden çok aday
// varsa kendiliğinden seçilmez, kullanıcı adı istenir; verilen ad (giriş ucundaki gibi küçük harfe
// çevrilerek) adaylardan birinin olmalıdır. Kullanıcı ya da üyelik yazmaz; kişinin kullanılmamış eski
// bağlantısı silinir.
@Injectable()
export class KurulumBaglantisiHandler {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly kisiKilidi: KisiKilidi,
    private readonly baglanti: ParolaBaglantisi,
  ) {}

  async calistir({
    kullaniciAdi,
  }: KurulumBaglantisiKomutu = {}): Promise<KurulumBaglantisiSonucu> {
    const okuma = this.uow.read(PAROLA_REPO);
    const adaylar = await okuma.kurulumAdaylari();
    if (adaylar.length === 0) {
      throw new Error(
        'Canlı (Kök, SuperAdmin) üyeliği olan kullanıcı yok; önce tohum göçlerini uygulayın (pnpm -C backend tohum)',
      );
    }
    let kullaniciId: string;
    if (kullaniciAdi !== undefined) {
      const aranan = kullaniciAdi.toLowerCase();
      const aday = adaylar.find((a) => a.kullaniciAdi === aranan);
      if (aday === undefined) {
        throw new Error(
          `Kullanıcı adı "${aranan}" olan bir SuperAdmin yok (canlı (Kök, SuperAdmin) üyeliği olan, sistem aktörü olmayan ve unutulmamış kişi)`,
        );
      }
      kullaniciId = aday.kullaniciId;
    } else if (adaylar.length === 1 && adaylar[0] !== undefined) {
      kullaniciId = adaylar[0].kullaniciId;
    } else {
      throw new Error(
        `Birden çok SuperAdmin var (${adaylar.map((a) => a.kullaniciAdi ?? a.kullaniciId).join(', ')}); bağlantının üretileceği kişinin kullanıcı adını argüman olarak verin: pnpm -C backend kurulum <kullanıcı-adı>`,
      );
    }
    const iz: IzBilgisi = {
      yazanId: await okuma.kimlikSistemAktoru(),
      isAdi: IS_ADI,
    };
    return this.uow.run(async (islem) => {
      await this.kisiKilidi.kilitle(islem, kullaniciId);
      return this.baglanti.uret(islem, { kullaniciId, olusturanId: null }, iz);
    });
  }
}
