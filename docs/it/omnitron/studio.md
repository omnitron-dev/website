---
id: "it/omnitron/studio"
slug: "/it/docs/omnitron/studio"
title: "Agent Studio e automazione"
description: "Crea un team con un modello leader, collega adattatori locali, condividi il lavoro e revisiona le proposte di automazione dal vivo nell'editor di flussi."
locale: "it"
canonicalId: "omnitron/studio"
canonicalSha256: "a484844c7120eae1"
---

# Agent Studio e automazione {#agent-studio-and-automation}

:::info{title="Disponibilità"}
Omnitron 0.4.15 include stanze per i team, connettori per abbonamenti locali, l'editor visuale di flussi e starter di progetto che puoi esaminare prima della creazione. La delega di agenti tra controller, i client mobile nativi e le operazioni sui dispositivi sono obiettivi di progettazione. [Note di rilascio](../community/changelog.md)
:::

Il punto di ingresso `@omnitron-dev/omnitron/studio/mcp` espone `openStudioMcp` per un endpoint locale di strumenti con ambito limitato al turno. Il connettore fornisce la funzione di invocazione e il segnale di interruzione. La stanza e il relativo turno delegato determinano quali richieste sono autorizzate. [Indice API](../reference/api-index.mdx)

## Lavorare con un team {#team-room}

Apri **Agent Studio → Nuovo team** nell'area di lavoro del progetto. Assegna un nome alla stanza. Seleziona un leader con supporto per gli strumenti della stanza e scegli quali altri provider possono partecipare. Imposta un numero massimo di membri, un numero massimo di deleghe e una fascia di costo. Puoi ispezionare il team vuoto prima di inviare il primo messaggio.

Collega un adattatore installato con `omnitron studio connect <project> --account <id> --provider <name>`. Studio mostra il comando per l'account e l'area di lavoro selezionati. Esegui `omnitron studio doctor` sul controller per verificarne la disponibilità. Codex e le installazioni supportate di Claude Code con accesso effettuato possono guidare una stanza. Antigravity può completare un incarico utilizzando il suo adattatore headless rigoroso. Il controllo integrato di Kimi segnala se un'installazione è disponibile. L'esecuzione di Kimi in una stanza richiede un connettore qualificato per quell'installazione.

Per collegare il tuo servizio di inferenza, esegui un connettore sul controller sotto l'autorità del relativo amministratore. Il connettore chiama `OmnitronStudio.connectAdapter` e pubblica i propri modelli per un account Console e un progetto sotto un nome come `example.org/research`. Selezionalo come leader quando fornisce strumenti per la stanza, oppure abilitalo in **Limiti del team → Adattatori consentiti** prima di assegnargli del lavoro. I team esistenti mantengono i propri provider approvati all'arrivo di nuovi connettori.

| Cosa vuoi fare | Dove farlo | Cosa puoi verificare |
| --- | --- | --- |
| Inviare una domanda a un membro | Seleziona il destinatario in **Chat** | Il registro indica mittente, destinatario e risultato del provider |
| Suddividere il lavoro tra due modelli | **Membri → Aggiungi membro**, poi **Attività**, oppure chiedi al leader di delegare | Incarichi indipendenti, stato e risultati restituiti |
| Conservare un vincolo concordato | **Memoria → Aggiungi nota** | Autore e revisione, incluso un eventuale conflitto se qualcuno ha modificato la nota prima |
| Trasformare un suggerimento in un'automazione | **Flows → Apri nell'editor di flussi** | Area di lavoro originale, grafo modificabile, evento di esempio e consegne proposte |

Un leader può ispezionare i cataloghi dei modelli collegati e chiedere al controller di arruolare uno specialista qualificato. La scelta del modello rispetta i limiti di provider e di prezzo della stanza. Il solo nome del modello pubblicato da un connettore non fornisce alcuna informazione sul suo costo o sulle sue capacità. Quando i worker assegnati terminano, i loro risultati diventano disponibili per il leader per una sintesi nella sua conversazione originale con il provider.

I membri del team possono leggere i turni e le note condivisi esplicitamente. Gli abbonamenti locali, le conversazioni con i provider e la sessione dell'operatore rimangono privati. Per passare una proposta a un altro amministratore, scegli **Invia per la revisione dell'amministratore** nella stanza e copia il link di revisione. Questo apre il grafo condiviso nell'area di lavoro del progetto. L'amministratore può ispezionarne i parametri e gli effetti di esempio prima dell'attivazione. [Costruire un flusso per lo spazio su disco](./flows.md)

### CLI del connettore locale, policy dei modelli e adattatori personalizzati {#studio-cli-and-model-policy}

Ispeziona le CLI dei provider installate e collega un adattatore per abbonamenti locali
dall'host del controller:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Limiti di concorrenza e payload:** `--jobs` accetta `1–8` turni simultanei
  (impostazione predefinita `1` attivo, `16` in coda). I singoli messaggi e gli
  snippet di testo allegati hanno un limite di `32 KiB`. I turni interrotti
  espongono controlli espliciti: **Interrompi turno**, **Riprova la stessa richiesta**
  e **Ritira richiesta**.
