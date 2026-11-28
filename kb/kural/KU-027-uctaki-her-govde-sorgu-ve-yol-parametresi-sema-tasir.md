---
kimlik: KU-027
tur: kural
durum: taslak
surum: 1
baslik: Uçtaki her gövde, sorgu ve yol parametresi şema taşır
dayanak: [KR-014@1]
kapsam: [backend/src/**/*.controller.ts, backend/src/**/application/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: mekanik
denetim_ref: [DN-002]
bakis: 2026-12-29
---
Arka yüzde bir ucun `@Body`, `@Query` ve `@Param` ile aldığı her parametre Zod şeması taşır (`@Body({ schema: ... })`). Şema application katmanındaki komut ya da sorgu dosyasında durur ve komutun tipi şemadan türer; ayrı komut sınıfı yazılmaz. Sunucu, ekranın doğrulamasına güvenmez: her isteği kendi şemasıyla doğrular.

## Neden
KR-014 Seçim 1 ve 11, Yükümlülük 2: doğrulayan boru şema verilmeyen parametreyi doğrulamadan geçirir (çatının davranışı); şemasız parametre sessiz bir doğrulama boşluğudur.

## İhlal örneği
`@Body() govde: KullaniciAcGovdesi` ya da `@Param('id') id: string` (şemasız); komut için elle yazılmış ayrı bir sınıf.

## Uygun örnek
`@Body({ schema: parolaGirisSemasi }) govde: ParolaGirisGovdesi` (`backend/src/features/kimlik/oturum/presentation/oturum.controller.ts`); şema ve tip `…/application/commands/<komut>/<komut>.command.ts` içinde.

## Bu depodaki denetim
Mekaniktir: yapı denetiminin `u` maddesi (`backend/src/shared/yapi/infrastructure/yapi-denetimi.ts`; EP-018 GV-186) controller dosyalarındaki her `@Body`, `@Query` ve `@Param` parametresinde şema arar ve DN-002 olarak push kapısında ve sunucu tarafı kapıda koşar (2026-11-28 ölçümü: 45 parametre, ihlal 0). Başlık ve özel parametre dekoratörleri denetimin kapsamı dışındadır; şemanın application katmanında durduğuna gözden geçirmede bakılır.
