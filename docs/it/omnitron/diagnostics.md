---
id: "it/omnitron/diagnostics"
slug: "/it/docs/omnitron/diagnostics"
title: "Diagnostica operativa"
description: "Interpreta un riscontro diagnostico, tracciane le evidenze e verifica il ripristino nella CLI o nella Console."
locale: "it"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# Diagnostica operativa {#operational-diagnostics}

Un riscontro diagnostico deve indicare cosa ha fallito, cosa è stato osservato e cosa può ripristinare il servizio. Omnitron utilizza lo stesso contratto per i riscontri nei comandi, nello stato di integrità del runtime e negli adapter di notifica. La cattura non equivale al ripristino e l'accettazione da parte del broker non significa che una persona abbia ricevuto il messaggio.

`doctor` verifica lo schema completo del database interno, inclusa la tabella `metrics_samples` di Titan. Il typecheck dei test normali verifica che l'elenco delle tabelle richieste copra sia le tabelle ereditate dai moduli sia quelle proprie di Omnitron. Una tabella delle metriche mancante è un riscontro di database, non un grafico vuoto in buono stato.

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

`doctor --volumes-only` ispeziona su richiesta i volumi montati sull'host (raggruppando per impronta del socket, dispositivo e ID del filesystem, segnalando `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`), `--compare-volumes <file>` calcola le differenze rispetto a uno snapshot salvato dei volumi (`infra.volume-comparison`), e `--storage-job <file>` (mutuamente esclusivo con `--compare-volumes`) verifica un JSON locale `StorageJobPolicy` rispetto a una lettura di `OmnitronInfra.observeStorage()` senza riservare spazio né verificare le scritture (`data.jobCoverage`, `writeVerified: false`, riscontro `infra.storage-job` in caso di copertura incompleta; `data.complete` continua a riflettere solo i controlli integrati).

La diagnostica dei nodi nella Console mostra gli stessi indicatori di integrità della CLI. L'indicatore `runtime-diagnostics` conserva i guasti di runtime irrisolti. Espandi **Evidenze e ripristino** per visualizzare le cause, il numero di occorrenze e i passaggi successivi; il link ai log mantiene il nodo selezionato. Il cambio di nodo cancella immediatamente le letture del nodo precedente. La finestra di dialogo mostra uno stato di caricamento finché il nodo selezionato non risponde e una richiesta precedente non può sovrascrivere un controllo più recente.

| Confine di guasto | Evidenze e risposta |
| --- | --- |
| Processo applicativo | Titan classifica gli errori operativi e controlla l'arresto; Omnitron supervisiona lo stato del processo e acquisisce i log |
| Processo daemon | Rejection non gestite, eccezioni non catturate ed errori di avvio producono diagnostiche strutturate e oscurate |
| Lavoro pianificato | Pulizia delle sessioni, metriche, valutazione degli alert, heartbeat della flotta, rotazione dei log e replica mantengono lo stato di errore fino a un'esecuzione riuscita |
| Dipendenze di avvio | Migrazioni fallite, registrazione dello scheduler mancante, telemetria, tracce ed elezione del leader rimangono visibili nello stato di integrità |
| Database | Rifiuti di query, cause annidate, codici del driver, errori di transazione/rollback e integrità delle migrazioni restano distinguibili |
| Osservatori di eventi | I guasti asincroni regolari e wildcard raggiungono il chiamante; i guasti degli osservatori del ciclo di vita delle notifiche degradano l'integrità senza reinviare i messaggi già recapitati |
| Recapito degli alert | L'outbox degli alert esistente conserva le transizioni in sospeso e registra gli errori di recapito, inclusi i consumer assenti |
| Trasporto delle notifiche | L'adapter diagnostico distingue tra in coda, duplicato, consumer non disponibile e pubblicazione fallita |

Lo stato di integrità del runtime è una proiezione limitata di questo processo daemon, non un secondo archivio persistente di eventi. Mantiene al massimo 100 codici diagnostici attivi e conta le ripetizioni. Il log del daemon è il registro persistente. I record espulsi vengono segnalati come perdita di copertura della proiezione; il riavvio azzera lo stato locale del processo, non il log. I guasti non gestiti non vengono dichiarati automaticamente ripristinati. I job periodici azzerano il proprio riscontro solo dopo la successiva esecuzione riuscita.

