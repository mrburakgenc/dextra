---
kimlik: TS-010
tur: tasarim
durum: taslak
surum: 1
baslik: Guard zincirinin tamamlanması: deneme ve hız sınırı, köken denetimi, güvenlik başlıkları
agirlik: cift-yonlu
tarih: 2026-11-26
---
Kanondaki guard zincirinin bu depoda eksik kalan halkaları ve yanındaki güvenlik katmanı birlikte tasarlanır: sır sınayan uçlarda deneme sınırı, her istekte genel hız sınırı, köken (origin) denetimi ve güvenlik başlıkları. Amaç, uçların yayına çıkmasını engelleyen eksiği kapatmak ve zinciri bir kerede tamamlamaktır. Bu kayıt taslaktır: seçimlerin çoğu kullanıcıya sorulmayı bekler (açık uçlar).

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
Taslak; her madde ilgili açık uç kapanınca kesinleşir. Dört parçadır.

**A. Deneme sınırı (arka yüz; sır sınayan dört uç)**

1. **Ne sayılır.** Sır sınayan uçta başarısız her deneme sayılır; başarılı deneme o anahtarın sayacını sıfırlar.
2. **Anahtar.** Sayaç (hesap, adres) çiftine ve ayrıca yalnız hesaba göre tutulur (AU-3). Hesabı olmayan uçta (`belirle`: bağlantı kodu; `yenile`: oturum) anahtar sınanan sırrın sahibidir.
3. **Sınır aşılınca.** Uç parola sınamasını çalıştırmadan reddeder ve ne zaman yeniden denenebileceğini söyler (AU-4).
4. **Sayaçların yeri.** Sayaçlar asıl veritabanında durur (AU-2).
5. **Depoya ulaşılamazsa.** Uç reddeder; sınır denetlenemiyorsa sır sınanmaz (AU-6).
6. **İşaret.** Sınır isteyen uç bir işaretle bildirir; açılış denetimi, herkese açık ve sır sınayan uçta işaret yoksa uygulamayı başlatmaz.

**B. Genel hız sınırı (arka yüz; her istek)**

7. **Yer.** Zincirin ilk halkasıdır: kimlik guard'ından önce çalışır (kanon GUARD-01; KU-010'un sırası buna göre genişler ve KU-010/AU-1 kapanır).
8. **Anahtar.** Oturumlu istekte oturum, oturumsuz istekte aracı katmanın imzaladığı istemci adresi; imzası doğrulanmayan istek tek bir ortak kovadan sayılır (AU-8).
9. **Sayaç.** Süreç belleğinde jeton kovası (AU-7): her süreç kendi sayar; amaç taşkını kesmektir, kesin sayım değildir.
10. **Muafiyet.** Sağlık ucu sayılmaz (sık yoklanır). Yönetici muafiyeti kullanıcıya sorulur (AU-8).
11. **Aşılınca.** İstek, öbür işlere dokunmadan reddedilir ve ne zaman yeniden denenebileceği söylenir (AU-4 ile aynı cevap biçimi).

**C. Köken denetimi (aracı katman)**

12. **Sahibi.** Tarayıcıya bakan taraf aracı katmandır: değiştiren her iş Server Action'dır ve çatının köken denetiminden geçer; değiştiren rota işleyicisi (route handler) yazılmaz. Bunu ön yüzün lint'i ya da bir yapı testi sınar (AU-9).
13. **Arka yüz.** Arka yüz, aracı katmanın imzasını taşımayan isteği sır sınayan ve kimlik isteyen uçlarda reddeder (bugün böyledir); imzasız çağrılabilen uçların listesi yazılır ve açılışta sınanır (AU-9).

**D. Güvenlik başlıkları**

14. **Tarayıcıya giden cevaplar.** Aracı katman şu başlıkları taşır: içerik güvenliği politikası, yalnız HTTPS (HSTS), çerçeveye alınma yasağı, tür koklama yasağı, yönlendiren politikası. İçerik güvenliği politikasının sıkılığı kullanıcıya sorulur (AU-10).
15. **Arka yüz.** Yalnız aracı katmana konuştuğu için en az kümeyi taşır: tür koklama yasağı ve gövde boyu sınırı; tarayıcı kökenlerine CORS açılmaz.

## Seçenekler
### 1. Sayaçlar nerede durur (iki sayaç türü: deneme sınırı seyrek ve kesin, genel hız sınırı sık ve yaklaşık)
- A (öneri; AU-2 ve AU-7) — Karma: deneme sınırı asıl veritabanında (teknik: paylaşılan depoda sabit pencereli sayaç), genel hız sınırı süreç belleğinde (teknik: jeton kovası). Kazanç: çalışan koda yeni bağımlılık girmez (kod bugün Redis kullanmıyor); kaba kuvvete karşı sayım süreçler arasında tektir; her istekte veritabanına yazılmaz. Bedel: genel sınır süreç başınadır (iki süreçte toplam sınır ikiye katlanır) ve yeniden başlayınca sıfırlanır; deneme sayacının eski satırları temizlik ister.
- B — Hepsi Redis. Teknik: süresi dolan anahtarlı sayaç; kanonun yolu (SEC-04). Kazanç: iki sınır da süreçler arasında tektir, temizlik kendiliğindendir. Bedel: çalışan koda yeni bağımlılık ve her istekte bir ağ gidiş-dönüşü; "Redis'e ulaşılamazsa" durumu her isteği etkiler; bugün Redis yalnız yerel kurulumda var.
- C — Hepsi asıl veritabanında. Kazanç: tek depo, bağımlılık yok. Bedel: her istekte bir yazma; 1000 ile 5000 kişilik hedefte veritabanı yükünü en çok bu artırır.
- D — Hepsi süreç belleğinde. Bedel: kaba kuvvet sayımı süreç başına bölünür ve yeniden başlayınca sıfırlanır; başarının ölçüsünü karşılamaz.

