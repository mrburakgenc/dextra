---
kimlik: KU-024
tur: kural
durum: kabul
surum: 1
baslik: Kimlik kodu kişiyi koddaki sabit bir kullanıcı adıyla aramaz
dayanak: [KR-019@1]
kapsam: [backend/src/features/kimlik/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2027-03-01
---
Kimlik kodu bir kişiyi koddaki sabit bir kullanıcı adıyla aramaz ve yazmaz; kişi kimliğinden ya da üyeliğinden bulunur, ilk yöneticinin adı kurulum ortamından gelir.

## Neden
Depo herkese açık olduğu için koddaki ad her kurulumda bilinir; ayrıca ad değişince sabit adla arayan kurulum komutu kilitlenme yolunu bozar (KR-019, Bağlam).

## İhlal örneği
Kurulum komutunun bağlantıyı `SUPERADMIN_KULLANICI_ADI = 'superadmin'` sabitiyle bulduğu kişiye üretmesi; tohum göçünün `kullaniciAdi: 'superadmin'` yazması.

## Uygun örnek
Göç ilk yöneticinin adını kurulum ortamındaki değişkenden okur ve değişken yoksa açık bir iletiyle durur; kurulum komutu canlı (Kök, SuperAdmin) üyeliği olan tek kişiyi bulur, birden çok aday varsa durup kullanıcı adını argüman olarak ister. Rol kodu `superadmin` bu kuralın konusu değildir.
