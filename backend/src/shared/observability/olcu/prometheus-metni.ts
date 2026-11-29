// Prometheus sergileme biçimi, metin sürümü 0.0.4 (TS-011 "Yapı" A 2; AK-2). Kitaplık eklenmez:
// satırlar burada elle yazılır. Her ölçü önce `# HELP` ve `# TYPE` satırını, sonra her değeri için
// bir `ad{etiketler} sayı` satırını taşır; değeri olmayan ölçü yalnız iki yorum satırıyla kalır.
export const PROMETHEUS_ICERIK_TURU = 'text/plain; version=0.0.4; charset=utf-8';

export interface OlcuDegeri {
  readonly etiketler?: Readonly<Record<string, string>>;
  readonly deger: number;
}

export interface Olcu {
  readonly ad: string;
  readonly yardim: string;
  readonly tur: 'gauge' | 'counter';
  readonly degerler: readonly OlcuDegeri[];
}

// HELP metninde ters bölü ve satır sonu, etiket değerinde bunlara ek olarak çift tırnak kaçırılır.
function yardimKacir(metin: string): string {
  return metin.replaceAll('\\', '\\\\').replaceAll('\n', '\\n');
}

function etiketKacir(metin: string): string {
  return yardimKacir(metin).replaceAll('"', '\\"');
}

function degerSatiri(ad: string, { etiketler, deger }: OlcuDegeri): string {
  const ciftler = Object.entries(etiketler ?? {}).map(
    ([anahtar, deger]) => `${anahtar}="${etiketKacir(deger)}"`,
  );
  const etiket = ciftler.length === 0 ? '' : `{${ciftler.join(',')}}`;
  return `${ad}${etiket} ${String(deger)}`;
}

export function prometheusMetni(olculer: readonly Olcu[]): string {
  const satirlar = olculer.flatMap((olcu) => [
    `# HELP ${olcu.ad} ${yardimKacir(olcu.yardim)}`,
    `# TYPE ${olcu.ad} ${olcu.tur}`,
    ...olcu.degerler.map((deger) => degerSatiri(olcu.ad, deger)),
  ]);
  return `${satirlar.join('\n')}\n`;
}
