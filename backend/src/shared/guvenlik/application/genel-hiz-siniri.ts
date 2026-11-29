// Genel hız sınırı (TS-010 "Yapı" B 8–11; AK-5, AK-6). Sayaç süreç belleğinde jeton kovasıdır (AU-7):
// her süreç kendi sayar; amaç taşkını kesmektir, kesin sayım değildir. Adres ve oturum kimliği yalnız
// kovanın anahtarıdır; günlüğe yazılmaz.
import { SinirHatasi } from '../../http/domain/kodlu-hata.js';
import { GENEL_HIZ_SINIRLARI } from '../domain/genel-hiz-siniri.js';

interface Kova {
  jeton: number;
  // Jetonun son hesaplandığı an (ms).
  son: number;
}

// Anahtar başına bir kova: en çok enCok jeton taşır, boşken dolumMs'de tümüyle dolar; her istek bir
// jeton alır. Bellek: dolumMs boyunca kullanılmayan kova dolmuştur, yeni açılacak kovadan farkı
// yoktur ve atılır. Kovalar Map'te son kullanım sırasıyla durur (kullanılan kova sona taşınır); her
// alışta baştaki boşta kovalar atılır. Tutulan kova sayısı son dolumMs içinde gelen anahtar sayısıdır.
export class JetonKovalari {
  private readonly kovalar = new Map<string, Kova>();
  private readonly msBasinaJeton: number;

  constructor(
    private readonly enCok: number,
    private readonly dolumMs: number,
    private readonly simdi: () => number,
  ) {
    this.msBasinaJeton = enCok / dolumMs;
  }

  // Jeton varsa alır ve tanımsız döner; yoksa kaç saniye sonra bir jeton olacağını döner.
  al(anahtar: string): number | undefined {
    const an = this.simdi();
    for (const [eski, { son }] of this.kovalar) {
      if (an - son < this.dolumMs) {
        break;
      }
      this.kovalar.delete(eski);
    }
    const kova = this.kovalar.get(anahtar) ?? { jeton: this.enCok, son: an };
    this.kovalar.delete(anahtar);
    kova.jeton = Math.min(
      this.enCok,
      kova.jeton + Math.max(0, an - kova.son) * this.msBasinaJeton,
    );
    kova.son = an;
    this.kovalar.set(anahtar, kova);
    if (kova.jeton < 1) {
      return Math.ceil((1 - kova.jeton) / this.msBasinaJeton / 1000);
    }
    kova.jeton -= 1;
    return undefined;
  }

  // Tutulan kova sayısı.
  get boyut(): number {
    return this.kovalar.size;
  }
}

export class GenelHizSiniri {
  private readonly adresler: JetonKovalari;
  private readonly oturumlar: JetonKovalari;

  // Saat tekdüzedir (performance.now): sistem saati geri alınınca kovalar boşalmaz.
  constructor(simdi: () => number = () => performance.now()) {
    const { adres, oturum } = GENEL_HIZ_SINIRLARI;
    this.adresler = new JetonKovalari(adres.enCok, adres.dolumMs, simdi);
    this.oturumlar = new JetonKovalari(oturum.enCok, oturum.dolumMs, simdi);
  }

  // Oturumsuz isteği aracı katmanın imzaladığı adrese göre sayar; hak dolmuşsa cok_istek atar.
  adresSay(adres: string): void {
    GenelHizSiniri.reddetDolduysa(this.adresler.al(adres));
  }

  // Doğrulanmış oturumun isteğini oturuma göre sayar; hak dolmuşsa cok_istek atar.
  oturumSay(oturumId: string): void {
    GenelHizSiniri.reddetDolduysa(this.oturumlar.al(oturumId));
  }

  private static reddetDolduysa(yenidenDenemeSn: number | undefined): void {
    if (yenidenDenemeSn !== undefined) {
      throw new SinirHatasi(
        'cok_istek',
        'Çok fazla istek yapıldı; bir süre sonra yeniden deneyin',
        yenidenDenemeSn,
      );
    }
  }
}
