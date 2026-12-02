// @vitest-environment node
import { redirect } from 'next/navigation';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BackendSonucu } from '../../../shared/backend/istek';
import { backendIstegi } from '../../../shared/backend/istek';
import { BOS_FORM_DURUMU } from '../_shared/form-durumu';
import { cikisYap, girisYap } from './eylemler';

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

describe('girisYap', () => {
  const GECERLI = { kullaniciAdi: 'ali', parola: 'gizli-parola' };

  it('backend giriş ucuna doğru yol, yöntem ve gövdeyle oturumsuz istek atar', async () => {
    vi.mocked(backendIstegi).mockResolvedValue(hata('kimlik_gerekli', 401));

    await girisYap(BOS_FORM_DURUMU, form(GECERLI));

    expect(backendIstegi).toHaveBeenCalledExactlyOnceWith({
      yol: '/kimlik/oturum/giris',
      yontem: 'POST',
      govde: { kullaniciAdi: 'ali', parola: 'gizli-parola' },
      oturumlu: false,
    });
  });

  it('bilinen cihaz çerezi varken kanıtı giriş isteğinin gövdesinde gönderir (KR-018)', async () => {
    depo.get.mockImplementationOnce((ad: string) =>
      ad === 'dextra_bilinen_cihaz' ? { name: ad, value: 'eski-kanit' } : undefined,
    );
    vi.mocked(backendIstegi).mockResolvedValue(hata('kimlik_gerekli', 401));

    await girisYap(BOS_FORM_DURUMU, form(GECERLI));

    expect(backendIstegi).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        govde: { kullaniciAdi: 'ali', parola: 'gizli-parola', bilinenCihaz: 'eski-kanit' },
      }),
    );
  });

  it('bilinen cihaz çerezi yokken gövdede kanıt alanı gitmez', async () => {
    depo.get.mockReturnValue(undefined);
    vi.mocked(backendIstegi).mockResolvedValue(hata('kimlik_gerekli', 401));

    await girisYap(BOS_FORM_DURUMU, form(GECERLI));

    expect(vi.mocked(backendIstegi).mock.calls[0]?.[0].govde).not.toHaveProperty(
      'bilinenCihaz',
    );
  });

  it('cevaptaki yeni kanıtı bilinen cihaz çerezine 90 gün ömür, httpOnly ve SameSite=Lax ile yazar', async () => {
    vi.mocked(backendIstegi).mockResolvedValue({
      basarili: true,
      durum: 200,
      govde: {
        erisimBelirteci: 'erisim',
        yenilemeBelirteci: 'yenileme',
        cihazSirri: 'cihaz',
        oturumId: 'oturum-1',
        bilinenCihaz: 'yeni-kanit',
      },
    });

    await expect(girisYap(BOS_FORM_DURUMU, form(GECERLI))).rejects.toThrow(
      'yonlendirildi:/',
    );

    expect(depo.set).toHaveBeenCalledWith(
      'dextra_bilinen_cihaz',
      'yeni-kanit',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 90 * 24 * 60 * 60,
      }),
    );
  });

  it('başarıda üç çerezi yazar ve / adresine yönlendirir', async () => {
    vi.mocked(backendIstegi).mockResolvedValue({
      basarili: true,
      durum: 200,
      govde: {
        erisimBelirteci: 'erisim',
        yenilemeBelirteci: 'yenileme',
        cihazSirri: 'cihaz',
        oturumId: 'oturum-1',
      },
    });

    await expect(girisYap(BOS_FORM_DURUMU, form(GECERLI))).rejects.toThrow(
      'yonlendirildi:/',
    );

    expect(depo.set.mock.calls.map(([ad, deger]: unknown[]) => [ad, deger])).toEqual([
      ['dextra_erisim', 'erisim'],
      ['dextra_yenileme', 'yenileme'],
      ['dextra_cihaz', 'cihaz'],
    ]);
    expect(redirect).toHaveBeenCalledExactlyOnceWith('/');
  });

  it('erişim çerezi 14 dakika, yenileme ve cihaz çerezleri 7 gün yaşar; üçü de betiğe kapalıdır', async () => {
    vi.mocked(backendIstegi).mockResolvedValue({
      basarili: true,
      durum: 200,
      govde: { erisimBelirteci: 'erisim', yenilemeBelirteci: 'yenileme', cihazSirri: 'cihaz' },
    });

    await expect(girisYap(BOS_FORM_DURUMU, form(GECERLI))).rejects.toThrow(
      'yonlendirildi:/',
    );

    expect(
      depo.set.mock.calls.map(([ad, , secenek]: unknown[]) => [ad, secenek]),
    ).toEqual([
      ['dextra_erisim', expect.objectContaining({ httpOnly: true, maxAge: 14 * 60 })],
      ['dextra_yenileme', expect.objectContaining({ httpOnly: true, maxAge: 7 * 24 * 60 * 60 })],
      ['dextra_cihaz', expect.objectContaining({ httpOnly: true, maxAge: 7 * 24 * 60 * 60 })],
    ]);
  });

  it('401 kimlik_gerekli gelince tek ileti döner ve çerez yazmaz', async () => {
    vi.mocked(backendIstegi).mockResolvedValue(hata('kimlik_gerekli', 401));

    await expect(girisYap(BOS_FORM_DURUMU, form(GECERLI))).resolves.toEqual({
      genelHata: 'Kullanıcı adı ya da parola hatalı',
      alanHatalari: {},
    });
    expect(depo.set).not.toHaveBeenCalled();
    expect(depo.delete).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    [{ kullaniciAdi: '', parola: '' }, ['kullaniciAdi', 'parola']],
    [{ kullaniciAdi: 'ali', parola: '' }, ['parola']],
    [{ kullaniciAdi: '', parola: 'x' }, ['kullaniciAdi']],
  ])('boş alanda (%o) backend çağrılmaz ve alan hatası döner', async (alanlar, hataliAlanlar) => {
    const durum = await girisYap(BOS_FORM_DURUMU, form(alanlar));

    expect(Object.keys(durum.alanHatalari).sort()).toEqual(hataliAlanlar);
    expect(durum.genelHata).toBeNull();
    expect(backendIstegi).not.toHaveBeenCalled();
  });

  it('alan formda hiç yoksa da backend çağrılmaz ve alan hatası döner', async () => {
    const durum = await girisYap(BOS_FORM_DURUMU, new FormData());

    expect(durum.alanHatalari).toEqual({
      kullaniciAdi: 'Kullanıcı adı boş olamaz',
      parola: 'Parola boş olamaz',
    });
    expect(backendIstegi).not.toHaveBeenCalled();
  });

  it('backend\'e ulaşılamayınca "Şu an ulaşılamıyor" döner ve çerez yazmaz', async () => {
    vi.mocked(backendIstegi).mockResolvedValue(ULASILAMADI);

    await expect(girisYap(BOS_FORM_DURUMU, form(GECERLI))).resolves.toEqual({
      genelHata: 'Şu an ulaşılamıyor',
      alanHatalari: {},
    });
    expect(depo.set).not.toHaveBeenCalled();
  });

  it('backend 200 ile sözleşmeye uymayan gövde dönünce "Şu an ulaşılamıyor" döner ve çerez yazmaz', async () => {
    vi.mocked(backendIstegi).mockResolvedValue({
      basarili: true,
      durum: 200,
      govde: { erisimBelirteci: 'erisim' },
    });

    await expect(girisYap(BOS_FORM_DURUMU, form(GECERLI))).resolves.toEqual({
      genelHata: 'Şu an ulaşılamıyor',
      alanHatalari: {},
    });
    expect(depo.set).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('cikisYap', () => {
  it('backend\'e oturumlu çıkış isteği atar, çerezleri siler ve /giris adresine yönlendirir', async () => {
    vi.mocked(backendIstegi).mockResolvedValue({ basarili: true, durum: 204, govde: null });

    await expect(cikisYap()).rejects.toThrow('yonlendirildi:/giris');

    expect(backendIstegi).toHaveBeenCalledExactlyOnceWith({
      yol: '/kimlik/oturum/cikis',
      yontem: 'POST',
      oturumlu: true,
    });
    expect(depo.delete.mock.calls).toEqual([
      ['dextra_erisim'],
      ['dextra_yenileme'],
      ['dextra_cihaz'],
    ]);
  });

  // 401: oturum sunucuda zaten kapalıdır (KR-021); kişiye söylenecek bir şey yoktur.
  it.each([
    ['401', hata('kimlik_gerekli', 401)],
  ])('backend hata dönse de (%s) çerezleri siler ve /giris adresine yönlendirir', async (_ad, sonuc) => {
    vi.mocked(backendIstegi).mockResolvedValue(sonuc);

    await expect(cikisYap()).rejects.toThrow('yonlendirildi:/giris');

    expect(depo.delete).toHaveBeenCalledTimes(3);
    expect(redirect).toHaveBeenCalledExactlyOnceWith('/giris');
  });

  // KR-021 bu iki durumun beklentisini değiştirdi: çerezler yine silinir (AK-4), ama sunucudaki
  // oturumun kapatılamadığı kişiye giriş ekranında söylenir.
  it.each([
    ['500', hata('beklenmeyen_hata', 500)],
    ['503', hata('beklenmeyen_hata', 503)],
    ['ulaşılamadı', ULASILAMADI],
    // Gövdesi JSON olmayan 401 (örnek: önde duran vekilin sayfası) oturumun kapalı olduğunu
    // söylemez; ayrım durumla değil kimlik_gerekli koduyla yapılır.
    ['JSON olmayan 401', hata('ulasilamadi', 401)],
  ])('backend oturumu kapatamayınca (%s) çerezleri siler ve /giris adresine ileti parametresiyle yönlendirir', async (_ad, sonuc) => {
    vi.mocked(backendIstegi).mockResolvedValue(sonuc);

    await expect(cikisYap()).rejects.toThrow('yonlendirildi:/giris?cikis=kapatilamadi');

    expect(depo.delete.mock.calls).toEqual([
      ['dextra_erisim'],
      ['dextra_yenileme'],
      ['dextra_cihaz'],
    ]);
    expect(redirect).toHaveBeenCalledExactlyOnceWith('/giris?cikis=kapatilamadi');
  });
});
