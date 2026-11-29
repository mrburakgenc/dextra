// Yetkinin derlenmesinin ölçümü (TS-012 Yapı 7, AK-6; KR-010 Seçim 23'e götürülecek sayılar). Koşturma:
//   pnpm -C backend olcum:yetki-derleme [--kisi 1000] [--uyelik 3] [--grup 200] [--rol 5] [--yetenek 2000]
//                                       [--ornek 200] [--dalga <kişi sayısı>]
// Kapıda koşmaz: test ayarlarının desenlerine (`*.spec.ts`, `*.e2e-spec.ts`) uymaz; Node bu dosyayı tür
// bilgisini atarak doğrudan koşturur. Uygulama, testlerin kullandığı derlemeyle (test/derleme.ts) geçici
// bir klasöre derlenir ve oradan yüklenir; uygulama kodu değişmez, yalnız okunur ve ölçülür.
// Yerel PostgreSQL'de iki geçici veritabanı (asıl, iz) açılır, göçleri uygulanır ve sentetik veri SQL ile
// yazılır; uygulama komut bağlamında (döngüler başlamadan) açılır. Ölçülenler, önbelleği boş yetki
// belleğiyle (YetkiBellegi.al; yetki guard'ının çağırdığı yol, sürümler oturumdan gelir):
// - tek kişi: `--ornek` ayrı kişinin her birinin ilk derlenmesinin süresi (ortanca, yüzde 95) ve attığı
//   sorgu sayısı (pg istemcisinin sorgu çağrıları sayılır);
// - yeniden başlatma dalgası: `--dalga` kişinin art arda ilk isteğinin toplam süresi.
// Isınma için ölçümden önce ayrı bir bellekle 20 derleme yapılır. Sonda geçici veritabanları ve derleme
// klasörü silinir; betik sunucudaki geçici veritabanı sayısını önce ve sonra yazar. Sayılar bu makinenindir:
// çıktı işlemciyi, belleği ve veri boyunu yazar.
import { execFile } from 'node:child_process';
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  randomUUID,
} from 'node:crypto';
import os from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { NestFactory } from '@nestjs/core';
import pg from 'pg';
import type { KisininSatirlari } from '../../src/shared/kimlik/domain/i-yetki-verisi.contract.js';
import type { YetkiBellegi } from '../../src/shared/yetki/infrastructure/yetki-bellegi.js';

type BaglamSecenekleri = NonNullable<
  Parameters<typeof NestFactory.createApplicationContext>[1]
>;

const backendDir = fileURLToPath(new URL('../..', import.meta.url));
const prisma = `${backendDir}node_modules/.bin/prisma`;
const ONEK = 'dextra_test_olcum_';
const ISINMA = 20;

// Yerel modüller ve derlenmiş uygulama çalışma anında yüklenir: tür bilgisi atılarak koşan dosya `.js`
// uzantılı yerel içe aktarmayı çözemez. Türler kaynaktan alınır.
async function yukle<T>(adres: URL): Promise<T> {
  return (await import(adres.href)) as T;
}

const { derle } = await yukle<typeof import('../derleme.js')>(
  new URL('../derleme.ts', import.meta.url),
);
const { localInfrastructure } = await yukle<
  typeof import('../local-infrastructure.js')
>(new URL('../local-infrastructure.ts', import.meta.url));

function sayi(ad: string, deger: string | undefined, varsayilan: number): number {
  const sonuc = deger === undefined ? varsayilan : Number(deger);
  if (!Number.isInteger(sonuc) || sonuc < 1) {
    throw new Error(`--${ad} pozitif tam sayı olmalı`);
  }
  return sonuc;
}

const { values: argumanlar } = parseArgs({
  options: {
    kisi: { type: 'string' },
    uyelik: { type: 'string' },
    grup: { type: 'string' },
    rol: { type: 'string' },
    yetenek: { type: 'string' },
    ornek: { type: 'string' },
    dalga: { type: 'string' },
  },
});
const boy = {
  kisi: sayi('kisi', argumanlar.kisi, 1000),
  uyelik: sayi('uyelik', argumanlar.uyelik, 3),
  grup: sayi('grup', argumanlar.grup, 200),
  rol: sayi('rol', argumanlar.rol, 5),
  yetenek: sayi('yetenek', argumanlar.yetenek, 2000),
};
const ornek = Math.min(sayi('ornek', argumanlar.ornek, 200), boy.kisi);
const dalga = Math.min(sayi('dalga', argumanlar.dalga, boy.kisi), boy.kisi);

