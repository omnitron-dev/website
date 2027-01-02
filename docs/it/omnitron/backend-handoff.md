---
id: "it/omnitron/backend-handoff"
slug: "/it/docs/omnitron/backend-handoff"
title: "Sostituzione del backend"
description: "Sostituisci un control plane mentre un owner residente mantiene i processi delle applicazioni."
locale: "it"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# Sostituzione del backend {#backend-replacement}

L'esecuzione residente separa il backend dal processo che possiede le applicazioni. `omnitron backend upgrade` sostituisce il backend mentre l'owner residente mantiene PID delle applicazioni, pool, rotte di topologia locale, watcher e acquisizione dei log su disco. Le richieste della CLI e della Console vanno in pausa durante la sostituzione e si riconnettono in seguito; non si tratta di una disponibilità ininterrotta del control plane.

L'esecuzione residente è opt-in su POSIX. Supporta l'esecuzione non gestita e servizi di sistema separati per l'owner di esecuzione e il guardian del backend. Un layout legacy a servizio singolo viene rifiutato: il detach di un processo figlio non stabilisce una proprietà indipendente del servizio. La sostituzione dell'owner o del suo runtime Node richiede comunque una finestra di manutenzione delle applicazioni.

Per un'introduzione visiva alla terminologia relativa a owner, guardian, topologia dei nodi e Console, inizia dalla [guida all'architettura](./architecture.md).

## Scegliere il meccanismo di aggiornamento {#choose-the-update-mechanism}

| Scopo | Punto di ingresso | Limite |
| --- | --- | --- |
| Aggiornare la supervisione locale, la Console e gli stack registrati | `runtime update prepare` / `apply` | Esamina il piano locale completo e può riavviare le applicazioni elencate; vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates). |
| Sostituire il backend residente locale | `backend upgrade <sealed-dist>` tramite il proprio supervisore locale | Mantiene l'owner e i processi delle applicazioni. Il fleet non può aggiornare il proprio controller di avvio. |
| Sostituire i backend gestiti remoti | `fleet rollout` oppure nella Console **Nodes → Managed backend updates** | Usa build sigillate e una ricevuta unica, condivisa e durevole tra CLI e Console. |
| Effettuare il bootstrap di un guardian indipendente precedente | `backend guardian prepare` nativo e `apply` revisionato | Una finestra separata e qualificata prima di usare `kernelHandoff@1`. Mantiene il backend e l'owner selezionati. |
| Sostituire il bundle del workspace di un host accoppiato | `fleet upgrade` oppure nella Console **Advanced · workspace source bundle upgrades** | Usa il contratto legacy host/app e può riavviare le applicazioni. Gli host con supervisione indipendente richiedono il percorso gestito del backend. |

La prima transizione da un daemon accoppiato a un owner indipendente richiede comunque una finestra di manutenzione delle applicazioni. Né un piano di fleet né un aggiornamento del guardian trasferisce la proprietà delle applicazioni a un nuovo processo owner.

Per un aggiornamento del runtime locale, lo stato di salute di ciascuna applicazione registrato da `prepare` rimane la soglia minima di accettazione durante `apply` e l'accettazione finale; la verifica dell'artefatto di runtime per il rollback si sovrappone alle verifiche dell'SDK consumer e dei source-watch, così gli artefatti mantenuti restano verificati senza serializzare l'ispezione. Se un nuovo controllo rileva uno stato di salute peggiore, l'aggiornamento viene rifiutato prima dell'ammissione o di modifiche ai processi e il piano revisionato resta intatto. Un miglioramento dello stato di salute, da solo, non modifica il digest della revisione. I controlli su generazione, configurazione, ruoli di runtime e infrastruttura continuano ad applicarsi; una rotazione di un worker può comunque invalidare la generazione o l'inventario revisionati.

L'accettazione finale copre tutti i ruoli, la readiness delle applicazioni, i source watch, i lanci mantenuti, la Console e l'infrastruttura nativa entro un'unica scadenza di osservazione. Una readiness transitoria di avvio è distinta da una proprietà in conflitto o da un risultato sconosciuto. Un'osservazione scaduta o persa preserva la ricevuta non confermata; usa `runtime update reconcile <digest>` per accettare un candidato già in servizio e completamente osservato senza un altro riavvio. Vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates) per la decisione di ripristino e i relativi comandi.

L'installazione del servizio nativo termina prima che l'RPC del backend sia pronta. Durante l'osservazione dell'avvio revisionata, lo `status` JSON segnala `DAEMON_UNAVAILABLE` e un'assenza strutturata (`stopped`, `stale`, `silent` o `unknown`). I primi tre stati restano in attesa entro la scadenza condivisa; errori di trasporto sconosciuti e identità in conflitto interrompono l'accettazione. L'assenza dell'RPC non viene mai considerata un successo né un permesso per avviare un altro owner.

Sul `main` attuale, l'avvio a freddo gestisce la creazione della Console tramite lo stesso servizio di ciclo di vita dei comandi CLI espliciti. Il piano revisionato seleziona la Console di destinazione per un aggiornamento e l'esatta Console precedente per il ripristino, anche quando il backend temporaneo di ripristino ha un'altra versione. Una Console precedentemente disabilitata resta disabilitata. L'aggiornamento del runtime osserva questo risultato invece di avviare un `webapp start` concorrente. Gli handoff a caldo del backend mantengono la Console in servizio. Quando il ripristino richiede asset della Console di una release diversa, lo starter a freddo deve dichiarare `coldConsoleProtocol: 1`. Il ripristino verifica tale capacità e l'artefatto Console mantenuto prima di fermare il candidato; uno starter precedente non supportato lascia la ricevuta e i processi disponibili per l'ispezione.

Il ripristino deve funzionare anche quando il backend non è mai diventato pronto. `xec update local-stage` compila e installa una CLI di riparazione sigillata senza selezionarla né richiedere un backend in servizio. Questa CLI può ripristinare una ricevuta esatta precedente senza attivare il proprio runtime. Su macOS, un percorso di ripristino mirato verifica in modo indipendente un owner candidato vuoto, inattivo e non reclamato, il relativo guardian, l'artefatto selezionato e le evidenze dei processi nativi. Registra tale owner in fase di ritiro prima di fermarne i servizi, quindi utilizza il ripristino del piano originale. Un backend attivo, un'applicazione, un worker, un'operazione in sospeso o un'identità di processo sconosciuta fanno rifiutare questo percorso. La ricevuta non viene mai modificata manualmente e i normali controlli di ripristino sul backend in servizio restano attivi.

L'ammissione dei backup per l'aggiornamento locale segue la ricevuta nativa durevole attraverso la sostituzione e il ripristino del backend. Le pianificazioni riprendono dopo che una ricevuta terminale è stata resa persistente, senza una notifica di rilascio separata. Le operazioni di backup sconosciute mantengono i propri vincoli sulle risorse; un aggiornamento del runtime concluso non le risolve.

Verifica che lo strumento di aggiornamento in esecuzione implementi questo contratto e ispeziona i ruoli di runtime osservati in modo indipendente; preparare o installare un artefatto, da solo, non lo attiva.

## Compatibilità dell'owner {#owner-compatibility}

Un envelope RPC compatibile non implica un comportamento del ciclo di vita compatibile. Un backend sigillato dichiara i contratti dell'owner che richiede; l'owner dichiara i contratti che implementa. L'attuale contratto `stackControl@1` include intento durevole dello stack, fence di ammissione e terminazione confermata dei processi. L'arresto dello stack e l'ammissione al lancio coprono lo stesso prefisso completo dello stack, incluse le applicazioni mantenute con nomi nidificati legacy. Watch e ripristino non possono riavviare una tale applicazione mentre il suo stack padre è sotto fence.

Il contratto opzionale dell'owner `executionScopes@1` riutilizza questo meccanismo durevole per `{ project, stack, application? }`. Le operazioni private Netron `inspectExecution`, `stopExecution` e `enableExecution` vincolano l'arresto di un'applicazione alla sua generazione di lancio e alla revisione dello stack padre. Un fence figlio sopravvive al riavvio dell'owner; abilitare il padre non può rimuoverlo. Riprendere il figlio richiede la sua revisione dell'intento osservata. Il ripristino dello stack installato rifiuta un figlio con fence separato prima di lanciare qualsiasi processo. Gli owner precedenti vengono rifiutati prima di modifiche RPC o dello stato di ripristino.

Questo contratto è una primitiva dell'owner. L'operazione pubblica denominata `stop` continua a controllare l'esecuzione corrente senza salvare in modo durevole questo fence figlio; non deve essere usata per garantire l'esclusione dopo il ripristino all'avvio. Inoltre non esiste alcun selettore nella Console o nella CLI per commutare una singola applicazione tra il proprio working tree e una release. Attivarlo richiede una transizione dell'owner, indipendentemente da un aggiornamento del backend. Prima di effettuare il downgrade dell'owner, riconcilia esplicitamente i fence figli: un owner legacy non li comprende.

Il contratto opzionale `stoppedStackReconciliation@1` consente a un avvio locale esplicito dello stack di riconciliare il grafo completo delle applicazioni di uno stack fermo, indipendentemente dal fatto che la sorgente sia una release selezionata o la configurazione di sviluppo registrata. L'owner valida la revisione padre corrente, ogni generazione mantenuta e l'assenza di handle di processi attivi. Revoca i source watch obsoleti e ritira solo le registrazioni assenti dal grafo selezionato. Log, archivi delle release, infrastruttura e altri stack restano intatti. Arresto e riconciliazione condividono un unico confine di esecuzione in corso; un avvio parallelo non può riaprire lo stack.

Il controller conferma la propria selezione della release SQLite esistente dietro il fence di arresto durevole. Una scrittura fallita, una risposta persa o un errore del watcher lascia lo stack sotto fence per l'ispezione e un nuovo tentativo esplicito o un rollback. L'avvio/ripresa automatico non ritira mai le registrazioni mantenute. Questo contratto è opzionale per l'handoff del backend; gli owner precedenti continuano a supportare una composizione dello stack invariata e rifiutano una modifica del grafo prima che il controller cambi la selezione. L'aggiornamento dell'owner stesso richiede comunque una finestra di manutenzione delle applicazioni. Vedi [modificare le applicazioni di uno stack locale](./releases.md#changing-a-local-stacks-applications).

Esegui la **CLI del candidato** con `backend upgrade <sealed-dist> --check` prima di pianificare l'attivazione. Convalida l'identità e i contratti dell'owner dell'istanza selezionata prima di delegare a un guardian o effettuare il drain del backend. Il controllo viene eseguito di nuovo prima di preparare un handoff, e il candidato verifica in modo indipendente il proprio owner prima di acquisire il controllo. Un owner precedente privo di dichiarazione delle capacità non può soddisfare un nuovo requisito. Anche una mancata corrispondenza di versione viene rifiutata; un numero di versione maggiore non è presunto retrocompatibile.

`backend status --json` espone `execution.ownerCapabilities`. Un campo assente indica che il backend non segnala questi contratti; un oggetto vuoto indica che il suo owner non ne ha dichiarato alcuno. `handoffSupported: true` descrive il meccanismo di trasferimento, non la compatibilità con qualsiasi backend futuro. Se un contratto richiesto è assente, mantieni in esecuzione il backend corrente e prepara una transizione controllata dell'owner con inventario delle applicazioni, budget di readiness e rollback. Non aggirare mai il rifiuto sostituendo i file attivi o modificando una capacità dichiarata.

Il preflight del candidato ha una scadenza di 30 secondi. I fallimenti conservano un codice strutturato `BACKEND_PREFLIGHT_*` con l'hash del runtime, il PID figlio, il tempo trascorso, l'ultima fase di caricamento segnalata, lo stato di uscita e uno stderr limitato. Il JSON della CLI conserva gli stessi dettagli di errore trasportati su Netron. Un messaggio di avanzamento del caricamento è solo diagnostico: l'ammissione richiede comunque una risposta di protocollo riuscita. Un timeout con fase `not-reported` significa che non è stato ricevuto alcun avanzamento valido; non stabilisce una causa specifica né giustifica l'attivazione del candidato.

Un aggiornamento a caldo richiede `backendHandoffReviewProtocol: 1` sul backend in servizio e sul suo guardian. `--check --json` restituisce un'ammissione in sola lettura contenente l'identità del controller, il digest della configurazione effettiva e i tentativi di backup esatti. Può ispezionare un backup noto di proprietà mentre il ripristino è `pending`; non pubblica un certificato di pronto, non annulla lavoro né autorizza il ritiro. Esiti sconosciuti, ripristini e operazioni esterne continuano a bloccare la revisione.

