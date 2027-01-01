---
id: "it/omnitron/backend-handoff"
slug: "/it/docs/omnitron/backend-handoff"
title: "Sostituzione del backend"
description: "Sostituire un control plane mentre un owner residente mantiene i processi applicativi."
locale: "it"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d50761b98fb312c1"
---

# Sostituzione del backend {#backend-replacement}

L'esecuzione residente separa il backend dal processo proprietario delle applicazioni. `omnitron backend upgrade` sostituisce il backend mentre l'owner residente mantiene i PID delle applicazioni, i pool, le rotte di topologia locale, i watcher e l'acquisizione dei log su disco. Le richieste da CLI e Console vanno in pausa durante la sostituzione e si riconnettono al termine; non si tratta di una disponibilità ininterrotta del control plane.

L'esecuzione residente è opt-in su POSIX. Supporta il funzionamento non gestito e servizi del sistema operativo separati per l'execution owner e il guardian del backend. Un layout legacy a servizio singolo viene rifiutato: il distacco di un processo figlio non stabilisce una titolarità di servizio indipendente. La sostituzione dell'owner o del suo runtime Node richiede comunque una finestra di manutenzione delle applicazioni.

Per un'introduzione visiva alla terminologia di owner, guardian, topologia dei nodi e Console, inizia dalla [guida all'architettura](./architecture.md).

## Scelta del meccanismo di aggiornamento {#choose-the-update-mechanism}

