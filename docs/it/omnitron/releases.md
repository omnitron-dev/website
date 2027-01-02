---
id: "it/omnitron/releases"
slug: "/it/docs/omnitron/releases"
title: "Release e verifica"
description: "Compila da commit fissati di progetto e runtime, verifica gli artefatti, attesta su uno stack e conserva un percorso di ripristino."
locale: "it"
canonicalId: "omnitron/releases"
canonicalSha256: "d229b559ebb09879"
---

# Release e verifica {#releases-and-verification}

`omnitron release` separa la compilazione di un artefatto dal suo deploy. Una
release registra il **commit di progetto** e il **commit di Omnitron** usati
per compilare le sue applicazioni. La build viene eseguita in cloni puliti e
archivia i propri gate, artefatti e manifest.

## Sviluppo locale dell'SDK e deploy da registry {#local-sdk-development-and-registry-deployments}

[Configura il registry](../getting-started/package-registry.md#project) per il tuo workspace. Assegna al build runner un reader separato. Verifica che le versioni fissate siano disponibili prima di creare una release.

Esegui il commit delle versioni esatte della piattaforma nel catalogo pnpm e
del lockfile del registry risultante. Con un checkout locale del framework,
`omnitron sdk init` prepara un piccolo hook pnpm per il repository consumer.
Esegui il commit di quell'hook e del relativo lockfile aggiornato. Arresta le
applicazioni nella working tree prima di cambiare le dipendenze installate.
Dal workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Il comando compila i pacchetti selezionati e ne verifica la risoluzione fisica
tra gli importer del workspace. Un profilo privato sotto `.omnitron/dev-sdk`
fornisce gli override locali e il lockfile pnpm alle normali installazioni, ai
comandi di test e agli IDE. Mantieni il comando in esecuzione mentre modifichi
la piattaforma: osserva le modifiche ai sorgenti, attende il completamento delle
build con esito positivo e poi aggiorna le applicazioni online interessate la
cui policy di watch è abilitata nello stack locale indicato. Un frontend Vite
può servire i moduli compilati dei pacchetti selezionati tramite il proprio
normale percorso HMR. Ometti `--stack` per gestire autonomamente il ricaricamento
delle applicazioni. Usa `--no-watch` per installare il profilo separatamente.
Riprendi con `omnitron sdk dev --stack dev`. La selezione salvata persiste, ma il
watcher è un processo in foreground: si arresta quando il comando termina.

La modifica della selezione conserva innanzitutto l'installazione corrente
delle dipendenze e gli output di build in `OMNITRON_DEV_CACHE`. Questa copia di
ripristino è separata dai backup del database applicativo: consente a `sdk recover`
di ripristinare esattamente i byte precedenti dell'SDK senza dover ricompilare né
rieseguire la risoluzione delle dipendenze. Posiziona la cache su un volume di
sviluppo con spazio sufficiente per i byte conservati segnalati. Anche una
ricompilazione one-shot esplicita o un avvio revisionato conservano una copia di
ripristino quando la selezione è già attiva. Un cache hit di Turbo può comunque
sostituire i file nella directory di output.

Per alberi `node_modules` di almeno `8 MiB`, gli snapshot di ripristino dev e
registry utilizzano il formato **SDK recovery image format 1** — due file privati
(`data` come stream sequenziale e `index` che registra i digest SHA-256 per
pagina, i digest dei file, i permessi, i timestamp, le directory e i symlink). Il
ripristino degli snapshot in formato 1 richiede una CLI che supporti image format
1 (gli snapshot di directory precedenti restano leggibili). `omnitron sdk dev --prepared`
legge in modo concorrente l'installazione live e l'immagine di ripristino;
`preflightRuntimeRegistrySdks` controlla preventivamente lo stato Git, verifica
fino a tre root SDK indipendenti in parallelo (`REGISTRY_PROJECT_CONCURRENCY = 3`)
con ricontrolli dei link di registrazione cross-peer a ogni completamento e prima
di ogni nuovo slot, condivide tra i reader le evidenze deterministiche degli
archivi analizzati (`archiveScope`) e consente alle scansioni di directory
lunghe di prendere in prestito dinamicamente worker thread inattivi ai confini
di esecuzione (`>= 128` voci rimanenti) man mano che i controlli più brevi
terminano.

A partire da Omnitron 0.4.13, ogni riga di avanzamento dell'SDK indica il nome
della fase successiva e riporta la durata della fase completata insieme al tempo
totale trascorso. La fase di inventory misura i file selezionati. La fase di
retention li copia e verifica le copie. La fase di verification ricontrolla i
file originali e salva la prova di ripristino. Il conteggio in MiB segnalato
comprende sia le dipendenze sia gli output generati.

Le letture dei file, i controlli degli input, l'hashing delle ricevute, la
verifica degli archivi e le copie indipendenti vengono eseguiti con concorrenza
limitata (copie parallele di alberi fratelli su corsie condivise, hashing su
worker thread annullabile per alberi non banali e un budget condiviso di file
descriptor durante la verifica degli archivi del framework installati). Le righe
di avanzamento segnalano i file regolari completati, i link simbolici e i MiB
logici al massimo una volta ogni 2 secondi durante `retain` e una volta in fase
di `verify` (coprendo i byte logici, inclusi i candidati di cache scartati e i
file clonati, non l'occupazione fisica su disco). La prova registra contenuti,
permessi e link simbolici in ordine deterministico. Se la copia fallisce, tutti i
writer attivi terminano prima che la directory privata di staging venga
rimossa. Il ripristino rifiuta modifiche esterne o una scrittura interrotta di
cui non sia possibile stabilire la titolarità. Arresta i consumer dei sorgenti
prima del ripristino: un timeout non dimostra che un vecchio writer si sia
fermato.

Per uno stack nella working tree arrestato intenzionalmente, verifica prima che
l'ultimo arresto abbia conservato l'infrastruttura. Ottieni una nuova start
review su quello stato arrestato, quindi passa il relativo digest al watcher
dell'SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

Il watcher compila l'SDK e richiede un singolo avvio per quell'arresto. Le prime
generazioni applicative confermate stabiliscono le ricevute dell'SDK. Se la
risposta va persa, ispeziona lo stato segnalato prima di riprovare. Le
applicazioni che gestiscono autonomamente il proprio HMR (`watch: false`)
vengono segnalate separatamente. Aggiungi `--no-watch` per un singolo avvio
revisionato.

`omnitron --json sdk status` segnala l'origine attiva e il conteggio degli import
verificati. Aggiungi `--explain` per una diagnostica offline che confronta i
metadati del registry locale, la revisione/albero del checkout, lockfile/input,
le versioni SDK risolte e `previous.identity` (identificando le ricevute macOS
più vecchie come `device-changed-without-uuid` — le nuove ricevute macOS legano
UUID del volume APFS + inode in modo che i rimontaggi restino verificabili, e
`verifyPreparedRegistryInputs` supporta la migrazione dalle ricevute basate sui
vecchi numeri di dispositivo) senza contattare l'execution owner
(`admission: "not-checked"`).
Aggiungi `--stack dev` per verificare le ricevute esistenti rispetto alle
generazioni correnti dell'owner, incluse catene di aggiornamenti runtime
`local-sync` accettati e verificati tramite la baseline di sola lettura
`registrySdk` registrata durante la preparazione revisionata del runtime locale
(che risolve un confine `registeredPath` collegato verso il proprio `root` fisico
e non modifica mai le ricevute di installazione né autorizza selezione o
ripristino dell'SDK).
Per confermare un singolo nuovo avvio `preserve` (o una modifica limitata ai
`staticCheckoutFiles` dichiarati) su un registry SDK accettato invariato senza
toccare altri stack, esegui
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oppure `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Quando un checkout consumer con una `scopedReview` accettata avanza a un commit
pulito, `xec update local-auto` può inoltre verificare uno `stack-reattest`
accettato indipendentemente sullo stesso owner tramite
`omnitron --json sdk status --project-dir <root> --stack <stack>` prima della
preparazione e nuovamente prima dell'attivazione.
Le revisioni dei repository consumer in `sdk reattest` e nelle transizioni SDK
accettano Git object ID completi in minuscolo in formato **SHA-1 (40 esadecimali)**
o **SHA-256 (64 esadecimali)** corrispondenti a `--show-object-format=storage` —
gli hash abbreviati e i tag vengono rifiutati, entrambi i checkout in una
transizione o review statica devono usare lo stesso formato di oggetti del
consumer, mentre le revisioni del framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) restano SHA-1 a 40 caratteri.
Quando si ispezionano progetti locali peer che fissano una versione diversa di
pnpm durante `sdk registry --prepare/--check/--review`, imposta
`OMNITRON_SDK_INSPECTION_PNPM` al percorso assoluto dell'eseguibile pnpm. In una
**prima** transizione scoped da registry
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` con
`--prepare` o `--prepared --start-stopped` e nessuna ricevuta di avvio SDK
precedente), il planner può conservare un'esatta patch di `@omnitron-dev/prism@<semver>`
committata sotto `patches/<name>.patch` (blob Git regolare `<= 1 MiB`,
referenziata da `pnpm-workspace.yaml` e fissata tramite SHA-256 nel lockfile)
per il rollback dopo una rigorosa verifica in memoria di sostituzioni testuali LF
esatte su un massimo di 16 file `dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` in
totale); la patch verificata compare sotto `plan.before.rollbackPatch` (coperta
dal digest della review), mentre la release candidata deve passare a una
versione diversa di `@omnitron-dev/prism` e a un commit di framework diverso
**senza** alcuna patch `@omnitron-dev/*`. Consulta
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md).
Dopo aver arrestato le applicazioni che utilizzano l'SDK dev, scegli il comando
che corrisponde alla distribuzione nel lockfile del progetto.

| Distribuzione del progetto | Ritorno dallo sviluppo | Verifica |
| --- | --- | --- |
| Pacchetti npm | `omnitron sdk registry` | Le versioni installate e gli SHA-512 corrispondono al lockfile congelato del registry. |
| Archivi SDK committati | `omnitron sdk vendored` | I blob Git degli archivi, gli hash nel lockfile, i file dei pacchetti installati e le dipendenze transitive del framework corrispondono. |

Imposta `omnitron.release.frameworkInput` nel manifest del pacchetto radice su `"registry"` o `"vendored"` per richiedere quell'input nelle build di release. Per una release vendored, fornisci la revisione completa del framework con `--omni-commit` e il repository sorgente per la riproduzione. Il builder controlla gli archivi prima di installare il progetto. Usa `omnitron sdk recover` se un cambio di distribuzione è stato interrotto.

## Ricompilazione di un artefatto {#rebuilding-an-artifact}

Una build mirata risolve gli stessi nomi di stack del daemon. Legge
`omnitron.stacks.json` dalla directory registrata nel checkout pulito, quindi
applica le dichiarazioni dal file ecosystem dando priorità a quest'ultimo in
caso di collisione sui nomi. La selezione degli artefatti, i programmi di
migrazione del database e i file statici del gateway usano quella mappa risolta.
Un file di stack non valido arresta la build.

Registra la directory contenente la configurazione ecosystem. Il builder clona
l'intero repository al commit selezionato e legge questa configurazione dal
suo percorso registrato. Partendo da lì, cerca il file `pnpm-lock.yaml`
committato più vicino risalendo fino alla root del repository. La directory di
quel lockfile governa l'installazione delle dipendenze, le build del workspace e
i gate. Una configurazione annidata può condividere il lockfile del monorepo. Il
manifest registra il relativo percorso in `project.directory`.

Dichiara `@omnitron-dev/titan` come dipendenza di runtime di ogni applicazione di
bootstrap. Durante il packaging, il builder ne risolve l'entry point pubblico
all'interno del grafo dell'applicazione installata. Una dipendenza Titan fornita
solo da un workspace padre non supera questo controllo prima ancora che venga
scritto un archivio.

Compila da commit puliti di progetto e framework usando i lockfile committati e
il relativo package manager fissato. I commit di progetto in build, risoluzione
del workspace, anteprime di test (`previewTests`), ispezione degli artefatti,
qualificazione del ripristino (`probeCommit`), posizionamento remoto e finestre
di dialogo della Console accettano Git OID completi in minuscolo in formato
**SHA-1 (40 esadecimali)** o **SHA-256 (64 esadecimali)** (`isGitOid` esportato
da `@omnitron-dev/omnitron/release-reading`), applicati con
`--no-replace-objects`, uguaglianza esatta dei commit (in modo che uno SHA-1 a
40 esadecimali non possa corrispondere per prefisso a un commit SHA-256 a 64
esadecimali) e formati di oggetto corrispondenti tra `projectCommit` e
`testBase`; i commit del framework restano SHA-1 a 40 caratteri. Il timestamp di
build in un pacchetto del framework pulito corrisponde all'ora del commit; il
record della release registra quando la build è stata effettivamente eseguita.
Un'esportazione dei sorgenti priva di metadati Git può fornire
`SOURCE_DATE_EPOCH` in secondi Unix interi per il timestamp di build. La CI
confronta gli SHA-256 di due archivi compilati e impacchettati in modo
indipendente e verifica che la modifica del contenuto dei file o del permesso di
esecuzione alteri l'hash.

