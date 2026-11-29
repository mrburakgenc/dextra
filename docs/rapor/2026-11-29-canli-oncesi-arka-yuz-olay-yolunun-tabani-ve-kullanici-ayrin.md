# Canlı öncesi arka yüz, olay yolunun tabanı ve kullanıcı ayrıntısı (EP-020, EP-021, EP-022) — 2026-11-29

## Denetlemek için

- Planın güncel hâli: `python3 harness/h.py plan durum` · görevler: `python3 harness/h.py gorev durum`
- Bir görevin kartı, işçinin bitiş kaydı ve inceleme kaydı: ana çalışma ağacında `.harness/gorev/GV-NNN/` (`kart.md`, `bitis.json`, `inceleme.json`, `rapor.json`, `inceleme-rapor.json`)
- Raporsuz görev ve boş bölüm: `python3 harness/h.py rapor durum` · görev tablosunu yenilemek: `python3 harness/h.py rapor uret <bu dosya>`

## 1. Kısa özet

Bu rapor PR #24'ten sonraki işi kapsar: TS-011'in kurulması (EP-020), olay yolunun tabanı (EP-021) ve kullanıcı ayrıntı sayfasındaki iki yeni iş (EP-022). Görevlerin güncel durumu 2. bölümdeki tablodadır; bu özet tablodaki görevler alındıkça güncellenir.

