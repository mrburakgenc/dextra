// Kimliği olmayan listenin anahtarı (react-x/no-array-index-key): dizideki konumdan değil, öğenin
// içeriğinden ve o içeriğin kaçıncı kez geldiğinden türer; birebir aynı iki öğenin anahtarı da
// ayrıdır. Sayı son '#'tan sonra durduğu için içerik '#' taşısa da iki anahtar çakışmaz.
export function icerikAnahtarli<T>(
  ogeler: readonly T[],
  icerik: (oge: T) => string,
): { readonly anahtar: string; readonly oge: T }[] {
  const kacinci = new Map<string, number>();
  return ogeler.map((oge) => {
    const metin = icerik(oge);
    const kez = (kacinci.get(metin) ?? 0) + 1;
    kacinci.set(metin, kez);
    return { anahtar: `${metin}#${String(kez)}`, oge };
  });
}
