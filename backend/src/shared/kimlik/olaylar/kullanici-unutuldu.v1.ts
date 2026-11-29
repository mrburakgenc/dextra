// "Kullanıcı unutuldu" olayının sözleşmesi, sürüm 1 (KR-012 Seçim 4, Kural 1; TS-011 "Yapı" 10 ve
// AK-8): tür adı, sürüm ve taşıdığı düz veri. Veri yalnız kullanıcının kimliğidir; kişisel değer
// taşımaz (KR-012 Kural 7). Kişisel veri tutan feature bu olayı dinleyip kendi kopyasını değiştirir;
// bugün tüketicisi yoktur.
export const KULLANICI_UNUTULDU_V1 = {
  ad: 'kullanici.unutuldu',
  surum: 1,
} as const;

export interface KullaniciUnutulduV1 {
  readonly kullanici_id: string;
}
