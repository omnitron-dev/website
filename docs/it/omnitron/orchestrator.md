---
sidebar_position: 5
id: "it/omnitron/orchestrator"
slug: "/it/docs/omnitron/orchestrator"
title: "Orchestratore"
description: "La pipeline di avvio per app — bootstrap, fork, watch e passaggio di consegne."
locale: "it"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# Orchestratore {#orchestrator}

L'orchestratore è la pipeline di avvio per singola app del daemon. Il
daemon decide **quando** avviare un'app; l'orchestratore gestisce il
**come** — individua il bootstrap, compila TypeScript se necessario,
risolve le dipendenze, effettua il fork dei processi figli corretti, collega la DI,
collega un file watcher in modalità dev, supervisiona i crash ed esegue lo spegnimento
in modo pulito.

Verificato rispetto a `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — servizio di primo livello
- `app-handle.ts` — stato del supervisore per app
- `bootstrap-loader.ts` — individua e carica bootstrap.{js,ts}
- `bootstrap-process.ts` — entrypoint di bootstrap per app (modalità classica)
- `module-worker-process.ts` — entrypoint per processo (modalità worker)
- `classic-launcher.ts` — avvio con fork del bootstrap in modalità classica
- `ts-compiler.ts` — compilazione TypeScript JIT
- `file-watcher.ts` — hot reload in modalità dev
- `dependency-resolver.ts` — ordinamento di avvio basato sulla topologia
- `service-router.ts` — instradamento RPC verso le app
- `process-janitor.ts` — raccolta di processi orfani e zombie
- `build-service.ts` — bundle / tarball di produzione
:::

## Due modalità di avvio {#two-launch-modes}

L'orchestratore supporta due modalità distinte di avvio delle app. La modalità viene selezionata
strettamente dalla dichiarazione `IEcosystemAppEntry`: le voci che impostano `bootstrap`
vengono eseguite in **modalità bootstrap (module-worker)**, mentre le voci che impostano `script` vengono eseguite in
**modalità classica**.

### Modalità classica {#classic-mode}

Un singolo processo figlio esegue direttamente il file `script` della voce in un gruppo di processi
separato. Tale entrypoint è responsabile della creazione di ogni
`Application`, di ogni `@Module` e di qualsiasi gestione interna dei
sottoprocessi.

| Caratteristica                 | Comportamento                                                   |
| ------------------------------ | --------------------------------------------------------------- |
| Fork                           | 1 per app                                                       |
| Memoria                        | Tutti i moduli Titan in un unico processo                       |
| Tempo di avvio                 | Più elevato — carica tutto                                      |
| Caso d'uso                     | App legacy, servizi in stile monolite                           |
| Semantica dei crash            | A livello di app; l'intero processo muore, il daemon lo riavvia |

### Modalità module-worker (predefinita per le nuove app) {#module-worker-mode-default-for-new-apps}

Un processo figlio per ogni `IProcessEntry` dichiarato in
`defineSystem({processes: [...]})`. Ogni figlio importa **solo**
il file del modulo di quel processo ed esegue direttamente `Application.create(module)`.

| Caratteristica                 | Comportamento                                                             |
| ------------------------------ | ------------------------------------------------------------------------- |
| Fork                           | N — uno per `IProcessEntry` (× `instances`)                               |
| Memoria                        | Minima per processo — solo ciò che usa quel modulo                        |
| Tempo di avvio                 | Inferiore per processo; il totale può essere simile ma parallelizzabile   |
| Caso d'uso                     | App multi-processo moderne, worker pool, requisiti di isolamento          |
| Semantica dei crash            | Per processo; il daemon riavvia soltanto il processo fallito              |

Imposta `bootstrap` su `IEcosystemAppEntry` per la modalità module-worker (`defineSystem`
con `processes: [...]`), oppure `script` per la modalità classica a processo singolo.

## Handle dell'app {#app-handle}

`AppHandle` è il record di supervisione per singola app mantenuto all'interno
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
riavvio.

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

L'handshake di pronto è obbligatorio — il daemon non considera
un'app "in esecuzione" finché almeno un figlio non segnala di essere pronto.

## Loader di bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carica il percorso esplicito `bootstrapPath` dichiarato su `IEcosystemAppEntry.bootstrap`.
In produzione, quando `bootstrapPath` punta a `/src/<rel>.ts` e il corrispondente
output di build `/dist/<rel>.js` esiste, `bootstrap-loader.ts` esegue automaticamente il mapping
su quel file compilato (`toCompiledPath()`); non rileva automaticamente
file `<cwd>/dist/bootstrap.js` o `<cwd>/src/bootstrap.ts` non dichiarati.

Quando il file risolto è TypeScript, viene instradato attraverso il compilatore TS
integrato. Quando è già JS compilato, lo importa direttamente con `import`.

## Compilatore TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Il lettore di dichiarazioni compila le definizioni di bootstrap TypeScript con esbuild così
Node standard può ispezionare la topologia aggiornata prima di avviare i worker. Letture delle dichiarazioni,
build dei worker e rebuild monitorati condividono `runtime-package-resolution.ts`:

- Le dipendenze TypeScript del workspace vengono compilate con i relativi import relativi,
  decoratori e proprietà dei parametri del costruttore. Gli export dei pacchetti solo ESM funzionano.
- I pacchetti SDK compilati e quelli del registro rimangono esterni, preservando le loro
  identità di modulo e DI installate. Ogni import mantiene la dipendenza selezionata dal proprio
  pacchetto originale, inclusa la versione di dipendenza privata di una libreria.
- I percorsi esterni sono relativi alla **directory di output fisica**. Un progetto
  registrato può essere un symlink a una directory; Node risolve quel symlink quando importa
  l'output. Usarne la profondità lessicale produrrebbe un percorso di dipendenza non valido.
  I percorsi ESM preservano inoltre spazi, `#` e `%` tramite codifica URL.

