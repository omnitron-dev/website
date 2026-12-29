---
sidebar_position: 1
id: "it/titan/application/bootstrap"
slug: "/it/docs/titan/application/bootstrap"
title: "Avvio (Bootstrap)"
description: "Come vengono eseguiti concretamente Application.create e start."
locale: "it"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# Avvio (Bootstrap) {#bootstrap}

Il bootstrap è il ponte tra "ho una classe" e "ho un servizio in esecuzione". Tre passaggi, in quest'ordine.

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

> **`createApp` non è `Application.create`.** Sia la root del pacchetto sia
> `@omnitron-dev/titan/application` esportano lo stesso sottile wrapper sincrono `createApp`
> attorno al costruttore (`new Application(options)`). Non registra alcun modulo
> principale, alcun modulo core né esegue l'auto-discovery — tali operazioni avvengono
> all'interno della factory asincrona `Application.create` (oppure in modo lazy durante `start()`).
> Utilizzare `Application.create({ modules: [...] })` quando si desidera il collegamento completo
> fin da subito.

Cosa accade all'interno di `create`:

1. **Istanza di `Application`** — `new Application(options)` costruisce
   l'istanza con il relativo container, la macchina a stati del ciclo di vita, il
   registro dei moduli e il coordinatore di shutdown.
2. **Registrazione del modulo principale** — se è stata passata una classe modulo
   come primo argomento, questa viene registrata.
3. **Moduli core** — a meno che non sia impostato `disableCoreModules: true`,
   vengono registrati `ConfigModule` e `LoggerModule`.
4. **Auto-discovery** — se è impostato `autoDiscovery: true` o `scanPaths`,
   i moduli vengono individuati dal filesystem (disattivato per impostazione predefinita).
5. **Moduli aggiuntivi** — tutto ciò che si trova in `options.modules` viene
   registrato successivamente; tutto ciò che si trova in `options.imports` viene importato
   tramite token.
6. **Provider a livello root** — se `options.providers` è impostato, un
   modulo root sintetico li avvolge e registra ciascuno nel
   container.
7. **Inizializzazione eager dei singleton** — viene eseguito `container.eagerlyInitialize()`
   in modo che le dipendenze cross-modulo siano risolvibili quando gli hook del ciclo di vita
   vengono attivati.

Dopo che `create` restituisce il risultato, il container è completamente cablato ma **nessun
hook del ciclo di vita è stato ancora eseguito**. Lo stato è `Created`.

## Passaggio 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Cosa accade, in ordine:

1. **Transizione di stato** — `Created → Starting`. La macchina a stati del ciclo di vita
   assume il controllo.
2. **Fase `onInit` (provider)** — ogni provider che implementa `OnInit`
   (o dispone di un metodo `@PostConstruct`) viene eseguito in **ordine di dipendenza**.
3. **Fase `onStart` (moduli e hook dell'app)** — ogni classe `@Module` registrata
   che implementa `onStart(app)` viene eseguita in ordine di dipendenza dei moduli, seguita
   dalle callback `app.onStart()`. (Nexus DI **non** chiama `onStart()` sui
   singoli provider `@Injectable()` / `@Service()` — consultare
   [Ciclo di vita](./lifecycle.md).)
4. **Transizione di stato** — `Starting → Started`.

Dopo la risoluzione di `start`, i provider hanno eseguito `onInit` e i moduli hanno eseguito
`onStart`. L'applicazione è **attiva**.

> **Nota implementativa.** Le fasi precedenti costituiscono il *contratto* garantito
> dal framework, non una corrispondenza letterale 1:1 dell'ordine delle chiamate all'interno di
> `_doStart`. In pratica il container Nexus attiva la maggior parte degli hook
> `onInit` / `@PostConstruct` dei provider durante l'inizializzazione eager dei singleton
> eseguita all'interno di `Application.create` (oltre a un passaggio finale di
> `container.initialize()` in coda a `start`), mentre gli hook `onStart` dei moduli
> vengono eseguiti durante `start`. Ciò su cui si può fare affidamento: l'`onInit` di un provider
> si completa prima del proprio `onStart`, ed entrambi rispettano l'ordine delle
> dipendenze. Non dipendere dall'intercalazione temporale assoluta (wall-clock)
> delle fasi di provider non correlati.

Un errore in qualsiasi fase interrompe l'avvio, esegue il rollback dei moduli che
hanno raggiunto `onStart` (in ordine inverso) tramite il rispettivo `onStop`, effettua il dispose del
container, passa allo stato `Failed` e rigetta con l'errore
originale.

## Passaggio 3 — in esecuzione {#step-3--running}

Tra `start` e `stop`, l'applicazione non compie quasi nulla
autonomamente. Il kernel resta in attesa, in ascolto di:

- Una chiamata a `stop()`.
- Un segnale OS associato (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Un'eccezione non catturata o una rejection non gestita (configurabile).

Quando uno di questi eventi si verifica, il kernel passa allo stato `Stopping` ed
esegue il coordinatore di shutdown (vedere [Shutdown](./shutdown.md)).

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

Firma (dal codice sorgente effettivo):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

La funzione chiama `createApp(...)`, registra tutti i moduli nell'elenco
tramite `app.use()`, quindi attende `app.start()`. Da usare quando non
serve lo stato intermedio `Created`.

### `titan()` — il punto di ingresso più semplice {#titan--the-simplest-entry-point}

La Simple API in `@omnitron-dev/titan/application` (l'export predefinito di
`@omnitron-dev/titan/application`; la root del pacchetto `@omnitron-dev/titan` non ha
alcun export predefinito) incapsula tutto:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Valori predefiniti intelligenti: logging leggibile (pretty) in sviluppo, JSON in produzione,
graceful shutdown abilitato, percorsi di scansione configurati. Ideale per prototipi e piccole app;
per gli stack di produzione, utilizzare esplicitamente `Application.create` affinché la
configurazione sia visibile.

## Diagnostica di bootstrap {#bootstrap-diagnostics}

Impostare `debug: true` o `logging: { level: 'debug' }` per visualizzare ciascuna fase
nei log strutturati. Cercare i campi `phase` e `provider` per
tracciare l'ordine del ciclo di vita.

## Anti-pattern {#anti-patterns}

- **Chiamare `start` due volte.** Dopo il primo avvio riuscito è una no-op,
  ma fare affidamento sull'idempotenza nasconde i bug.
- **Eseguire logging dai costruttori.** I costruttori vengono eseguiti durante la risoluzione
  del container, prima che `LoggerModule` sia stato completamente avviato. Utilizzare invece `onInit`
  o `onStart`.
- **Aprire connessioni nei costruttori.** I costruttori devono essere
  leggeri. Aprire le risorse costose in `onStart`.
- **Catturare gli errori di `start` e continuare.** Un `start` fallito
  lascia l'app nello stato `Failed`. Rilanciare l'errore e lasciare che sia il supervisor
  a riavviare il processo.
