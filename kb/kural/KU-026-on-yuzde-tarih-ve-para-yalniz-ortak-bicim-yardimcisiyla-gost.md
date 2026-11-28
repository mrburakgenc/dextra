---
kimlik: KU-026
tur: kural
durum: taslak
surum: 1
baslik: Ön yüzde tarih ve para yalnız ortak biçim yardımcısıyla gösterilir
dayanak: [KR-014@1]
kapsam: [frontend/src/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: mekanik
denetim_ref: [DN-003]
bakis: 2026-12-29
---
Ön yüzde tarih ve para yalnız ortak biçim yardımcılarıyla gösterilir (`frontend/src/shared/bicim/bicim.ts`: `tarih`, `tarihSaat`, `para`). Ekran, bileşen ya da eylem `toLocaleString`, `toLocaleDateString`, `toLocaleTimeString`, `Intl.DateTimeFormat` ya da `Intl.NumberFormat` çağırmaz. Biçim Türkçe, İstanbul saati ve Türk lirasıdır; para kuruş cinsinden tam sayıdan gösterilir.

## Neden
Kullanıcının seçimi (KR-014 Seçim 3): biçim tek yerde durur; ekranlar birbirinden farklı tarih ve para yazmaz, saat dilimi hatası tek yerde düzelir.

## İhlal örneği
Bir tabloda `new Date(kayit.olusturmaZamani).toLocaleDateString('tr-TR')` yazmak.

## Uygun örnek
`tarihSaat(kayit.olusturmaZamani)` (`frontend/src/shared/bicim/bicim.ts`).

## Bu depodaki denetim
Mekaniktir: `frontend/eslint.config.mjs` içindeki `no-restricted-properties` kuralı bu çağrıları `src/shared/bicim` dışında hata sayar; lint DN-003 olarak push kapısında ve sunucu tarafı kapıda koşar.
