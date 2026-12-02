'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  backendIstegi,
  type BackendSonucu,
  ULASILAMIYOR,
} from '../../../shared/backend/istek';
import {
  bilinenCihazKanitiniOku,
  oturumCerezleriniSil,
  oturumCerezleriniYaz,
} from '../../../shared/oturum/cerezler';
import type { FormDurumu } from '../_shared/form-durumu';
import { GirisSemasi, semaAlanHatalari } from '../_shared/semalar';

// Kimlik ekranlarının Server Action'ları (TS-004 Değişmez 4): girdi önce şemayla doğrulanır,
// sonra backend çağrılır. Başarıda yönlendirilir; redirect fırlattığı için try dışındadır.

const GIRIS_HATALI = 'Kullanıcı adı ya da parola hatalı';

// Backend'in giriş cevabı; yalnız çerezlere yazılan alanlar okunur.
const GirisCevabi = z.object({
  erisimBelirteci: z.string(),
  yenilemeBelirteci: z.string(),
  cihazSirri: z.string(),
  bilinenCihaz: z.string().optional(),
});

function genelHata(ileti: string): FormDurumu {
  return { genelHata: ileti, alanHatalari: {} };
}

export async function girisYap(
  _onceki: FormDurumu,
  form: FormData,
): Promise<FormDurumu> {
  const girdi = GirisSemasi.safeParse({
    kullaniciAdi: form.get('kullaniciAdi'),
    parola: form.get('parola'),
  });
  if (!girdi.success) {
    return { genelHata: null, alanHatalari: semaAlanHatalari(girdi.error) };
  }

  // Bilinen cihaz kanıtı (KR-018) yalnız çerezi varken gövdeye eklenir.
  const bilinenCihaz = await bilinenCihazKanitiniOku();
  const sonuc = await backendIstegi({
    yol: '/kimlik/oturum/giris',
    yontem: 'POST',
    govde:
      bilinenCihaz === undefined ? girdi.data : { ...girdi.data, bilinenCihaz },
    oturumlu: false,
  });
  if (!sonuc.basarili) {
    if (sonuc.hata.kod === 'ulasilamadi') {
      return genelHata(ULASILAMIYOR);
    }
    // Backend her başarısız girişte 401 kimlik_gerekli döner; neden ayırt edilmez.
    if (sonuc.hata.kod === 'kimlik_gerekli') {
      return genelHata(GIRIS_HATALI);
    }
    return genelHata(sonuc.hata.ileti);
  }

  // Sözleşmeye uymayan başarı cevabı ulaşılamadı sayılır; çerez yazılmaz.
  const giris = GirisCevabi.safeParse(sonuc.govde);
  if (!giris.success) {
    return genelHata(ULASILAMIYOR);
  }
  await oturumCerezleriniYaz(giris.data);
  redirect('/');
}

// Backend'in cevabı ne olursa olsun çerezler silinir ve giriş ekranına dönülür (KR-021 AK-4).
// Oturum sunucuda kapatılamadıysa (kimlik_gerekli dışındaki hata: oturum zaten kapalı değildir)
// giriş ekranı bunu kişiye söyler (KU-027).
export async function cikisYap(): Promise<void> {
  let sonuc: BackendSonucu;
  try {
    sonuc = await backendIstegi({
      yol: '/kimlik/oturum/cikis',
      yontem: 'POST',
      oturumlu: true,
    });
  } finally {
    await oturumCerezleriniSil();
  }
  if (!sonuc.basarili && sonuc.hata.kod !== 'kimlik_gerekli') {
    redirect('/giris?cikis=kapatilamadi');
  }
  redirect('/giris');
}
