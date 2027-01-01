---
id: "it/omnitron/diagnostics"
slug: "/it/docs/omnitron/diagnostics"
title: "Diagnostica operativa"
description: "Interpretare un risultato diagnostico, tracciarne le evidenze e verificare il ripristino da CLI o Console."
locale: "it"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# Diagnostica operativa {#operational-diagnostics}

Una diagnosi deve indicare cosa non ha funzionato, cosa è stato osservato e cosa può ripristinare il servizio. Omnitron utilizza lo stesso contratto di segnalazione nei comandi, nello stato di salute del runtime e negli adattatori di notifica. L'acquisizione non equivale al ripristino e l'accettazione da parte del broker non significa che una persona abbia ricevuto il messaggio.

`doctor` verifica l'intero schema del database interno, inclusa la tabella `metrics_samples` di Titan. Il normale typecheck dei test verifica che l'elenco delle tabelle richieste includa sia le tabelle ereditate dai moduli sia quelle proprie di Omnitron. Una tabella delle metriche mancante è un problema del database, non un grafico vuoto in stato sano.

## Analizzare un guasto {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` ispeziona su richiesta i volumi montati sull'host (raggruppandoli per impronta del socket, dispositivo e ID del filesystem, segnalando `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`), mentre `--compare-volumes <file>` confronta le differenze rispetto a uno snapshot dei volumi salvato (`infra.volume-comparison`).

La diagnostica del nodo nella Console mostra gli stessi indicatori di salute della CLI. L'indicatore `runtime-diagnostics` conserva i guasti di runtime non risolti. Espandi **Evidenze e ripristino** per visualizzare cause, conteggi delle occorrenze e passaggi successivi; il link ai log mantiene il nodo selezionato. Il cambio di nodo cancella immediatamente le rilevazioni del nodo precedente. La finestra di dialogo mostra uno stato di caricamento finché il nodo selezionato non risponde e una richiesta precedente non può sovrascrivere un controllo più recente.

| Confine del guasto | Evidenze e risposta |
| --- | --- |
| Processo applicativo | Titan classifica gli errori operativi e controlla l'arresto; Omnitron supervisiona lo stato del processo e acquisisce i log |
| Processo daemon | Rejection non gestite, eccezioni non catturate ed errori di avvio producono diagnostiche strutturate e oscurate |
| Attività pianificate | Pulizia delle sessioni, metriche, valutazione degli avvisi, heartbeat della flotta, rotazione dei log e replica mantengono lo stato di errore fino a un'esecuzione riuscita |
| Dipendenze di avvio | Migrazioni fallite, registrazione dello scheduler mancante, telemetria, trace ed elezione del leader restano visibili nello stato di salute |
| Database | Rifiuto delle query, cause annidate, codici del driver, errori di transazione/rollback e integrità delle migrazioni restano distinguibili |
| Osservatori di eventi | I guasti asincroni regolari e wildcard raggiungono il chiamante; i guasti degli osservatori del ciclo di vita delle notifiche degradano lo stato di salute senza reinviare i messaggi già recapitati |
| Recapito degli avvisi | L'outbox degli avvisi esistente conserva le transizioni in sospeso e registra gli errori di recapito, inclusi i consumer assenti |
| Trasporto delle notifiche | L'adattatore diagnostico distingue tra messaggi in coda, duplicati, consumer non disponibili e pubblicazione fallita |

Lo stato di salute del runtime è una proiezione limitata di questo processo daemon, non un secondo archivio persistente di eventi. Conserva al massimo 100 codici diagnostici attivi e conta le ripetizioni. Il log del daemon costituisce il registro persistente. I record rimossi per limiti di capacità vengono segnalati come perdita di copertura della proiezione; il riavvio azzera lo stato locale al processo, non il log. I guasti non gestiti non vengono dichiarati automaticamente ripristinati. I job periodici azzerano la propria segnalazione solo dopo la successiva esecuzione riuscita.

