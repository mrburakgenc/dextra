---
kimlik: KU-023
tur: kural
durum: taslak
surum: 1
baslik: Ön yüzde değiştiren iş Server Action'dır; değiştiren rota işleyicisi yazılmaz
dayanak: [KR-014@1]
kapsam: [frontend/src/app/**, frontend/src/features/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2026-12-29
---
Ön yüzde veri değiştiren her iş Server Action olarak yazılır; rota işleyicisi (`route.ts`) GET ve HEAD dışında yöntem dışa aktarmaz. Köken denetimini çatı Server Action'da kendisi yapar; değiştiren rota işleyicisi bu denetimin dışında kalır.

## Neden
Köken denetiminin sahibi aracı katmandır (KR-014 Seçim 16; kullanıcının TS-010'daki seçimi "Aracı katmanda"): arka yüze tarayıcı ulaşmaz, başka bir sitenin kişi adına istek yaptırmasını engelleyen tek yer çatının Server Action'daki köken denetimidir.

## İhlal örneği
`frontend/src/app/api/kullanici/route.ts` içinde `export async function POST(...)` yazıp arka yüze yazan isteği oradan göndermek.

## Uygun örnek
Değiştiren iş feature'ın eylem dosyasındadır (`'use server'`; örnek: `frontend/src/features/kimlik/kullanici/kullanici-eylemleri.ts`). Depodaki tek rota işleyicisi `frontend/src/app/oturum-bitti/route.ts` yalnız GET verir: çerezleri siler ve girişe yönlendirir (KR-014 AK-2).

## Bu depodaki denetim
Bugün gözden geçirmedir. TS-010'un ön yüz görevi (EP-019) rota işleyicisi dosyalarını gezen ve GET ile HEAD dışında yöntem dışa aktaranı kırmızıya çeviren bir test ekler; o test alınınca bu bölüm ve denetim düzeyi güncellenir.
