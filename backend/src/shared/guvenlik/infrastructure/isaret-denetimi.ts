import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { denemeSinirliMi, isaretleriOku } from '../application/isaretler.js';
import { IMZASIZ_LISTESI } from '../domain/imzasiz-uclar.js';
import { SIR_SINAYAN_LISTESI } from '../domain/sir-sinayan-uclar.js';
import { YALNIZ_KENDISI_LISTESI } from '../domain/yalniz-kendisi-listesi.js';

// Açılış denetimi (TS-002 AK-12; KU-011): uygulamanın her ucu üç işaretten tam birini taşır.
// İşaretsiz ya da birden çok işaretli uç bulunursa uygulama açılmaz; hata ucun sınıfını ve
// yöntemini söyler. Uç, HTTP yöntemi üst verisini taşıyan denetleyici yöntemidir (@Get, @Post …).
// Yalnız kendisi işaretli uç sayılı listede değilse de uygulama açılmaz (AK-33). Sır sınayan uçlar
// listesindeki bir uç uygulamada yoksa ya da DenemeSinirli işaretini taşımıyorsa da uygulama açılmaz
// (TS-010 "Yapı" A 7): adı değişen uç listeden sessizce düşmez. İmzasız çağrılabilen uçlar listesindeki
// bir uç uygulamada yoksa, herkese açık değilse ya da listedeki adı birden çok uç taşıyorsa da uygulama
// açılmaz (TS-010 "Yapı" C 13; AK-7): liste ada baktığı için aynı adlı ikinci uç imzasız geçerdi.
@Injectable()
export class IsaretDenetimi implements OnModuleInit {
  constructor(
    private readonly kesif: DiscoveryService,
    private readonly tarayici: MetadataScanner,
    @Inject(YALNIZ_KENDISI_LISTESI)
    private readonly yalnizKendisiListesi: readonly string[],
    @Inject(SIR_SINAYAN_LISTESI)
    private readonly sirSinayanListesi: readonly string[],
    @Inject(IMZASIZ_LISTESI)
    private readonly imzasizListesi: readonly string[],
  ) {}

  onModuleInit(): void {
    const sinirsizSirSinayanlar = new Set(this.sirSinayanListesi);
    const bulunmayanImzasizlar = new Set(this.imzasizListesi);
    const imzasizEslesmeleri = new Map<string, number>();
    for (const { metatype } of this.kesif.getControllers()) {
      if (metatype === null) {
        continue;
      }
      const prototip = metatype.prototype as object;
      for (const ad of this.tarayici.getAllMethodNames(prototip)) {
        const isleyici = Reflect.get(prototip, ad) as object;
        if (Reflect.getMetadata(METHOD_METADATA, isleyici) === undefined) {
          continue;
        }
        const isaretler = isaretleriOku(isleyici);
        const sayi = isaretler.length;
        if (sayi !== 1) {
          throw new Error(
            `${metatype.name}.${ad} ucu üç işaretten (HerkeseAcik, YalnizKendisi, Izin) tam birini taşımalı; ${String(sayi)} işaret var`,
          );
        }
        const uc = `${metatype.name}.${ad}`;
        if (
          isaretler[0]?.tur === 'yalniz_kendisi' &&
          !this.yalnizKendisiListesi.includes(uc)
        ) {
          throw new Error(
            `${uc} ucu YalnizKendisi işareti taşıyor ama yalnız kendisi listesinde yok`,
          );
        }
        if (denemeSinirliMi(isleyici)) {
          sinirsizSirSinayanlar.delete(uc);
        }
        if (isaretler[0]?.tur === 'herkese_acik') {
          bulunmayanImzasizlar.delete(uc);
        }
        if (this.imzasizListesi.includes(uc)) {
          imzasizEslesmeleri.set(uc, (imzasizEslesmeleri.get(uc) ?? 0) + 1);
        }
      }
    }
    for (const [ad, sayi] of imzasizEslesmeleri) {
      if (sayi > 1) {
        throw new Error(
          `${ad} adı imzasız çağrılabilen uçlar listesinde ve uygulamada bu adı taşıyan ${String(sayi)} uç var; listedeki her ad tam bir uçla eşleşmeli`,
        );
      }
    }
    const [imzasiz] = bulunmayanImzasizlar;
    if (imzasiz !== undefined) {
      throw new Error(
        `${imzasiz} ucu imzasız çağrılabilen uçlar listesinde ama HerkeseAcik işaretini taşıyan böyle bir uç yok`,
      );
    }
    const [uc] = sinirsizSirSinayanlar;
    if (uc !== undefined) {
      throw new Error(
        `${uc} ucu sır sınayan uçlar listesinde ama DenemeSinirli işaretini taşıyan böyle bir uç yok`,
      );
    }
  }
}
