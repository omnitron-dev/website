---
id: "it/omnitron/diagnostics"
slug: "/it/docs/omnitron/diagnostics"
title: "Diagnostica operativa"
description: "Interpretare un riscontro diagnostico, tracciarne le evidenze e verificare il ripristino da CLI o Console."
locale: "it"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# Diagnostica operativa {#operational-diagnostics}

Una diagnostica deve indicare cosa è fallito, cosa è stato osservato e cosa può ripristinare il servizio. Omnitron utilizza lo stesso contratto di riscontro nei comandi, nello stato di integrità a runtime e negli adapter di notifica. L'acquisizione non equivale al ripristino e l'accettazione da parte del broker non garantisce che una persona abbia ricevuto il messaggio.

`doctor` verifica l'intero schema interno del database, inclusa la tabella `metrics_samples` di Titan. Il normale typecheck dei test verifica che l'elenco delle tabelle richieste copra sia le tabelle ereditate dai moduli sia quelle proprie di Omnitron. L'assenza della tabella delle metriche costituisce un riscontro sul database, non un grafico vuoto in buono stato.

## Analizzare un guasto {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` ispeziona su richiesta i volumi montati sull'host (raggruppando per impronta del socket, dispositivo e ID del filesystem, e segnalando `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`), `--compare-volumes <file>` calcola il diff rispetto a uno snapshot dei volumi salvato (`infra.volume-comparison`), mentre `--storage-job <file>` (mutualmente esclusivo con `--compare-volumes`) verifica un file JSON `StorageJobPolicy` locale rispetto a una lettura di `OmnitronInfra.observeStorage()` senza riservare spazio né verificare le scritture (`data.jobCoverage`, `writeVerified: false`, riscontro `infra.storage-job` in caso di copertura incompleta; `data.complete` continua a riflettere solo i controlli integrati).

La diagnostica del nodo nella Console mostra gli stessi indicatori di integrità della CLI. L'indicatore `runtime-diagnostics` conserva i guasti a runtime non risolti. Espandi **Evidenze e ripristino** per visualizzare le cause, il numero di occorrenze e i passaggi successivi; il link ai log mantiene il nodo selezionato. Il cambio di nodo cancella immediatamente le letture del nodo precedente. La finestra di dialogo mostra uno stato di caricamento finché il nodo selezionato non risponde e una richiesta precedente non può sovrascrivere una verifica più recente.

| Confine di guasto | Evidenze e risposta |
| --- | --- |
| Processo applicativo | Titan classifica gli errori operativi e controlla l'arresto; Omnitron supervisiona lo stato del processo e acquisisce i log |
| Processo del demone | Le rejection non gestite, le eccezioni non catturate e i guasti all'avvio producono diagnostiche strutturate e con dati sensibili oscurati |
| Attività pianificate | La pulizia delle sessioni, le metriche, la valutazione degli avvisi, l'heartbeat del fleet, la rotazione dei log e la replica mantengono lo stato di errore fino a un'esecuzione riuscita |
| Dipendenze di avvio | Le migrazioni fallite, la registrazione mancante nello scheduler, la telemetria, le tracce e l'elezione del leader restano visibili nello stato di integrità |
| Database | I rifiuti delle query, le cause annidate, i codici dei driver, i guasti di transazione/rollback e l'integrità delle migrazioni rimangono distinguibili |
| Osservatori di eventi | I guasti asincroni regolari e wildcard raggiungono il chiamante; i guasti degli osservatori del ciclo di vita delle notifiche degradano lo stato di integrità senza reinviare i messaggi già consegnati |
| Consegna degli avvisi | L'outbox degli avvisi esistente conserva le transizioni in sospeso e registra i guasti di consegna, inclusa l'assenza di consumer |
| Trasporto delle notifiche | L'adapter diagnostico distingue tra messaggi in coda, duplicati, consumer non disponibile e pubblicazione fallita |

Lo stato di integrità a runtime è una proiezione limitata di questo processo del demone, non un secondo archivio persistente di eventi. Conserva al massimo 100 codici diagnostici attivi e conta le ripetizioni. Il log del demone costituisce il registro persistente. I record rimossi vengono segnalati come perdita di copertura della proiezione; il riavvio azzera lo stato locale del processo, non il log. I guasti non gestiti non vengono dichiarati automaticamente ripristinati. I job periodici azzerano il proprio riscontro solo dopo la successiva esecuzione riuscita.

