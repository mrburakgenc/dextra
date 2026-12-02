import { redirect } from 'next/navigation';
import { backendIstegi } from '../../shared/backend/istek';
import {
  erisimBelirteciniOku,
  oturumCerezleriniSil,
} from '../../shared/oturum/cerezler';

// Oturum bitti yolu (TS-004): sunucu bileşeni çerez değiştiremediği için backend'in 401'inde
// buraya yönlendirir. İşleyici yalnız üç oturum çerezini siler ve giriş ekranına döner; aynı
// kökenden gelen istekte backend'e istek atmaz.
// Başka siteden ya da aynı alan adının başka alt alanından gelen istek (Sec-Fetch-Site
// cross-site ya da same-site) açık bir oturumu kapattıramaz (KR-021, KR-022, KU-027): erişim
// çerezi varsa backend'e bir kez sorulur, çerezler yalnız kimlik_gerekli cevabında silinir; öbür
// her durumda çerezlere dokunulmadan ana sayfaya dönülür. Başlık yoksa çerezler silinir (AK-3).
export async function GET(istek: Request): Promise<never> {
  const kaynak = istek.headers.get('sec-fetch-site');
  if (kaynak === 'cross-site' || kaynak === 'same-site') {
    // Erişim çerezi yoksa soru sorulamaz; ana sayfada ara katman yenilemeyi dener (KR-022 AK-3).
    if ((await erisimBelirteciniOku()) === undefined) {
      redirect('/');
    }
    // Panel düzeninin de okuduğu, kimlik isteyen ve yan etkisi olmayan uç (KR-022 AK-5).
    const sonuc = await backendIstegi({
      yol: '/kimlik/oturum/yetkilerim',
      yontem: 'GET',
      oturumlu: true,
    });
    if (sonuc.basarili || sonuc.hata.kod !== 'kimlik_gerekli') {
      redirect('/');
    }
  }
  await oturumCerezleriniSil();
  redirect('/giris');
}
