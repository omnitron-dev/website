---
id: "it/omnitron/diagnostics"
slug: "/it/docs/omnitron/diagnostics"
title: "Diagnostica operativa"
description: "Interpreta un risultato diagnostico, tracciane le evidenze e verifica il ripristino dalla CLI o dalla Console."
locale: "it"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "c04f0109ec46f076"
---

# Diagnostica operativa {#operational-diagnostics}

Una diagnosi deve indicare cosa ha fallito, cosa è stato osservato e cosa può ripristinare il servizio. Omnitron utilizza lo stesso contratto per i risultati diagnostici nei comandi, nello stato di salute del runtime e negli adapter di notifica. L'acquisizione non implica il ripristino e l'accettazione da parte di un broker non significa che una persona abbia ricevuto un messaggio.

`doctor` verifica l'intero schema interno del database, inclusa la tabella `metrics_samples` di Titan. Il normale typecheck dei test verifica che l'elenco delle tabelle richieste copra sia le tabelle ereditate dai moduli sia quelle proprie di Omnitron. Una tabella delle metriche mancante è un risultato diagnostico del database, non un grafico vuoto in buono stato.

## Analizzare un guasto {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

La diagnostica del nodo nella Console mostra gli stessi indicatori di salute della CLI. L'indicatore `runtime-diagnostics` conserva i guasti di runtime non risolti. Espandi **Evidenze e ripristino** per vedere cause, conteggi delle occorrenze e passi successivi; il link ai log conserva il nodo selezionato. Il cambio di nodo cancella immediatamente le letture del nodo precedente. La finestra mostra uno stato di caricamento finché il nodo selezionato non risponde e una richiesta precedente non può sovrascrivere un controllo più recente.

| Confine del guasto | Evidenze e risposta |
| --- | --- |
| Processo applicativo | Titan classifica gli errori operativi e controlla l'arresto; Omnitron supervisiona lo stato del processo e acquisisce i log |
| Processo daemon | Le rejection non gestite, le eccezioni non catturate e i fallimenti di avvio producono una diagnostica strutturata e oscurata |
| Attività pianificate | La pulizia delle sessioni, le metriche, la valutazione degli avvisi, l'heartbeat della flotta, la rotazione dei log e la replica mantengono lo stato di errore fino a un'esecuzione riuscita |
| Dipendenze di avvio | Le migrazioni fallite, la registrazione mancante nello scheduler, la telemetria, le tracce e l'elezione del leader restano visibili nello stato di salute |
| Database | Il rifiuto delle query, le cause annidate, i codici del driver, i fallimenti di transazione/rollback e l'integrità delle migrazioni restano distinguibili |
| Osservatori di eventi | I fallimenti asincroni regolari e wildcard raggiungono il chiamante; i fallimenti degli osservatori del ciclo di vita delle notifiche degradano lo stato di salute senza reinviare i messaggi già consegnati |
| Consegna degli avvisi | La outbox degli avvisi esistente conserva le transizioni in sospeso e registra i fallimenti di consegna, inclusi i consumer assenti |
| Trasporto delle notifiche | L'adapter diagnostico distingue tra messaggio in coda, duplicato, consumer non disponibile e pubblicazione fallita |

Lo stato di salute del runtime è una proiezione limitata di questo processo daemon, non un secondo archivio persistente di eventi. Mantiene al massimo 100 codici diagnostici attivi e conta le ripetizioni. Il log del daemon rappresenta il registro persistente. I record rimossi per limite di capacità vengono segnalati come perdita di copertura della proiezione; il riavvio azzera lo stato locale del processo, non il log. I guasti non gestiti non vengono dichiarati automaticamente ripristinati. I job periodici azzerano il proprio risultato diagnostico solo dopo la successiva esecuzione riuscita.

