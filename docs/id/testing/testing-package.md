---
sidebar_position: 2
id: "id/testing/testing-package"
slug: "/id/docs/testing/testing-package"
title: "Paket @omnitron-dev/testing"
description: "Utilitas pengujian lintas-runtime — helper asinkron, adaptor runtime, dan tipe mock."
locale: "id"
canonicalId: "testing/testing-package"
canonicalSha256: "a2eb9e139f8e3ffd"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Helper pengujian lintas-runtime. Sumber pengujian yang sama berjalan di
**Vitest** (Node), **`bun:test`** (`bun test` di Bun), dan **Deno test**.
Menyediakan primitif mock bertipe, helper asinkron, deteksi runtime, dan
penghubung pengujian khusus Titan.

Diverifikasi terhadap `packages/testing/src/`.

## Apa saja di dalamnya {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Helper Promise + timer + event untuk pengujian
- `docker/` — Helper untuk menjalankan Postgres / Redis dalam pengujian
- `helpers/` — Helper pengujian umum
- `performance/` — Utilitas benchmark & latensi
- `runtime/` — Adaptor runtime (Node/Vitest, Bun, Deno)
- `titan/` — Utilitas pengujian khusus Titan (Application, override DI)
- `env.ts` — Helper environment pengujian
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

Jalur kode pengujian yang sama berjalan tanpa perubahan di Node (melalui Vitest), Bun (melalui
`bun:test`), dan Deno (melalui `Deno.test`) untuk `describe`, `it`, `test`,
`expect`, keempat hook, dan mocking `vi` inti (`fn`, `spyOn`,
`isMockFunction`, dan metode timer) — yang ditegakkan oleh pengujian permukaan
adaptor paket di ketiga runtime. (API lanjutan khusus Vitest seperti
module mocking tetap khusus untuk Node/Vitest.)

**Catatan penting fake timer:** `adapter.fakeTimers` / `adapter.vi` berfungsi di
Node/Vitest dan Deno (`FakeTime`), tetapi di **Bun** ini didelegasikan ke `timerUtils`
dan bertindak sebagai no-op diam-diam pada `v0.4.48`. Perhatikan juga bahwa `supportsFakeTimers()`
/ `skipIfNoFakeTimers()` dan helper root `timerUtils`, `setupFakeTimers`,
`teardownFakeTimers`, `advanceTimersByTime`, dan `clearAllTimers` hanya
mendeteksi/beroperasi di Node/Vitest (mengembalikan `false`/`true`/no-op baik di Bun maupun
Deno). Ekspor runtime root juga mencakup `isNode`, `isBun`, `isDeno`,
`isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`, serta subpath adaptor
langsung `./runtime/vitest`, `./runtime/node`, `./runtime/bun`, dan
`./runtime/deno`.

## Fungsi mock bertipe {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Lebih baik gunakan `mock.calls.at(-1)` untuk asersi panggilan terakhir yang portabel di Node, Bun,
dan Deno. Perhatikan bahwa antarmuka `MockFunction<T>` yang diekspor mengetikkan
`mock.lastCall` sebagai fungsi (`() => Parameters<T> | undefined`, sesuai dengan
adaptor Deno), sedangkan `vi.fn()` milik Vitest mengekspos `mock.lastCall` sebagai properti
array (`Parameters<T> | undefined`), sehingga menetapkan `vi.fn()` langsung ke
`MockFunction<T>` atau memanggil `mock.lastCall()` akan gagal di Vitest.

