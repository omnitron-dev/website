---
sidebar_position: 2
id: "de/testing/testing-package"
slug: "/de/docs/testing/testing-package"
title: "Paket @omnitron-dev/testing"
description: "Runtime-übergreifende Test-Utilities — asynchrone Hilfsfunktionen, Runtime-Adapter und Mock-Typen."
locale: "de"
canonicalId: "testing/testing-package"
canonicalSha256: "708c72172b855fda"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Runtime-übergreifende Test-Hilfsfunktionen. Derselbe Testquellcode läuft unter
**Vitest** (Node), **`bun:test`** (`bun test` unter Bun) und **Deno test**.
Das Paket stellt typisierte Mock-Primitive, asynchrone Hilfsfunktionen, eine
Runtime-Erkennung sowie Titan-spezifische Test-Integrationen bereit.

Verifiziert gegen `packages/testing/src/`.

## Inhalt {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Promise-, Timer- und Event-Hilfsfunktionen für Tests
- `docker/` — Hilfsfunktionen zum Starten von Postgres / Redis in Tests
- `helpers/` — Allgemeine Test-Hilfsfunktionen
- `performance/` — Benchmarks & Latenz-Utilities
- `runtime/` — Runtime-Adapter (Node/Vitest, Bun, Deno)
- `titan/` — Titan-spezifische Test-Utilities (Application, DI-Overrides)
- `env.ts` — Hilfsfunktionen für die Testumgebung
- `errors.ts` — Hilfsfunktionen für den Fehlerabgleich
- `globals.d.ts` — Vitest- / Jest-Globals (ohne Import)
:::

## Runtime-Erkennung {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Derselbe Test-Codepfad läuft unverändert unter Node (via Vitest), Bun (via
`bun:test`) und Deno (via `Deno.test`) für `describe`, `it`, `test`,
`expect`, die vier Hooks sowie das grundlegende `vi`-Mocking (`fn`, `spyOn`,
`isMockFunction` und Timer-Methoden) — abgesichert durch den
Adapter-Oberflächentest des Pakets über alle drei Runtimes hinweg. (Erweiterte
Vitest-spezifische APIs wie Modul-Mocking bleiben Node-/Vitest-spezifisch.)

**Hinweis zu Fake-Timern:** `fakeTimers` funktioniert unter Node/Vitest und
Deno (`FakeTime`), delegiert unter **Bun** jedoch an `timerUtils` und verhält
sich in `v0.4.47` als stiller No-Op (prüfen Sie dies mit
`supportsFakeTimers()` / `skipIfNoFakeTimers()`). Die Root-Runtime-Exporte
umfassen außerdem `isNode`, `isBun`, `isDeno`, `isVitest`,
`normalizeGlobalChecks`, `expectAsync`, `sleep`, `timerUtils`,
`setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`,
`clearAllTimers` sowie die direkten Adapter-Subpfade `./runtime/vitest`,
`./runtime/node`, `./runtime/bun` und `./runtime/deno`.

## Typisierte Mock-Funktion {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

Bevorzugen Sie `mock.calls.at(-1)` für portierbare Assertions auf den letzten
Aufruf über Node, Bun und Deno hinweg. Beachten Sie, dass das exportierte
Interface `MockFunction<T>` `mock.lastCall` als Funktion typisiert
(`() => Parameters<T> | undefined`, passend zum Deno-Adapter), während
`vi.fn()` von Vitest `mock.lastCall` als Array-Eigenschaft
(`Parameters<T> | undefined`) bereitstellt. Eine direkte Zuweisung von
`vi.fn()` an `MockFunction<T>` oder der Aufruf `mock.lastCall()` schlägt unter
Vitest daher fehl.