Il confine di emergenza su stderr utilizza scritture sincrone native. Un disco pieno, una pipe chiusa o un descrittore non scrivibile non possono generare un errore di stream non gestito e terminare l'owner mentre sta segnalando un altro guasto. Le scritture fallite conservano il conteggio, l'ultimo errore e il timestamp nello stato di salute di `runtime-diagnostics`, anche dopo la risoluzione del risultato diagnostico originale. Questi record restano in una memoria limitata; se l'archiviazione non è disponibile, non vengono registrati in modo durevole. Il successivo tentativo di output riuscito azzera l'errore di output corrente, mentre il conteggio dei fallimenti rimane. Lo stato di salute del sink del logger di Titan e il journal durevole dei log segnalano i propri fallimenti asincroni e le conferme di commit; l'accettazione di una chiamata di logging non dimostra la persistenza.

Il monitor di processo osserva le eccezioni senza sostituire la politica di arresto di Titan. Un'eccezione fatale non diventa sicura per il solo fatto di essere registrata nei log. Inoltre, uno stato sano non dimostra la correttezza dell'applicazione: registra i controlli di salute di dominio e monitorane la copertura. I daemon meno recenti privi dell'indicatore di runtime appaiono in `doctor` come copertura non esaminata.

## Un host attivo con un disco guasto {#host-storage-health}

*Disponibile da Omnitron 0.4.15.*

Un server può continuare a rispondere alle richieste dopo aver perso un lato di un mirror a due dischi. Il disco rimanente gestisce letture e scritture, ma un altro guasto può portare l'array offline. Un grafico dello spazio libero o un controllo di salute applicativo riuscito non possono dirti quante copie dei dati rimangono.

Ogni daemon Linux legge il proprio inventario dello storage del kernel a ogni intervallo di monitoraggio. La regola integrata **Archiviazione Linux degradata** apre un avviso critico al primo guasto confermato. Per un mirror RAID1, queste tre osservazioni possono comparire nello stesso incidente.

| Osservazione del kernel | Interpretazione per l'operatore |
| --- | --- |
| `md0` segnala `degraded=1` e uno su due membri sincronizzato | Il mirror ha perso la ridondanza. |
| `nvme1` segnala `state=dead` | Linux non può più utilizzare quel controller. |
| `nvme1n1` segnala `sectors=0` | Il namespace attualmente non espone alcuna capacità utilizzabile. |

Apri **Avvisi** per identificare il nodo che segnala il problema. Con l'accesso in lettura al sistema, **Ispeziona archiviazione** ti porta direttamente alla scheda **Archiviazione** di quell'host. Usa `omnitron --json system --node <node-id>` per ottenere gli stessi dati attraverso la mesh autenticata. Un guasto del kernel identifica i dispositivi interessati. Un tecnico hardware può usare tali osservazioni per distinguere un'unità guasta da problemi relativi allo slot, al controller o all'alimentazione.

I campionamenti ripetuti aggiornano lo stesso incidente. Un nodo disconnesso, un dispositivo illeggibile o un mirror ancora in ricostruzione non possono confermare il ripristino. Non appena il daemon osserva il ripristino dei dispositivi interessati o dei mirror associati, registra una transizione di risoluzione. Il daemon di origine invia le transizioni critiche attraverso il proprio sink di avvisi configurato. Il controller mostra l'incidente quando il nodo si sincronizza. Aggiorna prima il controller e successivamente i nodi monitorati. I daemon meno recenti possono segnalare lo spazio libero senza segnalare lo stato di salute dell'hardware.

## Processo, stato di salute e prerequisiti di avvio {#process-health-and-start-prerequisites}

`stack list`, `stack status` e la Console mostrano il ciclo di vita dei processi separatamente dallo stato di salute dell'applicazione. **In esecuzione** significa che i processi attesi sono stati osservati online; non dimostra che i relativi controlli di dominio siano stati superati. **Sano**, **Avviso sullo stato di salute**, **Non sano** e **Stato di salute sconosciuto** descrivono tali controlli. Un'applicazione arrestata intenzionalmente ha stato di salute **Non in esecuzione**, anziché un fallimento di probe inventato.

