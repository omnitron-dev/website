---
id: "it/omnitron/flows"
slug: "/it/docs/omnitron/flows"
title: "Flussi di eventi"
description: "Osserva un host, modella le decisioni e invia una notifica, un'attività di manutenzione revisionata o un compito per un membro di Studio."
locale: "it"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# Flussi di eventi {#event-flows}

Un flusso trasforma un'osservazione in una decisione sul controller che possiede lo spazio di lavoro. Un amministratore può disegnarlo in **Flows**. Un lead di Studio può proporre lo stesso grafo in una stanza del team. Entrambi si aprono nello stesso editor, con lo stesso catalogo di componenti, validatore e anteprima su eventi di esempio.

:::info{title="Anteprima interattiva"}
Prova il monitor del disco qui sotto con un evento di esempio prima di attivare un flusso su un host.
:::

L'entry point pubblico `@omnitron-dev/omnitron/flows` espone i tipi del grafo, la validazione, il registro e il valutatore di anteprima usati dall'editor. Un'anteprima calcola i nodi visitati e gli effetti proposti. L'attivazione autorizza il controller a eseguirne la consegna. [Indice API](../reference/api-index.mdx)

## Creare un monitor dello spazio su disco {#disk-space}

Inizia dal modello per lo spazio su disco. Scegli un volume sul controller, imposta l'intervallo e inserisci una soglia minima e una soglia di ripristino più alta. Gli output predefiniti registrano una notifica locale quando lo spazio scarseggia e un'altra al ripristino.

L'esempio registrato qui sotto entra nello stato di soglia bassa sotto i 10 GiB e si ripristina a 12 GiB. Scorri le osservazioni per vedere quando è prevista un'azione. I campioni sono stati valutati dal motore di flussi di Omnitron.

<DiskFlowTrace hydrate="visible" locale="it" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Scegli l'origine, inserisci un evento di esempio e ispeziona le connessioni evidenziate. L'anteprima elenca i dati e gli effetti che raggiungerebbero ciascuna destinazione. Salva la bozza, verifica lo spazio di lavoro di destinazione e attiva la sua revisione approvata. Il controller registra le osservazioni e le consegne successive nella propria cronologia locale. Un operatore di progetto può visualizzare l'anteprima della proposta di un team e usare **Invia per la revisione dell'amministratore** per condividerne la definizione con gli amministratori di questo controller. Il progetto e lo stack determinano dove appare la bozza e quali azioni può indirizzare. L'operatore riceve una ricevuta per quella revisione. La stanza privata, le conversazioni con i provider e i connettori rimangono con il team. Un amministratore apre la bozza inviata nello spazio di lavoro di destinazione e la esamina prima dell'attivazione.

## Scegliere un'azione {#actions}

| Componente | Risultato |
| --- | --- |
| Notifica locale | Registra una notifica visibile all'operatore nello spazio di lavoro del flusso. |
| Assegna un'attività Studio | Invia l'assegnazione configurata al team e al membro specifici. La consegna identifica il turno risultante. |
| Richiedi revisione della pipeline | Prepara la revisione della pipeline selezionata affinché un amministratore possa esaminarla. |
| Esegui pipeline di rilascio approvata | Avvia la pipeline di manutenzione del progetto fissata utilizzando passaggi di rilascio locali delimitati. Le letture del disco e i messaggi in ingresso non diventano mai parametri di comando. |

Per automatizzare la pulizia, pubblica e qualifica prima un'attività di manutenzione del progetto che sappia quali dati gestisce. Associa la relativa pipeline di rilascio locale e la revisione al ramo di soglia bassa. Un secondo segnale durante lo stesso intervallo di spazio insufficiente mantiene aperto l'incidente. La pulizia successiva diventa eseguibile dopo il ripristino e un nuovo calo. Un amministratore può mettere in pausa il flusso e ispezionare le singole consegne. [Esecuzione e ripristino della pipeline](./automation.md)

## Collegare un'origine eventi {#sources}

Un'origine manuale accetta un input di test. Un'origine per eventi in ingresso seleziona un tipo di evento. I client Netron autenticati inviano un evento a una specifica attivazione e il controller può osservare in tempo reale gli eventi del ciclo di vita dello stack nel proprio spazio di lavoro. Un controller offline perde le trasmissioni locali. La contropressione prima dell'ammissione viene segnalata dal controller. L'origine disco legge i byte disponibili sul filesystem con l'account del sistema operativo del controller.

