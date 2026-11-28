---
kimlik: KR-014
tur: karar
durum: taslak
surum: 1
baslik: Frontend kanondaki kurallarla kurulur; doğrulama iki tarafta da Zod'dur ve form taslağı saklanmaz
agirlik: tek-yonlu
tip: mimari
tarih: 2026-11-24
baglam: TS-001
---
Web arayüzü için kanonun frontend kuralları alınır ve adıyla sayılan yerlerde sapılır: doğrulama iki tarafta ayrı dosyalarda ama ikisinde de Zod ile yazılır, form taslağı tarayıcıda saklanmaz, tarih ile para biçimi tek yardımcıda sabittir, kanondaki istemci kitaplıkları ancak onları gerektiren ekranla kurulur, hata sayfa içinde tek kalıpla gösterilir ve adlar Türkçedir; iki tarafın kuralı aynı dilde olur ve tarayıcıya az kod gider, karşılığında backend kanondaki doğrulama aracından ayrılır, yarıda kalan form baştan doldurulur ve anlık alan doğrulaması ile bildirim yoktur.

> 2026-11-28 notu: bu taslak yazıldığında web dilimi yoktu; bugün vardır (19 sayfa, 12 form) ve 2026-11-27 kod tabanı denetimi kodu bu taslağa ve kanona karşı okudu. Seçim 4–10 o denetimin gündeminden kullanıcının verdiği cevaplardır. "Kabulden önce kapanması gerekenler" tablosundaki açık bulgular bu notla kapanmış sayılmaz.

> Bu taslak kullanıcının 2026-11-24 seçimlerinden derlendi; metni ajan yazdı. Kanonun frontend belgesinin (`kb/_gelen/IRON_RULES_FRONTEND.md`) yalnız kural listesi (satır 5–81) ve üç bölümü (9b, FE-FORM-06, 13) okundu; öbür bölümler kurala çevrilirken okunacak. Ağırlık ilk yazımda çift yönlüydü; 2026-11-28'de tek yönlüye çekildi (kullanıcı; bulgu 9): Seçim 1 ve 11 her ucun, komutun ve şemanın yazım biçimini bağlar. O gün bağımsız inceleme yapılmamıştı ve kod yoktu; inceleme aynı gün yapıldı (aşağıdaki tablo), kod sonradan yazıldı.

## Bağlam
- Kullanıcı kanonun tamamını uygun buldu (2026-11-21); kanonda yaklaşık 70 frontend kuralı vardır: derleyici sıkılığı, sunucu ve istemci sınırı, Server Action, durum yönetimi, form, erişilebilirlik, performans, dosya düzeni, hook, yetki, iz, yönlendirme, tarih ve para.
- Frontend'e başka kararlardan gelenler: tarayıcı backend'e yalnız aracı katmandan ulaşır, çerez yalnız aracı katmanda yaşar, yenileme istek girişinde yapılır, adres bilgisi imzalanır, mobil de aracı katmandan geçer (KR-009); ekran yetki kurallarını CASL ile değerlendirir ve `<Can>` bileşeniyle sorar, son sözü sunucu söyler (KR-010 Seçim 37 ve 38); teknik günlüğe kişisel veri yazılmaz (KR-013); izleme araçları ilk dilimde kurulmaz (TS-001).
- Kanon doğrulamayı iki ayrı araçla ister ve karıştırmayı yasaklar: frontend'de Zod, backend'de komut sınıfı üzerinde class-validator (`IRON_RULES_SHARED.md` VAL-01, VAL-02; `IRON_RULES_FRONTEND.md` FORM-04).
- NestJS 12 belgesi (okundu 2026-11-24; "Validation" ve "Controllers" bölümleri): şemayla doğrulama çatının kendi parçasıdır (`StandardSchemaValidationPipe`, çekirdek paketten gelir) ve Zod örnekleriyle anlatılır; şema `@Body`, `@Query` ve `@Param` parametrelerine verilir, parametrenin tipi şemadan türer, hata biçimi özelleştirilebilir. Belgedeki uyarı: genel doğrulayıcı yalnız şema bildiren parametreyi doğrular, şemasız parametreyi olduğu gibi geçirir. Bu depoda denenmedi.
- Kullanıcının 2026-11-17 talimatı: ajan kişisel veriyi gizleme işini kendiliğinden eklemez, sorar.

## Ölçütler
Metin ajanındır (2026-11-28; kullanıcının "bölümleri ajan yazsın" seçimi); teyidi kabuldedir.

