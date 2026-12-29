---
sidebar_position: 5
id: "de/titan/application/events"
slug: "/de/docs/titan/application/events"
title: "Anwendungsereignisse"
description: "Der Event-Bus des Frameworks – welche Ereignisse ausgelöst werden, was Sie abonnieren sollten und was Sie ignorieren können."
locale: "de"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# Anwendungsereignisse {#application-events}

Der Kernel emittiert eine typisierte Menge von Ereignissen über den Event-Bus von `Application`. Abonnieren Sie diese, wenn Sie das Framework-Verhalten beobachten oder die Runtime instrumentieren müssen.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` und `off` sind auf Werte des Enums `ApplicationEvent` typisiert (während
`emit` und `emitAsync` `ApplicationEvent | string` akzeptieren). Handler erhalten
`(data, meta?)`, wobei `meta` die Ereignis-Metadaten enthält. Rückgabewerte von Handlern werden
ignoriert.

## Vom Framework emittierte Ereignisse {#framework-emitted-events}

| Enum                              | String-Wert              | Payload (wie vom Kernel emittiert)               |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(keiner)_                                       |
| `ApplicationEvent.Started`        | `'started'`              | _(keiner)_                                       |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(keiner)_                                       |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(keiner)_                                       |
| `ApplicationEvent.Error`          | `'error'`                | das unverarbeitete `Error`-Objekt (oder `{ error }` vom Bus) |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (vollständige Neukonfiguration) oder `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(reserviert; wird nicht vom Kernel selbst emittiert)_ |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (oder `{ error, recovered: true }`) |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`                          |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(keiner)_                                       |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | abhängig vom Emittenten                          |

Das vollständige Enum wird als `ApplicationEvent` aus
`@omnitron-dev/titan/application` oder über das Root-Barrel exportiert.

## Typisierte Handler {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Der Datentyp entspricht dem, was der Kernel tatsächlich für dieses Ereignis emittiert;
die exakten Feldstrukturen können sich zwischen Minor-Versionen ändern, daher sollten Handler,
die tief verschachtelte Felder lesen, defensiv implementiert sein (verwenden Sie Optional Chaining).

## Benutzerdefinierte Ereignisse {#custom-events}

Module können benutzerdefinierte Payloads über `ApplicationEvent.Custom` emittieren (oder beim Abonnieren einen eigenen
String-Ereignisnamen nach `ApplicationEvent` casten, da `on` / `once` /
`off` ihren Parametertyp auf `ApplicationEvent` einschränken, während `emit` /
`emitAsync` `ApplicationEvent | string` akzeptieren):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Verwenden Sie dies sparsam. Für Domain-Events zwischen Services sollten Sie das Modul
[`titan-events`](../modules/events) bevorzugen – es bietet Ihnen Schema-Validierung,
zeitgesteuerte Zustellung und strukturierte Handler-Komposition.
Der Anwendungs-Event-Bus ist für Signalisierung auf *Framework-Ebene* und
leichte Ad-hoc-Benachrichtigungen gedacht, nicht für Geschäftsabläufe.

## Häufige Abonnements {#common-subscriptions}

### Boot-Timing {#boot-timing}

`Started` enthält keinen Payload – lesen Sie `app.uptime` (ms seit Start) in dem
Moment aus, in dem es ausgelöst wird:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Absturzsignale {#crash-signals}

`Error` liefert das unverarbeitete `Error`-Objekt (der In-Process-Event-Bus verpackt es unter Umständen
als `{ error }` – gehen Sie defensiv vor):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Audit von Konfigurationsänderungen {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Shutdown-Protokollierung {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Garantien zur Ereignisreihenfolge {#event-ordering-guarantees}

- Framework-Ereignisse für dieselbe Phase werden in Abhängigkeitsreihenfolge ausgelöst
  (genau wie die Hooks selbst).
- Ereignisse, die innerhalb eines Handlers emittiert werden, landen in einer Warteschlange; sie werden ausgeführt,
  nachdem der aktuelle Handler zurückkehrt.
- `emit` wartet **nicht** auf Handler (`await`). Verwenden Sie für synchrone Koordination
  stattdessen die Lifecycle-Hooks.

## Anti-Patterns {#anti-patterns}

- **Ändern des Anwendungszustands aus Handlern heraus.** Handler sind
  Beobachter. Wenn Sie dabei sind, Provider aus einem Handler heraus zu starten oder zu stoppen,
  suchen Sie wahrscheinlich nach einem Lifecycle-Hook.
- **Langlaufende asynchrone Aufgaben in Handlern.** Auf Handler wird nicht
  gewartet. Ein `async`-Handler, der aufwendige Arbeit verrichtet, wird zwar ausgeführt, aber
  der Event-Bus verzögert dafür keine nachfolgenden Ereignisse. Verwenden Sie für langlaufende
  Aufgaben einen geplanten Job und lösen Sie diesen aus dem Handler heraus aus.
- **Benutzerereignisse als Transportmedium behandeln.** Der Anwendungs-Event-Bus
  arbeitet In-Process und bietet keine Zustellgarantien. Für
  prozessübergreifende Ereignisse verwenden Sie `titan-events` über Redis oder das
  Notifications-Modul.

[Module definieren](../modules-system/defining-modules.md) erklärt, wo die Provider registriert werden, die Ereignisse emittieren und verarbeiten.