Il confine di emergenza su stderr utilizza scritture sincrone native. Un disco pieno, una pipe chiusa o un descrittore non scrivibile non possono emettere un errore di stream non gestito e terminare il processo proprietario mentre sta segnalando un altro guasto. Le scritture fallite conservano il proprio conteggio, l'ultimo errore e il timestamp nello stato di integrità `runtime-diagnostics`, anche dopo la risoluzione del riscontro originale. Questi record rimangono in memoria limitata; uno storage non disponibile implica che non siano registrati in modo durevole. Il successivo tentativo di output riuscito cancella l'errore di output corrente, mentre il conteggio dei guasti rimane. Lo stato di integrità del sink del logger di Titan e il journal durevole dei log segnalano i propri errori asincroni e le conferme di commit; l'accettazione di una chiamata di log non dimostra la persistenza.

Il monitor dei processi osserva le eccezioni senza sostituire la politica di arresto di Titan. Un'eccezione fatale non diventa sicura per il fatto di essere registrata nei log. Inoltre, uno stato integro non dimostra la correttezza dell'applicazione: registra i controlli di integrità di dominio e monitorane la copertura. I daemon più vecchi privi dell'indicatore di runtime appaiono in `doctor` come copertura non esaminata.

## Un host in esecuzione con un disco guasto {#host-storage-health}

*Disponibile da Omnitron 0.4.15.*

Un server può continuare a rispondere alle richieste dopo aver perso un lato di un mirror a due dischi. Il disco rimanente serve letture e scritture, ma un ulteriore guasto può mettere offline l'array. Un grafico dello spazio libero o un controllo di integrità applicativo riuscito non può dirti quante copie dei dati rimangono.

Ogni daemon Linux legge il proprio inventario di storage del kernel all'intervallo di monitoraggio. La regola integrata **Storage Linux degradato** apre un alert critico al primo guasto confermato. Per un mirror RAID1, nello stesso incidente possono comparire queste tre osservazioni.

| Osservazione del kernel | Interpretazione dell'operatore |
| --- | --- |
| `md0` segnala `degraded=1` e uno su due membri sincronizzato | Il mirror ha perso la ridondanza. |
| `nvme1` segnala `state=dead` | Linux non può più utilizzare quel controller. |
| `nvme1n1` segnala `sectors=0` | Il namespace attualmente non espone alcuna capacità utilizzabile. |

Apri **Alert** per identificare il nodo che segnala l'evento. Con l'accesso in lettura al sistema, **Ispeziona storage** ti porta direttamente alla scheda **Storage** di quell'host. Usa `omnitron --json system --node <node-id>` per ottenere gli stessi dati tramite la mesh autenticata. Un guasto del kernel identifica i dispositivi interessati. Un tecnico hardware può usare queste osservazioni per distinguere un'unità guasta da problemi allo slot, al controller o all'alimentazione.

I campioni ripetuti aggiornano lo stesso incidente. Un nodo disconnesso, un dispositivo illeggibile o un mirror ancora in ricostruzione non possono confermare il ripristino. Una volta che il daemon osserva il ripristino dei dispositivi interessati o dei relativi mirror associati, registra una transizione risolta. Il daemon di origine invia le transizioni critiche attraverso il proprio sink di alert configurato. Il controller mostra l'incidente quando il nodo si sincronizza. Aggiorna prima il controller, quindi i nodi monitorati. I daemon più vecchi possono segnalare lo spazio libero senza segnalare lo stato di integrità dell'hardware.

## Processo, stato di integrità e prerequisiti di avvio {#process-health-and-start-prerequisites}

`stack list`, `stack status` e la Console mostrano il ciclo di vita del processo separatamente dallo stato di integrità dell'applicazione. **In esecuzione** significa che i processi attesi sono stati osservati online; non dimostra che i rispettivi controlli di dominio siano passati. **Integro**, **Avviso di integrità**, **Non integro** e **Integrità sconosciuta** descrivono tali controlli. Un'applicazione arrestata deliberatamente ha uno stato di integrità **Non in esecuzione**, anziché un errore di probe inventato.