Qualifica uno stack di sviluppo tramite il suo percorso registrato, incluso qualsiasi symlink,
non solo tramite il checkout fisico. Verifica un avvio iniziale, una modifica a una libreria condivisa
che attiva un rebuild monitorato e un nuovo riavvio manuale dopo aver disabilitato
il watch. Questo verifica la stessa politica di compilazione utilizzata dal resident owner.

> Questo modulo è `@deprecated` — sostituito da `BuildService`,
> che pre-impacchetta ogni entrypoint. È mantenuto come
> fallback del bootstrap-loader e per la compatibilità con classic-launcher.

| Comportamento                      | Quando                                                       |
| ---------------------------------- | ------------------------------------------------------------ |
| Nuova compilazione                 | Avvio a freddo; cache miss (in base all'mtime del sorgente)  |
| Output in cache riutilizzato       | `mtime` del sorgente invariato dall'ultima compilazione      |
| Errori di compilazione             | Lanciati — propagati al chiamante                            |
| Source map                         | Non emesse (`sourcemap: false`)                              |
| Posizione dell'output              | Accanto al sorgente come `<name>.omnitron-compiled.mjs` (in gitignore), rimosso dopo l'import nel percorso del daemon — nessuna directory di cache globale |

## Risolutore di dipendenze — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Legge il grafo della topologia implicito nelle dichiarazioni `topology`
di ciascun processo (`expose` / `access`). Calcola un ordine di avvio tale
che i **provider** si avviino prima dei **consumer**:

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
delle app. Quando arriva `exec({name, service, method,
args})` del daemon, il router:

1. Cerca l'`AppHandle` per nome dell'app.
2. Trova il processo all'interno dell'app che ospita il servizio
   richiesto (tramite la mappa dei servizi rilevata).
3. Inoltra la chiamata tramite il trasporto Netron di quel processo.
4. Restituisce il risultato.

Per la modalità pool (`instances > 1`), il router smista attraverso
`execute()` del pool PM, che bilancia il carico tra le istanze
utilizzando una policy power-of-two-choices (P2C).

## File watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

In modalità dev (o quando `watch` è abilitato per un'app), l'orchestratore
esegue un `FileWatcher` per app basato sul nativo `fs.watch({ recursive: true })` di Node
(non chokidar). Alla modifica di un file:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Euristiche:

- **Le app in modalità bootstrap saltano completamente `fs.watch`.** Il loro grafo
  degli import è monitorato con precisione da `BuildService` (esbuild
  `context.watch`), che sa esattamente quali file contribuiscono al
  bundle — eseguire `fs.watch` sullo stesso albero in aggiunta a questo
  produceva trigger di riavvio duplicati e sfalsati (una delle cause principali
  delle tempeste di riavvii in modalità dev).
- **Le app classiche / non-bootstrap** ricevono il watcher `fs.watch`,
  che a una modifica applica un debounce e poi chiama `restartApp`.
- Una directory di watch mancante viene registrata a livello **error** (l'hot reload
  sarebbe altrimenti interrotto silenziosamente), non warn.
- **Compilazione prima dello stop e incidenti di watch:** prima di arrestare la generazione attiva,
  l'execution owner prepara tutti i bundle dei processi (o compila il TypeScript classico /
  esegue un controllo sintattico di Node sul JavaScript classico). Una build fallita lascia intatti
  il PID attivo e la registrazione del watch, registra una `SourceWatchReading` strutturata
  (`build.state`, `attempt`, `accepted` e `issue` sanitizzato esposti da
  `omnitron watch status` e dalla Console) e rimuove gli entrypoint compilati temporanei
  di propria competenza all'uscita del processo figlio.

Il debounce predefinito è di **300 ms**, sovrascrivibile per app tramite la
configurazione `watch`; i salvataggi dell'editor spesso producono più eventi, quindi
il watcher comprime una raffica in un singolo riavvio per finestra.

## Launcher classico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Esegue direttamente il fork di `entry.script` in un gruppo di processi separato (compilando `.ts` tramite
esbuild con un fallback `tsx`) e attende che sia pronto. Gestisce:

- piping di stdio per la raccolta dei log.
- inoltro dei segnali (`SIGTERM` → figlio).
- rilevamento dei crash tramite osservazione dell'exit code e pulizia degli entrypoint compilati temporanei di propria competenza all'uscita del figlio (ignorati dal file watcher).
- timer di backoff per il riavvio dopo crash per app.

## Entrypoint module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La classe generica compatibile con `@Process` che il worker-runtime PM
istanzia per ogni voce della topologia basata su moduli (una per
`IProcessEntry`). L'orchestratore li collega tramite un
`ProcessSupervisor` di PM invece di eseguire direttamente il fork di questo file. Ogni
worker:

1. Riceve il proprio `bootstrapPath` + `processName` tramite
   `init(bootstrapPath, processName)`.
2. Carica la definizione di bootstrap per trovare l'`IProcessEntry`
   corrispondente.
3. Importa il file `module` del processo.
4. Rileva il provider decorato con `@Service` nei metadati del
   modulo.
5. Crea un'`Application` Titan con il modulo della voce.
6. Esegue il ciclo di vita (`onInit` → `onStart`; quando è dichiarato `activation: 'after-ready'`,
   `hooks.prepare(app, signal)` restituisce una `PreparedOperation`, e l'owner verifica
   tutti i worker e le probe prima di chiamare `claim` e nuovamente prima di `activate`, svuotando
   il lavoro preparato prima della dismissione del provider).
7. Espone i metodi del servizio tramite Netron RPC e segnala di essere
   pronto.

Un invariante chiave: il figlio importa il **singolo file del modulo**
dichiarato in `IProcessEntry.module` — non l'intero bootstrap —
così un'app con 10 processi carica 10 sottoinsiemi disgiunti di codice.

## Identità di Titan e percorsi delle applicazioni installate {#titan-identity-and-installed-application-paths}

L'applicazione e il relativo adapter di bootstrap devono risolvere la stessa installazione fisica di Titan. Due copie della stessa versione esportano classi `Container` diverse. Se la dependency injection segnala una mancata corrispondenza d'identità, verifica entrambi i percorsi nella diagnostica di avvio e ripristina l'installazione frozen dell'applicazione.

Sia i daemon accoppiati che quelli residenti risolvono l'adapter dalle dipendenze correnti dell'applicazione. Un nuovo reader viene eseguito una sola volta per generazione dell'applicazione, quindi i processi singoli e i worker del pool condividono l'adapter scelto. Un adapter danneggiato o una diversa installazione di Titan impediscono l'avvio. Quando è installato solo Titan, l'applicazione può utilizzare un owner adapter che risolva quello stesso Titan.

La modalità accoppiata accetta anche un bootstrap semplice senza alcun pacchetto del framework installato o dichiarato. In tal caso il daemon fornisce il proprio adapter.

Questo comportamento è annunciato come capability dell'owner `applicationRuntimeResolution: 1`, riportata in `execution.ownerCapabilities` da `omnitron status --json` e dall'API condivisa sullo stato del daemon. Gli owner più datati possono conservare le risoluzioni dei pacchetti Node tra un riavvio e l'altro dell'applicazione. Sostituire `node_modules` sotto lo stesso percorso assoluto di bootstrap può quindi avviare l'adapter precedente contro la nuova applicazione. L'aggiornamento del solo backend non aggiorna il resolver dell'owner. Ripristina il precedente SDK applicativo coerente oppure prepara una transizione qualificata dell'owner con pausa dell'applicazione e rollback.

