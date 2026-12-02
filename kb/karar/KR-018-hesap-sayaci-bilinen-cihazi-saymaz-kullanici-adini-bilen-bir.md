---
kimlik: KR-018
tur: karar
durum: kabul
surum: 1
baslik: Hesap sayacı bilinen cihazı saymaz: kullanıcı adını bilen biri hesabı kilitleyemez
agirlik: cift-yonlu
tip: mimari
tarih: 2026-12-01
baglam: TS-010
---
Kullanıcı adını bilen birinin yanlış denemelerle hesabı herkese kapatabilmesine karşı giriş ucuna "bilinen cihaz" kanıtı eklenir: o hesapla bu tarayıcıdan daha önce başarıyla girilmişse deneme hesap geneli sayaca değil yalnız o cihazın kendi sayacına yazılır; kazanılan, saldırı sürerken hesabın sahibinin bilinen cihazından girebilmesidir, bedeli çıkışta silinmeyen yeni bir uzun ömürlü çerez, yeni bir tablo ve yeni cihazdan girişin saldırı süresince kapalı kalmasıdır.

## Bağlam
- Kaynak: 2026-12-01 güvenlik denetimi, Bulgu 5 (orta; OWASP A07). PR #29 ile birleşen düzeltmelerin dışında, karar beklediği için bırakıldı. Kullanıcı (2026-12-01): "karar taslaklarını yaz".
- Bugünkü düzen (ölçüldü, 2026-12-01, `backend/src/shared/guvenlik/domain/deneme-siniri.ts`): (hesap, adres) çifti için 15 dakikada 5, yalnız hesap için 15 dakikada 20 deneme. Hesap anahtarı küçük harfe çevrilmiş kullanıcı adıdır, kişinin var olup olmadığına bakılmaz. Eşiklerden biri doluysa herkes 429 alır.
- Bu bedel TS-010'da kullanıcının seçimiyle yazılıdır (2026-11-26; Seçenek 2-A "geçici ret: saldırgan kurbanın hesabına karşı sınırı doldurabilir", Seçenek 3-A). Bu karar o seçimi geri almaz; hesap eşiğinin vurduğu kişiyi daraltır.
- Denetim lab'da gerçek isteklerle doğruladı: dört adresten 5'er yanlış deneme, hesabın sahibine başka adresten doğru parolayla 429 (`yenidenDenemeSn: 891`) döndürdü. Saldırgan 15 dakikada bir 20 istekle bunu süresiz sürdürebilir. Açık oturumların yenilenmesi etkilenmiyor (lab: kilitliyken yenileme 200).
- İlk yöneticinin adı kodda `superadmin` olarak sabittir ve depo herkese açıktır; saldırının hedefi tahmin gerektirmez (bkz. KR-019).
- Denetimin önerisi "var olan `dextra_cihaz` çerezini giriş ucunda da oku" idi. Bu öneri bu koda olduğu gibi uymaz (ölçüldü, 2026-12-01): `dextra_cihaz` her girişte yeniden üretilen, tek oturuma bağlı bir sırdır (`giris.handler.ts:63`; tabloda yalnız özeti durur) ve `oturumCerezleriniSil` onu çıkışta ve `/oturum-bitti` yolunda öbür iki çerezle birlikte siler (`frontend/src/shared/oturum/cerezler.ts`). Kilitlenmenin zarar verdiği kişi tam olarak oturumu düşmüş ya da çıkış yapmış kişidir ve onda bu çerez yoktur.

## Ölçütler
1. Hesap eşiği saldırganca doldurulmuşken sahibin bilinen cihazından doğru parolayla girişi. Hedef: geçer. Ölçüm: uçtan uca test (lab senaryosunun tekrarı).
2. Bilinen cihaz kanıtı olmadan kaba kuvvete izin verilen toplam deneme. Hedef: bugünkünden fazla değil. Ölçüm: aynı test, kanıtsız istemcilerle.
3. Çalınmış ya da süresi geçmiş bir kanıtla yapılabilecek deneme sayısı. Hedef: cihaz başına sınırlı; parola değişince ve kişi unutulunca kanıt geçersiz. Ölçüm: birim testleri.
4. Var olan giriş testlerinde değişen beklenti. Hedef: 0.

