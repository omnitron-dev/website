---
sidebar_position: 2
id: "tr/testing/testing-package"
slug: "/tr/docs/testing/testing-package"
title: "@omnitron-dev/testing Paketi"
description: "Çapraz çalışma zamanlı test yardımcıları — asenkron yardımcılar, çalışma zamanı adaptörleri ve mock türleri."
locale: "tr"
canonicalId: "testing/testing-package"
canonicalSha256: "89e81b9f1d970243"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Çapraz çalışma zamanlı test yardımcıları. Aynı test kaynak kodu **Vitest** (Node), **`bun:test`** (Bun üzerinde `bun test`) ve **Deno test** üzerinde çalışır. Tiplenmiş mock ilkelleri, asenkron yardımcılar, çalışma zamanı algılama ve Titan'a özgü test bağlantı bileşenleri sunar.

`packages/testing/src/` içeriğine göre doğrulanmıştır.

## Paketin İçeriği {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Testler için Promise + zamanlayıcı + olay yardımcıları
- `docker/` — Testlerde Postgres / Redis ayağa kaldırma yardımcıları
- `helpers/` — Genel test yardımcıları
- `performance/` — Karşılaştırmalı testler (benchmark) ve gecikme araçları
- `runtime/` — Çalışma zamanı adaptörleri (Node/Vitest, Bun, Deno)
- `titan/` — Titan'a özgü test araçları (Application, DI geçersiz kılmaları)
- `env.ts` — Test ortamı yardımcıları
- `errors.ts` — Hata eşleştirme yardımcıları
- `globals.d.ts` — Vitest / Jest global tanımları (içe aktarma gerektirmez)
:::

## Çalışma zamanı algılama {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Aynı test kod yolu; `describe`, `it`, `test`, `expect`, dört yaşam döngüsü kancası (hook) ve temel `vi` mocklama işlevleri (`fn`, `spyOn`, `isMockFunction` ve zamanlayıcı metotları) için Node (Vitest aracılığıyla), Bun (`bun:test` aracılığıyla) ve Deno (`Deno.test` aracılığıyla) üzerinde hiçbir değişiklik yapılmadan çalışır — bu uyumluluk, paketin her üç çalışma zamanında koşan adaptör yüzey testiyle güvence altına alınır. (Modül mocklama gibi yalnızca Vitest'e özgü gelişmiş API'ler Node/Vitest'e özel kalmaya devam eder.)

**Sahte zamanlayıcı uyarısı:** `adapter.fakeTimers` / `adapter.vi`, Node/Vitest ve Deno (`FakeTime`) üzerinde çalışır; ancak **Bun** üzerinde `timerUtils` yardımcısına yönlendirilir ve `v0.4.49` sürümünde sessiz bir no-op (etkisiz işlem) olarak davranır. Ayrıca `supportsFakeTimers()` / `skipIfNoFakeTimers()` fonksiyonlarının ve kök dizindeki `timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime` ile `clearAllTimers` yardımcılarının yalnızca Node/Vitest üzerinde algılama ve işlem yaptığını unutmayın (hem Bun hem de Deno üzerinde `false`/`true`/no-op dönerler). Kök çalışma zamanı dışa aktarımları arasında `isNode`, `isBun`, `isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep` ve doğrudan adaptör alt yolları olan `./runtime/vitest`, `./runtime/node`, `./runtime/bun` ve `./runtime/deno` da bulunur.

## Tiplenmiş mock fonksiyonu {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Node, Bun ve Deno genelinde taşınabilir son çağrı doğrulamaları için `mock.calls.at(-1)` kullanımını tercih edin. Dışa aktarılan `MockFunction<T>` arayüzünün `mock.lastCall` alanını bir fonksiyon (`() => Parameters<T> | undefined`, Deno adaptörüyle uyumlu olacak şekilde) olarak tiplendirdiğini, buna karşılık Vitest'in `vi.fn()` fonksiyonunun `mock.lastCall` alanını bir dizi özelliği (`Parameters<T> | undefined`) olarak sunduğunu unutmayın; dolayısıyla `vi.fn()` sonucunu doğrudan `MockFunction<T>` türüne atamak veya `mock.lastCall()` şeklinde çağırmak Vitest'te hata verir.