Un `backend upgrade` autonomo è un'operazione immediata: ottiene un'ammissione nuova in quella chiamata. Un `--check` separato è un'ispezione, non un'approvazione salvata. I piani fleet e local-sync mantengono la loro ammissione revisionata tra una chiamata e l'altra.

L'applicazione dell'ammissione utilizza i controlli di revisione compare-and-set del journal delle operazioni di backup. Un tentativo revisionato già completato viene osservato senza riesecuzione. Un nuovo tentativo o una revisione attiva modificata richiede un nuovo piano. Dopo il drain, il controller congela il proprio checkpoint e confronta il registro, le definizioni effettive, le dichiarazioni infrastrutturali risolte e gli ID nativi, l'ambiente di esecuzione, il grant dell'owner e l'inventario delle applicazioni con la revisione. Il candidato verifica l'infrastruttura nativa rispetto a quell'esatto checkpoint congelato prima del ritiro. Una conferma di prepare persa non viene ritentata: ispeziona il ticket originale e il checkpoint prima di continuare.

## Prima transizione {#first-transition}

Esegui `omnitron backend status --json` prima di pianificare un aggiornamento. `mode: coupled` indica che il backend possiede direttamente i propri worker. Quei fork e thread attivi non possono essere trasferiti a un altro processo padre senza modificarne il ciclo di vita. **La prima transizione richiede un riavvio controllato dell'applicazione.** Il comando di aggiornamento rifiuta un demone legacy prima di drenare o arrestare qualsiasi componente.

Durante una finestra di manutenzione approvata, preserva la configurazione attuale, le registrazioni dei progetti, l'inventario in esecuzione e la build precedente. Unisci quanto segue nella configurazione esistente del demone; non sostituire le impostazioni di autenticazione o di accesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

La directory deve appartenere all'utente del demone, avere permessi `0700` ed essere sufficientemente corta per i percorsi dei socket Unix (il socket generato più lungo deve rientrare nei 100 byte). I checkpoint e i socket utilizzano i permessi `0600`. La configurazione deve essere serializzabile; gli hook eseguibili appartengono ai moduli di bootstrap dell'applicazione.

Parti da un artefatto backend sigillato e verifica lo stato di salute dell'applicazione, la readiness, i PID figli, l'appartenenza al pool e l'integrità dei runtime registrati. I worker di bootstrap dell'applicazione utilizzano l'adattatore Omnitron e l'istanza Titan installati dall'applicazione stessa, preservando l'identità DI indipendentemente dall'albero delle dipendenze del backend (le entry dei moduli basati su classi ricevono inoltre l'esatto costruttore `RootModule` caricato in `afterCreate(app, RootModule)`, e gli owner fidati collegano esecutori di storage dedicati a singolo claim tramite `@omnitron-dev/omnitron/storage-bootstrap`). Un adattatore incompatibile o mancante viene rifiutato con un errore esplicito.

## Compilazione e sigillatura {#build-and-seal}

Compila ed esegui i test in un checkout separato o in una directory di staging. Non ricompilare mai le dipendenze sotto un'applicazione in esecuzione. L'albero dei sorgenti deve essere pulito e il backend deve contenere un file `BUILD.json` valido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Il freezer copia la chiusura delle dipendenze runtime installate e l'eseguibile Node corrente in un nuovo albero di proprietà dell'account dell'istanza (copiando i pacchetti numerati con concorrenza a 4 vie, preservando il binario di Node 22 e rifiutando di effettuare il merge in una directory radice già esistente), riscrive i collegamenti ai pacchetti all'interno dell'artefatto e registra gli hash dei file in `RUNTIME.json`. Non esegue alcuno script di installazione, aggiornamento dei pacchetti od operazione di rete. Gli argomenti opzionali `package=compiled-package-directory` selezionano pacchetti workspace compilati esplicitamente; le loro versioni devono corrispondere al grafo installato. Conserva l'artefatto sigillato corrente per il rollback. Se il pacchetto include la Console, il suo output completo deve essere presente in `webapp/dist/index.html`; una directory `webapp` parziale viene rifiutata. I pacchetti headless omettono la directory. Includi il frontend prima della sigillatura anziché modificare un artefatto già installato.

Utilizza l'eseguibile Node e la CLI dell'artefatto quando avvii tale release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Installazione permanente e avvio a freddo {#permanent-installation-and-cold-start}

`backend upgrade` installa sia la release candidata sia quella di rollback nello store permanente dell'istanza prima di drenare il backend. Ogni directory è indirizzata dal proprio SHA-256 completo sotto `$OMNITRON_HOME/runtime/releases/`. La copia non sposta né riscrive mai una release in esecuzione. L'eseguibile Node copiato, il backend e la chiusura delle dipendenze vengono riconvalidati prima della pubblicazione e dell'esecuzione; una directory esistente con contenuti diversi viene rifiutata.

Il selettore di avvio viene memorizzato in modo transazionale in `runtime/state.db`, utilizzando lo state store del demone esistente con piena durabilità SQLite. Registra la release corrente, la release precedente, la revisione del selettore e una release del launcher fissata separatamente. Un lease di installazione esclusivo impedisce l'esecuzione simultanea di processi di aggiornamento o selezione; il lease di un installer terminato in modo anomalo può essere recuperato. L'avvio a freddo condivide tale lease fino al completamento dell'inizializzazione del demone, eliminando la race condition tra selezione della versione e file PID.

Dopo il primo aggiornamento riuscito, utilizza il punto di ingresso stabile:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Per un diverso `OMNITRON_HOME`, il launcher risiede nella directory `runtime/bin` di quell'istanza e conserva il percorso dell'istanza. Segue la release selezionata e utilizza il Node proprio di quella release. Anche i normali percorsi di avvio in background (detached) e in foreground rispettano il selettore. Un artefatto selezionato mancante, modificato o incompatibile genera un errore, mai un fallback implicito a un checkout dei sorgenti.

L'avvio in foreground rilascia il lease di installazione dopo l'inizializzazione mantenendo in esecuzione il processo del demone. Un launcher che inoltra l'esecuzione al runtime selezionato attende tale processo e ne preserva il codice di uscita. La qualifica della CLI nativa copre l'avvio detached, l'avvio in foreground da installazione e l'inoltro da un altro runtime, inclusi lo shutdown tramite RPC e un'invocazione ripetuta verso un demone già in esecuzione.

Per preparare un'installazione mentre il backend e l'execution owner sono arrestati:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` esegue solo la copia e la verifica. `select` rifiuta un backend o un owner in esecuzione, un'attivazione incompiuta e una transizione di migrazione incompatibile. Usa `upgrade` per un'installazione residente in esecuzione. La selezione di una release non riesegue un vecchio checkpoint di handoff: un normale avvio a freddo legge il registro dei progetti e la configurazione correnti. Un owner ancora attivo con applicazioni esistenti richiede comunque un ripristino convalidato anziché una riconciliazione all'avvio.

L'intento di attivazione è reso durevole prima del ritiro del processo precedente; il selettore effettua il commit solo dopo i controlli di readiness pubblica e di identità delle applicazioni. Se il coordinatore termina o la pubblicazione fallisce, l'attivazione incompiuta blocca l'avvio a freddo. `backend recover` può verificare e confermare un successore già pronto senza avviare un secondo controller; in caso contrario ripristina il rollback verificato dopo aver accertato che il backend è assente e che l'inventario dell'owner è invariato. La diagnostica amministrativa e il ripristino rimangono accessibili tramite il launcher stabile durante questo stato. Dopo un'attivazione riuscita, la release di gestione comprovata diventa il bootstrap di ripristino; una candidata fallita non può sostituirla. Un successivo rollback legacy conserva tale release di gestione idonea.

`execution/active-backend.json` rimane una ricevuta diagnostica. Il database di installazione funge da selettore di avvio. Non è prevista alcuna eliminazione automatica delle release: conserva le release selezionata, di rollback e del launcher, oltre a ogni artefatto ancora utilizzato da un owner o da un'applicazione. In particolare, l'installazione di un backend permanente non sposta un owner già in esecuzione dal suo artefatto originale.

## Sostituire il backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` convalida sia l'artefatto candidato sia quello di rollback senza drenare le richieste.
Ogni volta che è presente un'infrastruttura preservata (incluse le generazioni
del gateway mantenute da un checkout del progetto), la sostituzione verifica **sia**
l'adozione del candidato sia quella del rollback prima di delegare a un guardian
esistente e nuovamente rispetto al checkpoint congelato prima della dismissione,
distinguendo i rifiuti relativi al container da quelli relativi ai peer tramite
codici di errore tipizzati (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Durante
l'accettazione post-avvio su un'allocazione in esecuzione invariata e pienamente
corrispondente, `probe-pending` (probe nativa obsoleta o fallita su una generazione
ancora integra) rinvia l'accettazione entro la scadenza di osservazione invece di
fallire immediatamente. `omnitron backend select <sha256> --check`
supporta inoltre `--check-return <selected-sha256>` (incompatibile con
`--schema-plan`) per verificare i runtime di deploy e di ritorno, le migrazioni
bidirezionali e le anteprime live dell'infrastruttura a freddo in un'unica
ispezione in sola lettura (`returnCheck`), e segnala `directPairRestartProtocol: 1` quando
è supportata la sostituzione diretta a freddo A→C e `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) per le app gestite dal controller come servizio utente che
necessitano di una nuova consegna o di un'ispezione del receipt prima di un cambio di owner.
`omnitron --json backend install` segnala `receiverRetentionProtocol: 1` sulle
installazioni amministrative del receiver ed emette `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) quando i controlli di riserva pre-copia rifiutano prima
della copia. L'attivazione ripete la convalida prima della dismissione. I file di migrazione del database modificati vengono rifiutati per impostazione predefinita. Un'espansione compatibile dello schema master richiede il piano separato ed esatto descritto di seguito. Una sostituzione ispeziona anche il journal delle migrazioni esistente tramite il runner Kysera condiviso di Omnitron prima di aprire l'ingresso pubblico. Migrazioni in sospeso, modificate o sconosciute e non approvate impediscono la readiness; questo controllo non crea mai la cronologia né applica migrazioni. I record legacy privi di checksum rimangono esplicitamente non verificati da `omnitron migrate verify --daemon`. Applicare una migrazione separatamente non aggira il controllo di compatibilità dell'artefatto.

La sostituzione procede attraverso questi confini:

1. Rifiutare sessioni SSH attive, trasferimenti di file, pipeline e build di release. Drenare le chiamate RPC ammesse, le operazioni sulle proprietà, i task Netron e la riconciliazione dell'infrastruttura fino alle rispettive risposte.
2. Verificare e installare gli artefatti candidato e di rollback; convalidare l'identità e le specifiche native dei container. Acquisire l'ownership dei progetti, il backoff dei tentativi, la configurazione di monitoraggio e le identità delle applicazioni in un checkpoint privato.
3. Mettere in pausa il polling delle metriche e la valutazione degli alert. Terminare la raccolta di eventuali campioni figlio richiesti e rendere persistente il batch accettato. Attendere il completamento delle attività di alerting già in corso. Una volta riusciti questi passaggi, registrare il nuovo grant del controller prima di consentirne la prima mutazione. L'owner controlla l'epoca su scritture e conferme.
4. Dismettere soltanto i servizi di backend. L'owner continua a eseguire le applicazioni e a raccogliere i log.
5. Avviare il candidato e adottare l'infrastruttura esistente. Aprire l'RPC pubblico e riprendere il polling delle metriche non appena il candidato è pronto.
6. Verificare la readiness pubblica, l'identità dell'owner, l'epoca, i PID delle applicazioni, gli orari di avvio e i conteggi dei riavvii. Solo allora completare la dismissione.

**Se il passaggio di consegne va in timeout prima della dismissione.** Il backend che sta servendo le richieste riprende il polling.
Controllare `omnitron --json backend installation` per verificare un'eventuale attivazione non completata e
`omnitron --json status` per le generazioni dell'owner e delle applicazioni.
`omnitron --json metrics` mostra l'ultima scrittura confermata, i campioni in coda e
il conteggio scartato in questo processo.

Un backend in esecuzione compilato da `0f4b697b` o da un suo discendente segnala ciò che stava
attendendo alla scadenza dei 30 secondi. Ad esempio, `child metric sampling` identifica un
pull in sospeso, `metric storage flush` identifica la persistenza e
`writing the firing delivery receipt` identifica una scrittura su database dopo l'invio di un
alert. `pendingSamples` e `writing` mostrano la coda delle metriche in quell'istante.
La persistenza delle metriche può terminare mentre una notifica è ancora in fase di consegna.
Le build più vecchie segnalavano un unico timeout delle metriche per tutte queste attese.

