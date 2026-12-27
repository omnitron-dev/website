---
sidebar_position: 2
id: "tr/testing/testing-package"
slug: "/tr/docs/testing/testing-package"
title: "@omnitron-dev/testing Paketi"
description: "Çalışma zamanları arası test araçları — asenkron yardımcılar, çalışma zamanı bağdaştırıcıları, mock türleri."
locale: "tr"
canonicalId: "testing/testing-package"
canonicalSha256: "d212061cef2802e7"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Çalışma zamanları arası test yardımcıları. Aynı test kaynağı
**Vitest** (Node + Bun) ve **Deno test** üzerinde çalışır. Tiplenmiş mock
temel yapılarını, asenkron yardımcıları, çalışma zamanı algılamasını ve Titan'a özgü
test bağlantı kodunu sunar.

`packages/testing/src/` ile doğrulanmıştır.

## İçindekiler {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Testler için Promise + zamanlayıcı + olay yardımcıları
- `docker/` — Testlerde Postgres / Redis ayağa kaldırmaya yönelik yardımcılar
- `helpers/` — Genel test yardımcıları
- `performance/` — Karşılaştırmalı testler (benchmark) ve gecikme araçları
- `runtime/` — Çalışma zamanı bağdaştırıcıları (vitest / jest / bun / deno)
- `titan/` — Titan'a özgü test araçları (Application, DI geçersiz kılmaları)
- `env.ts` — Test ortamı yardımcıları
- `errors.ts` — Hata eşleştirme yardımcıları
- `globals.d.ts` — Vitest / Jest global tanımları (import gerektirmez)
:::

