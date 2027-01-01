---
id: "it/omnitron/flows"
slug: "/it/docs/omnitron/flows"
title: "Flussi di eventi"
description: "Osserva un host, modella le decisioni e invia una notifica, un'attività di manutenzione revisionata o un incarico per un membro di Studio."
locale: "it"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# Flussi di eventi {#event-flows}

Un flusso trasforma un'osservazione in una decisione sul controller che possiede lo spazio di lavoro. Un amministratore può disegnarlo in **Flussi**. Un responsabile di Studio può proporre lo stesso grafo in una stanza del team. Entrambi si aprono nello stesso editor, con lo stesso catalogo di componenti, lo stesso validatore e la stessa anteprima con eventi di esempio.

:::info{title="Anteprima interattiva"}
Prova il monitor del disco qui sotto con un evento di esempio prima di attivare un flusso su un host.
:::

Il punto di ingresso pubblico `@omnitron-dev/omnitron/flows` espone i tipi di grafo, la validazione, il registro e il valutatore di anteprima utilizzati dall'editor. Un'anteprima calcola i nodi visitati e gli effetti proposti. L'attivazione autorizza il controller a eseguirli. [Indice delle API](../reference/api-index.mdx)

## Creare un monitor dello spazio su disco {#disk-space}

Inizia dal modello per lo spazio su disco. Scegli un volume sul controller, imposta l'intervallo e inserisci una soglia inferiore e una soglia di ripristino più alta. Gli output predefiniti registrano una notifica locale quando lo spazio scarseggia e un'altra al ripristino.

L'esempio registrato qui sotto entra nello stato di spazio insufficiente sotto i 10 GiB e si ripristina a 12 GiB. Scorri tra le osservazioni per vedere quando è prevista un'azione. I campioni sono stati valutati dal motore dei flussi di Omnitron.

<DiskFlowTrace hydrate="visible" locale="it" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Scegli la sorgente, inserisci un evento di esempio e ispeziona le connessioni evidenziate. L'anteprima elenca i dati e gli effetti che raggiungerebbero ciascuna destinazione. Salva la bozza, verifica lo spazio di lavoro di destinazione e attiva la revisione approvata. Il controller registra le osservazioni e gli invii successivi nella propria cronologia locale. Un operatore di progetto può visualizzare l'anteprima della proposta di un team e usare **Invia per la revisione dell'amministratore** per condividerne la definizione con gli amministratori di questo controller. Il progetto e lo stack determinano dove appare la bozza e quali azioni può indirizzare. L'operatore riceve una ricevuta per quella revisione. La stanza privata, le conversazioni con i provider e i connettori restano con il team. Un amministratore apre la bozza inviata nello spazio di lavoro di destinazione e la esamina prima dell'attivazione.

## Scegliere un'azione {#actions}

| Componente | Risultato |
| --- | --- |
| Notifica locale | Registra una notifica visibile all'operatore nello spazio di lavoro del flusso. |
| Assegna un'attività di Studio | Invia l'assegnazione configurata allo specifico team e membro. La consegna identifica il turno risultante. |
| Richiedi revisione della pipeline | Prepara la revisione della pipeline selezionata affinché un amministratore possa ispezionarla. |
| Esegui pipeline di rilascio approvata | Avvia la pipeline di manutenzione del progetto fissata utilizzando passaggi di rilascio locali vincolati. Le letture del disco e i messaggi in ingresso non diventano mai parametri di comando. |

Per automatizzare la pulizia, pubblica e qualifica prima un'attività di manutenzione del progetto che sappia quali dati possiede. Associa la relativa pipeline di rilascio locale e la revisione al ramo basso. Un secondo segnale durante lo stesso intervallo di spazio insufficiente mantiene aperto l'incidente. La pulizia successiva diventa idonea dopo il ripristino e un nuovo calo. Un amministratore può mettere in pausa il flusso e ispezionare le singole consegne. [Esecuzione e ripristino delle pipeline](./automation.md)

## Connettere una sorgente di eventi {#sources}

Una sorgente manuale accetta un input di test. Una sorgente di eventi in ingresso seleziona un tipo di evento. I client Netron autenticati inviano un evento a una specifica attivazione e il controller può osservare in tempo reale gli eventi del ciclo di vita dello stack nel proprio spazio di lavoro. Un controller offline perde le trasmissioni locali. La contropressione prima dell'ammissione viene segnalata dal controller. La sorgente disco legge i byte disponibili del filesystem con l'account del sistema operativo del controller.

Un evento identifica il proprio nodo sorgente, il tipo e i valori con nome. Usa **Seleziona campi** per limitare i dati che raggiungono un output. I rami possono agire in modo indipendente. Il controller conferma insieme l'evento elaborato, la condizione e gli ID di consegna. La ripetizione dello stesso evento inviato restituisce la ricevuta originale. La modifica del suo contenuto sotto la stessa identità genera un conflitto.

