---
id: "it/omnitron/resilient-control-plane"
slug: "/it/docs/omnitron/resilient-control-plane"
title: "Piano di controllo resiliente"
description: "Architettura di riferimento per ambienti, promozione verificata, posizionamento, ripristino, scalabilità e operazioni infrastrutturali delegate."
locale: "it"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "2c27fb0ba0b39d4e"
---

# Piano di controllo resiliente {#resilient-control-plane}

Omnitron deve trasformare l'intento operativo in uno stato infrastrutturale verificato. Uno
sviluppatore, un operatore, un ingegnere della sicurezza o un agente sceglie il risultato e i relativi
vincoli consentiti. La piattaforma è responsabile della pianificazione, dell'ammissione, dell'esecuzione, del ripristino e delle evidenze.
Aggiungere un pulsante comodo attorno a un comando shell non tracciato non soddisfa questo contratto.

:::info{title="Stato del progetto — 31 ottobre 2026"}
Questa è l'architettura di riferimento e il contratto di accettazione dell'implementazione. Lo
[spazio di lavoro della topologia](./topology.md) implementa l'osservazione, le bozze portabili del target,
la validazione e l'accettazione durevole. La verifica delle release esistente, la titolarità dei processi residenti,
l'esecuzione Xec e il monitoraggio costituiscono fondamenta riutilizzabili.

Il posizionamento automatico sull'intera flotta, le migrazioni topologiche ammesse, l'esecuzione delegata ad agenti
e il failover con stato non sono implementati da tale spazio di lavoro. I modelli
e le policy seguenti ne specificano lo sviluppo; non sono nuove opzioni di configurazione
già attivabili in `omnitron.config.ts`.
:::

## Un unico ciclo di vita, responsabilità esplicite {#one-lifecycle-explicit-responsibility}

```mermaid
flowchart LR
  Sources["Code, Console, CLI, agents"] --> Intent["Versioned target intent"]
  Intent --> Plan["Validate and plan"]
  Evidence["Inventory, health, capacity, receipts"] --> Plan
  Policy["Identity, policy, budgets"] --> Admission["Admit exact plan"]
  Plan --> Admission
  Admission --> Journal["Durable operation and reservations"]
  Journal --> Execute["Fenced node and service adapters"]
  Execute --> Verify["Readiness and effect verification"]
  Verify --> Evidence
  Evidence --> Reconcile["Explain drift or propose repair"]
  Reconcile --> Plan
```

Il ciclo di riconciliazione è guidato dagli eventi, con una riparazione periodica limitata dell'inventario.
Un evento perso deve ritardare la convergenza, non nascondere permanentemente la deriva. Gli eventi risvegliano il
controller; lo stato autorevole e il journal delle operazioni decidono cosa può fare.

Ogni mutazione segue lo stesso ciclo di vita. Gli adapter di dominio determinano il significato di esecuzione
e verifica. Un riavvio di processo, una promozione di PostgreSQL e una modifica di instradamento condividono
autorizzazione, journaling e osservabilità; non condividono un fittizio rollback universale.

| Livello | Responsabilità | Non deve duplicare |
| --- | --- | --- |
| Kysera | Transazioni database, funzionalità di query e meccanismi di migrazione | Posizionamento dell'infrastruttura o ciclo di vita dei nodi |
| Titan database | Integrazione applicativa, ciclo di vita del database, facade di migrazione e capacità dei provider | Un secondo motore di migrazione |
| Titan core / Netron | Contratti, propagazione del principal, trasporto, ciclo di vita, diagnostica e pianificazione riutilizzabile delle dipendenze | Policy di progetto/ambiente |
| Titan PM | Processi locali, pool, supervisione, readiness e workflow in-process | Scheduling della flotta o failover dei dati |
| Funzionalità opzionale di workflow durevole | Transizioni di operazioni persistite, riconciliazione degli effetti, contratti di cancellazione e compensazione | Gestione SSH, SQL o di container specifica del provider |
| Xec | Esecuzione locale/remota, SSH, streaming, script e cancellazione | Ammissione dei deployment o policy dei permessi |
| Omnitron | Intento dell'ambiente, risorse, posizionamento, ammissione delle release, policy di riparazione, adapter e modelli di lettura per l'operatore | Un altro supervisore di processi, stack SSH o motore generico dei ruoli |
| Prism / Console / CLI | Interazione accessibile, revisione, avanzamento ed evidenze | Decisioni indipendenti di scheduling o autorizzazione |
| Applicazione | Dichiarazioni di workload/risorse, readiness, ripristino di dominio e contratti di compatibilità | Framework privati di deployment o retry |

Mantenere le capacità opzionali importabili in modo indipendente. Il demone locale di base non deve
richiedere un servizio di consenso, un agent SDK, un account cloud o un runtime di container.
Le capacità non supportate sono rilevabili e causano un rifiuto preciso del piano.

## Analisi delle fondamenta esistenti {#audit-of-the-existing-foundations}

