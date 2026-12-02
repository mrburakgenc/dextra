---
kimlik: KU-025
tur: kural
durum: kabul
surum: 1
baslik: Korunan hesaba yönetim işini yalnız SuperAdmin yapar
dayanak: [KR-020@1]
kapsam: [backend/src/features/kimlik/kullanici/**, backend/src/features/kimlik/parola/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2027-03-01
---
Bir kişinin hesabına parola bağlantısı üreten, giriş bilgisini değiştiren, onu pasife alan ya da unutan komut, hedef kişi SuperAdmin ise ya da hesap yönetimi izni taşıyan bir yeteneğe canlı bir üyelikle bağlıysa işi yalnız canlı (Kök, SuperAdmin) üyesine yaptırır.

## Neden
Parola bağlantısı izni verilen bir operatör, korunmayan başka bir yöneticinin hesabına girip yetkisini büyütebiliyordu; tetik teli testi yalnız tohumu gördüğü için çalışan sistemde verilen izni yakalayamıyordu (KR-020, Bağlam; 2026-12-01 denetimi Bulgu 9).

## İhlal örneği
`parolaBaglantisiUretmeKarari`'nın yalnız hedefin SuperAdmin olup olmadığına bakması; hesap yönetimi izinleri kümesinin kodda bir sabit listesiyle tutulması (KR-020 AK-4: izin satırında işaret olarak tutulur).

## Uygun örnek
`Kullanici:parola_baglantisi_uret` izni olan `operator1`, aynı izni taşıyan `operator2` için bağlantı istediğinde 403 alır; izni olmayan sıradan bir kişi için 201 alır; SuperAdmin ikisi için de 201 alır.
