---
kimlik: TS-011
tur: tasarim
durum: taslak
surum: 1
baslik: Canlı öncesi arka yüz: gözlem, bakım, adres güveni ve kimliğin eksik uçları
agirlik: cift-yonlu
tarih: 2026-11-29
---
Arka yüzün canlıya çıkmadan önce eksik kalan parçaları tek kayıtta toplanır: hazır olma ucu ve ölçülerin dışarı çıkması, günlük biçimi, iz kayıtlarının saklama süresi, eksik dizinler, istemci adresinin güvenilir okunması, kapıdan önce süzgeçsiz okumaların kapatılması ve kimliğin karara bağlanmış ama kurulmamış iki ucu (giriş bilgisini değiştirme, unutma). Bu kayıt taslaktır: seçimleri kullanıcı 2026-11-29'da soru penceresinde yaptı; ayrıntılar ajan kararıdır ve kabulde teyit bekler.

## Sorun
Kullanıcı (2026-11-29): canlıya alınacağı zaman gereken her şeyin, en azından arka yüzde, kurulması; kapsam sorusuna cevabı "Hepsi".

Ölçülenler (2026-11-29; bir keşif oturumunun dökümü, ana oturum adı geçen her dosyaya kendisi baktı):
- Sağlık ucu sabit cevap verir (`backend/src/shared/observability/health/health.controller.ts`: `GET /health` → `{status:'ok'}`); veritabanına bakmaz, hazır olma ucu yoktur.
- Aktarıcıların ölçüleri hesaplanır ama hiçbir yerden okunmaz (`olculer()`: `backend/src/shared/messaging/infrastructure/olay/olay-aktarici.ts`, `backend/src/shared/observability/iz/iz-aktarici.ts`); kuyruğun başarısız iş sayısı da öyledir (`basarisizSayisi`: `backend/src/shared/messaging/infrastructure/kuyruk/bullmq-is-kuyrugu.ts`).
- Günlük çatının okunur metin biçimindedir.
- İz veritabanındaki kayıtlar (değişiklik, erişim, ret) hiç silinmez; KR-013 "saklama süresi proje ayarıdır; ayar verilmemişse temizlik yapılmaz" der, ayarı okuyan kod yoktur.
- Altı yabancı anahtar kolonunda tek başına dizin yoktur: `uyelik.grup_id`, `uyelik.rol_id`, `yetenek.rol_id`, `yetenek.izin_id`, `yetenek.yerine_gectigi_id`, `parola_baglantisi.olusturan_id` (2026-11-27 denetimi).
- Aracı katman istemci adresini `x-forwarded-for` başlığının İLK değerinden okur (`frontend/src/shared/backend/istek.ts`); o değeri istemci kendisi yazabilir. Arka yüz bütün ağ arayüzlerini dinler (`backend/src/main.ts`).
- Teşhis ucu ret kayıtlarını, grup silme, taşıma ve oluşturma ile üyelik verme işleyicileri hedef kaydı yetki kapısından önce süzgeçsiz okur (2026-11-27 denetimi); bugün bu işleri yalnız SuperAdmin çağırabilir.
- `Kullanici:giris_bilgisini_degistir` ve `Kullanici:unut` izinleri katalogdadır, uçları yoktur. Kuralları TS-002'de yazılıdır (değişmez 4, 15, 16, 17, 19; kullanıcının durum geçişi); kapatılma nedenleri `giris_bilgisi_degisti` ve `unutma` tanımlıdır.
- Zaten kurulu olanlar (döküm yanlış saymıştı): aracı katman sırrının uzunluğu açılışta denetlenir; derlenmiş yetki süreç belleğinde sürüm damgasıyla saklanır.

- Kapsam dışı: olay yolunun sertleştirilmesi ve yetki önbelleğinin Redis katmanı (ayrı tasarım); iz veritabanındaki eski değişiklik kayıtlarının unutma için taranması (açık uç); ön yüz ekranları (ayrı iş).
- Başarının ölçüsü: aşağıdaki "Doğrulama" maddelerinin her biri testle gösterilir.

