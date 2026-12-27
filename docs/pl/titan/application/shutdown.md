---
sidebar_position: 3
id: "pl/titan/application/shutdown"
slug: "/pl/docs/titan/application/shutdown"
title: "Kontrolowane zamykanie"
description: "Etapowe zamykanie z gwarancją twardego wyjścia."
locale: "pl"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# Kontrolowane zamykanie {#graceful-shutdown}

Systemy produkcyjne muszą zamykać się w kontrolowany sposób w trzech sytuacjach:

1. Orkiestrator wysyła `SIGTERM` (wdrożenie, skalowanie w dół, restart).
2. Operator nacisnął Ctrl-C (`SIGINT`).
3. Nadzorca procesu sygnalizuje przeładowanie (`SIGHUP`).

Titan obsługuje wszystkie trzy scenariusze za pomocą koordynatora etapowego zamykania,
który gwarantuje twarde wyjście w ramach `gracefulShutdownTimeout`, niezależnie
od trwających operacji.

## Zamykanie oparte na hookach {#hook-driven-shutdown}

W przypadku większości providerów nie rejestrujesz zadań zamykania bezpośrednio —
implementujesz `OnStop` i/lub `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Koordynator zamykania uruchamia `onStop` w odwrotnej kolejności zależności,
następnie `onDestroy` w tej samej kolejności, a na końcu egzekwuje gwarancję
twardego wyjścia.

## Wyzwalanie zamykania {#triggering-shutdown}

| Źródło                     | Efekt                                                               |
| -------------------------- | ------------------------------------------------------------------- |
| `await app.stop()`         | Programowe; powód = `ShutdownReason.Manual`                         |
| `SIGTERM`                  | Standardowe zatrzymanie przez orkiestrator; powód = `SIGTERM`       |
| `SIGINT`                   | Ctrl-C; powód = `SIGINT`                                            |
| `SIGHUP`                   | Przeładowanie; powód = `SIGHUP`                                     |
| Nieobsłużony wyjątek       | powód = `UncaughtException`                                         |
| Nieobsłużone odrzucenie    | powód = `UnhandledRejection`                                        |

Powody (z wyliczenia `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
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
handlerów zadań zamykania oraz zdarzenia `ShutdownComplete`. Pozostałe warianty
powodu (`SIGTERM`, `Maintenance`, …) pochodzą ze ścieżki sygnałowej lub programowej,
która wywołuje wewnętrzny punkt wejścia `shutdown(reason)`, a nie z pola
`reason` w `stop()`.

## Drenaż pracy Netron {#draining-netron-work}

Przed usunięciem providerów bramka przychodząca odrzuca nowe wywołania, odczyty/zapisy właściwości oraz zadania Netron błędem `SHUTTING_DOWN`. Prace już przyjęte do realizacji pozostają zliczane do momentu zapisania ich wyniku lub błędu w warstwie transportowej. Drenaż ma określony limit czasu; nie może zagwarantować ukończenia operacji trwającej dłużej niż samo zamykanie.

Jeśli połączenie zostanie utracone wcześniej, oczekujący wywołujący otrzymują `TransportLostError` z identyfikatorem pakietu zamiast czekania na przekroczenie czasu żądania. Utracona odpowiedź nie ujawnia, czy mutacja została zatwierdzona. Netron nie ponawia jej automatycznie. Uzgodnij stan po identyfikatorze operacji lub aktualnym stanie i ponawiaj wyłącznie zgodnie z kontraktem idempotentności zdefiniowanym przez aplikację.

Zatrzymanie Netron anuluje również niedokończone uzgodnienia połączenia oraz timery ponownego łączenia. Długotrwałe strumienie i subskrypcje zdarzeń należą do swojego pierwotnego połączenia i muszą zostać otwarte ponownie w sposób jawny; użyj trwałego dziennika lub wzorca outbox, gdy komunikaty muszą przetrwać rozłączenie.

## Własne zadania zamykania {#custom-shutdown-tasks}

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

