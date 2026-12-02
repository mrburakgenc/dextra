---
kimlik: KR-019
tur: karar
durum: kabul
surum: 1
baslik: İlk yöneticinin kullanıcı adı kurulumda verilir; kurulum komutu kişiyi addan değil üyelikten bulur
agirlik: cift-yonlu
tip: mimari
tarih: 2026-12-01
baglam: TS-002
---
İlk SuperAdmin'in kullanıcı adı koddaki `superadmin` sabitinden değil kurulum ortamından gelir ve kurulum komutu bağlantıyı üreteceği kişiyi addan değil (Kök, SuperAdmin) üyeliğinden bulur; kazanılan, herkese açık depoda her kurulumun kök yönetici adının bilinmemesi ve adın sonradan değiştirilebilmesidir, bedeli kurulumda bir ortam değişkeninin daha zorunlu olmasıdır.

## Bağlam
- Kaynak: 2026-12-01 güvenlik denetimi, Bulgu 5'in yanındaki not ("ilk yöneticinin sabit adı"). Kullanıcı (2026-12-01): "karar taslaklarını yaz".
- Bugünkü düzen (ölçüldü, 2026-12-01): ilk kurulum göçü kişiyi `kullaniciAdi: 'superadmin'` ile yazar (`backend/src/features/kimlik/_shared/infrastructure/tohum/kimlik-kurulum.goc.ts:148`); kurulum komutu bağlantıyı aynı sabit ada üretir (`kurulum-baglantisi.command.ts:5`, `SUPERADMIN_KULLANICI_ADI`). Seçim TS-002 AK-3'tür (ajan kararı; TS-002 taslak).
- Depo herkese açıktır; bu yüzden her Dextra kurulumunda kök yöneticinin adı bilinir ve KR-018'in kapattığı kilitleme saldırısının hedefi tahmin gerektirmez.
- Ad değiştirme bugün mümkündür ama kurulum komutunu bozar: SuperAdmin kendi giriş bilgisini değiştirebilir (TS-011 Yapı 9; KR-008 Seçim 47), ama komut kişiyi sabit adla aradığı için ad değişince kilitlenme yolu (KR-008 "Kilitlenme") çalışmaz.
- Rol kodu `superadmin` (`KOK_YONETICI_ROL_KODU`) bir kullanıcı adı değildir; bu kararın konusu değildir.
- Öğretici not: kullanıcı adının gizli tutulması tek başına bir güvenlik önlemi sayılmaz (teknik adı "gizlilikle güvenlik"; OWASP kullanıcı adını sır saymaz). Asıl önlem KR-018'dir; bu karar ikinci katmandır ve tek başına kabul edilmesi Bulgu 5'i kapatmaz.

## Ölçütler
1. Kodda kalan sabit kullanıcı adı sayısı. Hedef: 0. Ölçüm: `rg "kullaniciAdi: '"` tohum ve kurulum dosyalarında.
2. Ad değiştirildikten sonra kurulum komutunun çalışması. Hedef: çalışır. Ölçüm: uçtan uca test.
3. Ad verilmeden boş veritabanına kurulum. Hedef: göç açık bir iletiyle durur. Ölçüm: göç testi.

## Seçenekler
### A — Bugünkü gibi sabit ad (TS-002 AK-3)
Kazanç: kurulum ek girdi istemez. Bedel: ad her kurulumda bilinir; ad değişirse kurulum komutu çalışmaz. Ölçüt 1 ve 2'yi karşılamaz.
### B — Ad kurulum ortamından gelir; komut kişiyi üyelikten bulur
Göç adı bir ortam değişkeninden okur, değişken yoksa durur. Kurulum komutu kişiyi canlı (Kök, SuperAdmin) üyeliği olan, sistem aktörü olmayan ve unutulmamış kişi olarak bulur. Kazanç: üç ölçütü karşılar. Bedel: kurulum belgesine ve test ortamlarına bir değişken daha; göçün sonucu ortama bağlı olur.
### C — Sabit ad kalır, ilk girişte ad değiştirmek zorunlu
Kurulum bağlantısıyla parola belirlenirken kişi yeni adını da seçer. Kazanç: kurulum ortamına yeni değişken girmez. Bedel: parola belirleme akışına yalnız ilk kurulumda görünen bir alan; ilk girişe kadar ad yine `superadmin`'dir; komutun addan bağımsız olması yine gerekir.
### D — Sabit ad kalır; kilitleme yalnız KR-018 ile kapatılır
Kazanç: değişiklik yok; gerekçesi açık: kullanıcı adı sır değildir. Bedel: ölçüt 2 karşılanmaz (ad değişince komut bozulur); KR-018 kabul edilmezse hedef tahminsiz kalır.

## Seçim
B. C aynı sonuca daha karmaşık bir ekranla varır ve ad kısa bir süre yine bilinir. D kurulum komutunun ad değişince bozulmasını bırakır. Vazgeçilen: kurulumun girdisiz olması.

## Sonuçlar
- Olumlu: kök yöneticinin adı kuruluma özeldir; ad değişince kilitlenme yolu çalışmaya devam eder.
- Olumsuz: kurulumda bir değişken daha; yerel ve test ortamlarının değişkeni tanımlaması gerekir. Var olan veritabanlarında ad `superadmin` kalır (göç yeniden koşmaz); isteyen yönetici adını giriş bilgisi değiştirme ucuyla değiştirir.
- Yükümlülük: kimlik kodu bir kişiyi koddaki sabit bir kullanıcı adıyla aramaz; kişi kimliğinden ya da üyeliğinden bulunur (KU-024).
- Ortak parça: gerekmez.

## Doğrulama
Ölçüt 1 için arama; ölçüt 2 ve 3 için uçtan uca ve göç testi. Ölçüm henüz yapılmadı.

## Varsayımlar
- Ölçüldü (2026-12-01): sabit ad iki yerde (göç ve kurulum komutu) kullanılıyor; rol kodu ayrıdır.
- Varsayım (2026-12-01, ölçülmedi): canlı kurulum henüz yok; var olan veritabanları yerel ve deneme ortamlarıdır.

## Geri dönüş
Değişken isteğe bağlı yapılır ve varsayılanı `superadmin` olur; komutun üyelikten bulması kalabilir. Bedeli küçüktür. Yeniden bakma tetiği: kurulumun ortam değişkeni olmadan yapılması gereken bir dağıtım biçimi.

## İstisna yolu
Kurulum ortamında değişken verilemiyorsa (örneğin hazır bir imajla kurulum) göç durur; kurulum yapan kişi değişkeni verip yeniden başlatır. Otomatik testler adı kendi değişkenleriyle verir. Birden çok canlı SuperAdmin varken kurulum komutu kendiliğinden birini seçmez, durur ve hangi kişi için bağlantı üreteceğini sorar.

### Ajan kararları
- AK-1 Ağırlık çift yönlüdür: değişken isteğe bağlı yapılınca eski davranışa dönülür; veri taşınmaz.
- AK-2 Seçim B olarak önerildi; TS-002 AK-3'teki sabit ad seçimini ezer.
- AK-3 Kurulum komutu girdisiz kalır ve kişiyi üyelikten bulur; birden çok aday varsa durur ve kullanıcı adını argüman olarak ister (İstisna yolu). Kendiliğinden ilkini seçmek, yanlış kişiye kurulum bağlantısı üretebilirdi.
- AK-4 Var olan veritabanlarındaki `superadmin` adı göçle değiştirilmez: ad değişikliği kişinin giriş bilgisidir ve oturumlarını kapatır (TS-011); bunu yöneticinin kendisi yapar.
