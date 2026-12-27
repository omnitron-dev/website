---
sidebar_position: 3
id: "it/titan/application/shutdown"
slug: "/it/docs/titan/application/shutdown"
title: "Arresto controllato"
description: "Arresto a fasi con garanzie di terminazione forzata."
locale: "it"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# Arresto controllato {#graceful-shutdown}

I sistemi in produzione devono arrestarsi in modo pulito in tre condizioni:

1. L'orchestratore invia `SIGTERM` (deploy, scale-down, riavvio).
2. L'operatore ha premuto Ctrl-C (`SIGINT`).
3. Il supervisore dei processi segnala un ricaricamento (`SIGHUP`).

Titan gestisce tutte e tre le condizioni tramite un coordinatore di arresto a fasi che garantisce una terminazione forzata entro `gracefulShutdownTimeout`, indipendentemente dal lavoro in corso.

## Arresto guidato dagli hook {#hook-driven-shutdown}

Per la maggior parte dei provider, non è necessario registrare direttamente i task di arresto: è sufficiente implementare `OnStop` e/o `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Il coordinatore di arresto esegue `onStop` nell'ordine inverso delle dipendenze, poi `onDestroy` nello stesso ordine e infine applica la garanzia finale di terminazione forzata.

## Attivazione dell'arresto {#triggering-shutdown}

| Origine                    | Effetto                                                     |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatico; reason = `ShutdownReason.Manual`             |
| `SIGTERM`                  | Arresto standard dall'orchestratore; reason = `SIGTERM`     |
| `SIGINT`                   | Ctrl-C; reason = `SIGINT`                                   |
| `SIGHUP`                   | Ricaricamento; reason = `SIGHUP`                            |
| Eccezione non catturata    | reason = `UncaughtException`                                |
| Rejection non gestita      | reason = `UnhandledRejection`                               |

Motivi (dall'enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`, `SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`, `Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opzioni di `app.stop()` {#appstop-options}

`IShutdownOptions` è `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Una chiamata diretta a `app.stop()` segnala sempre `ShutdownReason.Manual` agli handler dei task di arresto e all'evento `ShutdownComplete`. Le altre varianti del motivo (`SIGTERM`, `Maintenance`, …) provengono dal percorso basato su segnali o dal percorso programmatico che invoca il punto di ingresso interno `shutdown(reason)`, non da un campo `reason` su `stop()`.

Quando si chiama direttamente `app.stop({ timeout })` con un valore `timeout` finito positivo e con `force` non impostato o `false`, Titan calcola una singola scadenza monotonica (`performance.now() + timeout`) e condivide questo budget residuo tra tutte le fasi di arresto controllato: drenaggio del traffico Netron in ingresso, hook `onStop` in ordine inverso (limitati a `Math.min(remaining, hook.timeout)`), task di arresto dell'utente, teardown delle istanze DI, `onStop` e `onDestroy` dei moduli, arresto del trasporto Netron, handler di pulizia e turno finale di flush del logger. Un blocco sincrono dell'event loop che esaurisce la scadenza viene rilevato non appena il controllo ritorna; gli errori di scadenza durante il rilascio del container, il teardown dei moduli, l'arresto di Netron o la pulizia si propagano invece di essere ignorati, e gli handler di pulizia successivi non vengono avviati. Passando `force: true` si mantengono invece i timeout best-effort per singolo passaggio. L'arresto attivato da segnali continua a utilizzare `gracefulShutdownTimeout` (valore predefinito `30_000` ms).

## Drenaggio del lavoro di Netron {#draining-netron-work}

Prima del teardown dei provider, il gate in ingresso rifiuta nuove chiamate, letture/scritture di proprietà e task Netron con `SHUTTING_DOWN`. Il lavoro già ammesso rimane conteggiato fino a quando il relativo risultato o errore non è stato scritto sul trasporto. Il drenaggio ha una scadenza: non può garantire il completamento di un'operazione che si protrae oltre l'arresto.

Se una connessione si interrompe prima, i chiamanti in attesa ricevono `TransportLostError` con l'ID del pacchetto invece di attendere il timeout della richiesta. Una risposta persa non rivela se una mutazione sia stata confermata. Netron non la riesegue automaticamente: riconciliate tramite ID dell'operazione o stato e ritentate solo in base a un contratto di idempotenza definito dall'applicazione.

L'arresto di Netron annulla inoltre gli handshake non completati e i timer di riconnessione. Gli stream di lunga durata e le sottoscrizioni agli eventi appartengono alla connessione originale e devono essere riaperti esplicitamente; utilizzate un journal durevole o un outbox quando i messaggi devono sopravvivere a quella connessione.

## Task di arresto personalizzati {#custom-shutdown-tasks}

