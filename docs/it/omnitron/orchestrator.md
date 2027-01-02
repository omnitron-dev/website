---
sidebar_position: 5
id: "it/omnitron/orchestrator"
slug: "/it/docs/omnitron/orchestrator"
title: "Orchestratore"
description: "La pipeline di avvio per app — bootstrap, fork, watch e passaggio di consegne."
locale: "it"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# Orchestratore {#orchestrator}

L'orchestratore è la pipeline di avvio per singola app del daemon. Il
daemon decide **quando** avviare un'app; l'orchestratore gestisce
**come** farlo: individua il bootstrap, compila TypeScript se necessario,
risolve le dipendenze, effettua il fork dei processi figli corretti, collega la DI,
aggancia un file watcher in sviluppo, supervisiona i crash ed esegue
lo spegnimento pulito.

Verificato rispetto a `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — servizio di livello superiore
- `app-handle.ts` — stato del supervisore per app
- `bootstrap-loader.ts` — individua e carica bootstrap.{js,ts}
- `bootstrap-process.ts` — entrypoint di bootstrap per app (modalità classic)
- `module-worker-process.ts` — entrypoint per processo (modalità worker)
- `classic-launcher.ts` — avvia tramite fork il bootstrap in modalità classic
- `ts-compiler.ts` — compilazione JIT di TypeScript
- `file-watcher.ts` — hot reload in sviluppo
- `dependency-resolver.ts` — ordine di avvio basato sulla topologia
- `service-router.ts` — instradamento RPC verso le app
- `process-janitor.ts` — raccolta di processi orfani e zombie
- `build-service.ts` — bundle / tarball di produzione
:::

## Due modalità di avvio {#two-launch-modes}

L'orchestratore supporta due distinte modalità di avvio delle app. La modalità viene
selezionata rigorosamente dalla dichiarazione `IEcosystemAppEntry`: le voci che impostano
`bootstrap` vengono eseguite in **modalità bootstrap (module-worker)**, mentre le voci che
impostano `script` vengono eseguite in **modalità classic**.

### Modalità classic {#classic-mode}

Un singolo processo figlio esegue direttamente il file `script` della voce in un gruppo
di processi distaccato. Tale entrypoint è responsabile della creazione di ogni
`Application`, di ogni `@Module` e di qualsiasi gestione interna dei
sottoprocessi.

| Caratteristica                  | Comportamento                                                       |
| ------------------------------- | ------------------------------------------------------------------- |
| Fork                            | 1 per app                                                           |
| Memoria                         | Tutti i moduli Titan in un unico processo                           |
| Tempo di avvio                  | Più alto — carica tutto                                             |
| Caso d'uso                      | App legacy, servizi in stile monolite                               |
| Semantica dei crash             | A livello di app; l'intero processo termina e il daemon lo riavvia  |

### Modalità module-worker (predefinita per le nuove app) {#module-worker-mode-default-for-new-apps}

Un processo figlio per ogni `IProcessEntry` dichiarato in
`defineSystem({processes: [...]})`. Ciascun processo figlio importa **solo**
il file di modulo di quel processo ed esegue direttamente `Application.create(module)`.

| Caratteristica                  | Comportamento                                                                    |
| ------------------------------- | -------------------------------------------------------------------------------- |
| Fork                            | N — uno per `IProcessEntry` (× `instances`)                                      |
| Memoria                         | Minimo per processo — solo ciò che usa quel modulo                               |
| Tempo di avvio                  | Inferiore per singolo processo; il totale può essere simile ma parallelizzabile  |
| Caso d'uso                      | App multi-processo moderne, pool di worker, requisiti di isolamento              |
| Semantica dei crash             | Per singolo processo; il daemon riavvia soltanto il processo fallito             |

Imposta `bootstrap` su `IEcosystemAppEntry` per la modalità module-worker (`defineSystem`
con `processes: [...]`), oppure `script` per la modalità classic a processo singolo.

## Handle dell'app {#app-handle}

`AppHandle` è il record del supervisore per singola app mantenuto all'interno
dell'orchestratore. Contiene:

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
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
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

L'handshake di readiness è obbligatorio: il daemon non considera
un'app "in esecuzione" finché almeno un processo figlio non segnala di essere pronto.

## Bootstrap loader — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carica il percorso esplicito `bootstrapPath` dichiarato su `IEcosystemAppEntry.bootstrap`.
In produzione, quando `bootstrapPath` punta a `/src/<rel>.ts` ed esiste il corrispondente
output di build `/dist/<rel>.js`, `bootstrap-loader.ts` rimappa automaticamente su quel
file compilato (`toCompiledPath()`); non esegue il rilevamento automatico di file
non dichiarati `<cwd>/dist/bootstrap.js` o `<cwd>/src/bootstrap.ts`.

Quando il file risolto è TypeScript, passa attraverso il compilatore TS integrato.
Quando è già JS compilato, esegue direttamente `import`.

## Compilatore TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Il lettore delle dichiarazioni compila le definizioni di bootstrap TypeScript con esbuild così che
Node standard possa ispezionare la topologia aggiornata prima di avviare i worker. Letture delle dichiarazioni,
build dei worker e rebuild sotto watch condividono `runtime-package-resolution.ts`:

- Le dipendenze TypeScript del workspace vengono compilate con i loro import relativi,
  i decorator e le proprietà dei parametri del costruttore. Gli export dei pacchetti solo ESM funzionano.
- I pacchetti SDK e di registry compilati restano esterni, preservando le rispettive
  identità di modulo e DI installate. Ciascun import mantiene la dipendenza selezionata dal
  proprio pacchetto di origine, inclusa la versione di dipendenza privata di una libreria.
- I percorsi esterni sono relativi alla **directory di output fisica**. Un progetto
  registrato può essere un symlink di directory; Node risolve quel symlink quando importa
  l'output. L'uso della profondità lessicale produrrebbe un percorso di dipendenza non valido.
  I percorsi ESM preservano inoltre spazi, `#` e `%` tramite codifica URL.

