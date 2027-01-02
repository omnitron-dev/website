---
sidebar_position: 2
id: "de/testing/testing-package"
slug: "/de/docs/testing/testing-package"
title: "@omnitron-dev/testing – Test-Hilfsprogramme"
description: "Runtime-übergreifende Test-Hilfsprogramme — Async-Hilfsfunktionen, Runtime-Adapter und Mock-Typen."
locale: "de"
canonicalId: "testing/testing-package"
canonicalSha256: "89e81b9f1d970243"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Runtime-übergreifende Test-Hilfsprogramme. Derselbe Test-Quellcode läuft unverändert unter **Vitest** (Node), **`bun:test`** (`bun test` unter Bun) und **Deno test**. Das Paket bietet typisierte Mock-Primitive, asynchrone Hilfsfunktionen, Runtime-Erkennung sowie Titan-spezifische Test-Anbindungen.

Geprüft gegen `packages/testing/src/`.

## Inhalt des Pakets {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Promise- + Timer- + Event-Hilfsfunktionen für Tests
- `docker/` — Hilfsfunktionen zum Starten von Postgres / Redis in Tests
- `helpers/` — Allgemeine Test-Hilfsfunktionen
- `performance/` — Benchmarks & Latenz-Hilfsfunktionen
- `runtime/` — Runtime-Adapter (Node/Vitest, Bun, Deno)
- `titan/` — Titan-spezifische Test-Hilfsprogramme (Application, DI-Überschreibungen)
- `env.ts` — Hilfsfunktionen für Testumgebungen
- `errors.ts` — Hilfsfunktionen zum Abgleichen von Fehlern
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

Derselbe Test-Codepfad läuft unverändert auf Node (über Vitest), Bun (über `bun:test`) und Deno (über `Deno.test`) für `describe`, `it`, `test`, `expect`, die vier Hooks sowie das grundlegende `vi`-Mocking (`fn`, `spyOn`, `isMockFunction` und Timer-Methoden) — sichergestellt durch den Adapter-Oberflächentest des Pakets über alle drei Runtimes hinweg. (Erweiterte reine Vitest-APIs wie Modul-Mocking bleiben Node-/Vitest-spezifisch.)

**Hinweis zu Fake-Timern:** `adapter.fakeTimers` / `adapter.vi` funktioniert unter Node/Vitest und Deno (`FakeTime`), delegiert unter **Bun** jedoch an `timerUtils` und verhält sich in `v0.4.49` als stiller No-op. Beachten Sie außerdem, dass `supportsFakeTimers()` / `skipIfNoFakeTimers()` sowie die Root-Hilfsfunktionen `timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime` und `clearAllTimers` nur unter Node/Vitest erkennen bzw. arbeiten (unter Bun und Deno geben sie `false`/`true` zurück bzw. sind ein No-op). Die Root-Runtime-Exporte umfassen zudem `isNode`, `isBun`, `isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep` sowie die direkten Adapter-Subpfade `./runtime/vitest`, `./runtime/node`, `./runtime/bun` und `./runtime/deno`.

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

Verwenden Sie vorzugsweise `mock.calls.at(-1)` für portable Assertions auf den letzten Aufruf über Node, Bun und Deno hinweg. Beachten Sie, dass das exportierte Interface `MockFunction<T>` `mock.lastCall` als Funktion typisiert (`() => Parameters<T> | undefined`, passend zum Deno-Adapter), während Vitests `vi.fn()` `mock.lastCall` als Array-Eigenschaft (`Parameters<T> | undefined`) bereitstellt. Daher schlägt die direkte Zuweisung von `vi.fn()` an `MockFunction<T>` oder der Aufruf von `mock.lastCall()` unter Vitest fehl.

## Asynchrone Hilfsfunktionen — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Werden auch vom Paket-Root re-exportiert.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Fragt periodisch ab, bis ein Prädikat wahr ist, oder wirft bei Ablauf der Frist einen Fehler:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Standardwerte: 5 s Timeout, 50 ms Intervall, Meldung `'Condition not met'`. `waitForCondition(fn, timeout, interval)` führt dieselbe Prüfung mit Positionsargumenten durch.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Wartet gleichzeitig auf mehrere Events eines Emitters, löst mit deren Payloads in der angeforderten Reihenfolge auf und bereinigt bei einem Timeout oder einem Registrierungsfehler im `finally`-Block alle Timer und verbleibenden Listener über `EventListenerTracker`:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` und `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` zeichnet jede Payload für ein einzelnes Event auf und gibt `{ events, clear }` zurück. `EventCollector` tut dasselbe für mehrere Events und ergänzt Assertions:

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

