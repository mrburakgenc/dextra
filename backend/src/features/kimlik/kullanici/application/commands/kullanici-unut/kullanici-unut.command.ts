// Kullanıcıyı unut komutu: POST kimlik/kullanici/:id/unut yolundaki kimliğin ve gövdenin şemaları,
// yoldan türeyen komut tipi (KR-014). Gövdesizdir: gövde ya hiç gelmez ya da alansız bir nesnedir;
// alan taşıyan gövde reddedilir.
import { z } from 'zod';

export const kullaniciUnutYoluSemasi = z.object({ id: z.uuid() });

export const kullaniciUnutGovdesiSemasi = z.strictObject({}).optional();

export type KullaniciUnutKomutu = z.output<typeof kullaniciUnutYoluSemasi>;
