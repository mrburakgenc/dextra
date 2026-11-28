# Ön yüz kararları ve uygulanması; ana dalın korunması (EP-016) — 2026-11-28

## Denetlemek için

- Planın güncel hâli: `python3 harness/h.py plan durum` · görevler: `python3 harness/h.py gorev durum`
- Bir görevin kartı, işçinin bitiş kaydı ve inceleme kaydı: ana çalışma ağacında `.harness/gorev/GV-NNN/` (`kart.md`, `bitis.json`, `inceleme.json`, `rapor.json`, `inceleme-rapor.json`)
- Raporsuz görev ve boş bölüm: `python3 harness/h.py rapor durum` · görev tablosunu yenilemek: `python3 harness/h.py rapor uret <bu dosya>`

## 1. Kısa özet

Bu rapor PR #21'den sonraki işi kapsar: ön yüz için verdiğin kararlar, onların uygulanması (EP-016) ve ana dalın korunması. 3 görevin 3'ü alındı (tablo 2. bölümde); epic bitti.

1. **PR #21 senin sözünle birleştirildi** (`0b885ff`); birleştirmeden önce son commit'te beş iş de yeşildi.
2. **Ana dal artık korunuyor.** Kural kümesi 28301662 kuruldu ve geri okundu (`gh api repos/mrburakgenc/dextra/rules/branches/main`): `main`'e yalnız PR ile girilir; zincir, arac-testleri, arka-yuz ve on-yuz kontrolleri GitHub Actions'tan geçmeden birleştirilemez; doğrudan itme, zorla itme ve dalın silinmesi kapalıdır; atlayabilen hesap yoktur. Onay zorunluluğu yok (tek hesap).
3. **Depo erişimi istediğin gibiydi; değiştirilmedi.** Ölçüm (2026-11-28, `gh api`): senden başka ortak çalışan, bekleyen davet ve dağıtım anahtarı yok; PR açma yalnız ortak çalışanlara açık (`pull_request_creation_policy: collaborators_only`); iş akışı belirtecinin varsayılan yetkisi salt okuma, Actions PR açıp onaylayamıyor. Bakılamayan: depoya kurulu GitHub uygulamaları.
4. **Ön yüzün altı kararı verildi ve taslaklara yazıldı** (KR-014 Seçim 4–9; 4. bölüm). Üçü koda geçti (EP-016), üçü "yapma" kararıdır (kitaplıklar gerektiren ekranla, adlar Türkçe, izleme canlıya çıkmadan önce).
5. **EP-016, üç görev, üçü de ilk koşuda geçti.** GV-181: hata iletisi tek kalıba indi (`frontend/src/shared/ui/hata-iletisi.tsx`: GenelHata ve AlanHatasi; `role="alert"` test dışı kaynakta artık yalnız bu dosyada). GV-182: parola belirleme bağlantısının taban adresi `UYGULAMA_ADRESI` ortam değişkeninden gelir; eksik ya da geçersizse eylem arka yüzü çağırmadan durur. GV-183: `frontend/src/features/kimlik` kökünde dosya kalmadı; 24 dosya konu klasörlerine taşındı.
6. **Kendi ölçümüm** (son alımdan sonra, birleşmiş dalda, `a2c4c80`): ön yüz test kümesi 42 dosya, 674 test, hepsi geçti (taşıma dosyaların çoğuna dokunduğu için bu kez tamamını koşturdum); ön yüz lint'i 0 uyarı; ön yüzün üretim derlemesi (`next build`) tamamlandı ve 20 rotanın tamamı istek anında çiziliyor (yalnız `_not-found` durağan); `h.py denetle` temiz. Arka yüz testlerini koşturmadım; bu dalda arka yüz kodu değişmedi.
7. **Tarayıcıda elle deneme** (2026-11-28, `node scripts/yerel-deneme.mjs`, geçici kip; üç işçinin de "denenmedi" diye yazdığı şey). Görülenler: yanlış parolayla girişte genel hata ortak bileşenden çiziliyor (kalın, kırmızı, `role="alert"`); parola belirleme ve kullanıcı açma formlarında alan hataları küçük ve kırmızı çiziliyor, girdiye `aria-describedby` ile bağlı ve bağlı öğe sayfada var; ilk yöneticinin parolası belirlendi, giriş ve çıkış çalıştı (taşınan dört Server Action'dan üçü); kullanıcı açınca gösterilen bağlantı `http://localhost:3100/parola-belirle?kod=…` biçiminde (betiğin verdiği `UYGULAMA_ADRESI`); panelin 13 sayfası 200 döndü ve hata sınırına düşmedi. Görülmeyenler: parola kodu üretme, üyelik verme, parola değiştirme ve yönetim formlarının gönderimi elle denenmedi; tarayıcının Origin başlığı ile ortam değişkeni bu denemede aynı adresti, ikisinin ayrıştığı durum yalnız birim testte sınandı. Deneme kapandı: geçici iki veritabanı silindi, kapılar boş.
8. **Dalın büyüklüğü** (`git diff --shortstat 0b885ff..cd15858`): 78 dosya, 753 satır eklendi, 438 satır silindi; çoğu taşımadır. Araç kayıtlarına göre 3 görev, 11,50 dolar.

**Önce bakman gerekenler**

- 9. bölüm madde 1: dal senin sözünle gönderildi ve PR #22 açıldı; birleştirme senin kararın.
- 9. bölüm madde 2: senin terminalinden çalışması gereken kabul ve kapatma komutları.
- 8. bölüm: yeni ortam değişkeni; ön yüzü çalıştıran her ortamda tanımlanmalı.

## 2. Görevler

<!-- otomatik:basla -->
Bu bölümü araç üretir (`python3 harness/h.py rapor uret <dosya>`); sayılar aracın kayıtlarından (`.harness/gorev/`) okunur, elle yazılmaz. Süre ve maliyet her görevin koşu geçmişindeki BÜTÜN işçi koşularının ve incelemelerinin toplamıdır; 'Koşu' kolonu işçi koşusu / inceleme sayısıdır. Koşu geçmişi olmayan eski görevde yalnız son işçi koşusu ve son inceleme sayılır, 'Koşu' kolonu boş kalır.

Tabloda 3 görev var, 3 tanesi alındı. Koşuların ve incelemelerin toplamı: 32.6 dakika, 11.50 dolar.

| Görev | Plan | Başlık | Aşama | Koşu | İşçi (dk) | İnceleme (dk) | Dolar | Dosya | İncelemenin bulguları | Cevaplanan soru |
|---|---|---|---|---|---|---|---|---|---|---|
| GV-181 | EP-016 1 | Tek hata kalıbı: genel hata ve alan hatası ortak bileşenden gösterilir | alındı | 1 / 1 | 6.0 | 3.4 | 3.37 | 30 | 0 engel, 0 öneri | 0 |
| GV-182 | EP-016 2 | Parola belirleme bağlantısının taban adresi ortam değişkeninden gelir | alındı | 1 / 1 | 5.7 | 3.8 | 3.03 | 10 | 0 engel, 3 öneri | 0 |
| GV-183 | EP-016 3 | Klasör düzeni: kimlik feature'ının kökündeki dosyalar konu klasörlerine taşınır | alındı | 1 / 1 | 8.6 | 5.2 | 5.11 | 86 | 0 engel, 3 öneri | 0 |
<!-- otomatik:bitir -->

## 3. İncelemenin önerileri

Bu bölümü araç üretir (`python3 harness/h.py rapor uret <bu dosya>`): tablodaki her görevin son incelemesindeki 'öneri' bulguları; 'engel' bulguları listelenmez.

<!-- oneriler:basla -->
- GV-182 · `frontend/src/features/kimlik/kullanici-eylemleri.ts:153` — parolaKoduUret ortam değişkenini kimlik doğrulamasından ÖNCE okuyor (kimlik kayitIsi içinde doğrulanıyor).
- GV-182 · `frontend/src/features/kimlik/uyelik/uyelik-eylemleri.ts:71` — Koku, tekrar eden kod: bağlantı iki dosyada aynı iki satırla kuruluyor (URLSearchParams ve `${kok}/parola-belirle?${sorgu}`).
- GV-182 · `frontend/src/shared/backend/istek.ts:30` — Koku, yeri yanlış parça: genel ortam değişkeni okuyucusu backend istek modülünden dışa açıldı.
- GV-183 · `frontend/src/features/kimlik/_shared/semalar.ts:2` — _shared ile yetenek arasında karşılıklı bağımlılık var.
- GV-183 · `frontend/src/features/kimlik/parola/parola-adresi.tsx:1` — parola-adresi.tsx'i parola/ klasöründe hiçbir dosya kullanmıyor; onu kullanan üç dosyanın ikisi kullanici/, biri uyelik/ altında.
- GV-183 · `.harness/gorev/GV-183/bitis.json:1` — Bitiş kaydının özetindeki '23 dosya (19 kaynak + 4 test)' sayısı yanlış.
<!-- oneriler:bitir -->

## 4. Kullanıcının verdiği kararlar

Hepsi 2026-11-28; kayıtları bu oturumun konuşması, KR-014 (Seçim 4–9), KU-022 ve KR-017'dir. Söz defterinde yoktur (bu oturumun kancaları eski ayardan koşuyor; önceki rapor 7. bölüm madde 4).

1. İleti: "tamam devam lets go" (kalan işlerin listesinden sonra).
2. İleti: "githubdaki repo açık sadece bana pr açma ve commit push atabilme yetkisine göre ayarla". Ölçüldü; ayar zaten öyleydi (1. bölüm madde 3).
3. PR #21 (soru penceresi): "Birleştir".
4. Kanondaki dört istemci kitaplığı (soru penceresi): "Gerektiren ilk ekranla".
5. Hata gösterimi (soru penceresi): "Sayfa içi tek kalıp".
6. Klasör düzeni (soru penceresi): "Hepsi alt klasöre".
7. `main` koruması (soru penceresi): "PR ve dört kontrol zorunlu".
8. Adlar (soru penceresi): "Bugünkü adlar kalsın".
9. Bağlantı adresi (soru penceresi): "Ortam değişkeninden".
10. Hata izleme, iz kimliği ve paket bütçesi (soru penceresi): "Canlıya çıkmadan önce, şimdi değil".
11. Bu dal (soru penceresi): "Gönder ve PR aç". Birleştirme için ayrıca sorulacak.
12. Hesap devralma sınırı (önceki rapor 9. bölüm B madde 1; soru penceresi): "Tetik teli testi": tohumda parola bağlantısı üretme izninin yalnız SuperAdmin'de olduğunu sınayan test; izin başka role verilirse kırılır. Bu dalda yapılmadı; sıradaki iş.
13. Aktarılamayan iz ve olay notları (önceki rapor B madde 2; soru penceresi): "Üst deneme ve karantina". Deneme sayısı henüz seçilmedi; bu dalda yapılmadı.
14. Kalan arka yüz maddeleri (önceki rapor B madde 4–11; soru penceresi): "Canlı öncesi listesine". Bu dalda yazılmadı; sıradaki iş.

## 5. Ajanın verdiği kararlar

Hepsi teyidini bekler.

**Ana oturumun kararları**

1. Üç küçük ön yüz konusu sana sorulmadan ajan kararı olarak yazıldı ve bugünkü hâliyle kaldı (KR-014 AK-1 … AK-3): parola belirleme kodu adres sorgusunda taşınır; `/oturum-bitti` çerezleri GET ile siler; teşhis ve kullanıcı ayrıntısı sayfaları isteği yetki denetiminden önce yapar. Gerekçeleri düğümde; kabul sorusunda karşına çıkar.
2. Yeni ortam değişkeninin adı `UYGULAMA_ADRESI` (KR-014 AK-5); eksik ya da geçersizse eylem açık hatayla durur ve arka yüzü çağırmaz, böylece üretilmiş tek kullanımlık kod boşa gitmez.
3. Kural kümesinde kontrollerin kaynağı GitHub Actions'a sabitlendi (uygulama kimliği 15368, kontrollerin kendisinden okundu): aynı adı taşıyan başka bir kaynağın durumu sayılmaz. "Dal güncel olmalı" şartı konmadı (her PR'ı yeniden taban almaya zorlardı).
4. EP-016 bir karar düğümüne dayandırılmadı: KR-014 taslaktır ve taslağa dayanan iş araçta durur; iş, aynı gün verdiğin seçimlere dayanarak yürüdü.
5. Epic'in üç yaprağı sıraya kondu (tek kalıp, bağlantı adresi, taşıma): taşıma her dosyaya dokunduğu için en sona alındı.
6. Tasarım protokolünün "her seferinde tek soru" kuralına harfiyen uymadım: sorular dörderli pencerelerle soruldu; her biri önerisi ve gerekçesiyle.

