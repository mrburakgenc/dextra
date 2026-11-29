// Tüketici tabanı (KR-012 Kural 3 eki): olayı "işledim" kaydıyla korunarak işler. Kayıt işin
// işlemiyle aynı işlemde yazılmaz; ayrı tabloda süreli sahiplenmeyle tutulur. Sıra: sahiplen →
// işleyiciyi çağır → tamamlandı yaz; işleyici hata atarsa sahiplenme bırakılır.
// Kabul edilen sınır: işleyici başarıyla bitip "tamamlandı" yazılamadan süreç ölürse süre dolunca
// olay yeniden işlenir. Bu yüzden işleyicinin çağırdığı komut tekrar güvenli yazılır.
// İşleyici tüketicinin sistem aktörünün bağlamında çalışır (TS-012 Yapı 1): aktörün yetkisi sahiplenmeden
// sonra derlenir; derleme hata verirse de sahiplenme bırakılır.
import { Logger } from '@nestjs/common';
import { z } from 'zod';
import { yeniKimlik } from '../../../database/domain/kimlik.js';
import type { UnitOfWork } from '../../../database/infrastructure/unit-of-work.js';
import { aktorBaglamindaKos } from '../../../observability/istek-baglami/istek-baglami.js';
import type { IsKuyrugu, KuyrukIsi } from '../../domain/kuyruk/is-kuyrugu.js';
import { ISLENEN_OLAY_REPO } from '../../domain/tuketici/i-islenen-olay.repository.js';
import type { YetkiBellegi } from '../../../yetki/infrastructure/yetki-bellegi.js';

// Sahiplenmenin süresi; dolunca başka işçi devralabilir. Kuyruğun yeniden deneme penceresi bundan
// uzun tutulur (testle): işçisi ölen olay, sahiplenme dolduktan sonraki bir denemede işlenir.
export const SAHIPLENME_SURESI_SN = 60;

const gunluk = new Logger('TuketiciTabani');

// İşleyiciye verilen zarf. Kuyruk işinin kimliği olayın kimliği, adı olayın adıdır; sürüm ve
// gövde işin verisindedir.
export interface Zarf {
  readonly id: string;
  readonly ad: string;
  readonly surum: number;
  readonly govde: Readonly<Record<string, unknown>>;
}

// İşleyici kendi işlemini kendisi açar; taban ona işlem nesnesi vermez. Hata atarsa olay yeniden denenir.
export type OlayIsleyici = (zarf: Zarf) => Promise<void>;

export interface Tuketici {
  // Dinleyiciyi kapatır.
  durdur(): Promise<void>;
}

const isVerisi = z.object({
  surum: z.number().int(),
  govde: z.record(z.string(), z.unknown()),
});

// Tüketicinin kaydı: adı (kuyruğunun da adıdır) ve feature'ının sistem aktörünün kullanıcı kimliği
// (KR-012 Seçim 3; TS-012 Yapı 1). İşleyici o aktörün o anki yetkisiyle çalışır.
export interface TuketiciKaydi {
  readonly ad: string;
  readonly aktorId: string;
}

// Tüketici adıyla aynı adlı kuyruğu dinler. Aktörün yetkisi her işte yetki belleğinden alınır.
export async function tuketiciBaslat(
  uow: UnitOfWork,
  kuyruk: IsKuyrugu,
  bellek: YetkiBellegi,
  kayit: TuketiciKaydi,
  isleyici: OlayIsleyici,
): Promise<Tuketici> {
  const dinleyici = await kuyruk.dinle(kayit.ad, (is) =>
    olayiIsle(uow, bellek, kayit, isleyici, is),
  );
  return { durdur: () => dinleyici.kapat() };
}

async function olayiIsle(
  uow: UnitOfWork,
  bellek: YetkiBellegi,
  { ad: tuketici, aktorId }: TuketiciKaydi,
  isleyici: OlayIsleyici,
  is: KuyrukIsi,
): Promise<void> {
  const { surum, govde } = isVerisi.parse(is.veri);
  const zarf: Zarf = { id: is.kimlik, ad: is.ad, surum, govde };
  // Her sahiplenme denemesi yeni sahip kimliğiyle yapılır; devralma da yeni kimlik yazar.
  const sahipId = yeniKimlik();

  const sonuc = await uow.run((islem) =>
    islem
      .repo(ISLENEN_OLAY_REPO)
      .sahiplen(tuketici, zarf.id, sahipId, SAHIPLENME_SURESI_SN),
  );
  if (sonuc === 'tamamlandi') {
    return;
  }
  if (sonuc === 'isleniyor') {
    // İş hatayla bırakılır; kuyruk yeniden dener.
    throw new Error(
      `${tuketici} için ${zarf.id} olayını başka bir işçi işliyor`,
    );
  }

  try {
    const yetki = await bellek.kisininYetkisi(aktorId);
    await aktorBaglamindaKos(aktorId, yetki, () => isleyici(zarf));
  } catch (error) {
    // Bırakma da hata verirse çağırana işleyicinin özgün hatası gider; bırakma hatası yalnız
    // günlüğe yazılır (olayın gövdesi yazılmaz). Satır kalırsa sahiplenme dolunca devralınır.
    await uow
      .run((islem) =>
        islem.repo(ISLENEN_OLAY_REPO).birak(tuketici, zarf.id, sahipId),
      )
      .catch((birakmaHatasi: unknown) => {
        gunluk.error(
          `${tuketici} tüketicisi ${zarf.id} olayının sahiplenmesini bırakamadı: ${hataSinifi(birakmaHatasi)}`,
        );
      });
    throw error;
  }
  await uow.run((islem) =>
    islem.repo(ISLENEN_OLAY_REPO).tamamla(tuketici, zarf.id, sahipId),
  );
}

function hataSinifi(hata: unknown): string {
  return hata instanceof Error ? hata.constructor.name : typeof hata;
}
