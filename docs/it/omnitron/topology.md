---
id: "it/omnitron/topology"
slug: "/it/docs/omnitron/topology"
title: "Spazio di lavoro della topologia"
description: "Ispeziona i posizionamenti fisici e le connessioni configurate, esamina le modifiche al target e mantieni l'intento del target separato dall'esecuzione a runtime."
locale: "it"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# Spazio di lavoro della topologia {#topology-workspace}

Usa **Topologia** per rispondere a tre domande: cosa è dichiarato, dove è in esecuzione e quali evidenze supportano ciascuna connessione. Usa **Spazio di lavoro** per progettare ed esaminare un posizionamento target per un progetto e uno stack.

:::note{title="Confine di esecuzione"}
Lo spazio di lavoro salva l'intento del target. **Accetta target** e `omnitron topology apply` non modificano la configurazione eseguibile del progetto, non avviano né arrestano applicazioni, non migrano dati e non influiscono sulla ripresa automatica. Il deploy ordinario dello stack continua a utilizzare gli stack configurati del progetto. Un target non è una migrazione runtime ammessa.

La sostituzione automatica dei nodi, la pianificazione della flotta basata sulle risorse e il failover del database sono specificati nella [progettazione del control plane resiliente](./resilient-control-plane.md). Non vengono abilitati salvando un target.
:::

## Leggere la mappa dell'infrastruttura {#read-the-infrastructure-map}

La mappa globale combina l'inventario effettivo di processi e container di questo daemon con le osservazioni degli stack remoti nei progetti registrati. La selezione di un progetto o di uno stack restringe tale vista. Le schede delle repliche hanno un'identità fisica del nodo: due nodi che eseguono la stessa applicazione rimangono posizionamenti separati.

| Evidenza | Significato |
| --- | --- |
| Osservazione del processo | Il daemon proprietario ha risposto indicando questo processo e il suo stato |
| Osservazione del container | Il runtime proprietario ha restituito lo stato e l'integrità di questo container |
| Endpoint configurato | La configurazione di avvio dell'applicazione indica questa destinazione |
| Dipendenza dichiarata | L'applicazione dichiara una dipendenza di avvio |
| Osservazione sconosciuta | Non è stato possibile leggere questa sorgente; l'assenza o il guasto non sono stati dimostrati |

Le connessioni derivate dalla configurazione non attestano traffico attivo. Un endpoint loopback si connette solo a un servizio sullo stesso nodo fisico. Un endpoint ambiguo non viene associato arbitrariamente al primo database corrispondente. Un container arrestato non è integro solo perché il suo ultimo health check ha avuto successo.

Le osservazioni remote mantengono gli errori per singolo nodo e i tempi di osservazione. Una replica irraggiungibile non cancella una replica integra, non diventa un inventario vuoto e non conta come applicazione confermata come arrestata. I riepiloghi logici delle applicazioni possono risultare degradati mentre l'ispettore del nodo spiega quale posizionamento non è stato possibile leggere.

Il trascinamento del grafo modifica solo il layout della vista. La ricerca, la vista a grafo/elenco, l'ispettore delle connessioni e la [navigazione da tastiera](./console.md#topology) rimangono disponibili senza modificare l'intento di deploy.

## Isolamento dei servizi applicativi {#application-service-isolation}

La topologia di processo è il grafo RPC locale all'interno di un singolo avvio applicativo. Ciascuna applicazione che dichiara `topology.expose` o `topology.access` riceve il proprio contesto Netron nativo e un listener Unix privato, di proprietà del process owner residente. Il namespace di gestione del backend è separato.

Due progetti, stack o istanze possono esporre lo stesso nome e la stessa versione di servizio senza condividere un provider. Ad esempio, `sample/dev/quotes` e `sample/test/quotes` possono entrambi esporre `CollectorWorker`; ciascun consumer risolve il worker della propria applicazione tramite `createToken('topology:CollectorWorker')`. Non è necessaria alcuna rinomina del servizio né alcuna configurazione aggiuntiva di namespace.

All'interno di una singola applicazione, ogni coppia nome/versione di servizio ha un solo provider dichiarato. Un secondo provider costituisce un errore di avvio; Omnitron non sostituisce mai silenziosamente un altro provider. I proxy del pool mantengono il bilanciamento del carico del PM, mentre i proxy singleton risolvono il processo figlio corrente dopo un riavvio senza sostituire le definizioni di servizio dei consumer.

Gli stessi controlli di discovery limitati si applicano ai pool e ai singoli processi. Un'applicazione rimane in stato `starting` finché i suoi processi figli dichiarati non sono stati avviati e la pubblicazione dei provider non è completata; un singolo processo figlio pronto non può da solo annunciare online un'applicazione non ancora completata. Servizi richiamabili mancanti, metadati non validi ed errori RPC conservano i nomi dell'applicazione e del provider nell'errore di avvio. L'ispezione da CLI e i dettagli dell'applicazione nella Console leggono lo stesso errore registrato. Un avvio fallito rilascia le risorse di quel lancio; una pulizia incompleta rimane gestita dal proprietario e ritentabile anziché essere segnalata come arresto riuscito.

