---
sidebar_position: 5
id: "it/omnitron/orchestrator"
slug: "/it/docs/omnitron/orchestrator"
title: "Orchestratore"
description: "La pipeline di avvio per singola app — bootstrap, fork, watch, hand-off."
locale: "it"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# Orchestratore {#orchestrator}

L'orchestratore è la pipeline di avvio per singola app del daemon. Il
daemon decide **quando** avviare un'app; l'orchestratore gestisce il
**come** — localizza il bootstrap, compila TypeScript se necessario,
risolve le dipendenze, esegue il fork dei processi figli corretti,
collega la DI, avvia un file watcher in sviluppo, supervisiona i crash
ed esegue uno shutdown pulito.

Verificato rispetto a `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — servizio di livello superiore
- `app-handle.ts` — stato del supervisore per singola app
- `bootstrap-loader.ts` — localizza e carica bootstrap.{js,ts}
- `bootstrap-process.ts` — entrypoint di bootstrap per singola app (classic)
- `module-worker-process.ts` — entrypoint per singolo processo (modalità worker)
- `classic-launcher.ts` — esegue il fork del bootstrap in modalità classic
- `ts-compiler.ts` — compilazione TypeScript JIT
- `file-watcher.ts` — hot reload in sviluppo
- `dependency-resolver.ts` — ordine di avvio in base alla topologia
- `service-router.ts` — routing RPC verso le app
- `process-janitor.ts` — raccolta dei processi orfani e zombie
- `build-service.ts` — bundle di produzione / tarball
:::

## Due modalità di avvio {#two-launch-modes}

L'orchestratore supporta due distinte modalità di avvio delle app. La
modalità è determinata dalla forma di `defineSystem(...)` dell'app e
dagli export di `bootstrap.{js,ts}`.

### Modalità classic {#classic-mode}

Un singolo processo figlio esegue il `bootstrap.{js,ts}` dell'app
dall'inizio alla fine. Il bootstrap è responsabile della creazione di
ogni `Application`, di ogni `@Module` e di qualsiasi gestione interna
di sottoprocessi.

| Caratteristica                 | Comportamento                                                        |
| ------------------------------ | -------------------------------------------------------------------- |
| Fork                           | 1 per app                                                            |
| Memoria                        | Tutti i moduli Titan in un unico processo                            |
| Tempo di avvio                 | Maggiore — carica tutto                                              |
| Caso d'uso                     | App legacy, servizi in stile monolite                                |
| Semantica dei crash            | Estesa all'intera app; se il bootstrap termina, il daemon lo riavvia |

### Modalità module-worker (predefinita per le nuove app) {#module-worker-mode-default-for-new-apps}

Un processo figlio per ogni `IProcessEntry` dichiarato in
`defineSystem({processes: [...]})`. Ciascun processo figlio importa **solo**
il file del modulo di quel processo ed esegue direttamente
`Application.create(module)`.

| Caratteristica                 | Comportamento                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------ |
| Fork                           | N — uno per `IProcessEntry` (× `instances`)                                    |
| Memoria                        | Minima per processo — solo ciò che usa quel modulo                             |
| Tempo di avvio                 | Inferiore per singolo processo; il totale può essere simile ma parallelizzabile |
| Caso d'uso                     | App multi-processo moderne, pool di worker, requisiti di isolamento            |
| Semantica dei crash            | Per singolo processo; il daemon riavvia solo il processo fallito               |

L'orchestratore seleziona automaticamente la modalità in base al fatto
che il bootstrap esporti un risultato `defineSystem()` con
`processes: [...]` (modalità module-worker) oppure un modulo classic a
singola app (modalità classic).

## Handle dell'app {#app-handle}

`AppHandle` è il record di supervisione per singola app mantenuto
all'interno dell'orchestratore. Contiene:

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
`childProcess` / `supervisor` viene sostituito a ogni rilancio.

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
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

L'handshake di readiness è obbligatorio — il daemon non considera
un'app "in esecuzione" finché almeno un processo figlio non segnala di
essere pronto.

## Bootstrap loader — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Localizza e carica il modulo di bootstrap dell'app. Ordine di risoluzione:

1. Percorso esplicito da `IEcosystemAppEntry.bootstrap`.
2. `<cwd>/dist/bootstrap.js` (build di produzione).
3. `<cwd>/src/bootstrap.ts` (modalità dev — richiede il compilatore TS).

Quando il sorgente è TypeScript, passa attraverso il compilatore TS
integrato. Quando il sorgente è già JS compilato, viene importato
direttamente tramite `import`.

## Compilatore TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Il lettore di dichiarazioni compila le definizioni di bootstrap TypeScript
con esbuild in modo che Node semplice possa ispezionare la topologia
aggiornata prima di avviare i worker. Letture delle dichiarazioni, build
dei worker e rebuild attivati dal watcher condividono
`runtime-package-resolution.ts`:

- Le dipendenze TypeScript del workspace vengono compilate con i relativi
  import relativi, decoratori e proprietà dei parametri del costruttore.
  Gli export dei pacchetti solo ESM funzionano regolarmente.
- I pacchetti SDK e di registro compilati restano esterni, preservando le
  loro identità di modulo e DI installate. Ogni import mantiene la
  dipendenza selezionata dal pacchetto originale, inclusa la versione
  della dipendenza privata di una libreria.
- I percorsi esterni sono relativi alla **directory fisica di output**. Un
  progetto registrato può essere un symlink a una directory; Node risolve
  tale symlink quando importa l'output. Usarne la profondità lessicale
  produrrebbe un percorso di dipendenza non valido. I percorsi ESM
  preservano inoltre spazi, `#` e `%` tramite codifica URL.

