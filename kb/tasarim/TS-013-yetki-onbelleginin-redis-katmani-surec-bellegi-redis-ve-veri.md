---
kimlik: TS-013
tur: tasarim
durum: taslak
surum: 1
baslik: Yetki önbelleğinin Redis katmanı: süreç belleği, Redis ve veritabanı sırası
agirlik: cift-yonlu
tarih: 2026-11-29
---
Bu tasarım, KR-010 Seçim 23'ün ("derlenmiş yetki Redis'te sürüm damgasıyla saklanır") bugün kurulmamış olan Redis katmanını tasarlar: bir kişinin yetkisi önce sürecin belleğinde, sonra Redis'te, en son veritabanında aranır. Kullanıcı yetki derlemesinin ölçümünü gördükten sonra "Tasarımını yazdır" dedi (2026-11-29, soru penceresi; TS-012 açık uç 1). Ağırlık çift yönlüdür (KR-010 "Geri dönüş": Redis'ten her istekte derlemeye saklı veri değişmeden dönülür); protokolün 1, 3, 7 ve 11. adımları uygulandı, hata modları katmanın doğası gereği ayrıca yazıldı.

## Sorun
**Amaç.** Sürecin belleğinde olmayan ama başka bir sürecin (ya da yeniden başlamadan önceki sürecin) okuduğu yetki verisi, veritabanına altı sorgu atılmadan kullanılsın.

**Bugünkü durum (koddan okundu, 2026-11-29).**
- Yetki belleği süreç içindedir (`backend/src/shared/yetki/infrastructure/yetki-bellegi.ts`): kişi başına bir kayıt, en çok 10.000 kişi, kayıt iki sürümle (kişinin sürümü ve genel sürüm) damgalıdır. Sürümler her istekte veritabanından okunur; damga uymuyorsa yetki verisi yeniden okunup derlenir.
- Arka yüz bugün Redis'e hiç bağlanmıyor: `ioredis` bağımlılıklarda var, kaynak kodda kullanılmıyor; kuyruk PostgreSQL'dedir (KR-012: "kuyruk Redis'te değildir", 2026-11-24). KR-010'daki "Redis yığında zaten olacak (kuyruk)" öncülü bu yüzden bugün geçerli değildir: bu katman arka yüze ilk Redis bağlantısını getirir.

**Ölçüm (2026-11-29; GV-197'nin ölçüm betiği `backend/test/olcum/yetki-derleme-olcumu.ts`; yerel PostgreSQL, tek makine; sayılar görevin bitiş kaydından).** Bellek boşken bir kişinin yetkisinin derlenmesi:

| kişi | üyelik/kişi | yetenek | ortanca ms | %95 ms | sorgu/kişi | dalga (art arda ilk istekler) |
|---|---|---|---|---|---|---|
| 1.000 | 3 | 2.000 | 2,23 | 3,78 | 6 | 1.000 kişi 2,48 sn |
| 5.000 | 3 | 2.000 | 2,15 | 3,73 | 6 | 5.000 kişi 11,96 sn |
| 5.000 | 5 | 20.000 | 2,99 | 4,55 | 6 | 5.000 kişi 15,17 sn |

Ölçülmeyenler: ağ üzerindeki veritabanı (yerelde gidiş dönüş süresi yok sayılır; altı sorgunun asıl bedeli canlıda budur), eşzamanlı ilk istekler, yasaklı kişi (yedinci sorgu), derlemenin sorgu dışındaki işlemci payı.

**Kapsam dışı.** Sürümün Redis'ten okunması (KR-010 Seçim 24 yasaklar); ekrana verilen kuralların önbelleği (KR-010 açık uç 1'in kararı: her istekte çekilir); oturum doğrulamasının Redis'e taşınması (KR-009); Redis'in yüksek erişilebilir kurulumu (altyapı).

**Başarının ölçüsü.**
1. Redis'te geçerli kaydı olan kişinin, belleği boş bir süreçteki ilk isteğinde yetki verisi sorgusu sayısı 6'dan 0'a iner (sürüm okuması kalır).
2. Redis yokken ya da cevap vermezken hiçbir istek Redis yüzünden hata almaz; istek en çok süre sınırı kadar gecikir ve yetki veritabanından derlenir.
3. Hiçbir durumda damgası güncel sürümlerle uyuşmayan kayıt kullanılmaz.

