---
sidebar_position: 2
id: "tr/testing/testing-package"
slug: "/tr/docs/testing/testing-package"
title: "@omnitron-dev/testing Paketi"
description: "Çalışma zamanları arası test yardımcıları — asenkron yardımcılar, çalışma zamanı adaptörleri, mock tipleri."
locale: "tr"
canonicalId: "testing/testing-package"
canonicalSha256: "56cfaefa4a026bd2"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Çalışma zamanları arası test yardımcıları. Aynı test kaynak kodu
**Vitest** (Node), **`bun:test`** (Bun üzerinde `bun test`) ve **Deno test** üzerinde çalışır.
Tiplenmiş mock primitifleri, asenkron yardımcılar, çalışma zamanı algılama ve
Titan'a özgü test bağlantı araçları sağlar.

`packages/testing/src/` dizinine göre doğrulanmıştır.

## İçindekiler {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Testler için Promise + zamanlayıcı + olay yardımcıları
- `docker/` — Testlerde Postgres / Redis ayağa kaldırmak için yardımcılar
- `helpers/` — Genel test yardımcıları
- `performance/` — Kıyaslama (benchmark) ve gecikme araçları
- `runtime/` — Çalışma zamanı adaptörleri (Node/Vitest, Bun, Deno)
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

Aynı test kod yolu Node (Vitest aracılığıyla), Bun (`bun:test` aracılığıyla)
ve Deno (`Deno.test` aracılığıyla) üzerinde `describe`, `it`, `test`,
`expect`, dört yaşam döngüsü kancası (hook) ve temel `vi` mocking (`fn`, `spyOn`,
`isMockFunction` ve zamanlayıcı metotları) için değişiklik yapılmadan çalışır —
bu durum, paketin her üç çalışma zamanındaki adaptör yüzey testiyle güvence
altına alınmıştır. (Modül mocking gibi gelişmiş yalnızca-Vitest API'leri
Node/Vitest'e özgü kalır.)

**Sahte zamanlayıcılar (fake timers) uyarısı:** `fakeTimers` Node/Vitest ve Deno
(`FakeTime`) üzerinde çalışır, ancak **Bun** üzerinde `fakeTimers` çağrıları `timerUtils`'e
devreder ve `v0.4.43` sürümünde sessiz bir no-op (işlem yapmayan çağrı) olarak
davranır (`supportsFakeTimers()` / `skipIfNoFakeTimers()` ile kontrol edin).
Kök çalışma zamanı dışa aktarımları ayrıca `isNode`, `isBun`, `isDeno`, `isVitest`,
`normalizeGlobalChecks`, `expectAsync`, `sleep`, `timerUtils`, `setupFakeTimers`,
`teardownFakeTimers`, `advanceTimersByTime`, `clearAllTimers` ile doğrudan adaptör
alt yolları olan `./runtime/vitest`, `./runtime/node`, `./runtime/bun` ve
`./runtime/deno`'yu içerir.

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

`MockFunction<T>`, `T`'nin tipini korur; böylece `mock.calls[0]`, `any[]` yerine
çıkarımlanmış parametre demeti (tuple) olur.

## Asenkron yardımcılar — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Paket kökünden de yeniden dışa aktarılır.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Bir koşul (predicate) doğru olana kadar yoklama yapar veya süre aşımında hata fırlatır:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Varsayılanlar: 5 sn zaman aşımı, 50 ms aralık, mesaj `'Condition not met'`.
`waitForCondition(fn, timeout, interval)`, aynı kontrolün konumsal
argümanlarla çalışan hâlidir.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Bir yayıcı (emitter) üzerindeki birden fazla olayı aynı anda bekler ve
istenen sırayla yükleriyle (payload) çözümlenir:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` ve `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` tek bir olay için her yükü kaydeder ve `{ events, clear }`
döndürür. `EventCollector` aynı işlemi birden fazla olay için yapar ve
doğrulama (assertion) metotları ekler:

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

Dinleyicileri kaydeder ve tek bir çağrıyla hepsini kaldırır — sızıntı yapan bir
test paketinin en yaygın nedeni, kimsenin bağlantısını kesmediği bir dinleyicidir:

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

`RetryOptions`, `{ retries?, delay?, backoff?, onRetry? }` şeklindedir. `retries`
varsayılan olarak 3 değerini alır; bu nedenle tanınmayan bir anahtar geçiren bir çağrı
yine de üç kez çalışır ve sanki işe yaramış gibi görünür — bu sayfa daha önce hiç
okunmayan `{ attempts: 3 }` seçeneğini belgeliyordu.

`onRetry(error, attempt)` denemeler arasında tetiklenir; kararsız (flaky) bir testin
yalnızca geçtiğini değil, NEDEN yeniden denendiğini bildirmesi gerektiğinde kullanılacak
kanca budur.

### `createDeferred()` / `defer()` — dışarıdan çözümlenen bir promise {#createdeferred--defer--a-promise-resolved-from-outside}

Aynı fikrin iki farklı biçimi ve aralarındaki fark geri dönen değerdedir:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()`, sınıf olmadan yalın bir `Deferred<T>` — `{ promise, resolve, reject }` — döndürür.
`createDeferred()` ise bir `DeferredPromise<T>` döndürür ve buna tek bir şey ekler:
`isSettled` getter'ı.

Bütün fark bundan ibarettir ve bunu açıkça belirtmekte fayda var çünkü akla ilk gelen
tahmin yanlıştır. İkinci bir `resolve` çağrısı HER İKİSİ tarafından da yok sayılır — bu,
sınıfın eklediği bir şey değil, sıradan Promise semantiğidir. Sınıfın eklediği şey,
promise'i beklemeden (await etmeden) sonuçlanıp sonuçlanmadığını SORABİLME yeteneğidir;
bir testin bir şeyin HENÜZ gerçekleşmediğini doğrulaması gerektiğinde buna ihtiyacı olur.

Bu sorunun yanıtlanmasına ihtiyacınız yoksa `defer()` kullanın.

İkisi de, bir testin bir geri çağrının (callback) işaret ettiği bir şeyi beklemesi
gerektiğinde doğru çözümdür; ancak bir koşul basitçe yoklanabiliyorsa yanlış çözümdür —
bunun için `waitFor` vardır ve olay hiç gelmezse asılı kalmış bir promise bırakmaz.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)` true döndürene kadar tek bir olayın yayımlarını toplar,
ardından bunlarla çözümlenir. Yukarıdaki `waitForEvents` belirtilen HER olaydan birer
tane bekler; bu ise koşulun istediği kadar TEK bir olaydan bekler.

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
tüketici kullanımı için dışa aktarılan bir hata sınıfıdır (`retry()`, `fn` tarafından
fırlatılan son hatayı `RetryError` içine sarmalamak yerine ham hâliyle yeniden fırlatır).

Bir çağrının reddedildiğini (reject) doğrulamak için `@omnitron-dev/testing/helpers`
içinden `assertRejects` kullanın:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

İkinci argüman olarak her zaman beklenen bir string, RegExp veya hata kurucusu
geçirin (`expectedError` parametresini atlamak, çözümlenen bir promise'in doğrulama
hatasının yakalanıp yutulduğu bir `v0.4.43` hatasına yol açar).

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
bir `FiniteTraceModel` karşısında sınırlı eylem izlerini keşfeder (`readTraceBounds()`
ortam sınırlarını okur) ve `recordTraceReceipt(report)` doğrulanabilir bir iz makbuzu yazar.

## Titan'a özgü bağlantı katmanı — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Modülleriniz, sağlayıcılarınız ve mock'larınızla bir konteyner oluşturur ve bundan
bir `Application` üretebilir:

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
`resetMocks()`, `clearMocks()` ve `restore()` metotlarını sunar.

:::warning{title="`v0.4.43` sürümünde `TestModule.createApplication()`"}
`createApplication()` uygulamayı **başlatmaz** ve `v0.4.43` sürümünde
`Application`'ın yalnızca-getter olan `container` özelliğini yeniden atamaya çalışır
(ESM katı modunda `TypeError: Cannot set property container of #<Application> which has only a getter`
hatası fırlatır). `createTestModule`'ü `mod.getContainer()` üzerinden konteyner
düzeyindeki testler için ayırın ve bir testin tam `Application` yaşam döngüsüne
ihtiyaç duyması hâlinde `Application.create({ modules, providers, disableGracefulShutdown: true })`
kullanın.
:::