Qualifica uno stack di sviluppo attraverso il relativo percorso registrato,
incluso l'eventuale symlink, e non solo tramite il checkout fisico. Verifica
un avvio iniziale, una modifica a una libreria condivisa che innesca un
rebuild via watcher e un riavvio manuale pulito dopo aver disabilitato il
watch. Questo verifica la stessa policy di compilazione utilizzata dal
resident owner.

> Questo modulo è `@deprecated` — sostituito da `BuildService`,
> che esegue il pre-bundle di ogni entrypoint. Viene mantenuto per il
> fallback di `bootstrap-loader` e per la compatibilità con `classic-launcher`.

| Comportamento                      | Quando                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Compilazione pulita                | Avvio a freddo; cache miss (in base a mtime del sorgente)                                                                                   |
| Output in cache riutilizzato       | `mtime` del sorgente invariato dall'ultima compilazione                                                                                     |
| Errori di compilazione             | Sollevati — propagati al chiamante                                                                                                          |
| Source map                         | Non emesse (`sourcemap: false`)                                                                                                             |
| Posizione dell'output              | Accanto al sorgente come `<name>.omnitron-compiled.mjs` (in gitignore), rimosso con unlink dopo l'import nel percorso del daemon — nessuna directory di cache globale |

## Risolutore delle dipendenze — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Legge il grafo della topologia implicito nelle dichiarazioni `topology`
(`expose` / `access`) di ciascun processo. Calcola un ordine di avvio
tale che i **provider** vengano avviati prima dei **consumer**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Un processo che dichiara `topology: { access: ['SomeService'] }` attende
che il processo che dichiara `topology: { expose: true }` su
`SomeService` sia pronto. I cicli vengono rilevati e segnalati come
errori di configurazione all'avvio.

## Service router — `service-router.ts` {#service-router--service-routerts}

Instrada le chiamate RPC tra l'orchestratore e i singoli processi delle
app. Quando arriva `exec({name, service, method, args})` del daemon, il
router:

1. Cerca l'`AppHandle` in base al nome dell'app.
2. Individua il processo all'interno dell'app che ospita il servizio
   richiesto (tramite la mappa dei servizi rilevata).
3. Inoltra la chiamata tramite il trasporto Netron di quel processo.
4. Restituisce il risultato.

Per la modalità pool (`instances > 1`), il router smista tramite
`execute()` del pool PM, che bilancia il carico tra le istanze usando
una policy power-of-two-choices (P2C).

## File watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

