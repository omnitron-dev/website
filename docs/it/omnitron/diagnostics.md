---
id: "it/omnitron/diagnostics"
slug: "/it/docs/omnitron/diagnostics"
title: "Diagnostica operativa"
description: "Interpreta un risultato diagnostico, tracciane le evidenze e verifica il ripristino nella CLI o nella Console."
locale: "it"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# Diagnostica operativa {#operational-diagnostics}

Una diagnostica deve indicare cosa è fallito, cosa è stato osservato e cosa può ripristinare il servizio. Omnitron utilizza lo stesso contratto per i risultati diagnostici nei comandi, nello stato di salute del runtime e negli adattatori di notifica. L'acquisizione non implica il ripristino e l'accettazione da parte del broker non significa che una persona abbia ricevuto il messaggio.

`doctor` verifica lo schema completo del database interno, inclusa la tabella `metrics_samples` di Titan. Il normale typecheck dei test verifica che l'elenco delle tabelle richieste copra le tabelle ereditate dai moduli oltre alle tabelle proprie di Omnitron. Una tabella delle metriche mancante rappresenta un'anomalia del database, non un grafico vuoto in stato sano.

## Indagare un guasto {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` ispeziona su richiesta i volumi montati sull'host (raggruppandoli per impronta del socket, dispositivo e ID del filesystem, e segnalando `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`), mentre `--compare-volumes <file>` confronta le differenze rispetto a uno snapshot di volumi salvato (`infra.volume-comparison`).

La diagnostica del nodo nella Console mostra gli stessi indicatori di salute della CLI. L'indicatore `runtime-diagnostics` conserva i guasti di runtime non risolti. Espandi **Evidenze e ripristino** per visualizzare cause, conteggi delle occorrenze e passaggi successivi; il link ai log mantiene il nodo selezionato. Il cambio di nodo cancella immediatamente le rilevazioni del nodo precedente. La finestra di dialogo mostra uno stato di caricamento finché il nodo selezionato non risponde e una richiesta precedente non può sovrascrivere una verifica più recente.

| Confine di guasto | Evidenze e risposta |
| --- | --- |
| Processo applicativo | Titan classifica gli errori operativi e controlla lo spegnimento; Omnitron supervisiona lo stato del processo e acquisisce i log |
| Processo demone | Rejection non gestite, eccezioni non catturate e guasti di avvio producono diagnostiche strutturate e oscurate |
| Attività pianificate | Pulizia delle sessioni, metriche, valutazione degli avvisi, heartbeat della flotta, rotazione dei log e replica conservano lo stato di guasto fino a un'esecuzione riuscita |
| Dipendenze di avvio | Migrazioni fallite, registrazione mancante nello scheduler, telemetria, trace ed elezione del leader restano visibili nello stato di salute |
| Database | Rifiuti di query, cause annidate, codici del driver, fallimenti di transazione/rollback e integrità delle migrazioni restano distinguibili |
| Osservatori di eventi | I guasti asincroni regolari e con wildcard raggiungono il chiamante; i guasti degli osservatori del ciclo di vita delle notifiche degradano lo stato di salute senza reinviare i messaggi già consegnati |
| Consegna degli avvisi | L'outbox degli avvisi esistente conserva le transizioni in sospeso e registra i fallimenti di consegna, inclusa l'assenza di consumer |
| Trasporto delle notifiche | L'adattatore diagnostico distingue tra in coda, duplicato, consumer non disponibile e pubblicazione fallita |

Lo stato di salute del runtime è una proiezione limitata di questo processo demone, non un secondo archivio persistente di eventi. Mantiene al massimo 100 codici diagnostici attivi e ne conta le ripetizioni. Il log del demone costituisce il registro persistente. I record espulsi vengono segnalati come perdita di copertura della proiezione; il riavvio azzera lo stato locale al processo, non il log. I guasti non gestiti non vengono dichiarati automaticamente ripristinati. I job periodici azzerano il proprio risultato diagnostico solo dopo la successiva esecuzione riuscita.

