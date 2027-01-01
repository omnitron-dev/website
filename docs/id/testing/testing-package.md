---
sidebar_position: 2
id: "id/testing/testing-package"
slug: "/id/docs/testing/testing-package"
title: "Paket @omnitron-dev/testing"
description: "Utilitas pengujian lintas-runtime — helper asinkron, adaptor runtime, tipe mock."
locale: "id"
canonicalId: "testing/testing-package"
canonicalSha256: "679bcfcc3f9f0159"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Helper pengujian lintas-runtime. Sumber pengujian yang sama berjalan di
**Vitest** (Node), **`bun:test`** (`bun test` di Bun), dan **Deno test**.
Menyediakan primitif mock bertipe, helper asinkron, deteksi runtime, serta
perekat pengujian khusus Titan.

Diverifikasi terhadap `packages/testing/src/`.

## Isi paket {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Helper Promise + timer + event untuk pengujian
- `docker/` — Helper untuk menjalankan Postgres / Redis dalam pengujian
- `helpers/` — Helper pengujian umum
- `performance/` — Utilitas benchmark & latensi
- `runtime/` — Adaptor runtime (Node/Vitest, Bun, Deno)
- `titan/` — Utilitas pengujian khusus Titan (Application, override DI)
- `env.ts` — Helper lingkungan pengujian
- `errors.ts` — Helper pencocokan error
- `globals.d.ts` — Global Vitest / Jest (tanpa impor)
:::

## Deteksi runtime {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Alur kode pengujian yang sama berjalan tanpa perubahan di Node (melalui Vitest), Bun (melalui
`bun:test`), dan Deno (melalui `Deno.test`) untuk `describe`, `it`, `test`,
`expect`, keempat hook, dan mocking inti `vi` (`fn`, `spyOn`,
`isMockFunction`, dan metode timer) — ditegakkan oleh pengujian permukaan adaptor
paket di ketiga runtime tersebut. (API lanjutan khusus Vitest seperti
mocking modul tetap spesifik untuk Node/Vitest.)

**Catatan penting fake timer:** `fakeTimers` berfungsi di Node/Vitest dan Deno
(`FakeTime`), tetapi di **Bun** `fakeTimers` mendelegasikan ke `timerUtils` dan bertindak sebagai
no-op senyap pada `v0.4.45` (periksa `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Ekspor runtime root juga mencakup `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers`, serta subjalur adaptor langsung `./runtime/vitest`,
`./runtime/node`, `./runtime/bun`, dan `./runtime/deno`.

## Fungsi mock bertipe {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` mempertahankan tipe `T` sehingga `mock.calls[0]` adalah
tuple parameter yang disimpulkan, bukan `any[]`.

## Helper asinkron — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Juga diekspor ulang dari root paket.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Melakukan polling hingga predikat bernilai benar, atau melempar error saat batas waktu tercapai:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Nilai default: batas waktu 5 dtk, interval 50 mdtk, pesan `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` adalah pemeriksaan yang sama dengan
argumen posisional.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Menunggu beberapa event pada emitter secara bersamaan, melakukan resolve dengan
payload-nya sesuai urutan yang diminta (serta membersihkan semua timer dan listener
yang tersisa melalui `EventListenerTracker` di blok `finally` saat timeout atau kegagalan
registrasi):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` dan `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` mencatat setiap payload untuk satu event dan mengembalikan
`{ events, clear }`. `EventCollector` melakukan hal yang sama untuk beberapa event
dan menambahkan asersi:

```typescript
import { EventCollector, createEventSpy } from '@omnitron-dev/testing';

const spy = createEventSpy(bus, 'user.created');
await service.invite({ email: 'a@b.c' });
expect(spy.events).toHaveLength(1);

const collector = new EventCollector(bus);
collector.collect('user.created').collect('user.deleted');
// …
collector.assertEmitted('user.created', 1);
collector.assertNotEmitted('user.deleted');
collector.stop();
```

### `EventListenerTracker` {#eventlistenertracker}

Mendaftarkan listener dan menghapus semuanya dalam satu panggilan — penyebab umum
suite pengujian yang bocor adalah listener yang tidak pernah dilepas:

```typescript
const tracker = new EventListenerTracker();
tracker.on(emitter, 'data', handler);
afterEach(() => tracker.cleanup());
```

### `flushPromises()` {#flushpromises}

```typescript
import { flushPromises } from '@omnitron-dev/testing';

doSomethingThatScheduledMicrotasks();
await flushPromises();             // microtask queue drained
expect(someState).toBe(/* … */);
```

### `withTimeout(promise, ms, errorMessage?)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000, 'timed out waiting for job'); // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` adalah `{ retries?, delay?, backoff?, onRetry? }`. `retries`
memiliki nilai default 3, sehingga pemanggilan yang meneruskan kunci yang tidak dikenali tetap berjalan tiga
kali dan tampak seperti berhasil — halaman ini sebelumnya mendokumentasikan
`{ attempts: 3 }`, yang sama sekali tidak dibaca.