`testModule()`, akıcı bir oluşturucu (`withModule`, `withProvider`, `withMock`,
`withConfig`, `withAutoMock`) ile aynı işi yapar:

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Doğrudan Application'ın kendisini istediğinizde kullanabileceğiniz daha ince bir
sarmalayıcıdır (ayrıca `TestApplication.create(rootModule, options?)`, `has()`,
`getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` ve `mock()`
metotlarını sunar):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

`TestApplication` ile ilgili iki `v0.4.43` uyarısına dikkat edin: `bootstrap()`
`gracefulShutdown: false` geçirir (`Application` bunu yok sayarak
`disableGracefulShutdown` / `processHandlers` seçeneklerini kullanır) ve `override()`
var olmayan bir `container.bindings` haritasına erişmeye çalışır (`TypeError`);
bunun yerine geçersiz kılmaları `Application.create({ modules, providers })` üzerinden
geçirin.

### Fikstürler {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` ve `TestTiming`, yaygın yapılar için hazır fikstürlerdir —
bkz. `packages/testing/src/titan/test-fixtures.ts`.

### Veritabanı testleri, mock'lar ve test düzenekleri {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` ayrıca veritabanları, çekirdek servis mock'ları,
süreç yöneticisi paketleri ve DI konteyneri incelemesi için üst düzey yardımcılar
dışa aktarır:

