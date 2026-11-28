'use server';

import { redirect } from 'next/navigation';
import { alanHatalari } from '../../../shared/backend/hata';
import { backendIstegi, ULASILAMIYOR } from '../../../shared/backend/istek';
import { oturumCerezleriniSil } from '../../../shared/oturum/cerezler';
import type { FormDurumu } from '../_shared/form-durumu';
import { isHatasi } from '../_shared/is-hatasi';
import {
  ParolaBelirleSemasi,
  ParolaDegistirSemasi,
  semaAlanHatalari,
} from '../_shared/semalar';

// Kimlik ekranlarının Server Action'ları (TS-004 Değişmez 4): girdi önce şemayla doğrulanır,
// sonra backend çağrılır. Başarıda yönlendirilir; redirect fırlattığı için try dışındadır.

const PAROLA_BELIRLENEMEDI =
  'Parola belirlenemedi. Bağlantı geçersiz ya da süresi dolmuş olabilir.';

function genelHata(ileti: string): FormDurumu {
  return { genelHata: ileti, alanHatalari: {} };
}

export async function parolaBelirle(
  _onceki: FormDurumu,
  form: FormData,
): Promise<FormDurumu> {
  const girdi = ParolaBelirleSemasi.safeParse({
    kod: form.get('kod'),
    parola: form.get('parola'),
    parolaTekrar: form.get('parolaTekrar'),
  });
  if (!girdi.success) {
    const alanlar = semaAlanHatalari(girdi.error);
    // Kodun görünen alanı yoktur; hatası formun üstünde gösterilir.
    return { genelHata: alanlar['kod'] ?? null, alanHatalari: alanlar };
  }

  const { kod, parola } = girdi.data;
  const sonuc = await backendIstegi({
    yol: '/kimlik/parola/belirle',
    yontem: 'POST',
    govde: { kod, parola },
    oturumlu: false,
  });
  if (!sonuc.basarili) {
    if (sonuc.hata.kod === 'ulasilamadi') {
      return genelHata(ULASILAMIYOR);
    }
    // Sınır reddi (429) kendi iletisiyle gösterilir; süre hata eşlemesinde kurulur.
    if (sonuc.hata.durum === 429) {
      return genelHata(sonuc.hata.ileti);
    }
    const parolaHatasi = alanHatalari(sonuc.hata)['parola'];
    if (parolaHatasi !== undefined) {
      return { genelHata: null, alanHatalari: { parola: parolaHatasi } };
    }
    return genelHata(PAROLA_BELIRLENEMEDI);
  }

  redirect('/giris');
}

// Parolamı değiştir (TS-004 "Parola değiştirme ve oturumlar ekranları"): başarıda backend kişinin
// bütün oturumlarını kapatır; üç çerez silinir ve giriş ekranına notla gidilir. Hata durumu
// gönderilen değerleri taşımaz: parola alanları boş açılır. Hata iletisi yönetim işleriyle aynı
// yerde kurulur (is-hatasi.ts; 401 çerezleri silip girişe döner).
export async function parolaDegistir(
  _onceki: FormDurumu,
  form: FormData,
): Promise<FormDurumu> {
  const girdi = ParolaDegistirSemasi.safeParse({
    eskiParola: form.get('eskiParola'),
    yeniParola: form.get('yeniParola'),
    yeniParolaTekrar: form.get('yeniParolaTekrar'),
  });
  if (!girdi.success) {
    return { genelHata: null, alanHatalari: semaAlanHatalari(girdi.error) };
  }

  const { eskiParola, yeniParola } = girdi.data;
  const sonuc = await backendIstegi({
    yol: '/kimlik/parola/degistir',
    yontem: 'POST',
    govde: { eskiParola, yeniParola },
    oturumlu: true,
  });
  if (!sonuc.basarili) {
    return isHatasi(sonuc.hata);
  }

  await oturumCerezleriniSil();
  redirect('/giris?parola=degisti');
}
