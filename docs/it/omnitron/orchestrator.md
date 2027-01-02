---
sidebar_position: 5
id: "it/omnitron/orchestrator"
slug: "/it/docs/omnitron/orchestrator"
title: "Orchestratore"
description: "La pipeline di avvio per singola app: bootstrap, fork, watch e hand-off."
locale: "it"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# Orchestratore {#orchestrator}

L'orchestratore è la pipeline di avvio per singola app del daemon. Il
daemon decide **quando** avviare un'app; l'orchestratore gestisce
**come** farlo — individua il bootstrap, compila TypeScript se necessario,
risolve le dipendenze, esegue il fork dei processi figli appropriati,
collega la DI, aggancia un file watcher in sviluppo, supervisiona i crash
ed esegue uno shutdown pulito.

Verificato rispetto a `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — servizio di livello superiore
- `app-handle.ts` — stato del supervisore per singola app
- `bootstrap-loader.ts` — individua e carica bootstrap.{js,ts}
- `bootstrap-process.ts` — entrypoint di bootstrap per singola app (classic)
- `module-worker-process.ts` — entrypoint per singolo processo (modalità worker)
- `classic-launcher.ts` — esegue il fork del bootstrap in modalità classic
- `ts-compiler.ts` — compilazione TypeScript JIT
- `file-watcher.ts` — hot reload in sviluppo
- `dependency-resolver.ts` — ordinamento di avvio in base alla topologia
- `service-router.ts` — instradamento RPC verso le app
- `process-janitor.ts` — raccolta di processi orfani e zombie
- `build-service.ts` — bundle / tarball di produzione
:::

## Due modalità di avvio {#two-launch-modes}

L'orchestratore supporta due distinte configurazioni di avvio delle app. La modalità viene selezionata
rigorosamente dalla dichiarazione `IEcosystemAppEntry`: le voci che impostano `bootstrap`
vengono eseguite in **modalità bootstrap (module-worker)**, mentre le voci che impostano `script` vengono eseguite in
**modalità classic**.

### Modalità classic {#classic-mode}

Un singolo processo figlio esegue direttamente il file `script` della voce in un gruppo
di processi distaccato. Tale entrypoint è responsabile della creazione di ogni
`Application`, di ogni `@Module` e di qualsiasi gestione interna di
sottoprocessi.

| Caratteristica                 | Comportamento                                                   |
| ------------------------------ | --------------------------------------------------------------- |
| Fork                           | 1 per app                                                       |
| Memoria                        | Tutti i moduli Titan in un unico processo                       |
| Tempo di avvio                 | Più elevato — carica tutto                                      |
| Caso d'uso                     | App legacy, servizi in stile monolite                           |
| Semantica di crash             | A livello di app; l'intero processo termina, il daemon lo riavvia |

### Modalità module-worker (predefinita per le nuove app) {#module-worker-mode-default-for-new-apps}

Un processo figlio per ciascun `IProcessEntry` dichiarato in
`defineSystem({processes: [...]})`. Ogni figlio importa **esclusivamente**
il file del modulo di quel processo ed esegue direttamente `Application.create(module)`.

| Caratteristica                 | Comportamento                                                                 |
| ------------------------------ | ----------------------------------------------------------------------------- |
| Fork                           | N — uno per `IProcessEntry` (× `instances`)                                   |
| Memoria                        | Minima per processo — solo ciò che usa quel modulo                            |
| Tempo di avvio                 | Inferiore per singolo processo; il totale può essere simile ma parallelizzabile |
| Caso d'uso                     | App multi-processo moderne, pool di worker, requisiti di isolamento           |
| Semantica di crash             | Per singolo processo; il daemon riavvia soltanto il processo fallito          |

Imposta `bootstrap` su `IEcosystemAppEntry` per la modalità module-worker (`defineSystem`
con `processes: [...]`), oppure `script` per la modalità classic a processo singolo.

## Handle dell'app {#app-handle}

`AppHandle` è il record di supervisione per singola app mantenuto all'interno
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

Un `AppHandle` per app. L'handle sopravvive ai riavvii; il riferimento a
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

L'handshake di pronto stato (ready) è obbligatorio — il daemon non considera
un'app "in esecuzione" finché almeno un processo figlio non segnala di essere pronto.

## Loader del bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carica il percorso esplicito `bootstrapPath` dichiarato su `IEcosystemAppEntry.bootstrap`.
In produzione, quando `bootstrapPath` punta a `/src/<rel>.ts` ed esiste il corrispondente
output di build `/dist/<rel>.js`, `bootstrap-loader.ts` esegue automaticamente il mapping verso tale
file compilato (`toCompiledPath()`); non ricerca automaticamente file
`<cwd>/dist/bootstrap.js` o `<cwd>/src/bootstrap.ts` non dichiarati.

Quando il file risolto è TypeScript, passa attraverso il compilatore
TS integrato. Quando è già JS compilato, esegue direttamente l'`import`.

## Compilatore TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Il lettore delle dichiarazioni compila le definizioni di bootstrap TypeScript con esbuild in modo che
Node puro possa ispezionare la topologia aggiornata prima di avviare i worker. Letture delle dichiarazioni,
build dei worker e ricompilazioni in modalità watch condividono `runtime-package-resolution.ts`:

- Le dipendenze TypeScript del workspace vengono compilate con i relativi import relativi,
  i decorator e le proprietà dei parametri del costruttore. Gli export dei pacchetti solo ESM funzionano correttamente.
- I pacchetti SDK e di registry già compilati restano esterni, preservando le identità
  dei moduli installati e della DI. Ogni import mantiene la dipendenza selezionata dal proprio
  pacchetto originale, inclusa la versione privata della dipendenza di una libreria.
- I percorsi esterni sono relativi alla **directory fisica di output**. Un progetto
  registrato può essere un symlink a una directory; Node risolve quel symlink durante l'import
  dell'output. L'uso della sua profondità lessicale produrrebbe un percorso di dipendenza non valido.
  I percorsi ESM preservano inoltre spazi, `#` e `%` tramite codifica URL.