### 2. Sınır aşılınca ne olur
- A (öneri; AU-4) — Geçici ret: pencere dolana kadar denemeler reddedilir. Bedel: saldırgan kurbanın hesabına karşı sınırı doldurabilir; (hesap, adres) çifti bunu saldırganın kendi adresiyle sınırlar.
- B — Artan bekleme: her başarısız denemede bekleme süresi katlanır. Kazanç: hesap hiç tümüyle kapanmaz. Bedel: daha çok durum ve ayar.
- C — Hesap kilidi: hesap yöneticinin açmasına kadar kapanır. Bedel: saldırgan herkesi kilitleyebilir; yönetici yükü doğar.

### 3. Anahtar
- A (öneri; AU-3) — (hesap, adres) çifti için düşük eşik, yalnız hesap için yüksek eşik. Kazanç: tek adresten gelen çok kişi (aynı kurum çıkışı) birbirini etkilemez; dağıtık saldırı hesap eşiğine takılır.
- B — Yalnız adres. Bedel: aynı çıkış adresini paylaşan herkes tek kişinin denemeleriyle reddedilir.
- C — Yalnız hesap. Bedel: saldırgan tek başına kurbanın hesabını kapatır.

## Aşamalar
Açık uçlar kapanınca kesinleşir. Öneri: (A) deneme sınırı önce, çünkü yayın şartı odur; en ince dilim yalnız `giris` ucunda sayaç ve ret, sonra öbür üç uç ve açılış denetimi · (B) genel hız sınırı ve KU-010'un sırası · (C) köken denetiminin sınaması ve imzasız çağrılabilen uçların listesi · (D) güvenlik başlıkları. Dört parça ayrı dosyalara dokunur; (C) ve (D) ön yüzde olduğu için (A) ve (B) ile yan yana koşabilir.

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

## Açık uçlar
- AU-2: Sayaçların yeri: asıl veritabanı mı (yeni bağımlılık yok), Redis mi (kanonun yolu; çalışan koda yeni bağımlılık)?
- AU-3: Anahtar: (hesap, adres) çifti ve ayrıca yalnız hesap mı sayılsın; yalnız adres ya da yalnız hesap mı?
- AU-4: Sınır aşılınca: geçici ret mi (pencere dolana kadar), artan bekleme mi, hesap kilidi mi? Reddin dışarıya verdiği cevap (durum kodu, ne zaman yeniden denenebileceği) nasıl olsun?
- AU-5: Sayılar: çift için ve hesap için kaç deneme, hangi pencerede? (Kanondaki sayılar alınmaz; kullanıcı belirler.)
- AU-6: Sayaç deposuna ulaşılamazsa uç reddetsin mi (kapalı), sınırsız geçirsin mi (açık)?
- AU-7: Genel hız sınırının sayaçları: süreç belleğinde mi (her süreç kendi sayar; yaklaşık), Redis'te mi (süreçler arasında tek sayı; çalışan koda yeni bağımlılık)?
- AU-8: Genel hız sınırının anahtarı ve muafiyeti: oturumlu istekte oturum, oturumsuzda imzalı adres mi sayılsın; yönetici muaf mı olsun (kanon: yönetici sınırsız); sayılar ne olsun?
- AU-9: Köken denetimi: yalnız aracı katmanda mı sınansın (değiştiren iş yalnız Server Action; rota işleyicisi yasağı), yoksa arka yüze de ayrı bir köken denetimi mi yazılsın? İmzasız çağrılabilen uçlar hangileri olsun (bugün: sağlık ucu ve parola belirle)?
- AU-10: İçerik güvenliği politikası ne kadar sıkı olsun: yalnız kendi kökenine izin veren yalın politika mı, her cevapta tek kullanımlık değer (nonce) taşıyan sıkı politika mı?

## Kapanan uçlar
- AU-1 (2026-11-26): Kapsam: bu tasarım yalnız sır sınayan dört ucu mu kapsasın (genel hız sınırı, köken denetimi ve güvenlik başlıkları ayrı tasarıma kalır), yoksa hepsi tek tasarımda mı çözülsün? — karar: Kullanıcı (2026-11-26, soru penceresi): "Hepsi tek tasarımda": deneme sınırı, her isteğe uygulanan genel hız sınırı, köken (origin) denetimi ve güvenlik başlıkları birlikte tasarlanır.