## Seçenekler
### A — Bugünkü gibi (TS-010 Seçenek 2-A)
Teknik: sabit pencereli geçici ret. Kazanç: değişiklik yok. Bedel: Bulgu 5 açık kalır; kök yönetici dahil herkes, adı bilinirse yeni girişten süresiz alıkonabilir. Ölçüt 1'i karşılamaz.
### B — Bilinen cihaz kanıtı (OWASP "device cookie")
Başarılı girişten sonra tarayıcıya, oturumdan bağımsız ve çıkışta silinmeyen ikinci bir çerez verilir; çerez rastgele bir sır taşır, sunucuda (kişi, sır özeti) olarak tutulur. Girişte geçerli kanıt varsa deneme hesap sayacına yazılmaz, o kanıtın kendi sayacına yazılır; kanıtın sayacı dolarsa o kanıt pencere boyunca reddedilir. Kanıtsız ya da geçersiz kanıtlı deneme bugünkü gibi sayılır. Kazanç: dört ölçütü karşılar; saldırgan yalnız kanıtsız girişi kapatabilir. Bedel: yeni tablo ve çerez; çerez çalınırsa hırsıza cihaz başına ayrı bir deneme hakkı açılır (ölçüt 3 bunu sınırlar); yeni cihazdan giriş saldırı süresince kapalı kalır.
### C — Artan bekleme (TS-010 Seçenek 2-B)
Her başarısız denemede bekleme katlanır. Kazanç: hesap hiç tümüyle kapanmaz. Bedel: saldırgan beklemeyi sürekli yüksek tutar; sahibin girişi yine fiilen engellenir. Ölçüt 1'i karşılamaz.
### D — Eşik aşılınca insan doğrulaması (CAPTCHA)
Kazanç: sahibin girişi açık kalır. Bedel: dış hizmete bağımlılık ya da kendi yazılan bulmaca; erişilebilirlik sorunu; iç ağda çalışan kurum kurulumlarında dış hizmete çıkış olmayabilir. Ölçüt 4'ü ve bağımlılık ilkesini zorlar.

## Seçim
B. A, kullanıcının TS-010'da bilerek kabul ettiği bedeldi; denetim bu bedelin kök yöneticiyi de süresiz dışarıda bırakabildiğini lab'da gösterdi. C bedeli azaltmaz, yalnız biçimini değiştirir. D dış bağımlılık getirir. Vazgeçilen: giriş akışının sadeliği ve "çıkış bütün çerezleri siler" özelliği (bilinen cihaz çerezi kalır).

## Sonuçlar
- Olumlu: saldırı sürerken sahip, daha önce girdiği tarayıcıdan girer; kanıtsız istemcilere karşı koruma aynı kalır.
- Olumsuz: yeni bir uzun ömürlü çerez ve tablo; ortak bilgisayarda çıkış yapan kişinin cihazı "bilinen" kalır (kanıt parola yerine geçmez, yalnız sayacı ayırır). Yeni cihazdan giriş saldırı süresince yine kapalıdır.
- Yükümlülük: sır sınayan bir giriş ucu, hesap geneli sayacına yalnız o hesap için geçerli bilinen cihaz kanıtı taşımayan denemeleri yazar; kanıt parola değişiminde, pasife almada ve unutmada geçersiz olur (KU-023).
- Ortak parça: deneme sınırının var olan ortak parçası (`backend/src/shared/guvenlik/application/deneme-siniri.ts`) kanıtlı anahtarı üçüncü anahtar türü olarak alır; ayrı bir sınır düzeneği yazılmaz.

## Doğrulama
Uçtan uca test: lab senaryosu (dört adresten 20 yanlış deneme) ardından bilinen cihazla doğru giriş 200, kanıtsız doğru giriş 429. Birim testleri: geçersiz, süresi dolmuş, başka kişiye ait ve parola değişiminden önce verilmiş kanıt bugünkü gibi sayılır. Ölçüm henüz yapılmadı.