Un pool può sostituire un worker dopo il passaggio di consegne secondo la propria normale politica di riciclo. Confrontare prima l'inventario acquisito al momento del trasferimento. Per un cambio di PID successivo, associare l'ID del worker nel log dell'owner al relativo motivo di riciclo (ad esempio, `max_lifetime`) e al suo codice di uscita.

Un candidato fallito viene arrestato e l'artefatto precedente viene avviato sotto una nuova epoca. Il rollback non riutilizza un vecchio grant. L'impossibilità di dimostrare la conservazione dell'identità o dell'inventario interrompe il ripristino automatico invece di tirare a indovinare quali processi terminare o rilanciare.

Un servizio fallito prima della creazione di un container può trasferire il proprio stato di fallimento quando l'ispezione nativa di Docker conferma che il container è assente. Il checkpoint vincola tale assenza separatamente dal servizio desiderato e dal relativo errore; il candidato la verifica nuovamente e preserva il fallimento. Un demone Docker non disponibile non costituisce prova di assenza. Un container osservato in precedenza ma mancante, un'identità o specifica di container modificata o un checkpoint legacy privo di questa evidenza continuano a rifiutare il trasferimento. Il passaggio di consegne non ripara l'infrastruttura né rende sano un servizio fallito.

### Verificare un receipt di mount precedente {#historical-mounts}

Alcuni backend più vecchi registravano i mount nell'ordine restituito da Docker.
Durante il passaggio di consegne il candidato controlla una volta ciascun container mantenuto. Se il
confronto canonico differisce, il candidato può confrontare il receipt precedente
completo rispetto alle stesse osservazioni nel loro ordine originale.
Non può mescolare formati di confronto tra servizi né provare ordinamenti alternativi.

Dopo una corrispondenza il monitor utilizza confronti canonici. Conserva l'approvazione
originale per il ripristino e controlla nuovamente le risorse al ritorno. Se mancano
evidenze richieste, il passaggio di consegne si arresta. Un file gateway modificato richiede un
[aggiornamento di configurazione revisionato](./releases.md#prepare-gateway) separato. Un container
in esecuzione da solo non può dimostrare quale configurazione abbiano caricato i suoi worker.

## Ripristino dopo un crash del backend {#recovery-after-a-backend-crash}

Un backend residente sigillato mantiene un journal di ripristino privato accanto al socket dell'owner, in `execution/recovery.db`. Riutilizza lo store SQLite del demone con `synchronous=FULL`. Prima di modificare la contabilità dell'ownership, invalida in modo durevole il certificato precedente; una scrittura fallita rifiuta la mutazione. L'ultimo snapshot rimane disponibile privatamente per la diagnosi, ma non viene mai accettato come certificato di ripristino corrente.

Ogni cinque secondi, un backend in quiete legge il proprio owner, il registro dei progetti e la contabilità dell'infrastruttura senza drenare l'ingresso, eseguire provisioning di container o mettere in pausa le applicazioni. Pubblica soltanto una generazione stabile priva di mutazioni di esecuzione o operazioni sul ciclo di vita non completate. Sessioni SSH attive, trasferimenti, pipeline e build impediscono la certificazione. Gli snapshot invariati non vengono riscritti. `execution.recovery` segnala `pending`, `ready` o `unavailable` con il relativo motivo; un'operazione in sospeso non indica un guasto di integrità dell'applicazione.

Eseguire `omnitron backend recover` senza checkpoint per ripristinare un backend andato in crash dal relativo certificato corrente. Il comando rifiuta un controller attivo, un'attivazione incompiuta, un artefatto selezionato non verificato o diverso, un registro dei progetti modificato esternamente, un grant di owner/controller modificato o qualsiasi differenza nell'inventario delle applicazioni registrato. L'adozione dell'infrastruttura verifica le effettive specifiche dei container prima della readiness pubblica. Il ripristino ottiene un nuovo grant con fencing e utilizza lo stesso percorso di sostituzione convalidato di un aggiornamento pianificato; non riesegue mai l'avvio delle applicazioni né le migrazioni.

Un crash durante una mutazione può lasciare il ripristino non certificato. Anche un inventario dei processi modificato, incluso il riavvio di un'applicazione dopo il certificato, richiede una riconciliazione anziché un'adozione automatica. Utilizzare il motivo segnalato e il journal privato per indagare; non arrestare un owner attivo per far passare il controllo. Se il ripristino stesso viene interrotto dopo aver preparato il proprio grant, l'installazione del runtime registra il checkpoint di passaggio di consegne esplicito per `omnitron backend recover /absolute/private/handoff-ID.json`.

Controlli aggiuntivi mirati per ripristino e aggiornamento:

- **Rollback a candidato certificato:** se un backend candidato aveva già pubblicato il proprio
  certificato di ripristino prima che un controllo finale dell'inventario fallisse, visualizzare l'anteprima e
  applicare il rollback con
  `omnitron backend recover <checkpoint> --certified-candidate --check` e
  `--review <sha256>`.
- **Ripristino a freddo dello stato corrente:** dopo che un writer revisionato esce in stato di blocco
  `unconfirmed`, ispezionare `omnitron backend installation --recovery`
  (`userServiceBinding`) e revisionare il ripristino con
  `omnitron backend recover --current-state --check` seguito da
  `--review <digest>`.
- **Checkpoint guardian e aggiornamento pre-verificato:** preparare una sostituzione del guardian
  da un checkpoint di ripristino esistente con
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  oppure eseguire un aggiornamento vincolato a un file di verifica salvato con
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Segnalazione avanzamento, riconvalida e sincronizzazione locale automatizzata:** impostare
  `OMNITRON_UPDATE_PROGRESS=1` per trasmettere su stderr eventi di avanzamento delimitati da newline
  durante `omnitron --json runtime update`. Per un ambito di sviluppo locale
  invariato, utilizzare `pnpm exec xec update local-auto --status` e
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (attende fino a 60s
  per lato i certificati di ripristino transitori `pending` con
  `code: 'execution-busy'` durante arresto/avvio; riutilizza un runtime installato
  verificato e il relativo piano preparato da un precedente `--dry-run`, verifica qualsiasi
  passaggio di consegne `stack-reattest` (`scopedReview`) accettato separatamente per un commit consumer
  pulito modificato tramite `omnitron --json sdk status --project-dir <root> --stack <stack>`
  prima della preparazione e nuovamente prima dell'attivazione, compila il
  controller in modo incrementale tramite Turbo risolvendo al contempo il verificatore del controller
  dal relativo pacchetto, rispetta `OMNITRON_DEV_BUILD_ENV` per le variabili d'ambiente del compilatore
  esplicitamente consentite e, dopo l'accettazione, affida la pulizia
  a un worker in background scollegato registrato in `runtime/accepted-cleanup.json`
  rilasciando i riferimenti di ruolo obsoleti in `runtime/local-updates/` solo
  lungo una catena ininterrotta di passaggi di consegne dell'owner accettati, segnalando motivazioni strutturate
  di conservazione sotto `policy` / `reasons` e dismettendo i riferimenti Console
  superati dopo la verifica),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) quando si effettua il ponte da un backend locale precedente
  che precede il ripristino al riavvio del gateway di checkout, oppure
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` per gli aggiornamenti
  dell'host (inclusi i passaggi di consegne residenti di gestione utente Linux `kind: 'user'` predisposti
  con `xec host-operator --user-pair`, dove `verifyManagedBoot` dimostra nuovamente
  i receipt installati, gli eseguibili, l'infrastruttura e gli alberi di release attraverso
  i riavvii residenti; dopo aggiornamenti a freddo confermati a livello di sistema o utente su Linux,
  il controller invia automaticamente un lease di conservazione separato per dismettere
  i runtime superati dopo aver verificato tutti e quattro gli store SQLite locali e sottoposto ad audit
  `node.runtime.retention`).
- **Compatibilità di rollback per Studio e Flows:** prima di eseguire il rollback di un controller
  a una release sigillata precedente, controllare `shared/controller-journal-formats.json`
  (`studioProviders: 1`) e drenare o isolare con fencing i turni attivi del team Studio, le sessioni
  adattatore concorrenti e i trasferimenti di flusso peer; un controller più vecchio che precede un
  formato di journal non può riaprire in sicurezza i record più recenti di room o trasferimenti di flusso.

Il journal non installa di per sé un supervisore del sistema operativo né promette il ripristino in caso di guasto dell'owner o dell'host. La modalità non gestita richiede comunque che un operatore o un controller esterno invochi il ripristino dopo aver dimostrato che il backend è terminato.

## Supervisione OS indipendente {#independent-os-supervision}

Con `executionHost.enabled`, `omnitron service install --prepare` scrive un piano revisionabile in `runtime/supervision-plan` senza arrestare i processi né caricare i servizi del sistema operativo. Il piano contiene la configurazione privata del runtime ed entrambe le definizioni di servizio. Per un backend attivo, la preparazione richiede il suo certificato di ripristino corrente e preleva l'ambiente da quel processo. Attende fino a 15 secondi per un certificato in sospeso, rilasciando il lease di installazione tra un tentativo e l'altro affinché il publisher possa avanzare. Ogni tentativo ripete i controlli di ammissione; il certificato deve corrispondere sia al PID del backend corrente sia al runtime selezionato. Un'attesa scaduta segnala il rifiuto concreto e non pubblica alcun piano parziale. Questa attesa non arresta mai i processi né aggira la validazione del ripristino. L'installazione conserva l'ambiente preparato attraverso la pausa anziché sostituirlo con i valori della shell che esegue l'installazione. Un owner attivo non gestito non può modificare in loco la titolarità del servizio di sistema: completare un arresto iniziale controllato prima di `omnitron service install`. L'installazione rifiuta un backend o un owner in esecuzione anziché arrestarli implicitamente.

Il piano predefinito vincola entrambi i ruoli al runtime selezionato. Per preparare un
owner installato diverso, usare `omnitron service install --prepare --owner-runtime <sha256>`.
Il verificatore ordinario degli artefatti ne controlla i byte sigillati, la compatibilità nativa e
le capacità di esecuzione rispetto al backend selezionato. Il piano registra entrambi gli hash
e genera ciascun ruolo dal proprio eseguibile; l'installazione richiede gli stessi hash di owner
e backend selezionato nonché lo stesso ambito di servizio. Ciò consente una combinazione di
ripristino esplicitamente qualificata senza modificare i file di servizio generati. Non stabilisce la compatibilità
dell'applicazione o dello schema dei dati: qualificarle separatamente, incluse eventuali limitazioni di source-watch.

Dopo aver arrestato l'istanza, ripetere `omnitron service install --prepare` per
revisionare un diverso owner installato o un backend appena selezionato. La preparazione valida
la struttura del piano salvato, l'istanza, la directory di esecuzione, l'ambito di servizio e le identità
native dei ruoli. Copia esattamente l'ambiente privato salvato, inclusi i suoi
segreti, anche quando la shell che esegue la preparazione non dispone delle variabili corrispondenti. Un record
salvato non valido viene rifiutato; la preparazione non lo sostituisce con i valori predefiniti della shell.
Revisionare il nuovo piano prima dell'installazione. L'installazione continua a rifiutare selezioni di owner
o backend modificate finché una preparazione esplicita non abbia registrato tali associazioni.

La preparazione e l'installazione condividono il lock delle operazioni di runtime. L'installazione richiede inoltre
che i job launchd siano scaricati, o che le unità systemd siano inattive senza alcun job in
coda, e ricontrolla le evidenze dei processi prima di scrivere i file attivi. Risultati sconosciuti dalle interrogazioni al sistema operativo
rifiutano l'installazione. Per una finestra pianificata sull'owner, richiedere innanzitutto un certificato
di ripristino pronto, un guardian pronto senza alcuna operazione in sospeso e una selezione
del runtime stabilizzata; un certificato può risultare pronto prima che un handoff sia completato.

Per una finestra di manutenzione sull'owner, revisionare e arrestare ciascuno stack applicativo con
`stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi eseguire la
stessa modalità con il relativo digest di revisione. Ciò mantiene database, cache, altri container dello
stack, titolarità e release selezionate, disabilitando al contempo in modo durevole la ripresa delle
applicazioni e bloccando gli avvii di watcher e ripristino. Confermare l'uscita dei processi e ogni
ricevuta per singolo nodo prima di arrestare i servizi nativi dell'owner. Non sostituire con un
arresto completo dello stack quando il piano richiede che l'infrastruttura resti disponibile.
I container mantenuti da soli non dimostrano la sicurezza del ripristino dell'applicazione o dello schema dei dati;
qualificare separatamente le release esatte e il ripristino di dominio. Dopo aver verificato il nuovo owner,
avviare esplicitamente le release revisionate e verificarne lo stato di salute. Un riavvio del backend
o dell'owner non deve annullare silenziosamente l'arresto di manutenzione.

