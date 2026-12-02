// Deneme sınırının sayıları (TS-010 AU-5; kullanıcının seçimi, başlangıç değeri): (hesap, adres)
// çifti için 15 dakikada 5, yalnız hesap için 15 dakikada 20 deneme. Pencere sabittir: ilk sayılan
// denemeyle başlar, süresi dolunca sayaç sıfırdan başlar. Bilinen cihaz kanıtının (hesap, kanıt)
// sayacı çiftin eşiğini alır (KR-018 AK-5; başlangıç değeri).
export const DENEME_SINIRLARI = {
  cift: { enCok: 5, pencereSn: 15 * 60 },
  hesap: { enCok: 20, pencereSn: 15 * 60 },
  kanit: { enCok: 5, pencereSn: 15 * 60 },
} as const;

export type AnahtarTuru = keyof typeof DENEME_SINIRLARI;

// Bir denemenin anahtarlarının kaynağı. Hesap denenen kullanıcı adıdır; var olup olmadığına
// bakılmaz. Adres aracı katmanın imzaladığı istemci adresidir. Adres zorunlu alandır: adressiz sayım
// adres: null ile açıkça seçilir; o zaman yalnız hesap sayılır, çiftin eşiği uygulanmaz (TS-010 AK-11).
// Hesap için geçerli bilinen cihaz kanıtı taşıyan deneme yalnız kanıtın kendi sayacına yazılır;
// kanıt, kanıt satırının kimliğidir, sırrın kendisi değil (KR-018; KU-023).
export type DenemeAnahtari =
  | { readonly hesap: string; readonly adres: string | null }
  | { readonly hesap: string; readonly kanit: string };

// Anahtarın sayaç satırları, kilit sırasıyla: kanıtlı anahtarda yalnız (kanit, kanıt); öbüründe
// adres varsa önce (cift, adres), sonra (hesap, boş adres).
export function sayacSatirlari(
  anahtar: DenemeAnahtari,
): { tur: AnahtarTuru; adres: string }[] {
  if ('kanit' in anahtar) {
    return [{ tur: 'kanit', adres: anahtar.kanit }];
  }
  const hesap = { tur: 'hesap', adres: '' } as const;
  return anahtar.adres === null
    ? [hesap]
    : [{ tur: 'cift', adres: anahtar.adres }, hesap];
}

// Kullanıcı adı girilmeyen uçlarda hesabın yerini tutan, sınanan sırrın sahibi (TS-010 AK-8, AK-11).
export type SirSahibi = 'Oturum' | 'Kullanici' | 'Adres';

// Sahibin sayaçtaki hesap adı: türü ve kimliği. Tür büyük harfle başlar; giriş ucunun hesabı küçük
// harfe çevrilmiş kullanıcı adı olduğu için bu biçimde olamaz: girişte yazılan bir ad başka bir ucun
// sayacına dokunamaz.
export function sahibinHesabi(sahip: SirSahibi, kimlik: string): string {
  return `${sahip}:${kimlik}`;
}
