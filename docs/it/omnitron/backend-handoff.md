---
id: "it/omnitron/backend-handoff"
slug: "/it/docs/omnitron/backend-handoff"
title: "Sostituzione del backend"
description: "Sostituire un control plane mentre un owner residente mantiene i processi delle applicazioni."
locale: "it"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "3f7f3cc649e155fc"
---

# Sostituzione del backend {#backend-replacement}

L'esecuzione residente separa il backend dal processo che detiene le applicazioni. `omnitron backend upgrade` sostituisce il backend mentre l'owner residente mantiene i PID delle applicazioni, i pool, le rotte della topologia locale, i watcher e l'acquisizione dei log su disco. Le richieste della CLI e della Console si mettono in pausa durante la sostituzione e si riconnettono al termine; non si tratta di una disponibilità ininterrotta del control plane.

L'esecuzione residente è opt-in su POSIX. Supporta il funzionamento non gestito e servizi del sistema operativo separati per l'execution owner e il backend guardian. Un layout legacy a servizio singolo viene rifiutato: il distacco di un processo figlio non stabilisce una titolarità indipendente del servizio. La sostituzione dell'owner o del suo runtime Node richiede comunque una finestra di manutenzione delle applicazioni.

Per un'introduzione visiva alla terminologia di owner, guardian, topologia dei nodi e Console,
inizia con [la guida all'architettura](./architecture.md).

## Scegliere il meccanismo di aggiornamento {#choose-the-update-mechanism}

| Scopo | Punto di ingresso | Limite |
| --- | --- | --- |
| Aggiornare la supervisione locale, la Console e gli stack registrati | `runtime update prepare` / `apply` | Esamina il piano locale completo e può riavviare le applicazioni elencate; vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates). |
| Sostituire il backend residente locale | `backend upgrade <sealed-dist>` tramite il proprio supervisore locale | Mantiene l'owner e i processi delle applicazioni. La fleet non può aggiornare il controller che avvia l'operazione. |
| Sostituire i backend gestiti remoti | `fleet rollout` o Console **Nodes → Managed backend updates** | Utilizza build sigillate e un'unica ricevuta durevole condivisa tra CLI e Console. |
| Eseguire il bootstrap di un guardian indipendente precedente | `backend guardian prepare` nativo e `apply` revisionato | Una finestra separata e qualificata prima di utilizzare `kernelHandoff@1`. Mantiene il backend e l'owner selezionati. |
| Sostituire il bundle del workspace di un host accoppiato | `fleet upgrade` o Console **Advanced · workspace source bundle upgrades** | Utilizza il contratto legacy host/app e può riavviare le applicazioni. Gli host supervisionati in modo indipendente richiedono il percorso gestito per il backend. |

La prima transizione da un demone accoppiato a un owner indipendente richiede comunque
una finestra di manutenzione delle applicazioni. Né un piano di fleet né un aggiornamento del guardian
trasferisce la titolarità delle applicazioni a un nuovo processo owner.

Per un aggiornamento del runtime locale, lo stato di salute di ciascuna applicazione registrato da `prepare` rimane
la soglia minima di accettazione durante `apply` e l'accettazione finale. Un nuovo controllo che rilevi uno stato peggiore
rifiuta l'aggiornamento prima dell'ammissione o delle modifiche ai processi e lascia intatto il piano
revisionato. Uno stato di salute migliore, da solo, non modifica il digest della revisione. Continuano a valere
i controlli su generazione, configurazione, ruoli del runtime e infrastruttura; una rotazione di un worker
può comunque invalidare la generazione o l'inventario revisionati.

L'accettazione finale copre tutti i ruoli, la readiness delle applicazioni, i source watch, gli avvii
mantenuti, la Console e l'infrastruttura nativa entro un'unica scadenza di osservazione.
La readiness transitoria all'avvio differisce da una titolarità in conflitto e da un risultato
sconosciuto. Un'osservazione scaduta o persa preserva la ricevuta non confermata; usa
`runtime update reconcile <digest>` per accettare un candidato attivo completamente osservato
senza un ulteriore riavvio. Vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates)
per i criteri decisionali e i comandi di ripristino.

L'installazione del servizio nativo termina prima che l'RPC del backend sia pronta. Durante
l'osservazione revisionata dell'avvio, lo `status` JSON segnala `DAEMON_UNAVAILABLE` e
un'assenza strutturata (`stopped`, `stale`, `silent` o `unknown`). I primi tre stati
restano in sospeso entro la scadenza condivisa; errori di trasporto sconosciuti e
identità in conflitto interrompono l'accettazione. L'assenza di RPC non viene mai considerata un successo
né un'autorizzazione ad avviare un altro owner.

Sul branch `main` attuale, l'avvio a freddo gestisce la creazione della Console tramite lo stesso servizio di ciclo di vita
dei comandi CLI espliciti. Il piano revisionato seleziona la Console di destinazione
per un aggiornamento e l'esatta Console precedente per il ripristino, anche quando il
backend temporaneo di ripristino ha un'altra versione. Una Console precedentemente disabilitata
rimane disabilitata. L'aggiornamento del runtime osserva questo risultato invece di avviare un
`webapp start` concorrente. Gli handoff a caldo del backend mantengono la Console attiva.
Quando il ripristino necessita di asset della Console provenienti da una release diversa, il cold starter
deve dichiarare `coldConsoleProtocol: 1`. Il ripristino verifica tale capacità e
l'artefatto Console conservato prima di arrestare il candidato; uno starter precedente non supportato
lascia la ricevuta e i processi disponibili per l'ispezione.

Il ripristino deve funzionare anche quando il backend non è mai diventato pronto. `xec update local-stage`
compila e installa una CLI di riparazione sigillata senza selezionarla né richiedere un backend
attivo. Questa CLI può ripristinare una ricevuta esatta precedente senza attivare il proprio runtime. Su
macOS, un percorso di ripristino ristretto verifica in modo indipendente un owner candidato vuoto, inattivo e non reclamato,
il relativo guardian, l'artefatto selezionato e le evidenze dei processi nativi.
Registra quell'owner in dismissione prima di arrestarne i servizi, quindi utilizza il
ripristino del piano originale. Un backend attivo, un'applicazione, un worker, un'operazione
in sospeso o un'identità di processo sconosciuta rifiutano questo percorso. La ricevuta non viene mai
modificata manualmente e i normali controlli di ripristino per il backend attivo rimangono attivi.

L'ammissione dei backup nell'aggiornamento locale segue la ricevuta nativa durevole attraverso la
sostituzione e il ripristino del backend. Le pianificazioni riprendono dopo che una ricevuta terminale è stata
resa persistente, senza una notifica di rilascio separata. Le operazioni di backup sconosciute
mantengono i propri claim sulle risorse; un aggiornamento del runtime completato non le risolve.

Verifica che lo strumento di aggiornamento in esecuzione implementi questo contratto e ispeziona i
ruoli del runtime osservati in modo indipendente;
preparare o installare un artefatto da solo non lo attiva.

## Compatibilità dell'owner {#owner-compatibility}

Un envelope RPC compatibile non implica un comportamento del ciclo di vita compatibile. Un backend
sigillato dichiara i contratti dell'owner che richiede; l'owner dichiara i
contratti che implementa. L'attuale contratto `stackControl@1` include l'intento
durevole dello stack, i fence di ammissione e la terminazione confermata dei processi.
L'arresto dello stack e l'ammissione all'avvio coprono lo stesso prefisso completo dello stack, incluse
le applicazioni mantenute con nomi annidati legacy. Watch e ripristino non possono riavviare
tale applicazione mentre il relativo stack padre è sottoposto a fence.

Il contratto opzionale dell'owner `executionScopes@1` riutilizza tale meccanismo durevole per
`{ project, stack, application? }`. Le operazioni private di Netron
`inspectExecution`, `stopExecution` e `enableExecution` vincolano l'arresto di un'applicazione
alla sua generazione di avvio e alla revisione dello stack padre. Un fence figlio sopravvive al
riavvio dell'owner; l'abilitazione del padre non può rimuoverlo. La ripresa del figlio richiede
la sua revisione di intento osservata. Il ripristino dello stack installato rifiuta un figlio
sottoposto separatamente a fence prima di avviare qualsiasi processo. Gli owner precedenti vengono rifiutati prima di qualsiasi modifica
a RPC o allo stato di ripristino.

Questo contratto è una primitiva dell'owner. L'operazione pubblica denominata `stop` continua a
controllare l'esecuzione corrente senza confermare questo fence figlio durevole; non deve
essere utilizzata per garantire l'esclusione dopo il ripristino all'avvio. Non esiste inoltre alcun selettore nella Console o
nella CLI per commutare una singola applicazione tra il proprio working tree e una release.
La sua attivazione richiede una transizione dell'owner, indipendentemente da un aggiornamento del backend.
Prima di effettuare il downgrade dell'owner, riconcilia esplicitamente i fence figli: un owner legacy
non li comprende.

Il contratto opzionale `stoppedStackReconciliation@1` consente a un avvio locale esplicito
dello stack di riconciliare il grafo completo delle applicazioni di uno stack arrestato, sia che
la sua sorgente sia una release selezionata sia che sia la configurazione di sviluppo registrata. L'owner
convalida la revisione padre corrente, ogni generazione mantenuta e
l'assenza di handle di processi attivi. Revoca i source watch obsoleti e ritira
solo le registrazioni assenti dal grafo selezionato. Log, archivi delle release,
infrastruttura e altri stack rimangono intatti. Arresto e riconciliazione condividono
un unico confine di esecuzione in corso; un avvio parallelo non può riaprire lo stack.

