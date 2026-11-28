# Arka yüz kararları ve KR-014'ün kabule hazırlanması (EP-017, EP-018) — 2026-11-28

## Denetlemek için

- Planın güncel hâli: `python3 harness/h.py plan durum` · görevler: `python3 harness/h.py gorev durum`
- Bir görevin kartı, işçinin bitiş kaydı ve inceleme kaydı: ana çalışma ağacında `.harness/gorev/GV-NNN/` (`kart.md`, `bitis.json`, `inceleme.json`, `rapor.json`, `inceleme-rapor.json`)
- Raporsuz görev ve boş bölüm: `python3 harness/h.py rapor durum` · görev tablosunu yenilemek: `python3 harness/h.py rapor uret <bu dosya>`

## 1. Kısa özet

Bu rapor PR #22'den sonraki işi kapsar: arka yüz denetiminin bulguları için verdiğin kararlar ve uygulanmaları (EP-017), KR-014'ün kabulünü bekleten bulguların kapatılması (EP-018) ve bunların bilgi tabanına işlenmesi. 4 görevin 4'ü alındı (tablo 2. bölümde); iki epic de bitti.

1. **PR #22 senin sözünle birleştirildi** (`740a9fc`); `main`'deki kapı koşusu o commit'te yeşil (`gh run list --branch main`).
2. **Hata günlüğü artık hatanın metnini yazmıyor** (GV-184; KR-013 Seçim 9). 500 ve üstü hatada ve ret kaydı yazılamadığında yazılan satır: istek kimliği, hatanın sınıfı, varsa kodu ve yığın çerçeveleri (`backend/src/shared/observability/gunluk/hata-ozeti.ts`). Karar bir ölçüme dayanır: 15 hata türünün altısında girdideki değer günlüğe giriyordu (4. bölümün sonundaki döküm).
3. **Satır hatası veren iz notu 30 denemeden sonra karantinaya giriyor** (GV-185; KR-013 Seçim 8): aktarıcı onu almaz, not silinmez, sayısı ölçülerde `karantinadakiSayisi` olarak görünür. Şema göçü yok. Olay notlarında karantina yok (KR-012 Kural 8). Elle geri alma komutu TS-003'te yazılı.
4. **Tetik teli testi** (GV-184; KR-008 Seçim 47 eki): tohumda `Kullanici:parola_baglantisi_uret` iznini taşıyan canlı yetenek tek satırdır ve (Kök, SuperAdmin) kümesindedir. Sınır: test yalnız tohumu görür.
5. **Şema taşımayan gövde, sorgu ve yol parametresi artık yapı denetiminde kalıyor** (GV-186; KR-014 Yükümlülük 2). Yeni `u` maddesi push kapısında koşar (DN-002); bugün 45 parametre sınanıyor, ihlal yok.
6. **Eşlik matrisi tamamlandı ve gerçek bir ayrışma buldu** (GV-187; KR-014 Seçim 12 ve 13). Ortak veri 14 durumdan 30'a çıktı. Şarttaki zaman kayıttan farklı yazıldığında (saat dilimli ya da milisaniyesiz) sunucu anı, ekran metni karşılaştırıyordu. Senin kararınla sunucu artık şartı derlerken zamanı tek yazıma çeviriyor (`zamaniTekYaz`); 30 durumda iki taraf aynı kararı veriyor.
7. **KR-014 kabule yaklaştı** (taslak; kabul senin): tek yönlüye çekildi, 11.–13. seçimler ve dört bölüm (Ölçütler, Varsayımlar, Geri dönüş, İstisna yolu) yazıldı; on iki bulgunun onu kapandı, biri yarım (11), biri açık uca bağlı (8) (9. bölüm madde 3).
8. **Canlı öncesi listesi** yedi açık uç olarak ilgili taslaklara yazıldı (`python3 harness/h.py acik-uc` çıktısında "Canlı öncesi:" ile başlayanlar).
9. **Kendi ölçümüm** (birleşmiş dalda; her alımdan sonra): yapı denetimi 145 test; hata özeti, derleyici ve çevirici birim testleri; değişen e2e dosyaları tek tek (EP-017'den sonra 5 dosya 92 test, GV-187'den sonra 4 dosya 123 test); ön yüz eşlik testi 32 test; arka yüz lint'i ve tip denetimi 0. `denetle --dal` yalnız raporun eksikliğini gösterdi. Bütün e2e takımını yerelde koşturmadım; sunucu tarafı kapı koşturur.
10. **Dalın büyüklüğü** (`git diff --shortstat origin/main..HEAD`, rapordan önce): 28 dosya, 1606 satır eklendi, 56 satır silindi; 860 satırı eşlik verisidir. Araç kayıtlarına göre 4 görev, 17,61 dolar; keşif ajanı ayrıca koştu (araç kaydında yok).
11. **Altı düğüm senin onayınla kabul edildi ve dokuz açık uç kapandı** (PR açıldıktan sonra; kayıt `kb/GUNLUK.md`). Kabul: KR-017 (kapılar sunucuda da koşar), KU-022 (ana dala kapı geçmeden birleştirilmez) ve dört kuralın ikinci sürümü (KU-007, KU-010, KU-011, KU-013: kural cümleleri aynı, denetim düzeyi "gözden geçirme"den "mekanik"e çıktı; denetimleri DN-002 ve DN-003 olarak push kapısında koşuyor). Kapanan açık uçlar: KR-017 AU-1 ve AU-2, KU-022 AU-1, KR-013 AU-1, KR-010 AU-1, KU-007 AU-2, KU-010 AU-2, KU-011 AU-2, KU-013 AU-1.

