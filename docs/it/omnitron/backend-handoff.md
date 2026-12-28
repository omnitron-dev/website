---
id: "it/omnitron/backend-handoff"
slug: "/it/docs/omnitron/backend-handoff"
title: "Sostituzione del backend"
description: "Sostituire un control plane mentre un owner residente mantiene attivi i processi applicativi."
locale: "it"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "1c62a1ab46b304ea"
---

# Sostituzione del backend {#backend-replacement}

L'esecuzione residente separa il backend dal processo che detiene la proprietà delle applicazioni. `omnitron backend upgrade` sostituisce il backend mentre l'owner residente mantiene i PID delle applicazioni, i pool, le route della topologia locale, i watcher e l'acquisizione dei log su disco. Le richieste da CLI e Console vanno in pausa durante la sostituzione e si riconnettono successivamente; non si tratta di una disponibilità ininterrotta del control plane.

L'esecuzione residente è opt-in su POSIX. Supporta il funzionamento non gestito e servizi del sistema operativo separati per l'execution owner e il guardian del backend. Un layout legacy a servizio singolo viene rifiutato: il distacco di un processo figlio non stabilisce una proprietà di servizio indipendente. La sostituzione dell'owner o del suo runtime Node richiede comunque una finestra di manutenzione delle applicazioni.

Per un'introduzione visiva alla terminologia di owner, guardian, topologia dei nodi e Console,
inizia dalla [guida all'architettura](./architecture.md).

## Scegliere il meccanismo di aggiornamento {#choose-the-update-mechanism}

| Scopo | Punto di ingresso | Confine |
| --- | --- | --- |
| Aggiornare la supervisione locale, la Console e gli stack registrati | `runtime update prepare` / `apply` | Esamina il piano locale completo e può riavviare le applicazioni elencate; vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates). |
| Sostituire il backend residente locale | `backend upgrade <sealed-dist>` tramite il suo supervisore locale | Mantiene l'owner e i processi applicativi. Il fleet non può aggiornare il controller da cui è stato avviato. |
| Sostituire backend gestiti remoti | `fleet rollout` o Console **Nodi → Aggiornamenti gestiti del backend** | Utilizza build sigillate e una ricevuta condivisa e durevole tra CLI e Console. |
| Effettuare il bootstrap di un guardian indipendente precedente | `backend guardian prepare` nativo e `apply` revisionato | Una finestra separata e qualificata prima di utilizzare `kernelHandoff@1`. Mantiene il backend e l'owner selezionati. |
| Sostituire il bundle del workspace di un host accoppiato | `fleet upgrade` o Console **Avanzate · Aggiornamenti dei bundle sorgente del workspace** | Utilizza il contratto host/app legacy e può riavviare le applicazioni. Gli host supervisionati in modo indipendente richiedono il percorso gestito del backend. |

La prima transizione da un daemon accoppiato a un owner indipendente richiede comunque
una finestra di manutenzione delle applicazioni. Né un piano fleet né un aggiornamento del guardian
trasferiscono la proprietà delle applicazioni a un nuovo processo owner.

Per un aggiornamento del runtime locale, lo stato di salute di ciascuna applicazione registrato da `prepare` rimane
la soglia minima di accettazione fino ad `apply` e all'accettazione finale. Un nuovo controllo che rilevi uno stato di salute peggiore
rifiuta l'aggiornamento prima dell'ammissione o di modifiche ai processi e lascia intatto il piano
revisionato. Uno stato di salute migliore da solo non modifica il digest di revisione. Continuano ad applicarsi
i controlli su generazione, configurazione, ruolo di runtime e infrastruttura; una rotazione
dei worker può comunque invalidare la generazione o l'inventario revisionati.

