// @vitest-environment node
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

// Köken denetiminin sahibi aracı katmandır (TS-010 Yapı 12): değiştiren her iş Server Action'dır ve
// çatının köken denetiminden geçer. Rota işleyicisi (route handler) o denetimden geçmez; bu yüzden
// src/app altındaki hiçbir rota işleyicisi GET ve HEAD dışında yöntem dışa aktarmaz.

vi.mock('server-only', () => ({}));

const UYGULAMA = fileURLToPath(new URL('.', import.meta.url));
const ROTA_DOSYASI = /^route\.[cm]?[jt]sx?$/;
const YASAK_YONTEMLER = ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
// Bilinen rota işleyicisi; gezilen listede bulunması boş gezmenin sessizce geçmesini önler.
const BILINEN_ROTA = join('oturum-bitti', 'route.ts');

function rotaDosyalari(): string[] {
  return readdirSync(UYGULAMA, { recursive: true, encoding: 'utf8' })
    .filter((yol) => ROTA_DOSYASI.test(yol.split(/[\\/]/).at(-1) ?? ''))
    .map((yol) => join(UYGULAMA, yol));
}

describe('rota işleyicileri', () => {
  it('GET ve HEAD dışında yöntem dışa aktarmaz', async () => {
    const dosyalar = rotaDosyalari();
    const ihlaller: string[] = [];
    for (const dosya of dosyalar) {
      const modul: unknown = await import(dosya);
      const disaAktarilan = typeof modul === 'object' && modul !== null ? Object.keys(modul) : [];
      for (const yontem of YASAK_YONTEMLER.filter((y) => disaAktarilan.includes(y))) {
        ihlaller.push(`${relative(UYGULAMA, dosya)}: ${yontem}`);
      }
    }

    expect(ihlaller).toEqual([]);
    expect(dosyalar.map((dosya) => relative(UYGULAMA, dosya))).toContain(BILINEN_ROTA);
  });
});
