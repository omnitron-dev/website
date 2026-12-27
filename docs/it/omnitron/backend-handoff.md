---
id: "it/omnitron/backend-handoff"
slug: "/it/docs/omnitron/backend-handoff"
title: "Sostituzione del backend"
description: "Sostituire un control plane mentre un owner residente mantiene i processi delle applicazioni."
locale: "it"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "729a057e8c859993"
---

# Sostituzione del backend {#backend-replacement}

L'esecuzione residente separa il backend dal processo che detiene le applicazioni. `omnitron backend upgrade` sostituisce il backend mentre l'owner residente mantiene i PID delle applicazioni, i pool, le route della topologia locale, i watcher e l'acquisizione dei log su disco. Le richieste della CLI e della Console vengono messe in pausa durante la sostituzione e si riconnettono successivamente; non si tratta di una disponibilità ininterrotta del control plane.

L'esecuzione residente è opt-in su POSIX. Supporta il funzionamento non gestito (unmanaged) e servizi del sistema operativo separati per l'execution owner e il backend guardian. Un layout legacy a servizio singolo viene rifiutato: il distacco di un processo figlio non stabilisce una proprietà indipendente del servizio. La sostituzione dell'owner o del suo runtime Node richiede comunque una finestra di manutenzione delle applicazioni.

Per un'introduzione visiva alla terminologia relativa a owner, guardian, topologia
dei nodi e Console, inizia con [la guida all'architettura](./architecture.md).

## Scegliere il meccanismo di aggiornamento {#choose-the-update-mechanism}

| Scopo | Punto di ingresso | Confine |
| --- | --- | --- |
| Aggiornare la supervisione locale, la Console e gli stack registrati | `runtime update prepare` / `apply` | Esamina il piano locale completo e può riavviare le applicazioni elencate; vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates). |
| Sostituire il backend residente locale | `backend upgrade <sealed-dist>` tramite il proprio supervisore locale | Mantiene l'owner e i processi delle applicazioni. Il fleet non può aggiornare il proprio controller iniziatore. |
| Sostituire backend gestiti remoti | `fleet rollout` oppure nella Console **Nodes → Managed backend updates** | Utilizza build sigillate e una singola ricevuta condivisa e durevole tra CLI e Console. |
| Eseguire il bootstrap di un guardian indipendente precedente | `backend guardian prepare` nativo e `apply` sottoposto a revisione | Una finestra separata e qualificata prima di utilizzare `kernelHandoff@1`. Mantiene il backend selezionato e l'owner. |
| Sostituire il bundle del workspace di un host accoppiato | `fleet upgrade` oppure nella Console **Advanced · workspace source bundle upgrades** | Utilizza il contratto legacy host/app e può riavviare le applicazioni. Gli host supervisionati in modo indipendente richiedono il percorso per backend gestiti. |

La prima transizione da un demone accoppiato a un owner indipendente richiede
comunque una finestra di manutenzione delle applicazioni. Né un piano fleet né un
aggiornamento del guardian trasferiscono la proprietà delle applicazioni a un
nuovo processo owner.

Per un aggiornamento del runtime locale, lo stato di salute di ciascuna applicazione
registrato da `prepare` rimane la soglia minima di accettazione fino ad `apply` e
all'accettazione finale. Un nuovo controllo che rilevi uno stato di salute peggiore
rifiuta l'aggiornamento prima dell'ammissione o di modifiche ai processi e lascia
intatto il piano sottoposto a revisione. Uno stato di salute migliore da solo non
modifica il digest della revisione. I controlli su generazione, configurazione,
ruoli del runtime e infrastruttura continuano ad applicarsi; una rotazione di worker
può comunque invalidare la generazione o l'inventario sottoposti a revisione.

L'accettazione finale copre tutti i ruoli, la prontezza (readiness) delle applicazioni,
i watch sui sorgenti, gli avvii mantenuti (retained launches), la Console e
l'infrastruttura nativa sotto un'unica scadenza di osservazione. Una prontezza
transitoria all'avvio differisce da una proprietà in conflitto e da un risultato
sconosciuto. Un'osservazione scaduta (timed-out) o persa preserva la ricevuta non
confermata; usa `runtime update reconcile <digest>` per accettare un candidato
in servizio osservato completamente senza un altro riavvio. Vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates)
per la decisione di ripristino e i comandi.

L'installazione del servizio nativo restituisce il controllo prima che l'RPC del
backend sia pronto. Durante l'osservazione dell'avvio sottoposta a revisione,
`status` in JSON segnala `DAEMON_UNAVAILABLE` e un'assenza strutturata (`stopped`,
`stale`, `silent` o `unknown`). I primi tre stati rimangono in sospeso entro la
scadenza condivisa; errori di trasporto sconosciuti e identità in conflitto
interrompono l'accettazione. Un RPC mancante non viene mai trattato come un successo
né come autorizzazione ad avviare un altro owner.

Sull'attuale `main`, l'avvio a freddo (cold startup) detiene la creazione della
Console tramite lo stesso servizio di ciclo di vita utilizzato dai comandi CLI
espliciti. Il piano sottoposto a revisione seleziona la Console di destinazione per
un aggiornamento e la Console precedente esatta per il ripristino, anche quando il
backend temporaneo di ripristino ha un'altra versione. Una Console precedentemente
disabilitata rimane disabilitata. L'aggiornamento del runtime osserva questo
risultato invece di avviare un `webapp start` concorrente. I passaggi di consegne
a caldo (warm handoff) del backend mantengono la Console in servizio. Quando il
ripristino necessita di asset della Console provenienti da una release diversa, il
cold starter deve annunciare `coldConsoleProtocol: 1`. Il ripristino verifica tale
capacità e l'artefatto della Console mantenuto prima di arrestare il candidato;
uno starter più vecchio non supportato lascia la ricevuta e i processi disponibili
per l'ispezione.

Il ripristino deve funzionare anche quando il backend non è mai diventato pronto.
`xec update local-stage` compila e installa una CLI di riparazione sigillata senza
selezionarla né richiedere un backend in servizio. Questa CLI può ripristinare una
ricevuta precedente esatta senza attivare il proprio runtime. Su macOS, un percorso
di ripristino ristretto verifica in modo indipendente un owner candidato vuoto,
inattivo e non reclamato, il suo guardian, l'artefatto selezionato e le evidenze
dei processi nativi. Registra tale owner in fase di ritiro prima di arrestarne i
servizi, quindi utilizza il ripristino del piano originale. Un backend attivo,
un'applicazione, un worker, un'operazione in sospeso o un'identità di processo
sconosciuta rifiutano questo percorso. La ricevuta non viene mai modificata
manualmente e i normali controlli di ripristino del backend in servizio rimangono
attivi.

L'ammissione del backup per l'aggiornamento locale segue la ricevuta nativa
durevole attraverso la sostituzione e il ripristino del backend. Le pianificazioni
riprendono dopo che una ricevuta terminale è stata persistita, senza una notifica
di rilascio separata. Le operazioni di backup sconosciute mantengono le proprie
rivendicazioni sulle risorse; un aggiornamento del runtime concluso non le risolve.

Verifica che lo strumento di aggiornamento in esecuzione implementi questo contratto
e ispeziona i ruoli di runtime osservati in modo indipendente;
la sola preparazione o installazione di un artefatto non lo attiva.

## Compatibilità dell'owner {#owner-compatibility}

Un envelope RPC compatibile non implica un comportamento compatibile del ciclo di
vita. Un backend sigillato dichiara i contratti dell'owner che richiede; l'owner
annuncia i contratti che implementa. L'attuale contratto `stackControl@1` include
l'intento durevole dello stack, le barriere di ammissione (admission fences) e la
terminazione confermata dei processi. L'ammissione di arresto e avvio dello stack
copre lo stesso prefisso completo dello stack, incluse le applicazioni mantenute
con nomi nidificati legacy. Watch e ripristino non possono riavviare una tale
applicazione mentre il suo stack padre è isolato da un fence.

Il contratto opzionale `executionScopes@1` dell'owner riutilizza quel meccanismo
durevole per `{ project, stack, application? }`. Le operazioni private Netron
`inspectExecution`, `stopExecution` ed `enableExecution` vincolano l'arresto di
un'applicazione alla sua generazione di avvio e alla revisione dello stack padre.
Un fence figlio sopravvive a un riavvio dell'owner; l'abilitazione del padre non
può rimuoverlo. La ripresa del figlio richiede la sua revisione dell'intento
osservata. Il ripristino dello stack installato rifiuta un figlio isolato
separatamente da un fence prima di avviare qualsiasi processo. Gli owner più vecchi
vengono rifiutati prima che avvengano modifiche RPC o dello stato di ripristino.

Questo contratto è una primitiva dell'owner. L'operazione pubblica denominata
`stop` controlla ancora l'esecuzione corrente senza effettuare il commit di questo
fence durevole sul figlio; non deve essere utilizzata per promettere l'esclusione
dopo il ripristino all'avvio. Non esiste inoltre alcun selettore nella Console o
nella CLI per commutare una singola applicazione tra il suo working tree e una
release. La sua attivazione richiede una transizione dell'owner, indipendentemente
da un aggiornamento del backend. Prima di effettuare il downgrade dell'owner,
riconcilia esplicitamente i fence figli: un owner legacy non li comprende.

Il contratto opzionale `stoppedStackReconciliation@1` consente a un avvio esplicito
dello stack locale di riconciliare il grafo completo delle applicazioni di uno
stack arrestato, sia che la sua sorgente sia una release selezionata sia che si
tratti della configurazione di sviluppo registrata. L'owner convalida la revisione
corrente del padre, ogni generazione mantenuta e l'assenza di handle di processi
attivi. Revoca i watch sui sorgenti obsoleti e ritira solo le registrazioni assenti
dal grafo selezionato. I log, gli archivi delle release, l'infrastruttura e gli
altri stack rimangono intatti. L'arresto e la riconciliazione condividono un unico
confine di esecuzione in corso; un avvio parallelo non può riaprire lo stack.