Il confine di emergenza di stderr utilizza scritture sincrone native. Un disco pieno, una pipe chiusa o un descrittore non scrivibile non possono emettere un errore di stream non gestito e terminare il processo proprietario mentre sta segnalando un altro guasto. Le scritture fallite mantengono il proprio conteggio, l'ultimo errore e il timestamp nello stato di integrità `runtime-diagnostics`, anche dopo la risoluzione del riscontro originario. Questi record rimangono in memoria limitata; l'indisponibilità dello storage implica che non vengano registrati in modo durevole. Il successivo tentativo di output riuscito cancella l'errore di output corrente, mentre il conteggio dei guasti rimane. Lo stato di integrità del sink di logging di Titan e il journal durevole dei log segnalano i propri guasti asincroni e le conferme di commit; l'accettazione di una chiamata di log non ne dimostra la persistenza.

Il monitor di processo osserva le eccezioni senza sostituire la politica di arresto di Titan. Un'eccezione fatale non diventa sicura per il solo fatto di essere registrata nei log. Allo stesso modo, uno stato integro non dimostra la correttezza dell'applicazione: registra i controlli di integrità di dominio e monitorane la copertura. I demoni meno recenti privi dell'indicatore di runtime appaiono come copertura non esaminata in `doctor`.

## Un host in esecuzione con un disco guasto {#host-storage-health}

*Disponibile da Omnitron 0.4.15.*

Un server può continuare a rispondere alle richieste dopo aver perso un lato di un mirror a due dischi. Il disco rimanente gestisce letture e scritture, ma un ulteriore guasto può portare l'array offline. Un grafico dello spazio libero o un controllo di integrità applicativo riuscito non possono indicare quante copie dei dati rimangano.

Ciascun demone Linux legge il proprio inventario dello storage del kernel a ogni intervallo di monitoraggio. La regola integrata **Storage Linux degradato** apre un avviso critico al primo guasto confermato. Per un mirror RAID1, queste tre osservazioni possono comparire nello stesso incidente.

| Osservazione del kernel | Interpretazione dell'operatore |
| --- | --- |
| `md0` segnala `degraded=1` e uno dei due membri sincronizzato | Il mirror ha perso la ridondanza. |
| `nvme1` segnala `state=dead` | Linux non può più utilizzare quel controller. |
| `nvme1n1` segnala `sectors=0` | Il namespace al momento non espone capacità utilizzabile. |

Apri **Avvisi** per identificare il nodo segnalante. Con l'accesso in lettura al sistema, **Ispeziona storage** porta direttamente alla scheda **Storage** di quell'host. Usa `omnitron --json system --node <node-id>` per ottenere gli stessi dati sulla mesh autenticata. Un guasto del kernel identifica i dispositivi interessati. Un tecnico hardware può utilizzare tali osservazioni per distinguere un'unità guasta da problemi allo slot, al controller o all'alimentatore.

I campionamenti ripetuti aggiornano lo stesso incidente. Un nodo disconnesso, un dispositivo illeggibile o un mirror ancora in ricostruzione non possono confermare il ripristino. Una volta che il demone osserva il ripristino dei dispositivi interessati o dei relativi mirror associati, registra una transizione risolta. Il demone di origine recapita le transizioni critiche tramite il sink degli avvisi configurato. Il controller mostra l'incidente quando il nodo si sincronizza. Aggiorna prima il controller, poi i nodi monitorati. I demoni meno recenti possono segnalare lo spazio libero senza segnalare lo stato di integrità dell'hardware.

## Processi, integrità e prerequisiti di avvio {#process-health-and-start-prerequisites}

`stack list`, `stack status` e la Console mostrano il ciclo di vita dei processi separatamente dallo stato di integrità applicativa. **In esecuzione** significa che i processi attesi sono stati osservati online; non dimostra che i loro controlli di dominio siano stati superati. **Integro**, **Avviso di integrità**, **Non integro** e **Integrità sconosciuta** descrivono tali controlli. Un'applicazione arrestata intenzionalmente presenta lo stato **Non in esecuzione**, anziché un fallimento fittizio di un probe.

