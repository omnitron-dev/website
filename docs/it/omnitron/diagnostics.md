---
id: "it/omnitron/diagnostics"
slug: "/it/docs/omnitron/diagnostics"
title: "Diagnostica operativa"
description: "Interpretare una segnalazione diagnostica, tracciarne le evidenze e verificare il ripristino nella CLI o nella Console."
locale: "it"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# Diagnostica operativa {#operational-diagnostics}

Una segnalazione diagnostica deve indicare cosa non ha funzionato, cosa è stato osservato e cosa può ripristinare il servizio. Omnitron utilizza lo stesso contratto di segnalazione nei comandi, nello stato di salute del runtime e negli adattatori di notifica. L'acquisizione non equivale al ripristino e l'accettazione da parte del broker non significa che una persona abbia ricevuto il messaggio.

`doctor` verifica l'intero schema del database interno, inclusa la tabella `metrics_samples` di Titan. Il typecheck dei test standard verifica che l'elenco delle tabelle richieste copra sia le tabelle dei moduli ereditati sia le tabelle proprie di Omnitron. Una tabella delle metriche mancante costituisce una segnalazione del database, non un grafico vuoto in stato sano.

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

`doctor --volumes-only` ispeziona su richiesta i volumi montati sull'host (raggruppando per impronta del socket, dispositivo e ID del filesystem, segnalando `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`), mentre `--compare-volumes <file>` confronta uno snapshot salvato dei volumi (`infra.volume-comparison`).

La diagnostica dei nodi della Console mostra gli stessi indicatori di salute della CLI. L'indicatore `runtime-diagnostics` conserva i guasti di runtime non risolti. Espandi **Evidenze e ripristino** per visualizzare le cause, il conteggio delle occorrenze e i passaggi successivi; il collegamento ai log mantiene il nodo selezionato. Cambiando nodo, le letture del nodo precedente vengono azzerate immediatamente. La finestra di dialogo mostra lo stato di caricamento finché il nodo selezionato non risponde e una richiesta precedente non può sovrascrivere una verifica più recente.

| Ambito del guasto | Evidenze e risposta |
| --- | --- |
| Processo applicativo | Titan classifica gli errori operativi e controlla l'arresto; Omnitron supervisiona lo stato del processo e acquisisce i log |
| Processo daemon | Le rejection non gestite, le eccezioni non intercettate e i guasti all'avvio producono una diagnostica strutturata e oscurata |
| Attività pianificate | Pulizia delle sessioni, metriche, valutazione degli avvisi, heartbeat della flotta, rotazione dei log e replica mantengono lo stato di guasto fino a un'esecuzione riuscita |
| Dipendenze di avvio | Le migrazioni fallite, la registrazione mancante dello scheduler, la telemetria, le tracce e l'elezione del leader restano visibili nello stato di salute |
| Database | Il rifiuto delle query, le cause annidate, i codici del driver, i guasti di transazione/rollback e l'integrità delle migrazioni restano distinguibili |
| Osservatori di eventi | I guasti asincroni regolari e con wildcard raggiungono il chiamante; i guasti degli osservatori del ciclo di vita delle notifiche degradano lo stato di salute senza inviare nuovamente i messaggi già recapitati |
| Recapito degli avvisi | L'outbox degli avvisi esistente conserva le transizioni in sospeso e registra i guasti di recapito, inclusa l'assenza di consumer |
| Trasporto delle notifiche | L'adattatore diagnostico distingue tra messaggio accodato, duplicato, consumer non disponibile e pubblicazione fallita |

Lo stato di salute del runtime è una proiezione limitata di questo processo daemon, non un secondo archivio persistente di eventi. Mantiene al massimo 100 codici diagnostici attivi e conta le ripetizioni. Il log del daemon rappresenta la registrazione persistente. I record espulsi vengono segnalati come perdita di copertura della proiezione; il riavvio azzera lo stato locale del processo, non il log. I guasti non gestiti non vengono dichiarati automaticamente ripristinati. I job periodici azzerano la propria segnalazione solo dopo la successiva esecuzione riuscita.

