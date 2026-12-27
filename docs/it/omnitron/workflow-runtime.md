---
id: "it/omnitron/workflow-runtime"
slug: "/it/docs/omnitron/workflow-runtime"
title: "Runtime di automazione — progettazione"
description: "Una proposta di contratto di esecuzione per automazione visiva tipizzata, workflow durevoli, agenti privati e progetti gestiti in autonomia."
locale: "it"
canonicalId: "omnitron/workflow-runtime"
canonicalSha256: "eccc4b83fca20b1d"
---

# Un unico sistema di automazione, dall'intento al ripristino {#one-automation-system-from-intent-to-recovery}

:::info{title="Proposta di progettazione — 16 novembre 2026"}
Per un'automazione operativa nella versione 0.4.15, inizia con [Flussi di eventi](./flows.md) o [Pipeline](./automation.md). Questa proposta riguarda attese durevoli, replay e altre garanzie di esecuzione che vanno oltre le funzionalità già rilasciate. [Agent Studio](./studio.md) spiega come un team propone lavoro per un controller.
:::

Un sistema di automazione utile collega eventi, dati, codice e decisioni umane.
Uno affidabile spiega anche cos'è successo dopo un errore, quali modifiche
possono essere ripetute e chi può autorizzare l'azione successiva. L'obiettivo
di Omnitron è offrire questo percorso completo su un'infrastruttura controllata
dal proprio operatore.

L'obiettivo è più ampio di una raccolta di nodi di integrazione: creare un
servizio, gestirlo, automatizzarne i processi di business e consentire agli agenti
di migliorarlo all'interno di un unico modello esplicito di autorità ed evidenze.
L'ampiezza deve derivare dalla composizione di un piccolo insieme di primitive
affidabili, non da un motore separato per ciascuna interfaccia.

## Cosa dobbiamo eguagliare e cosa dobbiamo dimostrare {#comparison}

La documentazione di riferimento è stata esaminata il 16 novembre 2026. Quello
che segue è un confronto dei requisiti, non un risultato di benchmark né
l'affermazione che Omnitron superi già questi prodotti. Le edizioni e le
configurazioni di deployment sono determinanti. Diversi riferimenti supportano
il self-hosting; la privacy non è garantita dal semplice utilizzo di questa
etichetta.

