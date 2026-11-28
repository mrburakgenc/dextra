---
kimlik: KU-030
tur: kural
durum: taslak
surum: 1
baslik: Doğrulama iki tarafta Zod ile ayrı dosyalarda yazılır; ortak çalışan paket yoktur
dayanak: [KR-014@1]
kapsam: [frontend/src/**, backend/src/**/application/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2026-12-29
---
Doğrulama ön yüzde ve arka yüzde Zod ile, her tarafın kendi dosyasında yazılır. Ön yüz ile arka yüz arasında ortak çalışan paket ya da ortak şema dosyası yoktur; iki taraf birbirinin kaynağını içe aktarmaz. Son sözü sunucu söyler: ekranın şeması kolaylıktır, güvence değildir.

## Neden
Kullanıcının seçimi (KR-014 Seçim 1): iki tarafın kuralı aynı dilde olur ve fark gözle karşılaştırılabilir; ortak paket yüzeyler arasında bağ kurardı. Bedeli: iki dosya ayrışabilir (form geçirir, sunucu reddeder); eşleşmeyi denetleyen araç yoktur.

## İhlal örneği
`frontend` içinden `backend/src/...` altındaki bir şemayı içe aktarmak; arka yüzde doğrulamayı sınıf dekoratörleriyle yazmak; ekranın doğrulamasına güvenip uçta şemayı gevşetmek.

## Uygun örnek
Arka yüz: `backend/src/features/kimlik/oturum/application/commands/…/….command.ts` içindeki Zod şeması. Ön yüz: `frontend/src/features/kimlik/_shared/semalar.ts` içindeki Zod şemaları. İki tarafın paylaştığı tek şey test verisidir (`backend/test/veri/yetki-eslik.json`).

## Bu depodaki denetim
Gözden geçirmedir. Arka yüzün yarısını KU-027 mekanik denetler (şemasız parametre); iki tarafın şemalarının eşleşmesini denetleyen araç yoktur.