1. **PR #24 birleştirildi** (`c9cdb6d`; TS-010). Birleştirme, hedef iletindeki söze dayanarak, beş kontrol yeşil çıktıktan sonra yapıldı; `main`'deki kapı koşusu o commit'te yeşil.
2. **Gözlem kuruldu** (GV-192; TS-011 Yapı A). `GET /health/ready` asıl ve iz veritabanını süre sınırıyla sınar (hazır değilse 503 ve bağımlılığın adı); `GET /metrics` aktarıcıların ölçülerini, kuyrukların başarısız iş sayısını ve çalışma süresini Prometheus biçiminde verir, kaynaklar süre sınırıyla okunur; `GUNLUK_BICIMI=json` günlüğü satır başına JSON yazar. Üç uç imzasız çağrılır ve hız sınırında sayılmaz.
3. **Bakım ve adres güveni kuruldu** (GV-193; Yapı B ve C). `IZ_SAKLAMA_GUN` verilirse eski değişiklik ve erişim kayıtları partiler hâlinde silinir; ret kayıtları silinmez (kabul edilmiş TS-008 kararın). İz tablolarına oluşma zamanı dizini, asıl veritabanında altı yabancı anahtar kolonuna dizin eklendi (iki yeni göç). Aracı katman istemci adresini `x-forwarded-for` başlığının sondan `GUVENILEN_VEKIL_SAYISI`'ncı değerinden okur (varsayılan 1); arka yüzün dinlediği adres `DINLENEN_ADRES` ile verilebilir.
4. **Kapıdan önce süzgeçsiz okumalar kapandı** (GV-194; Yapı 8). Grup silme, taşıma, oluşturma, üyelik verme ve kaldırma, yetenek oluşturma ve rol adını değiştirme işleyicilerinde kişinin göremediği kayıt, var olmayan kayıtla birebir aynı cevabı alır. SuperAdmin'in gördüğü davranış değişmedi.
5. **İki yeni uç kuruldu** (GV-195; Yapı 9 ve 10). `POST kimlik/kullanici/:id/giris-bilgisini-degistir` kullanıcı adını değiştirir, kişinin bütün oturumlarını kapatır ve yetki sürümünü artırır; değişmeyen adla gelen istek etkisizdir; telefon kabul edilmez. `POST kimlik/kullanici/:id/unut` kişisel alanları siler, oturumları ve üyelikleri kapatır, oturum satırlarındaki adres ile tarayıcı bilgisini ve oturum sırlarını temizler ve yalnız kimliği taşıyan `kullanici.unutuldu` olayını yazar. Uç sayısı 38'den 40'a çıktı.
6. **İncelemeler bu epic'te altı gerçek kusur yakaladı ve hepsi giderildi:** ölçü ucu veritabanı asılı kalınca asılıyordu; saklama temizliği kabul edilmiş kararına aykırı olarak ret kayıtlarını da siliyordu (benim tasarım hatam); eski adla başlamış giriş, ad değiştikten sonra oturum açabiliyordu; değişmeyen adla gelen istek kişinin oturumlarını kapatıyordu; giriş bilgisi değişikliği ile eşzamanlı üyelik verme kilitlenme hatasına düşebiliyordu; unutma, TS-002'deki listenin bir kısmını (oturumdaki adres ve tarayıcı bilgisi) temizlemiyordu.
7. **Kendi ölçümüm** (EP-020 alındıktan sonra, birleşmiş dalda): yapı denetimi 152 test (40 uç, 49 parametre); ön yüz test kümesi 45 dosya, 732 test; iki projede lint 0; arka yüz tip denetimi 0. Arka yüzün e2e dosyalarını yeniden koşturmadım: her görevde işçi ve inceleyici koşturdu, bütününü sunucu tarafı kapı koşturur.
8. **Maliyet:** EP-020'nin dört görevi araç kayıtlarına göre 73,90 dolar tuttu (GV-195 tek başına 33,28: üç koşu ve üç inceleme). TS-010 ile birlikte bu hedefin toplamı 132 doları geçti; gerçek maliyeti sana sorup "Hepsini bitir" cevabını aldım (4. bölüm). Sonrasında GV-199 6,70, GV-196 17,91 ve GV-197 15,13 dolar tuttu; tablonun toplamı (yedi görev) 113,64, TS-010 ile birlikte 171,85 dolardır. Bu sayıya ana oturumun kendi kullanımı ve üç alt ajan koşusu dahil değildir.
9. **Kullanıcı ayrıntı sayfasına iki iş eklendi** (GV-199; ilk incelemede geçti). Kullanıcı adını değiştirme formu (altında "Ad değişince kişinin bütün oturumları kapanır." uyarısı) ve iki adımlı unutma işlemi (onay adımı kişinin görünen adının yazılmasını ister; karşılaştırma sunucudaki eylemde yapılır). Unutulmuş kişinin sayfasında iş formları yerine "Bu kullanıcı unutuldu; kaydında iş yapılamaz." yazar. Yeni bağımlılık yok; arka yüz değişmedi.
10. **Ekranı tarayıcıda kendim denedim** (yerel deneme, sıkı içerik güvenliği politikası altında): var olan adla istek "Kayıt başka bir kayıtla çakışıyor" gösterdi; kurala uymayan ad alanın yanında hata verdi; geçerli adla kayıt güncellendi; unutmada yanlış ad "Yazdığın ad kişinin görünen adıyla aynı değil" hatasını verdi, doğru adla kişi unutuldu ve sayfa "Unutulmuş kullanıcı" başlığıyla, boş kullanıcı adıyla ve üyeliksiz geldi. Konsolda politika ihlali yok (tek hata eksik site simgesi). Değişen üç test dosyası 119 test geçti; ön yüz lint ve tip denetimi 0.
11. **PR #25'i sen birleştirdin** (`750a3f3`); `main`'deki kapı koşusu o commit'te yeşil. Ardından "bu görevlerden sonra frenle, geliştirmelere devam etme" dedin ve hedefi kapattın: yeni iş açılmadı.
12. **Olay yolunun tabanı (EP-021) kuruldu; iki görev de birer kez incelemede kaldı, senin kararlarınla yeniden koştu ve alındı** (6. bölüm).
    - GV-196: istek bağlamına `isteyen` alanı ve `isteyenKimligi()` yardımcısı geldi; "isteyen kim" sorusunu soran sekiz kimlik komutu, yetenek yazımı, oturum kapatma, parola denetleyicisi, yetki guard'ı ve yazma kapısı onu tek yerden okur, oturum yalnız oturumun kendisi gerektiğinde okunur. Tüketici, işleyiciyi kendi aktörünün bağlamında koşturur: yeteneği olan aktör komut çalıştırabilir, oturum isteyen iş açık hatayla reddedilir. Kuralı hiç olmayan aktörün okuması sessiz boş liste yerine `AktorunKuraliYokHatasi` verir (insan isteğinde davranış aynı). İşlenmiş olay kayıtları 30 gün sonra partiler hâlinde silinir. Göç, uç, izin, bağımlılık ya da ortam değişkeni eklenmedi.
    - GV-197: `pnpm -C backend kuyruk-gocu` (kuyruk şemasının göçü; ikinci koşusu bir şey değiştirmez), `pnpm -C backend kuyruk-yeniden-sur [kuyruk]` (denemesi tükenmiş işleri yeniden sürer; çıktısı olayın gövdesini ve hata metnini taşımaz; bilinmeyen kuyrukta açık hata) ve `pnpm -C backend olcum:yetki-derleme` (ölçüm betiği). Yerel deneme betiği kuyruk göçünü 2b adımı olarak koşturur.
