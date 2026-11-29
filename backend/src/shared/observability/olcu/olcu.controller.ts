import { Controller, Get, Header, Inject } from '@nestjs/common';
import { HerkeseAcik } from '../../guvenlik/application/isaretler.js';
import { AboneDefteri } from '../../messaging/application/olay/abone-defteri.js';
import {
  IS_KUYRUGU,
  type IsKuyrugu,
} from '../../messaging/domain/kuyruk/is-kuyrugu.js';
import { OlayAktarici } from '../../messaging/infrastructure/olay/olay-aktarici.js';
import { IzAktarici } from '../iz/iz-aktarici.js';
import {
  type Olcu,
  type OlcuDegeri,
  PROMETHEUS_ICERIK_TURU,
  prometheusMetni,
} from './prometheus-metni.js';

type OlcuKaynagi = 'olay_aktarici' | 'iz_aktarici' | 'kuyruk';

// Ölçü ucunun her kaynak okumasına tanıdığı süre.
export const OLCU_OKUMA_SURE_SINIRI_MS = 1000;

function tekDeger(deger: number | undefined): OlcuDegeri[] {
  return deger === undefined ? [] : [{ deger }];
}

// Ölçü ucu (TS-011 "Yapı" A 2; AK-2): olay ve iz aktarıcısının ölçüleri, kayıtlı her kuyruğun başarısız
// iş sayısı ve sürecin çalışma süresi, Prometheus metni olarak. Bir kaynak okunamazsa onun değer
// satırları yazılmaz, uç yine 200 döner ve kaynağın okunamayan sayacı bir artar; hata metni yazılmaz.
// Sayaçlar süreç belleğindedir, süreç yeniden başlayınca sıfırdan sayar. Ölçüler kişisel veri taşımaz:
// kuyruk etiketi kodda tanımlı tüketici adıdır.
@Controller('metrics')
export class OlcuController {
  private readonly okunamayan: Record<OlcuKaynagi, number> = {
    olay_aktarici: 0,
    iz_aktarici: 0,
    kuyruk: 0,
  };

  constructor(
    private readonly olay: OlayAktarici,
    private readonly iz: IzAktarici,
    @Inject(IS_KUYRUGU) private readonly kuyruk: IsKuyrugu,
    private readonly defter: AboneDefteri,
  ) {}

  @Get()
  @HerkeseAcik()
  @Header('Content-Type', PROMETHEUS_ICERIK_TURU)
  async olculer(): Promise<string> {
    const [olay, iz, kuyruklar] = await Promise.all([
      this.oku('olay_aktarici', () => this.olay.olculer()),
      this.oku('iz_aktarici', () => this.iz.olculer()),
      Promise.all(
        this.defter.kuyruklar().map(async (ad) => ({
          ad,
          sayi: await this.oku('kuyruk', () =>
            this.kuyruk.basarisizSayisi(ad),
          ),
        })),
      ),
    ]);
    const olculer: Olcu[] = [
      {
        ad: 'dextra_outbox_olay_en_eski_denenmemis_yas_saniye',
        yardim:
          'Hiç denenmemiş, aktarılmamış en eski olay notunun yaşı (saniye); böyle not yoksa 0',
        tur: 'gauge',
        degerler: tekDeger(
          olay === undefined ? undefined : (olay.enEskiDenenmemisYasSn ?? 0),
        ),
      },
      {
        ad: 'dextra_outbox_olay_denenmis_bekleyen_not',
        yardim: 'Denenmiş ama aktarılamamış olay notu sayısı',
        tur: 'gauge',
        degerler: tekDeger(olay?.denenmisBekleyenSayisi),
      },
      {
        ad: 'dextra_outbox_iz_en_eski_denenmemis_yas_saniye',
        yardim:
          'Hiç denenmemiş, aktarılmamış en eski iz notunun yaşı (saniye); böyle not yoksa 0',
        tur: 'gauge',
        degerler: tekDeger(
          iz === undefined ? undefined : (iz.enEskiDenenmemisYasSn ?? 0),
        ),
      },
      {
        ad: 'dextra_outbox_iz_denenmis_bekleyen_not',
        yardim: 'Denenmiş ama aktarılamamış, karantinada olmayan iz notu sayısı',
        tur: 'gauge',
        degerler: tekDeger(iz?.denenmisBekleyenSayisi),
      },
      {
        ad: 'dextra_outbox_iz_karantinadaki_not',
        yardim: 'Karantinadaki (deneme sınırına ulaşmış), aktarılmamış iz notu sayısı',
        tur: 'gauge',
        degerler: tekDeger(iz?.karantinadakiSayisi),
      },
      {
        ad: 'dextra_kuyruk_basarisiz_is',
        yardim: 'Kayıtlı kuyruğun başarısız iş sayısı',
        tur: 'gauge',
        degerler: kuyruklar.flatMap(({ ad, sayi }) =>
          sayi === undefined ? [] : [{ etiketler: { kuyruk: ad }, deger: sayi }],
        ),
      },
      {
        ad: 'dextra_surec_calisma_suresi_saniye',
        yardim: 'Sürecin çalışma süresi (saniye)',
        tur: 'gauge',
        degerler: [{ deger: process.uptime() }],
      },
      {
        ad: 'dextra_olcu_okunamayan_toplam',
        yardim: 'Süreç açıldığından beri okunamayan ölçü kaynağı sayısı, kaynağa göre',
        tur: 'counter',
        degerler: Object.entries(this.okunamayan).map(([kaynak, deger]) => ({
          etiketler: { kaynak },
          deger,
        })),
      },
    ];
    return prometheusMetni(olculer);
  }

  // Okuma hata verirse ya da süre sınırı içinde bitmezse kaynağın sayacını artırır ve tanımsız döner.
  // Süresi dolan okuma iptal edilmez, sonucu yok sayılır.
  private async oku<T>(
    kaynak: OlcuKaynagi,
    okuma: () => Promise<T>,
  ): Promise<T | undefined> {
    let zamanlayici: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        okuma(),
        new Promise<never>((_coz, reddet) => {
          zamanlayici = setTimeout(() => {
            reddet(new Error('süre doldu'));
          }, OLCU_OKUMA_SURE_SINIRI_MS);
        }),
      ]);
    } catch {
      this.okunamayan[kaynak] += 1;
      return undefined;
    } finally {
      clearTimeout(zamanlayici);
    }
  }
}