Il controller effettua il commit della sua selezione di release SQLite esistente
dietro il fence durevole di arresto. Una scrittura fallita, una risposta persa o un
errore del watcher lasciano lo stack isolato da un fence per l'ispezione e un
nuovo tentativo esplicito o rollback. Il boot/ripristino automatico non ritira mai
le registrazioni mantenute. Questo contratto è opzionale per il passaggio di
consegne del backend; gli owner più vecchi continuano a supportare l'appartenenza
invariata allo stack e rifiutano una modifica del grafo prima che il controller
cambi la selezione. L'aggiornamento dell'owner stesso necessita comunque di una
finestra di manutenzione delle applicazioni. Vedi
[modificare le applicazioni di uno stack locale](./releases.md#changing-a-local-stacks-applications).

Esegui la **CLI del candidato** con `backend upgrade <sealed-dist> --check` prima
di pianificare l'attivazione. Convalida l'identità e i contratti dell'owner
dell'istanza selezionata prima di delegare a un guardian o drenare il backend.
Il controllo viene eseguito nuovamente prima di preparare un passaggio di consegne
e il candidato verifica in modo indipendente il proprio owner prima di acquisire
il controllo. Un owner più vecchio privo di dichiarazione delle capacità non può
soddisfare un nuovo requisito. Anche una mancata corrispondenza di versione viene
rifiutata; un numero di versione maggiore non è presunto retrocompatibile.

`backend status --json` espone `execution.ownerCapabilities`. Un campo assente
significa che il backend non segnala questi contratti; un oggetto vuoto significa
che il suo owner non ne ha annunciato nessuno. `handoffSupported: true` descrive
il meccanismo di trasferimento, non la compatibilità con ogni backend futuro. Se
un contratto richiesto è assente, mantieni in esecuzione il backend corrente e
prepara una transizione controllata dell'owner con inventario delle applicazioni,
budget di prontezza e rollback. Non aggirare mai il rifiuto sostituendo i file
attivi o modificando una capacità annunciata.

Il preflight del candidato ha una scadenza di 30 secondi. I guasti conservano un
codice strutturato `BACKEND_PREFLIGHT_*` con l'hash del runtime, il PID del figlio,
il tempo trascorso, l'ultima fase di caricamento segnalata, lo stato di uscita e
uno stderr limitato. Il JSON della CLI mantiene gli stessi dettagli di errore
trasportati su Netron. Un messaggio di avanzamento del caricamento è solo
diagnostico: l'ammissione richiede comunque una risposta di protocollo riuscita.
Un timeout con fase `not-reported` significa che non è stato ricevuto alcun
avanzamento valido; non stabilisce una causa particolare né giustifica
l'attivazione del candidato.

Un aggiornamento a caldo (warm update) richiede `backendHandoffReviewProtocol: 1`
sul backend in servizio e sul suo guardian. `--check --json` restituisce
un'ammissione di sola lettura contenente l'identità del controller, il digest
effettivo della configurazione e i tentativi esatti di backup. Può ispezionare un
backup noto di propria proprietà mentre il ripristino è `pending`; non pubblica un
certificato di pronto, non annulla il lavoro né autorizza il ritiro. Esiti
sconosciuti, ripristini e operazioni estranee bloccano comunque la revisione.

Un `backend upgrade` autonomo è un'operazione immediata: ottiene una nuova
ammissione in quell'invocazione. Un `--check` separato è un'ispezione, non
un'approvazione salvata. I piani fleet e local-sync mantengono la propria
ammissione sottoposta a revisione tra le chiamate.

L'applicazione dell'ammissione utilizza i controlli di revisione compare-and-set
del journal delle operazioni di backup. Un tentativo completato e sottoposto a
revisione viene osservato senza riesecuzione (replay). Un nuovo tentativo o una
revisione attiva modificata richiedono un nuovo piano. Dopo il drain, il
controller congela il proprio checkpoint e confronta il registry, le definizioni
effettive, le dichiarazioni di infrastruttura risolte e gli ID nativi, l'ambiente
di esecuzione, il grant dell'owner e l'inventario delle applicazioni con la revisione.
Il candidato verifica l'infrastruttura nativa rispetto a quello stesso checkpoint
congelato prima del ritiro. Una conferma di preparazione (prepare acknowledgement)
persa non viene ritentata: ispeziona il ticket e il checkpoint originali prima di
continuare.

## Prima transizione {#first-transition}

Esegui `omnitron backend status --json` prima di pianificare un aggiornamento. `mode: coupled` indica che il backend possiede direttamente i propri worker. Quei fork e thread attivi non possono essere trasferiti a un altro processo padre senza modificarne il ciclo di vita. **La prima transizione richiede un riavvio controllato dell'applicazione.** Il comando di aggiornamento rifiuta un demone legacy prima di eseguire il drain o arrestare qualsiasi componente.

Durante una finestra di manutenzione approvata, preserva la configurazione attuale, le registrazioni dei progetti, l'inventario in esecuzione e la build precedente. Unisci quanto segue nella configurazione del demone esistente; non sostituirne le impostazioni di autenticazione o di accesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

La directory deve appartenere all'utente del demone, avere i permessi `0700` ed essere sufficientemente breve per i percorsi dei socket Unix (il socket generato più lungo deve rientrare in 100 byte). Checkpoint e socket usano i permessi `0600`. La configurazione deve essere serializzabile; gli hook eseguibili appartengono ai moduli di bootstrap dell'applicazione.

Avvia da un artefatto di backend sigillato e verifica la salute dell'applicazione, la readiness, i PID figli, l'appartenenza ai pool e l'integrità dei runtime registrati. I worker di bootstrap dell'applicazione utilizzano l'adattatore Omnitron e l'istanza Titan installati dall'applicazione stessa, preservando l'identità DI indipendentemente dall'albero delle dipendenze del backend. Un adattatore incompatibile o mancante viene rifiutato con un errore esplicito.

## Build e sigillatura {#build-and-seal}

Esegui la build e i test in un checkout separato o in una directory di staging. Non ricostruire mai le dipendenze sotto un'applicazione attiva. L'albero dei sorgenti deve essere pulito e il backend deve contenere un file `BUILD.json` valido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Il freezer copia la chiusura delle dipendenze di runtime installate e l'eseguibile Node corrente in un nuovo albero di directory di proprietà dell'account dell'istanza, riscrive i collegamenti ai pacchetti all'interno dell'artefatto e registra gli hash dei file in `RUNTIME.json`. Non esegue script di installazione, aggiornamenti di pacchetti né operazioni di rete. Gli argomenti opzionali `package=compiled-package-directory` selezionano pacchetti del workspace compilati esplicitamente; le loro versioni devono corrispondere al grafo installato. Conserva l'artefatto sigillato corrente per il rollback. Se il pacchetto include Console, il relativo output completo deve essere presente in `webapp/dist/index.html`; una directory `webapp` parziale viene rifiutata. I pacchetti headless omettono questa directory. Includi il frontend prima della sigillatura anziché modificare un artefatto già installato.

Usa l'eseguibile Node e la CLI dell'artefatto quando avvii tale release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Installazione permanente e avvio a freddo {#permanent-installation-and-cold-start}

`backend upgrade` installa sia il candidato che il rollback nello store permanente dell'istanza prima di eseguire il drain del backend. Ogni directory è indirizzata tramite il proprio SHA-256 completo sotto `$OMNITRON_HOME/runtime/releases/`. La copia non sposta né riscrive mai una release in esecuzione. L'eseguibile Node, il backend e la chiusura delle dipendenze copiati vengono rivalidati prima della pubblicazione e dell'esecuzione; una directory esistente con contenuti diversi viene rifiutata.

Il selettore di avvio viene memorizzato in modo transazionale in `runtime/state.db`, utilizzando lo store di stato del demone esistente con durabilità SQLite completa. Registra la release corrente, la release precedente, la revisione del selettore e una release del launcher fissata separatamente. Un lease di installazione esclusivo impedisce l'esecuzione simultanea di più processi di aggiornamento o selettori; il lease di un installer terminato in modo anomalo può essere recuperato. L'avvio a freddo condivide tale lease fino al completamento dell'inizializzazione del demone, eliminando la race condition tra la selezione della versione e il file PID.

Dopo il primo aggiornamento riuscito, usa il punto di ingresso stabile:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Per un `OMNITRON_HOME` diverso, il launcher risiede nella directory `runtime/bin` di quell'istanza e conserva il percorso dell'istanza. Segue la release selezionata e utilizza il Node proprio di quella release. Anche i normali percorsi di avvio in background (detached) e in primo piano (foreground) rispettano il selettore. Un artefatto selezionato mancante, modificato o incompatibile genera un errore, mai un fallback implicito a un checkout dei sorgenti.

L'avvio in foreground rilascia il lease di installazione dopo l'inizializzazione mantenendo in esecuzione il processo del demone. Un launcher che inoltra l'esecuzione al runtime selezionato attende quel processo e ne preserva il codice di uscita. La qualificazione della CLI nativa copre l'avvio detached, l'avvio in foreground installato e l'inoltro da un altro runtime, inclusi lo shutdown tramite RPC e un'invocazione ripetuta verso un demone già in esecuzione.

Per preparare un'installazione mentre il backend e l'execution owner sono arrestati:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` esegue solo la copia e la verifica. `select` rifiuta un backend o un owner in esecuzione, un'attivazione incompleta e una transizione di migrazione incompatibile. Usa `upgrade` per un'installazione residente attiva. La selezione di una release non riesegue un vecchio checkpoint di handoff: un normale avvio a freddo legge il registro dei progetti e la configurazione correnti. Un owner attivo con applicazioni esistenti richiede comunque un ripristino validato anziché la riconciliazione all'avvio.

L'intento di attivazione viene reso durevole prima del ritiro del processo precedente; il selettore esegue il commit solo dopo i controlli sulla readiness pubblica e sull'identità delle applicazioni. Se il coordinatore si arresta o la pubblicazione fallisce, l'attivazione incompleta blocca l'avvio a freddo. `backend recover` può verificare e confermare un successore già pronto senza avviare un secondo controller; in caso contrario, ripristina il rollback verificato dopo aver dimostrato l'assenza del backend e l'invarianza dell'inventario dell'owner. Durante questo stato, la diagnostica amministrativa e il ripristino rimangono accessibili tramite il launcher stabile. Dopo un'attivazione riuscita, la release di gestione convalidata diventa il bootstrap di ripristino; un candidato fallito non può sostituirla. Un successivo rollback legacy conserva tale release di gestione compatibile.

`execution/active-backend.json` rimane una ricevuta diagnostica. Il database di installazione è il selettore di avvio. Non è prevista alcuna eliminazione automatica delle release: conserva le release selezionata, di rollback e del launcher, oltre a ogni artefatto ancora utilizzato da un owner o da un'applicazione. In particolare, l'installazione di un backend permanente non sposta un owner già in esecuzione dal suo artefatto originale.

## Sostituzione del backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida sia l'artefatto candidato che quello di rollback senza effettuare il drain delle richieste. L'attivazione ripete la validazione prima del ritiro del processo precedente. I file di migrazione del database modificati vengono rifiutati per impostazione predefinita. Un'espansione compatibile dello schema master richiede il piano separato ed esatto descritto di seguito. Una sostituzione ispeziona inoltre il journal delle migrazioni esistente tramite il runner condiviso Kysera di Omnitron prima di aprire l'ingresso pubblico. Migrazioni in sospeso, modificate o sconosciute non approvate impediscono la readiness; questo controllo non crea mai storico né applica migrazioni. I record legacy privi di checksum rimangono esplicitamente non verificati da `omnitron migrate verify --daemon`. L'applicazione separata di una migrazione non aggira il controllo di compatibilità dell'artefatto.

La sostituzione procede attraverso queste fasi:

1. Rifiuta sessioni SSH attive, trasferimenti di file, pipeline e build di release. Esegue il drain fino al completamento delle risposte per le chiamate RPC ammesse, le operazioni sulle proprietà, i task Netron e la riconciliazione dell'infrastruttura.
2. Verifica e installa gli artefatti candidato e di rollback; valida l'identità e le specifiche dei container nativi. Acquisisce la titolarità dei progetti, il backoff dei tentativi, la configurazione di monitoraggio e le identità delle applicazioni in un checkpoint privato.
3. Sospende il polling delle metriche e la valutazione degli avvisi. Completa la raccolta di eventuali campioni richiesti ai processi figli e persiste il batch accettato. Attende che il lavoro di alerting già in corso si stabilizzi. Una volta completati con successo questi passaggi, registra la nuova concessione del controller prima di consentirne la prima mutazione. L'owner verifica l'epoca su scritture e conferme.
4. Ritira esclusivamente i servizi di backend. L'owner continua a mantenere in esecuzione le applicazioni e a catturarne i log.
5. Avvia il candidato e adotta l'infrastruttura esistente. Apre l'RPC pubblico e riprende il polling delle metriche non appena il candidato è pronto.
6. Verifica la readiness pubblica, l'identità dell'owner, l'epoca, i PID delle applicazioni, gli orari di avvio e i conteggi dei riavvii. Solo allora completa il ritiro.

**Se l'handoff va in timeout prima del ritiro.** Il backend attivo riprende il polling.
Controlla `omnitron --json backend installation` per verificare un'eventuale attivazione incompleta e
`omnitron --json status` per le generazioni dell'owner e delle applicazioni.
`omnitron --json metrics` mostra l'ultima scrittura eseguita, i campioni in coda e
il conteggio di quelli scartati in questo processo.

Un backend attivo compilato a partire da `0f4b697b` o da un suo discendente segnala cosa stava
attendendo allo scadere del limite di 30 secondi. Ad esempio, `child metric sampling` identifica una
raccolta ancora in sospeso, `metric storage flush` identifica la persistenza e
`writing the firing delivery receipt` identifica una scrittura su database dopo l'invio di un
avviso. `pendingSamples` e `writing` mostrano la coda delle metriche in quell'istante.
La persistenza delle metriche può terminare mentre una notifica è ancora in fase di consegna.
Le build precedenti segnalavano un unico timeout delle metriche per tutte queste attese.

Un pool può sostituire un worker dopo l'handoff secondo la propria normale politica di riciclo. Confronta prima l'inventario acquisito al momento del trasferimento. Per una modifica successiva del PID, abbina l'ID del worker nel log dell'owner al relativo motivo di riciclo (ad esempio, `max_lifetime`) e al suo codice di uscita.

Un candidato fallito viene arrestato e l'artefatto precedente viene avviato sotto una nuova epoca. Il rollback non riutilizza una vecchia concessione. L'impossibilità di dimostrare la conservazione dell'identità o dell'inventario interrompe il ripristino automatico anziché tentare di indovinare quali processi terminare o rilanciare.

Un servizio fallito prima di creare un container può trasferire il proprio stato di errore quando l'ispezione nativa di Docker conferma che il container è assente. Il checkpoint associa tale assenza separatamente dal servizio desiderato e dal relativo errore; il candidato la verifica nuovamente e preserva lo stato di fallimento. Un demone Docker non raggiungibile non costituisce una prova di assenza. Un container precedentemente osservato che risulta mancante, un'identità o specifica del container modificata oppure un checkpoint legacy privo di tale prova continuano a impedire il trasferimento. L'handoff non ripara l'infrastruttura né rende sano un servizio fallito.

### Verifica di una ricevuta di mount precedente {#historical-mounts}

Alcuni backend meno recenti registravano i mount nell'ordine restituito da Docker.
Durante l'handoff, il candidato controlla una sola volta ciascun container mantenuto. Se il
confronto canonico differisce, il candidato può confrontare la ricevuta
precedente completa con le stesse osservazioni nel loro ordine originale.
Non può mescolare formati di confronto tra servizi diversi né tentare ordinamenti alternativi.

Dopo una corrispondenza, il monitor utilizza i confronti canonici. Mantiene l'approvazione
originale per il ripristino e ricontrolla le risorse al rientro. Se le prove
richieste mancano, l'handoff si arresta. Un file gateway modificato richiede un
[aggiornamento di configurazione revisionato](./releases.md#prepare-gateway) separato. Un container
in esecuzione da solo non può dimostrare quale configurazione abbiano caricato i suoi worker.

## Ripristino dopo un crash del backend {#recovery-after-a-backend-crash}

Un backend residente sigillato mantiene un journal di ripristino privato accanto al socket dell'owner, in `execution/recovery.db`. Riutilizza lo store SQLite del demone con `synchronous=FULL`. Prima di modificare la contabilità della titolarità, invalida in modo durevole il certificato precedente; una scrittura non riuscita rifiuta la mutazione. L'ultimo snapshot rimane disponibile privatamente per la diagnosi, ma non viene mai accettato come certificato di ripristino corrente.

Ogni cinque secondi, un backend in stato di quiete legge la contabilità di owner, registro dei progetti e infrastruttura senza svuotare l'ingress, effettuare il provisioning di container o mettere in pausa le applicazioni. Pubblica esclusivamente una generazione stabile priva di mutazioni di esecuzione o operazioni di ciclo di vita non concluse. Sessioni SSH attive, trasferimenti, pipeline e build impediscono la certificazione. Gli snapshot invariati non vengono riscritti. `execution.recovery` segnala `pending`, `ready` o `unavailable` insieme al motivo; un'operazione in sospeso non costituisce un guasto dello stato di salute dell'applicazione.

Esegui `omnitron backend recover` senza un checkpoint per ripristinare un backend andato in crash a partire dal suo certificato corrente. Il comando rifiuta un controller attivo, un'attivazione non conclusa, un artefatto selezionato non verificato o diverso, un registro dei progetti modificato esternamente, un grant owner/controller cambiato o qualsiasi differenza nell'inventario delle applicazioni registrato. L'adozione dell'infrastruttura verifica le specifiche effettive dei container prima della disponibilità pubblica. Il ripristino ottiene un nuovo grant con fencing e utilizza lo stesso percorso di sostituzione convalidato di un aggiornamento pianificato; non riesegue mai l'avvio delle applicazioni né le migrazioni.

Un crash durante una mutazione può lasciare il ripristino non certificato. Anche una modifica all'inventario dei processi, incluso il riavvio di un'applicazione dopo il certificato, richiede una riconciliazione anziché un'adozione automatica. Utilizza il motivo segnalato e il journal privato per indagare; non arrestare un owner attivo per far superare il controllo. Se il ripristino stesso viene interrotto dopo aver preparato il proprio grant, l'installazione di runtime registra il checkpoint di handoff esplicito per `omnitron backend recover /absolute/private/handoff-ID.json`.

Il journal non installa di per sé un supervisore del sistema operativo né garantisce il ripristino in caso di guasto dell'owner o dell'host. La modalità non gestita richiede comunque che un operatore o un controller esterno invochi il ripristino dopo aver accertato che il backend non è più attivo.

## Supervisione indipendente del sistema operativo {#independent-os-supervision}

Con `executionHost.enabled`, `omnitron service install --prepare` scrive un piano revisionabile in `runtime/supervision-plan` senza arrestare i processi né caricare servizi di sistema operativo. Il piano contiene la configurazione privata del runtime ed entrambe le definizioni dei servizi. Per un backend attivo, la preparazione richiede il suo certificato di ripristino corrente e acquisisce l'ambiente da quel processo. Attende fino a 15 secondi per un certificato in sospeso, rilasciando il lease di installazione tra un tentativo e l'altro in modo che il publisher possa avanzare. Ogni tentativo ripete i controlli di ammissione; il certificato deve corrispondere sia al PID del backend corrente sia al runtime selezionato. Un'attesa scaduta segnala il rifiuto concreto e non pubblica alcun piano parziale. Questa attesa non arresta mai i processi né aggira la validazione del ripristino. L'installazione mantiene l'ambiente preparato durante la pausa invece di sostituirlo con i valori della shell che esegue l'installazione. Un owner attivo non gestito non può cambiare sul posto la titolarità del servizio di sistema operativo: completa uno spegnimento iniziale controllato prima di `omnitron service install`. L'installazione rifiuta un backend o un owner in esecuzione invece di arrestarli implicitamente.

Il piano predefinito fissa entrambi i ruoli al runtime selezionato. Per preparare un owner installato diverso, usa `omnitron service install --prepare --owner-runtime <sha256>`. Il verificatore ordinario degli artefatti controlla i byte sigillati, la compatibilità nativa e le capacità di esecuzione rispetto al backend selezionato. Il piano registra entrambi gli hash e genera ciascun ruolo dal proprio eseguibile; l'installazione richiede gli stessi hash per l'owner e il backend selezionato, nonché lo stesso ambito di servizio. Ciò consente una combinazione di ripristino qualificata esplicitamente senza modificare i file di servizio generati. Non stabilisce la compatibilità dell'applicazione o dello schema dei dati: qualificali separatamente, incluse eventuali limitazioni del monitoraggio dei sorgenti.

Dopo aver arrestato l'istanza, ripeti `omnitron service install --prepare` per esaminare un owner installato diverso o un backend appena selezionato. La preparazione valida la struttura del piano salvato, l'istanza, la directory di esecuzione, l'ambito del servizio e le identità native dei ruoli. Copia esattamente l'ambiente privato salvato, inclusi i segreti, anche quando la shell di preparazione non dispone delle variabili corrispondenti. Un record salvato non valido viene rifiutato; la preparazione non lo sostituisce con i valori predefiniti della shell. Esamina il nuovo piano prima dell'installazione. L'installazione continua a rifiutare le selezioni modificate di owner o backend finché una preparazione esplicita non avrà registrato tali associazioni.

La preparazione e l'installazione condividono il lock operativo del runtime. L'installazione richiede inoltre che i job launchd siano scaricati, oppure che le unit systemd siano inattive senza job in coda, e ricontrolla le evidenze dei processi prima di scrivere i file attivi. Risultati sconosciuti dalle interrogazioni del sistema operativo comportano il rifiuto dell'installazione. Per una finestra pianificata dell'owner, richiedi innanzitutto un certificato di ripristino pronto, un guardian pronto senza operazioni in sospeso e una selezione di runtime stabilizzata; un certificato può diventare pronto prima che un passaggio di consegne sia terminato.

Per una finestra di manutenzione dell'owner, esamina e arresta ciascuno stack applicativo con `stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi esegui la stessa modalità con il relativo digest di revisione. Ciò mantiene database, cache, altri container dello stack, titolarità e release selezionate, disabilitando al contempo in modo durevole la ripresa dell'applicazione e bloccando gli avvii di watcher e ripristino. Conferma l'uscita dei processi e ogni ricevuta per nodo prima di arrestare i servizi nativi dell'owner. Non sostituire questa operazione con un arresto completo dello stack quando il piano richiede che l'infrastruttura resti disponibile. I soli container mantenuti non dimostrano la sicurezza del ripristino dell'applicazione o dello schema dei dati; qualifica separatamente le release esatte e il ripristino di dominio. Dopo aver verificato il nuovo owner, avvia esplicitamente le release esaminate e controllane lo stato di salute. Un riavvio del backend o dell'owner non deve annullare silenziosamente l'arresto di manutenzione.

L'owner viene eseguito in `dev.omnitron.owner` su macOS o in `omnitron-owner.service` su Linux. Il servizio demone esistente esegue un guardian, che detiene tutte le generazioni del backend. Utilizza le stesse funzioni di sostituzione e ripristino certificato della CLI. Gli aggiornamenti e i ripristini da CLI delegano attraverso il suo socket Unix privato, quindi un successore avviato da shell non può sfuggire alla supervisione del sistema operativo. L'identità di controllo privata del backend selezionato determina la home della sua istanza prima della ricerca del supervisore; un socket pubblico personalizzato non viene mai reindirizzato all'istanza predefinita della shell chiamante. Il ripristino ottiene l'istanza dal checkpoint validato o dal journal certificato e ne verifica la directory di esecuzione. Un guardian rifiuta l'aggiornamento o il ripristino di un'altra istanza. Nessun endpoint HTTP pubblico espone questo socket.

Un'ispezione periodica dello stato di salute del guardian non rappresenta un'operazione dell'operatore. Un comando può prenotare l'ammissione mentre tale ispezione di sola lettura si conclude, per al massimo dieci secondi. Un secondo comando, un ripristino attivo o uno spegnimento viene rifiutato. L'ammissione ripete i controlli di isolamento prima di iniziare il lavoro. Un comando scaduto per timeout non viene mai eseguito in seguito e `operationPending` include il comando prenotato. La correzione risiede nel guardian: sostituire soltanto il backend non può aggiornare il comportamento di ammissione di un guardian precedente.

Prima di accettare l'owner gestito, il backend verifica i PID principali nativi di launchd/systemd, il proprio processo padre guardian e, su Linux, cgroup separati per owner e backend. I soli flag di configurazione o d'ambiente non possono stabilire l'isolamento. I punti di ingresso del servizio verificano il proprio artefatto fissato prima di importare il runtime. I candidati backend restano nel gruppo di processi del guardian; l'owner e i processi applicativi restano nel proprio servizio separato.

Se un backend termina in modo anomalo, il guardian lo ripristina soltanto da un checkpoint certificato o da un'attivazione interrotta registrata. Se il guardian termina, il sistema operativo lo riavvia e si applicano gli stessi controlli di titolarità. I tentativi di ripristino utilizzano un backoff limitato e preservano la motivazione quando lo stato non può essere dimostrato. `omnitron service status` legge la diagnostica del guardian anche mentre il backend non è disponibile; i file privati `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` forniscono le evidenze sottostanti. Un backend attivo non verificato non viene mai duplicato né terminato automaticamente.

Il servizio owner deliberatamente non si riavvia dopo un crash sullo stesso avvio dell'host. Alcune applicazioni classiche utilizzano gruppi di processi separati, quindi un nuovo owner non può presumere che tutti i processi del predecessore siano scomparsi. Una ricevuta durevole distingue tra spegnimento pulito, nuovo avvio dell'host e titolarità incerta. Riconcilia i processi superstiti prima del ripristino dell'owner; modificare la sola ricevuta non costituisce riconciliazione. Il normale comando `omnitron down` arresta sia i servizi sia le applicazioni, e `omnitron up` li avvia nuovamente. I riavvii del sistema operativo limitati al solo backend mantengono le applicazioni quando è disponibile un checkpoint certificato.

Per l'ambito di sistema, esegui la preparazione come owner non-root dell'istanza con `omnitron service install --scope system --prepare`, quindi fai installare a un amministratore i file unit esaminati nei percorsi segnalati. Le unit di sistema indicano esplicitamente tale account. Non preparare il runtime dell'applicazione come root e non copiare segreti nelle direttive d'ambiente delle unit. Il record privato di supervisione conserva i valori d'ambiente richiesti dal runtime; le definizioni delle unit riportano soltanto il percorso dell'istanza.

### Migrazione di un nodo Linux esistente {#migrating-an-existing-linux-node}

Un demone accoppiato detiene i propri processi applicativi. La sua prima transizione verso servizi di sistema indipendenti richiede un riavvio controllato delle applicazioni. Le successive sostituzioni del **backend** mantengono l'owner, i PID delle applicazioni e i binding delle dipendenze di runtime. La sostituzione dell'owner stesso richiede comunque una finestra di manutenzione.

Prepara una copia sigillata utilizzando l'eseguibile Node e le dipendenze installate di quel nodo. Prima di arrestare qualsiasi componente, valida i lettori di bootstrap delle applicazioni, lo stato di salute operativo, i permessi dei socket privati, l'identità del supervisore nativo e l'ambiente salvato. Salva la vecchia configurazione, le definizioni delle unit, le registrazioni dei progetti e i backup online di SQLite; prepara le nuove unit di owner/backend e una procedura concreta di rollback accanto all'installazione in esecuzione.

Una sostituzione dell'owner richiede inoltre controlli di ripristino a freddo delle applicazioni in entrambe le direzioni. Esegui l'ammissione ordinaria delle release rispetto alle effettive registrazioni dei progetti, agli input di configurazione e agli archivi selezionati per il candidato e per il rollback. L'handle di avvio trattenuto da un'applicazione in esecuzione non dimostra che un nuovo owner possa caricarne la release dopo la modifica di tali input. I soli controlli riusciti del passaggio di consegne del backend non qualificano tale ripristino. Risolvi le divergenze nelle dichiarazioni prima della finestra; non aggirare la verifica dei digest durante il ripristino.

I processi figli di bootstrap e i pool utilizzano la `cwd` dichiarata dell'applicazione, ripiegando sulla directory del relativo progetto. I file persistenti appartengono a quella posizione o a una directory dati configurata esplicitamente, mai al runtime sigillato dell'owner. Valida questo confine con processi figli reali; un hash di pacchetto invariato non giustifica scritture impreviste in un albero di runtime installato.

Preserva l'account dell'istanza esistente, la directory home e i binding delle dipendenze applicative. Cambiare un'installazione legacy di proprietà di root verso un altro account è una migrazione separata: può influire su file applicativi, credenziali e accesso ai container. Il flusso automatico `service install --prepare` continua a richiedere un account non-root per le nuove installazioni di sistema. Una migrazione revisionata da un amministratore di un'istanza esistente di proprietà di root deve mantenere esplicitamente tale identità e i percorsi privati di controllo; non autorizza un secondo demone né socket condivisi.

Durante la finestra approvata, disabilita il monitoraggio dei file, arresta le applicazioni in modo controllato, verifica che i relativi processi siano terminati e quindi ritira il vecchio demone. Abilita l'esecuzione residente, seleziona il runtime sigillato e installa i due servizi supervisionati in modo indipendente. Avvia l'owner prima del backend. Conferma l'inventario originale delle applicazioni, lo stato di salute operativo, il certificato di ripristino pronto, i cgroup nativi separati e la consegna durevole dei log prima di procedere a un altro nodo.

Pianifica separatamente l'avvio del processo e la prontezza di dominio. Un elaboratore di flussi può essere online mentre ricostruisce una finestra di osservazione completa; una connessione sana o un PID in esecuzione non costituiscono prova che i suoi output siano utilizzabili. Imposta il budget di accettazione in base ai requisiti reali dei dati del carico di lavoro, alla latenza di avvio e alla cadenza di campionamento. Ad esempio, una finestra di input di cinque minuti può richiedere un ulteriore minuto intero al confine. Un timeout di salute generico di quattro minuti forzerebbe un rollback inutile e creerebbe una seconda lacuna in quell'input.

Registra l'ultimo controllo in sospeso, la relativa motivazione e il tempo di attesa trascorso. Una connessione riuscita successiva sostituisce nella diagnosi un errore di socket precedente; non segnalare quell'errore obsoleto quando il vero blocco è lo stato di salute del dominio. Preserva il risultato originale sullo stato di salute e trattieni gli output dipendenti finché il controllo non viene superato. Non fabbricare mai la completezza, non riprodurre una previsione mancata e non riavviare ripetutamente un raccoglitore sano per azzerare un avviso sulla finestra dei dati. Includi gli stessi requisiti di prontezza nella verifica del rollback. Se il ripristino del runtime è riuscito ma la prontezza dei dati è in sospeso, segnala questi stati separatamente e verifica il ripristino prima di chiudere il registro di manutenzione.

Il rollback ripristina la titolarità del servizio, la configurazione e il runtime mantenuto. Deve innanzitutto dimostrare che il nuovo owner e i suoi processi applicativi si sono arrestati. Conserva i log appena scritti, le conferme di replica e i dati applicativi: non ripristinarvi sopra uno snapshot SQLite precedente alla transizione. Conserva il runtime e i journal di esecuzione della transizione fallita a fini diagnostici.

Il deployment remoto delle applicazioni riconosce un backend gestito sigillato e stabilizzato attraverso il runtime selezionato, il processo padre guardian nativo e i cgroup separati di owner e backend. Una selezione obsoleta o un processo non corrispondente viene rifiutato. Il flusso di lavoro accoppiato `fleet upgrade` rifiuta un nodo supervisionato in modo indipendente prima di arrestare o riassociare qualsiasi applicazione. Usa `fleet rollout` per i backend gestiti remoti registrati e `backend upgrade <sealed-runtime>/packages/0/dist` per il supervisore locale. Mantieni i bundle del framework ancora referenziati dalle applicazioni.

## Metadati di checksum sulle migrazioni esistenti {#checksum-metadata-on-existing-migrations}

L'aggiunta di un checksum dichiarato a una migrazione procedurale esistente non ne modifica l'operazione sullo schema. Il controllo di compatibilità condiviso, utilizzato dalla selezione a freddo e dalla sostituzione del backend, ammette questa modifica solo quando tutti i file e le cartelle di migrazione sono invariati e la sintassi eseguibile del registro risulta identica dopo la rimozione di tali proprietà letterali di checksum. Nomi, ordine, binding `up`/`down` importati e riferimenti alle migrazioni SQL devono rimanere invariati. Voci dinamiche, corpi modificati, hook, istruzioni aggiuntive e la sostituzione di un checksum già dichiarato vengono rifiutati. L'ispezione analizza i registri senza importarli né eseguire codice di migrazione.

Un guardian meno recente confronta comunque l'intero registro byte per byte. La CLI candidata spiega questa limitazione prima di svuotare qualsiasi processo. Utilizza la [transizione esistente del guardian](#updating-the-guardian) per installare un guardian con `migrationChecksumMetadata: 1`, mantenendo il backend selezionato, l'execution owner e i processi applicativi. Ripeti quindi `backend upgrade --check` e la transizione revisionata del backend. Ciò non richiede una sostituzione dell'owner; altre modifiche alle capacità dell'owner restano un'operazione di manutenzione separata.

Nessuna riga della cronologia delle migrazioni viene riscritta o adottata da questo controllo di compatibilità. I checksum storici nulli restano sconosciuti, inclusi i rispettivi tempi di esecuzione originali. Il rollback a un registro precedente può rimuovere le dichiarazioni di checksum, ma non rimuove mai i checksum registrati dal database. Quel runtime precedente potrebbe non essere in grado di verificare tali dichiarazioni e non deve essere segnalato come una nuova prova di integrità. Le modifiche a SQL o schema richiedono comunque il piano di schema separato descritto di seguito.

## Espansione compatibile dello schema {#compatible-schema-expansion}

Le modifiche allo schema e la sostituzione del backend sono operazioni separate. `omnitron backend schema prepare` legge il database del master in esecuzione e salva un piano privato; `omnitron backend schema apply` applica o riprende tale piano sotto lo stesso advisory lock di Kysera delle normali migrazioni di Omnitron.

Se il launcher attivo è precedente a questi comandi, invoca direttamente il candidato verificato: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. La sola installazione di un artefatto non lo seleziona né aggiorna il launcher in esecuzione. Dopo l'attivazione riuscita del backend, il launcher stabile utilizza la release selezionata.

Prima di eseguire la preparazione, attiva un bridge di compatibilità che supporti il protocollo di espansione dello schema 1 mantenendo il registro delle migrazioni esistente. Per i servizi indipendenti, aggiorna il guardian a una release che comprenda i piani di schema. Entrambi i passaggi preservano l'execution owner e i processi applicativi. Un backend legacy privo del protocollo di compatibilità viene rifiutato.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La preparazione installa il candidato sigillato senza selezionarlo né eseguirlo come backend. A partire da Omnitron 0.4.13, utilizza la stessa revisione recente della titolarità dell'handoff del backend: un backup noto di proprietà locale può proseguire mentre il database viene ispezionato. Questa revisione non annulla il backup né certifica il ripristino. L'applicazione dello schema richiede comunque un certificato di ripristino inattivo aggiornato; nessuna istruzione DDL è autorizzata dalla sola preparazione. Il piano identifica entrambi gli hash completi dei runtime, l'istanza, l'identità effettiva del database e dello schema PostgreSQL, i corpi invariati delle migrazioni, il registro ordinato, i nuovi checksum esatti, la cronologia corrente e l'owner mantenuto. Non contiene alcuna password del database. Sono ammesse solo le migrazioni esplicitamente dichiarate come espansioni retrocompatibili nella policy revisionata del candidato. Un nuovo nome di file da solo non è sufficiente. La policy pubblicata per la 0.4.13 copre gli esiti delle ricevute di replica, la cronologia delle metriche, i lease del cluster e i record di ammissione della pipeline nullable. Ciascun candidato dichiara le espansioni supportate in `schema-expansion-policy.ts`. Un rollback del runtime conserva le colonne additive e i relativi dati. Non deve eseguire una migrazione down distruttiva per cancellare richieste revisionate o cronologia di ripristino. Qualifica il runtime di rollback mantenuto rispetto allo schema espanso e alla sua proiezione DTO pubblica.

L'applicazione verifica nuovamente l'istanza attiva e la selezione. Pubblica in modo durevole l'esatta ricevuta di compatibilità **prima** di eseguire il DDL, quindi ricontrolla la cronologia sulla connessione bloccata di Kysera. L'acquisizione del lock sul database è limitata a cinque secondi per lock e le singole istruzioni a sessanta secondi; un database bloccato produce un errore, non un'attesa illimitata sullo schema. Un'interruzione del coordinatore può lasciare un piano approvato: esegui nuovamente lo stesso comando `apply`. Le aggiunte già sottoposte a commit vengono riconosciute dai checksum registrati e non vengono rieseguite. Modifiche non correlate alla cronologia, divergenze, definizioni mancanti o un database diverso arrestano l'operazione.

Il journal del daemon memorizza ora i nuovi checksum del contenuto tramite la colonna checksum nullable di Kysera. I nomi esistenti, i timestamp e i checksum legacy sconosciuti rimangono invariati; ciò non attesta retroattivamente il sorgente precedente. L'ispezione in sola lettura non crea mai la colonna. Durante la configurazione delle migrazioni, Kysera la aggiunge mantenendo il lock esistente. Il journal distribuito e l'identità del lock vengono conservati.

Un runtime di compatibilità accetta la cronologia delle migrazioni future solo quando una ricevuta privata corrisponde al proprio artefatto immutabile, ai corpi originali delle migrazioni, all'identità del database e a ogni checksum futuro osservato. Ciò supporta anche un riavvio a freddo dopo che una migrazione è stata sottoposta a commit ma il coordinatore si arresta prima di contrassegnare il piano come completato. Le righe future sconosciute o prive di checksum vengono rifiutate. Un runtime di compatibilità non può eseguire il rollback di migrazioni di cui non è proprietario.

Nelle build che contengono `d52ccdde`, l'avviso **Linux storage degraded** aggiunge la migrazione PostgreSQL `018_host_storage_alert` sul master e la migrazione `002_host_storage_alert` sui nodi SQLite. Prima dell'espansione, esegui un backend compatibile in grado di distinguere gli avvisi generati localmente dagli eventi ricevuti da un nodo autenticato. Omnitron verifica il writer mantenuto e il corpo esatto della migrazione. Un evento precedente la cui origine non può essere stabilita rimane nella cronologia come non verificato. Il master associa il nuovo schema a entrambi i runtime sigillati nella propria ricevuta locale. Un nodo SQLite applica la propria migrazione all'avvio e può tornare a quel backend compatibile mantenendo intatta la propria cronologia locale.
[Diagnostica dell'archiviazione dell'host](./diagnostics.md#host-storage-health)

Per tornare al bridge mantenuto, utilizza `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Lo schema rimane espanso. Sia l'aggiornamento sia il rollback rivalidano il piano applicato e il database; `--schema-plan` non è un override generale di compatibilità. Conserva il piano, la ricevuta, l'indice delle ricevute ed entrambe le release sigillate per tutto il tempo in cui il rollback resta necessario.

A partire da Omnitron 0.4.13, un'istanza gestita arrestata può selezionare un runtime installato utilizzando le stesse evidenze applicate:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Il database viene ispezionato tramite l'ambiente gestito privato. Il binario di rollback originale rimane fissato; un candidato corretto deve mantenere l'albero completo delle migrazioni del master e dei nodi di destinazione. L'approvazione pubblicata, l'identità del database, l'ordine del registro, i checksum e la cronologia vengono rivalidati. L'ispezione utilizza sessioni PostgreSQL in sola lettura. Non implica alcuna istruzione DDL né una nuova approvazione. Restano applicabili il normale requisito di servizio arrestato e la revisione dell'infrastruttura. Altri formati persistenti, come un backup sconosciuto revisionato, possono vietare autonomamente un backend precedente anche quando il relativo schema SQL è compatibile.

Dopo un rollback a livello applicativo, lo schema additivo potrebbe essere già stato sottoposto a commit. Per un candidato corretto con **definizioni di migrazione identiche**, prepara una nuova associazione dal piano applicato mantenuto:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La preparazione verifica i runtime sigillati originali, l'identità del database, l'ordine del registro, i corpi delle migrazioni, i checksum e la cronologia completa di esecuzione. Mantiene la baseline originale; i checksum legacy sconosciuti restano sconosciuti. L'applicazione della nuova associazione acquisisce lo stesso lock di migrazione e non esegue alcun DDL quando l'espansione revisionata è già completa. Un piano incompleto deve essere prima ripreso; una nuova migrazione, una cronologia modificata o un runtime di rollback estraneo vengono rifiutati. Il piano originale e la ricevuta restano disponibili per audit e rollback.

Questo flusso di lavoro copre attualmente le espansioni PostgreSQL del master. Le transizioni SQLite dei nodi locali, le modifiche distruttive dello schema, i cambi di ordine e le modifiche ai corpi delle migrazioni già distribuite richiedono un rollout separato. Nessun endpoint pubblico di Console può eseguire piani di schema o artefatti locali.

## Aggiornamento del guardian {#updating-the-guardian}

`omnitron backend guardian` gestisce il guardian in modo indipendente dalla selezione del backend e dall'execution owner. Per i servizi utente supportati e i servizi di sistema Linux qualificati di proprietà di root, `omnitron backend guardian prepare` salva un piano e `omnitron backend guardian apply` lo applica o lo riprende:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passa a `guardian prepare` la root del runtime sigillato, non la sua
sottodirectory `packages/0/dist`. Quella directory compilata è l'input per
`backend upgrade`; l'installer del guardian risolve i propri file dal manifest
del runtime. Il rollback revisionato utilizza l'artefatto registrato per ciascun
ruolo quando queste release differiscono.

Usa un runtime di gestione che fornisca `--check`. Legge il piano preparato e
ricontrolla il backend selezionato, l'owner, l'inventario, le operazioni in sospeso,
la unit nativa e il confine di arresto Linux senza avviare la transizione. Verifica
`phase: prepared` e `checked: true` prima dell'approvazione. Un piano completato
restituisce la sua ricevuta precedente con `checked: false`, che non costituisce
una nuova verifica di idoneità. L'applicazione esegue nuovamente i controlli sotto
il lease di installazione.

Dopo aver esaminato le evidenze correnti, applica lo stesso piano separatamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se il launcher installato è precedente a questi comandi, invoca direttamente l'eseguibile `node` del candidato e `packages/0/dist/cli/omnitron.js`. La preparazione verifica e installa il runtime di gestione sigillato, registra il file della unit caricata e le identità correnti di owner e applicazioni, e salva un piano privato. Non arresta i servizi. Il record contiene la configurazione di supervisione originale e la unit per il ripristino; non pubblicarne il contenuto.

Il backend in servizio fornisce il percorso del proprio socket pubblico tramite
il proprio servizio di controllo privato autenticato. La lettura di questa
configurazione non richiede un certificato di ripristino. Con
`backupHandoffProtocol: 1`, il piano registra anche gli esatti tentativi di backup
di proprietà locale che la transizione può annullare. La preparazione e `--check`
si limitano a ispezionare queste operazioni. I ripristini, gli esiti sconosciuti
e le operazioni prive di proprietà locale confermata restano elementi bloccanti.

Apply passa i riferimenti revisionati all'ordinario handoff del backend. Un
tentativo già terminato viene osservato senza riesecuzione; un tentativo attivo
nuovo o modificato richiede un nuovo piano. Dopo il drain dei backup approvati,
il backend ottiene il proprio checkpoint rigoroso e registra un intento di
attivazione. Solo allora Omnitron arresta il job nativo del sistema operativo del
guardian, sostituisce la sua unit e la configurazione privata e avvia il nuovo
guardian. La release esistente del backend viene ripristinata con una nuova
epoch del controller. I processi dell'owner e delle applicazioni restano nel
loro job separato. Le richieste della CLI e della Console vanno in pausa mentre
il controllo del backend viene ripristinato.

Se la risposta della preparazione va persa, il piano rimane in stato
`preparing`. Continuare lo stesso piano deve osservarne il ticket originale del
controller; non ripete mai una preparazione priva di conferma né deduce il
successo da una risposta mancante.

Un pool può riciclare un worker mentre un piano attende la revisione. Se il
controllo in sola lettura rifiuta un inventario modificato prima del ritiro,
prepara un nuovo piano ed esamina il nuovo PID e le nuove evidenze dell'inventario.
Conserva la vecchia ricevuta. Una modifica avvenuta dopo l'avvio della
transizione richiede l'ispezione della sua fase originale e del checkpoint.

Il piano è riprendibile: esegui lo stesso comando `apply` dopo un'interruzione del coordinatore. Rifiuta unit modificate, un owner diverso, un inventario delle applicazioni modificato o un'attivazione in conflitto. Un piano completato restituisce la propria ricevuta originale senza avviare un altro processo; usa `omnitron backend status` per conoscere lo stato attuale. Per tornare a un guardian precedente, prepara un nuovo piano per il suo runtime sigillato conservato. Non viene eseguita alcuna migrazione del database e i controlli di compatibilità del candidato backend restano attivi.

La sostituzione del guardian supporta i servizi utente launchd/systemd e i
servizi di sistema Linux di proprietà di root dotati di una unit caricata e
arrestabile in modo indipendente. Per l'ambito di sistema, la preparazione
verifica la unit installata, il relativo eseguibile, la propagazione dell'arresto,
gli hook e i drop-in. Apply ricontrolla queste proprietà e preserva l'account,
l'ambiente e la directory di lavoro della unit. Prepara ed esamina un piano
guardian separato per le installazioni precedenti all'handoff recintato della
flotta. L'aggiornamento del runtime dell'execution owner richiede comunque una
finestra di manutenzione delle applicazioni.

Su Linux, l'intero cgroup del guardian deve contenere solo il guardian e il
backend registrati, senza discendenti occupati. Un rifiuto segnala il gruppo
relativo e i PID attesi/osservati separatamente dallo stato congelato o ambiguo
del gruppo. Un'ispezione dello stato di salute può avviare brevemente un altro
processo nel gruppo radice. Durante la preparazione, Omnitron può attendere fino
a 1,5 secondi tra un'ispezione completa e l'altra quando entrambi i processi
originali sono presenti. Verifica i medesimi cicli di vita dei processi e
accetta il piano solo dopo che il processo aggiuntivo è uscito. Se il rifiuto
persiste, ispeziona i PID segnalati. Un processo mancante, un discendente occupato
o uno stato ambiguo del gruppo fanno fallire l'ispezione. La revisione e
l'applicazione verificano immediatamente l'ambito corrente, incluso il controllo
prima di arrestare la unit.

Il kernel definisce `cgroup.procs` come un insieme non ordinato di processi e
può ripetere un PID durante una lettura. Il lettore normalizza l'ordinamento e
le voci ripetute mantenendo il rifiuto rigoroso di processi aggiuntivi o mancanti.
I cicli di vita dei processi, le identità degli eseguibili e l'appartenenza al
cgroup vengono verificati due volte in modo indipendente; la normalizzazione non
esenta da questi controlli. Consulta l'[interfaccia cgroup v2 di Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Il monitor del checkpoint di ripristino ritenta una volta dopo 250 ms uno
snapshot occupato. Questo evita di campionare ripetutamente un breve drain delle
metriche nella stessa fase di un periodo condiviso di cinque secondi. Un owner
occupato non viene mai certificato: la generazione del controller, le operazioni
in corso e la revisione di proprietà devono comunque concordare. Uno stato
persistentemente occupato rimane `pending` e l'arresto del monitor annulla il
tentativo pianificato.

## Confini di arresto dell'owner {#owner-shutdown-boundaries}

L'aggiornamento di un owner è un'operazione di manutenzione separata rispetto a
un handoff del backend. Esegui il drain delle applicazioni tramite il servizio di
controllo privato dell'owner, verifica che i rispettivi PID siano terminati,
richiedi l'arresto controllato dell'owner e attendi la relativa ricevuta pulita
durevole prima di scaricare o sostituire il servizio nativo. Un timeout rappresenta
una transizione fallita; non avviare un secondo owner né proseguire sull'host
successivo.

Le nuove unit systemd dell'owner usano `SendSIGKILL=no` mantenendo il proprio
cgroup e `Restart=no`. Un timeout di arresto lascia i processi irrisolti per un
ripristino esplicito; non autorizza una terminazione forzata. Le unit già
installate mantengono le vecchie impostazioni fino a un aggiornamento revisionato
della unit. launchd mantiene il proprio timeout finito di sistema operativo:
completa l'arresto controllato privato prima di scaricare il job, anziché
impostare un timeout di arresto di sistema infinito.

L'owner registra le fasi di arresto (`watchers`, `applications`, `processes`,
`state`, `logs`, `rpc`, `storage`, `complete`). Gli errori nell'arresto delle
applicazioni non saltano il tentativo finale di terminazione del process manager.
Qualsiasi fallimento nell'arresto di un'applicazione, nel drain del manager, nella
terminazione o nella persistenza impedisce il rilascio di una ricevuta pulita;
chiamate ripetute all'arresto mantengono tale esito fallito. I cicli di vita dei
PID nativi e l'assenza di processi nei gruppi di processi devono comunque essere
verificati in modo indipendente. Il metodo pubblico `stopAll` delle applicazioni
lascia il manager utilizzabile; solo l'owner/lifecycle esegue il proprio arresto
terminale. Conserva una ricevuta non pulita e il journal nativo. Il ripristino
richiede prove relative al ciclo di vita registrato dell'owner, all'inventario
delle applicazioni arrestate e ai gruppi di processi del sistema operativo vuoti;
modificare una ricevuta da sola non costituisce mai una prova. Conserva tali
evidenze e la ricevuta originale quando registri una riconciliazione esplicita.

La riconciliazione esplicita dei crash supporta launchd su macOS e i servizi di
sistema systemd su Linux. La CLI sigilla l'osservazione nativa prima di un drain
approvato separatamente, quindi la verifica nuovamente prima di emettere una
conferma monouso. La preparazione richiede la prova che tutte le identità
precedenti registrate dell'owner siano cessate e che non esista alcun socket
attivo dell'owner. Un backend/guardian superstite e il relativo socket rimangono
nell'inventario sigillato; non impediscono di preparare un piano revisionabile.
Devono essere arrestati, insieme a tutti i processi e socket delle applicazioni
registrati, prima della conferma. La preparazione non autorizza mai un drain né
avvia un nuovo owner. L'owner sostitutivo verifica le stesse evidenze sotto un
lock del kernel con descrittore ereditato (`lockf` su macOS, `flock` su Linux).
L'uscita dell'helper lascia il lock mantenuto da Node; la morte del processo lo
rilascia senza eliminare file di lock obsoleti. La ricevuta originale non pulita
rimane intatta e un record durevole di utilizzo impedisce il replay in caso di
pubblicazione interrotta della conferma.

Le evidenze su macOS associano il dominio launchd e l'UUID della sessione di
avvio, le identità di nascita dei PID, i discendenti osservati, i gruppi di
processi mantenuti e i socket Unix nella directory di esecuzione. Includono i
worker non-Node. I recinti dell'host e del ciclo di vita dei processi condividono
lo stabile `kern.bootsessionuuid`; la modifica del testo legacy `kern.boottime`
non costituisce mai prova di un riavvio. Una ricevuta legacy sporca viene
conservata e può essere associata all'UUID corrente solo tramite riconciliazione
esplicita sigillata. Le ricevute di arresto legacy pulite restano valide per
l'avvio ordinario; l'assemblaggio dei log mantiene i writer legacy attivi non
comparabili. Le nascite dei processi vengono raccolte in UTC tramite un unico
contratto di identità condiviso per il ripristino dei log, le evidenze native
dell'owner e il coordinamento del rollout. Un'identità legacy in ora locale
rimane ambigua finché il relativo PID è vivo; cambiare il fuso orario
dell'osservatore non può dimostrare la morte del processo né sbloccare un recinto
di aggiornamento. I nuovi piani di ripristino su macOS usano il protocollo 2,
quindi gli strumenti di ripristino precedenti li rifiutano anziché interpretare
erroneamente l'identità UTC. Usa lo strumento di ripristino e l'owner correnti
per un piano di questo tipo; un owner legacy richiede una procedura di ripristino
compatibile esaminata separatamente. I journal di rollout mantengono un campo di
nascita legacy nullo accanto al ciclo di vita canonico, così che i backend più
vecchi mantengano in modo conservativo un writer attivo durante il rollback. A
differenza dei cgroup di Linux, i gruppi di processi non possono rivelare un
processo non registrato che si è distaccato ed è stato riassegnato a un altro
genitore prima dell'osservazione. Fornisci l'intera coorte registrata e verifica
indipendentemente il drain; osservazioni native incomplete rifiutano il
ripristino. Il ripristino non invia mai segnali ai processi né adotta i loro
handle. Consulta la [procedura di ripristino da CLI](./cli.md#recover-after-an-execution-owner-crash).

## Modifica del routing dei log dell'owner {#changing-owner-log-routing}

Una unit launchd generata dalla versione corrente di Omnitron conserva lo
stdout strutturato insieme allo stderr; systemd utilizza il journal nativo.
Consulta i [journal dell'owner e del supervisor](./observability.md#owner-and-supervisor-journals)
per i percorsi e i limiti di conservazione. Le unit launchd generate in
precedenza possono contenere ancora `StandardOutPath=/dev/null`.

Per una correzione relativa al solo logging, mantieni esattamente lo stesso
runtime dell'owner, eseguibile Node, argomenti, ambiente e criterio di riavvio.
Esegui il backup della unit installata e modifica soltanto la destinazione dello
stdout. Prepara il rollback prima di scaricare il job: modificare un file plist
su disco da solo non ripara lo stdout dell'owner in esecuzione. Arresta in modo
controllato il backend e l'owner, verifica la ricevuta di arresto pulita
dell'owner, ricarica il job corretto, quindi ripristina il backend e l'esatto
inventario delle applicazioni. Conferma che i nuovi record JSON e lo stderr
raggiungano la destinazione. Se l'avvio o lo stato di salute delle applicazioni
fallisce, arresta in modo controllato i job candidati e ricarica la unit salvata
con lo stesso runtime fissato. Preserva i database e i dati degli esperimenti;
non ripristinare uno snapshot obsoleto del database sopra le nuove scritture. Un
arresto incerto dell'owner richiede una riconciliazione, non un secondo owner
automatico.

## Client RPC a lunga durata {#long-lived-rpc-clients}

Il backend si riconnette anche all'owner di esecuzione residente dopo un'interruzione del socket privato. Ogni connessione ricontrolla proprietà e permessi del socket, quindi verifica l'identità dell'owner prima di inviare cursori di eventi conservati, conferme (acknowledgment) o mutazioni. Un owner diverso non viene mai adottato automaticamente. Il polling di osservazione utilizza un proprio trasporto con una scadenza di richiesta di quattro secondi; una richiesta di monitoraggio lenta non può accumulare polling abbandonati né interrompere un'operazione applicativa di lunga durata. Un errore di conferma genera una diagnostica separata rispetto a un errore di osservazione. Entrambe si risolvono una volta che l'operazione corrispondente ha successo.

Le richieste di osservazione concorrenti condividono la stessa operazione in sospeso. L'attivazione del replay attende tale operazione, inclusa la persistenza e la conferma, invece di restituire in anticipo perché un polling periodico è già in esecuzione. Una scrittura o una conferma fallita lascia comunque i record nel journal dell'owner e genera la diagnostica di consegna; il solo completamento di un'osservazione non costituisce prova di consegna durevole.

I client restituiti da `createDaemonClient()` e il client TCP della fleet si riconnettono alla chiamata successiva dopo una disconnessione del backend. Gli handle dei servizi ottenuti con `client.service(name)` restano utilizzabili: ogni chiamata risolve il servizio sulla connessione corrente. Netron continua a gestire discovery, serializzazione, proprietà remote e trasporto degli stream.

Chiamate `Netron.connect(address)` ripetute o concorrenti condividono un unico peer persistente su quell'istanza. Una sostituzione esplicita annulla una riconnessione pianificata ormai obsoleta. Principal separati o connessioni di proprietà indipendente richiedono istanze Netron distinte con ID univoci.

Gli handshake del trasporto binario hanno una durata limitata. La disconnessione rifiuta immediatamente una connessione non completata; l'arresto di Netron annulla gli handshake in sospeso e i timer di riconnessione. Una disconnessione tardiva proveniente da una connessione precedente non può rimuovere un peer sostitutivo con la stessa identità.

Un'invocazione già inviata quando la connessione cade viene rifiutata immediatamente con `TransportLostError`, includendo il relativo `pendingPacketId`. Si tratta di un esito sconosciuto, non di un timeout della richiesta. **Non viene mai rieseguita automaticamente:** una risposta mancante non dimostra che una mutazione non sia stata confermata. Ispeziona l'ID dell'operazione o lo stato corrente prima di decidere se inviarla di nuovo. Gli stream attivi e i riferimenti appartenenti alla vecchia connessione devono essere riaperti dal rispettivo consumer.

Durante un passaggio di consegne ordinato, le nuove richieste e i nuovi task ricevono un rifiuto esplicito `SHUTTING_DOWN` mentre il lavoro già ammesso viene smaltito. Una disconnessione forzata può comunque lasciare una risposta non disponibile. La consegna persistita di log e metriche è un protocollo separato: journal e outbox conservano gli ID originali finché il commit su database non viene confermato, così le conferme perse possono essere rieseguite in sicurezza. Consulta [acquisizione, persistenza e replay](./observability.md#capture-persistence-and-replay). Le chiamate RPC generiche, gli stream attivi e i gestori di eventi arbitrari non acquisiscono consegna durevole tramite una riconnessione del trasporto.

Aggiorna i consumer a lunga durata a questo client prima di fare affidamento sulla sostituzione del backend. L'aggiornamento del backend non può sostituire il codice client già caricato in un altro processo; i consumer più vecchi che mantengono un proxy di servizio grezzo richiedono un riavvio controllato separato con la dipendenza aggiornata. Fissa quella dipendenza indipendentemente dal backend, soprattutto per le applicazioni con controlli di integrità a runtime registrati.

## Sonde socket a breve durata {#short-lived-socket-probes}

Titan PM verifica i vecchi file socket Unix prima di valutarne la rimozione. Una connessione attiva rimane aperta fino al primo greeting del server, a EOF o a una scadenza limitata di 250 ms; solo un esplicito `ECONNREFUSED` su un percorso vecchio e privo di owner ne consente la rimozione. Questo evita di chiudere immediatamente prima che un'applicazione conservata invii il proprio greeting durante l'avvio del backend.

Netron annulla inoltre un greeting non ancora inviato quando la connessione si chiude e osserva il risultato della scrittura. Una chiusura prevista prima dell'handshake è un evento di debug; un errore di scrittura su una connessione aperta è un errore con `connectionId`, trasporto e `phase: handshake`. Non sopprimere tutti gli errori di scrittura del trasporto: una RPC applicativa fallita richiede una propria valutazione della consegna.

## Operazione interrotta {#interrupted-operation}

Controlla l'errore del comando originale e la directory di esecuzione privata prima di intervenire. Non stampare né pubblicare mai il contenuto dei checkpoint: includono la configurazione risolta e le variabili d'ambiente.

| Stato | Azione |
| --- | --- |
| Serve uno stato in sola lettura mentre la RPC pubblica è inattiva | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` segnala fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` o `unconfirmed`) senza modificare lo stato |
| Preparato, il backend originale non si è ritirato | `omnitron backend abort /absolute/private/handoff-ID.json` lo ripristina |
| Backend ritirato o candidato fallito; nessun backend attivo | `omnitron backend recover /absolute/private/handoff-ID.json` ripristina l'artefatto precedente con una nuova epoca |
| Il successore è pronto, ma la pubblicazione della selezione è stata interrotta | `backend recover` ne valida artefatto, owner, epoca e inventario, quindi conferma quel processo esistente |
| Blocco `prepared` utente macOS gestito dopo che la sorgente ripristinata ha pubblicato `ready` ed è uscita | `omnitron --json backend recover --certified-source --check`, poi `--review <sha256>` per archiviare il blocco non confermato e autorizzare la continuazione sulla stessa release |
| Il marcatore del backend appartiene a un processo attivo non correlato o al backend attivo originale | Il ripristino rifiuta il subentro; ispezionalo oppure interrompi una preparazione che non si è ritirata |
| L'owner è terminato, l'inventario è cambiato o il checkpoint è obsoleto | Il ripristino automatico viene rifiutato; riconcilia lo stato effettivo dell'applicazione prima di pianificare la manutenzione |
| Il commit del journal è incerto | Il ripristino legge il grant durevole prima di preparare un'altra epoca |

I checkpoint di ripristino descrivono una sostituzione specifica, non un backup continuamente aggiornato dello stato del progetto. Non devono essere rieseguiti dopo modifiche non correlate alla configurazione o alle applicazioni.

Per le installazioni utente macOS gestite in cui il backend precedente è uscito mentre l'owner rimaneva in `prepared`, il ripristino da sorgente preparata richiede un guardian sostitutivo che annunci `preparedSourceRecoveryProtocol: 1`. La sostituzione del guardian verifica sia il PID terminato sia la supervisione launchd scaricata tra `bootout` e `bootstrap`, e registra `started` prima di `bootstrap` in modo che la ripresa di un passaggio interrotto non emetta mai chiamate `bootout` o `bootstrap` duplicate. In presenza di un blocco durevole, il guardian annulla esclusivamente il ticket originale esatto non ancora confermato e richiede un unico ticket sostitutivo con il proprio `controllerId` persistito invece di ritentare una conferma persa.

Quando si verifica l'infrastruttura ripristinata durante un passaggio di consegne `preparedSource`, una sonda di integrità Docker bloccata in timeout (`exitCode: -1`) può essere sostituita da una sonda successiva superata (`exitCode: 0`) solo per l'identico ID container, `startedAt`, stato running/healthy e timestamp strettamente crescenti. `omnitron backend installation --recovery` separa i controlli d'ambiente dai controlli di scrittura e segnala le categorie esatte di `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` o `missing`). Durante la continuazione `--certified-source`, la rotazione del pool di worker è consentita solo quando appartenenza dell'applicazione, generazioni, watch e conteggi dei worker coincidono e l'adozione dell'infrastruttura nativa viene riverificata.

## Diagnostica e accesso {#diagnostics-and-access}

`omnitron status --json` include `execution`; `omnitron backend status --json` segnala PID/identità dell'owner, epoca del controller, fase, età dell'osservazione e fattori bloccanti. L'assenza di connessione con l'owner rende sconosciuto lo stato delle applicazioni. Il backend non deduce che le applicazioni si siano fermate da un guasto del canale di controllo. `execution.connection` segnala `connected`, `unavailable` o `owner-changed`, il timestamp dell'ultima osservazione riuscita e un errore concreto. Un'osservazione più vecchia di cinque secondi risulta non disponibile ancor prima che una richiesta fallita ritorni. `omnitron backend status` utilizza l'endpoint indipendente di stato del controllo se l'inventario delle applicazioni non può essere letto. Console Impostazioni → Generale mostra le stesse informazioni di connessione e il PID del guardian a supervisione indipendente; la sua barra di stato etichetta i conteggi delle applicazioni conservate come obsoleti e verifica indipendentemente la raggiungibilità del backend.

Quando sia l'owner sia il backend contengono `df0cf685`, i polling di stato di routine e i controlli del passaggio di consegne scambiano identità di processo, stato di salute e cursori degli eventi. Una richiesta per l'output recente di un'applicazione ne legge la coda su richiesta. Durante un aggiornamento progressivo (rolling upgrade), un peer più vecchio continua a utilizzare l'inventario completo. Il normale comando `omnitron logs` legge comunque i record acquisiti, inclusa la cronologia conservata.

Il buffer limitato di osservazione live dell'owner conserva 10.000 eventi. Non è l'archivio durevole dei log. Coppie owner/backend aggiornate acquisiscono i record completi delle applicazioni in un journal SQLite privato, quindi confermano ID esatti e contenuto solo dopo il commit sul database e la proiezione su file. `capture: legacy-owner` identifica il percorso volatile precedente, i cui messaggi di log live possono essere troncati a 4.096 caratteri; un aggiornamento del solo backend non può correggerlo. Le osservazioni live non confermate possono essere rieseguite dopo la sostituzione, e l'overflow del buffer resta una diagnostica visibile. Usa [stato dell'acquisizione](./observability.md#interpreting-diagnostics) e le ricevute di replica per valutare la consegna durevole indipendentemente dal buffer live.

I ruoli umani viewer, operator e administrator, oltre all'identità esplicita di mesh observer, possono leggere lo stato del backend. L'attivazione degli artefatti richiede il socket Unix di amministrazione locale. Gli amministratori HTTP non possono ottenere quell'indirizzo di controllo privato. Netron applica la policy dei metodi per l'identità del chiamante. La CLI locale utilizza l'identità di amministratore autorizzata dal sistema operativo sul socket Unix. Console utilizza l'account autenticato su HTTP e WebSocket. I percorsi degli artefatti eseguibili sono accettati esclusivamente tramite l'interfaccia amministrativa locale.

La topologia locale delle applicazioni rimane nell'owner. I trasporti pubblici del backend si riconnettono attraverso un aggiornamento. I consumer esterni diretti dei servizi applicativi esposti sul precedente trasporto Netron del demone non vengono inoltrati automaticamente all'owner; valida tali integrazioni prima di abilitare l'esecuzione residente.

`OMNITRON_HOME=/absolute/instance` seleziona una directory di stato del demone isolata per i test o per un'istanza configurata separatamente. I container Console hanno un nome specifico per istanza e un'etichetta di proprietà; l'istanza predefinita mantiene `omnitron-nginx`. Un container legacy deve dimostrare la proprietà tramite il proprio mount di configurazione prima di poter essere sostituito o arrestato. L'arresto di un'istanza senza Console abilitata non rimuove mai un container Console. I percorsi delle applicazioni e l'infrastruttura dello stack non vengono rimappati; restano comunque necessari listener e configurazione dell'infrastruttura distinti. Non modificare `HOME` della shell per isolare un demone.

## Aggiornare una flotta di backend gestiti {#upgrade-a-fleet-of-managed-backends}

Un controller standalone può distribuire e attivare un backend Omnitron su fino a 128 server Linux remoti registrati con supervisione systemd indipendente. Tutti i target devono disporre di una chiave host SSH fissata (pinned), di un execution owner integro e di un guardian che esponga `kernelHandoff@1`. Il controller aggiorna i server nell'ordine richiesto e verifica ciascun handoff prima di contattare il server successivo per l'attivazione. I processi dell'applicazione rimangono con il rispettivo owner esistente.

La pianificazione della flotta esegue il normale comando `backend upgrade --check` del candidato su ciascun nodo. CLI, Console e aggiornamento locale utilizzano quindi gli stessi contratti dell'owner, lo stesso ambito attestato del database e le stesse regole di compatibilità delle migrazioni. Un worker standalone controlla il proprio registro SQLite; un controller o un worker registrato controlla anche il registro PostgreSQL. Metadati di checksum compatibili richiedono un guardian in grado di verificarli. Le modifiche effettive allo schema richiedono comunque la transizione separata del database; la flotta non applica migrazioni né aggira un rifiuto del guardian. Il supervisore rivalida le identità del candidato e di produzione al momento dell'applicazione del piano esaminato.

Per un guardian più datato, qualificane la transizione su Linux nativo prima della finestra di manutenzione. Esegui la fixture del repository su un host nativo isolato oppure utilizza il workflow **Qualify a managed backend handoff** con i commit completi di servizio e candidato e la versione esatta di Node di destinazione. La pubblicazione su GitHub e npm non è necessaria per la qualificazione da sorgenti locali verificati. Il risultato deve identificare gli artefatti esatti e i ruoli di runtime sottoposti a test; un test eseguito esclusivamente in container non qualifica la supervisione nativa dei servizi. Il test avvia un'applicazione, sostituisce il guardian, verifica l'identità dell'owner ed esercita un aggiornamento del backend e il relativo rollback controllando al contempo le richieste e i log dell'applicazione.
Lo scenario nativo completo aggiorna prima il guardian, quindi verifica la sostituzione e il rollback del backend sotto tale guardian, il ripristino da crash e il rollback del guardian con un coordinatore interrotto. Lo scenario separato `--backend-only` mantiene deliberatamente il guardian originale e qualifica soltanto quell'operazione più ristretta.

La stessa fixture nativa qualifica anche la sostituzione dell'execution owner tramite `--owner-roundtrip`. Verifica che il footprint esaminato contenga esattamente la propria applicazione contatore privata e nessun container gestito dall'owner, quindi utilizza il normale arresto dello stack vincolato al digest. La stessa operazione funziona con il vecchio backend mantenuto e con il candidato; questa fixture non qualifica l'estensione separata di mantenimento dell'infrastruttura. Conferma l'arresto pulito del vecchio owner, seleziona il candidato tramite la CLI pubblica e riavvia i servizi di test univoci del sistema operativo. Lo stack deve rimanere fermo fino a un avvio esplicito. La fixture ripete la sequenza per il rollback, confronta esattamente il registro delle migrazioni esistente e controlla che ogni processo di test registrato sia terminato. Il registro del producer viene confrontato con le righe di log persistenti su SQLite attraverso entrambi i cambi di owner: timestamp e testo multilinea devono corrispondere, senza perdite né duplicati. Ciascun servizio privato Linux di owner/guardian è limitato a 2 GiB di memoria, una CPU e 128 task, inclusi i suoi discendenti.
Questo scenario richiede una pausa dell'applicazione in un'installazione reale; un handoff del backend riuscito non qualifica la sostituzione dell'owner.

L'execution owner, il guardian e il backend in servizio possono utilizzare tre runtime diversi. Osserva ciascun ruolo in modo indipendente e qualifica la combinazione esatta con `--initial-guardian` e `--initial-backend`; entrambi utilizzano per impostazione predefinita l'artefatto dell'owner quando omessi. Il rollback ripristina ciascun ruolo originale. Ad esempio, dalla root del repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Per esercitare uno stack di sviluppo e una release applicativa fissata attraverso la stessa sostituzione dell'owner, aggiungi `--application-sdk <installed-package>` e `--application-sdk-commit <full-sha>` al comando. Prendi lo SHA dalla release applicativa esaminata. Prima di creare i servizi, la fixture verifica il nome del pacchetto installato, il timbro di build pulito e il commit. Il risultato registra il commit del framework applicativo insieme al commit e all'hash dell'artefatto dell'execution owner. Ciò supporta un SDK applicativo rilasciato indipendentemente dal controller.

Utilizza artefatti usa e getta sigillati compilati per l'host e per la sua versione esatta di Node. La fixture utilizza dati applicativi privati e job launchd/systemd univoci. Linux richiede i permessi per creare i propri servizi di sistema isolati. La qualificazione nativa su GitHub include la sostituzione dell'owner e il rollback con le versioni precedente e candidata selezionate; un owner in servizio con versionamento separato richiede comunque la verifica della propria combinazione esatta di ruoli prima dell'attivazione.

Per un progetto che necessita di un controller MASTER, utilizza la stessa fixture con `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Si tratta di una modalità separata rispetto a `--owner-roundtrip` e `--backend-only`. Il file JSON deve essere di proprietà dell'utente, regolare, con permessi 0600 e contenere valori espliciti `port` e `httpPort`. Prepara un database PostgreSQL di loopback separato e passane l'URL tramite `OMNITRON_DATABASE_URL`. Lo scenario esporta `managedMasterScenario(context)`, utilizza `context.createClient()` per i servizi pubblici, registra i propri PID figli con `context.track(...)` e restituisce `{ success: true }` solo dopo che le sue asserzioni sono state superate. La fixture comune gestisce il ciclo di vita e la pulizia nativi di owner/guardian; lo scenario non deve avviare un altro demone anonimo né duplicare le migrazioni. Le fixture esterne di database/store restano responsabilità del chiamante. Un `DOCKER_HOST` Unix esplicito viene inoltrato al runtime nativo azzerando i selettori di contesto/TLS Docker concorrenti.

I file unit del sistema operativo della fixture vengono creati in modo esclusivo e tracciati per identità, contenuto e permessi. Un piano del guardian verificato autorizza soltanto la sua sostituzione esatta; la pulizia rifiuta un file sostituito. Ciò protegge i servizi non correlati anche quando la configurazione o la transizione viene interrotta. Si tratta di strumenti di qualificazione isolati, non di un percorso alternativo di attivazione in produzione.

Una sonda di disponibilità fallita registra la propria fase di transizione, i risultati e le durate separati di HTTP e owner-RPC, le identità dei processi restituite e il ritardo dell'event-loop dell'osservatore. Ispeziona `availability-probe-failed` nell'output dell'esecuzione e `probe-failures.jsonl` nella directory della fixture conservata. L'applicazione segnala inoltre scritture lente dell'evidenza dei log attesi dalla fixture. `availability-final` e il file conservato `availability-summary.json` mantengono i conteggi delle sonde anche quando una fase successiva fallisce. Il coordinatore interrotto conserva il proprio stdout, stderr ed errore terminale in `coordinator-result.json`; il suo budget di checkpoint di 180 secondi include la verifica completa dell'artefatto. Il fallimento di un processo figlio viene segnalato immediatamente anziché essere ritentato come controllo di readiness. Le scadenze delle sonde HTTP e RPC rimangono invariate. Un fallimento di disponibilità rifiuta comunque la qualificazione anche quando le transizioni del ciclo di vita riescono; la conservazione completa dei log è un controllo separato.
Utilizza la [procedura di transizione del guardian](#updating-the-guardian) per l'installazione una tantum. L'handoff della flotta inizia solo dopo che il guardian supporta il protocollo. Il primo runtime di gestione deve essere installato tramite un percorso nativo qualificato separatamente, anziché chiedere a un guardian più datato di eseguire un handoff della flotta non supportato.

### Pubblicare il batch sul controller {#publish-the-batch-to-the-controller}

Compila e qualifica lo stesso commit Git pulito per ciascuna architettura Linux distinta e versione esatta di Node presente nella flotta. Importa le directory sigillate sotto l'account del demone del controller. Una pipeline di rilascio può eseguire questo passaggio una volta per variante. Più server possono riutilizzare la stessa build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Il catalogo privato registra il commit sorgente, la piattaforma target e la versione di Node, lo SHA-256 del runtime, lo SHA-256 dell'archivio compresso e il numero di byte. Un'importazione ripetuta della stessa build è sicura. Un runtime diverso per lo stesso commit e target richiede la risoluzione della discrepanza di build. Il publisher può ammettere architetture estranee senza eseguire il binario Node contenuto. Solo il publisher locale può fornire percorsi del filesystem.

Il nodo ricevente convalida le voci dell'archivio prima dell'estrazione e ripristina i permessi di ciascun file regolare convalidato prima di verificare l'hash del runtime sigillato. I bit di esecuzione rimangono identici anche quando il servizio utilizza `umask 077`; il ricevente non modifica la maschera dell'intero processo. Bit di modalità speciali, voci scrivibili da gruppo o altri utenti, collegamenti esterni alla struttura dell'archivio convalidata e cambi di proprietà vengono rifiutati. La distribuzione non modifica il runtime selezionato né avvia un backend.

### Distribuire, esaminare e attivare {#distribute-review-and-activate}

Per un canary seguito dalla produzione, sostituisci il commit effettivo di 40 caratteri e i nomi dei nodi registrati. Senza argomenti per i nodi, il controller seleziona tutti i nodi remoti registrati in ordine alfabetico per nome. Il controller locale dispone della propria procedura di handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Per un batch qualificato in una finestra pianificata, distribuzione, qualificazione e attivazione possono essere richieste con un unico comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Con `--stage`, il controller abbina ciascun runtime in servizio a una variante esatta del catalogo, la trasferisce tramite la connessione SSH registrata e chiede all'installazione ricevente di verificarla e archiviarla. Lo staging preserva la selezione attiva. Ometti `--stage` per ispezionare le build già installate tramite `omnitron backend install <runtime>`. Un singolo target bloccato impedisce l'attivazione dell'intero piano. Un piano riuscito registra l'artefatto di rollback esatto, il candidato, la revisione della selezione corrente, il PID del backend, l'owner e l'inventario delle applicazioni. Vincola inoltre il digest della configurazione effettiva nonché gli ID e le revisioni esatti delle operazioni di backup. CLI e Console mostrano tali permessi di annullamento prima dell'applicazione; gli archivi di backup completati vengono conservati.

Nella Console, apri **Nodes → Managed backend updates → Plan update**. Scegli un commit del catalogo e seleziona i server nell'ordine canary, oppure scegli esplicitamente **All registered remote nodes**. Una selezione vuota non autorizza l'intera flotta. Abilita **Stage from controller catalog** se è richiesta la distribuzione. Esamina i risultati per singolo server e scegli **Apply reviewed plan**. Il parametro `?rollout=<plan-id>` dell'URL di Nodes e `fleet rollout status <plan-id>` fanno riferimento alla stessa operazione persistita. CLI e Console mostrano lo stato complessivo del batch e l'esito di ciascun target. Se la preparazione è bloccata, ispeziona il target interessato nella Console oppure il relativo `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Il motivo descrive il controllo fallito. Ad esempio, se il guardian segnala un'operazione in corso, ispeziona tale operazione prima di preparare un nuovo piano. La ricevuta originale rimane disponibile sotto il proprio ID.

Il pannello avanzato del bundle sorgente del workspace segnala un'operazione legacy separata.
Dopo ciascun handoff riuscito, il controller verifica la readiness dell'applicazione e l'identità dell'owner e prosegue con il server successivo. Se la tua procedura di accettazione richiede anche l'avanzamento di un watermark di replica, il buon esito di una transazione pubblica o l'ispezione del risultato da parte di un operatore, utilizza un piano dedicato per il canary. Completa tale verifica prima di inviare un secondo piano per i server rimanenti. Le sessioni amministrative possono preparare, avviare e riconciliare un rollout. L'accesso in lettura consente agli operatori e ai visualizzatori di seguire l'avanzamento. Ciascuna operazione sul server ricontrolla l'autorizzazione dell'amministratore che l'ha avviata.

Una rotazione sana del pool può modificare un PID o un digest dell'inventario dopo la qualificazione. Se l'invio (dispatch) non è iniziato, crea un nuovo piano ed esamina le nuove identità aggiornate. Conserva la ricevuta originale per scopi di audit. Un rifiuto per stato obsoleto non costituisce prova che sia avvenuta un'attivazione o che sia stato eseguito un rollback. Dopo l'invio, ispeziona l'ID originale. Segui un'operazione ancora in esecuzione e riconcilia un esito incerto prima di creare un altro piano.

Il ripristino automatico segue la concessione del controller dimostrata dal successore e preserva la configurazione esaminata. La sua lista di annullamento è vuota: il rollback non può annullare i backup avviati dopo la revisione originale. Un nuovo tentativo attivo deve terminare prima che il rollback possa svuotare le operazioni. I piani storici privi di ammissione di backup esaminata rimangono leggibili, ma non possono essere attivati; prepara un nuovo piano per il protocollo corrente.

### Invertire un nodo accettato {#reverse-an-accepted-node}

Inverti un target sano e accettato con successo utilizzando un nuovo ID di piano. Indica
esattamente un nodo e usa il suo commit sorgente completo precedente. Il runtime conservato
è già installato, quindi ometti `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Ispeziona il JSON prima di applicarlo. Conferma la presenza di esattamente un target
pronto e verifica che identità e PID del proprietario siano invariati. Il campo `previous`
deve corrispondere al runtime accettato. Il campo `candidate` deve corrispondere all'hash
SHA-256 completo salvato per quel nodo nella ricevuta di avanzamento. Il JSON espone
gli hash completi.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se la readiness è degradata, interrompi ulteriori aggiornamenti e ispeziona selezione,
proprietario e inventario. Riconcilia prima un'eventuale ricevuta incerta. La riconciliazione
osserva l'esito senza invertirlo. Un piano inverso rifiutato richiede una procedura di
ripristino con fencing esaminata separatamente.

### Seguire un batch o recuperare un passaggio di consegne interrotto {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La pianificazione restituisce un ID mentre la qualificazione prosegue. Con `--apply`,
la CLI attende il completamento della qualificazione prima di inviare l'identità
esaminata. Usa `--json` per l'automazione e `--request-id <uuid>` quando un chiamante
necessita di pianificazione idempotente. Lo stesso ID vincola il commit richiesto, la
selezione dei nodi e la scelta di staging. La chiusura di un client dopo l'invio lascia
il lavoro accettato sul controller.

In caso di errore di attivazione, il controller interrompe l'invio ai nodi successivi e
registra l'esito osservato. Prima dell'invio, un rifiuto lascia al suo posto l'istanza corrente.
Un target `failed` può indicare che il runtime originale, il PID e la revisione di selezione
sono rimasti invariati. Un target `rolled-back` richiede la prova dell'avvenuta attivazione
seguita dal ritorno al runtime precedente fissato. La semplice presenza dell'artefatto
precedente non dimostra un rollback.

Un candidato confermato con verifica di readiness fallita può essere restituito quando il
guardian verifica ancora la proprietà. I nodi completati con successo in precedenza mantengono
le rispettive versioni accettate. Un batch può quindi risultare `failed` mentre un target
precedente è `succeeded` e i target successivi non sono mai stati inviati. La CLI e la
Console conservano questi esiti per singolo target, incluso il risultato autorevole della
riconciliazione mentre una lettura successiva non è disponibile.

Una ricevuta `uncertain` successiva all'invio blocca un nuovo rollout finché la riconciliazione
non verifica le evidenze dal vivo. La riconciliazione osserva il nodo senza rieseguire il
passaggio di consegne né riparare un'applicazione non sana. Se non è possibile dimostrare
l'identità, l'operazione rimane incerta. Dopo aver esaminato un risultato terminale, crea
un nuovo piano per gli eventuali nodi rimanenti.

I cluster multi-controller con elezione del leader richiedono un fencing lato destinatario
tra i leader; questo workflow rifiuta l'invio in tale configurazione. L'aggiornamento
del proprietario dell'esecuzione, la modifica delle versioni di Node o l'applicazione di modifiche allo
schema richiedono ciascuno una transizione qualificata separatamente. Il container locale
della Console segue la procedura di pubblicazione del proprio controller.

### Preservazione del file di unit del servizio {#service-unit-file-preservation}

Il ripristino di systemd preserva il proprietario e i bit di permesso del file di servizio
esaminato, anche in presenza di una umask di processo restrittiva. Scrive un file regolare
temporaneo esclusivo, ne esegue il flush, ricontrolla l'identità e il contenuto originali,
quindi sostituisce atomicamente il file ed esegue il flush della relativa directory. Un
symlink in uno dei due percorsi o una modifica concorrente causano il rifiuto della
sostituzione anziché seguire il collegamento.
