# Güvenlik denetiminin karar bekleyen bulguları (EP-023) — 2026-12-02

## Denetlemek için

- Planın güncel hâli: `python3 harness/h.py plan durum` · görevler: `python3 harness/h.py gorev durum`
- Bir görevin kartı, işçinin bitiş kaydı ve inceleme kaydı: ana çalışma ağacında `.harness/gorev/GV-NNN/` (`kart.md`, `bitis.json`, `inceleme.json`, `rapor.json`, `inceleme-rapor.json`)
- Raporsuz görev ve boş bölüm: `python3 harness/h.py rapor durum` · görev tablosunu yenilemek: `python3 harness/h.py rapor uret <bu dosya>`

## 1. Kısa özet

- 2026-12-01 güvenlik denetiminin karar bekleyen dört bulgusu (Bulgu 5, 6, 9 ve ilk yöneticinin sabit adı) uygulandı: EP-023'ün beş yaprağı da ikinci bir oturumca incelenip alındı (`python3 harness/h.py plan durum EP-023` → 5/5).
- KR-020 (GV-200): hesap yönetimi izni taşıyan kişinin hesabına parola bağlantısı, giriş bilgisi değiştirme, pasife alma ve unutma işini artık yalnız SuperAdmin yapar; izin tablosunda `hesap_yonetimi` işareti ve onu dolduran tohum göçü var, lab'daki operatörün operatörü ele geçirmesi senaryosu `backend/test/kimlik-korunan-hesap.e2e-spec.ts`'te sınanıyor.
- KR-019 (GV-201): ilk yöneticinin adı kodda değil `ILK_YONETICI_ADI` ortam değişkenindedir, değişken yoksa göç durur; kurulum komutu kişiyi (Kök, SuperAdmin) üyeliğinden bulur, birden çok aday varsa durur ve adı argüman ister (`backend/test/kimlik-ilk-yonetici.e2e-spec.ts`).
- KR-018 (GV-202, GV-203): başarılı girişten sonra tarayıcıya çıkışta silinmeyen `dextra_bilinen_cihaz` çerezi verilir; kanıtlı deneme hesap sayacına değil (hesap, kanıt) sayacına yazılır, kanıt son başarılı kullanımdan 90 gün yaşar, kişi başına en çok 10 tutulur ve parola değişimi, pasife alma ve unutmada silinir (`backend/test/kimlik-bilinen-cihaz.e2e-spec.ts`).
- KR-021 ve iş sırasında doğan KR-022 (GV-203): başka siteden gelen `/oturum-bitti` isteği açık oturumu kapattıramaz; oturum sunucuda zaten kapalıysa çerezler silinir ve döngü oluşmaz; çıkış sunucuda başarısız olursa giriş ekranında ileti çıkar (`frontend/src/app/oturum-bitti/route.test.ts`, `frontend/src/features/kimlik/oturum/eylemler.test.ts`).
- Uçtan uca ölçüm (GV-204): yerel denemede dört kararın davranışı ön yüz ve arka yüz birlikteyken curl ile ölçüldü ve beklenenle aynı çıktı; döngü senaryosu 2 yönlendirmede `/giris`'te bitti (`.harness/gorev/GV-204/bitis.json`, inceleyici iki ölçümü yeniden koştu).
- Birleşmiş dalda (`8f91769`) ana oturum 2026-12-02'de `pnpm -C backend lint`, `pnpm -C backend typecheck`, `pnpm -C frontend lint` ve `pnpm -C frontend typecheck` koştu, dördü de çıkış 0; derleme ve birim test paketleri birleşmiş dalda koşulmadı.
- Bakılması gerekenler: KR-022 ile KU-026'nın KU-027'ye bırakılması (kabul edilmiş bir kuralın durumu kullanıcının tek seferlik izniyle elle çevrildi), tarayıcı başına tek bilinen cihaz çerezi sınırı ve 9. bölümdeki açık işler.