## Asenkron yardımcılar — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Paket kökünden de yeniden dışa aktarılır.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Bir koşul doğrulaması (predicate) `true` dönene kadar yoklama yapın veya süre dolduğunda hata fırlatın:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Varsayılanlar: 5 sn zaman aşımı, 50 ms yoklama aralığı, `'Condition not met'` hata mesajı. `waitForCondition(fn, timeout, interval)`, aynı kontrolü konumsal argümanlarla gerçekleştirir.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Bir emitter üzerinde birden fazla olayı aynı anda bekleyin; olay yüklerini (payload) istenen sırayla döndürerek çözümlenir (zaman aşımı veya kayıt hatası durumunda `finally` bloğunda `EventListenerTracker` aracılığıyla tüm zamanlayıcıları ve kalan dinleyicileri temizler):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` ve `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy`, tek bir olayın her yükünü kaydeder ve `{ events, clear }` nesnesini döndürür. `EventCollector` ise aynı işlemi birden fazla olay için yapar ve doğrulama metotları ekler:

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

Dinleyicileri kaydeder ve tek bir çağrıyla hepsini kaldırır — sızıntı yapan bir test paketinin en yaygın nedeni kimsenin ayırmadığı bir dinleyicidir:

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

`RetryOptions` yapısı `{ retries?, delay?, backoff?, onRetry? }` şeklindedir. `retries` varsayılan olarak 3 değerini alır; bu nedenle tanınmayan bir anahtar gönderen bir çağrı yine de üç kez çalışır ve sorunsuz çalışmış gibi görünür — bu sayfa daha önce hiç okunmayan `{ attempts: 3 }` anahtarını belgeliyordu.

`onRetry(error, attempt)` denemeler arasında tetiklenir; kararsız (flaky) bir testin yalnızca geçtiğini değil, NEDEN yeniden denendiğini de bildirmesi gerektiğinde kullanılacak kanca budur.

### `createDeferred()` / `defer()` — dışarıdan çözümlenen bir promise {#createdeferred--defer--a-promise-resolved-from-outside}

Aynı fikrin iki farklı biçimi vardır ve aradaki fark geri aldığınız nesnededir:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()`, yalın bir `Deferred<T>` döndürür — yani `{ promise, resolve, reject }`, sınıf içermez. `createDeferred()` ise buna tek bir şey ekleyen bir `DeferredPromise<T>` döndürür: `isSettled` getter'ı.

Tüm fark bundan ibarettir ve bunu açıkça belirtmekte fayda var çünkü akla ilk gelen tahmin yanlıştır. İkinci bir `resolve` çağrısı HER İKİSİ tarafından da yok sayılır — bu sınıfın eklediği bir özellik değil, standart Promise semantiğidir. Sınıfın eklediği tek şey, bir promise'i `await` etmeden sonlanıp sonlanmadığını SORABİLME yeteneğidir; bir test, bir şeyin HENÜZ gerçekleşmediğini doğrulamak zorunda olduğunda buna ihtiyaç duyar.

Bu sorunun yanıtına ihtiyacınız olmadığı sürece `defer()` kullanın.

Bir testin bir callback tarafından bildirilen bir şeyi beklemesi gerektiğinde ikisi de doğru çözümdür; ancak bir koşul basitçe yoklanabiliyorsa yanlış çözümdür — bunun için `waitFor` mevcuttur ve olay hiç gerçekleşmezse ortada asılı kalmış bir promise bırakmaz.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)` `true` dönene kadar tek bir olayın yayılımlarını toplar ve ardından bunlarla çözümlenir. Yukarıdaki `waitForEvents` adlandırılmış HER olaydan birer tane beklerken, bu fonksiyon TEK bir olaydan koşulun istediği kadarını bekler.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Beklemek (sleep) yerine zamanı deterministik olarak ileri sarın (`install()`, `restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`, `reset()`; `setInterval` fonksiyonunun özyinelemeli `setTimeout` ile öykünüldüğünü unutmayın).

## Hatalar — `errors.ts` {#errors--errorsts}

