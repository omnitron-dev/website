---
sidebar_position: 2
id: "de/testing/testing-package"
slug: "/de/docs/testing/testing-package"
title: "Paket @omnitron-dev/testing"
description: "Runtime-übergreifende Test-Utilities – Async-Hilfsfunktionen, Runtime-Adapter und Mock-Typen."
locale: "de"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

Runtime-übergreifende Test-Hilfsfunktionen. Derselbe Test-Quellcode läuft unter
**Vitest** (Node + Bun) und **Deno test**. Das Paket bietet typisierte
Mock-Primitive, Async-Hilfsfunktionen, Runtime-Erkennung und Titan-spezifische
Test-Integration.

Geprüft gegen `packages/testing/src/`.

## Inhalt des Pakets {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — Promise-, Timer- und Event-Hilfsfunktionen für Tests
- `docker/` — Hilfsfunktionen zum Starten von Postgres / Redis in Tests
- `helpers/` — Allgemeine Test-Hilfsfunktionen
- `performance/` — Benchmarks und Latenz-Utilities
- `runtime/` — Runtime-Adapter (vitest / jest / bun / deno)
- `titan/` — Titan-spezifische Test-Utilities (Application, DI-Überschreibungen)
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

Derselbe Testcode-Pfad läuft unverändert auf Node + Bun (über Vitest) und
Deno (über Denos natives `Deno.test`) für `describe`, `it`, `test`,
`expect`, die vier Hooks und `fakeTimers` – ein Surface-Test im
Paket schlägt fehl, wenn die drei Adapter voneinander abweichen.

**Mocking bildet die Ausnahme**: Auf Node und Bun ist es `vi`, auf
Deno `mockFn`. Wenn Ihr Test Mocks verwendet, ist dieser Teil in dieser Form nicht portabel.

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

## Async-Hilfsfunktionen — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

Wird ebenfalls aus dem Paket-Root re-exportiert.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

Fragt wiederholt ab, bis ein Prädikat wahr ist, oder wirft bei Ablauf der Frist eine Exception:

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
`{ events, clear }` zurück. `EventCollector` erledigt dasselbe für mehrere Events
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

Registriert Listener und entfernt sie alle in einem einzigen Aufruf – die häufigste
Ursache für eine Test-Suite mit Speicherlecks ist ein Listener, den niemand wieder abgemeldet hat:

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

`RetryOptions` entspricht `{ retries?, delay?, backoff?, onRetry? }`. `retries`
hat den Standardwert 3; ein Aufruf mit einem unbekannten Schlüssel läuft daher trotzdem
dreimal und wirkt so, als hätte er funktioniert – auf dieser Seite war zuvor
`{ attempts: 3 }` dokumentiert, was überhaupt nicht ausgewertet wird.

`onRetry(error, attempt)` wird zwischen den Versuchen ausgelöst – das ist der richtige Hook, wenn
ein instabiler Test protokollieren soll, WARUM ein neuer Versuch stattfand, statt nur zu melden, dass er bestanden wurde.

### `createDeferred()` / `defer()` — ein von außen aufgelöstes Promise {#createdeferred--defer--a-promise-resolved-from-outside}