## 2. Görevler

<!-- otomatik:basla -->
Bu bölümü araç üretir (`python3 harness/h.py rapor uret <dosya>`); sayılar aracın kayıtlarından (`.harness/gorev/`) okunur, elle yazılmaz. Süre ve maliyet her görevin koşu geçmişindeki BÜTÜN işçi koşularının ve incelemelerinin toplamıdır; 'Koşu' kolonu işçi koşusu / inceleme sayısıdır. Koşu geçmişi olmayan eski görevde yalnız son işçi koşusu ve son inceleme sayılır, 'Koşu' kolonu boş kalır.

Tabloda 5 görev var, 5 tanesi alındı. Koşuların ve incelemelerin toplamı: 387.1 dakika, 61.58 dolar.

| Görev | Plan | Başlık | Aşama | Koşu | İşçi (dk) | İnceleme (dk) | Dolar | Dosya | İncelemenin bulguları | Cevaplanan soru |
|---|---|---|---|---|---|---|---|---|---|---|
| GV-200 | EP-023 1 | Korunan hesap: hesap yönetimi izni taşıyan kişinin hesabına yönetim işini yalnız SuperAdmi | alındı | 4 / 3 | 18.5 | 268.1 | 20.57 | 22 | 0 engel, 3 öneri | 1 |
| GV-201 | EP-023 2 | İlk yöneticinin adı kurulum ortamından gelir; kurulum komutu kişiyi üyelikten bulur (KR-01 | alındı | 2 / 1 | 13.1 | 6.6 | 8.44 | 14 | 0 engel, 2 öneri | 1 |
| GV-202 | EP-023 3 | Bilinen cihaz kanıtı: arka yüzde tablo, giriş ucu ve hesap sayacının ayrılması (KR-018) | alındı | 4 / 2 | 31.4 | 19.0 | 20.27 | 29 | 0 engel, 4 öneri | 1 |
| GV-203 | EP-023 4 | Ön yüz: bilinen cihaz çerezi, başka siteden gelen çıkışın geri çevrilmesi ve çıkış hatasın | alındı | 2 / 2 | 7.0 | 10.9 | 7.16 | 8 | 0 engel, 3 öneri | 0 |
| GV-204 | EP-023 5 | Bütün: dört kararın davranışı yerel denemede ön yüz ve arka yüz birlikteyken sınanır | alındı | 1 / 1 | 6.3 | 6.3 | 5.14 | 1 | 0 engel, 2 öneri | 0 |
<!-- otomatik:bitir -->

## 3. İncelemenin önerileri

Bu bölümü araç üretir (`python3 harness/h.py rapor uret <bu dosya>`): tablodaki her görevin son incelemesindeki 'öneri' bulguları; 'engel' bulguları listelenmez.

<!-- oneriler:basla -->
- GV-200 · `backend/test/kimlik-korunan-hesap.e2e-spec.ts:160` — Kök beforeAll (:154-160) kimlikOrtamiKur'u (iki veritabanı + göçler + Nest açılışı + SuperAdmin kurulumu) vitest'in varsayılan 10 sn hookTimeout'uyla çağırıyor.
- GV-200 · `backend/src/features/kimlik/_shared/infrastructure/repositories/butunluk-cekirdek.prisma-repository.ts:53` — korunanHesapMi yetenek süzgecinde etkiye bakmıyor (giremez süzülmüyor).
- GV-200 · `backend/src/features/kimlik/_shared/infrastructure/repositories/butunluk-cekirdek.prisma-repository.ts:39` — Okuma tek bir Prisma çağrısı, ama şemada relationJoins önizlemesi açık değil.
- GV-201 · `backend/test/kimlik-ilk-yonetici.e2e-spec.ts:295` — 'Canlı (Kök, SuperAdmin) üyeliği olan kişi kalmayınca' testi yalnız 'SuperAdmin' alt dizgisini bekliyor.
- GV-201 · `backend/test/kimlik-ilk-yonetici.e2e-spec.ts:133` — b) testleri 'hiçbir satır yazılmadı' iddiasını, _prisma_migrations dışında hiçbir tablonun dolu olmamasıyla sınıyor (doluTablolar(), satır 80).
- GV-202 · `backend/prisma/schema.prisma:157` — Modelin yorumu kullanıcının 2026-12-02 kararıyla (notlar.json not 2/2: ömür son başarılı kullanımdan sayılır) ve kodla çelişiyor.
- GV-202 · `backend/src/features/kimlik/oturum/presentation/oturum.controller.ts:105` — Kanıtın tanınması (tani) deneme sınırından önce koşuyor ve DenemeSiniri.depoda sarmalının dışında kalıyor.
- GV-202 · `backend/src/features/kimlik/_shared/application/bilinen-cihaz.ts:19` — Koku, tekrar eden kod: sırrın SHA-256 onaltılık özeti üçüncü kez birebir yazılmış.
- GV-202 · `kb/karar/KR-018-hesap-sayaci-bilinen-cihazi-saymaz-kullanici-adini-bilen-bir.md:1` — İki belge koddan geride kalıyor, ikisi de görevin yolları dışında; ana oturumun takip etmesi gerekiyor.
- GV-203 · `frontend/src/shared/oturum/cerezler.ts:62` — Tarayıcı başına tek bilinen cihaz çerezi var; aynı tarayıcıdan başka bir hesapla yapılan başarılı giriş, önceki hesabın kanıtını eziyor.
- GV-203 · `frontend/src/app/oturum-bitti/route.test.ts:51` — Görev öncesinden kalan testin son beklentisi (expect(sahteFetch).not.toHaveBeenCalled()) artık hiçbir koşulda kırılamıyor: satır 9 '../../shared/backend/istek' modülünü sahteyle değiştirdiği için rota
- GV-203 · `frontend/src/app/oturum-bitti/route.test.ts:115` — Yeni testler silinen çerezleri tam liste olarak sınıyor (route.test.ts:66 ve 115, eylemler.test.ts:259).
- GV-204 · `docs/yerel-deneme.md:27` — Paragraf başka siteden gelen istekte yolun 'önce erişim çereziyle arka yüze sorduğunu' ve yalnız iki sonucu (açık → /, kapalı → sil, /giris) anlatıyor.
- GV-204 · `scripts/yerel-deneme.mjs:31` — Ölçüm 1 (KR-019) yerel denemede adı ayırt edemiyor: betik ILK_YONETICI_ADI'ya eski sabitle aynı değeri ('superadmin') verir ve 'İlk yöneticinin kullanıcı adı' satırı göçün yazdığı adı değil bu sabiti 
<!-- oneriler:bitir -->