In modalità dev (o quando `watch` è abilitato per un'app),
l'orchestratore esegue un `FileWatcher` per singola app basato su
`fs.watch({ recursive: true })` nativo di Node (non chokidar). Alla
modifica di un file:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Euristiche:

- **Le app in modalità bootstrap saltano del tutto `fs.watch`.** Il loro
  grafo di import è monitorato con precisione da `BuildService` (esbuild
  `context.watch`), che sa esattamente quali file contribuiscono al
  bundle — eseguire `fs.watch` sullo stesso albero in aggiunta a quello
  produceva trigger di riavvio duplicati e sfalsati (una delle cause
  principali delle tempeste di riavvii in modalità dev).
- **Le app classic / non-bootstrap** ricevono il watcher `fs.watch`, che
  su una modifica applica il debounce e poi chiama `restartApp`.
- Una directory di watch mancante viene registrata a livello **error**
  (altrimenti l'hot reload risulta silenziosamente rotto), non warn.

Il debounce predefinito è di **300 ms**, sovrascrivibile per singola app
tramite la configurazione `watch`; i salvataggi degli editor producono
spesso eventi multipli, quindi il watcher collassa una raffica di eventi
in un singolo riavvio per finestra temporale.

## Classic launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Esegue il fork di `bootstrap-process.js` (un wrapper sottile) e attende
l'handshake di readiness. Gestisce:

- Piping di stdio per la raccolta dei log.
- Inoltro dei segnali (`SIGTERM` → processo figlio).
- Rilevamento dei crash tramite l'osservazione del codice di uscita.
- Timer di backoff per il riavvio dai crash per singola app.

## Entrypoint module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La classe generica compatibile con `@Process` che il worker-runtime PM
istanzia per ogni voce della topologia basata su moduli (una per
`IProcessEntry`). L'orchestratore collega queste istanze tramite un
`ProcessSupervisor` PM anziché eseguire direttamente il fork di questo
file. Ciascun worker:

1. Riceve `bootstrapPath` + `processName` tramite
   `init(bootstrapPath, processName)`.
2. Carica la definizione di bootstrap per trovare la `IProcessEntry`
   corrispondente.
3. Importa il file `module` del processo.
4. Rileva il provider decorato con `@Service` nei metadati del modulo.
5. Crea una `Application` Titan con il modulo della voce.
6. Esegue il ciclo di vita (`onInit` → `onStart`).
7. Espone i metodi del servizio su Netron RPC e segnala lo stato di
   readiness.

Un invariante fondamentale: il processo figlio importa il **singolo file
del modulo** dichiarato in `IProcessEntry.module` — non l'intero
bootstrap — quindi un'app con 10 processi carica 10 sottoinsiemi
disgiunti di codice.

## Identità di Titan e percorsi delle applicazioni installate {#titan-identity-and-installed-application-paths}

L'applicazione e il suo adapter di bootstrap devono risolvere la stessa installazione fisica di Titan. Due copie della stessa versione esportano classi `Container` differenti. Se la dependency injection segnala una mancata corrispondenza di identità, verifica entrambi i percorsi nella diagnostica di avvio e ripristina l'installazione frozen dell'applicazione.

Sia i daemon accoppiati sia quelli residenti risolvono l'adapter dalle dipendenze correnti dell'applicazione. Un lettore pulito viene eseguito una volta per generazione dell'applicazione, quindi processi singoli e worker del pool condividono l'adapter scelto. Un adapter danneggiato o una diversa installazione di Titan impedisce l'avvio. Quando è installato solo Titan, l'applicazione può usare un adapter dell'owner che risolva quello stesso Titan.

La modalità accoppiata accetta anche un bootstrap semplice senza alcun pacchetto del framework installato o dichiarato. In tal caso il daemon fornisce il proprio adapter.

Questo comportamento è pubblicizzato come capability dell'owner `applicationRuntimeResolution: 1`, segnalata in `execution.ownerCapabilities` da `omnitron status --json` e dall'API condivisa di stato del daemon. Owner più vecchi possono trattenere le risoluzioni dei pacchetti Node tra un riavvio e l'altro dell'applicazione. Sostituire `node_modules` sotto lo stesso percorso assoluto di bootstrap può quindi avviare il precedente adapter contro la nuova applicazione. Aggiornare solo il backend non aggiorna il risolutore dell'owner. Ripristina il precedente SDK coerente dell'applicazione oppure prepara una transizione qualificata dell'owner con pausa dell'applicazione e rollback.

Per un aggiornamento dell'SDK di sviluppo, metti in pausa solo i source watcher e le applicazioni interessate, esegui la normale installazione frozen delle dipendenze, quindi riavvia tali applicazioni tramite Omnitron per ricostruire i loro entrypoint. Preserva le selezioni dei watcher degli altri progetti. Verifica lo stato di readiness prima di ripristinare la selezione originale. La qualificazione deve esercitare aggiornamento e rollback sotto un unico resident owner; un import riuscito da una shell pulita non copre la sua cronologia di risoluzione in cache.

Per un'applicazione installata, mantieni ciascuna revisione del codice e le relative dipendenze in una directory fisica distinta. Preserva i percorsi di registrazione e stato del progetto. Verifica il nuovo avvio tramite l'owner esistente, ripeti il normale avvio dell'applicazione e testa il ritorno all'installazione precedente. Verifica separatamente i comandi dei job quando un job pianificato avvia il proprio interprete. Uno stack di sviluppo locale ordinario esegue il proprio working tree.

## Janitor dei processi — `process-janitor.ts` {#process-janitor--process-janitorts}

Scansione in background che raccoglie ed elimina:

- **Orfani** — processi figli il cui `AppHandle` non esiste più
  (ad esempio, il daemon è stato terminato durante lo spawn).
- **Zombie** — processi figli terminati il cui stato di uscita non è
  ancora stato raccolto.

Viene eseguito periodicamente e non è mai abbastanza aggressivo da
terminare figli legittimi. La presenza del janitor garantisce che un
riavvio del daemon non lasci un leak di PID figli orfani.

## Servizio di build — `build-service.ts` {#build-service--build-servicets}

Esegue il pre-bundling di ogni entry point di processo (tramite esbuild)
nella directory `.omnitron-build/` dell'app, in modo che il daemon importi
un singolo file `bootstrap.js` compilato invece di ricompilare i sorgenti
a ogni avvio. Questo è il percorso di bundling a runtime; gestisce inoltre
il watcher del grafo di importazione di esbuild usato per l'hot reload
in modalità bootstrap.

> Il **tarball** di deployment per `omnitron deploy build <app>` segue
> un percorso separato: passa attraverso `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), che esegue il comando `pnpm build`
> dell'app, risolve le dipendenze del workspace e scrive
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La CLI
> restituisce il percorso dell'artefatto, la versione, la dimensione e
> il checksum.

## Semantica di reload {#reload-semantics}

`omnitron reload <app>` avvia un riavvio **graceful**:

- In **modalità module-worker**: i worker vengono avvicendati uno alla
  volta; la dimensione del pool viene mantenuta costante per tutta
  l'operazione; nessuna perdita di richieste.
- In **modalità classic**: viene eseguito il fork di un nuovo bootstrap
  in parallelo; al vecchio viene inviato il segnale di drain (`SIGTERM`),
  mentre il nuovo subentra non appena segnala di essere pronto.

Il reload differisce dal restart: il restart arresta prima tutto, causando
una finestra di downtime; il reload mantiene la capacità operativa online
per l'intera durata.

## Controllo del watch (API operatore) {#watch-control-operator-api}

Il servizio `OmnitronDaemon` espone:

| Metodo                                    | Effetto                                                   |
| ----------------------------------------- | --------------------------------------------------------- |
| `enableWatch({apps?})`                    | Avvia il monitoraggio delle app elencate (tutte se omesso) |
| `disableWatch()`                          | Arresta tutti i file watcher                              |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`                  |

La CLI espone implicitamente queste funzionalità tramite il flag
`--no-watch` su `omnitron up` — a runtime è possibile attivare o
disattivare il watch senza riavviare.

## Osservabilità per singola app {#per-app-observability}

Ogni app avviata segnala:

- **Log stdio** → acquisiti dal servizio di raccolta log del daemon.
- **Metriche di processo** campionate dal daemon. I campioni dei worker raggiungono il controller tramite l'outbox di replica autenticato.
- **Probe di health** → interrogati periodicamente dallo scheduler di health del daemon.
- **Ready / shutdown** → handshake IPC sul canale fork.

L'orchestrator strumenta ogni fork in modo che questi segnali siano
automatici — le app non devono collegare nulla esplicitamente oltre al
caricamento dei moduli `titan-health` / `titan-metrics`.

## Ripristino dai guasti {#failure-recovery}

| Sintomo                                            | Risposta dell'orchestrator                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Il figlio termina con codice diverso da zero       | Applica la policy di riavvio; backoff; persiste `restarts++`                             |
| Timeout del figlio nell'handshake ready            | Tratta come errore di avvio; backoff; ritenta fino a `maxRestarts`                       |
| Mancata corrispondenza dell'identità del container | Propaga l'errore; contrassegna l'app come `crashed`; nessun nuovo tentativo automatico   |
| Errore di compilazione TS                          | Propaga l'errore; in modalità dev, il watcher ritenterà al salvataggio successivo        |
| Modulo di bootstrap non trovato                    | Contrassegna come `crashed`; propaga l'errore dal loader                                 |
| Il janitor trova un processo orfano                | Invia `SIGKILL` al processo orfano; registra nel log                                     |

## Anti-pattern {#anti-patterns}

- **Un unico bootstrap enorme con molti `@Module` in modalità classic.**
  Carica tutto in un solo processo. È preferibile la modalità module-worker
  con un processo per responsabilità.
- **Modificare direttamente il DB di stato del daemon per rimuovere un'app in crash.**
  Usa `omnitron stop project/stack/app` per intervenire sull'applicazione interessata.
- **File watcher in produzione.** Spreca CPU e rischia di attivare
  accidentalmente un hot-reload in produzione al push di una configurazione.
  Gli ecosistemi di produzione dovrebbero impostare `watch.enabled: false`.
- **Dichiarazioni di topologia cicliche.** Il resolver delle dipendenze
  rileva i cicli e rifiuta l'avvio. Effettua il refactoring per spezzare
  il ciclo (spesso introducendo un modulo di interfaccia condiviso importato
  da entrambi i lati).
- **Mescolare modalità classic e worker nella stessa app.** Scegline una.
  L'orchestrator può eseguire entrambe le modalità in parallelo, ma solo
  tra app diverse — all'interno di una singola app, la modalità è globale.

## Conferme di arresto {#stop-acknowledgements}

Un'applicazione viene contrassegnata come `stopped` solo dopo che il suo supervisor,
il gruppo di processi classic e i pool della topologia hanno confermato la terminazione.
I pool falliti mantengono i propri handle per il ripristino. Il launcher classic utilizza
l'helper di terminazione dei processi di Titan; un segnale inviato o un'attesa scaduta
non possono trasformarsi in un arresto riuscito.

Il teardown dell'infrastruttura segnala i container falliti e mantiene l'ownership
dello stack e le prenotazioni delle porte finché la rimozione non ha successo.
L'adapter Docker di Xec risolve un nome in un ID container immutabile e ne verifica
l'assenza dopo la rimozione. Un nome sostituito, un daemon non disponibile o una
richiesta negata costituiscono un errore esplicito.

L'adapter Docker di Xec preserva il periodo di grazia richiesto per l'arresto e
concede tempo per la conferma a livello di trasporto. Se la scadenza viene superata,
l'esito è sconosciuto. Ispeziona il container tramite il suo ID originale prima di
riprovare o effettuare un'escalation.

Il ritiro del servizio RPC fa parte della conferma. Un ritiro fallito mantiene il
proprio router per consentire nuovi tentativi mentre la terminazione del processo
continua comunque. I pool distrutti rifiutano eventuali spawn tardivi in background;
la distruzione è definitiva.

L'owner salva una fence SQLite con durabilità FULL per progetto/stack. Questa associa
l'arresto alle esatte generazioni di handle e a un'identità di operazione. Il ripristino
automatico non può annullare un arresto deliberato. Consulta
[arresti confermati dello stack](./projects.md#confirmed-stack-stops) per le ricevute
di controller/nodi, i prerequisiti di rollout e i limiti di allocazione residui.

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — ciò che invoca l'orchestrator
- [Architettura](./architecture.md) — dove si colloca l'orchestrator
- [titan-pm](../titan/modules/pm.mdx) — il process manager su cui si
  basa l'orchestrator
- [Riferimento dei servizi](./services-reference.md) — `OmnitronDaemon.exec`
  instrada tramite il router dei servizi
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
