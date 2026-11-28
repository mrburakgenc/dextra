---
kimlik: KU-010
tur: kural
durum: kabul
surum: 2
baslik: Guard zincirinin sırası sabittir
dayanak: [KR-007@1]
kapsam: [backend/src/app.module.ts, backend/src/shared/guvenlik/**, backend/src/shared/yetki/**, backend/src/features/**/presentation/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: mekanik
denetim_ref: [DN-002]
bakis: 2026-12-21
kaynak: kb/_gelen/IRON_RULES_BACKEND.md
alinti: Bu sira **ASLA** degistirilemez. Yeni guard eklenecekse PoliciesGuard'dan ONCE olmali.
---
Global guard zincirinin sırası sabittir: önce kimlik (KimlikGuard), sonra yetki (YetkiGuard). Sıra değiştirilmez; yeni guard yalnız yetki guard'ından önce eklenir ve kök modülde global bağlanır; denetleyicide guard sırası yeniden kurulmaz.

## Neden
Kanondaki gerekçe (`IRON_RULES_BACKEND.md` satır 152–157): kimlik "kim" sorusunu, yetki en sonda "ne yapabilir" sorusunu cevaplar; yetki guard'ı kimliği doğrulanmış oturuma ihtiyaç duyar.

## İhlal örneği
Kanondan (satır 161): `@UseGuards(...)` ile sırayı denetleyicide yeniden kurmak. Bu depoda karşılığı: bir denetleyicide ya da feature modülünde guard bağlamak, ya da `backend/src/app.module.ts` içinde yetki guard'ını kimlik guard'ından önce yazmak.

## Uygun örnek
`backend/src/app.module.ts`: iki guard kök modülde global bağlıdır ve sırası kimlik, sonra yetkidir (2026-11-25'te ölçüldü). Guard'lar ortak kodda durur: `shared/guvenlik` (kimlik) ve `shared/yetki` (yetki).

## Bu depodaki denetim
Sürüm 2 (2026-11-28): yapı denetimi (DN-002; `backend/src/shared/yapi/infrastructure/yapi-denetimi.ts`, madde q; GV-172) push kapısında ve sunucu tarafı kapıda koşar ve `app.module.ts` içindeki APP_GUARD bağlamalarını sırasıyla okur. KimlikGuard ya da YetkiGuard yoksa, KimlikGuard YetkiGuard'dan sonraysa ya da YetkiGuard son değilse kırmızıdır; `features` altında `@UseGuards(` ya da APP_GUARD bağlaması da kırmızıdır. Kimlikten önce ya da kimlik ile yetki arasına guard girmesi ihlal değildir. Denetim kaynak metnini okur; guard'ların çalışma anındaki sırasını ölçmez.

## Alım notu
- Kaynak: Kural 2 / GUARD-01 (`IRON_RULES_BACKEND.md` satır 142–166); aynı sırayı Mimari Değişmez 5 (`ARCHITECTURE.md`) de söyler.
- Kanondaki zincir dört guard'dır: hız sınırı, origin, kimlik, yetki. Bu depoda ilk ikisi yoktur (aşağıdaki açık uç).
- Modüle özel guard yazılmaz; o yükümlülük KU-009'dadır.

## Açık uçlar
- AU-1: Hız sınırı (deneme sınırı) ve origin guard'ı bu depoda yok. Eklenecek mi, ne zaman; eklendiğinde kanondaki sırayla (kimlikten önce) mı girer?

## Kapanan uçlar
- AU-2 (2026-11-28): Sıranın makineyle denetimi yok (açılışta ya da testte sınanmıyor); istenirse açılış denetimine eklenir. — karar: Sıra yapı denetiminin q maddesiyle (DN-002) push kapısında ve sunucu tarafı kapıda sınanır; kural sürüm 2'de mekaniktir (kullanıcı, 2026-11-28)
