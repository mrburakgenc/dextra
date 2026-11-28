// Genel hız sınırının sayıları (TS-010 AU-8; kullanıcının seçimi, başlangıç değeri): oturum başına
// dakikada 600, oturumsuz adres başına dakikada 300 istek. Kova boşken bir dakikada tümüyle dolar;
// muafiyet yoktur, sağlık ucu sayılmaz.
export const GENEL_HIZ_SINIRLARI = {
  oturum: { enCok: 600, dolumMs: 60_000 },
  adres: { enCok: 300, dolumMs: 60_000 },
} as const;