Hash di archivio uguali identificano i byte distribuiti, ma da soli non
identificano un processo in esecuzione né dimostrano che le dipendenze native
compilate per macOS funzioneranno su Linux. Quando controlli uno stack, usa la
ricevuta di avvio e il runtime della destinazione.

### Scegliere lo spazio di archiviazione per le build {#choose-build-storage}

Il builder nativo, il catalogo delle release, l'ispezione degli artefatti e la pulizia usano tutti la stessa variabile `OMNITRON_RELEASES_DIR`. In sua assenza, le release vengono salvate in `$OMNITRON_HOME/releases` (predefinito: `~/.omnitron/releases`). Imposta questa variabile nell'ambiente sia del controller sia della CLI per collocare su un disco dedicato i checkout dei sorgenti, le dipendenze di build installate, i log e gli artefatti.

Crea prima le directory su un disco di build montato. Ad esempio:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

La directory delle release deve essere assoluta ed esistere già. Un disco non disponibile fa fallire l'operazione; Omnitron non crea un percorso di mount sostitutivo né ripiega sul disco di sistema. Gli output temporanei di build utilizzano una directory privata univoca sotto la root temporanea del sistema operativo (`TMPDIR` su macOS/Linux, `TEMP`/`TMP` su Windows). Ogni processo figlio riceve quella directory privata; il completamento normale, il fallimento e l'annullamento la rimuovono. Una terminazione brusca del processo di build può lasciare file temporanei residui. Mantieni breve il percorso della root temporanea quando i test creano socket Unix. `--keep-source` conserva i checkout dei sorgenti, ma non i file temporanei.

La selezione dello spazio di archiviazione spetta all'host. Gli override d'ambiente per singola build non possono modificare questi percorsi. La modifica della directory non migra un catalogo esistente: preserva i suoi artefatti e le sue registrazioni, e coordina qualsiasi spostamento con le build e i deployment attivi. Un controller in esecuzione deve ricevere la stessa impostazione tramite la sua normale attivazione sottoposta a revisione.

### Qualificare una copia di lavoro separata {#qualify-a-separate-working-copy}

