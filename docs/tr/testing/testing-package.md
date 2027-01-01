---
sidebar_position: 2
id: "tr/testing/testing-package"
slug: "/tr/docs/testing/testing-package"
title: "@omnitron-dev/testing Paketi"
description: "Çapraz çalışma zamanı test yardımcıları — asenkron yardımcılar, çalışma zamanı bağdaştırıcıları ve mock türleri."
locale: "tr"
canonicalId: "testing/testing-package"
canonicalSha256: "bec71e7a633bdbea"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Çapraz çalışma zamanı test yardımcıları. Aynı test kaynak kodu
**Vitest** (Node), **`bun:test`** (Bun üzerinde `bun test`) ve **Deno test**
üzerinde çalışır. Tiplenmiş mock ilkelleri, asenkron yardımcılar, çalışma zamanı
algılama ve Titan'a özgü test bağlantı yardımcıları sağlar.

`packages/testing/src/` kaynağına göre doğrulanmıştır.

## Paketin içeriği {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Testler için Promise + zamanlayıcı + olay yardımcıları
- `docker/` — Testlerde Postgres / Redis ayağa kaldırmak için yardımcılar
- `helpers/` — Genel test yardımcıları
- `performance/` — Karşılaştırma (benchmark) ve gecikme araçları
- `runtime/` — Çalışma zamanı bağdaştırıcıları (Node/Vitest, Bun, Deno)
- `titan/` — Titan'a özgü test araçları (`Application`, DI geçersiz kılmaları)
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

Aynı test kod yolu; `describe`, `it`, `test`, `expect`, dört yaşam döngüsü
kancası ve temel `vi` mock işlevleri (`fn`, `spyOn`, `isMockFunction` ve
zamanlayıcı metotları) için Node (Vitest aracılığıyla), Bun (`bun:test`
aracılığıyla) ve Deno (`Deno.test` aracılığıyla) üzerinde hiçbir değişiklik
yapılmadan çalışır — bu davranış, paketin her üç çalışma zamanında koşan
bağdaştırıcı yüzey testiyle güvence altına alınmıştır. (Modül mock'lama gibi
gelişmiş yalnızca Vitest API'leri Node/Vitest'e özgü kalır.)

**Sahte zamanlayıcı uyarısı:** `fakeTimers`, Node/Vitest ve Deno (`FakeTime`)
üzerinde çalışır; ancak **Bun** üzerinde `fakeTimers` çağrıları
`timerUtils`'e yönlendirilir ve `v0.4.46` sürümünde sessiz bir no-op olarak
davranır (`supportsFakeTimers()` / `skipIfNoFakeTimers()` ile kontrol edin).
Kök çalışma zamanı dışa aktarımları ayrıca `isNode`, `isBun`, `isDeno`,
`isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`, `timerUtils`,
`setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`, `clearAllTimers`
bileşenlerini ve doğrudan bağdaştırıcı alt yolları olan `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` ile `./runtime/deno` yollarını da içerir.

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

`MockFunction<T>`, `T`'nin türünü korur; böylece `mock.calls[0]`, `any[]`
yerine çıkarımlanan parametre demeti (tuple) olur.

