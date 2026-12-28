---
sidebar_position: 3
id: "it/titan/application/shutdown"
slug: "/it/docs/titan/application/shutdown"
title: "Arresto controllato"
description: "Arresto a fasi con garanzie di uscita forzata."
locale: "it"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# Arresto controllato {#graceful-shutdown}

I sistemi in produzione devono arrestarsi in modo pulito in tre condizioni:

1. L'orchestratore invia `SIGTERM` (deploy, scale-down, riavvio).
2. L'operatore ha premuto Ctrl-C (`SIGINT`).
3. Il supervisore di processo segnala un ricaricamento (`SIGHUP`).

Titan gestisce tutte e tre le condizioni con un coordinatore di arresto a fasi che garantisce un'uscita forzata entro `gracefulShutdownTimeout`, indipendentemente dal lavoro in corso.

## Arresto guidato dagli hook {#hook-driven-shutdown}

Per la maggior parte dei provider, non è necessario registrare direttamente i task di arresto: è sufficiente implementare `OnStop` e/o `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Il coordinatore di arresto esegue `onStop` in ordine inverso rispetto alle dipendenze, poi `onDestroy` nello stesso ordine, e infine attiva la garanzia finale di uscita forzata.

## Attivazione dell'arresto {#triggering-shutdown}

| Origine                    | Effetto                                                     |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatico; motivo = `ShutdownReason.Manual`             |
| `SIGTERM`                  | Arresto standard dell'orchestratore; motivo = `SIGTERM`     |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Ricaricamento; motivo = `SIGHUP`                            |
| Eccezione non catturata    | motivo = `UncaughtException`                                |
| Rejection non gestita      | motivo = `UnhandledRejection`                               |

Motivi (dall'enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opzioni di `app.stop()` {#appstop-options}

`IShutdownOptions` è `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Una chiamata diretta a `app.stop()` segnala sempre `ShutdownReason.Manual`
agli handler dei task di arresto e all'evento `ShutdownComplete`. Le varianti
del motivo (`SIGTERM`, `Maintenance`, …) provengono dal percorso di segnale o
programmatico che invoca l'entry point interno `shutdown(reason)`, non da un
campo `reason` su `stop()`.

Quando si chiama `app.stop({ timeout })` direttamente con un `timeout` finito
e positivo e `force` non impostato o `false`, Titan calcola una singola scadenza
monotonica (`performance.now() + timeout`) e condivide il budget rimanente tra
tutte le fasi dell'arresto controllato: drenaggio delle richieste Netron in
ingresso, hook di arresto in ordine inverso (limitati a
`Math.min(remaining, hook.timeout)`), task di arresto utente, smontaggio delle
istanze DI, `onStop` e `onDestroy` dei moduli, arresto del trasporto Netron,
handler di pulizia e turno finale di flush del logger. Un blocco sincrono
dell'event loop che esaurisce la scadenza viene rilevato non appena il controllo
ritorna; gli errori di scadenza durante la dismissione del container, lo
smontaggio dei moduli, l'arresto di Netron o la pulizia vengono propagati anziché
essere soppressi, e gli handler di pulizia successivi non vengono avviati.
Passando `force: true` si mantengono i timeout best-effort per singolo passaggio.
L'arresto guidato da segnali continua a utilizzare `gracefulShutdownTimeout`
(predefinito `30_000` ms).

## Drenaggio del lavoro Netron {#draining-netron-work}

Prima dello smontaggio dei provider, il gate in ingresso rifiuta nuove chiamate, letture/scritture di proprietà e task Netron con `SHUTTING_DOWN`. Il lavoro già ammesso rimane conteggiato finché il suo risultato o errore non è stato scritto sul trasporto. Il drenaggio ha una scadenza; non può garantire il completamento di un'operazione che si protrae oltre l'arresto.

Se una connessione cade prima, i chiamanti in attesa ricevono `TransportLostError` con l'ID del pacchetto invece di attendere il timeout della richiesta. Una risposta persa non rivela se una mutazione sia stata confermata. Netron non la riesegue automaticamente. Riconciliate tramite ID operazione o stato e ritentate solo secondo un contratto di idempotenza definito dall'applicazione.

L'arresto di Netron annulla inoltre gli handshake incompleti e i timer di riconnessione. Gli stream di lunga durata e le sottoscrizioni agli eventi appartengono alla propria connessione originale e devono essere riaperti esplicitamente; usate un journal durevole o un outbox quando i messaggi devono sopravvivere a quella connessione.

## Task di arresto personalizzati {#custom-shutdown-tasks}

Per i task che non appartengono a un singolo provider, registrateli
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