- **Responsabilità e policy di selezione dei modelli:** ogni incarico di Studio
  dichiara una responsabilità — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`) oppure `operator` (`general`/`reasoning`).
  Queste determinano l'output atteso (`analysis`, `patch`, `review`,
  `runbook`) e non sostituiscono mai il sistema RBAC di Omnitron. Gli helper
  condivisi sicuri per il browser (`assertStudioAssignment`, `selectStudioModel`,
  `studioRoleRequirements`, `studioCatalogFromListing`, `createStudioProviderInput`,
  `studioUsageReport`) richiedono un tetto esplicito `maxPrice` o `maxCostTier`
  per la selezione automatica, risolvono i pareggi ordinando l'ID del modello
  in ordine di code point, mantengono come `null` i contatori di token o costi
  mancanti (mai `0`) e rifiutano il fallback silenzioso in caso di nuovo tentativo.
- **Adattatori di provider personalizzati:** un processo amministrativo locale si
  connette tramite `UnixSocketTransport`, pubblica fino a `32` cataloghi per
  account sotto un ID provider con namespace (come `example.org/research`) ed
  esegue il ciclo `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` su `OmnitronStudio`, esponendo gli strumenti con ambito
  limitato al turno tramite `openStudioMcp` → `OmnitronStudio.teamTool`.

## Provare Agent Studio {#try-agent-studio}

1. Apri **Area di lavoro → Agent Studio** come operatore o amministratore. Seleziona Codex o Antigravity. In **Dettagli di connessione**, copia il comando di connessione ed eseguilo sull'host del demone come utente del sistema operativo proprietario dell'abbonamento. Lascia il processo in esecuzione.
2. Scegli **Pianifica un progetto** nell'area di lavoro di sistema. Descrivi il lavoro e un risultato osservabile. Ad esempio: «Registra il risultato di un controllo locale così da poterlo ispezionare domani». L'analista chiede i dettagli mancanti, ad esempio se il controllo viene eseguito su richiesta o necessita di un servizio residente.
3. Apri **Rivedi lo starter del progetto** quando la raccomandazione è pronta. Il modulo mostra la destinazione dell'area di lavoro, le dipendenze esatte, i comandi, gli effetti e i file sorgente. Puoi modificare qualsiasi selezione. Il server genera una nuova revisione quando il piano cambia.
4. Un amministratore può selezionare **Crea progetto** per scrivere e registrare i file revisionati. Il README generato fornisce i comandi di installazione e primo avvio. Lo stesso modulo è disponibile direttamente in **Progetti**.

Per un progetto esistente già registrato, seleziona la sua area di lavoro e apri una conversazione al suo interno. Il connettore rileva i modelli dalla CLI del provider installata. Scegli un modello esplicitamente, oppure fornisci una policy qualificata per l'instradamento automatico in base all'attività e al budget. Ogni turno completato registra i conteggi dei token segnalati dal provider. Una directory di lavoro temporanea privata separa la conversazione dai file del progetto. **Allega testo** aggiunge il testo selezionato al prompt modificabile. Il provider riceve il testo inviato tramite l'account dell'abbonato.

[Scegliere Xec, Kysera e un servizio](./projects.md#choose-a-project) spiega esattamente cosa esegue ciascuno starter.

## Inviare un flusso a un altro controller per la revisione {#peer-flow-review}

Omnitron 0.4.15 include questo flusso di lavoro. Entrambi i controller devono ospitare **Flows** e il controller mittente deve aver registrato il destinatario e approvato la relativa chiave host SSH.

Il trasferimento accetta grafi salvati fino a 64 KiB contenenti nodi **Input manuale** e **Notifica locale**. Condivide il nome del flusso, i nodi, il testo della notifica e le connessioni. I messaggi di Studio, la memoria e le credenziali del provider rimangono sul controller di origine. Per una proposta privata di Studio, usa prima **Invia per la revisione dell'amministratore** in modo che un amministratore locale possa aprire la revisione salvata.

1. **Amministratore mittente.** Apri il flusso salvato nel relativo progetto e scegli **Condividi con un controller**. Seleziona il nodo destinatario, esamina il grafo, quindi scegli **Prepara offerta pubblica**. Consegna l'offerta pubblica all'amministratore destinatario attraverso il canale stabilito.
2. **Amministratore destinatario.** Apri **Flows** nel progetto con lo stesso nome e seleziona lo stesso stack se la sorgente ne utilizza uno. Scegli **Ricevi un flusso**, incolla l'offerta e verifica con il mittente l'ID di trasferimento, la registrazione di origine e il digest del grafo. Scegli **Emetti invito** e restituisci l'invito pubblico. È valido per dieci minuti e può essere ritirato con **Revoca invito** finché non arriva la bozza.
3. **Amministratore mittente.** Incolla l'invito, verifica la registrazione del destinatario e scegli **Invia grafo revisionato**. Il mittente verifica l'installazione emittente sulla connessione Netron autenticata prima di inviare il grafo cifrato. Ciascuna parte verifica la propria registrazione del progetto.
4. **Amministratore destinatario.** Usa l'offerta originale con **Controlla trasferimento in entrata**, poi **Apri bozza ricevuta**. La destinazione registra insieme una bozza inattiva e la relativa ricevuta. Visualizza l'anteprima del grafo e approva separatamente l'attivazione in una sessione locale. Ora ciascun controller può modificare e gestire la propria copia in modo indipendente.

Se la risposta va persa, riapri il flusso salvato originale, seleziona lo stesso nodo, incolla l'invito originale e scegli **Controlla ricevuta**. Una volta accettato, un trasferimento restituisce il primo ID e la revisione della bozza di destinazione attraverso riavvii, scadenza dell'invito e modifiche successive. Se la consegna non è ancora confermata, conserva l'invito originale per il controllo successivo. Un invito inutilizzato revocato o scaduto richiede una nuova offerta.

## Flussi di lavoro e limiti attuali {#the-everyday-experience}

| Flusso di lavoro | Disponibile nella 0.4.15 | Cosa resta da implementare |
| --- | --- | --- |
| Avviare un progetto | Discutere i requisiti, ispezionare i file e le dipendenze dello starter e approvare la creazione in Progetti | Modifiche dell'agente in un checkout isolato con accettazione indipendente |
| Modificare un progetto esistente | Aprire la sua stanza Studio, allegare il testo selezionato, assegnare un revisore e registrare il risultato | Applicazione della patch proposta da un agente all'albero di lavoro |
| Automatizzare un'operazione | Disegnare un grafo, visualizzare l'anteprima di un campione, esaminare la revisione e seguire le ricevute di consegna | Modifica e attivazione del grafo di un altro controller dallo stesso editor |
| Osservare un mesh | Selezionare un nodo registrato e un punto di mount, osservare lo spazio libero e ispezionare le lacune dopo la riconnessione | Riproduzione dei campioni mai ricevuti dal controller di monitoraggio |
| Lavorare da telefono | Usare la Console responsiva per seguire le attività ed esaminare le proposte | Client mobile nativi e operazioni sui dispositivi previa autorizzazione |

## Fondamenti e lavoro rimanente {#implementation-baseline}

Verificato rispetto a [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
e [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
il 16 novembre 2026. La tabella descrive tale implementazione storica. Le procedure guidate precedenti descrivono le team room, l'MCP con scope per turno e la flow inbox persistente rilasciati successivamente.

| Implementazione esistente | Riutilizzo | Lacuna prima del rilascio di questo progetto |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) e Xec Pipeline | Validazione del grafo, esecuzione, annullamento, controlli di revisione e record di esecuzione | Solo trigger manuali; il riavvio contrassegna il lavoro non completato come interrotto; non è un motore durevole per workflow arbitrari |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Passaggio di dati, ordinamento delle dipendenze e scope dei comandi posseduti | Lo stato dei task è mantenuto in memoria; i callback JavaScript non sono automaticamente rieseguibili (replayable) |
| Operazioni di rilascio e backup di Omnitron | Piani con scope definito, identità degli artefatti, journal delle operazioni selezionate e riconciliazione | Nessun contratto universale exactly-once per effetti esterni arbitrari |
| Netron, Titan e Access | Primitive di comunicazione, ciclo di vita, principal e policy | Delega degli agenti con scope sulla run e applicazione delle policy a ogni confine dei tool |
| [Bridge MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Tool esistenti per operatore locale | Ciclo di vita del protocollo, validazione, annullamento e concorrenza limitata richiedono qualificazione prima dell'uso come broker per agenti con restrizioni |
| Prism e Lumen | UI condivisa, documentazione interattiva, ricerca locale e pubblicazione statica | Renderer mobile nativi e authoring visuale per operazioni di workflow aggiuntive |

A quella revisione, il bridge MCP annuncia un protocollo e una versione precedenti fissi, invia
autonomamente la notifica di inizializzazione e ignora le notifiche di annullamento.
L'accesso esistente dell'operatore locale non deve essere rappresentato come un'identità agente
in sandbox. La [progettazione della sicurezza degli agenti](./agents.md) rimane l'autorità per
delega e isolamento; questo documento aggiunge la semantica di creazione, federazione e workflow
senza definire un secondo sistema di permessi.

## Riferimenti per coordinamento e automazione {#reference-systems}

| Riferimento | Spunto progettuale utile | Decisione di Omnitron |
| --- | --- | --- |
| [Architettura di T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Workspace gestiti dal server, stato client condiviso, gestione transazionale di intenti ed effetti | Mantenere questi confini; usare Netron/Titan e il modello di operazioni esistente |
| [Runtime di connessione T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Un ciclo di vita della connessione per ambiente; separare lo stato del trasporto dalla freschezza dei dati | Collocare la sincronizzazione condivisa nel livello client Netron, non nelle singole viste |
| [Impeccable](https://impeccable.style/docs/) | Contesto di prodotto, contesto di design system, critica mirata e controlli deterministici sul design | Linee guida integrate e versionate sulla qualità più controlli indipendenti; la critica soggettiva rimane etichettata come valutazione |
| [Team di Claude Code](https://code.claude.com/docs/en/agent-teams) | Un lead, compagni di team con nome, una lista di task e messaggi indirizzati | Ogni membro della stanza può usare un adapter locale e una conversazione del provider diversi |
| [Orchestrazione agenti OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Un manager può mantenere la responsabilità mentre gli specialisti lavorano | Raccogliere i risultati di un gruppo di assegnazioni in un unico follow-up per lo stesso lead |
| [Team con selettore AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) e [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Selezione del ruolo e terminazione esplicita | Vincolare la partecipazione a cataloghi verificati e limitare il lavoro figlio per ogni richiesta dell'operatore |
| [Concetti di Node-RED](https://nodered.org/docs/user-guide/concepts) | Flussi guidati da messaggi, sottoflussi riutilizzabili e composizione comprensibile | Porte tipizzate e policy esplicite per persistenza, contropressione (backpressure) ed effetti |
| [Modalità coda di n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Ingress, lavoro in coda e worker separati | Code di progetto limitate e ammissione esplicita; l'esecuzione rimane in Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Passaggi espliciti dell'agente, stato del flusso e decisioni umane | I passaggi dell'agente usano lo stesso contratto di task e lo stesso verificatore degli altri punti di ingresso |
| [Esecuzione Temporal](https://docs.temporal.io/workflow-execution) e [Azioni Restate](https://docs.restate.dev/foundations/actions) | Transizioni di stato durevoli e risultati esterni registrati | Adottare una semantica di durabilità esplicita, senza aggiungere silenziosamente un altro servizio di esecuzione |

T3 Code dispone di veri [client mobile Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
e di una [shell desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Le sue [analisi di prodotto](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
e il [confine del filesystem dell'account server](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
non sono i valori predefiniti proposti qui. Il workspace dell'agente di Omnitron deve essere isolato
dall'account del controller e dagli altri progetti. Questa progettazione non richiede
alcun servizio di analytics di terze parti.

Si tratta di studi di riferimento, non di dipendenze scelte per essere copiate. T3 Code è
concesso con [licenza MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
La [licenza Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
e gli avvisi di Impeccable si applicano al materiale riutilizzato. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
e [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) presentano
confini di licenza che variano in base al componente. Qualsiasi riutilizzo di codice richiede una
verifica della licenza specifica per file e la conservazione degli avvisi.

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

| Livello | Responsabilità singola |
| --- | --- |
| Netron | Trasporto tipizzato, richieste autenticate, sottoscrizioni e contropressione (backpressure); i protocolli esterni si adattano al confine |
| Titan e Access | Ciclo di vita dei servizi, propagazione dei principal e valutazione condivisa delle policy |
| Xec Core/Ops | Scope di esecuzione, annullamento, target, validazione del grafo e primitive riutilizzabili per l'esecuzione di workflow |
| Omnitron | Progetti, posizionamento, ammissione dei task, orchestrazione durevole, ricevute delle operazioni e riconciliazione specifica del dominio |
| Prism | Controlli coerenti per il workbench, modifica dei grafi, superfici di revisione, accessibilità e design token condivisi |
| Lumen | Documentazione versionata per esseri umani e agenti, esempi e linee guida ingegneristiche |
| Kysera/Titan Database | Repository transazionali ed evoluzione dello schema; nessun secondo livello di persistenza ad hoc |

Mantenere le operazioni deterministiche sui grafi e la semantica portabile dei task in Xec.
Omnitron fornisce a tale motore gli adapter di persistenza, principal e risorse.
Non implementare uno scheduler di retry per il canvas, un altro per gli agenti e un
terzo per la CLI. Non interpretare uno script Xec arbitrario come un workflow rieseguibile
in sicurezza (replayable): si tratta di un'attività esplicita con effetti dichiarati.

## Task, run, tentativo ed effetto {#task-run-attempt-and-effect}

Un **task** possiede il risultato desiderato e il contratto di accettazione. Una **run** fissa un
piano, uno snapshot dei sorgenti, una policy e un budget. Un **tentativo** (attempt) è una singola esecuzione di uno
step. Un **effetto** (effect) identifica una modifica esterna prevista attraverso i tentativi ripetuti.
Una conversazione con il provider è collegata a una run; non costituisce lo stato autorevole della
run.

Rendere persistenti la deduplicazione dei comandi, i controlli della revisione attesa, la transizione di stato e
l'intento outbox in un'unica transazione. Un worker acquisisce un elemento outbox sotto un lease
e una generazione di fencing. Un comando duplicato con lo stesso scope dell'attore e lo stesso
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

L'annullamento richiesto non equivale all'annullamento completato. La compensazione è una nuova
operazione autorizzata con un proprio risultato; non cancella la cronologia
originale. Il ripristino dei sorgenti non annulla un'email, un pagamento o una migrazione del
database. Il ripristino (recovery) deve ispezionare la ricevuta del destinatario prima di ritentare un
effetto non confermato. Senza supporto per idempotenza o riconciliazione, fermarsi per richiedere una
decisione invece di promettere un'esecuzione exactly-once.

## Record durevoli e confini di protocollo {#durable-records}

I seguenti sono record semantici proposti, non ancora tipi SDK esportati. Definire gli
schema di runtime una sola volta e derivarne i DTO TypeScript, i moduli CLI, i moduli della Console e
gli adapter per protocolli esterni.

| Record | Identità e vincoli richiesti |
| --- | --- |
| Contratto di task | ID del task, principal responsabile, revisione dei requisiti, revisione dell'accettazione, workspace e policy dei dati |
| Piano di run | ID della run, revisione del task, digest di sorgenti/artefatti, step tipizzati, target, revisione della policy e prenotazione del budget |
| Grant | Emittente, soggetto, destinatario (audience), delega padre, operazioni/risorse consentite, scadenza e generazione di revoca |
| Decisione | Digest del piano, attore, decisione, scadenza, nonce monouso e separazione dei compiti richiesta |
| Intento di effetto | ID di run/step/attempt, ID stabile dell'effetto, destinatario, digest di input e classe di replay |
| Ricevuta | ID dell'effetto, identità del destinatario, generazione dell'autorità, esito osservato e riferimenti alle evidenze |
| Evento | ID dello stream, sequenza ordinata, versione dello schema, ID di causalità/correlazione e riferimento al payload delimitato |
| Evidenza | ID del criterio, identità/versione del verificatore, digest di artefatto/ambiente, esito, completezza e riferimenti agli artefatti conservati |

Una ricevuta non può dimostrare più di quanto il destinatario abbia osservato. Usare esiti distinti
per accepted, started, succeeded, failed, cancelled e unconfirmed. Non
far collassare mai un timeout o una risposta persa in un fallimento senza effetto (failed-with-no-effect). Interi serializzati,
unità di tempo e campi assenti/sconosciuti hanno schema espliciti. Preservare gli errori
strutturati e la diagnostica delimitata senza inviare segreti al client.

Il protocollo iniziale necessita delle operazioni inspect, validate, prepare, admit, observe, cancel,
reconcile e compensate. I metodi di sola lettura non avviano lavoro.
Prepare restituisce gli effetti esatti e i requisiti irrisolti. Admit confronta
atomicamente il digest revisionato con le revisioni rilevanti correnti. Reconcile
interroga l'operazione esistente; non crea di nascosto un'altra run.

Rendere persistenti lo stato di task/run, le decisioni, le ricevute dei comandi e gli effetti pendenti tramite
l'astrazione del database esistente. I lease sulle risorse e i vincoli di univocità
proteggono l'ammissione concorrente. Tenere log di grandi dimensioni, media e artefatti fuori dalle righe
di stato hot; memorizzare riferimenti controllati con metadati di conservazione e accesso.
La prenotazione del budget è transazionale lungo tutto l'albero dei task e viene restituita al
completamento confermato, non in base alla stima di un agente. Riservare capacità per il ripristino
e la diagnostica affinché i worker sovraccarichi non possano bloccare il proprio annullamento.

Le sottoscrizioni riprendono da una sequenza per stream e dispongono di buffer limitati.
Quando la cronologia è stata compattata, restituire un confine esplicito dello snapshot; un client
non deve unire un replay incompleto in una proiezione più recente. I backup del database,
il ripristino e la compattazione della cronologia devono preservare i grant attivi, gli effetti
pendenti e la deduplicazione dei comandi per l'intero orizzonte di conservazione dichiarato.

## Programmi visivi e codice sorgente sono lo stesso artefatto {#visual-programs-and-source}

Utilizza un'unica rappresentazione intermedia versionata e validata da schema per il sottoinsieme portabile dei flussi di lavoro. Contiene ID di nodo stabili, porte di input/output tipizzate, archi di dipendenza, classe di effetto, riferimenti di destinazione, timeout, policy di ripetizione e compensazione, versioni degli artefatti e requisiti limitati di risorse. Le coordinate del canvas sono metadati di presentazione, non significato eseguibile.

Una dichiarazione TypeScript generata di questo sottoinsieme e l'editor visivo devono eseguire il round-trip attraverso la stessa rappresentazione senza perdere semantica. Il codice TypeScript arbitrario rimane un'attività di codice fissata con input e output espliciti; non viene decompilato silenziosamente in un grafo modificabile. I costrutti non supportati vengono mostrati come tali, mai approssimati.

Nodi iniziali: input, trasformazione tipizzata, diramazione, mappa parallela limitata, attività Xec, operazione Netron, attività agente, verifica, decisione umana, timer e output. I cicli richiedono un budget di iterazioni o di tempo. La semantica di join distingue tra tutti i risultati, il primo risultato riuscito e il quorum. Gli archi di errore e annullamento sono espliciti. I segreti utilizzano riferimenti risolti dal server, mai campi di testo sul canvas.

Una revisione del flusso è immutabile una volta ammessa. La modifica crea una nuova revisione. Le esecuzioni attive mantengono la propria definizione fissata. L'aggiornamento o la migrazione di un'esecuzione in attesa è un'operazione soggetta a revisione con controlli di compatibilità dello schema di stato. I futuri trigger cron, webhook ed eventi richiederanno cursori durevoli, deduplicazione, policy per le mancate attivazioni, comportamento per fuso orario e DST e gestione del sovraccarico prima del rilascio.

L'editor fornisce un elenco di passaggi accessibile da tastiera equivalente al canvas, errori di connessione tipizzati, annullamento/ripetizione, diff leggibili ed evidenze per singolo passaggio. I grafi di grandi dimensioni caricano i dettagli su richiesta. I dispositivi mobili inizialmente ispezionano e controllano le esecuzioni; uno schermo piccolo non è costretto a riprodurre un canvas desktop.

La [progettazione del runtime di automazione](./workflow-runtime.md) specifica la semantica dei dati e del controllo, i contratti dei connettori, la pianificazione, il debug e gli scenari di accettazione comparativa per questa rappresentazione condivisa.

## La federazione degli agenti segue l'autorità umana {#agent-federation}

Ogni attività ha un responsabile umano o un service principal esplicitamente amministrato. Un agente può creare un'attività figlia solo all'interno di una concessione delegabile. L'attività figlia riceve l'intersezione tra l'autorità corrente del genitore, la policy del progetto, le destinazioni consentite, l'ambito di esecuzione, la scadenza e il budget residuo. La delega non può aumentare i permessi, azzerare i budget né occultare la discendenza.

Ogni dominio di attendibilità valida la propria ammissione. I messaggi firmati vincolano mittente, destinatario, ID di attività/esecuzione, digest del payload, nonce e scadenza. L'annuncio delle capacità di un nodo remoto descrive la compatibilità; non costituisce un'autorizzazione di accesso. I nodi registrati fissano l'identità e mantengono la protezione contro il replay. Il comportamento in caso di revoca e partizione di rete è esplicito: le nuove mutazioni richiedono un'autorità attuale accettabile; gli effetti già ammessi richiedono un contenimento limitato.

La concorrenza è gestita per workspace, stack o altra risorsa interessata. I progetti indipendenti procedono in parallelo. Due agenti non possono promuovere contemporaneamente revisioni in conflitto dello stesso progetto. Ordina i lock in modo coerente e usa compare-and-set al commit; la contesa in coda deve essere visibile. Un progetto bloccato non deve trattenere un lock di rilascio sull'intera flotta.

MCP espone gli strumenti, [ACP](https://agentclientprotocol.com/get-started/introduction) adatta gli agenti di sviluppo e [A2A](https://a2a-protocol.org/latest/specification/) può fornire l'interoperabilità esterna delle attività. Tutti terminano presso un adattatore consapevole delle policy. La comunicazione interna rimane Netron. I token dei provider, le sessioni di trasporto e le capacità Omnitron sono credenziali distinte; nessuna viene inoltrata in sostituzione di un'altra.

## La privacy appartiene a ogni arco {#privacy-on-each-edge}

Codice sorgente, log, schermate, contesto del modello e artefatti generati portano con sé un proprietario, una classificazione e le destinazioni consentite. La stessa policy si applica alle chiamate ai modelli, alla delega agli agenti, al caricamento degli artefatti, alle anteprime e alle esportazioni di supporto. I riepiloghi derivati mantengono le restrizioni della sorgente, a meno che un'operazione autorizzata di oscuramento/declassificazione non stabilisca una nuova forma consentita.

I modelli locali e l'inferenza ospitata privatamente sono destinazioni di prima classe. Un modello cloud è una scelta deliberata di egress che mostra provider, endpoint e ambito dei contenuti. Il fallimento di un modello locale non esporta mai silenziosamente la propria attività verso un provider cloud. L'output del modello non è attendibile nemmeno quando l'inferenza è locale.

I worker degli agenti ricevono un workspace con ambito limitato e strumenti mediati da broker, non il socket Unix del daemon, il socket Docker, la directory home dell'host o l'archivio credenziali ereditato. L'accesso shell senza restrizioni con l'account del controller vanifica i permessi logici del progetto. Nega i mount dell'host e l'egress non dichiarato nell'ambiente effettivo del worker; testa i percorsi di evasione tramite symlink, processi figli e rete. Il supporto all'isolamento a livello di sistema operativo e container deve essere segnalato per ciascuna piattaforma.

## Web, desktop e mobile {#clients-and-devices}

Condividi schemi di protocollo, sincronizzazione, stato di dominio normalizzato, ID dei comandi e semantica degli errori. Assegna a ogni ambiente un unico proprietario della connessione con tentativi limitati e ripristino tramite replay/snapshot. I client mostrano separatamente lo stato della connessione e la freschezza dei dati. Il cambio di ambiente non ripiega mai silenziosamente su un altro nodo.

Web e desktop utilizzano Prism/MUI. Un renderer mobile nativo deve condividere i token e i contratti di interazione di Prism utilizzando controlli nativi della piattaforma; i componenti DOM di MUI non sono componenti React Native. Estrai il comportamento condiviso prima di creare un renderer separato. Valuta la shell desktop in base a requisiti misurati di avvio, memoria, aggiornamento e sandbox, anziché sceglierla per motivi di branding.

Le esecuzioni lato server sopravvivono alla chiusura o alla sospensione del client. I client offline possono leggere lo stato in cache opportunamente etichettato e modificare le bozze. I comandi distruttivi non vengono accodati silenziosamente per un'esecuzione successiva. L'approvazione da un telefono rivalida sul server il digest esatto del piano, la revisione di destinazione, l'autorità del chiamante e la scadenza.

Le notifiche contengono un riferimento opaco all'evento, non codice sorgente o segreti. Le notifiche push native tramite APNs/FCM introducono servizi di piattaforma ed esposizione di metadati; rendile opzionali e descrivi tale confine. Le distribuzioni private possono utilizzare sottoscrizioni in primo piano o una rotta di notifica privata configurata esplicitamente.

**Gestire un dispositivo mobile** è distinto dall'**utilizzare un client mobile**. La registrazione e un manifesto delle capacità del dispositivo definiscono le operazioni consentite. Rispetta i permessi e il consenso del sistema operativo; le API di iOS, Android, desktop e dei dispositivi gestiti non offrono un controllo identico. Le operazioni del dispositivo non supportate rimangono non disponibili.

## Velocità attraverso il riutilizzo delle evidenze {#speed-through-evidence-reuse}

Le evidenze di qualificazione sono riutilizzabili solo per l'esatto artefatto, la chiusura delle dipendenze, la versione del verificatore e l'ambiente di esecuzione pertinente che hanno testato. Archivia tali identità insieme al risultato e invalida solo il sottografo delle dipendenze interessato. Un albero di lavoro mutabile non è mai intercambiabile con un artefatto sigillato. I controlli sull'autorità corrente di destinazione, sul rilascio selezionato e sugli effetti irreversibili rimangono aggiornati al momento dell'ammissione.

Compila una volta sola; trasferisci artefatti indirizzati per contenuto; riutilizza le chiusure installate verificate; evita scansioni ripetute e copie delle dipendenze. Pianifica il lavoro di backup in base all'effettiva mutazione dei dati e al punto di ripristino richiesto. Mantieni la relativa policy di freschezza e coerenza; non disabilitare i backup per soddisfare un obiettivo di latenza. Prepara il candidato in staging prima di qualsiasi interruzione del servizio.

Profilo di benchmark proposto: un controller locale, dieci progetti indipendenti, 100 esecuzioni in attesa, dieci worker attivi, 10.000 record di operazione conservati, SSD locale e percorsi LAN/WAN misurati separatamente. Obiettivi iniziali, non dichiarazioni attuali:

| Misurazione | Obiettivo di accettazione |
| --- | --- |
| `--help` / `--version` locale in cache | p95 sotto 100 ms; nessuna scansione del controller o dell'albero dei pacchetti |
| Ammissione di un'operazione locale preparata | p95 sotto 250 ms, escluso l'input umano esplicitamente richiesto |
| Risposta dell'interfaccia utente all'input locale | p95 sotto 100 ms; l'elaborazione dello stream non deve bloccare l'interazione |
| Riconnessione e verifica della freschezza su LAN | p95 sotto 2 s con dimensioni limitate degli snapshot |
| Interferenza tra progetti indipendenti | Un'esecuzione bloccata non aggiunge alcuna serializzazione globale alle ammissioni non correlate |
| Piccolo rilascio qualificato, dal candidato installato all'accettazione del nodo | Obiettivo 1–5 minuti, con tempi separati per backup, trasferimento e riavvio |

Riporta le misurazioni a freddo e a caldo, le dimensioni dei payload, l'hardware, i fallimenti e i timeout. Non escludere le esecuzioni non riuscite né spostare il lavoro prerequisito al di fuori del percorso cronometrato per simulare un miglioramento.

## Regole di gestione dei guasti e compatibilità {#failure-and-compatibility}

| Situazione | Comportamento richiesto |
| --- | --- |
| Il worker scompare prima dell'acquisizione | Un altro worker idoneo può acquisire l'intento invariato |
| Il worker scompare dopo l'invio | Isola (fence) il suo lease; riconcilia l'ID effetto stabile prima di un nuovo invio |
| Il controller non riesce a confermare l'ammissione | Nessun effetto può avviarsi da quella richiesta non confermata |
| Il database diventa non disponibile durante il lavoro | Non ammettere nuove mutazioni; conserva gli esiti osservati per la riconciliazione senza fabbricare un successo |
| Un nodo è partizionato | Limita il lavoro già ammesso; non trasferire lo stesso effetto non idempotente a un altro nodo senza isolare (fence) il destinatario originale |
| Il client o il modello si disconnette | Il lavoro gestito dal server e il relativo budget proseguono secondo la policy; la riconnessione del trasporto non crea una nuova attività |
| Due revisioni competono per un workspace | Esegui compare-and-set su una revisione; l'altra riceve un conflitto con un nuovo requisito di revisione |
| Il runtime o lo schema cambia | Verifica i contratti supportati e le migrazioni prima dell'attivazione; conserva artefatti di ripristino compatibili |
| L'oracolo cambia durante un'esecuzione | Mantieni i criteri fissati dell'esecuzione; una nuova policy di accettazione richiede una nuova valutazione esplicita |
| Una callback non può essere ripresa in sicurezza | Contrassegna il suo effetto come non confermato o interrotto e usa la sua riconciliazione dichiarata; non rieseguire codice arbitrario |

I gate di fault-injection devono coprire ogni confine tra intento durevole, invio, effetto esterno e commit della ricevuta. Eseguili contro il ricevitore e il worker reali, includendo risposte ritardate/riordinate e messaggi duplicati. Anche i test di isolamento tra progetti, annullamento, revoca e budget devono essere eseguiti in concorrenza. Un superamento basato solo su mock non è sufficiente.

## Ordine di implementazione e gate di rilascio {#implementation-order}

1. **Fondamenta condivise delle operazioni:** qualifica il ciclo di vita MCP e l'identità ristretta, centralizza schemi e ricevute, aggiungi la riconciliazione durevole degli effetti e la pianificazione con ambito limitato. I test di fault-injection precedono l'accesso in scrittura degli agenti.
2. **Studio di progetto:** ispezione di progetti esistenti e un template per nuovi progetti; adattatore per modelli locali/privati; modifica isolata, anteprima e accettazione indipendente. Usa l'[harness di verifica](./agent-harness.md) come contratto di esecuzione.
3. **Automazione visiva:** esponi lo stesso grafo portabile Xec tramite Prism; CLI e canvas producono revisioni canoniche e risultati identici.
4. **Federazione:** aggiungi test di ammissione del destinatario, prenotazione del budget, revoca e riconnessione tra nodi Omnitron indipendenti. Nessun agente remoto senza restrizioni.
5. **Client:** prima stato condiviso web/desktop, poi ispezione mobile nativa, decisioni e notifiche; il controllo del dispositivo viene rilasciato per singola capacità validata.

Ogni fase fornisce un percorso verticale completo con diagnostica e ripristino. Non pubblicare pulsanti incompleti né nascondere un contratto server mancante dietro un controllo solo lato client. Le operazioni applicative esistenti rimangono disponibili mentre queste capacità vengono sviluppate.

## Idee da dimostrare, non slogan da rilasciare {#ideas-to-prove}

- **Revisione basata sulle conseguenze:** mostra le risorse interessate, le
  destinazioni dei dati, i tempi di inattività e gli effetti irreversibili
  prima di una modifica proposta. Confronta quel modello con la ricevuta
  effettiva dell'operazione dopo l'esecuzione.
- **Riverifica selettiva:** mantieni un grafo delle dipendenze dai requisiti
  agli artefatti e alle evidenze, in modo che un'invariante modificata invalidi
  esattamente le prove che dipendevano da essa. Testa l'invalidatore con archi
  omessi deliberatamente.
- **Evidenze portabili con contenuti privati:** un altro nodo può verificare
  l'identità dell'artefatto e la provenienza dell'accettazione senza ricevere
  il sorgente o i log grezzi. L'accesso al corpo dell'evidenza è una concessione
  separata; le firme dimostrano la provenienza, non la veridicità
  dell'affermazione di un verificatore malevolo.
- **Autonomia guadagnata entro un confine:** una valutazione ripetutamente
  positiva può raccomandare un playbook più ristretto e preapprovato. Non
  concede mai nuova autorità, non modifica l'oracolo né aumenta un budget da
  sola.

Queste sono combinazioni proposte di tecniche consolidate. Il loro valore deve
essere misurato rispetto a un'implementazione più semplice; novità e
superiorità universale non sono date per scontate.