L'arresto o la ricompilazione di un'applicazione chiude solo il relativo listener e i relativi provider. L'handoff del backend preserva questi contesti mantenuti dal proprietario. Gli SDK applicativi sigillati esistenti continuano a utilizzare il proprio contratto di bootstrap e l'API `topology.access`. Un proprietario meno recente deve essere aggiornato per ottenere questo isolamento; la capacità viene segnalata come `applicationTopology@1` e l'aggiornamento del proprietario richiede un riavvio pianificato dell'applicazione.

Le connessioni intenzionali verso i servizi pubblici di un'altra applicazione utilizzano un endpoint Netron esplicito. Una ricerca sibling semplice non ricade mai su un'altra applicazione né sul socket di gestione. Le directory Unix usano permessi `0700` e i socket usano `0600`; questo separa i namespace di routing, mentre gli account del sistema operativo e i container forniscono l'isolamento tra workload reciprocamente non attendibili.

## Copertura delle dichiarazioni {#declaration-coverage}

Apri **Dichiarazioni** per il progetto selezionato per aggiornare i metadati di bootstrap utilizzati dalla mappa. Questa azione amministrativa legge ciascun bootstrap univoco in un processo separato e salva le relative dichiarazioni `requires` e `omnitronConfig` nello store SQLite del daemon. Non invoca hook del ciclo di vita dell'applicazione né avvia uno stack. Gli import possono eseguire codice attendibile del progetto: l'aggiornamento è un'operazione amministrativa esplicita, mentre le normali letture dei visualizzatori non importano mai codice di bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

La finestra di lettura è limitata a 30 secondi per bootstrap e a 90 secondi per l'intero progetto. Una dichiarazione non riuscita o illeggibile mantiene lo snapshot precedente e un avviso di copertura visibile; la CLI termina con codice diverso da zero per risultati parziali. Esegui l'aggiornamento dopo aver ricompilato le applicazioni o modificato le relative dipendenze. Un timeout HTTP non equivale a un annullamento: ricarica la mappa per ispezionare la copertura salvata prima di riprovare.

Espandi **dichiarazioni disponibili** sotto la barra degli strumenti per ispezionare la sorgente e l'ora di acquisizione di ciascuna applicazione. Il grafo JSON e `topology show` espongono la stessa copertura:

| Sorgente | Significato |
| --- | --- |
| `entry` | Nessun bootstrap; le dipendenze provengono dall'entry applicativo configurato |
| `launch` | Dichiarazione acquisita dal proprietario dell'esecuzione al caricamento di questa applicazione |
| `snapshot` | Dichiarazione persistita da un aggiornamento esplicito o dalla preparazione dello stack |
| `memory` | Metadati di compatibilità disponibili solo in una cache/checkpoint di un processo precedente |
| `missing` | Dichiarazioni di bootstrap non disponibili; la sola configurazione esplicita è insufficiente per una copertura completa |

Un nuovo proprietario trasferisce le dichiarazioni di avvio attraverso gli handoff del backend. Anche gli snapshot persistiti sopravvivono a un riavvio a freddo del backend. Il grafo segnala un file di bootstrap acquisito modificato o mancante senza eseguirlo. Il suo hash copre il file di bootstrap sorgente/compilato selezionato, **non l'intero albero delle dipendenze importate**. Uno snapshot non è un watcher continuo del codice né una prova di connessioni attive. Errore, sorgente e ora di acquisizione rimangono visibili anziché trasformare una dipendenza sconosciuta in una assente. I record delle dichiarazioni private restano nello store del daemon; le risposte per i visualizzatori contengono identità di endpoint sanitizzate, evidenze delle dipendenze e copertura, mai valori d'ambiente o credenziali.

## Progettare un target {#design-a-target}

1. Seleziona un progetto e uno stack, quindi apri **Spazio di lavoro**.
2. In **Posizionamento**, scegli le applicazioni abilitate del progetto e assegnale ai nodi registrati della flotta. Un target locale non ha nodi remoti; un target remoto ne ha uno; un target cluster ne ha uno o più.
3. Ispeziona **Connessioni**. I runtime dei servizi derivano dalle stesse regole di normalizzazione e binding dell'infrastruttura utilizzate per il provisioning. La natura stateful sconosciuta rimane non verificata; il diagramma non concede l'autorizzazione a ricollocare un database.
4. **Salva bozza** o premi Ctrl/Command+S. Il salvataggio è protetto da modifiche concorrenti provenienti da un'altra sessione della Console o della CLI.
5. **Esamina piano** per verificare aggiunte, rimozioni, metadati dei nodi prima/dopo e problemi bloccanti. Un piano è vincolato alla configurazione corrente e alla revisione della bozza e scade dopo dieci minuti.
6. **Accetta target** memorizza esattamente quell'ID del piano. Lascia invariate la configurazione di deploy e di riavvio. Esporta il target portabile con **Esporta JSON**.

