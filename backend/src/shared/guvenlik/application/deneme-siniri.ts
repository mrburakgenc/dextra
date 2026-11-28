// Sır sınayan uçların deneme sınırı (TS-010 "Yapı" A 1–6; AK-5, AK-10, AK-12). Uç, sırrı sınamadan
// önce hakAyir'ı, başarıdan sonra basarili'yı çağırır:
// - Hak, sır sınanmadan önce tek işlemde, anahtarın iki satırı (çift, hesap) kilitlenerek ayrılır:
//   aynı anahtara eşzamanlı gelen denemelerde sınanan deneme sayısı sınırı aşmaz. Ayrılan hak, deneme
//   başarısız sayılır; sınırı dolu anahtarda hak ayrılmaz, sayaç da artmaz.
// - Başarılı deneme çiftin sayacını sıfırlar; hesabın sayacından yalnız kendi payını düşer, hesap
//   sayacı sıfırlanmaz (AK-10).
// - Sırrı imzalı olan ve deneyerek bulunamayan uçta (yenile; AK-13) hak önceden ayrılmaz: uç, sırrı
//   sınamadan önce denetle'yi, başarısızlıktan sonra basarisiz'ı, başarıdan sonra sifirla'yı çağırır.
//   Başarı sayacı artırmaz, çiftin sayacını sıfırlar; hesabın sayacında düşülecek pay yoktur.
// - Sınır doluysa cok_deneme (429) atılır; süre, dolu anahtarların en geç açılanına göredir.
// - Sayaç deposu hata verirse sır sınanmasın diye yeniden_dene (503) atılır (AU-6). Asıl hata
//   iletilmez: metni sorgunun değerlerini (kullanıcı adı, adres) taşıyabilir (KR-013); günlüğe
//   yalnız sınıfı ve kodu yazılır (AK-14). Başarıdan sonraki sıfırlamanın hatası isteği reddetmez.
import { Logger } from '@nestjs/common';
import type { UnitOfWork } from '../../database/infrastructure/unit-of-work.js';
import { KodluHata, SinirHatasi } from '../../http/domain/kodlu-hata.js';
import { hataOzeti } from '../../observability/gunluk/hata-ozeti.js';
import {
  DENEME_SINIRLARI,
  type DenemeAnahtari,
} from '../domain/deneme-siniri.js';
import { DENEME_SAYACI_REPO } from '../domain/i-deneme-sayaci.repository.js';

// Bir temizlik partisinde en çok silinen satır.
export const TEMIZLIK_PARTI_BOYU = 1000;

export class DenemeSiniri {
  private readonly gunluk = new Logger(DenemeSiniri.name);

  constructor(private readonly uow: UnitOfWork) {}

  hakAyir(anahtar: DenemeAnahtari): Promise<void> {
    return this.sinirla(anahtar, true);
  }

  basarili(anahtar: DenemeAnahtari): Promise<void> {
    return this.sifirlamada(anahtar, 1);
  }

  denetle(anahtar: DenemeAnahtari): Promise<void> {
    return this.sinirla(anahtar, false);
  }

  async basarisiz(anahtar: DenemeAnahtari): Promise<void> {
    await this.depoda(() =>
      this.uow.run(async (islem) => {
        const repo = islem.repo(DENEME_SAYACI_REPO);
        await repo.kilitle(anahtar);
        await repo.artir(anahtar);
      }),
    );
  }

  sifirla(anahtar: DenemeAnahtari): Promise<void> {
    return this.sifirlamada(anahtar, 0);
  }

  // Başarıdan sonraki sıfırlama. Sır doğru çıkmış, iş yapılmıştır: depo hatası isteği reddetmez,
  // yalnız sınıfıyla günlüğe yazılır (AK-14).
  private async sifirlamada(
    anahtar: DenemeAnahtari,
    pay: 0 | 1,
  ): Promise<void> {
    try {
      await this.uow.run((islem) =>
        islem.repo(DENEME_SAYACI_REPO).basariliSay(anahtar, pay),
      );
    } catch (hata) {
      this.gunluk.error(
        `Deneme sayacı başarıdan sonra sıfırlanamadı: ${hataOzeti(hata)}`,
      );
    }
  }

  // Anahtarın satırlarını kilitler; sınır doluysa cok_deneme atar, değilse hakAyrilir ise sayar.
  private async sinirla(
    anahtar: DenemeAnahtari,
    hakAyrilir: boolean,
  ): Promise<void> {
    const yenidenDenemeSn = await this.depoda(() =>
      this.uow.run(async (islem) => {
        const repo = islem.repo(DENEME_SAYACI_REPO);
        const dolular = (await repo.kilitle(anahtar)).filter(
          (durum) => durum.sayi >= DENEME_SINIRLARI[durum.tur].enCok,
        );
        if (dolular.length > 0) {
          return Math.max(...dolular.map((durum) => durum.kalanSn));
        }
        if (hakAyrilir) {
          await repo.artir(anahtar);
        }
        return undefined;
      }),
    );
    if (yenidenDenemeSn !== undefined) {
      throw new SinirHatasi(
        'cok_deneme',
        'Çok fazla deneme yapıldı; bir süre sonra yeniden deneyin',
        yenidenDenemeSn,
      );
    }
  }

  // Penceresi geçmiş bir parti satırı siler, silinen sayıyı döner.
  temizle(): Promise<number> {
    return this.uow.run((islem) =>
      islem.repo(DENEME_SAYACI_REPO).eskileriSil(TEMIZLIK_PARTI_BOYU),
    );
  }

  private async depoda<T>(is: () => Promise<T>): Promise<T> {
    try {
      return await is();
    } catch (hata) {
      // Asıl hatanın yalnız sınıfı, kodu ve yığını yazılır (AK-14); metni yazılmaz.
      this.gunluk.error(`Deneme sayacı deposu hata verdi: ${hataOzeti(hata)}`);
      throw new KodluHata(
        'yeniden_dene',
        'Deneme sınırı denetlenemedi; yeniden deneyin',
      );
    }
  }
}