## Kısıtlar
- Kesin kurallar ve katman kuralları geçerlidir; yeni uçlar işaret, şema ve yapı denetimlerinden geçer (KU-009 … KU-013, KU-021; yapı denetiminin maddeleri).
- TS-010 kurulduktan sonra sağlık ucu dışındaki her istek aracı katmanın imzasını ister; imzasız çağrılabilen uçların listesi tek yerdedir. Yeni imzasız uç o listeye girer.
- Günlüğe kişisel veri ve hata metni yazılmaz (KR-013 Seçim 1 ve 9). Ölçüler kişisel veri taşımaz.
- Yeni çalışma anı bağımlılığı eklenmez (ölçü kitaplığı, günlük kitaplığı dahil).

## Yapı
Kullanıcının seçimleri adıyla, ayrıntılar ajan kararı olarak yazılıdır.

**A. Gözlem**

1. **Hazır olma ucu.** `GET /health` canlılık olarak sabit kalır. Yeni `GET /health/ready` asıl ve iz veritabanına birer sorgu atar; ikisi de cevap veriyorsa 200, değilse 503 döner ve gövde hangi bağımlılığın hazır olmadığını adıyla söyler (bağlantı ayrıntısı ve hata metni taşımaz). İmzasız çağrılabilen uçlar listesindedir (AK-1).
2. **Ölçü ucu** (kullanıcı: "Prometheus biçiminde ölçü ucu"). `GET /metrics` düz metin, Prometheus sergileme biçiminde döner; kitaplık eklenmez, satırlar elle yazılır. Taşıdıkları: olay ve iz aktarıcısının ölçüleri (en eski denenmemiş notun yaşı, denenmiş bekleyen sayısı, iz için karantinadaki sayı), her kuyruğun başarısız iş sayısı, sürecin çalışma süresi. İmzasız çağrılabilen uçlar listesindedir; arka yüz dışarıya kapalı olduğu için yalnız iç ağdan okunur. Genel hız sınırında sayılmaz (sağlık uçları gibi) (AK-2).
3. **Günlük biçimi** (kullanıcı: "Ortam değişkeniyle JSON"). `GUNLUK_BICIMI=json` verilirse günlük satır başına JSON yazılır (çatının kendi desteği); verilmezse bugünkü okunur biçim kalır; başka değer açılışta hatadır (AK-3).

**B. Bakım**

