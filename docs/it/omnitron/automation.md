---
id: "it/omnitron/automation"
slug: "/it/docs/omnitron/automation"
title: "Automazione Xec"
description: "Crea, revisiona, esegui e ispeziona pipeline Xec delimitate tramite Console e CLI."
locale: "it"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Automazione Xec {#xec-automation}

Usa **Pipelines** nella Console per creare un'automazione, verificarne il sorgente e i target, eseguirla con parametri e ispezionare ogni passaggio. Le definizioni appartengono al daemon. A partire dalla versione 0.4.13, selezionando un progetto o uno stack vengono mostrate le definizioni i cui passaggi di release o deployment lo hanno come target. Le esecuzioni utilizzano i target acquisiti al momento dell'ammissione. Il workspace Omnitron include definizioni solo shell ed esecuzioni precedenti prive di target registrati. Il backend verifica l'autorizzazione dell'operatore su ogni operazione. La CLI chiama lo stesso servizio `OmnitronPipelines`. Omnitron gestisce l'autorità, lo stato persistente delle esecuzioni e la presentazione; `@xec-sh/ops` gestisce il grafo di esecuzione, i tentativi e l'annullamento; `@xec-sh/core` gestisce l'esecuzione dei processi in locale e tramite SSH.

Questo esecutore è destinato ad amministratori fidati. Un processo figlio separato impedisce a uno script di bloccare l'event loop JavaScript del daemon, ma **non** isola in una sandbox il filesystem, la rete o i privilegi del sistema operativo. Non concedere a un agente non fidato il socket locale del daemon o questo esecutore. Consulta la [progettazione dell'integrazione degli agenti](./agents.md).

In Omnitron 0.4.15, l'editor delle dipendenze della Console consente di collegare i passaggi della pipeline e verificarne i predecessori tramite tastiera. Salva gli stessi archi `dependsOn` letti dalla CLI, e il server convalida il grafo prima del salvataggio. I criteri di accettazione per operazioni aggiuntive del workflow e attese durevoli si trovano nel [contratto del runtime dei workflow](./workflow-runtime.md).

Per eventi relativi allo spazio su disco, soglie, notifiche locali e assegnazione di un'attività a un membro di Studio, apri **Flows**. Un flusso può richiedere una revisione oppure avviare una pipeline solo release già approvata. [Flussi di eventi](./flows.md)

## Prima automazione {#first-automation}

Salva questo file come `inspect.json`, sostituendo la directory di lavoro con una directory di progetto esistente:

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

