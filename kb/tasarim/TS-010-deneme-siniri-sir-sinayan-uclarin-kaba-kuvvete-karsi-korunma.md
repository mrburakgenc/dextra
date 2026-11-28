---
kimlik: TS-010
tur: tasarim
durum: taslak
surum: 1
baslik: Guard zincirinin tamamlanması: deneme ve hız sınırı, köken denetimi, güvenlik başlıkları
agirlik: cift-yonlu
tarih: 2026-11-26
---
Kanondaki guard zincirinin bu depoda eksik kalan halkaları ve yanındaki güvenlik katmanı birlikte tasarlanır: sır sınayan uçlarda deneme sınırı, her istekte genel hız sınırı, köken (origin) denetimi ve güvenlik başlıkları. Amaç, uçların yayına çıkmasını engelleyen eksiği kapatmak ve zinciri bir kerede tamamlamaktır. Bu kayıt taslaktır: on seçimi kullanıcı yaptı ("Kapanan uçlar"); dokuz ajan kararı kabulde teyit bekler.

## Sorun
Kullanıcı (2026-11-26, soru penceresi): sıradaki iş "2. faz: kod tabanı"; seçeneğin açıklaması "ilk konu tek engelleyici eksik olan hız sınırı" idi.

Ölçülenler (2026-11-26; aksi yazılmadıkça ana oturum koda ve bilgi tabanına kendisi baktı):
- Sır sınayan dört uç var: `POST kimlik/oturum/giris`, `POST kimlik/oturum/yenile`, `POST kimlik/parola/belirle` (üçü oturumsuz, herkese açık) ve `POST kimlik/parola/degistir` (oturumlu) (`oturum.controller.ts:74,96`; `parola.controller.ts:28,40`).
- Hiçbirinde deneme ya da hız sınırı yok. Kodun kendi yorumu "uç deneme sınırı kurulmadan yayına çıkmaz" der (`parola.controller.ts:18-19,39`).
- Bu, kabul edilmemiş ama kodun dayandığı iki kayıtta yayın şartıdır: KR-009 Seçim 9 ("bu uç ondan önce yayına çıkmaz") ve TS-002 ("bir sırrı sınayan uçların hiçbiri deneme sınırı tasarlanıp kurulmadan yayına çıkmaz … Deneme sınırı kümesi … kullanıcıyla kararlaştırılacak").
- Kanon hız sınırını dört guard'ın ilki olarak ister (`kb/_gelen/ARCHITECTURE.md:224`; GUARD-01), hassas uçlara özel sınır ister (RATE-01) ve sayaçları Redis'te tutar (SEC-04). Kanondaki sayılar projeye özeldir ve alınmaz (TS-001 "alınmayacaklar"). KU-010/AU-1 bu depoda hız sınırının ve köken guard'ının ne zaman ekleneceğini açık uç olarak taşır.
- Redis yerel kurulumda var (`docker-compose.yml`) ama çalışan kod onu kullanmıyor: `ioredis` yalnız geliştirme bağımlılığıdır; kuyruk PostgreSQL'dedir (TS-003).
- Arka yüz isteği yapanın adresini aracı katmanın imzaladığı başlıktan okur (`shared/guvenlik/application/istemci-adresi-imzasi.ts`); yani adrese göre saymak mümkündür.
- Başarısız giriş bugün tek tip hata döner ve süre eşitlenir (keşif oturumunun okuması; `parola-giris.handler.ts`): sınır eklenirken bu özellik bozulmamalıdır.