| Alan | Dışa aktarımlar |
| --- | --- |
| **Veritabanı testleri** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Servis mock'ları** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis fikstürleri** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Süreç yöneticisi** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI düzenekleri ve doğrulamalar** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI ve konteyner araçları** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="`@omnitron-dev/testing/async` ile ad çakışması"}
`@omnitron-dev/testing/titan`, Nexus'un kendi `waitFor(condition, timeout?, interval?)`
(konumsal argümanlar alır, düz `Error` fırlatır) ve `createDeferred()`
(`isSettled` olmadan düz `{ promise, resolve, reject }`) fonksiyonlarını yeniden
dışa aktarır; bunlar `@omnitron-dev/testing` ve `@omnitron-dev/testing/async`
tarafından dışa aktarılan `WaitOptions` tabanlı `waitFor` ve `DeferredPromise`
döndüren `createDeferred` fonksiyonlarından farklıdır.
:::

Somut `DatabaseTestingModule.forTest` ve `withTestDatabase` örnekleri için
[Entegrasyon desenleri](./integration.md#database-integration) bölümüne bakın.

## Docker yardımcıları — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Bir entegrasyon testinin gerçek bir servise ihtiyaç duyduğu durumlarda veritabanı ve Redis yardımcılarını kullanın. Her fabrika, atanmış portları ve bir `cleanup()` yöntemiyle birlikte bir `DockerContainer` döndürür.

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

`port: 'auto'` kullanıldığında, atanan loopback portunu `container.ports.get(6379)` üzerinden okuyun. PostgreSQL ve MySQL hazırlık (readiness) yoklamaları TCP kullandığından geçici bir başlatma soketi veritabanını hazır olarak işaretleyemez. Hem `port` hem de `healthcheck` belirten özel bir `waitFor`, her iki koşulun da sağlanmasını bekler.

Paralel testler için farklı adlar seçin. Bir ad çakışması, yardımcı mevcut konteynere dokunamadan hata verir. Temizleme işlemi, yöneticinin oluşturduğu Docker kimliğini hedef alır. Testleri ada göre mevcut bir ağa bağlayabilirsiniz; ağ kendi sahibinde kalır.

Omnitron deposunda `pnpm test:ci`, özel bir Compose projesi başlatır, çalışma alanı test paketini çalıştırır ve bu projenin test kaynaklarını kaldırır. Başarısız bir başlatma, test paketi veya sonlandırma (teardown) işlemi sıfırdan farklı bir çıkış durumu döndürür. Aynı ana makinede iki test paketi çalıştırırken kök Compose dosyasında açıklandığı şekilde farklı test portları atayın.

`RedisTestManager` ayrıca çok düğümlü topolojiler de oluşturur —
`createRedisCluster()`, `createRedisSentinel()` ve yaşam döngüsü yönetimli yardımcılar
`withRedis`, `withRedisCluster`, `withRedisSentinel` —
`DatabaseTestManager` ise ek olarak `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` ve `withMySQL` sağlar;
`DockerTestManager` (`withContainer` vb.) ise paylaştıkları alt düzey sürücüdür.

Konteyner komutları için boş dizeler dahil düz (literal) argümanları korumak amacıyla bir
dizi geçirin: `command: ['redis-server', '--save', '']`. Tek bir dize bilinçli olarak
`sh -c` üzerinden çalıştırılır; bu biçime asla güvenilmeyen değerler yerleştirmeyin. Docker
başlatmaları eşzamansız çalışır, böylece bir düğüm başka bir düğümün hazırlık kontrollerini
engelleyemez. Küme oluşturma başarısız olursa yardımcı, başlatılmaya çalışılan her oluşturma
işlemini bekler, dönen tüm düğümleri temizler ve kendi ağını kaldırır. Başlatma ve temizleme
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

Burada faydalı olan ölçüm şekli tekrarlanan çalıştırmalar üzerindeki yüzdelik dilimdir:
sabit bir milisaniye sınırıyla karşılaştırılan tek bir gerçek zamanlı (wall-clock) ölçüm,
kod kadar makineyi de ölçer. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`), yinelemeler boyunca yığın (heap) büyümesini
izler (doğru okumalar için Node'u `--expose-gc` ile çalıştırın).

## Ortam (env) yardımcıları — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Test yığını için paylaşılan uç noktalar. Bir test çalıştırmasının geliştiricinin kendi
Redis veya Postgres örneğine erişememesi için portlar bilinçli olarak varsayılanlardan
farklıdır:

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
`TEST_POSTGRES_DB` — her biri `@omnitron-dev/testing/env` içinden
sabit olarak da dışa aktarılır).

Veritabanı testlerinde sabit bir portu tekrarlamak yerine paylaşılan `TEST_POSTGRES_URL`
değerini kullanın. Açıkça tanımlanmış bir `TEST_POSTGRES_URL` önceliklidir; mevcut
`TEST_DATABASE_URL` CI değişkeni de paylaşılan çözümleyici tarafından kabul edilmeye devam eder.
`testPostgresUrl(name)` yalnızca veritabanı adını değiştirir; seçili sunucuyu,
kimlik bilgilerini ve sorgu seçeneklerini korur. Omnitron'un PostgreSQL entegrasyon yoklamaları,
bu test servisi erişilemez olduğunda CI'ı başarısız sayar. Yerel çalıştırmalar etkilenen
test paketlerini atlanmış olarak raporlar ve test altyapısının nasıl başlatılacağını açıklar.

Çalışma alanı testleri Turbo'nun katı ortam modunu kullanır. Bildirilen `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` ve `USE_MOCK_REDIS` ayarları test süreçlerine ulaşır
ve önbellek anahtarlarını etkiler. Docker bağlantı ayarları ve geçici dizinler
açıkça aktarılır. Bu nedenle özel bir test portu, hem doğrudan paket testinde hem de
tam çalışma alanı komutunda aynı uç noktayı seçer.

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

> **`loadRuntimeAdapter()` için not:** Node çalışma zamanı bağdaştırıcısı
> `global.describe`, `global.test`, `global.it`, `global.expect` ve
> `global.vi` değerlerini okur. `loadRuntimeAdapter()` çağıran test paketleri
> Vitest yapılandırmalarında `globals: true` seçeneğini etkinleştirmelidir (veya yalnızca
> Node paketlerinde açık Vitest içe aktarımları kullanmalıdır).

Testler globalleri etkinleştirdiğinde TypeScript yapılandırmalarında
`"types": ["node", "vitest/globals"]` bildirimini ekleyin. Paket çözümleme hem
hoisted hem de yalıtılmış bağımlılık yerleşimlerini destekler; açık bir
`node_modules/vitest/globals.d.ts` eklemesi tek bir yerleşim varsayar. Omnitron bu
seçenekleri `tsconfig.vitest.json` üzerinden paylaşır. Artımlı kontrollerin farklı bir
dosya kümesinden gelen tanıları yeniden kullanamaması için test `tsBuildInfoFile`
dosyasını derleme önbelleğinden ayrı tutun.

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

Aynı kaynak kod, üç çalışma zamanı, özdeş doğrulamalar.

## En iyi uygulamalar {#best-practices}

- Birden fazla modüle dokunan her test için **`createTestModule` (veya `TestApplication`) kullanın** —
  gerçek DI bağlantısını kurar ve `cleanup()` ile temiz bir şekilde sonlandırır.
- Ortada değil, **sınırlarda geçersiz kılın**. Posta göndericiyi
  (dış sınır) geçersiz kılın, dahili bir servisi geçersiz kılmayın.
- **Doğru veritabanı yardımcısını seçin:** Hızlı SQLite testleri için
  `createTestDatabase({ forceSqlite: true })` veya `withTestDatabase`;
  davranış gerçek Postgres semantiğine (RLS, danışma kilitleri, jsonb) bağlı olduğunda
  ise `TEST_POSTGRES_URL` veya `DatabaseTestManager.createPostgresContainer` ile
  `DatabaseTestingModule.forTest` kullanın.
- Olay doğrulamaları için **`waitForEvents` / `createEventSpy`** kullanın; `setTimeout` kullanımından kaçının.
- `try/catch + expect.fail` yerine **`assertRejects` (`@omnitron-dev/testing/helpers`) veya
  `assertThrows` (`@omnitron-dev/testing/titan`) kullanın** —
  daha okunabilir ve daha fazla bilgi yakalar.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Promise'lerin çözümlenmesi için bekletme (sleep) yapmak.** `flushPromises`, `waitFor` veya
  `waitForCondition` kullanın.
- Düzgün sıfırlama olmadan **testler arasında paylaşılan `Application`**.
  Değiştirilen DI durumu sızar.
- **Birim testlerinde gerçek ağ kullanımı.** Sahte nesneler (mock) kullanın; gerçek ağı
  entegrasyon / E2E testlerine ayırın.
- **Sıraya bağımlı testler.** Vitest paralel çalıştırır;
  sıraya bağımlı bir test gelecekteki kararsız (flaky) bir testtir.

## Ayrıca bakınız {#see-also}

- [Testlere genel bakış](./index.md) — test piramidi ve neyin ne zaman kullanılacağı
- [Entegrasyon kalıpları](./integration.md) — `createTestModule` ve veritabanı tarifleri
- [Çalışma zamanları arası test](./cross-runtime.md) — Node + Bun + Deno
- [React bileşen testi](./react.md) — `TestNetronProvider` kalıpları
- [common — promise yardımcıları](../utilities/common.md#promise-helpers) — `testing` paketinin üzerine inşa edildiği yapı taşları
