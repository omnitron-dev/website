---
id: "it/omnitron/automation"
slug: "/it/docs/omnitron/automation"
title: "Automazione Xec"
description: "Crea, revisiona, esegui e ispeziona pipeline Xec delimitate tramite Console e CLI."
locale: "it"
canonicalId: "omnitron/automation"
canonicalSha256: "78ded28e7c82ea8e"
---

# Automazione Xec {#xec-automation}

Usa **Pipelines** in Console per creare un'automazione, esaminarne il sorgente e i target, eseguirla con parametri e ispezionare ogni passaggio. Le definizioni appartengono al daemon. Dalla versione 0.4.13, selezionando un progetto o uno stack vengono mostrate le definizioni i cui passaggi di release o deployment lo prendono come target. Le esecuzioni utilizzano i target acquisiti al momento dell'ammissione. Il workspace di Omnitron include definizioni solo shell ed esecuzioni precedenti prive di target registrati. Il backend verifica l'autorizzazione dell'operatore su ogni operazione. La CLI richiama lo stesso servizio `OmnitronPipelines`. Omnitron gestisce l'autorità, lo stato persistente delle esecuzioni e la presentazione; `@xec-sh/ops` gestisce il grafo di esecuzione, i tentativi e l'annullamento; `@xec-sh/core` gestisce l'esecuzione dei processi in locale e tramite SSH.

Questo esecutore è destinato ad amministratori fidati. Un processo figlio separato impedisce a uno script di bloccare l'event loop JavaScript del daemon, ma **non** isola in sandbox il filesystem, la rete o i privilegi del sistema operativo. Non concedere a un agente non attendibile l'accesso al socket locale del daemon o a questo esecutore. Consulta il [progetto di integrazione degli agenti](./agents.md).

In Omnitron 0.4.15, l'editor delle dipendenze di Console consente di collegare i passaggi della pipeline e rivederne i predecessori da tastiera. Salva gli stessi archi `dependsOn` letti dalla CLI e il server verifica il grafo prima del salvataggio. I criteri di accettazione per ulteriori operazioni di workflow e attese durevoli sono disponibili nel [contratto del runtime di workflow](./workflow-runtime.md).

Per eventi di spazio su disco, soglie, notifiche locali e l'assegnazione di un'attività a un membro di Studio, apri **Flows**. Un flusso può richiedere una revisione o avviare una pipeline solo release già approvata. [Flussi di eventi](./flows.md)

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

