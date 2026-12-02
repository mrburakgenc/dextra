// Giriş işinin sonucu. Cihaz sırrı, yenileme belirteci ve bilinen cihaz kanıtı yalnız burada düz
// hâliyle bulunur; tabloda yalnız özetleri durur.
export interface GirisSonucu {
  readonly erisimBelirteci: string;
  readonly yenilemeBelirteci: string;
  readonly cihazSirri: string;
  readonly oturumId: string;
  readonly bilinenCihaz: string;
}
