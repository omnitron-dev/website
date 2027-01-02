---
sidebar_position: 2
id: "it/titan/application/lifecycle"
slug: "/it/docs/titan/application/lifecycle"
title: "Ciclo di vita"
description: "OnInit, OnStart, OnStop, OnDestroy — quando viene eseguito ciascuno, in che ordine e cosa inserire in ognuno."
locale: "it"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Ciclo di vita {#lifecycle}

I provider e i moduli partecipano al ciclo di vita dell'applicazione tramite
contratti di hook distinti:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI invoca
  `onInit()` / `initialize()` / `@PostConstruct` all'inizializzazione e
  `onDestroy()` / `dispose()` / `@PreDestroy` alla dismissione (se un provider
  definisce sia `dispose()` sia `onDestroy()`, **viene eseguito solo `dispose()`**).
  Nexus DI **non** invoca `onStart()` o `onStop()` sui provider.
- **Moduli (`@Module` / `IModule`) e `Application`** — Titan invoca
  `onRegister(app)`, `onStart(app)` e `onStop(app)` sulle classi `@Module`
  registrate, oltre alle callback registrate tramite `app.onStart()` e `app.onStop()`.

## I quattro hook {#the-four-hooks}

| Interfaccia / Hook | Metodo | Proprietario | Quando viene eseguito |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Dopo che il container risolve il provider (i singleton eager vengono eseguiti durante `Application.create()`); prima di `onStart` dei moduli |
| `IModule` (`OnStart`) | `onStart(app)` | Classi `@Module` e `app.onStart()` | Sequenzialmente nell'ordine delle dipendenze dei moduli durante `app.start()` (`onRegister(app)` viene eseguito durante `app.start()` immediatamente prima di `onStart(app)` di ciascun modulo) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Durante `app.stop()` **prima** di `onStop` / `onDestroy` dei moduli (in modo che i provider possano svuotarsi mentre i pool gestiti dai moduli restano aperti) |
| `IModule` (`OnStop`) | `onStop(app)` | Classi `@Module` e `app.onStop()` | Durante `app.stop()` **dopo** la dismissione dei provider (`destroyInstances()`), sequenzialmente in ordine **inverso** rispetto alle dipendenze dei moduli, seguito dall'arresto di Netron e dalla pulizia |

Il diagramma seguente mostra le fasi degli hook lungo l'asse pubblico
`ApplicationState` (`created → starting → started → stopping →
stopped`, oltre a `failed`). `onInit` dei provider eager viene eseguito durante
`Application.create()` (con eventuali inizializzazioni rimanenti completate durante `start()`), e
durante `stop()` Titan esegue gli hook `app.onStop` → task di arresto →
`onDestroy` / `dispose` dei provider → `onStop` / `onDestroy` dei moduli → arresto di Netron →
pulizia:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implementa solo quelli di cui hai bisogno. Un provider senza hook va benissimo —
viene istanziato e utilizzato; non viene eseguito alcun codice del ciclo di vita per esso.

## Quando usare ciascuno {#when-to-use-which}

- **`onInit` (provider)** — lavoro che produce uno stato da cui dipendono i
  *consumer del tuo costruttore*. Riscaldamento della cache, validazione degli schemi,
  precompilazione di decoder. Viene eseguito prima che qualsiasi provider che dipende da te possa
  terminare il *proprio* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — lavoro che apre risorse
  esterne o avvia attività in background una volta completato il wiring della DI.
  Pool di connessioni al database, client Redis, registrazione di job pianificati,
  file watcher.
- **`onStop` (`@Module` / `app.onStop`)** — chiudere ciò che `onStart` ha aperto.
  Completare il lavoro in corso (drain). Annullare i timer.
- **`onDestroy` / `dispose` (provider)** — pulizia finale delle risorse durante
  la dismissione del container. Svuotare i buffer (flush), chiudere gli handle. **Non avviare nuovo lavoro qui.**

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

Tutti i metodi hook possono essere `async`. Il framework attende ciascuno di essi. Gli hook dei provider non accettano
argomenti; gli hook `onRegister` / `onStart` / `onStop` dei moduli ricevono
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
`dispose()`, Nexus DI chiama `dispose()` invece di `onDestroy()`). Per le fasi di
avvio/arresto dei moduli, implementa `onStart(app)` / `onStop(app)` nella tua classe `@Module`
(oppure registra `app.onStart()` / `app.onStop()`) — non esistono equivalenti tramite
decoratore e `onStart` / `onStop` sui provider `@Injectable()` o `@Service()`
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
| `onInit` (provider) | Ordine topologico delle dipendenze (`A`, poi `B` e `D` dopo `A`, poi `C` dopo `B`) |
| `onStart` (moduli)  | Ordine topologico **sequenziale** dei moduli (`A`, poi `B`, `D`, `C`) |
| `onDestroy` / `dispose` (provider) | Viene eseguito **prima** di `onStop` dei moduli affinché i provider in fase di drenaggio possano ancora usare i pool gestiti dai moduli |
| `onStop` / `onDestroy` (moduli) | Ordine topologico inverso **sequenziale** dei moduli (`C`, `D`, `B`, poi `A`) |

