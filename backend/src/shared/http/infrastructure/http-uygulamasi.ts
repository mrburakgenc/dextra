import type { IncomingMessage, ServerResponse } from 'node:http';
import type { NestExpressApplication } from '@nestjs/platform-express';

// Gövde boyu sınırı (bayt; TS-010 "Yapı" D 15). Değer çatının bugünkü varsayılanıdır (body-parser 2.4:
// 100 kB = 102 400 bayt; ölçüldü), burada açıkça verilir. Aşan istek 413 alır; HataSuzgeci onu 400
// dogrulama_hatasi'na çevirir.
export const GOVDE_BOYU_SINIRI = 100 * 1024;

// Arka yüzün en az başlık kümesi ve gövde ayrıştırıcıları (TS-010 "Yapı" D 15). Arka yüz yalnız aracı
// katmana konuştuğu için tarayıcı başlıklarının (CSP, HSTS, çerçeve yasağı) sahibi aracı katmandır;
// burada her cevaba yalnız tür koklama yasağı konur. CORS açılmaz (enableCors çağrılmaz).
// Uygulama init edilmeden çağrılır: başlık ara katmanı gövde ayrıştırıcılarından önce bağlandığı için
// ayrıştırıcının reddettiği istek (bozuk ya da çok büyük gövde) ve eşleşmeyen yol da başlığı taşır.
// Ayrıştırıcılar çatının varsayılan ikilisiyle (json, urlencoded extended) aynıdır, yalnız sınırları
// açıktır; çatı aynı adlı ayrıştırıcı bağlıysa kendi varsayılanını eklemez.
export function httpUygulamasiniKur(app: NestExpressApplication): void {
  app.use(
    (_istek: IncomingMessage, cevap: ServerResponse, sonraki: () => void) => {
      cevap.setHeader('X-Content-Type-Options', 'nosniff');
      sonraki();
    },
  );
  app.useBodyParser('json', { limit: GOVDE_BOYU_SINIRI });
  app.useBodyParser('urlencoded', { limit: GOVDE_BOYU_SINIRI, extended: true });
}
