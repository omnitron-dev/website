---
id: "it/omnitron/diagnostics"
slug: "/it/docs/omnitron/diagnostics"
title: "Diagnostica operativa"
description: "Interpretare un risultato diagnostico, tracciarne le evidenze e verificare il ripristino nella CLI o nella Console."
locale: "it"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# Diagnostica operativa {#operational-diagnostics}

Una diagnostica deve indicare che cosa ha fallito, che cosa è stato osservato e che cosa può ripristinare il servizio. Omnitron utilizza lo stesso contratto dei risultati nei comandi, nello stato di integrità a runtime e negli adapter di notifica. La cattura non implica il ripristino e l'accettazione da parte del broker non significa che una persona abbia ricevuto un messaggio.

`doctor` verifica lo schema completo del database interno, inclusa la tabella `metrics_samples` di Titan. Il normale typecheck dei test verifica che l'elenco delle tabelle richieste copra sia le tabelle ereditate dai moduli sia le tabelle proprie di Omnitron. Una tabella delle metriche mancante è un'anomalia del database, non un grafico vuoto in buono stato.

## Analizzare un guasto {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

La diagnostica dei nodi della Console mostra gli stessi indicatori di integrità della CLI. L'indicatore `runtime-diagnostics` conserva i guasti a runtime non risolti. Espandi **Evidenze e ripristino** per vedere cause, conteggi delle occorrenze e passaggi successivi; il link ai log mantiene il nodo selezionato. Il cambio di nodo cancella immediatamente le letture del nodo precedente. La finestra di dialogo mostra lo stato di caricamento finché il nodo selezionato non risponde e una richiesta precedente non può sovrascrivere una verifica più recente.

| Confine di guasto | Evidenze e risposta |
| --- | --- |
| Processo applicativo | Titan classifica gli errori operativi e controlla l'arresto; Omnitron supervisiona lo stato del processo e cattura i log |
| Processo demone | Rejection non gestite, eccezioni non intercettate ed errori di avvio producono diagnostiche strutturate e oscurate |
| Attività pianificate | Pulizia delle sessioni, metriche, valutazione degli avvisi, heartbeat della flotta, rotazione dei log e replica mantengono lo stato di errore fino a un'esecuzione riuscita |
| Dipendenze di avvio | Migrazioni fallite, registrazione dello scheduler mancante, telemetria, tracce ed elezione del leader restano visibili nello stato di integrità |
| Database | Rifiuti delle query, cause annidate, codici del driver, errori di transazione/rollback e integrità delle migrazioni restano distinguibili |
| Observer di eventi | I guasti asincroni regolari e wildcard raggiungono il chiamante; i guasti degli observer del ciclo di vita delle notifiche degradano l'integrità senza reinviare i messaggi già consegnati |
| Consegna degli avvisi | L'outbox degli avvisi esistente conserva le transizioni in sospeso e registra i fallimenti di consegna, inclusi i consumer assenti |
| Trasporto delle notifiche | L'adapter diagnostico distingue tra in coda, duplicato, consumer non disponibile e pubblicazione fallita |

Lo stato di integrità a runtime è una proiezione limitata di questo processo demone, non un secondo archivio persistente di eventi. Conserva al massimo 100 codici diagnostici attivi e conta le ripetizioni. Il log del demone è la registrazione persistente. I record rimossi vengono segnalati come perdita di copertura della proiezione; il riavvio azzera lo stato locale del processo, non il log. I guasti non gestiti non vengono dichiarati automaticamente ripristinati. I job periodici azzerano il proprio risultato solo dopo la successiva esecuzione riuscita.

