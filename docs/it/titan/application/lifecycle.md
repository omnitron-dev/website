---
sidebar_position: 2
id: "it/titan/application/lifecycle"
slug: "/it/docs/titan/application/lifecycle"
title: "Ciclo di vita"
description: "OnInit, OnStart, OnStop, OnDestroy: quando viene eseguito ciascun hook, in quale ordine e cosa inserire in ognuno."
locale: "it"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Ciclo di vita {#lifecycle}

I provider e i moduli partecipano al ciclo di vita dell'applicazione
attraverso contratti di hook distinti:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI invoca
  `onInit()` / `initialize()` / `@PostConstruct` in fase di inizializzazione e
  `onDestroy()` / `dispose()` / `@PreDestroy` in fase di dismissione (se un provider
  definisce sia `dispose()` che `onDestroy()`, **viene eseguito solo `dispose()`**).
  Nexus DI **non** invoca `onStart()` o `onStop()` sui provider.
- **Moduli (`@Module` / `IModule`) e `Application`** — Titan invoca
  `onRegister(app)`, `onStart(app)` e `onStop(app)` sulle classi `@Module`
  registrate, oltre alle callback registrate tramite `app.onStart()` e `app.onStop()`.

## I quattro hook {#the-four-hooks}

| Interfaccia / Hook | Metodo | Proprietario | Quando viene eseguito |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Dopo che il container ha risolto il provider; prima di `onStart` del modulo |
| `IModule` (`OnStart`) | `onStart(app)` | Classi `@Module` e `app.onStart()` | Dopo `onInit` dei provider eager; quando l'app entra nello stato di esecuzione (`onRegister(app)` viene eseguito prima, durante la registrazione) |
| `IModule` (`OnStop`) | `onStop(app)` | Classi `@Module` e `app.onStop()` | Quando viene eseguito `app.stop()`; in ordine **inverso** rispetto alle dipendenze dei moduli |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Fase finale di dismissione del container DI; dopo `onStop` |

Il diagramma seguente mostra le fasi degli hook lungo l'asse pubblico
di `ApplicationState` (`created → starting → started → stopping →
stopped`, oltre a `failed`). `onInit` viene eseguito all'interno della transizione
`starting` (principalmente durante l'inizializzazione eager — vedi [Bootstrap](./bootstrap.md)):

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

Implementa solo quelli che ti servono. Un provider privo di hook va benissimo:
viene istanziato e utilizzato senza eseguire alcun codice del ciclo di vita.

## Quando usare ciascun hook {#when-to-use-which}

- **`onInit` (provider)** — attività che producono stato da cui dipendono i *consumer
  del costruttore*. Riscaldamento della cache, validazione degli schemi, precompilazione
  di decoder. Viene eseguito prima che qualsiasi provider che dipende da te possa
  completare il *proprio* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — attività che aprono risorse esterne
  o avviano processi in background una volta completato il wiring DI.
  Pool di connessioni al database, client Redis, registrazione di job pianificati,
  file watcher.
- **`onStop` (`@Module` / `app.onStop`)** — chiude ciò che `onStart` ha aperto.
  Completa il draining delle operazioni in corso. Annulla i timer.
- **`onDestroy` / `dispose` (provider)** — pulizia finale delle risorse durante
  la dismissione del container. Svuota i buffer, chiude gli handle. **Non avviare nuovo lavoro qui.**

## Firme degli hook {#hook-signatures}

I provider implementano `onInit()` / `onDestroy()` (oppure `@PostConstruct` /
`@PreDestroy`):

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

Tutti i metodi hook possono essere `async`. Il framework attende il completamento di ciascuno. Gli hook dei provider
non accettano argomenti; gli hook `onRegister` / `onStart` / `onStop` dei moduli ricevono
l'istanza `IApplication`.

## Hook contrassegnati da decoratori {#decorator-marked-hooks}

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

`@PostConstruct` è equivalente a `OnInit.onInit()`; `@PreDestroy`
è equivalente a `OnDestroy.onDestroy()` (ricorda: se un provider definisce
`dispose()`, Nexus DI chiama `dispose()` anziché `onDestroy()`). Per le fasi
di avvio e arresto dei moduli, implementa `onStart(app)` / `onStop(app)` sulla tua classe `@Module`
(oppure registra `app.onStart()` / `app.onStop()`): non esistono equivalenti tramite
decoratore, e gli hook `onStart` / `onStop` sui provider `@Injectable()` o `@Service()`
non vengono invocati da Nexus DI.

## Garanzie sull'ordine delle dipendenze {#dependency-order-guarantees}

Dato:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

L'ordine del ciclo di vita è:

| Fase     | Ordine                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit`  | `A`, poi `B` e `D` in parallelo, poi `C`                    |
| `onStart` | Come `onInit`                                               |
| `onStop`  | `C`, poi `B` e `D` in parallelo, poi `A`                    |
| `onDestroy` | Ordine inverso; coordinamento a fasi — vedi [Arresto](./shutdown.md) |

**Garanzia.** Il tuo `onInit` non verrà chiamato finché ogni provider
da cui dipende il tuo costruttore non avrà completato `onInit`. Il tuo `onStop`
verrà chiamato prima che venga chiamato `onStop` su qualsiasi provider da cui dipende
il tuo costruttore.

## Semantica dei fallimenti {#failure-semantics}

- **Errore in `onInit` o `onStart`** — l'avvio viene interrotto. I moduli
  che hanno già completato `onStart` vengono annullati tramite il loro `onStop`
  in ordine inverso, il container viene dismesso, l'app passa allo stato
  `Failed` e `start()` viene rifiutata con l'errore originale (gli errori dei
  moduli vengono incapsulati con il nome del modulo e la fase che ha fallito).
- **Errore in `onStop`** — l'arresto prosegue. L'errore viene
  registrato nei log con il nome del provider interessato; viene poi eseguito
  `onStop` del provider successivo. Un fallimento in `onStop` non deve lasciare bloccate
  le risorse detenute da altri provider.
- **Errore in `onDestroy`** — stesso comportamento di `onStop`. L'arresto a fasi
  ha comunque un timeout rigoroso; vedi
  [Arresto](./shutdown.md).

## Hook del ciclo di vita a livello di applicazione {#application-level-lifecycle-hooks}

L'interfaccia `IApplication` espone inoltre semplici metodi di registrazione
per hook ad hoc (non legati a un provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Sono utili per configurazioni a livello applicativo che non appartengono a un
singolo modulo (ad esempio, il binding di un SDK di terze parti).

## Anti-pattern {#anti-patterns}

- **Cicli di sleep negli hook del ciclo di vita.** Se ti ritrovi a scrivere
  `while (!this.ready) await sleep(100)`, stai invertendo la
  dipendenza. Rendi ciò che produce lo stato di readiness una dipendenza
  di questo provider: il framework gestirà la sequenza per te.
- **Stato tra provider diversi in `onInit`.** Leggere lo stato di un altro provider
  durante `onInit` produce un comportamento indefinito: l'altro provider
  potrebbe non aver ancora completato il proprio `onInit`. Se necessario, usa `onStart` per
  gestire stati condivisi tra provider.
- **Lanciare eccezioni per condizioni ritentabili.** Un errore lanciato interrompe
  l'avvio. Se un database è temporaneamente non disponibile al boot, è preferibile che
  `onStart` riprovi con backoff (usa l'helper `computeBackoff`
  in `@omnitron-dev/titan/utils`), invece di far terminare il processo.
- **Coordinamento dell'arresto in modalità standalone.** Quando esegui worker al di fuori di `Application`,
  usa direttamente `LifecycleController` da `@omnitron-dev/titan/lifecycle` — vedi
  [Arresto controllato](./shutdown.md#standalone-lifecycle-controller).
- **Dimenticare `onStop`.** Tutto ciò che hai aperto in `onStart` deve essere
  chiuso in `onStop`. Il framework non può rilasciare descrittori di file,
  socket o handle di timer al posto tuo.
