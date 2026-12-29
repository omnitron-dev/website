---
sidebar_position: 3
id: "it/titan/application/shutdown"
slug: "/it/docs/titan/application/shutdown"
title: "Arresto controllato"
description: "Arresto a fasi con garanzie di terminazione forzata."
locale: "it"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Arresto controllato {#graceful-shutdown}

I sistemi di produzione devono arrestarsi in modo pulito in tre condizioni:

1. L'orchestratore invia `SIGTERM` (deploy, scale-down, riavvio).
2. L'operatore preme Ctrl-C (`SIGINT`).
3. Il supervisore di processo segnala un ricaricamento (`SIGHUP`).

Titan gestisce tutte e tre le condizioni tramite un coordinatore di arresto a fasi che
garantisce una terminazione forzata entro `gracefulShutdownTimeout`, indipendentemente
dalle operazioni in corso.

## Arresto basato su hook {#hook-driven-shutdown}

Per la maggior parte dei provider, non è necessario registrare direttamente i task di arresto:
implementa `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) sui
provider e `onStop(app)` sulle classi `@Module` (oppure `app.onStop(...)`) per
le operazioni di arresto a livello di modulo. (Nexus DI invoca `onDestroy()` / `dispose()` sui
provider `@Injectable()` / `@Service()`, non `onStop()`, e se un provider
definisce sia `dispose()` che `onDestroy()`, viene eseguito solo `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Il coordinatore di arresto drena il lavoro Netron in ingresso, esegue gli hook `app.onStop()`
e i task di arresto personalizzati, rilascia le istanze dei provider DI (`onDestroy` /
`dispose`) ed esegue gli hook `onStop` / `onDestroy` dei moduli in ordine inverso rispetto alle
dipendenze, applicando infine la garanzia di terminazione forzata.

## Attivazione dell'arresto {#triggering-shutdown}

| Origine                    | Effetto                                                     |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatico; motivo = `ShutdownReason.Manual`             |
| `SIGTERM`                  | Arresto standard dell'orchestratore; motivo = `SIGTERM`     |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Ricaricamento; motivo = `SIGHUP`                            |
| Eccezione non gestita      | motivo = `UncaughtException`                                |
| Rejection non gestita      | motivo = `UnhandledRejection`                               |

Motivi (dall'enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opzioni di `app.stop()` {#appstop-options}

`IShutdownOptions` è `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` usa `TITAN_DRAIN_TIMEOUT_MS` come valore predefinito quando impostato):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Una chiamata diretta a `app.stop()` segnala sempre `ShutdownReason.Manual` agli
handler dei task di arresto e all'evento `ShutdownComplete`. Le varianti di
motivo (`SIGTERM`, `Maintenance`, …) provengono dal percorso su segnale o
programmatico che invoca il punto di ingresso interno `shutdown(reason)`, non da un
campo `reason` su `stop()`.

Quando si invoca direttamente `app.stop({ timeout })` con un `timeout` finito e positivo
e `force` non impostato o `false`, Titan calcola una singola scadenza monotonica
(`performance.now() + timeout`) e condivide il budget residuo tra tutte le
fasi di arresto controllato: drenaggio Netron in ingresso, hook di arresto in ordine inverso (limitati a
`Math.min(remaining, hook.timeout)`), task di arresto utente, teardown delle istanze DI,
`onStop` e `onDestroy` dei moduli, arresto del trasporto Netron, handler di pulizia e
turno finale di flush del logger. Un blocco sincrono dell'event loop che esaurisce la
scadenza viene rilevato appena il controllo ritorna; gli errori di scadenza durante il
rilascio del container, il teardown dei moduli, l'arresto di Netron o la pulizia si propagano invece di
essere soppressi, e gli handler di pulizia successivi non vengono avviati. Passando `force: true`
si mantengono i timeout best-effort per singolo passaggio. L'arresto guidato da segnali continua a usare
`gracefulShutdownTimeout` (valore predefinito `30_000` ms).

## Drenaggio del lavoro Netron {#draining-netron-work}

Prima del teardown dei provider, il gate in ingresso rifiuta nuove chiamate, letture/scritture di proprietà e task Netron con `SHUTTING_DOWN`. Il lavoro già ammesso resta conteggiato finché il relativo risultato o errore non è stato scritto sul trasporto. Il drenaggio ha una scadenza: non può garantire il completamento di un'operazione che si protrae oltre l'arresto.

Se una connessione cade prima, i chiamanti in attesa ricevono `TransportLostError` con l'ID del pacchetto invece di attendere il timeout della richiesta. Una risposta persa non rivela se una mutazione sia stata confermata. Netron non la riesegue automaticamente: riconcilia tramite ID operazione o stato e riprova solo nell'ambito di un contratto di idempotenza definito dall'applicazione.

L'arresto di Netron annulla inoltre gli handshake non completati e i timer di riconnessione. Gli stream a lunga durata e le sottoscrizioni agli eventi appartengono alla rispettiva connessione originale e devono essere riaperti esplicitamente; usa un journal durevole o un outbox quando i messaggi devono sopravvivere a tale connessione.

## Task di arresto personalizzati {#custom-shutdown-tasks}

Per i task che non appartengono a un singolo provider, registrali
direttamente sull'applicazione:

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

`ShutdownPriority` è un enum numerico (valore inferiore = eseguito prima):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Completamento e scadenze {#completion-and-deadlines}

Un handler di arresto che rifiuta la promise ha terminato la propria esecuzione. Se non è critico, Titan registra
il fallimento e prosegue con la pulizia. Un handler la cui scadenza è spirata potrebbe invece stare ancora
scrivendo o utilizzando dipendenze. Tale esito costituisce un arresto incompleto, anche quando
`critical` è `false`: i task successivi e le fasi di rilascio non vengono avviati e
l'arresto viene rifiutato con `LifecycleTimeoutError`. Un controller standalone termina
con un codice diverso da zero. Le fasi fallite non emettono `phase-finish`.

I task paralleli già ammessi vengono attesi congiuntamente entro il budget della fase. I task
sequenziali ricevono direttamente il budget residuo della fase (limitato da eventuali
timeout di task più brevi) utilizzando una temporizzazione monotonica basata su `performance.now()`; se il budget della fase scade
prima dell'avvio di un task sequenziale, `LifecycleController` emette `phase-timeout`
senza `taskName` e lancia `LifecycleTimeoutError`, e allo stesso modo un blocco sincrono
oltre il limite di un task viene segnalato alla risoluzione. I fallimenti critici
preservano le proprie cause; più fallimenti vengono aggregati. Application
utilizza lo stesso risultato del controller, senza un secondo timer né deduzioni dagli
eventi di telemetria. I chiamanti ricevono lo stesso contratto di completamento sia usando
il controller standalone sia usando i task di arresto di Application.

Una scadenza non può interrompere codice JavaScript arbitrario né annullare una scrittura remota.
Gli host embedded devono trattare un arresto incompleto come un fallimento ed evitare di riutilizzare o
rilasciare risorse a cui il lavoro non terminato potrebbe ancora accedere. La policy esplicita di arresto forzato
è separata dal completamento controllato. Non riprovare un effetto applicativo andato in timeout
senza una conferma dal destinatario o un contratto di idempotenza.

## `LifecycleController` standalone (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Gli script e i processi worker che non avviano un'intera `Application` Titan possono utilizzare
direttamente lo stesso coordinatore di arresto a fasi da `@omnitron-dev/titan/lifecycle`
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Usa `setExitOverride(fn)` nei test in modo che `LifecycleController` segnali il proprio codice
di uscita anziché terminare il processo del test runner.

## La garanzia di terminazione forzata {#the-hard-exit-guarantee}

Il coordinatore avvia un timer watchdog per l'intero arresto:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se il timer scatta prima che l'arresto sia completato, il processo termina
con un codice diverso da zero. Un handler malfunzionante non può mantenere il processo
attivo all'infinito.

> **Perché è importante.** Un singolo `await db.disconnect()` che rimane appeso
> perché la connessione è semichiusa può bloccare l'intero
> processo. In produzione questo significa che il ciclo di riavvio dell'orchestratore
> si blocca; il deploy resta sospeso; il reperibile viene allertato. La terminazione forzata è
> nettamente preferibile: un'uscita forzata è recuperabile, un blocco indefinito
> no.

## Disabilitazione dell'auto-binding {#disabling-auto-binding}

Se incorpori Titan all'interno di un processo Node.js più ampio (test harness,
un altro framework, un renderer Electron), imposta `processHandlers: false` affinché Titan
non registri i gestori di `SIGTERM` / `SIGINT` / `SIGHUP` o degli errori fatali (sarai tu a chiamare
`app.stop()`). `disableGracefulShutdown: true` è distinto: salta
soltanto la registrazione dei task di arresto predefiniti di Titan (`flushLogs` e `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Osservabilità {#observability}

Il coordinatore di arresto emette questi eventi attraverso l'event bus di
Application:

| Evento                               | Payload                                       |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

Le tempistiche per singola fase transitano tramite `ApplicationEvent.LifecyclePhaseEvent`
(un `LifecyclePhaseEvent` con `phase`, `kind` e i campi temporali), che
rappresenta il punto corretto per raccogliere gli istogrammi di durata. Effettua la sottoscrizione in produzione per registrare
gli esiti dell'arresto:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Anti-pattern {#anti-patterns}

- **Operazioni a lunga durata fuori da `onStop`/`onDestroy`.** Tutto ciò che
  richiede pulizia durante l'arresto deve essere collegato tramite le interfacce
  del ciclo di vita, non avviato con `setTimeout`.
- **Catturare gli errori nei task di arresto e proseguire.** Un task fallito
  deve fallire (lasciando che il coordinatore prosegua o effettui l'escalation),
  non sopprimere silenziosamente l'errore. Il coordinatore isola già i fallimenti.
- **Avviare nuovo lavoro asincrono durante l'arresto.** Il framework non può attendere
  promise che non vengono restituite. Se pianifichi qualcosa con `setTimeout`
  durante l'arresto, verrà interrotto alla terminazione forzata.
- **Codice sincrono bloccante prolungato.** Il coordinatore può applicare timeout solo al
  lavoro asincrono. Un ciclo CPU sincrono di 30 s non verrà interrotto.