## Asenkron yardımcılar — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Ayrıca paket kökünden de yeniden dışa aktarılır.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Bir koşul işlevi doğru olana kadar yoklama yapar veya süre dolduğunda hata fırlatır:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Varsayılanlar: 5 sn zaman aşımı, 50 ms aralık, `'Condition not met'` mesajı.
`waitForCondition(fn, timeout, interval)`, aynı kontrolü konumsal argümanlarla
yapar.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Bir olay yayıcı (emitter) üzerinde birden fazla olayı aynı anda bekler, istenen
sırada yükleriyle (payload) çözümlenir (ve zaman aşımı ya da kayıt hatası
durumunda `finally` bloğunda `EventListenerTracker` aracılığıyla tüm
zamanlayıcıları ve kalan dinleyicileri temizler):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` ve `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy`, tek bir olay için her yükü kaydeder ve `{ events, clear }`
nesnesini döndürür. `EventCollector` ise aynı işlemi birden fazla olay için
yapar ve doğrulama (assertion) metotları ekler:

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

Dinleyicileri kaydeder ve hepsini tek bir çağrıda kaldırır — bir test
paketinde sızıntının en yaygın nedeni kimsenin ayırmadığı bir dinleyicidir:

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

`RetryOptions`, `{ retries?, delay?, backoff?, onRetry? }` biçimindedir.
`retries` varsayılan olarak 3'tür; bu nedenle tanınmayan bir anahtar geçiren
bir çağrı yine de üç kez çalışır ve sorunsuz çalışmış gibi görünür — bu
sayfada daha önce `{ attempts: 3 }` belgelenmişti ancak bu alan hiç
okunmamaktadır.

`onRetry(error, attempt)` denemeler arasında tetiklenir; kararsız (flaky) bir
testin yalnızca geçtiğini değil, NEDEN yeniden denediğini bildirmesi
gerektiğinde kullanılacak kanca budur.

### `createDeferred()` / `defer()` — dışarıdan çözümlenen bir promise {#createdeferred--defer--a-promise-resolved-from-outside}

Aynı fikrin iki farklı biçimi ve aradaki fark geri aldığınız nesnedir:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()`, sınıf olmadan yalın bir `Deferred<T>` — `{ promise, resolve, reject }`
döndürür. `createDeferred()` ise tek bir özellik ekleyen bir `DeferredPromise<T>`
döndürür: `isSettled` getter'ı.

Tüm fark bundan ibarettir ve bunu açıkça belirtmekte fayda var çünkü akla
gelen ilk tahmin yanlıştır. İkinci bir `resolve` çağrısı HER İKİSİ tarafından da
yok sayılır — bu, sınıfın eklediği bir özellik değil, standart Promise
semantiğidir. Sınıfın eklediği şey, promise'i beklemeden (`await` etmeden)
sonuçlanıp sonuçlanmadığını SORABİLME yeteneğidir; bu da bir testin bir şeyin
HENÜZ gerçekleşmediğini doğrulaması gerektiğinde ihtiyaç duyduğu özelliktir.

Bu sorunun yanıtına ihtiyacınız yoksa `defer()` kullanın.

Bir testin bir geri çağrının (callback) bildirdiği bir şeyi beklemesi
gerektiğinde ikisi de doğru çözümdür; ancak bir koşul basitçe
yoklanabiliyorsa yanlış çözümdür — bunun için `waitFor` vardır ve olay hiç
gelmese bile askıda bir promise bırakmaz.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)` doğru dönene kadar tek bir olayın yayınlarını toplar ve
ardından bunlarla çözümlenir. Yukarıdaki `waitForEvents`, adı verilen HER
olaydan bir tane bekler; bu ise TEK bir olaydan koşulun istediği kadarını bekler.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Beklemek (sleep) yerine zamanı deterministik olarak ileri sarın (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; `setInterval`'ın özyinelemeli `setTimeout` ile öykünüldüğünü unutmayın).

## Hatalar — `errors.ts` {#errors--errorsts}

Paket kendi hata sınıflarını dışa aktarır:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError`, bekleme, zaman aşımı ve olay yardımcıları tarafından fırlatılır;
`NotFoundError`, `PerfTimer.measure` tarafından fırlatılır; `RetryError` ise
tüketici kullanımı için dışa aktarılan bir hata sınıfıdır (`retry()`, son
hatayı `RetryError` içine sarmak yerine `fn` tarafından fırlatılan ham son
hatayı yeniden fırlatır).

Bir çağrının reddedildiğini (reject) doğrulamak için
`@omnitron-dev/testing/helpers` içindeki `assertRejects` işlevini kullanın:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

İkinci argüman olarak her zaman beklenen bir metin, RegExp veya hata yapıcısı
geçirin (`expectedError` parametresinin atlanması, çözümlenmiş bir promise'in
doğrulama hatasının yakalanıp yutulmasına yol açan bir `v0.4.46` hatasına
sahiptir).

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

const dir = createTempDir();             // synchronous (returns path)
afterEach(() => cleanupTempDir(dir));    // synchronous

const restore = suppressConsole();       // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

