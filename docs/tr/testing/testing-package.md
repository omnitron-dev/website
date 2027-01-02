---
sidebar_position: 2
id: "tr/testing/testing-package"
slug: "/tr/docs/testing/testing-package"
title: "@omnitron-dev/testing Paketi"
description: "Çalışma zamanları arası test araçları — asenkron yardımcılar, çalışma zamanı bağdaştırıcıları ve mock tipleri."
locale: "tr"
canonicalId: "testing/testing-package"
canonicalSha256: "708c72172b855fda"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Çalışma zamanları arası test yardımcıları. Aynı test kaynak kodu
**Vitest** (Node), **`bun:test`** (Bun üzerinde `bun test`) ve **Deno test**
üzerinde çalışır. Tipli mock temel yapılarını, asenkron yardımcıları,
çalışma zamanı algılamayı ve Titan'a özgü test bağlantılarını sağlar.

`packages/testing/src/` üzerinden doğrulanmıştır.

## İçindekiler {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Testler için Promise + zamanlayıcı + olay yardımcıları
- `docker/` — Testlerde Postgres / Redis başlatmaya yönelik yardımcılar
- `helpers/` — Genel test yardımcıları
- `performance/` — Karşılaştırma testleri ve gecikme araçları
- `runtime/` — Çalışma zamanı bağdaştırıcıları (Node/Vitest, Bun, Deno)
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

Aynı test kod yolu `describe`, `it`, `test`, `expect`, dört yaşam döngüsü
kancası ve temel `vi` mock'lama (`fn`, `spyOn`, `isMockFunction` ve
zamanlayıcı metotları) için Node (Vitest aracılığıyla), Bun (`bun:test`
aracılığıyla) ve Deno (`Deno.test` aracılığıyla) üzerinde değişiklik
yapılmadan çalışır — bu davranış paketin her üç çalışma zamanındaki
bağdaştırıcı yüzey testi ile zorunlu kılınmıştır. (Modül mock'lama gibi
gelişmiş yalnızca Vitest'e özgü API'ler Node/Vitest'e özel kalmaya devam
eder.)

**Sahte zamanlayıcılar uyarısı:** `fakeTimers` Node/Vitest ve Deno
(`FakeTime`) üzerinde çalışır; ancak **Bun** üzerinde `fakeTimers`
çağrıları `timerUtils` üzerine yönlendirir ve `v0.4.47` sürümünde sessiz
bir no-op olarak davranır (`supportsFakeTimers()` / `skipIfNoFakeTimers()`
ile kontrol edin). Kök çalışma zamanı dışa aktarımları ayrıca `isNode`,
`isBun`, `isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`,
`sleep`, `timerUtils`, `setupFakeTimers`, `teardownFakeTimers`,
`advanceTimersByTime`, `clearAllTimers` öğelerini ve doğrudan bağdaştırıcı
alt yolları olan `./runtime/vitest`, `./runtime/node`, `./runtime/bun` ve
`./runtime/deno` yollarını içerir.

## Tipli mock fonksiyonu {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Node, Bun ve Deno genelinde taşınabilir son çağrı doğrulamaları için
`mock.calls.at(-1)` kullanmayı tercih edin. Dışa aktarılan `MockFunction<T>`
arayüzünün `mock.lastCall` alanını bir fonksiyon
(`() => Parameters<T> | undefined`, Deno bağdaştırıcısıyla uyumlu) olarak
tiplemesine karşın Vitest'in `vi.fn()` fonksiyonunun `mock.lastCall`
alanını bir dizi özelliği (`Parameters<T> | undefined`) olarak sunduğunu
unutmayın; bu nedenle `vi.fn()` sonucunu doğrudan `MockFunction<T>` tipine
atamak veya `mock.lastCall()` çağırmak Vitest'te başarısız olur.

