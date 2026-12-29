---
sidebar_position: 2
id: "de/testing/testing-package"
slug: "/de/docs/testing/testing-package"
title: "Paket @omnitron-dev/testing"
description: "Runtime-übergreifende Test-Hilfsprogramme — Async-Helfer, Runtime-Adapter und Mock-Typen."
locale: "de"
canonicalId: "testing/testing-package"
canonicalSha256: "56cfaefa4a026bd2"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Runtime-übergreifende Test-Helfer. Derselbe Test-Quellcode läuft unter
**Vitest** (Node), **`bun:test`** (`bun test` auf Bun) und **Deno test**.
Bietet typisierte Mock-Primitive, Async-Helfer, Runtime-Erkennung und
Titan-spezifische Test-Integration.

Verifiziert anhand von `packages/testing/src/`.

## Inhalt {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Promise-, Timer- und Event-Helfer für Tests
- `docker/` — Helfer zum Starten von Postgres / Redis in Tests
- `helpers/` — Allgemeine Test-Helfer
- `performance/` — Benchmarks und Latenz-Hilfsprogramme
- `runtime/` — Runtime-Adapter (Node/Vitest, Bun, Deno)
- `titan/` — Titan-spezifische Test-Hilfsprogramme (Application, DI-Überschreibungen)
- `env.ts` — Helfer für die Testumgebung
- `errors.ts` — Helfer zum Abgleichen von Fehlern
- `globals.d.ts` — Vitest- / Jest-Globals (kein Import)
:::

## Runtime-Erkennung {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Derselbe Testcode-Pfad läuft unverändert auf Node (über Vitest), Bun (über
`bun:test`) und Deno (über `Deno.test`) für `describe`, `it`, `test`,
`expect`, die vier Hooks und das grundlegende `vi`-Mocking (`fn`, `spyOn`,
`isMockFunction` und Timer-Methoden) — sichergestellt durch den
Adapter-Surface-Test des Pakets über alle drei Runtimes hinweg. (Erweiterte
Vitest-exklusive APIs wie Modul-Mocking bleiben Node/Vitest-spezifisch.)