**Önce bakman gerekenler**

- 9. bölüm madde 1: PR #23'ün birleştirilmesi.
- 9. bölüm madde 3: KR-014'te sana kalanlar.
- 5. bölüm: sana sormadan verdiğim kararlar, özellikle KR-014'ün dört bölümünün metni.

## 2. Görevler

<!-- otomatik:basla -->
Bu bölümü araç üretir (`python3 harness/h.py rapor uret <dosya>`); sayılar aracın kayıtlarından (`.harness/gorev/`) okunur, elle yazılmaz. Süre ve maliyet her görevin koşu geçmişindeki BÜTÜN işçi koşularının ve incelemelerinin toplamıdır; 'Koşu' kolonu işçi koşusu / inceleme sayısıdır. Koşu geçmişi olmayan eski görevde yalnız son işçi koşusu ve son inceleme sayılır, 'Koşu' kolonu boş kalır.

Tabloda 4 görev var, 4 tanesi alındı. Koşuların ve incelemelerin toplamı: 58.6 dakika, 17.61 dolar.

| Görev | Plan | Başlık | Aşama | Koşu | İşçi (dk) | İnceleme (dk) | Dolar | Dosya | İncelemenin bulguları | Cevaplanan soru |
|---|---|---|---|---|---|---|---|---|---|---|
| GV-184 | EP-017 1 | Hata günlüğü hatanın metnini yazmaz; parola bağlantısı izninin tetik teli testi | alındı | 1 / 1 | 7.4 | 7.8 | 4.67 | 7 | 0 engel, 3 öneri | 0 |
| GV-185 | EP-017 2 | İz notu karantinası: 30 denemeden sonra not alınmaz, sayısı ölçülerde görünür | alındı | 1 / 1 | 3.7 | 4.0 | 2.51 | 3 | 0 engel, 0 öneri | 0 |
| GV-186 | EP-018 1 | Yapı denetimi: şema taşımayan gövde, sorgu ve yol parametresi ihlaldir | alındı | 1 / 1 | 5.2 | 5.5 | 3.56 | 2 | 0 engel, 2 öneri | 0 |
| GV-187 | EP-018 2 | Yetki eşlik verisi: işleç, kolon tipi ve boş değer matrisi tamamlanır | alındı | 2 / 1 | 13.9 | 11.2 | 6.87 | 6 | 0 engel, 2 öneri | 0 |
<!-- otomatik:bitir -->

