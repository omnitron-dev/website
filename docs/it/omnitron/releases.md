---
id: "it/omnitron/releases"
slug: "/it/docs/omnitron/releases"
title: "Release e verifica"
description: "Compila da commit di progetto e runtime fissati, verifica gli artefatti, attesta su uno stack e conserva un percorso di ripristino."
locale: "it"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# Release e verifica {#releases-and-verification}

`omnitron release` separa la build di un artefatto dal suo deploy. Una release
registra il **commit di progetto** e il **commit di Omnitron** usati per compilare
le sue applicazioni. La build viene eseguita in cloni puliti e memorizza i relativi
gate, artefatti e manifest.

## Sviluppo SDK locale e deploy da registry {#local-sdk-development-and-registry-deployments}

[Configura il registry](../getting-started/package-registry.md#project) per il tuo workspace. Assegna un reader separato al build runner. Verifica che le versioni fissate siano disponibili prima di creare una release.

Committa le versioni esatte della piattaforma nel tuo catalogo pnpm e il lockfile
del registry risultante. Con un checkout locale del framework, `omnitron sdk init`
prepara un piccolo hook pnpm per il repository consumer. Committa quell'hook e il
relativo lockfile aggiornato. Arresta le applicazioni del working tree prima di
cambiare le loro dipendenze installate. Dal workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Il comando compila i pacchetti selezionati e ne verifica la risoluzione fisica
tra gli importer del workspace. Un profilo privato sotto `.omnitron/dev-sdk`
fornisce gli override locali e il lock pnpm alle normali installazioni, ai comandi
di test e agli IDE. Mantieni il comando in esecuzione mentre modifichi la
piattaforma. Monitora le modifiche ai sorgenti, attende il completamento delle
build con esito positivo, quindi aggiorna le applicazioni online interessate la
cui policy di watch è abilitata nello stack locale specificato. Un frontend Vite
può servire i moduli compilati dei pacchetti selezionati tramite il suo normale
percorso HMR. Ometti `--stack` per gestire autonomamente il ricaricamento delle
applicazioni. Usa `--no-watch` per installare il profilo separatamente. Riprendi
con `omnitron sdk dev --stack dev`. La selezione salvata persiste, ma il watcher
è un processo in foreground: si arresta quando quel comando termina.

La modifica della selezione conserva innanzitutto l'installazione corrente delle
dipendenze e gli output di build in `OMNITRON_DEV_CACHE`. Questa copia di
ripristino è separata dai backup del database delle applicazioni: consente a
`sdk recover` di ripristinare gli esatti byte precedenti dell'SDK senza una
ricompilazione né un'altra risoluzione delle dipendenze. Colloca la cache su un
volume di sviluppo con spazio sufficiente per i byte conservati segnalati.
Anche una ricompilazione one-shot esplicita o un avvio revisionato conserva una
copia di ripristino quando la selezione è già attiva. Un hit della cache Turbo
può comunque sostituire i file nella directory di output.

Per alberi `node_modules` di `8 MiB` o superiori, gli snapshot di ripristino dev
e registry usano il **formato immagine di ripristino SDK 1** — due file privati
(`data` come stream sequenziale e `index` che registra digest SHA-256 per pagina,
digest dei file, permessi, timestamp, directory e symlink). Il ripristino di
snapshot in formato 1 richiede una CLI che supporti il formato immagine 1 (gli
snapshot di directory precedenti rimangono leggibili).
`omnitron sdk dev --prepared` legge in modo concorrente l'installazione live e
l'immagine di ripristino, `preflightRuntimeRegistrySdks` controlla in anticipo
lo stato Git, verifica fino a tre root SDK indipendenti in modo concorrente
(`REGISTRY_PROJECT_CONCURRENCY = 3`) con nuovi controlli incrociati dei link di
registrazione tra peer a ogni completamento e prima di ogni nuovo slot,
condivide le evidenze deterministiche degli archivi analizzati (`archiveScope`)
tra i reader e consente alle scansioni di directory lunghe di prendere in prestito
dinamicamente worker thread inattivi ai confini di esecuzione (`>= 128` voci
rimanenti) man mano che i controlli più brevi terminano.

A partire da Omnitron 0.4.13, ogni riga di avanzamento dell'SDK nomina la fase
successiva e indica la durata della fase completata insieme al tempo totale
trascorso. L'inventario misura i file selezionati. La conservazione li copia e
controlla le copie. La verifica ricontrolla i file originali e salva la prova
di ripristino. Il conteggio in MiB riportato copre le dipendenze e gli output
generati.

Letture di file, controlli degli input, hashing delle ricevute, verifica degli
archivi e copie indipendenti vengono eseguiti con concorrenza limitata (copie
parallele di alberi fratelli su corsie condivise, hashing su worker thread
cancellabile per alberi non banali e un budget condiviso di descrittori di file
durante la verifica degli archivi del framework installati). Le righe di
avanzamento riportano file regolari completati, link simbolici e MiB logici al
massimo una volta ogni 2 secondi durante `retain` e una volta in `verify`
(coprendo i byte logici inclusi i candidati di cache scartati e i file clonati,
non l'utilizzo fisico del disco). La prova registra contenuto, permessi e link
simbolici in ordine deterministico. Se la copia fallisce, tutti i writer attivi
terminano prima che la directory privata di staging venga rimossa. Il ripristino
rifiuta modifiche esterne o una scrittura interrotta la cui proprietà non possa
essere stabilita. Arresta i consumer dei sorgenti prima del ripristino; un timeout
non è prova che un vecchio writer si sia fermato.

Per uno stack del working tree arrestato intenzionalmente, conferma innanzitutto
che il suo ultimo arresto abbia conservato l'infrastruttura. Ottieni una nuova
revisione di avvio su quello stato arrestato, quindi passa il suo digest al
watcher dell'SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Il watcher compila l'SDK e richiede un singolo avvio per quell'arresto. Le prime
generazioni applicative confermate stabiliscono le ricevute dell'SDK. Se la
risposta va persa, ispeziona lo stato riportato prima di riprovare. Le
applicazioni che gestiscono il proprio HMR (`watch: false`) vengono riportate
separatamente. Aggiungi `--no-watch` per un singolo avvio revisionato.

`omnitron --json sdk status` riporta l'origine attiva e il conteggio degli
import verificati. Aggiungi `--explain` per una diagnostica offline che confronta
i metadati del registry locale, la revisione/l'albero del checkout, il
lockfile/gli input, le versioni SDK risolte e `previous.identity` (identificando
le ricevute macOS più vecchie come `device-changed-without-uuid` — le nuove
ricevute macOS associano UUID del volume APFS + inode in modo che i rimontaggi
rimangano verificabili, e `verifyPreparedRegistryInputs` supporta la migrazione
da ricevute basate sui vecchi numeri di dispositivo) senza contattare l'owner di
esecuzione (`admission: "not-checked"`).
Aggiungi `--stack dev` per verificare le ricevute esistenti rispetto alle
generazioni correnti dell'owner, incluse le catene di aggiornamenti runtime
`local-sync` accettati verificati tramite la baseline di sola lettura `registrySdk`
registrata durante la preparazione locale revisionata del runtime (che risolve
un confine `registeredPath` collegato alla sua `root` fisica e non muta mai le
ricevute di installazione né autorizza la selezione/il ripristino dell'SDK).
Per confermare un singolo avvio `preserve` pulito (o una modifica limitata ai
`staticCheckoutFiles` dichiarati) su un SDK da registry accettato e invariato
senza toccare altri stack, esegui
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oppure `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Le revisioni del repository consumer in `sdk reattest` e nelle transizioni SDK
accettano ID oggetto Git completi in minuscolo in **SHA-1 (40 esadecimali)** o
**SHA-256 (64 esadecimali)** corrispondenti a `--show-object-format=storage` —
hash abbreviati e tag vengono rifiutati, entrambi i checkout in una transizione o
revisione statica devono usare lo stesso formato oggetto consumer e le revisioni
framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) restano
SHA-1 a 40 caratteri.
Quando ispezioni progetti locali peer che fissano una versione diversa di pnpm
durante `sdk registry --prepare/--check/--review`, imposta
`OMNITRON_SDK_INSPECTION_PNPM` sul percorso assoluto di un eseguibile pnpm.
Su una **prima** transizione registry con scope
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` con
`--prepare` o `--prepared --start-stopped` e nessuna ricevuta di avvio SDK
precedente), il planner può conservare una patch esatta committata di
`@omnitron-dev/prism@<semver>` in `patches/<name>.patch` (blob Git regolare
`<= 1 MiB`, referenziata da `pnpm-workspace.yaml` e fissata tramite SHA-256 nel
lockfile) per il rollback dopo una stretta verifica in memoria di sostituzioni
esatte di testo LF su un massimo di 16 file `dist/**/*.js` / `dist/**/*.d.ts`
(`<= 8 MiB` totali); la patch verificata compare sotto
`plan.before.rollbackPatch` (coperta dal digest di revisione), mentre la release
candidata deve passare a una versione di `@omnitron-dev/prism` e a un commit del
framework diversi, senza **alcuna** patch `@omnitron-dev/*`. Consulta
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md).
Dopo aver arrestato le applicazioni che usano l'SDK dev, scegli il comando che
corrisponde alla distribuzione nel lockfile del progetto.

| Distribuzione del progetto | Ritorno dallo sviluppo | Verifica |
| --- | --- | --- |
| Pacchetti npm | `omnitron sdk registry` | Le versioni installate e lo SHA-512 corrispondono al lockfile congelato del registry. |
| Archivi SDK committati | `omnitron sdk vendored` | I blob Git dell'archivio, gli hash del lockfile, i file dei pacchetti installati e le dipendenze transitive del framework corrispondono. |

Imposta `omnitron.release.frameworkInput` nel manifest del pacchetto root su `"registry"` o `"vendored"` per richiedere tale input per le build di release. Per una release vendored, fornisci la revisione completa del framework con `--omni-commit` e il repository sorgente per la riproduzione. Il builder controlla gli archivi prima di installare il progetto. Usa `omnitron sdk recover` se un cambio di distribuzione è stato interrotto.

## Ricompilazione di un artefatto {#rebuilding-an-artifact}

Una build mirata risolve gli stessi nomi di stack del daemon. Legge
`omnitron.stacks.json` dalla directory registrata nel checkout pulito, poi
applica le dichiarazioni dal file ecosystem con precedenza in caso di collisioni
di nomi. La selezione degli artefatti, i programmi di migrazione del database e
i file statici del gateway usano quella mappa risolta. Un file di stack non
valido interrompe la build.

Registra la directory che contiene la configurazione ecosystem. Il builder clona
l'intero repository al commit selezionato e legge questa configurazione dal suo
percorso registrato. Partendo da lì, cerca il file `pnpm-lock.yaml` committato
più vicino risalendo fino alla root del repository. La directory di quel lockfile
possiede l'installazione delle dipendenze, le build del workspace e i gate. Una
configurazione annidata può condividere il lockfile del monorepo. Il manifest
registra il relativo percorso in `project.directory`.

Dichiara `@omnitron-dev/titan` come dipendenza runtime di ogni applicazione
bootstrap. Durante il packaging, il builder risolve il suo entry point pubblico
all'interno del grafo applicativo installato. Una dipendenza Titan fornita solo
da un workspace padre fallisce questo controllo prima che venga scritto un
archivio.

Compila da commit puliti di progetto e framework con i lockfile archiviati nel
repository e il relativo package manager fissato. I commit di progetto tra build,
risoluzione del workspace, anteprime dei test (`previewTests`), ispezione degli
artefatti, qualificazione del ripristino (`probeCommit`), posizionamento remoto e
finestre di dialogo della Console accettano OID Git completi in minuscolo in
**SHA-1 (40 esadecimali)** o **SHA-256 (64 esadecimali)** (`isGitOid` esportato
da `@omnitron-dev/omnitron/release-reading`), applicati con `--no-replace-objects`,
uguaglianza esatta del commit (così un SHA-1 a 40 esadecimali non può fare
prefix-match con un commit SHA-256 a 64 esadecimali) e formati oggetto
corrispondenti tra `projectCommit` e `testBase`; i commit del framework restano
SHA-1 a 40 caratteri. Il timestamp di build in un pacchetto framework pulito è
l'ora del commit; il record della release registra quando la build è stata
effettivamente eseguita. Un'esportazione sorgente senza metadati Git può fornire
`SOURCE_DATE_EPOCH` in secondi Unix interi per il timestamp di build. La CI
confronta lo SHA-256 di due archivi compilati e impacchettati in modo
indipendente e verifica che la modifica del contenuto dei file o del permesso di
esecuzione modifichi l'hash.

Hash di archivio uguali identificano i byte consegnati. Da soli non identificano
un processo in esecuzione, né dimostrano che le dipendenze native compilate per
macOS gireranno su Linux. Usa la ricevuta di avvio e il runtime di destinazione
quando controlli uno stack.

### Scegliere lo storage per le build {#choose-build-storage}

Il builder nativo, il catalogo delle release, l'ispezione degli artefatti e la pulizia utilizzano la stessa `OMNITRON_RELEASES_DIR`. Senza di essa, le release risiedono in `$OMNITRON_HOME/releases` (valore predefinito: `~/.omnitron/releases`). Imposta questa variabile nell'ambiente sia del controller sia della CLI per collocare i checkout dei sorgenti, le dipendenze di build installate, i log e gli artefatti su un disco dedicato.

Crea prima le directory su un disco di build montato. Ad esempio:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

La directory delle release deve essere assoluta ed esistere già. Un disco non disponibile fa fallire l'operazione; Omnitron non crea un percorso di mount sostitutivo né ricorre al disco di sistema. Gli output temporanei di build utilizzano una directory privata univoca sotto la root temporanea del sistema operativo (`TMPDIR` su macOS/Linux, `TEMP`/`TMP` su Windows). Ogni processo figlio riceve tale directory privata; il completamento normale, il fallimento e l'annullamento la rimuovono. Una terminazione brusca del processo di build può lasciare dati temporanei residui. Mantieni breve il percorso della root temporanea quando i test creano socket Unix. `--keep-source` conserva i checkout dei sorgenti, ma non i file temporanei.

La selezione dello storage spetta all'host. Gli override d'ambiente per singola build non possono modificare questi percorsi. La modifica della directory non migra un catalogo esistente: preserva i suoi artefatti e le sue registrazioni e coordina qualsiasi spostamento con le build e i deployment attivi. Un controller in esecuzione deve ricevere la stessa impostazione tramite la sua normale attivazione revisionata.

### Qualificare una copia di lavoro separata {#qualify-a-separate-working-copy}

Installa le dipendenze in ogni checkout utilizzando il target Node e la versione di pnpm fissati dal progetto. Mantieni `verifyDepsBeforeRun: error`. Un symlink all'intera directory `node_modules` di un altro checkout riutilizza anche lo stato del workspace e i collegamenti di quel checkout; lockfile identici da soli non la rendono l'installazione di questo checkout. Condividi invece lo [store indirizzabile per contenuto](https://pnpm.io/symlinked-node-modules-structure) del package manager. Su un checkout pulito, esegui normalmente i controlli dichiarati del progetto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Usa `--offline` per l'installazione quando lo store contiene già ogni pacchetto necessario. Un pacchetto mancante costituisce un prerequisito fallito. Mantieni intatti il lockfile, i controlli di integrità degli archivi e gli script di build consentiti. Eseguire direttamente un binario di test sottostante può aiutare a diagnosticare un errore, ma non dimostra che il normale punto di ingresso del package manager sia stato superato. Le dipendenze native devono corrispondere alla versione di Node, al sistema operativo e all'architettura selezionati.

I controlli sulla copia di lavoro coprono i file presenti durante quell'esecuzione. Per una release, esegui il commit dei sorgenti previsti e utilizza il builder esistente. Questo crea cloni puliti, installa dal lockfile congelato e registra i gate e gli artefatti dichiarati. Per gli archivi del framework inclusi in vendor, fornisci la loro revisione sorgente completa e un repository locale che la contenga; il builder ne riproduce e verifica i byte. La riproduzione esegue il `pnpm run build` dichiarato dal framework, inclusi eventuali passaggi ausiliari di generazione/dichiarazione, con le letture della cache Turbo disabilitate. Non sostituisce un elenco parziale di task. Il risultato deve corrispondere allo SHA-512 di ogni archivio committato prima che vengano eseguiti l'installazione dell'applicazione o i gate. Un repository Git locale è una sorgente supportata e non richiede un push.

Le build attuali dei pacchetti SDK risolvono il compilatore dal lockfile del workspace. Per un SDK storico, mantieni gli strumenti di build richiesti da quella revisione nel `PATH` del builder isolato. Se i suoi script di build invocano `npx`, includi la CLI npm fornita con la distribuzione Node.js fissata. Esegui la build dichiarata del pacchetto nella stessa immagine, con lo stesso `PATH` e la stessa policy di rete, prima di qualificare l'intera release. La ricevuta della build completa identifica gli artefatti risultanti.

Una directory del controller isolata mantiene le registrazioni e l'output della qualificazione fuori dal registro di un controller in esecuzione. Crea una nuova directory per il tentativo, lascia fermo il suo demone e utilizza la stessa directory per entrambi i comandi:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registra la directory contenente `omnitron.config.ts`, che può trovarsi annidata in un monorepo. Dichiara i gate tramite `omnitron.release.gates` nel `package.json` del workspace oppure tramite il relativo file esistente `scripts/gates.mjs` (che deve essere un regolare blob Git nel commit fissato), mai entrambi. Il campo opzionale `omnitron.release.gateTimeoutMinutes` associa i nomi dichiarati in `omnitron.release.gates` a scadenze espresse in minuti interi (`1..1440`, predefinito `120` minuti, registrati in ciascun `GateOutcome.timeoutMs`). Il builder verifica i nomi dei gate in `package.json`, i timeout, gli input Git `omnitronEsbuildRecovery` e i corpi degli script — nonché la presenza/il tipo di `scripts/gates.mjs` — rispetto al commit Git fissato dopo l'installazione e prima di **ogni** script di gate, in modo che gli hook del ciclo di vita non possano alterare la policy dei gate dopo il checkout. In assenza di entrambi, il manifest registra `not-run`; un artefatto non costituisce una prova del superamento dei test. `OMNITRON_HOME` isola lo stato del controller, non i database di test, le porte applicative o i servizi esterni. Configurali separatamente per i controlli del progetto.

### Mantenere la semantica di risoluzione del package manager {#keep-package-manager-resolution-semantics}

Una release verificata preserva il grafo delle dipendenze di produzione installato
dal suo lockfile congelato. Il riutilizzo della build calcola l'hash delle
regole di override pnpm effettive, del loro ordinamento e del contenuto degli
archivi di override locali. File qualificati per versione, alias, selettori
specifici per il genitore e rimozioni di dipendenze partecipano quindi alla
stessa identità di build senza essere convertiti nelle regole di un altro
package manager. La modifica dei byte dell'archivio allo stesso percorso invalida
il riutilizzo; un checkout identico in un altro percorso temporaneo no. Gli
archivi di override locali devono rimanere all'interno del workspace selezionato
e mantenere i rispettivi byte verificati.

Un bundle sorgente installabile con npm è un output diverso. Le sue forme di
override supportate sono più ristrette. In particolare, `parent>child` di pnpm
si applica a un figlio immediato, mentre un override annidato di npm interessa
anche i discendenti più profondi. Omnitron rifiuta una conversione non
supportata anziché ampliarne l'effetto. Anche gli archivi locali qualificati per
versione richiedono il percorso della release verificata:

```bash
omnitron release build <project>
```

Questo impacchetta il grafo installato verificato per il target selezionato. Non
allenta i controlli sui sorgenti, sul lockfile, sull'archivio o sull'ammissione
a runtime. Consulta la documentazione nativa sulla
[semantica degli override di pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e sulla [semantica degli override dei bundle npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Separare l'identità del repository dalle credenziali {#keep-repository-identity-separate-from-credentials}

Gli indirizzi dei repository diventano informazioni pubbliche sulla provenienza
della build nella CLI, nella Console e nei manifest esportati. Usa un credential
helper di Git o un agente SSH per l'autenticazione. Le build di release
rifiutano gli URL remoti contenenti informazioni utente HTTP, password,
parametri di query o frammenti prima di clonare o registrare tali indirizzi. I
normali nomi utente SSH e i percorsi di repository locali restano supportati.

Un manifest esistente non sicuro o malformato viene segnalato come **manifest non
valido**, con un motivo di rifiuto sicuro; non viene presentato come una build
incompleta. Il catalogo ne trattiene i metadati grezzi, inclusi i manifest del
producer incorporati. L'ammissione verifica le stesse identità senza
modificarne i byte fissati. Ripristina un manifest originale verificato o crea
una nuova release con un remote privo di credenziali; la modifica di un
manifest selezionato ne invalida il digest.

### Operazioni indipendenti per progetto {#independent-project-operations}

Un team di progetto può inviare una build al controller dalla CLI o da **Releases → Build** nella Console. Entrambi inviano la richiesta allo stesso servizio Netron. L'ID job restituito identifica il lavoro tra i diversi client. Chiudendo il client, il job rimane sotto la supervisione del controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Esegui `omnitron --json release preflight` per ispezionare gli strumenti installati, gli slot di build e il supporto alla pubblicazione. La finestra di dialogo di build della Console legge le stesse capacità e rispetta i controller meno recenti dotati di un solo builder esclusivo. Progetti diversi possono eseguire build simultaneamente. Un invio duplicato viene rifiutato restituendo l'ID del job esistente. Usa tale ID per seguire o annullare il job. Per impostazione predefinita il controller avvia fino a due build, oppure una su un builder a singola CPU. Imposta `releaseBuildConcurrency` nella configurazione dell'istanza in base alla capacità di CPU, memoria, disco e servizi di test. Gli ulteriori progetti attendono nell'ordine di invio. L'annullamento di un job in coda lo rimuove prima dell'installazione o dell'esecuzione. Ogni job in esecuzione dispone di una propria directory dei sorgenti, log, gruppi di processi e segnale di annullamento.

I job in coda e in esecuzione compaiono nella vista **Releases** del progetto. Il workspace globale mostra i job attivi tra i vari progetti. Gli operatori possono annullare un job. I visualizzatori possono ispezionarne l'avanzamento. Gli override di ambiente richiedono l'accesso da amministratore. La cronologia dei job conserva i nomi delle variabili d'ambiente e ne omette i valori. Dopo un riavvio del controller, un manifest finale recupera il risultato. Un job incompleto viene identificato come interrotto ed è disponibile per l'ispezione. Effettua un nuovo invio per riprovarlo.

#### Distribuire una release qualificata {#deploy-a-qualified-release}

Esegui la build su una macchina corrispondente al target di esecuzione, inclusi l'eseguibile Node, l'ABI e la libc. Il punto di ingresso in primo piano `release build` supporta builder CI isolati senza un controller attivo. Uno store delle release condiviso e compatibile con S3, opportunamente configurato, trasferisce le release qualificate tra un builder e un controller. L'indice viene pubblicato dopo che tutti i byte sono stati ricevuti. I writer attuali indirizzano ogni payload tramite SHA-256 ed effettuano il commit di un indice in formato 2 utilizzando una PUT condizionale S3. Publisher concorrenti con build diverse sotto lo stesso ID non possono sovrascrivere il payload vincente. Misurazioni concorrenti della stessa build vengono unite rispetto all'indice corrente. I reader verificano ogni payload e il manifest prima di installare la release.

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

**Releases → Crea una release** offre **Pubblica la build verificata nello store condiviso** quando il controller annuncia una destinazione configurata. Entrambi i client inviano lo stesso job. La pubblicazione inizia dopo il superamento di tutti i gate e la compilazione degli artefatti richiesti. La ricevuta finale include lo SHA-256 dell'indice. Se un controller perde la risposta, ispeziona il job e usa `release push <id>` per riconciliare la build completata. Un builder isolato può comunque eseguire una build in primo piano e pubblicare la propria directory verificata con `release push` da una macchina configurata.

**Releases → Deploy** e la finestra di dialogo delle release dello stack accettano una selezione dal catalogo o un ID di release esatto. Il controllo iniziale è in sola lettura. **Recupera e verifica** trasferisce una release mancante nel catalogo del controller e ripete l'ammissione sul target. La preparazione esegue inoltre lo staging degli archivi installati per uno stack locale. Gli operatori su stack diversi che richiedono la stessa release mancante condividono il download. Una directory locale incompleta rimane intatta per le indagini. Un comando esplicito `stack start --release` può effettuare autonomamente il recupero dallo store configurato. La ripresa automatica utilizza la selezione installata.

Durante un avvio, la CLI interattiva e la Console mostrano le osservazioni aggiornate di nodi e applicazioni per il progetto, lo stack e la release selezionati. La finestra di dialogo può aprire lo stack mentre l'esecuzione prosegue. Un trasferimento completato o un feed di avanzamento non disponibile non conclude l'avvio. Dopo il deploy, ispeziona le ricevute di avvio e la readiness delle applicazioni. Il rollback utilizza la release verificata precedente attraverso le stesse operazioni di ammissione e avvio. Verifica la compatibilità del database e conserva un punto di ripristino specifico dello stack quando una migrazione modifica dati persistenti.

Gli slot di build e i lease di deploy proteggono risorse diverse. Su nodi disgiunti, i progetti eseguono il deploy in modo indipendente. I deploy immutabili attendono fino a cinque minuti un writer identificato su un nodo condiviso. Imposta `settings.deploymentLeaseWaitSeconds` da 0 a 1800 nella dichiarazione dello stack. Il valore zero segnala immediatamente la contesa. `stack progress` e la vista dei deploy nella Console mostrano il nodo occupato e lo stack che lo detiene. Gli altri nodi acquisiti vengono rilasciati durante l'attesa. Un nuovo controllo di ammissione precede la prima mutazione dopo la contesa. Un comando remoto non risolto richiede un'ispezione. Tutti i nodi di destinazione devono essere raggiungibili per acquisire i rispettivi lease per un deploy immutabile.

La progettazione del control plane descrive i confini di titolarità e gli scenari di errore per gli host condivisi. [Audit e progettazione del deploy multi-progetto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Ispezionare la provenienza delle migrazioni {#inspect-migration-provenance}

Un artefatto applicativo registra il pacchetto Git proprietario in
`artifacts[].packageSource`. La mappa `migrations` identifica i file di
migrazione tracciati; `migrationPrograms` identifica i moduli di ingresso
dichiarati esplicitamente, inclusi i registri i cui nomi di file non contengono
`migrations`.

Ogni voce dichiarata registra il percorso sorgente, il blob Git e lo SHA-256,
oltre al percorso compilato e allo SHA-256 provenienti dalla chiusura
effettivamente impacchettata. Il builder utilizza la stessa titolarità del
database e gli stessi override di stack del deploy. Con `--for <stack>`,
registra le dichiarazioni di quello stack. Senza uno stack selezionato, combina
gli stack configurati e rifiuta i binding in conflitto. Verifica i file fisici e
i byte sorgente di cui è stato effettuato il commit senza valutare il codice
dell'applicazione o delle migrazioni.

La provenienza del programma non dimostra quali migrazioni siano state eseguite
in un database, né inventaria ogni file sorgente importato. Un registro può
cambiare quando si aggiunge una migrazione; la sua impronta è separata dalla
mappa immutabile dei file di migrazione. Il runner condiviso Kysera rimane
responsabile del confronto tra i corpi delle migrazioni applicate e la
cronologia del database. Le applicazioni importate conservano i record del
producer. Record mancanti in un artefatto precedente significano
**sconosciuto**, e una mappa dei file di migrazione vuota non dimostra l'assenza
di programmi di migrazione.

### Ispezionare un archivio senza eseguirlo {#inspect-an-archive-without-running-it}

Usa il punto di ingresso pubblico `@omnitron-dev/omnitron/release-archive` quando
gli strumenti devono ispezionare offline moduli compilati, binari nativi o
asset statici:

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
consumer, il relativo producer e target originali, la chiusura verificata e la
dimensione e lo SHA-256 di ciascun file richiesto. Lo store predefinito può
essere sovrascritto con `releasesRoot`.

L'ispezione riutilizza il caricamento della release, l'estrazione limitata e la
verifica completa della chiusura. Accetta un target diverso dalla macchina di
ispezione e non importa mai codice applicativo, non avvia un owner e non
registra un'installazione. I file richiesti devono essere membri regolari
fisici. L'hashing viene eseguito in streaming; `includeContents` abilita
l'inclusione di al massimo 4 MiB per file e 16 MiB per richiesta. Possono
esserci fino a 64 file richiesti, oltre all'entry di avvio. Le copie temporanee
private vengono rimosse sia in caso di successo sia in caso di errore.
Continuano ad applicarsi i limiti di risorse esistenti del verificatore
sull'intero albero.

Ciò dimostra l'integrità rispetto al manifest attendibile, non il permesso di
deploy, il superamento dei gate di release, il comportamento dell'applicazione o
la sicurezza delle migrazioni. Un archivio legacy privo di un avvio compilato,
di una chiusura o di un target registrati viene rifiutato. Il loader condiviso
verifica tutti gli archivi nella release selezionata, quindi anche un artefatto
fratello assente o corrotto fa rifiutare l'ispezione.

### Corrispondenza con il target di esecuzione {#match-the-execution-target}

Un archivio applicativo verificato contiene il proprio codice compilato, le dipendenze di produzione, i pacchetti opzionali installati e i peer risolti. Compilalo indicando il sistema operativo, l'architettura, il binario Node e la libc di destinazione. `omnitron release show <release>` e **Releases → Built with** mostrano il target. I manifest meno recenti riportano *Target not recorded*. L'output JSON include anche il digest dell'eseguibile Node.

L'applicazione possiede il proprio SDK completo e l'adattatore di bootstrap. L'installazione locale e quella remota mantengono lo stesso grafo delle dipendenze archiviato: i byte dei pacchetti, i peer, le dipendenze opzionali e le identità dei moduli restano quelli ammessi dalla build. Un owner aggiornato in modo indipendente fornisce la supervisione dei processi e l'eseguibile Node esatto; non sostituisce i pacchetti Titan o Omnitron dell'applicazione. Il commit dell'SDK dell'applicazione e il commit dell'owner sono identità separate e possono differire.

Entrambi i percorsi utilizzano la stessa estrazione dell'archivio delimitata e la stessa verifica della chiusura. Prima dell'esecuzione, verificano il digest e la dimensione dell'archivio, l'entry point di avvio compilato, il grafo dei pacchetti privati, il payload completo, il target e le opzioni Node consentite. La distribuzione verificata viene eseguita offline, senza installare dipendenze né ricollegare il grafo. Una mancata corrispondenza rifiuta l'operazione indicandone la causa; ricompila per il target richiesto o correggi l'input dichiarato invece di modificare un archivio installato.

L'ammissione remota e la distribuzione verificata utilizzano la stessa sonda autenticata dell'owner nativo. Questa verifica il supervisore registrato, il processo attivo, il runtime sigillato e il protocollo privato di esecuzione residente Netron 1. La sonda misura il target con l'eseguibile Node effettivo dell'owner, indipendentemente dal controller e dalla shell di login SSH. L'ammissione confronta piattaforma, architettura, versione di Node, ABI nativa, SHA-256 dell'eseguibile e libc rispetto al producer di ciascun artefatto. Un commit del framework corrispondente non può sostituire questa evidenza; commit del framework diversi sono validi.

Il backend ricevente fornisce l'estrattore dal proprio runtime attestato; l'owner fornisce il binding di esecuzione. L'ID dell'owner, il PID e l'epoca del controller vengono verificati prima della distribuzione, della registrazione e dell'avvio. Un protocollo sconosciuto, un demone accoppiato o una concessione modificata rifiutano l'operazione. Questi controlli mantengono i requisiti esistenti di ruolo e di isolamento dei destinatari; non costituiscono una transazione tra nodi. Un owner meno recente può eseguire l'SDK compatibile della propria applicazione senza rivendicare funzionalità più recenti relative alle ricevute di avvio.

L'impostazione opzionale `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corrispondere al valore registrato nell'archivio. Percorsi di moduli aggiuntivi, loader e preload non possono essere attestati. La verifica di bootstrap della release ispeziona gli alberi Git in batch delimitati, la verifica dell'applicazione congelata calcola `treeSha256` in un unico passaggio (e gli avvii classici saltano la verifica ridondante di pre-introspezione) e, dopo l'avvio, l'owner verifica l'entry point dell'applicazione, il runtime e l'albero dei file installati. La ricevuta di avvio consente alla CLI e alla Console di distinguere la cronologia delle distribuzioni dalla release che un processo sta effettivamente eseguendo.

### Interpretare un avvio remoto dopo una risposta persa {#remote-start-evidence}

Una connessione interrotta lascia aperte due domande distinte. Il nodo ricevente ha avviato l'applicazione? Il controller può confermare quale release è in esecuzione? Controlla la ricevuta di avvio del ricevente, il numero di applicazioni online e lo stato di salute dell'applicazione prima di ripetere un avvio.

Il controller può leggere la diagnostica con ambito specifico del ricevente dopo la perdita di una risposta SSH. Distingue tra un risultato in sospeso, un timeout, una connessione al demone persa e una configurazione modificata. Un avvio parziale può includere il numero di applicazioni online. L'output raw della CLI rimane sul nodo ricevente.

Il provisioning può attendere fino a due minuti quando gli unici controlli non ancora completati sono i primi probe di salute Docker. Verifica le stesse identità dei container e il risultato completo del provisioning prima dell'installazione dell'applicazione.

### Fissare uno stack locale {#pin-a-local-stack}

Uno stack locale può mantenere il codice della propria applicazione separato dal checkout dello sviluppatore. La release selezionata identifica l'archivio e il manifest utilizzati per gli avvii futuri. La configurazione del progetto registrato continua a fornire le directory di lavoro, l'ambiente, le posizioni dei dati e l'infrastruttura. Uno stack che non ha mai selezionato una release continua ad avviarsi dal proprio albero di lavoro.

L'ammissione confronta gli input sorgente della configurazione con il commit della release. Gli import relativi possono raggiungere configurazioni sorelle o file condivisi ovunque nello stesso repository; tali file e le directory di configurazione distribuite partecipano al controllo. Un collegamento simbolico utilizzato e il relativo target risolto partecipano entrambi: modificare solo il collegamento non può selezionare silenziosamente un'altra configurazione con byte correnti identici. Ogni collegamento utilizzato deve essere tracciato, inclusi i collegamenti nei percorsi delle directory; il suo target risolto deve rimanere all'interno dello stesso repository e non può essere un input sorgente ignorato. Le stesse regole valgono per i collegamenti utilizzati dai file di configurazione distribuiti. Collegamenti non tracciati o che escono dal repository, target ignorati, codice importato al di fuori del repository e sorgenti all'interno di un submodulo Git senza un proprio binding verificato rifiutano l'ammissione.

Un errore nell'inventario degli input arresta la preparazione; non riduce silenziosamente l'insieme dei file verificati. I normali file di runtime ignorati, come i segreti locali della macchina letti esplicitamente dalla configurazione, rimangono input di runtime i cui byte non vengono verificati rispetto al commit della release. Questa eccezione non rende ammissibili il codice importato ignorato o il target ignorato di un symlink utilizzato. Una ricevuta dei sorgenti non attesta ogni file o servizio esterno che il codice di configurazione attendibile può leggere.

1. Compila la release del progetto per il target di esecuzione locale. Ogni applicazione richiede un entry point impacchettato e un grafo completo delle dipendenze di produzione. Le app bootstrap devono risolvere il proprio adattatore Titan e Omnitron compatibile. Per impostazione predefinita il bootstrap impacchettato è `dist/bootstrap.js`. Imposta `releaseEntry` dell'app per selezionare un diverso file JavaScript compilato all'interno del suo pacchetto.
2. Esegui `omnitron --json stack prepare-release <project> <stack> <release>`.
   La preparazione verifica gli archivi e li prepara in una directory privata.
   Può essere eseguita mentre lo stack serve traffico. Una preparazione riuscita può
   segnalare `prepared: true`, `ok: false`, `state: "requires-stop"`. I file sono
   pronti, ma le applicazioni attive utilizzano ancora il codice precedente.
   Per uno stack locale con owner indipendente, `declarations: "refresh-required"`
   indica che il controller necessita delle dichiarazioni di questo specifico candidato
   prima di poter esaminare la preservazione. Un amministratore esegue
   `omnitron topology refresh <project> <stack> --release <release>` mentre il
   deployment corrente è attivo. Ispeziona eventuali errori di acquisizione per singola applicazione.
   Ricontrolla l'ammissione ed esegui `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` per esaminare le risorse effettive prima di
   pianificare l'arresto. Un posizionamento che richiede un arresto continua a segnalare tale stato.
3. Registra la selezione corrente da `omnitron --json stack status <project> <stack>`
   e concorda una finestra di manutenzione per l'applicazione. Per mantenere in esecuzione i database
   e gli altri container dello stack, esamina
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi
   esegui la stessa modalità con `--review <digest>`. Questo arresta le applicazioni,
   disabilita la ripresa automatica e preserva la titolarità dell'infrastruttura e la
   release selezionata. Conferma ogni ricevuta di arresto prima di procedere. Ometti
   `--keep-infrastructure` solo quando il piano esaminato include la rimozione dei container.
   Mantieni disponibile la release precedente o l'albero di lavoro per il ripristino.
4. Esegui `omnitron stack start <project> <stack> --release <release>`. Verifica
   la disponibilità dell'applicazione e i controlli di salute specifici dei sorgenti. Un semplice
   avvio successivo, incluso il ripristino del controller, seleziona lo stesso manifest. I ricaricamenti
   del progetto preservano l'entry fisica della release.

Il controller memorizza l'ID selezionato e lo SHA-256 del manifest in SQLite. L'owner mantiene le applicazioni isolate mentre le loro definizioni cambiano. Se l'owner perde una conferma durante il passaggio, ispeziona lo stack prima di emettere un avvio esplicito per completare l'operazione. Contenuti della release modificati o mancanti bloccano l'avvio.

Prima di testare il ripristino da arresto anomalo del controller, verifica che `execution.recovery.status` sia `ready` per la nuova generazione. L'arresto o l'avvio di un'applicazione invalida il certificato precedente. Un arresto anomalo prima del certificato successivo lascia l'owner residente a servire le proprie applicazioni e il supervisore in attesa di riconciliazione. Consulta [Ripristino dopo un arresto anomalo del backend](./backend-handoff.md#recovery-after-a-backend-crash).

Per eseguire il rollback, conferma che le applicazioni interessate siano state arrestate ed esegui lo stesso comando di avvio con l'ID della release precedente. Se il sorgente originale era l'albero di lavoro, usa `omnitron stack start <project> <stack> --working-tree`. La scelta influisce sui riavvii successivi. Le migrazioni di database, le scritture esterne e gli eventi arrivati durante l'inattività richiedono un proprio piano di compatibilità e ripristino. Un rollback del codice non ripristina quei dati.

Un pin locale richiede un execution owner indipendente connesso su macOS o Linux e il digest dell'eseguibile Node registrato in fase di build. Un'allocazione di proprietà di un altro controller prende la propria release da quel controller. Un gateway locale che serve una directory statica mutabile dell'albero di lavoro non può utilizzare questa selezione della release. Un'applicazione che dipende da uno script o da un symlink esterno all'archivio deve impacchettare tale dipendenza prima di poter essere fissata.

### Modificare le applicazioni di uno stack locale {#changing-a-local-stacks-applications}

Utilizza la stessa preparazione della release, lo stesso arresto esaminato e lo stesso avvio esplicito quando uno stack locale aggiunge o rimuove applicazioni. Uno stack di sviluppo non fissato utilizza lo stesso contratto dell'owner con la propria configurazione registrata. L'owner deve annunciare `stoppedStackReconciliation@1`. `stack prepare-release` della CLI e l'ammissione della release nella Console mostrano quali registrazioni mantenute verranno ritirate. Un owner meno recente segnala l'aggiornamento dell'owner richiesto prima che la release selezionata cambi.

1. Conserva la configurazione, la release e il piano di ripristino dei dati precedenti. Prepara la nuova configurazione e la nuova release, inclusi gli archivi completi dei producer per qualsiasi applicazione importata. Il solo hash dello script di un worker condiviso non fissa l'SDK che importa.
2. Esamina e completa un arresto dell'**intero vecchio stack**. Il suo inventario mantenuto include le applicazioni già rimosse dalla configurazione di destinazione. Usa `--keep-infrastructure` quando i suoi database e altri container devono rimanere.
3. Avvia esplicitamente la nuova release. L'owner verifica le esatte generazioni arrestate, elimina i watcher dei sorgenti obsoleti, aggiorna le definizioni mantenute e ritira le registrazioni al di fuori del grafo di destinazione. Quindi ammette il normale avvio ordinato per dipendenze. Log, artefatti e infrastruttura vengono preservati.
4. Verifica la release osservata e lo stato di salute di ogni applicazione. Dopo un'interruzione del controller, ispeziona lo stato effettivo dell'owner e riprova esplicitamente l'avvio selezionato. Il ripristino a freddo legge la stessa selezione SQLite. L'avvio iniziale e la ripresa automatica non rimuovono mai autonomamente le applicazioni mantenute.

Per il rollback, arresta lo stack corrente, ripristina la configurazione precedente e seleziona esplicitamente la sua release precedente. Le registrazioni ritirate in precedenza vengono ricreate da quegli artefatti sigillati originali. Un piano obsoleto, un'uscita di processo non confermata, un'operazione incompleta o una scrittura durevole fallita bloccano la transizione; non vengono trattati come una rimozione riuscita.

Per espansioni reversibili di una singola applicazione su un destinatario che annuncia `stoppedStackReconciliation`, `omnitron stack check-release` e `omnitron stack start` accettano `--infrastructure preserve --add-application <name>` (per una app indipendente senza dipendenze di avvio o migrazioni) e `--return-expansion <digest>` (con `--deployment-review`) per tornare indietro in modo pulito.

Uno stack di sviluppo separato può quindi fornire HMR mentre uno stack di servizi condivisi mantiene il proprio grafo dei producer sigillato. La suddivisione di uno stack misto esistente richiede comunque un arresto esaminato di tutte le applicazioni appartenenti a quel vecchio stack. Ciò non fornisce un arresto o una selezione della sorgente persistente pubblica per singola applicazione, e non rende sicuro un passaggio dell'intero stack senza esaminare i servizi condivisi interessati.

### Modalità di sviluppo e release selezionata {#development-mode-and-a-selected-release}

Uno stack locale può eseguire il proprio albero di lavoro registrato oppure una release selezionata.
Un host locale, un checkout del progetto usato come `cwd` e `watch: true` non implicano
che il codice in esecuzione provenga da quel checkout. Verifica l'identità della
release osservata e il punto di ingresso di ciascuna applicazione. Un server web statico pacchettizzato non
esegue Vite né fornisce HMR; modificare il checkout non può aggiornare quel server.

L'attuale selezione persistente si applica all'**intero stack**.
`stack start --working-tree` modifica gli avvii successivi per tutte le sue applicazioni e
richiede un arresto verificato di quello stack. `project reread` preserva una release
selezionata. Attualmente non esiste una commutazione durevole per singola applicazione tra codice dell'albero di lavoro
e codice di release. Non sostituire un payload installato né ridefinire privatamente una voce
dell'owner per simularne una: ciò aggira la selezione e può andare perso durante il ripristino.

Una transizione affidabile per singola applicazione richiede la stessa selezione persistente della sorgente
in fase di avvio, rilettura e diagnostica, insieme a una transizione dell'owner circoscritta alle
applicazioni selezionate. Deve preservare le altre identità di processo, sopravvivere a
un'interruzione del controller e conservare la sorgente precedente per il rollback. Finché tale
contratto non sarà implementato e qualificato, uno stack che contiene servizi scientifici o di
produzione condivisi non deve essere commutato in modalità di sviluppo come correzione per il frontend.

### Usare un'applicazione da un altro progetto {#use-an-application-from-another-project}

Un consumer può fissare un'applicazione da una release producer compilata in modo indipendente.
La release producer deve già esistere nell'archivio delle release del controller. Ottieni
il suo ID e il `manifestSha256` esatto con `omnitron --json release show <release-id>`;
la Console mostra lo stesso digest sotto **Releases → Built with → Manifest SHA-256**.
Registra entrambi i valori nella configurazione del consumer:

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

Compila il consumer tramite il normale comando `omnitron release build`. Esso
verifica i gate del producer, la dimensione e il digest dell'archivio, il punto di ingresso congelato, la sorgente del pacchetto
e il target di esecuzione. Un vecchio archivio privo di questi record non può essere importato.
Un alias del consumer cambia il nome dell'applicazione nel proprio stack; non ricompila
l'archivio né sostituisce l'SDK del producer. Il consumer trasporta i byte esatti del manifest del producer
e il relativo archivio, quindi rimane autonomo anche se la release producer
autonoma viene successivamente rimossa dall'archivio. Le importazioni annidate preservano ogni
riferimento al producer e i relativi risultati indipendenti dei gate.

In **Releases → Artifacts**, espandi la sorgente di un'applicazione per vedere il repository
e il commit del producer, il commit dell'SDK, il target e la catena di manifest. L'output testuale e JSON della CLI
mostra la stessa origine per singola applicazione. I campi di sorgente di primo livello del consumer
continuano a descrivere la propria build. Questi sono input di build registrati; le osservazioni
correnti di avvio rimangono in **Deployment state**.

Le applicazioni importate utilizzano attualmente l'installazione verificata di release **locali**.
Prepara e seleziona la release consumer come descritto sopra. L'eseguibile Node,
l'ABI e la piattaforma del producer devono corrispondere all'execution owner locale, e il suo
adapter e le sue dipendenze devono rimanere all'interno dell'archivio. La sua directory di lavoro predefinita
è il pacchetto installato. Un `cwd` esplicito può indicare dati mutabili esterni,
ma non deve reintrodurre codice di runtime o dipendenze da un checkout di sviluppo.
Una voce `releaseFrom` non può inoltre sovrascrivere `bootstrap`, `script`,
`releaseEntry`, `releaseRoot` né abilitare un watcher.

La preparazione verifica il codice senza eseguire il bootstrap del producer. I dettagli sui prerequisiti
e sulla topologia rimangono sconosciuti finché la sua dichiarazione non è disponibile attraverso il
normale ciclo di vita dell'applicazione; un'importazione non risolta viene segnalata esplicitamente.
Quando si sostituisce una release selezionata, i controlli di migrazione confrontano il pacchetto producer
effettivo e i suoi file di migrazione esistenti. La mancanza della provenienza precedente o la modifica di
migrazioni già applicate bloccano l'aggiornamento.

Il deployment remoto di un'applicazione importata viene rifiutato prima delle modifiche di provisioning o
registrazione. Richiede dichiarazioni di deployment acquisite dal producer e un
owner remoto compatibile; un'importazione locale non conferisce tali capacità.
Gli owner locali più vecchi possono eseguire il pacchetto verificato senza segnalare alcuna ricevuta di
avvio. La release selezionata e i file ispezionati rimangono prove utili, ma
nessuno dei due viene presentato come un'identità di processo corrente confermata.

### Montare un artefatto di release in un servizio Docker locale {#mount-a-release-artifact-in-a-local-docker-service}

Usa `infrastructure.artifactVolumes` quando un servizio, come un gateway, ha bisogno di
file distribuiti in un artefatto applicativo. Ad esempio, un gateway può servire la
directory `dist/public` di un'applicazione fissata chiamata `web`:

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

Dichiara `web` in `apps`. Imposta `enabled: false` quando il gateway serve i suoi
file e lo stack non deve avviare alcun processo web. Il builder della release include
l'artefatto referenziato, verifica la dichiarazione di mount e registra eventuali
programmi di migrazione dichiarati. La compilazione della prima release consumer non richiede alcuno
stack in esecuzione né alcuna installazione consumer esistente.

Prima di avviare lo stack, prepara e seleziona la release consumer. Omnitron
verifica il payload installato e monta la sua directory in sola lettura su `target`.
La diagnostica dello stack nella CLI e nella Console indica l'applicazione, il servizio e il target
ancora in attesa di selezione. La topologia può mostrare il servizio dichiarato prima che il suo
artefatto venga installato.

### Leggere l'origine dell'applicazione in esecuzione {#read-the-executing-applications-origin}

Un'applicazione pacchettizzata può usare il punto di ingresso pubblico `@omnitron-dev/omnitron/runtime`
per associare il proprio output durevole ai byte ammessi per il suo avvio.
Il normale bootstrap di Omnitron fornisce `RUNTIME_CONTEXT` tramite l'iniezione delle dipendenze
di Titan prima che i provider eager vengano inizializzati. Ciò non aggiunge alcuna dipendenza da
Omnitron a Titan stesso.

`InstalledRuntimeContext` ha due stati espliciti:

| Stato | Significato | Comportamento dell'applicazione |
| --- | --- | --- |
| `verified` | Il punto di ingresso compilato, il payload installato, il binding dell'SDK, l'eseguibile Node e le opzioni consentite corrispondono alla ricevuta di installazione privata. | Registra l'identità del producer e del consumer insieme al nuovo output. |
| `unavailable` | Lo sviluppo o un'installazione legacy non dispone di un contratto di origine compatibile. | Segnala una provenienza sconosciuta oppure rifiuta un'operazione che la richiede. |

Metadati malformati, un payload modificato o un runtime non corrispondente generano
`RuntimeOriginVerificationError`. Questi errori non diventano mai un contesto non
disponibile. I processi figli di bootstrap verificati devono caricare i moduli compilati dalla stessa
installazione controllata. Lo sviluppo sull'albero di lavoro mantiene il proprio percorso di caricamento ordinario.

Il contesto verificato contiene `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256` e `observedAt`. Gli artefatti importati conservano la
release, il manifest, l'archivio, il commit di progetto e il commit SDK del producer originale.
Il consumer registra separatamente la release selezionata e l'alias dell'applicazione.
La preparazione locale e la generazione della ricevuta remota utilizzano la stessa mappatura dell'origine.
Quando un owner compatibile verifica un binding del consumer, la CLI e la Console raggruppano le sue
applicazioni sotto quella release selezionata e mantengono ciascun producer originale nelle
prove espanse. Producer diversi all'interno di una stessa release consumer non vengono quindi
scambiati per deployment in conflitto. Prove del consumer mancanti o malformate
non diventano mai una selezione confermata; le ricevute di avvio legacy mantengono il loro significato
originale.
Le importazioni remote restano soggette alle restrizioni di deployment descritte sopra.

`ownerAttestation` è esplicitamente `null`: la verifica del payload all'avvio non è una
ricevuta di avvio del process owner né una verifica continua della memoria in esecuzione. Un
owner più vecchio può eseguire l'applicazione mentre la sua identità di avvio rimane
non segnalata. L'SDK dell'applicazione non può aggiungere capacità dell'owner non supportate.

Per uno script compilato autonomo, chiama `verifyInstalledRuntime(new URL(import.meta.url))`
prima di iniziare il lavoro. Questo verifica il punto di ingresso effettivo dello script; le variabili d'ambiente,
il Git HEAD di un checkout sorgente e la versione di un pacchetto non sono sostituti validi.
I DTO lato browser possono usare `ArtifactIdentity`, `assertArtifactIdentity` e
`parseArtifactIdentity` da `@omnitron-dev/omnitron/runtime/identity` senza
importare API di filesystem o di processo. Il parsing convalida i sei campi di identità;
non ammette un artefatto né dimostra che un chiamante abbia fornito metadati veritieri.

Per un raccoglitore di dati, effettua il commit di una sessione di ingestione con questo contesto prima di aprire
uno stream esterno e preserva tale identità di sessione attraverso l'elaborazione a valle.
Non rietichettare righe storiche o messaggi di un altro producer con il runtime dell'aggregatore
corrente. Mantieni esplicita l'assenza di prove storiche.

### Pacchettizzare una release specifica del progetto {#package-a-project-specific-release}

Usa il punto di ingresso headless `@omnitron-dev/omnitron/release-archive` quando un
progetto aggiunge il proprio manifest firmato o artefatti nativi. Popola una nuova directory
di staging con i file approvati, quindi genera gli hash prima di aggiungere il tuo manifest.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rifiuta i symlink. Il writer dell'archivio supporta anche collegamenti
relativi interni per i grafi delle dipendenze, ordina le voci, preserva i bit di eseguibilità
e rimuove i timestamp del filesystem. La creazione esclusiva protegge una release esistente
quando due builder terminano contemporaneamente.

## Compilare e ispezionare {#build-and-inspect}

Registra il progetto ed esegui il commit del relativo file `pnpm-lock.yaml`. Il commit del progetto selezionato determina il modo in cui il controller ottiene il framework.

- **Registry dei pacchetti.** Dichiara `@omnitron-dev/omnitron` in un importer del workspace.
  Il controller risolve la configurazione del registry del progetto, confronta gli archivi originali
  con i digest SHA-512 del lockfile, verifica il relativo commit sorgente comune
  e controlla i file dei pacchetti installati. Non è necessario un checkout affiancato
  di Omnitron. Gli archivi devono contenere un `gitHead` completo; i pacchetti più vecchi privi
  di tale evidenza non possono stabilire il proprio commit del framework. Le credenziali del registry
  appartengono alla configurazione del package manager, non al manifest della release.
- **Archivi del framework sotto commit.** Un workspace può fissare in Git dei tarball locali
  del framework. Fornisci il commit sorgente esatto con `--omni-commit <sha>`.
  Il release builder compila in modo indipendente quel commit dalla sorgente selezionata,
  confronta il contenuto dei pacchetti con gli archivi, verifica i relativi digest SHA-512
  nel lockfile e controlla i file dei pacchetti installati. Non è obbligatorio alcun provider
  di hosting né alcun nome di branch. Un manifest scritto dal progetto consumatore non può
  stabilire da solo l'origine del pacchetto.
- **Checkout collegato.** Per lo sviluppo del framework, punta i collegamenti del workspace a un
  singolo checkout di Omnitron. Il controller compila i pacchetti collegati a partire dal relativo
  clone pulito. Mescolare pacchetti del framework collegati e pacchetti provenienti dal registry fa fallire la build.

### Leggere il risultato della build {#read-the-build-result}

Un manifest conservato significa che il packaging è terminato; non significa che la release abbia
superato i propri controlli. La CLI e la Console interpretano gli stessi esiti registrati per gate e artefatti.
`release build` esce con **0** solo quando ogni controllo registrato è stato superato e nessun artefatto
ha fallito, con **1** per un controllo o artefatto fallito e con **2** quando i controlli sono assenti o
incompleti (inclusi `--skip-gates`, timeout e controlli terminati forzatamente). Un fallimento ha la
precedenza sui controlli incompleti. I segnali e le eccezioni di build precedenti mantengono
i consueti codici di uscita diversi da zero.

La Console contrassegna una build non riuscita come fallita, mostra il motivo specifico del gate o
dell'artefatto e conserva l'ID della release, il manifest, i log e i singoli risultati per la
diagnosi. Il superamento dei controlli di build non autorizza il deployment: l'ammissione di destinazione,
sorgente, runtime, ruolo e ciclo di vita viene comunque eseguita al momento della selezione della release.

### Scegliere una sorgente SDK {#choose-an-sdk-source}

La posizione del repository e l'attendibilità sono aspetti distinti. Omnitron utilizza Git anziché
le API di un provider di hosting per ispezionare la cronologia dei sorgenti. GitHub, GitLab, server
privati, mirror e repository locali utilizzano lo stesso contratto. Il repository del pacchetto
ufficiale è un valore predefinito fornito dai relativi metadati, non un requisito della
piattaforma.

Mantieni i valori predefiniti del progetto accanto ai gate di release esistenti nel file
`package.json` del workspace:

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

`repository` seleziona la sorgente effettiva dell'SDK. `ref` è facoltativo: un
`refs/heads/...` completo richiede che il commit esatto appartenga a quel branch; un
`refs/tags/...` completo richiede che corrisponda a quel tag. Ometterlo non implica `main`.
La configurazione viene letta dal commit del progetto selezionato. La selezione segue un unico
ordine: un override di build, `omnitron.framework` sottoposto a commit e infine i metadati del
repository del pacchetto del framework bloccato nel lockfile. I pacchetti legacy privi di metadati del
repository utilizzano il repository dichiarato dal pacchetto builder. Lo sviluppo collegato utilizza
il proprio checkout collegato a meno che non venga selezionata una sorgente esplicita. Una configurazione
esplicita non valida fallisce anziché selezionare silenziosamente un'altra sorgente.

Un override esplicito per singola build sostituisce tale selezione:

Tramite Console o RPC, selezionare un altro repository SDK o fornire un qualsiasi
override d'ambiente non vuoto richiede una sessione amministratore attiva e un intento
di audit durevole prima dell'avvio della build. Gli script sorgente e le impostazioni
d'ambiente per Git, package manager o interpreti possono eseguire codice come
utente del sistema operativo del controller. L'audit registra i nomi delle variabili d'ambiente, mai i loro
valori. Un oggetto d'ambiente vuoto non costituisce un override.
Gli operatori possono comunque compilare i progetti registrati utilizzando le impostazioni sorgente sottoposte a commit
e l'ambiente esistente del controller. La CLI locale opera con l'accesso esistente dell'utente
del sistema operativo invocante; la validazione dell'ambiente continua ad applicarsi.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Le integrazioni e i moduli nel browser possono validare la stessa richiesta con la funzione pura
`parseFrameworkSource` da `@omnitron-dev/omnitron/release-source`.
Restituisce il contratto `FrameworkSource` e rifiuta campi sconosciuti, ref
ambigui e credenziali; non scarica codice né concede l'autorizzazione alla build.

La finestra di dialogo di build della Console espone le stesse opzioni sotto **SDK source**. Le build
ordinarie non richiedono campi aggiuntivi. CLI e Console segnalano il repository selezionato, il ref
e il commit esatto nell'avanzamento della build. Gli override vengono registrati con la richiesta di build e
il manifest risultante conserva il repository risolto, il commit esatto e l'eventuale
ref richiesto. La Console disabilita gli override in assenza di accesso amministratore attivo o
quando un controller più vecchio non segnala il supporto; tali controller mantengono il
comportamento precedente di selezione della sorgente.
Le credenziali devono restare nell'agente SSH o nel credential helper di Git; gli URL contenenti
password o token HTTP vengono rifiutati prima di registrare la richiesta nei log.

I download dal registry utilizzano la configurazione, l'autenticazione e il client HTTP propri di pnpm.
Il workspace pulito selezionato fornisce `pnpm-workspace.yaml` e `.npmrc`; la configurazione
utente fornisce le credenziali, inclusi i comandi `tokenHelper` riservati all'utente.
I registry per scope, le opzioni TLS e proxy seguono la stessa precedenza dell'installazione
frozen. La verifica del download non esegue mai hook del ciclo di vita dei pacchetti o `.pnpmfile`.
I byte compressi originali devono corrispondere allo SHA-512 sottoposto a commit prima che il loro
contenuto possa stabilire l'identità del pacchetto.

Esegui il controller in un ambiente ordinario privo di reindirizzamenti di repository o oggetti
Git come `GIT_DIR` o `GIT_OBJECT_DIRECTORY`. La verifica dei sorgenti rifiuta
questi override perché possono modificare il repository ispezionato. L'esecutore della
release eredita le chiavi dell'ambiente circostante. Una richiesta interna al registry
che richiede la rimozione di una chiave viene rifiutata prima di avviare un worker; un ambiente
parziale non viene trattato come un ambiente di processo isolato. I credential helper di Git
e la configurazione SSH restano disponibili.

### Compilare da sorgenti locali {#build-from-local-sources}

Il checkout Git locale del progetto registrato fornisce il commit selezionato; non è necessario
un servizio di hosting del progetto raggiungibile per clonare tali input locali.
Utilizza esplicitamente un repository SDK locale quando il relativo commit è disponibile solo sulla
macchina di build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Il builder crea comunque cloni puliti, esegue l'installazione frozen e i gate
dichiarati e verifica il contenuto degli archivi. Sono necessarie dipendenze già preparate o un registry
accessibile; scegliere Git locale non rende disponibili i pacchetti mancanti.
Per una build completamente offline, prepara prima tali dipendenze e le eventuali fixture dei gate.

La pubblicazione dei sorgenti è un'osservazione separata effettuata al momento della build. Un repository locale
può essere un input di build valido senza essere pubblicato in remoto. Un errore di rete
o un'ascendenza non disponibile risulta **non verificato**, non è la prova che un commit non sia
pubblicato. I soli branch di tracciamento remoto nella cache non stabiliscono la pubblicazione.
La policy `release.requireOnRemote` dello stack decide se la pubblicazione remota confermata
è necessaria per il deployment. Quando è omessa o impostata su `false`, la pubblicazione
non è un prerequisito; una release deve comunque soddisfare ogni altro requisito.
Un valore `true` esplicito resta vincolante, anche per i producer importati. Gli override della
sorgente non saltano i gate, i controlli di checksum o tale policy. Questi stati non indicano mai dove è in
esecuzione un'applicazione. L'uso offline richiede inoltre che le sorgenti selezionate, le dipendenze
e i gate dichiarati siano disponibili in quell'ambiente.

Nella Console, **Releases → Built with** e il comando CLI `omnitron release show`
identificano la sorgente del framework e il conteggio dei pacchetti. Usa `--json` sulla CLI per
ispezionare le versioni npm e i digest di integrità registrati. Su uno stack remoto, una
release da registry richiede un execution owner verificato e un target Node compatibile.
Il relativo SDK applicativo rimane l'esatto grafo impacchettato identificato dal producer;
non deve necessariamente condividere il commit SDK dell'owner. Un aggiornamento del solo backend può
lasciare un owner più vecchio alla guida delle applicazioni.

L'ammissione della release ottiene le evidenze native attraverso le stesse credenziali SSH
registrate, la stessa verifica dell'host e lo stesso endpoint Netron privato usati per l'installazione.
Non deduce la compatibilità dalla versione pubblica del demone né richiede che un'applicazione
utilizzi l'SDK del controller. L'attuale probe remota per l'owner gestito
supporta le installazioni Linux systemd; l'installazione locale verifica il proprio
owner residente e l'eseguibile nativo sull'host locale. Una modifica dell'owner o della concessione
del controller invalida la prova. Un owner non disponibile, un target incompleto o un demone
accoppiato producono un rifiuto prima di qualsiasi migrazione o riavvio dell'applicazione. Ripara
la condizione segnalata e ripeti il controllo della release; modificare un marcatore di build non
stabilisce la compatibilità.

Fissa `--project-commit` per riprodurre una build. Per le sorgenti collegate,
`--omni-commit` seleziona una revisione. Per i pacchetti del registry controlla il commit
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
Il deployment conserva le directory di build montate dai gateway in esecuzione e arrestati,
inclusi i gateway più vecchi che montano direttamente una build. Un collegamento
`current-<project>-<stack>` mancante non identifica un'altra build: il mount originale
rimane protetto dalla pulizia di conservazione. Le schede del browser esistenti mantengono
l'accesso ai propri asset con hash del contenuto quando viene pubblicata una build più recente.

`--keep-source` conserva i clone di build dopo il successo. `--skip-gates` registra
i gate come non eseguiti; non produce una release verificata adatta a uno
stack che richiede tali gate.

Per eseguire i controlli esistenti del workspace come gate di release, dichiara i nomi dei relativi script
nel file `package.json` del workspace. Ad esempio, imposta
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
quando esistono entrambi gli script. Ciascuno viene eseguito tramite `pnpm run` in ordine con una
scadenza per singolo gate (`1..1440` minuti interi; i gate non elencati usano il valore predefinito di `120` minuti e
ogni `GateOutcome` registra `timeoutMs`). Nomi di gate sconosciuti o timeout fuori
intervallo fanno fallire sia l'anteprima sia la build, e il builder riverifica la policy dei
gate fissata in Git e i corpi degli script prima di ogni gate. Uno script fallito o interrotto
lascia ogni gate successivo contrassegnato come `not-run`. Usa una sola definizione di gate per workspace.
Un progetto che fornisce sia questo elenco (o `gateTimeoutMinutes`) sia
`scripts/gates.mjs` fallisce la validazione.

Leggi i risultati dei gate e l'elenco degli artefatti prima del deployment. Il manifest
descrive ciò che è stato compilato; l'audit trail del demone descrive quale release
ha adottato uno stack.

## Capire cosa è stato compilato e cosa è in esecuzione {#understand-what-is-built-and-what-is-running}

Un progetto possiede più stack. Una release è una build archiviata che può essere distribuita su diversi stack; compilarla o scaricarla non avvia alcuna applicazione. Tieni separate queste osservazioni:

| Evidenza | Cosa stabilisce |
| --- | --- |
| Manifesto della release | Commit sorgente, gate di build e artefatti pacchettizzati |
| Inventario attuale dello stack | Stato osservato dei processi, conteggio delle applicazioni e raggiungibilità dei nodi |
| Ultimo deployment registrato | L'ultimo record di audit `stack.start` per quello stack |
| Attestazione | Cosa hanno misurato i probe, su quale stack e in quale momento |
| Snapshot della pubblicazione Git | Il risultato registrato della pubblicazione dei sorgenti al momento della build; le nuove build interrogano l'origin dichiarato |

In Console, seleziona il progetto e apri **Release**. **Stato del deployment** elenca i relativi stack, il posizionamento, il numero di applicazioni in esecuzione/configurate e l'ultimo deployment registrato. La stessa vista compare nei dettagli della release e dello stack. I collegamenti tra stack e release mettono in relazione queste viste. L'elenco degli artefatti conteggia l'archiviazione sul controller, all'interno del filtro di progetto selezionato; non rappresenta un conteggio dei deployment attivi. **Carico host elevato** registra un carico medio a cinque minuti dell'host di build superiore al numero di core della CPU al termine delle verifiche; i risultati dei gate restano separati.

Ad esempio, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrivono due stack configurati in cui solo lo stack remoto è in esecuzione. Una release storica accanto a `test` non dimostra che quei processi utilizzino ancora quella build dopo aggiornamenti successivi. I proprietari aggiornati segnalano ricevute di avvio verificate: l'ID della release, lo SHA-256 del manifesto originale, lo SHA-256 dell'artefatto, l'ID di avvio e l'ora di verifica viaggiano insieme a ogni osservazione del processo. Console mostra **Release di avvio verificata** solo quando ogni applicazione osservata in esecuzione dispone di evidenze di avvio complete e coerenti. Peer mancanti, proprietari legacy, manifesti in conflitto e release miste restano espliciti. Una ricevuta identifica l'artefatto ammesso all'avvio; non ispeziona continuamente il codice già caricato in memoria. Non dedurre mai l'identità di avvio dall'ultimo record di audit, dal nome di una directory o da un marcatore della cache di build. Un nodo non raggiungibile o una richiesta di inventario fallita rimane sconosciuto, non arrestato o vuoto. Le ricevute di avvio si fidano del nodo, del proprietario del processo e del filesystem locale; non sono attestazioni remote firmate contro un host compromesso o un altro processo con gli stessi privilegi dell'utente del sistema operativo.

Il proprietario segnala inoltre la `generation` corrente dell'applicazione, indipendentemente dal `launchId` della ricevuta. Il lettore condiviso richiede che questi corrispondano quando il proprietario fornisce una generazione. Questo copre thread worker, pool di processi e applicazioni solo worker che non hanno un singolo PID principale; `pid: null` non significa che tale applicazione si sia arrestata. La sostituzione di un processo figlio invalida la ricevuta corrente. Per le applicazioni installate, la sostituzione automatica ripete la verifica originale dell'eseguibile e dell'ambiente del loader prima dello spawn. Una volta stabilizzata l'appartenenza al gruppo, il proprietario ricontrolla la release installata e conferma esclusivamente i processi figli del supervisore e i worker del pool esatti e attivi osservati durante l'intera verifica. Un file modificato, un'ammissione fallita, un worker mancante o un arresto concorrente mantiene esplicitamente la motivazione **non segnalato**. Il normale riciclo dei worker può quindi riacquisire una ricevuta verificata senza riavviare l'intera applicazione. Un ridimensionamento completato parzialmente può confermare i membri effettivi; la readiness e il numero di worker richiesti restano osservazioni separate.

Una generazione obsoleta o malformata non può essere salvata da un PID positivo. I proprietari più vecchi privi di generazione mantengono la lettura basata sul PID; le applicazioni prive di un PID principale restano **non segnalate** finché un proprietario aggiornato non può osservarne l'avvio. Un aggiornamento del solo backend non può inventare queste evidenze mancanti. Per gli stack distribuiti, ogni replica fisica porta con sé la propria generazione e ricevuta; una riga aggregata non sostituisce mai una replica non disponibile.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Questo comando di sola lettura utilizza lo stesso modello di Console. L'uscita `0` indica che le osservazioni disponibili risolvono il report; `2` indica evidenze incomplete, inclusa una release corrente non segnalata o cronologia/inventario non disponibili; `1` indica un errore del comando. L'output JSON separa `inventory`, `history` e `runningRelease` per singolo stack. Gli output JSON più vecchi di `list` e `show` mantengono `deployedOn` per compatibilità e ne identificano il significato tramite `deploymentEvidence: "audit-history"`.

Quando mancano le evidenze di avvio o un'installazione potrebbe essere cambiata, usa **Ispeziona i file installati** nella riga Stato del deployment dello stack, oppure `--inspect-installed` nella CLI. Si tratta di un'operazione esplicita di sola lettura disponibile per chi ha permessi di visualizzazione; non viene mai eseguita durante il polling dello stato e non riavvia mai le applicazioni. Il nodo associa la lettura a osservazioni recenti del proprietario riguardanti processo, ora di avvio ed entry point, quindi calcola l'hash degli archivi conservati e del bootstrap corrente. Il controller confronta SHA-256 **e conteggio dei byte** dell'archivio rispetto a ogni manifesto di progetto corrispondente.

Il risultato separa una release di base conservata dalle modifiche installate. Un bootstrap alterato o una build del framework segnalata diversa è **modificato**. Gli archivi riutilizzati possono corrispondere a più release: tutti i candidati restano visibili come ambigui. Sulle installazioni congelate, `InstalledArtifactObservation` può anche includere fino a due `retentionPins` (`{ releaseId, manifestSha256 }` dalla ricevuta privata v2, azzerati in caso di `changed-during-inspection`) esclusivamente come suggerimenti positivi di conservazione — mai come prova del codice caricato e mai come permesso per eliminare release prive di pin. Un bootstrap corrispondente è solo una verifica parziale dell'installazione; altri file e la memoria caricata non sono stati dimostrati. Le osservazioni su disco non creano mai ricevute di avvio. Archivi mancanti, backend dei nodi non supportati, build stamp non disponibili, errori di catalogo e modifiche durante l'ispezione restano espliciti, anziché trasformarsi in una falsa corrispondenza. Il JSON aggiunge una raccolta `installed` separata senza modificare `runningRelease`; modifiche, ambiguità o ispezioni incomplete terminano anch'esse con codice `2`.

L'ispezione è limitata: una scansione per nodo, al massimo 32 handle applicativi, otto archivi per installazione, 512 MiB per archivio e 2 GiB di input archivio per nodo. I sottoprocessi di archivio hanno un limite temporale di dieci secondi e output limitato; il lavoro su disco del nodo ha un limite temporale di 45 secondi. Uno stack ispeziona al massimo 16 nodi con quattro richieste concorrenti e segnala eventuali nodi esclusi dal budget temporale. Installazioni più grandi o sorgenti mancanti richiedono un'indagine di integrità separata. Nessun percorso file, variabile d'ambiente o contenuto di archivio viene accettato dal visualizzatore.

L'etichetta neutra **Cronologia: test** indica un deployment registrato. **Git: pubblicazione registrata** significa che il manifesto ha registrato un risultato positivo di pubblicazione dei sorgenti. **Git: sorgente non pubblicato** significa che ha registrato un risultato negativo, incluso un sorgente esplicitamente locale. **Git: non verificato** significa che il builder non è riuscito a stabilire la pubblicazione. Queste etichette descrivono le evidenze dei sorgenti, non l'esecuzione su localhost, lo stato di caricamento sull'artifact-store o la disponibilità attuale di un server Git.

Le nuove build interrogano i branch e i tag attuali dell'origin dichiarato. I riferimenti remoti in cache da soli non possono stabilire la pubblicazione. I manifesti più vecchi conservano l'osservazione più debole del tracciamento remoto effettuata dal rispettivo builder; l'aggiornamento di Console non rafforza né riscrive quelle ricevute. Ricompila per ottenere la nuova osservazione. La policy di stack esistente `requireOnRemote` continua a valutare il risultato registrato in modo che un aggiornamento non invalidi silenziosamente le release fissate o il rollback.

Le configurazioni importate mantengono il proprio namespace di runtime. Lo stato del deployment unisce quel namespace al progetto/stack canonico e sceglie il record più recente. Record in conflitto o timestamp non validi restano un'incertezza esplicita; non è necessaria alcuna registrazione aggiuntiva del progetto.

L'entry point browser-safe `@omnitron-dev/omnitron/release-reading` esporta `isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` per altri client. Compone le API di stack e audit esistenti senza effettuare provisioning, avviare, arrestare o distribuire nulla; `preparationFromRun` e `deploymentConfirmed` rifiutano le esecuzioni di emissione o deployment i cui passaggi segnalano `remoteOutcome === 'unconfirmed'`.

## Identità delle dipendenze {#dependency-identity}

Per lo sviluppo locale dell'SDK, esegui `omnitron sdk init` per installare o aggiornare l'hook pnpm gestito. Gli override relativi `file:` e `link:` vengono risolti dal workspace consumer nel profilo di sviluppo, incluse le dipendenze transitive. Usa `omnitron sdk registry` per i pacchetti pubblicati oppure `omnitron sdk vendored` per gli archivi committati.

Il bundle locale trasporta i pacchetti del workspace e gli override locali degli archivi `file:`. Chiede a pnpm gli override effettivi, convalida il nome del pacchetto di ciascun archivio e ne registra versione e SHA-256 in `BUNDLE.json`. La destinazione installa esattamente quegli stessi byte. Un archivio mancante o un archivio esterno al proprio workspace sorgente fa fallire la build anziché selezionare silenziosamente il pacchetto pubblicato. La copia viene nuovamente verificata prima del completamento del bundle; la modifica di un archivio durante il pacchettizzamento fa fallire la build. I contenuti dell'archivio, la configurazione di risoluzione e i lockfile partecipano inoltre alla cache di build dell'applicazione, incluse le sostituzioni a parità di versione.

Le dipendenze dirette e le dipendenze opzionali usano lo stesso override dei consumer transitivi. Anche gli override di versione del registro vengono mantenuti. I binari specifici della piattaforma vengono installati sulla destinazione; un albero `node_modules` di macOS non viene mai copiato su Linux. Dopo aver pubblicato una dipendenza su npm, aggiorna la sua versione e il lockfile, rimuovi il relativo override locale dell'archivio e verifica un'installazione pulita prima del deployment.

### Verificare una dipendenza dal registro {#promoting-a-dependency-from-npm}

Per una release coordinata di Xec o Kysera, confronta ogni versione esatta con lo SHA-512 salvato dal publisher. Un caricamento accettato, un tag di distribuzione e un tarball scaricabile possono diventare visibili in momenti diversi. Scarica per nome del pacchetto e versione esatta da una cache pulita per utilizzare lo stesso indice di un'installazione. Se questa lettura restituisce `ETARGET` dopo che npm ha accettato il caricamento, conserva la ricevuta originale e riprova la lettura man mano che l'indice del registro si aggiorna.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Confronta lo SHA-512 dei byte scaricati sia con l'integrità del registro sia con la ricevuta di preparazione (Omnitron 0.4.49 fissa Xec `0.13.11` e Kysera `0.10.8`). Una volta che l'intero batch corrisponde, aggiorna insieme i manifesti e il lockfile. Mantieni qualsiasi eccezione alla durata minima della release circoscritta a una versione esatta e verificata del pacchetto. Esegui due build da checkout puliti separati con lo stesso eseguibile Node, la stessa versione di pnpm e lo stesso target. Confronta il runtime, gli archivi dell'applicazione e gli asset statici, quindi verifica l'ammissione degli archivi risultanti rispetto al runtime di destinazione. Le registrazioni delle release attive continuano a fare riferimento ai rispettivi digest originali.

### Seguire un trasferimento remoto {#following-a-remote-transfer}

Apri **Deployment** nel workspace del progetto oppure esegui `omnitron --json stack progress <project> [stack]`. Ogni avvio remoto di uno stack assegna un ID operazione al provisioning e alla distribuzione sui relativi nodi. Espandi **Dettagli del trasferimento** per copiare quell'ID, il timestamp o la release selezionata. Due stack che condividono un host e un nome di applicazione hanno osservazioni separate. L'ultimo report per ciascuno stack, nodo e applicazione viene mantenuto nella memoria del controller. Un controller precedente può fornire report senza identità del workspace; Console li mantiene dietro un controllo esplicito. Usa **Audit** per gli avvii registrati e **Release** per le evidenze su quale artefatto è stato caricato da un processo.

## Validare i checkout dei sorgenti collegati {#validate-linked-source-checkouts}

Le applicazioni in sviluppo possono condividere un checkout Omnitron fratello. Il release
builder riproduce tale layout relativo con cloni puliti di commit fissati.
Gli strumenti dell'applicazione possono utilizzare la stessa validazione tramite l'entry point
esclusivo per Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Il planner rifiuta radici di sorgenti esterne multiple, target non appartenenti al workspace e
layout che fuoriescono dalla directory di build isolata. Gli strumenti devono anche verificare che i
collegamenti installati e i manifest dei pacchetti esistano. Le dipendenze pubblicate non richiedono
alcun layout con checkout fratello. Non sostituire questa validazione con un conteggio consentito di
collegamenti: l'aggiunta di un modulo del framework non modifica la riproducibilità di un layout.

Durante la verifica di un lockfile predecessore con patch in occasione di una prima transizione a un registry
con scope, `@omnitron-dev/omnitron/source-layout` esporta anche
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

Un'attestazione registra ciò che le sonde hanno misurato riguardo a una release su uno stack specificato.
Il solo successo della build non garantisce che l'applicazione distribuita funzioni.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara le sonde proprie della release sul nodo dello stack e le esegue
sotto il relativo lease di deployment. Il progetto fornisce la propria implementazione delle sonde.
Il daemon registra i risultati e la provenienza dei sorgenti delle sonde.

Per inviare invece un risultato già raccolto:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Usa una sola modalità di input: `--on-node` oppure `--from`. Il daemon verifica che
l'attestazione sia aggiornata rispetto alla cronologia dei deployment. Un fallimento registrato di una sonda rimane un
fallimento; salvare il risultato non lo trasforma in un gate superato.

## Spostare una release tra macchine {#move-a-release-between-machines}

Configura `releaseStore` nella configurazione del daemon e conserva la relativa credenziale
nel vault. I comandi di trasferimento utilizzano l'artifact store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Un pull verifica la release ricevuta prima di renderla disponibile localmente.
`--root <dir>` modifica la directory radice locale delle release. `push --repair` riscrive gli oggetti
quando uno store risulta danneggiato; si tratta di un'operazione esplicita di riparazione.

### S3 privato su un nodo di build {#private-s3-on-a-build-node}

Un singolo bucket S3 può servire builder su macchine diverse. Usa il suo endpoint HTTPS quando i builder possono raggiungerlo direttamente. Per un servizio MinIO associato all'interfaccia di loopback, configura il builder sull'host di archiviazione con il suo endpoint locale. Sugli altri builder, aggiungi una rotta SSH verso lo stesso bucket nella configurazione del daemon. Omnitron utilizza Xec per aprire un socket privato di inoltro per ciascun trasferimento. La CLI, i job di build e la Console usano la stessa configurazione.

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

L'account di servizio SSH necessita solo dell'inoltro locale verso l'indirizzo loopback numerico e la porta dichiarati. Limita la sua chiave a tale destinazione. Mantieni disabilitati le sessioni shell, l'agent forwarding, i PTY e l'inoltro remoto. Una chiave privata cifrata può indicare una voce del vault in `ssh.passphrase`. Prima di abilitare la rotta, verifica il fingerprint del server SSH tramite la registrazione del nodo o un altro canale attendibile. La chiave S3 controlla l'accesso in modo indipendente. Limita l'ambito di un writer agli oggetti del suo progetto e concedi ai reader solo l'accesso necessario per recuperare le release verificate.

Esegui `omnitron release preflight` o apri **Releases → Build a release** per visualizzare la destinazione configurata. Questa ispezione legge la configurazione. Conferma l'effettiva consegna pubblicando una release verificata, effettuandone il pull su un altro host e confrontando lo SHA-256 dell'indice. Una rotta SSH chiusa interrompe il trasferimento. Ripetendo l'operazione viene controllato l'indice S3. Gli endpoint di loopback su macchine diverse puntano a servizi distinti a meno che la rotta non sia configurata. Aggiorna tutti i client partecipanti prima di introdurre la configurazione SSH opzionale o scrivere indici in formato 2 su un bucket condiviso.

Per uno store condiviso, emetti credenziali di scrittura indipendenti per il prefisso di ciascun progetto e credenziali di sola lettura per i suoi consumer. Concedi ai writer operazioni PUT e GET condizionali sugli oggetti del proprio progetto. Mantieni l'identità amministrativa sull'host di archiviazione. Valida l'accesso con una release sintetica prima di assegnare un profilo operativo. Un reader deve fallire in scrittura, un builder deve fallire nello scrivere nel prefisso di un altro progetto e una GET anonima di un indice noto deve fallire. Confronta il digest effettivo dell'indice e i byte dell'archivio dopo un pull su ogni host partecipante e dopo un trasferimento interrotto.

Un account OpenSSH dedicato al solo inoltro può utilizzare `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Disabilita l'inoltro di socket Unix e l'inoltro inverso, l'agent forwarding, X11 e l'allocazione PTY per questo account. Emetti una chiave separata per nodo e rendi le chiavi pubbliche autorizzate leggibili dall'account. Conferma la policy effettiva tramite `sshd -T -C` e testa una destinazione consentita e una rifiutata. Conserva le credenziali SSH e le credenziali S3 nei rispettivi vault dei nodi.

Verifica il supporto di sicurezza del server S3 oltre alla sua compatibilità con le scritture condizionali. L'immagine archiviata di MinIO Community di settembre 2025 accetta scritture falsificate con trailer non firmato nelle condizioni documentate nell'avviso del fornitore. Un bucket isolato e una rete privata non verificano la firma di una richiesta. [Avviso di sicurezza MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Conservare gli artefatti ripristinabili {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Senza `--yes`, prune segnala cosa verrebbe rimosso. Via RPC (`OmnitronRelease.prune`)
e nella Console in **Releases → Prune**, l'eliminazione richiede il digest `review`
esadecimale di 64 caratteri restituito dall'anteprima (il parametro legacy `apply: true` viene rifiutato) e supporta
la delimitazione per singolo progetto. Il pruning applicato protegge le release indicate dai più recenti
record di deployment e dalle selezioni attive dello stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ed evidenze di worker
o consumer). Se tale cronologia non è disponibile
o una release registrata è priva di identità, il normale pruning applicato viene rifiutato. Questa
protezione non attesta l'identità del processo corrente; conserva esplicitamente gli artefatti
di ripristino e indaga sui deployment fuori banda prima dell'eliminazione.

Conservare un artefatto è solo una parte del ripristino. Un'applicazione precedente
deve essere comunque compatibile con lo schema corrente. Consulta
[Idoneità alla produzione](../deployment/production-readiness.md).

### Ritiro degli archivi post-conferma {#post-confirmation-archive-retirement}

Nello store delle release predefinito privato del daemon sul controller (saltato ogni volta che
`OMNITRON_RELEASES_DIR` è impostata, ci sono build in esecuzione o in coda, l'audit non è
disponibile, oppure qualsiasi stack presenta operazioni non concluse, evidenze di posizionamento
incomplete o release applicative non confermate), un nuovo deployment confermato o
passaggio di consegne ritira automaticamente gli archivi applicativi obsoleti non referenziati:

- **Insiemi protetti:** conserva le 5 build complete più recenti per progetto fisico
  (identità `project` + `omni`), le selezioni attive dello stack, le conferme di avvio,
  i target di deployment attivi e le release di rollback, le release di worker/consumer,
  le catene di producer importati, i checkout con `src/` e i trasferimenti `files:job:*`
  attivi.
- **Rilascio del grant consumato:** rilascia un grant di pubblicazione Files consumato solo
  dopo aver risalito una catena ininterrotta di deployment confermati per almeno due
  sostituzioni confermate (`depth >= 2`, preservando il rollback) e aver verificato il
  singolo job di trasferimento completato rispetto all'inode fisico della directory della release.
- **Distacco atomico e recupero lato destinatario:** sotto il lock di scrittura SQLite,
  ricontrolla la proprietà, rinomina atomicamente `<release>/artifacts` in
  `<release>/.retired-artifacts` ed esegue l'unlink solo degli archivi `.tar.gz` verificati
  (isolando gli archivi danneggiati o incompleti invece di cancellare byte non verificati).
  La directory della release, i percorsi gateway `statics/`, `manifest.json` e i
  log di preparazione restano intatti, gli alberi dei worker installati non vengono toccati, le release
  ritirate scompaiono dagli elenchi distribuibili (`loadRelease` rifiuta con `'The
  release archives have been retired'`) e l'esito viene registrato nell'audit come
  `release.retention.archived` o `release.retention.deferred`. Dopo che una promozione confermata
  sul controller ha ritirato localmente un archivio obsoleto, il controller notifica inoltre
  gli slave riceventi inattivi tramite `OmnitronFileNode.confirmArchiveRetirement`
  (quando `OMNITRON_RELEASES_DIR` non è impostata) affinché distacchino e rimuovano in sicurezza
  gli archivi delle release obsolete verificati e gli alberi di installazione dimostratamente fermi tramite
  attraversamenti basati su descrittori `O_NOFOLLOW` (registrando nell'audit `release.retention.recipient-archived`
  o `release.retention.recipient-deferred`), riprendendo fino a 4 pulizie differite dei destinatari più vecchie
  ai successivi avvii confermati.

## Integrazione con gli strumenti di progetto {#project-tool-integration}

Le sonde specifiche dell'applicazione e gli strumenti di gestione account appartengono al repository
dell'applicazione. Omnitron fornisce il trasporto verso i nodi, il coordinamento del deployment e
gli indirizzi dei container.

L'ambiente del container utilizza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. Il namespace
deriva dal nome registrato del progetto, convertito in maiuscolo sostituendo la punteggiatura
con trattini bassi. I valori utilizzano il prefisso effettivo dei container dello stack. Un progetto
denominato `sample` riceve quindi `SAMPLE_PG_CONTAINER`, anche se i suoi
container utilizzano un prefisso personalizzato.

Questo contratto consente a un'applicazione privata di fungere da banco di prova per l'integrazione
senza rendere la propria identità parte del framework.

Gli strumenti TypeScript lato operatore possono importare `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` da `@omnitron-dev/omnitron/operations`.
Si tratta di un entry point server/CLI: tienilo fuori dai bundle del browser e lascia che il
daemon conservi le credenziali di trasporto nel proprio vault. Le normali pipeline della CLI e della Console
restano l'interfaccia per eseguire e monitorare i deployment.

### Verificare una ricevuta di deployment {#deployment-target}

Una Pipeline può terminare con successo dopo aver predisposto in staging una build. Per stabilire se
abbia anche attivato l'applicazione prevista, verifica separatamente il target salvato e la
ricevuta di esecuzione. Gli helper in
`@omnitron-dev/omnitron/deployment-target` rispondono a tre domande.

| Domanda | Verifica |
| --- | --- |
| È la rotta prevista? | `registeredDeploymentTarget` legge `OMNITRON_DEPLOYMENT_TARGET` da un singolo step Xec incondizionato senza tentativi ripetuti né dipendenze. Il target vincola progetto, stack, ID nodo, commit dell'operatore, revisione e digest dell'artefatto. Il nodo deve corrispondere allo step. |
| Era questa la richiesta revisionata? | `matchesDeploymentRequest` confronta gli ID dell'esecuzione e della Pipeline, la revisione attesa della definizione, il target e il digest opzionale di revisione. Un'esecuzione parametrizzata non può qualificarsi. |
| Ha segnalato l'attivazione? | `deploymentConfirmed` richiede il successo dell'esecuzione e del singolo step Xec, exit code zero e una riga JSON finale contenente solo `status: "confirmed"` e il `deployment` corrispondente. |

Usa `checkedDeploymentCatalog` sui primi due risultati del rilevamento con scope.
Rifiuta le righe non correlate provenienti da controller più vecchi che ignorano lo scope.
Una rotta salvata non conferisce alcuna autorità. Per lo stato corrente del processo, segui
[la release in esecuzione](#understand-what-is-built-and-what-is-running).

## Riferimento dei comandi {#command-reference}

| Comando | Scopo |
| --- | --- |
| `omnitron release build <project>` | Compila i commit fissati del progetto e del runtime |
| `omnitron release list` | Elenca gli artefatti del controller e la cronologia dei deployment registrata |
| `omnitron release status <project>` | Osserva il posizionamento sullo stack, lo stato dei processi e la cronologia dei deployment separata |
| `omnitron release show <id>` | Ispeziona commit, gate e artefatti |
| `omnitron release attest <id>` | Registra i risultati delle sonde per uno stack |
| `omnitron release push <id>` | Carica nell'artifact store configurato |
| `omnitron release pull <id>` | Scarica e verifica una release archiviata |
| `omnitron release prune` | Visualizza l'anteprima o applica la conservazione |

Usa `--help` su un comando per visualizzare l'intero set di opzioni.

## Preparare senza danneggiare il rilascio in esecuzione {#prepare-without-damaging-the-running-release}

L'installazione remota delle applicazioni utilizza una directory separata identificata dalla versione del pacchetto e dal digest dell'artefatto. La reinstallazione di una versione del pacchetto non svuota la directory attualmente in esecuzione. La riapertura di una pubblicazione remota già preparata riutilizza i percorsi applicativi registrati (sia i campi primari `directory`/`treeSha256` sia quelli per il passaggio gestito `requestDirectory`/`requestTreeSha256` oltre a `installationDigest`) e valida l'intera mappa di directory, account e coppie **prima** di estrarre o toccare qualsiasi applicazione, rifiutando qualsiasi coppia modificata o discrepanza di directory invece di allocare ulteriori directory di collisione UUID. Un trasferimento non riuscito, una validazione dell'archivio fallita o un controllo della destinazione fallito lascia invariati i file applicativi esistenti. I rilasci verificati non installano mai pacchetti all'arrivo. Il percorso esplicito del bundle di sviluppo legacy dispone di controlli separati di installazione e del motore; non funge da fallback per un rilascio verificato rifiutato.

La ricevuta di installazione registra l'SDK e il payload invariati dell'applicazione, le identità del produttore e del consumatore, l'esatto target di esecuzione e il binding al proprietario fisico. Il riutilizzo della ricevuta di un altro proprietario viene rifiutato anche quando i byte del suo SDK coincidono. La fase di preparazione non valuta alcun modulo applicativo. Una voce installata deve superare il controllo della ricevuta prima dell'introspezione di bootstrap o dell'esecuzione di script; una ricevuta mancante o modificata non può trasformarla silenziosamente in un'app di sviluppo.

Per ciascun nodo, tutti gli artefatti selezionati devono completare con successo installazione e migrazione prima della pubblicazione delle nuove definizioni di avvio. Se una preparazione fallisce, nessun candidato su quel nodo viene attivato. Le migrazioni precedenti andate a buon fine potrebbero essere già state sottoposte a commit: non si tratta di una transazione distribuita sui database delle applicazioni. Utilizza modifiche di schema retrocompatibili e backup di database verificati.

La pubblicazione preserva le definizioni delle applicazioni esterne al deployment selezionato, aggiorna i percorsi di rilascio del contratto esplicito di aggiornamento dell'host mantenendone gli hook e scrive i file di avvio privati tramite sostituzione atomica dei file. Uno snapshot privato di registrazione sul nodo supporta il ripristino della configurazione precedente dopo un errore di pubblicazione o registrazione. Una pubblicazione multi-file può essere interrotta; il controllo preliminare di aggiornamento dell'host rifiuta una configurazione incoerente. Il ripristino della configurazione non dimostra di per sé che sia stato eseguito il rollback dei processi in esecuzione; verifica lo stato di salute delle applicazioni e l'esito del deployment.

### Compilare in anticipo rispetto al checkout in esecuzione {#published-source}

Supponi che un checkout registrato pulito debba rimanere alla revisione A mentre il relativo branch pubblicato è pronto per la revisione B. Per una singola operazione `xec update stack-auto`, inserisci un oggetto `publishedSource` sotto `builder` in una policy privata separata. Accetta esattamente tre campi.

| Campo | Evidenza richiesta |
| --- | --- |
| `localCommit` | SHA completo di A. Il branch di cui è stato fatto il checkout, il relativo riferimento di branch locale e HEAD devono coincidere. |
| `commit` | SHA completo di B, un commit diverso che discende da A. Sia il riferimento locale di tracking remoto sia il branch annunciato dal repository remoto devono puntare a B. |
| `remoteSha256` | SHA-256 in minuscolo dell'URL di fetch approvato, senza newline finale. Il repository remoto deve avere un unico URL di fetch e un identico URL di push. |

L'emittente compila uno snapshot pulito dal riferimento di tracking verificato, lasciando invariati il checkout registrato e le relative dipendenze. Una modifica a una delle due revisioni o al repository remoto prima dell'invio blocca l'aggiornamento. Mantieni la stessa policy per la revisione, la preparazione, l'attivazione e la riconciliazione dopo una risposta persa. Una successiva modifica del branch non può indicarti se un'operazione inviata sia stata eseguita. Ispeziona la sua ricevuta prima di prendere un'altra decisione.

Questa modalità esclude `--watch`. Ometti `publishedSource` per seguire il branch locale. Per un passaggio di backend, verifica separatamente eventuali [ricevute di mount storiche](./backend-handoff.md#historical-mounts).

### Test selettivi, build su emittente e bundle offline {#selective-tests-and-issuer-builds}

- **Anteprima ed esecuzione selettiva dei test:** visualizza in anteprima quali gate di test eseguirebbe una build a una revisione fissata prima di avviarla:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passando il valore restituito `--test-scope <digest>` si vincola la build a quella specifica selezione; tieni presente che i cloni shallow privi della cronologia `--test-base` non possono dimostrare un insieme interessato). I progetti che implementano gate selettivi espongono `scripts/gates.mjs --only=...`. Gli stack che importano artefatti di produttori possono inoltre imporre `release.requiredProducerGates` in `StackReleaseRequirements`.
- **Build su emittente e bundle di registro offline:** delega la compilazione del rilascio a un nodo emittente registrato con `omnitron release build ... --issuer <node-id> --run-id <uuid>` (validando `--run-id` prima di risolvere le baseline dei test, svuotando l'intero flusso stdout prima di validare le ricevute di build dell'emittente e trattenendo `releaseBuild` ogni volta che un passaggio remoto termina con `remoteOutcome === 'unconfirmed'`; oppure ispeziona il piano di build con `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Per le build su emittente Linux x64 prive di accesso diretto al registro, fornisci un mirror offline verificato tramite `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifica del sottoalbero web offline e del `sourceStamp` nativo:** `inspectReleaseArtifact` verifica sia `subtree: { directory, manifestSha256, artifactSha256 }` per le build web statiche sia `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) per gli artefatti nativi.
- **Adozione dell'SDK in vendor e preparazione al rollback:** esegui il vendoring di una revisione pulita di Omnitron con `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` e adottala tramite `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Prima di passare uno stack consumatore a un nuovo rilascio SDK dal registro, prepara il relativo snapshot di rollback con `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`, quindi ispeziona il token preparato risultante con `omnitron sdk registry --prepared <token> [--start-stopped] --check` (`--prepare` e `--check` si escludono a vicenda, e `--previous` richiede `--registry-artifacts`).

### Pool immutabili di asset statici {#immutable-static-asset-pools}

Per evitare `ChunkLoadError` quando gli utenti mantengono schede aperte tra un deployment del frontend e l'altro, conserva gli asset precedenti con hash nel pool di asset immutabili dell'host all'indirizzo `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Ogni richiesta dichiara il proprietario `(project, stack, app)` e un manifest SHA-256 dell'intera directory. La pubblicazione rifiuta collisioni di URL con byte diversi, registra un manifest in sospeso durevole per il ripristino dopo un crash e restituisce autentiche risposte `404` con `Cache-Control: no-store` per gli asset assenti (mai un fallback HTML della SPA). Gli script di deployment lato server possono utilizzare `RemoteDeployer.carryPreviousBuildForward` (con ambito limitato al proprietario), `immutableAssetsRoot(owner)`, `publishLocalAssets` e `verifyLocalAssets` (`LocalAssetProof`) da `@omnitron-dev/omnitron/operations`.

### Preparare un gateway mentre il sito precedente serve il traffico {#prepare-gateway}

Per un gateway diretto, richiedi lo staging durante la **prima** distribuzione di Files. Da un checkout compilato del controller con una policy applicativa revisionata, fermati alla preparazione per ispezionare il risultato prima di effettuare il passaggio.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

La preparazione verifica l'albero candidato mentre il sito originale rimane attivo. Una preparazione esistente mantiene i propri input originali. All'attivazione, la transizione `preserve` controlla l'infrastruttura in esecuzione e gli alberi sorgente e di destinazione revisionati. Un ritorno verifica anche la generazione selezionata.

Se il rilascio modifica un modulo OpenResty esistente, entrambi i peer devono supportare `--stage-gateway-lua`. Includilo insieme a `--stage-direct-gateway` nella prima preparazione. Nell'albero montato può cambiare un solo file regolare `lua/<name>.lua` con permessi `0644`. La directory deve rimanere montata in sola lettura nello stesso container del gateway.

Durante l'arresto trattenuto, il destinatario verifica i byte montati, testa la configurazione e consente un solo ricaricamento dopo la validazione. Deve osservare worker sostitutivi stabili sotto lo stesso processo master. Il fencing di manutenzione del gateway utilizza operazioni compare-and-set Lua su Redis per le chiavi di deploy e di avviso, e sia gli aggiornamenti dell'host sia i rollout delle applicazioni verificano `/` e `/api/main/health` (richiedendo JSON `status: "online"` e rifiutando un fallback HTML della SPA) sotto un'unica generazione del gateway e un unico token di probe. L'invio del rollout applicativo utilizza `OmnitronProject.dispatchReviewedRelease` (vincolando contatori monouso dei tentativi del controller in modo che un invio interrotto possa riprendere una volta in sicurezza, richiedendo 3 nuove osservazioni integre a distanza di almeno 5 secondi e verificando `builder.sdk` e gli handle del pool di worker); i deployment Linux non presidiati possono anche essere guidati tramite `pnpm exec xec update deploy <policy>`. Se manca una risposta o i worker si discostano, conserva entrambe le build, il record di arresto e il journal del destinatario. Riconcilia l'operazione prima di intraprendere un'altra azione. Non ripetere il ricaricamento.

Se un caricamento diretto del gateway viene rifiutato prima della pubblicazione, la CLI ricevente termina con `GATEWAY_UPLOAD_REFUSED` e preserva il journal del destinatario senza modificare il selettore attivo né le applicazioni in esecuzione. Sia il controller sia la CLI ricevente possono revisionare un singolo nuovo tentativo esclusivamente per i file statici:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Ometti `--stage-direct-gateway` e `--stage-gateway-lua` in fase di revisione e nuovo tentativo; Xec recupera gli input di staging originali dal journal di preparazione. La revisione verifica la richiesta originale, entrambi gli alberi applicativi installati sul destinatario, il selettore attivo e le prove del rifiuto (il protocollo 1 controlla il singolo caricamento rifiutato non alterato verificando corrispondenza di dimensione dell'archivio e SHA-256; il protocollo 2 verifica il sigillo tipizzato del rifiuto). Il nuovo tentativo esegue lo staging del solo albero statico senza reinstallare le applicazioni, commutare il selettore o ricaricare il gateway.

Per uno stack locale su working tree con container preservati, consulta [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) per revisionare e attestare una singola modifica locale `lua/*.lua` rispetto ai commit Git e ai file montati attivi. Dopo un avvio a freddo su uno stack locale disabilitato privo di un monitor di infrastruttura attivo, revisiona innanzitutto i container mantenuti con `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (che imposta `coldGateway: true` e richiede un `--review <digest>` esplicito per registrare `retainedGatewaySha256`), quindi esegui `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. La conferma del gateway a freddo mantiene le applicazioni arrestate (`savedStart: null`, `launch: "separate-review-required"`) e non autorizza l'avvio, l'aggiornamento dell'SDK, il backup o la migrazione del database.

`omnitron fleet publish-assets` conserva separatamente gli asset pubblici immutabili. Scegli un ID nodo oppure `--local` e fornisci `--request` con il proprietario e gli inventari sorgente fissati. La ricevuta riporta i file aggiunti e riutilizzati. Ciò consente di mantenere disponibili per i browser i vecchi chunk con hash durante un passaggio di versione.

Il protocollo di deployment utilizza comandi nascosti sul destinatario eseguiti con l'account di servizio registrato tramite descrittori di archivio privati `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite di 512 MiB) e controlli sull'identità del descrittore prima della pubblicazione: `omnitron fleet verify-published` verifica entrambi gli alberi applicativi installati e le prove del proprietario, `omnitron fleet probe-static` controlla l'account di servizio e la directory di lock privata, `omnitron fleet receive-static` trasmette in streaming e valida l'archivio tramite stdin, `omnitron fleet review-static` ispeziona in sola lettura le prove di rifiuto, `omnitron fleet select-static` controlla o commuta il selettore diretto e `omnitron fleet gateway-operation` gestisce una pubblicazione approvata. Esegui il flusso di lavoro di deployment revisionato anziché invocare manualmente questi worker. Consulta la [guida all'aggiornamento dell'host](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md).

Per le migrazioni additive di PostgreSQL che richiedono lo staging di un rilascio di ritorno compatibile con lo stesso SDK (`xec recovery-handlers`), la verifica dei programmi di migrazione storici del registro (`reviewRegistryCliRelease`) e il coordinamento di un proprietario dati PostgreSQL registrato (`xec migrate-release`), consulta [Migrazioni additive PostgreSQL revisionate](./migrations.md#reviewed-additive-postgres-migrations).

### Verificare il successivo avvio del daemon {#verify-daemon-startup}

Prima di un aggiornamento controllato del daemon, Omnitron confronta l'inventario attivo con la configurazione che un nuovo daemon caricherebbe da disco. Applicazioni mancanti o percorsi di release obsoleti fanno fallire il preflight prima di arrestare il daemon. L'eseguibile Node effettivo di un daemon avviato in fork viene acquisito e riutilizzato per il riavvio controllato, senza modificare il collegamento globale di Node sull'host. Gli aggiornamenti tramite systemd preservano il binding al runtime dell'unit acquisita. Gli health check specifici dell'applicazione devono essere superati dopo il ripristino.

I nuovi nodi privi di un runtime utilizzano per impostazione predefinita Node 22.23.4. I runtime esistenti non vengono sostituiti globalmente da un deployment. Verifica la compatibilità dell'engine dell'applicazione e utilizza una configurazione del runtime o del supervisor con ambito esplicito quando aggiorni un host su cui è in esecuzione altro software.
