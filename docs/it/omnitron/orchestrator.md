---
sidebar_position: 5
id: "it/omnitron/orchestrator"
slug: "/it/docs/omnitron/orchestrator"
title: "Orchestratore"
description: "La pipeline di avvio per singola app — bootstrap, fork, monitoraggio e passaggio di consegne."
locale: "it"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# Orchestratore {#orchestrator}

L'orchestratore è la pipeline di avvio per singola app del daemon. Il
daemon decide **quando** avviare un'app; l'orchestratore gestisce il
**come** — individua il bootstrap, compila TypeScript se necessario,
risolve le dipendenze, effettua il fork dei processi figli appropriati,
collega la DI, collega un file watcher in sviluppo, supervisiona i crash
ed esegue uno shutdown pulito.

Verificato rispetto a `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — servizio di livello superiore
- `app-handle.ts` — stato del supervisore per singola app
- `bootstrap-loader.ts` — individua e carica bootstrap.{js,ts}
- `bootstrap-process.ts` — entrypoint di bootstrap per app (modalità classica)
- `module-worker-process.ts` — entrypoint per singolo processo (modalità worker)
- `classic-launcher.ts` — avvia tramite fork il bootstrap in modalità classica
- `ts-compiler.ts` — compilazione TypeScript JIT
- `file-watcher.ts` — hot reload in sviluppo
- `dependency-resolver.ts` — ordinamento dell'avvio in base alla topologia
- `service-router.ts` — instradamento RPC verso le app
- `process-janitor.ts` — pulizia dei processi orfani e zombie
- `build-service.ts` — bundle / tarball di produzione
:::

## Due modalità di avvio {#two-launch-modes}

L'orchestratore supporta due distinte modalità di avvio delle app. La modalità viene selezionata
rigorosamente dalla dichiarazione `IEcosystemAppEntry`: le voci che impostano `bootstrap`
vengono eseguite in **modalità bootstrap (module-worker)**, mentre le voci che impostano `script` vengono eseguite in
**modalità classica**.

### Modalità classica {#classic-mode}

Un singolo processo figlio esegue direttamente il file `script` della voce in un gruppo di processi
separato (detached). Tale entrypoint è responsabile della creazione di ogni
`Application`, di ogni `@Module` e di qualsiasi gestione interna dei
sottoprocessi.

| Caratteristica                 | Comportamento                                                             |
| ------------------------------ | ------------------------------------------------------------------------- |
| Fork                           | 1 per app                                                                 |
| Memoria                        | Tutti i moduli Titan in un unico processo                                 |
| Tempo di avvio                 | Più elevato — carica tutto                                                |
| Caso d'uso                     | App legacy, servizi in stile monolitico                                   |
| Semantica dei crash            | A livello di app; l'intero processo termina e il daemon lo riavvia        |

### Modalità module-worker (predefinita per le nuove app) {#module-worker-mode-default-for-new-apps}

Un processo figlio per ciascuna `IProcessEntry` dichiarata in
`defineSystem({processes: [...]})`. Ogni processo figlio importa **soltanto**
il file del modulo di quel processo ed esegue direttamente `Application.create(module)`.

| Caratteristica                 | Comportamento                                                             |
| ------------------------------ | ------------------------------------------------------------------------- |
| Fork                           | N — uno per `IProcessEntry` (× `instances`)                               |
| Memoria                        | Minimo per processo — solo ciò che usa quel modulo                        |
| Tempo di avvio                 | Inferiore per singolo processo; il totale può essere simile ma parallelizzabile |
| Caso d'uso                     | App moderne multi-processo, pool di worker, requisiti di isolamento       |
| Semantica dei crash            | Per singolo processo; il daemon riavvia soltanto il processo fallito      |

Imposta `bootstrap` su `IEcosystemAppEntry` per la modalità module-worker (`defineSystem`
con `processes: [...]`), oppure `script` per la modalità classica a processo singolo.

## Handle dell'app {#app-handle}

`AppHandle` è il record del supervisore per singola app mantenuto all'interno
dell'orchestratore. Contiene:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Un `AppHandle` per app. L'handle sopravvive ai riavvii; il riferimento
`childProcess` / `supervisor` viene sostituito a ogni
rilancio.

## Pipeline di avvio {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

L'handshake di readiness è obbligatorio — il daemon non considera
un'app "in esecuzione" finché almeno un processo figlio non segnala di essere pronto.

## Caricatore di bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carica l'esplicito `bootstrapPath` dichiarato su `IEcosystemAppEntry.bootstrap`.
In produzione, quando `bootstrapPath` punta a `/src/<rel>.ts` ed esiste il corrispondente
output di build `/dist/<rel>.js`, `bootstrap-loader.ts` esegue automaticamente il mapping
a quel file compilato (`toCompiledPath()`); non rileva automaticamente
file `<cwd>/dist/bootstrap.js` o `<cwd>/src/bootstrap.ts` non dichiarati.

Quando il file risolto è TypeScript, passa attraverso il compilatore TS
integrato. Quando è già JS compilato, lo carica direttamente tramite `import`.

## Compilatore TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Il lettore delle dichiarazioni compila le definizioni di bootstrap TypeScript con esbuild così che
Node standard possa ispezionare la topologia aggiornata prima di avviare i worker. Letture delle dichiarazioni,
build dei worker e ricompilazioni monitorate condividono `runtime-package-resolution.ts`:

- Le dipendenze TypeScript del workspace vengono compilate con i relativi import relativi,
  decoratori e proprietà dei parametri del costruttore. Gli export dei pacchetti ESM-only funzionano.
- I pacchetti SDK e di registro compilati restano esterni, preservando le proprie identità
  di modulo e DI installate. Ogni import mantiene la dipendenza selezionata dal proprio
  pacchetto originale, inclusa la versione di dipendenza privata di una libreria.
- I percorsi esterni sono relativi alla **directory fisica di output**. Un progetto
  registrato può essere un symlink di directory; Node risolve tale symlink durante l'importazione
  dell'output. Usarne la profondità lessicale produrrebbe un percorso di dipendenza non valido.
  I percorsi ESM preservano inoltre spazi, `#` e `%` tramite codifica URL.

