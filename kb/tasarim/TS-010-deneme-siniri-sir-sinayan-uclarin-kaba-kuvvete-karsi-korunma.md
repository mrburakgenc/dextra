---
kimlik: TS-010
tur: tasarim
durum: taslak
surum: 1
baslik: Deneme sınırı: sır sınayan uçların kaba kuvvete karşı korunması
agirlik: cift-yonlu
tarih: 2026-11-26
---
Parola ya da belirteç sınayan dört uç, aynı hesaba ve aynı adresten art arda yapılan denemeleri sayar ve sınır aşılınca reddeder; amaç, bu uçların yayına çıkmasını engelleyen tek eksiği kapatmaktır. Bu kayıt taslaktır: aşağıdaki seçimlerin çoğu kullanıcıya sorulmayı bekler (açık uçlar).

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

- Amaç: dört ucun deneme sınırı altında çalışması ve KR-009 ile TS-002'deki yayın şartının karşılanması.
- Kapsam dışı (öneri; AU-1): her isteğe uygulanan genel hız sınırı, köken (origin) denetimi ve güvenlik başlıkları. Bunlar ayrı bir tasarımın konusudur; bu kayıt yalnız sır sınayan uçları kapsar.
- Başarının ölçüsü: aynı hesaba aynı adresten sınırın üstünde deneme yapılınca fazlası reddedilir (ölçü: sınırdan sonraki denemelerde parola sınaması çalıştırılmaz); arka yüz iki süreç olarak çalışırken toplam kabul edilen deneme sayısı tek süreçtekiyle aynıdır.

## Kısıtlar
- Kesin kurallar ve katman kuralları geçerlidir (KU-001 … KU-006, KU-007 … KU-013, KU-021): sınır ortak kodda (`shared/guvenlik`) yaşar, feature'lar onu işaretle ister.
- Kullanıcının ilkesi (KR-008 Bağlam, 2026-11-23): önce kapatılır, sonra açılır; tanım eksikse erişim kapalı kalır.
- Başarısız girişin tek tip cevabı ve süre eşitlemesi korunur; sınır, hesabın var olup olmadığını ele vermez.
- Sayılar adlandırılmış sabittir ve kullanıcı belirler; kanondaki sayılar alınmaz.
- Kişisel veri: deneme kaydı kullanıcı adını ve adresi taşır; günlüğe yazılmaz (KR-013).

## Yapı
Taslak; her madde ilgili açık uç kapanınca kesinleşir.

1. **Ne sayılır.** Sır sınayan uçta başarısız her deneme sayılır; başarılı deneme o anahtarın sayacını sıfırlar.
2. **Anahtar.** Sayaç (hesap, adres) çiftine ve ayrıca yalnız hesaba göre tutulur (AU-3). Hesabı olmayan uçta (`belirle`: bağlantı kodu; `yenile`: oturum) anahtar sınanan sırrın sahibidir.
3. **Sınır aşılınca.** Uç parola sınamasını çalıştırmadan reddeder ve ne zaman yeniden denenebileceğini söyler (AU-4).
4. **Sayaçların yeri.** Sayaçlar asıl veritabanında durur (AU-2).
5. **Depoya ulaşılamazsa.** Uç reddeder; sınır denetlenemiyorsa sır sınanmaz (AU-6).
6. **İşaret.** Sınır isteyen uç bir işaretle bildirir; açılış denetimi, herkese açık ve sır sınayan uçta işaret yoksa uygulamayı başlatmaz.

## Seçenekler
### 1. Sayaçlar nerede durur
- A (öneri; AU-2) — Asıl veritabanında bir sayaç tablosu. Teknik: paylaşılan depoda sabit pencereli sayaç. Kazanç: yeni çalışma zamanı bağımlılığı yok (kod bugün Redis kullanmıyor), birden çok süreçte tek sayı, giriş zaten veritabanına yazıyor. Bedel: her başarısız denemede bir yazma, eski satırların temizliği; her isteğe uygulanacak genel hız sınırı için pahalı kalır.
- B — Redis. Teknik: süresi dolan anahtarlı sayaç; kanonun yolu (SEC-04). Kazanç: hızlı, temizlik kendiliğinden, ileride genel hız sınırı için de aynı depo. Bedel: çalışan koda yeni bağımlılık ve yeni bir "ulaşılamazsa" durumu; bugün yalnız yerel kurulumda var.
- C — Süreç belleği. Kazanç: bağımlılık yok, en hızlısı. Bedel: her süreç ayrı sayar (iki süreçte sınır ikiye katlanır) ve yeniden başlayınca sıfırlanır; başarının ölçüsünü karşılamaz.