Kapsamlı durum makinesi testleri için `verifyFiniteTraces(model, subject, bounds)`,
bir `FiniteTraceModel` modeline karşı sınırlı eylem izlerini keşfeder
(`readTraceBounds()` ortam sınırlarını okur) ve `recordTraceReceipt(report)`
doğrulanabilir bir iz makbuzu yazar.

## Titan'a özgü bağlantılar — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Modülleriniz, sağlayıcılarınız ve mock'larınızla bir kapsayıcı (container)
oluşturur ve bundan bir `Application` üretebilir:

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

`TestModule` ayrıca `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` ve `restore()` metotlarını da sunar.

:::warning{title="`v0.4.46` sürümünde `TestModule.createApplication()`"}
`createApplication()` uygulamayı başlat**maz** ve `v0.4.46` sürümünde
`Application`'ın yalnızca getter olan `container` özelliğine yeniden atama
yapmaya çalışır (ESM katı modunda `TypeError: Cannot set property container of #<Application> which has only a getter`
hatası fırlatır). `createTestModule` işlevini `mod.getContainer()` üzerinden
kapsayıcı düzeyindeki testler için kullanın; bir testin tam `Application`
yaşam döngüsüne ihtiyacı olduğunda ise
`Application.create({ modules, providers, disableGracefulShutdown: true })`
çağrısını kullanın.
:::