## 4. Kullanıcının verdiği kararlar

Hepsi bu oturumdaki soru cevaplarıdır (söz defteri: `python3 harness/h.py soz --gun 2026-12-01` ve `--gun 2026-12-02`); görevlere giden kısmı ilgili görevin `notlar.json` ya da `cevaplar.json` dosyasında da duruyor.

1. 2026-12-01 — dört bulgu için "Kabul et ve uygula"; KR-018'in açık ucu için "90 gün, 10 cihaz" (KR-018 Kapanan uçlar AU-1). Kararlar ve kurallar `d753465` ile kabul edildi.
2. 2026-12-01 — GV-200: yeni göç ve kolon yüzünden kırılan var olan e2e testlerinde yalnız göç adı listesi ve kolon listesi güncellenebilir ("Evet, yalnız bunlar"); `hesap_yonetimi` işareti izin listesi cevabında görünmez ("Görünmesin") (GV-200 `notlar.json`).
3. 2026-12-01 — GV-200: tohum göçü işaretlediği her izin için iz notu yazar ve test beklentisine yalnız bu notlar eklenir ("Notlar yazılsın, beklenti eklensin"); göç genel yetki sürümünü artırmaz ("Artırmasın") (GV-200 `cevaplar.json`).
4. 2026-12-01 — aynı liste izni sonraki yapraklara da verildi ("Evet, aynı izin"); yerel test koşma kuralı Dextra'da da geçerli: bütün paket ve desenle koşum yok, yalnız değişen ve etkilenen dosyalar tek tek ("Evet, Dextra'da da geçerli"); yerel Postgres'teki 97 geçici `dextra_test_*` veritabanı silinsin ("Sil"); GV-200 incelemesinin iki önerisi GV-201'e ek iş olsun ("GV-201'e ek iş olarak ver").
5. 2026-12-01 — GV-201: `kimlik-parola.e2e-spec.ts`'in hazırlık verisine (Kök, SuperAdmin) üyeliği eklenir ve iki hata iletisi beklentisi yeni davranışa göre güncellenir ("Evet, önerdiği gibi") (GV-201 `cevaplar.json`).
6. 2026-12-02 — GV-202: giriş cevabına `bilinenCihaz` alanı gövdede eklenir ("Alan listesine eklensin"); kanıtın yazılması ve silinmesi iz notu bırakır ("Not yazılsın") (GV-202 `cevaplar.json`).
7. 2026-12-02 — GV-202: `kimlik-sema` testindeki deneme sayacı kısıt metninin güncellenmesi onaylandı ("Onaylıyorum"); kanıtın ömrü son kullanımdan 90 gündür ve 10 sınırında en uzun süredir kullanılmayan silinir ("Son kullanımdan 90 gün"); şema testine yeni tablo ve kanıt kısıtı örnekleri eklenir ("Eklensin") (GV-202 `notlar.json`).
8. 2026-12-02 — GV-203: KR-021'in döngüsü "Önce sunucuya sor" ile düzeltilir (KR-022); çıkışta "oturum zaten kapalı" ayrımı hata koduyla yapılır ("Evet, kodla ayırsın"). KR-022 ve KU-027 kabul komutuyla kabul edildi (`58b3e07`).
9. 2026-12-02 — KU-026'nın "ezildi, yerine KU-027" olarak elle işaretlenmesine tek seferlik izin ("İzin veriyorum, işaretle") (`4cf1b39`).

