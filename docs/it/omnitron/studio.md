---
id: "it/omnitron/studio"
slug: "/it/docs/omnitron/studio"
title: "Agent Studio e automazione"
description: "Crea un team con un modello leader, collega adapter locali, condividi il lavoro ed esamina le proposte di automazione dal vivo nell'editor dei flussi."
locale: "it"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio e automazione {#agent-studio-and-automation}

:::info{title="Disponibilità"}
Omnitron 0.4.15 include stanze di team, connettori per abbonamenti locali, l'editor visuale dei flussi e starter di progetto che puoi esaminare prima della creazione. La delega degli agenti tra controller diversi, i client mobili nativi e le operazioni sui dispositivi sono obiettivi progettuali. [Note di rilascio](../community/changelog.md)
:::

Il punto di ingresso `@omnitron-dev/omnitron/studio/mcp` espone `openStudioMcp` per un endpoint di strumenti locale con ambito limitato al turno. Il connettore fornisce la funzione di invocazione e il segnale di interruzione. La stanza e il relativo turno delegato determinano quali richieste sono autorizzate. [Indice API](../reference/api-index.mdx)

## Lavorare in team {#team-room}

Apri **Agent Studio → Nuovo team** nell'area di lavoro del progetto. Assegna un nome alla stanza. Seleziona un leader con supporto agli strumenti di stanza e scegli quali altri provider possono partecipare. Imposta un numero massimo di membri, un limite alle deleghe e un livello di costo. Puoi ispezionare il team vuoto prima di inviare il primo messaggio.

Collega un adapter installato con `omnitron studio connect <project> --account <id> --provider <name>`. Studio mostra il comando per l'account e l'area di lavoro selezionati. Esegui `omnitron studio doctor` sul controller per verificarne la disponibilità. Codex e le installazioni supportate di Claude Code con accesso effettuato possono guidare una stanza. Antigravity può completare un incarico utilizzando il suo adapter headless rigoroso. La verifica integrata per Kimi segnala se è disponibile un'installazione. L'esecuzione di Kimi in una stanza richiede un connettore qualificato per tale installazione.

Per collegare il tuo servizio di inferenza, esegui un connettore sul controller sotto l'autorità del relativo amministratore. Il connettore chiama `OmnitronStudio.connectAdapter` e annuncia i propri modelli per un account Console e un progetto sotto un nome come `example.org/research`. Selezionalo come leader quando fornisce strumenti di stanza, oppure abilitalo in **Limiti del team → Adapter consentiti** prima di assegnargli del lavoro. I team esistenti mantengono i propri provider approvati all'arrivo di nuovi connettori.

| Cosa vuoi fare | Dove farlo | Cosa puoi verificare |
| --- | --- | --- |
| Inviare una domanda a un membro | Seleziona il destinatario in **Chat** | Il registro indica mittente, destinatario e risultato del provider |
| Dividere il lavoro tra due modelli | **Membri → Aggiungi membro**, poi **Attività**, oppure chiedi al leader di delegare | Incarichi indipendenti, stato e risultati restituiti |
| Conservare un vincolo concordato | **Memoria → Aggiungi nota** | Autore e revisione, incluso un conflitto se qualcuno ha modificato prima la nota |
| Trasformare un suggerimento in un'automazione | **Flussi → Apri nell'editor dei flussi** | Area di lavoro originale, grafo modificabile, evento di esempio e recapiti proposti |

Un leader può ispezionare i cataloghi dei modelli collegati e chiedere al controller di arruolare uno specialista qualificato. La scelta del modello rispetta i limiti di provider e di prezzo della stanza. Il solo nome del modello annunciato da un connettore non fornisce alcuna informazione sul suo costo o sulle sue capacità. Quando i worker assegnati terminano, i loro risultati diventano disponibili al leader per una sintesi nella sua conversazione originale con il provider.

I compagni di team possono leggere i turni e le note condivisi esplicitamente. Gli abbonamenti locali, le conversazioni con i provider e la sessione dell'operatore rimangono privati. Per passare una proposta a un altro amministratore, scegli **Invia per revisione dell'amministratore** nella stanza e copia il link di revisione. Questo apre il grafo condiviso nell'area di lavoro del progetto. L'amministratore può ispezionarne i parametri e gli effetti di esempio prima dell'attivazione. [Creare un flusso per lo spazio su disco](./flows.md)

### CLI del connettore locale, policy dei modelli e adapter personalizzati {#studio-cli-and-model-policy}

Ispeziona le CLI dei provider installate e collega un adapter per abbonamenti locali dall'host del controller:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Concorrenza e limiti dei payload:** `--jobs` accetta `1–8` turni concorrenti (impostazione predefinita: `1` attivo, `16` in coda). I singoli messaggi e gli snippet di testo allegati sono limitati a `32 KiB`. I turni interrotti espongono controlli espliciti: **Interrompi turno**, **Riprova la stessa richiesta** e **Ritira richiesta**.
- **Responsabilità e policy di selezione dei modelli:** ogni incarico di Studio dichiara una responsabilità — `analyst` (`general`/`reasoning`), `engineer` (`code`), `reviewer` (`reasoning`/`code`) o `operator` (`general`/`reasoning`). Queste determinano l'output atteso (`analysis`, `patch`, `review`, `runbook`) e non sostituiscono mai il controllo RBAC di Omnitron. Gli helper condivisi sicuri per il browser esportati da `@omnitron-dev/omnitron/dto/services` (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`, `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`) richiedono un tetto esplicito `maxPrice` o `maxCostTier` per la selezione automatica, risolvono i pareggi per ID del modello in ordine di code point, preservano i contatori di token o addebiti mancanti come `null` (mai `0`) e rifiutano il fallback silenzioso al momento del nuovo tentativo.
- **Adapter per provider personalizzati:** un processo amministrativo locale si connette tramite `UnixSocketTransport`, annuncia fino a `32` cataloghi per account sotto un ID provider con namespace (come `example.org/research`) ed esegue il ciclo `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` su `OmnitronStudio`, servendo strumenti con ambito limitato al turno tramite `openStudioMcp` → `OmnitronStudio.teamTool`.

## Provare Agent Studio {#try-agent-studio}

1. Apri **Area di lavoro → Agent Studio** come operatore o amministratore. Seleziona Codex o Antigravity. In **Dettagli di connessione**, copia il comando di connessione ed eseguilo sull'host del daemon come utente del sistema operativo titolare dell'abbonamento. Lascia il processo in esecuzione.
2. Scegli **Pianifica un progetto** nell'area di lavoro di sistema. Descrivi il lavoro e un risultato osservabile. Ad esempio: «Registra il risultato di un controllo locale così da poterlo ispezionare domani». L'analista chiede i dettagli mancanti, ad esempio se il controllo viene eseguito su richiesta o necessita di un servizio residente.
3. Apri **Esamina starter del progetto** quando la raccomandazione è pronta. Il modulo mostra la destinazione nell'area di lavoro, le dipendenze esatte, i comandi, gli effetti e i file sorgente. Puoi modificare qualsiasi selezione. Il server genera una nuova revisione quando il piano cambia.
4. Un amministratore può selezionare **Crea progetto** per scrivere e registrare i file esaminati. Il README generato fornisce i comandi di installazione e di primo avvio. Lo stesso modulo è disponibile direttamente in **Progetti**.

Per un progetto esistente già registrato, seleziona la sua area di lavoro e apri una conversazione al suo interno. Il connettore rileva i modelli dalla CLI del provider installata. Scegli un modello esplicitamente oppure fornisci una policy qualificata per l'instradamento automatico in base all'attività e al budget. Ogni turno completato registra i conteggi dei token segnalati dal provider. Una directory di lavoro temporanea privata separa la conversazione dai file del progetto. **Allega testo** aggiunge il testo selezionato al prompt modificabile. Il provider riceve il testo inviato tramite l'account dell'abbonato.

[Scegliere tra Xec, Kysera e un servizio](./projects.md#choose-a-project) spiega esattamente cosa esegue ogni starter.

## Inviare un flusso a un altro controller per la revisione {#peer-flow-review}

Omnitron 0.4.15 include questo flusso di lavoro. Entrambi i controller devono ospitare **Flussi** e il controller mittente deve aver registrato il destinatario e approvato la sua chiave host SSH.

Il trasferimento accetta grafi salvati fino a 64 KiB contenenti nodi **Input manuale** e **Notifica locale**. Condivide il nome del flusso, i nodi, il testo della notifica e le connessioni. I messaggi di Studio, la memoria e le credenziali dei provider restano sul controller di origine. Per una proposta privata di Studio, usa prima **Invia per revisione dell'amministratore** in modo che un amministratore locale possa aprire la revisione salvata.

1. **Amministratore mittente.** Apri il flusso salvato nel relativo progetto e scegli **Condividi con un controller**. Seleziona il nodo destinatario, esamina il grafo, quindi scegli **Prepara offerta pubblica**. Fornisci l'offerta pubblica all'amministratore destinatario attraverso il canale stabilito.
2. **Amministratore destinatario.** Apri **Flussi** nel progetto con lo stesso nome e seleziona lo stesso stack se l'origine ne utilizza uno. Scegli **Ricevi un flusso**, incolla l'offerta e verifica l'ID di trasferimento, la registrazione di origine e il digest del grafo con il mittente. Scegli **Emetti invito** e restituisci l'invito pubblico. È valido per dieci minuti e può essere ritirato con **Revoca invito** fino all'arrivo della bozza.
3. **Amministratore mittente.** Incolla l'invito, verifica la registrazione del destinatario e scegli **Invia grafo revisionato**. Il mittente verifica l'installazione emittente sulla connessione Netron autenticata prima di inviare il grafo crittografato. Ciascuna parte verifica la registrazione del proprio progetto.
4. **Amministratore destinatario.** Usa l'offerta originale con **Verifica trasferimento in entrata**, quindi **Apri bozza ricevuta**. La destinazione registra insieme una bozza inattiva e la relativa ricevuta. Visualizza l'anteprima del grafo e approva separatamente l'attivazione in una sessione locale. Ciascun controller può ora modificare e gestire la propria copia in modo indipendente.

Se la risposta viene persa, riapri il flusso salvato originale, seleziona lo stesso nodo, incolla l'invito originale e scegli **Verifica ricevuta**. Una volta accettato, un trasferimento restituisce l'ID e la revisione della prima bozza di destinazione anche attraverso riavvii, scadenza dell'invito e modifiche successive. Se la consegna non è ancora confermata, conserva l'invito originale per il controllo successivo. Un invito revocato o scaduto e non utilizzato richiede una nuova offerta.

## Flussi di lavoro e limiti attuali {#the-everyday-experience}

| Flusso di lavoro | Disponibile nella 0.4.15 | Cosa resta da implementare |
| --- | --- | --- |
| Avviare un progetto | Discutere i requisiti, ispezionare i file e le dipendenze dello starter e approvare la creazione in Progetti | Modifiche dell'agente in un checkout isolato con accettazione indipendente |
| Modificare un progetto esistente | Aprire la sua stanza di Studio, allegare il testo selezionato, assegnare un revisore e registrare il risultato | Applicazione della patch proposta da un agente all'albero di lavoro |
| Automatizzare un'operazione | Disegnare un grafo, visualizzare l'anteprima di un campione, esaminare la revisione e seguire le ricevute di consegna | Modifica e attivazione del grafo di un altro controller dallo stesso editor |
| Osservare una mesh | Selezionare un nodo registrato e un punto di mount, osservare lo spazio libero e ispezionare le lacune dopo la riconnessione | Riproduzione dei campioni mai ricevuti dal controller di monitoraggio |
| Lavorare da telefono | Usare la Console reattiva per seguire le attività ed esaminare le proposte | Client mobili nativi e operazioni sui dispositivi autorizzate |

## Fondamenti e lavoro rimanente {#implementation-baseline}

Esaminato rispetto a [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
e [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
il 16 novembre 2026. La tabella descrive tale implementazione storica. Le procedure guidate precedenti descrivono le stanze di team, l'MCP con ambito di turno e la casella di flusso persistente rilasciati successivamente.

| Implementazione esistente | Riutilizzo | Lacuna prima che questo progetto possa essere rilasciato |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) e Xec Pipeline | Validazione del grafo, esecuzione, cancellazione, controlli di revisione e record di esecuzione | Solo trigger manuali; il riavvio contrassegna il lavoro incompiuto come interrotto; non è un motore di workflow arbitrario durevole |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Passaggio dei dati, ordinamento delle dipendenze e ambiti di comando proprietari | Lo stato dei task è mantenuto in memoria; i callback JavaScript non sono automaticamente rieseguibili (replayable) |
| Operazioni di rilascio e backup di Omnitron | Piani con ambito definito, identità degli artefatti, giornali delle operazioni selezionate e riconciliazione | Nessun contratto universale exactly-once per effetti esterni arbitrari |
| Netron, Titan e Access | Primitive di comunicazione, ciclo di vita, principal e policy | Delega degli agenti con ambito di esecuzione (run-scoped) e applicazione delle policy a ogni confine di strumento |
| [Bridge MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Strumenti locali esistenti per l'operatore | Ciclo di vita del protocollo, validazione, cancellazione e concorrenza limitata richiedono qualificazione prima dell'uso come broker per agenti con restrizioni |
| Prism e Lumen | UI condivisa, documentazione interattiva, ricerca locale e pubblicazione statica | Renderer mobile nativi e authoring visivo per ulteriori operazioni di workflow |

A quella revisione, il bridge MCP annuncia un protocollo e una versione precedenti fissi, invia
esso stesso la notifica di inizializzazione e ignora le notifiche di cancellazione.
L'accesso locale esistente dell'operatore non deve essere rappresentato come un'identità
di agente in sandbox. Il [design di sicurezza degli agenti](./agents.md) rimane l'autorità per
delega e isolamento; questo documento aggiunge semantica di creazione, federazione e workflow
senza definire un secondo sistema di permessi.

## Riferimenti per coordinamento e automazione {#reference-systems}

| Riferimento | Contributo progettuale utile | Decisione Omnitron |
| --- | --- | --- |
| [Architettura T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Workspace gestiti dal server, stato client condiviso, gestione transazionale di intenti ed effetti | Mantenere questi confini; usare Netron/Titan e il modello operativo esistente |
| [Runtime di connessione T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Un ciclo di vita di connessione per ambiente; separazione tra stato di salute del trasporto e freschezza dei dati | Collocare la sincronizzazione condivisa nel livello client Netron, non nelle singole viste |
| [Impeccable](https://impeccable.style/docs/) | Contesto di prodotto, contesto di design system, critica mirata e verifiche di design deterministiche | Linee guida di qualità integrate e versionate più verifiche indipendenti; la critica soggettiva rimane etichettata come giudizio |
| [Team di Claude Code](https://code.claude.com/docs/en/agent-teams) | Un lead, compagni di team nominati, una lista di task e messaggi indirizzati | Ogni membro della stanza può usare un adattatore locale e una conversazione di provider diversi |
| [Orchestrazione agenti OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Un manager può mantenere la responsabilità mentre gli specialisti lavorano | Raccogliere i risultati di un gruppo di assegnazione in un unico follow-up per lo stesso lead |
| [Team con selettore AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) e [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Selezione dei ruoli e terminazione esplicita | Vincolare la partecipazione a cataloghi verificati e limitare il lavoro figlio per ogni richiesta dell'operatore |
| [Concetti di Node-RED](https://nodered.org/docs/user-guide/concepts) | Flussi guidati dai messaggi, sottoflussi riutilizzabili e composizione comprensibile | Porte tipizzate e persistenza esplicita, contropressione (backpressure) e policy sugli effetti |
| [Modalità coda di n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Separazione tra ingresso, lavoro in coda e worker | Code di progetto limitate e ammissione esplicita; l'esecuzione rimane in Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Passaggi espliciti dell'agente, stato del flusso e decisioni umane | I passaggi dell'agente utilizzano lo stesso contratto di task e verificatore degli altri punti di ingresso |
| [Esecuzione Temporal](https://docs.temporal.io/workflow-execution) e [azioni Restate](https://docs.restate.dev/foundations/actions) | Transizioni di stato durevoli e risultati esterni registrati | Adottare una semantica di durabilità esplicita, senza aggiungere silenziosamente un altro servizio di esecuzione |

T3 Code dispone di veri [client mobile Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
e di una [shell desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
La sua [telemetria di prodotto](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
e il [confine del filesystem dell'account server](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
non sono i valori predefiniti proposti qui. Il workspace dell'agente di Omnitron deve essere isolato
dall'account del controller e dagli altri progetti. Nessun servizio di analytics di terze parti è
richiesto da questo progetto.

Questi sono studi di riferimento, non dipendenze selezionate per essere copiate. T3 Code è
sotto [licenza MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
La [licenza Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
e gli avvisi di Impeccable si applicano al materiale riutilizzato. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
e [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) hanno
confini di licenza che variano in base al componente. Qualsiasi riutilizzo di codice richiede una
revisione della licenza specifica per file e il mantenimento degli avvisi.

## Un unico percorso di esecuzione {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| Livello | Singola responsabilità |
| --- | --- |
| Netron | Trasporto tipizzato, richieste autenticate, sottoscrizioni e backpressure; i protocolli esterni si adattano ai margini (edge) |
| Titan e Access | Ciclo di vita del servizio, propagazione del principal e valutazione condivisa delle policy |
| Xec Core/Ops | Ambiti di esecuzione, cancellazione, target, validazione del grafo e primitive riutilizzabili di esecuzione dei workflow |
| Omnitron | Progetti, collocamento, ammissione dei task, orchestrazione durevole, ricevute delle operazioni e riconciliazione specifica di dominio |
| Prism | Controlli coerenti del workbench, modifica del grafo, superfici di revisione, accessibilità e design token condivisi |
| Lumen | Documentazione versionata per umani e agenti, esempi e linee guida ingegneristiche |
| Database Kysera/Titan | Repository transazionali ed evoluzione dello schema; nessun secondo livello di persistenza ad hoc |

Mantieni le operazioni deterministiche sul grafo e la semantica portabile dei task in Xec.
Omnitron fornisce adattatori di persistenza, principal e risorse a quel motore.
Non implementare un pianificatore di tentativi (retry scheduler) per il canvas, un altro per gli agenti e un
terzo per la CLI. Non interpretare uno script Xec arbitrario come un workflow
rieseguibile in sicurezza: è un'attività esplicita con effetti dichiarati.

## Task, esecuzione, tentativo ed effetto {#task-run-attempt-and-effect}

Un **task** detiene il risultato desiderato e il contratto di accettazione. Una **esecuzione (run)** fissa un
piano, uno snapshot dei sorgenti, una policy e un budget. Un **tentativo (attempt)** è una singola esecuzione di un
passaggio. Un **effetto (effect)** identifica una singola modifica esterna intenzionale attraverso i tentativi.
Una conversazione con il provider è collegata a una run; non è lo stato autorevole della
run.

Rendi persistenti la deduplicazione dei comandi, i controlli di revisione attesa, la transizione di stato e
l'intento outbox in un'unica transazione. Un worker acquisisce un elemento dell'outbox sotto un lease
e una generazione di fencing. Un comando duplicato con lo stesso ambito dell'attore e
digest del payload restituisce la sua ricevuta originale; lo stesso ID con un payload diverso
viene rifiutato. Non eseguire mai I/O esterno all'interno di quella transazione.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

La cancellazione richiesta non equivale alla cancellazione completata. La compensazione è una nuova
operazione autorizzata con un proprio risultato; non cancella la storia
originale. Il ripristino dei sorgenti non annulla un'email, un pagamento o una migrazione del
database. Il ripristino (recovery) deve ispezionare la ricevuta del destinatario prima di ritentare un
effetto non confermato. Senza supporto di idempotenza o riconciliazione, fermati in attesa di una
decisione invece di promettere un'esecuzione exactly-once.

## Record durevoli e confini del protocollo {#durable-records}

I seguenti sono record semantici proposti, non ancora tipi SDK esportati. Definisci
gli schemi a runtime una sola volta e deriva da essi DTO TypeScript, form CLI, form Console e
adattatori di protocollo esterni.

| Record | Identità e vincoli richiesti |
| --- | --- |
| Contratto di task (Task contract) | ID del task, principal responsabile, revisione dei requisiti, revisione di accettazione, workspace e policy sui dati |
| Piano di esecuzione (Run plan) | ID della run, revisione del task, digest di sorgenti/artefatti, passaggi tipizzati, target, revisione della policy e prenotazione del budget |
| Concessione (Grant) | Emittente, soggetto, destinatario (audience), delega padre, operazioni/risorse consentite, scadenza e generazione di revoca |
| Decisione (Decision) | Digest del piano, attore, decisione, scadenza, nonce monouso e separazione dei compiti richiesta |
| Intento di effetto (Effect intent) | ID di run/step/attempt, ID stabile dell'effetto, destinatario, digest di input e classe di replay |
| Ricevuta (Receipt) | ID dell'effetto, identità del destinatario, generazione di autorità, risultato osservato e riferimenti alle evidenze |
| Evento (Event) | ID dello stream, sequenza ordinata, versione dello schema, ID di causalità/correlazione e riferimento limitato al payload |
| Evidenza (Evidence) | ID del criterio, identità/versione del verificatore, digest di artefatto/ambiente, risultato, completezza e riferimenti agli artefatti conservati |

Una ricevuta non può dimostrare più di quanto il suo destinatario abbia osservato. Usa risultati distinti
per accettato, avviato, riuscito, fallito, cancellato e non confermato. Non
collassare mai un timeout o una risposta persa in un fallimento senza effetto. Interi serializzati,
unità temporali e campi assenti/sconosciuti hanno schemi espliciti. Preserva errori strutturati
e diagnostica limitata senza inviare segreti al client.

Il protocollo iniziale necessita delle operazioni inspect, validate, prepare, admit, observe, cancel,
reconcile e compensate. I metodi di sola lettura non avviano lavoro.
Prepare restituisce gli effetti esatti e i requisiti irrisolti. Admit confronta
atomicamente il digest revisionato con le revisioni correnti pertinenti. Reconcile
interroga l'operazione esistente; non crea segretamente un'altra run.

Rendi persistenti lo stato di task/run, le decisioni, le ricevute dei comandi e gli effetti pendenti tramite
l'astrazione di database esistente. Lease delle risorse e vincoli di univocità
proteggono l'ammissione concorrente. Mantieni log estesi, media e artefatti fuori dalle righe di stato
hot; archivia riferimenti controllati con metadati di ritenzione e accesso.
La prenotazione del budget è transazionale lungo l'albero dei task e viene restituita al
completamento confermato, non in base alla stima di un agente. Riserva capacità per il ripristino
e la diagnostica affinché i worker sovraccarichi non possano bloccare la propria cancellazione.

Le sottoscrizioni riprendono da una sequenza per stream e dispongono di buffer limitati.
Quando la storia è stata compattata, restituisci un confine di snapshot esplicito; un client
non deve unire un replay incompleto in una proiezione più recente. I backup del database,
il ripristino e la compattazione della storia devono preservare le concessioni attive, gli effetti
in sospeso e la deduplicazione dei comandi per l'orizzonte di ritenzione dichiarato.

## I programmi visuali e il codice sorgente sono lo stesso artefatto {#visual-programs-and-source}

Utilizza un'unica rappresentazione intermedia versionata e validata da schema per il sottoinsieme portabile dei workflow. Contiene ID dei nodi stabili, porte di input/output tipizzate, archi di dipendenza, classe di effetto, riferimenti ai target, timeout, policy di retry e compensazione, versioni degli artefatti e requisiti di risorse limitati. Le coordinate del canvas sono metadati di presentazione, non semantica eseguibile.

Una dichiarazione TypeScript generata di questo sottoinsieme e l'editor visuale devono eseguire il round-trip attraverso la stessa rappresentazione senza perdere semantica. Il codice TypeScript arbitrario rimane un'attività di codice fissata con input e output espliciti; non viene decompilato silenziosamente in un grafo modificabile. I costrutti non supportati vengono mostrati come tali, mai approssimati.

Nodi iniziali: input, trasformazione tipizzata, diramazione, mappa parallela limitata, task Xec, operazione Netron, task dell'agente, verifica, decisione umana, timer e output. I cicli richiedono un budget di iterazioni o di tempo. La semantica di join distingue tra tutti i risultati, il primo risultato riuscito e i risultati a quorum. Gli archi di errore e cancellazione sono espliciti. I segreti utilizzano riferimenti risolti dal server, mai campi di testo sul canvas.

Una revisione di un flusso è immutabile una volta ammessa. La modifica crea una nuova revisione. Le esecuzioni attive mantengono la loro definizione fissata. L'aggiornamento o la migrazione di un'esecuzione in attesa è un'operazione soggetta a revisione con controlli di compatibilità sullo schema dello stato. I futuri trigger cron, webhook ed evento richiedono cursori durevoli, deduplicazione, policy di misfire, gestione di fusi orari/DST e gestione del sovraccarico prima del rilascio.

L'editor fornisce un elenco di passaggi accessibile da tastiera equivalente al canvas, errori di connessione tipizzati, annulla/ripeti, diff leggibili ed evidenze per singolo passaggio. I grafi di grandi dimensioni caricano i dettagli su richiesta. Su mobile inizialmente si ispezionano e si controllano le esecuzioni; uno schermo piccolo non è costretto a riprodurre un canvas desktop.

Il [design del runtime di automazione](./workflow-runtime.md) specifica la semantica di dati e controllo, i contratti dei connettori, la pianificazione, il debugging e gli scenari comparativi di accettazione per questa rappresentazione condivisa.

## La federazione degli agenti segue l'autorità umana {#agent-federation}

Ogni task ha un responsabile umano o un service principal amministrato in modo esplicito. Un agente può creare un task figlio solo all'interno di una concessione delegabile. Il figlio riceve l'intersezione tra l'autorità corrente del genitore, la policy di progetto, le destinazioni consentite, l'ambito di esecuzione, la scadenza e il budget residuo. La delega non può aumentare i permessi, azzerare i budget o nascondere la discendenza.

Ogni dominio di trust valida la propria ammissione. I messaggi firmati vincolano mittente, destinatario, ID di task/esecuzione, digest del payload, nonce e scadenza. L'annuncio delle capacità di un nodo remoto descrive la compatibilità; non costituisce una concessione di accesso. I nodi registrati fissano l'identità e mantengono la protezione dal replay. Il comportamento in caso di revoca e partizione di rete è esplicito: le nuove mutazioni richiedono un'autorità valida al momento; gli effetti già ammessi richiedono un contenimento limitato.

La concorrenza è gestita per workspace, stack o altra risorsa interessata. I progetti indipendenti procedono in parallelo. Due agenti non possono promuovere contemporaneamente revisioni in conflitto dello stesso progetto. Ordina i lock in modo coerente e usa compare-and-set al commit; la contesa in coda deve essere visibile. Un progetto bloccato non deve trattenere un lock di rilascio sull'intera flotta.

MCP espone gli strumenti, [ACP](https://agentclientprotocol.com/get-started/introduction) adatta i coding agent e [A2A](https://a2a-protocol.org/latest/specification/) può fornire interoperabilità esterna per i task. Tutti terminano presso un adattatore consapevole delle policy. La comunicazione interna rimane su Netron. I token del provider, le sessioni di trasporto e le capacità di Omnitron sono credenziali distinte; nessuna viene inoltrata in sostituzione di un'altra.

## La privacy appartiene a ogni arco {#privacy-on-each-edge}

Codice sorgente, log, screenshot, contesto del modello e artefatti generati portano con sé un proprietario, una classificazione e le destinazioni consentite. La stessa policy si applica alle chiamate ai modelli, alla delega agli agenti, al caricamento degli artefatti, alle anteprime e alle esportazioni per il supporto. I riepiloghi derivati mantengono le restrizioni della sorgente, a meno che un'operazione autorizzata di oscuramento/declassificazione non stabilisca una nuova forma consentita.

I modelli locali e l'inferenza ospitata privatamente sono target di prima classe. Un modello cloud è una scelta deliberata di egress che mostra provider, endpoint e ambito dei contenuti. Il fallimento di un modello locale non esporta mai silenziosamente il relativo task verso un provider cloud. L'output del modello non è attendibile nemmeno quando l'inferenza è locale.

I worker degli agenti ricevono un workspace delimitato e strumenti mediati, non il socket Unix del demone, il socket Docker, la home directory dell'host o l'archivio delle credenziali ereditato. Un accesso shell senza restrizioni con l'account del controller vanifica i permessi logici di progetto. Nega i mount dell'host e l'egress non dichiarato nell'ambiente effettivo del worker; testa i percorsi di evasione tramite symlink, processi figli e rete. Il supporto all'isolamento del sistema operativo e dei container deve essere riportato per ogni piattaforma.

## Web, desktop e mobile {#clients-and-devices}

Condividi schemi di protocollo, sincronizzazione, stato di dominio normalizzato, ID dei comandi e semantica degli errori. Assegna a ogni ambiente un unico proprietario della connessione con retry limitati e ripristino tramite replay/snapshot. I client mostrano separatamente lo stato di salute della connessione e l'aggiornamento dei dati. Il cambio di ambiente non ripiega mai silenziosamente su un altro nodo.

Web e desktop utilizzano Prism/MUI. Un renderer mobile nativo deve condividere i token e i contratti di interazione di Prism utilizzando al contempo i controlli nativi della piattaforma; i componenti DOM di MUI non sono componenti React Native. Estrai il comportamento condiviso prima di creare un renderer separato. Valuta la shell desktop in base a requisiti misurati di avvio, memoria, aggiornamento e sandbox invece di sceglierla per motivi di branding.

Le esecuzioni lato server sopravvivono alla chiusura o alla sospensione del client. I client offline possono leggere lo stato in cache etichettato e modificare le bozze. I comandi distruttivi non vengono accodati silenziosamente per un'esecuzione successiva. L'approvazione da telefono rivalida sul server il digest esatto del piano, la revisione di destinazione, l'autorità del chiamante e la scadenza.

Le notifiche contengono un riferimento opaco all'evento, non codice sorgente o segreti. Le notifiche push native tramite APNs/FCM introducono servizi di piattaforma ed esposizione di metadati; rendile opzionali e descrivi tale confine. I deployment privati possono utilizzare sottoscrizioni in foreground o una rotta di notifica privata configurata esplicitamente.

**Gestire un dispositivo mobile** è distinto dall'**utilizzare un client mobile**. La registrazione e un manifest delle capacità del dispositivo definiscono le operazioni consentite. Rispetta i permessi del sistema operativo e il consenso; le API di iOS, Android, desktop e dei dispositivi gestiti non offrono un controllo identico. Le operazioni del dispositivo non supportate rimangono non disponibili.

## Velocità attraverso il riutilizzo delle evidenze {#speed-through-evidence-reuse}

Le evidenze di qualificazione sono riutilizzabili solo per l'artefatto esatto, la chiusura delle dipendenze, la versione del verificatore e l'ambiente di esecuzione pertinente che hanno testato. Memorizza tali identità insieme al risultato e invalida solo il sottografo delle dipendenze interessato. Un working tree mutabile non è mai intercambiabile con un artefatto sigillato. I controlli sull'autorità corrente del target, sul rilascio selezionato e sugli effetti irreversibili rimangono aggiornati al momento dell'ammissione.

Compila una volta sola; trasferisci artefatti indirizzati per contenuto; riutilizza le chiusure installate verificate; evita scansioni ripetute e copie delle dipendenze. Pianifica il lavoro di backup in base all'effettiva mutazione dei dati e al punto di ripristino richiesto. Mantieni la sua policy di freschezza e consistenza; non disabilitare i backup per raggiungere un obiettivo di latenza. Prepara il candidato in staging prima di qualsiasi interruzione del servizio.

Profilo di benchmark proposto: un controller locale, dieci progetti indipendenti, 100 esecuzioni in attesa, dieci worker attivi, 10.000 record di operazioni conservati, SSD locale e percorsi LAN/WAN misurati separatamente. Obiettivi iniziali, non dichiarazioni sullo stato attuale:

| Misurazione | Obiettivo di accettazione |
| --- | --- |
| `--help` / `--version` locale in cache | p95 inferiore a 100 ms; nessuna scansione del controller o dell'albero dei pacchetti |
| Ammissione di un'operazione locale preparata | p95 inferiore a 250 ms, escludendo l'input umano esplicitamente richiesto |
| Risposta dell'UI all'input locale | p95 inferiore a 100 ms; l'elaborazione dello stream non deve bloccare l'interazione |
| Riconnessione e verifica della freschezza su LAN | p95 inferiore a 2 s con dimensioni limitate degli snapshot |
| Interferenza tra progetti indipendenti | Un'esecuzione bloccata non aggiunge alcuna serializzazione globale alle ammissioni non correlate |
| Piccolo rilascio qualificato, dal candidato installato all'accettazione del nodo | Obiettivo 1–5 minuti, con tempistiche separate per backup, trasferimento e riavvio |

Riporta misurazioni a freddo e a caldo, dimensioni dei payload, hardware, errori e timeout. Non escludere le esecuzioni fallite né spostare il lavoro preliminare al di fuori del percorso cronometrato per fabbricare un miglioramento.

## Regole di gestione dei guasti e compatibilità {#failure-and-compatibility}

| Situazione | Comportamento richiesto |
| --- | --- |
| Il worker scompare prima dell'acquisizione | Un altro worker idoneo può acquisire l'intento invariato |
| Il worker scompare dopo l'invio | Isola (fence) il suo lease; riconcilia l'ID effetto stabile prima di un nuovo invio |
| Il controller non riesce a effettuare il commit dell'ammissione | Nessun effetto può avviarsi da quella richiesta priva di commit |
| Il database diventa non disponibile durante il lavoro | Non ammettere nuove mutazioni; conserva gli esiti osservati per la riconciliazione senza simulare un successo |
| Un nodo è partizionato | Limita il lavoro già ammesso; non trasferire lo stesso effetto non idempotente a un altro nodo senza isolare (fence) il destinatario originale |
| Il client o il modello si disconnette | Il lavoro gestito dal server e il relativo budget proseguono secondo la policy; la riconnessione del trasporto non crea un nuovo task |
| Due revisioni competono per un workspace | Esegui compare-and-set su una revisione; l'altra riceve un conflitto con un nuovo requisito di revisione |
| Il runtime o lo schema cambia | Verifica i contratti supportati e le migrazioni prima dell'attivazione; conserva artefatti di ripristino compatibili |
| L'oracolo cambia durante un'esecuzione | Mantieni i criteri fissati per l'esecuzione; una nuova policy di accettazione richiede una nuova valutazione esplicita |
| Una callback non può essere ripresa in sicurezza | Contrassegna il suo effetto come non confermato o interrotto e utilizza la riconciliazione dichiarata; non rieseguire codice arbitrario |

I gate di fault-injection devono coprire ogni confine tra intento durevole, invio, effetto esterno e commit della ricevuta. Eseguili contro il ricevitore e il worker reali, includendo risposte ritardate/riordinate e messaggi duplicati. Anche i test di isolamento tra progetti, cancellazione, revoca e budget devono essere eseguiti in concorrenza. Un superamento basato esclusivamente su mock non è sufficiente.

## Ordine di implementazione e gate di rilascio {#implementation-order}

1. **Fondamenta condivise delle operazioni:** qualifica il ciclo di vita MCP e l'identità ristretta, centralizza schemi e ricevute, aggiungi la riconciliazione durevole degli effetti e la pianificazione delimitata. I test di fault-injection precedono l'accesso in scrittura degli agenti.
2. **Studio di progetto:** ispezione di progetti esistenti e un template per nuovi progetti; adattatore per modelli locali/privati; modifica isolata, anteprima e accettazione indipendente. Usa l'[harness di verifica](./agent-harness.md) come contratto di esecuzione.
3. **Automazione visuale:** esponi lo stesso grafo Xec portabile tramite Prism; CLI e canvas producono revisioni canoniche e risultati identici.
4. **Federazione:** aggiungi test di ammissione del destinatario, prenotazione del budget, revoca e riconnessione tra nodi Omnitron indipendenti. Nessun agente remoto senza restrizioni.
5. **Client:** prima stato condiviso web/desktop, poi ispezione, decisioni e notifiche su mobile nativo; il controllo dei dispositivi viene rilasciato per ogni capacità validata.

Ogni fase fornisce un percorso verticale completo con diagnostica e ripristino. Non pubblicare pulsanti incompleti né nascondere un contratto server mancante dietro un controllo solo lato client. Le operazioni applicative esistenti rimangono disponibili mentre queste capacità vengono sviluppate.

## Idee da dimostrare, non slogan da rilasciare {#ideas-to-prove}

- **Revisione per conseguenze:** mostra le risorse interessate, le destinazioni
  dei dati, i tempi di inattività e gli effetti irreversibili prima di una
  modifica proposta. Confronta tale modello con la ricevuta effettiva
  dell'operazione dopo l'esecuzione.
- **Riverifica selettiva:** mantieni un grafo delle dipendenze dai requisiti
  agli artefatti e alle evidenze, così che un invariante modificato invalidi
  esattamente le prove che dipendevano da esso. Testa l'invalidatore con archi
  omessi deliberatamente.
- **Evidenze portabili con contenuti privati:** un altro nodo può verificare
  l'identità dell'artefatto e la provenienza dell'accettazione senza ricevere
  il sorgente o i log grezzi. L'accesso al corpo dell'evidenza è un'autorizzazione
  separata; le firme dimostrano la provenienza, non la veridicità
  dell'affermazione di un verificatore malevolo.
- **Autonomia guadagnata entro un perimetro:** valutazioni ripetute con esito
  positivo possono raccomandare un playbook più ristretto e preapprovato. Non
  concede mai nuova autorità, non modifica l'oracolo né aumenta un budget
  da sola.

Si tratta di combinazioni proposte di tecniche consolidate. Il loro valore deve
essere misurato rispetto a un'implementazione più semplice; la novità e la
superiorità universale non sono date per scontate.
