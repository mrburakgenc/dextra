// BilinenCihazRepo'nun gerçeklemesi: bilinen_cihaz tablosuna işlemin istemcisiyle, yetki kapısından
// geçmeden erişir (KR-010 Seçim 48'in adıyla istisnası).
import type { RepoIstemcisi } from '../../../../../shared/database/infrastructure/registrar.js';
import type { BilinenCihazRepo } from '../../domain/repositories/i-bilinen-cihaz-cekirdek.repository.js';

export function bilinenCihazRepo(istemci: RepoIstemcisi): BilinenCihazRepo {
  // Silinecek satırların kimlikleri önce okunur, sonra silinir: notlar kimlikleri taşır. Çağıran
  // kişinin kilidini tutar; arada kişinin kanıtına yazan başka işlem olmaz.
  const sil = async (ids: string[]): Promise<string[]> => {
    if (ids.length > 0) {
      await istemci.bilinenCihaz.deleteMany({ where: { id: { in: ids } } });
    }
    return ids;
  };
  return {
    taninan: async (sirOzeti, kullaniciAdi, enEskiKullanim) =>
      (
        await istemci.bilinenCihaz.findFirst({
          where: {
            sirOzeti,
            sonKullanimZamani: { gt: enEskiKullanim },
            kullanici: { kullaniciAdi },
          },
          select: { id: true },
        })
      )?.id ?? null,
    ekle: async ({ id, kullaniciId, sirOzeti, zaman }) => {
      await istemci.bilinenCihaz.create({
        data: {
          id,
          kullaniciId,
          sirOzeti,
          verilmeZamani: zaman,
          sonKullanimZamani: zaman,
        },
        select: { id: true },
      });
    },
    dondur: async (id, kullaniciId, sirOzeti, zaman) => {
      const { count } = await istemci.bilinenCihaz.updateMany({
        where: { id, kullaniciId },
        data: { sirOzeti, sonKullanimZamani: zaman },
      });
      return count === 1;
    },
    fazlasiniSil: async (kullaniciId, kalan) =>
      sil(
        (
          await istemci.bilinenCihaz.findMany({
            where: { kullaniciId },
            orderBy: [{ sonKullanimZamani: 'desc' }, { id: 'desc' }],
            skip: kalan,
            select: { id: true },
          })
        ).map((satir) => satir.id),
      ),
    hepsiniSil: async (kullaniciId) =>
      sil(
        (
          await istemci.bilinenCihaz.findMany({
            where: { kullaniciId },
            select: { id: true },
          })
        ).map((satir) => satir.id),
      ),
  };
}