**İşçilerin kararları** (tamamı: her görevin `bitis.json` dosyasında)

- GV-181: iki bileşen tek dosyada; boşluk denetimi bileşenin içine alındı; sınıfsız yazılmış genel hatalar ortak bileşenin sınıfını aldı (kalın ve kırmızı), yani birkaç ekranda hata iletisinin görünümü değişti.
- GV-182: okuma ve doğrulama ayrı dosyada (`uygulama-adresi.ts`); üyelik verme bu denetimi her üyelikte yapar, yalnız SuperAdmin'de değil.
- GV-183: `eylemler.ts` ikiye bölündü ve iki klasörde de aynı adı taşıyor (`oturum/eylemler.ts`, `parola/eylemler.ts`); üç satırlık özel yardımcı iki parçaya kopyalandı; GV-182'nin eklediği `uygulama-adresi.ts` `_shared` klasörüne gitti.

## 6. Duruşlar ve nedenleri

Yok: üç görev de ilk koşuda incelemeden geçti; yürütme durmadı.

## 7. Hatalar

1. **"lint kurallarını ekle" iletini ilk okuyuşta yanlış anlayabilirdim; sordum.** İki kural zaten eklenmişti; soru sayesinde üç kural daha istediğin anlaşıldı. Aynı soruda işaretlediğin "başka bir şey kastettim" hâlâ cevapsız (9. bölüm madde 4).
2. **Üç kartta yol olarak `frontend/src/**` verdim** ve araç üçünde de "kapsam geniş" uyarısı verdi (128 ve 130 dosya). Dokunulan dosyalar dağınıktı; daha dar bir liste çıkarmadım. Görevler sırayla koştuğu için çakışma olmadı.
3. **Tek soru kuralı** (5. bölüm madde 6).
4. **GV-183'ün kartında bir dosyayı yanlış klasöre yazdım.** `parola-adresi.tsx` dosyasını `parola/` klasörüne verdim; onu kullanan üç dosyanın ikisi `kullanici/`, biri `uyelik/` altında, yani kartın kendi ölçütüne göre yeri `_shared/` idi. İşçi kartı uyguladı, inceleyici fark etti (3. bölüm). Düzeltilmedi; 9. bölüm madde 6.
5. **GV-183'ün kartında kökteki dosya sayısını eksik saydım** (19 yazdım; GV-182'nin eklediği dosyayla 20 kaynak ve 4 test, toplam 24 idi). Kart "işçi başlamadan yeniden listeler" dediği için iş eksik kalmadı.

