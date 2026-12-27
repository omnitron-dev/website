---
id: "it/omnitron/studio"
slug: "/it/docs/omnitron/studio"
title: "Agent Studio e automazione"
description: "Crea un team con un modello lead, connetti adattatori locali, condividi il lavoro e revisiona le proposte di automazione live nell'editor dei flussi."
locale: "it"
canonicalId: "omnitron/studio"
canonicalSha256: "b7313d14fbd492fa"
---

# Agent Studio e automazione {#agent-studio-and-automation}

:::info{title="Disponibilità"}
Omnitron 0.4.15 include le stanze di team, i connettori per abbonamenti locali, l'editor visuale dei flussi e gli starter di progetto revisionabili prima della creazione. La delega tra agenti su controller diversi, i client mobili nativi e le operazioni sui dispositivi sono obiettivi di progettazione. [Note di rilascio](../community/changelog.md)
:::

L'entry point `@omnitron-dev/omnitron/studio/mcp` espone `openStudioMcp` per un endpoint locale di strumenti con ambito limitato al turno. Il connettore fornisce la funzione di invocazione e il segnale di interruzione. La stanza e il relativo turno delegato determinano quali richieste sono autorizzate. [Indice API](../reference/api-index.mdx)

## Lavorare con un team {#team-room}

Apri **Agent Studio → New team** nel workspace del progetto. Assegna un nome alla stanza. Seleziona un lead con supporto agli strumenti di stanza e scegli quali altri provider possono partecipare. Imposta il numero massimo di membri, il limite di deleghe e la fascia di costo. Puoi ispezionare il team vuoto prima di inviare il primo messaggio.

Connetti un adattatore installato con `omnitron studio connect <project> --account <id> --provider <name>`. Studio mostra il comando per l'account e il workspace selezionati. Esegui `omnitron studio doctor` sul controller per verificarne la disponibilità. Codex e le installazioni di Claude Code supportate con accesso effettuato possono guidare una stanza. Antigravity può completare un incarico utilizzando il proprio adattatore headless rigoroso. Il controllo integrato per Kimi segnala se è disponibile un'installazione. L'esecuzione di Kimi in una stanza richiede un connettore qualificato per quell'installazione.

Per connettere il tuo servizio di inferenza, avvia un connettore sul controller sotto l'autorità del relativo amministratore. Il connettore chiama `OmnitronStudio.connectAdapter` e pubblica i propri modelli per un account Console e un progetto sotto un nome come `example.org/research`. Selezionalo come lead quando fornisce strumenti di stanza, oppure abilitalo in **Team limits → Allowed adapters** prima di assegnargli del lavoro. I team esistenti mantengono i propri provider approvati all'arrivo di nuovi connettori.

| Cosa vuoi fare | Dove farlo | Cosa puoi verificare |
| --- | --- | --- |
| Inviare una domanda a un membro | Seleziona il destinatario in **Chat** | Il journal indica mittente, destinatario e risultato del provider |
| Suddividere il lavoro tra due modelli | **Members → Add member**, poi **Tasks**, oppure chiedi al lead di delegare | Incarichi indipendenti, stato e risultati restituiti |
| Conservare un vincolo concordato | **Memory → Add note** | Autore e revisione, incluso un conflitto se qualcuno ha modificato la nota per primo |
| Trasformare un suggerimento in un'automazione | **Flows → Open in flow editor** | Workspace originale, grafo modificabile, evento di esempio e recapiti proposti |

Un lead può ispezionare i cataloghi dei modelli connessi e chiedere al controller di arruolare uno specialista qualificato. La scelta del modello rispetta i limiti di provider e di prezzo della stanza. Il solo nome di modello pubblicizzato da un connettore non fornisce alcuna informazione sul suo costo o sulle sue capacità. Quando i worker assegnati terminano, i loro risultati diventano disponibili al lead per una sintesi nella propria conversazione originale con il provider.

I compagni di team possono leggere i turni e le note condivisi esplicitamente. Gli abbonamenti locali, le conversazioni con i provider e la sessione dell'operatore restano privati. Per passare una proposta a un altro amministratore, scegli **Submit for administrator review** nella stanza e copia il link di revisione. Questo apre il grafo condiviso nel workspace del progetto. L'amministratore può ispezionarne i parametri e gli effetti di esempio prima dell'attivazione. [Creare un flusso per lo spazio su disco](./flows.md)

## Provare Agent Studio {#try-agent-studio}

