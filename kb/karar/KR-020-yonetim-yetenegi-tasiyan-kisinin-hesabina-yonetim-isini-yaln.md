---
kimlik: KR-020
tur: karar
durum: kabul
surum: 1
baslik: Yönetim yeteneği taşıyan kişinin hesabına yönetim işini yalnız SuperAdmin yapar
agirlik: cift-yonlu
tip: mimari
tarih: 2026-12-01
baglam: TS-002
---
KR-008 Seçim 47'deki SuperAdmin koruması, hesap yönetimi izinlerinden birini taşıyan her kişiye genişletilir: böyle bir kişinin hesabına parola bağlantısı üretmeyi, giriş bilgisini değiştirmeyi, pasife almayı ve unutmayı yalnız SuperAdmin yapar; kazanılan, parola bağlantısı izni verilen bir operatörün başka bir yöneticinin hesabını ele geçirip yetkisini büyütememesidir, bedeli yönetici hesaplarının bütün sıfırlama işinin SuperAdmin'e gitmesi ve sıradan hesapları ele geçirme yolunun izin gereği açık kalmasıdır.

## Bağlam
- Kaynak: 2026-12-01 güvenlik denetimi, Bulgu 9 (tasarım notu; OWASP A01, kurbana bildirim olmadığı için A09). Kullanıcı (2026-12-01): "karar taslaklarını yaz".
- Bugünkü kural KR-008 Seçim 47'dir (taslak; kullanıcı, 2026-11-24 ve 2026-11-28): yalnız (Kök, SuperAdmin) üyesi korunur. Kullanıcı 2026-11-28'de genel üst sınır kuralını ("kimse kendisinde olmayan yeteneği taşıyanın hesabına bu işi yapamaz") şimdi yazmayı reddetti ve "tetik teli testi"ni seçti: tohumda izin yalnız (Kök, SuperAdmin) kümesindeyken test geçer, başka kümeye verilirse kırılır ve kural o gün karara bağlanır.
- Yeni bilgi (denetim, 2026-12-01, lab): SuperAdmin bir "Operatör" rolüne çalışan sistemde tek bir yetenek satırıyla `Kullanici:parola_baglantisi_uret` (bütün kayıtlar) verdi; `operator1` başka bir kişi için bağlantı üretti, kendi parolasını koydu ve o hesaba girdi (201 → 204 → 200; kurbanın eski parolası 401). Bu yol tetik telinin göremediği yoldur: KR-008 Seçim 47 eki "test yalnız tohumu görür; SuperAdmin'in çalışan sistemde yetenek satırıyla verdiği izni görmez" diyor.
- Aynı lab turunda 30'dan fazla yetki yükseltme denemesinin geri kalanı engellendi (kendine üyelik ya da yetenek yazma 403, SuperAdmin'e bağlantı 403, başkasının kaydını değiştirme 404).
- Koruma bugün kodda tek bir yerdedir (ölçüldü, 2026-12-01): `superAdminKorumasinaTakilirMi` (`backend/src/features/kimlik/kullanici/domain/entities/kullanici.entity.ts:30`) pasife alma, giriş bilgisi değiştirme, unutma ve parola bağlantısı kararlarında çağrılır (satır 76, 143, 176, 234). Güncelleme (yalnız görünen ad) ve yeniden açma kararları onu çağırmaz.

## Ölçütler
1. Hesap yönetimi izni taşıyan bir operatörün, yine böyle bir izin taşıyan başka bir kişinin hesabına girebilmesi. Hedef: hiçbir yoldan. Ölçüm: lab senaryosunun uçtan uca testi.
2. Korumanın, izni tohumla değil çalışan sistemde verilen yetenek satırıyla taşıyan kişiyi de görmesi. Hedef: görür. Ölçüm: aynı test, yetenek satırı uçtan yazılarak.
3. Kural için yeni sorgu ve kod miktarı. Hedef: işlem başına hedef kişi için tek bir varlık sorgusu; iki kişinin yetkilerini karşılaştıran derleme yok.
4. SuperAdmin'in bugünkü davranışında değişen beklenti. Hedef: 0.

## Seçenekler
### A — Bugünkü gibi: yalnız SuperAdmin korunur, tetik teli testi (KR-008 Seçim 47)
Kazanç: değişiklik yok. Bedel: lab'daki yol açık kalır; ölçüt 1 ve 2'yi karşılamaz. Tetik teli yalnız tohumu görür.
### B — Genel üst sınır: hedefin derlenmiş yetkileri isteyeninkinin alt kümesi olmalı (denetimin önerisi)
Teknik: göreli yetki denetimi. Kazanç: yalnız yönetici hesaplarını değil, isteyenden geniş veri yetkisi olan her hesabı korur. Bedel: iki kişinin derlenmiş yetkilerini şart, kolon, yasak ve öncelik dahil karşılaştırmak gerekir; şartların alt küme ilişkisi genel olarak sözdiziminden çıkarılamaz, güvenli yaklaşım "her farkta reddet" olur ve sıradan sıfırlamaların çoğunu da SuperAdmin'e iter. Kullanıcı bu kuralı 2026-11-28'de "ilk sürüm için fazla" diye reddetmişti. Ölçüt 3'ü karşılamaz.
### C — Korumayı hesap yönetimi izni taşıyan herkese genişletmek
Hedef kişi, canlı bir üyelik üzerinden hesap yönetimi izinlerinden birini taşıyan bir yeteneğe bağlıysa, korunan işleri yalnız SuperAdmin yapar. Kazanç: dört ölçütü karşılar; var olan koruma işlevinin olgusu genişler, yeni düzenek yazılmaz. Bedel: yönetici hesaplarının sıfırlaması SuperAdmin'e gider; geniş veri yetkisi olan ama hesap yönetimi izni olmayan bir kişi korunmaz (onu KR-008 Seçim 47'nin "kabul edilen sınırı" gibi şartla daraltma korur).
### D — Parola bağlantısı iznini yalnız (Kök, SuperAdmin) kümesine bağlanabilir yapmak
Kazanç: en kapalısı. Bedel: her parola sıfırlaması SuperAdmin'e gider; KR-008 Seçim 47'de reddedilmişti.
### E — Önlemek yerine fark ettirmek: hedefe bildirim ve iz
Kazanç: işi engellemez. Bedel: bugün kişiye ileti gönderen bir kanal yoktur; kurban zaten giremeyince fark eder. Tek başına ölçüt 1'i karşılamaz; C'nin yanına ileride eklenebilir.