Il confine di emergenza su stderr utilizza scritture sincrone native. Un disco pieno, una pipe chiusa o un descrittore non scrivibile non possono emettere un errore di stream non gestito e terminare l'owner mentre sta segnalando un altro guasto. Le scritture fallite conservano il proprio conteggio, l'ultimo errore e il timestamp nello stato di integrità `runtime-diagnostics`, anche dopo la risoluzione dell'anomalia originale. Questi record restano nella memoria limitata; un'archiviazione non disponibile implica che non siano registrati in modo durevole. Il successivo tentativo di output riuscito cancella l'errore di output corrente, mentre il conteggio dei fallimenti rimane. Lo stato di integrità del sink del logger di Titan e il journal durevole dei log segnalano i propri errori asincroni e le conferme di commit; accettare una chiamata di log non dimostra la persistenza.

Il monitor di processo osserva le eccezioni senza sostituire la policy di arresto di Titan. Un'eccezione fatale non diventa sicura per il solo fatto di essere registrata nei log. Inoltre, uno stato integro non dimostra la correttezza dell'applicazione: registra i controlli di integrità di dominio e monitorane la copertura. I demoni più vecchi privi dell'indicatore runtime appaiono come copertura non esaminata in `doctor`.

## Un host in esecuzione con un disco guasto {#host-storage-health}

*Disponibile da Omnitron 0.4.15.*

Un server può continuare a rispondere alle richieste dopo aver perso un lato di un mirror a due dischi. Il disco rimanente serve letture e scritture, ma un altro guasto può portare l'array offline. Un grafico dello spazio libero o un controllo di integrità applicativo riuscito non possono dirti quante copie dei dati rimangono.

Ogni demone Linux legge il proprio inventario di archiviazione del kernel a ogni intervallo di monitoraggio. La regola integrata **Linux storage degraded** apre un avviso critico al primo guasto confermato. Per un mirror RAID1, queste tre osservazioni possono comparire nello stesso incidente.

| Osservazione del kernel | Interpretazione per l'operatore |
| --- | --- |
| `md0` segnala `degraded=1` e uno dei due membri sincronizzato | Il mirror ha perso la ridondanza. |
| `nvme1` segnala `state=dead` | Linux non può più utilizzare quel controller. |
| `nvme1n1` segnala `sectors=0` | Il namespace attualmente non espone alcuna capacità utilizzabile. |

Apri **Avvisi** per identificare il nodo segnalante. Con l'accesso in lettura al sistema, **Ispeziona archiviazione** ti porta direttamente alla scheda **Archiviazione** di quell'host. Usa `omnitron --json system --node <node-id>` per ottenere gli stessi dati sulla mesh autenticata. Un guasto del kernel identifica i dispositivi interessati. Un tecnico hardware può usare queste osservazioni per distinguere un'unità guasta da problemi relativi allo slot, al controller o all'alimentazione.

Campioni ripetuti aggiornano lo stesso incidente. Un nodo disconnesso, un dispositivo illeggibile o un mirror ancora in ricostruzione non possono confermare il ripristino. Quando il demone osserva il ripristino dei dispositivi interessati o dei relativi mirror associati, registra una transizione risolta. Il demone di origine recapita le transizioni critiche tramite il sink degli avvisi configurato. Il controller mostra l'incidente quando il nodo si sincronizza. Aggiorna prima il controller, poi i nodi monitorati. I demoni più vecchi possono segnalare lo spazio libero senza segnalare lo stato dell'hardware.

## Processo, integrità e prerequisiti di avvio {#process-health-and-start-prerequisites}

`stack list`, `stack status` e la Console mostrano il ciclo di vita del processo separatamente dall'integrità dell'applicazione. **In esecuzione** significa che i processi attesi sono stati osservati online; non dimostra che i relativi controlli di dominio siano stati superati. **Integro**, **Avviso di integrità**, **Non integro** e **Integrità sconosciuta** descrivono tali controlli. Un'applicazione arrestata intenzionalmente ha stato di integrità **Non in esecuzione**, anziché un fallimento fittizio di un probe.