Il confine di emergenza su stderr utilizza scritture sincrone native. Un disco pieno, una pipe chiusa o un descrittore non scrivibile non possono emettere un errore di stream non gestito e terminare il processo proprietario mentre sta segnalando un altro guasto. Le scritture fallite conservano il proprio conteggio, l'ultimo errore e il timestamp nello stato di salute `runtime-diagnostics`, anche dopo la risoluzione del problema originale. Questi record restano in memoria limitata; uno storage non disponibile significa che non vengono registrati in modo durevole. Il successivo tentativo di output riuscito azzera l'errore di output corrente, mentre il conteggio dei fallimenti rimane. Lo stato di salute del sink di logging di Titan e il journal durevole dei log segnalano i propri errori asincroni e le conferme di commit; accettare una chiamata di log non dimostra la persistenza.

Il monitor dei processi osserva le eccezioni senza sostituire la policy di arresto di Titan. Un'eccezione fatale non diventa sicura semplicemente registrandola nei log. Uno stato sano non dimostra nemmeno la correttezza dell'applicazione: registra controlli di salute di dominio e monitorane la copertura. I daemon più vecchi privi dell'indicatore di runtime appaiono come copertura non esaminata in `doctor`.

## Un host in esecuzione con un disco guasto {#host-storage-health}

*Disponibile da Omnitron 0.4.15.*

Un server può continuare a rispondere alle richieste dopo aver perso un lato di un mirror a due dischi. Il disco rimanente serve letture e scritture, ma un altro guasto può portare l'array offline. Un grafico dello spazio libero o un controllo di salute dell'applicazione riuscito non possono indicare quante copie dei dati rimangono.

Ogni daemon Linux legge il proprio inventario dello storage del kernel a ogni intervallo di monitoraggio. La regola integrata **Storage Linux degradato** apre un avviso critico al primo guasto confermato. Per un mirror RAID1, queste tre osservazioni possono comparire nello stesso incidente.

| Osservazione del kernel | Interpretazione dell'operatore |
| --- | --- |
| `md0` segnala `degraded=1` e uno dei due membri sincronizzato | Il mirror ha perso la ridondanza. |
| `nvme1` segnala `state=dead` | Linux non può più utilizzare quel controller. |
| `nvme1n1` segnala `sectors=0` | Il namespace al momento non espone alcuna capacità utilizzabile. |

Apri **Avvisi** per identificare il nodo segnalante. Con l'accesso in lettura al sistema, **Ispeziona storage** ti porta direttamente alla scheda **Storage** di quell'host. Usa `omnitron --json system --node <node-id>` per ottenere gli stessi dati tramite la mesh autenticata. Un guasto del kernel identifica i dispositivi interessati. Un tecnico hardware può usare tali osservazioni per distinguere un'unità guasta da problemi allo slot, al controller o all'alimentatore.

I campionamenti ripetuti aggiornano lo stesso incidente. Un nodo disconnesso, un dispositivo illeggibile o un mirror ancora in fase di ricostruzione non possono confermare il ripristino. Non appena il daemon osserva il ripristino dei dispositivi interessati o dei relativi mirror associati, registra una transizione risolta. Il daemon di origine recapita le transizioni critiche tramite il sink di avvisi configurato. Il controller mostra l'incidente quando il nodo si sincronizza. Aggiorna prima il controller e poi i nodi monitorati. I daemon più vecchi possono segnalare lo spazio libero senza segnalare lo stato di salute dell'hardware.

## Processo, stato di salute e prerequisiti di avvio {#process-health-and-start-prerequisites}

`stack list`, `stack status` e la Console mostrano il ciclo di vita del processo separatamente dallo stato di salute dell'applicazione. **In esecuzione** significa che i processi attesi sono stati osservati online; non dimostra che i relativi controlli di dominio siano stati superati. **Sano**, **Avviso di salute**, **Non sano** e **Salute sconosciuta** descrivono tali controlli. Un'applicazione arrestata deliberatamente ha stato di salute **Non in esecuzione**, anziché un fallimento fittizio della probe.

