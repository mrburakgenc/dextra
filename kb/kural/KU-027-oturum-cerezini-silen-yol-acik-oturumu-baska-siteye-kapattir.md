---
kimlik: KU-027
tur: kural
durum: kabul
surum: 1
baslik: Oturum çerezini silen yol açık oturumu başka siteye kapattırmaz ve sunucu hatasını gizlemez
dayanak: [KR-021@1, KR-022@1]
kapsam: [frontend/src/app/oturum-bitti/**, frontend/src/features/kimlik/oturum/**, frontend/src/shared/oturum/**]
baglama: kapsam
bicim: kural
kesinlik: olagan
denetim_duzey: gozden-gecirme
bakis: 2027-03-01
---
Oturum çerezlerini silen bir yol, `Sec-Fetch-Site` başlığı `cross-site` ya da `same-site` olan istekte çerezleri yalnız arka yüz oturumun kapalı olduğunu (`kimlik_gerekli`) söylerse siler, öbür her durumda dokunmadan geri çevirir; çıkış arka yüzde oturumu kapatamadığında bunu kişiye gizlemez.

## Neden
Başka bir site kişiye çıkış yaptırabiliyordu ve çıkış düğmesi arka yüzün hatasını sessizce yutuyordu (KR-021). Başka siteden gelen isteği koşulsuz geri çevirmek ise oturumu kapanmış kişiyi yönlendirme döngüsüne sokuyordu (KR-022).

## İhlal örneği
`/oturum-bitti` işleyicisinin başka siteden gelen istekte arka yüze sormadan çerezleri silmesi ya da koşulsuz ana sayfaya göndermesi; `cikisYap`'ın arka yüzün hatasını iletisiz geçmesi.

## Uygun örnek
Başka siteden gelen `GET /oturum-bitti`: arka yüz `kimlik_gerekli` derse çerezler silinir ve `/giris`'e gidilir; başarı, ulaşılamama ya da 5xx'te ve erişim çerezi yokken çerezler kalır ve `/`'e gidilir. `same-origin`, `none` ve başlıksız istekte çerezler silinir. Çıkışta arka yüz 5xx dönerse çerezler silinir ve giriş ekranı "sunucudaki oturum kapatılamadı" iletisini gösterir; `kimlik_gerekli`'de ileti gösterilmez.