Il confine di emergenza su stderr utilizza scritture sincrone native. Un disco pieno, una pipe chiusa o un descrittore non scrivibile non possono emettere un errore di stream non gestito e terminare il proprietario mentre sta segnalando un altro guasto. Le scritture fallite mantengono il proprio conteggio, l'ultimo errore e il timestamp nello stato di salute di `runtime-diagnostics`, anche dopo la risoluzione del risultato originale. Questi record restano in memoria limitata; uno storage non disponibile implica che non vengono registrati in modo durevole. Il successivo tentativo di output riuscito azzera l'errore di output corrente, mentre il conteggio dei fallimenti rimane. Lo stato di salute del sink del logger di Titan e il journal durevole dei log segnalano i propri guasti asincroni e le conferme di commit; l'accettazione di una chiamata di log non ne dimostra la persistenza.

Il monitor di processo osserva le eccezioni senza sostituire la politica di spegnimento di Titan. Un'eccezione fatale non diventa sicura per il solo fatto di essere registrata nei log. Inoltre, uno stato sano non dimostra la correttezza dell'applicazione: registra i controlli di salute di dominio e monitorane la copertura. I demoni più vecchi privi dell'indicatore di runtime appaiono come copertura non esaminata in `doctor`.

## Un host in esecuzione con un disco guasto {#host-storage-health}

*Disponibile da Omnitron 0.4.15.*

Un server può continuare a rispondere alle richieste dopo aver perso un lato di un mirror a due dischi. Il disco rimanente serve letture e scritture, ma un ulteriore guasto può portare l'array offline. Un grafico dello spazio libero o un controllo di salute applicativo riuscito non può dirti quante copie dei dati rimangono.

Ogni demone Linux legge il proprio inventario dello storage del kernel all'intervallo di monitoraggio. La regola integrata **Storage Linux degradato** apre un avviso critico al primo guasto confermato. Per un mirror RAID1, nello stesso incidente possono apparire queste tre osservazioni.

| Osservazione del kernel | Interpretazione dell'operatore |
| --- | --- |
| `md0` segnala `degraded=1` e uno dei due membri sincronizzato | Il mirror ha perso la ridondanza. |
| `nvme1` segnala `state=dead` | Linux non può più utilizzare quel controller. |
| `nvme1n1` segnala `sectors=0` | Il namespace attualmente non espone capacità utilizzabile. |

Apri **Avvisi** per identificare il nodo segnalante. Con accesso in lettura al sistema, **Ispeziona storage** ti porta direttamente alla scheda **Storage** di quell'host. Usa `omnitron --json system --node <node-id>` per ottenere gli stessi dati tramite la mesh autenticata. Un guasto del kernel identifica i dispositivi interessati. Un tecnico hardware può usare queste osservazioni per distinguere un disco guasto da problemi allo slot, al controller o all'alimentazione.

I campionamenti ripetuti aggiornano lo stesso incidente. Un nodo disconnesso, un dispositivo illeggibile o un mirror ancora in fase di ricostruzione non possono confermare il ripristino. Una volta che il demone osserva il ripristino dei dispositivi interessati o dei relativi mirror associati, registra una transizione di risoluzione. Il demone di origine invia le transizioni critiche attraverso il proprio sink di avvisi configurato. Il controller mostra l'incidente quando il nodo si sincronizza. Aggiorna prima il controller, poi i nodi monitorati. I demoni più vecchi possono segnalare lo spazio libero senza segnalare lo stato di salute dell'hardware.

## Processo, stato di salute e prerequisiti di avvio {#process-health-and-start-prerequisites}

`stack list`, `stack status` e la Console mostrano il ciclo di vita del processo separatamente dallo stato di salute dell'applicazione. **In esecuzione** significa che i processi attesi sono stati osservati online; non dimostra che i loro controlli di dominio siano stati superati. **Sano**, **Avviso di salute**, **Non sano** e **Salute sconosciuta** descrivono tali controlli. Un'applicazione arrestata intenzionalmente presenta uno stato di salute **Non in esecuzione**, anziché un fallimento fittizio del probe.