## 5. Ajanın verdiği kararlar

İşçilerin kararları her görevin `bitis.json` dosyasındaki `kararlar` alanında tam olarak durur; aşağıda kullanıcıyı ilgilendirenler var. "Teyit bekler" yazanlar 9. bölümde de geçer.

1. GV-200 — Korunan hesap olgusu tek bir Prisma çağrısıyla okunur (üyelik → grup → işaretli izinli canlı yetenekler; rol eşleşmesi kodda); KR-020'nin "tek sorgu" ölçütü SQL günlüğüyle ölçülmedi.
2. GV-200 — İşaretlenen küme 18 izindir (Kullanici'nin beş hesap yönetimi eylemi, Grup, Rol, Uyelik ve Yetenek'in oku ve teşhis dışı eylemleri); ilk kurulum göçüne dokunulmadı, ayrı tohum göçü yazıldı.
3. GV-201 (ek iş) — Korunan hesap okuması yalnız yasak (giremez) yetenekleri saymaz: KR-020 AK-5'e göre kişiyi korunan yapan izin etkili yetenektir.
4. GV-201 — Kurulum komutu isteğe bağlı kullanıcı adı argümanı alır; argümansız çağrılar eskisi gibi çalışır. Yerel deneme betiği ilk yöneticinin adını kendi içinde `superadmin` olarak verir, ortamdan okumaz (teyit bekler, 9. bölüm).
5. GV-202 — Kanıt sayacı ayrı tablo değil, `deneme_sayaci` tablosunda `tur='kanit'` satırıdır; `adres` kolonu kanıt satırının kimliğini (sırrı değil) taşır. Bunun için tablonun anahtar denetim kısıtı yeni bir göçle genişletildi.
6. GV-202 — Kanıt uçta, deneme sınırından önce tanınır; tanıma sorgusu kişi var olsun olmasın aynı tek sorgudur (süre eşitliği sayıyla ölçülmedi).
7. GV-202 — Yeni tablo yüzünden kırılan dört var olan testin kurulumundaki tablo boşaltma listesine `bilinen_cihaz` eklendi (beklenti değil, hazırlık).
8. GV-203 — Bilinen cihaz çerezi `OTURUM_CEREZLERI`'ne eklenmedi, ayrı bir sabit olarak durur; bu yüzden çıkış ve `/oturum-bitti` onu silmez. Tarayıcı başına tek çerez vardır (teyit bekler, 9. bölüm).
9. GV-203 — Çıkış hatası iletisi `/giris?cikis=kapatilamadi` ile taşınır, sayfa yalnız bu tam değerde iletiyi gösterir; metin: "Sunucudaki oturumun kapatılamadı; başka bir cihazdan Oturumlar sayfasında kapatabilirsin".
10. GV-203 — KR-022'nin sorusu `GET /kimlik/oturum/yetkilerim` ucuna gider (panel düzeninin kullandığı uç).
11. Ana oturum — Kartlarda "var olan testlerde değişen beklenti olmaz" yazılıydı; kullanıcının izinleri görevlere `--not` ile iletildi. GV-204'ün KR-019 ölçümü, yerel deneme adı ortamdan almadığı için betiğin çıktısı ve `kimlik-ilk-yonetici` e2e testiyle sınırlandı.
12. Ana oturum — KR-022'nin `baglam` alanı TS-004 oldu (KR-021'in de bağlamı; araç bağlamda karar kabul etmiyor).