| Scopo | Punto di ingresso | Confine |
| --- | --- | --- |
| Aggiornare la supervisione locale, la Console e gli stack registrati | `runtime update prepare` / `apply` | Esamina il piano locale completo e può riavviare le applicazioni elencate; consulta [aggiornamenti del runtime locale](./cli.md#local-runtime-updates). |
| Sostituire il backend residente locale | `backend upgrade <sealed-dist>` tramite il suo supervisore locale | Mantiene l'owner e i processi applicativi. La fleet non può aggiornare il controller che avvia l'operazione. |
| Sostituire backend gestiti remoti | `fleet rollout` oppure Console **Nodes → Managed backend updates** | Utilizza build sigillate e una singola ricevuta durevole condivisa tra CLI e Console. |
| Eseguire il bootstrap di un guardian indipendente più vecchio | `backend guardian prepare` nativo e `apply` sottoposto a revisione | Una finestra separata e qualificata prima di utilizzare `kernelHandoff@1`. Mantiene il backend e l'owner selezionati. |
| Sostituire il bundle del workspace di un host accoppiato | `fleet upgrade` oppure Console **Advanced · workspace source bundle upgrades** | Utilizza il contratto legacy host/app e può riavviare le applicazioni. Gli host con supervisione indipendente richiedono il percorso gestito del backend. |

La prima transizione da un demone accoppiato a un owner indipendente richiede comunque una finestra di manutenzione delle applicazioni. Né un piano di fleet né un aggiornamento del guardian trasferiscono la proprietà delle applicazioni a un nuovo processo owner.

Per un aggiornamento del runtime locale, lo stato di salute di ciascuna applicazione registrato da `prepare` rimane la soglia minima di accettazione fino ad `apply` e all'accettazione finale. Un nuovo controllo che rilevi uno stato di salute peggiore rifiuta l'aggiornamento prima dell'ammissione o delle modifiche ai processi e lascia intatto il piano revisionato. Uno stato di salute migliore, da solo, non modifica il digest della revisione. Continuano ad applicarsi i controlli su generazione, configurazione, ruolo di runtime e infrastruttura; una rotazione dei worker può comunque invalidare la generazione o l'inventario revisionati.

L'accettazione finale copre tutti i ruoli, la readiness delle applicazioni, i watch sui sorgenti, i lanci mantenuti, la Console e l'infrastruttura nativa entro un'unica scadenza di osservazione. Una readiness transitoria all'avvio differisce da un conflitto di proprietà e da un risultato sconosciuto. Un'osservazione scaduta o persa preserva la ricevuta non confermata; usa `runtime update reconcile <digest>` per accettare un candidato operativo completamente osservato senza un altro riavvio. Consulta [aggiornamenti del runtime locale](./cli.md#local-runtime-updates) per la decisione di ripristino e i comandi.

L'installazione del servizio nativo termina prima che l'RPC del backend sia pronto. Durante l'osservazione dell'avvio revisionato, `status` in JSON segnala `DAEMON_UNAVAILABLE` e un'assenza strutturata (`stopped`, `stale`, `silent` o `unknown`). I primi tre stati rimangono in sospeso entro la scadenza condivisa; errori di trasporto sconosciuti e identità in conflitto interrompono l'accettazione. Un RPC mancante non viene mai considerato un successo né un permesso per avviare un altro owner.

Sul ramo `main` attuale, l'avvio a freddo gestisce la creazione della Console tramite lo stesso servizio di ciclo di vita dei comandi CLI espliciti. Il piano revisionato seleziona la Console di destinazione per un aggiornamento e l'esatta Console precedente per il ripristino, anche quando il backend temporaneo di ripristino ha un'altra versione. Una Console precedentemente disabilitata rimane disabilitata. L'aggiornamento del runtime osserva questo risultato invece di avviare un `webapp start` concorrente. I passaggi di consegne a caldo del backend mantengono la Console attiva. Quando il ripristino necessita di asset della Console provenienti da una release diversa, il cold starter deve annunciare `coldConsoleProtocol: 1`. Il ripristino verifica tale capacità e l'artefatto Console mantenuto prima di arrestare il candidato; uno starter più vecchio non supportato lascia la ricevuta e i processi disponibili per l'ispezione.

Il ripristino deve funzionare anche quando il backend non è mai diventato pronto. `xec update local-stage` compila e installa una CLI di riparazione sigillata senza selezionarla né richiedere un backend attivo. Questa CLI può ripristinare una ricevuta esatta precedente senza attivare il proprio runtime. Su macOS, un percorso di ripristino mirato verifica in modo indipendente un owner candidato vuoto, inattivo e non rivendicato, il relativo guardian, l'artefatto selezionato e le evidenze dei processi nativi. Registra quell'owner in ritiro prima di arrestarne i servizi, quindi utilizza il ripristino del piano originale. Un backend attivo, un'applicazione, un worker, un'operazione in sospeso o un'identità di processo sconosciuta rifiutano questo percorso. La ricevuta non viene mai modificata manualmente e restano attivi i normali controlli di ripristino su backend operativo.

L'ammissione dei backup durante l'aggiornamento locale segue la ricevuta nativa durevole attraverso la sostituzione e il ripristino del backend. Le pianificazioni riprendono dopo la persistenza di una ricevuta terminale, senza una notifica di rilascio separata. Le operazioni di backup sconosciute mantengono i propri blocchi sulle risorse; un aggiornamento del runtime concluso non li risolve.

Verifica che lo strumento di aggiornamento in esecuzione implementi questo contratto e ispeziona i ruoli di runtime osservati in modo indipendente; preparare o installare un artefatto da solo non lo attiva.

## Compatibilità dell'owner {#owner-compatibility}

Un envelope RPC compatibile non implica un comportamento compatibile del ciclo di vita. Un backend sigillato dichiara i contratti owner di cui ha bisogno; l'owner annuncia i contratti che implementa. L'attuale contratto `stackControl@1` include intento durevole dello stack, fence di ammissione e terminazione confermata dei processi. L'arresto dello stack e l'ammissione al lancio coprono lo stesso prefisso completo dello stack, incluse le applicazioni mantenute con nomi nidificati legacy. Watch e ripristino non possono riavviare un'applicazione di questo tipo mentre il suo stack padre è sottoposto a fence.

Il contratto owner opzionale `executionScopes@1` riutilizza tale meccanismo durevole per `{ project, stack, application? }`. Le operazioni private Netron `inspectExecution`, `stopExecution` e `enableExecution` vincolano l'arresto di un'applicazione alla sua generazione di lancio e alla revisione dello stack padre. Un fence figlio sopravvive al riavvio dell'owner; abilitare il padre non può rimuoverlo. La ripresa del figlio richiede la sua revisione d'intento osservata. Il ripristino degli stack installati rifiuta un figlio sottoposto a fence separato prima di avviare qualsiasi processo. Gli owner più vecchi vengono rifiutati prima delle modifiche RPC o allo stato di ripristino.

Questo contratto è una primitiva dell'owner. L'operazione pubblica denominata `stop` continua a controllare l'esecuzione corrente senza salvare questo fence figlio durevole; non deve essere usata per garantire l'esclusione dopo il ripristino all'avvio. Non esiste inoltre alcun selettore nella Console o nella CLI per spostare una singola applicazione tra il suo working tree e una release. La sua attivazione richiede una transizione dell'owner, indipendentemente da un aggiornamento del backend. Prima di effettuare il downgrade dell'owner, riconcilia esplicitamente i fence figli: un owner legacy non li comprende.

Il contratto opzionale `stoppedStackReconciliation@1` consente a un avvio locale esplicito dello stack di riconciliare il grafo applicativo completo di uno stack arrestato, sia che la sua sorgente sia una release selezionata sia che sia la configurazione di sviluppo registrata. L'owner valida la revisione padre corrente, ogni generazione mantenuta e l'assenza di handle di processi attivi. Revoca i watch sui sorgenti obsoleti e ritira solo le registrazioni assenti dal grafo selezionato. Log, archivi delle release, infrastruttura e altri stack rimangono intatti. Arresto e riconciliazione condividono un unico confine di esecuzione in corso; un avvio parallelo non può riaprire lo stack.

Il controller effettua il commit della selezione di release SQLite esistente dietro il fence di arresto durevole. Una scrittura fallita, una risposta persa o un errore del watcher lascia lo stack sottoposto a fence per l'ispezione e un nuovo tentativo o rollback esplicito. L'avvio o la ripresa automatici non ritirano mai le registrazioni mantenute. Questo contratto è opzionale per il passaggio di consegne del backend; gli owner più vecchi continuano a supportare l'appartenenza invariata allo stack e rifiutano una modifica del grafo prima che il controller cambi la selezione. L'aggiornamento dell'owner stesso richiede comunque una finestra di manutenzione delle applicazioni. Consulta [modifica delle applicazioni di uno stack locale](./releases.md#changing-a-local-stacks-applications).

Esegui la **CLI del candidato** con `backend upgrade <sealed-dist> --check` prima di pianificare l'attivazione. Convalida l'identità e i contratti dell'owner dell'istanza selezionata prima di delegare a un guardian o effettuare il drain del backend. Il controllo viene eseguito nuovamente prima di preparare un passaggio di consegne e il candidato verifica in modo indipendente il proprio owner prima di acquisire il controllo. Un owner più vecchio privo di dichiarazione di capacità non può soddisfare un nuovo requisito. Anche una mancata corrispondenza di versione viene rifiutata; un numero di versione maggiore non è presunto retrocompatibile.

`backend status --json` espone `execution.ownerCapabilities`. Un campo assente indica che il backend non segnala questi contratti; un oggetto vuoto indica che il suo owner non ne ha annunciato alcuno. `handoffSupported: true` descrive il meccanismo di trasferimento, non la compatibilità con ogni backend futuro. Se manca un contratto richiesto, mantieni in esecuzione il backend corrente e prepara una transizione controllata dell'owner con inventario delle applicazioni, budget di readiness e rollback. Non aggirare mai il rifiuto sostituendo i file attivi o modificando una capacità annunciata.

Il preflight del candidato ha una scadenza di 30 secondi. I fallimenti preservano un codice strutturato `BACKEND_PREFLIGHT_*` con l'hash del runtime, il PID figlio, il tempo trascorso, l'ultima fase di caricamento segnalata, lo stato di uscita e lo stderr limitato. Il JSON della CLI conserva gli stessi dettagli di errore trasportati su Netron. Un messaggio di avanzamento del caricamento è puramente diagnostico: l'ammissione richiede comunque una risposta di protocollo riuscita. Un timeout con fase `not-reported` significa che non è stato ricevuto alcun avanzamento valido; non stabilisce una causa specifica né giustifica l'attivazione del candidato.

Un aggiornamento a caldo richiede `backendHandoffReviewProtocol: 1` sul backend attivo e sul relativo guardian. `--check --json` restituisce un'ammissione in sola lettura contenente l'identità del controller, il digest della configurazione effettiva e gli esatti tentativi di backup. Può ispezionare un backup noto di propria appartenenza mentre il ripristino è `pending`; non pubblica un certificato di readiness, non annulla attività né autorizza il ritiro. Esiti sconosciuti, ripristini e operazioni esterne continuano a bloccare la revisione.

Un `backend upgrade` autonomo è un'operazione immediata: ottiene una nuova ammissione in quella stessa invocazione. Un `--check` separato è un'ispezione, non un'approvazione salvata. I piani di fleet e local-sync conservano la propria ammissione revisionata tra una chiamata e l'altra.

L'applicazione dell'ammissione utilizza i controlli di revisione compare-and-set del journal delle operazioni di backup. Un tentativo revisionato completato viene osservato senza riesecuzione. Un nuovo tentativo o una revisione attiva modificata richiede un nuovo piano. Dopo il drain, il controller congela il proprio checkpoint e confronta il registry, le definizioni effettive, le dichiarazioni dell'infrastruttura risolte e gli ID nativi, l'ambiente di esecuzione, il grant dell'owner e l'inventario delle applicazioni con la revisione. Il candidato verifica l'infrastruttura nativa rispetto a quello specifico checkpoint congelato prima del ritiro. Una conferma di preparazione persa non viene ritentata: ispeziona il ticket originale e il checkpoint prima di continuare.

## Prima transizione {#first-transition}

Eseguire `omnitron backend status --json` prima di pianificare un aggiornamento. `mode: coupled` indica che il backend possiede direttamente i propri worker. Quei fork e thread attivi non possono essere trasferiti a un altro processo padre senza alterarne il ciclo di vita. **La prima transizione richiede un riavvio controllato dell'applicazione.** Il comando di aggiornamento rifiuta un daemon legacy prima di effettuare il drain o arrestare qualsiasi componente.

Durante una finestra di manutenzione approvata, preservare la configurazione corrente, le registrazioni dei progetti, l'inventario in esecuzione e la build precedente. Unire quanto segue nella configurazione esistente del daemon, senza sostituirne le impostazioni di autenticazione o di accesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

La directory deve appartenere all'utente del daemon, avere permessi `0700` ed essere sufficientemente breve per i percorsi dei socket Unix (il socket generato più lungo deve rientrare nei 100 byte). Checkpoint e socket usano `0600`. La configurazione deve essere serializzabile; gli hook eseguibili vanno inseriti nei moduli di bootstrap dell'applicazione.

Partire da un artefatto backend sigillato e verificare integrità, readiness, PID figli, appartenenza ai pool e integrità dei runtime registrati dell'applicazione. I worker di bootstrap dell'applicazione utilizzano l'adattatore Omnitron installato e l'istanza Titan dell'applicazione stessa, preservando l'identità DI indipendentemente dall'albero delle dipendenze del backend. Un adattatore incompatibile o mancante viene rifiutato con un errore esplicito.

## Build e sigillatura {#build-and-seal}

Compilare e testare in un checkout separato o in una directory di staging. Non ricompilare mai le dipendenze sotto un'applicazione attiva. L'albero dei sorgenti deve essere pulito e il backend deve contenere un `BUILD.json` valido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Il freezer copia la chiusura delle dipendenze runtime installate e l'eseguibile Node corrente in un nuovo albero di directory di proprietà dell'account dell'istanza, riscrive i collegamenti ai pacchetti all'interno dell'artefatto e registra gli hash dei file in `RUNTIME.json`. Non esegue script di installazione, aggiornamenti di pacchetti o operazioni di rete. Argomenti opzionali `package=compiled-package-directory` selezionano i pacchetti workspace compilati esplicitamente; le loro versioni devono corrispondere al grafo installato. Conservare l'artefatto sigillato corrente per il rollback. Se il pacchetto include Console, il suo output completo deve essere presente in `webapp/dist/index.html`; una directory `webapp` parziale viene rifiutata. I pacchetti headless omettono la directory. Includere il frontend prima della sigillatura anziché modificare un artefatto già installato.

Utilizzare l'eseguibile Node e la CLI dell'artefatto all'avvio di quella release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Installazione permanente e avvio a freddo {#permanent-installation-and-cold-start}

`backend upgrade` installa sia la release candidata sia quella di rollback nello store permanente dell'istanza prima di eseguire il drain del backend. Ogni directory è indirizzata dal proprio SHA-256 completo sotto `$OMNITRON_HOME/runtime/releases/`. La copia non sposta né riscrive mai una release in esecuzione. L'eseguibile Node copiato, il backend e la chiusura delle dipendenze vengono riconvalidati prima della pubblicazione e dell'esecuzione; una directory esistente con contenuti differenti viene rifiutata.

Il selettore di avvio viene memorizzato in modo transazionale in `runtime/state.db`, utilizzando lo store di stato esistente del daemon con piena durabilità SQLite. Registra la release corrente, la release precedente, la revisione del selettore e una release del launcher fissata separatamente. Un lease di installazione esclusivo impedisce esecuzioni concorrenti di upgrader o selettori; il lease di un installer terminato può essere recuperato. L'avvio a freddo condivide tale lease fino all'inizializzazione del daemon, eliminando la race condition tra selezione della versione e file PID.

Dopo il primo aggiornamento riuscito, utilizzare il punto di ingresso stabile:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Per un diverso `OMNITRON_HOME`, il launcher risiede nella directory `runtime/bin` di quell'istanza e conserva il percorso dell'istanza stessa. Segue la release selezionata e utilizza il Node proprio di quella release. Anche i normali percorsi di avvio detached e in foreground rispettano il selettore. Un artefatto selezionato mancante, modificato o incompatibile costituisce un errore, mai un fallback implicito a un checkout dei sorgenti.

L'avvio in foreground rilascia il lease di installazione dopo l'inizializzazione mantenendo in esecuzione il processo daemon. Un launcher che inoltra l'esecuzione al runtime selezionato attende tale processo e ne preserva il codice di uscita. La qualificazione della CLI nativa copre l'avvio detached, l'avvio in foreground installato e l'inoltro da un altro runtime, inclusi lo shutdown tramite RPC e un'invocazione ripetuta verso un daemon già in esecuzione.

Per preparare un'installazione mentre il backend e l'execution owner sono arrestati:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` si limita a copiare e verificare. `select` rifiuta un backend o un owner in esecuzione, un'attivazione incompleta e una transizione di migrazione incompatibile. Utilizzare `upgrade` per un'installazione residente in esecuzione. La selezione di una release non riesegue un vecchio checkpoint di handoff: un normale avvio a freddo legge il registro dei progetti e la configurazione correnti. Un owner attivo con applicazioni esistenti richiede comunque un ripristino convalidato anziché una riconciliazione all'avvio.

L'intento di attivazione diventa durevole prima del ritiro del processo uscente; il selettore esegue il commit solo dopo i controlli di readiness pubblica e di identità delle applicazioni. Se il coordinatore termina o la pubblicazione fallisce, l'attivazione incompleta blocca l'avvio a freddo. `backend recover` può verificare e confermare un successore già pronto senza avviare un secondo controller; altrimenti ripristina il rollback verificato dopo aver dimostrato l'assenza del backend e l'invarianza dell'inventario dell'owner. Durante questo stato, la diagnostica amministrativa e il ripristino restano accessibili tramite il launcher stabile. Dopo un'attivazione riuscita, la release di gestione verificata diventa il bootstrap di ripristino; una candidata fallita non può sostituirla. Un successivo rollback legacy conserva tale release di gestione idonea.

`execution/active-backend.json` rimane una ricevuta diagnostica. Il database di installazione funge da selettore di avvio. Non è prevista alcuna eliminazione automatica delle release: conservare la release selezionata, quella di rollback e quella del launcher, nonché ogni artefatto ancora utilizzato da un owner o da un'applicazione. In particolare, l'installazione di un backend permanente non sposta un owner già in esecuzione dal proprio artefatto originale.

## Sostituzione del backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` convalida sia l'artefatto candidato sia quello di rollback senza effettuare il drain delle richieste.
Ogni volta che è presente infrastruttura preservata (incluse le generazioni gateway mantenute provenienti da checkout di progetto), la sostituzione verifica l'adozione **sia** del candidato sia del rollback prima di delegare a un guardian esistente, e nuovamente rispetto al checkpoint congelato prima del ritiro, distinguendo i rifiuti relativi al container da quelli relativi ai peer tramite codici di errore tipizzati (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `peer-unverified`, `peer-unhealthy`). `omnitron backend select <sha256> --check` segnala inoltre `directPairRestartProtocol: 1` quando è supportata la sostituzione diretta a freddo A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) per le applicazioni gestite dal controller come servizio utente che richiedono una nuova consegna o l'ispezione della ricevuta prima di un cambio di owner. L'attivazione ripete la convalida prima del ritiro. I file di migrazione del database modificati vengono rifiutati per impostazione predefinita. Un'espansione compatibile dello schema master richiede il piano separato ed esatto descritto di seguito. Una sostituzione ispeziona anche il registro delle migrazioni esistente tramite il runner Kysera condiviso di Omnitron prima di aprire l'ingresso pubblico. Migrazioni in sospeso, modificate o sconosciute non approvate negano la readiness; questo controllo non crea mai cronologia né applica migrazioni. I record legacy privi di checksum rimangono esplicitamente non verificati da `omnitron migrate verify --daemon`. L'applicazione separata di una migrazione non aggira il controllo di compatibilità dell'artefatto.

La sostituzione procede attraverso questi confini operativi:

1. Rifiutare sessioni SSH attive, trasferimenti di file, pipeline e build di release. Eseguire il drain di chiamate RPC ammesse, operazioni sulle proprietà, task Netron e riconciliazione dell'infrastruttura fino al completamento delle rispettive risposte.
2. Verificare e installare gli artefatti candidato e rollback; convalidare l'identità e le specifiche dei container nativi. Acquisire in un checkpoint privato la titolarità dei progetti, il retry backoff, la configurazione di monitoraggio e le identità delle applicazioni.
3. Mettere in pausa il polling delle metriche e la valutazione degli avvisi. Completare la raccolta degli eventuali campioni figli già richiesti e rendere persistente il batch accettato. Attendere la conclusione delle operazioni di avviso già in corso. Una volta completati questi passaggi, registrare il nuovo grant del controller prima di consentirne la prima mutazione. L'owner controlla l'epoca su scritture e conferme.
4. Ritirare soltanto i servizi del backend. L'owner continua a eseguire le applicazioni e a catturare i log.
5. Avviare il candidato e adottare l'infrastruttura esistente. Aprire l'RPC pubblico e riprendere il polling delle metriche non appena il candidato è pronto.
6. Verificare la readiness pubblica, l'identità dell'owner, l'epoca, i PID delle applicazioni, gli orari di avvio e i conteggi dei riavvii. Solo allora completare il ritiro.

**Se l'handoff scade prima del ritiro.** Il backend attivo riprende il polling.
Controllare `omnitron --json backend installation` per verificare un'eventuale attivazione incompleta e
`omnitron --json status` per le generazioni dell'owner e delle applicazioni.
`omnitron --json metrics` mostra l'ultima scrittura confermata, i campioni in coda e
il conteggio di quelli scartati in questo processo.

Un backend attivo compilato da `0f4b697b` o da un commit discendente segnala che cosa stava
attendendo allo scadere dei 30 secondi. Ad esempio, `child metric sampling` identifica un
pull in sospeso, `metric storage flush` identifica la persistenza e
`writing the firing delivery receipt` identifica una scrittura su database dopo l'invio di un avviso.
`pendingSamples` e `writing` mostrano lo stato della coda delle metriche in quell'istante.
La persistenza delle metriche può terminare mentre una notifica è ancora in fase di consegna.
Le build precedenti riportavano un unico timeout delle metriche per tutte queste attese.

Un pool può sostituire un worker dopo l'handoff secondo la propria normale politica di riciclo. Confrontare prima l'inventario acquisito al momento del trasferimento. Per un successivo cambio di PID, associare l'ID del worker nel log dell'owner al relativo motivo di riciclo (ad esempio `max_lifetime`) e al suo codice di uscita.

Un candidato fallito viene arrestato e l'artefatto precedente viene avviato con una nuova epoca. Il rollback non riutilizza mai un vecchio grant. L'impossibilità di dimostrare la conservazione dell'identità o dell'inventario blocca il ripristino automatico anziché tentare di indovinare quali processi terminare o rilanciare.

Un servizio che ha fallito prima di creare un container può trasferire il proprio stato di errore quando l'ispezione nativa di Docker conferma che il container è assente. Il checkpoint registra tale assenza separatamente dal servizio desiderato e dal relativo errore; il candidato la verifica nuovamente e preserva lo stato di errore. Un daemon Docker non disponibile non costituisce prova di assenza. Un container precedentemente osservato ma mancante, una modifica dell'identità o delle specifiche del container oppure un checkpoint legacy privo di questa evidenza continuano a rifiutare il trasferimento. L'handoff non ripara l'infrastruttura né trasforma un servizio fallito in un servizio sano.

### Verifica di una precedente ricevuta di mount {#historical-mounts}

Alcuni backend meno recenti registravano i mount nell'ordine restituito da Docker.
Durante l'handoff il candidato controlla una volta ciascun container mantenuto. Se il
confronto canonico differisce, il candidato può confrontare l'intera
ricevuta precedente con le stesse osservazioni nel loro ordine originale.
Non può mescolare formati di confronto tra servizi diversi né tentare ordinamenti alternativi.

Dopo una corrispondenza positiva, il monitor utilizza confronti canonici. Conserva l'approvazione
originale per il ripristino e ricontrolla le risorse al rientro. Se manca un'evidenza
richiesta, l'handoff si arresta. Un file gateway modificato richiede un
[aggiornamento della configurazione revisionato](./releases.md#prepare-gateway) separato. Un
container in esecuzione da solo non può dimostrare quale configurazione abbiano caricato i suoi worker.

## Ripristino dopo un crash del backend {#recovery-after-a-backend-crash}

Un backend residente sigillato mantiene un journal di ripristino privato accanto al socket dell'owner, in `execution/recovery.db`. Riutilizza lo store SQLite del daemon con `synchronous=FULL`. Prima di modificare la contabilità della proprietà, invalida in modo durevole il certificato precedente; una scrittura fallita rifiuta la mutazione. L'ultimo snapshot rimane disponibile privatamente per la diagnosi, ma non viene mai accettato come certificato di ripristino corrente.

Ogni cinque secondi, un backend inattivo legge il proprio owner, il registro dei progetti e la contabilità dell'infrastruttura senza svuotare l'ingresso, effettuare il provisioning di container o mettere in pausa le applicazioni. Pubblica solo una generazione stabile priva di mutazioni di esecuzione o operazioni di ciclo di vita non completate. Sessioni SSH attive, trasferimenti, pipeline e build impediscono la certificazione. Gli snapshot invariati non vengono riscritti. `execution.recovery` segnala `pending`, `ready` o `unavailable` con la relativa motivazione; un'operazione in sospeso non indica un errore di integrità dell'applicazione.

Esegui `omnitron backend recover` senza un checkpoint per ripristinare un backend andato in crash a partire dal suo certificato corrente. Il comando rifiuta un controller attivo, un'attivazione incompleta, un artefatto selezionato non verificato o diverso, un registro dei progetti modificato esternamente, un grant owner/controller cambiato o qualsiasi differenza nell'inventario delle applicazioni registrato. L'adozione dell'infrastruttura verifica le specifiche effettive dei container prima della disponibilità pubblica. Il ripristino ottiene un nuovo grant con fencing e utilizza lo stesso percorso di sostituzione convalidato di un aggiornamento pianificato; non riesegue mai l'avvio delle applicazioni né le migrazioni.

Un crash durante una mutazione può lasciare il ripristino privo di certificazione. Anche un inventario dei processi modificato, incluso il riavvio di un'applicazione dopo il certificato, richiede la riconciliazione anziché l'adozione automatica. Utilizza la motivazione segnalata e il journal privato per indagare; non arrestare un owner attivo per far superare il controllo. Se il ripristino stesso viene interrotto dopo aver preparato il proprio grant, l'installazione runtime registra il checkpoint esplicito di passaggio di consegne per `omnitron backend recover /absolute/private/handoff-ID.json`.

Ulteriori controlli mirati per il ripristino e l'aggiornamento:

- **Rollback del candidato certificato:** se un backend candidato ha già
  pubblicato il proprio certificato di ripristino prima che un controllo
  finale dell'inventario fallisse, visualizza l'anteprima e applica il
  rollback con
  `omnitron backend recover <checkpoint> --certified-candidate --check` e
  `--review <sha256>`.
- **Ripristino a freddo dello stato corrente:** dopo che un writer revisionato
  termina sotto un blocco `unconfirmed`, ispeziona
  `omnitron backend installation --recovery` (`userServiceBinding`) ed esamina
  il ripristino con `omnitron backend recover --current-state --check` seguito
  da `--review <digest>`.
- **Checkpoint del guardian e aggiornamento pre-verificato:** prepara una
  sostituzione del guardian da un checkpoint di ripristino esistente con
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  oppure esegui un aggiornamento vincolato a un file di verifica salvato con
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Segnalazione dell'avanzamento, riconvalida e sincronizzazione locale automatizzata:**
  imposta `OMNITRON_UPDATE_PROGRESS=1` per trasmettere su stderr eventi di
  avanzamento delimitati da newline durante `omnitron --json runtime update`.
  Per un ambito di sviluppo locale invariato, usa
  `pnpm exec xec update local-auto --status` e
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (attende fino a
  60s per lato per certificati di ripristino transitori in stato `pending` con
  `code: 'execution-busy'` durante l'arresto/l'avvio),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) quando si fa da ponte verso un
  backend locale precedente antecedente al ripristino del riavvio del gateway
  di checkout, oppure `pnpm exec xec update deploy` /
  `pnpm exec xec host-update --direct` per gli aggiornamenti dell'host.
- **Compatibilità del rollback di Studio e Flows:** prima di eseguire il
  rollback di un controller verso una release sigillata precedente, controlla
  `shared/controller-journal-formats.json` (`studioProviders: 1`) e drena o
  isola con fencing i turni attivi del team Studio, le sessioni concorrenti
  degli adapter e i trasferimenti di flussi tra peer; un controller precedente
  antecedente a un formato di journal non può riaprire in sicurezza record più
  recenti di room o trasferimenti di flussi.

Il journal di per sé non installa un supervisore del sistema operativo né garantisce il ripristino in caso di guasto dell'owner o dell'host. La modalità non gestita richiede comunque che un operatore o un controller esterno invochi il ripristino dopo aver accertato che il backend non è più in esecuzione.

## Supervisione OS indipendente {#independent-os-supervision}

Con `executionHost.enabled`, `omnitron service install --prepare` scrive un piano revisionabile in `runtime/supervision-plan` senza arrestare i processi né caricare i servizi del sistema operativo. Il piano contiene la configurazione privata del runtime ed entrambe le definizioni di servizio. Per un backend attivo, la preparazione richiede il relativo certificato di ripristino corrente e acquisisce l'ambiente da quel processo. Attende fino a 15 secondi un certificato in sospeso, rilasciando il lease di installazione tra un tentativo e l'altro in modo che il publisher possa procedere. Ogni tentativo ripete i controlli di ammissione; il certificato deve corrispondere sia al PID del backend corrente sia al runtime selezionato. Un'attesa scaduta segnala il rifiuto concreto e non pubblica alcun piano parziale. Questa attesa non arresta mai i processi né aggira la validazione del ripristino. L'installazione conserva l'ambiente preparato durante la pausa invece di sostituirlo con i valori della shell che esegue l'installazione. Un owner attivo non gestito non può cambiare sul posto la titolarità del servizio OS: completare un arresto iniziale controllato prima di eseguire `omnitron service install`. L'installazione rifiuta un backend o un owner in esecuzione invece di arrestarli implicitamente.

Il piano predefinito vincola entrambi i ruoli al runtime selezionato. Per preparare un owner installato diverso, usare `omnitron service install --prepare --owner-runtime <sha256>`. Il verificatore ordinario degli artefatti ne controlla i byte sigillati, la compatibilità nativa e le capacità di esecuzione rispetto al backend selezionato. Il piano registra entrambi gli hash e genera ciascun ruolo dal proprio eseguibile; l'installazione richiede gli stessi hash dell'owner e del backend selezionato e lo stesso ambito del servizio. Ciò consente una combinazione di ripristino esplicitamente qualificata senza modificare i file di servizio generati. Non stabilisce invece la compatibilità dell'applicazione o dello schema dei dati: qualificarle separatamente, incluse eventuali limitazioni del monitoraggio dei sorgenti (source-watch).

Dopo aver arrestato l'istanza, ripetere `omnitron service install --prepare` per esaminare un owner installato diverso o un backend appena selezionato. La preparazione valida la struttura del piano salvato, l'istanza, la directory di esecuzione, l'ambito del servizio e le identità native dei ruoli. Copia esattamente l'ambiente privato salvato, inclusi i relativi segreti, anche quando la shell che esegue la preparazione non dispone delle variabili corrispondenti. Un record salvato non valido viene rifiutato; la preparazione non lo sostituisce con i valori predefiniti della shell. Esaminare il nuovo piano prima di procedere con l'installazione. L'installazione continua a rifiutare selezioni modificate di owner o backend finché una preparazione esplicita non ha registrato tali associazioni.

La preparazione e l'installazione condividono il lock delle operazioni del runtime. L'installazione richiede inoltre che i job launchd siano scaricati (unloaded), oppure che le unit systemd siano inattive senza alcun job in coda, e ricontrolla le evidenze dei processi prima di scrivere i file attivi. Risultati sconosciuti delle query sul sistema operativo rifiutano l'installazione. Per una finestra pianificata di sostituzione dell'owner, richiedere prima un certificato di ripristino pronto, un guardian pronto senza operazioni in sospeso e una selezione del runtime consolidata; un certificato può risultare pronto prima che un passaggio di consegne (handoff) sia completato.

Per una finestra di manutenzione dell'owner, esaminare e arrestare ciascuno stack applicativo con `stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi eseguire la stessa modalità con il relativo digest di revisione. Ciò mantiene i database, le cache, gli altri container dello stack, la titolarità e le release selezionate, disabilitando in modo duraturo la ripresa delle applicazioni e bloccando (fencing) gli avvii dei watcher e del ripristino. Confermare l'uscita dei processi e ogni ricevuta per nodo prima di arrestare i servizi nativi dell'owner. Non sostituire questa operazione con un arresto completo dello stack quando il piano richiede che l'infrastruttura resti disponibile. I soli container mantenuti non dimostrano la sicurezza del ripristino dell'applicazione o dello schema dei dati; qualificare separatamente le release esatte e il ripristino del dominio. Dopo aver verificato il nuovo owner, avviare esplicitamente le release esaminate e verificarne lo stato di salute. Un riavvio del backend o dell'owner non deve annullare silenziosamente l'arresto di manutenzione.

L'owner viene eseguito in `dev.omnitron.owner` su macOS o in `omnitron-owner.service` su Linux. Il servizio demone esistente esegue un guardian, che detiene la titolarità di tutte le generazioni del backend. Utilizza le stesse funzioni di sostituzione e ripristino certificato della CLI. Gli aggiornamenti e il ripristino da CLI delegano attraverso il suo socket Unix privato, in modo che un successore avviato da shell non possa eludere la supervisione del sistema operativo. L'identità di controllo privata del backend selezionato determina la home della sua istanza prima della ricerca del supervisore; un socket pubblico personalizzato non viene mai reindirizzato all'istanza predefinita della shell chiamante. Il ripristino ottiene l'istanza dal checkpoint validato o dal journal certificato e ne verifica la directory di esecuzione. Un guardian rifiuta l'aggiornamento o il ripristino di un'altra istanza. Nessun endpoint HTTP pubblico espone questo socket.

Un'ispezione periodica dello stato di salute del guardian non costituisce un'operazione dell'operatore. Un singolo comando può riservare l'ammissione mentre tale ispezione di sola lettura si conclude, per al massimo dieci secondi. Un secondo comando, un ripristino attivo o uno spegnimento vengono rifiutati. L'ammissione ripete i controlli di isolamento prima di iniziare il lavoro. Un comando scaduto non viene mai eseguito in seguito e `operationPending` include il comando riservato. La correzione risiede nel guardian: sostituire soltanto il backend non può aggiornare il comportamento di ammissione di un guardian precedente.

Prima di accettare l'owner gestito, il backend verifica i PID principali nativi di launchd/systemd, il proprio processo padre guardian e, su Linux, i cgroup separati per owner e backend. I soli flag di configurazione o d'ambiente non possono stabilire l'isolamento. I punti di ingresso dei servizi verificano il proprio artefatto vincolato prima di importare il runtime. I candidati backend rimangono nel gruppo di processi del guardian; l'owner e i processi applicativi rimangono nel proprio servizio separato.

Se un backend muore, il guardian lo ripristina esclusivamente da un checkpoint certificato o da un'attivazione interrotta registrata. Se il guardian muore, il sistema operativo lo riavvia e si applicano gli stessi controlli di titolarità. I tentativi di ripristino utilizzano un backoff limitato e conservano il motivo quando lo stato non può essere dimostrato. `omnitron service status` legge la diagnostica del guardian anche mentre il backend non è disponibile; i file privati `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` forniscono le evidenze sottostanti. Un backend attivo non verificato non viene mai duplicato né terminato automaticamente.

Il servizio owner non si riavvia deliberatamente dopo un arresto anomalo durante lo stesso avvio dell'host. Alcune applicazioni classiche utilizzano gruppi di processi separati, quindi un nuovo owner non può dare per scontato che tutti i processi del predecessore siano scomparsi. Una ricevuta durevole distingue un arresto pulito, un nuovo avvio dell'host e una titolarità incerta. Riconciliare i processi superstiti prima del ripristino dell'owner; modificare la sola ricevuta non costituisce una riconciliazione. Un normale `omnitron down` arresta sia i servizi sia le applicazioni, e `omnitron up` li avvia nuovamente. I riavvii OS del solo backend mantengono le applicazioni quando è disponibile un checkpoint certificato.

Per l'ambito di sistema, eseguire la preparazione come proprietario non root dell'istanza con `omnitron service install --scope system --prepare`, quindi far installare a un amministratore i file delle unit esaminati nei percorsi segnalati. Le unit di sistema indicano esplicitamente tale account. Non preparare il runtime applicativo come root né copiare segreti nelle direttive di ambiente delle unit. Il record privato di supervisione conserva i valori d'ambiente richiesti dal runtime; le definizioni delle unit riportano soltanto il percorso dell'istanza.

### Migrazione di un nodo Linux esistente {#migrating-an-existing-linux-node}

Un demone accoppiato detiene la titolarità dei propri processi applicativi. La sua prima transizione verso servizi di sistema indipendenti richiede un riavvio controllato delle applicazioni. Le successive sostituzioni del **backend** mantengono l'owner, i PID delle applicazioni e i binding delle dipendenze di runtime. La sostituzione dell'owner stesso richiede comunque una finestra di manutenzione.

Preparare una copia sigillata utilizzando l'eseguibile Node e le dipendenze installate di quel nodo. Prima di arrestare qualsiasi componente, validare i reader di bootstrap delle applicazioni, lo stato di salute operativo, i permessi del socket privato, l'identità del supervisore nativo e l'ambiente salvato. Salvare la vecchia configurazione, le definizioni delle unit, le registrazioni dei progetti e i backup online di SQLite; preparare le nuove unit owner/backend e una procedura concreta di rollback accanto all'installazione in esecuzione.

La sostituzione dell'owner richiede inoltre controlli di ripristino a freddo delle applicazioni in entrambe le direzioni. Eseguire l'ammissione ordinaria delle release rispetto alle registrazioni effettive dei progetti, agli input di configurazione e agli archivi selezionati sia per il candidato sia per il rollback. Il handle di avvio mantenuto da un'applicazione in esecuzione non dimostra che un nuovo owner possa caricare la sua release dopo che tali input sono cambiati. I soli controlli riusciti di passaggio di consegne del backend non qualificano tale ripristino. Risolvere le divergenze nelle dichiarazioni prima della finestra di manutenzione; non aggirare la verifica dei digest durante il ripristino.

I processi figli di bootstrap e i pool utilizzano la `cwd` dichiarata dall'applicazione, ripiegando sulla relativa directory di progetto. I file persistenti devono risiedere lì o in una directory dati configurata esplicitamente, mai nel runtime sigillato dell'owner. Validare questo confine con processi figli reali; un hash del pacchetto invariato non giustifica scritture impreviste in un albero di runtime installato.

Conservare l'account esistente dell'istanza, la home e i binding delle dipendenze applicative. Il passaggio di un'installazione legacy di proprietà di root a un altro account costituisce una migrazione separata: può influire sui file applicativi, sulle credenziali e sull'accesso ai container. Il flusso automatico `service install --prepare` continua a richiedere un account non root per le nuove installazioni di sistema. Una migrazione revisionata da un amministratore di un'istanza esistente di proprietà di root deve conservare esplicitamente tale identità e i percorsi di controllo privati; non autorizza un secondo demone né socket condivisi.

Durante la finestra approvata, disabilitare il monitoraggio dei file, arrestare le applicazioni in modo controllato (gracefully), verificare che i relativi processi siano terminati e quindi dismettere il vecchio demone. Abilitare l'esecuzione residente, selezionare il runtime sigillato e installare i due servizi supervisionati in modo indipendente. Avviare l'owner prima del backend. Confermare l'inventario originale delle applicazioni, lo stato di salute operativo, il certificato di ripristino pronto, i cgroup nativi separati e la consegna durevole dei log prima di passare a un altro nodo.

Pianificare separatamente l'avvio del processo e la prontezza del dominio. Un elaboratore di flussi può essere online mentre ricostruisce una finestra di osservazione completa; una connessione sana o un PID in esecuzione non costituiscono la prova che i suoi output siano utilizzabili. Impostare il budget di accettazione in base ai requisiti reali dei dati del carico di lavoro, alla latenza di avvio e alla cadenza di campionamento. Ad esempio, una finestra di ingresso di cinque minuti può richiedere un ulteriore minuto intero al confine della finestra. Un timeout generico di salute di quattro minuti forzerebbe un rollback inutile e creerebbe un secondo vuoto in quell'ingresso.

Registrare il controllo in sospeso più recente, il relativo motivo e il tempo di attesa trascorso. Una connessione riuscita successiva sostituisce un errore di socket precedente nella diagnosi; non segnalare quell'errore obsoleto quando il vero blocco è lo stato di salute del dominio. Conservare il risultato originale dello stato di salute e trattenere gli output dipendenti finché non viene superato. Non fabbricare mai la completezza dei dati, non riprodurre una previsione mancata e non riavviare ripetutamente un collector sano per eliminare un avviso sulla finestra dati. Includere gli stessi requisiti di prontezza nella verifica del rollback. Se il ripristino del runtime è riuscito ma la prontezza dei dati è in sospeso, segnalare tali stati separatamente e verificare il recupero prima di chiudere il registro di manutenzione.

Il rollback ripristina la titolarità del servizio, la configurazione e il runtime conservato. Deve prima dimostrare che il nuovo owner e i suoi processi applicativi si sono arrestati. Conservare i log appena scritti, le conferme di replica e i dati applicativi: non ripristinare su di essi uno snapshot SQLite precedente alla transizione. Conservare il runtime della transizione fallita e i journal di esecuzione per la diagnosi.

Il deployment remoto delle applicazioni riconosce un backend gestito sigillato e consolidato attraverso il runtime selezionato, il processo padre guardian nativo e i cgroup separati di owner e backend. Una selezione obsoleta o un processo non corrispondente viene rifiutato. Il flusso di lavoro accoppiato `fleet upgrade` rifiuta un nodo supervisionato in modo indipendente prima di arrestare o riassociare qualsiasi applicazione. Usare `fleet rollout` per i backend gestiti remoti registrati e `backend upgrade <sealed-runtime>/packages/0/dist` per il supervisore locale. Mantenere i bundle di framework ancora referenziati dalle applicazioni.

## Metadati di checksum sulle migrazioni esistenti {#checksum-metadata-on-existing-migrations}

L'aggiunta di un checksum dichiarato a una migrazione procedurale esistente non ne modifica l'operazione sullo schema. Il controllo di compatibilità condiviso, utilizzato dalla selezione a freddo e dalla sostituzione del backend, ammette questa modifica solo quando tutti i file e le cartelle delle migrazioni sono invariati e la sintassi eseguibile del registro è identica dopo aver rimosso tali proprietà letterali di checksum. Nomi, ordine, binding `up`/`down` importati e riferimenti alle migrazioni SQL devono rimanere invariati. Voci dinamiche, corpi modificati, hook, istruzioni aggiuntive e la sostituzione di un checksum già dichiarato vengono rifiutati. L'ispezione analizza i registri senza importarli né eseguire codice di migrazione.

Un guardian meno recente confronta ancora l'intero registro byte per byte. La CLI candidata spiega questa limitazione prima di drenare qualsiasi componente. Usa la [transizione esistente del guardian](#updating-the-guardian) per installare un guardian con `migrationChecksumMetadata: 1`, mantenendo il backend selezionato, il proprietario dell'esecuzione e i processi dell'applicazione. Ripeti quindi `backend upgrade --check` e la transizione verificata del backend. Questo non richiede la sostituzione del proprietario; altre modifiche alle capacità del proprietario restano un'operazione di manutenzione separata.

Nessuna riga della cronologia delle migrazioni viene riscritta o adottata da questo controllo di compatibilità. I checksum storici nulli restano sconosciuti, inclusi i rispettivi tempi di esecuzione originali. Il rollback a un registro meno recente può rimuovere le dichiarazioni di checksum, ma non rimuove mai i checksum registrati dal database. Tale runtime meno recente potrebbe non essere in grado di verificare tali dichiarazioni; non deve essere segnalato come una nuova prova di integrità. Un SQL o uno schema modificato richiede comunque il piano di schema separato descritto di seguito.

## Espansione compatibile dello schema {#compatible-schema-expansion}

Le modifiche allo schema e la sostituzione del backend sono operazioni separate. `omnitron backend schema prepare` legge il database del master in esecuzione e salva un piano privato; `omnitron backend schema apply` applica o riprende quel piano sotto lo stesso advisory lock di Kysera delle normali migrazioni Omnitron.

Se il launcher attivo precede questi comandi, invoca direttamente il candidato verificato: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. La sola installazione di un artefatto non lo seleziona né aggiorna il launcher in esecuzione. Dopo l'attivazione riuscita del backend, il launcher stabile utilizza il rilascio selezionato.

Prima della preparazione, attiva un bridge di compatibilità che supporti il protocollo di espansione dello schema 1 mantenendo il registro delle migrazioni esistente. Per i servizi indipendenti, aggiorna il guardian a un rilascio che comprenda i piani di schema. Entrambi i passaggi preservano il proprietario dell'esecuzione e i processi dell'applicazione. Un backend legacy privo del protocollo di compatibilità viene rifiutato.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La preparazione installa il candidato sigillato senza selezionarlo né eseguirlo come backend. Da Omnitron 0.4.13, utilizza la stessa verifica recente della proprietà dell'handoff del backend: un backup noto di proprietà locale può continuare mentre il database viene ispezionato. Questa verifica non annulla il backup né certifica il ripristino. L'applicazione dello schema richiede comunque un certificato di ripristino inattivo aggiornato; nessun DDL è autorizzato dalla sola preparazione. Il piano identifica entrambi gli hash completi del runtime, l'istanza, l'effettiva identità del database e dello schema PostgreSQL, i corpi delle migrazioni invariati, il registro ordinato, gli esatti nuovi checksum, la cronologia corrente e il proprietario mantenuto. Non contiene alcuna password del database. Sono idonee solo le migrazioni esplicitamente dichiarate come espansioni retrocompatibili nella policy verificata del candidato. Un nuovo nome di file da solo non è sufficiente. La policy pubblicata in 0.4.13 copre gli esiti delle ricevute di replica, la cronologia delle metriche, i lease del cluster e i record di ammissione delle pipeline nullable. Ogni candidato dichiara le espansioni supportate in `schema-expansion-policy.ts`. Un rollback del runtime mantiene le colonne aggiuntive e i relativi dati. Non deve eseguire una migrazione down distruttiva per cancellare richieste verificate o cronologia di ripristino. Qualifica il runtime di rollback mantenuto rispetto allo schema espanso e alla relativa proiezione DTO pubblica.

L'applicazione verifica nuovamente l'istanza attiva e la selezione. Pubblica in modo durevole l'esatta ricevuta di compatibilità **prima** di eseguire il DDL, quindi controlla nuovamente la cronologia sulla connessione bloccata di Kysera. L'acquisizione del lock sul database è limitata a cinque secondi per lock e le singole istruzioni a sessanta secondi; un database bloccato produce un errore, non un'attesa illimitata sullo schema. Un'interruzione del coordinatore può lasciare un piano approvato: riesegui lo stesso comando `apply`. Le aggiunte già sottoposte a commit vengono riconosciute tramite i checksum registrati e non vengono rieseguite. Modifiche non correlate alla cronologia, drift, definizioni mancanti o un database diverso arrestano l'operazione.

Il journal del daemon ora memorizza i nuovi checksum dei contenuti tramite la colonna checksum nullable di Kysera. I nomi esistenti, i timestamp e i checksum legacy sconosciuti restano invariati; questo non attesta retroattivamente il codice sorgente precedente. L'ispezione in sola lettura non crea mai la colonna. Durante la configurazione della migrazione, Kysera la aggiunge mantenendo il proprio lock esistente. Il journal distribuito e l'identità del lock vengono mantenuti.

Un runtime di compatibilità accetta la cronologia delle migrazioni future solo quando una ricevuta privata corrisponde al proprio artefatto immutabile, ai corpi originali delle migrazioni, all'identità del database e a ogni checksum futuro osservato. Ciò supporta anche un riavvio a freddo dopo che una migrazione è stata sottoposta a commit ma il coordinatore termina prima di contrassegnare il piano come completato. Le righe future sconosciute o prive di checksum vengono rifiutate. Un runtime di compatibilità non può eseguire il rollback di migrazioni di cui non è proprietario.

Nelle build che contengono `d52ccdde`, l'avviso **Linux storage degraded** aggiunge
la migrazione PostgreSQL `018_host_storage_alert` sul master e la migrazione
`002_host_storage_alert` sui nodi SQLite. Prima dell'espansione, esegui un backend
compatibile in grado di distinguere gli avvisi generati localmente dagli eventi ricevuti da
un nodo autenticato. Omnitron verifica il writer mantenuto e il corpo esatto
della migrazione. Un evento precedente di cui non è possibile stabilire l'origine rimane nella
cronologia come non verificato. Il master associa il nuovo schema a entrambi i runtime sigillati
nella propria ricevuta locale. Un nodo SQLite applica la propria migrazione all'avvio e può
tornare a quel backend compatibile mantenendo intatta la propria cronologia locale.
[Diagnostica dell'archiviazione host](./diagnostics.md#host-storage-health)

Per tornare al bridge mantenuto, usa `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Lo schema rimane espanso. Sia l'aggiornamento che il rollback rivalidano il piano applicato e il database; `--schema-plan` non è una forzatura generica di compatibilità. Conserva il piano, la ricevuta, l'indice delle ricevute ed entrambi i rilasci sigillati finché il rollback rimane necessario.

Da Omnitron 0.4.13, un'istanza gestita arrestata può selezionare un runtime installato utilizzando le stesse prove applicate:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Il database viene ispezionato tramite l'ambiente gestito privato. Il binario di rollback originale rimane fissato; un candidato corretto deve mantenere l'intero albero delle migrazioni del master e dei nodi del target. L'approvazione pubblicata, l'identità del database, l'ordine del registro, i checksum e la cronologia vengono rivalidati. L'ispezione utilizza sessioni PostgreSQL in sola lettura. Non è implicato alcun DDL né alcuna nuova approvazione. Continuano ad applicarsi il normale requisito di servizio arrestato e la verifica dell'infrastruttura. Altri formati persistenti, come un backup sconosciuto verificato, possono impedire autonomamente l'uso di un backend meno recente anche quando il relativo schema SQL è compatibile.

Dopo un rollback a livello applicativo, lo schema aggiuntivo potrebbe essere già stato sottoposto a commit.
Per un candidato corretto con **definizioni di migrazione identiche**, prepara un nuovo
binding dal piano applicato mantenuto:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La preparazione verifica i runtime sigillati originali, l'identità del database, l'ordine del registro,
i corpi delle migrazioni, i checksum e la cronologia completa di esecuzione. Mantiene la
baseline originale; i checksum legacy sconosciuti restano sconosciuti. L'applicazione del nuovo
binding acquisisce lo stesso lock di migrazione e non esegue alcun DDL quando l'espansione verificata
è già completa. Un piano non completato deve essere prima ripreso; una nuova
migrazione, una cronologia modificata o un runtime di rollback estraneo vengono rifiutati. Il piano originale
e la ricevuta restano disponibili per l'audit e il rollback.

Questo flusso di lavoro copre attualmente le espansioni PostgreSQL del master. Le transizioni SQLite dei nodi locali, le modifiche distruttive allo schema, i cambiamenti di ordine e le modifiche ai corpi delle migrazioni distribuite richiedono un rollout separato. Nessun endpoint pubblico della Console può eseguire piani di schema o artefatti locali.

## Aggiornamento del guardian {#updating-the-guardian}

`omnitron backend guardian` gestisce il guardian indipendentemente dalla selezione del backend e dall'execution owner. Per i servizi utente supportati e per i servizi di sistema Linux qualificati di proprietà di root, `omnitron backend guardian prepare` salva un piano e `omnitron backend guardian apply` lo applica o lo riprende:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passare a `guardian prepare` la radice del runtime sigillato, non la sua sottodirectory `packages/0/dist`. Quella directory compilata è l'input per `backend upgrade`; l'installer del guardian risolve i propri file dal manifest del runtime. Il rollback revisionato utilizza l'artefatto registrato per ciascun ruolo quando tali release differiscono.

Utilizzare un runtime di gestione che fornisca `--check`. Questo legge il piano preparato e ricontrolla il backend selezionato, l'owner, l'inventario, le operazioni in sospeso, la unit nativa e il confine di arresto Linux senza avviare la transizione. Verificare `phase: prepared` e `checked: true` prima dell'approvazione. Un piano completato restituisce la ricevuta precedente con `checked: false`, che non costituisce un nuovo controllo di idoneità. `apply` esegue nuovamente i controlli sotto il lease di installazione.

Dopo aver esaminato le evidenze correnti, applicare separatamente lo stesso piano.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se il launcher installato è precedente a questi comandi, invocare direttamente l'eseguibile `node` del candidato e `packages/0/dist/cli/omnitron.js`. La preparazione verifica e installa il runtime di gestione sigillato, registra il file della unit caricato e le identità correnti dell'owner e delle applicazioni, e salva un piano privato. Non arresta i servizi. Il record contiene la configurazione di supervisione originale e la unit per il ripristino; non pubblicarne il contenuto.

Il backend attivo fornisce il percorso del proprio socket pubblico tramite il suo servizio di controllo privato autenticato. La lettura di questa configurazione non richiede un certificato di ripristino. Con `backupHandoffProtocol: 1`, il piano registra anche gli esatti tentativi di backup di proprietà locale che la transizione può annullare. La preparazione e `--check` si limitano a ispezionare tali operazioni. Ripristini, esiti sconosciuti e operazioni prive di proprietà locale confermata restano elementi bloccanti.

`apply` passa i riferimenti revisionati al normale passaggio di consegne del backend. Prima della preparazione, e nuovamente rispetto al checkpoint congelato prima di ritirare il vecchio guardian, la transizione rivalida l'artefatto del backend selezionato e il contratto di adozione. Un tentativo già terminato viene osservato senza riesecuzione; un tentativo attivo nuovo o modificato richiede un nuovo piano. Dopo aver drenato i backup approvati, il backend ottiene il proprio checkpoint rigoroso e registra un intento di attivazione. Solo allora Omnitron arresta il job OS nativo del guardian, ne sostituisce la unit e la configurazione privata e avvia il nuovo guardian. La release esistente del backend viene ripristinata con una nuova epoca del controller. I processi dell'owner e delle applicazioni restano nel loro job separato. Le richieste CLI e Console vengono messe in pausa mentre il controllo del backend viene ripristinato.

Se la risposta della preparazione va persa, il piano rimane in stato `preparing` con un `prepareBinding` SHA-256 persistito che vincola l'ID del piano, l'hash del runtime, il PID, la revisione della selezione, la concessione del controller e i digest della configurazione (azzerato in caso di interruzione). La prosecuzione dello stesso piano deve osservare il ticket originale del controller e un binding corrispondente; non ripete mai una preparazione priva di riscontro né deduce il successo da una risposta mancante.

Un pool può riciclare un worker mentre un piano attende revisione. Se il controllo in sola lettura rifiuta un inventario modificato prima del ritiro, preparare un nuovo piano ed esaminare le nuove evidenze di PID e inventario. Conservare la vecchia ricevuta. Una modifica avvenuta dopo l'avvio della transizione richiede l'ispezione della fase e del checkpoint originali.

Il piano è riprendibile: eseguire lo stesso comando `apply` dopo un'interruzione del coordinatore. Rifiuta unit modificate, un owner diverso, un inventario delle applicazioni modificato o un'attivazione in conflitto. Un piano completato restituisce la ricevuta originale senza avviare un altro processo; usare `omnitron backend status` per lo stato corrente. Per tornare a un guardian precedente, preparare un nuovo piano per il relativo runtime sigillato conservato. Non viene eseguita alcuna migrazione del database e i controlli di compatibilità del backend candidato restano attivi.

La sostituzione del guardian supporta i servizi utente launchd/systemd e i servizi di sistema Linux di proprietà di root con una unit caricata e arrestabile in modo indipendente. Per l'ambito di sistema, la preparazione verifica la unit installata, il relativo eseguibile, la propagazione dell'arresto, gli hook e i drop-in. `apply` ricontrolla tali proprietà e preserva l'account, l'ambiente e la directory di lavoro della unit. Preparare e revisionare un piano del guardian separato per le installazioni precedenti al passaggio di consegne recintato della flotta. L'aggiornamento del runtime dell'execution owner richiede comunque una finestra di manutenzione delle applicazioni.

Su Linux, il cgroup completo del guardian deve contenere solo il guardian e il backend registrati, senza discendenti occupati. Un rifiuto segnala il gruppo relativo e i PID attesi/osservati separatamente dallo stato congelato o ambiguo del gruppo. Un'ispezione dello stato di salute può avviare brevemente un altro processo nel gruppo radice. Durante la preparazione, Omnitron può attendere fino a 1,5 secondi tra un'ispezione completa e l'altra quando entrambi i processi originali sono presenti. Verifica gli stessi tempi di vita dei processi e accetta il piano solo dopo che il processo aggiuntivo è uscito. Se il rifiuto persiste, ispezionare i PID segnalati. Un processo mancante, un discendente occupato o uno stato ambiguo del gruppo fanno fallire l'ispezione. La revisione e l'applicazione controllano immediatamente l'ambito corrente, incluso il controllo prima di arrestare la unit.

Il kernel definisce `cgroup.procs` come un insieme non ordinato di processi e può ripetere un PID durante una lettura. Il lettore normalizza l'ordinamento e le voci ripetute mantenendo il rifiuto rigoroso di processi aggiuntivi o mancanti. I tempi di vita dei processi, le identità degli eseguibili e l'appartenenza al cgroup vengono verificati due volte in modo indipendente; la normalizzazione non deroga a tali controlli. Vedere l'[interfaccia Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Il monitor del checkpoint di ripristino riprova una sola volta dopo 250 ms quando incontra uno snapshot occupato. Questo evita di campionare ripetutamente un breve drenaggio delle metriche nella stessa fase di un periodo condiviso di cinque secondi. Un owner occupato non viene mai certificato: generazione del controller, operazioni in corso e revisione della proprietà devono comunque concordare. Uno stato persistentemente occupato rimane `pending` e l'arresto del monitor annulla il nuovo tentativo pianificato.

## Confini di arresto dell'owner {#owner-shutdown-boundaries}

L'aggiornamento dell'owner è un'operazione di manutenzione separata dal passaggio di consegne del backend. Drenare le applicazioni tramite il servizio di controllo privato dell'owner, verificare che i relativi PID siano terminati, richiedere l'arresto controllato dell'owner e attendere la sua ricevuta durevole di arresto pulito prima di scaricare o sostituire il servizio nativo. Un timeout corrisponde a una transizione fallita; non avviare un secondo owner né proseguire con l'host successivo.

Le nuove unit systemd dell'owner utilizzano `SendSIGKILL=no` mantenendo il proprio cgroup e `Restart=no`. Un timeout di arresto lascia i processi irrisolti per un ripristino esplicito; non autorizza una terminazione forzata. Le unit già installate mantengono le vecchie impostazioni fino a un aggiornamento revisionato della unit. launchd mantiene il proprio timeout finito a livello di OS: completare l'arresto controllato privato prima di scaricare il job, anziché impostare un timeout infinito di arresto di sistema.

L'owner registra le fasi di arresto (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Gli errori di arresto delle applicazioni non saltano il tentativo finale di terminazione del process manager. Qualsiasi arresto fallito di un'applicazione, drenaggio del manager, terminazione o passaggio di persistenza impedisce una ricevuta pulita; chiamate ripetute di arresto mantengono tale esito fallito. I tempi di vita dei PID nativi e i gruppi di processi vuoti devono comunque essere verificati in modo indipendente. La chiamata pubblica `stopAll` delle applicazioni lascia utilizzabile il manager; solo l'owner/ciclo di vita esegue il proprio arresto terminale. Conservare la ricevuta non pulita e il journal nativo. Il ripristino richiede prove relative al tempo di vita dell'owner registrato, all'inventario delle applicazioni arrestate e ai gruppi di processi OS vuoti; la sola modifica di una ricevuta non costituisce mai una prova. Conservare tali evidenze e la ricevuta originale quando si registra una riconciliazione esplicita.

La riconciliazione esplicita da crash supporta launchd su macOS e i servizi di sistema systemd su Linux. La CLI sigilla l'osservazione nativa prima di un drenaggio approvato separatamente, quindi la verifica nuovamente prima di emettere una conferma monouso. La preparazione richiede che tutte le identità precedenti registrate dell'owner risultino terminate e che non vi sia alcun socket dell'owner attivo. Un backend/guardian superstite e il relativo socket restano nell'inventario sigillato; non impediscono la preparazione di un piano revisionabile. Devono essere arrestati, insieme a tutti i processi applicativi e ai socket registrati, prima della conferma. La preparazione non autorizza mai un drenaggio né avvia un nuovo owner. L'owner sostitutivo verifica le stesse evidenze sotto un lock del kernel su descrittore ereditato (`lockf` su macOS, `flock` su Linux). L'uscita dell'helper lascia il lock mantenuto da Node; la morte del processo lo rilascia senza eliminazione di file di lock obsoleti. La ricevuta non pulita originale rimane intatta e un record durevole di consumo impedisce il replay tra pubblicazioni interrotte della conferma.

Le evidenze macOS vincolano il dominio launchd e l'UUID della sessione di avvio, le identità di nascita dei PID, i discendenti osservati, i gruppi di processi conservati e i socket Unix della directory di esecuzione. Includono anche i worker non Node. Le barriere dell'host e del tempo di vita dei processi condividono lo stabile `kern.bootsessionuuid`; la variazione del testo legacy `kern.boottime` non è mai prova di un riavvio. Una ricevuta legacy sporca viene conservata e può essere vincolata all'UUID corrente solo mediante riconciliazione sigillata esplicita. Le ricevute legacy di arresto pulito restano valide per il normale avvio; l'assemblaggio dei log conserva i writer legacy attivi non comparabili. Le nascite dei processi vengono raccolte in UTC tramite un unico contratto di identità condiviso per il ripristino dei log, le evidenze native dell'owner e il coordinamento del rollout. Un'identità legacy in ora locale resta ambigua finché il relativo PID è vivo; modificare il fuso orario dell'osservatore non può dimostrare la morte del processo né rilasciare una barriera di aggiornamento. I nuovi piani di ripristino macOS utilizzano il protocollo 2, quindi gli strumenti di ripristino precedenti li rifiutano anziché interpretare erroneamente l'identità UTC. Utilizzare lo strumento di ripristino e l'owner correnti per un piano di questo tipo; un owner legacy richiede una procedura di ripristino compatibile revisionata separatamente. I journal di rollout mantengono un campo di nascita legacy nullo accanto al tempo di vita canonico in modo che i backend più vecchi mantengano conservativamente un writer attivo durante il rollback. A differenza dei cgroup Linux, i gruppi di processi non possono rivelare un processo non registrato che si è staccato ed è stato riassegnato a un altro genitore prima dell'osservazione. Fornire la coorte registrata completa e verificare in modo indipendente il drenaggio; osservazioni native incomplete rifiutano il ripristino. Il ripristino non invia mai segnali ai processi né ne adotta gli handle. Vedere la [procedura di ripristino CLI](./cli.md#recover-after-an-execution-owner-crash).

## Modifica dell'instradamento dei log dell'owner {#changing-owner-log-routing}

Una unit launchd generata dall'attuale Omnitron conserva lo stdout strutturato insieme allo stderr; systemd utilizza il journal nativo. Vedere [journal dell'owner e del supervisor](./observability.md#owner-and-supervisor-journals) per i percorsi e i confini di conservazione. Le unit launchd generate in precedenza possono contenere ancora `StandardOutPath=/dev/null`.

Per una correzione relativa esclusivamente al logging, mantenere esattamente lo stesso runtime dell'owner, eseguibile Node, argomenti, ambiente e policy di riavvio. Eseguire il backup della unit installata e modificarne soltanto la destinazione stdout. Preparare il rollback prima di scaricare il job: la sola modifica di un plist su disco non corregge lo stdout dell'owner attivo. Arrestare in modo controllato il backend e l'owner, verificare la ricevuta di arresto pulito dell'owner, ricaricare il job corretto, quindi ripristinare il backend e l'inventario esatto delle applicazioni. Confermare che i nuovi record JSON e lo stderr raggiungano la destinazione. Se l'avvio o la salute delle applicazioni fallisce, arrestare in modo controllato i job candidati e ricaricare la unit salvata con lo stesso runtime fissato. Preservare i database e i dati degli esperimenti; non ripristinare uno snapshot obsoleto del database sopra nuove scritture. Un arresto incerto dell'owner richiede una riconciliazione, non l'avvio automatico di un secondo owner.

## Client RPC a lunga durata {#long-lived-rpc-clients}

Il backend si riconnette anche al proprietario di esecuzione residente dopo un'interruzione del socket privato. Ogni connessione ricontrolla la proprietà e i permessi del socket, quindi verifica l'identità del proprietario prima di inviare cursori di eventi trattenuti, conferme di ricezione o mutazioni. Un proprietario diverso non viene mai adottato automaticamente. Il polling di osservazione utilizza un proprio trasporto con una scadenza di richiesta di quattro secondi; una richiesta di monitoraggio lenta non può accumulare poll abbandonati né interrompere un'operazione applicativa di lunga durata. Un errore di conferma genera una diagnostica separata rispetto a un errore di osservazione. Entrambi si risolvono una volta che l'operazione corrispondente ha successo.

Le richieste di osservazione concorrenti condividono la stessa operazione in sospeso. L'attivazione del replay attende tale operazione, incluse la persistenza e la conferma di ricezione, invece di terminare anticipatamente perché un poll periodico è già in esecuzione. Una scrittura o una conferma non riuscita lascia comunque i record nel journal del proprietario e genera la diagnostica di consegna; il completamento della sola osservazione non costituisce prova di consegna durevole.

I client restituiti da `createDaemonClient()` e il client TCP della flotta si riconnettono alla chiamata successiva dopo una disconnessione del backend. Gli handle dei servizi ottenuti con `client.service(name)` rimangono utilizzabili: ogni chiamata risolve il servizio rispetto alla connessione corrente. Netron continua a gestire discovery, serializzazione, proprietà remote e trasporto su stream.

Chiamate ripetute o concorrenti a `Netron.connect(address)` condividono un unico peer persistente su quell'istanza. Una sostituzione esplicita annulla una riconnessione pianificata obsoleta. Principal separati o connessioni con proprietà indipendente richiedono istanze Netron separate con ID univoci.

Gli handshake del trasporto binario hanno una durata limitata. La disconnessione rifiuta immediatamente una connessione non completata; l'arresto di Netron annulla gli handshake in sospeso e i timer di riconnessione. Una disconnessione tardiva proveniente da una connessione precedente non può rimuovere un peer sostitutivo con la stessa identità.

Un'invocazione già inviata quando la connessione cade viene rifiutata immediatamente con `TransportLostError`, includendo il relativo `pendingPacketId`. Si tratta di un esito sconosciuto, non di un timeout della richiesta. **Non viene mai rieseguita automaticamente:** una risposta mancante non dimostra che una mutazione non sia stata committata. Ispezionare l'ID dell'operazione o lo stato corrente prima di decidere se inviarla nuovamente. Gli stream attivi e i riferimenti appartenenti alla vecchia connessione devono essere riaperti dal rispettivo consumer.

Durante un passaggio di consegne ordinato, le nuove richieste e i nuovi task ricevono un rifiuto esplicito `SHUTTING_DOWN` mentre il lavoro già ammesso viene drenato. Una disconnessione forzata può comunque rendere indisponibile una risposta. La consegna persistita di log e metriche segue un protocollo separato: journal e outbox conservano gli ID originali fino alla conferma del commit sul database, in modo che le conferme perse possano essere riprodotte in sicurezza. Consultare [acquisizione, persistenza e replay](./observability.md#capture-persistence-and-replay). Le chiamate RPC generiche, gli stream attivi e gli handler di eventi arbitrari non acquisiscono la consegna durevole da una riconnessione del trasporto.

Aggiornare i consumer a lunga durata a questo client prima di fare affidamento sulla sostituzione del backend. L'aggiornamento del backend non può sostituire il codice client già caricato in un altro processo; i consumer meno recenti che mantengono un proxy di servizio raw richiedono un riavvio controllato separato con la dipendenza aggiornata. Fissare tale dipendenza indipendentemente dal backend, specialmente per le applicazioni con controlli di integrità runtime registrati.

## Sonde socket di breve durata {#short-lived-socket-probes}

Titan PM controlla i vecchi file socket Unix prima di valutarne la rimozione. Una connessione attiva rimane aperta fino al primo saluto del server, all'EOF o a una scadenza limitata di 250 ms; solo un `ECONNREFUSED` esplicito su un vecchio percorso privo di proprietario consente la rimozione. Questo evita di chiudere immediatamente prima che un'applicazione trattenuta invii il proprio saluto durante l'avvio del backend.

Netron annulla inoltre un saluto non ancora inviato quando la connessione si chiude e osserva il risultato della scrittura. Una chiusura prevista pre-handshake è un evento di debug; un errore di scrittura su una connessione aperta è un errore con `connectionId`, trasporto e `phase: handshake`. Non sopprimere tutti gli errori di scrittura del trasporto: una RPC applicativa non riuscita richiede una propria valutazione della consegna.

## Operazione interrotta {#interrupted-operation}

Controllare l'errore del comando originale e la directory di esecuzione privata prima di intervenire. Non stampare né pubblicare mai il contenuto dei checkpoint: includono la configurazione risolta e le variabili d'ambiente.

| Stato | Azione |
| --- | --- |
| Necessario stato in sola lettura mentre l'RPC pubblico è down | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` segnala fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` o `unconfirmed`) senza mutare lo stato |
| Preparato, il backend originale non si è ritirato | `omnitron backend abort /absolute/private/handoff-ID.json` lo riprende |
| Backend ritirato o candidato non riuscito; nessun backend è attivo | `omnitron backend recover /absolute/private/handoff-ID.json` ripristina l'artefatto precedente con una nuova epoca |
| Il successore è pronto, ma la pubblicazione della selezione è stata interrotta | `backend recover` valida il suo artefatto, proprietario, epoca e inventario, quindi riconosce quel processo esistente |
| Blocco `prepared` utente macOS gestito dopo che la sorgente ripristinata ha pubblicato `ready` ed è uscita | `omnitron --json backend recover --certified-source --check`, quindi `--review <sha256>` per archiviare il blocco non confermato e autorizzare la continuazione sulla stessa release |
| Il marcatore del backend appartiene a un processo attivo non correlato o al backend attivo originale | Il ripristino rifiuta il subentro; ispezionarlo o interrompere una preparazione che non si è ritirata |
| Il proprietario è morto, l'inventario è cambiato o il checkpoint è obsoleto | Il ripristino automatico viene rifiutato; riconciliare lo stato effettivo dell'applicazione prima di pianificare la manutenzione |
| Il commit del journal è incerto | Il ripristino legge il grant durevole prima di preparare un'altra epoca |

I checkpoint di ripristino descrivono una specifica sostituzione, non un backup continuamente aggiornato dello stato del progetto. Non devono essere riprodotti dopo modifiche non correlate alla configurazione o alle applicazioni.

Per le installazioni utente macOS gestite in cui il backend precedente è uscito mentre il proprietario è rimasto in `prepared`, il ripristino della sorgente preparata richiede un guardian sostitutivo che annunci `preparedSourceRecoveryProtocol: 1`. La sostituzione del guardian verifica sia il PID uscito sia la supervisione launchd scaricata tra `bootout` e `bootstrap`, e registra `started` prima di `bootstrap` in modo che la ripresa di un passaggio interrotto non emetta mai chiamate `bootout` o `bootstrap` duplicate. In presenza di un blocco durevole, il guardian annulla solo l'esatto ticket originale non committato e richiede un ticket sostitutivo con il proprio `controllerId` persistito anziché ritentare una conferma persa.

Quando si verifica l'infrastruttura ripristinata su un passaggio di consegne `preparedSource`, una sonda di integrità Docker bloccata per timeout (`exitCode: -1`) può essere sostituita da una sonda successiva superata (`exitCode: 0`) solo per l'identico ID container, `startedAt`, stato running/healthy e timestamp strettamente crescenti. `omnitron backend installation --recovery` separa i controlli dell'ambiente dai controlli dello scrittore e segnala le categorie `stateMismatch` esatte (`readiness`, `probe-identity`, `probe-time`, `state` o `missing`). Durante la continuazione `--certified-source`, la rotazione del pool di worker è consentita solo quando appartenenza alle applicazioni, generazioni, watch e conteggi dei worker corrispondono e l'adozione dell'infrastruttura nativa viene riverificata.

## Diagnostica e accesso {#diagnostics-and-access}

`omnitron status --json` include `execution`; `omnitron backend status --json` segnala PID/identità del proprietario, epoca del controller, fase, età dell'osservazione e fattori bloccanti. Una connessione del proprietario mancante rende sconosciuto lo stato dell'applicazione. Il backend non deduce che le applicazioni si siano arrestate da un errore del canale di controllo. `execution.connection` segnala `connected`, `unavailable` o `owner-changed`, il timestamp dell'ultima osservazione riuscita e un errore concreto. Un'osservazione più vecchia di cinque secondi risulta non disponibile ancor prima che una richiesta fallita ritorni. `omnitron backend status` utilizza l'endpoint indipendente di stato del controllo se l'inventario delle applicazioni non può essere letto. Console Settings → General mostra le stesse informazioni di connessione e il PID del guardian di supervisione indipendente; la sua barra di stato contrassegna come obsoleti i conteggi delle applicazioni trattenute e verifica la raggiungibilità del backend in modo indipendente.

Quando sia il proprietario sia il backend contengono `df0cf685`, i poll di stato ordinari e i controlli del passaggio di consegne scambiano identità di processo, stato di salute e cursori degli eventi. Una richiesta dell'output recente di un'applicazione ne legge la coda su richiesta. Durante un aggiornamento progressivo (rolling upgrade), un peer più vecchio continua a utilizzare l'inventario completo. Il normale comando `omnitron logs` continua a leggere i record acquisiti, inclusa la cronologia trattenuta.

Il buffer limitato di osservazione live del proprietario conserva 10.000 eventi. Non è l'archivio durevole dei log. Coppie proprietario/backend aggiornate acquisiscono record applicativi completi in un journal SQLite privato, quindi confermano ID esatti e contenuto solo dopo il commit su database e la proiezione su file. `capture: legacy-owner` identifica il percorso volatile precedente, i cui messaggi di log live possono essere troncati a 4.096 caratteri; un aggiornamento del solo backend non può correggerlo. Le osservazioni live non confermate possono essere riprodotte dopo la sostituzione e l'overflow del buffer rimane una diagnostica visibile. Utilizzare [stato di ingestione](./observability.md#interpreting-diagnostics) e le ricevute di replica per valutare la consegna durevole indipendentemente dal buffer live.

I ruoli umani viewer, operator e administrator, oltre all'identità esplicita mesh observer, possono leggere lo stato del backend. L'attivazione degli artefatti richiede il socket Unix locale dell'amministratore. Gli amministratori HTTP non possono ottenere quell'indirizzo di controllo privato. Netron applica la policy dei metodi per l'identità del chiamante. La CLI locale utilizza l'identità dell'amministratore autorizzata dal sistema operativo sul socket Unix. Console utilizza l'account autenticato su HTTP e WebSocket. I percorsi degli artefatti eseguibili sono accettati solo attraverso l'interfaccia amministrativa locale.

La topologia locale delle applicazioni rimane nel proprietario. I trasporti pubblici del backend si riconnettono attraverso un aggiornamento. I consumer esterni diretti dei servizi applicativi esposti sul precedente trasporto Netron del demone non vengono inoltrati automaticamente al proprietario; validare tali integrazioni prima di abilitare l'esecuzione residente.

`OMNITRON_HOME=/absolute/instance` seleziona una directory di stato del demone isolata per i test o per un'istanza configurata separatamente. I container Console hanno un nome specifico per l'istanza e un'etichetta di proprietà; l'istanza predefinita conserva `omnitron-nginx`. Un container legacy deve dimostrare la proprietà tramite il proprio mount di configurazione prima di poter essere sostituito o arrestato. L'arresto di un'istanza senza Console abilitata non rimuove mai un container Console. I percorsi delle applicazioni e l'infrastruttura dello stack non vengono rimappati; restano comunque necessari listener distinti e una configurazione dell'infrastruttura dedicata. Non modificare la variabile `HOME` della shell per isolare un demone.

## Aggiornare un parco di backend gestiti {#upgrade-a-fleet-of-managed-backends}

Un controller standalone può distribuire e attivare un backend Omnitron su un massimo di 128 server Linux remoti registrati con supervisione systemd indipendente. Tutti i target devono disporre di una chiave host SSH fissata, di un execution owner integro e di un guardian che annunci `kernelHandoff@1`. Il controller aggiorna i server nell'ordine richiesto e verifica ciascun handoff prima di contattare il server successivo per l'attivazione. I processi applicativi restano associati al loro owner esistente.

La pianificazione del parco server esegue il normale `backend upgrade --check` del candidato su ciascun nodo. CLI, Console e aggiornamento locale utilizzano quindi gli stessi contratti di ownership, l'ambito del database attestato e le stesse regole di compatibilità delle migrazioni. Un worker standalone verifica il proprio registro SQLite; un controller o un worker registrato verifica anche il registro PostgreSQL. Metadati di checksum compatibili richiedono un guardian in grado di verificarli. Le modifiche effettive allo schema continuano a richiedere la transizione separata del database; l'aggiornamento del parco non applica migrazioni né aggira un rifiuto del guardian. Il supervisore rivalida le identità del candidato e del runtime attivo durante l'applicazione del piano esaminato.

Per un guardian meno recente, qualifica la sua transizione su Linux nativo prima della finestra di manutenzione. Esegui la fixture del repository su un host nativo isolato oppure utilizza il workflow **Qualify a managed backend handoff** con i commit completi della versione attiva e del candidato e la versione esatta di Node di destinazione. La pubblicazione su GitHub e npm non è necessaria per la qualificazione da sorgenti locali verificate. Il risultato deve identificare esattamente gli artefatti e i ruoli di runtime sottoposti a test; un test basato solo su container non qualifica la supervisione nativa dei servizi. Il test avvia un'applicazione, sostituisce il guardian, verifica l'identità dell'owner ed esercita un aggiornamento e un rollback del backend controllando le richieste e i log dell'applicazione.
Lo scenario nativo completo aggiorna prima il guardian, poi verifica la sostituzione e il rollback del backend sotto quel guardian, il ripristino da crash e il rollback del guardian con un coordinatore interrotto. Lo scenario separato `--backend-only` mantiene deliberatamente il guardian originale e qualifica solo quell'operazione più ristretta.

La stessa fixture nativa qualifica anche la sostituzione di un execution owner con `--owner-roundtrip`. Verifica che il footprint esaminato contenga esattamente la propria applicazione contatore privata e nessun container di proprietà, quindi utilizza il normale arresto dello stack vincolato al digest. La stessa operazione funziona sia con il vecchio backend mantenuto sia con il candidato; questa fixture non qualifica l'estensione separata di conservazione dell'infrastruttura. Conferma lo spegnimento pulito del vecchio owner, seleziona il candidato tramite la CLI pubblica e riavvia servizi di test univoci del sistema operativo. Lo stack deve rimanere fermo fino a un avvio esplicito. La fixture ripete la sequenza per il rollback, confronta esattamente il journal delle migrazioni esistente e verifica che ogni processo di test registrato sia terminato. Il journal del produttore viene confrontato con le righe di log persistenti in SQLite attraverso entrambi i cambi di owner: timestamp e testo su più righe devono corrispondere, senza perdite né duplicati. Ciascun servizio privato Linux di owner/guardian è limitato a 2 GiB di memoria, una CPU e 128 task, inclusi i suoi processi discendenti.
Questo scenario richiede una pausa dell'applicazione in un'installazione reale; un handoff del backend riuscito non qualifica la sostituzione dell'owner.

L'execution owner, il guardian e il backend attivo possono utilizzare tre runtime diversi. Osserva ogni ruolo in modo indipendente e qualifica la combinazione esatta con `--initial-guardian` e `--initial-backend`; entrambi utilizzano per impostazione predefinita l'artefatto dell'owner se omessi. Il rollback ripristina ciascun ruolo originale. Ad esempio, dalla root del repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Per esercitare uno stack di sviluppo e una release applicativa fissata attraverso la stessa sostituzione dell'owner, aggiungi `--application-sdk <installed-package>` e `--application-sdk-commit <full-sha>` al comando. Ricava lo SHA dalla release applicativa esaminata. Prima di creare i servizi, la fixture verifica il nome del pacchetto installato, il timbro di build pulita e il commit. Il risultato registra il commit del framework applicativo insieme al commit e all'hash dell'artefatto dell'execution owner. Questo supporta un SDK applicativo rilasciato in modo indipendente dal controller.

Utilizza artefatti usa e getta sigillati e compilati per l'host e per la sua esatta versione di Node. La fixture utilizza dati applicativi privati e job launchd/systemd univoci. Linux richiede i permessi per creare i propri servizi di sistema isolati. La qualificazione nativa su GitHub include la sostituzione dell'owner e il rollback con la versione precedente e quella candidata selezionate; un owner attivo con versione separata richiede comunque la verifica della propria combinazione esatta di ruoli prima dell'attivazione.

Per un progetto che necessita di un controller MASTER, usa la stessa fixture con `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Questa è una modalità separata da `--owner-roundtrip` e `--backend-only`. Il file JSON deve essere di tua proprietà, un file regolare, con permessi 0600 e contenere valori espliciti `port` e `httpPort`. Prepara un database PostgreSQL loopback separato e passane l'URL come `OMNITRON_DATABASE_URL`. Lo scenario esporta `managedMasterScenario(context)`, usa `context.createClient()` per i servizi pubblici, registra i propri PID figli con `context.track(...)` e restituisce `{ success: true }` solo dopo il superamento delle asserzioni. La fixture comune gestisce il ciclo di vita nativo e la pulizia di owner/guardian; lo scenario non deve avviare un altro demone anonimo né duplicare le migrazioni. Le fixture esterne di database/store restano responsabilità del chiamante. Un `DOCKER_HOST` Unix esplicito viene inoltrato al runtime nativo azzerando i selettori di contesto/TLS Docker concorrenti.

I file unit del sistema operativo della fixture vengono creati in modo esclusivo e tracciati per identità, contenuto e permessi. Un piano del guardian verificato autorizza solo la propria sostituzione esatta; la pulizia rifiuta un file sostituito. Questo protegge i servizi non correlati anche quando la configurazione o la transizione vengono interrotte. Si tratta di strumenti di qualificazione isolati, non di un percorso alternativo di attivazione in produzione.

Una sonda di disponibilità fallita registra la propria fase di transizione, i risultati e le durate separati di HTTP e owner-RPC, le identità dei processi restituite e il ritardo dell'event loop dell'osservatore. Ispeziona `availability-probe-failed` nell'output dell'esecuzione e `probe-failures.jsonl` nella directory conservata della fixture. L'applicazione segnala anche scritture lente dell'evidenza di log attesa dalla fixture. `availability-final` e il file conservato `availability-summary.json` mantengono i conteggi delle sonde anche quando una fase successiva fallisce. Il coordinatore interrotto conserva il proprio stdout, stderr ed errore terminale in `coordinator-result.json`; il suo budget di checkpoint di 180 secondi include la verifica completa degli artefatti. Un errore di un processo figlio viene segnalato immediatamente anziché essere ritentato come controllo di readiness. Le scadenze delle sonde HTTP e RPC restano invariate. Un errore di disponibilità respinge comunque la qualificazione anche quando le transizioni del ciclo di vita riescono; la conservazione completa dei log è un controllo separato.
Usa la [procedura di transizione del guardian](#updating-the-guardian) per l'installazione una tantum. L'handoff del parco server inizia solo dopo che il guardian supporta il protocollo. Il primo runtime di gestione deve essere installato tramite un percorso nativo qualificato separatamente, anziché chiedere a un guardian più vecchio di eseguire un handoff del parco non supportato.

### Pubblicare il batch sul controller {#publish-the-batch-to-the-controller}

Compila e qualifica lo stesso commit Git pulito per ciascuna architettura Linux distinta e versione esatta di Node presente nel parco server. Importa le directory sigillate sotto l'account del demone del controller. Una pipeline di rilascio può eseguire questo passaggio una sola volta per variante. Più server possono riutilizzare una stessa build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Il catalogo privato registra il commit sorgente, la piattaforma e la versione di Node di destinazione, lo SHA-256 del runtime, lo SHA-256 dell'archivio compresso e il conteggio dei byte. Un'importazione ripetuta della stessa build è sicura. Un runtime diverso per lo stesso commit e target richiede la risoluzione della discrepanza di build. Il publisher può ammettere architetture esterne senza eseguire il binario Node contenuto. Solo il publisher locale può fornire percorsi del filesystem.

Il nodo ricevente convalida le voci dell'archivio prima dell'estrazione e ripristina i permessi di ciascun file regolare convalidato prima di verificare l'hash del runtime sigillato. I bit di eseguibilità restano identici anche quando il servizio utilizza `umask 077`; il ricevente non modifica la maschera a livello di processo. I bit di modalità speciali, le voci scrivibili da gruppo/altri, i collegamenti esterni alla struttura convalidata dell'archivio e i cambi di proprietà vengono rifiutati. La distribuzione non modifica il runtime selezionato né avvia un backend.

### Distribuire, esaminare e attivare {#distribute-review-and-activate}

Per un canary seguito dalla produzione, sostituisci il commit effettivo di 40 caratteri e i nomi dei nodi registrati. Senza argomenti di nodo, il controller seleziona tutti i nodi remoti registrati in ordine di nome. Il controller locale dispone della propria procedura di handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Per un batch qualificato in una finestra pianificata, distribuzione, qualificazione e attivazione possono essere richieste con un unico comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Con `--stage`, il controller abbina ciascun runtime attivo a una variante esatta del catalogo, la trasferisce tramite la connessione SSH registrata e chiede all'installazione ricevente di verificarla e archiviarla. Lo staging preserva la selezione attiva. Ometti `--stage` per ispezionare le build già installate tramite `omnitron backend install <runtime>`. Un singolo target bloccato impedisce l'attivazione dell'intero piano. Un piano riuscito registra esattamente l'artefatto di rollback, il candidato, la revisione della selezione corrente, il PID del backend, l'owner e l'inventario delle applicazioni. Vincola inoltre il digest della configurazione effettiva e gli ID e le revisioni esatti delle operazioni di backup. CLI e Console mostrano tali permessi di annullamento prima dell'applicazione; gli archivi di backup completati vengono conservati.

Nella Console, apri **Nodes → Managed backend updates → Plan update**. Scegli un commit del catalogo e seleziona i server nell'ordine canary, oppure scegli esplicitamente **All registered remote nodes**. Una selezione vuota non autorizza l'intero parco server. Abilita **Stage from controller catalog** se è richiesta la distribuzione. Esamina i risultati per ciascun server e scegli **Apply reviewed plan**. Il parametro `?rollout=<plan-id>` dell'URL Nodes e `fleet rollout status <plan-id>` si riferiscono alla stessa operazione persistita. CLI e Console mostrano lo stato complessivo del batch e l'esito di ciascun target. Se la preparazione è bloccata, ispeziona il target interessato nella Console oppure il relativo `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Il motivo descrive il controllo non superato. Ad esempio, se il guardian segnala un'operazione in corso, ispeziona tale operazione prima di preparare un nuovo piano. La ricevuta originale rimane disponibile sotto il proprio ID.

Il pannello avanzato del bundle sorgente del workspace segnala un'operazione legacy separata.
Dopo ciascun handoff riuscito, il controller verifica la readiness dell'applicazione e l'identità dell'owner e prosegue con il server successivo. Se la tua procedura di accettazione richiede anche l'avanzamento di un watermark di replica, il buon esito di una transazione pubblica o l'ispezione del risultato da parte di un operatore, usa un piano dedicato per il canary. Completa tale verifica prima di inviare un secondo piano per i server rimanenti. Le sessioni amministrative possono preparare, avviare e riconciliare un rollout. L'accesso in lettura consente a operatori e visualizzatori di seguire l'avanzamento. Ogni operazione sul server riverifica l'autorità dell'amministratore che l'ha avviata.

Una rotazione sana del pool può modificare un PID o un digest dell'inventario dopo la qualificazione. Se l'invio non è ancora iniziato, crea un nuovo piano ed esamina le nuove identità. Conserva la ricevuta originale a fini di audit. Un rifiuto per stato obsoleto non è prova che un'attivazione sia avvenuta o che sia stato eseguito un rollback. Dopo l'invio, ispeziona l'ID originale. Segui un'operazione ancora in corso e riconcilia un esito incerto prima di creare un altro piano.

Il ripristino automatico segue la concessione verificata del controller del successore e preserva la configurazione esaminata. Il suo elenco di annullamento è vuoto: il rollback non può annullare i backup avviati dopo la revisione originale. Un nuovo tentativo attivo deve terminare prima che il rollback possa completare lo svuotamento. I piani storici privi di ammissione dei backup esaminata restano leggibili, ma non possono essere attivati; prepara un nuovo piano per il protocollo corrente.

### Ripristinare un nodo accettato {#reverse-an-accepted-node}

Ripristinate un target sano accettato con successo utilizzando un nuovo ID di piano. Specificate esattamente un nodo e usate il suo commit sorgente precedente completo. Il runtime conservato è già installato, quindi omettete `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Esaminate il JSON prima dell'applicazione. Verificate che vi sia esattamente un target pronto e che l'identità e il PID del proprietario siano invariati. Il valore `previous` deve corrispondere al runtime accettato. Il valore `candidate` deve corrispondere allo SHA-256 completo salvato per quel nodo nella ricevuta di avanzamento. Il JSON espone gli hash completi.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se la readiness si è degradata, interrompete ulteriori aggiornamenti ed esaminate selezione, proprietario e inventario. Riconciliate prima eventuali ricevute incerte. La riconciliazione osserva l'esito senza annullarlo. Un piano di ripristino rifiutato richiede una procedura di ripristino con fencing esaminata separatamente.

### Seguire un batch o recuperare un passaggio di consegne interrotto {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La pianificazione restituisce un ID mentre la qualificazione prosegue. Con `--apply`, la CLI attende la qualificazione prima di inviare l'identità esaminata. Usate `--json` per l'automazione e `--request-id <uuid>` quando un chiamante necessita di una pianificazione idempotente. Lo stesso ID vincola il commit richiesto, la selezione dei nodi e la scelta di staging. La chiusura di un client dopo l'invio lascia il lavoro accettato sul controller.

In caso di errore di attivazione, il controller interrompe l'invio ai nodi successivi e registra l'esito osservato. Prima dell'invio, un rifiuto lascia in esecuzione l'istanza corrente. Un target `failed` può descrivere un runtime originale, un PID e una revisione di selezione invariati. Un target `rolled-back` richiede la prova dell'avvenuta attivazione seguita dal ritorno al runtime precedente fissato. La semplice presenza dell'artefatto precedente non dimostra un rollback.

Un candidato confermato con readiness fallita può essere restituito quando il guardian verifica ancora la titolarità. I nodi completati con successo in precedenza mantengono le rispettive versioni accettate. Un batch può quindi risultare `failed` mentre un target precedente è `succeeded` e i target successivi non sono mai stati inviati. CLI e Console conservano questi esiti per singolo target, incluso il risultato autorevole della riconciliazione finché una lettura successiva non è disponibile.

Una ricevuta `uncertain` successiva all'invio blocca un nuovo rollout finché la riconciliazione non verifica le evidenze dal vivo. La riconciliazione osserva il nodo senza rieseguire il passaggio di consegne né riparare un'applicazione non sana. Se non è possibile dimostrare l'identità, l'operazione rimane incerta. Dopo aver esaminato un risultato terminale, create un nuovo piano per eventuali nodi rimanenti.

I cluster multi-controller con elezione del leader richiedono il fencing lato destinatario tra i leader; questo flusso di lavoro rifiuta l'invio in tale configurazione. L'aggiornamento dell'execution owner, il cambio di versione di Node o l'applicazione di modifiche allo schema richiedono ciascuno una transizione qualificata separatamente. Il container locale della Console segue la procedura di pubblicazione del proprio controller.

### Conservazione del file di unità di servizio {#service-unit-file-preservation}

Il ripristino di systemd conserva il proprietario e i bit di permesso del file di servizio esaminato, anche in presenza di una umask di processo restrittiva. Scrive un file regolare temporaneo esclusivo, ne esegue il flush, ricontrolla l'identità e il contenuto originali, quindi sostituisce il file in modo atomico ed esegue il flush della relativa directory. La presenza di un collegamento simbolico su uno dei due percorsi o una modifica concorrente fanno rifiutare la sostituzione anziché seguire il collegamento.
