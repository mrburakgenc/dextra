import { prometheusMetni } from './prometheus-metni.js';

// Prometheus sergileme biçiminin (metin, sürüm 0.0.4) satır kuralları: yorum satırı ya `# HELP <ad>
// <metin>` ya `# TYPE <ad> <tür>`dür; değer satırı `ad{etiketler} sayı` biçimindedir (etiketler
// isteğe bağlıdır; etiket değeri çift tırnak içindedir, içindeki \ " ve satır sonu kaçırılır).
const AD = '[a-zA-Z_:][a-zA-Z0-9_:]*';
const ETIKET = '[a-zA-Z_][a-zA-Z0-9_]*="(?:[^"\\\\\\n]|\\\\[\\\\"n])*"';
const SAYI = '-?[0-9]+(?:\\.[0-9]+)?(?:e[+-]?[0-9]+)?';
const YARDIM = new RegExp(`^# HELP (${AD}) [^\\n]*$`);
const TUR = new RegExp(`^# TYPE (${AD}) (gauge|counter)$`);
const DEGER = new RegExp(`^(${AD})(?:\\{${ETIKET}(?:,${ETIKET})*\\})? ${SAYI}$`);

describe('prometheusMetni', () => {
  const metin = prometheusMetni([
    {
      ad: 'dextra_sinama_sayi',
      yardim: 'Sınama ölçüsü; ters bölü \\ ve\nsatır sonu kaçırılır',
      tur: 'gauge',
      degerler: [{ deger: 3 }],
    },
    {
      ad: 'dextra_sinama_etiketli_toplam',
      yardim: 'Etiketli sayaç',
      tur: 'counter',
      degerler: [
        { etiketler: { kuyruk: 'a' }, deger: 0 },
        { etiketler: { kuyruk: 'tırnak " ters \\ satır\nsonu', tur: 'b' }, deger: 1.5 },
      ],
    },
    {
      ad: 'dextra_sinama_degersiz',
      yardim: 'Değeri okunamayan ölçü',
      tur: 'gauge',
      degerler: [],
    },
  ]);

  it('metin tam olarak beklenen satırlardır ve satır sonuyla biter', () => {
    expect(metin).toBe(
      [
        '# HELP dextra_sinama_sayi Sınama ölçüsü; ters bölü \\\\ ve\\nsatır sonu kaçırılır',
        '# TYPE dextra_sinama_sayi gauge',
        'dextra_sinama_sayi 3',
        '# HELP dextra_sinama_etiketli_toplam Etiketli sayaç',
        '# TYPE dextra_sinama_etiketli_toplam counter',
        'dextra_sinama_etiketli_toplam{kuyruk="a"} 0',
        'dextra_sinama_etiketli_toplam{kuyruk="tırnak \\" ters \\\\ satır\\nsonu",tur="b"} 1.5',
        '# HELP dextra_sinama_degersiz Değeri okunamayan ölçü',
        '# TYPE dextra_sinama_degersiz gauge',
        '',
      ].join('\n'),
    );
  });

  it('her satır biçime uyar; her ölçünün HELP ve TYPE satırı değer satırlarından öncedir', () => {
    const satirlar = metin.split('\n');
    expect(satirlar.pop()).toBe('');
    const yardimli = new Set<string>();
    const turlu = new Set<string>();
    for (const satir of satirlar) {
      const yardim = YARDIM.exec(satir);
      const tur = TUR.exec(satir);
      const deger = DEGER.exec(satir);
      expect(
        [yardim, tur, deger].filter((e) => e !== null),
        satir,
      ).toHaveLength(1);
      if (yardim?.[1] !== undefined) {
        yardimli.add(yardim[1]);
      } else if (tur?.[1] !== undefined) {
        expect(yardimli.has(tur[1]), satir).toBe(true);
        turlu.add(tur[1]);
      } else if (deger?.[1] !== undefined) {
        expect(turlu.has(deger[1]), satir).toBe(true);
      }
    }
    expect([...yardimli]).toEqual([...turlu]);
  });
});