L'accettazione finale copre tutti i ruoli, la readiness delle applicazioni, i watch dei sorgenti, gli avvii
mantenuti, la Console e l'infrastruttura nativa entro un'unica scadenza di osservazione.
La readiness transitoria di avvio differisce da una proprietà in conflitto e da un risultato
sconosciuto. Un'osservazione scaduta o persa preserva la ricevuta non confermata; usa
`runtime update reconcile <digest>` per accettare un candidato attivo completamente osservato
senza un altro riavvio. Vedi [aggiornamenti del runtime locale](./cli.md#local-runtime-updates)
per la decisione di ripristino e i relativi comandi.

L'installazione del servizio nativo restituisce il controllo prima che l'RPC del backend sia pronto. Durante
l'osservazione di avvio revisionata, lo `status` JSON segnala `DAEMON_UNAVAILABLE` e un'assenza
strutturata (`stopped`, `stale`, `silent` o `unknown`). I primi tre
restano in attesa entro la scadenza condivisa; i guasti di trasporto sconosciuti e le identità
in conflitto interrompono l'accettazione. Un RPC mancante non viene mai trattato come successo
né come autorizzazione ad avviare un altro owner.

Sul ramo `main` attuale, l'avvio a freddo gestisce la creazione della Console tramite lo stesso servizio di ciclo di vita
dei comandi CLI espliciti. Il piano revisionato seleziona la Console di destinazione
per un aggiornamento e l'esatta Console precedente per il ripristino, anche quando il
backend temporaneo di ripristino ha un'altra versione. Una Console precedentemente disabilitata
rimane disabilitata. L'aggiornamento del runtime osserva questo risultato invece di lanciare un
`webapp start` concorrente. Gli handoff a caldo del backend mantengono la Console attiva.
Quando il ripristino richiede asset della Console di una release diversa, il cold starter
deve annunciare `coldConsoleProtocol: 1`. Il ripristino verifica tale capacità e l'artefatto
della Console mantenuto prima di arrestare il candidato; uno starter precedente non supportato
lascia la ricevuta e i processi disponibili per l'ispezione.

Il ripristino deve funzionare anche quando il backend non è mai diventato pronto. `xec update local-stage`
compila e installa una CLI di riparazione sigillata senza selezionarla né richiedere un backend
attivo. Questa CLI può ripristinare una ricevuta precedente esatta senza attivare il proprio runtime. Su
macOS, un percorso di ripristino ristretto verifica in modo indipendente un owner candidato vuoto, inattivo e non reclamato,
il suo guardian, l'artefatto selezionato e le prove dei processi nativi.
Registra quell'owner in dismissione prima di arrestare i suoi servizi, quindi utilizza il ripristino del
piano originale. Un backend attivo, un'applicazione, un worker, un'operazione in sospeso
o un'identità di processo sconosciuta rifiutano questo percorso. La ricevuta non viene mai
modificata manualmente e i normali controlli di ripristino per il backend attivo rimangono in vigore.

L'ammissione ai backup durante l'aggiornamento locale segue la ricevuta nativa durevole attraverso la sostituzione
e il ripristino del backend. Le pianificazioni riprendono dopo che una ricevuta terminale è stata
resa persistente, senza una notifica di rilascio separata. Le operazioni di backup sconosciute
mantengono le proprie rivendicazioni sulle risorse; un aggiornamento del runtime concluso non le risolve.

Verifica che lo strumento di aggiornamento in esecuzione implementi questo contratto e ispeziona i
ruoli di runtime osservati in modo indipendente;
preparare o installare un artefatto da solo non lo attiva.

## Compatibilità dell'owner {#owner-compatibility}

Un envelope RPC compatibile non implica un comportamento di ciclo di vita compatibile. Un backend sigillato
dichiara i contratti dell'owner che richiede; l'owner annuncia i
contratti che implementa. L'attuale contratto `stackControl@1` include l'intento durevole dello stack,
le barriere di ammissione e la terminazione confermata dei processi.
L'arresto dello stack e l'ammissione all'avvio coprono lo stesso prefisso completo dello stack, incluse
le applicazioni mantenute con nomi annidati legacy. Il watch e il ripristino non possono riavviare
una tale applicazione mentre il suo stack padre è isolato da un fence.

Il contratto opzionale dell'owner `executionScopes@1` riutilizza quel meccanismo durevole per
`{ project, stack, application? }`. Le operazioni Netron private
`inspectExecution`, `stopExecution` ed `enableExecution` associano l'arresto di un'applicazione
alla sua generazione di avvio e alla revisione dello stack padre. Il fence di un figlio sopravvive al
riavvio dell'owner; l'abilitazione del padre non può rimuoverlo. La ripresa del figlio richiede
la sua revisione dell'intento osservata. Il ripristino dello stack installato rifiuta un figlio
isolato separatamente prima di avviare qualsiasi processo. Gli owner precedenti vengono rifiutati prima di modifiche RPC
o dello stato di ripristino.

Questo contratto è una primitiva dell'owner. L'operazione pubblica denominata `stop` controlla comunque
l'esecuzione corrente senza consolidare questo fence durevole sul figlio; non deve
essere usata per garantire l'esclusione dopo il ripristino all'avvio. Non esiste inoltre alcun selettore nella Console o
nella CLI per commutare una singola applicazione tra il proprio working tree e una release.
La sua attivazione richiede una transizione dell'owner, indipendentemente da un aggiornamento del backend.
Prima di effettuare il downgrade dell'owner, riconcilia esplicitamente i fence dei figli: un owner legacy
non li comprende.

Il contratto opzionale `stoppedStackReconciliation@1` consente a un avvio locale esplicito dello
stack di riconciliare il grafo completo delle applicazioni di uno stack arrestato, sia che
la sua sorgente sia una release selezionata sia la configurazione di sviluppo registrata. L'owner
convalida la revisione padre corrente, ogni generazione mantenuta e l'assenza
di handle di processo attivi. Revoca i watch dei sorgenti obsoleti e ritira
solo le registrazioni assenti dal grafo selezionato. Log, archivi delle release,
infrastruttura e altri stack rimangono intatti. Arresto e riconciliazione condividono
un unico confine di esecuzione in corso; un avvio parallelo non può riaprire lo stack.

Il controller consolida la selezione di release SQLite esistente dietro il fence di
arresto durevole. Una scrittura fallita, una risposta persa o un guasto del watcher lasciano lo stack isolato dal fence
per l'ispezione e il nuovo tentativo o rollback esplicito. L'avvio/ripresa automatica non
ritira mai le registrazioni mantenute. Questo contratto è opzionale per l'handoff del backend;
gli owner precedenti continuano a supportare l'appartenenza invariata allo stack e rifiutano una modifica del
grafo prima che il controller cambi la selezione. L'aggiornamento dell'owner stesso
richiede comunque una finestra di manutenzione delle applicazioni. Vedi
[modificare le applicazioni di uno stack locale](./releases.md#changing-a-local-stacks-applications).

Esegui la **CLI del candidato** con `backend upgrade <sealed-dist> --check` prima di
pianificare l'attivazione. Convalida l'identità e i contratti dell'owner dell'istanza selezionata
prima di delegare a un guardian o svuotare il backend. Il controllo viene rieseguito
prima di preparare un handoff e il candidato verifica indipendentemente il proprio
owner prima di acquisire il controllo. Un owner precedente privo di dichiarazione di capacità
non può soddisfare un nuovo requisito. Anche una mancata corrispondenza di versione viene rifiutata; un numero di versione
maggiore non è considerato retrocompatibile per assunto.

`backend status --json` espone `execution.ownerCapabilities`. Un campo assente
indica che il backend non segnala questi contratti; un oggetto vuoto indica che il suo
owner non ne ha annunciato alcuno. `handoffSupported: true` descrive il meccanismo di trasferimento,
non la compatibilità con ogni backend futuro. Se un contratto richiesto è assente,
mantieni in esecuzione il backend corrente e prepara una transizione controllata dell'owner con
inventario delle applicazioni, budget di readiness e rollback. Non aggirare mai il rifiuto
sostituendo i file attivi o modificando una capacità annunciata.

Il preflight del candidato ha una scadenza di 30 secondi. I fallimenti preservano un codice strutturato
`BACKEND_PREFLIGHT_*` con l'hash del runtime, il PID del figlio, il tempo trascorso, l'ultima
fase di caricamento segnalata, lo stato di uscita e lo stderr limitato. Il JSON della CLI mantiene gli stessi
dettagli di errore trasportati su Netron. Un messaggio di avanzamento del caricamento è solo diagnostico:
l'ammissione richiede comunque una risposta di protocollo riuscita. Un timeout con fase
`not-reported` significa che non è stato ricevuto alcun avanzamento valido; non stabilisce una
causa specifica né giustifica l'attivazione del candidato.

Un aggiornamento a caldo richiede `backendHandoffReviewProtocol: 1` sul backend attivo
e sul suo guardian. `--check --json` restituisce un'ammissione di sola lettura contenente l'identità
del controller, il digest della configurazione effettiva e gli esatti tentativi di backup.
Può ispezionare un backup noto di sua proprietà mentre il ripristino è `pending`; non
pubblica un certificato di pronto, non annulla lavoro né autorizza la dismissione. Esiti sconosciuti,
ripristini e operazioni esterne bloccano comunque la revisione.

Un `backend upgrade` autonomo è un'operazione immediata: ottiene una nuova
ammissione in quella stessa invocazione. Un `--check` separato è un'ispezione, non un'approvazione
salvata. I piani fleet e local-sync mantengono la loro ammissione revisionata tra una chiamata e l'altra.

L'applicazione dell'ammissione utilizza i controlli di revisione compare-and-set del journal delle operazioni di
backup. Un tentativo revisionato completato viene osservato senza riesecuzione. Un nuovo
tentativo o una revisione attiva modificata richiedono un nuovo piano. Dopo lo svuotamento, il
controller congela il proprio checkpoint e confronta il registro, le definizioni effettive,
le dichiarazioni infrastrutturali risolte e gli ID nativi, l'ambiente di esecuzione, la concessione
dell'owner e l'inventario delle applicazioni con la revisione.
Il candidato verifica l'infrastruttura nativa rispetto a quell'esatto checkpoint congelato
prima della dismissione. Un riconoscimento di prepare perso non viene ritentato: ispeziona il
ticket e il checkpoint originali prima di continuare.

## Prima transizione {#first-transition}

Eseguite `omnitron backend status --json` prima di pianificare un aggiornamento. `mode: coupled` significa che il backend gestisce direttamente i propri worker. Tali fork e thread attivi non possono essere trasferiti a un altro processo padre senza modificarne il ciclo di vita. **La prima transizione richiede un riavvio controllato dell'applicazione.** Il comando di aggiornamento rifiuta un demone legacy prima di drenare o arrestare qualsiasi componente.

Durante una finestra di manutenzione approvata, preservate la configurazione corrente, le registrazioni dei progetti, l'inventario in esecuzione e la build precedente. Integrate quanto segue nella configurazione esistente del demone; non sostituite le impostazioni di autenticazione o di accesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

La directory deve appartenere all'utente del demone, avere i permessi `0700` ed essere sufficientemente corta per i percorsi dei socket Unix (il socket generato più lungo deve rientrare in 100 byte). I checkpoint e i socket utilizzano i permessi `0600`. La configurazione deve essere serializzabile; gli hook eseguibili vanno collocati nei moduli di bootstrap dell'applicazione.

Partite da un artefatto backend sigillato e verificate lo stato di salute dell'applicazione, la readiness, i PID dei processi figli, l'appartenenza al pool e l'integrità del runtime registrato. I worker di bootstrap dell'applicazione utilizzano l'adattatore Omnitron installato nell'applicazione e l'istanza di Titan, preservando l'identità DI indipendentemente dall'albero delle dipendenze del backend. Un adattatore incompatibile o mancante viene rifiutato con un errore esplicito.

## Compilazione e sigillatura {#build-and-seal}

Compilate ed eseguite i test in un checkout separato o in una directory di staging. Non ricompilate mai le dipendenze sotto un'applicazione in esecuzione. L'albero dei sorgenti deve essere pulito e il backend deve contenere un file `BUILD.json` valido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Il freezer copia la chiusura delle dipendenze runtime installate e l'eseguibile Node corrente in un nuovo albero di proprietà dell'account dell'istanza, riscrive i collegamenti ai pacchetti all'interno dell'artefatto e registra gli hash dei file in `RUNTIME.json`. Non esegue script di installazione, aggiornamenti di pacchetti né operazioni di rete. Gli argomenti opzionali `package=compiled-package-directory` selezionano pacchetti del workspace compilati esplicitamente; le loro versioni devono corrispondere al grafo installato. Conservate l'artefatto sigillato corrente per il rollback. Se il pacchetto include Console, il relativo output completo deve essere presente in `webapp/dist/index.html`; una directory `webapp` parziale viene rifiutata. I pacchetti headless omettono la directory. Includete il frontend prima della sigillatura anziché modificare un artefatto installato.

Utilizzate l'eseguibile Node e la CLI dell'artefatto quando avviate quella release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Installazione permanente e avvio a freddo {#permanent-installation-and-cold-start}

`backend upgrade` installa sia la release candidata sia quella di rollback nello store permanente dell'istanza prima di drenare il backend. Ogni directory è indirizzata tramite il proprio SHA-256 completo sotto `$OMNITRON_HOME/runtime/releases/`. La copia non sposta né riscrive mai una release in esecuzione. L'eseguibile Node copiato, il backend e la chiusura delle dipendenze vengono rivalidati prima della pubblicazione e dell'esecuzione; una directory esistente con contenuto diverso viene rifiutata.

Il selettore di avvio è archiviato in modo transazionale in `runtime/state.db`, utilizzando lo state store esistente del demone con piena durabilità SQLite. Registra la release corrente, la release precedente, la revisione del selettore e una release del launcher fissata separatamente. Un lease di installazione esclusivo impedisce esecuzioni concorrenti di updater o selettori; il lease di un installer terminato in modo anomalo può essere recuperato. L'avvio a freddo condivide tale lease fino a quando il demone non è stato inizializzato, eliminando la race condition tra selezione della versione e PID file.

Dopo il primo aggiornamento riuscito, utilizzate il punto di ingresso stabile:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Per un diverso `OMNITRON_HOME`, il launcher risiede nella directory `runtime/bin` di quell'istanza e conserva il percorso dell'istanza. Segue la release selezionata e utilizza il Node proprio di quella release. Anche i normali percorsi di avvio in background (detached) e in foreground rispettano il selettore. Un artefatto selezionato mancante, modificato o incompatibile genera un errore, mai un fallback implicito a un checkout dei sorgenti.

L'avvio in foreground rilascia il lease di installazione dopo l'inizializzazione mantenendo in esecuzione il processo del demone. Un launcher che inoltra l'esecuzione al runtime selezionato attende tale processo e ne preserva lo stato di uscita. La qualificazione della CLI nativa copre l'avvio detached, l'avvio in foreground dall'installazione e l'inoltro da un altro runtime, inclusi lo spegnimento via RPC e un'invocazione ripetuta contro un demone già in esecuzione.

Per preparare un'installazione mentre il backend e l'owner di esecuzione sono arrestati:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` esegue soltanto la copia e la verifica. `select` rifiuta l'operazione in presenza di un backend o un owner in esecuzione, di un'attivazione incompleta o di una transizione di migrazione incompatibile. Utilizzate `upgrade` per un'installazione residente in esecuzione. La selezione di una release non riesegue un vecchio checkpoint di handoff: un normale avvio a freddo legge il registro dei progetti e la configurazione correnti. Un owner attivo con applicazioni esistenti richiede comunque un ripristino validato anziché una riconciliazione all'avvio.

L'intento di attivazione diventa durevole prima del ritiro; il selettore effettua il commit solo dopo i controlli pubblici di readiness e quelli sull'identità delle applicazioni. Se il coordinatore termina o la pubblicazione fallisce, l'attivazione incompleta blocca l'avvio a freddo. `backend recover` può verificare e confermare un successore già pronto senza avviare un secondo controller; in caso contrario ripristina la release di rollback verificata dopo aver dimostrato che il backend è assente e che l'inventario dell'owner è invariato. La diagnostica amministrativa e il ripristino restano accessibili tramite il launcher stabile durante questo stato. Dopo un'attivazione riuscita, la release di gestione dimostratasi valida diventa il bootstrap di ripristino; una release candidata fallita non può sostituirla. Un successivo rollback legacy conserva tale release di gestione idonea.

`execution/active-backend.json` rimane una ricevuta diagnostica. Il database di installazione è il selettore di avvio. Non è prevista alcuna eliminazione automatica delle release: conservate la release selezionata, quella di rollback e quella del launcher, nonché ogni artefatto ancora utilizzato da un owner o da un'applicazione. In particolare, l'installazione di un backend permanente non ricolloca un owner già in esecuzione rispetto al suo artefatto originale.

## Sostituzione del backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida sia l'artefatto candidato sia quello di rollback senza drenare le richieste. L'attivazione ripete la validazione prima del ritiro. I file di migrazione del database modificati vengono rifiutati per impostazione predefinita. Un'espansione compatibile dello schema master richiede il piano separato ed esatto descritto di seguito. Una sostituzione ispeziona inoltre il journal delle migrazioni esistente tramite il runner Kysera condiviso di Omnitron prima di aprire l'ingresso pubblico. Migrazioni pendenti, modificate o sconosciute non approvate fanno fallire la readiness; questo controllo non crea mai storico né applica migrazioni. I record legacy privi di checksum restano esplicitamente non verificati da `omnitron migrate verify --daemon`. L'applicazione separata di una migrazione non aggira il controllo di compatibilità dell'artefatto.

La sostituzione procede attraverso questi confini:

1. Rifiuta nuove sessioni SSH attive, trasferimenti di file, pipeline e build di release. Drena le chiamate RPC ammesse, le operazioni sulle proprietà, i task Netron e la riconciliazione dell'infrastruttura fino alle rispettive risposte.
2. Verifica e installa gli artefatti candidato e di rollback; valida l'identità e le specifiche dei container nativi. Acquisisce la titolarità dei progetti, il backoff dei tentativi, la configurazione di monitoraggio e le identità delle applicazioni in un checkpoint privato.
3. Sospende il polling delle metriche e la valutazione degli alert. Completa la raccolta di eventuali campioni dei processi figli già richiesti e rende persistente il batch accettato. Attende che il lavoro sugli alert già in corso si stabilizzi. Una volta completati con successo questi passaggi, registra il nuovo grant del controller prima di consentirne la prima mutazione. L'owner verifica l'epoca sulle scritture e sulle conferme.
4. Ritira esclusivamente i servizi del backend. L'owner continua a eseguire le applicazioni e ad acquisire i log.
5. Avvia il candidato e adotta l'infrastruttura esistente. Apre l'RPC pubblica e riprende il polling delle metriche una volta che il candidato è pronto.
6. Verifica la readiness pubblica, l'identità dell'owner, l'epoca, i PID delle applicazioni, i tempi di avvio e i contatori dei riavvii. Solo allora completa il ritiro.

**Se l'handoff va in timeout prima del ritiro.** Il backend attualmente in servizio riprende il polling.
Controllate `omnitron --json backend installation` per verificare l'eventuale presenza di un'attivazione incompleta e
`omnitron --json status` per verificare le generazioni dell'owner e delle applicazioni.
`omnitron --json metrics` mostra l'ultima scrittura confermata, i campioni in coda e
il conteggio scartato in questo processo.

Un backend in servizio compilato da `0f4b697b` o da un suo discendente segnala che cosa stava
attendendo alla scadenza dei 30 secondi. Ad esempio, `child metric sampling` identifica un
pull ancora in corso, `metric storage flush` identifica la persistenza e
`writing the firing delivery receipt` identifica una scrittura su database dopo l'invio di un
alert. `pendingSamples` e `writing` mostrano la coda delle metriche in quell'istante.
La persistenza delle metriche può concludersi mentre una notifica è ancora in fase di consegna.
Le build precedenti segnalavano un unico timeout delle metriche per tutte queste attese.

Un pool può sostituire un worker dopo l'handoff secondo la propria normale politica di riciclo. Confrontate prima l'inventario acquisito al momento del trasferimento. Per una modifica successiva del PID, associate l'ID del worker nel log dell'owner al relativo motivo di riciclo (ad esempio, `max_lifetime`) e al suo codice di uscita.

Un candidato fallito viene arrestato e l'artefatto precedente viene avviato con una nuova epoca. Il rollback non riutilizza un vecchio grant. Il mancato accertamento dell'identità o della preservazione dell'inventario interrompe il ripristino automatico anziché tentare di indovinare quali processi terminare o rilanciare.

Un servizio fallito prima di creare un container può trasferire il proprio stato di errore quando l'ispezione nativa di Docker conferma che il container è assente. Il checkpoint associa tale assenza separatamente rispetto al servizio desiderato e al relativo errore; il candidato la verifica nuovamente e preserva l'errore. Un demone Docker non disponibile non costituisce prova di assenza. Un container precedentemente osservato risultato mancante, una modifica all'identità o alle specifiche del container o un checkpoint legacy privo di questa prova continuano a rifiutare il trasferimento. L'handoff non ripara l'infrastruttura né rende sano un servizio fallito.

### Verifica di una ricevuta di montaggio precedente {#historical-mounts}

Alcuni backend più datati registravano i montaggi nell'ordine restituito da Docker.
Durante l'handoff il candidato controlla una volta ciascun container mantenuto. Se il
confronto canonico differisce, il candidato può confrontare la ricevuta precedente
completa con le stesse osservazioni nel loro ordine originale.
Non può mescolare formati di confronto tra servizi diversi né provare ordinamenti alternativi.

Dopo una corrispondenza il monitor utilizza confronti canonici. Conserva l'approvazione
originale per il ripristino e ricontrolla le risorse al ritorno. Se mancano le prove
richieste, l'handoff si arresta. Un file gateway modificato richiede un
[aggiornamento della configurazione verificato](./releases.md#prepare-gateway) separato. Un container in esecuzione
da solo non può dimostrare quale configurazione abbiano caricato i suoi worker.

## Ripristino dopo un crash del backend {#recovery-after-a-backend-crash}

Un backend residente sigillato mantiene un journal di ripristino privato accanto al socket del proprietario, in `execution/recovery.db`. Riutilizza lo store SQLite del demone con `synchronous=FULL`. Prima di modificare la contabilità di ownership, invalida in modo durevole il certificato precedente; una scrittura fallita rifiuta la mutazione. L'ultimo snapshot rimane disponibile privatamente per la diagnostica, ma non viene mai accettato come certificato di ripristino corrente.

Ogni cinque secondi, un backend inattivo legge la contabilità del proprietario, del registro dei progetti e dell'infrastruttura senza drenare l'ingresso, effettuare il provisioning dei container o mettere in pausa le applicazioni. Pubblica soltanto una generazione stabile priva di mutazioni di esecuzione o operazioni di ciclo di vita non completate. Sessioni SSH attive, trasferimenti, pipeline e build impediscono la certificazione. Gli snapshot invariati non vengono riscritti. `execution.recovery` segnala `pending`, `ready` o `unavailable` con il relativo motivo; un'operazione in sospeso non costituisce un errore di integrità dell'applicazione.

Eseguire `omnitron backend recover` senza checkpoint per ripristinare un backend andato in crash a partire dal suo certificato corrente. Il comando rifiuta un controller attivo, un'attivazione incompleta, un artefatto selezionato non verificato o diverso, un registro dei progetti modificato esternamente, una concessione proprietario/controller cambiata o qualsiasi differenza nell'inventario delle applicazioni registrato. L'adozione dell'infrastruttura verifica le specifiche effettive dei container prima della disponibilità pubblica. Il ripristino ottiene una nuova concessione con fencing e utilizza lo stesso percorso di sostituzione convalidato di un aggiornamento pianificato; non riesegue mai l'avvio delle applicazioni né le migrazioni.

Un crash durante una mutazione può lasciare il ripristino non certificato. Anche un inventario dei processi modificato, incluso il riavvio di un'applicazione successivo al certificato, richiede una riconciliazione anziché un'adozione automatica. Utilizzare il motivo segnalato e il journal privato per indagare; non arrestare un proprietario attivo per far superare il controllo. Se il ripristino stesso viene interrotto dopo aver preparato la propria concessione, l'installazione di runtime registra il checkpoint di passaggio di consegne esplicito per `omnitron backend recover /absolute/private/handoff-ID.json`.

Controlli aggiuntivi mirati per il ripristino e l'aggiornamento:

- **Rollback del candidato certificato:** se un backend candidato ha già pubblicato il
  proprio certificato di ripristino prima che un controllo finale dell'inventario fallisse, visualizzare in anteprima e
  applicare il rollback con
  `omnitron backend recover <checkpoint> --certified-candidate --check` e
  `--review <sha256>`.
- **Ripristino a freddo dello stato corrente:** dopo che un writer revisionato esce sotto un
  blocco `unconfirmed`, ispezionare `omnitron backend installation --recovery`
  (`userServiceBinding`) e revisionare il ripristino con
  `omnitron backend recover --current-state --check` seguito da
  `--review <digest>`.
- **Checkpoint guardian e aggiornamento pre-verificato:** preparare una sostituzione guardian
  da un checkpoint di ripristino esistente con
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  oppure eseguire un aggiornamento vincolato a un file di controllo salvato con
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Segnalazione dell'avanzamento e sincronizzazione locale automatizzata:** impostare
  `OMNITRON_UPDATE_PROGRESS=1` per trasmettere eventi di avanzamento delimitati da newline su
  stderr durante `omnitron --json runtime update`. Per un ambito di sviluppo locale
  invariato, utilizzare `pnpm exec xec update local-auto --status` e
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (oppure
  `pnpm exec xec host-update` per gli aggiornamenti dell'host).
- **Compatibilità di rollback per Studio e Flows:** prima di eseguire il rollback di un controller
  a una release sigillata precedente, controllare `shared/controller-journal-formats.json`
  (`studioProviders: 1`) e drenare o isolare (fence) i turni attivi dei team di Studio, le sessioni
  concorrenti degli adapter e i trasferimenti di flussi tra peer; un controller precedente che antecede un
  formato di journal non può riaprire in sicurezza i record più recenti di stanze o trasferimenti di flussi.

Il journal di per sé non installa un supervisore del sistema operativo né garantisce il ripristino in caso di guasto del proprietario o dell'host. La modalità non gestita richiede comunque che un operatore o un controller esterno invochi il ripristino dopo aver accertato che il backend non è più attivo.

## Supervisione OS indipendente {#independent-os-supervision}

Con `executionHost.enabled`, `omnitron service install --prepare` scrive un piano verificabile in `runtime/supervision-plan` senza arrestare i processi né caricare i servizi del sistema operativo. Il piano contiene la configurazione privata del runtime ed entrambe le definizioni dei servizi. Per un backend attivo, la preparazione richiede il relativo certificato di ripristino corrente e acquisisce l'ambiente da quel processo. Attende fino a 15 secondi un certificato in sospeso, rilasciando il lease di installazione tra un tentativo e l'altro affinché il publisher possa avanzare. Ogni tentativo ripete i controlli di ammissione; il certificato deve corrispondere sia al PID del backend corrente sia al runtime selezionato. Un'attesa scaduta segnala il rifiuto concreto e non pubblica alcun piano parziale. Questa attesa non arresta mai i processi né aggira la validazione del ripristino. L'installazione mantiene l'ambiente preparato durante la pausa invece di sostituirlo con i valori della shell che esegue l'installazione. Un owner attivo non gestito non può cambiare sul posto la titolarità del servizio di sistema: completare un arresto iniziale controllato prima di `omnitron service install`. L'installazione rifiuta un backend o un owner in esecuzione invece di arrestarli implicitamente.

Il piano predefinito vincola entrambi i ruoli al runtime selezionato. Per preparare un owner installato diverso, usare `omnitron service install --prepare --owner-runtime <sha256>`. Il verificatore ordinario degli artefatti controlla i relativi byte sigillati, la compatibilità nativa e le capacità di esecuzione rispetto al backend selezionato. Il piano registra entrambi gli hash e genera ciascun ruolo dal proprio eseguibile; l'installazione richiede gli stessi hash per l'owner e il backend selezionato e lo stesso ambito del servizio. Ciò consente una combinazione di ripristino esplicitamente qualificata senza modificare i file di servizio generati. Non stabilisce tuttavia la compatibilità applicativa o dello schema dei dati: qualificarle separatamente, incluse eventuali limitazioni di source-watch.

Dopo aver arrestato l'istanza, ripetere `omnitron service install --prepare` per esaminare un diverso owner installato o un backend appena selezionato. La preparazione valida la struttura del piano salvato, l'istanza, la directory di esecuzione, l'ambito del servizio e le identità native dei ruoli. Copia esattamente l'ambiente privato salvato, inclusi i relativi segreti, anche quando la shell che esegue la preparazione non dispone delle variabili corrispondenti. Un record salvato non valido viene rifiutato; la preparazione non lo sostituisce con i valori predefiniti della shell. Esaminare il nuovo piano prima di installare. L'installazione continua a rifiutare selezioni modificate dell'owner o del backend finché una preparazione esplicita non abbia registrato tali associazioni.

La preparazione e l'installazione condividono il lock operativo del runtime. L'installazione richiede inoltre che i job launchd siano scaricati oppure che le unit systemd siano inattive senza alcun job in coda, e ricontrolla le evidenze dei processi prima di scrivere i file attivi. Risultati sconosciuti delle interrogazioni al sistema operativo causano il rifiuto dell'installazione. Per una finestra pianificata sull'owner, richiedere prima un certificato di ripristino pronto, un guardian pronto senza alcuna operazione in sospeso e una selezione del runtime stabilizzata; un certificato può diventare pronto prima che un passaggio di consegne si concluda.

Per una finestra di manutenzione dell'owner, esaminare e arrestare ciascuno stack applicativo con `stack stop <project> <stack> --keep-infrastructure --dry-run`, quindi eseguire la stessa modalità con il relativo digest di revisione. Ciò mantiene database, cache, altri container dello stack, titolarità e release selezionate, disabilitando in modo duraturo il ripristino applicativo e bloccando gli avvii di watcher e recovery. Confermare l'uscita dei processi e ogni ricevuta per nodo prima di arrestare i servizi nativi dell'owner. Non sostituire con un arresto completo dello stack quando il piano richiede che l'infrastruttura resti disponibile. I soli container mantenuti non dimostrano la sicurezza del ripristino applicativo o dello schema dei dati; qualificare separatamente le release esatte e il ripristino del dominio. Dopo aver verificato il nuovo owner, avviare esplicitamente le release esaminate e controllarne lo stato di salute. Un riavvio del backend o dell'owner non deve annullare silenziosamente l'arresto di manutenzione.

L'owner viene eseguito in `dev.omnitron.owner` su macOS o in `omnitron-owner.service` su Linux. Il servizio daemon esistente esegue un guardian, che detiene la titolarità di tutte le generazioni del backend. Utilizza le stesse funzioni di sostituzione e di ripristino certificato della CLI. Gli aggiornamenti e i ripristini tramite CLI vengono delegati attraverso il relativo socket Unix privato, in modo che un successore avviato da shell non possa sfuggire alla supervisione del sistema operativo. L'identità di controllo privata del backend selezionato determina la home dell'istanza prima della ricerca del supervisore; un socket pubblico personalizzato non viene mai reindirizzato all'istanza predefinita della shell invocante. Il ripristino ottiene l'istanza dal checkpoint validato o dal journal certificato e ne verifica la directory di esecuzione. Un guardian rifiuta l'aggiornamento o il ripristino di un'altra istanza. Nessun endpoint HTTP pubblico espone questo socket.

Un'ispezione periodica dello stato di salute del guardian non costituisce un'operazione dell'operatore. Un comando può riservare l'ammissione mentre tale ispezione in sola lettura si conclude, per al massimo dieci secondi. Un secondo comando, un ripristino attivo o uno spegnimento viene rifiutato. L'ammissione ripete i controlli di isolamento prima di avviare il lavoro. Un comando scaduto non viene mai eseguito in seguito e `operationPending` include il comando riservato. La correzione risiede nel guardian: sostituire soltanto il backend non può aggiornare il comportamento di ammissione di un guardian precedente.

Prima di accettare l'owner gestito, il backend verifica i PID principali nativi di launchd/systemd, il proprio processo padre guardian e, su Linux, i cgroup separati di owner e backend. I soli flag di configurazione o d'ambiente non possono stabilire l'isolamento. I punti di ingresso dei servizi verificano il proprio artefatto vincolato prima di importare il runtime. I candidati backend restano nel gruppo di processi del guardian; l'owner e i processi applicativi restano nel rispettivo servizio separato.

Se un backend termina in modo anomalo, il guardian lo ripristina soltanto da un checkpoint certificato o da un'attivazione interrotta registrata. Se il guardian termina, il sistema operativo lo riavvia e si applicano gli stessi controlli di titolarità. I tentativi di ripristino utilizzano un backoff limitato e conservano il motivo quando lo stato non può essere dimostrato. `omnitron service status` legge la diagnostica del guardian anche mentre il backend non è disponibile; i file privati `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` forniscono le evidenze sottostanti. Un backend attivo non verificato non viene mai duplicato né terminato automaticamente.

Il servizio owner non si riavvia deliberatamente dopo un crash nello stesso avvio dell'host. Alcune applicazioni classiche usano gruppi di processi separati, quindi un nuovo owner non può presumere che tutti i processi del proprio predecessore siano scomparsi. Una ricevuta durevole distingue tra arresto pulito, un nuovo avvio dell'host e titolarità incerta. Riconciliare i processi superstiti prima del ripristino dell'owner; modificare la sola ricevuta non costituisce una riconciliazione. Un normale `omnitron down` arresta sia i servizi sia le applicazioni, e `omnitron up` li avvia nuovamente. I riavvii OS del solo backend mantengono le applicazioni quando è disponibile un checkpoint certificato.

Per l'ambito di sistema, preparare l'installazione come utente non root proprietario dell'istanza con `omnitron service install --scope system --prepare`, quindi far installare a un amministratore i file delle unit esaminati nei percorsi indicati. Le unit di sistema nominano esplicitamente tale account. Non preparare il runtime applicativo come root né copiare segreti nelle direttive d'ambiente delle unit. Il record di supervisione privato conserva i valori d'ambiente richiesti dal runtime; le definizioni delle unit riportano soltanto il percorso dell'istanza.

### Migrazione di un nodo Linux esistente {#migrating-an-existing-linux-node}

Un daemon accoppiato detiene la titolarità dei propri processi applicativi. La sua prima transizione verso servizi di sistema indipendenti richiede un riavvio controllato delle applicazioni. Le successive sostituzioni del **backend** mantengono l'owner, i PID applicativi e i binding delle dipendenze di runtime. La sostituzione dell'owner stesso richiede comunque una finestra di manutenzione.

Preparare una copia sigillata utilizzando l'eseguibile Node e le dipendenze installate di quel nodo. Prima di arrestare qualsiasi componente, validare i reader di bootstrap applicativo, lo stato di salute operativo, i permessi dei socket privati, l'identità del supervisore nativo e l'ambiente salvato. Salvare la configurazione precedente, le definizioni delle unit, le registrazioni dei progetti e i backup online di SQLite; preparare le nuove unit di owner/backend e una procedura concreta di rollback accanto all'installazione in esecuzione.

La sostituzione dell'owner richiede anche controlli di ripristino applicativo a freddo in entrambe le direzioni. Eseguire l'ammissione ordinaria delle release rispetto alle registrazioni effettive dei progetti, agli input di configurazione e agli archivi selezionati per il candidato e per il rollback. L'handle di avvio trattenuto da un'applicazione in esecuzione non dimostra che un nuovo owner possa caricarne la release dopo che tali input sono cambiati. I soli controlli riusciti di passaggio di consegne del backend non qualificano tale ripristino. Risolvere lo scostamento delle dichiarazioni prima della finestra; non aggirare la verifica dei digest durante il ripristino.

I processi figli di bootstrap e i pool utilizzano la `cwd` dichiarata dell'applicazione, ripiegando sulla directory del relativo progetto. I file persistenti appartengono a quella posizione o a una directory dati configurata esplicitamente, mai al runtime sigillato dell'owner. Validare questo confine con processi figli reali; un hash di pacchetto invariato non giustifica scritture impreviste in un albero di runtime installato.

Preservare l'account esistente dell'istanza, la home e i binding delle dipendenze applicative. Cambiare un'installazione legacy di proprietà di root a un altro account costituisce una migrazione separata: può influire sui file applicativi, sulle credenziali e sull'accesso ai container. Il flusso automatico `service install --prepare` continua a richiedere un account non root per le nuove installazioni di sistema. Una migrazione revisionata da un amministratore di un'istanza esistente di proprietà di root deve mantenere esplicitamente tale identità e i percorsi privati di controllo; non autorizza un secondo daemon né socket condivisi.

Durante la finestra approvata, disabilitare il monitoraggio dei file, arrestare le applicazioni in modo controllato, verificare che i relativi processi siano terminati e quindi dismettere il vecchio daemon. Abilitare l'esecuzione residente, selezionare il runtime sigillato e installare i due servizi supervisionati in modo indipendente. Avviare l'owner prima del backend. Confermare l'inventario applicativo originale, lo stato di salute operativo, il certificato di ripristino pronto, i cgroup nativi separati e la consegna durevole dei log prima di procedere con un altro nodo.

Pianificare separatamente l'avvio dei processi e la prontezza del dominio. Un processore di stream può risultare online mentre ricostruisce una finestra di osservazione completa; una connessione sana o un PID in esecuzione non costituiscono la prova che i suoi output siano utilizzabili. Impostare il budget di accettazione in base ai requisiti reali dei dati del carico di lavoro, alla latenza di avvio e alla cadenza di campionamento. Ad esempio, una finestra di input di cinque minuti può richiedere un ulteriore minuto intero al confine della finestra. Un timeout generico di salute di quattro minuti forzerebbe un rollback inutile e creerebbe una seconda lacuna in quell'input.

Registrare l'ultimo controllo in sospeso, il relativo motivo e il tempo di attesa trascorso. Una connessione riuscita successiva sostituisce un precedente errore di socket nella diagnosi; non segnalare quell'errore obsoleto quando il blocco effettivo è la salute del dominio. Preservare il risultato originale dello stato di salute e trattenere gli output dipendenti finché non viene superato. Non fabbricare mai la completezza, non riprodurre una previsione mancata né riavviare ripetutamente un collector sano per eliminare un avviso sulla finestra dei dati. Includere gli stessi requisiti di prontezza nella verifica del rollback. Se il ripristino del runtime è riuscito ma la prontezza dei dati è in sospeso, segnalare tali stati separatamente e verificare il ripristino prima di chiudere il record di manutenzione.

Il rollback ripristina la titolarità del servizio, la configurazione e il runtime mantenuto. Deve prima dimostrare che il nuovo owner e i suoi processi applicativi si sono arrestati. Conservare i log appena scritti, le conferme di replica e i dati applicativi: non ripristinare sopra di essi uno snapshot SQLite precedente alla transizione. Conservare il runtime e i journal di esecuzione della transizione fallita a fini diagnostici.

Il deployment applicativo remoto riconosce un backend gestito sigillato e stabilizzato attraverso il runtime selezionato, il processo padre guardian nativo e i cgroup separati di owner e backend. Una selezione obsoleta o un processo non corrispondente viene rifiutato. Il flusso di lavoro accoppiato `fleet upgrade` rifiuta un nodo supervisionato in modo indipendente prima di arrestare o riassociare qualsiasi applicazione. Usare `fleet rollout` per i backend gestiti remoti registrati e `backend upgrade <sealed-runtime>/packages/0/dist` per il supervisore locale. Mantenere i bundle del framework ancora referenziati dalle applicazioni.

## Metadati di checksum sulle migrazioni esistenti {#checksum-metadata-on-existing-migrations}

L'aggiunta di un checksum dichiarato a una migrazione procedurale esistente non ne altera l'operazione sullo schema. La verifica di compatibilità condivisa, utilizzata dalla selezione a freddo e dalla sostituzione del backend, ammette questa modifica solo quando tutti i file e le cartelle di migrazione sono invariati e la sintassi eseguibile del registro è identica dopo aver rimosso tali proprietà letterali di checksum. I nomi, l'ordine, i binding `up`/`down` importati e i riferimenti alle migrazioni SQL devono rimanere invariati. Voci dinamiche, corpi modificati, hook, istruzioni aggiuntive e la sostituzione di un checksum già dichiarato vengono rifiutati. L'ispezione analizza i registri senza importarli né eseguire il codice di migrazione.

Un guardian precedente confronta ancora l'intero registro byte per byte. La CLI candidata segnala questa limitazione prima di avviare qualsiasi draining. Usa la [transizione del guardian esistente](#updating-the-guardian) per installare un guardian con `migrationChecksumMetadata: 1`, mantenendo il backend selezionato, il proprietario dell'esecuzione e i processi applicativi. Ripeti quindi `backend upgrade --check` e la transizione del backend revisionata. Ciò non richiede la sostituzione del proprietario; altre modifiche alle capacità del proprietario restano un'operazione di manutenzione separata.

Nessuna riga della cronologia delle migrazioni viene riscritta o adottata da questa verifica di compatibilità. I checksum storici nulli restano sconosciuti, inclusi i rispettivi tempi di esecuzione originali. Il rollback a un registro precedente può rimuovere le dichiarazioni di checksum, ma non rimuove mai i checksum registrati dal database. Quel runtime precedente potrebbe non essere in grado di verificare tali dichiarazioni; non deve essere segnalato come una nuova prova di integrità. Le modifiche a SQL/schema richiedono comunque il piano di schema separato descritto di seguito.

## Espansione compatibile dello schema {#compatible-schema-expansion}

Le modifiche allo schema e la sostituzione del backend sono operazioni separate. `omnitron backend schema prepare` legge il database del master in esecuzione e salva un piano privato; `omnitron backend schema apply` applica o riprende tale piano sotto lo stesso advisory lock di Kysera delle normali migrazioni Omnitron.

Se il launcher attivo è precedente a questi comandi, invoca direttamente il candidato verificato: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. La sola installazione di un artefatto non lo seleziona né aggiorna il launcher in esecuzione. Dopo l'attivazione riuscita del backend, il launcher stabile utilizza la release selezionata.

Prima della preparazione, attiva un bridge di compatibilità che supporti il protocollo di espansione dello schema 1 mantenendo il registro delle migrazioni esistente. Per i servizi indipendenti, aggiorna il guardian a una release che comprenda i piani di schema. Entrambi i passaggi preservano il proprietario dell'esecuzione e i processi applicativi. Un backend legacy privo del protocollo di compatibilità viene rifiutato.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

La preparazione installa il candidato sigillato senza selezionarlo né eseguirlo come backend. A partire da Omnitron 0.4.13, utilizza la stessa revisione aggiornata della proprietà prevista per l'handoff del backend: un backup noto di proprietà locale può proseguire mentre il database viene ispezionato. Questa revisione non annulla il backup né certifica il ripristino. L'applicazione dello schema richiede comunque un certificato di ripristino inattivo aggiornato; nessuna istruzione DDL è autorizzata dalla sola preparazione. Il piano identifica entrambi gli hash completi dei runtime, l'istanza, l'identità effettiva del database e dello schema PostgreSQL, i corpi invariati delle migrazioni, il registro ordinato, i nuovi checksum esatti, la cronologia corrente e il proprietario mantenuto. Non contiene alcuna password del database. Sono idonee solo le migrazioni dichiarate esplicitamente come espansioni retrocompatibili nella policy revisionata del candidato. Un nuovo nome di file da solo non è sufficiente. La policy pubblicata per la 0.4.13 copre gli esiti delle ricevute di replica, la cronologia delle metriche, i lease del cluster e i record nullable di ammissione alla pipeline. Ogni candidato dichiara le espansioni supportate in `schema-expansion-policy.ts`. Un rollback del runtime mantiene le colonne aggiuntive e i relativi dati. Non deve eseguire una down migration distruttiva per cancellare richieste revisionate o cronologia di ripristino. Qualifica il runtime di rollback mantenuto rispetto allo schema espanso e alla sua proiezione DTO pubblica.

L'applicazione verifica nuovamente l'istanza attiva e la selezione. Pubblica in modo durevole la ricevuta di compatibilità esatta **prima** di eseguire il DDL, quindi ricontrolla la cronologia sulla connessione bloccata di Kysera. L'acquisizione del lock del database è limitata a cinque secondi per lock e le singole istruzioni a sessanta secondi; un database bloccato genera un errore, non un'attesa illimitata dello schema. Un'interruzione del coordinatore può lasciare un piano approvato: riesegui lo stesso comando `apply`. Le aggiunte già sottoposte a commit vengono riconosciute tramite i checksum registrati e non vengono rieseguite. Modifiche non correlate alla cronologia, derive, definizioni mancanti o un database diverso arrestano l'operazione.

Il journal del demone ora memorizza i nuovi checksum dei contenuti tramite la colonna checksum nullable di Kysera. I nomi esistenti, i timestamp e i checksum legacy sconosciuti restano invariati; ciò non attesta retroattivamente i vecchi sorgenti. L'ispezione in sola lettura non crea mai la colonna. Durante l'inizializzazione delle migrazioni, Kysera la aggiunge mantenendo il proprio lock esistente. Il journal distribuito e l'identità del lock vengono conservati.

Un runtime di compatibilità accetta la cronologia delle migrazioni future solo quando una ricevuta privata corrisponde al proprio artefatto immutabile, ai corpi originali delle migrazioni, all'identità del database e a ogni checksum futuro osservato. Ciò supporta anche un riavvio a freddo dopo il commit di una migrazione nel caso in cui il coordinatore si arresti prima di contrassegnare il piano come completato. Le righe future sconosciute o prive di checksum vengono rifiutate. Un runtime di compatibilità non può eseguire il rollback di migrazioni che non possiede.

Nelle build contenenti `d52ccdde`, l'avviso **Linux storage degraded** aggiunge la migrazione PostgreSQL `018_host_storage_alert` sul master e la migrazione `002_host_storage_alert` sui nodi SQLite. Prima dell'espansione, esegui un backend compatibile in grado di distinguere gli avvisi generati localmente dagli eventi ricevuti da un nodo autenticato. Omnitron verifica il writer mantenuto e il corpo esatto della migrazione. Un evento precedente la cui origine non può essere stabilita rimane nella cronologia come non verificato. Il master associa il nuovo schema a entrambi i runtime sigillati nella propria ricevuta locale. Un nodo SQLite applica la propria migrazione all'avvio e può tornare a quel backend compatibile mantenendo intatta la propria cronologia locale. [Diagnostica dello storage dell'host](./diagnostics.md#host-storage-health)

Per tornare al bridge mantenuto, usa `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Lo schema rimane espanso. Sia l'aggiornamento sia il rollback rivalidano il piano applicato e il database; `--schema-plan` non è un'esclusione generica dei controlli di compatibilità. Conserva il piano, la ricevuta, l'indice delle ricevute ed entrambe le release sigillate finché il rollback rimane necessario.

A partire da Omnitron 0.4.13, un'istanza gestita arrestata può selezionare un runtime installato utilizzando le stesse evidenze applicate:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Il database viene ispezionato tramite l'ambiente gestito privato. Il binario originale di rollback resta fissato; un candidato corretto deve mantenere l'intero albero delle migrazioni master e dei nodi della destinazione. L'approvazione pubblicata, l'identità del database, l'ordine del registro, i checksum e la cronologia vengono rivalidati. L'ispezione utilizza sessioni PostgreSQL in sola lettura. Non comporta alcun DDL né una nuova approvazione. Continuano ad applicarsi il normale requisito di servizio arrestato e la revisione dell'infrastruttura. Altri formati persistenti, come un backup sconosciuto revisionato, possono vietare indipendentemente un backend precedente anche quando il suo schema SQL è compatibile.

Dopo un rollback a livello applicativo, lo schema aggiuntivo potrebbe essere già stato sottoposto a commit. Per un candidato corretto con **definizioni di migrazione identiche**, prepara un nuovo binding dal piano applicato mantenuto:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

La preparazione verifica i runtime sigillati originali, l'identità del database, l'ordine del registro, i corpi delle migrazioni, i checksum e la cronologia completa di esecuzione. Mantiene la baseline originale; i checksum legacy sconosciuti restano sconosciuti. L'applicazione del nuovo binding acquisisce lo stesso lock di migrazione e non esegue alcun DDL quando l'espansione revisionata è già completa. Un piano incompleto deve essere prima ripreso; una nuova migrazione, una cronologia modificata o un runtime di rollback estraneo vengono rifiutati. Il piano originale e la ricevuta restano disponibili per l'audit e il rollback.

Questo flusso di lavoro copre attualmente le espansioni PostgreSQL del master. Le transizioni SQLite dei nodi locali, le modifiche distruttive dello schema, i cambiamenti di ordine e le modifiche ai corpi delle migrazioni già distribuite richiedono un rollout separato. Nessun endpoint pubblico della Console può eseguire piani di schema o artefatti locali.

## Aggiornamento del guardian {#updating-the-guardian}

`omnitron backend guardian` gestisce il guardian indipendentemente dalla selezione del backend e dall'execution owner. Per i servizi utente supportati e i servizi di sistema Linux qualificati di proprietà di root, `omnitron backend guardian prepare` salva un piano e `omnitron backend guardian apply` lo applica o lo riprende:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passa la root del runtime sigillato a `guardian prepare`, non la sua sottodirectory `packages/0/dist`. Quella directory compilata è l'input per `backend upgrade`; l'installer del guardian risolve i propri file dal manifest del runtime. Il rollback revisionato utilizza l'artefatto registrato di ciascun ruolo quando queste release differiscono.

Usa un runtime di gestione che fornisca `--check`. Questo legge il piano preparato e ricontrolla il backend selezionato, l'owner, l'inventario, le operazioni pendenti, la unit nativa e il confine di arresto Linux senza avviare la transizione. Verifica `phase: prepared` e `checked: true` prima dell'approvazione. Un piano completato restituisce la sua ricevuta precedente con `checked: false`, il che non costituisce un nuovo controllo di idoneità. L'applicazione esegue nuovamente i controlli sotto il lease di installazione.

Dopo aver esaminato le evidenze correnti, applica lo stesso piano separatamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se il launcher installato è precedente a questi comandi, invoca direttamente l'eseguibile `node` del candidato e `packages/0/dist/cli/omnitron.js`. La preparazione verifica e installa il runtime di gestione sigillato, registra il file unit caricato e le identità correnti di owner e applicazioni, e salva un piano privato. Non arresta i servizi. Il record contiene la configurazione di supervisione e la unit originali per il ripristino; non pubblicarne il contenuto.

Il backend in servizio fornisce il percorso del proprio socket pubblico tramite il suo servizio di controllo privato autenticato. La lettura di questa configurazione non richiede un certificato di ripristino. Con `backupHandoffProtocol: 1`, il piano registra anche gli esatti tentativi di backup di proprietà locale che la transizione può annullare. La preparazione e `--check` si limitano a ispezionare queste operazioni. I ripristini, gli esiti sconosciuti e le operazioni prive di proprietà locale confermata restano bloccanti.

L'applicazione passa i riferimenti revisionati al normale handoff del backend. Un tentativo già terminato viene osservato senza riesecuzione; un tentativo attivo nuovo o modificato richiede un nuovo piano. Dopo aver drenato i backup approvati, il backend ottiene il suo checkpoint rigoroso e registra un intento di attivazione. Solo a quel punto Omnitron arresta il job nativo del sistema operativo del guardian, sostituisce la sua unit e la configurazione privata e avvia il nuovo guardian. La release del backend esistente viene ripristinata con una nuova epoca del controller. I processi dell'owner e delle applicazioni rimangono nel loro job separato. Le richieste della CLI e della Console vanno in pausa mentre il controllo del backend viene ripristinato.

Se la risposta di preparazione va persa, il piano rimane in stato `preparing`. Proseguire lo stesso piano deve osservare il ticket originale del controller; non ripete mai una preparazione non confermata né deduce il successo da una risposta mancante.

Un pool può riciclare un worker mentre un piano è in attesa di revisione. Se il controllo in sola lettura rifiuta un inventario modificato prima del ritiro, prepara un nuovo piano ed esamina le nuove evidenze di PID e inventario. Conserva la vecchia ricevuta. Una modifica avvenuta dopo l'avvio della transizione richiede l'ispezione della fase e del checkpoint originali.

Il piano è riprendibile: esegui lo stesso comando `apply` dopo un'interruzione del coordinatore. Rifiuta unit modificate, un owner diverso, un inventario delle applicazioni modificato o un'attivazione in conflitto. Un piano completato restituisce la ricevuta originale senza avviare un altro processo; usa `omnitron backend status` per conoscere lo stato corrente. Per tornare a un guardian precedente, prepara un nuovo piano per il suo runtime sigillato conservato. Non viene eseguita alcuna migrazione del database e i controlli di compatibilità del candidato backend restano in vigore.

La sostituzione del guardian supporta i servizi utente launchd/systemd e i servizi di sistema Linux di proprietà di root con una unit caricata e arrestabile in modo indipendente. Per l'ambito di sistema, la preparazione verifica la unit installata, il suo eseguibile, la propagazione dell'arresto, gli hook e i drop-in. L'applicazione ricontrolla queste proprietà e preserva l'account, l'ambiente e la directory di lavoro della unit. Prepara ed esamina un piano guardian separato per le installazioni precedenti al fenced fleet handoff. L'aggiornamento del runtime dell'execution owner richiede comunque una finestra di manutenzione delle applicazioni.

Su Linux, l'intero cgroup del guardian deve contenere solo il guardian e il backend registrati, senza discendenti occupati. Un rifiuto segnala il gruppo relativo e i PID attesi/osservati separatamente rispetto a uno stato del gruppo congelato o ambiguo. Un'ispezione dello stato di salute può avviare brevemente un altro processo nel gruppo radice. Durante la preparazione, Omnitron può attendere fino a 1,5 secondi tra ispezioni complete quando entrambi i processi originali sono presenti. Verifica gli stessi cicli di vita dei processi e accetta il piano solo dopo che il processo aggiuntivo è uscito. Se il rifiuto persiste, ispeziona i PID segnalati. Un processo mancante, un discendente occupato o uno stato del gruppo ambiguo fanno fallire l'ispezione. La revisione e l'applicazione controllano immediatamente l'ambito corrente, incluso il controllo prima dell'arresto della unit.

Il kernel definisce `cgroup.procs` come un insieme non ordinato di processi e può ripetere un PID durante una lettura. Il lettore normalizza l'ordinamento e le voci ripetute mantenendo il rifiuto rigoroso di processi aggiuntivi o mancanti. I cicli di vita dei processi, le identità degli eseguibili e l'appartenenza al cgroup vengono controllati due volte in modo indipendente; la normalizzazione non deroga a tali controlli. Consulta l'[interfaccia cgroup v2 di Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Il monitor del checkpoint di ripristino ritenta una volta dopo 250 ms uno snapshot occupato. Ciò evita di campionare ripetutamente un breve drenaggio delle metriche nella stessa fase di un periodo condiviso di cinque secondi. Un owner occupato non viene mai certificato: generazione del controller, operazioni in corso e revisione della proprietà devono comunque concordare. Uno stato persistentemente occupato rimane `pending`, e l'arresto del monitor annulla il nuovo tentativo pianificato.

## Confini di arresto dell'owner {#owner-shutdown-boundaries}

L'aggiornamento di un owner è un'operazione di manutenzione separata dall'handoff del backend. Drena le applicazioni tramite il servizio privato di controllo dell'owner, verifica che i rispettivi PID siano terminati, richiedi l'arresto graceful dell'owner e attendi la sua ricevuta durevole di arresto pulito prima di scaricare o sostituire il servizio nativo. Un timeout costituisce una transizione fallita; non avviare un secondo owner né proseguire sull'host successivo.

Le nuove unit systemd dell'owner usano `SendSIGKILL=no` mantenendo il proprio cgroup e `Restart=no`. Un timeout di arresto lascia i processi irrisolti per un ripristino esplicito; non autorizza un kill forzato. Le unit già installate mantengono le impostazioni precedenti fino a un aggiornamento revisionato della unit. launchd mantiene il proprio timeout finito del sistema operativo: completa l'arresto graceful privato prima di scaricare il job, anziché impostare un timeout di arresto di sistema infinito.

L'owner registra le fasi di arresto (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Gli errori nell'arresto delle applicazioni non saltano il tentativo finale di terminazione del process manager. Qualsiasi errore nell'arresto delle applicazioni, nel drenaggio del manager, nella terminazione o nella persistenza impedisce il rilascio di una ricevuta pulita; le chiamate di arresto ripetute mantengono tale risultato fallito. I cicli di vita nativi dei PID e i gruppi di processi vuoti devono comunque essere verificati in modo indipendente. L'operazione pubblica `stopAll` sulle applicazioni lascia il manager utilizzabile; solo il ciclo di vita dell'owner esegue il suo arresto terminale. Conserva una ricevuta non pulita e il journal nativo. Il ripristino richiede prove sul ciclo di vita registrato dell'owner, sull'inventario delle applicazioni arrestate e sui gruppi di processi del sistema operativo vuoti; la sola modifica di una ricevuta non costituisce mai una prova. Conserva tali evidenze e la ricevuta originale quando registri una riconciliazione esplicita.

La riconciliazione esplicita dei crash supporta launchd su macOS e i servizi di sistema systemd su Linux. La CLI sigilla l'osservazione nativa prima di un drenaggio approvato separatamente, quindi la verifica di nuovo prima di emettere una conferma monouso. La preparazione richiede che tutte le precedenti identità registrate dell'owner risultino certamente terminate e che non vi sia alcun socket dell'owner attivo. Un backend/guardian superstite e il relativo socket rimangono nell'inventario sigillato; non impediscono di preparare un piano revisionabile. Devono essere arrestati, insieme a tutti i processi applicativi e ai socket registrati, prima della conferma. La preparazione non autorizza mai un drenaggio né avvia un nuovo owner. L'owner sostitutivo verifica le stesse evidenze sotto un lock del kernel a descrittore ereditato (`lockf` su macOS, `flock` su Linux). L'uscita dell'helper lascia il lock mantenuto da Node; la terminazione del processo lo rilascia senza rimuovere file di lock obsoleti. La ricevuta originale non pulita rimane intatta e un record durevole di consumo impedisce il replay in caso di pubblicazione interrotta della conferma.

Le evidenze su macOS legano il dominio launchd e l'UUID della sessione di avvio, le identità di nascita dei PID, i discendenti osservati, i gruppi di processi mantenuti e i socket Unix nella directory di esecuzione. Includono anche i worker non-Node. I fence dell'host e del ciclo di vita dei processi condividono il valore stabile `kern.bootsessionuuid`; la modifica del testo legacy `kern.boottime` non è mai prova di un riavvio. Una ricevuta legacy sporca viene preservata e può essere associata all'UUID corrente solo tramite una riconciliazione sigillata esplicita. Le ricevute legacy di arresto pulito rimangono valide per l'avvio ordinario; l'assemblaggio dei log mantiene gli scrittori legacy attivi non confrontabili. I timestamp di nascita dei processi vengono raccolti in UTC tramite un unico contratto di identità condiviso per il recupero dei log, le evidenze native dell'owner e il coordinamento del rollout. Un'identità legacy in ora locale rimane ambigua finché il relativo PID è attivo; la modifica del fuso orario dell'osservatore non può provare la terminazione del processo né rilasciare un fence di aggiornamento. I nuovi piani di ripristino su macOS usano il protocollo 2, quindi gli strumenti di ripristino precedenti li rifiutano invece di interpretare erroneamente l'identità UTC. Usa lo strumento di ripristino e l'owner correnti per tale piano; un owner legacy richiede una procedura di ripristino compatibile revisionata separatamente. I journal di rollout mantengono un campo di nascita legacy null insieme al ciclo di vita canonico in modo che i backend più vecchi mantengano in modo conservativo uno scrittore attivo durante il rollback. A differenza dei cgroup di Linux, i gruppi di processi non possono rivelare un processo non registrato che si è distaccato e ha cambiato padre prima dell'osservazione. Fornisci l'intera coorte registrata e verifica in modo indipendente il drenaggio; osservazioni native incomplete rifiutano il ripristino. Il ripristino non invia mai segnali ai processi né ne adotta gli handle. Consulta la [procedura di ripristino CLI](./cli.md#recover-after-an-execution-owner-crash).

## Modifica del routing dei log dell'owner {#changing-owner-log-routing}

Una unit launchd generata dall'attuale Omnitron conserva stdout strutturato insieme a stderr; systemd utilizza il journal nativo. Consulta i [journal dell'owner e del supervisor](./observability.md#owner-and-supervisor-journals) per i percorsi e i limiti di conservazione. Le unit launchd generate in precedenza possono ancora contenere `StandardOutPath=/dev/null`.

Per una correzione relativa solo al logging, mantieni esattamente lo stesso runtime dell'owner, l'eseguibile Node, gli argomenti, l'ambiente e la policy di riavvio. Esegui il backup della unit installata e modifica soltanto la sua destinazione stdout. Prepara il rollback prima di scaricare il job: la sola modifica di un plist su disco non corregge lo stdout dell'owner attivo. Arresta in modo graceful il backend e l'owner, verifica la ricevuta di arresto pulito dell'owner, ricarica il job corretto, quindi ripristina il backend e l'esatto inventario delle applicazioni. Conferma che i nuovi record JSON e stderr raggiungano la destinazione. Se l'avvio o lo stato di salute delle applicazioni fallisce, arresta in modo graceful i job candidati e ricarica la unit salvata con lo stesso runtime fissato. Preserva i database e i dati degli esperimenti; non ripristinare uno snapshot obsoleto del database sopra le nuove scritture. Un arresto incerto dell'owner richiede una riconciliazione, non l'avvio automatico di un secondo owner.

## Client RPC a lunga durata {#long-lived-rpc-clients}

Il backend si riconnette anche all'execution owner residente in seguito all'interruzione di un socket privato. Ogni connessione ricontrolla la proprietà e i permessi del socket, quindi verifica l'identità dell'owner prima di inviare cursori di eventi conservati, conferme (acknowledgment) o mutazioni. Un owner diverso non viene mai adottato automaticamente. Il polling di osservazione utilizza un proprio trasporto con una scadenza di richiesta di quattro secondi; una richiesta di monitoraggio lenta non può accumulare poll abbandonati né interrompere un'operazione applicativa a lunga durata. Un errore di conferma genera una diagnostica separata rispetto a un errore di osservazione. Entrambe si risolvono quando l'operazione corrispondente ha successo.

Le richieste di osservazione concorrenti condividono la stessa operazione in sospeso. L'attivazione del replay attende tale operazione, inclusi persistenza e conferma, invece di restituire in anticipo perché un poll periodico è già in esecuzione. Una scrittura o una conferma non riuscita lascia comunque record nel journal dell'owner e solleva la diagnostica di consegna; il solo completamento di un'osservazione non è prova di consegna durevole.

I client restituiti da `createDaemonClient()` e il client TCP della flotta si riconnettono alla chiamata successiva dopo una disconnessione del backend. Gli handle di servizio ottenuti con `client.service(name)` rimangono utilizzabili: ogni chiamata risolve il servizio rispetto alla connessione corrente. Netron continua a gestire discovery, serializzazione, proprietà remote e trasporto degli stream.

Le chiamate `Netron.connect(address)` ripetute o concorrenti condividono un unico peer persistente su quell'istanza. Una sostituzione esplicita annulla una riconnessione pianificata obsoleta. Principal distinti o connessioni con proprietà indipendente richiedono istanze Netron separate con ID univoci.

Gli handshake del trasporto binario hanno una durata limitata. La disconnessione rifiuta immediatamente una connessione non completata; l'arresto di Netron annulla gli handshake in sospeso e i timer di riconnessione. Una disconnessione tardiva proveniente da una connessione precedente non può rimuovere un peer sostitutivo con la stessa identità.

Un'invocazione già inviata quando la connessione cade viene rifiutata immediatamente con `TransportLostError`, includendo il relativo `pendingPacketId`. Si tratta di un esito sconosciuto, non di un timeout della richiesta. **Non viene mai rieseguita automaticamente:** una risposta mancante non dimostra che una mutazione non sia stata confermata (commit). Ispeziona l'ID dell'operazione o lo stato corrente prima di decidere se inviarla di nuovo. Gli stream live e i riferimenti appartenenti alla vecchia connessione devono essere riaperti dal rispettivo consumer.

Durante un handoff ordinato, le nuove richieste e i nuovi task ricevono un rifiuto esplicito `SHUTTING_DOWN` mentre il lavoro già ammesso viene completato. Una disconnessione forzata può comunque rendere non disponibile una risposta. La consegna di log e metriche persistenti è un protocollo separato: journal e outbox conservano gli ID originali fino alla conferma di un commit su database, consentendo di rieseguire in sicurezza le conferme perse. Vedi [acquisizione, persistenza e replay](./observability.md#capture-persistence-and-replay). Le chiamate RPC generiche, gli stream live e i gestori di eventi arbitrari non acquisiscono una consegna durevole da una riconnessione del trasporto.

Aggiorna i consumer a lunga durata a questo client prima di fare affidamento sulla sostituzione del backend. L'aggiornamento del backend non può sostituire il codice client già caricato in un altro processo; i consumer più vecchi che conservano un proxy di servizio grezzo richiedono un riavvio controllato separato con la dipendenza aggiornata. Fissa quella dipendenza indipendentemente dal backend, soprattutto per le applicazioni con controlli di integrità runtime registrati.

## Probe socket di breve durata {#short-lived-socket-probes}

Titan PM controlla i vecchi file socket Unix prima di valutarne la rimozione. Una connessione attiva rimane aperta fino al primo greeting del server, a EOF o a una scadenza limitata di 250 ms; solo un `ECONNREFUSED` esplicito su un percorso vecchio e privo di proprietario consente la rimozione. Ciò evita di chiudere immediatamente prima che un'applicazione conservata invii il proprio greeting durante l'avvio del backend.

Netron annulla inoltre un greeting non ancora inviato quando la connessione si chiude e osserva il risultato della scrittura. Una chiusura attesa prima dell'handshake è un evento di debug; un errore di scrittura su una connessione aperta è un errore con `connectionId`, trasporto e `phase: handshake`. Non sopprimere tutti gli errori di scrittura del trasporto: una RPC applicativa non riuscita richiede una propria valutazione della consegna.

## Operazione interrotta {#interrupted-operation}

Controlla l'errore del comando originale e la directory di esecuzione privata prima di intervenire. Non stampare né pubblicare mai il contenuto dei checkpoint: includono la configurazione risolta e le variabili d'ambiente.

| Stato | Azione |
| --- | --- |
| Necessario stato in sola lettura mentre la RPC pubblica è inattiva | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` segnala fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` o `unconfirmed`) senza modificare lo stato |
| Preparato, il backend originale non si è ritirato | `omnitron backend abort /absolute/private/handoff-ID.json` lo riprende |
| Backend ritirato o candidato non riuscito; nessun backend è attivo | `omnitron backend recover /absolute/private/handoff-ID.json` ripristina l'artefatto precedente con una nuova epoca |
| Il successore è pronto, ma la pubblicazione della selezione è stata interrotta | `backend recover` convalida artefatto, owner, epoca e inventario, quindi conferma quel processo esistente |
| Stato di attesa `prepared` utente macOS gestito dopo che la sorgente ripristinata ha pubblicato `ready` ed è uscita | `omnitron --json backend recover --certified-source --check`, quindi `--review <sha256>` per archiviare lo stato di attesa non confermato e autorizzare la continuazione della stessa release |
| Il marcatore del backend appartiene a un processo attivo non correlato o al backend attivo originale | Il ripristino rifiuta il subentro; ispezionalo o annulla una preparazione che non si è ritirata |
| L'owner è terminato, l'inventario è cambiato o il checkpoint è obsoleto | Il ripristino automatico viene rifiutato; riconcilia lo stato effettivo dell'applicazione prima di pianificare la manutenzione |
| Il commit del journal è incerto | Il ripristino legge la concessione durevole prima di preparare un'altra epoca |

I checkpoint di ripristino descrivono una particolare sostituzione, non un backup continuamente aggiornato dello stato del progetto. Non devono essere rieseguiti dopo modifiche non correlate alla configurazione o all'applicazione.

Per le installazioni utente macOS gestite in cui il backend precedente è uscito mentre l'owner è rimasto in `prepared`, il ripristino della sorgente preparata richiede un guardian sostitutivo che annunci `preparedSourceRecoveryProtocol: 1`. La sostituzione del guardian verifica sia il PID terminato sia la supervisione launchd scaricata tra `bootout` e `bootstrap`, e registra `started` prima di `bootstrap` in modo che la ripresa di un passaggio interrotto non emetta mai chiamate `bootout` o `bootstrap` duplicate. In presenza di un blocco durevole, il guardian annulla solo l'esatto ticket originale non confermato e richiede un ticket sostitutivo con il proprio `controllerId` persistito anziché ritentare una conferma persa.

Durante la verifica dell'infrastruttura ripristinata su un handoff `preparedSource`, una probe di integrità Docker congelata e scaduta (`exitCode: -1`) può essere sostituita da una probe successiva superata (`exitCode: 0`) solo in presenza di identico ID container, `startedAt`, stato in esecuzione/sano e timestamp strettamente crescenti. `omnitron backend installation --recovery` separa i controlli dell'ambiente dai controlli del writer e segnala le categorie esatte di `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` o `missing`). Durante la continuazione `--certified-source`, la rotazione del pool di worker è consentita solo quando l'appartenenza delle applicazioni, le generazioni, i watch e i conteggi dei worker corrispondono e l'adozione dell'infrastruttura nativa viene riverificata.

## Diagnostica e accesso {#diagnostics-and-access}

`omnitron status --json` include `execution`; `omnitron backend status --json` segnala PID/identità dell'owner, epoca del controller, fase, età dell'osservazione e fattori bloccanti. Una connessione all'owner mancante rende sconosciuto lo stato dell'applicazione. Il backend non deduce che le applicazioni si siano arrestate a causa di un errore del canale di controllo. `execution.connection` segnala `connected`, `unavailable` o `owner-changed`, il timestamp dell'ultima osservazione riuscita e un errore concreto. Un'osservazione più vecchia di cinque secondi risulta non disponibile ancor prima che venga restituita una richiesta non riuscita. `omnitron backend status` utilizza l'endpoint di stato di controllo indipendente se non è possibile leggere l'inventario delle applicazioni. Console Settings → General mostra le stesse informazioni di connessione e il PID del guardian di supervisione indipendente; la sua barra di stato etichetta i conteggi delle applicazioni conservate come obsoleti (stale) e verifica la raggiungibilità del backend in modo indipendente.

Quando sia l'owner sia il backend contengono `df0cf685`, i poll di stato di routine e i controlli di handoff scambiano identità di processo, stato di salute e cursori di eventi. Una richiesta dell'output recente di un'applicazione ne legge la coda su richiesta. Durante un aggiornamento progressivo (rolling upgrade), un peer più vecchio continua a utilizzare l'inventario completo. Il normale comando `omnitron logs` legge comunque i record acquisiti, inclusa la cronologia conservata.

Il buffer limitato di osservazione live dell'owner conserva 10.000 eventi. Non è l'archivio durevole dei log. Le coppie owner/backend aggiornate acquisiscono i record completi delle applicazioni in un journal SQLite privato, quindi confermano ID esatti e contenuto solo dopo il commit sul database e la proiezione su file. `capture: legacy-owner` identifica il percorso volatile precedente, i cui messaggi di log live possono essere troncati a 4.096 caratteri; un aggiornamento del solo backend non può ripararlo. Le osservazioni live non confermate possono essere rieseguite dopo la sostituzione e l'overflow del buffer rimane una diagnostica visibile. Usa [stato dell'ingestione](./observability.md#interpreting-diagnostics) e le ricevute di replica per valutare la consegna durevole indipendentemente dal buffer live.

I ruoli umani di viewer, operatore e amministratore, oltre all'identità esplicita di mesh observer, possono leggere lo stato del backend. L'attivazione degli artefatti richiede il socket Unix dell'amministratore locale. Gli amministratori HTTP non possono ottenere quell'indirizzo di controllo privato. Netron applica la policy dei metodi per l'identità del chiamante. La CLI locale utilizza l'identità di amministratore autorizzata dal sistema operativo sul socket Unix. Console utilizza l'account autenticato su HTTP e WebSocket. I percorsi degli artefatti eseguibili sono accettati solo attraverso l'interfaccia amministrativa locale.

La topologia locale delle applicazioni rimane nell'owner. I trasporti pubblici del backend si riconnettono attraverso un aggiornamento. I consumer esterni diretti dei servizi applicativi esposti sul precedente trasporto Netron del demone non vengono inoltrati automaticamente all'owner; convalida tali integrazioni prima di abilitare l'esecuzione residente.

`OMNITRON_HOME=/absolute/instance` seleziona una directory di stato isolata del demone per i test o per un'istanza configurata separatamente. I container Console hanno un nome specifico per istanza e un'etichetta di proprietà; l'istanza predefinita mantiene `omnitron-nginx`. Un container legacy deve dimostrare la proprietà tramite il proprio mount di configurazione prima di poter essere sostituito o arrestato. L'arresto di un'istanza senza Console abilitata non rimuove mai un container Console. I percorsi delle applicazioni e l'infrastruttura dello stack non vengono rimappati; sono comunque necessari listener distinti e una configurazione dedicata dell'infrastruttura. Non modificare la variabile `HOME` della shell per isolare un demone.

## Aggiornare una flotta di backend gestiti {#upgrade-a-fleet-of-managed-backends}

Un controller standalone può distribuire e attivare un backend Omnitron su un massimo di 128 server Linux remoti registrati con supervisione systemd indipendente. Tutti i target devono disporre di una chiave host SSH fissata, di un execution owner integro e di un guardian che annunci `kernelHandoff@1`. Il controller aggiorna i server nell'ordine richiesto e verifica ciascun handoff prima di contattare il server successivo per l'attivazione. I processi applicativi restano associati al rispettivo owner esistente.

La pianificazione della flotta esegue il normale comando `backend upgrade --check` del candidato su ciascun nodo. CLI, Console e aggiornamento locale utilizzano quindi gli stessi contratti dell'owner, lo stesso ambito di database attestato e le stesse regole di compatibilità delle migrazioni. Un worker standalone verifica il proprio registro SQLite; un controller o un worker registrato verifica anche il registro PostgreSQL. Metadati di checksum compatibili richiedono un guardian in grado di verificarli. Le modifiche effettive allo schema continuano a richiedere la transizione separata del database; la flotta non applica migrazioni né aggira un rifiuto del guardian. Il supervisor rivalida le identità del candidato e del runtime attivo al momento dell'applicazione del piano revisionato.

Per un guardian più datato, qualifica la relativa transizione su Linux nativo prima della finestra di manutenzione. Esegui la fixture del repository su un host nativo isolato oppure utilizza il workflow **Qualify a managed backend handoff** specificando i commit completi del runtime attivo e del candidato e l'esatta versione target di Node. La pubblicazione su GitHub e npm non è necessaria per la qualificazione da sorgenti locali verificati. Il risultato deve identificare gli artefatti esatti e i ruoli runtime sottoposti a test; un test eseguito esclusivamente in container non qualifica la supervisione nativa dei servizi. Il test avvia un'applicazione, sostituisce il guardian, verifica l'identità dell'owner ed esegue un aggiornamento e un rollback del backend controllando richieste applicative e log.
Lo scenario nativo completo aggiorna prima il guardian, quindi verifica la sostituzione e il rollback del backend sotto quel guardian, il ripristino da crash e il rollback del guardian con un coordinatore interrotto. Lo scenario separato `--backend-only` mantiene deliberatamente il guardian originale e qualifica soltanto tale operazione più circoscritta.

La stessa fixture nativa qualifica anche la sostituzione di un execution owner tramite `--owner-roundtrip`. Verifica che il footprint revisionato contenga esattamente la propria applicazione contatore privata e nessun container di proprietà, quindi utilizza il normale arresto dello stack vincolato al digest. La stessa operazione funziona sia con il vecchio backend mantenuto sia con il candidato; questa fixture non qualifica l'estensione separata di conservazione dell'infrastruttura. Conferma l'arresto pulito del vecchio owner, seleziona il candidato tramite la CLI pubblica e riavvia i servizi di sistema univoci di test. Lo stack deve rimanere fermo fino a un avvio esplicito. La fixture ripete la sequenza per il rollback, confronta esattamente il journal delle migrazioni esistente e verifica che ogni processo di test registrato sia terminato. Il journal del produttore viene confrontato con le righe di log durevoli in SQLite attraverso entrambi i cambi di owner: timestamp e testo multilinea devono coincidere, senza perdite né duplicati. Ciascun servizio Linux privato di owner/guardian è limitato a 2 GiB di memoria, una CPU e 128 task, inclusi i relativi processi figli.
Questo scenario richiede una pausa dell'applicazione in un'installazione reale; un handoff del backend riuscito non qualifica la sostituzione dell'owner.

L'execution owner, il guardian e il backend attivo possono utilizzare tre runtime diversi. Osserva ciascun ruolo in modo indipendente e qualifica la combinazione esatta con `--initial-guardian` e `--initial-backend`; se omessi, entrambi utilizzano per impostazione predefinita l'artefatto dell'owner. Il rollback ripristina ciascun ruolo originale. Ad esempio, dalla root del repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Per testare uno stack di sviluppo e una release applicativa fissata attraverso la stessa sostituzione dell'owner, aggiungi `--application-sdk <installed-package>` e `--application-sdk-commit <full-sha>` al comando. Ricava lo SHA dalla release applicativa revisionata. Prima di creare i servizi, la fixture verifica il nome del pacchetto installato, il timbro di build pulito e il commit. Il risultato registra il commit del framework applicativo insieme al commit e all'hash dell'artefatto dell'execution owner. Ciò supporta un SDK applicativo rilasciato indipendentemente dal controller.

Utilizza artefatti usa e getta sigillati, compilati per l'host e per la sua esatta versione di Node. La fixture usa dati applicativi privati e job launchd/systemd univoci. Su Linux sono necessari i permessi per creare i relativi servizi di sistema isolati. La qualificazione nativa su GitHub include la sostituzione e il rollback dell'owner con le versioni precedente e candidata selezionate; un owner attivo con versionamento separato richiede comunque la verifica della propria combinazione esatta di ruoli prima dell'attivazione.

Per un progetto che necessita di un controller MASTER, usa la stessa fixture con `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Si tratta di una modalità separata rispetto a `--owner-roundtrip` e `--backend-only`. Il file JSON deve appartenere all'utente, essere un file regolare con permessi 0600 e contenere valori espliciti per `port` e `httpPort`. Prepara un database PostgreSQL di loopback separato e passane l'URL come `OMNITRON_DATABASE_URL`. Lo scenario esporta `managedMasterScenario(context)`, usa `context.createClient()` per i servizi pubblici, registra i propri PID figli con `context.track(...)` e restituisce `{ success: true }` solo dopo il superamento delle relative asserzioni. La fixture comune gestisce il ciclo di vita e la pulizia nativi di owner/guardian; lo scenario non deve avviare un altro demone anonimo né duplicare migrazioni. Le fixture esterne di database/archivio restano responsabilità del chiamante. Un `DOCKER_HOST` Unix esplicito viene inoltrato al runtime nativo azzerando eventuali selettori di contesto/TLS Docker in conflitto.

I file unit di sistema della fixture vengono creati in modo esclusivo e tracciati per identità, contenuto e permessi. Un piano del guardian verificato autorizza esclusivamente la sua sostituzione esatta; la pulizia rifiuta un file sostituito. Questo protegge i servizi non correlati anche quando la configurazione o la transizione viene interrotta. Si tratta di strumenti di qualificazione isolati, non di un percorso alternativo di attivazione in produzione.

Una sonda di disponibilità fallita registra la propria fase di transizione, i risultati e le durate separati di HTTP e owner-RPC, le identità di processo restituite e il ritardo dell'event loop dell'osservatore. Ispeziona `availability-probe-failed` nell'output dell'esecuzione e `probe-failures.jsonl` nella directory conservata della fixture. L'applicazione segnala inoltre scritture lente dell'evidenza di log attesa dalla fixture. `availability-final` e il file conservato `availability-summary.json` mantengono i conteggi delle sonde anche quando una fase successiva fallisce. Il coordinatore interrotto conserva stdout, stderr ed errore terminale in `coordinator-result.json`; il suo budget di checkpoint di 180 secondi include la verifica completa dell'artefatto. Il fallimento di un processo figlio viene segnalato immediatamente anziché essere ritentato come verifica di readiness. Le scadenze delle sonde HTTP e RPC restano invariate. Un errore di disponibilità respinge comunque la qualificazione anche quando le transizioni del ciclo di vita riescono; la conservazione completa dei log è una verifica separata.
Segui la [procedura di transizione del guardian](#updating-the-guardian) per l'installazione una tantum. L'handoff della flotta inizia solo dopo che il guardian supporta il protocollo. Il primo runtime di gestione deve essere installato tramite un percorso nativo qualificato separatamente, anziché chiedere a un guardian più datato di eseguire un handoff di flotta non supportato.

### Pubblicare il batch sul controller {#publish-the-batch-to-the-controller}

Compila e qualifica lo stesso commit Git pulito per ciascuna architettura Linux distinta e ciascuna versione esatta di Node presente nella flotta. Importa le directory sigillate con l'account del demone del controller. Una pipeline di rilascio può eseguire questo passaggio una volta per variante. Più server possono riutilizzare una stessa build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Il catalogo privato registra il commit sorgente, la piattaforma target e la versione di Node, lo SHA-256 del runtime, lo SHA-256 dell'archivio compresso e il numero di byte. Un'importazione ripetuta della stessa build è sicura. Un runtime diverso per lo stesso commit e target richiede di risolvere la discrepanza di build. Il publisher può ammettere architetture esterne senza eseguire il binario Node contenuto. Solo il publisher locale può fornire percorsi del filesystem.

Il nodo ricevente convalida le voci dell'archivio prima dell'estrazione e ripristina i permessi di ciascun file regolare convalidato prima di verificare l'hash del runtime sigillato. I bit eseguibili restano identici anche quando il servizio usa `umask 077`; il ricevente non modifica la maschera a livello di processo. Bit di modalità speciali, voci scrivibili da gruppo/altri, collegamenti esterni alla struttura convalidata dell'archivio e cambi di proprietà vengono rifiutati. La distribuzione non modifica il runtime selezionato né avvia alcun backend.

### Distribuire, revisionare e attivare {#distribute-review-and-activate}

Per un canary seguito dalla produzione, sostituisci il commit effettivo di 40 caratteri e i nomi dei nodi registrati. Senza argomenti nodo il controller seleziona tutti i nodi remoti registrati in ordine alfabetico per nome. Il controller locale segue una propria procedura di handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Per un batch qualificato in una finestra pianificata, distribuzione, qualificazione e attivazione possono essere richieste con un unico comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Con `--stage`, il controller abbina ciascun runtime attivo a una variante esatta del catalogo, la trasferisce tramite la connessione SSH registrata e chiede all'installazione ricevente di verificarla e memorizzarla. Lo staging preserva la selezione attiva. Ometti `--stage` per ispezionare le build già installate tramite `omnitron backend install <runtime>`. Un singolo target bloccato impedisce l'attivazione dell'intero piano. Un piano riuscito registra l'esatto artefatto di rollback, il candidato, la revisione di selezione corrente, il PID del backend, l'owner e l'inventario delle applicazioni. Vincola inoltre il digest della configurazione effettiva nonché gli ID esatti e le revisioni delle operazioni di backup. CLI e Console mostrano tali permessi di annullamento prima dell'applicazione; gli archivi di backup completati vengono conservati.

In Console, apri **Nodes → Managed backend updates → Plan update**. Scegli un commit del catalogo e seleziona i server nell'ordine canary, oppure scegli esplicitamente **All registered remote nodes**. Una selezione vuota non autorizza l'intera flotta. Abilita **Stage from controller catalog** se la distribuzione è necessaria. Esamina i risultati per ciascun server e seleziona **Apply reviewed plan**. Il parametro `?rollout=<plan-id>` dell'URL di Nodes e `fleet rollout status <plan-id>` si riferiscono alla stessa operazione persistita. CLI e Console mostrano lo stato complessivo del batch e l'esito di ciascun target. Se la preparazione è bloccata, ispeziona il target interessato in Console oppure il relativo campo `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Il motivo descrive il controllo non superato. Ad esempio, se il guardian segnala un'operazione in corso, ispeziona tale operazione prima di preparare un nuovo piano. La ricevuta originale rimane disponibile sotto il proprio ID.

Il pannello avanzato del bundle sorgente del workspace segnala un'operazione legacy separata.
Dopo ciascun handoff riuscito, il controller verifica la readiness dell'applicazione e l'identità dell'owner e prosegue al server successivo. Se la procedura di accettazione richiede anche l'avanzamento di un watermark di replica, il completamento con successo di una transazione pubblica o la verifica del risultato da parte di un operatore, utilizza un piano dedicato per il canary. Completa tale verifica prima di inviare un secondo piano per i server rimanenti. Le sessioni amministrative possono preparare, avviare e riconciliare un rollout. L'accesso in lettura consente a operatori e visualizzatori di seguire l'avanzamento. Ogni operazione sul server riverifica l'autorità dell'amministratore che l'ha avviata.

Una rotazione sana del pool può modificare un PID o un digest dell'inventario dopo la qualificazione. Se l'invio non è ancora iniziato, crea un nuovo piano ed esamina le identità aggiornate. Conserva la ricevuta originale a fini di audit. Un rifiuto per stato obsoleto non dimostra che sia avvenuta un'attivazione né che sia stato eseguito un rollback. Dopo l'invio, ispeziona l'ID originale. Segui un'operazione ancora in corso e riconcilia un esito incerto prima di creare un altro piano.

Il ripristino automatico segue la concessione al controller dimostrata dal successore e preserva la configurazione revisionata. Il relativo elenco di annullamento è vuoto: il rollback non può annullare backup avviati dopo la revisione originale. Un nuovo tentativo attivo deve terminare prima che il rollback possa completare il drenaggio. I piani storici privi di ammissione di backup revisionata restano leggibili, ma non possono essere attivati; prepara un nuovo piano per il protocollo corrente.

### Ripristinare un nodo accettato {#reverse-an-accepted-node}

Ripristina un target sano e accettato correttamente con un nuovo ID di piano. Indica esattamente un solo nodo e usa il suo commit sorgente completo precedente. Il runtime conservato è già installato, quindi ometti `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Ispeziona il JSON prima di applicare. Verifica che ci sia esattamente un target pronto e che identità del proprietario e PID siano invariati. Il suo campo `previous` deve corrispondere al runtime accettato. Il suo campo `candidate` deve corrispondere allo SHA-256 completo salvato per quel nodo nella ricevuta dell'operazione diretta. Il JSON espone gli hash completi.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se la readiness si è degradata, interrompi ulteriori aggiornamenti e ispeziona selezione, proprietario e inventario. Riconcilia prima un'eventuale ricevuta incerta. La riconciliazione osserva l'esito senza annullarlo. Un piano di ripristino rifiutato richiede una procedura di ripristino con fencing esaminata separatamente.

### Seguire un batch o recuperare un handoff interrotto {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

La pianificazione restituisce un ID mentre la qualificazione prosegue. Con `--apply`, la CLI attende il completamento della qualificazione prima di inviare l'identità verificata. Usa `--json` per l'automazione e `--request-id <uuid>` quando un chiamante richiede una pianificazione idempotente. Lo stesso ID vincola il commit richiesto, la selezione dei nodi e la scelta di staging. La chiusura di un client dopo l'invio lascia il lavoro accettato sul controller.

In caso di errore di attivazione, il controller interrompe l'invio ai nodi successivi e registra l'esito osservato. Prima dell'invio, un rifiuto lascia in esecuzione l'istanza corrente. Un target `failed` può indicare runtime originale, PID e revisione di selezione invariati. Un target `rolled-back` richiede evidenza di un'attivazione seguita dal ritorno al runtime precedente fissato. La semplice presenza dell'artefatto precedente non dimostra un rollback.

Un candidato confermato con readiness non superata può essere restituito quando il guardian verifica ancora la proprietà. I nodi completati con successo in precedenza mantengono le versioni accettate. Un batch può quindi risultare `failed` mentre un target precedente è `succeeded` e i target successivi non sono mai stati inviati. CLI e Console conservano questi esiti per singolo target, incluso il risultato autorevole della riconciliazione finché una lettura successiva non è disponibile.

Una ricevuta `uncertain` successiva all'invio blocca un nuovo rollout finché la riconciliazione non verifica le evidenze dal vivo. La riconciliazione osserva il nodo senza rieseguire l'handoff né riparare un'applicazione non sana. Se non è possibile dimostrare l'identità, l'operazione rimane incerta. Dopo aver esaminato un risultato terminale, crea un nuovo piano per eventuali nodi rimanenti.

I cluster multi-controller con elezione richiedono il fencing lato destinatario tra i leader; questo workflow rifiuta l'invio in tale configurazione. L'aggiornamento del proprietario dell'esecuzione, il cambio di versione di Node o l'applicazione di modifiche allo schema richiedono ciascuno una transizione qualificata separatamente. Il container locale della Console segue la procedura di pubblicazione del proprio controller.

### Conservazione del file della unit di servizio {#service-unit-file-preservation}

Il ripristino di Systemd conserva il proprietario e i bit di permesso del file di servizio verificato, anche in presenza di una umask di processo restrittiva. Scrive un file regolare temporaneo esclusivo, ne esegue il flush, ricontrolla l'identità e il contenuto originali, quindi sostituisce il file in modo atomico ed esegue il flush della relativa directory. Un collegamento simbolico su uno dei due percorsi o una modifica concorrente fa rifiutare la sostituzione invece di seguire il collegamento.