## Kısıtlar
- KR-010 Seçim 24: sürüm veritabanında durur ve her iş biriminde oradan okunur; Redis'teki bir kopyadan okunmaz.
- KR-010 "İstisna yolu": süreç belleği ilk, Redis ikinci, veritabanı üçüncü sıradadır; Redis'e ulaşılamazsa yetki veritabanından derlenir; doğruluk kaynağı veritabanıdır.
- KR-010: veritabanı yedekten geri yüklenirse Redis'teki yetki kayıtları temizlenir.
- KU-009: önbellek ortak kodda (`shared/yetki`) yaşar; feature kopyasını kurmaz. KU-005: istenen işi karşılayan en az kod.
- KR-013 Seçim 9: Redis hatasında günlüğe hatanın sınıfı ve kodu yazılır, metni yazılmaz.
- Derlenmiş yetkinin içindeki yetenek nesnesi işlev taşır; Redis'e yalnız düz veri yazılabilir.

## Değişmezler
1. Redis'teki kayıt tek başına yetki kaynağı değildir: kullanılmadan önce damgası, o istekte veritabanından okunan iki sürümle karşılaştırılır.
2. Redis'in yokluğu, yavaşlığı ya da bozuk kaydı isteği düşürmez; yalnız yavaşlatır.
3. Süreç belleğinde isabet eden istek Redis'e gitmez (bugünkü sıcak yol değişmez).

## Kapasite
Aritmetiktir, ölçüm değildir. P süreç, K etkin kişi olsun.
- Genel sürüm artınca (genel sayacı artıran her yetki yazması) bütün kişilerin kaydı her süreçte geçersiz olur. Bugün: P × K derleme, yani P × K × 6 sorgu. Redis katmanıyla: ilk süreç derler ve yazar, öbürleri Redis'ten okur: K × 6 sorgu ve (P − 1) × K Redis okuması. Kazanç genel sürüm artışı başına (P − 1) × K × 6 sorgudur.
- P = 1 iken kazanç yalnız yeniden başlatmadadır: K × 6 sorgu bir kez (ölçüme göre 5.000 kişi için toplam 12–15 saniyelik iş, kişi başına ilk istekte yaklaşık 3 ms).
- P ve yeniden başlatma sıklığı bilinmiyor (açık uç 1). Redis'teki bir kaydın boyutu ölçülmedi (Doğrulama); bellek ihtiyacı K × kayıt boyutudur.

