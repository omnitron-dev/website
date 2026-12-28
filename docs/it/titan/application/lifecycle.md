---
sidebar_position: 2
id: "it/titan/application/lifecycle"
slug: "/it/docs/titan/application/lifecycle"
title: "Ciclo di vita"
description: "OnInit, OnStart, OnStop, OnDestroy — quando viene eseguito ciascun hook, in che ordine e cosa inserirvi."
locale: "it"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Ciclo di vita {#lifecycle}

Ogni provider nel container ha la possibilità di partecipare al ciclo di vita dell'applicazione. Quattro interfacce hook, eseguite in ordine di dipendenza, con contratti tipizzati.

## I quattro hook {#the-four-hooks}

| Interfaccia   | Metodo        | Quando viene eseguito                                                                          |
| ------------- | ------------- | ---------------------------------------------------------------------------------------------- |
| `OnInit`      | `onInit()`    | Dopo che il container risolve il provider; prima di `onStart`                                  |
| `OnStart`     | `onStart()`   | Dopo il completamento di tutti gli `onInit`; una volta che l'app entra nello stato di esecuzione |
| `OnStop`      | `onStop()`    | Quando viene eseguito `app.stop()`; in ordine di dipendenza **inverso**                        |
| `OnDestroy`   | `onDestroy()` | Fase finale di pulizia; dopo `onStop`                                                          |

Il diagramma seguente mostra le fasi degli hook rispetto all'asse pubblico di `ApplicationState` (`created → starting → started → stopping → stopped`, oltre a `failed`). `onInit` viene eseguito all'interno della transizione `starting` (principalmente durante l'inizializzazione eager — vedi [Bootstrap](./bootstrap.md)):

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implementa solo quelli che ti servono. Un provider senza hook va benissimo: viene costruito e utilizzato normalmente, senza eseguire alcun codice del ciclo di vita.

## Quando usare ciascun hook {#when-to-use-which}

- **`onInit`** — lavoro che produce stato da cui dipendono i *consumer del tuo costruttore*. Riscaldamento della cache, validazione degli schemi, precompilazione dei decoder. Viene eseguito prima che qualsiasi servizio che dipende da te possa completare *il proprio* `onInit`.
- **`onStart`** — lavoro che apre risorse esterne o avvia attività in background. Pool di connessioni al database, client Redis, registrazione di job pianificati, file watcher.
- **`onStop`** — chiude ciò che `onStart` ha aperto. Completa il lavoro in corso (in-flight). Cancella i timer.
- **`onDestroy`** — pulizia finale. Svuota i buffer. Scrive l'ultimo stato su disco. **Non avviare nuovo lavoro qui.**

## Firme degli hook {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

Tutti e quattro i metodi possono essere `async`. Il framework attende ciascuno di essi. Le firme sono `() => void | Promise<void>`.

## Hook contrassegnati da decoratori {#decorator-marked-hooks}

I decoratori equivalenti a `OnInit` e `OnDestroy` sono `@PostConstruct` e `@PreDestroy`:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` equivale a `OnInit.onInit()`; `@PreDestroy` equivale a `OnDestroy.onDestroy()`. Per `OnStart` e `OnStop`, implementa la forma tramite interfaccia — non esistono decoratori equivalenti, ed è una scelta intenzionale (il confine tra start e stop è semanticamente distinto e l'interfaccia impone una scelta esplicita).

## Garanzie sull'ordine delle dipendenze {#dependency-order-guarantees}

Dato:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

L'ordine del ciclo di vita è:

| Fase        | Ordine                                                                |
| ----------- | --------------------------------------------------------------------- |
| `onInit`    | `A`, poi `B` e `D` in parallelo, poi `C`                              |
| `onStart`   | Uguale a `onInit`                                                     |
| `onStop`    | `C`, poi `B` e `D` in parallelo, poi `A`                              |
| `onDestroy` | Ordine inverso; coordinamento a fasi — vedi [Arresto](./shutdown.md)  |

**Garanzia.** Il tuo `onInit` non verrà chiamato finché ogni provider da cui dipende il tuo costruttore non avrà completato `onInit`. Il tuo `onStop` verrà chiamato prima che venga chiamato `onStop` su qualsiasi provider da cui dipende il tuo costruttore.

## Semantica dei fallimenti {#failure-semantics}

- **Fallimento in `onInit` o `onStart`** — l'avvio viene interrotto. I moduli che hanno già completato `onStart` vengono annullati (rollback) tramite il loro `onStop` in ordine inverso, il container viene rilasciato, l'app passa allo stato `Failed` e `start()` rifiuta con l'errore originale (i fallimenti dei moduli vengono incapsulati con il nome del modulo e la fase che ha fallito).
- **Fallimento in `onStop`** — lo spegnimento prosegue. Il fallimento viene registrato nei log con il nome del provider che ha fallito; viene eseguito `onStop` del provider successivo. Un `onStop` fallito non deve lasciare bloccate risorse detenute da altri provider.
- **Fallimento in `onDestroy`** — identico a `onStop`. Lo spegnimento a fasi ha comunque un timeout rigido; vedi [Arresto](./shutdown.md).

## Hook del ciclo di vita a livello di applicazione {#application-level-lifecycle-hooks}

L'interfaccia `IApplication` espone inoltre semplici metodi di registrazione per hook ad-hoc (non legati a un provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Sono utili per configurazioni a livello di applicazione che non appartengono a nessun singolo modulo (ad es. il binding di un SDK di terze parti).

## Anti-pattern {#anti-patterns}

- **Cicli di sleep negli hook del ciclo di vita.** Se ti ritrovi a scrivere `while (!this.ready) await sleep(100)`, stai invertendo la dipendenza. Fai in modo che ciò che produce lo stato di pronto sia una dipendenza di questo provider; il framework si occuperà di sequenziarlo per te.
- **Stato condiviso tra provider in `onInit`.** Leggere lo stato di un altro provider durante `onInit` è un comportamento non definito: l'altro provider potrebbe non aver ancora completato il proprio `onInit`. Se proprio necessario, usa `onStart` per accedere allo stato di altri provider.
- **Lanciare eccezioni per condizioni ritentabili.** Un errore lanciato interrompe l'avvio. Se un database è temporaneamente non disponibile all'avvio, conviene che `onStart` ritenti con backoff (usa l'helper `computeBackoff` in `@omnitron-dev/titan/utils`), anziché far terminare il processo con un crash.
- **Coordinamento dello spegnimento standalone.** Quando esegui worker al di fuori di `Application`, usa direttamente `LifecycleController` da `@omnitron-dev/titan/lifecycle` — vedi [Arresto controllato](./shutdown.md#standalone-lifecycle-controller).
- **Dimenticare `onStop`.** Tutto ciò che hai aperto in `onStart` deve essere chiuso in `onStop`. Il framework non può rilasciare descrittori di file, socket o handle dei timer al posto tuo.