Il confine di emergenza su stderr utilizza scritture sincrone native. Un disco pieno, una pipe chiusa o un descrittore non scrivibile non possono emettere un errore di stream non gestito e terminare l'owner mentre sta segnalando un altro guasto. Le scritture fallite conservano il proprio conteggio, l'ultimo errore e il timestamp nello stato di salute di `runtime-diagnostics`, anche dopo la risoluzione della segnalazione originale. Questi record restano in una memoria limitata; l'indisponibilità dell'archiviazione comporta che non vengano registrati in modo durevole. Il successivo tentativo di output riuscito azzera l'errore di output corrente, mentre il conteggio dei guasti rimane. Lo stato di salute del sink di logging di Titan e il journal durevole dei log segnalano i propri guasti asincroni e le conferme di commit; l'accettazione di una chiamata di log non ne dimostra la persistenza.

Il monitor di processo osserva le eccezioni senza sostituire la politica di arresto di Titan. Un'eccezione fatale non diventa innocua semplicemente registrandola nei log. Inoltre, uno stato sano non dimostra la correttezza dell'applicazione: registra i controlli di salute di dominio e monitorane la copertura. I daemon meno recenti privi dell'indicatore di runtime appaiono come copertura non esaminata in `doctor`.

## Un host attivo con un disco guasto {#host-storage-health}

*Disponibile da Omnitron 0.4.15.*

Un server può continuare a rispondere alle richieste dopo aver perso un lato di un mirror a due dischi. Il disco rimanente gestisce letture e scritture, ma un altro guasto può portare l'array offline. Un grafico dello spazio libero o un controllo di salute applicativo riuscito non può indicare quante copie dei dati siano rimaste.

Ogni daemon Linux legge il proprio inventario dello storage del kernel a ogni intervallo di monitoraggio. La regola integrata **Archiviazione Linux degradata** apre un avviso critico al primo guasto confermato. Per un mirror RAID1, queste tre osservazioni possono comparire nello stesso incidente.

| Osservazione del kernel | Interpretazione per l'operatore |
| --- | --- |
| `md0` segnala `degraded=1` e uno solo dei due membri sincronizzato | Il mirror ha perso la ridondanza. |
| `nvme1` segnala `state=dead` | Linux non può più utilizzare quel controller. |
| `nvme1n1` segnala `sectors=0` | Il namespace attualmente non espone capacità utilizzabile. |

Apri **Avvisi** per identificare il nodo segnalante. Con l'accesso in lettura al sistema, **Ispeziona archiviazione** ti porta direttamente alla scheda **Archiviazione** di quell'host. Usa `omnitron --json system --node <node-id>` per ottenere gli stessi dati tramite la mesh autenticata. Un guasto del kernel identifica i dispositivi interessati. Un tecnico hardware può usare queste osservazioni per distinguere un'unità guasta da problemi allo slot, al controller o all'alimentazione.

I campionamenti ripetuti aggiornano lo stesso incidente. Un nodo disconnesso, un dispositivo illeggibile o un mirror ancora in fase di ricostruzione non possono confermare il ripristino. Una volta che il daemon osserva il ripristino dei dispositivi interessati o dei relativi mirror associati, registra una transizione di risoluzione. Il daemon di origine invia le transizioni critiche tramite il proprio sink di avvisi configurato. Il controller mostra l'incidente quando il nodo si sincronizza. Aggiorna prima il controller, seguito dai nodi monitorati. I daemon meno recenti possono segnalare lo spazio libero senza segnalare lo stato di salute dell'hardware.

## Processo, stato di salute e prerequisiti di avvio {#process-health-and-start-prerequisites}

`stack list`, `stack status` e la Console mostrano il ciclo di vita dei processi separatamente dallo stato di salute dell'applicazione. **In esecuzione** significa che i processi attesi sono stati rilevati online; non dimostra che i relativi controlli di dominio siano stati superati. **Sano**, **Avviso di salute**, **Non sano** e **Salute sconosciuta** descrivono tali controlli. Un'applicazione arrestata deliberatamente ha stato di salute **Non in esecuzione**, anziché un fallimento di probe inventato.

