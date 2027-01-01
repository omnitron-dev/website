---
id: "it/omnitron/topology"
slug: "/it/docs/omnitron/topology"
title: "Area di lavoro della topologia"
description: "Ispeziona i posizionamenti fisici e le connessioni configurate, esamina le modifiche al target e mantieni l'intento del target separato dall'esecuzione a runtime."
locale: "it"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# Area di lavoro della topologia {#topology-workspace}

Usa **Topologia** per rispondere a tre domande: cosa è dichiarato, dove è in esecuzione e quali evidenze supportano ciascuna connessione. Usa **Area di lavoro** per progettare ed esaminare un posizionamento target per un progetto e uno stack.

:::note{title="Confine di esecuzione"}
L'area di lavoro salva l'intento del target. **Accetta target** e `omnitron topology apply` non modificano la configurazione eseguibile del progetto, non avviano né arrestano applicazioni, non migrano dati e non influiscono sul ripristino automatico. Il deployment ordinario dello stack continua a utilizzare gli stack configurati del progetto. Un target non è una migrazione runtime ammessa.

La sostituzione automatica dei nodi, lo scheduling della flotta basato sulle risorse e il failover del database sono specificati nel [design del control-plane resiliente](./resilient-control-plane.md). Non vengono abilitati salvando un target.
:::

## Leggere la mappa dell'infrastruttura {#read-the-infrastructure-map}

La mappa globale combina l'inventario effettivo di processi/container di questo demone con le osservazioni degli stack remoti tra i progetti registrati. La selezione di un progetto o di uno stack restringe tale vista. Le schede delle repliche hanno un'identità fisica del nodo: due nodi che eseguono la stessa applicazione rimangono posizionamenti separati.

| Evidenza | Significato |
| --- | --- |
| Osservazione processo | Il demone proprietario ha risposto con questo processo e il relativo stato |
| Osservazione container | Il runtime proprietario ha restituito lo stato e l'integrità di questo container |
| Endpoint configurato | La configurazione di avvio dell'applicazione nomina questa destinazione |
| Dipendenza dichiarata | L'applicazione dichiara una dipendenza di avvio |
| Osservazione sconosciuta | Non è stato possibile leggere questa sorgente; l'assenza o il guasto non sono stati dimostrati |

Le connessioni derivate dalla configurazione non attestano traffico attivo. Un endpoint di loopback si connette solo a un servizio sullo stesso nodo fisico. Un endpoint ambiguo non viene associato arbitrariamente al primo database corrispondente. Un container arrestato non è integro solo perché il suo ultimo controllo di integrità ha avuto esito positivo.

Le osservazioni remote conservano gli errori per singolo nodo e i tempi di osservazione. Una replica irraggiungibile non cancella una replica integra, non diventa un inventario vuoto né conta come applicazione arrestata confermata. I riepiloghi logici dell'applicazione possono risultare degradati mentre l'ispettore del nodo spiega quale posizionamento non è stato possibile leggere.

Il trascinamento del grafo modifica solo il layout della vista. La ricerca, la vista grafo/elenco, l'ispettore delle connessioni e la [navigazione da tastiera](./console.md#topology) restano disponibili senza modificare l'intento di deployment.

## Isolamento dei servizi applicativi {#application-service-isolation}

La topologia dei processi è il grafo RPC locale all'interno di un singolo avvio dell'applicazione. Ciascuna applicazione che dichiara `topology.expose` o `topology.access` riceve il proprio contesto nativo Netron e un listener Unix privato, di proprietà del proprietario del processo residente. Il namespace di gestione del backend è separato.

Due progetti, stack o istanze possono esporre lo stesso nome e la stessa versione di servizio senza condividere un provider. Ad esempio, `sample/dev/quotes` e `sample/test/quotes` possono entrambi esporre `CollectorWorker`; ciascun consumer risolve il worker della propria applicazione tramite `createToken('topology:CollectorWorker')`. Non è necessaria alcuna ridenominazione del servizio né configurazione aggiuntiva del namespace.

All'interno di una stessa applicazione, ogni nome/versione di servizio ha un solo provider dichiarato. Un secondo provider costituisce un errore di avvio; Omnitron non sostituisce mai silenziosamente un altro provider. I proxy del pool mantengono il bilanciamento del carico del PM e i proxy singleton risolvono il processo figlio corrente dopo un riavvio senza sostituire le definizioni dei servizi dei consumer.

Gli stessi controlli di discovery limitati si applicano ai pool e ai processi singoli. Un'applicazione rimane in stato `starting` finché i suoi processi figli dichiarati non sono stati avviati e la pubblicazione dei provider non è stata completata; un figlio pronto da solo non può annunciare online un'applicazione non ancora completata. Servizi chiamabili mancanti, metadati non validi ed errori RPC conservano i nomi dell'applicazione e del provider nell'errore di avvio. L'ispezione da CLI e i dettagli dell'applicazione nella Console leggono lo stesso errore registrato. Un avvio fallito rilascia le risorse di tale lancio; una pulizia incompleta rimane di proprietà e ripetibile anziché essere segnalata come arresto riuscito.