`ShutdownPriority` è un enum numerico (valore minore = eseguito prima):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Completamento e scadenze {#completion-and-deadlines}

Un handler di arresto che effettua una reject ha terminato. Se non è critico,
Titan registra il suo fallimento e prosegue la pulizia. Un handler la cui
scadenza spira potrebbe star ancora scrivendo o usando le dipendenze. Tale
esito costituisce un arresto incompleto, anche quando `critical` è false: i
task successivi e le fasi di dismissione non vengono avviati e l'arresto viene
rifiutato con `LifecycleTimeoutError`. Un controller standalone termina con un
codice diverso da zero. Le fasi fallite non emettono `phase-finish`.

I task paralleli già ammessi vengono attesi entro il budget della fase. I task
sequenziali ricevono direttamente il budget residuo della fase (limitato da
eventuali timeout di task più brevi) utilizzando una temporizzazione monotonica
`performance.now()`; se il budget della fase scade prima che inizi un task
sequenziale, `LifecycleController` emette `phase-timeout` senza `taskName` e
lancia `LifecycleTimeoutError`, e anche un blocco sincrono oltre il limite di un
task viene segnalato alla risoluzione. I fallimenti critici preservano le
proprie cause; i fallimenti multipli vengono aggregati. Application utilizza lo
stesso risultato del controller, senza un secondo timer né deduzioni dagli
eventi di telemetria. I chiamanti ricevono lo stesso contratto di completamento
sia che usino il controller standalone sia i task di arresto di Application.

Una scadenza non può terminare codice JavaScript arbitrario né annullare una
scrittura remota. Gli host embedded devono trattare un arresto incompleto come un
fallimento ed evitare di riutilizzare o dismettere risorse a cui il lavoro non
ancora terminato potrebbe ancora accedere. La policy esplicita di arresto
forzato è separata dal completamento controllato. Non ritentate un effetto di
business andato in timeout senza evidenza lato ricevente o un contratto di
idempotenza.

## `LifecycleController` standalone (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Gli script e i processi worker che non avviano una `Application` Titan completa
possono utilizzare direttamente lo stesso coordinatore di arresto a fasi da
`@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`,
`bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`,
`LifecyclePhaseEvent`):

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

Usate `setExitOverride(fn)` nei test affinché `LifecycleController` segnali il
proprio codice di uscita invece di terminare il processo del test runner.

## La garanzia di uscita forzata {#the-hard-exit-guarantee}

Il coordinatore esegue un timer watchdog per l'intero arresto:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se il timer scade prima che l'arresto sia completato, il processo termina
con un codice diverso da zero. Un handler che si comporta in modo anomalo non
può mantenere vivo il processo all'infinito.

> **Perché è importante.** Un singolo `await db.disconnect()` che rimane
> bloccato perché la connessione è semi-chiusa può mandare in deadlock l'intero
> processo. In produzione ciò significa che il ciclo di riavvio
> dell'orchestratore si blocca, il deploy rimane appeso e chi è di turno viene
> allertato. L'uscita forzata è nettamente preferibile: un'uscita forzata è
> recuperabile, un blocco indefinito no.

## Disabilitare il binding automatico {#disabling-auto-binding}

Se incorporate Titan all'interno di un processo Node.js più ampio (test harness,
un altro framework, un renderer Electron), impostate
`disableGracefulShutdown: true`. Titan non registrerà i gestori dei segnali;
sarete voi a chiamare `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Osservabilità {#observability}

Il coordinatore di arresto emette questi eventi attraverso l'event bus di
Application:

| Evento                                  | Payload                                       |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

La temporizzazione per fase passa attraverso `ApplicationEvent.LifecyclePhaseEvent`
(un `LifecyclePhaseEvent` con `phase`, `kind` e i campi di temporizzazione), che
è il punto in cui vanno registrati gli istogrammi delle durate. Sottoscrivetevi
in produzione per registrare gli esiti dell'arresto:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-pattern {#anti-patterns}

- **Lavoro di lunga durata al di fuori di `onStop`/`onDestroy`.** Tutto ciò che
  deve essere ripulito all'arresto deve essere collegato tramite le interfacce
  di lifecycle, non avviato con `setTimeout`.
- **Catturare gli errori nei task di arresto e continuare.** Un task fallito
  deve fallire (e lasciare che il coordinatore prosegua o effettui l'escalation),
  non essere soppresso silenziosamente. Il coordinatore isola già i fallimenti.
- **Avviare nuovo lavoro asincrono durante l'arresto.** Il framework non può
  attendere promise che non vengono restituite. Se eseguite un `setTimeout`
  durante l'arresto, verrà interrotto all'uscita forzata.
- **Codice sincrono bloccante di lunga durata.** Il coordinatore può applicare
  timeout solo al lavoro asincrono. Un ciclo CPU sincrono di 30 s non verrà
  interrotto.
