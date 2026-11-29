// Giriş bilgisini değiştir komutu: POST kimlik/kullanici/:id/giris-bilgisini-degistir yolundaki
// kimliğin ve gövdenin şemaları, ikisinden türeyen komut tipi (KR-014; TS-002 AK-39; TS-011 "Yapı" 9).
// Gövde yalnız kullanıcı adını taşır; null ad boşaltmadır ve kişiyi giriş bilgisiz bırakıp
// bırakmadığına varlık karar verir (değişmez 19). Kullanıcı adının kuralını değer nesnesi verir.
// Telefon kabul edilmez: yazım kanonu kararlaştırılana kadar komut telefon almaz (TS-002 "Kullanıcı
// aç"; KR-009 Seçim 10). Şemada olmayan her alan (telefon dahil) reddedilir.
import { z } from 'zod';
import { kullaniciAdiAlani } from '../../_shared/kullanici-adi-alani.js';

export const kullaniciGirisBilgisiniDegistirYoluSemasi = z.object({
  id: z.uuid(),
});

export const kullaniciGirisBilgisiniDegistirGovdesiSemasi = z.strictObject({
  kullaniciAdi: kullaniciAdiAlani.nullable(),
});

export type KullaniciGirisBilgisiniDegistirYolu = z.output<
  typeof kullaniciGirisBilgisiniDegistirYoluSemasi
>;

export type KullaniciGirisBilgisiniDegistirGovdesi = z.output<
  typeof kullaniciGirisBilgisiniDegistirGovdesiSemasi
>;

export type KullaniciGirisBilgisiniDegistirKomutu =
  KullaniciGirisBilgisiniDegistirYolu & KullaniciGirisBilgisiniDegistirGovdesi;
