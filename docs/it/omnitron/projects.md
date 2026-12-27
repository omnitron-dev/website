---
id: "it/omnitron/projects"
slug: "/it/docs/omnitron/projects"
title: "Progetti e stack"
description: "Crea o registra progetti Xec e Kysera, esegui comandi one-shot e supervisiona le applicazioni in ambienti con nome."
locale: "it"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# Progetti e stack {#projects-and-stacks}

Registra un repository una sola volta. Un progetto possiede le proprie applicazioni e librerie interne;
uno stack seleziona le applicazioni, l'infrastruttura e il posizionamento per un singolo ambiente con nome.
`local`, `test`, `stage` e `prod` sono normali nomi di stack, non progetti separati.
Uno stack può girare su una sola macchina o estendersi su più nodi, combinando processi, container
e servizi esterni configurati esplicitamente.

| Confine | Possiede | Non implica |
| --- | --- | --- |
| Progetto | Repository, definizioni delle applicazioni, librerie interne, configurazioni degli stack | Un solo server o un solo ambiente |
| Stack | Selezione delle applicazioni, override dei servizi, nodi, policy di distribuzione | Un nuovo progetto o una copia del codice sorgente |
| Posizionamento | Una specifica applicazione o un servizio su un nodo fisico | La proprietà dell'intero stack |
| Connessione al servizio | Destinazione e credenziali esplicite di un consumer | Il permesso di distribuire o arrestare il provider |

Mantieni il codice interno condiviso all'interno dei pacchetti del workspace. Recupera le librerie versionate in modo indipendente
dal [registro dei pacchetti di Omnitron](../getting-started/package-registry.md) e blocca le relative versioni. Un checkout di sviluppo è un
override locale esplicito, non una dipendenza di produzione dal filesystem di un altro repository.

## Scegliere un progetto in base al carico di lavoro {#choose-a-project}

Omnitron 0.4.15 offre scelte indipendenti per automazione, archiviazione e supervisione in **Projects → Create project**. Scegli un'attività qui sotto per vedere il comando CLI corrispondente. Esegui ciascun esempio in una propria directory vuota.

:::tabs{label="Scegli un progetto autonomo"}
:::tab{label="Xec" value="xec"}
Usa Xec per una verifica on-demand del repository. Lo starter ha una sola dipendenza di runtime, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Il comando verifica i programmi generati con Node, stampa i nomi dei file ed esce. Estendi `starter-task.js` con le operazioni che la tua verifica deve eseguire.
:::
:::tab{label="Kysera" value="kysera"}
Usa Kysera quando uno script deve memorizzare e recuperare dati. SQLite ti permette di provare l'intero percorso direttamente sulla tua macchina.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Il comando crea `starter_events` in `starter.sqlite`, inserisce un evento tramite l'executor di Kysera e lo rilegge tramite il suo ID. Per un database PostgreSQL o MySQL esistente, seleziona `--database postgresql` o `--database mysql` al momento della creazione e fornisci `PROJECT_OBSERVATIONS_DATABASE_URL` quando esegui il comando. Usa un database in cui l'esempio possa creare una tabella e scrivere una riga.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combinali per un job che deve lasciare un risultato durevole, come la registrazione dell'esito di una verifica locale.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec verifica i programmi e invoca il comando dei dati. L'output include l'ID dell'evento salvato. Ogni nuova invocazione scrive una riga. Il manifest include Xec, l'executor di Kysera, Kysely e il driver SQLite. Aggiungi le tue query di reportistica e la pianificazione quando il carico di lavoro lo richiede.
:::
:::

Ciascun esempio viene eseguito fino al completamento e dichiara zero stack. Se un processo deve rimanere online, seleziona `--service node` per un semplice worker oppure `--service titan` per il ciclo di vita applicativo di Titan. Omnitron dichiara quindi uno stack `dev` e osserva la readiness del worker. Puoi combinare entrambi i servizi con le stesse scelte di automazione e archiviazione.

Per gestire l'attività tramite il controller, genera la sua definizione nella directory del progetto con `npm run --silent pipeline`. Il README generato ti guida attraverso la verifica, il salvataggio, la revisione e l'avvio di quella specifica definizione. La sua esecuzione e il relativo output compaiono sotto **Pipelines** nel workspace di sistema. La revisione fissa il grafo e la directory di lavoro. L'esecuzione utilizza il sorgente e le dipendenze presenti in quella posizione al momento dell'avvio.

