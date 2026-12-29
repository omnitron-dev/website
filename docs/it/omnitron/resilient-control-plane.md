---
id: "it/omnitron/resilient-control-plane"
slug: "/it/docs/omnitron/resilient-control-plane"
title: "Piano di controllo resiliente"
description: "Architettura target per ambienti, promozione verificata, posizionamento, ripristino, scalabilità e operazioni infrastrutturali delegate."
locale: "it"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "f960e8899d1b565c"
---

# Piano di controllo resiliente {#resilient-control-plane}

Omnitron deve trasformare l'intento operativo in uno stato infrastrutturale verificato. Uno
sviluppatore, un operatore, un ingegnere della sicurezza o un agente sceglie il risultato e i
vincoli consentiti. La piattaforma gestisce pianificazione, ammissione, esecuzione, ripristino ed evidenze.
Aggiungere un comodo pulsante attorno a un comando shell non tracciato non soddisfa questo contratto.

:::info{title="Stato della progettazione — 31 ottobre 2026"}
Questa è l'architettura target e il contratto di accettazione dell'implementazione. Il
[workspace della topologia](./topology.md) implementa osservazione, bozze portabili del target,
validazione e accettazione durevole. La verifica dei rilasci esistente, la titolarità dei processi
residenti, l'esecuzione Xec e il monitoraggio sono basi riutilizzabili.

Il posizionamento automatico sull'intera flotta, le migrazioni di topologia ammesse, l'esecuzione
delegata ad agenti e il failover con stato non sono implementati da quel workspace. I modelli
e le policy seguenti ne specificano lo sviluppo; non sono nuove opzioni di configurazione
già abilitabili in `omnitron.config.ts`.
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

Il ciclo di riconciliazione è guidato dagli eventi, con riparazione periodica e limitata dell'inventario.
Un evento perso deve ritardare la convergenza, non nascondere permanentemente la deriva. Gli eventi risvegliano il
controller; lo stato autorevole e il journal delle operazioni decidono che cosa può fare.

Ogni mutazione segue lo stesso ciclo di vita. Gli adapter di dominio determinano il significato di esecuzione
e verifica. Un riavvio di processo, una promozione PostgreSQL e una modifica di rotta condividono
autorizzazione, journaling e osservabilità; non condividono un fittizio rollback universale.

| Livello | Responsabilità | Non deve duplicare |
| --- | --- | --- |
| Kysera | Transazioni di database, strumenti di query e meccanismi di migrazione | Posizionamento infrastrutturale o ciclo di vita dei nodi |
| Titan database | Integrazione applicativa, ciclo di vita del database, facade di migrazione e capacità del provider | Un secondo motore di migrazione |
| Titan core / Netron | Contratti, propagazione del principal, trasporto, ciclo di vita, diagnostica e pianificazione riutilizzabile delle dipendenze | Policy di progetto/ambiente |
| Titan PM | Processi locali, pool, supervisione, readiness e workflow in-process | Scheduling di flotta o failover dei dati |
| Strumento opzionale di workflow durevole | Transizioni di operazione persistenti, riconciliazione degli effetti, cancellazione e contratti di compensazione | Gestione SSH, SQL o dei container specifica per provider |
| Xec | Esecuzione locale/remota, SSH, streaming, script e cancellazione | Ammissione dei deployment o policy di autorizzazione |
| Omnitron | Intento d'ambiente, risorse, posizionamento, ammissione dei rilasci, policy di riparazione, adapter e modelli di lettura per l'operatore | Un altro supervisore di processi, stack SSH o motore di ruoli generico |
| Prism / Console / CLI | Interazione accessibile, revisione, avanzamento ed evidenze | Decisioni indipendenti di scheduling o autorizzazione |
| Applicazione | Dichiarazioni di workload/risorse, readiness, ripristino di dominio e contratti di compatibilità | Framework privati di deployment o retry |

Mantieni le capacità opzionali importabili in modo indipendente. Il demone locale di base non
deve richiedere un servizio di consenso, un SDK per agenti, un account cloud o un runtime per container.
Le capacità non supportate sono rilevabili e causano un rifiuto preciso del piano.

## Audit delle basi esistenti {#audit-of-the-existing-foundations}

Questi riscontri determinano la sequenza di implementazione anziché una piattaforma sostitutiva parallela.