## Asenkron yardımcılar — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Paket kökünden de yeniden dışa aktarılır.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Bir koşul doğru olana kadar yoklama yapar veya süre dolduğunda hata
fırlatır:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Varsayılanlar: 5 sn zaman aşımı, 50 ms aralık, `'Condition not met'`
mesajı. `waitForCondition(fn, timeout, interval)` aynı kontrolü konumsal
argümanlarla gerçekleştirir.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Bir yayıcı üzerinde birden fazla olayı aynı anda bekler, yükleriyle
birlikte istenen sırada çözümlenir (ve zaman aşımı ya da kayıt hatası
durumunda `finally` bloğunda `EventListenerTracker` aracılığıyla tüm
zamanlayıcıları ve kalan dinleyicileri temizler):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` ve `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` tek bir olay için her yükü kaydeder ve `{ events, clear }`
nesnesini döndürür. `EventCollector` aynı işlemi birden fazla olay için
yapar ve doğrulama metotları ekler:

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

Dinleyicileri kaydeder ve tek bir çağrıda hepsini kaldırır — sızıntı yapan
bir test paketinin yaygın nedeni, kimsenin ayırmadığı bir dinleyicidir:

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

`RetryOptions`, `{ retries?, delay?, backoff?, onRetry? }` şeklindedir.
`retries` varsayılan olarak 3 değerini alır; bu nedenle tanınmayan bir
anahtar geçiren bir çağrı yine de üç kez çalışır ve işe yaramış gibi
görünür — bu sayfa daha önce hiç okunmayan `{ attempts: 3 }` seçeneğini
belgeliyordu.

`onRetry(error, attempt)` denemeler arasında tetiklenir; kararsız bir
testin yalnızca geçtiğini değil NEDEN yeniden denediğini belirtmesi
gerektiğinde kullanılacak kanca budur.

### `createDeferred()` / `defer()` — dışarıdan çözümlenen bir promise {#createdeferred--defer--a-promise-resolved-from-outside}

Aynı fikrin iki biçimi vardır ve aradaki fark geri aldığınız nesnedir:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` yalnızca yalın bir `Deferred<T>` — `{ promise, resolve, reject }`
döndürür, sınıf içermez. `createDeferred()` ise tek bir şey ekleyen
`DeferredPromise<T>` döndürür: `isSettled` getter'ı.

Bütün fark budur ve açıkça belirtmeye değer; çünkü ilk akla gelen tahmin
yanlıştır. İkinci bir `resolve` çağrısı HER İKİSİ tarafından da yok
sayılır — bu sınıfın eklediği bir özellik değil, standart Promise
semantiğidir. Sınıfın eklediği şey, bir testin henüz gerçekleşmemiş bir
durumu doğrulaması gerektiğinde ihtiyaç duyduğu, promise'i beklemeden
sonlanıp sonlanmadığını SORABİLME yeteneğidir.

Bu sorunun yanıtına ihtiyacınız yoksa `defer()` kullanın.

