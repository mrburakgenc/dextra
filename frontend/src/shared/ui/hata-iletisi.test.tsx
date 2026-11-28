import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AlanHatasi, GenelHata } from './hata-iletisi';

afterEach(() => {
  cleanup();
});

describe('GenelHata', () => {
  it('iletiyi ekran okuyucuya duyurulacak biçimde çizer', () => {
    render(<GenelHata ileti="Kayıt bulunamadı" />);

    expect(screen.getByRole('alert').textContent).toBe('Kayıt bulunamadı');
  });

  it('ileti yokken hiçbir şey çizmez', () => {
    const { container } = render(<GenelHata ileti={null} />);

    expect(container.childElementCount).toBe(0);
  });
});

describe('AlanHatasi', () => {
  it('verilen kimliği taşır ve iletiyi ekran okuyucuya duyurulacak biçimde çizer', () => {
    render(<AlanHatasi kimlik="ad-hata" ileti="Ad boş olamaz" />);

    const hata = screen.getByRole('alert');
    expect(hata.id).toBe('ad-hata');
    expect(hata.textContent).toBe('Ad boş olamaz');
  });

  it('ileti yokken hiçbir şey çizmez', () => {
    const { container } = render(<AlanHatasi kimlik="ad-hata" ileti={undefined} />);

    expect(container.childElementCount).toBe(0);
  });
});
