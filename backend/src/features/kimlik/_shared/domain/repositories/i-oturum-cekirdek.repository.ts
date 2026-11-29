// Çekirdek repository: oturum tablosuna yetki kapısından geçmeden erişir (KR-010 Seçim 48'in adıyla
// istisnası). Yalnız kimlik/_shared içindeki parçalar kullanır. Gerçeklemesi
// infrastructure/repositories altındadır.
import { RepoBelirteci } from '../../../../../shared/database/domain/repo-belirteci.js';
import type { KapatilmaNedeni } from '../kapatilma-nedeni.js';

export interface KapananOturum {
  id: string;
  kapatilmaZamani: Date;
}

export interface OturumCekirdekRepo {
  // Kişinin kapatılmamış bütün oturumlarını verilen nedenle kapatır ve kapananları döner.
  hepsiniKapat(
    kullaniciId: string,
    neden: KapatilmaNedeni,
  ): Promise<KapananOturum[]>;
  // Kişinin bütün oturum satırlarında adresi ve tarayıcı bilgisini verilen değer yapar; değişen
  // oturumların kimliklerini döner.
  adresVeTarayiciyiDegistir(
    kullaniciId: string,
    deger: string,
  ): Promise<string[]>;
  // Kişinin oturumlarının sır satırlarını siler; silinenlerin oturum kimliklerini döner.
  sirlariSil(kullaniciId: string): Promise<string[]>;
}

export const OTURUM_CEKIRDEK_REPO = new RepoBelirteci<
  object,
  OturumCekirdekRepo
>('OturumCekirdekRepo');