Il controller conferma la propria selezione della release SQLite dietro il fence
di arresto durevole. Una scrittura non riuscita, una risposta persa o un errore del watcher lascia lo stack sottoposto a fence
per l'ispezione e per un nuovo tentativo esplicito o un rollback. L'avvio/ripresa automatica non
ritira mai le registrazioni mantenute. Questo contratto è opzionale per l'handoff del backend;
gli owner precedenti continuano a supportare una composizione invariata dello stack e rifiutano una modifica del grafo
prima che il controller cambi la selezione. L'aggiornamento dell'owner stesso
richiede comunque una finestra di manutenzione delle applicazioni. Vedi
[modificare le applicazioni di uno stack locale](./releases.md#changing-a-local-stacks-applications).

Esegui la **CLI del candidato** con `backend upgrade <sealed-dist> --check` prima di
pianificare l'attivazione. Questo comando convalida l'identità e i contratti dell'owner dell'istanza selezionata
prima di delegare a un guardian o effettuare il drain del backend. Il controllo viene eseguito
nuovamente prima di preparare un handoff e il candidato verifica in modo indipendente il proprio
owner prima di acquisire il controllo. Un owner precedente privo di dichiarazione delle capacità
non può soddisfare un nuovo requisito. Anche una mancata corrispondenza di versione viene rifiutata; un numero di versione
più grande non è considerato retrocompatibile.

`backend status --json` espone `execution.ownerCapabilities`. Un campo assente
indica che il backend non segnala questi contratti; un oggetto vuoto indica che il suo
owner non ne ha dichiarato alcuno. `handoffSupported: true` descrive il meccanismo di trasferimento,
non la compatibilità con ogni futuro backend. Se un contratto richiesto è assente,
mantieni in esecuzione il backend corrente e prepara una transizione controllata dell'owner con
inventario delle applicazioni, budget di readiness e rollback. Non aggirare mai il rifiuto
sostituendo i file attivi o modificando una capacità dichiarata.

Il preflight del candidato ha una scadenza di 30 secondi. I fallimenti conservano un codice
strutturato `BACKEND_PREFLIGHT_*` con l'hash del runtime, il PID figlio, il tempo trascorso, l'ultima
fase di caricamento segnalata, lo stato di uscita e uno stderr limitato. L'output JSON della CLI mantiene gli stessi
dettagli di errore trasportati su Netron. Un messaggio di avanzamento del caricamento è solo diagnostico:
l'ammissione richiede comunque una risposta di protocollo riuscita. Un timeout con fase
`not-reported` indica che non è stato ricevuto alcun avanzamento valido; non stabilisce una
causa specifica né giustifica l'attivazione del candidato.

Un aggiornamento a caldo richiede `backendHandoffReviewProtocol: 1` sul backend attivo
e sul relativo guardian. `--check --json` restituisce un'ammissione in sola lettura contenente
l'identità del controller, il digest della configurazione effettiva e gli esatti tentativi di backup.
Può ispezionare un backup di proprietà noto mentre il ripristino è `pending`; non
pubblica un certificato di pronto, non annulla il lavoro né autorizza la dismissione. Esiti
sconosciuti, ripristini e operazioni esterne bloccano comunque la revisione.

Un `backend upgrade` autonomo è un'operazione immediata: ottiene un'ammissione
nuova in quella stessa invocazione. Un `--check` separato è un'ispezione, non un'approvazione
salvata. I piani di fleet e local-sync mantengono la propria ammissione revisionata tra una chiamata e l'altra.

L'applicazione dell'ammissione utilizza i controlli di revisione compare-and-set del journal
delle operazioni di backup. Un tentativo revisionato completato viene osservato senza riesecuzione. Un nuovo
tentativo o una revisione attiva modificata richiede un nuovo piano. Dopo il drain, il
controller congela il proprio checkpoint e confronta il registro, le definizioni effettive,
le dichiarazioni dell'infrastruttura risolte e gli ID nativi, l'ambiente di esecuzione, il grant
dell'owner e l'inventario delle applicazioni con la revisione.
Il candidato verifica l'infrastruttura nativa rispetto a quell'esatto checkpoint congelato
prima della dismissione. Una conferma di preparazione persa non viene ritentata: ispeziona il
ticket originale e il checkpoint prima di continuare.

## Prima transizione {#first-transition}

Esegui `omnitron backend status --json` prima di pianificare un aggiornamento. `mode: coupled` significa che il backend possiede direttamente i propri worker. Quei fork e thread attivi non possono essere trasferiti a un altro processo padre senza alterarne il ciclo di vita. **La prima transizione richiede un riavvio controllato dell'applicazione.** Il comando di aggiornamento rifiuta un demone legacy prima di eseguire il drain o arrestare qualsiasi componente.

Durante una finestra di manutenzione approvata, preserva la configurazione attuale, le registrazioni dei progetti, l'inventario in esecuzione e la build precedente. Unisci quanto segue nella configurazione esistente del demone; non sostituirne le impostazioni di autenticazione o di accesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

La directory deve appartenere all'utente del demone, avere permessi `0700` ed essere sufficientemente breve per i percorsi dei socket Unix (il socket generato più lungo deve rientrare nei 100 byte). I checkpoint e i socket utilizzano `0600`. La configurazione deve essere serializzabile; gli hook eseguibili appartengono ai moduli di bootstrap dell'applicazione.

Avvia da un artefatto backend sigillato e verifica la salute dell'applicazione, la readiness, i PID figli, l'appartenenza al pool e l'integrità del runtime registrato. I worker di bootstrap dell'applicazione utilizzano l'adattatore Omnitron e l'istanza Titan installati dall'applicazione stessa, preservando l'identità DI indipendentemente dall'albero delle dipendenze del backend. Un adattatore incompatibile o mancante viene rifiutato con un errore esplicito.

## Build e sigillatura {#build-and-seal}

Compila ed esegui i test in un checkout separato o in una directory di staging. Non ricostruire mai le dipendenze sotto un'applicazione in esecuzione. L'albero dei sorgenti deve essere pulito e il backend deve contenere un `BUILD.json` valido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Il freezer copia la chiusura delle dipendenze runtime installate e l'eseguibile Node corrente in un nuovo albero di proprietà dell'account dell'istanza (copiando i pacchetti numerati con concorrenza a 4 vie, preservando il binario Node 22 e rifiutandosi di eseguire il merge in una directory radice esistente), riscrive i collegamenti dei pacchetti all'interno dell'artefatto e registra gli hash dei file in `RUNTIME.json`. Non esegue script di installazione, aggiornamenti di pacchetti o operazioni di rete. Gli argomenti opzionali `package=compiled-package-directory` selezionano pacchetti del workspace compilati esplicitamente; le loro versioni devono corrispondere al grafo installato. Conserva l'attuale artefatto sigillato per il rollback. Se il pacchetto include Console, il suo output completo deve essere presente in `webapp/dist/index.html`; una directory `webapp` parziale viene rifiutata. I pacchetti headless omettono la directory. Includi il frontend prima della sigillatura anziché modificare un artefatto già installato.

Utilizza l'eseguibile Node e la CLI dell'artefatto quando avvii tale release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Installazione permanente e avvio a freddo {#permanent-installation-and-cold-start}

`backend upgrade` installa sia la release candidata sia quella di rollback nello store permanente dell'istanza prima di eseguire il drain del backend. Ogni directory è indirizzata dal proprio SHA-256 completo sotto `$OMNITRON_HOME/runtime/releases/`. La copia non sposta né riscrive mai una release in esecuzione. L'eseguibile Node copiato, il backend e la chiusura delle dipendenze vengono rivalidati prima della pubblicazione e dell'esecuzione; una directory esistente con contenuti differenti viene rifiutata.

Il selettore di avvio è archiviato in modo transazionale in `runtime/state.db`, utilizzando lo state store esistente del demone con piena durabilità SQLite. Registra la release corrente, la release precedente, la revisione del selettore e una release del launcher fissata separatamente. Un lease di installazione esclusivo impedisce l'esecuzione concorrente di processi di upgrade o selettori; il lease di un installer terminato in modo anomalo può essere recuperato. L'avvio a freddo condivide tale lease fino al completamento dell'inizializzazione del demone, eliminando la race condition tra la selezione della versione e il file PID.

Dopo il primo aggiornamento riuscito, utilizza il punto di ingresso stabile:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Per un `OMNITRON_HOME` diverso, il launcher risiede nella directory `runtime/bin` di quell'istanza e mantiene il percorso dell'istanza. Segue la release selezionata e utilizza il Node proprio di quella release. Anche i normali percorsi di avvio in background (detached) e in primo piano rispettano il selettore. Un artefatto selezionato mancante, modificato o incompatibile genera un errore, mai un fallback implicito a un checkout dei sorgenti.

L'avvio in primo piano rilascia il lease di installazione dopo l'inizializzazione mantenendo in esecuzione il processo del demone. Un launcher che inoltra l'esecuzione al runtime selezionato attende tale processo e ne preserva il codice di uscita. La qualificazione della CLI nativa copre l'avvio detached, l'avvio installato in primo piano e l'inoltro da un altro runtime, inclusi lo shutdown tramite RPC e un'invocazione ripetuta su un demone già in esecuzione.

Per preparare un'installazione mentre il backend e l'execution owner sono arrestati:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` si limita a copiare e verificare. `select` rifiuta un backend o un owner in esecuzione, un'attivazione non completata e una transizione di migrazione incompatibile. Usa `upgrade` per un'installazione residente in esecuzione. La selezione di una release non riesegue un vecchio checkpoint di handoff: un normale avvio a freddo legge il registro dei progetti e la configurazione correnti. Un owner attivo con applicazioni esistenti richiede comunque un ripristino validato anziché una riconciliazione all'avvio.

L'intento di attivazione è reso durevole prima del ritiro; il selettore esegue il commit solo dopo i controlli di readiness pubblica e di identità delle applicazioni. Se il coordinatore muore o la pubblicazione fallisce, l'attivazione non completata blocca l'avvio a freddo. `backend recover` può verificare e confermare un successore già pronto senza avviare un secondo controller; in caso contrario, ripristina il rollback verificato dopo aver dimostrato che il backend è assente e che l'inventario dell'owner è invariato. La diagnostica amministrativa e il ripristino rimangono accessibili tramite il launcher stabile durante questo stato. Dopo un'attivazione riuscita, la release di gestione verificata diventa il bootstrap di ripristino; una candidata fallita non può sostituirla. Un successivo rollback a una versione legacy mantiene tale release di gestione idonea.

`execution/active-backend.json` rimane una ricevuta diagnostica. Il database di installazione funge da selettore di avvio. Non esiste alcuna eliminazione automatica delle release: conserva le release selezionata, di rollback e del launcher, nonché ogni artefatto ancora utilizzato da un owner o da un'applicazione. In particolare, l'installazione di un backend permanente non ricolloca un owner già in esecuzione dal suo artefatto originale.

## Sostituire il backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida sia l'artefatto candidato sia quello di rollback senza eseguire il drain delle richieste.
Ogni volta che è presente infrastruttura preservata (incluse le generazioni di gateway mantenute nei checkout dei progetti), la sostituzione verifica l'adozione di **entrambi** gli artefatti, candidato e rollback, prima di delegare a un guardian esistente e nuovamente rispetto al checkpoint congelato prima del ritiro, distinguendo i rifiuti dei container da quelli dei peer tramite codici di problema tipizzati (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `peer-unverified`, `peer-unhealthy`). `omnitron backend select <sha256> --check` segnala inoltre `directPairRestartProtocol: 1` quando è supportata la sostituzione diretta a freddo A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) per le app gestite dal controller come servizio utente che necessitano di una nuova distribuzione o di un'ispezione della ricevuta prima di un cambio di owner. L'attivazione ripete la validazione prima del ritiro. I file di migrazione del database modificati vengono rifiutati per impostazione predefinita. Un'espansione compatibile dello schema master richiede il piano separato ed esatto descritto di seguito. Una sostituzione ispeziona anche il journal delle migrazioni esistente tramite il runner Kysera condiviso di Omnitron prima di aprire l'ingress pubblico. Migrazioni pendenti, modificate o sconosciute non approvate impediscono la readiness; questo controllo non crea mai uno storico né applica migrazioni. I record legacy privi di checksum rimangono esplicitamente non verificati da `omnitron migrate verify --daemon`. L'applicazione separata di una migrazione non aggira il controllo di compatibilità dell'artefatto.

La sostituzione procede attraverso questi passaggi:

1. Rifiuta sessioni SSH attive, trasferimenti di file, pipeline e build di release. Esegue il drain delle chiamate RPC ammesse, delle operazioni sulle proprietà, dei task Netron e della riconciliazione dell'infrastruttura fino al completamento delle relative risposte.
2. Verifica e installa gli artefatti candidato e rollback; valida l'identità e le specifiche dei container nativi. Acquisisce la titolarità dei progetti, il backoff dei tentativi, la configurazione di monitoraggio e le identità delle applicazioni in un checkpoint privato.
3. Sospende il polling delle metriche e la valutazione degli avvisi. Completa la raccolta di eventuali campioni figli già richiesti e rende persistente il batch accettato. Attende che le attività di notifica già in corso si concludano. Una volta riusciti questi passaggi, registra la nuova concessione del controller prima di consentirne la prima mutazione. L'owner verifica l'epoca sulle scritture e sulle conferme.
4. Ritira esclusivamente i servizi del backend. L'owner continua a mantenere in esecuzione le applicazioni e a catturare i log.
5. Avvia il candidato e adotta l'infrastruttura esistente. Apre l'RPC pubblico e riprende il polling delle metriche non appena il candidato è pronto.
6. Verifica la readiness pubblica, l'identità dell'owner, l'epoca, i PID delle applicazioni, gli istanti di avvio e i conteggi dei riavvii. Solo allora completa il ritiro.

**Se l'handoff scade prima del ritiro.** Il backend in servizio riprende il polling.
Controlla `omnitron --json backend installation` per verificare l'eventuale presenza di un'attivazione non completata e
`omnitron --json status` per le generazioni dell'owner e delle applicazioni.
`omnitron --json metrics` mostra l'ultima scrittura confermata, i campioni in coda e
il conteggio di quelli scartati in questo processo.

Un backend in servizio compilato da `0f4b697b` o da un suo discendente segnala cosa stava
attendendo allo scadere del limite di 30 secondi. Ad esempio, `child metric sampling` identifica un
pull in sospeso, `metric storage flush` identifica la persistenza e
`writing the firing delivery receipt` identifica una scrittura su database dopo l'invio di un
avviso. `pendingSamples` e `writing` mostrano la coda delle metriche in quell'istante.
La persistenza delle metriche può terminare mentre una notifica è ancora in fase di consegna.
Le build precedenti segnalavano un unico timeout delle metriche per tutte queste attese.

Un pool può sostituire un worker dopo l'handoff secondo la propria normale politica di riciclo. Confronta innanzitutto l'inventario acquisito al momento del trasferimento. Per una variazione successiva del PID, abbina l'ID del worker nel log dell'owner al relativo motivo di riciclo (ad esempio, `max_lifetime`) e al suo codice di uscita.

Un candidato fallito viene arrestato e l'artefatto precedente viene avviato sotto una nuova epoca. Il rollback non riutilizza una vecchia concessione. L'impossibilità di dimostrare la conservazione dell'identità o dell'inventario interrompe il ripristino automatico anziché tentare di indovinare quali processi terminare o rilanciare.

Un servizio che ha fallito prima di creare un container può trasferire il proprio stato di errore quando l'ispezione Docker nativa conferma che il container è assente. Il checkpoint vincola tale assenza separatamente dal servizio desiderato e dal relativo errore; il candidato la verifica nuovamente e preserva il fallimento. Un demone Docker non disponibile non costituisce prova di assenza. Un container mancante precedentemente osservato, un'identità o specifica del container modificata o un checkpoint legacy privo di questa evidenza continuano a rifiutare il trasferimento. L'handoff non ripara l'infrastruttura né rende sano un servizio fallito.

### Verificare una ricevuta di mount precedente {#historical-mounts}

Alcuni backend meno recenti registravano i mount nell'ordine restituito da Docker.
Durante l'handoff il candidato controlla una volta ciascun container mantenuto. Se il
confronto canonico differisce, il candidato può confrontare la ricevuta precedente
completa rispetto alle stesse osservazioni nel loro ordine originale.
Non può mescolare formati di confronto tra servizi né provare ordinamenti alternativi.

Dopo una corrispondenza il monitor utilizza confronti canonici. Conserva l'approvazione
originale per il ripristino e controlla nuovamente le risorse al ritorno. Se mancano le
evidenze richieste, l'handoff si arresta. Un file di gateway modificato richiede un
[aggiornamento della configurazione revisionato](./releases.md#prepare-gateway) separato. Un container
in esecuzione da solo non può dimostrare quale configurazione abbiano caricato i suoi worker.

## Ripristino dopo un crash del backend {#recovery-after-a-backend-crash}

Un backend residente sigillato mantiene un journal di ripristino privato accanto al socket dell'owner, in `execution/recovery.db`. Riutilizza lo store SQLite del daemon con `synchronous=FULL`. Prima di modificare la contabilità dell'ownership, invalida in modo durevole il certificato precedente; una scrittura fallita rifiuta la mutazione. L'ultimo snapshot rimane disponibile privatamente per la diagnosi, ma non viene mai accettato come certificato di ripristino corrente.

Ogni cinque secondi, un backend in quiete legge il proprio owner, il registro dei progetti e la contabilità dell'infrastruttura senza svuotare l'ingress, effettuare il provisioning di container o mettere in pausa le applicazioni. Pubblica solo una generazione stabile priva di mutazioni di esecuzione o operazioni di ciclo di vita incompiute. Sessioni SSH attive, trasferimenti, pipeline e build impediscono la certificazione. Gli snapshot invariati non vengono riscritti. `execution.recovery` segnala `pending`, `ready` o `unavailable` insieme al motivo; un'operazione in sospeso non costituisce un guasto dello stato di salute dell'applicazione.

Eseguite `omnitron backend recover` senza checkpoint per ripristinare un backend andato in crash a partire dal suo certificato corrente. Il comando rifiuta un controller attivo, un'attivazione incompiuta, un artefatto selezionato non verificato o diverso, un registro dei progetti modificato esternamente, un grant owner/controller modificato o qualsiasi differenza nell'inventario delle applicazioni registrato. L'adozione dell'infrastruttura verifica le specifiche effettive dei container prima della disponibilità pubblica. Il ripristino ottiene un nuovo grant con fencing e utilizza lo stesso percorso di sostituzione validato di un aggiornamento pianificato; non riesegue mai l'avvio delle applicazioni né le migrazioni.

Un crash durante una mutazione può lasciare il ripristino privo di certificazione. Anche una modifica nell'inventario dei processi, incluso un riavvio dell'applicazione avvenuto dopo il certificato, richiede una riconciliazione anziché l'adozione automatica. Utilizzate il motivo segnalato e il journal privato per indagare; non arrestate un owner attivo per far superare il controllo. Se il ripristino stesso viene interrotto dopo aver preparato il proprio grant, l'installazione runtime registra il checkpoint di handoff esplicito per `omnitron backend recover /absolute/private/handoff-ID.json`.

Controlli aggiuntivi mirati per il ripristino e l'aggiornamento:

- **Rollback di un candidato certificato:** se un backend candidato ha già
  pubblicato il proprio certificato di ripristino prima che un controllo finale
  dell'inventario fallisse, visualizzate l'anteprima e applicate il rollback con
  `omnitron backend recover <checkpoint> --certified-candidate --check` e
  `--review <sha256>`.
- **Ripristino a freddo dallo stato corrente:** dopo che un writer sottoposto a
  revisione termina sotto un blocco `unconfirmed`, ispezionate
  `omnitron backend installation --recovery` (`userServiceBinding`) ed esaminate
  il ripristino con `omnitron backend recover --current-state --check` seguito da
  `--review <digest>`.
- **Checkpoint del guardian e aggiornamento pre-verificato:** preparate una
  sostituzione del guardian a partire da un checkpoint di ripristino esistente
  con `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  oppure eseguite un aggiornamento vincolato a un file di controllo salvato con
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Segnalazione dell'avanzamento, rivalidazione e sincronizzazione locale automatizzata:**
  impostate `OMNITRON_UPDATE_PROGRESS=1` per trasmettere su stderr eventi di
  avanzamento delimitati da newline durante `omnitron --json runtime update`.
  Per un ambito di sviluppo locale invariato, utilizzate
  `pnpm exec xec update local-auto --status` e
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (attende fino a 60s
  su ciascun lato eventuali certificati di ripristino transitori in stato
  `pending` con `code: 'execution-busy'` durante l'arresto/avvio; riutilizza un
  runtime installato verificato e il piano preparato corrispondente da un
  precedente `--dry-run`, compila il controller in modo incrementale tramite
  Turbo risolvendo al contempo il verificatore del controller dal proprio
  pacchetto e rispetta `OMNITRON_DEV_BUILD_ENV` per le variabili d'ambiente del
  compilatore esplicitamente incluse nella allowlist),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) quando si effettua il bridging di un
  backend locale precedente che precede il ripristino del riavvio del gateway di
  checkout, oppure `pnpm exec xec update deploy` /
  `pnpm exec xec host-update --direct` per gli aggiornamenti dell'host (inclusi
  gli handoff residenti del gestore utente Linux `kind: 'user'` predisposti con
  `xec host-operator --user-pair`, dove `verifyManagedBoot` riverifica ricevute
  installate, eseguibili, infrastruttura e alberi di rilascio attraverso i
  riavvii residenti).