- Arka yüze tarayıcı doğrudan ulaşmaz: istekler aracı katmandan (Next.js) gelir ve aracı katman isteği yapanın adresini imzalar (KR-009). `giris` ve `yenile` bu imzayı denetleyicide, kimlikli uçlar kimlik guard'ında doğrular (`oturum.controller.ts:72-83`; `kimlik.guard.ts`). Yani kanonun dört halkalı zinciri bu depoda iki yere bölünür: tarayıcıya bakan taraf aracı katmandır, arka yüz yalnız aracı katmanı görür.
- Köken denetimi için TS-004 "değiştiren işler yalnız Server Action'dan geçer (çatının kaynak denetimi) ve çerezler SameSite=Lax'tır" der; bunu sınayan bir test ve sahibi olan bir kural yoktur (keşif oturumunun okuması).
- Güvenlik başlığı ekleyen kod yoktur: `frontend/next.config.ts` başlık tanımlamaz; arka yüzde `helmet` ve `enableCors` aramaları eşleşmedi.
- Her isteğe uygulanan bir hız sınırı yoktur.

- Amaç: dört ucun deneme sınırı altında çalışması (KR-009 ve TS-002'deki yayın şartı), her isteğin genel hız sınırından geçmesi, köken denetiminin sahibinin ve sınamasının belli olması, tarayıcıya giden cevapların güvenlik başlıklarını taşıması.
- Kapsam (kullanıcı, 2026-11-26; AU-1): "Hepsi tek tasarımda".
- Kapsam dışı: mobil yüzeyin arka yüze geçiş yolu (mobil henüz yok; geldiğinde köken denetimine yeniden bakılır); saldırı kalıbı sezme ve artan süreli yasak (kanondaki "adaptive threat detection"); kanondaki sayılar.
- Başarının ölçüsü: aynı hesaba aynı adresten sınırın üstünde deneme yapılınca fazlası reddedilir (ölçü: sınırdan sonraki denemelerde parola sınaması çalıştırılmaz); arka yüz iki süreç olarak çalışırken toplam kabul edilen deneme sayısı tek süreçtekiyle aynıdır.

## Kısıtlar
- Kesin kurallar ve katman kuralları geçerlidir (KU-001 … KU-006, KU-007 … KU-013, KU-021): sınır ortak kodda (`shared/guvenlik`) yaşar, feature'lar onu işaretle ister.
- Kullanıcının ilkesi (KR-008 Bağlam, 2026-11-23): önce kapatılır, sonra açılır; tanım eksikse erişim kapalı kalır.
- Başarısız girişin tek tip cevabı ve süre eşitlemesi korunur; sınır, hesabın var olup olmadığını ele vermez.
- Sayılar adlandırılmış sabittir ve kullanıcı belirler; kanondaki sayılar alınmaz.
- Kişisel veri: deneme kaydı kullanıcı adını ve adresi taşır; günlüğe yazılmaz (KR-013).

## Yapı
Kararlar kullanıcının on seçimine dayanır ("Kapanan uçlar"); ayrıntılar ajan kararıdır ve adıyla işaretlidir. Dört parçadır.

**A. Deneme sınırı (arka yüz; sır sınayan dört uç)**

1. **Ne sayılır.** Sır sınayan uçta başarısız her deneme sayılır; başarılı deneme o anahtarın sayacını sıfırlar.
2. **Anahtar.** Sayaç iki anahtarla tutulur: (hesap, adres) çifti ve yalnız hesap (AU-3). Hesap, denenen kullanıcı adıdır ve hesabın var olup olmadığına bakılmadan sayılır: cevap hesabın varlığını ele vermez. Hesabı olmayan uçta anahtar sınanan sırrın sahibidir: `belirle` ucunda bağlantı, `yenile` ucunda oturum (AK-8).
3. **Sayılar.** Çift için 15 dakikada 5, hesap için 15 dakikada 20 başarısız deneme (AU-5); adlandırılmış sabittir.
4. **Sınır aşılınca.** Geçici ret (AU-4): pencere dolana kadar uç parola sınamasını çalıştırmadan reddeder; cevap kaç saniye sonra yeniden denenebileceğini taşır (AK-5).
5. **Sayaçların yeri.** Asıl veritabanında bir sayaç tablosu (AU-2); süresi geçmiş satırlar dönemsel temizlenir.
6. **Depoya ulaşılamazsa.** Uç reddeder; sınır denetlenemiyorsa sır sınanmaz (AU-6).
7. **İşaret.** Sınır isteyen uç bir işaretle bildirir; açılış denetimi, herkese açık ve sır sınayan uçta işaret yoksa uygulamayı başlatmaz.

**B. Genel hız sınırı (arka yüz; her istek)**

8. **Sayılar ve kapsam.** Muafiyet yoktur: oturum başına dakikada 600, oturumsuz adres başına dakikada 300 istek; sağlık ucu sayılmaz (AU-8).
9. **Sayaç.** Süreç belleğinde jeton kovası (AU-7): her süreç kendi sayar; amaç taşkını kesmektir, kesin sayım değildir.
10. **Yer: iki adım (AK-6).** Belirteç taşımayan istek, kimlik guard'ından önce, aracı katmanın imzaladığı adrese göre sayılır. Belirteç taşıyan istek kimlik guard'ından geçer: doğrulanırsa oturuma göre, doğrulanamazsa adrese göre sayılır. Zincir böylece şöyledir: adres sayacı, kimlik, oturum sayacı, yetki. KU-010'un sırası buna göre güncellenir ve KU-010/AU-1 kapanır.
11. **Aşılınca.** İstek, öbür işlere dokunmadan reddedilir; cevap deneme sınırındaki biçimdedir (AK-5).

**C. Köken denetimi (aracı katman)**

12. **Sahibi.** Köken denetimini aracı katman yapar (AU-9): değiştiren her iş Server Action'dır ve çatının köken denetiminden geçer; değiştiren rota işleyicisi (route handler) yazılmaz ve bunu ön yüzün bir denetimi sınar.
13. **Arka yüz.** Ayrı köken guard'ı yazılmaz (AU-9). Arka yüz, aracı katmanın imzasını taşımayan isteği reddeder; imzasız çağrılabilen tek uç sağlık ucudur ve bu liste açılışta sınanır (AK-7).

**D. Güvenlik başlıkları**

14. **Tarayıcıya giden cevaplar.** Aracı katman şu başlıkları taşır: tek kullanımlık değer taşıyan içerik güvenliği politikası (AU-10), yalnız HTTPS (HSTS), çerçeveye alınma yasağı, tür koklama yasağı, yönlendiren politikası.
15. **Arka yüz.** Yalnız aracı katmana konuştuğu için en az kümeyi taşır: tür koklama yasağı ve gövde boyu sınırı; tarayıcı kökenlerine CORS açılmaz.

## Seçenekler
### 1. Sayaçlar nerede durur (iki sayaç türü: deneme sınırı seyrek ve kesin, genel hız sınırı sık ve yaklaşık)
- A (seçildi; kullanıcı, 2026-11-26) — Karma: deneme sınırı asıl veritabanında (teknik: paylaşılan depoda sabit pencereli sayaç), genel hız sınırı süreç belleğinde (teknik: jeton kovası). Kazanç: çalışan koda yeni bağımlılık girmez (kod bugün Redis kullanmıyor); kaba kuvvete karşı sayım süreçler arasında tektir; her istekte veritabanına yazılmaz. Bedel: genel sınır süreç başınadır (iki süreçte toplam sınır ikiye katlanır) ve yeniden başlayınca sıfırlanır; deneme sayacının eski satırları temizlik ister.
- B — Hepsi Redis. Teknik: süresi dolan anahtarlı sayaç; kanonun yolu (SEC-04). Kazanç: iki sınır da süreçler arasında tektir, temizlik kendiliğindendir. Bedel: çalışan koda yeni bağımlılık ve her istekte bir ağ gidiş-dönüşü; "Redis'e ulaşılamazsa" durumu her isteği etkiler; bugün Redis yalnız yerel kurulumda var.
- C — Hepsi asıl veritabanında. Kazanç: tek depo, bağımlılık yok. Bedel: her istekte bir yazma; 1000 ile 5000 kişilik hedefte veritabanı yükünü en çok bu artırır.
- D — Hepsi süreç belleğinde. Bedel: kaba kuvvet sayımı süreç başına bölünür ve yeniden başlayınca sıfırlanır; başarının ölçüsünü karşılamaz.

### 2. Sınır aşılınca ne olur
- A (seçildi; kullanıcı, 2026-11-26) — Geçici ret: pencere dolana kadar denemeler reddedilir. Bedel: saldırgan kurbanın hesabına karşı sınırı doldurabilir; (hesap, adres) çifti bunu saldırganın kendi adresiyle sınırlar.
- B — Artan bekleme: her başarısız denemede bekleme süresi katlanır. Kazanç: hesap hiç tümüyle kapanmaz. Bedel: daha çok durum ve ayar.
- C — Hesap kilidi: hesap yöneticinin açmasına kadar kapanır. Bedel: saldırgan herkesi kilitleyebilir; yönetici yükü doğar.

### 3. Anahtar
- A (seçildi; kullanıcı, 2026-11-26) — (hesap, adres) çifti için düşük eşik, yalnız hesap için yüksek eşik. Kazanç: tek adresten gelen çok kişi (aynı kurum çıkışı) birbirini etkilemez; dağıtık saldırı hesap eşiğine takılır.
- B — Yalnız adres. Bedel: aynı çıkış adresini paylaşan herkes tek kişinin denemeleriyle reddedilir.
- C — Yalnız hesap. Bedel: saldırgan tek başına kurbanın hesabını kapatır.

## Aşamalar
Sıra: (A) deneme sınırı önce, çünkü yayın şartı odur; en ince dilim yalnız `giris` ucunda sayaç ve ret, sonra öbür üç uç ve açılış denetimi · (B) genel hız sınırı ve KU-010'un sırası · (C) köken denetiminin sınaması ve imzasız çağrılabilen uçların listesi · (D) güvenlik başlıkları. Dört parça ayrı dosyalara dokunur; (C) ve (D) ön yüzde olduğu için (A) ve (B) ile yan yana koşabilir.

## Doğrulama
- Sınırın üstündeki denemede parola sınamasının çalışmadığını gösteren test (süre ya da çağrı sayısıyla).
- İki süreçle aynı hesaba paralel deneme: kabul edilen toplam, sınırı aşmaz.
- Var olan giriş testleri değişmeden geçer (tek tip cevap, süre eşitlemesi).
- Açılış denetimi: işaretsiz, herkese açık ve sır sınayan uçla uygulama başlamaz.
- Genel hız sınırı: sınırın üstündeki istek denetleyiciye ulaşmadan reddedilir; sağlık ucu sayılmaz; sınır, kimlik guard'ından önce çalışır (belirteçsiz taşkın da reddedilir).
- Köken: değiştiren bir rota işleyicisi eklenince ön yüzün denetimi kırmızıya döner; aracı katmanın imzası olmadan çağrılabilen uçların listesi açılışta sınanır.
- Başlıklar: aracı katmanın bir sayfa cevabında beş başlığın bulunduğunu gösteren test.

### Ajan kararları
- AK-1 Ağırlık çift yönlüdür: sayaçlar geçicidir, depo değişirse taşınacak veri yoktur; değişiklik ortak koddaki tek parçanın arkasında kalır. Tek yönlü olan, uçların dışarıya verdiği cevabın biçimidir ve o AU-4 ile kullanıcıya sorulur.
- AK-2 Köken denetiminin sahibi aracı katmandır; arka yüze kanondaki gibi ayrı bir köken guard'ı yazılmaz: arka yüze tarayıcı ulaşmaz, köken başlığını gören taraf aracı katmandır. Arka yüzün karşılığı, aracı katmanın imzasını istemesidir (bugün var).
- AK-3 Saldırı kalıbı sezme ve artan süreli yasak kapsam dışıdır: kullanıcının kendi notundaki ders (tek çıkış adresini paylaşan bir kurumda adrese göre yasak herkesi etkiler) bu düzeneğin ayrı ve dikkatli bir tasarım istediğini gösterir.
- AK-4 Kapsamı ilk taslakta ana oturum yalnız dört uca indirmişti; kullanıcı AU-1 ile genişletti. O taslağın "en ince dilim" önerisi Aşamalar'da sıra olarak korunur: önce deneme sınırı.
- AK-5 Ret cevabının biçimi: durum kodu 429; hata kodu deneme sınırında `cok_deneme`, genel sınırda `cok_istek`; gövde ve `Retry-After` başlığı kaç saniye sonra yeniden denenebileceğini taşır. Deneme sınırının reddi, hesabın var olup olmadığından bağımsızdır. Gerekçe: var olan tek biçimli hata sözleşmesine iki kod eklenir; aracı katman süreyi kullanıcıya gösterebilir. Bu, uçların dışarıya verdiği sözdür ve sonradan değiştirmesi en pahalı parçadır.
- AK-6 Genel hız sınırı iki adımda sayar (Yapı 10): oturum ancak kimlik doğrulandıktan sonra bilinir, oysa taşkın kimlikten önce kesilmelidir. Yalnız adrese göre saymak aynı çıkış adresini paylaşan kurumu tek kovaya sokardı; yalnız kimlikten sonra saymak belirteçsiz taşkını kaçırırdı. Bedel: sayım iki yerde yapılır.
- AK-7 İmzasız çağrılabilen tek uç sağlık ucudur; `parola belirle` de aracı katmanın imzasını ister: deneme sınırının çift anahtarı güvenilir adres ister. `belirle` ucunun bugün imzayı doğrulayıp doğrulamadığı ölçülmedi; iş sırasında bakılır.
- AK-8 Hesabı olmayan uçlarda anahtar sınanan sırrın sahibidir (`belirle`: bağlantı; `yenile`: oturum) ve çiftin öbür yarısı yine adrestir: bu uçlarda kullanıcı adı girilmez, sayılacak "hesap" yoktur.
- AK-9 Süresi geçmiş sayaç satırlarının temizliği, aktarıcılardaki var olan dönemsel temizlik düzeniyle yapılır; yeni bir zamanlayıcı düzeneği kurulmaz (KU-005).
- AK-10 (2026-11-29; uygulamaya geçerken) Başarılı deneme yalnız (hesap, adres) çiftinin sayacını sıfırlar; hesap sayacı pencere dolana kadar sıfırlanmaz. Yapı 1'deki "o anahtarın sayacını sıfırlar" cümlesi iki biçimde okunabiliyordu. Gerekçe: hesap sayacı da sıfırlansaydı, kişinin kendi başarılı girişi dağıtık bir saldırının hesap eşiğini her seferinde sıfırlardı. Bedel: hesap eşiği dolmuşken doğru parolayı bilen kişi de pencere dolana kadar giremez (Seçenek 2-A'nın kabul edilen bedeli).
- AK-11 (2026-11-29; uygulamaya geçerken) `belirle` ucunda yanlış kodun sahibi yoktur: kod yanlışsa bağlantı bulunmaz, AK-8'deki "bağlantı" anahtarı kurulamaz. Bu uçta başarısız deneme yalnız adres anahtarıyla ve hesap eşiğiyle (15 dakikada 20) sayılır. Gerekçe: çift eşiği (5) tek çıkış adresini paylaşan kurumda birkaç kişinin hatasıyla herkesi kapatırdı; kaba kuvveti bu uçta asıl engelleyen kodun uzunluğudur (256 bit). `yenile` ucunda imzası doğrulanamayan belirteçte oturum bilinmez; o istek deneme sayacına girmez, genel hız sınırına kalır.
- AK-13 (2026-11-29; EP-019 GV-189 incelemesinin bulgusu üzerine) `yenile` ucunda hak önceden ayrılmaz: uç önce sayacın dolu olup olmadığına bakar, sayacı yalnız başarısız denemede artırır. Gerekçe: ön yüz eşzamanlı yenilemeyi kilitsiz yapar ve arka yüzün 10 saniyelik pencere içi tekrarına güvenir (TS-002 AK-49); önceden ayırmada aynı anda gelen altı ve üstü meşru yenilemenin bir kısmı 429 alıyordu (panelin bağlantıları ön yüklenirken olasıdır) ve o istekler oturumsuz sürüyordu. Yenileme belirteci imzalıdır ve sırrı deneyerek bulunamaz; AK-12'nin koruduğu yarış (tahmin edilebilir sırda sınırı eşzamanlı isteklerle aşmak) burada anlamlı değildir. Bedel: eşzamanlı başarısız yenilemeler sınırı birkaç deneme aşabilir. AK-12 parola sınayan uçlarda (`giris`, `degistir`) ve `belirle` ucunda geçerlidir.
- AK-14 (2026-11-29; EP-019 GV-188 incelemesi ve işçinin kararı) Hesap anahtarı kullanıcı adının küçük harfe çevrilmiş hâlidir (giriş kişiyi küçük harfle arar; ham yazımla sayılsaydı büyük-küçük harf çeşitlemesiyle hesap eşiği atlatılırdı). Sır doğru çıktıktan sonra sayacın sıfırlanması başarısız olursa istek reddedilmez (oturum açılmıştır; hata günlüğe sınıfıyla yazılır). Sayaç deposu hatası 503 ile reddedilirken asıl hatanın sınıfı ve kodu günlüğe yazılır.
- AK-15 (2026-11-29; EP-019 GV-190 incelemesi) İmza zorunluluğu herkese açık uçların imzasız cevabını değiştirir: imzasız `belirle` isteği "bulunamadı" yerine, imzasız `giris` ve `yenile` isteği ucun kendi iletisi yerine zincirin ilk halkasının cevabını alır (401, kimlik gerekli). Hesabın varlığı ya da kodun doğruluğu ele verilmez; imzalı isteklerde davranış aynıdır. Aracı katman her isteği imzaladığı için gerçek kullanıcı bu farkı görmez.
- AK-16 (2026-11-29; EP-019 GV-190 incelemesi) Bilinen boşluk: genel hız sınırı ve imza zorunluluğu guard zincirindedir; hiçbir uca eşleşmeyen yola giden istek guard'lara girmez, yani imzasız ve sayılmadan 404 alır, gövdesi de (en çok gövde boyu sınırı kadar) ayrıştırılır. Arka yüze yalnız aracı katman ulaştığı için kabul edildi; arka yüz dışarıya açılırsa sınır zincirden önceye (ara katmana) taşınmalıdır.
- AK-12 (2026-11-29; uygulamaya geçerken) Hak, parola sınanmadan önce veritabanında atomik olarak ayrılır (önce say, sonra sına; başarıda çiftin sayacı sıfırlanır): "arka yüz iki süreç olarak çalışırken kabul edilen deneme sayısı aynıdır" ölçüsü ancak böyle tutulur.