L'[intervista di Studio](./studio.md#try-agent-studio) offre un percorso guidato per scegliere le stesse funzionalità e osservarne gli effetti prima di creare i file.

## Integrare un progetto Xec o Kysera esistente {#bring-an-existing-project}

Dalla directory del repository o del membro del workspace che desideri gestire, ispeziona le dichiarazioni dei pacchetti rilevate, genera la configurazione e poi registra la directory.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

L'anteprima legge i manifest dei pacchetti e i membri dichiarati del workspace npm, Yarn o pnpm. La scrittura aggiunge solo `omnitron.config.ts` con `apps` e `stacks` vuoti. Gli script, le dipendenze, il lockfile e il database esistenti mantengono il loro ciclo di vita attuale. Se il repository dispone già di una configurazione, esaminala e passa direttamente alla registrazione.

## Iniziare con un'unica configurazione {#start-with-one-configuration}

Definisci le applicazioni una sola volta nel file `omnitron.config.ts` nella root e descrivi gli ambienti
nella sua mappa `stacks`. Registra la root, quindi usa la stessa identità di progetto ovunque:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Vedi [configurazione](./configuration.md), [override dell'infrastruttura](./infrastructure.md#stack-level-overrides)
e [ammissione delle release](./releases.md). La promozione di una release non crea un altro progetto.

## Comporre configurazioni in un repository di grandi dimensioni {#compose-configurations-in-a-large-repository}

Una directory di configurazione gestita in modo indipendente all'interno dello stesso repository può
contribuire stack al proprio owner. Rimane una sorgente di configurazione, non un altro
workspace nel menu dei progetti. Ogni stack sorgente riceve un nome esplicito e univoco nel
progetto proprietario:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console espone la stessa operazione tramite **Projects → Import stacks**. La directory
deve risolversi all'interno del repository registrato; i symlink non possono oltrepassare tale confine.
Mappa tutti gli stack sorgente configurati e creati dall'utente. Una collisione di nomi viene rifiutata.
La configurazione è codice eseguibile del progetto: importarla è un'operazione da amministratore.

Un nuovo `project add` per una directory già posseduta da un progetto registrato viene rifiutato
con l'indicazione di importarne gli stack. Le impostazioni del progetto mostrano le sorgenti di configurazione;
la navigazione rimane **project → stack**.

## Consolidare una registrazione precedente senza interrompere le applicazioni {#consolidate-an-older-registration-without-interrupting-applications}

Se una sottodirectory del repository era stata precedentemente registrata come `sample-research`, associa
esplicitamente la sua identità di runtime esistente:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Questo rimuove in modo atomico il progetto separato dal catalogo e assegna la sua configurazione
a `sample`. Non arresta, riavvia o rinomina i processi. Le impostazioni di avvio automatico, i segreti,
i checkpoint, le identità di log/metriche e le registrazioni degli esperimenti esistenti mantengono i loro
namespace originali. Le operazioni sugli stack da CLI risolvono i nomi pubblici in quei namespace.
`omnitron logs sample/research/api` risolve la stessa applicazione del suo nome precedente.
La diagnostica dei processi di basso livello potrebbe ancora mostrare il nome di runtime mantenuto.

I log e le metriche a livello di progetto includono le sorgenti di configurazione possedute; selezionando un singolo
stack li si restringe a quella sorgente. Console ripristina una selezione salvata della precedente
registrazione all'interno del progetto proprietario. La mappa dell'infrastruttura utilizza la stessa proprietà.

La RPC richiede `expectedRevision`; CLI e Console forniscono la revisione del catalogo che hanno
letto. Una modifica concorrente rifiuta l'operazione anziché sovrascriverla. La proprietà della configurazione
e la rimozione della precedente riga di progetto vengono confermate insieme in SQLite con durabilità sincrona
FULL. Il ripristino e l'enumerazione dei backup del database includono ogni sorgente.

Per annullare solo il cambio di proprietà, senza ripristinare la cronologia più recente:

```bash
omnitron project configuration detach sample research
```

Questo ripristina la precedente registrazione autonoma e ne preserva lo stato di runtime.
Non ripristinare un vecchio database completo del demone sopra telemetria più recente per annullare un'importazione.
Un owner con configurazioni importate non può essere rimosso finché non vengono scollegate.

## Riutilizzare un servizio oltre i confini del progetto {#reuse-a-service-across-project-boundaries}

Un progetto consumer non importa la configurazione del provider né ne condivide il ciclo di vita.
Dichiara una destinazione esterna usando `serviceOverrides.external` di uno stack; associa
le credenziali del consumer tramite gli strumenti di gestione dei segreti del progetto. Il provider rimane
responsabile della propria distribuzione, dei dati e della disponibilità. L'arresto del consumer non deve
arrestare il provider né rimuovere i suoi dati. Usa credenziali separate e con privilegi minimi per
ciascuno stack consumer, con una versione API/di protocollo esplicita e una policy di compatibilità.

Oggi queste connessioni sono endpoint espliciti. Un override esterno disabilita il provisioning locale
di quel servizio; la topologia riporta evidenze di configurazione, non la prova
di traffico live o dello stato di salute. La rilevazione dei contratti cross-project, la selezione automatica
del provider e il rollout consapevole del consumer sono funzionalità future del control plane, non
permessi implicati da un endpoint o da un nome visualizzato condiviso.

Vedi l'[area di lavoro della topologia](./topology.md) e il
[contratto resiliente del control plane](./resilient-control-plane.md) per la distinzione
tra posizionamento desiderato, stato osservato ed esecuzione ammessa.


## Verificare l'avvio di uno stack autonomo {#verify-a-standalone-stack-start}

Per mantenere uno stack locale su codice revisionato mentre il checkout dello sviluppatore cambia,
[preparare e selezionare una release locale](./releases.md#pin-a-local-stack). Registra la
selezione per ciascuno stack. Le sue directory di lavoro e i dati persistenti rimangono
associati al progetto registrato.
Un percorso di checkout non è una prova della modalità di sviluppo: ispeziona l'identità della release
dell'applicazione in esecuzione. Vedi [modalità di sviluppo e release selezionata](./releases.md#development-mode-and-a-selected-release)
per il confine attuale della selezione a livello di stack e il comportamento dell'HMR.

Prima di avviare uno stack locale, apri **Stacks → Diagnose** oppure esegui
`omnitron stack diagnose sample local`. Questa verifica in sola lettura mostra chi gestisce
ciascun servizio e quali prerequisiti possono essere verificati mentre le applicazioni sono ferme.

Quando intendi avviare lo stack, esegui `omnitron --json stack start sample local`.
Controlla il codice di uscita, `data.outcome` e i conteggi `data.online` e `data.total`.
Un avvio parziale restituisce il codice di uscita 1. Se la connessione cade, leggi lo stato
corrente prima di inviare un altro avvio.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Apri la sezione **Applications** dello stack in Console oppure leggi le righe **Apps**
nello stato della CLI. **Process** e **Health** sono colonne separate: processi online
potrebbero non aver superato i controlli di dominio. Il riepilogo dello stato di salute dello stack identifica avvisi,
errori e osservazioni mancanti; il dettaglio conserva l'applicazione e il nodo.
**Start prerequisites** verifica configurazione e provisioning senza avviare
nulla. Vedi [letture di processo e integrità](./diagnostics.md#process-health-and-start-prerequisites).

Le distribuzioni autonome usano il normale flusso di avvio. Su un cluster HA registrato,
un operatore che sta ripristinando un'installazione precedentemente arrestata può
[riprendere la propria release verificata](#resume-installed-applications).

## Arresti confermati dello stack {#confirmed-stack-stops}

Nella Console, seleziona **Rivedi arresto…** su una scheda dello stack o sulla sua pagina di dettaglio. Lo stesso inventario in sola lettura è disponibile ai visualizzatori con `omnitron --json stack stop <project> <stack> --dry-run`. Ogni riga identifica il nodo, la registrazione del runtime, le applicazioni e i container. Un owner non disponibile o un binding di origine mancante viene mostrato con la relativa motivazione e impedisce la conferma. Aprire o chiudere la revisione non modifica la ripresa automatica né crea un'operazione di arresto.

Scegli se arrestare **applicazioni e infrastruttura** (impostazione predefinita) oppure **solo applicazioni**, mantenendo i container dello stack. In quest'ultimo caso, usa `--keep-infrastructure` sia in fase di revisione sia in fase di esecuzione:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Gli operatori possono confermare l'inventario esaminato nella Console. Per l'automazione, passa il valore `data.digest` restituito allo stesso comando con `--review <digest>`. Il digest vincola sia la modalità scelta sia l'inventario di applicazioni e risorse. La modifica della modalità, della generazione del processo, dell'allocazione o dell'elenco delle risorse richiede una nuova revisione. Un codice di uscita diverso da zero e un digest null indicano che non è stato possibile verificare l'impatto completo.

`omnitron stack stop <project> <stack>` prepara un piano con verifica della titolarità su **ogni nodo partecipante prima di inviare qualsiasi comando di arresto**. Ciascun nodo registra nel proprio journal SQLite privato un'identità dell'operazione, le generazioni correnti delle applicazioni e gli ID immutabili dei container Docker. Prima dell'esecuzione, i piani scadono dopo dieci minuti. La preparazione non arresta le applicazioni né rimuove i container.

Una volta ammessa l'operazione, il controller disabilita in modo durevole la ripresa automatica dello stack. Il process owner rende persistente una barriera di esecuzione separata prima di terminare qualsiasi processo. Tale barriera rifiuta anche i riavvii dei watcher, le operazioni di scaling e gli avvii di ripristino automatico. Un nuovo avvio esplicito dello stack potrà rimuoverla solo dopo che l'arresto precedente sarà stato confermato.

Nella modalità predefinita, le applicazioni terminano prima della rispettiva infrastruttura. La riconciliazione dell'infrastruttura e il provisioning già ammesso vengono svuotati prima della rimozione controllata dei container. I volumi Docker vengono mantenuti. Un'uscita fallita di un processo impedisce la rimozione dell'infrastruttura su quel nodo.

Con `--keep-infrastructure`, la terminazione delle applicazioni e la relativa barriera di esecuzione funzionano allo stesso modo, ma i container esistenti, la titolarità dell'infrastruttura e l'inventario dei target remoti rimangono invariati. La release selezionata non cambia. La ripresa automatica delle applicazioni è disabilitata in entrambe le modalità: mantenere i container non riabilita le applicazioni dopo il riavvio di un backend o di un owner. Al termine della manutenzione, esegui un avvio esplicito dello stack. Uno stack di applicazioni arrestato può quindi avere un'infrastruttura in esecuzione; ispeziona `stack runtime` e la diagnostica dell'infrastruttura separatamente. Gli altri stack e le connessioni RPC dei nodi rimangono disponibili.

Il nodo restituisce una ricevuta durevole solo dopo la conferma della terminazione dei processi, del ritiro dei servizi RPC e dell'esito richiesto per l'infrastruttura: assenza dei container per un arresto completo, oppure gli stessi ID dei container mantenuti per un arresto delle sole applicazioni. Una variazione nell'inventario dei container mantenuti lascia l'operazione non confermata. Ripetere il tentativo con la stessa identità dell'operazione ne riconcilia la ricevuta; una vecchia ricevuta non può confermare una generazione successiva dell'applicazione. Un timeout o la perdita della connessione rimane **non confermato**. Ciò non significa che le applicazioni si siano arrestate e non attiva alcun fallback che termini i processi semplicemente per nome dell'app, porta o directory.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

La risposta include `stopOperation`: la sua identità, la fase, l'intento confermato, gli esiti per singolo nodo e le motivazioni diagnostiche. La Console utilizza lo stesso stato persistito, anche dopo un ricaricamento della pagina o del backend. Un arresto fallito mantiene le risorse necessarie per la riconciliazione; completalo prima di avviare un nuovo deployment. Ogni arresto avviato da un utente registra l'esito positivo o negativo nell'audit trail.

### Riprendere le applicazioni installate {#resume-installed-applications}

Dopo che un operatore ha confermato un arresto firmato, il controller eletto può riprendere le stesse applicazioni installate sui rispettivi nodi originali. Usa **Riprendi app installate** nella Console oppure esegui:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Ogni nodo deve essere ancora vincolato allo stack di origine e conservare le generazioni dei processi arrestate e gli artefatti di release verificati. L'arresto deve identificare l'operazione esatta di ciascun nodo e non deve aver rimosso alcun container. Una modifica del placement, una capacità dell'owner mancante, una ricevuta precedente priva di ID operazione del nodo o un'installazione mancante impediscono il ripristino. Esegui la revisione di un nuovo arresto per sostituire una ricevuta precedente. Usa il deployment quando un'applicazione richiede una release o una configurazione diversa.

Il process owner associa la generazione dell'applicazione, la configurazione di avvio, il manifest, l'archivio e l'albero installato al momento dell'avvio verificato. Un aggiornamento del solo backend non può ricostruire queste prove per un vecchio owner. Le applicazioni Node classiche devono confermare la propria disponibilità tramite IPC entro 30 secondi (ad esempio, `process.send?.("ready")`).

La fase di preparazione controlla ogni nodo prima del primo avvio. Ciascun owner riprende le proprie applicazioni in ordine di dipendenza. Un nodo conferma il successo solo dopo averle osservate tutte online. Il risultato identifica l'operazione, i singoli nodi, le applicazioni osservate, l'orario e l'eventuale motivo di errore. La perdita di una conferma attiva la lettura della ricevuta durevole del nodo. Il controller interrompe l'invio al primo target incerto. La CLI restituisce un codice di uscita diverso da zero in caso di risultato parziale o non confermato.

Usa lo stato dello stack per ispezionare il campo persistito `resumeOperation` dopo una disconnessione. Un'osservazione descrive le applicazioni in quel preciso istante. Per conoscere lo stato di salute attuale, ispeziona i placement attivi dello stack e la diagnostica delle applicazioni. Dopo un avvio parziale, ispeziona i nodi interessati, quindi esamina e completa un nuovo arresto prima di effettuare un altro tentativo di ripristino. Il ripristino lascia invariata la policy di avvio automatico precedentemente disabilitata.

### Allocazioni esistenti e rollout {#existing-allocations-and-rollout}

Le configurazioni dei nodi generate contengono `managedOrigin: { project, stack }` e `infrastructureOwnership: 'controller'`. Lo stack di origine detiene la titolarità del provisioning e delle migrazioni; l'allocazione locale generata utilizza connessioni risolte esplicitamente e avvia le applicazioni senza creare un altro stack di infrastruttura. Consulta [titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership). Sia l'arresto remoto dal controller sia un arresto diretto di quello stack locale generato utilizzano lo stesso protocollo vincolato all'origine, inclusa la relativa infrastruttura. La pubblicazione preserva il binding e rifiuta di sovrascrivere un'allocazione appartenente a un altro stack. Un'allocazione esistente priva di binding richiede una migrazione esplicita con verifica delle prove; un nuovo controller non deduce mai la titolarità dal nome del progetto. I vecchi owner e nodi sprovvisti di questo protocollo devono essere aggiornati prima che l'arresto remoto confermato diventi disponibile. Un destinatario deve confermare esplicitamente `keepInfrastructure: true` nel proprio inventario/piano e nella ricevuta per un arresto delle sole applicazioni. Un destinatario legacy che ignora questo campo viene rifiutato durante la preparazione, prima che qualsiasi nodo venga arrestato; il controller non lo sostituisce mai silenziosamente con un arresto completo. Questo è un prerequisito di attivazione, non una modalità di compatibilità automatica.

Il namespace legacy `project/deployed/app` supporta tuttora un solo stack di origine per progetto su un nodo. Stack di origine concorrenti sullo stesso nodo richiedono il modello di allocazione canonico descritto in [G09](./release-readiness.md); nel frattempo, le collisioni vengono rifiutate. Le destinazioni di deployment vengono registrate in modo durevole prima dell'inizio delle operazioni remote. L'arresto unisce tale journal con la dichiarazione corrente e mantiene le destinazioni rimosse tra un riavvio e l'altro del controller; gli obblighi vengono cancellati solo dopo aver ottenuto tutte le ricevute e una revisione corrispondente del journal. Nemmeno il passaggio da una dichiarazione remota a una locale cancella gli obblighi remoti. I deployment effettuati prima dell'esistenza di questo journal richiedono un inventario iniziale sottoposto ad audit; le origini storiche non disponibili rimangono lacune esplicite. L'inventario Docker deve essere leggibile su ogni nodo partecipante; un demone Docker non disponibile non viene interpretato come un inventario vuoto. Questi vincoli mantengono aperto il gate dell'intero ciclo di vita finché la migrazione delle allocazioni e l'accettazione della flotta non vengono superate.