## Varsayımlar
- Ölçüldü (2026-12-01, lab, denetim raporu): kilit açık oturumların yenilenmesini etkilemiyor.
- Varsayım (2026-12-01, ölçülmedi): yöneticiler çoğunlukla aynı birkaç tarayıcıdan girer; kanıt bu yüzden saldırı anında çoğu durumda vardır.

## Geri dönüş
Çerez yazılmaz ve okunmaz olur, tablo düşürülür; davranış Seçenek A'ya döner. Taşınacak veri yoktur. Yeniden bakma tetiği: bilinen cihaz kanıtıyla yapılan başarısız denemelerin hesap eşiğini aşacak sayıya ulaştığı bir olay ya da sistemin kurum ağı dışına açılması.

## İstisna yolu
Bilinen cihazı da olmayan sahip saldırı sürerken giremez; o durumda yol bugünküyle aynıdır: pencere dolması beklenir ya da kurum ağında saldırının geldiği adres engellenir. Kök yönetici için ayrıca KR-008'in kilitlenme yolu (kurulum komutuyla bağlantı) geçerlidir. Giriş yöntemi parola olmayan bir proje (KR-009 Seçim 3, giriş yöntemi kapısı) aynı kanıtı kullanır; kullanamıyorsa sayacı bugünkü gibi kalır ve nedenini kendi kararına yazar.

### Ajan kararları
- AK-1 Ağırlık çift yönlüdür: yeni çerez ve tablo silinince eski davranışa dönülür; dışarıya verilmiş bir söz ya da taşınacak veri yoktur.
- AK-2 Seçim B olarak önerildi; kullanıcı TS-010'da A'yı seçmişti. Kabul edilmezse TS-010'daki seçim geçerli kalır.
- AK-3 Var olan `dextra_cihaz` çerezi kanıt olarak kullanılmaz, ayrı bir çerez açılır: o çerez oturuma bağlıdır ve çıkışta silinir (Bağlam). Denetimin önerisi bu noktada düzeltildi.
- AK-4 Kanıt sunucuda tabloda (kişi, sır özeti, verilme ve son kullanım zamanı) durur, imzalı ve durumsuz bir belirteç olarak taşınmaz: parola değişiminde, pasife almada ve unutmada satırları silmek, imzalı belirteci geri çağırmaktan basittir ve oturum sırrının özetle tutulma biçimiyle aynıdır.
- AK-5 Kanıtın kendi sayacı (hesap, kanıt) çifti üzerinden tutulur ve (hesap, adres) çiftinin eşiğiyle aynı değeri alır (15 dakikada 5); başlangıç değeridir, ölçülmedi.
- AK-6 Bilinen cihaz kanıtı yalnız sayacı ayırır, parolanın yerine geçmez ve oturum açmaz.
- AK-7 Bu kararın tasarım kaydı açılmadı: çift yönlüdür ve TS-010'un deneme sınırı tasarımına üçüncü bir anahtar ekler; seçenekler bu düğümdedir.

## Kapanan uçlar
- AU-1 (2026-12-01): Bilinen cihaz kanıtının ömrü ne olsun (örneğin 90 gün) ve kişi başına en çok kaç bilinen cihaz tutulsun? — karar: 90 gün; kişi başına en çok 10 bilinen cihaz, fazlası olunca en eski silinir (kullanıcı, 2026-12-01)
  - Ek (kullanıcı, 2026-12-02; GV-202 incelemesi): 90 gün son başarılı kullanımdan sayılır, her başarılı girişteki döndürme ömrü yeniden başlatır; "en eski", son kullanımı en eski olan kanıttır. Başarısız deneme ömrü uzatmaz.
  - Ek (GV-203 incelemesi; kullanıcının 2026-12-02 "son düzenlemeleri yap bitir dallanıp budaklanma" talimatıyla hesap başına kanıt yerine bedel olarak yazıldı): tarayıcı başına tek bilinen cihaz çerezi tutulur; aynı tarayıcıdan başka bir hesapla başarılı giriş önceki hesabın kanıtını çerezden siler, koruma o tarayıcıdan en son giren hesapta kalır.