Zwei Varianten derselben Idee – der Unterschied liegt im Rückgabewert:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` gibt ein schlichtes `Deferred<T>` zurück – `{ promise, resolve, reject }`, ohne
Klasse. `createDeferred()` gibt ein `DeferredPromise<T>` zurück, das eine Sache ergänzt:
den Getter `isSettled`.

Das ist der gesamte Unterschied, und es lohnt sich, das klar auszusprechen, weil die
naheliegende Vermutung falsch ist. Ein zweites `resolve` wird von BEIDEN ignoriert – das ist
gewöhnliche Promise-Semantik und nichts, was die Klasse hinzufügt. Was die Klasse ergänzt,
ist die Möglichkeit abzufragen, ob das Promise bereits abgeschlossen („settled“) ist, ohne darauf zu warten (`await`) –
genau das braucht ein Test, wenn er prüfen muss, dass etwas noch NICHT passiert ist.

Verwenden Sie `defer()`, sofern Sie genau diese Abfrage nicht benötigen.

Beide sind die richtige Wahl, wenn ein Test auf ein Signal aus einem Callback
warten muss, und die falsche Wahl, wenn eine Bedingung einfach per Polling geprüft werden kann –
dafür gibt es `waitFor`, und es hinterlässt kein offenes Promise, falls das Event
nie eintrifft.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

Sammelt Auslösungen eines einzelnen Events, bis `condition(events)` `true` zurückgibt, und
löst dann mit ihnen auf. `waitForEvents` weiter oben wartet auf jeweils ein Exemplar JEDES benannten Events;
diese Funktion wartet auf so viele Exemplare EINES Events, wie die Bedingung verlangt.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

Treibt die Zeit deterministisch voran, anstatt zu warten.

## Fehler — `errors.ts` {#errors--errorsts}

Das Paket exportiert eigene Fehlertypen, die von den oben genannten Hilfsfunktionen geworfen werden:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

Um zu prüfen, dass ein Aufruf fehlschlägt (reject), verwenden Sie `assertRejects` aus
`@omnitron-dev/testing/helpers`:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

Die Funktion akzeptiert einen String, eine RegExp oder einen Error-Konstruktor.

## Allgemeine Hilfsfunktionen — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Titan-spezifische Integration — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

Erstellt einen Container mit Ihren Modulen, Providern und Mocks und kann
daraus eine `Application` erzeugen:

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

`resetMocks()`, `clearMocks()` und `restore()` verwalten den Mock-Zustand zwischen
Tests; `createApplication()` gibt eine gestartete `Application` zurück, wenn der
Test den vollständigen Lebenszyklus benötigt.

`testModule()` bietet dieselbe Funktionalität über einen Fluent-Builder:

```typescript
const mod = testModule()
  .withModule(AppModule)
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

### Fixtures {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`,
`TestData` und `TestTiming` sind vorgefertigte Fixtures für gängige
Strukturen – siehe `packages/testing/src/titan/test-fixtures.ts`.

## Docker-Hilfsfunktionen — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

Verwenden Sie die Datenbank- und Redis-Hilfsfunktionen, wenn ein Integrationstest einen echten Dienst benötigt. Jede Factory gibt ein `DockerContainer`-Objekt mit den zugewiesenen Ports und einer `cleanup()`-Methode zurück.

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

Bei `port: 'auto'` lesen Sie den zugewiesenen Loopback-Port über `container.ports.get(6379)` aus. Bereitschaftsprüfungen für PostgreSQL und MySQL nutzen TCP, damit ein temporärer Initialisierungs-Socket die Datenbank nicht fälschlich als bereit meldet. Ein benutzerdefiniertes `waitFor`, das sowohl `port` als auch `healthcheck` angibt, wartet auf beide Bedingungen.

Wählen Sie eindeutige Namen für parallele Tests. Eine Namenskollision schlägt fehl, bevor die Hilfsfunktion den bestehenden Container antasten kann. Die Bereinigung spricht gezielt die vom Manager erstellte Docker-ID an. Sie können Tests über den Namen an ein bestehendes Netzwerk anbinden; das Netzwerk verbleibt bei seinem Eigentümer.

Im Omnitron-Repository startet `pnpm test:ci` ein dediziertes Compose-Projekt, führt die Workspace-Suite aus und entfernt anschließend die Testressourcen dieses Projekts. Ein fehlgeschlagener Start, eine fehlgeschlagene Suite oder ein fehlgeschlagener Teardown liefert einen Exit-Code ungleich null. Wenn Sie zwei Suites auf demselben Host ausführen, weisen Sie unterschiedliche Test-Ports zu, wie in der Root-Compose-Datei beschrieben.

`RedisTestManager` erstellt außerdem Multi-Node-Topologien –
`createRedisCluster()` und `createRedisSentinel()` – und
`DockerTestManager` ist der zugrunde liegende Treiber, den die beiden anderen verwenden.

Übergeben Sie für Container-Befehle ein Array, um wörtliche Argumente einschließlich
leerer Strings zu erhalten: `command: ['redis-server', '--save', '']`. Ein String wird bewusst
über `sh -c` ausgeführt; interpolieren Sie niemals nicht vertrauenswürdige Werte in diese Form. Docker-Starts
laufen asynchron, sodass ein Node die Bereitschaftsprüfungen eines anderen Nodes nicht blockieren kann.
Schlägt die Cluster-Erstellung fehl, wartet die Hilfsfunktion auf jede angestoßene Erstellung,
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

Ein Perzentil über wiederholte Durchläufe ist hier die sinnvolle Metrik: Eine einzelne
Wall-Clock-Messung gegen eine pauschale Millisekunden-Grenze
misst die Maschine ebenso sehr wie den Code.

## Env-Hilfsfunktionen — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