Registriert Listener und entfernt sie alle mit einem einzigen Aufruf — die häufigste Ursache für speicherleckende Test-Suites ist ein Listener, den niemand abgemeldet hat:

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

`RetryOptions` hat die Form `{ retries?, delay?, backoff?, onRetry? }`. `retries` ist standardmäßig auf 3 gesetzt, sodass ein Aufruf mit einem nicht erkannten Schlüssel trotzdem dreimal ausgeführt wird und scheinbar funktioniert — auf dieser Seite war zuvor `{ attempts: 3 }` dokumentiert, was jedoch überhaupt nicht ausgelesen wird.

`onRetry(error, attempt)` wird zwischen den Versuchen ausgelöst — diesen Hook sollten Sie verwenden, wenn ein instabiler (flaky) Test ausgeben soll, WARUM er erneut ausgeführt wurde, statt nur zu melden, dass er bestanden hat.

### `createDeferred()` / `defer()` — ein von außen aufgelöstes Promise {#createdeferred--defer--a-promise-resolved-from-outside}

Zwei Ausprägungen derselben Idee – der Unterschied liegt im Rückgabewert:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` gibt ein schlichtes `Deferred<T>` zurück — `{ promise, resolve, reject }`, ohne Klasse. `createDeferred()` gibt ein `DeferredPromise<T>` zurück, das genau eine Sache ergänzt: den Getter `isSettled`.

Das ist der gesamte Unterschied, und es lohnt sich, dies klar festzuhalten, da die naheliegende Vermutung falsch ist. Ein zweites `resolve` wird von BEIDEN ignoriert — das ist gewöhnliche Promise-Semantik und nichts, was erst die Klasse hinzufügt. Was die Klasse ergänzt, ist die Möglichkeit abzufragen, ob das Promise bereits abgeschlossen (settled) ist, ohne darauf zu warten — genau das benötigt ein Test, wenn er prüfen muss, dass etwas NOCH NICHT eingetreten ist.

Verwenden Sie `defer()`, sofern Sie diese Abfrage nicht benötigen.

Beide sind die richtige Wahl, wenn ein Test auf etwas warten muss, das ein Callback signalisiert, und die falsche Wahl, wenn eine Bedingung einfach abgefragt (gepollt) werden kann — dafür gibt es `waitFor`, und es lässt kein unerledigtes Promise zurück, falls das Event niemals eintritt.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Sammelt alle Auslösungen eines einzelnen Events, bis `condition(events)` true zurückgibt, und löst dann mit ihnen auf. `waitForEvents` weiter oben wartet auf je eines von JEDEM benannten Event; diese Funktion wartet auf so viele Auslösungen EINES Events, wie die Bedingung verlangt.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Treibt die Zeit deterministisch voran, anstatt zu warten (`install()`, `restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`, `reset()`; beachten Sie, dass `setInterval` über rekursives `setTimeout` emuliert wird).

## Fehler — `errors.ts` {#errors--errorsts}

Das Paket exportiert seine eigenen Fehlerklassen:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` wird von den Wait-, Timeout- und Event-Hilfsfunktionen geworfen; `NotFoundError` wird von `PerfTimer.measure` geworfen; und `RetryError` ist eine exportierte Fehlerklasse für die Verwendung durch Konsumenten (`retry()` wirft den zuletzt von `fn` geworfenen Rohfehler erneut, anstatt ihn in `RetryError` einzuschließen).