L'owner viene eseguito in `dev.omnitron.owner` su macOS o in `omnitron-owner.service` su Linux. Il servizio demone esistente esegue un guardian, che detiene la titolarità di tutte le generazioni del backend. Utilizza le stesse funzioni di sostituzione e di ripristino certificato della CLI. Gli aggiornamenti e il ripristino da CLI delegano tramite il suo socket Unix privato, in modo che un successore avviato da shell non possa sfuggire alla supervisione del sistema operativo. L'identità di controllo privata del backend selezionato determina la home della sua istanza prima della ricerca del supervisore; un socket pubblico personalizzato non viene mai reindirizzato all'istanza predefinita della shell chiamante. Il ripristino ottiene l'istanza dal checkpoint validato o dal journal certificato e ne controlla la directory di esecuzione. Un guardian rifiuta l'aggiornamento o il ripristino di un'altra istanza. Nessun endpoint HTTP pubblico espone questo socket.

Un'ispezione periodica dello stato di salute del guardian non costituisce un'operazione dell'operatore. Un comando può riservare l'ammissione mentre tale ispezione in sola lettura si conclude, per al massimo dieci secondi. Un secondo comando, un ripristino attivo o un arresto vengono rifiutati. L'ammissione ripete i controlli di isolamento prima di iniziare il lavoro. Un comando scaduto per timeout non viene mai eseguito in seguito e `operationPending` include il comando riservato. La correzione risiede nel guardian: sostituire solo il backend non può aggiornare il comportamento di ammissione di un guardian precedente.

Prima di accettare l'owner gestito, il backend verifica i PID principali nativi di launchd/systemd, il proprio processo padre guardian e, su Linux, i cgroup separati di owner e backend. I soli flag di configurazione o d'ambiente non possono stabilire l'isolamento. I punti di ingresso dei servizi verificano il proprio artefatto vincolato prima di importare il runtime. I candidati backend restano nel gruppo di processi del guardian; l'owner e i processi applicativi restano nel rispettivo servizio separato.

Se un backend termina in modo anomalo, il guardian lo ripristina esclusivamente da un checkpoint certificato o da un'attivazione interrotta registrata. Se il guardian termina, il sistema operativo lo riavvia e si applicano gli stessi controlli di titolarità. I tentativi di ripristino utilizzano un backoff limitato e conservano la motivazione quando lo stato non può essere dimostrato. `omnitron service status` legge la diagnostica del guardian anche mentre il backend non è disponibile; i file privati `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` forniscono le evidenze sottostanti. Un backend attivo non verificato non viene mai duplicato né terminato automaticamente.

Il servizio owner deliberatamente non si riavvia dopo un crash nello stesso avvio dell'host. Alcune applicazioni classiche usano gruppi di processi separati, quindi un nuovo owner non può presumere che tutti i processi del proprio predecessore siano scomparsi. Una ricevuta durevole distingue tra arresto pulito, un nuovo avvio dell'host e titolarità incerta. Riconciliare i processi sopravvissuti prima del ripristino dell'owner; modificare la sola ricevuta non costituisce riconciliazione. Il normale comando `omnitron down` arresta sia i servizi sia le applicazioni, e `omnitron up` li avvia nuovamente. I riavvii del sistema operativo limitati al solo backend mantengono le applicazioni quando è disponibile un checkpoint certificato.

Per l'ambito di sistema, eseguire la preparazione come proprietario dell'istanza non root con `omnitron service install --scope system --prepare`, quindi far installare da un amministratore i file di unità revisionati nei percorsi segnalati. Le unità di sistema indicano esplicitamente tale account. Non preparare il runtime dell'applicazione come root né copiare segreti nelle direttive d'ambiente dell'unità. Il record di supervisione privato conserva i valori richiesti dell'ambiente di runtime; le definizioni di unità contengono soltanto il percorso dell'istanza.

### Migrazione di un nodo Linux esistente {#migrating-an-existing-linux-node}

Un demone accoppiato detiene la titolarità dei propri processi applicativi. La sua prima transizione a servizi di sistema indipendenti richiede un riavvio controllato delle applicazioni. Le successive sostituzioni del **backend** mantengono l'owner, i PID delle applicazioni e i binding delle dipendenze di runtime. La sostituzione dell'owner stesso richiede comunque una finestra di manutenzione.

Preparare una copia sigillata utilizzando l'eseguibile Node e le dipendenze installate di quel nodo. Prima di arrestare qualsiasi componente, validare i reader di bootstrap delle applicazioni, lo stato di salute operativo, i permessi dei socket privati, l'identità del supervisore nativo e l'ambiente salvato. Salvare la vecchia configurazione, le definizioni delle unità, le registrazioni dei progetti e i backup SQLite online; preparare le nuove unità di owner e backend e una procedura concreta di rollback accanto all'installazione in esecuzione.

La sostituzione di un owner richiede inoltre verifiche di ripristino a freddo delle applicazioni in entrambe
le direzioni. Eseguire l'ordinaria ammissione della release rispetto alle registrazioni di progetto effettive,
agli input di configurazione e agli archivi selezionati per il candidato e per il
rollback. L'handle di avvio conservato da un'applicazione in esecuzione non dimostra che un
nuovo owner possa caricarne la release dopo che tali input sono cambiati. I soli controlli superati sull'handoff
del backend non qualificano tale ripristino. Risolvere lo scostamento delle dichiarazioni
prima della finestra; non aggirare la verifica dei digest durante il ripristino.

I processi figli di bootstrap e i pool utilizzano la `cwd` dichiarata dell'applicazione, ricorrendo in mancanza
alla relativa directory di progetto. I file persistenti appartengono a quella posizione o a una directory dati
esplicitamente configurata, mai al runtime sigillato dell'owner. Validare questo
confine con processi figli reali; un hash di pacchetto invariato non giustifica
scritture impreviste in un albero di runtime installato.

Preservare l'account dell'istanza esistente, la home e i binding delle dipendenze applicative. Il passaggio di un'installazione legacy di proprietà di root a un altro account è una migrazione separata: può influire sui file applicativi, sulle credenziali e sull'accesso ai container. Il flusso automatico `service install --prepare` continua a richiedere un account non root per le nuove installazioni di sistema. Una migrazione revisionata da un amministratore di un'istanza esistente di proprietà di root deve mantenere esplicitamente tale identità e i percorsi di controllo privati; ciò non autorizza un secondo demone né socket condivisi.

Durante la finestra approvata, disabilitare il file watching, arrestare le applicazioni in modo controllato, verificare che i rispettivi processi siano terminati e quindi dismettere il vecchio demone. Abilitare l'esecuzione residente, selezionare il runtime sigillato e installare i due servizi supervisionati in modo indipendente. Avviare l'owner prima del backend. Confermare l'inventario applicativo originale, lo stato di salute operativo, il certificato di ripristino pronto, i cgroup nativi separati e la consegna durevole dei log prima di procedere con un altro nodo.

Pianificare separatamente l'avvio del processo e la prontezza di dominio. Un elaboratore di stream può risultare
online mentre ricostruisce una finestra di osservazione completa; una connessione sana
o un PID in esecuzione non costituiscono prova che i suoi output siano utilizzabili. Impostare il budget di
accettazione in base ai requisiti reali dei dati del carico di lavoro, alla latenza di avvio e alla cadenza
di campionamento. Ad esempio, una finestra di input di cinque minuti può richiedere un ulteriore minuto intero
al confine della finestra. Un timeout generico di quattro minuti sullo stato di salute imporrebbe un rollback
inutile e creerebbe una seconda lacuna in quell'input.

Registrare l'ultimo controllo in sospeso, la relativa motivazione e il tempo di attesa trascorso. Una connessione
riuscita successiva sostituisce un precedente errore di socket nella diagnosi; non
segnalare tale errore obsoleto quando il blocco reale è la salute di dominio. Conservare il
risultato di salute originale e trattenere gli output dipendenti finché il controllo non venga superato. Non
fabbricare mai la completezza, non riprodurre una previsione mancata né riavviare ripetutamente un collector
sano per cancellare un avviso sulla finestra dati. Includere gli stessi requisiti di prontezza
nella verifica del rollback. Se il ripristino del runtime è riuscito ma la prontezza dei dati
è in sospeso, segnalare tali stati separatamente e verificare il ripristino prima di chiudere il
registro di manutenzione.

Il rollback ripristina la titolarità del servizio, la configurazione e il runtime conservato. Deve prima dimostrare che il nuovo owner e i suoi processi applicativi si siano arrestati. Conservare i log appena scritti, le conferme di replica e i dati applicativi: non sovrascriverli ripristinando uno snapshot SQLite precedente alla transizione. Conservare i journal di runtime e di esecuzione della transizione fallita per la diagnosi.

Il deployment remoto delle applicazioni riconosce un backend gestito sigillato e stabilizzato tramite il runtime selezionato, il processo padre guardian nativo e i cgroup separati di owner e backend. Una selezione obsoleta o un processo non corrispondente vengono rifiutati. Il flusso di lavoro accoppiato `fleet upgrade` rifiuta un nodo supervisionato in modo indipendente prima di arrestare o riassociare qualsiasi applicazione. Usare `fleet rollout` per i backend gestiti remoti registrati e `backend upgrade <sealed-runtime>/packages/0/dist` per il supervisore locale. Mantenere i bundle di framework ancora referenziati dalle applicazioni.

## Metadati di checksum sulle migrazioni esistenti {#checksum-metadata-on-existing-migrations}

L'aggiunta di un checksum dichiarato a una migrazione procedurale esistente non modifica la sua operazione sullo schema. Il controllo di compatibilità condiviso utilizzato dalla selezione a freddo e dalla sostituzione del backend ammette questa modifica solo quando tutti i file e le cartelle di migrazione sono invariati e la sintassi eseguibile del registro è identica dopo aver rimosso tali proprietà letterali di checksum. Nomi, ordine, binding `up`/`down` importati e riferimenti alle migrazioni SQL devono rimanere invariati. Voci dinamiche, corpi modificati, hook, istruzioni aggiuntive e la sostituzione di un checksum già dichiarato vengono rifiutati. L'ispezione effettua il parsing dei registri senza importarli né eseguire codice di migrazione.

Un guardian precedente confronta ancora l'intero registro byte per byte. La CLI candidata spiega questa limitazione prima di eseguire qualsiasi drain. Usa la [transizione esistente del guardian](#updating-the-guardian) per installare un guardian con `migrationChecksumMetadata: 1`, mantenendo il backend selezionato, l'owner di esecuzione e i processi dell'applicazione. Ripeti quindi `backend upgrade --check` e la transizione del backend revisionata. Ciò non richiede la sostituzione dell'owner; altre modifiche alle capacità dell'owner restano un'operazione di manutenzione separata.

Nessuna riga della cronologia delle migrazioni viene riscritta o adottata da questo controllo di compatibilità. I checksum storici nulli restano sconosciuti, inclusi i rispettivi tempi di esecuzione originali. Il rollback a un registro precedente può rimuovere le dichiarazioni di checksum, ma non rimuove mai i checksum registrati dal database. Quel runtime precedente potrebbe non essere in grado di verificare tali dichiarazioni; non deve essere segnalato come una nuova prova di integrità. Le modifiche a SQL/schema richiedono comunque il piano di schema separato descritto di seguito.

## Espansione compatibile dello schema {#compatible-schema-expansion}

Le modifiche allo schema e la sostituzione del backend sono operazioni separate. `omnitron backend schema prepare` legge il database del master in esecuzione e salva un piano privato; `omnitron backend schema apply` applica o riprende tale piano sotto lo stesso advisory lock di Kysera delle normali migrazioni Omnitron.

Se il launcher attivo è precedente a questi comandi, invoca direttamente il candidato verificato: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. La sola installazione di un artefatto non lo seleziona né aggiorna il launcher in esecuzione. Dopo l'attivazione riuscita del backend, il launcher stabile utilizza la release selezionata.