Il dettaglio dello stack conserva l'applicazione, il nodo fisico e i controlli falliti o in avviso. Una replica sana non può nascondere una replica non osservata su un altro nodo. Le misurazioni mancanti e le letture fallite di proprietario/nodo restano sconosciute. I lettori locali concorrenti dello stack condividono un'unica osservazione del proprietario e un processo sostituito durante tale lettura non può ereditare lo stato di salute del processo precedente. CLI e Console utilizzano la stessa lettura tramite `stackHealthReading` e `healthLabel` da `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prerequisiti di avvio** (`stack diagnose`) è una verifica preliminare separata e di sola lettura: spiega cosa richiederebbe o modificherebbe l'avvio. Non avvia le applicazioni e non può stabilire lo stato di salute di un avvio futuro.

## Titolarità dell'infrastruttura dello stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e la diagnosi dello stack nella Console ispezionano l'autorità di provisioning prima di verificare i servizi dedotti. Per la titolarità dell'infrastruttura `controller` ed `external`, **Titolarità dell'infrastruttura** spiega chi detiene la titolarità di provisioning/migrazioni e **Connessioni dell'applicazione** rimane **sconosciuto** finché la raggiungibilità degli endpoint, le credenziali e lo schema non vengono effettivamente verificati. Il nodo non crea database o container sostitutivi per far risultare verde quella rilevazione. Dichiarazioni infrastrutturali in conflitto o un binding sorgente del controller mancante bloccano la diagnosi con una motivazione di configurazione. Consulta [titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

## Connessione RPC e replica {#rpc-connection-and-replication}

Esegui `omnitron node check <id>` oppure apri **Nodes → Diagnostics**. Entrambi utilizzano la stessa rilevazione della connessione. Un'applicazione in esecuzione, una macchina raggiungibile via SSH e una sessione RPC autenticata funzionante sono osservazioni distinte.

Le viste di stack e rilascio riportano **Inventory observed** oppure **Inventory unavailable**. Quest'ultimo stato indica che il controller non è riuscito a leggere l'ownership dell'applicazione; non dimostra che l'host o il trasporto siano offline. La topologia mantiene quel nodo come **unknown**, e `stack status` riporta il relativo inventario come **unobserved**. Usa la diagnostica del nodo per distinguere un errore di connessione da un process owner non disponibile; la replica può restare attiva anche quando l'inventario delle applicazioni non è disponibile.

| Osservazione | Significato e passaggio successivo |
| --- | --- |
| Connected directly / through SSH | Heartbeat RPC recente e credenziale di servizio verificata; verifica la replica separatamente |
| Opening / authenticating | Stabilimento della connessione in corso |
| Disconnected / retrying | Leggi l'errore di trasporto, l'errore di pulizia, l'orario del prossimo tentativo e il numero di tentativo |
| Stale heartbeat | La raggiungibilità attuale è sconosciuta; un vecchio ping riuscito non indica lo stato attuale |
| Catching up | La consegna è attiva, ma la voce in sospeso più vecchia ha almeno 60 secondi |
| Delivery active, age unavailable | Un nodo più vecchio riporta le conferme di ricezione ma non può dimostrare l'età della coda; aggiornalo per verificare il ritardo |
| Replication behind | Ci sono voci in attesa e non è arrivata alcuna conferma da 60 secondi |
| Replication failing | Ispeziona l'errore di lettura, ingestione o conferma segnalato; le voci in coda restano in sospeso |
| Replication unknown | Nessuna connessione autenticata recente o rilevazione fresca della replica disponibile |

Il master esegue normalmente il pull ogni 15 secondi. **In sync** indica una coda vuota. **Keeping up** richiede sia una conferma recente sia una voce in sospeso più vecchia al di sotto dei 60 secondi. Una conferma recente da sola non basta a dimostrarlo: un backlog ampio e datato può essere ancora in fase di recupero. I nodi più vecchi privi di evidenza sull'età della coda mostrano **delivery active, queue age unavailable**, anziché uno stato di sincronizzazione verde. Il dettaglio diagnostico include `oldestPendingAgeMs`, `lastSyncAgeMs` locale al nodo (per evitare il clock skew) e `deliveryRatePerSecond` su una finestra mobile di 60 secondi, includendo il tempo di inattività. Contribuiscono solo le righe confermate ex novo; le conferme duplicate non aggiornano l'avanzamento. Gli errori di lettura del database si propagano come non disponibili, mai come coda vuota. Il campo legacy `connected` dello slave rappresenta il suo canale push opzionale e non costituisce evidenza sulla replica guidata dal master. Una richiesta di stato fallita viene mostrata come **unavailable**, con la relativa motivazione.

Il relay telemetrico opzionale dispone di una propria osservazione esplicita, interpretata in modo identico dalla CLI e dalla Console tramite `relayReading(data)` da `@omnitron-dev/omnitron/relay-reading`. Un controller che utilizza un aggregatore di database locale riporta **local database** senza richiedere un trasporto remoto. Un relay fermo, una destinazione mancante, un errore di trasporto o voci scartate restano visibili. I worker riportano **not applicable** perché i loro log e metriche utilizzano l'outbox di replica durevole; ispeziona le relative evidenze di conferma descritte sopra. Si tratta di una risposta esplicita del nodo, mai di un'inferenza ricavata dall'assenza di un errore di servizio. I nodi più vecchi privi di questo contratto, le autenticazioni fallite e le letture fallite restano **unavailable** con una motivazione, senza fabbricare contatori a perdita zero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Gli eventi di disconnessione di Netron e i fallimenti di heartbeat attivano la riconnessione con backoff da 5 secondi a 2 minuti. La pulizia del peer e del tunnel SSH viene eseguita in modo indipendente e dispone di una scadenza combinata di cinque secondi, così una chiusura bloccata non può disabilitare i tentativi. Una connessione sostitutiva esegue nuovamente l'autenticazione. `authenticated` diventa true solo dopo che quel peer ha accettato la credenziale di servizio e si reimposta alla disconnessione. Le risposte del vecchio peer non possono sovrascriverne lo stato né confermare nuovo lavoro. Le operazioni RPC non vengono rieseguite implicitamente; solo le operazioni esplicitamente ripetibili e idempotenti aderiscono al retry.

`OmnitronNodes.getMeshStatus()` include `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` e `lastPullAt`. Questi timestamp descrivono osservazioni, non garanzie tra un polling e l'altro. La Console aggiorna una finestra diagnostica aperta ogni cinque secondi e mette in pausa le richieste mentre è nascosta o occupata.

## Servizi classici e lavoro completato {#classic-services-and-completed-work}

Le applicazioni avviate tramite `script` dichiarano `readiness` nella propria voce dell'ecosistema. Senza di essa restano in stato `degraded` con `readiness_not_configured`: `online` da solo non stabilisce la readiness. Le applicazioni bootstrap native utilizzano `hooks.onHealthCheck`; probe HTTP opzionali possono integrare quel verdetto.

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

Un probe HTTP richiede lo stato atteso (200 per impostazione predefinita), rifiuta i redirect e opzionalmente verifica corrispondenze esatte sui campi JSON di primo livello. Questo controlla un contratto dichiarato, non tutte le operazioni di business. Usa `/` senza `expect` per un frontend; usa campi di dominio per un servizio. Le risposte sono limitate a 64 KiB; la diagnostica non include mai i corpi delle risposte né le query string degli URL. Le credenziali negli URL vengono rifiutate.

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

I fallimenti devono pubblicare `unhealthy` con i nomi dei controlli falliti e un suggerimento per il ripristino. Un report iniziale `degraded` può spiegare che il primo ciclo è ancora in sospeso. Attendi ogni scrittura; l'helper sostituisce atomicamente un file in modalità 0600. È un'operazione nulla (no-op) al di fuori del supervisor quando non è configurato alcun percorso di report. Non esiste alcun heartbeat sano automatico. Imposta il limite di freschezza in modo da coprire il lavoro effettivo più il suo normale intervallo di inattività; un report mancante, obsoleto, malformato o futuro fa fallire la readiness.

Omnitron passa `OMNITRON_HEALTH_FILE` (risolto rispetto al `cwd` dell'applicazione) e un `OMNITRON_RUN_ID` nuovo a ogni avvio classico. I wrapper devono ereditare queste variabili. Un report proveniente da un avvio precedente viene rifiutato. Altri linguaggi possono pubblicare atomicamente lo stesso contratto JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` è il tempo Unix in millisecondi al momento del completamento; usa l'ora effettiva, non questo esempio. I report accettano da 1 a 32 controlli nominati e al massimo 64 KiB. I link simbolici e i file speciali vengono rifiutati. Un fallimento complessivo non può essere nascosto da controlli superati. I worker bootstrap utilizzano l'hook di health di Titan al posto dei file di heartbeat.

