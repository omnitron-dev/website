---
id: "it/omnitron/releases"
slug: "/it/docs/omnitron/releases"
title: "Release e verifica"
description: "Compila da commit fissati del progetto e del runtime, verifica gli artefatti, attesta su uno stack e mantieni un percorso di ripristino."
locale: "it"
canonicalId: "omnitron/releases"
canonicalSha256: "2c9bfb708dd27015"
---

# Release e verifica {#releases-and-verification}

`omnitron release` separa la compilazione di un artefatto dal suo deploy. Una release
registra il **commit del progetto** e il **commit di Omnitron** usati per compilare le sue
applicazioni. La build viene eseguita in cloni puliti e salva i relativi gate, artefatti
e manifest.

## Sviluppo SDK locale e deploy da registry {#local-sdk-development-and-registry-deployments}

[Configura il registry](../getting-started/package-registry.md#project) per il tuo workspace. Fornisci al build runner un lettore separato. Verifica che le versioni fissate siano disponibili prima di creare una release.

Esegui il commit delle versioni esatte della piattaforma nel catalogo pnpm e del lockfile
del registry risultante. Con un checkout locale del framework, `omnitron sdk init` prepara un piccolo
hook pnpm per il repository consumer. Esegui il commit di quell'hook e del relativo lockfile aggiornato.
Arresta le applicazioni nell'albero di lavoro prima di cambiare le dipendenze installate.
Dal workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Il comando compila i pacchetti selezionati e verifica la loro risoluzione fisica
tra gli importer del workspace. Un profilo privato sotto `.omnitron/dev-sdk` fornisce
gli override locali e il lock pnpm alle normali installazioni, ai comandi di test e agli IDE.
Mantieni il comando in esecuzione mentre modifichi la piattaforma. Resta in ascolto delle modifiche ai sorgenti,
attende il completamento con successo delle build, quindi aggiorna le applicazioni online interessate la cui
policy di watch è abilitata nello stack locale indicato. Un frontend Vite può servire i
moduli compilati dei pacchetti selezionati attraverso il proprio normale percorso HMR. Ometti `--stack`
per gestire autonomamente il ricaricamento delle applicazioni. Usa `--no-watch` per installare il profilo
separatamente. Riprendi con `omnitron sdk dev --stack dev`. La selezione salvata persiste,
ma il watcher è un processo in foreground: si arresta quando quel comando termina.

La modifica della selezione conserva innanzitutto l'installazione delle dipendenze corrente e
gli output di build in `OMNITRON_DEV_CACHE`. Questa copia di ripristino è separata dai
backup del database dell'applicazione: consente a `sdk recover` di ripristinare gli esatti
byte precedenti dell'SDK senza una nuova build né un'altra risoluzione delle dipendenze. Colloca la
cache su un volume di sviluppo con spazio sufficiente per i byte conservati segnalati.
Anche una ricompilazione esplicita one-shot o un avvio revisionato conserva una copia di ripristino
quando la selezione è già attiva. Un hit della cache Turbo può comunque sostituire file
nella directory di output.

A partire da Omnitron 0.4.13, ogni riga di avanzamento dell'SDK indica la fase successiva e
riporta la durata della fase completata insieme al tempo totale trascorso.
L'inventario misura i file selezionati. La conservazione li copia e controlla le
copie. La verifica ricontrolla i file originali e salva la prova di ripristino.
Il conteggio in MiB segnalato include le dipendenze e gli output generati.

Letture dei file, controlli degli input e copie indipendenti vengono eseguiti con concorrenza limitata.
La prova registra contenuto, permessi e collegamenti simbolici in ordine deterministico.
Se la copia fallisce, tutti gli scrittori attivi terminano prima che la directory di staging privata
venga rimossa. Il ripristino rifiuta modifiche
esterne o una scrittura interrotta la cui titolarità non può essere stabilita. Arresta i consumer
dei sorgenti prima del ripristino; un timeout non è la prova che un vecchio scrittore si sia fermato.

Per uno stack nell'albero di lavoro arrestato intenzionalmente, conferma innanzitutto che il suo ultimo
arresto abbia mantenuto l'infrastruttura. Ottieni una nuova revisione di avvio su quello stato
arrestato, quindi passa il relativo digest al watcher dell'SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Il watcher compila l'SDK e richiede un singolo avvio per quell'arresto. Le prime
generazioni confermate dell'applicazione stabiliscono le ricevute dell'SDK. Se la risposta va
persa, ispeziona lo stato segnalato prima di riprovare. Le applicazioni che gestiscono
autonomamente il proprio HMR (`watch: false`) vengono segnalate separatamente. Aggiungi `--no-watch` per
un singolo avvio revisionato.

`omnitron --json sdk status` segnala l'origine attiva e il conteggio degli import verificati.
Aggiungi `--stack dev` per controllare le ricevute esistenti rispetto alle generazioni correnti
del proprietario.
Dopo aver arrestato le applicazioni che usano il dev SDK, scegli il comando corrispondente alla distribuzione nel lockfile del progetto.

| Distribuzione del progetto | Ritorno dallo sviluppo | Verifica |
| --- | --- | --- |
| Pacchetti npm | `omnitron sdk registry` | Le versioni installate e lo SHA-512 corrispondono al lockfile congelato del registry. |
| Archivi SDK vendored | `omnitron sdk vendored` | I blob Git dell'archivio, gli hash del lockfile, i file dei pacchetti installati e le dipendenze transitive del framework corrispondono. |

Imposta `omnitron.release.frameworkInput` nel manifest del pacchetto radice su `"registry"` o `"vendored"` per richiedere quell'input per le build di release. Per una release vendored, fornisci la revisione completa del framework con `--omni-commit` e il repository sorgente per la riproduzione. Il builder controlla gli archivi prima di installare il progetto. Usa `omnitron sdk recover` se un cambio di distribuzione è stato interrotto.

## Ricompilazione di un artefatto {#rebuilding-an-artifact}

Una build mirata risolve gli stessi nomi di stack del demone. Legge
`omnitron.stacks.json` dalla directory registrata nel checkout pulito,
quindi applica le dichiarazioni dal file ecosystem con precedenza sulle collisioni
di nomi. La selezione degli artefatti, i programmi di migrazione del database e gli statici
del gateway usano quella mappa risolta. Un file di stack non valido interrompe la build.

Registra la directory contenente la configurazione ecosystem. Il builder
clona l'intero repository al commit selezionato e legge questa configurazione
dal suo percorso registrato. Partendo da lì, cerca il `pnpm-lock.yaml` committato più
vicino fino alla radice del repository. La directory di quel lockfile gestisce
l'installazione delle dipendenze, le build del workspace e i gate. Una configurazione annidata può
condividere il lockfile del monorepo. Il manifest registra il suo percorso relativo in
`project.directory`.

Dichiara `@omnitron-dev/titan` come dipendenza di runtime di ogni applicazione
bootstrap. Durante il packaging, il builder risolve il suo punto di ingresso pubblico
all'interno del grafo delle applicazioni installate. Una dipendenza Titan fornita solo da un
workspace padre non supera questo controllo prima che venga scritto un archivio.

Compila da commit puliti del progetto e del framework con i lockfile tracciati nel repository e
il relativo package manager fissato. Il timestamp di build in un pacchetto pulito del framework è
l'ora del commit; il record della release registra quando la build è stata effettivamente eseguita. Un'esportazione
dei sorgenti senza metadati Git può fornire `SOURCE_DATE_EPOCH` in secondi Unix interi
per il timestamp di build. La CI confronta lo SHA-256 di due archivi compilati e impacchettati
indipendentemente e verifica che la modifica del contenuto dei file o dei permessi di esecuzione
cambi l'hash.

Hash di archivio uguali identificano i byte consegnati. Da soli non identificano
un processo in esecuzione, né dimostrano che dipendenze native compilate per macOS funzioneranno su
Linux. Usa la ricevuta di avvio e il runtime della destinazione quando controlli uno stack.

### Scegliere lo storage per le build {#choose-build-storage}

Il builder nativo, il catalogo delle release, l'ispezione degli artefatti e la pulizia usano la
stessa `OMNITRON_RELEASES_DIR`. Senza di essa, le release risiedono in
`$OMNITRON_HOME/releases` (predefinito: `~/.omnitron/releases`). Imposta questa variabile
nell'ambiente sia del controller sia della CLI per collocare i checkout dei sorgenti,
le dipendenze di build installate, i log e gli artefatti su un disco dedicato.

Crea prima le directory su un disco di build montato. Ad esempio:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

La directory delle release deve essere assoluta ed esistere già. Un disco non disponibile
fa fallire l'operazione; Omnitron non crea un percorso di mount sostitutivo né ricorre
al disco di sistema. Gli output temporanei di build usano una directory privata univoca
sotto la radice temporanea del sistema operativo (`TMPDIR` su macOS/Linux, `TEMP`/`TMP` su Windows).
Ogni processo figlio riceve quella directory privata; il completamento normale, il fallimento e
l'annullamento la rimuovono. La terminazione brusca del processo di build può lasciare
dati temporanei residui. Mantieni corta la radice temporanea quando i test creano socket
Unix. `--keep-source` conserva i checkout dei sorgenti, ma non i file temporanei.

La selezione dello storage appartiene all'host. Gli override di ambiente per singola build non possono
cambiare questi percorsi. Cambiare la directory non migra un catalogo esistente:
preserva i suoi artefatti e le sue registrazioni e coordina qualsiasi spostamento con
le build e i deploy attivi. Un controller in esecuzione deve ricevere la stessa
impostazione attraverso la sua normale attivazione revisionata.

### Qualificare una copia di lavoro separata {#qualify-a-separate-working-copy}

Installa le dipendenze in ogni checkout usando il target Node e la versione di pnpm
fissati dal progetto. Mantieni `verifyDepsBeforeRun: error`. Un collegamento simbolico all'intera
`node_modules` di un altro checkout riutilizza anche lo stato del workspace e i collegamenti
di quel checkout; lockfile corrispondenti da soli non la rendono l'installazione di questo checkout.
Condividi invece il [content-addressable store](https://pnpm.io/symlinked-node-modules-structure)
del package manager. Su un checkout pulito, esegui normalmente i controlli dichiarati dal progetto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` per l'installazione quando lo store contiene già ogni pacchetto
richiesto. Un pacchetto mancante è un prerequisito fallito. Mantieni intatti il lockfile, i controlli
di integrità degli archivi e gli script di build consentiti. Eseguire direttamente un binario di test
sottostante può aiutare a diagnosticare un guasto, ma non dimostra che il normale
punto di ingresso del package manager sia passato. Le dipendenze native devono corrispondere al Node,
al sistema operativo e all'architettura selezionati.

I controlli sulla copia di lavoro coprono i file presenti durante quell'esecuzione. Per una release,
esegui il commit del sorgente previsto e usa il builder esistente. Crea cloni puliti,
installa dal lockfile congelato e registra i gate e gli artefatti dichiarati.
Per gli archivi vendored del framework, fornisci la loro revisione sorgente completa e un repository locale
che la contenga; il builder ne riproduce e verifica i byte.
La riproduzione esegue il `pnpm run build` dichiarato dal framework, inclusi eventuali
passaggi ausiliari di generazione/dichiarazione, con le letture della cache Turbo disabilitate. Non
sostituisce un elenco parziale di task. Il risultato deve corrispondere allo SHA-512 di ogni archivio
committato prima che vengano eseguiti l'installazione dell'applicazione o i gate.
Un repository Git locale è una sorgente supportata e non richiede un push.

Le build correnti dei pacchetti SDK risolvono il compilatore dal lockfile del workspace. Per
un SDK storico, mantieni gli strumenti di build richiesti da quella revisione nel `PATH` del
builder isolato. Se i suoi script di build invocano `npx`, includi la CLI npm inclusa
nella distribuzione Node.js fissata. Esegui la build dichiarata del pacchetto nella
stessa immagine, con lo stesso `PATH` e la stessa policy di rete, prima di qualificare l'intera
release. La ricevuta della build completa identifica gli artefatti risultanti.

Una directory isolata del controller mantiene le registrazioni di qualificazione e gli output fuori
dal registry di un controller in esecuzione. Crea una directory nuova per il tentativo,
lascia il suo demone fermo e usa la stessa directory per entrambi i comandi:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra la directory contenente `omnitron.config.ts`, che può essere annidata in un
monorepo. Dichiara i gate tramite `omnitron.release.gates` nel `package.json` del
workspace o nel suo `scripts/gates.mjs` esistente, mai entrambi. In assenza di entrambi,
il manifest registra `not-run`; un artefatto non è prova che i test siano passati.
`OMNITRON_HOME` isola lo stato del controller, non i database di test, le porte delle applicazioni
o i servizi esterni. Configurali separatamente per i controlli del progetto.

### Mantenere la semantica di risoluzione del gestore di pacchetti {#keep-package-manager-resolution-semantics}

Una release verificata preserva il grafo delle dipendenze di produzione installato
dal proprio lockfile congelato. Il riutilizzo della build calcola l'hash delle
regole di override pnpm effettive, del loro ordinamento e del contenuto degli
archivi di override locali. File qualificati per versione, alias, selettori
specifici del genitore e rimozioni di dipendenze partecipano quindi alla stessa
identità di build senza essere convertiti nelle regole di un altro gestore di
pacchetti. La modifica dei byte dell'archivio allo stesso percorso invalida il
riutilizzo; un checkout identico in un altro percorso temporaneo non lo
invalida. Gli archivi di override locali devono rimanere all'interno del
workspace selezionato e conservare i propri byte verificati.

Un bundle sorgente installabile tramite npm è un output diverso. Le forme di
override supportate sono più restrittive. In particolare, `parent>child` di pnpm
si rivolge a un figlio diretto, mentre un override annidato di npm influisce
anche sui discendenti più profondi. Omnitron rifiuta una conversione non
supportata anziché ampliarne l'effetto. Anche gli archivi locali qualificati
per versione richiedono il percorso della release verificata:

```bash
omnitron release build <project>
```

Questo impacchetta il grafo installato verificato per il target selezionato. Non
allenta i controlli sui sorgenti, sul lockfile, sull'archivio o sull'ammissione
a runtime. Consulta la
[semantica degli override di pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e la [semantica degli override nei bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantenere l'identità del repository separata dalle credenziali {#keep-repository-identity-separate-from-credentials}

Gli indirizzi dei repository diventano provenienza pubblica della build nella
CLI, in Console e nei manifest esportati. Utilizza un helper per le credenziali
Git o un agente SSH per l'autenticazione. Le build di release rifiutano gli URL
remoti contenenti informazioni utente HTTP, password, parametri di query o
frammenti prima di clonare o registrare tali indirizzi. I normali nomi utente
SSH e i percorsi di repository locali rimangono supportati.

Un manifest esistente non sicuro o malformato viene segnalato come **manifest
non valido**, con un motivo di rifiuto sicuro; non viene presentato come una
build incompleta. Il catalogo trattiene i suoi metadati grezzi, inclusi i
manifest del produttore incorporati. L'ammissione verifica le stesse identità
senza modificarne i byte fissati. Ripristina un manifest originale verificato o
crea una nuova release con un remote privo di credenziali; la modifica di un
manifest selezionato ne invalida il digest.

### Operazioni indipendenti sui progetti {#independent-project-operations}

Un team di progetto può inviare una build al controller dalla CLI o da **Releases → Build** in Console. Entrambi inviano la richiesta allo stesso servizio Netron. L'ID job restituito identifica il lavoro tra i client. La chiusura del client lascia il job sotto la supervisione del controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Esegui `omnitron --json release preflight` per ispezionare gli strumenti installati, gli slot di build e il supporto alla pubblicazione. La finestra di dialogo della build in Console legge le stesse capacità e rispetta i controller più vecchi con un singolo builder esclusivo. Progetti diversi possono eseguire build contemporaneamente. Un invio duplicato viene rifiutato restituendo l'ID del job esistente. Usa tale ID per seguire o annullare il job. Per impostazione predefinita il controller avvia fino a due build, oppure una su un builder con singola CPU. Imposta `releaseBuildConcurrency` nella configurazione dell'istanza in base alla capacità di CPU, memoria, disco e servizi di test. Gli ulteriori progetti attendono in ordine di invio. L'annullamento di un job in coda lo rimuove prima dell'installazione o dell'esecuzione. Ogni job in esecuzione dispone della propria directory sorgente, dei propri log, dei propri gruppi di processi e del proprio segnale di annullamento.

I job in coda e in esecuzione compaiono nella vista **Releases** del progetto. Il workspace globale mostra i job attivi tra i vari progetti. Gli operatori possono annullare un job. I visualizzatori possono ispezionarne l'avanzamento. Gli override di ambiente richiedono l'accesso da amministratore. La cronologia dei job conserva i nomi delle variabili d'ambiente e ne omette i valori. Dopo un riavvio del controller, un manifest finale recupera il risultato. Un job incompleto viene identificato come interrotto ed è disponibile per l'ispezione. Effettua un nuovo invio per riprovare.

#### Distribuire una release qualificata {#deploy-a-qualified-release}

Esegui la build su una macchina corrispondente al target di esecuzione, inclusi l'eseguibile Node, l'ABI e libc. Il punto di ingresso in primo piano `release build` supporta builder CI isolati senza un controller attivo. Uno store delle release condiviso configurato e compatibile con S3 trasporta le release qualificate tra un builder e un controller. L'indice viene pubblicato dopo l'arrivo di tutti i byte. I writer attuali indirizzano ciascun payload tramite SHA-256 ed eseguono il commit di un indice in formato 2 utilizzando una PUT S3 condizionale. Publisher concorrenti con build diverse sotto lo stesso ID non possono sovrascrivere il payload vincente. Misurazioni concorrenti della stessa build vengono unite rispetto all'indice corrente. I reader verificano ogni payload e il manifest prima di installare la release.

Aggiorna i controller che pubblicano o scaricano da uno store condiviso prima di abilitare le scritture in formato 2. I reader attuali accettano anche il formato 1. Un indice legacy invariato rimane in formato 1. L'aggiornamento del suo contenuto o l'esecuzione di una riparazione pubblica uno snapshot verificato in formato 2. Le applicazioni già installate utilizzano la propria selezione locale. L'endpoint S3 deve supportare le PUT condizionali e gli ETag forti.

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

**Releases → Crea una release** offre **Pubblica la build verificata nello store condiviso** quando il controller annuncia una destinazione configurata. Entrambi i client inviano lo stesso job. La pubblicazione inizia dopo il superamento di tutti i gate e la compilazione degli artefatti richiesti. La ricevuta finale include lo SHA-256 dell'indice. Se un controller perde la risposta, ispeziona il job e usa `release push <id>` per riconciliare la build completata. Un builder isolato può comunque eseguire una build in primo piano e pubblicare la propria directory verificata con `release push` da una macchina configurata.

**Releases → Deploy** e la finestra di dialogo della release dello stack accettano una selezione dal catalogo o un ID release esatto. Il controllo iniziale è in sola lettura. **Recupera e verifica** trasferisce una release mancante nel catalogo del controller e ripete l'ammissione del target. La preparazione effettua anche lo staging degli archivi installati per uno stack locale. Gli operatori su stack diversi che richiedono la stessa release mancante condividono il download. Una directory locale incompleta rimane intatta per le verifiche. Un comando esplicito `stack start --release` può effettuare il recupero direttamente dallo store configurato. La ripresa automatica utilizza la selezione installata.

Durante un avvio, la CLI interattiva e Console mostrano l'evoluzione delle osservazioni di nodi e applicazioni per il progetto, lo stack e la release selezionati. La finestra di dialogo può aprire lo stack mentre l'esecuzione prosegue. Un trasferimento completato o un feed di avanzamento non disponibile non conclude l'avvio. Dopo la distribuzione, ispeziona le ricevute di avvio e la readiness delle applicazioni. Il rollback utilizza la release verificata precedente attraverso le stesse operazioni di ammissione e avvio. Verifica la compatibilità del database e conserva un punto di ripristino specifico per lo stack quando una migrazione modifica i dati persistenti.

Gli slot di build e i lease di distribuzione proteggono risorse differenti. Su nodi disgiunti, i progetti eseguono il deploy in modo indipendente. I deploy immutabili attendono fino a cinque minuti un writer identificato su un nodo condiviso. Imposta `settings.deploymentLeaseWaitSeconds` da 0 a 1800 nella dichiarazione dello stack. Il valore zero segnala immediatamente la contesa. `stack progress` e la vista di deploy in Console mostrano il nodo occupato e lo stack che lo detiene. Gli altri nodi acquisiti vengono rilasciati durante l'attesa. Un nuovo controllo di ammissione precede la prima mutazione dopo la contesa. Un comando remoto irrisolto richiede un'ispezione. Tutti i nodi di destinazione devono essere raggiungibili per acquisire i rispettivi lease per un deploy immutabile.

La progettazione del control plane descrive i confini di proprietà e gli scenari di guasto per gli host condivisi. [Audit e progettazione della distribuzione multi-progetto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Ispezionare la provenienza delle migrazioni {#inspect-migration-provenance}

Un artefatto applicativo registra il pacchetto Git proprietario in
`artifacts[].packageSource`. La mappa `migrations` identifica i file di
migrazione tracciati; `migrationPrograms` identifica i moduli di ingresso
dichiarati esplicitamente, inclusi i registry i cui nomi file non contengono
`migrations`.

Ogni voce dichiarata registra il percorso sorgente, il blob Git e lo SHA-256,
oltre al percorso compilato e allo SHA-256 provenienti dalla closure
effettivamente impacchettata. Il builder utilizza la stessa proprietà del
database e gli stessi override di stack della distribuzione. Con `--for <stack>`,
registra le dichiarazioni di quello stack. Senza uno stack selezionato, combina
gli stack configurati e rifiuta i binding in conflitto. Verifica i file fisici
e i byte sorgente committati senza valutare il codice dell'applicazione o delle
migrazioni.

La provenienza dei programmi non dimostra quali migrazioni siano state eseguite
in un database, né inventaria ogni file sorgente importato. Un registry può
cambiare quando si aggiunge una migrazione; la sua impronta è separata dalla
mappa immutabile dei file di migrazione. Il runner condiviso Kysera rimane
responsabile del confronto tra i corpi delle migrazioni applicate e la
cronologia del database. Le applicazioni importate conservano i record del
produttore. Record mancanti in un artefatto più vecchio indicano
**sconosciuto**, e una mappa vuota dei file di migrazione non dimostra
l'assenza di programmi di migrazione.

### Ispezionare un archivio senza eseguirlo {#inspect-an-archive-without-running-it}

Usa il punto di ingresso pubblico `@omnitron-dev/omnitron/release-archive`
quando gli strumenti devono ispezionare offline moduli compilati, binari nativi
o asset statici:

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
consumer, il produttore e il target originali, la closure verificata, nonché la
dimensione e lo SHA-256 di ciascun file richiesto. Lo store predefinito può
essere sovrascritto con `releasesRoot`.

L'ispezione riutilizza il caricamento della release, l'estrazione limitata e la
verifica completa della closure. Accetta un target diverso dalla macchina di
ispezione e non importa mai codice applicativo, non avvia un owner né registra
un'installazione. I file richiesti devono essere membri regolari fisici.
L'hashing viene eseguito in streaming; `includeContents` abilita l'inclusione
di al massimo 4 MiB per file e 16 MiB per richiesta. Possono essere richiesti
fino a 64 file, oltre al punto di avvio. Le copie temporanee private vengono
rimosse sia in caso di successo sia in caso di errore. Continuano ad
applicarsi i limiti di risorse del verificatore full-tree esistente.

Ciò dimostra l'integrità rispetto al manifest attendibile, non l'autorizzazione
al deploy, il superamento dei gate di release, il comportamento
dell'applicazione o la sicurezza delle migrazioni. Un archivio legacy privo di
un avvio compilato, di una closure o di un target registrati viene rifiutato. Il
loader condiviso verifica tutti gli archivi nella release selezionata, quindi
anche un artefatto fratello assente o corrotto impedisce l'ispezione.

### Corrispondenza con il target di esecuzione {#match-the-execution-target}

Un archivio applicativo verificato contiene il proprio codice compilato, le dipendenze di produzione,
i pacchetti opzionali installati e le dipendenze peer risolte. Compilalo con il sistema operativo,
l'architettura, il binario Node e la libc di destinazione. `omnitron release show <release>` e
**Releases → Built with** mostrano il target. I manifest più vecchi mostrano *Target not
recorded*. L'output JSON include anche il digest dell'eseguibile Node.

L'applicazione possiede il proprio SDK completo e il proprio adattatore di bootstrap. L'installazione
locale e quella remota preservano lo stesso grafo delle dipendenze archiviato: i byte dei pacchetti,
i peer, le dipendenze opzionali e le identità dei moduli restano quelli ammessi dalla build.
Un owner aggiornato in modo indipendente fornisce la supervisione dei processi e l'eseguibile Node
esatto; non sostituisce i pacchetti Titan o Omnitron dell'applicazione.
Il commit dell'SDK dell'applicazione e il commit dell'owner sono identità distinte e possono differire.

Entrambi i percorsi utilizzano la stessa estrazione delimitata dell'archivio e la stessa verifica della chiusura.
Prima dell'esecuzione, verificano il digest e la dimensione dell'archivio, il punto di avvio compilato,
il grafo dei pacchetti privati, il payload completo, il target e le opzioni Node consentite. La distribuzione
verificata viene eseguita offline, senza installare dipendenze né ricollegare il grafo.
Una mancata corrispondenza rifiuta l'operazione indicandone la causa; ricompila per il target richiesto
o correggi l'input dichiarato invece di modificare un archivio installato.

L'ammissione remota e la distribuzione verificata utilizzano la stessa sonda nativa autenticata dell'owner.
Verifica il supervisore registrato, il processo attivo, il runtime sigillato e il protocollo privato
di esecuzione residente Netron 1. La sonda rileva il target tramite l'eseguibile Node effettivo dell'owner,
indipendentemente dal controller e dalla shell di login SSH. L'ammissione confronta piattaforma, architettura,
versione di Node, ABI nativa, SHA-256 dell'eseguibile e libc rispetto al produttore di ciascun artefatto.
Una corrispondenza del commit del framework non può sostituire questa prova; commit del framework diversi sono validi.

Il backend ricevente fornisce l'estrattore dal proprio runtime attestato; l'owner
fornisce il binding di esecuzione. L'ID dell'owner, il PID e l'epoca del controller vengono
controllati prima della distribuzione, della registrazione e dell'avvio.
Un protocollo sconosciuto, un demone accoppiato o una concessione modificata rifiutano l'operazione.
Questi controlli preservano i requisiti esistenti di ruolo e di fencing del destinatario;
non costituiscono una transazione tra nodi. Un owner più vecchio può eseguire l'SDK compatibile
della propria applicazione senza rivendicare funzionalità più recenti per le ricevute di avvio.

L'impostazione opzionale `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corrispondere al
valore registrato nell'archivio. Percorsi di moduli aggiuntivi, loader e preload non possono
essere attestati. Dopo l'avvio, l'owner verifica l'entry point dell'applicazione, il runtime e
l'albero dei file installato. La ricevuta di avvio consente alla CLI e alla Console di distinguere
la cronologia delle distribuzioni dalla release che un processo sta effettivamente eseguendo.

### Interpretare un avvio remoto dopo una risposta persa {#remote-start-evidence}

Una connessione interrotta lascia aperte due domande distinte. Il nodo ricevente ha avviato l'applicazione? Il controller può confermare quale release è in esecuzione? Controlla la ricevuta di avvio del ricevente, il numero di applicazioni online e lo stato di salute dell'applicazione prima di ripetere un avvio.

Il controller può leggere la diagnostica con ambito del ricevente dopo la perdita di una risposta SSH. Distingue tra un risultato in sospeso, un timeout, una connessione al demone persa e una configurazione modificata. Un avvio parziale può includere il numero di applicazioni online. L'output CLI grezzo rimane sul nodo ricevente.

Il provisioning può attendere fino a due minuti quando gli unici controlli non ancora completati sono le prime sonde di integrità Docker. Verifica le stesse identità dei container e il risultato completo del provisioning prima dell'installazione dell'applicazione.

### Eseguire il pin di uno stack locale {#pin-a-local-stack}

Uno stack locale può mantenere il codice dell'applicazione separato dal checkout dello sviluppatore.
La release selezionata identifica l'archivio e il manifest utilizzati per gli avvii futuri.
La configurazione del progetto registrato continua a fornire le directory di lavoro,
l'ambiente, le posizioni dei dati e l'infrastruttura. Uno stack che non ha mai selezionato
una release continua ad avviarsi dal proprio albero di lavoro.

L'ammissione confronta gli input sorgente della configurazione con il commit della release.
Gli import relativi possono raggiungere configurazioni sorelle o file condivisi ovunque nello
stesso repository; tali file e le directory di configurazione distribuite partecipano
al controllo. Sia un collegamento simbolico utilizzato sia la sua destinazione risolta partecipano:
modificare solo il collegamento non può selezionare silenziosamente un'altra configurazione con byte
attuali identici. Ogni collegamento utilizzato deve essere tracciato, inclusi i collegamenti nei percorsi delle directory;
la sua destinazione risolta deve rimanere all'interno dello stesso repository e non può essere un input
sorgente ignorato. Le stesse regole coprono i collegamenti utilizzati dai file di configurazione distribuiti.
Collegamenti non tracciati o che escono dal repository, destinazioni ignorate, codice importato al di fuori del repository
e sorgenti all'interno di un sottomodulo Git privo di un proprio binding verificato causano il rifiuto dell'ammissione.

Un errore nell'inventario degli input arresta la preparazione; non riduce silenziosamente l'insieme dei
file controllati. I normali file di runtime ignorati, come i segreti locali della macchina letti
esplicitamente dalla configurazione, restano input di runtime i cui byte non vengono verificati
rispetto al commit della release. Questa eccezione non rende ammissibili il codice importato ignorato o
la destinazione ignorata di un symlink utilizzato. Una ricevuta sorgente non attesta ogni
file o servizio esterno che il codice di configurazione attendibile può leggere.

1. Compila la release del progetto per il target di esecuzione locale. Ogni applicazione
   necessita di un entry pacchettizzato e di un grafo completo delle dipendenze di produzione. Le app
   bootstrap devono risolvere il proprio adattatore Titan e Omnitron compatibile. Per impostazione predefinita,
   il bootstrap pacchettizzato è `dist/bootstrap.js`. Imposta `releaseEntry` dell'app
   per selezionare un diverso file JavaScript compilato all'interno del suo pacchetto.
2. Esegui `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparazione verifica gli archivi e li prepara in una directory privata.
   Può essere eseguita mentre lo stack serve traffico. Una preparazione riuscita può
   riportare `prepared: true`, `ok: false`, `state: "requires-stop"`. I file
   sono pronti, ma le applicazioni attive utilizzano ancora il codice precedente.
   Per uno stack locale gestito da un owner indipendente, `declarations: "refresh-required"`
   indica che il controller necessita delle dichiarazioni di questo specifico candidato prima
   di poter esaminare la preservazione. Un amministratore esegue
   `omnitron topology refresh <project> <stack> --release <release>` mentre il
   deployment attuale è in servizio. Esamina eventuali errori di acquisizione per singola applicazione.
   Controlla nuovamente l'ammissione ed esegui `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` per esaminare le risorse effettive prima di
   pianificare l'arresto. Un posizionamento che richiede un arresto continua a segnalare tale stato.
3. Registra la selezione attuale da `omnitron --json stack status <project> <stack>`
   e concorda una finestra di manutenzione dell'applicazione. Per mantenere in esecuzione i database e gli altri
   container dello stack, esamina
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi
   esegui la stessa modalità con `--review <digest>`. Questo arresta le applicazioni,
   disabilita il ripristino automatico e preserva la titolarità dell'infrastruttura e la
   release selezionata. Conferma ogni ricevuta di arresto prima di procedere. Ometti
   `--keep-infrastructure` solo quando il piano esaminato include la rimozione dei container.
   Mantieni disponibile la release precedente o l'albero di lavoro per il ripristino.
4. Esegui `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilità dell'applicazione e i controlli di integrità specifici della sorgente. Un successivo avvio
   semplice, incluso il ripristino del controller, seleziona lo stesso manifest. I ricaricamenti
   del progetto preservano la voce fisica della release.

Il controller memorizza l'ID selezionato e lo SHA-256 del manifest in SQLite. L'owner
mantiene le applicazioni isolate (fenced) mentre le loro definizioni cambiano. Se l'owner perde
una conferma durante il passaggio, ispeziona lo stack prima di emettere un avvio esplicito
per completare l'operazione. Contenuti della release modificati o mancanti bloccano l'avvio.

Prima di testare il ripristino da crash del controller, verifica che
`execution.recovery.status` sia `ready` per la nuova generazione. L'arresto o
l'avvio di un'applicazione invalida il certificato precedente. Un crash prima
del certificato successivo lascia l'owner residente a servire le proprie applicazioni e
il supervisore in attesa di riconciliazione. Consulta [Ripristino dopo un crash
del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Per eseguire il rollback, conferma che le applicazioni interessate siano state arrestate ed esegui lo stesso
comando di avvio con l'ID della release precedente. Se la sorgente originale era l'albero
di lavoro, utilizza `omnitron stack start <project> <stack> --working-tree`.
La scelta influisce sui riavvii successivi. Le migrazioni del database, le scritture esterne e
gli eventi arrivati durante l'inattività richiedono un proprio piano di compatibilità e ripristino.
Un rollback del codice non ripristina tali dati.

Un pin locale richiede un execution owner indipendente connesso su macOS o Linux
e il digest dell'eseguibile Node registrato in fase di build. Un'allocazione gestita da un altro controller
riceve la propria release da quel controller. Un gateway locale che serve una directory statica
mutabile dell'albero di lavoro non può utilizzare questa selezione di release. Un'applicazione
che si basa su uno script o un symlink esterno all'archivio deve pacchettizzare tale dipendenza
prima di poter essere fissata.

### Modificare le applicazioni di uno stack locale {#changing-a-local-stacks-applications}

Usa la stessa preparazione della release, lo stop revisionato e l'avvio esplicito quando uno stack locale aggiunge o rimuove applicazioni. Uno stack di sviluppo non vincolato utilizza lo stesso contratto dell'owner con la propria configurazione registrata. L'owner deve annunciare `stoppedStackReconciliation@1`. Il comando CLI `stack prepare-release` e l'ammissione delle release nella Console mostrano quali registrazioni mantenute verranno dismesse. Un owner meno recente segnala l'aggiornamento dell'owner richiesto prima che la release selezionata venga modificata.

1. Conserva la configurazione precedente, la release e il piano di ripristino dei dati. Prepara la nuova configurazione e la nuova release, inclusi gli archivi completi dei producer per eventuali applicazioni importate. L'hash dello script di un worker condiviso da solo non vincola l'SDK che importa.
2. Revisiona e completa lo stop dell'**intero vecchio stack**. Il suo inventario mantenuto include le applicazioni già rimosse dalla configurazione di destinazione. Usa `--keep-infrastructure` quando i suoi database e gli altri container devono rimanere attivi.
3. Avvia esplicitamente la nuova release. L'owner verifica le generazioni esatte arrestate, elimina i watch sui sorgenti obsoleti, aggiorna le definizioni mantenute e dismette le registrazioni esterne al grafo di destinazione. Ammette quindi il normale avvio ordinato per dipendenze. I log, gli artefatti e l'infrastruttura vengono preservati.
4. Verifica la release osservata e lo stato di salute di ciascuna applicazione. Dopo un'interruzione del controller, ispeziona lo stato effettivo dell'owner e riprova esplicitamente l'avvio selezionato. Il ripristino a freddo legge la stessa selezione SQLite. L'avvio iniziale e la ripresa automatica non rimuovono mai autonomamente le applicazioni mantenute.

Per eseguire il rollback, arresta lo stack corrente, ripristina la configurazione precedente e seleziona esplicitamente la sua release precedente. Le registrazioni dismesse in precedenza vengono ricreate a partire da quegli artefatti sigillati originali. Un piano obsoleto, l'uscita non confermata di un processo, un'operazione incompleta o una scrittura durevole fallita blocca la transizione; non viene considerata una rimozione riuscita.

Uno stack di sviluppo separato può quindi fornire l'HMR mentre uno stack di servizi condivisi mantiene il proprio grafo di producer sigillato. La suddivisione di uno stack misto esistente richiede comunque uno stop revisionato di tutte le applicazioni appartenenti a quel vecchio stack. Ciò non fornisce uno stop persistente pubblico né una selezione dei sorgenti per singola applicazione, e non rende sicuro il cambio dell'intero stack senza revisionare i servizi condivisi interessati.

### Modalità di sviluppo e release selezionata {#development-mode-and-a-selected-release}

Uno stack locale può eseguire il proprio working tree registrato oppure una release selezionata. Un host locale, un checkout del progetto usato come `cwd` e `watch: true` non implicano che il codice in esecuzione provenga da quel checkout. Ispeziona l'identità della release osservata e l'entry point di ciascuna applicazione. Un server web statico pacchettizzato non esegue Vite né fornisce HMR; modificare il checkout non può aggiornare quel server.

L'attuale selezione persistente si applica all'**intero stack**. `stack start --working-tree` modifica gli avvii successivi per tutte le sue applicazioni e richiede uno stop revisionato di quello stack. `project reread` preserva la release selezionata. Attualmente non esiste un'opzione durevole per singola applicazione tra codice del working tree e codice della release. Non sostituire un payload installato né ridefinire privatamente una voce dell'owner per simularne una: ciò aggira la selezione e può andare perso al ripristino.

Una transizione affidabile per singola applicazione richiede la stessa selezione persistente dei sorgenti nelle fasi di avvio, rilettura e diagnostica, insieme a una transizione dell'owner delimitata alle applicazioni selezionate. Deve preservare le altre identità di processo, sopravvivere a un'interruzione del controller e mantenere il sorgente precedente per il rollback. Finché tale contratto non sarà implementato e qualificato, uno stack contenente servizi scientifici o di produzione condivisi non deve essere commutato in modalità di sviluppo come soluzione per il frontend.

### Usare un'applicazione di un altro progetto {#use-an-application-from-another-project}

Un consumer può vincolare un'applicazione da una release producer compilata in modo indipendente. La release producer deve già esistere nel release store del controller. Ottieni il suo ID e il `manifestSha256` esatto con `omnitron --json release show <release-id>`; la Console mostra lo stesso digest in **Releases → Built with → Manifest SHA-256**. Registra entrambi i valori nella configurazione del consumer:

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

Compila il consumer tramite il normale comando `omnitron release build`. Questo verifica i gate del producer, la dimensione e il digest dell'archivio, l'entry congelato, la sorgente del pacchetto e il target di esecuzione. Un vecchio archivio privo di tali record non può essere importato. Un alias del consumer modifica il nome dell'applicazione nel proprio stack; non ricompila l'archivio né sostituisce l'SDK del producer. Il consumer trasporta i byte esatti del manifest del producer e il relativo archivio, quindi rimane autonomo anche se la release standalone del producer viene successivamente rimossa dallo store. Le importazioni annidate preservano ogni riferimento al producer e i relativi risultati indipendenti dei gate.

In **Releases → Artifacts**, espandi la sorgente di un'applicazione per visualizzare il repository e il commit del producer, il commit dell'SDK, il target e la catena di manifest. L'output testuale e JSON della CLI mostrano la stessa origine per singola applicazione. I campi sorgente di primo livello del consumer continuano a descrivere la propria build. Questi sono input di build registrati; le osservazioni correnti di avvio rimangono in **Deployment state**.

Le applicazioni importate utilizzano attualmente l'installazione verificata di release **locali**. Prepara e seleziona la release consumer come descritto sopra. L'eseguibile Node, l'ABI e la piattaforma del producer devono corrispondere all'execution owner locale, e il suo adapter e le sue dipendenze devono rimanere all'interno dell'archivio. La sua directory di lavoro predefinita è il pacchetto installato. Un `cwd` esplicito può indicare dati mutabili esterni, ma non deve reintrodurre codice di runtime o dipendenze da un checkout di sviluppo. Una voce `releaseFrom` non può inoltre sovrascrivere `bootstrap`, `script`, `releaseEntry`, `releaseRoot` né abilitare un watcher.

La preparazione verifica il codice senza eseguire il bootstrap del producer. I dettagli su prerequisiti e topologia rimangono sconosciuti finché la relativa dichiarazione non diventa disponibile attraverso il normale ciclo di vita dell'applicazione; un'importazione non risolta viene segnalata esplicitamente. Quando si sostituisce una release selezionata, i controlli delle migrazioni confrontano l'effettivo pacchetto producer e i suoi file di migrazione esistenti. Una provenienza precedente mancante o migrazioni applicate modificate bloccano l'aggiornamento.

Il deployment remoto di un'applicazione importata viene rifiutato prima del provisioning o delle modifiche alla registrazione. Richiede dichiarazioni di deployment acquisite dal producer e un owner remoto compatibile; un'importazione locale non conferisce tali capacità. Gli owner locali meno recenti possono eseguire il pacchetto verificato senza restituire alcuna ricevuta di avvio. La release selezionata e i file ispezionati rimangono prove utili, ma nessuno dei due viene presentato come identità confermata del processo corrente.

### Montare un artefatto di release in un servizio Docker locale {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` quando un servizio come un gateway necessita di file distribuiti all'interno dell'artefatto di un'applicazione. Ad esempio, un gateway può servire la directory `dist/public` di un'applicazione vincolata denominata `web`:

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

Prima di avviare lo stack, prepara e seleziona la release consumer. Omnitron verifica il payload installato e monta la sua directory in sola lettura in `target`. La diagnostica dello stack nella CLI e nella Console indica l'applicazione, il servizio e il target ancora in attesa di selezione. La topologia può mostrare il servizio dichiarato prima che il relativo artefatto venga installato.

### Leggere l'origine dell'applicazione in esecuzione {#read-the-executing-applications-origin}

Un'applicazione pacchettizzata può utilizzare l'entry point pubblico `@omnitron-dev/omnitron/runtime` per associare il proprio output durevole ai byte ammessi per il suo avvio. Il normale bootstrap di Omnitron fornisce `RUNTIME_CONTEXT` tramite l'iniezione delle dipendenze di Titan prima dell'inizializzazione dei provider eager. Ciò non aggiunge alcuna dipendenza da Omnitron a Titan stesso.

`InstalledRuntimeContext` ha due stati espliciti:

| Stato | Significato | Comportamento dell'applicazione |
| --- | --- | --- |
| `verified` | L'entry compilato, il payload installato, il binding dell'SDK, l'eseguibile Node e le opzioni consentite corrispondono alla ricevuta di installazione privata. | Registra l'identità del producer e del consumer insieme al nuovo output. |
| `unavailable` | L'ambiente di sviluppo o un'installazione legacy non dispone di un contratto di origine compatibile. | Segnala una provenienza sconosciuta o rifiuta un'operazione che la richiede. |

Metadati malformati, un payload modificato o un runtime non corrispondente generano un'eccezione `RuntimeOriginVerificationError`. Questi errori non diventano mai un contesto non disponibile. I processi figli di bootstrap verificati devono caricare i moduli compilati dalla stessa installazione controllata. Lo sviluppo su working tree mantiene il proprio percorso di caricamento ordinario.

Il contesto verificato contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Gli artefatti importati mantengono la release, il manifest, l'archivio, il commit del progetto e il commit dell'SDK del producer originale. Il consumer registra separatamente la release selezionata e l'alias dell'applicazione. La preparazione locale e la generazione della ricevuta remota utilizzano la stessa mappatura di origine. Quando un owner compatibile verifica un binding del consumer, la CLI e la Console raggruppano le sue applicazioni sotto quella release selezionata e mantengono ciascun producer originale nelle prove espanse. Producer diversi all'interno di una stessa release consumer non vengono quindi scambiati per deployment in conflitto. Prove del consumer mancanti o malformate non diventano mai una selezione confermata; le ricevute di avvio legacy mantengono il loro significato originale.
Le importazioni remote restano soggette alle restrizioni di deployment descritte sopra.

`ownerAttestation` è esplicitamente `null`: la verifica del payload all'avvio non è una ricevuta di avvio dell'owner del processo né una verifica continua della memoria in esecuzione. Un owner meno recente può eseguire l'applicazione mentre la sua identità di avvio rimane non segnalata. L'SDK dell'applicazione non può aggiungere capacità dell'owner non supportate.

Per uno script compilato standalone, chiama `verifyInstalledRuntime(new URL(import.meta.url))` prima di iniziare il lavoro. Questo verifica l'effettivo entry dello script; variabili d'ambiente, il Git HEAD di un checkout dei sorgenti e la versione di un pacchetto non sono sostituti validi. I DTO del browser possono utilizzare `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` da `@omnitron-dev/omnitron/runtime/identity` senza importare API di filesystem o di processo. Il parsing convalida i sei campi di identità; non ammette un artefatto né dimostra che un chiamante abbia fornito metadati veritieri.

Per un data collector, esegui il commit di una sessione di ingestione con questo contesto prima di aprire uno stream esterno e preserva l'identità di tale sessione nell'elaborazione a valle. Non rietichettare le righe storiche o i messaggi di un altro producer con il runtime dell'aggregatore corrente. Mantieni esplicita l'assenza di prove storiche.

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

## Compilazione e ispezione {#build-and-inspect}

Registra il progetto ed esegui il commit del relativo file `pnpm-lock.yaml`. Il commit del progetto selezionato determina il modo in cui il controller ottiene il framework.

- **Registry di pacchetti.** Dichiara `@omnitron-dev/omnitron` in un importer del workspace.
  Il controller risolve la configurazione del registry del progetto, confronta gli archivi
  originali con i digest SHA-512 del lockfile, verifica il relativo commit sorgente
  comune e controlla i file dei pacchetti installati. Un checkout affiancato di Omnitron
  non è necessario. Gli archivi devono contenere un `gitHead` completo; i pacchetti più vecchi privi
  di tale evidenza non possono attestare il proprio commit del framework. Le credenziali del registry
  appartengono alla configurazione del package manager, non al manifest della release.
- **Archivi del framework sotto controllo di versione.** Un workspace può fissare tarball locali del framework
  in Git. Specifica il commit sorgente esatto con `--omni-commit <sha>`.
  Il builder della release compila in modo indipendente quel commit dalla sorgente selezionata,
  confronta i contenuti del pacchetto con gli archivi, controlla i relativi digest SHA-512 nel lockfile
  e verifica i file dei pacchetti installati. Non sono obbligatori né un provider di hosting né il nome
  di un branch. Un manifest scritto dal progetto consumatore non può attestare da solo
  l'origine del pacchetto.
- **Checkout collegato.** Per lo sviluppo del framework, punta i collegamenti del workspace a un
  singolo checkout di Omnitron. Il controller compila i pacchetti collegati dal proprio
  clone pulito. Mescolare pacchetti del framework collegati e da registry fa fallire la build.

### Leggere il risultato della build {#read-the-build-result}

Un manifest conservato indica che il packaging è terminato; non significa che la release abbia superato
i propri controlli. CLI e Console interpretano gli stessi esiti registrati per gate e artefatti.
`release build` termina con codice **0** solo quando tutti i controlli registrati sono stati superati e nessun artefatto
è fallito, **1** in caso di controllo o artefatto fallito e **2** quando i controlli sono assenti o
incompleti (inclusi `--skip-gates`, timeout e controlli terminati forzatamente). Un fallimento ha
la precedenza sui controlli incompleti. I segnali e le eccezioni di build precedenti mantengono
i rispettivi codici di uscita diversi da zero ordinari.

Console contrassegna una build non riuscita come fallita, mostra il motivo specifico legato al gate o
all'artefatto e conserva l'ID della release, il manifest, i log e i singoli risultati
per la diagnostica. Il superamento dei controlli di build non autorizza il deployment: l'ammissione di destinazione,
sorgente, runtime, ruolo e ciclo di vita viene comunque eseguita al momento della selezione della release.

### Scegliere una sorgente SDK {#choose-an-sdk-source}

La posizione del repository e l'attendibilità sono aspetti distinti. Omnitron utilizza Git anziché
le API di un provider di hosting per ispezionare la cronologia dei sorgenti. GitHub, GitLab, server
privati, mirror e repository locali utilizzano lo stesso contratto. Il repository del pacchetto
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
La configurazione viene letta dal commit del progetto selezionato. La selezione segue un ordine
preciso: una sovrascrittura della build, `omnitron.framework` sotto controllo di versione e quindi i metadati
del repository del pacchetto del framework fissato nel lockfile. I pacchetti legacy privi di metadati del repository
utilizzano il repository dichiarato dal pacchetto builder. Lo sviluppo collegato utilizza
il relativo checkout collegato, a meno che non venga selezionata una sorgente esplicita. Una configurazione esplicita non valida
fallisce invece di selezionare silenziosamente un'altra sorgente.

Una sovrascrittura intenzionale per singola build sostituisce tale selezione:

Tramite Console o RPC, la selezione di un altro repository SDK o la fornitura di qualsiasi
sovrascrittura non vuota dell'ambiente richiede una sessione amministratore attiva e un
intento di audit durevole prima dell'avvio della build. Gli script sorgente e le impostazioni dell'ambiente
per Git, package manager o interpreti possono eseguire codice con l'utente del sistema operativo
del controller. L'audit registra i nomi delle variabili d'ambiente, mai i loro
valori. Un oggetto ambiente vuoto non costituisce una sovrascrittura.
Gli operatori possono comunque compilare i progetti registrati utilizzando le impostazioni di sorgente sotto controllo di versione
e l'ambiente esistente del controller. La CLI locale opera con l'accesso esistente dell'utente
del sistema operativo che la invoca; la validazione dell'ambiente continua ad applicarsi.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Le integrazioni e i moduli del browser possono validare la stessa richiesta con la funzione pura
`parseFrameworkSource` da `@omnitron-dev/omnitron/release-source`.
Restituisce il contratto `FrameworkSource` e rifiuta campi sconosciuti, riferimenti ambigui
e credenziali; non recupera codice né concede l'autorizzazione alla build.

La finestra di dialogo di build di Console espone le stesse opzioni sotto **Sorgente SDK**. Le build
ordinarie non richiedono campi aggiuntivi. CLI e Console mostrano il repository selezionato, il ref
e il commit esatto nell'avanzamento della build. Le sovrascritture vengono registrate insieme alla richiesta di build e
il manifest risultante conserva il repository risolto, il commit esatto e qualsiasi
ref richiesto. Console disabilita le sovrascritture senza un accesso amministratore attivo o
quando un controller meno recente non segnala il supporto; tali controller mantengono il proprio
comportamento precedente di selezione della sorgente.
Le credenziali devono restare nell'agente SSH o nel credential helper di Git; gli URL contenenti
password o token HTTP vengono rifiutati prima di registrare la richiesta.

I download dal registry utilizzano la configurazione, l'autenticazione e il client HTTP di pnpm.
Il workspace pulito selezionato fornisce `pnpm-workspace.yaml` e `.npmrc`; la configurazione
utente fornisce le credenziali, inclusi i comandi `tokenHelper` riservati all'utente.
I registry per scope, le opzioni TLS e il proxy seguono la stessa precedenza dell'installazione
frozen. La verifica del download non esegue mai hook del ciclo di vita dei pacchetti o `.pnpmfile`.
I byte compressi originali devono corrispondere allo SHA-512 sotto controllo di versione prima che il loro
contenuto possa attestare l'identità del pacchetto.

Esegui il controller in un ambiente ordinario senza reindirizzamenti di repository o oggetti Git
come `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verifica dei sorgenti rifiuta
queste sovrascritture perché possono alterare il repository ispezionato. L'esecutore
della release eredita le chiavi dell'ambiente circostante. Una richiesta interna al registry
che richiede la rimozione di una chiave viene rifiutata prima di avviare un worker; un ambiente
parziale non viene trattato come un ambiente di processo isolato. I credential helper di Git
e la configurazione SSH restano disponibili.

### Compilare da sorgenti locali {#build-from-local-sources}

Il checkout Git locale del progetto registrato fornisce il commit selezionato; non è necessario
che un servizio di hosting del progetto sia raggiungibile per clonare tali input locali.
Utilizza esplicitamente un repository SDK locale quando il relativo commit è disponibile solo sulla
macchina di build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Il builder crea comunque cloni puliti, esegue l'installazione frozen e i gate
dichiarati, e verifica il contenuto degli archivi. Sono necessarie dipendenze già preparate o un registry
accessibile; scegliere Git locale non rende disponibili i pacchetti mancanti.
Per una build completamente offline, prepara prima tali dipendenze ed eventuali fixture dei gate.

La pubblicazione dei sorgenti è un'osservazione distinta effettuata in fase di build. Un repository locale
può essere un input di build valido senza essere pubblicato in remoto. Un errore di rete
o una cronologia non disponibile risulta **non verificato**, non è la prova che un commit non sia
pubblicato. I soli branch remote-tracking in cache non attestano la pubblicazione.
La policy `release.requireOnRemote` dello stack stabilisce se per il deployment sia necessaria la pubblicazione
remota confermata. Quando è omessa o impostata su `false`, la pubblicazione non è
un prerequisito; una release deve comunque soddisfare ogni altro requisito.
Un valore esplicito `true` rimane vincolante, anche per i producer importati. Le sovrascritture
della sorgente non saltano i gate, i controlli di checksum né tale policy. Questi stati non indicano mai dove un'applicazione
è in esecuzione. L'uso offline richiede inoltre che i sorgenti selezionati, le dipendenze
e i gate dichiarati siano disponibili in quell'ambiente.

In Console, **Release → Compilato con** e il comando CLI `omnitron release show`
identificano la sorgente del framework e il numero di pacchetti. Usa `--json` nella CLI per
ispezionare le versioni npm registrate e i digest di integrità. Su uno stack remoto, una
release da registry richiede un execution owner verificato e un target Node compatibile.
Il relativo SDK applicativo rimane l'esatto grafo impacchettato identificato dal producer;
non deve necessariamente condividere il commit SDK dell'owner. Il solo aggiornamento del backend può
lasciare un owner precedente responsabile delle applicazioni.

L'ammissione della release ottiene l'evidenza nativa tramite le stesse credenziali SSH registrate,
la verifica dell'host e l'endpoint Netron privato utilizzati dall'installazione. Non
deduce la compatibilità dalla versione pubblica del daemon né richiede che un'applicazione
utilizzi l'SDK del controller. L'attuale sonda remota per il managed-owner
supporta le installazioni Linux systemd; l'installazione locale verifica l'owner
residente e l'eseguibile nativo sull'host locale. Una modifica dell'owner o dell'autorizzazione
del controller invalida la prova. Un owner non disponibile, un target incompleto o un daemon
accoppiato provocano un rifiuto prima di qualsiasi migrazione o riavvio dell'applicazione. Risolvi
la condizione segnalata e ripeti il controllo della release; modificare un timestamp di build non
stabilisce la compatibilità.

Fissa `--project-commit` per riprodurre una build. Per le sorgenti collegate,
`--omni-commit` seleziona una revisione. Per i pacchetti da registry verifica l'esatto
commit già fissato dai rispettivi archivi.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` include il bundle statico per l'ambiente gateway di quello stack.
Il deployment conserva le directory di build montate dai gateway in esecuzione e fermi,
inclusi i gateway più vecchi che montano direttamente una build. Un collegamento
`current-<project>-<stack>` mancante non identifica un'altra build: il mount
originale rimane protetto dalla pulizia di conservazione. Le schede del browser già aperte mantengono
l'accesso ai propri asset con hash del contenuto quando viene pubblicata una build più recente.

`--keep-source` conserva i clone di build dopo il completamento con successo. `--skip-gates` registra
i gate come non eseguiti; non produce una release verificata adatta a uno
stack che richiede tali gate.

Per eseguire i controlli esistenti del workspace come gate di release, dichiara i nomi dei relativi script
nel file `package.json` del workspace. Ad esempio, imposta
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` quando entrambi gli script
esistono. Ciascuno viene eseguito in ordine tramite `pnpm run`. Uno script fallito o interrotto
lascia ogni gate successivo contrassegnato come `not-run`. Usa una sola definizione di gate per workspace.
Un progetto che fornisce sia questo elenco sia `scripts/gates.mjs` non supera la validazione.

Leggi i risultati dei gate e l'elenco degli artefatti prima del deployment. Il manifest
descrive ciò che è stato compilato; l'audit trail del daemon descrive quale release
ha adottato uno stack.

## Comprendere cosa è compilato e ciò che è in esecuzione {#understand-what-is-built-and-what-is-running}

Un progetto possiede più stack. Una release è una build archiviata che può essere distribuita su diversi stack; compilarla o scaricarla non avvia alcuna applicazione. Mantieni separate queste osservazioni:

| Evidenza | Cosa stabilisce |
| --- | --- |
| Manifest della release | Commit sorgente, gate di build e artefatti pacchettizzati |
| Inventario attuale dello stack | Stato osservato dei processi, conteggio delle applicazioni e raggiungibilità dei nodi |
| Ultima distribuzione registrata | Il record di audit `stack.start` più recente per quello stack |
| Attestazione | Cosa hanno misurato le sonde, su quale stack e a che ora |
| Snapshot di pubblicazione Git | Il risultato registrato della pubblicazione dei sorgenti al momento della build; le nuove build interrogano l'origine dichiarata |

In Console, seleziona il progetto e apri **Releases**. **Deployment state** elenca i relativi stack, il posizionamento, il conteggio delle applicazioni in esecuzione/configurate e l'ultima distribuzione registrata. La stessa vista compare nei dettagli della release e dello stack. I collegamenti tra stack e release mettono in relazione queste viste. L'elenco degli artefatti conteggia l'archiviazione sul controller, entro il filtro del progetto selezionato. Non è un conteggio delle distribuzioni attive. **High host load** registra una media di carico a cinque minuti di un host di build superiore al numero di core della CPU al termine dei controlli; i risultati dei gate restano separati.

Ad esempio, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrivono due stack configurati con il solo stack remoto in esecuzione. Una release storica accanto a `test` non dimostra che quei processi utilizzino ancora quella build dopo aggiornamenti successivi. I process owner aggiornati segnalano ricevute di avvio verificate: l'ID della release, lo SHA-256 del manifest originale, lo SHA-256 dell'artefatto, l'ID di avvio e l'ora di verifica viaggiano insieme a ogni osservazione di processo. Console mostra **Launch release verified** solo quando ogni applicazione osservata in esecuzione dispone di prove di avvio complete e coerenti. Peer mancanti, owner legacy, manifest in conflitto e release miste rimangono espliciti. Una ricevuta identifica l'artefatto ammesso all'avvio; non ispeziona continuamente il codice già caricato in memoria. Non dedurre mai l'identità di avvio dall'ultimo record di audit, dal nome di una directory o da un marcatore della cache di build. Un nodo irraggiungibile o una richiesta di inventario non riuscita rimane sconosciuto, non arrestato o vuoto. Le ricevute di avvio si fidano del nodo, del relativo process owner e del filesystem locale; non sono attestazioni remote firmate contro un host compromesso o un altro processo con gli stessi privilegi dell'utente del sistema operativo.

L'owner segnala inoltre la `generation` corrente dell'applicazione, indipendentemente dal `launchId` della relativa ricevuta. Il lettore condiviso richiede che questi corrispondano quando l'owner fornisce una generazione. Questo copre thread worker, pool di processi e applicazioni solo-worker che non hanno un singolo PID principale; `pid: null` non significa che tale applicazione si sia arrestata. La sostituzione di un processo figlio invalida la ricevuta corrente. Per le applicazioni installate, la sostituzione automatica ripete la verifica originale dell'eseguibile e dell'ambiente del loader prima di avviare il nuovo processo. Una volta stabilizzata l'appartenenza, l'owner controlla nuovamente la release installata e conferma soltanto gli esatti processi figli del supervisor e i worker del pool attivi osservati durante tutto il controllo. Un file modificato, un'ammissione fallita, un worker mancante o un arresto concorrente mantiene il motivo esplicitamente **non segnalato**. Il normale riciclo dei worker può quindi riottenere una ricevuta verificata senza riavviare l'intera applicazione. Un ridimensionamento parzialmente completato può confermare i membri effettivi; la readiness e il numero di worker richiesto restano osservazioni separate.

Una generazione obsoleta o malformata non può essere recuperata da un PID positivo. Gli owner meno recenti privi di generazione mantengono la lettura basata sul PID; le applicazioni senza un PID principale rimangono **non segnalate** finché un owner aggiornato non può osservarne l'avvio. Un aggiornamento del solo backend non può inventare questa prova mancante. Per gli stack distribuiti, ogni replica fisica porta con sé la propria generazione e la propria ricevuta; una riga aggregata non sostituisce mai una replica non disponibile.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Questo comando di sola lettura utilizza lo stesso modello di Console. Il codice di uscita `0` significa che le osservazioni disponibili risolvono il report; `2` indica evidenze incomplete, inclusa una release corrente non segnalata o cronologia/inventario non disponibili; `1` indica un errore del comando. L'output JSON separa `inventory`, `history` e `runningRelease` per singolo stack. Il formato JSON meno recente di `list` e `show` mantiene `deployedOn` per compatibilità e ne identifica il significato con `deploymentEvidence: "audit-history"`.

Quando mancano le prove di avvio o un'installazione potrebbe essere cambiata, usa **Inspect installed files** sulla riga Deployment state dello stack oppure `--inspect-installed` nella CLI. Si tratta di un'operazione esplicita e di sola lettura disponibile per i viewer; non viene mai eseguita durante il polling dello stato e non riavvia mai le applicazioni. Il nodo vincola la lettura a osservazioni fresche dell'owner relative a processo, orario di avvio ed entry point, quindi calcola l'hash degli archivi conservati e del bootstrap corrente. Il controller confronta lo SHA-256 dell'archivio **e il numero di byte** con ogni manifest di progetto corrispondente.

Il risultato separa una release di base conservata dalle modifiche installate. Un bootstrap modificato o una diversa build del framework segnalata risulta **modificato**. Gli artefatti riutilizzati possono corrispondere a più release: tutti i candidati rimangono visibili come ambigui. Un bootstrap corrispondente costituisce solo un controllo parziale dell'installazione; altri file e la memoria caricata non sono stati verificati. Le osservazioni su disco non creano mai ricevute di avvio. Archivi mancanti, backend di nodo non supportati, build stamp non disponibili, errori del catalogo e modifiche avvenute durante l'ispezione rimangono espliciti, anziché produrre una falsa corrispondenza. L'output JSON aggiunge una raccolta `installed` separata senza modificare `runningRelease`; modifiche, ambiguità o ispezioni incomplete terminano anch'esse con codice di uscita `2`.

L'ispezione è limitata: una scansione per nodo, al massimo 32 handle di applicazione, otto archivi per installazione, 512 MiB per archivio e 2 GiB di input di archivi per nodo. I sottoprocessi per gli archivi hanno una scadenza di dieci secondi e un output limitato; il lavoro su disco del nodo ha una scadenza di 45 secondi. Uno stack ispeziona al massimo 16 nodi con quattro richieste concorrenti e segnala eventuali nodi esclusi dal budget temporale. Installazioni più grandi o sorgenti mancanti richiedono un'indagine di integrità separata. Nessun percorso di file, variabile d'ambiente o contenuto di archivio viene accettato dal viewer.

L'etichetta neutra **History: test** indica una distribuzione registrata. **Git: publication recorded** indica che il manifest ha registrato un risultato positivo della pubblicazione dei sorgenti. **Git: unpublished source** indica che ha registrato un risultato negativo, inclusa una sorgente esplicitamente locale. **Git: unverified** indica che il builder non è riuscito a stabilire la pubblicazione. Queste etichette descrivono evidenze sui sorgenti, non l'esecuzione su localhost, lo stato di caricamento sull'artifact store o la disponibilità attuale di un server Git.

Le nuove build interrogano i branch e i tag correnti dell'origine dichiarata. I soli riferimenti remoti in cache non possono stabilire la pubblicazione. I manifest più vecchi mantengono l'osservazione più debole sul tracking remoto effettuata dal rispettivo builder; aggiornare Console non rafforza né riscrive tali ricevute. Ricompila per ottenere la nuova osservazione. La policy di stack `requireOnRemote` esistente continua a valutare il risultato registrato in modo che un aggiornamento non invalidi silenziosamente le release fissate o i rollback.

Le configurazioni importate mantengono il proprio namespace di runtime. Lo stato della distribuzione collega quel namespace al progetto/stack canonico e seleziona il record più recente. Record in conflitto o timestamp non validi rimangono un'incertezza esplicita; non è necessaria alcuna registrazione aggiuntiva del progetto.

L'entry point browser-safe `@omnitron-dev/omnitron/release-reading` esporta `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` per altri client. Compone le API di stack e di audit esistenti senza effettuare provisioning, avvio, arresto o distribuzione di nulla.

## Identità delle dipendenze {#dependency-identity}

Per lo sviluppo locale con l'SDK, esegui `omnitron sdk init` per installare o aggiornare l'hook pnpm gestito. Gli override relativi `file:` e `link:` vengono risolti a partire dal workspace consumer nel profilo di sviluppo, incluse le dipendenze transitive. Usa `omnitron sdk registry` per i pacchetti pubblicati oppure `omnitron sdk vendored` per gli archivi committati.

Il bundle locale trasporta i pacchetti del workspace e gli override locali di archivi `file:`. Chiede a pnpm gli override effettivi, convalida il nome del pacchetto di ciascun archivio e ne registra la versione e lo SHA-256 in `BUNDLE.json`. La destinazione installa quegli stessi byte. Un archivio mancante o un archivio esterno al proprio workspace sorgente fa fallire la build invece di selezionare silenziosamente il pacchetto pubblicato. La copia viene verificata nuovamente prima che il bundle venga completato; la modifica di un archivio durante il packaging fa fallire la build. I contenuti dell'archivio, la configurazione di risoluzione e i lockfile partecipano anch'essi alla cache di build dell'applicazione, incluse le sostituzioni con la stessa versione.

Le dipendenze dirette e le dipendenze opzionali utilizzano lo stesso override dei consumer transitivi. Anche gli override di versione del registro vengono mantenuti. I binari specifici della piattaforma vengono installati sulla destinazione; un albero `node_modules` di macOS non viene mai copiato su Linux. Dopo aver pubblicato una dipendenza su npm, aggiorna la sua versione e il lockfile, rimuovi l'override dell'archivio locale e verifica un'installazione pulita prima della distribuzione.

### Verificare una dipendenza dal registro {#promoting-a-dependency-from-npm}

Per una release coordinata di Xec o Kysera, confronta ogni versione esatta con lo SHA-512 salvato dal publisher. Un caricamento accettato, un tag di distribuzione e un tarball scaricabile possono diventare visibili in momenti diversi. Scarica per nome del pacchetto e versione esatta da una cache pulita per interrogare lo stesso indice usato da un'installazione. Se questa lettura restituisce `ETARGET` dopo che npm ha accettato il caricamento, conserva la ricevuta originale e riprova la lettura man mano che l'indice del registro si aggiorna.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Confronta lo SHA-512 dei byte scaricati sia con l'integrità del registro sia con la ricevuta di preparazione. Una volta che l'intero batch corrisponde, aggiorna insieme i manifest e il lockfile. Mantieni qualsiasi eccezione alla durata minima di pubblicazione circoscritta a una versione esatta e verificata del pacchetto. Esegui due build da checkout puliti separati con lo stesso eseguibile Node, la stessa versione di pnpm e lo stesso target. Confronta il runtime, gli archivi dell'applicazione e gli asset statici, quindi testa l'ammissione degli archivi risultanti rispetto al runtime di destinazione. Le registrazioni delle release attive continuano a fare riferimento ai rispettivi digest originali.

### Seguire un trasferimento remoto {#following-a-remote-transfer}

Apri **Deployments** nel workspace del progetto oppure esegui `omnitron --json stack progress <project> [stack]`. Ogni avvio di stack remoto assegna un unico ID operazione al provisioning e alla consegna sui relativi nodi. Espandi **Transfer details** per copiare tale ID, il timestamp o la release selezionata. Due stack che condividono un host e un nome di applicazione hanno osservazioni separate. Il report più recente per ciascuno stack, nodo e applicazione viene conservato nella memoria del controller. Un controller precedente può fornire report privi di identità del workspace. Console mantiene tali report dietro un controllo esplicito. Usa **Audit** per gli avvii registrati e **Releases** per le prove su quale artefatto è stato caricato da un processo.

## Convalidare checkout sorgente collegati {#validate-linked-source-checkouts}

Le applicazioni di sviluppo possono condividere un checkout fratello di Omnitron. Il builder delle release riproduce quel layout relativo con cloni puliti di commit fissati. Il tooling dell'applicazione può utilizzare la stessa convalida tramite l'entry point esclusivamente Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Il planner rifiuta più radici sorgente esterne, target esterni al workspace e layout che fuoriescono dalla directory di build isolata. Il tooling deve inoltre verificare che i collegamenti installati e i manifest dei pacchetti esistano. Le dipendenze pubblicate non necessitano di alcun layout con checkout fratello. Non sostituire questa convalida con un conteggio consentito di collegamenti: l'aggiunta di un modulo del framework non cambia la riproducibilità di un layout.

## Verificare il sistema distribuito {#verify-the-deployed-system}

Un'attestazione registra ciò che le probe hanno misurato su una release in uno stack specifico.
Il solo successo della build non garantisce che l'applicazione distribuita funzioni.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara le probe proprie della release sul nodo dello stack e le esegue
sotto il relativo lease di distribuzione. Il progetto fornisce la propria implementazione delle probe.
Il daemon registra i risultati e la provenienza dei sorgenti delle probe.

Per inviare invece un risultato già raccolto:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Utilizza una sola modalità di input: `--on-node` oppure `--from`. Il daemon verifica la freschezza
dell'attestazione rispetto alla cronologia delle distribuzioni. Un fallimento registrato di una probe
rimane un fallimento; salvare il risultato non lo trasforma in un gate superato.

## Spostare una release tra macchine {#move-a-release-between-machines}

Configura `releaseStore` nella configurazione del daemon e mantieni le relative credenziali
nel vault. I comandi di trasferimento utilizzano l'artifact store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull verifica la release ricevuta prima di renderla disponibile localmente.
`--root <dir>` modifica la root locale delle release. `push --repair` riscrive gli oggetti
quando uno store risulta danneggiato; si tratta di un'operazione esplicita di riparazione.

### S3 privato su un nodo di build {#private-s3-on-a-build-node}

Un singolo bucket S3 può servire builder su macchine diverse. Usa il suo endpoint HTTPS quando i builder possono raggiungerlo direttamente. Per un servizio MinIO associato al loopback, configura il builder sull'host di storage con il suo endpoint locale. Sugli altri builder, aggiungi una rotta SSH verso lo stesso bucket nella configurazione del daemon. Omnitron utilizza Xec per aprire un socket di forwarding privato per ciascun trasferimento. La CLI, i job di build e la Console usano la stessa configurazione.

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

L'account di servizio SSH necessita solo del forwarding locale verso l'indirizzo loopback numerico e la porta dichiarati. Limita la sua chiave a tale destinazione. Mantieni disabilitati le sessioni shell, l'agent forwarding, i PTY e il forwarding remoto. Una chiave privata cifrata può indicare una voce del vault in `ssh.passphrase`. Prima di abilitare la rotta, verifica l'impronta digitale del server SSH tramite la registrazione del nodo o un altro canale attendibile. La chiave S3 controlla l'accesso in modo indipendente. Limita un writer agli oggetti del proprio progetto e concedi ai reader solo l'accesso necessario per recuperare le release verificate.

Esegui `omnitron release preflight` oppure apri **Releases → Build a release** per vedere la destinazione configurata. Questa ispezione legge la configurazione. Conferma l'effettiva consegna pubblicando una release verificata, eseguendo il pull su un altro host e confrontando l'SHA-256 dell'indice. Una rotta SSH chiusa interrompe il trasferimento. Ripetere l'operazione controlla l'indice S3. Gli endpoint di loopback su macchine diverse puntano a servizi separati a meno che non sia configurata la rotta. Aggiorna tutti i client partecipanti prima di introdurre la configurazione SSH opzionale o di scrivere indici in formato 2 in un bucket condiviso.

Per uno store condiviso, emetti credenziali di scrittura indipendenti per il prefisso di ciascun progetto e credenziali di sola lettura per i suoi consumer. Concedi ai writer i permessi PUT condizionale e GET sugli oggetti del proprio progetto. Mantieni l'identità amministrativa sull'host di storage. Convalida l'accesso con una release sintetica prima di assegnare un profilo operativo. Un reader non deve riuscire a scrivere, un builder non deve riuscire a scrivere nel prefisso di un altro progetto e una GET anonima di un indice noto deve fallire. Confronta il digest effettivo dell'indice e i byte dell'archivio dopo un pull su ciascun host partecipante e dopo un trasferimento interrotto.

Un account OpenSSH di solo forwarding può usare `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Disabilita per questo account il forwarding di socket Unix e inverso, l'agent forwarding, X11 e l'allocazione di PTY. Emetti una chiave separata per ogni nodo e rendi le chiavi pubbliche autorizzate leggibili dall'account. Conferma la policy effettiva con `sshd -T -C` e testa una destinazione consentita e una rifiutata. Conserva le credenziali SSH e le credenziali S3 nei rispettivi vault dei nodi.

Verifica il supporto di sicurezza del server S3 oltre alla sua compatibilità con le scritture condizionali. L'immagine archiviata di MinIO Community di settembre 2025 accetta scritture contraffatte con unsigned-trailer nelle condizioni documentate nell'avviso del fornitore. Un bucket isolato e una rete privata non verificano la firma di una richiesta. [Avviso di sicurezza MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservare gli artefatti ripristinabili {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Senza `--yes`, prune segnala ciò che rimuoverebbe. Il pruning applicato protegge
le release indicate dai record di distribuzione più recenti. Se tale cronologia non è disponibile
o una release registrata è priva di identità, il normale pruning applicato rifiuta l'operazione. Questa
protezione non attesta l'identità corrente del processo; conserva esplicitamente gli artefatti
di ripristino e indaga sulle distribuzioni fuori banda prima dell'eliminazione.

Conservare un artefatto è solo una parte del ripristino. Un'applicazione precedente
deve comunque essere compatibile con lo schema attuale. Vedi
[Prontezza per la produzione](../deployment/production-readiness.md).

## Integrazione degli strumenti di progetto {#project-tool-integration}

Le probe specifiche dell'applicazione e gli strumenti di account appartengono al repository
dell'applicazione. Omnitron fornisce il trasporto verso i nodi, il coordinamento delle distribuzioni e
gli indirizzi dei container.

L'ambiente del container usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. Il namespace
deriva dal nome registrato del progetto, convertito in maiuscolo con la punteggiatura sostituita
da trattini bassi. I valori utilizzano il prefisso effettivo dei container dello stack. Un progetto
denominato `sample` riceve quindi `SAMPLE_PG_CONTAINER`, anche se i suoi
container usano un prefisso personalizzato.

Questo contratto consente a un'applicazione privata di rimanere un banco di prova per l'integrazione
senza rendere la sua identità parte del framework.

Gli strumenti TypeScript lato operatore possono importare `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` da `@omnitron-dev/omnitron/operations`.
Questo è un entry point server/CLI: tienilo fuori dai bundle per browser e lascia che il
daemon conservi le credenziali di trasporto nel proprio vault. La CLI standard e le pipeline della Console
rimangono l'interfaccia per eseguire e tracciare le distribuzioni.

### Verificare una ricevuta di distribuzione {#deployment-target}

Una Pipeline può terminare con successo dopo aver preparato una build. Per stabilire se
abbia anche attivato l'applicazione prevista, controlla separatamente il target salvato e la
ricevuta di esecuzione. Gli helper in
`@omnitron-dev/omnitron/deployment-target` rispondono a tre domande.

| Domanda | Verifica |
| --- | --- |
| È questa la rotta prevista? | `registeredDeploymentTarget` legge `OMNITRON_DEPLOYMENT_TARGET` da un singolo step Xec incondizionato senza retry né dipendenze. Il target associa progetto, stack, ID del nodo, commit dell'operatore, revisione e digest dell'artefatto. Il nodo deve corrispondere allo step. |
| Era questa la richiesta revisionata? | `matchesDeploymentRequest` confronta gli ID dell'esecuzione e della Pipeline, la revisione attesa della definizione, il target e il digest opzionale della revisione. Un'esecuzione parametrizzata non può qualificarsi. |
| Ha segnalato l'attivazione? | `deploymentConfirmed` richiede il successo dell'esecuzione e del singolo step Xec, codice di uscita zero e una riga JSON finale contenente solo `status: "confirmed"` e il `deployment` corrispondente. |

Usa `checkedDeploymentCatalog` sui primi due risultati della discovery con ambito.
Scarta le righe non correlate provenienti da controller precedenti che ignorano l'ambito.
Una rotta salvata non conferisce alcuna autorità. Per lo stato corrente del processo, consulta
[la release in esecuzione](#understand-what-is-built-and-what-is-running).

## Riferimento dei comandi {#command-reference}

| Comando | Scopo |
| --- | --- |
| `omnitron release build <project>` | Compila i commit fissati del progetto e del runtime |
| `omnitron release list` | Elenca gli artefatti del controller e la cronologia registrata delle distribuzioni |
| `omnitron release status <project>` | Osserva la collocazione dello stack, lo stato del processo e la cronologia separata delle distribuzioni |
| `omnitron release show <id>` | Ispeziona commit, gate e artefatti |
| `omnitron release attest <id>` | Registra i risultati delle probe per uno stack |
| `omnitron release push <id>` | Carica nell'artifact store configurato |
| `omnitron release pull <id>` | Recupera e verifica una release archiviata |
| `omnitron release prune` | Visualizza l'anteprima o applica la conservazione |

Usa `--help` su un comando per l'elenco completo delle opzioni.

## Preparazione senza danneggiare la release in esecuzione {#prepare-without-damaging-the-running-release}

L'installazione remota delle applicazioni utilizza una directory separata identificata dalla versione del pacchetto e dal digest dell'artefatto. La reinstallazione di una versione del pacchetto non svuota la directory attualmente in esecuzione. Un trasferimento non riuscito, una validazione dell'archivio fallita o un controllo del target non superato lasciano intatti i file dell'applicazione esistenti. Le release verificate non installano mai pacchetti all'arrivo. Il percorso esplicito del bundle di sviluppo legacy dispone di controlli separati per l'installazione e il motore; non costituisce un fallback per una release verificata respinta.

La ricevuta di installazione registra l'SDK e il payload dell'applicazione invariati, le identità del produttore e del consumatore, il target di esecuzione esatto e il binding fisico del proprietario. Il riutilizzo della ricevuta di un altro proprietario viene rifiutato anche quando i byte del relativo SDK corrispondono. La preparazione non valuta alcun modulo applicativo. Una voce installata deve superare il controllo della ricevuta prima dell'introspezione di bootstrap o dell'esecuzione di script; una ricevuta mancante o modificata non può trasformarla silenziosamente in un'app di sviluppo.

Per ciascun nodo, tutti gli artefatti selezionati devono completare con successo l'installazione e la migrazione prima di pubblicare le nuove definizioni di avvio. Se una preparazione fallisce, nessun candidato su quel nodo viene attivato. Eventuali migrazioni precedenti riuscite potrebbero aver già effettuato il commit: non si tratta di una transazione distribuita tra i database delle applicazioni. Utilizzare modifiche allo schema retrocompatibili e backup verificati del database.

La pubblicazione preserva le definizioni delle applicazioni esterne al deployment selezionato, aggiorna i percorsi di release del contratto esplicito di aggiornamento dell'host mantenendone gli hook e scrive i file di avvio privati tramite sostituzione atomica dei file. Uno snapshot privato della registrazione sul nodo consente di ripristinare la configurazione precedente dopo un errore di pubblicazione o registrazione. Una pubblicazione multi-file può essere interrotta; il controllo preflight di aggiornamento dell'host rifiuta configurazioni incoerenti. Il ripristino della configurazione non dimostra di per sé che i processi in esecuzione siano stati riportati alla versione precedente; verificare lo stato di salute delle applicazioni e l'esito del deployment.

### Compilazione in anticipo rispetto al checkout in esecuzione {#published-source}

Supponiamo che un checkout registrato pulito debba rimanere alla revisione A mentre il relativo branch pubblicato è pronto per la revisione B. Per una singola operazione `xec update stack-auto`, inserire un oggetto `publishedSource` sotto `builder` in una policy privata separata. Accetta esattamente tre campi.

| Campo | Evidenza richiesta |
| --- | --- |
| `localCommit` | SHA completo di A. Il branch in checkout, il relativo ref del branch locale e HEAD devono coincidere. |
| `commit` | SHA completo di B, un commit diverso discendente da A. Il ref di tracciamento remoto locale e il branch annunciato dal remote devono entrambi puntare a B. |
| `remoteSha256` | SHA-256 in minuscolo dell'URL di fetch approvato, senza newline finale. Il remote deve avere un solo URL di fetch e un solo URL di push identico. |

L'emittente compila uno snapshot pulito dal ref di tracciamento verificato, lasciando intatti il checkout registrato e le relative dipendenze. Una modifica a una delle due revisioni o al remote prima dell'invio blocca l'aggiornamento. Mantenere la stessa policy per la revisione, la preparazione, l'attivazione e la riconciliazione dopo una risposta persa. Una modifica successiva del branch non può indicare se un'operazione inviata sia stata eseguita. Ispezionare la relativa ricevuta prima di prendere un'altra decisione.

Questa modalità esclude `--watch`. Omettere `publishedSource` per seguire il branch locale. Per un passaggio di consegne del backend, verificare separatamente eventuali
[ricevute di mount storiche](./backend-handoff.md#historical-mounts).

### Preparazione in staging di un gateway mentre il vecchio sito serve traffico {#prepare-gateway}

Per un gateway diretto, richiedere lo staging durante la **prima** distribuzione dei file. Da un checkout del controller compilato con una policy applicativa revisionata, fermarsi alla preparazione per ispezionare il risultato prima di effettuare il passaggio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparazione verifica l'albero candidato mentre il sito originale rimane attivo. Una preparazione esistente mantiene i propri input originali. All'attivazione, la transizione `preserve` controlla l'infrastruttura in esecuzione e gli alberi sorgente e di destinazione revisionati. Anche un ripristino controlla la generazione selezionata.

Se la release modifica un modulo OpenResty esistente, entrambi i peer devono supportare `--stage-gateway-lua`. Includerlo insieme a `--stage-direct-gateway` alla prima preparazione. Nell'albero montato può cambiare un solo file regolare `lua/<name>.lua` con permessi `0644`. La directory deve rimanere montata in sola lettura nello stesso container gateway.

Durante l'arresto trattenuto, il destinatario verifica i byte montati, testa la configurazione e consente un solo ricaricamento dopo la validazione. Deve osservare worker sostitutivi stabili sotto lo stesso processo master. Se manca una risposta o i worker deviano, conservare entrambe le build, il record dell'arresto e il journal del destinatario. Riconciliare l'operazione prima di qualsiasi altra azione. Non ripetere il ricaricamento.

Se un caricamento verso un gateway diretto viene rifiutato prima della pubblicazione, la CLI ricevente termina con `GATEWAY_UPLOAD_REFUSED` e preserva il journal del destinatario senza modificare il selettore attivo né le applicazioni in esecuzione. Sia il controller sia la CLI ricevente possono esaminare un singolo nuovo tentativo solo statico:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omettere `--stage-direct-gateway` e `--stage-gateway-lua` durante la revisione e il nuovo tentativo; Xec recupera gli input di staging originali dal journal di preparazione. La revisione verifica la richiesta originale, entrambi gli alberi applicativi installati sul destinatario, il selettore attivo e l'evidenza del rifiuto (il protocollo 1 controlla il singolo caricamento rifiutato non alterato verificando corrispondenza di dimensione dell'archivio e SHA-256; il protocollo 2 verifica il sigillo di rifiuto tipizzato). Il nuovo tentativo prepara in staging solo l'albero statico senza reinstallare le applicazioni, cambiare il selettore o ricaricare il gateway.

Per uno stack locale basato su working tree con container preservati, consultare [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) per revisionare e attestare una singola modifica locale `lua/*.lua` rispetto ai commit Git e ai file montati attivi.

`omnitron fleet publish-assets` conserva separatamente gli asset pubblici immutabili. Scegliere un ID nodo oppure `--local` e fornire `--request` con il proprietario e gli inventari sorgente fissati. La ricevuta riporta i file aggiunti e riutilizzati. Ciò consente di mantenere disponibili ai browser i vecchi chunk con hash attraverso una commutazione.

Il protocollo di deployment utilizza comandi nascosti sul destinatario eseguiti con l'account di servizio registrato, con descrittori di archivio privati `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite di 512 MiB) e controlli sull'identità del descrittore prima della pubblicazione: `omnitron fleet verify-published` verifica entrambi gli alberi applicativi installati e l'evidenza del proprietario, `omnitron fleet probe-static` controlla l'account di servizio e la directory di lock privata, `omnitron fleet receive-static` trasmette in streaming e valida l'archivio tramite stdin, `omnitron fleet review-static` ispeziona l'evidenza del rifiuto in sola lettura, `omnitron fleet select-static` controlla o commuta il selettore diretto e `omnitron fleet gateway-operation` gestisce una pubblicazione approvata. Eseguire il workflow di deployment revisionato invece di invocare manualmente questi worker. Consultare la [guida all'aggiornamento dell'host](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Verifica del successivo avvio del demone {#verify-daemon-startup}

Prima di un aggiornamento controllato del demone, Omnitron confronta l'inventario attivo con la configurazione che un nuovo demone caricherebbe dal disco. Applicazioni mancanti o percorsi di release obsoleti fanno fallire il controllo preflight prima di arrestare il demone. L'eseguibile Node effettivo di un demone avviato tramite fork viene acquisito e riutilizzato per il riavvio controllato, senza modificare il collegamento globale di Node sull'host. Gli aggiornamenti tramite systemd preservano il binding del runtime dell'unità acquisita. I controlli di integrità specifici delle applicazioni devono essere superati dopo il ripristino.

I nuovi nodi privi di un runtime utilizzano per impostazione predefinita Node 22.23.4. I runtime esistenti non vengono sostituiti globalmente da un deployment. Verificare la compatibilità del motore dell'applicazione e utilizzare un runtime con ambito esplicito o una configurazione del supervisore quando si aggiorna un host che esegue altro software.