**Hinweis zu Fake-Timern:** `fakeTimers` funktioniert unter Node/Vitest und Deno
(`FakeTime`), unter **Bun** delegiert `fakeTimers` jedoch an `timerUtils` und verhält
sich in `v0.4.43` wie ein stilles No-Op (prüfen Sie dies über `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Zu den Root-Runtime-Exporten gehören außerdem `isNode`, `isBun`,
`isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
`timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` sowie die direkten Adapter-Subpfade `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` und `./runtime/deno`.

## Typisierte Mock-Funktion {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` behält den Typ von `T` bei, sodass `mock.calls[0]` das
abgeleitete Parameter-Tupel ist und nicht `any[]`.

## Async-Helfer — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Wird ebenfalls aus dem Paket-Root re-exportiert.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Führt ein Polling durch, bis ein Prädikat wahr ist, oder wirft beim Ablauf der Frist einen Fehler:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Standardwerte: 5 s Timeout, 50 ms Intervall, Meldung `'Condition not met'`.
`waitForCondition(fn, timeout, interval)` führt dieselbe Prüfung mit
Positionsargumenten durch.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Wartet gleichzeitig auf mehrere Events eines Emitters und löst mit deren
Payloads in der angeforderten Reihenfolge auf:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` und `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` zeichnet jeden Payload für ein einzelnes Event auf und gibt
`{ events, clear }` zurück. `EventCollector` tut dasselbe für mehrere Events
und ergänzt Assertions:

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

Registriert Listener und entfernt alle in einem einzigen Aufruf — die häufigste
Ursache für eine leckende Test-Suite ist ein Listener, den niemand abgemeldet hat:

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

`RetryOptions` ist `{ retries?, delay?, backoff?, onRetry? }`. `retries`
hat den Standardwert 3, sodass ein Aufruf mit einem nicht erkannten Schlüssel
trotzdem dreimal ausgeführt wird und scheinbar funktioniert — auf dieser Seite
war zuvor `{ attempts: 3 }` dokumentiert, was überhaupt nicht ausgewertet wird.

`onRetry(error, attempt)` wird zwischen den Versuchen ausgelöst; diesen Hook sollten
Sie verwenden, wenn ein instabiler Test nicht nur melden soll, dass er bestanden hat,
sondern WARUM er wiederholt wurde.

### `createDeferred()` / `defer()` — ein von außen aufgelöstes Promise {#createdeferred--defer--a-promise-resolved-from-outside}

Zwei Ausprägungen derselben Idee, wobei der Unterschied im Rückgabewert liegt:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` gibt ein schlichtes `Deferred<T>` zurück — `{ promise, resolve, reject }`,
ohne Klasse. `createDeferred()` gibt ein `DeferredPromise<T>` zurück, das genau
eine Sache hinzufügt: den Getter `isSettled`.

Das ist der gesamte Unterschied, und es lohnt sich, das klar auszusprechen,
weil die naheliegende Vermutung falsch ist. Ein zweites `resolve` wird von BEIDEN
ignoriert — das ist gewöhnliche Promise-Semantik und nichts, was die Klasse hinzufügt.
Was die Klasse hinzufügt, ist die Möglichkeit abzufragen, ob das Promise bereits
abgeschlossen („settled“) ist, ohne darauf zu warten (`await`). Das benötigt ein Test,
wenn er prüfen muss, dass etwas noch NICHT passiert ist.

Verwenden Sie `defer()`, es sei denn, Sie müssen diese Frage beantworten können.

Beide sind die richtige Wahl, wenn ein Test auf etwas warten muss, das ein Callback
signalisiert, aber die falsche Wahl, wenn eine Bedingung einfach per Polling geprüft
werden kann — dafür gibt es `waitFor`, das kein verwaistes Promise hinterlässt, falls
das Event niemals eintrifft.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Sammelt Auslösungen eines einzelnen Events, bis `condition(events)` wahr zurückgibt,
und löst dann mit ihnen auf. `waitForEvents` oben wartet auf je eines von JEDEM
benannten Event; diese Funktion wartet auf so viele von EINEM Event, wie die Bedingung verlangt.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Bewegt die Zeit deterministisch vorwärts, anstatt zu schlafen (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; beachten Sie, dass `setInterval` über rekursives `setTimeout` emuliert wird).

## Fehler — `errors.ts` {#errors--errorsts}

Das Paket exportiert eigene Fehlerklassen:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` wird von den Wait-, Timeout- und Event-Helfern geworfen;
`NotFoundError` wird von `PerfTimer.measure` geworfen; und `RetryError` ist eine
exportierte Fehlerklasse zur Verwendung durch Konsumenten (`retry()` wirft den letzten
von `fn` geworfenen Rohfehler erneut, anstatt ihn in `RetryError` zu verpacken).

Um zu prüfen, dass ein Aufruf fehlschlägt (rejected), verwenden Sie `assertRejects` aus
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Übergeben Sie als zweites Argument immer einen erwarteten String, ein `RegExp` oder
einen Error-Konstruktor (das Weglassen von `expectedError` löst in `v0.4.43` einen
Bug aus, bei dem der Assertion-Fehler eines aufgelösten Promise abgefangen und verschluckt wird).

## Allgemeine Helfer — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Für erschöpfende Zustandsautomat-Tests untersucht `verifyFiniteTraces(model, subject, bounds)`
begrenzte Aktionsspuren gegen ein `FiniteTraceModel` (`readTraceBounds()`
liest Umgebungsgrenzen aus), und `recordTraceReceipt(report)` schreibt einen
verifizierbaren Trace-Beleg.

## Titan-spezifische Integration — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Erstellt einen Container mit Ihren Modulen, Providern und Mocks und kann daraus
eine `Application` erzeugen:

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

`TestModule` stellt außerdem `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` und `restore()` bereit.

:::warning{title="`TestModule.createApplication()` in `v0.4.43`"}
`createApplication()` startet die Anwendung **nicht** und versucht in `v0.4.43`,
die reine Getter-Eigenschaft `container` von `Application` neu zuzuweisen (was im
ESM-Strict-Mode einen `TypeError: Cannot set property container of #<Application> which has only a getter`
auslöst). Verwenden Sie `createTestModule` daher nur für Tests auf Container-Ebene über
`mod.getContainer()`, und nutzen Sie `Application.create({ modules, providers, disableGracefulShutdown: true })`,
wenn ein Test den vollständigen Lebenszyklus von `Application` benötigt.
:::