### 2. Sınır aşılınca ne olur
- A (öneri; AU-4) — Geçici ret: pencere dolana kadar denemeler reddedilir. Bedel: saldırgan kurbanın hesabına karşı sınırı doldurabilir; (hesap, adres) çifti bunu saldırganın kendi adresiyle sınırlar.
- B — Artan bekleme: her başarısız denemede bekleme süresi katlanır. Kazanç: hesap hiç tümüyle kapanmaz. Bedel: daha çok durum ve ayar.
- C — Hesap kilidi: hesap yöneticinin açmasına kadar kapanır. Bedel: saldırgan herkesi kilitleyebilir; yönetici yükü doğar.

### 3. Anahtar
- A (öneri; AU-3) — (hesap, adres) çifti için düşük eşik, yalnız hesap için yüksek eşik. Kazanç: tek adresten gelen çok kişi (aynı kurum çıkışı) birbirini etkilemez; dağıtık saldırı hesap eşiğine takılır.
- B — Yalnız adres. Bedel: aynı çıkış adresini paylaşan herkes tek kişinin denemeleriyle reddedilir.
- C — Yalnız hesap. Bedel: saldırgan tek başına kurbanın hesabını kapatır.

## Aşamalar
Açık uçlar kapanınca yazılır. En ince dilim (öneri): yalnız `giris` ucunda sayaç ve ret; sonra öbür üç uç ve açılış denetimi.

## Doğrulama
- Sınırın üstündeki denemede parola sınamasının çalışmadığını gösteren test (süre ya da çağrı sayısıyla).
- İki süreçle aynı hesaba paralel deneme: kabul edilen toplam, sınırı aşmaz.
- Var olan giriş testleri değişmeden geçer (tek tip cevap, süre eşitlemesi).
- Açılış denetimi: işaretsiz, herkese açık ve sır sınayan uçla uygulama başlamaz.

### Ajan kararları
- AK-1 Ağırlık çift yönlüdür: sayaçlar geçicidir, depo değişirse taşınacak veri yoktur; değişiklik ortak koddaki tek parçanın arkasında kalır. Tek yönlü olan, uçların dışarıya verdiği cevabın biçimidir ve o AU-4 ile kullanıcıya sorulur.
- AK-2 Kapsam yalnız sır sınayan dört uçtur; genel hız sınırı, köken denetimi ve güvenlik başlıkları ayrı tasarıma bırakıldı (AU-1 ile kullanıcıya sorulur): yayın şartı yalnız bu dört uç içindir ve en ince dilim odur.

## Açık uçlar
- AU-1: Kapsam: bu tasarım yalnız sır sınayan dört ucu mu kapsasın (genel hız sınırı, köken denetimi ve güvenlik başlıkları ayrı tasarıma kalır), yoksa hepsi tek tasarımda mı çözülsün?
- AU-2: Sayaçların yeri: asıl veritabanı mı (yeni bağımlılık yok), Redis mi (kanonun yolu; çalışan koda yeni bağımlılık)?
- AU-3: Anahtar: (hesap, adres) çifti ve ayrıca yalnız hesap mı sayılsın; yalnız adres ya da yalnız hesap mı?
- AU-4: Sınır aşılınca: geçici ret mi (pencere dolana kadar), artan bekleme mi, hesap kilidi mi? Reddin dışarıya verdiği cevap (durum kodu, ne zaman yeniden denenebileceği) nasıl olsun?
- AU-5: Sayılar: çift için ve hesap için kaç deneme, hangi pencerede? (Kanondaki sayılar alınmaz; kullanıcı belirler.)
- AU-6: Sayaç deposuna ulaşılamazsa uç reddetsin mi (kapalı), sınırsız geçirsin mi (açık)?