`onRetry(error, attempt)` dijalankan di antara percobaan, yang merupakan hook untuk digunakan ketika
pengujian yang tidak stabil (flaky) perlu menjelaskan MENGAPA ia mencoba ulang daripada sekadar menyatakan berhasil.

### `createDeferred()` / `defer()` — promise yang di-resolve dari luar {#createdeferred--defer--a-promise-resolved-from-outside}

Dua bentuk dari gagasan yang sama, dan perbedaannya terletak pada nilai yang Anda dapatkan kembali:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` mengembalikan `Deferred<T>` polos — `{ promise, resolve, reject }`, tanpa
kelas. `createDeferred()` mengembalikan `DeferredPromise<T>`, yang menambahkan satu hal:
getter `isSettled`.

Itulah keseluruhan perbedaannya, dan perlu dinyatakan dengan jelas karena
tebakan yang paling umum keliru. Pemanggilan `resolve` kedua diabaikan oleh KEDUANYA — itu adalah
semantik Promise biasa, bukan sesuatu yang ditambahkan oleh kelas tersebut. Hal yang ditambahkan kelas ini
adalah kemampuan untuk MENANYAKAN apakah promise telah settled tanpa melakukan `await`,
yang dibutuhkan pengujian saat harus memastikan bahwa sesuatu BELUM terjadi.

Gunakan `defer()` kecuali Anda perlu menjawab pertanyaan tersebut.

Keduanya adalah solusi yang tepat ketika pengujian harus menunggu sesuatu yang
disinyalkan oleh callback, dan solusi yang salah ketika suatu kondisi cukup di-poll —
`waitFor` hadir untuk kebutuhan tersebut dan tidak meninggalkan promise menggantung jika event
tidak pernah tiba.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Mengumpulkan emisi dari satu event hingga `condition(events)` mengembalikan true, lalu
melakukan resolve dengan hasil tersebut. `waitForEvents` di atas menunggu satu dari MASING-MASING event bernama;
fungsi ini menunggu sebanyak yang diminta `condition` untuk SATU event.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Memajukan waktu secara deterministik alih-alih melakukan sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; perhatikan bahwa `setInterval` diemulasikan melalui `setTimeout` rekursif).

## Error — `errors.ts` {#errors--errorsts}

Paket ini mengekspor kelas error-nya sendiri:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` dilempar oleh helper wait, timeout, dan event;
`NotFoundError` dilempar oleh `PerfTimer.measure`; dan `RetryError` adalah
kelas error yang diekspor untuk digunakan oleh konsumen (`retry()` melempar ulang error mentah terakhir
yang dilempar oleh `fn` alih-alih membungkusnya dalam `RetryError`).

Untuk memastikan bahwa sebuah panggilan melakukan reject, gunakan `assertRejects` dari
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Selalu teruskan string yang diharapkan, RegExp, atau konstruktor error sebagai argumen
kedua (menghilangkan `expectedError` memiliki bug di `v0.4.45` di mana error asersi
dari promise yang ter-resolve tertangkap dan ditelan).

## Helper umum — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import {
  createTempDir,
  cleanupTempDir,
  suppressConsole,
  withFixture,
  verifyFiniteTraces,
  readTraceBounds,
  recordTraceReceipt,
} from '@omnitron-dev/testing/helpers';

const dir = createTempDir();             // synchronous (returns path)
afterEach(() => cleanupTempDir(dir));    // synchronous

