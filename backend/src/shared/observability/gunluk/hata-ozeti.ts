// Günlüğe yazılan hata özeti (KR-013 Seçim 9, taslak: "Metin hiç yazılmasın"). Hatanın metni girdiye
// verilen değeri taşıyabildiği için hiçbir satırı yazılmaz; meta ve cause da yazılmaz. Özetin ilk satırı
// hatanın sınıfıdır (Error ise güncel adı, değilse türü), varsa metin türündeki kodu ayraç içinde yanına
// yazılır; sonraki satırlar yığının yalnız çerçeve satırlarıdır. Error olmayan değerin yalnız türü yazılır.
export function hataOzeti(hata: unknown): string {
  if (!(hata instanceof Error)) {
    return typeof hata;
  }
  const kod = (hata as { code?: unknown }).code;
  const sinif =
    typeof kod === 'string' ? `${hata.name} (kod ${kod})` : hata.name;
  return [sinif, ...cerceveler(hata)].join('\n');
}

const CERCEVE = /^\s+at /;

// V8 yığının başlığını hata kurulurken "<ad>: <metin>" olarak yazar; ad sonradan değişebildiği için
// başlık addan değil metnin bittiği yerden ayrılır. Metin çok satırlı olabilir ve çerçeveye benzeyen satır
// taşıyabilir: metnin bittiği satırdan sonrası alınır. Metin yığının ilk satırında başlamıyorsa (metin
// sonradan değiştirilmiş ya da yığın elle kurulmuştur) başlığın nerede bittiği bilinmez; hiçbir satır
// alınmaz.
function cerceveler(hata: Error): string[] {
  const { stack, message } = hata;
  if (typeof stack !== 'string') {
    return [];
  }
  const metinBasi = stack.indexOf(message);
  if (metinBasi < 0 || stack.slice(0, metinBasi).includes('\n')) {
    return [];
  }
  const baslikSonu = stack.indexOf('\n', metinBasi + message.length);
  if (baslikSonu < 0) {
    return [];
  }
  return stack
    .slice(baslikSonu + 1)
    .split('\n')
    .filter((satir) => CERCEVE.test(satir));
}