Il dettaglio dello stack conserva l'applicazione, il nodo fisico e i controlli falliti o in stato di avviso. Una replica sana non può nascondere una replica non osservata su un altro nodo. Le misurazioni mancanti e le letture fallite di owner/nodo restano sconosciute. I lettori locali concorrenti dello stack condividono un'unica osservazione dell'owner e un processo sostituito durante tale lettura non può ereditare lo stato di salute del processo precedente. La CLI e la Console usano la stessa lettura tramite `stackHealthReading` e `healthLabel` da `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prerequisiti di avvio** (`stack diagnose`) è un controllo preliminare separato in sola lettura: spiega cosa richiederebbe o modificherebbe l'avvio. Non avvia le applicazioni e non può stabilire lo stato di salute di un avvio futuro.

## Proprietà dell'infrastruttura dello stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e la diagnosi dello stack nella Console ispezionano l'autorità di provisioning prima di verificare i servizi dedotti. Per la proprietà dell'infrastruttura `controller` ed `external`, **Proprietà dell'infrastruttura** spiega chi detiene la responsabilità di provisioning/migrazioni e **Connessioni dell'applicazione** rimane **sconosciuto** finché raggiungibilità dell'endpoint, credenziali e schema non sono stati effettivamente verificati. Il nodo non crea database o container sostitutivi per rendere verde tale lettura. Dichiarazioni infrastrutturali in conflitto o un binding sorgente del controller mancante bloccano la diagnosi con un motivo di configurazione. Vedi [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

## Connessione RPC e replica {#rpc-connection-and-replication}

Esegui `omnitron node check <id>` oppure apri **Nodi → Diagnostica**. Entrambi utilizzano la stessa lettura della connessione. Un'applicazione in esecuzione, una macchina raggiungibile via SSH e una sessione RPC autenticata funzionante sono osservazioni distinte.

Le viste di stack e release segnalano **Inventario osservato** o **Inventario non disponibile**. Quest'ultimo indica che il controller non è riuscito a leggere la proprietà dell'applicazione; non dimostra che l'host o il trasporto siano offline. La topologia mantiene quel nodo come **sconosciuto** e `stack status` ne segnala l'inventario come **non osservato**. Usa la diagnostica del nodo per distinguere un guasto di connessione da un owner di processo non disponibile; la replica può restare attiva mentre l'inventario dell'applicazione non è disponibile.

| Osservazione | Significato e passo successivo |
| --- | --- |
| Connesso direttamente / tramite SSH | Heartbeat RPC recente e credenziale di servizio verificata; controlla la replica separatamente |
| Apertura / autenticazione | L'instaurazione della connessione è in corso |
| Disconnesso / nuovo tentativo | Leggi l'errore di trasporto, l'errore di pulizia, l'orario del prossimo tentativo e il numero di tentativo |
| Heartbeat obsoleto | La raggiungibilità attuale è sconosciuta; un vecchio ping riuscito non rappresenta lo stato di salute attuale |
| Recupero in corso | La consegna è attiva, ma la voce in sospeso più vecchia ha almeno 60 secondi |
| Consegna attiva, età non disponibile | Un nodo meno recente segnala le conferme ma non può dimostrare l'età della coda; aggiornalo per verificare il ritardo |
| Replica in ritardo | Ci sono voci in attesa e non è arrivata alcuna conferma per 60 secondi |
| Replica in errore | Ispeziona l'errore segnalato di lettura, acquisizione o conferma; le voci in coda restano in sospeso |
| Replica sconosciuta | Non è disponibile alcuna connessione autenticata recente né una lettura aggiornata della replica |