Il dettaglio dello stack conserva l'applicazione, il nodo fisico e i controlli falliti o con avviso. Una replica integra non può nascondere una replica non osservata su un altro nodo. Le misurazioni mancanti e le letture fallite del proprietario o del nodo rimangono sconosciute. I lettori locali concorrenti dello stack condividono una singola osservazione del proprietario e un processo sostituito durante tale lettura non può ereditare lo stato di integrità del processo precedente. CLI e Console utilizzano la stessa lettura tramite `stackHealthReading` e `healthLabel` da `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prerequisiti di avvio** (`stack diagnose`) è una verifica preliminare separata e di sola lettura: spiega cosa richiederebbe o modificherebbe l'avvio. Non avvia le applicazioni e non può stabilire lo stato di integrità di un avvio futuro.

## Titolarità dell'infrastruttura dello stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e la diagnosi dello stack nella Console ispezionano l'autorità di provisioning prima di verificare i servizi inferiti. Per la titolarità dell'infrastruttura `controller` ed `external`, **Titolarità dell'infrastruttura** spiega chi gestisce il provisioning e le migrazioni, mentre **Connessioni applicative** rimane **sconosciuto** finché la raggiungibilità degli endpoint, le credenziali e lo schema non siano stati effettivamente verificati. Il nodo non crea database o container sostitutivi per rendere verde tale lettura. Dichiarazioni di infrastruttura in conflitto o un binding mancante alla sorgente del controller bloccano la diagnosi con una motivazione di configurazione. Consulta [titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

## Connessione RPC e replica {#rpc-connection-and-replication}

Esegui `omnitron node check <id>` oppure apri **Nodi → Diagnostica**. Entrambi utilizzano la stessa lettura della connessione. Un'applicazione in esecuzione, una macchina raggiungibile via SSH e una sessione RPC autenticata funzionante sono osservazioni distinte.

Le viste di stack e release segnalano **Inventario osservato** o **Inventario non disponibile**. Quest'ultimo caso indica che il controller non è riuscito a leggere l'ownership dell'applicazione; non dimostra che l'host o il trasporto siano offline. La topologia conserva quel nodo come **sconosciuto** e `stack status` ne segnala l'inventario come **non osservato**. Usa la diagnostica del nodo per distinguere un errore di connessione da un process owner non disponibile; la replica può restare attiva anche mentre l'inventario dell'applicazione non è disponibile.

| Osservazione | Significato e passo successivo |
| --- | --- |
| Connesso direttamente / tramite SSH | Heartbeat RPC recente e credenziale di servizio verificata; controlla la replica separatamente |
| In apertura / autenticazione | L'instaurazione della connessione è in corso |
| Disconnesso / nuovo tentativo | Leggi l'errore di trasporto, l'errore di cleanup, l'orario del prossimo tentativo e il numero di tentativo |
| Heartbeat obsoleto | La raggiungibilità attuale è sconosciuta; un vecchio ping riuscito non indica lo stato attuale |
| In fase di recupero | La consegna è attiva, ma la voce in coda più vecchia ha almeno 60 secondi |
| Consegna attiva, età non disponibile | Un nodo più datato segnala gli acknowledgement ma non può dimostrare l'età della coda; aggiornalo per verificare il lag |
| Replica in ritardo | Ci sono voci in attesa e non è arrivato alcun acknowledgement per 60 secondi |
| Replica in errore | Ispeziona l'errore di lettura, ingestione o acknowledgement segnalato; le voci accodate restano in attesa |
| Replica sconosciuta | Non è disponibile alcuna connessione autenticata recente né una lettura aggiornata della replica |

Il master esegue normalmente il pull ogni 15 secondi. **In sincronia** significa una coda vuota. **Al passo** richiede sia un acknowledgement recente sia una voce in attesa più vecchia inferiore a 60 secondi. Un acknowledgement recente da solo non basta a dimostrarlo: un backlog ampio e datato può essere ancora in fase di recupero. I nodi più datati privi di evidenza sull'età della coda mostrano **consegna attiva, età della coda non disponibile**, anziché uno stato di sincronizzazione verde. Il dettaglio diagnostico include `oldestPendingAgeMs`, `lastSyncAgeMs` locale al nodo (per evitare il clock skew) e `deliveryRatePerSecond` su una finestra mobile di 60 secondi, includendo il tempo di inattività. Contribuiscono solo le righe confermate ex novo; gli acknowledgement duplicati non aggiornano l'avanzamento. Gli errori di lettura del database si propagano come non disponibili, mai come una coda vuota. Il campo legacy `connected` dello slave rappresenta il suo canale push opzionale e non costituisce una prova della replica guidata dal master. Una richiesta di stato fallita viene mostrata come **non disponibile**, con la relativa motivazione.

