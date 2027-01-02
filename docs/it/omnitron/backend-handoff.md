---
id: "it/omnitron/backend-handoff"
slug: "/it/docs/omnitron/backend-handoff"
title: "Sostituzione del backend"
description: "Sostituisci un control plane mentre un owner residente mantiene i processi delle applicazioni."
locale: "it"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f3384906f76d4bd8"
---

# Sostituzione del backend {#backend-replacement}

L'esecuzione residente separa il backend dal processo che possiede le applicazioni. `omnitron backend upgrade` sostituisce il backend mentre l'owner residente mantiene i PID delle applicazioni, i pool, le rotte di topologia locali, i watcher e l'acquisizione dei log su disco. Le richieste di CLI e Console si mettono in pausa durante la sostituzione e si riconnettono in seguito; non si tratta di una disponibilità ininterrotta del control plane.

L'esecuzione residente è opt-in su POSIX. Supporta il funzionamento non gestito e servizi del sistema operativo separati per l'owner di esecuzione e il guardian del backend. Un layout legacy a servizio singolo viene rifiutato: il distacco di un processo figlio non stabilisce una titolarità indipendente del servizio. La sostituzione dell'owner o del suo runtime Node richiede comunque una finestra di manutenzione delle applicazioni.

Per un'introduzione visiva alla terminologia di owner, guardian, topologia dei nodi e
Console, inizia dalla [guida all'architettura](./architecture.md).

## Scegliere il meccanismo di aggiornamento {#choose-the-update-mechanism}

| Scopo | Punto di ingresso | Ambito |
| --- | --- | --- |
| Aggiornare supervisione locale, Console e stack registrati | `runtime update prepare` / `apply` | Esamina il piano locale completo e può riavviare le applicazioni elencate; vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates). |
| Sostituire il backend residente locale | `backend upgrade <sealed-dist>` tramite il suo supervisore locale | Mantiene l'owner e i processi delle applicazioni. La fleet non può aggiornare il proprio controller di avvio. |
| Sostituire i backend gestiti remoti | `fleet rollout` o Console **Nodes → Managed backend updates** | Usa build sigillate e un'unica ricevuta durevole condivisa tra CLI e Console. |
| Eseguire il bootstrap di un guardian indipendente precedente | `backend guardian prepare` nativo e `apply` revisionato | Una finestra separata e qualificata prima di usare `kernelHandoff@1`. Mantiene il backend e l'owner selezionati. |
| Sostituire il bundle del workspace di un host accoppiato | `fleet upgrade` o Console **Advanced · workspace source bundle upgrades** | Usa il contratto legacy host/app e può riavviare le applicazioni. Gli host supervisionati in modo indipendente richiedono il percorso gestito del backend. |

La prima transizione da un demone accoppiato a un owner indipendente richiede comunque
una finestra di manutenzione delle applicazioni. Né un piano di fleet né un aggiornamento del guardian
trasferiscono la titolarità delle applicazioni a un nuovo processo owner.

Per un aggiornamento del runtime locale, lo stato di salute di ciascuna applicazione registrato da `prepare` rimane
la soglia minima di accettazione durante `apply` e l'accettazione finale; la verifica dell'artefatto di runtime per il rollback
si sovrappone alle verifiche dell'SDK consumer e dei source-watch, così gli artefatti mantenuti
restano verificati senza serializzare l'ispezione. Una nuova verifica che rilevi uno stato di salute peggiore
rifiuta l'aggiornamento prima dell'ammissione o di qualsiasi modifica ai processi e lascia intatto il piano revisionato.
Uno stato di salute migliore da solo non modifica il digest della revisione. I controlli su generazione,
configurazione, ruolo di runtime e infrastruttura continuano ad applicarsi; una rotazione di worker
può comunque invalidare la generazione o l'inventario revisionati.

L'accettazione finale copre tutti i ruoli, la readiness delle applicazioni, i source watch, i lanci
mantenuti, la Console e l'infrastruttura nativa entro un'unica scadenza di osservazione.
La readiness transitoria all'avvio differisce da una titolarità in conflitto e da un risultato
sconosciuto. Un'osservazione scaduta o persa preserva la ricevuta non confermata; usa
`runtime update reconcile <digest>` per accettare un candidato attivo completamente osservato
senza un altro riavvio. Vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates)
per la decisione di ripristino e i comandi.

L'installazione del servizio nativo restituisce il controllo prima che l'RPC del backend sia pronto. Durante
l'osservazione di avvio revisionata, `status` in JSON segnala `DAEMON_UNAVAILABLE` e un'assenza
strutturata (`stopped`, `stale`, `silent` o `unknown`). I primi tre
rimangono in sospeso entro la scadenza condivisa; i guasti di trasporto sconosciuti e le
identità in conflitto interrompono l'accettazione. Un RPC mancante non viene mai trattato come successo
o come autorizzazione ad avviare un altro owner.

Sull'attuale `main`, l'avvio a freddo gestisce la creazione della Console tramite lo stesso servizio
di ciclo di vita dei comandi CLI espliciti. Il piano revisionato seleziona la Console di destinazione
per un aggiornamento e l'esatta Console precedente per il ripristino, anche quando il
backend temporaneo di ripristino ha un'altra versione. Una Console precedentemente disabilitata
rimane disabilitata. L'aggiornamento del runtime osserva questo risultato invece di avviare un
`webapp start` concorrente. Gli handoff a caldo del backend mantengono la Console attiva.
Quando il ripristino necessita di asset della Console provenienti da una release diversa, il cold starter
deve annunciare `coldConsoleProtocol: 1`. Il ripristino verifica tale capacità e l'artefatto
della Console mantenuto prima di arrestare il candidato; uno starter precedente non supportato
lascia la ricevuta e i processi disponibili per l'ispezione.

Il ripristino deve funzionare anche quando il backend non è mai diventato pronto. `xec update local-stage`
compila e installa una CLI di riparazione sigillata senza selezionarla né richiedere un backend
attivo. Questa CLI può ripristinare una ricevuta esatta precedente senza attivare il proprio runtime. Su
macOS, un percorso di ripristino ristretto verifica in modo indipendente un owner candidato vuoto,
inattivo e non rivendicato, il suo guardian, l'artefatto selezionato e le evidenze dei processi nativi.
Registra quell'owner in ritiro prima di arrestarne i servizi, quindi utilizza il
ripristino del piano originale. Un backend attivo, un'applicazione, un worker, un'operazione
in sospeso o un'identità di processo sconosciuta rifiutano questo percorso. La ricevuta non viene mai
modificata manualmente e i normali controlli di ripristino sul backend attivo rimangono in vigore.

L'ammissione del backup per l'aggiornamento locale segue la ricevuta nativa durevole attraverso la sostituzione
e il ripristino del backend. Le pianificazioni riprendono dopo che una ricevuta terminale è stata
resa persistente, senza una notifica di rilascio separata. Le operazioni di backup sconosciute
mantengono le proprie rivendicazioni sulle risorse; un aggiornamento del runtime concluso non le risolve.

Verifica che lo strumento di aggiornamento in esecuzione implementi questo contratto e ispeziona i
ruoli di runtime osservati in modo indipendente;
la sola preparazione o installazione di un artefatto non lo attiva.

## Compatibilità dell'owner {#owner-compatibility}

Un envelope RPC compatibile non implica un comportamento compatibile del ciclo di vita. Un backend
sigillato dichiara i contratti dell'owner richiesti; l'owner annuncia i
contratti che implementa. L'attuale contratto `stackControl@1` include l'intento
durevole dello stack, i fence di ammissione e la terminazione confermata dei processi.
L'arresto dello stack e l'ammissione al lancio coprono lo stesso prefisso completo dello stack, incluse
le applicazioni mantenute con nomi nidificati legacy. Watch e ripristino non possono riavviare
tale applicazione finché il suo stack padre è protetto da fence.

Il contratto opzionale dell'owner `executionScopes@1` riutilizza quel meccanismo durevole per
`{ project, stack, application? }`. Le operazioni private Netron
`inspectExecution`, `stopExecution` ed `enableExecution` vincolano l'arresto di un'applicazione
alla sua generazione di lancio e alla revisione dello stack padre. Un fence figlio sopravvive a un
riavvio dell'owner; l'abilitazione del padre non può cancellarlo. Riprendere il figlio richiede
la sua revisione dell'intento osservata. Il ripristino dello stack installato rifiuta un figlio
protetto separatamente da fence prima di avviare qualsiasi processo. Gli owner precedenti vengono rifiutati prima di qualsiasi modifica RPC
o dello stato di ripristino.

Questo contratto è una primitiva dell'owner. L'operazione pubblica denominata `stop` continua
a controllare l'esecuzione corrente senza consolidare questo fence figlio durevole; non deve
essere usata per garantire l'esclusione dopo il ripristino all'avvio. Inoltre, non esiste alcun selettore nella Console o nella
CLI per commutare una singola applicazione tra il suo working tree e una release.
L'attivazione richiede una transizione dell'owner, indipendentemente da un aggiornamento del backend.
Prima di effettuare il downgrade dell'owner, riconcilia esplicitamente i fence figli: un owner legacy
non li comprende.

Il contratto opzionale `stoppedStackReconciliation@1` consente a un avvio locale esplicito
dello stack di riconciliare il grafo completo delle applicazioni di uno stack arrestato, sia che
la sua sorgente sia una release selezionata sia che si tratti della configurazione di sviluppo registrata. L'owner
valida la revisione padre corrente, ogni generazione mantenuta e l'assenza
di handle di processo attivi. Revoca i source watch obsoleti e ritira
solo le registrazioni assenti dal grafo selezionato. Log, archivi di release,
infrastruttura e altri stack rimangono intatti. Arresto e riconciliazione condividono
un unico confine di esecuzione in corso; un avvio parallelo non può riaprire lo stack.

