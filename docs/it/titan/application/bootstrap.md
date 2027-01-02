---
sidebar_position: 1
id: "it/titan/application/bootstrap"
slug: "/it/docs/titan/application/bootstrap"
title: "Avvio (Bootstrap)"
description: "Come vengono eseguiti concretamente Application.create e start."
locale: "it"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Avvio (Bootstrap) {#bootstrap}

Il bootstrap è il ponte tra «ho una classe» e «ho un servizio in
esecuzione». Tre fasi, in quest'ordine.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Fase 1 — `Application.create(...)` {#step-1--applicationcreate}

Due overload:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Helper correlati:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` non è `Application.create`.** Sia la root del pacchetto sia
> `@omnitron-dev/titan/application` esportano lo stesso wrapper sincrono sottile
> `createApp` attorno al costruttore (`new Application(options)`). **Non**
> registra un modulo principale, né moduli core, né esegue l'auto-discovery:
> queste operazioni avvengono all'interno della factory asincrona
> `Application.create` (oppure in modo lazy durante `start()`).
> Usa `Application.create({ modules: [...] })` quando vuoi l'intero
> cablaggio fin da subito.

Cosa succede dentro `create`:

1. **Istanza di Application** — `new Application(options)` costruisce
   l'istanza con il proprio container, la macchina a stati del ciclo di vita,
   il registro dei moduli e il coordinatore di arresto.
2. **Registrazione del modulo principale** — se hai passato una classe modulo
   come primo argomento, viene registrata.
3. **Servizi core** — a meno che `disableCoreModules: true` non sia impostato,
   vengono registrati `ConfigModule`, `LoggerModule` **e** un'istanza
   singleton di `Netron` (`NETRON_TOKEN`, configurata da `config.netron`).
4. **Auto-discovery** — se `autoDiscovery: true` o `scanPaths` è
   impostato, i moduli vengono scoperti dal filesystem (disattivato per impostazione predefinita).
5. **Moduli aggiuntivi** — tutto ciò che è presente in `options.modules` viene
   registrato subito dopo; tutto ciò che è presente in `options.imports` viene
   importato tramite token.
6. **Provider a livello di root** — se `options.providers` è impostato, ogni
   tupla `[token, providerDef]` viene registrata direttamente nel container
   (senza `{ override: true }`, quindi la collisione con un token di un modulo
   esistente genera `DuplicateRegistrationError`).
7. **Inizializzazione eager dei singleton** — viene eseguito
   `container.eagerlyInitialize()`, che risolve i singleton eager (eseguendo
   i relativi hook `@PostConstruct` / `onInit()` proprio in questo punto: se
   `onInit()` di un provider eager lancia un'eccezione, `Application.create()`
   stessa viene rigettata prima che `app.start()` venga raggiunto).

Dopo che `create` restituisce il risultato, il container è cablato e i provider
eager sono inizializzati, mentre gli hook `onStart` dei moduli non sono ancora
scattati. Lo stato è `Created`.

## Fase 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Cosa succede, in ordine:

1. **Transizione di stato** — `Created → Starting`. La macchina a stati del
   ciclo di vita prende il controllo.
2. **Fase `onInit` (provider)** — i provider singleton eager hanno già eseguito
   `onInit` / `@PostConstruct` in modalità fail-fast e in **ordine di dipendenza**
   durante `eagerlyInitialize()` di `Application.create()`; al termine di `start()`,
   `container.initialize()` raccoglie eventuali hook non ancora inizializzati
   in modo concorrente tramite `Promise.all` (catturando e registrando nei log
   gli errori degli hook senza interrompere l'avvio).
3. **Fase `onStart` (moduli e hook dell'app)** — ogni classe `@Module`
   registrata che implementa `onStart(app)` viene eseguita in ordine di
   dipendenza dei moduli, seguita dalle callback `app.onStart()`. (Nexus DI
   **non** chiama `onStart()` sui singoli provider `@Injectable()` / `@Service()`
   — vedi [Ciclo di vita](./lifecycle.md).)
4. **Transizione di stato** — `Starting → Started`.

Dopo la risoluzione di `start`, i provider hanno eseguito `onInit` e i moduli
hanno eseguito `onStart`. L'applicazione è **attiva**.

> **Nota implementativa.** L'esecuzione fail-fast e ordinata per dipendenze di
> `onInit` / `@PostConstruct` sui provider avviene durante `eagerlyInitialize()`
> di `Application.create()`, mentre la passata `container.initialize()` alla
> fine di `start()` invoca eventuali hook rimasti non inizializzati in modo
> concorrente tramite `Promise.all` e registra nei log gli errori senza
> interrompere l'avvio. Gli hook `onStart(app)` dei moduli vengono eseguiti in
> sequenza in ordine di dipendenza durante `start()`. Su cosa puoi fare
> affidamento: i singleton eager completano `onInit` in ordine di dipendenza
> prima che venga eseguito qualsiasi `onStart` dei moduli. Non dipendere
> dall'interleaving temporale assoluto tra le fasi di provider non correlati.

Un fallimento in qualsiasi fase interrompe l'avvio, esegue il rollback dei
moduli che hanno raggiunto `onStart` (in ordine inverso) tramite il loro
`onStop`, rilascia il container, effettua la transizione a `Failed` e rigetta
la promise con l'errore originale.

## Fase 3 — in esecuzione {#step-3--running}

Tra `start` e `stop`, l'applicazione non fa quasi nulla da sola. Il kernel
rimane in attesa, ascoltando:

- Una chiamata a `stop()`.
- Un segnale del sistema operativo associato (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Un'eccezione non catturata o una promise rejection non gestita (configurabile).

Quando uno di questi eventi si verifica, il kernel effettua la transizione a
`Stopping` ed esegue il coordinatore di arresto (vedi [Arresto](./shutdown.md)).

## Varianti utili {#useful-variants}

### `createAndStartApp` — quando vuoi entrambe le chiamate insieme {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

Firma (dal sorgente reale):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

La funzione chiama `createApp(...)`, registra ogni istanza `IModule` nell'elenco
tramite `app.use()`, poi attende `app.start()`. Passa qui oggetti `IModule`
già istanziati (non costruttori di classi); per classi decorate con `@Module` o
moduli dinamici (`forRoot()`), usa `Application.create({ modules: [AppModule] })`
seguito da `await app.start()`. Usa `createAndStartApp` quando disponi già di
istanze `IModule` e non hai bisogno dello stato intermedio `Created`.

### `titan()` — il punto di ingresso più semplice {#titan--the-simplest-entry-point}

La Simple API in `@omnitron-dev/titan/application` (l'export predefinito di
`@omnitron-dev/titan/application`; la root del pacchetto `@omnitron-dev/titan`
non ha export predefinito) racchiude tutto:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Impostazioni predefinite intelligenti: logging leggibile in dev, JSON in prod,
arresto controllato abilitato, percorsi di scansione configurati. Usala per
prototipi e piccole app; per gli stack di produzione, usa `Application.create`
esplicitamente in modo che la configurazione sia visibile.

## Diagnostica di bootstrap {#bootstrap-diagnostics}

Imposta `debug: true` o `logging: { level: 'debug' }` per visualizzare ogni fase
nel log strutturato. Cerca i campi `phase` e `provider` per tracciare l'ordine
del ciclo di vita.

## Anti-pattern {#anti-patterns}

- **Chiamare `start` due volte.** Una volta che `app.state === 'started'`, una
  seconda chiamata a `app.start()` lancia `Conflict` (`409` —
  `'Application is already started or starting'`); solo le chiamate concorrenti
  mentre l'app è ancora in `Starting` convergono sulla promise di avvio in
  corso.
- **Scrivere nei log dai costruttori.** I costruttori vengono eseguiti durante
  la risoluzione del container, prima che `LoggerModule` sia stato avviato
  completamente. Usa invece `onInit` o `onStart`.
- **Aprire connessioni nei costruttori.** I costruttori dovrebbero essere
  leggeri. Apri le risorse costose in `onStart`.
- **Catturare gli errori di `start` e proseguire.** Un `start` fallito lascia
  l'app nello stato `Failed`. Rilancia l'errore e lascia che il supervisore
  riavvii il processo.