Bir testin bir geri çağrının işaret ettiği bir şeyi beklemesi gerektiğinde
ikisi de doğru yanıttır; ancak bir koşul basitçe yoklanabiliyorsa ikisi de
yanlış yanıttır — bunun için `waitFor` vardır ve olay hiç gelmezse askıda
bir promise bırakmaz.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Tek bir olayın yayınlarını `condition(events)` doğru dönene kadar toplar,
ardından bunlarla çözümlenir. Yukarıdaki `waitForEvents` belirtilen HER
olaydan bir tane bekler; bu ise koşulun istediği kadar TEK bir olaydan
bekler.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Uyutmak yerine zamanı deterministik olarak ileri sarar (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`,
`clearAll()`, `reset()`; `setInterval` işlevinin özyinelemeli `setTimeout`
aracılığıyla öykünüldüğünü unutmayın).

## Hatalar — `errors.ts` {#errors--errorsts}

Paket kendi hata sınıflarını dışa aktarır:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` bekleme, zaman aşımı ve olay yardımcıları tarafından
fırlatılır; `NotFoundError`, `PerfTimer.measure` tarafından fırlatılır ve
`RetryError` tüketici kullanımı için dışa aktarılan bir hata sınıfıdır
(`retry()`, son hatayı `RetryError` içine sarmalamak yerine `fn` tarafından
fırlatılan ham son hatayı yeniden fırlatır).

Bir çağrının reddedildiğini doğrulamak için `@omnitron-dev/testing/helpers`
içinden `assertRejects` kullanın:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

İkinci argüman olarak her zaman beklenen bir dize, RegExp veya hata
yapıcısı geçin (`expectedError` argümanını atlamak, çözümlenen bir
promise'in doğrulama hatasının yakalanıp yutulmasına yol açan bir
`v0.4.47` hatasına sahiptir).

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

Kapsamlı durum makinesi testleri için `verifyFiniteTraces(model, subject, bounds)`
sınırlı eylem izlerini bir `FiniteTraceModel` karşısında keşfeder
(`readTraceBounds()` ortam sınırlarını okur) ve `recordTraceReceipt(report)`
doğrulanabilir bir iz makbuzu yazar.

## Titan'a özgü bağlantı araçları — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Hızlı konteyner düzeyinde birim testleri için düz Nexus `IModule` nesneleri, sağlayıcılar ve
mock'lar ile bir `TestContainer` oluşturur:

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

`TestModule` ayrıca `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` ve `restore()` yöntemlerini de sunar.

:::warning{title="`v0.4.47` sürümünde `createTestModule` ve `TestModule.createApplication()`"}
- `createTestModule({ modules })` doğrudan `Container.loadModule` yöntemini çağırır; bu
  yöntem yalnızca modülün kendi `module.name` / `module.providers` / `module.imports`
  alanlarını okur ve `@Module(...)` dekoratör üst verilerini yoksayar. `@Module` ile
  dekore edilmiş bir sınıf için `new AppModule()` geçirmek sıfır sağlayıcı kaydeder; `.name`
  alanı olmayan `DynamicModule` tanımlayıcıları (`DatabaseTestingModule.forTest(...)` veya
  `TitanDatabaseModule.forRoot(...)` gibi) ise TypeScript derlemesinde başarısız olur ve
  çalışma zamanında `Circular module dependency detected: undefined -> undefined` hatası
  fırlatır. `@Module` sınıflarını ve `DynamicModule` yapılarını
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (veya `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`)
  üzerinden yükleyin.
- `TestModule.createApplication()` uygulamayı **başlatmaz** ve `v0.4.47` sürümünde
  `Application` sınıfının yalnızca getter olarak tanımlanmış `container` özelliğine yeniden
  atama yapmaya çalışır (ESM strict modunda `TypeError`). `createTestModule` yöntemini
  `mod.getContainer()` aracılığıyla konteyner düzeyindeki testler için ayırın.
:::

`testModule()` aynı işlevi akıcı (fluent) bir oluşturucu ile sunar (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Doğrudan Application'ın kendisine ihtiyaç duyduğunuzda kullanabileceğiniz daha ince bir
sarmalayıcıdır (ayrıca `TestApplication.create(rootModule, options?)`, `has()`,
`getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` ve `mock()` yöntemlerini
de sunar):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

`TestApplication` ile ilgili `v0.4.47` sürümündeki iki önemli noktaya dikkat edin:
`bootstrap()` yöntemi `gracefulShutdown: false` geçirir (`Application` bunu
`disableGracefulShutdown` / `processHandlers` lehine yoksayar) ve `override()` yöntemi
var olmayan bir `container.bindings` haritasına erişmeye çalışır (`TypeError`); modül
sağlayıcılarını temiz bir şekilde geçersiz kılmak (override) için `app.start()` öncesinde
`new Application({ processHandlers: false, disableGracefulShutdown: true })` ile birlikte
`app.registerModule(...)` ve `app.register(token, def, { override: true })` kullanın.

### Test verileri (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` ve `TestTiming`, yaygın veri yapıları için hazır test verileridir —
bkz. `packages/testing/src/titan/test-fixtures.ts`.

### Veritabanı testleri, mock'lar ve test düzenekleri {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` ayrıca veritabanları, çekirdek servis mock'ları,
süreç yöneticisi (process-manager) test paketleri ve DI konteyner incelemesi için
üst düzey yardımcılar da dışa aktarır:

| Alan | Dışa Aktarımlar |
| --- | --- |
| **Veritabanı testleri** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Servis mock'ları** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis test verileri** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Süreç yöneticisi** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI düzenekleri ve doğrulamalar** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI ve konteyner araçları** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="`@omnitron-dev/testing/async` ile ad çakışması"}
`@omnitron-dev/testing/titan`, Nexus'un kendi `waitFor(condition, timeout?, interval?)`
(konumsal argümanlar alır, düz `Error` fırlatır) ve `createDeferred()` (`isSettled`
olmadan düz `{ promise, resolve, reject }` döndürür) işlevlerini yeniden dışa aktarır;
bunlar `@omnitron-dev/testing` ve `@omnitron-dev/testing/async` paketlerinden dışa
aktarılan `WaitOptions` tabanlı `waitFor` ve `DeferredPromise` döndüren `createDeferred`
işlevlerinden farklıdır.
:::

Somut `DatabaseTestingModule.forTest` ve `withTestDatabase` örnekleri için
[Entegrasyon kalıpları](./integration.md#database-integration) sayfasına bakın.

## Docker yardımcıları — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Bir entegrasyon testi gerçek bir servise ihtiyaç duyduğunda veritabanı ve Redis yardımcılarını kullanın. Her fabrika işlevi, atanmış portlarını ve bir `cleanup()` yöntemini içeren bir `DockerContainer` döndürür.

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

`port: 'auto'` kullanıldığında, atanan loopback portunu `container.ports.get(6379)` üzerinden okuyun. PostgreSQL ve MySQL hazırlık kontrolleri (readiness probes) TCP kullanır; böylece geçici bir başlatma soketi veritabanını hazır olarak işaretleyemez. Hem `port` hem de `healthcheck` belirten özel bir `waitFor`, her iki koşulun da sağlanmasını bekler.

Paralel testler için birbirinden farklı adlar seçin. Bir ad çakışması, yardımcı mevcut konteynere dokunamadan önce hata verir. Temizleme işlemi, yöneticinin oluşturduğu Docker kimliğini (ID) hedefler. Testleri adıyla mevcut bir ağa bağlayabilirsiniz. Ağ, sahibinde kalmaya devam eder.

Omnitron deposunda `pnpm test:ci` komutu özel bir Compose projesi başlatır, çalışma alanı (workspace) test paketini çalıştırır ve bu projenin test kaynaklarını kaldırır. Başarısız bir başlatma, test paketi veya kapatma (teardown) işlemi sıfır olmayan bir çıkış durumu döndürür. Aynı ana makinede iki test paketini çalıştırırken, kök Compose dosyasında açıklandığı gibi farklı test portları atayın.

`RedisTestManager` ayrıca çok düğümlü topolojiler de oluşturur —
`createRedisCluster()`, `createRedisSentinel()` ve yönetilen yaşam döngüsü yardımcıları
`withRedis`, `withRedisCluster`, `withRedisSentinel` —; `DatabaseTestManager` buna ek
olarak `createMySQLContainer`, `createMariaDBContainer`, `withPostgres` ve `withMySQL`
sağlar; `DockerTestManager` (`withContainer` vb.) ise hepsinin ortak kullandığı alt düzey
sürücüdür.

Konteyner komutları için boş dizeler dahil tam argümanları korumak amacıyla bir dizi
geçirin: `command: ['redis-server', '--save', '']`. Dize (string) biçimi kasıtlı olarak
`sh -c` üzerinden çalıştırılır; bu biçime asla güvenilmeyen değerler yerleştirmeyin. Docker
başlatmaları eşzamansız çalışır; böylece bir düğüm başka bir düğümün hazırlık kontrollerini
engelleyemez. Küme oluşturma başarısız olursa yardımcı, başlatılması denenen tüm işlemleri
bekler, döndürülen tüm düğümleri temizler ve kendi ağını kaldırır. Başlatma ve temizleme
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

Burada anlamlı olan, tekrarlanan çalıştırmalar üzerinden alınan yüzdelik dilimdir
(percentile): sabit bir milisaniye sınırıyla karşılaştırılan tek bir gerçek zamanlı
(wall-clock) ölçüm, kodu olduğu kadar makineyi de ölçer. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`), yinelemeler boyunca heap büyümesini
izler (doğru ölçümler için Node'u `--expose-gc` ile çalıştırın).

## Ortam değişkeni yardımcıları — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Test yığını için paylaşılan uç noktalardır. Bir test çalıştırmasının geliştiricinin kendi
Redis veya Postgres örneğine erişememesi için portlar kasıtlı olarak varsayılanlardan
farklı tutulmuştur:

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

Her değer eşleşen ortam değişkeni aracılığıyla geçersiz kılınabilir
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — her biri `@omnitron-dev/testing/env` paketinden sabit olarak da
dışa aktarılır).

Veritabanı testlerinde sabit bir portu tekrarlamak yerine paylaşılan `TEST_POSTGRES_URL`
değerini kullanın. Açıkça belirtilen bir `TEST_POSTGRES_URL` önceliklidir; mevcut
`TEST_DATABASE_URL` CI değişkeni ise paylaşılan çözümleyici tarafından kabul edilmeye
devam eder. `testPostgresUrl(name)` yalnızca veritabanı adını değiştirir ve seçilen
sunucuyu, kimlik bilgilerini ve sorgu seçeneklerini korur. Omnitron'un PostgreSQL
entegrasyon kontrolleri, ilgili test servisi kullanılamadığında CI'ı başarısız olarak
sonlandırır. Yerel çalıştırmalar ise etkilenen test paketlerini atlandı (skipped) olarak
raporlar ve test altyapısının nasıl başlatılacağını açıklar.

Çalışma alanı testleri Turbo'nun katı ortam (strict environment) modunu kullanır. Bildirilen
`TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` ve `USE_MOCK_REDIS` ayarları test süreçlerine
ulaşır ve önbellek anahtarlarını etkiler. Docker bağlantı ayarları ve geçici dizinler
açıkça aktarılır. Bu nedenle özel bir test portu, hem doğrudan bir paket testinde hem de
tam çalışma alanı komutunda aynı uç noktayı seçer.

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
    globals:       false,             // explicit imports; set `true` in suites using `loadRuntimeAdapter()`
  },
});
```

> **`loadRuntimeAdapter()` için not:** Node çalışma zamanı bağdaştırıcısı
> `global.describe`, `global.test`, `global.it`, `global.expect` ve
> `global.vi` değerlerini okur. `loadRuntimeAdapter()` çağıran test paketleri Vitest
> yapılandırmalarında `globals: true` seçeneğini etkinleştirmelidir (veya yalnızca Node'a
> özgü paketlerde açık Vitest içe aktarmaları kullanmalıdır).

Testler global değişkenleri etkinleştirdiğinde, TypeScript yapılandırmalarında
`"types": ["node", "vitest/globals"]` bildirimini yapın. Paket çözümlemesi hem hoisted
hem de izole bağımlılık düzenlerini destekler; açık bir `node_modules/vitest/globals.d.ts`
dahil etmesi tek bir düzeni varsayar. Omnitron bu seçenekleri `tsconfig.vitest.json`
üzerinden paylaşır. Artımlı denetimlerin farklı bir dosya kümesinden gelen tanı bilgilerini
yeniden kullanamaması için test `tsBuildInfoFile` dosyasını derleme önbelleğinden ayrı tutun.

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

Aynı kaynak kod, üç çalışma zamanı, özdeş doğrulamalar.

## En iyi uygulamalar {#best-practices}

- Birden fazla modüle dokunan her test için **`createTestModule` (veya `TestApplication`)
  kullanın** — gerçek DI bağlantılarını kurar ve `cleanup()` aracılığıyla temiz bir şekilde
  sonlandırır.
- Ortadaki katmanları değil, **sınır noktalarını geçersiz kılın (override)**. Dahili bir
  servisi değil, e-posta göndericiyi (dış sınır) geçersiz kılın.
- **Doğru veritabanı yardımcısını seçin:** Hızlı SQLite testleri için
  `createTestDatabase({ forceSqlite: true })` veya `withTestDatabase`; davranış gerçek
  Postgres semantiğine (RLS, advisory lock'lar, jsonb) bağlı olduğunda
  `TEST_POSTGRES_URL` üzerinde `DatabaseTestingModule.forTest` veya
  `DatabaseTestManager.createPostgresContainer` kullanın.
- Olay (event) doğrulamaları için **`waitForEvents` / `createEventSpy`** kullanın;
  `setTimeout` kullanmaktan kaçının.
- `try/catch + expect.fail` yerine **`assertRejects` (`@omnitron-dev/testing/helpers`)
  veya `assertThrows` (`@omnitron-dev/testing/titan`) kullanın** — daha okunaklıdır ve
  daha fazla bilgi yakalar.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Promise'lerin çözümlenmesi için uyutma (sleep) kullanmak.** Bunun yerine
  `flushPromises`, `waitFor` veya `waitForCondition` kullanın.
- Uygun sıfırlama olmadan **testler arasında paylaşılan `Application` kullanmak.**
  Değiştirilen DI durumu sızıntıya yol açar.
- **Birim testlerinde gerçek ağ çağrıları yapmak.** Mock'lar kullanın; gerçek ağı
  entegrasyon / E2E testlerine ayırın.
- **Sıraya bağlı testler yazmak.** Vitest testleri paralelleştirir; sıraya bağlı bir test
  gelecekte kararsız (flaky) sonuçlar doğurur.

## Ayrıca bkz. {#see-also}

- [Testlere genel bakış](./index.md) — test piramidi ve neyin ne zaman kullanılacağı
- [Entegrasyon kalıpları](./integration.md) — `createTestModule` ve veritabanı tarifleri
- [Çapraz çalışma zamanı testleri](./cross-runtime.md) — Node + Bun + Deno
- [React bileşen testleri](./react.md) — `TestNetronProvider` kalıpları
- [common — promise yardımcıları](../utilities/common.md#promise-helpers) — `testing` paketinin üzerine inşa edildiği yapı taşları