## Helper asinkron — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Juga diekspor ulang dari root paket.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Melakukan polling hingga predikat bernilai true, atau melempar error saat batas waktu tercapai:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Default: batas waktu 5 detik, interval 50 md, pesan `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` adalah pemeriksaan yang sama dengan
argumen posisional.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Menunggu beberapa event pada emitter sekaligus, dan resolve dengan
payload-nya sesuai urutan yang diminta (serta membersihkan semua timer dan listener
yang tersisa melalui `EventListenerTracker` di `finally` saat timeout atau kegagalan
registrasi):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` dan `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` mencatat setiap payload untuk satu event dan mengembalikan
`{ events, clear }`. `EventCollector` melakukan hal yang sama untuk beberapa event
serta menambahkan asersi:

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
test suite yang bocor adalah listener yang tidak pernah dilepas:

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
bernilai default 3, sehingga panggilan yang meneruskan kunci yang tidak dikenali tetap berjalan tiga
kali dan tampak seolah berhasil — halaman ini sebelumnya mendokumentasikan
`{ attempts: 3 }`, yang sebenarnya tidak dibaca sama sekali.

`onRetry(error, attempt)` dipanggil di antara percobaan, yang merupakan hook untuk digunakan saat
pengujian yang tidak stabil (flaky) perlu menjelaskan MENGAPA ia mencoba ulang, bukan hanya bahwa ia berhasil.

### `createDeferred()` / `defer()` — promise yang di-resolve dari luar {#createdeferred--defer--a-promise-resolved-from-outside}

Dua bentuk dari gagasan yang sama, dan perbedaannya terletak pada apa yang Anda dapatkan kembali:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` mengembalikan `Deferred<T>` polos — `{ promise, resolve, reject }`, tanpa
class. `createDeferred()` mengembalikan `DeferredPromise<T>`, yang menambahkan satu hal:
getter `isSettled`.

Hanya itu perbedaannya, dan hal ini perlu dinyatakan secara jelas karena
tebakan yang paling wajar ternyata keliru. Pemanggilan `resolve` kedua diabaikan oleh KEDUANYA — itu adalah
semantik Promise biasa, bukan sesuatu yang ditambahkan oleh class tersebut. Hal yang ditambahkan oleh class tersebut
adalah kemampuan untuk MENANYAKAN apakah promise telah selesai (settled) tanpa menunggunya (await),
yang dibutuhkan pengujian saat harus memastikan bahwa sesuatu BELUM terjadi.

Gunakan `defer()` kecuali Anda membutuhkan jawaban atas pertanyaan tersebut.

Keduanya adalah pilihan yang tepat saat pengujian harus menunggu sesuatu yang diberi sinyal oleh
callback, dan pilihan yang keliru saat kondisi tersebut cukup di-poll —
`waitFor` ada untuk itu dan tidak meninggalkan promise menggantung jika event
tidak pernah tiba.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Mengumpulkan emisi dari satu event hingga `condition(events)` mengembalikan true, lalu
resolve dengan event-event tersebut. `waitForEvents` di atas menunggu satu untuk MASING-MASING event yang disebutkan;
fungsi ini menunggu sebanyak SATU jenis event sesuai permintaan kondisi.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Memajukan waktu secara deterministik alih-alih menggunakan sleep (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; perhatikan bahwa `setInterval` diemulasikan melalui `setTimeout` rekursif).

## Error — `errors.ts` {#errors--errorsts}

Paket ini mengekspor class error-nya sendiri:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` dilempar oleh helper wait, timeout, dan event;
`NotFoundError` dilempar oleh `PerfTimer.measure`; dan `RetryError` adalah
class error yang diekspor untuk digunakan oleh konsumen (`retry()` melempar ulang error terakhir mentah
yang dilempar oleh `fn` alih-alih membungkusnya dalam `RetryError`).

Untuk memastikan bahwa suatu panggilan mengalami reject, gunakan `assertRejects` dari
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

Selalu teruskan string, RegExp, atau `ErrorConstructor` standar yang diharapkan
(`typeof Error`, mis. `Error`, `TypeError`) sebagai argumen kedua (mengabaikan
`expectedError` memiliki bug di `v0.4.48` di mana error asersi dari promise yang resolve
tertangkap dan tertelan; untuk subkelas `Error` kustom dengan parameter konstruktor
non-standar seperti `NotFoundError`, gunakan
`await expect(...).rejects.toBeInstanceOf(NotFoundError)`).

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

Untuk pengujian state-machine yang menyeluruh, `verifyFiniteTraces(model, subject, bounds)`
mengeksplorasi jejak aksi terbatas terhadap `FiniteTraceModel` (`readTraceBounds()`
membaca batas environment) dan `recordTraceReceipt(report)` menulis tanda terima
jejak (trace receipt) yang dapat diverifikasi.

## Penghubung khusus Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Membangun `TestContainer` dengan objek `IModule` Nexus polos, provider, dan
mock untuk pengujian unit tingkat kontainer yang cepat:

```typescript
import { createModule } from '@omnitron-dev/titan/nexus';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';

