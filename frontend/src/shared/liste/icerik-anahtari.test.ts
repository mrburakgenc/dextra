import { describe, expect, it } from 'vitest';
import { icerikAnahtarli } from './icerik-anahtari';

describe('icerikAnahtarli', () => {
  it('aynı içerik iki kez gelince anahtarlar benzersizdir; öğeler aynı sırayla döner', () => {
    const sonuc = icerikAnahtarli(['ad', 'ad', 'telefon'], (kolon) => kolon);

    expect(sonuc.map(({ oge }) => oge)).toEqual(['ad', 'ad', 'telefon']);
    expect(new Set(sonuc.map(({ anahtar }) => anahtar)).size).toBe(3);
  });

  it('alanları birebir aynı iki nesnenin anahtarı ayrıdır', () => {
    const ret = { zaman: 'z', eylem: 'e' };
    const sonuc = icerikAnahtarli([ret, { ...ret }], (oge) => JSON.stringify(oge));

    expect(new Set(sonuc.map(({ anahtar }) => anahtar)).size).toBe(2);
  });

  it('içeriğin kendisi ayırıcı taşısa da anahtarlar çakışmaz', () => {
    const sonuc = icerikAnahtarli(['a', 'a#1', 'a', 'a#1#1'], (oge) => oge);

    expect(new Set(sonuc.map(({ anahtar }) => anahtar)).size).toBe(4);
  });

  it('anahtar içerikten türer: aynı içerik başka konumda da aynı anahtarı alır', () => {
    const [ilk] = icerikAnahtarli(['ad'], (oge) => oge);
    const [, ikinci] = icerikAnahtarli(['telefon', 'ad'], (oge) => oge);

    expect(ikinci?.anahtar).toBe(ilk?.anahtar);
  });
});
