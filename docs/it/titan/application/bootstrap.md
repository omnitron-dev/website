---
sidebar_position: 1
id: "it/titan/application/bootstrap"
slug: "/it/docs/titan/application/bootstrap"
title: "Avvio (Bootstrap)"
description: "Come vengono eseguiti concretamente Application.create + start."
locale: "it"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Avvio (Bootstrap) {#bootstrap}

Il bootstrap è il ponte tra «ho una classe» e «ho un servizio in esecuzione». Tre passaggi, in questo ordine.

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

## Passaggio 1 — `Application.create(...)` {#step-1--applicationcreate}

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

> **`createApp` non è `Application.create`.** La funzione `createApp` esportata
> dalla root del pacchetto è un sottile wrapper sincrono sopra il costruttore
> (`new Application(options)`). **Non** registra un modulo principale,
> né i moduli core, né esegue l'auto-discovery: tutto ciò avviene all'interno
> della factory asincrona `Application.create` (oppure in modo lazy durante
> `start()`). Usa `Application.create({ modules: [...] })` quando vuoi il
> cablaggio completo fin da subito. (Esiste una `createApp` distinta nella
> Simple API di `@omnitron-dev/titan/application` che *è* collegata ad
> `Application.create`, ma l'export dal barrel principale è quello sincrono.)

Cosa succede all'interno di `create`:

1. **Istanza dell'applicazione** — `new Application(options)` costruisce
   l'istanza con il relativo container, la macchina a stati del ciclo di
   vita, il registro dei moduli e il coordinatore di arresto.
2. **Registrazione del modulo principale** — se hai passato una classe di
   modulo come primo argomento, questa viene registrata.
3. **Moduli core** — a meno che non sia impostato `disableCoreModules: true`,
   vengono registrati `ConfigModule` e `LoggerModule`.
4. **Auto-discovery** — se è impostato `autoDiscovery: true` oppure
   `scanPaths`, i moduli vengono individuati dal filesystem (disattivato per
   impostazione predefinita).
5. **Moduli aggiuntivi** — tutto ciò che è presente in `options.modules` viene
   registrato subito dopo; tutto ciò che è in `options.imports` viene
   importato tramite token.
6. **Provider a livello root** — se è impostato `options.providers`, un modulo
   root sintetico li avvolge e li registra singolarmente nel container.
7. **Inizializzazione eager dei singleton** — viene eseguito
   `container.eagerlyInitialize()` in modo che le dipendenze tra moduli siano
   risolvibili al momento dell'attivazione degli hook del ciclo di vita.

Quando `create` restituisce il risultato, il container è completamente cablato
ma **nessun hook del ciclo di vita è ancora stato eseguito**. Lo stato è
`Created`.

## Passaggio 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Cosa succede, in ordine:

1. **Transizione di stato** — `Created → Starting`. La macchina a stati del
   ciclo di vita assume il controllo.
2. **Fase `onInit`** — ogni provider che implementa `OnInit` (o dispone di un
   metodo `@PostConstruct`) viene eseguito in **ordine di dipendenza**.
3. **Fase `onStart`** — ogni provider che implementa `OnStart` viene eseguito
   in ordine di dipendenza. È qui che la maggior parte dei moduli apre le
   connessioni esterne.
4. **Transizione di stato** — `Starting → Started`.

Una volta che `start` si risolve, su ogni provider sono stati invocati
`onInit` e `onStart`. L'applicazione è **attiva**.

> **Nota implementativa.** Le fasi sopra indicate costituiscono il *contratto*
> garantito dal framework, non una corrispondenza letterale 1:1 dell'ordine
> di chiamata interno a `_doStart`. In pratica, il container Nexus esegue la
> maggior parte degli hook `onInit` / `@PostConstruct` dei provider durante
> l'inizializzazione eager dei singleton all'interno di `Application.create`
> (e un passaggio finale `container.initialize()` alla fine di `start`), mentre
> gli hook `onStart` dei moduli vengono eseguiti durante `start`. Ciò su cui
> puoi fare affidamento è che l'`onInit` di un provider si completa prima del
> proprio `onStart`, ed entrambi rispettano l'ordine delle dipendenze. Non
> dipendere dall'interleaving temporale assoluto tra le fasi di provider non
> correlati.

Un errore in qualsiasi fase interrompe l'avvio, esegue il rollback dei moduli
che hanno raggiunto `onStart` (in ordine inverso) tramite il rispettivo
`onStop`, rilascia il container, effettua la transizione allo stato `Failed` e
rigetta la Promise con l'errore originale.

## Passaggio 3 — esecuzione {#step-3--running}

Tra `start` e `stop`, l'applicazione non fa quasi nulla da sola. Il kernel
rimane in attesa, ascoltando:

- Una chiamata a `stop()`.
- Un segnale del sistema operativo associato (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Un'eccezione non catturata o una rejection non gestita (configurabile).

Quando uno di questi eventi si verifica, il kernel passa allo stato `Stopping`
ed esegue il coordinatore di arresto (vedi [Arresto](./shutdown.md)).

## Varianti utili {#useful-variants}

### `createAndStartApp` — quando servono entrambe le chiamate insieme {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

Firma (dal codice sorgente reale):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

La funzione chiama `createApp(...)`, registra eventuali moduli presenti
nell'elenco tramite `app.use()`, quindi attende `app.start()`. Usala quando non
ti serve lo stato intermedio `Created`.

### `titan()` — il punto di ingresso più semplice {#titan--the-simplest-entry-point}

La Simple API in `@omnitron-dev/titan/application` (riesportata come export
predefinito del pacchetto) racchiude tutto:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Valori predefiniti intelligenti: logging formattato in sviluppo, JSON in
produzione, arresto controllato abilitato, percorsi di scansione configurati.
Usala per prototipi e piccole applicazioni; per gli stack di produzione, usa
esplicitamente `Application.create` in modo che la configurazione sia ben
visibile.

## Diagnostica del bootstrap {#bootstrap-diagnostics}

Imposta `debug: true` oppure `logging: { level: 'debug' }` per visualizzare
ogni fase nei log strutturati. Osserva i campi `phase` e `provider` per
tracciare l'ordine del ciclo di vita.

## Anti-pattern {#anti-patterns}

- **Chiamare `start` due volte.** Dopo il primo avvio riuscito è una no-op, ma
  fare affidamento sull'idempotenza nasconde i bug.
- **Scrivere nei log dai costruttori.** I costruttori vengono eseguiti durante
  la risoluzione del container, prima che `LoggerModule` sia stato avviato
  completamente. Usa invece `onInit` o `onStart`.
- **Aprire connessioni nei costruttori.** I costruttori devono rimanere
  leggeri. Apri le risorse onerose in `onStart`.
- **Catturare gli errori di `start` e proseguire.** Un avvio fallito lascia
  l'applicazione nello stato `Failed`. Rilancia l'errore e lascia che sia il
  supervisore a riavviare il processo.
