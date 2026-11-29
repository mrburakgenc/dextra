---
kimlik: TS-012
tur: tasarim
durum: taslak
surum: 1
baslik: Olay yolunun tabanı: aktör bağlamı, kuyruk göçü, yeniden sürme ve işlenen olay temizliği
agirlik: cift-yonlu
tarih: 2026-11-29
---
Olay yolunun tüketici tarafında eksik kalan dört parça, ilk gerçek tüketici gelmeden kurulur: tüketicinin sistem aktörüyle çalışacağı bağlam, kuyruk şemasını kuran komut, başarısız işleri yeniden süren komut ve işlenen olay kayıtlarının temizliği. Ayrıca yetkinin derlenmesi ölçülür. Bu kayıt taslaktır: kapsamı kullanıcı 2026-11-29'da seçti ("Dördünü de şimdi kur"; yetki önbelleği için "Önce ölç"); ayrıntılar ajan kararıdır ve kabulde teyit bekler.

## Sorun
Kullanıcı (2026-11-29): canlıdan önce arka yüzde kurulması gereken her şey kurulsun; olay yolu sorusuna cevabı "Dördünü de şimdi kur". Tasarımcı oturumunun önerisi ilk tüketiciye ertelemekti; kullanıcı önden kurmayı seçti. Bedeli bilerek kabul edildi: bu parçaların bugün çağıranı yoktur, yalnız testle doğrulanır.

Ölçülenler (2026-11-29; bağımsız bir tasarımcı oturumunun okuması, dosya ve satırlarıyla; ana oturum sayımı ve kuyruğun deneme ayarını kendisi gördü, öbürlerini görevin işçisi doğrular):
- Çalışan kodda olay türü 0, tüketici 0: outbox'a olay yazan yöntem, tüketici tabanı ve abone defteri yalnız testlerden çağrılır. İlk olay TS-011'in unutma ucuyla gelir (`kullanici.unutuldu`); tüketicisi yoktur.
- Başarısız iş: 8 deneme, 1 saniyeden üstel aralık, toplam pencere 127 saniye; her hata bir deneme tüketir; denemesi biten iş "başarısız" durur ve silinmez (`backend/src/shared/messaging/infrastructure/kuyruk/bullmq-is-kuyrugu.ts`). Sayısını TS-011'in ölçü ucu gösterir.
- Tüketici, olayı yapan aktörün yetkisiyle çalıştıracak bir bağlam bulamaz: istek bağlamı istek dışında hata atar (`backend/src/shared/observability/istek-baglami/istek-baglami.ts`). Hiç kuralı olmayan kaynakta okuma süzgeci boş liste döndürür (`backend/src/shared/yetki/infrastructure/okuma-kapisi.ts`): yeteneği tohumlanmamış aktörün tüketicisi "yapacak iş yok" deyip olayı işlenmiş sayar (KR-012 bulgu 7).
- Kuyruğun şemasını kuran göç yalnız testlerden çağrılır (`backend/src/shared/messaging/infrastructure/kuyruk/kuyruk-gocu.ts`); canlıda koşturacak komut yoktur.
- Başarısız işi yeniden süren bir yol yoktur. Outbox'tan geri sürmek yol değildir: başarısız iş dururken aynı kimlikli iş yok sayılır ve not 3 günde silinir (TS-003).
- İşlenen olay kayıtları (`islenen_olay`) hiç silinmez; tek silme sahiplenmeyi bırakmadır.
- Abone defteri süreç belleğindedir; aktarıcı, dinleyeni olmayan olayı "aktarıldı" sayar (KR-012 bulgu 8).

- Kapsam dışı: bağımlılık kesintisinde kuyruğu duraklatma ve devre kesici (ilk dış servise çıkan tüketiciyle); EVT-09'daki yeniden oynatma bayrağı ve geri doldurma; her tüketicinin izin bildirimi ve yayın öncesi tarama; dış sistem olaylarının çevrilmesi ve saga (EVT-11, EVT-12); ilk gerçek tüketici.
- Başarının ölçüsü: aşağıdaki "Doğrulama" maddeleri testle gösterilir.

## Kısıtlar
- KR-012'nin kuralları geçerlidir: tüketici yalnız çevirir ve kendi feature'ının komutunu çağırır; sistem aktörüyle çalışır; sıra güvencesi yoktur; tekrar güvenliği süreli sahiplenmeyle `islenen_olay` tablosundadır.
- Yeni izin, yeni uç ve yeni çalışma anı bağımlılığı eklenmez. Komutlar var olan komut satırı araçlarının kalıbına uyar (`backend/src/kurulum.ts`, `backend/src/yasak-tarama.ts`).
- Günlüğe olayın gövdesi ve hata metni yazılmaz (KR-013).

