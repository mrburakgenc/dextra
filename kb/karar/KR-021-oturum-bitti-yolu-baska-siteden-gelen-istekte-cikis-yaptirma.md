---
kimlik: KR-021
tur: karar
durum: kabul
surum: 1
baslik: Oturum bitti yolu başka siteden gelen istekte çıkış yaptırmaz; çıkış sunucuda kapanamazsa kişiye söylenir
agirlik: cift-yonlu
tip: mimari
tarih: 2026-12-01
baglam: TS-004
---
Oturum çerezlerini GET ile silen `/oturum-bitti` yolu, isteğin başka bir siteden geldiğini tarayıcının `Sec-Fetch-Site` başlığından anlarsa çerezlere dokunmaz ve çıkış düğmesi sunucudaki oturumu kapatamazsa bunu kişiye söyler; kazanılan, başka bir sitenin kişiye çıkış yaptıramaması ve çerezi silinmiş ama sunucuda açık kalmış oturumun sessizce oluşmamasıdır, bedeli yolun tarayıcı başlığına dayanması ve eski tarayıcıda korumanın olmamasıdır.

## Bağlam
- Kaynak: 2026-12-01 güvenlik denetimi, Bulgu 6 (düşük; OWASP A01 CSRF ve A07 oturum sonlandırma). Kullanıcı (2026-12-01): "karar taslaklarını yaz".
- Bugünkü düzen (ölçüldü, 2026-12-01): `frontend/src/app/oturum-bitti/route.ts` bir GET işleyicisidir; üç oturum çerezini siler, `/giris`'e yönlendirir, arka yüze istek atmaz. Sunucu bileşenleri arka yüzden 401 alınca buraya yönlendirir (`frontend/src/shared/backend/hata.ts:101`, `oturum-eylemleri.ts:34`), çünkü sunucu bileşeni çerez silemez. Bu seçim KR-014 AK-2'dir (ajan kararı; KR-014 taslak): "başka bir sitenin kişiyi bu adrese götürmesi yalnız çıkış yaptırır".
- Denetim lab'da doğruladı: `/oturum-bitti` çağrıldıktan sonra eski erişim ve yenileme belirteçleri 200 aldı; oturum sunucuda açık kaldı (yenileme belirteci 7 gün geçerli). Gerçek çıkış (`POST /kimlik/oturum/cikis`) sonrası ikisi de 401.
- Çıkış düğmesi (`cikisYap`, `frontend/src/features/kimlik/oturum/eylemler.ts:68`) arka yüze POST atar, ama cevabın sonucuna bakmaz: arka yüze ulaşılamasa ya da hata dönse de çerezleri siler ve `/giris`'e yönlendirir. Kişi oturumun sunucuda açık kaldığını bilmez.
- Asıl risk dardır: başka siteden tetiklenen çıkışta çerezler tarayıcıdan silindiği için açık kalan oturumun belirteci yalnız önceden çalınmışsa kullanılabilir. Rahatsızlık (istenmeden çıkış) ise her ziyaretçiye açıktır.

## Ölçütler
1. Başka bir siteden `/oturum-bitti` adresine götürülen kişinin oturumu. Hedef: sürer. Ölçüm: rota işleyicisi testi (`Sec-Fetch-Site: cross-site`).
2. Arka yüzün 401'i üzerine yapılan yönlendirmede çerezlerin silinmesi. Hedef: bugünkü gibi silinir. Ölçüm: var olan testler değişmeden geçer.
3. Çıkış düğmesi arka yüzde oturumu kapatamadığında kişinin bundan haberi olması. Hedef: giriş ekranında açık bir ileti. Ölçüm: eylem testi.

## Seçenekler
### A — Bugünkü gibi (KR-014 AK-2)
Kazanç: değişiklik yok. Bedel: başka site çıkış yaptırabilir; çıkış hatası sessizdir. Ölçüt 1 ve 3'ü karşılamaz.
### B — `/oturum-bitti` arka yüze de çıkış isteği atar
Kazanç: çerez silinen her durumda sunucu oturumu da kapanmaya çalışılır. Bedel: 401'den sonra gelindiğinde istek zaten reddedilir (oturum kapalı); başka siteden tetiklenen çıkış bu kez sunucuda da tam olur, yani rahatsızlık artar; GET ile sunucu durumu değişir. Ölçüt 1'i karşılamaz.
### C — Başka siteden gelen istekte çerez silinmez; çıkış hatası söylenir
Teknik: Fetch Metadata ile istek kaynağı denetimi (`Sec-Fetch-Site`). Başlık `cross-site` ya da `same-site` ise işleyici çerezlere dokunmadan ana sayfaya yönlendirir; `same-origin`, `none` (adres çubuğu) ya da başlık yoksa bugünkü gibi siler. Çıkış eylemi arka yüzün cevabına bakar; oturum kapanmadıysa çerezleri yine siler ama giriş ekranında "sunucudaki oturum kapatılamadı" iletisini gösterir. Kazanç: üç ölçütü karşılar; tek dosyalık iki değişiklik. Bedel: başlığı göndermeyen eski tarayıcıda koruma yoktur (bugünkü davranış sürer).
### D — Çıkışı tümüyle POST'a taşımak
401'de sunucu bileşeni bir ara sayfa gösterir, sayfa kendiliğinden bir form gönderir ve çerezleri Server Action siler. Kazanç: GET ile durum değişmez. Bedel: kendiliğinden gönderilen form için betik (içerik güvenliği politikasının tek kullanımlık değeriyle) ya da kişinin düğmeye basması gerekir; C ile aynı sonuca daha çok parçayla varır.

