// Çekirdek repository: bilinen_cihaz tablosuna yetki kapısından geçmeden erişir (KR-010 Seçim 48'in
// adıyla istisnası; parola bağlantısı gibi). Tabloda kanıtın yalnız özeti durur (KR-018 AK-4).
// Gerçeklemesi infrastructure/repositories altındadır.
import { RepoBelirteci } from '../../../../../shared/database/domain/repo-belirteci.js';

export interface BilinenCihazOkumaRepo {
  // Özeti verilen, kullanıcı adı `kullaniciAdi` olan kişiye ait ve son kullanımı `enEskiKullanim`dan
  // sonra olan kanıtın kimliği; yoksa null.
  taninan(
    sirOzeti: string,
    kullaniciAdi: string,
    enEskiKullanim: Date,
  ): Promise<string | null>;
}

export interface BilinenCihazRepo extends BilinenCihazOkumaRepo {
  ekle(satir: {
    id: string;
    kullaniciId: string;
    sirOzeti: string;
    zaman: Date;
  }): Promise<void>;
  // Kişinin verilen kanıtının özetini yeniler ve son kullanım zamanını yazar; satır yoksa false.
  dondur(
    id: string,
    kullaniciId: string,
    sirOzeti: string,
    zaman: Date,
  ): Promise<boolean>;
  // Kişinin son kullanımı en yakın `kalan` kanıtı dışındakileri siler; silinenlerin kimlikleri.
  fazlasiniSil(kullaniciId: string, kalan: number): Promise<string[]>;
  // Kişinin bütün kanıtlarını siler; silinenlerin kimlikleri.
  hepsiniSil(kullaniciId: string): Promise<string[]>;
}

export const BILINEN_CIHAZ_REPO = new RepoBelirteci<
  BilinenCihazOkumaRepo,
  BilinenCihazRepo
>('BilinenCihazRepo');