## 3. İncelemenin önerileri

Bu bölümü araç üretir (`python3 harness/h.py rapor uret <bu dosya>`): tablodaki her görevin son incelemesindeki 'öneri' bulguları; 'engel' bulguları listelenmez.

<!-- oneriler:basla -->
- GV-184 · `backend/src/shared/observability/gunluk/hata-ozeti.spec.ts:45` — 'adı kurulduktan sonra değiştirilmiş hata' testi kartın (vi) olgusunu, yani başlığın güncel adla başlamadığı durumu sınamıyor.
- GV-184 · `backend/src/shared/observability/gunluk/hata-ozeti.ts:27` — Bilinen ve işçinin bitiş kaydında 'denenmedi' altında yazdığı boşluk.
- GV-184 · `backend/src/kurulum.ts:41` — Kapsam dışı; ana oturumun bilgisine.
- GV-186 · `backend/src/shared/yapi/infrastructure/yapi-denetimi.ts:711` — Yeni yorum, düzenli ifade değişmezinin açtığı sahte dizgenin bayrak açıkken 'satır sonuna kadar' boşaldığını söylüyor.
- GV-186 · `backend/src/shared/yapi/infrastructure/yapi-denetimi.ts:714` — Kod kokusu, ne yaptığını tam söylemeyen ad: dizgeIciBos bayrağı yalnız dizgeleri boşaltmıyor, blok yorumun satır sonlarını da koruyor (726-728).
- GV-187 · `backend/src/shared/yetki/application/sart-cevirici.ts:145` — zamaniTekYaz'ın bir ön koşulu var: yalnız tipiSina'dan geçmiş öğede çağrılabilir.
- GV-187 · `.harness/gorev/GV-187/kart.md:1` — Kapsam genişletildi ama kartın Hedef'i ('sunucunun ve ekranın davranışı DEĞİŞMEZ'), kabul ölçütünün f maddesi ve 'Olmaması gereken: sunucunun ...
<!-- oneriler:bitir -->

## 4. Kullanıcının verdiği kararlar

Hepsi 2026-11-28, soru penceresinden; kayıtları bu oturumun konuşması ve aşağıda adı geçen taslak düğümlerdir. Söz defterinde yoktur: bu oturumun kancaları ana çalışma ağacındaki eski ayardan koşuyor (9. bölüm madde 6). GV-187'nin inceleyicisi de kararı söz defterinde bulamadığını yazdı.

