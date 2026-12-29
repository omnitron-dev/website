---
sidebar_position: 3
id: "pl/titan/application/shutdown"
slug: "/pl/docs/titan/application/shutdown"
title: "Kontrolowane zamykanie"
description: "Wieloetapowe zamykanie aplikacji z gwarancją twardego zakończenia procesu."
locale: "pl"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Kontrolowane zamykanie {#graceful-shutdown}

Systemy produkcyjne muszą zamykać się w uporządkowany sposób w trzech sytuacjach:

1. Orkiestrator wysyła sygnał `SIGTERM` (wdrożenie, skalowanie w dół, restart).
2. Operator naciska Ctrl-C (`SIGINT`).
3. Nadzorca procesów sygnalizuje przeładowanie (`SIGHUP`).

Titan obsługuje wszystkie trzy przypadki za pomocą wieloetapowego koordynatora zamykania, który gwarantuje twarde zakończenie procesu w czasie `gracefulShutdownTimeout`, niezależnie od trwających zadań.

## Zamykanie oparte na hookach {#hook-driven-shutdown}

W przypadku większości providerów nie rejestruje się zadań zamykania bezpośrednio — zaimplementuj `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) na providerach oraz `onStop(app)` na klasach `@Module` (lub `app.onStop(...)`) dla logiki zatrzymania na poziomie modułu. (Nexus DI wywołuje `onDestroy()` / `dispose()` na providerach `@Injectable()` / `@Service()`, a nie `onStop()`, a jeśli provider definiuje zarówno `dispose()`, jak i `onDestroy()`, uruchomiona zostanie wyłącznie metoda `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Koordynator zamykania opróżnia (drains) przychodzące zadania Netron, uruchamia hooki `app.onStop()` oraz niestandardowe zadania zamykania, zwalnia instancje providerów DI (`onDestroy` / `dispose`) i wykonuje hooki modułów `onStop` / `onDestroy` w odwrotnej kolejności zależności, a następnie egzekwuje końcową gwarancję twardego wyjścia.

## Wyzwalanie zamykania {#triggering-shutdown}

| Źródło                             | Efekt                                                                 |
| ---------------------------------- | --------------------------------------------------------------------- |
| `await app.stop()`                 | Programowe; powód = `ShutdownReason.Manual`                           |
| `SIGTERM`                          | Standardowe zatrzymanie przez orkiestratora; powód = `SIGTERM`        |
| `SIGINT`                           | Ctrl-C; powód = `SIGINT`                                              |
| `SIGHUP`                           | Przeładowanie; powód = `SIGHUP`                                       |
| Nieobsłużony wyjątek               | powód = `UncaughtException`                                           |
| Nieobsłużone odrzucenie obietnicy  | powód = `UnhandledRejection`                                          |

Powody (z typu wyliczeniowego `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opcje metody `app.stop()` {#appstop-options}

`IShutdownOptions` ma postać `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` przyjmuje domyślnie wartość `TITAN_DRAIN_TIMEOUT_MS`, jeśli zmienna jest ustawiona):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Bezpośrednie wywołanie `app.stop()` zawsze przekazuje `ShutdownReason.Manual` do handlerów zadań zamykania oraz zdarzenia `ShutdownComplete`. Poszczególne warianty powodu (`SIGTERM`, `Maintenance`, …) pochodzą ze ścieżki sygnałowej lub programowej, która wywołuje wewnętrzny punkt wejścia `shutdown(reason)`, a nie z pola `reason` w `stop()`.

Przy bezpośrednim wywołaniu `app.stop({ timeout })` ze skończonym, dodatnim `timeout` oraz nieustawionym lub ustawionym na `false` parametrem `force`, Titan wylicza jeden monotoniczny termin graniczny (`performance.now() + timeout`) i dzieli pozostały budżet czasu pomiędzy wszystkie fazy kontrolowanego zatrzymania: opróżnianie przychodzących żądań Netron, hooki zatrzymania w odwrotnej kolejności (ograniczone do `Math.min(remaining, hook.timeout)`), zadania zamykania użytkownika, zwalnianie instancji DI, metody `onStop` i `onDestroy` modułów, zatrzymanie transportu Netron, handlery czyszczące (cleanup) oraz końcową kolejkę opróżniania bufora loggera. Synchroniczne blokowanie pętli zdarzeń, które wyczerpuje budżet czasu, jest wykrywane natychmiast po powrocie sterowania; błędy przekroczenia terminu podczas zwalniania kontenera, zamykania modułów, zatrzymywania Netron lub czyszczenia są propagowane na zewnątrz zamiast być połykane, a kolejne handlery czyszczące nie są uruchamiane. Przekazanie `force: true` zachowuje limity czasu na poszczególne kroki na zasadzie best-effort. Zamykanie wyzwalane sygnałem nadal korzysta z `gracefulShutdownTimeout` (domyślnie `30_000` ms).

## Opróżnianie zadań Netron {#draining-netron-work}

Przed zamknięciem providerów bramka wejściowa odrzuca nowe wywołania, odczyty/zapisy właściwości oraz zadania Netron kodem `SHUTTING_DOWN`. Zadania już przyjęte pozostają zliczane aż do momentu zapisania ich wyniku lub błędu do warstwy transportu. Opróżnianie (drain) ma wyznaczony limit czasu; nie może zagwarantować ukończenia operacji, która trwa dłużej niż proces zamykania.

Jeśli połączenie zostanie zerwane wcześniej, oczekujący wywołujący otrzymują `TransportLostError` z identyfikatorem pakietu zamiast czekać na upływ limitu czasu żądania. Utracona odpowiedź nie mówi, czy mutacja została zatwierdzona. Netron nie ponawia jej automatycznie. Uzgodnij stan na podstawie identyfikatora operacji lub bieżącego stanu i ponawiaj wyłącznie zgodnie z kontraktem idempotentności zdefiniowanym przez aplikację.

Zatrzymanie Netron anuluje również nieukończone uzgadniania połączeń (handshakes) oraz timery ponownego łączenia. Długotrwałe strumienie i subskrypcje zdarzeń są przypisane do pierwotnego połączenia i muszą zostać jawnie otwarte ponownie; użyj trwałego dziennika (journal) lub wzorca outbox, gdy komunikaty muszą przetrwać utratę tego połączenia.

## Niestandardowe zadania zamykania {#custom-shutdown-tasks}

Zadania, które nie należą do żadnego pojedynczego providera, rejestruj bezpośrednio w aplikacji:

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

`ShutdownPriority` to numeryczny typ wyliczeniowy (niższa wartość = wcześniejsze wykonanie):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Ukończenie zadań i limity czasu {#completion-and-deadlines}

Handler zamykania, który odrzuci obietnicę (reject), zakończył działanie. Jeśli nie jest krytyczny, Titan rejestruje jego błąd i kontynuuje czyszczenie. Natomiast handler, którego termin graniczny upłynął, może nadal zapisywać dane lub korzystać z zależności. Taki wynik oznacza niepełne zamknięcie, nawet gdy `critical` ma wartość `false`: kolejne zadania i fazy zwalniania zasobów nie zostają uruchomione, a zamykanie kończy się odrzuceniem z błędem `LifecycleTimeoutError`. Samodzielny kontroler kończy proces niezerowym kodem wyjścia. Fazy zakończone niepowodzeniem nie emitują zdarzenia `phase-finish`.

Przyjęte już zadania równoległe są dołączane (joined) w ramach budżetu fazy. Zadania sekwencyjne otrzymują bezpośrednio pozostały budżet fazy (ograniczony ewentualnym krótszym limitem czasu samego zadania) z wykorzystaniem monotonicznego pomiaru `performance.now()`; jeśli budżet fazy wygaśnie przed rozpoczęciem zadania sekwencyjnego, `LifecycleController` emituje `phase-timeout` bez pola `taskName` i rzuca `LifecycleTimeoutError`, a synchroniczne blokowanie przekraczające limit zadania jest w ten sam sposób zgłaszane po rozstrzygnięciu. Błędy krytyczne zachowują swoje przyczyny; wielokrotne błędy są agregowane. Klasa Application korzysta z tego samego wyniku kontrolera, bez drugiego timera ani wnioskowania ze zdarzeń telemetrycznych. Wywołujący otrzymują ten sam kontrakt ukończenia niezależnie od tego, czy używają samodzielnego kontrolera, czy zadań zamykania Application.

Limit czasu nie może przerwać dowolnego kodu JavaScript ani cofnąć zdalnego zapisu. Hosty osadzające (embedded hosts) muszą traktować niepełne zamknięcie jako awarię i unikać ponownego używania lub zwalniania zasobów, do których niezakończone operacje mogą nadal mieć dostęp. Jawna polityka wymuszonego zatrzymania (force-stop) jest oddzielona od kontrolowanego ukończenia. Nie ponawiaj operacji biznesowej, której limit czasu upłynął, bez potwierdzenia po stronie odbiorcy lub kontraktu idempotentności.

## Samodzielny `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skrypty i procesy robocze (worker processes), które nie uruchamiają pełnej instancji `Application` Titan, mogą korzystać z tego samego wieloetapowego koordynatora zamykania bezpośrednio z pakietu `@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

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

W testach użyj `setExitOverride(fn)`, aby `LifecycleController` zgłaszał swój kod wyjścia zamiast kończyć proces uruchamiający testy (test runner).

## Gwarancja twardego zakończenia procesu {#the-hard-exit-guarantee}

Koordynator uruchamia timer nadzorczy (watchdog) dla całego procesu zamykania:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jeśli timer zadziała przed zakończeniem zamykania, proces kończy się niezerowym kodem wyjścia. Wadliwie działający handler nie może utrzymywać procesu przy życiu w nieskończoność.

> **Dlaczego to ma znaczenie.** Pojedyncze zawieszone wywołanie `await db.disconnect()`, wynikające na przykład z wpół zamkniętego połączenia, może zablokować cały proces. Na produkcji oznacza to zastój pętli restartów orkiestratora, zawieszone wdrożenie i alarm dla dyżurnego inżyniera (on-call). Twarde zakończenie procesu jest zdecydowanie lepszym wyjściem: po wymuszonym zamknięciu system może się podnieść, po bezterminowym zawieszeniu — nie.

## Wyłączanie automatycznego wiązania sygnałów {#disabling-auto-binding}

Jeśli osadzasz Titan wewnątrz większego procesu Node.js (środowisko testowe, inny framework, proces renderujący Electron), ustaw `processHandlers: false`, aby Titan nie wiązał sygnałów `SIGTERM` / `SIGINT` / `SIGHUP` ani handlerów błędów krytycznych (wówczas samodzielnie wywołujesz `app.stop()`). Opcja `disableGracefulShutdown: true` działa niezależnie: pomija wyłącznie rejestrowanie domyślnych zadań zamykania Titan (`flushLogs` i `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Obserwowalność {#observability}

Koordynator zamykania emituje następujące zdarzenia za pośrednictwem magistrali zdarzeń Application:

| Zdarzenie                               | Ładunek (Payload)       |
| --------------------------------------- | ----------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`   |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`              |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`       |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`   |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`     |

Pomiary czasu dla poszczególnych faz przepływają przez `ApplicationEvent.LifecyclePhaseEvent` (obiekt `LifecyclePhaseEvent` z polami `phase`, `kind` oraz polami czasowymi), co stanowi właściwe miejsce do zbierania histogramów czasu trwania. Zasubskrybuj te zdarzenia na produkcji, aby rejestrować wyniki zamykania:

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

- **Długotrwałe operacje poza `onStop`/`onDestroy`.** Wszystko, co wymaga posprzątania podczas zamykania, powinno być podpięte przez interfejsy cyklu życia, a nie uruchamiane za pomocą `setTimeout`.
- **Przechwytywanie błędów w zadaniach zamykania i kontynuowanie.** Zadanie, które zawiodło, powinno zgłosić błąd (pozwalając koordynatorowi przejść dalej lub eskalować problem), a nie po cichu go połykać. Koordynator już izoluje błędy.
- **Tworzenie nowych zadań asynchronicznych podczas zamykania.** Framework nie może czekać na obietnice (promises), których nie zwrócisz. Jeśli uruchomisz coś przez `setTimeout` w trakcie zamykania, zostanie to przerwane przy twardym zakończeniu procesu.
- **Długo blokujący kod synchroniczny.** Koordynator może nałożyć limit czasu wyłącznie na operacje asynchroniczne. 30-sekundowa synchroniczna pętla CPU nie zostanie przerwana.
