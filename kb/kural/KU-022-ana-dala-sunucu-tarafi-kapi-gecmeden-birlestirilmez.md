---
kimlik: KU-022
tur: kural
durum: kabul
surum: 1
baslik: Ana dala sunucu tarafı kapı geçmeden birleştirilmez
dayanak: [KR-017@1]
olay: [push]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2026-12-27
---
Ana dala giren her değişiklik PR'dan geçer ve sunucu tarafı kapının dört işi (zincir, arac-testleri, arka-yuz, on-yuz) geçmeden birleştirilmez; kapı kırmızıysa ya da koşmadıysa iş akışı, test ya da denetim gevşetilmez, nedeni düzeltilir.

## Neden
Arka yüz, ön yüz ve araç testleri yalnız bu kapıda koşar; yerel kapı ajanın makinesindedir ve atlatılabilir (KR-017, Bağlam). Kapıda koşan ama birleştirmeyi durdurmayan denetim yalnız bilgi verir.

## İhlal örneği
`kapi` iş akışının `arka-yuz` işi kırmızıyken PR'ı birleştirmek; ana dala PR açmadan doğrudan itmek; kalan bir testi geçirmek için `.github/workflows/kapi.yml` içine `continue-on-error` yazmak ya da o testi atlamak.

## Uygun örnek
PR'da dört iş de geçmiş, özet yorumu (kabule geçen düğümler ve kapı dosyalarındaki değişiklik) okunmuş; birleştirme ondan sonra yapılır. Kapı koşamıyorsa KR-017'nin istisna yolu uygulanır: birleştirme kararını kullanıcı verir ve nedenini PR'a yazar.

## Bu depodaki denetim
2026-11-28'den beri kuralı GitHub zorlar: `main` için kural kümesi kuruldu (kullanıcının seçimi: "PR ve dört kontrol zorunlu"; kural kümesi 28301662, `gh api repos/mrburakgenc/dextra/rules/branches/main` ile okunur). Ana dala yalnız PR ile girilir; zincir, arac-testleri, arka-yuz ve on-yuz kontrolleri GitHub Actions'tan geçmeden birleştirilemez; doğrudan itme, zorla itme ve dalın silinmesi kapalıdır; kuralı atlayabilen hesap yoktur. Onay zorunluluğu konmadı: depoda tek hesap vardır ve kişi kendi PR'ını onaylayamaz. Kural kümesi depoda değil GitHub ayarındadır; bu yüzden kuralın denetim düzeyi gözden geçirmedir ve öyle kalır (kullanıcı, 2026-11-28; "Kapanan uçlar"): depoda denetim düğümü yazılmaz, ayar raporlarda `gh` ile okunur. Bedel: ayar gevşetilirse depo bunu kendiliğinden fark etmez. 2026-11-27'deki ilk ölçümde koruma yoktu.

## Kapanan uçlar
- AU-1 (2026-11-28): Ana dalın koruma kuralı kurulunca bu kuralın denetimi nasıl gösterilecek: GitHub ayarı bir denetim düğümüyle temsil edilecek mi, kural gözden geçirme düzeyinde mi kalacak? — karar: Gözden geçirme düzeyinde kalır: kuralı GitHub'daki kural kümesi zorlar, depoda denetim düğümü yazılmaz; ayar raporlarda gh ile okunur (kullanıcı, 2026-11-28)
