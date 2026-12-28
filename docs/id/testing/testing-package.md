---
sidebar_position: 2
id: "id/testing/testing-package"
slug: "/id/docs/testing/testing-package"
title: "Paket @omnitron-dev/testing"
description: "Utilitas pengujian lintas-runtime — helper asinkron, adaptor runtime, dan tipe mock."
locale: "id"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Helper pengujian lintas-runtime. Sumber pengujian yang sama berjalan di
**Vitest** (Node + Bun) dan **Deno test**. Menyediakan primitif mock
bertipe, helper asinkron, deteksi runtime, dan penghubung pengujian
khusus Titan.

Diverifikasi terhadap `packages/testing/src/`.

## Apa yang ada di dalamnya {#whats-inside}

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

Jalur kode pengujian yang sama berjalan tanpa perubahan di Node + Bun (melalui Vitest) dan
Deno (melalui `Deno.test` bawaan Deno) untuk `describe`, `it`, `test`,
`expect`, keempat hook, dan `fakeTimers` — sebuah pengujian permukaan (*surface test*) di
dalam paket akan gagal jika ketiga adaptor tersebut menyimpang.

**Mocking adalah pengecualiannya**: pada Node dan Bun menggunakan `vi`, sedangkan pada
Deno menggunakan `mockFn`. Jika pengujian Anda melakukan mocking, bagian tersebut tidak portabel apa adanya.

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

`MockFunction<T>` mempertahankan tipe `T` sehingga `mock.calls[0]` berupa
tuple parameter yang diinferensikan, bukan `any[]`.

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

Nilai default: timeout 5 dtk, interval 50 mdtk, pesan `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` adalah pemeriksaan yang sama dengan
argumen posisional.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Menunggu beberapa event pada sebuah emitter secara bersamaan, dan me-resolve dengan
payload-nya sesuai urutan yang diminta:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` dan `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` merekam setiap payload untuk satu event dan mengembalikan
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
suite pengujian bocor adalah listener yang tidak pernah dilepas:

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

### `withTimeout(promise, ms)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000);  // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions` adalah `{ retries?, delay?, backoff?, onRetry? }`. `retries`
memiliki nilai default 3, sehingga panggilan yang meneruskan kunci yang tidak dikenali tetap berjalan tiga
kali dan terlihat seolah-olah berhasil — halaman ini sebelumnya mendokumentasikan
`{ attempts: 3 }`, yang sama sekali tidak dibaca.

`onRetry(error, attempt)` dijalankan di antara percobaan, yang merupakan hook yang perlu digunakan ketika
pengujian yang tidak stabil (*flaky*) perlu menyatakan MENGAPA ia melakukan percobaan ulang, bukan hanya bahwa pengujian tersebut lulus.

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

Itulah keseluruhan perbedaannya, dan hal ini perlu dinyatakan dengan jelas karena
tebakan yang tampak jelas biasanya keliru. `resolve` kedua diabaikan oleh KEDUANYA — itu adalah
semantik Promise biasa, bukan sesuatu yang ditambahkan oleh class tersebut. Yang ditambahkan oleh class tersebut
adalah kemampuan untuk MENANYAKAN apakah promise telah selesai (*settled*) tanpa melakukan `await`,
yang dibutuhkan pengujian saat harus menegaskan bahwa sesuatu BELUM terjadi.

Gunakan `defer()` kecuali Anda membutuhkan jawaban atas pertanyaan tersebut.

Keduanya merupakan jawaban yang tepat ketika pengujian harus menunggu sesuatu yang diberi sinyal oleh
callback, dan merupakan jawaban yang keliru ketika suatu kondisi cukup diperiksa dengan polling —
`waitFor` ada untuk itu dan tidak meninggalkan promise menggantung jika event
tidak pernah datang.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Mengumpulkan emisi dari satu event hingga `condition(events)` mengembalikan true, lalu
me-resolve dengan semua emisi tersebut. `waitForEvents` di atas menunggu satu dari MASING-MASING event yang disebutkan;
fungsi ini menunggu sebanyak mungkin dari SATU event sesuai yang diminta kondisi.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Menggerakkan waktu maju secara deterministik alih-alih melakukan sleep.

## Error — `errors.ts` {#errors--errorsts}

