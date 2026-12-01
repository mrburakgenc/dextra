// Çekirdek repository: ilk kurulum göçünün genel sayaç, grup, rol, izin ve yetenek satırlarını yetki
// kapısından geçmeden yazar (KR-010 Seçim 48'in adıyla istisnası; "tohum" çekirdek parçası).
// Kullanıcı ve üyelik yazmaz; onları tohum yardımcısı yazar. Yalnız kimlik tohum göçleri kullanır.
// Gerçeklemesi infrastructure/repositories altındadır.
import { RepoBelirteci } from '../../../../../shared/database/domain/repo-belirteci.js';
import type { SartOgesi } from '../../../../../shared/kimlik/domain/i-yetki-verisi.contract.js';

export interface YeniYetenek {
  id: string;
  grupId: string;
  rolId: string;
  izinId: string;
  // Boşsa kolon boş kalır (bütün kayıtlar işaretiyle birlikte yazılamaz).
  sart: readonly SartOgesi[] | null;
  butunKayitlar: boolean;
  butunBirimler: boolean;
  butunKolonlar: boolean;
  sistemSatiri: boolean;
  tohumAnahtari: string;
  koken: 'goc';
}

export interface KurulumRepo {
  // Genel sayaç satırını yazar (sayaç veritabanının varsayılanıyla 0); satır varsa birincil
  // anahtar reddeder.
  genelSayacEkle(): Promise<void>;
  grupEkle(grup: {
    id: string;
    ad: string;
  }): Promise<{ olusturmaZamani: Date }>;
  rolEkle(rol: { id: string; kod: string; ad: string }): Promise<void>;
  izinEkle(izin: { id: string; kaynak: string; eylem: string }): Promise<void>;
  // Kolon dizisi yazılmaz, boş kalır (bütün kolonlar işaretiyle birlikte yazılamaz).
  yetenekEkle(yetenek: YeniYetenek): Promise<{ olusturmaZamani: Date }>;
  // Kök grubun (üstü olmayan, silinmemiş tek grup) ve kök yönetici rolünün kimlikleri; biri yoksa
  // Prisma'nın "kayıt yok" hatası atılır.
  kokYoneticiKumesi(): Promise<{ grupId: string; rolId: string }>;
  kimlikSistemAktoru(): Promise<string>;
  // İzin kataloğunun bütün satırları, hesap yönetimi işaretiyle.
  izinler(): Promise<
    { id: string; kaynak: string; eylem: string; hesapYonetimi: boolean }[]
  >;
  // İzni hesap yönetimi izni diye işaretler (KR-020 AK-4).
  hesapYonetimiIsaretle(izinId: string): Promise<void>;
}

// Okuma görünümü boştur: kurulum göçü işlem dışında okumaz.
export const KURULUM_REPO = new RepoBelirteci<object, KurulumRepo>(
  'KurulumRepo',
);
