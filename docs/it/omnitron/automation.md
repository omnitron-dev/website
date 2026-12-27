---
id: "it/omnitron/automation"
slug: "/it/docs/omnitron/automation"
title: "Automazione Xec"
description: "Crea, revisiona, esegui e ispeziona pipeline Xec delimitate tramite Console e CLI."
locale: "it"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Automazione Xec {#xec-automation}

Usa **Pipelines** nella Console per creare un'automazione, esaminarne il sorgente e i target, eseguirla con dei parametri e ispezionare ogni passaggio. Le definizioni appartengono al demone. Dalla versione 0.4.13, selezionando un progetto o uno stack vengono mostrate le definizioni i cui passaggi di rilascio o deployment lo prendono come target. Le esecuzioni utilizzano i target acquisiti al momento dell'ammissione. Il workspace di Omnitron include definizioni esclusivamente shell ed esecuzioni precedenti prive di target registrati. Il backend verifica l'autorizzazione dell'operatore per ogni operazione. La CLI richiama lo stesso servizio `OmnitronPipelines`. Omnitron gestisce l'autorità, lo stato persistente delle esecuzioni e la presentazione; `@xec-sh/ops` gestisce il grafo di esecuzione, i tentativi e l'annullamento; `@xec-sh/core` gestisce l'esecuzione dei processi locali e via SSH.

Questo esecutore è destinato ad amministratori fidati. Un processo figlio separato impedisce a uno script di bloccare l'event loop JavaScript del demone, ma **non** isola in una sandbox il filesystem, la rete o i privilegi del sistema operativo. Non concedere a un agente non fidato l'accesso al socket locale del demone o a questo esecutore. Consulta il [documento di progettazione dell'integrazione degli agenti](./agents.md).

In Omnitron 0.4.15, l'editor delle dipendenze della Console consente di collegare i passaggi della pipeline e di rivedere i rispettivi predecessori tramite tastiera. Salva gli stessi archi `dependsOn` letti dalla CLI e il server verifica il grafo prima del salvataggio. I criteri di accettazione per le operazioni di workflow aggiuntive e le attese durevoli sono disponibili nel [contratto del runtime dei workflow](./workflow-runtime.md).

Per gli eventi relativi allo spazio su disco, le soglie, le notifiche locali e l'assegnazione di un'attività a un membro di Studio, apri **Flows**. Un flusso può richiedere una revisione o avviare una pipeline solo-rilascio già approvata. [Flussi di eventi](./flows.md)

## Prima automazione {#first-automation}

Salva questo contenuto come `inspect.json`, sostituendo la directory di lavoro con una directory di progetto esistente:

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
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

`parameters.json` contiene un oggetto JSON, ad esempio `{"label":"candidate"}`. Mantieni i file dei parametri privati al di fuori del controllo di versione. I valori dei parametri viaggiano come dati e vengono rappresentati come `[provided]` nella cronologia delle esecuzioni. Ciò non rende sicura la stampa o la copia intenzionale di un segreto.

Ogni comando delle pipeline supporta il flag globale `--json` o `OMNITRON_OUTPUT=json`. Le richieste riuscite emettono un singolo oggetto `{ok: true, data: ...}` su stdout; gli errori delle richieste emettono `{ok: false, error: ...}` su stderr. Una richiesta di stato per un'esecuzione fallita, annullata o interrotta restituisce comunque il relativo record, con codice di uscita 1.

Per aggiornare un'automazione esistente senza sostituirne l'identità o la cronologia delle esecuzioni, verifica prima la sua definizione e `revision` in `omnitron --json pipeline list`, quindi esegui:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

L'aggiornamento confronta tale revisione all'interno di una transazione del database. Se un altro editor ha modificato la definizione, il salvataggio fallisce senza sovrascrivere il suo lavoro. La Console invia la revisione caricata all'apertura dell'editor e conserva la tua bozza in caso di conflitto. Riapri la definizione corrente e riconcilia entrambe le modifiche prima di salvare nuovamente. Preferisci gli ID quando i nomi risultano ambigui.

## Richieste durevoli {#durable-requests}

**Disponibile da Omnitron 0.4.13.**
Aggiorna insieme il controller e i relativi client prima di utilizzare questi comandi.
I nuovi client richiedono `prepareRun` e `startRun`; non effettuano un fallback silenzioso
verso l'endpoint di esecuzione non idempotente di un demone precedente.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Usa `omnitron pipeline start` per ammettere una richiesta salvata. Genera e conserva l'UUID
prima dell'invio. La preparazione salva una richiesta in stato `awaiting-review`,
vincolata alla revisione della definizione e a un commitment privato con chiave
dei relativi parametri. Non esegue alcun comando e non occupa alcun worker. Leggi
`review.digest` da quel record, revisiona la definizione, quindi avvia lo stesso ID
con quel digest e gli stessi parametri. I valori dei parametri vengono forniti nuovamente;
non vengono copiati nel record di ammissione. Un altro amministratore può approvarla;
la ricevuta distingue `triggeredBy` da `startedBy`.

La Console utilizza la stessa sequenza: **Run → Prepare request → Run automation**.
Chiudendo la finestra di dialogo, la richiesta in sospeso rimane nella cronologia. Riaprila con
**Review request**, oppure annullala senza avviare alcun lavoro. MCP espone le stesse
operazioni `pipeline.prepare`, `pipeline.start` e `pipeline.status`. Questi
rimangono strumenti amministrativi, non una sandbox per agenti non fidati.

Un aggiornamento condizionale del database acquisisce la richiesta una sola volta. Se una risposta va persa, interroga
il relativo ID o ripeti `start` con lo stesso digest e gli stessi parametri. Una ricevuta
completata rimane recuperabile dopo il riavvio del demone. La ripetizione di una richiesta con
un'altra pipeline, revisione o insieme di parametri viene rifiutata. Una definizione modificata
invalida una revisione non ancora avviata; prepara una nuova richiesta per la nuova definizione.

I progetti di rilascio registrati hanno un limite di due esecuzioni all'interno del limite di otto esecuzioni
del demone. Le pipeline shell e TypeScript prive di ambito condividono un budget separato di due esecuzioni.
Una revisione in attesa non occupa alcuno slot, quindi un altro progetto può terminare in modo indipendente.
Il rifiuto per raggiunta capacità lascia la richiesta originale in attesa di revisione; non crea
un comando sostitutivo né accoda silenziosamente un'attività priva di limiti.

## Continuare un grafo interrotto {#continue-an-interrupted-graph}

Il branch `main` di sviluppo conserva privatamente l'esatta definizione ammessa. La modifica
dell'automazione modificabile non altera un'esecuzione esistente. Dopo un'interruzione:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` ispeziona le evidenze sul ricevente; `omnitron pipeline resume` continua un checkpoint revisionato.
`recovery` elenca i passaggi `completed`, `pending` e `blocked`. Leggi il relativo
`digest` corrente prima di riprendere. I passaggi confermati non vengono mai eseguiti di nuovo. I passaggi privi di un
record di invio persistito continuano nel grafo Xec esistente. Le operazioni avviate di tipo shell,
TypeScript ed entry compilate con effetti sconosciuti bloccano la continuazione;
non esiste alcuna operazione non sicura di "forzatura del successo". La riconciliazione è di sola lettura sul
ricevente e aggiorna soltanto le evidenze locali. Fornisci i parametri originali;
il commitment privato salvato rifiuta valori diversi. Ripetendo la stessa ripresa
viene restituita la ricevuta esistente. Un checkpoint obsoleto viene rifiutato.

La Console espone **Inspect remote receipts** e **Continue remaining steps** nei
dettagli dell'esecuzione. MCP utilizza `pipeline.reconcile` e `pipeline.resume` con gli stessi
controlli di revisione e autorità. Si tratta di un ripristino al confine tra passaggi, non della ripresa a metà di
stack JavaScript o script arbitrari. La cronologia delle definizioni non congela
una directory di lavoro arbitraria. I passaggi di rilascio sigillati mantengono la propria verifica separata del
payload. La deduplicazione termina quando la cronologia terminale viene eliminata.

## Riconciliare un deployment remoto {#reconcile-a-remote-deployment}

Un passaggio di deployment invoca il normale ciclo di vita dello stack di ProjectService, inclusi
i relativi controlli di rilascio, lock e trasporto sui nodi. Ottieni il digest del manifest di rilascio
e una revisione di preservazione dal normale workflow dello stack prima di salvare questo passaggio:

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

Sostituisci entrambi i segnaposto dei digest con valori revisionati. Il target deve essere uno stack remoto
o cluster. Le sovrascritture di shell, ambiente, directory di lavoro e tentativi sono
vietate: il deployment nativo gestisce tali meccanismi. Usa l'editor JSON avanzato
o `pipeline save`; l'editor visivo preserva il target.

Prima dell'invio, l'esecuzione rende persistente l'insieme atteso di nodo/applicazione/artefatto.
Dopo una risposta persa, la riconciliazione legge ricevute **verified-launch** aggiornate
da ogni replica attesa. Verifica i rilasci di producer e consumer, il manifest,
l'artefatto, le evidenze dell'albero installato e lo stato attivo dell'applicazione. Le repliche mancanti,
i posizionamenti cambiati, i payload modificati e i nodi irraggiungibili rimangono non confermati.
Il rilascio selezionato e i soli file su disco non possono confermare un deployment in esecuzione.

Un'osservazione corrispondente ha come base `observed-target`: il rilascio desiderato è ora
in esecuzione, ma ciò non dimostra quale richiesta ne abbia causato l'avvio né che eventuali
effetti applicativi arbitrari siano riusciti. La riconciliazione non esegue mai un nuovo deployment. Una volta che tutte le ricevute
corrispondono, esamina il nuovo digest di ripristino e continua i passaggi dipendenti. L'annullamento
arresta i passaggi successivi e attende che un'operazione nativa già inviata si stabilizzi;
non annulla né inverte il deployment. L'invio outbox cross-controller, la riconciliazione arbitraria
dei connettori e gli effetti applicativi exactly-once restano fuori dall'ambito.

## Passaggi e target {#steps-and-targets}

| Campo | Significato |
| --- | --- |
| `name` | Chiave univoca del grafo, 1–80 lettere, cifre, `_`, `.` o `-` |
| `kind` | `shell` per impostazione predefinita; `xec` per TypeScript; `release` per una entry compilata fissata; `deploy` per uno stack remoto revisionato |
| `run` | Sorgente shell o script TypeScript; assente per i passaggi release/deploy |
| `target` | Release: progetto, stack, app, artefatto ed entry; deploy: progetto, stack, ID di rilascio, manifest e revisione di preservazione |
| `args` | Solo per i passaggi release: stringhe di argomenti letterali |
| `cwd` | Directory di lavoro esistente; gli import dei moduli vengono risolti rispetto ad essa |
| `nodeId` | ID del nodo registrato; l'omissione o `local` seleziona la macchina locale |
| `dependsOn` | Nomi dei passaggi che devono completarsi prima |
| `timeout` | Scadenza del passaggio in millisecondi; valore predefinito cinque minuti, massimo 24 ore |
| `retries` | Tentativi aggiuntivi, 0–5; usare solo con operazioni ripetibili |
| `env` | Voci di ambiente esplicite |
| `condition` | Una breve espressione sui parametri, come `params.enabled` o `params.stage == 'test'` |

Uno script Xec riceve `params`, `$` per i comandi locali e `$target` per il target selezionato. TypeScript viene eseguito in un processo figlio locale; selezionare un nodo remoto non sposta tale interprete sul nodo. Usa `$target` per i comandi remoti. Il server risolve le credenziali SSH dal registro dei nodi e dal vault e richiede una chiave host fidata. Il browser non riceve mai le credenziali.

I passaggi shell ricevono i parametri come JSON in `OMNITRON_PARAMS`. La sostituzione nel sorgente tramite `{{parameter}}` viene rifiutata. Le condizioni non supportate e i trigger cron/webhook vengono rifiutati anziché essere ignorati silenziosamente; questa versione supporta i trigger manuali. Xec convalida l'intero grafo delle dipendenze prima che qualsiasi passaggio venga eseguito.

Da Omnitron 0.3.5 con Xec Ops 0.11.4, i passaggi shell via SSH ricevono il proprio ambiente dichiarato e `OMNITRON_PARAMS`. Le callback locali possono comunque leggere l'ambiente del controller. Configura le credenziali e i percorsi sul nodo che ne è proprietario.

## Eseguire una release fissata {#execute-a-pinned-release}

Usa `kind: 'release'` quando un'operazione deve eseguire un membro compilato di una release dell'applicazione installata. La definizione fissa un artefatto produttore e un punto di ingresso relativo al pacchetto. Omnitron verifica l'installazione selezionata e utilizza l'istanza Node del proprietario dell'esecuzione residente tramite l'esecutore Xec esistente. La definizione non contiene alcun percorso fisico di installazione né alcun percorso dell'interprete.

Un chiamante in esecuzione presso il proprio punto di ingresso di avvio compilato registrato può ottenere l'identità del produttore tramite l'API di runtime pubblica:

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

`artifact` registra `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` e `frameworkCommit`. Un artefatto importato conserva il proprio produttore; l'esecuzione registra separatamente la release del consumatore selezionata. Il punto di ingresso deve essere un membro JavaScript fisico compilato della stessa chiusura verificata. Gli argomenti sono elementi letterali di un array; i parametri rimangono in formato JSON in `OMNITRON_PARAMS`.

Prepara e seleziona la release tramite il normale ciclo di vita dello stack prima di ammettere la pipeline. L'ammissione controlla nuovamente l'installazione, l'identità dell'origine, la release selezionata, la dichiarazione, l'ambiente e il binding nativo del proprietario prima di ogni tentativo. Non installa né prepara un artefatto mancante, non effettua il provisioning dell'infrastruttura, non modifica la selezione della release e non avvia l'applicazione. Questo contratto supporta stack locali con proprietà indipendente; i target di release remoti vengono rifiutati. Durante l'esecuzione mantiene il proprietario ammesso. Una verifica completa ripetuta può risultare onerosa per chiusure di grandi dimensioni.

Usa i normali comandi di salvataggio/esecuzione della pipeline o l'editor JSON avanzato della Console. Il salvataggio conserva il target e gli argomenti. La modifica del proprietario può cambiare l'installazione fisica verificata senza modificare la definizione logica, l'ID o la cronologia; la selezione di un produttore diverso richiede un aggiornamento esplicito e revisionato. I dettagli dell'esecuzione mostrano per ogni tentativo l'artefatto, l'albero installato, l'eseguibile, il target, la durata del proprietario nativo, l'ID del processo e l'impronta dell'ambiente. I valori dell'ambiente non vengono copiati in questa evidenza.

Il passaggio di release non può impostare `PATH`, `NODE_OPTIONS` o `NODE_PATH`. L'applicazione verificata fornisce le proprie opzioni Node relative alle sole risorse. I controlli del loader `LD_*` e `DYLD_*` ereditati o dichiarati vengono rifiutati; i percorsi delle librerie Linux vengono derivati esclusivamente dalla chiusura verificata. `cwd` deve essere una directory fisica assoluta e l'output dell'applicazione deve trovarsi al di fuori dell'installazione immutabile.

## Revisione e autorità {#review-and-authority}

Ogni metodo pubblico della pipeline richiede il ruolo `admin`. L'invocazione rivalida la sessione umana, incluso il ruolo attuale dell'account. Le mutazioni sensibili devono registrare un intento di audit prima di avere effetto; una scrittura di audit non riuscita nega l'operazione. Il socket Unix riservato al proprietario rimane un'interfaccia amministrativa autorizzata dal sistema operativo.

La revisione dell'esecuzione mostra sorgente, nome e ID del target, directory di lavoro, dipendenze, tentativi, condizione e ambiente. Espandi ciascun passaggio prima di ammetterlo.

La definizione contiene una `revision` SHA-256. La Console invia la revisione visualizzata per la revisione; la CLI recupera la definizione selezionata immediatamente prima dell'ammissione. I chiamanti RPC e MCP diretti devono fornire `expectedRevision` sia per l'esecuzione sia per gli aggiornamenti. Se il codice sorgente, i target, l'ambiente o altri campi memorizzati della definizione sono cambiati, l'ammissione fallisce prima di inserire un'esecuzione. Si tratta di un controllo di concorrenza ottimistico, non di un flusso di approvazione separato multi-utente.

La cronologia per passaggio registra un digest della definizione ammessa, l'ID del target, l'attore, i tentativi, i tempi, l'esito e stdout/stderr delimitati. Le nuove ammissioni conservano privatamente la definizione serializzata per il ripristino ai confini dei passaggi. Non archiviano directory di lavoro arbitrarie né risolvono effetti esterni sconosciuti.

## Aggiornamento delle integrazioni esistenti {#upgrading-existing-integrations}

Rivedi le definizioni salvate e i relativi chiamanti quando aggiorni il contratto della pipeline:

- I nomi dei passaggi sono identificatori stabili composti da 1–80 lettere, cifre, underscore, punti o trattini. Aggiorna i riferimenti alle dipendenze quando rinomini un passaggio.
- I chiamanti RPC diretti recuperano la definizione e inviano la relativa `revision` come `expectedRevision`. Prima dell'aggiornamento, richiedi `conditionalUpdates: true` in quella risposta; i daemon meno recenti ignorano i campi aggiuntivi della richiesta e non possono applicare una precondizione di aggiornamento. Un operatore ricorrente dovrebbe fissare la revisione esaminata e interrompere l'invio dopo un conflitto finché l'operatore non riesamina la modifica; non deve accettare automaticamente una definizione più recente.
- Sostituisci l'interpolazione del sorgente con parametri di dati e rimuovi i descrittori di trigger non supportati. Gli scheduler esterni esistenti possono continuare a inviare esecuzioni manuali.
- Le nuove integrazioni vincolate alla release utilizzano `kind: 'release'` e l'identità di un artefatto produttore. Il proprietario risolve l'eseguibile fisico. Le definizioni shell esistenti che confrontano percorsi assoluti o valori `PATH` generati richiedono un chiamante esaminato separatamente e un aggiornamento condizionale esplicito della definizione; questo contratto del framework non le riscrive automaticamente.

Convalida le definizioni aggiornate prima di abilitare l'invio ricorrente. La nuova registrazione di una definizione è separata dall'esecuzione dei relativi passaggi di distribuzione o pubblicazione.

Un'applicazione ricorrente fissata non fissa automaticamente i programmi avviati dai passaggi shell. Impacchetta i punti di ingresso one-shot insieme all'applicazione e usa un target di release per tali membri compilati. Mantieni separate le directory dei dati mutabili. Il dispatcher deve richiedere il target, gli argomenti, l'ambiente e la revisione esaminati. Il passaggio a un altro produttore richiede un aggiornamento condizionale esplicito della definizione; non deve accettare silenziosamente una pipeline modificata né compilare un helper da un checkout di sviluppo durante un'esecuzione in produzione.

## Avanzamento e fallimenti {#progress-and-failure}

La Console mostra gli stati dei singoli passaggi, il tempo trascorso, il numero di tentativi, i codici di uscita e l'output. Apri un'esecuzione per visualizzarne i dettagli; la tabella della cronologia recupera i riepiloghi senza scaricare l'output di ogni esecuzione. Un aggiornamento non riuscito viene mostrato come dati obsoleti. Su finestre strette, i dettagli occupano l'intera viewport e il codice o l'output lungo rimane all'interno della propria area di scorrimento.

`omnitron pipeline cancel <run-id>` registra prima `cancelling`, segnala le attività attive e attende la terminazione dell'esecutore prima di restituire uno stato terminale. I passaggi dipendenti non si avviano dopo l'annullamento. Un riavvio del daemon contrassegna le esecuzioni non completate come `interrupted`; non riesegue mai automaticamente le operazioni. Ispeziona gli effetti esterni prima di riprovare un'esecuzione interrotta.

I tentativi di release conservano evidenze di esecuzione `prepared`, `started`, `completed` o `unconfirmed`. Se l'esecuzione è iniziata ma il relativo binding o completamento durevole non può essere confermato, il tentativo risulta `unconfirmed` e i nuovi tentativi automatici vengono rifiutati. Il ripristino contrassegna i tentativi prepared/started non completati come non confermati, preservando i tentativi completati. La mancata conferma di avvio del processo non dimostra che non si sia verificato alcun effetto. Ispeziona gli effetti prima di rieseguire esplicitamente. La prova del proprietario è un'osservazione, non un lease di processo del sistema operativo né una promessa di esecuzione exactly-once.

I gruppi di processi locali e i canali SSH di Xec partecipano all'annullamento. Un comando che scollega deliberatamente un processo remoto può sopravvivere al proprio canale SSH; la chiusura del canale non prova che ogni effetto collaterale remoto si sia arrestato. Usa job Omnitron gestiti o un playbook esplicitamente reversibile per i servizi di lunga durata.

## Proprietà SSH ed effetti incerti {#ssh-ownership-and-uncertain-effects}

Omnitron gestisce l'autorizzazione, le identità dei nodi attendibili, lo stato durevole delle operazioni, l'audit e la presentazione. Xec gestisce l'autenticazione SSH, la verifica dell'host, il riutilizzo delle connessioni, i canali, SFTP, il forwarding e l'annullamento. Le applicazioni devono utilizzare l'API e i tipi pubblici di Xec anziché importarne la libreria di trasporto o aggiungere un pool di connessioni parallelo.

Xec 0.12 distingue `outcome-unknown` da un fallimento noto del comando: la perdita di una risposta dopo l'invio non dimostra se un'operazione sia stata eseguita. Il confine di esecuzione rifiuta la riesecuzione automatica ed espone `recoverable: false`. Ispeziona l'effetto remoto o riconcilia una ricevuta dell'operazione prima di un nuovo tentativo esplicito. L'interruzione SFTP può lasciare una destinazione parziale; gli helper di upload/download non sono transazioni di distribuzione atomiche. Il modello di operazioni durevoli di Omnitron deve preservare questa distinzione sia tramite CLI sia tramite Console.

La [checklist di release](./release-readiness.md) distingue questo candidato sorgente verificato dal comportamento della flotta installata. La pubblicazione delle dipendenze e l'attivazione coordinata rimangono passaggi separati. Le applicazioni esistenti non necessitano di una dipendenza diretta dal trasporto SSH.

## Limiti delle risorse {#resource-bounds}

| Risorsa | Limite |
| --- | --- |
| Passaggi per definizione | 32 |
| Esecuzioni attive per daemon | 8 |
| Passaggi concorrenti per esecuzione | 4 |
| Sorgente per passaggio | 128 KiB |
| Parametri | 64 valori JSON scalari, 16 KiB in totale |
| stdout/stderr conservati | 32 KiB per stream e passaggio |
| Richiesta cronologia | Al massimo 200 riepiloghi |

La persistenza dell'output viene regolata e attesa, applicando backpressure anziché avviare scritture illimitate sul database. Lo stream SSH di Xec rispetta la backpressure in scrittura ed evita una seconda acquisizione illimitata. La cronologia segnala esplicitamente il troncamento. I valori noti di parametri/credenziali e i blocchi di chiavi private vengono oscurati; l'oscuramento è di tipo best-effort e non sostituisce l'isolamento dei segreti.

Il daemon espone contatori delle esecuzioni con etichette delimitate e istogrammi di durata tramite il percorso esistente delle metriche Titan. Codice, parametri utente e ID di esecuzione non sono etichette delle metriche. Consulta [Osservabilità](./observability.md) per interrogare i segnali e [Accesso alla Console](./access.md) per le autorizzazioni effettive.