Qualifica uno stack di sviluppo attraverso il relativo percorso registrato, incluso qualsiasi symlink,
e non soltanto tramite il checkout fisico. Verifica un avvio iniziale, una modifica a una libreria condivisa
che attiva una ricompilazione in watch e un riavvio manuale a freddo dopo aver disabilitato il
watch. Ciò verifica la stessa politica di compilazione utilizzata dal proprietario residente.

| Comportamento                      | Quando                                        |
| ---------------------------------- | --------------------------------------------- |
| Compilazione a freddo              | A ogni chiamata `compileBootstrap` (nessuna cache mtime né riutilizzo tra avvii) |
| Errori di compilazione             | Sollevati — propagati al chiamante            |
| Source map                         | Esterne (`sourcemap: 'external'`) quando viene passato `onInputs`; altrimenti `false` |
| Posizione dell'output              | Accanto al sorgente come dotfile esclusivo `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (ignorato da git), rimosso al rilascio / all'uscita del processo — nessuna directory di cache globale |

## Risolutore delle dipendenze — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Legge il grafo topologico implicito nelle dichiarazioni `topology`
(`expose` / `access`) di ciascun processo. Calcola un ordine di avvio tale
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

Instrada le chiamate RPC tra l'orchestratore e i singoli processi delle
app. Quando arriva la chiamata `exec({name, service, method,
args})` del daemon, il router:

1. Cerca `AppHandle` per nome dell'app.
2. Trova il processo all'interno dell'app che ospita il servizio
   richiesto (tramite la mappa dei servizi rilevata).
3. Esegue il proxy della chiamata attraverso il trasporto Netron di quel processo.
4. Restituisce il risultato.

Per la modalità pool (`instances > 1`), il router smista la richiesta tramite
`execute()` del pool PM, che bilancia il carico tra le istanze
usando una politica power-of-two-choices (P2C).

## File watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

