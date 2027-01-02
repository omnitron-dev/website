---
id: "it/omnitron/releases"
slug: "/it/docs/omnitron/releases"
title: "Rilasci e verifica"
description: "Compila da commit fissati di progetto e runtime, verifica gli artefatti, attesta su uno stack e mantieni un percorso di ripristino."
locale: "it"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# Rilasci e verifica {#releases-and-verification}

`omnitron release` separa la compilazione di un artefatto dal suo deployment. Un rilascio
registra il **commit del progetto** e il **commit di Omnitron** utilizzati per compilare le
relative applicazioni. La build viene eseguita in cloni puliti e archivia i relativi gate,
artefatti e il manifest.

## Sviluppo locale dell'SDK e deployment da registro {#local-sdk-development-and-registry-deployments}

[Configura il registro](../getting-started/package-registry.md#project) per il tuo workspace. Assegna al build runner un reader separato. Verifica che le versioni fissate siano disponibili prima di creare un rilascio.

Esegui il commit delle versioni esatte della piattaforma nel catalogo pnpm e del lockfile
del registro risultante. Con un checkout locale del framework, `omnitron sdk init` prepara
un piccolo hook pnpm per il repository consumer. Esegui il commit di quell'hook e del relativo
lockfile aggiornato. Arresta le applicazioni del working tree prima di cambiare le dipendenze
installate. Dal workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Il comando compila i pacchetti selezionati e ne verifica la risoluzione fisica tra
gli importer del workspace. Un profilo privato in `.omnitron/dev-sdk` fornisce gli
override locali e il lock pnpm alle installazioni normali, ai comandi di test e agli IDE.
Mantieni il comando in esecuzione mentre modifichi la piattaforma: monitora le modifiche
ai sorgenti, attende il completamento positivo delle build, quindi aggiorna le applicazioni
online interessate la cui watch policy è abilitata nello stack locale specificato. Un
frontend Vite può servire i moduli compilati dei pacchetti selezionati tramite il proprio
percorso HMR standard. Ometti `--stack` per gestire autonomamente il ricaricamento delle
applicazioni. Usa `--no-watch` per installare il profilo separatamente. Riprendi con
`omnitron sdk dev --stack dev`. La selezione salvata persiste, ma il watcher è un processo
in foreground: si arresta quando quel comando termina.

Quando si modifica la selezione, vengono prima conservati l'installazione corrente delle
dipendenze e gli output di build in `OMNITRON_DEV_CACHE`. Questa copia di ripristino è
separata dai backup del database dell'applicazione: consente a `sdk recover` di ripristinare
gli esatti byte precedenti dell'SDK senza ricompilare né rieseguire un'altra risoluzione
delle dipendenze. Colloca la cache su un volume di sviluppo con spazio sufficiente per i
byte conservati segnalati. Anche una ricompilazione esplicita one-shot o un avvio revisionato
conserva una copia di ripristino quando la selezione è già attiva. Un cache hit di Turbo
può comunque sostituire i file nella directory di output.

Per alberi `node_modules` di almeno `8 MiB`, gli snapshot di ripristino dev e da registro
utilizzano il **formato immagine di ripristino SDK 1** — due file privati (`data` come
stream sequenziale e `index` che registra i digest SHA-256 per pagina, i digest dei file,
i permessi, i timestamp, le directory e i symlink). Il ripristino di snapshot in formato 1
richiede una CLI che supporti il formato immagine 1 (gli snapshot di directory precedenti
restano leggibili). `omnitron sdk dev --prepared` legge contemporaneamente l'installazione
live e l'immagine di ripristino, mentre `preflightRuntimeRegistrySdks` controlla in anticipo
lo stato Git, verifica fino a due root SDK in parallelo e condivide l'evidenza deterministica
dell'archivio analizzato (`archiveScope`) tra i reader.

A partire da Omnitron 0.4.13, ogni riga di avanzamento dell'SDK indica la fase successiva e
riporta la durata della fase completata insieme al tempo totale trascorso. L'inventario
misura i file selezionati. La conservazione li copia e verifica le copie. La verifica
ricontrolla i file originali e salva la prova di ripristino. Il conteggio in MiB segnalato
include dipendenze e output generati.

Letture dei file, controlli degli input, hashing delle ricevute, verifica degli archivi e copie
indipendenti vengono eseguiti con concorrenza limitata (copie parallele di alberi fratelli su
lane condivise, hashing annullabile su worker thread per alberi non banali e un budget
condiviso di descrittori di file durante la verifica degli archivi del framework installati).
Le righe di avanzamento riportano i file regolari completati, i link simbolici e i MiB logici
al massimo una volta ogni 2 secondi durante `retain` e una volta in `verify` (coprendo i byte
logici inclusi i candidati di cache scartati e i file clonati, non l'uso fisico su disco).
La prova registra contenuto, permessi e link simbolici in ordine deterministico. Se la copia
fallisce, tutti i writer attivi terminano prima che la directory privata di staging venga
rimossa. Il ripristino rifiuta modifiche esterne o una scrittura interrotta di cui non è
possibile stabilire la proprietà. Arresta i consumer dei sorgenti prima del ripristino; un
timeout non dimostra che un vecchio writer si sia fermato.

Per uno stack su working tree arrestato intenzionalmente, conferma prima che il suo ultimo
arresto abbia mantenuto l'infrastruttura. Ottieni una nuova revisione di avvio su quello
stato arrestato, quindi passa il relativo digest al watcher dell'SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Il watcher compila l'SDK e richiede un avvio per quell'arresto. Le prime generazioni
applicative confermate stabiliscono le ricevute dell'SDK. Se la risposta va persa, ispeziona
lo stato segnalato prima di riprovare. Le applicazioni che gestiscono il proprio HMR
(`watch: false`) vengono segnalate separatamente. Aggiungi `--no-watch` per un singolo
avvio revisionato.

`omnitron --json sdk status` riporta l'origine attiva e il conteggio degli import verificati.
Aggiungi `--explain` per una diagnostica offline che confronta metadati locali del registro,
revisione/albero del checkout, lockfile/input, versioni SDK risolte e `previous.identity`
(identificando le vecchie ricevute macOS come `device-changed-without-uuid` — le nuove
ricevute macOS associano UUID del volume APFS + inode affinché i rimontaggi restino
verificabili, e `verifyPreparedRegistryInputs` supporta la migrazione dalle vecchie ricevute
basate sul numero di dispositivo) senza contattare l'execution owner (`admission: "not-checked"`).
Aggiungi `--stack dev` per controllare le ricevute esistenti rispetto alle generazioni
correnti dell'owner, incluse le catene di aggiornamenti runtime `local-sync` accettati
verificati tramite la baseline di sola lettura `registrySdk` registrata durante la
preparazione locale revisionata del runtime (che risolve un confine `registeredPath`
collegato alla sua `root` fisica e non modifica mai le ricevute di installazione né autorizza
la selezione/il ripristino dell'SDK).
Per confermare un nuovo avvio `preserve` (o una modifica limitata ai `staticCheckoutFiles`
dichiarati) su un SDK da registro accettato e invariato senza toccare altri stack, esegui
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oppure `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Le revisioni dei repository consumer in `sdk reattest` e nelle transizioni SDK accettano ID
oggetto Git completi in minuscolo in formato **SHA-1 (40 caratteri esadecimali)** o
**SHA-256 (64 caratteri esadecimali)** corrispondenti a `--show-object-format=storage` —
gli hash abbreviati e i tag vengono rifiutati, entrambi i checkout in una transizione o
revisione statica devono usare lo stesso formato oggetto consumer, mentre le revisioni di
framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) restano SHA-1 a 40
caratteri.
Quando ispezioni progetti locali peer che fissano una versione diversa di pnpm durante
`sdk registry --prepare/--check/--review`, imposta `OMNITRON_SDK_INSPECTION_PNPM` su un
percorso assoluto dell'eseguibile pnpm. In una **prima** transizione con ambito da registro
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` con `--prepare` o
`--prepared --start-stopped` e nessuna precedente ricevuta di avvio SDK), il planner può
conservare una patch esatta di `@omnitron-dev/prism@<semver>` sottoposta a commit in
`patches/<name>.patch` (blob Git regolare `<= 1 MiB`, referenziato da `pnpm-workspace.yaml`
e fissato tramite SHA-256 nel lockfile) per il rollback dopo una rigorosa verifica in memoria
di sostituzioni esatte di testo LF su un massimo di 16 file `dist/**/*.js` / `dist/**/*.d.ts`
(`<= 8 MiB` totali); la patch verificata appare in `plan.before.rollbackPatch` (coperta dal
digest di revisione), mentre il rilascio candidato deve passare a una diversa versione di
`@omnitron-dev/prism` e a un diverso commit del framework **senza** patch `@omnitron-dev/*`.
Consulta [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md).
Dopo aver arrestato le applicazioni che utilizzano l'SDK di sviluppo, scegli il comando corrispondente alla distribuzione nel lockfile del progetto.

| Distribuzione del progetto | Ritorno dallo sviluppo | Verifica |
| --- | --- | --- |
| Pacchetti npm | `omnitron sdk registry` | Le versioni installate e lo SHA-512 corrispondono al lockfile congelato del registro. |
| Archivi SDK sottoposti a commit | `omnitron sdk vendored` | I blob Git degli archivi, gli hash del lockfile, i file dei pacchetti installati e le dipendenze transitive del framework corrispondono. |

Imposta `omnitron.release.frameworkInput` nel manifest del pacchetto radice su `"registry"` o `"vendored"` per richiedere tale input nelle build di rilascio. Per un rilascio vendored, fornisci la revisione completa del framework con `--omni-commit` e il repository sorgente per la riproduzione. Il builder controlla gli archivi prima di installare il progetto. Usa `omnitron sdk recover` se un cambio di distribuzione è stato interrotto.

## Ricompilazione di un artefatto {#rebuilding-an-artifact}

Una build mirata risolve gli stessi nomi di stack del demone. Legge `omnitron.stacks.json`
dalla directory registrata nel checkout pulito, quindi applica le dichiarazioni dal file
ecosystem con precedenza in caso di collisioni di nomi. La selezione degli artefatti, i
programmi di migrazione del database e i file statici del gateway utilizzano quella mappa
risolta. Un file di stack non valido arresta la build.

Registra la directory contenente la configurazione ecosystem. Il builder clona l'intero
repository al commit selezionato e legge questa configurazione dal percorso registrato.
Partendo da lì, cerca il file `pnpm-lock.yaml` sottoposto a commit più vicino risalendo fino
alla radice del repository. La directory di quel lockfile gestisce l'installazione delle
dipendenze, le build del workspace e i gate. Una configurazione annidata può condividere il
lockfile del monorepo. Il manifest registra il relativo percorso relativo in
`project.directory`.

Dichiara `@omnitron-dev/titan` come dipendenza runtime di ogni applicazione bootstrap.
Durante il packaging, il builder risolve il relativo entry point pubblico all'interno del
grafo dell'applicazione installata. Una dipendenza Titan fornita solo da un workspace padre
fallisce questo controllo prima che venga scritto un archivio.

Compila da commit puliti di progetto e framework con i lockfile sottoposti a commit e il
relativo package manager fissato. Il timestamp della build in un pacchetto pulito del
framework è l'ora del commit; il record del rilascio registra quando la build è stata
effettivamente eseguita. Un'esportazione di sorgenti senza metadati Git può fornire
`SOURCE_DATE_EPOCH` in secondi Unix interi per il timestamp della build. La CI confronta lo
SHA-256 di due archivi compilati e impacchettati in modo indipendente e verifica che la
modifica del contenuto di un file o del permesso di esecuzione cambi l'hash.

Hash uguali degli archivi identificano i byte consegnati. Da soli non identificano un processo
in esecuzione né dimostrano che dipendenze native compilate per macOS funzionino su Linux.
Usa la ricevuta di avvio e il runtime della destinazione quando controlli uno stack.

### Scelta dello spazio di archiviazione per le build {#choose-build-storage}

Il builder nativo, il catalogo dei rilasci, l'ispezione degli artefatti e la pulizia
utilizzano la stessa `OMNITRON_RELEASES_DIR`. Senza di essa, i rilasci risiedono in
`$OMNITRON_HOME/releases` (predefinito: `~/.omnitron/releases`). Imposta questa variabile
nell'ambiente sia del controller sia della CLI per collocare i checkout dei sorgenti, le
dipendenze di build installate, i log e gli artefatti su un disco dedicato.

Crea prima le directory su un disco di build montato. Ad esempio:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

La directory dei rilasci deve essere assoluta ed esistere già. Un disco non disponibile fa
fallire l'operazione; Omnitron non crea un percorso di mount sostitutivo né ripiega sul disco
di sistema. Gli output temporanei di build utilizzano una directory privata univoca sotto la
radice temporanea del sistema operativo (`TMPDIR` su macOS/Linux, `TEMP`/`TMP` su Windows).
Ogni processo figlio riceve quella directory privata; il completamento normale, il fallimento
e l'annullamento la rimuovono. Una terminazione brusca del processo di build può lasciare dati
temporanei. Mantieni breve il percorso della radice temporanea quando i test creano socket
Unix. `--keep-source` conserva i checkout dei sorgenti, ma non i file temporanei.

La selezione dello spazio di archiviazione spetta all'host. Gli override ambientali per
singola build non possono modificare questi percorsi. La modifica della directory non migra un
catalogo esistente: preserva i suoi artefatti e le sue registrazioni e coordina qualsiasi
spostamento con le build e i deployment attivi. Un controller in esecuzione deve ricevere la
stessa impostazione tramite la sua normale attivazione revisionata.

### Qualificare una copia di lavoro separata {#qualify-a-separate-working-copy}

Installa le dipendenze in ogni checkout usando il target Node e la versione di pnpm
fissata dal progetto. Mantieni `verifyDepsBeforeRun: error`. Un collegamento simbolico
all'intera directory `node_modules` di un altro checkout riutilizza anche lo stato del
workspace e i link di quel checkout; lockfile identici da soli non rendono tale directory
l'installazione di questo checkout. Condividi invece il
[content-addressable store](https://pnpm.io/symlinked-node-modules-structure) del package
manager. Su un checkout pulito, esegui normalmente i controlli dichiarati dal progetto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` per l'installazione quando lo store contiene già ogni pacchetto
richiesto. Un pacchetto mancante rappresenta un prerequisito non soddisfatto. Mantieni
intatti il lockfile, i controlli di integrità degli archivi e gli script di build
consentiti. Eseguire direttamente un binario di test sottostante può aiutare a
diagnosticare un errore, ma non dimostra che il normale entry point del package manager
sia passato. Le dipendenze native devono corrispondere alla versione di Node, al sistema
operativo e all'architettura selezionati.

I controlli sulla copia di lavoro coprono i file presenti durante quell'esecuzione. Per
una release, esegui il commit del sorgente previsto e usa il builder esistente. Crea
cloni puliti, installa dal lockfile congelato e registra i gate e gli artefatti
dichiarati. Per gli archivi del framework inclusi nel repository, fornisci la revisione
sorgente completa e un repository locale che la contenga; il builder ne riproduce e
verifica i byte. La riproduzione esegue il comando `pnpm run build` dichiarato dal
framework, inclusi eventuali passaggi ausiliari di generazione/dichiarazione, con le
letture dalla cache Turbo disabilitate. Non sostituisce una lista parziale di task. Il
risultato deve corrispondere all'SHA-512 di ogni archivio committato prima
dell'installazione dell'applicazione o dell'esecuzione dei gate. Un repository Git locale è
una sorgente supportata e non richiede un push.

Le build dei pacchetti SDK attuali risolvono il compilatore dal lockfile del workspace.
Per un SDK storico, mantieni gli strumenti di build richiesti da quella revisione nel
`PATH` del builder isolato. Se i suoi script di build invocano `npx`, includi la CLI npm
fornita con la distribuzione Node.js fissata. Esegui la build dichiarata del pacchetto
nella stessa immagine, con lo stesso `PATH` e la stessa policy di rete, prima di
qualificare la release completa. La ricevuta della build completa identifica gli
artefatti risultanti.

Una directory del controller isolata mantiene le registrazioni di qualificazione e gli
output fuori dal registro di un controller in esecuzione. Crea una directory nuova per il
tentativo, lascia fermo il relativo demone e usa la stessa directory per entrambi i
comandi:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra la directory che contiene `omnitron.config.ts`, che può essere annidata in un
monorepo. Dichiara i gate tramite `omnitron.release.gates` nel `package.json` del
workspace oppure tramite il suo `scripts/gates.mjs` esistente (che deve essere un blob
Git regolare nel commit fissato), mai entrambi. Il campo opzionale
`omnitron.release.gateTimeoutMinutes` associa i nomi dichiarati in
`omnitron.release.gates` a scadenze in minuti interi (`1..1440`, predefinito `120` minuti,
registrato in ogni `GateOutcome.timeoutMs`). Il builder verifica i nomi dei gate in
`package.json`, i timeout, gli input Git di `omnitronEsbuildRecovery` e i corpi degli
script — nonché la presenza e il tipo di `scripts/gates.mjs` — rispetto al commit Git
fissato dopo l'installazione e prima di **ogni** script di gate, in modo che i lifecycle
hook non possano alterare la policy dei gate dopo il checkout. In assenza di entrambi, il
manifest registra `not-run`; un artefatto non dimostra che i test siano passati.
`OMNITRON_HOME` isola lo stato del controller, non i database di test, le porte
dell'applicazione o i servizi esterni. Configurali separatamente per i controlli del
progetto.

### Mantenere la semantica di risoluzione del package manager {#keep-package-manager-resolution-semantics}

Una release verificata preserva il grafo delle dipendenze di produzione installato dal suo
lockfile congelato. Il riutilizzo della build calcola l'hash delle regole di override pnpm
effettive, del loro ordinamento e del contenuto degli archivi di override locali. File
qualificati per versione, alias, selettori specifici del genitore e rimozioni di
dipendenze partecipano quindi alla stessa identità di build senza essere convertiti nelle
regole di un altro package manager. La modifica dei byte dell'archivio allo stesso
percorso invalida il riutilizzo; un checkout identico in un altro percorso temporaneo no.
Gli archivi di override locali devono rimanere all'interno del workspace selezionato e
conservare i propri byte verificati.

Un bundle sorgente installabile con npm è un output diverso. Le forme di override
supportate sono più restrittive. In particolare, `parent>child` di pnpm si applica a un
figlio immediato, mentre un override annidato di npm influisce anche sui discendenti più
profondi. Omnitron rifiuta una conversione non supportata invece di ampliarne l'effetto.
Anche gli archivi locali qualificati per versione richiedono il percorso della release
verificata:

```bash
omnitron release build <project>
```

Questo impacchetta il grafo installato verificato per il target selezionato. Non allenta i
controlli sui sorgenti, sul lockfile, sugli archivi o sull'ammissione a runtime. Consulta
la [semantica nativa degli override di pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e la [semantica degli override nei bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantenere l'identità del repository separata dalle credenziali {#keep-repository-identity-separate-from-credentials}

Gli indirizzi dei repository diventano provenienza pubblica della build nella CLI, nella
Console e nei manifest esportati. Usa un credential helper Git o un agente SSH per
l'autenticazione. Le build di release rifiutano gli URL remoti contenenti informazioni
utente HTTP, password, parametri di query o frammenti prima di clonare o registrare tali
indirizzi. I normali nomi utente SSH e i percorsi di repository locali rimangono
supportati.

Un manifest esistente non sicuro o malformato viene segnalato come **invalid manifest**,
con un motivo di rifiuto sicuro; non viene presentato come una build incompleta. Il
catalogo trattiene i suoi metadati grezzi, inclusi i manifest del producer incorporati.
L'ammissione verifica le stesse identità senza alterarne i byte fissati. Ripristina un
manifest originale verificato oppure crea una nuova release con un remote privo di
credenziali; la modifica di un manifest selezionato ne invalida il digest.

### Operazioni indipendenti per progetto {#independent-project-operations}

Un team di progetto può inviare una build al controller dalla CLI oppure da **Releases → Build** nella Console. Entrambi inviano la richiesta allo stesso servizio Netron. L'ID del job restituito identifica il lavoro tra i diversi client. Chiudendo il client, il job rimane sotto la supervisione del controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Esegui `omnitron --json release preflight` per ispezionare gli strumenti installati, gli slot di build e il supporto alla pubblicazione. La finestra di dialogo di build della Console legge le stesse capacità e rispetta i controller meno recenti con un unico builder esclusivo. Progetti diversi possono eseguire build simultaneamente. Un invio duplicato viene rifiutato restituendo l'ID del job esistente. Usa tale ID per seguire o annullare il job. Per impostazione predefinita, il controller avvia fino a due build, oppure una su un builder a singola CPU. Imposta `releaseBuildConcurrency` nella configurazione dell'istanza in base alla capacità di CPU, memoria, disco e servizi di test. Ulteriori progetti attendono in ordine di invio. L'annullamento di un job in coda lo rimuove prima dell'installazione o dell'esecuzione. Ogni job in esecuzione dispone di una propria directory sorgente, log, gruppi di processi e segnale di annullamento.

I job in coda e in esecuzione compaiono nella vista **Releases** del progetto. Il workspace globale mostra i job attivi tra i vari progetti. Gli operatori possono annullare un job. I visualizzatori possono ispezionarne l'avanzamento. Gli override delle variabili d'ambiente richiedono l'accesso da amministratore. La cronologia dei job conserva i nomi delle variabili d'ambiente e ne omette i valori. Dopo il riavvio di un controller, un manifest finale recupera il risultato. Un job incompleto viene identificato come interrotto ed è disponibile per l'ispezione. Effettua un nuovo invio per riprovare.

#### Distribuire una release qualificata {#deploy-a-qualified-release}

Esegui la build su una macchina corrispondente al target di esecuzione, inclusi l'eseguibile Node, l'ABI e la libc. L'entry point in primo piano `release build` supporta builder CI isolati senza un controller attivo. Uno store delle release condiviso e compatibile con S3 configurato trasporta le release qualificate tra un builder e un controller. L'indice viene pubblicato dopo che tutti i byte sono stati ricevuti. I writer attuali indirizzano ogni payload tramite SHA-256 ed eseguono il commit di un indice in formato 2 utilizzando una S3 PUT condizionale. Publisher concorrenti con build diverse sotto lo stesso ID non possono sovrascrivere il payload vincente. Misurazioni concorrenti della stessa build vengono unite rispetto all'indice corrente. I reader verificano ogni payload e il manifest prima di installare la release.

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

**Releases → Build a release** offre l'opzione **Publish verified build to shared store** quando il controller annuncia una destinazione configurata. Entrambi i client inviano lo stesso job. La pubblicazione inizia dopo il superamento di tutti i gate e la compilazione degli artefatti richiesti. La ricevuta finale include lo SHA-256 dell'indice. Se un controller perde la risposta, ispeziona il job e usa `release push <id>` per riconciliare la build completata. Un builder isolato può comunque eseguire una build in primo piano e pubblicare la propria directory verificata con `release push` da una macchina configurata.

**Releases → Deploy** e la finestra di dialogo della release dello stack accettano una selezione dal catalogo o un ID di release esatto. Il controllo iniziale è in sola lettura. **Fetch and verify** trasferisce una release mancante nel catalogo del controller e ripete l'ammissione del target. La preparazione predispone anche gli archivi installati per uno stack locale. Gli operatori su stack diversi che richiedono la stessa release mancante condividono il download. Una directory locale incompleta rimane intatta per l'indagine. Un comando esplicito `stack start --release` può effettuare autonomamente il fetch dallo store configurato. La ripresa automatica utilizza la selezione installata.

Durante un avvio, la CLI interattiva e la Console mostrano le osservazioni variabili di nodi e applicazioni per il progetto, lo stack e la release selezionati. La finestra di dialogo può aprire lo stack mentre l'esecuzione prosegue. Un trasferimento completato o un feed di avanzamento non disponibile non conclude l'avvio. Dopo il deployment, ispeziona le ricevute di avvio e la readiness delle applicazioni. Il rollback utilizza la release verificata precedente attraverso le stesse operazioni di ammissione e avvio. Verifica la compatibilità del database e conserva un punto di ripristino specifico dello stack quando una migrazione modifica i dati persistenti.

Gli slot di build e i lease di deployment proteggono risorse diverse. Su nodi disgiunti, i progetti vengono distribuiti in modo indipendente. I deployment immutabili attendono fino a cinque minuti un writer identificato su un nodo condiviso. Imposta `settings.deploymentLeaseWaitSeconds` da 0 a 1800 nella dichiarazione dello stack. Zero segnala immediatamente la contesa. `stack progress` e la vista di deployment nella Console mostrano il nodo occupato e lo stack che lo detiene. Gli altri nodi acquisiti vengono rilasciati durante l'attesa. Un nuovo controllo di ammissione precede la prima mutazione dopo la contesa. Un comando remoto irrisolto richiede un'ispezione. Tutti i nodi di destinazione devono essere raggiungibili per acquisire i rispettivi lease per un deployment immutabile.

La progettazione del control plane descrive i confini di proprietà e gli scenari di errore per gli host condivisi. [Audit e progettazione del deployment multi-progetto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Ispezionare la provenienza delle migrazioni {#inspect-migration-provenance}

Un artefatto applicativo registra il pacchetto Git proprietario in
`artifacts[].packageSource`. La mappa `migrations` identifica i file di migrazione
tracciati; `migrationPrograms` identifica i moduli di ingresso dichiarati in modo esplicito,
inclusi i registry i cui nomi file non contengono `migrations`.

Ogni voce dichiarata registra il percorso sorgente, il blob Git e l'impronta SHA-256, oltre al
percorso compilato e allo SHA-256 provenienti dall'effettiva chiusura impacchettata. Il builder utilizza la
stessa titolarità del database e gli stessi override di stack del deployment. Con `--for <stack>`,
registra le dichiarazioni di quello stack. Senza uno stack selezionato, combina gli
stack configurati e rifiuta i binding in conflitto. Verifica i file fisici
e i byte sorgente committati senza valutare il codice dell'applicazione o delle migrazioni.

La provenienza del programma non dimostra quali migrazioni siano state eseguite in un database, né
inventaria ogni file sorgente importato. Un registry può cambiare quando si aggiunge una
migrazione; la sua impronta è separata dalla mappa immutabile dei file di migrazione.
Il runner condiviso Kysera rimane responsabile del confronto tra i corpi delle migrazioni
applicate e la cronologia del database. Le applicazioni importate conservano i record del
produttore. Record mancanti in un artefatto meno recente indicano uno stato **sconosciuto**, e una mappa
vuota dei file di migrazione non dimostra l'assenza di programmi di migrazione.

### Ispezionare un archivio senza eseguirlo {#inspect-an-archive-without-running-it}

Usa l'entry point pubblico `@omnitron-dev/omnitron/release-archive` quando gli strumenti
devono ispezionare offline moduli compilati, binari nativi o asset statici:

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

Ottieni `trustedManifestSha256` dalla selezione della release revisionata, indipendentemente
dallo store ispezionato. Il risultato include l'artefatto consumer, il produttore
e il target originali, la chiusura verificata e la dimensione e lo SHA-256 di ogni file richiesto.
Lo store predefinito può essere sovrascritto con `releasesRoot`.

L'ispezione riutilizza il caricamento della release, l'estrazione limitata e la verifica
completa della chiusura. Accetta un target diverso dalla macchina su cui avviene l'ispezione e
non importa mai codice applicativo, non avvia un owner e non registra un'installazione.
I file richiesti devono essere membri regolari fisici. L'hashing viene eseguito in streaming;
`includeContents` abilita l'inclusione dei contenuti fino a un massimo di 4 MiB per file e 16 MiB per richiesta.
È possibile richiedere fino a 64 file, oltre all'entry di avvio. Le copie temporanee
private vengono rimosse sia in caso di successo sia in caso di errore. Continuano ad applicarsi i limiti
di risorse del verificatore full-tree esistente.

Questo dimostra l'integrità rispetto al manifest attendibile, non il permesso di deployment,
il superamento dei release gate, il comportamento dell'applicazione o la sicurezza delle migrazioni. Un archivio legacy
privo di avvio compilato, chiusura o target registrati viene rifiutato. Il loader
condiviso verifica tutti gli archivi nella release selezionata, quindi anche un artefatto fratello
assente o corrotto impedisce l'ispezione.

### Far corrispondere il target di esecuzione {#match-the-execution-target}

Un archivio applicativo verificato contiene il codice compilato, le dipendenze di produzione,
i pacchetti opzionali installati e i peer risolti. Compilalo con il sistema operativo,
l'architettura, il binario Node e la libc di destinazione. `omnitron release show <release>` e
**Releases → Built with** mostrano il target. I manifest meno recenti mostrano *Target not
recorded*. L'output JSON include anche il digest dell'eseguibile Node.

L'applicazione possiede il proprio SDK completo e il proprio adattatore di bootstrap. L'installazione locale
e quella remota preservano lo stesso grafo delle dipendenze archiviato: i byte dei pacchetti, i peer,
le dipendenze opzionali e le identità dei moduli rimangono quelli ammessi dalla build.
Un owner aggiornato in modo indipendente fornisce la supervisione dei processi e l'eseguibile Node
esatto; non sostituisce i pacchetti Titan o Omnitron dell'applicazione.
Il commit dell'SDK dell'applicazione e il commit dell'owner sono identità separate e possono differire.

Entrambi i percorsi utilizzano la stessa estrazione limitata dell'archivio e la stessa verifica della chiusura.
Prima dell'esecuzione, verificano il digest e la dimensione dell'archivio, l'entry di avvio compilata,
il grafo privato dei pacchetti, il payload completo, il target e le opzioni Node consentite. La consegna
verificata viene eseguita offline, senza installare dipendenze né ricollegare il grafo.
Una mancata corrispondenza rifiuta l'operazione indicandone la causa; ricompila per il target richiesto
o correggi l'input dichiarato invece di modificare un archivio installato.

L'ammissione remota e la consegna verificata utilizzano lo stesso probe autenticato dell'owner
nativo. Verifica il supervisore registrato, il processo attivo, il runtime sigillato e il
protocollo privato di esecuzione residente Netron 1. Il probe misura il target con
l'effettivo eseguibile Node dell'owner, indipendentemente dal controller e dalla shell di login
SSH. L'ammissione confronta piattaforma, architettura, versione di Node, ABI nativa,
SHA-256 dell'eseguibile e libc rispetto al produttore di ciascun artefatto. Un commit del framework
corrispondente non può sostituire questa prova; commit del framework diversi sono validi.

Il backend ricevente fornisce l'estrattore dal proprio runtime attestato; l'owner
fornisce il binding di esecuzione. ID dell'owner, PID ed epoca del controller vengono
controllati prima della consegna, della registrazione e dell'avvio.
Un protocollo sconosciuto, un demone accoppiato o una concessione modificata rifiutano l'operazione.
Questi controlli preservano i requisiti esistenti di ruolo e di fencing del destinatario;
non costituiscono una transazione tra nodi. Un owner meno recente può eseguire lo stesso SDK
compatibile della propria applicazione senza richiedere le nuove funzionalità di ricevuta di avvio.

L'impostazione opzionale `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corrispondere al
valore registrato nell'archivio. Percorsi di moduli aggiuntivi, loader e preload non possono
essere attestati. La verifica del bootstrap della release ispeziona gli alberi Git in batch
limitati, la verifica delle applicazioni congelate calcola `treeSha256` in un solo passaggio
(e gli avvii classici saltano la verifica ridondante precedente all'introspezione) e, dopo
l'avvio, l'owner verifica l'entry point dell'applicazione, il runtime e l'albero dei file
installato. La ricevuta di avvio consente alla CLI e alla Console di distinguere la cronologia delle consegne
dalla release che un processo sta effettivamente eseguendo.

### Interpretare un avvio remoto dopo la perdita della risposta {#remote-start-evidence}

Una connessione interrotta lascia aperte due domande distinte. Il nodo ricevente ha avviato l'applicazione? Il controller può confermare quale release è in esecuzione? Controlla la ricevuta di avvio del ricevente, il numero di applicazioni online e lo stato di salute delle applicazioni prima di ripetere un avvio.

Il controller può leggere la diagnostica con ambito del ricevente dopo la perdita di una risposta SSH. Distingue tra un risultato in sospeso, un timeout, una connessione al demone persa e una configurazione modificata. Un avvio parziale può includere il numero di applicazioni online. L'output CLI grezzo rimane sul nodo ricevente.

Il provisioning può attendere fino a due minuti quando gli unici controlli non ancora completati sono i primi probe di salute Docker. Verifica le stesse identità dei container e il risultato completo del provisioning prima dell'installazione dell'applicazione.

### Fissare uno stack locale {#pin-a-local-stack}

Uno stack locale può mantenere il proprio codice applicativo separato dal checkout dello sviluppatore.
La release selezionata identifica l'archivio e il manifest utilizzati per i futuri avvii.
La configurazione del progetto registrato continua a fornire le directory di lavoro,
l'ambiente, i percorsi dei dati e l'infrastruttura. Uno stack che non ha mai selezionato
una release continua ad avviarsi dal proprio albero di lavoro.

L'ammissione confronta gli input sorgente della configurazione con il commit della release.
Gli import relativi possono raggiungere configurazioni sorelle o file condivisi ovunque nello
stesso repository; tali file e le directory di configurazione distribuite partecipano
al controllo. Sia un collegamento simbolico utilizzato sia la sua destinazione risolta partecipano:
modificare solo il collegamento non può selezionare silenziosamente un'altra configurazione con byte
correnti identici. Ogni collegamento utilizzato deve essere tracciato, inclusi i collegamenti nei percorsi delle directory;
la sua destinazione risolta deve rimanere all'interno dello stesso repository e non può essere un input
sorgente ignorato. Le stesse regole valgono per i collegamenti utilizzati dai file di configurazione distribuiti.
Collegamenti non tracciati o che escono dal repository, destinazioni ignorate, codice importato esterno al repository
e sorgenti all'interno di un sottomodulo Git privo di un proprio binding verificato impediscono l'ammissione.

Un errore nell'inventario degli input interrompe la preparazione; non riduce silenziosamente l'insieme dei
file controllati. I normali file di runtime ignorati, come i segreti locali della macchina letti
esplicitamente dalla configurazione, rimangono input di runtime i cui byte non vengono verificati
rispetto al commit della release. Questa eccezione non rende ammissibili codice importato ignorato né
la destinazione ignorata di un symlink utilizzato. Una ricevuta sorgente non attesta ogni
file o servizio esterno che il codice di configurazione attendibile può leggere.

1. Compila la release del progetto per il target di esecuzione locale. Ogni applicazione
   necessita di un'entry impacchettata e di un grafo completo delle dipendenze di produzione. Le app
   bootstrap devono risolvere il proprio adattatore compatibile di Titan e Omnitron. Per impostazione predefinita,
   il bootstrap impacchettato è `dist/bootstrap.js`. Imposta `releaseEntry` dell'app
   per selezionare un file JavaScript compilato diverso all'interno del suo pacchetto.
2. Esegui `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparazione verifica gli archivi e li prepara in una directory privata.
   Può essere eseguita mentre lo stack serve traffico. Una preparazione riuscita può
   riportare `prepared: true`, `ok: false`, `state: "requires-stop"`. I file
   sono pronti, ma le applicazioni attive utilizzano ancora il codice precedente.
   Per uno stack locale con owner indipendente, `declarations: "refresh-required"`
   indica che il controller necessita delle dichiarazioni di questo candidato specifico prima
   di poter esaminare la preservazione. Un amministratore esegue
   `omnitron topology refresh <project> <stack> --release <release>` mentre il
   deployment attuale è in servizio. Ispeziona eventuali errori di acquisizione per singola applicazione.
   Controlla nuovamente l'ammissione ed esegui `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` per esaminare le risorse effettive prima di
   pianificare l'arresto. Un posizionamento che richiede un arresto continua a segnalare tale stato.
3. Registra la selezione corrente da `omnitron --json stack status <project> <stack>`
   e concorda una finestra di manutenzione dell'applicazione. Per mantenere in esecuzione i database e gli altri
   container dello stack, esamina
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi
   esegui la stessa modalità con `--review <digest>`. Questo arresta le applicazioni,
   disabilita la ripresa automatica e preserva la titolarità dell'infrastruttura e la
   release selezionata. Conferma ogni ricevuta di arresto prima di procedere. Ometti
   `--keep-infrastructure` solo quando il piano esaminato include la rimozione dei container.
   Mantieni disponibile la release precedente o l'albero di lavoro per il ripristino.
4. Esegui `omnitron stack start <project> <stack> --release <release>`. Verifica
   la prontezza delle applicazioni e i controlli di salute specifici della sorgente. Un successivo avvio
   semplice, incluso il ripristino del controller, seleziona lo stesso manifest. I ricaricamenti
   del progetto preservano la voce fisica della release.

Il controller memorizza l'ID selezionato e lo SHA-256 del manifest in SQLite. L'owner
mantiene le applicazioni isolate tramite fencing mentre le loro definizioni cambiano. Se l'owner perde
una conferma durante il passaggio, ispeziona lo stack prima di emettere un avvio
esplicito per completare l'operazione. Contenuti della release modificati o mancanti bloccano l'avvio.

Prima di testare il ripristino da un crash del controller, verifica che
`execution.recovery.status` sia `ready` per la nuova generazione. Arrestare o
avviare un'applicazione invalida il certificato precedente. Un crash prima
del certificato successivo lascia l'owner residente a servire le sue applicazioni e
il supervisore in attesa di riconciliazione. Consulta [Ripristino dopo un crash del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Per eseguire un rollback, conferma che le applicazioni interessate si siano arrestate ed esegui lo stesso
comando di avvio con l'ID della release precedente. Se la sorgente originale era l'albero
di lavoro, usa `omnitron stack start <project> <stack> --working-tree`.
La scelta influisce sui riavvii successivi. Le migrazioni del database, le scritture esterne e
gli eventi arrivati durante l'inattività richiedono un proprio piano di compatibilità e
ripristino. Un rollback del codice non ripristina tali dati.

Un fissaggio locale richiede un owner di esecuzione indipendente connesso su macOS o Linux
e il digest dell'eseguibile Node registrato in fase di build. Un'allocazione gestita da un altro controller
riceve la propria release da quel controller. Un gateway locale che serve una directory statica
mutabile dell'albero di lavoro non può utilizzare questa selezione di release. Un'applicazione
che dipende da uno script o da un symlink esterno all'archivio deve impacchettare tale dipendenza
prima di poter essere fissata.

### Modificare le applicazioni di uno stack locale {#changing-a-local-stacks-applications}

Usa la stessa preparazione della release, lo stop sottoposto a revisione e l'avvio esplicito quando uno stack locale aggiunge o rimuove applicazioni. Uno stack di sviluppo non vincolato utilizza lo stesso contratto dell'owner con la propria configurazione registrata. L'owner deve annunciare `stoppedStackReconciliation@1`. Il comando CLI `stack prepare-release` e la procedura di ammissione delle release della Console mostrano quali registrazioni mantenute verranno ritirate. Un owner precedente segnala l'aggiornamento dell'owner richiesto prima che la release selezionata cambi.

1. Conserva la configurazione precedente, la release e il piano di ripristino dei dati. Prepara la nuova configurazione e la nuova release, inclusi gli archivi completi dei producer per eventuali applicazioni importate. L'hash dello script di un worker condiviso da solo non vincola l'SDK che importa.
2. Esamina e completa lo stop dell'**intero vecchio stack**. Il suo inventario mantenuto include le applicazioni già rimosse dalla configurazione di destinazione. Usa `--keep-infrastructure` quando i relativi database e altri container devono rimanere attivi.
3. Avvia esplicitamente la nuova release. L'owner verifica le generazioni esatte arrestate, dismette i watcher dei sorgenti obsoleti, aggiorna le definizioni mantenute e ritira le registrazioni esterne al grafo di destinazione. Quindi ammette il normale avvio ordinato per dipendenze. Log, artefatti e infrastruttura vengono preservati.
4. Verifica la release osservata e lo stato di salute di ciascuna applicazione. Dopo un'interruzione del controller, ispeziona lo stato effettivo dell'owner e riprova esplicitamente l'avvio selezionato. Il ripristino a freddo legge la stessa selezione SQLite. Il boot e la ripresa automatica non rimuovono mai autonomamente le applicazioni mantenute.

Per eseguire il rollback, arresta lo stack corrente, ripristina la configurazione precedente e seleziona esplicitamente la relativa release precedente. Le registrazioni ritirate in precedenza vengono ricreate a partire da quegli artefatti sigillati originali. Un piano obsoleto, un'uscita di processo non confermata, un'operazione incompleta o una scrittura durevole non riuscita blocca la transizione; non viene trattato come una rimozione riuscita.

Per espansioni reversibili di una singola applicazione su un destinatario che annuncia `stoppedStackReconciliation`, `omnitron stack check-release` e `omnitron stack start` accettano `--infrastructure preserve --add-application <name>` (per una singola app indipendente senza dipendenze di avvio o migrazioni) e `--return-expansion <digest>` (con `--deployment-review`) per tornare indietro in modo pulito.

Uno stack di sviluppo separato può quindi fornire HMR mentre uno stack di servizi condivisi mantiene il proprio grafo producer sigillato. La suddivisione di uno stack misto esistente richiede comunque uno stop sottoposto a revisione di tutte le applicazioni appartenenti a quel vecchio stack. Ciò non fornisce uno stop pubblico persistente né una selezione della sorgente per singola applicazione, e non rende sicuro un cambio dell'intero stack senza esaminare i servizi condivisi interessati.

### Modalità di sviluppo e release selezionata {#development-mode-and-a-selected-release}

Uno stack locale può eseguire il proprio working tree registrato oppure una release selezionata. Un host locale, un checkout di progetto usato come `cwd` e `watch: true` non implicano che il codice in esecuzione provenga da quel checkout. Ispeziona l'identità della release osservata e il punto di ingresso di ciascuna applicazione. Un server web statico impacchettato non esegue Vite né fornisce HMR; modificare il checkout non può aggiornare quel server.

L'attuale selezione persistente si applica all'**intero stack**. `stack start --working-tree` modifica gli avvii successivi per tutte le sue applicazioni e richiede uno stop sottoposto a revisione di quello stack. `project reread` preserva una release selezionata. Attualmente non esiste un selettore durevole per singola applicazione tra codice del working tree e codice della release. Non sostituire un payload installato né ridefinire privatamente una voce dell'owner per simularne uno: ciò aggira la selezione e può andare perso durante il ripristino.

Una transizione affidabile per singola applicazione richiede la stessa selezione persistente della sorgente in avvio, rilettura e diagnostica, insieme a una transizione dell'owner circoscritta alle applicazioni selezionate. Deve preservare le identità degli altri processi, sopravvivere a un'interruzione del controller e conservare la sorgente precedente per il rollback. Finché questo contratto non sarà implementato e qualificato, uno stack contenente servizi scientifici o di produzione condivisi non deve essere commutato in modalità di sviluppo come correzione frontend.

### Usare un'applicazione da un altro progetto {#use-an-application-from-another-project}

Un consumer può vincolare un'applicazione da una release producer compilata in modo indipendente. La release producer deve già esistere nello store delle release del controller. Ottieni il suo ID e l'esatto `manifestSha256` con `omnitron --json release show <release-id>`; la Console mostra lo stesso digest sotto **Releases → Built with → Manifest SHA-256**. Registra entrambi i valori nella configurazione del consumer:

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

Compila il consumer tramite il normale comando `omnitron release build`. Esso verifica i gate del producer, la dimensione e il digest dell'archivio, il punto di ingresso congelato, la sorgente del pacchetto e il target di esecuzione. Un vecchio archivio privo di questi record non può essere importato. Un alias del consumer cambia il nome dell'applicazione nel proprio stack; non ricompila l'archivio né sostituisce l'SDK del producer. Il consumer trasporta i byte esatti del manifest del producer e il relativo archivio, quindi rimane autonomo anche se la release producer standalone viene successivamente rimossa dallo store. Le importazioni annidate preservano ogni riferimento al producer e i risultati indipendenti dei suoi gate.

In **Releases → Artifacts**, espandi la sorgente di un'applicazione per vedere il repository e il commit del producer, il commit dell'SDK, il target e la catena di manifest. L'output testuale e JSON della CLI mostrano la stessa origine per singola applicazione. I campi sorgente di livello superiore del consumer continuano a descrivere la propria build. Questi sono input di build registrati; le osservazioni di avvio correnti rimangono in **Deployment state**.

Le applicazioni importate utilizzano attualmente l'installazione verificata della release **locale**. Prepara e seleziona la release consumer come descritto sopra. L'eseguibile Node, l'ABI e la piattaforma del producer devono corrispondere a quelli dell'execution owner locale, e il relativo adapter e le dipendenze devono rimanere all'interno dell'archivio. La sua directory di lavoro predefinita è il pacchetto installato. Un `cwd` esplicito può indicare dati mutabili esterni, ma non deve reintrodurre codice runtime o dipendenze da un checkout di sviluppo. Una voce `releaseFrom` non può inoltre sovrascrivere `bootstrap`, `script`, `releaseEntry`, `releaseRoot` o abilitare un watcher.

La preparazione verifica il codice senza eseguire il bootstrap del producer. I dettagli sui prerequisiti e sulla topologia rimangono sconosciuti finché la sua dichiarazione non è disponibile attraverso il normale ciclo di vita dell'applicazione; un'importazione non risolta viene segnalata esplicitamente. Quando si sostituisce una release selezionata, i controlli sulle migrazioni confrontano il pacchetto producer effettivo e i relativi file di migrazione esistenti. Una provenienza precedente mancante o migrazioni applicate modificate bloccano l'aggiornamento.

Il deployment remoto di un'applicazione importata viene rifiutato prima del provisioning o delle modifiche alle registrazioni. Richiede dichiarazioni di deployment acquisite dal producer e un owner remoto compatibile; un'importazione locale non conferisce tali capacità. Gli owner locali più datati possono eseguire il pacchetto verificato senza segnalare alcuna ricevuta di avvio. La release selezionata e i file ispezionati rimangono evidenze utili, ma nessuno dei due viene presentato come identità confermata del processo corrente.

### Montare un artefatto di release in un servizio Docker locale {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` quando un servizio come un gateway necessita di file distribuiti all'interno dell'artefatto di un'applicazione. Ad esempio, un gateway può servire la directory `dist/public` di un'applicazione vincolata chiamata `web`:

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

Dichiara `web` in `apps`. Imposta `enabled: false` quando il gateway serve i suoi file e lo stack non deve avviare alcun processo web. Il release builder include l'artefatto referenziato, verifica la dichiarazione di mount e registra gli eventuali programmi di migrazione dichiarati. La compilazione della prima release consumer non richiede alcuno stack in esecuzione né un'installazione consumer esistente.

Prima di avviare lo stack, prepara e seleziona la release consumer. Omnitron verifica il payload installato e monta la sua directory in sola lettura su `target`. La diagnosi dello stack in CLI e Console indica l'applicazione, il servizio e il target ancora in attesa di selezione. La topologia può mostrare il servizio dichiarato prima che il relativo artefatto venga installato.

### Leggere l'origine dell'applicazione in esecuzione {#read-the-executing-applications-origin}

Un'applicazione impacchettata può utilizzare il punto di ingresso pubblico `@omnitron-dev/omnitron/runtime` per associare il proprio output durevole ai byte ammessi per il suo avvio. Il normale bootstrap di Omnitron fornisce `RUNTIME_CONTEXT` tramite l'iniezione delle dipendenze di Titan prima dell'inizializzazione dei provider eager. Questo non aggiunge a Titan stesso alcuna dipendenza da Omnitron.

`InstalledRuntimeContext` ha due stati espliciti:

| Stato | Significato | Comportamento dell'applicazione |
| --- | --- | --- |
| `verified` | Il punto di ingresso compilato, il payload installato, il binding dell'SDK, l'eseguibile Node e le opzioni consentite corrispondono alla ricevuta di installazione privata. | Registra l'identità del producer e del consumer insieme al nuovo output. |
| `unavailable` | Lo sviluppo o un'installazione legacy non dispone di un contratto di origine compatibile. | Segnala provenienza sconosciuta o rifiuta un'operazione che la richiede. |

Metadati malformati, un payload modificato o un runtime non corrispondente generano `RuntimeOriginVerificationError`. Questi errori non diventano mai un contesto non disponibile. I processi figli verificati del bootstrap devono caricare i moduli compilati dalla stessa installazione verificata. Lo sviluppo su working tree mantiene il proprio percorso di caricamento ordinario.

Il contesto verificato contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Gli artefatti importati conservano la release, il manifest, l'archivio, il commit del progetto e il commit dell'SDK originali del producer. Il consumer registra separatamente la release selezionata e l'alias dell'applicazione. La preparazione locale e la generazione delle ricevute remote utilizzano la stessa mappatura dell'origine. Quando un owner compatibile verifica un binding consumer, la CLI e la Console raggruppano le sue applicazioni sotto quella release selezionata e conservano ciascun producer originale nelle evidenze espanse. Producer diversi all'interno di una stessa release consumer non vengono quindi scambiati per deployment in conflitto. Evidenze del consumer mancanti o malformate non diventano mai una selezione confermata; le ricevute di avvio legacy mantengono il loro significato originale.
Le importazioni remote restano soggette alle restrizioni di deployment descritte sopra.

`ownerAttestation` è esplicitamente `null`: la verifica del payload all'avvio non costituisce una ricevuta di avvio del process owner né una verifica continua della memoria in esecuzione. Un owner precedente può eseguire l'applicazione mentre la sua identità di avvio rimane non segnalata. L'SDK dell'applicazione non può aggiungere funzionalità dell'owner non supportate.

Per uno script compilato standalone, chiama `verifyInstalledRuntime(new URL(import.meta.url))` prima di iniziare il lavoro. Questo verifica il punto di ingresso effettivo dello script; le variabili d'ambiente, il Git HEAD di un checkout dei sorgenti e la versione di un pacchetto non sono sostituti validi. I DTO del browser possono utilizzare `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` da `@omnitron-dev/omnitron/runtime/identity` senza importare API del filesystem o di processo. Il parsing valida i sei campi di identità; non ammette un artefatto né dimostra che un chiamante abbia fornito metadati veritieri.

Per un data collector, esegui il commit di una sessione di ingestione con questo contesto prima di aprire uno stream esterno e preserva l'identità di tale sessione attraverso l'elaborazione a valle. Non rietichettare righe storiche o messaggi di un altro producer con il runtime dell'aggregatore corrente. Mantieni esplicita l'assenza di evidenze storiche.

### Impacchettare una release specifica del progetto {#package-a-project-specific-release}

Usa il punto di ingresso headless `@omnitron-dev/omnitron/release-archive` quando un progetto aggiunge il proprio manifest firmato o artefatti nativi. Popola una directory di staging pulita con i file approvati, quindi genera gli hash prima di aggiungere il tuo manifest.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rifiuta i collegamenti simbolici. Lo scrittore dell'archivio supporta inoltre collegamenti relativi interni per i grafi delle dipendenze, ordina le voci, preserva i bit di eseguibilità e rimuove i timestamp del filesystem. La creazione esclusiva protegge una release esistente quando due builder terminano contemporaneamente.

## Build e ispezione {#build-and-inspect}

Registra il progetto ed esegui il commit del relativo `pnpm-lock.yaml`. Il commit
selezionato del progetto determina il modo in cui il controller ottiene il framework.

- **Registro dei pacchetti.** Dichiara `@omnitron-dev/omnitron` in un importer del workspace.
  Il controller risolve la configurazione del registro del progetto, controlla gli archivi
  originali rispetto ai digest SHA-512 del lockfile, verifica il loro commit sorgente comune
  e controlla i file dei pacchetti installati. Un checkout affiancato di Omnitron non è
  necessario. Gli archivi devono contenere un `gitHead` completo; i pacchetti più vecchi privi
  di tale prova non possono attestare il proprio commit del framework. Le credenziali del
  registro appartengono alla configurazione del package manager, non al manifest della release.
- **Archivi del framework sottoposti a commit.** Un workspace può fissare in Git i tarball
  locali del framework. Fornisci il commit sorgente esatto con `--omni-commit <sha>`.
  Il builder della release compila indipendentemente quel commit dalla sorgente selezionata,
  confronta i contenuti dei pacchetti con gli archivi, controlla i relativi digest SHA-512
  nel lockfile e verifica i file dei pacchetti installati. Non è obbligatorio alcun provider di
  hosting o nome di branch. Un manifest scritto dal progetto consumatore non può attestare
  l'origine del pacchetto da solo.
- **Checkout collegato.** Per lo sviluppo del framework, punta i collegamenti del workspace a un
  singolo checkout di Omnitron. Il controller compila i pacchetti collegati a partire dal suo
  clone pulito. Mescolare pacchetti del framework collegati e da registro fa fallire la build.

### Leggere il risultato della build {#read-the-build-result}

Un manifest conservato indica che il packaging è terminato; non significa che la release
abbia superato i controlli. CLI e Console interpretano gli stessi esiti registrati di gate e
artefatti. `release build` esce con **0** solo quando ogni controllo registrato è stato superato
e nessun artefatto è fallito, con **1** per un controllo o artefatto fallito, e con **2** quando
i controlli sono assenti o non completati (inclusi `--skip-gates`, timeout e controlli terminati
forzatamente). Un fallimento ha la precedenza sui controlli non completati. I segnali e le
eccezioni precedenti nella build mantengono i loro normali codici di uscita diversi da zero.

La Console contrassegna una build non riuscita come fallita, mostra il motivo specifico del gate
o dell'artefatto e ne conserva l'ID della release, il manifest, i log e i singoli risultati per
la diagnosi. Il superamento dei controlli di build non autorizza il deployment: l'ammissione di
destinazione, sorgente, runtime, ruolo e ciclo di vita viene comunque eseguita al momento della
selezione della release.

### Scegliere una sorgente SDK {#choose-an-sdk-source}

La posizione del repository e l'attendibilità sono aspetti distinti. Omnitron usa Git anziché
l'API di un provider di hosting per ispezionare la cronologia dei sorgenti. GitHub, GitLab,
server privati, mirror e repository locali utilizzano lo stesso contratto. Il repository del
pacchetto ufficiale è un valore predefinito fornito dai suoi metadati, non un requisito della
piattaforma.

Mantieni le impostazioni predefinite del progetto accanto ai relativi gate di release esistenti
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

`repository` seleziona la sorgente SDK effettiva. `ref` è opzionale: un `refs/heads/...`
completo richiede che il commit esatto appartenga a quel branch; un `refs/tags/...` completo
richiede che corrisponda a quel tag. Ometterlo non implica `main`. La configurazione viene
letta dal commit selezionato del progetto. La selezione segue un unico ordine: una sovrascrittura
di build, `omnitron.framework` sottoposto a commit, quindi i metadati del repository del pacchetto
framework bloccato. I pacchetti legacy privi di metadati del repository utilizzano il repository
dichiarato dal pacchetto builder. Lo sviluppo collegato utilizza il proprio checkout collegato a
meno che non venga selezionata una sorgente esplicita. Una configurazione esplicita non valida
fallisce invece di selezionare silenziosamente un'altra sorgente.

Una sovrascrittura esplicita per singola build sostituisce tale selezione:

Tramite Console o RPC, la selezione di un altro repository SDK o la fornitura di qualsiasi
sovrascrittura d'ambiente non vuota richiede una sessione amministratore attiva e un intento
di audit durevole prima dell'avvio della build. Gli script sorgente e le impostazioni d'ambiente
per Git, package manager o interpreti possono eseguire codice come utente di sistema operativo del
controller. L'audit registra i nomi delle variabili d'ambiente, mai i loro valori. Un oggetto
d'ambiente vuoto non costituisce una sovrascrittura. Gli operatori possono comunque compilare i
progetti registrati utilizzando le impostazioni sorgente sottoposte a commit e l'ambiente
esistente del controller. La CLI locale opera con l'accesso esistente dell'utente di sistema
operativo che la invoca; la convalida dell'ambiente rimane comunque applicabile.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Le integrazioni e i moduli del browser possono convalidare la stessa richiesta con la funzione
pura `parseFrameworkSource` da `@omnitron-dev/omnitron/release-source`. Restituisce il contratto
`FrameworkSource` e rifiuta campi sconosciuti, riferimenti ambigui e credenziali; non scarica
codice né concede l'autorizzazione alla build.

La finestra di dialogo di build della Console espone le stesse opzioni sotto **SDK source**.
Le build ordinarie non richiedono campi aggiuntivi. CLI e Console segnalano il repository
selezionato, il ref e il commit esatto nell'avanzamento della build. Le sovrascritture vengono
registrate con la richiesta di build e il manifest risultante conserva il repository risolto,
il commit esatto e l'eventuale ref richiesto. La Console disabilita le sovrascritture senza
accesso amministrativo corrente o quando un controller più vecchio non segnala il supporto;
tali controller mantengono il precedente comportamento di selezione della sorgente.
Le credenziali devono rimanere nell'agente SSH o nel credential helper di Git; gli URL che
contengono password o token HTTP vengono rifiutati prima di registrare la richiesta.

I download dal registro utilizzano la configurazione, l'autenticazione e il client HTTP propri
di pnpm. Il workspace selezionato pulito fornisce `pnpm-workspace.yaml` e `.npmrc`; la
configurazione utente fornisce le credenziali, inclusi i comandi `tokenHelper` riservati
all'utente. I registri con scope, TLS e le opzioni proxy seguono la stessa precedenza dell'installazione
frozen. La verifica del download non esegue mai gli hook del ciclo di vita del pacchetto o di
`.pnpmfile`. I byte compressi originali devono corrispondere allo SHA-512 sottoposto a commit
prima che il loro contenuto possa attestare l'identità del pacchetto.

Esegui il controller in un ambiente ordinario privo di reindirizzamenti del repository o degli
oggetti Git come `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verifica dei sorgenti rifiuta queste
sovrascritture perché possono cambiare quale repository viene ispezionato. L'esecutore della
release eredita le chiavi dell'ambiente circostante. Una richiesta interna al registro che richiede
la rimozione di una chiave viene rifiutata prima di avviare un worker; un ambiente parziale non
viene trattato come un ambiente di processo isolato. I credential helper di Git e la
configurazione SSH rimangono disponibili.

### Compilare da sorgenti locali {#build-from-local-sources}

Il checkout Git locale del progetto registrato fornisce il commit selezionato; non è necessario
un servizio di hosting del progetto raggiungibile per clonare tali input locali. Usa in modo
esplicito un repository SDK locale quando il suo commit è disponibile soltanto sulla macchina di
build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Il builder crea comunque cloni puliti, esegue l'installazione frozen e i gate dichiarati e
verifica il contenuto degli archivi. Sono necessarie dipendenze preparate o un registro
accessibile; la scelta di un repository Git locale non rende disponibili i pacchetti mancanti.
Per una build completamente offline, prepara prima tali dipendenze e qualsiasi fixture dei gate.

La pubblicazione dei sorgenti è un'osservazione separata effettuata in fase di build. Un
repository locale può essere un input di build valido senza essere pubblicato in remoto. Un
errore di rete o una discendenza non disponibile corrisponde allo stato **non verificato**, non
alla prova che un commit non sia pubblicato. I soli branch di tracciamento remoto memorizzati
nella cache non attestano la pubblicazione. La policy `release.requireOnRemote` dello stack
decide se la pubblicazione remota confermata sia necessaria per il deployment. Se omessa o
impostata a `false`, la pubblicazione non è un prerequisito; una release deve comunque soddisfare
ogni altro requisito. Un valore esplicito `true` rimane applicato, anche per i producer
importati. Le sovrascritture della sorgente non saltano i gate, i controlli checksum o tale
policy. Questi stati non indicano mai dove è in esecuzione un'applicazione. L'uso offline
richiede inoltre che le sorgenti selezionate, le dipendenze e i gate dichiarati siano disponibili
in tale ambiente.

Nella Console, **Releases → Built with** e il comando CLI `omnitron release show` identificano la
sorgente del framework e il conteggio dei pacchetti. Usa `--json` sulla CLI per ispezionare le
versioni npm registrate e i digest di integrità. Su uno stack remoto, una release da registro
richiede un execution owner verificato e un target Node compatibile. Il relativo SDK
dell'applicazione rimane l'esatto grafo impacchettato identificato dal producer; non è tenuto a
condividere il commit SDK dell'owner. Un aggiornamento del solo backend può lasciare un owner più
vecchio alla guida delle applicazioni.

L'ammissione della release ottiene prove native tramite le stesse credenziali SSH registrate, la
verifica dell'host e l'endpoint privato Netron usati per l'installazione. Non deduce la
compatibilità dalla versione pubblica del daemon né richiede che un'applicazione utilizzi l'SDK
del controller. L'attuale sonda remota per il managed-owner supporta le installazioni systemd su
Linux; l'installazione locale verifica il proprio owner residente e l'eseguibile nativo
sull'host locale. Una modifica dell'owner o della concessione del controller invalida la prova.
Un owner non disponibile, un target incompleto o un daemon accoppiato provoca un rifiuto prima di
qualsiasi migrazione o riavvio dell'applicazione. Ripara la condizione indicata e ripeti il
controllo della release; modificare un build stamp non attesta la compatibilità.

Fissa `--project-commit` per riprodurre una build. Per le sorgenti collegate, `--omni-commit`
seleziona una revisione. Per i pacchetti da registro verifica l'esatto commit già fissato dai
loro archivi.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` include il bundle statico per l'ambiente gateway di quello stack. Il deployment
conserva le directory di build montate dai gateway in esecuzione e arrestati, inclusi i gateway
più vecchi che montano direttamente una build. Un collegamento `current-<project>-<stack>`
mancante non identifica un'altra build: il mount originale rimane protetto dalla pulizia di
retention. Le schede del browser esistenti mantengono l'accesso ai propri asset con hash del
contenuto quando viene pubblicata una nuova build.

`--keep-source` conserva i cloni di build dopo il successo. `--skip-gates` registra i gate come
non eseguiti; non produce una release verificata adatta a uno stack che richiede tali gate.

Per eseguire i controlli esistenti del workspace come gate di release, dichiara i nomi dei loro
script nel `package.json` del workspace. Ad esempio, imposta
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
quando entrambi gli script esistono. Ciascuno viene eseguito tramite `pnpm run` in ordine con
una scadenza per singolo gate (`1..1440` minuti interi; i gate non elencati hanno come valore
predefinito `120` minuti e ciascun `GateOutcome` registra `timeoutMs`). Nomi di gate sconosciuti
o timeout fuori intervallo fanno fallire sia l'anteprima sia la build, e il builder riverifica
la policy dei gate fissata in Git e i corpi degli script prima di ogni gate. Uno script fallito
o interrotto lascia ogni gate successivo contrassegnato come `not-run`. Usa una sola definizione
dei gate per workspace. Un progetto che fornisce sia questo elenco (o `gateTimeoutMinutes`) sia
`scripts/gates.mjs` non supera la convalida.

Leggi i risultati dei gate e l'elenco degli artefatti prima del deployment. Il manifest
descrive ciò che è stato compilato; il registro di audit del daemon descrive quale release ha
adottato uno stack.

## Capire cosa è compilato e cosa è in esecuzione {#understand-what-is-built-and-what-is-running}

Un progetto possiede più stack. Una release è una build archiviata che può essere distribuita su diversi stack; compilarla o scaricarla non avvia alcuna applicazione. Tieni separate queste osservazioni:

| Evidenza | Cosa stabilisce |
| --- | --- |
| Manifest della release | Commit sorgente, gate di build e artefatti impacchettati |
| Inventario attuale dello stack | Stato osservato dei processi, conteggio delle applicazioni e raggiungibilità dei nodi |
| Ultimo deployment registrato | Il record di audit `stack.start` più recente per quello stack |
| Attestazione | Cosa hanno misurato i probe, su quale stack e a che ora |
| Snapshot della pubblicazione Git | Il risultato registrato della pubblicazione del sorgente al momento della build; le nuove build interrogano l'origin dichiarato |

Nella Console, seleziona il progetto e apri **Release**. **Stato del deployment** elenca i relativi stack, il posizionamento, il conteggio delle applicazioni in esecuzione/configurate e l'ultimo deployment registrato. La stessa vista compare nei dettagli della release e dello stack. I collegamenti di stack e release connettono queste viste. L'elenco degli artefatti conteggia lo spazio di archiviazione sul controller, all'interno del filtro del progetto selezionato. Non è un conteggio dei deployment attivi. **Carico elevato dell'host** registra una media di carico a cinque minuti dell'host di build superiore al numero di core della CPU al termine dei controlli; i risultati dei gate rimangono separati.

Ad esempio, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrivono due stack configurati con il solo stack remoto in esecuzione. Una release storica accanto a `test` non dimostra che quei processi utilizzino ancora quella build dopo gli aggiornamenti successivi. Gli owner aggiornati segnalano ricevute di avvio verificate: l'ID della release, lo SHA-256 del manifest originale, lo SHA-256 dell'artefatto, l'ID di avvio e l'ora della verifica viaggiano insieme a ciascuna osservazione del processo. La Console mostra **Release di avvio verificata** solo quando ogni applicazione osservata in esecuzione dispone di evidenze di avvio complete e coerenti. Peer mancanti, owner legacy, manifest in conflitto e release miste rimangono espliciti. Una ricevuta identifica l'artefatto ammesso all'avvio; non ispeziona continuamente il codice già caricato in memoria. Non dedurre mai l'identità di avvio dall'ultimo record di audit, dal nome di una directory o da un marcatore della cache di build. Un nodo irraggiungibile o una richiesta di inventario fallita rimane sconosciuto, non arrestato o vuoto. Le ricevute di avvio si fidano del nodo, del suo process owner e del filesystem locale; non sono attestazioni remote firmate contro un host compromesso o un altro processo con gli stessi privilegi dell'utente del sistema operativo.

L'owner segnala inoltre la `generation` corrente dell'applicazione, indipendentemente dal `launchId` della relativa ricevuta. Il lettore condiviso richiede che questi corrispondano quando l'owner fornisce una generazione. Questo copre thread worker, pool di processi e applicazioni solo worker prive di un singolo PID principale; `pid: null` non significa che tale applicazione si sia arrestata. La sostituzione di un processo figlio invalida la ricevuta corrente. Per le applicazioni installate, la sostituzione automatica ripete la verifica originale dell'eseguibile e dell'ambiente del loader prima di avviare il nuovo processo. Una volta stabilizzata l'appartenenza, l'owner ricontrolla la release installata e conferma esclusivamente gli esatti figli del supervisore e worker del pool attivi osservati durante l'intera verifica. Un file modificato, un'ammissione fallita, un worker mancante o un arresto concorrente mantengono il motivo esplicitamente **non segnalato**. Il normale riciclo dei worker può quindi riottenere una ricevuta verificata senza riavviare l'intera applicazione. Un ridimensionamento completato solo parzialmente può confermare i membri effettivi; la readiness e il numero di worker richiesti rimangono osservazioni separate.

Una generazione obsoleta o malformata non può essere recuperata da un PID positivo. Gli owner più vecchi privi di una generazione mantengono la lettura basata sul PID; le applicazioni senza un PID principale rimangono **non segnalate** finché un owner aggiornato non può osservarne l'avvio. Un solo aggiornamento del backend non può inventare questa evidenza mancante. Per gli stack distribuiti, ciascuna replica fisica porta con sé la propria generazione e ricevuta; una riga aggregata non sostituisce mai una replica non disponibile.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Questo comando in sola lettura utilizza lo stesso modello della Console. Un codice di uscita `0` significa che le osservazioni disponibili risolvono il report; `2` indica evidenze incomplete, incluse una release corrente non segnalata o cronologia/inventario non disponibili; `1` indica un errore del comando. L'output JSON separa `inventory`, `history` e `runningRelease` per singolo stack. I formati JSON più vecchi di `list` e `show` conservano `deployedOn` per compatibilità e ne identificano il significato con `deploymentEvidence: "audit-history"`.

Quando mancano le evidenze di avvio o un'installazione potrebbe essere cambiata, usa **Ispeziona i file installati** nella riga dello stato del deployment dello stack, oppure `--inspect-installed` nella CLI. Si tratta di un'operazione esplicita in sola lettura disponibile per i visualizzatori; non viene mai eseguita durante il polling dello stato e non riavvia mai le applicazioni. Il nodo vincola la propria lettura a osservazioni fresche dell'owner relative al processo, all'ora di avvio e all'entry point, quindi calcola l'hash degli archivi conservati e del bootstrap corrente. Il controller confronta lo SHA-256 dell'archivio **e il conteggio dei byte** con ogni manifest di progetto corrispondente.

Il risultato separa una release di base conservata dalle modifiche installate. Un bootstrap modificato o una diversa build del framework segnalata risulta **modificato**. Gli artefatti riutilizzati possono corrispondere a più release: tutti i candidati restano visibili come ambigui. Un bootstrap corrispondente costituisce solo una verifica parziale dell'installazione; altri file e la memoria caricata non sono stati verificati. Le osservazioni su disco non creano mai ricevute di avvio. Archivi mancanti, backend dei nodi non supportati, build stamp non disponibili, errori del catalogo e modifiche avvenute durante l'ispezione restano espliciti, anziché trasformarsi in una falsa corrispondenza. L'output JSON aggiunge una collezione `installed` separata senza modificare `runningRelease`; anche modifiche, ambiguità o ispezioni incomplete terminano con codice di uscita `2`.

L'ispezione è limitata: una scansione per nodo, al massimo 32 handle applicativi, otto archivi per installazione, 512 MiB per archivio e 2 GiB di input di archivi per nodo. I sottoprocessi degli archivi hanno una scadenza di dieci secondi e un output limitato; l'attività su disco del nodo ha una scadenza di 45 secondi. Uno stack ispeziona al massimo 16 nodi con quattro richieste concorrenti e segnala eventuali nodi esclusi dal budget temporale. Installazioni più grandi o sorgenti mancanti richiedono un'indagine di integrità separata. Dal visualizzatore non vengono accettati percorsi di file, variabili d'ambiente o contenuti di archivi.

L'etichetta neutra **Cronologia: test** indica un deployment registrato. **Git: pubblicazione registrata** indica che il manifest ha registrato un risultato positivo di pubblicazione del sorgente. **Git: sorgente non pubblicato** indica che ha registrato un risultato negativo, incluso un sorgente esplicitamente locale. **Git: non verificato** indica che il builder non è riuscito a stabilire la pubblicazione. Queste etichette descrivono le evidenze del sorgente, non l'esecuzione su localhost, lo stato di caricamento nell'artifact store o la disponibilità attuale di un server Git.

Le nuove build interrogano i branch e i tag attuali dell'origin dichiarato. I riferimenti remoti in cache da soli non possono stabilire la pubblicazione. I manifest più vecchi conservano l'osservazione più debole di tracciamento remoto effettuata dal loro builder; aggiornare la Console non rafforza né riscrive tali ricevute. Ricompila per ottenere la nuova osservazione. La policy di stack esistente `requireOnRemote` continua a valutare il risultato registrato in modo che un aggiornamento non invalidi silenziosamente le release fissate o i rollback.

Le configurazioni importate mantengono il proprio namespace di runtime. Lo stato del deployment associa tale namespace al progetto/stack canonico e sceglie il record più recente. Record in conflitto o timestamp non validi rimangono un'incertezza esplicita; non è necessaria alcuna registrazione aggiuntiva del progetto.

L'entry point sicuro per il browser `@omnitron-dev/omnitron/release-reading` esporta `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` per altri client. Compone le API esistenti di stack e audit senza effettuare provisioning, avvii, arresti o deployment.

## Identità delle dipendenze {#dependency-identity}

Per lo sviluppo locale dell'SDK, esegui `omnitron sdk init` per installare o aggiornare l'hook pnpm gestito. Gli override relativi `file:` e `link:` vengono risolti dal workspace consumatore nel profilo di sviluppo, incluse le dipendenze transitive. Usa `omnitron sdk registry` per i pacchetti pubblicati oppure `omnitron sdk vendored` per gli archivi committati.

Il bundle locale trasporta i pacchetti del workspace e gli override locali di archivi `file:`. Chiede a pnpm gli override effettivi, convalida il nome del pacchetto di ciascun archivio e ne registra versione e SHA-256 in `BUNDLE.json`. La destinazione installa esattamente quei byte. Un archivio mancante o un archivio al di fuori del proprio workspace sorgente fa fallire la build invece di selezionare silenziosamente il pacchetto pubblicato. La copia viene verificata nuovamente prima del completamento del bundle; la modifica di un archivio durante l'impacchettamento fa fallire la build. Anche il contenuto degli archivi, la configurazione di risoluzione e i lockfile partecipano alla cache di build dell'applicazione, incluse le sostituzioni a parità di versione.

Le dipendenze dirette e le dipendenze opzionali utilizzano lo stesso override dei consumatori transitivi. Anche gli override delle versioni del registry vengono mantenuti. I binari specifici della piattaforma vengono installati sulla destinazione; un albero `node_modules` di macOS non viene mai copiato su Linux. Dopo aver pubblicato una dipendenza su npm, aggiorna la sua versione e il lockfile, rimuovi il suo override di archivio locale e verifica un'installazione pulita prima del deployment.

### Verificare una dipendenza dal registry {#promoting-a-dependency-from-npm}

Per una release coordinata di Xec o Kysera, confronta ogni versione esatta con lo SHA-512 salvato da chi ha effettuato la pubblicazione. Un caricamento accettato, un tag di distribuzione e un tarball scaricabile possono diventare visibili in momenti diversi. Scarica per nome del pacchetto e versione esatta da una cache pulita per esercitare lo stesso indice di un'installazione. Se questa lettura restituisce `ETARGET` dopo che npm ha accettato il caricamento, conserva la ricevuta originale e riprova la lettura man mano che l'indice del registry si aggiorna.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Confronta lo SHA-512 dei byte scaricati sia con l'integrità del registry sia con la ricevuta di preparazione (Omnitron 0.4.47 fissa Xec `0.13.11` e Kysera `0.10.8`). Una volta che l'intero batch corrisponde, aggiorna insieme i manifest e il lockfile. Mantieni qualsiasi eccezione di età minima della release circoscritta a una versione esatta e verificata del pacchetto. Esegui due build da checkout puliti separati con lo stesso eseguibile Node, la stessa versione di pnpm e lo stesso target. Confronta il runtime, gli archivi dell'applicazione e gli asset statici, quindi testa l'ammissione degli archivi risultanti rispetto al runtime di destinazione. Le registrazioni delle release attive continuano a fare riferimento ai loro digest originali.

### Seguire un trasferimento remoto {#following-a-remote-transfer}

Apri **Deployment** nel workspace del progetto oppure esegui `omnitron --json stack progress <project> [stack]`. Ogni avvio remoto di uno stack assegna un unico ID di operazione al provisioning e alla distribuzione sui relativi nodi. Espandi **Dettagli del trasferimento** per copiare tale ID, il timestamp o la release selezionata. Due stack che condividono un host e un nome applicazione hanno osservazioni separate. Il report più recente per ciascuno stack, nodo e applicazione viene mantenuto nella memoria del controller. Un controller precedente può fornire report privi di identità del workspace. La Console li mantiene dietro un controllo esplicito. Usa **Audit** per gli avvii registrati e **Release** per le evidenze su quale artefatto abbia caricato un processo.

## Convalidare i checkout sorgente collegati {#validate-linked-source-checkouts}

Le applicazioni in sviluppo possono condividere un checkout gemello di Omnitron. Il release builder riproduce quel layout relativo con cloni puliti di commit fissati. Gli strumenti dell'applicazione possono utilizzare la stessa convalida tramite l'entry point solo Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Il planner rifiuta più root sorgente esterne, target non appartenenti al workspace e layout che fuoriescono dalla directory di build isolata. Gli strumenti devono inoltre verificare che i collegamenti installati e i manifest dei pacchetti esistano. Le dipendenze pubblicate non richiedono alcun layout con checkout gemello. Non sostituire questa convalida con un conteggio consentito di collegamenti: l'aggiunta di un modulo del framework non modifica la riproducibilità di un layout.

Quando si verifica un lockfile predecessore con patch durante una prima transizione verso un registry con scope, `@omnitron-dev/omnitron/source-layout` esporta anche `previousPrismLayout(lockfile, selector, digest)` (che richiede un selettore esatto `'@omnitron-dev/prism@<semver>'` e un digest SHA-256 di 64 caratteri esadecimali corrispondente a `patchedDependencies` del lockfile e a `patch_hash` di ogni snapshot di Prism). `readReleaseGraph` e `readFrameworkLayout` continuano a rifiutare tutte le patch locali `@omnitron-dev/*` sulle release candidate.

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

Un'attestazione registra ciò che le probe hanno rilevato riguardo a una release su uno stack specifico.
Il solo successo della build non garantisce che l'applicazione distribuita funzioni.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara le probe proprie della release sul nodo dello stack e le esegue
sotto il relativo lease di distribuzione. Il progetto fornisce l'implementazione delle proprie probe.
Il daemon registra i risultati e la provenienza dei sorgenti delle probe.

Per inviare invece un risultato già raccolto:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utilizza una sola modalità di input: `--on-node` oppure `--from`. Il daemon verifica la
validità temporale dell'attestazione rispetto alla cronologia delle distribuzioni. Un fallimento registrato di una probe rimane un
fallimento; salvare il risultato non lo trasforma in un gate superato.

## Spostare una release tra macchine {#move-a-release-between-machines}

Configura `releaseStore` nella configurazione del daemon e conserva la relativa credenziale
nel vault. I comandi di trasferimento utilizzano l'artifact store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull verifica la release ricevuta prima di renderla disponibile localmente.
`--root <dir>` modifica la directory root locale delle release. `push --repair` riscrive gli oggetti
quando uno store risulta danneggiato; si tratta di un'operazione di riparazione esplicita.

### S3 privato su un nodo di build {#private-s3-on-a-build-node}

Un singolo bucket S3 può servire builder su macchine diverse. Utilizza il suo endpoint HTTPS quando i builder possono raggiungerlo direttamente. Per un servizio MinIO associato all'interfaccia di loopback, configura il builder sull'host di archiviazione con il suo endpoint locale. Sugli altri builder, aggiungi una rotta SSH verso lo stesso bucket nella configurazione del daemon. Omnitron utilizza Xec per aprire un socket di forwarding privato per ciascun trasferimento. La CLI, i job di build e la Console usano la stessa configurazione.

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

L'account di servizio SSH necessita soltanto del forwarding locale verso l'indirizzo loopback numerico e la porta dichiarati. Limita la sua chiave a tale destinazione. Mantieni disabilitati le sessioni shell, l'agent forwarding, i PTY e il forwarding remoto. Una chiave privata cifrata può indicare una voce del vault in `ssh.passphrase`. Prima di abilitare la rotta, verifica il fingerprint del server SSH tramite la registrazione del nodo o un altro canale attendibile. La chiave S3 controlla l'accesso in modo indipendente. Limita l'ambito di un writer agli oggetti del proprio progetto e concedi ai reader solo l'accesso necessario per recuperare le release verificate.

Esegui `omnitron release preflight` oppure apri **Releases → Build a release** per visualizzare la destinazione configurata. Questa ispezione legge la configurazione. Conferma l'effettiva consegna pubblicando una release verificata, eseguendone il pull su un altro host e confrontando l'SHA-256 dell'indice. Una rotta SSH chiusa interrompe il trasferimento. Ripetere l'operazione controlla l'indice S3. Gli endpoint loopback su macchine diverse puntano a servizi separati a meno che la rotta non sia configurata. Aggiorna tutti i client partecipanti prima di introdurre la configurazione SSH opzionale o di scrivere indici in formato 2 in un bucket condiviso.

Per uno store condiviso, rilascia credenziali di scrittura indipendenti per il prefisso di ciascun progetto e credenziali di sola lettura ai relativi consumer. Concedi ai writer operazioni PUT condizionali e GET sugli oggetti del proprio progetto. Mantieni l'identità amministrativa sull'host di archiviazione. Valida l'accesso con una release sintetica prima di assegnare un profilo operativo. Un reader non deve riuscire a scrivere, un builder non deve riuscire a scrivere nel prefisso di un altro progetto e una GET anonima di un indice noto deve fallire. Confronta il digest effettivo dell'indice e i byte dell'archivio dopo un pull su ciascun host partecipante e dopo un trasferimento interrotto.

Un account OpenSSH di solo forwarding può utilizzare `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Disabilita il forwarding di socket Unix e il reverse forwarding, l'agent forwarding, X11 e l'allocazione PTY per questo account. Rilascia una chiave separata per nodo e rendi le chiavi pubbliche autorizzate leggibili dall'account. Conferma la policy effettiva tramite `sshd -T -C` e testa sia una destinazione consentita sia una rifiutata. Conserva le credenziali SSH e le credenziali S3 nei rispettivi vault dei nodi.

Verifica il supporto di sicurezza del server S3 oltre alla sua compatibilità con le scritture condizionali. L'immagine archiviata di MinIO Community di settembre 2025 accetta scritture contraffatte con trailer non firmati nelle condizioni documentate nell'avviso del fornitore. Un bucket isolato e una rete privata non verificano la firma di una richiesta. [Avviso di sicurezza MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservare gli artefatti recuperabili {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Senza `--yes`, prune segnala ciò che rimuoverebbe. Tramite RPC (`OmnitronRelease.prune`)
e nella Console in **Releases → Prune**, l'eliminazione richiede il digest `review`
esadecimale di 64 caratteri restituito dall'anteprima (il parametro legacy `apply: true` viene rifiutato) e supporta
la limitazione per singolo progetto. Il pruning applicato protegge le release indicate dai record di
distribuzione più recenti e dalle selezioni attive dello stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ed evidenze di worker
o consumer). Se tale cronologia non è disponibile
o una release registrata non ha identità, il normale pruning applicato viene rifiutato. Questa
protezione non attesta l'identità del processo corrente; conserva esplicitamente gli artefatti
di ripristino e verifica le distribuzioni out-of-band prima dell'eliminazione.

Conservare un artefatto è solo una parte del ripristino. Un'applicazione precedente
deve comunque essere compatibile con lo schema corrente. Consulta
[Idoneità alla produzione](../deployment/production-readiness.md).

## Integrazione degli strumenti di progetto {#project-tool-integration}

Le probe specifiche dell'applicazione e gli strumenti per gli account appartengono al repository
dell'applicazione. Omnitron fornisce il trasporto verso i nodi, il coordinamento delle distribuzioni e
gli indirizzi dei container.

L'ambiente del container utilizza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. Il namespace
deriva dal nome registrato del progetto, convertito in maiuscolo con la punteggiatura sostituita
da underscore. I valori utilizzano il prefisso effettivo dei container dello stack. Un progetto
denominato `sample` riceve quindi `SAMPLE_PG_CONTAINER`, anche se i suoi
container utilizzano un prefisso personalizzato.

Questo contratto consente a un'applicazione privata di rimanere un banco di prova per l'integrazione
senza rendere la propria identità parte del framework.

Gli strumenti TypeScript lato operatore possono importare `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` da `@omnitron-dev/omnitron/operations`.
Questo è un entry point server/CLI: tienilo fuori dai bundle del browser e lascia che il
daemon conservi le credenziali di trasporto nel proprio vault. Le normali pipeline CLI e Console
rimangono l'interfaccia per eseguire e tracciare le distribuzioni.

### Verificare una ricevuta di distribuzione {#deployment-target}

Una Pipeline può terminare con successo dopo aver preparato una build. Per stabilire se abbia
anche attivato l'applicazione prevista, controlla separatamente il target salvato e la
ricevuta di esecuzione. Gli helper in
`@omnitron-dev/omnitron/deployment-target` rispondono a tre domande.

| Domanda | Verifica |
| --- | --- |
| È questa la rotta prevista? | `registeredDeploymentTarget` legge `OMNITRON_DEPLOYMENT_TARGET` da un singolo step Xec incondizionato senza tentativi ripetuti né dipendenze. Il target associa progetto, stack, ID nodo, commit operatore, revisione e digest dell'artefatto. Il nodo deve corrispondere allo step. |
| È questa la richiesta revisionata? | `matchesDeploymentRequest` confronta gli ID dell'esecuzione e della Pipeline, la revisione attesa della definizione, il target e il digest opzionale di revisione. Un'esecuzione parametrizzata non può qualificarsi. |
| Ha segnalato l'attivazione? | `deploymentConfirmed` richiede il successo dell'esecuzione e del singolo step Xec, codice di uscita zero e una riga JSON finale contenente solo `status: "confirmed"` e il `deployment` corrispondente. |

Utilizza `checkedDeploymentCatalog` sui primi due risultati del discovery con ambito limitato.
Rifiuta le righe non correlate provenienti da controller precedenti che ignorano l'ambito.
Una rotta salvata non conferisce alcuna autorità. Per lo stato corrente dei processi, consulta
[la release in esecuzione](#understand-what-is-built-and-what-is-running).

## Riferimento dei comandi {#command-reference}

| Comando | Scopo |
| --- | --- |
| `omnitron release build <project>` | Compila i commit fissati del progetto e del runtime |
| `omnitron release list` | Elenca gli artefatti del controller e la cronologia delle distribuzioni registrate |
| `omnitron release status <project>` | Osserva il posizionamento sullo stack, lo stato dei processi e la cronologia separata delle distribuzioni |
| `omnitron release show <id>` | Ispeziona commit, gate e artefatti |
| `omnitron release attest <id>` | Registra i risultati delle probe per uno stack |
| `omnitron release push <id>` | Carica nell'artifact store configurato |
| `omnitron release pull <id>` | Recupera e verifica una release archiviata |
| `omnitron release prune` | Visualizza in anteprima o applica la conservazione |

Usa `--help` su un comando per ottenere il set completo delle sue opzioni.

## Preparare senza danneggiare la release in esecuzione {#prepare-without-damaging-the-running-release}

L'installazione remota dell'applicazione utilizza una directory separata identificata dalla versione
del pacchetto e dal digest dell'artefatto. Reinstallare una versione del pacchetto non cancella la
directory attualmente in esecuzione. Un trasferimento non riuscito, una convalida dell'archivio o una verifica del target fallita
lascia al loro posto i file esistenti dell'applicazione. Le release verificate non installano mai
pacchetti all'arrivo. Il percorso esplicito legacy per il bundle di sviluppo prevede controlli separati di
installazione ed engine; non rappresenta un fallback per una release verificata rifiutata.

La ricevuta di installazione registra l'SDK e il payload dell'applicazione invariati,
le identità di producer e consumer, il target di esecuzione esatto e il binding fisico del
proprietario. Il riutilizzo della ricevuta di un altro proprietario viene rifiutato anche quando i byte del suo SDK
corrispondono. La preparazione non valuta alcun modulo dell'applicazione. Una voce installata
deve superare il controllo della ricevuta prima dell'introspezione di bootstrap o dell'esecuzione di script;
una ricevuta mancante o modificata non può trasformarla silenziosamente in un'app di sviluppo.

Per ciascun nodo, tutti gli artefatti selezionati devono essere installati e migrati con successo prima di pubblicare le nuove definizioni di avvio. Se una preparazione fallisce, nessun candidato su quel nodo viene attivato. Eventuali migrazioni precedenti riuscite potrebbero aver già effettuato il commit: non si tratta di una transazione distribuita tra i database delle applicazioni. Utilizza modifiche allo schema retrocompatibili e backup verificati dei database.

La pubblicazione preserva le definizioni delle applicazioni esterne alla distribuzione selezionata, aggiorna i percorsi delle release del contratto esplicito di aggiornamento dell'host mantenendone gli hook e scrive i file di avvio privati tramite sostituzione atomica dei file. Uno snapshot privato di registrazione sul nodo supporta il ripristino della configurazione precedente dopo un errore di pubblicazione o registrazione. Una pubblicazione multi-file può essere interrotta; il preflight dell'aggiornamento dell'host rifiuta configurazioni incoerenti. Il ripristino della configurazione non dimostra di per sé che i processi in esecuzione siano stati riportati alla versione precedente; ispeziona lo stato di salute dell'applicazione e l'esito della distribuzione.

### Compilare in anticipo rispetto al checkout in esecuzione {#published-source}

Supponiamo che un checkout registrato e pulito debba rimanere alla revisione A mentre il suo
branch pubblicato è pronto per la revisione B. Per una singola operazione `xec update stack-auto`,
inserisci un oggetto `publishedSource` sotto `builder` in una policy privata separata.
Richiede esattamente tre campi.

| Campo | Evidenza richiesta |
| --- | --- |
| `localCommit` | SHA completo di A. Il branch di cui è stato effettuato il checkout, il relativo ref del branch locale e HEAD devono coincidere. |
| `commit` | SHA completo di B, un commit diverso che discende da A. Il ref locale di tracking remoto e il branch annunciato dal remoto devono entrambi puntare a B. |
| `remoteSha256` | SHA-256 in minuscolo dell'URL di fetch approvato, senza newline finale. Il remoto deve avere un solo URL di fetch e un URL di push identico. |

L'emittente compila uno snapshot pulito dal ref di tracking verificato, lasciando
al loro posto il checkout registrato e le relative dipendenze. Una modifica a una delle due
revisioni o al remoto prima dell'invio blocca l'aggiornamento. Mantieni la stessa
policy per la revisione, la preparazione, l'attivazione e la riconciliazione dopo una risposta
persa. Una successiva modifica al branch non può indicare se un'operazione inviata
sia stata eseguita. Ispeziona la relativa ricevuta prima di prendere un'altra decisione.

Questa modalità esclude `--watch`. Ometti `publishedSource` per seguire il branch
locale. Per un passaggio di consegne del backend, verifica separatamente eventuali
[ricevute di mount storiche](./backend-handoff.md#historical-mounts).

### Test selettivi, build su issuer e bundle offline {#selective-tests-and-issuer-builds}

- **Anteprima ed esecuzione selettiva dei test:** visualizza in anteprima quali test gate verrebbero eseguiti da una build a una revisione fissata prima di avviarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passando il `--test-scope <digest>` restituito, la build viene vincolata a quella selezione esatta; tieni presente che i cloni shallow privi della cronologia `--test-base` non possono dimostrare un insieme di file interessati). I progetti che implementano gate selettivi espongono
  `scripts/gates.mjs --only=...`. Gli stack che importano artefatti di producer possono inoltre
  applicare `release.requiredProducerGates` in `StackReleaseRequirements`.
- **Build su issuer e bundle di registro offline:** delega la build della release a
  un nodo issuer registrato con `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (oppure ispeziona il piano di build con `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Per build su issuer Linux x64 prive di accesso diretto al registro, fornisci un
  mirror offline verificato tramite `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifica della sottoalberatura web offline e di `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica sia `subtree: { directory, manifestSha256, artifactSha256 }`
  per le build web statiche sia `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) per gli artefatti nativi.
- **Adozione dell'SDK vendored e preparazione al rollback:** effettua il vendoring di una revisione pulita di Omnitron
  con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  e adottala tramite `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Prima di passare uno stack consumer a una nuova release dell'SDK sul registro, prepara il relativo
  snapshot di rollback con
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  quindi ispeziona il token preparato risultante con
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` e `--check` si escludono a vicenda, e `--previous` richiede
  `--registry-artifacts`).

### Pool di asset statici immutabili {#immutable-static-asset-pools}

Per evitare errori `ChunkLoadError` quando gli utenti mantengono schede aperte tra un deployment del frontend e l'altro, conserva gli asset con hash precedenti nel pool di asset immutabili dell'host in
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
dell'intera directory. La pubblicazione rifiuta le collisioni di URL con byte diversi,
registra un manifest pendente durevole per il ripristino da crash e restituisce autentiche risposte `404`
con `Cache-Control: no-store` per gli asset assenti (mai un fallback HTML
SPA). Gli script di deployment lato server possono utilizzare `RemoteDeployer.carryPreviousBuildForward`
(con ambito limitato al proprietario), `immutableAssetsRoot(owner)`, `publishLocalAssets` e
`verifyLocalAssets` (`LocalAssetProof`) da
`@omnitron-dev/omnitron/operations`.

### Preparazione in staging di un gateway mentre il vecchio sito serve il traffico {#prepare-gateway}

Per un gateway diretto, richiedi lo staging durante la **prima** consegna di Files.
Da un checkout del controller già compilato e con una policy applicativa revisionata, fermati
alla fase di preparazione per ispezionare il risultato prima di effettuare il passaggio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparazione verifica l'albero candidato mentre il sito originale rimane attivo.
Una preparazione esistente mantiene i propri input originali. All'attivazione, la
transizione `preserve` controlla l'infrastruttura in esecuzione e gli alberi sorgente
e destinazione revisionati. Un ripristino alla versione precedente controlla inoltre la generazione selezionata.

Se la release modifica un singolo modulo OpenResty esistente, entrambi i peer devono supportare
`--stage-gateway-lua`. Includilo insieme a `--stage-direct-gateway` nella
prima preparazione. Può cambiare un solo file regolare `lua/<name>.lua` con permessi `0644`
nell'albero montato. La directory deve rimanere montata in sola lettura
nello stesso container del gateway.

Durante l'arresto trattenuto, il destinatario verifica i byte montati, testa la
configurazione e consente un unico reload dopo la validazione. Deve osservare worker
sostitutivi stabili sotto lo stesso processo master. Il fencing di manutenzione del gateway utilizza
operazioni compare-and-set in Lua su Redis sulle chiavi di deploy e avviso, e sia gli aggiornamenti dell'host sia i
rollout delle applicazioni verificano `/` e `/api/main/health` (richiedendo JSON
`status: "online"` e rifiutando un fallback HTML SPA) sotto un'unica generazione del gateway
e un unico token di probe. L'invio del rollout applicativo utilizza
`OmnitronProject.dispatchReviewedRelease` (vincolando contatori monouso di tentativi del controller
in modo che un invio interrotto possa riprendere in sicurezza una sola volta, richiedendo 3 nuove
osservazioni di integrità a distanza di almeno 5 secondi l'una dall'altra e verificando gli handle `builder.sdk` e del
pool di worker); i deployment automatici su Linux possono essere eseguiti anche tramite
`pnpm exec xec update deploy <policy>`. Se manca una risposta o i worker
divergono, conserva entrambe le build, il record di arresto e il journal del destinatario. Riconcilia
l'operazione prima di intraprendere un'altra azione. Non ripetere il reload.

Se un caricamento su gateway diretto viene rifiutato prima della pubblicazione, la CLI ricevente termina
con `GATEWAY_UPLOAD_REFUSED` e conserva il journal del destinatario senza modificare
il selettore attivo né le applicazioni in esecuzione. Sia il controller sia la CLI
ricevente possono riesaminare un singolo nuovo tentativo solo per i file statici:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Ometti `--stage-direct-gateway` e `--stage-gateway-lua` in fase di revisione e nuovo tentativo; Xec
recupera gli input di staging originali dal journal di preparazione. La revisione verifica
la richiesta originale, entrambi gli alberi applicativi installati sul destinatario, il selettore
attivo e le evidenze del rifiuto (il protocollo 1 controlla il singolo caricamento rifiutato non alterato
verificando che corrisponda a dimensione dell'archivio e SHA-256; il protocollo 2 verifica il sigillo
tipizzato del rifiuto). Il nuovo tentativo esegue lo staging del solo albero statico senza reinstallare le applicazioni,
commutare il selettore o ricaricare il gateway.

Per uno stack locale su working tree con container preservati, consulta
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) per revisionare e
attestare una singola modifica locale `lua/*.lua` rispetto ai commit Git e ai file montati attivi.
Dopo un avvio a freddo su uno stack locale disabilitato senza monitor infrastrutturale
attivo, esamina prima i container trattenuti con
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (che
imposta `coldGateway: true` e richiede un `--review <digest>` esplicito per registrare
`retainedGatewaySha256`), quindi esegui
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
La conferma del gateway a freddo mantiene le applicazioni ferme (`savedStart: null`,
`launch: "separate-review-required"`) e non autorizza un avvio, un aggiornamento
SDK, un backup o una migrazione del database.

`omnitron fleet publish-assets` conserva separatamente gli asset pubblici immutabili.
Scegli un ID nodo o `--local` e fornisci `--request` con il proprietario e gli
inventari sorgente fissati. La ricevuta riporta i file aggiunti e riutilizzati.
Ciò permette di mantenere disponibili per i browser i vecchi chunk con hash anche dopo una commutazione.

Il protocollo di deployment utilizza comandi nascosti sul destinatario eseguiti come account di servizio
registrato, con descrittori di archivio privati `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
limite di 512 MiB) e controlli sull'identità del descrittore prima della pubblicazione:
`omnitron fleet verify-published` verifica entrambi gli alberi applicativi installati e le
evidenze del proprietario, `omnitron fleet probe-static` controlla l'account di servizio e la
directory di lock privata, `omnitron fleet receive-static` trasmette in streaming e valida
l'archivio via stdin, `omnitron fleet review-static` ispeziona in sola lettura le evidenze del rifiuto,
`omnitron fleet select-static` controlla o commuta il selettore diretto e
`omnitron fleet gateway-operation` gestisce una pubblicazione approvata. Esegui il
workflow di deployment revisionato invece di invocare manualmente questi worker. Consulta la
[guida all'aggiornamento dell'host](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md).

Per le migrazioni additive di PostgreSQL che richiedono lo staging di una release di ripristino
compatibile sullo stesso SDK (`xec recovery-handlers`), la verifica dei programmi storici di
migrazione da registro (`reviewRegistryCliRelease`) e il coordinamento di un data owner
PostgreSQL registrato (`xec migrate-release`), consulta
[Migrazioni PostgreSQL additive revisionate](./migrations.md#reviewed-additive-postgres-migrations).

### Verifica del successivo avvio del demone {#verify-daemon-startup}

Prima di un aggiornamento controllato del demone, Omnitron confronta l'inventario in esecuzione con la configurazione che un nuovo demone caricherebbe da disco. Applicazioni mancanti o percorsi di release obsoleti fanno fallire il controllo preliminare prima di arrestare il demone. L'eseguibile Node effettivo di un demone avviato tramite fork viene acquisito e riutilizzato per il riavvio controllato, senza modificare il collegamento Node globale dell'host. Gli aggiornamenti systemd preservano il binding del runtime dell'unità acquisita. I controlli di integrità specifici dell'applicazione devono essere superati dopo il ripristino.

I nuovi nodi privi di un runtime utilizzano per impostazione predefinita Node 22.23.4. I runtime esistenti non vengono sostituiti globalmente da un deployment. Verifica la compatibilità del motore dell'applicazione e utilizza una configurazione del runtime o del supervisore con ambito esplicito quando aggiorni un host su cui è in esecuzione altro software.
