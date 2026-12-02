// Kullanıcıyı unut işinin işleyicisi (TS-011 "Yapı" 10 ve AK-8; TS-002 "İşlem sınırları", "Unutma
// isteğinde kimlik'in temizledikleri", değişmez 4, 15, 16 ve 17; KR-008 Seçim 47; KR-012 Seçim 4,
// Kural 1 ve 2).
import { Inject, Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../../../../shared/database/infrastructure/unit-of-work.js';
import {
  istekBaglami,
  isteyenKimligi,
} from '../../../../../../shared/observability/istek-baglami/istek-baglami.js';
import {
  type HataKodu,
  KodluHata,
} from '../../../../../../shared/http/domain/kodlu-hata.js';
import {
  KULLANICI_UNUTULDU_V1,
  type KullaniciUnutulduV1,
} from '../../../../../../shared/kimlik/olaylar/kullanici-unutuldu.v1.js';
import { OutboxYazici } from '../../../../../../shared/messaging/infrastructure/outbox/outbox-yazici.js';
import { BilinenCihaz } from '../../../../_shared/application/bilinen-cihaz.js';
import { ButunlukSorusu } from '../../../../_shared/application/butunluk-sorusu.js';
import { GenelSayac } from '../../../../_shared/application/genel-sayac.js';
import type { IzBilgisi } from '../../../../_shared/application/iz.js';
import { KisiKilidi } from '../../../../_shared/application/kisi-kilidi.js';
import { KisininSayisi } from '../../../../_shared/application/kisinin-sayisi.js';
import { KokUyelik } from '../../../../_shared/application/kok-uyelik.js';
import { OturumKisiselVerisi } from '../../../../_shared/application/oturum-kisisel-verisi.js';
import { ParolaBaglantisi } from '../../../../_shared/application/parola-baglantisi.js';
import { ParolaSirri } from '../../../../_shared/application/parola-sirri.js';
import {
  type KullaniciUnutmaReddi,
  kullaniciUnutmaKarari,
  unutulmusHal,
} from '../../../domain/entities/kullanici.entity.js';
import {
  type IKullaniciYazmaRepo,
  KULLANICI_YAZMA_REPO,
} from '../../../domain/repositories/i-kullanici.repository.js';
import type { KullaniciUnutKomutu } from './kullanici-unut.command.js';

// İşin adı; kapının ve çekirdek parçaların notlarına yazılır.
const IS_ADI = 'kimlik:kullanici-unut';

// Varlığın reddi bugünkü HTTP cevabına çevrilir: SuperAdmin korumasına takılan istek yetki_yok
// (AK-39), öbürleri cakisma; sistem aktörü ve zaten unutulmuş kişi aynı cevabı alır.
const UNUTULMAZ = {
  kod: 'cakisma',
  ileti: 'Sistem aktörü ya da unutulmuş kişi unutulmaz',
} as const;
const RET_CEVABI: Record<
  KullaniciUnutmaReddi,
  { readonly kod: HataKodu; readonly ileti: string }
> = {
  superadmin_korumasi: { kod: 'yetki_yok', ileti: 'Bu işlem için yetki yok' },
  sistem_aktoru: UNUTULMAZ,
  unutulmus: UNUTULMAZ,
  son_girebilen_superadmin: {
    kod: 'cakisma',
    ileti: 'Girebilen son SuperAdmin unutulamaz',
  },
};

// Tek işlemde, pasife almanın üstüne kurulur: genel sayaç satırı kilitlenir ama artırılmaz; sonra
// kişinin satırı niyet eylemiyle yetki kapısından (Kullanici:unut yeteneğiyle) yazmadan kilitlenir:
// satırı tutan yetenek yoksa ya da kişi yoksa bulunamadi. Olgular bu kilit altında, yazmadan önce
// bütünlük sorusuyla sorulur; karar varlıktandır. Sonra kilit sırasıyla: kişinin bütün canlı
// üyelikleri kapanır, kullanılmamış parola bağlantısı ve parola sırrı silinir (kullanılmış bağlantı
// satırı kalır), kapatılmamış bütün oturumları unutma nedeniyle kapanır, bütün oturum satırlarında
// adres ve tarayıcı bilgisi sabit değer olur ve oturum sırları silinir (TS-011 AK-9); bilinen cihaz
// kanıtları silinir (KR-018); kişinin satırına unutulmuş hâl aynı niyetle kapıdan yazılır
// (kullanıcı adı ve telefon boşalır, görünen ad sabit değer olur, unutulma ve gerekiyorsa pasif zamanı
// dolar; not eski kişisel değerleri taşımaz); kişinin sayısı artar. Aynı işlemde kullanici.unutuldu
// olayı outbox'a yazılır: verisi yalnız kişinin kimliğidir, korelasyon kimliği isteğin kimliğidir,
// başlatan isteği yapan kişidir (KR-012 Kural 5). Ret hata olarak atılır ve run bütün işi (olay dahil)
// geri alır.
@Injectable()
export class KullaniciUnutHandler {
  constructor(
    private readonly uow: UnitOfWork,
    @Inject(KULLANICI_YAZMA_REPO) private readonly repo: IKullaniciYazmaRepo,
    private readonly genelSayac: GenelSayac,
    private readonly butunluk: ButunlukSorusu,
    private readonly kokUyelik: KokUyelik,
    private readonly baglanti: ParolaBaglantisi,
    private readonly parolaSirri: ParolaSirri,
    private readonly kisiKilidi: KisiKilidi,
    private readonly oturumVerisi: OturumKisiselVerisi,
    private readonly kisininSayisi: KisininSayisi,
    private readonly yazici: OutboxYazici,
    private readonly bilinenCihazlar: BilinenCihaz,
  ) {}

  calistir({ id }: KullaniciUnutKomutu): Promise<void> {
    const { istekKimligi } = istekBaglami();
    const isteyen = isteyenKimligi();
    const iz: IzBilgisi = { yazanId: isteyen, isAdi: IS_ADI };
    return this.uow.run(async (islem) => {
      await this.genelSayac.kilitle(islem, { artir: false });
      await this.repo.unutNiyeti(islem, IS_ADI, id);
      const karar = kullaniciUnutmaKarari({
        hedefKorunanHesapMi: await this.butunluk.korunanHesapMi(islem, id),
        isteyenKokSuperAdminMi: await this.butunluk.kokSuperAdminUyesiMi(
          islem,
          isteyen,
        ),
        sistemAktoruMu: await this.butunluk.kisiSistemAktoruMu(islem, id),
        unutulmusMu: await this.butunluk.kisiUnutulmusMu(islem, id),
        sonGirebilenKokSuperAdminMi:
          await this.butunluk.sonGirebilenKokSuperAdminMi(islem, id),
      });
      if (karar.tur === 'ret') {
        const { kod, ileti } = RET_CEVABI[karar.neden];
        throw new KodluHata(kod, ileti);
      }
      const pasifMi = await this.butunluk.kisiPasifMi(islem, id);
      await this.kokUyelik.kapat(islem, id, iz);
      await this.baglanti.sil(islem, id, iz);
      await this.parolaSirri.sil(islem, id, iz);
      await this.kisiKilidi.kilitle(islem, id, { neden: 'unutma', iz });
      await this.oturumVerisi.sil(islem, id, iz);
      await this.bilinenCihazlar.sil(islem, id, iz);
      await this.repo.unutNiyeti(
        islem,
        IS_ADI,
        id,
        unutulmusHal(new Date(), pasifMi),
      );
      await this.kisininSayisi.artir(islem, id, iz);
      await this.yazici.olay(islem, {
        ...KULLANICI_UNUTULDU_V1,
        veri: { kullanici_id: id } satisfies KullaniciUnutulduV1,
        korelasyon_id: istekKimligi,
        baslatan_kullanici_id: isteyen,
      });
    });
  }
}
