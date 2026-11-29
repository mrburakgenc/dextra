// Arka yüzün dinlediği adres (GV-193; TS-011 "Yapı" C 7; AK-6). Koşturma:
//   cd backend && node node_modules/vitest/vitest.mjs run --config ./vitest.config.e2e.ts test/dinlenen-adres.e2e-spec.ts
// Derlenmiş uygulama alt süreç olarak başlatılır (test/derleme.ts) ve sağlık ucu iki geri döngü
// adresinden çağrılır: 127.0.0.1 (IPv4) ve ::1 (IPv6). Bütün arayüzleri dinleyen süreç ikisinden de
// cevap verir; yalnız 127.0.0.1'i dinleyen süreç ::1'den gelen bağlantıyı almaz.
import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { type AddressInfo, createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as uyu } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { type Derleme, derle } from './derleme.js';
import { type AppDatabases, createAppDatabases } from './test-database.js';

const backendDir = fileURLToPath(new URL('..', import.meta.url));

let derleme: Derleme;
let databases: AppDatabases;
let surec: ChildProcess | undefined;

// Bu makinede o an iki geri döngü adresinde de boş olan bir kapı numarası.
async function bosPort(): Promise<number> {
  const s = createServer();
  s.listen(0);
  await once(s, 'listening');
  const { port } = s.address() as AddressInfo;
  s.close();
  await once(s, 'close');
  return port;
}

// Sağlık ucunun durum kodu; bağlantı kurulamazsa null.
async function saglik(adres: string, port: number): Promise<number | null> {
  return fetch(`http://${adres}:${String(port)}/health`).then(
    (cevap) => cevap.status,
    () => null,
  );
}

// Uygulamayı başlatır ve 127.0.0.1'den cevap verene kadar bekler; açılamazsa çıktıyla hata atar.
async function baslat(dinlenenAdres: string | undefined): Promise<number> {
  const port = await bosPort();
  const ortam: Record<string, string | undefined> = {
    ...process.env,
    DATABASE_URL: databases.asil.url,
    IZ_DATABASE_URL: databases.iz.url,
    PORT: String(port),
  };
  Reflect.deleteProperty(ortam, 'DINLENEN_ADRES');
  if (dinlenenAdres !== undefined) {
    ortam['DINLENEN_ADRES'] = dinlenenAdres;
  }
  const calisan = spawn(process.execPath, [join(derleme.klasor, 'main.js')], {
    cwd: backendDir,
    env: ortam,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  surec = calisan;
  let cikti = '';
  calisan.stdout.on('data', (parca: Buffer) => (cikti += parca.toString()));
  calisan.stderr.on('data', (parca: Buffer) => (cikti += parca.toString()));
  const son = Date.now() + 15_000;
  while (calisan.exitCode === null && Date.now() < son) {
    if ((await saglik('127.0.0.1', port)) === 200) {
      return port;
    }
    await uyu(50);
  }
  throw new Error(`uygulama açılmadı:\n${cikti}`);
}

async function kapat(): Promise<void> {
  if (surec?.exitCode === null && surec.signalCode === null) {
    const cikis = once(surec, 'exit');
    surec.kill('SIGTERM');
    await cikis;
  }
  surec = undefined;
}

beforeAll(async () => {
  databases = await createAppDatabases({ migrations: true });
  derleme = await derle();
}, 120_000);

afterAll(async () => {
  await kapat();
  await (derleme as Derleme | undefined)?.sil();
  await (databases as AppDatabases | undefined)?.drop();
});

afterEach(kapat);

it('DINLENEN_ADRES verilmeyince bütün arayüzler dinlenir: 127.0.0.1 ve ::1 cevap verir', async () => {
  const port = await baslat(undefined);

  expect(await saglik('127.0.0.1', port)).toBe(200);
  expect(await saglik('[::1]', port)).toBe(200);
}, 30_000);

it('DINLENEN_ADRES=127.0.0.1 ile açılan arka yüz o adresten cevap verir, ::1 dinlenmez', async () => {
  const port = await baslat('127.0.0.1');

  expect(await saglik('127.0.0.1', port)).toBe(200);
  expect(await saglik('[::1]', port)).toBeNull();
}, 30_000);
