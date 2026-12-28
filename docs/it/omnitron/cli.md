---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Cerca i comandi per attività, verifica cosa autorizza una revisione e trova la guida operatore corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è il binario unico. I comandi di gestione usano Netron RPC
tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e
migrazione vengono eseguiti nel processo della CLI; le migrazioni delle
applicazioni possono essere eseguite senza un daemon attivo.

Usa `omnitron <group> <command> --help` per verificare le opzioni nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

## Verificare un nodo in esecuzione {#check-a-running-node}

Inizia con controlli in sola lettura. Sostituisci `edge` con un nome dall'elenco.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Cosa vuoi sapere | Dove guardare |
| --- | --- |
| Quale codice ha emesso la richiesta? | La versione della CLI appartiene alla macchina che esegue il comando, anche per una richiesta remota. |
| L'intero nodo è stato aggiornato? | Confronta il pacchetto e il commit Git in ogni riga di backend, owner e guardian. Un passaggio di consegne del backend può lasciare gli altri ruoli su una build precedente. |
| L'osservazione è aggiornata? | Controlla **Owner RPC**, l'età dell'osservazione e l'epoca dell'owner prima di interpretare lo stato del processo. |
| Perché un'app in esecuzione non ha un PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe di processo indentate per conoscerne nomi, stati e PID. Un trattino indica che non è stato fornito alcun PID per quella riga. |
| L'app è pronta a servire richieste? | Usa `omnitron stack status <project> <stack>` per la conferma dello stato di salute e della release. Un processo online può essere ancora in attesa di una dipendenza. |

I peer più vecchi possono omettere una versione o i processi figli. Considera `not reported` come evidenza mancante. Per l'automazione, esegui `omnitron --json remote status edge` e ispeziona i ruoli e le generazioni applicative restituiti.

## Ispezionare uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi da `omnitron stack list`. Questo
strumento formatta solo comandi in sola lettura. I nomi restano nel tuo browser.
Esegui tu stesso il comando generato sul controller desiderato.

<StackInspection hydrate="visible" locale="it" />

Ad esempio, inizia con uno snapshot, poi attendi due osservazioni integre
degli stessi processi. Sostituisci `reports` e `dev` con il tuo progetto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Perché attendere due volte?** Un rimpiazzo può andare online tra un'osservazione e l'altra.
La CLI verifica la generazione, il PID e il conteggio dei riavvii di ciascun processo,
insieme alle evidenze di release, avvio e infrastruttura. Un cambio di identità
avvia una nuova coppia di osservazioni. Un timeout lascia lo stack invariato.

