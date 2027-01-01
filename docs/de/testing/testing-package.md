---
sidebar_position: 2
id: "de/testing/testing-package"
slug: "/de/docs/testing/testing-package"
title: "Das Paket @omnitron-dev/testing"
description: "Laufzeitübergreifende Test-Hilfsprogramme — asynchrone Helfer, Runtime-Adapter, Mock-Typen."
locale: "de"
canonicalId: "testing/testing-package"
canonicalSha256: "bec71e7a633bdbea"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Laufzeitübergreifende Test-Hilfsprogramme. Derselbe Testquellcode läuft unter
**Vitest** (Node), **`bun:test`** (`bun test` unter Bun) und **Deno test**.
Bietet typisierte Mock-Primitive, Async-Helfer, Runtime-Erkennung und
Titan-spezifische Test-Anbindung.

Verifiziert gegen `packages/testing/src/`.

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

Derselbe Testcodepfad läuft unverändert unter Node (über Vitest), Bun (über
`bun:test`) und Deno (über `Deno.test`) für `describe`, `it`, `test`,
`expect`, die vier Hooks und das zentrale `vi`-Mocking (`fn`, `spyOn`,
`isMockFunction` und Timer-Methoden) — abgesichert durch den
Adapter-Oberflächentest des Pakets über alle drei Runtimes hinweg. (Erweiterte
Vitest-spezifische APIs wie Modul-Mocking bleiben Node/Vitest-spezifisch.)

**Hinweis zu Fake-Timern:** `fakeTimers` funktioniert unter Node/Vitest und Deno
(`FakeTime`), delegiert unter **Bun** jedoch an `timerUtils` und verhält sich in
`v0.4.46` wie ein stilles No-op (prüfen Sie `supportsFakeTimers()` /
`skipIfNoFakeTimers()`). Die Root-Runtime-Exporte umfassen außerdem `isNode`,
`isBun`, `isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`,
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

`MockFunction<T>` bewahrt den Typ von `T`, sodass `mock.calls[0]` das
abgeleitete Parameter-Tupel ist und nicht `any[]`.

## Async-Helfer — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Wird ebenfalls über das Paket-Root re-exportiert.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Fragt zyklisch ab, bis ein Prädikat wahr ist, oder wirft bei Ablauf der Frist einen Fehler:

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
Positionsargumenten aus.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Wartet auf mehrere Events eines Emitters gleichzeitig, löst mit deren
Payloads in der angeforderten Reihenfolge auf (und bereinigt alle Timer sowie
verbleibende Listener über `EventListenerTracker` im `finally`-Block bei
Timeout oder Registrierungsfehler):

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` und `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` zeichnet jede Payload für ein Event auf und liefert
`{ events, clear }` zurück. `EventCollector` macht dasselbe für mehrere
Events und fügt Assertions hinzu:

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
abgemeldet hat:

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
standardmäßig 3, sodass ein Aufruf mit einem nicht erkannten Schlüssel trotzdem
dreimal ausgeführt wird und scheinbar funktioniert — auf dieser Seite war zuvor
`{ attempts: 3 }` dokumentiert, was überhaupt nicht ausgelesen wird.

`onRetry(error, attempt)` wird zwischen den Versuchen ausgelöst und ist der
passende Hook, wenn ein instabiler Test protokollieren soll, WARUM er einen
erneuten Versuch gestartet hat, statt nur zu melden, dass er bestanden wurde.

### `createDeferred()` / `defer()` — ein von außen aufgelöstes Promise {#createdeferred--defer--a-promise-resolved-from-outside}

Zwei Varianten derselben Idee, und der Unterschied liegt in dem, was Sie zurückerhalten:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` gibt ein einfaches `Deferred<T>` zurück — `{ promise, resolve, reject }`,
ohne Klasse. `createDeferred()` gibt ein `DeferredPromise<T>` zurück, das eine
Sache ergänzt: den Getter `isSettled`.

Das ist der gesamte Unterschied, und es lohnt sich, ihn klar zu benennen, weil
die naheliegende Vermutung falsch ist. Ein zweites `resolve` wird von BEIDEN
ignoriert — das ist gewöhnliche Promise-Semantik und nichts, was die Klasse
hinzufügt. Was die Klasse hinzufügt, ist die Möglichkeit zu FRAGEN, ob das
Promise bereits abgeschlossen (settled) ist, ohne darauf zu warten — genau das
braucht ein Test, wenn er zusichern muss, dass etwas NOCH NICHT passiert ist.