## Kapanan uçlar
- AU-1 (2026-11-26): Kapsam: bu tasarım yalnız sır sınayan dört ucu mu kapsasın (genel hız sınırı, köken denetimi ve güvenlik başlıkları ayrı tasarıma kalır), yoksa hepsi tek tasarımda mı çözülsün? — karar: Kullanıcı (2026-11-26, soru penceresi): "Hepsi tek tasarımda": deneme sınırı, her isteğe uygulanan genel hız sınırı, köken (origin) denetimi ve güvenlik başlıkları birlikte tasarlanır.
- AU-2 (2026-11-26): Sayaçların yeri: asıl veritabanı mı (yeni bağımlılık yok), Redis mi (kanonun yolu; çalışan koda yeni bağımlılık)? — karar: Kullanıcı (2026-11-26, soru penceresi): "Karma": deneme sınırının sayaçları asıl veritabanında durur.
- AU-7 (2026-11-26): Genel hız sınırının sayaçları: süreç belleğinde mi (her süreç kendi sayar; yaklaşık), Redis'te mi (süreçler arasında tek sayı; çalışan koda yeni bağımlılık)? — karar: Kullanıcı (2026-11-26, soru penceresi): "Karma": genel hız sınırının sayaçları her sürecin kendi belleğinde durur (jeton kovası); süreç başına ve yaklaşık sayım kabul edildi.
- AU-3 (2026-11-26): Anahtar: (hesap, adres) çifti ve ayrıca yalnız hesap mı sayılsın; yalnız adres ya da yalnız hesap mı? — karar: Kullanıcı (2026-11-26, soru penceresi): "Çift ve hesap": başarısız denemeler (hesap, adres) çifti için düşük eşikle ve ayrıca yalnız hesap için yüksek eşikle sayılır.
- AU-4 (2026-11-26): Sınır aşılınca: geçici ret mi (pencere dolana kadar), artan bekleme mi, hesap kilidi mi? Reddin dışarıya verdiği cevap (durum kodu, ne zaman yeniden denenebileceği) nasıl olsun? — karar: Kullanıcı (2026-11-26, soru penceresi): "Geçici ret": pencere dolana kadar o anahtardan gelen denemeler parola sınanmadan reddedilir ve cevap ne zaman yeniden denenebileceğini söyler. Cevabın biçimi (durum kodu ve alanlar) ajan kararı olarak yazılır ve kabulde teyit edilir.
- AU-6 (2026-11-26): Sayaç deposuna ulaşılamazsa uç reddetsin mi (kapalı), sınırsız geçirsin mi (açık)? — karar: Kullanıcı (2026-11-26, soru penceresi): "Reddet": sayaç deposuna ulaşılamazsa sınır denetlenemediği için parola sınanmaz ve istek reddedilir.
- AU-5 (2026-11-26): Sayılar: çift için ve hesap için kaç deneme, hangi pencerede? (Kanondaki sayılar alınmaz; kullanıcı belirler.) — karar: Kullanıcı (2026-11-26, soru penceresi): "5 ve 20, 15 dakikada": (hesap, adres) çifti için 15 dakikada 5 başarısız deneme, yalnız hesap için 15 dakikada 20; sayılar adlandırılmış sabittir ve başlangıç değeridir.
- AU-8 (2026-11-26): Genel hız sınırının anahtarı ve muafiyeti: oturumlu istekte oturum, oturumsuzda imzalı adres mi sayılsın; yönetici muaf mı olsun (kanon: yönetici sınırsız); sayılar ne olsun? — karar: Kullanıcı (2026-11-26, soru penceresi): "Herkese; 600 ve 300": muafiyet yoktur; oturum başına dakikada 600 istek, oturumsuz adres başına dakikada 300; sağlık ucu sayılmaz; sayılar başlangıç değeridir.
- AU-9 (2026-11-26): Köken denetimi: yalnız aracı katmanda mı sınansın (değiştiren iş yalnız Server Action; rota işleyicisi yasağı), yoksa arka yüze de ayrı bir köken denetimi mi yazılsın? İmzasız çağrılabilen uçlar hangileri olsun (bugün: sağlık ucu ve parola belirle)? — karar: Kullanıcı (2026-11-26, soru penceresi): "Aracı katmanda": köken denetimini aracı katman yapar (değiştiren her iş Server Action; değiştiren rota işleyicisi yasak ve denetimle sınanır); arka yüze ayrı köken guard'ı yazılmaz, karşılığı aracı katmanın imzasını istemesidir. İmzasız çağrılabilen uçların listesi ajan kararı olarak yazılır ve kabulde teyit edilir.
- AU-10 (2026-11-26): İçerik güvenliği politikası ne kadar sıkı olsun: yalnız kendi kökenine izin veren yalın politika mı, her cevapta tek kullanımlık değer (nonce) taşıyan sıkı politika mı? — karar: Kullanıcı (2026-11-26, soru penceresi): "Sıkı: tek kullanımlık değer": içerik güvenliği politikası her cevapta tek kullanımlık değer (nonce) taşır; yalnız o değeri taşıyan betikler çalışır. Sayfaların durağan önbelleğe alınmasının kapanması kabul edildi.
