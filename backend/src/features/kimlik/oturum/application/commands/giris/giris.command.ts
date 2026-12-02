// Giriş komutu: yöntem, yöntemin girdisi ve imzası doğrulanmış istemci başlıklarından gelen adres ile
// tarayıcı bilgisi. Girdinin şeması yöntemindir (parola ile girişte parola alt özelliğinin komutu).
// Bilinen cihaz kanıtı (KR-018) gövdede yöntemin girdisinin yanında isteğe bağlı bir alandır; uç onu
// tanır ve komuta tanınan kanıtın kimliğini (yoksa null) verir.
import { z } from 'zod';
import type { GirisYontemi } from '../../../../../../shared/kimlik/application/i-giris-yontemi.port.js';

export const bilinenCihazAlani = { bilinenCihaz: z.string().optional() };

export interface GirisKomutu<TGirdi> {
  readonly yontem: GirisYontemi<TGirdi>;
  readonly girdi: TGirdi;
  readonly ipAdresi: string;
  readonly tarayiciBilgisi: string;
  readonly bilinenCihazId: string | null;
}
