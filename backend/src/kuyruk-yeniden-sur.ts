// Yeniden sürme komutu (TS-012 Yapı 4; AK-1, AK-2): `pnpm -C backend kuyruk-yeniden-sur [kuyruk]` adı
// verilen kuyruğun, ad verilmezse bütün kuyrukların denemesi biten (başarısız) işlerini yeniden sürer
// ve kaç iş sürüldüğünü yazar; olayın gövdesini ve işin hata metnini yazmaz. Sürülen iş, kuyruğu
// dinleyen uygulamada işlenir; olayı tamamlamış tüketici onu atlar (tekrar güvenliği). Başarısız iş
// yoksa "0" yazar ve 0 ile çıkar; kuyruk yoksa ya da komut hata verirse 1 ile çıkar.
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  IS_KUYRUGU,
  type IsKuyrugu,
} from './shared/messaging/domain/kuyruk/is-kuyrugu.js';
import { KomutBaglamiModule } from './shared/messaging/komut-baglami.module.js';
import { KuyrukModule } from './shared/messaging/kuyruk.module.js';

// Uygulama komut bağlamında açılır (TS-002 AK-25); yalnız kuyruk kapısı gerekir, kapı yalnız
// DATABASE_URL ister.
@Module({ imports: [KomutBaglamiModule, KuyrukModule] })
class YenidenSurmeKomutuModulu {}

// abortOnError: false — açılış hatası süreci process.abort ile öldürmez, aşağıdaki catch'e ulaşır
// (tohum komutundaki gibi yalnız kullanılan alan seçilerek verilir).
type BaglamSecenekleri = NonNullable<
  Parameters<typeof NestFactory.createApplicationContext>[1]
>;
const secenekler: Pick<BaglamSecenekleri, 'abortOnError'> = {
  abortOnError: false,
};

try {
  const [kuyruk, ...fazla] = process.argv.slice(2);
  if (fazla.length > 0) {
    throw new Error('En çok bir kuyruk adı verilir');
  }
  const baglam = await NestFactory.createApplicationContext(
    YenidenSurmeKomutuModulu,
    secenekler,
  );
  try {
    const surulen = await baglam
      .get<IsKuyrugu>(IS_KUYRUGU)
      .basarisizlariYenidenSur(kuyruk);
    process.stdout.write(`Yeniden sürülen iş: ${String(surulen)}\n`);
  } finally {
    await baglam.close();
  }
} catch (hata) {
  process.stderr.write(
    `Yeniden sürme başarısız: ${hata instanceof Error ? hata.message : String(hata)}\n`,
  );
  process.exitCode = 1;
}