Ulteriori comandi specializzati per le pipeline includono
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` e
`omnitron pipeline qualify-recovery <verifier> <input>` per la verifica dei backup
e la qualificazione del ripristino da migrazione.

`parameters.json` contiene un oggetto JSON, ad esempio `{"label":"candidate"}`. Mantieni i file di parametri privati al di fuori del controllo di versione. I valori dei parametri viaggiano come dati e vengono rappresentati come `[provided]` nella cronologia delle esecuzioni. Ciò non rende sicura la stampa o la copia intenzionale di un segreto.

Ogni comando di pipeline supporta il flag globale `--json` oppure `OMNITRON_OUTPUT=json`. Le richieste riuscite emettono un singolo oggetto `{ok: true, data: ...}` su stdout; le richieste fallite emettono `{ok: false, error: ...}` su stderr. Una richiesta di stato per un'esecuzione fallita, annullata o interrotta restituisce comunque il relativo record, con codice di uscita 1.

Per aggiornare un'automazione esistente senza sostituirne l'identità o la cronologia delle esecuzioni, verifica prima la sua definizione e la `revision` in `omnitron --json pipeline list`, quindi esegui:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

L'aggiornamento confronta tale revisione all'interno di una transazione del database. Se un altro editor ha modificato la definizione, il salvataggio fallisce senza sovrascrivere il suo lavoro. La Console invia la revisione caricata all'apertura dell'editor e conserva la bozza in caso di conflitto. Riapri la definizione corrente e riconcilia entrambe le modifiche prima di salvare nuovamente. Preferisci gli ID quando i nomi sono ambigui.

## Richieste durevoli {#durable-requests}

**Disponibile da Omnitron 0.4.13.**
Aggiorna insieme il controller e i relativi client prima di utilizzare questi comandi.
I nuovi client richiedono `prepareRun` e `startRun`; non effettuano un fallback
silenzioso sull'endpoint di esecuzione non idempotente di un daemon precedente.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Usa `omnitron pipeline start` per ammettere una richiesta salvata. Genera e conserva
l'UUID prima dell'invio. La preparazione salva una richiesta in stato
`awaiting-review`, associata alla revisione della definizione e a un commitment privato
con chiave sui relativi parametri. Non esegue alcun comando e non occupa alcun worker. Leggi
`review.digest` da quel record, verifica la definizione, quindi avvia lo stesso ID
con quel digest e gli stessi parametri. I valori dei parametri vengono forniti nuovamente;
non vengono copiati nel record di ammissione. Un altro amministratore può approvare
la richiesta; la ricevuta distingue `triggeredBy` da `startedBy`.

La Console utilizza la stessa sequenza: **Run → Prepare request → Run automation**.
La chiusura della finestra di dialogo mantiene la richiesta in sospeso nella cronologia. Riaprila con
**Review request**, oppure annullala senza avviare il lavoro. MCP espone le stesse
operazioni `pipeline.prepare`, `pipeline.start` e `pipeline.status`. Questi
restano strumenti amministrativi, non una sandbox per agenti non fidati.

Un aggiornamento condizionale del database acquisisce la richiesta una sola volta. Se una risposta va persa, interroga
il suo ID o ripeti `start` con lo stesso digest e gli stessi parametri. Una ricevuta
completata rimane recuperabile anche dopo il riavvio del daemon. La ripetizione di una richiesta con
un'altra pipeline, revisione o insieme di parametri viene rifiutata. Una definizione modificata
invalida una revisione non ancora avviata; prepara una nuova richiesta per la nuova definizione.

I progetti di release registrati hanno un limite di due esecuzioni all'interno del limite di otto esecuzioni
del daemon. Le pipeline shell e TypeScript senza ambito condividono un budget separato di due esecuzioni.
Una revisione in attesa non occupa alcuno slot, quindi un altro progetto può terminare in modo indipendente.
Il rifiuto per capacità esaurita lascia la richiesta originale in attesa di revisione; non
crea un comando sostitutivo né accoda silenziosamente un'attività senza limiti.

## Continuare un grafo interrotto {#continue-an-interrupted-graph}

Omnitron conserva privatamente l'esatta definizione ammessa. La modifica
dell'automazione modificabile non altera un'esecuzione esistente. Dopo un'interruzione:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` ispeziona le evidenze sul ricevitore; `omnitron pipeline resume` prosegue da un checkpoint verificato.
`recovery` elenca i passaggi `completed`, `pending` e `blocked`. Leggi il suo
`digest` corrente prima di riprendere. I passaggi confermati non vengono mai eseguiti di nuovo. I passaggi privi di
un record di invio persistito proseguono nel grafo Xec esistente. Le operazioni shell,
TypeScript e compiled-entry già avviate con effetti sconosciuti bloccano la prosecuzione;
non esiste un'operazione non sicura di "forzatura del successo". La riconciliazione è di sola lettura sul
ricevitore e aggiorna esclusivamente le evidenze locali. Fornisci i parametri originali;
il commitment privato salvato rifiuta valori diversi. La ripetizione della stessa ripresa
restituisce la ricevuta esistente. Un checkpoint obsoleto viene rifiutato.

La Console espone **Inspect remote receipts** e **Continue remaining steps** nei
dettagli dell'esecuzione. MCP usa `pipeline.reconcile` e `pipeline.resume` con gli stessi
controlli di revisione e autorizzazione. Si tratta di un ripristino ai confini del passaggio, non della ripresa
a metà esecuzione di stack JavaScript o script arbitrari. La cronologia delle definizioni non congela
una directory di lavoro arbitraria. I passaggi release sigillati mantengono la propria verifica separata
del payload. La deduplicazione termina quando la cronologia terminale viene eliminata.

## Riconciliare un deployment remoto {#reconcile-a-remote-deployment}

Un passaggio di deployment invoca il normale ciclo di vita dello stack di ProjectService, inclusi
i relativi controlli di release, i lock e il trasporto verso i nodi. Ottieni il digest del manifest di release
e una revisione di conservazione dal normale workflow dello stack prima di salvare questo passaggio:

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

