import 'server-only';
import { ortamDegiskeni } from '../../../shared/backend/istek';

// Uygulamanın tarayıcıdan görünen kök adresi (KR-014 Seçim 8); parola belirleme bağlantısı bununla
// kurulur, isteğin Origin başlığı okunmaz. Yalnız sunucuda okunur; değeri depoya yazılmaz.
const UYGULAMA_ADRESI = 'UYGULAMA_ADRESI';

// Geçerli değer yolu, sorgusu ve parçası olmayan http(s) adresidir; sondaki tek '/' kökte kalmaz.
// Bağlantıdaki kod tek kullanımlık olduğu için eylem bunu backend'i çağırmadan önce sorar: adres
// kurulamazsa kod üretilmeden durur. Çatının URL hatası değeri taşıdığı için yerine adı söyleyen
// hata fırlatılır.
export function uygulamaAdresi(): string {
  const deger = ortamDegiskeni(UYGULAMA_ADRESI);
  try {
    const adres = new URL(deger);
    if (
      (adres.protocol !== 'http:' && adres.protocol !== 'https:') ||
      adres.pathname !== '/' ||
      adres.search !== '' ||
      adres.hash !== ''
    ) {
      throw new Error();
    }
    return adres.origin;
  } catch {
    throw new TypeError(
      `${UYGULAMA_ADRESI} yolu, sorgusu ve parçası olmayan bir http(s) adresi değil`,
    );
  }
}
