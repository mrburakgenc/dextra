---
kimlik: KR-022
tur: karar
durum: kabul
surum: 1
baslik: Oturum bitti yolu başka siteden gelen istekte önce oturumun sunucuda açık olup olmadığına bakar
agirlik: cift-yonlu
tip: mimari
tarih: 2026-12-02
baglam: TS-004
---
`/oturum-bitti` yolu başka siteden gelen istekte çerezleri hemen geri çevirmek yerine erişim çereziyle arka yüze bir kez sorar: oturum sunucuda zaten kapalıysa çerezleri siler, açıksa dokunmaz; kazanılan, KR-021'in kapattığı "başka site çıkış yaptırır" yolu açılmadan, oturumu kapanmış kişinin başka siteden gelen bağlantıda yönlendirme döngüsüne düşmemesidir, bedeli başka siteden gelen her istekte bir arka yüz isteğidir.

## Bağlam
- Kaynak: GV-203 incelemesi (2026-12-02, EP-023), KR-021 Seçim C'nin uygulamasında bulunan engel. Kullanıcı (2026-12-02): "Önce sunucuya sor" seçeneğini seçti.
- KR-021 Seçim C: `Sec-Fetch-Site` `cross-site` ya da `same-site` ise yol çerezlere dokunmadan ana sayfaya yönlendirir. KR-021'in varsayımı: "sunucu bileşeninin `redirect` ile yaptığı yönlendirmede tarayıcı başlığı `same-origin` gönderir".
- Varsayım tutmuyor (koddan ve Fetch Metadata tanımından çıkarıldı, 2026-12-02; tarayıcıda ölçülmedi): tarayıcı başlığı yönlendirme zincirindeki her adresi zinciri başlatan kökene göre hesaplar, zincir başka sitede başladıysa her adım `cross-site` taşır. Next, `src/app` altında yükleniyor sınırı olmadığı için sunucu bileşeninin `redirect`'ini gövdesiz 307 olarak döner; tarayıcı onu aynı zincirde izler.
- Sonuç döngüdür: oturumu sunucuda kapanmış (başka cihazdan kapatma, `oturum_siniri`, parola değişimi, pasife alma) ama erişim çerezi duran kişi başka sitedeki bir bağlantıyla panele gelir → panel 401 alır → `/oturum-bitti` (`cross-site`) → çerezler kalır, `/` → 401 → ... → `ERR_TOO_MANY_REDIRECTS`. KR-021 öncesinde aynı zincir çerezleri silip `/giris`'e varıyordu. KR-021 Ölçüt 2 ve AK-3 bozulur; KR-021'in kendi yeniden bakma tetiği ("ikinci varsayımın ölçümde tutmaması") budur.
- `/oturum-bitti` ara katmanın dışındadır (`frontend/src/proxy.ts` matcher): erişim çerezi yoksa yenileme bu yolda yapılmaz; ara katman erişim çerezi olan isteği yenilemeden geçirir, erişim çerezi olmayıp yenileme çifti olan isteği yeniler ve yenileme `kimlik_gerekli` ile reddedilirse çerezleri silip `/giris`'e gönderir (ölçüldü, 2026-12-02, `proxy.ts:78-138`).