## Yapı
1. **Aktör bağlamı.** Tüketici tabanı, işi çalıştırmadan önce o tüketicinin feature'ının sistem aktörüyle bir çalışma bağlamı açar; komutlar ve repository'ler isteyeni oradan okur (istek bağlamının istek dışındaki karşılığı). Bağlam aktörün oturumu olmadığını bilir: oturum isteyen iş bu bağlamda çalışmaz.
2. **Kuralsız kaynak yapılandırma hatasıdır** (KR-012 bulgu 7). Aktör bağlamında, aktörün hiç kuralı olmayan bir kaynakta okuma süzgeci boş liste döndürmez, hata atar; iş başarısız olur ve "işlendi" yazılmaz. İnsan isteğinde davranış değişmez (orada kuralsız kaynak boş sonuçtur).
3. **Kuyruk göçü komutu.** Kuyruğun şemasını kuran göç bir komut satırı aracıyla koşturulur; ikinci koşusu zararsızdır. Yerel deneme betiği ve belge onu anar.
4. **Yeniden sürme komutu.** Bir kuyruğun başarısız işlerini yeniden süren komut satırı aracı; kuyruk kapısına bunun için bir yöntem eklenir. İşlenmiş tüketicide ikinci etki olmaz (tekrar güvenliği). Komut kaç işi sürdüğünü yazar; olayın gövdesini yazmaz.
5. **İşlenen olay temizliği.** Tamamlanmış `islenen_olay` kayıtları saklama süresinden sonra dönemsel silinir; tamamlanmamış (sahiplenilmiş) kayıt silinmez. Var olan döngü kalıbı kullanılır.
6. **KR-012 metni.** Üç cümle eklenir: abonelik, eski sürüm kopyaları kapandıktan sonraki olaylar için geçerlidir ve yeni tüketici, dinlediği yeni olayı yayan koddan bir yayın önce çıkar (bulgu 8); denemesi tükenen iş silinmez, sayılır ve komutla yeniden sürülür (bulgu 10); "kanondan olduğu gibi alınacaklar" satırı "okunacak ve uyarlanacak" olur.
7. **Yetkinin derlenmesinin ölçümü** (kullanıcı: "Önce ölç"). Yeniden koşturulabilir bir ölçüm betiği, sentetik veriyle (kişi, üyelik, grup ve yetenek sayıları parametre) önbellek boşken bir kişinin yetkisinin derlenme süresini ve sorgu sayısını, ve yeniden başlatma sonrasındaki ilk istek dalgasının toplam süresini ölçer. Sonuç bu kayda yazılır; Redis katmanı kararı (KR-010 Seçim 23) o sayılarla kullanıcıya yeniden götürülür. Betik sunucu tarafı kapıda koşmaz.

## Seçenekler
### Tüketici tarafı ne zaman kurulur
- A — İlk tüketiciyle (tasarımcı oturumunun önerisi). Kazanç: çağıranı olmayan kod yazılmaz. Bedel: ilk tüketiciyi yazan iş dört parçayı da taşır.
- B (seçildi; kullanıcı, 2026-11-29) — Önden kurulum. Kazanç: ilk tüketici hazır tabana gelir. Bedel: çağıranı olmayan, yalnız testle doğrulanan kod.
- C — Yalnız iki işletme komutu.
### Yetki önbelleğinin Redis katmanı
- A — Kurma, kararı düzelt. · B (seçildi; kullanıcı, 2026-11-29) — Önce ölç. · C — Şimdi kur.

## Aşamalar
(1) Aktör bağlamı, kuralsız kaynak hatası ve işlenen olay temizliği · (2) Kuyruk göçü komutu ve yeniden sürme komutu · (3) Yetki derleme ölçümü. Üçü ayrı dosyalara dokunur; sıra TS-011'den sonradır (ölçü ucu ve unutma olayı onunla gelir).

## Doğrulama
- Aktör bağlamı: örnek bir tüketici, aktörün yeteneğiyle bir komut çalıştırır ve değişiklik kaydı yazanı aktör olarak gösterir.
- Kuralsız kaynak: yeteneği tohumlanmamış aktörün tüketicisi boş sonuçla "işlendi" yazmaz; iş başarısız olur. İnsan isteğinde kuralsız kaynak eskisi gibi boş sonuç verir.
- Kuyruk göçü komutu: boş veritabanında şemayı kurar; ikinci koşu hata vermez ve bir şey değiştirmez.
- Yeniden sürme: başarısız iş komuttan sonra işlenir; aynı olayı tamamlamış tüketicide ikinci etki olmaz.
- Temizlik: saklama süresini aşmış tamamlanmış kayıt silinir; süresi dolmamış ve tamamlanmamış kayıt durur.
- Ölçüm: betik iki farklı veri boyunda koşar ve sayıları yazar.

