---
sidebar_position: 3
id: "pl/titan/application/shutdown"
slug: "/pl/docs/titan/application/shutdown"
title: "Kontrolowane zamykanie"
description: "Wielofazowe zamykanie z gwarancją twardego zakończenia procesu."
locale: "pl"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# Kontrolowane zamykanie {#graceful-shutdown}

Systemy produkcyjne muszą zamykać się czysto w trzech sytuacjach:

1. Orkiestrator wysyła `SIGTERM` (wdrożenie, skalowanie w dół, restart).
2. Operator nacisnął Ctrl-C (`SIGINT`).
3. Nadzorca procesu sygnalizuje przeładowanie (`SIGHUP`).

Titan obsługuje wszystkie trzy sytuacje za pomocą wielofazowego koordynatora
zamykania, który gwarantuje twarde zakończenie procesu w czasie
`gracefulShutdownTimeout`, niezależnie od zadań będących w trakcie realizacji.

## Zamykanie sterowane hookami {#hook-driven-shutdown}

W przypadku większości providerów nie rejestrujesz zadań zamykania
bezpośrednio — implementujesz `OnStop` i/lub `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Koordynator zamykania uruchamia `onStop` w odwrotnej kolejności zależności,
następnie `onDestroy` w tej samej kolejności, a na koniec stosuje ostateczną
gwarancję twardego zakończenia.

## Wyzwalanie zamykania {#triggering-shutdown}

| Źródło                     | Efekt                                                         |
| -------------------------- | ------------------------------------------------------------- |
| `await app.stop()`         | Programowe; powód = `ShutdownReason.Manual`                   |
| `SIGTERM`                  | Standardowe zatrzymanie przez orkiestrator; powód = `SIGTERM` |
| `SIGINT`                   | Ctrl-C; powód = `SIGINT`                                      |
| `SIGHUP`                   | Przeładowanie; powód = `SIGHUP`                               |
| Nieprzechwycony wyjątek    | powód = `UncaughtException`                                   |
| Nieobsłużone odrzucenie    | powód = `UnhandledRejection`                                  |

Powody (z typu wyliczeniowego `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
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

Bezpośrednie wywołanie `app.stop()` zawsze przekazuje `ShutdownReason.Manual` do
handlerów zadań zamykania oraz zdarzenia `ShutdownComplete`. Warianty powodów
(`SIGTERM`, `Maintenance`, …) pochodzą ze ścieżki sygnałowej/programowej,
która wywołuje wewnętrzny punkt wejścia `shutdown(reason)`, a nie z pola
`reason` w metodzie `stop()`.

Podczas bezpośredniego wywołania `app.stop({ timeout })` ze skończonym dodatnim
`timeout` oraz nieustawionym lub ustawionym na `false` parametrem `force`, Titan
oblicza pojedynczy monotoniczny termin (`performance.now() + timeout`) i
współdzieli pozostały budżet czasu pomiędzy wszystkie fazy kontrolowanego
zatrzymywania: opróżnianie ruchu przychodzącego Netron, hooki zatrzymania w
odwrotnej kolejności (ograniczone do `Math.min(remaining, hook.timeout)`),
zadania zamykania użytkownika, niszczenie instancji DI, `onStop` i `onDestroy`
modułów, zatrzymanie transportu Netron, handlery sprzątające oraz końcowy cykl
opróżniania buforów loggera. Synchroniczne blokowanie pętli zdarzeń wyczerpujące
budżet czasu jest wykrywane natychmiast po odzyskaniu sterowania; błędy
przekroczenia terminu podczas zwalniania kontenera, zamykania modułów,
zatrzymywania Netron lub sprzątania są propagowane na zewnątrz zamiast być
połykane, a kolejne handlery sprzątające nie są uruchamiane. Przekazanie
`force: true` zachowuje limity czasu dla poszczególnych kroków w trybie
best-effort. Zamykanie wywołane sygnałem nadal korzysta z
`gracefulShutdownTimeout` (domyślnie `30_000` ms).

## Opróżnianie bieżącej pracy Netron {#draining-netron-work}

Przed zamknięciem providerów bramka przychodząca odrzuca nowe wywołania, odczyty/zapisy właściwości oraz zadania Netron błędem `SHUTTING_DOWN`. Prace już przyjęte pozostają zliczane do momentu zapisania ich wyniku lub błędu do transportu. Proces opróżniania ma określony limit czasu i nie może zagwarantować ukończenia operacji trwającej dłużej niż samo zamykanie.

Jeśli połączenie zostanie zerwane wcześniej, oczekujący wywołujący otrzymują `TransportLostError` z identyfikatorem pakietu zamiast czekać na upłynięcie limitu czasu żądania. Utracona odpowiedź nie mówi, czy mutacja została zatwierdzona. Netron nie ponawia jej automatycznie. Uzgadniaj stan na podstawie identyfikatora operacji lub stanu docelowego i ponawiaj wyłącznie w ramach kontraktu idempotentności zdefiniowanego przez aplikację.

Zatrzymanie Netron anuluje również nieukończone uzgadniania połączeń oraz timery ponownego łączenia. Długotrwałe strumienie i subskrypcje zdarzeń są powiązane ze swoim pierwotnym połączeniem i muszą zostać jawnie otwarte na nowo; użyj trwałego dziennika lub wzorca outbox, gdy komunikaty muszą przetrwać utratę tego połączenia.

## Niestandardowe zadania zamykania {#custom-shutdown-tasks}

Zadania, które nie należą do żadnego konkretnego providera, rejestruj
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