Installa le dipendenze in ogni checkout usando la versione target di Node e la versione di pnpm fissata dal progetto. Mantieni `verifyDepsBeforeRun: error`. Un symlink all'intera directory `node_modules` di un altro checkout riutilizza anche lo stato del workspace e i collegamenti di quel checkout; lockfile identici da soli non la rendono l'installazione di questo checkout. Condividi invece il [content-addressable store](https://pnpm.io/symlinked-node-modules-structure) del package manager. Su un checkout pulito, esegui normalmente i controlli dichiarati dal progetto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` per l'installazione quando lo store contiene già ogni pacchetto richiesto. Un pacchetto mancante costituisce un prerequisito non soddisfatto. Mantieni intatti il lockfile, i controlli di integrità degli archivi e gli script di build consentiti. Eseguire direttamente un binario di test sottostante può aiutare a diagnosticare un errore, ma non dimostra che il normale punto d'ingresso del package manager sia passato. Le dipendenze native devono corrispondere a Node, sistema operativo e architettura selezionati.

I controlli sulla copia di lavoro coprono i file presenti durante quell'esecuzione. Per una release, fai il commit dei sorgenti previsti e usa il builder esistente. Crea cloni puliti, installa dal lockfile bloccato e registra i gate e gli artefatti dichiarati. Per gli archivi dei framework vendored, fornisci la loro revisione sorgente completa e un repository locale che la contenga; il builder ne riproduce e verifica i byte. La riproduzione esegue il comando `pnpm run build` dichiarato dal framework, inclusi eventuali passaggi ausiliari di generazione/dichiarazione, con le letture della cache Turbo disabilitate. Non sostituisce i passaggi con un elenco parziale di task. Il risultato deve corrispondere all'SHA-512 di ogni archivio committato prima che vengano eseguiti l'installazione dell'applicazione o i gate. Un repository Git locale è una sorgente supportata e non richiede un push.

Le build dei pacchetti SDK attuali risolvono il compilatore dal lockfile del workspace. Per un SDK storico, mantieni gli strumenti di build richiesti da quella revisione nel `PATH` del builder isolato. Se i suoi script di build invocano `npx`, includi la CLI di npm inclusa nella distribuzione Node.js fissata. Esegui la build dichiarata del pacchetto nella stessa immagine, con lo stesso `PATH` e la stessa policy di rete, prima di qualificare l'intera release. La ricevuta della build completa identifica gli artefatti risultanti.

Una directory del controller isolata mantiene le registrazioni e l'output della qualificazione fuori dal registro di un controller in esecuzione. Crea una nuova directory per il tentativo, lascia il relativo demone fermo e usa la stessa directory per entrambi i comandi:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra la directory contenente `omnitron.config.ts`, che può trovarsi annidata in un monorepo. Dichiara i gate tramite `omnitron.release.gates` nel `package.json` del workspace oppure tramite il suo `scripts/gates.mjs` esistente (che deve essere un blob Git regolare nel commit fissato), mai entrambi. Il campo opzionale `omnitron.release.gateTimeoutMinutes` mappa i nomi dichiarati in `omnitron.release.gates` a scadenze in minuti interi (`1..1440`, predefinito `120` minuti, registrato in ogni `GateOutcome.timeoutMs`). Il builder verifica i nomi dei gate in `package.json`, i timeout, gli input Git di `omnitronEsbuildRecovery` e i corpi degli script — nonché la presenza e il tipo di `scripts/gates.mjs` — rispetto al commit Git fissato dopo l'installazione e prima di **ogni** script di gate, in modo che gli hook del ciclo di vita non possano alterare la policy dei gate dopo il checkout. In assenza di entrambi, il manifest registra `not-run`; un artefatto non costituisce una prova che i test siano passati. `OMNITRON_HOME` isola lo stato del controller, non i database di test, le porte applicative o i servizi esterni. Configurali separatamente per i controlli del progetto.

### Mantenere la semantica di risoluzione del package manager {#keep-package-manager-resolution-semantics}

Una release verificata preserva il grafo delle dipendenze di produzione installato dal proprio lockfile congelato. Il riutilizzo della build calcola l'hash delle regole di override effettive di pnpm, del loro ordinamento e del contenuto degli archivi di override locali. File qualificati per versione, alias, selettori specifici del genitore e rimozioni di dipendenze partecipano quindi alla stessa identità di build senza essere convertiti nelle regole di un altro package manager. La modifica dei byte dell'archivio allo stesso percorso invalida il riutilizzo; un checkout identico in un altro percorso temporaneo no. Gli archivi di override locali devono rimanere all'interno del workspace selezionato e mantenere i propri byte verificati.

Un bundle sorgente installabile con npm è un output diverso. Le forme di override supportate sono più limitate. In particolare, `parent>child` di pnpm si applica a un figlio immediato, mentre un override annidato di npm interessa anche i discendenti più profondi. Omnitron rifiuta una conversione non supportata anziché ampliarne l'effetto. Anche gli archivi locali qualificati per versione richiedono il percorso di release verificato:

```bash
omnitron release build <project>
```

Questo impacchetta il grafo installato verificato per il target selezionato. Non allenta i controlli di ammissione su sorgente, lockfile, archivio o runtime. Consulta la [semantica nativa degli override di pnpm](https://pnpm.io/settings/dependency-resolution#overrides) e la [semantica degli override dei bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantenere separata l'identità del repository dalle credenziali {#keep-repository-identity-separate-from-credentials}

Gli indirizzi dei repository diventano provenance pubblica della build nella CLI, nella Console e nei manifest esportati. Usa un credential helper Git o un agente SSH per l'autenticazione. Le build di release rifiutano gli URL remoti contenenti informazioni utente HTTP, password, parametri di query o frammenti prima di clonare o registrare tali indirizzi. I normali nomi utente SSH e i percorsi di repository locali restano supportati.

Un manifest esistente non sicuro o malformato viene segnalato come **manifest non valido**, con una motivazione di rifiuto sicura; non viene presentato come una build incompleta. Il catalogo trattiene i suoi metadati grezzi, inclusi i manifest del produttore incorporati. L'ammissione verifica le stesse identità senza modificarne i byte fissati. Ripristina un manifest originale verificato o crea una nuova release con un remote privo di credenziali; la modifica di un manifest selezionato ne invalida il digest.

### Operazioni indipendenti tra progetti {#independent-project-operations}

Un team di progetto può inviare una build al controller dalla CLI o da **Release → Build** nella Console. Entrambi inviano la richiesta allo stesso servizio Netron. L'ID del job restituito identifica l'operazione tra i client. La chiusura del client lascia il job sotto la supervisione del controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Esegui `omnitron --json release preflight` per ispezionare gli strumenti installati, gli slot di build e il supporto alla pubblicazione. La finestra di build della Console legge le stesse capacità e rispetta i controller più datati con un solo builder esclusivo. Progetti diversi possono eseguire build simultaneamente. Un invio duplicato viene rifiutato restituendo l'ID del job esistente. Usa tale ID per seguire o annullare il job. Per impostazione predefinita il controller avvia fino a due build, oppure una su un builder single-CPU. Imposta `releaseBuildConcurrency` nella configurazione dell'istanza in base alla capacità di CPU, memoria, disco e servizi di test. Gli ulteriori progetti attendono in ordine di invio. L'annullamento di un job in coda lo rimuove prima dell'installazione o dell'esecuzione. Ogni job in esecuzione dispone di una propria directory sorgente, propri log, gruppi di processi e segnale di annullamento.

I job in coda e in esecuzione compaiono nella vista **Release** del progetto. Il workspace globale mostra i job attivi tra tutti i progetti. Gli operatori possono annullare un job. I visualizzatori possono ispezionarne l'avanzamento. Gli override dell'ambiente richiedono l'accesso da amministratore. La cronologia dei job conserva i nomi delle variabili d'ambiente e ne omette i valori. Dopo un riavvio del controller, un manifest finale recupera il risultato. Un job incompleto viene identificato come interrotto ed è disponibile per l'ispezione. Effettua un nuovo invio per riprovare.

#### Distribuire una release qualificata {#deploy-a-qualified-release}

Esegui la build su una macchina corrispondente al target di esecuzione, inclusi l'eseguibile Node, l'ABI e la libc. Il punto di ingresso in primo piano `release build` supporta builder CI isolati privi di un controller attivo. Uno store di release condiviso compatibile con S3, opportunamente configurato, trasporta le release qualificate tra un builder e un controller. L'indice viene pubblicato dopo l'arrivo di tutti i byte. I writer attuali indirizzano ciascun payload tramite SHA-256 ed eseguono il commit di un indice in formato 2 utilizzando una PUT S3 condizionale. Publisher concorrenti con build diverse sotto lo stesso ID non possono sovrascrivere il payload vincente. Misurazioni concorrenti della stessa build vengono unite rispetto all'indice corrente. I reader verificano ciascun payload e il manifest prima di installare la release.

Aggiorna i controller che pubblicano o scaricano da uno store condiviso prima di abilitare le scritture in formato 2. I reader attuali accettano anche il formato 1. Un indice legacy invariato rimane in formato 1. L'aggiornamento del suo contenuto o l'esecuzione di una riparazione pubblica uno snapshot verificato in formato 2. Le applicazioni già installate usano la propria selezione locale. L'endpoint S3 deve supportare PUT condizionali ed ETag forti.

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

**Release → Compila una release** offre l'opzione **Pubblica la build verificata nello store condiviso** quando il controller annuncia una destinazione configurata. Entrambi i client inviano lo stesso job. La pubblicazione inizia dopo il superamento di tutti i gate e la compilazione degli artefatti richiesti. La ricevuta finale include lo SHA-256 dell'indice. Se un controller perde la risposta, ispeziona il job e usa `release push <id>` per riconciliare la build completata. Un builder isolato può comunque eseguire una build in primo piano e pubblicare la propria directory verificata con `release push` da una macchina configurata.

**Release → Deploy** e la finestra di dialogo delle release dello stack accettano una selezione dal catalogo o un ID di release esatto. Il controllo iniziale è in sola lettura. **Recupera e verifica** trasferisce una release mancante nel catalogo del controller e ripete l'ammissione sul target. La preparazione predispone inoltre gli archivi installati per uno stack locale. Gli operatori su stack diversi che richiedono la stessa release mancante condividono il download. Una directory locale incompleta rimane intatta per le indagini. Un comando esplicito `stack start --release` può effettuare autonomamente il recupero dallo store configurato. La ripresa automatica utilizza la selezione installata.

Durante un avvio, la CLI interattiva e la Console mostrano le osservazioni aggiornate di nodi e applicazioni per il progetto, lo stack e la release selezionati. La finestra di dialogo può aprire lo stack mentre l'esecuzione prosegue. Un trasferimento completato o un feed di avanzamento non disponibile non conclude l'avvio. Dopo il deployment, ispeziona le ricevute di avvio e la readiness delle applicazioni. Il rollback utilizza la release verificata precedente attraverso le stesse operazioni di ammissione e avvio. Verifica la compatibilità del database e conserva un punto di ripristino specifico per lo stack quando una migrazione modifica dati persistenti.

Gli slot di build e i lease di deployment proteggono risorse diverse. Su nodi disgiunti, i progetti eseguono il deployment in modo indipendente. I deployment immutabili attendono fino a cinque minuti un writer identificato su un nodo condiviso. Imposta `settings.deploymentLeaseWaitSeconds` da 0 a 1800 nella dichiarazione dello stack. Zero segnala immediatamente la contesa. `stack progress` e la vista di deployment della Console mostrano il nodo occupato e lo stack che lo detiene. Gli altri nodi acquisiti vengono rilasciati durante l'attesa. Un nuovo controllo di ammissione precede la prima mutazione dopo una contesa. Un comando remoto irrisolto richiede un'ispezione. Tutti i nodi di destinazione devono essere raggiungibili per acquisire i rispettivi lease per un deployment immutabile.

La progettazione del control plane descrive i confini di proprietà e gli scenari di guasto per gli host condivisi. [Audit e progettazione del deployment multi-progetto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Ispezionare la provenance delle migrazioni {#inspect-migration-provenance}

Un artefatto applicativo registra il pacchetto Git proprietario in `artifacts[].packageSource`. La mappa `migrations` identifica i file di migrazione tracciati; `migrationPrograms` identifica i moduli di ingresso dichiarati esplicitamente, inclusi i registry i cui nomi di file non contengono `migrations`.

Ogni voce dichiarata registra il percorso sorgente, il blob Git e lo SHA-256, oltre al percorso compilato e allo SHA-256 provenienti dalla closure effettivamente impacchettata. Il builder utilizza la stessa proprietà dei database e gli stessi override di stack del deployment. Con `--for <stack>`, registra le dichiarazioni di quello stack. Senza uno stack selezionato, combina gli stack configurati e rifiuta i binding in conflitto. Verifica i file fisici e i byte sorgente committati senza valutare il codice dell'applicazione o delle migrazioni.

La provenance del programma non dimostra quali migrazioni siano state eseguite in un database, né inventaria ogni file sorgente importato. Un registry può cambiare quando si aggiunge una migrazione; la sua impronta è separata dalla mappa immutabile dei file di migrazione. Il runner condiviso Kysera rimane responsabile del confronto tra i corpi delle migrazioni applicate e la cronologia del database. Le applicazioni importate mantengono i record del produttore. Record mancanti in un artefatto più datato significano **sconosciuto**, e una mappa dei file di migrazione vuota non dimostra l'assenza di programmi di migrazione.

### Ispezionare un archivio senza eseguirlo {#inspect-an-archive-without-running-it}

Usa il punto di ingresso pubblico `@omnitron-dev/omnitron/release-archive` quando gli strumenti devono ispezionare offline moduli compilati, binari nativi o asset statici:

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

Ottieni `trustedManifestSha256` dalla selezione della release esaminata, indipendentemente dallo store ispezionato. Il risultato include l'artefatto consumer, il produttore e il target originali, la closure verificata e la dimensione e lo SHA-256 di ciascun file richiesto. Lo store predefinito può essere sostituito con `releasesRoot`.

L'ispezione riutilizza il caricamento della release, l'estrazione limitata e la verifica completa della closure. Accetta un target diverso dalla macchina su cui avviene l'ispezione e non importa mai codice applicativo, non avvia un owner né registra un'installazione. I file richiesti devono essere membri regolari fisici. L'hashing avviene in streaming; `includeContents` abilita al massimo 4 MiB per file e 16 MiB per richiesta. Possono esserci fino a 64 file richiesti, oltre all'entry point di avvio. Le copie temporanee private vengono rimosse sia in caso di successo sia in caso di errore. Continuano ad applicarsi i limiti di risorse esistenti del verificatore sull'intero albero.

Questo dimostra l'integrità rispetto al manifest attendibile, non il permesso di deployment, il superamento dei gate di release, il comportamento dell'applicazione o la sicurezza delle migrazioni. Un archivio legacy privo di un avvio compilato, di una closure o di un target registrati viene rifiutato. Il loader condiviso verifica tutti gli archivi nella release selezionata, quindi anche un artefatto fratello assente o corrotto fa rifiutare l'ispezione.

### Far corrispondere il target di esecuzione {#match-the-execution-target}

Un archivio applicativo verificato contiene il codice compilato, le dipendenze di produzione,
i pacchetti opzionali installati e le peer dependency risolte. Compilalo usando il sistema operativo,
l'architettura, il binario Node e la libc di destinazione. `omnitron release show <release>` e
**Releases → Built with** mostrano il target. I manifest più datati mostrano *Target not
recorded*. L'output JSON include anche il digest dell'eseguibile Node.

L'applicazione possiede il proprio SDK completo e il proprio adattatore di bootstrap. L'installazione
locale e quella remota preservano lo stesso grafo delle dipendenze archiviato: byte dei pacchetti,
peer dependency, dipendenze opzionali e identità dei moduli rimangono quelli ammessi dalla build.
Un owner aggiornato in modo indipendente fornisce la supervisione dei processi e l'eseguibile Node
esatto; non sostituisce i pacchetti Titan o Omnitron dell'applicazione.
Il commit dell'SDK dell'applicazione e il commit dell'owner sono identità separate e possono differire.

Entrambi i percorsi utilizzano la stessa estrazione delimitata dell'archivio e la stessa verifica della chiusura.
Prima dell'esecuzione, verificano il digest e la dimensione dell'archivio, il punto di avvio compilato,
il grafo dei pacchetti privati, il payload completo, il target e le opzioni Node consentite. La distribuzione
verificata avviene offline, senza installare dipendenze né ricollegare il grafo.
Una mancata corrispondenza rifiuta l'operazione indicando la causa; ricompila per il target richiesto
o correggi l'input dichiarato invece di modificare un archivio già installato.

L'ammissione remota e la distribuzione verificata utilizzano la stessa sonda nativa autenticata
dell'owner. Questa verifica il supervisore registrato, il processo attivo, il runtime sigillato e
il protocollo privato di esecuzione residente Netron 1. La sonda misura il target con
l'eseguibile Node effettivo dell'owner, indipendentemente dal controller e dalla shell di login
SSH. L'ammissione confronta piattaforma, architettura, versione di Node, ABI nativa,
SHA-256 dell'eseguibile e libc rispetto al produttore di ciascun artefatto. Un commit di framework
corrispondente non può sostituire questa evidenza; commit di framework differenti sono validi.

Il backend ricevente fornisce l'estrattore dal proprio runtime attestato; l'owner
fornisce il binding di esecuzione. L'ID dell'owner, il PID e l'epoca del controller vengono
verificati prima della consegna, della registrazione e dell'avvio.
Un protocollo sconosciuto, un demone accoppiato o una concessione modificata rifiutano l'operazione.
Questi controlli preservano i requisiti esistenti di ruolo e di isolamento del destinatario;
non costituiscono una transazione tra nodi. Un owner più datato può eseguire l'SDK
compatibile della propria applicazione senza richiedere funzionalità più recenti per le ricevute di avvio.

L'impostazione opzionale `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corrispondere al
valore registrato nell'archivio. Percorsi di moduli aggiuntivi, loader e preload non possono
essere attestati. La verifica del bootstrap della release ispeziona gli alberi Git in batch
delimitati, la verifica delle applicazioni congelate calcola `treeSha256` in un singolo passaggio
(e gli avvii classici saltano la verifica ridondante precedente all'introspezione) e, dopo
l'avvio, l'owner verifica il punto di ingresso dell'applicazione, il runtime e l'albero dei file
installato. La ricevuta di avvio consente a CLI e Console di distinguere la cronologia delle consegne
dalla release che un processo sta effettivamente eseguendo.

### Interpretare un avvio remoto dopo una risposta persa {#remote-start-evidence}

Una connessione interrotta lascia aperte due domande distinte. Il nodo ricevente ha avviato l'applicazione? Il controller può confermare quale release è in esecuzione? Controlla la ricevuta di avvio del ricevente, il numero di applicazioni online e lo stato di salute dell'applicazione prima di ripetere un avvio.

Il controller può leggere la diagnostica con ambito del ricevente dopo la perdita di una risposta SSH. Distingue tra un risultato in sospeso, un timeout, una connessione al demone persa e una configurazione modificata. Un avvio parziale può includere il numero di applicazioni online. L'output CLI grezzo rimane sul nodo ricevente.

Il provisioning può attendere fino a due minuti quando gli unici controlli non ancora completati sono i primi probe di salute Docker. Verifica le stesse identità dei container e il risultato completo del provisioning prima dell'installazione dell'applicazione.

### Fissare uno stack locale {#pin-a-local-stack}

Uno stack locale può mantenere il proprio codice applicativo separato dal checkout dello sviluppatore.
La release selezionata identifica l'archivio e il manifest utilizzati per i futuri avvii.
La configurazione del progetto registrato continua a fornire le directory di lavoro,
l'ambiente, le posizioni dei dati e l'infrastruttura. Uno stack che non ha mai selezionato
una release continua ad avviarsi dal proprio albero di lavoro.

L'ammissione confronta gli input sorgente della configurazione con il commit della release.
Gli import relativi possono raggiungere configurazioni sorelle o file condivisi ovunque nello
stesso repository; tali file e le directory di configurazione distribuite partecipano
al controllo. Un collegamento simbolico utilizzato e il relativo target risolto partecipano entrambi:
modificare solo il collegamento non può selezionare silenziosamente un'altra configurazione con gli stessi
byte correnti. Ogni collegamento utilizzato deve essere tracciato, inclusi i collegamenti nei percorsi delle directory;
il relativo target risolto deve rimanere all'interno dello stesso repository e non può essere un input
sorgente ignorato. Le stesse regole valgono per i collegamenti utilizzati dai file di configurazione distribuiti.
Collegamenti non tracciati o che escono dal repository, target ignorati, codice importato dall'esterno del repository
e sorgenti all'interno di un sottomodulo Git privo di un proprio binding verificato comportano il rifiuto dell'ammissione.

Un errore nell'inventario degli input interrompe la preparazione; non riduce silenziosamente l'insieme dei
file verificati. I normali file di runtime ignorati, come i segreti locali alla macchina letti
esplicitamente dalla configurazione, rimangono input di runtime i cui byte non vengono verificati
rispetto al commit della release. Questa eccezione non rende ammissibile il codice importato ignorato né
il target ignorato di un collegamento simbolico utilizzato. Una ricevuta sorgente non attesta ogni
file esterno o servizio che il codice di configurazione attendibile può leggere.

1. Compila la release del progetto per il target di esecuzione locale. Ogni applicazione
   necessita di un punto di ingresso impacchettato e di un grafo completo delle dipendenze di produzione. Le applicazioni di bootstrap
   devono risolvere il proprio adattatore Titan e Omnitron compatibile. Per impostazione predefinita,
   il bootstrap impacchettato è `dist/bootstrap.js`. Imposta `releaseEntry` dell'applicazione
   per selezionare un file JavaScript compilato diverso all'interno del pacchetto.
2. Esegui `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparazione verifica gli archivi e li predispone in una directory privata.
   Può essere eseguita mentre lo stack serve traffico. Una preparazione riuscita può
   riportare `prepared: true`, `ok: false`, `state: "requires-stop"`. I file
   sono pronti, ma le applicazioni attive utilizzano ancora il codice precedente.
   Per uno stack locale gestito da un owner indipendente, `declarations: "refresh-required"`
   indica che il controller necessita delle dichiarazioni di questo specifico candidato prima
   di poter valutare la conservazione dell'infrastruttura. Un amministratore esegue
   `omnitron topology refresh <project> <stack> --release <release>` mentre il
   deployment corrente è attivo. Ispeziona eventuali errori di acquisizione per singola applicazione.
   Ricontrolla l'ammissione ed esegui `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` per esaminare le risorse effettive prima di
   pianificare l'arresto. Un posizionamento che richiede un arresto continuerà a segnalare tale stato.
3. Registra la selezione corrente da `omnitron --json stack status <project> <stack>`
   e concorda una finestra di manutenzione applicativa. Per mantenere in esecuzione i database e gli altri
   container dello stack, esamina
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi
   esegui la stessa modalità con `--review <digest>`. Questo arresta le applicazioni,
   disabilita il ripristino automatico e preserva la titolarità dell'infrastruttura e la
   release selezionata. Conferma ogni ricevuta di arresto prima di procedere. Ometti
   `--keep-infrastructure` solo quando il piano esaminato include la rimozione dei container.
   Mantieni disponibile la release precedente o l'albero di lavoro per il ripristino.
4. Esegui `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilità delle applicazioni e i controlli di salute specifici del sorgente. Un successivo avvio
   semplice, incluso il ripristino del controller, seleziona lo stesso manifest. I ricaricamenti
   del progetto preservano la voce fisica della release.

Il controller memorizza l'ID selezionato e lo SHA-256 del manifest in SQLite. L'owner
mantiene le applicazioni isolate mentre le loro definizioni cambiano. Se l'owner perde
una conferma durante il cambio, ispeziona lo stack prima di impartire un avvio esplicito
per completare l'operazione. Contenuti della release modificati o mancanti bloccano l'avvio.

Prima di testare il ripristino da un crash del controller, verifica che
`execution.recovery.status` sia `ready` per la nuova generazione. L'arresto o
l'avvio di un'applicazione invalida il certificato precedente. Un crash prima
del certificato successivo lascia l'owner residente a servire le proprie applicazioni e
il supervisore in attesa di riconciliazione. Consulta [Ripristino dopo un crash
del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Per effettuare il rollback, conferma che le applicazioni interessate si siano arrestate ed esegui lo stesso
comando di avvio con l'ID della release precedente. Se il sorgente originale era
l'albero di lavoro, utilizza `omnitron stack start <project> <stack> --working-tree`.
La scelta influisce sui riavvii successivi. Le migrazioni del database, le scritture esterne e
gli eventi arrivati durante l'inattività richiedono un proprio piano di compatibilità e ripristino.
Un rollback del codice non ripristina tali dati.

Un fissaggio locale richiede un owner di esecuzione indipendente connesso su macOS o Linux
e il digest dell'eseguibile Node registrato in fase di build. Un'allocazione gestita da un altro controller
riceve la propria release da quel controller. Un gateway locale che serve una directory
statica mutabile nell'albero di lavoro non può utilizzare questa selezione di release. Un'applicazione
che dipende da uno script o da un collegamento simbolico esterno all'archivio deve impacchettare tale dipendenza
prima di poter essere fissata.

### Modifica delle applicazioni di uno stack locale {#changing-a-local-stacks-applications}

Utilizza la stessa preparazione della release, l'arresto esaminato e l'avvio esplicito quando uno stack
locale aggiunge o rimuove applicazioni. Uno stack di sviluppo non fissato utilizza lo stesso
contratto dell'owner con la propria configurazione registrata. L'owner deve annunciare
`stoppedStackReconciliation@1`. Il comando CLI `stack prepare-release` e l'ammissione della release
nella Console mostrano quali registrazioni mantenute verranno ritirate. Un owner più datato
segnala l'aggiornamento dell'owner richiesto prima che la release selezionata cambi.

1. Conserva la configurazione precedente, la release e il piano di ripristino dei dati. Prepara la
   nuova configurazione e la nuova release, inclusi gli archivi completi del produttore per eventuali
   applicazioni importate. L'hash dello script di un worker condiviso da solo non fissa
   l'SDK che importa.
2. Esamina e completa l'arresto dell'**intero vecchio stack**. Il suo inventario mantenuto
   include le applicazioni già rimosse dalla configurazione di destinazione. Usa
   `--keep-infrastructure` quando i suoi database e gli altri container devono rimanere attivi.
3. Avvia esplicitamente la nuova release. L'owner verifica le generazioni esatte
   arrestate, elimina i watcher dei sorgenti obsoleti, aggiorna le definizioni mantenute
   e ritira le registrazioni esterne al grafo di destinazione. Ammette quindi il normale
   avvio ordinato per dipendenze. Log, artefatti e infrastruttura vengono preservati.
4. Verifica la release osservata e lo stato di salute di ciascuna applicazione. Dopo un'interruzione del
   controller, ispeziona lo stato effettivo dell'owner e riprova esplicitamente l'avvio
   selezionato. Il ripristino a freddo legge la stessa selezione in SQLite. L'avvio iniziale e il ripristino automatico
   non rimuovono mai autonomamente le applicazioni mantenute.

Per il rollback, arresta lo stack corrente, ripristina la configurazione precedente e
seleziona esplicitamente la release precedente. Le registrazioni precedentemente ritirate vengono
ricreate da quegli artefatti sigillati originali. Un piano obsoleto, l'uscita di un processo
non confermata, un'operazione incompleta o una scrittura durevole fallita bloccano la transizione; non
vengono trattati come una rimozione riuscita.

Per espansioni reversibili di una singola applicazione su un destinatario che annuncia
`stoppedStackReconciliation`, `omnitron stack check-release` e
`omnitron stack start` accettano `--infrastructure preserve --add-application <name>`
(per una singola app indipendente senza dipendenze di avvio né migrazioni) e
`--return-expansion <digest>` (con `--deployment-review`) per tornare indietro in modo pulito.

Uno stack di sviluppo separato può quindi fornire HMR mentre uno stack di servizi condivisi
mantiene il proprio grafo sigillato dei produttori. La suddivisione di uno stack misto esistente richiede comunque
un arresto esaminato di tutte le applicazioni appartenenti a quel vecchio stack. Ciò non
fornisce un arresto pubblico persistente o una selezione del sorgente per singola applicazione e non
rende sicuro un cambio dell'intero stack senza esaminare i servizi condivisi interessati.

### Modalità di sviluppo e release selezionata {#development-mode-and-a-selected-release}

Uno stack locale può eseguire il proprio working tree registrato oppure una release selezionata. Un host locale, un checkout di progetto usato come `cwd` e `watch: true` non implicano che il codice in esecuzione provenga da quel checkout. Ispeziona l'identità della release osservata e l'entry point di ciascuna applicazione. Un server web statico pacchettizzato non esegue Vite né fornisce HMR; modificare il checkout non può aggiornare quel server.

La selezione persistente attuale si applica all'**intero stack**. `stack start --working-tree` modifica gli avvii successivi per tutte le sue applicazioni e richiede un arresto revisionato di quello stack. `project reread` preserva una release selezionata. Al momento non esiste uno switch durevole per singola applicazione tra codice del working tree e codice di release. Non sostituire un payload installato né ridefinire privatamente un'entry dell'owner per simularne uno: ciò aggira la selezione e può andare perso durante il ripristino.

Una transizione affidabile per singola applicazione richiede la stessa selezione persistita del sorgente in fase di avvio, rilettura e diagnostica, insieme a una transizione dell'owner circoscritta alle applicazioni selezionate. Deve preservare le altre identità di processo, sopravvivere a un'interruzione del controller e conservare il sorgente precedente per il rollback. Finché tale contratto non sarà implementato e qualificato, uno stack che contiene servizi scientifici condivisi o di produzione non deve essere portato in modalità di sviluppo come correzione frontend.

### Utilizzare un'applicazione da un altro progetto {#use-an-application-from-another-project}

Un consumer può fissare un'applicazione da una release producer compilata in modo indipendente. La release producer deve già esistere nel release store del controller. Ottieni il suo ID e il `manifestSha256` esatto con `omnitron --json release show <release-id>`; la Console mostra lo stesso digest in **Releases → Built with → Manifest SHA-256**. Registra entrambi i valori nella configurazione del consumer:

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

Compila il consumer tramite il normale comando `omnitron release build`. Questo verifica i gate del producer, la dimensione e il digest dell'archivio, l'entry congelata, il sorgente del pacchetto e il target di esecuzione. Un vecchio archivio privo di questi record non può essere importato. Un alias del consumer cambia il nome dell'applicazione nel proprio stack; non ricompila l'archivio né sostituisce l'SDK del producer. Il consumer trasporta i byte esatti del manifest del producer e il relativo archivio, quindi rimane autosufficiente anche se la release producer autonoma viene successivamente rimossa dallo store. Le importazioni annidate preservano ogni riferimento al producer e i rispettivi risultati indipendenti dei gate.

In **Releases → Artifacts**, espandi il sorgente di un'applicazione per vedere il repository e il commit del producer, il commit dell'SDK, il target e la catena di manifest. L'output testuale e JSON della CLI mostrano la stessa origine per singola applicazione. I campi sorgente di primo livello del consumer descrivono comunque la sua build. Questi sono input di build registrati; le osservazioni attuali di avvio rimangono in **Deployment state**.

Le applicazioni importate utilizzano attualmente l'installazione verificata di release **locali**. Prepara e seleziona la release consumer come descritto sopra. L'eseguibile Node, l'ABI e la piattaforma del producer devono corrispondere all'execution owner locale, e il proprio adapter e le dipendenze devono rimanere all'interno dell'archivio. La sua directory di lavoro predefinita è il pacchetto installato. Un `cwd` esplicito può indicare dati esterni mutabili, ma non deve reintrodurre codice runtime o dipendenze da un checkout di sviluppo. Una voce `releaseFrom` non può inoltre sovrascrivere `bootstrap`, `script`, `releaseEntry`, `releaseRoot` o abilitare un watcher.

La preparazione verifica il codice senza eseguire il bootstrap del producer. I dettagli sui prerequisiti e sulla topologia rimangono sconosciuti finché la relativa dichiarazione non è disponibile attraverso il normale ciclo di vita dell'applicazione; un'importazione non risolta viene segnalata esplicitamente. Quando si sostituisce una release selezionata, i controlli di migrazione confrontano il pacchetto producer effettivo e i relativi file di migrazione esistenti. Una provenienza precedente mancante o migrazioni applicate modificate bloccano l'aggiornamento.

Il deployment remoto di un'applicazione importata viene rifiutato prima di qualsiasi modifica di provisioning o registrazione. Richiede dichiarazioni di deployment acquisite dal producer e un owner remoto compatibile; un'importazione locale non conferisce tali capacità. Gli owner locali più vecchi possono eseguire il pacchetto verificato senza segnalare alcuna ricevuta di avvio. La release selezionata e i file ispezionati rimangono evidenze utili, ma nessuno dei due viene presentato come un'identità di processo corrente confermata.

### Montare un artefatto di release in un servizio Docker locale {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` quando un servizio come un gateway necessita di file distribuiti in un artefatto applicativo. Ad esempio, un gateway può servire la directory `dist/public` di un'applicazione fissata chiamata `web`:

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

Dichiara `web` in `apps`. Imposta `enabled: false` quando il gateway serve i suoi file e lo stack non deve avviare alcun processo web. Il release builder include l'artefatto referenziato, verifica la dichiarazione di mount e registra eventuali programmi di migrazione dichiarati. La compilazione della prima release consumer non richiede alcuno stack in esecuzione né un'installazione consumer esistente.

Prima di avviare lo stack, prepara e seleziona la release consumer. Omnitron verifica il payload installato e monta la sua directory in sola lettura su `target`. La diagnosi dello stack in CLI e Console indica il nome dell'applicazione, del servizio e del `target` ancora in attesa di selezione. La topologia può mostrare il servizio dichiarato prima che il suo artefatto venga installato.

### Leggere l'origine dell'applicazione in esecuzione {#read-the-executing-applications-origin}

Un'applicazione pacchettizzata può utilizzare l'entry point pubblico `@omnitron-dev/omnitron/runtime` per associare il proprio output durevole ai byte ammessi per il suo avvio. Il normale bootstrap di Omnitron fornisce `RUNTIME_CONTEXT` tramite la dependency injection di Titan prima che i provider eager vengano inizializzati. Ciò non aggiunge alcuna dipendenza da Omnitron a Titan stesso.

`InstalledRuntimeContext` ha due stati espliciti:

| Stato | Significato | Comportamento dell'applicazione |
| --- | --- | --- |
| `verified` | L'entry compilata, il payload installato, il binding dell'SDK, l'eseguibile Node e le opzioni consentite corrispondono alla ricevuta privata di installazione. | Registra l'identità del producer e del consumer insieme al nuovo output. |
| `unavailable` | Lo sviluppo o un'installazione legacy non dispone di un contratto di origine compatibile. | Segnala una provenienza sconosciuta o rifiuta un'operazione che la richiede. |

Metadati malformati, un payload modificato o un runtime non corrispondente generano `RuntimeOriginVerificationError`. Questi errori non diventano mai un contesto `unavailable`. I processi figli di bootstrap verificati devono caricare i moduli compilati dalla stessa installazione controllata. Lo sviluppo su working tree mantiene il proprio percorso di caricamento ordinario.

Il contesto verificato contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Gli artefatti importati conservano la release, il manifest, l'archivio, il commit del progetto e il commit dell'SDK del producer originale. Il consumer registra separatamente la release selezionata e l'alias dell'applicazione. La preparazione locale e la generazione delle ricevute remote utilizzano la stessa mappatura di origine. Quando un owner compatibile verifica un binding consumer, CLI e Console raggruppano le sue applicazioni sotto quella release selezionata e conservano ciascun producer originale nelle evidenze espanse. Producer diversi all'interno di una stessa release consumer non vengono quindi scambiati per deployment in conflitto. Evidenze del consumer mancanti o malformate non diventano mai una selezione confermata; le ricevute di avvio legacy mantengono il loro significato originale.
Le importazioni remote rimangono soggette alle restrizioni di deployment descritte sopra.

`ownerAttestation` è esplicitamente `null`: la verifica del payload all'avvio non costituisce una ricevuta di avvio del process owner né una verifica continua della memoria in esecuzione. Un owner più vecchio può eseguire l'applicazione mentre la sua identità di avvio rimane non segnalata. L'SDK applicativo non può aggiungere capacità dell'owner non supportate.

Per uno script compilato standalone, chiama `verifyInstalledRuntime(new URL(import.meta.url))` prima di iniziare il lavoro. Questo verifica l'effettiva entry dello script; variabili d'ambiente, il Git HEAD di un checkout sorgente e la versione di un pacchetto non sono sostituti validi.
I DTO per browser possono usare `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` da `@omnitron-dev/omnitron/runtime/identity` senza importare API del filesystem o di processo. Il parsing valida i sei campi di identità; non ammette un artefatto né dimostra che un chiamante abbia fornito metadati veritieri.

Per un data collector, registra una sessione di ingestion con questo contesto prima di aprire uno stream esterno e preserva tale identità di sessione durante l'elaborazione a valle. Non rietichettare righe storiche o messaggi di un altro producer con il runtime dell'aggregatore corrente. Mantieni esplicite le evidenze storiche assenti.

### Pacchettizzare una release specifica di progetto {#package-a-project-specific-release}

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

`releaseFileHashes` rifiuta i symlink. Lo strumento di scrittura dell'archivio supporta inoltre link relativi interni per i grafi delle dipendenze, ordina le voci, preserva i bit di eseguibilità e rimuove i timestamp del filesystem. La creazione esclusiva protegge una release esistente quando due builder terminano contemporaneamente.

## Compilazione e ispezione {#build-and-inspect}

Registra il progetto ed esegui il commit del suo `pnpm-lock.yaml`. Il commit
selezionato del progetto determina il modo in cui il controller ottiene il framework.

- **Registry dei pacchetti.** Dichiara `@omnitron-dev/omnitron` in un importer del workspace.
  Il controller risolve la configurazione del registry del progetto, confronta gli
  archivi originali con i digest SHA-512 del lockfile, verifica il loro commit
  sorgente comune e controlla i file dei pacchetti installati. Un checkout parallelo
  di Omnitron non è necessario. Gli archivi devono contenere un `gitHead` completo;
  i pacchetti più datati privi di questa informazione non possono stabilire il
  proprio commit del framework. Le credenziali del registry appartengono alla
  configurazione del package manager, non al manifest della release.
- **Archivi del framework tracciati in Git.** Un workspace può fissare in Git
  tarball locali del framework. Fornisci il commit sorgente esatto con `--omni-commit <sha>`.
  Il release builder compila in modo indipendente quel commit dalla sorgente
  selezionata, confronta i contenuti dei pacchetti con gli archivi, verifica i
  rispettivi digest SHA-512 nel lockfile e controlla i file dei pacchetti
  installati. Nessun provider di hosting o nome di branch è obbligatorio. Un
  manifest scritto dal progetto consumatore non può stabilire da solo l'origine
  del pacchetto.
- **Checkout collegato.** Per lo sviluppo del framework, punta i collegamenti del
  workspace a un singolo checkout di Omnitron. Il controller compila i pacchetti
  collegati a partire dal relativo clone pulito. Mescolare pacchetti del framework
  collegati e provenienti dal registry fa fallire la build.

### Leggere il risultato della build {#read-the-build-result}

Un manifest conservato indica che il pacchettamento è terminato, non che la
release abbia superato i controlli. CLI e Console interpretano gli stessi esiti
registrati per i gate e gli artefatti. `release build` esce con **0** solo quando
ogni controllo registrato è stato superato e nessun artefatto ha fallito, **1**
in caso di controllo o artefatto fallito, e **2** quando i controlli sono assenti
o incompleti (inclusi `--skip-gates`, timeout e controlli terminati forzatamente).
Un fallimento ha la precedenza sui controlli incompleti. I segnali e le eccezioni
di build precedenti mantengono i loro consueti codici di uscita diversi da zero.

La Console contrassegna una build non riuscita come fallita, mostra il motivo
specifico legato al gate o all'artefatto e conserva l'ID della release, il manifest,
i log e i singoli risultati a scopo diagnostico. Il superamento dei controlli di
build non autorizza il deployment: al momento della selezione della release vengono
comunque eseguiti i controlli di ammissione su destinazione, sorgente, runtime,
ruolo e ciclo di vita.

### Scegliere una sorgente SDK {#choose-an-sdk-source}

La posizione del repository e l'affidabilità sono aspetti separati. Omnitron usa
Git anziché l'API di un provider di hosting per ispezionare la cronologia dei
sorgenti. GitHub, GitLab, server privati, mirror e repository locali adottano lo
stesso contratto. Il repository del pacchetto ufficiale è un valore predefinito
fornito dai suoi metadati, non un requisito della piattaforma.

Mantieni i valori predefiniti del progetto accanto ai gate di release esistenti
nel `package.json` del workspace:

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

`repository` seleziona l'effettiva sorgente dell'SDK. `ref` è facoltativo: un
`refs/heads/...` completo richiede che il commit esatto appartenga a quel branch;
un `refs/tags/...` completo richiede che corrisponda a quel tag. Ometterlo non
implica `main`. La configurazione viene letta dal commit selezionato del progetto.
La selezione segue un ordine preciso: una sovrascrittura della build,
`omnitron.framework` tracciato nel commit, quindi i metadati del repository del
pacchetto del framework bloccato nel lockfile. I pacchetti legacy privi di metadati
del repository utilizzano il repository dichiarato dal pacchetto builder. Lo
sviluppo con checkout collegato usa il proprio checkout collegato, a meno che non
venga selezionata una sorgente esplicita. Una configurazione esplicita non valida
genera un errore anziché selezionare silenziosamente un'altra sorgente.

Una sovrascrittura intenzionale per singola build sostituisce tale selezione:

Tramite Console o RPC, la selezione di un altro repository SDK o la fornitura di
qualsiasi sovrascrittura d'ambiente non vuota richiede una sessione amministratore
attiva e un intento di audit durevole prima dell'avvio della build. Gli script dei
sorgenti e le impostazioni d'ambiente per Git, package manager o interpreti possono
eseguire codice come utente del sistema operativo del controller. L'audit registra
i nomi delle variabili d'ambiente, mai i loro valori. Un oggetto environment vuoto
non costituisce una sovrascrittura. Gli operatori possono comunque compilare i
progetti registrati usando le impostazioni della sorgente tracciate nel commit e
l'ambiente esistente del controller. La CLI locale opera con gli accessi esistenti
dell'utente di sistema che la invoca; la validazione dell'ambiente continua ad
applicarsi.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Le integrazioni e i form nel browser possono validare la stessa richiesta con la
funzione pura `parseFrameworkSource` di `@omnitron-dev/omnitron/release-source`.
Restituisce il contratto `FrameworkSource` e rifiuta campi sconosciuti, ref
ambigui e credenziali; non scarica codice né concede il permesso di eseguire la build.

La finestra di dialogo di build della Console espone le stesse opzioni sotto
**SDK source**. Le build ordinarie non richiedono campi aggiuntivi. CLI e Console
riportano il repository selezionato, il ref e il commit esatto nell'avanzamento
della build. Le sovrascritture vengono registrate insieme alla richiesta di build
e il manifest risultante conserva il repository risolto, il commit esatto e
l'eventuale ref richiesto. La Console disabilita le sovrascritture in assenza di
accesso amministratore attivo o quando un controller meno recente non ne segnala
il supporto; tali controller mantengono il comportamento precedente di selezione
della sorgente. Le credenziali devono rimanere nell'agente SSH o nel credential
helper di Git; gli URL contenenti password o token HTTP vengono rifiutati prima di
registrare la richiesta nei log.

I download dal registry utilizzano la configurazione, l'autenticazione e il client
HTTP propri di pnpm. Il workspace selezionato pulito fornisce `pnpm-workspace.yaml`
e `.npmrc`; la configurazione utente fornisce le credenziali, inclusi i comandi
`tokenHelper` riservati all'utente. I registry per scope, le opzioni TLS e quelle
proxy seguono la stessa precedenza della frozen install. La verifica del download
non esegue mai hook del ciclo di vita dei pacchetti o di `.pnpmfile`. I byte
compressi originali devono corrispondere allo SHA-512 registrato nel commit prima
che il loro contenuto possa stabilire l'identità del pacchetto.

Esegui il controller in un ambiente ordinario, privo di reindirizzamenti di
repository o oggetti Git come `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verifica dei
sorgenti rifiuta queste sovrascritture perché possono alterare quale repository
viene ispezionato. Il release executor eredita le chiavi dell'ambiente circostante.
Una richiesta interna al registry che richieda la rimozione di una chiave viene
rifiutata prima di avviare un worker; un ambiente parziale non viene trattato come
un ambiente di processo isolato. I credential helper di Git e la configurazione SSH
restano disponibili.

### Compilare da sorgenti locali {#build-from-local-sources}

Il checkout Git locale del progetto registrato fornisce il commit selezionato;
non è necessario un servizio di hosting del progetto raggiungibile per clonare
questi input locali. Usa esplicitamente un repository SDK locale quando il suo
commit è disponibile soltanto sulla macchina di build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Il builder crea comunque cloni puliti, esegue la frozen install e i gate
dichiarati, e verifica i contenuti degli archivi. Sono necessarie dipendenze già
preparate o un registry accessibile; scegliere Git locale non rende disponibili
i pacchetti mancanti. Per una build completamente offline, prepara prima tali
dipendenze ed eventuali fixture dei gate.

La pubblicazione dei sorgenti è un'osservazione distinta, rilevata in fase di
build. Un repository locale può essere un input di build valido senza essere
pubblicato in remoto. Un errore di rete o una discendenza non disponibile
risultano **non verificati**, non una prova che un commit non sia pubblicato. I
soli branch di tracking remoto in cache non bastano a dimostrare la pubblicazione.
La policy `release.requireOnRemote` dello stack decide se per il deployment sia
necessaria la conferma della pubblicazione remota. Quando è omessa o impostata su
`false`, la pubblicazione non è un prerequisito; una release deve comunque
soddisfare ogni altro requisito. Un valore esplicito `true` resta vincolante,
inclusi i producer importati. Le sovrascritture della sorgente non saltano i gate,
i controlli dei checksum o tale policy. Questi stati non indicano mai dove è in
esecuzione un'applicazione. L'utilizzo offline richiede inoltre che i sorgenti
selezionati, le dipendenze e i gate dichiarati siano disponibili in quell'ambiente.

Nella Console, **Releases → Built with** e il comando CLI `omnitron release show`
identificano la sorgente del framework e il numero di pacchetti. Usa `--json` nella
CLI per ispezionare le versioni npm e i digest di integrità registrati. Su uno
stack remoto, una release da registry richiede un execution owner verificato e un
target Node compatibile. Il relativo SDK dell'applicazione rimane l'esatto grafo
impacchettato identificato dal producer; non deve necessariamente condividere il
commit SDK dell'owner. Un aggiornamento del solo backend può lasciare alla guida
delle applicazioni un owner precedente.

L'ammissione della release ottiene le prove native tramite le stesse credenziali
SSH registrate, la verifica dell'host e l'endpoint privato Netron usati per
l'installazione. Non deduce la compatibilità dalla versione pubblica del demone né
richiede che un'applicazione usi l'SDK del controller. L'attuale probe remota per
managed-owner supporta installazioni Linux systemd; l'installazione locale verifica
l'owner residente e l'eseguibile nativo sull'host locale. Una modifica dell'owner
o della concessione del controller invalida la prova. Un owner non disponibile, un
target incompleto o un demone accoppiato producono un rifiuto prima di qualsiasi
migrazione o riavvio dell'applicazione. Risolvi la condizione indicata e ripeti il
controllo della release; modificare un timestamp di build non stabilisce la
compatibilità.

Fissa `--project-commit` per riprodurre una build. Per le sorgenti collegate,
`--omni-commit` seleziona una revisione. Per i pacchetti da registry controlla il
commit esatto già fissato dai relativi archivi.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` include il bundle statico per l'ambiente gateway di quello stack.
Il deployment conserva le directory di build montate dai gateway in esecuzione e
fermi, inclusi i gateway più datati che montano direttamente una build. Un
collegamento `current-<project>-<stack>` mancante non identifica un'altra build:
il mount originale rimane protetto dalla pulizia della retention. Le schede del
browser già aperte mantengono l'accesso ai propri asset con hash del contenuto
quando viene pubblicata una build più recente.

`--keep-source` conserva i clone della build dopo il successo. `--skip-gates`
registra i gate come non eseguiti; non produce una release verificata idonea a
uno stack che richiede tali gate.

Per eseguire i controlli esistenti del workspace come gate di release, dichiara i
nomi dei relativi script nel `package.json` del workspace. Ad esempio, imposta
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
quando entrambi gli script esistono. Ciascuno viene eseguito tramite `pnpm run` in
ordine, con una scadenza per singolo gate (`1..1440` minuti interi; i gate non
elencati usano il valore predefinito di `120` minuti e ogni `GateOutcome` registra
`timeoutMs`). Nomi di gate sconosciuti o timeout fuori intervallo fanno fallire sia
l'anteprima sia la build, e il builder riverifica la policy dei gate fissata in Git
e i corpi degli script prima di ogni gate. Uno script fallito o interrotto lascia
ogni gate successivo contrassegnato come `not-run`. Usa una sola definizione di
gate per workspace. Un progetto che fornisce sia questo elenco (o
`gateTimeoutMinutes`) sia `scripts/gates.mjs` non supera la validazione.

Leggi i risultati dei gate e l'elenco degli artefatti prima del deployment. Il
manifest descrive che cosa è stato compilato; la traccia di audit del demone
descrive quale release ha adottato uno stack.

## Comprendere cosa è compilato e cosa è in esecuzione {#understand-what-is-built-and-what-is-running}

Un progetto possiede più stack. Un rilascio è una build archiviata che può essere
distribuita su diversi stack; compilarla o scaricarla non avvia alcuna applicazione.
Mantieni separate queste osservazioni:

| Evidenza | Cosa stabilisce |
| --- | --- |
| Manifesto del rilascio | Commit sorgente, gate di build e artefatti pacchettizzati |
| Inventario attuale dello stack | Stato osservato dei processi, conteggio delle applicazioni e raggiungibilità dei nodi |
| Ultimo deployment registrato | L'ultimo record di audit `stack.start` per quello stack |
| Attestazione | Cosa hanno misurato i probe, su quale stack e in quale momento |
| Snapshot di pubblicazione Git | Il risultato registrato della pubblicazione del sorgente al momento della build; le nuove build interrogano l'origin dichiarato |

In Console, seleziona il progetto e apri **Rilasci**. **Stato del deployment** elenca
i relativi stack, il posizionamento, il numero di applicazioni in esecuzione/configurate e
l'ultimo deployment registrato. La stessa vista compare nei dettagli del rilascio e dello
stack. I collegamenti a stack e rilasci mettono in relazione queste viste. L'elenco degli
artefatti conteggia lo spazio di archiviazione sul controller, all'interno del filtro del
progetto selezionato. Non è un conteggio dei deployment attivi.
**Carico elevato dell'host** segnala che la media di carico a cinque minuti di un host di
build superava il numero dei suoi core CPU al termine dei controlli; i risultati dei gate
restano separati.

Ad esempio, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrivono due
stack configurati con il solo stack remoto in esecuzione. Un rilascio storico accanto a
`test` non dimostra che quei processi utilizzino ancora quella build dopo aggiornamenti
successivi. Gli owner aggiornati segnalano ricevute di avvio verificate: l'ID del rilascio,
lo SHA-256 del manifesto originale, lo SHA-256 dell'artefatto, l'ID di avvio e l'ora
della verifica viaggiano insieme a ciascuna osservazione di processo. Console mostra
**Rilascio all'avvio verificato** solo quando ogni applicazione osservata in esecuzione
dispone di un'evidenza di avvio completa e coerente. Peer mancanti, owner legacy, manifesti
in conflitto e rilasci misti restano espliciti. Una ricevuta identifica l'artefatto ammesso
all'avvio; non ispeziona continuamente il codice già caricato in memoria. Non dedurre mai
l'identità di avvio dall'ultimo record di audit, dal nome di una directory o da un
marcatore della cache di build. Un nodo irraggiungibile o una richiesta di inventario
fallita rimane sconosciuto, non arrestato o vuoto. Le ricevute di avvio si fidano del nodo,
del relativo process owner e del filesystem locale; non sono attestazioni remote firmate
contro un host compromesso o un altro processo con gli stessi privilegi utente del sistema
operativo.

L'owner segnala inoltre la `generation` attuale dell'applicazione, indipendentemente dal
`launchId` della sua ricevuta. Il lettore condiviso richiede che questi valori corrispondano
quando l'owner fornisce una generazione. Questo copre thread worker, pool di processi e
applicazioni solo-worker prive di un singolo PID principale; `pid: null` non significa che
tale applicazione si sia arrestata. La sostituzione di un processo figlio invalida la
ricevuta corrente. Per le applicazioni installate, la sostituzione automatica ripete la
verifica originale dell'eseguibile e dell'ambiente del loader prima di avviare il processo.
Una volta stabilizzata la composizione dei membri, l'owner controlla nuovamente il rilascio
installato e conferma solo gli esatti processi figli del supervisor e worker del pool
attivi osservati durante l'intero controllo. Un file modificato, un'ammissione fallita, un
worker mancante o un arresto concorrente mantengono esplicitamente il motivo come
**non segnalato**. Il normale riciclo dei worker può quindi ottenere nuovamente una ricevuta
verificata senza riavviare l'intera applicazione. Un ridimensionamento completato solo in
parte può confermare i membri effettivi; la readiness e il numero di worker richiesto
rimangono osservazioni separate.

Una generazione obsoleta o malformata non può essere recuperata tramite un PID positivo.
Gli owner meno recenti privi di generazione mantengono la lettura basata sul PID; le
applicazioni prive di un PID principale restano **non segnalate** finché un owner
aggiornato non può osservarne l'avvio. Un aggiornamento del solo backend non può inventare
questa evidenza mancante. Per gli stack distribuiti, ogni replica fisica porta con sé la
propria generazione e ricevuta; una riga aggregata non sostituisce mai una replica non
disponibile.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Questo comando in sola lettura utilizza lo stesso modello di Console. Il codice di uscita
`0` indica che le osservazioni disponibili risolvono il report; `2` indica un'evidenza
incompleta, incluso un rilascio attuale non segnalato oppure cronologia/inventario non
disponibili; `1` indica un errore del comando. L'output JSON separa `inventory`, `history`
e `runningRelease` per ciascuno stack. Il formato JSON meno recente di `list` e `show`
mantiene `deployedOn` per compatibilità e ne identifica il significato con
`deploymentEvidence: "audit-history"`.

Quando l'evidenza di avvio è mancante o un'installazione potrebbe essere cambiata, usa
**Ispeziona i file installati** nella riga Stato del deployment dello stack, oppure
`--inspect-installed` nella CLI. Si tratta di un'operazione esplicita in sola lettura
disponibile ai viewer; non viene mai eseguita durante il polling dello stato e non riavvia
mai le applicazioni. Il nodo vincola la propria lettura a osservazioni recenti dell'owner
relative a processo, ora di avvio ed entry point, quindi calcola l'hash degli archivi
conservati e del bootstrap corrente. Il controller confronta lo SHA-256 **e il numero di
byte** dell'archivio con ogni manifesto di progetto corrispondente.

Il risultato separa un rilascio di base conservato dalle modifiche installate. Un bootstrap
modificato o una build del framework segnalata diversa risulta **modificato**. Gli
artefatti riutilizzati possono corrispondere a più rilasci: tutti i candidati restano
visibili come ambigui. Sulle installazioni congelate, `InstalledArtifactObservation` può
anche includere fino a due `retentionPins` (`{ releaseId, manifestSha256 }` provenienti
dalla ricevuta privata v2, azzerati in caso di `changed-during-inspection`) esclusivamente
come suggerimenti positivi di conservazione — mai come prova del codice caricato e mai
come autorizzazione a eliminare i rilasci privi di pin. Un bootstrap corrispondente
rappresenta solo una verifica parziale dell'installazione; altri file e la memoria caricata
non sono stati verificati. Le osservazioni su disco non creano mai ricevute di avvio.
Archivi mancanti, backend di nodo non supportati, timestamp di build non disponibili, errori
del catalogo e modifiche avvenute durante l'ispezione restano espliciti, anziché produrre
una falsa corrispondenza. L'output JSON aggiunge una raccolta `installed` separata senza
modificare `runningRelease`; anche modifiche, ambiguità o ispezioni incomplete terminano con
codice di uscita `2`.

L'ispezione è limitata: una scansione per nodo, al massimo 32 handle di applicazione, otto
archivi per installazione, 512 MiB per archivio e 2 GiB di input di archivi per nodo. I
sottoprocessi di archivio hanno una scadenza di dieci secondi e output limitato; il lavoro
su disco del nodo ha una scadenza di 45 secondi. Uno stack ispeziona al massimo 16 nodi con
quattro richieste simultanee e segnala gli eventuali nodi esclusi dal budget temporale.
Installazioni più grandi o sorgenti mancanti richiedono un'indagine di integrità separata.
Dal viewer non vengono accettati percorsi di file, variabili d'ambiente o contenuti di
archivi.

L'etichetta neutra **Cronologia: test** indica un deployment registrato. **Git:
pubblicazione registrata** indica che il manifesto ha registrato un risultato positivo di
pubblicazione del sorgente. **Git: sorgente non pubblicato** indica che ha registrato un
risultato negativo, incluso un sorgente esplicitamente locale. **Git: non verificato**
indica che il builder non è riuscito a stabilire la pubblicazione. Queste etichette
descrivono l'evidenza del sorgente, non l'esecuzione su localhost, lo stato di caricamento
nell'artifact store o la disponibilità attuale di un server Git.

Le nuove build interrogano i branch e i tag attuali dell'origin dichiarato. I riferimenti
remoti in cache da soli non possono stabilire la pubblicazione. I manifesti più vecchi
conservano l'osservazione più debole di tracciamento remoto effettuata dal rispettivo
builder; l'aggiornamento di Console non rafforza né riscrive tali ricevute. Ricompila per
ottenere la nuova osservazione. La policy di stack `requireOnRemote` esistente continua a
valutare il risultato registrato in modo che un aggiornamento non invalidi silenziosamente
i rilasci fissati o il rollback.

Le configurazioni importate mantengono il proprio namespace di runtime. Lo stato del
deployment associa quel namespace al progetto/stack canonico e sceglie il record più
recente. Record in conflitto o timestamp non validi restano un'incertezza esplicita; non è
necessaria alcuna registrazione aggiuntiva del progetto.

L'entry point compatibile con il browser `@omnitron-dev/omnitron/release-reading` esporta
`isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication`
per altri client. Compone le API di stack e di audit esistenti senza effettuare
provisioning, avvii, arresti o deployment di alcun tipo; `preparationFromRun` e
`deploymentConfirmed` rifiutano le esecuzioni di emissione o deployment i cui passaggi
segnalano `remoteOutcome === 'unconfirmed'`.

## Identità delle dipendenze {#dependency-identity}

Per lo sviluppo locale dell'SDK, esegui `omnitron sdk init` per installare o aggiornare
l'hook pnpm gestito. Gli override relativi `file:` e `link:` vengono risolti dal workspace
consumatore nel profilo di sviluppo, incluse le dipendenze transitive. Usa
`omnitron sdk registry` per i pacchetti pubblicati oppure `omnitron sdk vendored` per gli
archivi committati.

Il bundle locale trasporta i pacchetti del workspace e gli override locali di archivi
`file:`. Chiede a pnpm gli override effettivi, convalida il nome del pacchetto di ciascun
archivio e ne registra versione e SHA-256 in `BUNDLE.json`. La destinazione installa quegli
stessi byte. Un archivio mancante o un archivio esterno al proprio workspace sorgente fa
fallire la build anziché selezionare silenziosamente il pacchetto pubblicato. La copia viene
verificata nuovamente prima del completamento del bundle; la modifica di un archivio durante
il pacchettizzamento fa fallire la build. Anche i contenuti dell'archivio, la
configurazione di risoluzione e i lockfile partecipano alla cache di build
dell'applicazione, incluse le sostituzioni con la stessa versione.

Le dipendenze dirette e le dipendenze opzionali utilizzano lo stesso override dei
consumatori transitivi. Anche gli override di versione del registro vengono mantenuti. I
binari specifici della piattaforma vengono installati sulla destinazione; un albero
`node_modules` di macOS non viene mai copiato su Linux. Dopo aver pubblicato una dipendenza
su npm, aggiorna la relativa versione e il lockfile, rimuovi il suo override di archivio
locale e verifica un'installazione pulita prima del deployment.

### Verificare una dipendenza dal registro {#promoting-a-dependency-from-npm}

Per un rilascio coordinato di Xec o Kysera, confronta ciascuna versione esatta con lo
SHA-512 salvato dall'autore della pubblicazione. Un caricamento accettato, un tag di
distribuzione e un tarball scaricabile possono diventare visibili in momenti diversi.
Scarica per nome del pacchetto e versione esatta da una cache pulita per esercitare lo
stesso indice di un'installazione. Se questa lettura restituisce `ETARGET` dopo che npm ha
accettato il caricamento, conserva la ricevuta originale e riprova la lettura man mano che
l'indice del registro si aggiorna.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Confronta lo SHA-512 dei byte scaricati sia con l'integrità del registro sia con la
ricevuta di preparazione (Omnitron 0.4.51 fissa Xec `0.13.11` e Kysera `0.10.8`). Una
volta che l'intero batch corrisponde, aggiorna insieme i manifesti e il lockfile. Mantieni
qualsiasi eccezione alla durata minima del rilascio limitata a una versione esatta e
verificata del pacchetto. Esegui due build da checkout puliti separati con lo stesso
eseguibile Node, la stessa versione di pnpm e lo stesso target. Confronta il runtime, gli
archivi dell'applicazione e gli asset statici, quindi testa l'ammissione degli archivi
risultanti rispetto al runtime di destinazione. Le registrazioni dei rilasci attivi
continuano a fare riferimento ai loro digest originali.

### Seguire un trasferimento remoto {#following-a-remote-transfer}

Apri **Deployment** nel workspace del progetto oppure esegui
`omnitron --json stack progress <project> [stack]`. Ogni avvio remoto di stack assegna un
unico ID operazione al provisioning e alla consegna sui relativi nodi. Espandi **Dettagli
del trasferimento** per copiare tale ID, il timestamp o il rilascio selezionato. Due stack
che condividono un host e un nome di applicazione hanno osservazioni separate. L'ultimo
report per ciascuno stack, nodo e applicazione viene conservato nella memoria del
controller. Un controller precedente può fornire report privi dell'identità del workspace.
Console mantiene tali report dietro un controllo esplicito. Usa **Audit** per gli avvii
registrati e **Rilasci** per l'evidenza di quale artefatto abbia caricato un processo.

## Validare i checkout sorgente collegati {#validate-linked-source-checkouts}

Le applicazioni in sviluppo possono condividere un checkout Omnitron fratello. Il builder delle release riproduce quel layout relativo tramite cloni puliti di commit fissati. Gli strumenti dell'applicazione possono utilizzare la stessa validazione attraverso l'entry point solo Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Il pianificatore rifiuta più radici sorgente esterne, target esterni al workspace e layout che escono dalla directory di build isolata. Gli strumenti devono inoltre verificare che i collegamenti installati e i manifest dei pacchetti esistano. Le dipendenze pubblicate non richiedono alcun layout con checkout fratello. Non sostituire questa validazione con un conteggio consentito di collegamenti: l'aggiunta di un modulo del framework non modifica la riproducibilità di un layout.

Quando si verifica un lockfile predecessore con patch durante una prima transizione a un registry con scope, `@omnitron-dev/omnitron/source-layout` esporta anche `previousPrismLayout(lockfile, selector, digest)` (che richiede un selettore esatto `'@omnitron-dev/prism@<semver>'` e un digest SHA-256 esadecimale a 64 caratteri corrispondente a `patchedDependencies` del lockfile e a `patch_hash` di ogni snapshot di Prism). `readReleaseGraph` e `readFrameworkLayout` continuano a rifiutare tutte le patch locali `@omnitron-dev/*` sulle release candidate.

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

## Verificare il sistema distribuito {#verify-the-deployed-system}

Un'attestazione registra ciò che le probe hanno misurato riguardo a una release su uno stack nominato. Il solo successo della build non dimostra che l'applicazione distribuita funzioni.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara le probe proprie della release sul nodo dello stack e le esegue sotto il relativo lease di distribuzione. Il progetto fornisce la propria implementazione delle probe. Il daemon registra i risultati e la provenienza dei sorgenti delle probe.

Per inviare invece un risultato già raccolto:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Usa una sola modalità di input: `--on-node` oppure `--from`. Il daemon verifica la freschezza dell'attestazione rispetto alla cronologia delle distribuzioni. Un fallimento registrato di una probe rimane un fallimento; memorizzare il risultato non lo trasforma in un gate superato.

## Spostare una release tra macchine {#move-a-release-between-machines}

Configura `releaseStore` nella configurazione del daemon e conserva la relativa credenziale nel vault. I comandi di trasferimento utilizzano l'archivio degli artefatti:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull verifica la release ricevuta prima di renderla disponibile localmente. `--root <dir>` modifica la directory radice locale delle release. `push --repair` riscrive gli oggetti quando un archivio risulta danneggiato; è un'operazione di riparazione esplicita.

### S3 privato su un nodo di build {#private-s3-on-a-build-node}

Un singolo bucket S3 può servire builder su macchine diverse. Usa il suo endpoint HTTPS quando i builder possono raggiungerlo direttamente. Per un servizio MinIO associato all'interfaccia di loopback, configura il builder sull'host di archiviazione con il suo endpoint locale. Sugli altri builder, aggiungi una rotta SSH verso lo stesso bucket nella configurazione del daemon. Omnitron utilizza Xec per aprire un socket di inoltro privato per ciascun trasferimento. La CLI, i job di build e la Console usano la stessa configurazione.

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

L'account di servizio SSH necessita solo dell'inoltro locale verso l'indirizzo di loopback numerico e la porta dichiarati. Limita la sua chiave a tale destinazione. Mantieni disabilitati sessioni shell, inoltro dell'agent, PTY e inoltro remoto. Una chiave privata cifrata può indicare una voce del vault in `ssh.passphrase`. Prima di abilitare la rotta, verifica l'impronta del server SSH tramite la registrazione del nodo o un altro canale attendibile. La chiave S3 controlla l'accesso in modo indipendente. Limita un writer agli oggetti del proprio progetto e concedi ai reader solo l'accesso necessario per recuperare le release verificate.

Esegui `omnitron release preflight` oppure apri **Releases → Build a release** per visualizzare la destinazione configurata. Questa ispezione legge la configurazione. Conferma l'effettiva consegna pubblicando una release verificata, eseguendone il pull su un altro host e confrontando l'SHA-256 dell'indice. Una rotta SSH chiusa interrompe il trasferimento. Ripetendo l'operazione viene verificato l'indice S3. Gli endpoint di loopback su macchine diverse si rivolgono a servizi distinti a meno che la rotta non sia configurata. Aggiorna tutti i client partecipanti prima di introdurre la configurazione SSH opzionale o scrivere indici in formato 2 in un bucket condiviso.

Per un archivio condiviso, emetti credenziali di scrittura indipendenti per il prefisso di ciascun progetto e credenziali di sola lettura per i suoi consumer. Concedi ai writer operazioni PUT condizionali e GET sugli oggetti del proprio progetto. Mantieni l'identità amministrativa sull'host di archiviazione. Valida l'accesso con una release sintetica prima di assegnare un profilo operativo. Un reader non deve poter scrivere, un builder non deve poter scrivere nel prefisso di un altro progetto e una GET anonima di un indice noto deve fallire. Confronta il digest effettivo dell'indice e i byte dell'archivio dopo un pull su ciascun host partecipante e dopo un trasferimento interrotto.

Un account OpenSSH dedicato al solo inoltro può usare `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Disabilita per questo account l'inoltro di socket Unix e inverso, l'inoltro dell'agent, X11 e l'allocazione di PTY. Emetti una chiave separata per ogni nodo e rendi le chiavi pubbliche autorizzate leggibili dall'account. Verifica la policy effettiva con `sshd -T -C` e testa sia una destinazione consentita che una rifiutata. Conserva le credenziali SSH e le credenziali S3 nei rispettivi vault dei nodi.

Verifica il supporto di sicurezza del server S3 oltre alla sua compatibilità con le scritture condizionali. L'immagine archiviata di MinIO Community di settembre 2025 accetta scritture contraffatte con trailer non firmato nelle condizioni documentate nell'avviso del fornitore. Un bucket isolato e una rete privata non verificano la firma di una richiesta. [Avviso di sicurezza MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservare gli artefatti recuperabili {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Senza `--yes`, prune segnala ciò che rimuoverebbe. Tramite RPC (`OmnitronRelease.prune`) e nella Console in **Releases → Prune**, l'eliminazione richiede il digest `review` esadecimale di 64 caratteri restituito dall'anteprima (il vecchio parametro `apply: true` viene rifiutato) e supporta l'ambito per progetto. Il pruning applicato protegge le release indicate dai record di distribuzione più recenti e dalle selezioni attive dello stack (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ed evidenze di worker o consumer). Se tale cronologia non è disponibile o una release registrata è priva di identità, il normale pruning applicato viene rifiutato. Questa protezione non attesta l'identità corrente del processo; conserva esplicitamente gli artefatti di ripristino e indaga sulle distribuzioni fuori banda prima di procedere all'eliminazione.

Conservare un artefatto è solo una parte del ripristino. Un'applicazione precedente deve comunque essere compatibile con lo schema attuale. Vedi [Idoneità alla produzione](../deployment/production-readiness.md).

### Ritiro degli archivi post-conferma {#post-confirmation-archive-retirement}

Nell'archivio delle release privato del daemon predefinito sul controller (saltato ogniqualvolta `OMNITRON_RELEASES_DIR` è impostato, ci sono build in esecuzione o in coda, l'audit non è disponibile, oppure uno stack presenta operazioni non terminate, evidenze di posizionamento incomplete o release applicative non confermate), una nuova distribuzione confermata o un passaggio di consegne ritira automaticamente gli archivi applicativi obsoleti non referenziati:

- **Insiemi protetti:** conserva le 5 build complete più recenti per progetto fisico (identità `project` + `omni`), le selezioni attive dello stack, le conferme di avvio, i target di distribuzione attivi e le release di rollback, le release di worker/consumer, le catene di producer importate, i checkout con `src/` e i trasferimenti `files:job:*` attivi.
- **Rilascio del grant consumato:** rilascia un grant di pubblicazione Files consumato solo dopo aver percorso a ritroso una catena ininterrotta di distribuzioni confermate per almeno due sostituzioni confermate (`depth >= 2`, preservando il rollback) e aver verificato il singolo job di trasferimento completato rispetto all'inode fisico della directory della release.
- **Distacco atomico e recupero sui destinatari:** sotto il lock di scrittura SQLite, ricontrolla la proprietà, rinomina atomicamente `<release>/artifacts` in `<release>/.retired-artifacts` ed esegue l'unlink solo sugli archivi `.tar.gz` verificati (isolando gli archivi danneggiati o incompleti anziché cancellare byte non verificati). La directory della release, i percorsi del gateway `statics/`, `manifest.json` e i log di preparazione rimangono intatti, gli alberi di installazione dei worker restano invariati, le release ritirate scompaiono dagli elenchi distribuibili (`loadRelease` rifiuta con `'The release archives have been retired'`) e l'esito viene registrato nell'audit come `release.retention.archived` o `release.retention.deferred`. Dopo che la promozione confermata del controller ha ritirato localmente un archivio obsoleto, il controller notifica anche gli slave riceventi inattivi tramite `OmnitronFileNode.confirmArchiveRetirement` (quando `OMNITRON_RELEASES_DIR` non è impostato) per distaccare e rimuovere in sicurezza gli archivi di release obsoleti verificati e gli alberi di installazione comprovatamente fermi tramite attraversamenti di descrittori `O_NOFOLLOW` (registrando nell'audit `release.retention.recipient-archived` o `release.retention.recipient-deferred`), riesaminando fino a 4 pulizie differite più vecchie sui destinatari ai successivi avvii confermati.

## Integrazione degli strumenti di progetto {#project-tool-integration}

Le probe specifiche dell'applicazione e gli strumenti per gli account appartengono al repository dell'applicazione. Omnitron fornisce il trasporto sui nodi, il coordinamento delle distribuzioni e gli indirizzi dei container.

L'ambiente dei container utilizza `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. Il namespace deriva dal nome del progetto registrato, convertito in maiuscolo con la punteggiatura sostituita da underscore. I valori utilizzano l'effettivo prefisso dei container dello stack. Un progetto denominato `sample` riceve quindi `SAMPLE_PG_CONTAINER`, anche se i suoi container utilizzano un prefisso personalizzato.

Questo contratto consente a un'applicazione privata di rimanere un banco di prova per l'integrazione senza rendere la sua identità parte del framework.

Gli strumenti TypeScript lato operatore possono importare `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e `StackInfrastructureManager` da `@omnitron-dev/omnitron/operations`. Questo è un entry point server/CLI: tienilo fuori dai bundle per il browser e lascia che il daemon conservi le credenziali di trasporto nel proprio vault. La CLI standard e le pipeline della Console rimangono l'interfaccia per eseguire e tracciare le distribuzioni.

### Verificare una ricevuta di distribuzione {#deployment-target}

Una Pipeline può terminare con successo dopo aver preparato una build. Per stabilire se abbia anche attivato l'applicazione prevista, controlla separatamente il target salvato e la ricevuta di esecuzione. Gli helper in `@omnitron-dev/omnitron/deployment-target` rispondono a tre domande.

| Domanda | Verifica |
| --- | --- |
| È questa la rotta prevista? | `registeredDeploymentTarget` legge `OMNITRON_DEPLOYMENT_TARGET` da un singolo passaggio Xec incondizionato senza tentativi ripetuti né dipendenze. Il target associa progetto, stack, ID del nodo, commit dell'operatore, revisione e digest dell'artefatto. Il nodo deve corrispondere al passaggio. |
| Questa era la richiesta revisionata? | `matchesDeploymentRequest` confronta gli ID dell'esecuzione e della Pipeline, la revisione attesa della definizione, il target e il digest di revisione opzionale. Un'esecuzione parametrizzata non può qualificarsi. |
| Ha segnalato l'attivazione? | `deploymentConfirmed` richiede il successo dell'esecuzione e del singolo passaggio Xec, codice di uscita zero e una riga JSON finale contenente solo `status: "confirmed"` e il `deployment` corrispondente. |

Usa `checkedDeploymentCatalog` sui primi due risultati della ricerca con ambito. Rifiuta le righe non correlate provenienti da controller più vecchi che ignorano l'ambito. Una rotta salvata non conferisce alcuna autorità. Per lo stato corrente del processo, segui [la release in esecuzione](#understand-what-is-built-and-what-is-running).

## Riferimento dei comandi {#command-reference}

| Comando | Scopo |
| --- | --- |
| `omnitron release build <project>` | Compila i commit fissati del progetto e del runtime |
| `omnitron release list` | Elenca gli artefatti del controller e la cronologia delle distribuzioni registrata |
| `omnitron release status <project>` | Osserva il posizionamento dello stack, lo stato del processo e la cronologia delle distribuzioni separata |
| `omnitron release show <id>` | Ispeziona commit, gate e artefatti |
| `omnitron release attest <id>` | Registra i risultati delle probe per uno stack |
| `omnitron release push <id>` | Carica nell'archivio degli artefatti configurato |
| `omnitron release pull <id>` | Scarica e verifica una release archiviata |
| `omnitron release prune` | Visualizza in anteprima o applica la conservazione |

Usa `--help` su un comando per visualizzare l'elenco completo delle sue opzioni.

## Preparare senza danneggiare la release in esecuzione {#prepare-without-damaging-the-running-release}

L'installazione remota delle applicazioni utilizza una directory separata, identificata dalla versione del pacchetto e dal digest dell'artefatto. La reinstallazione di una versione del pacchetto non cancella la directory attualmente in esecuzione. La riapertura di una pubblicazione remota già preparata riutilizza i percorsi applicativi registrati (sia `directory`/`treeSha256` principali sia `requestDirectory`/`requestTreeSha256` di handoff gestito, oltre a `installationDigest`) e convalida l'intera mappa di directory, account e coppie **prima** di estrarre o toccare qualsiasi applicazione — rifiutando qualsiasi coppia modificata o discrepanza di directory invece di allocare ulteriori directory di collisione UUID. Un trasferimento, una convalida dell'archivio o una verifica della destinazione non riusciti lasciano intatti i file dell'applicazione esistenti. Le release verificate non installano mai pacchetti all'arrivo. Il percorso esplicito per il bundle di sviluppo legacy dispone di controlli di installazione e di engine separati; non costituisce un fallback per una release verificata respinta.

La ricevuta di installazione registra l'SDK e il payload invariati dell'applicazione, le identità del produttore e del consumatore, il target di esecuzione esatto e il binding fisico dell'owner. Il riutilizzo della ricevuta di un altro owner viene rifiutato anche quando i byte del relativo SDK coincidono. La preparazione non valuta alcun modulo dell'applicazione. Una voce installata deve superare il controllo della ricevuta prima dell'introspezione di bootstrap o dell'esecuzione di script; una ricevuta mancante o modificata non può trasformarla silenziosamente in un'app di sviluppo.

Per ogni nodo, tutti gli artefatti selezionati devono essere installati e migrati con successo prima di pubblicare le nuove definizioni di avvio. Se una preparazione fallisce, nessun candidato su quel nodo viene attivato. Eventuali migrazioni precedenti riuscite potrebbero aver già eseguito il commit: non si tratta di una transazione distribuita sui database delle applicazioni. Utilizzate modifiche di schema retrocompatibili e backup del database verificati.

La pubblicazione preserva le definizioni delle applicazioni esterne al deployment selezionato, aggiorna i percorsi di release del contratto esplicito di aggiornamento dell'host mantenendone gli hook e scrive i file privati di avvio tramite sostituzione atomica dei file. Uno snapshot privato di registrazione sul nodo supporta il ripristino della configurazione precedente dopo un errore di pubblicazione o registrazione. Una pubblicazione multi-file può essere interrotta; il controllo preflight di aggiornamento dell'host rifiuta una configurazione incoerente. Il ripristino della configurazione non dimostra di per sé che sia stato eseguito il rollback dei processi in esecuzione; ispezionate lo stato di salute delle applicazioni e l'esito del deployment.

### Compilare in anticipo rispetto al checkout in esecuzione {#published-source}

Supponiamo che un checkout registrato pulito debba rimanere alla revisione A mentre il suo branch pubblicato è pronto per la revisione B. Per una singola operazione `xec update stack-auto`, inserite un oggetto `publishedSource` sotto `builder` in una policy privata separata. Accetta esattamente tre campi.

| Campo | Evidenza richiesta |
| --- | --- |
| `localCommit` | SHA completo di A. Il branch in checkout, il relativo ref del branch locale e HEAD devono coincidere. |
| `commit` | SHA completo di B, un commit distinto discendente da A. Il ref locale di tracking remoto e il branch annunciato dal repository remoto devono entrambi puntare a B. |
| `remoteSha256` | SHA-256 in minuscolo dell'URL di fetch approvato, senza newline finale. Il remoto deve avere un solo URL di fetch e un URL di push identico. |

L'issuer compila uno snapshot pulito dal ref di tracking verificato, lasciando intatti il checkout registrato e le relative dipendenze. Qualsiasi modifica a una delle due revisioni o al remoto prima dell'invio blocca l'aggiornamento. Mantenete la stessa policy per revisione, preparazione, attivazione e riconciliazione dopo una risposta persa. Una successiva modifica al branch non può dirvi se un'operazione già inviata sia stata eseguita. Ispezionate la relativa ricevuta prima di prendere un'altra decisione.

Questa modalità esclude `--watch`. Omettete `publishedSource` per seguire il branch locale. Per un handoff del backend, verificate separatamente eventuali [ricevute storiche dei mount](./backend-handoff.md#historical-mounts).

### Test selettivi, build su issuer e bundle offline {#selective-tests-and-issuer-builds}

- **Anteprima ed esecuzione selettiva dei test:** visualizzate in anteprima quali gate di test eseguirebbe una build a una revisione fissata prima di avviarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passando il `--test-scope <digest>` restituito si vincola la build esattamente a quella selezione; tenete presente che i cloni shallow privi della cronologia di `--test-base` non possono dimostrare un insieme di elementi interessati). I progetti che implementano gate selettivi espongono
  `scripts/gates.mjs --only=...`. Gli stack che importano artefatti di produttori possono inoltre imporre `release.requiredProducerGates` in `StackReleaseRequirements`.
- **Build su issuer e bundle offline del registry:** delegate la compilazione della release a un nodo issuer registrato con `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (convalidando `--run-id` prima di risolvere le baseline dei test, svuotando l'intero stream stdout prima di convalidare le ricevute di build dell'issuer e trattenendo `releaseBuild` ogniqualvolta un passaggio remoto termina con `remoteOutcome === 'unconfirmed'`;
  oppure ispezionate il piano di build con `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Per build su issuer Linux x64 prive di accesso diretto al registry, fornite un mirror offline verificato tramite `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifica di sottoalberi web offline e `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica sia `subtree: { directory, manifestSha256, artifactSha256 }`
  per le build web statiche sia `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) per gli artefatti nativi.
- **Adozione di SDK in vendoring e preparazione al rollback:** eseguite il vendoring di una revisione pulita di Omnitron con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  e adottatela tramite `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Prima di passare uno stack consumatore a una nuova release SDK del registry, preparate il relativo snapshot di rollback con
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  quindi ispezionate il token preparato risultante con
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` e `--check` si escludono a vicenda, e `--previous` richiede `--registry-artifacts`).

### Pool immutabili di asset statici {#immutable-static-asset-pools}

Per prevenire errori `ChunkLoadError` quando gli utenti mantengono schede aperte tra un deployment frontend e l'altro, conservate gli asset con hash precedenti nel pool immutabile di asset dell'host in `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Ogni richiesta dichiara l'owner `(project, stack, app)` e un manifest SHA-256 dell'intera directory. La pubblicazione rifiuta collisioni di URL con byte differenti, registra un manifest pendente durevole per il ripristino da crash e restituisce risposte `404` autentiche con `Cache-Control: no-store` per gli asset assenti (mai un fallback HTML da SPA). Gli script di deployment lato server possono utilizzare `RemoteDeployer.carryPreviousBuildForward` (con ambito sull'owner), `immutableAssetsRoot(owner)`, `publishLocalAssets` e `verifyLocalAssets` (`LocalAssetProof`) da `@omnitron-dev/omnitron/operations`.

### Preparare un gateway mentre il vecchio sito serve il traffico {#prepare-gateway}

Per un gateway diretto, richiedete lo staging durante la **prima** consegna dei file. Da un checkout del controller compilato con una policy applicativa revisionata, fermatevi alla preparazione per ispezionare il risultato prima di effettuare il passaggio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparazione verifica l'albero candidato mentre il sito originale rimane attivo. Una preparazione esistente mantiene i propri input originali. All'attivazione, la transizione `preserve` controlla l'infrastruttura in esecuzione e gli alberi sorgente e di destinazione revisionati. Anche un ripristino controlla la generazione selezionata.

Se la release modifica un modulo OpenResty esistente, entrambi i peer devono supportare `--stage-gateway-lua`. Includetelo insieme a `--stage-direct-gateway` nella prima preparazione. Nell'albero montato può cambiare un solo file regolare `lua/<name>.lua` con permessi `0644`. La directory deve rimanere montata in sola lettura nello stesso container gateway.

Durante l'arresto mantenuto, il destinatario verifica i byte montati, testa la configurazione e consente un solo ricaricamento dopo la convalida. Deve osservare worker sostitutivi stabili sotto lo stesso processo master. Il fencing di manutenzione del gateway utilizza operazioni compare-and-set in Lua su Redis per le chiavi di deploy e di avviso, ed entrambi gli aggiornamenti dell'host e i rollout applicativi verificano `/` e `/api/main/health` (richiedendo il campo JSON `status: "online"` e rifiutando un fallback HTML da SPA) sotto un'unica generazione di gateway e un unico token di sonda. L'invio del rollout applicativo utilizza `OmnitronProject.dispatchReviewedRelease` (vincolando contatori di tentativo monouso del controller affinché un invio interrotto possa riprendere in sicurezza una sola volta, richiedendo 3 osservazioni recenti di stato sano distanziate di almeno 5 secondi e verificando `builder.sdk` e gli handle del pool di worker); i deployment Linux non presidiati possono essere guidati anche tramite `pnpm exec xec update deploy <policy>`. Se manca una risposta o i worker risultano incoerenti, conservate entrambe le build, il record di arresto e il journal del destinatario. Riconciliate l'operazione prima di intraprendere un'altra azione. Non ripetete il ricaricamento.

Se un caricamento su gateway diretto viene rifiutato prima della pubblicazione, la CLI ricevente termina con `GATEWAY_UPLOAD_REFUSED` e preserva il journal del destinatario senza modificare il selettore attivo né le applicazioni in esecuzione. Sia il controller sia la CLI ricevente possono esaminare un singolo nuovo tentativo solo per i file statici:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omettete `--stage-direct-gateway` e `--stage-gateway-lua` durante la revisione e il nuovo tentativo; Xec recupera gli input di staging originali dal journal di preparazione. La revisione verifica la richiesta originale, entrambi gli alberi applicativi installati sul destinatario, il selettore attivo e l'evidenza del rifiuto (il protocollo 1 controlla il singolo caricamento respinto e non modificato verificando corrispondenza di dimensione dell'archivio e SHA-256; il protocollo 2 verifica il sigillo di rifiuto tipizzato). Il nuovo tentativo esegue lo staging del solo albero statico senza reinstallare le applicazioni, cambiare il selettore o ricaricare il gateway.

Per uno stack locale su working-tree con container preservati, consultate [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) per revisionare e attestare una singola modifica locale a `lua/*.lua` rispetto ai commit Git e ai file montati attivi. Dopo un avvio a freddo su uno stack locale disabilitato privo di monitor di infrastruttura attivo, revisionate innanzitutto i container mantenuti con `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (che imposta `coldGateway: true` e richiede un `--review <digest>` esplicito per registrare `retainedGatewaySha256`), quindi eseguite `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. La conferma del gateway a freddo mantiene le applicazioni ferme (`savedStart: null`, `launch: "separate-review-required"`) e non autorizza alcun avvio, aggiornamento SDK, backup o migrazione del database.

`omnitron fleet publish-assets` conserva separatamente gli asset pubblici immutabili. Scegliete un ID nodo oppure `--local` e fornite `--request` con l'owner e gli inventari sorgente fissati. La ricevuta riporta i file aggiunti e riutilizzati. Ciò consente di mantenere disponibili ai browser i vecchi chunk con hash attraverso un passaggio di versione.

Il protocollo di deployment utilizza comandi nascosti sul destinatario eseguiti con l'account di servizio registrato, con descrittori di archivio privati `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite di 512 MiB) e controlli sull'identità del descrittore prima della pubblicazione: `omnitron fleet verify-published` verifica entrambi gli alberi applicativi installati e l'evidenza dell'owner, `omnitron fleet probe-static` controlla l'account di servizio e la directory privata di lock, `omnitron fleet receive-static` riceve in streaming e convalida l'archivio tramite stdin, `omnitron fleet review-static` ispeziona l'evidenza del rifiuto in sola lettura, `omnitron fleet select-static` controlla o commuta il selettore diretto e `omnitron fleet gateway-operation` gestisce una pubblicazione approvata. Eseguite il flusso di lavoro di deployment revisionato invece di invocare manualmente questi worker. Consultate la [guida all'aggiornamento dell'host](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md).

Per le migrazioni additive PostgreSQL che richiedono lo staging di una release di ripristino compatibile con lo stesso SDK (`xec recovery-handlers`), la verifica dei programmi storici di migrazione del registry (`reviewRegistryCliRelease`) e il coordinamento di un owner dati PostgreSQL registrato (`xec migrate-release`), consultate [Migrazioni additive PostgreSQL revisionate](./migrations.md#reviewed-additive-postgres-migrations).

### Verifica il successivo avvio del demone {#verify-daemon-startup}

Prima di un aggiornamento controllato del demone, Omnitron confronta l'inventario servito con la configurazione che un nuovo demone caricherebbe dal disco. Applicazioni mancanti o percorsi di release obsoleti fanno fallire la verifica preliminare prima di arrestare il demone. L'eseguibile Node effettivo di un demone avviato tramite fork viene acquisito e riutilizzato per il riavvio controllato, senza modificare il collegamento globale di Node sull'host. Gli aggiornamenti systemd preservano il binding del runtime acquisito per l'unità. I controlli di integrità specifici dell'applicazione devono essere superati dopo il ripristino.

I nuovi nodi privi di un runtime utilizzano per impostazione predefinita Node 22.23.4. I runtime esistenti non vengono sostituiti a livello globale da un deployment. Verifica la compatibilità del motore dell'applicazione e utilizza una configurazione del runtime o del supervisor con ambito esplicito quando aggiorni un host su cui è in esecuzione altro software.