## Yapı
1. **Bağlantı ve ayar.** `REDIS_ADRESI` verilmezse katman yoktur ve bugünkü davranış aynen sürer; verilirse arka yüz açılışta bağlanır. Bağlantı kopukken komutlar kuyruğa alınmaz, hemen hata verir; her komutun süre sınırı vardır (öneri 50 ms; varsayım).
2. **Kayıt.** Anahtar `yetki:1:<kullaniciId>` (1: kaydın biçim sürümü). Değer: iki sürüm damgası ve yetki verisinin ham satırları (bugün `kisininSatirlari`'nın döndürdüğü üyelikler ve yetenekler). Kayıt ömrü 1 saattir (varsayım).
3. **Okuma yolu** (`YetkiBellegi.al` içinde, süreç belleği ıskasından sonra): Redis'ten oku → biçim şemayla doğrulanır → damga istekteki sürümlerle aynıysa satırlar bu süreçte derlenir (sorgu yok) ve süreç belleğine yazılır. Kayıt yoksa, bozuksa, damga uymuyorsa ya da Redis hata verdiyse bugünkü yol koşar: veritabanından oku, derle, süreç belleğine yaz ve Redis'e yaz (yazma beklenir ama hatası isteği düşürmez).
4. **Gözlem.** Ölçü ucuna üç sayaç eklenir: Redis isabeti, Redis ıskası, Redis hatası. Hazır olma ucu Redis'i saymaz: Redis yokken uygulama çalışmaya devam eder.

## Seçenekler
Her seçimde tekniğin adı, kazancı, bedeli ve alternatifi yazılıdır.

### Kurmak ya da kurmamak
- **Ö — Kurma, kararı düzelt.** Süreç içi bellekle kalınır ve KR-010 Seçim 23 buna göre düzeltilir. Kazanç: yeni çalışma zamanı bağımlılığı, yeni sır ve yeni arıza noktası yok. Bedel: çok süreçli kurulumda her süreç aynı kişiyi ayrı derler. Ölçüme göre kazanılan şey kişi başına ilk istekte yaklaşık 3 ms ve altı sorgudur; tek süreçte bu yalnız yeniden başlatmada ödenir.
- **K — Kur (bu tasarım).** Kullanıcı "Tasarımını yazdır" dedi; kurma kararı bu kayıt kabul edilirken verilir. Açık uç 1'in cevabı (süreç sayısı) Ö ile K arasındaki tercihi belirler.

### Redis'te ne saklanır
- **A — Ham satırlar (önerilen; AK-1).** Teknik: kenar önbellek (cache-aside), kaynağın kopyası. Kazanç: derleyici değişince Redis'teki kayıt bayatlamaz, her süreç kendi kod sürümüyle derler; dağıtım sırasında eski ve yeni süreç aynı kaydı güvenle kullanır. Bedel: Redis isabetinde derlemenin işlemci payı ödenir (ölçülmedi).
- **B — Derlenmiş kurallar.** Kazanç: okuyan süreç derlemez. Bedel: derleyicinin çıktı biçimi her değiştiğinde kaydın biçim sürümü artmalıdır; unutulursa eski kural yeni kodla yorumlanır.

### Anahtar ve geçersiz kılma
- **A — Kişi başına tek anahtar, damga değerin içinde (önerilen; AK-2).** Teknik: sürüm damgasıyla doğrulama. Kazanç: Redis'te en çok kişi sayısı kadar kayıt durur; süreç belleğinin bugünkü biçimiyle aynıdır. Bedel: iki süreç aynı anda farklı sürümleri yazarsa son yazan kalır; sonraki okuma ıska olur ve bir derleme fazladan yapılır, yanlış yetki oluşmaz.
- **B — Sürümler anahtarın içinde.** Kazanç: yazma yarışı yoktur. Bedel: genel sürüm her arttığında bütün kişilerin eski anahtarları ömürleri dolana kadar bellekte kalır.

### Kaydın bütünlüğü
- **A — İmzalı kayıt (HMAC).** Değerin yanında, ortam değişkenindeki bir sırla üretilen imza durur; imzası tutmayan kayıt ıska sayılır. Kazanç: Redis'e yazabilen biri yetki veremez. Bedel: yönetilecek yeni bir sır; sır değişince bütün kayıtlar bir kez ıska olur. Emsal: BADI'de saklanan kayıt bütünlük imzası taşır (KR-010 "Bağlam").
- **B — Redis güvenilir sayılır.** Koruma ağ sınırı ve Redis parolasıdır. Kazanç: sır ve imza kodu yok. Bedel: Redis'e yazma erişimi olan her şey yetki yükseltebilir.
- Seçilmedi; açık uç 2.

## Hata modları
| Ne bozulur | Nasıl fark edilir | Ne kadar yayılır | Ne yapılır |
|---|---|---|---|
| Redis yok ya da bağlantı kopuk | Redis hatası sayacı artar | Her süreç belleği ıskası bir hata alır, istek veritabanından derlenir | Komut kuyruğa alınmaz, hemen hata verir; istek düşmez |
| Redis yavaş | Hata sayacı ve istek süresi | Her ıska en çok süre sınırı kadar bekler | Süre sınırı (öneri 50 ms); devre kesici ilk dilimde yok (KU-005), sayaç gerektirirse eklenir |
| Kayıt bayat | Damga uymaz | Yok: kayıt kullanılmaz | Veritabanından derlenir, üstüne yazılır |
| Kayıt bozuk ya da eski biçimde | Şema doğrulaması kalır | Yok: ıska sayılır | Biçim değişince anahtardaki biçim sürümü artar |
| Veritabanı yedekten geri yüklendi | Kendiliğinden fark edilmez | Sürüm sayaçları geri sarar; sonradan aynı sayıya farklı içerikle ulaşılırsa Redis'teki eski içerik aynı damgayla durur ve **yanlış yetki** kullanılır | KR-010'un yordamı: geri yüklemede yetki kayıtları silinir. Bu bir insan adımıdır; kayıt ömrü (1 saat) pencereyi daraltır ama kapatmaz. Açık uç 3 |
| Redis'e yazabilen biri kaydı değiştirdi | İmza varsa imza tutmaz; yoksa fark edilmez | İmzasız: o kişinin yetkisi, damga tuttuğu sürece | Açık uç 2 |
| Unutulan kişinin kaydı | — | Kayıt ad ya da telefon taşımaz; kişi ve üyelik kimlikleri ile kuralları taşır | Kişinin sürümü arttığı için kullanılmaz; ömrü dolunca silinir (AK-4) |

## Aşamalar
(1) Bağlantı, ayar ve üç sayaç · (2) `YetkiBellegi`'nin arkasına Redis okuma ve yazma yolu · (3) Ölçüm betiğine Redis'li ilk istek ve dalga senaryosu · (4) Geri yükleme temizliği (yordam ya da komut; açık uç 3). Ayar verilmedikçe katman yoktur: geri dönüş `REDIS_ADRESI`'ni kaldırmaktır, saklı veri değişmez.

## Doğrulama
- İki ayrı bellek örneği (iki süreci temsilen): biri derler; öbürünün aynı kişi için ilk çağrısında yetki verisi sorgusu sayısı 0'dır ve derlenen yetki birincininkiyle aynıdır.
- Kişinin ya da genel sürüm artınca Redis'teki kayıt kullanılmaz; istek veritabanından derler ve kaydın üstüne yazar.
- Redis kapalıyken ve komut süre sınırını aşarken istek başarıyla biter; hata sayacı artar; günlükte hata metni yoktur.
- Bozuk ve eski biçimli kayıt ıska sayılır.
- İmza seçilirse: değeri değiştirilmiş kayıt reddedilir.
- `REDIS_ADRESI` yokken hiçbir Redis bağlantısı açılmaz ve var olan testler değişmeden geçer.
- Ölçüm: aynı betikte Redis isabetli ilk isteğin ortancası ve yüzde 95'i, Redis'li dalganın toplam süresi ve bir kaydın bayt boyutu; sonuç bu kayda yazılır. Kazanç ölçülen derleme süresinden küçük çıkarsa (isabet, veritabanından derlemeden hızlı değilse) katman kurulmaz.

### Ajan kararları
- AK-1 Redis'te ham satırlar saklanır, derlenmiş kurallar değil: derleyici değişince kayıt bayatlamaz ve dağıtım sırasında iki kod sürümü aynı kaydı kullanabilir; bedeli isabette derlemenin işlemci payıdır.
- AK-2 Kişi başına tek anahtar vardır ve damga değerin içindedir: Redis'teki kayıt sayısı kişi sayısıyla sınırlı kalır; yazma yarışı yalnız fazladan bir derlemeye yol açar.
- AK-3 Katman `REDIS_ADRESI` verilmedikçe yoktur ve hazır olma ucu Redis'i saymaz: Redis bu uygulamada hızlandırıcıdır, doğruluk kaynağı değildir; yokluğu uygulamayı durdurmamalıdır.
- AK-4 Unutmada kişinin Redis kaydı ayrıca silinmez: kişinin sürümü arttığı için kayıt kullanılamaz ve ömrü dolunca düşer; kayıt ad ya da telefon taşımaz.
- AK-5 Sayılar varsayımdır: komut süre sınırı 50 ms ve kayıt ömrü 1 saat ölçüme dayanmaz; ikisi de adlandırılmış sabittir ve ilk ölçümle düzeltilir.
- AK-6 Devre kesici ilk dilimde yazılmaz: süre sınırı ve hata sayacı yeterli sayıldı (KU-005); sayaç sürekli hata gösterirse eklenir.

## Açık uçlar
- AU-1: Canlıda arka yüz kaç süreç olarak koşacak ve ne sıklıkla yeniden başlayacak? Redis katmanının kazancı buna bağlıdır: tek süreçte kazanç yalnız yeniden başlatmadadır (kişi başına ilk istekte yaklaşık 3 ms ve altı sorgu); çok süreçte genel sürümün her artışında (süreç sayısı - 1) x etkin kişi x 6 sorgu kazanılır. Cevap, katmanı kurmak ile kurmayıp KR-010 Seçim 23'ü düzeltmek arasındaki tercihi belirler.
- AU-2: Redis'teki yetki kaydı bütünlük imzası (HMAC, ortam değişkenindeki sırla) taşısın mı, yoksa Redis güvenilir mi sayılsın (koruma: ağ sınırı ve Redis parolası)? İmzasız kayıtta Redis'e yazabilen biri, damga tuttuğu sürece bir kişinin yetkisini değiştirebilir; imza yönetilecek yeni bir sır getirir.
- AU-3: Veritabanı yedekten geri yüklenince Redis'teki yetki kayıtlarının silinmesi yazılı bir yordam maddesi olarak mı kalsın, yoksa bunu yapan bir komut mu yazılsın? Silinmezse geri saran sürüm sayaçları sonradan aynı sayıya ulaştığında eski içerik aynı damgayla kullanılır (yanlış yetki); kayıt ömrü pencereyi daraltır ama kapatmaz.
