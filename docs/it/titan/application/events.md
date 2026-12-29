---
sidebar_position: 5
id: "it/titan/application/events"
slug: "/it/docs/titan/application/events"
title: "Eventi dell'applicazione"
description: "Il bus degli eventi del framework — cosa viene emesso, a cosa iscriversi e cosa ignorare."
locale: "it"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# Eventi dell'applicazione {#application-events}

Il kernel emette un insieme tipizzato di eventi attraverso il bus degli eventi di `Application`. Iscriviti quando hai bisogno di osservare il comportamento del framework o strumentare il runtime.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` e `off` sono tipizzati sui valori dell'enum `ApplicationEvent` (mentre
`emit` ed `emitAsync` accettano `ApplicationEvent | string`). Gli handler ricevono
`(data, meta?)`, dove `meta` contiene i metadati dell'evento. I valori restituiti dagli
handler vengono ignorati.

## Eventi emessi dal framework {#framework-emitted-events}

| Enum                              | Valore stringa           | Payload (così come emesso dal kernel)            |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(nessuno)_                                      |
| `ApplicationEvent.Started`        | `'started'`              | _(nessuno)_                                      |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(nessuno)_                                      |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(nessuno)_                                      |
| `ApplicationEvent.Error`          | `'error'`                | l'`Error` grezzo (o `{ error }` dal bus)         |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (riconfigurazione completa) o `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(riservato; non emesso dal kernel stesso)_      |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (o `{ error, recovered: true }`)    |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`                          |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(nessuno)_                                      |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | dipende dall'emettitore                          |

L'enum completo è esportato come `ApplicationEvent` da
`@omnitron-dev/titan/application` oppure tramite il barrel principale.

## Handler tipizzati {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Il tipo dei dati corrisponde a ciò che il kernel emette effettivamente per quell'evento;
la struttura esatta dei campi può cambiare tra versioni minor, quindi gli handler
che leggono campi annidati dovrebbero essere difensivi (usare l'optional chaining).

## Eventi personalizzati {#custom-events}

I moduli possono emettere payload personalizzati su `ApplicationEvent.Custom` (oppure
eseguire il cast di un nome evento stringa personalizzato a `ApplicationEvent` al momento
della sottoscrizione, poiché `on` / `once` / `off` vincolano il tipo del parametro a
`ApplicationEvent`, mentre `emit` / `emitAsync` accettano `ApplicationEvent | string`):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Usalo con moderazione. Per gli eventi di dominio tra servizi, preferisci il
modulo [`titan-events`](../modules/events): offre validazione degli schemi,
consegna pianificata e composizione strutturata degli handler.
Il bus degli eventi dell'applicazione serve per la segnalazione *a livello di framework* e
notifiche leggere ad hoc, non per i workflow di business.

## Sottoscrizioni comuni {#common-subscriptions}

### Tempistiche di avvio {#boot-timing}

`Started` non trasporta alcun payload — leggi `app.uptime` (ms dall'avvio) nel
momento in cui viene emesso:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Segnali di crash {#crash-signals}

`Error` consegna l'`Error` grezzo (il bus degli eventi in-process può racchiuderlo
come `{ error }` — sii difensivo):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Audit delle modifiche alla configurazione {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Tracciamento dello shutdown {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Garanzie sull'ordine degli eventi {#event-ordering-guarantees}

- Gli eventi del framework per la stessa fase vengono emessi in ordine di dipendenza
  (lo stesso degli hook stessi).
- Gli eventi emessi dall'interno di un handler vengono accodati; vengono eseguiti dopo
  che l'handler corrente termina.
- `emit` **non** attende gli handler (`await`). Per la coordinazione sincrona,
  usa invece gli hook del ciclo di vita.

## Anti-pattern {#anti-patterns}

- **Mutare lo stato dell'applicazione dagli handler.** Gli handler sono
  osservatori. Se ti ritrovi ad avviare o arrestare provider
  da un handler, probabilmente stai cercando un hook del ciclo di vita.
- **Lavoro asincrono di lunga durata negli handler.** Gli handler non vengono
  attesi. Un handler `async` che svolge lavoro pesante verrà eseguito, ma
  il bus degli eventi non ritarderà gli eventi successivi per aspettarlo. Per operazioni lunghe,
  usa un job pianificato e avvialo dall'handler.
- **Trattare gli eventi utente come un livello di trasporto.** Il bus degli eventi
  dell'applicazione è in-process e non offre garanzie di consegna. Per
  eventi cross-process, usa `titan-events` su redis oppure il
  modulo delle notifiche.

[Definire i moduli](../modules-system/defining-modules.md) spiega dove registrare i provider che emettono e gestiscono gli eventi.
