---
kimlik: KU-024
tur: kural
durum: taslak
surum: 1
baslik: Ön yüzde hata ve sonuç ortak hata bileşenleriyle gösterilir
dayanak: [KR-014@1]
kapsam: [frontend/src/app/**, frontend/src/features/**, frontend/src/shared/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2026-12-29
---
Ön yüzde hata iletisi sayfanın içinde, ortak koddaki iki bileşenle gösterilir: genel hata için `GenelHata`, alan hatası için `AlanHatasi` (`frontend/src/shared/ui/hata-iletisi.tsx`). Ekran ve form `role="alert"` taşıyan öğeyi kendisi yazmaz; bildirim kitaplığı kullanıcıya sorulmadan kurulmaz.

## Neden
Kullanıcının seçimi (KR-014 Seçim 5, "Sayfa içi tek kalıp"): üç ayrı kalıp tek bileşen setine indi; görünüm ve ekran okuyucu duyurusu tek yerde durur. Bildirim, sayfa içi kalıbın yetmediği ilk ekranda ve sorularak gelir (Seçim 14).

## İhlal örneği
Bir formda `<p role="alert" className="text-red-700">{hata}</p>` yazmak; alan hatasını girdiye `aria-describedby` ile bağlamadan çizmek.

## Uygun örnek
`<GenelHata ileti={durum.genelHata} />` ve `Alan` bileşeninin içindeki `<AlanHatasi kimlik={hataKimligi} ileti={hata} />`. Ölçüm (2026-11-28, EP-016 GV-181): test dışı kaynakta `role="alert"` yalnız `hata-iletisi.tsx` içinde geçer.

## Bu depodaki denetim
Gözden geçirmedir; ölçüsü aramadır: `role="alert"` test dışı kaynakta yalnız ortak bileşenin dosyasında geçmelidir.
