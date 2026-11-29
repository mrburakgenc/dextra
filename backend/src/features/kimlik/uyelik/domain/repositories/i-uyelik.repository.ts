// Üyelik alt özelliğinin repository arayüzleri ve belirteçleri: Uyelik kaynağına yalnız yetki
// kapısından erişilir; okuma okuma yüzünden, yazma yazma yüzünden geçer (TS-002 AK-19, AK-39).
// Gerçeklemeleri infrastructure/repositories altındadır.
import { RepoBelirteci } from '../../../../../shared/database/domain/repo-belirteci.js';
import type { Islem } from '../../../../../shared/database/domain/islem.js';
import type { Siralama } from '../../../../../shared/yetki/domain/okuma-tipleri.js';
import type { YeniUyelik } from '../entities/uyelik.entity.js';

// Okunan üyelik kaydı: kimlik her zaman vardır; isteyenin göremediği kolon kayıtta yoktur.
export interface UyelikGorunumu {
  readonly id: string;
  readonly kullaniciId?: string;
  readonly grupId?: string;
  readonly rolId?: string;
  readonly silinmeZamani?: Date | null;
  readonly olusturmaZamani?: Date;
}

export interface UyelikListeIstegi {
  // Verilen süzgeçler "ve" ile birleşir.
  readonly kullaniciId?: string;
  readonly grupId?: string;
  readonly rolId?: string;
  readonly siralama?: Siralama;
  readonly atla: number;
  readonly al: number;
}

// Kayıtlar yalnız isteyenin görebildiği kolonları ve her zaman kimliği taşır (AK-38).
export interface IUyelikOkumaRepo {
  // Yalnız silinmemiş üyelikler.
  liste(istek: UyelikListeIstegi): Promise<UyelikGorunumu[]>;
  // Görülemeyen ya da var olmayan kayıt için bulunamadi.
  tek(id: string): Promise<UyelikGorunumu>;
  // Kayıt isteyenin okuma süzgecinden geçiyor mu (silinmiş kayıt da sayılır); yoksa hayır.
  gorunurMu(id: string): Promise<boolean>;
  // Verilecek üyeliğin kişisi, grubu ve rolü isteyenin okuma süzgecinden geçiyor mu (silinmiş kayıt
  // da sayılır); var olmayan kayıt için hayır.
  hedeflerGorunurMu(
    uyelik: YeniUyelik,
  ): Promise<Record<keyof YeniUyelik, boolean>>;
}

export const UYELIK_OKUMA_REPO = new RepoBelirteci<
  IUyelikOkumaRepo,
  IUyelikOkumaRepo
>('IUyelikOkumaRepo');

// Uyelik kaynağına yalnız yetki kapısından, run'ın işlem nesnesiyle yazılır (TS-002 AK-19); isAdi
// kapının notunun işin adı alanıdır.
export interface IUyelikYazmaRepo {
  // Yeni kaydın kimliğini döner; yeni satırı gören oluşturma yeteneği yoksa yetki_yok.
  olustur(islem: Islem, isAdi: string, uyelik: YeniUyelik): Promise<string>;

  // Silinme zamanını yazar; satırı tutan silme yeteneği yoksa ya da satır zaten silinmişse bulunamadi.
  sil(islem: Islem, isAdi: string, id: string): Promise<void>;
}

// Nest sağlayıcı belirteci: modül gerçeklemeyi bununla sağlar, işleyici bununla enjekte eder.
export const UYELIK_YAZMA_REPO = Symbol('IUyelikYazmaRepo');