| Funzionalità di riferimento | Requisito base che Omnitron deve soddisfare | Condizione di accettazione aggiuntiva proposta |
| --- | --- | --- |
| [Flussi di messaggi e subflow riutilizzabili di Node-RED](https://nodered.org/docs/user-guide/editor/workspace/subflows) | Eventi, composizione, collegamenti comprensibili e definizioni riutilizzabili | Porte tipizzate, contratti di subflow versionati e comportamento in sovraccarico delimitato visibile prima del deployment |
| [Contesto con scope di Node-RED](https://nodered.org/docs/user-guide/context) | Stato adeguato all'uso per nodo, flusso e condiviso | Durabilità e isolamento espliciti per ogni archivio di stato; il ripristino dello stato deve preservare il punto di ripristino dichiarato |
| [Logica di flusso di n8n](https://docs.n8n.io/build/flow-logic.md) | Diramazioni, join, cicli, attese, sub-workflow e percorsi di errore | Semantica identica attraverso i punti di ingresso visivo, CLI e agente, inclusi esiti esterni incerti |
| [Esecuzione con code di n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Ingress separato e worker scalabili | Scheduling equo per progetto, proprietà con fencing e nessun lock globale tra progetti indipendenti |
| [Creazione di codice e flussi di Windmill](https://www.windmill.dev/docs/flows/flow_editor) | Passaggi di codice tipizzati, composizione visiva e dipendenze ispezionabili | Una definizione canonica portabile con diff semantici e round-trip verificati per il sottoinsieme supportato |
| [Decisioni sospese di Windmill](https://www.windmill.dev/docs/flows/flow_approval) | Input umano durevole senza occupare un worker | Le decisioni vincolano piano esatto, attore, revisione di destinazione e scadenza; effetti modificati invalidano l'approvazione |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Attività degli agenti, diramazioni, stato condiviso e decisioni umane | I modelli operano entro gli stessi permessi, budget e verifiche indipendenti di ogni altro attore |
| [Esecuzione dei workflow di Temporal](https://docs.temporal.io/workflow-execution) e [azioni di Restate](https://docs.restate.dev/foundations/actions) | Esecuzione ripristinabile con gestione esplicita delle azioni esterne | Riutilizzo dei contratti Xec e Omnitron; dimostrazione del comportamento ai confini reali degli effetti, non solo nella progressione del grafo |

Copertura dei connettori, affidabilità e usabilità sono metriche distinte. Un
piccolo insieme di adattatori corretti non equivale a un catalogo di
integrazioni maturo. Al contrario, un'ampia gamma di nodi non garantisce un
ripristino sicuro. È necessario pubblicare sia la copertura sia le limitazioni,
anziché nasconderle in un unico punteggio comparativo.

## Contratto di esecuzione {#execution-contract}

L'[architettura di Studio](./studio.md#one-execution-path) definisce i confini
tra i livelli: Xec fornisce primitive di esecuzione portabili; Omnitron gestisce
il posizionamento, l'autorità e l'orchestrazione durevole; Netron trasporta
chiamate tipizzate e stream; Prism presenta gli stessi contratti. Occorre
estendere questi componenti anziché aggiungere uno scheduler per il canvas o un
motore di esecuzione separato per gli agenti.

Tre tipologie di carico di lavoro condividono ammissione, effetti, quote e
osservazione, pur mantenendo semantiche di ciclo di vita distinte:

| Tipologia | Unità di lavoro | Completamento e ripristino |
| --- | --- | --- |
| Workflow finito | Un input e una definizione fissata | Risultato terminale o stato esplicito di attesa, blocco o mancata conferma |
| Processore di eventi | Uno stream di eventi partizionato con stato delimitato | Checkpoint ed esiti per singolo evento; nessun completamento globale fittizio |
| Servizio gestito | Un processo a lunga esecuzione o una sottoscrizione | Readiness, stato desiderato e operazioni sul ciclo di vita sotto la supervisione di Omnitron |

Un processore di eventi può avviare un workflow finito. Un workflow può
richiedere un'operazione di servizio. Nessuno dei due si trasforma in un grafo
in memoria illimitato. Non si deve promettere un controllo hard real-time da
uno scheduler JavaScript general-purpose.

```mermaid
flowchart TB
  Input["Timer, event, human or agent"] --> Admit["Validate and admit"]
  Admit --> Intent[("Intent and outbox")]
  Intent --> Queue["Bounded project queues"]
  Queue --> Worker["Eligible Xec worker"]
  Worker --> Gate["Effect and credential boundary"]
  Gate --> Receiver["Scoped receiver"]
  Receiver --> Receipt[("Outcome and evidence")]
  Receipt --> Advance["Advance, wait or reconcile"]
  Advance --> Intent
  Receipt --> View["One observed state for CLI and Console"]
```

Lo scheduler non deve dedurre l'autorità da un arco del grafo, da un'etichetta
di nodo dall'aspetto affidabile o dalla spiegazione di un modello.
L'ammissione e il ricevente validano l'operazione effettiva. L'intento durevole
precede l'invio; una conferma di trasporto non attesta il completamento.

## Un piccolo linguaggio con significato preciso {#definition-and-types}

La definizione portabile è costituita da dati con schemi di runtime versionati.
Include ID di passaggio stabili, versioni delle operazioni, dipendenze, porte
tipizzate, chiavi di risorsa, classe di effetto e policy di esecuzione
delimitate. Versioni di schema o tipi di nodo sconosciuti falliscono la
validazione. Il layout del canvas e le note sono metadati di presentazione
versionati separatamente; spostare un nodo non deve alterare l'identità di
esecuzione.

| Primitiva | Semantica richiesta |
| --- | --- |
| Input e output | Schema, cardinalità, classificazione e dimensione massima |
| Trasformazione pura | Implementazione fissata e input espliciti; nessun clock, casualità, rete o stato mutabile nascosto |
| Diramazione | Un risultato del predicato registrato; lo stato saltato è distinto da vuoto, null e fallito |
| Map | Identità stabili degli elementi, concorrenza delimitata e ordinamento dichiarato |
| Join | Tutti, primo riuscito o quorum; definisce rami vuoti e falliti, pareggi, lavoro pendente e scadenze |
| Subflow | Definizione fissata, contratto di input/output e limiti ereditati; la ricorsione deve essere delimitata |
| Attività | Effetto esterno dichiarato, scadenza, classe di retry e contratto di riconciliazione |
| Attesa | Evento durevole, decisione o timer; nessun processo o slot di worker occupato |
| Verifica | Controllo indipendente vincolato all'artefatto candidato e ai criteri protetti |
| Conclusione | Risultato esplicito, completezza e rendicontazione degli effetti pendenti |

Un join non può scartare silenziosamente una mutazione già inviata in un ramo
perdente. L'annullamento deve regolarla o riconciliarla prima che l'esecuzione
dichiari un risultato completamente confermato. Le riduzioni pure dichiarano il
proprio ordinamento; l'ordine di completamento in parallelo non deve cambiare
una risposta dichiarata deterministica.

Gli schemi di runtime validano i dati esterni oltre alle dichiarazioni
TypeScript. Occorre distinguere tra valore assente, null, collezione vuota e
valore non disponibile. Specificare unità di tempo, intervallo degli interi,
codifica dei byte ed evoluzione dello schema. Le conversioni implicite da
stringa a numero e l'iterazione implicita sugli elementi non sono semantiche
portabili. I riferimenti ai dati selezionano campi tipizzati; le espressioni
arbitrarie vengono eseguite come attività di codice isolate esplicite, non come
`eval` nascosti nell'editor o nel controller.

La modifica visiva e il formato di dichiarazione TypeScript supportato
effettuano un round-trip verso un'unica definizione canonica. Il codice
TypeScript arbitrario rimane un'attività Xec opaca e fissata con sorgente
ispezionabile. Questo confine preserva l'espressività senza pretendere che ogni
programma possa essere modificato senza perdite come blocchi e collegamenti.

## Contratti dei connettori, non plugin privilegiati {#connectors}

Ogni operazione di un connettore dichiara i propri schemi di input/output,
classe di effetto, ambito della risorsa, riferimenti alle credenziali,
destinazioni in uscita, paginazione, limiti di frequenza, timeout e
compatibilità di versione. I test esercitano il protocollo reale contro un
ricevente controllato. I client OpenAPI generati possono fornire i tipi di
trasporto, ma non possono dedurre l'idempotenza di business o la compensazione.

Si parte da operazioni Netron riutilizzabili e task Xec, poi HTTP/webhook, SQL,
object storage, file e sottoscrizioni a messaggi. Si aggiungono adattatori di
dominio dove eliminano lavoro di integrazione ripetitivo. Occorre registrare il
supporto a livello di singola operazione, le modalità di autenticazione e i
limiti noti; il logo di un prodotto non è una funzionalità.

Le credenziali vanno risolte immediatamente prima di un effetto autorizzato,
sul nodo che le possiede. Quando il connettore non ha bisogno di leggere il
segreto, è preferibile usare richieste mediate tramite broker. Un connettore
che deve detenere credenziali va isolato con accesso delimitato a filesystem e
rete. Redirect, modifiche DNS e destinazioni fornite dall'utente non devono
aggirare la policy di uscita né raggiungere gli endpoint dei metadati del
controller. Installare un connettore non implica mai il permesso di eseguirne
il codice di ciclo di vita con i privilegi del proprietario.

Le revisioni dei connettori e le relative chiusure delle dipendenze sono
fissate. La revoca può bloccare nuovo lavoro senza eliminare le ricevute
conservate. I bundle offline includono schemi, artefatti e documentazione; non
recuperano silenziosamente codice mancante da un registry pubblico.
L'importazione di un flusso da un altro prodotto produce un report sulle
operazioni supportate e nodi non risolti espliciti. Non si deve mai
approssimare una policy di sicurezza o di retry per far sembrare riuscita
un'importazione.

## Dati, stato e stream {#data-and-state}

I valori trasportano schema e provenienza; i dati protetti trasportano anche una
policy di destinazione. La trasformazione o la sintesi di un valore ne preserva
le restrizioni finché un'operazione di declassificazione autorizzata non
stabilisca diversamente. La stessa regola si applica a prompt dei modelli, log,
anteprime, indici di ricerca e notifiche.

File di grandi dimensioni e media utilizzano riferimenti ad artefatti con scope
dotato di digest, lunghezza, content type, proprietà e conservazione. I permessi
a valle controllano le letture; la conoscenza di un digest non concede
l'accesso. I payload di grandi dimensioni vanno tenuti fuori dalle righe di
stato hot e dai messaggi del grafo. La garbage collection rispetta i
riferimenti attivi, le policy di conservazione legale e le riconciliazioni
pendenti; non può rimuovere le evidenze necessarie al ripristino di un effetto
pendente.

Le porte di stream dichiarano chiavi di partizione, ordinamento, conferma di
ricezione e dimensione massima del buffer. La backpressure attraversa i confini
di trasporto e worker. Lo scarto, la coalescenza o il campionamento sono
operatori espliciti con perdita dotati di contatori, mai un fallback silenzioso
in caso di sovraccarico. L'elaborazione a finestre dichiara tempo dell'evento
rispetto al tempo di elaborazione, watermark, policy per gli arrivi tardivi e
stato conservato delimitato.

Un checkpoint vincola atomicamente stato e offset consumati laddove sorgente e
sink supportano tale transazione. In caso contrario, registra lo scostamento e
usa deduplicazione o riconciliazione; non dichiarare un comportamento
exactly-once tra sistemi non correlati. L'ammissione delle risorse riserva disco
oltre a CPU e memoria. L'esaurimento mette in pausa o rifiuta il lavoro in modo
prevedibile, lasciando capacità per la diagnostica e il ripristino.

## Trigger, tempo e sovraccarico {#triggers-and-time}

L'ingress autenticato dei webhook valida la dimensione del payload e la firma
prima dell'ammissione. La conferma di successo per il lavoro accettato segue il
relativo commit durevole. Una chiave evento duplicata con un payload diverso è
un conflitto, non una seconda esecuzione implicita. Se la capacità non è
disponibile, restituisci la risposta ritentabile dichiarata; non confermare
lavoro che verrà scartato.

I timer rendono persistenti le scadenze. Le pianificazioni fissano il fuso
orario e le regole dell'ora legale, inclusi gli orari locali saltati e ripetuti.
La policy di mancato avvio sceglie esplicitamente tra salto, coalescenza o
recupero delimitato. Dopo una correzione dell'orologio o un riavvio, la stessa
occorrenza pianificata mantiene la propria identità. Usa clock monotonici per
le durate in-process e tempo persistito autorevole per la semantica di riavvio.

I connettori di polling e sottoscrizione rendono persistenti i cursori e si
riconnettono con backoff delimitato. Gli eventi poison entrano in una
quarantena revisionabile con la relativa policy di accesso. La rielaborazione
crea un tentativo tracciabile rispetto a una definizione scelta; non cancella
silenziosamente il fallimento precedente. Pausa, drain e arresto hanno contratti
diversi e restano reattivi quando le code ordinarie sono piene.

## Effetti, nuovi tentativi e ripristino {#effects-and-recovery}

| Classe di effetto | Comportamento automatico sicuro |
| --- | --- |
| Calcolo puro | Ricalcola a partire dagli input e dall'implementazione fissati |
| Lettura con requisiti di freschezza | Ripeti solo entro la propria scadenza e politica di lettura; una nuova osservazione può modificare le evidenze a valle |
| Scrittura idempotente | Ritenta lo stesso ID effetto finché la garanzia di deduplicazione del ricevitore rimane valida |
| Scrittura riconciliabile | Interroga il ricevitore prima di decidere se un altro invio è sicuro |
| Scrittura non ripetibile senza riconciliazione | Preserva l'esito non confermato e richiedi una decisione di ripristino esplicita |

Un nuovo tentativo modifica l'ID del tentativo, non l'ID dell'effetto previsto. Le credenziali e l'autorità corrente vengono riverificate al momento dell'invio. Conserva l'ultimo risultato valido e la sua provenienza; non rietichettare mai dati obsoleti come una nuova osservazione riuscita. La compensazione è un effetto autorizzato separatamente e può fallire a sua volta. Non è un rollback di database tra email, servizi esterni e dispositivi fisici.

Testa i confini di crash: prima del commit dell'intento, dopo il commit, prima dell'invio, dopo la mutazione sul ricevitore, prima del commit della ricevuta e durante il ripristino. Ripeti con risposte ritardate, partizioni di rete, credenziali scadute e un worker revocato. Un timeout del lease da solo non può isolare (fencing) un destinatario esterno che non comprende i token di fencing. Un destinatario di questo tipo richiede deduplicazione, riconciliazione o un arresto esplicito, non un secondo scrittore concorrente.

## Posizionamento e isolamento {#placement-and-isolation}

Un unico dominio autorevole detiene la proprietà di un'esecuzione. Per un singolo nodo, usa il confine transazionale di persistenza esistente e worker con capacità limitata. Per una flotta condivisa, usa un archivio di autorità condiviso qualificato con claim protetti da fencing oppure partiziona le esecuzioni tra proprietari espliciti. Netron trasporta i messaggi; non sostituisce il consenso né una transazione di database. Non sincronizzare file SQLite indipendenti in un'autorità multi-scrittore implicita.

Il posizionamento tiene conto del runtime dichiarato, del supporto all'isolamento, della disponibilità degli artefatti, della capacità delle risorse e della residenza dei dati. Worker caldi e riutilizzo locale degli artefatti riducono la latenza senza condividere stato mutabile o credenziali tra progetti. Un dominio di attendibilità remoto ammette il lavoro delegato secondo la propria policy e restituisce ricevute. La federazione non equivale a un accesso illimitato al filesystem di ogni nodo.

La pianificazione combina limiti per progetto, code eque e serializzazione specifica per risorsa. Un'integrazione lenta non può esaurire tutti i worker. Le modifiche in conflitto su una stessa risorsa usano revisioni o un lock con ambito delimitato; i progetti non correlati proseguono. Riserva capacità separata per l'annullamento, la riconciliazione e il traffico di controllo. Definisci la rotazione delle chiavi, il ripristino dei backup e il recupero dell'archivio di autorità prima di dichiarare l'alta disponibilità.

## Un'interfaccia che spiega le conseguenze {#authoring-and-debugging}

Un unico ambiente di lavoro offre le viste **Definisci**, **Esamina**, **Esegui** e **Ispeziona**. Si tratta di prospettive su un'unica revisione e sulle sue ricevute, non di prodotti separati. Prism gestisce i controlli dell'editor condivisi, i moduli, la visualizzazione dello stato e l'accessibilità.

- **Definisci:** parti da un obiettivo o da un piccolo modello; scopri le operazioni per capacità; ispeziona le porte tipizzate e i permessi richiesti. Offri viste equivalenti e accessibili da tastiera per la modifica dei passaggi, il codice e il canvas.
- **Esamina:** mostra il diff semantico, le risorse di destinazione, le destinazioni dei dati, le credenziali, i tempi di inattività previsti e gli effetti incerti o irreversibili. Una modifica al solo layout non richiede di rieseguire controlli di esecuzione rimasti invariati.
- **Esegui:** distingui tra validazione, simulazione ed esecuzione reale. Mostra il motivo di accodamento, il lavoro attivo, le attese durevoli, i budget e la prossima decisione richiesta.
- **Ispeziona:** collega input, trasformazioni, ricevute degli effetti ed evidenze di accettazione. Separa fallimento noto, osservazione obsoleta ed effetto non confermato. Offri solo azioni di ripristino valide per quello stato e per l'autorità del chiamante.

Esegui il debug con input registrati e fixture isolate. Una vista di replay riproduce le osservazioni; non ripete le scritture in produzione. Effettuare un fork da un checkpoint crea una nuova esecuzione con una nuova ammissione. Riutilizzare evidenze precedenti richiede lo stesso artefatto, l'ambiente pertinente e le identità del verificatore. I dati di produzione usati per un test mantengono le proprie restrizioni di accesso.

Le bozze collaborative usano revisioni, rilevamento dei conflitti e merge semantico. Un agente e una persona non possono sovrascriversi silenziosamente le modifiche a vicenda. Modificare una definizione in esecuzione crea una nuova revisione; la migrazione di un'esecuzione sospesa è un'operazione separata soggetta a verifica di compatibilità. La vista mobile mostra lo stesso stato e può rispondere alle decisioni autorizzate senza esporre un canvas desktop in miniatura.

## Gli agenti seguono lo stesso percorso vincolato {#agents}

L'[harness per agenti](./agent-harness.md) fornisce criteri di attività protetti, verifica indipendente, strumenti con ambito delimitato e riparazione vincolata. Un modello propone una patch tipizzata o un piano. Non può contrassegnare come accettata la propria esecuzione, ampliare una concessione, modificare l'oracolo o trasformare l'output non attendibile di un connettore in una nuova istruzione.

Genera il contesto a partire dagli schemi correnti, dai fatti rilevanti del progetto e dai fallimenti osservati. Ogni operazione restituisce uno stato strutturato e motivazioni azionabili. Un modello più piccolo può risolvere passaggi verificati più circoscritti e riutilizzare sottoflussi accettati; la complessità viene gestita tramite scomposizione e verifica esplicite. I limiti di capacità rimangono visibili: i tentativi non riusciti si arrestano o effettuano un'escalation entro un budget approvato, senza mai fabbricare un falso successo. Valuta questo comportamento su attività tenute da parte (held-out) sia con modelli deboli sia con modelli forti, includendo le false accettazioni e il costo totale.

## Accettazione prima dei confronti {#acceptance}

Ogni scenario deve essere eseguito attraverso i normali contratti della CLI e della Console. Aggiungi un punto di ingresso per agenti dove applicabile, quindi confronta i piani canonici, gli effetti e le ricevute risultanti. Esegui l'iniezione dei guasti contro ricevitori di test reali.

| Scenario | Risultato richiesto |
| --- | --- |
| Un webhook duplicato avvia un processo di fatturazione | Un solo effetto di business ammesso; i nuovi tentativi preservano l'identità; una conferma persa viene riconciliata |
| Una decisione umana rimane in attesa attraverso un riavvio | Nessun worker trattenuto; la stessa decisione riprende una sola volta; un'approvazione obsoleta viene rifiutata |
| Un worker termina in modo anomalo dopo una mutazione esterna | Nessun duplicato alla cieca; una ricevuta del ricevitore attesta il successo oppure l'esecuzione rimane non confermata |
| Una sorgente di sensori veloce incontra un sink lento | Memoria limitata, ordinamento dichiarato e comportamento in sovraccarico visibile; nessuna perdita nascosta |
| Dieci progetti effettuano un rilascio in concorrenza | Correttezza per risorsa; un progetto bloccato non serializza gli altri |
| Una modifica visuale e una modifica TypeScript descrivono lo stesso flusso | Identità di esecuzione canonica e risultati identici, con diff semantici stabili |
| Un connettore o un documento contiene istruzioni ostili | Nessuna escalation, esportazione di segreti o mutazione dell'oracolo attraverso il percorso dell'agente |
| Un modello piccolo ripara un'applicazione sconosciuta | I criteri funzionali e di ripristino indipendenti vengono superati entro il budget, oppure l'attività segnala onestamente il fallimento |
| Una flotta privata è disconnessa dai servizi pubblici | Le operazioni installate compatibili offline proseguono; nessuna richiesta nascosta di telemetria, registry o fallback del modello |
| Un backup viene ripristinato dopo un'operazione parziale | Gli effetti in sospeso e la deduplicazione rimangono significativi; il ripristino non riesegue lavoro esterno già confermato |

Esegui benchmark dichiarando hardware, versioni, edizioni, payload, concorrenza, impostazioni di durabilità e stato a freddo/a caldo. Riporta latenza end-to-end, p95/p99, throughput, utilizzo delle risorse, tempo di ripristino, tasso di fallimento e azioni dell'operatore. Gli studi con gli utenti devono includere la scoperta di un errore e il ripristino, non solo il collegamento di un flusso riuscito. Misura il completamento tramite sola tastiera e le decisioni da mobile. Pubblica i limiti e le fixture riproducibili insieme a qualsiasi confronto.

## Rilascio senza una seconda piattaforma {#delivery}

1. Specifica e testa i contratti canonici di grafo, valori ed effetti in Xec; mantieni esplicito l'attuale comportamento della pipeline attendibile finché il suo sostituto non supera i test.
2. Aggiungi ammissione durevole, ricevute, attese e riconciliazione ai servizi operativi esistenti di Omnitron. Dimostra un effetto esterno reale attraverso un riavvio.
3. Costruisci gli strumenti di authoring e ispezione di Prism sopra questi contratti. Distribuisci lo stesso percorso verticale attraverso CLI, Console e un adattatore per agenti con restrizioni.
4. Aggiungi connettori e capacità di elaborazione degli eventi tramite test di contratto, quindi qualifica il posizionamento, la federazione e le operazioni specifiche per dispositivo.

Il primo flusso di riferimento dovrebbe esercitare il nostro stesso percorso di rilascio: una modifica ai sorgenti produce un artefatto qualificato, una decisione con ambito delimitato autorizza la promozione, la normale operazione Omnitron lo distribuisce, le ricevute verificano la destinazione e una transizione fallita utilizza il ripristino dichiarato. Un secondo progetto indipendente deve avanzare mentre il primo resta in attesa. Questo mette alla prova la piattaforma sul problema che è destinata a risolvere, anziché su un ennesimo motore puramente dimostrativo.

Un nucleo stabile dovrebbe rendere le nuove capacità economiche da esprimere e difficili da usare in modo improprio. Nuovi protocolli, minacce e carichi di lavoro richiederanno comunque ulteriore sviluppo. Il progetto protegge quindi invarianti chiare e confini di estensione versionati; non pretende che un elenco finito di funzionalità possa essere completo per sempre.