Il master esegue normalmente il pull ogni 15 secondi. **Sincronizzato** indica una coda vuota. **Al passo** richiede sia una conferma recente sia una voce in sospeso più vecchia inferiore a 60 secondi. Una conferma recente da sola non può dimostrarlo: un ampio backlog accumulato può essere ancora in fase di recupero. I nodi meno recenti privi di evidenze sull'età della coda mostrano **consegna attiva, età della coda non disponibile**, anziché uno stato di sincronizzazione verde. Il dettaglio diagnostico include `oldestPendingAgeMs`, il valore `lastSyncAgeMs` locale al nodo (per evitare disallineamenti di clock) e `deliveryRatePerSecond` su una finestra mobile di 60 secondi, incluso il tempo di inattività. Contribuiscono solo le righe appena confermate; le conferme duplicate non aggiornano l'avanzamento. I fallimenti di lettura del database si propagano come non disponibili, mai come coda vuota. Il campo legacy `connected` dello slave rappresenta il suo canale push opzionale e non costituisce una prova della replica guidata dal master. Una richiesta di stato fallita viene mostrata come **non disponibile**, con la relativa motivazione.

Il relay opzionale della telemetria dispone di una propria osservazione esplicita, interpretata in modo identico dalla CLI e dalla Console tramite `relayReading(data)` da `@omnitron-dev/omnitron/relay-reading`. Un controller che utilizza un aggregatore di database locale segnala **database locale** senza richiedere un trasporto remoto. Un relay fermo, una destinazione mancante, un guasto di trasporto o voci scartate restano visibili. I worker segnalano **non applicabile** perché i loro log e metriche usano la outbox durevole di replica; ispeziona le relative evidenze di conferma sopra. Questa è una risposta esplicita del nodo, mai un'inferenza ricavata da un errore di servizio mancante. I nodi meno recenti privi di questo contratto, l'autenticazione fallita e le letture fallite rimangono **non disponibili** con una motivazione, senza contatori fittizi a perdita zero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Gli eventi di disconnessione di Netron e i fallimenti di heartbeat attivano la riconnessione con backoff da 5 secondi a 2 minuti. La pulizia del peer e del tunnel SSH viene eseguita in modo indipendente e ha una scadenza combinata di cinque secondi, così una chiusura bloccata non può disabilitare i nuovi tentativi. Una connessione sostitutiva si autentica nuovamente. `authenticated` diventa true solo dopo che quel peer accetta la credenziale di servizio e si azzera alla disconnessione. Le risposte provenienti dal vecchio peer non possono sovrascriverne lo stato né confermare nuovo lavoro. Le operazioni RPC non vengono rieseguite implicitamente; solo le operazioni idempotenti ed esplicitamente ritentabili aderiscono ai nuovi tentativi.

`OmnitronNodes.getMeshStatus()` include `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` e `lastPullAt`. Questi timestamp descrivono osservazioni, non garanzie tra un polling e l'altro. La Console aggiorna una finestra diagnostica aperta ogni cinque secondi e mette in pausa le richieste mentre è nascosta o occupata.

## Servizi classici e lavoro completato {#classic-services-and-completed-work}

Le applicazioni avviate tramite `script` dichiarano `readiness` nella propria voce
dell'ecosystem. Senza questa dichiarazione rimangono `degraded` con `readiness_not_configured`:
lo stato `online` da solo non stabilisce la readiness. Le applicazioni con bootstrap nativo usano
`hooks.onHealthCheck`; eventuali probe HTTP opzionali possono integrare tale verdetto.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

Un probe HTTP richiede lo stato atteso (200 per impostazione predefinita), rifiuta i reindirizzamenti
e opzionalmente verifica la corrispondenza esatta di campi JSON di primo livello. Questo controlla un
contratto dichiarato, non tutte le operazioni di business. Usa `/` senza `expect` per un frontend;
usa campi di dominio per un servizio. Le risposte sono limitate a 64 KiB; la diagnostica
non include mai i corpi delle risposte o le query string degli URL. Le credenziali negli URL vengono rifiutate.

Per un background worker classico, dichiara un probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Invia il report **dopo il reale completamento del lavoro**, non su un timer indipendente da quel lavoro:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