## Çalışma zamanı algılama {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Aynı test kod yolu Node + Bun (Vitest üzerinden) ve
Deno (Deno'nun yerleşik `Deno.test` mekanizması üzerinden) ortamlarında `describe`, `it`, `test`,
`expect`, dört kanca (hook) ve `fakeTimers` için değişiklik yapılmadan çalışır; üç bağdaştırıcı birbirinden
saparsa paketteki bir yüzey testi başarısız olur.

**Mock'lama bunun istisnasıdır**: Node ve Bun'da `vi`, Deno'da ise `mockFn`
kullanılır. Testiniz mock kullanıyorsa bu bölüm yazıldığı haliyle taşınabilir değildir.

## Tiplenmiş mock fonksiyonu {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>`, `T` türünü korur; böylece `mock.calls[0]`
`any[]` yerine çıkarımlanan parametre demeti (tuple) olur.

## Asenkron yardımcılar — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Paket kökünden de yeniden dışa aktarılır.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Bir koşul doğru olana kadar yoklama yapın veya süre sınırında hata fırlatın:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Varsayılanlar: 5 sn zaman aşımı, 50 ms aralık, mesaj `'Condition not met'`.
`waitForCondition(fn, timeout, interval)`, konumsal argümanlarla
aynı kontrolü gerçekleştirir.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Bir yayıcı (emitter) üzerindeki birden fazla olayı aynı anda bekleyin; istendiği
sırayla olay yükleriyle (payload) çözümlenir:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` ve `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy`, tek bir olay için her yükü kaydeder ve
`{ events, clear }` döndürür. `EventCollector` aynısını birden fazla olay
için yapar ve doğrulama (assertion) yöntemleri ekler:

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

Dinleyicileri kaydeder ve tek bir çağrıyla tümünü kaldırır — sızıntı yapan bir
test paketinin en yaygın nedeni, kimsenin ayırmadığı bir dinleyicidir:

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

`RetryOptions` şu şekildedir: `{ retries?, delay?, backoff?, onRetry? }`. `retries`
varsayılan olarak 3 değerini alır; bu nedenle tanınmayan bir anahtar ileten bir çağrı yine de üç kez
çalışır ve işe yaramış gibi görünür — bu sayfa daha önce hiç okunmayan
`{ attempts: 3 }` seçeneğini belgeliyordu.

`onRetry(error, attempt)` denemeler arasında tetiklenir; kararsız (flaky) bir testin yalnızca
geçtiğini değil, NEDEN yeniden denediğini belirtmesi gerektiğinde kullanılacak kanca budur.

### `createDeferred()` / `defer()` — dışarıdan çözümlenen bir promise {#createdeferred--defer--a-promise-resolved-from-outside}

Aynı fikrin iki farklı biçimi ve aralarındaki fark geri döndürdükleridir:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` yalın bir `Deferred<T>` döndürür — `{ promise, resolve, reject }`, sınıf
yoktur. `createDeferred()` ise tek bir özellik ekleyen bir `DeferredPromise<T>` döndürür:
`isSettled` getter'ı.

Tüm fark bundan ibarettir ve bunu açıkça belirtmekte fayda vardır; çünkü ilk akla gelen
tahmin yanlıştır. İkinci bir `resolve` çağrısı HER İKİSİ tarafından da yok sayılır — bu,
sınıfın eklediği bir şey değil, standart Promise semantiğidir. Sınıfın eklediği şey,
promise'i beklemeden (await etmeden) sonuçlanıp sonuçlanmadığını SORABİLME yeteneğidir; bir test,
bir şeyin HENÜZ gerçekleşmediğini doğrulamak zorunda kaldığında buna ihtiyaç duyar.

Bu sorunun yanıtına ihtiyacınız yoksa `defer()` kullanın.

İkisi de bir testin bir geri çağrının (callback) bildirdiği bir şeyi beklemesi gerektiğinde
doğru yanıt, bir koşulun basitçe yoklanabileceği durumlarda ise yanlış yanıttır —
bunun için `waitFor` mevcuttur ve olay hiç gelmezse askıda kalmış bir promise
bırakmaz.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)` true döndürene kadar tek bir olayın yayılımlarını toplar, ardından
bunlarla çözümlenir. Yukarıdaki `waitForEvents` belirtilen her olaydan BİRER tane beklerken;
bu fonksiyon, koşulun istediği kadar TEK bir olay bekler.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Uyutmak (sleep) yerine zamanı deterministik olarak ileri sarın.

## Hatalar — `errors.ts` {#errors--errorsts}

Paket, yukarıdaki yardımcılar tarafından fırlatılan kendi hata türlerini dışa aktarır:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Bir çağrının reddedildiğini (reject) doğrulamak için `@omnitron-dev/testing/helpers` içindeki
`assertRejects` işlevini kullanın:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Bir dize, RegExp veya hata yapıcısı (constructor) kabul eder.

## Genel yardımcılar — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Kapsamlı durum makinesi testleri için `verifyFiniteTraces(model, subject, bounds)`,
sınırlı eylem izlerini bir `FiniteTraceModel` modeline karşı keşfeder (`readTraceBounds()`
ortam sınırlarını okur) ve `recordTraceReceipt(report)` doğrulanabilir bir
iz makbuzu (trace receipt) yazar.

## Titan'a özgü bağlantı kodu — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Modülleriniz, sağlayıcılarınız ve mock'larınızla bir kapsayıcı (container) oluşturur ve
bundan bir `Application` üretebilir:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

`resetMocks()`, `clearMocks()` ve `restore()` testler arasında mock durumunu
yönetir; `createApplication()`, testin tam yaşam döngüsüne ihtiyaç duyduğu durumlarda
başlatılmış bir `Application` döndürür.

`testModule()`, akıcı (fluent) bir oluşturucu ile aynı işi yapar:

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Doğrudan Application'ın kendisini istediğinizde kullanabileceğiniz daha ince bir sarmalayıcı:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fixture'lar {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` ve `TestTiming`, yaygın yapılar için kullanıma hazır fixture'lardır
— bkz. `packages/testing/src/titan/test-fixtures.ts`.

### Veritabanı testleri, mock'lar ve test donanımları {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` ayrıca veritabanları, çekirdek servis mock'ları,
süreç yöneticisi paketleri ve DI kapsayıcı incelemesi için üst düzey yardımcılar dışa aktarır:

| Alan | Dışa Aktarımlar |
| --- | --- |
| **Veritabanı testi** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Servis mock'ları** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis fixture'ları** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Süreç yöneticisi** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI test donanımları ve doğrulamalar** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Somut `DatabaseTestingModule.forTest` ve `withTestDatabase` örnekleri için
[Entegrasyon kalıpları](./integration.md#database-integration) bölümüne bakın.

## Docker yardımcıları — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Bir entegrasyon testi gerçek bir servise ihtiyaç duyduğunda veritabanı ve Redis yardımcılarını kullanın. Her fabrika, atanmış portları ve bir `cleanup()` yöntemini içeren bir `DockerContainer` döndürür.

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

`port: 'auto'` ile atanan loopback portunu `container.ports.get(6379)` üzerinden okuyun. PostgreSQL ve MySQL hazırlık yoklamaları TCP kullanır; böylece geçici bir başlatma soketi veritabanını hazır olarak işaretleyemez. Hem `port` hem de `healthcheck` belirten özel bir `waitFor`, her iki koşulu da bekler.

Paralel testler için farklı adlar seçin. Ad çakışması, yardımcı mevcut kapsayıcıya dokunamadan önce başarısız olur. Temizleme (cleanup), yöneticinin oluşturduğu Docker kimliğini hedefler. Testleri ad belirterek mevcut bir ağa bağlayabilirsiniz. Ağ kendi sahibinde kalır.

Omnitron deposunda `pnpm test:ci`, özel bir Compose projesi başlatır, çalışma alanı (workspace) paketini çalıştırır ve bu projenin test kaynaklarını kaldırır. Başarısız bir başlatma, paket veya kapatma (teardown) sıfır olmayan bir çıkış durumu döndürür. Aynı ana makinede iki paket çalıştırırken kök Compose dosyasında açıklandığı şekilde farklı test portları atayın.

`RedisTestManager` ayrıca çok düğümlü topolojiler de oluşturur —
`createRedisCluster()` ve `createRedisSentinel()` — ve
`DockerTestManager`, diğer ikisinin kullandığı alt düzey sürücüdür.

Kapsayıcı komutları için boş dizeler dahil değişmez argümanları korumak üzere bir dizi (array)
iletin: `command: ['redis-server', '--save', '']`. Bir dize bilinçli olarak
`sh -c` üzerinden çalıştırılır; güvenilmeyen değerleri asla bu biçimin içine yerleştirmeyin. Docker
başlatmaları asenkron çalışır; böylece bir düğüm başka bir düğümün hazırlık kontrollerini
engelleyemez. Küme oluşturma başarısız olursa yardımcı, denenmiş her oluşturma işlemini bekler,
döndürülen tüm düğümleri temizler ve kendi ağını kaldırır. Başlatma ve temizleme
hataları birlikte görünür kalır.

## Performans yardımcıları — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Burada yararlı olan biçim, tekrarlanan çalıştırmalar üzerinden alınan bir yüzdelik dilimdir (percentile): sabit bir milisaniye sınırıyla karşılaştırılan tek bir gerçek zamanlı (wall-clock) ölçüm, kod kadar makineyi de ölçer.

## Ortam yardımcıları — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Test yığını için paylaşılan uç noktalar. Bir test çalıştırmasının geliştiricinin kendi Redis veya
Postgres örneğine ulaşamaması için portlar bilinçli olarak varsayılanlardan
farklı seçilmiştir:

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

Her değer eşleşen ortam değişkeni (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`)
üzerinden geçersiz kılınabilir.

Veritabanı testlerinde sabit bir portu tekrarlamak yerine paylaşılan `TEST_POSTGRES_URL` değişkenini
kullanın. Açık bir `TEST_POSTGRES_URL` önceliklidir; mevcut `TEST_DATABASE_URL` CI değişkeni
paylaşılan çözümleyici tarafından kabul edilmeye devam eder.
`testPostgresUrl(name)` yalnızca veritabanı adını değiştirir ve seçilen
sunucuyu, kimlik bilgilerini ve sorgu seçeneklerini korur. Omnitron'un PostgreSQL entegrasyon yoklamaları,
bu test servisi kullanılamadığında CI'ı başarısızlığa uğratır. Yerel çalıştırmalar etkilenen
paketleri atlandı (skipped) olarak bildirir ve test altyapısının nasıl başlatılacağını açıklar.

Çalışma alanı testleri Turbo'nun katı ortam modunu (strict environment mode) kullanır. Bildirilen `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` ve `USE_MOCK_REDIS` ayarları test süreçlerine ulaşır
ve önbellek anahtarlarını etkiler. Docker bağlantı ayarları ve geçici
dizinler açıkça aktarılır. Dolayısıyla özel bir test portu, doğrudan bir paket testinde
ve tam çalışma alanı komutunda aynı uç noktayı seçer.

## Vitest yapılandırma temeli {#vitest-configuration-baseline}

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
    globals:       false,             // explicit imports
  },
});
```

Testler global tanımları etkinleştirdiğinde, TypeScript yapılandırmalarında
`"types": ["node", "vitest/globals"]` bildirin. Paket çözümlemesi hem düzleştirilmiş (hoisted) hem de
izole bağımlılık düzenlerini destekler; açık bir `node_modules/vitest/globals.d.ts`
eklemesi tek bir düzeni varsayar. Omnitron bu seçenekleri
`tsconfig.vitest.json` üzerinden paylaşır. Artımlı kontrollerin farklı bir dosya kümesinden gelen
tanılama bilgilerini yeniden kullanamaması için test `tsBuildInfoFile` dosyasını derleme önbelleğinden ayrı tutun.

## Çalışma zamanları arası testler — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Şununla çalıştırın:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Aynı kaynak, üç çalışma zamanı, özdeş doğrulamalar.

## En iyi uygulamalar {#best-practices}

- Birden fazla modüle dokunan her test için **`createTestModule` (veya `TestApplication`) kullanın** — gerçek DI bağlantısını kurar ve `cleanup()` ile temiz bir şekilde sonlandırır.
- Ortadan değil, **sınırlarda geçersiz kılın**. Dahili bir servisi değil, mailer'ı (dış sınır) geçersiz kılın.
- **Doğru veritabanı yardımcısını seçin:** Hızlı SQLite testleri için `createTestDatabase({ forceSqlite: true })` veya `withTestDatabase`; davranış gerçek Postgres semantiğine (RLS, advisory locks, jsonb) bağlı olduğunda `TEST_POSTGRES_URL` üzerinden `DatabaseTestingModule.forTest` veya `DatabaseTestManager.createPostgresContainer` kullanın.
- Olay doğrulamaları için **`waitForEvents` / `createEventSpy`** kullanın; `setTimeout` kullanmaktan kaçının.
- `try/catch + expect.fail` yerine **`assertRejects` (`@omnitron-dev/testing/helpers`) veya `assertThrows` (`@omnitron-dev/testing/titan`) kullanın** — daha okunabilirdir ve daha fazla bilgi yakalar.

## Anti-pattern'ler {#anti-patterns}

- **Promise'lerin çözülmesi için bekletme (sleep) kullanmak.** `flushPromises`, `waitFor` veya `waitForCondition` kullanın.
- **Düzgün sıfırlama olmadan testler arasında `Application` paylaşmak.** Değiştirilen DI durumu sızar.
- **Birim testlerinde gerçek ağ kullanmak.** Mock'ları kullanın; gerçeğini entegrasyon / E2E testlerine ayırın.
- **Sıraya bağlı testler.** Vitest testleri paralelleştirir; sıraya bağlı bir test gelecekte tutarsız (flaky) sonuçlara yol açar.

## Ayrıca bakınız {#see-also}

- [Testlere genel bakış](./index.md) — test piramidi + ne zaman ne kullanılmalı
- [Entegrasyon kalıpları](./integration.md) — `createTestModule` ve veritabanı tarifleri
- [Çapraz çalışma zamanı testleri](./cross-runtime.md) — Node + Bun + Deno
- [React bileşeni testleri](./react.md) — `TestNetronProvider` kalıpları
- [common — promise yardımcıları](../utilities/common.md#promise-helpers) — `testing` paketinin üzerine inşa edildiği yapı taşları