async function sunucuda<T extends pg.QueryResultRow>(
  sql: string,
): Promise<T[]> {
  const istemci = new pg.Client({
    connectionString: localInfrastructure.databaseUrl,
  });
  await istemci.connect();
  try {
    return (await istemci.query<T>(sql)).rows;
  } finally {
    await istemci.end();
  }
}

async function geciciVeritabaniSayisi(): Promise<number> {
  const [satir] = await sunucuda<{ sayi: number }>(
    "select count(*)::int as sayi from pg_database where datname like 'dextra\\_test\\_%'",
  );
  return satir?.sayi ?? -1;
}

function adres(ad: string): string {
  const url = new URL(localInfrastructure.databaseUrl);
  url.pathname = `/${ad}`;
  return url.toString();
}

// Sentetik veri: kök grubun altında dörtlü ağaç, rol, kimlik kaynaklarının dört eylemi, kişiler, her
// kişiye `uyelik` üyelik ve (grup, rol) çiftlerine eşit dağılan yetenekler. Üyeliğin grubu ve rolü
// sözde rastgeledir (hashtext; her koşuda aynı); aynı kişide aynı (grup, rol) çıkarsa ikincisi yazılmaz
// (tekil dizin). Yetenekler üç biçimdedir: kişinin kendi kaydı (şartlı, kolon listeli), grubun ve
// altındakilerin kaydı (şartlı) ve bütün kayıtlar. Gerçekleşen kişi başına üyelik sayısını döner.
async function veriYaz(
  url: string,
  kaynaklar: readonly string[],
): Promise<number> {
  const istemci = new pg.Client({ connectionString: url });
  await istemci.connect();
  try {
    const { kisi, uyelik, grup, rol, yetenek } = boy;
    await istemci.query('insert into yetki_surumu (id, sayac) values (1, 0)');
    await istemci.query(
      `insert into rol (id, ad) select md5('rol-' || i)::uuid, 'Rol ' || i from generate_series(1, $1) i`,
      [rol],
    );
    await istemci.query(
      `insert into grup (id, ust_grup_id, ad)
       select md5('grup-' || i)::uuid,
              case when i = 1 then null else md5('grup-' || ((i - 2) / 4 + 1))::uuid end,
              'Grup ' || i
         from generate_series(1, $1) i`,
      [grup],
    );
    await istemci.query(
      `insert into izin (id, kaynak, eylem)
       select md5('izin-' || k || '-' || e)::uuid, k, e
         from unnest($1::text[]) k cross join unnest(array['oku', 'olustur', 'guncelle', 'sil']) e`,
      [kaynaklar],
    );
    await istemci.query(
      `insert into kullanici (id, kullanici_adi, gorunen_ad)
       select md5('kisi-' || i)::uuid, 'kisi' || i, 'Kişi ' || i from generate_series(1, $1) i`,
      [kisi],
    );
    await istemci.query(
      `insert into uyelik (id, kullanici_id, grup_id, rol_id)
       select md5('uyelik-' || i || '-' || j)::uuid, md5('kisi-' || i)::uuid,
              md5('grup-' || (1 + (hashtext('ug-' || i || '-' || j)::bigint + 2147483648) % $3))::uuid,
              md5('rol-' || (1 + (hashtext('ur-' || i || '-' || j)::bigint + 2147483648) % $4))::uuid
         from generate_series(1, $1) i, generate_series(1, $2) j
       on conflict do nothing`,
      [kisi, uyelik, grup, rol],
    );
    await istemci.query(
      `insert into yetenek (id, grup_id, rol_id, izin_id, sart, butun_kayitlar, kolonlar,
                            butun_kolonlar, koken)
       select md5('yetenek-' || n)::uuid,
              md5('grup-' || (1 + ((n - 1) % ($2::int * $3::int)) / $3::int))::uuid,
              md5('rol-' || (1 + ((n - 1) % ($2::int * $3::int)) % $3::int))::uuid,
              case n % 3
                when 0 then md5('izin-Kullanici-oku')::uuid
                when 1 then md5('izin-Grup-oku')::uuid
                else md5('izin-' || ($4::text[])[1 + n % cardinality($4::text[])] || '-' ||
                         (array['oku', 'olustur', 'guncelle', 'sil'])[1 + n % 4])::uuid
              end,
              case n % 3
                when 0 then '[{"alan":"id","islec":"esit","deger":{"yerTutucu":"isteyen"}}]'::jsonb
                when 1 then '[{"alan":"id","islec":"listede","deger":{"yerTutucu":"yetenek_grubu_ve_alti"}}]'::jsonb
              end,
              n % 3 = 2,
              case when n % 3 = 0 then array['id', 'gorunenAd'] end,
              n % 3 <> 0,
              'yonetici'
         from generate_series(1, $1) n`,
      [yetenek, grup, rol, kaynaklar],
    );
    const { rows } = await istemci.query<{ sayi: number }>(
      'select count(*)::int as sayi from uyelik',
    );
    return (rows[0]?.sayi ?? 0) / kisi;
  } finally {
    await istemci.end();
  }
}