I guasti devono pubblicare `unhealthy` con i controlli falliti nominati e un suggerimento di ripristino.
Un report iniziale `degraded` può spiegare che il primo ciclo è ancora in sospeso.
Attendi ogni scrittura; l'helper sostituisce atomicamente un file con permessi 0600. È un no-op
al di fuori del supervisor quando non è configurato alcun percorso di report. Non esiste alcun
heartbeat sano automatico. Imposta il limite di freschezza per coprire il lavoro effettivo più il suo normale
intervallo di inattività; un report mancante, obsoleto, malformato o con timestamp futuro fa fallire la readiness.

Omnitron passa `OMNITRON_HEALTH_FILE` (risolto rispetto alla `cwd` dell'applicazione)
e un nuovo `OMNITRON_RUN_ID` a ogni avvio classico. I wrapper devono ereditare queste
variabili. Un report proveniente da un avvio precedente viene rifiutato. Altri linguaggi possono
pubblicare atomicamente lo stesso contratto JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` è il tempo Unix in millisecondi al completamento; usa l'orario effettivo,
non questo esempio. I report accettano da 1 a 32 controlli nominati e al massimo 64 KiB. I symlink
e i file speciali vengono rifiutati. Un fallimento complessivo non può essere nascosto da controlli
superati. I worker con bootstrap usano l'hook di salute di Titan invece dei file heartbeat.

Le misurazioni sono guidate dalla domanda dei lettori dello stato di salute. Le letture concorrenti condividono un
probe; i risultati vengono memorizzati nella cache per `intervalMs` (5 secondi per impostazione predefinita). Una modifica
della configurazione o un riavvio invalida tale cache. Le transizioni di stato producono
eventi di log del demone `application.readiness.changed`. Il comando CLI `health`, i probe
`health-check` dichiarati e la Console usano queste stesse misurazioni. Dopo aver aggiunto una
dichiarazione heartbeat, riavvia il relativo worker per ricevere le variabili del canale.

### Rilasci immutabili {#immutable-releases}

Un operatore può aggiungere la readiness HTTP senza modificare un rilascio installato. Nel file
`~/.omnitron/config.json` del nodo, `applicationReadiness` mappa i nomi qualificati esatti delle app
allo stesso contratto di probe. Per esempio:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Unisci questo campo nella configurazione esistente del demone; non sostituire le altre
impostazioni. Un riavvio controllato del demone lo attiva. I caratteri jolly e l'iniezione di heartbeat
vengono rifiutati. Questo è un fallback quando l'applicazione non ha alcuna dichiarazione di
readiness; una dichiarazione appartenente all'applicazione ha la precedenza. La salute nativa di dominio
viene sempre preservata. Un nuovo rilascio dell'applicazione dovrebbe dichiarare il proprio
contratto, consentendo la rimozione di questo fallback dell'operatore durante il normale rollout.

## Stato dei container e intento dello stack {#container-state-and-stack-intent}

L'indicatore Docker legge Docker e il registro degli stack locali. I container di uno
stack locale abilitato o in esecuzione sono obbligatori: i container mancanti o arrestati fanno fallire
il controllo di salute. Gli healthcheck in stato unhealthy o starting rimangono visibili. Un container
arrestato in modo pulito appartenente a uno stack locale disabilitato noto viene segnalato come intenzionalmente inattivo;
il suo vecchio healthcheck fallito non viene trattato come un guasto attuale. Questa operazione non
avvia, elimina o ricrea mai i container. Un container arrestato omesso dall'**inventario corrente del reconciler**
del suo stack attivo viene segnalato come ritirato. La sola corrispondenza del nome dello stack
non può dimostrare il ritiro. Un container ritirato ancora in esecuzione rimane un avviso e i container obbligatori mancanti continuano a generare un errore.

Una proprietà sconosciuta è un avviso, non la prova che un container sia superfluo.
La configurazione non caricata, gli stack non registrati e le letture fallite dello stato desiderato rimangono
espliciti. Ispeziona la configurazione del progetto, l'avvio dello stack e i log del container prima
di cambiare intento. L'indisponibilità di Docker fa fallire l'indicatore anche quando uno stato del reconciler
in cache dichiarava la readiness. Tutti i motivi di errore simultanei vengono mantenuti.

## Readiness di dominio {#domain-readiness}

Lo stato del processo e la readiness rispondono a domande diverse. `online` significa che il
processo supervisionato è in esecuzione. Un worker con un event loop funzionante può comunque essere
incapace di effettuare il commit dei dati o completare la propria operazione di business.

Implementa `hooks.onHealthCheck(app)` nel bootstrap e restituisci il contratto pubblico
`AppHealthAnswer`:

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

Nomina la dipendenza o lo stream fallito. Includi il codice di errore stabile, la condizione
osservata, l'effetto sul servizio e il prossimo controllo utile. Restituisci questi dati in
`checks[].message`; un oggetto privato `details` non viene inoltrato come controllo
diagnostico. Il demone antepone i nomi dell'applicazione/del processo e porta gli stessi
messaggi a `omnitron health <app>` e alla vista dello stato di salute delle applicazioni della Console.

- Verifica il lavoro riuscito e la freschezza, non la sola connettività. Redis può rispondere a
  `PING` rifiutando al contempo le scritture con OOM; un collector può ricevere eventi senza
  effettuare il commit di nessuno di essi.
- Tieni conto di ogni stream obbligatorio. Risultati mancanti, cicli obsoleti e risposte
  illeggibili non devono diventare sani tramite una lista vuota o uno stato predefinito.
- Preserva il verdetto di fallimento di un worker quando adatti una struttura di salute precedente. Non
  promuoverlo solo perché l'adattatore non riesce a identificare la causa.
- Registra le transizioni di guasto e ripristino con il logger strutturato di Titan. Includi
  identità della risorsa ed evidenze, sopprimi i polling sani invariati ed evita
  segreti e payload di richiesta grezzi.
- Ripristina lo stato sano solo dopo che il lavoro richiesto ha avuto successo. La riconnessione di una sorgente
  può lasciare una finestra di dati incompleta per diversi minuti; mantieni tale spiegazione
  finché la finestra non è utilizzabile. Non cancellare le prove di errore e non inventare dati mancanti.

Per verificare le tabelle, le colonne e le chiavi esterne PostgreSQL obbligatorie durante l'avvio
senza includere il runtime del demone Omnitron, importa lo schema checker standalone
da `@omnitron-dev/omnitron/readiness` (riesportato da
`@omnitron-dev/titan-database/readiness`):

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

Per gli esperimenti registrati, posiziona gli adattatori diagnostici al di fuori degli artefatti
immutabili del worker. Verifica gli artefatti fissati prima e dopo l'attivazione e riavvia
solo il worker interessato. Il ripristino operativo non deve creare silenziosamente una nuova
implementazione sotto un'identità di esperimento esistente.

## Supervisionare la manutenzione con lo stesso contratto di salute {#supervise-maintenance-with-the-same-health-contract}

Dichiara la manutenzione dell'infrastruttura come un'applicazione dell'ecosystem quando necessita di un
ciclo di vita indipendente. Usa Titan Scheduler per gli intervalli, la prevenzione delle sovrapposizioni e lo
spegnimento. Restituisci controlli nominati tramite `onHealthCheck`, così la CLI e la Console
riportano la stessa policy, l'ultimo tentativo completato, la capacità delle dipendenze e l'azione di
ripristino. Un tick dello scheduler da solo non è prova che la sua operazione sia riuscita.

Per una pipeline di stream durevole, una policy di pulizia sicura richiede sia un limite di età
sia l'acknowledgement da parte di ogni consumer group. Ispeziona le posizioni dei gruppi e le voci
in sospeso atomicamente rispetto alla cancellazione; un limite calcolato da un'osservazione precedente
può essere già obsoleto. Rifiuta la pulizia quando il consumer del journal obbligatorio è
mancante. Limita il lavoro per ciclo e riprova ricalcolando il limite dopo una risposta
persa. Imposta in modo predefinito un componente di manutenzione riutilizzabile in modalità osservazione; rendi l'eliminazione
attiva una policy di deployment esplicita.

Il ripristino della capacità deve rimanere possibile quando le scritture normali vengono rifiutate. Per
esempio, il trimming inline dello stream collegato a `XADD` non può liberare memoria quando Redis
rifiuta l'intera scrittura con OOM. Testa la pulizia indipendente in presenza di quel guasto
effettivo, così come con voci in sospeso, backlog non letto, più consumer e
creazione di consumer tra l'osservazione e l'esecuzione. Un indicatore di capacità deve
leggere il budget di scrittura e preservare il fallimento finché non riprende il lavoro utile.

Registra le transizioni di stato e riepiloghi limitati del lavoro, non ogni polling riuscito.
Mostra la modalità di sola osservazione e la pulizia bloccata come readiness degradata, con il
motivo per cui i dati sono stati conservati. Mantieni la manutenzione separata dagli artefatti
immutabili dell'applicazione quando la modifica della policy operativa non deve cambiare l'implementazione
registrata di un esperimento. Documenta anche i limiti di conservazione propri del producer;
una guardia di manutenzione non può promettere garanzie più forti dell'intera pipeline.

## Un contratto indipendente dal trasporto {#one-transport-independent-contract}

Importa da `@omnitron-dev/omnitron/diagnostics`, oppure da
`@omnitron-dev/titan/diagnostics` in un'applicazione Titan standalone.

- `DiagnosticFinding`: `id` stabile, severità, titolo, evidenze e rimedio opzionale.
- `DiagnosticEvent`: un finding più `eventId`, timestamp, sorgente, stato raised/resolved
  e identificatori opzionali di correlazione/risorsa.
- `DiagnosticSink.deliver(event)`: restituisce una ricevuta queued/duplicate oppure rifiuta.
- `describeError`: formattazione limitata e sicura contro i cicli delle cause annidate, inclusi
  `AggregateError` e i codici dei driver di database. `describeError(error, 0, sensitiveValues)`
  oscura inoltre i valori delle credenziali forniti prima di troncare i messaggi o le cause annidate;
  usalo quando l'errore di un sottoprocesso può includere credenziali come argomenti posizionali.
- `sanitizeDiagnostic`: valida il contratto, applica una allowlist ai campi, oscura le forme comuni
  di credenziali e limita il testo e le evidenze prima della consegna.

Invia solo fatti operativi. L'oscuramento delle credenziali è una difesa, non il permesso
di includere corpi delle richieste, dati personali, letterali SQL o metadati arbitrari.
Stack grezzi, header e oggetti payload non vengono inoltrati dall'adattatore.

## Adattatore di notifica Titan opzionale {#optional-titan-notification-adapter}

Le integrazioni specifiche per i messenger sono volutamente separate. Il bridge universale
usa un trasporto `titan-notifications` configurato, la sua coda, la sua policy di retry e la sua
DLQ. Non crea alcun motore di consegna concorrente e non invia nulla finché non viene esplicitamente
collegato e invocato.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

Registra un consumer prima di pubblicare. I messaggi usano il tipo
`operational.diagnostic` e i metadati `schemaVersion: 1`. Il canale predefinito è
`diagnostics.operational`; gli eventi critical/error richiedono priorità urgent/high.
La deduplicazione utilizza l'identità dell'evento e la transizione con una finestra di trasporto
di 24 ore. Riutilizza la stessa identità tra i tentativi. La consegna al di fuori di tale finestra può
duplicarsi e i destinatari devono rimanere idempotenti. Una ricevuta queued conferma solo
il broker. L'acknowledgement del consumer, i tentativi e la gestione della DLQ determinano
la consegna successiva; non viene garantita alcuna consegna exactly-once end-to-end.

`DiagnosticDeliveryError` indica l'assenza di consumer o una pubblicazione non confermata. Uno
stream fallito rifiuta l'intero fan-out, anche se altri stream lo hanno accettato.
Riprova con la stessa identità dell'evento: gli stream confermati deduplicano il tentativo,
mentre gli stream falliti possono accettarlo. I guasti di Redis e gli acknowledgement non validi
non contano mai come duplicati. Le cause di trasporto vengono mantenute con l'oscuramento
delle credenziali, incluso un observer degli errori che fallisce insieme alla pubblicazione. Ciò consente
a un producer durevole esistente di mantenere il proprio record in sospeso finché tutti gli stream
corrispondenti non confermano l'evento.

Le chiavi di deduplicazione esplicite preservano la punteggiatura tramite percent-encoding.
Durante l'aggiornamento, le chiavi precedentemente modificate tramite sostituzione con underscore avviano una nuova
finestra di deduplicazione del broker. L'idempotenza del consumer deve coprire i tentativi che attraversano
tale confine di deployment.

## Collegare l'outbox degli avvisi esistente di Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte il payload di
`monitoring.alertSink` nel contratto condiviso. Invocalo dal metodo esposto
configurato come tuo alert sink. Preserva identità stabili tra i tentativi e
produce identità di evento separate per firing/resolved.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

L'outbox degli avvisi attualmente consegna le transizioni degli avvisi critici ai sink
configurati. Questo adattatore non inoltra automaticamente tutte le righe di log o i finding
di runtime. Il suo timestamp registra la ricezione presso l'adattatore; l'identità originale dell'avviso
rimane disponibile per la correlazione. Il routing verso i messenger, le credenziali,
la policy dei destinatari e l'escalation sono responsabilità del consumer da aggiungere separatamente.

## Checklist per la failure injection {#failure-injection-checklist}

Testa l'accesso negato, un database irraggiungibile, un errore di rollback, un
consumer di alert mancante, un gestore di eventi rifiutato e il ripristino dopo
ogni guasto transitorio. Verifica la causa originale, lo stato di salute e il
codice di uscita, quindi assicurati che i tentativi successivi non ripetano gli
effetti già confermati. [Le garanzie di migrazione](migrations.md) descrivono i
confini di transazione e checksum utilizzati da tutti i livelli del framework.


## Esaurimento dello storage e ownership dell'esecuzione {#storage-exhaustion-and-execution-ownership}

Una scrittura dello stato in background non riuscita viene rilevata
immediatamente e conservata dall'owner residente. Non diventa una promise
rejection non gestita. Gli snapshot dell'owner segnalano le scritture in
sospeso, il conteggio delle scritture fallite e l'errore di persistenza
corrente; `execution.state-persistence` rende disponibile la stessa segnalazione
nello stato di salute di CLI e Console. Uno snapshot **completo** o una pulizia
successiva andata a buon fine può ripristinare la durabilità dello stato
attuale. Fino ad allora, il flush dello stato dell'owner viene rifiutato e non è
possibile certificare un arresto pulito.

L'indicatore di salute `log-sinks` segnala i guasti delle destinazioni backend e
le lacune di byte. `execution.log-sinks` riporta le evidenze equivalenti
dell'owner residente. I journal integri continuano a ricevere i record quando
un'altra destinazione è piena. Le scritture successive andate a buon fine non
cancellano i byte precedenti non confermati o scartati, e il testo degli errori
di trasporto personalizzati è escluso dalla risposta sullo stato di salute.
Ispeziona la capacità del sink e i journal conservati prima di dichiarare la
completezza storica dei dati.

Un codice di uscita pari a zero del backend, da solo, non dimostra un arresto
intenzionale della piattaforma. Quando l'owner non è più attivo, il supervisor
richiede una ricevuta `clean:true` corrispondente al PID dell'owner osservato e
all'avvio corrente dell'host prima di terminare nello stato arrestato. Una
ricevuta sporca, mancante o obsoleta mantiene il guardian bloccato con un motivo
di riconciliazione; non avvia mai un altro owner sopra i processi applicativi
ancora in esecuzione. Se non è possibile scrivere il file di stato del
supervisor stesso, il suo stato privato conserva in memoria tale errore di
persistenza.
