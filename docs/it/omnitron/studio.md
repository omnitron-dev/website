---
id: "it/omnitron/studio"
slug: "/it/docs/omnitron/studio"
title: "Agent Studio e automazione"
description: "Crea un team con un modello lead, collega adattatori locali, condividi il lavoro ed esamina proposte di automazione live nell'editor dei flussi."
locale: "it"
canonicalId: "omnitron/studio"
canonicalSha256: "66d632bab9451b8b"
---

# Agent Studio e automazione {#agent-studio-and-automation}

:::info{title="Disponibilità"}
Omnitron 0.4.15 include stanze di team, connettori per abbonamenti locali, l'editor visuale dei flussi e starter di progetto che puoi esaminare prima della creazione. La delega tra agenti su più controller, i client mobili nativi e le operazioni sui dispositivi sono obiettivi di progettazione. [Note di rilascio](../community/changelog.md)
:::

L'entry point `@omnitron-dev/omnitron/studio/mcp` espone `openStudioMcp` per un endpoint di strumenti locali con ambito limitato al turno. Il connettore fornisce la funzione di invocazione e il segnale di abort. La stanza e il relativo turno delegato determinano quali richieste sono autorizzate. [Indice API](../reference/api-index.mdx)

## Lavorare con un team {#team-room}

Apri **Agent Studio → Nuovo team** nell'area di lavoro del progetto. Assegna un nome alla stanza. Seleziona un lead con supporto agli strumenti di stanza e scegli quali altri provider possono partecipare. Imposta un numero massimo di membri, un numero massimo di deleghe e un livello di costo. Puoi ispezionare il team vuoto prima di inviare il primo messaggio.

Collega un adattatore installato con `omnitron studio connect <project> --account <id> --provider <name>`. Studio mostra il comando per l'account e l'area di lavoro selezionati. Esegui `omnitron studio doctor` sul controller per verificarne la disponibilità. Codex e le installazioni supportate di Claude Code con accesso effettuato possono fare da lead in una stanza. Antigravity può completare un incarico utilizzando il suo adattatore headless rigoroso. Il controllo integrato di Kimi segnala se è disponibile un'installazione. L'esecuzione di Kimi in una stanza richiede un connettore qualificato per quell'installazione.

Per collegare il tuo servizio di inferenza, esegui un connettore sul controller sotto l'autorità del suo amministratore. Il connettore chiama `OmnitronStudio.connectAdapter` e pubblica i propri modelli per un account e un progetto Console sotto un nome come `example.org/research`. Selezionalo come lead quando fornisce strumenti di stanza, oppure abilitalo in **Limiti del team → Adattatori consentiti** prima di assegnargli del lavoro. I team esistenti mantengono i propri provider approvati all'arrivo di nuovi connettori.

| Cosa vuoi fare | Dove farlo | Cosa puoi verificare |
| --- | --- | --- |
| Inviare una domanda a un membro | Seleziona il destinatario in **Chat** | Il registro indica mittente, destinatario e risultato del provider |
| Dividere il lavoro tra due modelli | **Membri → Aggiungi membro**, poi **Attività**, oppure chiedi al lead di delegare | Incarichi indipendenti, stato e risultati restituiti |
| Conservare un vincolo concordato | **Memoria → Aggiungi nota** | Autore e revisione, incluso un conflitto se qualcun altro ha modificato la nota per primo |
| Trasformare un suggerimento in un'automazione | **Flussi → Apri nell'editor dei flussi** | Area di lavoro originale, grafo modificabile, evento di esempio e recapiti proposti |

Un lead può ispezionare i cataloghi dei modelli collegati e chiedere al controller di arruolare uno specialista qualificato. La scelta del modello rispetta i limiti di provider e di prezzo della stanza. Il solo nome del modello pubblicizzato da un connettore non fornisce informazioni sul suo costo o sulle sue capacità. Quando i worker assegnati terminano, i loro risultati diventano disponibili al lead per una sintesi nella sua conversazione originale con il provider.

I compagni di team possono leggere i turni e le note condivisi esplicitamente. Gli abbonamenti locali, le conversazioni con i provider e la sessione dell'operatore rimangono privati. Per consegnare una proposta a un altro amministratore, scegli **Invia per la revisione dell'amministratore** nella stanza e copia il link di revisione. Questo apre il grafo condiviso nell'area di lavoro del progetto. L'amministratore può esaminarne i parametri e gli effetti di esempio prima dell'attivazione. [Creare un flusso per lo spazio su disco](./flows.md)

### CLI del connettore locale, policy dei modelli e adattatori personalizzati {#studio-cli-and-model-policy}

