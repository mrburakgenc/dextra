// Deneme anahtarının sayaç satırları (GV-202; KR-018 Seçenek B, AK-5; KU-023): bilinen cihaz kanıtı
// taşıyan anahtar yalnız kanıtın kendi satırına yazılır, hesap ve çift satırlarına dokunmaz.
import { DENEME_SINIRLARI, sayacSatirlari } from './deneme-siniri.js';

describe('sayacSatirlari', () => {
  it('adresli anahtar önce çiftin, sonra hesabın satırını verir', () => {
    expect(sayacSatirlari({ hesap: 'ali', adres: '192.0.2.1' })).toEqual([
      { tur: 'cift', adres: '192.0.2.1' },
      { tur: 'hesap', adres: '' },
    ]);
  });

  it('adressiz anahtar yalnız hesabın satırını verir', () => {
    expect(sayacSatirlari({ hesap: 'ali', adres: null })).toEqual([
      { tur: 'hesap', adres: '' },
    ]);
  });

  it('kanıtlı anahtar yalnız kanıtın satırını verir; hesabın ve çiftin satırı yoktur', () => {
    expect(sayacSatirlari({ hesap: 'ali', kanit: 'kanit-1' })).toEqual([
      { tur: 'kanit', adres: 'kanit-1' },
    ]);
  });
});

describe('DENEME_SINIRLARI', () => {
  it('kanıtın eşiği 15 dakikada 5 denemedir (AK-5)', () => {
    expect(DENEME_SINIRLARI.kanit).toEqual({ enCok: 5, pencereSn: 900 });
  });
});