4. **İz kayıtlarının saklama süresi.** `IZ_SAKLAMA_GUN` verilirse iz veritabanındaki değişiklik ve erişim (bağlı satırlarıyla) kayıtlarından o günden eski olanlar dönemsel silinir; verilmezse temizlik yapılmaz (KR-013'ün teyitli önerisi). Ret kayıtları silinmez: kullanıcının kabul edilmiş kararı "Süresiz, her ret ayrı satır"dır (TS-008 kapanan açık uç 31). İlk yazımda ret kayıtları da kapsamdaydı; EP-020 GV-193 incelemesi çelişkiyi yakaladı ve 2026-11-29'da düzeltildi. Temizlik sorguları dizinden yürüsün diye iki tabloya oluşma zamanı dizini eklenir. Değer pozitif tam sayıdır; başka değer açılışta hatadır. Temizlik var olan döngü kalıbıyla, partiler hâlinde yapılır (AK-4).
5. **Dizinler** (kullanıcı: "Şimdi ekle"). Altı yabancı anahtar kolonuna tek göçle birer dizin eklenir; adları adlandırma kuralına uyar.

**C. Adres güveni** (kullanıcı: "Ayarla, varsayılan tek vekil")

6. **Aracı katman.** İstemci adresi `x-forwarded-for` başlığının sondan `GUVENILEN_VEKIL_SAYISI`'ncı değeridir (varsayılan 1: önde tek ters vekil; sondan birinci değer onun yazdığıdır). Başlık o kadar değer taşımıyorsa adres boş sayılır ve arka yüz bugünkü "adres yok" davranışını gösterir. Değer pozitif tam sayıdır; başka değer açık hatadır (AK-5).
7. **Arka yüz.** Dinlenen adres `DINLENEN_ADRES` ortam değişkeninden gelir; verilmezse bugünkü gibi bütün arayüzler dinlenir (AK-6).

**D. Kimlik**

8. **Kapıdan önce süzgeçsiz okuma** (kullanıcı: "Şimdi düzelt"). Teşhis ucunun ret kaydı okuması ile grup silme, taşıma ve oluşturma ve üyelik verme işleyicilerinin hedef kaydı okuması kişinin okuma süzgecinden geçer; kişinin göremediği kayıt, var olmayan kayıtla birebir aynı cevabı alır (yola göre "bulunamadı" ya da "çakışma"; ilk yazımdaki "bulunamadı" cümlesi EP-020 GV-194 incelemesiyle düzeltildi). Aynı türden öbür okumalar da kapsamdadır: yetenek oluşturma, rol adını değiştirme ve üyelik kaldırma işleyicilerinin kapıdan önceki okumaları (işçinin ve inceleyicinin bulduğu yerler). SuperAdmin'in davranışı değişmez.
9. **Giriş bilgisini değiştirme ucu.** İzin `Kullanici:giris_bilgisini_degistir`. Bugün yalnız kullanıcı adını değiştirir; telefonu kabul etmez: telefonun yazım kanonu kararlaştırılmadı (TS-002: "kararlaştırılana kadar komut telefon kabul etmez"; açık uç 3; ilk yazımda telefon da vardı, EP-020 GV-195 incelemesiyle düzeltildi). Eski adla başlamış bir giriş, ad değiştikten sonra oturum açamaz: giriş kesinleşirken kişinin kilidi altında girişte kullanılan adın hâlâ o kişiye ait olduğuna bakılır (KR-009 Kural 12 eki: kapatmayla yarışan giriş oturum bırakmaz). Kuralları TS-002'dedir: tekillik (değişmez 15), sistem aktörü hedef olamaz (16), kişi açık yöntemlerin hiçbirinin giriş bilgisi olmadan bırakılmaz (19), SuperAdmin koruması (KR-008 Seçim 47), kilit sırası (KR-009 Kural 12 eki). Değişiklik kişinin bütün oturumlarını `giris_bilgisi_degisti` nedeniyle kapatır ve yetki sürümünü artırır (AK-7). Yol ve gövde var olan kullanıcı uçlarının kalıbına uyar.
10. **Unutma ucu** (kullanıcı: "Temel mekanizma, iz kayıtları açık uç"). İzin `Kullanici:unut`. Kullanıcı adı ve telefon boşaltılır, görünen ad kişiye geri götürmeyen sabit bir değerle değiştirilir, `unutulma_zamani` yazılır, parola sırrı ve bekleyen parola bağlantıları silinir, bütün oturumlar `unutma` nedeniyle kapanır, üyelikler kaldırılır. Unutulan kişi yeniden açılamaz (değişmez 17); sistem aktörü ve son SuperAdmin unutulamaz (değişmez 4 ve 16). Unutmanın kendi değişiklik kaydı eski değerleri taşımaz. İşle aynı işlemde yalnız kullanıcı kimliğini taşıyan `kullanici.unutuldu` olayı (sürüm 1) outbox'a yazılır (KR-012 Seçim 4, Kural 1 ve 2). Tüketicisi henüz yoktur: kişisel veri tutan başka feature gelince dinler (AK-8).

## Seçenekler
### Ölçülerin çıkışı
- A (seçildi) — Prometheus biçiminde uç. Kazanç: her izleme aracı okur, alarm kurulur. Bedel: iç ağdaki herkes sayıları görür.
- B — Teşhis ekranında, yalnız SuperAdmin. Bedel: alarm kurulamaz.
- C — İkisi de.
### Adres güveni
- A (seçildi) — Vekil sayısı ayardır, varsayılan 1. Bedel: önde vekil yokken varsayılanla çalışan kurulumda adres istemcinin yazdığı son değerdir; canlıda önde vekil olması varsayılır.
- B — Değişken zorunlu. Bedel: yerel kurulumda da verilmesi gerekir.
- C — Canlı ortam belli olunca.
### Unutma ve iz kayıtları
- A (seçildi) — Temel mekanizma; önceki iz kayıtlarının taranması açık uç. Bedel: iz veritabanında kişinin eski değerleri saklama süresi dolana kadar durur.
- B — İz kayıtları da taranıp değiştirilsin. Bedel: iz kaydı değiştirilemez olmaktan çıkar.

## Aşamalar
(1) Gözlem (A1–A3) · (2) Bakım (B4–B5) · (3) Adres güveni (C6–C7) · (4) Süzgeçsiz okumalar (D8) · (5) Giriş bilgisini değiştirme (D9) · (6) Unutma (D10). İlk üçü ortak koda, son üçü kimlik feature'ına dokunur; sıra TS-010'dan sonradır, çünkü imzasız uç listesi ve hata kodları onunla gelir.

## Doğrulama
- Hazır olma: asıl ya da iz veritabanı cevap vermezken `GET /health/ready` 503 ve o bağımlılığın adını döner; ikisi de ayaktayken 200; `GET /health` her iki durumda 200.
- Ölçü ucu: çıktı Prometheus sergileme biçimindedir (satır satır sınanır); karantinaya alınmış bir iz notu ve başarısız bir iş sayılarda görünür; uç imzasız çağrılır ve hız sınırında sayılmaz.
- Günlük: `GUNLUK_BICIMI=json` ile her satır geçerli JSON'dur; geçersiz değerle uygulama açılmaz.
- Saklama: `IZ_SAKLAMA_GUN` verilince eski değişiklik ve erişim kayıtları silinir, yeniler kalır; ret kayıtları hiçbir durumda silinmez; değişken verilmeyince hiçbir kayıt silinmez.
- Dizinler: göçten sonra altı dizin vardır ve adlandırma testi geçer.
- Adres: iki değerli başlıkta varsayılanla sondaki değer, sayı 2 iken sondan ikinci değer okunur; istemcinin başa yazdığı değer hiçbir ayarda adres olmaz.
- Süzgeç: yalnız kendi grubunu görebilen ve ilgili izni taşıyan kişi, göremediği gruba silme, taşıma ya da üyelik verme istediğinde "bulunamadı" alır ve cevap, var olmayan kayıttakiyle aynıdır.
- Giriş bilgisi: değişiklikten sonra kişinin oturumları kapanır; tekillik, sistem aktörü, SuperAdmin koruması ve "giriş bilgisiz bırakmama" kuralları testle gösterilir.
- Unutma: uçtan sonra kişinin satırında kişisel alan kalmaz, kişi giremez ve yeniden açılamaz; outbox'ta yalnız kimliği taşıyan olay vardır; değişiklik kaydı eski değeri taşımaz; son SuperAdmin ve sistem aktörü unutulamaz.

**Kurulum durumu (2026-11-29).** Altı aşamanın altısı da EP-020 ile kuruldu (GV-192 gözlem; GV-193 bakım ve adres güveni; GV-194 süzgeçsiz okumalar; GV-195 giriş bilgisi ve unutma); her görev ayrı bir oturumda incelendi ve yukarıdaki maddeler e2e testleriyle gösterildi. Ölçülmeyenler: gerçek bir Prometheus toplayıcısıyla kazıma; saklama temizliğinin ve ölçülerin gerçek yük altındaki davranışı; kilit sırasının giriş bilgisi ile üyelik verme dışındaki eşzamanlı çiftleri. Ayrıntı: `docs/rapor/2026-11-29-canli-oncesi-arka-yuz-olay-yolunun-tabani-ve-kullanici-ayrin.md`.

### Ajan kararları
- AK-1 Hazır olma ucunun yolu `GET /health/ready`, canlılık `GET /health` olarak kalır: yerel deneme betiği ve sunucu tarafı kapı bugün `/health` çağırır; yol değişmez. Hazır olma yalnız iki veritabanına bakar: çalışan kod Redis kullanmaz (kuyruk PostgreSQL'dedir).
- AK-2 Ölçü ucunun yolu `GET /metrics` (toplayıcıların varsayılan yolu). Ölçü adları `dextra_` önekiyle başlar ve Türkçedir; birim eki Prometheus geleneğindeki gibi sonda durur (örnek: `dextra_outbox_iz_karantinadaki_not`, `dextra_outbox_olay_en_eski_denenmemis_yas_saniye`). Ad listesi uygulamada kesinleşir ve bitiş kaydına yazılır. Uç genel hız sınırında sayılmaz ve imza istemez; bunun bedeli iç ağdaki herkesin sayıları görebilmesidir.
- AK-3 Günlük ayarının adı `GUNLUK_BICIMI`, değerleri `json` ve `metin`; verilmezse `metin`.
- AK-4 Saklama ayarının adı `IZ_SAKLAMA_GUN`; değişiklik ve erişim kayıtlarına aynı süre uygulanır (tür başına ayrı süre istenmedi); ret kayıtları kapsam dışıdır (TS-008 kapanan açık uç 31). Silme, kayıtların oluşma zamanına göre yapılır. Değer en çok 36500 gündür (yüz yıl); daha büyüğü açılışta hatadır (veritabanında zaman taşması yerine açık hata).
- AK-5 Vekil sayısı ayarının adı `GUVENILEN_VEKIL_SAYISI`, varsayılanı 1. Başlık yeterli değer taşımıyorsa adres boş sayılır: eksik başlıkta istemcinin yazdığı değere düşmek, ayarın amacını boşa çıkarırdı.
- AK-6 Dinlenen adres ayarının adı `DINLENEN_ADRES`; varsayılanı bugünkü davranıştır (bütün arayüzler), çünkü kapsayıcı içinde yalnız yerel arayüzü dinleyen süreç dışarıdan ulaşılamaz olur.
- AK-7 Giriş bilgisi değişince kişinin bütün oturumları kapanır ve yetki sürümü artar: kapatılma nedeni bunun için tanımlanmıştı; değişen giriş bilgisiyle açık kalan oturum, hesabı devralan kişinin eski sahibini içeride bırakmasına yol açardı.
- AK-10 (2026-11-29; EP-020 GV-195'in ikinci incelemesi) Kişinin bugünkü adıyla gelen giriş bilgisi isteği etkisizdir: hiçbir şeyi değiştirmez, oturum kapatmaz, bekleyen bağlantıyı silmez ve başarı cevabını verir (ekran alanı değiştirmeden kaydederse kişi her yerden çıkmasın). Üyelik verme, üyelik satırını eklemeden ÖNCE kişinin satırını kilitler (kilit sırası: kişi önce; KR-009 Kural 12 eki): eklemeyi önce yapmak kişide zayıf bir kilit bırakıyor ve eşzamanlı giriş bilgisi değişikliğiyle kilitlenme döngüsü doğuruyordu (veri bozulmuyor, istek 503 alıyordu).
- AK-9 (2026-11-29; EP-020 GV-195 incelemesi) Unutma, TS-002'deki "unutma isteğinde kimliğin temizledikleri" listesinin tamamını uygular; o listenin teyide sunulmamış genişletmesi dahil: kişinin `oturum_sirri` satırları silinir ve bütün oturum satırlarındaki adres ile tarayıcı bilgisi sabit bir değerle değiştirilir. Gerekçe: ikisi de kişisel veridir; unutulan kişinin satırlarında kalmamalıdır. Kullanılmış parola bağlantısı satırı kalır (kişisel değer taşımaz); kullanılmamış olanlar silinir.
- AK-8 Unutmada üyelikler kaldırılır ve görünen ad sabit bir değerle ("Unutulmuş kullanıcı") değiştirilir; kullanıcı adı ve telefon boşaltılır (TS-002 değişmez 15). Olayın adı `kullanici.unutuldu`, sürümü 1, gövdesi yalnız kullanıcı kimliği. Kişinin yazan olarak göründüğü eski kayıtlar kimliğiyle durur; kimlik kişiye geri götürmez, çünkü satırında kişisel alan kalmaz.

## Açık uçlar
- AU-1: Unutulan kişinin iz veritabanındaki ESKİ değişiklik kayıtlarında duran kişisel değerler ne olacak (taranıp değiştirilsin mi, saklama süresine mi bırakılsın)? Hukuki değerlendirme projeye aittir (KR-012 "Açık"; kullanıcı 2026-11-29: açık uç olarak kalsın).
- AU-2: Ret kayıtları saklama süresine dahil edilsin mi? Bugün süresiz saklanır (TS-008 kapanan açık uç 31; orada 'erişim ve değişiklik kaydının saklama süresiyle birlikte sonra karara bağlanabilir' denmişti). Saklama süresi artık kuruldu; ret kayıtları kapsam dışında bırakıldı.
- AU-3: Telefonun yazım kanonu ne olsun (ör. E.164: + ve ülke koduyla 8-15 hane)? Kararlaştırılana kadar kullanıcı açma ve giriş bilgisini değiştirme telefon kabul etmez (TS-002; KR-009 Seçim 10'un açığı). Kodla giriş yazılmadan önce gerekir.