## 8. Araçta değişenler

`harness/` altında değişiklik yok. Aracın çevresinde iki şey değişti:

1. **Ana dalın kural kümesi** (GitHub ayarı; depoda dosyası yok): bundan sonra her değişiklik, bilgi tabanı düzeltmesi dahil, PR ile ve dört kontrol geçince girer. Ana dala doğrudan iten bir akış varsa artık reddedilir.
2. **Yeni ortam değişkeni `UYGULAMA_ADRESI`**: ön yüzü çalıştıran her ortamda tanımlanmalıdır; yoksa kullanıcı açma, parola kodu üretme ve üyelik verme eylemleri açık hatayla durur. Yerel deneme betiği (`scripts/yerel-deneme.mjs`) değeri kendisi verir.

## 9. Kullanıcıdan beklenenler ve açık işler

**Senin sözünü bekleyenler**

1. **PR #22'nin birleştirilmesi.** Dal senin sözünle gönderildi ve PR açıldı (10. bölüm); birleştirme senin kararın. `main` artık yalnız PR ile ve dört kontrol geçince giriyor; kontroller kırmızı çıkarsa PR birleştirilemez.
2. **Kabul ve açık uç kapatma bu oturumdan çalışmıyor** (izin modu soruyu göstermiyor); senin terminalinden ya da izin modu değişince:
   - `python3 harness/h.py acik-uc kapat KR-017 AU-1 --karar "PR ve dört kontrol zorunlu; onay zorunlu değil (2026-11-28)"`: cevabını verdin, kural kümesi kurulu.
   - `python3 harness/h.py kabul KR-017 KU-022`: KR-017'nin ikinci açık ucu (ajanın GitHub kimliği) ve KU-022'nin açık ucu (GitHub ayarı bir denetim düğümüyle gösterilecek mi) hâlâ cevapsız; kabul onlara rağmen verilebilir mi, araç söyler.
   - KR-014 ve TS-004 kabule hazır değil: 24 Kasım'daki bağımsız incelemenin dokuz bulgusu açık; bugünkü seçimler onları kapatmadı.
   - Dört kabul edilmiş kuralın (KU-007, KU-010, KU-011, KU-013) mekanik düzeye çekilmiş ikinci sürümü hâlâ uygulanmadı. Yaması geçici klasörde duruyor ve makine yeniden başlarsa silinebilir; silinirse yeniden üretirim.