1. Doğrulanmadan geçen girdi. Ölçü: arka yüzde şema taşımayan gövde, sorgu ya da yol parametresi sayısı. Hedef: 0. Bugün (2026-11-28, arama): controller dosyalarındaki 45 gövde, sorgu ve yol parametresinin 45'i şema taşır; başlıkların tamamını alan iki `@Headers()` parametresi şemasızdır (oturum controller'ı) ve ölçünün dışındadır. Denetimi yapı denetiminin `u` maddesidir (DN-002; EP-018 GV-186): sınanan parametre 45, ihlal 0.
2. Yetki kararında ayrışma. Ölçü: ortak eşlik verisinde sunucu ile ekranın farklı karar verdiği durum sayısı. Hedef: 0. Bugün (2026-11-28): 14 durumda 0; iki tarafın testi sunucu tarafı kapıda geçiyor.
3. Tarayıcıda kalan form verisi. Ölçü: test dışı kaynakta kalıcı depoya (`localStorage`, `sessionStorage`, `indexedDB`) yazan çağrı sayısı. Hedef: 0. Bugün (2026-11-28, arama): 0. Lint yasağı yoktur; ölçü aramayla alınır.
4. Yardımcı dışında biçimleme. Ölçü: `src/shared/bicim` dışındaki tarih ve sayı biçimleme çağrısı. Hedef: 0. Denetimi lint'tedir (`no-restricted-properties`; DN-003).
5. Form ile sunucunun ayrışması. Ölçü: ekranın geçirdiği ama sunucunun doğrulamada reddettiği gönderim sayısı. Hedef yazılmadı: ölçen araç yoktur (canlıda günlükten sayılabilir; canlı ortam yok).

## Seçenekler
### Doğrulamanın yazıldığı yer
- A — İki ayrı kaynak, iki ayrı araç (kanon): frontend'de Zod, backend'de class-validator.
- B — Tek ortak şema: bir kez yazılır, iki taraf da kullanır; yüzeyler arasında ortak paket ister ve mobil ayrı çalışma alanında olduğu için ona ayrıca taşınır.
- C — İki ayrı dosya, aynı dil (seçildi): frontend'de de backend'de de Zod; ortak paket yoktur.
### Form taslağının tarayıcıda saklanması
- A — Kişisel alanlar hariç saklanır (kanon): "hangi alan kişisel" işareti gerektirir.
- B — Saklanmaz (seçildi).
- C — Her şey saklanır: ortak bilgisayarda kişisel veri sonraki kişiye görünür.
### Tarih ve para biçimi
- A — Sabit: Türkçe, İstanbul saati, Türk lirası (seçildi; kanondan daraltıldı: kanon aynı yardımcıda dolar biçimini de verir, o alınmadı). Alınan araç tarayıcının ve Node'un kendi `Intl` biçimleyicisidir (`tr-TR`, `Europe/Istanbul`; `frontend/src/shared/bicim/bicim.ts`); kanonun tarih kuralının başlığı ile örneği farklı araç söyler, ikisi de alınmadı. Paranın kuruş cinsinden tam sayı geldiği varsayımdır: kanondaki MNY-01 arka yüzde alınınca geçerli olur; bugün para alanı taşıyan model yoktur.
- B — Proje ayarı.
- C — Kullanıcı başına tercih.

## Seçim
Kullanıcı seçimleri (2026-11-24):
1. Doğrulama frontend'de ve backend'de ayrı dosyalarda, ikisinde de Zod ile yazılır; ortak paket yoktur ve son sözü sunucu söyler. Ajanın önerisi kanondaki iki ayrı araçtı; kullanıcı aynı dili seçti, sonra "a daha mı güvenli" diye sordu ve belge doğrulamasının ardından seçimini yineledi ("c kalsın"). Kanondan sapmadır (VAL-02). Komut uçta, şemadan çıkan veri ve isteği yapanın kimliğiyle açıkça kurulur.
2. Form taslağı tarayıcıda saklanmaz; ihtiyaç duyan proje ekler. Ajan bunu kendiliğinden almadı, sordu.
3. Tarih Türkçe ve İstanbul saatiyle, para Türk lirası olarak ve kuruş cinsinden tam sayıdan gösterilir; ekranlar kendi başına biçimlemez, ortak koddaki tek yardımcıyı çağırır.

