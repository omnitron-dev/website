---
id: "it/omnitron/flows"
slug: "/it/docs/omnitron/flows"
title: "Flussi di eventi"
description: "Osserva un host, modella le decisioni e invia una notifica, un'attività di manutenzione revisionata o un compito per un membro di Studio."
locale: "it"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# Flussi di eventi {#event-flows}

Un flusso trasforma un'osservazione in una decisione sul controller proprietario del workspace. Un amministratore può disegnarlo in **Flows**. Un lead di Studio può proporre lo stesso grafo in una stanza del team. Entrambi si aprono nello stesso editor, con lo stesso catalogo di componenti, lo stesso validatore e l'anteprima degli eventi di esempio.

:::info{title="Disponibilità"}
Omnitron 0.4.15 include l'editor e il runtime del controller. Prova il monitor del disco qui sotto con un evento di esempio prima di attivarlo su un host.
:::

L'entry point pubblico `@omnitron-dev/omnitron/flows` espone i tipi di grafo, la validazione, il registro e il valutatore di anteprima utilizzati dall'editor. Un'anteprima calcola i nodi visitati e gli effetti proposti. L'attivazione autorizza il controller a consegnarli. [Indice delle API](../reference/api-index.mdx)

## Creare un monitor per lo spazio su disco {#disk-space}

Inizia dal modello per lo spazio su disco. Scegli un volume sul controller, imposta l'intervallo e inserisci una soglia inferiore e una soglia di ripristino più alta. Gli output predefiniti registrano una notifica locale quando lo spazio scarseggia e un'altra al momento del ripristino.

L'esempio registrato qui sotto entra nello stato di spazio insufficiente sotto i 10 GiB e si ripristina a 12 GiB. Scorri le osservazioni per vedere quando è prevista un'azione. I campioni sono stati valutati dal motore di flussi di Omnitron.

<DiskFlowTrace hydrate="visible" locale="it" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Scegli la sorgente, inserisci un evento di esempio e ispeziona le connessioni evidenziate. L'anteprima elenca i dati e gli effetti che raggiungerebbero ciascuna destinazione. Salva la bozza, verifica il workspace di destinazione e attiva la relativa revisione esaminata. Il controller registra le osservazioni e le consegne successive nella propria cronologia locale. Un operatore di progetto può visualizzare l'anteprima di una proposta del team e usare **Invia per la revisione dell'amministratore** per condividerne la definizione con gli amministratori di questo controller. Il progetto e lo stack determinano dove appare la bozza e su quali azioni può agire. L'operatore riceve una ricevuta per quella revisione. La stanza privata, le conversazioni con i provider e i connettori restano al team. Un amministratore apre la bozza inviata nel workspace di destinazione e la esamina prima dell'attivazione.

## Scegliere un'azione {#actions}

| Componente | Risultato |
| --- | --- |
| Notifica locale | Registra una notifica visibile all'operatore nel workspace del flusso. |
| Assegna un'attività di Studio | Invia l'assegnazione configurata al team e al membro specificati. La consegna identifica il turno risultante. |
| Richiedi revisione della pipeline | Prepara la revisione della pipeline selezionata affinché un amministratore la ispezioni. |
| Esegui pipeline di rilascio approvata | Avvia la pipeline di manutenzione del progetto fissata utilizzando passaggi di rilascio locali delimitati. Le letture del disco e i messaggi in ingresso non diventano mai parametri di comando. |

Per automatizzare la pulizia, pubblica e qualifica prima un'attività di manutenzione del progetto che sappia quali dati possiede. Associa la sua pipeline di rilascio locale e la relativa revisione al ramo inferiore. Un secondo segnale durante lo stesso intervallo di spazio insufficiente mantiene aperto l'incidente. La pulizia successiva diventa idonea dopo il ripristino e un nuovo calo. Un amministratore può mettere in pausa il flusso e ispezionare le singole consegne. [Esecuzione e ripristino della pipeline](./automation.md)

## Collegare una sorgente di eventi {#sources}