Il controller consolida la propria selezione di release SQLite esistente dietro il fence durevole
di arresto. Una scrittura fallita, una risposta persa o un errore del watcher lascia lo stack protetto da fence
per l'ispezione e il nuovo tentativo esplicito o il rollback. L'avvio/ripresa automatica non
ritira mai le registrazioni mantenute. Questo contratto è opzionale per l'handoff del backend;
gli owner precedenti continuano a supportare l'appartenenza invariata allo stack e rifiutano una modifica del grafo
prima che il controller cambi la selezione. L'aggiornamento dell'owner stesso
richiede comunque una finestra di manutenzione delle applicazioni. Vedi
[modificare le applicazioni di uno stack locale](./releases.md#changing-a-local-stacks-applications).

Esegui la **CLI del candidato** con `backend upgrade <sealed-dist> --check` prima
di pianificare l'attivazione. Convalida l'identità e i contratti dell'owner dell'istanza selezionata
prima di delegare a un guardian o drenare il backend. Il controllo viene eseguito
nuovamente prima di preparare un handoff e il candidato verifica in modo indipendente il proprio
owner prima di acquisire il controllo. Un owner precedente privo di dichiarazione di capacità
non può soddisfare un nuovo requisito. Anche una mancata corrispondenza di versione viene rifiutata; un numero di versione
maggiore non viene considerato retrocompatibile.

`backend status --json` espone `execution.ownerCapabilities`. Un campo assente
significa che il backend non segnala questi contratti; un oggetto vuoto significa che il suo
owner non ne ha annunciato alcuno. `handoffSupported: true` descrive il meccanismo di trasferimento,
non la compatibilità con ogni backend futuro. Se manca un contratto richiesto,
mantieni in esecuzione il backend corrente e prepara una transizione controllata dell'owner con
inventario delle applicazioni, budget di readiness e rollback. Non aggirare mai il rifiuto
sostituendo i file attivi o modificando una capacità annunciata.

Il preflight del candidato ha una scadenza di 30 secondi. I fallimenti preservano un codice strutturato
`BACKEND_PREFLIGHT_*` con l'hash del runtime, il PID figlio, il tempo trascorso, l'ultima
fase di caricamento segnalata, lo stato di uscita e uno stderr limitato. Il JSON della CLI mantiene gli stessi
dettagli di errore trasportati su Netron. Un messaggio di avanzamento del caricamento è solo diagnostico:
l'ammissione richiede comunque una risposta di protocollo riuscita. Un timeout con fase
`not-reported` significa che non è stato ricevuto alcun avanzamento valido; non stabilisce una
causa specifica né giustifica l'attivazione del candidato.

Un aggiornamento a caldo richiede `backendHandoffReviewProtocol: 1` sul backend attivo
e sul suo guardian. `--check --json` restituisce un'ammissione di sola lettura contenente
l'identità del controller, il digest della configurazione effettiva e i tentativi esatti di backup.
Può ispezionare un backup posseduto noto mentre il ripristino è `pending`; non
pubblica un certificato di pronto, non annulla il lavoro né autorizza il ritiro. Esiti
sconosciuti, ripristini e operazioni estranee continuano a bloccare la revisione.

Un `backend upgrade` autonomo è un'operazione immediata: ottiene una nuova
ammissione in quella invocazione. Un `--check` separato è un'ispezione, non un'approvazione
salvata. I piani di fleet e local-sync mantengono la loro ammissione revisionata tra una chiamata e l'altra.

L'applicazione dell'ammissione utilizza i controlli di revisione compare-and-set del journal
delle operazioni di backup. Un tentativo revisionato completato viene osservato senza riesecuzione. Un nuovo
tentativo o una revisione attiva modificata richiede un nuovo piano. Dopo il drain, il
controller congela il proprio checkpoint e confronta il registro, le definizioni effettive,
le dichiarazioni di infrastruttura risolte e gli ID nativi, l'ambiente di esecuzione, il grant dell'owner
e l'inventario delle applicazioni con la revisione.
Il candidato verifica l'infrastruttura nativa rispetto a quell'esatto checkpoint congelato
prima del ritiro. Una conferma di prepare persa non viene ritentata: ispeziona il
ticket originale e il checkpoint prima di continuare.

## Prima transizione {#first-transition}

Esegui `omnitron backend status --json` prima di pianificare un aggiornamento. `mode: coupled` indica che il backend possiede direttamente i propri worker. Quei fork e thread attivi non possono essere trasferiti a un altro processo padre senza modificarne il ciclo di vita. **La prima transizione richiede un riavvio controllato dell'applicazione.** Il comando di aggiornamento rifiuta un demone legacy prima di eseguire il draining o arrestare qualsiasi componente.

Durante una finestra di manutenzione approvata, conserva la configurazione attuale, le registrazioni dei progetti, l'inventario in esecuzione e la build precedente. Unisci quanto segue nella configurazione esistente del demone; non sostituirne le impostazioni di autenticazione o di accesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

La directory deve appartenere all'utente del demone, avere permessi `0700` ed essere sufficientemente breve per i percorsi dei socket Unix (il socket generato più lungo deve rientrare in 100 byte). I checkpoint e i socket utilizzano i permessi `0600`. La configurazione deve essere serializzabile; gli hook eseguibili vanno collocati nei moduli di bootstrap dell'applicazione.

Parti da un artefatto del backend sigillato e verifica la salute dell'applicazione, la readiness, i PID dei processi figli, l'appartenenza al pool e l'integrità del runtime registrato. I worker di bootstrap dell'applicazione utilizzano l'adattatore Omnitron e l'istanza Titan installati nell'applicazione stessa, preservando l'identità DI indipendentemente dall'albero delle dipendenze del backend (le entry basate su moduli di classe ricevono inoltre l'esatto costruttore `RootModule` caricato in `afterCreate(app, RootModule)`, e i proprietari attendibili collegano executor di storage dedicati a singola acquisizione tramite `@omnitron-dev/omnitron/storage-bootstrap`). Un adattatore incompatibile o mancante viene rifiutato con un errore esplicito.

## Build e sigillatura {#build-and-seal}

Esegui la build e i test in un checkout separato o in una directory di staging. Non ricompilare mai le dipendenze sotto un'applicazione in esecuzione. L'albero dei sorgenti deve essere pulito e il backend deve contenere un file `BUILD.json` valido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Il freezer copia la chiusura delle dipendenze runtime installate e l'eseguibile Node corrente in un nuovo albero di directory di proprietà dell'account dell'istanza (copiando i pacchetti numerati con concorrenza a 4 vie, preservando il binario di Node 22 e rifiutando il merge in una directory radice esistente), riscrive i collegamenti ai pacchetti all'interno dell'artefatto e registra gli hash dei file in `RUNTIME.json`. Non esegue script di installazione, aggiornamenti di pacchetti o operazioni di rete. Gli argomenti opzionali `package=compiled-package-directory` selezionano esplicitamente pacchetti workspace compilati; le relative versioni devono corrispondere al grafo installato. Conserva l'artefatto sigillato corrente per il rollback. Se il pacchetto include Console, il relativo output completo deve essere presente in `webapp/dist/index.html`; una directory `webapp` parziale viene rifiutata. I pacchetti headless omettono questa directory. Includi il frontend prima della sigillatura anziché modificare un artefatto già installato.

Usa l'eseguibile Node e la CLI dell'artefatto quando avvii tale release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Installazione permanente e avvio a freddo {#permanent-installation-and-cold-start}

`backend upgrade` installa sia la release candidata sia quella di rollback nello store permanente dell'istanza prima di eseguire il draining del backend. Ciascuna directory è indirizzata dal relativo SHA-256 completo sotto `$OMNITRON_HOME/runtime/releases/`. La copia non sposta né riscrive mai una release in esecuzione. L'eseguibile Node copiato, il backend e la chiusura delle dipendenze vengono riconvalidati prima della pubblicazione e dell'esecuzione; una directory esistente con contenuti diversi viene rifiutata.

Il selettore di avvio viene archiviato in modo transazionale in `runtime/state.db`, utilizzando lo state store esistente del demone con piena durabilità SQLite. Registra la release corrente, la release precedente, la revisione del selettore e una release del launcher fissata separatamente. Un lease di installazione esclusivo impedisce l'esecuzione simultanea di processi di aggiornamento o selettori; il lease di un installer terminato può essere recuperato. L'avvio a freddo condivide tale lease fino al completamento dell'inizializzazione del demone, eliminando la race condition tra selezione della versione e file PID.

Dopo il primo aggiornamento riuscito, utilizza il punto di ingresso stabile:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Per un `OMNITRON_HOME` diverso, il launcher risiede nella directory `runtime/bin` di quell'istanza e conserva il percorso dell'istanza stessa. Segue la release selezionata e utilizza il Node proprio di tale release. Anche i normali percorsi di avvio in background (detached) e in foreground rispettano il selettore. Un artefatto selezionato mancante, modificato o incompatibile genera un errore, mai un fallback implicito verso un checkout dei sorgenti.

L'avvio in foreground rilascia il lease di installazione dopo l'inizializzazione, mantenendo in esecuzione il processo del demone. Un launcher che inoltra l'esecuzione al runtime selezionato attende tale processo e ne preserva lo stato di uscita. La qualificazione della CLI nativa copre l'avvio detached, l'avvio in foreground installato e l'inoltro da un altro runtime, inclusi lo shutdown tramite RPC e un'invocazione ripetuta nei confronti di un demone già in esecuzione.

Per preparare un'installazione mentre il backend e l'execution owner sono arrestati:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` si limita a copiare e verificare. `select` rifiuta un backend o un owner in esecuzione, un'attivazione incompleta e una transizione di migrazione incompatibile. Usa `upgrade` per un'installazione residente in esecuzione. La selezione di una release non riesegue un vecchio checkpoint di handoff: un normale avvio a freddo legge il registro dei progetti e la configurazione correnti. Un owner attivo con applicazioni esistenti richiede comunque un ripristino convalidato anziché una riconciliazione all'avvio.

L'intento di attivazione è reso durevole prima del ritiro del processo precedente; il selettore esegue il commit solo dopo i controlli di readiness pubblica e di identità delle applicazioni. Se il coordinatore termina o la pubblicazione fallisce, l'attivazione incompleta blocca l'avvio a freddo. `backend recover` può verificare e confermare un successore già pronto senza avviare un secondo controller; in caso contrario, ripristina la release di rollback verificata dopo aver dimostrato che il backend è assente e che l'inventario dell'owner è invariato. La diagnostica amministrativa e il ripristino restano accessibili tramite il launcher stabile durante questo stato. Dopo un'attivazione riuscita, la release di gestione collaudata diventa il bootstrap di ripristino; una candidata fallita non può sostituirla. Un successivo rollback legacy mantiene tale release di gestione idonea.

`execution/active-backend.json` rimane una ricevuta diagnostica. Il database di installazione funge da selettore di avvio. Non è prevista alcuna eliminazione automatica delle release: conserva le release selezionata, di rollback e del launcher, oltre a ogni artefatto ancora utilizzato da un owner o da un'applicazione. In particolare, l'installazione di un backend permanente non ricolloca un owner già in esecuzione dal suo artefatto originale.

## Sostituire il backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida sia l'artefatto candidato sia quello di rollback senza drenare le richieste.
Ogni volta che è presente un'infrastruttura preservata (incluse le generazioni del gateway su checkout di progetto mantenute), la sostituzione verifica **sia** l'adozione del candidato sia quella del rollback prima di delegare a un guardian esistente e nuovamente rispetto al checkpoint congelato prima del ritiro, distinguendo i rifiuti relativi ai container da quelli dei peer tramite codici di problema tipizzati (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Durante l'accettazione post-avvio su un'allocazione in esecuzione invariata e completamente corrispondente, `probe-pending` (sonda nativa obsoleta o fallita su una generazione ancora sana) posticipa l'accettazione entro la scadenza di osservazione invece di fallire immediatamente. `omnitron backend select <sha256> --check` supporta inoltre `--check-return <selected-sha256>` (incompatibile con `--schema-plan`) per verificare i runtime di distribuzione e di ritorno, le migrazioni bidirezionali e le anteprime dal vivo dell'infrastruttura in avvio a freddo in un'unica ispezione in sola lettura (`returnCheck`), e segnala `directPairRestartProtocol: 1` quando è supportata la sostituzione diretta a freddo A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) per le app gestite dal controller come servizi utente che necessitano di una nuova consegna o di un'ispezione della ricevuta prima di un cambio di owner.
`omnitron --json backend install` segnala `receiverRetentionProtocol: 1` nelle installazioni amministrative del ricevitore ed emette `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) quando i controlli di riserva pre-copia rifiutano l'operazione prima di copiare. L'attivazione ripete la validazione prima del ritiro. I file di migrazione del database modificati vengono rifiutati per impostazione predefinita. Un'espansione compatibile dello schema master richiede il piano separato ed esatto descritto di seguito. Una sostituzione ispeziona anche il journal delle migrazioni esistente tramite il runner Kysera condiviso di Omnitron prima di aprire l'ingresso pubblico. Le migrazioni in sospeso, modificate o sconosciute e non approvate impediscono la readiness; questo controllo non crea mai cronologia né applica migrazioni. I record legacy privi di checksum rimangono esplicitamente non verificati da `omnitron migrate verify --daemon`. L'applicazione separata di una migrazione non aggira il controllo di compatibilità dell'artefatto.

La sostituzione procede attraverso queste fasi:

1. Rifiutare le sessioni SSH attive, i trasferimenti di file, le pipeline e le build di rilascio. Drenare le chiamate RPC ammesse, le operazioni sulle proprietà, i task Netron e la riconciliazione dell'infrastruttura fino al completamento delle rispettive risposte.
2. Verificare e installare gli artefatti candidato e di rollback; validare l'identità e le specifiche dei container nativi. Acquisire la proprietà dei progetti, il backoff dei tentativi, la configurazione di monitoraggio e le identità delle applicazioni in un checkpoint privato.
3. Mettere in pausa il polling delle metriche e la valutazione degli avvisi. Completare la raccolta degli eventuali campioni figli richiesti e rendere persistente il batch accettato. Attendere che le attività di avviso già in corso si concludano. Una volta riusciti questi passaggi, registrare il nuovo grant del controller prima di consentirne la prima mutazione. L'owner verifica l'epoca su scritture e conferme di ricezione.
4. Ritirare soltanto i servizi di backend. L'owner continua a eseguire le applicazioni e a raccogliere i log.
5. Avviare il candidato e adottare l'infrastruttura esistente. Aprire le RPC pubbliche e riprendere il polling delle metriche non appena il candidato è pronto.
6. Verificare la readiness pubblica, l'identità dell'owner, l'epoca, i PID delle applicazioni, gli orari di avvio e i conteggi dei riavvii. Solo a quel punto completare il ritiro.

**Se il passaggio di consegne va in timeout prima del ritiro.** Il backend in servizio riprende il polling.
Controllare `omnitron --json backend installation` per verificare un'eventuale attivazione incompiuta e `omnitron --json status` per le generazioni dell'owner e delle applicazioni.
`omnitron --json metrics` mostra l'ultima scrittura confermata, i campioni in coda e il conteggio di quelli scartati in questo processo.