Kullanıcı seçimleri (2026-11-28; kod tabanı denetiminden sonra, soru penceresi; denetimin dökümü `docs/rapor/2026-11-27-kod-tabani-denetimi-ve-karar-gerektirmeyen-duzeltmeler-ep-01.md` 9. bölüm D):
4. Kanondaki dört istemci kitaplığı (TanStack Query, nuqs, zustand, react-hook-form) şimdi kurulmaz; her biri onu gerektiren ilk ekranla gelir (cevap: "Gerektiren ilk ekranla"). Bugünkü kalıp sürer: veri sunucu bileşeninde okunur, değiştiren iş Server Action'dır, adres durumu `searchParams` ve Zod ile okunur, doğrulama sunucudadır (ölçüm, 2026-11-28: 19 sayfa, 12 form, 7 Server Action dosyası). Kanondan sapmadır (STATE-01, STATE-02, STATE-04, FORM-02, SA-04). Reddedilenler: yalnız form kitaplığını şimdi kurmak (12 formun çevirisi; formlar betik ister); dördünü de şimdi kurup ekranları çevirmek (ölçülmüş ihtiyaç yok).
5. Hata ve sonuç sayfanın içinde, tek kalıpla gösterilir (cevap: "Sayfa içi tek kalıp"): genel hata ve alan hatası için tek bileşen seti vardır; bildirim (toast) kitaplığı kurulmaz. Kanondan sapmadır (FTS-04'ün bildirim yarısı, FE-LOG-01'in ilk kanalı). Reddedilenler: tek kalıba ek olarak bildirim kitaplığı; bugünkü üç kalıbın kalması.
6. Bir feature'ın her konusu kendi alt klasöründedir; feature kökünde dosya durmaz (cevap: "Hepsi alt klasöre"). Atomik tasarım katmanları (atoms, molecules, organisms) kurulmaz. Kanondan sapmadır (FILE-02). Reddedilenler: taşımayla birlikte atomik tasarım (ortak arayüz klasöründe 3 dosya var); bugünkü karışık düzen.
7. Adlar Türkçe kalır (cevap: "Bugünkü adlar kalsın"): rota grupları `(acik)` ve `(panel)`, Server Action sonucu `FormDurumu`, klasör ve dosya adları. Kanondan sapmadır (FE-ROUTE-01, SA-02). Reddedilen: kanondaki adlara çevirmek.
8. Parola belirleme bağlantısının başındaki adres bir ortam değişkeninden gelir (cevap: "Ortam değişkeninden"); isteğin Origin başlığından kurulmaz. Reddedilen: Origin başlığının kalması.
9. Hata izleme aracı, isteklerin iz kimliğiyle izlenmesi ve paket boyu bütçesi canlıya çıkmadan önce kurulur, şimdi değil (cevap: "Canlıya çıkmadan önce, şimdi değil"). Kanondan ertelemedir (FE-LOG-01'in üçüncü kanalı, TRACE-01, TRACE-02, FE-PERF-09). Reddedilenler: iz kimliğini şimdi kurmak; üçünü de şimdi kurmak.
10. Üç yazım kuralı lint ile zorlanır (2026-11-27 ve 2026-11-28; `frontend/eslint.config.mjs`): tür zorlama yasaktır (`as const` serbest; test dosyaları dahil), listede sıra numarası anahtar yapılmaz, gevşek eşitlik yazılmaz.
11. Komutun biçimi bugünkü koddaki gibidir (kullanıcı, 2026-11-28; soru penceresi: "Bugünkü kod karar olsun"; bulgu 3): Zod şeması application katmanındaki komut ya da sorgu dosyasında durur; tip şemadan türer, ayrı komut sınıfı yoktur; controller şemayı parametreye verir ve doğrulanmış değeri işleyiciye olduğu gibi geçirir; isteği yapanın kimliği komuta konmaz, işleyici onu istek bağlamından okur (KU-013; yapı denetiminin `s` maddesi). Seçim 1'in son cümlesi ve TS-001 "Kanon harmanı" Ç3 ("komut isteğin biçimidir") bu maddeyle yerini bulur: komut isteğin doğrulanmış verisidir, kimlik onun parçası değildir. Ölçüm (2026-11-28): 26 komut ve 14 sorgu dosyası bu biçimdedir. Bedel: application katmanı Zod'a bağlıdır. Reddedilen: şemanın presentation'da durması ve komutun ayrı sınıf olması (her uçta eşleme kodu; bütün komutların yeniden yazımı).
12. Sunucu ile ekranın yetki eşliği işleç × kolon tipi × boş değer matrisiyle sınanır (kullanıcı, 2026-11-28; soru penceresi: "Matrisi tamamla"; bulgu 4). Bugün (ölçüm, 2026-11-28): ortak veri `backend/test/veri/yetki-eslik.json` 14 durum taşır (sekiz işleç, beşinde boş değer; kolon yasağı, öncelik, muafiyet) ve iki taraf da onu okur (`backend/test/yetki-yasak-ekran.e2e-spec.ts`, `frontend/src/shared/yetki/yetki-eslik.test.ts`); eksik olan her işlecin her kolon tipiyle (metin, sayı, tarih) denenmesidir. Tamamlanması ayrı görevdir; sunucu ile ekran bir tipte ayrışırsa yeni karar gerekir. Reddedilenler: bugünkü kapsamın yetmesi; canlı öncesine bırakmak.
13. Sunucu, şartı kurala derlerken zaman değerini tek yazıma çevirir: UTC, milisaniyeli, Z ile biten ISO yazımı (kullanıcı, 2026-11-28; soru penceresi: "Derlerken tek yazıma çevir"). Neden: Seçim 12'nin matrisi bir ayrışma buldu (EP-018 GV-187): şart dili saat dilimli zaman yazımını kabul eder; sunucu anı karşılaştırır, ekranın kitaplığı ise metni. Şart değeri kayıttan farklı yazıldığında (saat dilimli ya da milisaniyesiz) iki taraf farklı karar veriyordu: sunucunun gizlediği kayıt ve kolon ekranda açık görünüyor ya da tersi; veri sızmıyordu, son sözü sunucu söyler. Kayıtlar ekrana zaten bu tek yazımla gider; aynı genişlikteki yazımda metin sırası an sırasıyla aynıdır. Saklanan şart ve yazma yolundaki doğrulama değişmez; çeviri derleme adımındadır, böylece daha önce yazılmış satırlar da kapsanır. Bilinen sınır: veritabanı mikrosaniye tutar, ekrana giden kayıt milisaniyede kesilir; milisaniyenin altındaki farkta iki taraf yine ayrışabilir. Reddedilenler: saat dilimli yazımı yazarken reddetmek (yönetici saati kendisi çevirir; eski satırlar kapsanmaz); ekranın anı karşılaştırması (ekran kolon tiplerini bilmek zorunda kalır); ayrışmayı bilinen sınır olarak bırakmak.

Kanondan alınacak adaylar (her bölüm okunup kurala çevrilirken teyit edilir; "olduğu gibi" değil, çünkü yalnız kural listesi ve üç bölüm okundu): derleyici ve React sıkılık kuralları; sunucu ve istemci sınırı ile Server Action kuralları (sonuç tipinin adı hariç; Seçim 7); form kuralları (taslak ve form kitaplığı hariç; Seçim 2 ve 4); erişilebilirlik; performans (bütçe hariç; Seçim 9); dikey dilim dosya düzeni (atomik tasarım hariç; Seçim 6); hook kuralları; yetkinin `<Can>` ile sorulması. Okunan 9b bölümünden sapma: kanondaki örnek alan iznini tür adıyla sorar; bu depoda ekran alan iznini kayıt örneğiyle sorar (KR-010 Seçim 37; `frontend/src/shared/yetki/yetki.ts` içindeki `kaydiEtiketle`), tür düzeyinde kalan tek yer AK-4'tedir.

Açık:
- Kapandı (kullanıcı, 2026-11-28; Seçim 11): Seçim 1'in sonucu olarak komutun yeni biçimi yazılmamıştı; bugünkü kodun biçimi karardır.
- İki dosyanın eşleşmesini denetleyen bir araç yoktur; kanon bunu elle denetler. Fark gözle karşılaştırılır (bulgu 7).
- Hata izleme aracı (kanondaki üçüncü kanal) ilk dilimde kurulmaz.
- Web dilimi için kütüphanelerin ve Next.js'in sürümleri ölçülmedi.

## Kabulden önce kapanması gerekenler
Bağımsız inceleme (2026-11-24; çok oturumlu iş akışı, salt okuma): bu kararı bir oturum çürütmeye çalıştı, bulgularını ikinci bir oturum metne karşı tek tek sınadı. Hüküm: İmzalamam: KR-010 Seçim 37/38 yetenek satırının CASL kuralına nasıl derlendiğini yazmadan "birleşmez" diyor ve sunucudaki alan izni cümlesi kendi Seçim 37'siyle çelişiyor; KR-014 ise aynı gün teyit edilen "komut isteğin biçimidir" kuralını etiketsiz bir cümleyle tersine çeviriyor ve tek kazancı olan "ayrışma kolay görülür" iddiasını gösteren araç ya da sınama taşımıyor (KR-014 tek başına düzeltmelerle imzalanır; … Bulgu sayısı 12; ikinci oturumun çürütebildiği bulgu 0. "Doğrulandı" ya da "kısmen" denen bulgular aşağıdadır; ağırlıklar ikinci oturumun düzelttiği ağırlıklardır. Metinler kısaltılmıştır; hiçbir şey kodla sınanmadı. Ajan bulguları henüz tek tek işlemedi; "açık" yazan her satır bekliyor. Bu kümenin bulgularının çoğu KR-010'un Seçim 37 ve 38'i (motorun CASL'a derlenmesi ve ekran eşliği) hakkındadır; KR-010'da bu tabloya atıf vardır.

