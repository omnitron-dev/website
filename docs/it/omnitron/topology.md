---
id: "it/omnitron/topology"
slug: "/it/docs/omnitron/topology"
title: "Area di lavoro Topology"
description: "Ispeziona i posizionamenti fisici e le connessioni configurate, esamina le modifiche al target e mantieni l'intento del target separato dall'esecuzione a runtime."
locale: "it"
canonicalId: "omnitron/topology"
canonicalSha256: "fcadca3a64a353dd"
---

# Area di lavoro Topology {#topology-workspace}

Usa **Topology** per rispondere a tre domande: cosa è dichiarato, dove è in esecuzione
e quali evidenze supportano ciascuna connessione. Usa **Workspace** per progettare ed
esaminare un posizionamento target per un progetto e uno stack.

:::note{title="Confine di esecuzione"}
L'area di lavoro salva l'intento del target. **Accept target** e `omnitron topology apply`
non modificano la configurazione eseguibile del progetto, non avviano né arrestano
applicazioni, non migrano dati e non influiscono sull'auto-resume. Il deploy ordinario
dello stack continua a utilizzare gli stack configurati del progetto. Un target non è
una migrazione a runtime approvata.

La sostituzione automatica dei nodi, lo scheduling del parco macchine consapevole delle
risorse e il failover del database sono specificati nel [design del control plane resiliente](./resilient-control-plane.md).
Non vengono abilitati salvando un target.
:::

## Leggere la mappa dell'infrastruttura {#read-the-infrastructure-map}

La mappa globale combina l'inventario effettivo di processi/container di questo daemon
con le osservazioni degli stack remoti tra i progetti registrati. La selezione di un
progetto o di uno stack restringe tale vista. Le schede delle repliche hanno un'identità
di nodo fisico: due nodi che eseguono la stessa applicazione rimangono posizionamenti separati.

| Evidenza | Significato |
| --- | --- |
| Osservazione del processo | Il daemon proprietario ha risposto con questo processo e il suo stato |
| Osservazione del container | Il runtime proprietario ha restituito lo stato e la salute di questo container |
| Endpoint configurato | La configurazione di avvio dell'applicazione indica questa destinazione |
| Dipendenza dichiarata | L'applicazione dichiara una dipendenza di avvio |
| Osservazione sconosciuta | Impossibile leggere questa sorgente; l'assenza o il guasto non sono stati dimostrati |

Le connessioni derivate dalla configurazione non attestano traffico attivo. Un endpoint
di loopback si connette solo a un servizio sullo stesso nodo fisico. Un endpoint ambiguo
non viene associato arbitrariamente al primo database corrispondente. Un container arrestato
non è sano solo perché il suo ultimo controllo di integrità ha avuto esito positivo.

Le osservazioni remote conservano gli errori per singolo nodo e gli orari di osservazione.
Una replica irraggiungibile non cancella una replica sana, non diventa un inventario vuoto
né conta come un'applicazione arrestata confermata. I riepiloghi logici delle applicazioni
possono risultare degradati mentre l'ispettore del nodo spiega quale posizionamento non è
stato possibile leggere.

Il trascinamento del grafo modifica esclusivamente il layout della vista. La ricerca,
la vista a grafo/elenco, l'ispettore delle connessioni e la [navigazione da tastiera](./console.md#topology)
restano disponibili senza modificare l'intento di deploy.

## Isolamento dei servizi applicativi {#application-service-isolation}

La topologia dei processi è il grafo RPC locale all'interno di un singolo avvio applicativo.
Ciascuna applicazione che dichiara `topology.expose` o `topology.access` riceve il proprio
contesto Netron nativo e un listener Unix privato, di proprietà del process owner residente.
Il namespace di gestione del backend è separato.

Due progetti, stack o istanze possono esporre lo stesso nome e la stessa versione di servizio
senza condividere un provider. Ad esempio, `sample/dev/quotes` e `sample/test/quotes`
possono entrambi esporre `CollectorWorker`; ciascun consumer risolve il worker della propria
applicazione tramite `createToken('topology:CollectorWorker')`. Non è necessaria alcuna
ridenominazione del servizio o configurazione aggiuntiva di namespace.

All'interno di una stessa applicazione, ogni coppia nome/versione di servizio ha un unico
provider dichiarato. Un secondo provider costituisce un errore di avvio; Omnitron non
sostituisce mai silenziosamente un altro provider. I proxy di pool mantengono il bilanciamento
del carico del PM, mentre i proxy singleton risolvono il processo figlio corrente dopo un
riavvio senza sostituire le definizioni dei servizi dei consumer.

Gli stessi controlli di discovery limitati si applicano ai pool e ai singoli processi.
Un'applicazione rimane in stato `starting` finché i suoi processi figli dichiarati non sono
stati avviati e la pubblicazione dei provider non è stata completata; un figlio pronto da
solo non può annunciare online un'applicazione non ancora completata. Servizi chiamabili
mancanti, metadati non validi ed errori RPC mantengono i nomi dell'applicazione e del
provider nell'errore di avvio. L'ispezione da CLI e i dettagli dell'applicazione nella
Console leggono lo stesso errore registrato. Un avvio fallito rilascia le risorse di quel
lancio; una pulizia incompleta rimane sotto la responsabilità del proprietario e può essere
ritentata invece di essere segnalata come un arresto riuscito.

