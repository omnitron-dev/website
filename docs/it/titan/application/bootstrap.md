---
sidebar_position: 1
id: "it/titan/application/bootstrap"
slug: "/it/docs/titan/application/bootstrap"
title: "Avvio"
description: "Come vengono eseguiti concretamente Application.create + start."
locale: "it"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Avvio {#bootstrap}

L'avvio (bootstrap) è il ponte tra "ho una classe" e "ho un servizio in
esecuzione". Tre passaggi, in questo ordine.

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
> `@omnitron-dev/titan/application` esportano lo stesso wrapper sincrono sottile
> `createApp` sopra il costruttore (`new Application(options)`). **Non**
> registra un modulo principale, né moduli core, né esegue l'auto-discovery:
> queste operazioni avvengono all'interno della factory asincrona `Application.create`
> (oppure in modo lazy durante `start()`). Usa `Application.create({ modules: [...] })`
> quando vuoi il wiring completo fin dall'inizio.

Cosa succede all'interno di `create`:

1. **Istanza di Application** — `new Application(options)` costruisce
   l'istanza con il relativo container, la macchina a stati del ciclo di
   vita, il registro dei moduli e il coordinatore di arresto.
2. **Registrazione del modulo principale** — se hai passato una classe di
   modulo come primo argomento, questa viene registrata.
3. **Servizi core** — a meno che `disableCoreModules: true` non sia
   impostato, vengono registrati `ConfigModule`, `LoggerModule` **e**
   un'istanza singleton di `Netron` (`NETRON_TOKEN`, configurata da
   `config.netron`).
4. **Auto-discovery** — se `autoDiscovery: true` o `scanPaths` è impostato,
   i moduli vengono individuati dal filesystem (disattivato per impostazione
   predefinita).
5. **Moduli aggiuntivi** — tutto ciò che è presente in `options.modules`
   viene registrato subito dopo; tutto ciò che è presente in
   `options.imports` viene importato tramite token.
6. **Provider a livello root** — se `options.providers` è impostato, ogni
   tupla `[token, providerDef]` viene registrata direttamente nel container
   (senza `{ override: true }`, quindi la collisione con un token di modulo
   esistente genera `DuplicateRegistrationError`).
7. **Inizializzazione eager dei singleton** — viene eseguito
   `container.eagerlyInitialize()`, che risolve i singleton eager (eseguendo
   subito i loro hook `@PostConstruct` / `onInit()`: se `onInit()` di un
   provider eager lancia un'eccezione, `Application.create()` stessa viene
   rifiutata prima che si arrivi a `app.start()`).

Dopo che `create` ha restituito il risultato, il container è collegato e i
provider eager sono inizializzati, mentre gli hook `onStart` dei moduli non
sono ancora stati eseguiti. Lo stato è `Created`.

## Passaggio 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Cosa succede, in ordine:

1. **Transizione di stato** — `Created → Starting`. La macchina a stati del
   ciclo di vita assume il controllo.
2. **Fase `onInit` (provider)** — ogni provider che implementa `OnInit`
   (o ha un metodo `@PostConstruct`) viene eseguito in **ordine di
   dipendenza**.
3. **Fase `onStart` (moduli e hook dell'app)** — ogni classe `@Module`
   registrata che implementa `onStart(app)` viene eseguita nell'ordine di
   dipendenza dei moduli, seguita dalle callback `app.onStart()`. (Nexus DI
   **non** invoca `onStart()` sui singoli provider `@Injectable()` /
   `@Service()` — consulta [Ciclo di vita](./lifecycle.md).)
4. **Transizione di stato** — `Starting → Started`.

Dopo che `start` si è risolta, i provider hanno eseguito `onInit` e i moduli
hanno eseguito `onStart`. L'applicazione è **attiva**.

> **Nota implementativa.** Le fasi sopra descritte rappresentano il *contratto*
> garantito dal framework, non una corrispondenza letterale 1:1 dell'ordine
> di chiamata all'interno di `_doStart`. In pratica, il container Nexus esegue
> la maggior parte degli hook `onInit` / `@PostConstruct` dei provider durante
> l'inizializzazione eager dei singleton eseguita all'interno di
> `Application.create` (oltre a un passaggio finale di
> `container.initialize()` alla fine di `start`), mentre gli hook `onStart`
> dei moduli vengono eseguiti durante `start`. Ciò su cui puoi fare
> affidamento è che `onInit` di un provider si completa prima del proprio
> `onStart`, ed entrambi rispettano l'ordine di dipendenza. Non fare
> affidamento sull'interleaving temporale assoluto tra le fasi di provider
> non correlati.

Un errore in qualsiasi fase interrompe l'avvio, esegue il rollback dei moduli
che hanno raggiunto `onStart` (in ordine inverso) tramite il rispettivo
`onStop`, rilascia il container, effettua la transizione a `Failed` e rigetta
la promise con l'errore originale.

## Passaggio 3 — esecuzione {#step-3--running}

Tra `start` e `stop`, l'applicazione di per sé non fa quasi nulla. Il kernel
rimane in attesa, in ascolto di:

- Una chiamata a `stop()`.
- Un segnale del sistema operativo associato (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Un'eccezione non catturata o una promise rejection non gestita (configurabile).

Quando si verifica uno di questi eventi, il kernel effettua la transizione a
`Stopping` ed esegue il coordinatore di arresto (consulta
[Arresto](./shutdown.md)).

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

La funzione invoca `createApp(...)`, registra eventuali moduli nell'elenco
tramite `app.use()`, quindi attende `app.start()`. Usala quando non hai
bisogno dello stato intermedio `Created`.

### `titan()` — il punto di ingresso più semplice {#titan--the-simplest-entry-point}

La Simple API in `@omnitron-dev/titan/application` (l'export predefinito di
`@omnitron-dev/titan/application`; la root del pacchetto `@omnitron-dev/titan`
non ha un export predefinito) racchiude tutto:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Valori predefiniti intelligenti: logging leggibile in sviluppo, JSON in
produzione, graceful shutdown abilitato, percorsi di scansione configurati.
Usala per prototipi e piccole applicazioni; per gli stack di produzione,
utilizza esplicitamente `Application.create` così che la configurazione sia
ben visibile.

## Diagnostica di avvio {#bootstrap-diagnostics}

Imposta `debug: true` oppure `logging: { level: 'debug' }` per vedere
ciascuna fase nel log strutturato. Cerca i campi `phase` e `provider` per
tracciare l'ordine del ciclo di vita.

## Anti-pattern {#anti-patterns}

- **Chiamare `start` due volte.** Una volta che `app.state === 'started'`,
  una seconda chiamata a `app.start()` lancia `Conflict` (`409` —
  `'Application is already started or starting'`); solo le chiamate
  concorrenti effettuate mentre l'app è ancora in `Starting` confluiscono
  sulla promise di avvio in corso.
- **Eseguire logging dai costruttori.** I costruttori vengono eseguiti
  durante la risoluzione del container, prima che `LoggerModule` sia
  completamente avviato. Usa invece `onInit` o `onStart`.
- **Aprire connessioni nei costruttori.** I costruttori dovrebbero essere
  leggeri. Apri le risorse costose in `onStart`.
- **Catturare gli errori di `start` e proseguire.** Un `start` fallito
  lascia l'app nello stato `Failed`. Rilancia l'errore e lascia che il
  supervisore riavvii il processo.