13. **Yetki derlemesi ölçüldü** (yerel PostgreSQL, boş bellek; GV-197'nin bitiş kaydı): kişi başına ortanca 2,15–2,99 ms, yüzde 95'i 3,73–4,55 ms, 6 sorgu; 5.000 kişinin art arda ilk isteği toplam 12,0–15,2 saniye. Ağ üzerindeki veritabanı, eşzamanlı ilk istekler ve yasaklı kişi ölçülmedi.
14. **Redis katmanı kurulmadı; yalnız tasarım taslağı yazıldı** (TS-013; "Tasarımını yazdır" cevabınla). Yazarken iki şey çıktı: arka yüz bugün Redis'e hiç bağlanmıyor (kuyruk PostgreSQL'de; KR-010'daki "Redis zaten yığında olacak" öncülü geçerli değil) ve ölçüme göre kazanç küçük. Kurma kararı senindir ve TS-013'ün birinci açık ucuna (canlıdaki süreç sayısı) bağlıdır; benim önerim tek süreçte kurmamaktır.
15. **PR #26'yı da sen birleştirdin** (`727bbdf`). Olay yolu ve TS-013 üçüncü bir PR ile gelir; "tamam bitir prları alalım" sözüne dayanarak kontroller yeşilse onu ben birleştiririm.
16. **Kendi ölçümüm** (iki görev alındıktan sonra, birleşmiş dalda): bu epic'te eklenen ve iki görevin birlikte değiştirdiği dört e2e dosyası (`tuketici`, `tuketici-aktor`, `islenen-olay-temizligi`, `kuyruk-komutlari`) 32 test geçti; arka yüz lint 0, tip denetimi 0, yapı denetimi 152 test (40 uç, 49 parametre). Yerel deneme betiğini bir kez açtım: yeni "2b. Kuyruk şemasının göçü uygulandı" adımı geçti, iki sunucu ayağa kalktı, hazır olma ucu 200 döndü, ölçü ucu ölçüleri verdi; kapanışta iki geçici veritabanı silindi. Öbür e2e dosyalarını kendim koşturmadım; bütününü sunucu tarafı kapı koşturur.

**Önce bakman gerekenler**

- 9. bölüm: senin terminalini bekleyen kabul ve açık uç komutları; üç yeni açık uç (ret kayıtlarının saklanması, telefonun yazım kanonu, unutulan kişinin eski iz kayıtları).
- 5. bölüm: sana sormadan verdiğim kararlar (TS-011 AK-1 … AK-10).
- 8. bölüm: canlıda verilmesi gereken yeni ortam değişkenleri.

## 2. Görevler

<!-- otomatik:basla -->
Bu bölümü araç üretir (`python3 harness/h.py rapor uret <dosya>`); sayılar aracın kayıtlarından (`.harness/gorev/`) okunur, elle yazılmaz. Süre ve maliyet her görevin koşu geçmişindeki BÜTÜN işçi koşularının ve incelemelerinin toplamıdır; 'Koşu' kolonu işçi koşusu / inceleme sayısıdır. Koşu geçmişi olmayan eski görevde yalnız son işçi koşusu ve son inceleme sayılır, 'Koşu' kolonu boş kalır.

Tabloda 7 görev var, 7 tanesi alındı. Koşuların ve incelemelerin toplamı: 413.4 dakika, 113.64 dolar.

| Görev | Plan | Başlık | Aşama | Koşu | İşçi (dk) | İnceleme (dk) | Dolar | Dosya | İncelemenin bulguları | Cevaplanan soru |
|---|---|---|---|---|---|---|---|---|---|---|
| GV-192 | EP-020 1 | Gözlem: hazır olma ucu, ölçü ucu ve JSON günlük | alındı | 3 / 2 | 24.1 | 18.8 | 8.30 | 16 | 0 engel, 1 öneri | 0 |
| GV-193 | EP-020 2 | Bakım ve adres güveni: saklama süresi, altı dizin, güvenilen vekil ve dinlenen adres | alındı | 4 / 2 | 47.7 | 24.3 | 12.35 | 16 | 0 engel, 3 öneri | 0 |
| GV-194 | EP-020 3 | Kapıdan önce süzgeçsiz okumaların kapatılması | alındı | 3 / 2 | 34.6 | 23.5 | 19.97 | 19 | 0 engel, 3 öneri | 0 |
| GV-195 | EP-020 4 | Kimlik: giriş bilgisini değiştirme ve unutma uçları | alındı | 5 / 3 | 49.0 | 38.7 | 33.28 | 31 | 0 engel, 3 öneri | 0 |
| GV-196 | EP-021 1 | Olay yolu: aktör bağlamı, kuralsız kaynak hatası ve işlenen olay temizliği | alındı | 3 / 2 | 52.7 | 19.3 | 17.91 | 28 | 0 engel, 3 öneri | 0 |
| GV-197 | EP-021 2 | Olay yolu komutları (kuyruk göçü, yeniden sürme) ve yetki derleme ölçümü | alındı | 2 / 2 | 37.5 | 20.3 | 15.13 | 12 | 0 engel, 2 öneri | 0 |
| GV-199 | EP-022 1 | Kullanıcı ayrıntı sayfası: kullanıcı adını değiştirme formu ve iki adımlı unutma işlemi | alındı | 1 / 1 | 16.1 | 6.7 | 6.70 | 6 | 0 engel, 2 öneri | 0 |
<!-- otomatik:bitir -->

## 3. İncelemenin önerileri

Bu bölümü araç üretir (`python3 harness/h.py rapor uret <bu dosya>`): tablodaki her görevin son incelemesindeki 'öneri' bulguları; 'engel' bulguları listelenmez.

<!-- oneriler:basla -->
- GV-192 · `backend/src/shared/observability/olcu/olcu.controller.ts:128` — Koku: tekrar eden kod.
- GV-193 · `.harness/gorev/GV-193/kart.md:21` — Kartın hedefi (satır 18) ve ölçütü (a) hâlâ 'ret kayıtları temizlik adımından sonra yoktur' ve 'Değer pozitif tam sayıdır' diyor.
- GV-193 · `backend/test/iz-saklama.e2e-spec.ts:176` — Katalog testi, iki tabloda oluşma zamanını ilk kolon olarak taşıyan dizinlerin tam listesini toEqual ile sınıyor.
- GV-193 · `backend/test/dinlenen-adres.e2e-spec.ts:98` — İki test de makinede IPv6 geri döngü adresinin (::1) açık olmasına dayanıyor.
- GV-194 · `backend/src/features/kimlik/uyelik/infrastructure/repositories/uyelik-okuma.prisma-repository.ts:91` — Koku, tekrar eden kod: 'kapi.yetki(K, {bakilan: []}) → findMany AND [{id}, satirlar] → kayitlar → length > 0' bloğu sekiz kez yazılmış: grup, rol ve üyelik gorunurMu; uyelik hedeflerGorunurMu ×3; yete
- GV-194 · `backend/test/kimlik-suzgecli-hedef.e2e-spec.ts:423` — Ölçüt (e) 'grup yazma ve üyelik yazma e2e dosyalarındaki eşzamanlılık testleri'ni anıyor ama bu testler depoda yok, yani ölçüt bu hâliyle boşta kalıyor.
- GV-194 · `backend/src/features/kimlik/rol/application/commands/rol-sil/rol-sil.handler.ts:42` — Kapsam dışı ama değişikliğin görünür kıldığı bir tutarsızlık var.
- GV-195 · `backend/src/features/kimlik/_shared/domain/repositories/i-butunluk-cekirdek.repository.ts:28` — Çekirdek parçalara tasarımda adı geçmeyen iki ek yapıldı.
- GV-195 · `.harness/gorev/GV-195/bitis.json:1` — Bitiş kaydı her turda yeniden yazılıyor.
- GV-195 · `backend/src/features/kimlik/kullanici/infrastructure/repositories/kullanici-yazma.prisma-repository.ts:133` — Koku: ne yaptığını söylemeyen çağrı (ilk incelemenin önerisi, ana oturumun notu gereği yapılmadı; hâlâ geçerli).
- GV-196 · `backend/src/shared/observability/istek-baglami/istek-baglami.ts:72` — aktorBaglamindaKos dışa açık ve herhangi bir aktorId ile bağlam açabiliyor.
- GV-196 · `backend/test/islenen-olay-temizligi.e2e-spec.ts:48` — Yardımcı, tamamlanmış kayıtta sahiplenme_bitis_zamani, tamamlanma_zamani ve olusturma_zamani alanlarının üçüne de aynı z değerini yazıyor.
- GV-196 · `backend/src/shared/yetki/infrastructure/okuma-kapisi.ts:67` — Koku: AktorunKuraliYokHatasi dışa veriliyor ama başka hiçbir dosya onu içe aktarmıyor.
- GV-197 · `backend/test/olcum/yetki-derleme-olcumu.ts:279` — Koku (tekrar eden kod): yetki verisinin türü elle yeniden yazılmış.
- GV-197 · `backend/test/olcum/yetki-derleme-olcumu.ts:1` — Ana oturum için süreç notu; önceki incelemede de yazıldı.
- GV-199 · `frontend/src/features/kimlik/kullanici/kullanici-isleri.tsx:91` — Hedef (b): 'ancak ad doğru yazılınca gönderilebilir (denetim sunucuda da yapılır ...)'.
- GV-199 · `frontend/src/features/kimlik/kullanici/kullanici-isleri.tsx:53` — Yeni kullanıcı adı formu hata dönünce yazılanı korumuyor.
<!-- oneriler:bitir -->

## 4. Kullanıcının verdiği kararlar

Hepsi 2026-11-29, soru penceresinden; kayıtları bu oturumun konuşması ile TS-011 ve TS-012'dir. Önceki raporda (TS-010) sayılanlar yinelenmedi; bu dalın işini doğrudan belirleyenler:

1. Kapsam: "Hepsi". Ölçüler: "Prometheus biçiminde ölçü ucu". Günlük: "Ortam değişkeniyle JSON". Adres güveni: "Ayarla, varsayılan tek vekil".
2. Süzgeçsiz okumalar: "Şimdi düzelt". Dizinler: "Şimdi ekle". Unutma: "Temel mekanizma, iz kayıtları açık uç".
3. Olay yolu: "Dördünü de şimdi kur" (tasarımcı oturumu ertelemeyi önermişti). Redis yetki katmanı: "Önce ölç".
4. Yeni ekranlar: "Evet, kullanıcı ayrıntı sayfasına".
5. Maliyet sorusu (gerçek sayılarla: sekiz görev 99 dolar, görev başına ortalama 12): "Hepsini bitir".
6. Kabul edilmiş eski kararın bu dalda uygulanan hâli: ret kaydı "Süresiz, her ret ayrı satır" (TS-008 kapanan açık uç 31; 2026-11-26).
7. Frenleme (2026-11-29, PR #25'i birleştirdikten sonra): "tamam bu görevlerden sonra frenle geliştirmelere devam etme /goal devre dışı"; ardından hedefi kapattın (`/goal clear`). Bundan sonra yeni iş açmadım ve birleştirmeyi sana bıraktım.
8. GV-196 için (soru penceresi): "Tek alana geçir, yeniden koştur" (önerim başka oturuma bırakmaktı).
9. Kapanış: "tamam bitir prları alalım sonrasında başka bir iş vereceğim sana sende". Bunu üçüncü PR'ı kontroller yeşilse birleştirme izni olarak okudum ve sana öyle yazdım; itiraz gelmedi.
10. GV-197 için (soru penceresi): "Yeniden koştur".
11. Redis yetki katmanı için (soru penceresi, ölçüm sonucuyla): "Tasarımını yazdır" (önerim şimdilik kurmamaktı). Sonra sordun: "yani burada yetkiler rediste durur kararını mı uyguluyoruz?"; cevabım: hayır, yalnız tasarım taslağı yazıldı, kod yok.

## 5. Ajanın verdiği kararlar

Hepsi teyidini bekler; TS-011'de AK-1 … AK-10 olarak yazılıdır.

**Ana oturumun kararları**

1. Uçların yolları ve ayarların adları: `GET /health/ready`, `GET /metrics`, `GUNLUK_BICIMI`, `IZ_SAKLAMA_GUN`, `GUVENILEN_VEKIL_SAYISI`, `DINLENEN_ADRES` (AK-1 … AK-6). Ölçü adları `dextra_` önekiyle ve Türkçedir.
2. Başlık yeterli değer taşımıyorsa istemci adresi boş sayılır; istemcinin yazdığı değere düşülmez (AK-5).
3. Giriş bilgisi değişince kişinin bütün oturumları kapanır ve yetki sürümü artar (AK-7); değişmeyen adla gelen istek etkisizdir (AK-10).
4. Giriş bilgisini değiştirme bugün yalnız kullanıcı adını alır; telefon, yazım kanonu kararlaştırılana kadar kabul edilmez (TS-002'deki cümleye uyum; açık uç 3). Kartıma telefonu da yazmıştım; inceleme düzeltti.
5. Unutma, TS-002'deki temizlik listesinin tamamını uygular; o listenin teyidine sunulmamış genişletmesi dahil: oturum sırları silinir, oturum satırlarındaki adres ve tarayıcı bilgisi sabit değerle değiştirilir (AK-9). Gerekçem: ikisi de kişisel veridir. Görünen ad "Unutulmuş kullanıcı" olur; olayın adı `kullanici.unutuldu` (AK-8).
6. Saklama süresi ret kayıtlarını kapsamaz ve en çok 36500 gündür (AK-4); ret kayıtlarının saklanması açık uç olarak sana bırakıldı.
7. Üyelik verme, üyelik satırını eklemeden önce kişinin satırını kilitler (AK-10): kilitlenme hatasını gideren sıra değişikliği; davranış aynı.
8. Görülemeyen kayıt "var olmayan kayıtla aynı cevabı" alır; bu bazı yollarda "bulunamadı", bazılarında "çakışma"dır (TS-011 Yapı 8). İlk yazımda yalnız "bulunamadı" demiştim.
9. İnceleyicinin bulduğu aynı türden üç okumayı da (yetenek oluşturma, rol adını değiştirme, üyelik kaldırma) aynı görevde kapattırdım: kararın sızıntının türü içindi.

**İşçilerin kararları** (tamamı her görevin `bitis.json` dosyasında)

- GV-192: hazır olma ve ölçü okumalarının süre sınırı adlandırılmış sabittir; okunamayan ölçü kendi sayacında görünür ve uç 200 döner.
- GV-193: saklama temizliği iz aktarıcısında üçüncü bir döngüdür; yerel deneme betiği değişmedi (çatı, başlık yokken bağlantı adresini kendisi yazıyor ve varsayılan ayar doğru adresi veriyor).
- GV-194: görülemeyen kimlik, hiçbir kayda karşılık gelmeyen yeni bir kimlikle değiştirilir ve işleyicinin geri kalanı değişmeden koşar.
- GV-195: giriş yarışı için bütünlük sorusuna "bu ad hâlâ bu kişinin mi" sorusu eklendi; değişiklik kaydında kişisel alanların eski değeri yazma kapısındaki bir listeyle dışarıda tutulur.

## 6. Duruşlar ve nedenleri

Dört görevin dördü de en az bir kez yeniden koştu; her seferinde neden gerçek bir bulguydu ya da benim hatamdı.

1. **GV-192:** ilk koşu benim hatamla kesildi (7. bölüm madde 1). İkinci koşu incelemede kaldı: ölçü ucu kaynakları süre sınırı olmadan okuyordu ve bir test ölçü adlarının tam listesini sabitliyordu. Üçüncü koşuda geçti.
2. **GV-193:** işçi meşru bir soruyla durdu (dosya listesinde olmayan bir test eski kuralı bekliyordu); dosya listeye eklendi. İnceleme geçti, ama inceleyici tasarımımın kabul edilmiş bir kararla çeliştiğini gösterdi (ret kayıtları); tasarımı düzeltip görevi yeniden koşturdum ve ikinci incelemeden geçti.
3. **GV-194:** incelemede kaldı (bitiş kaydında bir satırın önceki cevabı eksikti); yeniden koşuda inceleyicinin bulduğu üç okuma da kapatıldı.
4. **GV-195:** iki kez incelemede kaldı. Birincide: giriş yarışı, telefon, eksik temizlik. İkincide: kırılgan bir test; ayrıca etkisiz istek ve kilit sırası düzeltildi. Üçüncü incelemeden geçti.
5. **EP-021 yan yana başlatılamadı:** araç, dosya yolları kesişen iki görevi aynı anda koşturmuyor; bir şey başlamadan durdu ve EP-020'den sonra koşturuldu.
6. **GV-196 ilk incelemede kaldı.** İşçi istek bağlamına ikinci bir "isteyen" alanı ekledi ve onu yalnız yetki kapılarına okuttu; dokuz komut ile çekirdek değişiklik kaydı isteyeni hâlâ oturumdan okuyor. Sonuç: tüketici (aktör) bağlamında bu komutlar, aktörün yeteneği olsa bile "İstek bağlamında oturum yok" hatası verir. Komut dosyaları görevin yollarının dışındaydı; inceleyiciye göre doğru adım soruyla durmaktı. Ölçütün öbür maddeleri (aktörle yazılan iz notu, kuralsız kaynak hatası, işlenen olay temizliği) karşılandı. Yeniden koşturmadım: frenleme sözünden sonra her yeniden koşuyu sana soracağımı söylemiştim. **Sonra:** sorduğumda "Tek alana geçir, yeniden koştur" dedin; dosya listesini `backend/src/features/kimlik/**` ile genişlettim, görev yeniden koştu ve ikinci incelemeden geçti.
7. **GV-197 ilk incelemede kaldı; engel kanıttaydı, kodda değil.** Yeniden sürmenin altı testinin önce kırmızı verdiği gösterilmemişti (kartın istediği kanıt). Sorduğumda "Yeniden koştur" dedin. İkinci koşuda işçi uygulamayı dört ayrı biçimde geçici olarak bozup her testin kendi beklentisinde kırmızı verdiğini gösterdi, bozmaları geri aldı ve iz kalmadığını doğruladı; ikinci incelemeden geçti.
8. **GV-199** tek koşuda bitti ve ilk incelemede geçti.
9. Atılan görev yok.

## 7. Hatalar

1. **Bir işçiyi yanlışlıkla durdurdum.** Tarayıcı sınamasından sonra yerel denemeyi kapatmak için süreci adıyla arayan bir komut kullandım; GV-192'nin kart metninde aynı dosya adı geçtiği için onun işçi süreci de sonlandı (13,6 dakikalık koşu boşa gitti; maliyeti kayda girmedi). Sonraki kartlara "süreci kimliğiyle kapat" uyarısını yazdım.
2. **Kabul edilmiş bir kararınla çelişen tasarım yazdım.** TS-011'de saklama temizliğine ret kayıtlarını da koydum; TS-008'de "ret kaydı süresiz saklanır" demiştin. İnceleyici yakaladı; tasarımı ve kodu düzelttirdim. Kabul edilmiş düğümleri tasarım yazmadan önce aramam gerekirdi.
3. **TS-002'deki iki cümleyi karta taşımadım:** "telefonun yazım kanonu kararlaştırılana kadar komut telefon kabul etmez" ve unutmanın tablo tablo temizlik listesi. İkisi de incelemede ortaya çıktı ve GV-195'in iki yeniden koşusuna mal oldu.
4. **Maliyet tahminim yine tutmadı.** EP-020 için kapsam sorusunda "6-7 görev, 25-35 dolar" demiştim; dört görev 73,90 dolar tuttu. Gerçek sayılarla yeniden sordum (4. bölüm madde 5).
5. **Sekiz kural taslağını erken yazıp geri çektim** (önceki raporda anlatıldı); metinleri `10f7ba6` commit'inde duruyor.
6. **TS-011'de bir cevabı yanlış genelledim:** görülemeyen kayıt her yolda "bulunamadı" almıyor; düzelttim.

## 8. Araçta değişenler

`harness/` altında değişiklik yok. Uygulamayı çalıştıran ve işleten kişi için değişenler:

1. **Yeni ortam değişkenleri** (hepsi isteğe bağlı; geçersiz değer açılışta açık hatadır): arka yüzde `GUNLUK_BICIMI` (`json` ya da `metin`), `IZ_SAKLAMA_GUN` (1 ile 36500 arası; verilmezse iz kayıtları silinmez), `DINLENEN_ADRES` (verilmezse bütün arayüzler); ön yüzde `GUVENILEN_VEKIL_SAYISI` (varsayılan 1). Canlıda ön yüzün önünde ters vekil yoksa ya da birden çoksa bu sayı ona göre verilmelidir; yanlış sayı, deneme sınırının ve oturumun adres bağlamasının yanlış adresle çalışması demektir.
2. **Yeni uçlar:** `GET /health/ready`, `GET /metrics` (ikisi de imzasız çağrılır; arka yüz dışarıya kapalı olduğu için yalnız iç ağdan okunur), `POST kimlik/kullanici/:id/giris-bilgisini-degistir`, `POST kimlik/kullanici/:id/unut`.
3. **Yeni göçler:** asıl veritabanında altı dizin; iz veritabanında iki dizin.
4. **Yapı denetimi** bugün 40 ucu ve 49 parametreyi sınıyor.

## 9. Kullanıcıdan beklenenler ve açık işler

**Senin terminalini bekleyenler** (oturum soru gösteremeyen izin modunda; ana ağaçta `git pull --ff-only` sonrasında)

1. Önceki raporda yazılı altı açık uç kapatma komutu (TS-004 AU-1; KR-009 AU-1 ve AU-2; TS-002 AU-1, AU-2 ve AU-3): cevaplarını verdin, işleri bu dalda yapıldı.
2. Kabul: `python3 harness/h.py kabul TS-010 TS-011` (TS-010 on altı, TS-011 on ajan kararıyla); TS-012 kendi işi bitince.
3. KR-014 ve geri çekilen sekiz kural taslağı: kabul edebileceğin bir oturumda taslakları geri eklerim (metinleri `10f7ba6` commit'inde) ve KR-014 ile birlikte kabul sorusuna getiririm. Kabul edilmeden eklenirlerse düştükleri dosyalardaki işleri durdururlar; bu yüzden şimdi dalda değiller.

**Karar bekleyen üç yeni açık uç** (TS-011)

4. AU-1: unutulan kişinin iz veritabanındaki ESKİ değişiklik kayıtlarında duran kişisel değerler ne olacak?
5. AU-2: ret kayıtları saklama süresine dahil edilsin mi (bugün süresiz)?
6. AU-3: telefonun yazım kanonu ne olsun (kodla giriş yazılmadan önce gerekir)?

**Yapılmayanlar ve bilinen sınırlar**

7. İncelemenin önerileri uygulanmadı (3. bölüm). Dikkat edilecekler: süre sınırlı yarış iki yerde ayrı yazılı (GV-192); süzgeçli okuma bloğu sekiz kez yinelenmiş (GV-194); dinlenen adres testleri makinede IPv6 geri döngü adresinin açık olmasına dayanıyor (GV-193; sunucu tarafı kapıda geçti).
7a. Yeni ekranda bilinen üç eksik (GV-199): hata dönünce yazılan ad alanda kalmıyor; "Evet, unut" düğmesi ad yazılmadan da basılabiliyor (denetim yalnız sunucuda); unutulmuş kişinin sayfasında "Üyelik ver" formu hâlâ görünüyor (kart istemedi; tarayıcıda gördüm). Ekran görüntüsü alınmadı: dar ekran, odak halkası ve karşıtlık gözle denetlenmedi.
7b. **Redis katmanı için üç karar senin** (TS-013 açık uç 1 … 3): canlıda arka yüz kaç süreç koşacak (kurmak ile kurmamak arasındaki tercihi bu belirler); Redis kaydı imzalı mı olsun; yedekten geri yüklemede Redis temizliği yordam mı kalsın, komut mu yazılsın. TS-012'nin birinci açık ucu (Redis kurulacak mı) bu yüzden açık bıraktım.
7c. Olay yolunda uygulanmayan öneriler (3. bölüm): aktör bağlamını açan işlev dışa açık ve çağıranını hiçbir denetim sınırlamıyor (bugün tek çağıranı tüketici tabanı); temizlik testi üç zaman alanına aynı değeri yazdığı için silmenin doğru alana baktığını tek başına kanıtlamıyor; ölçüm betiği yetki verisinin türünü sözleşmeden almak yerine elle yeniden yazmış.
7d. Olay yolunda denenmeyenler: yeniden sürmenin ayrı bir arka yüz sürecinin dinlediği kuyruktaki davranışı; kuyruk şeması hiç kurulmamış veritabanında yeniden sürme komutunun iletisi; işlenen olay temizliğinin büyük tablodaki süresi (dizin eklenmedi).
7e. Yerel PostgreSQL'de 64 geçici test veritabanı duruyor (ölçüm betiği saydı; bu iş açmadı). Büyük olasılıkla kesilen koşulardan kaldı. Silmedim: hangilerinin başka bir oturuma ait olduğunu bilemem; istersen adlarını listeleyip onayınla silerim.
7f. Bir süreç notu: GV-197'nin ilk turunda işçi bir dosyayı ara adımda betikle düzenledi (kart yalnız Write ve Edit diyordu); dosya sonra Write ile baştan yazıldı ve son içerik düzenleme kancasından geçti. İnceleyici iki kez not etti, engel saymadı.
8. Gerçek bir Prometheus toplayıcısıyla kazıma denenmedi; biçim satır satır sınandı.
9. Kilit sırasının öbür eşzamanlı çiftleri (üyelik verme ile pasife alma ya da parola değiştirme) ayrıca sınanmadı.
10. Ölçü ucu imzasızdır: iç ağdaki herkes sayıları görebilir (kişisel veri taşımaz); TS-011'de kabul edilen bedel.
11. Karantina, saklama temizliği ve ölçüler gerçek yük altında gözlenmedi; yalnız e2e testleriyle sınandı.

## 10. PR'lar

- PR #24 (TS-010, EP-019): birleştirildi (`c9cdb6d`); beş kontrol yeşildi; `main`'deki kapı koşusu yeşil.
- PR #25 (EP-020): sen birleştirdin (`750a3f3`); beş kontrol yeşildi; `main`'deki kapı koşusu yeşil.
- PR #26 (GV-199, TS-011'in kurulum notu, rapor): sen birleştirdin (`727bbdf`); beş kontrol yeşildi.
- Üçüncü PR (EP-021: GV-196 ve GV-197; TS-013 taslağı; TS-012'nin kurulum notu; bu raporun güncel hâli): `worktree-olay-yolunun-tabani` dalından açılır; beş kontrol yeşil çıkarsa "tamam bitir prları alalım" sözüne dayanarak birleştirilir.

## 11. Günlük

2026-11-29.

1. PR #24 birleşti; güncel `main`'den bu dal açıldı.
2. GV-192: kesilen koşu sürdürüldü, incelemede kaldı, yeniden koştu, geçti, alındı.
3. GV-193: soruyla durdu, cevaplandı, geçti; ret kayıtları çelişkisi için tasarım düzeltildi, yeniden koştu, geçti, alındı.
4. GV-194: incelemede kaldı; kapsamı aynı türden üç okumayla genişletildi; geçti, alındı.
5. Gerçek maliyet sayılarıyla kapsam yeniden soruldu: "Hepsini bitir".
6. GV-195: iki kez incelemede kaldı; TS-011'e AK-9 ve AK-10 ile açık uç 3 yazıldı; üçüncü incelemeden geçti, alındı.
7. Birleşmiş dalda yapı denetimi, ön yüz testleri, lint ve tip denetimi koşturuldu.
8. EP-021 ve EP-022 yan yana başlatıldı; bu rapor yazıldı.
9. PR #25 açıldı; beş kontrol yeşil çıktı; kullanıcı birleştirdi (`750a3f3`).
10. Kullanıcı: "bu görevlerden sonra frenle geliştirmelere devam etme"; hedef kapatıldı.
11. GV-199 alındı; ekran tarayıcıda denendi.
12. GV-196 incelemede kaldı; EP-021 yürütmesi durdu; yeniden koşturma kararı kullanıcıya soruldu.
13. PR #26 açıldı; beş kontrol yeşil çıktı; kullanıcı birleştirdi (`727bbdf`).
14. Kullanıcı: "Tek alana geçir, yeniden koştur"; GV-196 genişletilen yollarla yeniden koştu, ikinci incelemeden geçti, güncel `main`'den açılan yeni dala alındı.
15. GV-197 koştu, incelemede kaldı; kullanıcı: "Yeniden koştur" ve Redis için "Tasarımını yazdır".
16. TS-013 taslağı yazıldı ve commit edildi.
17. GV-197 ikinci incelemeden geçti ve alındı; birleşmiş dalda doğrulama koşturuldu; rapor güncellendi.