Per i task che non appartengono a un singolo provider, registrateli direttamente sull'applicazione:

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

`ShutdownPriority` è un enum numerico (valore inferiore = esecuzione prioritaria): `First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`, `Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`, `Last (100)`.

### Completamento e scadenze {#completion-and-deadlines}

Un handler di arresto che restituisce una rejection ha terminato la propria esecuzione. Se non è critico, Titan registra il fallimento e prosegue con la pulizia. Un handler la cui scadenza si esaurisce potrebbe invece star ancora scrivendo o utilizzando delle dipendenze. Tale esito costituisce un arresto incompleto, anche quando `critical` è `false`: i task successivi e le fasi di rilascio non vengono avviati e l'arresto fallisce con `LifecycleTimeoutError`. Un controller standalone termina con un codice diverso da zero. Le fasi fallite non emettono `phase-finish`.

I task paralleli già ammessi vengono attesi entro il budget della fase. I task sequenziali ricevono direttamente il budget residuo della fase (limitato dall'eventuale timeout più breve del task) utilizzando una temporizzazione monotonica tramite `performance.now()`; se il budget della fase scade prima dell'inizio di un task sequenziale, `LifecycleController` emette `phase-timeout` senza `taskName` e lancia `LifecycleTimeoutError`, e anche un blocco sincrono che supera il limite di un task viene segnalato al momento della risoluzione. I fallimenti critici preservano le proprie cause; più fallimenti vengono aggregati. Application utilizza lo stesso risultato del controller, senza un secondo timer né inferenze dagli eventi di telemetria. I chiamanti ricevono lo stesso contratto di completamento sia che usino il controller standalone sia che usino i task di arresto di Application.

Una scadenza non può terminare codice JavaScript arbitrario né annullare una scrittura remota. Gli host embedded devono trattare un arresto incompleto come un fallimento ed evitare di riutilizzare o rilasciare risorse a cui il lavoro non terminato potrebbe ancora accedere. La policy esplicita di arresto forzato è separata dal completamento controllato. Non ritentate un effetto applicativo andato in timeout senza evidenza da parte del destinatario o un contratto di idempotenza.

## La garanzia di terminazione forzata {#the-hard-exit-guarantee}

Il coordinatore esegue un timer watchdog per l'intero arresto:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se il timer scatta prima che l'arresto sia completato, il processo termina con un codice diverso da zero. Un handler che si comporta in modo anomalo non può mantenere il processo in vita indefinitamente.

> **Perché è importante.** Una singola chiamata `await db.disconnect()` che rimane bloccata perché la connessione è semichiusa può mandare in deadlock l'intero processo. In produzione questo significa che il ciclo di riavvio dell'orchestratore si blocca, il deploy resta appeso e il reperibile viene allertato. La terminazione forzata è nettamente preferibile: un'uscita forzata è recuperabile, un blocco indefinito no.

## Disabilitazione del binding automatico {#disabling-auto-binding}

Se incorporate Titan all'interno di un processo Node.js più ampio (harness di test, un altro framework, un renderer Electron), impostate `disableGracefulShutdown: true`. Titan non registrerà i gestori dei segnali e dovrete chiamare `app.stop()` manualmente.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Osservabilità {#observability}

Il coordinatore di arresto emette questi eventi attraverso l'event bus di Application:

| Evento                                  | Payload                   |
| --------------------------------------- | ------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`     |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`         |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`     |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`       |

I tempi per singola fase transitano attraverso `ApplicationEvent.LifecyclePhaseEvent` (un `LifecyclePhaseEvent` con `phase`, `kind` e i campi di temporizzazione), che è il punto corretto in cui raccogliere gli istogrammi di durata. Sottoscrivetevi in produzione per registrare gli esiti dell'arresto:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-pattern {#anti-patterns}

- **Lavoro di lunga durata al di fuori di `onStop`/`onDestroy`.** Tutto ciò che deve eseguire operazioni di pulizia all'arresto deve essere collegato tramite le interfacce del ciclo di vita, non avviato con `setTimeout`.
- **Catturare gli errori nei task di arresto e proseguire.** Un task fallito deve fallire (lasciando che il coordinatore prosegua o effettui l'escalation), non ignorare silenziosamente l'errore. Il coordinatore isola già i fallimenti.
- **Avviare nuovo lavoro asincrono durante l'arresto.** Il framework non può attendere promise che non vengono restituite. Se avviate qualcosa con `setTimeout` durante l'arresto, verrà interrotto alla terminazione forzata.
- **Codice sincrono bloccante di lunga durata.** Il coordinatore può applicare timeout solo al lavoro asincrono. Un ciclo CPU sincrono da 30 s non verrà interrotto.