const UsersNexusModule = createModule({
  name: 'UsersModule',
  providers: [UsersService],
});

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects plain Nexus `IModule` objects (with own `name` and
    // `providers` properties, such as `createModule(...)`), NOT `@Module`-decorated
    // class instances (`new AppModule()`) or `DynamicModule` objects without `.name`.
    mod = createTestModule({
      modules: [UsersNexusModule],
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

`TestModule` juga menyediakan `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()`, dan `restore()`.

:::warning{title="`createTestModule` dan `TestModule.createApplication()` pada `v0.4.48`"}
- `createTestModule({ modules })` memanggil `Container.loadModule` secara langsung, yang
  hanya membaca properti `module.name` / `module.providers` / `module.imports` milik sendiri
  dan mengabaikan metadata dekorator `@Module(...)`. Memberikan `new AppModule()` untuk
  kelas yang didekorasi `@Module` mendaftarkan nol provider, dan memberikan
  deskriptor `DynamicModule` tanpa `.name` (seperti
  `DatabaseTestingModule.forTest(...)` atau `TitanDatabaseModule.forRoot(...)`)
  gagal pada TypeScript dan melempar `Circular module dependency detected: undefined -> undefined`
  saat runtime. Muat kelas `@Module` dan `DynamicModule` melalui
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (atau `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` **tidak** menjalankan aplikasi, dan pada
  `v0.4.48` metode ini mencoba menetapkan ulang properti `container` milik `Application` yang hanya memiliki getter
  (`TypeError` dalam mode ketat ESM). Gunakan `createTestModule` khusus untuk
  pengujian tingkat kontainer melalui `mod.getContainer()`.
:::

`testModule()` melakukan hal yang sama dengan fluent builder (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Pembungkus yang lebih tipis ketika Anda menginginkan `Application` itu sendiri (juga menyediakan
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()`, dan `mock()`):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Perhatikan dua catatan pada `v0.4.48` terkait `TestApplication`: `bootstrap()` meneruskan
`gracefulShutdown: false` (yang diabaikan `Application` dan digantikan dengan
`disableGracefulShutdown` / `processHandlers`), dan `override()` menyentuh map
`container.bindings` yang tidak ada (`TypeError`); untuk menimpa provider modul
secara bersih, gunakan `new Application({ processHandlers: false, disableGracefulShutdown: true })`
dengan `app.registerModule(...)` dan `app.register(token, def, { override: true })`
sebelum `app.start()`.

### Fixture {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` dan `TestTiming` adalah fixture siap pakai untuk bentuk data
yang umum — lihat `packages/testing/src/titan/test-fixtures.ts`.

### Pengujian database, mock, dan harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` juga mengekspor pembantu tingkat lebih tinggi untuk database,
mock layanan inti, rangkaian pengelola proses, dan inspeksi kontainer DI:

| Area | Ekspor |
| --- | --- |
| **Pengujian database** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock layanan** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Manajer proses** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harness & asersi DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Utilitas Nexus DI & kontainer** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Bentrok nama dengan `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` mengekspor ulang `waitFor(condition, timeout?, interval?)` milik Nexus sendiri
(argumen posisional, melempar `Error` biasa) dan `createDeferred()` (objek polos
`{ promise, resolve, reject }` tanpa `isSettled`), yang berbeda dari
`waitFor` berbasis `WaitOptions` dan `createDeferred` yang mengembalikan `DeferredPromise`
yang diekspor dari `@omnitron-dev/testing` dan `@omnitron-dev/testing/async`.
:::

Lihat [Pola integrasi](./integration.md#database-integration) untuk contoh nyata
`DatabaseTestingModule.forTest` dan `withTestDatabase`.

## Pembantu Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Gunakan pembantu database dan Redis ketika pengujian integrasi membutuhkan layanan nyata. Setiap factory mengembalikan `DockerContainer` beserta port yang ditetapkan dan metode `cleanup()`.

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

Dengan `port: 'auto'`, baca port loopback yang ditetapkan dari `container.ports.get(6379)`. Pemeriksaan kesiapan (*readiness probe*) PostgreSQL dan MySQL menggunakan TCP sehingga soket inisialisasi sementara tidak dapat menandai database sebagai siap. `waitFor` kustom yang menentukan `port` dan `healthcheck` sekaligus akan menunggu kedua kondisi tersebut.

Pilih nama yang berbeda untuk pengujian paralel. Bentrok nama akan gagal sebelum pembantu dapat menyentuh kontainer yang sudah ada. Pembersihan menargetkan ID Docker yang dibuat oleh manajer. Anda dapat menghubungkan pengujian ke jaringan yang sudah ada berdasarkan nama. Jaringan tersebut tetap menjadi milik pemiliknya.

Di repositori Omnitron, `pnpm test:ci` memulai proyek Compose khusus, menjalankan rangkaian pengujian workspace, dan menghapus sumber daya pengujian proyek tersebut. Startup, rangkaian pengujian, atau pembongkaran yang gagal akan mengembalikan status keluar bukan nol. Saat menjalankan dua rangkaian pengujian di host yang sama, tetapkan port pengujian yang berbeda sebagaimana dijelaskan dalam berkas Compose root.

`RedisTestManager` juga membangun topologi multi-node —
`createRedisCluster()`, `createRedisSentinel()`, dan pembantu siklus hidup terkelola
`withRedis`, `withRedisCluster`, `withRedisSentinel` — sedangkan
`DatabaseTestManager` secara tambahan menyediakan `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres`, dan `withMySQL`, dan
`DockerTestManager` (`withContainer`, dll.) adalah penggerak tingkat lebih rendah yang mereka gunakan bersama.

Untuk perintah kontainer, berikan array agar argumen literal tetap terjaga, termasuk
string kosong: `command: ['redis-server', '--save', '']`. Bentuk string secara sengaja
dijalankan melalui `sh -c`; jangan pernah menyisipkan nilai yang tidak tepercaya ke dalam bentuk tersebut. Startup Docker
berjalan secara asinkron sehingga satu node tidak dapat memblokir pemeriksaan kesiapan
node lainnya. Jika pembuatan klaster gagal, pembantu menunggu setiap percobaan pembuatan selesai,
membersihkan seluruh node yang dikembalikan, dan menghapus jaringannya sendiri. Kegagalan startup dan pembersihan
tetap terlihat secara bersamaan.

## Pembantu performa — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Persentil di seluruh eksekusi berulang adalah bentuk pengukuran yang berguna di sini: satu
pengukuran waktu nyata (*wall-clock*) yang dibandingkan dengan batas milidetik datar
mengukur performa mesin sama banyaknya dengan mengukur kode. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) melacak pertumbuhan heap di seluruh
iterasi (jalankan Node dengan `--expose-gc` untuk pembacaan yang akurat).

## Pembantu env — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Endpoint bersama untuk stack pengujian. Port sengaja dibedakan dari
port bawaan agar eksekusi pengujian tidak dapat menjangkau Redis atau
Postgres milik pengembang sendiri:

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

Setiap nilai dapat ditimpa melalui variabel lingkungan yang sesuai
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — masing-masing juga diekspor sebagai konstanta dari
`@omnitron-dev/testing/env`).

Gunakan `TEST_POSTGRES_URL` bersama dalam pengujian database alih-alih mengulang
port tetap. `TEST_POSTGRES_URL` eksplisit memiliki prioritas lebih tinggi; variabel CI
`TEST_DATABASE_URL` yang sudah ada tetap diterima oleh resolver bersama.
`testPostgresUrl(name)` hanya mengubah nama database dan mempertahankan server,
kredensial, serta opsi kueri yang dipilih. Pemeriksaan integrasi PostgreSQL Omnitron
menggagalkan CI ketika layanan pengujian tersebut tidak tersedia. Eksekusi lokal melaporkan rangkaian pengujian
terdampak sebagai dilewati (*skipped*) dan menjelaskan cara memulai infrastruktur pengujian.

Pengujian workspace menggunakan mode lingkungan ketat Turbo. Pengaturan `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` dan `USE_MOCK_REDIS` yang dideklarasikan menjangkau proses pengujian
dan memengaruhi kunci cache-nya. Pengaturan koneksi Docker dan direktori sementara
diteruskan secara eksplisit. Oleh karena itu, port pengujian kustom memilih
endpoint yang sama baik dalam pengujian paket langsung maupun dalam perintah workspace penuh.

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

> **Catatan untuk `loadRuntimeAdapter()`:** Adaptor runtime Node membaca
> `global.describe`, `global.test`, `global.it`, `global.expect` dan
> `global.vi`. Rangkaian pengujian yang memanggil `loadRuntimeAdapter()` harus mengaktifkan
> `globals: true` di konfigurasi Vitest mereka (atau menggunakan impor Vitest eksplisit pada
> rangkaian pengujian khusus Node).

Ketika pengujian mengaktifkan globals, deklarasikan `"types": ["node", "vitest/globals"]` di
konfigurasi TypeScript mereka. Resolusi paket mendukung tata letak dependensi hoisted maupun
isolated; penyertaan eksplisit `node_modules/vitest/globals.d.ts`
mengasumsikan satu tata letak saja. Omnitron membagikan opsi ini melalui
`tsconfig.vitest.json`. Pisahkan `tsBuildInfoFile` pengujian dari cache
build sehingga pemeriksaan inkremental tidak dapat menggunakan ulang diagnostik dari himpunan berkas yang berbeda.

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

- **Gunakan `createTestModule` (atau `TestApplication`)** untuk setiap pengujian yang menyentuh
  banyak modul — keduanya menghubungkan DI nyata dan membongkarnya secara bersih melalui `cleanup()`.
- **Timpa di batas luar (*boundary*)**, bukan di tengah. Timpa
  pengirim email (batas eksternal), jangan menimpa layanan
  internal.
- **Pilih pembantu database yang tepat:** `createTestDatabase({ forceSqlite: true })`
  atau `withTestDatabase` untuk pengujian SQLite yang cepat; `DatabaseTestingModule.forTest`
  terhadap `TEST_POSTGRES_URL` atau `DatabaseTestManager.createPostgresContainer`
  ketika perilaku bergantung pada semantik Postgres nyata (RLS, advisory lock, jsonb).
- **`waitForEvents` / `createEventSpy`** untuk asersi event; hindari `setTimeout`.
- **Gunakan `assertRejects` (`@omnitron-dev/testing/helpers`) atau `assertThrows`
  (`@omnitron-dev/testing/titan`)** alih-alih `try/catch + expect.fail` —
  lebih mudah dibaca dan menangkap lebih banyak informasi.

## Anti-pola {#anti-patterns}

- **Menidurkan proses (*sleep*) untuk menunggu promise selesai.** Gunakan `flushPromises`, `waitFor` atau
  `waitForCondition`.
- **`Application` bersama di antara pengujian** tanpa reset yang tepat.
  Status DI yang bermutasi akan bocor.
- **Jaringan nyata dalam pengujian unit.** Gunakan mock; simpan jaringan nyata untuk
  pengujian integrasi / E2E.
- **Pengujian yang bergantung pada urutan.** Vitest menjalankan pengujian secara paralel; pengujian
  yang bergantung pada urutan adalah sumber ketidakstabilan (*flake*) di masa depan.

## Lihat juga {#see-also}

- [Ringkasan pengujian](./index.md) — piramida pengujian + kapan menggunakan apa
- [Pola integrasi](./integration.md) — resep `createTestModule` dan database
- [Pengujian lintas runtime](./cross-runtime.md) — Node + Bun + Deno
- [Pengujian komponen React](./react.md) — pola `TestNetronProvider`
- [common — pembantu promise](../utilities/common.md#promise-helpers) — blok bangunan dasar yang digunakan `testing`
