// IParolaRepo'nun gerçeklemesi: çekirdek yol, Unit of Work'ün istemcisiyle (TS-002 "Çekirdek yollar").
import type { RepoIstemcisi } from '../../../../../shared/database/infrastructure/registrar.js';
import { KOK_SUPERADMIN_UYELIGI } from '../../../_shared/infrastructure/repositories/butunluk-cekirdek.prisma-repository.js';
import { kimlikSistemAktoru } from '../../../_shared/infrastructure/repositories/sistem-aktoru-cekirdek.prisma-repository.js';
import type { IParolaRepo } from '../../domain/repositories/i-parola.repository.js';

export function parolaPrismaRepository(istemci: RepoIstemcisi): IParolaRepo {
  return {
    kullaniciAdiylaBul: async (kullaniciAdi) => {
      const satir = await istemci.kullanici.findUnique({
        where: { kullaniciAdi },
        select: { id: true },
      });
      return satir?.id ?? null;
    },
    kurulumAdaylari: async () =>
      (
        await istemci.kullanici.findMany({
          where: {
            sistemAktoru: false,
            unutulmaZamani: null,
            uyelikler: { some: KOK_SUPERADMIN_UYELIGI },
          },
          select: { id: true, kullaniciAdi: true },
          orderBy: { kullaniciAdi: 'asc' },
        })
      ).map(({ id, kullaniciAdi }) => ({ kullaniciId: id, kullaniciAdi })),
    kimlikSistemAktoru: () => kimlikSistemAktoru(istemci),
    girisSirri: async (kullaniciAdi) => {
      const satir = await istemci.kullanici.findUnique({
        where: { kullaniciAdi },
        select: {
          id: true,
          sirri: { select: { parolaOzeti: true, guncellemeZamani: true } },
        },
      });
      if (!satir?.sirri) {
        return null;
      }
      return { kullaniciId: satir.id, ...satir.sirri };
    },
    kisininSirri: (kullaniciId) =>
      istemci.kullaniciSirri.findUnique({
        where: { kullaniciId },
        select: { parolaOzeti: true, guncellemeZamani: true },
      }),
    sirZamani: async (kullaniciId) => {
      const satir = await istemci.kullaniciSirri.findUnique({
        where: { kullaniciId },
        select: { guncellemeZamani: true },
      });
      return satir?.guncellemeZamani ?? null;
    },
    sirYaz: async (kullaniciId, parolaOzeti, guncellemeZamani) => {
      await istemci.kullaniciSirri.upsert({
        where: { kullaniciId },
        create: { kullaniciId, parolaOzeti, guncellemeZamani },
        update: { parolaOzeti, guncellemeZamani },
        select: { kullaniciId: true },
      });
    },
    oturumAcikMi: async (oturumId, kullaniciId) =>
      (await istemci.oturum.findFirst({
        where: { id: oturumId, kullaniciId, kapatilmaZamani: null },
        select: { id: true },
      })) !== null,
  };
}