Tra gli altri comandi specializzati delle pipeline figurano
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` e
`omnitron pipeline qualify-recovery <verifier> <input>` per la verifica dei backup
e la qualificazione del ripristino da migrazione.

`parameters.json` contiene un oggetto JSON, ad esempio `{"label":"candidate"}`. Mantieni i file dei parametri privati al di fuori del controllo di versione. I valori dei parametri viaggiano come dati e vengono rappresentati come `[provided]` nella cronologia delle esecuzioni. Ciò non rende sicuro stampare o copiare deliberatamente un segreto.

Ogni comando delle pipeline supporta il flag globale `--json` o `OMNITRON_OUTPUT=json`. Le richieste riuscite emettono un oggetto `{ok: true, data: ...}` su stdout; gli errori delle richieste emettono `{ok: false, error: ...}` su stderr. Una richiesta di stato per un'esecuzione fallita, annullata o interrotta restituisce comunque il relativo record, con codice di uscita 1.

Per aggiornare un'automazione esistente senza sostituirne l'identità o la cronologia delle esecuzioni, verifica prima la sua definizione e `revision` tramite `omnitron --json pipeline list`, quindi esegui:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

L'aggiornamento confronta tale revisione all'interno di una transazione del database. Se un altro editor ha modificato la definizione, il salvataggio fallisce senza sovrascrivere il suo lavoro. Console invia la revisione caricata all'apertura dell'editor e conserva la tua bozza in caso di conflitto. Riapri la definizione corrente e riconcilia entrambe le modifiche prima di salvare nuovamente. Preferisci gli ID quando i nomi risultano ambigui.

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

Usa `omnitron pipeline start` per ammettere una richiesta salvata. Genera e conserva l'UUID
prima dell'invio. La preparazione salva una richiesta in stato
`awaiting-review`, vincolata alla revisione della definizione e a un commitment privato
con chiave dei relativi parametri. Non esegue alcun comando e non occupa alcun worker. Leggi
`review.digest` da quel record, esamina la definizione, quindi avvia lo stesso ID
con quel digest e gli stessi parametri. I valori dei parametri vengono forniti nuovamente;
non vengono copiati nel record di ammissione. Un altro amministratore può approvarla;
la ricevuta distingue `triggeredBy` da `startedBy`.

Console segue la stessa sequenza: **Run → Prepare request → Run automation**.
Chiudendo la finestra di dialogo, la richiesta in sospeso rimane nella cronologia. Riaprila con
**Review request**, oppure annullala senza avviare alcun lavoro. MCP espone le stesse
operazioni `pipeline.prepare`, `pipeline.start` e `pipeline.status`. Questi
restano strumenti amministrativi, non una sandbox per agenti non attendibili.

Un aggiornamento condizionale del database acquisisce una richiesta una sola volta. Se una risposta va persa,
interroga il suo ID o ripeti `start` con lo stesso digest e gli stessi parametri. Una ricevuta
completata rimane recuperabile dopo il riavvio del daemon. La ripetizione di una richiesta con
un'altra pipeline, revisione o set di parametri viene rifiutata. Una definizione modificata
invalida una revisione non ancora avviata; prepara una nuova richiesta per la nuova definizione.

I progetti di release registrati hanno un limite di due esecuzioni all'interno del limite di otto esecuzioni
del daemon. Le pipeline shell e TypeScript senza ambito condividono un budget separato di due esecuzioni.
Una revisione in attesa non occupa alcuno slot, quindi un altro progetto può terminare in modo indipendente.
Il rifiuto per capacità lascia la richiesta originale in attesa di revisione; non
crea un comando sostitutivo né accoda silenziosamente un'attività senza limiti.

## Continuare un grafo interrotto {#continue-an-interrupted-graph}

Omnitron conserva privatamente l'esatta definizione ammessa. La modifica
dell'automazione modificabile non altera un'esecuzione esistente. Dopo un'interruzione:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` ispeziona le prove sul ricevitore; `omnitron pipeline resume` continua da un checkpoint esaminato.
`recovery` elenca i passaggi `completed`, `pending` e `blocked`. Leggi il suo
`digest` corrente prima di riprendere. I passaggi confermati non vengono mai eseguiti di nuovo. I passaggi privi di un
record di invio persistito proseguono nel grafo Xec esistente. Le operazioni avviate di tipo shell,
TypeScript ed entry compilate con effetti sconosciuti bloccano la continuazione;
non esiste alcuna operazione non sicura di “forzatura del successo”. La riconciliazione è di sola lettura sul
ricevitore e aggiorna esclusivamente le prove locali. Fornisci i parametri originali;
il commitment privato salvato rifiuta valori diversi. La ripetizione della stessa ripresa
restituisce la ricevuta esistente. Un checkpoint obsoleto viene rifiutato.

Console espone **Inspect remote receipts** e **Continue remaining steps** nei
dettagli dell'esecuzione. MCP usa `pipeline.reconcile` e `pipeline.resume` con gli stessi
controlli di revisione e autorità. Si tratta di un ripristino al confine tra i passaggi, non della ripresa a metà di
stack JavaScript o script arbitrari. La cronologia delle definizioni non congela
una directory di lavoro arbitraria. I passaggi di release sigillati mantengono la propria verifica separata del
payload. La deduplicazione termina quando la cronologia terminale viene eliminata.

## Riconciliare un deployment remoto {#reconcile-a-remote-deployment}

Un passaggio di deployment invoca il normale ciclo di vita dello stack di ProjectService, inclusi
i relativi controlli di release, i lock e il trasporto sui nodi. Ottieni il digest del manifest di release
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

