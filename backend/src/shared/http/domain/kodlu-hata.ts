// Dışarıya dönen hata kodları ve HTTP durumları (TS-002 AK-11). Cevap gövdesi her zaman
// { kod, ileti, ayrinti } biçimindedir; çeviriyi yalnız HataSuzgeci yapar.
export const HATA_DURUMLARI = {
  dogrulama_hatasi: 400,
  kimlik_gerekli: 401,
  yetki_yok: 403,
  bulunamadi: 404,
  cakisma: 409,
  cok_deneme: 429,
  // Genel hız sınırının reddi (TS-010 AK-5). Durumu 429 olan çatı hatasını HataSuzgeci bu koda
  // çevirir: aynı durumu taşıyan iki koddan tabloda sonra geleni alınır.
  cok_istek: 429,
  beklenmeyen_hata: 500,
  yeniden_dene: 503,
} as const;

export type HataKodu = keyof typeof HATA_DURUMLARI;

// Uygulama kodu dışarıya dönecek hatayı bununla atar; ileti ve ayrıntı istemciye olduğu gibi gider.
export class KodluHata extends Error {
  override readonly name = 'KodluHata';

  constructor(
    readonly kod: HataKodu,
    ileti: string,
    readonly ayrinti?: unknown,
  ) {
    super(ileti);
  }
}

// Sınır reddi (TS-010 AK-5): kaç saniye sonra yeniden denenebileceği gövdenin ayrıntısında
// ({ yenidenDenemeSn }) ve HataSuzgeci'nin koyduğu Retry-After başlığında aynı sayıyla gider.
export class SinirHatasi extends KodluHata {
  constructor(
    kod: 'cok_deneme' | 'cok_istek',
    ileti: string,
    readonly yenidenDenemeSn: number,
  ) {
    super(kod, ileti, { yenidenDenemeSn });
  }
}
