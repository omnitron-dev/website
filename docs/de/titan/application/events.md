---
sidebar_position: 5
id: "de/titan/application/events"
slug: "/de/docs/titan/application/events"
title: "Anwendungsereignisse"
description: "Der Event-Bus des Frameworks – was ausgelöst wird, was Sie abonnieren sollten und was Sie ignorieren können."
locale: "de"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# Anwendungsereignisse {#application-events}

Der Kernel sendet über den `Application`-Event-Bus eine typisierte Reihe von
Events. Abonnieren Sie diese, wenn Sie das Framework-Verhalten beobachten oder
die Runtime instrumentieren müssen.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` akzeptiert einen typisierten `ApplicationEvent`-Enum-Wert (oder einen String für
benutzerdefinierte Events). Handler erhalten `(data, meta?)`, wobei `meta`
Event-Metadaten enthält. Rückgabewerte von Handlern werden ignoriert.

## Vom Framework ausgelöste Events {#framework-emitted-events}

| Enum                                      | String-Wert                | Payload (wie vom Kernel ausgelöst)                                               |
| ----------------------------------------- | -------------------------- | -------------------------------------------------------------------------------- |
| `ApplicationEvent.Starting`               | `'starting'`               | _(keine)_                                                                        |
| `ApplicationEvent.Started`                | `'started'`                | _(keine)_                                                                        |
| `ApplicationEvent.Stopping`               | `'stopping'`               | _(keine)_                                                                        |
| `ApplicationEvent.Stopped`                | `'stopped'`                | _(keine)_                                                                        |
| `ApplicationEvent.Error`                  | `'error'`                  | das rohe `Error`-Objekt (oder `{ error }` vom Bus)                               |
| `ApplicationEvent.ModuleRegistered`       | `'module:registered'`      | `{ module }`                                                                     |
| `ApplicationEvent.ModuleStarted`          | `'module:started'`         | `{ module }`                                                                     |
| `ApplicationEvent.ModuleStopped`          | `'module:stopped'`         | `{ module }`                                                                     |
| `ApplicationEvent.ConfigChanged`          | `'config:changed'`         | `{ config }` (vollständige Neukonfiguration) oder `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`            | `'health:check'`           | _(reserviert; wird vom Kernel selbst nicht ausgelöst)_                           |
| `ApplicationEvent.Signal`                 | `'signal'`                 | `{ signal }`                                                                     |
| `ApplicationEvent.UncaughtException`      | `'uncaughtException'`      | `{ error }` (oder `{ error, recovered: true }`)                                 |
| `ApplicationEvent.UnhandledRejection`     | `'unhandledRejection'`     | `{ reason, promise }`                                                            |
| `ApplicationEvent.StateSave`              | `'state:save'`             | _(keine)_                                                                        |
| `ApplicationEvent.ShutdownStart`          | `'shutdown:start'`         | `{ reason, details }`                                                            |
| `ApplicationEvent.ShutdownComplete`       | `'shutdown:complete'`      | `{ reason, success }`                                                            |
| `ApplicationEvent.ShutdownError`          | `'shutdown:error'`         | `{ reason, error }`                                                              |
| `ApplicationEvent.ShutdownTaskComplete`   | `'shutdown:task:complete'` | `{ task }`                                                                       |
| `ApplicationEvent.ShutdownTaskError`      | `'shutdown:task:error'`    | `{ task, error }`                                                                |
| `ApplicationEvent.LifecyclePhaseEvent`    | `'lifecycle:phase'`        | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)                  |
| `ApplicationEvent.ProcessExit`            | `'process:exit'`           | `{ code }`                                                                       |
| `ApplicationEvent.Custom`                 | `'custom'`                 | abhängig vom Sender                                                              |

Das vollständige Enum wird als `ApplicationEvent` aus
`@omnitron-dev/titan/application` oder über das Root-Barrel exportiert.

## Typisierte Handler {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

Der Datentyp entspricht dem, was der Kernel für dieses Event tatsächlich auslöst;
die genaue Feldstruktur kann sich zwischen Minor-Versionen ändern, daher sollten Handler,
die tief verschachtelte Felder lesen, defensiv implementiert sein (Optional Chaining verwenden).

## Benutzerdefinierte Events {#custom-events}

Module können eigene Events auslösen und abonnieren. Der Event-Name
ist ein frei wählbarer String; die Payload wird vom Sender typisiert.

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

Setzen Sie dies sparsam ein. Für Domain-Events zwischen Services sollten Sie das Modul
[`titan-events`](../modules/events) bevorzugen – es bietet Schema-Validierung,
zeitgesteuerte Zustellung und strukturierte Handler-Komposition.
Der Anwendungs-Event-Bus ist für Signale auf *Framework-Ebene* und
leichtgewichtige Ad-hoc-Benachrichtigungen gedacht, nicht für Geschäftsprozesse.

## Häufige Abonnements {#common-subscriptions}

### Startzeit-Messung {#boot-timing}

`Started` enthält keine Payload – lesen Sie `app.uptime` (ms seit dem Start) in dem Moment aus,
in dem das Event ausgelöst wird:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Absturzsignale {#crash-signals}

`Error` liefert das rohe `Error`-Objekt (der In-Process-Event-Bus kann es
als `{ error }` verpacken – gehen Sie hier defensiv vor):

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

### Protokollierung beim Herunterfahren {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Garantien zur Event-Reihenfolge {#event-ordering-guarantees}

- Framework-Events derselben Phase werden in Abhängigkeitsreihenfolge ausgelöst
  (genauso wie die Hooks selbst).
- Events, die innerhalb eines Handlers ausgelöst werden, werden in eine Warteschlange gestellt; sie werden ausgeführt, nachdem
  der aktuelle Handler zurückkehrt.
- `emit` wartet **nicht** auf Handler. Verwenden Sie für eine synchrone Koordination
  stattdessen die Lifecycle-Hooks.

## Anti-Patterns {#anti-patterns}

- **Ändern des Anwendungszustands aus Handlern heraus.** Handler sind
  Beobachter. Wenn Sie merken, dass Sie Provider aus einem Handler heraus starten oder
  stoppen, suchen Sie wahrscheinlich nach einem Lifecycle-Hook.
- **Langlaufende asynchrone Aufgaben in Handlern.** Auf Handler wird nicht
  gewartet. Ein `async`-Handler, der aufwendige Arbeit verrichtet, läuft zwar,
  aber der Event-Bus verzögert nachfolgende Events deswegen nicht. Verwenden Sie für langlaufende
  Aufgaben einen geplanten Job und lösen Sie diesen vom Handler aus.
- **Verwendung von Benutzer-Events als Transportmechanismus.** Der Anwendungs-Event-Bus
  läuft In-Process und bietet keine Zustellgarantien. Verwenden Sie für
  prozessübergreifende Events `titan-events` über Redis oder das
  Benachrichtigungsmodul.

Unter [Module definieren](../modules-system/defining-modules.md) erfahren Sie, wo die Provider registriert werden, die Events auslösen und verarbeiten.
