---
sidebar_position: 2
id: "de/testing/testing-package"
slug: "/de/docs/testing/testing-package"
title: "Paket @omnitron-dev/testing"
description: "Runtime-übergreifende Test-Hilfsfunktionen – Async-Helper, Runtime-Adapter und Mock-Typen."
locale: "de"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# Paket @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Runtime-übergreifende Test-Hilfsfunktionen. Derselbe Test-Quellcode läuft sowohl unter **Vitest** (Node + Bun) als auch unter **Deno test**. Bietet typisierte Mock-Primitive, Async-Helper, Runtime-Erkennung und Titan-spezifische Test-Integration.

Verifiziert gegen `packages/testing/src/`.

## Inhalt {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` – Promise-, Timer- und Event-Hilfsfunktionen für Tests
- `docker/` – Hilfsfunktionen zum Starten von Postgres / Redis in Tests
- `helpers/` – Allgemeine Test-Hilfsfunktionen
- `performance/` – Benchmarks und Latenz-Hilfsfunktionen
- `runtime/` – Runtime-Adapter (Node/Vitest, Bun, Deno)
- `titan/` – Titan-spezifische Test-Hilfsfunktionen (Application, DI-Überschreibungen)
- `env.ts` – Hilfsfunktionen für die Testumgebung
- `errors.ts` – Hilfsfunktionen für den Fehlerabgleich
- `globals.d.ts` – Vitest- / Jest-Globals (kein Import)
:::

## Runtime-Erkennung {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

Derselbe Test-Codepfad läuft unverändert unter Node + Bun (über Vitest) sowie unter Deno (über das native `Deno.test` von Deno) für `describe`, `it`, `test`, `expect`, die vier Hooks und `fakeTimers` – ein Surface-Test im Paket schlägt fehl, wenn die drei Adapter voneinander abweichen.

**Mocking bildet die Ausnahme**: Unter Node und Bun ist es `vi`, unter Deno `mockFn`. Wenn Ihr Test Mocks verwendet, ist dieser Teil in der geschriebenen Form nicht portabel.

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

`MockFunction<T>` behält den Typ von `T` bei, sodass `mock.calls[0]` das abgeleitete Parameter-Tupel ist und nicht `any[]`.

## Asynchrone Hilfsfunktionen – `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Wird ebenfalls über das Paket-Root re-exportiert.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Fragt wiederholt ab, bis ein Prädikat wahr ist, oder wirft bei Fristablauf einen Fehler:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

Standardwerte: 5 s Timeout, 50 ms Intervall, Meldung `'Condition not met'`. `waitForCondition(fn, timeout, interval)` führt dieselbe Prüfung mit positionalen Argumenten durch.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

Wartet gleichzeitig auf mehrere Events eines Emitters und löst mit deren Payloads in der angeforderten Reihenfolge auf:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` und `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` zeichnet jede Payload für ein Event auf und gibt `{ events, clear }` zurück. `EventCollector` macht dasselbe für mehrere Events und ergänzt Assertions:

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

Registriert Listener und entfernt alle in einem einzigen Aufruf – die häufigste Ursache für eine leckende Test-Suite ist ein Listener, den niemand abgemeldet hat:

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

`RetryOptions` ist `{ retries?, delay?, backoff?, onRetry? }`. `retries` ist standardmäßig 3, sodass ein Aufruf mit einem nicht erkannten Schlüssel trotzdem dreimal ausgeführt wird und scheinbar funktioniert – auf dieser Seite war zuvor `{ attempts: 3 }` dokumentiert, was überhaupt nicht ausgewertet wird.

`onRetry(error, attempt)` wird zwischen den Versuchen ausgelöst. Dies ist der richtige Hook, wenn ein instabiler Test angeben soll, WARUM er wiederholt wurde, statt nur zu melden, dass er bestanden hat.

### `createDeferred()` / `defer()` – ein von außen aufgelöstes Promise {#createdeferred--defer--a-promise-resolved-from-outside}

Zwei Ausprägungen derselben Idee – der Unterschied liegt darin, was Sie zurückerhalten:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` gibt ein schlichtes `Deferred<T>` zurück – `{ promise, resolve, reject }`, ohne Klasse. `createDeferred()` gibt ein `DeferredPromise<T>` zurück, das genau eine Sache ergänzt: den Getter `isSettled`.