Il dettaglio dello stack conserva l'applicazione, il nodo fisico e i controlli falliti o con avviso. Una replica integra non può nascondere una replica non osservata su un altro nodo. Le misurazioni mancanti e le letture fallite del proprietario o del nodo rimangono sconosciute. I lettori concorrenti dello stack locale condividono un'unica osservazione del proprietario e un processo sostituito durante tale lettura non può ereditare lo stato di integrità del processo precedente. CLI e Console usano la stessa lettura tramite `stackHealthReading` e `healthLabel` da `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prerequisiti di avvio** (`stack diagnose`) è un preflight separato e di sola lettura: spiega cosa richiederebbe o modificherebbe l'avvio. Non avvia le applicazioni e non può stabilire lo stato di integrità di un lancio futuro.

## Proprietà dell'infrastruttura dello stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e la diagnosi dello stack nella Console ispezionano l'autorità di provisioning prima di verificare i servizi dedotti. Per la proprietà dell'infrastruttura `controller` ed `external`, **Proprietà dell'infrastruttura** spiega chi detiene la proprietà del provisioning/delle migrazioni e **Connessioni applicative** rimane **sconosciuto** finché la raggiungibilità degli endpoint, le credenziali e lo schema non siano stati effettivamente verificati. Il nodo non crea database o container sostitutivi per rendere verde tale lettura. Dichiarazioni di infrastruttura in conflitto o un binding di origine del controller mancante bloccano la diagnosi con un motivo di configurazione. Consulta [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

## Connessione RPC e replica {#rpc-connection-and-replication}

Esegui `omnitron node check <id>` o apri **Nodi → Diagnostica**. Entrambi utilizzano la
stessa lettura della connessione. Un'applicazione in esecuzione, una macchina raggiungibile tramite SSH e una
sessione RPC autenticata funzionante sono osservazioni distinte.

Le viste di stack e release segnalano **Inventario osservato** o **Inventario non disponibile**.
Quest'ultimo stato indica che il controller non è riuscito a leggere l'ownership dell'applicazione; non
dimostra che l'host o il trasporto siano offline. La topologia conserva quel nodo come
**sconosciuto** e `stack status` segnala il suo inventario come **non osservato**. Usa la
diagnostica del nodo per distinguere un errore di connessione da un proprietario del processo
non disponibile; la replica può rimanere attiva anche mentre l'inventario delle applicazioni non è disponibile.

| Osservazione | Significato e passo successivo |
| --- | --- |
| Connesso direttamente / tramite SSH | Heartbeat RPC recente e credenziale di servizio verificata; controlla la replica separatamente |
| Apertura / autenticazione in corso | La creazione della connessione è in corso |
| Disconnesso / nuovo tentativo | Leggi l'errore di trasporto, l'errore di pulizia, l'ora del prossimo tentativo e il numero di tentativi |
| Heartbeat obsoleto | La raggiungibilità attuale è sconosciuta; un vecchio ping riuscito non indica lo stato di salute attuale |
| Recupero in corso | La consegna è attiva, ma la voce in sospeso più vecchia ha almeno 60 secondi |
| Consegna attiva, età non disponibile | Un nodo precedente segnala gli acknowledgement ma non può dimostrare l'età della coda; aggiornalo per verificare il ritardo |
| Replica in ritardo | Ci sono voci in attesa e non è arrivato alcun acknowledgement da 60 secondi |
| Replica in errore | Ispeziona l'errore di lettura, ingestione o acknowledgement segnalato; le voci in coda restano in sospeso |
| Replica sconosciuta | Non è disponibile alcuna connessione autenticata recente né una lettura aggiornata della replica |

Il master effettua normalmente il pull ogni 15 secondi. **Sincronizzato** indica una coda vuota.
**Al passo** richiede sia un acknowledgement recente sia una voce in sospeso più vecchia
inferiore a 60 secondi. Un acknowledgement recente da solo non può dimostrarlo: un backlog ampio e vecchio
può essere ancora in fase di recupero. I nodi precedenti privi di evidenza sull'età della coda mostrano
**consegna attiva, età della coda non disponibile**, anziché uno stato di sincronizzazione verde.
Il dettaglio diagnostico include `oldestPendingAgeMs`, `lastSyncAgeMs` locale al nodo
(per evitare clock skew) e `deliveryRatePerSecond` su una finestra mobile di 60 secondi,
includendo il tempo di inattività. Contribuiscono solo le righe appena confermate; gli acknowledgement
duplicati non aggiornano l'avanzamento. Gli errori di lettura del database si propagano come
non disponibili, mai come coda vuota. Il campo legacy `connected` dello slave
rappresenta il suo canale push opzionale e non costituisce prova sulla replica guidata dal
master. Una richiesta di stato fallita viene mostrata come **non disponibile**, con la relativa motivazione.

Il relay di telemetria opzionale ha una propria osservazione esplicita, interpretata
in modo identico da CLI e Console tramite `relayReading(data)` da
`@omnitron-dev/omnitron/relay-reading`. Un controller che utilizza
un aggregatore di database locale segnala **database locale** senza richiedere un trasporto
remoto. Un relay fermo, una destinazione mancante, un errore di trasporto o voci scartate
restano visibili. I worker segnalano **non applicabile** perché i loro log e le loro
metriche utilizzano l'outbox di replica durevole; ispeziona le relative evidenze di acknowledgement
sopra riportate. Questa è una risposta esplicita del nodo, mai un'inferenza ricavata dall'assenza di un errore
di servizio. I nodi precedenti privi di questo contratto, le autenticazioni fallite e le letture fallite
rimangono **non disponibili** con una motivazione, senza contatori fittizi a perdita zero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Gli eventi di disconnessione di Netron e gli errori di heartbeat attivano la riconnessione con backoff
da 5 secondi a 2 minuti. La pulizia del peer e del tunnel SSH viene eseguita in modo indipendente e
ha una scadenza combinata di cinque secondi, così una chiusura bloccata non può disabilitare i nuovi tentativi.
Una connessione sostitutiva esegue nuovamente l'autenticazione. `authenticated` diventa true solo
dopo che quel peer accetta la credenziale di servizio e si reimposta alla disconnessione. Le risposte del vecchio peer non possono
sovrascriverne lo stato né confermare nuovo lavoro. Le operazioni RPC non vengono rieseguite
implicitamente; solo le operazioni esplicitamente ritentabili e idempotenti attivano il retry.

`OmnitronNodes.getMeshStatus()` include `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` e `lastPullAt`. Questi timestamp descrivono
osservazioni, non garanzie tra un polling e l'altro. Console aggiorna una finestra di dialogo diagnostica
aperta ogni cinque secondi e mette in pausa le richieste mentre è nascosta o occupata.

## Servizi classici e lavoro completato {#classic-services-and-completed-work}

Le applicazioni avviate tramite `script` dichiarano `readiness` nella propria voce di
ecosistema. Senza di essa restano in stato `degraded` con `readiness_not_configured`:
`online` da solo non stabilisce la readiness. Le applicazioni con bootstrap nativo utilizzano
`hooks.onHealthCheck`; probe HTTP opzionali possono integrare quel verdetto.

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

Un probe HTTP richiede lo status atteso (200 per impostazione predefinita), rifiuta i redirect
e opzionalmente verifica la corrispondenza esatta dei campi JSON di primo livello. Questo verifica un contratto
dichiarato, non tutte le operazioni di business. Usa `/` senza `expect` per un frontend;
usa campi di dominio per un servizio. Le risposte sono limitate a 64 KiB; la diagnostica
non include mai i body delle risposte né le query string degli URL. Le credenziali negli URL vengono rifiutate.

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

I guasti devono pubblicare `unhealthy` con controlli falliti nominati e un suggerimento per il ripristino.
Un report iniziale `degraded` può spiegare che il primo ciclo è ancora in sospeso.
Attendi ogni scrittura; l'helper sostituisce atomicamente un file con modalità 0600. È una no-op
al di fuori del supervisor quando non è configurato alcun percorso di report. Non esiste alcun heartbeat
sano automatico. Imposta il limite di freschezza in modo da coprire il lavoro effettivo più il suo normale
intervallo di inattività; un report mancante, obsoleto, malformato o futuro fa fallire la readiness.

Omnitron passa `OMNITRON_HEALTH_FILE` (risolto rispetto alla `cwd` dell'applicazione)
e un nuovo `OMNITRON_RUN_ID` a ogni avvio classico. I wrapper devono ereditare queste
variabili. Un report proveniente da un avvio precedente viene rifiutato. Altri linguaggi possono
pubblicare atomicamente lo stesso contratto JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` è l'ora Unix in millisecondi al completamento; usa l'ora effettiva,
non questo esempio. I report accettano da 1 a 32 controlli nominati e al massimo 64 KiB. I symlink
e i file speciali vengono rifiutati. Un fallimento complessivo non può essere nascosto da controlli
superati. I worker bootstrap utilizzano l'hook di salute di Titan anziché i file di heartbeat.

