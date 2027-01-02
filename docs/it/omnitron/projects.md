---
id: "it/omnitron/projects"
slug: "/it/docs/omnitron/projects"
title: "Progetti e stack"
description: "Crea o registra progetti Xec e Kysera, esegui comandi one-shot e supervisiona le applicazioni in ambienti nominali."
locale: "it"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# Progetti e stack {#projects-and-stacks}

Registra un repository una sola volta. Un progetto possiede le proprie applicazioni e librerie interne;
uno stack seleziona le applicazioni, l'infrastruttura e il posizionamento per un singolo ambiente nominale.
`local`, `test`, `stage` e `prod` sono normali nomi di stack, non progetti separati.
Uno stack può essere eseguito su una sola macchina o estendersi su più nodi, combinando processi, container
e servizi esterni configurati esplicitamente.

| Confine | Possiede | Non implica |
| --- | --- | --- |
| Progetto | Repository, definizioni delle applicazioni, librerie interne, configurazioni degli stack | Un solo server o un solo ambiente |
| Stack | Selezione delle applicazioni, override dei servizi, nodi, policy di deploy | Un nuovo progetto o una copia del codice sorgente |
| Posizionamento | Una specifica applicazione o servizio su un nodo fisico | La titolarità dell'intero stack |
| Connessione al servizio | Destinazione esplicita e credenziali di un consumer | Il permesso di distribuire o arrestare il provider |

Mantieni il codice interno condiviso nei pacchetti del workspace. Recupera le librerie con versionamento indipendente
dal [registro dei pacchetti Omnitron](../getting-started/package-registry.md) e blocca le relative versioni. Un checkout di sviluppo è un
override locale esplicito, non una dipendenza di produzione dal filesystem di un altro repository.

## Scegli un progetto in base al carico di lavoro {#choose-a-project}

Omnitron 0.4.15 offre scelte indipendenti per automazione, archiviazione e supervisione in **Progetti → Crea progetto**. Scegli un job qui sotto per visualizzare il comando CLI corrispondente. Esegui ciascun esempio in una propria directory vuota.

:::tabs{label="Scegli un progetto standalone"}
:::tab{label="Xec" value="xec"}
Usa Xec per un controllo su richiesta del repository. Lo starter ha una sola dipendenza di runtime, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Il comando verifica i programmi generati con Node, stampa i nomi dei file e termina. Estendi `starter-task.js` con le operazioni che il tuo controllo deve eseguire.
:::
:::tab{label="Kysera" value="kysera"}
Usa Kysera quando uno script deve archiviare e recuperare dati. SQLite ti permette di provare l'intero percorso sulla tua macchina.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Il comando crea `starter_events` in `starter.sqlite`, inserisce un evento tramite l'esecutore Kysera e lo rilegge tramite il suo ID. Per un database PostgreSQL o MySQL esistente, seleziona `--database postgresql` o `--database mysql` al momento della creazione e fornisci `PROJECT_OBSERVATIONS_DATABASE_URL` quando esegui il comando. Utilizza un database in cui l'esempio possa creare una tabella e scrivere una riga.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combinali per un job che deve lasciare un risultato persistente, ad esempio la registrazione dell'esito di un controllo locale.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec verifica i programmi e invoca il comando sui dati. L'output include l'ID dell'evento salvato. Ogni nuova invocazione scrive una riga. Il manifest include Xec, l'esecutore Kysera, Kysely e il driver SQLite. Aggiungi le query di reportistica e la pianificazione quando il carico di lavoro lo richiede.
:::
:::

Ogni esempio viene eseguito fino al completamento e non dichiara alcuno stack. Se un processo deve rimanere online, seleziona `--service node` per un worker semplice o `--service titan` per il ciclo di vita applicativo di Titan. Omnitron dichiara quindi uno stack `dev` e monitora la readiness del worker. Puoi combinare entrambi i servizi con le stesse scelte di automazione e archiviazione.

Per gestire il task tramite il controller, genera la sua definizione nella directory del progetto con `npm run --silent pipeline`. Il README generato ti guida nella verifica, nel salvataggio, nella revisione e nell'avvio di quella precisa definizione. La relativa esecuzione e il suo output compaiono sotto **Pipeline** nel workspace di sistema. La revisione fissa il grafo e la directory di lavoro. L'esecuzione utilizza i sorgenti e le dipendenze lì presenti all'avvio.