Um sicherzustellen, dass ein Aufruf fehlschlägt (rejected), verwenden Sie `assertRejects` aus `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

Übergeben Sie als zweites Argument immer einen erwarteten String, einen RegExp oder einen Standard-`ErrorConstructor` (`typeof Error`, z. B. `Error`, `TypeError`) (das Weglassen von `expectedError` hat in `v0.4.49` einen Fehler, bei dem der Assertion-Fehler eines aufgelösten Promise abgefangen und verschluckt wird; für benutzerdefinierte `Error`-Unterklassen mit nicht standardmäßigen Konstruktorparametern wie `NotFoundError` verwenden Sie `await expect(...).rejects.toBeInstanceOf(NotFoundError)`).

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

Für erschöpfende Zustandsautomaten-Tests untersucht `verifyFiniteTraces(model, subject, bounds)` begrenzte Aktionsspuren gegen ein `FiniteTraceModel` (`readTraceBounds()` liest Umgebungsgrenzen aus), und `recordTraceReceipt(report)` schreibt einen verifizierbaren Trace-Beleg.

## Titan-spezifische Anbindung — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Erstellt einen `TestContainer` mit einfachen Nexus-`IModule`-Objekten, Providern und
Mocks für schnelle Unit-Tests auf Container-Ebene:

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

`TestModule` stellt außerdem `mock()`, `stub()`,
`override(token).useValue / useClass / useFactory`, `spy()`, `get()`,
`resetMocks()`, `clearMocks()` und `restore()` bereit.

:::warning{title="`createTestModule` und `TestModule.createApplication()` in `v0.4.49`"}
- `createTestModule({ modules })` ruft direkt `Container.loadModule` auf, das
  nur eigene Felder `module.name` / `module.providers` / `module.imports` ausliest
  und Metadaten des `@Module(...)`-Dekorators ignoriert. Wird `new AppModule()` für
  eine mit `@Module` dekorierte Klasse übergeben, werden null Provider registriert,
  und das Übergeben von `DynamicModule`-Deskriptoren ohne `.name` (wie
  `DatabaseTestingModule.forTest(...)` oder `TitanDatabaseModule.forRoot(...)`)
  schlägt in TypeScript fehl und wirft zur Laufzeit `Circular module dependency detected: undefined -> undefined`.
  Laden Sie `@Module`-Klassen und `DynamicModule`s über
  `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`
  (oder `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`).
- `TestModule.createApplication()` startet die Anwendung **nicht**, und in
  `v0.4.49` versucht es, die nur mit einem Getter versehene `container`-Eigenschaft
  von `Application` neu zuzuweisen (`TypeError` im ESM-Strict-Mode). Verwenden Sie
  `createTestModule` ausschließlich für Tests auf Container-Ebene über `mod.getContainer()`.
:::

`testModule()` bietet dasselbe mit einem Fluent-Builder (`withModule`,
`withProvider`, `withMock`, `withConfig`, `withAutoMock`):

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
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

Beachten Sie zwei Einschränkungen in `v0.4.49` bei `TestApplication`: `bootstrap()` übergibt
`gracefulShutdown: false` (was `Application` zugunsten von
`disableGracefulShutdown` / `processHandlers` ignoriert), und `override()` greift auf eine
nicht existierende `container.bindings`-Map zu (`TypeError`); um Modul-Provider
sauber zu überschreiben, verwenden Sie `new Application({ processHandlers: false, disableGracefulShutdown: true })`
mit `app.registerModule(...)` und `app.register(token, def, { override: true })`
vor `app.start()`.

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` und `TestTiming` sind vorgefertigte Fixtures für die gängigen
Strukturen — siehe `packages/testing/src/titan/test-fixtures.ts`.

### Datenbank-Tests, Mocks und Test-Harnesses {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` exportiert außerdem höherwertige Hilfsfunktionen für Datenbanken,
Core-Service-Mocks, Process-Manager-Suiten und die Inspektion des DI-Containers:

| Bereich | Exporte |
| --- | --- |
| **Datenbank-Tests** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Service-Mocks** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis-Fixtures** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Process-Manager** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-Harnesses & Assertions** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus-DI & Container-Utils** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Namenskollision mit `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` re-exportiert Nexus' eigene Funktionen `waitFor(condition, timeout?, interval?)`
(Positionsargumente, wirft einen einfachen `Error`) und `createDeferred()` (einfaches
`{ promise, resolve, reject }` ohne `isSettled`), die sich von dem auf
`WaitOptions` basierenden `waitFor` und dem `DeferredPromise` zurückgebenden `createDeferred`
unterscheiden, die aus `@omnitron-dev/testing` und `@omnitron-dev/testing/async` exportiert werden.
:::