Il dettaglio dello stack conserva l'applicazione, il nodo fisico e i controlli falliti o con avvisi. Una replica sana non può nascondere una replica non osservata su un altro nodo. Le misurazioni mancanti e le letture fallite di owner/nodo restano sconosciute. I lettori locali concorrenti dello stack condividono un'unica osservazione del proprietario e un processo sostituito durante tale lettura non può ereditare lo stato di salute del processo precedente. La CLI e la Console utilizzano la stessa lettura tramite `stackHealthReading` e `healthLabel` da `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prerequisiti di avvio** (`stack diagnose`) è una verifica preliminare separata e in sola lettura: spiega cosa richiederebbe o modificherebbe l'avvio. Non avvia le applicazioni e non può stabilire lo stato di salute di un avvio futuro.

## Proprietà dell'infrastruttura dello stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e la diagnosi dello stack nella Console ispezionano l'autorità di provisioning prima di verificare i servizi inferiti. Per la proprietà dell'infrastruttura `controller` ed `external`, **Proprietà dell'infrastruttura** spiega chi detiene la proprietà di provisioning/migrazioni e **Connessioni applicative** rimane **sconosciuto** finché raggiungibilità dell'endpoint, credenziali e schema non siano stati effettivamente verificati. Il nodo non crea database o container sostitutivi per rendere verde tale lettura. Dichiarazioni di infrastruttura in conflitto o un binding della sorgente del controller mancante bloccano la diagnosi con una motivazione di configurazione. Consulta [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

## Connessione RPC e replica {#rpc-connection-and-replication}

Esegui `omnitron node check <id>` oppure apri **Nodes → Diagnostics**. Entrambi
utilizzano la stessa lettura della connessione. Un'applicazione in esecuzione,
una macchina raggiungibile via SSH e una sessione RPC autenticata funzionante
sono osservazioni distinte.

Le viste di stack e release riportano **Inventory observed** o
**Inventory unavailable**. Quest'ultimo stato indica che il controller non è
riuscito a leggere l'ownership dell'applicazione; non dimostra che l'host o il
trasporto siano offline. La topologia mantiene quel nodo come **unknown** e
`stack status` riporta il relativo inventario come **unobserved**. Usa la
diagnostica del nodo per distinguere un errore di connessione da un process
owner non disponibile; la replica può rimanere attiva anche mentre l'inventario
delle applicazioni non è disponibile.

| Osservazione | Significato e passaggio successivo |
| --- | --- |
| Connected directly / through SSH | Heartbeat RPC recente e credenziale di servizio verificata; controlla la replica separatamente |
| Opening / authenticating | Stabilimento della connessione in corso |
| Disconnected / retrying | Leggi l'errore di trasporto, l'errore di cleanup, l'orario del prossimo tentativo e il numero di tentativo |
| Stale heartbeat | La raggiungibilità attuale è sconosciuta; un vecchio ping riuscito non indica lo stato di salute corrente |
| Catching up | La consegna è attiva, ma la voce in sospeso più vecchia ha almeno 60 secondi |
| Delivery active, age unavailable | Un nodo più datato segnala conferme di ricezione ma non può dimostrare l'età della coda; aggiornalo per verificare il ritardo |
| Replication behind | Ci sono voci in attesa e non è arrivata alcuna conferma di ricezione da 60 secondi |
| Replication failing | Ispeziona l'errore di lettura, ingestione o conferma segnalato; le voci in coda restano in sospeso |
| Replication unknown | Nessuna connessione autenticata recente o lettura aggiornata della replica disponibile |

Il master esegue normalmente il pull ogni 15 secondi. **In sync** indica una
coda vuota. **Keeping up** richiede sia una conferma di ricezione recente sia una
voce in sospeso più vecchia inferiore a 60 secondi. Una conferma recente da sola
non può dimostrarlo: un arretrato ampio e datato potrebbe essere ancora in fase
di recupero. I nodi più datati privi di evidenza sull'età della coda mostrano
**delivery active, queue age unavailable**, anziché uno stato di sincronizzazione
verde. Il dettaglio diagnostico include `oldestPendingAgeMs`, `lastSyncAgeMs`
locale al nodo (per evitare il clock skew) e `deliveryRatePerSecond` su una
finestra mobile di 60 secondi, incluso il tempo di inattività. Contribuiscono
solo le righe appena confermate; le conferme duplicate non aggiornano
l'avanzamento. Gli errori di lettura dal database si propagano come non
disponibili, mai come coda vuota. Il campo legacy `connected` dello slave
rappresenta il suo canale push opzionale e non costituisce una prova della
replica guidata dal master. Una richiesta di stato non riuscita viene mostrata
come **unavailable**, con la relativa motivazione.

Il relay di telemetria opzionale dispone di una propria osservazione esplicita,
interpretata in modo identico da CLI e Console tramite `relayReading(data)` da
`@omnitron-dev/omnitron/relay-reading`. Un controller che utilizza un
aggregatore di database locale segnala **local database** senza richiedere un
trasporto remoto. Un relay arrestato, una destinazione mancante, un errore di
trasporto o voci scartate restano visibili. I worker segnalano
**not applicable** perché i loro log e le loro metriche utilizzano l'outbox di
replica durevole; ispeziona l'evidenza delle relative conferme descritta sopra.
Si tratta di una risposta esplicita del nodo, mai di un'inferenza ricavata
dall'errore di un servizio mancante. I nodi più datati privi di questo
contratto, le autenticazioni non riuscite e le letture fallite restano
**unavailable** con una motivazione, senza contatori fittizi a perdita zero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Gli eventi di disconnessione di Netron e i fallimenti dell'heartbeat attivano la
riconnessione con backoff da 5 secondi a 2 minuti. Il cleanup del peer e del
tunnel SSH viene eseguito in modo indipendente con una scadenza combinata di
cinque secondi, così che una chiusura bloccata non possa disabilitare i nuovi
tentativi. Una connessione sostitutiva esegue nuovamente l'autenticazione.
`authenticated` diventa true solo dopo che il peer accetta la credenziale di
servizio e si azzera alla disconnessione. Le risposte provenienti dal vecchio
peer non possono sovrascriverne lo stato né confermare nuovo lavoro. Le
operazioni RPC non vengono rieseguite implicitamente; solo le operazioni
esplicitamente ritentabili e idempotenti aderiscono al retry.

`OmnitronNodes.getMeshStatus()` include `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` e `lastPullAt`. Questi timestamp
descrivono osservazioni, non garanzie tra un polling e l'altro. La Console
aggiorna una finestra diagnostica aperta ogni cinque secondi e mette in pausa le
richieste mentre è nascosta o occupata.

## Servizi classici e lavoro completato {#classic-services-and-completed-work}

Le applicazioni avviate tramite `script` dichiarano `readiness` nella propria
voce ecosystem. Senza di essa restano in stato `degraded` con
`readiness_not_configured`: il solo stato `online` non stabilisce la readiness.
Le applicazioni con bootstrap nativo utilizzano `hooks.onHealthCheck`; sonde HTTP
opzionali possono integrare tale verdetto.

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

Una sonda HTTP richiede lo stato atteso (200 per impostazione predefinita),
rifiuta i redirect e confronta opzionalmente campi JSON di primo livello esatti.
Ciò verifica un contratto dichiarato, non tutte le operazioni di business. Usa
`/` senza `expect` per un frontend; usa campi di dominio per un servizio. Le
risposte sono limitate a 64 KiB; la diagnostica non include mai i corpi delle
risposte né le query string degli URL. Le credenziali negli URL vengono
rifiutate.

Per un worker in background classico, dichiara una sonda `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Segnala **dopo il completamento di lavoro reale**, non su un timer indipendente
da quel lavoro:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