## Asynchrone Hilfsfunktionen — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Ebenfalls über das Paket-Root re-exportiert.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Führt ein Polling durch, bis ein Prädikat wahr ist, oder wirft bei Ablauf der
Frist einen Fehler:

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
positionellen Argumenten aus.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Wartet gleichzeitig auf mehrere Events auf einem Emitter und löst mit deren
Payloads in der angeforderten Reihenfolge auf (wobei im `finally`-Block bei
einem Timeout oder Registrierungsfehler alle Timer und verbleibenden Listener
über `EventListenerTracker` bereinigt werden):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` und `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` zeichnet jeden Payload für ein einzelnes Event auf und gibt
`{ events, clear }` zurück. `EventCollector` macht dasselbe für mehrere
Events und ergänzt Assertions:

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

Registriert Listener und entfernt sie alle in einem einzigen Aufruf — die
häufigste Ursache für eine undichte Test-Suite ist ein Listener, den niemand
wieder abgemeldet hat:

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

`RetryOptions` ist `{ retries?, delay?, backoff?, onRetry? }`. `retries` ist
standardmäßig auf 3 gesetzt, sodass ein Aufruf mit einem unbekannten Schlüssel
trotzdem dreimal ausgeführt wird und scheinbar funktioniert — auf dieser Seite
wurde zuvor `{ attempts: 3 }` dokumentiert, was überhaupt nicht ausgewertet
wird.

`onRetry(error, attempt)` wird zwischen den Versuchen ausgelöst. Dies ist der
richtige Hook, wenn ein instabiler Test ausgeben soll, WARUM er wiederholt
wurde, statt nur zu melden, dass er bestanden hat.

### `createDeferred()` / `defer()` — ein von außen aufgelöstes Promise {#createdeferred--defer--a-promise-resolved-from-outside}

Zwei Ausprägungen derselben Idee – der Unterschied liegt darin, was Sie
zurückbekommen:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` gibt ein schlichtes `Deferred<T>` zurück — `{ promise, resolve, reject }`,
ohne Klasse. `createDeferred()` gibt ein `DeferredPromise<T>` zurück, das eine
einzige Sache hinzufügt: den `isSettled`-Getter.

Das ist der gesamte Unterschied, und es lohnt sich, das klar auszusprechen, da
die naheliegende Vermutung falsch ist. Ein zweites `resolve` wird von BEIDEN
ignoriert — das ist gewöhnliche Promise-Semantik und nichts, was die Klasse
hinzufügt. Was die Klasse hinzufügt, ist die Möglichkeit abzufragen, ob das
Promise bereits abgeschlossen („settled“) ist, ohne darauf zu warten (`await`).
Ein Test benötigt genau das, wenn er per Assertion prüfen muss, dass etwas
NOCH NICHT passiert ist.

Verwenden Sie `defer()`, sofern Sie genau diese Frage nicht beantworten
müssen.

Beide Varianten sind die richtige Wahl, wenn ein Test auf etwas warten muss,
das durch einen Callback signalisiert wird, und die falsche Wahl, wenn eine
Bedingung einfach per Polling geprüft werden kann — dafür gibt es `waitFor`,
das kein unaufgelöstes Promise zurücklässt, falls das Event niemals eintrifft.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Sammelt Auslösungen eines einzelnen Events, bis `condition(events)` `true`
zurückgibt, und löst dann mit ihnen auf. `waitForEvents` oben wartet auf je ein
Exemplar JEDES benannten Events; diese Funktion wartet auf so viele Exemplare
EINES Events, wie die Bedingung verlangt.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Treibt die Zeit deterministisch voran, statt zu warten (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; beachten Sie, dass `setInterval` über rekursives `setTimeout`
emuliert wird).

## Fehler — `errors.ts` {#errors--errorsts}

Das Paket exportiert eigene Fehlerklassen:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` wird von den Wait-, Timeout- und Event-Hilfsfunktionen geworfen;
`NotFoundError` wird von `PerfTimer.measure` geworfen; und `RetryError` ist
eine exportierte Fehlerklasse für die Verwendung durch Konsumenten (`retry()`
wirft direkt den letzten von `fn` geworfenen Rohfehler erneut, statt ihn in
`RetryError` einzuhüllen).

Um per Assertion zu prüfen, dass ein Aufruf fehlschlägt (rejects), verwenden
Sie `assertRejects` aus `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Übergeben Sie als zweites Argument immer einen erwarteten String, einen
RegExp oder einen Error-Konstruktor (das Weglassen von `expectedError` weist
in `v0.4.47` einen Fehler auf, bei dem der Assertion-Fehler eines aufgelösten
Promise abgefangen und verschluckt wird).

