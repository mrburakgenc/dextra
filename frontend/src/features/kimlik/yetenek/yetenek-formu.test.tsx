import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { YetkiSaglayici } from '../../../shared/yetki/yetki-saglayici';
import { YetenekYenileFormu } from './yetenek-formu';

vi.mock('server-only', () => ({}));
vi.mock('./yetenek-eylemleri', () => ({ yetenekYaz: vi.fn(), yetenekYenile: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('YetenekYenileFormu saklı kolonlar', () => {
  it('aynı kolon adı iki kez geçen liste üç gizli girdiyle aynı sırada gider; aynı anahtar uyarısı çıkmaz', () => {
    const hata = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    render(
      <YetkiSaglayici kurallar={[]}>
        <YetenekYenileFormu
          id="y1"
          giremez={undefined}
          oncelik={undefined}
          baslangic={{
            sart: [],
            butunKayitlar: true,
            butunBirimler: false,
            kolonlar: '',
            sakliKolonlar: ['ad', 'ad', 'telefon'],
            butunKolonlar: false,
          }}
        />
      </YetkiSaglayici>,
    );

    const form = screen.getByRole('form', { name: 'Yenile' });
    const girdiler = Array.from(form.querySelectorAll('input[type="hidden"][name="sakliKolon"]'));
    expect(girdiler.map((girdi) => girdi.getAttribute('value'))).toEqual(['ad', 'ad', 'telefon']);
    expect(hata).not.toHaveBeenCalled();
  });
});