Un backend in servizio compilato da `0f4b697b` o da un commit successivo segnala che cosa stava attendendo allo scadere dei 30 secondi. Ad esempio, `child metric sampling` identifica una raccolta in sospeso, `metric storage flush` identifica la persistenza e `writing the firing delivery receipt` identifica una scrittura sul database dopo l'invio di un avviso. `pendingSamples` e `writing` mostrano la coda delle metriche in quell'istante. La persistenza delle metriche può terminare mentre una notifica è ancora in corso di consegna. Le build precedenti segnalavano un unico timeout delle metriche per tutte queste attese.

Un pool può sostituire un worker dopo il passaggio di consegne secondo la propria normale politica di riciclo. Confrontare prima l'inventario acquisito al momento del trasferimento. Per un cambio di PID successivo, associare l'ID del worker nel log dell'owner al relativo motivo di riciclo (ad esempio `max_lifetime`) e al suo codice di uscita.

Un candidato fallito viene arrestato e l'artefatto precedente viene avviato sotto una nuova epoca. Il rollback non riutilizza un vecchio grant. L'impossibilità di dimostrare la conservazione dell'identità o dell'inventario interrompe il ripristino automatico invece di tentare a caso quali processi terminare o rilanciare.

Un servizio fallito prima di creare un container può trasferire il proprio stato di errore quando l'ispezione nativa di Docker conferma che il container è assente. Il checkpoint associa tale assenza separatamente dal servizio desiderato e dal relativo errore; il candidato la verifica nuovamente e preserva lo stato di fallimento. Un demone Docker non disponibile non costituisce una prova di assenza. Un container osservato in precedenza ma ora mancante, un'identità o specifica del container modificata oppure un checkpoint legacy privo di tale evidenza continuano a rifiutare il trasferimento. Il passaggio di consegne non ripara l'infrastruttura né rende sano un servizio fallito.

### Verificare una ricevuta di mount precedente {#historical-mounts}

Alcuni backend meno recenti registravano i mount nell'ordine restituito da Docker.
Durante il passaggio di consegne il candidato controlla una volta ciascun container mantenuto. Se il confronto canonico differisce, il candidato può confrontare l'intera ricevuta precedente con le stesse osservazioni nel loro ordine originale. Non può mescolare formati di confronto tra servizi diversi né provare ordinamenti alternativi.

Dopo una corrispondenza il monitor utilizza confronti canonici. Conserva l'approvazione originale per il ripristino e controlla nuovamente le risorse al ritorno. Se manca un'evidenza richiesta, il passaggio di consegne si arresta. Un file gateway modificato richiede un [aggiornamento di configurazione revisionato](./releases.md#prepare-gateway) separato. Un container in esecuzione da solo non può dimostrare quale configurazione abbiano caricato i suoi worker.

## Ripristino dopo un crash del backend {#recovery-after-a-backend-crash}

Un backend residente sigillato mantiene un journal di ripristino privato accanto al socket dell'owner, in `execution/recovery.db`. Riutilizza l'archivio SQLite del demone con `synchronous=FULL`. Prima di modificare la contabilità della proprietà, invalida in modo durevole il certificato precedente; una scrittura fallita rifiuta la mutazione. L'ultimo snapshot rimane disponibile privatamente per la diagnosi ma non viene mai accettato come certificato di ripristino corrente.

Ogni cinque secondi, un backend in quiete legge il proprio owner, il registro dei progetti e la contabilità dell'infrastruttura senza drenare il traffico in ingresso, effettuare il provisioning di container o mettere in pausa le applicazioni. Pubblica soltanto una generazione stabile priva di mutazioni di esecuzione o operazioni del ciclo di vita incompiute. Sessioni SSH attive, trasferimenti, pipeline e build impediscono la certificazione. Gli snapshot invariati non vengono riscritti. `execution.recovery` segnala `pending`, `ready` o `unavailable` insieme al motivo; un'operazione in sospeso non costituisce un problema di salute dell'applicazione.

Eseguire `omnitron backend recover` senza un checkpoint per ripristinare un backend andato in crash dal relativo certificato corrente. Il comando rifiuta un controller attivo, un'attivazione incompiuta, un artefatto selezionato non verificato o diverso, un registro dei progetti modificato esternamente, un grant owner/controller cambiato o qualsiasi differenza nell'inventario delle applicazioni registrato. L'adozione dell'infrastruttura verifica le specifiche effettive dei container prima della readiness pubblica. Il ripristino ottiene un nuovo grant protetto da fencing e utilizza lo stesso percorso di sostituzione validato di un aggiornamento pianificato; non riesegue mai l'avvio delle applicazioni né le migrazioni.

Un crash durante una mutazione può lasciare il ripristino privo di certificazione. Anche un inventario dei processi modificato, incluso il riavvio di un'applicazione successivo al certificato, richiede riconciliazione anziché adozione automatica. Usare il motivo segnalato e il journal privato per indagare; non arrestare un owner attivo per far passare il controllo. Se il ripristino stesso viene interrotto dopo aver preparato il proprio grant, l'installazione runtime registra il checkpoint esplicito del passaggio di consegne per `omnitron backend recover /absolute/private/handoff-ID.json`.

Ulteriori controlli mirati di ripristino e aggiornamento:

- **Rollback del candidato certificato:** se un backend candidato ha già pubblicato il proprio certificato di ripristino prima che un controllo finale dell'inventario fallisse, visualizzare l'anteprima e applicare il rollback con `omnitron backend recover <checkpoint> --certified-candidate --check` e `--review <sha256>`.
- **Ripristino a freddo dallo stato corrente:** dopo che uno scrittore revisionato termina sotto un blocco `unconfirmed`, ispezionare `omnitron backend installation --recovery` (`userServiceBinding`) e revisionare il ripristino con `omnitron backend recover --current-state --check` seguito da `--review <digest>`.
- **Checkpoint del guardian e aggiornamento pre-verificato:** preparare una sostituzione del guardian da un checkpoint di ripristino esistente con `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`, oppure eseguire un aggiornamento vincolato a un file di verifica salvato con `omnitron backend upgrade <dist> --from-check <file>`.
- **Segnalazione dell'avanzamento, rivalidazione e sincronizzazione locale automatizzata:** impostare `OMNITRON_UPDATE_PROGRESS=1` per trasmettere eventi di avanzamento delimitati da newline su stderr durante `omnitron --json runtime update`. Per un ambito di sviluppo locale invariato, usare `pnpm exec xec update local-auto --status` e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (attende fino a 60s su ciascun lato eventuali certificati di ripristino `pending` transitori con `code: 'execution-busy'` durante arresto e avvio; riutilizza un runtime installato verificato e un piano preparato corrispondente provenienti da un precedente `--dry-run`, compila il controller in modo incrementale tramite Turbo risolvendo al contempo il verificatore del controller dal relativo pacchetto, rispetta `OMNITRON_DEV_BUILD_ENV` per le variabili d'ambiente del compilatore esplicitamente consentite in allowlist e, dopo l'accettazione, affida la pulizia a un worker in background scollegato registrato in `runtime/accepted-cleanup.json` rilasciando i riferimenti ai ruoli obsoleti in `runtime/local-updates/` solo lungo una catena ininterrotta di passaggi di consegne accettati dall'owner, segnalando motivi di conservazione strutturati sotto `policy` / `reasons` e ritirando i riferimenti Console sostituiti dopo la verifica), `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>` (`stack revalidate --checkout-restart`) quando si collega un backend locale precedente che precede il ripristino da riavvio del gateway su checkout, oppure `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` per gli aggiornamenti dell'host (inclusi i passaggi di consegne residenti del gestore utente Linux `kind: 'user'` preparati con `xec host-operator --user-pair`, dove `verifyManagedBoot` riverifica ricevute installate, eseguibili, infrastruttura e alberi di rilascio attraverso i riavvii residenti; dopo aggiornamenti a freddo confermati in ambito system o user su Linux, il controller invia automaticamente un lease di conservazione separato per ritirare i runtime sostituiti dopo aver verificato tutti e quattro gli archivi SQLite locali e aver registrato l'audit `node.runtime.retention`).
- **Compatibilità di rollback per Studio e Flows:** prima di riportare un controller a un rilascio sigillato precedente, controllare `shared/controller-journal-formats.json` (`studioProviders: 1`) e drenare o isolare (fence) i turni attivi dei team Studio, le sessioni concorrenti degli adapter e i trasferimenti di flussi tra peer; un controller precedente all'introduzione di un formato del journal non può riaprire in sicurezza record più recenti di stanze o trasferimenti di flussi.

Il journal non installa di per sé un supervisore del sistema operativo né garantisce il ripristino in caso di guasto dell'owner o dell'host. La modalità non gestita richiede comunque che un operatore o un controller esterno invochi il ripristino dopo aver dimostrato che il backend non è più attivo.

## Supervisione OS indipendente {#independent-os-supervision}

Con `executionHost.enabled`, `omnitron service install --prepare` scrive un piano verificabile in `runtime/supervision-plan` senza arrestare i processi né caricare i servizi OS. Il piano contiene la configurazione privata del runtime ed entrambe le definizioni dei servizi. Per un backend attivo, la preparazione richiede il relativo certificato di ripristino corrente e acquisisce l'ambiente da tale processo. Attende fino a 15 secondi per un certificato in sospeso, rilasciando il lease di installazione tra un tentativo e l'altro in modo che l'editore possa avanzare. Ogni tentativo ripete i controlli di ammissione; il certificato deve corrispondere sia al PID corrente del backend sia al runtime selezionato. Allo scadere dell'attesa viene segnalato il rifiuto specifico e non viene pubblicato alcun piano parziale. Questa attesa non arresta mai i processi né aggira la validazione del ripristino. L'installazione conserva l'ambiente preparato durante la pausa invece di sostituirlo con i valori della shell di installazione. Un owner attivo non gestito non può cambiare la titolarità del servizio OS sul posto: esegui uno shutdown iniziale controllato prima di `omnitron service install`. L'installazione rifiuta un backend o un owner in esecuzione invece di arrestarli implicitamente.

Il piano predefinito vincola entrambi i ruoli al runtime selezionato. Per preparare un owner installato diverso, usa `omnitron service install --prepare --owner-runtime <sha256>`. Il verificatore ordinario degli artefatti controlla i suoi byte sigillati, la compatibilità nativa e le capacità di esecuzione rispetto al backend selezionato. Il piano registra entrambi gli hash e genera ciascun ruolo dal proprio eseguibile; l'installazione richiede gli stessi hash dell'owner e del backend selezionato nonché lo stesso ambito di servizio. Ciò consente una combinazione di ripristino esplicitamente qualificata senza modificare i file di servizio generati. Non stabilisce la compatibilità dell'applicazione o dello schema dei dati: qualificali separatamente, incluse eventuali limitazioni del monitoraggio dei sorgenti.

Dopo aver arrestato l'istanza, ripeti `omnitron service install --prepare` per esaminare un diverso owner installato o un backend appena selezionato. La preparazione valida la struttura del piano salvato, l'istanza, la directory di esecuzione, l'ambito del servizio e le identità native dei ruoli. Copia esattamente l'ambiente privato salvato, inclusi i suoi segreti, anche quando la shell che esegue la preparazione non dispone delle variabili corrispondenti. Un record salvato non valido viene rifiutato; la preparazione non lo sostituisce con i valori predefiniti della shell. Esamina il nuovo piano prima di procedere con l'installazione. L'installazione continua a rifiutare le selezioni modificate di owner o backend finché una preparazione esplicita non ha registrato tali associazioni.

La preparazione e l'installazione condividono il lock operativo del runtime. L'installazione richiede inoltre che i job launchd siano scaricati, oppure che le unità systemd siano inattive senza alcun job in coda, e ricontrolla le evidenze dei processi prima di scrivere i file attivi. Risultati sconosciuti delle interrogazioni al sistema operativo causano il rifiuto dell'installazione. Per una finestra di manutenzione pianificata dell'owner, verifica innanzitutto che siano presenti un certificato di ripristino pronto, un guardian pronto senza operazioni in sospeso e una selezione del runtime stabilizzata; un certificato può diventare pronto prima che un passaggio di consegne sia terminato.