Paket ini mengekspor tipe error-nya sendiri, yang dilempar oleh helper di atas:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Untuk menegaskan bahwa suatu panggilan melakukan reject, gunakan `assertRejects` dari
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Fungsi ini menerima string, RegExp, atau konstruktor error.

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

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Untuk pengujian state-machine secara menyeluruh, `verifyFiniteTraces(model, subject, bounds)`
menelusuri jejak aksi terbatas (*bounded action traces*) terhadap `FiniteTraceModel` (`readTraceBounds()`
membaca batas lingkungan) dan `recordTraceReceipt(report)` menulis tanda terima jejak yang dapat diverifikasi.

## Penghubung khusus Titan — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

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

`resetMocks()`, `clearMocks()`, dan `restore()` mengelola status mock di antara
pengujian; `createApplication()` mengembalikan `Application` yang sudah berjalan ketika
pengujian membutuhkan siklus hidup penuh.

`testModule()` adalah hal yang sama dengan fluent builder:

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Pembungkus yang lebih tipis ketika Anda menginginkan Application itu sendiri:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fixture {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData`, dan `TestTiming` adalah fixture siap pakai untuk bentuk-bentuk umum
— lihat `packages/testing/src/titan/test-fixtures.ts`.

### Pengujian database, mock, dan harness {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` juga mengekspor helper tingkat lebih tinggi untuk database,
mock layanan inti, suite process-manager, dan inspeksi container DI:

| Area | Ekspor |
| --- | --- |
| **Pengujian database** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Mock layanan** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Fixture Redis** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Process manager** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **Harness & asersi DI** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Lihat [Pola integrasi](./integration.md#database-integration) untuk contoh konkret
`DatabaseTestingModule.forTest` dan `withTestDatabase`.

## Helper Docker — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Gunakan helper database dan Redis saat pengujian integrasi membutuhkan layanan nyata. Setiap factory mengembalikan `DockerContainer` dengan port yang ditetapkan dan metode `cleanup()`.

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

Dengan `port: 'auto'`, baca port loopback yang ditetapkan dari `container.ports.get(6379)`. Pemeriksaan kesiapan (*readiness probe*) PostgreSQL dan MySQL menggunakan TCP sehingga soket inisialisasi sementara tidak dapat menandai database sebagai siap. `waitFor` kustom yang menentukan baik `port` maupun `healthcheck` akan menunggu kedua kondisi tersebut.

Pilih nama yang berbeda untuk pengujian paralel. Tabrakan nama akan gagal sebelum helper dapat menyentuh container yang sudah ada. Cleanup menargetkan ID Docker yang dibuat oleh manajer. Anda dapat melampirkan pengujian ke jaringan yang sudah ada berdasarkan namanya. Jaringan tersebut tetap dimiliki oleh pemiliknya.

Di repositori Omnitron, `pnpm test:ci` memulai proyek Compose khusus, menjalankan suite workspace, dan menghapus sumber daya pengujian proyek tersebut. Startup, suite, atau teardown yang gagal akan mengembalikan status exit bukan nol. Saat menjalankan dua suite pada host yang sama, tetapkan port pengujian yang berbeda seperti yang dijelaskan di file Compose root.

`RedisTestManager` juga membangun topologi multi-node —
`createRedisCluster()` dan `createRedisSentinel()` — dan
`DockerTestManager` adalah driver tingkat lebih rendah yang digunakan oleh keduanya.

Untuk perintah container, teruskan array untuk mempertahankan argumen literal, termasuk
string kosong: `command: ['redis-server', '--save', '']`. String secara sengaja
dijalankan melalui `sh -c`; jangan pernah menginterpolasi nilai yang tidak tepercaya ke dalam bentuk tersebut. Startup Docker
berjalan secara asinkron sehingga satu node tidak dapat memblokir pemeriksaan kesiapan
node lainnya. Jika pembuatan cluster gagal, helper menunggu setiap pembuatan yang dicoba,
membersihkan seluruh node yang dikembalikan, dan menghapus jaringannya sendiri. Kegagalan startup dan cleanup
tetap terlihat bersama.

## Helper performa — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Persentil dari eksekusi berulang adalah bentuk yang berguna di sini: satu
pengukuran wall-clock yang dibandingkan dengan batas milidetik tetap
lebih banyak mengukur performa mesin daripada kodenya.

## Helper Env — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Endpoint bersama untuk stack pengujian. Port sengaja dibuat berbeda dari
port default agar eksekusi pengujian tidak menjangkau Redis atau Postgres milik
pengembang sendiri:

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

Setiap nilai dapat di-override melalui variabel lingkungan yang sesuai
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`).

Gunakan `TEST_POSTGRES_URL` bersama dalam pengujian database alih-alih mengulang
port tetap. `TEST_POSTGRES_URL` eksplisit memiliki prioritas lebih tinggi; variabel CI
`TEST_DATABASE_URL` yang sudah ada tetap diterima oleh resolver bersama.
`testPostgresUrl(name)` hanya mengubah nama database dan mempertahankan server,
kredensial, serta opsi kueri yang dipilih. Probe integrasi PostgreSQL Omnitron
menggagalkan CI ketika layanan pengujian tersebut tidak tersedia. Eksekusi lokal melaporkan suite yang terdampak
sebagai dilewati (*skipped*) dan menjelaskan cara memulai infrastruktur pengujian.

Pengujian workspace menggunakan mode lingkungan ketat (*strict environment mode*) milik Turbo. Pengaturan `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME`, dan `USE_MOCK_REDIS` yang dideklarasikan mencapai proses pengujian
dan memengaruhi kunci cache-nya. Pengaturan koneksi Docker dan direktori sementara
diteruskan secara eksplisit. Oleh karena itu, port pengujian kustom memilih
endpoint yang sama dalam pengujian paket langsung maupun dalam perintah workspace lengkap.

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
> `global.describe`, `global.test`, `global.it`, `global.expect`, dan
> `global.vi`. Suite yang memanggil `loadRuntimeAdapter()` harus mengaktifkan
> `globals: true` di konfigurasi Vitest mereka (atau menggunakan impor Vitest eksplisit di
> suite khusus Node).

Ketika pengujian mengaktifkan globals, deklarasikan `"types": ["node", "vitest/globals"]` di
konfigurasi TypeScript mereka. Resolusi paket mendukung tata letak dependensi *hoisted* maupun
*isolated*; penyertaan `node_modules/vitest/globals.d.ts` secara eksplisit
mengasumsikan satu tata letak saja. Omnitron membagikan opsi ini melalui
`tsconfig.vitest.json`. Pisahkan `tsBuildInfoFile` pengujian dari cache
build agar pemeriksaan inkremental tidak menggunakan ulang diagnostik dari kumpulan file yang berbeda.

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

- **Gunakan `createTestModule` (atau `TestApplication`)** untuk setiap pengujian
  yang menyentuh banyak modul — ini menghubungkan DI yang sebenarnya dan
  membongkarnya secara bersih melalui `cleanup()`.
- **Lakukan override di batas sistem (boundaries)**, bukan di tengah. Lakukan
  override pada mailer (batas eksternal), jangan melakukan override pada
  layanan internal.
- **Pilih helper basis data yang tepat:** `createTestDatabase({ forceSqlite: true })`
  atau `withTestDatabase` untuk pengujian SQLite yang cepat; `DatabaseTestingModule.forTest`
  terhadap `TEST_POSTGRES_URL` atau `DatabaseTestManager.createPostgresContainer`
  ketika perilaku bergantung pada semantik Postgres yang sebenarnya (RLS, advisory locks, jsonb).
- **`waitForEvents` / `createEventSpy`** untuk asersi event; hindari `setTimeout`.
- **Gunakan `assertRejects` (`@omnitron-dev/testing/helpers`) atau `assertThrows`
  (`@omnitron-dev/testing/titan`)** alih-alih `try/catch + expect.fail` —
  lebih mudah dibaca dan menangkap lebih banyak informasi.

## Anti-pola {#anti-patterns}

- **Menunggu dengan sleep agar promise terselesaikan.** Gunakan `flushPromises`,
  `waitFor`, atau `waitForCondition`.
- **Berbagi instance `Application` antar pengujian** tanpa reset yang tepat.
  State DI yang termutasi akan bocor.
- **Jaringan nyata dalam pengujian unit.** Gunakan mock; khususkan jaringan
  nyata untuk pengujian integrasi / E2E.
- **Pengujian yang bergantung pada urutan.** Vitest menjalankan pengujian secara
  paralel; pengujian yang bergantung pada urutan berpotensi menjadi flaky di masa mendatang.

## Lihat juga {#see-also}

- [Ringkasan pengujian](./index.md) — piramida pengujian + kapan harus menggunakan apa
- [Pola integrasi](./integration.md) — `createTestModule` dan resep basis data
- [Pengujian lintas runtime](./cross-runtime.md) — Node + Bun + Deno
- [Pengujian komponen React](./react.md) — pola `TestNetronProvider`
- [common — helper promise](../utilities/common.md#promise-helpers) — blok penyusun yang menjadi fondasi `testing`