Se manca un prerequisito, [ispeziona le modifiche pianificate](#stack-management)
prima di decidere l'avvio. Per un trasferimento remoto, confronta l'operazione
con il [registro di deployment](#trace-a-deployment). Puoi anche
[verificare lo stesso ambito nella Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Env                             | Effetto                                                |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON leggibile dalle macchine; disattiva spinner e stili |
| `--version`                               | Stampa la versione della CLI                           |
| `--help`                                  | Guida specifica per il comando                         |

I comandi che supportano `--json` restituiscono un risultato `{ "ok": true, "data": ... }`
su stdout; gli errori usano `{ "ok": false, "error": ... }` su stderr. L'output machine-readable
è un contratto esplicito dell'azione. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con codice di uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono l'operazione
per poi lamentarsi dell'output. Questo vale anche per
`OMNITRON_OUTPUT=json`, i comandi annidati e gli alias.

Un comando JSON dichiarato che termina senza restituire un risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. La sua operazione potrebbe essersi
completata: ispeziona lo stato prima di riprovare. I comandi finiti validano il proprio output
e svuotano stdout e stderr prima di uscire, così le esportazioni di log di grandi dimensioni
restano complete quando inviate in pipe a un altro processo. Controlla sia il risultato JSON sia il codice di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ----- | -------- |
| **Ciclo di vita del daemon** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Aggiornamenti del runtime locale** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisione del sistema operativo** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Build e release del controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Ammissione delle release** | `stack check-release <project> <stack> <id>` |
| **SDK di sviluppo** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Progetto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo di vita delle app e watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informazioni e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoraggio** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Scaling** | `scale` |
| **Diagnostica** | `doctor`, `inspect`, `exec`, `env` |
| **Schema del database** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flotta** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [distribuzione di sistema Linux](./cluster.md#linux-system-delivery), [staging del gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segreti** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruttura e ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Backup** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodi** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Accesso e file** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH e Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Knowledge base** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Workspace della topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` acquisisce esplicitamente le dichiarazioni
delle dipendenze di bootstrap nel database SQLite privato senza avviare le applicazioni.
Richiede i privilegi di amministratore, utilizza processi reader separati e limitati e
restituisce gli errori per singola applicazione mantenendo gli ultimi metadati acquisiti con successo.
Le letture del grafo restano disponibili ai viewer. Esegui il refresh dopo una ricompilazione delle applicazioni o delle dipendenze; ispeziona i tempi di sorgente/acquisizione e gli avvisi di copertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di una release candidata preparata per uno stack locale a gestione indipendente.
L'amministratore può acquisirle mentre la release precedente è in esecuzione. Vedi
[preparazione della release locale](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` legge il posizionamento configurato, desiderato e osservato. `export` scrive JSON portabile; `draft <project> <stack> <file>` salva una
bozza protetta da revisione; `plan` la valida; `apply <project> <stack> <plan-id>`
accetta tale target. L'accettazione non modifica la configurazione eseguibile né avvia una
migrazione. Vedi [revisione della topologia, permessi e limiti](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` per
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona esplicitamente
il database del daemon. `up --dry-run` mostra un'anteprima, `up --to NAME` seleziona un prefisso e
`down --steps N` esegue il rollback di un suffisso. `verify` esce con codice 2 quando l'integrità è
sconosciuta o non corrispondente. I comandi diretti `up` e `down` richiedono un'installazione standalone. Per modificare lo schema di un controller in cluster, usa il workflow revisionato per lo schema del backend. Vedi [configurazione e ripristino delle migrazioni](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` segnala se il daemon in esecuzione supporta l'esecuzione
in modalità residente. `backend upgrade <sealed-dist> --check` valida un artefatto candidato e uno di
rollback. Senza `--check`, sostituisce solo un backend in modalità residente.
`backend abort <checkpoint>` annulla la preparazione prima del ritiro;
`backend recover <checkpoint>` rifiuta di sostituire un backend attivo non correlato; può riconciliare un successore verificato quando la pubblicazione della selezione di avvio è stata interrotta.
Passa `--check` (`omnitron --json backend recover <checkpoint> --check`) per un'ispezione
in sola lettura di un'attivazione interrotta mentre l'API pubblica del backend non è
disponibile; `--check` non concede mai il controllo, non scrive ricevute né avvia un backend.
Per un'installazione utente gestita su macOS la cui sorgente preparata ripristinata ha pubblicato un
certificato di idoneità ed è poi uscita in stato di sospensione `unconfirmed`, esegui
`omnitron --json backend recover --certified-source --check` per ispezionare il
record certificato e `omnitron --json backend recover --certified-source --review <sha256>`
per autorizzare la continuazione della stessa release senza combinarlo con un argomento
checkpoint o altri flag di ripristino. Il passaggio di `--review` con un checkpoint posizionale
viene rifiutato in modo che un'ispezione non possa eseguire accidentalmente il ripristino.

`omnitron backend install <sealed-runtime>` copia una release verificata nello storage permanente senza attivarla. `omnitron backend installation --json` segnala la selezione di avvio e l'eventuale attivazione incompiuta. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'execution owner sono arrestati. Le installazioni in esecuzione usano `backend upgrade`; questo conferma la selezione dopo la verifica di disponibilità e preserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release precedente, esegui `omnitron backend launcher --json` con la CLI corrente. Questo verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock di installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta un'attivazione incompiuta. Le chiamate ordinarie di help e versione leggono la selezione privata senza ripetere l'intera ammissione dell'artefatto backend; gli avvii e le transizioni del backend continuano invece a verificare il runtime sigillato completo.

Prima di pianificare un riavvio dell'owner, installa il candidato, quindi esegui la sua CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check
```

Il risultato identifica la release corrente, quella proposta e l'ambito della migrazione. Puoi eseguire questo controllo mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock di installazione dopo che il backend e l'owner si sono arrestati. Un worker supervisionato in modo indipendente con coordinamento del cluster disabilitato confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. I controller, i worker registrati e le installazioni prive di un ruolo gestito verificato confrontano entrambi i registri. Le migrazioni worker modificate richiedono una transizione dati separata. Un controllo di selezione a freddo riuscito non stabilisce la compatibilità con l'owner attivo. Usa `backend upgrade --check` per questa decisione.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul controller
e sul guardian. `backend upgrade <sealed-dist> --check --json` riporta il controller
revisionato, il digest della configurazione e gli esatti tentativi di backup. L'applicazione può annullare
solo quei tentativi posseduti tramite le rispettive revisioni del journal. Il candidato
valida comunque il checkpoint congelato prima del ritiro; la revisione non pubblica un
certificato di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la transizione.
Un aggiornamento autonomo acquisisce una nuova ammissione in quel comando; un `--check` separato
è un'ispezione, non un'approvazione persistente. I piani fleet e local-sync mantengono la loro
autorità revisionata tra le chiamate.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime>` registra un piano di transizione privato. `omnitron backend guardian apply <plan>` lo applica o lo riprende mantenendo l'execution owner e i processi delle applicazioni. La release esistente del backend viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per aggiunte compatibili esplicitamente revisionate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock di migrazione condiviso. Dopo un rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a un candidato corretto, verificando i runtime originali e la cronologia esatta del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due release sigillate. Bridge legacy, definizioni modificate, database estranei e transizioni di schema dei nodi locali vengono rifiutati.

**Da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una selezione a freddo dopo un'espansione master già applicata. Controlla la ricevuta privata pubblicata, le release sigillate originali, il database effettivo e la cronologia completa delle migrazioni. Un candidato successivo deve avere esattamente lo stesso albero di migrazioni master e dei nodi della destinazione del piano. Il comando ispeziona soltanto il database; non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque che il backend e l'owner siano arrestati. `--check` esegue inoltre la normale revisione dell'infrastruttura e può rifiutare finché un'altra operazione rimane irrisolta.

Usa la CLI del candidato per `backend upgrade --check`. Questa verifica i contratti di ciclo di vita dichiarati dall'owner prima di eseguire il drain o delegare; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend le segnala.

### Ripristino dopo un crash dell'execution owner {#recover-after-an-execution-owner-crash}

Un'uscita anomala dell'owner può lasciare attivi i processi delle applicazioni. Un nuovo owner non può
adottare i loro handle di processo nativi e l'avvio ordinario rifiuta una ricevuta
di chiusura anomala dello stesso avvio di sistema. Conserva le prove del crash e prepara un drain
e un rollback specifici per il nodo prima di arrestare le applicazioni sopravvissute.

Su macOS con launchd, o su Linux con servizi di sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano di ripristino
privato. Fornisci ogni
PID registrato pre-crash di applicazioni, worker e discendenti come elenco separato da
virgole, inclusi i processi non-Node. Il piano vincola i cicli di vita dei processi, l'avvio
dell'host, i servizi configurati, il journal del controller e la ricevuta di chiusura anomala dell'owner. Linux
registra anche i cgroup configurati; macOS registra il dominio launchd, la sessione di avvio
nativa, i discendenti osservati e i relativi gruppi di processi mantenuti. Il comando
scrive solo record privati di piano/sigillo; non apre SQLite, non arresta servizi e non
invia segnali alle applicazioni. I piani modificati o legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` richiede che le vecchie identità dell'owner siano terminate, entrambi i servizi
configurati siano arrestati, i gruppi di appartenenza osservati siano vuoti, ogni ciclo di vita registrato sia terminato
e i socket di esecuzione siano assenti dal kernel. Osservazioni sconosciute o incomplete,
configurazione, journal, sessione di avvio o piano modificati rifiutano il ripristino. Solo un socket dell'owner
dimostrato obsoleto può essere rimosso. La ricevuta originale di chiusura anomala viene archiviata; non viene
mai alterata per attestare un arresto pulito.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e i
gruppi di processi mantenuti. Gli utenti ordinari di launchd non dispongono di un contenimento equivalente ai
cgroup: un processo già distaccato e riassegnato a un altro padre, mai registrato in quella
coorte, non può essere individuato in modo affidabile. Includi i discendenti registrati in modo indipendente
e verifica il drain; non trattare una ricerca vuota per nome di processo come prova.
Tutte le osservazioni native tramite `ps`, `launchctl`, `sysctl` e `lsof` devono avere esito positivo.

La barriera di avvio su macOS usa `kern.bootsessionuuid`, condiviso con l'ispezione del ciclo di vita
dei processi. Il testo storico di `kern.boottime` può subire derive mentre lo stesso kernel continua a
essere eseguito; un timestamp modificato non prova mai un riavvio. Una ricevuta legacy sporca necessita di
riconciliazione esplicita anche quando il suo testo differisce. Un nuovo piano vincola l'UUID
corrente preservando la ricevuta originale completa e il relativo hash. I vecchi piani basati
sul testo del boot-time devono essere preparati nuovamente. Le ricevute legacy autenticamente pulite rimangono
idonee al normale avvio. Le identità di log-writer legacy o malformate restano
non confermate finché il relativo PID è attivo; la diagnostica spiega l'incertezza e il
ripristino procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un lock del
kernel prima di avviare le applicazioni. Linux utilizza `flock`; macOS utilizza il proprio
`lockf` nativo. Node mantiene il descrittore di file bloccato dopo l'uscita dell'helper; la terminazione
del processo lo rilascia senza eliminare un file di lock né fidarsi di un PID obsoleto. Un record
durevole di consumo previene inoltre la riesecuzione quando la pubblicazione finale della conferma fallisce.
Questi record privati proteggono da race condition accidentali e ripristini interrotti;
non costituiscono attestazioni contro un altro processo con lo stesso UID di filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime più vecchio
privo di questo contratto di ripristino può essere ripristinato solo dopo che un sostituto ha
completato un arresto autenticamente pulito. Non promettere un rollback incondizionato al vecchio binario
dopo un altro crash dell'owner. L'adozione automatica dei processi orfani non è
implementata.

Vedi [requisiti, prima transizione e ripristino](./backend-handoff.md).

## Aggiornamenti del runtime locale {#local-runtime-updates}

`omnitron runtime` gestisce la verifica degli artefatti nativi. `omnitron runtime update`
gestisce una transizione revisionata della supervisione locale, della Console e degli stack registrati.

| Comando | Risultato |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica i file sigillati, i collegamenti, i bit di eseguibilità e la compatibilità dell'host senza eseguire il candidato |
| `omnitron runtime update prepare <runtime>` | Installa il candidato verificato e registra l'installazione corrente, le selezioni degli stack, l'infrastruttura e il piano di ripristino |
| `omnitron runtime update apply <digest>` | Ricontrolla e applica quell'esatto piano SHA-256 una sola volta |
| `omnitron runtime update status [digest]` | Legge la ricevuta persistente offline. Fornendo un digest controlla anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato attivo completamente osservato senza arrestare, avviare o rieseguire un'operazione |
| `omnitron runtime update recover <digest>` | Rilascia l'ammissione interrotta prima dell'arresto oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |
| `omnitron runtime update reserve <directory>` | Registra un workspace di build temporaneo sotto il lock di pulizia locale prima della compilazione |
| `omnitron runtime update discard <directory>` | Rilascia e rimuove un workspace di build temporaneo registrato quando non è più necessario |

Imposta `OMNITRON_UPDATE_PROGRESS=1` per emettere su stderr eventi di avanzamento
delimitati da newline durante `omnitron --json runtime update`. Per uno scope di sviluppo
invariato in un checkout pulito di Omnitron, `pnpm exec xec update local-auto --status`
ispeziona la ricevuta corrente e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
visualizza in anteprima o applica il commit qualificato successivo tramite `local-sync`.

Per monitorare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
Gli agenti possono usare `omnitron --json runtime update status --journal`
per leggere la ricevuta anche mentre il demone è fermo o il candidato non è disponibile.
`receipt.phaseEnteredAt` registra la prima volta in cui l'updater è entrato in ciascuna fase.
Per ottenere un percorso eseguibile verificato, esegui `omnitron --json runtime update status <digest>`.

Esegui Xec da un checkout pulito di Omnitron per preparare l'aggiornamento.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Esamina lo scope restituito, le condizioni di prontezza e le limitazioni di ripristino prima
di applicarlo. `pnpm exec xec update local-sync --review <digest>` esegue la
transizione e può riavviare le applicazioni elencate. Ispeziona
`pnpm exec xec update local-sync --status` dopo una risposta interrotta; non
ripetere un'operazione incerta. Se il candidato eroga già lo stato
revisionato, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
Il ripristino usa `pnpm exec xec update local-sync --review <digest> --rollback`.
La directory della cache deve essere privata per l'utente corrente. Xec riutilizza un runtime
verificato per lo stesso commit e producer Node nativo; un checkout modificato richiede
una nuova preparazione. Nel checkout di sviluppo, individua anche la build
di release locale completata per quell'esatto commit, piattaforma, architettura e versione di Node.
I byte vengono verificati localmente prima dell'uso, senza un'altra build, copia di archivio o
richiesta CI. Un artefatto selezionato non valido fallisce la verifica invece di ripiegare
silenziosamente su una build diversa. La preparazione non attiva il runtime.

**Da Omnitron 0.4.13:** la preparazione dell'host conserva la prova del filesystem
locale al processo del proprio target verificato. Il riutilizzo controlla identità, permessi,
proprietà e tempo di modifica di ogni voce senza rileggere gli stessi contenuti. Un file,
collegamento o manifest modificato invalida tale prova; ripristinare i vecchi byte non può riattivarla.
Un nuovo processo o una copia distinta verifica in modo indipendente. Un percorso serializzato e un
SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia fino a quattro pacchetti indipendenti contemporaneamente. L'installazione esegue il flush
fino a 16 file regolari insieme, quindi delle directory dopo i relativi discendenti. Ogni
fase attende il completamento del proprio I/O ammesso prima di restituire un errore, e l'installazione
pubblica solo dopo che verifica e durabilità hanno avuto successo. Questi limiti riducono il
lavoro seriale senza modificare l'ammissione di backup, stato live o rollback.

Nelle build del repository Omnitron contenenti `1ffcb13c`, `local-stage` restituisce la
ricevuta di installazione non appena il runtime sigillato è installato. `local-sync`
restituisce il piano preparato per la revisione. Un processo separato recupera la directory
di build temporanea. Mantieni lo stesso `OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per vedere ogni workspace
registrato, il relativo ultimo tentativo di rimozione ed eventuali errori. Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. Il worker controlla l'identità
della directory e il lock di build prima della rimozione. Il runtime installato e la ricevuta
dell'aggiornamento rimangono disponibili per tutta la durata della pulizia.

La preparazione è in sola lettura rispetto al lavoro in esecuzione. Il suo piano indica gli esatti
tentativi di backup di proprietà locale che l'applicazione dell'aggiornamento può annullare. Ripristini,
esiti sconosciuti e operazioni senza proprietà locale confermata continuano a bloccare
l'ammissione; non vengono mai trattati come annullamenti riusciti.

Lo stato di salute dell'applicazione preparata rimane la soglia minima di accettazione fino alla
verifica finale. Con `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o di
modifiche ai processi; il piano revisionato non viene sostituito con una baseline più debole. Il solo miglioramento
preserva il digest. Altre modifiche, tra cui generazione dell'applicazione,
configurazione, ruoli e infrastruttura, richiedono comunque i controlli esistenti.
Questo non rende una rotazione del worker compatibile con un piano precedente. Consulta
[confini di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot privato di riavvio conserva il proprio digest di integrità completo. Il confronto del suo
intento di riavvio esclude solo i timestamp `loadedAt` del progetto, quindi ricaricare definizioni
identiche non invalida un piano. Configurazione, ordine di avvio, ambiente,
selezioni di release e identità di owner/inventario restano vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, source watch, definizioni
di avvio conservate, Console e container nativi entro un'unica scadenza di 15 minuti.
Un'osservazione di avvio o prontezza esplicitamente in sospeso può stabilizzarsi entro tale
budget. Un intento modificato o una proprietà esterna causano un rifiuto immediato. Una lettura persa o
un'osservazione scaduta registra `recovery-required` senza ritirare automaticamente un
candidato potenzialmente sano. Ispeziona la ricevuta e riconcilia lo stato di erogazione
completo, oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` segnala il budget scaduto in `details.timeoutMs`.
Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation`
ne identifica fase, motivo ed eventuale PID segnalato. Lo stesso motivo compare in
`receipt.error` quando ispezioni l'aggiornamento offline. Un'osservazione `console`
può identificare una pubblicazione della Console in sospeso. Un'osservazione `applications` può
indicare l'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest revisionato registra per prima cosa `draining`. Nelle build contenenti
`d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx
mentre la Console e le applicazioni correnti stanno erogando il servizio. Il suo ID nativo, la porta,
la configurazione e la build montata devono corrispondere al piano. La ricevuta registra quando
l'allocazione è iniziata e terminata in `consoleAllocation.target`. Una volta che la vecchia
Console rilascia il proprio indirizzo, il controller avvia quello stesso container e ne legge
il build stamp tramite HTTP. Una risposta Docker persa viene riconciliata rispetto all'ID registrato.

Su un'istanza macOS che esegue `d52ccdde`, launchd può terminare l'arresto del servizio
mentre il suo container nginx originale detiene ancora il nome e la porta della Console. In
quel caso l'aggiornamento segnala `The canonical Console belongs to another
allocation` e sospende l'avvio delle applicazioni. Lo stesso errore può bloccare il ripristino
su questa build. Ispeziona l'ID originale in `plan.consolePublication.containerId`,
la ricevuta di allocazione e la build servita tramite HTTP prima di pianificare il
ripristino assistito dall'operatore. Preserva il container esistente e la sua configurazione
finché l'identità attiva non è stata stabilita.

Il coordinatore compilato con `d1068168` verifica quale container detiene il
nome pubblico dopo l'arresto supervisionato. Rilascia il predecessore revisionato
tramite il suo ID Docker completo prima di avviare il controller selezionato. Se Docker perde
la risposta, il ripristino osserva quell'ID utilizzando la stessa ricevuta di dismissione. Un
container diverso sul nome pubblico blocca l'operazione. Ricontrollare un'allocazione
pronta preserva l'istante in cui è diventata pronta per la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i tentativi
non completati elencati nel piano. Un tentativo già terminato viene osservato senza
rieseguirlo. Il controller
richiede quindi un nuovo certificato di ripristino e un intento di riavvio invariato
prima di arrestare qualsiasi processo. Un nuovo tentativo di backup o una revisione attiva modificata
richiede una nuova revisione. Il controller attivo pubblicizza
`runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la stessa ricevuta
nativa dell'aggiornamento prima di ripristinare le pianificazioni e ammettere gli effetti dei backup. Le pianificazioni
salvate riprendono dopo che `accepted`, `rolled-back` o `aborted` è stato reso persistente, anche
se la risposta della CLI è andata persa. Durante il blocco, un singolo observer con scope dedicato ricontrolla la
ricevuta dopo un secondo. Non cancella mai richieste di backup sconosciute né riscrive le
pianificazioni dell'operatore. `omnitron backup schedules` segnala la pausa; il suo campo JSON
`admission` include il digest/la fase dell'aggiornamento o un motivo `unconfirmed` se
l'evidenza manca o non è valida.

Se l'ammissione fallisce prima dell'arresto, l'aggiornamento rilascia la propria pausa e registra
`aborted`; le applicazioni continuano senza un riavvio di rollback. Una conferma di rilascio
persa lascia `draining` nella ricevuta. Il ripristino di quella fase rilascia
solo l'ammissione dello stesso piano, senza arrestare o ripristinare le applicazioni.
`omnitron backend status` continua a segnalare tutte le attività e i blocchi al ripristino.

Anche il backend di rollback deve supportare l'avvio revisionato degli stack, a meno che ogni stack
non disponga già dell'esatta revisione salvata di preservazione dell'infrastruttura. L'installazione di un nuovo
candidato non aggiunge questa capacità al runtime precedente. Per un'installazione
più vecchia, verifica prima una transizione solo backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Dopo che tale transizione è stata revisionata e attivata, prepara nuovamente `local-sync`.
Il passaggio solo backend preserva l'owner e le applicazioni; il successivo piano locale
copre il loro riavvio e mantiene il backend aggiornato per il rollback dell'owner.
Consulta [passaggio di consegne del backend](./backend-handoff.md) per il relativo ambito e contratto di ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` da `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` restituisce un controllo `assertUnchanged()` per uno
snapshot del filesystem verificato (`RuntimeArtifact`). Uno snapshot modificato invalida la
prova; non costituisce un'autorizzazione duratura per eseguire o attivare.

## Tracciare un deployment {#trace-a-deployment}

Apri **Projects → Deployments** e seleziona lo stack di destinazione. Verifica che l'ID della release e il destinatario corrispondano all'operazione che stai monitorando. Un trasferimento completato conferma soltanto la consegna. Controlla l'avvio e lo stato di salute di ciascuna generazione prima di chiudere la finestra.

| Fase | Comando ed evidenza |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione di Pipeline per l'emittente scelto e per i commit fissati del progetto e del framework. Esamina il file di output prima di salvarlo. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori d'ambiente. Mantieni privato l'output. Usa `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia arrestata di PostgreSQL e MinIO sui nodi registrati. |
| Prova di migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Successivamente `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registro delle app verificato su quella copia privata. |
| Test di ritorno dopo scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione associata alla release di ritorno, al commit del probe e al nodo QA. Il relativo passaggio QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input fissati. |
| Controllo di ammissione | `omnitron stack check-release <project> <stack> <release>` indica se la destinazione accetta questa release. Esamina gli eventuali elementi bloccanti prima di arrestare qualsiasi componente. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Prima ispeziona l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. Una risposta mancante da sola non può indicarti se il destinatario abbia già agito.

- Per una release selezionata, **conferma le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Fornisci il `--release`, il digest `--manifest` e il `--node-id` originali. Questo comando controlla le applicazioni in esecuzione senza avviarne un'altra copia.
- Per un arresto completo, **conferma l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Fai corrispondere `--operation`, `--source-node` e `--source-host` all'arresto verificato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate in seguito al fallimento di un prerequisito. Verifica l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per uno stage passivo interrotto, usa `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il comando corrispondente per l'amministratore Linux è `omnitron service inspect-stage-fence`. Conserva l'osservazione e verifica le evidenze dell'host e del riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o il suo equivalente locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un installer terminato in modo anomalo e il relativo lease. Ritira soltanto il lease verificato sull'istanza registrata. Il passaggio interno `omnitron fleet retain-bundles` appartiene al flusso di lavoro gestito. Conserva la relativa ricevuta insieme all'esecuzione.

## Ciclo di vita del demone {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il demone in background. Rileva automaticamente
`omnitron.config.ts` nella directory di lavoro corrente o in qualsiasi
directory superiore.

| Opzione                      | Effetto                                               |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Percorso esplicito a `omnitron.config.ts`             |
| `-p, --project <name>`       | Nome iniziale del progetto (predefinito: rilevamento automatico da CWD) |
| `-f, --foreground`           | Esegue il demone collegato al terminale o al supervisore |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker      |
| `--no-watch`                 | Disabilita il file watching a livello dell'intero demone |
| `--master`                   | Primo avvio: configura come master in un cluster      |
| `--slave [host:port]`        | Primo avvio: configura come slave; indirizzo master opzionale |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico dell'interfaccia Console |

L'avvio in foreground restituisce il controllo al ciclo di vita del demone, non al gestore di uscita della CLI. Il processo continua a servire chiamate RPC dopo l'inizializzazione; Titan ne gestisce l'arresto. Se il demone è già in esecuzione, un ulteriore `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il demone: arresta in modo controllato ogni progetto gestito, stack e
container infrastrutturale appartenente a questa installazione standalone. Supporta il flag globale
`--json` ed esce con codice diverso da zero se l'arresto fallisce o il demone non è raggiungibile.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti di build, la capacità configurata dei builder, i job attivi e in coda
e il supporto per la pubblicazione su shared-store. Supporta `--json` per gate di CI o
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Elenca i job di build del controller, limitandoli facoltativamente a un `[project]` registrato.
Supporta `--json` per client agent o CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Legge un singolo job di build per ID, inclusi i relativi gate, l'avanzamento e l'ultimo errore.
Passa `--follow` per osservare le transizioni di fase finché il job non si stabilizza; supporta
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annulla per ID un job di build in coda o in esecuzione senza interferire con gli slot occupati da
altri progetti. Supporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Legge la decisione di ammissione al deployment per uno stack locale o remoto usando lo
stesso metodo in sola lettura della finestra di dialogo di deployment nella Console. Supporta `--json` ed
esce con codice diverso da zero in caso di rifiuto.

| Opzione | Effetto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: esamina un riavvio delle applicazioni sullo stesso owner e sui container mantenuti |
| `--prepared <digest>` | Ricontrolla una sorgente di sostituzione preparata esatta |
| `--recovery-release <id>` | Esamina una release di ritorno qualificata per le scritture sullo schema migrato |
| `--recovery-run <uuid>` | ID dell'esecuzione di qualificazione nativa per la release di ritorno |
| `--recovery-probe <commit>` | Commit Git completo del probe di ripristino applicativo qualificato |
| `--first-write` | Ispeziona le applicazioni supervisionate e l'ammissione alla prima scrittura per una migrazione additiva |
| `--verify-run <uuid>` | Rilegge una copia fisica chiusa nativa durante l'ispezione della prima scrittura |

### `omnitron ping` {#omnitron-ping}

Verifica se il demone risponde sul proprio socket. Il codice di uscita `0` indica che è raggiungibile;
un valore diverso da zero indica che il demone è arrestato o irraggiungibile. Supporta `--json`.

### `omnitron kill` {#omnitron-kill}

Termina forzatamente il processo del demone locale quando `omnitron down` non risponde. Non
esegue il draining controllato delle applicazioni; ispeziona successivamente i processi in esecuzione e le ricevute
dell'owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra i processi della piattaforma nel sistema operativo. In modalità resident,
l'owner mantiene attive le applicazioni mentre il guardian indipendente supervisiona
il backend. In modalità coupled, il demone gestisce direttamente anche i processi applicativi, quindi un suo
guasto può interromperli. La supervisione del sistema operativo e la supervisione delle applicazioni hanno
responsabilità separate.

| Comando | Effetto |
| ------- | ------- |
| `omnitron service install` | Registra la supervisione del sistema operativo; la modalità resident richiede che backend e owner siano arrestati |
| `omnitron service install --prepare` | Prepara definizioni di servizio indipendenti per owner e backend senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione dell'owner già installata separatamente dal guardian/backend selezionato |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e conserva il predecessore. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. L'installazione e l'avvio richiedono la revisione esatta. |
| `omnitron service uninstall` | Arresta il demone supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta effettuando la supervisione e cosa riporta |

Per impostazione predefinita, la preparazione assegna entrambi i ruoli al runtime sigillato selezionato. `--owner-runtime`
seleziona un altro owner già installato e verificato tramite il suo SHA-256 completo. Il suo eseguibile
nativo e le capacità dichiarate devono soddisfare il backend selezionato. Esegui l'installazione
con lo stesso hash dell'owner, lo stesso hash del backend selezionato e lo stesso ambito del servizio dopo l'arresto
verificato. Ripeti `service install --prepare` a processi arrestati per esaminare differenti
ruoli installati. Il piano salvato deve continuare ad appartenere alla stessa istanza, alla stessa directory di
esecuzione, allo stesso ambito e agli stessi servizi nativi; il suo ambiente privato convalidato viene preservato
esattamente, inclusi i segreti assenti dalla shell corrente. Record salvati non validi
fanno rifiutare la preparazione. L'installazione mantiene una corrispondenza rigorosa dei ruoli sotto il lock
operativo del runtime e richiede processi arrestati e servizi nativi quiescenti; la sola assenza
di un PID non è sufficiente. Non arresta i servizi, non sceglie un fallback né
aggiorna automaticamente le capacità di un vecchio owner. Gli aggiornamenti del solo backend utilizzano `backend upgrade` e mantengono
l'owner attuale.

| Piattaforma | Ambito (`--scope user\|system`) | Cosa viene scritto |
| ----------- | ------------------------------ | ------------------ |
| macOS | `user` (predefinito per master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |
| Linux | `system` (predefinito per slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono il loro
significato originario. Un `omnitron down` controllato esce con codice 0 e rimane arrestato; un
crash o un `SIGKILL` termina in modo anomalo e viene riavviato
(`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure`
su systemd). L'installazione del servizio non ti toglie la possibilità di usare `down`.

In modalità coupled, il supervisore esegue lo stesso `daemon-entry.js` avviato tramite fork da `omnitron up`
— un unico percorso di codice del demone con due launcher — e tale entry
point mantiene un blocco PID a istanza singola, impedendo che entrambi possano mettersi in ascolto contemporaneamente.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente
aggiorna i relativi contesti esbuild esistenti prima del lancio. Un'installazione
di pacchetti riparata viene risolta nuovamente anche quando i file sorgente
dell'applicazione non sono cambiati. CLI e RPC segnalano l'esito positivo solo
per le applicazioni confermate online; ispeziona un avvio non riuscito o in
corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm del workspace consumer e il lockfile di distribuzione |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e lo osserva; `--stack <name>` abilita l'aggiornamento delle applicazioni locali osservate; `--reuse-only <digest>` riutilizza una build verificata senza ricompilare |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia un working tree locale arrestato sull'infrastruttura revisionata e continua l'osservazione. Aggiungi `--no-watch` per una singola esecuzione. |
| `omnitron sdk status [--stack <name>]` | Verifica gli import e mostra la sorgente attiva. Per uno stack, confronta i suoi output SDK e le generazioni correnti del proprietario con le ricevute di aggiornamento registrate. Supporta l'opzione globale `--json`. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la selezione di sviluppo successiva necessita di uno snapshot di ripristino. Ometti `--check` per conservarlo mentre i consumer sono attivi. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un avvio SDK registrato rispetto al proprietario. Ometti `--check` per confermare un avvio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer arrestati, esamina i file correnti. `--review <digest>` accetta lo stato revisionato e mantiene nella cronologia il tentativo incerto precedente. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Ripristina o prepara una transizione SDK da registry congelato e revisionata con artefatti di rollback espliciti |
| `omnitron sdk vendored` | Ripristina gli archivi SDK presenti nel repository e verifica l'integrità del relativo lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte dell'SDK conservati e i binding delle dipendenze senza ricompilare né installare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è
locale alla macchina. Il watcher viene eseguito in foreground con `sdk dev`; il
salvataggio della selezione non crea un watcher in background. Mantieni il
comando in esecuzione oppure rieseguilo dopo l'uscita.

`recover` richiede una transizione conservata con proprietà dei file verificata
e applicazioni sorgente arrestate. Con `--stack`, verifica anche lo stack locale
specificato. Rifiuta di sovrascrivere modifiche non correlate o output la cui
proprietà non sia stata registrata prima di una build o installazione
interrotta. Il ripristino recupera byte e binding; non riavvia le applicazioni
né ne certifica la disponibilità. Ispeziona `sdk status` e lo stato dello stack
revisionato prima di riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli input correnti
della build Turbo, il producer Node nativo e i digest di output. Segnala una
build aggiornata solo quando corrispondono al checkpoint di build salvato.
Sorgenti o dipendenze modificate, una build incompleta o un checkpoint
precedente richiedono `sdk dev` per ricompilare; l'ispezione non installa, non
compila e non riavvia mai le applicazioni.

L'osservazione dell'SDK utilizza Xec Loader per il monitoraggio del filesystem. A partire da Omnitron 0.4.9, le directory osservate e i file condivisi seguono il grafo dei task Turbo; gli input Turbo determinano se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi i generatori e la configurazione condivisa. Radici di osservazione non supportate o illimitate producono un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono accorpate e gli interventi effettuati durante una build vengono elaborati successivamente. L'output generato e le dipendenze installate non innescano un ciclo di ricompilazione. L'annullamento chiude i watcher e attende il completamento della build attiva.
Consulta [sviluppo SDK locale e deploy da registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un singolo repository con più stack dotati di nome. Registra il
repository una sola volta; le configurazioni nelle sottodirectory contribuiscono
stack a quel proprietario. Consulta [progetti e stack](./projects.md) per la
composizione e il consolidamento sicuro.

| Comando | Effetto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione di proprietà |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; l'opzione `--registration` preserva un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto facoltativo, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta l'opzione globale `--json` |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Rimuove la registrazione (non elimina i file) |
| `omnitron project scan` | Scansiona i bootstrap delle applicazioni e segnala i relativi requisiti infrastrutturali |

Alias: `omnitron proj` funziona allo stesso modo di `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente con nome all'interno di un progetto (valori
tipici: `dev`, `staging`, `prod`). Gli stack delimitano i deployment e
l'infrastruttura a un sottoinsieme delle app del progetto.

| Comando | Effetto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack di tutti i progetti (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgola o `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stato per app all'interno dello stack (e attesa facoltativa della conferma di un deployment remoto) |
| `omnitron stack progress <project> [stack]` | Ultima osservazione di trasferimento remoto per stack, nodo e app, inclusi il relativo ID operazione e l'eventuale ID release |
| `omnitron stack diagnose <project> <stack>` | Verifiche dei prerequisiti in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Anteprima o conferma da parte dell'amministratore delle [osservazioni dei container preservati](#revalidate-local). Lascia le applicazioni arrestate o in esecuzione così come trovate. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Anteprima o conferma da parte dell'amministratore di un [ricaricamento Lua del gateway locale](#reload-local-gateway) su uno stack locale in esecuzione da working tree con container preservati (`--revalidate` verifica dopo un riavvio di Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Esamina una modifica del gateway locale dopo un avvio a freddo senza avviare le applicazioni.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Recupera una release mancante dallo store configurato, verifica l'ammissione del target ed esegue lo staging degli archivi su uno stack locale o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Avvia lo stack. Una release esplicita diventa la selezione locale persistente. Gli avvii successivi la riutilizzano. |
| `omnitron stack start <project> <stack> --working-tree` | Avvia uno stack locale arrestato dal suo sorgente registrato e cancella la selezione della release. Gli stack solo-release rifiutano questa opzione. |
| `omnitron stack resume <project> <stack>` | Riprende la release mantenuta sui nodi in un arresto confermato del cluster. I risultati parziali e non confermati terminano con codice diverso da zero. Ispeziona ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. L'impostazione predefinita arresta applicazioni e container, mantenendo i volumi. Aggiungi `--keep-infrastructure` per arrestare le applicazioni preservando container e titolarità. Usa la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli di runtime (container, porte) |

Un arresto di manutenzione delle sole applicazioni disabilita anche la ripresa
automatica delle applicazioni e preserva la release selezionata. Un riavvio del
backend o dell'owner non lo avvia nuovamente; usa un `stack start` esplicito.
Entrambe le modalità di arresto condividono le stesse autorizzazioni, la stessa
revisione, la stessa recinzione di esecuzione e le stesse ricevute per nodo. Un
nodo remoto legacy che non può confermare la conservazione blocca la
preparazione invece di ricevere un fallback distruttivo.
Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container sono nuovamente in salute ma la loro generazione
osservata è cambiata, un amministratore può esaminare le evidenze sul backend
in esecuzione. Ciò richiede uno stack locale registrato che possieda la propria
infrastruttura, un'allocazione mantenuta e un'approvazione di avvio con
preservazione esistente.

```bash
omnitron --json stack revalidate sample dev
```

Confronta il progetto, lo stack, gli ID dei container e le modifiche nell'anteprima.
Ispeziona `data.launch` prima di decidere se confermare.

| Cosa è cambiato? | `data.launch` | Effetto della conferma |
| --- | --- | --- |
| L'approvazione corrisponde ancora | `unchanged` | L'approvazione di avvio salvata rimane attuale. |
| Differisce solo l'osservazione nativa | `renew` | Omnitron rinnova l'approvazione utilizzando tale osservazione. |
| L'avvio precedente non può essere riprodotto dalle nuove evidenze | `separate-review-required` | Il monitoraggio riceve la nuova osservazione. L'avvio salvato rimane invariato. |

Se l'avvio necessita di una propria revisione, ispezionalo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Per confermare, passa l'esatto `data.digest` a
`omnitron stack revalidate sample dev --review <digest>`. Questo ispeziona
nuovamente i container. Un container sostitutivo oppure una modifica dell'owner,
della configurazione o del binding ingress blocca la conferma. Nessuno dei due
passaggi avvia applicazioni, esegue il provisioning dei container, seleziona
una release o esegue migrazioni.

### Ricaricare un modulo Lua del gateway locale {#reload-local-gateway}

Su uno stack locale in esecuzione da working tree, con titolarità indipendente
e con un container gateway preservato, un amministratore può esaminare e
ricaricare un singolo file `lua/*.lua` esistente (modalità `0644`) modificato
tra due commit Git distinti di 40 caratteri senza arrestare le applicazioni o
sostituire il container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'anteprima legge entrambi i commit dagli oggetti Git locali, verifica che HEAD,
l'indice Git e i file montati attivi corrispondano a `--to`, convalida i quattro
mount in sola lettura del gateway (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) e restituisce `operation: "reload"` (o `"adopt"`
quando un ricaricamento precedentemente confermato attende solo la
riconciliazione del monitor) insieme a un `digest` SHA-256 di 64 caratteri.
Conferma con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Il ricaricamento testa la configurazione OpenResty, registra una ricevuta privata
di intento in `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, invia
un segnale `HUP`, attende i worker sostitutivi sotto lo stesso master e rinnova
l'approvazione di avvio salvata solo quando `launch` è `renew`. Se la conferma
di ricezione RPC viene persa durante la conferma, la CLI termina con codice
diverso da zero con `outcome: "unknown"` e non riprova automaticamente; ispeziona
lo stack ed esegui nuovamente l'anteprima prima di intraprendere un'altra azione.

Per uno stack locale disabilitato, usa `--retained-stop <uuid>` con l'arresto `--keep-infrastructure` completato corrente (un arresto a freddo del gateway in cui nessun monitor di infrastruttura attivo è in esecuzione imposta `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` e richiede una conferma indipendente dell'inventario più un `--review <digest>` esplicito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` si escludono a vicenda, e `--retained-stop` deve essere un UUID v4 in minuscolo. Verifica ogni ID container mantenuto, l'ora di avvio e l'hash Lua. Mantieni gli stessi commit e lo stesso UUID di arresto quando aggiungi `--review <digest>`. L'anteprima e la conferma riportano `savedStart: null` e `launch: "separate-review-required"`. Le applicazioni rimangono arrestate. La ricevuta del gateway non autorizza un SDK, un backup o una migrazione del database.

### Riavviare con infrastruttura preservata {#restart-with-preserved-infrastructure}

Per una release mantenuta, ispeziona l'avvio di preservazione prima dell'esecuzione:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Dopo l'arresto esaminato, usa il digest restituito per quell'esatto avvio:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

L'avvio con preservazione ricontrolla l'ammissione della release e le evidenze
native dell'infrastruttura. Salta provisioning, setup, migrazioni, caricamenti
statici e provisioning dell'ambiente; una mancata corrispondenza rifiuta l'avvio.
Una modifica del runtime o del percorso di installazione può invalidare il
digest precedente, richiedendo una nuova revisione.

`stack stop --keep-infrastructure` seleziona in modo persistente la politica di
preservazione. Un avvio semplice o un avvio automatico non può sostituirla
silenziosamente con la riconciliazione. `--infrastructure reconcile` esplicito è
un'operazione di provisioning, setup e migrazione esaminata separatamente.
Consulta [titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership)
per il confine di responsabilità.

Prima di un primo avvio o dopo aver modificato un ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Lo stesso report appare sotto **Stacks → Diagnose** in Console. Il JSON include
`checkedAt`, `durationMs`, `status`, `checks` strutturati e la copertura
`deferred` esplicita. Il codice di uscita `0` significa che le verifiche dei
prerequisiti sono state superate, eventualmente con creazione/download
pianificati; `1` significa che sono stati rilevati elementi bloccanti; `2`
significa che le evidenze sono incomplete o la richiesta non è riuscita. Una
verifica dei prerequisiti superata non certifica le migrazioni del database o
l'avvio dell'applicazione. Non viene eseguito alcun provisioning né alcuna
migrazione.

Le verifiche Docker locali includono titolarità dichiarata dei container,
modifiche alle specifiche, stato di salute, disponibilità di immagini e volumi
con nome, bind mount e conflitti di porte host. Le verifiche sull'host di
destinazione remoto rimangono esplicitamente incomplete; `infra inspect` e
`node check` forniscono evidenze complementari. La configurazione del progetto è
la configurazione caricata dal daemon; ricaricala dopo aver modificato i file di
configurazione del progetto.

### Spostare uno stack arrestato su un nodo esaminato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce le dichiarazioni di deployment portatili sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione pubblica dell'host e i digest delle unit per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni host esaminate utilizzando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i sottoindirizzi Monero mainnet emessi rispetto a un wallet utilizzando fingerprint con salt letti dallo standard input. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Esamina la release e il destinatario di uno stack arrestato. Passando il digest restituito a `--review` si registra tale posizionamento (conferma gli avvii con `stack confirm-start --journal-run <ids...>`). |

Una decisione di posizionamento identifica la destinazione. Verifica lo stato di salute del runtime e i dati dell'applicazione dopo l'avvio. [Ciclo di vita delle release](./releases.md)

## Ciclo di vita delle app {#app-lifecycle}

`omnitron watch` controlla l'osservazione dei sorgenti per una singola applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione, `omnitron watch suspend <app>` per sospenderla mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per le modifiche future.

Questi comandi accettano un argomento `[app]`. Senza specificare un'app, operano su **tutte** le app gestite.

`start`, `stop` e `restart` producono esclusivamente output testuale e rifiutano `--json` e `OMNITRON_OUTPUT=json` prima di avviare un'azione. Usa `omnitron list --json` per ottenere un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------ |
| `omnitron start [app]` | Avvia un'app specificata per nome tramite il daemon in esecuzione. Un avvio su tutta la flotta può anche avviare un daemon fermo. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica un'applicazione supervisionata specificata per nome un child alla volta. Le applicazioni classiche vengono riavviate. Il comando collettivo attuale invoca un riavvio completo. |

Usa un nome completo dell'applicazione, come `omnitron start project/test/api` o `omnitron stop project/test/api`, per limitare la richiesta a un singolo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di avvio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede all'operatore di selezionare il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal progetto e dallo stack corrispondenti. Se un avvio per nome non riesce a raggiungere il daemon, il comando termina con un errore. L'avvio del daemon con `omnitron up` può anche avviare gli stack configurati. Usa `omnitron stop all` per rivolgerti a tutte le applicazioni gestite. Queste operazioni richiedono un daemon reattivo. Conferma sempre lo stato osservato dell'applicazione con `omnitron list --json` dopo un messaggio di daemon non disponibile o una connessione interrotta, invece di ritentare alla cieca. Usa `omnitron down` per uno spegnimento esplicito del daemon.

Uno `stop` per nome controlla il gruppo di processi corrente; **non** rende persistente l'esclusione di un'applicazione in uno stack abilitato. Un successivo avvio dello stack o un ripristino al boot può avviare nuovamente quell'applicazione. Non usare una ricevuta di arresto riuscita come garanzia che una porta o un'identità di carico di lavoro resti disponibile per una sostituzione. `stack stop` registra un'intenzione persistente per l'**intero stack**; non sostituisce l'esclusione di una singola applicazione mentre le sue sorelle rimangono attive. Il [contratto di owner con ambito](./backend-handoff.md#owner-compatibility) fornisce la protezione di livello inferiore, ma il ciclo di vita pubblico per singola applicazione non espone ancora tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una riga per app, poi una per processo della topologia |
| `omnitron status` | Panoramica a livello di daemon (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione dell'ecosistema risolta |
| `omnitron init [--force]` | Scrive uno starter nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma o `--force` esplicito. |
| `omnitron init --existing --check` | Mostra un'anteprima delle dichiarazioni di framework e della configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota di applicazione e stack per la registrazione. |

L'annullamento del prompt di sovrascrittura con Ctrl+C preserva la configurazione esistente e termina con stato `130`. La sostituzione non interattiva richiede `--force`. A partire da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano capacità indipendenti per un nuovo [starter di progetto](./projects.md#choose-a-project). Per i workspace esistenti, segui la [guida alla registrazione](./projects.md#bring-an-existing-project).

**Lettura delle righe figlie di `omnitron list`.** Ogni riga indentata è una voce della topologia di processo dell'app e due delle sue colonne esprimono un'informazione che un singolo numero non può rendere.

Una voce di pool — ovvero una che dichiara `instances > 1` — esegue più processi e la riga stampa uno dei relativi PID, quindi stampa anche il conteggio dei worker attivi: `transform (worker) ×2`. Quando tale conteggio diverge da quanto dichiarato dalla topologia, viene mostrato come `×1/2` in giallo; `doctor` segnala la stessa divergenza come riscontro.

`RST` mostra `-`, non `0`, quando nulla conteggia i riavvii di quella riga. Il supervisore mantiene un conteggio dei riavvii per ciascun child e un pool non è un child del supervisore, quindi per una riga di pool la risposta accurata è che non viene tracciato. `0` farebbe sembrare identici "mai riavviato" e "non conteggiato".

`UPTIME` è l'uptime del processo il cui PID è stampato nella riga — non quello dell'app. Un child riavviato un'ora fa sotto un'app attiva da una settimana mostra un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector con limiti definiti della vista **System** della Console. Un nodo specificato per nome viene interrogato attraverso la mesh autenticata. L'output JSON include il target, i tempi di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per individuare eventuali errori per singolo collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio host troppo avanti. Il JSON contiene comunque tutte le misurazioni riuscite.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, tutte le applicazioni segnalate online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout di trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia dei deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi indipendenti di owner e guardian del backend. Consulta la sezione sulla [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per preparazione, ripristino da crash, ambito di sistema e limiti in caso di guasto dell'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Segue i log in coda. Ometti `[app]` per leggere il log del daemon stesso.

| Opzione | Effetto |
| ------ | ------ |
| `-f, --follow` | Trasmette in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Una severità minima tra `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
| `-g, --grep <pattern>` | Filtra tramite regex sul messaggio |
| `--file` | Legge dai file di log (fallback automatico quando il daemon è offline) |
| `--node <name-or-id>` | Legge i record replicati da un nodo remoto registrato; non ricorre mai ai file locali |

Usa l'handle completo dell'applicazione per la diagnostica in produzione:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` risolve un nome di nodo o un prefisso ID univoco tramite il registro e utilizza lo stesso contratto `OmnitronLogs.streamLogs` della Console. `--node` e `--file` si escludono a vicenda. Ometti `--node` per la macchina locale. L'output JSON registra sorgente e nodo; un risultato vuoto non dimostra che non si sia verificata alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard interattiva da terminale che mostra in tempo reale lo stato per singolo processo, CPU, memoria RSS e conteggio dei riavvii. Premi `q` per uscire; rifiuta `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Report composito dello stato di salute del daemon e dell'applicazione basato sugli indicatori `titan-health`. Ometti `[app]` per il riepilogo completo del daemon; supporta `--json` ed esce con codice diverso da zero quando lo stato complessivo è degradato o non integro.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Istantanea di CPU corrente, memoria, latenza, contatori RPC e conferma dell'archiviazione delle metriche (`storage.status`). Supporta `--json`.

| Opzione | Effetto |
| --- | --- |
| `--local-postgres-waits` | Ispeziona le attese aggregate e i contatori delle tabelle utilizzando il profilo PostgreSQL locale del control-plane |

### `omnitron telemetry reset` {#telemetry-reset}

Gli amministratori possono azzerare separatamente le metriche e i log operativi dalla CLI o dalla Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Gli amministratori possono visualizzare in anteprima la dimensione della cronologia selezionata con `--dry-run` (impostazione predefinita). `--scope` accetta `metrics`, `logs` o `both`. `--review` e `--receipt` richiedono un UUID v4 in minuscolo e non possono essere combinati tra loro né con `--dry-run`; flag `--scope`, `--review` o `--receipt` duplicati e argomenti posizionali in eccesso vengono rifiutati. Un azzeramento elimina in modo permanente tale cronologia per tutte le applicazioni nel database PostgreSQL del controller (`public.metrics_samples` e/o `public.logs`), incluse le copie sincronizzate. Record di audit, ricevute di sincronizzazione, file di log, backup e database remoti rimangono intatti. Voci in coda o nuove voci possono apparire dopo l'azzeramento.

Conferma una sola volta con `--review <uuid>` nella stessa sessione e nello stesso ambito entro due minuti. Gli errori di validazione pre-avvio segnalano `outcome: "not-started"`. Se la risposta di conferma va persa, la CLI esce con stato `1` e restituisce `{ scope, outcome: "unknown", receiptCommand }`; ispeziona `--receipt <uuid>` con lo stesso ambito anziché ripetere l'azzeramento.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata e la disponibilità HTTP/TCP. Un processo attivo o un HTTP 200 non possono prevalere su un controllo applicativo fallito. Senza specificare il nome di un'app, include ogni applicazione locale e l'infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per ottenere lo stesso report strutturato. Sia la modalità leggibile sia la modalità JSON escono con stato 1 quando qualsiasi controllo risulta degradato o non integro; l'output JSON conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Esegue la scansione dei container Docker locali e degli host SSH registrati tramite `OmnitronDiscovery.scanAll` per far emergere processi e container gestiti da Omnitron non ancora tracciati nel registro. Utile quando si adotta una flotta esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in esecuzione. Il nome del processo è obbligatorio; le applicazioni classiche e i processi singleton non possono essere ridimensionati. Il conteggio deve essere un intero positivo sicuro. Un pool fisso accetta valori da 1 fino al valore `maxInstances` configurato (la dimensione dichiarata quando non è configurato alcun massimo). Un pool automatico mantiene come minimo la dimensione iniziale dichiarata e utilizza il massimo configurato, oppure quattro volte la dimensione iniziale se omesso.

Questo modifica l'appartenenza a runtime fino al riavvio. Non riscrive la configurazione dell'applicazione; il riavvio ripristina la dimensione dichiarata e la scalabilità automatica rimane attiva. Il risultato riporta il conteggio osservato del pool selezionato. Per gli agenti, `omnitron --json scale <app> <count> --process <name>` restituisce la richiesta, l'osservazione e `lifetime: "until-restart"`. Se una richiesta inviata va in timeout o il suo esito è sconosciuto, ispeziona quel pool prima di ritentare.

L'owner deve annunciare `processPoolResize@1`. Un owner precedente rifiuta la richiesta senza modificare l'applicazione. Aggiornare solo il backend non aggiunge questa capacità a un owner in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un'unica passata sull'intera installazione, che segnala i problemi insieme alle evidenze che li identificano e al comando per risolverli.

Legge il database direttamente anziché tramite il daemon, perché un daemon il cui schema è andato perduto continua comunque a rispondere perfettamente alle chiamate RPC.

**Cosa esamina.** L'`id` di ogni risultato inizia con l'area da cui proviene, quindi questa tabella corrisponde esattamente all'elenco utilizzato dall'output:

| Area | Cosa controlla |
| ---- | -------------- |
| `daemon` | Se risponde, quanto velocemente, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | Le app gestite e i rispettivi sottoprocessi, nonché le porte dichiarate rispetto alle porte su cui rispondono |
| `disk` | Spazio libero sul filesystem dell'istanza e stato di salute di Linux RAID o NVMe. [Ispezionare un avviso di archiviazione](./diagnostics.md#host-storage-health). |
| `infra` | Container dell'infrastruttura, il loro stato di salute, le porte pubblicate e i container scollegati dallo stack |
| `db` | Raggiungibilità, tabelle necessarie al daemon, migrazioni in sospeso e dimensioni/rigonfiamento delle tabelle su `public.logs` e `public.metrics_samples` (inclusa l'età della riga più vecchia e le indicazioni per eseguire un'anteprima con `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sorgenti più recenti del relativo output di build, sorgenti mai compilati e un daemon più vecchio della build che sta eseguendo |
| `webapp` | Se la console viene servita correttamente e se il relativo proxy raggiunge il daemon |
| `logs` | Un singolo messaggio che domina gli errori della giornata; ripetizioni dominanti pur senza un singolo messaggio predominante; righe archiviate due volte; un'operazione ritentata senza limite |
| `alerts` | Regole di avviso abilitate la cui espressione non può mai attivarsi |
| `metrics` | Se stanno arrivando rilevazioni di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file anziché dal daemon |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il daemon è raggiungibile dall'esterno di questo host |
| `doctor` | Un controllo fallito per cause proprie, in modo che nessuna lacuna passi inosservata |

| Opzione | Effetto |
| ------- | ------- |
| `--json` | Output leggibile dalle macchine (vedi sotto) |

Il codice di uscita è `1` quando almeno un risultato ha gravità `error`, risultando così adatto come gate CI.

**Cosa significa "nessun problema rilevato".** Un controllo che non può essere eseguito viene segnalato separatamente rispetto a uno eseguito che non ha rilevato nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca cinque controlli e un daemon che non risponde ne blocca sette. Senza quella sezione, una lacuna silenziosa e un risultato pulito produrrebbero lo stesso output, indirizzando l'operatore in direzioni opposte.

Con `--json` la stessa distinzione è rappresentata da due campi:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` indica "non è stato trovato nulla"; `complete` indica "tutto è stato esaminato". Un gate che legge soltanto `ok` non è in grado di distinguere un'installazione sana da una non esaminata.

I risultati riportano un `id` stabile — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` e così via. Una voce `skipped` indica l'id con cui il controllo avrebbe segnalato il risultato, oppure `prefix.*` nel caso in cui un controllo ne segnali diversi.

Conviene conoscere `project.config-unloadable` prima di averne bisogno: il daemon rifiuta di avviarsi con una configurazione che non riesce a caricare, anziché avviarsi senza app, quindi questo risultato corrisponde a ciò che avrebbe segnalato un `omnitron up` fallito nella directory di quel progetto. Il controllo legge i file direttamente anziché interrogare il daemon, perché un daemon che mantiene in memoria una configurazione caricata ore prima non può sapere se il file è stato modificato nel frattempo.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app — servizi esposti, ripartizione della memoria, richieste in sospeso.

| Opzione | Effetto |
| ------- | ------- |
| `--graph` | Mostra il grafo delle dipendenze DI dal vivo anziché memoria e servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un singolo token e alla relativa chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinita `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono interpretati come JSON quando hanno l'aspetto di JSON, altrimenti come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'applicazione (dopo l'unione degli override di progetto, stack e per singola app), con i valori segreti oscurati per impostazione predefinita. Supporta `--json`.

| Opzione | Effetto |
| ------- | ------- |
| `--reveal` | Mostra i valori segreti in chiaro (solo `admin`; invoca `OmnitronDaemon.revealEnv` e registra una voce nell'audit trail) |

## Daemon remoti {#remote-daemons}

Utilizza gli stessi [controlli su ruoli e processi](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Rimuove la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias>` | Ispeziona i ruoli in esecuzione, le osservazioni dell'owner e i processi applicativi |

## Operazioni sulla flotta {#fleet-operations}

Aggrega i dati tra tutti i nodi remoti (e il daemon locale).

| Comando | Effetto |
| ------- | ------- |
| `omnitron fleet status` | Stato dell'intera flotta |
| `omnitron fleet health` | Stato di salute dell'intera flotta |
| `omnitron fleet metrics` | Metriche aggregate dell'intera flotta |

Per un sistema Linux registrato, segui [distribuzione e transizione](./cluster.md#linux-system-delivery).
Per gli asset delle applicazioni, consulta [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------- |
| `omnitron cluster status` | Autorità confermata, motivazione, freschezza del lease, epoca e operazioni delimitate per destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente in qualità di amministratore |

Le operazioni sul cluster richiedono `cluster.enabled: true` nella configurazione del daemon.

## Segreti (crittografati a riposo) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------- |
| `omnitron secret set <key>` | Memorizza un segreto tramite input nascosto da terminale o stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decifrato |
| `omnitron secret list` | Elenca tutte le chiavi (con i valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |

Il daemon memorizza una busta crittografata nel proprio archivio di stato SQLite; il precedente file `~/.omnitron/secrets.enc` funge da sorgente di migrazione legacy. Un daemon in esecuzione detiene la titolarità delle scritture nel vault. Una scrittura RPC rifiutata non ripiega mai sulla modifica diretta dei relativi file.

Ometti il valore per inserirlo senza eco nel terminale, oppure forniscilo da una sorgente sicura su stdin. L'input è limitato a 64 KiB; viene rimosso un eventuale LF o CRLF finale. Gli input vuoti e le sorgenti posizionali/`--stdin` in conflitto vengono rifiutati. I valori posizionali restano compatibili, ma emettono un avviso perché la cronologia della shell e gli argomenti dei processi possono esporli. `secret get` stampa intenzionalmente il valore; usalo solo quando tale output è voluto.

Mantieni i riferimenti nella configurazione del progetto, ad esempio `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano quale applicazione riceve il valore. Non inserire credenziali nei file sorgente, nei bundle frontend o negli argomenti dei comandi. La crittografia a riposo non elimina la necessità di proteggere la passphrase del vault, i backup dello stato e l'account dell'host.

Il deployment remoto invia la configurazione risolta e l'ambiente di migrazione attraverso il canale stdin SSH di Xec, anziché incorporare le credenziali negli argomenti dei comandi. Il lease di deployment esistente continua a delimitare tali operazioni. La configurazione del nodo viene materializzata in file privati (0600) affinché le applicazioni possano riavviarsi indipendentemente dal controller; un amministratore di quell'host può comunque leggerla. L'output delle migrazioni utilizza il redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare i valori segreti. Le migrazioni fallite o interrotte non vengono ritentate automaticamente: ispeziona il relativo registro prima di decidere se eseguirle di nuovo.

## Deployment {#deployment}

### Deployment del progetto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` esegue una pipeline di deployment a singolo passaggio registrata (verificata rispetto a `OMNITRON_DEPLOYMENT_TARGET` — vedi [Verificare una ricevuta di deployment](./releases.md#deployment-target)) oppure una sostituzione nativa di release immutabile sottoposta a revisione:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Puoi anche distribuire o effettuare il rollback di una release compilata direttamente tramite `omnitron stack start <project> <stack> --release <id>`. Il ritorno a una release precedente utilizza lo stesso flusso di lavoro con revisione specificando l'ID precedente. Per uno stack locale, consulta [Fissare uno stack locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` sono comandi mantenuti come rifiuti espliciti: terminano con codice diverso da zero senza modificare le applicazioni, perché il loro precedente percorso per singola app non poteva né installare una versione richiesta né ripristinare un artefatto precedente. Anche le corrispondenti mutazioni RPC vengono rifiutate prima di apportare modifiche al database o ai processi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefatto applicativo senza distribuirlo né avviarlo. Per compilare una release completa di commit sorgente, manifest e gate, utilizza `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per ogni container Tor su questa macchina, oppure restringe la ricerca a un singolo `[project]` e `[stack]`. Supporta l'opzione globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruttura {#infrastructure}

Gestisce i container dell'infrastruttura (Postgres / Redis / MinIO / personalizzati) predisposti secondo `omnitronConfig.infrastructure` di ciascuna app.

| Comando | Effetto |
| ------- | ------- |
| `omnitron infra up` | Predispone e avvia tutti i servizi infrastrutturali |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente preservandone i volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host oppure risolve uno stack registrato e ne mostra i container locali o le osservazioni remote per nodo. [Leggere l'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log di uno o di tutti i servizi infrastrutturali |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale oppure esegue una query SQL una tantum. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale oppure esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, esamina (`--dry-run`), esegue (`--review` + `--request-id` dopo aver arrestato le app con `--keep-infrastructure`) o ispeziona (`--status`) le migrazioni tramite il proprietario registrato dello stack (`OmnitronProject`). Senza `--stack` in un ecosistema standalone, esegue gli script `pnpm run migrate` del workspace in ordine di dipendenza. Vedi [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container di proprietà utilizzando i volumi esistenti. |

Le mutazioni dirette dell'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack con nome, utilizza il ciclo di vita del progetto e dello stack per predisporre o rimuovere i container. Un nodo registrato richiede l'ammissione tramite il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la titolarità e utilizzano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Convalida offline una definizione JSON e il relativo grafo delle dipendenze |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline show <id>` | Ispeziona una definizione e la relativa revisione corrente |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON oppure ne sostituisce la revisione esaminata senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Rende persistente una richiesta esaminata stabile senza eseguirla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Acquisisce e avvia una sola volta una richiesta preparata |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Riprende un checkpoint esaminato senza rieseguire il lavoro completato |
| `omnitron pipeline reconcile <runId>` | Ispeziona le ricevute di avvio remote senza inviare nuovo lavoro |
| `omnitron pipeline run <id> [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Ispeziona i passaggi, i tentativi, lo stato, l'output conservato e la verifica facoltativa della ricevuta shell |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende l'esecuzione di propria competenza |

Tutti i metodi RPC delle pipeline richiedono `admin`. I parametri sono dati, non sostituzioni di sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero dal comando di stato. Consulta [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------ |
| `omnitron backup create [database]` | Esegue il backup di un database oppure, senza argomenti, di tutti i database degli stack di cui è stato eseguito il provisioning localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto corrente degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Esamina i database degli stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del demone su questo host |
| `omnitron backup list` | Elenca i backup con il rispettivo ID, stack, destinazione e bucket |
| `omnitron backup restore <id>` | Ripristina verso l'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un database, tutti i database (`all`) oppure un passaggio `full` |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, il loro ultimo esito e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per escludere un database locale da un passaggio ricorrente `all` o `full`, configura
un'[esclusione pianificata del database](./configuration.md#scheduled-database-exclusions)
sul demone che ne possiede la pianificazione. `omnitron backup schedules` identifica
i database disponibili solo per il backup manuale. Il relativo output JSON include i valori
`scheduledDatabaseExclusions` caricati e il campo `excludedDatabases` di ciascun passaggio.
Un comando manuale `omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Usa il progetto e lo stack espliciti per i backup delle risorse. L'infrastruttura mantenuta
mentre i writer applicativi sono arrestati rimane indirizzabile. Il demone verifica
la proprietà del container e utilizza il suo ID immutabile. L'indice dell'archivio registra il
progetto, lo stack e il bucket; un ripristino rifiuta un'origine non disponibile anziché
scegliere un altro stack. Gli archivi legacy privi di metadati di origine richiedono esattamente
una destinazione locale idonea. Gli archivi di oggetti legacy fanno riferimento al bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

La creazione e il ripristino richiedono un amministratore. I client CLI e Console condividono il
contratto Netron `OmnitronBackups`; `createArtifactBackup` accetta
`{ project, stack, kind: 'storage-objects', bucket }` oppure
`{ project, stack, kind: 'tor-keys' }`.

Un passaggio `full` segnala ogni destinazione in modo indipendente, inclusi gli inventari
dei bucket non dichiarati e gli errori. Copre le risorse di cui è stato eseguito il provisioning sul demone ricevente;
non contatta automaticamente i demoni remoti. L'inventario dei bucket MinIO proviene
dai `buckets` dichiarati dallo stack. L'acquisizione esplicita degli artefatti può specificare un altro
bucket sullo stesso servizio di cui è stato eseguito il provisioning.

I contenuti degli oggetti fluiscono attraverso la pipeline di backup condivisa con concorrenza limitata.
Ciascuna operazione possiede una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi dell'host. Uno snapshot viene pubblicato solo dopo il trasferimento e la convalida
dell'archivio. Modifiche all'inventario durante la copia, nomi di oggetti non supportati e nomi
che entrano in collisione su un filesystem portabile causano un errore esplicito.

Questi archivi di oggetti conservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Un passaggio `full` non è uno snapshot atomico tra servizi diversi.
Metti in quiescenza i writer quando è richiesta la coerenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare i writer.

I dump dei database utilizzano un file di staging privato e una singola scadenza per il processo locale,
la compressione, le scritture su file e la pubblicazione. Il budget predefinito per il trasferimento del database è
di 30 minuti per dump o ripristino. Configuralo su ciascun demone, come descritto in
[criteri di backup del database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory contenitrice vengono sincronizzati prima che venga confermata una pubblicazione riuscita. Se non è possibile confermare la pubblicazione
o l'indicizzazione, viene conservata una destinazione completa e l'errore
indica il nome del file e l'incertezza. Ispeziona quel percorso e l'indice dei backup prima
di ripetere l'operazione.

I record storici `.meta.json` vengono rimossi solo dopo che l'indice SQLite conferma in modo durevole
la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o
una rimozione del file non riuscita mantiene la sorgente per un nuovo tentativo successivo. Questo protegge l'indice;
non verifica che un archivio possa ripristinare i dati della propria applicazione.

Le richieste non riuscite, l'acquisizione parziale e un passaggio di acquisizione vuoto restituiscono un codice di uscita CLI
diverso da zero. Le modifiche a ripristini e pianificazioni richiedono una conferma positiva.
I comandi di lettura distinguono i dati diagnostici mancanti da un indice vuoto e mostrano comunque
gli stack non coperti quando non esistono backup o pianificazioni. Un passaggio pianificato precedentemente fallito
rimane come avviso in una query di stato altrimenti riuscita.

`omnitron backup schedules` segnala il budget effettivo di trasferimento del database accanto
alle pianificazioni e ai relativi ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto costituisce un'operazione non riuscita, mai un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file di avvio personali di `psql` e si interrompono al primo errore SQL.
Né un errore SQL né un timeout eseguono il rollback delle istruzioni già applicate alla
destinazione: il ripristino non è un'unica transazione. Mantieni i writer arrestati e
ispeziona la destinazione prima di decidere se eseguire nuovamente il ripristino o recuperare
in altro modo.

L'uscita di un client Docker locale non dimostra che il comando all'interno del container
sia terminato. La pipeline segnala una pulizia irrisolta anziché dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo demone;
i trasferimenti S3 e gli archivi Tor hanno limiti separati. Non sono implementati override per singolo database né
la terminazione verificata delle esecuzioni all'interno del container.

### Ispezionare e riconciliare un'operazione {#backup-operation-recovery}

**Disponibile da Omnitron 0.4.13.** Questi comandi espongono il contratto delle operazioni
`OmnitronBackups` esistente. Utilizzano le stesse ricevute del controller;
non esiste un registro separato dei job della CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` elenca i tentativi di backup e ripristino non completati. Con un UUID completo
legge quel tentativo, inclusa la sua cronologia terminale. L'ispezione è di sola lettura.
L'annullamento e la riconciliazione richiedono un amministratore e la revisione esatta
che è stata ispezionata. Una revisione obsoleta fallisce senza recuperarne una più recente e
ripetere l'azione.

`reconcile` osserva la stessa esecuzione; non ripete mai un dump o un ripristino.
`cancel` chiede al proprietario di arrestare quel tentativo e ne attende la conferma entro il limite previsto.
Una riconciliazione riuscita può restituire un backup **non riuscito** (**failed**): ciò significa che ne è stata confermata
l'esecuzione arrestata, non che sia stato creato un archivio. Un esito non completato o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta completa
nell'errore JSON. Un tentativo non esaminato mantiene la propria acquisizione della risorsa. Nessuno dei due comandi promuove
un archivio incompleto né inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggi il suo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` indica che la scadenza è
trascorsa e l'esecuzione richiede ancora riconciliazione. L'UUID dell'operazione collega la
ricevuta alla diagnostica del demone con la fase di trasferimento e la dimensione in byte
dell'archivio. Nelle build precedenti, consulta il passaggio pianificato corrispondente o l'errore del demone
quando una ricevuta segnala solo `BACKUP_FAILED`.

### Esaminare un backup sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può usare `omnitron backup acknowledge`
per consentire un nuovo backup senza affermare che il precedente sia riuscito, fallito o arrestato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, il motivo, il timestamp e la revisione esaminata
nella ricevuta originale. Il suo stato rimane `unknown`; non vi è alcuna
prova di completamento né alcun archivio certificato. Gli archivi esistenti e i file di staging irrisolti
rimangono intatti. Il vecchio ID operazione non può essere eseguito nuovamente. Un **nuovo** ID backup può
acquisire il database, mentre il ripristino e altri effetti su tale risorsa rimangono bloccati
finché la riconciliazione nativa non conferma che la vecchia esecuzione è terminata o assente.
Il controller rifiuta l'esame finché detiene ancora il tentativo o sta preparando un
passaggio di consegna del runtime. `backup operations` continua a mostrare i tentativi sconosciuti esaminati.

Un codice di uscita pari a zero conferma soltanto che l'esame è stato registrato. Dopo una risposta interrotta,
ispeziona la ricevuta originale anziché ripetere la decisione con una
revisione più recente. L'annullamento e la riconciliazione mantengono i propri controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` utilizza lo stesso journal delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita, un
arresto pulito del proprietario registrato con relativa evidenza del processo nativo e un runtime selezionato
che supporti l'esame del backup. Il comando **non** arresta i servizi autonomamente. Prepara
la finestra di manutenzione e il rollback prima di seguire questo percorso; il normale comando online
non richiede alcun arresto su un controller compatibile.

Una volta registrato un esame, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non sia in grado di preservarne la cronologia e la restrizione di ripristino.
Il rollback deve mantenere un backend compatibile, anche se le release applicative o il
proprietario dell'esecuzione tornano alle versioni precedenti. Si tratta di una decisione di ammissione,
non di una riparazione della ricevuta di esecuzione mancante.

Le pianificazioni persistono attraverso i riavvii del demone; non vengono eseguite mentre il demone è inattivo.
L'acquisizione attiva, il ripristino e la conservazione pianificata bloccano il passaggio di consegna del backend. La preparazione
sospende l'ammissione delle pianificazioni e un passaggio di consegna interrotto riattiva le pianificazioni persistenti.

Omnitron 0.4.9 isola inoltre le operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione dell'archivio è asincrona, pertanto l'eliminazione di file di grandi dimensioni non blocca
le RPC né gli heartbeat. Il ripristino e l'eliminazione di un archivio sono serializzati; gli archivi indipendenti
rimangono indipendenti. Un'eliminazione viene confermata solo dopo che i relativi file e
la voce nell'indice sono stati rimossi. In caso di errore, ispeziona l'ID segnalato prima di riprovare:
i file potrebbero essere già assenti mentre l'indice conserva una pulizia non completata.
L'operazione di elenco non completa mai implicitamente tale eliminazione.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Scala un deployment |

## Nodi (macchine dell'infrastruttura) {#nodes-infrastructure-machines}

Registra macchine fisiche o virtuali per operazioni sulla flotta e deploy remoti. A differenza di `remote daemons`, i nodi sono destinazioni SSH su cui può essere in esecuzione o meno un demone.

| Comando | Effetto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodi registrati e ultima connettività osservata. `--json` restituisce gli ID completi in `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (vedi i flag di seguito) |
| `omnitron node update <id> ...` | Aggiorna un nodo |
| `omnitron node remove <id>` (alias `rm`) | Rimuove un nodo |
| `omnitron node check [id]` | Verifica della connettività (tutti i nodi se omesso) |
| `omnitron node ssh-keys` | Elenca le chiavi SSH disponibili in `~/.ssh/` |
| `omnitron node reconcile <node>` | Ispeziona le metriche storiche non verificate; solo amministratori |
| `omnitron node alert-drill <node> [--reconnect]` | Accoda e verifica un [incidente di test contrassegnato](./observability.md#alert-drill) da un worker registrato. Richiede un amministratore. |

Usa `omnitron --json node list` per l'automazione della flotta. Ogni nodo include il proprio ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato `null` indica che il controller non ha ancora alcuna osservazione. Lo stesso comando funziona anche con controller meno recenti.

Gli strumenti browser e CLI che interpretano i risultati grezzi del controllo dei nodi possono importare `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e i tipi `OmnitronCheck` / `OmnitronFinding` da `@omnitron-dev/omnitron/node-check`. Ogni osservazione viene classificata in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`, in modo che i timeout SSH o gli output malformati non vengano mai interpretati erroneamente come `not-installed` o `not-running`.

Per l'autenticazione tramite chiave SSH, il registro dei nodi conserva un riferimento a file oppure una chiave privata cifrata. La lettura o la modifica di un nodo mostra **Keep stored key** per una chiave inline. La modifica di host, porta o account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault durante l'avvio. Se il vault non è disponibile, la credenziale originale viene conservata per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è in sola lettura a meno che non venga fornito `--restore`. Confronta i campioni sorgente conservati con PostgreSQL utilizzando timestamp originale, valore ed etichette normalizzate. I campioni corrispondenti vengono riutilizzati; i campioni mancanti vengono ripristinati tramite la transazione di archiviazione durevole di Titan. La sorgente accetta la prova solo dopo tale commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha come valore predefinito `1` e accetta `1..2000`; una pagina contiene al massimo 256 voci e 2 MiB. L'output JSON include i conteggi, le righe sorgente non risolte e un oggetto `continuation`. Riprendi i relativi campi `after`, `through` ed `epoch` utilizzando `--after`, `--through` ed `--epoch`. Dopo una conferma non riuscita, riprova con lo stesso cursore. Ripetere una riparazione già completata non genera nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo meno recente senza voci non verificate risponde come un'operazione nulla (no-op). Per un nodo meno recente con lacune, prepara un aggiornamento compatibile o un worker di manutenzione verificato; il comando non esegue silenziosamente codice via SSH. Consulta [riconciliazione storica](./cluster.md#reconcile-historical-metric-receipts).

### Flag di `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obbligatorio | Predefinito |
| ---- | -------- | ------- |
| `--name <name>` | sì | — |
| `--host <host>` | sì | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt nascosto da terminale, oppure lettura da pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, un terminale interattivo mostra un prompt mascherato: **Invio** invia la password o la passphrase della chiave e **Ctrl+C** annulla senza modificare il nodo. Una pipe viene letta fino a EOF; un singolo carattere LF/CRLF finale viene rimosso, mentre gli spazi vengono preservati. L'input è limitato a 64 KiB. I segreti non vengono mai passati come argomenti della riga di comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Con `node update`, il segreto appartiene al metodo di autenticazione registrato del nodo, a meno che `--ssh-auth` non lo modifichi esplicitamente. Pertanto, un nodo esistente autenticato tramite chiave riceve una passphrase della chiave senza dover ripetere `--ssh-auth key`.

## Webapp (UI della console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------ |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia la Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container di proprietà di questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre la Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 fornisce un unico ciclo di vita della Console per CLI e demone. L'avvio utilizza il socket di amministrazione locale del demone attivo insieme alle porte configurate e alla policy di pubblicazione. Lo stato e l'arresto ispezionano Docker in modo indipendente, quindi un backend in errore non impedisce l'arresto della relativa Console. Un aggiornamento del runtime verificato e attivo riserva le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale. Queste operazioni locali sul ciclo di vita utilizzano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano il flag globale `--json`. L'output della build include `distPath` e `durationMs`; l'output del sottoprocesso del builder viene catturato. `start` riporta i valori osservati `running`, `healthy`, `port`, `url` e `autoStart`; `stop` riporta `stopped` e `autoStart`. Un valore `null` per `autoStart` indica che non esisteva alcuna configurazione del demone salvata da aggiornare. `open` attende l'avvio del browser di sistema e riporta `browserOpened` e se ha avviato prima la Console.

Gli errori del ciclo di vita distinguono tra `outcome: "not-started"` (ad esempio, il demone è assente), `"unknown"` (l'operazione sul container è fallita e potrebbe aver apportato modifiche parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo, come l'apertura del browser di sistema, non è riuscito). Un esito `applied` non comporta un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Knowledge base (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------ |
| `omnitron kb mcp` | Avvia il server MCP stdio per assistenti AI |
| `omnitron kb index [--full] [--watch]` | Reindicizza la knowledge base |
| `omnitron kb status` | Stato di integrità e statistiche dell'indice della KB |
| `omnitron kb query <question>` | Testa una query sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ---- | ------- |
| `0`  | Operazione riuscita |
| `1`  | Errore generico (errore RPC, errore di configurazione, gate fallito o blocco) |
| `2`  | Demone non raggiungibile, `JSON_OUTPUT_UNSUPPORTED`, mancata corrispondenza del checksum in `migrate verify`, oppure evidenza incompleta di `stack diagnose` / `release status` |
| `3`  | Autorizzazione non riuscita |
| `130` | Interrotto da `Ctrl+C` (`SIGINT`) |

In combinazione con l'output `--json`, ciò è sufficiente per pilotare qualsiasi pipeline CI o di agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — invia l'output in pipe a jq per qualsiasi controllo automatizzabile via script.
- **`omnitron logs my-app -f --grep error`** — restringe il follow su un pattern frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la stringa JSON racchiusa tra apici per l'argomento.
- **`omnitron status` prima di `up`** — verificare cosa è già in esecuzione evita avvii doppi accidentali.
- **`omnitron --json`** nei flussi di lavoro degli agenti — non analizzare mai l'output formattato; non è stabile.

## Release {#releases}

`omnitron release` compila e verifica gli artefatti a partire dai commit di progetto e runtime. Consulta [Release e verifica](./releases.md) per i comandi di build, attestazione, trasferimento su artifact-store e conservazione.

Usa `omnitron release status <project>` per vedere gli stati attuali degli stack, la raggiungibilità dei nodi e i conteggi delle applicazioni accanto agli ultimi deploy registrati. `--json` trasporta le stesse evidenze. L'uscita con codice `2` segnala una risposta incompleta, inclusa un'identità della release corrente non riportata; non deve essere interpretata come "nessun deploy attivo". `release list` e `show` descrivono gli artefatti del controller e la cronologia di audit, non garantiscono che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita in sola lettura degli archivi conservati, del bootstrap e della build del framework segnalata per ciascuno stack. Non riavvia le applicazioni né modifica le relative evidenze di avvio. Lo SHA-256 e il conteggio dei byte dell'archivio identificano ogni release del catalogo corrispondente; modifiche, corrispondenze ambigue e backend dei nodi non disponibili restano visibili. Il JSON mantiene questi risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit. Un bootstrap corrispondente costituisce una verifica parziale, non la prova di tutto il codice installato o caricato. L'operazione è disponibile per i viewer ed è vincolata da limiti su nodi, archivi e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni principali |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento di gestione account del progetto su uno stack remoto. `--username` crea un account e salva nel vault la password generata; `--show` e `--census` consentono di ispezionarlo. `--remove` richiede l'ID dell'account. Il progetto fornisce il proprio modello di ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Legge per impostazione predefinita il lock di manutenzione del gateway. `on --minutes 15` imposta un lock a tempo limitato; `off` lo rilascia. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione specificata su un daemon remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Importazioni identiche riutilizzano la voce immutabile nel catalogo. |
| `omnitron fleet rollout builds` | Elenca commit del catalogo, architetture, versioni di Node e digest. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build del catalogo corrispondenti. `--apply` invia il piano dopo che ogni nodo è stato qualificato. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento gestito del backend revisionato nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato e il risultato di ciascun server. Usa `--wait` per seguirne l'avanzamento. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica un risultato incerto rispetto alle evidenze correnti del nodo (usa `--superseded-by` quando si riconcilia rispetto a un commit sigillato più recente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mantiene pool di asset statici immutabili tra le release su un nodo remoto o localmente (`--local`). Consulta [Pool di asset statici immutabili](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flusso di lavoro locale del custodian su socket Unix per l'approvazione bilaterale Ed25519 + X25519 dei binding di infrastruttura legacy. Consulta [Binding di infrastruttura conservati](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Ispeziona le CLI dei provider di Agent Studio installate localmente e la disponibilità degli adapter. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Collega un adapter di abbonamento locale a uno spazio di lavoro di progetto o a una planning room. Consulta [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla il numero di versioni conservate. Un albero di lavoro con modifiche non committate richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un segreto nel vault senza stamparne il valore. `--bytes` accetta valori tra 16 e 1024, predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una coppia di password RPC e valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi dell'host remoto senza modificarli. Selettori opzionali ripetibili: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche al control plane, dalla più recente. Filtra con `--action`, `--resource`, `--actor` e `--before`. Continua una pagina con `--before-id <entry-id>`; non combinare le due opzioni di cursore. `--limit` accetta valori tra 1 e 500, predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` mostra in anteprima la rimozione in transazioni annullate (rollback)
e `--leftovers apply` richiede la rimozione con commit effettivo. Ispeziona il censimento e
la policy del progetto prima di applicare la pulizia.

Le ricevute dei piani della flotta espongono le `backupOperations` di ciascun target. La CLI e la Console
mostrano i relativi ID, revisioni e risorse prima di applicare il piano. Gli archivi completati
rimangono disponibili. Un tentativo terminato non richiede alcun annullamento; tentativi attivi nuovi o modificati
richiedono una nuova revisione. Il rollback automatico non dispone dell'autorizzazione
per annullare backup avviati dopo la pianificazione.

## Ripristino della flotta e ingress dell'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare
l'attivazione di un bundle a partire dalla relativa ricevuta. Usa la ricevuta prodotta dall'operazione
pertinente; il ripristino non è una nuova release né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host in modo indipendente dagli stack
applicativi. Le operazioni guidate da manifest utilizzano `expectedGeneration` per controlli compare-and-swap,
in modo che un piano obsoleto non possa sovrascrivere uno stato del proprietario più recente:

- `omnitron --json infra ingress configure <host.json>` — configurazione iniziale immutabile del proxy dell'host
- `omnitron --json infra ingress status` — legge le generazioni configurate e osservate, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verifica di ammissione in sola lettura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging immutabile + `nginx -t` reale (`nativeConfigValidated: true`, restituisce `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — pubblicazione atomica tramite symlink + conferma di loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale)
- `omnitron --json infra ingress remove <manifest.json>` — rimuove un proprietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — esegue il rollback di un proprietario utilizzando `fromGeneration`, `expectedGeneration` ed `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — esegue il rollback di un passaggio di consegne legacy iniziale sequence-1 dell'origin prima che si unisca un altro tenant
- `omnitron --json infra ingress recover` — riconcilia una pubblicazione o un journal di takeover interrotto

Consulta [Ingress pubblico gestito dall'host](./infrastructure.md#host-owned-public-ingress) per gli schemi dei manifest e i prerequisiti di takeover.

Per una finestra di manutenzione controllata, mantieni i domini, TLS e
le porte riservate del proprietario e usa `[{ "path": "/", "deny": 503 }]` per le location di ciascuna rotta.
Convalida e applica prima di modificare i relativi servizi o mount statici. HTTPS restituisce
`503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie
rotte. Conserva la generazione precedente e la revisione del proprietario in manutenzione per
`infra ingress restore`. Apri il traffico solo dopo che i controlli di readiness privati hanno esito positivo.
Il ripristino dell'ingress modifica il routing, non i processi o i dati dell'applicazione. La manutenzione
persiste tra i riavvii del daemon fino a una pubblicazione o un ripristino esplicito.

## Accesso alla Console e SSH interattivo {#console-access-and-interactive-ssh}

`omnitron access` e `omnitron terminal` utilizzano gli stessi servizi e le stesse policy della Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Consulta [Accesso alla Console](./access.md) per l'inserimento della password, la paginazione degli account e le modifiche atomiche dei ruoli. Consulta [Spazio di lavoro SSH](./terminal.md) per i pin host verificati in modo indipendente, la proprietà delle sessioni e la disconnessione con `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma l'iscrizione revisionata sull'host di commissioning offline. Fornisci `--key-file` e `--output` per scrivere l'iscrizione pubblica firmata. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal daemon in esecuzione |
| `omnitron access users` | Elenco sicuro degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account con una password letta da un prompt nascosto o da stdin |
| `omnitron access role` | Cambio di ruolo compare-and-swap e revoca delle sessioni |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o considera esplicitamente attendibile il fingerprint di un host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di propria proprietà |

## Spazio di lavoro file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit della Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate utilizzano un `--version` osservato. Per una directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` seleziona esplicitamente un file archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` sonda la coppia di nodi. Consulta [Spazio di lavoro file](./files.md) per flag, esempi, proprietà, limiti e ripristino.

Il JSON di arresto/stato dello stack include un campo durevole `stopOperation` con conferma per singolo nodo.
Una risposta persa non è confermata e la CLI termina con errore finché ogni nodo richiesto
non conferma l'arresto. Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per i tentativi, i binding di allocazione esistenti e i prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Daemon](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento ai servizi](./services-reference.md) — la superficie RPC a cui si rivolge ogni
  comando CLI
- [Console](./console.md) — l'equivalente GUI