## Allgemeine Hilfsfunktionen — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Für erschöpfende State-Machine-Tests untersucht
`verifyFiniteTraces(model, subject, bounds)` begrenzte Aktions-Traces gegen
ein `FiniteTraceModel` (`readTraceBounds()` liest Umgebungsgrenzen aus), und
`recordTraceReceipt(report)` schreibt einen verifizierbaren Trace-Beleg.

## Titan-spezifische Integration — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Erstellt einen `TestContainer` mit einfachen Nexus-`IModule`-Objekten, Providern und Mocks für schnelle Unit-Tests auf Container-Ebene:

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

`TestModule` stellt außerdem `mock()`, `stub()`, `override(token).useValue / useClass / useFactory`, `spy()`, `get()`, `resetMocks()`, `clearMocks()` und `restore()` bereit.

:::warning{title="`createTestModule` und `TestModule.createApplication()` in `v0.4.47`"}
- `createTestModule({ modules })` ruft `Container.loadModule` direkt auf, wodurch nur eigene Felder `module.name` / `module.providers` / `module.imports` gelesen und Metadaten des `@Module(...)`-Decorators ignoriert werden. Wenn Sie `new AppModule()` für eine mit `@Module` dekorierte Klasse übergeben, werden null Provider registriert, und die Übergabe von `DynamicModule`-Deskriptoren ohne `.name` (wie `DatabaseTestingModule.forTest(...)` oder `TitanDatabaseModule.forRoot(...)`) schlägt in TypeScript fehl und löst zur Laufzeit `Circular module dependency detected: undefined -> undefined` aus. Laden Sie `@Module`-Klassen und `DynamicModule`s über `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })` (oder `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` startet die Anwendung **nicht** und versucht in `v0.4.47`, die reine Getter-Eigenschaft `container` von `Application` neu zuzuweisen (`TypeError` im ESM-Strict-Mode). Verwenden Sie `createTestModule` ausschließlich für Tests auf Container-Ebene über `mod.getContainer()`.
:::

`testModule()` bietet dieselbe Funktionalität mit einem Fluent Builder (`withModule`, `withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Ein schlankerer Wrapper, wenn Sie die Application selbst benötigen (stellt außerdem `TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` und `mock()` bereit):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Beachten Sie zwei Einschränkungen von `TestApplication` in `v0.4.47`: `bootstrap()` übergibt `gracefulShutdown: false` (was `Application` zugunsten von `disableGracefulShutdown` / `processHandlers` ignoriert), und `override()` greift auf eine nicht vorhandene Map `container.bindings` zu (`TypeError`); um Modul-Provider sauber zu überschreiben, verwenden Sie `new Application({ processHandlers: false, disableGracefulShutdown: true })` mit `app.registerModule(...)` und `app.register(token, def, { override: true })` vor `app.start()`.

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` und `TestTiming` sind vorgefertigte Fixtures für gängige Strukturen — siehe `packages/testing/src/titan/test-fixtures.ts`.

### Datenbank-Tests, Mocks und Test-Harnesses {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` exportiert außerdem High-Level-Hilfsfunktionen für Datenbanken, Core-Service-Mocks, Process-Manager-Suites und die Inspektion von DI-Containern:

| Bereich | Exporte |
| --- | --- |
| **Datenbank-Tests** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Service-Mocks** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis-Fixtures** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Process-Manager** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-Harnesses & Assertions** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus-DI- & Container-Utilities** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Namenskollision mit `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` re-exportiert Nexus' eigenes `waitFor(condition, timeout?, interval?)` (positionale Argumente, wirft einen einfachen `Error`) sowie `createDeferred()` (einfaches `{ promise, resolve, reject }` ohne `isSettled`). Diese unterscheiden sich von dem auf `WaitOptions` basierenden `waitFor` und dem ein `DeferredPromise` zurückgebenden `createDeferred`, die von `@omnitron-dev/testing` und `@omnitron-dev/testing/async` exportiert werden.
:::

Konkrete Beispiele für `DatabaseTestingModule.forTest` und `withTestDatabase` finden Sie unter [Integrationsmuster](./integration.md#database-integration).

## Docker-Hilfsfunktionen — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Verwenden Sie die Datenbank- und Redis-Hilfsfunktionen, wenn ein Integrationstest einen echten Dienst benötigt. Jede Factory gibt einen `DockerContainer` mit den zugewiesenen Ports und einer `cleanup()`-Methode zurück.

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

Bei `port: 'auto'` lesen Sie den zugewiesenen Loopback-Port über `container.ports.get(6379)` aus. Die Readiness-Probes für PostgreSQL und MySQL verwenden TCP, sodass ein temporärer Initialisierungs-Socket die Datenbank nicht fälschlicherweise als bereit markiert. Ein benutzerdefiniertes `waitFor`, das sowohl `port` als auch `healthcheck` angibt, wartet auf beide Bedingungen.

Wählen Sie für parallele Tests eindeutige Namen. Eine Namenskollision schlägt fehl, bevor die Hilfsfunktion den bestehenden Container verändern kann. Das Cleanup adressiert die vom Manager erstellte Docker-ID. Sie können Tests über den Namen an ein bestehendes Netzwerk anhängen; das Netzwerk verbleibt bei seinem Eigentümer.

Im Omnitron-Repository startet `pnpm test:ci` ein dediziertes Compose-Projekt, führt die Workspace-Suite aus und entfernt anschließend die Testressourcen dieses Projekts. Ein fehlgeschlagener Start, eine fehlgeschlagene Suite oder ein fehlgeschlagener Teardown liefert einen Exit-Status ungleich null. Wenn Sie zwei Suites auf demselben Host ausführen, weisen Sie wie in der Root-Compose-Datei beschrieben unterschiedliche Test-Ports zu.

`RedisTestManager` erstellt zudem Multi-Node-Topologien — `createRedisCluster()`, `createRedisSentinel()` sowie die Managed-Lifecycle-Hilfsfunktionen `withRedis`, `withRedisCluster`, `withRedisSentinel` —, während `DatabaseTestManager` zusätzlich `createMySQLContainer`, `createMariaDBContainer`, `withPostgres` und `withMySQL` bereitstellt und `DockerTestManager` (`withContainer` usw.) als gemeinsamer Low-Level-Treiber dient.

Übergeben Sie Container-Befehle als Array, um literale Argumente einschließlich leerer Strings beizubehalten: `command: ['redis-server', '--save', '']`. Ein String wird bewusst über `sh -c` ausgeführt; interpolieren Sie niemals nicht vertrauenswürdige Werte in diese Form. Docker-Starts laufen asynchron, sodass ein Node nicht die Readiness-Checks eines anderen Nodes blockieren kann. Schlägt die Cluster-Erstellung fehl, wartet die Hilfsfunktion auf jeden gestarteten Erstellungsversuch, bereinigt alle zurückgegebenen Nodes und entfernt das eigene Netzwerk. Start- und Cleanup-Fehler bleiben gemeinsam sichtbar.

## Performance-Hilfsfunktionen — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Ein Perzentil über wiederholte Durchläufe ist hier das sinnvolle Maß: Eine einzelne Wall-Clock-Messung gegen eine feste Millisekunden-Grenze misst genauso sehr die Maschine wie den Code. `MemoryLeakDetector` (`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`) verfolgt das Heap-Wachstum über Iterationen hinweg (führen Sie Node für präzise Messwerte mit `--expose-gc` aus).

## Env-Hilfsfunktionen — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Die gemeinsamen Endpunkte für den Test-Stack. Die Ports weichen bewusst von den Standardwerten ab, damit ein Testlauf nicht auf die lokale Redis- oder Postgres-Instanz der Entwickler zugreift:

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

Jeder Wert lässt sich über die passende Umgebungsvariable überschreiben (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB` — jeweils auch als Konstante aus `@omnitron-dev/testing/env` exportiert).

Verwenden Sie in Datenbanktests die gemeinsame `TEST_POSTGRES_URL`, statt einen festen Port zu wiederholen. Eine explizit gesetzte `TEST_POSTGRES_URL` hat Vorrang; die bestehende CI-Variable `TEST_DATABASE_URL` wird vom gemeinsamen Resolver weiterhin akzeptiert. `testPostgresUrl(name)` ändert nur den Datenbanknamen und behält den ausgewählten Server, die Zugangsdaten und die Query-Optionen bei. Omnitrons PostgreSQL-Integrations-Probes lassen die CI fehlschlagen, wenn dieser Testdienst nicht verfügbar ist. Lokale Läufe melden die betroffenen Suites als übersprungen und erklären, wie die Test-Infrastruktur gestartet wird.

Workspace-Tests nutzen den Strict-Environment-Modus von Turbo. Die deklarierten Einstellungen `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` und `USE_MOCK_REDIS` erreichen die Testprozesse und beeinflussen deren Cache-Schlüssel. Docker-Verbindungseinstellungen und temporäre Verzeichnisse werden explizit durchgereicht. Ein benutzerdefinierter Test-Port wählt daher sowohl in einem direkten Paket-Test als auch im vollständigen Workspace-Befehl denselben Endpunkt aus.

## Vitest-Basiskonfiguration {#vitest-configuration-baseline}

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

> **Hinweis zu `loadRuntimeAdapter()`:** Der Node-Runtime-Adapter liest `global.describe`, `global.test`, `global.it`, `global.expect` und `global.vi`. Suites, die `loadRuntimeAdapter()` aufrufen, müssen `globals: true` in ihrer Vitest-Konfiguration aktivieren (oder in reinen Node-Suites explizite Vitest-Imports verwenden).

Wenn Tests Globals aktivieren, deklarieren Sie `"types": ["node", "vitest/globals"]` in ihrer TypeScript-Konfiguration. Die Paketauflösung unterstützt sowohl gehoistete als auch isolierte Abhängigkeits-Layouts; ein explizites Include von `node_modules/vitest/globals.d.ts` setzt ein bestimmtes Layout voraus. Omnitron teilt diese Optionen über `tsconfig.vitest.json`. Halten Sie die `tsBuildInfoFile` der Tests vom Build-Cache getrennt, damit inkrementelle Prüfungen keine Diagnosen aus einem anderen Dateisatz wiederverwenden.

## Runtime-übergreifende Tests — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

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

- **Verwenden Sie `createTestModule` (oder `TestApplication`)** für jeden Test, der mehrere Module berührt — dies verdrahtet echtes DI und räumt über `cleanup()` sauber auf.
- **Überschreiben Sie an den Systemgrenzen**, nicht mittendrin. Überschreiben Sie den Mailer (externe Grenze), nicht einen internen Service.
- **Wählen Sie den passenden Datenbank-Helfer:** `createTestDatabase({ forceSqlite: true })` oder `withTestDatabase` für schnelle SQLite-Tests; `DatabaseTestingModule.forTest` gegen `TEST_POSTGRES_URL` oder `DatabaseTestManager.createPostgresContainer`, wenn das Verhalten von echter Postgres-Semantik (RLS, Advisory Locks, jsonb) abhängt.
- **`waitForEvents` / `createEventSpy`** für Event-Assertions verwenden; vermeiden Sie `setTimeout`.
- **Verwenden Sie `assertRejects` (`@omnitron-dev/testing/helpers`) oder `assertThrows` (`@omnitron-dev/testing/titan`)** anstelle von `try/catch + expect.fail` — besser lesbar und erfasst mehr Informationen.

## Anti-Patterns {#anti-patterns}

- **Warten mittels Sleep auf das Auflösen von Promises.** Verwenden Sie `flushPromises`, `waitFor` oder `waitForCondition`.
- **Gemeinsam genutzte `Application` über Tests hinweg** ohne sauberes Zurücksetzen. Veränderter DI-Zustand sickert durch.
- **Echtes Netzwerk in Unit-Tests.** Verwenden Sie Mocks; behalten Sie echte Verbindungen für Integrations- / E2E-Tests vor.
- **Tests, die von einer bestimmten Reihenfolge abhängen.** Vitest parallelisiert; ein reihenfolgeabhängiger Test wird künftig flaky.

## Siehe auch {#see-also}

- [Test-Übersicht](./index.md) — die Testpyramide + wann was eingesetzt wird
- [Integrationsmuster](./integration.md) — `createTestModule` und Datenbank-Rezepte
- [Runtime-übergreifende Tests](./cross-runtime.md) — Node + Bun + Deno
- [React-Komponententests](./react.md) — `TestNetronProvider`-Muster
- [common — Promise-Hilfsfunktionen](../utilities/common.md#promise-helpers) — Bausteine, auf denen `testing` aufbaut
