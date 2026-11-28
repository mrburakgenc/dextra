// Deneme sınırı testlerinin ortak yardımcıları (GV-198; ürün kodu değil): günlüğün hata satırlarını
// yakalamak, sayaç deposunun asıl hatasının günlükte nasıl yazıldığını sınamak ve başarıdan sonraki
// sıfırlamayı hata verdirmek.
import { Logger } from '@nestjs/common';
import type pg from 'pg';

// Hata düzeyindeki günlük satırlarını yakalar (yazdırmaz); döndürülen işlev o ana kadarki iletileri
// verir. Casusu testin afterEach'teki vi.restoreAllMocks'u kaldırır.
export function gunlukHatalari(): () => string[] {
  const casus = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
  return () => casus.mock.calls.map(([ileti]) => String(ileti));
}

// Sayaç deposunun asıl hatası (sürücünün hatası; HataSuzgeci'nin yazdığı KodluHata değil) sınıfıyla
// günlüktedir; hiçbir satır veritabanının hata metnini, kullanıcı adını ya da adresi taşımaz (KR-013).
export function asilHatayiSina(
  satirlar: readonly string[],
  yasaklar: readonly string[],
): void {
  expect(
    satirlar.some((satir) => /\bPrismaClient\w*Error\b/.test(satir)),
  ).toBe(true);
  for (const yasak of ['deneme_sayaci', SIFIRLAMA_HATASI, ...yasaklar]) {
    expect(satirlar.filter((satir) => satir.includes(yasak))).toEqual([]);
  }
}

const SIFIRLAMA_HATASI = 'sifirlama kapali';

// Sayaç tablosunda silmeyi reddeden geçici tetikleyiciyle işi koşturur: başarıdan sonraki sıfırlama
// (çiftin satırını silen ilk sorgu) hata verir; hakkın ayrılması (ekleme ve güncelleme) çalışır.
export async function sifirlamaKapaliyken<T>(
  db: pg.Client,
  is: () => Promise<T>,
): Promise<T> {
  await db.query(`create function sifirlama_kapali() returns trigger language plpgsql as $$
    begin raise exception '${SIFIRLAMA_HATASI}'; end $$`);
  await db.query(`create trigger sifirlama_kapali before delete on deneme_sayaci
    for each statement execute function sifirlama_kapali()`);
  try {
    return await is();
  } finally {
    await db.query('drop trigger sifirlama_kapali on deneme_sayaci');
    await db.query('drop function sifirlama_kapali()');
  }
}
