---
id: "it/omnitron/releases"
slug: "/it/docs/omnitron/releases"
title: "Release e verifica"
description: "Compila da commit fissati del progetto e del runtime, verifica gli artefatti, esegui l'attestazione su uno stack e mantieni un percorso di ripristino."
locale: "it"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# Release e verifica {#releases-and-verification}

`omnitron release` separa la compilazione di un artefatto dal suo deploy. Una
release registra il **commit del progetto** e il **commit di Omnitron** usati per
compilare le sue applicazioni. La build viene eseguita in cloni puliti e
memorizza i propri gate, artefatti e manifest.

## Sviluppo locale dell'SDK e deploy da registry {#local-sdk-development-and-registry-deployments}

[Configura il registry](../getting-started/package-registry.md#project) per il tuo workspace. Assegna al build runner un reader separato. Verifica che le versioni fissate siano disponibili prima di creare una release.

Esegui il commit delle versioni esatte della piattaforma nel catalogo pnpm e del
relativo lockfile del registry. Con un checkout locale del framework,
`omnitron sdk init` prepara un piccolo hook pnpm per il repository consumer.
Esegui il commit di quell'hook e del lockfile aggiornato. Arresta le applicazioni
nel working tree prima di cambiare le dipendenze installate. Dal workspace
consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Il comando compila i pacchetti selezionati e ne verifica la risoluzione fisica
tra gli importer del workspace. Un profilo privato sotto `.omnitron/dev-sdk`
fornisce gli override locali e il lock pnpm alle installazioni normali, ai
comandi di test e agli IDE. Mantieni il comando in esecuzione mentre modifichi la
piattaforma: monitora le modifiche ai sorgenti, attende il completamento positivo
delle build e poi aggiorna le applicazioni online interessate la cui policy di
watch è abilitata nello stack locale indicato. Un frontend Vite può servire i
moduli compilati dei pacchetti selezionati tramite il suo normale percorso HMR.
Ometti `--stack` per gestire autonomamente il ricaricamento delle applicazioni.
Usa `--no-watch` per installare il profilo separatamente. Riprendi con
`omnitron sdk dev --stack dev`. La selezione salvata persiste, ma il watcher è un
processo in foreground: si arresta quando quel comando termina.

La modifica della selezione conserva innanzitutto l'installazione corrente delle
dipendenze e gli output di build in `OMNITRON_DEV_CACHE`. Questa copia di
ripristino è separata dai backup dei database applicativi: consente a `sdk recover`
di ripristinare gli esatti byte precedenti dell'SDK senza una ricompilazione né
un'altra risoluzione delle dipendenze. Posiziona la cache su un volume di
sviluppo con spazio sufficiente per i byte conservati segnalati. Anche una
ricompilazione one-shot esplicita o un avvio revisionato conserva una copia di
ripristino quando la selezione è già attiva. Un hit nella cache di Turbo può
comunque sostituire i file nella directory di output.

A partire da Omnitron 0.4.13, ogni riga di avanzamento dell'SDK indica la fase
successiva e mostra la durata della fase completata insieme al tempo totale
trascorso. L'inventario misura i file selezionati. La conservazione li copia e
controlla le copie. La verifica ricontrolla i file originali e salva la prova di
ripristino. Il conteggio in MiB segnalato include le dipendenze e gli output
generati.

Le letture dei file, i controlli degli input e le copie indipendenti vengono
eseguiti con concorrenza limitata. La prova registra contenuti, permessi e link
simbolici in ordine deterministico. Se la copia fallisce, tutti i writer attivi
terminano prima che la directory privata di staging venga rimossa. Il ripristino
rifiuta modifiche esterne o una scrittura interrotta di cui non sia possibile
stabilire la titolarità. Arresta i consumer dei sorgenti prima del ripristino; un
timeout non dimostra che un vecchio writer si sia fermato.

Per uno stack nel working tree arrestato intenzionalmente, conferma prima che
l'ultimo arresto abbia conservato l'infrastruttura. Ottieni una nuova revisione di
avvio su quello stato arrestato, poi passa il relativo digest al watcher dell'SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Il watcher compila l'SDK e richiede un avvio per quell'arresto. Le prime
generazioni confermate delle applicazioni stabiliscono le ricevute dell'SDK. Se la
risposta va persa, ispeziona lo stato segnalato prima di riprovare. Le applicazioni
che gestiscono il proprio HMR (`watch: false`) vengono segnalate separatamente.
Aggiungi `--no-watch` per un singolo avvio revisionato.

`omnitron --json sdk status` segnala l'origine attiva e il conteggio degli import
verificati. Aggiungi `--stack dev` per confrontare le ricevute esistenti con le
generazioni correnti del proprietario.
Dopo aver arrestato le applicazioni che usano l'SDK di sviluppo, scegli il comando corrispondente alla distribuzione nel lockfile del progetto.

| Distribuzione del progetto | Ritorno dallo sviluppo | Verifica |
| --- | --- | --- |
| Pacchetti npm | `omnitron sdk registry` | Le versioni installate e gli SHA-512 corrispondono al lockfile congelato del registry. |
| Archivi SDK inclusi nel repository | `omnitron sdk vendored` | I blob Git degli archivi, gli hash del lockfile, i file dei pacchetti installati e le dipendenze transitive del framework corrispondono. |

Imposta `omnitron.release.frameworkInput` nel manifest del pacchetto radice su `"registry"` o `"vendored"` per richiedere tale input nelle build di release. Per una release vendored, fornisci la revisione completa del framework con `--omni-commit` e il repository sorgente per la riproduzione. Il builder controlla gli archivi prima di installare il progetto. Usa `omnitron sdk recover` se un cambio di distribuzione è stato interrotto.

## Ricompilare un artefatto {#rebuilding-an-artifact}

Una build mirata risolve gli stessi nomi di stack del demone. Legge
`omnitron.stacks.json` dalla directory registrata nel checkout pulito, poi
applica le dichiarazioni dal file ecosystem con precedenza in caso di collisioni
di nomi. La selezione degli artefatti, i programmi di migrazione del database e i
file statici del gateway usano quella mappa risolta. Un file di stack non valido
interrompe la build.

Registra la directory che contiene la configurazione ecosystem. Il builder clona
l'intero repository al commit selezionato e legge questa configurazione dal suo
percorso registrato. Partendo da lì, cerca il `pnpm-lock.yaml` committato più
vicino risalendo fino alla radice del repository. La directory di quel lockfile
gestisce l'installazione delle dipendenze, le build del workspace e i gate. Una
configurazione annidata può condividere il lockfile del monorepo. Il manifest
registra il suo percorso relativo in `project.directory`.

Dichiara `@omnitron-dev/titan` come dipendenza di runtime di ogni applicazione di
bootstrap. Durante il packaging, il builder risolve il suo entry point pubblico
all'interno del grafo dell'applicazione installata. Una dipendenza di Titan
fornita solo da un workspace padre fallisce questo controllo prima che venga
scritto un archivio.

Compila da commit puliti del progetto e del framework con i lockfile presenti nel
repository e il relativo package manager fissato. Il timestamp della build in un
pacchetto pulito del framework è l'ora del commit; il record della release registra
quando la build è stata effettivamente eseguita. Un export dei sorgenti privo di
metadati Git può fornire `SOURCE_DATE_EPOCH` in secondi Unix interi per il
timestamp della build. La CI confronta lo SHA-256 di due archivi compilati e
impacchettati in modo indipendente e verifica che la modifica del contenuto dei
file o del permesso di esecuzione cambi l'hash.

Hash di archivio uguali identificano i byte consegnati. Da soli non identificano
un processo in esecuzione né dimostrano che le dipendenze native compilate per
macOS funzioneranno su Linux. Usa la ricevuta di avvio e il runtime della
destinazione quando controlli uno stack.

### Scegliere l'archiviazione delle build {#choose-build-storage}

Il builder nativo, il catalogo delle release, l'ispezione degli artefatti e la
pulizia usano la stessa variabile `OMNITRON_RELEASES_DIR`. In sua assenza, le
release risiedono in `$OMNITRON_HOME/releases` (valore predefinito:
`~/.omnitron/releases`). Imposta questa variabile nell'ambiente sia del controller
sia della CLI per collocare i checkout dei sorgenti, le dipendenze di build
installate, i log e gli artefatti su un disco dedicato.

Crea prima le directory su un disco di build montato. Ad esempio:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

La directory delle release deve essere un percorso assoluto ed esistere già. Un
disco non disponibile fa fallire l'operazione; Omnitron non crea un percorso di
mount sostitutivo né ripiega sul disco di sistema. Gli output temporanei di build
usano una directory privata univoca sotto la directory temporanea radice del
sistema operativo (`TMPDIR` su macOS/Linux, `TEMP`/`TMP` su Windows). Ogni
processo figlio riceve tale directory privata; il completamento normale, il
fallimento e l'annullamento la rimuovono. La terminazione brusca del processo di
build può lasciare dati temporanei residui. Mantieni breve il percorso della
directory temporanea radice quando i test creano socket Unix. `--keep-source`
conserva i checkout dei sorgenti, ma non i file temporanei.

La selezione dell'archiviazione appartiene all'host. Gli override di ambiente per
singola build non possono modificare questi percorsi. Cambiare la directory non
migra un catalogo esistente: preserva i suoi artefatti e le registrazioni e
coordina qualsiasi spostamento con le build e i deploy attivi. Un controller in
esecuzione deve ricevere la stessa impostazione attraverso la sua normale
attivazione revisionata.

### Qualificare una copia di lavoro separata {#qualify-a-separate-working-copy}

Installa le dipendenze in ogni checkout usando il target Node e la versione di
pnpm fissati dal progetto. Mantieni `verifyDepsBeforeRun: error`. Un symlink
all'intera directory `node_modules` di un altro checkout riutilizza anche lo stato
e i collegamenti del workspace di quel checkout; lockfile corrispondenti da soli
non la rendono l'installazione di questo checkout. Condividi invece il
[content-addressable store](https://pnpm.io/symlinked-node-modules-structure)
del package manager. Su un checkout pulito, esegui normalmente i controlli
dichiarati dal progetto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` per l'installazione quando lo store contiene già ogni pacchetto
richiesto. Un pacchetto mancante costituisce un prerequisito fallito. Mantieni
intatti il lockfile, i controlli di integrità degli archivi e gli script di build
consentiti. Eseguire direttamente un binario di test sottostante può aiutare a
diagnosticare un errore, ma non dimostra che il normale entry point del package
manager abbia avuto successo. Le dipendenze native devono corrispondere alla
versione di Node, al sistema operativo e all'architettura selezionati.

I controlli sulla copia di lavoro coprono i file presenti durante quell'esecuzione.
Per una release, esegui il commit dei sorgenti previsti e usa il builder esistente.
Questo crea cloni puliti, installa dal lockfile congelato e registra i gate e gli
artefatti dichiarati. Per gli archivi del framework inclusi in modalità vendored,
fornisci la loro revisione sorgente completa e un repository locale che la
contenga; il builder ne riproduce e verifica i byte. La riproduzione esegue il
comando `pnpm run build` dichiarato dal framework, inclusi eventuali passaggi
ausiliari di generazione o dichiarazione, con le letture dalla cache di Turbo
disabilitate. Non lo sostituisce con un elenco parziale di task. Il risultato deve
corrispondere allo SHA-512 di ogni archivio committato prima che vengano eseguiti
l'installazione dell'applicazione o i gate.
Un repository Git locale è un'origine supportata e non richiede un push.

Le build dei pacchetti SDK attuali risolvono il compilatore dal lockfile del
workspace. Per un SDK storico, mantieni gli strumenti di build richiesti da
quella revisione nel `PATH` del builder isolato. Se i suoi script di build
invocano `npx`, includi la CLI npm fornita insieme alla distribuzione Node.js
fissata. Esegui la build dichiarata del pacchetto nella stessa immagine, con lo
stesso `PATH` e la stessa policy di rete, prima di qualificare la release completa.
La ricevuta della build completa identifica gli artefatti risultanti.

Una directory isolata del controller mantiene le registrazioni e gli output della
qualificazione separati dal registry di un controller in esecuzione. Crea una
nuova directory per il tentativo, lascia fermo il suo demone e usa la stessa
directory per entrambi i comandi:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra la directory che contiene `omnitron.config.ts`, che può essere annidata
in un monorepo. Dichiara i gate tramite `omnitron.release.gates` nel
`package.json` del workspace oppure nel suo `scripts/gates.mjs` esistente, mai
in entrambi. In assenza di entrambi, il manifest registra `not-run`; un artefatto
non dimostra che i test siano passati. `OMNITRON_HOME` isola lo stato del
controller, non i database di test, le porte applicative o i servizi esterni.
Configurali separatamente per i controlli del progetto.

### Mantenere la semantica di risoluzione del package manager {#keep-package-manager-resolution-semantics}

Una release verificata preserva il grafo delle dipendenze di produzione installato dal suo
lockfile congelato. Il riutilizzo della build calcola l'hash delle regole di override pnpm effettive,
del loro ordinamento e del contenuto degli archivi di override locali. File qualificati per versione,
alias, selettori specifici del genitore e rimozioni di dipendenze partecipano quindi alla
stessa identità di build senza essere convertiti nelle regole di un altro package manager.
La modifica dei byte dell'archivio allo stesso percorso invalida il riutilizzo; un checkout identico
in un altro percorso temporaneo non lo fa. Gli archivi di override locali devono rimanere all'interno
del workspace selezionato e mantenere i propri byte verificati.

Un source bundle installabile tramite npm è un output diverso. Le forme di override supportate
sono più ristrette. In particolare, `parent>child` di pnpm si applica a un figlio diretto,
mentre un override annidato di npm influisce anche sui discendenti più profondi. Omnitron
rifiuta una conversione non supportata invece di ampliarne l'effetto.
Anche gli archivi locali qualificati per versione richiedono il percorso di release verificato:

```bash
omnitron release build <project>
```

Questo impacchetta il grafo installato verificato per il target selezionato. Non
attenua i controlli di ammissione su sorgente, lockfile, archivio o runtime. Consulta la
[semantica nativa degli override di pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e la [semantica degli override dei bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Separare l'identità del repository dalle credenziali {#keep-repository-identity-separate-from-credentials}

Gli indirizzi dei repository diventano informazioni pubbliche di provenienza della build nella CLI, nella Console e nei manifest esportati. Utilizza un credential helper Git o un agente SSH per l'autenticazione. Le build di release rifiutano gli URL remoti contenenti informazioni utente HTTP, password, parametri di query o frammenti prima di clonare o registrare tali indirizzi. I normali nomi utente SSH e i percorsi di repository locali rimangono supportati.

Un manifest esistente non sicuro o malformato viene segnalato come **manifest non valido**,
con un motivo di rifiuto sicuro; non viene presentato come una build incompleta. Il
catalogo trattiene i suoi metadati grezzi, inclusi i manifest del produttore incorporati.
L'ammissione verifica le stesse identità senza modificarne i byte fissati. Ripristina
un manifest originale verificato o crea una nuova release con un remote privo di
credenziali; la modifica di un manifest selezionato ne invalida il digest.

### Operazioni indipendenti per progetto {#independent-project-operations}

Un team di progetto può inviare una build al controller dalla CLI o da **Release → Build** nella Console. Entrambi inviano la richiesta allo stesso servizio Netron. L'ID del job restituito identifica il lavoro tra i client. La chiusura del client lascia il job sotto la supervisione del controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Esegui `omnitron --json release preflight` per ispezionare gli strumenti installati, gli slot di build e il supporto alla pubblicazione. La finestra di dialogo di build della Console legge le stesse capacità e rispetta i controller più vecchi con un unico builder esclusivo. Progetti diversi possono eseguire build simultaneamente. Un invio duplicato viene rifiutato restituendo l'ID del job esistente. Usa tale ID per seguire o annullare il job. Per impostazione predefinita, il controller avvia fino a due build, oppure una su un builder single-CPU. Imposta `releaseBuildConcurrency` nella configurazione dell'istanza in base alla capacità di CPU, memoria, disco e servizi di test. Gli altri progetti attendono nell'ordine di invio. L'annullamento di un job in coda lo rimuove prima dell'installazione o dell'esecuzione. Ogni job in esecuzione dispone di una propria directory sorgente, log, gruppi di processi e segnale di annullamento.

I job in coda e in esecuzione compaiono nella vista **Release** del progetto. Il workspace globale mostra i job attivi tra tutti i progetti. Gli operatori possono annullare un job. I visualizzatori possono ispezionarne l'avanzamento. Gli override delle variabili d'ambiente richiedono l'accesso da amministratore. La cronologia dei job conserva i nomi delle variabili d'ambiente e ne omette i valori. Dopo un riavvio del controller, un manifest finale recupera il risultato. Un job incompleto viene identificato come interrotto ed è disponibile per l'ispezione. Usa un nuovo invio per riprovarlo.

#### Eseguire il deploy di una release qualificata {#deploy-a-qualified-release}

Esegui la build su una macchina corrispondente al target di esecuzione, inclusi l'eseguibile Node, l'ABI e la libc. L'entry point in primo piano `release build` supporta i builder CI isolati privi di un controller attivo. Uno store di release condiviso compatibile con S3 e configurato trasferisce le release qualificate tra un builder e un controller. L'indice viene pubblicato dopo che tutti i byte sono arrivati. I writer attuali indirizzano ciascun payload tramite SHA-256 ed eseguono il commit di un indice in formato 2 utilizzando una PUT S3 condizionale. Publisher concorrenti con build diverse sotto lo stesso ID non possono sovrascrivere il payload vincente. Misurazioni concorrenti della stessa build vengono unite rispetto all'indice corrente. I reader verificano ogni payload e il manifest prima di installare la release.

Aggiorna i controller che pubblicano o scaricano da uno store condiviso prima di abilitare le scritture in formato 2. I reader attuali accettano anche il formato 1. Un indice legacy invariato rimane nel formato 1. L'aggiornamento del suo contenuto o l'esecuzione di una riparazione pubblica uno snapshot verificato in formato 2. Le applicazioni già installate utilizzano la propria selezione locale. L'endpoint S3 deve supportare le PUT condizionali e gli ETag forti.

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

**Release → Compila una release** offre **Pubblica build verificata nello store condiviso** quando il controller annuncia una destinazione configurata. Entrambi i client inviano lo stesso job. La pubblicazione inizia dopo il superamento di tutti i gate e la compilazione degli artefatti richiesti. La ricevuta finale include lo SHA-256 dell'indice. Se un controller perde la risposta, ispeziona il job e usa `release push <id>` per riconciliare la build completata. Un builder isolato può comunque eseguire una build in primo piano e pubblicare la propria directory verificata con `release push` da una macchina configurata.

**Release → Deploy** e la finestra di dialogo della release dello stack accettano una selezione dal catalogo o un ID di release esatto. Il controllo iniziale è in sola lettura. **Recupera e verifica** trasferisce una release mancante nel catalogo del controller e ripete l'ammissione del target. La preparazione esegue inoltre lo staging degli archivi installati per uno stack locale. Gli operatori su stack diversi che richiedono la stessa release mancante condividono il download. Una directory locale incompleta rimane intatta per le indagini. Un comando esplicito `stack start --release` può eseguire il recupero direttamente dallo store configurato. La ripresa automatica utilizza la selezione installata.

Durante l'avvio, la CLI interattiva e la Console mostrano l'evoluzione delle osservazioni su nodi e applicazioni per il progetto, lo stack e la release selezionati. La finestra di dialogo può aprire lo stack mentre l'esecuzione prosegue. Un trasferimento completato o un feed di avanzamento non disponibile non conclude l'avvio. Dopo il deploy, ispeziona le ricevute di avvio e la readiness delle applicazioni. Il rollback utilizza la release verificata precedente attraverso le stesse operazioni di ammissione e avvio. Verifica la compatibilità del database e conserva un punto di ripristino specifico per lo stack quando una migrazione modifica dati persistenti.

Gli slot di build e i lease di deploy proteggono risorse diverse. Su nodi disgiunti, i progetti eseguono il deploy in modo indipendente. I deploy immutabili attendono fino a cinque minuti un writer identificato su un nodo condiviso. Imposta `settings.deploymentLeaseWaitSeconds` da 0 a 1800 nella dichiarazione dello stack. Il valore zero segnala immediatamente la contesa. `stack progress` e la vista di deploy della Console mostrano il nodo occupato e lo stack che lo detiene. Gli altri nodi acquisiti vengono rilasciati durante l'attesa. Un nuovo controllo di ammissione precede la prima mutazione dopo la contesa. Un comando remoto non risolto richiede un'ispezione. Tutti i nodi di destinazione devono essere raggiungibili per acquisire i rispettivi lease per un deploy immutabile.

Il design del control plane descrive i confini di proprietà e gli scenari di errore per gli host condivisi. [Audit e progettazione del deploy multi-progetto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Ispezionare la provenienza delle migrazioni {#inspect-migration-provenance}

Un artefatto applicativo registra il proprio pacchetto Git proprietario in
`artifacts[].packageSource`. La mappa `migrations` identifica i file di migrazione
tracciati; `migrationPrograms` identifica i moduli di ingresso dichiarati esplicitamente,
inclusi i registri i cui nomi file non contengono `migrations`.

Ogni voce dichiarata registra il percorso sorgente, il blob Git e lo SHA-256, oltre al
percorso compilato e allo SHA-256 provenienti dalla closure effettivamente impacchettata. Il builder utilizza la
stessa proprietà del database e gli stessi override di stack del deploy. Con `--for <stack>`,
registra le dichiarazioni di quello stack. Senza uno stack selezionato, combina gli
stack configurati e rifiuta i binding in conflitto. Verifica i file fisici
e i byte sorgente committati senza valutare il codice dell'applicazione o delle migrazioni.

La provenienza del programma non dimostra quali migrazioni siano state eseguite in un database, né
inventaria ogni file sorgente importato. Un registro può cambiare quando si aggiunge una
migrazione; la sua impronta è separata dalla mappa immutabile dei file di migrazione.
Il runner condiviso Kysera rimane responsabile del confronto tra i corpi delle migrazioni applicate
e la cronologia del database. Le applicazioni importate conservano i record del produttore.
Record mancanti in un artefatto precedente significano **sconosciuto**, e una mappa vuota dei
file di migrazione non dimostra l'assenza di programmi di migrazione.

### Ispezionare un archivio senza eseguirlo {#inspect-an-archive-without-running-it}

Usa l'entry point pubblico `@omnitron-dev/omnitron/release-archive` quando gli strumenti
devono ispezionare moduli compilati, binari nativi o asset statici offline:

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
dallo store ispezionato. Il risultato include l'artefatto consumer, il suo producer
e target originali, la closure verificata, nonché la dimensione e lo SHA-256 di ogni file richiesto.
Lo store predefinito può essere sovrascritto con `releasesRoot`.

L'ispezione riutilizza il caricamento della release, l'estrazione delimitata e la verifica completa
della closure. Accetta un target diverso dalla macchina di ispezione e non importa mai
il codice applicativo, non avvia un owner né registra un'installazione.
I file richiesti devono essere membri regolari fisici. L'hashing viene eseguito in streaming;
`includeContents` abilita al massimo 4 MiB per file e 16 MiB per richiesta.
È possibile richiedere fino a 64 file, oltre all'entry di avvio. Le copie temporanee
private vengono rimosse sia in caso di successo sia in caso di errore. Continuano ad applicarsi
i limiti di risorse esistenti del verificatore sull'intero albero.

Questo dimostra l'integrità rispetto al manifest attendibile, non l'autorizzazione al deploy,
il superamento dei gate di release, il comportamento dell'applicazione o la sicurezza delle migrazioni. Un archivio legacy
privo di avvio compilato, closure o target registrati viene rifiutato. Il loader condiviso
verifica tutti gli archivi nella release selezionata, quindi un artefatto fratello assente o corrotto
impedisce anch'esso l'ispezione.

### Corrispondenza del target di esecuzione {#match-the-execution-target}

Un archivio applicativo verificato contiene il proprio codice compilato, le dipendenze di produzione, i pacchetti opzionali installati e i peer risolti. Compilalo con il sistema operativo, l'architettura, il binario Node e la libc di destinazione. `omnitron release show <release>` e **Releases → Built with** mostrano il target. I manifest più vecchi mostrano *Target not recorded*. L'output JSON include anche il digest dell'eseguibile Node.

L'applicazione possiede il proprio SDK completo e il proprio bootstrap adapter. L'installazione locale e quella remota preservano lo stesso grafo delle dipendenze archiviato: i byte dei pacchetti, i peer, le dipendenze opzionali e le identità dei moduli restano quelli ammessi dalla build. Un owner aggiornato in modo indipendente fornisce la supervisione dei processi e l'eseguibile Node esatto; non sostituisce i pacchetti Titan o Omnitron dell'applicazione. Il commit dell'SDK dell'applicazione e il commit dell'owner sono identità separate e possono differire.

Entrambi i percorsi utilizzano la stessa estrazione delimitata dell'archivio e la stessa verifica di chiusura. Prima dell'esecuzione, verificano il digest e la dimensione dell'archivio, l'entry point di avvio compilato, il grafo dei pacchetti privati, il payload completo, il target e le opzioni Node consentite. La distribuzione verificata viene eseguita offline, senza installare dipendenze né ricollegare il grafo. Una mancata corrispondenza rifiuta l'operazione indicandone la causa; ricompila per il target richiesto o correggi l'input dichiarato invece di modificare un archivio installato.

L'ammissione remota e la distribuzione verificata utilizzano lo stesso probe nativo autenticato dell'owner. Esso verifica il supervisore registrato, il processo attivo, il runtime sigillato e il protocollo privato di esecuzione residente Netron 1. Il probe misura il target con l'eseguibile Node effettivo dell'owner, indipendentemente dal controller e dalla shell di login SSH. L'ammissione confronta piattaforma, architettura, versione di Node, ABI nativa, SHA-256 dell'eseguibile e libc rispetto al produttore di ciascun artefatto. Un commit di framework corrispondente non può sostituire questa prova; commit di framework differenti sono validi.

Il backend ricevente fornisce l'estrattore dal proprio runtime attestato; l'owner fornisce il binding di esecuzione. L'ID dell'owner, il PID e l'epoca del controller vengono verificati prima della distribuzione, della registrazione e dell'avvio. Un protocollo sconosciuto, un demone accoppiato o un grant modificato rifiutano l'operazione. Questi controlli preservano i requisiti esistenti di ruolo e di isolamento del destinatario (recipient-fencing); non costituiscono una transazione tra nodi. Un owner più vecchio può eseguire lo stesso SDK compatibile della propria applicazione senza richiedere le funzionalità più recenti delle ricevute di avvio.

L'impostazione opzionale `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corrispondere al valore registrato nell'archivio. Percorsi di moduli aggiuntivi, loader e preload non possono essere attestati. Dopo l'avvio, l'owner verifica l'entry point dell'applicazione, il runtime e l'albero dei file installato. La ricevuta di avvio consente alla CLI e alla Console di distinguere la cronologia di distribuzione dalla release che un processo sta effettivamente eseguendo.

### Interpretare un avvio remoto dopo una risposta persa {#remote-start-evidence}

Una connessione interrotta lascia due domande distinte. Il nodo ricevente ha avviato l'applicazione? Il controller può confermare quale release è in esecuzione? Controlla la ricevuta di avvio del ricevente, il conteggio delle applicazioni online e lo stato di salute dell'applicazione prima di ripetere un avvio.

**Disponibile nella versione 0.4.16.** Il controller può leggere la diagnostica con ambito del ricevente dopo la perdita di una risposta SSH. Distingue tra un risultato in sospeso, un timeout, una connessione persa con il demone e una configurazione modificata. Un avvio parziale può includere il numero di applicazioni online. L'output CLI grezzo rimane sul nodo ricevente. [Implementazione](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

Nella stessa revisione del codice sorgente, il provisioning può attendere fino a due minuti quando gli unici controlli non completati sono i primi probe di salute di Docker. Verifica le stesse identità dei container e il risultato completo del provisioning prima dell'installazione dell'applicazione. [Modifica al provisioning](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Fissare uno stack locale {#pin-a-local-stack}

Uno stack locale può mantenere il codice della propria applicazione separato dal checkout dello sviluppatore. La release selezionata identifica l'archivio e il manifest utilizzati per i futuri avvii. La configurazione del progetto registrato continua a fornire le directory di lavoro, l'ambiente, le posizioni dei dati e l'infrastruttura. Uno stack che non ha mai selezionato una release continua ad avviarsi dal proprio working tree.

L'ammissione confronta gli input sorgente della configurazione con il commit della release. Gli import relativi possono raggiungere configurazioni sorelle o file condivisi ovunque nello stesso repository; tali file e le directory di configurazione distribuite partecipano al controllo. Un collegamento simbolico utilizzato e la sua destinazione risolta partecipano entrambi: modificare solo il collegamento non può selezionare silenziosamente un'altra configurazione con byte attuali identici. Ogni collegamento utilizzato deve essere tracciato, inclusi i collegamenti nei percorsi delle directory; la sua destinazione risolta deve rimanere all'interno dello stesso repository e non può essere un input sorgente ignorato. Le stesse regole coprono i collegamenti utilizzati dai file di configurazione distribuiti. Collegamenti non tracciati o che escono dal repository, destinazioni ignorate, codice importato al di fuori del repository e sorgenti all'interno di un sottomodulo Git privo di un proprio binding verificato comportano il rifiuto dell'ammissione.

Un errore nell'inventario degli input arresta la preparazione; non riduce silenziosamente l'insieme dei file verificati. I normali file di runtime ignorati, come i segreti locali alla macchina letti esplicitamente dalla configurazione, rimangono input di runtime i cui byte non vengono verificati rispetto al commit della release. Questa eccezione non rende ammissibili il codice importato ignorato o la destinazione ignorata di un symlink utilizzato. Una ricevuta sorgente non attesta ogni file o servizio esterno che il codice di configurazione attendibile può leggere.

1. Compila la release del progetto per il target di esecuzione locale. Ogni applicazione
   necessita di un entry point impacchettato e di un grafo completo delle dipendenze di produzione. Le app
   bootstrap devono risolvere il proprio adapter Titan e Omnitron compatibile. Per impostazione predefinita,
   il bootstrap impacchettato è `dist/bootstrap.js`. Imposta `releaseEntry` dell'app
   per selezionare un file JavaScript compilato diverso all'interno del suo pacchetto.
2. Esegui `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparazione verifica gli archivi e li prepara in una directory privata.
   Può essere eseguita mentre lo stack serve traffico. Una preparazione riuscita può
   segnalare `prepared: true`, `ok: false`, `state: "requires-stop"`. I file
   sono pronti, ma le applicazioni attive utilizzano ancora il codice precedente.
   Per uno stack locale gestito da un owner indipendente, `declarations: "refresh-required"`
   significa che il controller necessita delle dichiarazioni di questo candidato specifico prima
   di poter esaminare la preservazione. Un amministratore esegue
   `omnitron topology refresh <project> <stack> --release <release>` mentre il
   deployment corrente è attivo. Ispeziona eventuali errori di acquisizione per singola applicazione.
   Controlla nuovamente l'ammissione ed esegui `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` per esaminare le risorse effettive prima
   di pianificare l'arresto. Un posizionamento che richiede un arresto continua a segnalare tale stato.
3. Registra la selezione corrente da `omnitron --json stack status <project> <stack>`
   e concorda una finestra di manutenzione dell'applicazione. Per mantenere in esecuzione i database e gli altri
   container dello stack, esamina
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi
   esegui la stessa modalità con `--review <digest>`. Questo arresta le applicazioni,
   disabilita la ripresa automatica e preserva la proprietà dell'infrastruttura e la
   release selezionata. Conferma ogni ricevuta di arresto prima di procedere. Ometti
   `--keep-infrastructure` solo quando il piano esaminato include la rimozione dei container.
   Mantieni disponibile la release precedente o il working tree per un eventuale ripristino.
4. Esegui `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilità dell'applicazione e i controlli di salute specifici del sorgente. Un successivo
   avvio normale, incluso il ripristino del controller, seleziona lo stesso manifest. I ricaricamenti
   del progetto preservano l'entry fisica della release.

Il controller memorizza l'ID selezionato e lo SHA-256 del manifest in SQLite. L'owner
mantiene le applicazioni isolate mentre le loro definizioni cambiano. Se l'owner perde
una conferma durante il cambio, ispeziona lo stack prima di emettere un avvio
esplicito per completare l'operazione. Contenuti della release modificati o mancanti bloccano l'avvio.

Prima di testare il ripristino da crash del controller, verifica che
`execution.recovery.status` sia `ready` per la nuova generazione. L'arresto o
l'avvio di un'applicazione invalida il certificato precedente. Un crash prima
del certificato successivo lascia l'owner residente a servire le sue applicazioni e
il supervisore in attesa di riconciliazione. Consulta [Ripristino dopo un crash del
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Per effettuare il rollback, conferma che le applicazioni interessate siano state arrestate ed esegui lo stesso
comando di avvio con l'ID della release precedente. Se il sorgente originale era il
working tree, usa `omnitron stack start <project> <stack> --working-tree`.
La scelta influisce sui riavvii successivi. Le migrazioni del database, le scritture esterne e
gli eventi arrivati durante l'inattività richiedono un proprio piano di compatibilità e ripristino.
Un rollback del codice non ripristina tali dati.

Un pin locale richiede un execution owner indipendente connesso su macOS o Linux
e il digest dell'eseguibile Node registrato in fase di compilazione. Un'allocazione posseduta da un altro controller
riceve la propria release da quel controller. Un gateway locale che serve una directory
statica mutabile del working tree non può utilizzare questa selezione della release. Un'applicazione
che si affida a uno script o a un symlink esterno all'archivio deve impacchettare tale dipendenza
prima di poter essere fissata.

### Modificare le applicazioni di uno stack locale {#changing-a-local-stacks-applications}

Usa la stessa procedura di preparazione della release, arresto verificato e avvio esplicito quando uno stack locale aggiunge o rimuove applicazioni. Uno stack di sviluppo non vincolato utilizza lo stesso contratto dell'owner con la propria configurazione registrata. L'owner deve annunciare `stoppedStackReconciliation@1`. Il comando CLI `stack prepare-release` e la fase di ammissione della release in Console mostrano quali registrazioni mantenute verranno ritirate. Un owner precedente segnala l'aggiornamento dell'owner richiesto prima che la release selezionata venga modificata.

1. Conserva la configurazione precedente, la release e il piano di ripristino dei dati. Prepara la nuova configurazione e la nuova release, inclusi gli archivi completi dei producer per eventuali applicazioni importate. L'hash dello script di un worker condiviso da solo non vincola l'SDK che importa.
2. Verifica e completa l'arresto dell'**intero vecchio stack**. Il suo inventario mantenuto include le applicazioni già rimosse dalla configurazione di destinazione. Usa `--keep-infrastructure` quando i suoi database e gli altri container devono rimanere attivi.
3. Avvia esplicitamente la nuova release. L'owner verifica le esatte generazioni arrestate, elimina i watcher dei sorgenti obsoleti, aggiorna le definizioni mantenute e ritira le registrazioni al di fuori del grafo di destinazione. Quindi ammette il normale avvio ordinato per dipendenze. Log, artefatti e infrastruttura vengono preservati.
4. Verifica la release osservata e lo stato di salute di ciascuna applicazione. Dopo un'interruzione del controller, ispeziona lo stato effettivo dell'owner e riprova esplicitamente l'avvio selezionato. Il ripristino a freddo legge la stessa selezione SQLite. Il boot e la ripresa automatica non rimuovono mai autonomamente le applicazioni mantenute.

Per il rollback, arresta lo stack corrente, ripristina la configurazione precedente e seleziona esplicitamente la sua release precedente. Le registrazioni precedentemente ritirate vengono ricreate a partire da quegli artefatti sigillati originali. Un piano obsoleto, un'uscita del processo non confermata, un'operazione incompleta o una scrittura durevole non riuscita blocca la transizione; non viene trattata come una rimozione riuscita.

Uno stack di sviluppo separato può quindi fornire HMR mentre uno stack di servizi condivisi mantiene il proprio grafo producer sigillato. La suddivisione di uno stack misto esistente richiede comunque un arresto verificato di tutte le applicazioni appartenenti a quel vecchio stack. Ciò non fornisce un arresto o una selezione del sorgente persistente e pubblica per singola applicazione, e non rende sicuro il cambio dell'intero stack senza verificare i servizi condivisi coinvolti.

### Modalità di sviluppo e release selezionata {#development-mode-and-a-selected-release}

Uno stack locale può eseguire la propria working tree registrata oppure una release selezionata. Un host locale, un checkout di progetto usato come `cwd` e `watch: true` non implicano che il codice in esecuzione provenga da quel checkout. Ispeziona l'identità della release osservata e l'entry point di ciascuna applicazione. Un server web statico impacchettato non esegue Vite né fornisce HMR; modificare il checkout non può aggiornare quel server.

La selezione persistente attuale si applica all'**intero stack**. `stack start --working-tree` modifica gli avvii successivi per tutte le sue applicazioni e richiede un arresto verificato di quello stack. `project reread` preserva la release selezionata. Al momento non esiste un selettore durevole per singola applicazione tra codice della working tree e codice di release. Non sostituire un payload installato né ridefinire privatamente una voce dell'owner per simularne uno: ciò aggira la selezione e può andare perso durante il ripristino.

Una transizione affidabile per singola applicazione richiede la stessa selezione persistente del sorgente in avvio, rilettura e diagnostica, insieme a una transizione dell'owner circoscritta alle applicazioni selezionate. Deve preservare le identità degli altri processi, sopravvivere a un'interruzione del controller e conservare il sorgente precedente per il rollback. Finché tale contratto non sarà implementato e qualificato, uno stack contenente servizi scientifici o di produzione condivisi non deve essere commutato in modalità di sviluppo come correzione per il frontend.

### Usare un'applicazione di un altro progetto {#use-an-application-from-another-project}

Un consumer può vincolare un'applicazione proveniente da una release producer compilata in modo indipendente. La release producer deve già esistere nel release store del controller. Ottieni il suo ID e l'esatto `manifestSha256` con `omnitron --json release show <release-id>`; Console mostra lo stesso digest sotto **Releases → Built with → Manifest SHA-256**. Registra entrambi i valori nella configurazione del consumer:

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

Compila il consumer tramite il normale comando `omnitron release build`. Esso verifica i gate del producer, la dimensione e il digest dell'archivio, l'entry congelato, la sorgente del pacchetto e il target di esecuzione. Un vecchio archivio privo di tali record non può essere importato. Un alias del consumer modifica il nome dell'applicazione nel proprio stack; non ricompila l'archivio né sostituisce l'SDK del producer. Il consumer trasporta i byte esatti del manifest del producer e il relativo archivio, rimanendo così autonomo qualora la release producer autonoma venisse successivamente rimossa dallo store. Le importazioni annidate preservano ogni riferimento al producer e i relativi risultati indipendenti dei gate.

In **Releases → Artifacts**, espandi la sorgente di un'applicazione per vedere il repository e il commit del producer, il commit dell'SDK, il target e la catena di manifest. L'output testuale e JSON della CLI mostra la stessa origine per singola applicazione. I campi sorgente di livello superiore del consumer descrivono comunque la propria build. Questi sono input di build registrati; le osservazioni di avvio correnti rimangono in **Deployment state**.

Le applicazioni importate utilizzano attualmente l'installazione di release **locale** verificata. Prepara e seleziona la release del consumer come descritto sopra. L'eseguibile Node, l'ABI e la piattaforma del producer devono corrispondere all'owner di esecuzione locale, e il suo adapter e le sue dipendenze devono rimanere all'interno dell'archivio. La sua directory di lavoro predefinita è il pacchetto installato. Un `cwd` esplicito può indicare dati mutabili esterni, ma non deve reintrodurre codice runtime o dipendenze da un checkout di sviluppo. Una voce `releaseFrom` non può inoltre sovrascrivere `bootstrap`, `script`, `releaseEntry`, `releaseRoot` né abilitare un watcher.

La preparazione verifica il codice senza eseguire il bootstrap del producer. I dettagli sui prerequisiti e sulla topologia rimangono sconosciuti finché la relativa dichiarazione non è disponibile attraverso il normale ciclo di vita dell'applicazione; un'importazione non risolta viene segnalata esplicitamente. Quando si sostituisce una release selezionata, i controlli sulle migrazioni confrontano l'effettivo pacchetto producer e i suoi file di migrazione esistenti. Una provenienza precedente mancante o migrazioni applicate modificate bloccano l'aggiornamento.

Il deployment remoto di un'applicazione importata viene rifiutato prima di qualsiasi modifica di provisioning o registrazione. Richiede dichiarazioni di deployment acquisite dal producer e un owner remoto compatibile; un'importazione locale non conferisce tali capacità. Gli owner locali precedenti possono eseguire il pacchetto verificato senza segnalare alcuna ricevuta di avvio. La release selezionata e i file ispezionati rimangono prove utili, ma nessuno dei due viene presentato come un'identità di processo corrente confermata.

### Montare un artefatto di release in un servizio Docker locale {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` quando un servizio, come ad esempio un gateway, necessita dei file distribuiti nell'artefatto di un'applicazione. Ad esempio, un gateway può servire la directory `dist/public` di un'applicazione vincolata chiamata `web`:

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

Dichiara `web` in `apps`. Imposta `enabled: false` quando il gateway serve i suoi file e lo stack non deve avviare alcun processo web. Il builder della release include l'artefatto referenziato, verifica la dichiarazione di mount e registra eventuali programmi di migrazione dichiarati. La compilazione della prima release consumer non richiede alcuno stack in esecuzione né alcuna installazione consumer esistente.

Prima di avviare lo stack, prepara e seleziona la release consumer. Omnitron verifica il payload installato e monta la sua directory in sola lettura in `target`. La diagnostica dello stack in CLI e Console indica l'applicazione, il servizio e il target ancora in attesa di selezione. La topologia può mostrare il servizio dichiarato prima che il relativo artefatto venga installato.

### Leggere l'origine dell'applicazione in esecuzione {#read-the-executing-applications-origin}

Un'applicazione impacchettata può utilizzare l'entry point pubblico `@omnitron-dev/omnitron/runtime` per associare il proprio output durevole ai byte ammessi per il suo avvio. Il normale bootstrap di Omnitron fornisce `RUNTIME_CONTEXT` tramite la dependency injection di Titan prima dell'inizializzazione dei provider eager. Ciò non aggiunge a Titan alcuna dipendenza da Omnitron.

`InstalledRuntimeContext` ha due stati espliciti:

| Stato | Significato | Comportamento dell'applicazione |
| --- | --- | --- |
| `verified` | L'entry compilato, il payload installato, il binding dell'SDK, l'eseguibile Node e le opzioni consentite corrispondono alla ricevuta di installazione privata. | Registra l'identità del producer e del consumer insieme al nuovo output. |
| `unavailable` | Lo sviluppo o un'installazione legacy non dispone di un contratto di origine compatibile. | Segnala una provenienza sconosciuta o rifiuta un'operazione che la richiede. |

Metadati malformati, un payload modificato o un runtime non corrispondente generano `RuntimeOriginVerificationError`. Questi errori non diventano mai un contesto non disponibile. I processi figli di bootstrap verificati devono caricare i moduli compilati dalla stessa installazione verificata. Lo sviluppo su working tree mantiene il proprio normale percorso di caricamento.

Il contesto verificato contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Gli artefatti importati conservano la release, il manifest, l'archivio, il commit del progetto e il commit dell'SDK del producer originale. Il consumer registra separatamente la release selezionata e l'alias dell'applicazione. La preparazione locale e la generazione della ricevuta remota utilizzano la stessa mappatura dell'origine. Quando un owner compatibile verifica un binding del consumer, CLI e Console raggruppano le sue applicazioni sotto quella release selezionata e mantengono ciascun producer originale nelle prove espanse. Producer diversi all'interno di una stessa release consumer non vengono quindi scambiati per deployment in conflitto. Prove del consumer mancanti o malformate non diventano mai una selezione confermata; le ricevute di avvio legacy mantengono il loro significato originale.
Le importazioni remote restano soggette alle restrizioni di deployment descritte sopra.

`ownerAttestation` è esplicitamente `null`: la verifica del payload all'avvio non è una ricevuta di avvio del process owner né una verifica continua della memoria in esecuzione. Un owner precedente può eseguire l'applicazione mentre la sua identità di avvio rimane non segnalata. L'SDK dell'applicazione non può aggiungere capacità dell'owner non supportate.

Per uno script compilato autonomo, chiama `verifyInstalledRuntime(new URL(import.meta.url))` prima di iniziare il lavoro. Questo verifica l'effettivo entry dello script; le variabili d'ambiente, il Git HEAD di un checkout sorgente e la versione di un pacchetto non sono sostituti validi. I DTO del browser possono usare `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` da `@omnitron-dev/omnitron/runtime/identity` senza importare API del filesystem o dei processi. Il parsing valida i sei campi di identità; non ammette un artefatto né dimostra che un chiamante abbia fornito metadati veritieri.

Per un data collector, registra una sessione di ingestione con questo contesto prima di aprire uno stream esterno e preserva quell'identità di sessione attraverso l'elaborazione a valle. Non rietichettare righe storiche o messaggi di un altro producer con il runtime dell'aggregatore corrente. Mantieni esplicite le prove storiche assenti.

### Impacchettare una release specifica del progetto {#package-a-project-specific-release}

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

`releaseFileHashes` rifiuta i link simbolici. Il writer dell'archivio supporta inoltre link relativi interni per i grafi delle dipendenze, ordina le voci, preserva i bit di eseguibilità e rimuove i timestamp del filesystem. La creazione esclusiva protegge una release esistente quando due builder terminano contemporaneamente.

## Build e ispezione {#build-and-inspect}

Registra il progetto ed esegui il commit del relativo file `pnpm-lock.yaml`. Il commit del progetto selezionato determina il modo in cui il controller ottiene il framework.

- **Registro dei pacchetti.** Dichiara `@omnitron-dev/omnitron` in un importer del workspace.
  Il controller risolve la configurazione del registro del progetto, confronta gli archivi
  originali con i digest SHA-512 del lockfile, verifica il loro commit sorgente comune
  e controlla i file dei pacchetti installati. Un checkout affiancato di Omnitron non è
  necessario. Gli archivi devono contenere un `gitHead` completo; i pacchetti meno recenti privi
  di tale evidenza non possono attestare il proprio commit del framework. Le credenziali del registro
  appartengono alla configurazione del package manager, non al manifest di release.
- **Archivi del framework tracciati in Git.** Un workspace può fissare tarball locali del framework
  in Git. Specifica il commit sorgente esatto tramite `--omni-commit <sha>`.
  Il builder di release compila autonomamente tale commit dalla sorgente selezionata,
  confronta il contenuto dei pacchetti con gli archivi, verifica i relativi digest SHA-512
  nel lockfile e controlla i file dei pacchetti installati. Non è obbligatorio alcun provider di hosting né
  nome di branch. Un manifest scritto dal progetto consumatore non può stabilire
  da solo l'origine del pacchetto.
- **Checkout collegato.** Per lo sviluppo del framework, punta i link del workspace a un
  singolo checkout di Omnitron. Il controller compila i pacchetti collegati dal proprio
  clone pulito. Mescolare pacchetti del framework collegati e da registro fa fallire la build.

### Leggere il risultato della build {#read-the-build-result}

Un manifest conservato indica che il packaging è terminato; non significa che la release abbia superato
i propri controlli. CLI e Console interpretano gli stessi esiti registrati per i gate e gli artefatti.
`release build` esce con **0** solo quando tutti i controlli registrati sono stati superati e nessun artefatto
è fallito, con **1** in caso di controllo o artefatto fallito e con **2** quando i controlli sono assenti o
incompleti (inclusi `--skip-gates`, timeout e controlli terminati forzatamente). Un fallimento ha
la precedenza sui controlli incompleti. I segnali e le eccezioni di build precedenti mantengono
i propri normali codici di uscita diversi da zero.

Console contrassegna una build non riuscita come fallita, mostra il motivo specifico legato al gate o
all'artefatto e conserva il relativo ID di release, il manifest, i log e i singoli risultati
per la diagnosi. Il superamento dei controlli di build non autorizza il deployment: l'ammissione di destinazione,
sorgente, runtime, ruolo e ciclo di vita viene comunque eseguita al momento della selezione della release.

### Scegliere una sorgente SDK {#choose-an-sdk-source}

La posizione del repository e la fiducia sono aspetti separati. Omnitron utilizza Git anziché
le API di un provider di hosting per ispezionare la cronologia dei sorgenti. GitHub, GitLab, server
privati, mirror e repository locali adottano lo stesso contratto. Il repository del pacchetto
ufficiale è un valore predefinito fornito dai suoi metadati, non un requisito
della piattaforma.

Mantieni i valori predefiniti del progetto accanto ai gate di release esistenti nel file `package.json`
del workspace:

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

`repository` seleziona la sorgente SDK effettiva. `ref` è facoltativo: un riferimento completo
`refs/heads/...` richiede che il commit esatto appartenga a quel branch; un riferimento completo
`refs/tags/...` richiede che corrisponda a quel tag. Ometterlo non implica `main`.
La configurazione viene letta dal commit del progetto selezionato. La selezione segue un unico
ordine: un override della build, `omnitron.framework` tracciato nel commit, quindi i metadati del repository
del pacchetto framework bloccato nel lockfile. I pacchetti legacy privi di metadati del
repository utilizzano il repository dichiarato dal pacchetto builder. Lo sviluppo collegato utilizza
il proprio checkout collegato, a meno che non venga selezionata una sorgente esplicita. Una configurazione esplicita
non valida genera un errore anziché selezionare silenziosamente un'altra sorgente.

Un override intenzionale per singola build sostituisce tale selezione:

Tramite Console o RPC, la selezione di un altro repository SDK o l'invio di qualsiasi
override dell'ambiente non vuoto richiede una sessione amministratore attiva e un
intento di audit durevole prima dell'avvio della build. Gli script dei sorgenti e le impostazioni
d'ambiente per Git, package manager o interpreti possono eseguire codice come
utente OS del controller. L'audit registra i nomi delle variabili d'ambiente, mai i loro
valori. Un oggetto environment vuoto non costituisce un override.
Gli operatori possono comunque compilare progetti registrati utilizzando le impostazioni di sorgente tracciate nel commit
e l'ambiente esistente del controller. La CLI locale opera con gli accessi esistenti dell'utente
OS invocante; la validazione dell'ambiente continua ad applicarsi.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Le integrazioni e i moduli browser possono validare la stessa richiesta con la funzione pura
`parseFrameworkSource` di `@omnitron-dev/omnitron/release-source`.
Restituisce il contratto `FrameworkSource` e rifiuta campi sconosciuti, riferimenti
ambigui e credenziali; non scarica codice né concede l'autorizzazione a compilare.

La finestra di build di Console espone le stesse opzioni sotto **SDK source**. Le build
ordinarie non richiedono campi aggiuntivi. CLI e Console mostrano il repository selezionato, il ref
e il commit esatto nell'avanzamento della build. Gli override vengono registrati con la richiesta di build e
il manifest risultante conserva il repository risolto, il commit esatto ed eventuale
ref richiesto. Console disabilita gli override in assenza di accesso amministratore attivo o
quando un controller precedente non segnala il supporto; tali controller mantengono il proprio
comportamento precedente di selezione della sorgente.
Le credenziali devono rimanere nell'agente SSH o nel credential helper di Git; gli URL contenenti
password o token HTTP vengono rifiutati prima di registrare la richiesta.

I download dal registro utilizzano la configurazione, l'autenticazione e il client HTTP propri di pnpm.
Il workspace pulito selezionato fornisce `pnpm-workspace.yaml` e `.npmrc`; la configurazione
utente fornisce le credenziali, inclusi i comandi `tokenHelper` riservati all'utente.
I registri per scope, le opzioni TLS e proxy seguono la stessa precedenza del frozen
install. La verifica del download non esegue mai hook del ciclo di vita del pacchetto o `.pnpmfile`.
I byte compressi originali devono corrispondere allo SHA-512 tracciato nel commit prima che il loro
contenuto possa attestare l'identità del pacchetto.

Esegui il controller in un ambiente ordinario privo di reindirizzamenti di repository/oggetti Git
quali `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verifica dei sorgenti rifiuta
tali override perché possono alterare quale repository viene ispezionato. L'esecutore
di release eredita le chiavi dell'ambiente circostante. Una richiesta interna del registro
che richieda la rimozione di una chiave viene rifiutata prima di avviare un worker; un ambiente
parziale non viene trattato come un ambiente di processo isolato. I credential helper di Git
e la configurazione SSH rimangono disponibili.

### Compilare da sorgenti locali {#build-from-local-sources}

Il checkout Git locale del progetto registrato fornisce il commit selezionato; non è necessario
un servizio di hosting del progetto raggiungibile per clonare tali input locali.
Usa esplicitamente un repository SDK locale quando il relativo commit è disponibile solo sulla
macchina di build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Il builder crea comunque cloni puliti, esegue il frozen install e i gate
dichiarati e verifica il contenuto degli archivi. Sono necessarie dipendenze già preparate o un registro
accessibile; scegliere Git locale non rende disponibili eventuali pacchetti mancanti.
Per una build completamente offline, prepara prima tali dipendenze ed eventuali fixture dei gate.

La pubblicazione dei sorgenti è un'osservazione separata effettuata al momento della build. Un repository
locale può costituire un input di build valido senza essere pubblicato in remoto. Un errore di rete
o una discendenza non disponibile risultano **non verificati**, non una prova che il commit non sia
pubblicato. I soli branch di tracciamento remoto nella cache non attestano la pubblicazione.
La policy `release.requireOnRemote` dello stack decide se la pubblicazione remota
confermata sia richiesta per il deployment. Quando è omessa o `false`, la pubblicazione non è
un prerequisito; una release deve comunque soddisfare ogni altro requisito.
Un valore esplicito `true` rimane vincolante, anche per i produttori importati. Gli override
della sorgente non saltano i gate, i controlli dei checksum né tale policy. Questi stati non indicano mai dove è in esecuzione
un'applicazione. L'uso offline richiede inoltre che le sorgenti selezionate, le dipendenze
e i gate dichiarati siano disponibili in quell'ambiente.

In Console, **Releases → Built with** e il comando CLI `omnitron release show`
identificano la sorgente del framework e il numero di pacchetti. Usa `--json` nella CLI per
ispezionare le versioni npm registrate e i digest di integrità. Su uno stack remoto, una
release da registro richiede un execution owner verificato e un target Node compatibile.
Il suo SDK applicativo rimane l'esatto grafo impacchettato identificato dal produttore;
non deve necessariamente condividere il commit SDK dell'owner. Il solo aggiornamento del backend può
lasciare un owner precedente alla gestione delle applicazioni.

L'ammissione della release raccoglie prove native tramite le stesse credenziali SSH
registrate, la verifica dell'host e l'endpoint Netron privato usati per l'installazione. Non
deduce la compatibilità dalla versione pubblica del daemon né richiede che un'applicazione
utilizzi l'SDK del controller. L'attuale probe remoto per managed-owner
supporta le installazioni Linux systemd; l'installazione locale verifica il proprio owner
residente e l'eseguibile nativo sull'host locale. La modifica dell'owner o della concessione
del controller invalida la prova. Un owner non disponibile, un target incompleto o un daemon
accoppiato provocano un rifiuto prima di qualsiasi migrazione o riavvio applicativo. Ripara
la condizione indicata e ripeti la verifica della release; modificare un build stamp non
stabilisce la compatibilità.

Fissa `--project-commit` per riprodurre una build. Per le sorgenti collegate,
`--omni-commit` seleziona una revisione. Per i pacchetti da registro verifica il commit
esatto già fissato dai relativi archivi.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` include il bundle statico per l'ambiente gateway di quello stack.
Il deployment conserva le directory di build montate dai gateway attivi e fermi,
inclusi i gateway più vecchi che montano una build direttamente. Un link `current-<project>-<stack>`
mancante non identifica un'altra build: il mount originale
rimane protetto dalla pulizia di retention. Le schede del browser già aperte mantengono
l'accesso ai propri asset con hash del contenuto quando viene pubblicata una build più recente.

`--keep-source` conserva i cloni di build dopo il successo. `--skip-gates` registra
i gate come non eseguiti; non produce una release verificata idonea per uno
stack che richiede tali gate.

Per eseguire i controlli esistenti del workspace come gate di release, dichiara i nomi
dei relativi script nel file `package.json` del workspace. Ad esempio, imposta
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` quando entrambi gli script
esistono. Ciascuno viene eseguito tramite `pnpm run` in ordine. Uno script fallito o interrotto
lascia ogni gate successivo contrassegnato come `not-run`. Usa una sola definizione di gate per workspace.
Un progetto che fornisce sia questo elenco sia `scripts/gates.mjs` non supera la validazione.

Leggi i risultati dei gate e l'elenco degli artefatti prima del deployment. Il manifest
descrive ciò che è stato compilato; l'audit trail del daemon descrive quale release
ha adottato uno stack.

## Comprendere ciò che è compilato e ciò che è in esecuzione {#understand-what-is-built-and-what-is-running}

Un progetto possiede più stack. Una release è una build archiviata che può essere distribuita su diversi stack; compilarla o scaricarla non avvia alcuna applicazione. Mantieni separate queste osservazioni:

| Evidenza | Cosa stabilisce |
| --- | --- |
| Manifesto della release | Commit dei sorgenti, gate di build e artefatti impacchettati |
| Inventario corrente dello stack | Stato osservato dei processi, conteggio delle applicazioni e raggiungibilità dei nodi |
| Ultimo deployment registrato | L'ultimo record di audit `stack.start` per quello stack |
| Attestazione | Ciò che i probe hanno misurato, su quale stack e in quale momento |
| Istantanea di pubblicazione Git | Il risultato della pubblicazione dei sorgenti registrato al momento della build; le nuove build interrogano l'origine dichiarata |

In Console, seleziona il progetto e apri **Releases**. **Stato del deployment** elenca i relativi stack, il posizionamento, i conteggi delle applicazioni in esecuzione/configurate e l'ultimo deployment registrato. La stessa vista compare nei dettagli della release e dello stack. I collegamenti tra stack e release mettono in relazione queste viste. L'elenco degli artefatti conteggia l'archiviazione sul controller, all'interno del filtro del progetto selezionato. Non è un conteggio dei deployment attivi. **Carico elevato dell'host** registra una media del carico su cinque minuti di un host di build superiore al numero dei suoi core CPU al termine dei controlli; i risultati dei gate restano separati.

Ad esempio, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrivono due stack configurati con il solo stack remoto in esecuzione. Una release storica accanto a `test` non dimostra che quei processi utilizzino ancora quella build dopo aggiornamenti successivi. Gli owner aggiornati segnalano ricevute di avvio verificate: l'ID della release, lo SHA-256 del manifesto originale, lo SHA-256 dell'artefatto, l'ID di avvio e l'orario di verifica viaggiano insieme a ogni osservazione di processo. Console mostra **Release di avvio verificata** solo quando ogni applicazione in esecuzione osservata dispone di evidenze di avvio complete e coerenti. Peer mancanti, owner legacy, manifesti in conflitto e release miste rimangono espliciti. Una ricevuta identifica l'artefatto ammesso all'avvio; non ispeziona continuamente il codice già caricato in memoria. Non dedurre mai l'identità di avvio dall'ultimo record di audit, dal nome di una directory o da un marcatore della cache di build. Un nodo irraggiungibile o una richiesta di inventario fallita rimane sconosciuto, non arrestato o vuoto. Le ricevute di avvio si fidano del nodo, del relativo process owner e del filesystem locale; non sono attestazioni remote firmate contro un host compromesso o un altro processo con gli stessi privilegi dell'utente del sistema operativo.

L'owner segnala inoltre la `generation` corrente dell'applicazione, indipendentemente dal `launchId` della sua ricevuta. Il reader condiviso richiede che questi corrispondano quando l'owner fornisce una generazione. Questo riguarda thread worker, pool di processi e applicazioni esclusivamente worker che non hanno un singolo PID principale; `pid: null` non significa che tale applicazione si sia arrestata. La sostituzione di un figlio invalida la ricevuta corrente. Per le applicazioni installate, la sostituzione automatica ripete la verifica originale dell'eseguibile e dell'ambiente del loader prima di eseguire lo spawn. Una volta stabilizzata l'appartenenza, l'owner controlla nuovamente la release installata e conferma solo gli esatti processi figli del supervisor e worker del pool attivi osservati durante quel controllo. Un file modificato, un'ammissione fallita, un worker mancante o un arresto concorrente mantiene il motivo esplicitamente **non segnalato**. Il normale riciclo dei worker può quindi riacquistare una ricevuta verificata senza riavviare l'intera applicazione. Un ridimensionamento completato parzialmente può confermare i membri effettivi; la readiness e il numero di worker richiesto restano osservazioni separate.

Una generazione obsoleta o malformata non può essere recuperata da un PID positivo. Gli owner più vecchi privi di una generazione mantengono la loro lettura basata sul PID; le applicazioni prive di un PID principale rimangono **non segnalate** finché un owner aggiornato non può osservarne l'avvio. Un aggiornamento del solo backend non può inventare queste evidenze mancanti. Per gli stack distribuiti, ogni replica fisica porta la propria generazione e ricevuta; una riga aggregata non sostituisce mai una replica non disponibile.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Questo comando di sola lettura utilizza lo stesso modello di Console. L'uscita `0` significa che le osservazioni disponibili risolvono il report; `2` significa evidenze incomplete, inclusa una release corrente non segnalata o cronologia/inventario non disponibili; `1` significa errore del comando. Il JSON separa `inventory`, `history` e `runningRelease` per singolo stack. Il JSON precedente di `list` e `show` mantiene `deployedOn` per compatibilità e ne identifica il significato con `deploymentEvidence: "audit-history"`.

Quando mancano le evidenze di avvio o un'installazione potrebbe essere cambiata, usa **Ispeziona i file installati** nella riga Stato del deployment dello stack, oppure `--inspect-installed` nella CLI. Si tratta di un'operazione esplicita di sola lettura disponibile per gli utenti con ruolo viewer; non viene mai eseguita durante il polling dello stato e non riavvia mai le applicazioni. Il nodo vincola la lettura alle osservazioni recenti dell'owner relative a processo, orario di avvio ed entry point, quindi calcola l'hash degli archivi conservati e del bootstrap corrente. Il controller confronta lo SHA-256 dell'archivio **e il conteggio dei byte** rispetto a ogni manifesto di progetto corrispondente.

Il risultato separa una release di base conservata dalle modifiche installate. Un bootstrap modificato o una diversa build del framework segnalata risulta **modificato**. Gli archivi riutilizzati possono corrispondere a più release: tutti i candidati rimangono visibili come ambigui. Un bootstrap corrispondente è solo un controllo parziale dell'installazione; gli altri file e la memoria caricata non sono stati verificati. Le osservazioni su disco non creano mai ricevute di avvio. Archivi mancanti, backend di nodo non supportati, build stamp non disponibili, errori del catalogo e modifiche avvenute durante l'ispezione rimangono espliciti, anziché produrre una falsa corrispondenza. Il JSON aggiunge una raccolta `installed` separata senza modificare `runningRelease`; anche modifiche, ambiguità o ispezioni incomplete escono con `2`.

L'ispezione è limitata: una scansione per nodo, al massimo 32 handle di applicazione, otto archivi per installazione, 512 MiB per archivio e 2 GiB di input di archivi per nodo. I sottoprocessi degli archivi hanno scadenze di dieci secondi e output limitato; il lavoro su disco del nodo ha una scadenza di 45 secondi. Uno stack ispeziona al massimo 16 nodi con quattro richieste concorrenti e segnala eventuali nodi esclusi dal budget temporale. Installazioni più grandi o sorgenti mancanti richiedono un'indagine d'integrità separata. Nessun percorso di file, variabile d'ambiente o contenuto di archivio viene accettato dal viewer.

L'etichetta neutra **Cronologia: test** indica un deployment registrato. **Git: pubblicazione registrata** significa che il manifesto ha registrato un risultato positivo di pubblicazione dei sorgenti. **Git: sorgente non pubblicato** significa che ha registrato un risultato negativo, incluso un sorgente esplicitamente locale. **Git: non verificato** significa che il builder non è riuscito a stabilire la pubblicazione. Queste etichette descrivono evidenze relative ai sorgenti, non l'esecuzione su localhost, lo stato di caricamento sull'artifact store o la disponibilità attuale di un server Git.

Le nuove build interrogano i branch e i tag correnti dell'origine dichiarata. I soli riferimenti remoti in cache non possono stabilire la pubblicazione. I manifesti più vecchi mantengono l'osservazione più debole del tracking remoto effettuata dal loro builder; l'aggiornamento di Console non rafforza né riscrive quelle ricevute. Ricompila per ottenere la nuova osservazione. La policy di stack esistente `requireOnRemote` continua a valutare il risultato registrato in modo che un aggiornamento non invalidi silenziosamente le release fissate o i rollback.

Le configurazioni importate mantengono il proprio namespace di runtime. Lo stato del deployment associa quel namespace al progetto/stack canonico e sceglie il record più recente. Record in conflitto o timestamp non validi rimangono un'incertezza esplicita; non è necessaria alcuna registrazione aggiuntiva del progetto.

L'entry point browser-safe `@omnitron-dev/omnitron/release-reading` esporta `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` per altri client. Compone le API di stack e audit esistenti senza effettuare provisioning, avviare, arrestare o distribuire nulla.

## Identità delle dipendenze {#dependency-identity}

Per lo sviluppo locale dell'SDK, esegui `omnitron sdk init` per installare o aggiornare l'hook pnpm gestito. Gli override relativi `file:` e `link:` vengono risolti dal workspace del consumer nel profilo di sviluppo, incluse le dipendenze transitive. Usa `omnitron sdk registry` per i pacchetti pubblicati oppure `omnitron sdk vendored` per gli archivi committati.

Il bundle locale trasporta i pacchetti del workspace e gli override locali degli archivi `file:`. Chiede a pnpm gli override effettivi, valida il nome del pacchetto di ciascun archivio e ne registra la versione e lo SHA-256 in `BUNDLE.json`. La destinazione installa quegli stessi byte. Un archivio mancante o un archivio al di fuori del proprio workspace sorgente fa fallire la build invece di selezionare silenziosamente il pacchetto pubblicato. La copia viene verificata nuovamente prima del completamento del bundle; la modifica di un archivio durante il packing fa fallire la build. I contenuti dell'archivio, la configurazione di risoluzione e i lockfile partecipano inoltre alla cache di build dell'applicazione, incluse le sostituzioni a parità di versione.

Le dipendenze dirette e le dipendenze opzionali utilizzano lo stesso override dei consumer transitivi. Vengono mantenuti anche gli override di versione del registry. I binari specifici della piattaforma vengono installati sulla destinazione; un albero `node_modules` di macOS non viene mai copiato su Linux. Dopo aver pubblicato una dipendenza su npm, aggiorna la sua versione e il lockfile, rimuovi il suo override dell'archivio locale e verifica un'installazione pulita prima del deployment.

### Verificare una dipendenza dal registry {#promoting-a-dependency-from-npm}

Per una release coordinata di Xec o Kysera, confronta ogni versione esatta con lo SHA-512 salvato dal publisher. Un upload accettato, un tag di distribuzione e un tarball scaricabile possono diventare visibili in momenti diversi. Scarica per nome del pacchetto e versione esatta da una cache pulita per esercitare lo stesso indice di un'installazione. Se questa lettura restituisce `ETARGET` dopo che npm ha accettato l'upload, conserva la ricevuta originale e riprova la lettura man mano che l'indice del registry si aggiorna.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Confronta lo SHA-512 dei byte scaricati sia con l'integrità del registry sia con la ricevuta di preparazione. Una volta che l'intero batch corrisponde, aggiorna insieme i manifesti e il lockfile. Mantieni qualsiasi eccezione alla minimum-release-age limitata a una versione esatta e verificata del pacchetto. Esegui due build da checkout puliti separati con lo stesso eseguibile Node, la stessa versione di pnpm e lo stesso target. Confronta il runtime, gli archivi dell'applicazione e gli asset statici, quindi testa l'ammissione degli archivi risultanti rispetto al runtime di destinazione. Le registrazioni delle release attive continuano a fare riferimento ai propri digest originali.

### Seguire un trasferimento remoto {#following-a-remote-transfer}

Apri **Deployments** nel workspace del progetto oppure esegui `omnitron --json stack progress <project> [stack]`. Ogni avvio di stack remoto assegna un ID operazione al provisioning e alla consegna sui relativi nodi. Espandi **Dettagli del trasferimento** per copiare quell'ID, il timestamp o la release selezionata. Due stack che condividono un host e un nome di applicazione hanno osservazioni separate. L'ultimo report per ogni stack, nodo e applicazione viene mantenuto nella memoria del controller. Un controller precedente potrebbe fornire report senza identità di workspace. Console li mantiene dietro un controllo esplicito. Usa **Audit** per gli avvii registrati e **Releases** per le evidenze di quale artefatto un processo ha caricato.

## Validare i checkout dei sorgenti collegati {#validate-linked-source-checkouts}

Le applicazioni in sviluppo possono condividere un checkout fratello di Omnitron. Il release builder riproduce quel layout relativo con cloni puliti di commit fissati. Gli strumenti applicativi possono utilizzare la stessa validazione tramite l'entry point solo Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Il planner rifiuta più root di sorgenti esterne, target esterni al workspace e layout che escono dalla directory di build isolata. Gli strumenti devono inoltre verificare che i collegamenti installati e i manifesti dei pacchetti esistano. Le dipendenze pubblicate non necessitano di alcun layout di checkout fratello. Non sostituire questa validazione con un numero consentito di collegamenti: l'aggiunta di un modulo del framework non modifica la riproducibilità di un layout.

## Verifica il sistema distribuito {#verify-the-deployed-system}

Un'attestazione registra ciò che le probe hanno misurato riguardo a una release su uno stack specificato.
Il successo della build da solo non dimostra che l'applicazione distribuita funzioni.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara le probe proprie della release sul nodo dello stack e le esegue
sotto il relativo lease di deployment. Il progetto fornisce la propria implementazione delle probe.
Il daemon registra i risultati e la provenienza dei sorgenti delle probe.

Per inviare invece un risultato già raccolto:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utilizza una sola modalità di input: `--on-node` oppure `--from`. Il daemon verifica la validità
temporale dell'attestazione rispetto alla cronologia dei deployment. Un fallimento registrato di una probe rimane un
fallimento; salvare il risultato non lo trasforma in un gate superato.

## Trasferisci una release tra macchine {#move-a-release-between-machines}

Configura `releaseStore` nella configurazione del daemon e conserva le relative credenziali
nel vault. I comandi di trasferimento utilizzano l'artifact store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un'operazione di pull verifica la release ricevuta prima di renderla disponibile localmente.
`--root <dir>` modifica la root locale delle release. `push --repair` riscrive gli oggetti
quando uno store risulta danneggiato; si tratta di un'operazione esplicita di riparazione.

### S3 privato su un nodo di build {#private-s3-on-a-build-node}

Un singolo bucket S3 può servire builder su macchine diverse. Utilizza il relativo endpoint HTTPS quando i builder possono raggiungerlo direttamente. Per un servizio MinIO associato a loopback, configura il builder sull'host di storage con il suo endpoint locale. Sugli altri builder, aggiungi una rotta SSH verso lo stesso bucket nella configurazione del daemon. Omnitron utilizza Xec per aprire un socket di forwarding privato per ogni trasferimento. La CLI, i job di build e la Console utilizzano la stessa configurazione.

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

L'account di servizio SSH necessita solo del forwarding locale verso l'indirizzo loopback numerico e la porta dichiarati. Limita la sua chiave a quella destinazione. Mantieni disabilitati le sessioni shell, l'agent forwarding, i PTY e il forwarding remoto. Una chiave privata cifrata può indicare una voce del vault in `ssh.passphrase`. Prima di abilitare la rotta, verifica il fingerprint del server SSH tramite la registrazione del nodo o un altro canale attendibile. La chiave S3 controlla l'accesso in modo indipendente. Limita un writer agli oggetti del proprio progetto e concedi ai reader solo l'accesso necessario per recuperare release verificate.

Esegui `omnitron release preflight` oppure apri **Releases → Build a release** per vedere la destinazione configurata. Questa ispezione legge la configurazione. Conferma l'effettiva consegna pubblicando una release verificata, eseguendone il pull su un altro host e confrontando l'SHA-256 dell'indice. Una rotta SSH chiusa interrompe il trasferimento. Ripetere l'operazione controlla l'indice S3. Gli endpoint di loopback su macchine diverse indirizzano servizi distinti a meno che la rotta non sia configurata. Aggiorna tutti i client partecipanti prima di introdurre la configurazione SSH opzionale o di scrivere indici in formato 2 in un bucket condiviso.

Per uno store condiviso, emetti credenziali di scrittura indipendenti per il prefisso di ciascun progetto e credenziali di sola lettura per i relativi consumer. Concedi ai writer i permessi di PUT condizionale e GET sugli oggetti del proprio progetto. Mantieni l'identità amministrativa sull'host di storage. Convalida l'accesso con una release sintetica prima di assegnare un profilo operativo. Un reader non deve poter scrivere, un builder non deve poter scrivere nel prefisso di un altro progetto e una GET anonima di un indice noto deve fallire. Confronta il digest effettivo dell'indice e i byte dell'archivio dopo un pull su ciascun host partecipante e dopo un trasferimento interrotto.

Un account OpenSSH dedicato al solo forwarding può usare `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Disabilita il forwarding di socket Unix e il reverse forwarding, l'agent forwarding, X11 e l'allocazione PTY per questo account. Emetti una chiave separata per nodo e rendi le chiavi pubbliche autorizzate leggibili dall'account. Conferma la policy effettiva con `sshd -T -C` e testa una destinazione consentita e una rifiutata. Conserva le credenziali SSH e le credenziali S3 nei rispettivi vault del nodo.

Verifica il supporto di sicurezza del server S3 oltre alla sua compatibilità con le scritture condizionali. L'immagine archiviata di MinIO Community di settembre 2025 accetta scritture contraffatte con unsigned-trailer nelle condizioni documentate nell'avviso del fornitore. Un bucket isolato e una rete privata non verificano la firma di una richiesta. [Avviso di sicurezza MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conserva gli artefatti ripristinabili {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Senza `--yes`, prune segnala ciò che rimuoverebbe. La pulizia applicata protegge
le release indicate dai record di deployment più recenti. Se tale cronologia non è disponibile
o una release registrata non ha un'identità, la normale pulizia applicata rifiuta l'operazione. Questa
protezione non attesta l'identità attuale del processo; conserva esplicitamente gli artefatti di
ripristino e verifica eventuali deployment out-of-band prima dell'eliminazione.

Conservare un artefatto è solo una parte del ripristino. Un'applicazione precedente
deve comunque essere compatibile con lo schema attuale. Consulta
[Prontezza per la produzione](../deployment/production-readiness.md).

## Integrazione degli strumenti di progetto {#project-tool-integration}

Le probe specifiche dell'applicazione e gli strumenti per gli account appartengono al repository
dell'applicazione. Omnitron fornisce il trasporto verso i nodi, il coordinamento dei deployment e gli
indirizzi dei container.

L'ambiente dei container utilizza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. Il namespace
deriva dal nome registrato del progetto, convertito in maiuscolo con la punteggiatura sostituita
da underscore. I valori utilizzano il prefisso effettivo dei container dello stack. Un progetto
denominato `sample` riceve quindi `SAMPLE_PG_CONTAINER`, anche se i suoi
container utilizzano un prefisso personalizzato.

Questo contratto consente a un'applicazione privata di fungere da banco di prova per i test di integrazione
senza rendere la sua identità parte del framework.

Gli strumenti TypeScript lato operatore possono importare `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` da `@omnitron-dev/omnitron/operations`.
Questo è un entry point server/CLI: tienilo fuori dai bundle per browser e lascia che il
daemon conservi le credenziali di trasporto nel proprio vault. Le pipeline standard della CLI e della Console
restano l'interfaccia per eseguire e tracciare i deployment.

### Verifica una ricevuta di deployment {#deployment-target}

Una Pipeline può concludersi con successo dopo aver preparato una build. Per stabilire se
abbia anche attivato l'applicazione prevista, verifica separatamente il target salvato e la
ricevuta di esecuzione. Gli helper in
`@omnitron-dev/omnitron/deployment-target` rispondono a tre domande.

| Domanda | Verifica |
| --- | --- |
| È questa la rotta prevista? | `registeredDeploymentTarget` legge `OMNITRON_DEPLOYMENT_TARGET` da un singolo step Xec incondizionato senza retry né dipendenze. Il target associa progetto, stack, ID del nodo, commit dell'operatore, revisione e digest dell'artefatto. Il nodo deve corrispondere allo step. |
| Era questa la richiesta esaminata? | `matchesDeploymentRequest` confronta gli ID dell'esecuzione e della Pipeline, la revisione attesa della definizione, il target e il digest di revisione opzionale. Un'esecuzione parametrizzata non può qualificarsi. |
| Ha segnalato l'attivazione? | `deploymentConfirmed` richiede il successo dell'esecuzione e del singolo step Xec, codice di uscita zero e una riga JSON finale contenente solo `status: "confirmed"` e il corrispondente `deployment`. |

Usa `checkedDeploymentCatalog` sui primi due risultati della discovery con ambito.
Scarta le righe non correlate provenienti da controller più vecchi che ignorano l'ambito.
Una rotta salvata non conferisce alcuna autorità. Per lo stato attuale del processo, segui
[la release in esecuzione](#understand-what-is-built-and-what-is-running).

## Riferimento ai comandi {#command-reference}

| Comando | Scopo |
| --- | --- |
| `omnitron release build <project>` | Compila commit bloccati di progetto e runtime |
| `omnitron release list` | Elenca gli artefatti del controller e la cronologia dei deployment registrati |
| `omnitron release status <project>` | Osserva il posizionamento dello stack, lo stato del processo e la cronologia separata dei deployment |
| `omnitron release show <id>` | Ispeziona commit, gate e artefatti |
| `omnitron release attest <id>` | Registra i risultati delle probe per uno stack |
| `omnitron release push <id>` | Carica nell'artifact store configurato |
| `omnitron release pull <id>` | Recupera e verifica una release archiviata |
| `omnitron release prune` | Mostra l'anteprima o applica la conservazione |

Usa `--help` su un comando per l'elenco completo delle relative opzioni.

## Preparare senza danneggiare la release in esecuzione {#prepare-without-damaging-the-running-release}

L'installazione remota delle applicazioni utilizza una directory separata identificata dalla versione del pacchetto e dal digest dell'artefatto. La reinstallazione di una versione del pacchetto non cancella la directory attualmente in esecuzione. Un trasferimento non riuscito, una convalida dell'archivio fallita o un controllo del target fallito lascia intatti i file dell'applicazione esistenti. Le release verificate non installano mai i pacchetti all'arrivo. Il percorso esplicito del bundle di sviluppo legacy prevede controlli di installazione e del motore separati; non costituisce un ripiego per una release verificata rifiutata.

La ricevuta di installazione registra l'SDK e il payload dell'applicazione invariati, le identità del produttore e del consumatore, il target di esecuzione esatto e il binding al proprietario fisico. Il riutilizzo della ricevuta di un altro proprietario viene rifiutato anche quando i byte del relativo SDK coincidono. La preparazione non valuta alcun modulo applicativo. Una voce installata deve superare il controllo della propria ricevuta prima dell'introspezione di bootstrap o dell'esecuzione di script; una ricevuta mancante o modificata non può trasformarla silenziosamente in un'app di sviluppo.

Per ciascun nodo, tutti gli artefatti selezionati devono essere installati e migrati con successo prima di pubblicare le nuove definizioni di avvio. Se una preparazione fallisce, nessun candidato su quel nodo viene attivato. Eventuali migrazioni precedenti riuscite potrebbero aver già effettuato il commit: non si tratta di una transazione distribuita tra i database delle applicazioni. Utilizzare modifiche dello schema retrocompatibili e backup del database verificati.

La pubblicazione preserva le definizioni delle applicazioni al di fuori del deployment selezionato, aggiorna i percorsi di release del contratto esplicito di aggiornamento dell'host mantenendone gli hook e scrive i file di avvio privati tramite sostituzione atomica dei file. Uno snapshot privato di registrazione sul nodo supporta il ripristino della configurazione precedente dopo un errore di pubblicazione/registrazione. Una pubblicazione multi-file può essere interrotta; il controllo preliminare (preflight) di aggiornamento dell'host rifiuta una configurazione incoerente. Il ripristino della configurazione non dimostra di per sé che i processi in esecuzione siano stati riportati indietro; ispezionare lo stato di salute dell'applicazione e l'esito del deployment.

### Compilare in anticipo rispetto al checkout in esecuzione {#published-source}

Supponiamo che un checkout registrato pulito debba rimanere alla revisione A mentre il relativo branch pubblicato è pronto per la revisione B. Per una singola operazione `xec update stack-auto`, inserire un oggetto `publishedSource` sotto `builder` in una policy privata separata. Accetta esattamente tre campi.

| Campo | Evidenza richiesta |
| --- | --- |
| `localCommit` | SHA completo di A. Il branch in checkout, il relativo ref di branch locale e HEAD devono coincidere. |
| `commit` | SHA completo di B, un commit distinto discendente da A. Il ref locale di tracking remoto e il branch annunciato dal remoto devono entrambi puntare a B. |
| `remoteSha256` | SHA-256 in minuscolo dell'URL di fetch approvato, senza newline finale. Il remoto deve avere un solo URL di fetch e un URL di push identico. |

L'emittente compila uno snapshot pulito dal ref di tracking verificato, lasciando intatti il checkout registrato e le relative dipendenze. Una modifica a una delle due revisioni o al remoto prima dell'invio blocca l'aggiornamento. Mantenere la stessa policy per la revisione, la preparazione, l'attivazione e la riconciliazione dopo una risposta persa. Una successiva modifica al branch non può indicare se un'operazione inviata sia stata eseguita. Ispezionare la relativa ricevuta prima di prendere un'altra decisione.

Questa modalità esclude `--watch`. Omettere `publishedSource` per seguire il branch locale. Per un passaggio di consegne del backend, verificare separatamente eventuali [ricevute di mount storici](./backend-handoff.md#historical-mounts).

### Preparare un gateway in staging mentre il vecchio sito serve il traffico {#prepare-gateway}

Per un gateway diretto, richiedere lo staging durante la **prima** distribuzione di Files. Da un checkout del controller compilato con una policy applicativa revisionata, fermarsi alla preparazione per ispezionare il risultato prima di effettuare il passaggio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparazione verifica l'albero candidato mentre il sito originale rimane attivo. Una preparazione esistente mantiene i propri input originali. All'attivazione, la transizione `preserve` controlla l'infrastruttura in esecuzione e gli alberi sorgente e di destinazione revisionati. Un ritorno controlla anche la generazione selezionata.

Se la release modifica un modulo OpenResty esistente, entrambi i peer devono supportare `--stage-gateway-lua`. Includerlo insieme a `--stage-direct-gateway` nella prima preparazione. Nell'albero montato può cambiare un solo file regolare `lua/<name>.lua` con permessi `0644`. La directory deve rimanere montata in sola lettura nello stesso container del gateway.

Durante l'arresto trattenuto, il destinatario verifica i byte montati, testa la configurazione e consente un solo ricaricamento dopo la convalida. Deve osservare worker sostitutivi stabili sotto lo stesso master. Se manca una risposta o i worker deviano, conservare entrambe le build, il record di arresto e il journal del destinatario. Riconciliare l'operazione prima di qualsiasi altra azione. Non ripetere il ricaricamento.

`omnitron fleet publish-assets` conserva separatamente gli asset pubblici immutabili. Scegliere un ID nodo oppure `--local` e fornire `--request` con il proprietario e gli inventari sorgente fissati. La ricevuta riporta i file aggiunti e riutilizzati. Ciò consente di mantenere disponibili ai browser i vecchi chunk con hash attraverso un passaggio.

Il protocollo di deployment utilizza tre comandi nascosti sul destinatario. `omnitron fleet stage-static` verifica un albero caricato, `omnitron fleet select-static` controlla o commuta il selettore diretto e `omnitron fleet gateway-operation` gestisce una pubblicazione approvata. Eseguire il flusso di deployment revisionato invece di invocare manualmente questi worker. Vedere la [guida all'aggiornamento dell'host](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md).

### Verificare il prossimo avvio del demone {#verify-daemon-startup}

Prima di un aggiornamento controllato del demone, Omnitron confronta l'inventario attivo con la configurazione che un nuovo demone caricherebbe da disco. Applicazioni mancanti o percorsi di release obsoleti fanno fallire il controllo preliminare prima di arrestare il demone. L'eseguibile Node effettivo di un demone sottoposto a fork viene acquisito e riutilizzato per il riavvio controllato, senza modificare il collegamento globale di Node dell'host. Gli aggiornamenti di systemd preservano il binding di runtime acquisito dell'unità. I controlli di integrità specifici dell'applicazione devono essere superati dopo il ripristino.

I nuovi nodi privi di un runtime utilizzano per impostazione predefinita Node 22.23.4. I runtime esistenti non vengono sostituiti globalmente da un deployment. Verificare la compatibilità del motore dell'applicazione e utilizzare un runtime con ambito esplicito o una configurazione del supervisore quando si aggiorna un host che esegue altro software.