L'arresto o la ricostruzione di un'applicazione chiude soltanto il suo listener e i suoi provider. Il passaggio di consegne del backend preserva questi contesti mantenuti dal proprietario. Gli SDK applicativi sigillati esistenti continuano a utilizzare il proprio contratto di bootstrap e l'API `topology.access`. Un proprietario precedente deve essere aggiornato per ottenere questo isolamento; la capacità viene segnalata come `applicationTopology@1` e un aggiornamento del proprietario richiede un riavvio pianificato dell'applicazione.

Le connessioni intenzionali verso i servizi pubblici di un'altra applicazione utilizzano un endpoint Netron esplicito. Una semplice ricerca tra fratelli non ricade mai su un'altra applicazione o sul socket di gestione. Le directory Unix utilizzano `0700` e i socket `0600`; ciò separa i namespace di routing, mentre gli account del sistema operativo e i container forniscono isolamento tra carichi di lavoro reciprocamente non attendibili.

## Copertura delle dichiarazioni {#declaration-coverage}

Apri **Dichiarazioni** per il progetto selezionato per aggiornare i metadati di bootstrap utilizzati dalla mappa. Questa azione amministrativa legge ciascun bootstrap univoco in un processo separato e registra le sue dichiarazioni `requires` e `omnitronConfig` nello store SQLite del demone. Non invoca gli hook del ciclo di vita dell'applicazione né avvia uno stack. Gli import possono eseguire codice di progetto attendibile: l'aggiornamento è un'operazione esplicita dell'amministratore, mentre le normali letture dei visualizzatori non importano mai codice di bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

La finestra di lettura è limitata a 30 secondi per bootstrap e a 90 secondi per l'intero progetto. Una dichiarazione fallita o non letta mantiene lo snapshot precedente e un avviso di copertura visibile; la CLI esce con codice diverso da zero per risultati parziali. Aggiorna dopo aver ricostruito le applicazioni o modificato le relative dipendenze. Un timeout HTTP non equivale a un annullamento: ricarica la mappa per ispezionare la copertura registrata prima di riprovare.

Espandi **dichiarazioni disponibili** sotto la barra degli strumenti per ispezionare la sorgente e l'ora di acquisizione di ciascuna applicazione. Il grafo JSON e `topology show` espongono la stessa copertura:

| Sorgente | Significato |
| --- | --- |
| `entry` | Nessun bootstrap; le dipendenze provengono dall'entry configurato dell'applicazione |
| `launch` | Dichiarazione acquisita dal proprietario dell'esecuzione durante il caricamento di questa applicazione |
| `snapshot` | Dichiarazione persistita da un aggiornamento esplicito o dalla preparazione dello stack |
| `memory` | Metadati di compatibilità disponibili solo in una cache o checkpoint di un processo precedente |
| `missing` | Dichiarazioni di bootstrap non disponibili; la sola configurazione esplicita è insufficiente per una copertura completa |

Un nuovo proprietario trasporta le dichiarazioni di avvio attraverso i passaggi di consegne del backend. Anche gli snapshot persistiti sopravvivono a un riavvio a freddo del backend. Il grafo segnala un file di bootstrap acquisito modificato o mancante senza eseguirlo. Il suo hash copre il file di bootstrap sorgente o compilato selezionato, **non l'intero albero delle dipendenze importate**. Uno snapshot non è un watcher continuo del codice né una prova di connessioni attive. Errore, sorgente e ora di acquisizione restano visibili anziché trasformare una dipendenza sconosciuta in una assente. I record di dichiarazione privati restano nello store del demone; le risposte per i visualizzatori contengono identità di endpoint sanitizzate, evidenze delle dipendenze e copertura, mai valori d'ambiente o credenziali.

## Progettare un target {#design-a-target}

1. Seleziona un progetto e uno stack, quindi apri **Area di lavoro**.
2. In **Posizionamento**, scegli le applicazioni abilitate del progetto e assegnale ai nodi della flotta registrati (`availableNodes[].draining` contrassegna i nodi sottoposti a blocco di posizionamento della flotta). Quando lo stack dichiara `capacity`, il pannello **Capacità delle repliche** confronta le repliche configurate, pronte e pianificate rispetto al budget di traffico e offre **Aggiungi repliche alla bozza** per i nodi idonei. Un target locale non ha nodi remoti; un target remoto ne ha uno; un target cluster ne ha uno o più.
3. Ispeziona **Connessioni**. I runtime dei servizi provengono dalle stesse regole di normalizzazione e binding dell'infrastruttura usate per il provisioning. Lo stato di stateful non noto rimane non verificato; il diagramma non concede l'autorizzazione a ricollocare un database.
4. **Salva bozza** o premi Ctrl/Comando+S. Il salvataggio è protetto contro modifiche concorrenti da un'altra sessione Console o CLI.
5. **Esamina piano** per ispezionare aggiunte, rimozioni, metadati dei nodi prima/dopo e problemi bloccanti. Un piano è vincolato alla configurazione corrente e alla revisione della bozza e scade dopo dieci minuti.
6. **Accetta target** memorizza esattamente quell'ID piano. Lascia invariata la configurazione di deployment e di riavvio. Esporta il target portabile con **Esporta JSON**.

