---
sidebar_position: 3
id: "it/titan/application/shutdown"
slug: "/it/docs/titan/application/shutdown"
title: "Arresto controllato"
description: "Arresto in fasi con garanzie di uscita forzata."
locale: "it"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# Arresto controllato {#graceful-shutdown}

I sistemi in produzione devono arrestarsi in modo pulito in tre condizioni:

1. L'orchestratore invia `SIGTERM` (deploy, scale-down, riavvio).
2. L'operatore ha premuto Ctrl-C (`SIGINT`).
3. Il supervisore di processo segnala un ricaricamento (`SIGHUP`).

Titan gestisce tutte e tre le condizioni tramite un coordinatore di arresto a fasi che garantisce un'uscita forzata entro `gracefulShutdownTimeout`, indipendentemente dal lavoro in corso.

## Arresto guidato dagli hook {#hook-driven-shutdown}

Per la maggior parte dei provider non è necessario registrare direttamente i task di arresto: si implementano `OnStop` e/o `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Il coordinatore di arresto esegue `onStop` in ordine inverso rispetto alle dipendenze, poi `onDestroy` nello stesso ordine, e infine applica la garanzia finale di uscita forzata.

## Attivazione dell'arresto {#triggering-shutdown}

| Sorgente                   | Effetto                                                     |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programmatico; motivo = `ShutdownReason.Manual`             |
| `SIGTERM`                  | Arresto standard dall'orchestratore; motivo = `SIGTERM`     |
| `SIGINT`                   | Ctrl-C; motivo = `SIGINT`                                   |
| `SIGHUP`                   | Ricaricamento; motivo = `SIGHUP`                            |
| Eccezione non catturata    | motivo = `UncaughtException`                                |
| Rejection non gestita      | motivo = `UnhandledRejection`                               |

Motivi (dall'enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Opzioni di `app.stop()` {#appstop-options}

`IShutdownOptions` ha forma `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Una chiamata diretta a `app.stop()` segnala sempre `ShutdownReason.Manual` agli handler dei task di arresto e all'evento `ShutdownComplete`. Le varianti di motivo (`SIGTERM`, `Maintenance`, …) provengono dal percorso su segnale o programmatico che invoca il punto di ingresso interno `shutdown(reason)`, non da un campo `reason` su `stop()`.

## Svuotamento del lavoro di Netron {#draining-netron-work}

Prima della dismissione dei provider, il gate in ingresso rifiuta le nuove chiamate, le letture/scritture di proprietà e i task di Netron con `SHUTTING_DOWN`. Il lavoro già ammesso resta conteggiato finché il relativo risultato o errore non viene scritto sul trasporto. Lo svuotamento ha una scadenza; non può garantire il completamento di un'operazione che si protrae oltre la finestra di arresto.

Se una connessione cade prima, i chiamanti in attesa ricevono `TransportLostError` con l'ID del pacchetto anziché attendere il timeout della richiesta. Una risposta persa non indica se una mutazione sia stata confermata. Netron non la riesegue automaticamente. Riconciliate tramite ID operazione o stato e riprovate solo in presenza di un contratto di idempotenza definito dall'applicazione.

L'arresto di Netron annulla inoltre gli handshake non completati e i timer di riconnessione. Gli stream a lunga durata e le sottoscrizioni agli eventi appartengono alla connessione originale e devono essere riaperti esplicitamente; usate un journal durevole o un outbox quando i messaggi devono sopravvivere a quella connessione.

## Task di arresto personalizzati {#custom-shutdown-tasks}

Per i task che non appartengono a un singolo provider, registrateli direttamente nell'applicazione:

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

Un handler di arresto che effettua una reject ha terminato la propria esecuzione. Se non è critico, Titan ne registra il fallimento e prosegue con la pulizia. Un handler la cui scadenza spira potrebbe invece stare ancora scrivendo o utilizzando delle dipendenze. Tale esito costituisce un arresto incompleto, anche quando `critical` è false: i task successivi e le fasi di rilascio non vengono avviati e l'arresto viene rifiutato con `LifecycleTimeoutError`. Un controller standalone termina con un codice diverso da zero. Le fasi fallite non emettono `phase-finish`.

I task paralleli già ammessi vengono attesi congiuntamente entro il budget della fase. I fallimenti critici preservano le proprie cause; i fallimenti multipli vengono aggregati. L'applicazione utilizza lo stesso risultato del controller, senza un secondo timer né deduzioni basate sugli eventi di telemetria. I chiamanti ricevono lo stesso contratto di completamento sia che usino il controller standalone sia i task di arresto di Application.

Una scadenza non può interrompere codice JavaScript arbitrario né annullare una scrittura remota. Gli host incorporati devono trattare un arresto incompleto come un fallimento ed evitare di riutilizzare o rilasciare risorse a cui il lavoro non terminato potrebbe ancora accedere. La policy esplicita di arresto forzato è separata dal completamento controllato. Non riprovate un effetto di business scaduto per timeout senza una conferma dal destinatario o un contratto di idempotenza.

## La garanzia di uscita forzata {#the-hard-exit-guarantee}

Il coordinatore esegue un timer watchdog per l'intero arresto:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Se il timer scatta prima del completamento dell'arresto, il processo termina con un codice diverso da zero. Un handler difettoso non può mantenere il processo attivo all'infinito.

> **Perché è importante.** Una singola chiamata `await db.disconnect()` che rimane bloccata perché la connessione è semichiusa può mandare in deadlock l'intero processo. In produzione ciò significa che il ciclo di riavvio dell'orchestratore si blocca, il deploy resta appeso e il reperibile viene allertato. L'uscita forzata è nettamente preferibile: un'uscita forzata è recuperabile, un blocco indefinito no.

## Disabilitazione del binding automatico {#disabling-auto-binding}

Se incorporate Titan all'interno di un processo Node.js più ampio (un test harness, un altro framework, un renderer Electron), impostate `disableGracefulShutdown: true`. Titan non registrerà gli handler dei segnali; sarete voi a chiamare `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Osservabilità {#observability}

Il coordinatore di arresto emette questi eventi tramite il bus di eventi di Application:

| Evento                                  | Payload                                       |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Le tempistiche per singola fase passano attraverso `ApplicationEvent.LifecyclePhaseEvent`
(un `LifecyclePhaseEvent` con `phase`, `kind` e i campi temporali), che
è il punto adatto per gli istogrammi di durata. Effettuate la sottoscrizione in produzione per registrare
gli esiti degli arresti:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Anti-pattern {#anti-patterns}

- **Lavoro di lunga durata al di fuori di `onStop`/`onDestroy`.** Tutto ciò che richiede pulizia durante l'arresto deve essere agganciato tramite le interfacce del ciclo di vita, non avviato con `setTimeout`.
- **Catturare gli errori nei task di arresto e proseguire.** Un task fallito deve fallire (lasciando che il coordinatore prosegua o effettui un'escalation), non assorbire silenziosamente l'errore. Il coordinatore isola già i fallimenti.
- **Avviare nuovo lavoro asincrono durante l'arresto.** Il framework non può attendere promise che non vengono restituite. Se programmate qualcosa con `setTimeout` durante l'arresto, verrà interrotto all'uscita forzata.
- **Codice sincrono bloccante di lunga durata.** Il coordinatore può applicare timeout solo al lavoro asincrono. Un ciclo CPU sincrono di 30 s non verrà interrotto.