| # | Ağırlık | İlk kodlama adımını bekletir | Kullanıcı kararı ister | Bulgu | Önerilen düzeltme | Durum |
|---|---|---|---|---|---|---|
| 1 | orta | evet | hayır | Satır 68 ve Yükümlülük 14 (satır 115) veri kararında alan izninin kayıt örneğiyle sorulmasını ister; bu, CASL'in şartı sunucu belleğinde değerlendirmesidir ve aynı belgenin Yükümlülük 1'i (satır 113), Ölçüt 3'ü (satır 30) ile reddettiği B seçeneğidir (satır 46). … | Satır 68 ve 115'i "sunucuda kolon indirimi yetenek başına sorguyla yapılır; kayıt örneğiyle soru yalnız ekranda sorulur" diye yeniden yaz ve satır 71'deki "kütüphaneyle mi sorguyla mı" açığını kaldır; Seçim 37 bunu zaten bağlıyor. | kapandı (ajan tanımı, 2026-11-24; KR-010 Derleme eşlemesi): sunucuda kolon indirimi yetenek başına sorguyla, kayıt örneğiyle soru yalnız ekranda |
| 2 | orta | evet | hayır | Karar "satırlar birleştirilmez, yazma yetenek yetenek denetlenir" kısıtını yazıyor ama yetenek satırının CASL kuralına nasıl derlendiğini yazmıyor; oysa CASL aynı eylem ve türdeki kuralları "veya" ile toplar, birleşik sorgu koşulu hangi kaydı hangi yeteneğin tuttuğunu vermez, şartsız kural bütün kayıtları ve alansız kural bütün … | Seçim 38'e eşleme cümleleri ekle: bir yetenek satırı kimliğini taşıyan tek kuraldır; işareti olmayan ve içeriği boş ya da boşalmış satır derlenmez; … | kapandı (ajan tanımı; KR-010 Derleme eşlemesi): satır kimliğini taşıyan tek kurala derlenir; boşalan satır kural üretmez; iki sınama eklenecek |
| 3 | orta | hayır | evet | Seçim 1'in son cümlesi ("komut uçta, şemadan çıkan veri ve kimlikle açıkça kurulur") kullanıcı seçimleri arasında etiketsiz durur ama ajanın yan sonucudur (TS-001 satır 863) ve aynı gün teyit edilen Ç3'ü ("komut DTO'nun kendisidir", TS-001 satır 121-122; … | Kullanıcıya tek soru sor: (a) şema application'da durur, komut tipi ondan türer ve kimlik ayrı argümandır; (b) şema presentation'da, komut ayrı sınıftır ve controller eşler; (c) interceptor kalır. … | kapandı (kullanıcı, 2026-11-28: "Bugünkü kod karar olsun"; Seçim 11) |
| 4 | orta | hayır | evet | Eşlik "işleç başına sınama" ile ölçülüyor (satır 30, 114, 141), oysa ayrışma işleç × kolon tipi × boş değer × kaydın ekrana geliş biçiminde doğar; ikinci turun "tek motor" ile kapatılan 28. … | Yükümlülük 13'ü daralt: eşlik yalnız kaydın kendi, ekrana gelen kolonlarına bakan şartlar için ve ekrana giden (JSON) kayıt biçiminde ölçülür; sınama matrisi işleç × tip × boş değer olarak yazılır. … | karar verildi (kullanıcı, 2026-11-28: "Matrisi tamamla"; Seçim 12); matrisin tamamlanması görevdedir |
| 5 | hafif | hayır | evet | Kuralları ekrana veren uç yalnız adıyla var ("yetkilerim"); koşul dili, yer tutucuların çözülmüş gidip gitmediği, sürüm damgası, yenileme tetiği ve boyut yazılmamış. Kişi yalnız kendi satırlarını aldığı için başkasının yetenek satırı sızmaz; … | KR-010'a "yetkilerim" sözleşmesini yaz (koşul dili, çözülmüş yer tutucu, sürüm damgası; ekran her cevaptaki sürüm değişince kuralları yeniden çeker) ve alan adı zorunluluğunu bu karara taşı. … | kısmen (2026-11-28): kuralın biçimi ve sırası TS-008 "Ekran"da yazılıdır ve kod onu uygular; sürüm damgası ve yenileme tetiği hiçbir düğümde yazılı değildir, kod kuralları her panel isteğinde yeniden çeker; KR-010'da açık uç |
| 6 | orta | hayır | hayır | "Şemasız parametre hatadır ve makineyle denetlenir" yükümlülüğünün denetimi tanımlı değil ve Doğrulama'nın üç maddesi arasında yok; dayandığı çatı davranışı bu depoda denenmedi (satır 20). … | Yükümlülük 2'ye denetimin biçimini ve kapsamını yaz (lint mi, bütün uçları gezen sınama mı; başlık ve özel parametre dekoratörleri dahil mi) ve Doğrulama'ya ekle. … | kapandı (2026-11-28; EP-018 GV-186): yapı denetiminin `u` maddesi controller dosyalarındaki her `@Body`, `@Query` ve `@Param` parametresinde şema arar ve push kapısında koşar (DN-002); ölçüm: 45 parametre, ihlal 0. Başlık ve özel parametre dekoratörleri kapsam dışıdır (yükümlülük gövde, sorgu ve yolu sayar) |
| 7 | hafif | hayır | hayır | Karar cümlesi (satır 12) ve Olumlu satırı (52) ayrışmanın "gözle ve araçla kolay görüldüğünü" söyler; Açık satırı (47) eşleşmeyi denetleyen araç olmadığını söyler ve Doğrulama'daki tek ilgili madde (64) sunucunun reddetmesini sınar, ayrışmanın görülmesini değil: bu bir iddiadır, gösterilmiş değildir. … | Ya "araçla" iddiasını sil ve karar cümlesini "gözle karşılaştırılır" diye daralt, ya da aracı tanımlayıp Doğrulama'ya ekle (iki şemayı ortak biçime döküp karşılaştıran, yalnız sınamanın içe aktardığı sözleşme sınaması). … | kapandı (metin, 2026-11-28): "araçla" iddiası silindi; fark gözle karşılaştırılır, eşleşmeyi denetleyen araç yoktur |
| 8 | hafif | hayır | hayır | KR-009 sahte istek korumasını "frontend kümesi"ne bırakır (satır 210; TS-001 satır 319); o kümenin kararı olan KR-014 konuyu ne seçimlerinde ne açık listesinde anar, KU-010 ise kanondaki origin guard'ını çerez görmeyen ve tarayıcıya kapalı backend'de tutar: koruma şu an hiçbir düğümde sahipli değil. … | KR-014 açık listesine sahte istek korumasını ve mobil geçiş yolunu yaz ve şu sınırı şimdiden bağla: çerezden başlığa çeviri yalnız Server Action yolunda yapılır, geçiş yolu yalnız başlıkta belirteçle gelen isteği aktarır. … | açık uç (2026-11-28): sahte istek koruması TS-010 taslağında tasarlanıyor (başka dalda, gönderilmedi); önerilen sınır cümlesi bugünkü koda uymaz: çerezden başlığa çeviri aracı katmandaki her sunucu isteğinde yapılır, yalnız Server Action'da değil |
| 9 | orta | hayır | hayır | KR-014 çift yönlü işaretli; oysa Seçim 1 her ucun, komutun ve şemanın yazım biçimini bağlar ve aynı gerekçeyle KR-011 tek yönlü sayılmıştı (KR-011 satır 14). İşaret yüzünden Ölçütler, Varsayımlar, Geri dönüş ve İstisna yolu bölümleri yok: … | Seçim 1'i tek yönlü say ya da ayrı karara böl; Varsayımlar, Geri dönüş ve İstisna yolu bölümlerini ekle (taslak saklamayı açan proje için yol dahil). … | kapandı (kullanıcı, 2026-11-28: "Tek yönlü say, bölümleri ajan yazsın"): ağırlık tek yönlüdür; Ölçütler, Varsayımlar, Geri dönüş ve İstisna yolu eklendi (metin ajanındır; teyidi kabuldedir) |
| 10 | hafif | hayır | hayır | KR-014 kanonun yaklaşık 70 frontend kuralını "olduğu gibi" alır, ama yalnız kural listesi ve üç bölüm okunmuştur (satır 14). Okunan 9b bölümündeki alan düzeyi örnek alan iznini tür adıyla sorar (FRONTEND satır 918); … | Satır 43'ü "alınacak adaylar; her bölüm okunup kurala çevrilirken teyit edilir" diye değiştir ve 9b için sapmayı şimdi yaz: alan izni ekranda da kayıt örneğiyle sorulur. | kapandı (metin, 2026-11-28) |
| 11 | hafif | hayır | hayır | KR-010'da bırakılan A seçeneği ("ekran kayda özel izni sunucudan gelen listeden okur") yalnız bedeliyle tek satırdır; ajanın onu önerirken saydığı gerekçeler (satırların bağımsız kalması, kolon sınırlı alanın ekranda olmaması, tek hesap; … | Seçenekler'e A'nın kazançlarını ve ara yolu birer satırla ekle; seçim değişmez, kayıt adil olur. | kısmen (metin, 2026-11-28): A'nın üç kazancı KR-010 "Şartı değerlendiren" bölümüne eklendi; "ara yol"un ne olduğu bu tabloda kısaltılmış kaldığı için yazılamadı |
| 12 | hafif | hayır | hayır | Seçim 3 "yalnız Türk lirası" seçeneğini "kanon" diye etiketler; kanon aynı yardımcıda `formatUSD()` da verir (FRONTEND satır 1099) ve tarih kuralının başlığı ile örneği farklı araç söyler (satır 1045 ve 1059-1063). … | "Kanon" etiketini "kanondan daraltıldı" yap ve hangi tarih aracının alındığını yaz; kuruş varsayımını "MNY-01 backend'de alınınca geçerli" diye işaretle. | kapandı (metin, 2026-11-28) |

## Sonuçlar
- Olumlu: iki tarafın kuralı aynı dilde yazıldığı için fark gözle karşılaştırılabilir (eşleşmeyi denetleyen araç yoktur); yüzeyler arasında ortak çalışan kod yoktur; tarayıcıda form verisi birikmez; biçim tek yerde durur.
- Olumsuz: backend kanondaki ve BADI'deki doğrulama aracından ayrılır ve komut sınıfı deseni yeniden tanımlanmak zorundadır; iki dosya yine ayrışabilir (form geçirir, sunucu reddeder); uzun formu yarıda bırakan kullanıcı baştan başlar; başka bir ülke için biçim yardımcısı ayara çevrilmek zorunda kalır.
- Yükümlülük (kural adayları; taslakları açılacak):
  1. Doğrulama frontend'de ve backend'de Zod ile, ayrı dosyalarda yazılır; frontend ile backend arasında ortak çalışan paket yoktur.
  2. Sunucu, ekranın doğrulamasına güvenmez; her isteği kendi şemasıyla doğrular. Uçtaki her gövde, sorgu ve yol parametresi şema taşır; şemasız parametre doğrulanmadan geçeceği için hatadır ve makineyle denetlenir (öneri ajan; kullanıcı teyidi, 2026-11-24).
  3. Form verisi tarayıcının kalıcı deposuna yazılmaz.
  4. Tarih ve para yalnız ortak biçim yardımcısıyla gösterilir.
- Ortak parça: frontend'in ortak kodunda biçim yardımcıları ve yetki bileşeni; adları ve sınırları tasarlanmadı.

## Doğrulama
Seçim 10'un üç kuralı lint'tedir ve DN-003 ile push kapısında ve sunucu tarafı kapıda koşar (2026-11-28: ön yüz lint'i 0 uyarı). Seçim 3 için lint yasağı vardır (`no-restricted-properties`; biçimleme yalnız `src/shared/bicim` içinde). Yükümlülük 2 (şemasız parametre) yapı denetiminin `u` maddesiyle denetlenir (DN-002; 2026-11-28: 45 parametre, ihlal 0). Yetki eşliği (Seçim 12 ve 13) ortak veriyi okuyan iki testle sınanır; ikisi de sunucu tarafı kapıda koşar. Öbür seçimlerin denetim kimliği yoktur; 2026-11-27 denetimi kodu okuyarak baktı (rapor 9. bölüm D ve "Kanon kurallarının dökümü").

İlk yazımdaki öneri (ajan, 2026-11-24). Birim: çağrı ve dosya.
- Ekranın geçirdiği ama sunucu şemasına uymayan istek reddedilir.
- Tarayıcının kalıcı deposuna form verisi yazan kod lint'te hata verir. (Bugün böyle bir lint kuralı yoktur; Ölçüt 3 aramayla ölçülür.)
- Tarihi ya da parayı yardımcı dışında biçimleyen kod lint'te hata verir. (Kuruldu; Ölçüt 4.)

### Ajan kararları
- AK-1 Parola belirleme kodu adres sorgusunda taşınmaya devam eder: kod tek kullanımlıktır, 24 saat yaşar ve veritabanında yalnız özeti durur (2026-11-27 denetiminin okuması: `parola-belirle.handler.ts`); adresin sunucu günlüğünde ve tarayıcı geçmişinde kalması kabul edilen risktir. Alternatif kodu form gövdesiyle taşımaktı; bağlantıya tıklayan kişinin ilk isteği yine adresle gelir.
- AK-2 `/oturum-bitti` yolu çerezleri GET ile silmeye devam eder: sunucu bileşeni çerez silemez, bu yüzden arka yüz 401 döndüğünde kişi bu yola yönlendirilir. Başka bir sitenin kişiyi bu adrese götürmesi yalnız çıkış yaptırır; veri okumaz, değiştirmez.
- AK-3 Teşhis ve kullanıcı ayrıntısı sayfaları arka yüz isteğini `<Can>` denetiminden önce yapmaya devam eder: yetkisiz kişide veri çizilmez ve tarayıcıya gitmez, arka yüz isteği reddeder. Alternatif, sayfanın yetki kurallarını sunucuda bir kez daha okumasıydı.
- AK-4 Yetenek yenileme formunda `yasakla` denetimi tür düzeyinde kalır (kayıt örneğiyle sorulmaz): yasak ve öncelik yazımı arka yüzde bugün tümden kapalıdır (TS-008 kapanan AU-17); yazım açılırken yeniden bakılır.
- AK-5 Seçim 8'deki ortam değişkeninin adı ve eksikken davranışı uygulamada belirlenir: adı `UYGULAMA_ADRESI`, eksikse ya da geçerli bir http(s) adresi değilse bağlantı üretilmez ve açık bir hata verilir (`BACKEND_ADRESI` ile aynı kalıp).
- AK-6 Ölçütler, Varsayımlar, Geri dönüş ve İstisna yolu bölümlerinin metni ajanındır (2026-11-28): kullanıcı "bölümleri ajan yazsın" dedi; ölçüler bugünkü koddan alındı, hedefi yazılamayan ölçüt (Ölçüt 5) öyle bırakıldı.

## Varsayımlar
Metin ajanındır (2026-11-28); teyidi kabuldedir.

- Zod iki tarafta aynı ana sürümde kalır (2026-11-28: iki pakette de `^4.6.7`). Ana sürümler ayrışırsa "aynı dil" kazancı zayıflar.
- NestJS'in şemalı parametre doğrulaması çatıda kalır: doğrulayan boru çatının `StandardSchemaValidationPipe` sınıfından türer (`backend/src/shared/http/infrastructure/dogrulama-borusu.ts`). Çatı bunu kaldırırsa boru yeniden yazılır; komutun biçimi değişmez. Çatının davranışı: şema verilmeyen parametre doğrulanmadan geçer (Ölçüt 1 bunun içindir).
- Formlar kısadır: yarıda kalan formun baştan doldurulması kabul edilebilir (2026-11-28: en çok alanlı form yetenek formudur, 14 girdi). Uzun, çok adımlı form çıkarsa Seçim 2 yeniden açılır.
- Anlık alan doğrulaması ve bildirim gerektiren ekran yoktur (2026-11-28: 12 formun hepsi gönderimde, sunucuda doğrulanıyor). Çıkarsa Seçim 4 ve 5'in istisna yolu işler.
- Uygulamanın tek dili Türkçe, tek para birimi Türk lirasıdır; para alanı taşıyan model henüz yoktur.

## Geri dönüş
- Doğrulama aracı ve komutun biçimi (Seçim 1 ve 11) pahalı geri alınır: her komut ve sorgu dosyası (2026-11-28: 26 ve 14) ile her controller parametresi yeniden yazılır, ekranın şemaları da öyle. Kararı tek yönlü yapan budur.
- Kitaplıklar, hata kalıbı, klasör düzeni ve adlar (Seçim 4–7) ucuz geri alınır: ekran ekran, feature feature çevrilir; hata kalıbı tek dosyadadır (`frontend/src/shared/ui/hata-iletisi.tsx`).
- Form taslağı (Seçim 2) ve biçim (Seçim 3) eklemeyle geri alınır: taslak saklama eklenir, biçim yardımcısı ayara çevrilir; var olan kod bozulmaz.
- Ertelenenler (Seçim 9) geri alınacak bir şey bırakmaz; kurulmadıkları sürece borçtur (açık uç 1).

## İstisna yolu
- Şemasız parametre için istisna yoktur. Ham gövde isteyen bir uç (dosya yükleme, dış sistemin çağrısı) çıkarsa önce bu karar değişir.
- Kitaplık (Seçim 4): bir ekran sunucu bileşeni ve Server Action ile yapılamayan bir etkileşim isterse (anlık doğrulama, istemcide önbellek, adres durumunun istemcide yönetimi) ajan kitaplığı kendiliğinden kurmaz; ihtiyacı ekranıyla birlikte kullanıcıya sorar.
- Hata kalıbı (Seçim 5): sayfa değiştikten sonra gösterilmesi gereken bir sonuç çıkarsa (bildirim) aynı yol: kullanıcıya sorulur.
- Form taslağı (Seçim 2): uzun formu olan proje ekler; hangi alanın kişisel olduğu o zaman kullanıcıya sorulur (ajan gizleme işini kendiliğinden eklemez).
- Biçim (Seçim 3): başka dil ya da para birimi isteyen proje yardımcıyı ayara çevirir; karar değişikliğidir.
- Adlar (Seçim 7): çatının zorunlu kıldığı adlar (`page.tsx`, `layout.tsx`, `error.tsx`, `route.ts`) ve kitaplıkların kendi adları İngilizce kalır.

## Açık uçlar
- AU-1: Canlı öncesi: hata izleme aracı, isteklerin iz kimliğiyle izlenmesi ve paket boyu bütçesi kurulacak (Seçim 9); hangi araç ve hangi bütçe?
- AU-2: Sahte istek koruması (başka sitenin kişi adına istek yaptırması) hangi katmanda ve nasıl: TS-010 taslağında tasarlanıyor (başka dalda, gönderilmedi); KR-009 konuyu bu karara bırakmıştı (KR-014 incelemesinin 8. bulgusu). TS-010 kabul edilince bu uç ona göre kapanır.