Sostituisci entrambi i segnaposto del digest con valori verificati. Il target deve essere uno stack remoto
o in cluster. Le sovrascritture di shell, ambiente, directory di lavoro e tentativi sono
vietate: il deployment nativo gestisce tali meccanismi. Usa l'editor JSON avanzato
o `pipeline save`; l'editor visuale preserva il target.

Prima dell'invio, l'esecuzione rende persistente l'insieme atteso di nodi, applicazioni e artefatti.
Dopo una risposta persa, la riconciliazione legge ricevute **verified-launch** aggiornate
da ogni replica attesa. Verifica le release del produttore e del consumatore, il manifest,
l'artefatto, le prove dell'albero installato e lo stato attivo dell'applicazione. Repliche mancanti,
posizionamenti modificati, payload alterati e nodi irraggiungibili restano non confermati.
La sola release selezionata e i file su disco non possono confermare un deployment in esecuzione.

Un'osservazione corrispondente ha come base `observed-target`: la release desiderata è ora
in esecuzione, ma ciò non dimostra quale richiesta ne abbia causato l'avvio né che effetti
applicativi arbitrari siano riusciti. La riconciliazione non esegue mai un nuovo deployment. Quando ogni ricevuta
corrisponde, esamina il nuovo digest di ripristino e prosegui con i passaggi dipendenti. L'annullamento
interrompe i passaggi successivi e attende il completamento di un'operazione nativa già inviata;
non annulla il deployment. L'invio outbox tra controller diversi, la riconciliazione di connettori
arbitrari ed effetti applicativi exactly-once restano fuori ambito.

## Passaggi e target {#steps-and-targets}

| Campo | Significato |
| --- | --- |
| `name` | Chiave univoca nel grafo, 1–80 caratteri tra lettere, cifre, `_`, `.` o `-` |
| `kind` | `shell` per impostazione predefinita; `xec` per TypeScript; `release` per una entry compilata fissata; `deploy` per uno stack remoto verificato; `build-issuer` come passaggio 0 di un workflow di build fissato (seguito da passaggi `xec` locali dipendenti senza tentativi) |
| `run` | Sorgente shell o script TypeScript; assente per i passaggi release/deploy |
| `target` | Release: progetto, stack, app, artefatto ed entry; deploy: progetto, stack, ID release, manifest e revisione di preservazione |
| `args` | Solo per i passaggi release: stringhe letterali di argomenti |
| `cwd` | Directory di lavoro esistente; gli import dei moduli si risolvono relativamente a essa |
| `nodeId` | ID del nodo registrato; l'omissione o `local` seleziona la macchina locale |
| `dependsOn` | Nomi dei passaggi che devono completarsi per primi |
| `timeout` | Scadenza del passaggio in millisecondi; predefinita cinque minuti, massimo 24 ore |
| `retries` | Tentativi aggiuntivi, 0–5; usare solo con operazioni ripetibili |
| `env` | Variabili d'ambiente esplicite |
| `condition` | Una breve espressione sui parametri, ad esempio `params.enabled` o `params.stage == 'test'` |

Uno script Xec riceve `params`, `$` per i comandi locali e `$target` per il target selezionato. TypeScript viene eseguito in un processo figlio locale; la selezione di un nodo remoto non sposta l'interprete sul nodo. Usa `$target` per i comandi remoti. Il server risolve le credenziali SSH dal registro dei nodi e dal vault e richiede una chiave host attendibile. Il browser non riceve mai le credenziali.

I passaggi shell ricevono i parametri in formato JSON tramite `OMNITRON_PARAMS`. La sostituzione nel sorgente `{{parameter}}` viene rifiutata. Le condizioni non supportate e i trigger cron/webhook vengono rifiutati anziché ignorati silenziosamente; questa release supporta i trigger manuali. Xec convalida l'intero grafo delle dipendenze prima che qualsiasi passaggio venga eseguito.