## Seçim
C. A rahatsızlığı ve sessiz hatayı bırakır. B sorunu büyütür. D aynı sonucu daha pahalıya verir. Vazgeçilen: tarayıcı başlığına dayanmayan bir koruma (D) ve eski tarayıcılarda koruma.

## Sonuçlar
- Olumlu: başka bir site kişiye çıkış yaptıramaz; çıkışın sunucuda başarısız olduğu kişiye söylenir ve kişi oturumu "Oturumlar" sayfasından başka bir cihazdan kapatabilir.
- Olumsuz: `Sec-Fetch-Site` göndermeyen tarayıcıda bugünkü davranış sürer. Çıkış hatasında çerezler yine silinir (ortak bilgisayarda kişinin oturumu tarayıcıda kalmasın diye); sunucudaki oturum ancak süresiyle ya da elle kapanır.
- Yükümlülük: oturum çerezlerini silen bir yol, başka siteden gelen isteği çerez silmeden geri çevirir ve sunucudaki oturumun kapatılamadığını kişiye gizlemez (KU-026).
- Ortak parça: gerekmez.

## Doğrulama
Rota işleyicisi testi: `Sec-Fetch-Site` değerleri `cross-site`, `same-site`, `same-origin`, `none` ve başlıksız istek. Eylem testi: arka yüz 5xx ve ulaşılamaz cevabında giriş ekranına ileti parametresiyle yönlendirme; 401'de (oturum zaten kapalı) iletisiz. Ölçüm henüz yapılmadı.

## Varsayımlar
- Ölçüldü (2026-12-01, lab, denetim raporu): `/oturum-bitti` sonrası oturum sunucuda açık kalıyor.
- Varsayım (2026-12-01, ölçülmedi): güncel Chrome, Edge, Firefox ve Safari sürümleri `Sec-Fetch-Site` başlığını gönderir.
- Varsayım (2026-12-01, ölçülmedi): sunucu bileşeninin `redirect` ile yaptığı yönlendirmede tarayıcı başlığı `same-origin` gönderir.
- Varsayım (2026-12-01, ölçülmedi): arka yüzün 401'i, oturumun sunucuda zaten kapalı olduğunu gösterir (ara katman erişim çerezinin süresi dolmadan yeniler).

## Geri dönüş
İki küçük değişiklik geri alınır, davranış A'ya döner; taşınacak veri yoktur. Yeniden bakma tetiği: başlık denetiminin meşru bir yönlendirmeyi reddettiği bir olay ya da ikinci varsayımın ölçümde tutmaması.

## İstisna yolu
Başlığı göndermeyen tarayıcıda yol bugünkü gibi çalışır; bunun için ayrı bir koruma yazılmaz (bedeli istenmeden çıkıştır, veri sızmaz). Kişi adres çubuğuna yolu kendisi yazarsa (`none`) çıkış yapılır.

### Ajan kararları
- AK-1 Ağırlık çift yönlüdür: iki küçük değişiklik geri alınınca eski davranış döner.
- AK-2 Seçim C olarak önerildi; KR-014 AK-2'deki "başka bir sitenin kişiye çıkış yaptırması kabul edilir" bedelini ezer, aynı ajan kararının "çerezi GET yolu siler" kısmını korur.
- AK-3 Başlık yoksa çerezler silinir (açık düşer): yolun asıl işi, oturumu kapanmış kişinin çerezlerini temizlemektir; başlıksız tarayıcıda bu iş bozulmamalıdır. Karşılığı, o tarayıcıda başka sitenin çıkış yaptırabilmesidir.
- AK-4 Çıkış hatasında çerezler silinir, kişi oturumda tutulmaz: ortak bilgisayarda "çıkış yapamadım ama oturumum açık" durumu, sunucuda süresiyle kapanacak bir oturumdan daha kötüdür.
- AK-5 `same-site` de geri çevrilir: aynı alan adının başka bir alt alanı ayrı bir uygulama olabilir.