Una sorgente manuale accetta un input di test. Una sorgente di eventi in ingresso seleziona un tipo di evento. I client Netron autenticati inviano un evento a una specifica attivazione e il controller può osservare in tempo reale gli eventi del ciclo di vita dello stack nel proprio workspace. Un controller offline perde i broadcast locali. La contropressione prima dell'ammissione viene segnalata dal controller. La sorgente disco legge i byte disponibili del filesystem utilizzando l'account del sistema operativo del controller.

Un evento identifica il proprio nodo sorgente, il tipo e i valori nominali. Usa **Seleziona campi** per limitare i dati che raggiungono un output. I rami possono agire in modo indipendente. Il controller effettua il commit congiunto degli ID dell'evento elaborato, della condizione e della consegna. La ripetizione dello stesso evento inviato restituisce la ricevuta originale. La modifica del suo contenuto mantenendo la stessa identità genera un conflitto.

## Monitorare una mesh da un singolo controller {#mesh}

Scegli **Nodo registrato** come sorgente disco. Seleziona il nodo dal registro della flotta e il punto di mount esatto segnalato dal suo demone. La revisione associa l'identificativo del nodo, l'endpoint di gestione e la chiave host SSH approvata. Una lettura recente e autenticata porta nel grafo l'ID del nodo, il punto di mount e i byte disponibili. Il controller che ha attivato il flusso possiede le relative soglie, notifiche e ricevute di consegna.

Un peer disconnesso, un punto di mount mancante o una chiave host modificata appare come un errore della sorgente. Lo stato precedente della soglia rimane invariato finché non arriva un campione valido. La sostituzione della registrazione o la modifica della relativa identità attendibile richiede una nuova revisione. Più flussi sullo stesso controller condividono uno snapshot del peer durante un ciclo di campionamento.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Apri **Eventi recenti** su un flusso salvato per visualizzare **Campionamento interrotto** e **Campionamento ripreso**. La prima osservazione non riuscita apre un'interruzione. Fallimenti ripetuti mantengono aperta tale interruzione. Quando un controller si riavvia dopo aver saltato un intervallo, la cronologia identifica anche la scadenza mancata. La misurazione valida successiva guida la decisione. I valori storici all'interno di un'interruzione sono sconosciuti.

Posiziona un monitor del disco e la relativa pipeline di pulizia qualificata sul controller proprietario del volume quando la pulizia deve continuare anche durante una partizione di rete. Per una supervisione centralizzata, seleziona il peer registrato come sorgente e mantieni le notifiche sul controller dell'operatore. Il deployment e il ripristino della flotta dispongono di ricevute specifiche per ciascun target. Ogni stanza di Studio e ogni registro dei flussi ha un unico controller proprietario. [Architettura dei nodi e della flotta](./architecture.md)

Per consentire a un secondo controller di possedere un flusso di notifica manuale, inviagli una bozza inattiva per la revisione locale. L'amministratore di destinazione sceglie se attivarla. [Invia un flusso a un altro controller](./studio.md#peer-flow-review)

## Estendere un controller {#components}

Ogni componente dichiara la propria versione, i campi e le porte di output. Gli sviluppatori possono installare un pacchetto di componenti JSON delimitato in `$OMNITRON_HOME/flow-components.json` e caricarlo all'avvio del controller. Componi le trasformazioni di campo integrate e una decisione finale opzionale. Il componente risultante appare nell'editor visuale e nel catalogo MCP del lead. La sua impronta contribuisce alla revisione del flusso esaminata.

Ad esempio, un componente **Riserva disco** può selezionare `freeBytes` e applicare una soglia con valori minimo e di ripristino definiti dall'operatore. Espone le stesse porte **low** e **recovered** in ogni progetto. Un pacchetto malformato produce una diagnostica mentre i componenti integrati rimangono disponibili. Il registro versionato è disponibile anche per gli host personalizzati tramite `@omnitron-dev/omnitron/flows`. [Lavora con un team di Studio](./studio.md#team-room)