Siehe [Integrationsmuster](./integration.md#database-integration) für konkrete
Beispiele zu `DatabaseTestingModule.forTest` und `withTestDatabase`.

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

Bei `port: 'auto'` lesen Sie den zugewiesenen Loopback-Port über `container.ports.get(6379)` aus. Bereitschaftsprüfungen für PostgreSQL und MySQL verwenden TCP, sodass ein temporärer Initialisierungs-Socket die Datenbank nicht fälschlicherweise als bereit markieren kann. Ein benutzerdefiniertes `waitFor`, das sowohl `port` als auch `healthcheck` angibt, wartet auf beide Bedingungen.

Wählen Sie für parallele Tests eindeutige Namen. Eine Namenskollision schlägt fehl, bevor die Hilfsfunktion den bestehenden Container berühren kann. Das Cleanup adressiert die Docker-ID, die der Manager erstellt hat. Sie können Tests über den Namen an ein bestehendes Netzwerk anhängen. Das Netzwerk bleibt bei seinem Eigentümer.

Im Omnitron-Repository startet `pnpm test:ci` ein dediziertes Compose-Projekt, führt die Workspace-Suite aus und entfernt die Testressourcen dieses Projekts wieder. Ein fehlgeschlagener Start, eine fehlgeschlagene Suite oder ein fehlgeschlagener Teardown gibt einen Exit-Status ungleich null zurück. Wenn zwei Suiten auf demselben Host ausgeführt werden, weisen Sie unterschiedliche Test-Ports zu, wie in der Root-Compose-Datei beschrieben.

`RedisTestManager` erstellt zudem Multi-Node-Topologien —
`createRedisCluster()`, `createRedisSentinel()` sowie die Hilfsfunktionen mit verwaltetem Lebenszyklus
`withRedis`, `withRedisCluster`, `withRedisSentinel` — während
`DatabaseTestManager` zusätzlich `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` und `withMySQL` bereitstellt und
`DockerTestManager` (`withContainer` usw.) der gemeinsam genutzte Low-Level-Treiber ist.

Übergeben Sie bei Container-Befehlen ein Array, um literale Argumente einschließlich
leerer Zeichenketten zu erhalten: `command: ['redis-server', '--save', '']`. Eine Zeichenkette wird
bewusst über `sh -c` ausgeführt; interpolieren Sie niemals nicht vertrauenswürdige Werte in diese Form. Docker-Starts
laufen asynchron, sodass ein Node die Bereitschaftsprüfungen eines anderen Nodes nicht blockieren kann.
Schlägt die Cluster-Erstellung fehl, wartet die Hilfsfunktion auf jeden gestarteten Erstellungsversuch,
bereinigt alle zurückgegebenen Nodes und entfernt ihr eigenes Netzwerk. Start- und Bereinigungsfehler
bleiben gemeinsam sichtbar.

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

Ein Perzentil über wiederholte Durchläufe ist hier das sinnvolle Maß: Eine einzelne
Wall-Clock-Messung gegen eine pauschale Millisekunden-Grenze zu vergleichen,
misst genauso sehr die Maschine wie den Code. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) verfolgt das Heap-Wachstum über
Iterationen hinweg (führen Sie Node mit `--expose-gc` aus, um genaue Messwerte zu erhalten).

## Umgebungs-Hilfsfunktionen — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Die gemeinsamen Endpunkte für den Test-Stack. Die Ports weichen bewusst von
den Standardwerten ab, sodass ein Testlauf nicht das eigene Redis oder
Postgres eines Entwicklers erreichen kann:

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