Die gemeinsamen Endpunkte für den Test-Stack. Die Ports weichen bewusst von
den Standardwerten ab, damit ein Testlauf nicht auf die lokale Redis- oder
Postgres-Instanz der Entwickler zugreift:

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

Jeder Wert lässt sich über die passende Umgebungsvariable
(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`) überschreiben.

Verwenden Sie in Datenbanktests die gemeinsame Variable `TEST_POSTGRES_URL`, statt einen
festen Port zu wiederholen. Eine explizit gesetzte `TEST_POSTGRES_URL` hat Vorrang; die bestehende
CI-Variable `TEST_DATABASE_URL` wird vom gemeinsamen Resolver weiterhin akzeptiert.
`testPostgresUrl(name)` ändert nur den Datenbanknamen und behält den gewählten
Server, die Zugangsdaten und die Query-Optionen bei. Die PostgreSQL-Integrationsprüfungen von Omnitron
lassen die CI fehlschlagen, wenn dieser Testdienst nicht erreichbar ist. Lokale Läufe melden die betroffenen
Suites als übersprungen und erklären, wie die Testinfrastruktur gestartet wird.

Workspace-Tests verwenden den Strict-Environment-Modus von Turbo. Die deklarierten Einstellungen `TEST_*`,
`OMNITRON_TEST_*`, `OMNITRON_HOME` und `USE_MOCK_REDIS` erreichen die Testprozesse
und beeinflussen deren Cache-Keys. Docker-Verbindungseinstellungen und temporäre
Verzeichnisse werden explizit durchgereicht. Ein benutzerdefinierter Test-Port wählt daher sowohl
bei einem direkten Pakettest als auch beim vollständigen Workspace-Befehl denselben Endpunkt.

## Basis-Konfiguration für Vitest {#vitest-configuration-baseline}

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

Wenn Tests Globals aktivieren, deklarieren Sie `"types": ["node", "vitest/globals"]` in
ihrer TypeScript-Konfiguration. Die Paketauflösung unterstützt sowohl gehoistete als auch
isolierte Dependency-Layouts; ein explizites Include auf `node_modules/vitest/globals.d.ts`
setzt ein bestimmtes Layout voraus. Omnitron teilt diese Optionen über
`tsconfig.vitest.json`. Halten Sie die `tsBuildInfoFile` der Tests vom Build-Cache
getrennt, damit inkrementelle Prüfungen keine Diagnosen einer anderen Dateimenge wiederverwenden.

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

- **Verwenden Sie `createTestApp`** für jeden Test, der mehrere
  Module berührt – die Funktion bildet den Lebenszyklus korrekt ab.
- **Überschreiben Sie an den Systemgrenzen**, nicht mittendrin. Überschreiben Sie den
  Mailer (externe Grenze), nicht einen internen
  Service.
- **`database: 'memory'`** für Unit-nahe Modultests;
  `'rollback'`, wenn das Verhalten von echter Postgres-Semantik
  abhängt (RLS, Advisory Locks, jsonb-Abfragen).
- **`waitForEvent`** für asynchrone Assertions; vermeiden Sie `setTimeout`.
- **Verwenden Sie `expectThrowsAsync`** anstelle von `try/catch + expect.fail` –
  besser lesbar und erfasst mehr Informationen.

## Anti-Patterns {#anti-patterns}

- **Warten per Sleep, bis Promises aufgelöst sind.** Verwenden Sie `flushPromises` oder
  `eventually`.
- **Gemeinsame `Application` über Tests hinweg** ohne sauberen Reset.
  Veränderter DI-Zustand führt zu Leaks zwischen Tests.
- **Echte Netzwerkaufrufe in Unit-Tests.** Verwenden Sie Mocks und reservieren Sie echte Netzwerke für
  Integrations- und E2E-Tests.
- **Tests, die von einer bestimmten Reihenfolge abhängen.** Vitest parallelisiert; ein
  reihenfolgeabhängiger Test wird künftig instabil.

## Siehe auch {#see-also}

- [Testübersicht](./index.md) — die Testpyramide und wann welche Testart sinnvoll ist
- [Integrationsmuster](./integration.md) — Rezepte für `Application.create`
- [Runtime-übergreifendes Testen](./cross-runtime.md) — Node + Bun + Deno
- [React-Komponententests](./react.md) — Muster für `TestNetronProvider`
- [common — Promise-Hilfsfunktionen](../utilities/common.md#promise-helpers) — Bausteine, auf denen `testing` aufbaut
