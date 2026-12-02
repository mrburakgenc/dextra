import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import GirisSayfasi from './page';

vi.mock('../../../features/kimlik/oturum/eylemler', () => ({ girisYap: vi.fn() }));

afterEach(cleanup);

const NOT = 'Parolan değişti; yeniden gir';

async function sayfa(arama: Record<string, string | string[] | undefined>) {
  render(await GirisSayfasi({ searchParams: Promise.resolve(arama) }));
}

describe('GirisSayfasi parola notu', () => {
  it('?parola=degisti ile not görünür ve formun yanında durur', async () => {
    await sayfa({ parola: 'degisti' });

    expect(screen.getByRole('status').textContent).toBe(NOT);
    expect(screen.getByLabelText('Kullanıcı adı')).toBeDefined();
  });

  it.each([
    ['sorgu yok', {}],
    ['başka değer', { parola: 'baska' }],
    ['büyük harfli değer', { parola: 'DEGISTI' }],
    ['boş değer', { parola: '' }],
    ['birden çok değer', { parola: ['degisti', 'degisti'] }],
  ])('%s iken not görünmez', async (_ad, arama) => {
    await sayfa(arama);

    expect(screen.queryByText(NOT)).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('sorgudaki metin ekrana yazılmaz', async () => {
    await sayfa({ parola: '<b>sahte ileti</b>', not: 'sahte ileti' });

    expect(document.body.textContent).not.toContain('sahte ileti');
  });
});

const CIKIS_ILETISI =
  'Sunucudaki oturumun kapatılamadı; başka bir cihazdan Oturumlar sayfasında kapatabilirsin';

describe('GirisSayfasi çıkış iletisi (KR-021)', () => {
  it('?cikis=kapatilamadi ile ileti hata olarak duyurulur ve form yanında durur', async () => {
    await sayfa({ cikis: 'kapatilamadi' });

    expect(screen.getByRole('alert').textContent).toBe(CIKIS_ILETISI);
    expect(screen.getByLabelText('Kullanıcı adı')).toBeDefined();
  });

  it.each([
    ['sorgu yok', {}],
    ['başka değer', { cikis: 'baska' }],
    ['birden çok değer', { cikis: ['kapatilamadi', 'kapatilamadi'] }],
  ])('%s iken ileti görünmez', async (_ad, arama) => {
    await sayfa(arama);

    expect(screen.queryByText(CIKIS_ILETISI)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('çıkış sorgusundaki metin ekrana yazılmaz', async () => {
    await sayfa({ cikis: '<b>sahte ileti</b>' });

    expect(document.body.textContent).not.toContain('sahte ileti');
  });
});