Il dettaglio dello stack conserva l'applicazione, il nodo fisico e i controlli falliti o in stato di avviso. Una replica integra non può nascondere una replica non osservata su un altro nodo. Le misurazioni mancanti e le letture fallite di owner o nodo restano sconosciute. I lettori concorrenti dello stack locale condividono una sola osservazione dell'owner e un processo sostituito durante quella lettura non può ereditare l'integrità del processo precedente. CLI e Console utilizzano la stessa lettura.

**Prerequisiti di avvio** (`stack diagnose`) è un controllo preliminare separato in sola lettura: spiega che cosa richiederebbe o modificherebbe l'avvio. Non avvia le applicazioni e non può stabilire l'integrità di un avvio futuro.

## Titolarità dell'infrastruttura dello stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e la diagnosi dello stack nella Console verificano l'autorità di provisioning prima di controllare i servizi dedotti. Per la titolarità dell'infrastruttura `controller` ed `external`, **Titolarità dell'infrastruttura** spiega chi detiene la responsabilità di provisioning e migrazioni, mentre **Connessioni dell'applicazione** resta **sconosciuto** finché raggiungibilità dell'endpoint, credenziali e schema non vengono effettivamente verificati. Il nodo non crea database o container sostitutivi per rendere verde quella lettura. Dichiarazioni infrastrutturali in conflitto o un binding di origine del controller mancante bloccano la diagnosi con una motivazione di configurazione. Vedi [titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

## Connessione RPC e replica {#rpc-connection-and-replication}

Esegui `omnitron node check <id>` oppure apri **Nodi → Diagnostica**. Entrambi utilizzano la stessa lettura della connessione. Un'applicazione in esecuzione, una macchina raggiungibile via SSH e una sessione RPC autenticata funzionante sono osservazioni distinte.

Le viste di stack e release riportano **Inventario osservato** o **Inventario non disponibile**. Il secondo caso significa che il controller non è riuscito a leggere la titolarità dell'applicazione; non dimostra che l'host o il trasporto siano offline. La topologia mantiene quel nodo come **sconosciuto** e `stack status` ne segnala l'inventario come **non osservato**. Usa la diagnostica del nodo per distinguere un errore di connessione da un process owner non disponibile; la replica può rimanere attiva mentre l'inventario applicativo non è disponibile.

| Osservazione | Significato e passo successivo |
| --- | --- |
| Connesso direttamente / tramite SSH | Heartbeat RPC recente e credenziale di servizio verificata; controlla la replica separatamente |
| Apertura / autenticazione in corso | L'instaurazione della connessione è in corso |
| Disconnesso / nuovo tentativo | Leggi l'errore di trasporto, l'errore di pulizia, l'ora del prossimo tentativo e il numero del tentativo |
| Heartbeat obsoleto | La raggiungibilità attuale è sconosciuta; un vecchio ping riuscito non rappresenta lo stato di integrità attuale |
| In recupero | La consegna è attiva, ma la voce in sospeso più vecchia ha almeno 60 secondi |
| Consegna attiva, età non disponibile | Un nodo più vecchio segnala le conferme ma non può dimostrare l'età della coda; aggiornalo per verificare il ritardo |
| Replica in ritardo | Ci sono voci in attesa e non è arrivata alcuna conferma per 60 secondi |
| Replica in errore | Esamina l'errore segnalato in lettura, ingestione o conferma; le voci in coda restano in sospeso |
| Replica sconosciuta | Non è disponibile alcuna connessione autenticata recente né una lettura aggiornata della replica |