- **Compatibilità del rollback di Studio e Flows:** prima di eseguire il rollback
  di un controller verso una release sigillata precedente, controllate
  `shared/controller-journal-formats.json` (`studioProviders: 1`) ed eseguite il
  drain o il fencing dei turni attivi del team Studio, delle sessioni
  concorrenti degli adapter e dei trasferimenti di flow peer; un controller più
  vecchio, antecedente a un formato del journal, non può riaprire in sicurezza
  record di stanza o di trasferimento di flow più recenti.

Il journal di per sé non installa un supervisore del sistema operativo né garantisce il ripristino in caso di guasto dell'owner o dell'host. La modalità non gestita richiede comunque che un operatore o un controller esterno invochi il ripristino dopo aver accertato che il backend non è più attivo.

## Supervisione indipendente del sistema operativo {#independent-os-supervision}

Con `executionHost.enabled`, `omnitron service install --prepare` scrive un piano revisionabile in `runtime/supervision-plan` senza arrestare i processi né caricare i servizi del sistema operativo. Il piano contiene la configurazione privata del runtime ed entrambe le definizioni di servizio. Per un backend attivo, la preparazione richiede il suo certificato di ripristino corrente e preleva l'ambiente da quel processo. Attende fino a 15 secondi un certificato in sospeso, rilasciando il lease di installazione tra un tentativo e l'altro in modo che il publisher possa avanzare. Ogni tentativo ripete i controlli di ammissione; il certificato deve corrispondere sia al PID del backend corrente sia al runtime selezionato. Una scadenza dell'attesa segnala il rifiuto concreto e non pubblica alcun piano parziale. Questa attesa non arresta mai i processi né aggira la convalida del ripristino. L'installazione conserva l'ambiente preparato durante la pausa invece di sostituirlo con i valori della shell che esegue l'installazione. Un owner attivo non gestito non può cambiare sul posto la titolarità del servizio del sistema operativo: completa uno spegnimento iniziale controllato prima di `omnitron service install`. L'installazione rifiuta un backend o un owner in esecuzione invece di arrestarli implicitamente.

Il piano predefinito vincola entrambi i ruoli al runtime selezionato. Per preparare un altro
owner installato, usa `omnitron service install --prepare --owner-runtime <sha256>`.
Il verificatore ordinario degli artefatti ne controlla i byte sigillati, la compatibilità nativa e le
capacità di esecuzione rispetto al backend selezionato. Il piano registra entrambi gli hash
e genera ciascun ruolo dal proprio eseguibile; l'installazione richiede gli stessi hash dell'owner
e del backend selezionato e lo stesso ambito di servizio. Ciò consente una combinazione di ripristino
esplicitamente qualificata senza modificare i file di servizio generati. Non stabilisce invece la compatibilità delle applicazioni o dello schema dei dati:
qualificali separatamente, incluse eventuali limitazioni del monitoraggio dei sorgenti.

Dopo aver arrestato l'istanza, ripeti `omnitron service install --prepare` per
esaminare un diverso owner installato o un nuovo backend selezionato. La preparazione convalida
la struttura del piano salvato, l'istanza, la directory di esecuzione, l'ambito di servizio e le
identità native dei ruoli. Copia esattamente l'ambiente privato salvato, inclusi i relativi
segreti, anche quando la shell di preparazione non dispone delle variabili corrispondenti. Un record
salvato non valido viene rifiutato; la preparazione non lo sostituisce con i valori predefiniti della shell.
Esamina il nuovo piano prima di procedere all'installazione. L'installazione continua a rifiutare selezioni
modificate di owner o backend finché una preparazione esplicita non abbia registrato tali associazioni.

La preparazione e l'installazione condividono il lock operativo del runtime. L'installazione richiede inoltre
che i job launchd siano scaricati, o che le unità systemd siano inattive senza alcun job in coda,
e ricontrolla le evidenze dei processi prima di scrivere i file attivi. Risultati sconosciuti delle interrogazioni
al sistema operativo causano il rifiuto dell'installazione. Per una finestra di manutenzione pianificata dell'owner, richiedi prima un certificato di ripristino
pronto, un guardian pronto senza operazioni in sospeso e una selezione del runtime consolidata;
un certificato può diventare pronto prima che un passaggio di consegne si concluda.