Visualizzatori e operatori possono ispezionare l'area di lavoro. Le sue modifiche richiedono attualmente il ruolo di amministratore. Il server applica lo stesso controllo sia per la Console che per la CLI. Le definizioni delle applicazioni, i valori d'ambiente e le credenziali SSH non viaggiano nel documento portabile né nella configurazione dello stack visibile al visualizzatore.

In caso di modifica concorrente o configurazione del progetto cambiata, ricarica il target salvato oppure scegli **Esegui rebase delle modifiche**. Il rebase carica la base più recente preservando localmente le tue modifiche; salva ed esamina di nuovo. Non unisce né applica silenziosamente un piano in conflitto. La chiusura di un editor con modifiche non salvate chiede conferma prima di scartarle. Le finestre strette utilizzano una finestra di dialogo a tutta altezza con il contenuto racchiuso all'interno della propria area di scorrimento.

## Parità della CLI {#cli-parity}

| Comando | Risultato |
| --- | --- |
| `omnitron topology refresh` | Acquisizione amministrativa esplicita delle dichiarazioni senza riavvio del carico di lavoro (passa `--release <id>` con uno stack esatto per ispezionare una release locale preparata) |
| `omnitron topology capacity` | Confronta la policy `capacity` dichiarata dallo stack con le repliche configurate/pronte/pianificate (passa `--draft` per preparare l'aggiunta delle repliche idonee) |
| `omnitron topology show` | Target configurato, target accettato e lacune di osservazione |
| `omnitron topology export` | Documento JSON portabile |
| `omnitron topology draft` | Salvataggio della bozza protetto da revisione |
| `omnitron topology plan` | Validazione e piano di revisione con scadenza |
| `omnitron topology apply` | Accetta un ID piano target esplicito; nessuna esecuzione a runtime |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

Il comando normale `topology export` scrive direttamente un documento portabile. Con `--json`, l'envelope CLI standard contiene tale documento in `data`; estrailo prima dell'importazione.

L'area di lavoro JSON contiene `configured`, `desired`, `draft`, `plans`, `observed`, il campo opzionale `capacity` (`CapacityReport`), le evidenze di servizio/dipendenza e le scelte dei nodi registrati (`availableNodes[]`, incluso `draining`). `configured` è la configurazione eseguibile corrente del progetto. `desired` è il target accettato, oppure il posizionamento configurato quando non ne è stato accettato alcuno. Usa questa distinzione nell'automazione.

Il documento v1 portabile è volutamente essenziale:

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

I nomi devono identificare applicazioni abilitate. Campi sconosciuti, credenziali incorporate nel documento, nodi/app duplicati, applicazioni non assegnate e dipendenze non valide vengono rifiutati. Una dipendenza di avvio `dependsOn` rimane locale: non può diventare prontezza cross-host semplicemente collocando il suo target altrove. La `port` del nodo è la porta RPC del demone, non una porta di database, Redis o gateway.

## Durabilità e limiti {#durability-and-limits}

Le bozze, i target accettati e il corrispondente record di accettazione utilizzano lo store SQLite locale del daemon. Il confronto delle revisioni e l'accettazione condividono una transazione immediata con durabilità FULL WAL. Si tratta di durabilità locale, non di consenso multi-controller né di una garanzia contro la perdita della macchina e del relativo disco. Esegui il backup dello stato del daemon come parte del ripristino del control plane.

La finestra dei piani recenti contiene venti piani. La ripetizione di un piano accettato ancora conservato restituisce il risultato precedente; l'ID di un piano rimosso dalla finestra viene rifiutato e mai rieseguito. Un piano non accettato obsoleto, scaduto o non valido non può modificare il target. L'audit su PostgreSQL è un registro ricercabile aggiuntivo; non costituisce la fonte autorevole per stabilire se l'accettazione locale abbia eseguito il commit.

L'executor attuale supporta sottoinsiemi di applicazioni per nodo attraverso la configurazione dello stack esistente. Una lista `nodes[].apps` esplicita ha la precedenza sulle etichette di ruolo; una lista vuota non assegna alcun processo applicativo. Quando viene omessa, i nodi del cluster con ruolo `database` o `cache` mantengono il valore predefinito di sola infrastruttura; gli altri posizionamenti mantengono il valore predefinito che include tutte le applicazioni. Il planner, l'observer e l'executor condividono queste regole. Le dichiarazioni infrastrutturali vengono comunque sottoposte a provisioning per ciascun nodo dichiarato. Questo **non** costituisce posizionamento selettivo dei servizi, replica dei database esistenti o spostamento automatico dei relativi volumi.

La modifica dell'etichetta di ruolo di un nodo non crea un cluster di database. La sostituzione di un host in un target non autorizza l'acquisizione dell'identità di writer. Tali operazioni richiedono i contratti di risorsa, esecuzione, fencing e data recovery previsti nel design del control plane.