Qualifica uno stack di sviluppo attraverso il relativo percorso registrato, incluso qualsiasi symlink,
non solo attraverso il checkout fisico. Verifica un avvio iniziale, una modifica a una libreria condivisa
che attiva un rebuild in watch e un nuovo riavvio manuale dopo aver disabilitato
il watch. Questo controlla la stessa politica di compilazione utilizzata dal proprietario residente.

| Comportamento                      | Quando                                                                                                                                                                  |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compilazione pulita                | A ogni chiamata `compileBootstrap` (nessuna cache mtime né riutilizzo tra avvii)                                                                                        |
| Errori di compilazione             | Sollevati — esposti al chiamante                                                                                                                                        |
| Source map                         | Esterne (`sourcemap: 'external'`) quando viene fornito `onInputs`; altrimenti `false`                                                                                   |
| Posizione dell'output              | Accanto al sorgente come dotfile esclusivo `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (ignorato da git), rimosso al rilascio / all'uscita del processo — nessuna directory di cache globale |

## Risolutore delle dipendenze — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Legge il grafo della topologia implicito nelle dichiarazioni `topology` di ciascun
processo (`expose` / `access`). Calcola un ordine di avvio tale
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
delle app. Quando arriva la chiamata `exec({name, service, method, args})`
del daemon, il router:

1. Cerca l'`AppHandle` tramite il nome dell'app.
2. Trova il processo all'interno dell'app che ospita il servizio
   richiesto (tramite la mappa dei servizi rilevata).
3. Inoltra la chiamata tramite il trasporto Netron di quel processo.
4. Restituisce il risultato.

Per la modalità pool (`instances > 1`), il router effettua il dispatch tramite
`execute()` del pool PM, che bilancia il carico tra le istanze
utilizzando una politica power-of-two-choices (P2C).

## File watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