## 6. Duruşlar ve nedenleri

Atılan görev yok. `plan yurut EP-023` ilk yaprakta durdu; ardından yapraklar tek tek koşturuldu, çünkü her birine kullanıcının kararını not olarak vermek gerekti.

1. GV-200, inceleme 1 — kaldı: yeni göç ve kolon dört var olan e2e dosyasını kırıyordu ve işaret izin listesi cevabına sızıyordu. Kullanıcı kararıyla (4. bölüm, madde 2) yeniden koştu.
2. GV-200, işçi — soru: iz notu beklentisi ve genel sürüm (madde 3); cevapla bitti.
3. GV-200, inceleme 2 — oturum 20 dakika sonra hata koduyla çıktı, kayıt yazılmadı (araç sorunu, kodla ilgisiz); bir kez yeniden koşuldu ve geçti. Bu inceleme yaklaşık 3 saat 50 dakika sürdü: birkaç e2e koşusu yaklaşık 9 dakika takıldı ve yeniden koşuldu (nedeni araştırılmadı).
4. GV-201, işçi — soru: `kimlik-parola` testi karar gereği değişmeliydi (madde 5); cevapla bitti, inceleme ilk seferde geçti.
5. GV-202, işçi — soru (kod yazmadan önce): cevap alanı ve iz notu (madde 6).
6. GV-202, inceleme 1 — kaldı: kısıt metni beklentisi izin dışında değişmişti. Kullanıcı onayladı, kayan ömür ve şema testi eklendi (madde 7); inceleme 2 geçti.
7. GV-203, inceleme 1 — kaldı: KR-021 Seçim C, başka sitede başlayan yönlendirme zincirinde döngüye düşüyordu (kararın hatası, işçinin değil). KR-022 yazılıp kabul edildi, ağaç tazelendi, işçi yeniden koştu; inceleme 2 geçti.
8. GV-204 — ilk seferde geçti.

## 7. Hatalar