Le misurazioni sono guidate dalla domanda dei lettori di stato. Le letture concorrenti condividono un probe; i risultati vengono memorizzati nella cache per `intervalMs` (5 secondi per impostazione predefinita). Una modifica alla configurazione o un nuovo avvio invalida tale cache. Le transizioni di stato producono eventi di log del demone `application.readiness.changed`. Il comando CLI `health`, i probe `health-check` dichiarati e la Console utilizzano queste stesse misurazioni. Dopo aver aggiunto una dichiarazione di heartbeat, riavvia il relativo worker per ricevere le variabili del canale.

### Rilasci immutabili {#immutable-releases}

Un operatore può aggiungere la readiness HTTP senza modificare un rilascio installato. Nel file `~/.omnitron/config.json` del nodo, `applicationReadiness` mappa i nomi esatti qualificati delle applicazioni allo stesso contratto di probe. Ad esempio:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Unisci questo campo nella configurazione esistente del demone; non sostituire le altre impostazioni. Un riavvio controllato del demone lo attiva. Le wildcard e l'iniezione di heartbeat vengono rifiutate. Si tratta di un fallback quando l'applicazione non ha una dichiarazione di readiness; una dichiarazione di proprietà dell'applicazione ha la precedenza. La health nativa di dominio è sempre preservata. Un nuovo rilascio dell'applicazione dovrebbe dichiarare il proprio contratto, consentendo di rimuovere questo fallback dell'operatore durante il normale rollout.

