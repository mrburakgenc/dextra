import { ConsoleLogger, Logger } from '@nestjs/common';

// Günlük biçimi (TS-011 "Yapı" A 3; AK-3): `json` verilirse çatının kendi desteğiyle satır başına JSON
// yazılır; `metin` ya da değişken verilmemişse çatının varsayılan okunur biçimi kalır. Başka değer
// açılışta hatadır.
export const GUNLUK_BICIMI_DEGISKENI = 'GUNLUK_BICIMI';

// Uygulama kurulmadan önce çağrılır: çatının ortak günlük yazıcısını seçilen biçime çevirir, böylece
// açılış satırları da o biçimde yazılır. Uygulama günlük seçeneği verilmeden kurulunca bu yazıcı kalır.
export function gunlukBiciminiKur(
  ortam: Readonly<Record<string, string | undefined>>,
): void {
  const bicim = ortam[GUNLUK_BICIMI_DEGISKENI];
  if (bicim === undefined || bicim === 'metin') {
    return;
  }
  if (bicim !== 'json') {
    throw new Error(
      `${GUNLUK_BICIMI_DEGISKENI} ortam değişkeni "json" ya da "metin" olmalı`,
    );
  }
  Logger.overrideLogger(new ConsoleLogger({ json: true }));
}
