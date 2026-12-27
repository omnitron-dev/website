---
sidebar_position: 5
id: "it/titan/application/events"
slug: "/it/docs/titan/application/events"
title: "Eventi dell'applicazione"
description: "Il bus eventi del framework: cosa viene emesso, a cosa sottoscriversi e cosa ignorare."
locale: "it"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# Eventi dell'applicazione {#application-events}

Il kernel emette un insieme tipizzato di eventi attraverso il bus eventi di `Application`. Sottoscriviti quando hai bisogno di osservare il comportamento del framework o strumentare il runtime.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` accetta un valore dell'enum tipizzato `ApplicationEvent` (o una stringa per gli eventi personalizzati). Gli handler ricevono `(data, meta?)`, dove `meta` trasporta i metadati dell'evento. I valori restituiti dagli handler vengono ignorati.

## Eventi emessi dal framework {#framework-emitted-events}

| Enum                                    | Valore stringa             | Payload (così come emesso dal kernel)                                  |
| --------------------------------------- | -------------------------- | ---------------------------------------------------------------------- |
| `ApplicationEvent.Starting`             | `'starting'`               | _(nessuno)_                                                            |
| `ApplicationEvent.Started`              | `'started'`                | _(nessuno)_                                                            |
| `ApplicationEvent.Stopping`             | `'stopping'`               | _(nessuno)_                                                            |
| `ApplicationEvent.Stopped`              | `'stopped'`                | _(nessuno)_                                                            |
| `ApplicationEvent.Error`                | `'error'`                  | l'oggetto `Error` grezzo (o `{ error }` dal bus)                       |
| `ApplicationEvent.ModuleRegistered`     | `'module:registered'`      | `{ module }`                                                           |
| `ApplicationEvent.ModuleStarted`        | `'module:started'`         | `{ module }`                                                           |
| `ApplicationEvent.ModuleStopped`        | `'module:stopped'`         | `{ module }`                                                           |
| `ApplicationEvent.ConfigChanged`        | `'config:changed'`         | `{ config }` (riconfigurazione completa) o `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`          | `'health:check'`           | _(riservato; non emesso dal kernel stesso)_                            |
| `ApplicationEvent.Signal`               | `'signal'`                 | `{ signal }`                                                           |
| `ApplicationEvent.UncaughtException`    | `'uncaughtException'`      | `{ error }` (o `{ error, recovered: true }`)                           |
| `ApplicationEvent.UnhandledRejection`   | `'unhandledRejection'`     | `{ reason, promise }`                                                  |
| `ApplicationEvent.StateSave`            | `'state:save'`             | _(nessuno)_                                                            |
| `ApplicationEvent.ShutdownStart`        | `'shutdown:start'`         | `{ reason, details }`                                                  |
| `ApplicationEvent.ShutdownComplete`     | `'shutdown:complete'`      | `{ reason, success }`                                                  |
| `ApplicationEvent.ShutdownError`        | `'shutdown:error'`         | `{ reason, error }`                                                    |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                                                             |
| `ApplicationEvent.ShutdownTaskError`    | `'shutdown:task:error'`    | `{ task, error }`                                                      |
| `ApplicationEvent.LifecyclePhaseEvent`  | `'lifecycle:phase'`        | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`)        |
| `ApplicationEvent.ProcessExit`          | `'process:exit'`           | `{ code }`                                                             |
| `ApplicationEvent.Custom`               | `'custom'`                 | dipende dall'emittente                                                 |

L'enum completo è esportato come `ApplicationEvent` da
`@omnitron-dev/titan/application` o tramite il barrel principale.

## Handler tipizzati {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

Il tipo dei dati corrisponde a ciò che il kernel emette effettivamente per quell'evento;
la struttura esatta dei campi può cambiare tra versioni minor, quindi gli handler
che leggono campi annidati dovrebbero essere difensivi (usa l'optional chaining).

## Eventi personalizzati {#custom-events}

I moduli possono emettere e sottoscriversi ai propri eventi. Il nome dell'evento
è una stringa libera; il payload è tipizzato dall'emittente.

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

Usalo con parsimonia. Per gli eventi di dominio tra servizi, preferisci il
modulo [`titan-events`](../modules/events): offre validazione dello schema,
consegna pianificata e composizione strutturata degli handler.
Il bus eventi dell'applicazione è pensato per la segnalazione *a livello di framework*
e per notifiche leggere ad hoc, non per i flussi di business.

## Sottoscrizioni comuni {#common-subscriptions}

### Misurazione dei tempi di avvio {#boot-timing}

`Started` non trasporta alcun payload — leggi `app.uptime` (ms dall'avvio) nel
momento in cui viene emesso:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Segnali di crash {#crash-signals}

`Error` consegna l'oggetto `Error` grezzo (il bus eventi in-process può
incapsularlo come `{ error }` — sii difensivo):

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
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Garanzie sull'ordine degli eventi {#event-ordering-guarantees}

- Gli eventi del framework per la stessa fase vengono emessi in ordine di dipendenza
  (lo stesso degli hook stessi).
- Gli eventi emessi dall'interno di un handler vengono accodati; vengono eseguiti
  dopo che l'handler corrente è terminato.
- `emit` **non** attende gli handler. Per una coordinazione sincrona,
  usa invece gli hook del ciclo di vita.

## Anti-pattern {#anti-patterns}

- **Modificare lo stato dell'applicazione dagli handler.** Gli handler sono
  osservatori. Se ti ritrovi ad avviare o arrestare provider da un handler,
  probabilmente stai cercando un hook del ciclo di vita.
- **Eseguire operazioni asincrone di lunga durata negli handler.** Gli handler
  non vengono attesi. Un handler `async` che esegue lavoro pesante verrà eseguito,
  ma il bus eventi non ritarderà gli eventi successivi per aspettarlo. Per
  attività lunghe, usa un job pianificato e avvialo dall'handler.
- **Trattare gli eventi utente come un livello di trasporto.** Il bus eventi
  dell'applicazione è in-process e non offre garanzie di consegna. Per
  eventi tra processi, usa `titan-events` su Redis oppure il modulo delle notifiche.

[Definire i moduli](../modules-system/defining-modules.md) spiega dove registrare i provider che emettono e gestiscono gli eventi.