Il relay di telemetria opzionale dispone di una propria osservazione esplicita, interpretata in modo identico da CLI e Console tramite `relayReading(data)` da `@omnitron-dev/omnitron/relay-reading`. Un controller che utilizza un aggregatore di database locale segnala **database locale** senza richiedere un trasporto remoto. Un relay fermo, una destinazione mancante, un errore di trasporto o voci scartate restano visibili. I worker segnalano **non applicabile** perché i loro log e le loro metriche utilizzano l'outbox di replica durevole; ispeziona sopra l'evidenza dei relativi acknowledgement. Si tratta di una risposta esplicita del nodo, mai di un'inferenza ricavata dall'assenza di un errore di servizio. I nodi più datati privi di questo contratto, le autenticazioni fallite e le letture fallite restano **non disponibili** con una motivazione, senza contatori fittizi a perdita zero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Gli eventi di disconnessione di Netron e i fallimenti di heartbeat attivano la riconnessione con backoff da 5 secondi a 2 minuti. Il cleanup del peer e del tunnel SSH viene eseguito in modo indipendente e ha una scadenza combinata di cinque secondi, in modo che una chiusura bloccata non possa disabilitare i nuovi tentativi. Una connessione sostitutiva si autentica nuovamente. `authenticated` diventa true solo dopo che quel peer accetta la credenziale di servizio e si azzera alla disconnessione. Le risposte del vecchio peer non possono sovrascriverne lo stato né confermare nuovo lavoro. Le operazioni RPC non vengono rieseguite implicitamente; solo le operazioni esplicitamente ritentabili e idempotenti aderiscono al retry.

`OmnitronNodes.getMeshStatus()` include `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` e `lastPullAt`. Questi timestamp descrivono osservazioni, non garanzie tra un polling e l'altro. Console aggiorna una finestra diagnostica aperta ogni cinque secondi e mette in pausa le richieste mentre è nascosta o occupata.

## Servizi classici e lavoro completato {#classic-services-and-completed-work}

Le applicazioni avviate tramite `script` dichiarano `readiness` nella propria voce ecosystem. In assenza di essa restano in stato `degraded` con `readiness_not_configured`: `online` da solo non stabilisce la readiness. Le applicazioni bootstrap native utilizzano `hooks.onHealthCheck`; probe HTTP opzionali possono integrare tale verdetto.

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

Un probe HTTP richiede lo status atteso (200 per impostazione predefinita), rifiuta i redirect e confronta opzionalmente campi JSON top-level esatti. Questo verifica un contratto dichiarato, non tutte le operazioni di business. Usa `/` senza `expect` per un frontend; usa campi di dominio per un servizio. Le risposte sono limitate a 64 KiB; la diagnostica non include mai i corpi delle risposte né le query string degli URL. Le credenziali negli URL vengono rifiutate.

Per un worker in background classico, dichiara un probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Segnala **dopo il reale completamento del lavoro**, non su un timer indipendente da quel lavoro:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

I fallimenti devono pubblicare `unhealthy` con i check falliti nominati e un suggerimento per il ripristino. Un report iniziale `degraded` può spiegare che il primo ciclo è ancora in sospeso. Attendi ogni scrittura; l'helper sostituisce atomicamente un file con permessi 0600. È un no-op al di fuori del supervisor quando non è configurato alcun percorso di report. Non esiste alcun heartbeat healthy automatico. Imposta il limite di freschezza in modo da coprire il lavoro effettivo più il suo normale intervallo di inattività; un report mancante, obsoleto, malformato o con timestamp futuro fa fallire la readiness.