**Kurulum durumu (2026-11-29).** Üç aşamanın üçü de EP-021 ile kuruldu (GV-196: aktör bağlamı, kuralsız kaynak hatası, işlenen olay temizliği; GV-197: kuyruk göçü ve yeniden sürme komutları, ölçüm betiği); iki görev de birer kez incelemede kaldı, yeniden koştu ve ayrı oturumda incelenip geçti. Yapı 1'in kodu (kullanıcı, 2026-11-29: "Tek alana geçir, yeniden koştur"): isteyenin kimliğini soran her kod onu istek bağlamındaki tek alandan (`isteyenKimligi()`) okur; oturum yalnız oturumun kendisi gerektiğinde okunur ve aktör bağlamında yoktur. Denenmeyenler: yeniden sürmenin ayrı bir arka yüz sürecinin dinlediği kuyruktaki davranışı; temizliğin büyük tablodaki süresi (dizin eklenmedi).

**Ölçüm sonucu (2026-11-29; `pnpm -C backend olcum:yetki-derleme`; yerel PostgreSQL, tek makine, bellek boş).** 1.000 kişi, kişi başına 3 üyelik, 2.000 yetenek: ortanca 2,23 ms, yüzde 95'i 3,78 ms, 6 sorgu; 1.000 kişilik dalga 2,48 sn. 5.000 kişi, 3 üyelik, 2.000 yetenek: 2,15 ms, 3,73 ms, 6 sorgu; dalga 11,96 sn. 5.000 kişi, 5 üyelik, 20.000 yetenek: 2,99 ms, 4,55 ms, 6 sorgu; dalga 15,17 sn. Ölçülmeyenler: ağ üzerindeki veritabanı, eşzamanlı ilk istekler, yasaklı kişi (yedinci sorgu). Kullanıcı sonucu görünce Redis katmanı için "Tasarımını yazdır" dedi: tasarım TS-013'tedir (taslak) ve kurma kararı orada verilir; açık uç 1 o zamana kadar açıktır.

### Ajan kararları
- AK-1 Yeniden sürmenin biçimi komut satırı aracıdır (uç değil): kuyruk bir kaynak değildir, izin ve ekran istemez; bedeli kabuk erişimi gerektirmesi ve izinin yalnız günlük satırı olmasıdır.
- AK-2 Denemesi tükenen iş için yeni düzenek kurulmaz: iş başarısızlar listesinde durur, sayılır ve komutla yeniden sürülür; bağımlılık kesintisinde kuyruğu duraklatma ilk dış servise çıkan tüketiciye kalır. "Deneme saymadan ertele" TS-003'te reddedilmişti.
- AK-3 Tamamlanmış işlenen olay kaydı 30 gün saklanır (adlandırılmış sabit). Dayanak: aktarılmış outbox notu 3 gün durur ve başarısız iş süresiz durup yeniden sürülebilir; kayıt, bir olayın yeniden teslim edilebileceği sürenin belirgin üstünde kalmalıdır. 30, kanonun outbox için verdiği sayıdır (KR-012 Kural 6); ölçülmüş bir ihtiyaç değildir ve kullanıcı değiştirebilir.
- AK-4 Aktör bağlamında kuralsız kaynak hata atar, insan isteğinde boş sonuç kalır: insanda "görmeye yetkin yok" olağan bir durumdur, aktörde ise eksik tohumdur ve sessiz geçmemelidir.
- AK-5 Her tüketicinin ihtiyaç duyduğu izinleri bildirmesi ve yayın öncesi tarama kurulmaz (bulgu 7'nin ikinci yarısı): hata, başarısız iş ve ölçü olarak görünür; tarama ilk gerçek tüketiciyle yeniden değerlendirilir.
- AK-6 Ölçüm betiği depoda kalır ama kapıda koşmaz: sayılar makineye bağlıdır, kapıyı yavaşlatmaya değmez.

## Açık uçlar
- AU-1: Yetkinin derlenmesi ölçüldükten sonra Redis katmanı kurulacak mı (KR-010 Seçim 23), yoksa karar süreç içi önbelleğe göre mi düzeltilecek? Ölçüm sonucu bu kayda yazılınca kullanıcıya götürülür.
- AU-2: Bağımlılık kesintisinde (dış servis) deneme sayısını tüketmeden kuyruğu duraklatma ne zaman ve nasıl kurulacak (KR-012 bulgu 10'un ikinci yarısı)? İlk dış servise çıkan tüketiciyle.