Il dettaglio dello stack conserva l'applicazione, il nodo fisico e i controlli falliti o con avviso. Una replica sana non può nascondere una replica non osservata su un altro nodo. Le misurazioni mancanti e le letture fallite di owner/nodo restano sconosciute. I lettori locali concorrenti dello stack condividono un'unica osservazione dell'owner e un processo sostituito durante tale lettura non può ereditare lo stato di salute del processo precedente. La CLI e la Console utilizzano la stessa lettura tramite `stackHealthReading` e `healthLabel` da `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prerequisiti di avvio** (`stack diagnose`) è un controllo preliminare separato in sola lettura: spiega cosa richiederebbe o modificherebbe l'avvio. Non avvia le applicazioni e non può stabilire lo stato di salute di un avvio futuro.

## Titolarità dell'infrastruttura dello stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e la diagnosi dello stack nella Console ispezionano l'autorità di provisioning prima di verificare i servizi dedotti. Per la titolarità dell'infrastruttura `controller` ed `external`, **Titolarità dell'infrastruttura** spiega chi detiene la titolarità del provisioning e delle migrazioni e **Connessioni dell'applicazione** rimane **sconosciuto** finché raggiungibilità degli endpoint, credenziali e schema non siano stati effettivamente verificati. Il nodo non crea database o container sostitutivi per far risultare verde tale lettura. Dichiarazioni infrastrutturali in conflitto o un binding sorgente del controller mancante bloccano la diagnosi con una motivazione di configurazione. Consulta [titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

## Connessione RPC e replica {#rpc-connection-and-replication}

Esegui `omnitron node check <id>` oppure apri **Nodi → Diagnostica**. Entrambi utilizzano la stessa rilevazione dello stato di connessione. Un'applicazione in esecuzione, una macchina raggiungibile via SSH e una sessione RPC autenticata e funzionante sono osservazioni distinte.

Le viste dello stack e dei rilasci riportano **Inventario rilevato** o **Inventario non disponibile**. Quest'ultimo stato indica che il controller non è riuscito a leggere l'ownership delle applicazioni, ma non dimostra che l'host o il trasporto siano offline. La topologia mantiene quel nodo come **sconosciuto** e `stack status` riporta il relativo inventario come **non osservato**. Utilizza la diagnostica del nodo per distinguere un errore di connessione da un owner di processo non disponibile; la replica può restare attiva anche quando l'inventario delle applicazioni non è disponibile.

| Osservazione | Significato e passo successivo |
| --- | --- |
| Connesso direttamente / tramite SSH | Heartbeat RPC recente e credenziale di servizio verificata; verifica la replica separatamente |
| Apertura / autenticazione in corso | L'instaurazione della connessione è in corso |
| Disconnesso / nuovo tentativo | Leggi l'errore di trasporto, l'errore di pulizia, l'orario del prossimo tentativo e il numero di tentativo |
| Heartbeat obsoleto | La raggiungibilità attuale è sconosciuta; un vecchio ping riuscito non indica lo stato di salute corrente |
| Riallineamento in corso | La consegna è attiva, ma la voce in sospeso più vecchia ha almeno 60 secondi |
| Consegna attiva, età non disponibile | Un nodo più datato riporta le conferme di ricezione ma non può dimostrare l'età della coda; aggiornalo per verificare il ritardo |
| Replica indietro | Ci sono voci in attesa e nessuna conferma di ricezione è arrivata da 60 secondi |
| Replica in errore | Ispeziona l'errore segnalato in lettura, ingestione o conferma; le voci in coda restano in sospeso |
| Replica sconosciuta | Non è disponibile alcuna connessione autenticata recente né una rilevazione aggiornata della replica |