`ShutdownPriority` to wyliczenie liczbowe (mniejsza wartość = wcześniejsze wykonanie):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Ukończenie i terminy wykonania {#completion-and-deadlines}

Handler zamykania, który odrzuci obietnicę, zakończył działanie. Jeśli nie jest krytyczny,
Titan rejestruje jego niepowodzenie i kontynuuje porządkowanie zasobów. Handler, którego
limit czasu wygasł, może nadal zapisywać dane lub korzystać z zależności. Taki wynik oznacza
niepełne zamknięcie, nawet gdy `critical` ma wartość false: kolejne zadania i fazy zwalniania
zasobów nie uruchamiają się, a proces zamykania zostaje odrzucony błędem `LifecycleTimeoutError`.
Samodzielny kontroler kończy działanie z niezerowym kodem wyjścia. Fazy zakończone niepowodzeniem
nie emitują `phase-finish`.

Przyjęte już zadania równoległe są oczekiwane w ramach budżetu czasowego fazy. Błędy
krytyczne zachowują swoje przyczyny; wielokrotne błędy są agregowane. Application
korzysta z tego samego wyniku kontrolera, bez drugiego timera ani wnioskowania na podstawie
zdarzeń telemetrycznych. Wywołujący otrzymują ten sam kontrakt ukończenia niezależnie od tego,
czy używają samodzielnego kontrolera, czy zadań zamykania Application.

Limit czasu nie może przerwać wykonania dowolnego kodu JavaScript ani cofnąć zdalnego zapisu.
Hosty osadzone muszą traktować niepełne zamknięcie jako awarię i unikać ponownego użycia
lub zwalniania zasobów, do których niedokończona praca może nadal uzyskiwać dostęp. Jawna
polityka wymuszonego zatrzymania jest oddzielona od kontrolowanego ukończenia. Nie ponawiaj
efektu biznesowego, który przekroczył limit czasu, bez potwierdzenia od odbiorcy lub
kontraktu idempotentności.

## Gwarancja twardego wyjścia {#the-hard-exit-guarantee}

Koordynator uruchamia timer nadzorujący dla całego procesu zamykania:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Jeśli timer zadziała przed zakończeniem zamykania, proces kończy działanie
z niezerowym kodem wyjścia. Wadliwie działający handler nie może utrzymywać
procesu przy życiu w nieskończoność.

> **Dlaczego to ma znaczenie.** Pojedyncze `await db.disconnect()`, które
> zawiesza się z powodu półotwartego połączenia, może zakleszczyć cały proces.
> Na produkcji oznacza to zatrzymanie pętli restartów orkiestratora; wdrożenie
> wisi; dyżurny inżynier dostaje alert. Twarde wyjście jest zdecydowanie
> lepsze: wymuszone zakończenie pozwala na odzyskanie sprawności, podczas gdy
> bezterminowe zawieszenie — nie.

## Wyłączanie automatycznego podpinania sygnałów {#disabling-auto-binding}

Jeśli osadzasz Titan wewnątrz większego procesu Node.js (środowisko testowe,
inny framework, renderer Electrona), ustaw `disableGracefulShutdown: true`.
Titan nie podepnie handlerów sygnałów; sam wywołujesz `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Obserwowalność {#observability}

Koordynator zamykania emituje następujące zdarzenia przez magistralę zdarzeń
Application:

| Zdarzenie                               | Dane (payload)                                |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Czasy wykonania poszczególnych faz przechodzą przez `ApplicationEvent.LifecyclePhaseEvent`
(`LifecyclePhaseEvent` z polami `phase`, `kind` oraz polami czasowymi), co stanowi
właściwe miejsce na histogramy czasu trwania. Zasubskrybuj na produkcji, aby
rejestrować wyniki zamykania:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Antywzorce {#anti-patterns}

- **Długotrwałe operacje poza `onStop`/`onDestroy`.** Wszystko, co
  wymaga posprzątania przy zamykaniu, powinno zostać podpięte przez interfejsy
  cyklu życia, a nie uruchamiane za pomocą `setTimeout`.
- **Przechwytywanie błędów w zadaniach zamykania i kontynuowanie pracy.** Zadanie,
  które zawiodło, powinno zgłosić błąd (pozwalając koordynatorowi przejść dalej
  lub eskalować), a nie po cichu go połykać. Koordynator sam izoluje awarie.
- **Uruchamianie nowej pracy asynchronicznej podczas zamykania.** Framework nie
  może czekać na obietnice, których nie zwracasz. Jeśli użyjesz `setTimeout`
  podczas zamykania, zostanie ono przerwane przy twardym wyjściu.
- **Długi blokujący kod synchroniczny.** Koordynator może nałożyć limit czasu
  wyłącznie na pracę asynchroniczną. 30-sekundowa synchroniczna pętla CPU nie
  zostanie przerwana.