1. Apri **Workspace → Agent Studio** come operatore o amministratore. Seleziona Codex o Antigravity. Sotto **Connection details**, copia il comando di connessione ed eseguilo sull'host del daemon come utente del sistema operativo titolare dell'abbonamento. Lascia il processo in esecuzione.
2. Scegli **Plan a project** nel workspace di sistema. Descrivi il lavoro e un risultato che potresti osservare. Ad esempio: «Registra il risultato di un controllo locale così da poterlo ispezionare domani». L'analista chiede i dettagli mancanti, ad esempio se il controllo viene eseguito su richiesta o necessita di un servizio residente.
3. Apri **Review project starter** quando la raccomandazione è pronta. Il modulo mostra la destinazione del workspace, le dipendenze esatte, i comandi, gli effetti e i file sorgente. Puoi modificare qualsiasi selezione. Il server genera una nuova revisione quando il piano cambia.
4. Un amministratore può selezionare **Create project** per scrivere e registrare i file revisionati. Il README generato fornisce i comandi di installazione e di primo avvio. Lo stesso modulo è disponibile direttamente in **Projects**.

Per un progetto già registrato, seleziona il relativo workspace e avvia lì una conversazione. Il connettore rileva i modelli dalla CLI del provider installata. Scegli un modello esplicitamente oppure fornisci una policy qualificata per il routing automatico in base a attività e budget. Ogni turno completato registra i conteggi di token segnalati dal provider. Una directory di lavoro temporanea privata separa la conversazione dai file del progetto. **Attach text** aggiunge il testo selezionato al prompt modificabile. Il provider riceve il testo inviato tramite l'account dell'abbonato.

