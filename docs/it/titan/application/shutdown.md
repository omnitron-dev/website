---
sidebar_position: 3
id: "it/titan/application/shutdown"
slug: "/it/docs/titan/application/shutdown"
title: "Arresto controllato"
description: "Arresto a fasi con garanzie di uscita forzata."
locale: "it"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Arresto controllato {#graceful-shutdown}

I sistemi in produzione devono arrestarsi in modo pulito in tre situazioni:

1. L'orchestratore invia `SIGTERM` (deploy, scale-down, riavvio).
2. L'operatore preme Ctrl-C (`SIGINT`).
3. Il supervisore di processo segnala un ricaricamento (`SIGHUP`).

Titan gestisce tutte e tre le situazioni tramite un coordinatore di arresto a fasi che garantisce un'uscita forzata entro `gracefulShutdownTimeout`, indipendentemente dalle operazioni in corso.

## Arresto guidato dagli hook {#hook-driven-shutdown}

Per la maggior parte dei provider non è necessario registrare direttamente i task di arresto: implementa `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) sui provider e `onStop(app)` sulle classi `@Module` (oppure `app.onStop(...)`) per le operazioni di arresto a livello di modulo. (Nexus DI invoca `onDestroy()` / `dispose()` sui provider `@Injectable()` / `@Service()`, non `onStop()`, e se un provider definisce sia `dispose()` che `onDestroy()`, viene eseguito solo `dispose()`.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Il coordinatore di arresto drena il lavoro Netron in ingresso, esegue gli hook `app.onStop()` e i task di arresto personalizzati, rilascia le istanze dei provider DI (`onDestroy` / `dispose`) ed esegue gli hook `onStop` / `onDestroy` dei moduli in ordine inverso rispetto alle dipendenze, applicando infine una garanzia di uscita forzata.

## Attivazione dell'arresto {#triggering-shutdown}

| Origine                    | Effetto                                                     |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatico; motivo = `ShutdownReason.Manual`             |
| `SIGTERM`                  | Arresto standard dall'orchestratore; motivo = `SIGTERM`     |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Ricaricamento; motivo = `ShutdownReason.Reload` su `Application` (`LifecycleController` autonomo usa `'SIGHUP'`) |
| Eccezione non catturata    | motivo = `UncaughtException`                                |
| Rejection non gestita      | motivo = `UnhandledRejection`                               |

Motivi (dall'enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opzioni di `app.stop()` {#appstop-options}

`IShutdownOptions` è `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` assume come valore predefinito `TITAN_DRAIN_TIMEOUT_MS` quando impostato):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Una chiamata diretta a `app.stop()` segnala sempre `ShutdownReason.Manual` agli handler dei task di arresto e all'evento `ShutdownComplete`. Le varianti del motivo (`SIGTERM`, `Maintenance`, …) provengono dal percorso dei segnali o programmatico che invoca il punto di ingresso interno `shutdown(reason)`, non da un campo `reason` su `stop()`.

Quando si invoca direttamente `app.stop({ timeout })` con un `timeout` finito positivo e `force` non impostato o `false`, Titan calcola un'unica scadenza monotonica (`performance.now() + timeout`) e condivide il budget rimanente tra tutte le fasi di arresto controllato: drenaggio Netron in ingresso, hook di arresto in ordine inverso (limitati a `Math.min(remaining, hook.timeout)`), task di arresto dell'utente, teardown delle istanze DI, `onStop` e `onDestroy` dei moduli, arresto del trasporto Netron, handler di pulizia e turno finale di flush del logger. Un blocco sincrono dell'event loop che esaurisce la scadenza viene rilevato non appena il controllo ritorna; gli errori di scadenza durante il rilascio del container, il teardown dei moduli, l'arresto di Netron o la pulizia si propagano invece di essere ignorati e gli handler di pulizia successivi non vengono avviati. Passare `force: true` mantiene i timeout best-effort per singolo passaggio. L'arresto guidato da segnali continua a utilizzare `gracefulShutdownTimeout` (predefinito `30_000` ms).

## Drenaggio del lavoro Netron {#draining-netron-work}

Prima del teardown dei provider, il gate in ingresso rifiuta le nuove chiamate, le letture/scritture di proprietà e i task Netron con `SHUTTING_DOWN`. Il lavoro già ammesso rimane conteggiato finché il suo risultato o errore non è stato scritto sul trasporto. Il drenaggio ha una scadenza; non può promettere il completamento di un'operazione che si protrae oltre l'arresto.

Se una connessione cade prima, i chiamanti in attesa ricevono `TransportLostError` con l'ID del pacchetto invece di attendere il timeout della richiesta. Una risposta persa non rivela se una mutazione sia stata confermata. Netron non la riesegue automaticamente. Riconcilia tramite ID operazione o stato, e ritenta solo sotto un contratto di idempotenza definito dall'applicazione.

L'arresto di Netron annulla inoltre gli handshake non completati e i timer di riconnessione. Gli stream di lunga durata e le sottoscrizioni agli eventi appartengono alla propria connessione originale e devono essere riaperti esplicitamente; usa un journal durevole o un outbox quando i messaggi devono sopravvivere a quella connessione.

## Task di arresto personalizzati {#custom-shutdown-tasks}

Per i task che non appartengono a un singolo provider, registrali direttamente sull'applicazione:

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

`ShutdownPriority` è un enum numerico (valore minore = eseguito prima):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Completamento e scadenze {#completion-and-deadlines}

Un handler di arresto che rifiuta (reject) ha terminato. Se non è critico, Titan registra il fallimento e prosegue la pulizia. Un handler la cui scadenza si esaurisce potrebbe stare ancora scrivendo o usando delle dipendenze. Tale esito costituisce un arresto incompleto, anche quando `critical` è `false`: i task successivi e le fasi di rilascio non vengono avviati e l'arresto viene rifiutato con `LifecycleTimeoutError`. Un controller autonomo termina con un codice diverso da zero. Le fasi fallite non emettono `phase-finish`.

I task paralleli già ammessi vengono attesi entro il budget della fase. I task sequenziali ricevono direttamente il budget rimanente della fase (limitato da qualsiasi timeout di task più breve) utilizzando la temporizzazione monotonica `performance.now()`; se il budget della fase scade prima che un task sequenziale inizi, `LifecycleController` emette `phase-timeout` senza `taskName` e lancia `LifecycleTimeoutError`, e allo stesso modo un blocco sincrono oltre il limite di un task viene segnalato al completamento. I fallimenti critici preservano le proprie cause; fallimenti multipli vengono aggregati. `Application` utilizza lo stesso risultato del controller, senza un secondo timer né deduzioni dagli eventi di telemetria. I chiamanti ricevono lo stesso contratto di completamento sia che utilizzino il controller autonomo sia i task di arresto di `Application`.

Una scadenza non può terminare codice JavaScript arbitrario né annullare una scrittura remota. Gli host incorporati devono trattare un arresto incompleto come un fallimento ed evitare di riutilizzare o rilasciare risorse a cui il lavoro non terminato potrebbe ancora accedere. La policy di arresto forzato esplicito è separata dal completamento controllato. Non ritentare un effetto di business scaduto senza prova dal destinatario o senza un contratto di idempotenza.

## `LifecycleController` autonomo (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Gli script e i processi worker che non avviano un'intera `Application` Titan possono usare lo stesso coordinatore di arresto a fasi direttamente da `@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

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

Passa `exitOverride: (code) => false` a `new LifecycleController({ exitOverride: (code) => false })` nei test affinché `LifecycleController` segnali il proprio codice di uscita invece di terminare il processo del test runner.

### Gating del lavoro preparato (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` esporta inoltre `PreparedWork` e `PreparedOperation` per proteggere il lavoro in background con effetti collaterali dietro la verifica di prontezza della generazione attiva (utilizzato dall'hook di processo `activation: 'after-ready'` di Omnitron `hooks.prepare(app, signal)`):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` fornisce un `AbortSignal` a `fn`, valida il `PreparedOperation` restituito (`operationId`, `claim`, `activate`, `drain`) ed esegue il drenaggio automaticamente in caso di fallimento. Chiama `await work.claim()` prima di `await work.activate()` affinché solo la generazione di servizio confermata attivi l'operazione (chiamate RPC ripetute si uniscono allo stesso esito), e chiama `await work.drain()` prima del rilascio dei provider affinché il lavoro preparato o attivo si concluda in modo pulito durante l'arresto.

## La garanzia di uscita forzata {#the-hard-exit-guarantee}

Il coordinatore esegue un timer watchdog per l'intero arresto:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se il timer scatta prima che l'arresto sia completato, il processo termina con un codice diverso da zero. Un handler che si comporta in modo anomalo non può tenere vivo il processo indefinitamente.

> **Perché è importante.** Un singolo `await db.disconnect()` che rimane bloccato perché la connessione è semichiusa può mandare in deadlock l'intero processo. In produzione ciò significa che il ciclo di riavvio dell'orchestratore si blocca, il deploy si ferma e il reperibile viene allertato. L'uscita forzata è nettamente preferibile: un'uscita forzata è recuperabile, un blocco indefinito no.

## Disabilitazione del binding automatico {#disabling-auto-binding}

Se incorpori Titan all'interno di un processo Node.js più ampio (harness di test, un altro framework, un renderer Electron), imposta `processHandlers: false` affinché Titan non associ `SIGTERM` / `SIGINT` / `SIGHUP` o gli handler per errori fatali (sarai tu a chiamare `app.stop()`). `disableGracefulShutdown: true` è distinto: si limita a saltare la registrazione dei tre task di arresto predefiniti di Titan (`flush-logs` con `ShutdownPriority.Last`, `close-connections` con `ShutdownPriority.High` e `save-state` con `ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Osservabilità {#observability}

Il coordinatore di arresto emette questi eventi tramite il bus eventi di `Application`:

| Evento                                  | Payload                   |
| --------------------------------------- | ------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`     |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`         |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`     |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`       |

Le tempistiche per fase passano attraverso `ApplicationEvent.LifecyclePhaseEvent` (un `LifecyclePhaseEvent` con `phase`, `kind` e campi temporali), che è il punto adatto per gli istogrammi di durata. Iscriviti in produzione per registrare gli esiti dell'arresto:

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

- **Lavoro di lunga durata al di fuori di `onStop`/`onDestroy`.** Tutto ciò che deve eseguire pulizia all'arresto deve essere collegato tramite le interfacce del ciclo di vita, non avviato con `setTimeout`.
- **Catturare gli errori nei task di arresto e proseguire.** Un task fallito deve fallire (lasciando che il coordinatore prosegua o faccia escalation), non essere silenziato. Il coordinatore isola già i fallimenti.
- **Avviare nuovo lavoro asincrono durante l'arresto.** Il framework non può attendere promise che non vengono restituite. Se pianifichi qualcosa con `setTimeout` durante l'arresto, verrà terminato all'uscita forzata.
- **Codice sincrono bloccante di lunga durata.** Il coordinatore può applicare timeout solo al lavoro asincrono. Un ciclo CPU sincrono di 30 s non verrà interrotto.