Per una finestra di manutenzione dell'owner, esamina e arresta ciascuno stack applicativo con
`stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi esegui la
stessa modalità con il relativo digest di revisione. Ciò mantiene database, cache, altri container dello stack,
titolarità e release selezionate, disabilitando in modo durevole la ripresa delle applicazioni
e bloccando gli avvii di watcher e ripristino. Conferma l'uscita dei processi e ogni
ricevuta per singolo nodo prima di arrestare i servizi nativi dell'owner. Non sostituire questa operazione
con un arresto completo dello stack quando il piano richiede che l'infrastruttura resti disponibile.
I soli container mantenuti non dimostrano la sicurezza del ripristino applicativo o dello schema dei dati;
qualifica separatamente le release esatte e il ripristino di dominio. Dopo aver verificato il nuovo owner,
avvia esplicitamente le release revisionate e controllane lo stato di salute. Un riavvio del backend
o dell'owner non deve annullare silenziosamente l'arresto di manutenzione.

L'owner viene eseguito in `dev.omnitron.owner` su macOS o in `omnitron-owner.service` su Linux. Il servizio demone esistente esegue un guardian, che detiene la titolarità di tutte le generazioni del backend. Utilizza le stesse funzioni di sostituzione e ripristino certificato della CLI. Gli aggiornamenti e il ripristino da CLI delegano tramite il suo socket Unix privato, così che un successore avviato da shell non possa sottrarsi alla supervisione del sistema operativo. L'identità di controllo privata del backend selezionato determina la home della sua istanza prima della ricerca del supervisore; un socket pubblico personalizzato non viene mai reindirizzato all'istanza predefinita della shell chiamante. Il ripristino ottiene l'istanza dal checkpoint convalidato o dal journal certificato e ne verifica la directory di esecuzione. Un guardian rifiuta l'aggiornamento o il ripristino di un'altra istanza. Nessun endpoint HTTP pubblico espone questo socket.

Un'ispezione periodica dello stato di salute del guardian non rappresenta un'operazione dell'operatore. Un singolo comando può prenotare l'ammissione mentre tale ispezione in sola lettura si conclude, per al massimo dieci secondi. Un secondo comando, un ripristino attivo o uno spegnimento vengono rifiutati. L'ammissione ripete i controlli di isolamento prima di iniziare il lavoro. Un comando scaduto per timeout non viene mai eseguito in seguito e `operationPending` include il comando prenotato. La correzione risiede nel guardian: sostituire solo il backend non può aggiornare il comportamento di ammissione di un guardian precedente.

Prima di accettare l'owner gestito, il backend verifica i PID principali nativi di launchd/systemd, il proprio processo padre guardian e, su Linux, cgroup separati per owner e backend. I soli flag di configurazione o d'ambiente non possono stabilire l'isolamento. I punti di ingresso dei servizi verificano il proprio artefatto vincolato prima di importare il runtime. I candidati backend restano nel gruppo di processi del guardian; l'owner e i processi applicativi restano nel proprio servizio separato.

Se un backend termina, il guardian lo ripristina esclusivamente da un checkpoint certificato o da un'attivazione interrotta registrata. Se il guardian termina, il sistema operativo lo riavvia e si applicano gli stessi controlli di titolarità. I tentativi di ripristino usano un backoff limitato e conservano il motivo quando lo stato non può essere dimostrato. `omnitron service status` legge la diagnostica del guardian anche mentre il backend non è disponibile; i file privati `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` forniscono le evidenze sottostanti. Un backend attivo non verificato non viene mai duplicato né terminato automaticamente.

Il servizio owner deliberatamente non si riavvia dopo un arresto anomalo durante lo stesso avvio dell'host. Alcune applicazioni classiche utilizzano gruppi di processi separati, quindi un nuovo owner non può presumere che tutti i processi del predecessore siano scomparsi. Una ricevuta durevole distingue tra spegnimento pulito, nuovo avvio dell'host e titolarità incerta. Riconcilia i processi superstiti prima del ripristino dell'owner; modificare la sola ricevuta non costituisce una riconciliazione. Un normale `omnitron down` arresta sia i servizi sia le applicazioni, e `omnitron up` li avvia nuovamente. I riavvii del solo backend da parte del sistema operativo mantengono le applicazioni quando è disponibile un checkpoint certificato.

Per l'ambito di sistema, esegui la preparazione come titolare non-root dell'istanza con `omnitron service install --scope system --prepare`, quindi fai installare da un amministratore i file unit revisionati nei percorsi indicati. Le unit di sistema specificano esplicitamente tale account. Non preparare il runtime applicativo come root né copiare segreti nelle direttive d'ambiente delle unit. Il record privato di supervisione conserva i valori d'ambiente richiesti dal runtime; le definizioni delle unit riportano solo il percorso dell'istanza.

### Migrazione di un nodo Linux esistente {#migrating-an-existing-linux-node}

Un demone accoppiato detiene la titolarità dei propri processi applicativi. La sua prima transizione verso servizi di sistema indipendenti richiede un riavvio controllato delle applicazioni. Le successive sostituzioni del **backend** mantengono l'owner, i PID delle applicazioni e i binding delle dipendenze del runtime. La sostituzione dell'owner stesso richiede comunque una finestra di manutenzione.

Prepara una copia sigillata utilizzando l'eseguibile Node e le dipendenze installate di quel nodo. Prima di arrestare qualsiasi componente, convalida i relativi reader di bootstrap delle applicazioni, lo stato di salute operativo, i permessi dei socket privati, l'identità del supervisore nativo e l'ambiente salvato. Salva la vecchia configurazione, le definizioni delle unit, le registrazioni dei progetti e i backup SQLite a caldo; prepara le nuove unit di owner/backend e una procedura concreta di rollback accanto all'installazione in esecuzione.

Una sostituzione dell'owner richiede anche verifiche di ripristino a freddo delle applicazioni in entrambe
le direzioni. Esegui l'ammissione ordinaria delle release rispetto alle registrazioni di progetto
effettive, agli input di configurazione e agli archivi selezionati per il candidato e per il
rollback. L'handle di avvio trattenuto da un'applicazione in esecuzione non dimostra che un
nuovo owner sia in grado di caricarne la release dopo la modifica di tali input. I soli controlli riusciti
del passaggio di consegne del backend non qualificano tale ripristino. Risolvi le divergenze delle dichiarazioni
prima della finestra di manutenzione; non aggirare la verifica dei digest durante il ripristino.

I processi figli di bootstrap e i pool utilizzano la `cwd` dichiarata dall'applicazione, ripiegando
sulla directory del progetto. I file persistenti appartengono a quella posizione o a una directory
dati configurata esplicitamente, mai al runtime sigillato dell'owner. Convalida questo
confine con processi figli reali; un hash del pacchetto invariato non giustifica
scritture impreviste in un albero di runtime installato.

Preserva l'account dell'istanza esistente, la sua home e i binding delle dipendenze applicative. Il passaggio di una vecchia installazione di proprietà di root a un altro account costituisce una migrazione separata: può influire sui file applicativi, sulle credenziali e sull'accesso ai container. Il flusso automatico `service install --prepare` continua a richiedere un account non-root per le nuove installazioni di sistema. Una migrazione revisionata da un amministratore di un'istanza esistente di proprietà di root deve mantenere esplicitamente tale identità e i percorsi privati di controllo; non autorizza un secondo demone né socket condivisi.

Durante la finestra approvata, disabilita il monitoraggio dei file, arresta le applicazioni in modo controllato, verifica che i relativi processi siano terminati e quindi dismetti il vecchio demone. Abilita l'esecuzione residente, seleziona il runtime sigillato e installa i due servizi con supervisione indipendente. Avvia l'owner prima del backend. Conferma l'inventario applicativo originale, lo stato di salute operativo, il certificato di ripristino pronto, i cgroup nativi separati e la consegna durevole dei log prima di procedere a un altro nodo.

Pianifica separatamente l'avvio dei processi e la prontezza di dominio. Un elaboratore di stream può risultare
online mentre ricostruisce una finestra di osservazione completa; una connessione sana
o un PID in esecuzione non costituiscono prova che i suoi output siano utilizzabili. Imposta il budget
di accettazione in base ai requisiti reali dei dati del carico di lavoro, alla latenza di avvio e alla cadenza di
campionamento. Ad esempio, una finestra di ingresso di cinque minuti può richiedere un ulteriore minuto intero
al confine della finestra. Un timeout generico di salute di quattro minuti forzerebbe un rollback
inutile e creerebbe una seconda lacuna in tale input.

Registra l'ultimo controllo in sospeso, il relativo motivo e il tempo di attesa trascorso. Una successiva
connessione riuscita sostituisce un errore di socket precedente nella diagnosi; non
segnalare quell'errore obsoleto quando il vero blocco è lo stato di salute del dominio. Conserva il
risultato di salute originale e trattieni gli output dipendenti finché non viene superato. Non
simulare mai la completezza, non riprodurre una previsione mancata né riavviare ripetutamente un collector
sano per eliminare un avviso sulla finestra dati. Includi gli stessi requisiti di prontezza
nella verifica del rollback. Se il ripristino del runtime è riuscito ma la prontezza dei dati
è in sospeso, segnala tali stati separatamente e verifica il ripristino prima di chiudere il
registro di manutenzione.

Il rollback ripristina la titolarità del servizio, la configurazione e il runtime conservato. Deve prima dimostrare che il nuovo owner e i suoi processi applicativi si siano arrestati. Mantieni i log appena scritti, le conferme di replica e i dati applicativi: non ripristinare su di essi uno snapshot SQLite precedente alla transizione. Conserva il runtime e i journal di esecuzione della transizione fallita a fini diagnostici.

Il deployment applicativo remoto riconosce un backend gestito sigillato e consolidato attraverso il runtime selezionato, il processo padre guardian nativo e i cgroup separati di owner e backend. Una selezione obsoleta o un processo non corrispondente viene rifiutato. Il flusso di lavoro accoppiato `fleet upgrade` rifiuta un nodo con supervisione indipendente prima di arrestare o riassociare qualsiasi applicazione. Usa `fleet rollout` per i backend gestiti remoti registrati e `backend upgrade <sealed-runtime>/packages/0/dist` per il supervisore locale. Mantieni i bundle di framework ancora referenziati dalle applicazioni.

## Metadati di checksum sulle migrazioni esistenti {#checksum-metadata-on-existing-migrations}

L'aggiunta di un checksum dichiarato a una migrazione procedurale esistente non ne modifica l'operazione sullo schema. Il controllo di compatibilità condiviso, utilizzato dalla selezione a freddo e dalla sostituzione del backend, ammette questa modifica solo quando tutti i file e le cartelle di migrazione sono invariati e la sintassi eseguibile del registro è identica dopo aver rimosso tali proprietà letterali di checksum. Nomi, ordine, binding `up`/`down` importati e riferimenti alle migrazioni SQL devono rimanere invariati. Voci dinamiche, corpi modificati, hook, istruzioni aggiuntive e sostituzione di un checksum già dichiarato vengono rifiutati. L'ispezione analizza i registri senza importarli né eseguire il codice di migrazione.

Un guardian precedente confronta ancora l'intero registro byte per byte. La CLI candidata spiega questa limitazione prima di eseguire qualsiasi draining. Utilizza la [transizione esistente del guardian](#updating-the-guardian) per installare un guardian con `migrationChecksumMetadata: 1`, mantenendo il backend selezionato, il proprietario dell'esecuzione e i processi dell'applicazione. Ripeti quindi `backend upgrade --check` e la transizione revisionata del backend. Ciò non richiede una sostituzione del proprietario; altre modifiche alle capacità del proprietario restano un'operazione di manutenzione separata.

Nessuna riga della cronologia delle migrazioni viene riscritta o adottata da questo controllo di compatibilità. I checksum storici nulli restano sconosciuti, inclusi i rispettivi tempi di esecuzione originali. Il rollback a un registro precedente può rimuovere le dichiarazioni di checksum, ma non rimuove mai i checksum registrati dal database. Quel runtime precedente potrebbe non essere in grado di verificare tali dichiarazioni; non deve essere segnalato come nuova prova di integrità. Un SQL o uno schema modificato richiede comunque il piano di schema separato descritto di seguito.

## Espansione compatibile dello schema {#compatible-schema-expansion}

Le modifiche allo schema e la sostituzione del backend sono operazioni separate. `omnitron backend schema prepare` legge il database del master in esecuzione e salva un piano privato; `omnitron backend schema apply` applica o riprende tale piano sotto lo stesso advisory lock di Kysera delle normali migrazioni di Omnitron.

Se il launcher attivo è precedente a questi comandi, invoca direttamente il candidato verificato: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. La sola installazione di un artefatto non lo seleziona né aggiorna il launcher in esecuzione. Dopo l'attivazione riuscita del backend, il launcher stabile utilizza la release selezionata.

Prima della preparazione, attiva un bridge di compatibilità che supporti il protocollo di espansione dello schema 1 mantenendo il registro delle migrazioni esistente. Per i servizi indipendenti, aggiorna il guardian a una release che comprenda i piani di schema. Entrambi i passaggi preservano il proprietario dell'esecuzione e i processi dell'applicazione. Un backend legacy privo del protocollo di compatibilità viene rifiutato.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La preparazione installa il candidato sigillato senza selezionarlo né eseguirlo come backend. A partire da Omnitron 0.4.13, utilizza la stessa verifica aggiornata della titolarità impiegata nel passaggio di consegne del backend: un backup noto e di proprietà locale può proseguire mentre il database viene ispezionato. Questa verifica non annulla il backup né certifica il ripristino. L'applicazione dello schema richiede comunque un certificato di ripristino inattivo aggiornato; nessuna istruzione DDL è autorizzata dalla sola preparazione. Il piano identifica entrambi gli hash completi dei runtime, l'istanza, il database PostgreSQL effettivo e l'identità dello schema, i corpi delle migrazioni invariati, il registro ordinato, gli esatti nuovi checksum, la cronologia attuale e il proprietario mantenuto. Non contiene alcuna password del database. Sono idonee solo le migrazioni dichiarate esplicitamente come espansioni retrocompatibili nella policy revisionata del candidato. Un nuovo nome di file da solo non è sufficiente. La policy pubblicata nella 0.4.13 copre gli esiti delle ricevute di replica, la cronologia delle metriche, i lease del cluster e i record nullable di ammissione alla pipeline. Ogni candidato dichiara le proprie espansioni supportate in `schema-expansion-policy.ts`. Un rollback del runtime mantiene le colonne additive e i relativi dati. Non deve eseguire una migrazione down distruttiva per cancellare richieste revisionate o cronologia di ripristino. Qualifica il runtime di rollback mantenuto rispetto allo schema espanso e alla relativa proiezione DTO pubblica.

L'applicazione verifica nuovamente l'istanza attiva e la selezione. Pubblica in modo durevole l'esatta ricevuta di compatibilità **prima** di eseguire il DDL, quindi controlla di nuovo la cronologia sulla connessione bloccata di Kysera. L'acquisizione dei lock del database è limitata a cinque secondi per lock e le singole istruzioni a sessanta secondi; un database bloccato produce un errore, non un'attesa illimitata sullo schema. Un'interruzione del coordinatore può lasciare un piano approvato: riesegui lo stesso comando `apply`. Le aggiunte già sottoposte a commit vengono riconosciute dai checksum registrati e non vengono rieseguite. Modifiche non correlate alla cronologia, drift, definizioni mancanti o un database diverso arrestano l'operazione.

Il journal del demone ora memorizza i nuovi checksum del contenuto tramite la colonna nullable di checksum di Kysera. I nomi esistenti, i timestamp e i checksum legacy sconosciuti restano invariati; ciò non attesta retroattivamente il codice sorgente precedente. L'ispezione in sola lettura non crea mai la colonna. Durante la configurazione delle migrazioni, Kysera la aggiunge mantenendo il proprio lock esistente. Il journal distribuito e l'identità del lock vengono mantenuti.

Un runtime di compatibilità accetta una cronologia di migrazioni futura solo quando una ricevuta privata corrisponde al proprio artefatto immutabile, ai corpi originali delle migrazioni, all'identità del database e a ogni checksum futuro osservato. Ciò supporta anche un riavvio a freddo dopo che una migrazione è stata sottoposta a commit ma il coordinatore si arresta prima di contrassegnare il piano come completato. Le righe future sconosciute o prive di checksum vengono rifiutate. Un runtime di compatibilità non può eseguire il rollback di migrazioni di cui non è proprietario.

Nelle build che contengono `d52ccdde`, l'avviso **Linux storage degraded** aggiunge la migrazione PostgreSQL `018_host_storage_alert` sul master e la migrazione `002_host_storage_alert` sui nodi SQLite. Prima dell'espansione, esegui un backend compatibile in grado di distinguere gli avvisi generati localmente dagli eventi ricevuti da un nodo autenticato. Omnitron verifica il writer mantenuto e il corpo esatto della migrazione. Un evento precedente la cui origine non può essere stabilita resta nella cronologia come non verificato. Il master associa il nuovo schema a entrambi i runtime sigillati nella propria ricevuta locale. Un nodo SQLite applica la propria migrazione all'avvio e può tornare a quel backend compatibile mantenendo intatta la propria cronologia locale.
[Diagnostica dello storage host](./diagnostics.md#host-storage-health)

Per tornare al bridge mantenuto, usa `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Lo schema rimane espanso. Sia l'aggiornamento sia il rollback rivalidano il piano applicato e il database; `--schema-plan` non è una forzatura generica di compatibilità. Conserva il piano, la ricevuta, l'indice delle ricevute ed entrambe le release sigillate finché il rollback rimane necessario.