## Stato dei container e intento dello stack {#container-state-and-stack-intent}

L'indicatore Docker legge Docker e il registro locale degli stack. I container di uno stack locale abilitato o in esecuzione sono richiesti: container mancanti o fermi fanno fallire la health. Gli healthcheck unhealthy/starting restano visibili. Un container fermato in modo pulito di uno stack locale disabilitato noto viene segnalato come intenzionalmente inattivo; il suo vecchio healthcheck fallito non viene trattato come un fallimento attuale. Questo non avvia, elimina né ricrea mai container. Un container fermo omesso dall'**inventario corrente del reconciler** del proprio stack attivo viene segnalato come ritirato. La sola corrispondenza del nome dello stack non può dimostrare il ritiro. Un container ritirato ancora in esecuzione rimane un avviso, e i container richiesti mancanti continuano a fallire.

Un'ownership sconosciuta è un avviso, non la prova che un container non sia necessario. Configurazione non caricata, stack non registrati e letture fallite dello stato desiderato restano espliciti. Ispeziona la configurazione del progetto, l'avvio dello stack e i log del container prima di modificare l'intento. L'indisponibilità di Docker fa fallire l'indicatore anche quando uno stato del reconciler in cache dichiarava la readiness. Tutti i motivi di fallimento simultanei vengono conservati.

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

Nomina la dipendenza o lo stream fallito. Includi il codice di errore stabile, la condizione osservata, l'effetto sul servizio e il prossimo controllo utile. Restituisci questi elementi in `checks[].message`; un oggetto `details` privato non viene inoltrato come controllo diagnostico. Il demone antepone i nomi dell'applicazione e del processo e trasporta gli stessi messaggi a `omnitron health <app>` e alla vista di stato dell'applicazione nella Console.

