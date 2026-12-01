---
kimlik: KU-023
tur: kural
durum: kabul
surum: 1
baslik: Hesap geneli deneme sayacı bilinen cihaz kanıtı taşıyan denemeyi saymaz
dayanak: [KR-018@1]
kapsam: [backend/src/shared/guvenlik/**, backend/src/features/kimlik/oturum/**, backend/src/features/kimlik/parola/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2027-03-01
---
Sır sınayan bir giriş ucu, hesap geneli deneme sayacına yalnız o hesap için geçerli bilinen cihaz kanıtı taşımayan denemeleri yazar; kanıtlı deneme kanıtın kendi sayacına yazılır. Kanıt parola değişiminde, pasife almada ve unutmada geçersiz olur ve parolanın yerine geçmez.

## Neden
Kullanıcı adını bilen biri hesap geneli eşiği doldurup sahibini yeni girişten süresiz alıkoyabiliyordu; kök yönetici dahil (KR-018, Bağlam; 2026-12-01 denetimi Bulgu 5, lab'da doğrulandı).

## İhlal örneği
Giriş ucuna eklenen yeni bir yöntemin (KR-009 Seçim 3) her denemeyi kanıta bakmadan hesap sayacına yazması; parola değiştikten sonra eski bilinen cihaz kanıtının geçerli kalması; kanıtı oturuma bağlı `dextra_cihaz` çereziyle karıştırıp çıkışta silmek.

## Uygun örnek
Hesap eşiği saldırganca doldurulmuşken sahibin daha önce girdiği tarayıcıdan doğru parolayla gelen istek, kanıtın kendi sayacı dolmadıkça kabul edilir; kanıtsız aynı istek 429 alır.