Sostituisci entrambi i segnaposto del digest con i valori verificati. Il target deve essere uno stack
remoto o di cluster. Le sostituzioni di shell, ambiente, directory di lavoro e tentativi sono
vietate: il deployment nativo gestisce tali meccanismi. Usa l'editor JSON avanzato
o `pipeline save`; l'editor visuale conserva il target.

Prima dell'invio, l'esecuzione rende persistente il set atteso di nodi/applicazione/artefatto.
Dopo una risposta persa, la riconciliazione legge ricevute `verified-launch` fresche
da ogni replica attesa. Verifica le release del produttore e del consumatore, il manifest,
l'artefatto, le evidenze dell'albero installato e lo stato live dell'applicazione. Repliche mancanti,
posizionamenti cambiati, payload modificati e nodi irraggiungibili restano non confermati.
La release selezionata e i file su disco da soli non possono confermare un deployment in esecuzione.

Un'osservazione corrispondente ha base `observed-target`: la release desiderata è ora
in esecuzione, ma ciò non dimostra quale richiesta ne abbia causato l'avvio né che effetti
di business arbitrari siano riusciti. La riconciliazione non esegue mai un nuovo deployment. Una volta che ogni ricevuta
corrisponde, verifica il nuovo digest di ripristino e prosegui con i passaggi dipendenti. L'annullamento
ferma i passaggi successivi e attende che un'operazione nativa già inviata si stabilizzi;
non inverte il deployment. L'invio outbox cross-controller, la riconciliazione
di connettori arbitrari e gli effetti di business exactly-once restano fuori dall'ambito.

## Passaggi e target {#steps-and-targets}

| Campo | Significato |
| --- | --- |
| `name` | Chiave univoca del grafo, 1–80 lettere, cifre, `_`, `.` o `-` |
| `kind` | `shell` per impostazione predefinita; `xec` per TypeScript; `release` per un'entry compilata fissata; `deploy` per uno stack remoto verificato; `build-issuer` come passaggio 0 di un workflow di build fissato (seguito da passaggi `xec` locali dipendenti senza tentativi) |
| `run` | Sorgente shell o script TypeScript; assente per i passaggi release/deploy |
| `target` | Release: progetto, stack, app, artefatto ed entry; deploy: progetto, stack, ID release, manifest e revisione di conservazione |
| `args` | Solo per il passaggio release: stringhe di argomenti letterali |
| `cwd` | Directory di lavoro esistente; gli import dei moduli vengono risolti relativamente a essa |
| `nodeId` | ID del nodo registrato; l'omissione o `local` seleziona la macchina locale |
| `dependsOn` | Nomi dei passaggi che devono essere completati per primi |
| `timeout` | Scadenza del passaggio in millisecondi; predefinita cinque minuti, massimo 24 ore |
| `retries` | Tentativi aggiuntivi, 0–5; da usare solo con operazioni ripetibili |
| `env` | Voci di ambiente esplicite |
| `condition` | Una piccola espressione sui parametri, ad esempio `params.enabled` o `params.stage == 'test'` |

Uno script Xec riceve `params`, `$` per i comandi locali e `$target` per il target selezionato. TypeScript viene eseguito in un processo figlio locale; la selezione di un nodo remoto non sposta quell'interprete sul nodo. Usa `$target` per i comandi remoti. Il server risolve le credenziali SSH dal registro dei nodi e dal vault e richiede una chiave host attendibile. Il browser non riceve mai le credenziali.

I passaggi shell ricevono i parametri come JSON `OMNITRON_PARAMS`. La sostituzione del sorgente `{{parameter}}` viene rifiutata. Le condizioni non supportate e i trigger cron/webhook vengono rifiutati anziché ignorati silenziosamente; questa release supporta trigger manuali. Xec convalida l'intero grafo delle dipendenze prima che qualsiasi passaggio venga eseguito.

A partire da Omnitron 0.3.5 con Xec Ops 0.11.4, i passaggi shell SSH ricevono il proprio ambiente dichiarato e `OMNITRON_PARAMS`. I callback locali possono comunque leggere l'ambiente del controller. Configura credenziali e percorsi sul nodo che li detiene.