Il master esegue normalmente il pull ogni 15 secondi. **Sincronizzato** indica una coda vuota. **Al passo** richiede sia una conferma di ricezione recente sia una voce in sospeso più vecchia inferiore a 60 secondi. Una conferma aggiornata da sola non basta a dimostrarlo: un backlog ampio e datato può essere ancora in fase di riallineamento. I nodi più datati privi di evidenza sull'età della coda mostrano **consegna attiva, età della coda non disponibile**, anziché uno stato di sincronizzazione verde. Il dettaglio diagnostico include `oldestPendingAgeMs`, `lastSyncAgeMs` locale al nodo (per evitare disallineamenti di clock) e `deliveryRatePerSecond` su una finestra mobile di 60 secondi, includendo il tempo di inattività. Contribuiscono solo le righe confermate ex novo; le conferme duplicate non aggiornano l'avanzamento. Gli errori di lettura del database si propagano come stato non disponibile, mai come coda vuota. Il campo legacy `connected` dello slave rappresenta il suo canale push opzionale e non costituisce un'evidenza sulla replica guidata dal master. Una richiesta di stato fallita viene mostrata come **non disponibile**, con la relativa motivazione.

Il relay di telemetria opzionale dispone di una propria osservazione esplicita, interpretata in modo identico da CLI e Console tramite `relayReading(data)` di `@omnitron-dev/omnitron/relay-reading`. Un controller che utilizza un aggregatore su database locale riporta **database locale** senza richiedere un trasporto remoto. Un relay fermo, una destinazione mancante, un errore di trasporto o voci scartate restano visibili. I worker riportano **non applicabile** perché i loro log e metriche utilizzano l'outbox di replica durevole; ispeziona le relative evidenze di conferma descritte sopra. Questa è una risposta esplicita del nodo, mai un'inferenza ricavata dall'assenza di errori del servizio. I nodi più datati privi di questo contratto, le autenticazioni fallite e le letture non riuscite restano **non disponibili** con una motivazione, senza fabbricare contatori a zero perdite.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Gli eventi di disconnessione di Netron e i fallimenti di heartbeat attivano la riconnessione con backoff da 5 secondi a 2 minuti. La pulizia del peer e del tunnel SSH viene eseguita in modo indipendente e ha una scadenza combinata di cinque secondi, così che una chiusura bloccata non possa disabilitare i nuovi tentativi. Una connessione sostitutiva si autentica nuovamente. `authenticated` diventa true solo dopo che quel peer accetta la credenziale di servizio e viene reimpostato alla disconnessione. Le risposte provenienti dal vecchio peer non possono sovrascrivere il suo stato né confermare nuovo lavoro. Le operazioni RPC non vengono rieseguite implicitamente; solo le operazioni idempotenti esplicitamente ritentabili aderiscono al retry.

`OmnitronNodes.getMeshStatus()` include `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` e `lastPullAt`. Questi timestamp descrivono osservazioni, non garanzie tra un polling e l'altro. La Console aggiorna una finestra diagnostica aperta ogni cinque secondi e mette in pausa le richieste mentre è nascosta o occupata.

## Servizi classici e lavoro completato {#classic-services-and-completed-work}

Le applicazioni avviate tramite `script` dichiarano `readiness` nella propria voce ecosystem. Senza di essa rimangono in stato `degraded` con `readiness_not_configured`: `online` da solo non stabilisce la readiness. Le applicazioni bootstrap native utilizzano `hooks.onHealthCheck`; probe HTTP opzionali possono integrare tale verdetto.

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

Un probe HTTP richiede lo stato atteso (200 per impostazione predefinita), rifiuta i redirect e confronta opzionalmente campi JSON esatti di primo livello. Questo verifica un contratto dichiarato, non tutte le operazioni di business. Usa `/` senza `expect` per un frontend; usa campi di dominio per un servizio. Le risposte sono limitate a 64 KiB; la diagnostica non include mai i corpi delle risposte né le query string degli URL. Le credenziali negli URL vengono rifiutate.

Per un worker in background classico, dichiara un probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Segnala **dopo il reale completamento del lavoro**, non su un timer indipendente da tale lavoro:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

I fallimenti devono pubblicare `unhealthy` con i check falliti denominati e un suggerimento per il ripristino. Un report iniziale `degraded` può spiegare che il primo ciclo è ancora in attesa. Attendi con `await` ogni scrittura; l'helper sostituisce atomicamente un file con permessi 0600. È un no-op al di fuori del supervisore quando non è configurato alcun percorso di report. Non esiste alcun heartbeat healthy automatico. Imposta il limite di freschezza in modo da coprire il lavoro effettivo più il suo normale intervallo di inattività; un report mancante, obsoleto, malformato o futuro fa fallire la readiness.

