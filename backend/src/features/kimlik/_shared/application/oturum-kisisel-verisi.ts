import { Injectable } from '@nestjs/common';
import type { Islem } from '../../../../shared/database/domain/islem.js';
import { OutboxYazici } from '../../../../shared/messaging/infrastructure/outbox/outbox-yazici.js';
import { OTURUM_CEKIRDEK_REPO } from '../domain/repositories/i-oturum-cekirdek.repository.js';
import { type IzBilgisi, notunOrtakAlanlari } from './iz.js';

// Unutulan kişinin oturum satırlarında adresin ve tarayıcı bilgisinin yerini alan sabit değer: kişiye
// geri götürmez (TS-002 "Unutma isteğinde kimlik'in temizledikleri"; TS-011 AK-9).
export const UNUTULMUS_OTURUM_DEGERI = 'unutuldu';

// Çekirdek parça "oturumun kişisel verisi": unutmada kişinin bütün oturum satırlarındaki adresi ve
// tarayıcı bilgisini sabit değerle değiştirir, oturum sırlarını siler. Kişi kilidi alınmış ve
// oturumları kapatılmış bir işlemin içinde çağrılır (kilit sırası: kişi, oturumlar, oturum sırları);
// kendi işlemini açmaz. Notlar eski değeri taşımaz: sildiği değer iz kaydına girmez. Güncellemenin
// notu eski ve yeni değeri birlikte ister; bu yüzden oturum satırının notu, yazma kapısındaki unutma
// notu gibi, kişisel kolonları hiç taşımaz (yalnız satırın bu işle değiştiğini kaydeder).
@Injectable()
export class OturumKisiselVerisi {
  constructor(private readonly yazici: OutboxYazici) {}

  async sil(islem: Islem, kullaniciId: string, iz: IzBilgisi): Promise<void> {
    const repo = islem.repo(OTURUM_CEKIRDEK_REPO);
    const degisenler = await repo.adresVeTarayiciyiDegistir(
      kullaniciId,
      UNUTULMUS_OTURUM_DEGERI,
    );
    for (const id of degisenler) {
      await this.yazici.degisiklikKaydi(islem, {
        ...notunOrtakAlanlari(iz, 'Oturum', id, kullaniciId),
        eylem: 'guncelleme',
        degisen: {},
      });
    }
    for (const oturumId of await repo.sirlariSil(kullaniciId)) {
      await this.yazici.degisiklikKaydi(islem, {
        ...notunOrtakAlanlari(iz, 'OturumSirri', oturumId, kullaniciId),
        eylem: 'silme',
        degisen: { oturum_id: { eski: oturumId } },
      });
    }
  }
}