// pg istemcisinin sorgu çağrıları; Prisma'nın bağdaştırıcısı sorgularını bu istemciyle atar.
let sorgu = 0;
const istemciPrototipi = pg.Client.prototype as unknown as {
  query: (...args: unknown[]) => unknown;
};
const asilSorgu = istemciPrototipi.query;
istemciPrototipi.query = function (this: unknown, ...args: unknown[]): unknown {
  sorgu += 1;
  return asilSorgu.apply(this, args);
};

function yuzdelik(sirali: readonly number[], oran: number): number {
  return sirali[Math.max(0, Math.ceil(oran * sirali.length) - 1)] ?? NaN;
}

const ms = (deger: number): string => deger.toFixed(2);

const onceSayi = await geciciVeritabaniSayisi();
const ek = randomUUID().replaceAll('-', '').slice(0, 12);
const asilAd = `${ONEK}asil_${ek}`;
const izAd = `${ONEK}iz_${ek}`;
const acilanlar: string[] = [];
let derleme: Awaited<ReturnType<typeof derle>> | undefined;
try {
  derleme = await derle();
  const klasor = derleme.klasor;
  const modul = <T>(yol: string): Promise<T> =>
    yukle<T>(pathToFileURL(join(klasor, yol)));
  for (const ad of [asilAd, izAd]) {
    acilanlar.push(ad);
    await sunucuda(`CREATE DATABASE ${ad}`);
  }
  await promisify(execFile)(prisma, ['migrate', 'deploy'], {
    cwd: backendDir,
    env: { ...process.env, DATABASE_URL: adres(asilAd) },
  });
  await promisify(execFile)(
    prisma,
    ['migrate', 'deploy', '--config', 'prisma.iz.config.ts'],
    { cwd: backendDir, env: { ...process.env, IZ_DATABASE_URL: adres(izAd) } },
  );

  const { KIMLIK_KAYNAKLARI } = await modul<
    typeof import('../../src/features/kimlik/_shared/application/yetki-verisi.js')
  >('features/kimlik/_shared/application/yetki-verisi.js');
  const uyelikOrtalamasi = await veriYaz(adres(asilAd), KIMLIK_KAYNAKLARI);

  // Uygulamanın açılışta istediği ortam (test/e2e-setup.ts ile aynı değişkenler).
  const { OZEL_ANAHTAR_DEGISKENI, ACIK_ANAHTAR_DEGISKENI } = await modul<
    typeof import('../../src/shared/guvenlik/application/belirtec.js')
  >('shared/guvenlik/application/belirtec.js');
  const { ARACI_KATMAN_SIRRI_DEGISKENI } = await modul<
    typeof import('../../src/shared/guvenlik/application/istemci-adresi-imzasi.js')
  >('shared/guvenlik/application/istemci-adresi-imzasi.js');
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  process.env['DATABASE_URL'] = adres(asilAd);
  process.env['IZ_DATABASE_URL'] = adres(izAd);
  process.env[OZEL_ANAHTAR_DEGISKENI] = privateKey;
  process.env[ACIK_ANAHTAR_DEGISKENI] = publicKey;
  process.env[ARACI_KATMAN_SIRRI_DEGISKENI] = randomBytes(32).toString('hex');

  const { AppModule } = await modul<typeof import('../../src/app.module.js')>(
    'app.module.js',
  );
  const { KomutBaglamiModule } = await modul<
    typeof import('../../src/shared/messaging/komut-baglami.module.js')
  >('shared/messaging/komut-baglami.module.js');
  const { YetkiBellegi: Bellek } = await modul<
    typeof import('../../src/shared/yetki/infrastructure/yetki-bellegi.js')
  >('shared/yetki/infrastructure/yetki-bellegi.js');
  const { YETKI_VERISI } = await modul<
    typeof import('../../src/shared/kimlik/domain/i-yetki-verisi.contract.js')
  >('shared/kimlik/domain/i-yetki-verisi.contract.js');
  const { KAYNAK_KATALOGU } = await modul<
    typeof import('../../src/shared/yetki/domain/kaynak-katalogu.js')
  >('shared/yetki/domain/kaynak-katalogu.js');

  // Komut bağlamı: olay ve iz döngüleri başlamaz, ölçüm sırasında başka sorgu atılmaz. Komut
  // bağlamının modülü uygulamayı içe aktaran dinamik modül olarak verilir (komutların kök modülü gibi).
  const secenekler: Pick<BaglamSecenekleri, 'logger'> = {
    logger: ['error', 'warn'],
  };
  const app = await NestFactory.createApplicationContext(
    { module: KomutBaglamiModule, imports: [AppModule] },
    secenekler,
  );
  try {
    const veri = app.get<{
      surumler: (id: string) => Promise<{ kisiSurumu: number; genelSurum: number }>;
      kisininSatirlari: (id: string) => Promise<KisininSatirlari>;
    }>(YETKI_VERISI);
    const katalog = app.get<ConstructorParameters<typeof Bellek>[1]>(
      KAYNAK_KATALOGU,
      { strict: false },
    );
    const bosBellek = (): YetkiBellegi => new Bellek(veri, katalog);
    const kisiler = Array.from({ length: boy.kisi }, (_, i) =>
      md5Kimlik(`kisi-${String(i + 1)}`),
    );
    const surumler = await Promise.all(kisiler.map((id) => veri.surumler(id)));

    const isinma = bosBellek();
    for (let i = 0; i < ISINMA; i += 1) {
      const sira = boy.kisi - 1 - (i % boy.kisi);
      await isinma.al(kisiler[sira] ?? '', surumler[sira] ?? { kisiSurumu: 0, genelSurum: 0 });
    }

    // Tek kişi: kişiler veri boyuna eşit aralıklarla seçilir; her biri boş bellekte ilk kez derlenir.
    const tekBellek = bosBellek();
    const sureler: number[] = [];
    const sorgular: number[] = [];
    const kuralSayilari: number[] = [];
    let derlenmeyen = 0;
    for (let i = 0; i < ornek; i += 1) {
      const sira = Math.floor((i * boy.kisi) / ornek);
      const id = kisiler[sira] ?? '';
      const surum = surumler[sira] ?? { kisiSurumu: 0, genelSurum: 0 };
      sorgu = 0;
      const baslangic = performance.now();
      const yetki = await tekBellek.al(id, surum);
      sureler.push(performance.now() - baslangic);
      sorgular.push(sorgu);
      kuralSayilari.push(yetki.butunKurallar.length);
      derlenmeyen += yetki.derlenmeyenler.length + yetki.bozukYasaklar.length;
    }
    const ortalamaKural =
      kuralSayilari.reduce((a, b) => a + b, 0) / kuralSayilari.length;
    if (Math.min(...sorgular) === 0) {
      throw new Error('Sorgular sayılamadı: Prisma bağdaştırıcısı başka bir pg istemcisi kullanıyor');
    }
    if (derlenmeyen > 0) {
      throw new Error(`${String(derlenmeyen)} yetenek derlenmedi; sentetik veri düzeltilmeli`);
    }
    if (ortalamaKural === 0) {
      throw new Error('Örneklenen kişilere hiç kural düşmedi; ölçüm derlemeyi ölçmez');
    }

    // Yeniden başlatma dalgası: boş bellekte dalga kadar kişinin ilk isteği art arda.
    const dalgaBellegi = bosBellek();
    const dalgaBaslangici = performance.now();
    for (let i = 0; i < dalga; i += 1) {
      await dalgaBellegi.al(kisiler[i] ?? '', surumler[i] ?? { kisiSurumu: 0, genelSurum: 0 });
    }
    const dalgaSuresi = performance.now() - dalgaBaslangici;

    const sirali = [...sureler].sort((a, b) => a - b);
    const [pgSurumu] = await sunucuda<{ server_version: string }>('show server_version');
    const cpu = os.cpus();
    const satirlar = [
      '',
      'Yetki derleme ölçümü (TS-012 Yapı 7)',
      `Makine: ${cpu[0]?.model ?? '?'} × ${String(cpu.length)} çekirdek, ${(os.totalmem() / 2 ** 30).toFixed(0)} GiB bellek, ${os.platform()} ${os.release()} ${os.arch()}, Node ${process.version}, PostgreSQL ${pgSurumu?.server_version ?? '?'} (yerel)`,
      `Veri boyu: ${String(boy.kisi)} kişi, kişi başına ${String(boy.uyelik)} üyelik istendi (${uyelikOrtalamasi.toFixed(2)} yazıldı), ${String(boy.grup)} grup, ${String(boy.rol)} rol, ${String(boy.yetenek)} yetenek; örneklenen kişi başına ortalama ${ortalamaKural.toFixed(1)} kural`,
      `Örnek: ${String(ornek)} kişi (tek kişi), dalga: ${String(dalga)} kişi; ısınma: ${String(ISINMA)} derleme`,
      '',
      '| kişi | üyelik/kişi | grup | yetenek | kural/kişi (ort.) | tek kişi ortanca (ms) | tek kişi %95 (ms) | sorgu/kişi | dalga (kişi) | dalga toplam (ms) | dalga kişi başına (ms) |',
      '|---|---|---|---|---|---|---|---|---|---|---|',
      `| ${String(boy.kisi)} | ${uyelikOrtalamasi.toFixed(2)} | ${String(boy.grup)} | ${String(boy.yetenek)} | ${ortalamaKural.toFixed(1)} | ${ms(yuzdelik(sirali, 0.5))} | ${ms(yuzdelik(sirali, 0.95))} | ${String(Math.min(...sorgular))}–${String(Math.max(...sorgular))} | ${String(dalga)} | ${ms(dalgaSuresi)} | ${ms(dalgaSuresi / dalga)} |`,
      '',
    ];
    process.stdout.write(satirlar.join('\n'));
  } finally {
    await app.close();
  }
} catch (hata) {
  process.stderr.write(
    `Ölçüm başarısız: ${hata instanceof Error ? hata.message : String(hata)}\n`,
  );
  process.exitCode = 1;
} finally {
  for (const ad of acilanlar) {
    await sunucuda(`DROP DATABASE IF EXISTS ${ad} WITH (FORCE)`);
  }
  await derleme?.sil();
  process.stdout.write(
    `Geçici veritabanı sayısı: önce ${String(onceSayi)}, sonra ${String(await geciciVeritabaniSayisi())}\n`,
  );
}

// Sentetik verinin kimlikleri SQL'deki md5(...)::uuid ile aynı biçimde üretilir.
function md5Kimlik(metin: string): string {
  const ozet = createHash('md5').update(metin).digest('hex');
  return `${ozet.slice(0, 8)}-${ozet.slice(8, 12)}-${ozet.slice(12, 16)}-${ozet.slice(16, 20)}-${ozet.slice(20)}`;
}