Da Omnitron 0.3.5 con Xec Ops 0.11.4, i passaggi shell SSH ricevono il proprio ambiente dichiarato e `OMNITRON_PARAMS`. Le callback locali possono comunque leggere l'ambiente del controller. Configura credenziali e percorsi sul nodo che li possiede.

## Eseguire una release vincolata {#execute-a-pinned-release}

Usa `kind: 'release'` quando un'operazione deve eseguire un membro compilato di una
release applicativa installata. La definizione vincola un artefatto producer e un
entry point relativo al pacchetto. Omnitron verifica l'installazione selezionata e
utilizza il runtime Node dell'owner di esecuzione residente tramite l'esecutore Xec
esistente. La definizione non contiene alcun percorso fisico di installazione né
alcun percorso dell'interprete.

Un chiamante in esecuzione sul proprio entry point di avvio compilato registrato può
ottenere l'identità del producer tramite l'API runtime pubblica:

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

`artifact` registra `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`,
`projectCommit` e `frameworkCommit`. Un artefatto importato mantiene il proprio
producer; l'esecuzione registra separatamente la release consumer selezionata.
L'entry point deve essere un membro JavaScript fisico compilato della stessa chiusura
verificata. Gli argomenti sono elementi letterali dell'array; i parametri restano
in formato JSON in `OMNITRON_PARAMS`.

Prepara e seleziona la release tramite il normale ciclo di vita dello stack prima
di ammettere la pipeline. L'ammissione verifica nuovamente l'installazione,
l'identità del sorgente, la release selezionata, la dichiarazione, l'ambiente e il
binding nativo dell'owner prima di ogni tentativo. Non installa né prepara un
artefatto mancante, non effettua il provisioning dell'infrastruttura, non modifica
la selezione della release e non avvia l'applicazione. Questo contratto supporta
stack locali con owner indipendenti; i target di release remoti vengono rifiutati.
Mantiene l'owner ammesso per tutta la durata dell'esecuzione. Una verifica completa
ripetuta può risultare onerosa per chiusure di grandi dimensioni.

Usa i normali comandi di salvataggio ed esecuzione della pipeline oppure l'editor
JSON avanzato di Console. Il salvataggio mantiene il target e gli argomenti.
Cambiare l'owner può modificare l'installazione fisica verificata senza cambiare la
definizione logica, l'ID o la cronologia; la selezione di un producer diverso
richiede un aggiornamento esplicito revisionato. I dettagli dell'esecuzione mostrano,
per ciascun tentativo, l'artefatto, l'albero installato, l'eseguibile, il target,
la durata dell'owner nativo, l'ID di processo e l'impronta dell'ambiente. I valori
delle variabili d'ambiente non vengono copiati in questa evidenza.

Lo step di release non può impostare `PATH`, `NODE_OPTIONS` o `NODE_PATH`.
L'applicazione verificata fornisce le proprie opzioni Node limitate alle risorse.
I controlli del loader `LD_*` e `DYLD_*` ereditati o dichiarati vengono rifiutati;
i percorsi delle librerie Linux derivano esclusivamente dalla chiusura verificata.
`cwd` deve essere una directory fisica assoluta e l'output dell'applicazione deve
trovarsi al di fuori dell'installazione immutabile.

## Revisione e autorità {#review-and-authority}

Ogni metodo pubblico della pipeline richiede `admin`. L'invocazione rivalida la sessione umana, incluso il ruolo corrente dell'account. Le mutazioni sensibili devono scrivere un intento di audit prima di avere effetto; il fallimento della scrittura di audit nega l'operazione. Il socket Unix riservato all'owner rimane un'interfaccia amministrativa autorizzata dal sistema operativo.

La schermata di revisione dell'esecuzione mostra sorgente, nome e ID del target, directory di lavoro, dipendenze, tentativi di ripetizione, condizione e ambiente. Espandi ciascuno step prima di ammetterlo.

