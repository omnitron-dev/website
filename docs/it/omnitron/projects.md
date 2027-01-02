---
id: "it/omnitron/projects"
slug: "/it/docs/omnitron/projects"
title: "Progetti e stack"
description: "Crea o registra progetti Xec e Kysera, esegui comandi one-shot e supervisiona applicazioni in ambienti denominati."
locale: "it"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# Progetti e stack {#projects-and-stacks}

Registra un repository una sola volta. Un progetto possiede le proprie applicazioni e librerie interne;
uno stack seleziona le applicazioni, l'infrastruttura e il posizionamento per un ambiente denominato.
`local`, `test`, `stage` e `prod` sono normali nomi di stack, non progetti separati.
Uno stack può essere eseguito su una singola macchina oppure estendersi su più nodi, combinando processi, container
e servizi esterni configurati esplicitamente.

| Confine | Possiede | Non implica |
| --- | --- | --- |
| Progetto | Repository, definizioni delle applicazioni, librerie interne, configurazioni degli stack | Un singolo server o un singolo ambiente |
| Stack | Selezione delle applicazioni, override dei servizi, nodi, policy di deploy | Un nuovo progetto o una copia del codice sorgente |
| Posizionamento | Una particolare applicazione o servizio su un nodo fisico | La titolarità dell'intero stack |
| Connessione al servizio | Destinazione esplicita e credenziali di un consumer | Il permesso di distribuire o arrestare il provider |

Mantieni il codice interno condiviso nei pacchetti del workspace. Recupera le librerie versionate in modo indipendente
dal [registro dei pacchetti Omnitron](../getting-started/package-registry.md) e blocca le loro versioni. Un checkout di sviluppo è un
override locale esplicito, non una dipendenza di produzione dal filesystem di un altro repository.

## Scegliere un progetto in base al carico di lavoro {#choose-a-project}

Omnitron 0.4.15 offre scelte indipendenti per automazione, storage e supervisione in **Progetti → Crea progetto**. Seleziona un job qui sotto per vedere il comando CLI corrispondente. Esegui ciascun esempio in una propria directory vuota.

:::tabs{label="Scegli un progetto standalone"}
:::tab{label="Xec" value="xec"}
Usa Xec per un controllo on-demand sul repository. Lo starter ha una sola dipendenza di runtime, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Il comando verifica i programmi generati con Node, stampa i nomi dei file e termina. Estendi `starter-task.js` con le operazioni che il tuo controllo deve eseguire.
:::
:::tab{label="Kysera" value="kysera"}
Usa Kysera quando uno script deve archiviare e recuperare dati. SQLite ti permette di provare l'intero flusso sulla tua macchina.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Il comando crea `starter_events` in `starter.sqlite`, inserisce un evento tramite l'esecutore Kysera e lo rilegge tramite il suo ID. Per un database PostgreSQL o MySQL esistente, seleziona `--database postgresql` o `--database mysql` al momento della creazione e fornisci `PROJECT_OBSERVATIONS_DATABASE_URL` quando esegui il comando. Usa un database in cui l'esempio possa creare una tabella e scrivere una riga.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combinali per un job che deve lasciare un risultato durevole, ad esempio la registrazione dell'esito di un controllo locale.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec verifica i programmi e invoca il comando per i dati. L'output include l'ID dell'evento salvato. Ogni nuova invocazione scrive una riga. Il manifest include Xec, l'esecutore Kysera, Kysely e il driver SQLite. Aggiungi le query di report e la pianificazione quando il carico di lavoro lo richiede.
:::
:::

Ogni esempio viene eseguito fino al completamento e dichiara zero stack. Se un processo deve rimanere online, seleziona `--service node` per un worker semplice oppure `--service titan` per il ciclo di vita applicativo di Titan. Omnitron dichiara quindi uno stack `dev` e osserva la readiness del worker. Puoi combinare entrambi i servizi con le stesse scelte di automazione e storage.

Per gestire il task tramite il controller, genera la sua definizione nella directory del progetto con `npm run --silent pipeline`. Il README generato ti guida nella verifica, nel salvataggio, nella revisione e nell'avvio di quella stessa definizione. L'esecuzione e il relativo output compaiono sotto **Pipeline** nel workspace di sistema. La revisione fissa il grafo e la directory di lavoro. L'esecuzione utilizza i sorgenti e le dipendenze presenti in quella posizione all'avvio del run.

L'[intervista di Studio](./studio.md#try-agent-studio) offre un percorso guidato per scegliere le stesse funzionalità e osservarne gli effetti prima di creare i file.

