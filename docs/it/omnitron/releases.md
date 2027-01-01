---
id: "it/omnitron/releases"
slug: "/it/docs/omnitron/releases"
title: "Release e verifica"
description: "Compila da commit di progetto e runtime fissati, verifica gli artefatti, attesta su uno stack e mantieni un percorso di ripristino."
locale: "it"
canonicalId: "omnitron/releases"
canonicalSha256: "be73707090a3aaf6"
---

# Release e verifica {#releases-and-verification}

`omnitron release` separa la compilazione di un artefatto dalla sua distribuzione. Una release
registra il **commit di progetto** e il **commit di Omnitron** usati per compilare le sue
applicazioni. La compilazione viene eseguita in cloni puliti e salva i relativi gate, gli artefatti
e il manifest.

## Sviluppo locale con SDK e distribuzioni da registry {#local-sdk-development-and-registry-deployments}

[Configura il registry](../getting-started/package-registry.md#project) per il tuo workspace. Fornisci al build runner un reader separato. Verifica che le versioni fissate siano disponibili prima di creare una release.

Esegui il commit delle versioni esatte della piattaforma nel tuo catalogo pnpm e del lockfile
del registry risultante. Con un checkout locale del framework, `omnitron sdk init` prepara un piccolo
hook pnpm per il repository consumer. Esegui il commit di tale hook e del relativo lockfile aggiornato.
Arresta le applicazioni del working tree prima di cambiare le loro dipendenze installate.
Dal workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Il comando compila i pacchetti selezionati e ne verifica la risoluzione fisica
tra gli importer del workspace. Un profilo privato in `.omnitron/dev-sdk` fornisce
gli override locali e il lockfile pnpm alle normali installazioni, ai comandi di test e agli IDE.
Mantieni il comando in esecuzione mentre modifichi la piattaforma. Monitora le modifiche ai sorgenti,
attende il completamento corretto delle compilazioni, quindi aggiorna le applicazioni online interessate la cui
watch policy è abilitata nello stack locale specificato. Un frontend Vite può servire i moduli
compilati dei pacchetti selezionati tramite il normale percorso HMR. Ometti `--stack`
per gestire manualmente il ricaricamento delle applicazioni. Usa `--no-watch` per installare il profilo
separatamente. Riprendi con `omnitron sdk dev --stack dev`. La selezione salvata persiste,
ma il watcher è un processo in foreground: si arresta quando quel comando termina.

La modifica della selezione conserva innanzitutto l'installazione delle dipendenze corrente e
gli output di compilazione in `OMNITRON_DEV_CACHE`. Questa copia di ripristino è separata dai
backup dei database delle applicazioni: consente a `sdk recover` di ripristinare gli esatti
byte precedenti dell'SDK senza una ricompilazione o un'altra risoluzione delle dipendenze. Posiziona la
cache su un volume di sviluppo con spazio sufficiente per i byte conservati segnalati.
Anche una ricompilazione one-shot esplicita o un avvio revisionato conserva una copia di ripristino
quando la selezione è già attiva. Un hit della cache Turbo può comunque sostituire i file
nella directory di output.

A partire da Omnitron 0.4.13, ogni riga di avanzamento dell'SDK indica la fase successiva e
fornisce la durata della fase completata insieme al tempo totale trascorso.
L'inventario misura i file selezionati. La conservazione li copia e verifica le
copie. La verifica ricontrolla i file originali e salva la prova di ripristino.
Il conteggio in MiB segnalato comprende dipendenze e output generati.

Letture di file, controlli di input, hashing delle ricevute, verifica degli archivi e copie
indipendenti vengono eseguiti con concorrenza limitata (copie parallele di alberi fratelli su lane
condivise, hashing annullabile su worker thread per alberi non banali e un budget condiviso di descrittori
di file durante la verifica degli archivi del framework installato). Le righe di avanzamento
segnalano file regolari, collegamenti simbolici e MiB logici completati al massimo
una volta ogni 2 secondi durante `retain` e una volta in `verify` (coprendo i byte
logici inclusi i candidati di cache scartati e i file clonati, non l'utilizzo fisico del
disco). La prova registra contenuto, permessi e collegamenti simbolici in ordine
deterministico. Se la copia fallisce, tutti i writer attivi terminano prima che la directory di
staging privata venga rimossa. Il ripristino rifiuta modifiche esterne o una scrittura interrotta
la cui titolarità non possa essere stabilita. Arresta i consumer dei sorgenti prima del ripristino; un
timeout non è una prova che un vecchio writer si sia arrestato.

Per uno stack del working tree arrestato intenzionalmente, conferma innanzitutto che il suo ultimo
arresto abbia mantenuto l'infrastruttura. Ottieni una nuova revisione di avvio su quello stato
arrestato, quindi passa il relativo digest al watcher dell'SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Il watcher compila l'SDK e richiede un avvio per quell'arresto. Le prime
generazioni confermate delle applicazioni stabiliscono le ricevute dell'SDK. Se la risposta va
persa, ispeziona lo stato segnalato prima di riprovare. Le applicazioni che gestiscono
il proprio HMR (`watch: false`) vengono segnalate separatamente. Aggiungi `--no-watch` per
un singolo avvio revisionato.

`omnitron --json sdk status` segnala l'origine attiva e il conteggio degli import verificati.
Aggiungi `--explain` per una diagnostica offline che confronta metadati del registry locale,
revisione/albero del checkout, lockfile/input, versioni SDK risolte e
`previous.identity` (identificando le ricevute macOS più vecchie come
`device-changed-without-uuid` — le nuove ricevute macOS associano UUID del volume APFS + inode
in modo che i rimontaggi restino verificabili, e `verifyPreparedRegistryInputs` supporta
la migrazione dalle ricevute più vecchie basate su numero di dispositivo) senza contattare l'execution
owner (`admission: "not-checked"`).
Aggiungi `--stack dev` per verificare le ricevute esistenti rispetto alle generazioni attuali
dell'owner, incluse le catene di aggiornamenti runtime `local-sync` accettati verificate
tramite la baseline `registrySdk` in sola lettura registrata durante la preparazione revisionata del
runtime locale (che risolve un confine `registeredPath` collegato al proprio `root` fisico
e non muta mai le ricevute di installazione né autorizza la selezione/il ripristino dell'SDK).
Per confermare un nuovo avvio `preserve` (o una modifica limitata ai file dichiarati
in `staticCheckoutFiles`) su un SDK da registry accettato e invariato senza toccare
altri stack, esegui
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oppure `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Le revisioni del repository consumer in `sdk reattest` e nelle transizioni SDK accettano ID completi
di oggetti Git in formato esadecimale minuscolo in **SHA-1 (40 esadecimali)** o **SHA-256 (64 esadecimali)**
corrispondenti a `--show-object-format=storage` — gli hash abbreviati e i tag vengono
rifiutati, entrambi i checkout in una transizione o revisione statica devono usare lo stesso
formato oggetto consumer, mentre le revisioni del framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) restano SHA-1 a 40 caratteri.
Quando si ispezionano progetti locali peer che fissano una versione diversa di pnpm durante
`sdk registry --prepare/--check/--review`, imposta `OMNITRON_SDK_INSPECTION_PNPM` su
un percorso eseguibile assoluto di pnpm. Alla **prima** transizione scoped del registry
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` con
`--prepare` o `--prepared --start-stopped` e nessuna precedente ricevuta di avvio SDK),
il planner può conservare esattamente una patch `@omnitron-dev/prism@<semver>` committata
in `patches/<name>.patch` (blob Git regolare `<= 1 MiB`, referenziata da
`pnpm-workspace.yaml` e fissata tramite SHA-256 nel lockfile) per il rollback dopo
una rigorosa verifica in memoria di sostituzioni di testo LF esatte su un massimo di 16
file `dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` totali); la patch verificata
compare sotto `plan.before.rollbackPatch` (coperta dal digest di revisione), mentre
la release candidata deve passare a una versione di `@omnitron-dev/prism` e a un
commit del framework diversi senza **alcuna** patch `@omnitron-dev/*`. Consulta
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Dopo aver arrestato le applicazioni che usano il dev SDK, scegli il comando che corrisponde alla distribuzione nel lockfile del progetto.

| Distribuzione del progetto | Ritorno dallo sviluppo | Verifica |
| --- | --- | --- |
| Pacchetti npm | `omnitron sdk registry` | Le versioni installate e l'hash SHA-512 corrispondono al lockfile congelato del registry. |
| Archivi SDK committati | `omnitron sdk vendored` | I blob Git degli archivi, gli hash del lockfile, i file dei pacchetti installati e le dipendenze transitive del framework corrispondono. |

Imposta `omnitron.release.frameworkInput` nel manifest del pacchetto root su `"registry"` o `"vendored"` per richiedere tale input per le compilazioni di release. Per una release vendored, fornisci la revisione completa del framework con `--omni-commit` e il repository sorgente per la riproduzione. Il builder controlla gli archivi prima di installare il progetto. Usa `omnitron sdk recover` se un cambio di distribuzione è stato interrotto.

## Ricompilazione di un artefatto {#rebuilding-an-artifact}

Una compilazione mirata risolve gli stessi nomi di stack del demone. Legge
`omnitron.stacks.json` dalla directory registrata nel checkout pulito,
quindi applica le dichiarazioni del file ecosystem con precedenza in caso di
collisioni di nome. La selezione degli artefatti, i programmi di migrazione del database e i file statici
del gateway usano tale mappa risolta. Un file di stack non valido arresta la compilazione.

Registra la directory contenente la configurazione ecosystem. Il builder
clona l'intero repository al commit selezionato e legge questa configurazione
dal suo percorso registrato. A partire da lì, individua il file `pnpm-lock.yaml`
committato più vicino risalendo fino alla root del repository. La directory di quel lockfile gestisce
l'installazione delle dipendenze, le compilazioni del workspace e i gate. Una configurazione annidata può
condividere il lockfile del monorepo. Il manifest ne registra il percorso relativo in
`project.directory`.

Dichiara `@omnitron-dev/titan` come dipendenza runtime di ogni applicazione
bootstrap. Durante il packaging, il builder risolve il suo entry point pubblico
all'interno del grafo dell'applicazione installata. Una dipendenza Titan fornita solo da un
workspace padre fallisce questo controllo prima che venga scritto un archivio.

Compila da commit puliti di progetto e framework con i lockfile committati e
il relativo package manager fissato. Il timestamp di compilazione in un pacchetto pulito del framework è
l'ora del commit; il record della release registra quando la compilazione è stata effettivamente eseguita. Un'esportazione sorgente
senza metadati Git può fornire `SOURCE_DATE_EPOCH` in secondi Unix interi
per il timestamp di compilazione. La CI confronta lo SHA-256 di due archivi compilati e
impacchettati in modo indipendente e verifica che la modifica del contenuto dei file o del permesso di esecuzione
modifichi l'hash.

Hash di archivio uguali identificano i byte consegnati. Da soli non identificano
un processo in esecuzione, né dimostrano che dipendenze native compilate per macOS funzioneranno su
Linux. Usa la ricevuta di avvio e il runtime di destinazione quando verifichi uno stack.

### Scelta dello storage di compilazione {#choose-build-storage}

Il builder nativo, il catalogo delle release, l'ispezione degli artefatti e la pulizia usano tutti la
stessa `OMNITRON_RELEASES_DIR`. Senza di essa, le release risiedono in
`$OMNITRON_HOME/releases` (predefinito: `~/.omnitron/releases`). Imposta questa variabile
nell'ambiente sia del controller sia della CLI per collocare checkout dei sorgenti,
dipendenze di compilazione installate, log e artefatti su un disco dedicato.

Crea prima le directory su un disco di compilazione montato. Ad esempio:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

La directory delle release deve essere assoluta ed esistere già. Un disco non disponibile
fa fallire l'operazione; Omnitron non crea un percorso di mount sostitutivo né esegue
il fallback sul disco di sistema. Gli output temporanei di compilazione usano una directory privata univoca
sotto la root temporanea del sistema operativo (`TMPDIR` su macOS/Linux, `TEMP`/`TMP` su Windows).
Ogni processo figlio riceve tale directory privata; il completamento normale, il fallimento e
l'annullamento la rimuovono. Una terminazione brusca del processo di compilazione può lasciare
dati temporanei residui. Mantieni breve il percorso della root temporanea quando i test creano socket
Unix. `--keep-source` conserva i checkout dei sorgenti, ma non i file temporanei.