L'arresto o la ricompilazione di un'applicazione chiude soltanto il suo listener e i suoi
provider. Il passaggio di consegne del backend preserva questi contesti mantenuti
dall'owner. Gli SDK delle applicazioni sigillate esistenti continuano a utilizzare il proprio
contratto di bootstrap e l'API `topology.access`. Un owner precedente deve essere aggiornato
per ottenere questo isolamento; la funzionalità viene segnalata come `applicationTopology@1`
e l'aggiornamento di un owner richiede un riavvio pianificato dell'applicazione.

Le connessioni intenzionali verso i servizi pubblici di un'altra applicazione utilizzano
un endpoint Netron esplicito. Una semplice ricerca di fratelli non esegue mai il fallback
su un'altra applicazione o sul socket di gestione. Le directory Unix usano i permessi `0700`
e i socket `0600`; questo separa i namespace di routing, mentre gli account del sistema
operativo e i container garantiscono l'isolamento tra carichi di lavoro non reciprocamente
attendibili.

## Copertura delle dichiarazioni {#declaration-coverage}

Apri **Declarations** per il progetto selezionato per aggiornare i metadati di bootstrap
utilizzati dalla mappa. Questa azione amministrativa legge ciascun bootstrap univoco in un
processo separato e salva le sue dichiarazioni `requires` e `omnitronConfig` nello store
SQLite del daemon. Non invoca hook del ciclo di vita dell'applicazione né avvia uno stack.
Gli import possono eseguire codice attendibile del progetto: l'aggiornamento è un'operazione
esplicita dell'amministratore, mentre le normali letture in sola visualizzazione non
importano mai codice di bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
omnitron --json project topology sample --stack prod
```

La finestra di lettura è limitata a 30 secondi per bootstrap e 90 secondi per l'intero
progetto. Una dichiarazione fallita o non letta mantiene il proprio snapshot precedente e
un avviso di copertura visibile; la CLI termina con un codice diverso da zero in caso di
risultati parziali. Aggiorna dopo aver ricompilato le applicazioni o modificato le relative
dipendenze. Un timeout HTTP non equivale a un annullamento: ricarica la mappa per
ispezionare la copertura salvata prima di riprovare.

Espandi **declarations available** sotto la barra degli strumenti per esaminare l'origine
e l'orario di acquisizione di ogni applicazione. Il grafo JSON e `topology show` espongono
la stessa copertura:

| Origine | Significato |
| --- | --- |
| `entry` | Nessun bootstrap; le dipendenze provengono dall'entry configurata dell'applicazione |
| `launch` | Dichiarazione acquisita dall'execution owner durante il caricamento di questa applicazione |
| `snapshot` | Dichiarazione resa persistente da un aggiornamento esplicito o dalla preparazione dello stack |
| `memory` | Metadati di compatibilità disponibili solo in una cache/checkpoint di un processo precedente |
| `missing` | Dichiarazioni di bootstrap non disponibili; la sola configurazione esplicita è insufficiente per una copertura completa |

Un nuovo owner trasporta le dichiarazioni di avvio attraverso i passaggi di consegne del
backend. Anche gli snapshot resi persistenti sopravvivono a un riavvio a freddo del backend.
Il grafo segnala un file di bootstrap acquisito che è stato modificato o risulta mancante
senza eseguirlo. Il relativo hash copre il file di bootstrap sorgente/compilato selezionato,
**non l'intero albero delle dipendenze importate**. Uno snapshot non è un watcher continuo
del codice né una prova di connessioni attive. Errori, origine e orario di acquisizione
restano visibili invece di trasformare una dipendenza sconosciuta in una assente. I record
delle dichiarazioni private restano nello store del daemon; le risposte per i visualizzatori
contengono identità di endpoint sanitizzate, evidenze delle dipendenze e copertura, mai
valori d'ambiente o credenziali.

## Progettare un target {#design-a-target}

1. Seleziona un progetto e uno stack, quindi apri **Workspace**.
2. In **Placement**, scegli le applicazioni abilitate del progetto e assegnale ai nodi
   registrati del parco macchine. Un target locale non ha nodi remoti; un target remoto
   ne ha uno; un target cluster ne ha uno o più.
3. Ispeziona **Connections**. I runtime dei servizi provengono dalle stesse regole di
   normalizzazione dell'infrastruttura e di binding utilizzate per il provisioning. Lo stato
   stateful sconosciuto resta non verificato; il diagramma non concede l'autorizzazione per
   spostare un database.
4. Seleziona **Save draft** o premi Ctrl/Command+S. Il salvataggio è protetto contro
   modifiche simultanee provenienti da un'altra sessione della Console o della CLI.
5. Seleziona **Review plan** per esaminare aggiunte, rimozioni, metadati dei nodi
   prima/dopo e problemi bloccanti. Un piano è vincolato alla configurazione corrente e
   alla revisione della bozza e scade dopo dieci minuti.
6. **Accept target** memorizza esattamente quell'ID di piano. Lascia invariate la
   configurazione di deploy e di riavvio. Esporta il target portabile con **Export JSON**.

Visualizzatori e operatori possono ispezionare l'area di lavoro. Le relative modifiche
richiedono attualmente il ruolo di amministratore. Il server applica lo stesso controllo
sia per la Console sia per la CLI. Definizioni delle applicazioni, valori d'ambiente e
credenziali SSH non vengono inclusi nel documento portabile né nella configurazione dello
stack visibile ai visualizzatori.

In caso di modifica simultanea o di configurazione del progetto cambiata, ricarica il target
salvato oppure scegli **Rebase edits**. Rebase carica la base più recente preservando
localmente le tue modifiche; salva ed esamina nuovamente il piano. Non unisce né applica
mai silenziosamente un piano in conflitto. La chiusura di un editor con modifiche non
salvate chiede conferma prima di scartare le modifiche locali. Le finestre strette
utilizzano una finestra di dialogo a tutta altezza con il contenuto racchiuso all'interno
della propria area di scorrimento.

## Parità con la CLI {#cli-parity}

| Comando | Risultato |
| --- | --- |
| `omnitron topology refresh` | Acquisizione esplicita delle dichiarazioni da parte dell'amministratore senza riavvio del carico di lavoro |
| `omnitron topology show` | Target configurato, target accettato e lacune di osservazione |
| `omnitron topology export` | Documento JSON portabile |
| `omnitron topology draft` | Salvataggio della bozza protetto da revisione |
| `omnitron topology plan` | Validazione e piano di revisione con scadenza |
| `omnitron topology apply` | Accetta un ID di piano target esplicito; nessuna esecuzione a runtime |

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

Il comando normale `topology export` scrive direttamente un documento portabile. Con
`--json`, l'envelope standard della CLI contiene tale documento in `data`; estrailo prima
dell'importazione.

L'area di lavoro JSON contiene `configured`, `desired`, `draft`, `plans`, `observed`, le
evidenze di servizi/dipendenze e le scelte dei nodi registrati. `configured` è la
configurazione eseguibile corrente del progetto. `desired` è il target accettato, oppure
il posizionamento configurato quando nessuno è stato accettato. Usa questa distinzione
nell'automazione.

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

I nomi devono identificare applicazioni abilitate. Campi sconosciuti, credenziali
incorporate nel documento, nodi/app duplicati, applicazioni non assegnate e dipendenze non
valide vengono rifiutati. Un `dependsOn` di avvio resta locale: non può trasformarsi in
una condizione di readiness cross-host semplicemente collocando il relativo target altrove.
Il campo `port` del nodo indica la porta RPC del daemon, non una porta del database, di
Redis o del gateway.

## Durabilità e limiti {#durability-and-limits}

Le bozze, i target accettati e il corrispondente record di accettazione utilizzano lo store
SQLite locale del daemon. Il confronto delle revisioni e l'accettazione condividono una
transazione immediata con durabilità FULL WAL. Si tratta di durabilità locale, non di
consenso multi-controller o di una garanzia contro la perdita della macchina e del
relativo disco. Esegui il backup dello stato del daemon come parte del ripristino del
control plane.

La finestra dei piani recenti contiene venti piani. Ripetere un piano accettato ancora
conservato restituisce il risultato precedente; un ID di piano rimosso dalla finestra viene
rifiutato e mai rieseguito. Un piano obsoleto, scaduto o non valido e non accettato non
può modificare il target. L'audit PostgreSQL è un registro aggiuntivo ricercabile; non
costituisce la fonte autoritativa per stabilire se l'accettazione locale sia stata
confermata.

L'esecutore attuale supporta sottoinsiemi di applicazioni per singolo nodo tramite la
configurazione esistente dello stack. Un elenco esplicito `nodes[].apps` ha la precedenza
sulle etichette di ruolo; un elenco vuoto non assegna alcun processo applicativo. Quando
omesso, i nodi del cluster con ruolo `database` o `cache` mantengono il loro comportamento
predefinito solo infrastruttura; gli altri posizionamenti mantengono il comportamento
predefinito per tutte le applicazioni. Il planner, l'observer e l'executor condividono
queste regole. Le dichiarazioni di infrastruttura continuano a essere sottoposte a
provisioning per ciascun nodo dichiarato. Questo **non** equivale a un posizionamento
selettivo dei servizi, alla replica di database esistenti o allo spostamento automatico dei
relativi volumi.

Cambiare l'etichetta di ruolo di un nodo non crea un cluster di database. Sostituire un
host in un target non autorizza ad assumere l'identità di writer. Tali operazioni richiedono
i contratti di risorse, esecuzione, fencing e ripristino dei dati definiti nel design del
control plane.