| Implementazione esistente | Riutilizzo | Confine da chiudere prima dell'esecuzione autonoma |
| --- | --- | --- |
| Manifest di rilascio, gate, `verifiedOn`, attestazioni e checksum degli artefatti | Promuovere artefatti immutabili verificati | Attestare la combinazione completa di posizionamento/runtime; l'attuale attestazione sul nodo rifiuta deliberatamente la copertura multi-nodo che non ha misurato |
| Titolare residente e passaggio di consegne del backend | Mantenere attivi i processi applicativi durante la sostituzione del backend | Il fencing del titolare locale non è una prova che un server remoto perso abbia smesso di scrivere |
| Deployment di stack e lease di esecuzione sui nodi | Serializzare gli effetti di deployment esistenti sugli host | L'identità legacy `project/deployed/app` e la configurazione dei nodi per progetto non possono isolare stack/allocazioni arbitrari su un unico host |
| Pool di Titan PM | Concorrenza locale, backoff e stato di salute | I pool dell'host non decidono la capacità della flotta né il posizionamento per dominio di guasto |
| Workflow di Titan PM | Fasi, ordinamento delle dipendenze e compensazione | Lo stato di esecuzione è in memoria; non è un journal di ripristino durevole |
| Esecuzione di pipeline | Revisioni esaminate, output limitato, cancellazione e segnalazione delle esecuzioni interrotte | Gli effetti esterni interrotti non sono automaticamente rieseguibili |
| Store di stato SQLite e outbox di telemetria | Durabilità locale e consegna confermata in modo indipendente | Una ricevuta di telemetria non è né un quorum del piano di controllo né una prova del ripristino del database di un workload |
| Lease del cluster e sincronizzazione della configurazione | Epoche PostgreSQL, trasferimento della leadership dell'amministratore e arresti gestiti verificati dal destinatario degli stack e ripristino delle applicazioni mantenute | Ogni effetto aggiuntivo richiede l'ammissione dal proprio titolare della risorsa. La distribuzione della configurazione e della cronologia dei comandi ha requisiti separati. |
| Ruoli esistenti e `@omnitron-dev/access` | Gerarchia dei ruoli condivisa e corrispondenza dei permessi | La delega con ambito sulla risorsa, i budget attivi e le concessioni per singolo passaggio richiedono enforcement; i soli nomi dei ruoli non li forniscono |

