---
sidebar_position: 3
id: "pl/titan/application/shutdown"
slug: "/pl/docs/titan/application/shutdown"
title: "Kontrolowane zamykanie"
description: "Wielofazowe zamykanie z gwarancją twardego zakończenia procesu."
locale: "pl"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# Kontrolowane zamykanie {#graceful-shutdown}

Systemy produkcyjne muszą zamykać się w czysty sposób w trzech sytuacjach:

1. Orkiestrator wysyła sygnał `SIGTERM` (wdrożenie, skalowanie w dół, restart).
2. Operator naciska Ctrl-C (`SIGINT`).
3. Nadzorca procesów sygnalizuje przeładowanie (`SIGHUP`).

Titan obsługuje wszystkie trzy przypadki za pomocą wielofazowego koordynatora
zamykania, który gwarantuje twarde zakończenie procesu w czasie `gracefulShutdownTimeout`,
niezależnie od trwających operacji.

## Zamykanie sterowane hookami {#hook-driven-shutdown}

Dla większości providerów nie rejestrujesz zadań zamykania bezpośrednio —
zaimplementuj `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) w
providerach oraz `onStop(app)` w klasach `@Module` (lub `app.onStop(...)`) dla
operacji zatrzymywania na poziomie modułu. (Nexus DI wywołuje `onDestroy()` / `dispose()`
na providerach `@Injectable()` / `@Service()`, a nie `onStop()`, i jeśli provider
definiuje zarówno `dispose()`, jak i `onDestroy()`, uruchamiana jest wyłącznie metoda `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Koordynator zamykania opróżnia przychodzące zadania Netron, uruchamia hooki `app.onStop()`
oraz niestandardowe zadania zamykania, zwalnia instancje providerów DI (`onDestroy` /
`dispose`) i wywołuje modułowe hooki `onStop` / `onDestroy` w odwrotnej kolejności
zależności, a następnie egzekwuje ostateczną gwarancję twardego zakończenia.

## Wyzwalanie zamykania {#triggering-shutdown}

| Źródło                            | Efekt                                                         |
| --------------------------------- | ------------------------------------------------------------- |
| `await app.stop()`                | Programowe; powód = `ShutdownReason.Manual`                   |
| `SIGTERM`                         | Standardowe zatrzymanie przez orkiestrator; powód = `SIGTERM` |
| `SIGINT`                          | Ctrl-C; powód = `SIGINT`                                      |
| `SIGHUP`                          | Przeładowanie; powód = `SIGHUP`                               |
| Nieprzechwycony wyjątek           | powód = `UncaughtException`                                   |
| Nieobsłużone odrzucenie obietnicy | powód = `UnhandledRejection`                                  |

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

Bezpośrednie wywołanie `app.stop()` zawsze raportuje `ShutdownReason.Manual` do
procedur obsługi zadań zamykania oraz zdarzenia `ShutdownComplete`. Warianty powodów
(`SIGTERM`, `Maintenance`, …) pochodzą ze ścieżki sygnałowej lub programowej, która
wywołuje wewnętrzny punkt wejścia `shutdown(reason)`, a nie z pola `reason`
w metodzie `stop()`.

Gdy wywołujesz `app.stop({ timeout })` bezpośrednio ze skończoną, dodatnią wartością `timeout`
oraz nieustawionym lub ustawionym na `false` parametrem `force`, Titan wyznacza jeden monotoniczny
termin końcowy (`performance.now() + timeout`) i dzieli pozostały budżet czasowy pomiędzy
wszystkie fazy kontrolowanego zatrzymania: drenaż ruchu przychodzącego Netron, hooki zatrzymania
w odwrotnej kolejności (ograniczone do `Math.min(remaining, hook.timeout)`), zadania zamykania
użytkownika, zwalnianie instancji DI, metody `onStop` i `onDestroy` modułów, zatrzymanie
transportu Netron, procedury czyszczące oraz końcowy cykl opróżniania buforów loggera. Synchroniczne
blokowanie pętli zdarzeń wyczerpujące budżet czasu jest wykrywane natychmiast po zwrocie sterowania;
błędy przekroczenia terminu podczas zwalniania kontenera, zamykania modułów, zatrzymywania Netron
lub czyszczenia wydostają się na zewnątrz zamiast być połykane, a kolejne procedury czyszczące nie są
już uruchamiane. Przekazanie `force: true` zachowuje limity czasu typu best-effort dla poszczególnych
kroków. Zamykanie wyzwalane sygnałem nadal korzysta z `gracefulShutdownTimeout` (domyślnie `30_000` ms).