Per un aggiornamento dell'SDK di sviluppo, metti in pausa solo i source watcher e le applicazioni interessate, esegui la normale installazione frozen delle dipendenze, quindi riavvia tali applicazioni tramite Omnitron per ricompilare i relativi entry point. Preserva le selezioni dei watcher degli altri progetti. Verifica la readiness prima di ripristinare la selezione originale. La qualificazione deve esercitare aggiornamento e rollback sotto un unico owner residente; un import riuscito da una shell nuova non copre la cronologia delle risoluzioni memorizzate nella cache.

Per un'applicazione installata, mantieni ciascuna revisione del codice e le relative dipendenze in una directory fisica distinta. Preserva i percorsi di registrazione e di stato del progetto. Verifica il nuovo avvio tramite l'owner esistente, ripeti il normale avvio dell'applicazione e testa il ritorno all'installazione precedente. Controlla separatamente i comandi dei job quando un job pianificato avvia un proprio interprete. Un normale stack di sviluppo locale esegue il proprio working tree.

## Janitor dei processi — `process-janitor.ts` {#process-janitor--process-janitorts}

Scansione in background che raccoglie:

- **Orfani** — processi figlio il cui `AppHandle` non esiste più
  (ad esempio, il daemon è stato terminato a metà dello spawn).
- **Zombie** — processi figlio terminati il cui stato di uscita non è
  ancora stato raccolto.

Viene eseguito periodicamente; non è mai abbastanza aggressivo da
terminare processi figlio legittimi. La presenza del janitor garantisce
che un riavvio del daemon non lasci un leak di PID figlio orfani.

## Servizio di build — `build-service.ts` {#build-service--build-servicets}

Pre-impacchetta ogni entry point di processo (tramite esbuild) nella
directory `.omnitron-build/` dell'app in modo che il daemon importi un
unico `bootstrap.js` compilato invece di ricompilare i sorgenti a ogni
avvio. Questo è il percorso di bundling a runtime; gestisce anche il
watcher del grafo degli import di esbuild usato per l'hot reload in
modalità bootstrap.