Omnitron passa `OMNITRON_HEALTH_FILE` (risolto rispetto alla `cwd` dell'applicazione) e un nuovo `OMNITRON_RUN_ID` a ciascun avvio classico. I wrapper devono ereditare queste variabili. Un report proveniente da un avvio precedente viene rifiutato. Altri linguaggi possono pubblicare atomicamente lo stesso contratto JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` è il tempo Unix in millisecondi al completamento; usa l'orario effettivo, non questo esempio. I report accettano da 1 a 32 check nominati e al massimo 64 KiB. Link simbolici e file speciali vengono rifiutati. Un fallimento complessivo non può essere nascosto da check superati. I worker bootstrap utilizzano l'hook di salute di Titan anziché i file heartbeat.

Le misurazioni sono guidate dalla domanda dei lettori di stato di salute. Letture concorrenti condividono un probe; i risultati vengono memorizzati in cache per `intervalMs` (5 secondi per impostazione predefinita). Una modifica alla configurazione o un nuovo avvio invalida tale cache. Le transizioni di stato producono eventi di log del demone `application.readiness.changed`. Il comando CLI `health`, i probe `health-check` dichiarati e Console utilizzano queste stesse misurazioni. Dopo aver aggiunto una dichiarazione heartbeat, riavvia il relativo worker per ricevere le variabili del canale.

### Release immutabili {#immutable-releases}

Un operatore può aggiungere la readiness HTTP senza modificare una release installata. Nel file `~/.omnitron/config.json` del nodo, `applicationReadiness` mappa i nomi esatti e qualificati delle applicazioni allo stesso contratto di probe. Ad esempio:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Unisci questo campo nella configurazione esistente del demone; non sostituire le altre impostazioni. Un riavvio controllato del demone lo attiva. Wildcard e iniezione di heartbeat vengono rifiutati. Si tratta di un fallback quando l'applicazione non ha una dichiarazione di readiness; una dichiarazione appartenente all'applicazione ha la precedenza. La salute di dominio nativa viene sempre preservata. Una nuova release dell'applicazione dovrebbe dichiarare il proprio contratto, consentendo la rimozione di questo fallback dell'operatore durante il normale rollout.

## Stato dei container e intento dello stack {#container-state-and-stack-intent}

L'indicatore Docker legge Docker e il registro locale degli stack. I container di uno stack locale abilitato o in esecuzione sono obbligatori: container mancanti o fermi fanno fallire il controllo di salute. Gli healthcheck in stato unhealthy o starting restano visibili. Un container arrestato in modo pulito di uno stack locale noto disabilitato viene segnalato come intenzionalmente inattivo; il suo vecchio healthcheck fallito non viene trattato come un fallimento attuale. Questo controllo non avvia, elimina né ricrea mai container. Un container fermo omesso dall'**inventario corrente del reconciler** del proprio stack attivo viene segnalato come dismesso. La sola corrispondenza del nome dello stack non basta a dimostrare la dismissione. Un container dismesso ancora in esecuzione resta un avviso e i container obbligatori mancanti continuano a fallire.

Un'ownership sconosciuta costituisce un avviso, non la prova che un container sia superfluo. Configurazioni non caricate, stack non registrati e letture fallite dello stato desiderato restano espliciti. Ispeziona la configurazione del progetto, l'avvio dello stack e i log dei container prima di modificare l'intento. L'indisponibilità di Docker fa fallire l'indicatore anche quando uno stato del reconciler in cache dichiarava la readiness. Tutti i motivi di fallimento simultanei vengono conservati.

## Readiness di dominio {#domain-readiness}

Lo stato del processo e la readiness rispondono a domande diverse. `online` significa che il processo supervisionato è in esecuzione. Un worker con un event loop funzionante può comunque non essere in grado di effettuare il commit dei dati o completare la propria operazione di business.

Implementa `hooks.onHealthCheck(app)` nel bootstrap e restituisci il contratto pubblico `AppHealthAnswer`:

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

Nomina la dipendenza o lo stream fallito. Includi il codice di errore stabile, la condizione osservata, l'effetto sul servizio e la verifica successiva utile. Restituisci queste informazioni in `checks[].message`; un oggetto privato `details` non viene inoltrato come check diagnostico. Il demone prepone i nomi di applicazione/processo e trasporta gli stessi messaggi a `omnitron health <app>` e alla vista sullo stato di salute dell'applicazione in Console.

- Verifica il lavoro riuscito e la freschezza dei dati, non la sola connettività. Redis può rispondere a `PING` rifiutando al contempo le scritture per OOM; un collector può ricevere eventi senza effettuarne il commit di alcuno.
- Tieni conto di ogni stream obbligatorio. Risultati mancanti, cicli obsoleti e risposte illeggibili non devono diventare healthy tramite una lista vuota o uno stato predefinito.
- Preserva il verdetto di fallimento di un worker quando adatti un formato di salute precedente. Non promuoverlo solo perché l'adattatore non riesce a identificarne la causa.
- Registra le transizioni di fallimento e ripristino con il logger strutturato di Titan. Includi l'identità della risorsa e le evidenze, sopprimi i polling healthy invariati ed evita segreti e payload di richiesta grezzi.
- Ripristina lo stato healthy solo dopo il successo del lavoro richiesto. La riconnessione di una sorgente può lasciare una finestra di dati incompleta per diversi minuti; mantieni tale spiegazione finché la finestra non è utilizzabile. Non cancellare le evidenze di fallimento né inventare dati mancanti.

Per aggregare i check di dominio già completati in un unico `AppHealthAnswer` senza ripetere i probe (preservando i fallimenti non critici tollerati), usa `aggregateAppHealth(checks, { running, nonCritical })` esportato da `@omnitron-dev/omnitron/health`.

Per verificare tabelle, colonne e chiavi esterne PostgreSQL obbligatorie durante l'avvio senza includere il runtime del demone Omnitron, importa lo schema checker standalone da `@omnitron-dev/omnitron/readiness` (riesportato da `@omnitron-dev/titan-database/readiness`):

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

Per gli esperimenti registrati, colloca gli adattatori diagnostici al di fuori degli artefatti immutabili dei worker. Verifica gli artefatti fissati prima e dopo l'attivazione e riavvia solo il worker interessato. Il ripristino operativo non deve creare silenziosamente una nuova implementazione sotto un'identità di esperimento esistente.

## Supervisionare la manutenzione con lo stesso contratto di stato di salute {#supervise-maintenance-with-the-same-health-contract}

Dichiara la manutenzione dell'infrastruttura come un'applicazione dell'ecosistema quando richiede un ciclo di vita indipendente. Usa Titan Scheduler per gli intervalli, la prevenzione delle sovrapposizioni e l'arresto. Restituisci verifiche nominate tramite `onHealthCheck`, in modo che la CLI e la Console riportino la stessa policy, l'ultimo tentativo completato, la capacità delle dipendenze e l'azione di ripristino. Un singolo tick dello scheduler non è di per sé prova che l'operazione sia riuscita.

Per una pipeline di stream durevole, una policy di pulizia sicura richiede sia un limite di età sia la conferma di ricezione da parte di ogni gruppo di consumer. Ispeziona le posizioni dei gruppi e le voci in sospeso in modo atomico rispetto all'eliminazione: un limite calcolato da un'osservazione precedente può essere già obsoleto. Rifiuta la pulizia quando manca il consumer del journal richiesto. Limita il lavoro per ciclo e riprova ricalcolando il limite dopo una risposta persa. Imposta per impostazione predefinita un componente di manutenzione riutilizzabile in modalità di sola osservazione; rendi l'eliminazione attiva una policy di deployment esplicita.

Il ripristino della capacità deve rimanere possibile quando le scritture normali vengono rifiutate. Ad esempio, il trimming inline dello stream collegato a `XADD` non può liberare memoria quando Redis rifiuta l'intera scrittura per esaurimento della memoria (OOM). Testa la pulizia indipendente in presenza di quel guasto reale, così come con voci in sospeso, backlog non letto, consumer multipli e creazione di consumer tra osservazione ed esecuzione. Un indicatore di capacità deve leggere il budget di scrittura e preservare la segnalazione del guasto finché il lavoro utile non riprende.

Registra nei log le transizioni di stato e i riepiloghi limitati del lavoro svolto, non ogni polling riuscito. Mostra la modalità di sola osservazione e la pulizia bloccata come readiness degradata, indicando il motivo per cui i dati sono stati trattenuti. Mantieni la manutenzione separata dagli artefatti applicativi immutabili quando la modifica della policy operativa non deve alterare l'implementazione registrata di un esperimento. Documenta anche i limiti di conservazione propri del producer: una guardia di manutenzione non può promettere garanzie più forti rispetto all'intera pipeline.

## Un unico contratto indipendente dal trasporto {#one-transport-independent-contract}

Importa da `@omnitron-dev/omnitron/diagnostics`, oppure da `@omnitron-dev/titan/diagnostics` in un'applicazione Titan standalone.

- `DiagnosticFinding`: `id` stabile, gravità, titolo, evidenze e rimedio opzionale.
- `DiagnosticEvent`: un finding più `eventId`, timestamp, sorgente, stato aperto/risolto e identificatori opzionali di correlazione o risorsa.
- `DiagnosticSink.deliver(event)`: restituisce una ricevuta di accodamento o duplicazione, oppure rifiuta.
- `describeError`: formattazione limitata e sicura rispetto ai cicli delle cause annidate, inclusi `AggregateError` e i codici dei driver di database. `describeError(error, 0, sensitiveValues)` oscura inoltre i valori delle credenziali forniti prima di troncare i messaggi o le cause annidate; usalo quando un errore di un sottoprocesso può includere credenziali come argomenti posizionali.
- `sanitizeDiagnostic`: convalida il contratto, applica un'allowlist ai campi, oscura le forme comuni di credenziali e limita testo ed evidenze prima della consegna.

Invia esclusivamente fatti operativi. L'oscuramento delle credenziali è una misura difensiva, non un'autorizzazione a includere corpi di richieste, dati personali, letterali SQL o metadati arbitrari. Stack trace grezzi, header e oggetti payload non vengono inoltrati dall'adapter.

## Adapter opzionale di notifica Titan {#optional-titan-notification-adapter}

Le integrazioni specifiche per i sistemi di messaggistica sono intenzionalmente separate. Il bridge universale utilizza un trasporto `titan-notifications` configurato, insieme alla sua coda, policy di retry e DLQ. Non crea alcun motore di consegna concorrente e non invia nulla finché non viene esplicitamente collegato e invocato.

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

Registra un consumer prima di pubblicare. I messaggi usano il tipo `operational.diagnostic` e i metadati `schemaVersion: 1`. Il canale predefinito è `diagnostics.operational`; gli eventi critici o di errore richiedono priorità urgente o alta. La deduplicazione utilizza l'identità dell'evento e la transizione con una finestra di trasporto di 24 ore. Riutilizza la stessa identità tra i vari tentativi. Una consegna al di fuori di tale finestra può generare duplicati e i destinatari devono rimanere idempotenti. Una ricevuta di accodamento conferma soltanto la presa in carico da parte del broker. La conferma del consumer, i tentativi e la gestione della DLQ determinano la consegna successiva; non viene garantita alcuna semantica exactly-once end-to-end.

`DiagnosticDeliveryError` indica l'assenza di consumer o una pubblicazione non confermata. Uno stream fallito rifiuta l'intero fan-out, anche se altri stream lo hanno accettato. Riprova con la stessa identità dell'evento: gli stream confermati deduplicano il nuovo tentativo, mentre gli stream falliti possono accettarlo. I guasti di Redis e le conferme non valide non vengono mai conteggiati come duplicati. Le cause di trasporto vengono mantenute con oscuramento delle credenziali, incluso il caso di un error observer che fallisce insieme alla pubblicazione. Ciò consente a un producer durevole esistente di mantenere il proprio record in sospeso finché tutti gli stream corrispondenti non confermano l'evento.

Le chiavi di deduplicazione esplicite preservano la punteggiatura tramite percent-encoding. Durante un aggiornamento, le chiavi precedentemente modificate tramite sostituzione con underscore avviano una nuova finestra di deduplicazione del broker. L'idempotenza del consumer deve coprire i tentativi che attraversano tale confine di deployment.

## Collegare l'outbox degli alert esistente di Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte il payload di `monitoring.alertSink` nel contratto condiviso. Invocalo dal metodo esposto configurato come alert sink. Preserva identità stabili tra i vari tentativi e produce identità di evento distinte per attivazione e risoluzione.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

L'outbox degli alert attualmente recapita le transizioni degli alert critici ai sink configurati. Questo adapter non inoltra automaticamente tutte le righe di log o i finding di runtime. Il suo timestamp registra la ricezione presso l'adapter; l'identità originale dell'alert rimane disponibile per la correlazione. Routing verso i sistemi di messaggistica, credenziali, policy dei destinatari ed escalation sono responsabilità del consumer da aggiungere separatamente.

## Checklist per la failure injection {#failure-injection-checklist}

Testa accesso negato, database irraggiungibile, fallimento del rollback, consumer di alert mancante, gestore di eventi rifiutato e il ripristino dopo ogni guasto transitorio. Verifica la causa originale, lo stato di salute e il codice di uscita, quindi assicurati che i tentativi successivi non ripetano effetti già confermati con commit. Le [garanzie sulle migrazioni](migrations.md) descrivono i confini delle transazioni e dei checksum utilizzati da tutti i livelli del framework.


## Esaurimento dello storage e ownership dell'esecuzione {#storage-exhaustion-and-execution-ownership}

Una scrittura di stato in background fallita viene rilevata immediatamente e trattenuta dal resident owner. Non diventa una promise rejection non gestita. Gli snapshot dell'owner riportano le scritture in sospeso, il conteggio delle scritture fallite e l'errore di persistenza corrente; `execution.state-persistence` rende disponibile lo stesso finding nello stato di salute della CLI e della Console. Uno snapshot **completo** riuscito successivamente o uno svuotamento può ripristinare la durabilità dello stato corrente. Fino ad allora, il flush dello stato dell'owner viene rifiutato e un arresto pulito non può essere certificato.

L'indicatore di stato di salute `log-sinks` segnala i guasti delle destinazioni backend e le lacune di byte. `execution.log-sinks` riporta le evidenze equivalenti del resident owner. I journal integri continuano a ricevere record quando un'altra destinazione è piena. Le scritture successive riuscite non cancellano i byte precedenti non confermati o scartati, e il testo personalizzato degli errori di trasporto viene escluso dalla risposta sullo stato di salute. Ispeziona la capacità dei sink e i journal conservati prima di affermare la completezza storica dei dati.

Un codice di uscita pari a zero del backend non dimostra da solo un arresto intenzionale della piattaforma. Quando l'owner non è più attivo, il supervisore richiede una ricevuta `clean:true` corrispondente al PID dell'owner osservato e all'avvio corrente dell'host prima di terminare nello stato arrestato. Una ricevuta sporca, mancante o obsoleta mantiene il guardian bloccato con un motivo di riconciliazione; non avvia mai un altro owner sopra processi applicativi ancora attivi. Se il file di stato proprio del supervisore non può essere scritto, il suo stato privato trattiene in memoria tale errore di persistenza.

Sui master gestiti con `storageRoots` virtuali, `ControllerMetricsStorage` protegge le riserve dell'host posticipando le scritture delle metriche su PostgreSQL al di sotto della soglia di riserva `1/16` (mantenendo attivi gli sweep di conservazione) e limitando la frequenza dei gauge periodici ripetuti (`sampledOut` rispetto a `droppedSamples`; vedi [protezione delle riserve dell'host virtuale](./observability.md#virtual-host-reserve-protection)). Gli scheduler batch attendibili supportati da [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) sollevano `StorageJournalFullError` (`reason: 'limit' | 'storage'`) quando viene raggiunta la quota del journal o il limite degli slot, trattengono le prenotazioni versionate pronte attraverso i rifiuti per capacità esaurita fino al ritiro verificato tramite `declineReady`, espongono `recoverCommitted` (con assegnazione opzionale esclusiva della sessione del destinatario tramite `guardStorageRecovery` / `readStorageRecovery` e `storageRecoveryDigest`), ricevute di commit opzionali con `retainCommit: true` (`readCommitted` e `acknowledgeStorageCommit` che condividono 256 slot del controller), oltre ai metodi di sola lettura `readObligation` e `readClaim` (per le approvazioni `storage-job/2` con evidenze) su `TrustedJournal`, riconciliano gli invii interrotti tramite `reconcile(id)` sull'handle `bindStorageJob(...)` senza emettere nuove prenotazioni e collegano worker attendibili dedicati tramite `@omnitron-dev/omnitron/storage-bootstrap`.
