---
kimlik: KU-029
tur: kural
durum: taslak
surum: 1
baslik: Ön yüze kitaplık kullanıcıya sorulmadan kurulmaz
dayanak: [KR-014@1]
kapsam: [frontend/package.json, frontend/src/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2026-12-29
---
Ön yüze yeni çalışma anı kitaplığı kullanıcıya sorulmadan kurulmaz. Sabit liste şudur ve her biri onu gerektiren ilk ekranla gelir: sunucu verisi için TanStack Query, adres durumu için nuqs, istemci durumu için zustand, form için react-hook-form, bildirim için sonner. Bileşen kitaplığı kullanıcıyla birlikte seçilene kadar kurulmaz; ekranlar var olan ortak bileşenlerle yazılır.

## Neden
Kullanıcının seçimleri (KR-014 Seçim 4, 14 ve 15): ölçülmüş ihtiyaç olmadan kitaplık kurulmaz; liste önceden sabittir ki ihtiyaç çıktığında yeniden tartışılmasın; bileşen seti ve görsel yön kullanıcıyla birlikte ayrıca seçilecektir.

## İhlal örneği
Bir ekranı yazarken `frontend/package.json` dosyasına sormadan bir bileşen kitaplığı, form kitaplığı ya da durum kitaplığı eklemek; listedeki işi başka bir kitaplıkla çözmek.

## Uygun örnek
Bugünkü kalıp: veri sunucu bileşeninde okunur, değiştiren iş Server Action'dır, adres durumu `searchParams` ve Zod ile okunur, doğrulama sunucudadır. Bir ekran bunlarla yapılamayan bir etkileşim isterse (anlık doğrulama, istemcide önbellek) ihtiyaç ekranıyla birlikte kullanıcıya sorulur.

## Bu depodaki denetim
Gözden geçirmedir; ölçüsü `frontend/package.json` dosyasının bağımlılık listesidir.
