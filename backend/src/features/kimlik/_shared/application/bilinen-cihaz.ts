import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { yeniKimlik } from '../../../../shared/database/domain/kimlik.js';
import type { Islem } from '../../../../shared/database/domain/islem.js';
import { UnitOfWork } from '../../../../shared/database/infrastructure/unit-of-work.js';
import { OutboxYazici } from '../../../../shared/messaging/infrastructure/outbox/outbox-yazici.js';
import { BILINEN_CIHAZ_REPO } from '../domain/repositories/i-bilinen-cihaz-cekirdek.repository.js';
import { type IzBilgisi, notunOrtakAlanlari } from './iz.js';

// Kanıt son başarılı kullanımından 90 gün geçerlidir (her döndürme ömrü yeniden başlatır); kişi başına
// en çok 10 kanıt tutulur, fazlasında en uzun süredir kullanılmayan silinir (KR-018 AU-1; kullanıcının
// kararı, 2026-12-02).
export const BILINEN_CIHAZ_OMRU_MS = 90 * 24 * 60 * 60 * 1000;
export const KISI_BASINA_EN_COK_BILINEN_CIHAZ = 10;
// Kanıt 32 rastgele bayttır; çağırana base64url dizgesi olarak döner.
const SIR_BAYT = 32;

// Tabloda duran özet: sırrın SHA-256 özeti (onaltılık), oturum sırrı ve bağlantı kodu gibi.
function ozeti(sir: string): string {
  return createHash('sha256').update(sir).digest('hex');
}

// Çekirdek parça "bilinen cihaz" (KR-018 Seçenek B, AK-3 … AK-6; KU-023): başarılı girişte tarayıcıya
// verilen, oturumdan bağımsız kanıtı tanır, verir ve siler. Kanıt yalnız deneme sayacını ayırır;
// parolanın yerine geçmez, oturum açmaz. Sır yalnız çağırana döner; tabloya özeti, notlara yalnız
// satırın kimliği ve sahibi yazılır (sır tablolarının düzeni). ver ve sil kişi kilidi alınmış bir
// işlemin içinde çağrılır; kendi işlemlerini açmazlar.
@Injectable()
export class BilinenCihaz {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly yazici: OutboxYazici,
  ) {}

  // Sır, kullanıcı adı denenen hesabın kişisine ait ve süresi dolmamış bir kanıtsa kanıtın kimliği;
  // değilse null (geçersiz kanıt verilmemiş sayılır). İşlemin dışında koşar.
  tani(sir: string, kullaniciAdi: string): Promise<string | null> {
    return this.uow
      .read(BILINEN_CIHAZ_REPO)
      .taninan(
        ozeti(sir),
        kullaniciAdi,
        new Date(Date.now() - BILINEN_CIHAZ_OMRU_MS),
      );
  }

  // Kişiye yeni bir kanıt sırrı verir ve döner. Sunulan (tanınmış) kanıt varsa onun satırı yeni
  // sırla döndürülür; yoksa yeni satır yazılır ve kişinin son kullanımı en yakın 10 kanıtı dışındakiler
  // silinir.
  async ver(
    islem: Islem,
    kullaniciId: string,
    sunulanId: string | null,
    iz: IzBilgisi,
  ): Promise<string> {
    const repo = islem.repo(BILINEN_CIHAZ_REPO);
    const sir = randomBytes(SIR_BAYT).toString('base64url');
    const zaman = new Date();
    if (
      sunulanId !== null &&
      (await repo.dondur(sunulanId, kullaniciId, ozeti(sir), zaman))
    ) {
      await this.yazici.degisiklikKaydi(islem, {
        ...notunOrtakAlanlari(iz, 'BilinenCihaz', sunulanId, kullaniciId),
        eylem: 'guncelleme',
        degisen: {},
      });
      return sir;
    }
    const id = yeniKimlik();
    await repo.ekle({ id, kullaniciId, sirOzeti: ozeti(sir), zaman });
    await this.yazici.degisiklikKaydi(islem, {
      ...notunOrtakAlanlari(iz, 'BilinenCihaz', id, kullaniciId),
      eylem: 'olusturma',
      degisen: { kullanici_id: { yeni: kullaniciId } },
    });
    await this.silmeNotlari(
      islem,
      await repo.fazlasiniSil(kullaniciId, KISI_BASINA_EN_COK_BILINEN_CIHAZ),
      kullaniciId,
      iz,
    );
    return sir;
  }

  // Kişinin bütün kanıtlarını siler: parola değişiminde, pasife almada ve unutmada.
  async sil(islem: Islem, kullaniciId: string, iz: IzBilgisi): Promise<void> {
    await this.silmeNotlari(
      islem,
      await islem.repo(BILINEN_CIHAZ_REPO).hepsiniSil(kullaniciId),
      kullaniciId,
      iz,
    );
  }

  private async silmeNotlari(
    islem: Islem,
    ids: readonly string[],
    kullaniciId: string,
    iz: IzBilgisi,
  ): Promise<void> {
    for (const id of ids) {
      await this.yazici.degisiklikKaydi(islem, {
        ...notunOrtakAlanlari(iz, 'BilinenCihaz', id, kullaniciId),
        eylem: 'silme',
        degisen: { kullanici_id: { eski: kullaniciId } },
      });
    }
  }
}