Das ist der gesamte Unterschied, und es lohnt sich, das klar festzuhalten, da die naheliegende Vermutung falsch ist. Ein zweites `resolve` wird von BEIDEN ignoriert – das ist ganz normale Promise-Semantik und nichts, was die Klasse hinzufügt. Was die Klasse hinzufügt, ist die Möglichkeit ABZUFRAGEN, ob das Promise bereits abgeschlossen (settled) ist, ohne darauf warten zu müssen. Ein Test benötigt das, wenn er zusichern muss, dass etwas NOCH NICHT eingetreten ist.

Verwenden Sie `defer()`, sofern Sie diese Frage nicht beantworten müssen.

Beide sind die richtige Wahl, wenn ein Test auf etwas warten muss, das ein Callback signalisiert, und die falsche Wahl, wenn eine Bedingung einfach per Polling geprüft werden kann – dafür existiert `waitFor`, und es lässt kein Promise offen zurück, falls das Event niemals eintritt.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Sammelt Auslösungen eines einzelnen Events, bis `condition(events)` true zurückgibt, und löst dann mit ihnen auf. `waitForEvents` oben wartet auf je eines JEDES benannten Events; diese Funktion wartet auf so viele EINES Events, wie die Bedingung verlangt.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Treibt die Zeit deterministisch voran, anstatt zu schlafen.

## Fehler – `errors.ts` {#errors--errorsts}

Das Paket exportiert eigene Fehlertypen, die von den oben genannten Hilfsfunktionen geworfen werden:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Um zuzusichern, dass ein Aufruf fehlschlägt (rejectet), verwenden Sie `assertRejects` aus `@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Es akzeptiert einen String, eine RegExp oder einen Error-Konstruktor.

## Allgemeine Hilfsfunktionen – `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

Für erschöpfende Zustandsautomaten-Tests untersucht `verifyFiniteTraces(model, subject, bounds)` begrenzte Aktionsspuren anhand eines `FiniteTraceModel` (`readTraceBounds()` liest Umgebungsgrenzen aus), und `recordTraceReceipt(report)` schreibt eine verifizierbare Trace-Quittung.

## Titan-spezifische Integration – `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Erstellt einen Container mit Ihren Modulen, Providern und Mocks und kann daraus eine `Application` erzeugen:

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

`resetMocks()`, `clearMocks()` und `restore()` verwalten den Mock-Zustand zwischen Tests; `createApplication()` gibt eine gestartete `Application` zurück, wenn der Test den vollständigen Lebenszyklus benötigt.

`testModule()` bietet dasselbe mit einem Fluent-Builder:

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Ein schlankerer Wrapper, wenn Sie direkt die Application selbst benötigen:

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### Test-Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData` und `TestTiming` sind vorgefertigte Fixtures für gängige Strukturen – siehe `packages/testing/src/titan/test-fixtures.ts`.

### Datenbank-Tests, Mocks und Test-Harnesses {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` exportiert außerdem höherwertige Hilfsfunktionen für Datenbanken, Core-Service-Mocks, Process-Manager-Suites und die Inspektion von DI-Containern:

| Bereich | Exporte |
| --- | --- |
| **Datenbank-Tests** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **Service-Mocks** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis-Fixtures** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **Process-Manager** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI-Harnesses & Assertions** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

