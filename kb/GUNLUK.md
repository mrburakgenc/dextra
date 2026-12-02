# Bilgi tabanı günlüğü

Yalnız eklenir; satırları araç yazar (`h.py yeni`, `h.py kabul`). Son kayıtlar: `grep '^## \[' kb/GUNLUK.md | tail -5`

## [2026-11-21] kabul | KR-001@1 Kurallar ve kararlar bu depoda zincir olarak tutulur
## [2026-11-21] kabul | KR-002@1 Her iş kendi çalışma ağacında yapılır ve onu yapmayan bir oturumca incelenir
## [2026-11-21] kabul | KR-003@1 Kod yazan ajan yalnız isteneni, en sade hâliyle yapar
## [2026-11-21] kabul | KU-001@1 Kabulü yalnız kullanıcı verir
## [2026-11-21] kabul | KU-002@1 Kapılar atlanmaz
## [2026-11-21] kabul | KU-003@1 Her oturum ve her görev kendi çalışma ağacında çalışır
## [2026-11-21] kabul | KU-004@1 İş incelenmeden alınmaz; işaret ve ölçüm kaydı elle yazılmaz
## [2026-11-21] kabul | KU-005@1 Önce sadelik
## [2026-11-21] kabul | KU-006@1 Cerrahi değişiklik
## [2026-11-21] taslak | TS-001 Çok projeli base mimarisi: feature tabanlı monolith (backend, web, mobil)
## [2026-11-21] taslak | KR-004 Yığın: üç yüzeyde TypeScript, BADI ile aynı çatılar
## [2026-11-21] taslak | KU-007 Feature'lar birbirini doğrudan içe aktarmaz
## [2026-11-21] taslak | KR-005 Backend modular monolith ve dikey dilim mimarisidir; bounded context = feature
## [2026-11-21] taslak | KU-008 Katman bağımlılık yönü presentation, application, domain sırasındadır
## [2026-11-21] taslak | KU-009 Çapraz kesen yetenekler yalnız shared altında yaşar
## [2026-11-21] taslak | KR-006 Depo düzeni: backend ve frontend tek pnpm workspace, mobil ayrı kök
## [2026-11-21] taslak | KR-007 Yetkilendirme ABAC'tır ve repository'de çözülür
## [2026-11-21] taslak | KU-010 Guard zincirinin sırası sabittir
## [2026-11-21] taslak | KU-011 Her endpoint tam bir yetki dekoratörü taşır
## [2026-11-21] taslak | KU-012 Yetki repository'de çözülür; handler yetki kodu yazmaz
## [2026-11-21] taslak | KU-013 requesterId istek gövdesinden okunmaz
## [2026-11-21] taslak | KU-014 Rol kalıtımı yoktur; her rol iznini açıkça taşır
## [2026-11-21] taslak | KU-015 İzin değişikliği sürümlü göçle yapılır
## [2026-11-22] taslak | KR-008 Yetki sınırı grup, rol ve izni birleştiren yetenek satırında durur
## [2026-11-23] taslak | KR-009 Oturum beyaz listeyle doğrulanır; belirteç yalnız kimliği taşır
## [2026-11-23] taslak | KR-010 Şartı yalnız veritabanı değerlendirir; derlenmiş yetki sürüm damgasıyla saklanır
## [2026-11-23] taslak | KR-011 Veri erişimi Unit of Work'ün iki kapısından geçer; her çağrı kendi örneğini alır
## [2026-11-24] taslak | KR-012 Olay outbox'tan geçer, her tüketicinin kendi kuyruğu vardır ve tüketici sistem aktörüyle çalışır
## [2026-11-24] taslak | KR-013 İz kayıtları outbox'tan geçer ve ayrı veritabanında durur; günlük kişisel veri taşımaz
## [2026-11-24] taslak | KR-014 Frontend kanondaki kurallarla kurulur; doğrulama iki tarafta da Zod'dur ve form taslağı saklanmaz
## [2026-11-24] taslak | TS-002 Kimlik feature'ı: tablolar, alt özellikler ve ortak kodla arayüzler
## [2026-11-24] taslak | TS-003 Outbox, iz aktarımı ve olay yolu: tablolar, aktarıcı sözleşmesi ve kuyruğun yeri
## [2026-11-24] taslak | TS-004 Web arayüzü: aracı katman, oturum çerezleri, ilk ekranlar ve dosya düzeni
## [2026-11-25] taslak | TS-005 Kimlik alt özelliklerinin kanondaki katman düzenine çekilmesi: komut ve sorgu klasörleri, domain kuralları, repository arayüzleri
## [2026-11-25] taslak | KR-015 Alınan her iş raporla kapanır; raporu olmayan iş gönderilemez
## [2026-11-25] taslak | KU-016 Alınan her görev gönderilmeden önce bir raporda yer alır; görev tablosunu araç üretir
## [2026-11-25] taslak | DN-001 Raporsuz görev denetimi: dalda alınan her görev bir raporda geçer
## [2026-11-25] taslak | TS-006 Aracın boşluklarının kapatılması: uyarılar, denetimler, görev yaşam döngüsü ve rapor
## [2026-11-25] taslak | DN-002 Yapı denetimi: alt özellikler ve ortak kod kanondaki katman düzenindedir
## [2026-11-25] taslak | TS-007 Yetkinin kayıt katmanı repository'de uygulanır: sorgu repository'de, süzgeç yetki yüzünden
## [2026-11-25] taslak | TS-008 Yetenekte öncelik: aynı kaydı tutan yeteneklerden önceliği yüksek olan tek başına geçerlidir
## [2026-11-25] kabul | KR-015@1 Alınan her iş raporla kapanır; raporu olmayan iş gönderilemez
## [2026-11-25] kabul | DN-001@1 Raporsuz görev denetimi: dalda alınan her görev bir raporda geçer
## [2026-11-25] kabul | KU-016@1 Alınan her görev gönderilmeden önce bir raporda yer alır; görev tablosunu araç üretir
## [2026-11-25] kabul | TS-006@1 Aracın boşluklarının kapatılması: uyarılar, denetimler, görev yaşam döngüsü ve rapor
## [2026-11-25] kabul | TS-007@1 Yetkinin kayıt katmanı repository'de uygulanır: sorgu repository'de, süzgeç yetki yüzünden
## [2026-11-25] kabul | KR-005@1 Backend modular monolith ve dikey dilim mimarisidir; bounded context = feature
## [2026-11-25] kabul | KR-007@1 Yetkilendirme ABAC'tır ve repository'de çözülür
## [2026-11-25] kabul | DN-002@1 Yapı denetimi: alt özellikler ve ortak kod kanondaki katman düzenindedir
## [2026-11-25] kabul | KU-007@1 Feature'lar birbirini doğrudan içe aktarmaz
## [2026-11-25] kabul | KU-008@1 Her feature kendi içinde Clean Architecture'dır; bağımlılık içe doğru akar
## [2026-11-25] kabul | KU-009@1 Çapraz kesen yetenekler yalnız shared altında yaşar
## [2026-11-25] kabul | KU-010@1 Guard zincirinin sırası sabittir
## [2026-11-25] kabul | KU-011@1 Her endpoint tam bir yetki dekoratörü taşır
## [2026-11-25] kabul | KU-012@1 Yetki repository'de çözülür; handler yetki kodu yazmaz
## [2026-11-25] kabul | KU-013@1 requesterId istek gövdesinden okunmaz
## [2026-11-25] taslak | KR-016 Yetenekte etki ve öncelik: yasak kuralı izinleri önceliğe göre kapatır
## [2026-11-25] taslak | KU-017 Uygulanamayan yasak sessizce düşmez; o izni kapatır
## [2026-11-25] taslak | KU-018 Kök yöneticinin sistem izinleri yasakla kapatılmaz
## [2026-11-25] taslak | KU-019 Uç guard'ı yalnız izin kurallarını sayar
## [2026-11-25] taslak | KU-020 Yeteneğin etkisi değişmez ve yasak yalnız iki biçimde yazılır
## [2026-11-26] kabul | KR-016@1 Yetenekte etki ve öncelik: yasak kuralı izinleri önceliğe göre kapatır
## [2026-11-26] kabul | KU-017@1 Uygulanamayan yasak sessizce düşmez; o izni kapatır
## [2026-11-26] kabul | KU-018@1 Kök yöneticinin sistem izinleri yasakla kapatılmaz
## [2026-11-26] kabul | KU-019@1 Uç guard'ı yalnız izin kurallarını sayar
## [2026-11-26] kabul | KU-020@1 Yeteneğin etkisi değişmez ve yasak yalnız iki biçimde yazılır
## [2026-11-26] kabul | TS-008@1 Yetenekte etki ve öncelik: giremez kuralı izinleri önceliğe göre kapatır
## [2026-11-26] taslak | TS-009 Aracın sertleştirilmesi ve işçiye yazılım yetenekleri: kapılar, skill'ler ve süreklilik
## [2026-11-26] kabul | TS-009@1 Aracın sertleştirilmesi ve işçiye yazılım yetenekleri: kapılar, skill'ler ve süreklilik
## [2026-11-26] taslak | DN-003 Lint denetimi: arka yüz ve ön yüz lint'i uyarısız geçer
## [2026-11-26] taslak | DN-004 Tip denetimi: arka yüz ve ön yüz derleyiciden hatasız geçer
## [2026-11-26] taslak | KU-021 Lint uyarısı ya da derleyici hatası bırakan dal gönderilmez
## [2026-11-26] taslak | KV-001 Yetenek
## [2026-11-26] taslak | KV-002 İzin
## [2026-11-26] taslak | KV-003 Kaynak
## [2026-11-26] taslak | KV-004 Rol
## [2026-11-26] taslak | KV-005 Grup
## [2026-11-26] taslak | KV-006 Üyelik
## [2026-11-26] taslak | KV-007 Yasak
## [2026-11-26] taslak | KV-008 Öncelik
## [2026-11-26] kabul | DN-003@1 Lint denetimi: arka yüz ve ön yüz lint'i uyarısız geçer
## [2026-11-26] kabul | DN-004@1 Tip denetimi: arka yüz ve ön yüz derleyiciden hatasız geçer
## [2026-11-26] kabul | KU-021@1 Lint uyarısı ya da derleyici hatası bırakan dal gönderilmez
## [2026-11-26] kabul | KV-001@1 Yetenek
## [2026-11-26] kabul | KV-002@1 İzin
## [2026-11-26] kabul | KV-003@1 Kaynak
## [2026-11-26] kabul | KV-004@1 Rol
## [2026-11-26] kabul | KV-005@1 Grup
## [2026-11-26] kabul | KV-006@1 Üyelik
## [2026-11-26] kabul | KV-007@1 Yasak
## [2026-11-26] kabul | KV-008@1 Öncelik
## [2026-11-27] taslak | KR-017 Kapılar sunucuda da koşar: denetimler ve testler ajanın makinesinin dışında yinelenir
## [2026-11-27] taslak | KU-022 Ana dala sunucu tarafı kapı geçmeden birleştirilmez
## [2026-11-28] kabul | KR-017@1 Kapılar sunucuda da koşar: denetimler ve testler ajanın makinesinin dışında yinelenir
## [2026-11-28] kabul | KU-022@1 Ana dala sunucu tarafı kapı geçmeden birleştirilmez
## [2026-11-28] kabul | KU-007@2 Feature'lar birbirini doğrudan içe aktarmaz
## [2026-11-28] kabul | KU-010@2 Guard zincirinin sırası sabittir
## [2026-11-28] kabul | KU-011@2 Her endpoint tam bir yetki dekoratörü taşır
## [2026-11-28] kabul | KU-013@2 requesterId istek gövdesinden okunmaz
## [2026-11-26] taslak | TS-010 Deneme sınırı: sır sınayan uçların kaba kuvvete karşı korunması
## [2026-11-29] taslak | TS-011 Canlı öncesi arka yüz: gözlem, bakım, adres güveni ve kimliğin eksik uçları
## [2026-11-29] taslak | TS-012 Olay yolunun tabanı: aktör bağlamı, kuyruk göçü, yeniden sürme ve işlenen olay temizliği
## [2026-11-29] taslak | KU-023 Ön yüzde değiştiren iş Server Action'dır; değiştiren rota işleyicisi yazılmaz
## [2026-11-29] taslak | KU-024 Ön yüzde hata ve sonuç ortak hata bileşenleriyle gösterilir
## [2026-11-29] taslak | KU-025 Ön yüzde bir feature'ın kökünde dosya durmaz; her konu kendi alt klasöründedir
## [2026-11-29] taslak | KU-026 Ön yüzde tarih ve para yalnız ortak biçim yardımcısıyla gösterilir
## [2026-11-29] taslak | KU-027 Uçtaki her gövde, sorgu ve yol parametresi şema taşır
## [2026-11-29] taslak | KU-028 Ön yüzde form verisi tarayıcının kalıcı deposuna yazılmaz
## [2026-11-29] taslak | KU-029 Ön yüze kitaplık kullanıcıya sorulmadan kurulmaz
## [2026-11-29] taslak | KU-030 Doğrulama iki tarafta Zod ile ayrı dosyalarda yazılır; ortak çalışan paket yoktur
## [2026-11-29] taslak | TS-013 Yetki önbelleğinin Redis katmanı: süreç belleği, Redis ve veritabanı sırası
## [2026-12-01] taslak | KR-018 Hesap sayacı bilinen cihazı saymaz: kullanıcı adını bilen biri hesabı kilitleyemez
## [2026-12-01] taslak | KR-019 İlk yöneticinin kullanıcı adı kurulumda verilir; kurulum komutu kişiyi addan değil üyelikten bulur
## [2026-12-01] taslak | KR-020 Yönetim yeteneği taşıyan kişinin hesabına yönetim işini yalnız SuperAdmin yapar
## [2026-12-01] taslak | KR-021 Oturum bitti yolu başka siteden gelen istekte çıkış yaptırmaz; çıkış sunucuda kapanamazsa kişiye söylenir
## [2026-12-01] taslak | KU-023 Hesap geneli deneme sayacı bilinen cihaz kanıtı taşıyan denemeyi saymaz
## [2026-12-01] taslak | KU-024 Kimlik kodu kişiyi koddaki sabit bir kullanıcı adıyla aramaz
## [2026-12-01] taslak | KU-025 Korunan hesaba yönetim işini yalnız SuperAdmin yapar
## [2026-12-01] taslak | KU-026 Oturum çerezini silen yol başka siteden gelen isteği geri çevirir ve sunucu hatasını gizlemez
## [2026-12-01] kabul | KR-018@1 Hesap sayacı bilinen cihazı saymaz: kullanıcı adını bilen biri hesabı kilitleyemez
## [2026-12-01] kabul | KR-019@1 İlk yöneticinin kullanıcı adı kurulumda verilir; kurulum komutu kişiyi addan değil üyelikten bulur
## [2026-12-01] kabul | KR-020@1 Yönetim yeteneği taşıyan kişinin hesabına yönetim işini yalnız SuperAdmin yapar
## [2026-12-01] kabul | KR-021@1 Oturum bitti yolu başka siteden gelen istekte çıkış yaptırmaz; çıkış sunucuda kapanamazsa kişiye söylenir
## [2026-12-01] kabul | KU-023@1 Hesap geneli deneme sayacı bilinen cihaz kanıtı taşıyan denemeyi saymaz
## [2026-12-01] kabul | KU-024@1 Kimlik kodu kişiyi koddaki sabit bir kullanıcı adıyla aramaz
## [2026-12-01] kabul | KU-025@1 Korunan hesaba yönetim işini yalnız SuperAdmin yapar
## [2026-12-01] kabul | KU-026@1 Oturum çerezini silen yol başka siteden gelen isteği geri çevirir ve sunucu hatasını gizlemez
## [2026-12-02] taslak | KR-022 Oturum bitti yolu başka siteden gelen istekte önce oturumun sunucuda açık olup olmadığına bakar
## [2026-12-02] taslak | KU-027 Oturum çerezini silen yol açık oturumu başka siteye kapattırmaz ve sunucu hatasını gizlemez
## [2026-12-02] kabul | KR-022@1 Oturum bitti yolu başka siteden gelen istekte önce oturumun sunucuda açık olup olmadığına bakar
## [2026-12-02] kabul | KU-027@1 Oturum çerezini silen yol açık oturumu başka siteye kapattırmaz ve sunucu hatasını gizlemez