Il master esegue normalmente il pull ogni 15 secondi. **Sincronizzato** significa coda vuota. **Al passo** richiede sia una conferma recente sia una voce in sospeso più vecchia inferiore a 60 secondi. Una conferma recente da sola non può dimostrarlo: un ampio backlog vecchio può comunque essere in fase di recupero. I nodi più vecchi privi di evidenza sull'età della coda mostrano **consegna attiva, età della coda non disponibile**, anziché uno stato di sincronizzazione verde. Il dettaglio diagnostico include `oldestPendingAgeMs`, `lastSyncAgeMs` locale al nodo (per evitare lo sfasamento degli orologi) e `deliveryRatePerSecond` su una finestra mobile di 60 secondi, incluso il tempo di inattività. Contribuiscono solo le righe appena confermate; le conferme duplicate non aggiornano l'avanzamento. Gli errori di lettura del database si propagano come non disponibili, mai come coda vuota. Il campo legacy `connected` dello slave rappresenta il suo canale push opzionale e non è un'evidenza della replica guidata dal master. Una richiesta di stato fallita viene mostrata come **non disponibile**, con la relativa motivazione.

Il relay di telemetria opzionale dispone di una propria osservazione esplicita. Un controller che utilizza un aggregatore su database locale segnala **database locale** senza richiedere un trasporto remoto. Un relay fermo, una destinazione mancante, un errore di trasporto o voci scartate restano visibili. I worker segnalano **non applicabile** perché i loro log e le loro metriche utilizzano l'outbox durevole di replica; verifica le relative evidenze di conferma sopra descritte. Questa è una risposta esplicita del nodo, mai un'inferenza ricavata da un errore di servizio mancante. I nodi più vecchi privi di questo contratto, le autenticazioni fallite e le letture fallite restano **non disponibili** con una motivazione, senza contatori fittizi a zero perdite.

Gli eventi di disconnessione di Netron e i fallimenti di heartbeat attivano la riconnessione con backoff da 5 secondi a 2 minuti. La pulizia del peer e del tunnel SSH viene eseguita in modo indipendente e ha una scadenza combinata di cinque secondi, così che una chiusura bloccata non possa disabilitare i nuovi tentativi. Una connessione sostitutiva esegue nuovamente l'autenticazione. `authenticated` diventa true solo dopo che quel peer accetta la credenziale di servizio e viene reimpostato alla disconnessione. Le risposte del vecchio peer non possono sovrascriverne lo stato né confermare nuovo lavoro. Le operazioni RPC non vengono rieseguite implicitamente; solo le operazioni esplicitamente ritentabili e idempotenti aderiscono al retry.

`OmnitronNodes.getMeshStatus()` include `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` e `lastPullAt`. Questi timestamp descrivono osservazioni, non garanzie tra un polling e l'altro. La Console aggiorna una finestra diagnostica aperta ogni cinque secondi e mette in pausa le richieste mentre è nascosta o occupata.

## Servizi classici e lavoro completato {#classic-services-and-completed-work}

Le applicazioni avviate tramite `script` dichiarano `readiness` nella propria
voce di ecosistema. Senza questa dichiarazione rimangono in stato `degraded` con
`readiness_not_configured`: lo stato `online` da solo non stabilisce la readiness.
Le applicazioni con bootstrap nativo utilizzano `hooks.onHealthCheck`; i probe
HTTP opzionali possono integrare tale responso.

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

Un probe HTTP richiede lo status atteso (200 per impostazione predefinita),
rifiuta i redirect e facoltativamente verifica la corrispondenza esatta di campi
JSON di primo livello. Questo controlla un contratto dichiarato, non tutte le
operazioni di business. Usa `/` senza `expect` per un frontend; usa campi di
dominio per un servizio. Le risposte sono limitate a 64 KiB; la diagnostica non
include mai i corpi delle risposte o le query string degli URL. Le credenziali
negli URL vengono rifiutate.

