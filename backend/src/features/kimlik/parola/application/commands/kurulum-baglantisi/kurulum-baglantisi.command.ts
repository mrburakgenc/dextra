// Kurulum komutu (TS-002 AK-15; KR-009 Seçim 9; KR-019): komut satırından gelir. Bağlantı, canlı
// (Kök, SuperAdmin) üyeliği olan, sistem aktörü olmayan ve unutulmamış kişi için üretilir; böyle birden
// çok kişi varsa bağlantının kimin için üretileceği kullanıcı adıyla verilir.
export interface KurulumBaglantisiKomutu {
  readonly kullaniciAdi?: string | undefined;
}