## Importare un progetto Xec o Kysera esistente {#bring-an-existing-project}

Dal repository o dal membro del workspace che vuoi gestire, ispeziona le dichiarazioni dei pacchetti rilevate, genera la configurazione e quindi registra la directory.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

L'anteprima legge i manifest dei pacchetti e i membri dichiarati del workspace npm, Yarn o pnpm. La scrittura aggiunge soltanto `omnitron.config.ts` con `apps` e `stacks` vuoti. Gli script, le dipendenze, il lockfile e il database esistenti mantengono il loro ciclo di vita attuale. Se il repository dispone già di una configurazione, esaminala e procedi direttamente alla registrazione.

## Iniziare con una sola configurazione {#start-with-one-configuration}

Definisci le applicazioni una sola volta nel file `omnitron.config.ts` alla radice e descrivi gli ambienti
nella sua mappa `stacks`. Registra la radice, quindi usa la stessa identità di progetto ovunque:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Consulta [configurazione](./configuration.md), [override dell'infrastruttura](./infrastructure.md#stack-level-overrides)
e [ammissione delle release](./releases.md). La promozione di una release non crea un altro progetto.

## Comporre configurazioni in un repository di grandi dimensioni {#compose-configurations-in-a-large-repository}

Una directory di configurazione gestita in modo indipendente all'interno dello stesso repository può
fornire stack al progetto proprietario. Rimane una sorgente di configurazione, non un altro
workspace nel menu dei progetti. Ogni stack di origine riceve un nome esplicito e univoco nel
progetto proprietario:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console espone la stessa operazione tramite **Progetti → Importa stack**. La directory
deve risolversi all'interno del repository registrato; i symlink non possono uscire da tale confine.
Mappa tutti gli stack di origine configurati e quelli creati dall'utente. Una collisione di nomi viene rifiutata.
La configurazione è codice eseguibile del progetto: importarla è un'operazione da amministratore.

Un nuovo `project add` per una directory già appartenente a un progetto registrato viene rifiutato
con l'indicazione di importarne gli stack. Le impostazioni del progetto mostrano le sorgenti di configurazione;
la navigazione rimane **progetto → stack**.

## Consolidare una registrazione precedente senza interrompere le applicazioni {#consolidate-an-older-registration-without-interrupting-applications}

Se una sottodirectory del repository era stata registrata in precedenza come `sample-research`, associa
esplicitamente la sua identità di runtime esistente:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Questa operazione rimuove atomicamente il progetto separato dal catalogo e ne assegna la configurazione
a `sample`. Non arresta, riavvia né rinomina i processi. Le impostazioni di avvio automatico, i segreti,
i checkpoint, le identità di log/metriche e le registrazioni di esperimenti esistenti mantengono i loro
namespace originali. Le operazioni CLI sugli stack risolvono i nomi pubblici verso tali namespace.
`omnitron logs sample/research/api` risolve la stessa applicazione del suo nome precedente.
La diagnostica di processo a basso livello può comunque mostrare il nome di runtime mantenuto.

I log e le metriche a livello di progetto includono le sorgenti di configurazione possedute; selezionando un singolo
stack li si restringe a quella sorgente. Console ripristina una selezione salvata della precedente
registrazione all'interno del progetto proprietario. La mappa dell'infrastruttura utilizza la stessa titolarità.

La RPC richiede `expectedRevision`; CLI e Console forniscono la revisione del catalogo che hanno
letto. Una modifica concorrente rifiuta l'operazione anziché sovrascriverla. La titolarità della configurazione
e la rimozione della riga del progetto precedente vengono confermate insieme in SQLite con durabilità sincrona FULL.
Il ripristino e l'enumerazione dei backup del database includono ogni sorgente.

Per annullare soltanto il cambio di titolarità, senza ripristinare la cronologia più recente:

```bash
omnitron project configuration detach sample research
```

Ciò ripristina la precedente registrazione standalone e ne preserva lo stato di runtime.
Non ripristinare un vecchio database completo del daemon sopra la telemetria più recente per annullare un'importazione.
Un progetto proprietario con configurazioni importate non può essere rimosso finché queste non vengono scollegate.

## Riutilizzare un servizio oltre i confini del progetto {#reuse-a-service-across-project-boundaries}

Un progetto consumer non importa la configurazione del provider né ne condivide il ciclo di vita.
Dichiara una destinazione esterna utilizzando `serviceOverrides.external` di uno stack; associa
le credenziali del consumer tramite le funzionalità per i segreti del progetto. Il provider rimane
responsabile del proprio deploy, dei dati e della disponibilità. L'arresto del consumer non deve
arrestare il provider né rimuoverne i dati. Usa credenziali separate con privilegi minimi per
ciascuno stack consumer, con una versione esplicita di API/protocollo e una policy di compatibilità.

Oggi queste connessioni sono endpoint espliciti. Un override esterno disabilita il provisioning
locale di quel servizio; la topologia riporta evidenze di configurazione, non la prova
di traffico attivo o stato di salute. Il discovery dei contratti cross-project, la selezione automatica
del provider e il rollout consapevole dei consumer sono capacità future del control plane, non
permessi impliciti derivanti da un endpoint o da un nome visualizzato condiviso.

Consulta il [workspace della topologia](./topology.md) e il
[contratto del control plane resiliente](./resilient-control-plane.md) per la distinzione
tra posizionamento desiderato, stato osservato ed esecuzione ammessa.


## Verificare l'avvio di uno stack standalone {#verify-a-standalone-stack-start}

Per mantenere uno stack locale su codice revisionato mentre il checkout di sviluppo cambia,
[prepara e seleziona una release locale](./releases.md#pin-a-local-stack). Registra la
selezione per ciascuno stack. Le relative directory di lavoro e i dati persistenti rimangono
associati al progetto registrato.
Un percorso di checkout non è una prova della modalità di sviluppo: ispeziona l'identità
di release dell'applicazione in esecuzione. Consulta [modalità di sviluppo e release selezionata](./releases.md#development-mode-and-a-selected-release)
per l'attuale confine di selezione a livello di stack e il comportamento HMR.

Prima di avviare uno stack locale, apri **Stack → Diagnosi** oppure esegui
`omnitron stack diagnose sample local`. Questo controllo di sola lettura mostra chi gestisce
ciascun servizio e quali prerequisiti possono essere verificati mentre le applicazioni sono ferme.

Quando intendi avviare lo stack, esegui `omnitron --json stack start sample local`.
Verifica il codice di uscita, `data.outcome` e i conteggi `data.online` e `data.total`.
Un avvio parziale restituisce il codice di uscita 1. Se la connessione cade, leggi lo stato
corrente prima di inviare un altro avvio.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Apri la sezione **Applicazioni** dello stack in Console oppure leggi le righe **Apps**
nello stato CLI. **Processo** e **Salute** sono colonne separate: processi online
possono aver fallito i controlli di dominio. Il riepilogo dello stato di salute dello stack identifica avvisi,
errori e osservazioni mancanti; il dettaglio conserva l'applicazione e il nodo.
**Prerequisiti di avvio** verifica configurazione e provisioning senza avviare
nulla. Consulta [letture di processo e salute](./diagnostics.md#process-health-and-start-prerequisites).

I deploy standalone utilizzano il normale flusso di avvio. Su un cluster HA
registrato, un operatore che ripristina un'installazione precedentemente arrestata può
[riprendere la sua release verificata](#resume-installed-applications).

## Arresti confermati dello stack {#confirmed-stack-stops}

In Console, seleziona **Rivedi arresto…** sulla scheda di uno stack o nella relativa pagina dei dettagli. Lo stesso inventario in sola lettura è disponibile per i visualizzatori con `omnitron --json stack stop <project> <stack> --dry-run`. Ogni riga identifica il nodo, la registrazione del runtime, le applicazioni e i container. Un owner non disponibile o un binding di origine mancante viene visualizzato con la relativa motivazione e impedisce la conferma. L'apertura o la chiusura della revisione non modifica la ripresa automatica né crea un'operazione di arresto.

Scegli se arrestare **applicazioni e infrastruttura** (impostazione predefinita) oppure **solo le applicazioni**, mantenendo i container dello stack. Per quest'ultima opzione, usa `--keep-infrastructure` sia in fase di revisione che di esecuzione:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Gli operatori possono confermare l'inventario esaminato in Console. Per l'automazione, passa il valore `data.digest` restituito allo stesso comando con `--review <digest>`.
Gli amministratori locali che preparano una transizione a freddo del runtime possono inoltre passare `--for-runtime <artifact>` (mantenendo l'infrastruttura a freddo e conservando i backup) e `--backup-window-minutes <1-60>` (valore predefinito `15`).
Il digest vincola sia la modalità scelta sia l'inventario di applicazioni e risorse.
La modifica della modalità, della generazione del processo, dell'allocazione o dell'elenco delle risorse richiede una nuova revisione.
Un exit status diverso da zero e un digest nullo indicano che non è stato possibile verificare l'impatto completo.
Dopo un'interruzione di rete incerta, ispeziona lo stato dell'arresto generale, locale o con `--keep-infrastructure` tramite `omnitron stack status <project> <stack>` (verificando `stopOperation`).
Per arresti **completi** remoti (senza `--keep-infrastructure`), conferma lo stato con `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`;
per le release immutabili selezionate sui destinatari registrati, conferma gli avvii con `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` (vedi [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` prepara un piano con verifica della proprietà su **ogni nodo partecipante prima di inviare qualsiasi comando di arresto**. Ogni nodo registra un'identità dell'operazione nel proprio journal SQLite privato, le generazioni correnti delle applicazioni e gli ID immutabili dei container Docker. I piani scadono dopo dieci minuti prima dell'esecuzione.
La preparazione non arresta le applicazioni né rimuove i container.

Una volta ammessa l'operazione, il controller disabilita in modo durevole la ripresa automatica dello stack. Il process owner rende persistente una execution fence separata prima di terminare qualsiasi processo. Tale fence rifiuta inoltre i riavvii del watcher, lo scaling e gli avvii automatici di ripristino. Un nuovo avvio esplicito dello stack può rimuoverla solo dopo che l'arresto precedente è stato confermato.

Nella modalità predefinita, le applicazioni terminano prima della rispettiva infrastruttura.
La riconciliazione dell'infrastruttura e il provisioning già ammesso vengono completati prima della rimozione controllata dei container. I volumi Docker vengono mantenuti. Un'uscita fallita del processo impedisce la rimozione dell'infrastruttura su quel nodo.

Con `--keep-infrastructure`, la terminazione delle applicazioni e la relativa execution fence restano identiche, ma i container esistenti, la proprietà dell'infrastruttura e l'inventario dei target remoti vengono mantenuti. La release selezionata rimane invariata. La ripresa automatica delle applicazioni è disabilitata in entrambe le modalità: mantenere i container non riabilita le applicazioni dopo un riavvio del backend o dell'owner. Usa un avvio esplicito dello stack al termine della manutenzione. Uno stack di applicazioni arrestato può quindi avere un'infrastruttura in esecuzione; ispeziona separatamente `stack runtime` e la diagnostica dell'infrastruttura. Gli altri stack e le connessioni RPC dei nodi rimangono disponibili.

Il nodo restituisce una ricevuta durevole solo dopo la conferma della terminazione dei processi, del ritiro dei servizi RPC e dell'esito richiesto per l'infrastruttura: assenza dei container per un arresto completo, oppure gli stessi ID dei container mantenuti per un arresto delle sole applicazioni.
Un inventario dei container mantenuti modificato lascia l'operazione non confermata. Ripetere un'identità di operazione ne riconcilia la ricevuta; una vecchia ricevuta non può confermare una generazione successiva dell'applicazione. Un timeout o una connessione persa rimane **non confermato**. Non significa che le applicazioni si siano arrestate e non attiva alcun fallback che termini i processi in base al solo nome dell'app, alla porta o alla directory.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

La risposta include `stopOperation`: la sua identità, la fase, l'intento consolidato, gli esiti per singolo nodo e i motivi diagnostici. Console utilizza lo stesso stato persistito, anche dopo un ricaricamento della pagina o del backend. Un arresto fallito conserva le risorse necessarie per la riconciliazione; completalo prima di avviare un nuovo deployment. Ogni arresto avviato dall'utente registra l'esito positivo o negativo nell'audit trail.

### Ripresa delle applicazioni installate {#resume-installed-applications}

Dopo che un operatore ha confermato un arresto firmato, il controller eletto può riprendere le stesse applicazioni installate sui rispettivi nodi originali. Usa **Riprendi app installate** in Console oppure esegui:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Ogni nodo deve essere ancora associato allo stack di origine e conservare le generazioni dei processi arrestate e gli artefatti di release verificati. L'arresto deve identificare l'operazione esatta di ciascun nodo e non deve aver rimosso alcun container. Un cambiamento di posizionamento, una capability mancante dell'owner, una ricevuta precedente priva dell'ID operazione del nodo o un'installazione mancante impediscono il ripristino. Esamina un nuovo arresto per sostituire una ricevuta precedente. Usa il deployment quando un'applicazione necessita di una release o di una configurazione diversa.

Il process owner associa la generazione dell'applicazione, la configurazione di avvio, il manifest, l'archivio e l'albero di installazione al momento dell'avvio verificato. Un aggiornamento del backend da solo non può ricostruire questa evidenza per un vecchio owner. Le applicazioni Node classiche devono confermare la disponibilità tramite IPC entro 30 secondi (ad esempio, `process.send?.("ready")`).

La preparazione verifica ogni nodo prima del primo avvio. Ciascun owner riprende le proprie applicazioni in ordine di dipendenza. Un nodo conferma l'esito positivo solo dopo averle osservate tutte online. Il risultato identifica l'operazione, i singoli nodi, le applicazioni osservate, il tempo impiegato e l'eventuale motivo di errore. La perdita di una conferma attiva la lettura della ricevuta durevole del nodo. Il controller interrompe l'invio al primo target incerto. La CLI restituisce un codice di uscita diverso da zero per un risultato parziale o non confermato.

Usa lo stato dello stack per ispezionare `resumeOperation` persistita dopo una disconnessione. Un'osservazione descrive le applicazioni in quel preciso istante. Per lo stato di salute attuale, ispeziona i posizionamenti live dello stack e la diagnostica delle applicazioni. Dopo un avvio parziale, ispeziona i nodi interessati, quindi esamina e completa un nuovo arresto prima di tentare un altro ripristino. Il ripristino lascia in vigore la policy di avvio automatico precedentemente disabilitata.

### Allocazioni esistenti e rollout {#existing-allocations-and-rollout}

Le configurazioni generate per i nodi contengono `managedOrigin: { project, stack }` e `infrastructureOwnership: 'controller'`. Lo stack di origine detiene la proprietà del provisioning e delle migrazioni; l'allocazione locale generata utilizza connessioni risolte esplicitamente e avvia le applicazioni senza introdurre un altro stack di infrastruttura. Vedi [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership). Sia l'arresto remoto tramite controller sia l'arresto diretto di tale stack locale generato utilizzano lo stesso protocollo vincolato all'origine, inclusa la relativa infrastruttura. La pubblicazione preserva il binding e rifiuta di sovrascrivere un'allocazione di proprietà di un altro stack.
Un'allocazione esistente priva di binding richiede una migrazione esplicita e verificata tramite evidenze; un nuovo controller non deduce mai la proprietà dal nome del progetto. I vecchi owner e i nodi privi di questo protocollo devono essere aggiornati prima che sia disponibile l'arresto remoto confermato. Un destinatario deve confermare esplicitamente `keepInfrastructure: true` nel proprio inventario/piano e nella ricevuta per un arresto delle sole applicazioni. Un destinatario legacy che ignora il campo viene rifiutato durante la preparazione, prima che qualsiasi nodo venga arrestato; il controller non sostituisce mai silenziosamente l'operazione con un arresto completo. Questo è un prerequisito di attivazione, non una modalità di compatibilità automatica.

Il namespace legacy `project/deployed/app` supporta ancora uno stack di origine per progetto su un nodo. Stack di origine concorrenti sullo stesso nodo richiedono il modello di allocazione canonico descritto in [G09](./release-readiness.md); nel frattempo, le collisioni vengono rifiutate.
Le destinazioni di deployment vengono registrate in modo durevole prima che inizi il lavoro remoto. L'arresto unisce quel journal con la dichiarazione corrente e mantiene le destinazioni rimosse tra i riavvii del controller; gli obblighi vengono cancellati solo dopo ogni ricevuta e una revisione del journal corrispondente. Persino il passaggio da una dichiarazione remota a una locale non cancella gli obblighi remoti. I deployment eseguiti prima dell'esistenza di questo journal richiedono un inventario iniziale sottoposto ad audit; le origini storiche non disponibili rimangono lacune esplicite.
L'inventario Docker deve essere leggibile su ogni nodo partecipante; un demone Docker non disponibile non viene interpretato come un inventario vuoto. Per gli stack remoti su host Linux con user-manager, `omnitron stack maintenance --user-hold` fissa rigorosamente il pin alla release remota selezionata dello stack e al destinatario registrato (vedi [distribuzione su sistema Linux](./cluster.md#linux-system-delivery)), e i deployment remoti confermati nello store privato predefinito del controller ritirano automaticamente gli archivi delle applicazioni obsoleti e non referenziati una volta confermate due sostituzioni, preservando al contempo il rollback (vedi [ritiro degli archivi post-conferma](./releases.md#post-confirmation-archive-retirement)).
Questi confini mantengono aperto il gate dell'intero ciclo di vita finché la migrazione delle allocazioni e l'accettazione della flotta non vengono superate.