Per un worker in background classico, dichiara un probe `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Segnala **dopo il completamento effettivo del lavoro**, non su un timer
indipendente da tale lavoro:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

I fallimenti devono pubblicare `unhealthy` con i controlli falliti nominati e un
suggerimento di ripristino. Un report iniziale `degraded` può spiegare che il
primo ciclo è ancora in sospeso. Attendi (`await`) ogni scrittura; l'helper
sostituisce atomicamente un file con permessi 0600. È una no-op al di fuori del
supervisore quando non è configurato alcun percorso di report. Non esiste alcun
heartbeat sano automatico. Imposta il limite di freschezza in modo da coprire il
lavoro effettivo più il suo normale intervallo di inattività; un report mancante,
obsoleto, malformato o con timestamp futuro fa fallire la readiness.

Omnitron passa `OMNITRON_HEALTH_FILE` (risolto rispetto alla `cwd`
dell'applicazione) e un nuovo `OMNITRON_RUN_ID` a ogni avvio classico. I wrapper
devono ereditare queste variabili. Un report proveniente da un avvio precedente
viene rifiutato. Altri linguaggi possono pubblicare atomicamente lo stesso
contratto JSON UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` è l'ora Unix in millisecondi al completamento; usa l'ora effettiva,
non questo esempio. I report accettano 1–32 controlli nominati e al massimo 64 KiB.
I symlink e i file speciali vengono rifiutati. Un fallimento complessivo non può
essere nascosto da controlli superati. I worker con bootstrap usano l'hook di
health di Titan anziché i file heartbeat.

Le misurazioni sono guidate dalla domanda dei lettori di health. Letture
concorrenti condividono un probe; i risultati vengono memorizzati nella cache
per `intervalMs` (5 secondi per impostazione predefinita). Una modifica alla
configurazione o un nuovo avvio invalida tale cache. Le transizioni di stato
producono eventi di log del demone `application.readiness.changed`. Il comando
CLI `health`, i probe `health-check` dichiarati e la Console utilizzano queste
stesse misurazioni. Dopo aver aggiunto una dichiarazione heartbeat, riavvia il
relativo worker per ricevere le variabili del canale.

### Release immutabili {#immutable-releases}

Un operatore può aggiungere la readiness HTTP senza modificare una release
installata. Nel file `~/.omnitron/config.json` del nodo, `applicationReadiness`
mappa i nomi esatti qualificati delle app sullo stesso contratto di probe. Ad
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

Unisci questo campo nella configurazione esistente del demone; non sostituire
altre impostazioni. Un riavvio controllato del demone lo attiva. I caratteri
jolly (wildcard) e l'iniezione di heartbeat vengono rifiutati. Questo è un
fallback quando l'applicazione non ha alcuna dichiarazione di readiness; una
dichiarazione appartenente all'applicazione ha la precedenza. La health di
dominio nativa viene sempre preservata. Una nuova release dell'applicazione
dovrebbe dichiarare il proprio contratto, consentendo di rimuovere questo
fallback dell'operatore durante il normale rollout.

## Stato dei container e intento dello stack {#container-state-and-stack-intent}

L'indicatore Docker legge Docker e il registro locale degli stack. I container di
uno stack locale abilitato o in esecuzione sono obbligatori: container mancanti o
arrestati fanno fallire la health. Gli healthcheck in stato unhealthy o starting
rimangono visibili. Un container arrestato in modo pulito appartenente a uno
stack locale noto e disabilitato viene segnalato come intenzionalmente inattivo;
il suo vecchio healthcheck fallito non viene trattato come un fallimento
corrente. Questo non avvia, elimina o ricrea mai i container. Un container
arrestato omesso dall'**inventario corrente del reconciler** del suo stack attivo
viene segnalato come ritirato. Il solo nome corrispondente dello stack non può
dimostrare il ritiro. Un container ritirato ancora in esecuzione rimane un
avviso e i container obbligatori mancanti continuano a fallire.

Una proprietà sconosciuta è un avviso, non la prova che un container non sia
necessario. Configurazione non caricata, stack non registrati e letture fallite
dello stato desiderato rimangono espliciti. Ispeziona la configurazione del
progetto, l'avvio dello stack e i log dei container prima di modificare
l'intento. L'indisponibilità di Docker fa fallire l'indicatore anche quando uno
stato memorizzato nella cache del reconciler dichiarava la readiness. Tutti i
motivi di fallimento simultanei vengono conservati.