[Scegliere Xec, Kysera e un servizio](./projects.md#choose-a-project) spiega esattamente cosa esegue ciascuno starter.

## Inviare un flusso a un altro controller per la revisione {#peer-flow-review}

Omnitron 0.4.15 include questo flusso di lavoro. Entrambi i controller devono ospitare **Flows** e il controller mittente deve aver registrato il destinatario e approvato la sua chiave host SSH.

Il trasferimento accetta grafi salvati fino a 64 KiB contenenti nodi **Manual input** e **Local notification**. Condivide il nome del flusso, i nodi, il testo delle notifiche e le connessioni. I messaggi di Studio, la memoria e le credenziali dei provider restano sul controller di origine. Per una proposta Studio privata, usa prima **Submit for administrator review** in modo che un amministratore locale possa aprire la revisione salvata.

1. **Amministratore mittente.** Apri il flusso salvato nel relativo progetto e scegli **Share with a controller**. Seleziona il nodo destinatario, verifica il grafo, quindi scegli **Prepare public offer**. Consegna l'offerta pubblica all'amministratore destinatario attraverso il vostro canale consolidato.
2. **Amministratore destinatario.** Apri **Flows** nel progetto con lo stesso nome e seleziona lo stesso stack se l'origine ne utilizza uno. Scegli **Receive a flow**, incolla l'offerta e verifica insieme al mittente l'ID di trasferimento, la registrazione di origine e il digest del grafo. Scegli **Issue invitation** e restituisci l'invito pubblico. È valido per dieci minuti e può essere ritirato con **Revoke invitation** finché la bozza non arriva.
3. **Amministratore mittente.** Incolla l'invito, verifica la registrazione destinataria e scegli **Send reviewed graph**. Il mittente verifica l'installazione emittente sulla connessione Netron autenticata prima di inviare il grafo cifrato. Ciascuna parte controlla la propria registrazione di progetto.
4. **Amministratore destinatario.** Usa l'offerta originale con **Check incoming transfer**, quindi **Open received draft**. La destinazione registra insieme una bozza inattiva e la relativa ricevuta. Visualizza l'anteprima del grafo e approva separatamente l'attivazione in una sessione locale. Ogni controller può ora modificare e gestire la propria copia in modo indipendente.

Se la risposta va persa, riapri il flusso salvato originale, seleziona lo stesso nodo, incolla l'invito originale e scegli **Check receipt**. Una volta accettato, un trasferimento restituisce il primo ID bozza e la prima revisione di destinazione anche dopo riavvii, scadenza dell'invito e modifiche successive. Se la consegna non è ancora confermata, conserva l'invito originale per il controllo successivo. Un invito inutilizzato revocato o scaduto richiede una nuova offerta.

## Flussi di lavoro e limiti attuali {#the-everyday-experience}

| Flusso di lavoro | Disponibile nella 0.4.15 | Cosa resta da implementare |
| --- | --- | --- |
| Avviare un progetto | Discutere i requisiti, ispezionare i file e le dipendenze dello starter e approvare la creazione in Projects | Modifiche dell'agente in un checkout isolato con accettazione indipendente |
| Modificare un progetto esistente | Aprire la sua stanza Studio, allegare testo selezionato, assegnare un revisore e registrare il risultato | Applicazione della patch proposta da un agente al working tree |
| Automatizzare un'operazione | Disegnare un grafo, visualizzare un campione in anteprima, revisionare la versione e seguire le ricevute di consegna | Modifica e attivazione del grafo di un altro controller dallo stesso editor |
| Osservare una mesh | Selezionare un nodo registrato e un mount, osservare lo spazio libero e ispezionare le lacune dopo la riconnessione | Riproduzione dei campioni mai ricevuti dal controller di monitoraggio |
| Lavorare da telefono | Usare la Console responsiva per seguire le attività e revisionare le proposte | Client mobili nativi e operazioni sul dispositivo autorizzate |

## Fondamenta e lavoro rimanente {#implementation-baseline}

Verificato rispetto a [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
e [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
il 16 novembre 2026. La tabella descrive quell'implementazione storica. Le procedure illustrate sopra descrivono le stanze di team, l'MCP con ambito limitato al turno e la casella in arrivo persistente dei flussi rilasciati successivamente.

| Implementazione esistente | Riutilizzo | Divario prima che questo design possa essere distribuito |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) e Xec Pipeline | Validazione del grafo, esecuzione, annullamento, controlli di revisione e record di esecuzione | Solo trigger manuali; il riavvio contrassegna il lavoro incompleto come interrotto; non è un motore durevole per workflow arbitrari |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Passaggio dati, ordinamento delle dipendenze e ambiti di comando proprietari | Lo stato dei task è mantenuto in memoria; i callback JavaScript non sono automaticamente ripetibili |
| Operazioni di rilascio e backup di Omnitron | Piani con ambito definito, identità degli artefatti, journal delle operazioni selezionate e riconciliazione | Nessun contratto universale exactly-once per effetti esterni arbitrari |
| Netron, Titan e Access | Primitive di comunicazione, ciclo di vita, principal e policy | Delega degli agenti con ambito limitato all'esecuzione e applicazione delle policy a ogni confine di strumento |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Strumenti locali dell'operatore esistenti | Ciclo di vita del protocollo, validazione, annullamento e concorrenza limitata richiedono qualificazione prima dell'uso come broker per agenti con restrizioni |
| Prism e Lumen | UI condivisa, documentazione interattiva, ricerca locale e pubblicazione statica | Renderer mobili nativi e authoring visuale per ulteriori operazioni di flusso di lavoro |

A quella revisione l'MCP bridge annuncia un protocollo e una versione fissi più vecchi, invia
autonomamente la notifica di inizializzazione e ignora le notifiche di annullamento.
L'accesso locale esistente dell'operatore non deve essere rappresentato come un'identità
di agente in sandbox. Il [design della sicurezza degli agenti](./agents.md) rimane il riferimento autorevole per
delega e isolamento; questo documento aggiunge semantica di creazione, federazione e flussi di lavoro
senza definire un secondo sistema di permessi.

## Riferimenti per coordinamento e automazione {#reference-systems}

| Riferimento | Spunto di progettazione utile | Decisione Omnitron |
| --- | --- | --- |
| [Architettura T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Workspace gestiti dal server, stato client condiviso, intenti transazionali e gestione degli effetti | Mantenere questi confini; usare Netron/Titan e il modello operativo esistente |
| [Runtime di connessione T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Un ciclo di vita di connessione per ambiente; separare lo stato di salute del trasporto dalla freschezza dei dati | Collocare la sincronizzazione condivisa nel livello client di Netron, non nelle singole viste |
| [Impeccable](https://impeccable.style/docs/) | Contesto di prodotto, contesto del design system, revisione mirata e verifiche deterministiche di design | Linee guida di qualità integrate e versionate più verifiche indipendenti; la valutazione soggettiva resta etichettata come giudizio |
| [Team di Claude Code](https://code.claude.com/docs/en/agent-teams) | Un coordinatore, membri con nome, una lista di task e messaggi indirizzati | Ogni membro della stanza può usare un adapter locale e una conversazione del provider differenti |
| [Orchestrazione agenti OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Un manager può mantenere la responsabilità mentre gli specialisti lavorano | Raccogliere i risultati di un gruppo di assegnazione in un unico follow-up per lo stesso coordinatore |
| [Team con selettore di AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) e [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Selezione dei ruoli e terminazione esplicita | Vincolare la partecipazione a cataloghi verificati e limitare il lavoro derivato per richiesta dell'operatore |
| [Concetti di Node-RED](https://nodered.org/docs/user-guide/concepts) | Flussi guidati da messaggi, sottoflussi riutilizzabili e composizione comprensibile | Porte tipizzate e persistenza, backpressure e policy degli effetti esplicite |
| [Modalità coda di n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Separare ingresso, lavoro in coda e worker | Code di progetto limitate e ammissione esplicita; l'esecuzione rimane in Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Passaggi agente espliciti, stato del flusso e decisioni umane | I passaggi degli agenti usano lo stesso contratto di task e lo stesso verificatore degli altri punti di ingresso |
| [Esecuzione Temporal](https://docs.temporal.io/workflow-execution) e [azioni Restate](https://docs.restate.dev/foundations/actions) | Transizioni di stato durevoli e risultati esterni registrati | Adottare una semantica di durabilità esplicita, senza aggiungere silenziosamente un altro servizio di esecuzione |

T3 Code ha veri [client mobile Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
e una [shell desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
I suoi [analytics di prodotto](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
e il [confine del filesystem dell'account server](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
non sono le impostazioni predefinite proposte qui. Il workspace dell'agente di Omnitron deve essere isolato
dall'account del controller e dagli altri progetti. Nessun servizio di analytics di terze parti è
richiesto da questo design.

Questi sono studi di riferimento, non dipendenze scelte per essere copiate. T3 Code è
[sotto licenza MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
La [licenza Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) di Impeccable
e i relativi avvisi si applicano al materiale riutilizzato. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
e [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) hanno
confini di licenza che variano per componente. Qualsiasi riutilizzo di codice richiede una
verifica della licenza specifica per singolo file e la conservazione degli avvisi.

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
| Netron | Trasporto tipizzato, richieste autenticate, sottoscrizioni e backpressure; i protocolli esterni si adattano al perimetro |
| Titan e Access | Ciclo di vita dei servizi, propagazione dei principal e valutazione condivisa delle policy |
| Xec Core/Ops | Ambiti di esecuzione, cancellazione, target, validazione del grafo e primitive riutilizzabili di esecuzione dei workflow |
| Omnitron | Progetti, placement, ammissione dei task, orchestrazione durevole, ricevute delle operazioni e riconciliazione specifica di dominio |
| Prism | Controlli coerenti della workbench, modifica dei grafi, superfici di revisione, accessibilità e design token condivisi |
| Lumen | Documentazione versionata per umani e agenti, esempi e linee guida ingegneristiche |
| Kysera/Titan Database | Repository transazionali ed evoluzione dello schema; nessun secondo livello di persistenza ad hoc |

Mantieni le operazioni deterministiche sui grafi e la semantica portabile dei task in Xec.
Omnitron fornisce a quel motore gli adapter per persistenza, principal e risorse.
Non implementare uno scheduler di retry per il canvas, un altro per gli agenti e un
terzo per la CLI. Non interpretare uno script Xec arbitrario come un workflow
rieseguibile in sicurezza: è un'attività esplicita con effetti dichiarati.

## Task, run, tentativo ed effetto {#task-run-attempt-and-effect}

Un **task** detiene il risultato desiderato e il contratto di accettazione. Una **run** fissa un
piano, uno snapshot dei sorgenti, una policy e un budget. Un **tentativo** è una singola esecuzione di un
passaggio. Un **effetto** identifica una singola modifica esterna intenzionale attraverso i retry.
Una conversazione con il provider è collegata a una run; non è lo stato autorevole della run.

Rendi persistenti nella stessa transazione la deduplicazione dei comandi, i controlli sulla revisione attesa, la transizione di stato e
l'intento di outbox. Un worker acquisisce un elemento dell'outbox sotto un lease
e una generazione di fencing. Un comando duplicato con lo stesso ambito di attore e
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

La richiesta di cancellazione non equivale al completamento della cancellazione. La compensazione è una nuova
operazione autorizzata con un proprio risultato; non cancella la cronologia
originale. Ripristinare i sorgenti non annulla un'email, un pagamento o una migrazione
del database. Il ripristino deve ispezionare la ricevuta del destinatario prima di riprovare un
effetto non confermato. Senza supporto per idempotenza o riconciliazione, fermati per una
decisione invece di promettere un'esecuzione exactly-once.

## Record durevoli e confini del protocollo {#durable-records}

I seguenti sono record semantici proposti, non ancora tipi esportati dall'SDK. Definisci
gli schema runtime una sola volta e deriva da essi DTO TypeScript, form CLI, form della Console e
adapter per protocolli esterni.

| Record | Identità e vincoli richiesti |
| --- | --- |
| Contratto di task | ID del task, principal responsabile, revisione dei requisiti, revisione dell'accettazione, workspace e policy dei dati |
| Piano di run | ID della run, revisione del task, digest dei sorgenti/artefatti, passaggi tipizzati, target, revisione della policy e prenotazione del budget |
| Grant | Emittente, soggetto, audience, delega padre, operazioni/risorse consentite, scadenza e generazione di revoca |
| Decisione | Digest del piano, attore, decisione, scadenza, nonce monouso e separazione dei compiti richiesta |
| Intento di effetto | ID di run/passaggio/tentativo, ID stabile dell'effetto, destinatario, digest dell'input e classe di replay |
| Ricevuta | ID dell'effetto, identità del destinatario, generazione dell'autorità, esito osservato e riferimenti alle evidenze |
| Evento | ID dello stream, sequenza ordinata, versione dello schema, ID di causalità/correlazione e riferimento limitato al payload |
| Evidenza | ID del criterio, identità/versione del verificatore, digest di artefatto/ambiente, esito, completezza e riferimenti agli artefatti conservati |

Una ricevuta non può dimostrare più di quanto il destinatario abbia osservato. Usa esiti distinti
per accettato, avviato, riuscito, fallito, cancellato e non confermato. Non
collassare mai un timeout o una risposta persa in un fallimento senza effetto. Interi serializzati,
unità temporali e campi assenti/sconosciuti hanno schema espliciti. Preserva gli errori
strutturati e la diagnostica limitata senza inviare segreti al client.

Il protocollo iniziale richiede le operazioni inspect, validate, prepare, admit, observe, cancel,
reconcile e compensate. I metodi in sola lettura non avviano lavoro.
Prepare restituisce gli effetti esatti e i requisiti irrisolti. Admit confronta
atomicamente il digest revisionato con le revisioni correnti pertinenti. Reconcile
interroga l'operazione esistente; non crea segretamente un'altra run.

Rendi persistenti stato di task/run, decisioni, ricevute dei comandi ed effetti in sospeso tramite
l'astrazione di database esistente. Lease sulle risorse e vincoli di unicità
proteggono l'ammissione concorrente. Tieni log di grandi dimensioni, media e artefatti fuori dalle righe
di stato ad accesso frequente; archivia riferimenti controllati con metadati di conservazione e accesso.
La prenotazione del budget è transazionale lungo l'albero dei task e viene restituita al
completamento confermato, non in base alla stima di un agente. Riserva capacità per il ripristino
e la diagnostica in modo che i worker sovraccarichi non possano bloccare la propria cancellazione.

Le sottoscrizioni riprendono da una sequenza per singolo stream e dispongono di buffer limitati.
Quando la cronologia è stata compattata, restituisci un confine esplicito di snapshot; un client
non deve fondere un replay incompleto in una proiezione più recente. Backup del database,
ripristino e compattazione della cronologia devono preservare i grant attivi, gli effetti pendenti
e la deduplicazione dei comandi per l'intero orizzonte di conservazione dichiarato.

## Programmi visuali e codice sorgente sono lo stesso artefatto {#visual-programs-and-source}

Usa un'unica rappresentazione intermedia versionata e validata da schema per il
sottoinsieme portabile dei workflow. Essa contiene ID stabili dei nodi, porte di input/output
tipizzate, archi di dipendenza, classe di effetto, riferimenti ai target, timeout, policy di retry e
compensazione, versioni degli artefatti e requisiti limitati di risorse.
Le coordinate sul canvas sono metadati di presentazione, non significato eseguibile.

Una dichiarazione TypeScript generata di questo sottoinsieme e l'editor visuale devono
eseguire il round-trip attraverso la stessa rappresentazione senza perdere semantica. Il codice
TypeScript arbitrario rimane un'attività di codice fissata con input e output espliciti;
non viene decompilato silenziosamente in un grafo modificabile. I costrutti non supportati
vengono mostrati come tali, mai approssimati.

Nodi iniziali: input, trasformazione tipizzata, diramazione, parallel map limitata, task Xec,
operazione Netron, task agente, verifica, decisione umana, timer e output.
I cicli richiedono un budget di iterazioni o di tempo. La semantica di join distingue tra risultati tutti completati,
primo riuscito e quorum. Gli archi di fallimento e cancellazione sono
espliciti. I segreti usano riferimenti risolti dal server, mai campi di testo nel canvas.

Una revisione del flusso è immutabile una volta ammessa. La modifica crea una nuova revisione.
Le run attive mantengono la propria definizione fissata. L'aggiornamento o la migrazione di una run in attesa
è un'operazione revisionata con controlli di compatibilità dello schema di stato. I futuri
trigger cron, webhook ed eventi richiederanno cursori durevoli, deduplicazione,
policy di mancata esecuzione, comportamento per fusi orari/ora legale e gestione del sovraccarico prima del rilascio.

L'editor fornisce un elenco di passaggi accessibile da tastiera equivalente al canvas,
errori di connessione tipizzati, annulla/ripeti, diff leggibili ed evidenze per singolo passaggio.
I grafi di grandi dimensioni caricano i dettagli su richiesta. Inizialmente il mobile ispeziona e controlla
le run; uno schermo piccolo non è costretto a riprodurre un canvas desktop.

Il [design del runtime di automazione](./workflow-runtime.md) specifica la semantica dei dati e
del controllo, i contratti dei connettori, la pianificazione, il debug e gli scenari di accettazione
comparativi per questa rappresentazione condivisa.

## La federazione degli agenti segue l'autorità umana {#agent-federation}

Ogni attività ha un referente umano responsabile o un service principal gestito esplicitamente. Un agente può creare una sotto-attività solo nell'ambito di una concessione delegabile. La sotto-attività riceve l'intersezione tra l'autorità attuale del genitore, i criteri di progetto, le destinazioni consentite, l'ambito di esecuzione, la scadenza e il budget residuo. La delega non può aumentare i permessi, azzerare i budget né occultare la discendenza.

Ogni dominio di attendibilità convalida la propria ammissione. I messaggi firmati vincolano mittente, destinatario, ID di attività/esecuzione, digest del payload, nonce e scadenza. L'annuncio delle capacità di un nodo remoto descrive la compatibilità; non costituisce un'autorizzazione di accesso. I nodi registrati fissano l'identità e mantengono la protezione contro il replay. Il comportamento in caso di revoca e partizione di rete è esplicito: le nuove mutazioni richiedono un'autorità attuale accettabile; gli effetti già ammessi richiedono un contenimento delimitato.

La concorrenza è gestita per singolo workspace, stack o altra risorsa interessata. I progetti indipendenti procedono in parallelo. Due agenti non possono promuovere contemporaneamente revisioni in conflitto dello stesso progetto. I lock devono essere ordinati in modo coerente usando un'operazione compare-and-set al commit; la contesa in coda deve essere visibile. Un progetto bloccato non deve trattenere un lock di rilascio sull'intera flotta.

MCP espone gli strumenti, [ACP](https://agentclientprotocol.com/get-started/introduction) adatta gli agenti di coding e [A2A](https://a2a-protocol.org/latest/specification/) può fornire l'interoperabilità esterna delle attività. Tutti terminano presso un adattatore consapevole delle policy. La comunicazione interna rimane Netron. I token dei provider, le sessioni di trasporto e le capacità Omnitron sono credenziali distinte; nessuna viene inoltrata come sostituta di un'altra.

## La privacy appartiene a ogni edge {#privacy-on-each-edge}

Codice sorgente, log, screenshot, contesto del modello e artefatti generati riportano un proprietario, una classificazione e le destinazioni consentite. La stessa policy si applica a chiamate ai modelli, delega agli agenti, caricamento di artefatti, anteprime ed esportazioni per il supporto. I riepiloghi derivati mantengono le restrizioni della sorgente, a meno che un'operazione autorizzata di oscuramento o declassificazione non stabilisca una nuova forma consentita.

I modelli locali e l'inferenza in hosting privato sono target di prima classe. Un modello cloud è una scelta deliberata di traffico in uscita che mostra provider, endpoint e ambito dei contenuti. Il fallimento di un modello locale non esporta mai silenziosamente la propria attività verso un provider cloud. L'output del modello non è attendibile nemmeno quando l'inferenza è locale.

I worker degli agenti ricevono un workspace delimitato e strumenti mediati da un broker, non il socket Unix del demone, il socket Docker, la directory home dell'host o l'archivio delle credenziali ereditato. L'accesso shell senza restrizioni come account del controller aggira i permessi logici di progetto. Negate i mount dell'host e il traffico in uscita non dichiarato nell'ambiente reale del worker; testate i percorsi di fuga tramite link simbolici, processi figli e rete. Il supporto per l'isolamento a livello di sistema operativo e container deve essere segnalato per ciascuna piattaforma.

## Web, desktop e mobile {#clients-and-devices}

Condividete schemi di protocollo, sincronizzazione, stato di dominio normalizzato, ID dei comandi e semantica degli errori. Assegnate a ogni ambiente un unico responsabile della connessione con tentativi delimitati e ripristino tramite replay/snapshot. I client mostrano separatamente lo stato della connessione e l'aggiornamento dei dati. Il cambio di ambiente non ripiega mai silenziosamente su un altro nodo.

Web e desktop utilizzano Prism/MUI. Un renderer mobile nativo deve condividere i token e i contratti di interazione di Prism utilizzando controlli nativi della piattaforma; i componenti DOM di MUI non sono componenti React Native. Estraete il comportamento condiviso prima di creare un renderer separato. Valutate la shell desktop in base a requisiti misurati di avvio, memoria, aggiornamento e sandbox invece di sceglierla per motivi di branding.

Le esecuzioni lato server sopravvivono alla chiusura o alla sospensione del client. I client offline possono leggere lo stato in cache etichettato e modificare bozze. I comandi distruttivi non vengono accodati silenziosamente per un'esecuzione successiva. L'approvazione da un telefono riconvalida sul server l'esatto digest del piano, la revisione di destinazione, l'autorità del chiamante e la scadenza.

Le notifiche contengono un riferimento opaco all'evento, non codice sorgente né segreti. Il push nativo tramite APNs/FCM introduce servizi della piattaforma ed esposizione dei metadati; rendetelo opzionale e descrivete quel confine. I deployment privati possono utilizzare sottoscrizioni in foreground o una rotta di notifica privata configurata esplicitamente.

**Gestire un dispositivo mobile** è distinto dall'**utilizzare un client mobile**. La registrazione e un manifest delle capacità del dispositivo definiscono le operazioni consentite. Rispettate i permessi del sistema operativo e il consenso; le API di iOS, Android, desktop e dispositivi gestiti non offrono un controllo identico. Le operazioni non supportate dal dispositivo restano non disponibili.

## Velocità tramite riutilizzo delle evidenze {#speed-through-evidence-reuse}

Le evidenze di qualificazione sono riutilizzabili solo per l'artefatto esatto, la chiusura delle dipendenze, la versione del verificatore e l'ambiente di esecuzione pertinente che hanno testato. Memorizzate tali identità insieme al risultato e invalidate solo il sottografo delle dipendenze interessato. Un albero di lavoro mutabile non è mai intercambiabile con un artefatto sigillato. I controlli sull'autorità attuale del target, sulla release selezionata e sugli effetti irreversibili rimangono aggiornati all'ammissione.

Compilate una volta sola; trasferite artefatti indirizzati per contenuto; riutilizzate le chiusure installate verificate; evitate scansioni ripetute e copie delle dipendenze. Pianificate le attività di backup in base all'effettiva mutazione dei dati e al punto di ripristino richiesto. Mantenete la relativa policy di freschezza e coerenza; non disabilitate i backup per raggiungere un obiettivo di latenza. Preparate il candidato in staging prima di qualsiasi interruzione del servizio.

Profilo di benchmark proposto: un controller locale, dieci progetti indipendenti, 100 esecuzioni in attesa, dieci worker attivi, 10.000 record di operazione conservati, SSD locale e percorsi LAN/WAN misurati separatamente. Obiettivi iniziali, non garanzie attuali:

| Misurazione | Obiettivo di accettazione |
| --- | --- |
| `--help` / `--version` locale in cache | p95 inferiore a 100 ms; nessuna scansione del controller o dell'albero dei pacchetti |
| Ammissione di un'operazione locale preparata | p95 inferiore a 250 ms, escluso l'input umano esplicitamente richiesto |
| Risposta dell'interfaccia all'input locale | p95 inferiore a 100 ms; l'elaborazione degli stream non deve bloccare l'interazione |
| Riconnessione e verifica dell'aggiornamento su LAN | p95 inferiore a 2 s con dimensioni limitate degli snapshot |
| Interferenza tra progetti indipendenti | Un'esecuzione bloccata non introduce alcuna serializzazione globale per ammissioni non correlate |
| Piccola release qualificata, dal candidato installato all'accettazione sul nodo | Obiettivo 1–5 minuti, con tempi separati per backup, trasferimento e riavvio |

Riportate misurazioni a freddo e a caldo, dimensioni dei payload, hardware, fallimenti e timeout. Non escludete le esecuzioni non riuscite né spostate il lavoro prerequisito al di fuori del percorso cronometrato per fabbricare un miglioramento.

## Regole di guasto e compatibilità {#failure-and-compatibility}

| Situazione | Comportamento richiesto |
| --- | --- |
| Il worker scompare prima della presa in carico | Un altro worker idoneo può prendere in carico l'intento invariato |
| Il worker scompare dopo il dispacciamento | Isolate il suo lease (fencing); riconciliate l'ID stabile dell'effetto prima di un nuovo dispacciamento |
| Il controller non riesce a effettuare il commit dell'ammissione | Nessun effetto può avviarsi da quella richiesta priva di commit |
| Il database diventa non disponibile durante il lavoro | Non ammettete nuove mutazioni; conservate gli esiti osservati per la riconciliazione senza fabbricare un successo |
| Un nodo è partizionato | Delimitate il lavoro già ammesso; non trasferite lo stesso effetto non idempotente a un altro nodo senza aver isolato il destinatario originale |
| Il client o il modello si disconnette | Il lavoro gestito dal server e il relativo budget proseguono secondo la policy; la riconnessione del trasporto non crea una nuova attività |
| Due revisioni competono per un workspace | Eseguite un compare-and-set su una revisione; l'altra riceve un conflitto con un nuovo requisito di revisione |
| Modifiche al runtime o allo schema | Verificate i contratti supportati e le migrazioni prima dell'attivazione; conservate artefatti di ripristino compatibili |
| L'oracle cambia durante un'esecuzione | Mantenete i criteri fissati dell'esecuzione; una nuova policy di accettazione richiede una nuova valutazione esplicita |
| Una callback non può essere ripresa in sicurezza | Contrassegnate il suo effetto come non confermato o interrotto e usate la riconciliazione dichiarata; non rieseguite codice arbitrario |

I gate di fault injection devono coprire ogni confine tra intento durevole, dispacciamento, effetto esterno e commit della ricevuta. Eseguiteli contro il ricevitore e il worker reali, includendo risposte ritardate o riordinate e messaggi duplicati. Anche i test di isolamento tra progetti, annullamento, revoca e budget devono essere eseguiti in condizioni di concorrenza. Un superamento basato solo su mock non è sufficiente.

## Ordine di implementazione e gate di rilascio {#implementation-order}

1. **Fondamenta operative condivise:** qualificare il ciclo di vita MCP e l'identità ristretta, centralizzare schemi e ricevute, aggiungere la riconciliazione durevole degli effetti e la pianificazione delimitata. I test di fault injection precedono l'accesso in scrittura degli agenti.
2. **Studio di progetto:** ispezione di progetti esistenti e un template per nuovi progetti; adattatore per modelli locali/privati; modifica isolata, anteprima e accettazione indipendente. Usate l'[harness di verifica](./agent-harness.md) come contratto di esecuzione.
3. **Automazione visuale:** esporre lo stesso grafo portabile Xec tramite Prism; CLI e canvas producono revisioni canoniche e risultati identici.
4. **Federazione:** aggiungere test di ammissione del destinatario, prenotazione del budget, revoca e riconnessione tra nodi Omnitron indipendenti. Nessun agente remoto privo di restrizioni.
5. **Client:** prima stato condiviso web/desktop, poi ispezione, decisioni e notifiche su mobile nativo; il controllo del dispositivo viene rilasciato per ogni capacità validata.

Ogni fase fornisce un percorso verticale completo dotato di diagnostica e ripristino. Non pubblicate pulsanti incompleti né nascondete un contratto server mancante dietro un controllo solo lato client. Le operazioni applicative esistenti restano disponibili mentre queste capacità vengono sviluppate.

## Idee da dimostrare, non slogan da distribuire {#ideas-to-prove}

- **Revisione per conseguenze:** mostrare le risorse interessate, le destinazioni dei dati, i tempi di inattività e gli effetti irreversibili prima di una modifica proposta. Confrontare tale modello con la ricevuta effettiva dell'operazione dopo l'esecuzione.
- **Ri-verifica selettiva:** mantenere un grafo delle dipendenze dai requisiti agli artefatti e alle evidenze, in modo che un invariante modificato invalidi esattamente le prove che dipendevano da esso. Testare l'invalidatore con archi intenzionalmente omessi.
- **Evidenze portabili con contenuti privati:** un altro nodo può verificare l'identità dell'artefatto e la provenienza dell'accettazione senza ricevere codice sorgente o log grezzi. L'accesso al corpo dell'evidenza è una concessione separata; le firme provano la provenienza, non la veridicità dell'affermazione di un verificatore malevolo.
- **Autonomia guadagnata entro un confine:** valutazioni ripetute andate a buon fine possono raccomandare un playbook più ristretto e preapprovato. Ciò non concede mai nuova autorità, non modifica l'oracle né aumenta un budget autonomamente.

Queste sono combinazioni proposte di tecniche consolidate. Il loro valore deve essere misurato rispetto a un'implementazione più semplice; novità e superiorità universale non vengono date per scontate.