Le misurazioni sono guidate dalla domanda dei lettori dello stato di salute. Le letture concorrenti condividono un
probe; i risultati vengono memorizzati nella cache per `intervalMs` (5 secondi per impostazione predefinita). Una modifica alla
configurazione o un nuovo avvio invalida tale cache. Le transizioni di stato producono
eventi di log del demone `application.readiness.changed`. La CLI `health`, i probe
`health-check` dichiarati e Console utilizzano queste stesse misurazioni. Dopo aver aggiunto una
dichiarazione heartbeat, riavvia il relativo worker per ricevere le variabili di canale.

### Release immutabili {#immutable-releases}

Un operatore può aggiungere la readiness HTTP senza modificare una release installata. Nel
file `~/.omnitron/config.json` del nodo, `applicationReadiness` mappa i nomi esatti qualificati delle app
allo stesso contratto di probe. Ad esempio:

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
vengono rifiutati. Questa è una soluzione di fallback quando l'applicazione non ha una dichiarazione di readiness;
una dichiarazione appartenente all'applicazione ha la precedenza. La salute di dominio nativa
viene sempre preservata. Una nuova release dell'applicazione dovrebbe dichiarare il proprio
contratto, consentendo la rimozione di questo fallback dell'operatore durante il normale rollout.

## Stato dei container e intento dello stack {#container-state-and-stack-intent}