Questi riscontri determinano la sequenza di implementazione anziché una piattaforma sostitutiva parallela.

| Implementazione esistente | Riutilizzo | Confine da chiudere prima dell'esecuzione autonoma |
| --- | --- | --- |
| Manifest delle release, gate, `verifiedOn`, attestazioni e checksum degli artefatti | Promozione di artefatti immutabili verificati | Attestare la combinazione completa di posizionamento/runtime; l'attuale attestazione su nodo rifiuta deliberatamente la copertura multi-nodo che non ha misurato |
| Owner residente e passaggio di consegne del backend | Mantenere attivi i processi applicativi durante la sostituzione del backend | Il fencing locale dell'owner non è prova che un server remoto perso abbia smesso di scrivere |
| Deployment dello stack e lease di esecuzione sui nodi | Serializzare gli effetti di deployment esistenti sugli host | L'identità legacy `project/deployed/app` e la configurazione dei nodi per progetto non possono isolare stack/allocazioni arbitrari su un singolo host |
| Pool di Titan PM | Concorrenza locale, backoff e stato di salute | I pool dell'host non decidono la capacità della flotta né il posizionamento per domini di guasto |
| Workflow di Titan PM | Fasi, ordinamento delle dipendenze e compensazione | Lo stato di esecuzione è in memoria; non è un journal di ripristino durevole |
| Esecuzione delle pipeline | Revisioni verificate, output limitato, cancellazione e segnalazione delle esecuzioni interrotte | Gli effetti esterni interrotti non sono automaticamente riproducibili |
| Archivio di stato SQLite e outbox di telemetria | Durabilità locale e consegna confermata in modo indipendente | Una ricevuta di telemetria non è né un quorum del piano di controllo né una prova del ripristino del database di un workload |
| Lease del cluster e sincronizzazione della configurazione | Epoche PostgreSQL, trasferimento della leadership dell'amministratore, arresti gestiti dello stack verificati dal destinatario e ripristino delle applicazioni mantenute | Ogni effetto aggiuntivo richiede l'ammissione da parte del proprietario della risorsa. La distribuzione della configurazione e della cronologia dei comandi ha requisiti separati. |
| Ruoli esistenti e `@omnitron-dev/access` | Gerarchia dei ruoli condivisa e corrispondenza dei permessi | La delega con ambito per risorsa, i budget attivi e le autorizzazioni per singolo passaggio richiedono applicazione attiva; i soli nomi dei ruoli non li garantiscono |