Per una finestra di manutenzione dell'owner, esamina e arresta ogni stack applicativo con `stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi esegui la stessa modalità con il relativo digest di revisione. Questo mantiene database, cache, gli altri container dello stack, la titolarità e le release selezionate, disabilitando in modo duraturo la ripresa dell'applicazione e isolando gli avvii di watcher e ripristino. Conferma l'uscita dei processi e ogni ricevuta per nodo prima di arrestare i servizi owner nativi. Non sostituire questa procedura con un arresto completo dello stack quando il piano richiede che l'infrastruttura rimanga disponibile. I container mantenuti da soli non dimostrano la sicurezza del ripristino dell'applicazione o dello schema dei dati; qualifica separatamente le release esatte e il ripristino di dominio. Dopo aver verificato il nuovo owner, avvia esplicitamente le release esaminate e controllane lo stato di salute. Un riavvio del backend o dell'owner non deve annullare silenziosamente l'arresto di manutenzione.

L'owner viene eseguito in `dev.omnitron.owner` su macOS o in `omnitron-owner.service` su Linux. Il servizio daemon esistente esegue un guardian, che detiene tutte le generazioni del backend. Utilizza le stesse funzioni di sostituzione e ripristino certificato della CLI. Gli aggiornamenti e il ripristino da CLI delegano attraverso il suo socket Unix privato, così un successore avviato da shell non può sfuggire alla supervisione del sistema operativo. L'identità di controllo privata del backend selezionato determina la home della sua istanza prima della ricerca del supervisore; un socket pubblico personalizzato non viene mai reindirizzato all'istanza predefinita della shell chiamante. Il ripristino ottiene l'istanza dal checkpoint validato o dal journal certificato e ne verifica la directory di esecuzione. Un guardian rifiuta l'aggiornamento o il ripristino di un'altra istanza. Nessun endpoint HTTP pubblico espone questo socket.

Un'ispezione periodica dello stato di salute del guardian non costituisce un'operazione dell'operatore. Un singolo comando può prenotare l'ammissione mentre tale ispezione in sola lettura termina, per al massimo dieci secondi. Un secondo comando, un ripristino attivo o uno shutdown viene rifiutato. L'ammissione ripete i controlli di isolamento prima di avviare il lavoro. Un comando scaduto non viene mai eseguito in seguito e `operationPending` include il comando prenotato. La correzione risiede nel guardian: sostituire solo il backend non può aggiornare il comportamento di ammissione di un guardian precedente.

Prima di accettare l'owner gestito, il backend verifica i PID principali nativi di launchd/systemd, il proprio processo padre guardian e, su Linux, i cgroup separati per owner e backend. I soli flag di configurazione o d'ambiente non possono stabilire l'isolamento. I punti di ingresso dei servizi verificano il proprio artefatto vincolato prima di importare il runtime. I candidati backend rimangono nel gruppo di processi del guardian; l'owner e i processi applicativi rimangono nel loro servizio separato.

Se un backend termina in modo anomalo, il guardian lo ripristina solo da un checkpoint certificato o da un'attivazione interrotta registrata. Se il guardian termina, il sistema operativo lo riavvia e si applicano gli stessi controlli di titolarità. I tentativi di ripristino utilizzano un backoff limitato e conservano il motivo quando lo stato non può essere dimostrato. `omnitron service status` legge la diagnostica del guardian anche mentre il backend non è disponibile; i file privati `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` forniscono le evidenze sottostanti. Un backend attivo non verificato non viene mai duplicato né terminato automaticamente.

Il servizio owner deliberatamente non si riavvia dopo un crash sullo stesso avvio dell'host. Alcune applicazioni classiche utilizzano gruppi di processi separati, quindi un nuovo owner non può presumere che tutti i processi del proprio predecessore siano scomparsi. Una ricevuta durevole distingue tra shutdown pulito, un nuovo avvio dell'host e titolarità incerta. Riconcilia i processi superstiti prima del ripristino dell'owner; modificare la sola ricevuta non costituisce una riconciliazione. Un normale `omnitron down` arresta sia i servizi sia le applicazioni, e `omnitron up` li avvia nuovamente. I riavvii OS del solo backend mantengono le applicazioni quando è disponibile un checkpoint certificato.

Per l'ambito di sistema, esegui la preparazione come account non-root proprietario dell'istanza con `omnitron service install --scope system --prepare`, quindi chiedi a un amministratore di installare i file delle unità verificati nei percorsi segnalati. Le unità di sistema indicano esplicitamente tale account. Non preparare il runtime applicativo come root né copiare segreti nelle direttive d'ambiente delle unità. Il record privato di supervisione conserva i valori d'ambiente richiesti dal runtime; le definizioni delle unità contengono solo il percorso dell'istanza.

### Migrazione di un nodo Linux esistente {#migrating-an-existing-linux-node}

Un daemon accoppiato detiene i propri processi applicativi. La sua prima transizione verso servizi di sistema indipendenti richiede un riavvio controllato delle applicazioni. Le successive sostituzioni del **backend** mantengono l'owner, i PID delle applicazioni e i binding alle dipendenze di runtime. La sostituzione dell'owner stesso richiede comunque una finestra di manutenzione.

Prepara una copia sigillata usando l'eseguibile Node e le dipendenze installate di quel nodo. Prima di arrestare qualsiasi componente, valida i lettori di bootstrap delle applicazioni, lo stato di salute operativo, i permessi del socket privato, l'identità nativa del supervisore e l'ambiente salvato. Salva la vecchia configurazione, le definizioni delle unità, le registrazioni dei progetti e i backup online di SQLite; prepara le nuove unità owner/backend e una procedura concreta di rollback accanto all'installazione in esecuzione.

Una sostituzione dell'owner richiede inoltre verifiche di ripristino a freddo delle applicazioni in entrambe le direzioni. Esegui la normale ammissione delle release rispetto alle registrazioni effettive dei progetti, agli input di configurazione e agli archivi selezionati sia per la versione candidata sia per il rollback. L'handle di avvio conservato di un'applicazione in esecuzione non dimostra che un nuovo owner possa caricarne la release dopo la modifica di tali input. I soli controlli riusciti sul passaggio di consegne del backend non qualificano tale ripristino. Risolvi le divergenze nelle dichiarazioni prima della finestra di manutenzione; non aggirare la verifica dei digest durante il ripristino.

I processi figli di bootstrap e i pool utilizzano la `cwd` dichiarata dall'applicazione, ripiegando sulla relativa directory di progetto. I file persistenti appartengono a quella posizione o a una directory dati configurata esplicitamente, mai al runtime sigillato dell'owner. Valida questo confine con processi figli reali; un hash di pacchetto invariato non giustifica scritture impreviste in un albero di runtime installato.

Conserva l'account esistente dell'istanza, la home e i binding alle dipendenze applicative. Il passaggio di un'installazione legacy di proprietà di root a un altro account costituisce una migrazione separata: può influire sui file dell'applicazione, sulle credenziali e sull'accesso ai container. Il flusso automatico `service install --prepare` continua a richiedere un account non-root per le nuove installazioni di sistema. Una migrazione verificata da un amministratore di un'istanza esistente di proprietà di root deve mantenere esplicitamente tale identità e i percorsi privati di controllo; non autorizza un secondo daemon né socket condivisi.

Durante la finestra approvata, disabilita il monitoraggio dei file, arresta le applicazioni in modo controllato, verifica che i relativi processi siano terminati, quindi dismetti il vecchio daemon. Abilita l'esecuzione residente, seleziona il runtime sigillato e installa i due servizi supervisionati in modo indipendente. Avvia l'owner prima del backend. Conferma l'inventario originale delle applicazioni, lo stato di salute operativo, il certificato di ripristino pronto, i cgroup nativi separati e la consegna duratura dei log prima di passare a un altro nodo.

Pianifica separatamente l'avvio dei processi e la prontezza di dominio. Un elaboratore di flussi può risultare online mentre ricostruisce una finestra di osservazione completa; una connessione sana o un PID in esecuzione non costituiscono prova che i suoi output siano utilizzabili. Imposta il budget di accettazione in base ai reali requisiti di dati del carico di lavoro, alla latenza di avvio e alla cadenza di campionamento. Ad esempio, una finestra di ingresso di cinque minuti può richiedere un ulteriore minuto intero al confine della finestra. Un timeout generico di quattro minuti sullo stato di salute forzerebbe un rollback inutile e creerebbe una seconda lacuna in quell'input.

Registra l'ultimo controllo in sospeso, il relativo motivo e il tempo di attesa trascorso. Una connessione successiva riuscita sostituisce nella diagnosi un precedente errore di socket; non segnalare quell'errore obsoleto quando l'effettivo blocco è lo stato di salute di dominio. Conserva il risultato originale dello stato di salute e trattieni gli output dipendenti finché il controllo non viene superato. Non simulare mai la completezza, non riprodurre una previsione mancata né riavviare ripetutamente un raccoglitore sano per eliminare un avviso sulla finestra dati. Includi gli stessi requisiti di prontezza nella verifica del rollback. Se il ripristino del runtime è riuscito ma la prontezza dei dati è in sospeso, segnala questi stati separatamente e verifica il ripristino prima di chiudere il registro di manutenzione.

Il rollback ripristina la titolarità del servizio, la configurazione e il runtime conservato. Deve prima dimostrare che il nuovo owner e i suoi processi applicativi si sono arrestati. Conserva i log appena scritti, le conferme di replica e i dati applicativi: non ripristinare sopra di essi uno snapshot SQLite precedente alla transizione. Conserva i journal di runtime ed esecuzione della transizione fallita a fini diagnostici.

Il deployment remoto delle applicazioni riconosce un backend gestito sigillato e stabilizzato tramite il runtime selezionato, il processo padre guardian nativo e i cgroup separati di owner e backend. Una selezione obsoleta o un processo non corrispondente viene rifiutato. Il flusso accoppiato `fleet upgrade` rifiuta un nodo supervisionato in modo indipendente prima di arrestare o riassociare qualsiasi applicazione. Usa `fleet rollout` per i backend gestiti remoti registrati e `backend upgrade <sealed-runtime>/packages/0/dist` per il supervisore locale. Mantieni i bundle di framework ancora referenziati dalle applicazioni.

## Metadati di checksum sulle migrazioni esistenti {#checksum-metadata-on-existing-migrations}

L'aggiunta di un checksum dichiarato a una migrazione procedurale esistente non modifica la relativa operazione sullo schema. Il controllo di compatibilità condiviso utilizzato dalla selezione a freddo e dalla sostituzione del backend ammette questa modifica solo quando tutti i file e le cartelle di migrazione sono invariati e la sintassi eseguibile del registro è identica dopo aver rimosso tali proprietà letterali di checksum. Nomi, ordine, binding `up`/`down` importati e riferimenti alle migrazioni SQL devono rimanere invariati. Voci dinamiche, corpi modificati, hook, istruzioni aggiuntive e la sostituzione di un checksum già dichiarato vengono rifiutati. L'ispezione analizza i registri senza importarli né eseguire il codice di migrazione.

Un guardian precedente confronta ancora l'intero registro byte per byte. La CLI candidata spiega questa limitazione prima di eseguire qualsiasi drenaggio. Utilizza la [transizione esistente del guardian](#updating-the-guardian) per installare un guardian con `migrationChecksumMetadata: 1`, mantenendo il backend selezionato, il proprietario dell'esecuzione e i processi dell'applicazione. Ripeti quindi `backend upgrade --check` e la transizione del backend revisionata. Ciò non richiede la sostituzione del proprietario; altre modifiche alle capacità del proprietario restano un'operazione di manutenzione separata.

Nessuna riga della cronologia delle migrazioni viene riscritta o adottata da questo controllo di compatibilità. I checksum storici nulli rimangono sconosciuti, inclusi i relativi tempi di esecuzione originali. Il rollback a un registro precedente può rimuovere le dichiarazioni di checksum, ma non rimuove mai i checksum registrati dal database. Quel runtime precedente potrebbe non essere in grado di verificare tali dichiarazioni; non deve essere segnalato come nuova prova di integrità. Le modifiche a SQL o allo schema richiedono comunque il piano di schema separato descritto di seguito.

## Espansione compatibile dello schema {#compatible-schema-expansion}

Le modifiche allo schema e la sostituzione del backend sono operazioni separate. `omnitron backend schema prepare` legge il database del master in esecuzione e salva un piano privato; `omnitron backend schema apply` applica o riprende tale piano sotto lo stesso advisory lock di Kysera delle normali migrazioni Omnitron.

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