## Drenaż zadań Netron {#draining-netron-work}

Przed rozpoczęciem zwalniania providerów bramka przychodząca odrzuca nowe wywołania, odczyty/zapisy właściwości oraz zadania Netron z kodem `SHUTTING_DOWN`. Już przyjęte operacje pozostają zliczane do momentu zapisania ich wyniku lub błędu do transportu. Drenaż ma określony limit czasu; nie może zagwarantować ukończenia operacji, która trwa dłużej niż proces zamykania.

Jeśli połączenie zostanie przerwane wcześniej, oczekujący wywołujący otrzymują `TransportLostError` z identyfikatorem pakietu zamiast czekać na upłynięcie limitu czasu żądania. Utracona odpowiedź nie ujawnia, czy mutacja została zatwierdzona. Netron nie ponawia jej automatycznie. Uzgodnij stan na podstawie identyfikatora operacji lub bieżącego stanu i ponawiaj wyłącznie zgodnie z kontraktem idempotentności zdefiniowanym przez aplikację.

Zatrzymanie Netron anuluje także niedokończone uzgadniania połączeń oraz timery ponownego łączenia. Długotrwałe strumienie i subskrypcje zdarzeń są powiązane ze swoim pierwotnym połączeniem i muszą zostać jawnie otwarte ponownie; użyj trwałego dziennika lub wzorca outbox, gdy komunikaty muszą przetrwać zerwanie takiego połączenia.

## Niestandardowe zadania zamykania {#custom-shutdown-tasks}

Zadania, które nie należą do żadnego pojedynczego providera, rejestruj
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