1. Bu dalın öncülü: "Gönder ve PR aç", ardından PR #22 için "Birleştir".
2. Hesap devralma sınırı: "Tetik teli testi" (KR-008 Seçim 47 eki).
3. Aktarılamayan notlar: önce "Üst deneme ve karantina"; kodu okuyup iki tablonun farkını anlattıktan sonra "Yalnız iz notlarında" (KR-013 Seçim 8; KR-012 Kural 8).
4. Deneme sınırı: "30 deneme, yaklaşık 1 gün" (KR-013 Seçim 8).
5. Kalan arka yüz maddeleri: "Canlı öncesi listesine" (yedi açık uç).
6. 5xx günlüğü: önce "Önce ölç", ölçümden sonra "Metin hiç yazılmasın" (KR-013 Seçim 9).
7. Komutun biçimi: "Bugünkü kod karar olsun" (KR-014 Seçim 11).
8. Eşlik testi: "Matrisi tamamla" (KR-014 Seçim 12).
9. KR-014'ün ağırlığı: "Tek yönlü say, bölümleri ajan yazsın".
10. Zaman eşliği (GV-187'nin bulduğu ayrışma): "Derlerken tek yazıma çevir" (KR-014 Seçim 13).
11. Bu dal: "Gönder ve PR aç". Birleştirme için ayrıca sorulacak.
12. Komut satırı çıktısı: "Kapsamasın, metin kalsın": kurulum ve yasak taraması komutları hata metnini yazmaya devam eder (KR-013 Seçim 9'un kapsam cümlesi). Kod değişmedi.
13. "Yetkilerim" cevabının yenilenmesi: "Bugünkü gibi, her istekte": sürüm damgası ve ekranda önbellek yok (KR-010 Seçim 38'in eki; KR-014 bulgu 5). Kod değişmedi.
14. İleti: "oto moda aldım sorabilirsin bana". O andan sonra aracın kabul ve açık uç sorularını ekranında gördüğünü teyit ettin ("Evet, gördüm ve onayladım").
15. Ajanın GitHub kimliği (KR-017 AU-2): "Bugünkü gibi, benim hesabımla". Birleştirmeyi makine değil kural tutar; kabul edilen bedel.
16. Kural kümesinin depoda gösterimi (KU-022 AU-1): "Gözden geçirme düzeyinde kalsın".
17. Kabul: ilk cevabında dört kutu birden işaretliydi ("Şimdi hiçbiri" dahil); yeniden sordum: "KR-017, KU-022 ve dört kural". KR-014 sonraya kaldı.

**5xx ölçümünün dökümü** (madde 6'nın dayanağı; geçici bir e2e testiyle, Prisma 7.10.1; test ölçümden sonra silindi, depoda yok). Her durumda girdiye bir işaret değeri kondu ve `hata.stack` içinde arandı.

- Değer yığına giriyordu: Prisma doğrulama hatası (yanlış türde alan; olmayan alan): çağrının bütün argümanları yazılıyor; ham sorguda geçersiz kimlik çevirmesi ve metinden sayıya çevirme (P2010); modelde geçersiz kimlik (P2007); JSON çözümleme hatası.
- Girmiyordu: ham yazmada boş olamaz ve tekil ihlali; modelde tekil ihlali (P2002; zaten 4xx); tam sayı taşması (P2020); sıfır baytı (P2039); sözdizimi hatası; sıfıra bölme; bağlantı hatası (adresteki parola yazılmadı); Zod hatası.

## 5. Ajanın verdiği kararlar

Hepsi teyidini bekler.

**Ana oturumun kararları**

1. KR-014'ün Ölçütler, Varsayımlar, Geri dönüş ve İstisna yolu bölümlerinin metni benimdir (KR-014 AK-6). Ölçüler bugünkü koddan alındı; hedefi yazılamayan ölçütü (ekranın geçirip sunucunun reddettiği gönderim) öyle bıraktım.
2. Canlı öncesi listesini açık uç olarak yazdım (düz metin yerine): araç açık ucu sayar, listeler ve o noktaya gelen işte soruyu sana getirir. Bedeli: oturum başındaki açık uç sayısı arttı.
3. Hata günlüğü ile tetik teli testini tek görevde topladım (GV-184): tetik teli testi tek başına beş dakikalık işti.
4. Şemasız parametre denetimini (GV-186) sana yeniden sormadan plana aldım: yükümlülüğü 2026-11-24'te teyit etmiştin ("makineyle denetlenir"), eksik olan denetimin kendisiydi.
5. O denetimin kapsamını gövde, sorgu ve yol parametresiyle sınırladım; `@Headers`, `@Req`, `@Res` dışarıda. Bugün iki `@Headers()` kullanımı var (oturum controller'ı).
6. İnceleyicinin komut satırı önerisini (kurulum ve yasak taraması komutları hata metnini yazıyor) kendim karara bağlamadım; KR-013'e açık uç olarak yazdım.
7. KR-014 bulgu 8 için önerilen sınır cümlesini yazmadım: bugünkü koda uymuyor (çerezden başlığa çeviri aracı katmandaki her sunucu isteğinde yapılıyor); konu TS-010'a bağlı açık uç oldu.
8. Keşif ajanının bir iddiasını tabloya almadım: "ekrana giden JSON biçimi sınanmıyor" demişti; eşlik verisi zaten JSON'dur. Sayıları kendim saydım.

**İşçilerin kararları** (tamamı: her görevin `bitis.json` dosyasında)

- GV-184: yardımcı `hataOzeti`; metnin yığında bittiği yerden sonrası alınır ve yalnız çerçeve satırları yazılır; metin yığının ilk satırında bulunamazsa hiç çerçeve yazılmaz. Var olan bir testin beklentisi değişti (`http-temeli.e2e-spec.ts`: günlük artık "gizli ileti"yi içermemeli).
- GV-185: sınır doğrudan SQL'e yazıldı, ayar yapılmadı; ölçülerde karantina "sınıra eşit ya da büyük" diye sayılır.
- GV-186: kapsam dosya adıyla belirlenir (`.controller.ts`); `@Param('id', { schema })` biçimi de şemalı sayılır; satır numarasını korumak için `yorumsuz` işlevine varsayılanı kapalı bir seçenek eklendi.
- GV-187: yeni kayıt eklenmedi, yeni durumlar var olan üç kaydı kullanır; çeviri tek işlevde ve yalnız derleme adımında çağrılır; veri biçimine alan eklenmedi.

## 6. Duruşlar ve nedenleri

1. **GV-187 bir kez durdu; duruş tasarlanmıştı.** Kart, ayrışma bulunursa işin "kısmi" bitmesini ve davranışın düzeltilmemesini istiyordu. İşçi iki zaman yazımı durumunda ayrışmayı buldu, beklentiyi bir tarafa uydurmadı ve durdu. Karar sana soruldu ("Derlerken tek yazıma çevir"); dosya listesi `backend/src/shared/yetki/application/**` ile genişletildi ve görev kararını taşıyan notla yeniden koştu. İkinci koşu "tamam" bitti, inceleme geçti, görev elle alındı.
2. Öbür üç görev ilk koşuda incelemeden geçti. Atılan görev yok.

## 7. Hatalar

1. **Outbox sorusunu kodu okumadan sordum.** İlk soruda iki tabloyu aynı gibi anlattım ve "şema göçü gerekir" dedim. Kodu okuyunca ikisi de yanlış çıktı: olay notunda deneme sayısı kuyruk kesintisinde bütün notlarda birden artıyor (karantina orada zararlı olurdu) ve deneme sayısı kolonu zaten vardı. Aynı turda düzeltip yeniden sordum.
2. **PR #22'de KR-014'ün "Doğrulama" bölümünü bozmuştum.** Üç öneri satırı "Ajan kararları" başlığının altına kaymıştı; bu dalda yerine aldım.
3. **GV-184'ün kartına yanlış bir olgu yazdım.** "V8 yığının başlığını hata kurulurken yazar" dedim; inceleyiciye göre Node 24'te başlık yığın ilk okunduğunda yazılıyor. Bu yüzden "adı sonradan değişen hata" testi kastettiği durumu sınamıyor (3. bölüm). Uygulama başlığı addan değil metinden ayırdığı için davranış etkilenmedi; test düzeltilmedi.
4. **GV-187'nin kartını kararından sonra güncelleyemedim.** Kart "davranış değişmez" diyor, kararın ise notta duruyor (oturum ana ağaçtaki karta yazamıyor). İnceleyici bunu öneri olarak yazdı; karar KR-014 Seçim 13'te ve bu raporda kayıtlı.
5. **Bir tabloyu betikle güncellemeye kalktım.** KR-014'ün bulgu tablosu için bir Python betiği yazdım, çalıştırmadan vazgeçtim: bilgi tabanı dosyası düzenleme aracıyla değişir ki kanca o dosyanın kurallarını göstersin. Değişiklikleri düzenleme aracıyla yaptım.
6. **İki arama komutunu fazla karmaşık yazdım**; çalışma ağacı denetimi reddetti, parçalara böldüm.
7. **Kabul sorusunu kötü kurdum.** Çok seçmeli soruya "Şimdi hiçbiri" kutusunu koydum; cevabın dört kutuyu birden taşıdı ve çelişti. Tahmin etmedim, tek seçmeli soruyla yeniden sordum.
8. **PR'ın kapı koşusunu erken "bitti" sandım.** İlk izleme komutu yalnız özet işi görünürken döndü; kapının dört işi sürüyordu. Koşuyu doğrudan izleyerek düzelttim. Raporun PR numaralı güncellemesini hemen ardından gönderdiğim için ilk kapı koşusu iptal oldu.

## 8. Araçta değişenler

`harness/` altında değişiklik yok. Kapıların davranışında bir değişiklik var:

1. **Yapı denetimine `u` maddesi eklendi** (push kapısı ve sunucu tarafı kapı; DN-002): controller dosyasında şema taşımayan `@Body`, `@Query` ya da `@Param` parametresi artık dalın gönderilmesini durdurur. İhlal iletisi dosyayı, satırı ve dekoratörü söyler.

Uygulamanın davranışında değişenler (araç değil; bilmen için):

2. Hata günlüğünün biçimi değişti: hata metni yok (1. bölüm madde 2). Günlükten metin arayan bir alışkanlık ya da araç varsa artık bulamaz.
3. "Yetkilerim" cevabındaki zaman değerleri tek yazımdadır (UTC, milisaniyeli); saklanan şart yazıldığı gibi durur.
4. İz aktarıcısının ölçülerine `karantinadakiSayisi` eklendi; `denenmisBekleyenSayisi` artık karantinadakileri saymaz.

## 9. Kullanıcıdan beklenenler ve açık işler

**Senin sözünü bekleyenler**

1. **PR #23'ün birleştirilmesi.** Dal senin sözünle gönderildi ve PR açıldı (10. bölüm); birleştirme senin kararın. Kontroller kırmızı çıkarsa PR birleştirilemez.
2. **Kabul ve açık uç kapatma yapıldı** (sen izin modunu değiştirdikten sonra, her komutta aracın sorusunu onaylayarak; 1. bölüm madde 11). Kabul bekleyen taslaklar: dokuz karar (KR-004, KR-006, KR-008 … KR-014) ve iki kural (KU-014, KU-015) ile beş tasarım (TS-001 … TS-005); KR-014'ü bu turda sonraya bıraktın.
3. **KR-014'te sana kalanlar** (kabulden önce):
   - Bulgu 5 kapandı (4. bölüm madde 13).
   - Bulgu 8: sahte istek koruması; TS-010 kabul edilince kapanır (KR-014 açık ucu).
   - Bulgu 11: incelemenin "ara yol" dediği şey kayıtta kısaltılmış; ne olduğunu hatırlıyorsan yazarım, yoksa bulgu bu hâliyle kapatılabilir.
   - Dört yeni bölümün ve AK-1 … AK-6'nın gözden geçirilmesi.
4. **KR-013 açık ucu kapandı** (4. bölüm madde 12): komut satırı çıktısı kapsam dışı.
5. **"Başka bir şey kastettim" hâlâ cevapsız** (lint sorusundaki dördüncü kutu).

**Senin elinle yapılacaklar**

6. Ana çalışma ağacındaki yerel `main` geride; `git pull --ff-only` (oturum ana ağaca yazamıyor). Geride kaldıkça kancalar eski ayardan koşuyor ve cevapların söz defterine düşmüyor.
7. Yerel PostgreSQL'de 2026-11-26'dan kalma, bağlantısız dokuz test veritabanı duruyor (`dextra_test_…`); bu oturumun koşularından değil, silmedim.
8. Docker Desktop ile `dextra-postgres` ve `dextra-redis` kapları açık (ben başlattım; görevlerin ön kontrolü istiyor).

**Sıradaki işler**

9. TS-010 (deneme sınırı, kaynak denetimi, güvenlik başlıkları): taslağı başka bir çalışma ağacında ve gönderilmemiş.
10. Canlı öncesi listesi (yedi açık uç; `python3 harness/h.py acik-uc`): istemci adresi ve dinlenen arayüz, yenileme hoşgörüsü, adres imzasının kapsamı, süzgeçsiz okumalar, kullanılmayan iki izin, eksik dizinler, ön yüzün izleme üçlüsü.

**Yapılmayanlar ve bilinen sınırlar**

11. İncelemenin yedi önerisi uygulanmadı (3. bölüm). Dikkat edilecek ikisi: `hata-ozeti` testlerinden biri kastettiği durumu sınamıyor (7. bölüm madde 3); `u` maddesinde düzenli ifade değişmezindeki ters tırnak, izleyen satırlardaki parametreleri görünmez kılabilir (depoda böyle bir satır yok; gerçek depo testi sayıyı yalnız "0'dan büyük" diye sınar).
12. Tetik teli testi yalnız tohumu görür; SuperAdmin'in çalışan sistemde verdiği izni görmez.
13. Zaman eşliğinde milisaniyenin altı: veritabanı mikrosaniye tutar, ekrana giden kayıt milisaniyede kesilir; sınanmadı.
14. Karantina gerçek uygulamada gözlenmedi; yalnız e2e testleriyle sınandı. Karantinaya girişte günlük satırı ya da uyarı yok (istenmedi); görünürlük yalnız ölçüdedir ve ölçüleri bugün yalnız testler okur.
15. Önceki rapordan duranlar: kancadaki üç atlatma yolu, görev oturumunda python ile dosya yazma boşluğu, `parola-adresi.tsx` dosyasının yeri, `parolaKoduUret` eyleminde ortam değişkeninin okunma sırası.

## 10. PR'lar

- PR #22 (ön yüz kararlarının uygulanması, EP-016): senin sözünle birleştirildi (`740a9fc`); beş kontrol yeşildi.
- PR #23 (bu dal): senin sözünle açıldı (https://github.com/mrburakgenc/dextra/pull/23); bu satır yazılırken kontroller koşuyordu, birleştirilmedi.

## 11. Günlük

Hepsi 2026-11-28.

1. PR #22 açıldı, kontrolleri geçti, sözünle birleştirildi; yeni dal `worktree-arka-yuz-kararlari` güncel `main`'den açıldı.
2. Soru penceresi: hesap devralma, outbox ve kalan arka yüz maddeleri.
3. Outbox ve hata süzgeci kodu okundu; ikinci soru penceresi: karantinanın yeri, deneme sınırı, 5xx günlüğü ("önce ölç").
4. 5xx ölçümü geçici bir e2e testiyle yapıldı (15 hata türü); test silindi. Üçüncü soru: "Metin hiç yazılmasın".
5. Kararlar taslaklara yazıldı, yedi "Canlı öncesi" açık ucu eklendi (`e596b7f`).
6. EP-017 yürütüldü: GV-184 ve GV-185 koştu, incelendi, alındı; birleşmiş dalda doğrulandı.
7. EP-017 koşarken salt okuyan bir keşif ajanı KR-014'ün açık dokuz bulgusunu bugünkü koda karşı okudu; dördüncü soru penceresi: komutun biçimi, eşlik testi, kararın ağırlığı.
8. KR-014 güncellendi: tek yönlü, 11. ve 12. seçimler, dört bölüm, bulgu tablosu; bağlı düğümlere notlar ve üç açık uç (`7190f45`).
9. EP-018 yürütüldü: GV-186 alındı; GV-187 ayrışma bulup "kısmi" durdu.
10. Beşinci soru: "Derlerken tek yazıma çevir". GV-187 genişletildi, notla yeniden koştu, incelendi, elle alındı.
11. KR-014'e 13. seçim ve ölçülen sonuçlar işlendi; birleşmiş dalda testler, lint ve tip denetimi koşturuldu.
12. Bu rapor yazıldı.
13. Altıncı soru penceresi: dalın gönderilmesi, komut satırı çıktısı, "yetkilerim" yenilemesi (4. bölüm madde 11–13); iki karar taslaklara işlendi.
14. Dal gönderildi (push kapısı temiz), PR #23 açıldı.
15. İzin modunu değiştirdin. Dokuz açık uç senin cevaplarınla kapatıldı; dört kuralın ikinci sürümü yazıldı; KR-017, KU-022 ve dört kural senin onayınla kabul edildi. Değişiklikler aynı PR'a gönderildi.