Paket kendi hata sınıflarını dışa aktarır:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError`, bekleme, zaman aşımı ve olay yardımcıları tarafından fırlatılır; `NotFoundError`, `PerfTimer.measure` tarafından fırlatılır; `RetryError` ise tüketicilerin kullanımı için dışa aktarılan bir hata sınıfıdır (`retry()`, son hatayı `RetryError` içine sarmak yerine `fn` tarafından fırlatılan ham hatayı doğrudan yeniden fırlatır).

Bir çağrının reddedildiğini (reject) doğrulamak için `@omnitron-dev/testing/helpers` altından `assertRejects` kullanın:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

İkinci argüman olarak her zaman beklenen bir metin (string), RegExp veya standart bir `ErrorConstructor` (`typeof Error`, örneğin `Error`, `TypeError`) geçin (`expectedError` parametresini atlamak `v0.4.49` sürümünde, çözümlenmiş bir promise'e ait doğrulama hatasının yakalanıp yutulmasına yol açan bir hataya sahiptir; `NotFoundError` gibi standart dışı kurucu parametrelere sahip özel `Error` alt sınıfları için `await expect(...).rejects.toBeInstanceOf(NotFoundError)` kullanın).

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

Kapsamlı durum makinesi testleri için `verifyFiniteTraces(model, subject, bounds)`, bir `FiniteTraceModel` modeline karşı sınırlı eylem izlerini keşfeder (`readTraceBounds()` ortam sınırlarını okur) ve `recordTraceReceipt(report)` doğrulanabilir bir iz makbuzu (trace receipt) yazar.

## Titan'a özgü bağlayıcılar — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Hızlı container düzeyinde birim testleri için düz Nexus `IModule` nesneleri, provider'lar ve mock'larla bir `TestContainer` oluşturur:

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

`TestModule` ayrıca `mock()`, `stub()`, `override(token).useValue / useClass / useFactory`, `spy()`, `get()`, `resetMocks()`, `clearMocks()` ve `restore()` metotlarını da sunar.

:::warning{title="`v0.4.49` sürümünde `createTestModule` ve `TestModule.createApplication()`"}
- `createTestModule({ modules })` doğrudan `Container.loadModule` metodunu çağırır; bu metot yalnızca nesnenin kendi `module.name` / `module.providers` / `module.imports` alanlarını okur ve `@Module(...)` dekoratör meta verilerini yok sayar. `@Module` ile dekore edilmiş bir sınıf için `new AppModule()` geçirmek sıfır provider kaydedilmesine neden olur; `.name` özelliği olmayan `DynamicModule` tanımlayıcıları (`DatabaseTestingModule.forTest(...)` veya `TitanDatabaseModule.forRoot(...)` gibi) ise TypeScript derleme hatasına ve çalışma zamanında `Circular module dependency detected: undefined -> undefined` hatasına yol açar. `@Module` sınıflarını ve `DynamicModule` nesnelerini `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })` (veya `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`) aracılığıyla yükleyin.
- `TestModule.createApplication()` uygulamayı **başlatmaz** ve `v0.4.49` sürümünde `Application`'ın yalnızca getter olarak tanımlı `container` özelliğine yeniden atama yapmaya çalışır (ESM strict modunda `TypeError`). `createTestModule` kullanımını `mod.getContainer()` üzerinden yapılan container düzeyindeki testler için ayırın.
:::

`testModule()`, aynı işlevi akıcı (fluent) bir builder arayüzüyle sunar (`withModule`, `withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Doğrudan Application örneğine ihtiyaç duyduğunuz durumlar için daha ince bir sarmalayıcıdır (ayrıca `TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` ve `mock()` metotlarını sunar):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

`TestApplication` için `v0.4.49` sürümündeki iki önemli noktaya dikkat edin: `bootstrap()` metodu `gracefulShutdown: false` geçirir (`Application` bunu `disableGracefulShutdown` / `processHandlers` lehine yok sayar) ve `override()` mevcut olmayan bir `container.bindings` haritasına erişmeye çalışır (`TypeError`). Modül provider'larını temiz bir şekilde geçersiz kılmak (override) için `app.start()` çağrısından önce `new Application({ processHandlers: false, disableGracefulShutdown: true })` ile birlikte `app.registerModule(...)` ve `app.register(token, def, { override: true })` kullanın.

### Hazır test verileri (Fixtures) {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` ve `TestTiming` yaygın yapılar için hazır fixture'lardır — `packages/testing/src/titan/test-fixtures.ts` dosyasına bakabilirsiniz.

### Veritabanı testleri, mock'lar ve test düzenekleri {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` ayrıca veritabanları, çekirdek servis mock'ları, süreç yöneticisi (process-manager) test paketleri ve DI container incelemesi için üst düzey yardımcılar da dışa aktarır:

| Alan | Dışa aktarılanlar |
| --- | --- |
| **Veritabanı testleri** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Servis mock'ları** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis fixture'ları** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Süreç yöneticisi** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI test düzenekleri ve doğrulamalar** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI ve container araçları** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="`@omnitron-dev/testing/async` ile isim çakışması"}
`@omnitron-dev/testing/titan`, Nexus'un kendi `waitFor(condition, timeout?, interval?)` (konumsal argümanlar alır, düz `Error` fırlatır) ve `createDeferred()` (`isSettled` olmadan düz `{ promise, resolve, reject }` döner) fonksiyonlarını yeniden dışa aktarır. Bunlar, `@omnitron-dev/testing` ve `@omnitron-dev/testing/async` tarafından dışa aktarılan `WaitOptions` tabanlı `waitFor` ve `DeferredPromise` döndüren `createDeferred` fonksiyonlarından farklıdır.
:::