A partire da Omnitron 0.4.13, un'istanza gestita arrestata può selezionare un runtime installato utilizzando la stessa evidenza applicata:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Il database viene ispezionato tramite l'ambiente gestito privato. Il binario di rollback originale rimane bloccato; un candidato corretto deve mantenere l'intero albero delle migrazioni master e nodo della destinazione. L'approvazione pubblicata, l'identità del database, l'ordine del registro, i checksum e la cronologia vengono rivalidati. L'ispezione utilizza sessioni PostgreSQL in sola lettura. Non implica alcun DDL né una nuova approvazione. Restano validi il normale requisito di servizio arrestato e la verifica dell'infrastruttura. Altri formati persistenti, come un backup sconosciuto revisionato, possono vietare indipendentemente un backend precedente anche quando il relativo schema SQL è compatibile.

Dopo un rollback a livello applicativo, lo schema additivo potrebbe essere già stato sottoposto a commit. Per un candidato corretto con **definizioni di migrazione identiche**, prepara un nuovo binding a partire dal piano mantenuto e applicato:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La preparazione verifica i runtime sigillati originali, l'identità del database, l'ordine del registro, i corpi delle migrazioni, i checksum e la cronologia completa delle esecuzioni. Mantiene la baseline originale; i checksum legacy sconosciuti restano sconosciuti. L'applicazione del nuovo binding acquisisce lo stesso lock di migrazione e non esegue alcun DDL quando l'espansione revisionata è già completa. Un piano incompiuto deve essere ripreso prima; una nuova migrazione, una cronologia modificata o un runtime di rollback estraneo vengono rifiutati. Il piano originale e la ricevuta restano disponibili per l'audit e il rollback.

Questo flusso di lavoro copre attualmente le espansioni PostgreSQL del master. Le transizioni SQLite dei nodi locali, le modifiche distruttive dello schema, i cambi di ordine e le modifiche ai corpi delle migrazioni già distribuite richiedono un rollout separato. Nessun endpoint pubblico della Console può eseguire piani di schema o artefatti locali.

## Aggiornamento del guardian {#updating-the-guardian}

`omnitron backend guardian` gestisce il guardian indipendentemente dalla selezione del backend e dall'execution owner. Per i servizi utente supportati e i servizi di sistema Linux qualificati di proprietà di root, `omnitron backend guardian prepare` salva un piano e `omnitron backend guardian apply` lo applica o lo riprende:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passare la root del runtime sigillato a `guardian prepare`, non la sua sottodirectory `packages/0/dist`. Quella directory compilata è l'input per `backend upgrade`; l'installer del guardian risolve i propri file dal manifest del runtime. Il rollback revisionato utilizza l'artefatto registrato di ciascun ruolo quando queste release differiscono.

Utilizzare un runtime di gestione che fornisca `--check`. Legge il piano preparato e ricontrolla il backend selezionato, l'owner, l'inventario, le operazioni in sospeso, la unit nativa e il limite di arresto Linux senza avviare la transizione. Verificare `phase: prepared` e `checked: true` prima dell'approvazione. Un piano completato restituisce la ricevuta precedente con `checked: false`, che non rappresenta un nuovo controllo di idoneità. L'applicazione esegue nuovamente i controlli sotto il lease di installazione.

Dopo aver esaminato le evidenze correnti, applicare separatamente lo stesso piano.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se il launcher installato è precedente a questi comandi, invocare direttamente l'eseguibile `node` del candidato e `packages/0/dist/cli/omnitron.js`. La preparazione verifica e installa il runtime di gestione sigillato, registra il file della unit caricata e le identità correnti di owner e applicazioni, e salva un piano privato. Non arresta i servizi. Il record contiene la configurazione di supervisione e la unit originali per il ripristino; non pubblicarne il contenuto.

Il backend attivo fornisce il percorso del proprio socket pubblico tramite il servizio di controllo privato autenticato. La lettura di questa configurazione non richiede un certificato di ripristino. Con `backupHandoffProtocol: 1`, il piano registra anche gli esatti tentativi di backup di proprietà locale che la transizione può annullare. La preparazione e `--check` ispezionano soltanto queste operazioni. I ripristini, gli esiti sconosciuti e le operazioni senza proprietà locale confermata restano bloccanti.

L'applicazione passa i riferimenti revisionati al normale handoff del backend. Prima della preparazione, e nuovamente rispetto al checkpoint congelato prima di ritirare il vecchio guardian, la transizione rivalida l'artefatto del backend selezionato e il contratto di adozione. Un tentativo già concluso viene osservato senza riproduzione; un tentativo attivo nuovo o modificato richiede un nuovo piano. Dopo il drain dei backup approvati, il backend ottiene il proprio checkpoint rigoroso e registra un intento di attivazione. Solo allora Omnitron arresta il job nativo del sistema operativo del guardian, ne sostituisce la unit e la configurazione privata e avvia il nuovo guardian. La release del backend esistente viene ripristinata con una nuova epoca del controller. I processi dell'owner e delle applicazioni restano nel proprio job separato. Le richieste di CLI e Console restano in pausa mentre il controllo del backend viene ripristinato.

Se la risposta della preparazione va persa, il piano rimane in stato `preparing` con un `prepareBinding` SHA-256 persistito che vincola ID del piano, hash del runtime, PID, revisione della selezione, grant del controller e digest di configurazione (cancellato in caso di interruzione). La prosecuzione dello stesso piano deve osservare il ticket originale del controller e il binding corrispondente; non ripete mai una preparazione priva di conferma né deduce il successo da una risposta mancante.

Un pool può riciclare un worker mentre un piano attende la revisione. Se il controllo in sola lettura rifiuta un inventario modificato prima del ritiro, preparare un nuovo piano ed esaminarne il nuovo PID e le nuove evidenze dell'inventario. Conservare la vecchia ricevuta. Una modifica successiva all'avvio della transizione richiede l'ispezione della fase e del checkpoint originali.

Il piano è riprendibile: eseguire lo stesso comando `apply` dopo un'interruzione del coordinatore. Rifiuta unit modificate, un owner diverso, un inventario delle applicazioni modificato o un'attivazione in conflitto. Un piano completato restituisce la ricevuta originale senza avviare un altro processo; utilizzare `omnitron backend status` per conoscere lo stato attuale. Per tornare a un guardian precedente, preparare un nuovo piano per il relativo runtime sigillato conservato. Non viene eseguita alcuna migrazione del database e i controlli di compatibilità del candidato backend rimangono attivi.

La sostituzione del guardian supporta i servizi utente launchd/systemd e i servizi di sistema Linux di proprietà di root con una unit caricata e arrestabile indipendentemente. Per l'ambito di sistema, la preparazione verifica la unit installata, il relativo eseguibile, la propagazione dell'arresto, gli hook e i drop-in. L'applicazione ricontrolla queste proprietà e preserva l'account, l'ambiente e la directory di lavoro della unit. Preparare ed esaminare un piano del guardian separato per le installazioni precedenti al fenced fleet handoff. L'aggiornamento del runtime dell'execution owner richiede ancora una finestra di manutenzione delle applicazioni.

Su Linux, il cgroup completo del guardian deve contenere esclusivamente il guardian e il backend registrati, senza discendenti occupati. Un rifiuto segnala il gruppo relativo e i PID attesi/osservati separatamente rispetto a uno stato del gruppo congelato o ambiguo. Un'ispezione dello stato di salute può avviare brevemente un altro processo nel gruppo root. Durante la preparazione, Omnitron può attendere fino a 1,5 secondi tra ispezioni complete quando entrambi i processi originali sono presenti. Verifica gli stessi tempi di vita dei processi e accetta il piano solo dopo che il processo aggiuntivo è uscito. Se il rifiuto persiste, ispezionare i PID segnalati. Un processo mancante, un discendente occupato o uno stato ambiguo del gruppo fanno fallire l'ispezione. La revisione e l'applicazione controllano immediatamente l'ambito corrente, incluso il controllo prima di arrestare la unit.