> Il **tarball** di deployment per `omnitron deploy build <app>` segue
> un percorso separato: passa attraverso `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), che esegue `pnpm build`
> dell'app, risolve le dipendenze del workspace e scrive
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La CLI
> riporta il percorso dell'artefatto, la versione, la dimensione e il
> checksum.

## Semantica di ricaricamento {#reload-semantics}

`omnitron reload <app>` attiva un rolling reload dove supportato:

- In **modalità module-worker**: `ProcessSupervisor.restartChild()` riavvia
  in sequenza ogni processo figlio dichiarato, **fermandosi al primo
  fallimento di un figlio, cambio di identità o timeout di health di 30
  secondi** invece di proseguire con i figli successivi. I pool
  multi-istanza (`instances > 1`) drenano i worker mentre preparano i
  sostituti; i figli a istanza singola si arrestano e si riavviano con
  una breve interruzione.
- In **modalità classic** (o qualsiasi app senza supervisor): ripiega
  direttamente su `restartApp(name)` (arresto seguito da avvio — nessun
  fork affiancato).

(Omettere `<app>` in `omnitron reload` invoca `restartAll()`.)

## Controllo del watch (API operatore) {#watch-control-operator-api}

Il servizio `OmnitronDaemon` espone:

| Metodo                                    | Effetto                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Avvia il watch delle app elencate (tutte se omesso) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Arresta tutti i file watcher                                |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` dove ogni voce contiene `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Ispeziona, sospende o riprende il watch dei sorgenti per singola app con relative ricevute |

La CLI espone implicitamente queste funzioni tramite il flag `--no-watch`
su `omnitron up` — a runtime è possibile attivare o disattivare il watch
senza riavviare.

## Osservabilità per singola app {#per-app-observability}

Ogni app avviata segnala:

- **Log stdio** → acquisiti dal servizio log-collector del daemon.
- **Metriche di processo** campionate dal daemon. I campioni dei worker raggiungono il controller tramite l'outbox di replica autenticato.
- **Probe di health** → raccolte dallo scheduler di health del daemon.
- **Ready / shutdown** → handshake IPC sul canale di fork.

L'orchestrator strumenta ogni fork in modo che questi segnali siano
automatici — le app non devono collegare nulla esplicitamente oltre
al caricamento dei moduli `titan-health` / `titan-metrics`.

## Ripristino dai guasti {#failure-recovery}

| Sintomo                            | Risposta dell'orchestrator                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| Il figlio esce con codice diverso da zero | Applica la policy di riavvio; backoff; persiste `restarts++`           |
| Il figlio va in timeout sull'handshake di ready | Tratta come fallimento d'avvio; backoff; ritenta fino a `maxRestarts`     |
| Mancata corrispondenza d'identità del container | Espone l'errore; marca l'app `crashed`; nessun tentativo automatico              |
| Errore di compilazione TS                   | Espone l'errore; in modalità dev, il watcher ritenterà al salvataggio successivo |
| Modulo di bootstrap non trovato         | Marca `crashed`; espone l'errore dal loader                  |
| Il janitor trova un orfano               | Invia `SIGKILL` all'orfano; registra nei log                                      |

## Anti-pattern {#anti-patterns}

- **Un unico bootstrap enorme con molti `@Module` in modalità classic.**
  Carica tutto in un solo processo. Preferisci la modalità module-worker con
  un processo per responsabilità.
- **Modificare direttamente il DB di stato del daemon per rimuovere un'app in crash.**
  Usa `omnitron stop project/stack/app` per intervenire sull'applicazione interessata.
- **File watcher in produzione.** Spreca CPU e rischia di eseguire
  accidentalmente hot-reload in produzione al push di una configurazione.
  Gli ecosistemi di produzione dovrebbero impostare `watch: false` sulla voce
  dello stack o dell'app (oppure avviare il daemon con `omnitron up --no-watch` /
  `OMNITRON_NO_WATCH=1`).
- **Dichiarazioni di topologia cicliche.** Il resolver delle dipendenze
  rileva i cicli e rifiuta l'avvio. Effettua il refactoring per spezzare
  il ciclo (spesso introducendo un modulo di interfaccia condiviso importato
  da entrambe le parti).
- **Mescolare modalità classic e worker nella stessa app.** Scegline una.
  L'orchestrator può eseguire entrambe le modalità affiancate, ma solo tra
  app diverse — all'interno di una singola app, la modalità è globale.

## Conferme di arresto {#stop-acknowledgements}

Un'applicazione viene marcata come `stopped` solo dopo che il suo supervisor,
il gruppo di processi classic e i pool della topologia hanno confermato la
terminazione. I pool falliti conservano i propri handle per il ripristino. Il
launcher classic utilizza l'helper di terminazione dei processi di Titan; un
segnale inviato o un'attesa scaduta non possono trasformarsi in un arresto
riuscito.

Il teardown dell'infrastruttura segnala i container falliti e mantiene la
proprietà dello stack e le prenotazioni delle porte finché la rimozione non
ha successo. L'adapter Docker di Xec risolve un nome in un ID container
immutabile e ne verifica l'assenza dopo la rimozione. Un nome sostituito, un
daemon non disponibile o una richiesta negata costituiscono un fallimento
esplicito.

L'adapter Docker di Xec preserva il periodo di grazia richiesto per l'arresto
e lascia il tempo necessario alla conferma del trasporto. Se la scadenza viene
superata, l'esito è sconosciuto. Ispeziona il container tramite il suo ID
originale prima di ritentare o procedere con l'escalation.

Il ritiro del servizio RPC fa parte della conferma. Un ritiro fallito
mantiene il proprio router per i tentativi successivi mentre la terminazione
del processo prosegue. I pool distrutti rifiutano gli spawn tardivi in
background; la distruzione è terminale.

L'owner memorizza un fence SQLite a durabilità FULL per progetto/stack. Lega l'arresto
alle generazioni esatte degli handle e a un'identità dell'operazione. La ripresa
automatica non può annullare un arresto intenzionale. Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per le ricevute controller/nodo, i prerequisiti di rollout e i limiti di allocazione residui.

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — cosa invoca l'orchestrator
- [Architettura](./architecture.md) — dove si colloca l'orchestrator
- [titan-pm](../titan/modules/pm.mdx) — il process manager su cui si basa l'orchestrator
- [Riferimento ai servizi](./services-reference.md) — `OmnitronDaemon.exec`
  instrada attraverso il router dei servizi
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