Verwenden Sie `defer()`, sofern Sie diese Frage nicht beantwortet brauchen.

Beides ist die richtige Wahl, wenn ein Test auf etwas warten muss, das ein
Callback signalisiert, und die falsche Wahl, wenn eine Bedingung einfach
abgefragt (gepollt) werden kann — dafür gibt es `waitFor`, das kein offenes
Promise zurücklässt, falls das Event nie eintrifft.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Sammelt Auslösungen eines einzelnen Events, bis `condition(events)` wahr
zurückgibt, und löst dann mit ihnen auf. `waitForEvents` oben wartet auf
jeweils eines von JEDEM genannten Event; diese Funktion wartet auf so viele von
EINEM Event, wie die Bedingung verlangt.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Treibt die Zeit deterministisch voran, statt zu schlafen (`install()`,
`restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`,
`reset()`; beachten Sie, dass `setInterval` über rekursives `setTimeout` emuliert wird).

## Fehler — `errors.ts` {#errors--errorsts}

Das Paket exportiert seine eigenen Fehlerklassen:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` wird von den Wait-, Timeout- und Event-Helfern geworfen;
`NotFoundError` wird von `PerfTimer.measure` geworfen; und `RetryError` ist
eine exportierte Fehlerklasse für die Verwendung durch Konsumenten (`retry()`
wirft den unveränderten letzten Fehler von `fn` erneut, statt ihn in einen
`RetryError` einzuhüllen).

Um zuzusichern, dass ein Aufruf ablehnt (rejects), verwenden Sie `assertRejects`
aus `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Übergeben Sie als zweites Argument immer einen erwarteten String, ein RegExp
oder einen Error-Konstruktor (das Weglassen von `expectedError` hat in `v0.4.46`
einen Bug, bei dem der Assertion-Fehler eines aufgelösten Promises abgefangen
und verschluckt wird).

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

Für erschöpfende Zustandsautomatentests untersucht
`verifyFiniteTraces(model, subject, bounds)` begrenzte Aktionsspuren gegen ein
`FiniteTraceModel` (`readTraceBounds()` liest Umgebungsgrenzen) und
`recordTraceReceipt(report)` schreibt einen überprüfbaren Trace-Beleg.

## Titan-spezifische Anbindung — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Erstellt einen Container mit Ihren Modulen, Providern und Mocks und kann
daraus eine `Application` erzeugen:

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

:::warning{title="`TestModule.createApplication()` in `v0.4.46`"}
`createApplication()` startet die Anwendung **nicht** und versucht in `v0.4.46`,
die Nur-Getter-Eigenschaft `container` von `Application` neu zuzuweisen (was im
ESM-Strict-Mode `TypeError: Cannot set property container of #<Application> which has only a getter`
wirft). Reservieren Sie `createTestModule` für Tests auf Container-Ebene über
`mod.getContainer()` und verwenden Sie `Application.create({ modules, providers, disableGracefulShutdown: true })`,
wenn ein Test den vollständigen `Application`-Lebenszyklus benötigt.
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

Ein schlankerer Wrapper, wenn Sie die `Application` selbst benötigen (stellt
außerdem `TestApplication.create(rootModule, options?)`, `has()`,
`getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()` und `mock()`
bereit):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

Beachten Sie zwei Einschränkungen von `TestApplication` in `v0.4.46`:
`bootstrap()` übergibt `gracefulShutdown: false` (was `Application` zugunsten von
`disableGracefulShutdown` / `processHandlers` ignoriert), und `override()` greift
auf eine nicht existierende Map `container.bindings` zu (`TypeError`); übergeben
Sie Überschreibungen stattdessen über `Application.create({ modules, providers })`.

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` und `TestTiming` sind vorgefertigte Fixtures für gängige
Strukturen — siehe `packages/testing/src/titan/test-fixtures.ts`.

### Datenbanktests, Mocks und Test-Harnesses {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` exportiert außerdem höherwertige Helfer für
Datenbanken, Mocks für Kerndienste, Prozessmanager-Suiten und die Inspektion
von DI-Containern:

