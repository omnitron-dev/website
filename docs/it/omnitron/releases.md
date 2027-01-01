---
id: "it/omnitron/releases"
slug: "/it/docs/omnitron/releases"
title: "Rilasci e verifica"
description: "Compila da commit fissati di progetto e runtime, verifica gli artefatti, attesta su uno stack e conserva un percorso di ripristino."
locale: "it"
canonicalId: "omnitron/releases"
canonicalSha256: "c4dc8d1fb979b6c7"
---

# Rilasci e verifica {#releases-and-verification}

`omnitron release` separa la compilazione di un artefatto dal suo deploy. Un rilascio
registra il **commit del progetto** e il **commit di Omnitron** utilizzati per compilare
le sue applicazioni. La build viene eseguita in cloni puliti e archivia i relativi gate,
artefatti e manifest.

## Sviluppo SDK locale e deploy da registry {#local-sdk-development-and-registry-deployments}

[Configura il registry](../getting-started/package-registry.md#project) per il tuo workspace. Fornisci al runner di build un reader separato. Verifica che le versioni fissate siano disponibili prima di creare un rilascio.

Esegui il commit delle versioni esatte della piattaforma nel catalogo pnpm e del
relativo lockfile del registry. Con un checkout locale del framework, `omnitron sdk init`
prepara un piccolo hook pnpm per il repository consumer. Esegui il commit di tale hook
e del lockfile aggiornato. Arresta le applicazioni nella working tree prima di cambiare
le dipendenze installate. Dal workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Il comando compila i pacchetti selezionati e ne verifica la risoluzione fisica
attraverso gli importer del workspace. Un profilo privato in `.omnitron/dev-sdk`
fornisce gli override locali e il lock pnpm alle normali installazioni, ai comandi
di test e agli IDE. Mantieni il comando in esecuzione mentre modifichi la piattaforma.
Monitora le modifiche ai sorgenti, attende il completamento con successo delle build
e poi aggiorna le applicazioni online interessate la cui policy di watch è abilitata
nello stack locale indicato. Un frontend Vite può servire i moduli compilati dei
pacchetti selezionati tramite il proprio normale percorso HMR. Ometti `--stack`
per gestire autonomamente il ricaricamento delle applicazioni. Usa `--no-watch` per
installare il profilo separatamente. Riprendi con `omnitron sdk dev --stack dev`. La
selezione salvata persiste, ma il watcher è un processo in foreground: si arresta
quando il comando termina.

La modifica della selezione conserva innanzitutto l'installazione delle dipendenze
corrente e gli output di build in `OMNITRON_DEV_CACHE`. Questa copia di ripristino
è separata dai backup dei database delle applicazioni: consente a `sdk recover` di
ripristinare gli esatti byte precedenti dell'SDK senza ricompilare né eseguire
un'altra risoluzione delle dipendenze. Posiziona la cache su un volume di sviluppo
con spazio sufficiente per i byte conservati segnalati. Anche una ricompilazione
one-shot esplicita o un avvio revisionato conserva una copia di ripristino quando
la selezione è già attiva. Un cache hit di Turbo può comunque sostituire i file
nella directory di output.

A partire da Omnitron 0.4.13, ogni riga di avanzamento dell'SDK indica la fase
successiva e riporta la durata della fase completata insieme al tempo totale trascorso.
L'inventario misura i file selezionati. La retention li copia e controlla le copie.
La verifica ricontrolla i file originali e salva la prova di ripristino. Il conteggio
in MiB segnalato include le dipendenze e gli output generati.

Le letture dei file, i controlli degli input, l'hashing delle ricevute, la verifica
degli archivi e le copie indipendenti vengono eseguiti con concorrenza limitata
(copie parallele di alberi fratelli su lane condivise, hashing annullabile su worker
thread per alberi non banali e un budget condiviso di descrittori di file durante
la verifica degli archivi del framework installato). Le righe di avanzamento segnalano
i file regolari completati, i collegamenti simbolici e i MiB logici al massimo una
volta ogni 2 secondi durante `retain` e una volta a `verify` (coprendo i byte logici,
inclusi i candidati di cache scartati e i file clonati, non l'utilizzo fisico su disco).
La prova registra contenuto, permessi e collegamenti simbolici in ordine deterministico.
Se la copia fallisce, tutti i writer attivi terminano prima che la directory di staging
privata venga rimossa. Il ripristino rifiuta modifiche esterne o una scrittura interrotta
la cui titolarità non può essere stabilita. Arresta i consumer dei sorgenti prima del
ripristino; un timeout non costituisce prova che un vecchio writer si sia fermato.

Per uno stack della working tree arrestato intenzionalmente, conferma prima che l'ultimo
arresto abbia conservato l'infrastruttura. Ottieni una nuova revisione di avvio su
quello stato arrestato, quindi passa il relativo digest al watcher dell'SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Il watcher compila l'SDK e richiede un avvio per quell'arresto. Le prime generazioni
applicative confermate stabiliscono le ricevute dell'SDK. Se la risposta va persa,
ispeziona lo stato segnalato prima di riprovare. Le applicazioni che gestiscono il
proprio HMR (`watch: false`) vengono segnalate separatamente. Aggiungi `--no-watch`
per un singolo avvio revisionato.

`omnitron --json sdk status` segnala l'origine attiva e il conteggio degli import verificati.
Aggiungi `--explain` per una diagnostica offline che confronta metadati del registry locale,
revisione/albero del checkout, lockfile/input, versioni SDK risolte e `previous.identity`
(identificando le ricevute macOS più vecchie come `device-changed-without-uuid` — le nuove
ricevute macOS associano UUID del volume APFS + inode in modo che i remount rimangano
verificabili, e `verifyPreparedRegistryInputs` supporta la migrazione dalle ricevute
basate su numeri di dispositivo precedenti) senza contattare l'execution owner
(`admission: "not-checked"`).
Aggiungi `--stack dev` per controllare le ricevute esistenti rispetto alle generazioni
correnti dell'owner, incluse le catene di aggiornamenti runtime `local-sync` accettati
verificati tramite la baseline di sola lettura `registrySdk` registrata durante la
preparazione locale revisionata del runtime (che risolve un confine `registeredPath`
collegato al suo `root` fisico e non muta mai le ricevute di installazione né autorizza
la selezione/il ripristino dell'SDK).
Per confermare un nuovo avvio `preserve` (o una modifica limitata ai `staticCheckoutFiles`
dichiarati) su un SDK di registry accettato e invariato senza toccare altri stack,
esegui
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(o `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Le revisioni del repository consumer in `sdk reattest` e nelle transizioni SDK accettano
ID oggetto Git completi in minuscolo in formato **SHA-1 (40 hex)** oppure **SHA-256 (64 hex)**
corrispondenti a `--show-object-format=storage` — hash abbreviati e tag vengono rifiutati,
entrambi i checkout in una transizione o revisione statica devono utilizzare lo stesso
formato oggetto consumer, mentre le revisioni di framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) restano SHA-1 a 40 caratteri.
Quando si ispezionano progetti locali peer che fissano una versione diversa di pnpm durante
`sdk registry --prepare/--check/--review`, imposta `OMNITRON_SDK_INSPECTION_PNPM` su un
percorso assoluto dell'eseguibile pnpm. Alla **prima** transizione di registry con ambito
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` con `--prepare` o
`--prepared --start-stopped` e nessuna ricevuta di avvio SDK precedente), il planner può
conservare un'esatta patch `@omnitron-dev/prism@<semver>` committata in
`patches/<name>.patch` (blob Git regolare `<= 1 MiB`, referenziato da
`pnpm-workspace.yaml` e fissato tramite SHA-256 nel lockfile) per il rollback dopo una
verifica rigorosa in memoria di esatte sostituzioni di testo LF su un massimo di 16 file
`dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` totali); la patch verificata appare sotto
`plan.before.rollbackPatch` (coperta dal digest di revisione), mentre il rilascio
candidato deve passare a una versione di `@omnitron-dev/prism` e a un commit del framework
diversi senza **alcuna** patch `@omnitron-dev/*`. Consulta
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Dopo aver arrestato le applicazioni che utilizzano l'SDK di sviluppo, scegli il comando che corrisponde alla distribuzione nel lockfile del progetto.

| Distribuzione del progetto | Ritorno dallo sviluppo | Verifica |
| --- | --- | --- |
| Pacchetti npm | `omnitron sdk registry` | Le versioni installate e lo SHA-512 corrispondono al lockfile frozen del registry. |
| Archivi SDK committati | `omnitron sdk vendored` | I blob Git degli archivi, gli hash del lockfile, i file dei pacchetti installati e le dipendenze transitive del framework corrispondono. |

Imposta `omnitron.release.frameworkInput` nel manifest del pacchetto root su `"registry"` o `"vendored"` per richiedere tale input per le build di rilascio. Per un rilascio vendored, fornisci la revisione completa del framework con `--omni-commit` e il repository dei sorgenti per la riproduzione. Il builder controlla gli archivi prima di installare il progetto. Usa `omnitron sdk recover` se un cambio di distribuzione è stato interrotto.

## Ricostruzione di un artefatto {#rebuilding-an-artifact}

Una build mirata risolve gli stessi nomi di stack del demone. Legge
`omnitron.stacks.json` dalla directory registrata nel checkout pulito,
quindi applica le dichiarazioni dal file ecosystem con precedenza in caso
di collisioni di nome. La selezione degli artefatti, i programmi di migrazione
del database e i file statici del gateway utilizzano questa mappa risolta. Un
file di stack non valido arresta la build.

Registra la directory contenente la configurazione ecosystem. Il builder clona
l'intero repository al commit selezionato e legge questa configurazione dal
relativo percorso registrato. Partendo da lì, cerca il `pnpm-lock.yaml` committato
più vicino risalendo fino alla root del repository. La directory di quel lockfile
gestisce l'installazione delle dipendenze, le build del workspace e i gate. Una
configurazione annidata può condividere il lockfile del monorepo. Il manifest
registra il suo percorso relativo in `project.directory`.

Dichiara `@omnitron-dev/titan` come dipendenza runtime di ogni applicazione
bootstrap. Durante il packaging, il builder risolve il suo entry point pubblico
all'interno del grafo dell'applicazione installata. Una dipendenza Titan fornita
solo da un workspace padre fallisce questo controllo prima che venga scritto un
archivio.

Compila da commit puliti del progetto e del framework con i lockfile committati e
il relativo package manager fissato. Il timestamp di build in un pacchetto pulito
del framework è l'ora del commit; il record del rilascio registra quando la build
è stata effettivamente eseguita. Un'esportazione dei sorgenti senza metadati Git
può fornire `SOURCE_DATE_EPOCH` in secondi Unix interi per il timestamp di build.
La CI confronta lo SHA-256 di due archivi compilati e impacchettati in modo
indipendente e verifica che la modifica del contenuto dei file o dei permessi di
esecuzione cambi l'hash.

Hash di archivio uguali identificano i byte consegnati. Da soli non identificano
un processo in esecuzione, né dimostrano che le dipendenze native compilate per
macOS funzioneranno su Linux. Usa la ricevuta di avvio e il runtime di destinazione
quando controlli uno stack.

### Scelta dello storage per la build {#choose-build-storage}

Il builder nativo, il catalogo dei rilasci, l'ispezione degli artefatti e la
pulizia usano tutti la stessa variabile `OMNITRON_RELEASES_DIR`. Senza di essa,
i rilasci risiedono in `$OMNITRON_HOME/releases` (predefinito: `~/.omnitron/releases`).
Imposta questa variabile nell'ambiente sia del controller sia della CLI per
collocare checkout dei sorgenti, dipendenze di build installate, log e artefatti
su un disco dedicato.

Crea prima le directory su un disco di build montato. Ad esempio:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

La directory dei rilasci deve essere assoluta e già esistente. Un disco non
disponibile fa fallire l'operazione; Omnitron non crea un percorso di mount
sostitutivo né ripiega sul disco di sistema. Gli output di build temporanei
usano una directory privata univoca sotto la root temporanea del sistema operativo
(`TMPDIR` su macOS/Linux, `TEMP`/`TMP` su Windows). Ogni processo figlio riceve
quella directory privata; il completamento normale, il fallimento e l'annullamento
la rimuovono. Una terminazione brusca del processo di build può lasciare dati
temporanei residui. Mantieni breve la root temporanea quando i test creano socket
Unix. `--keep-source` conserva i checkout dei sorgenti, ma non i file temporanei.

La selezione dello storage appartiene all'host. Gli override ambientali per
singola build non possono modificare questi percorsi. La modifica della directory
non migra un catalogo esistente: preserva i suoi artefatti e le sue registrazioni,
e coordina qualsiasi spostamento con le build e i deploy attivi. Un controller in
esecuzione deve ricevere la stessa impostazione tramite la sua normale attivazione
revisionata.

### Qualificare una copia di lavoro separata {#qualify-a-separate-working-copy}

Installa le dipendenze in ogni checkout utilizzando la versione di Node di destinazione e la versione di pnpm fissata dal progetto. Mantieni `verifyDepsBeforeRun: error`. Un collegamento simbolico all'intera directory `node_modules` di un altro checkout riutilizza anche lo stato del workspace e i collegamenti di quel checkout; lockfile corrispondenti da soli non la rendono l'installazione di questo checkout. Condividi invece lo [store indirizzabile per contenuto](https://pnpm.io/symlinked-node-modules-structure) del package manager. Su un checkout pulito, esegui normalmente i controlli dichiarati dal progetto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` per l'installazione quando lo store contiene già ogni pacchetto richiesto. Un pacchetto mancante costituisce un prerequisito non soddisfatto. Mantieni intatti il lockfile, i controlli di integrità degli archivi e gli script di build consentiti. Eseguire direttamente un binario di test sottostante può aiutare a diagnosticare un errore, ma non dimostra che il normale punto di ingresso del package manager abbia avuto esito positivo. Le dipendenze native devono corrispondere alla versione di Node, al sistema operativo e all'architettura selezionati.

I controlli sulla copia di lavoro coprono i file presenti durante quella esecuzione. Per una release, esegui il commit del sorgente previsto e usa il builder esistente. Questo crea cloni puliti, installa dal lockfile bloccato e registra i gate e gli artefatti dichiarati. Per gli archivi dei framework inclusi in vendor, fornisci la revisione sorgente completa e un repository locale che la contenga; il builder ne riproduce e verifica i byte. La riproduzione esegue il comando `pnpm run build` dichiarato dal framework, inclusi eventuali passaggi ausiliari di generazione e dichiarazione, con le letture dalla cache di Turbo disabilitate. Non sostituisce un elenco parziale di task. Il risultato deve corrispondere all'hash SHA-512 di ogni archivio committato prima dell'installazione dell'applicazione o dell'esecuzione dei gate. Un repository Git locale è un'origine supportata e non richiede un push.

Le build attuali dei pacchetti SDK risolvono il compilatore dal lockfile del workspace. Per un SDK storico, mantieni gli strumenti di build richiesti da quella revisione nel `PATH` del builder isolato. Se i suoi script di build invocano `npx`, includi la CLI npm fornita insieme alla distribuzione Node.js fissata. Esegui la build dichiarata del pacchetto nella stessa immagine, con lo stesso `PATH` e la stessa policy di rete, prima di qualificare la release completa. La ricevuta della build completa identifica gli artefatti risultanti.

Una directory del controller isolata mantiene le registrazioni e l'output della qualificazione fuori dal registro di un controller in esecuzione. Crea una nuova directory per il tentativo, lascia fermo il relativo demone e usa la stessa directory per entrambi i comandi:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra la directory contenente `omnitron.config.ts`, che può trovarsi annidata in un monorepo. Dichiara i gate tramite `omnitron.release.gates` nel `package.json` del workspace oppure tramite il file `scripts/gates.mjs` esistente (che deve essere un blob Git regolare nel commit fissato), mai entrambi. Il campo opzionale `omnitron.release.gateTimeoutMinutes` associa i nomi dichiarati in `omnitron.release.gates` a scadenze espresse in minuti interi (`1..1440`, valore predefinito `120` minuti, registrato in ogni `GateOutcome.timeoutMs`). Il builder verifica i nomi dei gate in `package.json`, i timeout, gli input Git di `omnitronEsbuildRecovery` e i corpi degli script — nonché la presenza e il tipo di `scripts/gates.mjs` — rispetto al commit Git fissato dopo l'installazione e prima di **ogni** script di gate, in modo che gli hook del ciclo di vita non possano alterare la policy dei gate dopo il checkout. Senza nessuno dei due, il manifest registra `not-run`; la presenza di un artefatto non prova che i test siano stati superati. `OMNITRON_HOME` isola lo stato del controller, non i database di test, le porte dell'applicazione o i servizi esterni. Configurali separatamente per i controlli del progetto.

### Mantenere la semantica di risoluzione del package manager {#keep-package-manager-resolution-semantics}

Una release verificata preserva il grafo delle dipendenze di produzione installato dal suo lockfile bloccato. Il riutilizzo della build calcola l'hash delle regole di override pnpm effettive, del loro ordinamento e del contenuto degli archivi di override locali. File qualificati per versione, alias, selettori specifici per genitore e rimozioni di dipendenze partecipano quindi alla stessa identità di build senza essere convertiti nelle regole di un altro package manager. La modifica dei byte di un archivio allo stesso percorso invalida il riutilizzo; un checkout identico in un altro percorso temporaneo no. Gli archivi di override locali devono rimanere all'interno del workspace selezionato e conservare i propri byte verificati.

Un bundle sorgente installabile tramite npm è un output diverso. Le sue forme di override supportate sono più ristrette. In particolare, `parent>child` di pnpm si applica a un figlio immediato, mentre un override annidato di npm influisce anche sui discendenti più profondi. Omnitron rifiuta una conversione non supportata invece di estenderne l'effetto. Anche gli archivi locali qualificati per versione richiedono il percorso della release verificata:

```bash
omnitron release build <project>
```

Questo impacchetta il grafo installato verificato per la destinazione selezionata. Non allenta i controlli di ammissione su sorgente, lockfile, archivi o runtime. Consulta la [semantica degli override di pnpm](https://pnpm.io/settings/dependency-resolution#overrides) e la [semantica degli override dei bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Separare l'identità del repository dalle credenziali {#keep-repository-identity-separate-from-credentials}

Gli indirizzi dei repository diventano provenienza pubblica della build nella CLI, nella Console e nei manifest esportati. Usa un credential helper Git o un agente SSH per l'autenticazione. Le build di release rifiutano gli URL remoti contenenti informazioni utente HTTP, password, parametri di query o frammenti prima di clonare o registrare tali indirizzi. I normali nomi utente SSH e i percorsi di repository locali restano supportati.

Un manifest esistente non sicuro o malformato viene segnalato come **manifest non valido**, con un motivo di rifiuto sicuro; non viene presentato come una build incompleta. Il catalogo trattiene i suoi metadati grezzi, inclusi i manifest del produttore incorporati. L'ammissione verifica le stesse identità senza modificarne i byte fissati. Ripristina un manifest originale verificato o crea una nuova release con un remote privo di credenziali; la modifica di un manifest selezionato ne invalida il digest.

### Operazioni indipendenti per progetto {#independent-project-operations}

Un team di progetto può inviare una build del controller dalla CLI oppure da **Releases → Build** nella Console. Entrambe inviano la richiesta allo stesso servizio Netron. L'ID del job restituito identifica il lavoro tra i diversi client. Chiudendo il client, il job rimane sotto la supervisione del controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Esegui `omnitron --json release preflight` per ispezionare gli strumenti installati, gli slot di build e il supporto alla pubblicazione. La finestra di dialogo della build nella Console legge le stesse capacità e rispetta i controller meno recenti dotati di un solo builder esclusivo. Progetti diversi possono eseguire build contemporaneamente. Un invio duplicato viene rifiutato restituendo l'ID del job esistente. Usa quell'ID per seguire o annullare il job. Per impostazione predefinita il controller avvia fino a due build, oppure una su un builder a singola CPU. Imposta `releaseBuildConcurrency` nella configurazione dell'istanza in base alla capacità di CPU, memoria, disco e servizi di test. Gli altri progetti attendono nell'ordine di invio. L'annullamento di un job in coda lo rimuove prima dell'installazione o dell'esecuzione. Ogni job in esecuzione dispone di una propria directory sorgente, log, gruppi di processi e segnale di annullamento.

I job in coda e in esecuzione compaiono nella vista **Releases** del progetto. Il workspace globale mostra i job attivi tra tutti i progetti. Gli operatori possono annullare un job. I visualizzatori possono ispezionarne l'avanzamento. Gli override delle variabili d'ambiente richiedono l'accesso da amministratore. La cronologia dei job conserva i nomi delle variabili d'ambiente e ne omette i valori. Dopo un riavvio del controller, un manifest finale recupera il risultato. Un job incompleto viene identificato come interrotto ed è disponibile per l'ispezione. Effettua un nuovo invio per riprovarlo.

#### Distribuire una release qualificata {#deploy-a-qualified-release}

Esegui la build su una macchina corrispondente al target di esecuzione, inclusi l'eseguibile Node, l'ABI e la libc. Il punto di ingresso in primo piano `release build` supporta builder CI isolati privi di un controller attivo. Uno store di release condiviso compatibile con S3, opportunamente configurato, trasferisce le release qualificate tra un builder e un controller. L'indice viene pubblicato dopo l'arrivo di tutti i byte. I writer attuali indirizzano ogni payload tramite SHA-256 ed eseguono il commit di un indice in formato 2 utilizzando una S3 PUT condizionale. Publisher concorrenti con build diverse sotto lo stesso ID non possono sovrascrivere il payload vincente. Misurazioni concorrenti della stessa build vengono unite rispetto all'indice corrente. I reader verificano ogni payload e il manifest prima di installare la release.

Aggiorna i controller che pubblicano o scaricano da uno store condiviso prima di abilitare le scritture in formato 2. I reader attuali accettano anche il formato 1. Un indice legacy invariato rimane in formato 1. L'aggiornamento del suo contenuto o l'esecuzione di una riparazione pubblica uno snapshot verificato in formato 2. Le applicazioni già installate usano la propria selezione locale. L'endpoint S3 deve supportare le PUT condizionali e gli ETag forti.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

**Releases → Build a release** offre **Publish verified build to shared store** quando il controller annuncia una destinazione configurata. Entrambi i client inviano lo stesso job. La pubblicazione inizia dopo il superamento di tutti i gate e la compilazione degli artefatti richiesti. La ricevuta finale include l'hash SHA-256 dell'indice. Se un controller perde la risposta, ispeziona il job e usa `release push <id>` per riconciliare la build completata. Un builder isolato può comunque eseguire una build in primo piano e pubblicare la propria directory verificata con `release push` da una macchina configurata.

**Releases → Deploy** e la finestra di dialogo della release dello stack accettano una selezione dal catalogo o un ID di release esatto. Il controllo iniziale è di sola lettura. **Fetch and verify** trasferisce una release mancante nel catalogo del controller e ripete l'ammissione sul target. La preparazione prepara inoltre in staging gli archivi installati per uno stack locale. Gli operatori su stack diversi che richiedono la stessa release mancante condividono il download. Una directory locale incompleta rimane intatta per l'analisi. Un comando esplicito `stack start --release` può effettuare direttamente il recupero dallo store configurato. Il ripristino automatico utilizza la selezione installata.

Durante un avvio, la CLI interattiva e la Console mostrano le osservazioni aggiornate su nodi e applicazioni per il progetto, lo stack e la release selezionati. La finestra di dialogo può aprire lo stack mentre l'esecuzione prosegue. Un trasferimento completato o un feed di avanzamento non disponibile non conclude l'avvio. Dopo il deploy, ispeziona le ricevute di avvio e la readiness delle applicazioni. Il rollback utilizza la release verificata precedente attraverso le stesse operazioni di ammissione e avvio. Verifica la compatibilità del database e conserva un punto di ripristino specifico dello stack quando una migrazione modifica dati persistenti.

Gli slot di build e i lease di deploy proteggono risorse diverse. Su nodi disgiunti, i progetti eseguono il deploy in modo indipendente. I deploy immutabili attendono fino a cinque minuti un writer identificato su un nodo condiviso. Imposta `settings.deploymentLeaseWaitSeconds` da 0 a 1800 nella dichiarazione dello stack. Zero segnala immediatamente la contesa. `stack progress` e la vista di deploy nella Console mostrano il nodo occupato e lo stack che lo detiene. Gli altri nodi acquisiti vengono rilasciati durante l'attesa. Un nuovo controllo di ammissione precede la prima mutazione dopo la contesa. Un comando remoto non risolto richiede un'ispezione. Tutti i nodi di destinazione devono essere raggiungibili per acquisire i rispettivi lease per un deploy immutabile.

La progettazione del control plane descrive i confini di titolarità e gli scenari di guasto per gli host condivisi. [Audit e progettazione del deploy multi-progetto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Ispezionare la provenienza delle migrazioni {#inspect-migration-provenance}

Un artefatto applicativo registra il proprio pacchetto Git proprietario in
`artifacts[].packageSource`. La mappa `migrations` identifica i file di
migrazione tracciati; `migrationPrograms` identifica i moduli di ingresso
esplicitamente dichiarati, inclusi i registri i cui nomi di file non contengono
`migrations`.

Ogni voce dichiarata registra il percorso sorgente, il blob Git e l'impronta
SHA-256, oltre al percorso compilato e all'SHA-256 provenienti dall'effettiva
chiusura impacchettata. Il builder utilizza la stessa proprietà dei database e
gli stessi override dello stack previsti per il deployment. Con `--for <stack>`,
registra le dichiarazioni di quello stack. Senza uno stack selezionato, combina
gli stack configurati e rifiuta i binding in conflitto. Verifica i file fisici
e i byte sorgente committati senza valutare il codice dell'applicazione o delle
migrazioni.

La provenienza dei programmi non dimostra quali migrazioni siano state eseguite
in un database, né inventaria ogni file sorgente importato. Un registro può
cambiare quando si aggiunge una migrazione; la sua impronta digitale è separata
dalla mappa immutabile dei file di migrazione. Il runner condiviso Kysera rimane
responsabile del confronto tra i corpi delle migrazioni applicate e la cronologia
del database. Le applicazioni importate mantengono i record del produttore.
L'assenza di record in un artefatto più vecchio significa **sconosciuto** e una
mappa dei file di migrazione vuota non dimostra l'assenza di programmi di
migrazione.

### Ispezionare un archivio senza eseguirlo {#inspect-an-archive-without-running-it}

Usa l'entry point pubblico `@omnitron-dev/omnitron/release-archive` quando gli
strumenti devono ispezionare offline moduli compilati, binari nativi o asset
statici:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Ottieni `trustedManifestSha256` dalla selezione della release revisionata,
indipendentemente dallo store ispezionato. Il risultato include l'artefatto
consumatore, il suo produttore e target originali, la chiusura verificata e la
dimensione e l'SHA-256 di ogni file richiesto. Lo store predefinito può essere
sovrascritto con `releasesRoot`.

L'ispezione riutilizza il caricamento della release, l'estrazione delimitata e
la verifica completa della chiusura. Accetta un target diverso dalla macchina su
cui avviene l'ispezione e non importa mai il codice dell'applicazione, non avvia
un owner né registra un'installazione. I file richiesti devono essere membri
fisici regolari. Il calcolo dell'hash avviene in streaming; `includeContents`
abilita l'inclusione dei contenuti fino a un massimo di 4 MiB per file e 16 MiB
per richiesta. È possibile richiedere fino a 64 file, oltre all'entry di avvio.
Le copie temporanee private vengono rimosse sia in caso di successo che di
errore. Continuano ad applicarsi i limiti di risorse esistenti del verificatore
dell'intero albero.

Questo dimostra l'integrità rispetto al manifest attendibile, non l'autorizzazione
al deployment, il superamento dei gate di release, il comportamento
dell'applicazione o la sicurezza delle migrazioni. Un archivio legacy privo di un
avvio compilato, di una chiusura o di un target registrati viene rifiutato. Il
loader condiviso verifica tutti gli archivi nella release selezionata, quindi
anche un artefatto fratello assente o corrotto fa rifiutare l'ispezione.

### Verificare la corrispondenza del target di esecuzione {#match-the-execution-target}

Un archivio applicativo verificato contiene il proprio codice compilato, le
dipendenze di produzione, i pacchetti opzionali installati e i peer risolti.
Compilalo con il sistema operativo, l'architettura, il binario Node e la libc
di destinazione. `omnitron release show <release>` e **Releases → Compilato con**
mostrano il target. I manifest più vecchi mostrano *Target non registrato*.
L'output JSON include anche il digest dell'eseguibile Node.

L'applicazione possiede il proprio SDK completo e il proprio adattatore di
bootstrap. L'installazione locale e quella remota preservano lo stesso grafo
delle dipendenze archiviato: i byte dei pacchetti, i peer, le dipendenze
opzionali e le identità dei moduli rimangono quelli ammessi dalla build. Un
owner aggiornato in modo indipendente fornisce la supervisione dei processi e
l'esatto eseguibile Node; non sostituisce i pacchetti Titan o Omnitron
dell'applicazione. Il commit dell'SDK dell'applicazione e il commit dell'owner
sono identità separate e possono differire.

Entrambi i percorsi utilizzano la stessa estrazione delimitata dell'archivio e
la stessa verifica della chiusura. Prima dell'esecuzione, verificano il digest e
la dimensione dell'archivio, l'entry di avvio compilato, il grafo privato dei
pacchetti, il payload completo, il target e le opzioni Node consentite. La
distribuzione verificata viene eseguita offline, senza installare dipendenze né
riassociare il grafo. Una mancata corrispondenza rifiuta l'operazione indicando
la causa; ricompila per il target richiesto o correggi l'input dichiarato invece
di modificare un archivio installato.

L'ammissione remota e la distribuzione verificata utilizzano la stessa probe
autenticata sull'owner nativo. Verifica il supervisore registrato, il processo
attivo, il runtime sigillato e il protocollo privato di esecuzione residente
Netron 1. La probe misura il target con l'effettivo eseguibile Node dell'owner,
indipendentemente dal controller e dalla shell di login SSH. L'ammissione
confronta piattaforma, architettura, versione di Node, ABI nativa, SHA-256
dell'eseguibile e libc con il produttore di ciascun artefatto. Un commit del
framework corrispondente non può sostituire questa prova; commit del framework
diversi sono validi.

Il backend ricevente fornisce l'estrattore dal proprio runtime attestato; l'owner
fornisce il binding di esecuzione. ID dell'owner, PID ed epoca del controller
vengono verificati prima della distribuzione, della registrazione e dell'avvio.
Un protocollo sconosciuto, un demone accoppiato o una concessione modificata
fanno rifiutare l'operazione. Questi controlli preservano i requisiti esistenti
di ruolo e di fencing dei destinatari; non costituiscono una transazione tra
nodi. Un owner più vecchio può eseguire l'SDK compatibile della propria
applicazione senza rivendicare funzionalità più recenti di ricevuta di avvio.

L'impostazione opzionale `NODE_OPTIONS=--max-old-space-size=<MiB>` deve
corrispondere al valore registrato nell'archivio. Percorsi aggiuntivi dei
moduli, loader e preload non possono essere attestati. Dopo l'avvio, l'owner
verifica l'entry point dell'applicazione, il runtime e l'albero dei file
installati. La ricevuta di avvio consente alla CLI e alla Console di distinguere
la cronologia delle distribuzioni dalla release che un processo sta effettivamente
eseguendo.

### Interpretare un avvio remoto dopo una risposta persa {#remote-start-evidence}

Una connessione interrotta lascia aperte due domande distinte. Il nodo ricevente
ha avviato l'applicazione? Il controller riesce a confermare quale release è in
esecuzione? Controlla la ricevuta di avvio del ricevente, il numero di
applicazioni online e la salute dell'applicazione prima di ripetere un avvio.

Il controller può leggere la diagnostica circoscritta del ricevente dopo che una
risposta SSH è andata persa. Distingue un risultato in sospeso, un timeout, una
connessione al demone persa e una configurazione modificata. Un avvio parziale
può includere il numero di applicazioni online. L'output grezzo della CLI rimane
sul nodo ricevente.

Il provisioning può attendere fino a due minuti quando gli unici controlli non
ancora completati sono le prime probe di health Docker. Verifica le stesse
identità dei container e il risultato completo del provisioning prima di
installare l'applicazione.

### Fissare uno stack locale {#pin-a-local-stack}

Uno stack locale può mantenere il codice della propria applicazione separato
dal checkout dello sviluppatore. La release selezionata identifica l'archivio e
il manifest utilizzati per gli avvii futuri. La configurazione del progetto
registrato continua a fornire le directory di lavoro, l'ambiente, le posizioni
dei dati e l'infrastruttura. Uno stack che non ha mai selezionato una release
continua ad avviarsi dal proprio working tree.

L'ammissione confronta gli input sorgente della configurazione con il commit della
release. Gli import relativi possono raggiungere configurazioni sorelle o file
condivisi ovunque nello stesso repository; tali file e le directory di
configurazione distribuite partecipano al controllo. Sia un collegamento
simbolico utilizzato sia il relativo target risolto partecipano entrambi:
modificare solo il collegamento non può selezionare silenziosamente un'altra
configurazione con byte correnti identici. Ogni collegamento utilizzato deve essere
tracciato, inclusi i collegamenti nei percorsi delle directory; il suo target
risolto deve rimanere all'interno dello stesso repository e non può essere un
input sorgente ignorato. Le stesse regole valgono per i collegamenti utilizzati
dai file di configurazione distribuiti. Collegamenti non tracciati o che
fuoriescono dal repository, target ignorati, codice importato esterno al
repository e sorgenti all'interno di un sottomodulo Git privo di un proprio
binding verificato fanno rifiutare l'ammissione.

Un errore nell'inventario degli input interrompe la preparazione; non riduce
silenziosamente l'insieme dei file verificati. I normali file di runtime ignorati,
come i segreti locali alla macchina letti esplicitamente dalla configurazione,
rimangono input di runtime i cui byte non vengono verificati rispetto al commit
della release. Questa eccezione non rende ammissibile codice importato ignorato
o il target ignorato di un symlink utilizzato. Una ricevuta dei sorgenti non
attesta ogni file o servizio esterno che il codice di configurazione attendibile
può leggere.

1. Compila la release del progetto per il target di esecuzione locale. Ogni
   applicazione richiede un entry pacchettizzato e un grafo completo delle
   dipendenze di produzione. Le app di bootstrap devono risolvere il proprio
   adattatore compatibile Titan e Omnitron. Per impostazione predefinita il
   bootstrap impacchettato è `dist/bootstrap.js`. Imposta `releaseEntry`
   dell'app per selezionare un diverso file JavaScript compilato all'interno
   del suo pacchetto.
2. Esegui `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparazione verifica gli archivi e li predispone in una directory privata.
   Può essere eseguita mentre lo stack serve traffico. Una preparazione riuscita
   può segnalare `prepared: true`, `ok: false`, `state: "requires-stop"`. I file
   sono pronti, ma le applicazioni attive utilizzano ancora il codice precedente.
   Per uno stack locale gestito da un owner indipendente,
   `declarations: "refresh-required"` significa che il controller necessita delle
   dichiarazioni da questo specifico candidato prima di poter esaminare la
   preservazione. Un amministratore esegue
   `omnitron topology refresh <project> <stack> --release <release>` mentre il
   deployment corrente è in servizio. Ispeziona eventuali errori di acquisizione
   per singola applicazione. Controlla nuovamente l'ammissione ed esegui
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   per esaminare le risorse effettive prima di pianificare l'arresto. Un
   posizionamento che richiede un arresto segnala comunque tale stato.
3. Annota la selezione corrente da `omnitron --json stack status <project> <stack>`
   e concorda una finestra di manutenzione dell'applicazione. Per mantenere in
   esecuzione i database e gli altri container dello stack, esamina
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi
   esegui la stessa modalità con `--review <digest>`. Questo arresta le
   applicazioni, disabilita il ripristino automatico e preserva la proprietà
   dell'infrastruttura e la release selezionata. Conferma ogni ricevuta di
   arresto prima di procedere. Ometti `--keep-infrastructure` solo quando il
   piano revisionato include la rimozione dei container. Mantieni disponibile
   la release precedente o il working tree per il ripristino.
4. Esegui `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilità dell'applicazione e i controlli di integrità specifici della
   sorgente. Un successivo avvio semplice, incluso il ripristino del controller,
   seleziona lo stesso manifest. I ricaricamenti del progetto preservano la voce
   fisica della release.

Il controller memorizza l'ID selezionato e l'SHA-256 del manifest in SQLite.
L'owner mantiene le applicazioni in fencing mentre le loro definizioni cambiano.
Se l'owner perde una conferma durante il passaggio, ispeziona lo stack prima di
emettere un avvio esplicito per completare l'operazione. Contenuti della release
modificati o mancanti bloccano l'avvio.

Prima di testare il ripristino da un crash del controller, verifica che
`execution.recovery.status` sia `ready` per la nuova generazione. L'arresto o
l'avvio di un'applicazione invalida il certificato precedente. Un crash prima
del certificato successivo lascia l'owner residente a servire le sue applicazioni
e il supervisore in attesa di riconciliazione. Consulta
[Ripristino dopo un crash del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Per effettuare il rollback, conferma che le applicazioni interessate siano
state arrestate ed esegui lo stesso comando di avvio con l'ID della release
precedente. Se la sorgente originale era il working tree, usa
`omnitron stack start <project> <stack> --working-tree`. La scelta influisce sui
riavvii successivi. Le migrazioni di database, le scritture esterne e gli eventi
arrivati durante l'inattività necessitano di un proprio piano di compatibilità
e ripristino. Un rollback del codice non ripristina tali dati.

Un fissaggio locale richiede un owner di esecuzione indipendente connesso su
macOS o Linux e il digest dell'eseguibile Node registrato in fase di build.
Un'allocazione di proprietà di un altro controller acquisisce la propria release
da quel controller. Un gateway locale che serve una directory statica mutabile
dal working tree non può utilizzare questa selezione della release.
Un'applicazione che fa affidamento su uno script o su un symlink esterno
all'archivio deve pacchettizzare tale dipendenza prima di poter essere fissata.

### Modifica delle applicazioni di uno stack locale {#changing-a-local-stacks-applications}

Utilizza la stessa preparazione della release, lo stop revisionato e l'avvio esplicito quando uno stack locale aggiunge o rimuove applicazioni. Uno stack di sviluppo non fissato (unpinned) utilizza lo stesso contratto dell'owner con la relativa configurazione registrata. L'owner deve annunciare `stoppedStackReconciliation@1`. Il comando CLI `stack prepare-release` e l'ammissione della release nella Console mostrano quali registrazioni mantenute verranno ritirate. Un owner precedente segnala l'aggiornamento dell'owner richiesto prima che la release selezionata cambi.

1. Conserva la configurazione precedente, la release e il piano di ripristino dei dati. Prepara la nuova configurazione e la release, includendo gli archivi producer completi per eventuali applicazioni importate. Il solo hash dello script di un worker condiviso non fissa l'SDK che importa.
2. Revisiona e completa l'arresto dell'**intero vecchio stack**. Il suo inventario mantenuto include le applicazioni già rimosse dalla configurazione di destinazione. Usa `--keep-infrastructure` quando i suoi database e gli altri container devono rimanere attivi.
3. Avvia esplicitamente la nuova release. L'owner verifica le generazioni esatte arrestate, elimina i watch sui sorgenti obsoleti, aggiorna le definizioni mantenute e ritira le registrazioni esterne al grafo di destinazione. Quindi ammette il normale avvio ordinato per dipendenze. Log, artefatti e infrastruttura vengono preservati.
4. Verifica la release osservata e lo stato di salute di ciascuna applicazione. Dopo un'interruzione del controller, ispeziona lo stato effettivo dell'owner e riprova esplicitamente l'avvio selezionato. Il ripristino a freddo legge la stessa selezione SQLite. L'avvio e la ripresa automatica non rimuovono mai autonomamente le applicazioni mantenute.

Per effettuare il rollback, arresta lo stack corrente, ripristina la configurazione precedente e seleziona esplicitamente la release precedente. Le registrazioni precedentemente ritirate vengono ricreate a partire da quegli artefatti sigillati originali. Un piano obsoleto, un'uscita di processo non confermata, un'operazione incompiuta o una scrittura durevole fallita blocca la transizione; non viene trattata come una rimozione riuscita.

Per espansioni reversibili di singole applicazioni su un destinatario che annuncia `stoppedStackReconciliation`, `omnitron stack check-release` e `omnitron stack start` accettano `--infrastructure preserve --add-application <name>` (per una singola app indipendente senza dipendenze di avvio o migrazioni) e `--return-expansion <digest>` (con `--deployment-review`) per tornare indietro in modo pulito.

Uno stack di sviluppo separato può quindi fornire HMR mentre uno stack di servizi condivisi mantiene il proprio grafo producer sigillato. La suddivisione di uno stack misto esistente richiede comunque uno stop revisionato di tutte le applicazioni appartenenti a quel vecchio stack. Ciò non fornisce uno stop pubblico persistente per singola applicazione né una selezione del sorgente per singola applicazione, e non rende sicuro il cambio dell'intero stack senza revisionare i servizi condivisi interessati.

### Modalità di sviluppo e release selezionata {#development-mode-and-a-selected-release}

Uno stack locale può eseguire il proprio working tree registrato oppure una release selezionata. Un host locale, un checkout di progetto usato come `cwd` e `watch: true` non implicano che il codice in esecuzione provenga da quel checkout. Ispeziona l'identità della release osservata e l'entry point di ciascuna applicazione. Un web server statico pacchettizzato non esegue Vite e non fornisce HMR; modificare il checkout non può aggiornare quel server.

L'attuale selezione persistente si applica all'**intero stack**. `stack start --working-tree` modifica gli avvii successivi per tutte le sue applicazioni e richiede uno stop revisionato di tale stack. `project reread` preserva una release selezionata. Attualmente non esiste un'opzione durevole per singola applicazione tra il codice del working tree e quello della release. Non sostituire un payload installato né ridefinire privatamente una voce dell'owner per simularne una: così facendo si aggira la selezione e la modifica può andare persa al ripristino.

Una transizione affidabile per singola applicazione richiede la stessa selezione persistente del sorgente in avvio, rilettura e diagnostica, insieme a una transizione dell'owner circoscritta alle applicazioni selezionate. Deve preservare le identità degli altri processi, sopravvivere a un'interruzione del controller e conservare il sorgente precedente per il rollback. Finché tale contratto non sarà implementato e qualificato, uno stack contenente servizi scientifici o di produzione condivisi non deve essere commutato in modalità di sviluppo come soluzione per il frontend.

### Usare un'applicazione di un altro progetto {#use-an-application-from-another-project}

Un consumer può fissare un'applicazione da una release producer compilata in modo indipendente. La release producer deve già esistere nello store delle release del controller. Ottieni il suo ID e il `manifestSha256` esatto con `omnitron --json release show <release-id>`; la Console mostra lo stesso digest sotto **Release → Compilato con → Manifest SHA-256**. Registra entrambi i valori nella configurazione del consumer:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Compila il consumer tramite il normale comando `omnitron release build`. Questo verifica i gate del producer, la dimensione e il digest dell'archivio, l'entry congelata, il sorgente del pacchetto e il target di esecuzione. Un vecchio archivio privo di questi record non può essere importato. Un alias del consumer cambia il nome dell'applicazione nel proprio stack; non ricompila l'archivio né sostituisce l'SDK del producer. Il consumer trasporta i byte esatti del manifest del producer e il relativo archivio, quindi rimane autonomo anche se la release producer standalone viene successivamente rimossa dallo store. Le importazioni annidate preservano ogni riferimento al producer e i rispettivi risultati indipendenti dei gate.

In **Release → Artefatti**, espandi il sorgente di un'applicazione per vedere il repository e il commit del producer, il commit dell'SDK, il target e la catena di manifest. L'output testuale e JSON della CLI mostrano la stessa origine per singola applicazione. I campi sorgente di livello superiore del consumer continuano a descrivere la propria build. Questi sono input di build registrati; le osservazioni di avvio correnti restano in **Stato del deployment**.

Le applicazioni importate utilizzano attualmente un'installazione **locale** verificata della release. Prepara e seleziona la release del consumer come descritto sopra. L'eseguibile Node, l'ABI e la piattaforma del producer devono corrispondere all'execution owner locale, e il relativo adapter e le dipendenze devono rimanere all'interno dell'archivio. La sua directory di lavoro predefinita è il pacchetto installato. Un `cwd` esplicito può indicare dati mutabili esterni, ma non deve reintrodurre codice runtime o dipendenze da un checkout di sviluppo. Una voce `releaseFrom` non può inoltre sovrascrivere `bootstrap`, `script`, `releaseEntry`, `releaseRoot` né abilitare un watcher.

La preparazione verifica il codice senza eseguire il bootstrap del producer. I dettagli sui prerequisiti e sulla topologia rimangono sconosciuti finché la relativa dichiarazione non è disponibile tramite il normale ciclo di vita dell'applicazione; un'importazione non risolta viene segnalata esplicitamente. Quando si sostituisce una release selezionata, i controlli sulle migrazioni confrontano il pacchetto producer effettivo e i suoi file di migrazione esistenti. La mancanza della provenienza precedente o la modifica di migrazioni già applicate blocca l'aggiornamento.

Il deployment remoto di un'applicazione importata viene rifiutato prima di qualsiasi modifica al provisioning o alla registrazione. Richiede dichiarazioni di deployment acquisite dal producer e un owner remoto compatibile; un'importazione locale non conferisce tali capacità. Gli owner locali precedenti possono eseguire il pacchetto verificato senza segnalare alcuna ricevuta di avvio. La release selezionata e i file ispezionati restano evidenze utili, ma nessuno dei due viene presentato come un'identità confermata del processo corrente.

### Montare un artefatto di release in un servizio Docker locale {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` quando un servizio come un gateway ha bisogno dei file distribuiti nell'artefatto di un'applicazione. Ad esempio, un gateway può servire la directory `dist/public` di un'applicazione fissata denominata `web`:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Dichiara `web` in `apps`. Imposta `enabled: false` quando il gateway serve i suoi file e lo stack non deve avviare alcun processo web. Il builder della release include l'artefatto referenziato, verifica la dichiarazione di mount e registra eventuali programmi di migrazione dichiarati. La compilazione della prima release consumer non richiede alcuno stack in esecuzione né un'installazione consumer esistente.

Prima di avviare lo stack, prepara e seleziona la release del consumer. Omnitron verifica il payload installato e monta la sua directory in sola lettura in `target`. La diagnosi dello stack in CLI e nella Console indica l'applicazione, il servizio e il target ancora in attesa di selezione. La topologia può mostrare il servizio dichiarato prima che il suo artefatto sia installato.

### Leggere l'origine dell'applicazione in esecuzione {#read-the-executing-applications-origin}

Un'applicazione pacchettizzata può utilizzare l'entry point pubblico `@omnitron-dev/omnitron/runtime` per associare il proprio output durevole ai byte ammessi per il suo avvio. Il normale bootstrap di Omnitron fornisce `RUNTIME_CONTEXT` tramite la dependency injection di Titan prima che i provider eager vengano inizializzati. Ciò non aggiunge alcuna dipendenza da Omnitron a Titan stesso.

`InstalledRuntimeContext` ha due stati espliciti:

| Stato | Significato | Comportamento dell'applicazione |
| --- | --- | --- |
| `verified` | L'entry compilata, il payload installato, il binding dell'SDK, l'eseguibile Node e le opzioni consentite corrispondono alla ricevuta di installazione privata. | Registra l'identità del producer e del consumer con il nuovo output. |
| `unavailable` | L'ambiente di sviluppo o un'installazione legacy non dispone di un contratto di origine compatibile. | Segnala una provenienza sconosciuta oppure rifiuta un'operazione che la richiede. |

Metadati malformati, un payload modificato o un runtime non corrispondente generano `RuntimeOriginVerificationError`. Questi errori non diventano mai un contesto non disponibile. I processi figli verificati del bootstrap devono caricare i moduli compilati dalla stessa installazione controllata. Lo sviluppo su working tree mantiene il proprio percorso di caricamento ordinario.

Il contesto verificato contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Gli artefatti importati conservano la release, il manifest, l'archivio, il commit del progetto e il commit dell'SDK del producer originale. Il consumer registra separatamente la release selezionata e l'alias dell'applicazione. La preparazione locale e la generazione delle ricevute remote utilizzano la stessa mappatura dell'origine. Quando un owner compatibile verifica un binding del consumer, la CLI e la Console raggruppano le sue applicazioni sotto quella release selezionata e conservano ciascun producer originale nelle evidenze espanse. Producer diversi all'interno di una stessa release consumer non vengono quindi scambiati per deployment in conflitto. Evidenze del consumer mancanti o malformate non diventano mai una selezione confermata; le ricevute di avvio legacy mantengono il loro significato originale.
Le importazioni remote restano soggette alle restrizioni di deployment descritte sopra.

`ownerAttestation` è esplicitamente `null`: la verifica del payload all'avvio non è una ricevuta di avvio del process owner né una verifica continua della memoria in esecuzione. Un owner precedente può eseguire l'applicazione mentre la sua identità di avvio rimane non segnalata. L'SDK dell'applicazione non può aggiungere capacità dell'owner non supportate.

Per uno script compilato standalone, chiama `verifyInstalledRuntime(new URL(import.meta.url))` prima di iniziare l'elaborazione. Questo verifica l'effettiva entry dello script; variabili d'ambiente, il Git HEAD di un checkout sorgente e la versione di un pacchetto non sono sostituti validi. I DTO del browser possono utilizzare `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` da `@omnitron-dev/omnitron/runtime/identity` senza importare API del filesystem o di processo. Il parsing valida i sei campi di identità; non ammette un artefatto né dimostra che un chiamante abbia fornito metadati veritieri.

Per un data collector, registra (commit) una sessione di ingestione con questo contesto prima di aprire uno stream esterno e preserva tale identità di sessione attraverso l'elaborazione a valle. Non rietichettare righe storiche o messaggi di un altro producer con il runtime dell'aggregatore corrente. Mantieni esplicite le evidenze storiche assenti.

### Impacchettare una release specifica di progetto {#package-a-project-specific-release}

Usa l'entry point headless `@omnitron-dev/omnitron/release-archive` quando un progetto aggiunge il proprio manifest firmato o artefatti nativi. Popola una nuova directory di staging con i file approvati, quindi genera gli hash prima di aggiungere il tuo manifest.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rifiuta i symlink. Il writer dell'archivio supporta inoltre link relativi interni per i grafi delle dipendenze, ordina le voci, preserva i bit di esecuzione e rimuove i timestamp del filesystem. La creazione esclusiva protegge una release esistente quando due builder terminano contemporaneamente.

## Build e ispezione {#build-and-inspect}

Registra il progetto ed esegui il commit del suo file `pnpm-lock.yaml`. Il commit del progetto selezionato determina il modo in cui il controller ottiene il framework.

- **Registro dei pacchetti.** Dichiara `@omnitron-dev/omnitron` in un importer del workspace. Il controller risolve la configurazione del registro del progetto, confronta gli archivi originali con i digest SHA-512 del lockfile, verifica il loro commit sorgente comune e controlla i file dei pacchetti installati. Non è necessario avere un checkout gemello di Omnitron. Gli archivi devono contenere un `gitHead` completo; i pacchetti più vecchi privi di tale evidenza non possono attestare il proprio commit del framework. Le credenziali del registro appartengono alla configurazione del package manager, non al manifest di rilascio.
- **Archivi del framework nel repository.** Un workspace può fissare in Git tarball locali del framework. Specifica il commit sorgente esatto con `--omni-commit <sha>`. Il release builder compila in modo indipendente quel commit dalla sorgente selezionata, confronta il contenuto dei pacchetti con gli archivi, verifica i relativi digest SHA-512 nel lockfile e controlla i file dei pacchetti installati. Non sono obbligatori né un provider di hosting né un nome di branch. Un manifest scritto dal progetto consumatore non può attestare da solo l'origine del pacchetto.
- **Checkout collegato.** Per lo sviluppo del framework, punta i collegamenti del workspace verso un singolo checkout di Omnitron. Il controller compila i pacchetti collegati dal relativo clone pulito. La combinazione di pacchetti del framework collegati e provenienti dal registro fa fallire la build.

### Leggere il risultato della build {#read-the-build-result}

Un manifest conservato indica che il packaging è terminato, non che il rilascio abbia superato tutti i controlli. CLI e Console interpretano gli stessi esiti registrati per gate e artefatti. `release build` termina con **0** solo quando ogni controllo registrato è stato superato e nessun artefatto ha fallito, **1** in caso di controllo o artefatto fallito e **2** quando i controlli sono assenti o incompleti (inclusi `--skip-gates`, timeout e controlli terminati forzatamente). Un fallimento ha la precedenza sui controlli incompleti. I segnali e le eccezioni di build precedenti mantengono i rispettivi codici di uscita diversi da zero.

La Console contrassegna una build non riuscita come fallita, mostra il motivo specifico del gate o dell'artefatto e conserva l'ID di rilascio, il manifest, i log e i singoli risultati per la diagnosi. Il superamento dei controlli di build non autorizza il deployment: l'ammissione di destinazione, sorgente, runtime, ruolo e ciclo di vita viene comunque eseguita al momento della selezione del rilascio.

### Scegliere una sorgente SDK {#choose-an-sdk-source}

La posizione del repository e l'affidabilità sono aspetti separati. Omnitron utilizza Git anziché l'API di un provider di hosting per ispezionare la cronologia dei sorgenti. GitHub, GitLab, server privati, mirror e repository locali utilizzano lo stesso contratto. Il repository del pacchetto ufficiale è un valore predefinito fornito dai relativi metadati, non un requisito della piattaforma.

Mantieni i valori predefiniti del progetto accanto ai relativi gate di rilascio esistenti nel file `package.json` del workspace:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` seleziona la sorgente effettiva dell'SDK. `ref` è opzionale: un `refs/heads/...` completo richiede che il commit esatto appartenga a quel branch; un `refs/tags/...` completo richiede che corrisponda a quel tag. Ometterlo non implica `main`. La configurazione viene letta dal commit del progetto selezionato. La selezione segue un ordine preciso: un override di build, `omnitron.framework` committato, quindi i metadati del repository del pacchetto framework bloccato nel lockfile. I pacchetti legacy privi di metadati del repository utilizzano il repository dichiarato dal pacchetto del builder. Lo sviluppo collegato utilizza il proprio checkout collegato, a meno che non venga selezionata una sorgente esplicita. Una configurazione esplicita non valida genera un errore anziché selezionare silenziosamente un'altra sorgente.

Un override intenzionale per singola build sostituisce tale selezione:

Tramite Console o RPC, la selezione di un altro repository SDK o la fornitura di qualsiasi override di ambiente non vuoto richiede una sessione amministratore attiva e un intento di audit persistente prima dell'avvio della build. Gli script sorgente e le impostazioni d'ambiente per Git, package manager o interpreti possono eseguire codice come utente del sistema operativo del controller. L'audit registra i nomi delle variabili d'ambiente, mai i loro valori. Un oggetto ambiente vuoto non costituisce un override. Gli operatori possono comunque eseguire la build dei progetti registrati utilizzando le impostazioni della sorgente committate e l'ambiente esistente del controller. La CLI locale opera con gli accessi già posseduti dall'utente del sistema operativo invocante; la convalida dell'ambiente continua ad applicarsi.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Le integrazioni e i moduli nel browser possono convalidare la stessa richiesta con la funzione pura `parseFrameworkSource` da `@omnitron-dev/omnitron/release-source`. Questa restituisce il contratto `FrameworkSource` e rifiuta campi sconosciuti, riferimenti ambigui e credenziali; non scarica codice né concede il permesso di eseguire la build.

La finestra di dialogo di build della Console espone le stesse opzioni sotto **Sorgente SDK**. Le build ordinarie non richiedono campi aggiuntivi. CLI e Console riportano il repository selezionato, il ref e il commit esatto nell'avanzamento della build. Gli override vengono registrati insieme alla richiesta di build e il manifest risultante conserva il repository risolto, il commit esatto ed eventuale ref richiesto. La Console disabilita gli override in assenza di accesso amministratore attivo o quando un controller meno recente non segnala il supporto; tali controller mantengono il comportamento precedente di selezione della sorgente. Le credenziali devono rimanere nell'agente SSH o nel credential helper di Git; gli URL contenenti password o token HTTP vengono rifiutati prima di registrare la richiesta.

I download dal registro utilizzano la configurazione, l'autenticazione e il client HTTP propri di pnpm. Il workspace pulito selezionato fornisce `pnpm-workspace.yaml` e `.npmrc`; la configurazione utente fornisce le credenziali, inclusi i comandi `tokenHelper` riservati all'utente. I registri per scope, TLS e le opzioni proxy seguono la stessa precedenza dell'installazione frozen. La verifica del download non esegue mai gli hook del ciclo di vita dei pacchetti o `.pnpmfile`. I byte compressi originali devono corrispondere allo SHA-512 committato prima che il loro contenuto possa attestare l'identità del pacchetto.

Esegui il controller in un ambiente ordinario privo di reindirizzamenti di repository o oggetti Git come `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verifica dei sorgenti rifiuta questi override perché possono alterare quale repository viene ispezionato. L'esecutore di rilascio eredita le chiavi dell'ambiente circostante. Una richiesta interna al registro che richieda la rimozione di una chiave viene rifiutata prima di avviare un worker; un ambiente parziale non viene trattato come un ambiente di processo isolato. I credential helper di Git e la configurazione SSH rimangono disponibili.

### Build da sorgenti locali {#build-from-local-sources}

Il checkout Git locale del progetto registrato fornisce il commit selezionato; non è necessario che un servizio di hosting del progetto sia raggiungibile per clonare tali input locali. Utilizza esplicitamente un repository SDK locale quando il relativo commit è disponibile solo sulla macchina di build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Il builder crea comunque cloni puliti, esegue l'installazione frozen e i gate dichiarati e verifica il contenuto degli archivi. Sono necessarie dipendenze già preparate o un registro accessibile; scegliere Git locale non rende disponibili eventuali pacchetti mancanti. Per una build completamente offline, prepara prima tali dipendenze ed eventuali fixture dei gate.

La pubblicazione dei sorgenti è un'osservazione separata effettuata in fase di build. Un repository locale può essere un input valido per la build senza essere pubblicato in remoto. Un errore di rete o un'ascendenza non disponibile risulta **non verificato**, non è la prova che un commit non sia pubblicato. I soli branch di tracciamento remoto nella cache non attestano la pubblicazione. La policy `release.requireOnRemote` dello stack stabilisce se la pubblicazione remota confermata è richiesta per il deployment. Se omessa o impostata su `false`, la pubblicazione non è un prerequisito; un rilascio deve comunque soddisfare tutti gli altri requisiti. Un valore esplicito `true` rimane vincolante, anche per i produttori importati. Gli override della sorgente non saltano i gate, i controlli dei checksum o tale policy. Questi stati non indicano mai dove è in esecuzione un'applicazione. L'uso offline richiede inoltre che i sorgenti selezionati, le dipendenze e i gate dichiarati siano disponibili in quell'ambiente.

Nella Console, **Rilasci → Compilato con** e il comando CLI `omnitron release show` identificano la sorgente del framework e il numero di pacchetti. Usa `--json` nella CLI per ispezionare le versioni npm registrate e i digest di integrità. Su uno stack remoto, un rilascio basato su registro richiede un execution owner verificato e un target Node compatibile. Il relativo SDK dell'applicazione rimane l'esatto grafo impacchettato identificato dal produttore; non deve necessariamente condividere il commit SDK dell'owner. Il solo aggiornamento del backend può lasciare un owner precedente alla guida delle applicazioni.

L'ammissione del rilascio ottiene l'evidenza nativa tramite le stesse credenziali SSH registrate, la verifica dell'host e l'endpoint privato Netron usati per l'installazione. Non deduce la compatibilità dalla versione pubblica del demone né richiede che un'applicazione utilizzi l'SDK del controller. L'attuale probe remoto per gli owner gestiti supporta le installazioni Linux systemd; l'installazione locale verifica il proprio owner residente e l'eseguibile nativo sull'host locale. Una modifica dell'owner o della concessione del controller invalida la prova. Un owner non disponibile, un target incompleto o un demone accoppiato provoca un rifiuto prima di qualsiasi migrazione o riavvio dell'applicazione. Ripara la condizione segnalata e ripeti il controllo del rilascio; modificare un timbro di build non stabilisce la compatibilità.

Fissa `--project-commit` per riprodurre una build. Per le sorgenti collegate, `--omni-commit` seleziona una revisione. Per i pacchetti provenienti dal registro, verifica il commit esatto già fissato nei rispettivi archivi.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` include il bundle statico per l'ambiente gateway di quello stack. Il deployment conserva le directory di build montate dai gateway in esecuzione e arrestati, inclusi i gateway meno recenti che montano direttamente una build. Un collegamento `current-<project>-<stack>` mancante non identifica un'altra build: il mount originale rimane protetto dalla pulizia di conservazione. Le schede del browser già aperte mantengono l'accesso ai rispettivi asset con hash nel contenuto quando viene pubblicata una build più recente.

`--keep-source` conserva i cloni di build in caso di successo. `--skip-gates` registra i gate come non eseguiti; non produce un rilascio verificato adatto a uno stack che richiede tali gate.

Per eseguire i controlli esistenti del workspace come gate di rilascio, dichiara i nomi dei rispettivi script nel file `package.json` del workspace. Ad esempio, imposta `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` quando esistono entrambi gli script. Ciascuno viene eseguito in ordine tramite `pnpm run` con una scadenza per singolo gate (`1..1440` minuti interi; i gate non elencati usano come valore predefinito `120` minuti e ogni `GateOutcome` registra `timeoutMs`). Nomi di gate sconosciuti o timeout fuori intervallo fanno fallire sia l'anteprima sia la build, e il builder riverifica prima di ogni gate la policy dei gate fissata in Git e il corpo degli script. Uno script fallito o interrotto lascia ogni gate successivo contrassegnato come `not-run`. Utilizza una sola definizione di gate per workspace. Un progetto che fornisce sia questo elenco (o `gateTimeoutMinutes`) sia `scripts/gates.mjs` non supera la convalida.

Leggi i risultati dei gate e l'elenco degli artefatti prima del deployment. Il manifest descrive cosa è stato compilato; l'audit trail del demone descrive quale rilascio ha adottato uno stack.

## Comprendere cosa è compilato e cosa è in esecuzione {#understand-what-is-built-and-what-is-running}

Un progetto possiede più stack. Una release è una build archiviata che può essere distribuita su diversi stack; compilarla o scaricarla non avvia alcuna applicazione. Tieni separate queste osservazioni:

| Evidenza | Cosa stabilisce |
| --- | --- |
| Manifest della release | Commit sorgente, gate di build e artefatti pacchettizzati |
| Inventario attuale dello stack | Stato osservato dei processi, conteggio delle applicazioni e raggiungibilità dei nodi |
| Ultimo deployment registrato | L'ultimo record di audit `stack.start` per quello stack |
| Attestazione | Cosa hanno misurato i probe, su quale stack e a che ora |
| Snapshot di pubblicazione Git | Il risultato registrato della pubblicazione del sorgente al momento della build; le nuove build interrogano l'origin dichiarato |

Nella Console, seleziona il progetto e apri **Releases**. **Deployment state** elenca i relativi stack, il posizionamento, i conteggi delle applicazioni in esecuzione/configurate e l'ultimo deployment registrato. La stessa vista compare nei dettagli della release e dello stack. I collegamenti tra stack e release connettono queste viste. L'elenco degli artefatti conteggia lo spazio di archiviazione sul controller, all'interno del filtro del progetto selezionato. Non è un conteggio dei deployment attivi. **High host load** registra una media di carico a cinque minuti dell'host di build superiore al numero di core della CPU al termine dei controlli; i risultati dei gate rimangono separati.

Ad esempio, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrivono due stack configurati con il solo stack remoto in esecuzione. Una release storica accanto a `test` non dimostra che quei processi utilizzino ancora quella build dopo aggiornamenti successivi. Gli owner aggiornati riportano ricevute di avvio verificate: l'ID della release, lo SHA-256 del manifest originale, lo SHA-256 dell'artefatto, l'ID di avvio e il timestamp di verifica viaggiano con ogni osservazione di processo. La Console mostra **Launch release verified** solo quando ogni applicazione osservata in esecuzione dispone di prove di avvio complete e coerenti. Peer mancanti, owner legacy, manifest in conflitto e release miste rimangono espliciti. Una ricevuta identifica l'artefatto ammesso all'avvio; non ispeziona continuamente il codice già caricato in memoria. Non dedurre mai l'identità di avvio dall'ultimo record di audit, dal nome di una directory o da un marcatore della cache di build. Un nodo irraggiungibile o una richiesta di inventario fallita rimane sconosciuto, non arrestato o vuoto. Le ricevute di avvio si fidano del nodo, del suo process owner e del filesystem locale; non sono attestazioni remote firmate contro un host compromesso o un altro processo con gli stessi privilegi utente del sistema operativo.

L'owner segnala inoltre la `generation` corrente dell'applicazione, indipendentemente dal `launchId` della ricevuta. Il lettore condiviso richiede che questi coincidano quando l'owner fornisce una generazione. Questo copre thread worker, pool di processi e applicazioni solo worker prive di un singolo PID principale; `pid: null` non significa che tale applicazione si sia arrestata. La sostituzione di un processo figlio invalida la ricevuta corrente. Per le applicazioni installate, la sostituzione automatica ripete la verifica originale dell'eseguibile e dell'ambiente del loader prima dello spawn. Una volta stabilizzata l'appartenenza, l'owner controlla nuovamente la release installata e conferma solo gli esatti figli del supervisor e worker del pool attivi osservati durante l'intero controllo. Un file modificato, un'ammissione fallita, un worker mancante o un arresto concorrente mantiene esplicitamente lo stato **unreported** con il relativo motivo. Il normale riciclo dei worker può quindi riottenere una ricevuta verificata senza riavviare l'intera applicazione. Un ridimensionamento completato parzialmente può confermare i membri effettivi; la readiness e il numero di worker richiesto rimangono osservazioni separate.

Una generazione obsoleta o malformata non può essere recuperata da un PID positivo. Gli owner più vecchi privi di una generazione mantengono la lettura basata su PID; le applicazioni prive di un PID principale rimangono **unreported** finché un owner aggiornato non può osservarne l'avvio. Un aggiornamento del solo backend non può inventare questa prova mancante. Per gli stack distribuiti, ogni replica fisica porta con sé la propria generazione e ricevuta; una riga aggregata non sostituisce mai una replica non disponibile.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Questo comando di sola lettura utilizza lo stesso modello della Console. L'uscita `0` indica che le osservazioni disponibili risolvono il report; `2` indica prove incomplete, inclusa una release corrente non segnalata o cronologia/inventario non disponibili; `1` indica un errore del comando. Il JSON separa `inventory`, `history` e `runningRelease` per ciascuno stack. I precedenti output JSON di `list` e `show` mantengono `deployedOn` per compatibilità e ne identificano il significato tramite `deploymentEvidence: "audit-history"`.

Quando mancano le prove di avvio o un'installazione potrebbe essere cambiata, usa **Inspect installed files** sulla riga Deployment state dello stack, oppure `--inspect-installed` nella CLI. Si tratta di un'operazione esplicita di sola lettura disponibile ai viewer; non viene mai eseguita durante il polling dello stato e non riavvia mai le applicazioni. Il nodo vincola la lettura alle osservazioni aggiornate dell'owner relative a processo, ora di avvio ed entry point, quindi calcola l'hash degli archivi conservati e del bootstrap corrente. Il controller confronta SHA-256 **e conteggio dei byte** dell'archivio rispetto a ogni manifest di progetto corrispondente.

Il risultato separa una release di base conservata dalle modifiche installate. Un bootstrap modificato o una diversa build del framework segnalata risulta **modified**. Gli artefatti riutilizzati possono corrispondere a più release: tutti i candidati restano visibili come ambigui. Un bootstrap corrispondente costituisce solo una verifica parziale dell'installazione; altri file e la memoria caricata non sono stati verificati. Le osservazioni su disco non creano mai ricevute di avvio. Archivi mancanti, backend dei nodi non supportati, build stamp non disponibili, errori del catalogo e modifiche avvenute durante l'ispezione rimangono espliciti, anziché trasformarsi in una falsa corrispondenza. Il JSON aggiunge una raccolta `installed` separata senza modificare `runningRelease`; modifiche, ambiguità o ispezioni incomplete terminano anch'esse con codice di uscita `2`.

L'ispezione è limitata: una scansione per nodo, al massimo 32 handle applicativi, otto archivi per installazione, 512 MiB per archivio e 2 GiB di input degli archivi per nodo. I sottoprocessi per gli archivi hanno una scadenza di dieci secondi e un output limitato; il lavoro su disco del nodo ha una scadenza di 45 secondi. Uno stack ispeziona al massimo 16 nodi con quattro richieste concorrenti e segnala eventuali nodi esclusi dal budget temporale. Installazioni più grandi o sorgenti mancanti richiedono un'indagine di integrità separata. Nessun percorso di file, variabile d'ambiente o contenuto di archivio viene accettato dal viewer.

L'etichetta neutra **History: test** indica un deployment registrato. **Git: publication recorded** indica che il manifest ha registrato un risultato positivo per la pubblicazione del sorgente. **Git: unpublished source** indica che ha registrato un risultato negativo, incluso un sorgente esplicitamente locale. **Git: unverified** indica che il builder non è riuscito a stabilire la pubblicazione. Queste etichette descrivono le prove relative al sorgente, non l'esecuzione su localhost, lo stato di caricamento sull'artifact store o la disponibilità attuale di un server Git.

Le nuove build interrogano i branch e i tag correnti dell'origin dichiarato. I riferimenti remoti in cache da soli non possono stabilire la pubblicazione. I manifest più vecchi conservano l'osservazione più debole di tracking remoto effettuata dal rispettivo builder; l'aggiornamento della Console non rafforza né riscrive tali ricevute. Ricompila per ottenere la nuova osservazione. La policy dello stack esistente `requireOnRemote` continua a valutare il risultato registrato in modo che un aggiornamento non invalidi silenziosamente le release fissate o il rollback.

Le configurazioni importate mantengono il proprio namespace di runtime. Lo stato del deployment associa tale namespace alla coppia canonica progetto/stack e sceglie il record più recente. Record in conflitto o timestamp non validi rimangono un'incertezza esplicita; non è necessaria alcuna registrazione aggiuntiva del progetto.

L'entry point browser-safe `@omnitron-dev/omnitron/release-reading` esporta `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` per altri client. Compone le API esistenti di stack e audit senza effettuare provisioning, avviare, arrestare o distribuire nulla.

## Identità delle dipendenze {#dependency-identity}

Per lo sviluppo locale dell'SDK, esegui `omnitron sdk init` per installare o aggiornare l'hook pnpm gestito. Gli override relativi `file:` e `link:` vengono risolti dal workspace consumatore nel profilo di sviluppo, incluse le dipendenze transitive. Usa `omnitron sdk registry` per i pacchetti pubblicati oppure `omnitron sdk vendored` per gli archivi committati.

Il bundle locale trasporta i pacchetti del workspace e gli override locali degli archivi `file:`. Chiede a pnpm gli override effettivi, convalida il nome del pacchetto di ogni archivio e ne registra la versione e lo SHA-256 in `BUNDLE.json`. La destinazione installa esattamente quegli stessi byte. Un archivio mancante o un archivio al di fuori del proprio workspace sorgente fa fallire la build invece di selezionare silenziosamente il pacchetto pubblicato. La copia viene verificata nuovamente prima del completamento del bundle; la modifica di un archivio durante il packing fa fallire la build. Anche il contenuto dell'archivio, la configurazione di risoluzione e i lockfile partecipano alla cache di build dell'applicazione, incluse le sostituzioni a parità di versione.

Le dipendenze dirette e le dipendenze opzionali utilizzano lo stesso override dei consumatori transitivi. Anche gli override di versione del registro vengono mantenuti. I binari specifici per piattaforma vengono installati sulla destinazione; un albero `node_modules` di macOS non viene mai copiato su Linux. Dopo aver pubblicato una dipendenza su npm, aggiorna la sua versione e il lockfile, rimuovi il suo override locale dell'archivio e verifica un'installazione pulita prima del deployment.

### Verificare una dipendenza dal registro {#promoting-a-dependency-from-npm}

Per una release coordinata di Xec o Kysera, confronta ogni versione esatta con lo SHA-512 salvato dall'autore della pubblicazione. Un caricamento accettato, un tag di distribuzione e un tarball scaricabile possono diventare visibili in momenti diversi. Scarica per nome del pacchetto e versione esatta da una cache pulita per esercitare lo stesso indice di un'installazione. Se questa lettura restituisce `ETARGET` dopo che npm ha accettato il caricamento, conserva la ricevuta originale e riprova la lettura man mano che l'indice del registro si aggiorna.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Confronta lo SHA-512 dei byte scaricati sia con l'integrità del registro sia con la ricevuta di preparazione (Omnitron 0.4.46 fissa Xec `0.13.11` e Kysera `0.10.8`). Una volta che l'intero batch corrisponde, aggiorna insieme i manifest e il lockfile. Mantieni qualsiasi eccezione di età minima della release limitata a una versione esatta e verificata del pacchetto. Esegui due build da checkout puliti separati con lo stesso eseguibile Node, la stessa versione di pnpm e lo stesso target. Confronta il runtime, gli archivi applicativi e gli asset statici, quindi testa l'ammissione degli archivi risultanti rispetto al runtime di destinazione. Le registrazioni delle release attive continuano a fare riferimento ai propri digest originali.

### Seguire un trasferimento remoto {#following-a-remote-transfer}

Apri **Deployments** nel workspace del progetto oppure esegui `omnitron --json stack progress <project> [stack]`. Ogni avvio remoto di uno stack assegna un unico ID operazione al provisioning e alla distribuzione tra i suoi nodi. Espandi **Transfer details** per copiare quell'ID, il timestamp o la release selezionata. Due stack che condividono un host e un nome di applicazione hanno osservazioni separate. L'ultimo report per ogni stack, nodo e applicazione viene mantenuto nella memoria del controller. Un controller precedente può fornire report privi di identità del workspace; la Console li mantiene dietro un controllo esplicito. Usa **Audit** per gli avvii registrati e **Releases** per le prove relative a quale artefatto è stato caricato da un processo.

## Convalidare i checkout sorgente collegati {#validate-linked-source-checkouts}

Le applicazioni in sviluppo possono condividere un checkout Omnitron adiacente. Il release builder riproduce tale layout relativo con cloni puliti dei commit fissati. Gli strumenti applicativi possono utilizzare la stessa convalida attraverso l'entry point esclusivamente Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Il planner rifiuta più radici sorgente esterne, target esterni al workspace e layout che fuoriescono dalla directory di build isolata. Gli strumenti devono inoltre verificare che i collegamenti installati e i manifest dei pacchetti esistano. Le dipendenze pubblicate non richiedono alcun layout di checkout adiacente. Non sostituire questa convalida con un conteggio consentito di collegamenti: l'aggiunta di un modulo del framework non modifica la riproducibilità di un layout.

Quando si verifica un lockfile predecessore con patch durante una prima transizione con scope al registro, `@omnitron-dev/omnitron/source-layout` esporta anche `previousPrismLayout(lockfile, selector, digest)` (che richiede un selettore esatto `'@omnitron-dev/prism@<semver>'` e un digest SHA-256 di 64 cifre esadecimali corrispondente a `patchedDependencies` del lockfile e al `patch_hash` di ogni snapshot Prism). `readReleaseGraph` e `readFrameworkLayout` continuano a rifiutare tutte le patch locali `@omnitron-dev/*` sulle release candidate.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Verifica del sistema distribuito {#verify-the-deployed-system}

Un'attestazione registra ciò che le probe hanno rilevato su una release in esecuzione su uno stack specificato.
Il solo successo della build non dimostra che l'applicazione distribuita funzioni.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` predispone le probe proprie della release sul nodo dello stack e le esegue
sotto il relativo lease di distribuzione. Il progetto fornisce l'implementazione delle probe.
Il demone registra i risultati e la provenienza dei sorgenti delle probe.

Per inviare invece un risultato già raccolto:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Usa una sola modalità di input: `--on-node` oppure `--from`. Il demone verifica la freschezza
dell'attestazione rispetto alla cronologia delle distribuzioni. Un errore di probe registrato rimane un
fallimento; salvare il risultato non lo trasforma in un gate superato.

## Spostamento di una release tra macchine {#move-a-release-between-machines}

Configura `releaseStore` nella configurazione del demone e conserva le relative credenziali
nel vault. I comandi di trasferimento utilizzano l'artifact store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull verifica la release ricevuta prima di renderla disponibile localmente.
`--root <dir>` modifica la root locale delle release. `push --repair` riscrive gli oggetti
quando uno store risulta danneggiato; si tratta di un'operazione di riparazione esplicita.

### S3 privato su un nodo di build {#private-s3-on-a-build-node}

Uno stesso bucket S3 può servire builder su macchine diverse. Usa il suo endpoint HTTPS quando i builder possono raggiungerlo direttamente. Per un servizio MinIO associato all'interfaccia di loopback, configura il builder sull'host di archiviazione con il suo endpoint locale. Sugli altri builder, aggiungi una rotta SSH verso lo stesso bucket nella configurazione del demone. Omnitron utilizza Xec per aprire un socket di forwarding privato per ogni trasferimento. La CLI, i job di build e la Console usano la stessa configurazione.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

L'account di servizio SSH necessita solo del forwarding locale verso l'indirizzo di loopback numerico e la porta dichiarati. Limita la sua chiave a tale destinazione. Mantieni disabilitati le sessioni shell, il forwarding dell'agent, i PTY e il forwarding remoto. Una chiave privata cifrata può fare riferimento a una voce del vault in `ssh.passphrase`. Prima di abilitare la rotta, verifica il fingerprint del server SSH tramite la registrazione del nodo o un altro canale attendibile. La chiave S3 controlla l'accesso in modo indipendente. Limita un writer agli oggetti del proprio progetto e concedi ai reader solo l'accesso necessario per scaricare le release verificate.

Esegui `omnitron release preflight` o apri **Releases → Build a release** per visualizzare la destinazione configurata. Questa ispezione legge la configurazione. Conferma l'effettiva consegna pubblicando una release verificata, eseguendone il pull su un altro host e confrontando l'SHA-256 dell'indice. Una rotta SSH chiusa interrompe il trasferimento. Ripetere l'operazione controlla l'indice S3. Gli endpoint di loopback su macchine diverse puntano a servizi distinti a meno che la rotta non sia configurata. Aggiorna tutti i client partecipanti prima di introdurre la configurazione SSH opzionale o di scrivere indici in formato 2 in un bucket condiviso.

Per uno store condiviso, emetti credenziali di scrittura indipendenti per il prefisso di ciascun progetto e credenziali di sola lettura per i relativi consumer. Concedi ai writer operazioni PUT condizionali e GET sugli oggetti del proprio progetto. Mantieni l'identità amministrativa sull'host di archiviazione. Valida l'accesso con una release sintetica prima di assegnare un profilo operativo. Un reader deve fallire in scrittura, un builder deve fallire nello scrivere nel prefisso di un altro progetto e una GET anonima di un indice noto deve fallire. Confronta il digest effettivo dell'indice e i byte dell'archivio dopo un pull su ogni host partecipante e dopo un trasferimento interrotto.

Un account OpenSSH dedicato esclusivamente al forwarding può utilizzare `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Disabilita il forwarding di socket Unix e inverso, il forwarding dell'agent, X11 e l'allocazione PTY per questo account. Emetti una chiave separata per ogni nodo e rendi le chiavi pubbliche autorizzate leggibili dall'account. Conferma la policy effettiva tramite `sshd -T -C` e verifica sia una destinazione consentita sia una rifiutata. Conserva le credenziali SSH e le credenziali S3 nei rispettivi vault dei nodi.

Verifica il supporto di sicurezza del server S3 oltre alla sua compatibilità con le scritture condizionali. L'immagine archiviata di MinIO Community di settembre 2025 accetta scritture con trailer non firmati falsificati nelle condizioni documentate nell'avviso del vendor. Un bucket isolato e una rete privata non verificano la firma di una richiesta. [Avviso di sicurezza MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservazione degli artefatti recuperabili {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Senza `--yes`, prune segnala ciò che rimuoverebbe. Tramite RPC (`OmnitronRelease.prune`)
e nella Console in **Releases → Prune**, l'eliminazione richiede il digest `review` esadecimale
a 64 caratteri restituito dall'anteprima (il parametro legacy `apply: true` viene rifiutato) e supporta
la limitazione per progetto. Il pruning applicato protegge le release indicate dai record di distribuzione
più recenti e dalle selezioni attive dello stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, nonché le evidenze dei worker
o dei consumer). Se tale cronologia non è disponibile
o una release registrata è priva di identità, il normale pruning applicato si rifiuta di procedere. Questa
protezione non attesta l'identità del processo corrente; conserva esplicitamente gli artefatti
di ripristino e indaga sulle distribuzioni fuori banda prima dell'eliminazione.

Conservare un artefatto è solo una parte del ripristino. Un'applicazione precedente
deve essere comunque compatibile con lo schema attuale. Consulta
[Idoneità alla produzione](../deployment/production-readiness.md).

## Integrazione degli strumenti di progetto {#project-tool-integration}

Le probe specifiche dell'applicazione e gli strumenti per gli account appartengono al repository
dell'applicazione. Omnitron fornisce il trasporto verso i nodi, il coordinamento delle distribuzioni e
gli indirizzi dei container.

L'ambiente dei container utilizza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. Il namespace
deriva dal nome registrato del progetto, convertito in maiuscolo e con la punteggiatura sostituita
da underscore. I valori utilizzano il prefisso effettivo dei container dello stack. Un progetto
denominato `sample` riceve quindi `SAMPLE_PG_CONTAINER`, anche se i suoi
container usano un prefisso personalizzato.

Questo contratto consente a un'applicazione privata di rimanere un banco di prova di integrazione
senza rendere la sua identità parte del framework.

Gli strumenti TypeScript lato operatore possono importare `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` da `@omnitron-dev/omnitron/operations`.
Questo è un entry point server/CLI: tienilo fuori dai bundle per browser e lascia che il
demone conservi le credenziali di trasporto nel proprio vault. Le normali pipeline della CLI e della Console
restano l'interfaccia per eseguire e monitorare le distribuzioni.

### Verifica di una ricevuta di distribuzione {#deployment-target}

Una Pipeline può terminare con successo dopo aver predisposto una build. Per stabilire se abbia
anche attivato l'applicazione prevista, verifica separatamente il target salvato e la
ricevuta di esecuzione. Gli helper in
`@omnitron-dev/omnitron/deployment-target` rispondono a tre domande.

| Domanda | Verifica |
| --- | --- |
| È questa la rotta prevista? | `registeredDeploymentTarget` legge `OMNITRON_DEPLOYMENT_TARGET` da un singolo step Xec incondizionato senza tentativi di ripetizione né dipendenze. Il target associa progetto, stack, ID del nodo, commit dell'operatore, revisione e digest dell'artefatto. Il nodo deve corrispondere allo step. |
| Si trattava della richiesta esaminata? | `matchesDeploymentRequest` confronta gli ID dell'esecuzione e della Pipeline, la revisione attesa della definizione, il target e il digest di revisione opzionale. Un'esecuzione parametrizzata non può qualificarsi. |
| Ha segnalato l'attivazione? | `deploymentConfirmed` richiede il successo dell'esecuzione e del singolo step Xec, codice di uscita zero e una riga JSON finale contenente solo `status: "confirmed"` e il `deployment` corrispondente. |

Usa `checkedDeploymentCatalog` sui primi due risultati del discovery con scope.
Scarta le righe non correlate provenienti da controller meno recenti che ignorano lo scope.
Una rotta salvata non conferisce alcuna autorità. Per lo stato corrente dei processi, consulta
[la release in esecuzione](#understand-what-is-built-and-what-is-running).

## Riferimento dei comandi {#command-reference}

| Comando | Scopo |
| --- | --- |
| `omnitron release build <project>` | Compila i commit fissati del progetto e del runtime |
| `omnitron release list` | Elenca gli artefatti del controller e la cronologia delle distribuzioni registrate |
| `omnitron release status <project>` | Osserva la collocazione sullo stack, lo stato dei processi e la cronologia separata delle distribuzioni |
| `omnitron release show <id>` | Ispeziona commit, gate e artefatti |
| `omnitron release attest <id>` | Registra i risultati delle probe per uno stack |
| `omnitron release push <id>` | Carica nell'artifact store configurato |
| `omnitron release pull <id>` | Scarica e verifica una release archiviata |
| `omnitron release prune` | Visualizza l'anteprima o applica la conservazione |

Usa `--help` su un comando per visualizzarne l'elenco completo delle opzioni.

## Preparazione senza danneggiare la release in esecuzione {#prepare-without-damaging-the-running-release}

L'installazione remota delle applicazioni utilizza una directory separata identificata dalla
versione del pacchetto e dal digest dell'artefatto. La reinstallazione di una versione del pacchetto non svuota la
directory attualmente in esecuzione. Un trasferimento non riuscito, una convalida dell'archivio o una verifica della destinazione
lascia intatti i file applicativi esistenti. Le release verificate non installano mai
pacchetti all'arrivo. Il percorso esplicito del bundle di sviluppo legacy dispone di verifiche separate
per l'installazione e il motore; non funge da fallback per una release verificata respinta.

La ricevuta di installazione registra l'SDK e il payload invariati dell'applicazione,
le identità del produttore e del consumatore, la destinazione di esecuzione esatta e il binding fisico
del proprietario. Il riutilizzo della ricevuta di un altro proprietario viene rifiutato anche quando i byte dell'SDK
corrispondono. La preparazione non valuta alcun modulo applicativo. Un'installazione registrata
deve superare la verifica della ricevuta prima dell'introspezione di bootstrap o dell'esecuzione di script;
una ricevuta mancante o modificata non può trasformarla silenziosamente in un'app di sviluppo.

Per ciascun nodo, tutti gli artefatti selezionati devono essere installati e migrati con successo prima di pubblicare le nuove definizioni di avvio. Se una preparazione fallisce, nessun candidato su quel nodo viene attivato. Eventuali migrazioni precedenti riuscite potrebbero aver già effettuato il commit: non si tratta di una transazione distribuita tra i database delle applicazioni. Utilizzate modifiche di schema retrocompatibili e backup verificati del database.

La pubblicazione preserva le definizioni delle applicazioni esterne al deployment selezionato, aggiorna i percorsi di release del contratto esplicito di aggiornamento dell'host mantenendone gli hook e scrive i file di avvio privati tramite sostituzione atomica dei file. Uno snapshot privato di registrazione sul nodo supporta il ripristino della configurazione precedente in caso di errore di pubblicazione o registrazione. Una pubblicazione multi-file può essere interrotta; il controllo preliminare di aggiornamento dell'host rifiuta configurazioni incoerenti. Il ripristino della configurazione non dimostra di per sé che i processi in esecuzione siano stati riportati indietro; verificate lo stato di salute dell'applicazione e l'esito del deployment.

### Compilazione in anticipo rispetto al checkout in esecuzione {#published-source}

Supponete che un checkout registrato pulito debba rimanere alla revisione A mentre il suo
ramo pubblicato è pronto per la revisione B. Per una singola operazione `xec update stack-auto`,
inserite un oggetto `publishedSource` sotto `builder` in una policy privata separata.
Accetta esattamente tre campi.

| Campo | Evidenza richiesta |
| --- | --- |
| `localCommit` | SHA completo di A. Il ramo in checkout, il relativo riferimento di ramo locale e HEAD devono coincidere. |
| `commit` | SHA completo di B, un commit diverso discendente da A. Il riferimento locale di remote-tracking e il ramo esposto dal remote devono entrambi puntare a B. |
| `remoteSha256` | SHA-256 in minuscolo dell'URL di fetch approvato, senza newline finale. Il remote deve avere un solo URL di fetch e un URL di push identico. |

L'emittente compila uno snapshot pulito dal riferimento di tracking verificato, lasciando
al loro posto il checkout registrato e le relative dipendenze. Una modifica a una delle due
revisioni o al remote prima dell'invio blocca l'aggiornamento. Mantenete la stessa
policy per la revisione, la preparazione, l'attivazione e la riconciliazione dopo una risposta
persa. Una modifica successiva del ramo non può dirvi se un'operazione inviata
sia stata eseguita. Ispezionate la relativa ricevuta prima di prendere un'altra decisione.

Questa modalità esclude `--watch`. Omettete `publishedSource` per seguire il ramo
locale. Per un passaggio di consegne del backend, verificate separatamente eventuali
[ricevute di mount storiche](./backend-handoff.md#historical-mounts).

### Test selettivi, build tramite emittente e bundle offline {#selective-tests-and-issuer-builds}

- **Anteprima ed esecuzione selettiva dei test:** visualizzate in anteprima quali gate di test eseguirebbe
  una build a una revisione fissata prima di avviarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passando il `--test-scope <digest>` restituito si vincola la build esattamente a quella
  selezione; tenete presente che i cloni shallow privi della cronologia di `--test-base` non possono dimostrare
  un insieme interessato dalle modifiche). I progetti che implementano gate selettivi espongono
  `scripts/gates.mjs --only=...`. Gli stack che importano artefatti del produttore possono inoltre
  imporre `release.requiredProducerGates` in `StackReleaseRequirements`.
- **Build tramite emittente e bundle di registry offline:** delegate la creazione della release a
  un nodo emittente registrato con `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (oppure ispezionate il piano di build con `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Per le build su emittente Linux x64 senza accesso diretto al registry, fornite un mirror
  offline verificato tramite `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifica di sottoalberi web offline e `sourceStamp` nativi:**
  `inspectReleaseArtifact` verifica sia `subtree: { directory, manifestSha256, artifactSha256 }`
  per le build web statiche sia `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) per gli artefatti nativi.
- **Adozione dell'SDK vendored e preparazione al rollback:** effettuate il vendoring di una revisione pulita di Omnitron
  con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  e adottatela tramite `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Prima di passare uno stack consumatore a una nuova release SDK dal registry, preparate il relativo
  snapshot di rollback con `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pool immutabili di asset statici {#immutable-static-asset-pools}

Per prevenire `ChunkLoadError` quando gli utenti mantengono schede aperte tra un deployment frontend
e l'altro, conservate gli asset con hash precedenti nel pool di asset immutabili dell'host in
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Ogni richiesta dichiara il proprietario `(project, stack, app)` e un manifest SHA-256
dell'intera directory. La pubblicazione rifiuta le collisioni di URL con byte differenti,
registra un manifest in sospeso durevole per il ripristino in caso di crash e restituisce risposte `404`
autentiche con `Cache-Control: no-store` per gli asset assenti (mai un fallback HTML
SPA). Gli script di deployment lato server possono utilizzare `RemoteDeployer.carryPreviousBuildForward`
(con ambito limitato al proprietario), `immutableAssetsRoot(owner)`, `publishLocalAssets` e
`verifyLocalAssets` (`LocalAssetProof`) da
`@omnitron-dev/omnitron/operations`.

### Predisposizione di un gateway mentre il vecchio sito serve traffico {#prepare-gateway}

Per un gateway diretto, richiedete lo staging durante la **prima** consegna dei file.
Da un checkout compilato del controller con una policy applicativa revisionata, fermatevi
alla preparazione per ispezionare il risultato prima di effettuare il passaggio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparazione verifica l'albero candidato mentre il sito originale rimane attivo.
Una preparazione esistente mantiene i suoi input originali. All'attivazione, la
transizione `preserve` verifica l'infrastruttura in esecuzione e gli alberi
sorgente e di destinazione revisionati. Anche un ripristino alla versione precedente verifica la generazione selezionata.

Se la release modifica un modulo OpenResty esistente, entrambi i peer devono supportare
`--stage-gateway-lua`. Includetelo insieme a `--stage-direct-gateway` nella
prima preparazione. Può cambiare un solo file regolare `lua/<name>.lua` con permessi `0644`
nell'albero montato. La directory deve rimanere montata in sola lettura
nello stesso container del gateway.

Durante l'arresto mantenuto, il destinatario verifica i byte montati, testa la
configurazione e consente un solo ricaricamento dopo la convalida. Deve osservare worker
sostitutivi stabili sotto lo stesso processo master. Il fencing di manutenzione del gateway utilizza
operazioni compare-and-set Redis Lua sulle chiavi di deploy e notifica, e sia gli aggiornamenti dell'host sia
i rollout delle applicazioni verificano `/` e `/api/main/health` (richiedendo il JSON
`status: "online"` e respingendo un fallback HTML SPA) sotto un'unica generazione del gateway
e un unico token di sonda. L'invio del rollout applicativo utilizza
`OmnitronProject.dispatchReviewedRelease` (vincolando contatori monouso dei tentativi del controller
in modo che un invio interrotto possa riprendere una volta in sicurezza, richiedendo 3 nuove
osservazioni sane a distanza di almeno 5 secondi e verificando `builder.sdk` e
gli handle del pool di worker); i deployment Linux non presidiati possono essere guidati anche tramite
`pnpm exec xec update deploy <policy>`. Se manca una risposta o i worker
divergono, conservate entrambe le build, il record di arresto e il journal del destinatario. Riconciliate
l'operazione prima di intraprendere un'altra azione. Non ripetete il ricaricamento.

Se un caricamento diretto sul gateway viene rifiutato prima della pubblicazione, la CLI ricevente termina
con `GATEWAY_UPLOAD_REFUSED` e conserva il journal del destinatario senza modificare
il selettore attivo né le applicazioni in esecuzione. Sia il controller sia la CLI
ricevente possono revisionare un singolo nuovo tentativo esclusivamente statico:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omettete `--stage-direct-gateway` e `--stage-gateway-lua` durante la revisione e il nuovo tentativo; Xec
recupera gli input di staging originali dal journal di preparazione. La revisione verifica
la richiesta originale, entrambi gli alberi applicativi installati sul destinatario, il selettore
attivo e l'evidenza di rifiuto (il protocollo 1 controlla il singolo caricamento respinto intatto
verificando dimensione dell'archivio e SHA-256; il protocollo 2 verifica il sigillo di rifiuto
tipizzato). Il nuovo tentativo predispone soltanto l'albero statico senza reinstallare le applicazioni,
cambiare il selettore o ricaricare il gateway.

Per uno stack locale con working tree e container preservati, consultate
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) per revisionare e
attestare una singola modifica locale `lua/*.lua` rispetto ai commit Git e ai file montati attivi.
Dopo un avvio a freddo su uno stack locale disabilitato privo di un monitor dell'infrastruttura
attivo, revisionate prima i container mantenuti con
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (che
imposta `coldGateway: true` e richiede un `--review <digest>` esplicito per registrare
`retainedGatewaySha256`), quindi eseguite
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
La conferma del gateway a freddo mantiene le applicazioni ferme (`savedStart: null`,
`launch: "separate-review-required"`) e non autorizza l'avvio, l'aggiornamento dell'SDK,
il backup o la migrazione del database.

`omnitron fleet publish-assets` conserva separatamente gli asset pubblici immutabili.
Scegliete un ID nodo oppure `--local` e fornite `--request` con il proprietario e
gli inventari sorgente fissati. La ricevuta riporta i file aggiunti e riutilizzati.
Ciò consente di mantenere disponibili ai browser i vecchi chunk con hash durante un cambio di versione.

Il protocollo di deployment utilizza comandi nascosti sul destinatario eseguiti con l'account di servizio
registrato, con descrittori d'archivio privati `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
limite di 512 MiB) e verifiche sull'identità del descrittore prima della pubblicazione:
`omnitron fleet verify-published` verifica entrambi gli alberi applicativi installati e
l'evidenza del proprietario, `omnitron fleet probe-static` controlla l'account di servizio e
la directory privata di lock, `omnitron fleet receive-static` riceve in streaming e convalida
l'archivio su stdin, `omnitron fleet review-static` ispeziona l'evidenza di rifiuto
in sola lettura, `omnitron fleet select-static` controlla o commuta il selettore diretto
e `omnitron fleet gateway-operation` gestisce una pubblicazione approvata. Eseguite il
flusso di deployment revisionato invece di invocare manualmente questi worker. Consultate la
[guida all'aggiornamento dell'host](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Per le migrazioni PostgreSQL additive che richiedono lo staging di una release di ritorno compatibile con lo stesso SDK
(`xec recovery-handlers`), la verifica dei programmi storici di migrazione nel registry
(`reviewRegistryCliRelease`) e il coordinamento di un proprietario dati PostgreSQL registrato
(`xec migrate-release`), consultate
[Migrazioni PostgreSQL additive revisionate](./migrations.md#reviewed-additive-postgres-migrations).

### Verifica del successivo avvio del demone {#verify-daemon-startup}

Prima di un aggiornamento controllato del demone, Omnitron confronta l'inventario in esecuzione con la configurazione che un nuovo demone caricherebbe da disco. Applicazioni mancanti o percorsi di release obsoleti fanno fallire il controllo preliminare prima dell'arresto del demone. L'eseguibile Node effettivo di un demone avviato tramite fork viene acquisito e riutilizzato per il riavvio controllato, senza modificare il collegamento Node globale dell'host. Gli aggiornamenti systemd preservano il binding di runtime acquisito dell'unità. I controlli di integrità specifici dell'applicazione devono essere superati dopo il ripristino.

I nuovi nodi privi di un runtime utilizzano per impostazione predefinita Node 22.23.4. I runtime esistenti non vengono sostituiti globalmente da un deployment. Verificate la compatibilità del motore dell'applicazione e utilizzate una configurazione di runtime o di supervisore con ambito esplicito quando aggiornate un host che esegue altro software.
