---
sidebar_position: 5
id: "de/titan/application/events"
slug: "/de/docs/titan/application/events"
title: "Anwendungs-Events"
description: "Der Event-Bus des Frameworks — was ausgelöst wird, was Sie abonnieren sollten und was Sie ignorieren können."
locale: "de"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# Anwendungs-Events {#application-events}

Der Kernel sendet eine typisierte Menge von Events über den Event-Bus von `Application`. Abonnieren Sie diese, wenn Sie das Verhalten des Frameworks beobachten oder die Runtime instrumentieren müssen.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` und `off` sind auf Enum-Werte von `ApplicationEvent` typisiert (während `emit` und `emitAsync` `ApplicationEvent | string` akzeptieren). Handler erhalten `(data, meta?)`, wobei `meta` Event-Metadaten enthält. Rückgabewerte von Handlern werden ignoriert.

## Vom Framework ausgelöste Events {#framework-emitted-events}

| Enum                                    | String-Wert                | Payload (wie vom Kernel ausgelöst)               |
| --------------------------------------- | -------------------------- | ------------------------------------------------ |
| `ApplicationEvent.Starting`             | `'starting'`               | _(keiner)_                                       |
| `ApplicationEvent.Started`              | `'started'`                | _(keiner)_                                       |
| `ApplicationEvent.Stopping`             | `'stopping'`               | _(keiner)_                                       |
| `ApplicationEvent.Stopped`              | `'stopped'`                | _(keiner)_                                       |
| `ApplicationEvent.Error`                | `'error'`                  | der rohe `Error` (oder `{ error }` vom Bus)      |
| `ApplicationEvent.ModuleRegistered`     | `'module:registered'`      | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`        | `'module:started'`         | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`        | `'module:stopped'`         | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`        | `'config:changed'`         | `{ config }` (vollständige Neukonfiguration) oder `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`          | `'health:check'`           | _(reserviert; wird nicht vom Kernel selbst ausgelöst)_ |
| `ApplicationEvent.Signal`               | `'signal'`                 | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException`    | `'uncaughtException'`      | `{ error }` (oder `{ error, recovered: true }`)  |
| `ApplicationEvent.UnhandledRejection`   | `'unhandledRejection'`     | `{ reason, promise }` (oder `{ reason, promise, recovered: true }` bei wiederhergestellten operativen Rejections) |
| `ApplicationEvent.StateSave`            | `'state:save'`             | _(keiner)_                                       |
| `ApplicationEvent.ShutdownStart`        | `'shutdown:start'`         | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete`     | `'shutdown:complete'`      | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`        | `'shutdown:error'`         | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                                       |
| `ApplicationEvent.ShutdownTaskError`    | `'shutdown:task:error'`    | `{ task, error }`                                |
| `ApplicationEvent.LifecyclePhaseEvent`  | `'lifecycle:phase'`        | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`          | `'process:exit'`           | `{ code }`                                       |
| `ApplicationEvent.Custom`               | `'custom'`                 | abhängig vom Sender                              |

Das vollständige Enum wird als `ApplicationEvent` aus `@omnitron-dev/titan/application` oder über das Root-Barrel exportiert.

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

Der Datentyp entspricht dem, was der Kernel tatsächlich für dieses Event auslöst. Die exakte Feldstruktur kann sich zwischen Minor-Versionen ändern, daher sollten Handler, die tief verschachtelte Felder lesen, defensiv programmiert sein (verwenden Sie Optional Chaining).

## Benutzerdefinierte Events {#custom-events}

Module können benutzerdefinierte Payloads über `ApplicationEvent.Custom` auslösen (oder beim Abonnieren einen benutzerdefinierten String-Event-Namen zu `ApplicationEvent` casten, da `on` / `once` / `off` ihren Parametertyp auf `ApplicationEvent` einschränken, während `emit` / `emitAsync` `ApplicationEvent | string` akzeptieren):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Verwenden Sie dies sparsam. Bevorzugen Sie für Domain-Events zwischen Services das Modul [`titan-events`](../modules/events) — es bietet Ihnen Schema-Validierung, zeitgesteuerte Zustellung und strukturierte Handler-Komposition. Der Anwendungs-Event-Bus ist für Signalisierung auf *Framework-Ebene* und leichtgewichtige Ad-hoc-Benachrichtigungen gedacht, nicht für Geschäftsprozesse.

## Häufige Abonnements {#common-subscriptions}

### Boot-Timing {#boot-timing}

`Started` enthält keinen Payload — lesen Sie `app.uptime` (ms seit dem Start) in dem Moment aus, in dem es ausgelöst wird:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Absturzsignale {#crash-signals}

`Error` liefert den rohen `Error` (der In-Process-Event-Bus kann ihn als `{ error }` verpacken — gehen Sie defensiv vor):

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

### Protokollierung des Shutdowns {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Garantien zur Event-Reihenfolge {#event-ordering-guarantees}

- Framework-Events für dieselbe Phase werden in Abhängigkeitsreihenfolge ausgelöst (genauso wie die Hooks selbst).
- Events, die innerhalb eines Handlers ausgelöst werden, werden **synchron und reentrant** zugestellt (es gibt keine interne Warteschlange — Listener für das verschachtelte Event werden sofort ausgeführt, bevor `emit()` an den äußeren Handler zurückkehrt).
- `emit` wartet **nicht** auf Handler (`await`). Verwenden Sie für eine synchrone Koordination stattdessen die Lifecycle-Hooks.

## Anti-Patterns {#anti-patterns}

- **Ändern des Anwendungszustands aus Handlern heraus.** Handler sind reine Beobachter. Wenn Sie dabei sind, Provider aus einem Handler heraus zu starten oder zu stoppen, suchen Sie wahrscheinlich nach einem Lifecycle-Hook.
- **Langlaufende asynchrone Aufgaben in Handlern.** Auf Handler wird nicht gewartet. Ein `async`-Handler mit rechenintensiver Arbeit wird zwar ausgeführt, aber der Event-Bus verzögert nachfolgende Events dafür nicht. Verwenden Sie für zeitaufwendige Aufgaben einen geplanten Job und lösen Sie diesen vom Handler aus.
- **Behandlung von Benutzer-Events als Transportmechanismus.** Der Anwendungs-Event-Bus arbeitet In-Process und bietet keine Zustellungsgarantien. Verwenden Sie für prozessübergreifende Events `titan-events` über Redis oder das Benachrichtigungsmodul.

[Module definieren](../modules-system/defining-modules.md) erklärt, wo die Provider registriert werden, die Events auslösen und verarbeiten.