I visualizzatori e gli operatori possono ispezionare lo spazio di lavoro. Le sue modifiche richiedono attualmente il ruolo di amministratore. Il server applica lo stesso controllo per Console e CLI. Definizioni applicative, valori d'ambiente e credenziali SSH non viaggiano nel documento portabile né nella configurazione dello stack esposta ai visualizzatori.

In caso di modifica concorrente o variazione della configurazione del progetto, ricarica il target salvato oppure scegli **Rebase delle modifiche**. Il rebase carica la base più recente preservando localmente le tue modifiche; salva ed esamina nuovamente. Non esegue mai un merge silenzioso né applica un piano in conflitto. La chiusura di un editor con modifiche non salvate chiede conferma prima di scartare le modifiche locali. Le finestre strette utilizzano una finestra di dialogo a tutta altezza con il contenuto racchiuso nella propria area di scorrimento.

## Parità CLI {#cli-parity}

| Comando | Risultato |
| --- | --- |
| `omnitron topology refresh` | Acquisizione amministrativa esplicita delle dichiarazioni senza riavvio del workload (passa `--release <id>` con uno stack esatto per ispezionare una release locale preparata) |
| `omnitron topology show` | Target configurato, target accettato e lacune di osservazione |
| `omnitron topology export` | Documento JSON portabile |
| `omnitron topology draft` | Salvataggio della bozza protetto da revisione |
| `omnitron topology plan` | Validazione e piano di revisione con scadenza |
| `omnitron topology apply` | Accettazione di un ID piano target esplicito; nessuna esecuzione a runtime |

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

Il comando normale `topology export` scrive direttamente un documento portabile. Con `--json`, l'envelope standard della CLI contiene quel documento in `data`; estrailo prima di importarlo.

Lo spazio di lavoro JSON contiene `configured`, `desired`, `draft`, `plans`, `observed`, evidenze di servizi/dipendenze e scelte dei nodi registrati. `configured` è la configurazione eseguibile corrente del progetto. `desired` è il target accettato, oppure il posizionamento configurato quando non ne è stato accettato nessuno. Usa questa distinzione nell'automazione.

Il documento portabile v1 è volutamente compatto:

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

I nomi devono identificare applicazioni abilitate. Campi sconosciuti, credenziali incorporate nel documento, nodi/app duplicati, applicazioni non assegnate e dipendenze non valide vengono rifiutati. Un `dependsOn` di avvio rimane locale: non può diventare una verifica di readiness cross-host semplicemente collocando il suo target altrove. La `port` del nodo è la porta RPC del daemon, non una porta di database, Redis o gateway.

## Durabilità e limiti {#durability-and-limits}

Le bozze, i target accettati e il corrispondente record di accettazione utilizzano lo store SQLite locale del daemon. Il confronto delle revisioni e l'accettazione condividono una transazione immediata con durabilità WAL FULL. Si tratta di durabilità locale, non di consenso multi-controller né di una garanzia contro la perdita della macchina e del relativo disco. Esegui il backup dello stato del daemon come parte del ripristino del control plane.

La finestra dei piani recenti contiene venti piani. La ripetizione di un piano accettato ancora conservato restituisce il risultato precedente; un ID piano espulso viene rifiutato e mai rieseguito. Un piano obsoleto, scaduto o non accettato e non valido non può modificare il target. L'audit PostgreSQL è un registro ricercabile aggiuntivo; non costituisce l'autorità per stabilire se l'accettazione locale sia stata confermata.

L'esecutore corrente supporta sottoinsiemi di applicazioni per singolo nodo tramite la configurazione di stack esistente. Un elenco esplicito `nodes[].apps` ha la precedenza sulle etichette di ruolo; un elenco vuoto non assegna alcun processo applicativo. Quando viene omesso, i nodi del cluster con ruolo `database` o `cache` mantengono il comportamento predefinito solo infrastruttura; gli altri posizionamenti mantengono il comportamento predefinito per tutte le applicazioni. Il planner, l'observer e l'esecutore condividono queste regole. Le dichiarazioni infrastrutturali vengono comunque sottoposte a provisioning per ogni nodo dichiarato. Questo **non** costituisce posizionamento selettivo dei servizi, replica di database esistenti o spostamento automatico dei relativi volumi.

La modifica dell'etichetta di ruolo di un nodo non crea un cluster di database. La sostituzione di un host in un target non autorizza ad assumere l'identità di un writer. Tali operazioni richiedono i contratti di risorsa, esecuzione, fencing e ripristino dei dati definiti nella progettazione del control plane.