I confini rilevanti nel codice sorgente sono `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
e `packages/titan-pm/src/process-workflow.ts`.

I contratti firmati, isolati da lease e confermati dal nodo `stack.stop` e `stack.resume-installed`
sono implementati per i nodi registrati (disconnettere un peer o cancellare lo
stato locale non equivale mai ad arrestare i processi remoti). Le allocazioni legacy non
vincolate e le ulteriori mutazioni del piano di controllo (nuovi deployment,
provisioning e failover con stato) richiedono ancora i propri gate di ammissione. Tutte le
modifiche accettate al target restano isolate dalla configurazione eseguibile finché un
percorso di esecuzione non soddisfa questi confini.

## Modello delle risorse {#resource-model}

Usa un unico modello canonico d'ambiente. Gli stack esistenti ne diventano la superficie di compatibilità;
non mantenere uno scheduler di ambienti scollegato accanto al gestore degli stack.

| Risorsa | Identità stabile e significato |
| --- | --- |
| Progetto | Confine di titolarità; i nomi visualizzati possono cambiare senza modificare l'identità |
| Ambiente | `dev`, `test`, `stage`, `prod` o un altro nome; policy di rilascio, quote, binding e obiettivi di disponibilità |
| Workload | Applicazione/servizio logico, riferimento all'artefatto, adapter di runtime, risorse, readiness e contratto di stato |
| Replica / allocazione | Una particolare revisione di workload posizionata su un'incarnazione di nodo con prenotazioni di risorse |
| Nodo | Identità registrata della macchina, incarnazione corrente, capacità verificate e capacità misurata; il suo indirizzo è sostituibile |
| Pool di nodi | Risorse idonee, domini di guasto, policy di riserva, confini di fiducia e budget di acquisizione |
| Binding di servizio | Una relazione logica consumer/provider risolta in endpoint effettivi e riferimenti a segreti al momento dell'esecuzione |
| Risorsa dati | Identità di archiviazione, titolarità di replica/backup, evidenze di ripristino, RPO e RTO |
| Rotta | Relazione di traffico o pubblicazione, strategia di aggiornamento e condizioni di readiness |
| Operazione | Tentativo durevole di realizzare un piano esaminato, con passaggi, ricevute e stato di ripristino |

ID del nodo, incarnazione del nodo, ID del workload, slot della replica e PID del processo sono distinti.
Il riutilizzo di un indirizzo IP non deve ereditare l'autorità di esecuzione né l'identità di scrittura
di un server spento. Un nodo sostitutivo si registra come nuova incarnazione e viene verificato prima dell'ammissione.

Stato desiderato, ammesso e osservato sono revisioni separate:

- **Desiderato** descrive il target accettato da un attore autorizzato.
- **Ammesso** identifica esattamente il piano, il set di artefatti, la revisione della policy e le prenotazioni
  di risorse autorizzati a produrre effetti.
- **Osservato** contiene evidenze provenienti da un titolare/runtime, il relativo istante di osservazione e
  la freschezza. Le evidenze mancanti sono `unknown`, non zero, sano o arrestato.

Ogni risorsa ha una titolarità esplicita dei campi. L'intento gestito tramite Git non può essere
riscritto silenziosamente dalla Console o da un agente. La Console può proporre una modifica, oppure operare
sui campi assegnati alla policy di runtime. L'ammissione risolve i conflitti invece di affidarsi
all'ultimo controller che ha scritto.

## Dal laptop alla produzione {#from-a-laptop-to-production}

Lo sviluppo usa sorgenti locali e feedback rapido. Test/stage/prod consumano rilasci
immutabili secondo la policy dell'ambiente. La promozione in produzione fa riferimento alla stessa identità
verificata dell'artefatto invece di ricostruire dall'albero di lavoro corrente dello sviluppatore.
Riutilizza i contratti esistenti di [manifest di rilascio e verifica](./releases.md).

Un set di artefatti deve identificare revisioni dei sorgenti, lock delle dipendenze, piattaforma/architettura,
compatibilità del runtime, artefatti applicativi, set di migrazioni e schema di configurazione.
I segreti restano riferimenti versionati. Una rotazione di un segreto o una modifica di policy può invalidare
un piano in sospeso senza esporre valori nel relativo digest o nella UI.

I frontend statici richiedono una scelta esplicita: configurazione a runtime con un unico bundle
immutabile, oppure varianti compilate e attestate separatamente all'interno di un unico manifest di rilascio. Un bundle di test
con endpoint incorporati non può essere dichiarato identico byte per byte a un diverso bundle di
produzione. Allo stesso modo, le build multi-architettura mantengono checksum distinti nello stesso rilascio.

La promozione procede attraverso gate specifici per ambiente: verifica dell'artefatto, capacità,
compatibilità dei dati, readiness del candidato, smoke test e verifiche del traffico. Un risultato da
un singolo nodo non può attestare ogni replica. Persisti esattamente le misurazioni e le condizioni di freschezza
usate per ammettere l'ambiente successivo.

Esegui le migrazioni di schema una sola volta sotto il contratto di coordinamento esistente Titan database/Kysera,
non una volta per replica. Preferisci modifiche expand/contract che consentano alle vecchie e alle nuove
revisioni applicative di coesistere. Un rollback di rilascio deve valutare esplicitamente la compatibilità di schema e
dati; cambiare un symlink dell'applicazione non può annullare una migrazione irreversibile.

## Posizionamento e capacità di riserva {#placement-and-reserve-capacity}

Separare la fattibilità dalla classificazione. Una macchina poco carica ma incompatibile non è una candidata. Questa distinzione compare anche nel [modello di scheduling di Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works): il lavoro logico e le allocazioni sui nodi sono separati, i vincoli sui candidati precedono il punteggio e i piani concorrenti richiedono verifiche sui conflitti di ammissione.

I controlli di fattibilità includono:

- Permessi di ambiente/pool, identità e incarnazione del nodo, stato di manutenzione/quarantena.
- Sistema operativo, architettura, versione del runtime e capacità richieste di esecuzione/storage/rete.
- CPU, memoria, disco, I/O e altre risorse dichiarate, incluse le prenotazioni in sospeso.
- Raggiungibilità dei servizi richiesti, località dei dati e vincoli di collegamento dello storage.
- Distribuzione sui domini di guasto, anti-affinità, co-locazione richiesta, porte e budget di disponibilità.
- Evidenze sufficientemente aggiornate su capacità e stato di salute; misurazioni mancanti non significano inattività.

Classificare solo i candidati fattibili utilizzando una policy deterministica e versionata. Considerare il margine operativo effettivo, la pressione, la località, la distribuzione sui domini di guasto, il costo di avvio atteso e il costo operativo. Esporre nel piano ogni componente del punteggio e ogni vincolo respinto. Un criterio di spareggio stabile previene spostamenti inspiegabili tra nodi equivalenti.

La contabilizzazione delle risorse deve distinguere le prenotazioni gestite dal carico non gestito. Non sottrarre due volte sia la prenotazione sia l'utilizzo per lo stesso carico di lavoro. Riservare un margine per il sistema operativo e tenere conto della sovrapposizione temporanea durante il rollout. Aggiornare il carico non gestito misurato e respingere i piani obsoleti prima di confermare le prenotazioni nello store autorevole.

Una percentuale di CPU da sola è insufficiente: il 90% su un numero diverso di core non equivale alla stessa capacità, e un servizio vincolato dalla memoria non può essere posizionato solo perché la CPU è inattiva. Distinguere l'applicazione rigorosa dei limiti dalla contabilizzazione informativa. Un nodo privo della necessaria capacità di isolamento/applicazione dei vincoli sulle risorse non può ospitare un carico di lavoro la cui policy richiede tale garanzia.

I nodi di riserva a caldo sono arruolati, autenticati, sani, compatibili e inclusi nell'inventario prima di un incidente. Le macchine spente o irraggiungibili non costituiscono capacità immediatamente utilizzabile. La policy del pool distingue la riserva di emergenza dalla capacità di scaling ordinaria e registra quando il ripristino consuma la riserva.

Se nessun nodo preferito è idoneo, una policy di emergenza delimitata può consentire il posizionamento temporaneo su un altro nodo idoneo con una scadenza esplicita, un tetto alle risorse e un'attività di bonifica. Deve comunque soddisfare i vincoli di sicurezza, dati e disponibilità minima. Non sfrattare mai silenziosamente un altro servizio critico né superare la sua quota per far apparire il piano riuscito.

## Ripristino senza proprietari concorrenti {#recovery-without-competing-owners}

La perdita della comunicazione RPC significa perdita di osservazione. Una partizione di rete può lasciare l'applicazione originale attiva nel servire gli utenti o nello scrivere sul proprio database. Avviare un single writer sostitutivo basandosi solo su questa evidenza non è sicuro. Kubernetes documenta lo stesso rischio di identità quando si esegue [l'eliminazione forzata di un'istanza stateful irraggiungibile](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

La sequenza di ripristino è esplicita:

1. Rilevare una violazione dello SLO o un'osservazione obsoleta; classificare guasto del processo, guasto dell'host, guasto della dipendenza, guasto del control plane o connettività sconosciuta.
2. Applicare debounce, backoff e un budget condiviso per i guasti. Mettere in quarantena una revisione che va in crash o una dipendenza guasta invece di spostare ripetutamente ogni applicazione dipendente.
3. Ottenere l'autorità richiesta dal contratto di stato del carico di lavoro. Isolare (fencing) il writer precedente ove necessario; un lease del controller scaduto da solo non dimostra che il suo processo o le sue scritture esterne si siano fermati.
4. Selezionare e prenotare atomicamente un'allocazione sostitutiva fattibile.
5. Materializzare gli artefatti verificati e la configurazione. Ripristinare/collegare i dati solo tramite l'adapter proprietario e le sue evidenze di ripristino dichiarate.
6. Avviare e verificare readiness, identità, dipendenze e coerenza dei dati.
7. Pubblicare route/endpoint, drenare il vecchio traffico dove raggiungibile e confermare la modifica.
8. Registrare il risultato osservato, rilasciare le prenotazioni obsolete e segnalare eventuali risorse trattenute o effetti irrisolti. La pulizia è un'azione ammessa a sé stante.

Un vecchio nodo che rientra da una partizione viene messo in quarantena per la riconciliazione. Non può reclamare la sua vecchia allocazione o l'autorità di scrittura solo perché possiede lo stesso indirizzo. Evitare oscillazioni dovute al failback automatico; spostarsi da un posizionamento di emergenza alla destinazione finale richiede un altro piano e una verifica del budget di disponibilità.

### Contratti di stato {#state-contracts}

| Classe di carico di lavoro | Evidenze di ripristino richieste |
| --- | --- |
| Gestore di richieste stateless | Artefatto verificato, replica pronta, appartenenza al routing e comportamento delle richieste sicuro rispetto ai duplicati |
| Worker di coda/periodico | Titolarità di lease/claim, semantica di acknowledgment e idempotenza o deduplicazione per gli effetti |
| Single writer | Prova di fencing accettata dall'autorità dei dati/risorse prima dell'avvio di un altro writer |
| Database replicato | Term/leader confermato dall'adapter, posizione di replica, policy di quorum e fencing del vecchio primario |
| Servizio ripristinato da backup | Backup/checksum verificato, completamento del ripristino, posizione di replay e limite esplicito di perdita dati accettato |
| Stato locale al nodo senza sorgente di ripristino | Posizionamento bloccato con una motivazione precisa sui dati mancanti |

RPO e RTO sono obiettivi dichiarati, non promesse dedotte dallo stato di salute di un container. Misurare il ripristino effettivamente raggiungibile rispetto a tali obiettivi. PostgreSQL, Redis, l'object storage e gli altri servizi stateful mantengono i propri protocolli di ripristino. Non sostituire questi protocolli con una copia generica del volume e non confondere la replica del monitoraggio con la replica dei dati applicativi.

## Scaling al livello corretto {#scaling-at-the-correct-level}

Titan PM controlla la concorrenza del pool locale. Omnitron controlla le allocazioni della flotta e la capacità aggregata del carico di lavoro. Ogni variabile decisionale ha un solo proprietario. La policy della flotta imposta un budget di worker per allocazione in modo che i controller locali e globali indipendenti non possano moltiplicare reciprocamente le proprie decisioni di scaling.

Utilizzare i segnali del carico di lavoro oltre alla pressione sulle risorse: percentili di latenza, età/profondità della coda, throughput, saturazione dell'event loop, costo di avvio e budget degli errori. Le policy delimitano il numero minimo e massimo di repliche, il tasso di variazione, le finestre di stabilizzazione, il cooldown e il costo totale delle risorse. Una coda in crescita causata da un database non disponibile non deve innescare un numero illimitato di worker.

Metriche sconosciute o obsolete bloccano lo scale-down. Il warm-up e la readiness determinano se una nuova replica è idonea alla misurazione. Segnali multipli richiedono regole di combinazione esplicite. Kubernetes HPA fornisce un utile [riferimento per la prudenza in caso di metriche mancanti e per la stabilizzazione](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/); Omnitron deve esporre i propri input decisionali e i propri limiti anziché copiare ciecamente una formula percentuale.

Separare lo scaling del carico di lavoro dall'acquisizione dei nodi. Utilizzare prima la capacità registrata idonea; poi consumare le riserve approvate. Il provisioning delle macchine specifico per provider è opzionale e richiede una propria policy per costi, credenziali e domini di guasto. I carichi di lavoro bare-metal, virtuali e basati su container rimangono esprimibili senza un'integrazione cloud obbligatoria.

## Operazioni durevoli e disponibilità del control plane {#durable-operations-and-control-plane-availability}

Un journal delle operazioni registra l'intento immutabile e ogni transizione di stato. Il record minimo include gli ID di operazione/step, l'attore/delega, gli ID e le incarnazioni di destinazione, la generazione desiderata, i digest di artefatti e argomenti, la revisione della policy, le prenotazioni di risorse, l'epoca di autorità, la scadenza, il tentativo, gli effetti attesi e il contratto di ripristino.

Rendere persistenti atomicamente l'ammissione, le prenotazioni, lo stato dell'operazione e la voce nel dispatch-outbox. Una risposta persa viene riconciliata tramite l'ID dell'operazione. Ritentare la consegna a livello di trasporto può ripetere una richiesta; la ricevuta durevole del nodo rende tale ripetizione distinguibile da un nuovo effetto. Non promettere un'esecuzione esterna exactly-once: gli adapter devono deduplicare un ID di effetto stabile oppure determinarne l'esito esistente prima di un altro tentativo.

Gli stati utili di un'operazione sono `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` e `needs-intervention`. Una scadenza superata può produrre `unknown`. L'annullamento è una richiesta finché l'esecutore non conferma cosa si è fermato. La compensazione è un'operazione separata con proprie ricevute e propri fallimenti; non deve essere eseguita contemporaneamente a un effetto irrisolto.

Riutilizzare ed estrarre i meccanismi di workflow esistenti di Titan in una funzionalità opzionale di esecuzione durevole man mano che vengono implementati i relativi contratti di archiviazione e riconciliazione. Mantenere compatibile la facciata PM in-process esistente. Non introdurre un altro DAG runner in Omnitron, un altro scheduler in Console o una dichiarazione di workflow persistente supportata da una mappa in memoria.

L'authority store supporta due modalità esplicite:

| Modalità | Garanzie e limitazioni |
| --- | --- |
| Controller locale / singolo | Transazioni SQLite e ricevute durevoli su un'unica autorità; i carichi di lavoro esistenti sopravvivono al riavvio del controller, ma la perdita della macchina di autorità richiede un ripristino |
| Controller HA | Un'unica cronologia transazionale autorevole, ammissione compare-and-swap, epoche di fencing monotoniche e semantica di failover certificata; nessuna mutazione senza autorità |

Il provider HA può utilizzare un deployment PostgreSQL gestito in modo indipendente tramite Titan database/Kysera quando la sua configurazione di replica/failover soddisfa tale contratto. Un provider opzionale consolidato basato su consenso rappresenta un'altra implementazione, non una nuova dipendenza obbligatoria. Non costruire un secondo algoritmo di consenso semplificato attorno all'attuale classe di elezione. Le capacità dello store devono essere verificate, non dedotte dal nome del prodotto. Le [garanzie documentate di etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) illustrano perché letture autorevoli, scritture confermate e watch asincroni siano garanzie differenti.

Le epoche di esecuzione vengono verificate e rese persistenti dal proprietario dell'effetto. Un JWT valido o la convinzione di un controller di essere il leader non sono sufficienti. Il rollback dello stato su un nodo, il ripristino dell'authority store e la nuova registrazione di un nodo richiedono una riconciliazione esplicita di incarnazione ed epoca. Il control store e il suo percorso di bootstrap non possono dipendere esclusivamente da un'applicazione che il controller non disponibile deve prima avviare.

## Sicurezza e parità per gli agenti {#security-and-agent-parity}

Estendere il sistema di ruoli e permessi esistente; non aggiungere una allowlist riservata agli agenti. L'ambito delle risorse copre organizzazione/progetto, ambiente, carico di lavoro, pool di nodi, risorsa dati e operazione. Le capacità distinguono tra lettura, progettazione, ammissione, esecuzione, annullamento, promozione, drenaggio, modifica della policy ed eliminazione delle risorse trattenute.

L'autorità effettiva di un agente è l'intersezione tra i diritti correnti del proprietario, la delega, l'ambito specifico dell'esecuzione, la scadenza, i budget e la policy. L'approvazione soddisfa una condizione di approvazione richiesta; non concede un permesso mancante. Verificare nuovamente l'autorità al momento dell'ammissione e a ogni effetto privilegiato. La revoca impedisce gli effetti futuri e invoca la policy di contenimento dichiarata per il lavoro già in esecuzione. Consultare [operazioni delegate](./agents.md).

Il nodo si registra con un'identità macchina e una relazione di fiducia verificata. Associare l'identità di trasporto all'ID del nodo mittente; autenticare i messaggi di elezione e controllo; limitare le credenziali di esecuzione a breve durata ad audience, risorse, operazione ed epoca. Sostituire l'affidamento su dichiarazioni di appartenenza anonime e segreti di firma dei nodi ampiamente riutilizzabili prima dell'automazione HA.

I piani espongono gli effetti e le identità delle risorse senza valori segreti. I segreti vengono risolti dal broker privilegiato al momento dell'esecuzione e oscurati da log, ricevute ed esportazioni. Un'operazione arbitraria tramite SSH o script possiede l'autorità di sistema operativo del proprio account di destinazione; non può ereditare un permesso ristretto del tipo “ripara un solo servizio” semplicemente perché viene racchiusa in una chiamata API.

L'audit dell'intento precede gli effetti e l'esito segue la verifica. Una copia ricercabile dell'audit può essere temporaneamente non disponibile se il journal autorevole durevole registra l'operazione; il guasto del journal autorevole blocca i nuovi effetti. Esportare l'audit di sicurezza verso una destinazione indipendente soggetta a policy di conservazione. Una tabella locale append-only non è a prova di manomissione rispetto a un amministratore dell'host.

## Interazione con il prodotto {#product-interaction}

Lo spazio di lavoro dell'ambiente della Console deve mantenere visibili ambito, generazione desiderata e stato di salute attuale senza duplicare intestazioni di grandi dimensioni. Offrire viste per carico di lavoro logico, posizionamento fisico, dipendenze dei dati e instradamento sullo stesso modello di risorse. Gli stili delle linee e le evidenze dell'ispettore distinguono le relazioni dichiarate, osservate e sconosciute.

Selezionando un ambiente vengono mostrati la release verificata, la disponibilità, la pressione su capacità e riserva e le operazioni attive. La modifica di un carico di lavoro apre un ispettore compatto per repliche, requisiti di risorse, runtime, binding e policy. Il trascinamento di un posizionamento crea una proposta in bozza; solo un piano revisionato e ammesso può eseguirlo.

La revisione presenta i nodi scelti e quelli scartati, i delta delle risorse, il traffico interessato, l'impatto sulla disponibilità, i requisiti di ripristino dei dati e i limiti di compensazione. L'esecuzione mostra l'avanzamento reale dei passaggi, i timestamp e le ricevute. Il lavoro in stato sconosciuto rimane visibile con la successiva azione diagnostica sicura. Non viene mostrata alcuna percentuale fittizia per un'operazione la cui durata non può essere stimata.

Utilizzare la gestione del focus di Prism/MUI, ispettori responsivi e comandi da tastiera. Gli stessi ID di operazione semantici e gli errori strutturati guidano l'output JSON della CLI e gli strumenti degli agenti. Le viste salvate, le scorciatoie da tastiera e il layout della topologia sono preferenze dell'utente; non mutano l'infrastruttura. Preferire gli aggiornamenti incrementali basati su eventi e le letture aggregate dell'inventario rispetto al polling dell'intera flotta eseguito separatamente da ogni pannello.

## Ingress distribuito e pubblicazione dei servizi {#distributed-ingress-and-service-publication}

Il modello supporta gateway, servizi di origine, worker di protezione e controller di pubblicazione come normali carichi di lavoro e relazioni tipizzati. Separare il livello di traffico dal livello di controllo/pubblicazione: un publisher Onionbalance non è un proxy HTTP nel percorso delle richieste. La sua [progettazione](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) definisce il confine di tale adattatore. Le difese basate sui punti di introduzione di Tor e una sfida proof-of-work HTTP sono meccanismi diversi, con metriche e policy diverse.

Gli adattatori di instradamento dichiarano aggiornamenti/rollback sicuri, propagazione e controlli di prontezza. La capacità di riserva e i domini di guasto indipendenti si applicano anche ai worker di protezione. Il carico di protezione non deve consumare le ultime risorse del control plane né aggirare silenziosamente l'isolamento dell'origine. Ciascun adattatore opzionale segnala le capacità che implementa effettivamente.

## Gate di rilascio {#delivery-gates}

| Fase | Risultato richiesto prima dell'abilitazione |
| --- | --- |
| Osservazione e spazio di lavoro di destinazione | Evidenze qualificate per nodo; stati sconosciuti; schemi chiusi; protezione dalle modifiche concorrenti; nessuna mutazione implicita del runtime |
| Esecuzione durevole | Kernel di workflow condiviso, passaggi/outbox/ricevute persistiti, incertezza esplicita, titolarità degli effetti autenticata dal nodo, nomi sicuri per l'allocazione e ciclo di vita remoto delimitato |
| Posizionamento e riparazione stateless | Prenotazioni, capacità aggiornata, domini di guasto, prontezza/instradamento, esecuzione delimitata da fence, uso vincolato della riserva e ripristino al riavvio |
| Ripristino stateful | Adattatori per singolo servizio; backup/replica testati; evidenze RPO/RTO; fencing del vecchio writer; rifiuto quando le evidenze sono insufficienti |
| Autorità HA | Semantica certificata dello store, test di contesa multi-controller, epoche durevoli, gestione delle partizioni e bootstrap/ripristino indipendenti |
| Scaling adattivo e acquisizione | Policy multi-segnale stabilizzata, coordinamento dei budget locali/globali, limiti di costo, sicurezza nello scale-down e decisioni spiegabili |

Impostare come comportamento predefinito l'osservazione e i piani revisionati. Abilitare azioni automatiche delimitate per ambiente solo dopo che il corrispondente adattatore e la relativa policy abbiano superato il rispettivo gate. Un'operazione non supportata rimane un rifiuto esplicito di capacità, non un deployment incompleto marcato come «riuscito».

La matrice di verifica deve includere richieste/risposte perse, consegne duplicate, crash prima/dopo il commit, sostituzione di un nodo allo stesso indirizzo, partizioni e leader obsoleti, disallineamento degli orologi, dischi pieni, concessioni scadute/revocate, metriche obsolete, conflitti di porte, prenotazioni concorrenti, artefatti non validi, migrazioni fallite, handler tardivi, compensazione fallita e ritorno di un vecchio writer. Eseguire gli stessi scenari tramite CLI e Console e dimostrare che le applicazioni non correlate continuano a funzionare durante gli aggiornamenti del control plane.

Un'implementazione iniziale è rilasciabile quando il set di capacità dichiarato è verificato, i casi non supportati sono espliciti e le procedure di ripristino riproducono le evidenze memorizzate. La qualità industriale risiede nella solidità e nella chiarezza di queste garanzie, non nel numero di controlli o adattatori esposti contemporaneamente.

## Audit e progettazione del deployment multi-progetto {#multi-project-deployment-audit-and-design}

Il control plane utilizza una registrazione del progetto per la titolarità, uno stack per l'ambiente previsto, un digest del manifest per l'artefatto e un'identità del nodo e un'epoca del proprietario per l'esecuzione. Gli operatori umani e gli agenti utilizzano gli stessi metodi Netron autenticati. Una destinazione può ospitare più progetti. L'infrastruttura condivisa richiede un proprietario e dei consumatori espliciti.

| Confine | Comportamento implementato | Implicazione operativa |
| --- | --- | --- |
| Sorgente e build | Una build inviata fissa le revisioni del progetto e dell'SDK. Il controller pianifica progetti distinti in slot delimitati. Ogni job gestisce i propri log, la cancellazione e la directory di build. | Un altro team può inviare una richiesta mentre una build è in corso. Un invio duplicato per lo stesso progetto identifica il job già esistente. |
| Capacità del builder | I job attendono in ordine FIFO su un controller con slot pieni. Il record del job sopravvive alla sostituzione del controller. | CLI e Console espongono gli esiti in coda, in esecuzione, arrestato, fallito, interrotto e completato. L'assenza di una ricevuta di completamento richiede un'ispezione. |
| Trasporto degli artefatti | Una build del controller può pubblicare i propri artefatti verificati su uno store compatibile con S3 configurato e registrare il digest dell'indice. Un pull verifica i file rispetto all'indice e ammette il manifest prima di esporre la release nel catalogo ricevente. | Un builder e un controller di deployment devono avere accesso allo stesso store. Un endpoint MinIO di loopback su ciascun host può fare riferimento a bucket diversi. |
| Ammissione alla destinazione | La verifica della release e l'avvio dello stack condividono i controlli su sorgente, gate, runtime e posizionamento. Un'applicazione congelata fornisce il proprio SDK. | Test e produzione possono avere posizionamenti diversi. Diagnosticare eventuali byte della release mancanti, input sorgente divergenti e runtime incompatibili prima di modificare i processi. |
| Titolarità delle mutazioni | Il controller ottiene lease di deployment rinnovabili per i nodi interessati. Un comando remoto ambiguo mantiene il proprio fence di esecuzione anche in caso di perdita della connessione. | Nodi distinti ammettono writer indipendenti. Le mutazioni native su un host condiviso attualmente vengono serializzate. Un deployment immutabile può attendere un titolare identificato rilasciando tutti gli altri lease di destinazione. Un timeout richiede l'osservazione dell'operazione precedente. |
| Dati e rollback | I checksum delle migrazioni, la cronologia dei deployment, le evidenze di avvio del runtime e la prontezza dell'applicazione sono osservazioni separate. | Riapplicare un artefatto precedente verificato solo dopo averne verificato la compatibilità dei dati. Una migrazione additiva può sopravvivere al rollback. Un processo legacy privo di attestazione viene mostrato come non segnalato. |
| Supervisione | Un proprietario residente mantiene attivi i processi applicativi attraverso un passaggio di consegne compatibile del backend. La sostituzione del proprietario dispone di un proprio ciclo di vita e di propri controlli di capacità. | Un team applicativo può effettuare il deployment su un nodo compatibile mentre un altro team qualifica un aggiornamento della piattaforma. La sostituzione di un proprietario condiviso richiede una propria finestra di manutenzione revisionata. |

### Isolamento su un host condiviso {#isolation-on-a-shared-host}

Il nodo ricevente conserva la dichiarazione dell'infrastruttura, lo stato osservato e le credenziali dei servizi per ciascun progetto e stack. I controller attuali richiedono solo le credenziali di database, cache e storage dichiarate per il deployment. Una richiesta di credenziali priva di ambito viene rifiutata su un nodo che ospita più allocazioni. Nomi di container, porte pubblicate sovrapposte e una sorgente di mount condivisa con un utente scrivibile entrano in conflitto con un'altra allocazione registrata. I mount condivisi in sola lettura rimangono utilizzabili. Un'istanza infrastrutturale verificata a singolo ambito ereditata al passaggio di consegne può continuare a servire il proprio stack originale.

Uno slot di build isola la pianificazione, la cancellazione e la directory di build. Il codice di progetto registrato viene comunque eseguito con l'account di sistema operativo del builder. Utilizzare builder e risorse di test separati per progetti reciprocamente non attendibili. I ruoli di operatore del controller attualmente si estendono a tutti i progetti registrati. Il provisioning dei nodi e l'infrastruttura scrivibile utilizzano ancora un lease a livello di host. Il ripristino delle applicazioni mantenute in un cluster registrato dispone di operazioni firmate separate. Il relativo adattatore di deployment richiede il fencing del destinatario prima di poter ammettere una nuova release remota.

### Requisiti per operazioni indipendenti su un host condiviso {#requirements-for-independent-operations-on-a-shared-host}

L'attuale lease esclusivo di scrittura nativa protegge anche le operazioni globali dell'host, come il provisioning di un servizio di esecuzione o la modifica dell'ingress. Ridurne in sicurezza la portata richiede che il ricevente dimostri il set di scrittura di ogni mutazione. Gli slot applicativi e le credenziali appartengono a un progetto e a uno stack. Una porta pubblicata appartiene a un indirizzo associato e a un protocollo. Una migrazione di database appartiene a un database fisico e a un namespace di migrazione. Un servizio di sistema o un volume condiviso ha un solo proprietario dichiarato. Più controller devono acquisire tali risorse in un ordine deterministico e riconvalidarne la titolarità presso il ricevente prima di applicare una mutazione.

Un'operazione di deployment deve conservare il principal autenticante che l'ha avviata, il progetto e lo stack, il manifest immutabile e la selezione precedente, l'epoca osservata del proprietario, il set di risorse e le ricevute per singola fase. Il ripristino osserva innanzitutto ogni effetto completato. Un worker può ritentare una lettura o un caricamento indirizzato per contenuto. Ripetere una migrazione incerta, l'arresto di un processo o uno switch del traffico richiede la riconciliazione con il servizio proprietario. I client possono riconnettersi in sicurezza allo stesso ID di operazione.

La build attuale viene eseguita sul controller o in un builder CI nativo configurato esplicitamente. Instradare automaticamente una build verso un worker Linux registrato richiede un ambiente di build dichiarato, una policy di attendibilità, limiti di risorse e una revisione sorgente portabile. Le macchine di sviluppo possono essere l'unica sorgente di un commit privato. Un worker deve verificare la revisione Git fornita e il lock del registry prima di eseguire codice di progetto nel proprio ambiente di build. Le credenziali applicative operative devono restare al di fuori di tale ambiente.

### Scenari di accettazione {#acceptance-scenarios}

* Inviare due progetti, annullare un terzo job in coda e osservare avanzamento e stati di uscita indipendenti in CLI e Console.
* Sostituire il controller dopo che è stato scritto un manifest finale e prima che il risultato di un job venga consegnato. Recuperare il risultato dal manifest. Se il manifest è assente, segnalare l'interruzione.
* Tentare una seconda scrittura su una destinazione occupata. Segnalare il titolare e l'ambito senza emettere un'altra mutazione. Un deployment verso una destinazione disgiunta può procedere.
* Interrompere il collegamento RPC dopo una richiesta che modifica lo stato e prima della relativa risposta. Mantenere il fence, riconnettersi e ispezionare l'effetto registrato prima di proseguire.
* Eseguire transizioni in avanti e all'indietro sull'eseguibile Node effettivo e sull'ABI. Verificare in modo indipendente l'artefatto ammesso, la prontezza dell'applicazione, il registro delle migrazioni del database e il traffico ripristinato.