In modalità dev (o quando `watch` è abilitato per un'app), l'orchestratore
esegue un `FileWatcher` per singola app basato su `fs.watch({ recursive: true })`
nativo di Node (non chokidar). Alla modifica di un file:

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
  bundle — eseguire anche `fs.watch` sullo stesso albero in aggiunta a ciò
  produceva trigger di riavvio duplicati e sfalsati (una delle cause principali
  delle tempeste di riavvii in modalità dev).
- **Le app classic / non-bootstrap** ricevono il watcher `fs.watch`,
  che a fronte di una modifica applica un debounce e poi chiama `restartApp`.
- Una directory di watch mancante viene registrata a livello **error** (altrimenti
  l'hot reload risulterebbe silenziosamente rotto), non warn.
- **Compilazione prima dell'arresto e incidenti di watch:** prima di arrestare la generazione in servizio,
  l'execution owner prepara tutti i bundle di processo (oppure compila il TypeScript classic /
  esegue una verifica sintattica Node sul JavaScript classic). Una build fallita lascia intatti il PID
  in servizio e la registrazione del watch, registra un `SourceWatchReading` strutturato
  (`build.state`, `attempt`, `accepted` e `issue` sanitizzato esposti da
  `omnitron watch status` e dalla Console) e rimuove gli entrypoint compilati temporanei
  di proprietà all'uscita del processo figlio.

Il debounce predefinito è di **300 ms**, sovrascrivibile per singola app tramite la
configurazione `watch`; i salvataggi dell'editor producono spesso più eventi, quindi
il watcher accorpa una raffica in un singolo riavvio per finestra temporale.

## Launcher classic — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Esegue direttamente il fork di `entry.script` in un gruppo di processi distaccato (compilando `.ts` tramite
esbuild con un fallback `tsx`) e attende che sia pronto. Gestisce:

- il piping di stdio per la raccolta dei log;
- l'inoltro dei segnali (`SIGTERM` → figlio);
- il rilevamento dei crash tramite osservazione del codice di uscita e la pulizia degli entrypoint compilati temporanei di proprietà all'uscita del processo figlio (ignorati dal file watcher; i timer di backoff del cooldown di riavvio dopo crash classic sono gestiti da `OrchestratorService.coolDownTimers`).

## Entrypoint module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La classe generica compatibile con `@Process` che il worker-runtime PM
istanzia per ciascuna voce topologica basata su modulo (una per
`IProcessEntry`). L'orchestratore collega queste istanze tramite un
`ProcessSupervisor` PM anziché eseguire direttamente il fork di questo file. Ogni
worker:

1. Riceve i propri `bootstrapPath` + `processName` tramite
   `init(bootstrapPath, processName)`.
2. Carica la definizione di bootstrap per trovare il corrispondente
   `IProcessEntry`.
3. Importa il file `module` del processo.
4. Individua il provider decorato con `@Service` nei metadati
   del modulo.
5. Crea un'`Application` Titan con il modulo della voce.
6. Esegue il ciclo di vita (`onInit` → `onStart`; quando è dichiarato `activation: 'after-ready'`,
   `hooks.prepare(app, signal)` restituisce una `PreparedOperation`, e l'owner verifica
   tutti i worker e i probe prima di chiamare `claim` e nuovamente prima di `activate`, drenando
   il lavoro preparato prima del disposal del provider).
7. Espone i metodi del servizio su Netron RPC e segnala di essere
   pronto.

Un invariante fondamentale: il processo figlio importa **il singolo file del modulo**
dichiarato in `IProcessEntry.module` — non l'intero bootstrap —
così un'app con 10 processi carica 10 sottoinsiemi disgiunti di codice.

## Identità di Titan e percorsi delle applicazioni installate {#titan-identity-and-installed-application-paths}

L'applicazione e il relativo adattatore di bootstrap devono risolvere la stessa installazione fisica di Titan. Due copie della stessa versione esportano classi `Container` differenti. Se la dependency injection segnala una mancata corrispondenza d'identità, controlla entrambi i percorsi nella diagnostica di avvio e ripristina l'installazione frozen dell'applicazione.

Sia i daemon accoppiati sia quelli residenti risolvono l'adattatore dalle dipendenze correnti dell'applicazione. Un reader nuovo viene eseguito una volta per generazione dell'applicazione, quindi i singoli processi e i worker del pool condividono l'adattatore scelto. Un adattatore danneggiato o un'installazione diversa di Titan impedisce l'avvio. Quando è installato solo Titan, l'applicazione può utilizzare un adattatore dell'owner che risolve quello stesso Titan.

La modalità accoppiata accetta anche un bootstrap semplice senza alcun pacchetto del framework installato o dichiarato. In tal caso, il daemon fornisce il proprio adattatore.

Questo comportamento è annunciato come capacità dell'owner `applicationRuntimeResolution: 1`, riportata in `execution.ownerCapabilities` da `omnitron status --json` e dall'API di stato condivisa del daemon. Gli owner meno recenti possono mantenere le risoluzioni dei pacchetti Node tra un riavvio e l'altro dell'applicazione. La sostituzione di `node_modules` sotto lo stesso percorso assoluto di bootstrap può quindi avviare l'adattatore precedente con la nuova applicazione. L'aggiornamento del solo backend non aggiorna il resolver dell'owner. Ripristina l'SDK applicativo coerente precedente oppure prepara una transizione qualificata dell'owner con una pausa dell'applicazione e un rollback.