Ispeziona le CLI dei provider installate e collega un adattatore per abbonamenti locali dall'host del controller:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Concorrenza e limiti del payload:** `--jobs` accetta `1–8` turni simultanei
  (predefinito `1` attivo; `16` turni in sospeso in totale per connettore, contando sia quelli
  in esecuzione sia quelli in coda). I singoli messaggi e gli snippet di testo
  allegati hanno un limite di `32 KiB`. I turni interrotti espongono controlli espliciti:
  **Interrompi turno**, **Riprova la stessa richiesta** e **Ritira richiesta**.
- **Responsabilità e policy di selezione dei modelli:** ogni incarico in Studio
  dichiara una responsabilità — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`), oppure `operator` (`general`/`reasoning`).
  Queste determinano il deliverable atteso (`analysis`, `patch`, `review`,
  `runbook`) e non sostituiscono mai il controllo RBAC di Omnitron. Gli helper condivisi sicuri per il browser
  esportati da `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  richiedono un tetto esplicito `maxPrice` o `maxCostTier` per la selezione
  automatica, risolvono i pareggi in base all'ID del modello in ordine di code point, preservano i contatori di token
  o addebiti mancanti come `null` (mai `0`) e rifiutano il fallback silenzioso al nuovo tentativo.
- **Adattatori provider personalizzati:** un processo amministratore locale si collega tramite
  `UnixSocketTransport`, registra fino a `32` provider collegati per area di lavoro di Studio
  (con ambito per account, progetto e directory) sotto un
  ID provider con namespace (come `example.org/research`) ed esegue il ciclo
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` su `OmnitronStudio`, servendo strumenti con ambito limitato al turno tramite
  `openStudioMcp` → `OmnitronStudio.teamTool`.

## Provare Agent Studio {#try-agent-studio}

1. Apri **Area di lavoro → Agent Studio** come operatore o amministratore. Seleziona Codex o Antigravity. In **Dettagli di connessione**, copia il comando di connessione ed eseguilo sull'host del demone come utente del sistema operativo titolare dell'abbonamento. Lascia il processo in esecuzione.
2. Scegli **Pianifica un progetto** nell'area di lavoro di sistema. Descrivi il lavoro e un risultato osservabile. Ad esempio: «Registra il risultato di un controllo locale così da poterlo ispezionare domani». L'analista chiede i dettagli mancanti, ad esempio se il controllo viene eseguito su richiesta o necessita di un servizio residente.
3. Apri **Esamina starter di progetto** quando la raccomandazione è pronta. Il modulo mostra la destinazione nell'area di lavoro, le dipendenze esatte, i comandi, gli effetti e i file sorgente. Puoi modificare qualsiasi selezione. Il server genera una nuova revisione quando il piano cambia.
4. Un amministratore può selezionare **Crea progetto** per scrivere e registrare i file esaminati. Il README generato fornisce i comandi di installazione e primo avvio. Lo stesso modulo è disponibile direttamente in **Progetti**.

Per un progetto registrato esistente, seleziona la relativa area di lavoro e apri una conversazione al suo interno. Il connettore rileva i modelli dalla CLI del provider installata. Scegli un modello esplicitamente oppure fornisci una policy qualificata per l'instradamento automatico in base ad attività e budget. Ogni turno completato registra i conteggi di token riportati dal provider. Una directory di lavoro temporanea privata separa la conversazione dai file del progetto. **Allega testo** aggiunge il testo selezionato al prompt modificabile. Il provider riceve il testo inviato tramite l'account dell'abbonato.

[Scegliere Xec, Kysera e un servizio](./projects.md#choose-a-project) spiega esattamente cosa esegue ciascuno starter.

## Inviare un flusso a un altro controller per la revisione {#peer-flow-review}

Omnitron 0.4.15 include questo flusso di lavoro. Entrambi i controller devono ospitare **Flussi** e il controller mittente deve aver registrato il destinatario e approvato la sua chiave host SSH.

Il trasferimento accetta grafi salvati fino a 64 KiB contenenti nodi **Input manuale** e **Notifica locale**. Condivide il nome del flusso, i nodi, il testo della notifica e le connessioni. I messaggi di Studio, la memoria e le credenziali dei provider rimangono sul controller di origine. Per una proposta di Studio privata, utilizza prima **Invia per la revisione dell'amministratore** in modo che un amministratore locale possa aprire la revisione salvata.

1. **Amministratore mittente.** Apri il flusso salvato nel relativo progetto e scegli **Condividi con un controller**. Seleziona il nodo destinatario, esamina il grafo, quindi scegli **Prepara offerta pubblica**. Fornisci l'offerta pubblica all'amministratore destinatario attraverso il canale stabilito.
2. **Amministratore destinatario.** Apri **Flussi** nel progetto con lo stesso nome e seleziona lo stesso stack se l'origine ne utilizza uno. Scegli **Ricevi un flusso**, incolla l'offerta e verifica con il mittente l'ID di trasferimento, la registrazione di origine e il digest del grafo. Scegli **Emetti invito** e restituisci l'invito pubblico. È valido per dieci minuti e può essere ritirato con **Revoca invito** finché la bozza non arriva.
3. **Amministratore mittente.** Incolla l'invito, verifica la registrazione destinataria e scegli **Invia grafo revisionato**. Il mittente verifica l'installazione emittente sulla connessione Netron autenticata prima di inviare il grafo cifrato. Ciascuna parte controlla la propria registrazione del progetto.
4. **Amministratore destinatario.** Usa l'offerta originale con **Controlla trasferimento in ingresso**, quindi **Apri bozza ricevuta**. La destinazione registra insieme una bozza inattiva e la relativa ricevuta. Visualizza l'anteprima del grafo e approva separatamente l'attivazione in una sessione locale. Ciascun controller può ora modificare e gestire la propria copia in modo indipendente.

Se la risposta va persa, riapri il flusso salvato originale, seleziona lo stesso nodo, incolla l'invito originale e scegli **Controlla ricevuta**. Una volta accettato, un trasferimento restituisce il primo ID bozza di destinazione e la revisione attraverso riavvii, scadenza dell'invito e modifiche successive. Se la consegna non è ancora confermata, conserva l'invito originale per il controllo successivo. Un invito revocato o scaduto e non utilizzato richiede una nuova offerta.

## Flussi di lavoro e limiti attuali {#the-everyday-experience}

| Flusso di lavoro | Disponibile in 0.4.15 | Cosa resta da implementare |
| --- | --- | --- |
| Avviare un progetto | Discutere i requisiti, esaminare i file e le dipendenze dello starter e approvare la creazione in Progetti | Modifiche dell'agente in un checkout isolato con accettazione indipendente |
| Modificare un progetto esistente | Aprire la sua stanza Studio, allegare testo selezionato, assegnare un revisore e registrare il risultato | Applicazione di una patch proposta da un agente al working tree |
| Automatizzare un'operazione | Disegnare un grafo, visualizzare l'anteprima di un campione, esaminare la revisione e seguire le ricevute di consegna | Modifica e attivazione del grafo di un altro controller dallo stesso editor |
| Osservare una mesh | Selezionare un nodo registrato e un mount, osservare lo spazio libero e ispezionare le lacune dopo la riconnessione | Riproduzione dei campioni mai ricevuti dal controller di monitoraggio |
| Lavorare da un telefono | Usare la Console responsiva per seguire le attività ed esaminare le proposte | Client mobili nativi e operazioni consentite sui dispositivi |

## Fondamenti e lavoro residuo {#implementation-baseline}

Verificato rispetto a [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
e [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
il 16 novembre 2026. La tabella descrive quell'implementazione storica. Le guide introduttive precedenti descrivono le stanze di team, l'MCP con ambito limitato al turno e l'inbox persistente dei flussi rilasciati successivamente.

| Implementazione esistente | Riuso | Lacune da colmare prima del rilascio |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) e Xec Pipeline | Validazione del grafo, esecuzione, annullamento, controlli di revisione e record delle esecuzioni | Solo trigger manuali; il riavvio contrassegna il lavoro incompleto come interrotto; non è un motore di workflow arbitrari durevole |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Passaggio dei dati, ordinamento delle dipendenze e ambiti di comando gestiti | Lo stato dei task è mantenuto in memoria; le callback JavaScript non sono automaticamente rieseguibili (replayable) |
| Operazioni di rilascio e backup di Omnitron | Piani con ambito definito, identità degli artefatti, journal di operazioni selezionati e riconciliazione | Nessun contratto universale exactly-once per effetti esterni arbitrari |
| Netron, Titan e Access | Primitive di comunicazione, ciclo di vita, principal e policy | Delega agli agenti con ambito limitato all'esecuzione e applicazione delle policy a ogni confine dei tool |
| [Bridge MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Tool locali esistenti per l'operatore | Ciclo di vita del protocollo, validazione, annullamento e concorrenza limitata richiedono qualificazione prima dell'uso come broker ristretto per agenti |
| Prism e Lumen | UI condivisa, documentazione interattiva, ricerca locale e pubblicazione statica | Renderer nativi mobile ed editing visuale per ulteriori operazioni di workflow |

Il bridge MCP a quella revisione annuncia un protocollo e una versione precedenti fissi, invia
autonomamente la notifica di inizializzazione e ignora le notifiche di annullamento.
L'accesso locale esistente dell'operatore non deve essere rappresentato come un'identità
agente in sandbox. Il [design della sicurezza degli agenti](./agents.md) rimane il riferimento
autorevole per la delega e l'isolamento; questo documento aggiunge la semantica di creazione,
federazione e workflow senza definire un secondo sistema di permessi.

## Riferimenti per coordinamento e automazione {#reference-systems}

| Riferimento | Spunto progettuale utile | Decisione di Omnitron |
| --- | --- | --- |
| [T3 Code architecture](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Workspace di proprietà del server, stato client condiviso, gestione transazionale di intenti ed effetti | Mantenere questi confini; usare Netron/Titan e il modello operativo esistente |
| [T3 connection runtime](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Un ciclo di vita di connessione per ambiente; separare lo stato del trasporto dalla freschezza dei dati | Collocare la sincronizzazione condivisa nel layer client di Netron, non nelle singole viste |
| [Impeccable](https://impeccable.style/docs/) | Contesto di prodotto, contesto di design system, critica mirata e verifiche progettuali deterministiche | Linee guida di qualità versionate integrate più verifiche indipendenti; la critica soggettiva resta etichettata come valutazione |
| [Claude Code teams](https://code.claude.com/docs/en/agent-teams) | Un lead, compagni di team nominati, una lista di task e messaggi indirizzati | Ogni membro della stanza può usare un adapter locale e una conversazione del provider diversi |
| [OpenAI agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/) | Un manager può mantenere la responsabilità mentre gli specialisti lavorano | Raccogliere i risultati di un gruppo di assegnazione in un unico follow-up per lo stesso lead |
| [AutoGen selector teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) e [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Selezione dei ruoli e terminazione esplicita | Vincolare la partecipazione a cataloghi verificati e limitare il lavoro figlio per singola richiesta dell'operatore |
| [Node-RED concepts](https://nodered.org/docs/user-guide/concepts) | Flussi guidati dai messaggi, sottoflussi riutilizzabili e composizione comprensibile | Porte tipizzate e persistenza, backpressure e policy degli effetti esplicite |
| [n8n queue mode](https://docs.n8n.io/hosting/scaling/queue-mode/) | Separare ingress, lavoro accodato e worker | Code di progetto limitate e ammissione esplicita; l'esecuzione rimane in Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Passaggi agente espliciti, stato del flusso e decisioni umane | I passaggi agente usano lo stesso contratto di task e lo stesso verificatore degli altri punti di ingresso |
| [Temporal execution](https://docs.temporal.io/workflow-execution) e [Restate actions](https://docs.restate.dev/foundations/actions) | Transizioni di stato durevoli e risultati esterni registrati | Adottare una semantica di durabilità esplicita, senza introdurre silenziosamente un altro servizio di esecuzione |

T3 Code dispone di veri [client mobile Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
e di una [shell desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
La sua [telemetria di prodotto](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
e il [confine sul filesystem dell'account server](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
non sono le impostazioni predefinite qui proposte. Il workspace degli agenti di Omnitron deve essere isolato
dall'account del controller e dagli altri progetti. Questa architettura non richiede alcun servizio
di analytics di terze parti.

Questi sono studi di riferimento, non dipendenze selezionate per essere copiate. T3 Code è
[sotto licenza MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
La [licenza Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
e gli avvisi di Impeccable si applicano al materiale riutilizzato. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
e [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) presentano
limiti di licenza che variano per componente. Qualsiasi riutilizzo di codice richiede una
verifica della licenza specifica per file e la conservazione degli avvisi originali.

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
| Titan e Access | Ciclo di vita dei servizi, propagazione dei principal e valutazione condivisa delle policy |
| Xec Core/Ops | Ambiti di esecuzione, annullamento, target, validazione del grafo e primitive riutilizzabili per l'esecuzione dei workflow |
| Omnitron | Progetti, collocazione, ammissione dei task, orchestrazione durevole, ricevute delle operazioni e riconciliazione specifica di dominio |
| Prism | Controlli coerenti del workbench, editing dei grafi, superfici di revisione, accessibilità e design token condivisi |
| Lumen | Documentazione versionata per esseri umani e agenti, esempi e linee guida ingegneristiche |
| Kysera/Titan Database | Repository transazionali ed evoluzione dello schema; nessun secondo layer di persistenza ad hoc |

Mantenere in Xec le operazioni deterministiche sui grafi e la semantica portabile dei task.
Omnitron fornisce a quel motore gli adapter di persistenza, principal e risorse.
Non implementare uno scheduler di retry per la canvas, un altro per gli agenti e un
terzo per la CLI. Non interpretare uno script Xec arbitrario come un workflow
rieseguibile in sicurezza: è un'attività esplicita con effetti dichiarati.

## Task, run, tentativo ed effetto {#task-run-attempt-and-effect}

Un **task** detiene il risultato atteso e il contratto di accettazione. Una **run** fissa un
piano, uno snapshot dei sorgenti, una policy e un budget. Un **tentativo** (attempt) è una singola esecuzione di un
passaggio. Un **effetto** (effect) identifica una modifica esterna intenzionale attraverso i vari retry.
La conversazione di un provider è collegata a una run; non costituisce lo stato autorevole della run.

Persistere la deduplicazione dei comandi, i controlli della revisione attesa, la transizione di stato e
l'intento di outbox in un'unica transazione. Un worker acquisisce un elemento di outbox sotto un lease
e una generazione di fencing. Un comando duplicato con lo stesso ambito dell'attore e
digest del payload restituisce la ricevuta originale; lo stesso ID con un payload diverso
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
originale. Ripristinare i sorgenti non annulla un'email, un pagamento o una migrazione del
database. Il ripristino deve ispezionare la ricevuta del destinatario prima di ritentare un
effetto non confermato. Senza supporto all'idempotenza o alla riconciliazione, fermarsi in attesa di una
decisione anziché promettere un'esecuzione exactly-once.

## Record durevoli e confini di protocollo {#durable-records}

I seguenti sono record semantici proposti, non ancora tipi SDK esportati. Definire gli
schemi runtime una sola volta e derivarne DTO TypeScript, form CLI, form della Console e
adapter per protocolli esterni.

| Record | Identità e vincoli richiesti |
| --- | --- |
| Contratto del task | ID del task, principal responsabile, revisione dei requisiti, revisione dell'accettazione, workspace e policy sui dati |
| Piano della run | ID della run, revisione del task, digest dei sorgenti/artefatti, passaggi tipizzati, target, revisione della policy e prenotazione del budget |
| Grant | Emittente, soggetto, audience, delega padre, operazioni/risorse consentite, scadenza e generazione di revoca |
| Decisione | Digest del piano, attore, decisione, scadenza, nonce monouso e separazione dei compiti richiesta |
| Intento dell'effetto | ID di run/passaggio/tentativo, ID stabile dell'effetto, destinatario, digest dell'input e classe di replay |
| Ricevuta | ID dell'effetto, identità del destinatario, generazione dell'autorità, esito osservato e riferimenti alle evidenze |
| Evento | ID dello stream, sequenza ordinata, versione dello schema, ID di causalità/correlazione e riferimento al payload delimitato |
| Evidenza | ID del criterio, identità/versione del verificatore, digest di artefatto/ambiente, esito, completezza e riferimenti agli artefatti conservati |

Una ricevuta non può dimostrare più di quanto osservato dal suo destinatario. Usare esiti distinti
per accettato, avviato, riuscito, fallito, annullato e non confermato. Non
collassare mai un timeout o una risposta persa in un fallimento privo di effetti. Interi serializzati,
unità temporali e campi assenti/sconosciuti hanno schemi espliciti. Preservare gli errori
strutturati e la diagnostica delimitata senza inviare segreti al client.

Il protocollo iniziale necessita delle operazioni di ispezione, validazione, preparazione, ammissione, osservazione, annullamento,
riconciliazione e compensazione. I metodi in sola lettura non avviano attività.
La preparazione restituisce gli effetti esatti e i requisiti irrisolti. L'ammissione confronta
atomicamente il digest revisionato con le revisioni rilevanti correnti. La riconciliazione
interroga l'operazione esistente; non crea nascostamente un'altra run.

Persistere lo stato di task/run, le decisioni, le ricevute dei comandi e gli effetti pendenti attraverso
l'astrazione di database esistente. I lease sulle risorse e i vincoli di univocità
proteggono l'ammissione concorrente. Tenere log di grandi dimensioni, media e artefatti fuori dalle righe
di stato hot; archiviare riferimenti controllati con metadati di conservazione e accesso.
La prenotazione del budget è transazionale lungo l'albero dei task e viene restituita al
completamento confermato, non in base alla stima di un agente. Riservare capacità per il ripristino
e la diagnostica in modo che i worker sovraccarichi non possano bloccare il proprio annullamento.

Le sottoscrizioni riprendono da una sequenza per singolo stream e dispongono di buffer limitati.
Quando la cronologia è stata compattata, restituire un confine di snapshot esplicito; un client
non deve fondere un replay incompleto in una proiezione più recente. Backup del database,
ripristino e compattazione della cronologia devono preservare i grant attivi, gli effetti
pendenti e la deduplicazione dei comandi per l'orizzonte di conservazione dichiarato.

## I programmi visuali e il codice sorgente sono lo stesso artefatto {#visual-programs-and-source}

Utilizzate una sola rappresentazione intermedia versionata e validata da schema per il sottoinsieme portabile dei workflow. Contiene ID dei nodi stabili, porte di input/output tipizzate, archi di dipendenza, classe di effetto, riferimenti ai target, timeout, policy di retry e compensazione, versioni degli artefatti e requisiti di risorse limitati. Le coordinate del canvas sono metadati di presentazione, non semantica eseguibile.

Una dichiarazione TypeScript generata di questo sottoinsieme e l'editor visuale devono eseguire il round-trip attraverso la stessa rappresentazione senza perdere semantica. Il codice TypeScript arbitrario rimane un'attività di codice fissata con input e output espliciti; non viene decompilato silenziosamente in un grafo modificabile. I costrutti non supportati vengono mostrati come tali, mai approssimati.

Nodi iniziali: input, trasformazione tipizzata, diramazione, map parallela limitata, task Xec, operazione Netron, task dell'agente, verifica, decisione umana, timer e output. I cicli richiedono un budget di iterazioni o di tempo. La semantica di join distingue tra tutti i risultati, il primo risultato riuscito e i risultati di quorum. Gli archi di errore e di annullamento sono espliciti. I segreti utilizzano riferimenti risolti dal server, mai campi di testo sul canvas.

Una revisione del flusso è immutabile una volta ammessa. La modifica crea una nuova revisione. Le esecuzioni attive mantengono la loro definizione fissata. L'aggiornamento o la migrazione di un'esecuzione in attesa è un'operazione revisionata con verifiche di compatibilità dello schema di stato. I futuri trigger cron, webhook ed eventi richiederanno cursori durevoli, deduplicazione, policy di mancato avvio, comportamento per fuso orario/ora legale e gestione del sovraccarico prima del rilascio.

L'editor fornisce un elenco di passaggi accessibile da tastiera equivalente al canvas, errori di connessione tipizzati, annulla/ripeti, diff leggibili ed evidenze per singolo passaggio. I grafi di grandi dimensioni caricano i dettagli su richiesta. Su mobile inizialmente si ispezionano e si controllano le esecuzioni; uno schermo piccolo non viene forzato a riprodurre un canvas desktop.

Il documento sulla [progettazione del runtime di automazione](./workflow-runtime.md) specifica la semantica dei dati e del controllo, i contratti dei connettori, la pianificazione, il debug e gli scenari di accettazione comparativi per questa rappresentazione condivisa.

## La federazione degli agenti segue l'autorità umana {#agent-federation}

Ogni task ha un responsabile umano o un service principal amministrato esplicitamente. Un agente può creare un task figlio solo entro un'autorizzazione delegabile. Il figlio riceve l'intersezione tra l'autorità corrente del genitore, la policy di progetto, le destinazioni consentite, l'ambito dell'esecuzione, la scadenza e il budget rimanente. La delega non può aumentare i permessi, azzerare i budget o nascondere la discendenza.

Ogni dominio di attendibilità valida la propria ammissione. I messaggi firmati vincolano mittente, destinatario, ID di task/esecuzione, digest del payload, nonce e scadenza. L'annuncio delle capacità di un nodo remoto descrive la compatibilità; non è una concessione di accesso. I nodi registrati fissano l'identità e mantengono la protezione contro il replay. Il comportamento in caso di revoca e partizionamento di rete è esplicito: le nuove mutazioni richiedono un'autorità corrente accettabile; gli effetti già ammessi richiedono un contenimento limitato.

La concorrenza è per workspace, stack o altra risorsa interessata. I progetti indipendenti procedono in parallelo. Due agenti non possono promuovere contemporaneamente revisioni in conflitto dello stesso progetto. Ordinate i lock in modo coerente e usate compare-and-set al commit; la contesa in coda deve essere visibile. Un progetto bloccato non deve trattenere un lock di rilascio sull'intera flotta.

MCP espone gli strumenti, [ACP](https://agentclientprotocol.com/get-started/introduction) adatta gli agenti di coding e [A2A](https://a2a-protocol.org/latest/specification/) può fornire interoperabilità esterna per i task. Terminano tutti presso un adapter consapevole delle policy. La comunicazione interna rimane Netron. I token dei provider, le sessioni di trasporto e le capacità di Omnitron sono credenziali distinte; nessuna viene inoltrata come sostituto di un'altra.

## La privacy appartiene a ogni arco {#privacy-on-each-edge}

Codice sorgente, log, screenshot, contesto del modello e artefatti generati portano con sé un proprietario, una classificazione e destinazioni consentite. La stessa policy si applica alle chiamate ai modelli, alla delega agli agenti, al caricamento degli artefatti, alle anteprime e alle esportazioni per il supporto. I riepiloghi derivati mantengono le restrizioni della sorgente a meno che un'operazione autorizzata di oscuramento/declassificazione non stabilisca una nuova forma consentita.

I modelli locali e l'inferenza ospitata privatamente sono target di prima classe. Un modello cloud è una scelta deliberata di uscita che mostra provider, endpoint e ambito del contenuto. Il fallimento di un modello locale non esporta mai silenziosamente il suo task verso un provider cloud. L'output del modello non è attendibile nemmeno quando l'inferenza è locale.

I worker degli agenti ricevono un workspace con ambito limitato e strumenti mediati, non il socket Unix del demone, il socket Docker, la directory home dell'host o l'archivio credenziali ereditato. L'accesso shell senza restrizioni come account del controller aggira i permessi logici del progetto. Negate i mount dell'host e le uscite non dichiarate nell'ambiente effettivo del worker; testate i percorsi di fuga tramite symlink, processi figli e rete. Il supporto per l'isolamento a livello di sistema operativo e container deve essere segnalato per ogni piattaforma.

## Web, desktop e mobile {#clients-and-devices}

Condividete gli schemi di protocollo, la sincronizzazione, lo stato di dominio normalizzato, gli ID dei comandi e la semantica degli errori. Assegnate a ogni ambiente un unico proprietario della connessione con retry limitati e ripristino tramite replay/snapshot. I client mostrano separatamente lo stato della connessione e la freschezza dei dati. Il cambio di ambiente non ripiega mai silenziosamente su un altro nodo.

Web e desktop utilizzano Prism/MUI. Un renderer mobile nativo deve condividere i token e i contratti di interazione di Prism utilizzando al contempo i controlli nativi della piattaforma; i componenti DOM di MUI non sono componenti React Native. Estraete il comportamento condiviso prima di creare un renderer separato. Valutate la shell desktop in base a requisiti misurati di avvio, memoria, aggiornamento e sandbox piuttosto che sceglierla per motivi di branding.

Le esecuzioni lato server sopravvivono alla chiusura o alla sospensione del client. I client offline possono leggere lo stato in cache etichettato e modificare le bozze. I comandi distruttivi non vengono accodati silenziosamente per un'esecuzione successiva. L'approvazione da un telefono rivalida lato server l'esatto digest del piano, la revisione di destinazione, l'autorità del chiamante e la scadenza.

Le notifiche contengono un riferimento opaco all'evento, non codice sorgente o segreti. Il push nativo tramite APNs/FCM introduce servizi di piattaforma ed esposizione di metadati; rendetelo opzionale e descrivete questo confine. Le distribuzioni private possono utilizzare sottoscrizioni in primo piano o un percorso di notifica privato configurato esplicitamente.

**Gestire un dispositivo mobile** è distinto dall'**usare un client mobile**. La registrazione e un manifest delle capacità del dispositivo definiscono le operazioni consentite. Rispettate i permessi e il consenso del sistema operativo; le API di iOS, Android, desktop e dei dispositivi gestiti non offrono un controllo identico. Le operazioni non supportate dal dispositivo rimangono non disponibili.

## Velocità grazie al riutilizzo delle evidenze {#speed-through-evidence-reuse}

Le evidenze di qualificazione sono riutilizzabili solo per l'artefatto esatto, la chiusura delle dipendenze, la versione del verificatore e l'ambiente di esecuzione pertinente che hanno testato. Memorizzate tali identità insieme al risultato e invalidate solo il sottografo delle dipendenze interessato. Un albero di lavoro mutabile non è mai intercambiabile con un artefatto sigillato. Le verifiche dell'autorità corrente sul target, della release selezionata e degli effetti irreversibili rimangono aggiornate all'ammissione.

Compilate una sola volta; trasferite artefatti indirizzati per contenuto; riutilizzate chiusure installate e verificate; evitate scansioni ripetute e copie delle dipendenze. Pianificate le attività di backup in base all'effettiva mutazione dei dati e al punto di ripristino richiesto. Mantenete la relativa policy di freschezza e coerenza; non disattivate i backup per rispettare un obiettivo di latenza. Preparate il candidato in staging prima di qualsiasi interruzione del servizio.

Profilo di benchmark proposto: un controller locale, dieci progetti indipendenti, 100 esecuzioni in attesa, dieci worker attivi, 10.000 record di operazioni conservati, SSD locale e percorsi LAN/WAN misurati separatamente. Obiettivi iniziali, non dichiarazioni attuali:

| Misurazione | Obiettivo di accettazione |
| --- | --- |
| `--help` / `--version` locale in cache | p95 sotto i 100 ms; nessuna scansione del controller o dell'albero dei pacchetti |
| Ammissione di un'operazione locale preparata | p95 sotto i 250 ms, escluso l'input umano esplicitamente richiesto |
| Risposta della UI all'input locale | p95 sotto i 100 ms; l'elaborazione degli stream non deve bloccare l'interazione |
| Riconnessione e verifica della freschezza su LAN | p95 sotto i 2 s con dimensioni limitate degli snapshot |
| Interferenza tra progetti indipendenti | Un'esecuzione bloccata non introduce alcuna serializzazione globale per ammissioni non correlate |
| Piccola release qualificata, dal candidato installato all'accettazione sul nodo | Obiettivo 1–5 minuti, con tempi separati per backup, trasferimento e riavvio |

Segnalate le misurazioni a freddo e a caldo, le dimensioni dei payload, l'hardware, i fallimenti e i timeout. Non escludete le esecuzioni non riuscite né spostate il lavoro prerequisito al di fuori del percorso cronometrato per fabbricare un miglioramento.

## Regole di errore e compatibilità {#failure-and-compatibility}

| Situazione | Comportamento richiesto |
| --- | --- |
| Il worker scompare prima dell'acquisizione | Un altro worker idoneo può acquisire l'intento invariato |
| Il worker scompare dopo l'invio | Bloccate (fence) il suo lease; riconciliate l'ID effetto stabile prima di un nuovo invio |
| Il controller non riesce a eseguire il commit dell'ammissione | Nessun effetto può avviarsi da quella richiesta non sottoposta a commit |
| Il database diventa non disponibile durante il lavoro | Non ammettete nuove mutazioni; conservate gli esiti osservati per la riconciliazione senza fabbricare un successo |
| Un nodo è partizionato | Limitate il lavoro già ammesso; non trasferite lo stesso effetto non idempotente a un altro nodo senza aver isolato (fencing) il destinatario originale |
| Il client o il modello si disconnette | Il lavoro di proprietà del server e il relativo budget continuano secondo la policy; la riconnessione del trasporto non crea un nuovo task |
| Due revisioni competono per un workspace | Eseguite il compare-and-set di una revisione; l'altra riceve un conflitto con un nuovo requisito di revisione |
| Il runtime o lo schema cambia | Verificate i contratti supportati e le migrazioni prima dell'attivazione; conservate artefatti di ripristino compatibili |
| L'oracolo cambia durante un'esecuzione | Mantenete i criteri di esecuzione fissati; una nuova policy di accettazione richiede una nuova valutazione esplicita |
| Una callback non può essere ripresa in sicurezza | Contrassegnate il suo effetto come non confermato o interrotto e usate la sua riconciliazione dichiarata; non rieseguite codice arbitrario |

I gate di fault-injection devono coprire ogni confine tra intento durevole, invio, effetto esterno e commit della ricevuta. Eseguiteli contro il ricevitore e il worker reali, includendo risposte ritardate/riordinate e messaggi duplicati. Anche i test di isolamento tra progetti, annullamento, revoca e budget devono essere eseguiti in concorrenza. Un superamento basato solo su mock non è sufficiente.

## Ordine di implementazione e gate di rilascio {#implementation-order}

1. **Fondamenta condivise delle operazioni:** qualificare il ciclo di vita MCP e l'identità ristretta, centralizzare schemi e ricevute, aggiungere la riconciliazione durevole degli effetti e la pianificazione con ambito limitato. I test di fault-injection precedono l'accesso in scrittura degli agenti.
2. **Studio di progetto:** ispezione di progetti esistenti e un template per nuovi progetti; adapter per modelli locali/privati; modifica isolata, anteprima e accettazione indipendente. Usare l'[harness di verifica](./agent-harness.md) come contratto di esecuzione.
3. **Automazione visuale:** esporre lo stesso grafo portabile di Xec tramite Prism; CLI e canvas producono revisioni canoniche e risultati identici.
4. **Federazione:** aggiungere test di ammissione del destinatario, prenotazione del budget, revoca e riconnessione tra nodi Omnitron indipendenti. Nessun agente remoto senza restrizioni.
5. **Client:** prima lo stato condiviso web/desktop, poi ispezione mobile nativa, decisioni e notifiche; il controllo del dispositivo viene rilasciato per ogni capacità validata.

Ogni fase fornisce un percorso verticale completo con diagnostica e ripristino. Non pubblicate pulsanti incompleti né nascondete un contratto server mancante dietro una verifica solo lato client. Le operazioni applicative esistenti rimangono disponibili mentre queste capacità vengono sviluppate.

## Idee da dimostrare, non slogan da rilasciare {#ideas-to-prove}

- **Revisione per conseguenze:** mostra le risorse interessate, le destinazioni
  dei dati, i tempi di inattività e gli effetti irreversibili prima di una
  modifica proposta. Confronta tale modello con la ricevuta effettiva
  dell'operazione dopo l'esecuzione.
- **Riverifica selettiva:** mantieni un grafo delle dipendenze dai requisiti
  agli artefatti e alle evidenze, in modo che un invariante modificato invalidi
  esattamente le prove che dipendevano da esso. Testa l'invalidatore con archi
  deliberatamente omessi.
- **Evidenze portabili con contenuti privati:** un altro nodo può verificare
  l'identità dell'artefatto e la provenienza dell'accettazione senza ricevere il
  codice sorgente grezzo o i log. L'accesso al corpo dell'evidenza è
  un'autorizzazione separata; le firme dimostrano la provenienza, non la
  veridicità dell'affermazione di un verificatore malevolo.
- **Autonomia guadagnata entro un confine:** una valutazione ripetutamente
  positiva può raccomandare un playbook più ristretto e preapprovato. Non
  concede mai nuova autorità, non modifica l'oracolo e non aumenta alcun budget
  autonomamente.

Queste sono combinazioni proposte di tecniche consolidate. Il loro valore deve
essere misurato rispetto a un'implementazione più semplice; novità e
superiorità universale non sono date per scontate.