Jeder Wert kann über die entsprechende Umgebungsvariable überschrieben werden
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`,
`TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`,
`TEST_POSTGRES_DB` — jeweils auch als Konstante aus
`@omnitron-dev/testing/env` exportiert).

Verwenden Sie in Datenbanktests die gemeinsame `TEST_POSTGRES_URL`, anstatt einen
festen Port zu wiederholen. Eine explizite `TEST_POSTGRES_URL` hat Vorrang; die bestehende
CI-Variable `TEST_DATABASE_URL` wird vom gemeinsamen Resolver weiterhin akzeptiert.
`testPostgresUrl(name)` ändert nur den Datenbanknamen und behält den ausgewählten
Server, die Zugangsdaten und die Query-Optionen bei. Omnitrons PostgreSQL-Integrationsprüfungen
lassen die CI fehlschlagen, wenn dieser Testdienst nicht verfügbar ist. Lokale Läufe melden die betroffenen
Suiten als übersprungen und erklären, wie die Testinfrastruktur gestartet wird.

Workspace-Tests nutzen den Strict-Environment-Modus von Turbo. Die deklarierten Einstellungen `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` und `USE_MOCK_REDIS` erreichen die Testprozesse
und beeinflussen deren Cache-Keys. Docker-Verbindungseinstellungen und temporäre
Verzeichnisse werden explizit durchgereicht. Ein benutzerdefinierter Test-Port wählt daher
sowohl in einem direkten Pakettest als auch im vollständigen Workspace-Befehl denselben Endpunkt aus.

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
> `global.vi`. Suiten, die `loadRuntimeAdapter()` aufrufen, müssen
> `globals: true` in ihrer Vitest-Konfiguration aktivieren (oder explizite Vitest-Importe in
> reinen Node-Suiten verwenden).

Wenn Tests Globals aktivieren, deklarieren Sie `"types": ["node", "vitest/globals"]` in
ihrer TypeScript-Konfiguration. Die Paketauflösung unterstützt sowohl gehoistete als auch
isolierte Abhängigkeits-Layouts; ein expliziter Include von `node_modules/vitest/globals.d.ts`
setzt ein bestimmtes Layout voraus. Omnitron teilt diese Optionen über
`tsconfig.vitest.json`. Halten Sie die `tsBuildInfoFile` für Tests vom Build-Cache
getrennt, damit inkrementelle Prüfungen keine Diagnosen aus einer anderen Dateimenge wiederverwenden können.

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

- **Verwenden Sie `createTestModule` (oder `TestApplication`)** für jeden Test, der
  mehrere Module berührt — es verdrahtet echtes DI und baut über `cleanup()` sauber wieder ab.
- **Überschreiben Sie an Grenzen**, nicht in der Mitte. Überschreiben Sie den
  Mailer (externe Grenze), nicht einen internen Service.
- **Wählen Sie die richtige Datenbank-Hilfsfunktion:** `createTestDatabase({ forceSqlite: true })`
  oder `withTestDatabase` für schnelle SQLite-Tests; `DatabaseTestingModule.forTest`
  gegen `TEST_POSTGRES_URL` oder `DatabaseTestManager.createPostgresContainer`,
  wenn das Verhalten von echter Postgres-Semantik abhängt (RLS, Advisory Locks, jsonb).
- **`waitForEvents` / `createEventSpy`** für Event-Assertions; vermeiden Sie `setTimeout`.
- **Verwenden Sie `assertRejects` (`@omnitron-dev/testing/helpers`) oder `assertThrows`
  (`@omnitron-dev/testing/titan`)** anstelle von `try/catch + expect.fail` —
  lesbarer und erfasst mehr Informationen.

## Anti-Patterns {#anti-patterns}

- **Auf das Auflösen von Promises warten mit Sleep.** Verwenden Sie `flushPromises`, `waitFor` oder
  `waitForCondition`.
- **Gemeinsam genutzte `Application` über Tests hinweg** ohne ordnungsgemäßes Zurücksetzen.
  Veränderter DI-Zustand sickert durch.
- **Echtes Netzwerk in Unit-Tests.** Verwenden Sie Mocks; reservieren Sie echte Verbindungen für
  Integrations- / E2E-Tests.
- **Tests, die von der Reihenfolge abhängen.** Vitest parallelisiert; ein
  reihenfolgeabhängiger Test ist ein zukünftiger Flake.

## Siehe auch {#see-also}

- [Testing-Übersicht](./index.md) — die Testpyramide + wann was zu verwenden ist
- [Integrationsmuster](./integration.md) — `createTestModule` und Datenbank-Rezepte
- [Runtime-übergreifende Tests](./cross-runtime.md) — Node + Bun + Deno
- [React-Komponententests](./react.md) — `TestNetronProvider`-Muster
- [common — Promise-Hilfsfunktionen](../utilities/common.md#promise-helpers) — Bausteine, auf denen `testing` aufbaut