Il kernel definisce `cgroup.procs` come un insieme non ordinato di processi e può ripetere un PID durante una lettura. Il lettore normalizza l'ordinamento e le voci ripetute mantenendo il rifiuto rigoroso di processi aggiuntivi o mancanti. I tempi di vita dei processi, le identità degli eseguibili e l'appartenenza al cgroup vengono controllati due volte in modo indipendente; la normalizzazione non deroga a tali controlli. Vedere l'[interfaccia cgroup v2 di Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Il monitor dei checkpoint di ripristino riprova una volta dopo 250 ms in caso di snapshot occupato. Ciò evita di campionare ripetutamente un breve drain delle metriche nella stessa fase di un periodo condiviso di cinque secondi. Un owner occupato non viene mai certificato: generazione del controller, operazioni in corso e revisione della proprietà devono comunque concordare. Uno stato persistentemente occupato rimane `pending` e l'arresto del monitor annulla il nuovo tentativo pianificato.

## Limiti di arresto dell'owner {#owner-shutdown-boundaries}

L'aggiornamento dell'owner è un'operazione di manutenzione distinta dall'handoff del backend. Eseguire il drain delle applicazioni tramite il servizio privato di controllo dell'owner, verificare che i relativi PID siano terminati, richiedere l'arresto controllato dell'owner e attendere la sua ricevuta pulita durevole prima di scaricare o sostituire il servizio nativo. Un timeout costituisce una transizione fallita; non avviare un secondo owner né proseguire sull'host successivo.

Le nuove unit systemd dell'owner utilizzano `SendSIGKILL=no` mantenendo il proprio cgroup e `Restart=no`. Un timeout di arresto lascia i processi irrisolti per un ripristino esplicito; non autorizza un'interruzione forzata. Le unit già installate mantengono le vecchie impostazioni fino a un aggiornamento revisionato della unit. launchd mantiene il proprio timeout finito del sistema operativo: completare l'arresto controllato privato prima di scaricare il job, anziché impostare un timeout di arresto di sistema infinito.

L'owner registra le fasi di arresto (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Gli errori durante l'arresto delle applicazioni non saltano il tentativo finale di terminazione del process manager. Qualsiasi errore nell'arresto di un'applicazione, nel drain del manager, nella terminazione o nella fase di persistenza impedisce il rilascio di una ricevuta pulita; le chiamate di arresto ripetute mantengono tale esito fallito. I tempi di vita nativi dei PID e i gruppi di processi vuoti devono comunque essere verificati in modo indipendente. L'operazione pubblica `stopAll` delle applicazioni lascia il manager utilizzabile; solo il ciclo di vita dell'owner esegue il suo arresto terminale. Conservare una ricevuta non pulita e il journal nativo. Il ripristino richiede prove sul tempo di vita registrato dell'owner, sull'inventario delle applicazioni arrestate e sui gruppi di processi vuoti del sistema operativo; la modifica della sola ricevuta non costituisce mai una prova. Conservare tali evidenze e la ricevuta originale quando si registra una riconciliazione esplicita.

La riconciliazione esplicita dei crash supporta launchd su macOS e i servizi di sistema systemd su Linux. La CLI sigilla l'osservazione nativa prima di un drain approvato separatamente, quindi la verifica nuovamente prima di emettere una conferma monouso. La preparazione richiede che sia dimostrata l'assenza di tutte le identità precedenti registrate dell'owner e che non vi sia alcun socket attivo dell'owner. Un backend/guardian superstite e il relativo socket restano nell'inventario sigillato; non impediscono la preparazione di un piano revisionabile. Devono essere arrestati, insieme a tutti i processi e socket delle applicazioni registrate, prima della conferma. La preparazione non autorizza mai un drain né avvia un nuovo owner. L'owner sostitutivo verifica le stesse evidenze sotto un lock del kernel a descrittore ereditato (`lockf` su macOS, `flock` su Linux). L'uscita dell'helper lascia il lock mantenuto da Node; la morte del processo lo rilascia senza eliminare file di lock obsoleti. La ricevuta originale non pulita rimane intatta e un record di consumo durevole impedisce la riproduzione in caso di pubblicazione interrotta della conferma.

Le evidenze su macOS vincolano il dominio launchd e l'UUID della sessione di avvio, le identità di nascita dei PID, i discendenti osservati, i gruppi di processi mantenuti e i socket Unix della directory di esecuzione. Includono anche i worker non Node. I fence dell'host e del tempo di vita dei processi condividono lo stabile `kern.bootsessionuuid`; una variazione del testo legacy `kern.boottime` non costituisce mai prova di un riavvio. Una ricevuta legacy non pulita viene preservata e può essere vincolata all'UUID corrente solo mediante riconciliazione sigillata esplicita. Le ricevute di arresto legacy pulite restano valide per il normale avvio; l'assemblaggio dei log mantiene i writer legacy attivi non confrontabili. Le nascite dei processi sono raccolte in UTC tramite un unico contratto di identità condiviso per il ripristino dei log, le evidenze native dell'owner e il coordinamento del rollout. Un'identità legacy in ora locale rimane ambigua finché il relativo PID è vivo; la modifica del fuso orario dell'osservatore non può dimostrare la morte del processo né sbloccare un fence di aggiornamento. I nuovi piani di ripristino su macOS utilizzano il protocollo 2, quindi gli strumenti di ripristino precedenti li rifiutano anziché interpretare erroneamente l'identità UTC. Utilizzare lo strumento di ripristino e l'owner correnti per tale piano; un owner legacy richiede una procedura di ripristino compatibile esaminata separatamente. I journal di rollout mantengono un campo di nascita legacy nullo accanto al tempo di vita canonico, così che i backend più vecchi mantengano in modo conservativo un writer attivo durante il rollback. A differenza dei cgroup Linux, i gruppi di processi non possono rivelare un processo non registrato che si è staccato ed è stato riassegnato a un altro genitore prima dell'osservazione. Fornire la coorte registrata completa e verificare il drain in modo indipendente; osservazioni native incomplete rifiutano il ripristino. Il ripristino non invia mai segnali ai processi né ne adotta gli handle. Vedere la [procedura di ripristino da CLI](./cli.md#recover-after-an-execution-owner-crash).

## Modifica del routing dei log dell'owner {#changing-owner-log-routing}

Una unit launchd generata dall'attuale Omnitron conserva lo stdout strutturato insieme allo stderr; systemd utilizza il journal nativo. Vedere [journal di owner e supervisor](./observability.md#owner-and-supervisor-journals) per i percorsi e i limiti di conservazione. Le unit launchd generate in precedenza possono ancora contenere `StandardOutPath=/dev/null`.

Per una correzione relativa al solo logging, mantenere esattamente lo stesso runtime dell'owner, l'eseguibile Node, gli argomenti, l'ambiente e la policy di riavvio. Eseguire il backup della unit installata e modificarne soltanto la destinazione di stdout. Preparare il rollback prima di scaricare il job: modificare un file plist su disco non ripara da solo lo stdout dell'owner attivo. Arrestare in modo controllato il backend e l'owner, verificare la ricevuta pulita di arresto dell'owner, ricaricare il job corretto, quindi ripristinare il backend e l'esatto inventario delle applicazioni. Confermare che i nuovi record JSON e lo stderr raggiungano la destinazione. Se l'avvio o lo stato di salute delle applicazioni fallisce, arrestare in modo controllato i job candidati e ricaricare la unit salvata con lo stesso runtime fissato. Preservare i database e i dati degli esperimenti; non ripristinare uno snapshot obsoleto del database sopra nuove scritture. Un arresto incerto dell'owner richiede una riconciliazione, non l'avvio automatico di un secondo owner.

## Client RPC a lunga durata {#long-lived-rpc-clients}

Il backend si riconnette anche al proprietario di esecuzione residente dopo la rottura di un socket privato. Ogni connessione ricontrolla la proprietà e i permessi del socket, quindi verifica l'identità del proprietario prima di inviare cursori degli eventi trattenuti, conferme o mutazioni. Un proprietario diverso non viene mai adottato automaticamente. Il polling di osservazione utilizza il proprio trasporto con una scadenza di richiesta di quattro secondi; una richiesta di monitoraggio lenta non può accumulare poll abbandonati né interrompere un'operazione applicativa a lunga esecuzione. Un errore di conferma genera una diagnostica separata rispetto a un errore di osservazione. Entrambi si risolvono una volta che l'operazione corrispondente ha successo.

Le richieste di osservazione concorrenti condividono la stessa operazione in sospeso. L'attivazione del replay attende quell'operazione, inclusi persistenza e conferma, invece di restituire in anticipo perché un poll periodico è già in esecuzione. Una scrittura o conferma fallita lascia comunque dei record nel journal del proprietario e solleva la diagnostica di consegna; il solo completamento di un'osservazione non è prova di consegna durevole.

I client restituiti da `createDaemonClient()` e il client TCP della flotta si riconnettono alla chiamata successiva dopo una disconnessione del backend. Gli handle di servizio ottenuti con `client.service(name)` rimangono utilizzabili: ogni chiamata risolve il servizio rispetto alla connessione corrente. Netron continua a gestire discovery, serializzazione, proprietà remote e trasporto degli stream.

Chiamate `Netron.connect(address)` ripetute o concorrenti condividono un unico peer persistente su quell'istanza. Una sostituzione esplicita annulla una riconnessione pianificata obsoleta. Principal separati o connessioni con proprietà indipendente richiedono istanze Netron separate con ID univoci.

Gli handshake del trasporto binario hanno una durata limitata. La disconnessione rifiuta immediatamente una connessione non ancora completata; l'arresto di Netron annulla gli handshake in sospeso e i timer di riconnessione. Una disconnessione tardiva proveniente da una connessione precedente non può rimuovere un peer sostitutivo con la stessa identità.

Un'invocazione già inviata al momento del fallimento della connessione viene rifiutata immediatamente con `TransportLostError`, includendo il relativo `pendingPacketId`. Si tratta di un esito sconosciuto, non di un timeout della richiesta. **Non viene mai rieseguita automaticamente:** una risposta mancante non dimostra che una mutazione non sia stata commessa. Ispeziona l'ID dell'operazione o lo stato corrente prima di decidere se inviarla di nuovo. Gli stream live e i riferimenti appartenenti alla vecchia connessione devono essere riaperti dal rispettivo consumer.

Durante un passaggio di consegne ordinato, le nuove richieste e i nuovi task ricevono un rifiuto esplicito `SHUTTING_DOWN` mentre il lavoro già ammesso viene completato. Una disconnessione forzata può comunque lasciare una risposta non disponibile. La consegna dei log e delle metriche persistenti è un protocollo separato: journal e outbox trattengono gli ID originali finché non viene confermato un commit su database, così le conferme perse possono essere rieseguite in sicurezza. Consulta [acquisizione, persistenza e replay](./observability.md#capture-persistence-and-replay). Chiamate RPC generiche, stream live e gestori di eventi arbitrari non acquisiscono una consegna durevole da una riconnessione del trasporto.

Aggiorna i consumer a lunga durata a questo client prima di fare affidamento sulla sostituzione del backend. L'aggiornamento del backend non può sostituire il codice client già caricato in un altro processo; i consumer meno recenti che mantengono un proxy di servizio raw richiedono un riavvio controllato separato con la dipendenza aggiornata. Fissa tale dipendenza in modo indipendente dal backend, specialmente per le applicazioni con controlli di integrità runtime registrati.

## Probe su socket a breve durata {#short-lived-socket-probes}

Titan PM verifica i vecchi file socket Unix prima di valutarne la rimozione. Una connessione attiva rimane aperta fino al primo greeting del server, EOF o una scadenza limitata a 250 ms; solo un `ECONNREFUSED` esplicito su un vecchio percorso privo di proprietario consente la rimozione. Ciò evita di chiudere immediatamente prima che un'applicazione trattenuta invii il proprio greeting durante l'avvio del backend.

Netron annulla inoltre un greeting non ancora inviato quando la connessione si chiude e osserva il risultato della scrittura. Una chiusura prevista prima dell'handshake è un evento di debug; un fallimento di scrittura su una connessione aperta è un errore con `connectionId`, trasporto e `phase: handshake`. Non sopprimere tutti gli errori di scrittura del trasporto: una RPC applicativa fallita richiede la propria valutazione di consegna.

## Operazione interrotta {#interrupted-operation}

Controlla l'errore del comando originale e la directory privata di esecuzione prima di intervenire. Non stampare né pubblicare mai il contenuto dei checkpoint: includono la configurazione risolta e le variabili d'ambiente.

| Stato | Azione |
| --- | --- |
| Necessario stato in sola lettura mentre la RPC pubblica è inattiva | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` segnala fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` o `unconfirmed`) senza modificare lo stato |
| Preparato, il backend originale non si è ritirato | `omnitron backend abort /absolute/private/handoff-ID.json` lo riprende |
| Backend ritirato o candidato fallito; nessun backend attivo | `omnitron backend recover /absolute/private/handoff-ID.json` ripristina l'artefatto precedente con una nuova epoca |
| Il successore è pronto, ma la pubblicazione della selezione è stata interrotta | `backend recover` ne convalida artefatto, proprietario, epoca e inventario, quindi conferma quel processo esistente |
| Blocco `prepared` gestito per utente macOS dopo che il sorgente ripristinato ha pubblicato `ready` ed è uscito | `omnitron --json backend recover --certified-source --check`, quindi `--review <sha256>` per archiviare il blocco non confermato e autorizzare la continuazione sulla stessa release |
| Il marcatore del backend appartiene a un processo attivo non correlato o al backend attivo originale | Il ripristino rifiuta il subentro; ispezionalo oppure interrompi una preparazione che non si è ritirata |
| Proprietario terminato, inventario cambiato o checkpoint obsoleto | Il ripristino automatico è rifiutato; riconcilia lo stato effettivo dell'applicazione prima di pianificare la manutenzione |
| Commit del journal incerto | Il ripristino legge il grant durevole prima di preparare un'altra epoca |

I checkpoint di ripristino descrivono una particolare sostituzione, non un backup continuamente aggiornato dello stato del progetto. Non devono essere rieseguiti dopo modifiche non correlate alla configurazione o alle applicazioni.

Per le installazioni utente macOS gestite in cui il backend precedente è uscito mentre il proprietario rimaneva in `prepared`, il ripristino prepared-source richiede un guardian sostitutivo che annunci `preparedSourceRecoveryProtocol: 1`. La sostituzione del guardian verifica sia il PID terminato sia la supervisione launchd scaricata tra `bootout` e `bootstrap`, e registra `started` prima di `bootstrap` in modo che la ripresa di un passaggio interrotto non emetta mai chiamate `bootout` o `bootstrap` duplicate. In presenza di un blocco durevole, il guardian annulla solo l'esatto ticket originale non commesso e richiede un solo ticket sostitutivo con il proprio `controllerId` persistito invece di ritentare una conferma persa.

Quando si verifica l'infrastruttura ripristinata su un passaggio di consegne `preparedSource`, una sonda di salute Docker bloccata per timeout (`exitCode: -1`) può essere sostituita da una sonda successiva superata (`exitCode: 0`) solo a parità di ID container, `startedAt`, stato running/healthy e timestamp strettamente crescenti. `omnitron backend installation --recovery` separa i controlli dell'ambiente dai controlli del writer e segnala le categorie esatte di `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` o `missing`). Durante la continuazione `--certified-source`, la rotazione del pool di worker è consentita solo quando appartenenza delle applicazioni, generazioni, watch e conteggi dei worker corrispondono e l'adozione dell'infrastruttura nativa viene riverificata.

