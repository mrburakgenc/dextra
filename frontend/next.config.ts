import type { NextConfig } from 'next';

// İki yıl; HSTS yalnız üretimde gönderilir (geliştirme düz HTTP ile koşar). Ara katmandaki değerle aynıdır.
const HSTS_SURESI_SN = 63_072_000;

const nextConfig: NextConfig = {
  // Derleme çıktısı kök .gitignore'un zaten yok saydığı klasöre yazılır (TS-004).
  distDir: 'dist',
  // Ara katmanın dışında kalan yollar da sabit güvenlik başlıklarını taşır (TS-010 Yapı 14): matcher durağan
  // dosyayı uzantısıyla tanıdığı için `/kullanicilar/x.txt` gibi uzantıyla biten bir sayfa yolu ara katmana
  // uğramaz ve başlıksız dönerdi. İçerik güvenliği politikası isteğe özel tek kullanımlık değer taşıdığı için
  // yalnız ara katmandadır; ara katman koştuğu yolda bu başlıkları aynı değerlerle yeniden yazar.
  headers() {
    const gelistirme = process.env.NODE_ENV === 'development';
    return Promise.resolve([
      {
        source: '/:path*',
        headers: [
          { key: 'x-frame-options', value: 'DENY' },
          { key: 'x-content-type-options', value: 'nosniff' },
          { key: 'referrer-policy', value: 'strict-origin-when-cross-origin' },
          ...(gelistirme
            ? []
            : [
                {
                  key: 'strict-transport-security',
                  value: `max-age=${String(HSTS_SURESI_SN)}; includeSubDomains`,
                },
              ]),
        ],
      },
    ]);
  },
};

export default nextConfig;