Konkrete Beispiele für `DatabaseTestingModule.forTest` und `withTestDatabase` finden Sie unter [Integrationsmuster](./integration.md#database-integration).

## Docker-Hilfsfunktionen – `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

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

Bei `port: 'auto'` lesen Sie den zugewiesenen Loopback-Port über `container.ports.get(6379)` aus. Readiness-Probes für PostgreSQL und MySQL verwenden TCP, sodass ein temporärer Initialisierungs-Socket die Datenbank nicht fälschlicherweise als bereit markieren kann. Ein benutzerdefiniertes `waitFor`, das sowohl `port` als auch `healthcheck` angibt, wartet auf beide Bedingungen.

Wählen Sie eindeutige Namen für parallele Tests. Eine Namenskollision schlägt fehl, bevor die Hilfsfunktion den vorhandenen Container berühren kann. Das Cleanup adressiert gezielt die vom Manager erstellte Docker-ID. Sie können Tests anhand des Namens an ein bestehendes Netzwerk anhängen; das Netzwerk verbleibt bei seinem Eigentümer.

Im Omnitron-Repository startet `pnpm test:ci` ein dediziertes Compose-Projekt, führt die Workspace-Suite aus und entfernt anschließend die Testressourcen dieses Projekts. Ein fehlgeschlagener Start, eine fehlgeschlagene Suite oder ein fehlgeschlagener Teardown liefert einen Exit-Status ungleich null zurück. Wenn Sie zwei Suites auf demselben Host ausführen, weisen Sie unterschiedliche Test-Ports zu, wie in der Root-Compose-Datei beschrieben.

`RedisTestManager` erstellt zudem Multi-Node-Topologien – `createRedisCluster()` und `createRedisSentinel()` –, und `DockerTestManager` ist der zugrunde liegende Low-Level-Treiber, den die beiden anderen verwenden.

Übergeben Sie für Container-Befehle ein Array, um literale Argumente einschließlich leerer Strings zu erhalten: `command: ['redis-server', '--save', '']`. Ein String wird bewusst über `sh -c` ausgeführt; interpolieren Sie niemals nicht vertrauenswürdige Werte in diese Form. Docker-Starts laufen asynchron ab, damit ein Node nicht die Readiness-Prüfungen eines anderen Nodes blockieren kann. Schlägt die Cluster-Erstellung fehl, wartet die Hilfsfunktion auf jeden gestarteten Erstellungsversuch, bereinigt alle zurückgegebenen Nodes und entfernt ihr eigenes Netzwerk. Start- und Cleanup-Fehler bleiben gemeinsam sichtbar.

## Performance-Hilfsfunktionen – `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

Ein Perzentil über wiederholte Durchläufe ist hier die sinnvolle Kennzahl: Eine einzelne Wall-Clock-Messung im Vergleich zu einer pauschalen Millisekunden-Grenze misst genauso sehr die Maschine wie den Code.

## Umgebungs-Hilfsfunktionen – `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Die gemeinsamen Endpunkte für den Test-Stack. Die Ports weichen bewusst von den Standardwerten ab, damit ein Testlauf nicht auf die eigene Redis- oder Postgres-Instanz eines Entwicklers zugreift:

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

Jeder Wert lässt sich über die entsprechende Umgebungsvariable (`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`) überschreiben.

Verwenden Sie in Datenbank-Tests die gemeinsame `TEST_POSTGRES_URL`, anstatt einen festen Port zu wiederholen. Eine explizite `TEST_POSTGRES_URL` hat Vorrang; die bestehende CI-Variable `TEST_DATABASE_URL` wird vom gemeinsamen Resolver weiterhin akzeptiert. `testPostgresUrl(name)` ändert ausschließlich den Datenbanknamen und behält den ausgewählten Server, die Zugangsdaten sowie die Query-Optionen bei. Die PostgreSQL-Integrations-Probes von Omnitron lassen die CI fehlschlagen, wenn dieser Testdienst nicht verfügbar ist. Lokale Läufe melden die betroffenen Suites als übersprungen und erklären, wie die Test-Infrastruktur gestartet wird.

Workspace-Tests verwenden den strikten Umgebungsmodus von Turbo. Die deklarierten Einstellungen `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` und `USE_MOCK_REDIS` erreichen die Testprozesse und beeinflussen deren Cache-Schlüssel. Docker-Verbindungseinstellungen und temporäre Verzeichnisse werden explizit durchgereicht. Ein benutzerdefinierter Test-Port wählt daher sowohl in einem direkten Paket-Test als auch im vollständigen Workspace-Befehl denselben Endpunkt aus.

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

> **Hinweis zu `loadRuntimeAdapter()`:** Der Node-Runtime-Adapter liest `global.describe`, `global.test`, `global.it`, `global.expect` und `global.vi`. Suites, die `loadRuntimeAdapter()` aufrufen, müssen `globals: true` in ihrer Vitest-Konfiguration aktivieren (oder in reinen Node-Suites explizite Vitest-Imports verwenden).

Wenn Tests Globals aktivieren, deklarieren Sie `"types": ["node", "vitest/globals"]` in deren TypeScript-Konfiguration. Die Paketauflösung unterstützt sowohl gehoistete als auch isolierte Abhängigkeits-Layouts; ein explizites Einbinden von `node_modules/vitest/globals.d.ts` setzt ein bestimmtes Layout voraus. Omnitron teilt diese Optionen über `tsconfig.vitest.json`. Halten Sie die `tsBuildInfoFile` der Tests getrennt vom Build-Cache, damit inkrementelle Prüfungen keine Diagnosen aus einem anderen Dateisatz wiederverwenden können.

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
  mehrere Module berührt — dies verdrahtet echtes DI und baut über `cleanup()` sauber ab.
- **Überschreiben Sie an den Grenzen**, nicht in der Mitte. Überschreiben Sie den
  Mailer (externe Grenze), nicht einen internen Service.
- **Wählen Sie den richtigen Datenbank-Helper:** `createTestDatabase({ forceSqlite: true })`
  oder `withTestDatabase` für schnelle SQLite-Tests; `DatabaseTestingModule.forTest`
  gegen `TEST_POSTGRES_URL` oder `DatabaseTestManager.createPostgresContainer`,
  wenn das Verhalten von echter Postgres-Semantik (RLS, Advisory Locks, jsonb) abhängt.
- **`waitForEvents` / `createEventSpy`** für Event-Assertions; vermeiden Sie `setTimeout`.
- **Verwenden Sie `assertRejects` (`@omnitron-dev/testing/helpers`) oder `assertThrows`
  (`@omnitron-dev/testing/titan`)** anstelle von `try/catch + expect.fail` —
  besser lesbar und erfasst mehr Informationen.

## Anti-Patterns {#anti-patterns}

- **Warten per Sleep auf das Auflösen von Promises.** Verwenden Sie `flushPromises`,
  `waitFor` oder `waitForCondition`.
- **Geteilte `Application` über Tests hinweg** ohne ordnungsgemäßes Zurücksetzen.
  Veränderter DI-Zustand sickert in andere Tests durch.
- **Echtes Netzwerk in Unit-Tests.** Verwenden Sie Mocks; behalten Sie echte
  Netzwerkanfragen Integrations- und E2E-Tests vor.
- **Tests, die von der Reihenfolge abhängen.** Vitest parallelisiert; ein
  reihenfolgeabhängiger Test wird künftig flaky.

## Siehe auch {#see-also}

- [Testing-Übersicht](./index.md) — die Testpyramide + wann was eingesetzt wird
- [Integrationsmuster](./integration.md) — `createTestModule` und Datenbank-Rezepte
- [Cross-Runtime-Tests](./cross-runtime.md) — Node + Bun + Deno
- [React-Komponententests](./react.md) — `TestNetronProvider`-Muster
- [common — Promise-Helper](../utilities/common.md#promise-helpers) — Bausteine, auf denen `testing` aufbaut
