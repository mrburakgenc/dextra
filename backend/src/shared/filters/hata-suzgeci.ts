import type { ServerResponse } from 'node:http';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Prisma } from '../database/generated/client.js';
import { yeniKimlik } from '../database/domain/kimlik.js';
import { hataOzeti } from '../observability/gunluk/hata-ozeti.js';
import { ISTEK_KIMLIGI_BASLIGI } from '../observability/istek-baglami/istek-baglami.js';
import {
  HATA_DURUMLARI,
  type HataKodu,
  KodluHata,
  SinirHatasi,
} from '../http/domain/kodlu-hata.js';

export interface HataCevabi {
  readonly kod: HataKodu;
  readonly ileti: string;
  readonly ayrinti: unknown;
}

// Veritabanı hatalarının dışarıya dönüşü (KR-011 "Hataların dışarıya dönüşü"): P2002 tekil kısıt;
// P2034 kilitlenme döngüsü ya da yazma çakışması; P2028 işlem yöneticisi hatası (süre aşımıyla
// kapanmış işlemde sorgu ya da onay bunu verir).
const PRISMA_KODLARI: Readonly<Record<string, 'cakisma' | 'yeniden_dene'>> = {
  P2002: 'cakisma',
  P2034: 'yeniden_dene',
  P2028: 'yeniden_dene',
};

const SABIT_ILETILER = {
  dogrulama_hatasi: 'İstek doğrulanamadı',
  cakisma: 'Kayıt başka bir kayıtla çakışıyor',
  yeniden_dene: 'İşlem tamamlanamadı; yeniden deneyin',
  beklenmeyen_hata: 'Beklenmeyen bir hata oluştu',
} as const satisfies Partial<Record<HataKodu, string>>;

// Durumu AK-11 tablosunda olan çatı hatası (ör. eşleşmeyen yol 404) o koda çevrilir.
const DURUM_KODLARI = new Map<number, HataKodu>(
  Object.entries(HATA_DURUMLARI).map(([kod, durum]) => [
    durum,
    kod as HataKodu,
  ]),
);

// Bütün uçların tek hata süzgeci (TS-002 AK-11, AK-26). Kodlu olmayan hata beklenmeyen_hata olur;
// cevap iç ayrıntı taşımaz. 5xx üreten her hata istek kimliğiyle günlüğe yazılır; 4xx yazılmaz,
// yalnız "kayıt yok" (P2025) uyarı düzeyinde yazılır (AK-48 eki).
@Catch()
export class HataSuzgeci implements ExceptionFilter {
  private readonly gunluk = new Logger(HataSuzgeci.name);

  constructor(private readonly adaptor: HttpAdapterHost) {}

  catch(hata: unknown, host: ArgumentsHost): void {
    const cevap = this.cevir(hata);
    const yanit = host.switchToHttp().getResponse<ServerResponse>();
    // Gövde ayrıştırıcısı istek bağlamı ara katmanından önce koşar; bozuk gövdede kimlik henüz
    // verilmemiştir ve burada verilir.
    if (!yanit.hasHeader(ISTEK_KIMLIGI_BASLIGI)) {
      yanit.setHeader(ISTEK_KIMLIGI_BASLIGI, yeniKimlik());
    }
    if (hata instanceof SinirHatasi) {
      yanit.setHeader('Retry-After', String(hata.yenidenDenemeSn));
    }
    const durum = HATA_DURUMLARI[cevap.kod];
    const istekKimligi = String(yanit.getHeader(ISTEK_KIMLIGI_BASLIGI));
    if (durum >= 500) {
      this.gunluk.error(`istek ${istekKimligi}: ${hataOzeti(hata)}`);
    } else if (
      hata instanceof Prisma.PrismaClientKnownRequestError &&
      hata.code === 'P2025'
    ) {
      // 404'e çevrilen "kayıt yok" sunucu içi bir aramanın boş dönmesinden de gelebilir; sessiz
      // kalmaz (TS-002 AK-48 eki). Satır yalnız hatanın türünü ve modelin adını taşır, değer taşımaz.
      this.gunluk.warn(
        `istek ${istekKimligi}: kayıt yok (P2025), model ${String(hata.meta?.['modelName'])}`,
      );
    }
    this.adaptor.httpAdapter.reply(yanit, cevap, durum);
  }

  private cevir(hata: unknown): HataCevabi {
    if (hata instanceof KodluHata) {
      return {
        kod: hata.kod,
        ileti: hata.message,
        ayrinti: hata.ayrinti ?? null,
      };
    }
    if (hata instanceof Prisma.PrismaClientKnownRequestError) {
      // P2003 yabancı anahtar kısıtı (TS-002 AK-45): ileti hangi kaydın ya da kısıtın söz konusu
      // olduğunu söylemez.
      if (hata.code === 'P2003') {
        return {
          kod: 'cakisma',
          ileti: 'İlişkili kayıt nedeniyle işlem yapılamadı',
          ayrinti: null,
        };
      }
      // P2025 güncellenecek ya da silinecek kayıt yok (TS-002 AK-48): ileti hangi kaydın ya da
      // modelin söz konusu olduğunu söylemez.
      if (hata.code === 'P2025') {
        return { kod: 'bulunamadi', ileti: 'Kayıt bulunamadı', ayrinti: null };
      }
      const kod = PRISMA_KODLARI[hata.code];
      if (kod !== undefined) {
        return { kod, ileti: SABIT_ILETILER[kod], ayrinti: null };
      }
    }
    if (hata instanceof HttpException) {
      const durum = hata.getStatus();
      const kod = DURUM_KODLARI.get(durum);
      if (kod !== undefined && kod !== 'beklenmeyen_hata') {
        return { kod, ileti: hata.message, ayrinti: null };
      }
      // Tabloda karşılığı olmayan istemci hatası (ör. gövde çok büyük, 413) 500 dönmez (AK-26).
      if (durum >= 400 && durum < 500) {
        return {
          kod: 'dogrulama_hatasi',
          ileti: SABIT_ILETILER.dogrulama_hatasi,
          ayrinti: null,
        };
      }
    }
    return {
      kod: 'beklenmeyen_hata',
      ileti: SABIT_ILETILER.beklenmeyen_hata,
      ayrinti: null,
    };
  }
}