## Readiness di dominio {#domain-readiness}

Lo stato del processo e la readiness rispondono a domande diverse. `online`
significa che il processo supervisionato è in esecuzione. Un worker con un event
loop funzionante può comunque non essere in grado di effettuare il commit dei
dati o completare la propria operazione di business.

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

Nomina la dipendenza o lo stream fallito. Includi il codice di errore stabile, la
condizione osservata, l'effetto sul servizio e il prossimo controllo utile.
Restituisci questi dati in `checks[].message`; un oggetto privato `details` non
viene inoltrato come controllo diagnostico. Il demone antepone i nomi di
applicazione/processo e trasporta gli stessi messaggi a `omnitron health <app>`
e alla vista health dell'applicazione nella Console.

- Verifica il lavoro completato con successo e la freschezza, non la sola
  connettività. Redis può rispondere a `PING` mentre rifiuta le scritture con
  OOM; un collector può ricevere eventi senza effettuarne il commit di alcuno.
- Tieni conto di ogni stream richiesto. Risultati mancanti, cicli obsoleti e
  risposte illeggibili non devono diventare sani tramite una lista vuota o uno
  stato predefinito.
- Preserva il responso di fallimento di un worker quando adatti un formato di
  health precedente. Non promuoverlo solo perché l'adapter non riesce a
  identificare la causa.
- Registra le transizioni di fallimento e ripristino con il logger strutturato di
  Titan. Includi l'identità della risorsa e le evidenze, sopprimi i sondaggi
  sani invariati ed evita segreti e payload grezzi delle richieste.
- Ripristina la health solo dopo che il lavoro richiesto ha successo. Riconnettere
  una sorgente può lasciare una finestra di dati incompleta per diversi minuti;
  mantieni tale spiegazione finché la finestra non è utilizzabile. Non cancellare
  le prove del fallimento né inventare dati mancanti.

Per gli esperimenti registrati, posiziona gli adapter diagnostici al di fuori
degli artefatti immutabili del worker. Verifica gli artefatti fissati (pinned)
prima e dopo l'attivazione e riavvia solo il worker interessato. Il ripristino
operativo non deve creare silenziosamente una nuova implementazione sotto
un'identità di esperimento esistente.

## Supervisionare la manutenzione con lo stesso contratto di health {#supervise-maintenance-with-the-same-health-contract}

Dichiara la manutenzione dell'infrastruttura come un'applicazione dell'ecosistema
quando necessita di un ciclo di vita indipendente. Usa Titan Scheduler per gli
intervalli, la prevenzione delle sovrapposizioni e lo shutdown. Restituisci
controlli nominati tramite `onHealthCheck`, in modo che la CLI e la Console
segnalino la stessa policy, l'ultimo tentativo completato, la capacità delle
dipendenze e l'azione di ripristino. Un tick dello scheduler da solo non è prova
che la sua operazione sia riuscita.

Per una pipeline di stream durevoli, una policy di pulizia sicura necessita sia
di un limite di età sia della conferma (acknowledgement) da parte di ogni
consumer group. Ispeziona le posizioni dei gruppi e le voci in sospeso in modo
atomico insieme all'eliminazione; un limite calcolato da un'osservazione
precedente può già essere obsoleto. Rifiuta la pulizia quando il consumer del
journal richiesto è mancante. Limita il lavoro per ciclo e riprova ricalcolando
il limite dopo una risposta persa. Imposta per impostazione predefinita un
componente di manutenzione riutilizzabile in modalità di sola osservazione; rendi
l'eliminazione attiva una policy di deployment esplicita.