Per un aggiornamento dell'SDK di sviluppo, metti in pausa solo i source watcher e le applicazioni interessate, esegui la normale installazione frozen delle dipendenze, quindi riavvia tali applicazioni tramite Omnitron per ricompilare i rispettivi entry point. Preserva le selezioni dei watcher degli altri progetti. Verifica la disponibilità prima di ripristinare la selezione originale. La qualificazione deve verificare l'aggiornamento e il rollback sotto un unico owner residente; un'importazione riuscita da una shell nuova non copre la cronologia delle risoluzioni memorizzate nella cache.

Per un'applicazione installata, mantieni ciascuna revisione del codice e le relative dipendenze in una directory fisica distinta. Preserva i percorsi di registrazione e di stato del progetto. Verifica il nuovo avvio tramite l'owner esistente, ripeti l'avvio ordinario dell'applicazione e testa il ritorno all'installazione precedente. Controlla separatamente i comandi dei job quando un job pianificato avvia un proprio interprete. Un normale stack di sviluppo locale esegue il proprio working tree.

## Process janitor — `process-janitor.ts` {#process-janitor--process-janitorts}

Pulizia in background che raccoglie:

- **Orfani** — processi figli il cui `AppHandle` non esiste più (ad es., il daemon è stato terminato a metà dello spawn).
- **Zombie** — processi figli terminati il cui stato di uscita non è stato ancora raccolto.

Viene eseguito periodicamente; mai in modo abbastanza aggressivo da terminare figli legittimi. L'esistenza del janitor garantisce che un riavvio del daemon non lasci un leak di PID figli orfani.

## Build service — `build-service.ts` {#build-service--build-servicets}

Pre-impacchetta ogni entry point di processo (tramite esbuild) nella directory `.omnitron-build/` dell'app, così il daemon importa un singolo `bootstrap.js` compilato invece di ricompilare i sorgenti a ogni avvio. Questo è il percorso di bundling a runtime; gestisce anche il watcher del grafo di importazione di esbuild usato per l'hot reload in modalità bootstrap.

> Il **tarball** di distribuzione per `omnitron deploy build <app>` segue un percorso separato: passa attraverso `ArtifactBuilder` (`src/project/artifact-builder.ts`), che esegue il `pnpm build` dell'app, risolve le dipendenze del workspace e scrive `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La CLI riporta il percorso dell'artefatto, la versione, la dimensione e il checksum.

## Semantica del reload {#reload-semantics}

`omnitron reload <app>` attiva un rolling reload dove supportato:

- In **modalità module-worker**: `ProcessSupervisor.restartChild()` riavvia sequenzialmente ogni processo figlio dichiarato, **fermandosi al primo errore di un figlio, cambio di identità o timeout di health di 30 secondi** invece di proseguire con i figli successivi. I pool multi-istanza (`instances > 1`) drenano i worker mentre portano i sostituti in stato pronto; i figli a istanza singola si fermano e si riavviano con una breve interruzione.
- In **modalità classic** (o per qualsiasi app senza un supervisor): ricade direttamente su `restartApp(name)` (arresto e successivo avvio — nessun fork affiancato).

(Omettendo `<app>` in `omnitron reload` viene invocato `restartAll()`.)

## Controllo del watch (API operatore) {#watch-control-operator-api}

Il servizio `OmnitronDaemon` espone:

| Metodo                                    | Effetto                                               |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Avvia il monitoraggio delle app elencate (tutte se omesso) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Ferma tutti i file watcher                            |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` dove ciascuna voce contiene `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Ispeziona, mette in pausa o riprende il source watching per singola app con ricevute |

La CLI espone implicitamente queste funzioni tramite il flag `--no-watch` su `omnitron up` — a runtime è possibile attivarle o disattivarle senza riavviare.

## Osservabilità per app {#per-app-observability}

Ogni app avviata segnala:

- **Log stdio** → acquisiti dal servizio log-collector del daemon.
- **Metriche di processo** vengono campionate dal daemon. I campioni dei worker raggiungono il controller tramite l'outbox di replica autenticata.
- **Probe di health** → raccolti dallo scheduler di health del daemon.
- **Ready / shutdown** → handshake IPC sul canale di fork.

