# Yerel deneme

`node scripts/yerel-deneme.mjs` uygulamanın tamamını yerelde açar; iki kipi vardır.

- **Geçici kip (bayraksız):** yerel PostgreSQL'de `dextra_test_yerel_` önekli iki geçici veritabanı (asıl, iz) açar ve göçleri uygular; belirteç anahtar çiftini ve aracı katman sırrını bellekte üretir; backend'i derleyip tohum ve kurulum komutlarını koşturur; backend'i ve derlenmiş ön yüzü başlatır. Kapanınca iki veritabanı silinir; her koşu sıfırdan başlar.
- **Kalıcı kip (`--kalici`):** geçici veritabanı açmaz, hiçbir veritabanını silmez; yerel `dextra` ve `dextra_iz` veritabanlarının bekleyen göçlerini uygular (uygulanmışsa bir şey yapmaz), tohumu koşturur (yinelenebilir) ve uygulamayı onların üstünde açar. `hazır` satırı kipi ve veritabanlarının adlarını yazar.
- **Kalıcı kipte göçten önce yasak taraması:** göçler uygulanmadan önce derlenmiş tarama komutu (`pnpm -C backend yasak-tarama`; `backend/src/yasak-tarama.ts`) koşar: canlı yasakları koşan kodun şemasıyla karşılaştırır, yalnız okur. Tarama uygulamayı açtığı için kalıcı kipte anahtar çifti (3) ve derleme (4a) göçlerden önce yapılır; sıra 1, 3, 4a, 1b (tarama), 2, 2b (kuyruk göçü), 4b… olur. Bozulacak yasak yoksa (ya da yetenek tablosu ya da tablonun `giremez` ve `oncelik` kolonları henüz yoksa; ilk kurulumdaki boş veritabanı gibi) tek satırlık sonucu yazılır ve betik devam eder. Bozulacak yasak varsa göçler **uygulanmaz**: her yasak (yetenek kimliği, kaynak, eylem, neden) listelenir, "listedeki her yasağı düzeltin ya da silin, sonra betiği yeniden başlatın" yazılır ve betik 1 ile durur. Geçici kipte (boş veritabanı) tarama koşmaz. Komut elle de koşturulabilir: bozulacak yasak yoksa (yetenek tablosu hiç yoksa da) 0, varsa 2, tarama hata verirse 1 ile çıkar. Elle koşu için uygulamanın açılışta istediği ortam değişkenlerinin hepsi verilir; biri eksikse komut 1 ile çıkar: `DATABASE_URL`, `IZ_DATABASE_URL`, `KIMLIK_IMZA_OZEL_ANAHTAR`, `KIMLIK_IMZA_ACIK_ANAHTAR` (PEM biçiminde RSA anahtar çifti) ve `ARACI_KATMAN_SIRRI`.
- **Kuyruk göçü (`pnpm -C backend kuyruk-gocu`; `backend/src/kuyruk-gocu.ts`):** iş kuyruğunun tablolarını asıl veritabanının `kuyruk` şemasına kurar ya da günceller. Uygulama açılırken kuyruğun şemasını kendisi kurmaz ve başka bir adım da kurmaz; bu yüzden betik onu iki kipte de derlemeden ve asıl göçlerden sonra koşturur (adım 2b; sıra geçici kipte 1, 2, 3, 4a, 2b, 4b…, kalıcı kipte 1, 3, 4a, 1b, 2, 2b, 4b…). Uygulanmış göçü yeniden uygulamaz: ikinci koşusu bir şey değiştirmez. Yalnız `DATABASE_URL` ister; başarıda 0, hatada 1 ile çıkar. Canlıda yayın adımında da elle koşturulur.
- **Başarısız işleri yeniden sürmek (`pnpm -C backend kuyruk-yeniden-sur [kuyruk]`; `backend/src/kuyruk-yeniden-sur.ts`):** betik bunu koşturmaz; elle çağrılır. 8 denemesi biten iş kuyrukta "başarısız" durur ve silinmez (sayısı `/metrics` ucundaki `dextra_kuyruk_basarisiz_is` ölçüsündedir). Komut adı verilen kuyruğun, ad verilmezse bütün kuyrukların başarısız işlerini deneme sayısı sıfırlanmış olarak bekleyenlere geri koyar; işi kuyruğu dinleyen çalışan backend işler. Olayı daha önce tamamlamış tüketici onu atlar, ikinci etki olmaz. Sonucu `Yeniden sürülen iş: <sayı>` satırıdır; ondan önce uygulamanın açılış günlük satırları (`[Nest] … LOG`) da yazılır. Olayın gövdesini ve işin hata metnini yazmaz. Başarısız iş yoksa `0` yazar ve 0 ile çıkar; adı verilen kuyruk yoksa (hiç iş almamış ve hiç dinlenmemişse) `<ad> kuyruğu yok` yazar ve 1 ile çıkar. Yalnız `DATABASE_URL` ister.
- **Kalıcı kipte ne kalır, ne düşer:** veri (kullanıcılar, parolalar, tohum) kapanışta durur. Anahtar çifti her başlatmada yeniden üretildiği için açık oturumlar düşer; yeniden giriş yapılır.
- **`--kurulum`:** yalnız `--kalici` ile birlikte verilir; kurulum komutunu koşturur ve ilk yöneticinin parola belirleme adresini yazar (yeni kod eskisini geçersiz kılar). İlk yöneticinin parolası henüz yoksa (ilk açılışta) gerekir; yoksa kurulum koşmaz, yalnız bir not yazılır.
- **İlk yöneticinin kullanıcı adı (`ILK_YONETICI_ADI`):** kimlik kurulum göçü ilk SuperAdmin'in kullanıcı adını koddan değil bu ortam değişkeninden alır (KR-019); ad giriş ucundaki gibi küçük harfe çevrilir ve kullanıcı adı kuralına (küçük harf, rakam, nokta, tire, alt çizgi; 3-64 karakter) uymalıdır. Değişken yoksa, boşsa ya da kurala uymuyorsa tohum komutu (`pnpm -C backend tohum`) hiçbir satır yazmadan 1 ile durur ve iletisi değişkenin adını söyler. Betik tohum komutuna `ILK_YONETICI_ADI=superadmin` verir; uçtan uca testler de aynı değeri kendi ortamlarında (`backend/test/e2e-setup.ts`) verir. Göç bir veritabanında yalnız bir kez koşar: kalıcı kipte var olan veritabanında ad değişmez; adı değiştirmek isteyen yönetici giriş bilgisi değiştirme ucunu kullanır (betiğin yazdığı "kullanıcı adı" satırı o zaman güncel değildir).
- **Kurulum komutu (`pnpm -C backend kurulum [kullanıcı-adı]`):** bağlantıyı üreteceği kişiyi addan değil üyelikten bulur: canlı (Kök, SuperAdmin) üyeliği olan, sistem aktörü olmayan ve unutulmamış kişi. Böyle tek kişi varsa ona üretir (ad sonradan değiştirilmiş olsa da); birden çok kişi varsa kendiliğinden seçmez, adayların adlarını yazıp 1 ile durur ve kullanıcı adını argüman olarak ister; verilen ad bu koşulları taşımıyorsa da 1 ile durur. Hiç aday yoksa 1 ile durur.
- **Ortam değişkenleri:** `YEREL_BACKEND_KAPISI` ve `YEREL_ONYUZ_KAPISI` kapıları değiştirir (verilmezse 3001 ve 3100); yazılan adresler ve ön yüzün backend adresi bunları kullanır. Kalıcı kipte `YEREL_DATABASE_URL` ve `YEREL_IZ_DATABASE_URL` ikisi birlikte verilirse `dextra`/`dextra_iz` yerine onlar kullanılır; yalnız biri verilirse betik 1 ile çıkar. Ön yüz, parola belirleme bağlantısının kökü olan `UYGULAMA_ADRESI` ile de başlatılır; değeri ön yüzün yerel adresidir.
- **Önce:** `docker compose up -d postgres` ve bağımlılıkların kurulu olması (`pnpm install`); seçilen kapılar boş olmalı.
- **Başlatınca:** ilk yöneticinin kullanıcı adı ve parola belirleme adresi (`http://localhost:3100/parola-belirle?kod=...`) yazılır (kalıcı kipte yalnız `--kurulum` ile). `hazır` satırı görülünce ön yüz adresi açılır.
- **Gözlem uçları ve günlük biçimi:** backend'in `/health` ucu canlılığı söyler (betik ve sunucu tarafı kapı bunu çağırır); `/health/ready` asıl ve iz veritabanına birer sorgu atar, ikisi cevap verirse 200, değilse 503 ve hazır olmayan bağımlılığın adını döner; `/metrics` aktarıcı, kuyruk ve süreç ölçülerini Prometheus metni olarak verir (üçü de imza istemez). Betik ortamı backend'e geçirdiği için `GUNLUK_BICIMI=json` ile başlatılırsa backend günlüğü satır başına JSON yazar; değişken verilmezse ya da `metin` ise bugünkü okunur biçim kalır, başka değerde backend açılmaz.
- **Saklama, adres güveni ve dinlenen adres:** betik bu üç değişkeni de alt süreçlere geçirir. `IZ_SAKLAMA_GUN` verilirse backend iz veritabanındaki değişiklik ve erişim kayıtlarından o günden eski olanları saatte bir, partiler hâlinde siler (ret kayıtları hiçbir durumda silinmez); verilmezse hiçbir iz kaydı silinmez, 1 ile 36500 arasında tam sayı olmayan değerde backend açılmaz. `GUVENILEN_VEKIL_SAYISI` ön yüzün istemci adresini `x-forwarded-for` başlığının sondan kaçıncı değerinden okuyacağını söyler (varsayılan 1, önde tek ters vekil; pozitif tam sayı olmayan değer hatadır); betikte önde vekil yoktur ve varsayılan yine çalışır, çünkü başlık gelmeyince ön yüz sunucusu bağlantının adresini tek değer olarak kendisi yazar (tarayıcının kendi gönderdiği başlık ise vekilsiz kurulumda olduğu gibi kalır). `DINLENEN_ADRES` backend'in dinlediği adrestir (örnek `127.0.0.1`); verilmezse bütün arayüzler dinlenir.
- **Kapatmak:** Ctrl-C (ya da SIGTERM). Süreçler kapanır, betik 0 ile çıkar; geçici kipte iki veritabanı silinir, kalıcı kipte veritabanlarına dokunulmaz. Açılışta bir adım hata verirse süreçler kapanır (geçici veritabanları silinir, kalıcılar durur) ve betik 1 ile çıkar.
- **Hatalı kullanım:** bilinmeyen bayrak, tek başına `--kurulum` ya da iki veritabanı adresinden yalnız biri hiçbir şeye dokunmadan 1 ile çıkar.
- **Neye dokunmaz:** geçici kipte `dextra` ve `dextra_iz` veritabanlarına yazmaz (yalnız veritabanı açıp silmek için bağlanır); anahtar ve sırrı diske ya da ekrana yazmaz; izlenen dosyaları değiştirmez (derleme çıktıları yok sayılan `dist/` ve `generated/` klasörlerine gider). Veritabanını boşaltmak bu betiğin işi değildir.