La preparazione installa il candidato sigillato senza selezionarlo né eseguirlo come backend. A partire da Omnitron 0.4.13, utilizza la stessa verifica aggiornata della proprietà prevista per il passaggio di consegne del backend: un backup noto di proprietà locale può proseguire mentre il database viene ispezionato. Questa verifica non annulla il backup né certifica il ripristino. L'applicazione dello schema richiede comunque un certificato di ripristino inattivo aggiornato; nessuna operazione DDL è autorizzata dalla sola preparazione. Il piano identifica entrambi gli hash completi dei runtime, l'istanza, l'effettivo database PostgreSQL e l'identità dello schema, i corpi delle migrazioni invariati, il registro ordinato, i nuovi checksum esatti, la cronologia attuale e il proprietario mantenuto. Non contiene alcuna password del database. Sono ammesse solo le migrazioni dichiarate esplicitamente come espansioni retrocompatibili nella policy revisionata del candidato. Un nuovo nome di file da solo non è sufficiente. La policy pubblicata per la versione 0.4.13 copre gli esiti delle ricevute di replica, la cronologia delle metriche, i lease del cluster e i record nullable di ammissione della pipeline. Ciascun candidato dichiara le proprie espansioni supportate in `schema-expansion-policy.ts`. Un rollback del runtime mantiene le colonne additive e i relativi dati. Non deve eseguire una migrazione down distruttiva per cancellare le richieste revisionate o la cronologia di ripristino. Qualifica il runtime di rollback mantenuto rispetto allo schema espanso e alla relativa proiezione DTO pubblica.

L'applicazione verifica nuovamente l'istanza attiva e la selezione. Pubblica in modo durevole l'esatta ricevuta di compatibilità **prima** di eseguire il DDL, quindi ricontrolla la cronologia sulla connessione bloccata di Kysera. L'acquisizione del lock sul database è limitata a cinque secondi per lock e le singole istruzioni a sessanta secondi; un database bloccato genera un errore, non un'attesa illimitata sullo schema. Un'interruzione del coordinatore può lasciare un piano approvato: esegui nuovamente lo stesso comando `apply`. Le aggiunte già sottoposte a commit vengono riconosciute tramite i relativi checksum registrati e non vengono rieseguite. Modifiche non correlate alla cronologia, derive, definizioni mancanti o un database diverso arrestano l'operazione.

Il journal del demone ora memorizza i nuovi checksum del contenuto tramite la colonna checksum nullable di Kysera. Nomi esistenti, timestamp e checksum legacy sconosciuti rimangono invariati; ciò non attesta retroattivamente il codice sorgente precedente. L'ispezione in sola lettura non crea mai la colonna. Durante la configurazione della migrazione, Kysera la aggiunge mantenendo il lock esistente. Il journal distribuito e l'identità del lock vengono mantenuti.

Un runtime di compatibilità accetta la cronologia delle migrazioni future solo quando una ricevuta privata corrisponde al proprio artefatto immutabile, ai corpi delle migrazioni originali, all'identità del database e a ogni checksum futuro osservato. Ciò supporta anche un riavvio a freddo dopo il commit di una migrazione nel caso in cui il coordinatore termini prima di contrassegnare il piano come completato. Le righe future sconosciute o prive di checksum vengono rifiutate. Un runtime di compatibilità non può eseguire il rollback di migrazioni di cui non è proprietario.

Nelle build contenenti `d52ccdde`, l'avviso **Linux storage degraded** aggiunge la migrazione PostgreSQL `018_host_storage_alert` sul master e la migrazione `002_host_storage_alert` sui nodi SQLite. Prima dell'espansione, esegui un backend compatibile in grado di distinguere gli avvisi generati localmente dagli eventi ricevuti da un nodo autenticato. Omnitron verifica il writer mantenuto e il corpo esatto della migrazione. Un evento precedente la cui origine non può essere stabilita rimane nella cronologia come non verificato. Il master associa il nuovo schema a entrambi i runtime sigillati nella propria ricevuta locale. Un nodo SQLite applica la propria migrazione all'avvio e può tornare a quel backend compatibile mantenendo intatta la propria cronologia locale. [Diagnostica dello storage host](./diagnostics.md#host-storage-health)

