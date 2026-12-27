---
id: "it/omnitron/backend-handoff"
slug: "/it/docs/omnitron/backend-handoff"
title: "Sostituzione del backend"
description: "Sostituire un control plane mentre un owner residente mantiene i processi applicativi."
locale: "it"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d0d6e784b5537060"
---

# Sostituzione del backend {#backend-replacement}

L'esecuzione residente separa il backend dal processo che possiede le applicazioni. `omnitron backend upgrade` sostituisce il backend mentre l'owner residente mantiene i PID delle applicazioni, i pool, le rotte della topologia locale, i watcher e l'acquisizione dei log su disco. Le richieste della CLI e della Console vanno in pausa durante la sostituzione e si riconnettono in seguito; non si tratta di una disponibilità ininterrotta del control plane.

L'esecuzione residente è opt-in su POSIX. Supporta il funzionamento non gestito e servizi di sistema operativo separati per l'owner di esecuzione e il guardian del backend. Un layout legacy a servizio singolo viene rifiutato: il distacco di un processo figlio non stabilisce una titolarità indipendente del servizio. La sostituzione dell'owner o del relativo runtime Node richiede comunque una finestra di manutenzione applicativa.

Per un'introduzione visiva alla terminologia relativa a owner, guardian, topologia dei nodi e Console, inizia dalla [guida all'architettura](./architecture.md).

## Scegliere il meccanismo di aggiornamento {#choose-the-update-mechanism}

| Scopo | Punto di ingresso | Limite |
| --- | --- | --- |
| Aggiornare supervisione locale, Console e stack registrati | `runtime update prepare` / `apply` | Esamina il piano locale completo e può riavviare le applicazioni elencate; vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates). |
| Sostituire il backend residente locale | `backend upgrade <sealed-dist>` tramite il relativo supervisore locale | Mantiene l'owner e i processi applicativi. Il fleet non può aggiornare il controller che ha avviato l'operazione. |
| Sostituire i backend gestiti remoti | `fleet rollout` oppure Console **Nodes → Managed backend updates** | Usa build sigillate e un'unica ricevuta durevole condivisa tra CLI e Console. |
| Effettuare il bootstrap di un guardian indipendente precedente | `backend guardian prepare` nativo e `apply` revisionato | Una finestra separata e qualificata prima di usare `kernelHandoff@1`. Mantiene il backend e l'owner selezionati. |
| Sostituire il workspace bundle di un host accoppiato | `fleet upgrade` oppure Console **Advanced · workspace source bundle upgrades** | Usa il contratto legacy host/app e può riavviare le applicazioni. Gli host supervisionati in modo indipendente richiedono il percorso per i backend gestiti. |

La prima transizione da un demone accoppiato a un owner indipendente richiede comunque una finestra di manutenzione applicativa. Né un piano fleet né un aggiornamento del guardian trasferiscono la titolarità delle applicazioni a un nuovo processo owner.

Per un aggiornamento del runtime locale, lo stato di salute di ciascuna applicazione registrato da `prepare` rimane la soglia minima di accettazione fino ad `apply` e all'accettazione finale. Se una nuova verifica rileva uno stato di salute peggiore, l'aggiornamento viene rifiutato prima dell'ammissione o di qualsiasi modifica ai processi, lasciando intatto il piano revisionato. Uno stato di salute migliore, da solo, non modifica il digest di revisione. Continuano ad applicarsi i controlli su generazione, configurazione, ruolo di runtime e infrastruttura; una rotazione dei worker può comunque invalidare la generazione o l'inventario revisionati.

L'accettazione finale copre tutti i ruoli, la readiness delle applicazioni, i watch dei sorgenti, gli avvii mantenuti, la Console e l'infrastruttura nativa entro un'unica scadenza di osservazione. La readiness transitoria in fase di avvio differisce da una titolarità in conflitto e da un risultato sconosciuto. Un'osservazione scaduta o persa conserva la ricevuta non confermata; usa `runtime update reconcile <digest>` per accettare un candidato attivo completamente osservato senza un ulteriore riavvio. Vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates) per i criteri di ripristino e i relativi comandi.

L'installazione del servizio nativo termina prima che l'RPC del backend sia pronto. Durante l'osservazione dell'avvio revisionato, `status` in formato JSON segnala `DAEMON_UNAVAILABLE` e un'assenza strutturata (`stopped`, `stale`, `silent` o `unknown`). I primi tre stati restano in attesa entro la scadenza condivisa; gli errori di trasporto sconosciuti e le identità in conflitto interrompono l'accettazione. Un RPC mancante non viene mai trattato come successo né come autorizzazione ad avviare un altro owner.

Sulla versione attuale di `main`, l'avvio a freddo gestisce la creazione della Console tramite lo stesso servizio di ciclo di vita dei comandi CLI espliciti. Il piano revisionato seleziona la Console di destinazione per un aggiornamento e l'esatta Console precedente per il ripristino, anche quando il backend temporaneo di ripristino ha un'altra versione. Una Console precedentemente disabilitata rimane disabilitata. L'aggiornamento del runtime osserva questo risultato invece di avviare un comando concorrente `webapp start`. Gli handoff a caldo del backend mantengono la Console attiva. Quando il ripristino necessita di asset della Console provenienti da una release diversa, lo starter a freddo deve dichiarare `coldConsoleProtocol: 1`. Il ripristino verifica tale capacità e l'artefatto della Console mantenuto prima di arrestare il candidato; uno starter precedente non supportato lascia la ricevuta e i processi disponibili per l'ispezione.

Il ripristino deve funzionare anche quando il backend non è mai diventato pronto. `xec update local-stage` compila e installa una CLI di riparazione sigillata senza selezionarla né richiedere un backend attivo. Questa CLI può ripristinare una ricevuta esatta precedente senza attivare il proprio runtime. Su macOS, un percorso di ripristino ristretto verifica in modo indipendente un owner candidato vuoto, inattivo e non reclamato, il relativo guardian, l'artefatto selezionato e le evidenze dei processi nativi. Registra tale owner in dismissione prima di arrestarne i servizi, quindi utilizza il ripristino previsto dal piano originale. Un backend, un'applicazione o un worker attivi, un'operazione in sospeso o un'identità di processo sconosciuta impediscono questo percorso. La ricevuta non viene mai modificata manualmente e restano attivi i normali controlli di ripristino per i backend attivi.

L'ammissione dei backup durante gli aggiornamenti locali segue la ricevuta nativa durevole attraverso la sostituzione e il ripristino del backend. Le pianificazioni riprendono dopo che una ricevuta terminale è stata salvata in modo persistente, senza una notifica di rilascio separata. Le operazioni di backup sconosciute mantengono le proprie rivendicazioni sulle risorse; un aggiornamento del runtime concluso non le risolve.

Verifica che lo strumento di aggiornamento in esecuzione implementi questo contratto e ispeziona i ruoli di runtime osservati in modo indipendente; preparare o installare un artefatto da solo non lo attiva.

## Compatibilità dell'owner {#owner-compatibility}

Un envelope RPC compatibile non implica un comportamento compatibile del ciclo di vita. Un backend sigillato dichiara i contratti dell'owner richiesti; l'owner dichiara i contratti che implementa. L'attuale contratto `stackControl@1` include l'intento durevole dello stack, i fence di ammissione e la terminazione confermata dei processi. L'arresto dello stack e l'ammissione all'avvio coprono lo stesso prefisso completo dello stack, incluse le applicazioni mantenute con nomi nidificati legacy. Watch e ripristino non possono riavviare una tale applicazione finché il relativo stack padre è protetto da fence.

Il contratto opzionale dell'owner `executionScopes@1` riutilizza questo meccanismo durevole per `{ project, stack, application? }`. Le operazioni private Netron `inspectExecution`, `stopExecution` ed `enableExecution` vincolano l'arresto di un'applicazione alla sua generazione di avvio e alla revisione dello stack padre. Un fence figlio sopravvive al riavvio dell'owner; abilitare il padre non può rimuoverlo. La ripresa del figlio richiede la revisione osservata del relativo intento. Il ripristino degli stack installati rifiuta un figlio protetto separatamente da fence prima di avviare qualsiasi processo. Gli owner precedenti vengono rifiutati prima di qualsiasi modifica allo stato RPC o di ripristino.

Questo contratto è una primitiva dell'owner. L'operazione pubblica denominata `stop` continua a controllare l'esecuzione corrente senza salvare questo fence figlio durevole; non deve essere usata per garantire l'esclusione dopo il ripristino all'avvio. Inoltre, non esiste alcun selettore in Console o CLI per spostare una singola applicazione tra il proprio working tree e una release. L'attivazione richiede una transizione dell'owner, indipendentemente da un aggiornamento del backend. Prima di effettuare il downgrade dell'owner, riconcilia esplicitamente i fence figli: un owner legacy non li comprende.

Il contratto opzionale `stoppedStackReconciliation@1` consente a un avvio locale esplicito dello stack di riconciliare il grafo applicativo completo di uno stack arrestato, sia che la sorgente sia una release selezionata sia che sia la configurazione di sviluppo registrata. L'owner convalida la revisione padre corrente, ogni generazione mantenuta e l'assenza di handle di processi attivi. Revoca i watch dei sorgenti obsoleti e ritira esclusivamente le registrazioni assenti dal grafo selezionato. I log, gli archivi delle release, l'infrastruttura e gli altri stack rimangono intatti. Arresto e riconciliazione condividono un unico confine di esecuzione in corso; un avvio parallelo non può riaprire lo stack.