Il ripristino della capacità deve rimanere possibile quando le normali scritture
vengono rifiutate. Ad esempio, il trimming inline dello stream collegato a
`XADD` non può liberare memoria quando Redis rifiuta l'intera scrittura con OOM.
Testa la pulizia indipendente in presenza di quel fallimento effettivo, così come
voci in sospeso, backlog non letto, consumer multipli e creazione di consumer
tra l'osservazione e l'esecuzione. Un indicatore di capacità deve leggere il
budget di scrittura e preservare il fallimento finché il lavoro utile non
riprende.

Registra le transizioni di stato e riepiloghi limitati del lavoro, non ogni
sondaggio riuscito. Mostra la modalità di sola osservazione e la pulizia bloccata
come readiness degradata, indicando il motivo per cui i dati sono stati
conservati. Mantieni la manutenzione separata dagli artefatti immutabili
dell'applicazione quando la modifica della policy operativa non deve alterare
l'implementazione registrata di un esperimento. Documenta anche i limiti di
retention propri del producer; una guardia di manutenzione non può promettere
garanzie più forti dell'intera pipeline.

## Un unico contratto indipendente dal trasporto {#one-transport-independent-contract}

Importa da `@omnitron-dev/omnitron/diagnostics`, oppure da
`@omnitron-dev/titan/diagnostics` in un'applicazione Titan autonoma.

- `DiagnosticFinding`: `id` stabile, gravità, titolo, evidenze e rimedio
  opzionale.
- `DiagnosticEvent`: un finding più `eventId`, timestamp, sorgente, stato
  raised/resolved e identificatori opzionali di correlazione/risorsa.
- `DiagnosticSink.deliver(event)`: restituisce una ricevuta di accodamento o
  duplicato oppure rifiuta.
- `describeError`: formattazione limitata e sicura rispetto ai cicli delle cause
  annidate, inclusi `AggregateError` e codici dei driver di database.
  `describeError(error, 0, sensitiveValues)` oscura anche i valori di
  credenziali forniti prima di troncare i messaggi o le cause annidate; usalo
  quando un errore di sottoprocesso può includere credenziali come argomenti
  posizionali.
- `sanitizeDiagnostic`: valida il contratto, applica una allowlist ai campi,
  oscura le forme comuni di credenziali e limita testo ed evidenze prima della
  consegna.

Invia esclusivamente fatti operativi. L'oscuramento delle credenziali è una
difesa, non un permesso per includere corpi delle richieste, dati personali,
letterali SQL o metadati arbitrari. Stack grezzi, header e oggetti payload non
vengono inoltrati dall'adapter.

## Adapter opzionale per le notifiche Titan {#optional-titan-notification-adapter}

Le integrazioni specifiche per i sistemi di messaggistica sono deliberatamente
separate. Il bridge universale utilizza un trasporto `titan-notifications`
configurato, la sua coda, la sua policy di retry e la sua DLQ. Non crea alcun
motore di consegna concorrente e non invia nulla finché non viene collegato e
invocato esplicitamente.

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
`operational.diagnostic` e i metadati `schemaVersion: 1`. Il canale predefinito
è `diagnostics.operational`; gli eventi critical/error richiedono priorità
urgent/high. La deduplicazione utilizza l'identità dell'evento e la transizione
con una finestra di trasporto di 24 ore. Riutilizza la stessa identità tra i
tentativi di retry. Una consegna al di fuori di tale finestra può generare
duplicati e i ricevitori devono rimanere idempotenti. Una ricevuta di accodamento
conferma solo il broker. La conferma del consumer, i retry e la gestione della
DLQ determinano la consegna successiva; non viene dichiarata alcuna garanzia
exactly-once end-to-end.