## Seçim
C. A lab'da sömürülen yolu açık bırakır. B kullanıcının "ilk sürüm için fazla" gerekçesiyle reddettiği kuraldır ve maliyeti ölçüt 3'ü aşar. D sıfırlamayı tümüyle merkezîleştirir. C, kullanıcının 2026-11-28'deki ret gerekçesine dokunmadan yalnız yetki yükseltme yolunu kapatır. Vazgeçilen: sıradan hesapların korunması (izin bunu yapmak için vardır; kapsamı şartla daraltılır) ve tetik teli testinin "kural o gün yazılır" sözü (kural şimdi, dar biçimiyle yazılır).

## Sonuçlar
- Olumlu: parola bağlantısı ya da giriş bilgisi izni bir operatör rolüne verildiği gün, operatörler birbirinin ve öbür yöneticilerin hesabını ele geçiremez.
- Olumsuz: yönetici hesaplarının sıfırlaması SuperAdmin'e gider; sıradan hesapların sıfırlanması izin gereği açık kalır ve kurban bildirim almaz.
- Yükümlülük: bir kişinin hesabına yönetim işi yapan her komut, hedef kişi SuperAdmin ya da hesap yönetimi izni taşıyan bir yeteneğe bağlıysa işi yalnız (Kök, SuperAdmin) üyesine yaptırır (KU-025).
- Ortak parça: var olan `superAdminKorumasinaTakilirMi` olgusu "hedef korunan hesap mı" olgusuna genişler; hedefin korunup korunmadığını tek bir depo okuması verir.

## Doğrulama
Lab senaryosu uçtan uca testle tekrarlanır: hesap yönetimi izni taşıyan ikinci bir operatöre bağlantı üretme 403, sıradan kişiye 201, SuperAdmin'in her ikisine 201. Ölçüm henüz yapılmadı.

## Varsayımlar
- Ölçüldü (2026-12-01, lab): parola bağlantısı izni olan operatör, korunmayan bir hesabı ele geçirebildi.
- Ölçüldü (2026-12-01): koruma işlevi dört komutta çağrılıyor; güncelleme ve yeniden açmada yok.
- Varsayım (2026-12-01, ölçülmedi): hedefin hesap yönetimi izni taşıyıp taşımadığı, üyelik, yetenek ve izin tablolarında tek bir varlık sorgusuyla bulunur.

## Geri dönüş
Olgunun genişlemesi geri alınır, koruma yalnız SuperAdmin'e döner; taşınacak veri yoktur. Yeniden bakma tetiği: hesap yönetimi izinlerinin birim yöneticisi gibi çok sayıda role verilmesi (sıfırlama yükü SuperAdmin'de birikirse) ya da veri yetkisi geniş hesapların ele geçirilmesinin bir risk olarak ölçülmesi (o zaman Seçenek B yeniden açılır).

## İstisna yolu
SuperAdmin ulaşılamaz durumdaysa ve bir yönetici hesabının sıfırlanması gerekiyorsa yol KR-008'in kilitlenme yoludur (kurulum komutu); bu karar o yolu değiştirmez. Bir proje hesap yönetimini başka bir role devretmek isterse bunu bu kararı ezen kendi kararıyla yapar.

### Ajan kararları
- AK-1 Ağırlık çift yönlüdür: kural tek bir olgunun genişlemesidir, geri alınınca eski davranış döner; dışarıya verilmiş söz yoktur.
- AK-2 Seçim C olarak önerildi. Kullanıcının 2026-11-28'deki seçimi (tetik teli, kural ileride) kabul edilmezse geçerli kalır; C, o gün reddedilen genel kural (B) değildir.
- AK-3 "Hesap yönetimi izni" kümesi: `Kullanici:` `giris_bilgisini_degistir`, `pasife_al`, `yeniden_ac`, `parola_baglantisi_uret`, `unut`; ayrıca Grup, Rol, Uyelik ve Yetenek'e yazma izinleri (bunlar zaten yalnız SuperAdmin kümesine bağlanabilir). `Kullanici:oku`, `Kullanici:olustur`, `Kullanici:guncelle` (yalnız görünen adı değiştirir) ve `Oturum:kapat` kümede değildir. Korunan işler bugün koruma işlevini çağıran dört komuttur; güncelleme ve yeniden açma korunan işlere eklenmez.
- AK-4 Küme kodda bir sabit listesi olarak değil izin satırında bir işaret (kolon) olarak tutulur: kullanıcının veri modelleme kuralı eşleşmenin ilişkisel tutulmasını ister ve izin kataloğu zaten tablodadır.
- AK-5 Yasak ve öncelik hesaba katılmaz: hedef, yasakla kapatılmış olsa bile izin etkili bir hesap yönetimi yeteneğine bağlıysa korunur. Güvenli yöne düşer; bedeli birkaç işin gereksiz yere SuperAdmin'e gitmesidir.
- AK-6 Kurbana bildirim (Seçenek E) bu karara girmez: ileti kanalı yoktur.
