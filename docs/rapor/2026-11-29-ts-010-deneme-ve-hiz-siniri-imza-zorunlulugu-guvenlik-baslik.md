# TS-010: deneme ve hız sınırı, imza zorunluluğu, güvenlik başlıkları (EP-019) — 2026-11-29

## Denetlemek için

- Planın güncel hâli: `python3 harness/h.py plan durum` · görevler: `python3 harness/h.py gorev durum`
- Bir görevin kartı, işçinin bitiş kaydı ve inceleme kaydı: ana çalışma ağacında `.harness/gorev/GV-NNN/` (`kart.md`, `bitis.json`, `inceleme.json`, `rapor.json`, `inceleme-rapor.json`)
- Raporsuz görev ve boş bölüm: `python3 harness/h.py rapor durum` · görev tablosunu yenilemek: `python3 harness/h.py rapor uret <bu dosya>`

## 1. Kısa özet

Bu rapor TS-010'un kurulmasını (EP-019) ve aynı gün verdiğin kararların bilgi tabanına işlenmesini kapsar. EP-019'un dört görevi ve bir düzeltme görevi alındı (tablo 2. bölümde; GV-192 sonraki epic'in koşan görevidir, bu PR'da kodu yoktur).

1. **TS-010 bu oturuma alındı ve kuruldu.** Öbür oturumun üç commit'i birleştirildi (senin sözün: "bu oturuma al"). KR-009 Seçim 9 ve TS-002'deki yayın şartı (sır sınayan uçlar deneme sınırı kurulmadan yayına çıkmaz) karşılandı.
2. **Deneme sınırı** (GV-188, GV-189, GV-198): giriş, yenileme, parola belirleme ve parola değiştirme uçları sınır altında. Aynı (hesap, adres) çiftinden 15 dakikada 5, aynı hesaptan 15 dakikada 20 başarısız denemeden sonrası sır sınanmadan 429 alır (`cok_deneme`, `Retry-After`). Sayaç asıl veritabanında yeni bir tablodadır (`deneme_sayaci`; göç `20261129000000_deneme_sayaci`). Sır sınayan uç `@DenemeSinirli()` işareti taşır; işaretsiz uçla uygulama açılmaz.
3. **Genel hız sınırı ve imza zorunluluğu** (GV-190): oturum başına dakikada 600, oturumsuz adres başına dakikada 300 istek; süreç belleğinde jeton kovası. Zincir: adres sayacı, kimlik, oturum sayacı, yetki. Sağlık ucu dışındaki her istek aracı katmanın imzasını ister; imzasız çağrılabilen uçların listesi tek yerdedir ve açılışta sınanır. Arka yüzün her cevabı tür koklama yasağını taşır.
4. **Ön yüz** (GV-191): her sayfa cevabı beş güvenlik başlığını taşır; içerik güvenliği politikası her istekte yeni tek kullanımlık değerle sıkıdır. Değiştiren rota işleyicisi yazılırsa bir test kırmızıya döner. 429 cevapları tek hata kalıbıyla, okunur süreyle gösterilir. Türkçe "Sayfa bulunamadı" sayfası eklendi (çatının hazır 404 sayfası politika altında biçimsiz kalıyordu).
5. **Tarayıcıda kendi sınamam** (2026-11-29; işçinin kum havuzunda tarayıcı açılamamıştı). Uygulama geçici veritabanıyla yerelde açıldı: politika altında giriş sayfası, yanlış parola iletisi, parola belirleme, giriş, bağlantıyla gezinti ve çıkış çalıştı; konsolda politika ihlali yok (yalnız eskiden beri olmayan site simgesinin 404'ü); 10 panel sayfası ile 404 sayfasında bütün betikler değeri taşıyor ve satır içi biçem yok; aynı hesaba altıncı yanlış girişte ekranda "Çok fazla deneme yapıldı; 14 dakika 53 saniye sonra yeniden deneyin" çıktı. Deneme kapandı, geçici veritabanları silindi.
6. **Kendi ölçümüm** (birleşmiş dalda): yapı denetimi 152 test (38 uç, 45 parametre); ön yüz test kümesi 45 dosya, 717 test; iki projede lint 0; arka yüz tip denetimi 0. Arka yüzün e2e dosyalarını yeniden koşturmadım: her görevde işçi ve inceleyici koşturdu, bütününü sunucu tarafı kapı koşturur.
7. **İnceleme üç gerçek kusur yakaladı ve üçü de giderildi:** eşzamanlı meşru oturum yenilemelerinin bir kısmı 429 alıyordu (GV-198 ile giderildi; TS-010 AK-13); oturumsuz isteği imzasız gönderen eski testler yanlış nedenle geçiyordu (GV-190'ın ikinci koşusu); bir ön yüz test yardımcısı kendini doğrular hâle gelmişti (GV-191'in ikinci koşusu).
8. **Bilgi tabanı:** TS-010'a yedi ajan kararı eklendi (AK-10 … AK-16); TS-011 ve TS-012 tasarımları yazıldı (sonraki işlerin dayanağı); KR-014'e Seçim 14–16 ve bir açık uç; KR-012'ye iki kural. Kabule geçen düğüm yok.
9. **Maliyet:** araç kayıtlarına göre alınan beş görev 58,21 dolar tuttu; sana söylediğim "görev başına 4 dolar" tahmininin üç katı (7. bölüm madde 1).

**Önce bakman gerekenler**

- 9. bölüm madde 1: senin terminalini bekleyen kabul ve açık uç komutları.
- 5. bölüm: sana sormadan verdiğim kararlar; özellikle HSTS süresi ve imzasız isteğin cevabı.
- 7. bölüm: hatalarım (maliyet tahmini, geri çektiğim kural taslakları, durdurduğum işçi).

## 2. Görevler

<!-- otomatik:basla -->
Bu bölümü araç üretir (`python3 harness/h.py rapor uret <dosya>`); sayılar aracın kayıtlarından (`.harness/gorev/`) okunur, elle yazılmaz. Süre ve maliyet her görevin koşu geçmişindeki BÜTÜN işçi koşularının ve incelemelerinin toplamıdır; 'Koşu' kolonu işçi koşusu / inceleme sayısıdır. Koşu geçmişi olmayan eski görevde yalnız son işçi koşusu ve son inceleme sayılır, 'Koşu' kolonu boş kalır.

Tabloda 6 görev var, 5 tanesi alındı. Koşuların ve incelemelerin toplamı: 185.4 dakika, 58.21 dolar.

| Görev | Plan | Başlık | Aşama | Koşu | İşçi (dk) | İnceleme (dk) | Dolar | Dosya | İncelemenin bulguları | Cevaplanan soru |
|---|---|---|---|---|---|---|---|---|---|---|
| GV-188 | EP-019 1 | Deneme sınırı: sayaç tablosu, ortak parça ve giriş ucu | alındı | 1 / 1 | 18.1 | 12.4 | 8.70 | 14 | 0 engel, 5 öneri | 0 |
| GV-189 | EP-019 2 | Deneme sınırı: yenile, belirle ve değiştir uçları; işaret ve açılış denetimi | alındı | 1 / 1 | 19.4 | 8.8 | 8.72 | 23 | 0 engel, 4 öneri | 0 |
| GV-190 | EP-019 3 | Genel hız sınırı, imza zorunluluğu ve arka yüzün en az başlık kümesi | alındı | 2 / 2 | 38.0 | 18.5 | 19.52 | 41 | 0 engel, 4 öneri | 0 |
| GV-191 | EP-019 4 | Ön yüz: köken denetimi, güvenlik başlıkları ve 429 gösterimi | alındı | 2 / 2 | 15.5 | 18.7 | 12.97 | 13 | 0 engel, 3 öneri | 0 |
| GV-192 | EP-020 1 | Gözlem: hazır olma ucu, ölçü ucu ve JSON günlük | sorunlu | 1 / 0 | 13.6 | — | — | 16 | — | 0 |
| GV-198 | — | Deneme sınırı: inceleme bulgularının düzeltmeleri (eşzamanlı yenileme, saat okuması, başar | alındı | 2 / 1 | 15.0 | 7.4 | 8.31 | 11 | 0 engel, 3 öneri | 0 |
<!-- otomatik:bitir -->

## 3. İncelemenin önerileri

Bu bölümü araç üretir (`python3 harness/h.py rapor uret <bu dosya>`): tablodaki her görevin son incelemesindeki 'öneri' bulguları; 'engel' bulguları listelenmez.

<!-- oneriler:basla -->
- GV-188 · `backend/src/shared/guvenlik/application/deneme-siniri.ts:66` — depoda() her hatayı 'catch {}' ile yutuyor ve yerine yeni bir KodluHata('yeniden_dene') atıyor.
- GV-188 · `backend/src/shared/guvenlik/infrastructure/deneme-sayaci.prisma-repository.ts:28` — kilitle ifadesinde sayi (satır 28) ve pencere_baslangici (satır 31) için iki ayrı CASE var ve her biri clock_timestamp()'ı ayrıca okuyor.
- GV-188 · `backend/src/features/kimlik/oturum/presentation/oturum.controller.ts:92` — Hesap anahtarı govde.kullaniciAdi.toLowerCase().
- GV-188 · `backend/src/features/kimlik/oturum/presentation/oturum.controller.ts:102` — Başarılı girişten sonra denemeSiniri.basarili() depo hatası verirse istemci 503 alıyor.
- GV-188 · `backend/src/shared/http/domain/kodlu-hata.ts:33` — Koku, gereksiz genelleme: SinirHatasi'nın kurucusu tek değer alabilen bir 'kod' parametresi taşıyor ("kod: 'cok_deneme'").
- GV-189 · `backend/src/features/kimlik/oturum/application/commands/yenile/yenile.handler.ts:82` — Eşzamanlı meşru yenilemeler çift sayacında geçici yer tutuyor.
- GV-189 · `backend/src/shared/guvenlik/domain/deneme-siniri.ts:16` — Tehlikeli varsayılan: `adres` isteğe bağlı olunca adresi vermeyi unutan bir çağıran (giris, yenile, degistir ya da gelecekteki bir uç) derlenir ve sessizce yalnız hesap eşiğine (20) düşer; çiftin 5 eş
- GV-189 · `backend/test/kimlik-deneme-siniri-uclari.e2e-spec.ts:361` — degistir'de (ve yenile'de) 'sır sınanmaz' yalnız etkinin olmamasıyla gösterilmiş: parola özeti değişmiyor, nesil artmıyor.
- GV-189 · `backend/src/shared/guvenlik/guvenlik.module.ts:60` — Süreç: kart 'Dosyalar yalnız Write ya da Edit aracıyla yazılır' diyor.
- GV-190 · `backend/test/kimlik-deneme-siniri-uclari.e2e-spec.ts:309` — Kısıt 'uçların davranışı değişmez' diyor; ölçüt g ve Yapı 13 ise imzasız isteğin denetleyiciye ulaşmadan reddedilmesini istiyor.
- GV-190 · `backend/test/genel-hiz-siniri.e2e-spec.ts:323` — Test listenin tamamını sabitliyor (toEqual(['HealthController.check'])).
- GV-190 · `backend/test/http-temeli.e2e-spec.ts:59` — Hata sözleşmesinin sabit tablosu (AK_11_TABLOSU) yeni cok_istek kodunu taşımıyor.
- GV-190 · `backend/src/shared/yapi/infrastructure/yapi-denetimi.ts:790` — q maddesinin yorumu, başka guard'ın yalnız 'kimlik ile oturum sayacı ve oturum sayacı ile yetki arasında' durabileceğini söylüyor.
- GV-191 · `frontend/src/proxy.ts:72` — HSTS değeri (max-age 2 yıl, includeSubDomains) işçinin seçimi; kullanıcıya sorulmadı.
- GV-191 · `frontend/src/proxy.ts:37` — Derlemede üretilen durağan genel hata sayfası (_global-error.html ile 500.html) politika altında değer taşıyamaz.
- GV-191 · `.harness/gorev/GV-191/bitis.json:1` — Son bitiş kaydı ilk koşunun kaydının üzerine yazılmış.
- GV-198 · `backend/test/kimlik-deneme-siniri-uclari.e2e-spec.ts:261` — Yenile testinde casus 5 başarısız denemeden SONRA kuruluyor ve yalnız 'çağrılmadı' sınanıyor; casusun bu yolda çağrıları yakaladığı test içinde hiç gösterilmiyor.
- GV-198 · `backend/src/features/kimlik/oturum/application/commands/yenile/yenile.handler.ts:191` — Ret yolunda başarısız deneme işlemden sonra sayılıyor; sayaç deposu denetle ile basarisiz arasında hata verirse istek 401 yerine 503 (yeniden_dene) alıyor.
- GV-198 · `backend/src/shared/guvenlik/application/deneme-siniri.ts:37` — Koku: adı ne yaptığını söylemiyor.
<!-- oneriler:bitir -->

## 4. Kullanıcının verdiği kararlar

Hepsi 2026-11-29; kayıtları bu oturumun konuşması ve adı geçen taslak düğümlerdir. Söz defterinde yoktur (kancalar ana ağaçtaki eski ayardan koşuyor).

1. Hedef iletisi: öbür oturumun işini bu oturuma al, bitir, commit, push, PR ve birleştirmeyi kapılardan geçir; arka yüzde canlı öncesi kurulması gereken her şeyi kur; maliyete dikkat et; sonra ön yüzün kurallarını ve kitaplıklarını hallet.
2. Kapsam: "Hepsi". Ölçüler: "Prometheus biçiminde ölçü ucu". Günlük: "Ortam değişkeniyle JSON". Adres güveni: "Ayarla, varsayılan tek vekil" (TS-011).
3. Süzgeçsiz okumalar: "Şimdi düzelt". Dizinler: "Şimdi ekle". Oturumun iki sınırı: "İkisi de kalsın". Unutma: "Temel mekanizma, iz kayıtları açık uç" (TS-011).
4. Olay yolu: tasarımcı oturumu ertelemeyi önerdi; cevabın "Dördünü de şimdi kur". Redis yetki katmanı: "Önce ölç" (TS-012).
5. Bileşen seti: "shadcn değil de daha güncel bir component mimarisi bulacağız; şimdilik buna gitme, tasarıma beraberken bakacağız". Görsel yön: "Şimdi değil". Kitaplık listesi: "Kanondaki liste ve bildirim". Yeni ekranlar: "Evet, kullanıcı ayrıntı sayfasına" (KR-014 Seçim 14 ve 15, açık uç 3).
6. TS-010'un on seçimi 2026-11-26'da öbür oturumda yapılmıştı (TS-010 "Kapanan uçlar").

## 5. Ajanın verdiği kararlar

Hepsi teyidini bekler; TS-010'da AK-10 … AK-16 olarak yazılıdır.

**Ana oturumun kararları**

1. Başarılı deneme yalnız (hesap, adres) çiftinin sayacını sıfırlar; hesap sayacı pencere dolana kadar kalır (AK-10). Bedeli: hesap eşiği dolmuşken doğru parolayı bilen kişi de pencere dolana kadar giremez.
2. Parola belirlemede yanlış kodun sahibi olmadığı için sayaç adres anahtarıyla ve 20'lik eşikle tutulur (AK-11).
3. Hak, parola sınanmadan önce veritabanında ayrılır (AK-12); yenileme ucunda ise önceden ayrılmaz, yalnız başarısız deneme sayılır (AK-13: eşzamanlı meşru yenilemeler 429 almasın).
4. Hesap anahtarı kullanıcı adının küçük harfli hâlidir; sır doğru çıktıktan sonra sayacın sıfırlanması başarısız olursa istek reddedilmez (AK-14).
5. İmza zorunluluğu herkese açık uçların imzasız cevabını değiştirir: imzasız parola belirleme "bulunamadı" yerine 401 alır (AK-15). Gerçek kullanıcı farkı görmez; aracı katman her isteği imzalar.
6. Bilinen boşluk: hiçbir uca eşleşmeyen yol hız sınırına ve imza denetimine girmez (AK-16); arka yüz dışarıya kapalı olduğu için kabul edildi.
7. TS-010'u tek PR olarak kapattım, TS-011 ve TS-012'yi sonraki PR'lara bıraktım: bitmiş kısım erken girsin diye.

**İşçilerin kararları** (tamamı her görevin `bitis.json` dosyasında)

- GV-191: HSTS iki yıl ve alt alan adlarını kapsar (`max-age=63072000; includeSubDomains`; ön yükleme yok). Tarayıcıda iki yıl saklanır ve sunucudan geri alınamaz; yayın alan adının alt alan adlarının hepsi HTTPS değilse değiştirilmeli. Geri alması pahalı tek karar budur.
- GV-191: yönlendiren politikası `strict-origin-when-cross-origin`; `upgrade-insecure-requests` eklenmedi; tek kullanımlık değer 128 bit; `/oturum-bitti` başlık taşımaz (gövdesiz yönlendirme).
- GV-191: derlemede üretilen durağan genel hata sayfası (500) politika altında biçimsiz kalır; düzeltilmedi, "Yeniden yükle" formu betiksiz de çalışır.
- GV-190: genel hız sınırı iki guard'dır (`AdresSayaciGuard`, `OturumSayaciGuard`); imzasız uçların listesini sınayan test listenin tamamını sabitler (listeye uç eklemek testi de değiştirmeyi gerektirir; bilerek).
- GV-189: sır sınayan uçların listesi `shared/guvenlik/domain/sir-sinayan-uclar.ts` içindedir; yeni bir sır sınayan uç listeye yazılır ve işareti taşır.

## 6. Duruşlar ve nedenleri

1. **GV-190 incelemede kaldı ve yeniden koştu.** Uygulama doğru bulundu; oturumsuz isteği imzasız gönderen eski testler ise artık kimlik guard'ından değil yeni adres guard'ından 401 alıyor, yani kastettiklerini sınamıyordu. İşçi yalnız kırmızıya dönenleri düzeltmişti. İkinci koşuda hepsi tarandı ve imza eklendi; açılış denetimi de sıkılaştı (listedeki her ad tam bir uçla eşleşir).
2. **GV-191 incelemede kaldı ve yeniden koştu.** Bir test yardımcısı beklenen değeri çağrıdan sonra aynı nesneden okuyordu. İkinci koşuda düzeltildi; ayrıca Türkçe 404 sayfası yazıldı ve rota işleyicisi testinin fazla katı sayımı gevşetildi (kartımın kusuru).
3. **GV-198 ilk koşuda tur sınırına takıldı**, araç kendiliğinden sürdürdü ve tamamlandı.
4. **GV-192 (sonraki epic) benim hatamla kesildi** (7. bölüm madde 3); yeniden koşuyor.
5. **Bir görev başlamadan reddedildi:** GV-190'ın yeniden koşusu, yeni yazdığım kural taslakları dosyalarına düştüğü için başlamadı (7. bölüm madde 2).

## 7. Hatalar

1. **Maliyeti yanlış tahmin ettim.** Kapsam sorusunda "bir görev ortalama 4 dolar" dedim; TS-010'un görevleri 8,3 ile 19,5 dolar arasında tuttu (toplam 58,21). Nedenleri: kartlarım büyüktü, GV-190'da bütün e2e takımının koşturulmasını istedim ve iki görev incelemede kalıp yeniden koştu. Sonraki kartlarda tam takım koşusu istemiyorum; yine de kalan işler tahminimin üstünde tutacak.
2. **Sekiz kural taslağını erken yazdım ve işi durdurdum.** Araç, kabul edilmemiş taslak kuralın düştüğü dosyalardaki görevi koşturmaz; taslaklarım arka yüz ve ön yüz dosyalarına düşüyordu ve oturum kabul sorusu gösteremiyordu. Taslakları daldan geri çektim (metinleri `10f7ba6` commit'inde); kabul edebileceğin zaman KR-014 ile birlikte geri eklenecek.
3. **Bir işçiyi yanlışlıkla durdurdum.** Tarayıcı sınamasından sonra yerel denemeyi kapatmak için kullandığım komut, kart metninde aynı dosya adı geçtiği için GV-192'nin işçi sürecini de sonlandırdı (13,6 dakikalık koşu kesildi). Yarım iş görevin ağacında duruyordu; notla yeniden koşturdum. Bundan sonra süreci adıyla değil kimliğiyle kapatıyorum.
4. **Olay yolu ve Redis için kapsamı kodu okumadan önerdim.** "Hepsi" seçeneğine bu iki işi koydum; tasarımcı oturumu ikisinin de canlıdan önce gerekmediğini gösterdi. Sana yeniden sordum; olay yolunu yine de kurdurmayı, Redis için önce ölçmeyi seçtin.
5. **Dökümdeki iki iddia yanlıştı** (keşif oturumu): "sır uzunluğu açılışta denetlenmiyor" ve "yetki önbelleği yok". İkisine de kendim baktım ve plana almadım.
6. **Açık uç kapatma komutlarını soru gösteremeyen izin modunda denedim**; altısı da reddedildi, bir şey değişmedi.

## 8. Araçta değişenler

`harness/` altında değişiklik yok. Kapıların ve uygulamanın davranışında değişenler:

1. **Yapı denetiminin `q` maddesi** yeni zinciri sınar: adres sayacı, kimlik, oturum sayacı, yetki (yetki son).
2. **Açılış denetimi** iki yeni şeyi sınar: sır sınayan uçlar listesindeki her uç `@DenemeSinirli()` taşır; imzasız çağrılabilen uçlar listesindeki her ad tam bir uçla eşleşir. Biri tutmazsa uygulama açılmaz.
3. **Arka yüze imzasız istek artık reddedilir** (sağlık ucu dışında): arka yüzü doğrudan çağıran bir betik ya da test imza başlıklarını taşımak zorundadır (`backend/test/kimlik-yardimci.ts` içindeki `imzaliAdresBasliklari`).
4. **Yeni tablo ve göç:** `deneme_sayaci`; göçü uygulanmadan giriş çalışmaz (sayaç deposuna ulaşılamazsa istek reddedilir).
5. **Ön yüzde sıkı içerik güvenliği politikası:** satır içi betik ve `style` özniteliği çalışmaz; yeni ekran yazarken biçem sınıflarla verilir.

## 9. Kullanıcıdan beklenenler ve açık işler

**Senin terminalini bekleyenler** (oturum soru gösteremeyen izin modunda; komutlar ana ağaçta `git pull --ff-only` sonrasında çalıştırılır)

1. Cevaplarını verdiğin altı açık ucun kapatılması:
   - `python3 harness/h.py acik-uc kapat TS-004 AU-1 --karar "Vekil sayısı ve dinlenen adres ortam değişkeninden gelir; varsayılan tek vekil ve bütün arayüzler (2026-11-29; TS-011 Yapı C)"`
   - `python3 harness/h.py acik-uc kapat KR-009 AU-1 --karar "Bugünkü gibi kalır: 10 saniyelik hoşgörü; kabul edilen sınır (2026-11-29)"`
   - `python3 harness/h.py acik-uc kapat KR-009 AU-2 --karar "Bugünkü gibi kalır: imzaya yöntem ve yol eklenmez; kabul edilen sınır (2026-11-29)"`
   - `python3 harness/h.py acik-uc kapat TS-002 AU-1 --karar "Şimdi düzeltilir: okumalar süzgeçten geçer (2026-11-29; TS-011 Yapı 8)"`
   - `python3 harness/h.py acik-uc kapat TS-002 AU-2 --karar "Uçları yazılır: giriş bilgisini değiştirme ve unutma (2026-11-29; TS-011 Yapı 9 ve 10)"`
   - `python3 harness/h.py acik-uc kapat TS-002 AU-3 --karar "Şimdi eklenir: altı dizin tek göçle (2026-11-29; TS-011 Yapı 5)"`
2. Kabul: `python3 harness/h.py kabul TS-010` (on altı ajan kararıyla). TS-011 ve TS-012 kendi işleri bitince; KR-014 ve geri çekilen sekiz kural taslağı birlikte.
3. Teyit bekleyen, geri alması pahalı tek karar: HSTS süresi ve alt alan adları (5. bölüm).

**Koşan ve sıradaki işler**

4. EP-020 (TS-011): gözlem (koşuyor), bakım ve adres güveni, süzgeçsiz okumalar, giriş bilgisini değiştirme ve unutma.
5. EP-021 (TS-012): olay yolunun tabanı ve yetki derleme ölçümü.
6. Ön yüz: kullanıcı ayrıntı sayfasına giriş bilgisi formu ve unutma işlemi; kural taslaklarının geri eklenmesi.

**Yapılmayanlar ve bilinen sınırlar**

7. İncelemenin on dokuz önerisi uygulanmadı (3. bölüm). Dikkat edilecekler: ortak parçada iki ayrı çağrı sözleşmesinin adları (GV-198); yenilemede ret yolunda sayaç deposu hatasının 401 yerine 503 vermesi (GV-198); hata sözleşmesi tablosunda `cok_istek` satırının eksikliği (GV-190).
8. İki arka yüz süreciyle paralel sayım ölçülmedi; yarış testi tek süreçte, eşzamanlı isteklerle yapıldı (sayım veritabanı kilidine dayanır).
9. Genel hız sınırı süreç başınadır: iki süreçte toplam sınır ikiye katlanır (TS-010'da kabul edilen bedel).
10. Geliştirme kipi (`next dev`) politika altında tarayıcıda denenmedi; sınamam üretim derlemesiyleydi.
11. Durağan 500 sayfası politika altında biçimsizdir (5. bölüm).

## 10. PR'lar

- PR #23 (arka yüz kararları, EP-017 ve EP-018): senin sözünle birleştirildi (`9e9f8a4`); `main`'deki kapı koşusu yeşil.
- Bu dal için PR: bu rapor commit edildikten sonra açılır; hedef iletindeki söze dayanarak ("commit push pr merge kapılarından geçir") kontroller yeşil çıkınca birleştirilir. Numarası ve sonucu sonraki raporda.

## 11. Günlük

2026-11-28 gecesi ve 2026-11-29.

1. PR #23 birleşti; hedef iletin geldi. Öbür oturumun TS-010 commit'leri yeni dala birleştirildi.
2. Keşif oturumu arka yüzde kurulmamış kararların dökümünü çıkardı; iki iddiası yanlış çıktı.
3. EP-019 açıldı, dört yaprak eklendi, yürütme başladı. İki soru penceresiyle kapsam ve sekiz karar alındı; TS-011 yazıldı.
4. Ön yüz soruları: bileşen seti ve görsel yön ertelendi, kitaplık listesi sabitlendi.
5. Tasarımcı oturumu olay yolu ve Redis'i inceledi; yeniden soruldu; TS-012 yazıldı. EP-020 ve EP-021 plana eklendi.
6. GV-188 ve GV-189 alındı. İncelemelerin bulguları için TS-010'a AK-13 ve AK-14 yazıldı.
7. Sekiz kural taslağı yazıldı; GV-190'ın yeniden koşusunu durdurunca geri çekildi.
8. GV-190 ikinci koşuda geçti ve alındı. GV-191 ile GV-198 yan yana koştu; GV-198 alındı, GV-191 ikinci koşuda geçti ve alındı.
9. Tarayıcı sınaması yapıldı; kapatırken GV-192'nin işçisi yanlışlıkla durduruldu ve yeniden koşturuldu.
10. Birleşmiş dalda yapı denetimi, ön yüz testleri, lint ve tip denetimi koşturuldu; bu rapor yazıldı.