La selezione dello storage spetta all'host. Gli override di ambiente per singola compilazione non possono
modificare questi percorsi. La modifica della directory non migra un catalogo esistente:
preserva i suoi artefatti e le sue registrazioni, e coordina qualsiasi spostamento con
le compilazioni e le distribuzioni attive. Un controller in esecuzione deve ricevere la stessa
impostazione tramite la sua normale attivazione revisionata.

### Qualificare una copia di lavoro separata {#qualify-a-separate-working-copy}

Installa le dipendenze in ogni checkout utilizzando il target Node e la versione di pnpm fissati dal progetto. Mantieni `verifyDepsBeforeRun: error`. Un collegamento simbolico all'intera directory `node_modules` di un altro checkout riutilizza anche lo stato del workspace e i link di quel checkout; lockfile corrispondenti da soli non la rendono l'installazione di questo checkout. Condividi invece lo [store indirizzabile per contenuto](https://pnpm.io/symlinked-node-modules-structure) del package manager. Su un checkout pulito, esegui normalmente i controlli dichiarati dal progetto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` per l'installazione quando lo store contiene già tutti i pacchetti richiesti. Un pacchetto mancante rappresenta un prerequisito fallito. Mantieni intatti il lockfile, i controlli di integrità degli archivi e gli script di build consentiti. Eseguire direttamente un binario di test sottostante può aiutare a diagnosticare un errore, ma non dimostra che il normale punto di ingresso del package manager sia andato a buon fine. Le dipendenze native devono corrispondere al target Node, al sistema operativo e all'architettura selezionati.

I controlli sulla copia di lavoro coprono i file presenti durante quell'esecuzione. Per una release, esegui il commit dei sorgenti previsti e utilizza il builder esistente. Questo crea cloni puliti, installa dal lockfile bloccato e registra i gate e gli artefatti dichiarati. Per gli archivi dei framework vendored, fornisci la loro revisione sorgente completa e un repository locale che la contenga; il builder ne riproduce e verifica i byte. La riproduzione esegue il comando `pnpm run build` dichiarato dal framework, inclusi eventuali passaggi ausiliari di generazione/dichiarazione, con le letture dalla cache di Turbo disabilitate. Non sostituisce tale esecuzione con un elenco parziale di task. Il risultato deve corrispondere allo SHA-512 di ogni archivio committato prima dell'installazione dell'applicazione o dell'esecuzione dei gate.
Un repository Git locale è una sorgente supportata e non richiede un push.

Le build dei pacchetti SDK attuali risolvono il compilatore dal lockfile del workspace. Per un SDK storico, mantieni gli strumenti di build richiesti da quella revisione nel `PATH` del builder isolato. Se i suoi script di build invocano `npx`, includi la CLI npm distribuita con la distribuzione Node.js fissata. Esegui la build dichiarata del pacchetto nella stessa immagine, con lo stesso `PATH` e la stessa policy di rete, prima di qualificare l'intera release. La ricevuta della build completa identifica gli artefatti risultanti.

Una directory controller isolata mantiene le registrazioni di qualificazione e l'output fuori dal registro di un controller in esecuzione. Crea una directory nuova per il tentativo, lascia fermo il suo demone e utilizza la stessa directory per entrambi i comandi:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra la directory che contiene `omnitron.config.ts`, che può essere annidata in un monorepo. Dichiara i gate tramite `omnitron.release.gates` nel `package.json` del workspace oppure tramite il file esistente `scripts/gates.mjs` (che deve essere un blob Git regolare nel commit fissato), mai entrambi. Il campo opzionale `omnitron.release.gateTimeoutMinutes` mappa i nomi dichiarati in `omnitron.release.gates` a scadenze in minuti interi (`1..1440`, predefinito `120` minuti, registrato in ogni `GateOutcome.timeoutMs`). Il builder verifica i nomi dei gate in `package.json`, i timeout, gli input Git `omnitronEsbuildRecovery` e i corpi degli script — nonché la presenza e il tipo di `scripts/gates.mjs` — rispetto al commit Git fissato dopo l'installazione e prima di **ogni** script di gate, in modo che i lifecycle hook non possano alterare la policy dei gate dopo il checkout. In assenza di entrambi, il manifest registra `not-run`; un artefatto non costituisce una prova che i test siano passati. `OMNITRON_HOME` isola lo stato del controller, non i database di test, le porte delle applicazioni o i servizi esterni. Configurali separatamente per i controlli del progetto.

### Mantenere la semantica di risoluzione del package manager {#keep-package-manager-resolution-semantics}

Una release verificata preserva il grafo delle dipendenze di produzione installato dal suo lockfile bloccato. Il riutilizzo delle build calcola l'hash delle regole di override pnpm effettive, del loro ordinamento e del contenuto degli archivi di override locali. File qualificati per versione, alias, selettori specifici per genitore e rimozioni di dipendenze partecipano quindi alla stessa identità di build senza essere convertiti nelle regole di un altro package manager. Modificare i byte di un archivio allo stesso percorso invalida il riutilizzo; un checkout identico in un altro percorso temporaneo non lo invalida. Gli archivi di override locali devono rimanere all'interno del workspace selezionato e conservare i propri byte verificati.

Un bundle sorgente installabile tramite npm è un output diverso. Le sue forme di override supportate sono più ristrette. In particolare, `parent>child` di pnpm prende di mira un figlio diretto, mentre un override annidato di npm influisce anche sui discendenti più profondi. Omnitron rifiuta una conversione non supportata piuttosto che ampliarne l'effetto. Anche gli archivi locali qualificati per versione richiedono il percorso della release verificata:

```bash
omnitron release build <project>
```

Questo impacchetta il grafo installato verificato per il target selezionato. Non allenta i controlli di ammissione su sorgenti, lockfile, archivi o runtime. Consulta la [semantica degli override di pnpm](https://pnpm.io/settings/dependency-resolution#overrides) e la [semantica degli override dei bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) native.

### Mantenere l'identità del repository separata dalle credenziali {#keep-repository-identity-separate-from-credentials}

Gli indirizzi dei repository diventano provenienza pubblica della build nella CLI, nella Console e nei manifest esportati. Utilizza un credential helper Git o un agente SSH per l'autenticazione. Le build di release rifiutano gli URL remoti contenenti informazioni utente HTTP, password, parametri di query o frammenti prima di clonare o registrare tali indirizzi. I normali nomi utente SSH e i percorsi di repository locali rimangono supportati.

Un manifest esistente non sicuro o malformato viene segnalato come **invalid manifest**, con un motivo di rifiuto sicuro; non viene presentato come una build incompleta. Il catalogo trattiene i suoi metadati grezzi, inclusi i manifest dei producer incorporati. L'ammissione verifica le stesse identità senza modificarne i byte fissati. Ripristina un manifest originale verificato o crea una nuova release con un remote privo di credenziali; modificare un manifest selezionato ne invalida il digest.

### Operazioni indipendenti del progetto {#independent-project-operations}

Un team di progetto può inviare una build del controller dalla CLI oppure da **Releases → Build** nella Console. Entrambi inviano la richiesta allo stesso servizio Netron. L'ID job restituito identifica il lavoro tra i diversi client. Chiudendo il client, il job rimane sotto la supervisione del controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Esegui `omnitron --json release preflight` per ispezionare gli strumenti installati, gli slot di build e il supporto alla pubblicazione. La finestra di build nella Console legge le stesse capacità e rispetta i controller più vecchi con un unico builder esclusivo. Progetti diversi possono eseguire build contemporaneamente. Un invio duplicato viene rifiutato restituendo l'ID del job esistente. Usa quell'ID per seguire o annullare il job. Il controller avvia fino a due build per impostazione predefinita, oppure una su un builder single-CPU. Imposta `releaseBuildConcurrency` nella configurazione dell'istanza in base alla capacità di CPU, memoria, disco e servizi di test. Gli ulteriori progetti attendono in ordine di invio. L'annullamento di un job in coda lo rimuove prima dell'installazione o dell'esecuzione. Ogni job in esecuzione dispone di una propria directory sorgente, propri log, gruppi di processi e segnale di annullamento.

I job in coda e in esecuzione compaiono nella vista **Releases** del progetto. Il workspace globale mostra i job attivi tra i vari progetti. Gli operatori possono annullare un job. I visualizzatori possono ispezionarne l'avanzamento. Gli override delle variabili d'ambiente richiedono accesso da amministratore. La cronologia dei job conserva i nomi delle variabili d'ambiente e ne omette i valori. Dopo un riavvio del controller, un manifest finale recupera il risultato. Un job incompleto viene identificato come interrotto ed è disponibile per l'ispezione. Usa un nuovo invio per riprovarlo.

#### Distribuire una release qualificata {#deploy-a-qualified-release}

Esegui la build su una macchina corrispondente al target di esecuzione, inclusi l'eseguibile Node, l'ABI e la libc. Il punto di ingresso in primo piano `release build` supporta builder CI isolati senza un controller attivo. Uno store di release configurato, condiviso e compatibile con S3 trasporta le release qualificate tra un builder e un controller. L'indice viene pubblicato dopo che tutti i byte sono arrivati. I writer attuali indirizzano ogni payload tramite SHA-256 ed effettuano il commit di un indice in formato 2 usando una S3 PUT condizionale. Publisher concorrenti con build diverse sotto lo stesso ID non possono sovrascrivere il payload vincente. Misurazioni concorrenti della stessa build vengono unite rispetto all'indice corrente. I reader verificano ogni payload e il manifest prima di installare la release.

Aggiorna i controller che pubblicano o effettuano il pull da uno store condiviso prima di abilitare le scritture in formato 2. I reader attuali accettano anche il formato 1. Un indice legacy invariato rimane in formato 1. L'aggiornamento del suo contenuto o l'esecuzione di una riparazione pubblica uno snapshot verificato in formato 2. Le applicazioni già installate utilizzano la propria selezione locale. L'endpoint S3 deve supportare le PUT condizionali e gli ETag forti.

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

**Releases → Build a release** offre **Publish verified build to shared store** quando il controller annuncia una destinazione configurata. Entrambi i client inviano lo stesso job. La pubblicazione inizia dopo che tutti i gate sono passati e gli artefatti richiesti sono stati compilati. La ricevuta finale include lo SHA-256 dell'indice. Se un controller perde la risposta, ispeziona il job e usa `release push <id>` per riconciliare la build completata. Un builder isolato può comunque eseguire una build in primo piano e pubblicare la propria directory verificata con `release push` da una macchina configurata.

**Releases → Deploy** e la finestra di dialogo della release dello stack accettano una selezione dal catalogo o un ID release esatto. Il controllo iniziale è di sola lettura. **Fetch and verify** trasferisce una release mancante nel catalogo del controller e ripete l'ammissione sul target. La preparazione prepara inoltre gli archivi installati per uno stack locale. Gli operatori su stack diversi che richiedono la stessa release mancante condividono il download. Una directory locale incompleta rimane intatta per l'analisi. Un comando esplicito `stack start --release` può effettuare autonomamente il fetch dallo store configurato. La ripresa automatica utilizza la selezione installata.

Durante un avvio, la CLI interattiva e la Console mostrano le osservazioni aggiornate su nodi e applicazioni per il progetto, lo stack e la release selezionati. La finestra di dialogo può aprire lo stack mentre l'esecuzione continua. Un trasferimento completato o un feed di avanzamento non disponibile non conclude l'avvio. Dopo il deployment, ispeziona le ricevute di avvio e la readiness delle applicazioni. Il rollback utilizza la release verificata precedente attraverso le stesse operazioni di ammissione e avvio. Verifica la compatibilità del database e conserva un punto di ripristino specifico dello stack quando una migrazione modifica i dati persistenti.

Gli slot di build e i lease di deployment proteggono risorse diverse. Su nodi disgiunti, i progetti eseguono il deployment in modo indipendente. I deployment immutabili attendono fino a cinque minuti un writer identificato su un nodo condiviso. Imposta `settings.deploymentLeaseWaitSeconds` da 0 a 1800 nella dichiarazione dello stack. Zero segnala immediatamente la contesa. `stack progress` e la vista di deployment della Console mostrano il nodo occupato e lo stack che lo detiene. Gli altri nodi acquisiti vengono rilasciati durante l'attesa. Un nuovo controllo di ammissione precede la prima mutazione dopo la contesa. Un comando remoto non risolto richiede un'ispezione. Tutti i nodi target devono essere raggiungibili per acquisire i rispettivi lease per un deployment immutabile.

La progettazione del control plane descrive i confini di proprietà e gli scenari di errore per gli host condivisi. [Audit e progettazione del deployment multi-progetto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Ispezionare la provenienza delle migrazioni {#inspect-migration-provenance}

Un artefatto applicativo registra il pacchetto Git proprietario in
`artifacts[].packageSource`. La mappa `migrations` identifica i file di migrazione
tracciati; `migrationPrograms` identifica i moduli di ingresso dichiarati esplicitamente,
inclusi i registri i cui nomi di file non contengono `migrations`.

Ogni voce dichiarata registra il percorso sorgente, il blob Git e lo SHA-256, oltre al
percorso compilato e allo SHA-256 estratti dalla chiusura effettivamente impacchettata. Il builder utilizza
la stessa proprietà del database e le stesse sostituzioni di stack del deployment. Con `--for <stack>`,
registra le dichiarazioni di quello stack. Senza uno stack selezionato, combina gli
stack configurati e rifiuta i binding in conflitto. Verifica i file fisici
e i byte sorgente committati senza valutare il codice dell'applicazione o delle migrazioni.

La provenienza del programma non dimostra quali migrazioni siano state eseguite in un database, né
inventaria ogni file sorgente importato. Un registro può cambiare quando si aggiunge una
migrazione; la sua impronta è separata dalla mappa immutabile dei file di migrazione.
Il runner condiviso Kysera rimane responsabile del confronto tra i corpi delle migrazioni
applicate e la cronologia del database. Le applicazioni importate conservano i record del
produttore. L'assenza di record in un artefatto più vecchio significa **sconosciuto**, e una mappa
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

Ottieni `trustedManifestSha256` dalla selezione di rilascio revisionata, indipendentemente
dallo store ispezionato. Il risultato include l'artefatto consumer, il produttore
e il target originali, la chiusura verificata, nonché la dimensione e lo SHA-256 di ogni file richiesto.
Lo store predefinito può essere sostituito tramite `releasesRoot`.

L'ispezione riutilizza il caricamento del rilascio, l'estrazione limitata e la verifica
completa della chiusura. Accetta un target diverso dalla macchina su cui avviene l'ispezione e
non importa mai il codice dell'applicazione, non avvia un owner e non registra un'installazione.
I file richiesti devono essere membri regolari fisici. L'hashing avviene in streaming;
`includeContents` abilita l'inclusione dei contenuti fino a un massimo di 4 MiB per file e 16 MiB per richiesta.
È possibile richiedere fino a 64 file, oltre all'entry di avvio. Le copie temporanee
private vengono rimosse sia in caso di successo che di errore. Continuano ad applicarsi i limiti di risorse
del verificatore dell'albero completo esistente.

Questo dimostra l'integrità rispetto al manifest attendibile, non il permesso di deployment,
il superamento dei release gate, il comportamento dell'applicazione o la sicurezza delle migrazioni. Un archivio legacy
privo di avvio compilato, chiusura o target registrati viene rifiutato. Il loader
condiviso verifica tutti gli archivi nel rilascio selezionato, quindi anche un artefatto fratello
assente o corrotto impedisce l'ispezione.

### Far corrispondere il target di esecuzione {#match-the-execution-target}

Un archivio applicativo verificato contiene il codice compilato, le dipendenze di produzione,
i pacchetti opzionali installati e i peer risolti. Compilalo con il sistema operativo,
l'architettura, il binario Node e la libc di destinazione. `omnitron release show <release>` e
**Releases → Built with** mostrano il target. I manifest più vecchi mostrano *Target not
recorded*. L'output JSON include anche il digest dell'eseguibile Node.

L'applicazione possiede il proprio SDK completo e il proprio adattatore di bootstrap. L'installazione
locale e quella remota preservano lo stesso grafo delle dipendenze archiviato: i byte dei pacchetti, i peer,
le dipendenze opzionali e le identità dei moduli rimangono quelli ammessi dalla build.
Un owner aggiornato in modo indipendente fornisce la supervisione dei processi e l'esatto
eseguibile Node; non sostituisce i pacchetti Titan o Omnitron dell'applicazione.
Il commit dell'SDK dell'applicazione e il commit dell'owner sono identità separate e possono differire.

Entrambi i percorsi usano la stessa estrazione limitata dell'archivio e la stessa verifica della chiusura.
Prima dell'esecuzione, verificano il digest e la dimensione dell'archivio, l'entry di avvio compilata,
il grafo privato dei pacchetti, il payload completo, il target e le opzioni Node consentite. La consegna verificata
viene eseguita offline, senza installare dipendenze né ricollegare il grafo.
Una mancata corrispondenza rifiuta l'operazione indicando la causa; ricompila per il target richiesto
o ripara l'input dichiarato invece di modificare un archivio installato.

L'ammissione remota e la consegna verificata usano la stessa sonda autenticata dell'owner
nativo. Verifica il supervisor registrato, il processo attivo, il runtime sigillato e
il protocollo privato di esecuzione residente Netron 1. La sonda misura il target utilizzando
l'eseguibile Node effettivo dell'owner, indipendentemente dal controller e dalla shell di login
SSH. L'ammissione confronta piattaforma, architettura, versione di Node, ABI nativa,
SHA-256 dell'eseguibile e libc rispetto al produttore di ciascun artefatto. Un commit del framework
corrispondente non può sostituire questa prova; commit del framework diversi sono validi.

Il backend ricevente fornisce l'estrattore dal proprio runtime attestato; l'owner
fornisce il binding di esecuzione. L'ID dell'owner, il PID e l'epoca del controller vengono
controllati prima della consegna, della registrazione e dell'avvio.
Un protocollo sconosciuto, un demone accoppiato o una concessione modificata rifiutano l'operazione.
Questi controlli preservano i requisiti esistenti relativi ai ruoli e al fencing dei destinatari;
non costituiscono una transazione tra nodi. Un owner più vecchio può eseguire l'SDK
compatibile della propria applicazione senza richiedere capacità più recenti per le ricevute di avvio.

L'impostazione opzionale `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corrispondere al
valore registrato nell'archivio. Percorsi di moduli aggiuntivi, loader e preload non possono
essere attestati. Dopo l'avvio, l'owner verifica l'entry point dell'applicazione, il runtime e
l'albero dei file installato. La ricevuta di avvio consente a CLI e Console di distinguere la cronologia
delle consegne dal rilascio che un processo sta effettivamente eseguendo.

### Interpretare un avvio remoto dopo una risposta persa {#remote-start-evidence}

Una connessione interrotta lascia aperte due domande distinte. Il nodo ricevente ha avviato l'applicazione? Il controller riesce a confermare quale rilascio è in esecuzione? Controlla la ricevuta di avvio del ricevente, il conteggio delle applicazioni online e lo stato di salute dell'applicazione prima di ripetere un avvio.

Il controller può leggere la diagnostica con ambito del ricevente dopo la perdita di una risposta SSH. Distingue un risultato in sospeso, un timeout, una connessione al demone persa e una configurazione modificata. Un avvio parziale può includere il numero di applicazioni online. L'output raw della CLI rimane sul nodo ricevente.

Il provisioning può attendere fino a due minuti quando gli unici controlli non completati sono le prime sonde di integrità Docker. Verifica le stesse identità dei container e il risultato completo del provisioning prima dell'installazione dell'applicazione.

### Fissare uno stack locale {#pin-a-local-stack}

Uno stack locale può mantenere il proprio codice applicativo separato dal checkout dello sviluppatore.
Il rilascio selezionato identifica l'archivio e il manifest utilizzati per i futuri avvii.
La configurazione del progetto registrato continua a fornire le directory di lavoro,
l'ambiente, le posizioni dei dati e l'infrastruttura. Uno stack che non ha mai selezionato
un rilascio continua ad avviarsi dal proprio albero di lavoro.

L'ammissione confronta gli input sorgente della configurazione con il commit del rilascio.
Gli import relativi possono raggiungere configurazioni sorelle o file condivisi ovunque nello
stesso repository; tali file e le directory di configurazione distribuite partecipano
al controllo. Un collegamento simbolico utilizzato e la sua destinazione risolta partecipano entrambi:
modificare solo il collegamento non può selezionare silenziosamente un'altra configurazione con byte
correnti identici. Ogni collegamento utilizzato deve essere tracciato, inclusi i collegamenti nei percorsi delle directory;
la sua destinazione risolta deve rimanere all'interno dello stesso repository e non può essere un input sorgente
ignorato. Le stesse regole valgono per i collegamenti usati dai file di configurazione distribuiti.
Collegamenti non tracciati o che escono dal repository, destinazioni ignorate, codice importato all'esterno del repository
e sorgenti all'interno di un sottomodulo Git privo di un proprio binding verificato causano il rifiuto dell'ammissione.

Un errore nell'inventario degli input interrompe la preparazione; non riduce silenziosamente l'insieme
dei file controllati. I normali file di runtime ignorati, come i segreti locali alla macchina letti
esplicitamente dalla configurazione, rimangono input di runtime i cui byte non vengono verificati
rispetto al commit del rilascio. Questa eccezione non rende ammissibile il codice importato ignorato né
la destinazione ignorata di un symlink utilizzato. Una ricevuta sorgente non attesta ogni
file o servizio esterno che il codice di configurazione attendibile può leggere.

1. Compila il rilascio del progetto per il target di esecuzione locale. Ogni applicazione
   richiede un'entry impacchettata e un grafo completo delle dipendenze di produzione. Le app
   di bootstrap devono risolvere il proprio adattatore Titan e Omnitron compatibile. Per impostazione predefinita,
   il bootstrap impacchettato è `dist/bootstrap.js`. Imposta `releaseEntry` dell'app
   per selezionare un file JavaScript compilato diverso all'interno del suo pacchetto.
2. Esegui `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparazione verifica gli archivi e li predispone in una directory privata.
   Può essere eseguita mentre lo stack serve traffico. Una preparazione riuscita può
   riportare `prepared: true`, `ok: false`, `state: "requires-stop"`. I file
   sono pronti, ma le applicazioni attive utilizzano ancora il codice precedente.
   Per uno stack locale con owner indipendente, `declarations: "refresh-required"`
   significa che il controller necessita delle dichiarazioni di questo specifico candidato prima
   di poter esaminare la preservazione. Un amministratore esegue
   `omnitron topology refresh <project> <stack> --release <release>` mentre il
   deployment corrente è attivo. Ispeziona eventuali errori di acquisizione per singola applicazione.
   Ricontrolla l'ammissione ed esegui `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` per esaminare le risorse effettive prima
   di pianificare l'arresto. Un posizionamento che richiede un arresto continuerà a segnalare tale stato.
3. Registra la selezione corrente da `omnitron --json stack status <project> <stack>`
   e concorda una finestra di manutenzione dell'applicazione. Per mantenere in esecuzione i database e gli altri
   container dello stack, esamina
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi
   esegui la stessa modalità con `--review <digest>`. Ciò arresta le applicazioni,
   disabilita la ripresa automatica e preserva la proprietà dell'infrastruttura e il
   rilascio selezionato. Conferma ogni ricevuta di arresto prima di procedere. Ometti
   `--keep-infrastructure` solo quando il piano esaminato prevede la rimozione dei container.
   Mantieni disponibile per il ripristino il rilascio precedente o l'albero di lavoro.
4. Esegui `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilità dell'applicazione e i controlli di integrità specifici della sorgente. Un successivo
   avvio semplice, incluso il ripristino del controller, seleziona lo stesso manifest. I ricaricamenti
   del progetto preservano la voce fisica del rilascio.

Il controller memorizza l'ID selezionato e lo SHA-256 del manifest in SQLite. L'owner
mantiene le applicazioni isolate mentre le loro definizioni cambiano. Se l'owner perde
una conferma durante il passaggio, ispeziona lo stack prima di emettere un avvio
esplicito per completare l'operazione. Contenuti del rilascio modificati o mancanti bloccano l'avvio.

Prima di testare il ripristino da crash del controller, verifica che
`execution.recovery.status` sia `ready` per la nuova generazione. L'arresto o
l'avvio di un'applicazione invalida il certificato precedente. Un crash prima
del certificato successivo lascia l'owner residente a servire le sue applicazioni e
il supervisor in attesa di riconciliazione. Vedi [Ripristino dopo un crash del
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Per eseguire il rollback, conferma che le applicazioni interessate siano state arrestate ed esegui lo stesso
comando di avvio con l'ID del rilascio precedente. Se la sorgente originale era l'albero
di lavoro, usa `omnitron stack start <project> <stack> --working-tree`.
La scelta influisce sui riavvii successivi. Le migrazioni del database, le scritture esterne e
gli eventi arrivati durante l'inattività richiedono un proprio piano di compatibilità e ripristino.
Un rollback del codice non ripristina tali dati.

Un pin locale richiede un execution owner indipendente connesso su macOS o Linux
e il digest dell'eseguibile Node registrato in fase di compilazione. Un'allocazione di proprietà di un altro controller
riceve il proprio rilascio da quel controller. Un gateway locale che serve una directory statica
modificabile dell'albero di lavoro non può utilizzare questa selezione di rilascio. Un'applicazione
che si affida a uno script o a un symlink esterno all'archivio deve impacchettare tale dipendenza
prima di poter essere fissata.

### Modifica delle applicazioni di uno stack locale {#changing-a-local-stacks-applications}

Usa la stessa preparazione della release, l'arresto revisionato e l'avvio esplicito quando uno stack locale aggiunge o rimuove applicazioni. Uno stack di sviluppo non fissato utilizza lo stesso contratto dell'owner con la propria configurazione registrata. L'owner deve annunciare `stoppedStackReconciliation@1`. Il comando CLI `stack prepare-release` e l'ammissione della release nella Console mostrano quali registrazioni mantenute verranno ritirate. Un owner precedente segnala l'aggiornamento dell'owner richiesto prima che la release selezionata cambi.

1. Conserva la configurazione precedente, la release e il piano di ripristino dei dati. Prepara la nuova configurazione e la release, includendo gli archivi completi dei producer per eventuali applicazioni importate. L'hash dello script di un worker condiviso da solo non fissa l'SDK che importa.
2. Revisiona e completa l'arresto dell'**intero vecchio stack**. Il suo inventario mantenuto include anche le applicazioni già rimosse dalla configurazione di destinazione. Usa `--keep-infrastructure` quando i relativi database e altri container devono rimanere attivi.
3. Avvia esplicitamente la nuova release. L'owner verifica le generazioni esatte arrestate, elimina i source watch obsoleti, aggiorna le definizioni mantenute e ritira le registrazioni esterne al grafo di destinazione. Ammette quindi il normale avvio ordinato per dipendenze. Log, artefatti e infrastruttura vengono preservati.
4. Verifica la release osservata e lo stato di salute di ciascuna applicazione. Dopo un'interruzione del controller, ispeziona lo stato effettivo dell'owner e riprova esplicitamente l'avvio selezionato. Il ripristino a freddo legge la stessa selezione SQLite. Il boot e la ripresa automatica non rimuovono mai autonomamente le applicazioni mantenute.

Per eseguire il rollback, arresta lo stack corrente, ripristina la configurazione precedente e seleziona esplicitamente la relativa release precedente. Le registrazioni ritirate in precedenza vengono ricreate a partire da quegli artefatti sigillati originali. Un piano obsoleto, un'uscita dal processo non confermata, un'operazione incompleta o una scrittura durevole fallita blocca la transizione; non viene trattata come una rimozione riuscita.

Per espansioni reversibili di una singola applicazione su un destinatario che annuncia `stoppedStackReconciliation`, `omnitron stack check-release` e `omnitron stack start` accettano `--infrastructure preserve --add-application <name>` (per una app indipendente senza dipendenze di avvio o migrazioni) e `--return-expansion <digest>` (con `--deployment-review`) per tornare indietro in modo pulito.

Uno stack di sviluppo separato può quindi fornire HMR mentre uno stack di servizi condivisi mantiene il proprio grafo producer sigillato. La suddivisione di uno stack misto esistente richiede comunque un arresto revisionato di tutte le applicazioni appartenenti a quel vecchio stack. Ciò non fornisce un arresto pubblico persistente né una selezione della sorgente per singola applicazione, e non rende sicuro il cambio dell'intero stack senza prima esaminare i servizi condivisi coinvolti.

### Modalità di sviluppo e release selezionata {#development-mode-and-a-selected-release}

Uno stack locale può eseguire il proprio working tree registrato oppure una release selezionata. Un host locale, un checkout di progetto usato come `cwd` e `watch: true` non implicano che il codice in esecuzione provenga da quel checkout. Ispeziona l'identità della release osservata e l'entry point di ciascuna applicazione. Un web server statico pacchettizzato non esegue Vite né fornisce HMR; modificare il checkout non può aggiornare quel server.

La selezione persistente corrente si applica all'**intero stack**. `stack start --working-tree` modifica gli avvii successivi per tutte le sue applicazioni e richiede un arresto revisionato di tale stack. `project reread` preserva una release selezionata. Attualmente non esiste un'opzione durevole per singola applicazione tra codice del working tree e codice della release. Non sostituire un payload installato né ridefinire privatamente una voce dell'owner per simularne una: ciò aggira la selezione e può andare perso al ripristino.

Una transizione affidabile per singola applicazione richiede la stessa selezione persistente della sorgente in avvio, rilettura e diagnostica, insieme a una transizione dell'owner circoscritta alle applicazioni selezionate. Deve preservare le identità degli altri processi, sopravvivere a un'interruzione del controller e conservare la sorgente precedente per il rollback. Finché tale contratto non sarà implementato e qualificato, uno stack contenente servizi scientifici o di produzione condivisi non deve essere commutato in modalità di sviluppo come soluzione per il frontend.

### Usare un'applicazione di un altro progetto {#use-an-application-from-another-project}

Un consumer può fissare un'applicazione da una release producer compilata in modo indipendente. La release producer deve già esistere nel release store del controller. Ottieni il suo ID e l'esatto `manifestSha256` con `omnitron --json release show <release-id>`; la Console mostra lo stesso digest in **Releases → Built with → Manifest SHA-256**. Registra entrambi i valori nella configurazione del consumer:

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

Compila il consumer tramite il normale comando `omnitron release build`. Questo verifica i gate del producer, la dimensione e il digest dell'archivio, l'entry congelata, la sorgente del pacchetto e il target di esecuzione. Un vecchio archivio privo di tali record non può essere importato. Un alias del consumer modifica il nome dell'applicazione nel proprio stack; non ricompila l'archivio né sostituisce l'SDK del producer. Il consumer trasporta i byte esatti del manifest del producer e il relativo archivio, rimanendo così autonomo qualora la release producer standalone venisse successivamente rimossa dallo store. Le importazioni annidate preservano ogni riferimento al producer e i rispettivi risultati indipendenti dei gate.

In **Releases → Artifacts**, espandi la sorgente di un'applicazione per vedere il repository e il commit del producer, il commit dell'SDK, il target e la catena di manifest. L'output testuale e JSON della CLI mostrano la stessa origine per singola applicazione. I campi sorgente di primo livello del consumer continuano a descrivere la propria build. Questi sono input di build registrati; le osservazioni attuali di avvio restano in **Deployment state**.

Le applicazioni importate utilizzano attualmente l'installazione verificata della release **locale**. Prepara e seleziona la release del consumer come descritto sopra. L'eseguibile Node, l'ABI e la piattaforma del producer devono corrispondere all'execution owner locale, e il relativo adapter insieme alle dipendenze devono rimanere all'interno dell'archivio. La sua directory di lavoro predefinita è il pacchetto installato. Un `cwd` esplicito può indicare dati mutabili esterni, ma non deve reintrodurre codice runtime o dipendenze da un checkout di sviluppo. Una voce `releaseFrom` non può inoltre sovrascrivere `bootstrap`, `script`, `releaseEntry`, `releaseRoot` né abilitare un watcher.

La preparazione verifica il codice senza eseguire il bootstrap del producer. I dettagli su prerequisiti e topologia restano sconosciuti finché la relativa dichiarazione non è disponibile attraverso il normale ciclo di vita dell'applicazione; un'importazione non risolta viene segnalata esplicitamente. Quando si sostituisce una release selezionata, i controlli di migrazione confrontano il pacchetto effettivo del producer e i relativi file di migrazione esistenti. L'assenza della provenienza precedente o la modifica di migrazioni già applicate blocca l'aggiornamento.

Il deployment remoto di un'applicazione importata viene rifiutato prima che avvengano modifiche al provisioning o alla registrazione. Richiede dichiarazioni di deployment acquisite dal producer e un owner remoto compatibile; un'importazione locale non conferisce tali capacità. Gli owner locali più vecchi possono eseguire il pacchetto verificato senza segnalare alcuna ricevuta di avvio. La release selezionata e i file ispezionati rimangono evidenze utili, ma nessuno dei due viene presentato come un'identità confermata del processo corrente.

### Montare un artefatto di release in un servizio Docker locale {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` quando un servizio come un gateway necessita di file inclusi in un artefatto applicativo. Ad esempio, un gateway può servire la directory `dist/public` di un'applicazione fissata denominata `web`:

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

Dichiara `web` in `apps`. Imposta `enabled: false` quando il gateway serve i suoi file e lo stack non deve avviare alcun processo web. Il release builder include l'artefatto referenziato, controlla la dichiarazione di mount e registra eventuali programmi di migrazione dichiarati. La compilazione della prima release consumer non richiede alcuno stack in esecuzione né un'installazione consumer esistente.

Prima di avviare lo stack, prepara e seleziona la release consumer. Omnitron verifica il payload installato e monta la relativa directory in sola lettura su `target`. La diagnostica dello stack in CLI e Console indica il nome dell'applicazione, del servizio e del target ancora in attesa di selezione. La topologia può mostrare il servizio dichiarato prima che il suo artefatto venga installato.

### Leggere l'origine dell'applicazione in esecuzione {#read-the-executing-applications-origin}

Un'applicazione pacchettizzata può utilizzare l'entry point pubblico `@omnitron-dev/omnitron/runtime` per associare il proprio output durevole ai byte ammessi per il suo avvio. Il normale bootstrap di Omnitron fornisce `RUNTIME_CONTEXT` tramite la dependency injection di Titan prima dell'inizializzazione dei provider eager. Ciò non aggiunge alcuna dipendenza da Omnitron a Titan stesso.

`InstalledRuntimeContext` ha due stati espliciti:

| Stato | Significato | Comportamento dell'applicazione |
| --- | --- | --- |
| `verified` | L'entry compilata, il payload installato, il binding dell'SDK, l'eseguibile Node e le opzioni consentite corrispondono alla ricevuta di installazione privata. | Registra l'identità del producer e del consumer insieme al nuovo output. |
| `unavailable` | L'ambiente di sviluppo o un'installazione legacy non dispone di un contratto di origine compatibile. | Segnala una provenienza sconosciuta oppure rifiuta un'operazione che la richiede. |

Metadati malformati, un payload modificato o un runtime non corrispondente generano `RuntimeOriginVerificationError`. Questi errori non diventano mai un contesto non disponibile. I processi figli con bootstrap verificato devono caricare i moduli compilati dalla stessa installazione controllata. Lo sviluppo su working tree mantiene il proprio normale percorso di caricamento.

Il contesto verificato contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Gli artefatti importati conservano la release, il manifest, l'archivio, il commit del progetto e il commit dell'SDK del producer originale. Il consumer registra separatamente la release selezionata e l'alias dell'applicazione. La preparazione locale e la generazione della ricevuta remota utilizzano la stessa mappatura dell'origine. Quando un owner compatibile verifica un binding del consumer, CLI e Console raggruppano le relative applicazioni sotto quella release selezionata e mantengono ciascun producer originale nelle evidenze espanse. Producer diversi all'interno di una stessa release consumer non vengono quindi scambiati per deployment in conflitto. Evidenze del consumer mancanti o malformate non diventano mai una selezione confermata; le ricevute di avvio legacy mantengono il loro significato originale.
Le importazioni remote restano soggette alle restrizioni di deployment descritte sopra.

`ownerAttestation` è esplicitamente `null`: la verifica del payload all'avvio non è una ricevuta di avvio del process-owner né una verifica continua della memoria in esecuzione. Un owner più vecchio può eseguire l'applicazione mentre la sua identità di avvio rimane non segnalata. L'SDK dell'applicazione non può aggiungere capacità dell'owner non supportate.

Per uno script compilato standalone, chiama `verifyInstalledRuntime(new URL(import.meta.url))` prima di iniziare l'esecuzione. Ciò verifica l'effettiva entry dello script; le variabili d'ambiente, il Git HEAD di un checkout sorgente e la versione di un pacchetto non sono sostituti validi. I DTO del browser possono utilizzare `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` da `@omnitron-dev/omnitron/runtime/identity` senza importare API del filesystem o di processo. Il parsing valida i sei campi di identità; non ammette un artefatto né dimostra che un chiamante abbia fornito metadati veritieri.

Per un data collector, esegui il commit di una sessione di ingestione con questo contesto prima di aprire uno stream esterno e preserva tale identità di sessione attraverso l'elaborazione a valle. Non rietichettare righe storiche o messaggi di un altro producer con il runtime dell'aggregatore corrente. Mantieni esplicita l'assenza di evidenze storiche.

### Pacchettizzare una release specifica per il progetto {#package-a-project-specific-release}

Usa l'entry point headless `@omnitron-dev/omnitron/release-archive` quando un progetto aggiunge il proprio manifest firmato o artefatti nativi. Popola una directory di staging pulita con i file approvati, quindi genera gli hash prima di aggiungere il tuo manifest.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rifiuta i collegamenti simbolici. Il writer dell'archivio supporta anche collegamenti relativi interni per i grafi delle dipendenze, ordina le voci, preserva i bit di eseguibilità e rimuove i timestamp del filesystem. La creazione esclusiva protegge una release esistente quando due builder terminano contemporaneamente.

## Build e ispezione {#build-and-inspect}

Registra il progetto ed esegui il commit del suo `pnpm-lock.yaml`. Il commit
del progetto selezionato determina il modo in cui il controller ottiene il
framework.

- **Registro dei pacchetti.** Dichiara `@omnitron-dev/omnitron` in un importer
  del workspace. Il controller risolve la configurazione del registro del
  progetto, verifica gli archivi originali rispetto ai digest SHA-512 del
  lockfile, controlla il loro commit sorgente comune e verifica i file dei
  pacchetti installati. Un checkout adiacente di Omnitron non è necessario.
  Gli archivi devono contenere un `gitHead` completo; i pacchetti più vecchi
  privi di tale attestazione non possono stabilire il proprio commit del
  framework. Le credenziali del registro appartengono alla configurazione del
  package manager, non al manifest della release.
- **Archivi del framework sotto commit.** Un workspace può fissare in Git
  tarball locali del framework. Fornisci il commit sorgente esatto con
  `--omni-commit <sha>`. Il builder della release compila in modo indipendente
  quel commit dalla sorgente selezionata, confronta i contenuti del pacchetto
  con gli archivi, verifica i relativi digest SHA-512 nel lockfile e controlla
  i file dei pacchetti installati. Non è obbligatorio alcun provider di hosting
  né alcun nome di branch. Un manifest scritto dal progetto consumatore non può
  stabilire da solo l'origine del pacchetto.
- **Checkout collegato.** Per lo sviluppo del framework, punta i collegamenti
  del workspace a un singolo checkout di Omnitron. Il controller compila i
  pacchetti collegati a partire dal relativo clone pulito. Mescolare pacchetti
  del framework collegati e provenienti dal registro fa fallire la build.

### Leggere il risultato della build {#read-the-build-result}

Un manifest conservato indica che il packaging è terminato; non significa che
la release abbia superato i propri controlli. CLI e Console interpretano gli
stessi esiti registrati per gate e artefatti. `release build` esce con **0**
solo quando ogni controllo registrato è stato superato e nessun artefatto ha
fallito, con **1** in caso di controllo o artefatto fallito, e con **2** quando
i controlli sono assenti o incompleti (inclusi `--skip-gates`, timeout e
controlli terminati forzatamente). Un fallimento ha la precedenza sui
controlli incompleti. I segnali e le eccezioni di build precedenti mantengono i
rispettivi codici di uscita diversi da zero.

La Console contrassegna una build non riuscita come fallita, mostra il motivo
specifico legato al gate o all'artefatto e conserva l'ID della release, il
manifest, i log e i singoli risultati per la diagnosi. Il superamento dei
controlli di build non autorizza il deployment: l'ammissione di destinazione,
sorgente, runtime, ruolo e ciclo di vita viene comunque eseguita al momento
della selezione della release.

### Scegliere una sorgente SDK {#choose-an-sdk-source}

La posizione del repository e la fiducia sono aspetti separati. Omnitron
utilizza Git anziché le API di un provider di hosting per ispezionare la
cronologia dei sorgenti. GitHub, GitLab, server privati, mirror e repository
locali usano lo stesso contratto. Il repository del pacchetto ufficiale è un
valore predefinito fornito dai suoi metadati, non un requisito della
piattaforma.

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

`repository` seleziona la sorgente SDK effettiva. `ref` è opzionale: un
riferimento completo `refs/heads/...` richiede che il commit esatto appartenga
a quel branch; un riferimento completo `refs/tags/...` richiede che corrisponda
a quel tag. Ometterlo non implica `main`. La configurazione viene letta dal
commit del progetto selezionato. La selezione segue un ordine univoco: un
override di build, `omnitron.framework` sotto commit, quindi i metadati del
repository del pacchetto framework bloccato nel lockfile. I pacchetti legacy
privi di metadati del repository utilizzano il repository dichiarato dal
pacchetto builder. Lo sviluppo collegato utilizza il proprio checkout collegato,
a meno che non venga selezionata una sorgente esplicita. Una configurazione
esplicita non valida genera un errore anziché selezionare silenziosamente
un'altra sorgente.

Un override esplicito per singola build sostituisce tale selezione:

Tramite Console o RPC, la selezione di un altro repository SDK o l'invio di
qualsiasi override non vuoto delle variabili d'ambiente richiede una sessione
amministratore attiva e un intento di audit persistente prima dell'avvio della
build. Gli script sorgente e le impostazioni d'ambiente per Git, package manager
o interpreti possono eseguire codice come l'utente di sistema del controller.
L'audit registra i nomi delle variabili d'ambiente, mai i loro valori. Un
oggetto ambiente vuoto non costituisce un override. Gli operatori possono
comunque compilare progetti registrati utilizzando le impostazioni della
sorgente sotto commit e l'ambiente esistente del controller. La CLI locale
opera con i permessi esistenti dell'utente di sistema che la invoca; la
validazione dell'ambiente continua comunque ad applicarsi.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Le integrazioni e i moduli browser possono validare la stessa richiesta con la
funzione pura `parseFrameworkSource` da `@omnitron-dev/omnitron/release-source`.
Restituisce il contratto `FrameworkSource` e rifiuta campi sconosciuti,
riferimenti ambigui e credenziali; non scarica codice né concede il permesso di
compilare.

La finestra di dialogo di build della Console espone le stesse opzioni sotto
**SDK source**. Le build ordinarie non richiedono campi aggiuntivi. CLI e
Console segnalano il repository selezionato, il ref e il commit esatto
nell'avanzamento della build. Gli override vengono registrati insieme alla
richiesta di build e il manifest risultante conserva il repository risolto, il
commit esatto e l'eventuale ref richiesto. La Console disabilita gli override
in assenza di accesso amministratore attivo o quando un controller più vecchio
non segnala il supporto; tali controller mantengono il precedente comportamento
di selezione della sorgente. Le credenziali devono restare nell'agente SSH di
Git o nel credential helper; gli URL contenenti password o token HTTP vengono
rifiutati prima di registrare la richiesta.

I download dal registro utilizzano la configurazione, l'autenticazione e il
client HTTP propri di pnpm. Il workspace pulito selezionato fornisce
`pnpm-workspace.yaml` e `.npmrc`; la configurazione utente fornisce le
credenziali, inclusi i comandi `tokenHelper` riservati all'utente. I registri
per scope, TLS e le opzioni proxy seguono la stessa precedenza
dell'installazione frozen. La verifica del download non esegue mai hook del
ciclo di vita del pacchetto o `.pnpmfile`. I byte compressi originali devono
corrispondere allo SHA-512 sotto commit prima che il loro contenuto possa
stabilire l'identità del pacchetto.

Esegui il controller in un ambiente ordinario privo di reindirizzamenti di
repository/oggetti Git come `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verifica
dei sorgenti rifiuta questi override perché possono modificare il repository
ispezionato. L'esecutore della release eredita le chiavi dell'ambiente
circostante. Una richiesta interna al registro che richieda la rimozione di una
chiave viene rifiutata prima di avviare un worker; un ambiente parziale non
viene trattato come un ambiente di processo isolato. I credential helper di Git
e la configurazione SSH restano disponibili.

### Build da sorgenti locali {#build-from-local-sources}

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

Il builder crea comunque cloni puliti, esegue l'installazione frozen e i gate
dichiarati e verifica il contenuto degli archivi. Sono necessarie dipendenze
già preparate o un registro accessibile; scegliere Git locale non rende
disponibili i pacchetti mancanti. Per una build completamente offline, prepara
prima tali dipendenze ed eventuali fixture dei gate.

La pubblicazione dei sorgenti è un'osservazione separata effettuata al momento
della build. Un repository locale può essere un input di build valido senza
essere pubblicato in remoto. Un errore di rete o una genealogia non
disponibile risulta **non verificato**, non è prova che un commit non sia
pubblicato. I soli branch di tracking remoto in cache non attestano la
pubblicazione. La policy `release.requireOnRemote` dello stack decide se la
pubblicazione remota confermata sia richiesta per il deployment. Quando omessa
o impostata a `false`, la pubblicazione non è un prerequisito; una release deve
comunque soddisfare ogni altro requisito. Un valore esplicito `true` rimane
vincolante, anche per i producer importati. Gli override della sorgente non
saltano i gate, i controlli checksum né tale policy. Questi stati non indicano
mai dove un'applicazione è in esecuzione. L'uso offline richiede inoltre che le
sorgenti selezionate, le dipendenze e i gate dichiarati siano disponibili in
quell'ambiente.

Nella Console, **Releases → Built with** e il comando CLI
`omnitron release show` identificano la sorgente del framework e il conteggio
dei pacchetti. Usa `--json` nella CLI per ispezionare le versioni npm
registrate e i digest di integrità. Su uno stack remoto, una release da
registro richiede un execution owner verificato e un target Node compatibile. Il
relativo SDK dell'applicazione rimane l'esatto grafo impacchettato identificato
dal producer; non deve necessariamente condividere il commit SDK dell'owner. Un
aggiornamento del solo backend può lasciare alla guida delle applicazioni un
owner più vecchio.

L'ammissione della release ottiene le prove native tramite le stesse
credenziali SSH registrate, la verifica dell'host e l'endpoint privato Netron
usati per l'installazione. Non deduce la compatibilità dalla versione pubblica
del daemon né richiede che un'applicazione usi l'SDK del controller. L'attuale
probe remoto per managed-owner supporta le installazioni Linux systemd;
l'installazione locale verifica il proprio owner residente e l'eseguibile nativo
sull'host locale. Un owner modificato o un'autorizzazione del controller
invalidano la prova. Un owner non disponibile, un target incompleto o un daemon
accoppiato producono un rifiuto prima di qualsiasi migrazione o riavvio
dell'applicazione. Ripara la condizione segnalata e ripeti il controllo della
release; modificare un timestamp di build non stabilisce la compatibilità.

Fissa `--project-commit` per riprodurre una build. Per le sorgenti collegate,
`--omni-commit` seleziona una revisione. Per i pacchetti da registro verifica il
commit esatto già fissato dai rispettivi archivi.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` include il bundle statico per l'ambiente gateway di quello
stack. Il deployment conserva le directory di build montate dai gateway in
esecuzione e arrestati, inclusi i gateway più vecchi che montano direttamente
una build. Un collegamento `current-<project>-<stack>` mancante non identifica
un'altra build: il mount originale rimane protetto dalla pulizia della
retention. Le schede del browser esistenti mantengono l'accesso ai propri asset
con hash del contenuto quando viene pubblicata una build più recente.

`--keep-source` conserva i cloni di build dopo il completamento con successo.
`--skip-gates` registra i gate come non eseguiti; non produce una release
verificata idonea per uno stack che richiede tali gate.

Per eseguire i controlli esistenti del workspace come gate di release, dichiara
i nomi dei relativi script nel `package.json` del workspace. Ad esempio, imposta
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
quando esistono entrambi gli script. Ciascuno viene eseguito tramite `pnpm run`
in ordine con una scadenza per singolo gate (`1..1440` minuti interi; i gate
non elencati usano come valore predefinito `120` minuti e ciascun `GateOutcome`
registra `timeoutMs`). Nomi di gate sconosciuti o timeout fuori intervallo
fanno fallire sia l'anteprima sia la build, e il builder riverifica la policy
dei gate fissata in Git e il corpo degli script prima di ogni gate. Uno script
fallito o interrotto lascia ciascun gate successivo contrassegnato come
`not-run`. Usa una sola definizione di gate per workspace. Un progetto che
fornisce sia questo elenco (o `gateTimeoutMinutes`) sia `scripts/gates.mjs`
fallisce la validazione.

Leggi i risultati dei gate e l'elenco degli artefatti prima del deployment. Il
manifest descrive ciò che è stato compilato; l'audit trail del daemon descrive
quale release ha adottato uno stack.

## Comprendere cosa è compilato e cosa è in esecuzione {#understand-what-is-built-and-what-is-running}

Un progetto possiede più stack. Una release è una build archiviata che può essere distribuita
su diversi stack; compilarla o scaricarla non avvia alcuna applicazione.
Mantieni distinte queste osservazioni:

| Evidenza | Cosa stabilisce |
| --- | --- |
| Manifest della release | Commit sorgente, build gate e artefatti pacchettizzati |
| Inventario attuale dello stack | Stato osservato dei processi, conteggi delle applicazioni e raggiungibilità dei nodi |
| Ultimo deployment registrato | Il record di audit `stack.start` più recente per quello stack |
| Attestazione | Cosa hanno misurato le sonde, su quale stack e in quale momento |
| Snapshot di pubblicazione Git | Il risultato di pubblicazione dei sorgenti registrato al momento della build; le nuove build interrogano l'origin dichiarato |

In Console, seleziona il progetto e apri **Releases**. **Deployment state** elenca
i relativi stack, il posizionamento, i conteggi delle applicazioni in esecuzione/configurate e l'ultimo
deployment registrato. La stessa vista appare nei dettagli della release e dello stack. I collegamenti tra
stack e release mettono in relazione queste viste. L'elenco degli artefatti conteggia lo spazio di archiviazione sul controller,
all'interno del filtro del progetto selezionato. Non è un conteggio dei deployment attivi.
**High host load** registra una media di carico a cinque minuti dell'host di build superiore al numero di
core della CPU al termine dei controlli; i risultati dei gate restano separati.

Ad esempio, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrivono due
stack configurati con il solo stack remoto in esecuzione. Una release storica accanto a
`test` non dimostra che quei processi utilizzino ancora quella build dopo aggiornamenti successivi.
I process owner aggiornati riportano ricevute di avvio verificate: l'ID della release, lo SHA-256
del manifest originale, lo SHA-256 dell'artefatto, l'ID di avvio e l'ora di verifica viaggiano insieme a ogni
osservazione del processo. Console mostra **Launch release verified** solo quando ogni applicazione
osservata in esecuzione dispone di evidenze di avvio complete e coerenti. Peer mancanti,
owner legacy, manifest in conflitto e release miste rimangono espliciti. Una ricevuta
identifica l'artefatto ammesso all'avvio; non ispeziona continuamente il codice
già caricato in memoria. Non dedurre mai l'identità di avvio dall'ultimo record di audit,
dal nome di una directory o da un marcatore della cache di build. Un nodo irraggiungibile o una richiesta di inventario
non riuscita rimane sconosciuto, non arrestato o vuoto. Le ricevute di avvio si fidano del nodo,
del suo process owner e del filesystem locale; non sono attestazioni remote firmate
contro un host compromesso o un altro processo con gli stessi privilegi utente del sistema operativo.

L'owner segnala inoltre la `generation` corrente dell'applicazione, indipendentemente dal
`launchId` della ricevuta. Il lettore condiviso richiede che questi valori corrispondano quando
l'owner fornisce una generazione. Questo copre i thread worker, i pool di processi e le
applicazioni solo-worker che non hanno un singolo PID principale; `pid: null` non significa
che tale applicazione si sia arrestata. La sostituzione di un processo figlio invalida la ricevuta corrente.
Per le applicazioni installate, la sostituzione automatica ripete la verifica originale dell'eseguibile
e dell'ambiente del loader prima dello spawning. Una volta stabilizzata l'appartenenza,
l'owner ricontrolla la release installata e conferma soltanto gli esatti figli del
supervisor e worker del pool attivi osservati durante l'intero controllo. Un file
modificato, un'ammissione fallita, un worker mancante o un arresto concorrente mantiene il motivo
esplicitamente **unreported**. Il normale riciclo dei worker può quindi riacquisire una ricevuta
verificata senza riavviare l'intera applicazione. Un ridimensionamento completato parzialmente
può confermare i membri effettivi; la readiness e il numero di worker richiesto restano
osservazioni separate.

Una generazione obsoleta o malformata non può essere salvata da un PID positivo. Gli owner
più vecchi privi di una generazione mantengono la lettura basata sul PID; le applicazioni senza
un PID principale rimangono **unreported** finché un owner aggiornato non può osservarne l'avvio.
Un aggiornamento del solo backend non può inventare questa evidenza mancante. Per gli stack
distribuiti, ogni replica fisica porta con sé la propria generazione e ricevuta; una riga
aggregata non sostituisce mai una replica non disponibile.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Questo comando di sola lettura utilizza lo stesso modello di Console. Il codice di uscita `0` indica che le
osservazioni disponibili risolvono il report; `2` indica evidenze incomplete, inclusa una
release corrente non segnalata o cronologia/inventario non disponibili; `1` indica un errore
del comando. L'output JSON separa `inventory`, `history` e `runningRelease` per singolo stack.
Il formato JSON precedente di `list` e `show` mantiene `deployedOn` per compatibilità e ne identifica
il significato con `deploymentEvidence: "audit-history"`.

Quando mancano le evidenze di avvio o un'installazione potrebbe essere cambiata, utilizza **Inspect
installed files** sulla riga Deployment state dello stack oppure `--inspect-installed` nella
CLI. Si tratta di un'operazione esplicita e di sola lettura disponibile per i viewer; non viene mai
eseguita durante il polling dello stato e non riavvia mai le applicazioni. Il nodo vincola la
lettura a osservazioni aggiornate dell'owner relative a processo, ora di avvio ed entry point,
quindi calcola l'hash degli archivi conservati e del bootstrap corrente. Il controller confronta
lo SHA-256 dell'archivio **e il conteggio dei byte** con ogni manifest di progetto corrispondente.

Il risultato distingue una release di base conservata dalle modifiche installate. Un
bootstrap modificato o una diversa build del framework segnalata risulta **modified**. Gli artefatti
riutilizzati possono corrispondere a più release: tutti i candidati restano visibili come ambigui.
Un bootstrap corrispondente è solo una verifica parziale dell'installazione; gli altri file e la
memoria caricata non sono stati verificati. Le osservazioni su disco non creano mai ricevute di avvio.
Archivi mancanti, backend dei nodi non supportati, build stamp non disponibili, errori del
catalogo e modifiche avvenute durante l'ispezione restano espliciti, anziché diventare una
falsa corrispondenza. L'output JSON aggiunge una collezione `installed` separata senza modificare
`runningRelease`; anche modifiche, ambiguità o ispezioni incomplete terminano con codice di uscita `2`.

L'ispezione è limitata: una scansione per nodo, al massimo 32 handle di applicazione, otto
archivi per installazione, 512 MiB per archivio e 2 GiB di dati di archivio per nodo.
I sottoprocessi degli archivi hanno una scadenza di dieci secondi e un output limitato; il lavoro
su disco del nodo ha una scadenza di 45 secondi. Uno stack ispeziona al massimo 16 nodi con quattro
richieste concorrenti e segnala eventuali nodi esclusi dal budget temporale. Installazioni più
grandi o sorgenti mancanti richiedono un'indagine di integrità separata. Dal viewer non vengono
accettati percorsi di file, variabili d'ambiente o contenuti di archivi.

L'etichetta neutra **History: test** indica un deployment registrato. **Git:
publication recorded** significa che il manifest ha registrato un risultato positivo di pubblicazione
dei sorgenti. **Git: unpublished source** significa che ha registrato un risultato negativo, inclusa
una sorgente esplicitamente locale. **Git: unverified** significa che il builder non è riuscito a
stabilire la pubblicazione. Queste etichette descrivono le evidenze dei sorgenti, non l'esecuzione su
localhost, lo stato di caricamento sull'artifact store o la disponibilità attuale di un server Git.

Le nuove build interrogano i branch e i tag attuali dell'origin dichiarato. I riferimenti remoti
in cache da soli non possono stabilire la pubblicazione. I manifest più vecchi conservano l'osservazione
più debole basata sul tracciamento remoto effettuata dal rispettivo builder; aggiornare Console non
rafforza né riscrive tali ricevute. Ricompila per ottenere la nuova osservazione.
La policy dello stack esistente `requireOnRemote` continua a valutare il risultato
registrato in modo che un aggiornamento non invalidi silenziosamente le release fissate o i rollback.

Le configurazioni importate mantengono il proprio namespace di runtime. Lo stato del deployment associa
tale namespace al progetto/stack canonico e seleziona il record più recente.
I record in conflitto o i timestamp non validi rimangono un'incertezza esplicita; non è necessaria alcuna
registrazione aggiuntiva del progetto.

L'entry point browser-safe `@omnitron-dev/omnitron/release-reading` esporta
`readReleaseDeploymentState`, `stackDeploymentHistory` e
`readSourcePublication` per altri client. Compone le API di stack e di
audit esistenti senza effettuare provisioning, avvii, arresti o deployment.

## Identità delle dipendenze {#dependency-identity}

Per lo sviluppo locale dell'SDK, esegui `omnitron sdk init` per installare o aggiornare l'hook pnpm gestito. Gli override relativi `file:` e `link:` vengono risolti dal workspace consumer nel profilo di sviluppo, incluse le dipendenze transitive. Usa `omnitron sdk registry` per i pacchetti pubblicati o `omnitron sdk vendored` per gli archivi committati.

Il bundle locale trasporta i pacchetti del workspace e gli override locali di archivi `file:`.
Richiede a pnpm gli override effettivi, convalida il nome del pacchetto di ciascun archivio
e ne registra versione e SHA-256 in `BUNDLE.json`. La destinazione installa
quegli stessi byte. Un archivio mancante o un archivio esterno al proprio workspace sorgente
fa fallire la build anziché selezionare silenziosamente il pacchetto pubblicato. La copia viene
verificata nuovamente prima del completamento del bundle; la modifica di un archivio durante l'impacchettamento
fa fallire la build. I contenuti degli archivi, la configurazione di risoluzione e i lockfile
partecipano anch'essi alla cache di build dell'applicazione, incluse le sostituzioni con la stessa versione.

Le dipendenze dirette e le dipendenze opzionali utilizzano lo stesso override dei consumer
transitivi. Anche gli override di versione del registro vengono mantenuti. I binari specifici della piattaforma
vengono installati sulla destinazione; un albero `node_modules` di macOS non viene mai copiato su
Linux. Dopo aver pubblicato una dipendenza su npm, aggiorna la relativa versione e il lockfile,
rimuovi l'override dell'archivio locale e verifica un'installazione pulita prima del deployment.

### Verificare una dipendenza dal registro {#promoting-a-dependency-from-npm}

Per una release coordinata di Xec o Kysera, confronta ogni versione esatta con lo
SHA-512 salvato dall'editore. Un caricamento accettato, un distribution tag e un
tarball scaricabile possono diventare visibili in momenti diversi. Scarica per nome
del pacchetto e versione esatta da una cache pulita per interrogare lo stesso indice di una
installazione. Se questa lettura restituisce `ETARGET` dopo che npm ha accettato il caricamento, conserva la
ricevuta originale e riprova la lettura man mano che l'indice del registro si aggiorna.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Confronta lo SHA-512 dei byte scaricati sia con l'integrità del registro
sia con la ricevuta di preparazione (Omnitron 0.4.46 fissa Xec `0.13.11` e Kysera
`0.10.8`). Una volta che l'intero batch corrisponde, aggiorna insieme i
manifest e il lockfile. Mantieni qualsiasi eccezione relativa all'età minima della release
limitata a una versione esatta e verificata del pacchetto. Esegui due build da checkout
puliti separati con lo stesso eseguibile Node, la stessa versione di pnpm e lo stesso target.
Confronta il runtime, gli archivi dell'applicazione e gli asset statici, quindi testa
l'ammissione degli archivi risultanti rispetto al runtime di destinazione. Le registrazioni
delle release attive continuano a fare riferimento ai propri digest originali.

### Seguire un trasferimento remoto {#following-a-remote-transfer}

Apri **Deployments** nel workspace del progetto oppure esegui
`omnitron --json stack progress <project> [stack]`. Ogni avvio di uno stack remoto
assegna un ID di operazione al provisioning e alla distribuzione attraverso i suoi nodi.
Espandi **Transfer details** per copiare quell'ID, il timestamp o la release selezionata.
Due stack che condividono un host e un nome di applicazione hanno osservazioni separate.
Il report più recente per ciascuno stack, nodo e applicazione viene conservato nella memoria del
controller. Un controller precedente può fornire report privi di identità del workspace.
Console li mantiene dietro un controllo esplicito. Usa **Audit** per gli avvii
registrati e **Releases** per le evidenze su quale artefatto è stato caricato da un processo.

## Convalidare checkout sorgente collegati {#validate-linked-source-checkouts}

Le applicazioni in sviluppo possono condividere un checkout Omnitron adiacente. Il release
builder riproduce quel layout relativo con cloni puliti di commit fissati.
Gli strumenti applicativi possono utilizzare la stessa convalida tramite l'entry point riservato a Node
`@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Il planner rifiuta più radici sorgente esterne, target esterni al workspace e
layout che fuoriescono dalla directory di build isolata. Gli strumenti devono inoltre verificare che i
collegamenti installati e i manifest dei pacchetti esistano. Le dipendenze pubblicate non richiedono
alcun layout con checkout adiacente. Non sostituire questa convalida con un numero consentito di
collegamenti: l'aggiunta di un modulo del framework non modifica la riproducibilità di un layout.

Quando si verifica un lockfile predecessore con patch durante una prima transizione verso
il registro con scope, `@omnitron-dev/omnitron/source-layout` esporta anche
`previousPrismLayout(lockfile, selector, digest)` (che richiede un selettore esatto
`'@omnitron-dev/prism@<semver>'` e un digest SHA-256 esadecimale a 64 caratteri corrispondente a
`patchedDependencies` del lockfile e a `patch_hash` di ogni snapshot Prism).
`readReleaseGraph` e `readFrameworkLayout` continuano a rifiutare tutte le patch locali
`@omnitron-dev/*` sulle release candidate.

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

Un'attestazione registra ciò che le probe hanno rilevato riguardo a una release
su uno stack specifico. Il solo successo della build non dimostra che
l'applicazione distribuita funzioni.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara le probe proprie della release sul nodo dello stack e le
esegue nell'ambito del relativo lease di deployment. Il progetto fornisce la
propria implementazione delle probe. Il daemon registra i risultati e la
provenienza dei sorgenti delle probe.

Per inviare invece un risultato già raccolto:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utilizzare una sola modalità di input: `--on-node` oppure `--from`. Il daemon
verifica la freschezza dell'attestazione rispetto alla cronologia dei
deployment. Un fallimento registrato di una probe rimane tale; memorizzare il
risultato non lo trasforma in un gate superato.

## Spostare una release tra macchine {#move-a-release-between-machines}

Configurare `releaseStore` nella configurazione del daemon e conservare le
relative credenziali nel vault. I comandi di trasferimento utilizzano lo store
degli artefatti:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull verifica la release ricevuta prima di renderla disponibile localmente.
`--root <dir>` modifica la directory root locale delle release. `push --repair`
riscrive gli oggetti quando uno store risulta danneggiato; si tratta di
un'operazione di riparazione esplicita.

### S3 privato su un nodo di build {#private-s3-on-a-build-node}

Un singolo bucket S3 può servire builder su macchine diverse. Utilizzare il suo endpoint HTTPS quando i builder possono raggiungerlo direttamente. Per un servizio MinIO associato all'interfaccia di loopback, configurare il builder sull'host di storage con il relativo endpoint locale. Sugli altri builder, aggiungere una rotta SSH verso lo stesso bucket nella configurazione del daemon. Omnitron utilizza Xec per aprire un socket di inoltro privato per ciascun trasferimento. La CLI, i job di build e la Console utilizzano la stessa configurazione.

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

L'account di servizio SSH necessita soltanto dell'inoltro locale verso l'indirizzo numerico di loopback e la porta dichiarati. Limitare la sua chiave a tale destinazione. Mantenere disabilitati sessioni shell, agent forwarding, PTY e inoltro remoto. Una chiave privata cifrata può fare riferimento a una voce del vault in `ssh.passphrase`. Prima di abilitare la rotta, verificare il fingerprint del server SSH tramite la registrazione del nodo o un altro canale attendibile. La chiave S3 controlla l'accesso in modo indipendente. Limitare l'ambito di un writer agli oggetti del proprio progetto e concedere ai reader soltanto l'accesso necessario per recuperare le release verificate.

Eseguire `omnitron release preflight` o aprire **Releases → Build a release** per visualizzare la destinazione configurata. Questa ispezione legge la configurazione. Confermare l'effettiva consegna pubblicando una release verificata, eseguendone il pull su un altro host e confrontando l'hash SHA-256 dell'indice. Una rotta SSH chiusa interrompe il trasferimento. Ripetere l'operazione verifica l'indice S3. Gli endpoint di loopback su macchine diverse puntano a servizi distinti a meno che la rotta non sia configurata. Aggiornare tutti i client partecipanti prima di introdurre la configurazione SSH opzionale o scrivere indici in formato 2 in un bucket condiviso.

Per uno store condiviso, rilasciare credenziali di scrittura indipendenti per il prefisso di ciascun progetto e credenziali di sola lettura ai relativi consumer. Concedere ai writer permessi di PUT condizionale e GET sugli oggetti del proprio progetto. Mantenere l'identità amministrativa sull'host di storage. Convalidare l'accesso con una release sintetica prima di assegnare un profilo operativo. Un reader non deve riuscire a scrivere, un builder non deve riuscire a scrivere nel prefisso di un altro progetto e una GET anonima di un indice noto deve fallire. Confrontare il digest effettivo dell'indice e i byte dell'archivio dopo un pull su ciascun host partecipante e dopo un trasferimento interrotto.

Un account OpenSSH dedicato al solo inoltro può utilizzare `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Disabilitare l'inoltro di socket Unix e inverso, l'agent forwarding, X11 e l'allocazione di PTY per questo account. Rilasciare una chiave separata per nodo e rendere le chiavi pubbliche autorizzate leggibili dall'account. Verificare la policy effettiva tramite `sshd -T -C` e testare sia una destinazione consentita sia una rifiutata. Conservare le credenziali SSH e le credenziali S3 nei rispettivi vault dei nodi.

Verificare il supporto di sicurezza del server S3 oltre alla sua compatibilità con le scritture condizionali. L'immagine archiviata di MinIO Community di settembre 2025 accetta scritture contraffatte con trailer non firmati nelle condizioni documentate nel bollettino del fornitore. Un bucket isolato e una rete privata non verificano la firma di una richiesta. [Bollettino di sicurezza MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservare gli artefatti recuperabili {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Senza `--yes`, prune segnala ciò che verrebbe rimosso. Tramite RPC (`OmnitronRelease.prune`)
e nella Console **Releases → Prune**, l'eliminazione richiede il digest
esadecimale a 64 caratteri `review` restituito dall'anteprima (il parametro legacy
`apply: true` viene rifiutato) e supporta la limitazione dell'ambito per
progetto. Il pruning applicato protegge le release indicate dai record di
deployment più recenti e dalle selezioni attive dello stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, nonché le
evidenze di worker o consumer). Se tale cronologia non è disponibile o una
release registrata è priva di identità, il normale pruning applicato rifiuta
l'operazione. Questa protezione non attesta l'identità del processo attualmente
in esecuzione; conservare esplicitamente gli artefatti di ripristino e
verificare eventuali deployment fuori banda prima dell'eliminazione.

Conservare un artefatto è solo una parte del ripristino. Un'applicazione
precedente deve essere ancora compatibile con lo schema attuale. Consultare
[Prontezza per la produzione](../deployment/production-readiness.md).

## Integrazione degli strumenti di progetto {#project-tool-integration}

Le probe specifiche dell'applicazione e gli strumenti per gli account
appartengono al repository dell'applicazione. Omnitron fornisce il trasporto
tra nodi, il coordinamento dei deployment e gli indirizzi dei container.

L'ambiente dei container utilizza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. Il namespace deriva
dal nome registrato del progetto, convertito in maiuscolo con la punteggiatura
sostituita da underscore. I valori utilizzano il prefisso effettivo dei
container dello stack. Un progetto denominato `sample` riceve quindi
`SAMPLE_PG_CONTAINER`, anche se i suoi container utilizzano un prefisso
personalizzato.

Questo contratto consente a un'applicazione privata di rimanere un banco di
prova di integrazione senza rendere la propria identità parte del framework.

Gli strumenti TypeScript lato operatore possono importare `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` da `@omnitron-dev/omnitron/operations`. Si tratta
di un entry point server/CLI: escluderlo dai bundle per browser e lasciare che
il daemon conservi le credenziali di trasporto nel proprio vault. Le normali
pipeline della CLI e della Console restano l'interfaccia di riferimento per
eseguire e tracciare i deployment.

### Verificare una ricevuta di deployment {#deployment-target}

Una Pipeline può concludersi con successo dopo aver preparato una build. Per
stabilire se abbia anche attivato l'applicazione prevista, verificare
separatamente il target salvato e la ricevuta di esecuzione. Gli helper in
`@omnitron-dev/omnitron/deployment-target` rispondono a tre domande.

| Domanda | Verifica |
| --- | --- |
| Questa è la rotta prevista? | `registeredDeploymentTarget` legge `OMNITRON_DEPLOYMENT_TARGET` da un singolo step Xec incondizionato, privo di tentativi ripetuti o dipendenze. Il target associa progetto, stack, ID del nodo, commit dell'operatore, revisione e digest dell'artefatto. Il nodo deve corrispondere allo step. |
| Questa era la richiesta revisionata? | `matchesDeploymentRequest` confronta gli ID dell'esecuzione e della Pipeline, la revisione attesa della definizione, il target e il digest opzionale di revisione. Un'esecuzione parametrizzata non è idonea. |
| Ha segnalato l'attivazione? | `deploymentConfirmed` richiede il successo dell'esecuzione e del singolo step Xec, codice di uscita zero e una riga JSON finale contenente esclusivamente `status: "confirmed"` e il `deployment` corrispondente. |

Utilizzare `checkedDeploymentCatalog` sui primi due risultati della rilevazione
con ambito limitato. Rifiuta le righe non correlate provenienti da controller
più vecchi che ignorano l'ambito. Una rotta salvata non conferisce alcuna
autorità. Per lo stato attuale dei processi, consultare
[la release in esecuzione](#understand-what-is-built-and-what-is-running).

## Riferimento ai comandi {#command-reference}

| Comando | Scopo |
| --- | --- |
| `omnitron release build <project>` | Compilare commit fissati di progetto e runtime |
| `omnitron release list` | Elencare gli artefatti del controller e la cronologia dei deployment registrati |
| `omnitron release status <project>` | Osservare il posizionamento sullo stack, lo stato dei processi e la cronologia separata dei deployment |
| `omnitron release show <id>` | Ispezionare commit, gate e artefatti |
| `omnitron release attest <id>` | Registrare i risultati delle probe per uno stack |
| `omnitron release push <id>` | Caricare sullo store degli artefatti configurato |
| `omnitron release pull <id>` | Recuperare e verificare una release archiviata |
| `omnitron release prune` | Visualizzare in anteprima o applicare la conservazione |

Utilizzare `--help` su un comando per l'elenco completo delle opzioni.

## Preparare senza danneggiare la release in esecuzione {#prepare-without-damaging-the-running-release}

L'installazione remota dell'applicazione utilizza una directory separata
identificata dalla versione del pacchetto e dal digest dell'artefatto.
Reinstallare una versione del pacchetto non svuota la directory attualmente in
esecuzione. Un trasferimento, una convalida dell'archivio o un controllo del
target falliti lasciano inalterati i file applicativi esistenti. Le release
verificate non installano mai pacchetti all'arrivo. Il percorso esplicito legacy
per i bundle di sviluppo dispone di controlli di installazione e motore
separati; non costituisce un fallback per una release verificata rifiutata.

La ricevuta di installazione registra l'SDK e il payload dell'applicazione
inalterati, le identità del producer e del consumer, il target di esecuzione
esatto e il binding fisico del proprietario. Il riutilizzo della ricevuta di un
altro proprietario viene rifiutato anche quando i byte dell'SDK coincidono. La
preparazione non valuta alcun modulo applicativo. Una voce installata deve
superare il controllo della ricevuta prima dell'introspezione di bootstrap o
dell'esecuzione di script; una ricevuta mancante o modificata non può
trasformarla silenziosamente in un'app di sviluppo.

Per ciascun nodo, tutti gli artefatti selezionati devono completare con successo installazione e migrazione prima di pubblicare nuove definizioni di avvio. Se una preparazione fallisce, nessun candidato su quel nodo viene attivato. Le migrazioni precedenti riuscite potrebbero essere già state confermate (commit): non si tratta di una transazione distribuita sui database applicativi. Utilizzare modifiche allo schema retrocompatibili e backup del database verificati.

La pubblicazione preserva le definizioni delle applicazioni esterne al deployment selezionato, aggiorna i percorsi delle release del contratto esplicito di aggiornamento dell'host mantenendone gli hook e scrive i file di avvio privati mediante sostituzione atomica dei file. Uno snapshot privato di registrazione sul nodo supporta il ripristino della configurazione precedente dopo un errore di pubblicazione o registrazione. Una pubblicazione multi-file può essere interrotta; il preflight di aggiornamento dell'host rifiuta configurazioni incoerenti. Il ripristino della configurazione non dimostra di per sé che i processi in esecuzione siano stati riportati alla versione precedente; verificare lo stato di salute dell'applicazione e l'esito del deployment.

### Compilare in anticipo rispetto al checkout in esecuzione {#published-source}

Supponiamo che un checkout registrato pulito debba rimanere alla revisione A
mentre il suo branch pubblicato è pronto per la revisione B. Per una singola
operazione `xec update stack-auto`, inserire un oggetto `publishedSource` sotto
`builder` in una policy privata separata. Accetta esattamente tre campi.

| Campo | Evidenza richiesta |
| --- | --- |
| `localCommit` | SHA completo di A. Il branch in checkout, il relativo ref locale del branch e HEAD devono coincidere. |
| `commit` | SHA completo di B, un commit diverso discendente da A. Il ref locale di remote-tracking e il branch esposto dal remote devono entrambi puntare a B. |
| `remoteSha256` | SHA-256 in minuscolo dell'URL di fetch approvato, senza newline finale. Il remote deve avere un solo URL di fetch e un solo URL di push identico. |

L'issuer compila uno snapshot pulito a partire dal ref di tracking verificato,
lasciando intatti il checkout registrato e le sue dipendenze. Una modifica a una
delle due revisioni o al remote prima dell'invio blocca l'aggiornamento.
Mantenere la stessa policy per la revisione, la preparazione, l'attivazione e la
riconciliazione dopo una risposta persa. Una successiva modifica del branch non
può indicare se un'operazione inviata sia stata eseguita. Ispezionare la
relativa ricevuta prima di prendere un'altra decisione.

Questa modalità esclude `--watch`. Omettere `publishedSource` per seguire il
branch locale. Per un passaggio di consegne del backend, verificare
separatamente eventuali
[ricevute di mount storiche](./backend-handoff.md#historical-mounts).

### Test selettivi, build su issuer e bundle offline {#selective-tests-and-issuer-builds}

- **Anteprima ed esecuzione selettiva dei test:** visualizza in anteprima quali
  test gate verrebbero eseguiti da una build a una revisione fissata prima di avviarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passare il `--test-scope <digest>` restituito vincola la build esattamente a
  quella selezione; tieni presente che i cloni shallow privi della cronologia
  `--test-base` non possono dimostrare un insieme interessato). I progetti che
  implementano gate selettivi espongono `scripts/gates.mjs --only=...`. Gli stack
  che importano artefatti producer possono inoltre imporre
  `release.requiredProducerGates` in `StackReleaseRequirements`.
- **Build su issuer e bundle di registry offline:** delega la build della
  release a un nodo issuer registrato con
  `omnitron release build ... --issuer <node-id> --run-id <uuid>` (oppure
  ispeziona il piano di build con
  `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Per build su issuer Linux x64 senza accesso diretto al registry, fornisci un
  mirror offline verificato tramite
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifica offline del sottoalbero web e di `sourceStamp` nativi:**
  `inspectReleaseArtifact` verifica sia `subtree: { directory, manifestSha256, artifactSha256 }`
  per le build web statiche sia `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) per gli artefatti nativi.
- **Adozione di SDK vendored e preparazione del rollback:** effettua il vendoring
  di una revisione pulita di Omnitron con
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  e adottala tramite
  `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Prima di passare uno stack consumer a una nuova release SDK da registry,
  prepara il relativo snapshot di rollback con
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  quindi ispeziona il token preparato risultante con
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` e `--check` si escludono a vicenda, e `--previous` richiede
  `--registry-artifacts`).

### Pool di asset statici immutabili {#immutable-static-asset-pools}

Per prevenire errori `ChunkLoadError` quando gli utenti mantengono schede aperte
tra un deployment frontend e l'altro, conserva gli asset con hash precedenti nel
pool di asset immutabili dell'host in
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

Ogni richiesta dichiara il proprietario `(project, stack, app)` e un manifest
SHA-256 dell'intera directory. La pubblicazione rifiuta le collisioni di URL con
byte differenti, registra un manifest pendente durevole per il ripristino in
caso di crash e restituisce risposte `404` effettive con
`Cache-Control: no-store` per gli asset assenti (mai un fallback HTML della SPA).
Gli script di deployment lato server possono utilizzare
`RemoteDeployer.carryPreviousBuildForward` (con ambito sul proprietario),
`immutableAssetsRoot(owner)`, `publishLocalAssets` e `verifyLocalAssets`
(`LocalAssetProof`) da `@omnitron-dev/omnitron/operations`.

### Predisporre un gateway mentre il vecchio sito serve traffico {#prepare-gateway}

Per un gateway diretto, richiedi la predisposizione (staging) durante la **prima**
consegna Files. Da un checkout del controller già compilato con una policy
applicativa revisionata, fermati alla preparazione per ispezionare il risultato
prima di effettuare il passaggio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparazione verifica l'albero candidato mentre il sito originale rimane
attivo. Una preparazione esistente mantiene i propri input originali.
All'attivazione, la transizione `preserve` controlla l'infrastruttura in
esecuzione e gli alberi sorgente e di destinazione revisionati. Anche un
ripristino controlla la generazione selezionata.

Se la release modifica un modulo OpenResty esistente, entrambi i peer devono
supportare `--stage-gateway-lua`. Includilo insieme a `--stage-direct-gateway`
alla prima preparazione. Nell'albero montato può cambiare un solo file regolare
`lua/<name>.lua` con permessi `0644`. La directory deve rimanere montata in sola
lettura nello stesso container del gateway.

Durante lo stop trattenuto, il destinatario verifica i byte montati, testa la
configurazione e consente un solo reload dopo la validazione. Deve osservare
worker sostitutivi stabili sotto lo stesso master. Il fencing di manutenzione del
gateway utilizza il compare-and-set Lua di Redis sulle chiavi di deploy e di
avviso, e sia gli aggiornamenti dell'host sia i rollout applicativi verificano
`/` e `/api/main/health` (richiedendo JSON `status: "online"` e rifiutando un
fallback HTML della SPA) sotto la stessa generazione del gateway e lo stesso token
di probe. L'invio del rollout applicativo utilizza
`OmnitronProject.dispatchReviewedRelease` (vincolando contatori di tentativi
monouso del controller affinché un invio interrotto possa riprendere una volta in
sicurezza, richiedendo 3 osservazioni recenti di integrità distanziate di almeno
5 secondi e verificando `builder.sdk` e gli handle del pool di worker); i
deployment Linux non presidiati possono anche essere guidati tramite
`pnpm exec xec update deploy <policy>`. Se manca una risposta o i worker
divergono, conserva entrambe le build, il record di stop e il journal del
destinatario. Riconcilia l'operazione prima di qualsiasi altra azione. Non
ripetere il reload.

Se un caricamento diretto sul gateway viene rifiutato prima della pubblicazione,
la CLI ricevente esce con `GATEWAY_UPLOAD_REFUSED` e preserva il journal del
destinatario senza modificare il selettore attivo né le applicazioni in
esecuzione. Sia il controller sia la CLI ricevente possono revisionare un singolo
nuovo tentativo solo statico:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Ometti `--stage-direct-gateway` e `--stage-gateway-lua` durante la revisione e
il nuovo tentativo; Xec recupera gli input originali di staging dal journal di
preparazione. La revisione verifica la richiesta originale, entrambi gli alberi
applicativi installati sul destinatario, il selettore attivo e le prove del
rifiuto (il protocollo 1 controlla il singolo caricamento rifiutato intatto
verificando corrispondenza di dimensione dell'archivio e SHA-256; il protocollo 2
verifica il sigillo tipizzato del rifiuto). Il nuovo tentativo predispone
soltanto l'albero statico senza reinstallare applicazioni, cambiare il selettore
o ricaricare il gateway.

Per uno stack locale su working tree con container preservati, consulta
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) per revisionare
e attestare una modifica locale a un file `lua/*.lua` rispetto ai commit Git e
ai file montati attivi. Dopo un avvio a freddo su uno stack locale disabilitato
senza alcun monitor infrastrutturale attivo, revisiona innanzitutto i container
trattenuti con
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (che
imposta `coldGateway: true` e richiede un `--review <digest>` esplicito per
registrare `retainedGatewaySha256`), quindi esegui
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
La conferma del gateway a freddo mantiene le applicazioni ferme (`savedStart: null`,
`launch: "separate-review-required"`) e non autorizza un avvio, un aggiornamento
SDK, un backup né una migrazione del database.

`omnitron fleet publish-assets` conserva separatamente gli asset pubblici
immutabili. Scegli un ID nodo o `--local` e fornisci `--request` con il
proprietario e gli inventari sorgente fissati. La ricevuta riporta i file
aggiunti e riutilizzati. Ciò può mantenere disponibili per i browser i vecchi
chunk con hash durante un passaggio.

Il protocollo di deployment utilizza comandi nascosti sul destinatario eseguiti
come account di servizio registrato con descrittori d'archivio privati `0600`
(`O_CREAT|O_EXCL|O_NOFOLLOW`, limite di 512 MiB) e controlli sull'identità del
descrittore prima della pubblicazione: `omnitron fleet verify-published` verifica
entrambi gli alberi applicativi installati e le prove del proprietario,
`omnitron fleet probe-static` controlla l'account di servizio e la directory di
lock privata, `omnitron fleet receive-static` trasmette in streaming e valida
l'archivio su stdin, `omnitron fleet review-static` ispeziona in sola lettura le
prove del rifiuto, `omnitron fleet select-static` controlla o commuta il
selettore diretto e `omnitron fleet gateway-operation` gestisce una pubblicazione
approvata. Esegui il workflow di deployment revisionato anziché invocare
manualmente questi worker. Consulta la
[guida all'aggiornamento dell'host](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Per le migrazioni PostgreSQL additive che richiedono la predisposizione di una
release di ripristino compatibile sullo stesso SDK (`xec recovery-handlers`), la
verifica dei programmi storici di migrazione da registry
(`reviewRegistryCliRelease`) e il coordinamento di un proprietario dati
PostgreSQL registrato (`xec migrate-release`), consulta
[Migrazioni PostgreSQL additive revisionate](./migrations.md#reviewed-additive-postgres-migrations).

### Verificare il prossimo avvio del demone {#verify-daemon-startup}

Prima di un aggiornamento controllato del demone, Omnitron confronta l'inventario in servizio con la configurazione che un nuovo demone caricherebbe da disco. Applicazioni mancanti o percorsi di release obsoleti fanno fallire i controlli preliminari prima di arrestare il demone. L'eseguibile Node effettivo di un demone avviato tramite fork viene acquisito e riutilizzato per il riavvio controllato, senza modificare il collegamento globale di Node sull'host. Gli aggiornamenti systemd preservano il binding del runtime acquisito dall'unità. Dopo il ripristino, i controlli di integrità specifici dell'applicazione devono essere superati.

I nuovi nodi privi di un runtime utilizzano per impostazione predefinita Node 22.23.4. I runtime esistenti non vengono sostituiti globalmente da un deployment. Verifica la compatibilità dell'engine dell'applicazione e utilizza un runtime con ambito esplicito o una configurazione del supervisor quando aggiorni un host che esegue altro software.
