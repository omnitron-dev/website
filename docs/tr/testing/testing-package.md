---
sidebar_position: 2
id: "tr/testing/testing-package"
slug: "/tr/docs/testing/testing-package"
title: "@omnitron-dev/testing Paketi"
description: "Çapraz çalışma zamanı test araçları — asenkron yardımcılar, çalışma zamanı adaptörleri ve mock türleri."
locale: "tr"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Çapraz çalışma zamanı test yardımcıları. Aynı test kaynak kodu **Vitest** (Node + Bun) ve **Deno test** üzerinde çalışır. Tipli mock yapı taşları, asenkron yardımcılar, çalışma zamanı tespiti ve Titan'a özgü test bağlantı araçları sunar.

`packages/testing/src/` ile doğrulanmıştır.

## Paket İçeriği {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Testler için Promise + zamanlayıcı + olay yardımcıları
- `docker/` — Testlerde Postgres / Redis ayağa kaldırmak için yardımcılar
- `helpers/` — Genel test yardımcıları
- `performance/` — Karşılaştırmalı testler (benchmark) ve gecikme araçları
- `runtime/` — Çalışma zamanı adaptörleri (vitest / jest / bun / deno)
- `titan/` — Titan'a özgü test araçları (`Application`, DI geçersiz kılmaları)
- `env.ts` — Test ortamı yardımcıları
- `errors.ts` — Hata eşleştirme yardımcıları
- `globals.d.ts` — Vitest / Jest global tanımları (import gerektirmez)
:::

## Çalışma Zamanı Tespiti {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

`describe`, `it`, `test`, `expect`, dört yaşam döngüsü kancası (hook) ve `fakeTimers` için aynı test kod yolu Node + Bun (Vitest üzerinden) ve Deno (Deno'nun yerleşik `Deno.test` API'si üzerinden) ortamlarında değişiklik yapılmadan çalışır — üç adaptör birbirinden saparsa paketteki bir yüzey testi başarısız olur.

**Mock oluşturma bu durumun istisnasıdır**: Node ve Bun üzerinde `vi`, Deno üzerinde ise `mockFn` kullanılır. Testinizde mock kullanıyorsanız, bu kısım yazıldığı şekliyle taşınabilir değildir.

## Tipli Mock Fonksiyonu {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>`, `T` türünü korur; böylece `mock.calls[0]` değeri `any[]` değil, çıkarımlanan parametre demeti (tuple) olur.

## Asenkron Yardımcılar — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Paket kökünden de yeniden dışa aktarılır (re-export).

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Bir koşul (predicate) doğru olana kadar yoklama yapar veya süre dolduğunda hata fırlatır:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Varsayılanlar: 5 sn zaman aşımı, 50 ms aralık, `'Condition not met'` mesajı. `waitForCondition(fn, timeout, interval)`, aynı kontrolün konumsal argümanlarla çağrılan halidir.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Bir yayıcı (emitter) üzerinde birden fazla olayı aynı anda bekler ve yüklerini (payload) istenen sırayla döndürerek çözümlenir:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` ve `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` tek bir olay için gelen her yükü kaydeder ve `{ events, clear }` nesnesini döndürür. `EventCollector` aynı işi birden fazla olay için yapar ve doğrulama (assertion) metotları ekler:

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

Dinleyicileri kaydeder ve tek bir çağrıyla hepsini kaldırır — sızıntı yapan bir test paketinin olağan sebebi, bağlantısı kimse tarafından kesilmemiş bir dinleyicidir:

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

`RetryOptions` yapısı `{ retries?, delay?, backoff?, onRetry? }` şeklindedir. `retries` varsayılan olarak 3 değerini alır; bu nedenle tanınmayan bir anahtar gönderen bir çağrı yine de üç kez çalışır ve sanki çalışmış gibi görünür — bu sayfa daha önce hiç okunmayan `{ attempts: 3 }` seçeneğini belgeliyordu.

`onRetry(error, attempt)` denemeler arasında tetiklenir; kararsız (flaky) bir testin yalnızca geçtiğini değil, NEDEN yeniden denendiğini de bildirmesi gerektiğinde kullanılacak kanca budur.

### `createDeferred()` / `defer()` — dışarıdan çözümlenen bir promise {#createdeferred--defer--a-promise-resolved-from-outside}

Aynı fikrin iki farklı biçimi vardır ve aradaki fark geri aldığınız nesnedir:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` yalın bir `Deferred<T>` döndürür — `{ promise, resolve, reject }`, sınıf içermez. `createDeferred()` ise tek bir özellik ekleyen bir `DeferredPromise<T>` döndürür: `isSettled` getter'ı.

Bütün fark bundan ibarettir ve ilk akla gelen tahmin yanlış olabileceği için bunu açıkça belirtmekte fayda vardır. İkinci bir `resolve` çağrısı HER İKİSİ tarafından da yok sayılır — bu, sınıfın eklediği bir şey değil, sıradan Promise semantiğidir. Sınıfın eklediği şey, bir promise'i `await` etmeden sonlanıp sonlanmadığını SORABİLME yeteneğidir; bu da bir testin bir şeyin HENÜZ gerçekleşmediğini doğrulaması gerektiğinde ihtiyaç duyduğu özelliktir.

