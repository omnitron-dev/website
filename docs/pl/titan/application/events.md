---
sidebar_position: 5
id: "pl/titan/application/events"
slug: "/pl/docs/titan/application/events"
title: "Zdarzenia aplikacji"
description: "Magistrala zdarzeń frameworka — co jest emitowane, co subskrybować, a co ignorować."
locale: "pl"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# Zdarzenia aplikacji {#application-events}

Jądro emituje typowany zestaw zdarzeń przez magistralę zdarzeń `Application`.
Subskrybuj je, gdy potrzebujesz obserwować zachowanie frameworka lub
monitorować środowisko uruchomieniowe.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

Metody `on`, `once` i `off` są typowane do wartości typu wyliczeniowego
`ApplicationEvent` (natomiast `emit` oraz `emitAsync` akceptują
`ApplicationEvent | string`). Procedury obsługi otrzymują `(data, meta?)`,
gdzie `meta` zawiera metadane zdarzenia. Wartości zwracane przez procedury
obsługi są ignorowane.

## Zdarzenia emitowane przez framework {#framework-emitted-events}

| Typ wyliczeniowy                  | Wartość tekstowa         | Ładunek (emitowany przez jądro)                  |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(brak)_                                         |
| `ApplicationEvent.Started`        | `'started'`              | _(brak)_                                         |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(brak)_                                         |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(brak)_                                         |
| `ApplicationEvent.Error`          | `'error'`                | surowy obiekt `Error` (lub `{ error }` z magistrali) |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (pełna rekonfiguracja) lub `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(zarezerwowane; nieemitowane przez samo jądro)_ |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (lub `{ error, recovered: true }`)    |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }` (lub `{ reason, promise, recovered: true }` dla odzyskanych odrzuceń operacyjnych) |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(brak)_                                         |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | zależy od emitera                                |

Pełny typ wyliczeniowy jest eksportowany jako `ApplicationEvent` z
`@omnitron-dev/titan/application` lub przez główny moduł eksportowy.

## Typowane procedury obsługi {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Typ danych odpowiada temu, co jądro rzeczywiście emituje dla danego
zdarzenia; dokładna struktura pól może ulec zmianie między wersjami
podrzędnymi, dlatego procedury obsługi odczytujące zagnieżdżone pola
powinny być defensywne (należy używać operatora opcjonalnego łańcuchowania).

## Zdarzenia niestandardowe {#custom-events}

Moduły mogą emitować niestandardowe ładunki w ramach `ApplicationEvent.Custom`
(lub rzutować własną tekstową nazwę zdarzenia na `ApplicationEvent` podczas
subskrypcji, ponieważ `on` / `once` / `off` ograniczają typ parametru do
`ApplicationEvent`, podczas gdy `emit` / `emitAsync` akceptują
`ApplicationEvent | string`):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Używaj oszczędnie. Do zdarzeń domenowych między serwisami preferuj moduł
[`titan-events`](../modules/events) — zapewnia on walidację schematów,
zaplanowane dostarczanie oraz strukturalną kompozycję procedur obsługi.
Magistrala zdarzeń aplikacji służy do sygnalizacji *na poziomie frameworka*
oraz doraźnych, lekkich powiadomień, a nie do przepływów biznesowych.

## Typowe subskrypcje {#common-subscriptions}

### Czas uruchamiania {#boot-timing}

`Started` nie niesie żadnego ładunku — odczytaj `app.uptime` (ms od
uruchomienia) w momencie jego wywołania:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Sygnały awarii {#crash-signals}

`Error` dostarcza surowy obiekt `Error` (wewnątrzprocesowa magistrala
zdarzeń może opakować go jako `{ error }` — pisz kod defensywnie):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Audyt zmian konfiguracji {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Rejestrowanie zamykania {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Gwarancje kolejności zdarzeń {#event-ordering-guarantees}

- Zdarzenia frameworka dla tej samej fazy są wywoływane w kolejności
  zależności (takiej samej jak same hooki).
- Zdarzenia emitowane z wnętrza procedury obsługi są rozsyłane
  **synchronicznie i wielowejściowo (re-entrant)** (nie ma wewnętrznej
  kolejki — nasłuchiwacze zagnieżdżonego zdarzenia uruchamiają się
  natychmiast, zanim `emit()` powróci do zewnętrznej procedury obsługi).
- `emit` **nie** oczekuje na procedury obsługi. Aby uzyskać synchroniczną
  koordynację, użyj zamiast tego hooków cyklu życia.

## Antywzorce {#anti-patterns}

- **Mutowanie stanu aplikacji z poziomu procedur obsługi.** Procedury
  obsługi są obserwatorami. Jeśli zdarza Ci się uruchamiać lub zatrzymywać
  dostawców z wnętrza procedury obsługi, prawdopodobnie potrzebujesz
  hooka cyklu życia.
- **Długotrwałe operacje asynchroniczne w procedurach obsługi.** Procedury
  obsługi nie są oczekiwane. Procedura `async` wykonująca ciężką pracę
  uruchomi się, ale magistrala zdarzeń nie opóźni dla niej kolejnych
  zdarzeń. Do długotrwałych zadań użyj zaplanowanego zadania i wyzwalaj je
  z procedury obsługi.
- **Traktowanie zdarzeń użytkownika jako warstwy transportowej.** Magistrala
  zdarzeń aplikacji działa wewnątrz jednego procesu i nie daje gwarancji
  dostarczenia. Do zdarzeń międzyprocesowych użyj `titan-events` przez
  redis lub modułu powiadomień.

[Definiowanie modułów](../modules-system/defining-modules.md) wyjaśnia, gdzie rejestrować dostawców emitujących i obsługujących zdarzenia.