`testModule()` bietet dasselbe mit einem Fluent-Builder (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Ein schlankerer Wrapper, wenn Sie die Application selbst benötigen (stellt außerdem
`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`,
`getContainer()`, `addCleanup()`, `spyOn()` und `mock()` bereit):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Beachten Sie zwei Einschränkungen von `TestApplication` in `v0.4.43`: `bootstrap()` übergibt
`gracefulShutdown: false` (was `Application` zugunsten von
`disableGracefulShutdown` / `processHandlers` ignoriert), und `override()` greift auf eine
nicht existierende Map `container.bindings` zu (`TypeError`); übergeben Sie Überschreibungen
stattdessen über `Application.create({ modules, providers })`.

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` und `TestTiming` sind vorgefertigte Fixtures für gängige
Strukturen — siehe `packages/testing/src/titan/test-fixtures.ts`.

### Datenbanktests, Mocks und Test-Harnesses {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` exportiert außerdem übergeordnete Helfer für Datenbanken,
Core-Service-Mocks, Process-Manager-Suites und die Inspektion von DI-Containern:

| Bereich | Exporte |
| --- | --- |
| **Datenbanktests** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Service-Mocks** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis-Fixtures** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Prozessmanager** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-Harnesses & Assertions** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus-DI & Container-Hilfsfunktionen** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Namenskollision mit `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` re-exportiert die Nexus-eigenen Funktionen `waitFor(condition, timeout?, interval?)`
(Positionsargumente, wirft einfaches `Error`) und `createDeferred()` (einfaches
`{ promise, resolve, reject }` ohne `isSettled`). Diese unterscheiden sich von der
`WaitOptions`-basierten Funktion `waitFor` und der ein `DeferredPromise` zurückgebenden
Funktion `createDeferred`, die von `@omnitron-dev/testing` und `@omnitron-dev/testing/async` exportiert werden.
:::

Konkrete Beispiele für `DatabaseTestingModule.forTest` und `withTestDatabase` finden Sie unter [Integrationsmuster](./integration.md#database-integration).

## Docker-Helper — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Verwenden Sie die Datenbank- und Redis-Helper, wenn ein Integrationstest einen echten Dienst benötigt. Jede Factory gibt einen `DockerContainer` mit den zugewiesenen Ports und einer `cleanup()`-Methode zurück.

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

Bei `port: 'auto'` lesen Sie den zugewiesenen Loopback-Port über `container.ports.get(6379)` aus. Die Readiness-Probes für PostgreSQL und MySQL verwenden TCP, sodass ein temporärer Initialisierungs-Socket die Datenbank nicht als bereit markieren kann. Ein benutzerdefiniertes `waitFor`, das sowohl `port` als auch `healthcheck` angibt, wartet auf beide Bedingungen.

Wählen Sie eindeutige Namen für parallele Tests. Eine Namenskollision schlägt fehl, bevor der Helper den bestehenden Container berühren kann. Die Bereinigung spricht die Docker-ID an, die der Manager erstellt hat. Sie können Tests über den Namen an ein bestehendes Netzwerk anhängen. Das Netzwerk verbleibt bei seinem Eigentümer.

Im Omnitron-Repository startet `pnpm test:ci` ein dediziertes Compose-Projekt, führt die Workspace-Suite aus und entfernt die Testressourcen dieses Projekts wieder. Ein fehlgeschlagener Start, eine fehlgeschlagene Suite oder ein fehlgeschlagener Teardown gibt einen Exit-Status ungleich null zurück. Wenn Sie zwei Suites auf demselben Host ausführen, weisen Sie unterschiedliche Test-Ports zu, wie in der Root-Compose-Datei beschrieben.

`RedisTestManager` erstellt zudem Multi-Node-Topologien —
`createRedisCluster()`, `createRedisSentinel()` sowie die Managed-Lifecycle-Helper
`withRedis`, `withRedisCluster`, `withRedisSentinel` —, während
`DatabaseTestManager` zusätzlich `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` und `withMySQL` bereitstellt und
`DockerTestManager` (`withContainer` usw.) der zugrunde liegende Low-Level-Treiber ist, den sie sich teilen.

Übergeben Sie bei Container-Befehlen ein Array, um literale Argumente einschließlich
leerer Zeichenketten beizubehalten: `command: ['redis-server', '--save', '']`. Ein String läuft absichtlich
über `sh -c`; interpolieren Sie niemals nicht vertrauenswürdige Werte in diese Form. Docker-Starts
erfolgen asynchron, sodass ein Node nicht die Readiness-Prüfungen eines anderen Nodes blockieren kann.
Schlägt die Cluster-Erstellung fehl, wartet der Helper auf jede angestoßene Erstellung,
bereinigt alle zurückgegebenen Nodes und entfernt sein eigenes Netzwerk. Start- und Bereinigungsfehler
bleiben gemeinsam sichtbar.

## Performance-Helper — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Ein Perzentil über wiederholte Durchläufe ist hier die sinnvolle Messgröße: Eine einzelne
Wall-Clock-Messung, verglichen mit einem pauschalen Millisekunden-Grenzwert,
misst genauso sehr die Hardware wie den Code. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) verfolgt das Heap-Wachstum über
Iterationen hinweg (führen Sie Node für genaue Messwerte mit `--expose-gc` aus).

## Env-Helper — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Die gemeinsamen Endpunkte für den Test-Stack. Die Ports weichen absichtlich von
den Standardwerten ab, damit ein Testlauf nicht auf die lokale Redis- oder
Postgres-Instanz eines Entwicklers zugreift:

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

Jeder Wert lässt sich über die entsprechende Umgebungsvariable überschreiben
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — jeweils auch als Konstante aus
`@omnitron-dev/testing/env` exportiert).