`DiagnosticDeliveryError` indica l'assenza di un consumer o una pubblicazione
non confermata. Uno stream fallito rifiuta l'intero fan-out, anche se altri
stream lo hanno accettato. Riprova con la stessa identità dell'evento: gli stream
confermati deduplicano il retry, mentre gli stream falliti possono accettarlo. I
fallimenti di Redis e le conferme non valide non contano mai come duplicati. Le
cause di trasporto vengono conservate con l'oscuramento delle credenziali,
incluso un observer degli errori che fallisce insieme alla pubblicazione. Questo
consente a un producer durevole esistente di mantenere il proprio record in
sospeso finché tutti gli stream corrispondenti non confermano l'evento.

Le chiavi di deduplicazione esplicite preservano la punteggiatura tramite la
codifica percentuale (percent encoding). Durante l'aggiornamento, le chiavi
precedentemente modificate dalla sostituzione con underscore avviano una nuova
finestra di deduplicazione del broker. L'idempotenza del consumer deve coprire i
retry che attraversano tale confine di deployment.

## Collegare l'outbox degli avvisi esistente di Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte il payload di `monitoring.alertSink`
nel contratto condiviso. Chiamalo dal metodo esposto configurato come tuo alert
sink. Preserva identità stabili tra i retry e produce identità di evento
separate per firing e resolved.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

L'outbox degli avvisi attualmente consegna transizioni di avviso critiche ai
sink configurati. Questo adapter non inoltra automaticamente tutte le righe di
log o i finding di runtime. Il suo timestamp registra la ricezione presso
l'adapter; l'identità originale dell'avviso rimane disponibile per la
correlazione. Il routing della messaggistica, le credenziali, la policy dei
destinatari e l'escalation sono responsabilità del consumer da aggiungere
separatamente.

## Checklist per l'iniezione di guasti {#failure-injection-checklist}

Testate l'accesso negato, un database irraggiungibile, un errore di rollback, un
consumer di alert mancante, un handler di eventi rifiutato e il ripristino dopo
ogni errore transitorio. Verificate la causa originale, lo stato di salute e il
codice di uscita, quindi accertatevi che i nuovi tentativi non ripetano gli
effetti già confermati. [Garanzie sulle migrazioni](migrations.md) descrive i
confini delle transazioni e dei checksum utilizzati da tutti i livelli del
framework.


## Esaurimento dello storage e ownership dell'esecuzione {#storage-exhaustion-and-execution-ownership}

Una scrittura di stato in background non riuscita viene rilevata immediatamente
e conservata dall'owner residente. Non diventa una promise rejection non
gestita. Gli snapshot dell'owner riportano le scritture in sospeso, il conteggio
delle scritture non riuscite e l'errore di persistenza corrente;
`execution.state-persistence` rende disponibile lo stesso riscontro nello stato
di salute di CLI e Console. Uno snapshot **completo** successivo o
un'operazione di pulizia riuscita può ripristinare la durabilità dello stato
corrente. Fino ad allora, il flush dello stato dell'owner viene rifiutato e non
è possibile certificare un arresto pulito.

L'indicatore di salute `log-sinks` segnala gli errori delle destinazioni di
backend e i gap di byte. `execution.log-sinks` riporta l'evidenza equivalente
dell'owner residente. I journal integri continuano a ricevere record quando
un'altra destinazione è piena. Le scritture successive andate a buon fine non
cancellano i byte precedenti non confermati o scartati, e il testo degli errori
di trasporto personalizzati è escluso dalla risposta di salute. Ispezionate la
capacità dei sink e i journal conservati prima di dichiarare la completezza
storica.

Un codice di uscita pari a zero del backend da solo non dimostra un arresto
intenzionale della piattaforma. Quando l'owner non è più attivo, il supervisor
richiede una ricevuta `clean:true` corrispondente al PID dell'owner osservato e
al boot corrente dell'host prima di terminare come arrestato. Una ricevuta
sporca, mancante o obsoleta mantiene il guardian bloccato con un motivo di
riconciliazione; non avvia mai un altro owner sopra i processi applicativi
ancora in esecuzione. Se il file di stato del supervisor stesso non può essere
scritto, il suo stato privato conserva tale errore di persistenza in memoria.
