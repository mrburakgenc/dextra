import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { backendCagrisi } from './shared/backend/istek';
import {
  ERISIM_CEREZI_SURESI_SN,
  OTURUM_CEREZLERI,
  secenekler,
  UZUN_CEREZ_SURESI_SN,
} from './shared/oturum/cerezler';

// Ara katman (Next.js 16'da "proxy"; sayfadan ve işten önce Node.js çalışma zamanında koşar).
// Oturumun sessiz yenilenmesi (TS-004 "Oturumun yenilenmesi"; TS-002 AK-49 madde 7): erişim
// çerezi yokken yenileme ve cihaz çerezi varsa backend'den yeni çift alınır. Sunucu bileşeni
// çerez yazamadığı için çerezi hem süren isteğe hem cevaba yazabilen tek yer burasıdır.
// Eşzamanlı istekler için kilit yoktur: backend aynı eski belirteçle 10 saniye içinde gelen
// isteğe aynı çifti verir (AK-49 madde 3).

const YenilemeCevabi = z.object({
  erisimBelirteci: z.string(),
  yenilemeBelirteci: z.string(),
});

// Açık sayfalarda oturum yenilenmez; ara katman orada yalnız güvenlik başlıklarını koyar.
const ACIK_SAYFA = /^\/(?:giris|parola-belirle)(?:\/|$)/;

// İki yıl; HSTS yalnız üretimde gönderilir (geliştirme düz HTTP ile koşar).
const HSTS_SURESI_SN = 63_072_000;

// Sıkı içerik güvenliği politikası (TS-010 Yapı 14, AU-10): yalnız bu istekte üretilen tek
// kullanımlık değeri taşıyan betik çalışır; çatı değeri süren isteğin politika başlığından okuyup
// kendi betiklerine ve satır içi biçemlerine koyar ('strict-dynamic': o betiklerin yüklediği
// parçalar da çalışır). Geliştirmede çatının istediği gevşeme: React hata ayıklaması için
// 'unsafe-eval', geliştirme katmanının satır içi biçemleri için style-src 'unsafe-inline'.
function icerikGuvenligiPolitikasi(deger: string, gelistirme: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${deger}' 'strict-dynamic'${gelistirme ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${gelistirme ? "'unsafe-inline'" : `'nonce-${deger}'`}`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

// Süren istek, eklenen politika başlığıyla (ve varsa yenilenen çerezle) sürer.
function surdur(istek: NextRequest, politika: string): NextResponse {
  const basliklar = new Headers(istek.headers);
  basliklar.set('content-security-policy', politika);
  return NextResponse.next({ request: { headers: basliklar } });
}

export async function proxy(istek: NextRequest): Promise<NextResponse> {
  const gelistirme = process.env.NODE_ENV === 'development';
  // 128 bit, şifreleme gücünde rastgele.
  const deger = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString(
    'base64',
  );
  const politika = icerikGuvenligiPolitikasi(deger, gelistirme);
  const cevap = ACIK_SAYFA.test(istek.nextUrl.pathname)
    ? surdur(istek, politika)
    : await oturumuYenile(istek, politika);
  cevap.headers.set('content-security-policy', politika);
  cevap.headers.set('x-frame-options', 'DENY');
  cevap.headers.set('x-content-type-options', 'nosniff');
  cevap.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  if (!gelistirme) {
    cevap.headers.set(
      'strict-transport-security',
      `max-age=${String(HSTS_SURESI_SN)}; includeSubDomains`,
    );
  }
  return cevap;
}

async function oturumuYenile(
  istek: NextRequest,
  politika: string,
): Promise<NextResponse> {
  const cerezler = istek.cookies;
  const yenileme = cerezler.get(OTURUM_CEREZLERI.yenileme)?.value;
  const cihaz = cerezler.get(OTURUM_CEREZLERI.cihaz)?.value;
  if (
    cerezler.has(OTURUM_CEREZLERI.erisim) ||
    yenileme === undefined ||
    cihaz === undefined
  ) {
    return surdur(istek, politika);
  }

  // Adres yalnız BACKEND_ADRESI'nden kurulur; imza başlıkları backend isteğinin tek yerinden
  // gelir. Belirteçler ve cihaz sırrı günlüğe yazılmaz.
  const sonuc = await backendCagrisi(
    {
      yol: '/kimlik/oturum/yenile',
      yontem: 'POST',
      govde: { yenilemeBelirteci: yenileme, cihazSirri: cihaz },
    },
    istek.headers,
    undefined,
  );

  // Sözleşmeye uymayan başarı cevabı da geçici arızadır: aşağıdaki son dala düşer.
  const okunan = sonuc.basarili ? YenilemeCevabi.safeParse(sonuc.govde) : null;
  if (okunan?.success === true) {
    const yeni = okunan.data;
    // Süren isteğin çerez başlığı değişir; sayfa aynı istekte yeni belirteci görür.
    cerezler.set(OTURUM_CEREZLERI.erisim, yeni.erisimBelirteci);
    cerezler.set(OTURUM_CEREZLERI.yenileme, yeni.yenilemeBelirteci);
    const cevap = surdur(istek, politika);
    cevap.cookies.set(
      OTURUM_CEREZLERI.erisim,
      yeni.erisimBelirteci,
      secenekler(ERISIM_CEREZI_SURESI_SN),
    );
    cevap.cookies.set(
      OTURUM_CEREZLERI.yenileme,
      yeni.yenilemeBelirteci,
      secenekler(UZUN_CEREZ_SURESI_SN),
    );
    return cevap;
  }

  // Yenilenemeyen oturum biter (TS-004 Değişmez 5).
  if (!sonuc.basarili && sonuc.hata.kod === 'kimlik_gerekli') {
    const cevap = NextResponse.redirect(new URL('/giris', istek.url));
    for (const ad of Object.values(OTURUM_CEREZLERI)) {
      cevap.cookies.delete(ad);
    }
    return cevap;
  }

  // Ulaşılamadı, sözleşmeye uymayan cevap ya da öbür hatalar (5xx dahil): geçici arıza oturumu düşürmez; çerezlere
  // dokunulmaz, istek sürer.
  return surdur(istek, politika);
}

// /oturum-bitti (sayfa değil, yönlendiren rota işleyicisi), çatının iç yolları (/_next/) ve
// durağan dosyalar (favicon.ico gibi) ara katmanın dışında kalır; açık sayfalar güvenlik
// başlıkları için içeridedir. Durağan dosya uzantı listesiyle tanınır: çatı panel sayfasının RSC
// isteğini ".rsc" sonekiyle de eşler; "noktalı her yol" kuralı o isteği dışarıda bırakırdı.
export const config = {
  matcher: [
    '/((?!oturum-bitti(?:/|$)|_next/|.*\\.(?:ico|png|jpe?g|gif|svg|webp|avif|txt|xml|webmanifest|css|js|map|woff2?|ttf)$).*)',
  ],
};
