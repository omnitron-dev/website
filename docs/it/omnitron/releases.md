---
id: "it/omnitron/releases"
slug: "/it/docs/omnitron/releases"
title: "Release e verifica"
description: "Compila da commit fissati di progetto e runtime, verifica gli artefatti, esegui l'attestazione su uno stack e conserva un percorso di ripristino."
locale: "it"
canonicalId: "omnitron/releases"
canonicalSha256: "d2c0f743769c5519"
---

# Release e verifica {#releases-and-verification}

`omnitron release` separa la compilazione di un artefatto dal suo deploy. Una release
registra il **commit del progetto** e il **commit di Omnitron** utilizzati per compilare le sue
applicazioni. La build viene eseguita in cloni puliti e archivia i propri gate, artefatti
e manifest.

## Sviluppo locale dell'SDK e deploy da registry {#local-sdk-development-and-registry-deployments}

[Configura il registry](../getting-started/package-registry.md#project) per il tuo workspace. Assegna al build runner un lettore separato. Verifica che le versioni fissate siano disponibili prima di creare una release.

Esegui il commit delle versioni esatte della piattaforma nel tuo catalogo pnpm e del relativo
lockfile del registry. Con un checkout locale del framework, `omnitron sdk init` prepara un piccolo
hook pnpm per il repository consumer. Esegui il commit di quell'hook e del lockfile aggiornato.
Arresta le applicazioni del working tree prima di cambiare le relative dipendenze installate.
Dal workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Il comando compila i pacchetti selezionati e ne verifica la risoluzione fisica
tra gli importer del workspace. Un profilo privato in `.omnitron/dev-sdk` fornisce
gli override locali e il lock pnpm alle installazioni normali, ai comandi di test e agli IDE.
Mantieni il comando in esecuzione mentre modifichi la piattaforma. Esso osserva le modifiche ai sorgenti,
attende le build completate con successo e poi aggiorna le applicazioni online interessate la cui
policy di watch è abilitata nello stack locale indicato. Un frontend Vite può servire i
moduli compilati dei pacchetti selezionati tramite il proprio normale percorso HMR. Ometti `--stack`
per gestire manualmente il ricaricamento dell'applicazione. Usa `--no-watch` per installare il profilo
separatamente. Riprendi con `omnitron sdk dev --stack dev`. La selezione salvata persiste,
ma il watcher è un processo in foreground: si arresta quando quel comando termina.

La modifica della selezione conserva innanzitutto l'installazione delle dipendenze corrente e
gli output di build in `OMNITRON_DEV_CACHE`. Questa copia di ripristino è separata dai
backup del database dell'applicazione: consente a `sdk recover` di ripristinare gli esatti
byte precedenti dell'SDK senza una ricompilazione o un'altra risoluzione delle dipendenze. Posiziona la
cache su un volume di sviluppo con spazio sufficiente per i byte conservati segnalati.
Anche una ricompilazione esplicita one-shot o un avvio revisionato conserva una copia di ripristino
quando la selezione è già attiva. Un hit della cache Turbo può comunque sostituire i file
nella directory di output.

A partire da Omnitron 0.4.13, ogni riga di avanzamento dell'SDK indica la fase successiva e
fornisce la durata della fase completata insieme al tempo totale trascorso.
Inventory misura i file selezionati. Retention li copia e controlla le
copie. Verification ricontrolla i file originali e salva la prova di ripristino.
Il conteggio in MiB segnalato copre le dipendenze e gli output generati.

Letture di file, controlli di input, hashing delle ricevute, verifica degli archivi e copie
indipendenti vengono eseguiti con concorrenza limitata (copie parallele di alberi fratelli su corsie
condivise, hashing annullabile su worker thread per alberi non banali e un budget condiviso di descrittori
di file durante la verifica degli archivi del framework installato). Le righe di avanzamento
segnalano i file regolari completati, i collegamenti simbolici e i MiB logici al massimo
una volta ogni 2 secondi durante `retain` e una volta in `verify` (coprendo i byte logici
inclusi i candidati di cache scartati e i file clonati, non l'utilizzo fisico del disco).
La prova registra contenuto, permessi e collegamenti simbolici in ordine
deterministico. Se la copia fallisce, tutti gli scrittori attivi terminano prima che la directory
di staging privata venga rimossa. Il ripristino rifiuta modifiche esterne o una scrittura interrotta
di cui non è possibile stabilire la proprietà. Arresta i consumer dei sorgenti prima del ripristino; un
timeout non è prova che un vecchio scrittore si sia fermato.

Per uno stack del working tree arrestato intenzionalmente, conferma prima che il suo ultimo
arresto abbia conservato l'infrastruttura. Ottieni una nuova revisione di avvio su quello stato
arrestato, quindi passa il relativo digest al watcher dell'SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Il watcher compila l'SDK e richiede un avvio per quell'arresto. Le prime
generazioni confermate dell'applicazione stabiliscono le ricevute dell'SDK. Se la risposta va
persa, ispeziona lo stato segnalato prima di riprovare. Le applicazioni che gestiscono
il proprio HMR (`watch: false`) vengono segnalate separatamente. Aggiungi `--no-watch` per
un singolo avvio revisionato.

`omnitron --json sdk status` segnala l'origine attiva e il conteggio degli import verificati.
Aggiungi `--stack dev` per controllare le ricevute esistenti rispetto alle generazioni attuali
dell'owner, incluse le catene di aggiornamenti runtime `local-sync` accettati verificati
tramite la baseline `registrySdk` in sola lettura registrata durante la preparazione revisionata del
runtime locale (che risolve un confine `registeredPath` collegato alla sua
`root` fisica e non muta mai le ricevute di installazione né autorizza la
selezione o il ripristino dell'SDK).
Dopo aver arrestato le applicazioni che utilizzano il dev SDK, scegli il comando che corrisponde alla distribuzione nel lockfile del progetto.

| Distribuzione del progetto | Ritorno dallo sviluppo | Verifica |
| --- | --- | --- |
| Pacchetti npm | `omnitron sdk registry` | Le versioni installate e lo SHA-512 corrispondono al lockfile congelato del registry. |
| Archivi SDK vendored | `omnitron sdk vendored` | I blob Git dell'archivio, gli hash del lockfile, i file dei pacchetti installati e le dipendenze transitive del framework corrispondono. |

Imposta `omnitron.release.frameworkInput` nel manifest del pacchetto radice su `"registry"` o `"vendored"` per richiedere quell'input per le build di release. Per una release vendored, fornisci la revisione completa del framework con `--omni-commit` e il repository sorgente per la riproduzione. Il builder controlla gli archivi prima di installare il progetto. Usa `omnitron sdk recover` se un cambio di distribuzione è stato interrotto.

## Ricostruzione di un artefatto {#rebuilding-an-artifact}

Una build mirata risolve gli stessi nomi di stack del daemon. Legge
`omnitron.stacks.json` dalla directory registrata nel checkout pulito,
poi applica le dichiarazioni dal file ecosystem con precedenza in caso di collisione
dei nomi. La selezione degli artefatti, i programmi di migrazione del database e i file statici
del gateway utilizzano quella mappa risolta. Un file di stack non valido arresta la build.

Registra la directory contenente la configurazione ecosystem. Il builder
clona l'intero repository al commit selezionato e legge questa configurazione
dal suo percorso registrato. Partendo da lì, trova il `pnpm-lock.yaml`
committato più vicino fino alla radice del repository. La directory di quel lockfile gestisce
l'installazione delle dipendenze, le build del workspace e i gate. Una configurazione annidata può
condividere il lockfile del monorepo. Il manifest registra il suo percorso relativo in
`project.directory`.

Dichiara `@omnitron-dev/titan` come dipendenza runtime di ogni applicazione
bootstrap. Durante il packaging, il builder risolve il suo entry point pubblico
all'interno del grafo dell'applicazione installata. Una dipendenza Titan fornita solo da un
workspace genitore fallisce questo controllo prima che venga scritto un archivio.

Compila da commit puliti di progetto e framework con i lockfile inclusi nel commit e
il relativo package manager fissato. Il timestamp di build in un pacchetto pulito del framework è
il momento del commit; il record della release registra quando la build è stata effettivamente eseguita. Un export dei
sorgenti senza metadati Git può fornire `SOURCE_DATE_EPOCH` in secondi Unix interi
per il build stamp. La CI confronta lo SHA-256 di due archivi compilati e impacchettati
indipendentemente e verifica che la modifica del contenuto di un file o dei permessi di esecuzione
modifichi l'hash.

Hash di archivio uguali identificano i byte consegnati. Non identificano da soli
un processo in esecuzione, né dimostrano che dipendenze native compilate per macOS funzioneranno su
Linux. Usa la ricevuta di avvio e il runtime della destinazione quando controlli uno stack.

### Scelta dello storage di build {#choose-build-storage}

Il builder nativo, il catalogo delle release, l'ispezione degli artefatti e la pulizia usano la
stessa `OMNITRON_RELEASES_DIR`. Senza di essa, le release risiedono in
`$OMNITRON_HOME/releases` (impostazione predefinita: `~/.omnitron/releases`). Imposta questa variabile
nell'ambiente sia del controller che della CLI per collocare checkout dei sorgenti,
dipendenze di build installate, log e artefatti su un disco dedicato.

Crea prima le directory su un disco di build montato. Ad esempio:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

La directory delle release deve essere assoluta ed esistere già. Un disco non disponibile
fa fallire l'operazione; Omnitron non crea un percorso di mount sostitutivo né ricorre
al disco di sistema. Gli output temporanei di build utilizzano una directory privata univoca
sotto la radice temporanea del sistema operativo (`TMPDIR` su macOS/Linux, `TEMP`/`TMP` su Windows).
Ogni processo figlio riceve quella directory privata; il completamento normale, il fallimento e
l'annullamento la rimuovono. Una terminazione brusca del processo di build può lasciare
dati temporanei residui. Mantieni corta la radice temporanea quando i test creano socket
Unix. `--keep-source` conserva i checkout dei sorgenti, ma non i file temporanei.

La selezione dello storage spetta all'host. Gli override di ambiente per singola build non possono
modificare questi percorsi. La modifica della directory non migra un catalogo esistente:
conserva i suoi artefatti e le sue registrazioni, e coordina qualsiasi spostamento con
build e deploy attivi. Un controller in esecuzione deve ricevere la stessa
impostazione tramite la sua normale attivazione revisionata.

### Qualificazione di una copia di lavoro separata {#qualify-a-separate-working-copy}

Installa le dipendenze in ogni checkout utilizzando il target Node e la versione di pnpm
fissati dal progetto. Mantieni `verifyDepsBeforeRun: error`. Un collegamento simbolico all'intera
directory `node_modules` di un altro checkout riutilizza anche lo stato del workspace e i collegamenti
di quel checkout; lockfile corrispondenti da soli non la rendono l'installazione di questo checkout.
Condividi invece lo [store indirizzato per contenuto](https://pnpm.io/symlinked-node-modules-structure)
del package manager. Su un checkout nuovo, esegui normalmente i controlli dichiarati dal progetto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` per l'installazione quando lo store contiene già ogni pacchetto
richiesto. Un pacchetto mancante è un prerequisito fallito. Mantieni intatti il lockfile, i controlli
di integrità degli archivi e gli script di build consentiti. Eseguire direttamente un binario di test
sottostante può aiutare a diagnosticare un errore, ma non dimostra che il normale
entry point del package manager abbia superato la verifica. Le dipendenze native devono corrispondere
a Node, sistema operativo e architettura selezionati.

I controlli sulla copia di lavoro coprono i file presenti durante quell'esecuzione. Per una release,
esegui il commit del sorgente previsto e usa il builder esistente. Esso crea cloni puliti,
installa dal lockfile congelato e registra i gate e gli artefatti dichiarati.
Per gli archivi vendored del framework, fornisci la loro revisione sorgente completa e un repository locale
che la contiene; il builder riproduce e verifica i loro byte.
La riproduzione esegue il `pnpm run build` dichiarato dal framework, inclusi eventuali
passaggi ausiliari di generazione/dichiarazione, con la lettura della cache Turbo disabilitata. Non
sostituisce un elenco parziale di task. Il risultato deve corrispondere allo SHA-512 di ogni
archivio committato prima dell'installazione dell'applicazione o dell'esecuzione dei gate.
Un repository Git locale è una sorgente supportata e non richiede un push.

Le build attuali dei pacchetti SDK risolvono il compilatore dal lockfile del workspace. Per
un SDK storico, mantieni gli strumenti di build richiesti da quella revisione sul `PATH` isolato
del builder. Se i suoi script di build chiamano `npx`, includi la CLI npm fornita
con la distribuzione Node.js fissata. Esegui la build dichiarata del pacchetto nella
stessa immagine, con lo stesso `PATH` e la stessa policy di rete, prima di qualificare l'intera
release. La ricevuta della build completa identifica gli artefatti risultanti.

Una directory del controller isolata mantiene le registrazioni di qualificazione e l'output fuori
dal registry di un controller in esecuzione. Crea una directory nuova per il tentativo,
lascia il suo daemon arrestato e usa la stessa directory per entrambi i comandi:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra la directory contenente `omnitron.config.ts`, che può essere annidata in un
monorepo. Dichiara i gate tramite `omnitron.release.gates` nel `package.json` del
workspace o nel suo file esistente `scripts/gates.mjs` (che deve essere un blob Git regolare
nel commit fissato), mai entrambi. Il campo opzionale
`omnitron.release.gateTimeoutMinutes` associa i nomi dichiarati in `omnitron.release.gates`
a scadenze in minuti interi (`1..1440`, predefinito `120` minuti, registrato in
ogni `GateOutcome.timeoutMs`). Il builder verifica i nomi dei gate in `package.json`,
i timeout e i corpi degli script — oltre alla presenza e al tipo di `scripts/gates.mjs` — rispetto al
commit Git fissato dopo l'installazione e prima di **ogni** script di gate, in modo che
i lifecycle hook non possano alterare la policy dei gate dopo il checkout. Senza nessuno dei due,
il manifest registra `not-run`; un artefatto non è prova che i test siano passati.
`OMNITRON_HOME` isola lo stato del controller, non i database di test, le porte delle applicazioni
o i servizi esterni. Configurali separatamente per i controlli del progetto.

### Mantenere la semantica di risoluzione del package manager {#keep-package-manager-resolution-semantics}

Una release verificata preserva il grafo delle dipendenze di produzione installato dal suo
lockfile congelato. Il riutilizzo della build calcola l'hash delle regole di override pnpm
effettive, del loro ordinamento e del contenuto degli archivi di override locali. I file
qualificati per versione, gli alias, i selettori specifici del genitore e le rimozioni di
dipendenze partecipano quindi alla stessa identità di build senza essere convertiti nelle
regole di un altro package manager. La modifica dei byte dell'archivio allo stesso percorso
invalida il riutilizzo; un checkout identico in un altro percorso temporaneo no. Gli archivi
di override locali devono rimanere all'interno del workspace selezionato e conservare i
propri byte verificati.

Un bundle sorgente installabile tramite npm è un output diverso. Le forme di override
supportate sono più limitate. In particolare, la sintassi `parent>child` di pnpm ha come
target un figlio diretto, mentre un override annidato di npm influisce anche sui discendenti
più profondi. Omnitron rifiuta una conversione non supportata anziché ampliarne l'effetto.
Anche gli archivi locali qualificati per versione richiedono il percorso della release
verificata:

```bash
omnitron release build <project>
```

Questo comando impacchetta il grafo installato verificato per il target selezionato. Non
allenta i controlli di ammissione su sorgenti, lockfile, archivi o runtime. Consulta la
documentazione nativa sulla [semantica degli override di pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e sulla [semantica degli override nei bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Separare l'identità del repository dalle credenziali {#keep-repository-identity-separate-from-credentials}

Gli indirizzi dei repository diventano dati pubblici di provenienza della build nella CLI,
nella Console e nei manifest esportati. Usa un credential helper di Git o un agente SSH per
l'autenticazione. Le build di release rifiutano gli URL remoti contenenti informazioni utente
HTTP, password, parametri di query o frammenti prima di clonare o registrare tali indirizzi.
I normali nomi utente SSH e i percorsi di repository locali rimangono supportati.

Un manifest esistente non sicuro o malformato viene segnalato come **manifest non valido**,
con un motivo di rifiuto sicuro; non viene presentato come una build non completata. Il
catalogo trattiene i suoi metadati grezzi, inclusi i manifest del producer incorporati. Il
controllo di ammissione verifica le stesse identità senza alterarne i byte fissati. Ripristina
un manifest originale verificato o crea una nuova release con un remote privo di credenziali;
la modifica di un manifest selezionato ne invalida il digest.

### Operazioni di progetto indipendenti {#independent-project-operations}

Un team di progetto può inviare una build al controller dalla CLI o da **Releases → Build** nella Console. Entrambi inviano la richiesta allo stesso servizio Netron. L'ID del job restituito identifica il lavoro su tutti i client. La chiusura del client lascia il job sotto la supervisione del controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Esegui `omnitron --json release preflight` per ispezionare gli strumenti installati, gli slot di build e il supporto alla pubblicazione. La finestra di dialogo della build nella Console legge le stesse capacità e rispetta i controller precedenti con un unico builder esclusivo. Progetti diversi possono eseguire build contemporaneamente. Un invio duplicato viene rifiutato restituendo l'ID del job esistente. Usa tale ID per seguire o annullare il job. Per impostazione predefinita il controller avvia fino a due build, oppure una su un builder con singola CPU. Imposta `releaseBuildConcurrency` nella configurazione dell'istanza in base alla capacità di CPU, memoria, disco e servizi di test. Gli ulteriori progetti attendono nell'ordine di invio. L'annullamento di un job in coda lo rimuove prima dell'installazione o dell'esecuzione. Ogni job in esecuzione dispone della propria directory sorgente, dei propri log, gruppi di processi e segnale di annullamento.

I job in coda e in esecuzione compaiono nella vista **Releases** del progetto. Il workspace globale mostra i job attivi tra tutti i progetti. Gli operatori possono annullare un singolo job. I visualizzatori possono ispezionarne l'avanzamento. Gli override delle variabili d'ambiente richiedono l'accesso da amministratore. La cronologia dei job conserva i nomi delle variabili d'ambiente e ne omette i valori. Dopo il riavvio di un controller, un manifest finale recupera il risultato. Un job incompleto viene identificato come interrotto ed è disponibile per l'ispezione. Usa un nuovo invio per riprovare.

#### Distribuire una release qualificata {#deploy-a-qualified-release}

Esegui la build su una macchina corrispondente al target di esecuzione, inclusi l'eseguibile Node, l'ABI e la libc. Il punto di ingresso in foreground `release build` supporta builder CI isolati senza un controller attivo. Un archivio di release condiviso compatibile con S3, opportunamente configurato, trasporta le release qualificate tra un builder e un controller. L'indice viene pubblicato dopo l'arrivo di tutti i byte. I writer attuali indirizzano ciascun payload tramite SHA-256 ed eseguono il commit di un indice in formato 2 utilizzando una S3 PUT condizionale. Publisher concorrenti con build diverse sotto lo stesso ID non possono sovrascrivere il payload vincente. Misurazioni concorrenti della stessa build vengono unite rispetto all'indice corrente. I reader verificano ciascun payload e il manifest prima di installare la release.

Aggiorna i controller che pubblicano o scaricano da un archivio condiviso prima di abilitare le scritture in formato 2. I reader attuali accettano anche il formato 1. Un indice legacy invariato rimane in formato 1. L'aggiornamento del suo contenuto o l'esecuzione di una riparazione pubblica uno snapshot verificato in formato 2. Le applicazioni già installate usano la propria selezione locale. L'endpoint S3 deve supportare PUT condizionali ed ETag forti.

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

**Releases → Build a release** propone l'opzione **Publish verified build to shared store** quando il controller annuncia una destinazione configurata. Entrambi i client inviano lo stesso job. La pubblicazione inizia dopo che tutti i gate sono stati superati e gli artefatti richiesti sono stati compilati. La ricevuta finale include lo SHA-256 dell'indice. Se un controller perde la risposta, ispeziona il job e usa `release push <id>` per riconciliare la build completata. Un builder isolato può comunque eseguire una build in foreground e pubblicare la propria directory verificata con `release push` da una macchina configurata.

**Releases → Deploy** e la finestra di dialogo delle release dello stack accettano una selezione dal catalogo o un ID di release esatto. Il controllo iniziale è di sola lettura. **Fetch and verify** trasferisce una release mancante nel catalogo del controller e ripete il controllo di ammissione del target. La preparazione esegue inoltre lo staging degli archivi installati per uno stack locale. Operatori su stack diversi che richiedono la stessa release mancante condividono il download. Una directory locale incompleta rimane intatta per le indagini. Un comando esplicito `stack start --release` può effettuare direttamente il fetch dall'archivio configurato. La ripresa automatica utilizza la selezione installata.

Durante un avvio, la CLI interattiva e la Console mostrano le osservazioni aggiornate di nodi e applicazioni per il progetto, lo stack e la release selezionati. La finestra di dialogo può aprire lo stack mentre l'esecuzione prosegue. Un trasferimento completato o un feed di avanzamento non disponibile non conclude l'avvio. Dopo la distribuzione, ispeziona le ricevute di avvio e la readiness delle applicazioni. Il rollback utilizza la release verificata precedente attraverso le stesse operazioni di ammissione e avvio. Verifica la compatibilità del database e conserva un punto di ripristino specifico dello stack quando una migrazione modifica dati persistenti.

Gli slot di build e i lease di distribuzione proteggono risorse diverse. Su nodi disgiunti, i progetti eseguono il deploy in modo indipendente. Le distribuzioni immutabili attendono fino a cinque minuti un writer identificato su un nodo condiviso. Imposta `settings.deploymentLeaseWaitSeconds` da 0 a 1800 nella dichiarazione dello stack. Zero segnala immediatamente la contesa. `stack progress` e la vista di distribuzione della Console mostrano il nodo occupato e lo stack che lo detiene. Gli altri nodi acquisiti vengono rilasciati durante l'attesa. Un nuovo controllo di ammissione precede la prima mutazione dopo la contesa. Un comando remoto non risolto richiede un'ispezione. Tutti i nodi di destinazione devono essere raggiungibili per acquisire i rispettivi lease per una distribuzione immutabile.

La progettazione del control plane descrive i confini di proprietà e gli scenari di guasto per gli host condivisi. [Audit e progettazione della distribuzione multi-progetto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Ispezionare la provenienza delle migrazioni {#inspect-migration-provenance}

Un artefatto applicativo registra il pacchetto Git proprietario in
`artifacts[].packageSource`. La mappa `migrations` identifica i file di migrazione tracciati;
`migrationPrograms` identifica i moduli di ingresso dichiarati esplicitamente, inclusi i
registri i cui nomi di file non contengono `migrations`.

Ogni voce dichiarata registra il percorso sorgente, il blob Git e lo SHA-256, oltre al
percorso compilato e allo SHA-256 dalla closure effettivamente impacchettata. Il builder
utilizza la stessa proprietà del database e gli stessi override dello stack previsti per la
distribuzione. Con `--for <stack>`, registra le dichiarazioni di quello stack. Senza uno stack
selezionato, combina gli stack configurati e rifiuta i binding in conflitto. Verifica i file
fisici e i byte sorgente committati senza valutare il codice applicativo o di migrazione.

La provenienza del programma non dimostra quali migrazioni siano state eseguite in un
database, né inventaria ogni file sorgente importato. Un registro può cambiare quando si
aggiunge una migrazione; la sua impronta è separata dalla mappa immutabile dei file di
migrazione. Il runner condiviso di Kysera rimane responsabile del confronto tra i corpi
delle migrazioni applicate e la cronologia del database. Le applicazioni importate conservano
i record del producer. I record mancanti in un artefatto precedente significano **sconosciuto**
e una mappa vuota dei file di migrazione non dimostra l'assenza di programmi di migrazione.

### Ispezionare un archivio senza eseguirlo {#inspect-an-archive-without-running-it}

Usa il punto di ingresso pubblico `@omnitron-dev/omnitron/release-archive` quando gli
strumenti devono ispezionare offline moduli compilati, binari nativi o asset statici:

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
indipendentemente dall'archivio ispezionato. Il risultato include l'artefatto consumer, il
relativo producer e target originali, la closure verificata, nonché la dimensione e lo SHA-256
di ciascun file richiesto. L'archivio predefinito può essere sovrascritto con `releasesRoot`.

L'ispezione riutilizza il caricamento della release, l'estrazione limitata e la verifica
completa della closure. Accetta un target diverso dalla macchina di ispezione e non importa
mai il codice applicativo, non avvia un owner né registra un'installazione. I file richiesti
devono essere membri regolari fisici. Il calcolo dell'hash avviene in streaming;
`includeContents` abilita l'inclusione di al massimo 4 MiB per file e 16 MiB per richiesta.
Possono esserci fino a 64 file richiesti, oltre all'entry di avvio. Le copie temporanee private
vengono rimosse sia in caso di successo sia in caso di errore. Continuano ad applicarsi i
limiti di risorse esistenti del verificatore dell'intero albero.

Ciò dimostra l'integrità rispetto al manifest attendibile, non l'autorizzazione al deploy, il
superamento dei gate di release, il comportamento dell'applicazione o la sicurezza delle
migrazioni. Un archivio legacy privo di un avvio compilato, di una closure o di un target
registrati viene rifiutato. Il loader condiviso verifica tutti gli archivi nella release
selezionata, quindi anche un artefatto fratello assente o corrotto impedisce l'ispezione.

### Corrispondenza del target di esecuzione {#match-the-execution-target}

Un archivio applicativo verificato contiene il proprio codice compilato, le dipendenze di produzione, i pacchetti opzionali installati e le peer dependency risolte. Compilalo con il sistema operativo, l'architettura, il binario Node e la libc di destinazione. `omnitron release show <release>` e **Releases → Built with** mostrano il target. I manifest più vecchi mostrano *Target not recorded*. L'output JSON include anche il digest dell'eseguibile Node.

L'applicazione possiede il proprio SDK completo e il proprio adattatore di bootstrap. L'installazione locale e quella remota preservano lo stesso grafo delle dipendenze archiviato: i byte dei pacchetti, le peer dependency, le dipendenze opzionali e le identità dei moduli rimangono quelli ammessi dalla build. Un owner aggiornato in modo indipendente fornisce la supervisione dei processi e l'eseguibile Node esatto; non sostituisce i pacchetti Titan o Omnitron dell'applicazione. Il commit dell'SDK dell'applicazione e il commit dell'owner sono identità separate e possono differire.

Entrambi i percorsi utilizzano la stessa estrazione delimitata dell'archivio e la stessa verifica della chiusura. Prima dell'esecuzione, verificano il digest e la dimensione dell'archivio, il punto di avvio compilato, il grafo dei pacchetti privati, il payload completo, il target e le opzioni Node consentite. La distribuzione verificata viene eseguita offline, senza installare dipendenze né ricollegare il grafo. Una mancata corrispondenza rifiuta l'operazione indicandone la causa; ricompila per il target richiesto o ripara l'input dichiarato invece di modificare un archivio installato.

L'ammissione remota e la distribuzione verificata utilizzano la stessa sonda nativa autenticata dell'owner. Questa verifica il supervisore registrato, il processo attivo, il runtime sigillato e il protocollo privato di esecuzione residente Netron 1. La sonda misura il target con l'eseguibile Node effettivo dell'owner, indipendentemente dal controller e dalla shell di login SSH. L'ammissione confronta piattaforma, architettura, versione di Node, ABI nativa, SHA-256 dell'eseguibile e libc rispetto al produttore di ciascun artefatto. Un commit del framework corrispondente non può sostituire questa prova; commit del framework diversi sono validi.

Il backend ricevente fornisce l'estrattore dal proprio runtime attestato; l'owner fornisce il binding di esecuzione. L'ID dell'owner, il PID e l'epoca del controller vengono verificati prima della distribuzione, della registrazione e dell'avvio. Un protocollo sconosciuto, un demone accoppiato o una concessione modificata rifiutano l'operazione. Questi controlli preservano i requisiti esistenti di ruolo e di fencing del destinatario; non costituiscono una transazione distribuita tra nodi. Un owner più vecchio può eseguire l'SDK compatibile della propria applicazione senza richiedere capacità più recenti per le ricevute di avvio.

L'impostazione opzionale `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corrispondere al valore registrato nell'archivio. Percorsi di moduli aggiuntivi, loader e preload non possono essere attestati. Dopo l'avvio, l'owner verifica il punto di ingresso dell'applicazione, il runtime e l'albero dei file installato. La ricevuta di avvio consente alla CLI e alla Console di distinguere la cronologia di distribuzione dalla release che un processo sta effettivamente eseguendo.

### Interpretare un avvio remoto dopo una risposta persa {#remote-start-evidence}

Una connessione interrotta lascia aperte due domande distinte. Il nodo ricevente ha avviato l'applicazione? Il controller può confermare quale release è in esecuzione? Controlla la ricevuta di avvio del ricevente, il numero di applicazioni online e lo stato di salute dell'applicazione prima di ripetere un avvio.

Il controller può leggere la diagnostica con ambito del ricevente dopo la perdita di una risposta SSH. Essa distingue tra un risultato in sospeso, un timeout, una connessione al demone persa e una configurazione modificata. Un avvio parziale può includere il numero di applicazioni online. L'output CLI grezzo rimane sul nodo ricevente.

Il provisioning può attendere fino a due minuti quando gli unici controlli non completati sono le prime probe di integrità di Docker. Verifica le stesse identità dei container e il risultato completo del provisioning prima dell'installazione dell'applicazione.

### Fissare uno stack locale {#pin-a-local-stack}

Uno stack locale può mantenere il proprio codice applicativo separato dal checkout dello sviluppatore. La release selezionata identifica l'archivio e il manifest utilizzati per i futuri avvii. La configurazione del progetto registrato continua a fornire le directory di lavoro, l'ambiente, le posizioni dei dati e l'infrastruttura. Uno stack che non ha mai selezionato una release continua ad avviarsi dal proprio albero di lavoro.

L'ammissione confronta gli input sorgente della configurazione con il commit della release. Gli import relativi possono raggiungere configurazioni sorelle o file condivisi ovunque nello stesso repository; tali file e le directory di configurazione distribuite partecipano alla verifica. Sia un collegamento simbolico utilizzato sia la sua destinazione risolta partecipano al controllo: modificare solo il collegamento non può selezionare silenziosamente un'altra configurazione con byte correnti identici. Ogni collegamento utilizzato deve essere tracciato, inclusi i collegamenti nei percorsi delle directory; la sua destinazione risolta deve rimanere all'interno dello stesso repository e non può essere un input sorgente ignorato. Le stesse regole valgono per i collegamenti utilizzati dai file di configurazione distribuiti. Collegamenti non tracciati o che escono dal repository, destinazioni ignorate, codice importato esterno al repository e sorgenti all'interno di un sottomodulo Git privo di un proprio binding verificato causano il rifiuto dell'ammissione.

Un errore nell'inventario degli input interrompe la preparazione; non riduce silenziosamente l'insieme dei file verificati. I normali file di runtime ignorati, come i segreti locali della macchina letti esplicitamente dalla configurazione, rimangono input di runtime i cui byte non vengono verificati rispetto al commit della release. Questa eccezione non rende ammissibile codice importato ignorato né la destinazione ignorata di un symlink utilizzato. Una ricevuta dei sorgenti non attesta ogni file esterno o servizio che il codice di configurazione attendibile può leggere.

1. Compila la release del progetto per il target di esecuzione locale. Ogni applicazione necessita di un punto di ingresso impacchettato e di un grafo completo delle dipendenze di produzione. Le app di bootstrap devono risolvere il proprio adattatore Titan e Omnitron compatibile. Per impostazione predefinita, il bootstrap impacchettato è `dist/bootstrap.js`. Imposta `releaseEntry` dell'app per selezionare un diverso file JavaScript compilato all'interno del suo pacchetto.
2. Esegui `omnitron --json stack prepare-release <project> <stack> <release>`. La preparazione verifica gli archivi e li prepara in una directory privata. Può essere eseguita mentre lo stack sta servendo traffico. Una preparazione riuscita può riportare `prepared: true`, `ok: false`, `state: "requires-stop"`. I file sono pronti, ma le applicazioni attive utilizzano ancora il codice precedente. Per uno stack locale gestito da un owner indipendente, `declarations: "refresh-required"` significa che il controller necessita delle dichiarazioni di questo candidato specifico prima di poter esaminare la preservazione. Un amministratore esegue `omnitron topology refresh <project> <stack> --release <release>` mentre il deployment corrente è attivo. Ispeziona eventuali errori di acquisizione per singola applicazione. Ricontrolla l'ammissione ed esegui `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` per esaminare le risorse effettive prima di pianificare l'arresto. Un posizionamento che richiede un arresto continua a segnalare tale stato.
3. Registra la selezione corrente da `omnitron --json stack status <project> <stack>` e concorda una finestra di manutenzione dell'applicazione. Per mantenere in esecuzione i database e gli altri container dello stack, esamina `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi esegui la stessa modalità con `--review <digest>`. Questo arresta le applicazioni, disabilita la ripresa automatica e preserva la proprietà dell'infrastruttura e la release selezionata. Conferma ogni ricevuta di arresto prima di procedere. Ometti `--keep-infrastructure` solo quando il piano esaminato include la rimozione dei container. Mantieni disponibile per il ripristino la release precedente o l'albero di lavoro.
4. Esegui `omnitron stack start <project> <stack> --release <release>`. Verifica la disponibilità delle applicazioni e i controlli di integrità specifici del sorgente. Un avvio successivo semplice, incluso il ripristino del controller, seleziona lo stesso manifest. I ricaricamenti del progetto preservano la voce fisica della release.

Il controller memorizza l'ID selezionato e lo SHA-256 del manifest in SQLite. L'owner mantiene le applicazioni isolate (fenced) mentre le loro definizioni cambiano. Se l'owner perde una conferma durante il passaggio, ispeziona lo stack prima di emettere un avvio esplicito per completare l'operazione. Contenuti della release modificati o mancanti bloccano l'avvio.

Prima di testare il ripristino da crash del controller, verifica che `execution.recovery.status` sia `ready` per la nuova generazione. L'arresto o l'avvio di un'applicazione invalida il certificato precedente. Un crash prima del certificato successivo lascia l'owner residente a servire le proprie applicazioni e il supervisore in attesa di riconciliazione. Consulta [Ripristino dopo un crash del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Per eseguire il rollback, conferma che le applicazioni interessate siano arrestate ed esegui lo stesso comando di avvio con l'ID della release precedente. Se il sorgente originale era l'albero di lavoro, utilizza `omnitron stack start <project> <stack> --working-tree`. La scelta influisce sui riavvii successivi. Le migrazioni del database, le scritture esterne e gli eventi arrivati durante l'inattività richiedono un proprio piano di compatibilità e ripristino. Un rollback del codice non ripristina tali dati.

Un fissaggio locale richiede un execution owner indipendente connesso su macOS o Linux e il digest dell'eseguibile Node registrato in fase di build. Un'allocazione di proprietà di un altro controller acquisisce la propria release da quel controller. Un gateway locale che serve una directory statica mutabile nell'albero di lavoro non può utilizzare questa selezione di release. Un'applicazione che dipende da uno script o da un symlink esterno all'archivio deve impacchettare tale dipendenza prima di poter essere fissata.

### Modificare le applicazioni di uno stack locale {#changing-a-local-stacks-applications}

Usa la stessa preparazione della release, lo stop revisionato e l'avvio esplicito quando uno stack locale aggiunge o rimuove applicazioni. Uno stack di sviluppo non vincolato utilizza lo stesso contratto dell'owner con la propria configurazione registrata. L'owner deve esporre `stoppedStackReconciliation@1`. Il comando CLI `stack prepare-release` e la fase di ammissione della release nella Console mostrano quali registrazioni mantenute verranno ritirate. Un owner più datato segnala l'aggiornamento richiesto dell'owner prima che la release selezionata cambi.

1. Conserva la configurazione precedente, la release e il piano di ripristino dei dati. Prepara la nuova configurazione e la nuova release, includendo gli archivi completi dei producer per eventuali applicazioni importate. Il solo hash dello script di un worker condiviso non vincola l'SDK che importa.
2. Esamina e completa lo stop dell'**intero vecchio stack**. Il suo inventario mantenuto include le applicazioni già rimosse dalla configurazione di destinazione. Usa `--keep-infrastructure` quando i relativi database e gli altri container devono rimanere attivi.
3. Avvia esplicitamente la nuova release. L'owner verifica le esatte generazioni arrestate, elimina i source watch obsoleti, aggiorna le definizioni mantenute e ritira le registrazioni esterne al grafo di destinazione. Quindi ammette il normale avvio ordinato per dipendenze. Log, artefatti e infrastruttura vengono preservati.
4. Verifica la release osservata e lo stato di salute di ciascuna applicazione. Dopo un'interruzione del controller, ispeziona lo stato effettivo dell'owner e riprova esplicitamente l'avvio selezionato. Il cold recovery legge la stessa selezione SQLite. L'avvio iniziale e la ripresa automatica non rimuovono mai autonomamente le applicazioni mantenute.

Per effettuare il rollback, ferma lo stack corrente, ripristina la configurazione precedente e seleziona esplicitamente la sua release precedente. Le registrazioni ritirate in precedenza vengono ricreate a partire da quegli artefatti sigillati originali. Un piano obsoleto, un'uscita di processo non confermata, un'operazione incompiuta o una scrittura durevole fallita blocca la transizione; non viene trattata come una rimozione riuscita.

Uno stack di sviluppo separato può quindi fornire HMR mentre uno stack di servizi condivisi mantiene il proprio grafo producer sigillato. La suddivisione di uno stack misto esistente richiede comunque uno stop revisionato di tutte le applicazioni appartenenti a quel vecchio stack. Questo non fornisce uno stop persistente pubblico per singola applicazione né una selezione della sorgente per singola applicazione, e non rende sicuro il passaggio dell'intero stack senza prima esaminare i servizi condivisi interessati.

### Modalità di sviluppo e release selezionata {#development-mode-and-a-selected-release}

Uno stack locale può eseguire il proprio working tree registrato oppure una release selezionata. Un host locale, un checkout del progetto usato come `cwd` e `watch: true` non implicano che il codice in esecuzione provenga da quel checkout. Ispeziona l'identità della release osservata e l'entry point di ciascuna applicazione. Un server web statico impacchettato non esegue Vite né fornisce HMR; modificare il checkout non può aggiornare quel server.

L'attuale selezione persistente si applica all'**intero stack**. `stack start --working-tree` modifica gli avvii successivi per tutte le relative applicazioni e richiede uno stop revisionato di quello stack. `project reread` preserva la release selezionata. Attualmente non esiste un commutatore durevole per singola applicazione tra codice del working tree e codice di release. Non sostituire un payload installato né ridefinire privatamente una voce dell'owner per simularne uno: così facendo si aggira la selezione e la modifica può andare persa al ripristino.

Una transizione affidabile per singola applicazione richiede la stessa selezione persistente della sorgente in avvio, rilettura e diagnostica, insieme a una transizione dell'owner circoscritta alle applicazioni selezionate. Deve preservare le identità degli altri processi, sopravvivere a un'interruzione del controller e mantenere la sorgente precedente per il rollback. Finché tale contratto non sarà implementato e qualificato, uno stack che contiene servizi scientifici o di produzione condivisi non deve essere portato in modalità di sviluppo come correzione per il frontend.

### Usare un'applicazione di un altro progetto {#use-an-application-from-another-project}

Un consumer può vincolare un'applicazione da una release producer compilata in modo indipendente. La release producer deve già esistere nello store delle release del controller. Ottieni il suo ID e l'esatto `manifestSha256` con `omnitron --json release show <release-id>`; la Console mostra lo stesso digest in **Releases → Built with → Manifest SHA-256**. Registra entrambi i valori nella configurazione del consumer:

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

Compila il consumer tramite il normale comando `omnitron release build`. Questo verifica i gate del producer, la dimensione e il digest dell'archivio, l'entry congelata, il sorgente del pacchetto e il target di esecuzione. Un vecchio archivio privo di tali record non può essere importato. Un alias del consumer cambia il nome dell'applicazione nel proprio stack; non ricompila l'archivio né sostituisce l'SDK del producer. Il consumer trasporta i byte esatti del manifest del producer e il relativo archivio, quindi rimane autosufficiente anche se la release producer autonoma viene successivamente rimossa dallo store. Le importazioni annidate preservano ogni riferimento al producer e i relativi risultati indipendenti dei gate.

In **Releases → Artifacts**, espandi la sorgente di un'applicazione per vedere il repository e il commit del producer, il commit dell'SDK, il target e la catena di manifest. L'output testuale e JSON della CLI mostrano la stessa origine per singola applicazione. I campi sorgente di primo livello del consumer continuano a descrivere la propria build. Questi sono input di build registrati; le osservazioni correnti di avvio restano in **Deployment state**.

Le applicazioni importate utilizzano attualmente l'installazione **locale** verificata della release. Prepara e seleziona la release del consumer come descritto sopra. L'eseguibile Node, l'ABI e la piattaforma del producer devono corrispondere all'owner di esecuzione locale, e il suo adapter e le sue dipendenze devono rimanere all'interno dell'archivio. La sua directory di lavoro predefinita è il pacchetto installato. Un `cwd` esplicito può indicare dati mutabili esterni, ma non deve reintrodurre codice runtime o dipendenze da un checkout di sviluppo. Una voce `releaseFrom` non può inoltre sovrascrivere `bootstrap`, `script`, `releaseEntry`, `releaseRoot` né abilitare un watcher.

La preparazione verifica il codice senza eseguire il bootstrap del producer. I dettagli sui prerequisiti e sulla topologia rimangono sconosciuti finché la relativa dichiarazione non è disponibile attraverso il normale ciclo di vita dell'applicazione; un'importazione non risolta viene segnalata esplicitamente. Quando si sostituisce una release selezionata, i controlli di migrazione confrontano l'effettivo pacchetto producer e i suoi file di migrazione esistenti. Una provenienza precedente mancante o migrazioni applicate modificate bloccano l'aggiornamento.

Il deployment remoto di un'applicazione importata viene rifiutato prima che avvengano modifiche di provisioning o registrazione. Richiede dichiarazioni di deployment acquisite dal producer e un owner remoto compatibile; un'importazione locale non conferisce tali capacità. Gli owner locali più datati possono eseguire il pacchetto verificato senza restituire alcuna ricevuta di avvio. La release selezionata e i file ispezionati rimangono evidenze utili, ma nessuno dei due viene presentato come un'identità di processo corrente confermata.

### Montare un artefatto di release in un servizio Docker locale {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` quando un servizio, ad esempio un gateway, necessita di file distribuiti in un artefatto applicativo. Ad esempio, un gateway può servire la directory `dist/public` di un'applicazione vincolata chiamata `web`:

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

Dichiara `web` in `apps`. Imposta `enabled: false` quando il gateway serve i suoi file e lo stack non deve avviare alcun processo web. Il builder delle release include l'artefatto referenziato, verifica la dichiarazione di mount e registra gli eventuali programmi di migrazione dichiarati. La compilazione della prima release consumer non richiede alcuno stack in esecuzione né un'installazione consumer esistente.

Prima di avviare lo stack, prepara e seleziona la release del consumer. Omnitron verifica il payload installato e monta la sua directory in sola lettura su `target`. La diagnostica dello stack nella CLI e nella Console indica il nome dell'applicazione, del servizio e del target ancora in attesa di selezione. La topologia può mostrare il servizio dichiarato prima che il suo artefatto venga installato.

### Leggere l'origine dell'applicazione in esecuzione {#read-the-executing-applications-origin}

Un'applicazione impacchettata può utilizzare l'entry point pubblico `@omnitron-dev/omnitron/runtime` per associare il proprio output durevole ai byte ammessi per il suo avvio. Il normale bootstrap di Omnitron fornisce `RUNTIME_CONTEXT` tramite la dependency injection di Titan prima che i provider eager vengano inizializzati. Questo non aggiunge una dipendenza da Omnitron a Titan stesso.

`InstalledRuntimeContext` ha due stati espliciti:

| Stato | Significato | Comportamento dell'applicazione |
| --- | --- | --- |
| `verified` | L'entry compilata, il payload installato, il binding dell'SDK, l'eseguibile Node e le opzioni consentite corrispondono alla ricevuta privata di installazione. | Registra l'identità del producer e del consumer insieme al nuovo output. |
| `unavailable` | Un ambiente di sviluppo o un'installazione legacy non dispone di un contratto di origine compatibile. | Segnala provenienza sconosciuta o rifiuta un'operazione che la richiede. |

Metadati malformati, un payload modificato o un runtime non corrispondente generano `RuntimeOriginVerificationError`. Questi errori non diventano mai un contesto non disponibile. I processi figli verificati del bootstrap devono caricare i moduli compilati dalla stessa installazione controllata. Lo sviluppo su working tree mantiene il proprio percorso di caricamento ordinario.

Il contesto verificato contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Gli artefatti importati conservano la release, il manifest, l'archivio, il commit del progetto e il commit dell'SDK del producer originale. Il consumer registra separatamente la release selezionata e l'alias dell'applicazione. La preparazione locale e la generazione della ricevuta remota utilizzano la stessa mappatura di origine. Quando un owner compatibile verifica un binding del consumer, CLI e Console raggruppano le sue applicazioni sotto quella release selezionata e mantengono ciascun producer originale nelle evidenze espanse. Producer diversi all'interno di una singola release consumer non vengono quindi scambiati per deployment in conflitto. Evidenze consumer mancanti o malformate non diventano mai una selezione confermata; le ricevute di avvio legacy mantengono il loro significato originale.
Le importazioni remote restano soggette alle restrizioni di deployment descritte sopra.

`ownerAttestation` è esplicitamente `null`: la verifica del payload all'avvio non costituisce una ricevuta di avvio dell'owner del processo né una verifica continua della memoria in esecuzione. Un owner più datato può eseguire l'applicazione lasciando non segnalata la sua identità di avvio. L'SDK dell'applicazione non può aggiungere capacità dell'owner non supportate.

Per uno script compilato autonomo, chiama `verifyInstalledRuntime(new URL(import.meta.url))` prima di iniziare il lavoro. Questo verifica l'effettiva entry dello script; variabili d'ambiente, il Git HEAD di un checkout sorgente e la versione di un pacchetto non sono sostituti validi. I DTO del browser possono usare `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` da `@omnitron-dev/omnitron/runtime/identity` senza importare API di filesystem o di processo. Il parsing convalida i sei campi di identità; non ammette un artefatto né dimostra che il chiamante abbia fornito metadati veritieri.

Per un data collector, esegui il commit di una sessione di ingestione con questo contesto prima di aprire uno stream esterno e preserva quell'identità di sessione attraverso l'elaborazione a valle. Non rietichettare righe storiche o messaggi di un altro producer con il runtime dell'aggregatore corrente. Mantieni esplicite le evidenze storiche assenti.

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

`releaseFileHashes` rifiuta i symlink. Il writer degli archivi supporta inoltre link relativi interni per i grafi delle dipendenze, ordina le voci, preserva i bit di eseguibilità e rimuove i timestamp del filesystem. La creazione esclusiva protegge una release esistente quando due builder terminano contemporaneamente.

## Compilazione e ispezione {#build-and-inspect}

Registra il progetto ed esegui il commit del relativo `pnpm-lock.yaml`. Il commit selezionato del progetto determina il modo in cui il controller ottiene il framework.

- **Registry di pacchetti.** Dichiara `@omnitron-dev/omnitron` in un importer del workspace. Il controller risolve la configurazione del registry del progetto, controlla gli archivi originali rispetto ai digest SHA-512 del lockfile, verifica il loro commit sorgente comune e controlla i file dei pacchetti installati. Un checkout affiancato di Omnitron non è necessario. Gli archivi devono contenere un `gitHead` completo; i pacchetti più datati privi di questa informazione non possono attestare il proprio commit del framework. Le credenziali del registry appartengono alla configurazione del package manager, non al manifest di rilascio.
- **Archivi del framework sottoposti a commit.** Un workspace può fissare in Git tarball locali del framework. Fornisci il commit sorgente esatto con `--omni-commit <sha>`. Il builder di rilascio compila indipendentemente tale commit dalla sorgente selezionata, confronta il contenuto dei pacchetti con gli archivi, controlla i rispettivi digest SHA-512 nel lockfile e verifica i file dei pacchetti installati. Non è obbligatorio alcun provider di hosting né alcun nome di branch. Un manifest scritto dal progetto consumatore non può stabilire da solo l'origine del pacchetto.
- **Checkout collegato.** Per lo sviluppo del framework, punta i link del workspace a un singolo checkout di Omnitron. Il controller compila i pacchetti collegati dal proprio clone pulito. La combinazione di pacchetti del framework collegati e da registry fa fallire la compilazione.

### Lettura del risultato della compilazione {#read-the-build-result}

Un manifest conservato indica che il packaging è terminato; non significa che il rilascio abbia superato i controlli. CLI e Console interpretano gli stessi esiti registrati per gate e artefatti. `release build` termina con codice **0** solo quando ogni controllo registrato è stato superato e nessun artefatto è fallito, **1** per un controllo o un artefatto fallito e **2** quando i controlli sono assenti o incompleti (inclusi `--skip-gates`, timeout e controlli terminati forzatamente). Un fallimento ha la precedenza sui controlli incompleti. I segnali e le eccezioni di compilazione precedenti mantengono i rispettivi codici di uscita diversi da zero.

La Console contrassegna una compilazione non riuscita come fallita, mostra il motivo specifico legato al gate o all'artefatto e conserva ID del rilascio, manifest, log e singoli risultati per la diagnosi. Il superamento dei controlli di compilazione non autorizza il deployment: l'ammissione relativa a destinazione, sorgente, runtime, ruolo e ciclo di vita viene comunque eseguita al momento della selezione del rilascio.

### Scelta di una sorgente SDK {#choose-an-sdk-source}

La posizione del repository e la fiducia sono aspetti distinti. Omnitron utilizza Git anziché le API di un provider di hosting per ispezionare la cronologia dei sorgenti. GitHub, GitLab, server privati, mirror e repository locali utilizzano lo stesso contratto. Il repository del pacchetto ufficiale è un valore predefinito fornito dai suoi metadati, non un requisito della piattaforma.

Mantieni i valori predefiniti del progetto accanto ai gate di rilascio esistenti nel `package.json` del workspace:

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

`repository` seleziona l'effettiva sorgente SDK. `ref` è opzionale: un riferimento completo `refs/heads/...` richiede che il commit esatto appartenga a quel branch; un riferimento completo `refs/tags/...` richiede che corrisponda a quel tag. Ometterlo non implica `main`. La configurazione viene letta dal commit selezionato del progetto. La selezione segue un ordine preciso: un override di compilazione, `omnitron.framework` sottoposto a commit, quindi i metadati del repository del pacchetto del framework bloccato nel lockfile. I pacchetti legacy privi di metadati del repository utilizzano il repository dichiarato dal pacchetto builder. Lo sviluppo collegato utilizza il proprio checkout collegato, a meno che non venga selezionata una sorgente esplicita. Una configurazione esplicita non valida genera un errore anziché selezionare silenziosamente un'altra sorgente.

Un override intenzionale per singola compilazione sostituisce tale selezione:

Tramite Console o RPC, la selezione di un altro repository SDK o la fornitura di qualsiasi override di ambiente non vuoto richiede una sessione amministratore attiva e un intento di audit persistente prima dell'avvio della compilazione. Gli script sorgente e le impostazioni di ambiente per Git, package manager o interpreti possono eseguire codice come utente del sistema operativo del controller. L'audit registra i nomi delle variabili d'ambiente, mai i loro valori. Un oggetto di ambiente vuoto non costituisce un override. Gli operatori possono comunque compilare progetti registrati utilizzando le impostazioni della sorgente sottoposte a commit e l'ambiente esistente del controller. La CLI locale opera con gli accessi esistenti dell'utente del sistema operativo che la invoca; la validazione dell'ambiente continua ad applicarsi.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Le integrazioni e i moduli nel browser possono validare la stessa richiesta con la funzione pura `parseFrameworkSource` da `@omnitron-dev/omnitron/release-source`. Restituisce il contratto `FrameworkSource` e rifiuta campi sconosciuti, ref ambigui e credenziali; non recupera codice né concede l'autorizzazione alla compilazione.

La finestra di dialogo di compilazione della Console espone le stesse opzioni sotto **SDK source**. Le compilazioni ordinarie non richiedono campi aggiuntivi. CLI e Console riportano il repository selezionato, il ref e il commit esatto nell'avanzamento della compilazione. Gli override vengono registrati insieme alla richiesta di compilazione e il manifest risultante conserva il repository risolto, il commit esatto ed eventuale ref richiesto. La Console disabilita gli override in assenza di accesso amministratore attivo o quando un controller meno recente non segnala il supporto; tali controller mantengono il precedente comportamento di selezione della sorgente.
Le credenziali devono rimanere nell'agente SSH di Git o nel credential helper; gli URL contenenti password o token HTTP vengono rifiutati prima di registrare la richiesta.

I download dal registry utilizzano la configurazione, l'autenticazione e il client HTTP propri di pnpm. Il workspace pulito selezionato fornisce `pnpm-workspace.yaml` e `.npmrc`; la configurazione utente fornisce le credenziali, inclusi i comandi `tokenHelper` riservati all'utente. I registry per scope, TLS e le opzioni proxy seguono la stessa precedenza del frozen install. La verifica del download non esegue mai hook del ciclo di vita dei pacchetti né hook `.pnpmfile`. I byte compressi originali devono corrispondere allo SHA-512 sottoposto a commit prima che il loro contenuto possa stabilire l'identità del pacchetto.

Esegui il controller in un ambiente ordinario privo di reindirizzamenti di repository o oggetti Git come `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verifica dei sorgenti rifiuta questi override perché possono alterare quale repository viene ispezionato. L'esecutore di rilascio eredita le chiavi dell'ambiente circostante. Una richiesta interna al registry che richiede la rimozione di una chiave viene rifiutata prima di avviare un worker; un ambiente parziale non viene trattato come un ambiente di processo isolato. I credential helper Git e la configurazione SSH rimangono disponibili.

### Compilazione da sorgenti locali {#build-from-local-sources}

Il checkout Git locale del progetto registrato fornisce il relativo commit selezionato; non è necessario un servizio di hosting del progetto raggiungibile per clonare tali input locali. Usa esplicitamente un repository SDK locale quando il suo commit è disponibile soltanto sulla macchina di compilazione:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Il builder crea comunque cloni puliti, esegue il frozen install e i gate dichiarati e verifica il contenuto degli archivi. Sono necessarie dipendenze preparate o un registry accessibile; la scelta di Git locale non rende disponibili i pacchetti mancanti. Per una compilazione completamente offline, prepara prima tali dipendenze ed eventuali fixture dei gate.

La pubblicazione dei sorgenti è un'osservazione separata effettuata in fase di compilazione. Un repository locale può essere un input di compilazione valido senza essere pubblicato da remoto. Un errore di rete o un'ascendenza non disponibile risultano in stato **non verificato**, non costituiscono la prova che un commit non sia pubblicato. I soli branch di remote-tracking memorizzati nella cache non dimostrano la pubblicazione. La policy `release.requireOnRemote` dello stack decide se la pubblicazione remota confermata è richiesta per il deployment. Se omessa o impostata su `false`, la pubblicazione non è un prerequisito; un rilascio deve comunque soddisfare ogni altro requisito. Un valore esplicito `true` rimane vincolante, anche per i producer importati. Gli override della sorgente non aggirano i gate, i controlli di checksum né tale policy. Questi stati non indicano mai dove è in esecuzione un'applicazione. L'uso offline richiede inoltre che le sorgenti selezionate, le dipendenze e i gate dichiarati siano disponibili in quell'ambiente.

Nella Console, **Releases → Built with** e il comando CLI `omnitron release show` identificano la sorgente del framework e il numero di pacchetti. Usa `--json` nella CLI per ispezionare le versioni npm e i digest di integrità registrati. Su uno stack remoto, un rilascio da registry richiede un execution owner verificato e un target Node compatibile. Il relativo SDK dell'applicazione rimane l'esatto grafo impacchettato identificato dal producer; non deve condividere il commit SDK dell'owner. Un aggiornamento del solo backend può lasciare un owner precedente responsabile delle applicazioni.

L'ammissione del rilascio ottiene l'evidenza nativa tramite le stesse credenziali SSH registrate, la verifica dell'host e l'endpoint privato Netron usati per l'installazione. Non deduce la compatibilità dalla versione pubblica del demone né richiede che un'applicazione utilizzi l'SDK del controller. L'attuale probe remota per l'owner gestito supporta le installazioni Linux systemd; l'installazione locale verifica il proprio owner residente e l'eseguibile nativo sull'host locale. Una modifica dell'owner o della concessione del controller invalida la prova. Un owner non disponibile, un target incompleto o un demone accoppiato producono un rifiuto prima di qualsiasi migrazione o riavvio dell'applicazione. Ripara la condizione segnalata e ripeti il controllo del rilascio; modificare un build stamp non stabilisce la compatibilità.

Fissa `--project-commit` per riprodurre una compilazione. Per le sorgenti collegate, `--omni-commit` seleziona una revisione. Per i pacchetti da registry controlla il commit esatto già fissato nei rispettivi archivi.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` include il bundle statico per l'ambiente gateway di quello stack. Il deployment conserva le directory di compilazione montate dai gateway in esecuzione e fermati, inclusi i gateway più datati che montano direttamente una compilazione. Un link `current-<project>-<stack>` mancante non identifica un'altra compilazione: il mount originale rimane protetto dalla pulizia di conservazione. Le schede del browser già aperte mantengono l'accesso ai propri asset con hash del contenuto quando viene pubblicata una compilazione più recente.

`--keep-source` conserva i clone di compilazione dopo il successo. `--skip-gates` registra i gate come non eseguiti; non produce un rilascio verificato idoneo per uno stack che richiede tali gate.

Per eseguire i controlli esistenti del workspace come gate di rilascio, dichiara i nomi dei relativi script nel `package.json` del workspace. Ad esempio, imposta `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` quando entrambi gli script esistono. Ciascuno viene eseguito tramite `pnpm run` in ordine, con una scadenza per singolo gate (`1..1440` minuti interi; i gate non elencati usano il valore predefinito di `120` minuti e ogni `GateOutcome` registra `timeoutMs`). Nomi di gate sconosciuti o timeout fuori intervallo fanno fallire sia l'anteprima sia la compilazione, e il builder riverifica la policy dei gate fissata in Git e il corpo degli script prima di ogni gate. Uno script fallito o interrotto lascia ogni gate successivo contrassegnato come `not-run`. Usa una sola definizione dei gate per workspace. Un progetto che fornisce sia questo elenco (o `gateTimeoutMinutes`) sia `scripts/gates.mjs` non supera la validazione.

Leggi i risultati dei gate e l'elenco degli artefatti prima del deployment. Il manifest descrive cosa è stato compilato; l'audit trail del demone descrive quale rilascio ha adottato uno stack.

## Capire cosa è compilato e cosa è in esecuzione {#understand-what-is-built-and-what-is-running}

Un progetto possiede più stack. Una release è una build salvata che può essere distribuita su diversi stack; compilarla o scaricarla non avvia alcuna applicazione. Tieni separate queste osservazioni:

| Evidenza | Cosa stabilisce |
| --- | --- |
| Manifest della release | Commit sorgente, gate di build e artefatti pacchettizzati |
| Inventario attuale dello stack | Stato osservato dei processi, conteggi delle applicazioni e raggiungibilità dei nodi |
| Ultimo deployment registrato | L'ultimo record di audit `stack.start` per quello stack |
| Attestazione | Ciò che le sonde hanno misurato, su quale stack e in quale momento |
| Istantanea della pubblicazione Git | Il risultato della pubblicazione dei sorgenti registrato al momento della build; le nuove build interrogano l'origin dichiarato |

In Console, seleziona il progetto e apri **Release**. **Stato del deployment** elenca i suoi stack, il posizionamento, il numero di applicazioni in esecuzione/configurate e l'ultimo deployment registrato. La stessa vista appare nei dettagli della release e dello stack. I collegamenti tra stack e release mettono in relazione queste viste. L'elenco degli artefatti conteggia l'archiviazione sul controller, all'interno del filtro del progetto selezionato; non rappresenta un conteggio dei deployment attivi. **Carico elevato dell'host** registra una media di carico a cinque minuti di un host di build superiore al numero dei suoi core CPU al termine dei controlli; i risultati dei gate restano separati.

Ad esempio, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrivono due stack configurati in cui solo lo stack remoto è in esecuzione. Una release storica accanto a `test` non dimostra che quei processi utilizzino ancora quella build dopo aggiornamenti successivi. I proprietari aggiornati segnalano ricevute di avvio verificate: l'ID della release, lo SHA-256 del manifest originale, lo SHA-256 dell'artefatto, l'ID di avvio e l'orario di verifica viaggiano insieme a ogni osservazione del processo. La Console mostra **Release di avvio verificata** solo quando ogni applicazione in esecuzione osservata dispone di prove di avvio complete e coerenti. Peer mancanti, proprietari legacy, manifest in conflitto e release miste restano espliciti. Una ricevuta identifica l'artefatto ammesso all'avvio; non ispeziona continuamente il codice già caricato in memoria. Non dedurre mai l'identità di avvio dall'ultimo record di audit, dal nome di una directory o da un marcatore della cache di build. Un nodo irraggiungibile o una richiesta di inventario fallita rimane sconosciuto, non arrestato né vuoto. Le ricevute di avvio si fidano del nodo, del relativo proprietario del processo e del filesystem locale; non sono attestazioni remote firmate contro un host compromesso o un altro processo con gli stessi privilegi dell'utente del sistema operativo.

Il proprietario segnala inoltre l'attuale `generation` dell'applicazione, indipendentemente dal `launchId` della sua ricevuta. Il lettore condiviso richiede che questi valori corrispondano quando il proprietario fornisce una generazione. Questo copre thread worker, pool di processi e applicazioni solo-worker che non hanno un singolo PID principale; `pid: null` non significa che tale applicazione si sia arrestata. La sostituzione di un figlio invalida la ricevuta corrente. Per le applicazioni installate, la sostituzione automatica ripete la verifica originale dell'eseguibile e dell'ambiente di caricamento prima dello spawn. Una volta stabilizzata l'appartenenza, il proprietario ricontrolla la release installata e conferma esclusivamente i figli del supervisore e i worker del pool esatti e attivi osservati durante l'intero controllo. Un file modificato, un'ammissione fallita, un worker mancante o un arresto simultaneo mantengono esplicitamente il motivo come **non segnalato**. Il normale riciclo dei worker può quindi riottenere una ricevuta verificata senza riavviare l'intera applicazione. Un ridimensionamento completato parzialmente può confermare i membri effettivi; la readiness e il numero di worker richiesto restano osservazioni separate.

Una generazione obsoleta o malformata non può essere recuperata da un PID positivo. I proprietari più vecchi privi di una generazione mantengono la lettura basata sul PID; le applicazioni senza un PID principale rimangono **non segnalate** finché un proprietario aggiornato non può osservarne l'avvio. Un aggiornamento del solo backend non può inventare questa prova mancante. Per gli stack distribuiti, ogni replica fisica porta la propria generazione e ricevuta; una riga aggregata non sostituisce mai una replica non disponibile.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Questo comando di sola lettura utilizza lo stesso modello della Console. L'uscita `0` indica che le osservazioni disponibili risolvono il report; `2` indica prove incomplete, inclusa una release corrente non segnalata o cronologia/inventario non disponibili; `1` indica un errore del comando. Il formato JSON separa `inventory`, `history` e `runningRelease` per singolo stack. Il JSON precedente di `list` e `show` conserva `deployedOn` per compatibilità e ne identifica il significato con `deploymentEvidence: "audit-history"`.

Quando mancano prove di avvio o un'installazione potrebbe essere cambiata, usa **Ispeziona file installati** nella riga Stato del deployment dello stack, oppure `--inspect-installed` nella CLI. Si tratta di un'operazione esplicita di sola lettura disponibile per i viewer; non viene mai eseguita durante il polling dello stato e non riavvia mai le applicazioni. Il nodo associa la sua lettura a osservazioni recenti del proprietario su processo, orario di avvio e punto di ingresso, quindi calcola l'hash degli archivi conservati e del bootstrap corrente. Il controller confronta lo SHA-256 dell'archivio **e il numero di byte** con ogni manifest di progetto corrispondente.

Il risultato separa una release base conservata dalle modifiche installate. Un bootstrap modificato o una build del framework segnalata diversa è indicato come **modificato**. Gli archivi riutilizzati possono corrispondere a diverse release: tutti i candidati restano visibili come ambigui. Un bootstrap corrispondente è solo un controllo parziale dell'installazione; gli altri file e la memoria caricata non sono stati verificati. Le osservazioni su disco non creano mai ricevute di avvio. Archivi mancanti, backend dei nodi non supportati, stamp di build non disponibili, errori di catalogo e modifiche durante l'ispezione restano espliciti, anziché trasformarsi in una falsa corrispondenza. Il JSON aggiunge una raccolta `installed` separata senza modificare `runningRelease`; anche modifiche, ambiguità o ispezioni incomplete escono con codice `2`.

L'ispezione è delimitata: una scansione per nodo, al massimo 32 handle di applicazione, otto archivi per installazione, 512 MiB per archivio e 2 GiB di input di archivio per nodo. I sottoprocessi degli archivi hanno scadenze di dieci secondi e output limitato; il lavoro su disco del nodo ha una scadenza di 45 secondi. Uno stack ispeziona al massimo 16 nodi con quattro richieste simultanee e segnala gli eventuali nodi esclusi dal budget temporale. Installazioni più grandi o sorgenti mancanti richiedono un'indagine di integrità separata. Nessun percorso file, variabile d'ambiente o contenuto di archivio viene accettato dal viewer.

L'etichetta neutra **Cronologia: test** indica un deployment registrato. **Git: pubblicazione registrata** significa che il manifest ha registrato un risultato positivo della pubblicazione dei sorgenti. **Git: sorgente non pubblicato** significa che ha registrato un risultato negativo, incluso un sorgente esplicitamente locale. **Git: non verificato** significa che il builder non è riuscito a stabilire la pubblicazione. Queste etichette descrivono prove relative ai sorgenti, non l'esecuzione su localhost, lo stato di caricamento sull'artifact store o l'attuale disponibilità di un server Git.

Le nuove build interrogano i branch e i tag correnti dell'origin dichiarato. I soli riferimenti remoti in cache non possono stabilire la pubblicazione. I manifest più vecchi conservano l'osservazione più debole di tracciamento remoto effettuata dal rispettivo builder; l'aggiornamento della Console non rafforza né riscrive tali ricevute. Ricompila per ottenere la nuova osservazione. La policy di stack esistente `requireOnRemote` continua a valutare il risultato registrato in modo che un aggiornamento non invalidi silenziosamente le release bloccate o il rollback.

Le configurazioni importate mantengono il proprio namespace di runtime. Lo stato di deployment collega tale namespace al progetto/stack canonico e sceglie il record più recente. Record in conflitto o timestamp non validi restano un'incertezza esplicita; non è necessaria alcuna registrazione aggiuntiva del progetto.

L'entry point browser-safe `@omnitron-dev/omnitron/release-reading` esporta `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` per altri client. Compone le API di stack e di audit esistenti senza effettuare provisioning, avvio, arresto o deployment di nulla.

## Identità delle dipendenze {#dependency-identity}

Per lo sviluppo locale dell'SDK, esegui `omnitron sdk init` per installare o aggiornare l'hook pnpm gestito. Gli override relativi `file:` e `link:` si risolvono dal workspace del consumer nel profilo di sviluppo, incluse le dipendenze transitive. Usa `omnitron sdk registry` per i pacchetti pubblicati oppure `omnitron sdk vendored` per gli archivi committati.

Il bundle locale trasporta i pacchetti del workspace e gli override locali degli archivi `file:`. Chiede a pnpm gli override effettivi, valida il nome del pacchetto di ogni archivio e ne registra versione e SHA-256 in `BUNDLE.json`. La destinazione installa quegli stessi byte. Un archivio mancante o un archivio esterno al suo workspace sorgente fa fallire la build invece di selezionare silenziosamente il pacchetto pubblicato. La copia viene verificata nuovamente prima del completamento del bundle; modificare un archivio durante la creazione del pacchetto fa fallire la build. Anche il contenuto dell'archivio, la configurazione di risoluzione e i lockfile partecipano alla cache di build dell'applicazione, incluse le sostituzioni con la stessa versione.

Le dipendenze dirette e le dipendenze opzionali utilizzano lo stesso override dei consumer transitivi. Anche gli override di versione del registro vengono mantenuti. I binari specifici della piattaforma vengono installati sulla destinazione; un albero `node_modules` di macOS non viene mai copiato su Linux. Dopo aver pubblicato una dipendenza su npm, aggiorna la relativa versione e il lockfile, rimuovi l'override dell'archivio locale e verifica un'installazione pulita prima del deployment.

### Verifica una dipendenza dal registro {#promoting-a-dependency-from-npm}

Per una release coordinata di Xec o Kysera, confronta ogni versione esatta con lo SHA-512 salvato dal publisher. Un caricamento accettato, un tag di distribuzione e un tarball scaricabile possono diventare visibili in momenti diversi. Scarica per nome del pacchetto e versione esatta da una cache pulita per esercitare lo stesso indice di un'installazione. Se questa lettura restituisce `ETARGET` dopo che npm ha accettato il caricamento, conserva la ricevuta originale e riprova la lettura mentre l'indice del registro si aggiorna.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Confronta lo SHA-512 dei byte scaricati sia con l'integrità del registro sia con la ricevuta di preparazione. Una volta che l'intero batch corrisponde, aggiorna insieme i manifest e il lockfile. Mantieni qualsiasi eccezione di età minima della release limitata a una versione esatta e verificata del pacchetto. Esegui due build da checkout puliti separati con lo stesso eseguibile Node, la stessa versione di pnpm e lo stesso target. Confronta il runtime, gli archivi dell'applicazione e gli asset statici, quindi testa l'ammissione degli archivi risultanti rispetto al runtime di destinazione. Le registrazioni delle release attive continuano a fare riferimento ai propri digest originali.

### Seguire un trasferimento remoto {#following-a-remote-transfer}

Apri **Deployment** nel workspace del progetto oppure esegui `omnitron --json stack progress <project> [stack]`. Ogni avvio remoto di uno stack assegna un unico ID operazione al provisioning e alla consegna sui suoi nodi. Espandi **Dettagli trasferimento** per copiare quell'ID, il timestamp o la release selezionata. Due stack che condividono un host e un nome di applicazione hanno osservazioni separate. L'ultimo report per ciascuno stack, nodo e applicazione è conservato nella memoria del controller. Un controller precedente può fornire report senza identità del workspace; la Console li mantiene dietro un controllo esplicito. Usa **Audit** per gli avvii registrati e **Release** per le prove di quale artefatto abbia caricato un processo.

## Valida checkout sorgente collegati {#validate-linked-source-checkouts}

Le applicazioni di sviluppo possono condividere un checkout Omnitron adiacente. Il release builder riproduce tale layout relativo con cloni puliti di commit fissati. Gli strumenti dell'applicazione possono utilizzare la stessa validazione tramite l'entry point riservato a Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Il planner rifiuta più radici sorgente esterne, target non appartenenti al workspace e layout che fuoriescono dalla directory di build isolata. Gli strumenti devono inoltre verificare l'esistenza dei collegamenti installati e dei manifest dei pacchetti. Le dipendenze pubblicate non richiedono alcun layout con checkout adiacenti. Non sostituire questa validazione con un numero consentito di collegamenti: l'aggiunta di un modulo del framework non modifica la riproducibilità di un layout.

## Verificare il sistema distribuito {#verify-the-deployed-system}

Un'attestazione registra ciò che i probe hanno rilevato su una release in uno stack specifico.
Il solo esito positivo della build non dimostra che l'applicazione distribuita funzioni.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara i probe della release stessa sul nodo dello stack e li esegue
nell'ambito del relativo lease di deployment. Il progetto fornisce la propria implementazione dei probe.
Il daemon registra i risultati e la provenienza dei sorgenti dei probe.

Per inviare invece un risultato già raccolto:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Usa una sola modalità di input: `--on-node` o `--from`. Il daemon verifica la
recentezza dell'attestazione rispetto alla cronologia dei deployment. Il fallimento registrato di un probe rimane un
fallimento; salvare il risultato non lo trasforma in un gate superato.

## Spostare una release tra macchine {#move-a-release-between-machines}

Configura `releaseStore` nella configurazione del daemon e conserva la relativa credenziale
nel vault. I comandi di trasferimento utilizzano l'archivio degli artefatti:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull verifica la release ricevuta prima di renderla disponibile localmente.
`--root <dir>` modifica la directory radice locale delle release. `push --repair` riscrive gli oggetti
quando un archivio risulta danneggiato; si tratta di un'operazione esplicita di riparazione.

### S3 privato su un nodo di build {#private-s3-on-a-build-node}

Un singolo bucket S3 può servire i builder su macchine diverse. Usa il relativo endpoint HTTPS quando i builder possono raggiungerlo direttamente. Per un servizio MinIO associato all'interfaccia di loopback, configura il builder sull'host di archiviazione con il suo endpoint locale. Sugli altri builder, aggiungi una rotta SSH verso lo stesso bucket nella configurazione del daemon. Omnitron utilizza Xec per aprire un socket privato di forwarding per ogni trasferimento. La CLI, i job di build e la Console usano la stessa configurazione.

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

L'account di servizio SSH necessita soltanto del forwarding locale verso l'indirizzo numerico di loopback e la porta dichiarati. Limita la sua chiave a tale destinazione. Mantieni disabilitati le sessioni shell, il forwarding dell'agente, i PTY e il forwarding remoto. Una chiave privata cifrata può fare riferimento a una voce del vault in `ssh.passphrase`. Prima di abilitare la rotta, verifica l'impronta digitale del server SSH tramite la registrazione del nodo o un altro canale attendibile. La chiave S3 controlla l'accesso in modo indipendente. Limita un writer agli oggetti del proprio progetto e concedi ai reader solo l'accesso necessario per recuperare le release verificate.

Esegui `omnitron release preflight` oppure apri **Releases → Build a release** per visualizzare la destinazione configurata. Questa ispezione legge la configurazione. Conferma la consegna effettiva pubblicando una release verificata, eseguendone il pull su un altro host e confrontando l'hash SHA-256 dell'indice. Una rotta SSH chiusa interrompe il trasferimento. Ripetendo l'operazione viene controllato l'indice S3. Gli endpoint di loopback su macchine diverse puntano a servizi distinti a meno che non venga configurata la rotta. Aggiorna tutti i client partecipanti prima di introdurre la configurazione SSH opzionale o di scrivere indici in formato 2 su un bucket condiviso.

Per un archivio condiviso, emetti credenziali di scrittura indipendenti per il prefisso di ciascun progetto e credenziali di sola lettura per i relativi consumatori. Concedi ai writer operazioni PUT e GET condizionali sugli oggetti del proprio progetto. Mantieni l'identità amministrativa sull'host di archiviazione. Valida l'accesso con una release sintetica prima di assegnare un profilo operativo. Un reader non deve riuscire a scrivere, un builder non deve riuscire a scrivere nel prefisso di un altro progetto e una GET anonima di un indice noto deve fallire. Confronta il digest effettivo dell'indice e i byte dell'archivio dopo un pull su ciascun host partecipante e dopo un trasferimento interrotto.

Un account OpenSSH dedicato esclusivamente al forwarding può utilizzare `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Disabilita il forwarding su socket Unix e quello inverso, il forwarding dell'agente, X11 e l'allocazione di PTY per questo account. Emetti una chiave separata per ogni nodo e rendi leggibili all'account le chiavi pubbliche autorizzate. Verifica la policy effettiva con `sshd -T -C` e testa una destinazione consentita e una rifiutata. Conserva le credenziali SSH e le credenziali S3 nei rispettivi vault dei nodi.

Verifica il supporto di sicurezza del server S3 oltre alla sua compatibilità con le scritture condizionali. L'immagine archiviata di MinIO Community di settembre 2025 accetta scritture contraffatte con trailer non firmato nelle condizioni documentate nell'avviso del fornitore. Un bucket isolato e una rete privata non verificano la firma di una richiesta. [Avviso di sicurezza di MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservare gli artefatti recuperabili {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Senza `--yes`, l'operazione di prune segnala ciò che rimuoverebbe. La pulizia applicata protegge
le release indicate dai record di deployment più recenti. Se tale cronologia non è disponibile
o una release registrata è priva di identità, la normale pulizia applicata viene rifiutata. Questa
protezione non attesta l'identità attuale del processo; conserva esplicitamente gli artefatti
di ripristino e verifica i deployment eseguiti fuori banda prima dell'eliminazione.

Conservare un artefatto è solo una parte del ripristino. Un'applicazione precedente
deve comunque essere compatibile con lo schema attuale. Consulta
[Idoneità alla produzione](../deployment/production-readiness.md).

## Integrazione degli strumenti di progetto {#project-tool-integration}

I probe specifici dell'applicazione e gli strumenti per gli account appartengono al repository
dell'applicazione. Omnitron fornisce il trasporto verso i nodi, il coordinamento del deployment e
gli indirizzi dei container.

L'ambiente dei container utilizza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. Il namespace
deriva dal nome del progetto registrato, convertito in maiuscolo sostituendo la punteggiatura
con underscore. I valori usano il prefisso effettivo dei container dello stack. Un progetto
denominato `sample` riceve quindi `SAMPLE_PG_CONTAINER`, anche se i suoi
container utilizzano un prefisso personalizzato.

Questo contratto consente a un'applicazione privata di rimanere un banco di prova di integrazione
senza rendere la propria identità parte del framework.

Gli strumenti TypeScript lato operatore possono importare `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` da `@omnitron-dev/omnitron/operations`.
Questo è un entry point server/CLI: mantienilo fuori dai bundle del browser e lascia che il
daemon conservi le credenziali di trasporto nel proprio vault. Le normali pipeline della CLI e della Console
restano l'interfaccia per eseguire e monitorare i deployment.

### Verificare una ricevuta di deployment {#deployment-target}

Una Pipeline può concludersi con successo dopo aver preparato una build. Per stabilire se
abbia anche attivato l'applicazione prevista, controlla separatamente il target salvato e la
ricevuta di esecuzione. Gli helper in
`@omnitron-dev/omnitron/deployment-target` rispondono a tre domande.

| Domanda | Verifica |
| --- | --- |
| È questa la rotta prevista? | `registeredDeploymentTarget` legge `OMNITRON_DEPLOYMENT_TARGET` da un singolo passaggio Xec incondizionato senza tentativi di ripetizione né dipendenze. Il target associa progetto, stack, ID del nodo, commit dell'operatore, revisione e digest dell'artefatto. Il nodo deve corrispondere al passaggio. |
| Era questa la richiesta revisionata? | `matchesDeploymentRequest` confronta gli ID dell'esecuzione e della Pipeline, la revisione della definizione attesa, il target e un eventuale digest di revisione. Un'esecuzione parametrizzata non può qualificarsi. |
| Ha segnalato l'attivazione? | `deploymentConfirmed` richiede il successo dell'esecuzione e del singolo passaggio Xec, codice di uscita zero e una riga JSON finale contenente solo `status: "confirmed"` e il `deployment` corrispondente. |

Usa `checkedDeploymentCatalog` sui primi due risultati del discovery con ambito.
Rigetta le righe non correlate provenienti da controller più vecchi che ignorano l'ambito.
Una rotta salvata non conferisce alcuna autorità. Per lo stato attuale del processo, segui
[la release in esecuzione](#understand-what-is-built-and-what-is-running).

## Riferimento dei comandi {#command-reference}

| Comando | Scopo |
| --- | --- |
| `omnitron release build <project>` | Compila commit fissati del progetto e del runtime |
| `omnitron release list` | Elenca gli artefatti del controller e la cronologia registrata dei deployment |
| `omnitron release status <project>` | Osserva il posizionamento sullo stack, lo stato dei processi e la cronologia separata dei deployment |
| `omnitron release show <id>` | Ispeziona commit, gate e artefatti |
| `omnitron release attest <id>` | Registra i risultati dei probe per uno stack |
| `omnitron release push <id>` | Carica sull'archivio degli artefatti configurato |
| `omnitron release pull <id>` | Recupera e verifica una release archiviata |
| `omnitron release prune` | Visualizza in anteprima o applica la conservazione |

Usa `--help` su un comando per l'elenco completo delle relative opzioni.

## Preparazione senza danneggiare la release in esecuzione {#prepare-without-damaging-the-running-release}

L'installazione remota delle applicazioni utilizza una directory separata identificata dalla versione del pacchetto e dal digest dell'artefatto. La reinstallazione di una versione del pacchetto non cancella la directory attualmente in esecuzione. Un trasferimento non riuscito, una validazione dell'archivio fallita o un controllo del target non superato lasciano intatti i file dell'applicazione esistenti. Le release verificate non installano mai i pacchetti all'arrivo. Il percorso esplicito legacy per i bundle di sviluppo dispone di controlli separati per installazione ed engine; non costituisce un fallback per una release verificata rifiutata.

La ricevuta di installazione registra l'SDK e il payload invariati dell'applicazione, le identità del produttore e del consumatore, il target di esecuzione esatto e il binding fisico del proprietario. Il riutilizzo della ricevuta di un altro proprietario viene rifiutato anche quando i byte del suo SDK corrispondono. La preparazione non valuta alcun modulo applicativo. Una voce installata deve superare il controllo della ricevuta prima dell'introspezione di bootstrap o dell'esecuzione di script; una ricevuta mancante o modificata non può trasformarla silenziosamente in un'app di sviluppo.

Per ogni nodo, tutti gli artefatti selezionati devono essere installati e migrati con successo prima della pubblicazione delle nuove definizioni di avvio. Se una preparazione fallisce, nessun candidato su quel nodo viene attivato. Le migrazioni precedenti completate con successo potrebbero aver già effettuato il commit: non si tratta di una transazione distribuita tra i database delle applicazioni. Utilizza modifiche allo schema retrocompatibili e backup verificati dei database.

La pubblicazione preserva le definizioni delle applicazioni al di fuori del deployment selezionato, aggiorna i percorsi di release del contratto esplicito di host-upgrade mantenendone gli hook e scrive i file di avvio privati tramite sostituzione atomica dei file. Uno snapshot privato di registrazione sul nodo supporta il ripristino della configurazione precedente dopo un errore di pubblicazione o registrazione. Una pubblicazione multi-file può essere interrotta; il preflight dell'host-upgrade rifiuta configurazioni incoerenti. Il ripristino della configurazione non dimostra di per sé che sia stato eseguito il rollback dei processi in esecuzione; verifica lo stato di salute dell'applicazione e l'esito del deployment.

### Compilare in anticipo rispetto al checkout in esecuzione {#published-source}

Supponi che un checkout registrato pulito debba rimanere alla revisione A mentre il relativo branch pubblicato è pronto per la revisione B. Per una singola operazione `xec update stack-auto`, inserisci un oggetto `publishedSource` sotto `builder` in una policy privata separata. Accetta esattamente tre campi.

| Campo | Evidenza richiesta |
| --- | --- |
| `localCommit` | SHA completo di A. Il branch in checkout, il relativo ref di branch locale e HEAD devono coincidere. |
| `commit` | SHA completo di B, un commit diverso discendente da A. Il ref locale di remote-tracking e il branch esposto dal remote devono puntare entrambi a B. |
| `remoteSha256` | SHA-256 in minuscolo dell'URL di fetch approvato, senza newline finale. Il remote deve avere un solo URL di fetch e un URL di push identico. |

L'issuer compila uno snapshot pulito dal ref di tracking verificato, lasciando intatti il checkout registrato e le sue dipendenze. Una modifica a una delle due revisioni o al remote prima dell'invio blocca l'aggiornamento. Mantieni la stessa policy per la revisione, la preparazione, l'attivazione e la riconciliazione dopo una risposta persa. Una modifica successiva del branch non può indicare se un'operazione inviata sia stata eseguita. Ispeziona la relativa ricevuta prima di prendere un'altra decisione.

Questa modalità esclude `--watch`. Ometti `publishedSource` per seguire il branch locale. Per un passaggio di consegne del backend, verifica separatamente eventuali [ricevute di mount storiche](./backend-handoff.md#historical-mounts).

### Test selettivi, build su issuer e bundle offline {#selective-tests-and-issuer-builds}

- **Anteprima ed esecuzione selettiva dei test:** visualizza in anteprima quali gate di test eseguirebbe una build a una revisione fissata prima di avviarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passare il flag `--test-scope <digest>` restituito vincola la build a quella selezione esatta; nota che i shallow clone privi della cronologia di `--test-base` non possono dimostrare un insieme di elementi interessati). I progetti che implementano gate selettivi espongono `scripts/gates.mjs --only=...`. Gli stack che importano artefatti del produttore possono inoltre imporre `release.requiredProducerGates` in `StackReleaseRequirements`.
- **Build su issuer e bundle di registry offline:** delega la compilazione della release a un nodo issuer registrato con `omnitron release build ... --issuer <node-id> --run-id <uuid>` (oppure ispeziona il piano di build con `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Per build su issuer Linux x64 prive di accesso al registry live, fornisci un mirror offline verificato tramite `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifica del sottoalbero web offline e del `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica sia `subtree: { directory, manifestSha256, artifactSha256 }` per le build web statiche, sia `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) per gli artefatti nativi.
- **Adozione dell'SDK vendored e preparazione del rollback:** esegui il vendoring di una revisione pulita di Omnitron con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` e adottala tramite `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Prima di passare uno stack consumatore a una nuova release dell'SDK su registry, prepara il relativo snapshot di rollback con `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pool immutabili di asset statici {#immutable-static-asset-pools}

Per prevenire errori `ChunkLoadError` quando gli utenti mantengono schede aperte tra un deployment frontend e l'altro, conserva i precedenti asset con hash nel pool di asset immutabili dell'host in `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Ogni richiesta dichiara il proprietario `(project, stack, app)` e un manifest SHA-256 completo della directory. La pubblicazione rifiuta collisioni di URL con byte diversi, registra un manifest pendente durevole per il ripristino in caso di crash e restituisce risposte `404` autentiche con `Cache-Control: no-store` per gli asset assenti (mai un fallback HTML da SPA). Gli script di deployment lato server possono utilizzare `RemoteDeployer.carryPreviousBuildForward` (con ambito sul proprietario), `immutableAssetsRoot(owner)` e `publishLocalAssets` da `@omnitron-dev/omnitron/operations`.

### Predisposizione di un gateway mentre il vecchio sito serve traffico {#prepare-gateway}

Per un gateway diretto, richiedi lo staging durante la **prima** consegna di Files. Da un checkout del controller compilato con una policy applicativa revisionata, fermati alla preparazione per ispezionare il risultato prima di effettuare il passaggio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparazione verifica l'albero candidato mentre il sito originale rimane attivo. Una preparazione esistente mantiene i propri input originali. All'attivazione, la transizione `preserve` controlla l'infrastruttura in esecuzione e gli alberi sorgente e di destinazione revisionati. Un ritorno controlla anche la generazione selezionata.

Se la release modifica un modulo OpenResty esistente, entrambi i peer devono supportare `--stage-gateway-lua`. Includilo insieme a `--stage-direct-gateway` nella prima preparazione. Nell'albero montato può cambiare un solo file regolare `lua/<name>.lua` con permessi `0644`. La directory deve rimanere montata in sola lettura nello stesso container gateway.

Durante l'arresto trattenuto, il destinatario verifica i byte montati, testa la configurazione e consente un solo reload dopo la validazione. Deve osservare worker sostitutivi stabili sotto lo stesso master. Se manca una risposta o i worker deviano, conserva entrambe le build, il record di arresto e il journal del destinatario. Riconcilia l'operazione prima di qualsiasi altra azione. Non ripetere il reload.

Se un caricamento diretto su gateway viene rifiutato prima della pubblicazione, la CLI ricevente termina con `GATEWAY_UPLOAD_REFUSED` e preserva il journal del destinatario senza modificare il selettore attivo né le applicazioni in esecuzione. Sia il controller sia la CLI ricevente possono revisionare un singolo nuovo tentativo solo statico:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Ometti `--stage-direct-gateway` e `--stage-gateway-lua` in fase di revisione e nuovo tentativo; Xec recupera gli input di staging originali dal journal di preparazione. La revisione verifica la richiesta originale, entrambi gli alberi applicativi installati sul destinatario, il selettore attivo e le prove del rifiuto (il protocollo 1 controlla il singolo caricamento rifiutato intatto confrontando dimensione dell'archivio e SHA-256; il protocollo 2 verifica il sigillo tipizzato del rifiuto). Il nuovo tentativo predispone soltanto l'albero statico senza reinstallare applicazioni, cambiare il selettore o ricaricare il gateway.

Per uno stack locale su working tree con container preservati, consulta [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) per revisionare e attestare una singola modifica locale `lua/*.lua` rispetto ai commit Git e ai file montati attivi. Dopo un avvio a freddo su uno stack locale disabilitato senza monitor di infrastruttura attivo, revisiona innanzitutto i container trattenuti con `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (che imposta `coldGateway: true` e richiede un `--review <digest>` esplicito per registrare `retainedGatewaySha256`), quindi esegui `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. La conferma del gateway a freddo mantiene le applicazioni arrestate (`savedStart: null`, `launch: "separate-review-required"`) e non autorizza alcun avvio, aggiornamento dell'SDK, backup o migrazione del database.

`omnitron fleet publish-assets` conserva separatamente gli asset pubblici immutabili. Scegli un ID nodo oppure `--local` e fornisci `--request` con il proprietario e gli inventari sorgente fissati. La ricevuta riporta i file aggiunti e riutilizzati. Questo permette di mantenere i vecchi chunk con hash disponibili ai browser durante un passaggio.

Il protocollo di deployment utilizza comandi nascosti sul destinatario eseguiti come account di servizio registrato con descrittori di archivio privati `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite di 512 MiB) e controlli dell'identità del descrittore prima della pubblicazione: `omnitron fleet verify-published` verifica entrambi gli alberi applicativi installati e le evidenze del proprietario, `omnitron fleet probe-static` controlla l'account di servizio e la directory privata di lock, `omnitron fleet receive-static` trasmette in streaming e valida l'archivio tramite stdin, `omnitron fleet review-static` ispeziona in sola lettura le prove del rifiuto, `omnitron fleet select-static` controlla o commuta il selettore diretto e `omnitron fleet gateway-operation` gestisce una pubblicazione approvata. Esegui il workflow di deployment revisionato invece di invocare manualmente questi worker. Consulta la [guida all'aggiornamento dell'host](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md).

Per le migrazioni additive PostgreSQL che richiedono lo staging di una release di ritorno compatibile con lo stesso SDK (`xec recovery-handlers`), la verifica dei programmi storici di migrazione del registry (`reviewRegistryCliRelease`) e il coordinamento di un proprietario dati PostgreSQL registrato (`xec migrate-release`), consulta [Migrazioni additive PostgreSQL revisionate](./migrations.md#reviewed-additive-postgres-migrations).

### Verifica del successivo avvio del demone {#verify-daemon-startup}

Prima di un aggiornamento controllato del demone, Omnitron confronta l'inventario attivo con la configurazione che un nuovo demone caricherebbe dal disco. Applicazioni mancanti o percorsi di release obsoleti fanno fallire il preflight prima di arrestare il demone. L'eseguibile Node effettivo di un demone avviato tramite fork viene acquisito e riutilizzato per il riavvio controllato, senza modificare il collegamento globale di Node sull'host. Gli aggiornamenti tramite systemd preservano il binding del runtime acquisito dall'unità. I controlli di integrità specifici dell'applicazione devono avere esito positivo dopo il ripristino.

I nuovi nodi privi di un runtime utilizzano come impostazione predefinita Node 22.23.4. I runtime esistenti non vengono sostituiti globalmente da un deployment. Verifica la compatibilità dell'engine dell'applicazione e utilizza un runtime o una configurazione del supervisor con ambito esplicito quando aggiorni un host su cui è in esecuzione altro software.
