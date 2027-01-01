---
sidebar_position: 3
id: "pl/titan/application/shutdown"
slug: "/pl/docs/titan/application/shutdown"
title: "Kontrolowane zamykanie"
description: "Wielofazowe zamykanie aplikacji z gwarancją twardego zakończenia procesu."
locale: "pl"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Kontrolowane zamykanie {#graceful-shutdown}

Systemy produkcyjne muszą zamykać się w kontrolowany sposób w trzech sytuacjach:

1. Orkiestrator wysyła sygnał `SIGTERM` (wdrożenie, skalowanie w dół, restart).
2. Operator nacisnął Ctrl-C (`SIGINT`).
3. Nadzorca procesów sygnalizuje przeładowanie (`SIGHUP`).

Titan obsługuje wszystkie trzy przypadki za pomocą wielofazowego koordynatora zamykania, który gwarantuje twarde zakończenie procesu w ramach `gracefulShutdownTimeout`, niezależnie od zadań będących w toku.

## Zamykanie sterowane hookami {#hook-driven-shutdown}

W przypadku większości providerów nie rejestrujesz zadań zamykania bezpośrednio — zaimplementuj `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) w providerach oraz `onStop(app)` w klasach `@Module` (lub `app.onStop(...)`) dla operacji zatrzymywania na poziomie modułu. (Kontener DI Nexus wywołuje `onDestroy()` / `dispose()` na providerach `@Injectable()` / `@Service()`, a nie `onStop()`, a jeśli provider definiuje zarówno `dispose()`, jak i `onDestroy()`, uruchamiana jest wyłącznie metoda `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Koordynator zamykania opróżnia przychodzące zadania Netron, uruchamia hooki `app.onStop()` oraz niestandardowe zadania zamykania, zwalnia instancje providerów DI (`onDestroy` / `dispose`) i wykonuje hooki modułów `onStop` / `onDestroy` w odwrotnej kolejności zależności, a następnie egzekwuje końcową gwarancję twardego zakończenia procesu.

## Wyzwalanie zamykania {#triggering-shutdown}

| Źródło                     | Efekt                                                       |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programowe; powód = `ShutdownReason.Manual`                 |
| `SIGTERM`                  | Standardowe zatrzymanie przez orkiestrator; powód = `SIGTERM` |
| `SIGINT`                   | Ctrl-C; powód = `SIGINT`                                    |
| `SIGHUP`                   | Przeładowanie; powód = `ShutdownReason.Reload` w `Application` (samodzielny `LifecycleController` używa `'SIGHUP'`) |
| Nieobsłużony wyjątek       | powód = `UncaughtException`                                 |
| Nieobsłużone odrzucenie obietnicy | powód = `UnhandledRejection`                         |

Powody (z wyliczenia `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opcje `app.stop()` {#appstop-options}

`IShutdownOptions` ma postać `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` przyjmuje domyślnie wartość `TITAN_DRAIN_TIMEOUT_MS`, jeśli jest ustawiona):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Bezpośrednie wywołanie `app.stop()` zawsze zgłasza `ShutdownReason.Manual` do
procedur obsługi zadań zamykania oraz zdarzenia `ShutdownComplete`. Warianty powodów
(`SIGTERM`, `Maintenance`, …) pochodzą ze ścieżki sygnałowej/programowej,
która wywołuje wewnętrzny punkt wejścia `shutdown(reason)`, a nie z pola
`reason` w `stop()`.

Podczas bezpośredniego wywołania `app.stop({ timeout })` ze skończonym, dodatnim `timeout`
oraz nieustawionym lub ustawionym na `false` parametrem `force`, Titan oblicza pojedynczy monotoniczny termin graniczny
(`performance.now() + timeout`) i współdzieli ten pozostały budżet czasu pomiędzy wszystkie
fazy kontrolowanego zatrzymywania: opróżnianie ruchu przychodzącego Netron, hooki zatrzymywania w odwrotnej kolejności (ograniczone do
`Math.min(remaining, hook.timeout)`), zadania zamykania użytkownika, zwalnianie instancji DI,
`onStop` i `onDestroy` modułów, zatrzymanie transportu Netron, procedury czyszczące oraz
końcową turę opróżniania bufora loggera. Synchroniczne blokowanie pętli zdarzeń wyczerpujące
budżet czasu jest wykrywane natychmiast po powrocie sterowania; błędy przekroczenia limitu czasu podczas
zwalniania kontenera, zamykania modułów, zatrzymywania Netron lub czyszczenia wydostają się na zewnątrz zamiast
zostać wyciszone, a kolejne procedury czyszczące nie są uruchamiane. Przekazanie `force: true`
zachowuje limity czasu typu best-effort dla poszczególnych kroków. Zamykanie wywołane sygnałem nadal korzysta z
`gracefulShutdownTimeout` (domyślnie `30_000` ms).

## Opróżnianie pracy Netron {#draining-netron-work}

Przed zwolnieniem providerów bramka przychodząca odrzuca nowe wywołania, odczyty/zapisy właściwości oraz zadania Netron błędem `SHUTTING_DOWN`. Praca już przyjęta do realizacji pozostaje zliczana do momentu zapisania jej wyniku lub błędu w transporcie. Faza opróżniania ma własny limit czasu; nie może zagwarantować ukończenia operacji, która trwa dłużej niż sam proces zamykania.

Jeśli połączenie zostanie zerwane wcześniej, oczekujący wywołujący otrzymają `TransportLostError` z identyfikatorem pakietu zamiast czekać na limit czasu żądania. Utracona odpowiedź nie ujawnia, czy mutacja została zatwierdzona. Netron nie ponawia jej automatycznie. Uzgadniaj stan na podstawie identyfikatora operacji lub stanu systemu i ponawiaj wyłącznie zgodnie z kontraktem idempotentności zdefiniowanym przez aplikację.

Zatrzymanie Netron anuluje również niedokończone uzgadniania i timery ponownego łączenia. Długotrwałe strumienie i subskrypcje zdarzeń należą do swojego pierwotnego połączenia i muszą zostać jawnie otwarte ponownie; użyj trwałego dziennika lub wzorca outbox, gdy wiadomości muszą przetrwać utratę tego połączenia.

## Niestandardowe zadania zamykania {#custom-shutdown-tasks}

W przypadku zadań, które nie należą do żadnego pojedynczego providera, zarejestruj je
bezpośrednio w aplikacji:

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` to wyliczenie numeryczne (niższa wartość = uruchamiane wcześniej):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Ukończenie i terminy graniczne {#completion-and-deadlines}

Procedura zamykania, która odrzuci obietnicę, zakończyła działanie. Jeśli nie jest krytyczna, Titan rejestruje
jej niepowodzenie i kontynuuje czyszczenie. Procedura, której termin graniczny upłynął, może nadal
zapisywać dane lub korzystać z zależności. Taki wynik oznacza niepełne zamknięcie, nawet gdy
`critical` ma wartość `false`: kolejne zadania i fazy zwalniania zasobów nie są uruchamiane, a
proces zamykania kończy się odrzuceniem z błędem `LifecycleTimeoutError`. Samodzielny kontroler kończy proces
z niezerowym kodem wyjścia. Fazy zakończone niepowodzeniem nie emitują zdarzenia `phase-finish`.

Już przyjęte zadania równoległe są łączone w ramach budżetu fazy. Zadania sekwencyjne
otrzymują bezpośrednio pozostały budżet fazy (ograniczony ewentualnym krótszym limitem czasu zadania)
z wykorzystaniem monotonicznego pomiaru czasu `performance.now()`; jeśli budżet fazy wygaśnie
przed rozpoczęciem zadania sekwencyjnego, `LifecycleController` emituje `phase-timeout`
bez `taskName` i rzuca `LifecycleTimeoutError`, a synchroniczne blokowanie przekraczające limit zadania
jest podobnie raportowane przy rozliczeniu zadania. Błędy krytyczne
zachowują swoje przyczyny; wielokrotne błędy są agregowane. `Application`
korzysta z tego samego wyniku kontrolera, bez drugiego timera ani wnioskowania ze zdarzeń
telemetrycznych. Wywołujący otrzymują ten sam kontrakt ukończenia niezależnie od tego, czy używają
samodzielnego kontrolera, czy zadań zamykania `Application`.

Limit czasu nie może przerwać wykonania dowolnego kodu JavaScript ani wycofać zdalnego zapisu.
Hosty wbudowane muszą traktować niepełne zamknięcie jako awarię i unikać ponownego używania lub
zwalniania zasobów, do których niedokończona praca może nadal sięgać. Jawna polityka wymuszonego zatrzymania
jest niezależna od kontrolowanego ukończenia. Nie ponawiaj efektu biznesowego, który przekroczył czas oczekiwania,
bez dowodu po stronie odbiorcy lub kontraktu idempotentności.

## Samodzielny `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skrypty i procesy robocze, które nie uruchamiają pełnej instancji `Application` w Titan, mogą używać
tego samego wielofazowego koordynatora zamykania bezpośrednio z `@omnitron-dev/titan/lifecycle`
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Przekaż `exitOverride: (code) => false` do `new LifecycleController({ exitOverride: (code) => false })`
w testach, aby `LifecycleController` raportował swój kod wyjścia zamiast kończyć
proces uruchamiający testy.

### Bramkowanie przygotowanej pracy (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` eksportuje również `PreparedWork` oraz
`PreparedOperation` do bramkowania pracy w tle wywołującej efekty uboczne za pomocą zweryfikowanej
gotowości generacji obsługującej ruch (wykorzystywane przez hook procesu Omnitron `activation: 'after-ready'`
`hooks.prepare(app, signal)`):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` przekazuje `AbortSignal` do `fn`, waliduje
zwrócony obiekt `PreparedOperation` (`operationId`, `claim`, `activate`, `drain`) oraz
automatycznie wykonuje `drain` w razie niepowodzenia. Wywołaj `await work.claim()` przed
`await work.activate()`, aby wyłącznie potwierdzona generacja obsługująca ruch aktywowała
operację (powtarzane wywołania RPC dołączają do tego samego wyniku), oraz wywołaj
`await work.drain()` przed zwolnieniem providerów, aby przygotowana lub aktywna praca
rozliczyła się czysto podczas zamykania.

## Gwarancja twardego zakończenia procesu {#the-hard-exit-guarantee}

Koordynator uruchamia timer nadzorujący dla całego procesu zamykania:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jeśli timer zadziała przed zakończeniem zamykania, proces kończy działanie
z niezerowym kodem wyjścia. Wadliwie działająca procedura obsługi nie może utrzymywać procesu
przy życiu w nieskończoność.

> **Dlaczego to ma znaczenie.** Pojedyncze `await db.disconnect()`, które zawiesza się,
> ponieważ połączenie jest w stanie half-closed, może zakleszczyć cały
> proces. Na produkcji oznacza to, że pętla restartów orkiestratora
> staje w miejscu; wdrożenie wisi; dyżurny inżynier otrzymuje alarm. Twarde zakończenie procesu jest
> zdecydowanie lepsze: wymuszone wyjście jest odzyskiwalne, a bezterminowe zawieszenie
> nie jest.

## Wyłączanie automatycznego podpinania sygnałów {#disabling-auto-binding}

Jeśli osadzasz Titan wewnątrz większego procesu Node.js (środowisko testowe,
inny framework, proces renderujący Electron), ustaw `processHandlers: false`, aby Titan
nie podpinał handlerów `SIGTERM` / `SIGINT` / `SIGHUP` ani handlerów błędów krytycznych (wtedy sam wywołujesz
`app.stop()`). Opcja `disableGracefulShutdown: true` jest niezależna: pomija jedynie wstępne dodawanie trzech
domyślnych zadań zamykania Titan (`flush-logs` z priorytetem `ShutdownPriority.Last`,
`close-connections` z `ShutdownPriority.High` oraz `save-state` z
`ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Obserwowalność {#observability}

Koordynator zamykania emituje następujące zdarzenia poprzez magistralę zdarzeń `Application`:

| Zdarzenie                            | Ładunek                                       |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

Czasy trwania poszczególnych faz przepływają przez `ApplicationEvent.LifecyclePhaseEvent`
(obiekt `LifecyclePhaseEvent` z polami `phase`, `kind` oraz polami pomiaru czasu), co stanowi
właściwe miejsce dla histogramów czasu trwania. Zasubskrybuj je na produkcji, aby rejestrować
wyniki zamykania:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Antywzorce {#anti-patterns}

- **Długotrwała praca poza `onStop`/`onDestroy`.** Wszystko, co
  wymaga posprzątania przy zamykaniu, powinno zostać podpięte przez interfejsy
  cyklu życia, a nie uruchamiane przez `setTimeout`.
- **Przechwytywanie błędów w zadaniach zamykania i kontynuowanie.** Zadanie, które
  zakończyło się błędem, powinno rzucić błąd (i pozwolić koordynatorowi przejść dalej lub eskalować),
  a nie po cichu go połykać. Koordynator sam izoluje awarie.
- **Uruchamianie nowej pracy asynchronicznej podczas zamykania.** Framework nie może czekać
  na obietnice, których nie zwracasz. Jeśli wywołasz `setTimeout` dla czegoś
  podczas zamykania, zostanie to zabite przy twardym zakończeniu procesu.
- **Długi blokujący kod synchroniczny.** Koordynator może narzucić limit czasu wyłącznie
  pracy asynchronicznej. 30-sekundowa synchroniczna pętla CPU nie zostanie przerwana.
