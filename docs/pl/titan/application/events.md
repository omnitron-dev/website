---
sidebar_position: 5
id: "pl/titan/application/events"
slug: "/pl/docs/titan/application/events"
title: "Zdarzenia aplikacji"
description: "Magistrala zdarzeń frameworka — co jest emitowane, co subskrybować, a co ignorować."
locale: "pl"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# Zdarzenia aplikacji {#application-events}

Jądro emituje typowany zestaw zdarzeń przez magistralę zdarzeń `Application`. Subskrybuj je, gdy potrzebujesz obserwować zachowanie frameworka lub instrumentować środowisko uruchomieniowe.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

Metody `on`, `once` i `off` są otypowane wartościami wyliczenia `ApplicationEvent` (natomiast `emit` i `emitAsync` akceptują `ApplicationEvent | string`). Handlery otrzymują `(data, meta?)`, gdzie `meta` zawiera metadane zdarzenia. Wartości zwracane przez handlery są ignorowane.

## Zdarzenia emitowane przez framework {#framework-emitted-events}

| Enum                                   | Wartość tekstowa           | Ładunek (emitowany przez jądro)                                        |
| -------------------------------------- | -------------------------- | ---------------------------------------------------------------------- |
| `ApplicationEvent.Starting`            | `'starting'`               | _(brak)_                                                               |
| `ApplicationEvent.Started`             | `'started'`                | _(brak)_                                                               |
| `ApplicationEvent.Stopping`            | `'stopping'`               | _(brak)_                                                               |
| `ApplicationEvent.Stopped`             | `'stopped'`                | _(brak)_                                                               |
| `ApplicationEvent.Error`               | `'error'`                  | surowy obiekt `Error` (lub `{ error }` z magistrali)                   |
| `ApplicationEvent.ModuleRegistered`    | `'module:registered'`      | `{ module }`                                                           |
| `ApplicationEvent.ModuleStarted`       | `'module:started'`         | `{ module }`                                                           |
| `ApplicationEvent.ModuleStopped`       | `'module:stopped'`         | `{ module }`                                                           |
| `ApplicationEvent.ConfigChanged`       | `'config:changed'`         | `{ config }` (pełna rekonfiguracja) lub `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`         | `'health:check'`           | _(zarezerwowane; nieemitowane przez samo jądro)_                       |
| `ApplicationEvent.Signal`              | `'signal'`                 | `{ signal }`                                                           |
| `ApplicationEvent.UncaughtException`   | `'uncaughtException'`      | `{ error }` (lub `{ error, recovered: true }`)                         |
| `ApplicationEvent.UnhandledRejection`  | `'unhandledRejection'`     | `{ reason, promise }`                                                  |
| `ApplicationEvent.StateSave`           | `'state:save'`             | _(brak)_                                                               |
| `ApplicationEvent.ShutdownStart`       | `'shutdown:start'`         | `{ reason, details }`                                                  |
| `ApplicationEvent.ShutdownComplete`    | `'shutdown:complete'`      | `{ reason, success }`                                                  |
| `ApplicationEvent.ShutdownError`       | `'shutdown:error'`         | `{ reason, error }`                                                    |
| `ApplicationEvent.ShutdownTaskComplete`| `'shutdown:task:complete'` | `{ task }`                                                             |
| `ApplicationEvent.ShutdownTaskError`   | `'shutdown:task:error'`    | `{ task, error }`                                                      |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`        | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)        |
| `ApplicationEvent.ProcessExit`         | `'process:exit'`           | `{ code }`                                                             |
| `ApplicationEvent.Custom`              | `'custom'`                 | zależy od emitera                                                      |

Pełne wyliczenie jest eksportowane jako `ApplicationEvent` z `@omnitron-dev/titan/application` lub przez główny plik eksportujący (root barrel).

## Typowane handlery {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Typ danych odpowiada temu, co jądro faktycznie emituje dla danego zdarzenia; dokładny kształt pól może ulegać zmianom między wydaniami pomniejszymi (minor), dlatego handlery odczytujące głęboko zagnieżdżone pola powinny być napisane defensywnie (z użyciem operatora optional chaining).

## Zdarzenia niestandardowe {#custom-events}

Moduły mogą emitować własne ładunki w zdarzeniu `ApplicationEvent.Custom` (lub rzutować własną tekstową nazwę zdarzenia na typ `ApplicationEvent` podczas subskrypcji, ponieważ `on` / `once` / `off` zawężają typ parametru do `ApplicationEvent`, podczas gdy `emit` / `emitAsync` akceptują `ApplicationEvent | string`):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Używaj oszczędnie. Do zdarzeń domenowych między serwisami lepiej wybrać moduł [`titan-events`](../modules/events) — zapewnia on walidację schematów, planowane dostarczanie oraz strukturalną kompozycję handlerów. Magistrala zdarzeń aplikacji służy do sygnalizacji *na poziomie frameworka* i lekkich powiadomień ad-hoc, a nie do przepływów biznesowych.

## Typowe subskrypcje {#common-subscriptions}

### Czas uruchamiania {#boot-timing}

Zdarzenie `Started` nie niesie żadnego ładunku — odczytaj `app.uptime` (ms od uruchomienia) w momencie jego wywołania:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Sygnały awarii {#crash-signals}

Zdarzenie `Error` dostarcza surowy obiekt `Error` (wewnątrzprocesowa magistrala zdarzeń może opakować go jako `{ error }` — pisz kod defensywnie):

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

### Rejestrowanie zamykania aplikacji {#shutdown-bookkeeping}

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

- Zdarzenia frameworka dla tej samej fazy są wywoływane w kolejności zależności (tak samo jak same hooki).
- Zdarzenia emitowane z wnętrza handlera trafiają do kolejki; są uruchamiane po zakończeniu bieżącego handlera.
- `emit` **nie** oczekuje na zakończenie handlerów (`await`). Do synchronicznej koordynacji użyj hooków cyklu życia.

## Antywzorce {#anti-patterns}

- **Mutowanie stanu aplikacji z poziomu handlerów.** Handlery są obserwatorami. Jeśli zdarza Ci się uruchamiać lub zatrzymywać dostawców (providers) z wnętrza handlera, prawdopodobnie potrzebujesz hooka cyklu życia.
- **Długotrwałe operacje asynchroniczne w handlerach.** Magistrala nie czeka na zakończenie handlerów. Handler `async` wykonujący ciężką pracę uruchomi się, ale magistrala zdarzeń nie opóźni dla niego kolejnych zdarzeń. Do długich zadań użyj zaplanowanego zadania (scheduled job) i wyzwalaj je z handlera.
- **Traktowanie zdarzeń użytkownika jako warstwy transportu.** Magistrala zdarzeń aplikacji działa wewnątrz procesu i nie daje gwarancji dostarczenia. Do zdarzeń międzyprocesowych użyj `titan-events` przez Redis lub modułu powiadomień.

Strona [Definiowanie modułów](../modules-system/defining-modules.md) wyjaśnia, gdzie rejestrować dostawców emitujących i obsługujących zdarzenia.