**Garanzia.** Il metodo `onInit` del tuo provider non verrà chiamato finché ogni provider
da cui dipende il tuo costruttore non avrà terminato `onInit`. Durante l'arresto, i
provider DI vengono dismessi prima che i moduli eseguano `onStop` in ordine inverso rispetto alle dipendenze,
e gli hook dei moduli vengono eseguiti sequenzialmente (senza mai entrare in race condition con moduli fratelli).

## Semantica dei fallimenti {#failure-semantics}

- **Fallimento in `onInit` o `onStart`** — un provider singleton eager il cui
  `onInit` lancia un'eccezione durante `eagerlyInitialize()` di `Application.create()` rifiuta
  immediatamente `Application.create()` (mentre eventuali hook rimanenti raccolti da
  `container.initialize()` alla fine di `start()` catturano e registrano gli errori nei log senza
  interrompere l'avvio). Un fallimento in `onStart` del modulo o dell'app interrompe l'avvio: i moduli
  che hanno già completato `onStart` vengono annullati (rollback) tramite il rispettivo `onStop`
  in ordine inverso, il container viene dismesso, l'app passa allo stato
  `Failed` e `start()` viene rifiutata con l'errore originario (i fallimenti dei moduli
  vengono incapsulati con il nome del modulo e la fase che ha fallito).
- **Fallimento in `onStop`** — durante l'arresto controllato (comportamento predefinito), i fallimenti
  di `onStop` dei moduli vengono registrati nei log e l'arresto continua affinché un modulo in errore non
  lasci bloccate le risorse detenute da altri moduli. Chiamare `app.stop({ graceful: false })`
  (senza `force: true`) rilancia gli errori di `onStop` dei moduli.
- **Fallimento in `onDestroy`** — uguale a `onStop` controllato. L'arresto
  a fasi prevede comunque un timeout rigido; vedi
  [Arresto](./shutdown.md).

## Hook del ciclo di vita a livello di applicazione {#application-level-lifecycle-hooks}

L'interfaccia `IApplication` espone anche semplici metodi di registrazione
per hook ad-hoc (non legati a un provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Questi sono utili per la configurazione a livello di app che non appartiene a nessun
singolo modulo (ad es. il binding di un SDK di terze parti).

## Anti-pattern {#anti-patterns}

- **Cicli di sleep negli hook del ciclo di vita.** Se ti ritrovi a scrivere
  `while (!this.ready) await sleep(100)`, stai invertendo la
  dipendenza. Fai in modo che ciò che produce lo stato di disponibilità sia una dipendenza
  di questo provider; il framework lo sequenzierà per te.
- **Stato condiviso tra provider in `onInit`.** Leggere lo stato di un altro provider
  durante `onInit` è un comportamento indefinito — l'altro provider
  potrebbe non aver ancora terminato il proprio `onInit`. Usa `onStart` per
  lo stato condiviso tra provider, se proprio devi.
- **Lanciare eccezioni per condizioni ritentabili.** Un errore lanciato interrompe
  l'avvio. Se un database è momentaneamente non disponibile al boot, conviene che
  `onStart` riprovi con backoff (usa l'helper `computeBackoff`
  in `@omnitron-dev/titan/utils`), anziché far crashare il processo.
- **Coordinamento dell'arresto standalone.** Quando esegui worker al di fuori di `Application`,
  usa direttamente `LifecycleController` da `@omnitron-dev/titan/lifecycle` — vedi
  [Arresto controllato](./shutdown.md#standalone-lifecycle-controller).
- **Dimenticare `onStop`.** Tutto ciò che hai aperto in `onStart` deve essere
  chiuso in `onStop`. Il framework non può rilasciare descrittori di file,
  socket o handle di timer al posto tuo.