`ShutdownPriority` to numeryczne wyliczenie (mniejsza wartość = uruchamiane wcześniej):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Zakończenie i limity czasu {#completion-and-deadlines}

Procedura obsługi zamykania, która odrzuca obietnicę, zakończyła działanie. Jeśli nie jest krytyczna,
Titan rejestruje jej niepowodzenie i kontynuuje czyszczenie. Procedura, której limit czasu wygasł,
może nadal zapisywać dane lub korzystać z zależności. Taki wynik oznacza niepełne zamknięcie, nawet gdy
`critical` ma wartość `false`: kolejne zadania oraz fazy zwalniania zasobów nie są uruchamiane, a
zamykanie kończy się odrzuceniem z błędem `LifecycleTimeoutError`. Samodzielny kontroler kończy
proces z niezerowym kodem wyjścia. Fazy zakończone niepowodzeniem nie emitują zdarzenia `phase-finish`.

Już rozpoczęte zadania równoległe są oczekiwane w ramach budżetu fazy. Zadania sekwencyjne
otrzymują bezpośrednio pozostały budżet fazy (ograniczony ewentualnym krótszym limitem czasu zadania)
z wykorzystaniem monotonicznego pomiaru czasu `performance.now()`; jeśli budżet fazy wygaśnie przed
rozpoczęciem zadania sekwencyjnego, `LifecycleController` emituje `phase-timeout` bez pola `taskName`
i rzuca `LifecycleTimeoutError`, a synchroniczne blokowanie przekraczające limit zadania jest w ten
sam sposób raportowane po rozliczeniu wykonania. Błędy krytyczne zachowują swoje przyczyny; wielokrotne
błędy są agregowane. Application używa tego samego wyniku kontrolera, bez drugiego timera ani
wnioskowania na podstawie zdarzeń telemetrii. Wywołujący otrzymują ten sam kontrakt zakończenia,
niezależnie od tego, czy korzystają z samodzielnego kontrolera, czy z zadań zamykania w Application.

Limit czasu nie jest w stanie przerwać dowolnego kodu JavaScript ani cofnąć zdalnego zapisu.
Osadzone hosty muszą traktować niepełne zamknięcie jako awarię oraz unikać ponownego użycia lub
zwalniania zasobów, do których niedokończone operacje mogą nadal mieć dostęp. Jawna polityka
wymuszonego zatrzymania jest oddzielona od kontrolowanego zakończenia. Nie ponawiaj efektu biznesowego,
dla którego upłynął limit czasu, bez potwierdzenia po stronie odbiorcy lub kontraktu idempotentności.

## Samodzielny `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Skrypty i procesy robocze, które nie uruchamiają pełnej instancji `Application` z pakietu Titan,
mogą używać tego samego wielofazowego koordynatora zamykania bezpośrednio z `@omnitron-dev/titan/lifecycle`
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

Użyj `setExitOverride(fn)` w testach, aby `LifecycleController` raportował swój kod wyjścia
zamiast kończyć proces uruchomieniowy testów.

### Bramkowanie przygotowanych zadań (`PreparedWork`) {#prepared-work-gating}

Pakiet `@omnitron-dev/titan/lifecycle` eksportuje również `PreparedWork` oraz
`PreparedOperation` do bramkowania pracy w tle wywołującej efekty uboczne za pomocą
zweryfikowanej gotowości generacji obsługującej ruch (używane przez hook procesu Omnitron
`hooks.prepare(app, signal)` z opcją `activation: 'after-ready'`):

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

`PreparedWork.prepare(fn)` przekazuje `AbortSignal` do funkcji `fn`, waliduje
zwrócony obiekt `PreparedOperation` (`operationId`, `claim`, `activate`, `drain`) i
automatycznie wykonuje drenaż w razie błędu. Wywołaj `await work.claim()` przed
`await work.activate()`, aby tylko potwierdzona generacja obsługująca ruch aktywowała
operację (powtórzone wywołania RPC dołączają do tego samego wyniku), oraz wywołaj
`await work.drain()` przed zwolnieniem providerów, aby przygotowana lub aktywna praca
została czysto wygaszona podczas zamykania.

## Gwarancja twardego zakończenia {#the-hard-exit-guarantee}

Koordynator uruchamia timer nadzorujący (watchdog) dla całego procesu zamykania:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jeśli timer wyzwoli się przed ukończeniem zamykania, proces kończy działanie
z niezerowym kodem wyjścia. Wadliwa procedura obsługi nie jest w stanie utrzymać
procesu przy życiu w nieskończoność.

> **Dlaczego to ma znaczenie.** Pojedyncze `await db.disconnect()`, które zawiesza się
> z powodu wpółzamkniętego połączenia, może zablokować cały proces. Na produkcji oznacza
> to zatrzymanie pętli restartów orkiestratora; wdrożenie staje w miejscu; osoba na dyżurze
> dostaje alarm. Twarde zakończenie jest bezwzględnie lepsze: po wymuszonym wyjściu można
> odzyskać działanie systemu, po bezterminowym zawieszeniu — nie.

## Wyłączanie automatycznego podpinania {#disabling-auto-binding}

Jeśli osadzasz Titan wewnątrz większego procesu Node.js (środowisko testowe,
inny framework, proces renderujący Electrona), ustaw `processHandlers: false`, aby Titan
nie podpinał obsługi sygnałów `SIGTERM` / `SIGINT` / `SIGHUP` ani błędów krytycznych (wtedy
samodzielnie wywołujesz `app.stop()`). Opcja `disableGracefulShutdown: true` jest odrębna:
pomija jedynie rejestrację domyślnych zadań zamykania Titan (`flushLogs` oraz `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Obserwowalność {#observability}

Koordynator zamykania emituje następujące zdarzenia poprzez szynę zdarzeń
Application:

| Zdarzenie                               | Ładunek               |
| --------------------------------------- | --------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`            |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`     |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }` |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`   |

Czasy poszczególnych faz przepływają przez `ApplicationEvent.LifecyclePhaseEvent`
(obiekt `LifecyclePhaseEvent` z polami `phase`, `kind` oraz polami pomiaru czasu),
gdzie jest właściwe miejsce na histogramy czasu trwania. Zasubskrybuj je na produkcji,
aby rejestrować wyniki zamykania:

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

- **Długotrwałe operacje poza `onStop`/`onDestroy`.** Wszystko, co
  wymaga posprzątania przy zamykaniu, powinno być podpięte poprzez interfejsy
  cyklu życia, a nie uruchamiane za pomocą `setTimeout`.
- **Przechwytywanie błędów w zadaniach zamykania i kontynuowanie.** Zadanie, które
  zakończyło się niepowodzeniem, powinno zgłosić błąd (i pozwolić koordynatorowi przejść dalej
  lub eskalować), a nie po cichu go połykać. Koordynator już izoluje błędy.
- **Uruchamianie nowej pracy asynchronicznej podczas zamykania.** Framework nie może
  czekać na obietnice, których nie zwracasz. Jeśli uruchomisz coś przez `setTimeout`
  w trakcie zamykania, zostanie to przerwane przy twardym zakończeniu.
- **Długi blokujący kod synchroniczny.** Koordynator może nałożyć limit czasu wyłącznie
  na operacje asynchroniczne. Synchroniczna pętla obciążająca CPU przez 30 s nie zostanie przerwana.