Verwenden Sie in Datenbanktests die gemeinsame `TEST_POSTGRES_URL`, statt einen
festen Port zu wiederholen. Eine explizite `TEST_POSTGRES_URL` hat Vorrang; die bestehende
CI-Variable `TEST_DATABASE_URL` wird vom gemeinsamen Resolver weiterhin akzeptiert.
`testPostgresUrl(name)` ändert nur den Datenbanknamen und behält den ausgewählten
Server, die Zugangsdaten sowie die Query-Optionen bei. Die PostgreSQL-Integrations-Probes von Omnitron
lassen die CI fehlschlagen, wenn dieser Testdienst nicht verfügbar ist. Lokale Läufe melden die betroffenen
Suites als übersprungen und erklären, wie die Testinfrastruktur gestartet wird.

Workspace-Tests nutzen den Strict Environment Mode von Turbo. Die deklarierten Einstellungen `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` und `USE_MOCK_REDIS` erreichen die Testprozesse
und beeinflussen deren Cache-Keys. Docker-Verbindungseinstellungen und temporäre
Verzeichnisse werden explizit durchgereicht. Ein benutzerdefinierter Test-Port wählt daher
in einem direkten Pakettest und im vollständigen Workspace-Befehl denselben Endpunkt aus.

## Vitest-Konfigurationsbasis {#vitest-configuration-baseline}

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

