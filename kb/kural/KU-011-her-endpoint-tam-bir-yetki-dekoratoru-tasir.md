---
kimlik: KU-011
tur: kural
durum: kabul
surum: 2
baslik: Her endpoint tam bir yetki dekoratörü taşır
dayanak: [KR-007@1]
kapsam: [backend/src/features/**/presentation/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: mekanik
denetim_ref: [DN-002]
bakis: 2026-12-21
kaynak: kb/_gelen/IRON_RULES_BACKEND.md
alinti: Controller endpoint'inde 3 yetki decorator'undan **TAM 1 tanesi** olmali (CTRL-01).
---
Her uç üç yetki işaretinden tam birini taşır: `@Izin(kaynak, eylem)`, `@YalnizKendisi()` ya da `@HerkeseAcik()`. `@HerkeseAcik()` yalnız oturum istemeyen uçta kullanılır; oturum gerektiren uçta yetki denetimi atlanmaz.

## Neden
- İki işaret yan yana durursa hangisinin geçerli olduğu belirsizleşir; işaretsiz uç ise korumasız kalır (kanon, `IRON_RULES_BACKEND.md` satır 408 ve 228–232).
- Bu depodaki üç işaret kullanıcı seçimidir (KR-008 Seçim 46): herkese açık (oturum istenmez), yalnız kendisi (oturum gerekir, yetenek aranmaz), izin (oturum ve yetenek gerekir).

## İhlal örneği
Bir denetleyici metodunun işaretsiz olması ya da iki işaret taşıması (örnek: `@Izin('Rol', 'oku')` ile `@YalnizKendisi()` birlikte).

## Uygun örnek
`backend/src/features/kimlik/rol/presentation/rol.controller.ts`: altı ucun her biri tek bir `@Izin(...)` taşır. İşaretler `backend/src/shared/guvenlik/application/isaretler.ts` içindedir. Ölçüm (2026-11-27): denetleyicilerde 32 `@Izin`, 3 `@YalnizKendisi`, 4 `@HerkeseAcik` (giriş, oturum yenileme, parola belirleme, sağlık ucu); 2026-11-25 ölçümü 31 `@Izin` idi, teşhis ucu sonradan eklendi.

## Bu depodaki denetim
Açılış denetimi (`backend/src/shared/guvenlik/infrastructure/isaret-denetimi.ts`) uygulama açılırken her ucu sınar; işareti olmayan ya da birden çok işaret taşıyan uç varsa uygulama açılmaz. O denetim yalnız uygulama açılınca çalışır.

Sürüm 2 (2026-11-28): yapı denetimi (DN-002; `backend/src/shared/yapi/infrastructure/yapi-denetimi.ts`, madde r; GV-172) aynı şeyi uygulama açılmadan, denetleyicilerin kaynak metninden sınar ve push kapısında ve sunucu tarafı kapıda koşar: `features` altında HTTP yöntemi işareti taşıyan her yöntem üç işaretten tam birini taşımalıdır (2026-11-28 ölçümü: 38 uç, ihlal 0). Kuralın ikinci cümlesi (`@HerkeseAcik()` yalnız oturum istemeyen uçta) makineyle sınanmaz; ona gözden geçirmede bakılır. İşaretsiz uç çalışma anında da reddedilir (yetki guard'ı; EP-015 GV-175).

## Alım notu
- Kaynak: Kural 3.3 / CASL-03 ve Kural 3.8 / CTRL-01 (`IRON_RULES_BACKEND.md` satır 223–247, 347–415). Kanondaki adlar `@RequireAction`, `@CheckPolicies`, `@SkipPolicies` ve `@Public`'tir; bu depodaki karşılıkları yukarıdaki üç işarettir. Kanondaki özel politika işareti (`@CheckPolicies`) bu depoda yoktur.
- Kanon, herkese açık uçta gerekçe yorumu ister; bu depoda dört açık ucun yorumu ayrıca ölçülmedi.

## Açık uçlar
- AU-1: Kaynak ve eylem adları işaretlere düz metin olarak yazılıyor (`@Izin('Rol', 'oku')`); kanon bunların sabitlerden verilmesini ister (satır 351–374). Sabit listesi ve lint istenecek mi?

## Kapanan uçlar
- AU-2 (2026-11-28): Açılış denetiminin bir denetim düğümüne bağlanıp kuralın mekanik düzeye çekilmesi. — karar: Bağlandı: yapı denetiminin r maddesi (DN-002) uçların işaretini kaynak metninden sınar; kural sürüm 2'de mekaniktir (kullanıcı, 2026-11-28)