## Giriş ve çıkışı denemek

**Bilinen cihaz çerezi (KR-018):** başarılı girişte ön yüz üç oturum çerezine (`dextra_erisim`, `dextra_yenileme`, `dextra_cihaz`) ek olarak `dextra_bilinen_cihaz` çerezini yazar. Bu çerez oturumdan bağımsızdır: çıkışta ve `/oturum-bitti` yolunda **silinmez**, tarayıcıda kalır. Hesabın deneme eşiği başkalarınca doldurulmuşken (dört adresten 5'er yanlış giriş) çerezsiz doğru giriş "Çok fazla deneme yapıldı" iletisine düşer, aynı giriş bu çerezle geçer. Kanıt her girişte yenisiyle döndürülür (eski değerin kopyası artık tanınmaz); parola değişince kişinin bütün kanıtları geçersiz olur.

**`/oturum-bitti` başka siteden gelen istekte çıkış yaptırmaz (KR-021, KR-022):** istek `Sec-Fetch-Site: cross-site` (ya da `same-site`) taşıyorsa yol önce erişim çereziyle arka yüze sorar. Oturum sunucuda açıksa çerezlere dokunmaz ve `/` adresine yönlendirir; oturum sunucuda kapanmışsa üç oturum çerezini siler ve `/giris`'e yönlendirir (bu yüzden başka siteden gelen bağlantı döngüye girmez). Erişim çerezi yoksa ya da arka yüze ulaşılamazsa çerezlere dokunmaz ve `/` adresine yönlendirir (erişim çerezi yokken silmeyi oradaki ara katman yapar). `same-origin`, `none` ya da başlıksız istekte arka yüze sormadan siler ve `/giris`'e yönlendirir.

**curl ile denemek:** giriş formu bir Server Action'dır; `GET /giris` sayfasındaki formun gizli `$ACTION_…` alanları alınıp kullanıcı adı ve parolayla birlikte `multipart/form-data` olarak, `Origin: http://localhost:3100` başlığıyla aynı adrese POST edilir; başarıda 303 ve `Location: /` döner, hata iletisi sayfanın `role="alert"` öğesindedir. Çerezler `-b`/`-c` ile bir çerez dosyasında tutulur. Ön yüz istemci adresini `X-Forwarded-For` başlığından okur; farklı adresler bu başlıkla taklit edilir. Oturum açıldığı adrese bağlıdır: aynı çerezlerle başka adresten (ya da başlıksız) gelen istek oturumu sunucuda kapatır, bu yüzden bir oturumun bütün istekleri aynı başlıkla gönderilir. Örnek: `curl -s -D - -o /dev/null -b <çerez-dosyası> -H 'X-Forwarded-For: <adres>' -H 'Sec-Fetch-Site: cross-site' http://localhost:3100/oturum-bitti`.

## Sunucu tarafı kapı

Geliştiricinin makinesindeki kapılar (git kancaları) atlatılabilir; aynı denetimler GitHub'da da koşar. İki iş akışı vardır (`.github/workflows/`). Bunların PR'ı birleştirmeyi engellemesi (main dalının koruma kuralı) ve ajanın GitHub'da hangi kimlikle çalıştığı kullanıcının GitHub ayarıdır; bu depodan kurulmaz.

- **`kapi.yml`:** main'e açılan her PR'da ve main'e her push'ta koşar; gizli değer kullanmaz, belirteci yalnız okur. Dört işi vardır:
  - `zincir`: `python3 harness/h.py denetle --dal` (pre-push kancasının koşturduğu komutun aynısı).
  - `arac-testleri`: `harness/test/test_*.py` dosyalarının her birini tek başına koşturur; hepsi koşar, kalanlar sonda adlarıyla yazılır.
  - `arka-yuz`: `docker compose up -d --wait postgres redis`, ardından `pnpm -C backend test` ve `pnpm -C backend test:e2e`.
  - `on-yuz`: `pnpm -C frontend test`.
- **`ozet.yml`:** main'e açılan PR'da `pull_request_target` ile koşar. Taban dalın kodu çalışır; PR'ın ucu çalışma ağacına çekilmez, yalnız git nesnesi olarak getirilir. `python3 harness/h.py ozet --taban origin/<taban dal> --uc pr/<PR numarası>` çıktısını PR'a tek yorum olarak yazar; sonraki koşular aynı yorumu yeniler.

**Aynı komutlar yerelde:**

```sh
python3 harness/h.py denetle --dal
for dosya in harness/test/test_*.py; do python3 "$dosya" || echo "KALDI: $dosya"; done
docker compose up -d --wait postgres redis
pnpm -C backend test && pnpm -C backend test:e2e
pnpm -C frontend test
python3 harness/h.py ozet --taban main
```

**Özet yorumu ne gösterir:** `ozet` ortak atadan uca kadarki farkı yalnız git nesnelerinden okur (commit edilmemiş değişiklik girmez, uçtaki kod çalışmaz); karar vermez, kapı değildir. Üç bölümü vardır, boş bölümde "yok" yazar:

1. *Kabule geçen düğümler:* uçta `kabul` olup tabanda kabul olmayan düğümler (`taslak → kabul`; uçta yeni eklenmişse `yeni → kabul`) ve sürümleri. `durum:` satırı elle çevrilmiş bir düğüm burada görünür. Baş bloğu okunamayan düğüm de burada "okunamadı" diye geçer.
2. *Kabul edilmiş düğümde değişiklik:* sürümü değişen (`1 → 2`), gövdesi değişip sürümü artmayan ("sürüm artmadı"), kabulden çıkan ya da silinen kabul düğümleri.
3. *Kapı dosyalarında değişiklik:* `harness/**`, `.claude/**`, `.github/**`, `harness.json`, `AGENTS.md`, `CLAUDE.md`, ESLint, TypeScript ve Vitest ayarları, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` ve tabandaki `harness.json`'un `korunan_ayar` desenleri; her biri eklendi, değişti ya da silindi diye.

`--taban` verilmezse taban dal uçtaki `harness.json`'dan okunur, yani uç onu değiştirebilir; güvenilmeyen uçta taban açıkça verilir.

**Görev oturumunun ortamı ve MCP (`harness.json`, `gorev` altında):**

- `gorev.ortam_izinli`: görev oturumuna, hazırlık komutuna ve ön kontrole geçen ortam değişkenleri. Sonu `*` ile biten öğe ön ektir (`LC_*`). Ayarda yazmıyorsa varsayılan liste geçerlidir: `PATH`, `HOME`, `USER`, `LOGNAME`, `SHELL`, `TMPDIR`, `LANG`, `LC_*`, `TERM`, `TZ`; ayarda yazıyorsa varsayılanın yerine geçer. `CLAUDE` ile başlayan değişkenler listede olsa da oturuma geçmez; oturuma ayrıca `HARNESS_GOREV`, `HARNESS_KOK` ve `HARNESS_ROL` verilir. Listede olmayan bir değişken (örneğin üst kabuktaki bir belirteç) işçiye de inceleyiciye de ulaşmaz.
- `gorev.mcp_roller`: `gorev.mcp` sunucularının hangi rollerdeki oturuma verileceği; varsayılan `["uygulayici"]`, yani inceleme oturumu MCP sunucusu almaz. İki rol sayılırsa ikisi de alır, boş listede hiçbiri almaz.

**Makineye özel değişken:** yalnız bu makinede gereken bir değişken (örneğin `SSH_AUTH_SOCK`) depoya girmeyen `harness.yerel.json` dosyasıyla eklenir. Dosya ana çalışma ağacının kökünde durur ve `.gitignore`'dadır:

```json
{ "gorev": { "ortam_izinli": ["SSH_AUTH_SOCK"] } }
```

Buradaki liste ayardaki (ya da varsayılan) listeye eklenir, onu daraltmaz. Aynı dosyadaki `gorev.yol` klasörleri görev komutlarının `PATH`'inin başına eklenir.
