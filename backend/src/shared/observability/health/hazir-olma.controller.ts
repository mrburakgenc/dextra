import { Controller, Get, Inject } from '@nestjs/common';
import {
  IZ_PRISMA_CLIENT,
  PRISMA_CLIENT,
} from '../../database/domain/istemci-belirtecleri.js';
import type { PrismaClient } from '../../database/generated/client.js';
import type { PrismaClient as IzPrismaClient } from '../../database/iz/generated/client.js';
import { HerkeseAcik } from '../../guvenlik/application/isaretler.js';
import { KodluHata } from '../../http/domain/kodlu-hata.js';
import type { HealthStatus } from './health.controller.js';

// Hazır olma ucunun her veritabanı sorgusuna tanıdığı süre.
export const HAZIR_OLMA_SURE_SINIRI_MS = 1000;

// Sorgu süre sınırı içinde cevap verdiyse true; hata verdiyse ya da süre dolduysa false. Süresi dolan
// sorgu iptal edilmez, sonucu yok sayılır.
async function cevapVerir(sorgu: PromiseLike<unknown>): Promise<boolean> {
  let zamanlayici: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      Promise.resolve(sorgu).then(
        () => true,
        () => false,
      ),
      new Promise<boolean>((coz) => {
        zamanlayici = setTimeout(() => {
          coz(false);
        }, HAZIR_OLMA_SURE_SINIRI_MS);
      }),
    ]);
  } finally {
    clearTimeout(zamanlayici);
  }
}

// Hazır olma ucu (TS-011 "Yapı" A 1; AK-1). Canlılık GET /health'tir ve değişmez. Bu uç asıl ve iz
// veritabanına birer sorgu atar; ikisi de cevap verirse 200, değilse 503 (yeniden_dene) döner ve
// ayrıntıda hazır olmayan bağımlılıkların adını taşır. Bağlantı ayrıntısı ve hata metni dönmez.
@Controller('health')
export class HazirOlmaController {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly asil: PrismaClient,
    @Inject(IZ_PRISMA_CLIENT) private readonly iz: IzPrismaClient,
  ) {}

  @Get('ready')
  @HerkeseAcik()
  async hazir(): Promise<HealthStatus> {
    const [asil, iz] = await Promise.all([
      cevapVerir(this.asil.$queryRaw`select 1`),
      cevapVerir(this.iz.$queryRaw`select 1`),
    ]);
    const hazirOlmayanlar = [
      ...(asil ? [] : ['asil_veritabani']),
      ...(iz ? [] : ['iz_veritabani']),
    ];
    if (hazirOlmayanlar.length > 0) {
      throw new KodluHata('yeniden_dene', 'Uygulama hazır değil', {
        hazirOlmayanlar,
      });
    }
    return { status: 'ok' };
  }
}
