// Deneme sayacının repository arayüzü ve belirteci (TS-010 "Yapı" A 5). Gerçeklemesi
// infrastructure altındadır; ortak kodun kaydıyla Unit of Work'e tanıtılır.
import { RepoBelirteci } from '../../database/domain/repo-belirteci.js';
import type { AnahtarTuru, DenemeAnahtari } from './deneme-siniri.js';

export interface SayacDurumu {
  readonly tur: AnahtarTuru;
  // Süren penceredeki sayılmış deneme sayısı.
  readonly sayi: number;
  // Süren pencerenin dolmasına kalan saniye, yukarı yuvarlanmış; en az 1.
  readonly kalanSn: number;
}

export interface DenemeSayaciRepo {
  // Anahtarın satırlarını (sayacSatirlari: çift, hesap; bu sırayla; adres null ise yalnız hesabınkini;
  // kanıtlı anahtarda yalnız kanıtınkini) yoksa açar ve işlemin sonuna kadar kilitler.
  // Penceresi geçmiş satırın sayısı sıfırlanır, penceresi şimdi başlar.
  kilitle(anahtar: DenemeAnahtari): Promise<SayacDurumu[]>;
  // Kilitli satırların sayısını bir artırır.
  artir(anahtar: DenemeAnahtari): Promise<void>;
  // Başarılı denemeden sonra: çiftin (kanıtlı anahtarda kanıtın) satırını siler, hesabın sayısından bu
  // denemenin önceden ayrılmış payını düşer (hak ayrıldıysa 1, ayrılmadıysa 0).
  basariliSay(anahtar: DenemeAnahtari, pay: 0 | 1): Promise<void>;
  // Penceresi geçmiş en çok `enCok` satırı, başka işlemin kilitlediklerini atlayarak siler; silinen
  // sayıyı döner.
  eskileriSil(enCok: number): Promise<number>;
}

// Okuma görünümü boştur: sayaç yalnız işlemin içinde, kilitlenerek kullanılır.
export const DENEME_SAYACI_REPO = new RepoBelirteci<object, DenemeSayaciRepo>(
  'DenemeSayaciRepo',
);