La definizione include una `revision` SHA-256. Console invia la revisione visualizzata per la revisione; la CLI recupera la definizione selezionata immediatamente prima dell'ammissione. I chiamanti RPC e MCP diretti devono fornire `expectedRevision` sia per l'esecuzione sia per gli aggiornamenti. Se sorgente, target, ambiente o altri campi memorizzati della definizione sono cambiati, l'ammissione fallisce prima di inserire un'esecuzione. Si tratta di un controllo di concorrenza ottimistico, non di un workflow separato di approvazione multi-persona.

La cronologia per singolo step registra un digest della definizione ammessa, l'ID del target, l'attore, i tentativi, le tempistiche, l'esito e stdout/stderr limitati. Le nuove ammissioni conservano privatamente la definizione serializzata per il ripristino ai confini di step. Non archiviano directory di lavoro arbitrarie né risolvono effetti esterni sconosciuti.

## Aggiornamento delle integrazioni esistenti {#upgrading-existing-integrations}

Rivedi le definizioni salvate e i rispettivi chiamanti durante l'aggiornamento del contratto della pipeline:

- I nomi degli step sono identificatori stabili da 1 a 80 caratteri tra lettere, cifre, underscore, punti o trattini. Aggiorna i riferimenti alle dipendenze quando rinomini uno step.
- I chiamanti RPC diretti recuperano la definizione e inviano la relativa `revision` come `expectedRevision`. Prima di aggiornare, richiedi `conditionalUpdates: true` in quella risposta; i demoni più vecchi ignorano i campi aggiuntivi della richiesta e non possono applicare una precondizione di aggiornamento. Un operatore ricorrente dovrebbe vincolare la revisione esaminata e interrompere l'invio dopo un conflitto finché l'operatore non abbia esaminato la modifica; non deve accettare automaticamente una definizione più recente.
- Sostituisci l'interpolazione del sorgente con parametri dati e rimuovi i descrittori di trigger non supportati. Gli scheduler esterni esistenti possono continuare ad avviare esecuzioni manuali.
- Le nuove integrazioni vincolate a una release utilizzano `kind: 'release'` e l'identità di un artefatto producer. L'owner risolve l'eseguibile fisico. Le definizioni shell esistenti che confrontano percorsi assoluti o valori `PATH` generati richiedono un chiamante esaminato separatamente e un aggiornamento condizionale esplicito della definizione; questo contratto del framework non le riscrive automaticamente.

Valida le definizioni aggiornate prima di abilitare l'invio ricorrente. La nuova registrazione di una definizione è separata dall'esecuzione dei suoi step di deployment o pubblicazione.

Un'applicazione ricorrente vincolata non vincola automaticamente i programmi avviati dagli step shell. Impacchetta gli entry point one-shot insieme all'applicazione e usa un target release per quei membri compilati. Mantieni separate le directory dei dati mutabili. Il dispatcher deve richiedere il target, gli argomenti, l'ambiente e la revisione esaminati. Il passaggio a un altro producer richiede un aggiornamento condizionale esplicito della definizione; non deve accettare silenziosamente una pipeline modificata né compilare un helper da un checkout di sviluppo durante un'esecuzione in produzione.

## Avanzamento e fallimenti {#progress-and-failure}

Console mostra gli stati dei singoli step, il tempo trascorso, il numero di tentativi, i codici di uscita e l'output. Apri un'esecuzione per visualizzarne i dettagli; la tabella della cronologia recupera i riepiloghi senza scaricare l'output di ogni esecuzione. Un aggiornamento fallito viene mostrato come dato obsoleto. Su finestre strette, i dettagli occupano l'intero viewport e i blocchi lunghi di codice/output rimangono all'interno della propria area scorrevole.

`omnitron pipeline cancel <run-id>` registra prima `cancelling`, invia un segnale alle attività in corso e attende la terminazione dell'esecutore prima di restituire uno stato terminale. Gli step dipendenti non vengono avviati dopo l'annullamento. Un riavvio del demone contrassegna le esecuzioni non completate come `interrupted`; non ripete mai le operazioni automaticamente. Ispeziona gli effetti esterni prima di riprovare un'esecuzione interrotta.