3. **Ajan kararlarının teyidi** (5. bölüm): KR-014 AK-1 … AK-5.
4. **"Başka bir şey kastettim" cevapsız.** Lint sorusunda dördüncü kutuyu da işaretledin ama ne kastettiğini yazmadın.

**Karar bekleyen konular (sıradaki turlar)**

5. Arka yüzün 12 maddesi (önceki rapor 9. bölüm B), KR-014 inceleme bulgusu 3 (komut biçimi) ve TS-010 (deneme sınırı, kaynak denetimi, güvenlik başlıkları; taslağı başka bir çalışma ağacında ve gönderilmemiş).

**Yapılmayanlar ve açık kalanlar**

6. İncelemenin altı önerisi uygulanmadı (3. bölüm). İkisi küçük birer iştir: `parola-adresi.tsx` dosyasının `_shared/` klasörüne taşınması (7. bölüm madde 4) ve `parolaKoduUret` eyleminin ortam değişkenini kimlik doğrulamasından sonra okuması (bugün geçersiz kimlik ve eksik değişken bir aradaysa "kayıt bulunamadı" yerine hata fırlatıyor).
7. `UYGULAMA_ADRESI` ön yüzün çalışacağı her ortamda tanımlanmalı (8. bölüm). Bu depoda canlı ortam tanımı yok; ortam kurulurken listeye girer.
8. Canlıya çıkmadan önce yapılacaklar listesi (KR-014 Seçim 9): hata izleme aracı, iz kimliği, paket boyu bütçesi. Plana dökülmedi.
9. GitHub tarafında bakılmayanlar: depoya kurulu uygulamalar; konu (issue) açma ve yorum herkese açık; Actions'ta her eylem çalıştırılabilir (`allowed_actions: all`; iş akışları SHA ile sabit); ajanın ayrı kimliği (KR-017 AU-2).
10. Ana çalışma ağacındaki yerel `main` geride; `git pull --ff-only` senin işin (oturum ana ağaca yazamıyor). Geride kaldıkça bu oturumun kancaları eski ayardan koşuyor ve cevapların söz defterine düşmüyor.
11. Docker Desktop ile `dextra-postgres` ve `dextra-redis` kapları açık (ben başlattım; görevlerin ön kontrolü istiyor). İşin bitince kapatabilirsin.

