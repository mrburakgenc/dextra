// Sır sınayan uçların deneme sınırı (TS-010 "Yapı" A 1–6; AK-5, AK-10, AK-12). Uç, sırrı sınamadan
// önce hakAyir'ı, başarıdan sonra basarili'yı çağırır:
// - Hak, sır sınanmadan önce tek işlemde, anahtarın iki satırı (çift, hesap) kilitlenerek ayrılır:
//   aynı anahtara eşzamanlı gelen denemelerde sınanan deneme sayısı sınırı aşmaz. Ayrılan hak, deneme
//   başarısız sayılır; sınırı dolu anahtarda hak ayrılmaz, sayaç da artmaz.
// - Başarılı deneme çiftin sayacını sıfırlar; hesabın sayacından yalnız kendi payını düşer, hesap
//   sayacı sıfırlanmaz (AK-10).
// - Sınır doluysa cok_deneme (429) atılır; süre, dolu anahtarların en geç açılanına göredir.
// - Sayaç deposu hata verirse sır sınanmasın diye yeniden_dene (503) atılır (AU-6). Asıl hata
//   iletilmez: metni sorgunun değerlerini (kullanıcı adı, adres) taşıyabilir (KR-013).
import type { UnitOfWork } from '../../database/infrastructure/unit-of-work.js';
import { KodluHata, SinirHatasi } from '../../http/domain/kodlu-hata.js';
import {
  DENEME_SINIRLARI,
  type DenemeAnahtari,
} from '../domain/deneme-siniri.js';
import { DENEME_SAYACI_REPO } from '../domain/i-deneme-sayaci.repository.js';

// Bir temizlik partisinde en çok silinen satır.
export const TEMIZLIK_PARTI_BOYU = 1000;

export class DenemeSiniri {
  constructor(private readonly uow: UnitOfWork) {}

  async hakAyir(anahtar: DenemeAnahtari): Promise<void> {
    const yenidenDenemeSn = await this.depoda(() =>
      this.uow.run(async (islem) => {
        const repo = islem.repo(DENEME_SAYACI_REPO);
        const dolular = (await repo.kilitle(anahtar)).filter(
          (durum) => durum.sayi >= DENEME_SINIRLARI[durum.tur].enCok,
        );
        if (dolular.length > 0) {
          return Math.max(...dolular.map((durum) => durum.kalanSn));
        }
        await repo.artir(anahtar);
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

  async basarili(anahtar: DenemeAnahtari): Promise<void> {
    await this.depoda(() =>
      this.uow.run((islem) =>
        islem.repo(DENEME_SAYACI_REPO).basariliSay(anahtar),
      ),
    );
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
    } catch {
      throw new KodluHata(
        'yeniden_dene',
        'Deneme sınırı denetlenemedi; yeniden deneyin',
      );
    }
  }
}