Prima della preparazione, attiva un bridge di compatibilità che supporti il protocollo di espansione dello schema 1 mantenendo il registro delle migrazioni esistente. Per i servizi indipendenti, aggiorna il guardian a una release che supporti i piani di schema. Entrambi i passaggi preservano l'owner di esecuzione e i processi dell'applicazione. Un backend legacy privo del protocollo di compatibilità viene rifiutato.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La preparazione installa il candidato sigillato senza selezionarlo né eseguirlo come backend. A partire da Omnitron 0.4.13, utilizza la stessa verifica recente della titolarità dell'handoff del backend: un backup noto, di proprietà locale, può proseguire mentre il database viene ispezionato. Questa verifica non annulla il backup né certifica il ripristino. L'applicazione dello schema richiede comunque un certificato attuale di recovery inattivo; nessuna DDL è autorizzata dalla sola preparazione. Il piano identifica entrambi gli hash completi dei runtime, l'istanza, l'effettiva identità del database e dello schema PostgreSQL, i corpi invariati delle migrazioni, il registro ordinato, gli esatti nuovi checksum, la cronologia attuale e l'owner mantenuto. Non contiene alcuna password del database. Sono idonee solo le migrazioni dichiarate esplicitamente come espansioni retrocompatibili nella policy revisionata del candidato. Un nuovo nome file da solo non è sufficiente. La policy pubblicata per la 0.4.13 copre gli esiti delle ricevute di replica, la cronologia delle metriche, i lease del cluster e i record nullable di ammissione della pipeline. Ciascun candidato dichiara le proprie espansioni supportate in `schema-expansion-policy.ts`. Un rollback del runtime mantiene le colonne additive e i relativi dati. Non deve eseguire una migrazione down distruttiva per cancellare richieste revisionate o cronologia di recovery. Qualifica il runtime di rollback mantenuto rispetto allo schema espanso e alla sua proiezione DTO pubblica.

La fase di applicazione verifica nuovamente l'istanza attiva e la selezione. Pubblica in modo durevole l'esatta ricevuta di compatibilità **prima** di eseguire DDL, quindi ricontrolla la cronologia sulla connessione bloccata di Kysera. L'acquisizione dei lock del database è limitata a cinque secondi per lock e le singole istruzioni a sessanta secondi; un database bloccato produce un errore, non un'attesa illimitata sullo schema. Un'interruzione del coordinatore può lasciare un piano approvato: riesegui lo stesso comando `apply`. Le aggiunte già sottoposte a commit vengono riconosciute dai checksum registrati e non vengono rieseguite. Modifiche non correlate alla cronologia, drift, definizioni mancanti o un database diverso interrompono l'operazione.

Il journal del demone ora memorizza i nuovi checksum dei contenuti tramite la colonna nullable di checksum di Kysera. I nomi esistenti, i timestamp e i checksum legacy sconosciuti restano invariati; ciò non attesta retroattivamente i vecchi sorgenti. L'ispezione in sola lettura non crea mai la colonna. Durante la configurazione delle migrazioni, Kysera la aggiunge mantenendo il proprio lock esistente. Il journal distribuito e l'identità del lock vengono conservati.

Un runtime di compatibilità accetta la cronologia delle migrazioni future solo quando una ricevuta privata corrisponde al proprio artefatto immutabile, ai corpi originali delle migrazioni, all'identità del database e a ogni checksum futuro osservato. Ciò supporta anche un riavvio a freddo dopo il commit di una migrazione nel caso in cui il coordinatore termini prima di contrassegnare il piano come completato. Le righe future sconosciute o prive di checksum vengono rifiutate. Un runtime di compatibilità non può eseguire il rollback di migrazioni di cui non è proprietario.

