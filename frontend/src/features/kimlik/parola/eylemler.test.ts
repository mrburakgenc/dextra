// @vitest-environment node
import { redirect } from 'next/navigation';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BackendSonucu } from '../../../shared/backend/istek';
import { backendIstegi } from '../../../shared/backend/istek';
import { BOS_FORM_DURUMU } from '../_shared/form-durumu';
import { parolaBelirle } from './eylemler';

vi.mock('server-only', () => ({}));
vi.mock('../../../shared/backend/istek', () => ({
  backendIstegi: vi.fn(),
  ULASILAMIYOR: 'Şu an ulaşılamıyor',
}));
// Gerçek çerez modülü sahte çerez deposuyla koşar; yazılan ve silinen çerezler depodan okunur.
const depo = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(depo) }));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((yol: string) => {
    throw new Error(`yonlendirildi:${yol}`);
  }),
}));

function form(alanlar: Record<string, string>): FormData {
  const veri = new FormData();
  for (const [ad, deger] of Object.entries(alanlar)) {
    veri.set(ad, deger);
  }
  return veri;
}

function hata(kod: string, durum: number, ayrinti: unknown = null): BackendSonucu {
  return { basarili: false, hata: { kod, ileti: `${kod} iletisi`, ayrinti, durum } };
}

const ULASILAMADI = hata('ulasilamadi', 0);

afterEach(() => {
  vi.clearAllMocks();
});

describe('parolaBelirle', () => {
  const PAROLA_15 = 'a'.repeat(15);

  it('14 karakterlik parolada backend çağrılmaz ve parola alanına hata döner', async () => {
    const parola = 'a'.repeat(14);
    const durum = await parolaBelirle(
      BOS_FORM_DURUMU,
      form({ kod: 'kod-1', parola, parolaTekrar: parola }),
    );

    expect(durum).toEqual({
      genelHata: null,
      alanHatalari: { parola: 'Parola en az 15 karakter olmalı' },
    });
    expect(backendIstegi).not.toHaveBeenCalled();
  });

  it('birbirini tutmayan tekrarda backend çağrılmaz ve tekrar alanına hata döner', async () => {
    const durum = await parolaBelirle(
      BOS_FORM_DURUMU,
      form({ kod: 'kod-1', parola: PAROLA_15, parolaTekrar: `${PAROLA_15}b` }),
    );

    expect(durum).toEqual({
      genelHata: null,
      alanHatalari: { parolaTekrar: 'Parolalar birbirini tutmuyor' },
    });
    expect(backendIstegi).not.toHaveBeenCalled();
  });

  it('kısa parola ve tutmayan tekrar birlikte iki alan hatası verir', async () => {
    const durum = await parolaBelirle(
      BOS_FORM_DURUMU,
      form({ kod: 'kod-1', parola: 'kisa', parolaTekrar: 'baska' }),
    );

    expect(Object.keys(durum.alanHatalari).sort()).toEqual(['parola', 'parolaTekrar']);
    expect(backendIstegi).not.toHaveBeenCalled();
  });

  it('uzunluğu Unicode kod noktasıyla sayar: 15 emoji (30 UTF-16 birimi) geçer, 129 kod noktası geçmez', async () => {
    vi.mocked(backendIstegi).mockResolvedValue({ basarili: true, durum: 204, govde: null });
    const emoji = '😀'.repeat(15);
    await expect(
      parolaBelirle(BOS_FORM_DURUMU, form({ kod: 'k', parola: emoji, parolaTekrar: emoji })),
    ).rejects.toThrow('yonlendirildi:/giris');

    const uzun = 'ç'.repeat(129);
    const durum = await parolaBelirle(
      BOS_FORM_DURUMU,
      form({ kod: 'k', parola: uzun, parolaTekrar: uzun }),
    );
    expect(durum.alanHatalari).toEqual({
      parola: 'Parola en çok 128 karakter olabilir',
    });
    expect(backendIstegi).toHaveBeenCalledTimes(1);
  });

  it('15 karakterlik parolayı backend\'e { kod, parola } ile gönderir ve /giris adresine yönlendirir', async () => {
    vi.mocked(backendIstegi).mockResolvedValue({ basarili: true, durum: 204, govde: null });

    await expect(
      parolaBelirle(
        BOS_FORM_DURUMU,
        form({ kod: 'kod-1', parola: PAROLA_15, parolaTekrar: PAROLA_15 }),
      ),
    ).rejects.toThrow('yonlendirildi:/giris');

    expect(backendIstegi).toHaveBeenCalledExactlyOnceWith({
      yol: '/kimlik/parola/belirle',
      yontem: 'POST',
      govde: { kod: 'kod-1', parola: PAROLA_15 },
      oturumlu: false,
    });
    expect(redirect).toHaveBeenCalledExactlyOnceWith('/giris');
  });

  const gecerliForm = () =>
    form({ kod: 'kod-1', parola: PAROLA_15, parolaTekrar: PAROLA_15 });

  it('backend\'in dogrulama_hatasi cevabını parola alan hatasına çevirir', async () => {
    vi.mocked(backendIstegi).mockResolvedValue(
      hata('dogrulama_hatasi', 400, [{ alan: 'parola', neden: 'Parola çok uzun' }]),
    );

    await expect(parolaBelirle(BOS_FORM_DURUMU, gecerliForm())).resolves.toEqual({
      genelHata: null,
      alanHatalari: { parola: 'Parola çok uzun' },
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    ['geçersiz kod', hata('kod_gecersiz', 400)],
    ['beklenmeyen hata', hata('beklenmeyen_hata', 500)],
    ['parola alanı taşımayan doğrulama hatası', hata('dogrulama_hatasi', 400, [{ alan: 'kod', neden: 'x' }])],
  ])('backend\'in öbür hatasını (%s) tek iletiye çevirir', async (_ad, sonuc) => {
    vi.mocked(backendIstegi).mockResolvedValue(sonuc);

    await expect(parolaBelirle(BOS_FORM_DURUMU, gecerliForm())).resolves.toEqual({
      genelHata: 'Parola belirlenemedi. Bağlantı geçersiz ya da süresi dolmuş olabilir.',
      alanHatalari: {},
    });
  });

  it.each(['cok_deneme', 'cok_istek'])(
    '429 %s cevabında hata eşlemesinin sınır iletisi genel hata olur',
    async (kod) => {
      vi.mocked(backendIstegi).mockResolvedValue(hata(kod, 429, { yenidenDenemeSn: 90 }));

      await expect(parolaBelirle(BOS_FORM_DURUMU, gecerliForm())).resolves.toEqual({
        genelHata: `${kod} iletisi`,
        alanHatalari: {},
      });
    },
  );

  it('backend\'e ulaşılamayınca "Şu an ulaşılamıyor" döner', async () => {
    vi.mocked(backendIstegi).mockResolvedValue(ULASILAMADI);

    await expect(parolaBelirle(BOS_FORM_DURUMU, gecerliForm())).resolves.toEqual({
      genelHata: 'Şu an ulaşılamıyor',
      alanHatalari: {},
    });
  });

  it('kod boşsa backend çağrılmaz ve genel hata döner', async () => {
    const durum = await parolaBelirle(
      BOS_FORM_DURUMU,
      form({ kod: '', parola: PAROLA_15, parolaTekrar: PAROLA_15 }),
    );

    expect(durum.genelHata).toBe('Bağlantıda kod yok');
    expect(backendIstegi).not.toHaveBeenCalled();
  });
});
