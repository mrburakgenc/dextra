// Kuyruk göçü komutu (TS-012 Yapı 3): `pnpm -C backend kuyruk-gocu` kuyruk tablolarını DATABASE_URL'nin
// veritabanında kuyruk şemasına kurar ya da günceller; uygulanmış göçü yeniden uygulamaz, ikinci koşusu
// bir şey değiştirmez. Uygulama bağlamı açılmaz: göç yalnız veritabanı adresini ister. Başarıda 0, hatada
// 1 ile çıkar.
import { kuyrukGocunuKos } from './shared/messaging/infrastructure/kuyruk/kuyruk-gocu.js';
import { KUYRUK_SEMASI } from './shared/messaging/infrastructure/kuyruk/bullmq-is-kuyrugu.js';

try {
  const connectionString = process.env['DATABASE_URL'];
  if (connectionString === undefined) {
    throw new Error('DATABASE_URL ortam değişkeni tanımlı değil');
  }
  await kuyrukGocunuKos(connectionString);
  process.stdout.write(`Kuyruk göçü uygulandı (şema: ${KUYRUK_SEMASI})\n`);
} catch (hata) {
  process.stderr.write(
    `Kuyruk göçü başarısız: ${hata instanceof Error ? hata.message : String(hata)}\n`,
  );
  process.exitCode = 1;
}