Somut `DatabaseTestingModule.forTest` ve `withTestDatabase` örnekleri için [Entegrasyon desenleri](./integration.md#database-integration) bölümüne bakın.

## Docker yardımcıları — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Bir entegrasyon testi gerçek bir servise ihtiyaç duyduğunda veritabanı ve Redis yardımcılarını kullanın. Her fabrika fonksiyonu, atanan portları ve bir `cleanup()` metodunu içeren bir `DockerContainer` döndürür.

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

`port: 'auto'` kullanıldığında atanan loopback portunu `container.ports.get(6379)` üzerinden okuyun. PostgreSQL ve MySQL hazırlık kontrolleri (readiness probes) TCP kullanır; böylece geçici bir başlatma soketi veritabanını hazır olarak işaretleyemez. Hem `port` hem de `healthcheck` belirten özel bir `waitFor` her iki koşulun da sağlanmasını bekler.

Paralel testler için birbirinden farklı isimler seçin. Bir isim çakışması, yardımcı mevcut container'a dokunamadan önce başarısız olur. Temizleme işlemi, yöneticinin oluşturduğu Docker ID'sini hedefler. Testleri mevcut bir ağa isimle bağlayabilirsiniz; ağın sahipliği sahibinde kalır.

Omnitron deposunda `pnpm test:ci` komutu özel bir Compose projesi başlatır, çalışma alanı (workspace) test paketini çalıştırır ve bu projenin test kaynaklarını kaldırır. Başarısız bir başlatma, test paketi veya temizleme işlemi sıfırdan farklı bir çıkış kodu döndürür. Aynı makinede iki test paketi çalıştırırken kök Compose dosyasında açıklandığı şekilde farklı test portları atayın.

`RedisTestManager` ayrıca çok düğümlü topolojiler de oluşturur — `createRedisCluster()`, `createRedisSentinel()` ve yaşam döngüsü yönetimli yardımcılar `withRedis`, `withRedisCluster`, `withRedisSentinel` — `DatabaseTestManager` ise ek olarak `createMySQLContainer`, `createMariaDBContainer`, `withPostgres` ve `withMySQL` sağlar; `DockerTestManager` (`withContainer` vb.) ise paylaştıkları alt düzey sürücüdür.

Container komutları için boş dizeler dahil literal argümanları korumak amacıyla bir dizi geçirin: `command: ['redis-server', '--save', '']`. Tek bir dize geçirilmesi komutu bilinçli olarak `sh -c` üzerinden çalıştırır; güvenilmeyen değerleri asla bu biçime enterpole etmeyin. Docker başlatma işlemleri eşzamansız (asenkron) çalışır, böylece bir düğüm diğer düğümün hazırlık kontrollerini bloke edemez. Küme oluşturma başarısız olursa yardımcı, başlatılmaya çalışılan tüm düğümleri bekler, döndürülen tüm düğümleri temizler ve kendi ağını kaldırır. Başlatma ve temizleme hataları birlikte görünür kalır.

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

Burada kullanışlı olan yaklaşım tekrarlanan çalıştırmalar üzerinden yüzdelik dilim (percentile) hesaplamaktır: tek bir duvar saati ölçümünü sabit bir milisaniye sınırıyla karşılaştırmak, kodu olduğu kadar makineyi de ölçer. `MemoryLeakDetector` (`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`), iterasyonlar boyunca heap büyümesini izler (doğru ölçümler için Node'u `--expose-gc` ile çalıştırın).

## Ortam (Env) yardımcıları — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Test yığını için paylaşılan uç noktalar (endpoints). Bir test çalıştırmasının geliştiricinin kendi Redis veya Postgres örneğine ulaşamaması için portlar varsayılanlardan bilinçli olarak farklı seçilmiştir:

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

Her değer eşleşen ortam değişkeni üzerinden geçersiz kılınabilir (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB` — her biri `@omnitron-dev/testing/env` modülünden bir sabit olarak da dışa aktarılır).

Veritabanı testlerinde sabit bir portu tekrarlamak yerine paylaşılan `TEST_POSTGRES_URL` değerini kullanın. Açıkça tanımlanmış bir `TEST_POSTGRES_URL` önceliklidir; mevcut `TEST_DATABASE_URL` CI değişkeni paylaşılan çözümleyici tarafından kabul edilmeye devam eder. `testPostgresUrl(name)` yalnızca veritabanı adını değiştirir; seçili sunucuyu, kimlik bilgilerini ve sorgu seçeneklerini korur. Omnitron'un PostgreSQL entegrasyon yoklamaları, söz konusu test servisi kullanılamadığında CI'da başarısız olur. Yerel çalıştırmalar ise etkilenen test paketlerini atlandı (skipped) olarak raporlar ve test altyapısının nasıl başlatılacağını açıklar.

Çalışma alanı testleri Turbo'nun katı ortam (strict environment) modunu kullanır. Tanımlı `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` ve `USE_MOCK_REDIS` ayarları test süreçlerine ulaşır ve önbellek anahtarlarını (cache keys) etkiler. Docker bağlantı ayarları ve geçici dizinler açıkça geçirilir. Bu nedenle özel bir test portu, hem doğrudan bir paket testinde hem de tam çalışma alanı komutunda aynı uç noktayı seçer.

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

> **`loadRuntimeAdapter()` için not:** Node çalışma zamanı adaptörü `global.describe`, `global.test`, `global.it`, `global.expect` ve `global.vi` değişkenlerini okur. `loadRuntimeAdapter()` çağıran test paketleri Vitest yapılandırmalarında `globals: true` seçeneğini etkinleştirmelidir (veya yalnızca Node üzerinde çalışan paketlerde açık Vitest import'ları kullanmalıdır).

Testler global değişkenleri etkinleştirdiğinde, TypeScript yapılandırmalarında `"types": ["node", "vitest/globals"]` bildirimini yapın. Paket çözümleme hem hoisted hem de izole bağımlılık düzenlerini destekler; açık bir `node_modules/vitest/globals.d.ts` dahil etme işlemi yalnızca tek bir düzeni varsayar. Omnitron bu seçenekleri `tsconfig.vitest.json` üzerinden paylaşır. Artımlı kontrollerin farklı bir dosya kümesinden gelen tanılama bilgilerini yeniden kullanmaması için test `tsBuildInfoFile` dosyasını derleme önbelleğinden ayrı tutun.

## Çapraz çalışma zamanı testleri — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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

Aynı kaynak kod, üç çalışma zamanı, özdeş doğrulamalar.

## En iyi pratikler {#best-practices}

- **Birden fazla modüle dokunan herhangi bir test için `createTestModule` (veya `TestApplication`) kullanın** — gerçek DI bağlantısını kurar ve `cleanup()` ile temiz bir şekilde sonlandırır.
- **Ortada değil, sınırlarda override yapın.** Mailer'ı (dış sınır) override edin; dahili bir servisi override etmeyin.
- **Doğru veritabanı yardımcısını seçin:** hızlı SQLite testleri için `createTestDatabase({ forceSqlite: true })` veya `withTestDatabase`; davranış gerçek Postgres semantiğine (RLS, advisory locks, jsonb) bağlı olduğunda ise `TEST_POSTGRES_URL` karşısında `DatabaseTestingModule.forTest` veya `DatabaseTestManager.createPostgresContainer` kullanın.
- Olay (event) doğrulamaları için **`waitForEvents` / `createEventSpy`** kullanın; `setTimeout` kullanımından kaçının.
- `try/catch + expect.fail` yerine **`assertRejects` (`@omnitron-dev/testing/helpers`) veya `assertThrows` (`@omnitron-dev/testing/titan`)** kullanın — daha okunaklıdır ve daha fazla bilgi yakalar.

## Kaçınılması gereken pratikler {#anti-patterns}

- **Promise'lerin çözülmesi için beklemek (sleep).** `flushPromises`, `waitFor` veya `waitForCondition` kullanın.
- Uygun şekilde sıfırlamadan **testler arasında paylaşılan `Application` kullanmak.** Değiştirilmiş DI durumu testler arasında sızıntı yapar.
- **Birim testlerinde gerçek ağ kullanmak.** Mock'ları kullanın; gerçek ağı entegrasyon / E2E testlerine saklayın.
- **Çalışma sırasına bağımlı testler.** Vitest testleri paralel çalıştırır; sıraya bağımlı bir test gelecekte kararsız (flaky) bir testtir.

## Ayrıca bakınız {#see-also}

- [Testlere genel bakış](./index.md) — test piramidi ve ne zaman ne kullanılacağı
- [Entegrasyon desenleri](./integration.md) — `createTestModule` ve veritabanı tarifleri
- [Çapraz çalışma zamanı testleri](./cross-runtime.md) — Node + Bun + Deno
- [React bileşen testleri](./react.md) — `TestNetronProvider` desenleri
- [common — promise yardımcıları](../utilities/common.md#promise-helpers) — `testing` paketinin üzerine inşa edildiği yapı taşları
