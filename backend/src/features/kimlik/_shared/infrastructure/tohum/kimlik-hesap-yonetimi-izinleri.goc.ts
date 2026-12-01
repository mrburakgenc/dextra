import { Injectable } from '@nestjs/common';
import type { Islem } from '../../../../../shared/database/domain/islem.js';
import { OutboxYazici } from '../../../../../shared/messaging/infrastructure/outbox/outbox-yazici.js';
import { type IzBilgisi, notunOrtakAlanlari } from '../../application/iz.js';
import { KURULUM_REPO } from '../../domain/repositories/i-kurulum.repository.js';

export const KIMLIK_HESAP_YONETIMI_IZINLERI_GOCU =
  '202612010000-kimlik-hesap-yonetimi-izinleri';

// Hesap yönetimi izinleri (KR-020 AK-3): Kullanici kaynağında sayılan eylemler; Grup, Rol, Uyelik ve
// Yetenek kaynaklarında okuma ve teşhis dışındaki bütün eylemler. Kullanici:oku, olustur, guncelle ve
// Oturum'un eylemleri işaretlenmez. Bu liste yalnız işaretin ilk yazımıdır; korumanın kaynağı izin
// satırındaki işarettir (AK-4).
const KULLANICI_EYLEMLERI = [
  'giris_bilgisini_degistir',
  'pasife_al',
  'yeniden_ac',
  'parola_baglantisi_uret',
  'unut',
];
const YONETIM_KAYNAKLARI = ['Grup', 'Rol', 'Uyelik', 'Yetenek'];
const YONETIM_DISI_EYLEMLER = ['oku', 'teshis'];

function hesapYonetimiMi(kaynak: string, eylem: string): boolean {
  if (kaynak === 'Kullanici') {
    return KULLANICI_EYLEMLERI.includes(eylem);
  }
  return (
    YONETIM_KAYNAKLARI.includes(kaynak) &&
    !YONETIM_DISI_EYLEMLER.includes(eylem)
  );
}

// Katalogdaki hesap yönetimi izinlerini işaretler; her işaretlenen satır, ilk kurulum göçününkiler gibi
// yazanı kimliğin sistem aktörü olan bir güncelleme notu bırakır. İşaret derlenmiş yetkiyi değiştirmez;
// genel sayaç artırılmaz.
@Injectable()
export class KimlikHesapYonetimiIzinleriGocu {
  constructor(private readonly yazici: OutboxYazici) {}

  async uygula(ad: string, islem: Islem): Promise<void> {
    const repo = islem.repo(KURULUM_REPO);
    const iz: IzBilgisi = {
      yazanId: await repo.kimlikSistemAktoru(),
      isAdi: `tohum:${ad}`,
    };
    for (const izin of await repo.izinler()) {
      if (izin.hesapYonetimi || !hesapYonetimiMi(izin.kaynak, izin.eylem)) {
        continue;
      }
      await repo.hesapYonetimiIsaretle(izin.id);
      // İzin bir kişiye ait değildir: veri sahibi boştur.
      await this.yazici.degisiklikKaydi(islem, {
        ...notunOrtakAlanlari(iz, 'Izin', izin.id, iz.yazanId),
        veri_sahibi_kullanici_id: null,
        eylem: 'guncelleme',
        degisen: { hesap_yonetimi: { eski: false, yeni: true } },
      });
    }
  }
}