| Bereich | Exporte |
| --- | --- |
| **Datenbanktests** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Service-Mocks** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis-Fixtures** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Prozessmanager** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-Harnesses & Assertions** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus-DI- & Container-Hilfsprogramme** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="Namenskollision mit `@omnitron-dev/testing/async`"}
`@omnitron-dev/testing/titan` re-exportiert Nexus' eigenes `waitFor(condition, timeout?, interval?)`
(Positionsargumente, wirft einfaches `Error`) und `createDeferred()` (einfaches
`{ promise, resolve, reject }` ohne `isSettled`), die sich von dem auf
`WaitOptions` basierenden `waitFor` und dem `DeferredPromise` zurückgebenden
`createDeferred` unterscheiden, die von `@omnitron-dev/testing` und
`@omnitron-dev/testing/async` exportiert werden.
:::

Siehe [Integrationsmuster](./integration.md#database-integration) für konkrete
Beispiele zu `DatabaseTestingModule.forTest` und `withTestDatabase`.

## Docker-Helfer — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Verwenden Sie die Datenbank- und Redis-Helfer, wenn ein Integrationstest einen echten Dienst benötigt. Jede Factory gibt einen `DockerContainer` mit den zugewiesenen Ports und einer Methode `cleanup()` zurück.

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

Wählen Sie eindeutige Namen für parallele Tests. Eine Namenskollision schlägt fehl, bevor der Helfer den vorhandenen Container berühren kann. Das Cleanup adressiert die Docker-ID, die der Manager erstellt hat. Sie können Tests über den Namen an ein bestehendes Netzwerk anbinden. Das Netzwerk verbleibt bei seinem Eigentümer.

Im Omnitron-Repository startet `pnpm test:ci` ein dediziertes Compose-Projekt, führt die Workspace-Suite aus und entfernt anschließend die Testressourcen dieses Projekts. Ein fehlgeschlagener Start, Testlauf oder Teardown liefert einen Exit-Status ungleich null. Wenn Sie zwei Suites auf demselben Host ausführen, weisen Sie wie in der Root-Compose-Datei beschrieben unterschiedliche Test-Ports zu.

`RedisTestManager` erstellt zudem Multi-Node-Topologien —
`createRedisCluster()`, `createRedisSentinel()` sowie die Helfer mit verwaltetem Lebenszyklus
`withRedis`, `withRedisCluster`, `withRedisSentinel` —, während
`DatabaseTestManager` zusätzlich `createMySQLContainer`,
`createMariaDBContainer`, `withPostgres` und `withMySQL` bereitstellt und
`DockerTestManager` (`withContainer` usw.) als gemeinsamer Low-Level-Treiber dient.

Übergeben Sie für Container-Befehle ein Array, um literale Argumente einschließlich
leerer Zeichenketten zu erhalten: `command: ['redis-server', '--save', '']`. Eine Zeichenkette
wird bewusst über `sh -c` ausgeführt; interpolieren Sie niemals nicht vertrauenswürdige Werte in diese Form. Docker-Starts
laufen asynchron, sodass ein Node die Bereitschaftsprüfungen eines anderen Nodes nicht blockieren kann.
Schlägt die Cluster-Erstellung fehl, wartet der Helfer auf jeden gestarteten Erstellungsversuch,
bereinigt alle zurückgegebenen Nodes und entfernt sein eigenes Netzwerk. Start- und Cleanup-Fehler
bleiben gemeinsam sichtbar.

## Performance-Helfer — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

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
Wall-Clock-Messung gegen eine pauschale Millisekunden-Grenze
misst die Hardware genauso sehr wie den Code. `MemoryLeakDetector` (`measure()`,
`hasLeak(threshold?)`, `getTrend()`, `reset()`) verfolgt das Heap-Wachstum über
Iterationen hinweg (führen Sie Node für präzise Messwerte mit `--expose-gc` aus).

## Umgebungs-Helfer — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Die gemeinsamen Endpunkte für den Test-Stack. Die Ports weichen bewusst von
den Standardwerten ab, sodass ein Testlauf nicht auf die lokale Redis- oder
Postgres-Instanz eines Entwicklers zugreifen kann:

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

Verwenden Sie in Datenbanktests die gemeinsame Konstante `TEST_POSTGRES_URL`, statt einen
festen Port zu wiederholen. Eine explizite `TEST_POSTGRES_URL` hat Vorrang; die bestehende
CI-Variable `TEST_DATABASE_URL` wird vom gemeinsamen Resolver weiterhin akzeptiert.
`testPostgresUrl(name)` ändert ausschließlich den Datenbanknamen und behält den gewählten
Server, die Zugangsdaten und die Query-Optionen bei. Omnitrons PostgreSQL-Integrationsprüfungen
lassen die CI fehlschlagen, wenn dieser Testdienst nicht verfügbar ist. Lokale Läufe melden die betroffenen
Suites als übersprungen und erläutern, wie die Testinfrastruktur gestartet wird.

Workspace-Tests nutzen den strikten Umgebungsmodus von Turbo. Die deklarierten Einstellungen `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` und `USE_MOCK_REDIS` erreichen Testprozesse
und beeinflussen deren Cache-Keys. Docker-Verbindungseinstellungen und temporäre
Verzeichnisse werden explizit durchgereicht. Ein benutzerdefinierter Test-Port wählt daher
denselben Endpunkt in einem direkten Pakettest und im vollständigen Workspace-Befehl aus.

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
> `globals: true` in ihrer Vitest-Konfiguration aktivieren (oder in
> reinen Node-Suites explizite Vitest-Imports verwenden).

Wenn Tests Globals aktivieren, deklarieren Sie `"types": ["node", "vitest/globals"]` in
Ihrer TypeScript-Konfiguration. Die Paketauflösung unterstützt sowohl gehoistete als auch
isolierte Abhängigkeits-Layouts; ein explizites Einbinden von `node_modules/vitest/globals.d.ts`
setzt eines dieser Layouts voraus. Omnitron teilt diese Optionen über
`tsconfig.vitest.json`. Halten Sie die `tsBuildInfoFile` der Tests getrennt vom Build-Cache,
damit inkrementelle Prüfungen keine Diagnosen aus einem anderen Dateisatz wiederverwenden können.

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
  mehrere Module berührt — es verdrahtet echtes DI und baut über `cleanup()` sauber ab.
- **Überschreiben Sie an Grenzen**, nicht in der Mitte. Überschreiben Sie den
  Mailer (externe Grenze), nicht einen internen
  Service.
- **Wählen Sie den passenden Datenbank-Helfer:** `createTestDatabase({ forceSqlite: true })`
  oder `withTestDatabase` für schnelle SQLite-Tests; `DatabaseTestingModule.forTest`
  gegen `TEST_POSTGRES_URL` oder `DatabaseTestManager.createPostgresContainer`,
  wenn das Verhalten von echter Postgres-Semantik (RLS, Advisory Locks, jsonb) abhängt.
- **`waitForEvents` / `createEventSpy`** für Event-Assertions verwenden; vermeiden Sie `setTimeout`.
- **Verwenden Sie `assertRejects` (`@omnitron-dev/testing/helpers`) oder `assertThrows`
  (`@omnitron-dev/testing/titan`)** statt `try/catch + expect.fail` —
  besser lesbar und erfasst mehr Informationen.

## Anti-Patterns {#anti-patterns}

- **Schlafenlegen, bis Promises aufgelöst sind.** Verwenden Sie `flushPromises`, `waitFor` oder
  `waitForCondition`.
- **Geteilte `Application` über Tests hinweg** ohne ordentlichen Reset.
  Mutierter DI-Zustand sickert durch.
- **Echtes Netzwerk in Unit-Tests.** Verwenden Sie Mocks; behalten Sie echte Verbindungen für
  Integrations- und E2E-Tests vor.
- **Tests, die von der Reihenfolge abhängen.** Vitest parallelisiert; ein
  reihenfolgeabhängiger Test ist ein künftiger Flake.

## Siehe auch {#see-also}

- [Testübersicht](./index.md) — die Testpyramide + wann was zu verwenden ist
- [Integrationsmuster](./integration.md) — `createTestModule` und Datenbank-Rezepte
- [Runtime-übergreifendes Testen](./cross-runtime.md) — Node + Bun + Deno
- [Testen von React-Komponenten](./react.md) — `TestNetronProvider`-Muster
- [common — Promise-Helfer](../utilities/common.md#promise-helpers) — Bausteine, auf denen `testing` aufbaut
