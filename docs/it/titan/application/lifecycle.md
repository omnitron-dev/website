---
sidebar_position: 2
id: "it/titan/application/lifecycle"
slug: "/it/docs/titan/application/lifecycle"
title: "Ciclo di vita"
description: "OnInit, OnStart, OnStop, OnDestroy — quando viene eseguito ciascun hook, in quale ordine e cosa inserire in ognuno."
locale: "it"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Ciclo di vita {#lifecycle}

Ogni provider nel container può partecipare al ciclo di vita
dell'applicazione. Quattro interfacce hook, eseguite in ordine di
dipendenza, con contratti tipizzati.

## I quattro hook {#the-four-hooks}

| Interfaccia   | Metodo            | Quando viene eseguito                                                    |
| ------------- | ----------------- | ------------------------------------------------------------------------ |
| `OnInit`      | `onInit()`        | Dopo che il container ha risolto il provider; prima di `onStart`         |
| `OnStart`     | `onStart()`       | Dopo il completamento di tutti gli `onInit`; quando l'app entra nello stato di esecuzione |
| `OnStop`      | `onStop()`        | Quando viene eseguito `app.stop()`; in ordine **inverso** di dipendenza  |
| `OnDestroy`   | `onDestroy()`     | Fase di pulizia finale; dopo `onStop`                                    |

Il diagramma seguente mostra le fasi degli hook rispetto all'asse
pubblico `ApplicationState` (`created → starting → started → stopping →
stopped`, più `failed`). `onInit` viene eseguito all'interno della
transizione `starting` (principalmente durante l'inizializzazione eager
— consulta [Bootstrap](./bootstrap.md)):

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

Implementa solo gli hook di cui hai bisogno. Un provider privo di hook è
perfettamente valido: viene istanziato e utilizzato senza che venga
eseguito alcun codice di ciclo di vita.

## Quando usare ciascun hook {#when-to-use-which}

- **`onInit`** — lavoro che produce lo stato da cui dipendono i
  *consumer del costruttore*. Riscaldamento della cache, validazione
  degli schemi, precompilazione di decoder. Viene eseguito prima che
  qualsiasi servizio che dipende da te possa completare il *proprio*
  `onInit`.
- **`onStart`** — lavoro che apre risorse esterne o avvia attività in
  background. Pool di connessioni al database, client Redis,
  registrazione di job pianificati, file watcher.
- **`onStop`** — chiusura di ciò che è stato aperto in `onStart`.
  Drenaggio del lavoro in corso. Annullamento dei timer.
- **`onDestroy`** — pulizia finale. Svuotamento dei buffer. Scrittura su
  disco dell'ultimo stato. **Non avviare nuove operazioni qui.**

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

Tutti e quattro i metodi possono essere `async`. Il framework attende il
completamento di ciascuno. Le firme sono `() => void | Promise<void>`.

## Hook basati su decoratori {#decorator-marked-hooks}

Gli equivalenti tramite decoratore di `OnInit` e `OnDestroy` sono
`@PostConstruct` e `@PreDestroy`:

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

`@PostConstruct` equivale a `OnInit.onInit()`; `@PreDestroy` equivale a
`OnDestroy.onDestroy()`. Per `OnStart` e `OnStop`, implementa la forma a
interfaccia: non esistono decoratori equivalenti per scelta progettuale
(il confine tra avvio e arresto è semanticamente distinto e
l'interfaccia impone esplicitamente questa decisione).

## Garanzie sull'ordine di dipendenza {#dependency-order-guarantees}

Supponendo:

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
| `onDestroy` | Ordine inverso; coordinamento a fasi — consulta [Arresto](./shutdown.md) |

**Garanzia.** Il tuo `onInit` non verrà chiamato finché ogni provider da
cui dipende il tuo costruttore non avrà completato `onInit`. Il tuo
`onStop` verrà chiamato prima che venga chiamato `onStop` su qualsiasi
provider da cui dipende il tuo costruttore.

## Semantica dei fallimenti {#failure-semantics}

- **Fallimento in `onInit` o `onStart`** — l'avvio viene interrotto. I
  moduli che hanno già completato `onStart` vengono annullati tramite il
  loro `onStop` in ordine inverso, il container viene rilasciato, l'app
  passa allo stato `Failed` e `start()` viene rifiutata con l'errore
  originale (i fallimenti dei moduli vengono incapsulati con il nome del
  modulo e la fase che ha fallito).
- **Fallimento in `onStop`** — l'arresto prosegue. Il fallimento viene
  registrato nei log con il nome del provider interessato; viene quindi
  eseguito `onStop` del provider successivo. Un `onStop` fallito non
  deve lasciare bloccate le risorse detenute da altri provider.
- **Fallimento in `onDestroy`** — stesso comportamento di `onStop`.
  L'arresto a fasi ha in ogni caso un timeout rigido; consulta
  [Arresto](./shutdown.md).

## Hook di ciclo di vita a livello applicativo {#application-level-lifecycle-hooks}

L'interfaccia `IApplication` espone inoltre semplici metodi di
registrazione per hook ad hoc (non legati a un provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Questi sono utili per la configurazione a livello applicativo che non
appartiene a nessun singolo modulo (ad es. l'inizializzazione di un SDK
di terze parti).

## Anti-pattern {#anti-patterns}

- **Cicli di attesa nei lifecycle hook.** Se ti ritrovi a scrivere
  `while (!this.ready) await sleep(100)`, stai invertendo la dipendenza.
  Rendi il componente che produce la disponibilità una dipendenza di
  questo provider; il framework ne gestirà la sequenza automaticamente.
- **Stato condiviso tra provider in `onInit`.** Leggere lo stato di un
  altro provider durante `onInit` produce un comportamento indefinito:
  l'altro provider potrebbe non aver ancora completato il proprio
  `onInit`. Se necessario, utilizza `onStart` per accedere allo stato di
  altri provider.
- **Lanciare eccezioni per condizioni ritentabili.** Un'eccezione non
  gestita interrompe l'avvio. Se un database non è temporaneamente
  disponibile al boot, `onStart` dovrebbe effettuare nuovi tentativi con
  backoff (usando l'helper `computeBackoff` in `utils/backoff`), anziché
  far terminare il processo in modo anomalo.
- **Dimenticare `onStop`.** Tutto ciò che viene aperto in `onStart` deve
  essere chiuso in `onStop`. Il framework non può rilasciare descrittori
  di file, socket o handle di timer al posto tuo.
