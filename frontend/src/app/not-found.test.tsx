import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BulunamadiSayfasi from './not-found';

vi.mock('server-only', () => ({}));

const baglanti = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('next/server', () => ({ connection: baglanti }));

afterEach(cleanup);

describe('bulunamadı sayfası', () => {
  it('istek anında çizilir; başlığı, metni ve ana sayfaya dönen bağlantıyı gösterir', async () => {
    render(await BulunamadiSayfasi());

    expect(baglanti).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('main').id).toBe('ana-icerik');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Sayfa bulunamadı',
    );
    expect(screen.getByText('Aradığınız sayfa yok ya da taşınmış.')).toBeDefined();
    const donus = screen.getByRole('link', { name: 'Ana sayfaya dön' });
    expect(donus.getAttribute('href')).toBe('/');
    donus.focus();
    expect(document.activeElement).toBe(donus);
    expect(document.body.querySelector('[style]')).toBeNull();
  });
});