## Diagnostica e accesso {#diagnostics-and-access}

`omnitron status --json` include `execution`; `omnitron backend status --json` segnala PID/identità del proprietario, epoca del controller, fase, età dell'osservazione e blocchi. Una connessione al proprietario mancante rende sconosciuto lo stato dell'applicazione. Il backend non deduce che le applicazioni si siano arrestate a causa di un guasto del canale di controllo. `execution.connection` segnala `connected`, `unavailable` o `owner-changed`, il timestamp dell'ultima osservazione riuscita e un errore concreto. Un'osservazione più vecchia di cinque secondi risulta non disponibile ancor prima che una richiesta fallita ritorni. `omnitron backend status` utilizza l'endpoint indipendente di stato del controllo se l'inventario delle applicazioni non può essere letto. Console Settings → General mostra le stesse informazioni di connessione e il PID del guardian a supervisione indipendente; la relativa barra di stato contrassegna come obsoleti i conteggi delle applicazioni trattenute e verifica la raggiungibilità del backend in modo indipendente.

Quando sia il proprietario sia il backend contengono `df0cf685`, i poll di stato di routine e i controlli del passaggio di consegne scambiano identità di processo, stato di salute e cursori degli eventi. Una richiesta dell'output recente di un'applicazione ne legge la coda su richiesta. Durante un aggiornamento progressivo, un peer meno recente continua a usare l'inventario completo. Il normale comando `omnitron logs` legge comunque i record acquisiti, inclusa la cronologia trattenuta.