`ShutdownPriority` to numeryczny typ wyliczeniowy (niższa wartość = wcześniejsze
wykonanie): `First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### Ukończenie i limity czasu {#completion-and-deadlines}

Handler zamykania, który odrzuci Promise, zakończył działanie. Jeśli nie jest
krytyczny, Titan rejestruje jego błąd i kontynuuje sprzątanie. Handler, którego
limit czasu wygasł, może nadal zapisywać dane lub korzystać z zależności. Taki
wynik oznacza niepełne zamknięcie, nawet gdy `critical` ma wartość `false`:
kolejne zadania oraz fazy zwalniania zasobów nie są uruchamiane, a zamykanie
kończy się odrzuceniem z błędem `LifecycleTimeoutError`. Samodzielny kontroler
kończy działanie z niezerowym kodem wyjścia. Nieudane fazy nie emitują zdarzenia
`phase-finish`.

Przyjęte już zadania równoległe są oczekiwane w ramach budżetu fazy. Zadania
sekwencyjne otrzymują pozostały budżet fazy bezpośrednio (ograniczony przez
ewentualny krótszy limit czasu zadania) przy użyciu monotonicznego pomiaru czasu
`performance.now()`; jeśli budżet fazy wygaśnie przed rozpoczęciem zadania
sekwencyjnego, `LifecycleController` emituje `phase-timeout` bez `taskName` i
rzuca `LifecycleTimeoutError`, a synchroniczne blokowanie przekraczające limit
zadania jest w ten sam sposób raportowane przy zakończeniu. Błędy krytyczne
zachowują swoje przyczyny; wielokrotne błędy są agregowane. Application korzysta
z tego samego wyniku kontrolera, bez drugiego timera ani wnioskowania na
podstawie zdarzeń telemetrycznych. Wywołujący otrzymują ten sam kontrakt
ukończenia niezależnie od tego, czy używają samodzielnego kontrolera, czy zadań
zamykania Application.

Limit czasu nie może przerwać dowolnego kodu JavaScript ani cofnąć zdalnego
zapisu. Hosty osadzone muszą traktować niepełne zamknięcie jako awarię oraz
unikać ponownego użycia lub zwalniania zasobów, do których niezakończona praca
może nadal mieć dostęp. Jawna polityka wymuszonego zatrzymania jest oddzielona od
kontrolowanego zakończenia. Nie ponawiaj efektu biznesowego, który przekroczył
limit czasu, bez potwierdzenia po stronie odbiorcy lub kontraktu idempotentności.

## Gwarancja twardego zakończenia {#the-hard-exit-guarantee}

Koordynator uruchamia timer nadzorczy dla całego procesu zamykania:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jeśli timer zadziała przed zakończeniem zamykania, proces kończy działanie z
niezerowym kodem wyjścia. Wadliwie działający handler nie może utrzymywać
procesu przy życiu w nieskończoność.

> **Dlaczego to ma znaczenie.** Pojedyncze wywołanie `await db.disconnect()`,
> które zawiesza się z powodu półotwartego połączenia, może zablokować cały
> proces. Na produkcji oznacza to zastój pętli restartów orkiestratora,
> zawieszenie wdrożenia i alarm dla dyżurnego inżyniera. Twarde zakończenie jest
> zdecydowanie lepszym rozwiązaniem: po wymuszonym wyjściu system może się
> podnieść, po bezterminowym zawieszeniu już nie.

## Wyłączanie automatycznego wiązania sygnałów {#disabling-auto-binding}

Jeśli osadzasz Titan wewnątrz większego procesu Node.js (środowisko testowe,
inny framework, renderer Electron), ustaw `disableGracefulShutdown: true`. Titan
nie podepnie wtedy handlerów sygnałów — wywołujesz `app.stop()` samodzielnie.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Obserwowalność {#observability}

Koordynator zamykania emituje następujące zdarzenia za pośrednictwem magistrali
zdarzeń Application:

| Zdarzenie                            | Ładunek (payload)                             |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

Czasy wykonania poszczególnych faz przepływają przez
`ApplicationEvent.LifecyclePhaseEvent` (`LifecyclePhaseEvent` zawierający pola
`phase`, `kind` oraz pola czasowe), gdzie powinny trafiać histogramy czasu
trwania. Zasubskrybuj je na produkcji, aby rejestrować wyniki zamykania:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Antywzorce {#anti-patterns}

- **Długotrwałe zadania poza `onStop`/`onDestroy`.** Wszystko, co wymaga
  posprzątania podczas zamykania, powinno zostać podpięte przez interfejsy
  cyklu życia, a nie uruchamiane za pomocą `setTimeout`.
- **Przechwytywanie błędów w zadaniach zamykania i kontynuowanie.** Zadanie,
  które zawiodło, powinno zgłosić błąd (pozwalając koordynatorowi przejść dalej
  lub eskalować problem), a nie po cichu go połykać. Koordynator sam izoluje
  awarie.
- **Tworzenie nowej pracy asynchronicznej w trakcie zamykania.** Framework nie
  może czekać na obietnice (Promise), których nie zwrócisz. Jeśli zlecisz coś
  przez `setTimeout` podczas zamykania, zostanie to zabite przy twardym
  zakończeniu.
- **Długo blokujący kod synchroniczny.** Koordynator potrafi nałożyć limit czasu
  wyłącznie na pracę asynchroniczną. 30-sekundowa synchroniczna pętla
  obciążająca CPU nie zostanie przerwana.