- Verifica il buon esito del lavoro e la freschezza, non la sola connettività. Redis può rispondere `PING` mentre rifiuta le scritture per OOM; un collector può ricevere eventi senza effettuarne il commit.
- Tieni conto di ogni stream richiesto. Risultati mancanti, cicli obsoleti e risposte illeggibili non devono diventare sani attraverso una lista vuota o uno stato predefinito.
- Preserva il verdetto di fallimento di un worker quando adatti una struttura di health precedente. Non promuoverlo a sano perché l'adattatore non riesce a identificare la causa.
- Registra le transizioni di fallimento e ripristino con il logger strutturato di Titan. Includi l'identità della risorsa e le evidenze, sopprimi i polling sani invariati ed evita segreti e payload grezzi delle richieste.
- Ripristina lo stato sano solo dopo che il lavoro richiesto ha avuto successo. La riconnessione di una sorgente può lasciare una finestra di dati incompleta per diversi minuti; mantieni tale spiegazione finché la finestra non è utilizzabile. Non cancellare le evidenze di fallimento né inventare dati mancanti.

Per aggregare controlli di dominio già completati in un unico `AppHealthAnswer` senza ripetere i probe (preservando i fallimenti non critici tollerati), usa `aggregateAppHealth(checks, { running, nonCritical })` esportato da `@omnitron-dev/omnitron/health`.

Per verificare le tabelle, le colonne e le chiavi esterne PostgreSQL richieste durante l'avvio senza includere il runtime del demone Omnitron, importa lo schema checker standalone da `@omnitron-dev/omnitron/readiness` (riesportato da `@omnitron-dev/titan-database/readiness`):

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

Per gli esperimenti registrati, posiziona gli adattatori diagnostici al di fuori degli artefatti immutabili dei worker. Verifica gli artefatti fissati prima e dopo l'attivazione e riavvia solo il worker interessato. Il ripristino operativo non deve creare silenziosamente una nuova implementazione sotto un'identità di esperimento esistente.

## Supervisionare la manutenzione con lo stesso contratto di stato {#supervise-maintenance-with-the-same-health-contract}

Dichiara la manutenzione dell'infrastruttura come un'applicazione dell'ecosistema quando necessita di un ciclo di vita indipendente. Usa Titan Scheduler per gli intervalli, la prevenzione delle sovrapposizioni e l'arresto. Restituisci controlli con nome tramite `onHealthCheck`, in modo che la CLI e la Console segnalino la stessa policy, l'ultimo tentativo completato, la capacità delle dipendenze e l'azione di ripristino. Un tick dello scheduler da solo non dimostra che la relativa operazione sia riuscita.

Per una pipeline di stream durevole, una policy di pulizia sicura richiede sia un limite temporale sia la conferma di ricezione da parte di ogni consumer group. Ispeziona le posizioni dei gruppi e le voci in sospeso in modo atomico rispetto all'eliminazione; un limite calcolato da un'osservazione precedente può essere già obsoleto. Rifiuta la pulizia quando manca il consumer del journal richiesto. Limita il lavoro per ciclo e riprova ricalcolando il limite dopo una risposta persa. Imposta per impostazione predefinita un componente di manutenzione riutilizzabile in modalità di osservazione; rendi l'eliminazione attiva una policy di distribuzione esplicita.

Il recupero della capacità deve rimanere possibile quando le scritture normali vengono rifiutate. Ad esempio, il trimming inline dello stream associato a `XADD` non può liberare memoria quando Redis rifiuta l'intera scrittura con OOM. Testa la pulizia indipendente in presenza di tale guasto effettivo, oltre che con voci in sospeso, backlog non letto, più consumer e creazione di consumer tra l'osservazione e l'esecuzione. Un indicatore di capacità deve leggere il budget di scrittura e conservare l'errore finché non riprende il lavoro utile.

