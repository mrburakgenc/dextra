---
kimlik: KU-026
tur: kural
durum: ezildi
surum: 1
yerine: KU-027
baslik: Oturum çerezini silen yol başka siteden gelen isteği geri çevirir ve sunucu hatasını gizlemez
dayanak: [KR-021@1]
kapsam: [frontend/src/app/oturum-bitti/**, frontend/src/features/kimlik/oturum/**, frontend/src/shared/oturum/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2027-03-01
---
Oturum çerezlerini silen bir yol, `Sec-Fetch-Site` başlığı `cross-site` ya da `same-site` olan isteği çerezlere dokunmadan geri çevirir; çıkış arka yüzde oturumu kapatamadığında bunu kişiye gizlemez.

## Neden
Başka bir site kişiye çıkış yaptırabiliyordu ve çıkış düğmesi arka yüzün hatasını sessizce yutuyordu; çerezi silinmiş ama sunucuda açık kalmış oturum oluşuyordu (KR-021, Bağlam; 2026-12-01 denetimi Bulgu 6).

## İhlal örneği
`/oturum-bitti` işleyicisinin isteğin kaynağına bakmadan çerezleri silmesi; `cikisYap`'ın `backendIstegi` sonucuna bakmadan kişiyi iletisiz `/giris`'e göndermesi.

## Uygun örnek
Başka siteden gelen `GET /oturum-bitti` ana sayfaya yönlendirilir, çerezler kalır; arka yüzün 401'i üzerine yapılan yönlendirmede (`same-origin`) ve başlık göndermeyen tarayıcıda çerezler silinir. Çıkışta arka yüz 5xx dönerse çerezler silinir ve giriş ekranı "sunucudaki oturum kapatılamadı" iletisini gösterir; 401'de ileti gösterilmez.
