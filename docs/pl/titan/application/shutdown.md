---
sidebar_position: 3
id: "pl/titan/application/shutdown"
slug: "/pl/docs/titan/application/shutdown"
title: "Kontrolowane zamykanie"
description: "Wielofazowe zamykanie z gwarancją twardego zakończenia procesu."
locale: "pl"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# Kontrolowane zamykanie {#graceful-shutdown}

Systemy produkcyjne muszą zamykać się czysto w trzech sytuacjach:

1. Orkiestrator wysyła sygnał `SIGTERM` (wdrożenie, skalowanie w dół, restart).
2. Operator nacisnął Ctrl-C (`SIGINT`).
3. Nadzorca procesu wysyła sygnał przeładowania (`SIGHUP`).

Titan obsługuje wszystkie trzy scenariusze za pomocą wielofazowego koordynatora zamykania, który gwarantuje twarde zakończenie procesu w ramach `gracefulShutdownTimeout`, niezależnie od operacji będących w toku.

## Zamykanie sterowane hookami {#hook-driven-shutdown}

W przypadku większości dostawców nie rejestrujesz zadań zamykania bezpośrednio — implementujesz `OnStop` oraz/lub `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Koordynator zamykania uruchamia `onStop` w odwrotnej kolejności zależności, następnie `onDestroy` w tej samej kolejności, a na końcu egzekwuje gwarancję twardego zakończenia procesu.

## Wyzwalanie zamykania {#triggering-shutdown}

| Źródło                          | Efekt                                                               |
| ------------------------------- | ------------------------------------------------------------------- |
| `await app.stop()`              | Programowe; przyczyna = `ShutdownReason.Manual`                     |
| `SIGTERM`                       | Standardowe zatrzymanie przez orkiestrator; przyczyna = `SIGTERM`   |
| `SIGINT`                        | Ctrl-C; przyczyna = `SIGINT`                                        |
| `SIGHUP`                        | Przeładowanie; przyczyna = `SIGHUP`                                 |
| Nieprzechwycony wyjątek         | przyczyna = `UncaughtException`                                     |
| Nieobsłużone odrzucenie Promise | przyczyna = `UnhandledRejection`                                    |

Przyczyny (z typu wyliczeniowego `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opcje `app.stop()` {#appstop-options}

`IShutdownOptions` ma postać `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Bezpośrednie wywołanie `app.stop()` zawsze przekazuje `ShutdownReason.Manual` do procedur obsługi zadań zamykania oraz zdarzenia `ShutdownComplete`. Pozostałe warianty przyczyny (`SIGTERM`, `Maintenance`, …) pochodzą ze ścieżki sygnałowej lub programowej wywołującej wewnętrzne wejście `shutdown(reason)`, a nie z pola `reason` w `stop()`.

Podczas bezpośredniego wywołania `app.stop({ timeout })` ze skończonym, dodatnim `timeout` oraz nieustawionym lub ustawionym na `false` polem `force`, Titan oblicza pojedynczy monotoniczny limit czasu (`performance.now() + timeout`) i dzieli ten pozostały budżet pomiędzy wszystkie fazy kontrolowanego zatrzymania: wygaszanie ruchu przychodzącego Netron, hooki zatrzymania w odwrotnej kolejności (ograniczone do `Math.min(remaining, hook.timeout)`), zadania zamykania użytkownika, demontaż instancji DI, `onStop` i `onDestroy` modułów, zatrzymanie transportu Netron, procedury czyszczące oraz końcową turę opróżniania bufora loggera. Synchroniczne blokowanie pętli zdarzeń wyczerpujące limit czasu jest wykrywane natychmiast po powrocie sterowania; błędy przekroczenia limitu czasu podczas usuwania kontenera, demontażu modułów, zatrzymywania Netron lub czyszczenia wydostają się na zewnątrz zamiast zostać stłumione, a kolejne procedury czyszczące nie są uruchamiane. Przekazanie `force: true` zachowuje limity czasu typu best-effort dla poszczególnych kroków. Zamykanie wyzwalane sygnałami nadal korzysta z `gracefulShutdownTimeout` (domyślnie `30_000` ms).

## Wygaszanie pracy Netron {#draining-netron-work}

Przed demontażem dostawców bramka przychodząca odrzuca nowe wywołania, odczyty/zapisy właściwości oraz zadania Netron błędem `SHUTTING_DOWN`. Prace już przyjęte do realizacji pozostają zliczane aż do momentu zapisania ich wyniku lub błędu w transporcie. Wygaszanie ma swój limit czasu i nie może zagwarantować ukończenia operacji, która trwa dłużej niż sam proces zamykania.

Jeśli połączenie zostanie zerwane wcześniej, oczekujący wywołujący otrzymają `TransportLostError` z identyfikatorem pakietu zamiast czekać na upłynięcie limitu czasu żądania. Utracona odpowiedź nie ujawnia, czy mutacja została zatwierdzona. Netron nie ponawia jej automatycznie. Uzgadniaj stan na podstawie identyfikatora operacji lub stanu systemu i ponawiaj próby wyłącznie zgodnie z kontraktem idempotentności zdefiniowanym przez aplikację.

Zatrzymanie Netron anuluje również niedokończone uzgadniania połączeń oraz timery ponownego łączenia. Długotrwałe strumienie i subskrypcje zdarzeń należą do swojego pierwotnego połączenia i muszą zostać otwarte ponownie w sposób jawny; użyj trwałego dziennika lub wzorca outbox, jeśli komunikaty muszą przetrwać utratę tego połączenia.

## Niestandardowe zadania zamykania {#custom-shutdown-tasks}

W przypadku zadań, które nie należą do żadnego konkretnego dostawcy, zarejestruj je bezpośrednio w aplikacji:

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

`ShutdownPriority` to numeryczny typ wyliczeniowy (niższa wartość = uruchamia się wcześniej):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Zakończenie i limity czasu {#completion-and-deadlines}

Procedura obsługi zamykania, która odrzuci Promise, zakończyła swoje działanie. Jeśli nie jest krytyczna, Titan rejestruje jej błąd i kontynuuje czyszczenie. Procedura, której limit czasu wygasł, może nadal zapisywać dane lub korzystać z zależności. Taki wynik oznacza niepełne zamknięcie, nawet gdy `critical` ma wartość `false`: kolejne zadania oraz fazy usuwania zasobów nie zostają uruchomione, a zamknięcie kończy się odrzuceniem z błędem `LifecycleTimeoutError`. Samodzielny kontroler kończy działanie z niezerowym kodem wyjścia. Nieudane fazy nie emitują zdarzenia `phase-finish`.

Już przyjęte zadania równoległe są łączone w ramach budżetu danej fazy. Zadania sekwencyjne otrzymują bezpośrednio pozostały budżet fazy (ograniczony ewentualnym krótszym limitem czasu samego zadania) z wykorzystaniem monotonicznego pomiaru czasu `performance.now()`; jeśli budżet fazy wygaśnie przed rozpoczęciem zadania sekwencyjnego, `LifecycleController` emituje `phase-timeout` bez pola `taskName` i rzuca `LifecycleTimeoutError`, a synchroniczne blokowanie wykraczające poza limit zadania jest w analogiczny sposób raportowane po zakończeniu jego wykonania. Błędy krytyczne zachowują swoje przyczyny; wielokrotne błędy są agregowane. `Application` korzysta z tego samego wyniku kontrolera, bez drugiego timera ani wnioskowania ze zdarzeń telemetrii. Wywołujący otrzymują ten sam kontrakt zakończenia niezależnie od tego, czy używają samodzielnego kontrolera, czy zadań zamykania `Application`.

Limit czasu nie może przerwać wykonania dowolnego kodu JavaScript ani cofnąć zdalnego zapisu. Środowiska osadzone muszą traktować niepełne zamknięcie jako awarię oraz unikać ponownego użycia lub zwalniania zasobów, do których niedokończone operacje mogą nadal uzyskiwać dostęp. Jawna polityka wymuszonego zatrzymania jest oddzielona od kontrolowanego zakończenia. Nie ponawiaj efektu biznesowego, który przekroczył limit czasu, bez potwierdzenia ze strony odbiorcy lub kontraktu idempotentności.

## Samodzielny `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skrypty i procesy robocze, które nie uruchamiają pełnej instancji `Application` Titan, mogą korzystać z tego samego wielofazowego koordynatora zamykania bezpośrednio z pakietu `@omnitron-dev/titan/lifecycle`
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

Użyj `setExitOverride(fn)` w testach, aby `LifecycleController` raportował swój kod wyjścia zamiast kończyć proces uruchamiający testy.

## Gwarancja twardego zakończenia {#the-hard-exit-guarantee}

Koordynator uruchamia zegar nadzorujący dla całego procesu zamykania:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jeśli timer uruchomi się przed ukończeniem zamykania, proces kończy działanie z niezerowym kodem wyjścia. Wadliwie działająca procedura obsługi nie może utrzymywać procesu przy życiu w nieskończoność.

> **Dlaczego to ma znaczenie.** Pojedyncze `await db.disconnect()`, które zawiesza się z powodu półotwartego połączenia, może zablokować cały proces. Na produkcji oznacza to zastój pętli restartów orkiestratora, zawieszenie wdrożenia oraz alarm dla dyżurnego inżyniera. Twarde zakończenie procesu jest zdecydowanie lepszym rozwiązaniem: wymuszone wyjście jest odzyskiwalne, natomiast bezterminowe zawieszenie — nie.

## Wyłączanie automatycznego bindowania sygnałów {#disabling-auto-binding}

Jeśli osadzasz Titan wewnątrz większego procesu Node.js (środowisko testowe, inny framework, proces renderujący Electron), ustaw `disableGracefulShutdown: true`. Titan nie podepnie wtedy procedur obsługi sygnałów; to Ty wywołujesz `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Obserwowalność {#observability}

Koordynator zamykania emituje następujące zdarzenia poprzez szynę zdarzeń `Application`:

| Zdarzenie                               | Ładunek                     |
| --------------------------------------- | --------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`       |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                  |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`           |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`       |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`         |

Czasy wykonania poszczególnych faz przepływają przez `ApplicationEvent.LifecyclePhaseEvent` (obiekt `LifecyclePhaseEvent` zawierający `phase`, `kind` oraz pola pomiaru czasu), gdzie powinny trafiać histogramy czasu trwania. Zasubskrybuj je na produkcji, aby rejestrować wyniki zamykania:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Antywzorce {#anti-patterns}

- **Długotrwałe operacje poza `onStop`/`onDestroy`.** Wszystko, co wymaga posprzątania podczas zamykania, powinno zostać podpięte przez interfejsy cyklu życia, a nie uruchamiane za pomocą `setTimeout`.
- **Przechwytywanie błędów w zadaniach zamykania i kontynuowanie pracy.** Zadanie, które zawiodło, powinno zgłosić błąd (i pozwolić koordynatorowi przejść dalej lub eskalować problem), a nie po cichu go tłumić. Koordynator sam izoluje błędy.
- **Uruchamianie nowej pracy asynchronicznej podczas zamykania.** Framework nie może czekać na obiekty Promise, których nie zwracasz. Jeśli wywołasz `setTimeout` w trakcie zamykania, zadanie to zostanie zabite przy twardym zakończeniu procesu.
- **Długi, blokujący kod synchroniczny.** Koordynator może nałożyć limit czasu wyłącznie na operacje asynchroniczne. 30-sekundowa synchroniczna pętla obciążająca CPU nie zostanie przerwana.