In modalità dev (o quando `watch` è abilitato per un'app), l'orchestratore
esegue un `FileWatcher` per app basato sull'API nativa di Node
`fs.watch({ recursive: true })` (non chokidar). Alla modifica di un file:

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
  bundle: eseguire `fs.watch` sullo stesso albero in aggiunta a ciò
  produceva trigger di riavvio duplicati e sfalsati (una delle cause principali
  delle tempeste di riavvii in modalità dev).
- **Le app classic / non-bootstrap** ottengono il watcher `fs.watch`,
  che a seguito di una modifica applica il debounce e poi chiama `restartApp`.
- Una directory di watch mancante viene registrata a livello **error** (altrimenti
  l'hot reload risulterebbe silenziosamente compromesso), non warn.
- **Compile-before-stop e incidenti di watch:** prima di arrestare la generazione in servizio,
  il proprietario dell'esecuzione prepara tutti i bundle dei processi (oppure compila il TypeScript classic /
  esegue un controllo sintattico Node sul JavaScript classic). Una build fallita lascia intatti il PID
  in servizio e la registrazione del watch, registra un `SourceWatchReading` strutturato
  (`build.state`, `attempt`, `accepted` e `issue` sanitizzato esposto da
  `omnitron watch status` e dalla Console) e rimuove i punti di ingresso compilati temporanei
  di proprietà all'uscita del processo figlio.

Il debounce predefinito è di **300 ms**, sovrascrivibile per singola app tramite la
configurazione `watch`; i salvataggi degli editor producono spesso più eventi, quindi
il watcher comprime una raffica in un singolo riavvio per finestra.

## Classic launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Avvia tramite fork direttamente `entry.script` in un gruppo di processi distaccato (compilando `.ts` tramite
esbuild con fallback su `tsx`) e attende la readiness. Gestisce:

- reindirizzamento di stdio per la raccolta dei log.
- inoltro dei segnali (`SIGTERM` → processo figlio).
- rilevamento dei crash tramite osservazione dell'exit code e pulizia dei punti di ingresso compilati temporanei di proprietà all'uscita del processo figlio (ignorati dal file watcher; i timer di backoff di cooldown per il riavvio dopo crash classic sono gestiti da `OrchestratorService.coolDownTimers`).

## Entrypoint module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La classe generica compatibile con `@Process` che il runtime worker PM
istanzia per ogni voce di topologia basata su modulo (una per
`IProcessEntry`). L'orchestratore collega queste istanze tramite un `ProcessSupervisor`
PM anziché eseguire direttamente il fork di questo file. Ogni
worker:

1. Riceve i propri `bootstrapPath` + `processName` tramite
   `init(bootstrapPath, processName)`.
2. Carica la definizione di bootstrap per trovare il corrispondente
   `IProcessEntry`.
3. Importa il file `module` del processo.
4. Individua il provider decorato con `@Service` nei metadati del
   modulo.
5. Crea un'`Application` Titan con il modulo della voce.
6. Esegue il ciclo di vita (`onInit` → `onStart`; quando è dichiarato `activation: 'after-ready'`,
   `hooks.prepare(app, signal)` restituisce un `PreparedOperation`, e il proprietario verifica
   tutti i worker e i probe prima di chiamare `claim` e nuovamente prima di `activate`, eseguendo il drain
   del lavoro preparato prima dello smaltimento del provider).
7. Espone i metodi del servizio tramite RPC Netron e segnala di essere
   pronto.

Un invariante fondamentale: il processo figlio importa il **singolo file di modulo**
dichiarato in `IProcessEntry.module` — non l'intero bootstrap —
così un'app con 10 processi carica 10 sottoinsiemi disgiunti di codice.

## Osservazione dei gruppi di servizi interni {#internal-service-group-observation}