I tentativi di release conservano evidenze di esecuzione `prepared`, `started`,
`completed` o `unconfirmed`. Se l'esecuzione è iniziata ma il relativo binding o
completamento durevole non può essere confermato, il tentativo diventa
`unconfirmed` e i tentativi automatici di ripetizione vengono rifiutati. Il
ripristino contrassegna come non confermati i tentativi `prepared`/`started` non
completati, preservando al contempo i tentativi completati. La mancata conferma
dell'avvio del processo non dimostra che non si sia verificato alcun effetto.
Ispeziona gli effetti prima di eseguire nuovamente in modo esplicito. La prova
dell'owner è un'osservazione, non un lease di processo del sistema operativo né una
garanzia di esecuzione exactly-once.

I gruppi di processi locali e i canali SSH di Xec partecipano all'annullamento. Un comando che scollega deliberatamente un processo remoto può sopravvivere al proprio canale SSH; la chiusura del canale non è prova che ogni effetto collaterale remoto si sia arrestato. Usa i job gestiti di Omnitron oppure un playbook esplicitamente reversibile per i servizi di lunga durata.

## Ownership SSH ed effetti incerti {#ssh-ownership-and-uncertain-effects}

Omnitron gestisce l'autorizzazione, le identità dei nodi attendibili, lo stato
durevole delle operazioni, l'audit e la presentazione. Xec gestisce
l'autenticazione SSH, la verifica dell'host, il riutilizzo delle connessioni, i
canali, SFTP, il forwarding e l'annullamento. Le applicazioni devono utilizzare
l'API e i tipi pubblici di Xec anziché importarne la libreria di trasporto o
aggiungere un pool di connessioni parallelo.

Xec 0.12 distingue `outcome-unknown` da un fallimento noto del comando: perdere una
risposta dopo l'invio non dimostra se un'operazione sia stata eseguita o meno. Il
confine di esecuzione rifiuta la ripetizione automatica ed espone
`recoverable: false`. Ispeziona l'effetto remoto o riconcilia la ricevuta di
un'operazione prima di un nuovo tentativo esplicito. L'interruzione di SFTP può
lasciare una destinazione parziale; gli helper di upload/download non sono
transazioni di deployment atomiche. Il modello di operazione durevole di Omnitron
deve preservare questa distinzione sia tramite CLI sia tramite Console.

La [checklist di release](./release-readiness.md) distingue questo candidato
sorgente verificato dal comportamento della flotta installata. La pubblicazione
delle dipendenze e l'attivazione coordinata restano passaggi separati. Le
applicazioni esistenti non necessitano di una dipendenza diretta dal trasporto SSH.

## Limiti delle risorse {#resource-bounds}

| Risorsa | Limite |
| --- | --- |
| Step per definizione | 32 |
| Esecuzioni attive per demone | 8 |
| Step concorrenti per esecuzione | 4 |
| Sorgente per step | 128 KiB |
| Parametri | 64 valori JSON scalari, 16 KiB totali |
| stdout/stderr conservati | 32 KiB per stream e step |
| Richiesta cronologia | Al massimo 200 riepiloghi |

La persistenza dell'output è limitata e attesa in modo asincrono, applicando backpressure invece di avviare scritture illimitate su database. Lo stream SSH di Xec rispetta la backpressure in scrittura ed evita una seconda acquisizione illimitata. La cronologia segnala esplicitamente il troncamento. I valori noti di parametri/credenziali e i blocchi di chiavi private vengono oscurati; l'oscuramento è best effort e non sostituisce l'isolamento dei segreti.

Il demone espone contatori delle esecuzioni e istogrammi di durata con etichette limitate attraverso il percorso metriche Titan esistente. Codice, parametri utente e ID di esecuzione non sono etichette metriche. Consulta [Osservabilità](./observability.md) per l'interrogazione dei segnali e [Accesso a Console](./access.md) per i permessi effettivi.
