---
kimlik: KU-025
tur: kural
durum: taslak
surum: 1
baslik: Ön yüzde bir feature'ın kökünde dosya durmaz; her konu kendi alt klasöründedir
dayanak: [KR-014@1]
kapsam: [frontend/src/features/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2026-12-29
---
Ön yüzde bir feature'ın kökünde dosya durmaz: her dosya kullandığı konunun alt klasöründedir, birden çok konunun kullandığı dosya `_shared` klasöründedir. Klasör adları arka yüzdeki alt özellik adlarıyla aynıdır. Atomik tasarım katmanları (atoms, molecules, organisms) kurulmaz.

## Neden
Kullanıcının seçimi (KR-014 Seçim 6, "Hepsi alt klasöre"): bir konunun dosyaları bir arada durur ve arka yüzle aynı adı taşır; aranan şey adından bulunur.

## İhlal örneği
`frontend/src/features/kimlik/yeni-form.tsx` (feature kökünde dosya); tek konunun kullandığı dosyayı `_shared` altına koymak.

## Uygun örnek
`frontend/src/features/kimlik/` altında yalnız klasörler vardır: `kullanici`, `grup`, `rol`, `uyelik`, `yetenek`, `oturum`, `parola`, `izin`, `_shared` (2026-11-28, EP-016 GV-183).

## Bu depodaki denetim
Gözden geçirmedir; ölçüsü dizin listesidir: feature kökünde dosya olmamalıdır.