I fallimenti devono pubblicare `unhealthy` con i controlli falliti denominati e
un suggerimento per il ripristino. Un report iniziale `degraded` può spiegare
che il primo ciclo è ancora in sospeso. Attendi ogni scrittura; l'helper
sostituisce atomicamente un file con permessi 0600. È un'operazione nulla al di
fuori del supervisore quando non è configurato alcun percorso di report. Non
esiste alcun heartbeat healthy automatico. Imposta il limite di freschezza in
modo da coprire il lavoro effettivo più il normale intervallo di inattività; un
report mancante, obsoleto, malformato o futuro fa fallire la readiness.

Omnitron passa `OMNITRON_HEALTH_FILE` (risolto rispetto alla `cwd`
dell'applicazione) e un nuovo `OMNITRON_RUN_ID` a ogni avvio classico. I wrapper
devono ereditare queste variabili. Un report proveniente da un avvio precedente
viene rifiutato. Altri linguaggi possono pubblicare atomicamente lo stesso
contratto JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` è il tempo Unix in millisecondi al momento del completamento; usa
l'orario effettivo, non questo esempio. I report accettano da 1 a 32 controlli
denominati e al massimo 64 KiB. I symlink e i file speciali vengono rifiutati.
Un fallimento complessivo non può essere nascosto da controlli superati. I worker
con bootstrap usano l'health hook di Titan invece dei file di heartbeat.

Le misurazioni vengono eseguite su richiesta dei lettori dello stato di salute.
Letture concorrenti condividono una sonda; i risultati sono memorizzati nella
cache per `intervalMs` (5 secondi per impostazione predefinita). Una modifica
alla configurazione o un nuovo avvio invalida tale cache. Le transizioni di
stato producono eventi di log del demone `application.readiness.changed`. Il
comando CLI `health`, le sonde `health-check` dichiarate e la Console
utilizzano queste stesse misurazioni. Dopo aver aggiunto una dichiarazione
heartbeat, riavvia il relativo worker per ricevere le variabili del canale.

### Release immutabili {#immutable-releases}

Un operatore può aggiungere la readiness HTTP senza modificare una release
installata. Nel file `~/.omnitron/config.json` del nodo, `applicationReadiness`
mappa nomi esatti qualificati di applicazioni allo stesso contratto di sonda. Ad
esempio:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Unisci questo campo nella configurazione esistente del demone; non sostituire le
altre impostazioni. Un riavvio controllato del demone lo attiva. I caratteri
jolly e l'iniezione di heartbeat vengono rifiutati. Si tratta di un fallback
quando l'applicazione non ha una dichiarazione di readiness; una dichiarazione
di proprietà dell'applicazione ha la precedenza. La salute nativa del dominio è
sempre preservata. Una nuova release dell'applicazione dovrebbe dichiarare il
proprio contratto, consentendo di rimuovere questo fallback dell'operatore
durante il normale rollout.

## Stato dei container e intento dello stack {#container-state-and-stack-intent}

L'indicatore Docker legge Docker e il registro locale degli stack. I container di
uno stack locale abilitato o in esecuzione sono obbligatori: container mancanti
o arrestati fanno fallire lo stato di salute. Gli healthcheck in stato
unhealthy/starting restano visibili. Un container arrestato in modo pulito di uno
stack locale noto disabilitato viene segnalato come intenzionalmente inattivo;
il suo vecchio healthcheck fallito non viene trattato come un errore corrente.
Questa operazione non avvia, elimina né ricrea mai i container. Un container
arrestato omesso dall'**inventario corrente del reconciler** del suo stack
attivo viene segnalato come ritirato. La sola corrispondenza del nome dello stack
non può dimostrare il ritiro. Un container ritirato ancora in esecuzione rimane
un avviso e i container obbligatori mancanti continuano a causare un fallimento.

Un'ownership sconosciuta è un avviso, non la prova che un container sia
superfluo. Configurazioni non caricate, stack non registrati e letture fallite
dello stato desiderato restano espliciti. Ispeziona la configurazione del
progetto, l'avvio dello stack e i log dei container prima di modificare
l'intento. L'indisponibilità di Docker fa fallire l'indicatore anche quando uno
stato memorizzato nella cache del reconciler dichiarava la readiness. Tutti i
motivi di fallimento simultanei vengono conservati.

## Readiness di dominio {#domain-readiness}

Stato del processo e readiness rispondono a domande diverse. `online` significa
che il processo supervisionato è in esecuzione. Un worker con un event loop
funzionante può comunque non essere in grado di effettuare il commit dei dati o
completare la propria operazione di business.

Implementa `hooks.onHealthCheck(app)` nel bootstrap e restituisci il contratto
pubblico `AppHealthAnswer`:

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

Nomina la dipendenza o lo stream che ha fallito. Includi il codice di errore
stabile, la condizione osservata, l'effetto sul servizio e la verifica
successiva utile. Restituisci queste informazioni in `checks[].message`; un
oggetto `details` privato non viene inoltrato come controllo diagnostico. Il
demone antepone i nomi di applicazione/processo e porta gli stessi messaggi a
`omnitron health <app>` e alla vista sullo stato di salute dell'applicazione
nella Console.

- Verifica il lavoro completato con successo e la freschezza, non la sola
  connettività. Redis può rispondere `PING` pur rifiutando le scritture con OOM;
  un collector può ricevere eventi senza effettuarne il commit.
- Tieni conto di ogni stream obbligatorio. Risultati mancanti, cicli obsoleti e
  risposte illeggibili non devono risultare healthy tramite una lista vuota o
  uno stato predefinito.
- Preserva il verdetto di fallimento di un worker quando adatti una struttura di
  salute più datata. Non promuoverlo solo perché l'adattatore non riesce a
  identificare la causa.
- Registra le transizioni di fallimento e ripristino con il logger strutturato di
  Titan. Includi l'identità della risorsa e le evidenze, sopprimi i polling
  healthy invariati ed evita segreti e payload di richiesta grezzi.
- Ripristina lo stato healthy solo dopo il successo del lavoro richiesto. La
  riconnessione di una sorgente può lasciare una finestra di dati incompleta per
  diversi minuti; mantieni tale spiegazione finché la finestra non è utilizzabile.
  Non cancellare le evidenze di fallimento né inventare dati mancanti.

Per aggregare controlli di dominio già completati in un unico `AppHealthAnswer`
senza ripetere le sonde (preservando i fallimenti non critici tollerati), usa
`aggregateAppHealth(checks, { running, nonCritical })` esportato da
`@omnitron-dev/omnitron/health`.

Per verificare le tabelle, le colonne e le foreign key PostgreSQL richieste
durante l'avvio senza includere il runtime del demone Omnitron, importa il
verificatore di schema standalone da `@omnitron-dev/omnitron/readiness`
(riesportato da `@omnitron-dev/titan-database/readiness`):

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

Per gli esperimenti registrati, posiziona gli adattatori diagnostici al di fuori
degli artefatti immutabili dei worker. Verifica gli artefatti fissati prima e
dopo l'attivazione e riavvia solo il worker interessato. Il ripristino operativo
non deve creare silenziosamente una nuova implementazione sotto l'identità di un
esperimento esistente.

## Supervisionare la manutenzione con lo stesso contratto sullo stato di salute {#supervise-maintenance-with-the-same-health-contract}

Dichiara la manutenzione dell'infrastruttura come un'applicazione dell'ecosistema quando necessita di un ciclo di vita indipendente. Usa Titan Scheduler per gli intervalli, la prevenzione delle sovrapposizioni e l'arresto. Restituisci controlli nominati tramite `onHealthCheck`, in modo che la CLI e la Console riportino la stessa policy, l'ultimo tentativo completato, la capacità delle dipendenze e l'azione di ripristino. Un singolo tick dello scheduler non è di per sé prova che la sua operazione sia riuscita.

Per una pipeline di stream durevole, una policy di pulizia sicura richiede sia un limite di età sia la conferma da parte di ogni consumer group. Ispeziona le posizioni dei gruppi e le voci in sospeso in modo atomico rispetto all'eliminazione; un limite calcolato da un'osservazione precedente può essere già obsoleto. Rifiuta la pulizia quando manca il consumer del journal richiesto. Limita il lavoro per ciclo e riprova ricalcolando il limite dopo una risposta persa. Imposta un componente di manutenzione riutilizzabile in modalità di sola osservazione per impostazione predefinita; rendi l'eliminazione attiva una policy di deployment esplicita.

Il recupero della capacità deve rimanere possibile anche quando le scritture normali vengono rifiutate. Ad esempio, il trimming inline dello stream collegato a `XADD` non può liberare memoria quando Redis rifiuta l'intera scrittura con OOM. Testa la pulizia indipendente in presenza di quel guasto effettivo, oltre che con voci in sospeso, backlog non letto, più consumer e creazione di consumer tra l'osservazione e l'esecuzione. Un indicatore di capacità deve leggere il budget di scrittura e preservare il guasto finché non riprende il lavoro utile.

Registra nei log le transizioni di stato e i riepiloghi limitati del lavoro svolto, non ogni polling riuscito. Mostra la modalità di sola osservazione e la pulizia bloccata come readiness degradata, indicando il motivo per cui i dati sono stati trattenuti. Mantieni la manutenzione separata dagli artefatti immutabili dell'applicazione quando la modifica della policy operativa non deve alterare l'implementazione registrata di un esperimento. Documenta anche i limiti di conservazione propri del producer; una guardia di manutenzione non può promettere garanzie più forti rispetto all'intera pipeline.

## Un unico contratto indipendente dal trasporto {#one-transport-independent-contract}

Importa da `@omnitron-dev/omnitron/diagnostics`, oppure da `@omnitron-dev/titan/diagnostics` in un'applicazione Titan standalone.

- `DiagnosticFinding`: `id` stabile, gravità, titolo, evidenze e rimedio opzionale.
- `DiagnosticEvent`: una segnalazione più `eventId`, timestamp, sorgente, stato attivo/risolto e identificatori opzionali di correlazione/risorsa.
- `DiagnosticSink.deliver(event)`: restituisce una ricevuta di accodamento/duplicato oppure rifiuta.
- `describeError`: formattazione limitata e sicura rispetto ai cicli delle cause annidate, inclusi `AggregateError` e i codici dei driver di database. `describeError(error, 0, sensitiveValues)` oscura inoltre i valori delle credenziali forniti prima di troncare i messaggi o le cause annidate; usalo quando un errore di un sottoprocesso può includere credenziali come argomenti posizionali.
- `sanitizeDiagnostic`: valida il contratto, applica una allowlist ai campi, oscura le forme comuni di credenziali e limita il testo e le evidenze prima della consegna.

Invia esclusivamente fatti operativi. L'oscuramento delle credenziali è una misura difensiva, non un permesso per includere corpi delle richieste, dati personali, letterali SQL o metadati arbitrari. Stack grezzi, header e oggetti payload non vengono inoltrati dall'adapter.

## Adapter opzionale per le notifiche Titan {#optional-titan-notification-adapter}

Le integrazioni specifiche per i sistemi di messaggistica sono deliberatamente separate. Il bridge universale utilizza un trasporto `titan-notifications` configurato, la sua coda, la policy di retry e la DLQ. Non crea alcun motore di consegna concorrente e non invia nulla finché non viene esplicitamente collegato e invocato.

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

Registra un consumer prima di pubblicare. I messaggi usano il tipo `operational.diagnostic` e i metadati `schemaVersion: 1`. Il canale predefinito è `diagnostics.operational`; gli eventi critici/di errore richiedono priorità urgente/alta. La deduplicazione utilizza l'identità dell'evento e la transizione con una finestra di trasporto di 24 ore. Riutilizza la stessa identità tra i tentativi successivi. La consegna al di fuori di tale finestra può produrre duplicati e i ricevitori devono rimanere idempotenti. Una ricevuta di accodamento conferma soltanto la ricezione da parte del broker. L'acknowledgement del consumer, i retry e la gestione della DLQ determinano la consegna successiva; non viene garantita alcuna semantica exactly-once end-to-end.

`DiagnosticDeliveryError` indica l'assenza di un consumer o una pubblicazione non confermata. Uno stream fallito rifiuta l'intero fan-out, anche se altri stream lo hanno accettato. Riprova con la stessa identità dell'evento: gli stream confermati deduplicano il nuovo tentativo, mentre gli stream falliti possono accettarlo. I guasti di Redis e gli acknowledgement non validi non vengono mai conteggiati come duplicati. Le cause di trasporto vengono conservate con l'oscuramento delle credenziali, incluso il caso in cui un error observer fallisca insieme alla pubblicazione. Ciò consente a un producer durevole esistente di mantenere il proprio record in sospeso finché tutti gli stream corrispondenti non confermano l'evento.

Le chiavi di deduplicazione esplicite preservano la punteggiatura tramite percent-encoding. Durante un aggiornamento, le chiavi precedentemente modificate tramite sostituzione con underscore avviano una nuova finestra di deduplicazione sul broker. L'idempotenza del consumer deve coprire i retry che attraversano quel confine di deployment.

## Collegare l'outbox degli avvisi Omnitron esistente {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte il payload di `monitoring.alertSink` nel contratto condiviso. Chiamalo dal metodo esposto configurato come alert sink. Preserva identità stabili tra i retry e produce identità di evento separate per lo stato attivo e risolto.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Attualmente l'outbox degli avvisi consegna le transizioni critiche degli avvisi ai sink configurati. Questo adapter non inoltra automaticamente tutte le righe di log o le segnalazioni di runtime. Il suo timestamp registra la ricezione presso l'adapter; l'identità originale dell'avviso rimane disponibile per la correlazione. Il routing verso il sistema di messaggistica, le credenziali, la policy dei destinatari e l'escalation sono responsabilità del consumer da aggiungere separatamente.

## Checklist per la failure injection {#failure-injection-checklist}

Testa l'accesso negato, un database non raggiungibile, un errore di rollback, un consumer di avvisi mancante, un gestore di eventi rifiutato e il ripristino dopo ogni guasto transitorio. Controlla la causa originale, lo stato di salute e il codice di uscita, quindi verifica che i retry non ripetano gli effetti già confermati. Le [garanzie di migrazione](migrations.md) descrivono i confini di transazione e checksum utilizzati da tutti i livelli del framework.


## Esaurimento dello spazio di archiviazione e ownership dell'esecuzione {#storage-exhaustion-and-execution-ownership}

Una scrittura di stato in background fallita viene osservata immediatamente e trattenuta dal resident owner. Non diventa una unhandled promise rejection. Gli snapshot dell'owner riportano le scritture in sospeso, il conteggio delle scritture fallite e l'errore di persistenza corrente; `execution.state-persistence` rende la stessa segnalazione disponibile nello stato di salute della CLI e della Console. Uno snapshot **completo** successivo riuscito o una pulizia possono ripristinare la durabilità dello stato corrente. Fino ad allora, il flush dello stato dell'owner viene rifiutato e non è possibile certificare un arresto pulito.

L'indicatore di stato di salute `log-sinks` segnala i guasti delle destinazioni backend e le lacune in byte. `execution.log-sinks` riporta le evidenze equivalenti del resident owner. I journal integri continuano a ricevere record quando un'altra destinazione è piena. Le scritture successive riuscite non cancellano i byte precedenti non confermati o scartati, e il testo personalizzato degli errori di trasporto è escluso dalla risposta sullo stato di salute. Ispeziona la capacità del sink e i journal conservati prima di affermare la completezza storica dei dati.

Un codice di uscita pari a zero del backend da solo non dimostra un arresto intenzionale della piattaforma. Quando l'owner non è più presente, il supervisore richiede una ricevuta `clean:true` corrispondente al PID dell'owner osservato e all'avvio corrente dell'host prima di terminare come arrestato. Una ricevuta sporca, mancante o obsoleta mantiene il guardian bloccato con un motivo di riconciliazione; non avvia mai un altro owner sopra processi applicativi sopravvissuti. Se il file di stato proprio del supervisore non può essere scritto, il suo stato privato conserva in memoria quel guasto di persistenza.
