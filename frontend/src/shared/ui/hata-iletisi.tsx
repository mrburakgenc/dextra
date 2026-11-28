// Ön yüzün tek hata kalıbı (KR-014): bütün ekranlar hata iletisini bu iki bileşenden gösterir ve
// ileti ekran okuyucuya duyurulur. İkisi de sunucu ve istemci bileşeninden kullanılır; ileti yoksa
// hiçbir şey çizmez.

// Sayfa ya da form düzeyindeki ileti.
export function GenelHata({ ileti }: Readonly<{ ileti: string | null }>) {
  if (ileti === null) {
    return null;
  }
  return (
    <p role="alert" className="font-medium text-red-700">
      {ileti}
    </p>
  );
}

// Alanın yanındaki ileti; girdi ona kimlik üzerinden aria-describedby ile bağlanır.
export function AlanHatasi({
  kimlik,
  ileti,
}: Readonly<{ kimlik: string; ileti: string | undefined }>) {
  if (ileti === undefined) {
    return null;
  }
  return (
    <p id={kimlik} role="alert" className="text-sm text-red-700">
      {ileti}
    </p>
  );
}