Nelle build che contengono `d52ccdde`, l'avviso **Linux storage degraded** aggiunge la migrazione PostgreSQL `018_host_storage_alert` sul master e la migrazione `002_host_storage_alert` sui nodi SQLite. Prima dell'espansione, esegui un backend compatibile in grado di distinguere gli avvisi generati localmente dagli eventi ricevuti da un nodo autenticato. Omnitron verifica il writer mantenuto e il corpo esatto della migrazione. Un evento precedente la cui origine non può essere stabilita rimane nella cronologia come non verificato. Il master associa il nuovo schema a entrambi i runtime sigillati nella propria ricevuta locale. Un nodo SQLite applica la propria migrazione all'avvio e può tornare a quel backend compatibile mantenendo intatta la propria cronologia locale.
[Diagnostica dello storage dell'host](./diagnostics.md#host-storage-health)

Per tornare al bridge mantenuto, usa `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Lo schema rimane espanso. Sia l'aggiornamento sia il rollback rivalidano il piano applicato e il database; `--schema-plan` non è un override generico di compatibilità. Conserva il piano, la ricevuta, l'indice delle ricevute ed entrambe le release sigillate finché il rollback resta necessario.

A partire da Omnitron 0.4.13, un'istanza gestita arrestata può selezionare un runtime installato utilizzando le stesse evidenze applicate:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Il database viene ispezionato attraverso l'ambiente gestito privato. Il binario di rollback originale rimane fissato; un candidato corretto deve conservare l'albero completo delle migrazioni master e nodo del target. Approvazione pubblicata, identità del database, ordine del registro, checksum e cronologia vengono rivalidati. L'ispezione utilizza sessioni PostgreSQL in sola lettura. Non è implicita alcuna DDL né alcuna nuova approvazione. Continuano ad applicarsi il normale requisito di servizio arrestato e la verifica dell'infrastruttura. Altri formati persistenti, come un backup sconosciuto revisionato, possono vietare indipendentemente un backend precedente anche quando il relativo schema SQL è compatibile.

Dopo un rollback a livello applicativo, lo schema additivo potrebbe essere già stato sottoposto a commit. Per un candidato corretto con **definizioni di migrazione identiche**, prepara un nuovo binding a partire dal piano applicato mantenuto:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La preparazione verifica i runtime sigillati originali, l'identità del database, l'ordine del registro, i corpi delle migrazioni, i checksum e l'intera cronologia di esecuzione. Mantiene la baseline originale; i checksum legacy sconosciuti restano sconosciuti. L'applicazione del nuovo binding acquisisce lo stesso lock delle migrazioni e non esegue alcuna DDL quando l'espansione revisionata è già completa. Un piano non completato deve essere prima ripreso; una nuova migrazione, una cronologia modificata o un runtime di rollback estraneo vengono rifiutati. Il piano originale e la ricevuta restano disponibili per audit e rollback.

Questo flusso di lavoro copre attualmente le espansioni PostgreSQL del master. Le transizioni SQLite dei nodi locali, le modifiche distruttive dello schema, i cambiamenti di ordine e le modifiche ai corpi delle migrazioni già distribuite richiedono un rollout separato. Nessun endpoint pubblico della Console può eseguire piani di schema o artefatti locali.

## Aggiornamento del guardian {#updating-the-guardian}

`omnitron backend guardian` gestisce il guardian indipendentemente dalla selezione del backend e dall'execution owner. Per i servizi utente supportati e per i servizi di sistema Linux qualificati di proprietà di root, `omnitron backend guardian prepare` salva un piano e `omnitron backend guardian apply` lo applica o lo riprende:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passa la radice del runtime sigillato a `guardian prepare`, non la sua sottodirectory `packages/0/dist`. Quella directory compilata è l'input per `backend upgrade`; il programma di installazione del guardian risolve i propri file dal manifest del runtime. Il rollback revisionato utilizza l'artefatto registrato per ciascun ruolo quando queste release differiscono.

Utilizza un runtime di gestione che fornisca `--check`. Questo legge il piano preparato e ricontrolla il backend selezionato, l'owner, l'inventario, le operazioni pendenti, la unit nativa e il limite di arresto su Linux senza avviare la transizione. Verifica `phase: prepared` e `checked: true` prima dell'approvazione. Un piano completato restituisce la ricevuta precedente con `checked: false`, che non costituisce un nuovo controllo di idoneità. Il comando apply esegue nuovamente i controlli sotto il lease di installazione.

Dopo aver esaminato le evidenze correnti, applica lo stesso piano separatamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se il launcher installato è precedente a questi comandi, invoca direttamente l'eseguibile `node` della versione candidata e `packages/0/dist/cli/omnitron.js`. La preparazione verifica e installa il runtime di gestione sigillato, registra il file di unit caricato e le identità correnti di owner e applicazioni, e salva un piano privato. Non arresta i servizi. Il record contiene la configurazione di supervisione e la unit originali per il ripristino; non pubblicarne il contenuto.

Il backend in servizio fornisce il percorso del proprio socket pubblico tramite il servizio di controllo privato autenticato. La lettura di questa configurazione non richiede un certificato di ripristino. Con `backupHandoffProtocol: 1`, il piano registra anche gli esatti tentativi di backup di proprietà locale che la transizione può annullare. La preparazione e `--check` si limitano a ispezionare queste operazioni. I ripristini, gli esiti sconosciuti e le operazioni prive di proprietà locale confermata restano bloccanti.

Apply passa i riferimenti revisionati al normale handoff del backend. Prima della preparazione, e nuovamente rispetto al checkpoint congelato prima di ritirare il vecchio guardian, la transizione riconvalida l'artefatto del backend selezionato e il contratto di adozione. Un tentativo già terminato viene osservato senza riesecuzione; un tentativo attivo nuovo o modificato richiede un nuovo piano. Dopo aver completato il drain dei backup approvati, il backend ottiene il proprio checkpoint rigoroso e registra un intento di attivazione. Solo allora Omnitron arresta il job nativo del sistema operativo del guardian, ne sostituisce la unit e la configurazione privata, e avvia il nuovo guardian. La release esistente del backend viene ripristinata con una nuova epoca del controller. I processi dell'owner e delle applicazioni rimangono nel proprio job separato. Le richieste CLI e Console restano in pausa mentre il controllo del backend viene ripristinato.

Se la risposta della preparazione va persa, il piano rimane in stato `preparing` con un `prepareBinding` SHA-256 persistito che vincola ID del piano, hash del runtime, PID, revisione della selezione, grant del controller e digest della configurazione (cancellato in caso di interruzione). La prosecuzione dello stesso piano deve osservare il ticket del controller originale e il binding corrispondente; non ripete mai una preparazione priva di conferma né deduce il successo da una risposta mancante.

Un pool può riciclare un worker mentre un piano è in attesa di revisione. Se il controllo in sola lettura rifiuta un inventario modificato prima del ritiro, prepara un nuovo piano ed esamina le nuove evidenze relative a PID e inventario. Conserva la vecchia ricevuta. Una modifica avvenuta dopo l'avvio della transizione richiede l'ispezione della fase e del checkpoint originali.

Il piano è riprendibile: esegui lo stesso comando `apply` dopo un'interruzione del coordinatore. Rifiuta unit modificate, un owner diverso, un inventario delle applicazioni modificato o un'attivazione in conflitto. Un piano completato restituisce la ricevuta originale senza avviare un altro processo; usa `omnitron backend status` per conoscere lo stato attuale. Per tornare a un guardian precedente, prepara un nuovo piano per il suo runtime sigillato conservato. Non viene eseguita alcuna migrazione del database e i controlli di compatibilità del backend candidato restano attivi.

La sostituzione del guardian supporta servizi utente launchd/systemd e servizi di sistema Linux di proprietà di root con una unit caricata e arrestabile in modo indipendente. Per l'ambito di sistema, la preparazione verifica la unit installata, il relativo eseguibile, la propagazione dell'arresto, gli hook e i drop-in. Apply ricontrolla queste proprietà e preserva l'account, l'ambiente e la directory di lavoro della unit. Prepara ed esamina un piano guardian separato per le installazioni precedenti al fenced fleet handoff. L'aggiornamento del runtime dell'execution owner richiede comunque una finestra di manutenzione dell'applicazione.

Su Linux, l'intero cgroup del guardian deve contenere esclusivamente il guardian e il backend registrati, senza discendenti occupati. Un rifiuto segnala il gruppo relativo e i PID attesi/osservati separatamente dallo stato congelato o ambiguo del gruppo. Un'ispezione dello stato di salute può avviare brevemente un altro processo nel gruppo radice. Durante la preparazione e al controllo del limite di arresto post-drain in `applySupervisorTransition`, Omnitron può attendere fino a 1,5 secondi tra ispezioni complete quando sono presenti entrambi i processi originali (`observeServiceFence` con una callback `revalidate`). Verifica gli stessi cicli di vita dei processi e riconvalida l'inventario dell'owner, il record di avvio, il piano di transizione, la selezione e l'attivazione dopo l'uscita del processo figlio transitorio prima di arrestare la unit del guardian (senza mai ripetere preparazione, attivazione o ritiro). Se il rifiuto persiste, ispeziona i PID segnalati. Un processo mancante, un discendente occupato o uno stato ambiguo del gruppo fanno fallire l'ispezione. La revisione e apply controllano immediatamente l'ambito corrente, incluso il controllo prima di arrestare la unit.

Il kernel definisce `cgroup.procs` come un insieme non ordinato di processi e può ripetere un PID durante una lettura. Il lettore normalizza l'ordinamento e le voci ripetute mantenendo il rifiuto rigoroso di processi aggiuntivi o mancanti. I cicli di vita dei processi, le identità degli eseguibili e l'appartenenza al cgroup vengono verificati due volte in modo indipendente; la normalizzazione non esonera da tali controlli. Consulta l'[interfaccia Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Il monitor del checkpoint di ripristino ritenta una volta dopo 250 ms quando uno snapshot risulta occupato. Ciò evita di campionare ripetutamente un breve drain delle metriche nella stessa fase di un periodo condiviso di cinque secondi. Un owner occupato non viene mai certificato: generazione del controller, operazioni in corso e revisione della proprietà devono comunque concordare. Uno stato persistentemente occupato rimane `pending` e l'arresto del monitor annulla il tentativo pianificato.

## Limiti di arresto dell'owner {#owner-shutdown-boundaries}

L'aggiornamento dell'owner è un'operazione di manutenzione distinta dall'handoff del backend. Esegui il drain delle applicazioni tramite il servizio di controllo privato dell'owner, verifica che i relativi PID siano terminati, richiedi l'arresto controllato dell'owner e attendi la sua ricevuta pulita durevole prima di scaricare o sostituire il servizio nativo. Un timeout rappresenta una transizione fallita; non avviare un secondo owner né proseguire sull'host successivo.

Le nuove unit systemd dell'owner usano `SendSIGKILL=no` mantenendo il proprio cgroup e `Restart=no`. Un timeout di arresto lascia i processi irrisolti per un ripristino esplicito; non autorizza una terminazione forzata. Le unit già installate mantengono le vecchie impostazioni fino a un aggiornamento revisionato della unit. launchd mantiene il suo timeout finito di sistema operativo: completa l'arresto controllato privato prima di scaricare il relativo job, anziché impostare un timeout di arresto di sistema infinito.

L'owner registra le fasi di arresto (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Gli errori durante l'arresto delle applicazioni non saltano il tentativo finale di terminazione del process manager. Qualsiasi errore nell'arresto di un'applicazione, nel drain del manager, nella terminazione o nella fase di persistenza impedisce l'emissione di una ricevuta pulita; le chiamate di arresto ripetute mantengono tale risultato fallito. I cicli di vita dei PID nativi e l'assenza di processi nei gruppi di processi devono comunque essere verificati in modo indipendente. Il comando pubblico `stopAll` delle applicazioni lascia il manager utilizzabile; solo l'owner/ciclo di vita ne esegue l'arresto terminale. Conserva una ricevuta non pulita e il journal nativo. Il ripristino richiede prove sul ciclo di vita registrato dell'owner, sull'inventario delle applicazioni arrestate e sui gruppi di processi vuoti del sistema operativo; la sola modifica di una ricevuta non costituisce mai una prova. Conserva tali evidenze e la ricevuta originale quando registri una riconciliazione esplicita.

La riconciliazione esplicita dopo un crash supporta launchd su macOS e i servizi di sistema systemd su Linux. La CLI sigilla l'osservazione nativa prima di un drain approvato separatamente, quindi la verifica nuovamente prima di emettere una conferma monouso. La preparazione richiede che tutte le identità precedenti registrate dell'owner risultino certamente terminate e che non esista alcun socket attivo dell'owner. Un backend/guardian sopravvissuto e il relativo socket rimangono nell'inventario sigillato; non impediscono la preparazione di un piano revisionabile. Devono essere arrestati, insieme a tutti i processi e socket applicativi registrati, prima della conferma. La preparazione non autorizza mai un drain né avvia un nuovo owner. L'owner sostitutivo verifica le stesse evidenze sotto un lock del kernel a descrittore ereditato (`lockf` su macOS, `flock` su Linux). L'uscita dell'helper lascia il lock mantenuto da Node; la morte del processo lo rilascia senza richiedere l'eliminazione di file di lock obsoleti. La ricevuta originale non pulita rimane intatta e un record durevole di consumo impedisce la riesecuzione in caso di pubblicazione interrotta della conferma.

Le evidenze su macOS vincolano il dominio launchd e l'UUID della sessione di avvio, le identità di nascita dei PID, i discendenti osservati, i gruppi di processi mantenuti e i socket Unix della directory di esecuzione. Includono anche i worker non Node. Le barriere dell'host e del ciclo di vita dei processi condividono lo stabile `kern.bootsessionuuid`; la variazione del testo legacy `kern.boottime` non costituisce mai prova di un riavvio. Una ricevuta legacy sporca viene preservata e può essere vincolata all'UUID corrente solo tramite riconciliazione esplicita sigillata. Le ricevute di arresto legacy pulite restano valide per il normale avvio; l'assemblaggio dei log mantiene i writer legacy attivi non confrontabili. Le nascite dei processi vengono raccolte in UTC tramite un unico contratto di identità condiviso per il ripristino dei log, le evidenze native dell'owner e il coordinamento del rollout. Un'identità legacy in ora locale rimane ambigua finché il suo PID è attivo; cambiare il fuso orario dell'osservatore non può dimostrare la morte del processo né rilasciare una barriera di aggiornamento. I nuovi piani di ripristino su macOS utilizzano il protocollo 2, quindi gli strumenti di ripristino precedenti li rifiutano invece di interpretare erroneamente l'identità UTC. Usa lo strumento di ripristino e l'owner correnti per un tale piano; un owner legacy richiede una procedura di ripristino compatibile esaminata separatamente. I journal di rollout mantengono un campo di nascita legacy nullo accanto al ciclo di vita canonico in modo che i backend più vecchi mantengano in modo conservativo un writer attivo durante il rollback. A differenza dei cgroup Linux, i gruppi di processi non possono rivelare un processo non registrato che si è staccato e ha cambiato genitore prima dell'osservazione. Fornisci l'intera coorte registrata e verifica in modo indipendente il drain; osservazioni native incomplete rifiutano il ripristino. Il ripristino non invia mai segnali ai processi né ne adotta gli handle. Consulta la [procedura di ripristino CLI](./cli.md#recover-after-an-execution-owner-crash).

## Modifica del routing dei log dell'owner {#changing-owner-log-routing}

Una unit launchd generata dalla versione attuale di Omnitron conserva lo stdout strutturato insieme allo stderr; systemd utilizza il journal nativo. Consulta i [journal dell'owner e del supervisor](./observability.md#owner-and-supervisor-journals) per i percorsi e i limiti di conservazione. Le unit launchd generate in precedenza possono contenere ancora `StandardOutPath=/dev/null`.

Per una correzione relativa al solo logging, mantieni esattamente lo stesso runtime dell'owner, eseguibile Node, argomenti, ambiente e policy di riavvio. Esegui il backup della unit installata e modifica solo la destinazione di stdout. Prepara il rollback prima di scaricare il job: modificare soltanto un plist su disco non ripara lo stdout dell'owner attivo. Arresta in modo controllato il backend e l'owner, verifica la ricevuta pulita di arresto dell'owner, ricarica il job corretto, quindi ripristina il backend e l'esatto inventario delle applicazioni. Conferma che i nuovi record JSON e lo stderr raggiungano la destinazione. Se l'avvio o lo stato di salute delle applicazioni falliscono, arresta in modo controllato i job candidati e ricarica la unit salvata con lo stesso runtime fissato. Preserva i database e i dati degli esperimenti; non ripristinare uno snapshot obsoleto del database sopra nuove scritture. Un arresto incerto dell'owner richiede una riconciliazione, non l'avvio automatico di un secondo owner.

## Client RPC di lunga durata {#long-lived-rpc-clients}

Il backend si riconnette inoltre al proprietario di esecuzione residente dopo l'interruzione di un socket privato. Ogni connessione ricontrolla la proprietà e i permessi del socket, quindi verifica l'identità del proprietario prima di inviare cursori di eventi mantenuti, conferme o mutazioni. Un proprietario diverso non viene mai adottato automaticamente. Il polling di osservazione utilizza un proprio trasporto con una scadenza di quattro secondi per richiesta; una richiesta di monitoraggio lenta non può accumulare polling abbandonati né interrompere un'operazione applicativa di lunga durata. Un errore di conferma genera una diagnostica separata rispetto a un errore di osservazione. Entrambe si risolvono quando la rispettiva operazione ha successo.

Le richieste di osservazione concorrenti condividono la stessa operazione in sospeso. L'attivazione del replay attende tale operazione, incluse persistenza e conferma, invece di restituire il controllo prematuramente perché è già in corso un polling periodico. Una scrittura o una conferma non riuscita lascia comunque i record nel journal del proprietario e genera la diagnostica di consegna; il solo completamento di un'osservazione non costituisce prova di consegna durevole.

I client restituiti da `createDaemonClient()` e il client TCP del fleet si riconnettono alla chiamata successiva dopo una disconnessione del backend. Gli handle di servizio ottenuti con `client.service(name)` restano utilizzabili: ogni chiamata risolve il servizio sulla connessione corrente. Netron continua a gestire discovery, serializzazione, proprietà remote e trasporto degli stream.

Chiamate ripetute o concorrenti a `Netron.connect(address)` condividono un unico peer persistente su tale istanza. Una sostituzione esplicita annulla una riconnessione pianificata ormai obsoleta. Principal separati o connessioni gestite in modo indipendente richiedono istanze Netron distinte con ID univoci.

Gli handshake del trasporto binario hanno una durata limitata. La disconnessione rifiuta immediatamente una connessione non completata; l'arresto di Netron annulla gli handshake in sospeso e i timer di riconnessione. Una disconnessione tardiva proveniente da una connessione precedente non può rimuovere un peer sostitutivo con la stessa identità.

Un'invocazione già inviata al momento del guasto della connessione viene rifiutata immediatamente con `TransportLostError`, includendo il relativo `pendingPacketId`. Si tratta di un esito sconosciuto, non di un timeout della richiesta. **Non viene mai rieseguita automaticamente:** una risposta mancante non dimostra che una mutazione non sia stata applicata. Ispeziona l'ID dell'operazione o lo stato corrente prima di decidere se effettuare un nuovo invio. Gli stream live e i riferimenti appartenenti alla vecchia connessione devono essere riaperti dal rispettivo consumer.

Durante un passaggio di consegne ordinato, le nuove richieste e i nuovi task ricevono un rifiuto esplicito `SHUTTING_DOWN` mentre il lavoro già accettato viene completato. Una disconnessione forzata può comunque rendere non disponibile una risposta. La consegna persistita di log e metriche segue un protocollo separato: journal e outbox mantengono gli ID originali finché il commit sul database non è confermato, così le conferme perse possono essere riprodotte in sicurezza. Vedi [acquisizione, persistenza e replay](./observability.md#capture-persistence-and-replay). Le chiamate RPC generiche, gli stream live e i gestori di eventi arbitrari non acquisiscono una consegna durevole tramite una riconnessione del trasporto.

Aggiorna i consumer di lunga durata a questo client prima di fare affidamento sulla sostituzione del backend. L'aggiornamento del backend non può sostituire codice client già caricato in un altro processo; i consumer più vecchi che mantengono un proxy di servizio raw richiedono un riavvio controllato separato con la dipendenza aggiornata. Fissa tale dipendenza indipendentemente dal backend, soprattutto per le applicazioni con controlli di integrità a runtime registrati.

## Sonde su socket di breve durata {#short-lived-socket-probes}

Titan PM verifica i vecchi file socket Unix prima di valutarne la rimozione. Una connessione attiva rimane aperta fino al primo greeting del server, a EOF o a una scadenza limitata di 250 ms; solo un `ECONNREFUSED` esplicito su un vecchio percorso privo di proprietario consente la rimozione. Questo evita la chiusura immediata prima che un'applicazione mantenuta invii il proprio greeting durante l'avvio del backend.

Netron annulla inoltre un greeting non ancora inviato quando la connessione si chiude e osserva il risultato della scrittura. Una chiusura prevista prima dell'handshake è un evento di debug; un errore di scrittura su una connessione aperta è un errore con `connectionId`, trasporto e `phase: handshake`. Non sopprimere tutti gli errori di scrittura sul trasporto: una RPC applicativa fallita richiede una propria valutazione della consegna.

## Operazione interrotta {#interrupted-operation}

Controlla l'errore del comando originale e la directory privata di esecuzione prima di intervenire. Non stampare né pubblicare mai il contenuto dei checkpoint: includono la configurazione risolta e le variabili d'ambiente.

| Stato | Azione |
| --- | --- |
| È necessario lo stato in sola lettura mentre l'RPC pubblica non è disponibile | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` segnala fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` o `unconfirmed`) senza modificare lo stato |
| Preparato, il backend originale non si è ritirato | `omnitron backend abort /absolute/private/handoff-ID.json` lo ripristina in esecuzione |
| Il backend si è ritirato o il candidato è fallito; nessun backend è attivo | `omnitron backend recover /absolute/private/handoff-ID.json` ripristina l'artefatto precedente con una nuova epoca |
| Il successore è pronto, ma la pubblicazione della selezione è stata interrotta | `backend recover` valida il relativo artefatto, proprietario, epoca e inventario, quindi conferma tale processo esistente |
| Blocco `prepared` su utente macOS gestito dopo che la sorgente ripristinata ha pubblicato `ready` ed è terminata | `omnitron --json backend recover --certified-source --check`, quindi `--review <sha256>` per archiviare il blocco non confermato e autorizzare la continuazione sulla stessa release |
| Il marcatore del backend appartiene a un processo attivo non correlato o al backend attivo originale | Il ripristino rifiuta il subentro; ispezionalo oppure interrompi una preparazione che non si è ancora ritirata |
| Il proprietario è terminato, l'inventario è cambiato o il checkpoint è obsoleto | Il ripristino automatico viene rifiutato; riconcilia lo stato effettivo delle applicazioni prima di pianificare la manutenzione |
| Il commit del journal è incerto | Il ripristino legge la concessione durevole prima di preparare un'altra epoca |

I checkpoint di ripristino descrivono una sostituzione specifica, non un backup continuamente aggiornato dello stato del progetto. Non devono essere rieseguiti dopo modifiche non correlate alla configurazione o alle applicazioni.

Per le installazioni utente macOS gestite in cui il backend precedente è terminato mentre il proprietario è rimasto in `prepared`, il ripristino da sorgente preparata richiede un guardian sostitutivo che annunci `preparedSourceRecoveryProtocol: 1`. La sostituzione del guardian verifica sia il PID terminato sia lo scaricamento della supervisione launchd tra `bootout` e `bootstrap`, e registra `started` prima di `bootstrap` in modo che la ripresa di un passaggio interrotto non emetta mai chiamate duplicate a `bootout` o `bootstrap`. In presenza di un blocco durevole, il guardian annulla solo l'esatto ticket originale non confermato e richiede un unico ticket sostitutivo con il proprio `controllerId` persistito anziché ritentare una conferma persa.

Quando si verifica l'infrastruttura ripristinata su un passaggio di consegne `preparedSource`, una sonda di integrità Docker bloccata per timeout (`exitCode: -1`) può essere superata da una sonda successiva con esito positivo (`exitCode: 0`) solo a parità di ID container, `startedAt`, stato in esecuzione/sano e timestamp strettamente crescenti. `omnitron backend installation --recovery` separa i controlli dell'ambiente dai controlli del writer e segnala le categorie esatte di `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` o `missing`). Durante la continuazione con `--certified-source`, la rotazione del pool di worker è consentita solo quando appartenenza delle applicazioni, generazioni, watch e conteggi dei worker corrispondono e l'adozione dell'infrastruttura nativa viene riverificata.

## Diagnostica e accesso {#diagnostics-and-access}

`omnitron status --json` include `execution`; `omnitron backend status --json` segnala PID/identità del proprietario, epoca del controller, fase, età dell'osservazione e fattori bloccanti. L'assenza di connessione al proprietario rende sconosciuto lo stato delle applicazioni. Il backend non deduce che le applicazioni si siano arrestate a causa di un guasto del canale di controllo. `execution.connection` riporta `connected`, `unavailable` o `owner-changed`, il timestamp dell'ultima osservazione riuscita e un errore concreto. Un'osservazione più vecchia di cinque secondi risulta non disponibile ancor prima che una richiesta fallita restituisca un errore. `omnitron backend status` utilizza l'endpoint indipendente di stato del controllo se non è possibile leggere l'inventario delle applicazioni. Impostazioni della Console → Generali mostra le stesse informazioni di connessione e il PID del guardian a supervisione indipendente; la sua barra di stato contrassegna i conteggi delle applicazioni mantenute come obsoleti e verifica autonomamente la raggiungibilità del backend.

Quando sia il proprietario sia il backend contengono `df0cf685`, i polling periodici di stato e i controlli del passaggio di consegne scambiano identità dei processi, stato di salute e cursori degli eventi. Una richiesta dell'output recente di un'applicazione ne legge la coda su richiesta. Durante un aggiornamento progressivo, un peer più vecchio continua a utilizzare l'inventario completo. Il normale comando `omnitron logs` continua a leggere i record acquisiti, inclusa la cronologia mantenuta.

Il buffer limitato di osservazione live del proprietario mantiene 10.000 eventi. Non è l'archivio durevole dei log. Le coppie proprietario/backend aggiornate acquisiscono i record applicativi completi in un journal SQLite privato, quindi confermano ID esatti e contenuto solo dopo il commit sul database e la proiezione su file. `capture: legacy-owner` identifica il vecchio percorso volatile, i cui messaggi di log live possono essere troncati a 4.096 caratteri; un aggiornamento del solo backend non può correggerlo. Le osservazioni live non confermate possono essere riprodotte dopo la sostituzione e l'overflow del buffer resta una diagnostica visibile. Usa [stato dell'acquisizione](./observability.md#interpreting-diagnostics) e le ricevute di replica per valutare la consegna durevole indipendentemente dal buffer live.

I ruoli umani viewer, operator e administrator, oltre all'identità esplicita di observer della mesh, possono leggere lo stato del backend. L'attivazione degli artefatti richiede il socket Unix locale dell'amministratore. Gli amministratori HTTP non possono ottenere quell'indirizzo di controllo privato. Netron applica la policy dei metodi in base all'identità del chiamante. La CLI locale utilizza l'identità di amministratore autorizzata dal sistema operativo sul socket Unix. La Console utilizza l'account autenticato su HTTP e WebSocket. I percorsi di artefatti eseguibili sono accettati solo attraverso l'interfaccia amministrativa locale.

La topologia locale delle applicazioni rimane nel proprietario. I trasporti pubblici del backend si riconnettono attraverso un aggiornamento. I consumer esterni diretti dei servizi applicativi esposti sul precedente trasporto Netron del demone non vengono inoltrati automaticamente al proprietario; verifica tali integrazioni prima di abilitare l'esecuzione residente.

`OMNITRON_HOME=/absolute/instance` seleziona una directory di stato del demone isolata per i test o per un'istanza configurata separatamente. I container della Console hanno un nome specifico per l'istanza e un'etichetta di proprietà; l'istanza predefinita mantiene `omnitron-nginx`. Un container legacy deve dimostrare la proprietà attraverso il proprio mount di configurazione prima di poter essere sostituito o arrestato. L'arresto di un'istanza senza Console abilitata non rimuove mai un container della Console. I percorsi delle applicazioni e l'infrastruttura dello stack non vengono rimappati; sono comunque richiesti listener distinti e una configurazione dell'infrastruttura dedicata. Non modificare la variabile `HOME` della shell per isolare un demone.

## Aggiornare una flotta di backend gestiti {#upgrade-a-fleet-of-managed-backends}

Un controller standalone può distribuire e attivare un backend Omnitron su un massimo di
128 server Linux remoti registrati con supervisione systemd indipendente. Tutti
i target devono disporre di una chiave host SSH bloccata (pinned), di un execution owner integro e di un guardian
che annunci `kernelHandoff@1`. Il controller aggiorna i server nell'ordine
richiesto e verifica ciascun passaggio di consegne prima di contattare il server successivo per l'attivazione.
I processi applicativi restano associati al rispettivo owner esistente.

La pianificazione della flotta esegue il normale comando `backend upgrade --check` del candidato su ciascun
nodo. CLI, Console e aggiornamento locale utilizzano pertanto gli stessi contratti dell'owner,
lo stesso perimetro di database attestato e le stesse regole di compatibilità delle migrazioni. Un worker standalone
verifica il proprio registro SQLite; un controller o un worker registrato verifica anche il
registro PostgreSQL. Metadati di checksum compatibili richiedono un guardian in grado di
verificarli. Le modifiche effettive allo schema continuano a richiedere la transizione separata del database;
l'aggiornamento della flotta non applica migrazioni né aggira un rifiuto del guardian. Il supervisore
rivalida le identità del candidato e del runtime attivo durante l'applicazione del piano esaminato.

Per un guardian meno recente, qualifica la sua transizione su Linux nativo prima della finestra di
manutenzione. Esegui la fixture del repository su un host nativo isolato oppure utilizza il
workflow **Qualify a managed backend handoff** con i commit completi della versione attualmente in servizio e di quella candidata
e con l'esatta versione Node di destinazione. La pubblicazione su GitHub e npm non è necessaria
per la qualificazione a partire da sorgenti locali verificati. Il risultato deve identificare esattamente gli
artefatti e i ruoli di runtime sottoposti a test; un test eseguito esclusivamente in container non qualifica
la supervisione nativa dei servizi. Il test avvia un'applicazione, sostituisce il guardian,
verifica l'identità dell'owner ed esercita un aggiornamento del backend e un rollback, controllando al contempo
le richieste e i log applicativi.
Lo scenario nativo completo aggiorna prima il guardian, quindi verifica la sostituzione e il rollback del backend sotto tale guardian, il ripristino da crash e il rollback del guardian con un coordinatore interrotto. Lo scenario separato `--backend-only` mantiene deliberatamente il guardian originale e qualifica soltanto tale operazione più circoscritta.

La stessa fixture nativa qualifica anche la sostituzione dell'execution owner con
`--owner-roundtrip`. Verifica che il perimetro esaminato contenga esattamente la propria
applicazione contatore privata e nessun container di proprietà, quindi utilizza il normale
arresto dello stack vincolato al digest. La stessa operazione funziona sia con il vecchio backend mantenuto
sia con il candidato; questa fixture non qualifica l'estensione separata di mantenimento
dell'infrastruttura. Conferma l'arresto pulito del vecchio owner, seleziona il candidato
tramite la CLI pubblica e riavvia i servizi di test univoci del sistema operativo. Lo stack deve rimanere
fermo fino a un avvio esplicito. La fixture ripete la sequenza per il rollback,
confronta esattamente il journal delle migrazioni esistente e controlla che ogni
processo di test registrato sia terminato. Il journal del producer viene confrontato con le righe di log durevoli in SQLite
attraverso entrambi i cambi di owner: timestamp e testo multiriga devono corrispondere,
senza perdite né duplicati. Ciascun servizio Linux privato di owner/guardian è limitato
a 2 GiB di memoria, una CPU e 128 task, inclusi i suoi discendenti.
Questo scenario richiede una pausa dell'applicazione in un'installazione
reale; un passaggio di consegne del backend riuscito non qualifica la sostituzione dell'owner.

L'execution owner, il guardian e il backend in servizio possono utilizzare tre runtime
diversi. Osserva ciascun ruolo in modo indipendente e qualifica la combinazione esatta con
`--initial-guardian` e `--initial-backend`; entrambi utilizzano per impostazione predefinita l'artefatto dell'owner
quando omessi. Il rollback ripristina ciascun ruolo originale. Ad esempio, dalla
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
`--application-sdk-commit <full-sha>` al comando. Prendi lo SHA dalla
release applicativa esaminata. Prima di creare i servizi, la fixture verifica il
nome del pacchetto installato, il timbro di build pulito e il commit. Il risultato registra il
commit del framework applicativo insieme al commit dell'execution owner e all'hash dell'artefatto.
Questo supporta un SDK applicativo rilasciato in modo indipendente dal controller.

Utilizza artefatti usa e getta sigillati, compilati per l'host e per la sua esatta versione di Node.
La fixture utilizza dati applicativi privati e job launchd/systemd univoci. Linux
richiede i permessi per creare i propri servizi di sistema isolati. La qualificazione nativa su GitHub
include la sostituzione e il rollback dell'owner con le versioni precedente
e candidata selezionate; un owner in servizio con versionamento separato richiede comunque la verifica della propria
combinazione esatta di ruoli prima dell'attivazione.

Per un progetto che necessita di un controller MASTER, utilizza la stessa fixture con
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Questa è una modalità separata rispetto a
`--owner-roundtrip` e `--backend-only`. Il file JSON deve essere di proprietà dell'utente, un file regolare,
con permessi 0600 e contenere valori espliciti per `port` e `httpPort`. Prepara un database PostgreSQL
separato su loopback e passane l'URL tramite `OMNITRON_DATABASE_URL`.
Lo scenario esporta `managedMasterScenario(context)`, utilizza `context.createClient()`
per i servizi pubblici, registra i propri PID figli con `context.track(...)` e restituisce
`{ success: true }` solo dopo il superamento delle sue asserzioni. La fixture comune gestisce il
ciclo di vita nativo di owner/guardian e la pulizia; lo scenario non deve avviare un altro
demone anonimo né duplicare le migrazioni. Le fixture esterne di database/store restano
responsabilità del chiamante. Un `DOCKER_HOST` Unix esplicito viene inoltrato al
runtime nativo azzerando i selettori concorrenti di contesto/TLS di Docker.

I file unit del sistema operativo della fixture vengono creati in modo esclusivo e tracciati per identità, contenuto
e permessi. Un piano del guardian verificato autorizza soltanto la sua esatta sostituzione;
la pulizia rifiuta un file sostituito. Ciò protegge i servizi non correlati anche quando la
configurazione o la transizione vengono interrotte. Si tratta di strumenti di qualificazione isolati,
non di un percorso alternativo di attivazione in produzione.

Un probe di disponibilità fallito registra la propria fase di transizione, i risultati e le durate separati per HTTP e owner-RPC, le identità di processo restituite e il ritardo dell'event-loop dell'osservatore. Esamina `availability-probe-failed` nell'output dell'esecuzione e `probe-failures.jsonl` nella directory della fixture conservata. L'applicazione segnala inoltre eventuali scritture lente dell'evidenza nei log attesi della fixture. `availability-final` e il file conservato `availability-summary.json` mantengono i conteggi dei probe anche quando una fase successiva fallisce. Il coordinatore interrotto conserva stdout, stderr ed errore terminale in `coordinator-result.json`; il suo budget di 180 secondi per il checkpoint include la verifica completa dell'artefatto. Il fallimento di un processo figlio viene segnalato immediatamente anziché essere ritentato come verifica di readiness. Le scadenze dei probe HTTP e RPC restano invariate. Un fallimento di disponibilità continua a invalidare la qualificazione anche quando le transizioni del ciclo di vita hanno successo; la conservazione completa dei log è una verifica separata.
Utilizza la [procedura di transizione del guardian](#updating-the-guardian) per l'installazione
una tantum. Il passaggio di consegne della flotta inizia solo dopo che il guardian supporta il
protocollo. Il primo runtime di gestione deve essere installato tramite un percorso nativo qualificato
separatamente, anziché chiedere a un guardian meno recente di eseguire un
passaggio di consegne della flotta non supportato.

### Pubblicare il batch sul controller {#publish-the-batch-to-the-controller}

Compila e qualifica lo stesso commit Git pulito per ogni distinta architettura Linux
e versione esatta di Node presente nella flotta. Importa le directory sigillate sotto
l'account demone del controller. Una pipeline di rilascio può eseguire questo passaggio una sola volta per
variante. Più server possono riutilizzare una singola build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Il catalogo privato registra il commit sorgente, la piattaforma di destinazione e la versione di Node,
lo SHA-256 del runtime, lo SHA-256 dell'archivio compresso e il numero di byte. Un'importazione ripetuta
della stessa build è sicura. Un runtime diverso per lo stesso commit e target
richiede di risolvere la discrepanza di build. Il publisher può ammettere architetture
esterne senza eseguire il binario Node contenuto. Solo il publisher locale
può fornire percorsi del filesystem.

Il nodo ricevente convalida le voci dell'archivio prima dell'estrazione e ripristina i permessi di ciascun file regolare convalidato prima di verificare l'hash del runtime sigillato. I bit di esecuzione rimangono identici anche quando il servizio utilizza `umask 077`; il ricevitore non modifica la maschera a livello di processo. Bit di modalità speciali, voci scrivibili dal gruppo o da altri, collegamenti al di fuori della struttura dell'archivio convalidata e cambi di proprietà vengono rifiutati. La distribuzione non modifica il runtime selezionato né avvia un backend.

### Distribuire, revisionare e attivare {#distribute-review-and-activate}

Per un canary seguito dalla produzione, sostituisci il commit effettivo di 40 caratteri
e i nomi dei nodi registrati. Senza argomenti per i nodi, il controller seleziona tutti
i nodi remoti registrati in ordine di nome. Il controller locale dispone della propria procedura
di handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Per un batch qualificato in una finestra pianificata, distribuzione, qualificazione e
attivazione possono essere richieste con un unico comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Con `--stage`, il controller associa ogni runtime in esecuzione a una variante esatta
del catalogo, la trasferisce sulla connessione SSH registrata e chiede all'installazione
ricevente di verificarla e archiviarla. Lo staging preserva la selezione attiva.
Ometti `--stage` per ispezionare le build già installate tramite
`omnitron backend install <runtime>`. Un singolo target bloccato impedisce l'attivazione
dell'intero piano. Un piano riuscito registra l'artefatto di rollback esatto,
il candidato, la revisione della selezione corrente (`preflightSelectionRevision`, stampata da
`fleet rollout status` e mostrata nella Console sotto **Owner and rollback details**),
il PID del backend, il proprietario e l'inventario delle applicazioni.
Inoltre associa il digest della configurazione effettiva e gli ID e le revisioni esatti
delle operazioni di backup. CLI e Console mostrano tali permessi di annullamento prima dell'applicazione;
gli archivi di backup completati vengono conservati. Se una transizione di sistema Linux schema-5 non ancora tentata
è stata completata in modo indipendente tramite un'installazione diretta, riconciliala con
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
e ritira una voce di journal obsoleta `pending: 'prepare'` con
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Nella Console, apri **Nodes → Managed backend updates → Plan update**. Scegli un commit
dal catalogo e seleziona i server in ordine canary, oppure scegli esplicitamente **All
registered remote nodes**. Una selezione vuota non autorizza l'intera flotta.
Abilita **Stage from controller catalog** se è necessaria la distribuzione. Esamina i
risultati per singolo server e scegli **Apply reviewed plan**. Il parametro `?rollout=<plan-id>` nell'URL di Nodes e `fleet rollout status
<plan-id>` si riferiscono alla stessa operazione persistita. CLI e Console mostrano lo stato complessivo
del batch e l'esito di ciascun target. Se la preparazione è bloccata, ispeziona il target interessato nella Console oppure il suo `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Il motivo descrive il controllo non superato. Ad esempio, se il guardian segnala un'operazione in corso, ispeziona tale operazione prima di preparare un nuovo piano. La ricevuta originale rimane disponibile sotto il proprio ID.

Il pannello avanzato dei bundle sorgente del workspace
segnala un'operazione legacy separata.
Dopo ogni handoff riuscito, il controller verifica la readiness dell'applicazione e
l'identità del proprietario e prosegue al server successivo. Se la tua procedura di accettazione
richiede anche l'avanzamento di un watermark di replica, il completamento con successo di una transazione pubblica
o la verifica del risultato da parte di un operatore, utilizza un piano dedicato per il canary.
Completa tale controllo prima di inviare un secondo piano per i server rimanenti.
Le sessioni amministrative possono preparare, avviare e riconciliare un rollout. L'accesso in lettura
consente a operatori e visualizzatori di seguire l'avanzamento. Ogni operazione sul server ricontrolla
l'autorità dell'amministratore che l'ha avviata.

Una rotazione sana del pool può modificare un PID o un digest dell'inventario dopo la qualificazione.
Se l'invio non è ancora iniziato, crea un nuovo piano e riesamina le nuove identità.
Conserva la ricevuta originale per l'audit. Un rifiuto dovuto a dati obsoleti non prova che
un'attivazione sia avvenuta né che sia stato eseguito un rollback. Dopo l'invio, ispeziona l'ID
originale. Segui un'operazione ancora in esecuzione e riconcilia un esito incerto
prima di creare un altro piano.

Il ripristino automatico segue la concessione provata del controller del successore e preserva
la configurazione revisionata. Il suo elenco di annullamenti è vuoto: il rollback non può annullare
backup avviati dopo la revisione originale. Un nuovo tentativo attivo deve terminare prima che
il rollback possa drenare. I piani storici senza ammissione di backup revisionata rimangono
leggibili, ma non possono essere attivati; prepara un nuovo piano per il protocollo corrente.

### Invertire un nodo accettato {#reverse-an-accepted-node}

Inverti un target sano accettato con successo utilizzando un nuovo ID di piano. Indica esattamente
un nodo e usa il suo precedente commit sorgente completo. Il runtime conservato è già
installato, quindi ometti `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Ispeziona il JSON prima di applicare. Conferma che vi sia esattamente un target pronto e che l'identità
del proprietario e il PID siano invariati. Il suo campo `previous` deve corrispondere al runtime accettato. Il suo
campo `candidate` deve corrispondere allo SHA-256 completo salvato per quel nodo nella ricevuta diretta.
Il formato JSON espone gli hash completi.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se la readiness si è degradata, interrompi ulteriori aggiornamenti e ispeziona selezione, proprietario e
inventario. Riconcilia prima un'eventuale ricevuta incerta. La riconciliazione osserva
l'esito senza invertirlo. Un piano di inversione rifiutato richiede una procedura di ripristino
con fencing revisionata separatamente.

### Seguire un batch o ripristinare un handoff interrotto {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La pianificazione restituisce un ID mentre la qualificazione prosegue. Con `--apply`, la CLI
attende la qualificazione prima di inviare l'identità revisionata. Usa `--json`
per l'automazione e `--request-id <uuid>` quando un chiamante necessita di una pianificazione idempotente.
Lo stesso ID vincola il commit richiesto, la selezione dei nodi e la scelta di staging.
La chiusura di un client dopo l'invio lascia il lavoro accettato sul controller.

In caso di errore di attivazione, il controller interrompe l'invio ai nodi successivi e registra
l'esito osservato. Prima dell'invio, un rifiuto lascia attivo il processo corrente.
Un target `failed` può indicare un runtime originale, un PID e una revisione della selezione
invariati. Un target `rolled-back` richiede la prova dell'avvenuta attivazione seguita dal ritorno
al runtime precedente fissato. Rilevare semplicemente l'artefatto precedente non
dimostra l'avvenuto rollback.

Un candidato confermato con readiness fallita può essere restituito quando il guardian
verifica ancora la proprietà. I nodi completati con successo in precedenza mantengono le versioni
accettate. Un batch può quindi risultare `failed` mentre un target precedente è
`succeeded` e i target successivi non sono mai stati inviati. CLI e Console conservano questi
esiti per singolo target, incluso il risultato autorevole della riconciliazione mentre una
lettura di follow-up non è disponibile.

Una ricevuta `uncertain` successiva all'invio blocca un nuovo rollout finché la riconciliazione
non verifica le prove dal vivo. La riconciliazione osserva il nodo senza rieseguire
l'handoff né riparare un'applicazione non integra. Se non è possibile dimostrare l'identità,
l'operazione rimane incerta. Dopo aver esaminato un risultato terminale, crea un nuovo piano
per eventuali nodi rimanenti.

I cluster multi-controller con elezione richiedono un fencing lato destinatario tra i leader;
questo workflow rifiuta l'invio in tale configurazione. L'aggiornamento dell'execution
owner, la modifica delle versioni di Node o l'applicazione di modifiche allo schema richiedono ciascuno una
transizione qualificata separatamente. Il container locale della Console segue la procedura
di pubblicazione del proprio controller.

### Conservazione del file di unità di servizio {#service-unit-file-preservation}

Il ripristino systemd preserva il proprietario e i bit di permesso del file di servizio revisionato,
anche in presenza di un'umask restrittiva del processo. Scrive un file regolare temporaneo
esclusivo, ne esegue il flush, ricontrolla l'identità e il contenuto originali, quindi
sostituisce atomicamente il file ed esegue il flush della relativa directory. Un symlink in uno dei due percorsi
o una modifica concorrente rifiuta la sostituzione anziché seguire il collegamento.