Quando un'applicazione bootstrap installata dipende da un
[gruppo di servizi interni isolato](./infrastructure.md#isolated-internal-service-groups)
(`docker.network: { name, internal: true }`), il controller propaga
`managedServiceGroups` nell'allocazione del nodo e l'execution owner
allega un `internalServices` (`InternalServicePlan`) generato dall'owner stesso prima
di avviare i worker (rifiutato se dichiarato direttamente nell'input del progetto):

- **Pinning e criticità forzata:** Prima di avviare i worker, l'owner fissa
  i container di ciascun gruppo interno, i volumi rootless, il comando di probe e
  gli endpoint di loopback, e forza ogni processo supervisionato in quell'applicazione
  a `critical: true`. Lo stesso pinning viene ricontrollato prima delle operazioni
  `claim` e `activate` di `activation: 'after-ready'`.
- **IPC dei worker con ambito sull'owner (`RUNTIME_CONTEXT.observeInternalGroup`):**
  I worker installati verificati ricevono
  `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>` su
  `InstalledRuntimeContext` (`@omnitron-dev/omnitron/runtime`), supportato da un
  canale IPC riservato padre-figlio (`omnitron:observe-internal-services`, singola
  richiesta in-flight per worker, timeout di 12 secondi, interrotto allo shutdown e
  limitato rigorosamente al fork proprietario).
- **Prontezza confermata dei peer (`workersReady`):** `workersReady` è `true` solo
  quando il worker richiedente, tutti i worker fratelli in tutti i pool di processi
  e la rispettiva release di avvio verificata risultano confermati online sia prima che dopo
  l'ispezione del gruppo interno, consentendo ai worker di trattenere il lavoro in background
  finché l'intera generazione non è attiva. Gli owner che supportano questo contratto espongono
  `internalServiceObservation: 1` in `execution.ownerCapabilities`.

## Identità di Titan e percorsi delle applicazioni installate {#titan-identity-and-installed-application-paths}

L'applicazione e il suo adapter di bootstrap devono risolvere la stessa installazione fisica di Titan. Due copie della stessa versione esportano classi `Container` diverse. Se la dependency injection segnala una mancata corrispondenza di identità, verifica entrambi i percorsi nella diagnostica di avvio e ripristina l'installazione frozen dell'applicazione.

Sia i demoni coupled che quelli resident risolvono l'adapter dalle dipendenze correnti dell'applicazione. Un nuovo reader viene eseguito una volta per generazione dell'applicazione, così che i processi singoli e i worker del pool condividano l'adapter scelto. Un adapter danneggiato o una diversa installazione di Titan impediscono l'avvio. Quando è installato solo Titan, l'applicazione può usare un adapter dell'owner che risolva quello stesso Titan.

La modalità coupled accetta anche un bootstrap semplice senza alcun pacchetto del framework installato o dichiarato. In tal caso il demone fornisce il proprio adapter.

Questo comportamento è esposto tramite la capability dell'owner `applicationRuntimeResolution: 1`, riportata in `execution.ownerCapabilities` da `omnitron status --json` e dall'API condivisa di stato del demone. Gli owner meno recenti possono conservare le risoluzioni dei pacchetti Node tra un riavvio e l'altro dell'applicazione. Sostituire `node_modules` sotto lo stesso percorso assoluto di bootstrap può quindi avviare l'adapter precedente contro la nuova applicazione. Aggiornare solo il backend non aggiorna il resolver dell'owner. Ripristina l'SDK applicativo precedente coerente oppure prepara una transizione qualificata dell'owner con pausa dell'applicazione e rollback.

Per un aggiornamento dell'SDK di sviluppo, metti in pausa solo i watcher dei sorgenti e le applicazioni interessate, esegui la normale installazione frozen delle dipendenze, quindi riavvia tali applicazioni tramite Omnitron per ricompilare i rispettivi entry point. Preserva le selezioni dei watcher degli altri progetti. Verifica la prontezza prima di ripristinare la selezione originale. La qualificazione deve testare l'aggiornamento e il rollback sotto un unico owner resident; un import riuscito da una shell nuova non copre la sua cronologia di risoluzioni memorizzate nella cache.

Per un'applicazione installata, mantieni ogni revisione del codice e le relative dipendenze in una directory fisica distinta. Preserva i percorsi di registrazione e di stato del progetto. Verifica il nuovo avvio tramite l'owner esistente, ripeti l'avvio ordinario dell'applicazione e testa il ritorno all'installazione precedente. Verifica separatamente i comandi dei job quando un job pianificato avvia un proprio interprete. Un normale stack di sviluppo locale esegue il proprio working tree.

## Janitor dei processi — `process-janitor.ts` {#process-janitor--process-janitorts}

Scansione in background che ripulisce:

- **Orfani** — processi figli il cui `AppHandle` non esiste
  più (ad es., il demone è stato terminato a metà dello spawn).
- **Zombie** — processi figli terminati il cui exit status non è
  stato ancora raccolto.

Viene eseguito periodicamente; mai in modo così aggressivo da terminare figli
legittimi. L'esistenza del janitor garantisce che il riavvio di un demone
non lasci PID figli orfani in sospeso.

## Servizio di build — `build-service.ts` {#build-service--build-servicets}

Pre-impacchetta ogni entry point di processo (tramite esbuild) nella
directory `.omnitron-build/` dell'app in modo che il demone importi un singolo
`bootstrap.js` compilato invece di ricompilare i sorgenti a ogni avvio.
Questo è il percorso di bundling a runtime; gestisce inoltre il watcher
del grafo di import di esbuild usato per l'hot reload in modalità bootstrap.

> Il **tarball** di deployment per `omnitron deploy build <app>` segue
> un percorso separato: passa attraverso `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), che esegue il `pnpm build`
> dell'app, risolve le dipendenze del workspace e scrive
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La
> CLI riporta il percorso dell'artefatto, la versione, la dimensione e il checksum.

## Semantica di reload {#reload-semantics}

`omnitron reload <app>` attiva un rolling reload dove supportato:

- In **modalità module-worker**: `ProcessSupervisor.restartChild()` riavvia ciascun
  processo figlio dichiarato in sequenza, **fermandosi al primo fallimento di un figlio,
  al cambio di identità o al timeout di health di 30 secondi** invece di proseguire con
  i figli successivi. I pool multi-istanza (`instances > 1`)
  drenano i worker mentre portano i sostituti allo stato ready; i figli a istanza singola
  si fermano e si riavviano con una breve interruzione.
- In **modalità classic** (o per qualsiasi app senza supervisor): ripiega direttamente su
  `restartApp(name)` (arresto e successivo avvio — nessun fork affiancato).

(Omettendo `<app>` in `omnitron reload` viene invocato `restartAll()`.)

## Controllo del watch (API operatore) {#watch-control-operator-api}

Il servizio `OmnitronDaemon` espone:

| Metodo                                    | Effetto                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Avvia il watching delle app elencate (tutte se omesso) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Ferma tutti i file watcher                                |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` dove ogni voce contiene `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Ispeziona, mette in pausa o riprende il watching dei sorgenti per singola app con relative ricevute |

La CLI espone implicitamente queste funzionalità tramite il flag `--no-watch`
su `omnitron up` — a runtime puoi attivarle o disattivarle senza riavviare.

## Osservabilità per app {#per-app-observability}

Ogni app avviata riporta:

- **Log stdio** → acquisiti dal servizio log-collector del demone.
- **Metriche di processo** campionate dal demone. I campioni dei worker raggiungono il controller tramite l'outbox di replica autenticato.
- **Probe di health** → raccolti dallo scheduler di health del demone.
- **Ready / shutdown** → handshake IPC sul canale fork.

L'orchestratore strumenta ogni fork affinché questi segnali siano
automatici — le app non devono collegare nulla esplicitamente oltre
al caricamento dei moduli `titan-health` / `titan-metrics`.

## Ripristino dai guasti {#failure-recovery}

| Sintomo                            | Risposta dell'orchestratore                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| Il processo figlio termina con codice diverso da zero | Applica la policy di riavvio; backoff; persiste `restarts++` |
| Il processo figlio va in timeout sull'handshake ready | Tratta come fallimento di avvio; backoff; ritenta fino a `maxRestarts` |
| Mancata corrispondenza dell'identità del container | Espone l'errore; marca l'app come `crashed`; nessun nuovo tentativo automatico |
| Errore di compilazione TS          | Espone l'errore; in modalità dev, il watcher ritenterà al salvataggio successivo |
| Modulo di bootstrap non trovato    | Marca come `crashed`; espone l'errore dal loader               |
| Il janitor trova un processo orfano | Invia `SIGKILL` all'orfano; registra nei log                   |

## Anti-pattern {#anti-patterns}

- **Un unico bootstrap enorme con molti `@Module` in modalità classic.**
  Carica tutto in un solo processo. Preferisci la modalità module-worker con
  un processo per ciascuna responsabilità.
- **Modificare manualmente il DB di stato del demone per rimuovere un'app in crash.** Usa
  `omnitron stop project/stack/app` per intervenire sull'applicazione interessata.
- **File watcher in produzione.** Spreca CPU e rischia un
  hot-reload accidentale in produzione al push di una configurazione. Gli ecosistemi
  di produzione dovrebbero impostare `watch: false` sulla voce dello stack o dell'app
  (oppure avviare il demone con `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Dichiarazioni di topologia cicliche.** Il resolver delle dipendenze
  rileva i cicli e rifiuta l'avvio. Effettua il refactoring per interrompere il
  ciclo (spesso basta introdurre un modulo di interfaccia condiviso importato da entrambi
  i lati).
- **Mescolare la modalità classic e quella worker in una stessa app.** Scegline una.
  L'orchestratore può eseguire entrambe le modalità affiancate, ma solo tra
  app diverse — all'interno di una singola app la modalità è globale.

## Conferme di arresto {#stop-acknowledgements}

Un'applicazione viene marcata come `stopped` solo dopo che il suo supervisor, il gruppo di processi classic
e i pool della topologia hanno confermato la terminazione. I pool falliti conservano i propri handle per
il ripristino. Il launcher classic utilizza l'helper di terminazione dei processi di Titan; un segnale
inviato o un'attesa scaduta non possono trasformarsi in un arresto riuscito.

Il teardown dell'infrastruttura segnala i container falliti e conserva la titolarità dello stack e
le prenotazioni delle porte finché la rimozione non ha successo. L'adapter Docker di Xec risolve un nome
in un ID container immutabile e ne verifica l'assenza dopo la rimozione. Un nome sostituito,
un demone non disponibile o una richiesta negata costituiscono un fallimento esplicito.

L'adapter Docker di Xec preserva il periodo di grazia richiesto per l'arresto e lascia
il tempo necessario per la conferma di trasporto. Se la scadenza viene superata, l'esito
è sconosciuto. Ispeziona il container tramite il suo ID originale prima di ritentare o
effettuare un'escalation.

Il ritiro dei servizi RPC fa parte della conferma. Un ritiro fallito mantiene
il proprio router per consentire nuovi tentativi mentre la terminazione dei processi prosegue comunque. I pool distrutti rifiutano
gli spawn tardivi in background; la distruzione è terminale.

L'owner memorizza un fence SQLite con durabilità FULL per ciascun project/stack. Questo lega l'arresto
alle generazioni esatte degli handle e a un'identità dell'operazione. La ripresa automatica non può
annullare un arresto intenzionale. Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per le ricevute di controller/nodo, i prerequisiti di rollout e i limiti residui di allocazione.

## Vedi anche {#see-also}

- [Demone](./daemon.md) — cosa invoca l'orchestratore
- [Architettura](./architecture.md) — dove si colloca l'orchestratore
- [titan-pm](../titan/modules/pm.mdx) — il process manager su cui si
  basa l'orchestratore
- [Riferimento ai servizi](./services-reference.md) — `OmnitronDaemon.exec`
  instrada tramite il router dei servizi
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