Il buffer limitato di osservazione live del proprietario trattiene 10.000 eventi. Non è l'archivio durevole dei log. Coppie aggiornate di proprietario e backend acquisiscono i record applicativi completi in un journal SQLite privato, quindi confermano ID esatti e contenuto solo dopo il commit sul database e la proiezione su file. `capture: legacy-owner` identifica il percorso volatile precedente, i cui messaggi di log live possono essere troncati a 4.096 caratteri; un aggiornamento del solo backend non può porvi rimedio. Le osservazioni live non confermate possono essere rieseguite dopo la sostituzione e l'overflow del buffer rimane una diagnostica visibile. Usa [lo stato di ingestione](./observability.md#interpreting-diagnostics) e le ricevute di replica per valutare la consegna durevole indipendentemente dal buffer live.

I ruoli umani di viewer, operator e administrator, oltre all'identità esplicita di mesh observer, possono leggere lo stato del backend. L'attivazione degli artefatti richiede il socket Unix locale di amministrazione. Gli amministratori HTTP non possono ottenere tale indirizzo di controllo privato. Netron applica la policy dei metodi in base all'identità del chiamante. La CLI locale utilizza l'identità di amministratore autorizzata dal sistema operativo sul socket Unix. Console utilizza l'account autenticato su HTTP e WebSocket. I percorsi degli artefatti eseguibili sono accettati solo attraverso l'interfaccia amministrativa locale.

La topologia applicativa locale rimane nel proprietario. I trasporti pubblici del backend si riconnettono attraverso un aggiornamento. I consumer esterni diretti dei servizi applicativi esposti sul precedente trasporto Netron del demone non vengono inoltrati automaticamente al proprietario; convalida tali integrazioni prima di abilitare l'esecuzione residente.

`OMNITRON_HOME=/absolute/instance` seleziona una directory di stato del demone isolata per i test o per un'istanza configurata separatamente. I container della Console hanno un nome specifico dell'istanza e un'etichetta di proprietà; l'istanza predefinita mantiene `omnitron-nginx`. Un container legacy deve dimostrare la proprietà tramite il proprio mount di configurazione prima di poter essere sostituito o arrestato. L'arresto di un'istanza priva della Console abilitata non rimuove mai un container della Console. I percorsi delle applicazioni e l'infrastruttura dello stack non vengono rimappati; sono comunque richiesti listener distinti e una configurazione dell'infrastruttura separata. Non modificare la variabile `HOME` della shell per isolare un demone.

## Aggiornare una flotta di backend gestiti {#upgrade-a-fleet-of-managed-backends}

Un controller standalone può distribuire e attivare un backend Omnitron su un massimo di
128 server Linux remoti registrati con supervisione systemd indipendente. Tutti i
target devono disporre di una chiave host SSH fissata (pinned), di un execution owner integro e di un guardian
che annunci `kernelHandoff@1`. Il controller aggiorna i server nell'ordine
richiesto e verifica ciascun passaggio di consegne prima di contattare il server successivo per l'attivazione.
I processi applicativi restano con il rispettivo owner esistente.

La pianificazione della flotta esegue il normale comando `backend upgrade --check` del candidato su ciascun
nodo. CLI, Console e aggiornamento locale utilizzano quindi gli stessi contratti dell'owner,
lo stesso ambito attestato del database e le stesse regole di compatibilità delle migrazioni. Un worker standalone
verifica il proprio registro SQLite; un controller o un worker registrato (enrolled) verifica anche il
registro PostgreSQL. Metadati di checksum compatibili richiedono un guardian in grado di
verificarli. Le modifiche effettive allo schema richiedono comunque la transizione separata del database;
la flotta non applica migrazioni né aggira un rifiuto del guardian. Il supervisore
rivalida le identità del candidato e di esecuzione attiva al momento dell'applicazione del piano revisionato.

Per un guardian meno recente, qualifica la sua transizione su Linux nativo prima della finestra
di manutenzione. Esegui la fixture del repository su un host nativo isolato oppure utilizza il
workflow **Qualify a managed backend handoff** specificando i commit completi della versione in servizio e di quella candidata
e la versione esatta di Node di destinazione. La pubblicazione su GitHub e npm non è necessaria
per la qualificazione da sorgenti locali verificati. Il risultato deve identificare con precisione gli
artefatti e i ruoli runtime sottoposti a test; un test basato esclusivamente su container non qualifica
la supervisione nativa dei servizi. Il test avvia un'applicazione, sostituisce il guardian,
verifica l'identità dell'owner ed esegue un aggiornamento e un rollback del backend controllando nel frattempo
le richieste e i log applicativi.
Lo scenario nativo completo aggiorna prima il guardian, quindi verifica la sostituzione e il rollback del backend sotto quel guardian, il ripristino da crash e il rollback del guardian con un coordinatore interrotto. Lo scenario separato `--backend-only` mantiene deliberatamente il guardian originale e qualifica soltanto quell'operazione più circoscritta.

La stessa fixture nativa qualifica anche la sostituzione dell'execution owner tramite
`--owner-roundtrip`. Verifica che l'impronta revisionata contenga esattamente la propria
applicazione contatore privata e nessun container di proprietà, quindi utilizza il normale
arresto dello stack vincolato al digest. La stessa operazione funziona sia con il vecchio backend mantenuto
sia con il candidato; questa fixture non qualifica l'estensione separata di mantenimento
dell'infrastruttura. Conferma l'arresto pulito del vecchio owner, seleziona il candidato
tramite la CLI pubblica e riavvia i servizi di sistema univoci di test. Lo stack deve rimanere
fermo fino a un avvio esplicito. La fixture ripete la sequenza per il rollback,
confronta esattamente il journal delle migrazioni esistente e verifica che ogni processo
di test registrato sia terminato. Il journal del producer viene confrontato con le righe di log
persistenti su SQLite attraverso entrambi i cambi di owner: timestamp e testi multilinea devono coincidere,
senza perdite né duplicati. Ciascun servizio Linux privato owner/guardian è limitato
a 2 GiB di memoria, una CPU e 128 task, inclusi i processi discendenti.
Questo scenario richiede una pausa dell'applicazione in un'installazione
reale; un passaggio di consegne del backend riuscito non qualifica la sostituzione dell'owner.

L'execution owner, il guardian e il backend in servizio possono utilizzare tre runtime
diversi. Osserva ciascun ruolo in modo indipendente e qualifica la combinazione esatta con
`--initial-guardian` e `--initial-backend`; entrambi assumono come valore predefinito l'artefatto dell'owner
se omessi. Il rollback ripristina ogni ruolo originale. Ad esempio, dalla
root del repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Per esercitare uno stack di sviluppo e una release applicativa fissata attraverso la
stessa sostituzione dell'owner, aggiungi `--application-sdk <installed-package>` e
`--application-sdk-commit <full-sha>` al comando. Ricava lo SHA dalla
release applicativa revisionata. Prima di creare i servizi, la fixture verifica il
nome del pacchetto installato, il marcatore di build pulita e il commit. Il risultato registra il
commit del framework applicativo insieme al commit dell'execution owner e all'hash
dell'artefatto. Questo supporta un SDK applicativo rilasciato indipendentemente dal controller.

Utilizza artefatti usa e getta sigillati compilati per l'host e per la sua esatta versione di Node.
La fixture utilizza dati applicativi privati e job launchd/systemd univoci. Su Linux
sono necessari i permessi per creare i relativi servizi di sistema isolati. La qualificazione nativa su GitHub
include la sostituzione dell'owner e il rollback con le versioni precedente
e candidata selezionate; un owner in servizio con versionamento separato richiede comunque la verifica della
propria combinazione esatta di ruoli prima dell'attivazione.

Per un progetto che necessita di un controller MASTER, utilizza la stessa fixture con
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Si tratta di una modalità separata da
`--owner-roundtrip` e `--backend-only`. Il file JSON deve essere di proprietà dell'utente, un file regolare,
con permessi 0600 e contenere valori espliciti per `port` e `httpPort`. Prepara un database
PostgreSQL separato su loopback e passa il relativo URL tramite `OMNITRON_DATABASE_URL`.
Lo scenario esporta `managedMasterScenario(context)`, utilizza `context.createClient()`
per i servizi pubblici, registra i PID dei propri processi figli con `context.track(...)` e restituisce
`{ success: true }` solo dopo il superamento delle proprie asserzioni. La fixture comune gestisce il
ciclo di vita e la pulizia dell'owner/guardian nativo; lo scenario non deve avviare un altro
demone anonimo né duplicare migrazioni. Le fixture esterne di database/store restano
a carico del chiamante. Un eventuale `DOCKER_HOST` Unix esplicito viene inoltrato al
runtime nativo azzerando i selettori di contesto/TLS Docker concorrenti.

I file unit di sistema della fixture vengono creati in modo esclusivo e tracciati per identità, contenuto
e permessi. Un piano del guardian verificato autorizza esclusivamente la sua esatta sostituzione;
la pulizia rifiuta un file sostituito. Ciò protegge i servizi non correlati anche quando la
configurazione o la transizione vengono interrotte. Si tratta di strumenti di qualificazione isolati,
non di un percorso alternativo di attivazione in produzione.

Una sonda di disponibilità non riuscita registra la propria fase di transizione, i risultati e le durate separati di HTTP e owner-RPC, le identità di processo restituite e il ritardo dell'event loop dell'osservatore. Ispeziona `availability-probe-failed` nell'output dell'esecuzione e `probe-failures.jsonl` nella directory conservata della fixture. L'applicazione segnala inoltre scritture lente delle evidenze di log attese dalla fixture. `availability-final` e il file conservato `availability-summary.json` mantengono i conteggi delle sonde anche quando una fase successiva fallisce. Il coordinatore interrotto conserva stdout, stderr ed errore terminale in `coordinator-result.json`; il suo budget di checkpoint di 180 secondi include la verifica completa dell'artefatto. Un errore di un processo figlio viene segnalato immediatamente anziché essere ritentato come verifica di readiness. Le scadenze delle sonde HTTP e RPC restano invariate. Un errore di disponibilità respinge comunque la qualificazione anche quando le transizioni del ciclo di vita riescono; la conservazione completa dei log è una verifica separata.
Utilizza la [procedura di transizione del guardian](#updating-the-guardian) per l'installazione
una tantum. Il passaggio di consegne della flotta inizia solo dopo che il guardian supporta il
protocollo. Il primo runtime di gestione deve essere installato tramite un percorso nativo
qualificato separatamente, anziché chiedere a un guardian meno recente di eseguire un
passaggio di consegne della flotta non supportato.

### Pubblicare il batch sul controller {#publish-the-batch-to-the-controller}

Compila e qualifica lo stesso commit Git pulito per ogni distinta architettura Linux e versione esatta di Node presente nella flotta. Importa le directory sigillate sotto l'account daemon del controller. Una pipeline di rilascio può eseguire questo passaggio una volta per variante. Più server possono riutilizzare una stessa build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Il catalogo privato registra il commit sorgente, la piattaforma di destinazione e la versione di Node, l'SHA-256 del runtime, l'SHA-256 dell'archivio compresso e il numero di byte. Un'importazione ripetuta della stessa build è sicura. Un runtime diverso per lo stesso commit e la stessa destinazione richiede la risoluzione della discrepanza di build. Il publisher può ammettere architetture estranee senza eseguire il binario Node contenuto. Solo il publisher locale può fornire percorsi del filesystem.

Il nodo ricevente convalida le voci dell'archivio prima dell'estrazione e ripristina i permessi di ciascun file regolare convalidato prima di verificare l'hash del runtime sigillato. I bit di eseguibilità rimangono identici anche quando il servizio utilizza `umask 077`; il ricevente non modifica la maschera a livello di processo. Bit di modalità speciali, voci scrivibili da gruppo o altri utenti, collegamenti esterni alla struttura convalidata dell'archivio e modifiche di proprietà vengono rifiutati. La distribuzione non modifica il runtime selezionato né avvia un backend.

### Distribuire, verificare e attivare {#distribute-review-and-activate}

Per un rollout canary seguito dalla produzione, sostituisci il commit effettivo di 40 caratteri e i nomi dei nodi registrati. Senza argomenti di nodo, il controller seleziona tutti i nodi remoti registrati in ordine di nome. Il controller locale dispone di una propria procedura di handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Per un batch qualificato in una finestra pianificata, distribuzione, qualificazione e attivazione possono essere richieste con un unico comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Con `--stage`, il controller abbina ciascun runtime in servizio a una variante esatta del catalogo, lo trasferisce tramite la connessione SSH registrata e chiede all'installazione ricevente di verificarlo e archiviarlo. Lo staging preserva la selezione attiva. Ometti `--stage` per ispezionare le build già installate tramite `omnitron backend install <runtime>`. Un singolo target bloccato impedisce l'attivazione dell'intero piano. Un piano riuscito registra l'esatto artefatto di rollback, il candidato, la revisione di selezione corrente (`preflightSelectionRevision`, stampata da `fleet rollout status` e mostrata in Console sotto **Dettagli proprietario e rollback**), il PID del backend, il proprietario e l'inventario delle applicazioni. Inoltre vincola il digest della configurazione effettiva e gli ID e le revisioni esatti delle operazioni di backup. CLI e Console mostrano tali permessi di annullamento prima dell'applicazione; gli archivi di backup completati vengono conservati. Se una transizione di sistema Linux schema-5 non ancora tentata è stata completata in modo indipendente tramite un'installazione diretta, riconciliala con `fleet rollout system-transition observe-external <inboxId> --review <sha256>` e ritira una voce di journal obsoleta `pending: 'prepare'` con `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

In Console, apri **Nodi → Aggiornamenti gestiti del backend → Pianifica aggiornamento**. Scegli un commit del catalogo e seleziona i server in ordine canary, oppure scegli esplicitamente **Tutti i nodi remoti registrati**. Una selezione vuota non autorizza l'intera flotta. Abilita **Esegui staging dal catalogo del controller** se è richiesta la distribuzione. Esamina i risultati per singolo server e scegli **Applica piano verificato**. Il parametro `?rollout=<plan-id>` nell'URL di Nodi e `fleet rollout status <plan-id>` fanno riferimento alla stessa operazione persistita. CLI e Console mostrano lo stato complessivo del batch e l'esito di ciascun target. Se la preparazione è bloccata, ispeziona il target interessato in Console oppure il suo campo `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Il motivo descrive il controllo non superato. Ad esempio, se il guardian segnala un'operazione in corso, ispeziona tale operazione prima di preparare un nuovo piano. La ricevuta originale rimane disponibile sotto il proprio ID.

Il pannello avanzato dei bundle sorgente del workspace segnala un'operazione legacy separata. Dopo ogni handoff riuscito, il controller verifica la prontezza dell'applicazione e l'identità del proprietario e prosegue verso il server successivo. Se la tua procedura di accettazione richiede anche l'avanzamento di un watermark di replica, il successo di una transazione pubblica o la verifica del risultato da parte di un operatore, usa un unico piano per il canary. Completa tale controllo prima di inviare un secondo piano per i server rimanenti. Le sessioni amministrative possono preparare, avviare e riconciliare un rollout. L'accesso in sola lettura consente a operatori e visualizzatori di seguire l'avanzamento. Ogni operazione sul server riverifica l'autorità dell'amministratore che l'ha avviata.

Una rotazione sana del pool può modificare un PID o un digest dell'inventario dopo la qualificazione. Se l'invio non è ancora iniziato, crea un nuovo piano ed esamina le nuove identità. Conserva la ricevuta originale per finalità di audit. Un rifiuto per stato obsoleto non costituisce prova che sia avvenuta un'attivazione o che sia stato eseguito un rollback. Dopo l'invio, ispeziona l'ID originale. Segui un'operazione ancora in esecuzione e riconcilia un esito incerto prima di creare un altro piano.

Il ripristino automatico segue la concessione del controller dimostrata dal successore e preserva la configurazione verificata. La sua lista di annullamento è vuota: il rollback non può annullare backup avviati dopo la verifica originale. Un nuovo tentativo attivo deve concludersi prima che il rollback possa completare il drenaggio. I piani storici privi di ammissione di backup verificata restano leggibili, ma non possono essere attivati; prepara un nuovo piano per il protocollo corrente.

### Invertire un nodo accettato {#reverse-an-accepted-node}

Inverti un target sano e accettato con successo utilizzando un nuovo ID piano. Specifica esattamente un nodo e usa il suo precedente commit sorgente completo. Il runtime conservato è già installato, quindi ometti `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Ispeziona il JSON prima di applicare. Conferma che vi sia esattamente un target pronto e che l'identità del proprietario e il PID siano invariati. Il suo `previous` deve corrispondere al runtime accettato. Il suo `candidate` deve corrispondere all'SHA-256 completo salvato per quel nodo nella ricevuta di avanzamento. Il JSON espone gli hash completi.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se la prontezza è degradata, interrompi ulteriori aggiornamenti e ispeziona selezione, proprietario e inventario. Riconcilia prima un'eventuale ricevuta incerta. La riconciliazione osserva l'esito senza invertirlo. Un piano inverso rifiutato richiede una procedura di ripristino isolata (fenced) verificata separatamente.

### Seguire un batch o recuperare un handoff interrotto {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La pianificazione restituisce un ID mentre la qualificazione prosegue. Con `--apply`, la CLI attende la qualificazione prima di inviare l'identità verificata. Usa `--json` per l'automazione e `--request-id <uuid>` quando un chiamante necessita di una pianificazione idempotente. Lo stesso ID vincola il commit richiesto, la selezione dei nodi e la scelta di staging. Chiudere un client dopo l'invio lascia il lavoro accettato sul controller.

In caso di errore di attivazione, il controller interrompe l'invio ai nodi successivi e registra l'esito osservato. Prima dell'invio, un rifiuto lascia in funzione il processo corrente. Un target `failed` può descrivere un runtime originale, un PID e una revisione di selezione invariati. Un target `rolled-back` richiede prova di avvenuta attivazione seguita dal ritorno al runtime precedente fissato. Il solo fatto di vedere l'artefatto precedente non dimostra un rollback.

Un candidato confermato con prontezza non riuscita può essere restituito quando il guardian verifica ancora la proprietà. I nodi precedentemente riusciti mantengono le proprie versioni accettate. Un batch può quindi risultare `failed` mentre un target precedente è `succeeded` e i target successivi non sono mai stati inviati. CLI e Console conservano questi esiti per singolo target, incluso il risultato autorevole della riconciliazione mentre una lettura successiva non è disponibile.

Una ricevuta `uncertain` successiva all'invio blocca un nuovo rollout finché la riconciliazione non verifica le prove dal vivo. La riconciliazione osserva il nodo senza rieseguire l'handoff né riparare un'applicazione non integra. Se non è possibile dimostrare l'identità, l'operazione rimane incerta. Dopo aver esaminato un risultato terminale, crea un nuovo piano per gli eventuali nodi rimanenti.

I cluster multi-controller con elezione del leader richiedono un fencing lato destinatario tra i leader; questo flusso di lavoro rifiuta l'invio in tale configurazione. L'aggiornamento dell'execution owner, la modifica delle versioni di Node o l'applicazione di modifiche allo schema richiedono ciascuno una transizione qualificata separatamente. Il container locale della Console segue la procedura di pubblicazione del proprio controller.

### Preservazione del file di unità di servizio {#service-unit-file-preservation}

Il ripristino systemd preserva il proprietario e i bit di permesso del file di servizio verificato, anche in presenza di una umask di processo restrittiva. Scrive un file regolare temporaneo esclusivo, ne esegue il flush, ricontrolla l'identità e il contenuto originali, quindi sostituisce atomicamente il file ed esegue il flush della sua directory. Un collegamento simbolico su uno dei due percorsi o una modifica concorrente rifiuta la sostituzione anziché seguire il collegamento.