Registra nei log le transizioni di stato e i riepiloghi limitati del lavoro svolto, non ogni singolo poll riuscito. Mostra la modalità di sola osservazione e la pulizia bloccata come readiness degradata, specificando il motivo per cui i dati sono stati conservati. Mantieni la manutenzione separata dagli artefatti applicativi immutabili quando la modifica di una policy operativa non deve cambiare l'implementazione registrata di un esperimento. Documenta anche i limiti di conservazione propri del producer; una guardia di manutenzione non può promettere garanzie più forti dell'intera pipeline.

## Un unico contratto indipendente dal trasporto {#one-transport-independent-contract}

Importa da `@omnitron-dev/omnitron/diagnostics`, oppure da `@omnitron-dev/titan/diagnostics` in un'applicazione Titan standalone.

- `DiagnosticFinding`: `id` stabile, gravità, titolo, evidenze e rimedio opzionale.
- `DiagnosticEvent`: un finding più `eventId`, timestamp, origine, stato sollevato/risolto e identificatori opzionali di correlazione/risorsa.
- `DiagnosticSink.deliver(event)`: restituisce una ricevuta di accodamento/duplicato oppure rifiuta.
- `describeError`: formattazione delle cause annidate limitata e sicura rispetto ai cicli, inclusi `AggregateError` e i codici dei driver di database. `describeError(error, 0, sensitiveValues)` oscura anche i valori delle credenziali forniti prima di troncare i messaggi o le cause annidate; usalo quando un errore di un sottoprocesso può includere credenziali come argomenti posizionali.
- `sanitizeDiagnostic`: convalida il contratto, applica una allowlist ai campi, oscura le forme comuni di credenziali e limita testo ed evidenze prima della consegna.

Invia solo fatti operativi. L'oscuramento delle credenziali è una difesa, non un permesso per includere corpi delle richieste, dati personali, letterali SQL o metadati arbitrari. Stack grezzi, header e oggetti payload non vengono inoltrati dall'adapter.

## Adapter di notifica Titan opzionale {#optional-titan-notification-adapter}

Le integrazioni specifiche per i servizi di messaggistica sono deliberatamente separate. Il bridge universale utilizza un trasporto `titan-notifications` configurato, la sua coda, la policy di retry e la DLQ. Non crea alcun motore di consegna concorrente e non invia nulla finché non viene collegato e invocato esplicitamente.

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

Registra un consumer prima di pubblicare. I messaggi usano il tipo `operational.diagnostic` e i metadati `schemaVersion: 1`. Il canale predefinito è `diagnostics.operational`; gli eventi critici o di errore richiedono priorità urgente o alta. La deduplicazione utilizza l'identità dell'evento e la transizione con una finestra di trasporto di 24 ore. Riutilizza la stessa identità tra un tentativo e l'altro. Una consegna al di fuori di tale finestra può generare duplicati e i destinatari devono rimanere idempotenti. Una ricevuta di accodamento conferma soltanto la ricezione da parte del broker. La conferma del consumer, i retry e la gestione della DLQ determinano la consegna successiva; non viene rivendicata alcuna garanzia end-to-end exactly-once.

`DiagnosticDeliveryError` indica l'assenza di consumer o una pubblicazione non confermata. Uno stream fallito rifiuta l'intero fan-out, anche se altri stream lo hanno accettato. Riprova con la stessa identità dell'evento: gli stream confermati deduplicano il nuovo tentativo, mentre quelli falliti possono accettarlo. I guasti di Redis e le conferme non valide non contano mai come duplicati. Le cause di trasporto vengono conservate con l'oscuramento delle credenziali, incluso il caso di un osservatore di errori che fallisce insieme alla pubblicazione. Questo consente a un producer durevole esistente di mantenere il proprio record in sospeso finché tutti gli stream corrispondenti non confermano l'evento.