Un evento identifica il proprio nodo di origine, il tipo e i valori con nome. Usa **Seleziona campi** per limitare i dati che raggiungono un output. I rami possono agire in modo indipendente. Il controller esegue il commit congiunto dell'evento elaborato, della condizione e degli ID di consegna. Ripetere lo stesso evento inviato restituisce la ricevuta originale. Modificarne il contenuto mantenendo la stessa identità genera un conflitto.

## Monitorare una mesh da un singolo controller {#mesh}

Scegli **Nodo registrato** come origine disco. Seleziona il nodo dal registro della flotta e il punto di montaggio esatto segnalato dal suo demone. La revisione vincola l'identificativo del nodo, l'endpoint di gestione e la chiave host SSH approvata. Una lettura aggiornata e autenticata trasporta nel grafo l'ID del nodo, il punto di montaggio e i byte disponibili. Il controller che ha attivato il flusso possiede le relative soglie, notifiche e ricevute di consegna.

Un peer disconnesso, un punto di montaggio mancante o una chiave host modificata appare come un errore di origine. Lo stato precedente della soglia rimane invariato finché non arriva un campione valido. Sostituire la registrazione o modificarne l'identità fidata richiede una nuova revisione. Più flussi sullo stesso controller condividono uno snapshot del peer durante un passaggio di campionamento.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Apri **Eventi recenti** su un flusso salvato per vedere **Campionamento interrotto** e **Campionamento ripreso**. La prima osservazione non riuscita apre un'interruzione. Fallimenti ripetuti mantengono aperta tale interruzione. Quando un controller si riavvia dopo aver saltato un intervallo, la cronologia identifica anche la scadenza mancata. La misurazione valida successiva guida la decisione. I valori storici all'interno di un'interruzione sono sconosciuti.

Posiziona un monitor del disco e la relativa pipeline di pulizia qualificata sul controller proprietario del volume quando la pulizia deve proseguire anche durante una partizione di rete. Per una supervisione centralizzata, seleziona il peer registrato come origine e mantieni le notifiche sul controller dell'operatore. Il deployment della flotta e il ripristino dispongono di ricevute specifiche per ciascuna destinazione. Ogni stanza di Studio e ogni registro dei flussi ha un unico controller proprietario. [Architettura dei nodi e della flotta](./architecture.md)

Per consentire a un secondo controller di possedere un flusso di notifica manuale, inviagli una bozza inattiva per la revisione locale. L'amministratore di destinazione sceglie se attivarla. [Inviare un flusso a un altro controller](./studio.md#peer-flow-review)

## Estendere un controller {#components}

Ogni componente dichiara la propria versione, i campi e le porte di uscita. Gli sviluppatori possono installare un pacchetto di componenti JSON delimitato in `$OMNITRON_HOME/flow-components.json` e caricarlo all'avvio del controller. Componi le trasformazioni di campo integrate e una decisione finale opzionale. Il componente risultante appare nell'editor visuale e nel catalogo MCP del lead. La sua impronta contribuisce alla revisione del flusso esaminata.

Ad esempio, un componente **Riserva disco** può selezionare `freeBytes` e applicare una soglia con valori di limite minimo e di ripristino definiti dall'operatore. Espone le stesse porte **low** e **recovered** in ogni progetto. Un pacchetto malformato produce una diagnostica mentre i componenti integrati restano disponibili. Il registro versionato è disponibile anche per host personalizzati tramite `@omnitron-dev/omnitron/flows`. [Lavorare con un team Studio](./studio.md#team-room)

## API programmatica dei flussi — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Valida, compila e visualizza in anteprima i flussi offline senza avviare un demone utilizzando `@omnitron-dev/omnitron/flows` (i grafi supportano fino a `maxFlowNodes` = `64` nodi aciclici e `128` archi):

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Costruisce il monitor del disco standard a quattro nodi (`host.disk@1` → `logic.threshold@1` → due rami `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Valida la struttura, il limite di nodi (`maxFlowNodes = 64`), l'aciclicità e gli schemi dei campi per singolo componente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Compila un indice di adiacenza una sola volta oppure esegue un'anteprima one-shot restituendo `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Valida l'identità dell'evento e i limiti dei dati scalari (max 32 chiavi, 16 KiB) e verifica i tipi di eventi riservati del demone (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registra componenti personalizzati versionati (`name@version`) e ispeziona i descrittori di nodi disponibili (`FlowNodeDescriptor`) |