Qualifica uno stack di sviluppo attraverso il suo percorso registrato, incluso qualsiasi symlink,
e non soltanto attraverso il checkout fisico. Verifica un avvio iniziale, una modifica a una libreria condivisa
che attiva una ricompilazione monitorata e un nuovo riavvio manuale dopo aver disabilitato il
watch. Questo verifica la stessa politica di compilazione utilizzata dal resident owner.

> Questo modulo è `@deprecated` — sostituito da `BuildService`,
> che pre-impacchetta ogni entrypoint. Viene mantenuto come
> fallback per `bootstrap-loader` e per compatibilità con `classic-launcher`.

| Comportamento                      | Quando                                        |
| ---------------------------------- | --------------------------------------------- |
| Compilazione ex novo               | Avvio a freddo; cache miss (in base all'mtime del sorgente) |
| Output in cache riutilizzato       | `mtime` del sorgente invariato rispetto all'ultima compilazione |
| Errori di compilazione             | Sollevati — propagati al chiamante            |
| Source map                         | Non emesse (`sourcemap: false`)               |
| Posizione dell'output              | Accanto al sorgente come `<name>.omnitron-compiled.mjs` (ignorato da Git), rimosso con unlink dopo l'importazione nel percorso del daemon — nessuna directory di cache globale |

## Risolutore delle dipendenze — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Legge il grafo della topologia implicito nelle dichiarazioni `topology`
di ciascun processo (`expose` / `access`). Calcola un ordine di avvio tale
che i **provider** vengano avviati prima dei **consumer**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Un processo che dichiara `topology: { access: ['SomeService'] }`
attende che il processo che dichiara `topology: { expose: true }` su
`SomeService` sia pronto. I cicli vengono rilevati e segnalati come
errori di configurazione all'avvio.

## Router dei servizi — `service-router.ts` {#service-router--service-routerts}

Instrada le chiamate RPC tra l'orchestratore e i singoli processi
dell'app. Quando arriva la chiamata `exec({name, service, method, args})` del daemon,
il router:

1. Cerca `AppHandle` per nome dell'app.
2. Individua il processo all'interno dell'app che ospita il servizio
   richiesto (tramite la mappa dei servizi rilevati).
3. Inoltra la chiamata tramite il trasporto Netron di quel processo.
4. Restituisce il risultato.

Per la modalità pool (`instances > 1`), il router effettua il dispatch tramite
`execute()` del pool PM, che bilancia il carico tra le istanze
utilizzando una policy power-of-two-choices (P2C).

## Watcher dei file — `file-watcher.ts` {#file-watcher--file-watcherts}

In modalità dev (o quando `watch` è abilitato per un'app),
l'orchestratore esegue un `FileWatcher` per singola app basato sull'`fs.watch({ recursive: true })`
nativo di Node (non su chokidar). Alla modifica di un file:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Euristiche:

- **Le app in modalità bootstrap saltano del tutto `fs.watch`.** Il loro grafo
  degli import è monitorato con precisione da `BuildService` (esbuild
  `context.watch`), che conosce esattamente quali file contribuiscono al
  bundle — eseguire anche `fs.watch` sullo stesso albero di directory produceva
  trigger di riavvio duplicati e sfalsati (una delle cause principali
  delle tempeste di riavvii in modalità dev).
- **Le app classiche / non-bootstrap** ricevono il watcher `fs.watch`,
  che a fronte di una modifica applica un debounce e poi chiama `restartApp`.
- Una directory di watch mancante viene registrata a livello **error** (altrimenti l'hot reload
  risulterebbe silenziosamente rotto), non warn.

Il debounce predefinito è **300 ms**, sovrascrivibile per ogni app tramite la
configurazione `watch`; i salvataggi dell'editor generano spesso più eventi, quindi
il watcher accorpa una raffica di eventi in un unico riavvio per finestra temporale.

## Launcher classico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Esegue il fork diretto di `entry.script` in un gruppo di processi separato (compilando `.ts` tramite
esbuild con fallback su `tsx`) e attende la readiness. Gestisce:

- Piping di stdio per la raccolta dei log.
- Inoltro dei segnali (`SIGTERM` → figlio).
- Rilevamento dei crash tramite osservazione dell'exit code.
- Timer di backoff per riavvio dopo crash per singola app.

## Entrypoint module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La classe generica compatibile con `@Process` che il worker-runtime PM
istanzia per ogni voce della topologia basata su moduli (una per
`IProcessEntry`). L'orchestratore le collega tramite un `ProcessSupervisor`
di PM invece di eseguire direttamente il fork di questo file. Ogni
worker:

1. Riceve i propri `bootstrapPath` + `processName` tramite
   `init(bootstrapPath, processName)`.
2. Carica la definizione di bootstrap per trovare la
   `IProcessEntry` corrispondente.
3. Importa il file `module` del processo.
4. Individua il provider decorato con `@Service` nei metadati
   del modulo.
5. Crea un `Application` Titan con il modulo della voce.
6. Esegue il ciclo di vita (`onInit` → `onStart`).
7. Espone i metodi del servizio su Netron RPC e segnala di essere
   pronto.

Un invariante fondamentale: il figlio importa il **singolo file del modulo**
dichiarato in `IProcessEntry.module` — non l'intero bootstrap —
quindi un'app con 10 processi carica 10 sottoinsiemi disgiunti di codice.

## Identità Titan e percorsi delle applicazioni installate {#titan-identity-and-installed-application-paths}

L'applicazione e il relativo adapter di bootstrap devono risolvere la stessa installazione fisica di Titan. Due copie della stessa versione esportano classi `Container` differenti. Se la dependency injection segnala una mancata corrispondenza d'identità, controlla entrambi i percorsi nella diagnostica di avvio e ripristina l'installazione frozen dell'applicazione.

Sia i daemon accoppiati che quelli residenti risolvono l'adapter dalle dipendenze correnti dell'applicazione. Un nuovo reader viene eseguito una volta per generazione dell'applicazione, quindi i singoli processi e i worker del pool condividono l'adapter scelto. Un adapter danneggiato o una diversa installazione di Titan impedisce l'avvio. Quando è installato solo Titan, l'applicazione può utilizzare un adapter dell'owner che risolva quello stesso Titan.

La modalità accoppiata accetta anche un bootstrap semplice senza alcun pacchetto del framework installato o dichiarato. In tal caso, il daemon fornisce il proprio adapter.

Questo comportamento è pubblicizzato come la capability dell'owner `applicationRuntimeResolution: 1`, riportata in `execution.ownerCapabilities` da `omnitron status --json` e dall'API condivisa di stato del daemon. Gli owner più vecchi possono mantenere le risoluzioni dei pacchetti Node tra un riavvio e l'altro dell'applicazione. La sostituzione di `node_modules` sotto lo stesso percorso di bootstrap assoluto può quindi avviare l'adapter precedente contro la nuova applicazione. L'aggiornamento del solo backend non aggiorna il resolver dell'owner. Ripristina il precedente SDK applicativo coerente oppure prepara una transizione qualificata dell'owner con pausa dell'applicazione e rollback.

Per un aggiornamento dell'SDK di sviluppo, metti in pausa solo i source watcher e le applicazioni interessate, esegui la normale installazione frozen delle dipendenze, quindi riavvia tali applicazioni tramite Omnitron per ricompilare i rispettivi entry point. Preserva le selezioni dei watcher degli altri progetti. Verifica la readiness prima di ripristinare la selezione originale. La qualificazione deve testare l'aggiornamento e il rollback sotto un unico owner residente; un'importazione riuscita da una nuova shell non copre la cronologia delle risoluzioni memorizzate nella cache.

Per un'applicazione installata, mantieni ogni revisione del codice e le relative dipendenze in una directory fisica distinta. Preserva i percorsi di registrazione e di stato del progetto. Verifica il nuovo avvio tramite l'owner esistente, ripeti l'avvio ordinario dell'applicazione e testa il ritorno all'installazione precedente. Controlla separatamente i comandi dei job quando un job pianificato avvia il proprio interprete. Un normale stack di sviluppo locale esegue il proprio working tree.

## Janitor dei processi — `process-janitor.ts` {#process-janitor--process-janitorts}

Scansione in background che raccoglie:

- **Orfani** — processi figli il cui `AppHandle` non esiste
  più (es. il daemon è stato terminato a metà spawn).
- **Zombie** — processi figli terminati il cui stato di uscita non è
  ancora stato raccolto.

Viene eseguito periodicamente; mai abbastanza aggressivo da terminare figli
legittimi. L'esistenza del janitor garantisce che il riavvio di un daemon non
lasci un leak di PID figli orfani.

## Servizio di build — `build-service.ts` {#build-service--build-servicets}

Esegue il pre-bundling di ogni entry point di processo (tramite esbuild) nella
directory `.omnitron-build/` dell'app in modo che il daemon importi un singolo
file compilato `bootstrap.js` invece di ricompilare i sorgenti a ogni avvio.
Questo è il percorso di bundling a runtime; pilota inoltre il watcher esbuild
sul grafo delle importazioni usato per l'hot reload in modalità bootstrap.

> Il **tarball** di deployment per `omnitron deploy build <app>` segue
> un percorso separato: passa attraverso `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), che esegue il comando
> `pnpm build` dell'app, risolve le dipendenze del workspace e scrive
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La
> CLI riporta il percorso dell'artefatto, la versione, la dimensione e il checksum.

## Semantica di reload {#reload-semantics}

`omnitron reload <app>` avvia un rolling reload laddove supportato:

- In **modalità module-worker**: `ProcessSupervisor.restartChild()` riavvia in sequenza
  ciascun processo figlio dichiarato. I pool multi-istanza (`instances > 1`)
  eseguono il draining dei worker mentre portano i sostituti allo stato ready; i figli a istanza singola si arrestano
  e ripartono con una breve interruzione.
- In **modalità classica** (o qualsiasi app senza un supervisor): esegue direttamente il fallback su
  `restartApp(name)` (arresto seguito da avvio — nessun fork affiancato).

(Omettendo `<app>` in `omnitron reload` viene chiamato `restartAll()`.)

## Controllo del watch (API operatore) {#watch-control-operator-api}

Il servizio `OmnitronDaemon` espone:

| Metodo                                    | Effetto                                               |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Avvia il watching delle app elencate (tutte se omesso) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Arresta tutti i file watcher                          |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` dove ogni voce contiene `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Ispeziona, mette in pausa o riprende il source watching per singola app con ricevute |

La CLI espone implicitamente queste funzionalità tramite il flag `--no-watch`
su `omnitron up` — a runtime è possibile attivare o disattivare il watch senza riavviare.

## Osservabilità per singola app {#per-app-observability}

Ogni app avviata riporta:

- **Log stdio** → acquisiti dal servizio log-collector del daemon.
- **Metriche di processo** campionate dal daemon. I campioni dei worker raggiungono il controller tramite l'outbox di replica autenticata.
- **Probe di health** → raccolte dallo scheduler di health del daemon.
- **Ready / shutdown** → handshake IPC sul canale fork.

L'orchestratore strumenta ogni fork in modo che questi segnali siano
automatici — le app non devono collegare nulla esplicitamente oltre
al caricamento dei moduli `titan-health` / `titan-metrics`.

## Ripristino dai guasti {#failure-recovery}

| Sintomo                            | Risposta dell'orchestratore                                    |
| ---------------------------------- | -------------------------------------------------------------- |
| Il figlio esce con codice diverso da zero | Applica la policy di riavvio; backoff; persiste `restarts++` |
| Il figlio va in timeout sull'handshake di ready | Tratta come errore di avvio; backoff; ritenta fino a `maxRestarts` |
| Mancata corrispondenza d'identità del Container | Espone l'errore; marca l'app come `crashed`; nessun tentativo automatico |
| Errore di compilazione TS          | Espone l'errore; in modalità dev, il watcher ritenterà al salvataggio successivo |
| Modulo di bootstrap non trovato    | Marca come `crashed`; espone l'errore dal loader               |
| Il janitor trova un orfano         | Invia `SIGKILL` all'orfano; registra nei log                   |

## Anti-pattern {#anti-patterns}

- **Un singolo bootstrap enorme con molti `@Module` in modalità classica.**
  Carica tutto in un unico processo. Preferisci la modalità module-worker con
  un processo per responsabilità.
- **Modificare manualmente il DB di stato del daemon per rimuovere un'app in crash.** Usa
  `omnitron stop project/stack/app` per gestire l'applicazione interessata.
- **File watcher in produzione.** Spreca CPU e rischia di
  eseguire accidentalmente l'hot-reload della produzione al push di una configurazione. Gli ecosistemi di produzione
  dovrebbero impostare `watch: false` sullo stack o sulla voce dell'app
  (oppure avviare il daemon con `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Dichiarazioni cicliche della topologia.** Il resolver delle dipendenze
  rileva i cicli e rifiuta l'avvio. Esegui un refactoring per spezzare il
  ciclo (spesso introducendo un modulo di interfaccia condiviso importato da entrambe
  le parti).
- **Mescolare la modalità classica e worker in una stessa app.** Scegline una. L'orchestratore
  può eseguire entrambe le modalità fianco a fianco, ma solo tra
  app diverse — all'interno di una singola app, la modalità è globale.

## Conferme di arresto {#stop-acknowledgements}

Un'applicazione viene marcata come `stopped` solo dopo che il relativo supervisor, il gruppo di processi classico
e i pool della topologia ne confermano la terminazione. I pool non riusciti mantengono i propri handle per il
ripristino. Il launcher classico utilizza l'helper di terminazione dei processi di Titan; un segnale
inviato o un'attesa scaduta non può tradursi in un arresto riuscito.

Il teardown dell'infrastruttura segnala i container non rimossi e mantiene la proprietà dello stack e le
prenotazioni delle porte finché la rimozione non ha successo. L'adapter Docker di Xec risolve un nome
in un ID container immutabile e ne verifica l'assenza dopo la rimozione. Un nome sostituito,
un daemon non disponibile o una richiesta negata costituiscono un errore esplicito.

L'adapter Docker di Xec preserva il periodo di grazia richiesto per l'arresto e concede
tempo per la conferma del trasporto. Se la scadenza viene superata, l'esito
è sconosciuto. Ispeziona il container tramite il suo ID originale prima di ritentare o
eseguire un'escalation.

Il ritiro del servizio RPC fa parte della conferma. Un ritiro non riuscito mantiene
il proprio router per un nuovo tentativo mentre la terminazione del processo continua l'esecuzione. I pool distrutti rifiutano
spawn in background tardivi; la distruzione è definitiva.

L'owner memorizza un fence SQLite con durabilità FULL per progetto/stack. Esso vincola l'arresto
a generazioni esatte degli handle e a un'identità di operazione. La ripresa automatica non può
annullare un arresto deliberato. Vedi [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per le ricevute di controller/nodo, i prerequisiti di rollout e i limiti di allocazione residui.

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — cosa invoca l'orchestratore
- [Architettura](./architecture.md) — dove si colloca l'orchestratore
- [titan-pm](../titan/modules/pm.mdx) — il process manager su cui si
  basa l'orchestratore
- [Riferimento servizi](./services-reference.md) — `OmnitronDaemon.exec`
  instrada attraverso il router dei servizi
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