L'orchestratore strumenta ogni fork in modo che questi segnali siano automatici — le app non devono collegare nulla esplicitamente oltre al caricamento dei moduli `titan-health` / `titan-metrics`.

## Ripristino dai guasti {#failure-recovery}

| Sintomo                            | Risposta dell'orchestratore                                    |
| ---------------------------------- | -------------------------------------------------------------- |
| Il figlio esce con codice non zero | Applica la politica di riavvio; backoff; persiste `restarts++` |
| Il figlio va in timeout sull'handshake di ready | Tratta come errore di avvio; backoff; ritenta fino a `maxRestarts` |
| Mancata corrispondenza d'identità del container | Espone l'errore; marca l'app come `crashed`; nessun nuovo tentativo automatico |
| Errore di compilazione TS          | Espone l'errore; se in modalità dev, il watcher riproverà al salvataggio successivo |
| Modulo di bootstrap non trovato    | Marca come `crashed`; espone l'errore dal loader               |
| Il janitor trova un orfano         | Invia `SIGKILL` all'orfano; registra nei log                   |

## Anti-pattern {#anti-patterns}

- **Un unico enorme bootstrap con molti `@Module` in modalità classic.** Carica tutto in un solo processo. Preferisci la modalità module-worker con un processo per area di responsabilità.
- **Modificare manualmente il DB di stato del daemon per rimuovere un'app in crash.** Usa `omnitron stop project/stack/app` per intervenire sull'applicazione interessata.
- **File watcher in produzione.** Spreca CPU e rischia di eseguire accidentalmente un hot-reload in produzione al push di una configurazione. Gli ecosistemi di produzione dovrebbero impostare `watch: false` sullo stack o sulla voce dell'app (oppure avviare il daemon con `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Dichiarazioni di topologia cicliche.** Il resolver delle dipendenze rileva i cicli e rifiuta l'avvio. Effettua un refactoring per spezzare il ciclo (spesso: introducendo un modulo di interfaccia condiviso importato da entrambi i lati).
- **Mescolare modalità classic e worker nella stessa app.** Scegline una. L'orchestratore può eseguire entrambe le modalità fianco a fianco, ma solo tra app diverse — all'interno di una stessa app, la modalità è globale.

## Conferme di arresto {#stop-acknowledgements}

Un'applicazione viene marcata come `stopped` solo dopo che il suo supervisor, il gruppo di processi classic e i pool di topologia hanno confermato la terminazione. I pool falliti mantengono i propri handle per il ripristino. Il launcher classic usa l'helper di terminazione dei processi di Titan; un segnale inviato o un'attesa scaduta non possono trasformarsi in un arresto riuscito.

Il teardown dell'infrastruttura segnala i container falliti e mantiene la titolarità dello stack e le prenotazioni delle porte finché la rimozione non ha successo. L'adattatore Docker di Xec risolve un nome in un ID container immutabile e ne verifica l'assenza dopo la rimozione. Un nome sostituito, un daemon non disponibile o una richiesta negata costituiscono un errore esplicito.

L'adattatore Docker di Xec preserva il periodo di grazia richiesto per l'arresto e concede tempo per la conferma di trasporto. Se la scadenza viene superata, l'esito è sconosciuto. Ispeziona il container tramite il suo ID originale prima di ritentare o effettuare un'escalation.

Il ritiro del servizio RPC fa parte della conferma. Un ritiro fallito mantiene il proprio router per i tentativi successivi mentre la terminazione del processo continua a essere eseguita. I pool distrutti rifiutano gli spawn tardivi in background; la distruzione è definitiva.

L'owner archivia un fence SQLite con durabilità FULL per progetto/stack. Lega l'arresto alle generazioni esatte degli handle e a un'identità di operazione. La ripresa automatica non può cancellare un arresto intenzionale. Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops) per le ricevute di controller/nodi, i prerequisiti di rollout e i limiti di allocazione residui.

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — ciò che invoca l'orchestratore
- [Architettura](./architecture.md) — dove si colloca l'orchestratore
- [titan-pm](../titan/modules/pm.mdx) — il process manager su cui si basa l'orchestratore
- [Riferimento ai servizi](./services-reference.md) — `OmnitronDaemon.exec` passa attraverso il router dei servizi
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