L'indicatore Docker legge Docker e il registro locale degli stack. I container di uno
stack locale abilitato o in esecuzione sono obbligatori: container mancanti o fermi fanno fallire
lo stato di salute. Gli healthcheck unhealthy o in fase di avvio restano visibili. Un container fermato in modo pulito
appartenente a uno stack locale disabilitato noto viene segnalato come intenzionalmente inattivo;
il suo vecchio healthcheck fallito non viene trattato come un guasto attuale. Questo non
avvia, elimina né ricrea mai i container. Un container fermo omesso dall'**inventario
attuale del reconciler** del suo stack attivo viene segnalato come ritirato. La sola corrispondenza
del nome dello stack non può dimostrare il ritiro. Un container ritirato ancora in esecuzione
rimane un avviso e i container obbligatori mancanti continuano a fallire.

Un'ownership sconosciuta è un avviso, non la prova che un container sia superfluo.
La configurazione non caricata, gli stack non registrati e le letture fallite dello stato desiderato rimangono
espliciti. Ispeziona la configurazione del progetto, l'avvio dello stack e i log del container prima di
modificare l'intento. L'indisponibilità di Docker fa fallire l'indicatore anche quando uno stato del
reconciler memorizzato nella cache dichiarava la readiness. Tutti i motivi di fallimento simultanei vengono conservati.

## Readiness di dominio {#domain-readiness}

Lo stato del processo e la readiness rispondono a domande diverse. `online` significa che il
processo supervisionato è in esecuzione. Un worker con un event loop funzionante può comunque non
essere in grado di effettuare il commit dei dati o completare la propria operazione di business.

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
osservata, l'effetto sul servizio e il controllo successivo utile. Restituiscili in
`checks[].message`; un oggetto `details` privato non viene inoltrato come controllo diagnostico.
Il demone aggiunge come prefisso i nomi dell'applicazione e del processo e trasporta gli stessi
messaggi verso `omnitron health <app>` e la vista sullo stato di salute dell'applicazione di Console.

