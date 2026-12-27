---
sidebar_position: 5
id: "pl/titan/application/events"
slug: "/pl/docs/titan/application/events"
title: "Zdarzenia aplikacji"
description: "Magistrala zdarzeń frameworka — co jest emitowane, co subskrybować, a co ignorować."
locale: "pl"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# Zdarzenia aplikacji {#application-events}

Jądro emituje typowany zestaw zdarzeń przez magistralę zdarzeń `Application`. Subskrybuj je, gdy potrzebujesz obserwować zachowanie frameworka lub instrumentować środowisko uruchomieniowe.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` przyjmuje typowaną wartość typu wyliczeniowego `ApplicationEvent` (lub ciąg znaków dla zdarzeń niestandardowych). Handlery otrzymują `(data, meta?)`, gdzie `meta` zawiera metadane zdarzenia. Wartości zwracane przez handlery są ignorowane.

## Zdarzenia emitowane przez framework {#framework-emitted-events}

| Enum                                    | Wartość tekstowa           | Payload (emitowany przez jądro)                                   |
| --------------------------------------- | -------------------------- | ----------------------------------------------------------------- |
| `ApplicationEvent.Starting`             | `'starting'`               | _(brak)_                                                          |
| `ApplicationEvent.Started`              | `'started'`                | _(brak)_                                                          |
| `ApplicationEvent.Stopping`             | `'stopping'`               | _(brak)_                                                          |
| `ApplicationEvent.Stopped`              | `'stopped'`                | _(brak)_                                                          |
| `ApplicationEvent.Error`                | `'error'`                  | surowy obiekt `Error` (lub `{ error }` z magistrali)              |
| `ApplicationEvent.ModuleRegistered`     | `'module:registered'`      | `{ module }`                                                      |
| `ApplicationEvent.ModuleStarted`        | `'module:started'`         | `{ module }`                                                      |
| `ApplicationEvent.ModuleStopped`        | `'module:stopped'`         | `{ module }`                                                      |
| `ApplicationEvent.ConfigChanged`        | `'config:changed'`         | `{ config }` (pełna rekonfiguracja) lub `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`          | `'health:check'`           | _(zarezerwowane; nie jest emitowane przez samo jądro)_            |
| `ApplicationEvent.Signal`               | `'signal'`                 | `{ signal }`                                                      |
| `ApplicationEvent.UncaughtException`    | `'uncaughtException'`      | `{ error }` (lub `{ error, recovered: true }`)                   |
| `ApplicationEvent.UnhandledRejection`   | `'unhandledRejection'`     | `{ reason, promise }`                                             |
| `ApplicationEvent.StateSave`            | `'state:save'`             | _(brak)_                                                          |
| `ApplicationEvent.ShutdownStart`        | `'shutdown:start'`         | `{ reason, details }`                                             |
| `ApplicationEvent.ShutdownComplete`     | `'shutdown:complete'`      | `{ reason, success }`                                             |
| `ApplicationEvent.ShutdownError`        | `'shutdown:error'`         | `{ reason, error }`                                               |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                                                        |
| `ApplicationEvent.ShutdownTaskError`    | `'shutdown:task:error'`    | `{ task, error }`                                                 |
| `ApplicationEvent.LifecyclePhaseEvent`  | `'lifecycle:phase'`        | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)   |
| `ApplicationEvent.ProcessExit`          | `'process:exit'`           | `{ code }`                                                        |
| `ApplicationEvent.Custom`               | `'custom'`                 | zależy od emitera                                                 |

Pełny typ wyliczeniowy jest eksportowany jako `ApplicationEvent` z `@omnitron-dev/titan/application` lub przez główny plik eksportowy (root barrel).

## Typowane handlery {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

Typ danych odpowiada temu, co jądro faktycznie emituje dla danego zdarzenia; dokładna struktura pól może ulegać zmianom między wersjami minor, więc handlery odczytujące zagnieżdżone pola powinny być napisane defensywnie (używaj operatora optional chaining).

## Zdarzenia niestandardowe {#custom-events}

Moduły mogą emitować i subskrybować własne zdarzenia. Nazwa zdarzenia jest dowolnym ciągiem znaków, a typ payloadu określa emiter.

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

Stosuj je oszczędnie. Do zdarzeń domenowych między serwisami preferuj moduł [`titan-events`](../modules/events) — zapewnia on walidację schematów, planowane dostarczanie i strukturalną kompozycję handlerów. Magistrala zdarzeń aplikacji służy do sygnalizacji *na poziomie frameworka* oraz lekkich powiadomień ad-hoc, a nie do przepływów biznesowych.

## Typowe subskrypcje {#common-subscriptions}

### Pomiar czasu uruchamiania {#boot-timing}

Zdarzenie `Started` nie niesie żadnego payloadu — odczytaj `app.uptime` (ms od uruchomienia) w momencie jego wywołania:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Sygnały awarii {#crash-signals}

Zdarzenie `Error` dostarcza surowy obiekt `Error` (wewnątrzprocesowa magistrala zdarzeń może opakować go w `{ error }` — obsługuj oba warianty):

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
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Gwarancje kolejności zdarzeń {#event-ordering-guarantees}

- Zdarzenia frameworka dla tej samej fazy są wywoływane w kolejności zależności (tak samo jak same hooki).
- Zdarzenia emitowane z wnętrza handlera trafiają do kolejki; uruchamiają się po zakończeniu bieżącego handlera.
- `emit` **nie** oczekuje na zakończenie handlerów (`await`). Do synchronicznej koordynacji użyj zamiast tego hooków cyklu życia.

## Antywzorce {#anti-patterns}

- **Mutowanie stanu aplikacji z poziomu handlerów.** Handlery pełnią rolę obserwatorów. Jeśli z poziomu handlera uruchamiasz lub zatrzymujesz providery, prawdopodobnie potrzebujesz hooka cyklu życia.
- **Długotrwałe operacje asynchroniczne w handlerach.** Handlery nie są oczekiwane (`await`). Handler `async` wykonujący ciężkie zadania uruchomi się, ale magistrala zdarzeń nie opóźni dla niego kolejnych zdarzeń. Do długich zadań użyj zaplanowanego zadania (scheduled job) i wyzwalaj je z handlera.
- **Traktowanie zdarzeń użytkownika jako warstwy transportowej.** Magistrala zdarzeń aplikacji działa wewnątrz procesu i nie daje gwarancji dostarczenia. Do zdarzeń międzyprocesowych użyj `titan-events` nad Redisem lub modułu powiadomień.

Sekcja [Definiowanie modułów](../modules-system/defining-modules.md) wyjaśnia, gdzie rejestrować providery emitujące i obsługujące zdarzenia.
