---
id: "it/omnitron/flows"
slug: "/it/docs/omnitron/flows"
title: "Flussi di eventi"
description: "Osserva un host, modella le decisioni e invia una notifica, un'attività di manutenzione revisionata o un lavoro per un membro di Studio."
locale: "it"
canonicalId: "omnitron/flows"
canonicalSha256: "25a9a6b25f3f7b9b"
---

# Flussi di eventi {#event-flows}

Un flusso trasforma un'osservazione in una decisione sul controller che detiene il workspace. Un amministratore può disegnarlo in **Flows**. Un lead di Studio può proporre lo stesso grafo in una stanza del team. Entrambi si aprono nello stesso editor, con lo stesso catalogo di componenti, lo stesso validatore e la stessa anteprima con eventi di esempio.

:::info{title="Anteprima interattiva"}
Prova il monitor del disco qui sotto con un evento di esempio prima di attivare un flusso su un host.
:::

L'entry point pubblico `@omnitron-dev/omnitron/flows` espone i tipi del grafo, la validazione, il registro e il valutatore di anteprima utilizzati dall'editor. Un'anteprima calcola i nodi visitati e gli effetti proposti. L'attivazione autorizza il controller a consegnarli. [Indice API](../reference/api-index.mdx)

## Creare un monitor per lo spazio su disco {#disk-space}

Inizia dal modello per lo spazio su disco. Scegli un volume sul controller, imposta l'intervallo e inserisci una soglia minima e una soglia di ripristino più alta. Gli output predefiniti registrano una notifica locale quando lo spazio scarseggia e un'altra al momento del ripristino.

L'esempio registrato qui sotto entra nello stato di spazio insufficiente sotto i 10 GiB e si ripristina a 12 GiB. Scorri le osservazioni per vedere quando è prevista un'azione. I campioni sono stati valutati dal motore di flussi di Omnitron.

<DiskFlowTrace hydrate="visible" locale="it" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Scegli la sorgente, inserisci un evento di esempio e ispeziona le connessioni evidenziate. L'anteprima elenca i dati e gli effetti che raggiungerebbero ciascuna destinazione. Salva la bozza, verifica il workspace di destinazione e attivane la revisione esaminata. Il controller registra le osservazioni e le consegne successive nella propria cronologia locale. Un operatore di progetto può visualizzare l'anteprima di una proposta del team e usare **Invia per la revisione dell'amministratore** per condividerne la definizione con gli amministratori di questo controller. Il progetto e lo stack determinano dove appare la bozza e quali azioni può indirizzare. L'operatore riceve una ricevuta per quella revisione. La stanza privata, le conversazioni con i provider e i connettori restano con il team. Un amministratore apre la bozza inviata nel workspace di destinazione e la esamina prima dell'attivazione.

## Scegliere un'azione {#actions}

| Componente | Risultato |
| --- | --- |
| Notifica locale | Registra una notifica visibile all'operatore nel workspace del flusso. |
| Assegna un'attività Studio | Invia l'assegnazione configurata al team e al membro specifici. La consegna identifica il turno risultante. |
| Richiedi revisione della pipeline | Prepara la revisione della pipeline selezionata per l'ispezione da parte di un amministratore. |
| Esegui pipeline di rilascio approvata | Avvia la pipeline di manutenzione del progetto fissata utilizzando passaggi di rilascio locali delimitati. Le letture del disco e i messaggi in ingresso non diventano mai parametri di comando. |

Per automatizzare la pulizia, pubblica e qualifica prima un'attività di manutenzione del progetto che sappia quali dati possiede. Collega la sua pipeline di rilascio locale e la relativa revisione al ramo low. Un secondo segnale durante lo stesso intervallo di spazio insufficiente mantiene aperto l'incidente. La pulizia successiva diventa eseguibile solo dopo il ripristino e un nuovo calo. Un amministratore può mettere in pausa il flusso e ispezionare le singole consegne. [Esecuzione e ripristino delle pipeline](./automation.md)

## Collegare una sorgente di eventi {#sources}

Una sorgente manuale accetta un input di test. Una sorgente di eventi in ingresso seleziona un tipo di evento. I client Netron autenticati inviano un evento a una specifica attivazione e il controller può osservare gli eventi live del ciclo di vita dello stack nel proprio workspace. Un controller offline perde i broadcast locali. La backpressure prima dell'ammissione viene segnalata dal controller. La sorgente disco legge i byte disponibili del filesystem con l'account del sistema operativo del controller.

Un evento identifica il proprio nodo sorgente, il tipo e i valori con nome. Usa **Seleziona campi** per limitare i dati che raggiungono un output. I rami possono agire in modo indipendente. Il controller esegue il commit congiunto dell'evento elaborato, della condizione e degli ID di consegna. Ripetere lo stesso evento inviato restituisce la ricevuta originale. Modificarne il contenuto mantenendo la stessa identità genera un conflitto.

