// Deneme sınırının sayıları (TS-010 AU-5; kullanıcının seçimi, başlangıç değeri): (hesap, adres)
// çifti için 15 dakikada 5, yalnız hesap için 15 dakikada 20 deneme. Pencere sabittir: ilk sayılan
// denemeyle başlar, süresi dolunca sayaç sıfırdan başlar.
export const DENEME_SINIRLARI = {
  cift: { enCok: 5, pencereSn: 15 * 60 },
  hesap: { enCok: 20, pencereSn: 15 * 60 },
} as const;

export type AnahtarTuru = keyof typeof DENEME_SINIRLARI;

// Bir denemenin iki anahtarının kaynağı. Hesap denenen kullanıcı adıdır; var olup olmadığına
// bakılmaz. Adres aracı katmanın imzaladığı istemci adresidir.
export interface DenemeAnahtari {
  readonly hesap: string;
  readonly adres: string;
}