> **Hinweis zu `loadRuntimeAdapter()`:** Der Node-Runtime-Adapter liest
> `global.describe`, `global.test`, `global.it`, `global.expect` und
> `global.vi`. Suites, die `loadRuntimeAdapter()` aufrufen, müssen
> `globals: true` in ihrer Vitest-Konfiguration aktivieren (oder explizite Vitest-Imports in
> reinen Node-Suites verwenden).

Wenn Tests Globals aktivieren, deklarieren Sie `"types": ["node", "vitest/globals"]` in
ihrer TypeScript-Konfiguration. Die Paketauflösung unterstützt sowohl gehoistete als auch
isolierte Dependency-Layouts; ein explizites Include von `node_modules/vitest/globals.d.ts`
setzt ein bestimmtes Layout voraus. Omnitron teilt diese Optionen über
`tsconfig.vitest.json`. Halten Sie die `tsBuildInfoFile` der Tests vom Build-Cache
getrennt, damit inkrementelle Prüfungen keine Diagnosen aus einem anderen Dateisatz wiederverwenden können.

## Cross-Runtime-Tests — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

Ausführen mit:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

Derselbe Quellcode, drei Runtimes, identische Assertions.

## Best Practices {#best-practices}

- **Verwenden Sie `createTestModule` (oder `TestApplication`)** für jeden Test, der
  mehrere Module berührt — das verdrahtet echtes DI und räumt über `cleanup()` sauber auf.
- **Überschreiben Sie an den Grenzen**, nicht mittendrin. Überschreiben Sie den
  Mailer (externe Grenze), nicht einen internen
  Service.
- **Wählen Sie den passenden Datenbank-Helper:** `createTestDatabase({ forceSqlite: true })`
  oder `withTestDatabase` für schnelle SQLite-Tests; `DatabaseTestingModule.forTest`
  gegen `TEST_POSTGRES_URL` oder `DatabaseTestManager.createPostgresContainer`,
  wenn das Verhalten von echter Postgres-Semantik (RLS, Advisory Locks, jsonb) abhängt.
- **`waitForEvents` / `createEventSpy`** für Event-Assertions; vermeiden Sie `setTimeout`.
- **Verwenden Sie `assertRejects` (`@omnitron-dev/testing/helpers`) oder `assertThrows`
  (`@omnitron-dev/testing/titan`)** anstelle von `try/catch + expect.fail` —
  besser lesbar und erfasst mehr Informationen.

## Anti-Patterns {#anti-patterns}

- **Warten per Sleep auf das Auflösen von Promises.** Verwenden Sie `flushPromises`, `waitFor` oder
  `waitForCondition`.
- **Geteilte `Application` über mehrere Tests hinweg** ohne ordnungsgemäßes Zurücksetzen.
  Veränderter DI-Zustand sickert durch.
- **Echtes Netzwerk in Unit-Tests.** Verwenden Sie Mocks; behalten Sie echte Netzwerke
  Integrationstests / E2E vor.
- **Tests, die von der Reihenfolge abhängen.** Vitest parallelisiert; ein
  reihenfolgeabhängiger Test wird künftig instabil (flaky).

## Siehe auch {#see-also}

- [Testübersicht](./index.md) — die Testpyramide + wann was zu verwenden ist
- [Integrationsmuster](./integration.md) — `createTestModule` und Datenbank-Rezepte
- [Cross-Runtime-Testing](./cross-runtime.md) — Node + Bun + Deno
- [React-Komponententests](./react.md) — `TestNetronProvider`-Muster
- [common — Promise-Helper](../utilities/common.md#promise-helpers) — Bausteine, auf denen `testing` aufbaut
