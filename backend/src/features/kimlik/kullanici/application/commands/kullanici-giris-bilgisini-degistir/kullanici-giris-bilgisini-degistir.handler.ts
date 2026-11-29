// Giriş bilgisini değiştir işinin işleyicisi (TS-011 "Yapı" 9 ve AK-7; TS-002 "İşlem sınırları",
// değişmez 15, 16 ve 19; KR-008 Seçim 47).
import { Inject, Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../../../../shared/database/infrastructure/unit-of-work.js';
import { istekBaglami } from '../../../../../../shared/observability/istek-baglami/istek-baglami.js';
import {
  type HataKodu,
  KodluHata,
} from '../../../../../../shared/http/domain/kodlu-hata.js';
import { ButunlukSorusu } from '../../../../_shared/application/butunluk-sorusu.js';
import type { IzBilgisi } from '../../../../_shared/application/iz.js';
import { KisiKilidi } from '../../../../_shared/application/kisi-kilidi.js';
import { KisininSayisi } from '../../../../_shared/application/kisinin-sayisi.js';
import { ParolaBaglantisi } from '../../../../_shared/application/parola-baglantisi.js';
import {
  type GirisBilgisiDegistirmeReddi,
  girisBilgisiDegistirmeKarari,
} from '../../../domain/entities/kullanici.entity.js';
import {
  type IKullaniciYazmaRepo,
  KULLANICI_YAZMA_REPO,
} from '../../../domain/repositories/i-kullanici.repository.js';
import type { KullaniciGirisBilgisiniDegistirKomutu } from './kullanici-giris-bilgisini-degistir.command.js';

// İşin adı; kapının ve çekirdek parçaların notlarına yazılır.
const IS_ADI = 'kimlik:kullanici-giris-bilgisini-degistir';

// Varlığın reddi bugünkü HTTP cevabına çevrilir: SuperAdmin korumasına takılan istek yetki_yok
// (AK-39), öbürleri cakisma; sistem aktörü ve unutulmuş kişi aynı cevabı alır.
const DEGISMEZ = {
  kod: 'cakisma',
  ileti: 'Sistem aktörünün ya da unutulmuş kişinin giriş bilgisi değişmez',
} as const;
const RET_CEVABI: Record<
  GirisBilgisiDegistirmeReddi,
  { readonly kod: HataKodu; readonly ileti: string }
> = {
  superadmin_korumasi: { kod: 'yetki_yok', ileti: 'Bu işlem için yetki yok' },
  sistem_aktoru: DEGISMEZ,
  unutulmus: DEGISMEZ,
  giris_bilgisiz: {
    kod: 'cakisma',
    ileti: 'Kişi açık giriş yönteminin giriş bilgisi olmadan bırakılamaz',
  },
};

// Tek işlemde: kişinin satırı niyet eylemiyle yetki kapısından (Kullanici:giris_bilgisini_degistir
// yeteneğiyle) yazmadan kilitlenir: satırı tutan yetenek yoksa ya da kişi yoksa bulunamadi. Olgular bu
// kilit altında bütünlük sorusuyla sorulur ve karar varlıktandır. Kişinin saklanan adıyla gelen istek
// etkisizdir: kilidin notundan başka hiçbir şey yazılmadan 204 döner (TS-011 AK-10). Sonra yeni ad aynı niyetle kapıdan
// yazılır (başka kişinin adı tekil kısıttan cakisma olur ve bütün iş geri alınır); kişinin kullanılmamış parola bağlantısı silinir, kapatılmamış bütün oturumları
// giris_bilgisi_degisti nedeniyle kapanır ve kişinin sayısı artar (AK-7). Kilit sırası: kişi, bağlantı,
// oturumlar; genel sayaç kilitlenmez (yetki verisine dokunulmaz). Olay yazılmaz.
@Injectable()
export class KullaniciGirisBilgisiniDegistirHandler {
  constructor(
    private readonly uow: UnitOfWork,
    @Inject(KULLANICI_YAZMA_REPO) private readonly repo: IKullaniciYazmaRepo,
    private readonly butunluk: ButunlukSorusu,
    private readonly baglanti: ParolaBaglantisi,
    private readonly kisiKilidi: KisiKilidi,
    private readonly kisininSayisi: KisininSayisi,
  ) {}

  calistir({
    id,
    kullaniciAdi,
  }: KullaniciGirisBilgisiniDegistirKomutu): Promise<void> {
    const { oturum } = istekBaglami();
    // İzin işaretli uçta guard'lar oturumu bağlama yazmadan isteği geçirmez.
    if (oturum === undefined) {
      throw new Error('İstek bağlamında oturum yok');
    }
    const iz: IzBilgisi = { yazanId: oturum.kullaniciId, isAdi: IS_ADI };
    return this.uow.run(async (islem) => {
      await this.repo.girisBilgisiNiyeti(islem, IS_ADI, id);
      const karar = girisBilgisiDegistirmeKarari({
        hedefKokSuperAdminMi: await this.butunluk.kokSuperAdminUyesiMi(
          islem,
          id,
        ),
        isteyenKokSuperAdminMi: await this.butunluk.kokSuperAdminUyesiMi(
          islem,
          oturum.kullaniciId,
        ),
        sistemAktoruMu: await this.butunluk.kisiSistemAktoruMu(islem, id),
        unutulmusMu: await this.butunluk.kisiUnutulmusMu(islem, id),
        kullaniciAdiKaliyorMu: kullaniciAdi !== null,
        adDegismiyorMu:
          kullaniciAdi !== null &&
          (await this.butunluk.kisininKullaniciAdiMi(islem, id, kullaniciAdi)),
      });
      if (karar.tur === 'ret') {
        const { kod, ileti } = RET_CEVABI[karar.neden];
        throw new KodluHata(kod, ileti);
      }
      if (karar.deger === 'etkisiz') {
        return;
      }
      await this.repo.girisBilgisiNiyeti(islem, IS_ADI, id, { kullaniciAdi });
      await this.baglanti.sil(islem, id, iz);
      await this.kisiKilidi.kilitle(islem, id, {
        neden: 'giris_bilgisi_degisti',
        iz,
      });
      await this.kisininSayisi.artir(islem, id, iz);
    });
  }
}