Omnitron passa `OMNITRON_HEALTH_FILE` (risolto rispetto alla `cwd` dell'applicazione) e un nuovo `OMNITRON_RUN_ID` a ogni avvio classico. I wrapper devono ereditare queste variabili. Un report proveniente da un avvio precedente viene rifiutato. Altri linguaggi possono pubblicare atomicamente lo stesso contratto JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` è l'ora Unix in millisecondi al completamento; utilizza l'ora effettiva, non questo esempio. I report accettano da 1 a 32 check denominati e al massimo 64 KiB. I symlink e i file speciali vengono rifiutati. Un fallimento complessivo non può essere nascosto da check superati. I worker bootstrap utilizzano l'hook di health di Titan anziché i file di heartbeat.

Le misurazioni sono guidate dalla domanda dei lettori di stato di salute. Le letture concorrenti condividono un probe; i risultati vengono memorizzati nella cache per `intervalMs` (5 secondi per impostazione predefinita). Una modifica alla configurazione o un nuovo avvio invalida tale cache. Le transizioni di stato producono eventi di log del demone `application.readiness.changed`. Il comando CLI `health`, i probe `health-check` dichiarati e la Console utilizzano queste stesse misurazioni. Dopo aver aggiunto una dichiarazione di heartbeat, riavvia il relativo worker per ricevere le variabili del canale.

### Rilasci immutabili {#immutable-releases}

Un operatore può aggiungere la readiness HTTP senza modificare un rilascio installato. Nel file `~/.omnitron/config.json` del nodo, `applicationReadiness` mappa i nomi qualificati esatti delle app allo stesso contratto di probe. Ad esempio:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Unisci questo campo nella configurazione esistente del demone; non sostituire le altre impostazioni. Un riavvio controllato del demone lo attiva. Le wildcard e l'iniezione di heartbeat vengono rifiutate. Si tratta di un fallback quando l'applicazione non ha una dichiarazione di readiness; una dichiarazione di proprietà dell'applicazione ha la precedenza. La salute di dominio nativa è sempre preservata. Un nuovo rilascio dell'applicazione dovrebbe dichiarare il proprio contratto, consentendo di rimuovere questo fallback dell'operatore durante il normale rollout.

## Stato dei container e intento dello stack {#container-state-and-stack-intent}

L'indicatore Docker legge Docker e il registro locale degli stack. I container di uno stack locale abilitato o in esecuzione sono richiesti: container mancanti o fermi fanno fallire lo stato di salute. Gli healthcheck non sani o in fase di avvio restano visibili. Un container fermato in modo pulito appartenente a uno stack locale disabilitato noto viene riportato come intenzionalmente inattivo; il suo vecchio healthcheck fallito non viene trattato come un fallimento corrente. Questo non avvia, elimina né ricrea mai container. Un container fermo omesso dall'**inventario corrente del reconciler** del proprio stack attivo viene riportato come ritirato. La sola corrispondenza del nome dello stack non basta a dimostrare il ritiro. Un container ritirato ancora in esecuzione resta un avviso e i container richiesti mancanti continuano a fallire.

Un'ownership sconosciuta è un avviso, non la prova che un container non sia necessario. Configurazioni non caricate, stack non registrati e letture fallite dello stato desiderato restano espliciti. Ispeziona la configurazione del progetto, l'avvio dello stack e i log del container prima di modificare l'intento. L'indisponibilità di Docker fa fallire l'indicatore anche quando uno stato memorizzato nella cache del reconciler dichiarava la readiness. Tutti i motivi di fallimento simultanei vengono conservati.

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

Nomina la dipendenza o lo stream fallito. Includi il codice di errore stabile, la condizione osservata, l'effetto sul servizio e la verifica successiva utile. Restituisci queste informazioni in `checks[].message`; un oggetto privato `details` non viene inoltrato come check diagnostico. Il demone antepone i nomi dell'applicazione e del processo e trasporta gli stessi messaggi a `omnitron health <app>` e alla vista sullo stato di salute delle applicazioni della Console.

- Verifica il lavoro completato con successo e la sua freschezza, non la sola connettività. Redis può rispondere a `PING` rifiutando al contempo le scritture per OOM; un collector può ricevere eventi senza effettuare il commit di nessuno di essi.
- Tieni conto di ogni stream richiesto. Risultati mancanti, cicli obsoleti e risposte illeggibili non devono risultare sani tramite una lista vuota o uno stato predefinito.
- Preserva il verdetto di fallimento di un worker quando adatti una struttura di health precedente. Non promuoverlo solo perché l'adapter non riesce a identificarne la causa.
- Registra le transizioni di fallimento e ripristino con il logger strutturato di Titan. Includi l'identità della risorsa e le evidenze, sopprimi i polling sani invariati ed evita segreti e payload grezzi delle richieste.
- Ripristina lo stato sano solo dopo che il lavoro richiesto è riuscito. La riconnessione di una sorgente può lasciare una finestra di dati incompleta per diversi minuti; mantieni tale spiegazione finché la finestra non è utilizzabile. Non cancellare le evidenze di fallimento né inventare dati mancanti.

Per aggregare check di dominio già completati in un singolo `AppHealthAnswer` senza ripetere i probe (preservando i fallimenti non critici tollerati), utilizza `aggregateAppHealth(checks, { running, nonCritical })` esportato da `@omnitron-dev/omnitron/health`.

Per verificare le tabelle, le colonne e le chiavi esterne PostgreSQL richieste durante l'avvio senza includere il runtime del demone Omnitron, importa il verificatore di schema standalone da `@omnitron-dev/omnitron/readiness` (riesportato da `@omnitron-dev/titan-database/readiness`):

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

Per gli esperimenti registrati, colloca gli adapter diagnostici al di fuori degli artefatti immutabili dei worker. Verifica gli artefatti fissati prima e dopo l'attivazione e riavvia solo il worker interessato. Il ripristino operativo non deve creare silenziosamente una nuova implementazione sotto un'identità di esperimento esistente.

## Supervisionare la manutenzione con lo stesso contratto sullo stato di salute {#supervise-maintenance-with-the-same-health-contract}

Dichiara la manutenzione dell'infrastruttura come un'applicazione dell'ecosistema quando richiede un ciclo di vita indipendente. Usa Titan Scheduler per gestire gli intervalli, la prevenzione delle sovrapposizioni e lo spegnimento. Restituisci controlli nominali tramite `onHealthCheck`, in modo che la CLI e la Console riportino la stessa policy, l'ultimo tentativo completato, la capacità delle dipendenze e l'azione di ripristino. Un tick dello scheduler da solo non prova che l'operazione sia andata a buon fine.

Per una pipeline di stream durevole, una policy di pulizia sicura richiede sia un limite temporale sia la conferma di ricezione da parte di ogni consumer group. Ispeziona le posizioni dei gruppi e le voci in sospeso in modo atomico rispetto all'eliminazione: un limite calcolato da un'osservazione precedente può essere già obsoleto. Rifiuta la pulizia quando manca il consumer di journal richiesto. Limita il lavoro per singolo ciclo e riprova ricalcolando il limite dopo una risposta persa. Imposta per impostazione predefinita un componente di manutenzione riutilizzabile in modalità di osservazione; rendi l'eliminazione attiva una policy di deployment esplicita.

Il recupero della capacità deve rimanere possibile anche quando le scritture normali vengono rifiutate. Ad esempio, il trimming inline dello stream associato a `XADD` non può liberare memoria quando Redis rifiuta l'intera scrittura con un errore OOM. Testa la pulizia indipendente in presenza di quel guasto reale, così come con voci in sospeso, backlog non letto, più consumer e creazione di nuovi consumer tra la fase di osservazione e l'esecuzione. Un indicatore di capacità deve leggere il budget di scrittura e preservare la segnalazione del guasto finché il lavoro utile non riprende.

Registra nei log le transizioni di stato e i riepiloghi del lavoro limitato per ciclo, non ogni polling riuscito. Mostra la modalità di sola osservazione e la pulizia bloccata come readiness degradata, indicando il motivo per cui i dati sono stati trattenuti. Mantieni la manutenzione separata dagli artefatti applicativi immutabili quando la modifica della policy operativa non deve alterare l'implementazione registrata di un esperimento. Documenta anche i limiti di conservazione propri del producer: una guardia di manutenzione non può promettere garanzie più forti rispetto all'intera pipeline.

## Un unico contratto indipendente dal trasporto {#one-transport-independent-contract}

Importa da `@omnitron-dev/omnitron/diagnostics`, oppure da `@omnitron-dev/titan/diagnostics` in un'applicazione Titan standalone.

- `DiagnosticFinding`: `id` stabile, gravità, titolo, evidenza e rimedio opzionale.
- `DiagnosticEvent`: un finding più `eventId`, timestamp, sorgente, stato segnalato/risolto e identificatori opzionali di correlazione o risorsa.
- `DiagnosticSink.deliver(event)`: restituisce una ricevuta di accodamento o duplicato, oppure rifiuta la chiamata.
- `describeError`: formattazione limitata e sicura rispetto ai cicli delle cause annidate, inclusi `AggregateError` e i codici dei driver del database. `describeError(error, 0, sensitiveValues)` oscura inoltre i valori delle credenziali forniti prima di troncare i messaggi o le cause annidate; usala quando l'errore di un sottoprocesso può includere credenziali come argomenti posizionali.
- `sanitizeDiagnostic`: convalida il contratto, filtra i campi tramite allowlist, oscura le forme comuni di credenziali e limita testo ed evidenze prima della consegna.

Invia solo fatti operativi. L'oscuramento delle credenziali è una misura difensiva, non un'autorizzazione a includere corpi delle richieste, dati personali, letterali SQL o metadati arbitrari. Stack grezzi, header e oggetti payload non vengono inoltrati dall'adapter.

## Adapter opzionale per le notifiche Titan {#optional-titan-notification-adapter}

Le integrazioni specifiche per i sistemi di messaggistica sono deliberatamente separate. Il bridge universale utilizza un trasporto `titan-notifications` configurato, la sua coda, la sua policy di retry e la sua DLQ. Non crea alcun motore di consegna concorrente e non invia nulla finché non viene esplicitamente collegato e invocato.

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

Registra un consumer prima di pubblicare. I messaggi usano il tipo `operational.diagnostic` e i metadati `schemaVersion: 1`. Il canale predefinito è `diagnostics.operational`; gli eventi critici o di errore richiedono rispettivamente priorità urgente o alta. La deduplicazione utilizza l'identità e la transizione dell'evento con una finestra di trasporto di 24 ore. Riutilizza la stessa identità tra un tentativo e l'altro. Una consegna al di fuori di quella finestra può generare duplicati e i ricevitori devono rimanere idempotenti. Una ricevuta di accodamento conferma soltanto la ricezione da parte del broker. L'acknowledgement del consumer, i retry e la gestione della DLQ determinano la consegna successiva; non viene fornita alcuna garanzia end-to-end exactly-once.

`DiagnosticDeliveryError` indica l'assenza di consumer oppure una pubblicazione non confermata. Uno stream fallito fa fallire l'intero fan-out, anche se altri stream lo hanno accettato. Riprova con la stessa identità dell'evento: gli stream già confermati deduplicano il nuovo tentativo, mentre gli stream falliti possono accettarlo. I guasti di Redis e gli acknowledgement non validi non contano mai come duplicati. Le cause di trasporto vengono conservate con l'oscuramento delle credenziali, incluso il caso di un osservatore di errori che fallisce insieme alla pubblicazione. Ciò consente a un producer durevole esistente di mantenere il proprio record in sospeso finché tutti gli stream corrispondenti non confermano l'evento.

Le chiavi esplicite di deduplicazione preservano la punteggiatura tramite percent-encoding. Durante un aggiornamento, le chiavi precedentemente modificate tramite sostituzione con underscore avviano una nuova finestra di deduplicazione sul broker. L'idempotenza del consumer deve coprire i retry che attraversano tale confine di deployment.

## Collegare l'outbox degli avvisi Omnitron esistente {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte il payload di `monitoring.alertSink` nel contratto condiviso. Invocalo dal metodo esposto configurato come tuo alert sink. Preserva identità stabili tra un tentativo e l'altro e produce identità di evento distinte per attivazione (firing) e risoluzione (resolved).

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Attualmente l'outbox degli avvisi consegna le transizioni critiche degli avvisi ai sink configurati. Questo adapter non inoltra automaticamente tutte le righe di log o i finding di runtime. Il suo timestamp registra la ricezione sull'adapter; l'identità originale dell'avviso rimane disponibile per la correlazione. Routing verso i sistemi di messaggistica, credenziali, policy sui destinatari ed escalation sono responsabilità del consumer da aggiungere separatamente.

## Checklist per l'iniezione dei guasti {#failure-injection-checklist}

Verifica l'accesso negato, un database non raggiungibile, un fallimento di rollback, un consumer di avvisi mancante, un gestore di eventi rifiutato e il ripristino dopo ogni guasto transitorio. Controlla la causa originale, lo stato di salute e il codice di uscita, quindi verifica che i retry non ripetano gli effetti già confermati con commit. Le [garanzie di migrazione](migrations.md) descrivono i confini delle transazioni e dei checksum utilizzati da tutti i livelli del framework.


## Esaurimento dello spazio di archiviazione e titolarità dell'esecuzione {#storage-exhaustion-and-execution-ownership}

Un fallimento nella scrittura dello stato in background viene osservato immediatamente e trattenuto dall'owner residente. Non diventa una unhandled promise rejection. Gli snapshot dell'owner riportano le scritture in sospeso, il conteggio delle scritture fallite e l'errore di persistenza corrente; `execution.state-persistence` rende lo stesso finding disponibile nello stato di salute di CLI e Console. Uno snapshot **completo** successivo andato a buon fine o una cancellazione può ripristinare la durabilità dello stato corrente. Fino ad allora, il flush dello stato dell'owner rifiuta la richiesta e non è possibile certificare uno spegnimento pulito.

L'indicatore di salute `log-sinks` segnala i guasti delle destinazioni del backend e gli intervalli di byte mancanti. `execution.log-sinks` riporta l'evidenza equivalente dell'owner residente. I journal sani continuano a ricevere record quando un'altra destinazione è piena. Le scritture successive riuscite non cancellano i byte precedenti non confermati o scartati, e il testo personalizzato degli errori di trasporto è escluso dalla risposta di health check. Ispeziona la capacità dei sink e i journal conservati prima di affermare la completezza storica dei dati.

Un codice di uscita zero del backend da solo non dimostra uno spegnimento intenzionale della piattaforma. Quando l'owner non è più attivo, il supervisore richiede una ricevuta `clean:true` corrispondente al PID dell'owner osservato e al boot corrente dell'host prima di terminare come arrestato. Una ricevuta sporca, mancante o obsoleta mantiene il guardian bloccato con un motivo di riconciliazione; non avvia mai un altro owner sopra processi applicativi ancora attivi. Se non è possibile scrivere il file di stato proprio del supervisore, il suo stato privato conserva in memoria tale errore di persistenza.

Sui master gestiti con `storageRoots` virtuali, `ControllerMetricsStorage` protegge le riserve dell'host posticipando le scritture delle metriche PostgreSQL al di sotto della soglia di riserva di `1/16` (mantenendo attivi i cicli di pulizia per retention) e limitando i gauge periodici ripetuti (`sampledOut` rispetto a `droppedSamples`; vedi [protezione delle riserve dell'host virtuale](./observability.md#virtual-host-reserve-protection)). Gli scheduler batch affidabili supportati da [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) sollevano `StorageJournalFullError` (`reason: 'limit' | 'storage'`) quando viene raggiunta la quota del journal o il limite degli slot, espongono `declineReady` e `recoverCommitted` su `TrustedJournal` e riconciliano gli invii interrotti tramite `reconcile(id)` sull'handle di `bindStorageJob(...)` senza emettere nuove prenotazioni.