`testModule()` aynı işlevi akıcı (fluent) bir oluşturucu ile sunar
(`withModule`, `withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Doğrudan `Application`'ın kendisini istediğinizde kullanabileceğiniz daha ince
bir sarmalayıcıdır (ayrıca `TestApplication.create(rootModule, options?)`,
`has()`, `getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` ve
`mock()` metotlarını da sunar):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

`TestApplication` ile ilgili iki `v0.4.46` uyarısına dikkat edin:
`bootstrap()`, `gracefulShutdown: false` değerini geçirir (`Application` bunu
`disableGracefulShutdown` / `processHandlers` lehine yok sayar) ve
`override()`, var olmayan bir `container.bindings` eşlemesine dokunur
(`TypeError`); bunun yerine geçersiz kılmaları
`Application.create({ modules, providers })` üzerinden geçirin.

### Hazır Test Verileri (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` ve `TestTiming`, yaygın yapılar için kullanıma hazır test
verileridir — bkz. `packages/testing/src/titan/test-fixtures.ts`.

### Veritabanı testleri, mock'lar ve test düzenekleri {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` ayrıca veritabanları, temel servis mock'ları,
süreç yöneticisi test paketleri ve DI kapsayıcısı incelemesi için üst düzey
yardımcılar da dışa aktarır:

| Alan | Dışa Aktarımlar |
| --- | --- |
| **Veritabanı testleri** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Servis mock'ları** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis hazır verileri** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Süreç yöneticisi** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI düzenekleri ve doğrulamalar** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI ve kapsayıcı araçları** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="`@omnitron-dev/testing/async` ile ad çakışması"}
`@omnitron-dev/testing/titan`, Nexus'un kendi
`waitFor(condition, timeout?, interval?)` (konumsal argümanlar alır, düz
`Error` fırlatır) ve `createDeferred()` (`isSettled` olmadan düz
`{ promise, resolve, reject }` döndürür) işlevlerini yeniden dışa aktarır;
bunlar `@omnitron-dev/testing` ve `@omnitron-dev/testing/async` tarafından
dışa aktarılan `WaitOptions` tabanlı `waitFor` ve `DeferredPromise` döndüren
`createDeferred` işlevlerinden farklıdır.
:::

Somut `DatabaseTestingModule.forTest` ve `withTestDatabase` örnekleri için
[Entegrasyon desenleri](./integration.md#database-integration) sayfasına bakın.

## Docker yardımcıları — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Bir entegrasyon testi gerçek bir servise ihtiyaç duyduğunda veritabanı ve Redis yardımcılarını kullanın. Her factory, atanan portlarıyla birlikte bir `DockerContainer` ve bir `cleanup()` metodu döndürür.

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

`port: 'auto'` kullanıldığında, atanan loopback portunu `container.ports.get(6379)` üzerinden okuyun. PostgreSQL ve MySQL hazırlık yoklamaları (readiness probes) TCP kullanır; böylece geçici bir başlatma soketi veritabanını hazır olarak işaretleyemez. Hem `port` hem de `healthcheck` belirten özel bir `waitFor`, her iki koşulun da sağlanmasını bekler.

Paralel testler için birbirinden farklı isimler seçin. İsim çakışması durumunda yardımcı, mevcut container'a dokunmadan önce hata verir. Temizleme işlemi, yöneticinin oluşturduğu Docker ID'sini hedefler. Testleri adıyla mevcut bir ağa bağlayabilirsiniz. Ağ, kendi sahibinde kalır.

Omnitron deposunda `pnpm test:ci`, özel bir Compose projesi başlatır, çalışma alanı (workspace) test paketini çalıştırır ve bu projenin test kaynaklarını kaldırır. Başarısız bir başlatma, test paketi çalıştırma veya kapatma (teardown) işlemi sıfır olmayan bir çıkış kodu döndürür. Aynı makinede iki test paketi çalıştırırken, kök Compose dosyasında açıklandığı şekilde farklı test portları atayın.

`RedisTestManager` ayrıca `createRedisCluster()`, `createRedisSentinel()` ile yönetilen yaşam döngüsü yardımcıları olan `withRedis`, `withRedisCluster` ve `withRedisSentinel` üzerinden çok düğümlü topolojiler de oluşturur; `DatabaseTestManager` buna ek olarak `createMySQLContainer`, `createMariaDBContainer`, `withPostgres` ve `withMySQL` sağlar ve `DockerTestManager` (`withContainer` vb.) bunların paylaştığı daha alt seviye sürücüdür.

Container komutları için boş dizeler dahil olmak üzere argümanları birebir korumak amacıyla bir dizi (array) geçirin: `command: ['redis-server', '--save', '']`. Tek bir string kasıtlı olarak `sh -c` üzerinden çalıştırılır; bu biçimin içine güvenilmeyen değerleri asla enterpole etmeyin. Docker başlatmaları asenkron olarak çalışır, böylece bir düğüm başka bir düğümün hazırlık kontrollerini engelleyemez. Küme (cluster) oluşturma başarısız olursa, yardımcı denenen her oluşturma işleminin bitmesini bekler, dönen tüm düğümleri temizler ve kendi ağını kaldırır. Başlatma ve temizleme hataları birlikte görünür kalır.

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

Burada kullanışlı olan yaklaşım, tekrarlanan çalıştırmalar üzerinden alınan yüzdelik dilimdir (percentile): sabit bir milisaniye sınırıyla karşılaştırılan tek bir duvar saati (wall-clock) ölçümü, kod kadar makinenin hızını da ölçer. `MemoryLeakDetector` (`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`), iterasyonlar boyunca heap büyümesini takip eder (doğru ölçümler için Node'u `--expose-gc` ile çalıştırın).

## Ortam değişkeni yardımcıları — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Test yığını için paylaşılan uç noktalar (endpoints). Bir test çalıştırmasının geliştiricinin kendi Redis veya Postgres örneğine ulaşamaması için portlar kasıtlı olarak varsayılanlardan farklıdır:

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

Her değer ilgili ortam değişkeni aracılığıyla geçersiz kılınabilir (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB` — bunların her biri ayrıca `@omnitron-dev/testing/env` içinden birer sabit olarak dışa aktarılır).

Veritabanı testlerinde sabit bir portu tekrarlamak yerine paylaşılan `TEST_POSTGRES_URL` değerini kullanın. Açıkça belirtilen `TEST_POSTGRES_URL` önceliklidir; mevcut `TEST_DATABASE_URL` CI değişkeni de paylaşılan çözümleyici tarafından kabul edilmeye devam eder. `testPostgresUrl(name)` yalnızca veritabanı adını değiştirir; seçilen sunucuyu, kimlik bilgilerini ve sorgu seçeneklerini korur. Omnitron'un PostgreSQL entegrasyon yoklamaları, söz konusu test servisi kullanılamadığında CI'da başarısız olur. Yerel çalıştırmalar ise etkilenen test paketlerini atlandı (skipped) olarak raporlar ve test altyapısının nasıl başlatılacağını açıklar.

Çalışma alanı testleri Turbo'nun katı ortam (strict environment) modunu kullanır. Bildirilen `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` ve `USE_MOCK_REDIS` ayarları test süreçlerine ulaşır ve önbellek anahtarlarını (cache keys) etkiler. Docker bağlantı ayarları ve geçici dizinler açıkça aktarılır. Bu nedenle özel bir test portu, hem doğrudan paket testinde hem de tam çalışma alanı komutunda aynı uç noktayı seçer.

## Temel Vitest yapılandırması {#vitest-configuration-baseline}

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

> **`loadRuntimeAdapter()` için not:** Node çalışma zamanı adaptörü `global.describe`, `global.test`, `global.it`, `global.expect` ve `global.vi` değerlerini okur. `loadRuntimeAdapter()` çağıran test paketlerinin Vitest yapılandırmasında `globals: true` seçeneğini etkinleştirmesi (veya yalnızca Node'a özgü paketlerde açık Vitest içe aktarmaları kullanması) gerekir.

Testler globalleri etkinleştirdiğinde, TypeScript yapılandırmasında `"types": ["node", "vitest/globals"]` bildirimini ekleyin. Paket çözümlemesi hem hoisted hem de izole bağımlılık düzenlerini destekler; açıkça `node_modules/vitest/globals.d.ts` dahil etmek tek bir düzeni varsayar. Omnitron bu seçenekleri `tsconfig.vitest.json` üzerinden paylaşır. Artımlı kontrollerin farklı bir dosya kümesine ait tanılamaları (diagnostics) yeniden kullanamaması için test `tsBuildInfoFile` dosyasını derleme önbelleğinden ayrı tutun.

## Çapraz çalışma zamanı testleri — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Şu komutlarla çalıştırın:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Aynı kaynak kod, üç çalışma zamanı, birebir aynı doğrulamalar (assertions).

## En iyi uygulamalar {#best-practices}

- **Birden fazla modüle dokunan her test için `createTestModule` (veya `TestApplication`) kullanın** — gerçek DI bağlantısını kurar ve `cleanup()` ile temiz bir şekilde sonlandırır.
- **Ortada değil, sınırlarda geçersiz kılın (override).** Dış sınır olan mailer'ı geçersiz kılın; dahili bir servisi geçersiz kılmayın.
- **Doğru veritabanı yardımcısını seçin:** Hızlı SQLite testleri için `createTestDatabase({ forceSqlite: true })` veya `withTestDatabase` kullanın; davranış gerçek Postgres semantiğine (RLS, advisory locks, jsonb) bağlı olduğunda ise `TEST_POSTGRES_URL`'e karşı `DatabaseTestingModule.forTest` veya `DatabaseTestManager.createPostgresContainer` tercih edin.
- **Olay doğrulamaları için `waitForEvents` / `createEventSpy` kullanın**; `setTimeout` kullanmaktan kaçının.
- **`try/catch + expect.fail` yerine `assertRejects` (`@omnitron-dev/testing/helpers`) veya `assertThrows` (`@omnitron-dev/testing/titan`) kullanın** — daha okunabilirdir ve daha fazla bilgi yakalar.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Promise'lerin çözülmesi için uyutmak (sleep).** `flushPromises`, `waitFor` veya `waitForCondition` kullanın.
- **Uygun sıfırlama yapmadan testler arasında paylaşılan `Application`.** Değiştirilmiş DI durumu testler arasında sızar.
- **Birim testlerinde gerçek ağ kullanımı.** Mock'lar kullanın; gerçek ağı entegrasyon / E2E testlerine saklayın.
- **Sıraya bağımlı testler.** Vitest testleri paralelleştirir; sıraya bağımlı bir test gelecekte kararsızlığa (flake) yol açacaktır.

## Ayrıca bakınız {#see-also}

- [Testlere genel bakış](./index.md) — test piramidi + neyin ne zaman kullanılacağı
- [Entegrasyon kalıpları](./integration.md) — `createTestModule` ve veritabanı tarifleri
- [Çapraz çalışma zamanı testleri](./cross-runtime.md) — Node + Bun + Deno
- [React bileşen testleri](./react.md) — `TestNetronProvider` kalıpları
- [common — promise yardımcıları](../utilities/common.md#promise-helpers) — `testing` paketinin üzerine inşa edildiği yapı taşları