## Monitorare una mesh da un singolo controller {#mesh}

Scegli **Nodo registrato** come sorgente disco. Seleziona il nodo dal registro della flotta e il punto di mount esatto segnalato dal suo daemon. La revisione vincola l'identificativo del nodo, l'endpoint di gestione e la chiave host SSH approvata. Una lettura aggiornata e autenticata trasporta nel grafo l'ID del nodo, il punto di mount e i byte disponibili. Il controller che ha attivato il flusso detiene le sue soglie, le notifiche e le ricevute di consegna.

Un peer disconnesso, un mount mancante o una chiave host modificata viene mostrato come errore della sorgente. Lo stato precedente della soglia rimane invariato fino all'arrivo di un campione valido. Sostituire la registrazione o modificarne l'identità attendibile richiede una nuova revisione. Più flussi sullo stesso controller condividono uno snapshot del peer durante un ciclo di campionamento.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Apri **Eventi recenti** su un flusso salvato per visualizzare **Campionamento interrotto** e **Campionamento ripreso**. La prima osservazione fallita apre una lacuna. I fallimenti ripetuti mantengono aperta quella lacuna. Quando un controller si riavvia dopo aver saltato un intervallo, la cronologia identifica anche la scadenza mancata. La misurazione valida successiva guida la decisione. I valori storici all'interno di una lacuna sono sconosciuti.

Posiziona un monitor del disco e la relativa pipeline di pulizia qualificata sul controller del volume stesso quando la pulizia deve continuare anche durante una partizione di rete. Per la supervisione centralizzata, seleziona il peer registrato come sorgente e mantieni le notifiche sul controller dell'operatore. Il deployment e il ripristino della flotta hanno ciascuno le proprie ricevute specifiche per target. Ogni stanza di Studio e ogni registro del flusso ha un unico controller proprietario. [Architettura dei nodi e della flotta](./architecture.md)

Per consentire a un secondo controller di gestire un flusso di notifica manuale, inviagli una bozza inattiva per la revisione locale. L'amministratore di destinazione sceglie se attivarla. [Inviare un flusso a un altro controller](./studio.md#peer-flow-review)

## Estendere un controller {#components}

Ogni componente dichiara la propria versione, i campi e le porte di output. Gli sviluppatori possono installare un pacchetto JSON delimitato di componenti in `$OMNITRON_HOME/flow-components.json` (di proprietà dell'account del daemon senza permessi di scrittura per gruppo o altri utenti; fino a `64` componenti) e caricarlo all'avvio del controller:

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

Componi le trasformazioni di campo integrate e una decisione finale opzionale. Il componente risultante appare nell'editor visuale e nel catalogo MCP del lead. La sua impronta contribuisce alla revisione esaminata del flusso.

Ad esempio, il componente **Riserva disco** qui sopra seleziona `freeBytes` e applica una soglia con valori minimo e di ripristino definiti dall'operatore. Espone le stesse porte **low** e **recovered** in ogni progetto. Un pacchetto malformato produce una diagnostica mentre i componenti integrati restano disponibili. Il registro versionato è inoltre disponibile agli host personalizzati tramite `@omnitron-dev/omnitron/flows`.

Tramite RPC, `OmnitronFlows` espone `submitProposal({ project, threadId, proposalId })` per consegnare le proposte di Studio agli amministratori di progetto, `list` con paginazione a cursore e `markNotificationsRead` (con `inboxFor` su `notifications`) per sincronizzare le conferme di lettura per singolo utente insieme a `OmnitronAlerts`. Quando si esegue il rollback di un controller a una release sigillata precedente, assicurarsi prima che i trasferimenti di flussi attivi e i record più recenti del journal siano compatibili con il runtime di destinazione. [Lavorare con un team di Studio](./studio.md#team-room)

## API programmatica dei flussi — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Valida, compila e visualizza in anteprima i flussi offline senza avviare un daemon utilizzando `@omnitron-dev/omnitron/flows` (i grafi supportano fino a `maxFlowNodes` = `64` nodi aciclici e `128` archi):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Export | Ruolo |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Costruisce il monitor disco standard a quattro nodi (`host.disk@1` → `logic.threshold@1` → due rami `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Valida la struttura, il limite di nodi (`maxFlowNodes = 64`), l'aciclicità e gli schemi dei campi per singolo componente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Compila un indice di adiacenza una volta sola o esegue un'anteprima singola restituendo `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Valida i limiti dell'identità dell'evento e dei dati scalari (massimo 32 chiavi, 16 KiB) e controlla i tipi di evento riservati del daemon (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registrano componenti personalizzati versionati (`name@version`) e ispezionano i descrittori di nodo disponibili (`FlowNodeDescriptor`) |
