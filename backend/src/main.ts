import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { httpUygulamasiniKur } from './shared/http/infrastructure/http-uygulamasi.js';
import { gunlukBiciminiKur } from './shared/observability/gunluk/gunluk-bicimi.js';

async function bootstrap(): Promise<void> {
  // Günlük biçimi GUNLUK_BICIMI'nden okunur; geçersiz değer uygulamayı açtırmaz (TS-011 AK-3).
  gunlukBiciminiKur(process.env);
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Tür koklama yasağı ve açık gövde boyu sınırı (TS-010 "Yapı" D 15).
  httpUygulamasiniKur(app);
  // SIGTERM ya da SIGINT gelince kapanış kancaları koşar: aktarıcı döngüleri, kuyruk dinleyicileri
  // ve veritabanı havuzları düzenli kapanır (TS-003 Onarım). useProcessExit: kapanış bitince süreç
  // 0 ile çıkar; seçenek verilmezse Nest sinyali sürece yeniden gönderir ve süreç sinyalle ölür.
  app.enableShutdownHooks(['SIGTERM', 'SIGINT'], { useProcessExit: true });
  // Dinlenen adres DINLENEN_ADRES'ten gelir; verilmezse bütün arayüzler dinlenir (TS-011 AK-6).
  const port = process.env['PORT'] ?? 3000;
  const dinlenenAdres = process.env['DINLENEN_ADRES'];
  await (dinlenenAdres === undefined
    ? app.listen(port)
    : app.listen(port, dinlenenAdres));
}
await bootstrap();