## Monitorare una mesh da un unico controller {#mesh}

Scegli **Nodo registrato** come sorgente disco. Seleziona il nodo dal registro della flotta e il punto di montaggio esatto segnalato dal relativo demone. La revisione vincola l'identificatore del nodo, l'endpoint di gestione e la chiave host SSH approvata. Una lettura recente e autenticata porta nel grafo l'ID del nodo, il punto di montaggio e i byte disponibili. Il controller che ha attivato il flusso possiede le sue soglie, le notifiche e le ricevute di consegna.

Un peer disconnesso, un punto di montaggio mancante o una chiave host modificata appare come errore della sorgente. Lo stato precedente della soglia rimane attivo fino all'arrivo di un campione valido. La sostituzione della registrazione o la modifica della sua identità attendibile richiede una nuova revisione. Più flussi sullo stesso controller condividono uno snapshot del peer durante un passaggio di campionamento. Sui peer Linux, `mesh.disk@1` misura `/` tramite `OmnitronInfra.inspectHostServices` fissato (verificando `/etc/os-release` ancorato al mount `/`) e legge i mount non root tramite il leggero `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })`.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Apri **Eventi recenti** su un flusso salvato per vedere **Campionamento interrotto** e **Campionamento ripreso**. La prima osservazione fallita apre un'interruzione. Fallimenti ripetuti mantengono aperta quell'interruzione. Quando un controller si riavvia dopo aver saltato un intervallo, la cronologia identifica anche la scadenza mancata. La misurazione valida successiva guida la decisione. I valori storici all'interno di un'interruzione sono sconosciuti.

Posiziona un monitor del disco e la relativa pipeline di pulizia qualificata sul controller del volume stesso quando la pulizia deve proseguire anche durante una partizione di rete. Per la supervisione centralizzata, seleziona il peer registrato come sorgente e mantieni le notifiche sul controller dell'operatore. Il deployment e il ripristino della flotta dispongono di proprie ricevute specifiche per il target. Ogni stanza di Studio e ogni registro dei flussi ha un unico controller proprietario. [Architettura dei nodi e della flotta](./architecture.md)

Per consentire a un secondo controller di possedere un flusso di notifica manuale, inviagli una bozza inattiva per la revisione locale. L'amministratore di destinazione sceglie se attivarla. [Inviare un flusso a un altro controller](./studio.md#peer-flow-review)

## Estendere un controller {#components}

Ogni componente dichiara la propria versione, i campi e le porte di output. Gli sviluppatori possono installare un pacchetto di componenti JSON vincolato in `$OMNITRON_HOME/flow-components.json` (di proprietà dell'account del demone senza permessi di scrittura per gruppo o altri utenti; fino a `64` componenti) e caricarlo all'avvio del controller:

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

Componi le trasformazioni dei campi integrate e una decisione finale facoltativa. Il componente risultante appare nell'editor per gli utenti e nel catalogo MCP del responsabile. La sua impronta contribuisce alla revisione del flusso esaminata.

Ad esempio, il componente **Riserva disco** qui sopra seleziona `freeBytes` e applica una soglia con valori di soglia minima e di ripristino definiti dall'operatore. Espone le stesse porte **basso** e **ripristinato** in ogni progetto. Un pacchetto malformato produce una diagnostica mentre i componenti integrati restano disponibili. Il registro versionato è disponibile anche per host personalizzati tramite `@omnitron-dev/omnitron/flows`.

Su RPC, `OmnitronFlows` espone `submitProposal({ project, threadId, proposalId })` per consegnare le proposte di Studio agli amministratori del progetto, `list` con paginazione a cursore e `markNotificationsRead` (con `inboxFor` su `notifications`) per sincronizzare le ricevute di lettura per singolo utente insieme a `OmnitronAlerts`. Quando si esegue il rollback di un controller a una release sigillata precedente, assicurati prima che i trasferimenti dei flussi attivi e i record più recenti del registro siano compatibili con il runtime di destinazione. [Lavorare con un team di Studio](./studio.md#team-room)

## API programmatica per i flussi — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Valida, compila e visualizza in anteprima i flussi offline senza avviare un demone usando
`@omnitron-dev/omnitron/flows` (i grafi supportano fino a `maxFlowNodes` = `64`
nodi aciclici e `128` archi):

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
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Valida la struttura, il limite dei nodi (`maxFlowNodes = 64`), l'aciclicità e gli schemi dei campi per singolo componente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Compila una volta un indice di adiacenza oppure esegue un'anteprima singola restituendo `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Valida l'identità dell'evento e i limiti dei dati scalari (max 32 chiavi, 16 KiB) e verifica i tipi di eventi riservati del demone (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registra componenti personalizzati versionati (`name@version`) e ispeziona i descrittori di nodo disponibili (`FlowNodeDescriptor`) |