## 10. PR'lar

- PR #21 (kod tabanı denetimi, EP-015): senin sözünle birleştirildi (`0b885ff`).
- PR #22 (bu dal): senin sözünle açıldı (https://github.com/mrburakgenc/dextra/pull/22); bu satır yazılırken kontroller koşuyordu, birleştirilmedi.

## 11. Günlük

Hepsi 2026-11-28.

1. PR #21'in kontrolleri yeşildi; sözünle birleştirildi.
2. Ön yüz kararları için ilk soru penceresi: kitaplıklar, hata gösterimi, klasör düzeni.
3. Depo erişimi isteğin ölçüldü; ayar zaten istediğin gibiydi. `main` koruması soruldu, kural kümesi 28301662 kuruldu ve geri okundu.
4. İkinci soru penceresi: adlar, bağlantı adresi, ertelenenler.
5. Yeni dal `worktree-on-yuz-kararlari`, `origin/main` üstünden açıldı.
6. Cevaplar taslaklara yazıldı (KR-014, TS-004, KR-017, KU-022; `223f44f`).
7. EP-016 açıldı, üç yaprak eklendi, yürütüldü: GV-181, GV-182 ve GV-183 sırayla koştu, incelendi, alındı; duruş olmadı.
8. Birleşmiş dalda ön yüz testleri, lint ve üretim derlemesi koşturuldu.
9. TS-004'ün dosya düzeni ve ortam değişkenleri uygulanan hâle çekildi (`cd15858`).
10. Uygulama geçici veritabanıyla yerelde açıldı, tarayıcıda denendi, kapatıldı.
11. Bu rapor yazıldı.
12. Üçüncü soru penceresi: dalın gönderilmesi ve arka yüzün üç konusu (4. bölüm madde 11–14).
13. Dal gönderildi (push kapısı temiz), PR #22 açıldı.