1. Ana oturum, kart yazımı — GV-200 … GV-202 kartlarına "var olan testlerde değişen beklenti olmaz" yazıldı; yeni göç ve tablo ekleyen işte bu kaçınılmaz olarak kırıldı ve üç duruşa yol açtı. Düzeltme: kullanıcının izinleri `--not` ile verildi.
2. Ana oturum, kart yazımı — GV-204 kartı yerel deneme betiğinin ilk yönetici adını ortamdan aldığını varsaydı; almıyor. Düzeltme: ölçüm not ile daraltıldı, betik 9. bölümde açık iş.
3. KR-021 (ana oturumun önerdiği karar) — "sunucu yönlendirmesinde başlık same-origin olur" varsayımı ölçülmeden yazıldı ve tutmadı; GV-203 incelemesi döngüyü buldu. Düzeltme: KR-022.
4. İşçiler (GV-200, GV-201) — ilk birkaç dosyayı komut satırından Python ile yazdılar; kural gösterme kancası bu ilk yazımları kaçırdı, sonra komutla yazmayı reddetti. İşçiler kuralları sonradan okuduklarını yazdı; GV-202'den itibaren nota "Edit/Write kullan" eklendi.
5. İlk GV-200 inceleyicisi — bütün e2e paketini paralel ve 46 dosyayı desenle koştu ("too many clients" hataları); kullanıcının yerel test kuralına aykırıydı. Düşen koşular yerel Postgres'te 97 geçici veritabanı bıraktı; kullanıcının izniyle silindi.
6. Ana oturum — birleşmiş dalın denetiminde ilk komut zsh'te kelime bölünmediği için hiç koşmadı, ikincisi Prisma istemcisi üretilmeden koşulduğu için yanlış hata verdi; istemci sahte bağlantı adresiyle üretilip yeniden koşuldu.
7. Ana oturum — KR-022'nin bağlamı önce bir karar (KR-021) yazıldı, kabul komutu reddetti (Z1); TS-004 yapıldı.

## 8. Araçta değişenler

Yok; bu dalda `harness/` değişmedi. Görülen araç eksikleri (öneri, yapılmadı):

1. Kabul edilmiş bir düğümü "ezildi, yerine X" olarak işaretleyen komut yok; KU-026 elle işaretlendi.
2. `gorev kos --not` notları işçiye gider, inceleyicinin istemine girmez (`harness/gorev.py` `incele`); inceleyici kullanıcı izinlerini ancak kayıt klasöründeki `notlar.json`'u kendisi okursa görüyor.
3. `--cevap` yalnız soru sormuş göreve verilebiliyor; işi bitmiş göreve kullanıcı kararı `--not` ile gidiyor.
4. Kural gösterme kancası, işçinin komut satırından yaptığı ilk dosya yazımlarını yakalamıyor.

## 9. Kullanıcıdan beklenenler ve açık işler

Karar bekleyenler:

1. Tarayıcı başına tek bilinen cihaz çerezi var; aynı tarayıcıdan ikinci bir hesapla giriş, ilk hesabın kanıtını siler, yani KR-018'in koruması yalnız o tarayıcıdan en son giren hesapta kalır. Bu bedel KR-018'e mi yazılsın, yoksa hesap başına kanıt taşıyan bir biçim mi seçilsin?
2. KR-018'in kapanan ucu (AU-1) hâlâ "90 gün, en eski silinir" diyor; kullanıcının 2026-12-02 kararı (son kullanımdan 90 gün, en uzun süredir kullanılmayan silinir) karara yazılmadı. Kabul edilmiş karar olduğu için sürüm artırılarak güncellenmesi kullanıcının onayını ister.
3. Yerel test koşma kuralının Dextra'da da geçerli olduğu kararı yalnız bu raporda ve görev notlarında duruyor; bilgi tabanına kural taslağı ya da hafızaya yazılması kullanıcının seçimidir (hafızadaki "BADI kuralları Dextra'da uygulanmaz" notu bununla karışabilir).
4. Dalın gönderilmesi ve PR açılması kullanıcının onayını bekliyor.

