// @vitest-environment node
// DOM istemez; node ortamında import.meta.url dosya adresidir (jsdom'da değildir).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { kaydiEtiketle, type YetkiKurali, yetkiKur } from './yetki';

// Sunucu ile ekranın eşlik testi (TS-008 "Doğrulama"): arka yüzün testinin kullandığı veri yerinden
// okunur (backend/test/veri/yetki-eslik.json). Her durumda dosyadaki "yetkilerim" kuralları ekrana
// verilir; ekranın her kayıt ve kolon için kararı, sunucunun aynı kurallarla verdiği karardır.

// Kuralın ekranın okuduğu kısmı; yetenekId ekranda kullanılmadığı için atılır.
const EslikKurali: z.ZodType<YetkiKurali> = z.object({
  action: z.string(),
  subject: z.string(),
  conditions: z.record(z.string(), z.unknown()).optional(),
  fields: z.array(z.string()).optional(),
  inverted: z.boolean().optional(),
});

// Veri biçimi doğrulanarak okunur; biçime uymayan veri açık bir hatayla testi düşürür.
const EslikVerisi = z.object({
  kaynak: z.string(),
  eylem: z.string(),
  kolonlar: z.array(z.string()),
  kayitlar: z.array(z.record(z.string(), z.unknown())),
  durumlar: z.array(
    z.object({
      ad: z.string(),
      kurallar: z.array(EslikKurali),
      beklenen: z.record(z.string(), z.record(z.string(), z.boolean())),
    }),
  ),
});

function eslikVerisiniOku(metin: string) {
  return EslikVerisi.parse(JSON.parse(metin));
}

const ESLIK = eslikVerisiniOku(
  readFileSync(
    new URL('../../../../backend/test/veri/yetki-eslik.json', import.meta.url),
    'utf8',
  ),
);

describe('eşlik verisinin okunması', () => {
  it('biçime uymayan veri hatayla düşer', () => {
    expect(() => eslikVerisiniOku(JSON.stringify({ ...ESLIK, durumlar: [{ ad: 1 }] }))).toThrow(
      z.ZodError,
    );
  });
});

describe('eşlik verisi (backend/test/veri/yetki-eslik.json): ekran her durumda sunucunun kararını verir', () => {
  it('veri 14 durum ve 210 kayıt-kolon kararı taşır', () => {
    expect(ESLIK.durumlar).toHaveLength(14);
    expect(
      ESLIK.durumlar.flatMap((d) =>
        Object.values(d.beklenen).flatMap((k) => Object.keys(k)),
      ),
    ).toHaveLength(210);
  });

  it.each(ESLIK.durumlar.map((durum) => [durum.ad, durum] as const))(
    '%s',
    (_ad, durum) => {
      const yetki = yetkiKur(durum.kurallar);

      const kararlar = Object.fromEntries(
        ESLIK.kayitlar.map((kayit) => [
          String(kayit['id']),
          Object.fromEntries(
            ESLIK.kolonlar.map((kolon) => [
              kolon,
              yetki.can(ESLIK.eylem, kaydiEtiketle(ESLIK.kaynak, kayit), kolon),
            ]),
          ),
        ]),
      );

      expect(kararlar).toEqual(durum.beklenen);
    },
  );
});