- Verifica il lavoro riuscito e la freschezza, non la sola connettività. Redis può rispondere a
  `PING` rifiutando al contempo le scritture per OOM; un collector può ricevere eventi senza
  effettuarne il commit di alcuno.
- Rendi conto di ogni stream obbligatorio. Risultati mancanti, cicli obsoleti e risposte
  illeggibili non devono diventare sani tramite una lista vuota o uno stato predefinito.
- Preserva il verdetto di fallimento di un worker quando adatti una struttura di salute precedente. Non
  promuoverlo perché l'adapter non riesce a identificare la causa.
- Registra nei log le transizioni di guasto e ripristino con il logger strutturato di Titan. Includi
  l'identità della risorsa e le evidenze, sopprimi i polling sani invariati ed evita
  segreti e payload grezzi delle richieste.
- Ripristina lo stato sano solo dopo che il lavoro richiesto ha successo. La riconnessione di una sorgente
  può lasciare incompleta una finestra di dati per diversi minuti; mantieni tale spiegazione
  finché la finestra non è utilizzabile. Non cancellare le evidenze di errore né inventare dati mancanti.

Per aggregare controlli di dominio già completati in un unico `AppHealthAnswer` senza
ripetere i probe (preservando i fallimenti non critici tollerati), usa
`aggregateAppHealth(checks, { running, nonCritical })` esportato da
`@omnitron-dev/omnitron/health`.