const restore = suppressConsole();       // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Untuk pengujian state-machine secara menyeluruh, `verifyFiniteTraces(model, subject, bounds)`
mengeksplorasi jejak aksi berbatas terhadap `FiniteTraceModel` (`readTraceBounds()`
membaca batas lingkungan) dan `recordTraceReceipt(report)` menulis tanda terima
jejak yang dapat diverifikasi.

## Integrasi khusus Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Membangun container dengan modul, provider, dan mock Anda, serta dapat
membuat `Application` darinya:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects `IModule` instances (e.g. `new AppModule()`), not bare
    // `@Module` class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
      mocks: [{ token: CLOCK_TOKEN, mock: fixedClock, spy: true }],
      config: { name: 'test-app' },
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('invites a user', async () => {
    const users = mod.getContainer().resolve(UsersService);
    await users.invite({ email: 'a@b.c' });
  });
});
```

`TestModule` juga mengekspos `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()`, dan `restore()`.

:::warning{title="`TestModule.createApplication()` pada `v0.4.45`"}
`createApplication()` **tidak** menjalankan aplikasi, dan pada `v0.4.45` fungsi ini
mencoba menetapkan ulang properti `container` milik `Application` yang hanya memiliki getter (melempar
`TypeError: Cannot set property container of #<Application> which has only a getter`
dalam mode ketat ESM). Gunakan `createTestModule` khusus untuk pengujian tingkat container melalui
`mod.getContainer()`, dan gunakan `Application.create({ modules, providers, disableGracefulShutdown: true })`
ketika pengujian membutuhkan siklus hidup `Application` secara penuh.
:::