## Eseguire una release fissata {#execute-a-pinned-release}

Usa `kind: 'release'` quando un'operazione deve eseguire un membro compilato di una release applicativa installata. La definizione fissa un artefatto producer e un entry point relativo al pacchetto. Omnitron verifica l'installazione selezionata e utilizza il processo Node dell'execution owner residente tramite l'esecutore Xec esistente. La definizione non contiene alcun percorso fisico di installazione o percorso dell'interprete.

Un chiamante eseguito al proprio launch entry compilato e registrato può ottenere l'identità del producer tramite l'API runtime pubblica:

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` registra `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` e `frameworkCommit`. Un artefatto importato mantiene il proprio producer; l'esecuzione registra separatamente la release consumer selezionata. L'entry point deve essere un membro JavaScript fisico compilato della stessa chiusura verificata. Gli argomenti sono elementi letterali di un array; i parametri rimangono in formato JSON in `OMNITRON_PARAMS`.

Prepara e seleziona la release attraverso il normale ciclo di vita dello stack prima di ammettere la pipeline. L'ammissione ricontrolla installazione, identità della sorgente, release selezionata, dichiarazione, ambiente e binding del native owner prima di ogni tentativo. Non installa né prepara un artefatto mancante, non effettua il provisioning dell'infrastruttura, non modifica la selezione della release e non avvia l'applicazione. Questo contratto supporta stack locali con ownership indipendente; i target di release remoti vengono rifiutati. Mantiene l'owner ammesso per tutta la durata dell'esecuzione. La verifica completa ripetuta può risultare onerosa per chiusure di grandi dimensioni.

Usa i normali comandi di salvataggio/esecuzione delle pipeline oppure l'editor JSON avanzato della Console. Il salvataggio conserva il target e gli argomenti. La modifica dell'owner può cambiare l'installazione fisica verificata senza modificare la definizione logica, l'ID o la cronologia; la selezione di un producer diverso richiede un aggiornamento esplicito soggetto a revisione. I dettagli dell'esecuzione mostrano per ogni tentativo artefatto, albero installato, eseguibile, target, durata del native owner, ID del processo e impronta dell'ambiente. I valori delle variabili d'ambiente non vengono copiati in tali evidenze.

Lo step di release non può impostare `PATH`, `NODE_OPTIONS` o `NODE_PATH`. L'applicazione verificata fornisce le proprie opzioni Node limitate alle risorse. I controlli del loader `LD_*` e `DYLD_*` ereditati o dichiarati vengono rifiutati; i percorsi delle librerie Linux vengono derivati esclusivamente dalla chiusura verificata. `cwd` deve essere una directory fisica assoluta e l'output dell'applicazione deve risiedere al di fuori dell'installazione immutabile.

## Revisione e autorizzazioni {#review-and-authority}

Ogni metodo pubblico delle pipeline richiede il ruolo `admin`. L'invocazione rivalida la sessione umana, incluso il ruolo attuale dell'account. Le mutazioni sensibili devono scrivere un audit intent prima di avere effetto; una scrittura di audit fallita nega l'operazione. Il socket Unix riservato all'owner rimane un'interfaccia amministrativa autorizzata dal sistema operativo.

La revisione dell'esecuzione mostra sorgente, nome e ID del target, directory di lavoro, dipendenze, tentativi di ripetizione, condizione e ambiente. Espandi ogni step prima di ammetterlo.

La definizione include una `revision` SHA-256. La Console invia la revisione visualizzata per la revisione; la CLI recupera la definizione selezionata immediatamente prima dell'ammissione. I chiamanti RPC diretti e MCP devono fornire `expectedRevision` sia per l'esecuzione sia per gli aggiornamenti. Se sorgente, target, ambiente o altri campi salvati della definizione sono cambiati, l'ammissione fallisce prima di inserire un'esecuzione. Si tratta di controllo ottimistico della concorrenza, non di un flusso separato di approvazione multi-persona.

La cronologia per singolo step registra un digest della definizione ammessa, ID del target, attore, tentativi, tempistiche, esito e stdout/stderr limitati. Le nuove ammissioni conservano privatamente la definizione serializzata per il ripristino al confine tra step. Non archiviano directory di lavoro arbitrarie né risolvono effetti esterni sconosciuti.

## Aggiornamento delle integrazioni esistenti {#upgrading-existing-integrations}

Esamina le definizioni salvate e i rispettivi chiamanti quando aggiorni il contratto delle pipeline:

- I nomi degli step sono identificatori stabili composti da 1–80 lettere, cifre, underscore, punti o trattini. Aggiorna i riferimenti alle dipendenze quando rinomini uno step.
- I chiamanti RPC diretti recuperano la definizione e inviano la relativa `revision` come `expectedRevision`. Prima di aggiornare, richiedi `conditionalUpdates: true` in quella risposta; i demoni più vecchi ignorano i campi extra della richiesta e non possono far rispettare una precondizione di aggiornamento. Un operatore ricorrente deve fissare la revisione revisionata e interrompere l'invio dopo un conflitto finché l'operatore non esamina la modifica; non deve accettare automaticamente una definizione più recente.
- Sostituisci l'interpolazione del sorgente con parametri dati e rimuovi i descrittori di trigger non supportati. Gli scheduler esterni esistenti possono continuare ad avviare esecuzioni manuali.
- Le nuove integrazioni legate a una release usano `kind: 'release'` e l'identità di un artefatto producer. L'owner risolve l'eseguibile fisico. Le definizioni shell esistenti che confrontano percorsi assoluti o valori `PATH` generati richiedono un chiamante revisionato separatamente e un aggiornamento condizionale esplicito della definizione; questo contratto del framework non le riscrive automaticamente.

Valida le definizioni aggiornate prima di abilitare l'invio ricorrente. La nuova registrazione di una definizione è separata dall'esecuzione dei relativi step di deployment o pubblicazione.

Un'applicazione ricorrente fissata non fissa automaticamente i programmi avviati dagli step shell. Impacchetta gli entry point one-shot insieme all'applicazione e usa un target release per quei membri compilati. Mantieni separate le directory di dati mutabili. Il dispatcher deve richiedere target, argomenti, ambiente e revisione approvati. Il passaggio a un altro producer richiede un aggiornamento condizionale esplicito della definizione; non deve accettare silenziosamente una pipeline modificata né compilare un helper da un checkout di sviluppo durante un'esecuzione in produzione.

## Avanzamento ed errori {#progress-and-failure}

La Console mostra gli stati dei singoli step, il tempo trascorso, il numero di tentativi, gli exit code e l'output. Apri un'esecuzione per i dettagli; la tabella della cronologia recupera i riepiloghi senza scaricare l'output di ogni esecuzione. Un aggiornamento fallito viene mostrato come dato non aggiornato. Su finestre strette, i dettagli utilizzano l'intero viewport e codice o output lunghi restano all'interno della propria area di scorrimento.

`omnitron pipeline cancel <run-id>` registra innanzitutto `cancelling`, invia il segnale al lavoro attivo e attende la terminazione dell'esecutore prima di restituire `{ success, status?, unconfirmed? }`. L'annullamento non annulla le scritture remote né dimostra che un processo remoto scollegato si sia fermato; gli step dipendenti non si avviano dopo l'annullamento. Se la risposta RPC di annullamento va persa o fallisce, CLI e Console riconciliano leggendo l'esecuzione originale tramite `getRunStatus` senza riprovare automaticamente (`pipeline cancel` emette `{ runId, outcome: 'unconfirmed', observedStatus }` ed esce con `1`). `pipeline status` e la cronologia/dettagli delle esecuzioni in Console avvisano gli operatori di verificare il lavoro remoto sulle esecuzioni in stato `cancelling`, `cancelled` e `interrupted`. Un riavvio del demone contrassegna le esecuzioni non terminate come `interrupted`; non riesegue mai le operazioni automaticamente. Ispeziona gli effetti esterni prima di riprovare un'esecuzione interrotta.

Ogni step remoto registra in modo durevole `remoteOutcome: 'unconfirmed'` prima dell'invio, interrompe i tentativi di ripetizione in caso di incertezza o errore e passa a `remoteOutcome: 'completed'` solo a fronte di un'uscita confermata (`exitCode >= 0`, `exitCode === 0` per `xec`, non annullata e non terminata da segnale). `pipeline status` stampa `· remote command <unconfirmed|completed>` per ogni step. Le esecuzioni che contengono almeno uno step `remoteOutcome === 'unconfirmed'` forzano lo stato `interrupted` sulle build dell'issuer, bloccano la continuazione e il ripristino degli step (`completedStep`/`recoverableStep`) e trattengono le ricevute `releaseBuild` e di conferma del deployment tra CLI, Console (`Unconfirmed` nell'attività di deployment), `preparationFromRun` e `deploymentConfirmed`.

I tentativi di release conservano evidenze di esecuzione `prepared`, `started`, `completed` o `unconfirmed`. Se l'esecuzione è iniziata ma non è possibile confermarne il binding o il completamento durevole, il tentativo risulta `unconfirmed` e i tentativi automatici vengono rifiutati. Il ripristino contrassegna come non confermati i tentativi `prepared`/`started` non terminati, preservando al contempo i tentativi completati. La mancata conferma di avvio non dimostra che non si sia verificato alcun effetto. Ispeziona gli effetti prima di rieseguire esplicitamente. La prova dell'owner è un'osservazione, non un lease di processo del sistema operativo né una garanzia di esecuzione exactly-once.

I gruppi di processi locali e i canali SSH Xec partecipano all'annullamento. Un comando che scollega deliberatamente un processo remoto può sopravvivere al proprio canale SSH; la chiusura del canale non prova che ogni effetto collaterale remoto si sia arrestato. Usa job gestiti da Omnitron oppure un playbook esplicitamente reversibile per i servizi a lunga durata.

## Ownership SSH ed effetti incerti {#ssh-ownership-and-uncertain-effects}

Omnitron gestisce autorizzazione, identità dei nodi attendibili, stato durevole delle operazioni, audit e presentazione. Xec gestisce autenticazione SSH, verifica degli host, riutilizzo delle connessioni, canali, SFTP, forwarding e annullamento. Le applicazioni devono utilizzare l'API e i tipi pubblici di Xec anziché importarne la libreria di trasporto o aggiungere un pool di connessioni parallelo.

Xec 0.12 distingue `outcome-unknown` da un errore di comando noto: perdere una risposta dopo l'invio non dimostra se un'operazione sia stata eseguita. Il confine di esecuzione rifiuta la riesecuzione automatica ed espone `recoverable: false`. Ispeziona l'effetto remoto o riconcilia una ricevuta dell'operazione prima di un nuovo tentativo esplicito. Un'interruzione SFTP può lasciare una destinazione parziale; gli helper di upload/download non sono transazioni di deployment atomiche. Il modello di operazioni durevoli di Omnitron deve preservare questa distinzione sia tramite CLI sia tramite Console.

La [checklist di release](./release-readiness.md) distingue questo candidato sorgente verificato dal comportamento della flotta installata. La pubblicazione delle dipendenze e l'attivazione coordinata restano passaggi separati. Le applicazioni esistenti non necessitano di una dipendenza diretta dal trasporto SSH.

## Limiti delle risorse {#resource-bounds}

| Risorsa | Limite |
| --- | --- |
| Step per definizione | 32 |
| Esecuzioni attive per demone | 8 |
| Step concorrenti per esecuzione | 4 |
| Sorgente per step | 128 KiB |
| Parametri | 64 valori JSON scalari, 16 KiB totali |
| Stdout/stderr conservati | 32 KiB per flusso e step |
| Richiesta cronologia | Al massimo 200 riepiloghi |

La persistenza dell'output è limitata tramite throttling e attesa sincrona, applicando backpressure invece di avviare scritture su database senza limiti. Lo stream SSH di Xec rispetta la backpressure in scrittura ed evita una seconda acquisizione illimitata. La cronologia segnala esplicitamente il troncamento. I valori noti di parametri/credenziali e i blocchi di chiavi private vengono oscurati; l'oscuramento è best-effort e non sostituisce l'isolamento dei segreti.

Il demone espone contatori delle esecuzioni con etichette limitate e istogrammi della durata tramite il percorso metriche Titan esistente. Codice, parametri utente e ID delle esecuzioni non sono etichette delle metriche. Consulta [Osservabilità](./observability.md) per interrogare i segnali e [Accesso alla Console](./access.md) per le autorizzazioni effettive.