Le chiavi di deduplicazione esplicite conservano la punteggiatura tramite percent-encoding. Durante l'aggiornamento, le chiavi precedentemente modificate tramite sostituzione con underscore avviano una nuova finestra di deduplicazione sul broker. L'idempotenza del consumer deve coprire i retry che attraversano quel confine di distribuzione.

## Collegare l'outbox degli avvisi Omnitron esistente {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte il payload di `monitoring.alertSink` nel contratto condiviso. Invocalo dal metodo esposto configurato come tuo alert sink. Conserva identità stabili tra i tentativi e produce identità di evento separate per attivazione e risoluzione.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Attualmente l'outbox degli avvisi consegna ai sink configurati le transizioni degli avvisi critici. Questo adapter non inoltra automaticamente tutte le righe di log né i finding di runtime. Il suo timestamp registra la ricezione presso l'adapter; l'identità originale dell'avviso rimane disponibile per la correlazione. Routing verso i servizi di messaggistica, credenziali, policy dei destinatari ed escalation sono responsabilità del consumer da aggiungere separatamente.

## Checklist per l'iniezione di guasti {#failure-injection-checklist}

Testa accesso negato, database irraggiungibile, errore di rollback, consumer di avvisi mancante, gestore di eventi rifiutato e ripristino dopo ciascun guasto transitorio. Verifica la causa originale, lo stato di salute e il codice di uscita, quindi assicurati che i retry non ripetano effetti già confermati con commit. Le [garanzie di migrazione](migrations.md) descrivono i confini di transazione e checksum utilizzati da tutti i livelli del framework.


## Esaurimento dello storage e ownership dell'esecuzione {#storage-exhaustion-and-execution-ownership}

Una scrittura di stato in background fallita viene osservata immediatamente e trattenuta dall'owner residente. Non diventa una promise rejection non gestita. Gli snapshot dell'owner segnalano le scritture in sospeso, il conteggio delle scritture fallite e l'errore di persistenza corrente; `execution.state-persistence` rende disponibile lo stesso finding nello stato di CLI e Console. Uno snapshot **completo** o una pulizia successivi riusciti possono ripristinare la durabilità dello stato corrente. Fino ad allora, il flush dello stato dell'owner rifiuta e l'arresto pulito non può essere certificato.

L'indicatore di stato `log-sinks` segnala i guasti delle destinazioni backend e le lacune in byte. `execution.log-sinks` segnala l'evidenza equivalente dell'owner residente. I journal sani continuano a ricevere record quando un'altra destinazione è piena. Scritture successive riuscite non cancellano i byte precedenti non confermati o scartati, e il testo personalizzato degli errori di trasporto è escluso dalla risposta di stato. Ispeziona la capacità dei sink e i journal conservati prima di affermare la completezza storica.

Un codice di uscita zero del backend da solo non dimostra un arresto intenzionale della piattaforma. Quando l'owner non è più presente, il supervisore richiede una ricevuta `clean:true` corrispondente al PID dell'owner osservato e all'avvio corrente dell'host prima di terminare come arrestato. Una ricevuta sporca, mancante o obsoleta mantiene il guardian bloccato con un motivo di riconciliazione; non avvia mai un altro owner sopra processi applicativi ancora attivi. Se non è possibile scrivere il file di stato del supervisore stesso, il suo stato privato conserva tale errore di persistenza in memoria.

Sui master gestiti con `storageRoots` virtuali, `ControllerMetricsStorage` protegge le riserve dell'host posticipando le scritture delle metriche su PostgreSQL al di sotto della soglia di riserva `1/16` (mantenendo attivi i cicli di pulizia per la retention) e limitando i gauge periodici ripetuti (`sampledOut` vs `droppedSamples`; vedi [protezione della riserva dell'host virtuale](./observability.md#virtual-host-reserve-protection)). Gli scheduler batch attendibili supportati da [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) sollevano `StorageJournalFullError` (`reason: 'limit' | 'storage'`) al raggiungimento della quota del journal o del limite degli slot e riconciliano gli invii interrotti tramite `reconcile(id)` senza emettere nuove prenotazioni.