Per tornare al bridge mantenuto, usa `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Lo schema rimane espanso. Sia l'aggiornamento sia il rollback rivalidano il piano applicato e il database; `--schema-plan` non è una forzatura generica di compatibilità. Conserva il piano, la ricevuta, l'indice delle ricevute ed entrambe le release sigillate per tutto il tempo in cui il rollback rimane necessario.

A partire da Omnitron 0.4.13, un'istanza gestita arrestata può selezionare un runtime installato utilizzando la stessa evidenza applicata:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Il database viene ispezionato tramite l'ambiente gestito privato. Il binario di rollback originale rimane fissato; un candidato corretto deve mantenere l'intero albero delle migrazioni master e nodo della destinazione. L'approvazione pubblicata, l'identità del database, l'ordine del registro, i checksum e la cronologia vengono rivalidati. L'ispezione utilizza sessioni PostgreSQL in sola lettura. Non è implicato alcun DDL né alcuna nuova approvazione. Continuano ad applicarsi il normale requisito di servizio arrestato e la verifica dell'infrastruttura. Altri formati persistenti, come un backup sconosciuto revisionato, possono vietare indipendentemente un backend precedente anche quando il suo schema SQL è compatibile.

Dopo un rollback a livello applicativo, lo schema additivo potrebbe essere già stato sottoposto a commit. Per un candidato corretto con **definizioni di migrazione identiche**, prepara un nuovo binding dal piano applicato mantenuto:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La preparazione verifica i runtime sigillati originali, l'identità del database, l'ordine del registro, i corpi delle migrazioni, i checksum e l'intera cronologia di esecuzione. Mantiene la baseline originale; i checksum legacy sconosciuti restano sconosciuti. L'applicazione del nuovo binding acquisisce lo stesso lock di migrazione e non esegue alcun DDL quando l'espansione revisionata è già completa. Un piano incompleto deve essere prima ripreso; una nuova migrazione, una cronologia modificata o un runtime di rollback estraneo vengono rifiutati. Il piano originale e la ricevuta restano disponibili per audit e rollback.

Questo flusso di lavoro copre attualmente le espansioni PostgreSQL del master. Le transizioni SQLite dei nodi locali, le modifiche distruttive dello schema, i cambi di ordine e le modifiche ai corpi delle migrazioni distribuite richiedono un rollout separato. Nessun endpoint pubblico di Console può eseguire piani di schema o artefatti locali.

## Aggiornamento del guardian {#updating-the-guardian}

`omnitron backend guardian` gestisce il guardian indipendentemente dalla selezione del backend e dall'execution owner. Per i servizi utente supportati e i servizi di sistema Linux qualificati di proprietà di root, `omnitron backend guardian prepare` salva un piano e `omnitron backend guardian apply` lo applica o lo riprende:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passa a `guardian prepare` la radice del runtime sigillato, non la sua sottodirectory `packages/0/dist`. Quella directory compilata è l'input per `backend upgrade`; l'installer del guardian risolve i propri file dal manifest del runtime. Il rollback revisionato utilizza l'artefatto registrato per ciascun ruolo quando queste release differiscono.

Usa un runtime di gestione che fornisca `--check`. Legge il piano preparato e ricontrolla il backend selezionato, l'owner, l'inventario, le operazioni in sospeso, la unit nativa e il confine di arresto Linux senza avviare la transizione. Verifica `phase: prepared` e `checked: true` prima dell'approvazione. Un piano completato restituisce la propria ricevuta precedente con `checked: false`, che non rappresenta una nuova verifica di prontezza. `apply` esegue nuovamente i controlli sotto il lease di installazione.

Dopo aver esaminato le evidenze correnti, applica lo stesso piano separatamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se il launcher installato è precedente a questi comandi, invoca direttamente l'eseguibile `node` del candidato e `packages/0/dist/cli/omnitron.js`. La preparazione verifica e installa il runtime di gestione sigillato, registra il file della unit caricato e le identità correnti dell'owner e delle applicazioni, quindi salva un piano privato. Non arresta i servizi. Il record contiene la configurazione di supervisione e la unit originali per il ripristino; non pubblicarne il contenuto.

Il backend in servizio fornisce il percorso del proprio socket pubblico tramite il suo servizio di controllo privato autenticato. La lettura di questa configurazione non richiede un certificato di ripristino. Con `backupHandoffProtocol: 1`, il piano registra anche gli esatti tentativi di backup di proprietà locale che la transizione può annullare. La preparazione e `--check` si limitano a ispezionare queste operazioni. I ripristini, gli esiti sconosciuti e le operazioni senza proprietà locale confermata restano bloccanti.

`apply` passa i riferimenti revisionati all'handoff ordinario del backend. Prima della preparazione, e di nuovo rispetto al checkpoint congelato prima di ritirare il vecchio guardian, la transizione rivalida l'artefatto del backend selezionato e il contratto di adozione. Un tentativo già terminato viene osservato senza riproduzione; un tentativo attivo nuovo o modificato richiede un nuovo piano. Dopo aver completato il drain dei backup approvati, il backend ottiene il suo checkpoint rigoroso e registra un intento di attivazione. Solo allora Omnitron arresta il job nativo del sistema operativo del guardian, sostituisce la sua unit e la configurazione privata e avvia il nuovo guardian. La release esistente del backend viene ripristinata con una nuova epoch del controller. I processi dell'owner e delle applicazioni rimangono nel loro job separato. Le richieste della CLI e della Console vanno in pausa mentre il controllo del backend viene ripristinato.

Se la risposta della preparazione va persa, il piano rimane in stato `preparing` con un `prepareBinding` SHA-256 persistito che vincola ID del piano, hash del runtime, PID, revisione della selezione, grant del controller e digest della configurazione (cancellati in caso di interruzione). La prosecuzione dello stesso piano deve osservare il ticket originale del controller e il binding corrispondente; non ripete mai una preparazione non confermata né deduce il successo da una risposta mancante.

Un pool può riciclare un worker mentre un piano attende la revisione. Se il controllo in sola lettura rifiuta un inventario modificato prima del ritiro, prepara un nuovo piano ed esamina il nuovo PID e le nuove evidenze dell'inventario. Conserva la vecchia ricevuta. Una modifica avvenuta dopo l'avvio della transizione richiede l'ispezione della sua fase originale e del checkpoint.

Il piano è riprendibile: esegui lo stesso comando `apply` dopo un'interruzione del coordinator. Rifiuta unit modificate, un owner diverso, un inventario delle applicazioni cambiato o un'attivazione in conflitto. Un piano completato restituisce la propria ricevuta originale senza avviare un altro processo; usa `omnitron backend status` per verificare lo stato attuale. Per tornare a un guardian precedente, prepara un nuovo piano per il relativo runtime sigillato conservato. Non viene eseguita alcuna migrazione del database e i controlli di compatibilità del candidato backend restano attivi.

La sostituzione del guardian supporta servizi utente launchd/systemd e servizi di sistema Linux di proprietà di root con una unit caricata e arrestabile indipendentemente. Per l'ambito di sistema, la preparazione verifica la unit installata, il relativo eseguibile, la propagazione dell'arresto, gli hook e i drop-in. `apply` ricontrolla queste proprietà e preserva l'account, l'ambiente e la working directory della unit. Prepara ed esamina un piano del guardian separato per le installazioni precedenti al fenced fleet handoff. L'aggiornamento del runtime dell'execution owner richiede ancora una finestra di manutenzione delle applicazioni.

Su Linux, l'intero cgroup del guardian deve contenere esclusivamente il guardian e il backend registrati, senza discendenti occupati. Un rifiuto segnala il gruppo relativo e i PID attesi/osservati separatamente dallo stato congelato o ambiguo del gruppo. Un'ispezione dello stato di salute può avviare brevemente un altro processo nel gruppo radice. Durante la preparazione e al controllo del confine di arresto post-drain in `applySupervisorTransition`, Omnitron può attendere fino a 1,5 secondi tra ispezioni complete quando sono presenti entrambi i processi originali (`observeServiceFence` con una callback `revalidate`). Verifica gli stessi cicli di vita dei processi e rivalida inventario dell'owner, record di avvio, piano di transizione, selezione e attivazione dopo l'uscita del figlio transitorio e prima di arrestare la unit del guardian (senza mai ripetere preparazione, attivazione o ritiro). Se il rifiuto persiste, ispeziona i PID segnalati. Un processo mancante, un discendente occupato o uno stato ambiguo del gruppo fanno fallire l'ispezione. La revisione e l'applicazione controllano immediatamente l'ambito corrente, incluso il controllo prima di arrestare la unit.

Il kernel definisce `cgroup.procs` come un insieme non ordinato di processi e può ripetere un PID durante una lettura. Il reader normalizza l'ordinamento e le voci ripetute mantenendo il rifiuto rigoroso di processi aggiuntivi o mancanti. I cicli di vita dei processi, le identità degli eseguibili e l'appartenenza al cgroup vengono controllati indipendentemente due volte; la normalizzazione non esonera da questi controlli. Consulta l'[interfaccia cgroup v2 di Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Il monitor del checkpoint di ripristino riprova una snapshot occupata una sola volta dopo 250 ms. Ciò evita di campionare ripetutamente un breve drain delle metriche nella stessa fase di un periodo condiviso di cinque secondi. Un owner occupato non viene mai certificato: generazione del controller, operazioni in corso e revisione della proprietà devono comunque coincidere. Uno stato persistentemente occupato rimane `pending` e l'arresto del monitor annulla il nuovo tentativo programmato.

## Confini di arresto dell'owner {#owner-shutdown-boundaries}

L'aggiornamento dell'owner è un'operazione di manutenzione separata rispetto a un handoff del backend. Esegui il drain delle applicazioni tramite il servizio di controllo privato dell'owner, verifica che i relativi PID siano terminati, richiedi l'arresto controllato dell'owner e attendi la sua ricevuta pulita durevole prima di scaricare o sostituire il servizio nativo. Un timeout costituisce una transizione fallita; non avviare un secondo owner né proseguire con l'host successivo.

Le nuove unit systemd dell'owner usano `SendSIGKILL=no` mantenendo il proprio cgroup e `Restart=no`. Un timeout di arresto lascia i processi irrisolti per un ripristino esplicito; non autorizza una terminazione forzata. Le unit già installate mantengono le impostazioni precedenti fino a un aggiornamento revisionato della unit. launchd mantiene il suo timeout finito di sistema operativo: completa l'arresto controllato privato prima di scaricare il relativo job, anziché impostare un timeout di arresto di sistema infinito.

L'owner registra le fasi di arresto (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Gli errori di arresto delle applicazioni non saltano il tentativo finale di terminazione del process manager. Qualsiasi passaggio fallito di arresto delle applicazioni, drain del manager, terminazione o persistenza impedisce una ricevuta pulita; chiamate di arresto ripetute mantengono tale risultato fallito. I cicli di vita dei PID nativi e i gruppi di processi vuoti devono comunque essere verificati indipendentemente. Il metodo pubblico `stopAll` delle applicazioni lascia il manager utilizzabile; solo il ciclo di vita dell'owner esegue il suo arresto terminale. Conserva una ricevuta non pulita e il journal nativo. Il ripristino richiede prove sul ciclo di vita registrato dell'owner, sull'inventario delle applicazioni arrestate e sui gruppi di processi vuoti del sistema operativo; la sola modifica di una ricevuta non costituisce mai una prova. Conserva tali evidenze e la ricevuta originale quando registri una riconciliazione esplicita.

La riconciliazione esplicita dei crash supporta launchd su macOS e i servizi di sistema systemd su Linux. La CLI sigilla l'osservazione nativa prima di un drain approvato separatamente, quindi la verifica nuovamente prima di emettere una conferma monouso. La preparazione richiede la prova che tutte le identità precedenti registrate dell'owner siano terminate e che non esista alcun socket attivo dell'owner. Un backend/guardian sopravvissuto e il relativo socket rimangono nell'inventario sigillato; non impediscono la preparazione di un piano revisionabile. Devono essere arrestati, insieme a tutti i processi applicativi e ai socket registrati, prima della conferma. La preparazione non autorizza mai un drain né avvia un nuovo owner. L'owner sostitutivo verifica le stesse evidenze sotto un lock del kernel a descrittore ereditato (`lockf` su macOS, `flock` su Linux). L'uscita dell'helper lascia il lock detenuto da Node; la morte del processo lo rilascia senza richiedere la rimozione di lock file obsoleti. La ricevuta originale non pulita rimane intatta e un record di consumo durevole impedisce la riproduzione in caso di pubblicazione interrotta della conferma.

Le evidenze macOS vincolano il dominio launchd e l'UUID della sessione di avvio, le identità di nascita dei PID, i discendenti osservati, i gruppi di processi trattenuti e i socket Unix della directory di esecuzione. Includono i worker non Node. Le barriere dell'host e del ciclo di vita dei processi condividono lo stabile `kern.bootsessionuuid`; il cambiamento del testo legacy `kern.boottime` non è mai prova di un riavvio. Una ricevuta legacy sporca viene preservata e può essere vincolata all'UUID corrente solo mediante riconciliazione esplicita sigillata. Le ricevute di arresto legacy pulite restano valide per il normale avvio; l'assemblaggio dei log mantiene i writer legacy attivi non confrontabili. Le nascite dei processi vengono raccolte in UTC tramite un unico contratto di identità condiviso per il recupero dei log, le evidenze native dell'owner e il coordinamento del rollout. Un'identità legacy in ora locale rimane ambigua finché il relativo PID è vivo; la modifica del fuso orario dell'osservatore non può dimostrare la morte del processo né sbloccare una barriera di aggiornamento. I nuovi piani di ripristino macOS usano il protocollo 2, quindi gli strumenti di ripristino precedenti li rifiutano anziché interpretare erroneamente l'identità UTC. Usa lo strumento di ripristino e l'owner correnti per un tale piano; un owner legacy richiede una procedura di ripristino compatibile revisionata separatamente. I journal di rollout mantengono un campo di nascita legacy nullo accanto al ciclo di vita canonico, così i backend più vecchi mantengono in modo conservativo un writer attivo durante il rollback. A differenza dei cgroup di Linux, i gruppi di processi non possono rilevare un processo non registrato che si sia staccato e abbia cambiato padre prima dell'osservazione. Fornisci l'intera coorte registrata e verifica indipendentemente il drain; osservazioni native incomplete rifiutano il ripristino. Il ripristino non invia mai segnali ai processi né ne adotta gli handle. Consulta la [procedura di ripristino da CLI](./cli.md#recover-after-an-execution-owner-crash).

## Modifica del routing dei log dell'owner {#changing-owner-log-routing}

Una unit launchd generata dalla versione corrente di Omnitron conserva stdout strutturato insieme a stderr; systemd utilizza il journal nativo. Consulta i [journal dell'owner e del supervisor](./observability.md#owner-and-supervisor-journals) per i percorsi e i limiti di conservazione. Le unit launchd generate in precedenza possono ancora contenere `StandardOutPath=/dev/null`.

Per una correzione relativa esclusivamente al logging, mantieni esattamente lo stesso runtime dell'owner, l'eseguibile Node, gli argomenti, l'ambiente e la policy di riavvio. Esegui il backup della unit installata e modifica soltanto la sua destinazione stdout. Prepara il rollback prima di scaricare il job: modificare un file plist su disco non ripara lo stdout dell'owner attivo. Arresta in modo controllato il backend e l'owner, verifica la ricevuta pulita di arresto dell'owner, ricarica il job corretto, quindi ripristina il backend e l'esatto inventario delle applicazioni. Conferma che i nuovi record JSON e stderr raggiungano la destinazione. Se l'avvio o lo stato di salute delle applicazioni falliscono, arresta in modo controllato i job candidati e ricarica la unit salvata con lo stesso runtime fissato. Preserva i database e i dati degli esperimenti; non ripristinare una snapshot di database obsoleta sopra nuove scritture. Un arresto incerto dell'owner richiede riconciliazione, non l'avvio automatico di un secondo owner.

## Client RPC di lunga durata {#long-lived-rpc-clients}

Il backend si riconnette inoltre all'execution owner residente dopo la caduta di un socket privato. Ogni connessione ricontrolla proprietà e permessi del socket, quindi verifica l'identità dell'owner prima di inviare cursori di eventi conservati, conferme di ricezione o mutazioni. Un owner diverso non viene mai adottato automaticamente. Il polling di osservazione utilizza un proprio trasporto con una scadenza di quattro secondi per richiesta; una richiesta di monitoraggio lenta non può accumulare poll abbandonati né interrompere un'operazione applicativa di lunga durata. Un errore di conferma (acknowledgment) genera una diagnostica distinta rispetto a un errore di osservazione. Entrambi si risolvono una volta completata con successo l'operazione corrispondente.

Le richieste di osservazione concorrenti condividono la stessa operazione in sospeso. L'attivazione del replay attende tale operazione, incluse persistenza e conferma, invece di restituire il controllo prematuramente perché un poll periodico è già in esecuzione. Una scrittura o una conferma non riuscita lascia comunque i record nel journal dell'owner e solleva la diagnostica di consegna; il completamento della sola osservazione non costituisce prova di consegna durevole.

I client restituiti da `createDaemonClient()` e il client TCP della flotta si riconnettono alla chiamata successiva dopo una disconnessione del backend. Gli handle di servizio ottenuti con `client.service(name)` restano utilizzabili: ogni chiamata risolve il servizio rispetto alla connessione corrente. Netron continua a gestire discovery, serializzazione, proprietà remote e trasporto degli stream.

Chiamate ripetute o concorrenti a `Netron.connect(address)` condividono un unico peer persistente su quell'istanza. Una sostituzione esplicita annulla una riconnessione pianificata ormai obsoleta. Principal distinti o connessioni gestite in modo indipendente richiedono istanze Netron separate con ID univoci.

Gli handshake del trasporto binario hanno una durata limitata. La disconnessione rifiuta immediatamente una connessione non completata; l'arresto di Netron annulla gli handshake in sospeso e i timer di riconnessione. Una disconnessione tardiva proveniente da una connessione precedente non può rimuovere un peer sostitutivo con la stessa identità.

Un'invocazione già inviata quando la connessione cade viene rifiutata immediatamente con `TransportLostError`, includendo il relativo `pendingPacketId`. Si tratta di un esito sconosciuto, non di un timeout della richiesta. **Non viene mai rieseguita automaticamente:** una risposta mancante non dimostra che una mutazione non sia stata confermata (committed). Ispezionare l'ID dell'operazione o lo stato corrente prima di decidere se inviarla nuovamente. I live stream e i riferimenti appartenenti alla vecchia connessione devono essere riaperti dal rispettivo consumer.

Durante un handoff ordinato, le nuove richieste e i nuovi task ricevono un rifiuto esplicito `SHUTTING_DOWN` mentre il lavoro già ammesso viene completato (drain). Una disconnessione forzata può comunque rendere indisponibile una risposta. La consegna persistente di log e metriche segue un protocollo separato: journal e outbox conservano gli ID originali fino alla conferma del commit su database, in modo che le conferme perse possano essere riprodotte in sicurezza. Consultare [acquisizione, persistenza e replay](./observability.md#capture-persistence-and-replay). Le chiamate RPC generiche, i live stream e i gestori di eventi arbitrari non acquisiscono consegna durevole da una riconnessione del trasporto.

Aggiornare i consumer a lunga durata a questo client prima di fare affidamento sulla sostituzione del backend. L'aggiornamento del backend non può sostituire il codice client già caricato in un altro processo; i consumer meno recenti che mantengono un proxy di servizio raw necessitano di un riavvio controllato separato con la dipendenza aggiornata. Fissare (pin) tale dipendenza indipendentemente dal backend, specialmente per le applicazioni con verifiche di integrità a runtime registrate.

## Sonde socket di breve durata {#short-lived-socket-probes}

Titan PM controlla i vecchi file socket Unix prima di valutarne la rimozione. Una connessione attiva resta aperta fino al primo saluto (greeting) del server, a EOF o a una scadenza limitata di 250 ms; solo un `ECONNREFUSED` esplicito su un vecchio percorso privo di owner ne consente la rimozione. Questo evita di chiudere immediatamente prima che un'applicazione mantenuta attiva invii il proprio saluto durante l'avvio del backend.

Netron annulla inoltre un saluto non ancora inviato quando la connessione si chiude e osserva il risultato della scrittura. Una chiusura prevista prima dell'handshake è un evento di debug; un errore di scrittura su una connessione aperta è un errore con `connectionId`, trasporto e `phase: handshake`. Non sopprimere tutti gli errori di scrittura del trasporto: una RPC applicativa non riuscita richiede una propria valutazione della consegna.

## Operazione interrotta {#interrupted-operation}

Controllare l'errore del comando originale e la directory di esecuzione privata prima di intervenire. Non stampare né pubblicare mai il contenuto dei checkpoint: includono configurazione risolta e variabili d'ambiente.

| Stato | Azione |
| --- | --- |
| Necessario stato in sola lettura mentre la RPC pubblica è non disponibile | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` riporta fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` o `unconfirmed`) senza modificare lo stato |
| Preparato, il backend originale non si è ritirato | `omnitron backend abort /absolute/private/handoff-ID.json` lo ripristina |
| Backend ritirato o candidato fallito; nessun backend attivo | `omnitron backend recover /absolute/private/handoff-ID.json` ripristina l'artefatto precedente con una nuova epoca |
| Il successore è pronto, ma la pubblicazione della selezione è stata interrotta | `backend recover` convalida artefatto, owner, epoca e inventario, quindi conferma tale processo esistente |
| Sospensione `prepared` dell'utente macOS gestito dopo che la sorgente ripristinata ha pubblicato `ready` ed è uscita | `omnitron --json backend recover --certified-source --check`, poi `--review <sha256>` per archiviare la sospensione non confermata e autorizzare la continuazione sulla stessa release |
| Il marcatore del backend appartiene a un processo attivo non correlato o al backend attivo originale | Il ripristino rifiuta il subentro; ispezionarlo oppure annullare una preparazione che non si è ancora ritirata |
| L'owner è terminato, l'inventario è cambiato o il checkpoint è obsoleto | Il ripristino automatico viene rifiutato; riconciliare lo stato effettivo dell'applicazione prima di pianificare la manutenzione |
| Il commit del journal è incerto | Il ripristino legge il grant durevole prima di preparare un'altra epoca |

I checkpoint di ripristino descrivono una specifica sostituzione, non un backup continuamente aggiornato dello stato del progetto. Non devono essere riprodotti dopo modifiche non correlate alla configurazione o all'applicazione.

Per le installazioni utente macOS gestite in cui il backend precedente è terminato mentre l'owner rimaneva in `prepared`, il ripristino della sorgente preparata richiede un guardian sostitutivo che annunci `preparedSourceRecoveryProtocol: 1`. La sostituzione del guardian verifica sia il PID terminato sia la supervisione launchd scaricata tra `bootout` e `bootstrap`, e registra `started` prima di `bootstrap` in modo che la ripresa di un passaggio interrotto non emetta mai chiamate duplicate a `bootout` o `bootstrap`. In presenza di una sospensione durevole, il guardian annulla solo l'esatto ticket originale non confermato e richiede un unico ticket sostitutivo con il proprio `controllerId` persistito anziché ritentare una conferma persa.

Quando si verifica l'infrastruttura ripristinata su un handoff `preparedSource`, una sonda di salute Docker bloccata per timeout (`exitCode: -1`) può essere sostituita da una sonda successiva superata (`exitCode: 0`) solo a fronte di identico ID container, `startedAt`, stato running/healthy e timestamp strettamente crescenti. `omnitron backend installation --recovery` separa i controlli dell'ambiente dai controlli dello scrittore e segnala categorie `stateMismatch` esatte (`readiness`, `probe-identity`, `probe-time`, `state` o `missing`). Durante la continuazione `--certified-source`, la rotazione del pool di worker è consentita solo quando appartenenza delle applicazioni, generazioni, watch e conteggi dei worker corrispondono e l'adozione dell'infrastruttura nativa viene riverificata.

## Diagnostica e accesso {#diagnostics-and-access}

`omnitron status --json` include `execution`; `omnitron backend status --json` riporta PID/identità dell'owner, epoca del controller, fase, età dell'osservazione e fattori bloccanti. Una connessione all'owner mancante rende sconosciuto lo stato dell'applicazione. Il backend non deduce che le applicazioni si siano arrestate a causa di un guasto del canale di controllo. `execution.connection` segnala `connected`, `unavailable` o `owner-changed`, il timestamp dell'ultima osservazione riuscita e un errore concreto. Un'osservazione più vecchia di cinque secondi risulta non disponibile ancor prima che una richiesta fallita ritorni. `omnitron backend status` utilizza l'endpoint indipendente di controllo stato se non è possibile leggere l'inventario delle applicazioni. Impostazioni della Console → Generali mostra le stesse informazioni di connessione e il PID del guardian di supervisione indipendente; la barra di stato contrassegna i conteggi delle applicazioni mantenute come obsoleti e verifica la raggiungibilità del backend in modo indipendente.

Quando sia l'owner sia il backend includono `df0cf685`, i poll di stato di routine e i controlli di handoff scambiano identità dei processi, stato di salute e cursori degli eventi. Una richiesta per l'output recente di un'applicazione ne legge la coda su richiesta. Durante un aggiornamento progressivo (rolling upgrade), un peer meno recente continua a utilizzare l'inventario completo. Il normale comando `omnitron logs` continua a leggere i record acquisiti, inclusa la cronologia conservata.

Il buffer limitato di osservazione live dell'owner conserva 10.000 eventi. Non costituisce l'archivio durevole dei log. Coppie owner/backend aggiornate acquisiscono i record completi dell'applicazione in un journal SQLite privato, quindi confermano ID esatti e contenuti solo dopo il commit su database e la proiezione su file. `capture: legacy-owner` identifica il percorso volatile precedente, i cui messaggi di log live possono essere troncati a 4.096 caratteri; un aggiornamento del solo backend non può correggerlo. Le osservazioni live non confermate possono essere riprodotte dopo la sostituzione e l'overflow del buffer resta una diagnostica visibile. Utilizzare [stato dell'ingestione](./observability.md#interpreting-diagnostics) e le ricevute di replica per valutare la consegna durevole indipendentemente dal buffer live.

I ruoli umani viewer, operator e administrator, oltre all'identità esplicita dell'osservatore mesh, possono leggere lo stato del backend. L'attivazione degli artefatti richiede il socket Unix dell'amministratore locale. Gli amministratori HTTP non possono ottenere tale indirizzo di controllo privato. Netron applica la policy dei metodi per l'identità del chiamante. La CLI locale utilizza l'identità di amministratore autorizzata dal sistema operativo sul socket Unix. Console utilizza l'account autenticato su HTTP e WebSocket. I percorsi degli artefatti eseguibili sono accettati solo tramite l'interfaccia amministrativa locale.

La topologia applicativa locale rimane nell'owner. I trasporti pubblici del backend si riconnettono attraverso un aggiornamento. I consumer esterni diretti dei servizi applicativi esposti sul precedente trasporto Netron del daemon non vengono inoltrati automaticamente all'owner; convalidare tali integrazioni prima di abilitare l'esecuzione residente.

`OMNITRON_HOME=/absolute/instance` seleziona una directory di stato del daemon isolata per test o per un'istanza configurata separatamente. I container della Console hanno un nome specifico per l'istanza e un'etichetta di proprietà; l'istanza predefinita conserva `omnitron-nginx`. Un container legacy deve dimostrare la proprietà tramite il proprio mount di configurazione prima di poter essere sostituito o arrestato. L'arresto di un'istanza senza Console abilitata non rimuove mai un container della Console. I percorsi delle applicazioni e l'infrastruttura dello stack non vengono rimappati; sono comunque necessari listener distinti e una configurazione dell'infrastruttura dedicata. Non modificare la variabile `HOME` della shell per isolare un daemon.

## Aggiornare una flotta di backend gestiti {#upgrade-a-fleet-of-managed-backends}

Un controller standalone può distribuire e attivare un backend Omnitron su un massimo di 128 server Linux remoti registrati con supervisione systemd indipendente. Tutti i target devono disporre di una chiave host SSH fissata, un execution owner integro e un guardian che esponga `kernelHandoff@1`. Il controller aggiorna i server nell'ordine richiesto e verifica ogni passaggio di consegna prima di contattare il server successivo per l'attivazione. I processi applicativi restano associati al rispettivo owner esistente.

La pianificazione della flotta esegue il normale comando `backend upgrade --check` del candidato su ciascun nodo. CLI, Console e un aggiornamento locale utilizzano pertanto gli stessi contratti dell'owner, lo stesso ambito attestato del database e le stesse regole di compatibilità delle migrazioni. Un worker standalone verifica il proprio registro SQLite; un controller o un worker registrato verifica anche il registro PostgreSQL. Metadati di checksum compatibili richiedono un guardian in grado di verificarli. Le modifiche effettive allo schema richiedono comunque la transizione separata del database; la flotta non applica migrazioni né aggira un rifiuto del guardian. Il supervisore rivalida le identità del candidato e quelle attive al momento dell'applicazione del piano revisionato.

Per un guardian meno recente, qualifica la relativa transizione su Linux nativo prima della finestra di manutenzione. Esegui la fixture del repository su un host nativo isolato oppure usa il workflow **Qualify a managed backend handoff** con i commit completi della versione attualmente in servizio e del candidato, insieme alla versione esatta di Node di destinazione. La pubblicazione su GitHub e npm non è necessaria per la qualificazione da sorgenti locali verificati. Il risultato deve identificare gli artefatti esatti e i ruoli runtime sottoposti a test; un test basato esclusivamente su container non qualifica la supervisione nativa dei servizi. Il test avvia un'applicazione, sostituisce il guardian, verifica l'identità dell'owner ed esegue un aggiornamento e un rollback del backend controllando le richieste applicative e i log.
Lo scenario nativo completo aggiorna prima il guardian, quindi verifica la sostituzione e il rollback del backend sotto quel guardian, il ripristino da crash e il rollback del guardian con un coordinatore interrotto. Lo scenario separato `--backend-only` mantiene intenzionalmente il guardian originale e qualifica soltanto tale operazione più ristretta.

La stessa fixture nativa qualifica anche la sostituzione di un execution owner con `--owner-roundtrip`. Verifica che il perimetro revisionato contenga esattamente la propria applicazione contatore privata e nessun container di proprietà, quindi utilizza il normale arresto dello stack vincolato al digest. La stessa operazione funziona con il vecchio backend mantenuto e il candidato; questa fixture non qualifica l'estensione separata per il mantenimento dell'infrastruttura. Conferma lo shutdown pulito del vecchio owner, seleziona il candidato tramite la CLI pubblica e riavvia servizi OS di test univoci. Lo stack deve rimanere fermo fino a un avvio esplicito. La fixture ripete la sequenza per il rollback, confronta esattamente il journal delle migrazioni esistente e verifica che ogni processo di test registrato sia terminato. Il journal del producer viene confrontato con le righe di log persistenti su SQLite attraverso entrambi i cambi di owner: timestamp e testo multilinea devono corrispondere, senza perdite né duplicati. Ciascun servizio Linux privato di owner/guardian è limitato a 2 GiB di memoria, una CPU e 128 task, inclusi i suoi processi discendenti.
Questo scenario richiede una pausa dell'applicazione in un'installazione reale; un passaggio di consegna del backend riuscito non qualifica la sostituzione dell'owner.

Execution owner, guardian e backend in servizio possono utilizzare tre runtime diversi. Osserva ciascun ruolo in modo indipendente e qualifica la combinazione esatta con `--initial-guardian` e `--initial-backend`; se omessi, entrambi utilizzano per impostazione predefinita l'artefatto dell'owner. Il rollback ripristina ciascun ruolo originale. Ad esempio, dalla root del repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Per sottoporre uno stack di sviluppo e una release applicativa fissata alla stessa sostituzione dell'owner, aggiungi `--application-sdk <installed-package>` e `--application-sdk-commit <full-sha>` al comando. Ricava lo SHA dalla release applicativa revisionata. Prima di creare i servizi, la fixture verifica il nome del pacchetto installato, il marker di build pulita e il commit. Il risultato registra il commit del framework applicativo insieme al commit e all'hash dell'artefatto dell'execution owner. Ciò supporta un SDK applicativo rilasciato indipendentemente dal controller.

Utilizza artefatti usa e getta sigillati e compilati per l'host e per la sua versione esatta di Node. La fixture utilizza dati applicativi privati e job launchd/systemd univoci. Linux richiede i permessi per creare i propri servizi di sistema isolati. La qualificazione nativa su GitHub include la sostituzione dell'owner e il rollback con le versioni precedente e candidata selezionate; un owner in servizio con versione separata richiede comunque la verifica della propria combinazione esatta di ruoli prima dell'attivazione.

Per un progetto che necessita di un controller MASTER, utilizza la stessa fixture con `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Questa è una modalità separata da `--owner-roundtrip` e `--backend-only`. Il file JSON deve appartenere all'utente corrente, essere un file regolare con permessi 0600 e contenere valori espliciti per `port` e `httpPort`. Prepara un database PostgreSQL separato su loopback e passane l'URL come `OMNITRON_DATABASE_URL`. Lo scenario esporta `managedMasterScenario(context)`, utilizza `context.createClient()` per i servizi pubblici, registra i propri PID figli con `context.track(...)` e restituisce `{ success: true }` solo dopo che le sue asserzioni hanno avuto esito positivo. La fixture comune gestisce il ciclo di vita nativo e la pulizia di owner/guardian; lo scenario non deve avviare un altro demone anonimo né duplicare migrazioni. Le fixture esterne per database e store restano sotto la responsabilità del chiamante. Un `DOCKER_HOST` Unix esplicito viene inoltrato al runtime nativo dopo aver rimosso i selettori di contesto Docker/TLS concorrenti.