Bu sorunun yanıtına ihtiyacınız yoksa `defer()` kullanın.

İkisi de bir testin geri çağırma (callback) tarafından işaret edilen bir şeyi beklemesi gerektiğinde doğru çözümdür; ancak bir koşul basitçe yoklanabiliyorsa yanlış çözümdür — bunun için `waitFor` mevcuttur ve olay hiç gelmezse asılı kalan bir promise bırakmaz.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Tek bir olayın yayınlarını `condition(events)` doğru dönene kadar toplar, ardından bunlarla çözümlenir. Yukarıdaki `waitForEvents` belirtilen her olaydan BİRER tane beklerken; bu fonksiyon TEK bir olaydan koşulun istediği kadarını bekler.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Uyutmak (sleep) yerine zamanı belirlenimci (deterministik) bir şekilde ileri sarın.

## Hatalar — `errors.ts` {#errors--errorsts}

Paket, yukarıdaki yardımcılar tarafından fırlatılan kendi hata türlerini dışa aktarır:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Bir çağrının reddedildiğini (reject) doğrulamak için `@omnitron-dev/testing/helpers` içindeki `assertRejects` fonksiyonunu kullanın:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Bir dize (string), bir RegExp veya bir hata yapıcısı (constructor) kabul eder.

## Genel Yardımcılar — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Titan'a Özgü Entegrasyon Araçları — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Modüllerinizi, sağlayıcılarınızı (provider) ve mock'larınızı içeren bir kapsayıcı (container) oluşturur ve bundan bir `Application` üretebilir:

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

`resetMocks()`, `clearMocks()` ve `restore()` testler arasında mock durumunu yönetir; `createApplication()`, testin tam yaşam döngüsüne ihtiyaç duyduğu durumlarda başlatılmış bir `Application` döndürür.

`testModule()` aynı işi akıcı bir oluşturucu (fluent builder) ile yapar:

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Doğrudan Application nesnesinin kendisini istediğinizde kullanabileceğiniz daha ince bir sarmalayıcıdır:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Fikstürler {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` ve `TestTiming` yaygın yapılar için hazır fikstürlerdir — bkz. `packages/testing/src/titan/test-fixtures.ts`.

## Docker Yardımcıları — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Bir entegrasyon testinin gerçek bir servise ihtiyaç duyduğu durumlarda veritabanı ve Redis yardımcılarını kullanın. Her fabrika fonksiyonu, atanmış portlarını ve bir `cleanup()` metodunu içeren bir `DockerContainer` döndürür.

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

`port: 'auto'` ile, atanan loopback portunu `container.ports.get(6379)` üzerinden okuyun. PostgreSQL ve MySQL hazırlık yoklamaları (readiness probe), geçici bir başlatma soketinin veritabanını hazır olarak işaretlemesini önlemek için TCP kullanır. Hem `port` hem de `healthcheck` belirten özel bir `waitFor`, her iki koşulun da sağlanmasını bekler.

Paralel testler için farklı isimler seçin. Bir isim çakışması, yardımcı mevcut konteynere dokunamadan önce hatayla sonuçlanır. Temizleme işlemi (cleanup), yöneticinin oluşturduğu Docker ID'sini hedefler. Testleri adıyla mevcut bir ağa bağlayabilirsiniz. Ağ, sahibinde kalmaya devam eder.

Omnitron deposunda `pnpm test:ci` özel bir Compose projesi başlatır, çalışma alanı test paketini çalıştırır ve bu projenin test kaynaklarını kaldırır. Başarısız bir başlatma, test paketi veya kapatma işlemi sıfır olmayan bir çıkış kodu döndürür. Aynı ana makinede iki test paketini çalıştırırken, kök Compose dosyasında açıklandığı gibi farklı test portları atayın.

`RedisTestManager` ayrıca çok düğümlü topolojiler de oluşturur — `createRedisCluster()` ve `createRedisSentinel()` — ve `DockerTestManager` diğer ikisinin kullandığı alt düzey sürücüdür.

Konteyner komutları için, boş dizeler dahil değişmez argümanları korumak üzere bir dizi (array) geçirin: `command: ['redis-server', '--save', '']`. Bir dize kasıtlı olarak `sh -c` üzerinden çalıştırılır; güvenilmeyen değerleri asla bu biçime yerleştirmeyin. Docker başlatmaları asenkron çalışır; böylece bir düğüm başka bir düğümün hazırlık kontrollerini engelleyemez. Küme oluşturma başarısız olursa yardımcı, denenen tüm oluşturma işlemlerini bekler, döndürülen tüm düğümleri temizler ve kendi ağını kaldırır. Başlatma ve temizleme hataları birlikte görünür kalır.

## Performans Yardımcıları — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Burada kullanışlı olan yaklaşım, tekrarlanan çalıştırmalar üzerindeki yüzdelik dilimdir (percentile): sabit bir milisaniye sınırına karşı tek bir duvar saati ölçümü yapmak, kodu ölçtüğü kadar makineyi de ölçer.

## Ortam Değişkeni Yardımcıları — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Test yığını için paylaşılan uç noktalar. Bir test çalıştırmasının geliştiricinin kendi Redis veya Postgres örneğine erişememesi için portlar kasıtlı olarak varsayılanlardan farklıdır:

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

Her değer, eşleşen ortam değişkeni (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`) aracılığıyla geçersiz kılınabilir.