Yapılmayan işler (incelemenin önerilerinden ve görevlerin "denenmedi" alanlarından):

5. `backend/prisma/schema.prisma:157` — `bilinen_cihaz` modelinin yorumu ömrü hâlâ verilme zamanından sayıyor; kod son kullanımdan sayıyor. Yorum yanlış, düzeltilmeli.
6. `oturum.controller.ts:105` — veritabanına ulaşılamazken kanıtsız giriş 503, kanıtlı giriş 500 alıyor; güvenlik etkisi yok, tutarsız.
7. Taslak TS-002'nin "unutmada silinecek tablolar" listesine `bilinen_cihaz` eklenmedi (kodda var).
8. `scripts/yerel-deneme.mjs` ilk yöneticinin adını ortamdan okumuyor; `docs/yerel-deneme.md` KR-022'nin iki dalını (erişim çerezi yok, arka yüz ulaşılamadı) anlatmıyor.
9. Testlerde küçük iyileştirmeler: `kimlik-ilk-yonetici.e2e-spec.ts:295` ve `:133`, `oturum-bitti/route.test.ts:51`.
10. Ölçülmeyenler: KR-022'nin "başka sitede başlayan zincirde her adım cross-site" varsayımı gerçek tarayıcıda ölçülmedi (curl'de başlık elle verildi); korunan hesap okumasının SQL deyim sayısı; kanıt yolunda süre eşitliği; derleme ve birim test paketleri birleşmiş dalda koşulmadı (sunucu tarafı kapı PR'da koşacak).
11. Taslak KR-008 Seçim 47 ve taslak KR-014 AK-2, KR-020, KR-021 ve KR-022 ile kısmen ezildi; taslaklara "ezildi, bkz." notu düşülmedi.
12. KU-023 … KU-026 numaraları, daha önce geri çekilen ön yüz taslaklarının (KU-023 … KU-030, commit `10f7ba6`) numaralarıyla aynı; o taslaklar yeniden açılırsa yeni numara almalı.
13. Kod kokusu önerileri (ayrı iş): sırrın SHA-256 özeti üç yerde ayrı yazılı; yeni çekirdek depo dosyaları lint'in `cekirdek-repo` kategorisine girmiyor (aynı boşluk `parola-baglantisi`'nde de var).

## 10. PR'lar

Henüz yok: dal (`worktree-guvenlik-denetimi-kararlari`) gönderilmedi; gönderme ve PR açma kullanıcının onayını bekliyor.

## 11. Günlük

- 2026-12-01 — PR #29 birleşti (`040d8d4`); karar bekleyen dört bulgu için KR-018 … KR-021 ve KU-023 … KU-026 yazıldı ve kabul edildi (`d753465`); EP-023 beş yaprakla açıldı ve yürütme başladı.
- 2026-12-01 — GV-200 iki kez yeniden koştu, ikinci inceleme oturumu düştü, üçüncüsü geçti; alındı (`bd624ba`). Yerel Postgres'teki 97 geçici test veritabanı silindi.
- 2026-12-01 — GV-201 bir soruyla bitti, ilk incelemede geçti; alındı (`5933793`).
- 2026-12-02 — GV-202 iki soru ve bir kalan incelemeden sonra geçti; alındı (`33c0cb0`).
- 2026-12-02 — GV-203 incelemesi KR-021'deki döngüyü buldu; KR-022 ve KU-027 kabul edildi (`58b3e07`), KU-026 ezildi (`4cf1b39`); GV-203 yeniden koştu ve alındı (`31cc3a1`).
- 2026-12-02 — GV-204 yerel denemede uçtan uca ölçtü, ilk seferde geçti; alındı (`8f91769`). Birleşmiş dalda lint ve tip denetimi (arka yüz ve ön yüz) temiz.