I confini sorgente rilevanti sono `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
e `packages/titan-pm/src/process-workflow.ts`.

Anche l'attuale percorso di arresto remoto richiede un contratto del ciclo di vita confermato dal nodo: disconnettere
il peer del master o azzerarne lo stato locale non può equivalere ad arrestare i processi remoti.
Nessuna migrazione automatica può dipendere da questa scorciatoia. Tutte le modifiche accettate sul target sono
isolate dalla configurazione eseguibile finché un percorso di esecuzione non soddisfa questi confini.

## Modello delle risorse {#resource-model}

Utilizzare un unico modello canonico degli ambienti. Gli stack esistenti diventano la sua superficie di compatibilità;
non mantenere uno scheduler di ambienti scollegato accanto al gestore degli stack.

| Risorsa | Identità stabile e significato |
| --- | --- |
| Progetto | Confine di titolarità; i nomi visualizzati possono cambiare senza modificare l'identità |
| Ambiente | `dev`, `test`, `stage`, `prod` o un altro nome; policy di rilascio, quote, binding e obiettivi di disponibilità |
| Workload | Applicazione/servizio logico, riferimento all'artefatto, runtime adapter, risorse, readiness e contratto di stato |
| Replica / allocazione | Una particolare revisione di workload posizionata su un'incarnazione di nodo con prenotazioni di risorse |
| Nodo | Identità registrata della macchina, incarnazione corrente, capacità verificate e capacità misurata; il suo indirizzo è sostituibile |
| Pool di nodi | Risorse idonee, domini di guasto, policy di riserva, confini di fiducia e budget di acquisizione |
| Binding di servizio | Una relazione logica consumer/provider risolta in endpoint effettivi e riferimenti ai segreti al momento dell'esecuzione |
| Risorsa dati | Identità di archiviazione, titolarità di replica/backup, evidenze di ripristino, RPO e RTO |
| Rotta | Relazione di traffico o pubblicazione, strategia di aggiornamento e condizioni di readiness |
| Operazione | Tentativo durevole di realizzare un piano revisionato, con passaggi, ricevute e stato di ripristino |

ID del nodo, incarnazione del nodo, ID del workload, slot della replica e PID del processo sono distinti.
Il riutilizzo di un indirizzo IP non deve ereditare l'autorità di esecuzione o l'identità di scrittura
di un server dismesso. Un nodo sostitutivo si registra come una nuova incarnazione e viene verificato prima dell'ammissione.

Lo stato desiderato, ammesso e osservato sono revisioni separate:

- **Desiderato** descrive il target accettato da un attore autorizzato.
- **Ammesso** identifica esattamente il piano, il set di artefatti, la revisione della policy e le prenotazioni
  di risorse autorizzati a produrre effetti.
- **Osservato** contiene le evidenze provenienti da un owner/runtime, l'istante di osservazione e la
  freschezza. L'assenza di evidenze è `unknown`, non zero, integro o arrestato.

Ogni risorsa ha una titolarità esplicita dei campi. L'intento gestito da Git non può essere riscritto
silenziosamente da Console o da un agente. Console può proporre una modifica ad esso oppure operare sui
campi assegnati alla policy di runtime. L'ammissione risolve i conflitti invece di affidarsi
all'ultimo controller che ha scritto.

## Dal portatile alla produzione {#from-a-laptop-to-production}

Lo sviluppo utilizza sorgenti locali e feedback rapido. Test/stage/prod consumano release
immutabili secondo la policy dell'ambiente. La promozione in produzione fa riferimento alla stessa identità
verificata dell'artefatto anziché ricompilare dall'albero di lavoro corrente dello sviluppatore.
Riutilizzare i contratti esistenti di [manifesto di rilascio e verifica](./releases.md).

Un set di artefatti deve identificare le revisioni dei sorgenti, il lock delle dipendenze, la piattaforma/architettura,
la compatibilità del runtime, gli artefatti applicativi, il set di migrazioni e lo schema di configurazione.
I segreti restano riferimenti versionati. Una rotazione dei segreti o una modifica di policy può invalidare
un piano in sospeso senza esporre i valori nel relativo digest o nell'interfaccia utente.

I frontend statici richiedono una scelta esplicita: configurazione a runtime con un unico bundle
immutabile, oppure varianti compilate e attestate separatamente all'interno di un unico manifest di release. Un bundle di test
con endpoint incorporati non può essere dichiarato identico byte per byte a un diverso bundle di produzione.
Le build multi-architettura mantengono allo stesso modo checksum distinti nella medesima release.

La promozione procede attraverso gate specifici per ambiente: verifica degli artefatti, capacità,
compatibilità dei dati, readiness del candidato, smoke test e verifiche del traffico. Un risultato proveniente da
un singolo nodo non può attestare ogni replica. Persistere le misurazioni esatte e le condizioni di
freschezza utilizzate per ammettere l'ambiente successivo.

Eseguire le migrazioni dello schema una sola volta secondo il contratto di coordinamento Titan database/Kysera
esistente, non una volta per replica. Privilegiare modifiche expand/contract che consentano la sovrapposizione
tra vecchie e nuove revisioni dell'applicazione. Un rollback di release deve valutare esplicitamente la compatibilità
dello schema e dei dati; cambiare il symlink di un'applicazione non può annullare una migrazione irreversibile.

## Posizionamento e capacità di riserva {#placement-and-reserve-capacity}

Separa la fattibilità dal ranking. Una macchina poco carica ma incompatibile non è
una candidata. Questa distinzione compare anche nel [modello di scheduling di Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works):
il carico di lavoro logico e le allocazioni sui nodi sono separati, i vincoli sui candidati
precedono l'assegnazione del punteggio e i piani concorrenti richiedono verifiche sui conflitti di ammissione.

I controlli di fattibilità includono:

- Permessi di ambiente/pool, identità e incarnazione del nodo, stato di manutenzione/quarantena.
- Sistema operativo, architettura, versione del runtime e capacità di esecuzione, storage e rete richieste.
- CPU, memoria, disco, I/O e altre risorse dichiarate, incluse le prenotazioni in sospeso.
- Raggiungibilità dei servizi richiesti, località dei dati e vincoli di collegamento dello storage.
- Distribuzione sui domini di guasto, anti-affinità, co-locazione richiesta, porte e budget di disponibilità.
- Evidenze sufficientemente recenti su capacità e stato di salute; misurazioni mancanti non equivalgono a inattività.

Classifica solo i candidati fattibili utilizzando una policy versionata e deterministica. Considera
margine effettivo, pressione, località, distribuzione sui domini di guasto, costo di avvio atteso
e costo operativo. Esponi nel piano ogni componente del punteggio e ogni vincolo respinto.
Un criterio di spareggio stabile previene spostamenti ingiustificati tra nodi equivalenti.

Il conteggio delle risorse deve distinguere le prenotazioni gestite dal carico non gestito. Non
sottrarre due volte sia la prenotazione sia l'utilizzo per lo stesso workload. Riserva un margine
per il sistema operativo e tieni conto della sovrapposizione temporanea durante il rollout. Aggiorna
il carico non gestito misurato e respingi i piani obsoleti prima di confermare le prenotazioni nello store autorevole.

Una percentuale di CPU da sola non è sufficiente: il 90% su un numero diverso di core non rappresenta
la stessa capacità e un servizio vincolato dalla memoria non può essere posizionato solo perché la CPU è scarica.
Distingui l'enforcement rigoroso dal conteggio consultivo. Un nodo privo della capacità richiesta di
isolamento o di applicazione dei limiti sulle risorse non può ospitare un workload la cui policy esige tale garanzia.

I nodi di riserva a caldo sono arruolati, autenticati, sani, compatibili e inclusi
nell'inventario prima di un incidente. Le macchine a freddo o irraggiungibili non costituiscono
capacità immediatamente utilizzabile. La policy del pool distingue la riserva di emergenza dalla
capacità di scaling ordinario e registra quando il ripristino consuma la riserva.

Se nessun nodo preferito è idoneo, una policy di emergenza delimitata può consentire un posizionamento
temporaneo su un altro nodo ammissibile con una scadenza esplicita, un tetto alle risorse e un'attività di rimedio.
Deve comunque soddisfare i vincoli di sicurezza, dati e disponibilità minima. Non espellere mai
silenziosamente un altro servizio critico né superare la sua quota per far apparire riuscito il piano.

## Ripristino senza proprietari concorrenti {#recovery-without-competing-owners}

La perdita della comunicazione RPC significa perdita di osservazione. Una partizione di rete può lasciare
l'applicazione originale attiva nel servire gli utenti o nello scrivere sul proprio database. Avviare un
single writer sostitutivo basandosi solo su quell'evidenza non è sicuro. Kubernetes documenta lo stesso rischio
di identità quando si esegue [l'eliminazione forzata di un'istanza stateful irraggiungibile](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

La sequenza di ripristino è esplicita:

1. Rileva un SLO violato o un'osservazione obsoleta; classifica guasto del processo, guasto
   dell'host, guasto della dipendenza, guasto del control plane o connettività sconosciuta.
2. Applica debounce, backoff e un failure budget condiviso. Metti in quarantena una revisione
   in crash o una dipendenza guasta invece di spostare ripetutamente ogni applicazione dipendente.
3. Ottieni l'autorità richiesta dal contratto di stato del workload. Isola tramite fencing
   il writer precedente ove necessario; un lease del controller scaduto da solo non dimostra
   che il suo processo o le scritture esterne si siano fermati.
4. Seleziona e prenota atomicamente un'allocazione sostitutiva fattibile.
5. Materializza artefatti e configurazione verificati. Ripristina o collega i dati solo
   tramite l'adapter proprietario e le relative evidenze di ripristino dichiarate.
6. Avvia e verifica readiness, identità, dipendenze e coerenza dei dati.
7. Pubblica rotte ed endpoint, drena il traffico precedente dove raggiungibile e conferma la modifica.
8. Registra il risultato osservato, rilascia le prenotazioni obsolete e segnala eventuali risorse
   trattenute o effetti irrisolti. La pulizia è un'azione ammessa a sé stante.

Un vecchio nodo che rientra da una partizione viene messo in quarantena per la riconciliazione. Non può
reclamare la vecchia allocazione o l'autorità di scrittura solo perché possiede lo stesso indirizzo.
Evita oscillazioni di failback automatico; spostarsi da un posizionamento di emergenza alla destinazione
finale richiede un nuovo piano e una verifica del budget di disponibilità.

### Contratti di stato {#state-contracts}

| Classe di workload | Evidenza di ripristino richiesta |
| --- | --- |
| Gestore di richieste stateless | Artefatto verificato, replica pronta, appartenenza al routing e comportamento delle richieste sicuro rispetto ai duplicati |
| Worker su coda/periodico | Titolarità di lease/claim, semantica di conferma e idempotenza o deduplicazione per gli effetti |
| Single writer | Prova di fencing accettata dall'autorità dei dati/risorse prima dell'avvio di un altro writer |
| Database replicato | Termine/leader confermato dall'adapter, posizione di replica, policy di quorum e fencing del vecchio primario |
| Servizio ripristinato da backup | Backup/checksum verificato, completamento del ripristino, posizione di replay e limite esplicito di perdita dati accettato |
| Stato locale al nodo senza sorgente di ripristino | Posizionamento bloccato con una motivazione precisa sui dati mancanti |

RPO e RTO sono obiettivi dichiarati, non promesse dedotte dallo stato di salute di un container.
Misura rispetto a essi il ripristino effettivamente ottenibile. PostgreSQL, Redis, object storage e
altri servizi stateful mantengono i propri protocolli di ripristino. Non sostituire tali protocolli
con una copia generica dei volumi e non confondere la replica del monitoraggio con la replica dei dati applicativi.

## Scaling al livello corretto {#scaling-at-the-correct-level}

Titan PM controlla la concorrenza del pool locale. Omnitron controlla le allocazioni della flotta e la
capacità aggregata dei workload. Ogni variabile decisionale ha un unico proprietario. La policy di flotta
imposta un budget di worker per allocazione in modo che i controller locali e globali indipendenti non
possano moltiplicare reciprocamente le proprie decisioni di scaling.

Utilizza i segnali del workload oltre alla pressione sulle risorse: percentili di latenza, età/profondità della coda,
throughput, saturazione dell'event loop, costo di avvio ed error budget. Le policy delimitano il numero minimo
e massimo di repliche, il tasso di variazione, le finestre di stabilizzazione, il cooldown e il costo totale delle
risorse. Una coda in crescita causata da un database non disponibile non deve innescare un numero illimitato di worker.

Metriche sconosciute o obsolete bloccano lo scale-down. Warm-up e readiness determinano se una nuova
replica è idonea alla misurazione. Segnali multipli richiedono regole di combinazione esplicite.
Kubernetes HPA offre un utile [riferimento per la prudenza in caso di metriche mancanti e per la stabilizzazione](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/);
Omnitron deve esporre i propri input decisionali e i propri limiti anziché copiare ciecamente una formula percentuale.

Separa lo scaling del workload dall'acquisizione dei nodi. Prima utilizza la capacità registrata idonea;
poi consuma le riserve approvate. Il provisioning di macchine specifico per provider è opzionale e
richiede una propria policy per costi, credenziali e domini di guasto. I workload bare-metal, virtuali e
basati su container restano esprimibili senza un'integrazione cloud obbligatoria.

## Operazioni durevoli e disponibilità del control plane {#durable-operations-and-control-plane-availability}

Un journal delle operazioni registra l'intento immutabile e ogni transizione di stato. Il record minimo
include ID dell'operazione e dello step, attore/delega, ID e incarnazioni dei target, generazione
desiderata, digest di artefatti e argomenti, revisione della policy, prenotazioni delle risorse,
epoca di autorità, deadline, tentativo, effetti attesi e contratto di ripristino.

Persisti atomicamente ammissione, prenotazioni, stato dell'operazione e voce di dispatch-outbox.
Una risposta persa viene riconciliata tramite ID operazione. Ripetere la consegna sul trasporto può replicare
una richiesta; la ricevuta durevole del nodo rende tale ripetizione distinguibile da un nuovo effetto.
Non promettere un'esecuzione esterna exactly-once: gli adapter devono deduplicare un ID effetto stabile
oppure determinarne l'esito esistente prima di un altro tentativo.

Gli stati utili dell'operazione sono `planned`, `admitted`, `executing`, `verifying`, `succeeded`,
`failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` e
`needs-intervention`. Una deadline può produrre `unknown`. L'annullamento resta una richiesta finché
l'esecutore non conferma ciò che è stato fermato. La compensazione è un'operazione separata con proprie
ricevute e propri fallimenti; non deve essere eseguita in concorrenza con un effetto irrisolto.

Riutilizza ed estrai i meccanismi di workflow esistenti in Titan in una funzionalità opzionale di esecuzione
durevole man mano che i relativi contratti di storage e riconciliazione vengono implementati. Mantieni
compatibile la facade PM in-process esistente. Non introdurre un altro DAG runner in
Omnitron, un altro scheduler in Console o una dichiarazione di workflow persistente supportata da una mappa in memoria.

Lo store autorevole supporta due modalità esplicite:

| Modalità | Garanzia e limitazione |
| --- | --- |
| Controller locale / singolo | Transazioni SQLite e ricevute durevoli su un'unica autorità; i workload esistenti sopravvivono al riavvio del controller, ma la perdita della macchina dell'autorità richiede un ripristino |
| Controller HA | Un'unica cronologia transazionale autorevole, ammissione compare-and-swap, epoche di fencing monotoniche e semantica di failover certificata; nessuna mutazione senza autorità |

Il provider HA può utilizzare un deployment PostgreSQL gestito in modo indipendente tramite
Titan database/Kysera quando la sua configurazione di replica e failover soddisfa tale contratto.
Un provider opzionale consolidato basato sul consenso è un'altra implementazione, non una
nuova dipendenza obbligatoria. Non costruire un secondo algoritmo di consenso semplificato attorno
all'attuale classe di elezione. Le capacità dello store devono essere verificate, non dedotte dal
nome del prodotto. Le [garanzie documentate di etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/)
mostrano perché letture autorevoli, scritture confermate e watch asincroni siano garanzie diverse.

Le epoche di esecuzione sono verificate e rese persistenti dal proprietario dell'effetto. Un JWT valido o la
convinzione di un controller di essere leader non sono sufficienti. Il rollback dello stato su un nodo,
il ripristino dello store autorevole e il re-arruolamento del nodo richiedono una riconciliazione esplicita
di incarnazione ed epoca. Lo store di controllo e il relativo percorso di bootstrap non possono dipendere
esclusivamente da un'applicazione che il controller non disponibile deve prima avviare.

## Sicurezza e parità degli agenti {#security-and-agent-parity}

Estendi il sistema esistente di ruoli e permessi; non aggiungere un'allowlist riservata ai soli agenti. L'ambito
delle risorse copre organizzazione/progetto, ambiente, workload, pool di nodi, risorsa dati e
operazione. Le capacità distinguono tra lettura, progettazione, ammissione, esecuzione, annullamento,
promozione, drenaggio, modifica delle policy ed eliminazione delle risorse trattenute.

L'autorità effettiva di un agente è l'intersezione tra i diritti correnti del suo proprietario, la
delega, l'ambito specifico dell'esecuzione, la scadenza, i budget e la policy. L'approvazione soddisfa una
condizione di approvazione richiesta; non concede un permesso mancante. Ricontrolla l'autorità al momento
dell'ammissione e a ogni effetto privilegiato. La revoca impedisce effetti futuri e invoca la policy di
contenimento dichiarata per le attività già in esecuzione. Vedi [operazioni delegate](./agents.md).

Il nodo si arruola con un'identità di macchina e una relazione di fiducia verificata. Vincola l'identità
di trasporto all'ID del nodo mittente; autentica i messaggi di elezione e controllo; limita le credenziali
di esecuzione a breve durata a destinatario, risorse, operazione ed epoca. Sostituisci la dipendenza da
claim di appartenenza anonimi e segreti di firma dei nodi ampiamente riutilizzabili prima dell'automazione HA.

I piani espongono gli effetti e le identità delle risorse senza valori segreti. I segreti vengono risolti
dal broker privilegiato al momento dell'esecuzione e oscurati da log, ricevute ed esportazioni. Un'operazione
arbitraria SSH/script porta con sé l'autorità a livello di sistema operativo del proprio account di destinazione;
non può ereditare un permesso ristretto del tipo «ripara un solo servizio» semplicemente venendo incapsulata in una chiamata API.

L'intento di audit precede gli effetti e l'esito segue la verifica. Una copia di audit ricercabile
può risultare temporaneamente non disponibile se il journal autorevole durevole registra l'operazione;
un guasto del journal autorevole blocca i nuovi effetti. Esporta l'audit di sicurezza verso un
sink indipendente soggetto a policy di conservazione. Una tabella locale append-only non è a prova di manomissione
rispetto a un amministratore dell'host.

## Interazione con il prodotto {#product-interaction}

L'area di lavoro degli ambienti nella Console dovrebbe mantenere visibili ambito, generazione desiderata e stato di salute attuale senza duplicare intestazioni di grandi dimensioni. Offrite viste logiche dei workload, di posizionamento fisico, delle dipendenze dei dati e delle rotte sullo stesso modello di risorse. Stili delle linee ed evidenze dell'inspector distinguono relazioni dichiarate, osservate e sconosciute.

Selezionando un ambiente vengono mostrati la relativa release verificata, la disponibilità, la pressione su capacità e riserve e le operazioni attive. Modificando un workload si apre un inspector compatto per repliche, requisiti di risorse, runtime, binding e policy. Trascinando un posizionamento si crea una proposta in bozza; solo un piano revisionato e ammesso può eseguirla.

La revisione presenta i nodi scelti e scartati, i delta delle risorse, il traffico interessato, l'impatto sulla disponibilità, i requisiti di ripristino dei dati e i limiti di compensazione. L'esecuzione mostra l'avanzamento reale dei passaggi, i timestamp e le ricevute. Il lavoro sconosciuto rimane visibile insieme alla successiva azione diagnostica sicura. Non viene mostrata alcuna percentuale fittizia per un'operazione la cui durata non può essere stimata.

Utilizzate la gestione del focus di Prism/MUI, inspector reattivi e comandi da tastiera. Gli stessi ID di operazione semantici ed errori strutturati guidano il JSON della CLI e gli strumenti per agenti. Viste salvate, scorciatoie da tastiera e layout della topologia sono preferenze dell'utente; non mutano l'infrastruttura. Preferite aggiornamenti incrementali basati su eventi e letture aggregate dell'inventario rispetto al polling dell'intera flotta eseguito separatamente da ogni pannello.

## Ingress distribuito e pubblicazione dei servizi {#distributed-ingress-and-service-publication}

Il modello supporta gateway, servizi di origine, worker di protezione e controller di pubblicazione come normali workload e relazioni tipizzati. Separate un edge di traffico da un edge di controllo/pubblicazione: un publisher Onionbalance non è un proxy HTTP nel percorso delle richieste. Il suo [design](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) definisce il confine di tale adapter. Le difese sugli introduction-point di Tor e una challenge HTTP proof-of-work sono meccanismi distinti, con metriche e policy diverse.

Gli adapter di routing dichiarano aggiornamenti/rollback sicuri, propagazione e controlli di readiness. La capacità di riserva e i domini di guasto indipendenti si applicano anche ai worker di protezione. Il carico di protezione non deve consumare le ultime risorse del control plane né aggirare silenziosamente l'isolamento dell'origine. Ogni adapter opzionale segnala le capacità che implementa effettivamente.

## Gate di rilascio {#delivery-gates}

| Fase | Risultato richiesto prima dell'abilitazione |
| --- | --- |
| Osservazione e workspace di destinazione | Evidenze qualificate per nodo; stati sconosciuti; schemi chiusi; protezione dalle modifiche concorrenti; nessuna mutazione implicita del runtime |
| Esecuzione durevole | Kernel di workflow condiviso, passaggi/outbox/ricevute persistiti, incertezza esplicita, titolarità degli effetti autenticata per nodo, nomi sicuri per l'allocazione e ciclo di vita remoto con ambito definito |
| Posizionamento e riparazione stateless | Prenotazioni, capacità aggiornata, domini di guasto, readiness/routing, esecuzione con fencing, uso limitato delle riserve e ripristino al riavvio |
| Ripristino stateful | Adapter per singolo servizio; backup/replica testati; evidenze RPO/RTO; fencing del vecchio writer; rifiuto quando le evidenze sono insufficienti |
| Autorità HA | Semantica certificata dello store, test di contesa multi-controller, epoche durevoli, gestione delle partizioni e bootstrap/ripristino indipendenti |
| Scaling adattivo e acquisizione | Policy multi-segnale stabilizzata, coordinamento del budget locale/globale, limiti di costo, sicurezza nello scale-down e decisioni spiegabili |

Impostate come comportamento predefinito l'osservazione e i piani revisionati. Abilitate azioni automatiche limitate per ambiente solo dopo che il corrispondente adapter e la relativa policy hanno superato il proprio gate. Un'operazione non supportata rimane un rifiuto esplicito di capacità, non un deployment incompleto "riuscito".

La matrice di verifica deve includere richieste/risposte perse, consegna duplicata, crash prima/dopo il commit, sostituzione del nodo allo stesso indirizzo, partizioni e leader obsoleti, disallineamento degli orologi (clock skew), dischi pieni, grant scaduti/revocati, metriche obsolete, conflitti di porta, prenotazioni concorrenti, artefatti corrotti, migrazioni fallite, handler tardivi, compensazione fallita e ritorno di un vecchio writer. Eseguite gli stessi scenari tramite CLI e Console e dimostrate che le applicazioni non coinvolte restano in esecuzione durante gli aggiornamenti del control plane.

Un'implementazione iniziale è rilasciabile quando l'insieme di capacità dichiarate è verificato, i casi non supportati sono espliciti e le procedure di ripristino riproducono le evidenze memorizzate. La qualità industriale risiede nella solidità e nella chiarezza di queste garanzie, non nel numero di controlli o adapter esposti contemporaneamente.

## Audit e progettazione del deployment multi-progetto {#multi-project-deployment-audit-and-design}

Il control plane utilizza una registrazione di progetto per la titolarità, uno stack per l'ambiente previsto, un digest del manifest per l'artefatto e un'identità di nodo insieme a un'epoca del proprietario per l'esecuzione. Operatori umani e agenti utilizzano gli stessi metodi Netron autenticati. Un target può ospitare più progetti. L'infrastruttura condivisa richiede un proprietario e dei consumer espliciti.

| Confine | Comportamento implementato | Implicazione operativa |
| --- | --- | --- |
| Sorgente e build | Una build inviata fissa le revisioni del progetto e dell'SDK. Il controller pianifica progetti distinti in slot limitati. Ogni job gestisce i propri log, la cancellazione e la directory di build. | Un altro team può inviare una build mentre una è in esecuzione. Un invio duplicato per lo stesso progetto identifica il job già esistente. |
| Capacità del builder | I job attendono in ordine FIFO su un controller con slot pieni. Il record del job sopravvive alla sostituzione del controller. | CLI e Console espongono gli esiti queued, running, stopped, failed, interrupted e completed. L'assenza della ricevuta di completamento richiede un'ispezione. |
| Trasporto degli artefatti | La build di un controller può pubblicare i propri artefatti verificati su uno store compatibile con S3 configurato e registrare il digest dell'indice. Un pull verifica i file rispetto all'indice e ammette il manifest prima di esporre la release nel catalogo ricevente. | Un builder e un controller di deployment devono avere accesso allo stesso store. Un endpoint MinIO di loopback su ciascun host può fare riferimento a bucket diversi. |
| Ammissione sul target | La verifica della release e l'avvio dello stack condividono i controlli su sorgente, gate, runtime e posizionamento. Un'applicazione frozen fornisce il proprio SDK. | Test e produzione possono avere un posizionamento diverso. Diagnosticate byte di release mancanti, input sorgente divergenti e un runtime incompatibile prima di modificare i processi. |
| Titolarità delle mutazioni | Il controller ottiene lease di deployment rinnovabili per i nodi interessati. Un comando remoto ambiguo mantiene il proprio fence di esecuzione anche in caso di perdita di connessione. | Nodi distinti ammettono writer indipendenti. Le mutazioni native su un host condiviso vengono attualmente serializzate. Un deployment immutabile può attendere un titolare identificato rilasciando tutti gli altri lease del target. Un timeout richiede l'osservazione dell'operazione precedente. |
| Dati e rollback | Checksum delle migrazioni, cronologia dei deployment, evidenze di avvio del runtime e readiness dell'applicazione sono osservazioni separate. | Riapplicate un artefatto precedente verificato solo dopo averne controllato la compatibilità dei dati. Una migrazione additiva può sopravvivere al rollback. Un processo legacy privo di attestazione viene mostrato come non segnalato. |
| Supervisione | Un proprietario residente mantiene attivi i processi applicativi attraverso il passaggio di consegne di un backend compatibile. La sostituzione del proprietario dispone di propri controlli di ciclo di vita e capacità. | Un team applicativo può eseguire il deployment su un nodo compatibile mentre un altro team qualifica un aggiornamento della piattaforma. La sostituzione di un proprietario condiviso richiede una propria finestra di manutenzione revisionata. |

### Isolamento su un host condiviso {#isolation-on-a-shared-host}

Il nodo ricevente conserva la dichiarazione dell'infrastruttura, lo stato osservato e le credenziali di servizio per ciascun progetto e stack. I controller attuali richiedono solo le credenziali di database, cache e storage dichiarate per il deployment. Una richiesta di credenziali priva di ambito viene rifiutata su un nodo che ospita più allocazioni. Nomi di container, porte pubblicate sovrapposte e una sorgente di mount condivisa con un utente scrivibile entrano in conflitto con un'altra allocazione registrata. I mount condivisi in sola lettura restano utilizzabili. Un'istanza di infrastruttura verificata a singolo ambito ereditata al passaggio di consegne può continuare a servire il proprio stack originale.

Uno slot di build isola pianificazione, cancellazione e directory di build. Il codice del progetto registrato viene comunque eseguito con l'account di sistema del builder. Utilizzate builder e risorse di test separati per progetti reciprocamente non attendibili. I ruoli operatore del controller attualmente coprono tutti i progetti registrati. Il provisioning dei nodi e l'infrastruttura scrivibile utilizzano ancora un lease a livello di host. Il ripristino delle applicazioni mantenute in un cluster registrato dispone di operazioni firmate separate. Il relativo adapter di deployment richiede il fencing del destinatario prima di poter ammettere una nuova release remota.

### Requisiti per operazioni indipendenti su un host condiviso {#requirements-for-independent-operations-on-a-shared-host}

L'attuale lease esclusivo di scrittura nativa protegge anche operazioni globali dell'host, come il provisioning di un servizio di esecuzione o la modifica dell'ingress. Ridurne la durata in sicurezza richiede che il ricevente dimostri il write set di ogni mutazione. Gli slot applicativi e le credenziali appartengono a un progetto e a uno stack. Una porta pubblicata appartiene a un indirizzo associato e a un protocollo. Una migrazione di database appartiene a un database fisico e a un namespace di migrazione. Un servizio di sistema o un volume condiviso ha un unico proprietario dichiarato. Più controller devono acquisire tali risorse in un ordine deterministico e rivalidarne la titolarità sul ricevente prima di applicare una mutazione.

Un'operazione di deployment dovrebbe conservare il principal iniziatore autenticato, progetto e stack, manifest immutabile e selezione precedente, epoca del proprietario osservata, insieme di risorse e ricevute per ogni fase. Il ripristino osserva innanzitutto ogni effetto completato. Un worker può ritentare una lettura o un upload indirizzato per contenuto. Ripetere una migrazione incerta, l'arresto di un processo o uno switch del traffico richiede la riconciliazione con il servizio proprietario. I client possono riconnettersi in sicurezza allo stesso ID di operazione.

La build attuale viene eseguita sul controller o in un builder CI nativo configurato esplicitamente. Instradare automaticamente una build verso un worker Linux registrato richiede un ambiente di build dichiarato, una policy di fiducia, limiti di risorse e una revisione sorgente portabile. Le macchine di sviluppo potrebbero essere l'unica sorgente di un commit privato. Un worker deve verificare la revisione Git fornita e il lock del registry prima di eseguire il codice del progetto nel proprio ambiente di build. Le credenziali operative dell'applicazione devono rimanere al di fuori di tale ambiente.

### Scenari di accettazione {#acceptance-scenarios}

* Inviate due progetti, annullate un terzo job in coda e osservate avanzamenti e stati di uscita indipendenti in CLI e Console.
* Sostituite il controller dopo la scrittura di un manifest finale e prima che il risultato del job venga consegnato. Recuperate il risultato dal manifest. Se il manifest è assente, evidenziate l'interruzione.
* Tentate una seconda scrittura su un target occupato. Segnalate il titolare e l'ambito senza emettere un'altra mutazione. Un deployment verso un target disgiunto può procedere.
* Interrompete il collegamento RPC dopo una richiesta che modifica lo stato e prima della relativa risposta. Mantenete il fence, riconnettetevi e ispezionate l'effetto registrato prima di proseguire.
* Esercitate transizioni in avanti e all'indietro sull'eseguibile Node effettivo e sull'ABI. Verificate in modo indipendente l'artefatto ammesso, la readiness dell'applicazione, il registro delle migrazioni del database e il traffico ripristinato.