Il controller consolida la propria selezione di release SQLite esistente dietro il fence durevole di arresto. Una scrittura fallita, una risposta persa o un errore del watcher lasciano lo stack protetto da fence per l'ispezione e un nuovo tentativo o rollback esplicito. L'avvio o la ripresa automatici non ritirano mai le registrazioni mantenute. Questo contratto è opzionale per l'handoff del backend; gli owner precedenti continuano a supportare l'appartenenza invariata allo stack e rifiutano una modifica del grafo prima che il controller cambi la selezione. L'aggiornamento dell'owner stesso richiede comunque una finestra di manutenzione applicativa. Vedi [modificare le applicazioni di uno stack locale](./releases.md#changing-a-local-stacks-applications).

Esegui la **CLI del candidato** con `backend upgrade <sealed-dist> --check` prima di pianificare l'attivazione. Questo comando convalida l'identità e i contratti dell'owner dell'istanza selezionata prima di delegare a un guardian o drenare il backend. Il controllo viene eseguito nuovamente prima di preparare un handoff e il candidato verifica in modo indipendente il proprio owner prima di acquisire il controllo. Un owner precedente privo di dichiarazione delle capacità non può soddisfare un nuovo requisito. Anche una mancata corrispondenza di versione viene rifiutata; un numero di versione maggiore non è considerato automaticamente retrocompatibile.

`backend status --json` espone `execution.ownerCapabilities`. Un campo assente indica che il backend non segnala questi contratti; un oggetto vuoto indica che il relativo owner non ne ha dichiarato alcuno. `handoffSupported: true` descrive il meccanismo di trasferimento, non la compatibilità con ogni backend futuro. Se manca un contratto richiesto, mantieni in esecuzione il backend corrente e prepara una transizione controllata dell'owner con inventario delle applicazioni, budget di readiness e rollback. Non aggirare mai il rifiuto sostituendo i file attivi o modificando una capacità dichiarata.

Il preflight del candidato ha una scadenza di 30 secondi. I fallimenti conservano un codice strutturato `BACKEND_PREFLIGHT_*` con l'hash del runtime, il PID del processo figlio, il tempo trascorso, l'ultima fase di caricamento segnalata, lo stato di uscita e uno stderr limitato. L'output JSON della CLI mantiene gli stessi dettagli di errore trasportati su Netron. Un messaggio di avanzamento del caricamento ha valore puramente diagnostico: l'ammissione richiede comunque una risposta di protocollo riuscita. Un timeout con fase `not-reported` significa che non è stato ricevuto alcun avanzamento valido; non stabilisce una causa specifica né giustifica l'attivazione del candidato.

Un aggiornamento a caldo richiede `backendHandoffReviewProtocol: 1` sul backend attivo e sul relativo guardian. `--check --json` restituisce un'ammissione di sola lettura contenente l'identità del controller, il digest della configurazione effettiva e i tentativi esatti di backup. Può ispezionare un backup noto di propria titolarità mentre il ripristino è `pending`; non pubblica un certificato di readiness, non annulla il lavoro né autorizza la dismissione. Esiti sconosciuti, ripristini e operazioni esterne continuano a bloccare la revisione.

Un comando `backend upgrade` autonomo è un'operazione immediata: ottiene una nuova ammissione in quella stessa invocazione. Un `--check` separato è un'ispezione, non un'approvazione salvata. I piani di fleet e local-sync conservano la propria ammissione revisionata tra una chiamata e l'altra.

L'applicazione dell'ammissione utilizza i controlli di revisione compare-and-set del journal delle operazioni di backup. Un tentativo revisionato già completato viene osservato senza riesecuzione. Un nuovo tentativo o una revisione attiva modificata richiedono un nuovo piano. Dopo il drain, il controller congela il proprio checkpoint e confronta con la revisione il registro, le definizioni effettive, le dichiarazioni risolte dell'infrastruttura e gli ID nativi, l'ambiente di esecuzione, il grant dell'owner e l'inventario delle applicazioni. Il candidato verifica l'infrastruttura nativa rispetto a quello stesso checkpoint congelato prima della dismissione. Una conferma di prepare persa non viene ritentata: ispeziona il ticket originale e il checkpoint prima di continuare.

## Prima transizione {#first-transition}

Esegui `omnitron backend status --json` prima di pianificare un aggiornamento. `mode: coupled` indica che il backend gestisce direttamente i propri worker. Quei fork e thread attivi non possono essere trasferiti a un altro processo padre senza modificarne il ciclo di vita. **La prima transizione richiede un riavvio controllato dell'applicazione.** Il comando di aggiornamento rifiuta un daemon legacy prima di effettuare il drain o arrestare qualsiasi componente.

Durante una finestra di manutenzione approvata, preserva la configurazione attuale, le registrazioni dei progetti, l'inventario in esecuzione e la build precedente. Unisci quanto segue nella configurazione del daemon esistente; non sostituire le relative impostazioni di autenticazione o di accesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

La directory deve appartenere all'utente del daemon, avere i permessi `0700` ed essere sufficientemente corta per i percorsi dei socket Unix (il socket generato più lungo deve rientrare in 100 byte). I checkpoint e i socket usano `0600`. La configurazione deve essere serializzabile; gli hook eseguibili appartengono ai moduli di bootstrap dell'applicazione.

Avvia da un artefatto backend sigillato e verifica la salute dell'applicazione, la readiness, i PID dei processi figli, l'appartenenza al pool e l'integrità del runtime registrato. I worker di bootstrap dell'applicazione utilizzano l'adattatore Omnitron installato e l'istanza Titan della propria applicazione, preservando l'identità DI indipendentemente dall'albero delle dipendenze del backend. Un adattatore incompatibile o mancante viene rifiutato con un errore esplicito.

## Build e sigillatura {#build-and-seal}

Esegui la build e i test in un checkout separato o in una directory di staging. Non ricostruire mai le dipendenze sotto un'applicazione in esecuzione. L'albero dei sorgenti deve essere pulito e il backend deve contenere un file `BUILD.json` valido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Il freezer copia la chiusura delle dipendenze runtime installate e l'eseguibile Node corrente in un nuovo albero di proprietà dell'account dell'istanza, riscrive i collegamenti ai pacchetti all'interno dell'artefatto e registra gli hash dei file in `RUNTIME.json`. Non esegue script di installazione, aggiornamenti di pacchetti né operazioni di rete. Gli argomenti opzionali `package=compiled-package-directory` selezionano pacchetti del workspace compilati esplicitamente; le loro versioni devono corrispondere al grafo installato. Conserva l'artefatto sigillato corrente per il rollback. Se il pacchetto include Console, il suo output completo deve essere presente in `webapp/dist/index.html`; una directory `webapp` parziale viene rifiutata. I pacchetti headless omettono la directory. Includi il frontend prima della sigillatura anziché modificare un artefatto installato.

Usa l'eseguibile Node e la CLI dell'artefatto quando avvii tale release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Installazione permanente e avvio a freddo {#permanent-installation-and-cold-start}

`backend upgrade` installa sia la release candidata sia quella di rollback nello store permanente dell'istanza prima di eseguire il drain del backend. Ciascuna directory è indirizzata dal proprio SHA-256 completo sotto `$OMNITRON_HOME/runtime/releases/`. La copia non sposta né riscrive mai una release in esecuzione. L'eseguibile Node, il backend e la chiusura delle dipendenze copiati vengono riconvalidati prima della pubblicazione e dell'esecuzione; una directory esistente con contenuto diverso viene rifiutata.

Il selettore di avvio viene memorizzato in modo transazionale in `runtime/state.db`, utilizzando lo store di stato del daemon esistente con piena durabilità SQLite. Esso registra la release corrente, la release precedente, la revisione del selettore e una release del launcher bloccata separatamente. Un lease di installazione esclusivo impedisce esecuzioni concorrenti di updater o selettori; il lease di un installer terminato in modo anomalo può essere recuperato. L'avvio a freddo condivide tale lease fino al completamento dell'inizializzazione del daemon, eliminando la race condition tra selezione della versione e file PID.

Dopo il primo aggiornamento riuscito, usa il punto di ingresso stabile:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Per un `OMNITRON_HOME` diverso, il launcher risiede nella directory `runtime/bin` di quell'istanza e mantiene il percorso dell'istanza. Segue la release selezionata e utilizza il Node proprio di quella release. Anche i normali percorsi di avvio detached e in foreground rispettano il selettore. Un artefatto selezionato mancante, modificato o incompatibile genera un errore, mai un fallback implicito a un checkout dei sorgenti.

L'avvio in foreground rilascia il lease di installazione dopo l'inizializzazione mantenendo in esecuzione il processo daemon. Un launcher che inoltra l'esecuzione al runtime selezionato attende quel processo e ne preserva lo stato di uscita. La qualificazione della CLI nativa copre l'avvio detached, l'avvio in foreground installato e l'inoltro da un altro runtime, inclusi lo shutdown RPC e un'invocazione ripetuta contro un daemon già in esecuzione.

Per preparare un'installazione mentre il backend e l'execution owner sono arrestati:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` si limita a copiare e verificare. `select` rifiuta un backend o un owner in esecuzione, un'attivazione incompiuta e una transizione di migrazione incompatibile. Usa `upgrade` per un'installazione residente in esecuzione. La selezione di una release non riesegue un vecchio checkpoint di handoff: un normale avvio a freddo legge il registro dei progetti e la configurazione correnti. Un owner attivo con applicazioni esistenti richiede comunque un ripristino convalidato anziché una riconciliazione all'avvio.

L'intento di attivazione diventa durevole prima del ritiro; il selettore effettua il commit solo dopo i controlli di readiness pubblica e di identità delle applicazioni. Se il coordinator termina o la pubblicazione fallisce, l'attivazione incompiuta blocca l'avvio a freddo. `backend recover` può verificare e confermare un successore già pronto senza avviare un secondo controller; altrimenti ripristina il rollback verificato dopo aver dimostrato che il backend è assente e che l'inventario dell'owner è invariato. La diagnostica amministrativa e il ripristino restano accessibili tramite il launcher stabile durante questo stato. Dopo un'attivazione riuscita, la release di gestione verificata diventa il bootstrap di ripristino; una release candidata fallita non può sostituirla. Un successivo rollback legacy conserva tale release di gestione idonea.

`execution/active-backend.json` rimane una ricevuta diagnostica. Il database di installazione funge da selettore di avvio. Non è prevista alcuna eliminazione automatica delle release: conserva le release selezionata, di rollback e del launcher, nonché ogni artefatto ancora utilizzato da un owner o da un'applicazione. In particolare, l'installazione di un backend permanente non ricolloca un owner già in esecuzione rispetto al suo artefatto originale.

## Sostituzione del backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` convalida sia l'artefatto candidato sia quello di rollback senza eseguire il drain delle richieste. L'attivazione ripete la convalida prima del ritiro. I file di migrazione del database modificati vengono rifiutati per impostazione predefinita. Un'espansione compatibile dello schema master richiede il piano separato ed esatto descritto di seguito. Una sostituzione ispeziona inoltre il journal delle migrazioni esistente tramite il runner Kysera condiviso di Omnitron prima di aprire l'ingresso pubblico. Migrazioni in sospeso, modificate o sconosciute e non approvate negano la readiness; questo controllo non crea mai cronologia né applica migrazioni. I record legacy privi di checksum restano esplicitamente non verificati da `omnitron migrate verify --daemon`. L'applicazione separata di una migrazione non aggira il controllo di compatibilità dell'artefatto.

La sostituzione procede attraverso questi passaggi:

1. Rifiutare sessioni SSH attive, trasferimenti di file, pipeline e build di release. Eseguire il drain delle chiamate RPC ammesse, delle operazioni sulle proprietà, dei task Netron e della riconciliazione dell'infrastruttura fino alle relative risposte.
2. Verificare e installare gli artefatti candidato e di rollback; convalidare l'identità e le specifiche dei container nativi. Acquisire la proprietà dei progetti, il retry backoff, la configurazione di monitoraggio e le identità delle applicazioni in un checkpoint privato.
3. Mettere in pausa il polling delle metriche e la valutazione degli alert. Completare la raccolta di eventuali campioni dei processi figli già richiesti e rendere persistente il batch accettato. Attendere il completamento del lavoro sugli alert già in corso. Una volta completati questi passaggi, registrare il nuovo grant del controller prima di consentirne la prima mutazione. L'owner verifica l'epoca su scritture e conferme.
4. Ritirare soltanto i servizi del backend. L'owner continua a eseguire le applicazioni e a raccogliere i log.
5. Avviare il candidato e adottare l'infrastruttura esistente. Aprire l'RPC pubblico e riprendere il polling delle metriche non appena il candidato è pronto.
6. Verificare la readiness pubblica, l'identità dell'owner, l'epoca, i PID delle applicazioni, gli orari di avvio e i conteggi dei riavvii. Solo allora completare il ritiro.

**Se l'handoff scade prima del ritiro.** Il backend in servizio riprende il polling.
Controlla `omnitron --json backend installation` per verificare un'attivazione incompiuta e
`omnitron --json status` per le generazioni dell'owner e delle applicazioni.
`omnitron --json metrics` mostra l'ultima scrittura confermata, i campioni in coda e
il conteggio scartato in questo processo.

Un backend in servizio compilato a partire da `0f4b697b` o da un suo discendente segnala cosa stava
attendendo allo scadere del timeout di 30 secondi. Ad esempio, `child metric sampling` identifica un
pull in sospeso, `metric storage flush` identifica la persistenza e
`writing the firing delivery receipt` identifica una scrittura su database dopo l'invio di un
alert. `pendingSamples` e `writing` mostrano la coda delle metriche in quell'istante.
La persistenza delle metriche può terminare mentre una notifica è ancora in corso di consegna.
Le build più vecchie segnalavano un unico timeout delle metriche per tutte queste attese.

Un pool può sostituire un worker dopo l'handoff in base alla propria normale policy di riciclo. Confronta innanzitutto l'inventario acquisito al momento del trasferimento. Per una successiva variazione del PID, abbina l'ID del worker nel log dell'owner al relativo motivo di riciclo (ad esempio, `max_lifetime`) e al suo codice di uscita.

Un candidato fallito viene arrestato e l'artefatto precedente viene avviato sotto una nuova epoca. Il rollback non riutilizza un vecchio grant. L'impossibilità di dimostrare la conservazione dell'identità o dell'inventario interrompe il ripristino automatico anziché indovinare quali processi terminare o rilanciare.

Un servizio fallito prima di creare un container può trasferire il proprio stato di errore quando l'ispezione nativa di Docker conferma l'assenza del container. Il checkpoint associa tale assenza separatamente dal servizio desiderato e dal relativo errore; il candidato la verifica nuovamente e preserva il fallimento. Un daemon Docker non disponibile non costituisce prova di assenza. Un container precedentemente osservato ma mancante, un'identità o specifica di container modificata oppure un checkpoint legacy privo di questa evidenza continuano a rifiutare il trasferimento. L'handoff non ripara l'infrastruttura né rende sano un servizio in errore.

### Verifica di una ricevuta di mount precedente {#historical-mounts}

Alcuni backend più vecchi registravano i mount nell'ordine restituito da Docker.
Durante l'handoff il candidato verifica una volta ciascun container mantenuto. Se il
confronto canonico differisce, il candidato può confrontare la ricevuta
precedente completa rispetto alle stesse osservazioni nel loro ordine originale.
Non può mescolare formati di confronto tra servizi né tentare ordinamenti alternativi.

Dopo una corrispondenza il monitor utilizza confronti canonici. Conserva l'approvazione
originale per il ripristino e ricontrolla le risorse al ritorno. Se un'evidenza
richiesta manca, l'handoff si arresta. Un file gateway modificato richiede un separato
[aggiornamento della configurazione revisionato](./releases.md#prepare-gateway). Un container
in esecuzione da solo non può dimostrare quale configurazione abbiano caricato i suoi worker.

## Ripristino dopo un crash del backend {#recovery-after-a-backend-crash}

Un backend residente sigillato mantiene un journal di ripristino privato accanto al socket dell'owner, in `execution/recovery.db`. Riutilizza lo store SQLite del demone con `synchronous=FULL`. Prima di modificare i registri dell'ownership, invalida in modo durevole il certificato precedente; una scrittura non riuscita rifiuta la mutazione. L'ultimo snapshot rimane disponibile privatamente per la diagnosi, ma non viene mai accettato come certificato di ripristino corrente.

Ogni cinque secondi, un backend in quiete legge il proprio owner, il registro dei progetti e i registri dell'infrastruttura senza drenare l'ingress, effettuare il provisioning di container o mettere in pausa le applicazioni. Pubblica solo una generazione stabile priva di mutazioni di esecuzione o operazioni sul ciclo di vita incomplete. Sessioni SSH attive, trasferimenti, pipeline e build impediscono la certificazione. Gli snapshot invariati non vengono riscritti. `execution.recovery` segnala `pending`, `ready` o `unavailable` con il relativo motivo; un'operazione in sospeso non costituisce un problema di integrità dell'applicazione.

Esegui `omnitron backend recover` senza un checkpoint per ripristinare un backend andato in crash a partire dal suo certificato corrente. Il comando rifiuta un controller attivo, un'attivazione incompleta, un artefatto selezionato non verificato o diverso, un registro dei progetti modificato esternamente, un grant owner/controller modificato o qualsiasi differenza nell'inventario delle applicazioni registrato. L'adozione dell'infrastruttura verifica le specifiche effettive dei container prima della disponibilità pubblica. Il ripristino ottiene un nuovo grant con fencing e utilizza lo stesso percorso di sostituzione convalidato di un aggiornamento pianificato; non riesegue mai l'avvio delle applicazioni né le migrazioni.

Un crash durante una mutazione può lasciare il ripristino non certificato. Anche una modifica nell'inventario dei processi, incluso il riavvio di un'applicazione successivo al certificato, richiede una riconciliazione anziché un'adozione automatica. Usa il motivo segnalato e il journal privato per indagare; non arrestare un owner attivo per far passare il controllo. Se il ripristino stesso viene interrotto dopo aver preparato il proprio grant, l'installazione runtime registra il checkpoint di handoff esplicito per `omnitron backend recover /absolute/private/handoff-ID.json`.

Il journal non installa di per sé un supervisore del sistema operativo né garantisce il ripristino in caso di guasto dell'owner o dell'host. La modalità non gestita richiede comunque che un operatore o un controller esterno invochi il ripristino dopo aver verificato che il backend sia terminato.

## Supervisione indipendente del sistema operativo {#independent-os-supervision}

Con `executionHost.enabled`, `omnitron service install --prepare` scrive un piano verificabile in `runtime/supervision-plan` senza arrestare i processi né caricare i servizi del sistema operativo. Il piano contiene la configurazione privata del runtime ed entrambe le definizioni di servizio. Per un backend attivo, la preparazione richiede il suo certificato di ripristino corrente e acquisisce l'ambiente da quel processo. Attende fino a 15 secondi un certificato in sospeso, rilasciando il lease di installazione tra un tentativo e l'altro affinché il publisher possa avanzare. Ogni tentativo ripete i controlli di ammissione; il certificato deve corrispondere sia al PID corrente del backend sia al runtime selezionato. Un'attesa scaduta segnala il rifiuto concreto e non pubblica alcun piano parziale. Questa attesa non arresta mai i processi né aggira la validazione del ripristino. L'installazione conserva l'ambiente preparato attraverso la pausa invece di sostituirlo con i valori della shell che esegue l'installazione. Un owner attivo non gestito non può cambiare in loco la titolarità del servizio di sistema operativo: completa un arresto iniziale controllato prima di `omnitron service install`. L'installazione rifiuta un backend o un owner in esecuzione invece di arrestarli implicitamente.

Il piano predefinito vincola entrambi i ruoli al runtime selezionato. Per preparare un
owner installato diverso, usa `omnitron service install --prepare --owner-runtime <sha256>`.
Il verificatore ordinario degli artefatti ne controlla i byte sigillati, la compatibilità nativa e le
capacità di esecuzione rispetto al backend selezionato. Il piano registra entrambi gli hash
e genera ciascun ruolo dal proprio eseguibile; l'installazione richiede gli stessi hash per l'owner
e per il backend selezionato, nonché lo stesso ambito di servizio. Ciò consente una combinazione
di ripristino esplicitamente qualificata senza modificare i file di servizio generati. Non stabilisce la compatibilità
dell'applicazione o dello schema dei dati: qualifica questi aspetti separatamente, incluse eventuali limitazioni del monitoraggio dei sorgenti.

Dopo aver arrestato l'istanza, ripeti `omnitron service install --prepare` per
verificare un owner installato diverso o un backend appena selezionato. La preparazione valida
la struttura del piano salvato, l'istanza, la directory di esecuzione, l'ambito di servizio e le identità
native dei ruoli. Copia esattamente l'ambiente privato salvato, inclusi i suoi
segreti, anche quando la shell di preparazione non dispone delle variabili corrispondenti. Un record
salvato non valido viene rifiutato; la preparazione non lo sostituisce con i valori predefiniti della shell.
Esamina il nuovo piano prima dell'installazione. L'installazione continua a rifiutare le selezioni modificate
di owner o backend finché una preparazione esplicita non abbia registrato tali associazioni.

La preparazione e l'installazione condividono il lock delle operazioni del runtime. L'installazione richiede
inoltre che i job launchd siano scaricati, oppure che le unit systemd siano inattive senza alcun job
in coda, e ricontrolla le evidenze dei processi prima di scrivere i file attivi. Risultati sconosciuti delle query
al sistema operativo rifiutano l'installazione. Per una finestra pianificata sull'owner, richiedi prima un
certificato di ripristino pronto, un guardian pronto senza operazioni in sospeso e una selezione del
runtime consolidata; un certificato può diventare pronto prima che un passaggio di consegne sia terminato.

Per una finestra di manutenzione dell'owner, verifica e arresta ciascuno stack applicativo con
`stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi esegui la
stessa modalità con il relativo digest di verifica. In questo modo si mantengono database, cache, altri container
dello stack, titolarità e release selezionate, disabilitando in modo duraturo la ripresa dell'applicazione
e bloccando gli avvii di watcher e ripristino. Conferma l'uscita dei processi e ogni
ricevuta per singolo nodo prima di arrestare i servizi nativi dell'owner. Non sostituire questa operazione con
un arresto completo dello stack quando il piano richiede che l'infrastruttura resti disponibile.
I soli container mantenuti non dimostrano la sicurezza del ripristino dell'applicazione o dello schema dei dati;
qualifica separatamente le release esatte e il ripristino di dominio. Dopo aver verificato il nuovo owner,
avvia esplicitamente le release verificate e controllane lo stato di salute. Un riavvio del backend
o dell'owner non deve annullare silenziosamente l'arresto di manutenzione.

L'owner viene eseguito in `dev.omnitron.owner` su macOS o `omnitron-owner.service` su Linux. Il servizio demone esistente esegue un guardian, che detiene tutte le generazioni del backend. Utilizza le stesse funzioni di sostituzione e ripristino certificato della CLI. Gli aggiornamenti e il ripristino da CLI delegano tramite il suo socket Unix privato, in modo che un successore avviato da shell non possa sfuggire alla supervisione del sistema operativo. L'identità di controllo privata del backend selezionato determina la home della sua istanza prima della ricerca del supervisore; un socket pubblico personalizzato non viene mai reindirizzato all'istanza predefinita della shell invocante. Il ripristino ottiene l'istanza dal checkpoint validato o dal journal certificato e ne controlla la directory di esecuzione. Un guardian rifiuta l'aggiornamento o il ripristino di un'altra istanza. Nessun endpoint HTTP pubblico espone questo socket.

Un'ispezione periodica dello stato di salute del guardian non rappresenta un'operazione dell'operatore. Un comando può prenotare l'ammissione mentre tale ispezione in sola lettura termina, per al massimo dieci secondi. Un secondo comando, un ripristino attivo o uno spegnimento vengono rifiutati. L'ammissione ripete i controlli di isolamento prima di avviare il lavoro. Un comando scaduto per timeout non viene mai eseguito successivamente e `operationPending` include il comando prenotato. La correzione risiede nel guardian: sostituire solo il backend non può aggiornare il comportamento di ammissione di un guardian precedente.

Prima di accettare l'owner gestito, il backend verifica i PID principali nativi di launchd/systemd, il proprio processo padre guardian e, su Linux, cgroup separati per owner e backend. I soli flag di configurazione o d'ambiente non possono stabilire l'isolamento. I punti di ingresso del servizio verificano il proprio artefatto vincolato prima di importare il runtime. I candidati backend restano nel gruppo di processi del guardian; l'owner e i processi applicativi restano nel proprio servizio separato.

Se un backend termina in modo anomalo, il guardian lo ripristina solo da un checkpoint certificato o da un'attivazione interrotta registrata. Se il guardian termina, il sistema operativo lo riavvia e si applicano gli stessi controlli di titolarità. I tentativi di ripristino utilizzano un backoff limitato e conservano la motivazione quando lo stato non può essere dimostrato. `omnitron service status` legge la diagnostica del guardian anche mentre il backend non è disponibile; i file privati `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` forniscono le evidenze sottostanti. Un backend attivo non verificato non viene mai duplicato né terminato automaticamente.

Il servizio owner intenzionalmente non si riavvia dopo un crash sullo stesso avvio dell'host. Alcune applicazioni classiche utilizzano gruppi di processi separati, quindi un nuovo owner non può dare per scontato che tutti i processi del predecessore siano scomparsi. Una ricevuta durevole distingue tra spegnimento pulito, un nuovo avvio dell'host e titolarità incerta. Riconcilia i processi superstiti prima del ripristino dell'owner; modificare la sola ricevuta non costituisce una riconciliazione. Il normale comando `omnitron down` arresta sia i servizi sia le applicazioni, e `omnitron up` li avvia di nuovo. I riavvii del sistema operativo limitati al backend mantengono le applicazioni quando è disponibile un checkpoint certificato.

Per l'ambito di sistema, esegui la preparazione come account non root titolare dell'istanza con `omnitron service install --scope system --prepare`, quindi chiedi a un amministratore di installare i file delle unit verificati nei percorsi segnalati. Le unit di sistema indicano esplicitamente tale account. Non preparare il runtime dell'applicazione come root né copiare segreti nelle direttive d'ambiente delle unit. Il record privato di supervisione conserva i valori richiesti dell'ambiente di runtime; le definizioni delle unit riportano solo il percorso dell'istanza.

### Migrazione di un nodo Linux esistente {#migrating-an-existing-linux-node}

Un demone accoppiato detiene i propri processi applicativi. La sua prima transizione verso servizi di sistema indipendenti richiede un riavvio controllato delle applicazioni. Le successive sostituzioni del **backend** mantengono l'owner, i PID applicativi e i binding delle dipendenze di runtime. La sostituzione dell'owner stesso richiede comunque una finestra di manutenzione.

Prepara una copia sigillata utilizzando l'eseguibile Node e le dipendenze installate di quel nodo. Prima di arrestare qualsiasi componente, valida i relativi lettori di bootstrap delle applicazioni, lo stato di salute operativo, i permessi del socket privato, l'identità nativa del supervisore e l'ambiente salvato. Salva la vecchia configurazione, le definizioni delle unit, le registrazioni dei progetti e i backup SQLite online; prepara le nuove unit di owner/backend e una procedura concreta di rollback accanto all'installazione in esecuzione.

La sostituzione dell'owner richiede anche controlli di ripristino a freddo delle applicazioni in entrambe le
direzioni. Esegui la normale ammissione delle release rispetto alle registrazioni di progetto effettive,
agli input di configurazione e agli archivi selezionati sia per la release candidata sia per quella di
rollback. L'handle di avvio conservato di un'applicazione in esecuzione non dimostra che un
nuovo owner possa caricarne la release dopo la modifica di tali input. I soli controlli riusciti di passaggio
di consegne del backend non qualificano tale ripristino. Risolvi le divergenze nelle dichiarazioni
prima della finestra; non aggirare la verifica dei digest durante il ripristino.

I processi figli di bootstrap e i pool utilizzano il `cwd` dichiarato dell'applicazione, ripiegando
sulla relativa directory di progetto. I file persistenti vanno collocati lì oppure in una directory dati
esplicitamente configurata, mai nel runtime sigillato dell'owner. Valida questo
confine con processi figli reali; un hash invariato del pacchetto non giustifica
scritture impreviste in un albero di runtime installato.

Preserva l'account dell'istanza esistente, la relativa home e i binding delle dipendenze delle applicazioni. Cambiare un'installazione legacy di proprietà di root verso un altro account è una migrazione separata: può influire sui file delle applicazioni, sulle credenziali e sull'accesso ai container. Il flusso automatico `service install --prepare` continua a richiedere un account non root per le nuove installazioni di sistema. Una migrazione verificata da un amministratore di un'istanza esistente di proprietà di root deve conservare esplicitamente tale identità e i percorsi di controllo privati; non autorizza un secondo demone né socket condivisi.

Durante la finestra approvata, disabilita il monitoraggio dei file, arresta le applicazioni in modo controllato, verifica che i relativi processi siano terminati e poi dismetti il vecchio demone. Abilita l'esecuzione residente, seleziona il runtime sigillato e installa i due servizi supervisionati in modo indipendente. Avvia l'owner prima del backend. Conferma l'inventario originale delle applicazioni, lo stato di salute operativo, il certificato di ripristino pronto, i cgroup nativi separati e la consegna durevole dei log prima di procedere con un altro nodo.

Pianifica separatamente l'avvio del processo e la prontezza di dominio. Un elaboratore di flussi può risultare
online mentre sta ricostruendo una finestra di osservazione completa; una connessione sana
o un PID in esecuzione non costituisce la prova che i suoi output siano utilizzabili. Imposta il budget di
accettazione in base ai requisiti reali dei dati del carico di lavoro, alla latenza di avvio e alla cadenza di
campionamento. Ad esempio, una finestra di input di cinque minuti può richiedere un ulteriore minuto intero
al confine. Un timeout generico di quattro minuti sullo stato di salute forzerebbe un rollback
inutile e creerebbe un secondo vuoto in quell'input.

Registra l'ultimo controllo in sospeso, la sua motivazione e il tempo di attesa trascorso. Una connessione
riuscita successiva sostituisce un precedente errore di socket nella diagnosi; non segnalare
quell'errore obsoleto quando il vero blocco è lo stato di salute di dominio. Preserva il
risultato originale dello stato di salute e trattieni gli output dipendenti finché non viene superato. Non
fabbricare mai una completezza fittizia, non riprodurre una previsione mancata né riavviare ripetutamente un
collector sano per azzerare un avviso sulla finestra dati. Includi gli stessi requisiti di prontezza
nella verifica del rollback. Se il ripristino del runtime è riuscito ma la prontezza dei dati
è in sospeso, segnala tali stati separatamente e verifica il ripristino prima di chiudere il
registro di manutenzione.

Il rollback ripristina la titolarità del servizio, la configurazione e il runtime conservato. Deve prima dimostrare che il nuovo owner e i relativi processi applicativi si siano arrestati. Conserva i log scritti di recente, le conferme di replica e i dati delle applicazioni: non ripristinare sopra di essi uno snapshot SQLite precedente alla transizione. Conserva il runtime e i journal di esecuzione della transizione fallita a fini diagnostici.

Il deployment remoto delle applicazioni riconosce un backend gestito sigillato e consolidato tramite il relativo runtime selezionato, il processo padre guardian nativo e i cgroup separati di owner e backend. Una selezione obsoleta o un processo non corrispondente viene rifiutato. Il flusso accoppiato `fleet upgrade` rifiuta un nodo supervisionato in modo indipendente prima di arrestare o riassegnare qualsiasi applicazione. Usa `fleet rollout` per i backend gestiti remoti registrati e `backend upgrade <sealed-runtime>/packages/0/dist` per il supervisore locale. Mantieni i bundle del framework ancora referenziati dalle applicazioni.

## Metadati di checksum sulle migrazioni esistenti {#checksum-metadata-on-existing-migrations}

L'aggiunta di un checksum dichiarato a una migrazione procedurale esistente non modifica la relativa operazione sullo schema. Il controllo di compatibilità condiviso utilizzato dalla selezione a freddo e dalla sostituzione del backend ammette questa modifica solo quando tutti i file e le cartelle di migrazione sono invariati e la sintassi eseguibile del registro è identica dopo aver rimosso tali proprietà letterali di checksum. Nomi, ordine, binding `up`/`down` importati e riferimenti alle migrazioni SQL devono rimanere invariati. Voci dinamiche, corpi modificati, hook, istruzioni aggiuntive e la sostituzione di un checksum già dichiarato vengono rifiutati. L'ispezione analizza i registri senza importarli né eseguire il codice di migrazione.

Un guardian precedente confronta ancora l'intero registro byte per byte. La CLI candidata spiega questa limitazione prima di effettuare qualsiasi drain. Utilizza la [transizione esistente del guardian](#updating-the-guardian) per installare un guardian con `migrationChecksumMetadata: 1`, mantenendo il backend selezionato, il proprietario dell'esecuzione e i processi dell'applicazione. Ripeti quindi `backend upgrade --check` e la transizione revisionata del backend. Ciò non richiede una sostituzione del proprietario; le altre modifiche alle capacità del proprietario restano un'operazione di manutenzione separata.

Nessuna riga della cronologia delle migrazioni viene riscritta o adottata da questo controllo di compatibilità. I checksum storici nulli restano sconosciuti, inclusi i rispettivi tempi di esecuzione originali. Il rollback a un registro precedente può rimuovere le dichiarazioni di checksum, ma non rimuove mai i checksum registrati dal database. Quel runtime precedente potrebbe non essere in grado di verificare tali dichiarazioni; non deve essere segnalato come nuova prova di integrità. Le modifiche a SQL o allo schema richiedono comunque il piano di schema separato descritto di seguito.

## Espansione compatibile dello schema {#compatible-schema-expansion}

Le modifiche allo schema e la sostituzione del backend sono operazioni separate. `omnitron backend schema prepare` legge il database del master in esecuzione e salva un piano privato; `omnitron backend schema apply` applica o riprende quel piano sotto lo stesso advisory lock di Kysera delle normali migrazioni di Omnitron.

Se il launcher attivo è precedente a questi comandi, invoca direttamente il candidato verificato: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. La sola installazione di un artefatto non lo seleziona né aggiorna il launcher in esecuzione. Dopo un'attivazione riuscita del backend, il launcher stabile utilizza la release selezionata.

Prima della preparazione, attiva un bridge di compatibilità che supporti il protocollo di espansione dello schema 1 mantenendo il registro delle migrazioni esistente. Per i servizi indipendenti, aggiorna il guardian a una release che comprenda i piani di schema. Entrambi i passaggi preservano il proprietario dell'esecuzione e i processi dell'applicazione. Un backend legacy privo del protocollo di compatibilità viene rifiutato.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La preparazione installa il candidato sigillato senza selezionarlo né eseguirlo come backend. A partire da Omnitron 0.4.13, utilizza la stessa verifica aggiornata della titolarità impiegata nel passaggio di consegne del backend: un backup noto di proprietà locale può proseguire mentre il database viene ispezionato. Questa verifica non annulla il backup né certifica il ripristino. L'applicazione dello schema richiede comunque un certificato di ripristino inattivo corrente; nessuna istruzione DDL è autorizzata dalla sola preparazione. Il piano identifica entrambi gli hash completi dei runtime, l'istanza, il database PostgreSQL effettivo e l'identità dello schema, i corpi di migrazione invariati, il registro ordinato, i nuovi checksum esatti, la cronologia corrente e il proprietario mantenuto. Non contiene alcuna password del database. Sono ammesse solo le migrazioni dichiarate esplicitamente come espansioni retrocompatibili nella policy revisionata del candidato. Un nuovo nome di file da solo non è sufficiente. La policy pubblicata per 0.4.13 copre gli esiti delle ricevute di replica, la cronologia delle metriche, i lease del cluster e i record di ammissione della pipeline nullable. Ciascun candidato dichiara le proprie espansioni supportate in `schema-expansion-policy.ts`. Un rollback del runtime mantiene le colonne additive e i relativi dati. Non deve eseguire una migrazione down distruttiva per cancellare richieste revisionate o la cronologia dei ripristini. Qualifica il runtime di rollback mantenuto rispetto allo schema espanso e alla relativa proiezione DTO pubblica.

L'applicazione verifica nuovamente l'istanza attiva e la selezione. Pubblica in modo durevole la ricevuta esatta di compatibilità **prima** di eseguire il DDL, quindi ricontrolla la cronologia sulla connessione bloccata di Kysera. L'acquisizione dei lock del database è limitata a cinque secondi per lock e le singole istruzioni a sessanta secondi; un database bloccato produce un errore, non un'attesa illimitata sullo schema. Un'interruzione del coordinatore può lasciare un piano approvato: esegui di nuovo lo stesso comando `apply`. Le aggiunte già sottoposte a commit vengono riconosciute tramite i relativi checksum registrati e non vengono rieseguite. Modifiche non correlate alla cronologia, divergenze, definizioni mancanti o un database diverso arrestano l'operazione.

Il journal del demone ora memorizza i nuovi checksum dei contenuti tramite la colonna checksum nullable di Kysera. I nomi esistenti, i timestamp e i checksum legacy sconosciuti restano invariati; questo non attesta retroattivamente il sorgente precedente. L'ispezione in sola lettura non crea mai la colonna. Durante la configurazione delle migrazioni, Kysera la aggiunge mantenendo il lock esistente. Il journal distribuito e l'identità del lock vengono conservati.

Un runtime di compatibilità accetta una cronologia di migrazione futura solo quando una ricevuta privata corrisponde al proprio artefatto immutabile, ai corpi di migrazione originali, all'identità del database e a ogni checksum futuro osservato. Ciò supporta anche un riavvio a freddo dopo che una migrazione è stata sottoposta a commit ma il coordinatore termina prima di contrassegnare il piano come completato. Le righe future sconosciute o prive di checksum vengono rifiutate. Un runtime di compatibilità non può eseguire il rollback di migrazioni di cui non è proprietario.

Nelle build contenenti `d52ccdde`, l'avviso **Linux storage degraded** aggiunge la migrazione PostgreSQL `018_host_storage_alert` sul master e la migrazione `002_host_storage_alert` sui nodi SQLite. Prima dell'espansione, esegui un backend compatibile in grado di distinguere gli avvisi generati localmente dagli eventi ricevuti da un nodo autenticato. Omnitron verifica il writer mantenuto e il corpo esatto della migrazione. Un evento precedente la cui origine non può essere stabilita rimane nella cronologia come non verificato. Il master associa il nuovo schema a entrambi i runtime sigillati nella propria ricevuta locale. Un nodo SQLite applica la propria migrazione all'avvio e può tornare a quel backend compatibile mantenendo intatta la propria cronologia locale.
[Diagnostica dello storage host](./diagnostics.md#host-storage-health)

Per tornare al bridge mantenuto, utilizza `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Lo schema rimane espanso. Sia l'aggiornamento sia il rollback riconvalidano il piano applicato e il database; `--schema-plan` non è un override generico di compatibilità. Conserva il relativo piano, la ricevuta, l'indice delle ricevute ed entrambe le release sigillate finché il rollback rimane necessario.

A partire da Omnitron 0.4.13, un'istanza gestita arrestata può selezionare un runtime installato utilizzando la stessa evidenza applicata:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Il database viene ispezionato attraverso l'ambiente gestito privato. Il binario di rollback originale rimane bloccato; un candidato corretto deve mantenere l'intero albero delle migrazioni master e nodo del target. L'approvazione pubblicata, l'identità del database, l'ordine del registro, i checksum e la cronologia vengono riconvalidati. L'ispezione utilizza sessioni PostgreSQL in sola lettura. Non è implicito alcun DDL né alcuna nuova approvazione. Restano applicabili il normale requisito di servizio arrestato e la verifica dell'infrastruttura. Altri formati persistenti, come un backup sconosciuto revisionato, possono vietare indipendentemente un backend precedente anche quando il relativo schema SQL è compatibile.

Dopo un rollback a livello applicativo, lo schema additivo potrebbe essere già stato sottoposto a commit. Per un candidato corretto con **definizioni di migrazione identiche**, prepara una nuova associazione dal piano applicato mantenuto:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La preparazione verifica i runtime sigillati originali, l'identità del database, l'ordine del registro, i corpi delle migrazioni, i checksum e l'intera cronologia di esecuzione. Mantiene la baseline originale; i checksum legacy sconosciuti restano sconosciuti. L'applicazione della nuova associazione acquisisce lo stesso lock di migrazione e non esegue alcun DDL quando l'espansione revisionata è già completa. Un piano non completato deve essere prima ripreso; una nuova migrazione, una cronologia modificata o un runtime di rollback estraneo vengono rifiutati. Il piano originale e la ricevuta restano disponibili per audit e rollback.

Questo flusso di lavoro copre attualmente le espansioni PostgreSQL del master. Le transizioni SQLite dei nodi locali, le modifiche distruttive dello schema, i cambi di ordine e le modifiche ai corpi di migrazione distribuiti richiedono un rollout separato. Nessun endpoint pubblico della Console può eseguire piani di schema o artefatti locali.

## Aggiornamento del guardian {#updating-the-guardian}

`omnitron backend guardian` gestisce il guardian in modo indipendente dalla selezione del backend e dall'execution owner. Per i servizi utente supportati e i servizi di sistema Linux qualificati di proprietà di root, `omnitron backend guardian prepare` salva un piano e `omnitron backend guardian apply` lo applica o lo riprende:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passare a `guardian prepare` la radice del runtime sigillato, non la sua sottodirectory `packages/0/dist`. Tale directory compilata costituisce l'input per `backend upgrade`; l'installer del guardian risolve i propri file dal manifest del runtime. Quando queste release differiscono, il rollback revisionato utilizza l'artefatto registrato per ciascun ruolo.

Utilizzare un runtime di gestione che fornisca `--check`. Legge il piano preparato e ricontrolla il backend selezionato, l'owner, l'inventario, le operazioni in sospeso, la unit nativa e il limite di arresto Linux senza avviare la transizione. Verificare `phase: prepared` e `checked: true` prima dell'approvazione. Un piano completato restituisce la ricevuta precedente con `checked: false`, che non rappresenta una nuova verifica di idoneità. L'operazione di apply esegue nuovamente i controlli sotto il lease di installazione.

Dopo aver esaminato le evidenze correnti, applicare lo stesso piano separatamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se il launcher installato è precedente a questi comandi, invocare direttamente l'eseguibile `node` del candidato e `packages/0/dist/cli/omnitron.js`. La preparazione verifica e installa il runtime di gestione sigillato, registra il file della unit caricata e le identità correnti dell'owner e delle applicazioni, e salva un piano privato. Non arresta i servizi. Il record contiene la configurazione di supervisione originale e la unit per il ripristino; non pubblicarne il contenuto.

Il backend attivo fornisce il percorso del proprio socket pubblico tramite il proprio servizio di controllo privato autenticato. La lettura di questa configurazione non richiede un certificato di ripristino. Con `backupHandoffProtocol: 1`, il piano registra anche gli esatti tentativi di backup di proprietà locale che la transizione può annullare. La preparazione e `--check` si limitano a ispezionare queste operazioni. I ripristini, gli esiti sconosciuti e le operazioni prive di proprietà locale confermata restano bloccanti.

L'operazione di apply passa i riferimenti revisionati al normale passaggio di consegne del backend. Un tentativo già terminato viene osservato senza replay; un tentativo attivo nuovo o modificato richiede un nuovo piano. Dopo aver drenato i backup approvati, il backend ottiene il proprio checkpoint rigoroso e registra un intento di attivazione. Solo a quel punto Omnitron arresta il job nativo del sistema operativo del guardian, ne sostituisce la unit e la configurazione privata e avvia il nuovo guardian. La release esistente del backend viene ripristinata con una nuova epoca del controller. L'owner e i processi delle applicazioni rimangono nel proprio job separato. Le richieste della CLI e della Console restano in pausa mentre il controllo del backend viene ripristinato.

Se la risposta della preparazione va persa, il piano rimane in stato `preparing`. La prosecuzione dello stesso piano deve osservare il ticket del controller originale; non ripete mai una preparazione priva di conferma né deduce il successo da una risposta mancante.

Un pool può riciclare un worker mentre un piano è in attesa di revisione. Se il controllo in sola lettura rifiuta un inventario modificato prima del ritiro, preparare un nuovo piano ed esaminare le nuove evidenze di PID e inventario. Conservare la vecchia ricevuta. Una modifica successiva all'avvio della transizione richiede l'ispezione della fase e del checkpoint originali.

Il piano è riprendibile: eseguire lo stesso comando `apply` dopo un'interruzione del coordinatore. Rifiuta unit modificate, un owner diverso, un inventario delle applicazioni modificato o un'attivazione in conflitto. Un piano completato restituisce la ricevuta originale senza avviare un altro processo; usare `omnitron backend status` per verificare lo stato corrente. Per tornare a un guardian precedente, preparare un nuovo piano per il suo runtime sigillato conservato. Non viene eseguita alcuna migrazione del database e i controlli di compatibilità del candidato backend restano in vigore.

La sostituzione del guardian supporta i servizi utente launchd/systemd e i servizi di sistema Linux di proprietà di root dotati di una unit caricata e arrestabile in modo indipendente. Per l'ambito di sistema, la preparazione verifica la unit installata, il relativo eseguibile, la propagazione dell'arresto, gli hook e i drop-in. L'apply ricontrolla queste proprietà e preserva l'account, l'ambiente e la directory di lavoro della unit. Preparare e revisionare un piano del guardian separato per le installazioni precedenti al passaggio di consegne recintato della flotta. L'aggiornamento del runtime dell'execution owner richiede comunque una finestra di manutenzione delle applicazioni.

Su Linux, il cgroup completo del guardian deve contenere esclusivamente il guardian e il backend registrati, senza discendenti occupati. Un rifiuto segnala il gruppo relativo e i PID attesi/osservati separatamente rispetto a uno stato del gruppo congelato o ambiguo. Un'ispezione sullo stato di salute può avviare brevemente un altro processo nel gruppo radice. Durante la preparazione, Omnitron può attendere fino a 1,5 secondi tra un'ispezione completa e l'altra quando entrambi i processi originali sono presenti. Verifica i medesimi tempi di vita dei processi e accetta il piano solo dopo che il processo aggiuntivo è uscito. Se il rifiuto persiste, ispezionare i PID segnalati. Un processo mancante, un discendente occupato o uno stato ambiguo del gruppo fanno fallire l'ispezione. La revisione e l'apply controllano immediatamente l'ambito corrente, incluso il controllo prima di arrestare la unit.

Il kernel definisce `cgroup.procs` come un insieme non ordinato di processi e può ripetere un PID durante una lettura. Il lettore normalizza l'ordinamento e le voci ripetute mantenendo il rifiuto rigoroso di processi aggiuntivi o mancanti. I tempi di vita dei processi, le identità degli eseguibili e l'appartenenza al cgroup vengono controllati due volte in modo indipendente; la normalizzazione non esonera da tali controlli. Consultare l'[interfaccia cgroup v2 di Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Il monitor del checkpoint di ripristino riprova una volta dopo 250 ms uno snapshot occupato. Ciò evita di campionare ripetutamente un breve drenaggio delle metriche nella stessa fase di un periodo condiviso di cinque secondi. Un owner occupato non viene mai certificato: generazione del controller, operazioni in corso e revisione della proprietà devono comunque concordare. Uno stato persistentemente occupato rimane `pending` e l'arresto del monitor annulla il nuovo tentativo programmato.

## Limiti di arresto dell'owner {#owner-shutdown-boundaries}

Un aggiornamento dell'owner è un'operazione di manutenzione separata dal passaggio di consegne del backend. Drenare le applicazioni tramite il servizio privato di controllo dell'owner, verificare che i relativi PID siano terminati, richiedere l'arresto graduale dell'owner e attendere la sua ricevuta pulita durevole prima di scaricare o sostituire il servizio nativo. Un timeout costituisce una transizione fallita; non avviare un secondo owner né proseguire sull'host successivo.

Le nuove unit systemd dell'owner utilizzano `SendSIGKILL=no` mantenendo il proprio cgroup e `Restart=no`. Un timeout di arresto lascia i processi irrisolti per un ripristino esplicito; non autorizza una terminazione forzata. Le unit già installate mantengono le impostazioni precedenti fino a un aggiornamento revisionato della unit. launchd mantiene il proprio timeout finito del sistema operativo: completare l'arresto graduale privato prima di scaricare il job, anziché impostare un timeout di arresto di sistema infinito.

L'owner registra le fasi di arresto (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Gli errori nell'arresto delle applicazioni non saltano il tentativo finale di terminazione del process manager. Qualsiasi errore di arresto delle applicazioni, drenaggio del manager, terminazione o persistenza impedisce il rilascio di una ricevuta pulita; chiamate di arresto ripetute mantengono tale risultato fallito. I tempi di vita nativi dei PID e l'assenza di processi nei gruppi di processi devono comunque essere verificati in modo indipendente. La chiamata pubblica `stopAll` delle applicazioni lascia il manager utilizzabile; solo il ciclo di vita dell'owner esegue il suo arresto terminale. Conservare una ricevuta non pulita e il journal nativo. Il ripristino richiede prove sul tempo di vita registrato dell'owner, sull'inventario delle applicazioni arrestate e sui gruppi di processi vuoti del sistema operativo; la sola modifica di una ricevuta non costituisce mai una prova. Conservare tali evidenze e la ricevuta originale quando si registra una riconciliazione esplicita.

La riconciliazione esplicita in caso di crash supporta launchd su macOS e i servizi di sistema systemd su Linux. La CLI sigilla l'osservazione nativa prima di un drenaggio approvato separatamente, quindi la verifica di nuovo prima di emettere una conferma monouso. La preparazione richiede che tutte le precedenti identità registrate dell'owner risultino certamente terminate e che non vi sia alcun socket dell'owner attivo. Un backend/guardian sopravvissuto e il relativo socket rimangono nell'inventario sigillato; non impediscono la preparazione di un piano revisionabile. Devono essere arrestati, insieme a tutti i processi e socket delle applicazioni registrati, prima della conferma. La preparazione non autorizza mai un drenaggio né avvia un nuovo owner. L'owner sostitutivo verifica le stesse evidenze sotto un lock del kernel basato su descrittore ereditato (`lockf` su macOS, `flock` su Linux). L'uscita dell'helper lascia il lock detenuto da Node; la terminazione del processo lo rilascia senza rimozione di file di lock obsoleti. La ricevuta originale non pulita rimane intatta e un record di consumo durevole impedisce il replay in caso di pubblicazione interrotta della conferma.

Le evidenze su macOS associano il dominio launchd e l'UUID della sessione di avvio, le identità di creazione dei PID, i discendenti osservati, i gruppi di processi mantenuti e i socket Unix della directory di esecuzione. Ciò include i worker non Node. Le recinzioni dell'host e del tempo di vita dei processi condividono lo stabile `kern.bootsessionuuid`; la modifica del testo legacy `kern.boottime` non costituisce mai prova di un riavvio. Una ricevuta legacy sporca viene preservata e può essere associata all'UUID corrente solo tramite riconciliazione sigillata esplicita. Le ricevute legacy di arresto pulito restano valide per il normale avvio; l'assemblaggio dei log mantiene i writer legacy attivi non confrontabili. Le creazioni dei processi vengono raccolte in UTC tramite un unico contratto di identità condiviso per il ripristino dei log, le evidenze native dell'owner e il coordinamento del rollout. Un'identità legacy in ora locale rimane ambigua finché il relativo PID è attivo; la modifica del fuso orario dell'osservatore non può provare la morte del processo né rilasciare una recinzione di aggiornamento. I nuovi piani di ripristino macOS usano il protocollo 2, pertanto gli strumenti di ripristino precedenti li rifiutano anziché interpretare erroneamente l'identità UTC. Usare lo strumento di ripristino e l'owner correnti per tale piano; un owner legacy richiede una procedura di ripristino compatibile revisionata separatamente. I journal di rollout mantengono un campo di creazione legacy null accanto al tempo di vita canonico in modo che i backend più vecchi mantengano in modo conservativo un writer attivo durante il rollback. A differenza dei cgroup di Linux, i gruppi di processi non possono rivelare un processo non registrato che si sia staccato e sia stato riassegnato a un altro padre prima dell'osservazione. Fornire l'intera coorte registrata e verificare in modo indipendente il drenaggio; osservazioni native incomplete rifiutano il ripristino. Il ripristino non invia mai segnali ai processi né adotta i loro handle. Consultare la [procedura di ripristino da CLI](./cli.md#recover-after-an-execution-owner-crash).

## Modifica del routing dei log dell'owner {#changing-owner-log-routing}

Una unit launchd generata dall'attuale Omnitron conserva lo stdout strutturato insieme a stderr; systemd utilizza il journal nativo. Consultare [journal dell'owner e del supervisor](./observability.md#owner-and-supervisor-journals) per i percorsi e i limiti di conservazione. Le unit launchd generate in precedenza potrebbero ancora contenere `StandardOutPath=/dev/null`.

Per una correzione relativa esclusivamente al logging, mantenere esattamente lo stesso runtime dell'owner, eseguibile Node, argomenti, ambiente e policy di riavvio. Eseguire un backup della unit installata e modificare solo la destinazione dello stdout. Preparare il rollback prima di scaricare il job: modificare soltanto un file plist su disco non ripara lo stdout dell'owner in esecuzione. Arrestare gradualmente il backend e l'owner, verificare la ricevuta di arresto pulito dell'owner, ricaricare il job corretto, quindi ripristinare il backend e l'esatto inventario delle applicazioni. Confermare che i nuovi record JSON e stderr raggiungano la destinazione. Se l'avvio o lo stato di salute delle applicazioni fallisce, arrestare gradualmente i job candidati e ricaricare la unit salvata con lo stesso runtime fissato. Preservare i database e i dati degli esperimenti; non ripristinare uno snapshot obsoleto del database sopra nuove scritture. Un arresto incerto dell'owner richiede una riconciliazione, non l'avvio automatico di un secondo owner.

## Client RPC di lunga durata {#long-lived-rpc-clients}

Il backend si riconnette anche all'owner di esecuzione residente in seguito alla caduta di un socket privato. Ogni connessione riverifica la proprietà e i permessi del socket, quindi verifica l'identità dell'owner prima di inviare cursori degli eventi mantenuti, conferme o mutazioni. Un owner diverso non viene mai adottato automaticamente. Il polling di osservazione utilizza il proprio trasporto con una scadenza di quattro secondi per richiesta; una richiesta di monitoraggio lenta non può accumulare polling abbandonati né interrompere un'operazione applicativa di lunga durata. Un errore di conferma genera una diagnostica separata rispetto a un errore di osservazione. Entrambe si risolvono quando l'operazione corrispondente va a buon fine.

Le richieste di osservazione concorrenti condividono la stessa operazione in sospeso. L'attivazione del replay attende tale operazione, incluse persistenza e conferma, invece di terminare prematuramente solo perché è già in corso un polling periodico. Una scrittura o una conferma non riuscita lascia comunque record nel journal dell'owner e genera la diagnostica di recapito; il solo completamento di un'osservazione non costituisce prova di recapito durevole.

I client restituiti da `createDaemonClient()` e il client TCP della flotta si riconnettono alla chiamata successiva dopo una disconnessione del backend. Gli handle dei servizi ottenuti con `client.service(name)` rimangono utilizzabili: ogni chiamata risolve il servizio rispetto alla connessione corrente. Netron continua a gestire discovery, serializzazione, proprietà remote e trasporto degli stream.

Le chiamate ripetute o concorrenti a `Netron.connect(address)` condividono un unico peer persistente su quell'istanza. Una sostituzione esplicita annulla una riconnessione pianificata obsoleta. Principal distinti o connessioni gestite in modo indipendente richiedono istanze Netron separate con ID univoci.

Gli handshake del trasporto binario hanno una durata limitata. La disconnessione rifiuta immediatamente una connessione non completata; l'arresto di Netron annulla gli handshake in sospeso e i timer di riconnessione. Una disconnessione tardiva proveniente da una connessione precedente non può rimuovere un peer sostitutivo con la stessa identità.

Un'invocazione già inviata al momento dell'interruzione della connessione viene rifiutata immediatamente con `TransportLostError`, includendo il relativo `pendingPacketId`. Si tratta di un esito sconosciuto, non di un timeout della richiesta. **Non viene mai rieseguita automaticamente:** l'assenza di una risposta non dimostra che una mutazione non sia stata commessa. Ispeziona l'ID dell'operazione o lo stato attuale prima di decidere se inviare nuovamente la richiesta. Gli stream live e i riferimenti appartenenti alla vecchia connessione devono essere riaperti dal rispettivo consumer.

Durante un passaggio di consegne ordinato, le nuove richieste e i nuovi task ricevono un rifiuto esplicito `SHUTTING_DOWN` mentre il lavoro già ammesso viene completato. Una disconnessione forzata può comunque lasciare una risposta non disponibile. La consegna persistita di log e metriche segue un protocollo separato: journal e outbox conservano gli ID originali fino alla conferma del commit su database, in modo che le conferme perse possano essere rieseguite in sicurezza. Consulta [cattura, persistenza e replay](./observability.md#capture-persistence-and-replay). Le chiamate RPC generiche, gli stream live e i gestori di eventi arbitrari non acquisiscono una consegna durevole tramite una riconnessione del trasporto.

Aggiorna i consumer di lunga durata a questo client prima di fare affidamento sulla sostituzione del backend. L'aggiornamento del backend non può sostituire il codice client già caricato in un altro processo; i consumer meno recenti che mantengono un proxy di servizio raw richiedono un riavvio controllato separato con la dipendenza aggiornata. Fissa tale dipendenza in modo indipendente dal backend, soprattutto per le applicazioni con controlli di integrità runtime registrati.

## Sonde socket di breve durata {#short-lived-socket-probes}

Titan PM verifica i vecchi file socket Unix prima di valutarne la rimozione. Una connessione attiva rimane aperta fino al primo greeting del server, a EOF o a una scadenza limitata di 250 ms; solo un `ECONNREFUSED` esplicito su un percorso vecchio e privo di proprietario consente la rimozione. Ciò evita di chiudere immediatamente prima che un'applicazione mantenuta invii il proprio greeting durante l'avvio del backend.

Netron annulla inoltre un greeting non ancora inviato quando la connessione si chiude e osserva il risultato della scrittura. Una chiusura prevista prima dell'handshake è un evento di debug; un errore di scrittura su una connessione aperta è un errore con `connectionId`, trasporto e `phase: handshake`. Non sopprimere tutti gli errori di scrittura del trasporto: una RPC applicativa non riuscita richiede una propria valutazione del recapito.

## Operazione interrotta {#interrupted-operation}

Controlla l'errore del comando originale e la directory di esecuzione privata prima di intervenire. Non stampare né pubblicare mai il contenuto dei checkpoint: includono la configurazione risolta e le variabili d'ambiente.

| Stato | Azione |
| --- | --- |
| Preparato, il backend originale non si è ritirato | `omnitron backend abort /absolute/private/handoff-ID.json` lo riprende |
| Backend ritirato o candidato fallito; nessun backend è attivo | `omnitron backend recover /absolute/private/handoff-ID.json` ripristina l'artefatto precedente con una nuova epoca |
| Il successore è pronto, ma la pubblicazione della selezione è stata interrotta | `backend recover` ne convalida artefatto, owner, epoca e inventario, quindi riconosce tale processo esistente |
| Il marker del backend appartiene a un processo attivo non correlato o al backend attivo originale | Il ripristino rifiuta il subentro; ispezionalo oppure interrompi una preparazione che non si è ritirata |
| L'owner è terminato, l'inventario è cambiato o il checkpoint è obsoleto | Il ripristino automatico viene rifiutato; riconcilia lo stato effettivo delle applicazioni prima di pianificare la manutenzione |
| Il commit del journal è incerto | Il ripristino legge il grant durevole prima di preparare un'altra epoca |

I checkpoint di ripristino descrivono una sostituzione specifica, non un backup continuamente aggiornato dello stato del progetto. Non devono essere rieseguiti dopo modifiche non correlate alla configurazione o alle applicazioni.

## Diagnostica e accesso {#diagnostics-and-access}

`omnitron status --json` include `execution`; `omnitron backend status --json` riporta PID/identità dell'owner, epoca del controller, fase, età dell'osservazione e fattori bloccanti. L'assenza di connessione con l'owner rende sconosciuto lo stato delle applicazioni. Il backend non deduce l'arresto delle applicazioni da un errore del canale di controllo. `execution.connection` riporta `connected`, `unavailable` o `owner-changed`, il timestamp dell'ultima osservazione riuscita e un errore concreto. Un'osservazione più vecchia di cinque secondi risulta non disponibile ancora prima che una richiesta fallita restituisca risposta. `omnitron backend status` utilizza l'endpoint indipendente di stato del controllo se l'inventario delle applicazioni non può essere letto. Console Settings → General mostra le stesse informazioni di connessione e il PID del guardian di supervisione indipendente; la sua barra di stato contrassegna come obsoleti i conteggi delle applicazioni mantenute e verifica in modo indipendente la raggiungibilità del backend.

Quando sia l'owner sia il backend contengono `df0cf685`, i polling periodici di stato e i controlli del passaggio di consegne scambiano identità di processo, stato di salute e cursori degli eventi. Una richiesta per l'output recente di un'applicazione ne legge la coda su richiesta. Durante un rolling upgrade, un peer meno recente continua a utilizzare l'inventario completo. Il normale comando `omnitron logs` continua a leggere i record catturati, inclusa la cronologia mantenuta.

Il buffer limitato di osservazione live dell'owner conserva 10.000 eventi. Non costituisce l'archivio durevole dei log. Le coppie owner/backend aggiornate catturano i record applicativi completi in un journal SQLite privato, quindi confermano ID esatti e contenuti solo dopo il commit sul database e la proiezione su file. `capture: legacy-owner` identifica il percorso volatile precedente, i cui messaggi di log live possono essere troncati a 4.096 caratteri; un aggiornamento del solo backend non può correggerlo. Le osservazioni live non confermate possono essere rieseguite dopo la sostituzione, e il traboccamento del buffer rimane una diagnostica visibile. Usa [stato di acquisizione](./observability.md#interpreting-diagnostics) e le ricevute di replica per valutare il recapito durevole indipendentemente dal buffer live.

I ruoli umani di visualizzatore, operatore e amministratore, oltre all'identità esplicita di osservatore mesh, possono leggere lo stato del backend. L'attivazione dell'artefatto richiede il socket Unix dell'amministratore locale. Gli amministratori HTTP non possono ottenere tale indirizzo di controllo privato. Netron applica la policy dei metodi in base all'identità del chiamante. La CLI locale utilizza l'identità di amministratore autorizzata dal sistema operativo sul socket Unix. Console utilizza l'account connesso su HTTP e WebSocket. I percorsi degli artefatti eseguibili sono accettati esclusivamente tramite l'interfaccia amministrativa locale.

La topologia locale delle applicazioni rimane nell'owner. I trasporti pubblici del backend si riconnettono attraverso un aggiornamento. I consumer esterni diretti dei servizi applicativi esposti sul precedente trasporto Netron del demone non vengono inoltrati automaticamente all'owner; verifica queste integrazioni prima di abilitare l'esecuzione residente.

`OMNITRON_HOME=/absolute/instance` seleziona una directory di stato isolata per il demone destinata a test o a un'istanza configurata separatamente. I container di Console hanno un nome specifico per l'istanza e un'etichetta di proprietà; l'istanza predefinita mantiene `omnitron-nginx`. Un container legacy deve dimostrare la proprietà tramite il proprio mount di configurazione prima di poter essere sostituito o arrestato. L'arresto di un'istanza senza Console abilitata non rimuove mai un container di Console. I percorsi delle applicazioni e l'infrastruttura dello stack non vengono rimappati; restano comunque necessari listener distinti e una configurazione dell'infrastruttura separata. Non modificare la variabile `HOME` della shell per isolare un demone.

## Aggiornare una flotta di backend gestiti {#upgrade-a-fleet-of-managed-backends}

Un controller standalone può distribuire e attivare un backend Omnitron su un massimo di 128 server Linux remoti registrati con supervisione systemd indipendente. Tutti i target devono disporre di una chiave host SSH fissata (pinned), di un execution owner integro e di un guardian che annunci `kernelHandoff@1`. Il controller aggiorna i server nell'ordine richiesto e verifica ciascun passaggio di consegne (handoff) prima di contattare il server successivo per l'attivazione. I processi applicativi rimangono con il rispettivo owner esistente.

La pianificazione della flotta esegue il normale comando `backend upgrade --check` del candidato su ciascun nodo. CLI, Console e aggiornamento locale utilizzano quindi gli stessi contratti dell'owner, lo stesso ambito attestato del database e le stesse regole di compatibilità delle migrazioni. Un worker standalone verifica il proprio registro SQLite; un controller o un worker registrato verifica anche il registro PostgreSQL. Metadati di checksum compatibili richiedono un guardian in grado di verificarli. Le modifiche effettive allo schema richiedono comunque la transizione separata del database; la flotta non applica migrazioni né aggira un rifiuto del guardian. Il supervisore rivalida le identità del candidato e di produzione (live) al momento dell'applicazione del piano revisionato.

Per un guardian meno recente, qualifica la relativa transizione su Linux nativo prima della finestra di manutenzione. Esegui la fixture del repository su un host nativo isolato oppure utilizza il workflow **Qualify a managed backend handoff** specificando i commit completi di servizio e candidato e la versione esatta di Node di destinazione. La pubblicazione su GitHub e npm non è necessaria per la qualificazione da sorgenti locali verificati. Il risultato deve identificare gli artefatti esatti e i ruoli runtime sottoposti a test; un test basato esclusivamente su container non qualifica la supervisione nativa dei servizi. Il test avvia un'applicazione, sostituisce il guardian, verifica l'identità dell'owner ed esercita un aggiornamento e un rollback del backend controllando richieste e log dell'applicazione.
Lo scenario nativo completo aggiorna prima il guardian, quindi verifica la sostituzione e il rollback del backend sotto tale guardian, il ripristino da crash e il rollback del guardian con un coordinatore interrotto. Lo scenario separato `--backend-only` mantiene deliberatamente il guardian originale e qualifica solo quell'operazione più ristretta.

La stessa fixture nativa qualifica anche la sostituzione dell'execution owner con `--owner-roundtrip`. Verifica che il footprint revisionato contenga esattamente la propria applicazione contatore privata e nessun container gestito, quindi utilizza il normale arresto dello stack vincolato al digest. La stessa operazione funziona con il vecchio backend mantenuto e il candidato; questa fixture non qualifica l'estensione separata di mantenimento dell'infrastruttura. Conferma l'arresto pulito del vecchio owner, seleziona il candidato tramite la CLI pubblica e riavvia servizi OS di test univoci. Lo stack deve rimanere fermo fino a un avvio esplicito. La fixture ripete la sequenza per il rollback, confronta esattamente il journal delle migrazioni esistente e verifica che ogni processo di test registrato sia terminato. Il journal del producer viene confrontato con le righe di log SQLite durevoli attraverso entrambi i cambi di owner: timestamp e testo su più righe devono corrispondere, senza perdite né duplicati. Ciascun servizio Linux privato owner/guardian è limitato a 2 GiB di memoria, una CPU e 128 task, inclusi i suoi discendenti.
Questo scenario richiede una pausa dell'applicazione in un'installazione reale; un handoff del backend riuscito non qualifica la sostituzione dell'owner.

L'execution owner, il guardian e il backend di servizio possono utilizzare tre runtime diversi. Osserva ciascun ruolo in modo indipendente e qualifica la combinazione esatta con `--initial-guardian` e `--initial-backend`; entrambi usano come valore predefinito l'artefatto dell'owner se omessi. Il rollback ripristina ciascun ruolo originale. Ad esempio, dalla root del repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Per esercitare uno stack di sviluppo e una release applicativa fissata (pinned) attraverso la stessa sostituzione dell'owner, aggiungi `--application-sdk <installed-package>` e `--application-sdk-commit <full-sha>` al comando. Prendi lo SHA dalla release applicativa revisionata. Prima di creare i servizi, la fixture verifica il nome del pacchetto installato, il timbro di build pulito (clean build stamp) e il commit. Il risultato registra il commit del framework applicativo insieme al commit dell'execution owner e all'hash dell'artefatto. Questo supporta un SDK applicativo rilasciato indipendentemente dal controller.

Utilizza artefatti usa e getta sigillati, compilati per l'host e per la sua versione esatta di Node. La fixture utilizza dati applicativi privati e job launchd/systemd univoci. Linux richiede i permessi per creare i propri servizi di sistema isolati. La qualificazione nativa su GitHub include la sostituzione dell'owner e il rollback con le versioni precedente e candidata selezionate; un owner di servizio con versionamento separato richiede comunque la verifica della propria combinazione esatta di ruoli prima dell'attivazione.

Per un progetto che necessita di un controller MASTER, utilizza la stessa fixture con `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Questa è una modalità separata rispetto a `--owner-roundtrip` e `--backend-only`. Il file JSON deve appartenere all'utente, essere un file regolare con permessi 0600 e contenere valori espliciti per `port` e `httpPort`. Prepara un database PostgreSQL su loopback separato e passane l'URL come `OMNITRON_DATABASE_URL`. Lo scenario esporta `managedMasterScenario(context)`, utilizza `context.createClient()` per i servizi pubblici, registra i propri PID figli con `context.track(...)` e restituisce `{ success: true }` solo dopo che le sue asserzioni hanno avuto esito positivo. La fixture comune gestisce il ciclo di vita nativo e la pulizia di owner/guardian; lo scenario non deve avviare un altro demone anonimo né duplicare migrazioni. Le fixture esterne di database/store restano responsabilità del chiamante. Un `DOCKER_HOST` Unix esplicito viene inoltrato al runtime nativo azzerando i selettori di contesto/TLS Docker in conflitto.

I file di unit OS della fixture vengono creati in modo esclusivo e tracciati per identità, contenuti e permessi. Un piano del guardian verificato autorizza solo la sua sostituzione esatta; la pulizia rifiuta un file sostituito. Ciò protegge i servizi non correlati anche quando la configurazione o la transizione viene interrotta. Si tratta di strumenti di qualificazione isolati, non di un percorso alternativo di attivazione in produzione.

Una sonda di disponibilità fallita registra la propria fase di transizione, i risultati e le durate separati per HTTP e owner-RPC, le identità di processo restituite e il ritardo dell'event-loop dell'osservatore. Ispeziona `availability-probe-failed` nell'output dell'esecuzione e `probe-failures.jsonl` nella directory della fixture conservata. L'applicazione segnala inoltre scritture lente delle evidenze dei log attesi della fixture. `availability-final` e il file `availability-summary.json` conservato mantengono i conteggi delle sonde anche quando una fase successiva fallisce. Il coordinatore interrotto conserva il proprio stdout, stderr e l'errore terminale in `coordinator-result.json`; il suo budget di checkpoint di 180 secondi include la verifica completa degli artefatti. Il fallimento di un processo figlio viene segnalato immediatamente anziché essere ritentato come controllo di readiness. Le scadenze delle sonde HTTP e RPC restano invariate. Un fallimento di disponibilità rifiuta comunque la qualificazione anche quando le transizioni del ciclo di vita hanno successo; la conservazione completa dei log è un controllo separato.
Usa la [procedura di transizione del guardian](#updating-the-guardian) per l'installazione una tantum. L'handoff della flotta inizia solo dopo che il guardian supporta il protocollo. Il primo runtime di gestione deve essere installato tramite un percorso nativo qualificato separatamente, anziché chiedere a un guardian più vecchio di eseguire un handoff di flotta non supportato.

### Pubblicare il batch sul controller {#publish-the-batch-to-the-controller}

Compila e qualifica lo stesso commit Git pulito per ciascuna architettura Linux distinta e ciascuna versione esatta di Node presenti nella flotta. Importa le directory sigillate sotto l'account del demone del controller. Una pipeline di rilascio può eseguire questo passaggio una volta per variante. Più server possono riutilizzare una singola build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Il catalogo privato registra il commit sorgente, la piattaforma target e la versione di Node, lo SHA-256 del runtime, lo SHA-256 dell'archivio compresso e il conteggio dei byte. Un'importazione ripetuta della stessa build è sicura. Un runtime diverso per lo stesso commit e target richiede la risoluzione della discrepanza di build. Il publisher può ammettere architetture estranee (foreign architectures) senza eseguire il binario Node contenuto. Solo il publisher locale può fornire percorsi del filesystem.

Il nodo ricevente convalida le voci dell'archivio prima dell'estrazione e ripristina i permessi di ciascun file regolare convalidato prima di verificare l'hash del runtime sigillato. I bit di eseguibilità rimangono identici anche quando il servizio utilizza `umask 077`; il ricevente non modifica la maschera a livello di processo. Bit di modalità speciali, voci scrivibili da gruppo/altri, collegamenti esterni alla struttura dell'archivio convalidata e cambi di proprietà vengono rifiutati. La distribuzione non modifica il runtime selezionato né avvia un backend.

### Distribuire, revisionare e attivare {#distribute-review-and-activate}

Per un canary seguito dalla produzione, sostituisci il commit effettivo di 40 caratteri e i nomi dei nodi registrati. Senza argomenti per i nodi, il controller seleziona tutti i nodi remoti registrati in ordine alfabetico per nome. Il controller locale dispone della propria procedura di handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Per un batch qualificato in una finestra pianificata, distribuzione, qualificazione e attivazione possono essere richieste da un unico comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Con `--stage`, il controller abbina ciascun runtime di servizio a una variante esatta del catalogo, lo trasferisce tramite la connessione SSH registrata e chiede all'installazione ricevente di verificarlo e memorizzarlo. Lo staging preserva la selezione attiva. Ometti `--stage` per ispezionare le build già installate tramite `omnitron backend install <runtime>`. Un singolo target bloccato impedisce l'attivazione dell'intero piano. Un piano riuscito registra l'artefatto esatto di rollback, il candidato, la revisione corrente della selezione, il PID del backend, l'owner e l'inventario delle applicazioni. Vincola inoltre il digest della configurazione effettiva e gli ID e le revisioni esatti delle operazioni di backup. CLI e Console mostrano tali permessi di annullamento prima dell'applicazione; gli archivi di backup completati vengono conservati.

In Console, apri **Nodes → Managed backend updates → Plan update**. Scegli un commit del catalogo e seleziona i server nell'ordine canary, oppure scegli esplicitamente **All registered remote nodes**. Una selezione vuota non autorizza l'intera flotta. Abilita **Stage from controller catalog** se è richiesta la distribuzione. Revisiona i risultati per singolo server e scegli **Apply reviewed plan**. Il parametro `?rollout=<plan-id>` dell'URL di Nodes e `fleet rollout status <plan-id>` si riferiscono alla stessa operazione persistita. CLI e Console mostrano lo stato complessivo del batch e l'esito di ciascun target. Se la preparazione è bloccata, ispeziona il target interessato in Console oppure il suo campo `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Il motivo descrive il controllo fallito. Ad esempio, se il guardian segnala un'operazione in corso, ispeziona tale operazione prima di preparare un nuovo piano. La ricevuta originale rimane disponibile sotto il proprio ID.

Il pannello avanzato del bundle sorgente del workspace segnala un'operazione legacy separata.
Dopo ciascun handoff riuscito, il controller verifica la readiness dell'applicazione e l'identità dell'owner e prosegue con il server successivo. Se la tua procedura di accettazione richiede inoltre l'avanzamento di un watermark di replica, il successo di una transazione pubblica o l'ispezione del risultato da parte di un operatore, utilizza un piano per il canary. Completa tale verifica prima di inviare un secondo piano per i server rimanenti. Le sessioni amministrative possono preparare, avviare e riconciliare un rollout. L'accesso in lettura consente a operatori e visualizzatori di seguire l'avanzamento. Ciascuna operazione sul server riverifica l'autorità dell'amministratore che l'ha avviata.

Una rotazione sana del pool può modificare un PID o un digest dell'inventario dopo la qualificazione. Se l'invio (dispatch) non è iniziato, crea un nuovo piano e revisiona le sue nuove identità. Conserva la ricevuta originale per audit. Un rifiuto per stato obsoleto (stale refusal) non costituisce prova che un'attivazione sia avvenuta o che sia stato eseguito un rollback. Dopo l'invio, ispeziona l'ID originale. Segui un'operazione ancora in esecuzione e riconcilia un esito incerto prima di creare un altro piano.

Il ripristino automatico segue la concessione (grant) del controller dimostrata dal successore e preserva la configurazione revisionata. La sua lista di annullamento è vuota: il rollback non può annullare i backup avviati dopo la revisione originale. Un nuovo tentativo attivo deve terminare prima che il rollback possa completare il drain. I piani storici privi di ammissione di backup revisionata restano leggibili, ma non possono essere attivati; prepara un nuovo piano per il protocollo corrente.

### Ripristinare un nodo accettato {#reverse-an-accepted-node}

Ripristina un target sano e accettato con successo usando un nuovo ID di piano. Specifica esattamente un nodo e usa il suo commit sorgente completo precedente. Il relativo runtime mantenuto è già installato, quindi ometti `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Ispeziona il JSON prima di applicare. Conferma la presenza di un solo target pronto e che l'identità del proprietario e il PID siano invariati. Il suo `previous` deve corrispondere al runtime accettato. Il suo `candidate` deve corrispondere all'hash SHA-256 completo salvato per quel nodo nella ricevuta di avanzamento. Il JSON espone gli hash completi.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se la readiness si è degradata, interrompi ulteriori aggiornamenti e ispeziona selezione, proprietario e inventario. Riconcilia prima una ricevuta incerta. La riconciliazione osserva l'esito senza annullarlo. Un piano di ripristino rifiutato richiede una procedura di recupero con fencing verificata separatamente.

### Seguire un batch o recuperare un passaggio di consegne interrotto {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La pianificazione restituisce un ID mentre la qualificazione prosegue. Con `--apply`, la CLI attende la qualificazione prima di inviare l'identità verificata. Usa `--json` per l'automazione e `--request-id <uuid>` quando un chiamante necessita di una pianificazione idempotente. Lo stesso ID vincola il commit richiesto, la selezione dei nodi e la scelta di staging. La chiusura di un client dopo l'invio lascia il lavoro accettato sul controller.

In caso di errore di attivazione, il controller interrompe il dispatch verso i nodi successivi e registra l'esito osservato. Prima del dispatch, un rifiuto lascia attivo il processo esistente. Un target `failed` può indicare runtime originale, PID e revisione di selezione invariati. Un target `rolled-back` richiede la prova dell'avvenuta attivazione seguita dal ritorno al runtime precedente fissato. La sola presenza dell'artefatto precedente non dimostra un rollback.

Un candidato confermato la cui readiness è fallita può essere restituito quando il guardian verifica ancora la titolarità. I nodi completati con successo in precedenza mantengono le versioni accettate. Un batch può quindi risultare `failed` mentre un target precedente è `succeeded` e i target successivi non sono mai stati inviati. La CLI e la Console conservano questi esiti per singolo target, incluso il risultato autorevole della riconciliazione mentre una lettura successiva non è disponibile.

Una ricevuta `uncertain` successiva al dispatch blocca un nuovo rollout finché la riconciliazione non verifica le evidenze live. La riconciliazione osserva il nodo senza rieseguire il passaggio di consegne né riparare un'applicazione non sana. Se non è possibile dimostrare l'identità, l'operazione rimane incerta. Dopo aver esaminato un risultato terminale, crea un nuovo piano per eventuali nodi rimanenti.

I cluster multi-controller con elezione richiedono il fencing lato destinatario tra i leader; questo workflow rifiuta il dispatch in tale configurazione. L'aggiornamento dell'execution owner, il cambio di versione di Node o l'applicazione di modifiche allo schema richiedono ciascuno una transizione qualificata separatamente. Il container locale della Console segue la procedura di pubblicazione del proprio controller.

### Conservazione del file unit di servizio {#service-unit-file-preservation}

Il ripristino di Systemd conserva il proprietario e i bit dei permessi del file di servizio verificato, anche in presenza di una umask di processo restrittiva. Scrive un file regolare temporaneo in modalità esclusiva, ne esegue il flush su disco, ricontrolla l'identità e il contenuto originali, quindi sostituisce il file in modo atomico ed esegue il flush della relativa directory. Un symlink in uno dei due percorsi o una modifica concorrente fanno rifiutare la sostituzione invece di seguire il collegamento.