I file unit OS della fixture vengono creati in modo esclusivo e tracciati per identità, contenuto e permessi. Un piano del guardian verificato autorizza esclusivamente la sua sostituzione esatta; la pulizia rifiuta un file sostituito. Ciò protegge i servizi non correlati anche quando la configurazione o la transizione viene interrotta. Si tratta di strumenti di qualificazione isolati, non di un percorso alternativo di attivazione in produzione.

Una sonda di disponibilità non riuscita registra la propria fase di transizione, i risultati e le durate separati per HTTP e owner-RPC, le identità dei processi restituite e il ritardo dell'event loop dell'osservatore. Ispeziona `availability-probe-failed` nell'output dell'esecuzione e `probe-failures.jsonl` nella directory conservata della fixture. L'applicazione segnala inoltre le scritture lente delle evidenze di log attese dalla fixture. `availability-final` e il file conservato `availability-summary.json` mantengono i conteggi delle sonde anche quando una fase successiva fallisce. Il coordinatore interrotto conserva il proprio stdout, stderr ed errore terminale in `coordinator-result.json`; il suo budget di checkpoint di 180 secondi include la verifica completa dell'artefatto. Il fallimento di un processo figlio viene segnalato immediatamente anziché essere ritentato come controllo di readiness. Le scadenze delle sonde HTTP e RPC restano invariate. Un fallimento di disponibilità continua a invalidare la qualificazione anche quando le transizioni del ciclo di vita riescono; la conservazione completa dei log è una verifica separata.
Utilizza la [procedura di transizione del guardian](#updating-the-guardian) per l'installazione una tantum. Il passaggio di consegna della flotta inizia solo dopo che il guardian supporta il protocollo. Il primo runtime di gestione deve essere installato tramite un percorso nativo qualificato separatamente, anziché chiedere a un guardian meno recente di eseguire un passaggio di consegna della flotta non supportato.

### Pubblicare il batch sul controller {#publish-the-batch-to-the-controller}

Compila e qualifica lo stesso commit Git pulito per ciascuna architettura Linux distinta e per ogni versione esatta di Node presente nella flotta. Importa le directory sigillate con l'account daemon del controller. Una pipeline di release può eseguire questo passaggio una sola volta per variante; più server possono riutilizzare la stessa build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Il catalogo privato registra il commit sorgente, la piattaforma di destinazione e la versione di Node, l'hash SHA-256 del runtime, l'hash SHA-256 dell'archivio compresso e il numero di byte. Un'importazione ripetuta della stessa build è sicura. Un runtime diverso per lo stesso commit e la stessa destinazione richiede di risolvere la discrepanza di build. Il publisher può ammettere architetture diverse da quella locale senza eseguire il binario Node contenuto. Solo il publisher locale può fornire percorsi del filesystem.

Il nodo ricevente valida le voci dell'archivio prima dell'estrazione e ripristina i permessi di ciascun file regolare validato prima di verificare l'hash del runtime sigillato. I bit di eseguibilità rimangono identici anche quando il servizio utilizza `umask 077`; il ricevente non modifica la maschera a livello di processo. I bit di modalità speciali, le voci scrivibili da gruppo o da altri utenti, i collegamenti esterni alla struttura validata dell'archivio e le modifiche alla proprietà dei file vengono rifiutati. La distribuzione non modifica il runtime selezionato né avvia un backend.

### Distribuire, verificare e attivare {#distribute-review-and-activate}

Per un rollout canary seguito dalla produzione, sostituisci il commit effettivo di 40 caratteri e i nomi dei nodi registrati. Senza argomenti per i nodi, il controller seleziona tutti i nodi remoti registrati in ordine alfabetico per nome. Il controller locale dispone di una propria procedura di handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Per un batch qualificato in una finestra pianificata, distribuzione, qualificazione e attivazione possono essere richieste con un unico comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Con `--stage`, il controller associa ciascun runtime attivo a una variante esatta del catalogo, lo trasferisce tramite la connessione SSH registrata e chiede all'installazione ricevente di verificarlo e archiviarlo. La fase di staging preserva la selezione attiva. Ometti `--stage` per ispezionare le build già installate tramite `omnitron backend install <runtime>`. Un singolo target bloccato impedisce l'attivazione dell'intero piano. Un piano completato con successo registra l'esatto artefatto di rollback, il candidato, la revisione della selezione corrente (`preflightSelectionRevision`, stampata da `fleet rollout status` e mostrata nella Console sotto **Owner and rollback details**), il PID del backend, l'owner e l'inventario delle applicazioni.
Vincola inoltre il digest della configurazione effettiva e gli ID e le revisioni esatte delle operazioni di backup. CLI e Console mostrano tali autorizzazioni di annullamento prima dell'applicazione; gli archivi di backup completati vengono conservati. Se una transizione di sistema Linux schema-5 non tentata è stata completata indipendentemente tramite un'installazione diretta, riconciliala con `fleet rollout system-transition observe-external <inboxId> --review <sha256>` e ritira una voce di journal obsoleta `pending: 'prepare'` con `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Nella Console, apri **Nodes → Managed backend updates → Plan update**. Scegli un commit dal catalogo e seleziona i server in ordine canary, oppure scegli esplicitamente **All registered remote nodes**. Una selezione vuota non autorizza l'intera flotta. Abilita **Stage from controller catalog** se è necessaria la distribuzione. Esamina i risultati per singolo server e scegli **Apply reviewed plan**. Il parametro `?rollout=<plan-id>` nell'URL della sezione Nodes e `fleet rollout status <plan-id>` fanno riferimento alla stessa operazione persistita. CLI e Console mostrano lo stato complessivo del batch e l'esito di ciascun target. Se la preparazione è bloccata, ispeziona il target interessato nella Console oppure il campo `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Il motivo descrive il controllo non superato. Ad esempio, se il guardian segnala un'operazione in corso, ispeziona quell'operazione prima di preparare un nuovo piano. La ricevuta originale rimane disponibile tramite il suo ID.

Il pannello avanzato del bundle sorgente del workspace segnala un'operazione legacy separata.
Dopo ciascun handoff riuscito, il controller verifica la readiness dell'applicazione e l'identità dell'owner e prosegue con il server successivo. Se la tua procedura di accettazione richiede anche l'avanzamento di un watermark di replica, il completamento positivo di una transazione pubblica o l'ispezione del risultato da parte di un operatore, utilizza un piano dedicato per il canary. Completa tale verifica prima di inviare un secondo piano per i server rimanenti. Le sessioni amministrative possono preparare, avviare e riconciliare un rollout. L'accesso in sola lettura consente a operatori e visualizzatori di seguire l'avanzamento. Ogni operazione sul server riverifica i permessi dell'amministratore che l'ha avviata.

Una rotazione sana del pool può modificare un PID o il digest dell'inventario dopo la qualificazione. Se l'invio non è ancora iniziato, crea un nuovo piano ed esamina le identità aggiornate. Conserva la ricevuta originale per finalità di audit. Un rifiuto dovuto a dati obsoleti non costituisce prova che un'attivazione sia avvenuta o che sia stato eseguito un rollback. Dopo l'avvio dell'invio, ispeziona l'ID originale. Segui un'operazione ancora in esecuzione e riconcilia un esito incerto prima di creare un altro piano.

Il ripristino automatico segue la concessione del controller dimostrata dal successore e preserva la configurazione esaminata. La sua lista di annullamento è vuota: il rollback non può annullare i backup avviati dopo la revisione originale. Un nuovo tentativo attivo deve terminare prima che il rollback possa completare lo svuotamento. I piani storici privi di ammissione dei backup esaminata restano leggibili, ma non possono essere attivati; prepara un nuovo piano per il protocollo corrente.

### Ripristinare un nodo accettato {#reverse-an-accepted-node}

Ripristina un target sano e accettato con successo utilizzando un nuovo ID di piano. Specifica esattamente un nodo e utilizza il suo precedente commit sorgente completo. Il relativo runtime conservato è già installato, quindi ometti `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Ispeziona il JSON prima di applicare. Conferma la presenza di esattamente un target pronto e verifica che l'identità dell'owner e il PID siano invariati. Il suo campo `previous` deve corrispondere al runtime accettato. Il suo campo `candidate` deve corrispondere all'hash SHA-256 completo salvato per quel nodo nella ricevuta di avanzamento. Il JSON espone gli hash completi.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se la readiness si è degradata, interrompi ulteriori aggiornamenti e ispeziona selezione, owner e inventario. Riconcilia prima un'eventuale ricevuta incerta. La riconciliazione osserva l'esito senza annullarlo. Un piano di ripristino rifiutato richiede una procedura di ripristino con fencing esaminata separatamente.

### Seguire un batch o recuperare un handoff interrotto {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La pianificazione restituisce un ID mentre la qualificazione prosegue. Con `--apply`, la CLI attende il completamento della qualificazione prima di inviare l'identità esaminata. Usa `--json` per l'automazione e `--request-id <uuid>` quando un chiamante necessita di una pianificazione idempotente. Lo stesso ID vincola il commit richiesto, la selezione dei nodi e la scelta di staging. La chiusura di un client dopo l'invio lascia il lavoro accettato in carico al controller.

In caso di errore di attivazione, il controller interrompe l'invio ai nodi successivi e registra l'esito osservato. Prima dell'invio, un rifiuto lascia attivo il runtime precedente. Un target `failed` può descrivere un runtime originale, un PID e una revisione di selezione invariati. Un target `rolled-back` richiede la prova dell'avvenuta attivazione seguita dal ritorno al runtime precedente fissato. La semplice presenza dell'artefatto precedente non dimostra un rollback.

Un candidato confermato la cui readiness è fallita può essere restituito quando il guardian continua a verificare la proprietà. I nodi completati con successo in precedenza mantengono le versioni accettate. Un batch può quindi risultare `failed` mentre un target precedente è `succeeded` e i target successivi non sono mai stati raggiunti. CLI e Console conservano questi esiti per singolo target, incluso il risultato autorevole della riconciliazione mentre una lettura successiva non è disponibile.

Una ricevuta `uncertain` successiva all'invio blocca un nuovo rollout finché la riconciliazione non verifica le evidenze dal vivo. La riconciliazione osserva il nodo senza rieseguire l'handoff né riparare un'applicazione non integra. Se non è possibile dimostrare l'identità, l'operazione rimane incerta. Dopo aver esaminato un risultato terminale, crea un nuovo piano per gli eventuali nodi rimanenti.

I cluster multi-controller con elezione richiedono un fencing lato destinatario tra i leader; questo flusso di lavoro rifiuta l'invio in tale configurazione. L'aggiornamento dell'execution owner, il cambio di versione di Node o l'applicazione di modifiche allo schema richiedono ciascuno una transizione qualificata separatamente. Il container Console locale segue la procedura di pubblicazione del proprio controller.

### Preservazione del file di unit del servizio {#service-unit-file-preservation}

Il ripristino di systemd preserva il proprietario e i bit di permesso del file di servizio esaminato, anche in presenza di una umask di processo restrittiva. Scrive un file regolare temporaneo esclusivo, ne esegue il flush, ricontrolla l'identità e il contenuto originali, quindi sostituisce atomicamente il file ed esegue il flush della sua directory. Un collegamento simbolico su uno dei due percorsi o una modifica concorrente rifiuta la sostituzione anziché seguire il collegamento.