`testModule()` adalah hal yang sama dengan fluent builder (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Pembungkus yang lebih tipis ketika Anda menginginkan Application itu sendiri (juga mengekspos
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()`, dan `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Perhatikan dua catatan penting `v0.4.45` pada `TestApplication`: `bootstrap()` meneruskan
`gracefulShutdown: false` (yang diabaikan `Application` dan digantikan oleh
`disableGracefulShutdown` / `processHandlers`), dan `override()` menyentuh
map `container.bindings` yang tidak ada (`TypeError`); teruskan override melalui
`Application.create({ modules, providers })` sebagai gantinya.

### Fixture {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData`, dan `TestTiming` adalah fixture siap pakai untuk bentuk-bentuk
umum — lihat `packages/testing/src/titan/test-fixtures.ts`.

### Pengujian database, mock, dan harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` juga mengekspor helper tingkat lebih tinggi untuk database,
mock layanan inti, suite manajer proses, dan inspeksi container DI:

| Area | Ekspor |
| --- | --- |
| **Pengujian database** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock layanan** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Manajer proses** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harness & asersi DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **DI Nexus & utilitas container** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Tabrakan nama dengan `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` mengekspor ulang `waitFor(condition, timeout?, interval?)` milik Nexus sendiri
(argumen posisional, melempar `Error` biasa) dan `createDeferred()` (`{ promise, resolve, reject }` polos
tanpa `isSettled`), yang berbeda dari
`waitFor` berbasis `WaitOptions` dan `createDeferred` yang mengembalikan `DeferredPromise`
yang diekspor dari `@omnitron-dev/testing` dan `@omnitron-dev/testing/async`.
:::

Lihat [Pola integrasi](./integration.md#database-integration) untuk contoh konkret
`DatabaseTestingModule.forTest` dan `withTestDatabase`.

## Helper Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Gunakan helper database dan Redis ketika pengujian integrasi membutuhkan layanan nyata. Setiap factory mengembalikan `DockerContainer` dengan port yang ditetapkan dan metode `cleanup()`.

```typescript
import { RedisTestManager, DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let redis: DockerContainer;
let postgres: DockerContainer;

beforeAll(async () => {
  redis = await RedisTestManager.createRedisContainer({ port: 'auto' });
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await redis.cleanup();
  await postgres.cleanup();
});
```

Dengan `port: 'auto'`, baca port loopback yang ditetapkan dari `container.ports.get(6379)`. Probe kesiapan PostgreSQL dan MySQL menggunakan TCP sehingga socket inisialisasi sementara tidak dapat menandai database sebagai siap. `waitFor` kustom yang menentukan `port` dan `healthcheck` sekaligus akan menunggu kedua kondisi tersebut.

Pilih nama yang berbeda untuk pengujian paralel. Tabrakan nama akan gagal sebelum helper dapat menyentuh container yang sudah ada. Pembersihan menargetkan ID Docker yang dibuat oleh manager. Anda dapat melampirkan pengujian ke jaringan yang sudah ada berdasarkan namanya. Jaringan tersebut tetap dimiliki oleh pemiliknya.

Di repositori Omnitron, `pnpm test:ci` memulai proyek Compose khusus, menjalankan suite workspace, dan menghapus sumber daya pengujian proyek tersebut. Kegagalan startup, suite, atau teardown mengembalikan status keluar bukan nol. Saat menjalankan dua suite pada host yang sama, tetapkan port pengujian yang berbeda seperti yang dijelaskan dalam file Compose root.

`RedisTestManager` juga membangun topologi multi-node — `createRedisCluster()`, `createRedisSentinel()`, serta helper siklus hidup terkelola `withRedis`, `withRedisCluster`, `withRedisSentinel` — sementara `DatabaseTestManager` juga menyediakan `createMySQLContainer`, `createMariaDBContainer`, `withPostgres`, dan `withMySQL`, dan `DockerTestManager` (`withContainer`, dll.) adalah driver tingkat lebih rendah yang mereka gunakan bersama.

Untuk perintah container, teruskan sebuah array guna mempertahankan argumen literal, termasuk string kosong: `command: ['redis-server', '--save', '']`. Sebuah string sengaja dijalankan melalui `sh -c`; jangan pernah menginterpolasi nilai yang tidak tepercaya ke dalam bentuk tersebut. Startup Docker berjalan secara asinkron sehingga satu node tidak dapat memblokir pemeriksaan kesiapan node lainnya. Jika pembuatan cluster gagal, helper akan menunggu setiap pembuatan yang dicoba, membersihkan semua node yang dikembalikan, dan menghapus jaringannya sendiri. Kegagalan startup dan pembersihan tetap terlihat secara bersamaan.

## Helper Performa — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Persentil dari eksekusi berulang adalah metrik yang berguna di sini: satu pengukuran wall-clock yang dibandingkan dengan batas milidetik tetap lebih mengukur mesin daripada kodenya. `MemoryLeakDetector` (`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`) melacak pertumbuhan heap di seluruh iterasi (jalankan Node dengan `--expose-gc` untuk pembacaan yang akurat).

## Helper Env — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Endpoint bersama untuk stack pengujian. Port sengaja dibuat berbeda dari nilai default agar eksekusi pengujian tidak dapat menjangkau Redis atau Postgres milik pengembang sendiri:

```typescript
import {
  TEST_REDIS_URL,      // redis://localhost:16379
  TEST_POSTGRES_URL,   // postgresql://test:test@localhost:15432/test
  testRedisUrl,
  testPostgresUrl,
} from '@omnitron-dev/testing/env';

const url = testRedisUrl(5);            // …:16379/5
const dbUrl = testPostgresUrl('other'); // …:15432/other
```

Setiap nilai dapat ditimpa melalui variabel lingkungan yang sesuai (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB` — masing-masing juga diekspor sebagai konstanta dari `@omnitron-dev/testing/env`).

Gunakan `TEST_POSTGRES_URL` bersama dalam pengujian database alih-alih mengulang port tetap. `TEST_POSTGRES_URL` eksplisit diprioritaskan; variabel CI `TEST_DATABASE_URL` yang sudah ada tetap diterima oleh resolver bersama. `testPostgresUrl(name)` hanya mengubah nama database dan mempertahankan server, kredensial, serta opsi kueri yang dipilih. Probe integrasi PostgreSQL Omnitron akan menggagalkan CI ketika layanan pengujian tersebut tidak tersedia. Eksekusi lokal melaporkan suite yang terdampak sebagai dilewati dan menjelaskan cara memulai infrastruktur pengujian.

Pengujian workspace menggunakan mode lingkungan ketat Turbo. Pengaturan `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME`, dan `USE_MOCK_REDIS` yang dideklarasikan menjangkau proses pengujian dan memengaruhi cache key-nya. Pengaturan koneksi Docker dan direktori sementara diteruskan secara eksplisit. Oleh karena itu, port pengujian kustom memilih endpoint yang sama dalam pengujian paket langsung maupun dalam perintah workspace penuh.

## Baseline konfigurasi Vitest {#vitest-configuration-baseline}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment:   'node',
    setupFiles:    ['./test/setup.ts'],
    include:       ['src/**/*.test.ts', 'test/**/*.test.ts'],
    coverage:      { reporter: ['text', 'html', 'lcov'] },
    pool:          'forks',          // crash isolation
    maxWorkers:    2,               // bounded concurrency
    testTimeout:   10_000,
    hookTimeout:   30_000,
    globals:       false,             // explicit imports; set `true` in suites using `loadRuntimeAdapter()`
  },
});
```

> **Catatan untuk `loadRuntimeAdapter()`:** Adapter runtime Node membaca
> `global.describe`, `global.test`, `global.it`, `global.expect`, dan
> `global.vi`. Suite yang memanggil `loadRuntimeAdapter()` harus mengaktifkan
> `globals: true` di konfigurasi Vitest-nya (atau menggunakan impor Vitest eksplisit di
> suite khusus Node).

Ketika pengujian mengaktifkan globals, deklarasikan `"types": ["node", "vitest/globals"]` dalam konfigurasi TypeScript-nya. Resolusi paket mendukung tata letak dependensi hoisted maupun terisolasi; penyertaan `node_modules/vitest/globals.d.ts` secara eksplisit mengasumsikan satu tata letak saja. Omnitron membagikan opsi ini melalui `tsconfig.vitest.json`. Pisahkan `tsBuildInfoFile` pengujian dari cache build agar pemeriksaan inkremental tidak dapat menggunakan kembali diagnostik dari himpunan file yang berbeda.

## Pengujian lintas runtime — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Jalankan dengan:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Sumber yang sama, tiga runtime, asersi yang identik.

## Praktik terbaik {#best-practices}

- **Gunakan `createTestModule` (atau `TestApplication`)** untuk pengujian apa pun yang
  menyentuh beberapa modul — ini menghubungkan DI nyata dan melakukan teardown dengan bersih melalui `cleanup()`.
- **Lakukan override pada batas luar**, bukan di tengah. Lakukan override pada
  mailer (batas eksternal), jangan meng-override layanan internal.
- **Pilih helper database yang tepat:** `createTestDatabase({ forceSqlite: true })`
  atau `withTestDatabase` untuk pengujian SQLite yang cepat; `DatabaseTestingModule.forTest`
  terhadap `TEST_POSTGRES_URL` atau `DatabaseTestManager.createPostgresContainer`
  ketika perilaku bergantung pada semantik Postgres nyata (RLS, advisory lock, jsonb).
- **`waitForEvents` / `createEventSpy`** untuk asersi event; hindari `setTimeout`.
- **Gunakan `assertRejects` (`@omnitron-dev/testing/helpers`) atau `assertThrows`
  (`@omnitron-dev/testing/titan`)** alih-alih `try/catch + expect.fail` —
  lebih mudah dibaca, menangkap lebih banyak informasi.

## Anti-pola {#anti-patterns}

- **Menunggu promise selesai dengan sleep.** Gunakan `flushPromises`, `waitFor`, atau
  `waitForCondition`.
- **`Application` yang dibagikan di seluruh pengujian** tanpa reset yang tepat.
  State DI yang termutasi akan bocor.
- **Jaringan nyata dalam pengujian unit.** Gunakan mock; simpan jaringan nyata untuk
  pengujian integrasi / E2E.
- **Pengujian yang bergantung pada urutan.** Vitest menjalankan secara paralel;
  pengujian yang bergantung pada urutan adalah sumber flake di masa depan.

## Lihat juga {#see-also}

- [Ringkasan pengujian](./index.md) — piramida pengujian + kapan menggunakan apa
- [Pola integrasi](./integration.md) — `createTestModule` dan resep database
- [Pengujian lintas runtime](./cross-runtime.md) — Node + Bun + Deno
- [Pengujian komponen React](./react.md) — pola `TestNetronProvider`
- [common — helper promise](../utilities/common.md#promise-helpers) — blok penyusun yang digunakan oleh `testing`