Per verificare tabelle, colonne e chiavi esterne PostgreSQL obbligatorie durante l'avvio
senza includere il runtime del demone Omnitron, importa il checker di schema
autonomo da `@omnitron-dev/omnitron/readiness` (riesportato da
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

Per gli esperimenti registrati, posiziona gli adapter diagnostici al di fuori degli artefatti immutabili
del worker. Verifica gli artefatti fissati prima e dopo l'attivazione e riavvia
solo il worker interessato. Il ripristino operativo non deve creare silenziosamente una nuova
implementazione sotto l'identità di un esperimento esistente.

## Supervisionare la manutenzione con lo stesso contratto di integrità {#supervise-maintenance-with-the-same-health-contract}

Dichiara la manutenzione dell'infrastruttura come un'applicazione dell'ecosistema quando necessita di un ciclo di vita indipendente. Usa Titan Scheduler per gli intervalli, la prevenzione delle sovrapposizioni e lo spegnimento. Restituisci controlli nominali tramite `onHealthCheck`, in modo che la CLI e la Console riportino la stessa policy, l'ultimo tentativo completato, la capacità delle dipendenze e l'azione di ripristino. Un tick dello scheduler da solo non dimostra che l'operazione sia riuscita.

Per una pipeline di stream durevole, una policy di pulizia sicura richiede sia un limite temporale sia la conferma di ricezione da parte di ogni consumer group. Ispeziona le posizioni dei gruppi e le voci pendenti in modo atomico rispetto all'eliminazione: un limite calcolato da un'osservazione precedente può essere già obsoleto. Rifiuta la pulizia quando manca il consumer del journal richiesto. Limita il carico di lavoro per ciclo e riprova ricalcolando il limite dopo una risposta persa. Imposta come comportamento predefinito la modalità di sola osservazione per un componente di manutenzione riutilizzabile; rendi l'eliminazione attiva una policy di distribuzione esplicita.

Il recupero della capacità deve rimanere possibile anche quando le scritture normali vengono rifiutate. Ad esempio, il trimming inline dello stream associato a `XADD` non può liberare memoria quando Redis rifiuta l'intera scrittura con OOM. Testa la pulizia indipendente in presenza di quel guasto reale, così come in presenza di voci pendenti, backlog non letto, più consumer e creazione di consumer tra l'osservazione e l'esecuzione. Un indicatore di capacità deve leggere il budget di scrittura e preservare la segnalazione del guasto finché il lavoro utile non riprende.

Registra nei log le transizioni di stato e i riepiloghi limitati del lavoro svolto, non ogni polling riuscito. Mostra la modalità di sola osservazione e la pulizia bloccata come readiness degradata, indicando il motivo per cui i dati sono stati trattenuti. Mantieni la manutenzione separata dagli artefatti applicativi immutabili quando la modifica della policy operativa non deve alterare l'implementazione registrata di un esperimento. Documenta anche i limiti di conservazione propri del producer: un meccanismo di protezione della manutenzione non può promettere garanzie più forti dell'intera pipeline.

## Un contratto indipendente dal trasporto {#one-transport-independent-contract}

Importa da `@omnitron-dev/omnitron/diagnostics`, oppure da `@omnitron-dev/titan/diagnostics` in un'applicazione Titan autonoma.

- `DiagnosticFinding`: `id` stabile, gravità, titolo, evidenze ed eventuale rimedio opzionale.
- `DiagnosticEvent`: un finding più `eventId`, timestamp, sorgente, stato aperto/risolto e identificatori opzionali di correlazione o di risorsa.
- `DiagnosticSink.deliver(event)`: restituisce una ricevuta di accodamento o duplicato, oppure rifiuta.
- `describeError`: formattazione limitata e sicura rispetto ai cicli delle cause annidate, inclusi `AggregateError` e i codici dei driver di database. `describeError(error, 0, sensitiveValues)` oscura anche i valori delle credenziali forniti prima di troncare i messaggi o le cause annidate; usalo quando un errore di un sottoprocesso può includere credenziali come argomenti posizionali.
- `sanitizeDiagnostic`: valida il contratto, filtra i campi tramite allowlist, oscura le forme comuni di credenziali e limita il testo e le evidenze prima della consegna.

Invia esclusivamente fatti operativi. L'oscuramento delle credenziali è una misura difensiva, non un permesso per includere corpi delle richieste, dati personali, letterali SQL o metadati arbitrari. Stack trace grezzi, header e oggetti payload non vengono inoltrati dall'adapter.

## Adapter di notifica Titan opzionale {#optional-titan-notification-adapter}

Le integrazioni specifiche per i sistemi di messaggistica sono deliberatamente separate. Il bridge universale utilizza un trasporto `titan-notifications` configurato, insieme alla sua coda, policy di retry e DLQ. Non crea alcun motore di consegna concorrente e non invia nulla finché non viene esplicitamente collegato e invocato.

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

Registra un consumer prima di pubblicare. I messaggi usano il tipo `operational.diagnostic` e i metadati `schemaVersion: 1`. Il canale predefinito è `diagnostics.operational`; gli eventi critici o di errore richiedono priorità urgente o alta. La deduplicazione utilizza l'identità dell'evento e la transizione con una finestra di trasporto di 24 ore. Riutilizza la stessa identità tra i tentativi successivi. La consegna al di fuori di tale finestra può produrre duplicati e i destinatari devono rimanere idempotenti. Una ricevuta di accodamento conferma soltanto la ricezione da parte del broker. La conferma del consumer, i retry e la gestione della DLQ determinano la consegna successiva; non viene rivendicata alcuna garanzia exactly-once end-to-end.

`DiagnosticDeliveryError` indica l'assenza di consumer o una pubblicazione non confermata. Uno stream in errore rifiuta l'intero fan-out, anche se altri stream lo hanno accettato. Riprova con la stessa identità dell'evento: gli stream confermati deduplicano il nuovo tentativo, mentre quelli falliti possono accettarlo. I guasti di Redis e le conferme non valide non vengono mai conteggiati come duplicati. Le cause legate al trasporto vengono conservate con oscuramento delle credenziali, incluso un eventuale error observer che fallisca insieme alla pubblicazione. Ciò consente a un producer durevole esistente di mantenere il proprio record pendente finché tutti gli stream corrispondenti non confermano l'evento.

Le chiavi di deduplicazione esplicite preservano la punteggiatura tramite percent-encoding. Durante l'aggiornamento, le chiavi precedentemente modificate tramite sostituzione con underscore avviano una nuova finestra di deduplicazione sul broker. L'idempotenza del consumer deve coprire i retry che attraversano tale confine di distribuzione.

## Collegare l'alert outbox esistente di Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte il payload di `monitoring.alertSink` nel contratto condiviso. Chiamalo dal metodo esposto configurato come tuo alert sink. Preserva identità stabili tra i tentativi e produce identità di evento distinte per attivazione e risoluzione.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Attualmente l'alert outbox recapita le transizioni degli avvisi critici ai sink configurati. Questo adapter non inoltra automaticamente tutte le righe di log o i finding di runtime. Il suo timestamp registra la ricezione presso l'adapter; l'identità originale dell'avviso rimane disponibile per la correlazione. Instradamento verso i sistemi di messaggistica, credenziali, policy dei destinatari ed escalation sono responsabilità del consumer da aggiungere separatamente.

## Checklist per la failure-injection {#failure-injection-checklist}

Testa l'accesso negato, un database irraggiungibile, un errore di rollback, un consumer di avvisi mancante, un gestore di eventi rifiutato e il ripristino dopo ogni guasto transitorio. Verifica la causa originale, lo stato di integrità e il codice di uscita, quindi assicurati che i retry non ripetano effetti già confermati. Le [garanzie di migrazione](migrations.md) descrivono i confini di transazione e checksum utilizzati da tutti i livelli del framework.


## Esaurimento dello spazio di archiviazione e proprietà dell'esecuzione {#storage-exhaustion-and-execution-ownership}

Una scrittura di stato in background fallita viene osservata immediatamente e trattenuta dal proprietario residente. Non diventa una unhandled promise rejection. Gli snapshot del proprietario segnalano le scritture pendenti, il conteggio delle scritture fallite e l'errore di persistenza corrente; `execution.state-persistence` rende disponibile lo stesso finding nello stato di integrità della CLI e della Console. Uno snapshot **completo** o uno svuotamento successivo riuscito può ripristinare la durabilità dello stato corrente. Fino ad allora, il flush dello stato del proprietario rifiuta l'operazione e uno spegnimento pulito non può essere certificato.

L'indicatore di integrità `log-sinks` segnala i guasti delle destinazioni backend e le lacune di byte. `execution.log-sinks` segnala le evidenze equivalenti del proprietario residente. I journal integri continuano a ricevere record quando un'altra destinazione è piena. Le scritture successive riuscite non cancellano i byte precedenti non confermati o scartati, e il testo personalizzato degli errori di trasporto è escluso dalla risposta di integrità. Ispeziona la capacità del sink e i journal conservati prima di formulare qualsiasi affermazione sulla completezza storica.

Un codice di uscita pari a zero del backend da solo non dimostra uno spegnimento intenzionale della piattaforma. Quando il proprietario non è più presente, il supervisore richiede una ricevuta `clean:true` corrispondente al PID del proprietario osservato e al boot corrente dell'host prima di terminare come arrestato. Una ricevuta sporca, mancante o obsoleta mantiene il guardian bloccato con un motivo di riconciliazione; non avvia mai un altro proprietario sopra processi applicativi ancora attivi. Se non è possibile scrivere il file di stato proprio del supervisore, il suo stato privato conserva in memoria tale errore di persistenza.

Sui master gestiti con `storageRoots` virtuali, `ControllerMetricsStorage` protegge le riserve dell'host posticipando le scritture delle metriche su PostgreSQL al di sotto della soglia di riserva `1/16` (mantenendo attivi i cicli di pulizia della conservazione) e limitando i gauge periodici ripetuti (`sampledOut` vs `droppedSamples`; vedi [protezione delle riserve dell'host virtuale](./observability.md#virtual-host-reserve-protection)). Gli scheduler batch attendibili supportati da [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) sollevano `StorageJournalFullError` (`reason: 'limit' | 'storage'`) al raggiungimento della quota del journal o del limite di slot, conservano le prenotazioni versionate pronte attraverso i rifiuti per capacità fino al ritiro verificato tramite `declineReady`, espongono `recoverCommitted` oltre alle funzioni di sola lettura `readObligation` e `readClaim` (per le approvazioni `storage-job/2` documentate) su `TrustedJournal`, riconciliano gli invii interrotti tramite `reconcile(id)` sull'handle `bindStorageJob(...)` senza emettere nuove prenotazioni e collegano worker attendibili dedicati tramite `@omnitron-dev/omnitron/storage-bootstrap`.