## Seçenekler
### A — KR-021 Seçim C olduğu gibi
Kazanç: değişiklik yok. Bedel: oturumu kapanmış kişi başka siteden gelen bağlantıda döngüye düşer; KR-021 Ölçüt 2 bozulur.
### B — Önce sunucuya sor
Teknik: istek kaynağı denetimi (Fetch Metadata) ile sunucu tarafında oturum doğrulamasının birleşimi. Başka siteden gelen istekte erişim çerezi varsa yol, yan etkisi olmayan ve kimlik isteyen bir okuma ucuna tek istek atar. Cevap `kimlik_gerekli` ise oturum zaten kapalıdır: çerezler silinir, `/giris`'e gidilir; kapalı bir oturumun çerezlerini silmenin kişiye zararı yoktur. Cevap başarılıysa çerezlere dokunulmaz, `/`'e gidilir. Ulaşılamazsa ya da başka hata dönerse çerezlere dokunulmaz, `/`'e gidilir (panel orada arızayı gösterir, 401 olmadığı için döngü yoktur). Erişim çerezi yoksa çerezlere dokunulmaz, `/`'e gidilir; ara katman orada yenilemeyi dener ve oturum kapalıysa çerezleri kendisi siler. Kazanç: döngü kapanır, ek tıklama yok, başka site açık oturumu yine kapattıramaz. Bedel: başka siteden gelen istekte bir arka yüz isteği; yol arka yüze bağımlı olur.
### C — Ara sayfa
Başka siteden gelen istekte yol "devam" bağlantısı taşıyan küçük bir sayfa gösterir; aynı kökenden tıklama çerezleri siler. Kazanç: arka yüze gitmez. Bedel: oturumu gerçekten kapanmış kişi de bir kez tıklar.
### D — Korumayı geri almak (KR-021 öncesi)
Kazanç: döngü yok, en basit. Bedel: başka site yine çıkış yaptırır (KR-021'in kapattığı Bulgu 6 açılır).

## Seçim
B. A döngüyü bırakır. C, başka siteden gelen her meşru oturum sonu için kişiye bir tıklama yükler. D, KR-021'in kazancını geri verir. Vazgeçilen: yolun arka yüzden bağımsız olması (yalnız başka siteden gelen istekte).

## Sonuçlar
- Olumlu: başka site açık bir oturumu kapattıramaz; oturumu kapanmış kişi başka siteden gelen bağlantıda `/giris`'e varır.
- Olumsuz: başka siteden gelen istekte bir arka yüz isteği; arka yüz ulaşılamazken başka siteden gelen ve oturumu kapanmış kişinin çerezleri silinmez (panel arıza gösterir; arka yüz dönünce sonraki istek aynı yoldan temizlenir).
- Yükümlülük: oturum çerezlerini silen bir yol, başka siteden gelen istekte çerezleri yalnız oturumun sunucuda kapalı olduğu ölçülürse siler ve çıkışın sunucuda başarısız olduğunu kişiye gizlemez (KU-027; KU-026'nın yerine geçer).
- Ortak parça: gerekmez; arka yüz isteği var olan `backendIstegi` ile yapılır.

## Doğrulama
Rota işleyicisi testi: başka siteden gelen istekte arka yüz cevabı başarılı → çerezler kalır, `/`; `kimlik_gerekli` → çerezler silinir, `/giris`; ulaşılamadı ve 5xx → çerezler kalır, `/`; erişim çerezi yok → arka yüze gidilmez, çerezler kalır, `/`. `same-origin`, `none` ve başlıksız istekte KR-021'deki gibi arka yüze gidilmeden silinir. Yerel denemede (EP-023 son yaprağı) döngü senaryosu uçtan uca. Ölçüm henüz yapılmadı.

## Varsayımlar
- Varsayım (2026-12-02, tarayıcıda ölçülmedi; tanım ve koddan): başka sitede başlayan yönlendirme zincirinde her adım `cross-site` taşır.
- Varsayım (2026-12-02, ölçülmedi): arka yüzün `kimlik_gerekli` cevabı oturumun sunucuda kapalı olduğunu gösterir (KR-021'in üçüncü varsayımıyla aynı).

## Geri dönüş
Arka yüz sorusu kaldırılır, davranış KR-021 Seçim C'ye döner; taşınacak veri yoktur. Yeniden bakma tetiği: başka siteden gelen isteklerin arka yüzde ölçülür bir yük oluşturması ya da arka yüz sorusunun açık bir oturumu kapattırdığı bir olay.

## İstisna yolu
Başlığı göndermeyen tarayıcıda KR-021'deki gibi çerezler arka yüze sorulmadan silinir (KR-021 AK-3). KR-021'in çıkış düğmesi kısmı (çıkış hatası kişiye söylenir) bu karardan etkilenmez.

### Ajan kararları
- AK-1 Ağırlık çift yönlüdür: tek bir rota işleyicisinin dalıdır, geri alınınca KR-021 Seçim C döner.
- AK-2 Bu karar KR-021 Seçim C'nin yalnız "başka siteden gelen istek" dalını ezer; KR-021'in öbür seçimleri (başlıksız istek, çıkış hatasının söylenmesi) geçerli kalır. KU-026 bu yüzden KU-027 ile değiştirilir.
- AK-3 Erişim çerezi yokken arka yüze sorulmaz ve çerezlere dokunulmaz: soru erişim belirteci ister; ana sayfaya gitmek ara katmanın yenileme yolunu çalıştırır ve oturum kapalıysa çerezleri o siler (`proxy.ts:127-133`).
- AK-4 Ulaşılamama ve 5xx'te çerezlere dokunulmaz: belirsiz durumda açık bir oturumu kapattırmamak, KR-021'in korumasını gevşetmemektir; panel 401 olmayan arızada `/oturum-bitti`'ye yönlendirmediği için döngü oluşmaz.
- AK-5 Sorulacak uç kimlik isteyen, yan etkisiz bir okuma ucudur (örnek: panel düzeninin kullandığı yetki okuması); ucu işçi seçer ve gerekçesini yazar.
