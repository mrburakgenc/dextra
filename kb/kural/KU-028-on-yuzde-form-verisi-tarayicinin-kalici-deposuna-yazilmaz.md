---
kimlik: KU-028
tur: kural
durum: taslak
surum: 1
baslik: Ön yüzde form verisi tarayıcının kalıcı deposuna yazılmaz
dayanak: [KR-014@1]
kapsam: [frontend/src/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2026-12-29
---
Ön yüzde form verisi ve arka yüzden gelen kayıt tarayıcının kalıcı deposuna (`localStorage`, `sessionStorage`, `indexedDB`) yazılmaz; form taslağı saklanmaz. Oturum bilgisi yalnız aracı katmanın çerezlerinde durur.

## Neden
Kullanıcının seçimi (KR-014 Seçim 2, "Saklanmaz"): ortak bilgisayarda kişisel veri sonraki kişiye görünmesin; hangi alanın kişisel olduğunu işaretleyen bir düzenek de gerekmesin. İhtiyaç duyan proje ekler ve o zaman kullanıcıya sorulur.

## İhlal örneği
Yarıda kalan formu `localStorage.setItem('taslak', JSON.stringify(form))` ile saklamak.

## Uygun örnek
Form durumu `useActionState` ile bileşende durur; hata dönen formda girilen değer sunucunun cevabıyla geri gelir (`frontend/src/shared/ui/alan.tsx` içindeki `varsayilan`).

## Bu depodaki denetim
Gözden geçirmedir; ölçüsü aramadır (KR-014 Ölçüt 3; 2026-11-28: test dışı kaynakta kalıcı depo çağrısı 0). Lint yasağı yoktur.