Veritabanı testlerinde sabit bir portu tekrarlamak yerine paylaşılan `TEST_POSTGRES_URL` değişkenini kullanın. Açıkça belirtilen bir `TEST_POSTGRES_URL` önceliklidir; mevcut `TEST_DATABASE_URL` CI değişkeni paylaşılan çözümleyici tarafından kabul edilmeye devam eder. `testPostgresUrl(name)` yalnızca veritabanı adını değiştirir; seçilen sunucuyu, kimlik bilgilerini ve sorgu seçeneklerini korur. Bu test servisi kullanılamadığında Omnitron'un PostgreSQL entegrasyon yoklamaları CI'da başarısız olur. Yerel çalıştırmalar etkilenen test paketlerini atlandı (skipped) olarak raporlar ve test altyapısının nasıl başlatılacağını açıklar.

Çalışma alanı testleri Turbo'nun katı ortam modunu (strict environment mode) kullanır. Bildirilen `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` ve `USE_MOCK_REDIS` ayarları test süreçlerine ulaşır ve önbellek anahtarlarını etkiler. Docker bağlantı ayarları ve geçici dizinler açıkça aktarılır. Bu nedenle özel bir test portu, hem doğrudan bir paket testinde hem de tam çalışma alanı komutunda aynı uç noktayı seçer.

## Vitest Yapılandırma Temeli {#vitest-configuration-baseline}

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

Testler global tanımları etkinleştirdiğinde, TypeScript yapılandırmalarında `"types": ["node", "vitest/globals"]` bildirimini yapın. Paket çözümlemesi hem yükseltilmiş (hoisted) hem de yalıtılmış (isolated) bağımlılık düzenlerini destekler; açık bir `node_modules/vitest/globals.d.ts` eklemesi tek bir düzeni varsayar. Omnitron bu seçenekleri `tsconfig.vitest.json` üzerinden paylaşır. Artımlı (incremental) kontrollerin farklı bir dosya kümesinden gelen tanılamaları yeniden kullanamaması için test `tsBuildInfoFile` dosyasını derleme önbelleğinden ayrı tutun.

## Çapraz Çalışma Zamanı Testleri — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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

## En İyi Uygulamalar {#best-practices}

- Birden fazla modüle dokunan her test için **`createTestApp` kullanın** — yaşam döngüsünü doğru şekilde yönetir.
- Ortadan değil, **sınırlardan geçersiz kılın**. Dahili bir servisi değil, e-posta göndericiyi (dış sınır) geçersiz kılın.
- Birim testi niteliğindeki modül testleri için **`database: 'memory'`**; davranış gerçek Postgres semantiğine (RLS, danışma kilitleri / advisory locks, jsonb sorguları) bağlı olduğunda **`'rollback'`** kullanın.
- Asenkron doğrulamalar için **`waitForEvent`** kullanın; `setTimeout` kullanmaktan kaçının.
- `try/catch + expect.fail` yerine **`expectThrowsAsync` kullanın** — daha okunabilirdir ve daha fazla bilgi yakalar.

## Kaçınılması Gereken Yaklaşımlar {#anti-patterns}

- **Promise'lerin çözümlenmesini beklemek için uyutmak (sleep).** `flushPromises` veya `eventually` kullanın.
- Uygun sıfırlama yapmadan **testler arasında paylaşılan `Application`**. Değiştirilen DI durumu sızıntı yapar.
- **Birim testlerinde gerçek ağ kullanımı.** Mock kullanın; gerçek ağı entegrasyon / Uçtan Uca (E2E) testlere ayırın.
- **Sıraya bağlı testler.** Vitest testleri paralelleştirir; sıraya bağımlı bir test gelecekteki bir kararsız (flaky) test adayıdır.

## Ayrıca Bakınız {#see-also}

- [Teste genel bakış](./index.md) — test piramidi ve ne zaman ne kullanılacağı
- [Entegrasyon desenleri](./integration.md) — `Application.create` tarifleri
- [Çapraz çalışma zamanı testleri](./cross-runtime.md) — Node + Bun + Deno
- [React bileşen testleri](./react.md) — `TestNetronProvider` desenleri
- [common — promise yardımcıları](../utilities/common.md#promise-helpers) — `testing` paketinin üzerine inşa edildiği yapı taşları
