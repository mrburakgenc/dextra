import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { YetkiKurali } from '../../../shared/yetki/yetki';
import { YetkiSaglayici } from '../../../shared/yetki/yetki-saglayici';
import { BOS_KULLANICI_IS_DURUMU } from '../_shared/form-durumu';
import { kullaniciAdiniDegistir, kullaniciyiUnut } from './kullanici-eylemleri';
import { KullaniciIsleri } from './kullanici-isleri';
import type { KullaniciKaydi } from './kullanici-kaydi';

vi.mock('./kullanici-eylemleri', () => ({
  gorunenAdiDegistir: vi.fn(),
  parolaKoduUret: vi.fn(),
  pasifeAl: vi.fn(),
  yenidenAc: vi.fn(),
  kullaniciAdiniDegistir: vi.fn(),
  kullaniciyiUnut: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const ID = '0b8f6a1e-3c2d-4e5f-8a9b-1c2d3e4f5a6b';
const KAYIT: KullaniciKaydi = {
  id: ID,
  kullaniciAdi: 'ada',
  gorunenAd: 'Ada Yılmaz',
  telefon: null,
  sistemAktoru: false,
  pasifZamani: null,
  unutulmaZamani: null,
  olusturmaZamani: '2026-01-15T10:30:00.000Z',
};
const UNUTULMUS: KullaniciKaydi = {
  ...KAYIT,
  kullaniciAdi: null,
  gorunenAd: 'Unutulmuş kullanıcı',
  pasifZamani: '2026-03-01T09:00:00.000Z',
  unutulmaZamani: '2026-03-01T09:00:00.000Z',
};

const ISLER = [
  'guncelle',
  'pasife_al',
  'yeniden_ac',
  'parola_baglantisi_uret',
  'giris_bilgisini_degistir',
  'unut',
];

function kurallar(...isler: string[]): YetkiKurali[] {
  return isler.map((action) => ({ action, subject: 'Kullanici' }));
}

function goster(kayit: KullaniciKaydi, yetki: YetkiKurali[] = kurallar(...ISLER)) {
  return render(
    <YetkiSaglayici kurallar={yetki}>
      <KullaniciIsleri kayit={kayit} />
    </YetkiSaglayici>,
  );
}

// Eylemin son çağrısındaki form verisi.
function gonderilen(eylem: typeof kullaniciAdiniDegistir): Record<string, unknown> {
  const form = vi.mocked(eylem).mock.calls.at(-1)?.[1];
  return form === undefined ? {} : Object.fromEntries(form.entries());
}

const AD_FORMU = 'Kullanıcı adını değiştir';
const AD_ALANI = 'Yeni kullanıcı adı';
const OTURUM_UYARISI = 'Ad değişince kişinin bütün oturumları kapanır.';

describe('KullaniciIsleri kullanıcı adını değiştir', () => {
  it('izni olan kişi formu, alanı ve oturumların kapanacağını söyleyen uyarıyı görür; gönderim kimliği ve adı taşır', async () => {
    vi.mocked(kullaniciAdiniDegistir).mockResolvedValue(BOS_KULLANICI_IS_DURUMU);
    goster(KAYIT);

    const form = screen.getByRole('form', { name: AD_FORMU });
    expect(screen.getByText(OTURUM_UYARISI)).toBeDefined();
    await userEvent.type(screen.getByLabelText(AD_ALANI), 'ada.yeni');
    await userEvent.click(screen.getByRole('button', { name: AD_FORMU }));

    await vi.waitFor(() => {
      expect(kullaniciAdiniDegistir).toHaveBeenCalledTimes(1);
    });
    expect(gonderilen(kullaniciAdiniDegistir)).toEqual({ id: ID, kullaniciAdi: 'ada.yeni' });
    expect(form.contains(screen.getByText(OTURUM_UYARISI))).toBe(true);
  });

  it('giris_bilgisini_degistir kuralı olmayan kişi formu ve uyarıyı görmez', () => {
    goster(KAYIT, kurallar(...ISLER.filter((is) => is !== 'giris_bilgisini_degistir')));

    expect(screen.queryByRole('form', { name: AD_FORMU })).toBeNull();
    expect(screen.queryByLabelText(AD_ALANI)).toBeNull();
    expect(screen.queryByText(OTURUM_UYARISI)).toBeNull();
    expect(screen.queryByRole('form', { name: 'Görünen adı değiştir' })).not.toBeNull();
  });

  it('alan hatası alanın yanında ve girdiye bağlı, genel hata formun üstünde görünür', async () => {
    vi.mocked(kullaniciAdiniDegistir).mockResolvedValue({
      ...BOS_KULLANICI_IS_DURUMU,
      genelHata: 'Bu kullanıcı adı kullanılıyor',
      alanHatalari: { kullaniciAdi: 'Kullanıcı adı 3-64 karakter olmalı' },
    });
    goster(KAYIT);

    await userEvent.click(screen.getByRole('button', { name: AD_FORMU }));

    const uyarilar = await screen.findAllByRole('alert');
    expect(uyarilar.map((u) => u.textContent)).toEqual([
      'Bu kullanıcı adı kullanılıyor',
      'Kullanıcı adı 3-64 karakter olmalı',
    ]);
    const alan = screen.getByLabelText(AD_ALANI);
    expect(alan.getAttribute('aria-invalid')).toBe('true');
    expect(alan.getAttribute('aria-describedby')).toBe(uyarilar[1]?.id);
    const form = screen.getByRole('form', { name: AD_FORMU });
    expect(form.firstElementChild?.textContent).toBe('Bu kullanıcı adı kullanılıyor');
  });

  it.each([
    ['sistem aktörü', { ...KAYIT, sistemAktoru: true }],
    ['unutulmuş kişi', UNUTULMUS],
    ['sistem aktörü kolonu gelmeyen kayıt', { ...KAYIT, sistemAktoru: undefined }],
  ])('%s için form çizilmez', (_ad, kayit) => {
    goster(kayit);

    expect(screen.queryByRole('form', { name: AD_FORMU })).toBeNull();
    expect(screen.queryByText(OTURUM_UYARISI)).toBeNull();
  });
});

const UNUT = 'Kullanıcıyı unut';
const UNUT_ONAYI = 'Evet, unut';
const AD_ONAY_ALANI = 'Onaylamak için kişinin görünen adını yaz: Ada Yılmaz';
const SONUC =
  'Bu iş geri alınamaz: kişi giremez ve yeniden açılamaz; kullanıcı adı ve görünen adı silinir.';

function unutBaslatici() {
  return screen.queryByText(UNUT, { selector: 'summary' });
}

// Onay adımı sayfa içindedir ve betiksiz de açılır (details); kapalıyken içeriği görünmez.
function onayAdimi(): HTMLDetailsElement {
  const baslatici = unutBaslatici();
  const kutu = baslatici?.parentElement;
  if (!(kutu instanceof HTMLDetailsElement)) {
    throw new Error('unutma işi details içinde değil');
  }
  return kutu;
}

describe('KullaniciIsleri unut', () => {
  it('ilk hâlde yalnız işi başlatan düğme görünür; onay adımı kapalıdır ve eylem çağrılmamıştır', () => {
    goster(KAYIT);

    const kutu = onayAdimi();
    expect(kutu.open).toBe(false);
    // Sonuç metni, ad alanı ve onay düğmesi kapalı adımın içindedir.
    expect(kutu.contains(screen.getByText(SONUC))).toBe(true);
    expect(kutu.contains(screen.getByLabelText(AD_ONAY_ALANI))).toBe(true);
    expect(kutu.contains(screen.getByRole('button', { name: UNUT_ONAYI }))).toBe(true);
    expect(kullaniciyiUnut).not.toHaveBeenCalled();
  });

  it('başlatıcı onay adımını açar; adım sonucu yazar, ad alanı vardır; gönderim kimliği, kaydın adını ve yazılan adı taşır', async () => {
    vi.mocked(kullaniciyiUnut).mockResolvedValue(BOS_KULLANICI_IS_DURUMU);
    goster(KAYIT);

    await userEvent.click(unutBaslatici() ?? document.body);

    expect(onayAdimi().open).toBe(true);
    expect(screen.getByText(SONUC)).toBeDefined();
    expect(kullaniciyiUnut).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(AD_ONAY_ALANI), 'Ada Yılmaz');
    await userEvent.click(screen.getByRole('button', { name: UNUT_ONAYI }));

    await vi.waitFor(() => {
      expect(kullaniciyiUnut).toHaveBeenCalledTimes(1);
    });
    expect(gonderilen(kullaniciyiUnut)).toEqual({
      id: ID,
      kayitAdi: 'Ada Yılmaz',
      onayAdi: 'Ada Yılmaz',
    });
  });

  it('alan hatası ad alanına bağlıdır, genel hata tek kalıpla görünür; onay adımı açık kalır', async () => {
    vi.mocked(kullaniciyiUnut).mockResolvedValue({
      ...BOS_KULLANICI_IS_DURUMU,
      genelHata: 'Kayıt bulunamadı',
      alanHatalari: { onayAdi: 'Yazdığın ad kişinin görünen adıyla aynı değil' },
    });
    goster(KAYIT);

    await userEvent.click(unutBaslatici() ?? document.body);
    await userEvent.click(screen.getByRole('button', { name: UNUT_ONAYI }));

    const uyarilar = await screen.findAllByRole('alert');
    expect(uyarilar.map((u) => u.textContent)).toEqual([
      'Kayıt bulunamadı',
      'Yazdığın ad kişinin görünen adıyla aynı değil',
    ]);
    const alan = screen.getByLabelText(AD_ONAY_ALANI);
    expect(alan.getAttribute('aria-invalid')).toBe('true');
    expect(alan.getAttribute('aria-describedby')).toBe(uyarilar[1]?.id);
    expect(onayAdimi().open).toBe(true);
  });

  it('unut kuralı olmayan kişi işi görmez', () => {
    goster(KAYIT, kurallar(...ISLER.filter((is) => is !== 'unut')));

    expect(unutBaslatici()).toBeNull();
    expect(screen.queryByLabelText(AD_ONAY_ALANI)).toBeNull();
  });

  it.each([
    ['sistem aktörü', { ...KAYIT, sistemAktoru: true }],
    ['unutulmuş kişi', UNUTULMUS],
    ['görünen adı gelmeyen kayıt', { ...KAYIT, gorunenAd: undefined }],
  ])('%s için iş hiç çizilmez', (_ad, kayit) => {
    goster(kayit);

    expect(unutBaslatici()).toBeNull();
    expect(screen.queryByRole('button', { name: UNUT_ONAYI })).toBeNull();
  });
});

describe('KullaniciIsleri unutulmuş kişi', () => {
  it('öbür işler çizilmez ve kaydın unutulduğu yazar', () => {
    goster(UNUTULMUS);

    expect(screen.getByText('Bu kullanıcı unutuldu; kaydında iş yapılamaz.')).toBeDefined();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryAllByRole('form')).toHaveLength(0);
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
  });

  it('unutulmamış kişide bu yazı yoktur', () => {
    goster(KAYIT);

    expect(screen.queryByText('Bu kullanıcı unutuldu; kaydında iş yapılamaz.')).toBeNull();
  });
});