L'[intervista di Studio](./studio.md#try-agent-studio) offre un modo guidato per scegliere le stesse funzionalità e ispezionarne gli effetti prima di creare i file.

## Integra un progetto Xec o Kysera esistente {#bring-an-existing-project}

Dalla directory del repository o del membro del workspace che desideri gestire, ispeziona le dichiarazioni dei pacchetti rilevate, genera la configurazione e quindi registra la directory.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

L'anteprima legge i manifest dei pacchetti e i membri del workspace dichiarati per npm, Yarn o pnpm. La scrittura aggiunge soltanto `omnitron.config.ts` con `apps` e `stacks` vuoti. Gli script, le dipendenze, il lockfile e il database esistenti mantengono il loro ciclo di vita attuale. Se il repository dispone già di una configurazione, esaminala e procedi direttamente alla registrazione.

## Inizia con una sola configurazione {#start-with-one-configuration}

Definisci le applicazioni una sola volta nel file `omnitron.config.ts` alla radice e descrivi gli ambienti
nella relativa mappa `stacks`. Registra la radice, quindi usa la stessa identità di progetto ovunque:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Consulta [configurazione](./configuration.md), [override dell'infrastruttura](./infrastructure.md#stack-level-overrides)
e [ammissione delle release](./releases.md). Promuovere una release non crea un altro progetto.

## Componi configurazioni in un repository di grandi dimensioni {#compose-configurations-in-a-large-repository}

Una directory di configurazione gestita in modo indipendente all'interno dello stesso repository può
contribuire stack al proprio progetto proprietario. Rimane una sorgente di configurazione, non un altro
workspace nel menu dei progetti. Ogni stack sorgente riceve un nome esplicito e univoco nel
progetto proprietario:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

La Console espone la stessa operazione tramite **Progetti → Importa stack**. La directory
deve risolversi all'interno del repository registrato; i collegamenti simbolici non possono uscire da tale confine.
Mappa tutti gli stack sorgente configurati e creati dall'utente. Una collisione di nomi viene rifiutata.
La configurazione è codice di progetto eseguibile: importarla è un'operazione da amministratore.

Un nuovo `project add` su una directory già di proprietà di un progetto registrato viene rifiutato
con l'indicazione di importarne gli stack. Le impostazioni del progetto mostrano le sorgenti di configurazione;
la navigazione rimane **progetto → stack**.

## Consolida una registrazione precedente senza interrompere le applicazioni {#consolidate-an-older-registration-without-interrupting-applications}

Se una sottodirectory del repository era stata registrata in precedenza come `sample-research`, collega
esplicitamente la sua identità di runtime esistente:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Questo rimuove in modo atomico il progetto separato dal catalogo e ne assegna la configurazione
a `sample`. Non arresta, riavvia né rinomina i processi. Le impostazioni di avvio automatico, i segreti,
i checkpoint, le identità di log/metriche e le registrazioni degli esperimenti esistenti mantengono i loro
namespace originali. Le operazioni sugli stack da CLI risolvono i nomi pubblici in quei namespace.
`omnitron logs sample/research/api` risolve la stessa applicazione del suo nome precedente.
La diagnostica di processo a basso livello potrebbe comunque mostrare il nome di runtime conservato.

I log e le metriche a livello di progetto includono le sorgenti di configurazione possedute; selezionare un singolo
stack li restringe a quella sorgente. La Console ripristina una selezione salvata della registrazione precedente
all'interno del progetto proprietario. La mappa dell'infrastruttura utilizza la stessa titolarità.

La RPC richiede `expectedRevision`; la CLI e la Console forniscono la revisione del catalogo
letta. Una modifica concorrente rifiuta l'operazione invece di sovrascriverla. La titolarità della configurazione
e la rimozione della precedente riga di progetto vengono confermate insieme in SQLite con durabilità
sincrona FULL. Il ripristino e l'enumerazione dei backup del database includono ogni sorgente.

Per annullare solo il cambio di titolarità, senza ripristinare la cronologia più recente:

```bash
omnitron project configuration detach sample research
```

Questo ripristina la precedente registrazione standalone e ne preserva lo stato di runtime.
Non ripristinare un vecchio database completo del demone sopra telemetria più recente per annullare un'importazione.
Un proprietario con configurazioni importate non può essere rimosso finché non vengono scollegate.

## Riutilizza un servizio oltre i confini del progetto {#reuse-a-service-across-project-boundaries}

Un progetto consumer non importa la configurazione del provider né ne condivide il ciclo di vita.
Dichiara una destinazione esterna utilizzando `serviceOverrides.external` di uno stack; associa
le credenziali del consumer tramite gli strumenti di gestione dei segreti del progetto. Il provider rimane
responsabile del proprio deploy, dei dati e della disponibilità. L'arresto del consumer non deve
arrestare il provider né rimuoverne i dati. Usa credenziali separate con privilegi minimi per
ogni stack consumer, con una versione API/di protocollo esplicita e una policy di compatibilità.

Oggi queste connessioni sono endpoint espliciti. Un override esterno disabilita il provisioning
locale di quel servizio; la topologia riporta un'evidenza di configurazione, non la prova
di traffico attivo o dello stato di salute. Il rilevamento dei contratti tra progetti, la selezione automatica dei provider
e il rollout consapevole dei consumer sono funzionalità future del control plane, non
permessi impliciti in un endpoint o in un nome visualizzato condiviso.

Consulta il [workspace della topologia](./topology.md) e il
[contratto del control plane resiliente](./resilient-control-plane.md) per la distinzione
tra posizionamento desiderato, stato osservato ed esecuzione ammessa.


## Verifica l'avvio di uno stack standalone {#verify-a-standalone-stack-start}

Per mantenere uno stack locale su codice revisionato mentre il checkout dello sviluppatore cambia,
[prepara e seleziona una release locale](./releases.md#pin-a-local-stack). Registra la
selezione per ogni stack. Le sue directory di lavoro e i dati persistenti rimangono
collegati al progetto registrato.
Un percorso di checkout non è una prova della modalità di sviluppo: ispeziona l'identità di release
dell'applicazione in esecuzione. Consulta [modalità di sviluppo e release selezionata](./releases.md#development-mode-and-a-selected-release)
per il confine attuale della selezione a livello di stack e il comportamento dell'HMR.

Prima di avviare uno stack locale, apri **Stack → Diagnostica** o esegui
`omnitron stack diagnose sample local`. Questo controllo di sola lettura mostra chi gestisce
ciascun servizio e quali prerequisiti possono essere verificati mentre le applicazioni sono ferme.

Quando intendi avviare lo stack, esegui `omnitron --json stack start sample local`.
Controlla il codice di uscita, `data.outcome` e i conteggi `data.online` e `data.total`.
Un avvio parziale restituisce il codice di uscita 1. Se la connessione cade, leggi lo stato
corrente prima di inviare un altro avvio.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Apri la sezione **Applicazioni** dello stack nella Console oppure leggi le righe **Apps**
nello stato della CLI. **Process** e **Health** sono colonne separate: i processi online
potrebbero aver fallito i controlli di dominio. Il riepilogo dello stato di salute dello stack identifica avvisi,
errori e osservazioni mancanti; il dettaglio conserva l'applicazione e il nodo.
**Prerequisiti di avvio** verifica la configurazione e il provisioning senza avviare
nulla. Consulta [letture dei processi e dello stato di salute](./diagnostics.md#process-health-and-start-prerequisites).

I deploy standalone utilizzano il normale flusso di avvio. Su un cluster HA
registrato, un operatore che ripristina un'installazione precedentemente arrestata può
[riprendere la sua release verificata](#resume-installed-applications).

## Arresti confermati dello stack {#confirmed-stack-stops}

Nella Console, seleziona **Review stop…** su una scheda dello stack o nella sua pagina di dettaglio. Lo stesso inventario in sola lettura è disponibile per i visualizzatori con
`omnitron --json stack stop <project> <stack> --dry-run`. Ogni riga identifica il nodo, la registrazione del runtime,
le applicazioni e i container. Un owner non disponibile o un binding sorgente mancante
viene mostrato con la relativa motivazione e impedisce la conferma. L'apertura o la chiusura della revisione
non modifica la ripresa automatica né crea un'operazione di arresto.

Scegli se arrestare **applicazioni e infrastruttura** (impostazione predefinita) oppure
**solo applicazioni**, mantenendo i container dello stack. Per quest'ultima opzione, usa
`--keep-infrastructure` sia in fase di revisione sia durante l'esecuzione:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Gli operatori possono confermare l'inventario revisionato nella Console. Per l'automazione, passa
il `data.digest` restituito allo stesso comando con `--review <digest>`.
Gli amministratori locali che preparano una transizione a freddo del runtime possono passare anche
`--for-runtime <artifact>` (mantenendo l'infrastruttura a freddo e conservando i backup)
e `--backup-window-minutes <1-60>` (valore predefinito `15`).
Il digest vincola sia la modalità scelta sia l'inventario di applicazioni e risorse.
La modifica della modalità, della generazione del processo, dell'allocazione o dell'elenco delle risorse richiede una nuova revisione.
Uno stato di uscita diverso da zero e un digest nullo indicano che non è stato possibile verificare l'impatto completo.
Dopo una caduta di rete incerta, ispeziona lo stato di arresto generale, locale o con `--keep-infrastructure`
tramite `omnitron stack status <project> <stack>` (controllando `stopOperation`).
Per gli arresti **completi** remoti (senza `--keep-infrastructure`), conferma lo stato con
`omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`;
per le release immutabili selezionate sui destinatari registrati, conferma gli avvii con
`omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>`
(vedi [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` prepara un piano con verifica della proprietà su
**ogni nodo partecipante prima di inviare qualsiasi arresto**. Ogni nodo registra nel proprio journal SQLite privato un'identità dell'operazione, le generazioni correnti delle applicazioni e
gli ID immutabili dei container Docker. I piani scadono dopo dieci minuti prima dell'esecuzione.
La preparazione non arresta le applicazioni né rimuove i container.

Una volta ammesso, il controller disabilita in modo durevole la ripresa automatica dello stack. Il process
owner rende persistente una barriera di esecuzione separata prima di terminare qualsiasi processo. Tale barriera
rifiuta inoltre i riavvii dei watcher, lo scaling e gli avvii di ripristino automatico. Un nuovo avvio esplicito dello stack
può rimuoverla solo dopo che l'arresto precedente è stato confermato.

Nella modalità predefinita, le applicazioni terminano prima della relativa infrastruttura.
La riconciliazione dell'infrastruttura e il provisioning già ammesso vengono svuotati prima della
rimozione controllata dei container. I volumi Docker vengono mantenuti. Un'uscita non riuscita di un processo
impedisce la rimozione dell'infrastruttura su quel nodo.

Con `--keep-infrastructure`, la terminazione delle applicazioni e la relativa barriera di esecuzione sono
identiche, ma i container esistenti, la proprietà dell'infrastruttura e l'inventario del target remoto
rimangono invariati. La release selezionata non cambia. La ripresa automatica delle applicazioni
è disabilitata in entrambe le modalità: mantenere i container non riattiva le applicazioni
dopo un riavvio del backend o dell'owner. Usa un avvio esplicito dello stack al termine della manutenzione.
Uno stack applicativo arrestato può quindi avere un'infrastruttura in esecuzione;
ispeziona separatamente `stack runtime` e la diagnostica dell'infrastruttura. Gli altri stack
e le connessioni RPC dei nodi restano disponibili.

Il nodo restituisce una ricevuta durevole solo dopo aver confermato la terminazione dei processi, il ritiro dei
servizi RPC e l'esito richiesto per l'infrastruttura: l'assenza dei container per un arresto completo,
oppure gli stessi ID di container mantenuti per un arresto delle sole applicazioni.
Una variazione nell'inventario dei container mantenuti lascia l'operazione non confermata. Ripetere un'identità di operazione
ne riconcilia la ricevuta; una vecchia ricevuta non può confermare una generazione successiva
dell'applicazione. Un timeout o una connessione persa rimane **non confermato**. Ciò non significa
che le applicazioni si siano arrestate e non attiva un fallback che termini i processi tramite il solo
nome dell'app, la porta o la directory.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

La risposta include `stopOperation`: la sua identità, la fase, l'intento confermato,
gli esiti per singolo nodo e le motivazioni diagnostiche. La Console utilizza lo stesso stato persistito,
anche dopo un ricaricamento della pagina o del backend. Un arresto non riuscito conserva le risorse necessarie
per la riconciliazione; completalo prima di avviare un nuovo deployment. Ogni arresto avviato dall'utente
registra il successo o il fallimento nell'audit trail.

### Riprendere le applicazioni installate {#resume-installed-applications}

Dopo che un operatore ha confermato un arresto firmato, il controller eletto può riprendere le stesse applicazioni installate sui rispettivi nodi originali. Usa **Resume installed apps** nella Console oppure esegui:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Ogni nodo deve essere ancora associato allo stack sorgente e conservare le generazioni dei processi arrestati e gli artefatti di release verificati. L'arresto deve identificare l'operazione esatta di ciascun nodo e non deve aver rimosso alcun container. Un cambiamento nel placement, una capacità mancante dell'owner, una ricevuta precedente priva dell'ID operazione del nodo o un'installazione mancante impediscono il ripristino. Esegui la revisione di un nuovo arresto per sostituire una ricevuta più vecchia. Usa il deployment quando un'applicazione richiede una release o una configurazione diversa.

Il process owner vincola la generazione dell'applicazione, la configurazione di avvio, il manifest, l'archivio e l'albero installato al momento dell'avvio verificato. Un aggiornamento del solo backend non può ricostruire questa evidenza per un vecchio owner. Le applicazioni Node classiche devono confermare la disponibilità tramite IPC entro 30 secondi (ad esempio, `process.send?.("ready")`).

La preparazione verifica ogni nodo prima del primo avvio. Ciascun owner riprende le proprie applicazioni in ordine di dipendenza. Un nodo conferma il successo solo dopo averle osservate tutte online. Il risultato identifica l'operazione, i singoli nodi, le applicazioni osservate, l'orario e la motivazione del fallimento. Una conferma persa attiva la lettura della ricevuta durevole del nodo. Il controller interrompe l'invio al primo target incerto. La CLI restituisce un codice di uscita diverso da zero per un risultato parziale o non confermato.

Usa lo stato dello stack per ispezionare il `resumeOperation` persistito dopo una disconnessione. Un'osservazione descrive le applicazioni in quel preciso istante. Per conoscere lo stato di salute attuale, ispeziona i placement attivi dello stack e la diagnostica delle applicazioni. Dopo un avvio parziale, ispeziona i nodi interessati, quindi rivedi e completa un nuovo arresto prima di un altro tentativo di ripristino. Il ripristino lascia invariata la policy di avvio automatico disabilitata in precedenza.

### Allocazioni esistenti e rollout {#existing-allocations-and-rollout}

Le configurazioni generate dei nodi includono `managedOrigin: { project, stack }` e
`infrastructureOwnership: 'controller'`. Lo stack sorgente detiene la proprietà del provisioning e
delle migrazioni; l'allocazione locale generata utilizza connessioni esplicite risolte e
avvia le applicazioni senza introdurre un altro stack infrastrutturale. Vedi
[proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership). Sia
l'arresto tramite controller remoto sia l'arresto diretto di quello stack locale generato utilizzano lo
stesso protocollo vincolato alla sorgente, inclusa la relativa infrastruttura. La pubblicazione preserva
il binding e rifiuta di sovrascrivere un'allocazione di proprietà di un altro stack.
Un'allocazione esistente priva di binding richiede una migrazione esplicita con verifica delle evidenze;
un nuovo controller non deduce mai la proprietà dal nome del progetto. I vecchi owner e i
nodi sprovvisti di questo protocollo devono essere aggiornati prima che l'arresto remoto confermato diventi
disponibile. Un destinatario deve confermare esplicitamente `keepInfrastructure: true` nel proprio
inventario/piano e nella ricevuta per un arresto delle sole applicazioni. Un destinatario legacy che
ignora il campo viene rifiutato durante la preparazione, prima che qualsiasi nodo venga arrestato; il
controller non lo sostituisce mai silenziosamente con un arresto completo. Questo è un prerequisito di
attivazione, non una modalità di compatibilità automatica.

Il namespace legacy `project/deployed/app` supporta ancora un solo stack sorgente per
progetto su un nodo. Stack sorgente concorrenti sullo stesso nodo richiedono il modello di
allocazione canonico in [G09](./release-readiness.md); nel frattempo, le collisioni vengono rifiutate.
Le destinazioni di deployment vengono registrate in modo durevole prima che inizi il lavoro remoto. L'arresto unisce
tale journal con la dichiarazione corrente e mantiene le destinazioni rimosse tra i
riavvii del controller; gli obblighi vengono cancellati solo dopo ogni ricevuta e una revisione
corrispondente del journal. Nemmeno il passaggio da una dichiarazione remota a una locale cancella
gli obblighi remoti. I deployment effettuati prima dell'esistenza di questo journal richiedono un inventario
iniziale sottoposto ad audit; le sorgenti storiche non disponibili rimangono lacune esplicite.
L'inventario Docker deve essere leggibile su ogni nodo partecipante; un demone Docker non
disponibile non viene interpretato come un inventario vuoto. Questi confini mantengono aperto il
gate completo del ciclo di vita finché la migrazione delle allocazioni e l'accettazione della flotta non vengono superate.
