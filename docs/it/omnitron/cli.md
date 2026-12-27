---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Cerca i comandi per attività, verifica cosa autorizza una revisione e trova la guida operatore corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è il singolo binario eseguibile. I comandi di gestione utilizzano Netron RPC
tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e migrazione
vengono eseguiti nel processo CLI; le migrazioni delle applicazioni possono essere eseguite senza un
demone attivo.

Usa `omnitron <group> <command> --help` per verificare le opzioni disponibili nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice delle API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

## Verifica un nodo in esecuzione {#check-a-running-node}

Inizia con i controlli di sola lettura. Sostituisci `edge` con un nome presente nell'elenco.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Cosa vuoi sapere | Dove guardare |
| --- | --- |
| Quale codice ha inviato la richiesta? | La versione della CLI appartiene alla macchina che esegue il comando, anche per una richiesta remota. |
| L'intero nodo è stato aggiornato? | Confronta il pacchetto e il commit Git in ogni riga di backend, owner e guardian. Un passaggio di consegne del backend può lasciare gli altri ruoli su una build precedente. |
| L'osservazione è aggiornata? | Controlla **Owner RPC**, l'età dell'osservazione e l'epoca dell'owner prima di interpretare lo stato del processo. |
| Perché un'app in esecuzione non ha un PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe indentate dei processi per verificarne nomi, stati e PID. Un trattino indica che non è stato fornito alcun PID per quella riga. |
| L'app è pronta a servire le richieste? | Usa `omnitron stack status <project> <stack>` per la conferma dello stato di salute e del rilascio. Un processo online potrebbe comunque essere in attesa di una dipendenza. |

I peer più vecchi potrebbero omettere la versione o i processi figli. Considera `not reported` come evidenza mancante. Per l'automazione, esegui `omnitron --json remote status edge` e ispeziona i ruoli e le generazioni applicative restituite.

## Ispeziona uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi ottenuti da `omnitron stack list`. Questo
strumento genera solo comandi di sola lettura. I nomi rimangono nel tuo browser.
Esegui personalmente il comando risultante sul controller desiderato.

<StackInspection hydrate="visible" locale="it" />

Ad esempio, inizia con uno snapshot, poi attendi due osservazioni sane
degli stessi processi. Sostituisci `reports` e `dev` con il tuo progetto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Perché attendere due volte?** Un processo sostitutivo può andare online tra un'osservazione e l'altra.
La CLI verifica la generazione, il PID e il conteggio dei riavvii di ciascun processo, insieme
alle evidenze di rilascio, avvio e infrastruttura. Un cambio di identità
avvia una nuova coppia di osservazioni. Un timeout lascia lo stack invariato.

Se manca un prerequisito, [ispeziona le modifiche pianificate](#stack-management)
prima di decidere di avviare. Per un trasferimento remoto, confronta l'operazione
con il [registro di distribuzione](#trace-a-deployment). Puoi anche
[verificare lo stesso ambito in Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Variabile d'ambiente           | Effetto                                                |
| ---------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`        | JSON leggibile da macchina; disabilita spinner e stili |
| `--version`                              | Stampa la versione della CLI                           |
| `--help`                                 | Aiuto per il singolo comando                           |

I comandi che supportano `--json` restituiscono un risultato `{ "ok": true, "data": ... }`
su stdout; gli errori usano `{ "ok": false, "error": ... }` su stderr. L'output
machine-readable è un contratto esplicito dell'azione. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono
l'operazione per poi segnalare l'errore sull'output. Questo vale anche per
`OMNITRON_OUTPUT=json`, i comandi annidati e gli alias.

Un comando JSON dichiarato che termina senza risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. La sua operazione potrebbe essersi
completata: verifica lo stato prima di riprovare. I comandi finiti validano il proprio output
e svuotano stdout e stderr prima di uscire, così che le esportazioni di log voluminose restino complete
quando indirizzate in pipe verso un altro processo. Controlla sia il risultato JSON sia lo stato di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ----- | ------- |
| **Ciclo di vita del demone** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Build del controller** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Ammissione del rilascio** | `stack check-release <project> <stack> <id>` |
| **SDK di sviluppo** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Progetto** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Ciclo di vita dell'app** | `start`, `stop`, `restart`, `reload` |
| **Informazioni** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitoraggio** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Scaling** | `scale` |
| **Diagnostica** | `doctor`, `inspect`, `exec`, `env` |
| **Schema del database** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoti** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flotta** | `fleet status`, `fleet health`, `fleet metrics`, [consegna di sistema Linux](./cluster.md#linux-system-delivery), [staging del gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segreti** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Distribuzione** | `deploy app`, `deploy build`, `rollback` |
| **Infrastruttura** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipeline** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Backup** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodi** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Accesso** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Knowledge base** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Area di lavoro della topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` acquisisce esplicitamente le dichiarazioni
delle dipendenze di bootstrap nel SQLite privato senza avviare le applicazioni. Richiede permessi da amministratore,
utilizza processi reader separati e limitati e restituisce eventuali errori per singola applicazione
mantenendo gli ultimi metadati acquisiti con successo. Le letture del grafo restano disponibili ai viewer.
Esegui il refresh dopo il rebuild delle applicazioni o delle dipendenze; controlla i timestamp di origine/acquisizione e
gli avvisi di copertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di una candidate preparata per uno stack locale con gestione indipendente.
L'amministratore può acquisirle mentre il rilascio precedente è ancora in esecuzione. Vedi
[preparazione del rilascio locale](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` legge la collocazione configurata, desiderata e
osservata. `export` scrive JSON portabile; `draft <project> <stack> <file>` salva una
bozza protetta da revisione; `plan` la valida; `apply <project> <stack> <plan-id>`
accetta tale target. L'accettazione non modifica la configurazione eseguibile né esegue una
migrazione. Vedi [revisione della topologia, permessi e limiti](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` per
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona esplicitamente il
database del demone. `up --dry-run` mostra un'anteprima, `up --to NAME` seleziona un prefisso e
`down --steps N` esegue il rollback di un suffisso. `verify` esce con codice 2 quando l'integrità è
sconosciuta o non corrisponde. I comandi diretti `up` e `down` richiedono un'installazione standalone. Per una modifica allo schema di un controller in cluster, utilizza il flusso revisionato per lo schema del backend. Vedi [configurazione e recupero delle migrazioni](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` segnala se il daemon in esecuzione supporta l'esecuzione
residente. `backend upgrade <sealed-dist> --check` convalida un candidato e un
artefatto di rollback. Senza `--check`, sostituisce soltanto un backend in modalità residente.
`backend abort <checkpoint>` annulla la preparazione prima della dismissione;
`backend recover <checkpoint>` rifiuta di scalzare un backend attivo non correlato; può riconciliare un successore verificato quando la pubblicazione della selezione di avvio è stata interrotta.

`omnitron backend install <sealed-runtime>` copia una release verificata nell'archivio permanente senza attivarla. `omnitron backend installation --json` segnala la relativa selezione di avvio e un'eventuale attivazione incompleta. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'execution owner sono arrestati. Le installazioni in esecuzione utilizzano `backend upgrade`; questo conferma la selezione una volta raggiunta la prontezza e preserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo al contempo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release meno recente, eseguire `omnitron backend launcher --json` con la CLI corrente. Questo verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock di installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta un'attivazione incompleta. Le chiamate ordinarie di help e versione leggono la selezione privata senza ripetere l'ammissione completa dell'artefatto del backend; gli avvii e le transizioni del backend continuano comunque a verificare l'intero sealed runtime.

Prima di pianificare il riavvio di un owner, installare il candidato, quindi eseguire la sua CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check
```

Il risultato identifica la release corrente, quella proposta e l'ambito della migrazione. È possibile eseguire questo controllo mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock di installazione dopo che il backend e l'owner si sono arrestati. Un worker supervisionato in modo indipendente con la coordinazione del cluster disabilitata confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. I controller, i worker registrati e le installazioni prive di un ruolo gestito comprovato confrontano entrambi i registri. Le migrazioni dei worker modificate richiedono una transizione dei dati separata. Un controllo di cold selection riuscito non stabilisce la compatibilità con l'owner attivo. Per tale decisione, utilizzare `backend upgrade --check`.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul controller
e sul guardian. `backend upgrade <sealed-dist> --check --json` segnala il controller
revisionato, il digest della configurazione e gli esatti tentativi di backup. L'applicazione può annullare
solo quei tentativi di proprietà tramite le rispettive revisioni del journal. Il candidato
convalida comunque il checkpoint congelato prima della dismissione; la revisione non pubblica un
certificato di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la transizione.
Un aggiornamento autonomo acquisisce una nuova ammissione in quel comando; un `--check` separato
è un'ispezione, non un'approvazione persistente. I piani fleet e local-sync mantengono la propria
autorità revisionata tra una chiamata e l'altra.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime>` registra un piano di transizione privato. `omnitron backend guardian apply <plan>` lo applica o lo riprende mantenendo l'execution owner e i processi applicativi. La release del backend esistente viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per le aggiunte compatibili esplicitamente revisionate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock di migrazione condiviso. Dopo un rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a un candidato corretto, verificando i runtime originali e la cronologia esatta del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due sealed release. Bridge legacy, definizioni modificate, database estranei e transizioni di schema dei nodi locali vengono rifiutati.

**A partire da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una cold selection dopo un'espansione master già applicata. Verifica la ricevuta privata pubblicata, le sealed release originali, il database effettivo e la cronologia completa delle migrazioni. Un candidato successivo deve avere esattamente lo stesso albero di migrazioni master e dei nodi rispetto al target del piano. Il comando ispeziona soltanto il database; non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque un backend e un owner arrestati. Anche `--check` esegue la normale revisione dell'infrastruttura e può rifiutare finché un'altra operazione rimane irrisolta.

Utilizzare la CLI del candidato per `backend upgrade --check`. Verifica i contratti di ciclo di vita dichiarati dall'owner prima di eseguire il drain o la delega; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend li segnala.

### Ripristino dopo un crash dell'execution owner {#recover-after-an-execution-owner-crash}

Un'uscita non pulita dell'owner può lasciare attivi i processi applicativi. Un nuovo owner non può
adottare i rispettivi handle di processo nativi, e l'avvio ordinario rifiuta una ricevuta
non pulita dello stesso boot. Preservare le prove del crash e preparare un drain
e un rollback specifici per il nodo prima di arrestare le applicazioni sopravvissute.

Su macOS con launchd, o su Linux con servizi di sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano di ripristino
privato. Fornire ogni
PID di applicazione, worker e discendente registrato prima del crash come elenco separato
da virgole, inclusi i processi non-Node. Il piano associa i cicli di vita dei processi, il boot
dell'host, i servizi configurati, il journal del controller e la ricevuta non pulita dell'owner. Linux
registra inoltre i cgroup configurati; macOS registra il dominio launchd, la sessione di boot
nativa, i discendenti osservati e i relativi gruppi di processi trattenuti. Il comando
scrive solo record privati di piano/sigillo; non apre SQLite, non arresta servizi né
invia segnali alle applicazioni. Piani modificati o piani legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` richiede che le vecchie identità dell'owner siano terminate, entrambi i servizi
configurati siano arrestati, i gruppi di proprietà osservati siano vuoti, ogni ciclo di vita registrato sia terminato
e i socket di esecuzione siano assenti dal kernel. Osservazioni sconosciute o incomplete,
configurazione, journal, sessione di boot o piano modificati rifiutano il ripristino. Solo un socket
dell'owner dimostrato obsoleto può essere rimosso. La ricevuta non pulita originale viene archiviata; non viene
mai modificata per attestare un arresto pulito.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e i gruppi di processi
trattenuti. I normali utenti launchd non dispongono di un contenimento equivalente ai cgroup:
un processo già staccato e riassegnato a un altro genitore mai registrato in quella coorte
non può essere individuato in modo affidabile. Includere i discendenti registrati in modo indipendente
ed eseguire un audit del drain; non considerare una ricerca per nome di processo con esito vuoto come prova.
Le osservazioni native di `ps`, `launchctl`, `sysctl` e `lsof` devono tutte avere successo.

La barriera di boot di macOS utilizza `kern.bootsessionuuid`, condiviso con l'ispezione del
ciclo di vita dei processi. Il testo storico di `kern.boottime` può subire derive mentre lo stesso kernel continua
a essere in esecuzione; un timestamp modificato non dimostra mai un riavvio. Una ricevuta legacy sporca richiede una
riconciliazione esplicita anche quando il suo testo differisce. Un nuovo piano associa l'UUID corrente
preservando al contempo la ricevuta originale completa e il relativo hash. I vecchi piani basati
sul testo del boot-time devono essere preparati nuovamente. Le ricevute legacy genuinamente pulite restano
idonee per il normale avvio. Le identità di log-writer legacy o malformate restano
non confermate finché il relativo PID è attivo; la diagnostica spiega l'incertezza e il
ripristino procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un lock del kernel
prima di avviare le applicazioni. Linux utilizza `flock`; macOS utilizza il proprio `lockf`
nativo. Node mantiene il descrittore di file bloccato dopo l'uscita dell'helper; la terminazione del processo
lo rilascia senza eliminare un file di lock né fidarsi di un PID obsoleto. Un record di consumo
durevole impedisce inoltre il replay quando la pubblicazione della conferma finale fallisce.
Questi record privati proteggono da race condition accidentali e ripristini interrotti;
non costituiscono attestazioni contro un altro processo con lo stesso UID del filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime precedente
privo di questo contratto di ripristino può essere ripristinato solo dopo che un sostituto ha
completato un arresto genuinamente pulito. Non promettere un rollback incondizionato al vecchio binario
dopo un altro crash dell'owner. L'adozione automatica dei processi orfani non è
implementata.

Vedere [requisiti, prima transizione e ripristino](./backend-handoff.md).

## Aggiornamenti del runtime locale {#local-runtime-updates}

`omnitron runtime` gestisce la verifica degli artefatti nativi. `omnitron runtime update`
gestisce una transizione revisionata della supervisione locale, della Console e degli stack registrati.

| Comando | Risultato |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica i file sigillati, i collegamenti, i bit di eseguibilità e la compatibilità dell'host senza eseguire il candidato |
| `omnitron runtime update prepare <runtime>` | Installa il candidato verificato e registra l'installazione corrente, le selezioni degli stack, l'infrastruttura e il piano di ripristino |
| `omnitron runtime update apply <digest>` | Ricontrolla e applica una sola volta quell'esatto piano SHA-256 |
| `omnitron runtime update status [digest]` | Legge la ricevuta durevole offline. Fornendo un digest controlla anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato in servizio completamente osservato senza arrestare, avviare o rieseguire un'operazione |
| `omnitron runtime update recover <digest>` | Rilascia un'ammissione interrotta prima dell'arresto, oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |

Per monitorare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
Gli agenti possono usare `omnitron --json runtime update status --journal`
per leggere la ricevuta anche mentre il demone è fermo o il candidato non è disponibile.
`receipt.phaseEnteredAt` registra la prima volta in cui l'updater è entrato in ciascuna fase.
Per ottenere un percorso eseguibile verificato, richiedi `omnitron --json runtime update status <digest>`.

Esegui Xec da un checkout pulito di Omnitron per preparare l'aggiornamento.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Esamina l'ambito restituito, le condizioni di disponibilità e le limitazioni di ripristino prima
di applicarlo. `pnpm exec xec update local-sync --review <digest>` esegue la
transizione e può riavviare le applicazioni elencate. Ispeziona
`pnpm exec xec update local-sync --status` dopo una risposta interrotta; non
ripetere un'operazione incerta. Se il candidato sta già servendo lo stato
revisionato, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
Il ripristino utilizza `pnpm exec xec update local-sync --review <digest> --rollback`.
La directory della cache deve essere privata per l'utente corrente. Xec riutilizza un runtime
verificato per lo stesso commit e produttore nativo di Node; un checkout modificato richiede
una nuova preparazione. Nel checkout di sviluppo, individua anche la build di release
locale completata per quell'esatto commit, piattaforma, architettura e versione di Node.
I byte vengono verificati localmente prima dell'uso, senza un'altra build, copia di archivi o
richiesta CI. Un artefatto selezionato non valido fallisce la verifica invece di ripiegare
silenziosamente su una build diversa. La preparazione non attiva il runtime.

**Da Omnitron 0.4.13:** la preparazione sull'host conserva la prova del filesystem locale al processo
del proprio target verificato. Il riutilizzo controlla identità, permessi,
proprietà e tempo di modifica di ogni voce senza rileggere gli stessi contenuti. Un file,
collegamento o manifest modificato invalida tale prova; il ripristino dei vecchi byte non può riattivarla.
Un nuovo processo o una copia distinta verifica in modo indipendente. Un percorso serializzato e un
SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia fino a quattro pacchetti indipendenti contemporaneamente. L'installazione esegue il flush
di fino a 16 file regolari insieme, poi delle directory dopo i rispettivi discendenti. Ciascuna
fase attende il proprio I/O ammesso prima di restituire un errore, e l'installazione
pubblica solo dopo che la verifica e la durabilità hanno avuto successo. Questi limiti riducono
il lavoro seriale senza modificare l'ammissione di backup, stato live o rollback.

Nelle build del repository Omnitron che contengono `1ffcb13c`, `local-stage` restituisce la
ricevuta di installazione non appena il runtime sigillato viene installato. `local-sync`
restituisce il piano preparato per la revisione. Un processo separato recupera lo spazio della
directory di build temporanea. Mantieni lo stesso `OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per vedere ciascun workspace
registrato, il suo ultimo tentativo di rimozione ed eventuali errori. Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. Il worker controlla l'identità della
directory e il lock di build prima della rimozione. Il runtime installato e la ricevuta di aggiornamento
rimangono disponibili durante l'intera pulizia.

La preparazione è di sola lettura rispetto al lavoro in esecuzione. Il suo piano indica gli esatti
tentativi di backup di proprietà locale che l'applicazione dell'aggiornamento può annullare. Ripristini,
esiti sconosciuti e operazioni senza proprietà locale confermata continuano a bloccare
l'ammissione; non vengono mai trattati come annullamenti riusciti.

Lo stato di salute dell'applicazione preparata rimane la soglia minima di accettazione fino alla verifica
finale. Su `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o di qualsiasi
modifica ai processi; il piano revisionato non viene sostituito con una baseline più debole. Il solo
miglioramento preserva il digest. Altre modifiche, incluse la generazione dell'applicazione,
la configurazione, i ruoli e l'infrastruttura, richiedono comunque i controlli esistenti.
Ciò non rende compatibile una rotazione di worker con un piano precedente. Consulta
[i confini di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot privato di riavvio conserva il suo digest di integrità completo. Il confronto del suo
intento di riavvio esclude solo i timestamp `loadedAt` del progetto, quindi ricaricare definizioni
identiche non invalida un piano. Configurazione, ordine di avvio, ambiente,
selezioni di release e identità di owner/inventario rimangono vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, watcher dei sorgenti,
definizioni di avvio conservate, Console e container nativi entro un'unica scadenza di 15 minuti.
Un'osservazione di avvio o di readiness esplicitamente in sospeso può stabilizzarsi entro tale
budget. Un intento modificato o una proprietà esterna provoca un rifiuto immediato. Una lettura persa o
un'osservazione scaduta registra `recovery-required` senza ritirare automaticamente un
candidato potenzialmente sano. Ispeziona la ricevuta e riconcilia lo stato di servizio completo,
oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` segnala il budget scaduto in `details.timeoutMs`.
Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation`
ne identifica la fase, il motivo ed eventuali PID segnalati. Lo stesso motivo appare in
`receipt.error` quando ispezioni l'aggiornamento offline. Un'osservazione `console`
può identificare una pubblicazione della Console in sospeso. Un'osservazione `applications` può
indicare il nome dell'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest revisionato registra per prima cosa `draining`. Nelle build che contengono
`d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx
mentre la Console e le applicazioni correnti sono in servizio. Il suo ID nativo, la porta,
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
finché l'identità in servizio non è stata accertata.

Il coordinatore compilato con `d1068168` verifica quale container detiene il
nome pubblico dopo l'arresto supervisionato. Rilascia il predecessore revisionato
tramite il suo ID Docker completo prima di avviare il controller selezionato. Se Docker perde
la risposta, il ripristino osserva quell'ID utilizzando la stessa ricevuta di ritiro. Un
container diverso sul nome pubblico blocca l'operazione. Il ricontrollo di un'allocazione pronta
preserva l'istante in cui è diventata pronta per la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i tentativi
incompiuti elencati nel piano. Un tentativo già terminato viene osservato senza
rieseguirlo. Il controller
richiede quindi un nuovo certificato di ripristino e un intento di riavvio invariato
prima di arrestare qualsiasi processo. Un nuovo tentativo di backup o una revisione attiva modificata
richiede una nuova revisione. Il controller in servizio annuncia
`runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la stessa ricevuta
nativa di aggiornamento prima di ripristinare le pianificazioni e ammettere gli effetti di backup. Le pianificazioni
salvate riprendono dopo che `accepted`, `rolled-back` o `aborted` è stato reso persistente, anche
se la risposta della CLI è andata persa. Mentre è trattenuto, un singolo observer circoscritto ricontrolla la
ricevuta dopo un secondo. Non cancella mai claim di backup sconosciuti né riscrive le
pianificazioni dell'operatore. `omnitron backup schedules` segnala la pausa; il suo campo JSON
`admission` include il digest/la fase dell'aggiornamento oppure un motivo `unconfirmed` se
l'evidenza è mancante o non valida.

Se l'ammissione fallisce prima dell'arresto, l'aggiornamento rilascia la propria pausa e registra
`aborted`; le applicazioni continuano senza un riavvio di rollback. Una conferma di rilascio
persa lascia `draining` nella ricevuta. Il ripristino di quella fase rilascia soltanto
l'ammissione dello stesso piano, senza arrestare o ripristinare le applicazioni.
`omnitron backend status` continua a segnalare tutta l'attività e i blocchi al ripristino.

Anche il backend di rollback deve supportare l'avvio revisionato dello stack, a meno che ogni stack
non disponga già dell'esatta revisione salvata di preservazione dell'infrastruttura. L'installazione di un nuovo
candidato non aggiunge questa capacità al runtime precedente. Per un'installazione più
vecchia, verifica prima una transizione solo backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Dopo che tale transizione è stata revisionata e attivata, prepara nuovamente `local-sync`.
Il passaggio solo backend preserva l'owner e le applicazioni; il piano locale successivo
copre il loro riavvio e mantiene il backend aggiornato per il rollback dell'owner.
Consulta [backend handoff](./backend-handoff.md) per il relativo ambito e contratto di ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact` o `inspectRuntimeArtifact`
da `@omnitron-dev/omnitron/runtime-artifact`. Quest'ultimo restituisce un controllo
`assertUnchanged()` per uno snapshot verificato del filesystem. Uno snapshot modificato
invalida la prova; non costituisce un'autorizzazione durevole per eseguire o attivare.

## Tracciare un deployment {#trace-a-deployment}

Apri **Projects → Deployments** e seleziona lo stack di destinazione. Abbina l'ID di rilascio e il destinatario all'operazione che stai seguendo. Un trasferimento completato conferma solo la consegna. Verifica l'avvio e lo stato di salute di ogni generazione prima di chiudere la finestra.

| Fase | Comando ed evidenze |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione di Pipeline per l'emittente scelto e per i commit fissati del progetto e del framework. Esamina il file di output prima di salvare. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori di ambiente. Mantieni privato l'output. Usa `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia arrestata di PostgreSQL e MinIO sui nodi registrati. |
| Prova di una migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Successivamente `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registro delle applicazioni verificato su quella copia privata. |
| Test di ritorno dopo le scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione vincolata alla release di ritorno, al commit di probe e al nodo QA. Il relativo passaggio QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input fissati. |
| Verifica di ammissione | `omnitron stack check-release <project> <stack> <release>` indica se la destinazione accetta questa release. Esamina gli eventuali blocchi prima di arrestare qualsiasi componente. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Prima ispeziona l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. Una risposta mancante, da sola, non può indicare se il destinatario abbia già agito.

- Per una release selezionata, **conferma le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Specifica i valori originali di `--release`, digest `--manifest` e `--node-id`. Questo verifica le applicazioni in esecuzione senza avviarne un'altra copia.
- Per un arresto completo, **conferma l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Abbina `--operation`, `--source-node` e `--source-host` all'arresto verificato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate dopo il fallimento di un prerequisito. Verifica l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per una fase passiva interrotta, usa `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il corrispondente comando per l'amministratore Linux è `omnitron service inspect-stage-fence`. Conserva l'osservazione e verifica l'host e le evidenze di riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o la sua controparte locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un installer terminato e il relativo lease. Ritira solo il lease verificato sull'istanza registrata. Il passaggio interno `omnitron fleet retain-bundles` appartiene al workflow gestito. Conserva la relativa ricevuta insieme all'esecuzione.

## Ciclo di vita del demone {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il demone in background. Rileva automaticamente
`omnitron.config.ts` nella directory di lavoro corrente o in qualsiasi
directory padre.

| Opzione                      | Effetto                                               |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Percorso esplicito a `omnitron.config.ts`             |
| `-p, --project <name>`       | Nome del progetto iniziale (predefinito: rilevamento automatico da CWD) |
| `-f, --foreground`           | Esegue il demone collegato al terminale o al supervisore |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker      |
| `--no-watch`                 | Disabilita il file watching a livello di demone       |
| `--master`                   | Prima esecuzione: configura come master in un cluster |
| `--slave [host:port]`        | Prima esecuzione: configura come slave; indirizzo master opzionale |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico della UI della Console |

L'avvio in foreground restituisce il controllo al ciclo di vita del demone, non al gestore di uscita della CLI. Il processo continua a servire RPC dopo l'inizializzazione; Titan ne gestisce l'arresto. Se il demone è già in esecuzione, un altro comando `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il demone — arresta in modo controllato ogni progetto, stack e
container dell'infrastruttura.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti, la capacità configurata del builder, i job attivi e in coda e il supporto per la pubblicazione su shared store. Usa `--json` in una pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Elenca i job del controller, limitandoli opzionalmente a un singolo progetto. Usa `--json` in un agente o in un client CI.

### `omnitron release job` {#omnitron-release-job}

Legge un singolo job tramite ID. Usa `--follow` per osservarne le fasi fino al completamento.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Annulla il job specificato in coda o in esecuzione. Gli altri progetti mantengono i rispettivi slot.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Verifica l'ammissione per un progetto, uno stack e un ID di rilascio specificati. Utilizza lo stesso metodo di sola lettura della finestra di deployment della Console. Il codice di uscita è diverso da zero in caso di rifiuto.

### `omnitron ping` {#omnitron-ping}

Verifica se il demone è attivo. Codice di uscita `0` = attivo, diverso da zero =
non attivo.

### `omnitron kill` {#omnitron-kill}

Termina forzatamente il processo del demone. Da usare solo quando `down` non
risponde.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra i processi della piattaforma presso il sistema operativo. In modalità residente,
l'owner mantiene le applicazioni in esecuzione mentre il guardian indipendente supervisiona
il backend. In modalità accoppiata, il demone possiede anche i processi delle applicazioni, quindi un suo
guasto può interromperli. La supervisione del sistema operativo e la supervisione delle applicazioni hanno
responsabilità separate.

| Comando | Effetto |
| ------- | ------- |
| `omnitron service install` | Registra la supervisione del sistema operativo; la modalità residente richiede che backend e owner siano arrestati |
| `omnitron service install --prepare` | Prepara definizioni di servizio indipendenti per owner/backend senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione installata dell'owner separatamente dal guardian/backend selezionato |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e conserva il precedente. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. Installazione e avvio richiedono la revisione esatta. |
| `omnitron service uninstall` | Arresta il demone supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta eseguendo la supervisione e cosa segnala |

La preparazione imposta in modo predefinito entrambi i ruoli sul runtime sigillato selezionato. `--owner-runtime`
seleziona un altro owner già installato e verificato tramite il suo SHA-256 completo. Il relativo eseguibile
nativo e le capacità dichiarate devono soddisfare il backend selezionato. Installa
con lo stesso hash dell'owner, lo stesso hash del backend selezionato e lo stesso ambito di servizio dopo l'arresto
verificato. Ripeti `service install --prepare` mentre i processi sono arrestati per esaminare diversi
ruoli installati. Il piano salvato deve comunque appartenere alla stessa istanza, directory di
esecuzione, ambito e servizi nativi; il relativo ambiente privato validato viene preservato
esattamente, inclusi i segreti assenti nella shell corrente. I record salvati non validi
rifiutano la preparazione. L'installazione mantiene la corrispondenza rigorosa dei ruoli sotto il lock
dell'operazione di runtime e richiede processi arrestati e servizi nativi quiescenti; un
PID mancante da solo non è sufficiente. Non arresta i servizi, non sceglie un fallback né
aggiorna automaticamente le capacità di un vecchio owner. Gli aggiornamenti del solo backend usano `backend upgrade` e mantengono
l'owner corrente.

| Piattaforma | Cosa viene scritto |
| ----------- | ------------------ |
| macOS | LaunchAgent in `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unit utente systemd in `~/.config/systemd/user/omnitron-daemon.service` |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono il loro
significato originale. Un `omnitron down` controllato esce con codice 0 e rimane fermo; un
crash o un `SIGKILL` esce in modo anomalo e viene riavviato
(`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure`
su systemd). L'installazione del servizio non ti impedisce di usare `down`.

In modalità accoppiata, il supervisore esegue lo stesso `daemon-entry.js` di cui `omnitron up`
fa il fork — un unico percorso di codice del demone con due launcher — e tale entry
point mantiene una guardia PID a istanza singola, quindi i due non possono mai associarsi
entrambi.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente aggiorna i suoi contesti esbuild esistenti prima del lancio. Un'installazione di pacchetti riparata viene risolta nuovamente anche quando i file sorgente dell'applicazione non sono cambiati. CLI e RPC segnalano il successo solo per le applicazioni confermate online; ispeziona un avvio fallito o in corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm del workspace consumer e il lockfile di distribuzione |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e lo osserva; `--stack <name>` abilita l'aggiornamento delle applicazioni locali osservate |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia una working tree locale ferma sull'infrastruttura revisionata e continua l'osservazione. Aggiungi `--no-watch` per una singola esecuzione. |
| `omnitron sdk status [--stack <name>]` | Verifica gli import e mostra il sorgente attivo. Per uno stack, confronta i suoi output SDK e le generazioni correnti dell'owner con le ricevute di aggiornamento registrate. Supporta il flag globale `--json`. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la prossima selezione di sviluppo richiede uno snapshot di ripristino. Ometti `--check` per conservarlo mentre i consumer sono in servizio. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un avvio SDK registrato rispetto all'owner. Ometti `--check` per confermare un avvio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer fermi, revisiona i file correnti. `--review <digest>` accetta lo stato revisionato e mantiene nella cronologia il precedente tentativo incerto. |
| `omnitron sdk registry` | Ripristina l'installazione congelata dal registry |
| `omnitron sdk vendored` | Ripristina gli archivi SDK committati e ne verifica l'integrità del lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte dell'SDK conservati e i binding delle dipendenze senza ricompilare né reinstallare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è locale alla macchina. Il watcher viene eseguito in primo piano all'interno di `sdk dev`; il salvataggio della selezione non crea un watcher in background. Mantieni il comando in esecuzione oppure riavvialo dopo l'uscita.

`recover` richiede una transizione conservata con ownership dei file verificata e applicazioni sorgente ferme. Con `--stack`, verifica anche lo stack locale indicato. Rifiuta di sovrascrivere modifiche non correlate o output la cui ownership non sia stata registrata prima di una build o di un'installazione interrotta. Il ripristino recupera byte e binding; non riavvia le applicazioni né ne certifica l'idoneità all'esecuzione. Ispeziona `sdk status` e lo stato dello stack revisionato prima di riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli input di build correnti di Turbo, il producer Node nativo e i digest degli output. Segnala una build aggiornata solo quando corrispondono al checkpoint di build salvato. Sorgenti o dipendenze modificati, una build incompleta o un checkpoint precedente richiedono l'esecuzione di `sdk dev` per ricompilare; l'ispezione non installa, non compila né riavvia mai le applicazioni.

L'osservazione dell'SDK utilizza Xec Loader per il monitoraggio del filesystem. A partire da Omnitron 0.4.9, le directory osservate e i file condivisi seguono il grafo dei task di Turbo; gli input di Turbo determinano se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi i generatori e la configurazione condivisa. Radici di osservazione non supportate o illimitate producono un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono accorpate e le modifiche effettuate durante una build vengono elaborate successivamente. Gli output generati e le dipendenze installate non innescano un ciclo continuo di ricompilazione. L'annullamento chiude i watcher e attende la conclusione della build attiva.
Consulta [sviluppo locale dell'SDK e deployment da registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un singolo repository con molti stack con nome. Registra il repository una sola volta; le configurazioni nelle sottodirectory contribuiscono stack a quell'owner. Consulta [progetti e stack](./projects.md) per la composizione e il consolidamento sicuro.

| Comando | Effetto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione possedute |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; l'opzione `--registration` preserva un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto opzionale, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta il flag globale `--json` |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Rimuove la registrazione (non elimina i file) |
| `omnitron project scan` | Scansiona i bootstrap delle app e segnala i relativi requisiti infrastrutturali |

Alias: `omnitron proj` funziona esattamente come `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente con nome all'interno di un progetto (valori tipici: `dev`, `staging`, `prod`). Gli stack delimitano i deployment e l'infrastruttura a un sottoinsieme delle app del progetto.

| Comando | Effetto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack di tutti i progetti (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgola o `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack>` | Stato per singola app all'interno dello stack |
| `omnitron stack progress <project> [stack]` | Ultima osservazione di trasferimento remoto per stack, nodo e app, inclusi il suo ID operazione e l'eventuale ID release |
| `omnitron stack diagnose <project> <stack>` | Verifiche dei prerequisiti in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Anteprima o conferma da parte dell'amministratore delle [osservazioni dei container preservate](#revalidate-local). Lascia le applicazioni ferme o in esecuzione così come sono state trovate. |
| `omnitron stack prepare-release <project> <stack> <release>` | Recupera una release mancante dallo store configurato, verifica l'ammissione sul target e prepara gli archivi su uno stack locale |
| `omnitron stack start <project> <stack> [--release <id>]` | Avvia lo stack. Una release esplicita diventa la selezione locale persistente. Gli avvii successivi la riutilizzano. |
| `omnitron stack start <project> <stack> --working-tree` | Avvia uno stack locale fermo dal suo sorgente registrato e cancella la sua selezione di release. Gli stack solo-release rifiutano questa opzione. |
| `omnitron stack resume <project> <stack>` | Riprende la release conservata sui nodi in un arresto cluster confermato. Risultati parziali e non confermati escono con codice diverso da zero. Ispeziona ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. Il comportamento predefinito ferma applicazioni e container, conservando i volumi. Aggiungi `--keep-infrastructure` per fermare le applicazioni preservando container e ownership. Usa la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli di runtime (container, porte) |

Un arresto di manutenzione limitato alle sole applicazioni disabilita anche la ripresa automatica delle applicazioni e preserva la release selezionata. Un riavvio del backend o dell'owner non la riavvia; usa un comando `stack start` esplicito. Entrambe le modalità di arresto condividono gli stessi permessi, la stessa revisione, lo stesso fence di esecuzione e le stesse ricevute per nodo. Un nodo remoto legacy che non può confermare la conservazione blocca la preparazione invece di ricevere un fallback distruttivo.
Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container sono tornati integri ma la loro generazione osservata è cambiata, un amministratore può revisionare le evidenze sul backend in esecuzione. Ciò richiede uno stack locale registrato che possieda la propria infrastruttura, un'allocazione conservata e un'approvazione esistente per l'avvio con preservazione.

```bash
omnitron --json stack revalidate sample dev
```

Confronta il progetto, lo stack, gli ID dei container e le modifiche nell'anteprima. Ispeziona `data.launch` prima di decidere se confermare.

| Che cosa è cambiato? | `data.launch` | Effetto della conferma |
| --- | --- | --- |
| L'approvazione corrisponde ancora | `unchanged` | L'approvazione di avvio salvata rimane valida. |
| Differisce solo l'osservazione nativa | `renew` | Omnitron rinnova l'approvazione utilizzando tale osservazione. |
| L'avvio precedente non può essere riprodotto dalle nuove evidenze | `separate-review-required` | Il monitoraggio riceve la nuova osservazione. L'avvio salvato rimane invariato. |

Se l'avvio richiede una propria revisione, ispezionalo con `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Per confermare, passa l'esatto `data.digest` a `omnitron stack revalidate sample dev --review <digest>`. Questo comando ispeziona nuovamente i container. Un container sostituito oppure una modifica all'owner, alla configurazione o al binding di ingresso blocca la conferma. Nessuno dei due passaggi avvia applicazioni, effettua il provisioning di container, seleziona una release o esegue migrazioni.

### Riavvio con infrastruttura preservata {#restart-with-preserved-infrastructure}

Per una release conservata, ispeziona l'avvio con preservazione prima dell'esecuzione:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Dopo l'arresto revisionato, usa il digest restituito per quello specifico avvio:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

L'avvio con preservazione riverifica l'ammissione della release e le evidenze dell'infrastruttura nativa. Salta provisioning, setup, migrazioni, caricamenti statici e provisioning dell'ambiente; una mancata corrispondenza rifiuta l'avvio. Una modifica al runtime o al percorso installato può invalidare il digest precedente, richiedendo una nuova revisione.

`stack stop --keep-infrastructure` seleziona in modo persistente la policy di preservazione. Un avvio semplice o un avvio automatico non può sostituirla silenziosamente con la riconciliazione. L'opzione esplicita `--infrastructure reconcile` è un'operazione di provisioning, setup e migrazione revisionata separatamente. Consulta [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership) per il confine di responsabilità.

Prima di un primo avvio o dopo aver modificato un ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Lo stesso report compare in **Stacks → Diagnose** nella Console. Il formato JSON include `checkedAt`, `durationMs`, `status`, `checks` strutturati e copertura `deferred` esplicita. Il codice di uscita `0` indica che i controlli dei prerequisiti sono stati superati, eventualmente con creazioni/download pianificati; `1` indica che sono stati rilevati elementi bloccanti; `2` indica che le evidenze sono incomplete o che la richiesta è fallita. Un controllo dei prerequisiti riuscito non certifica le migrazioni del database né l'avvio delle applicazioni. Non viene eseguito alcun provisioning né alcuna migrazione.

I controlli locali di Docker includono la proprietà dichiarata dei container, le modifiche alle specifiche, lo stato di salute, la disponibilità delle immagini e dei volumi con nome, i bind mount e i conflitti delle porte host. I controlli sugli host di destinazione remoti restano esplicitamente incompleti; `infra inspect` e `node check` forniscono evidenze complementari. La configurazione del progetto è la configurazione caricata dal demone; ricaricala dopo aver modificato i file di configurazione del progetto.

### Spostamento di uno stack fermo su un nodo revisionato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce dichiarazioni di deployment portabili sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione host pubblica e i digest delle unit per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni host revisionate usando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i subaddress mainnet di Monero emessi rispetto a un wallet utilizzando impronte con salt lette dallo standard input. |
| `omnitron stack select-placement <project> <stack>` | Revisiona la release e il destinatario di uno stack fermo. Il passaggio del digest restituito a `--review` registra tale posizionamento. |

Una decisione di posizionamento identifica la destinazione. Verifica lo stato di salute del runtime e i dati delle applicazioni dopo il lancio. [Ciclo di vita della release](./releases.md)

## Ciclo di vita delle app {#app-lifecycle}

`omnitron watch` controlla il monitoraggio dei sorgenti per una singola applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione, `omnitron watch suspend <app>` per sospenderlo mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per le modifiche future.

Questi comandi accettano un argomento `[app]`. Senza specificare un'app,
operano su **tutte** le app gestite.

`start`, `stop` e `restart` utilizzano l'output testuale nella versione 0.4.9. Rifiutano `--json` e
`OMNITRON_OUTPUT=json` prima di avviare un'azione. Usa `omnitron list --json`
per un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------- |
| `omnitron start [app]` | Avvia un'app specificata tramite il daemon in esecuzione. Un avvio esteso all'intera flotta può anche avviare un daemon fermo. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica un'applicazione supervisionata specificata un processo figlio alla volta. Le applicazioni classiche vengono riavviate. L'attuale comando cumulativo invoca un riavvio completo. |

Usa un nome completo dell'applicazione, come `omnitron start project/test/api` o `omnitron stop project/test/api`, per limitare la richiesta a un solo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di avvio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede che l'operatore selezioni il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal progetto e dallo stack corrispondenti. Se un avvio con nome specificato non riesce a raggiungere il daemon, termina con un errore. L'avvio del daemon con `omnitron up` può anche avviare i relativi stack configurati. Usa `omnitron stop all` per agire su ogni applicazione gestita. Queste operazioni richiedono un daemon reattivo. Start e stop segnalano un errore di connessione con un codice di uscita diverso da zero. Nella versione 0.4.9, restart può restituire il codice di uscita 0 dopo aver segnalato un daemon non disponibile; verifica lo stato osservato dell'applicazione invece di affidarti unicamente a quel codice di uscita. Se la connessione cade dopo l'invio della richiesta, ispeziona `omnitron list` prima di riprovare. Usa `omnitron down` per un arresto esplicito del daemon.

Un comando `stop` con nome specificato controlla il gruppo di processi corrente; **non** rende persistente
l'esclusione di un'applicazione in uno stack abilitato. Un successivo avvio dello stack o un ripristino all'avvio
può avviare nuovamente quell'applicazione. Non considerare una ricevuta di arresto riuscito come una
garanzia che una porta o un'identità del carico di lavoro resti disponibile per una sostituzione.
`stack stop` registra un'intenzione durevole per **l'intero stack**; non sostituisce
l'esclusione di una singola applicazione mentre i suoi elementi fratelli rimangono attivi. Il
[contratto dell'owner con ambito](./backend-handoff.md#owner-compatibility) fornisce la
barriera di livello inferiore, ma il ciclo di vita pubblico per singola applicazione non espone ancora
tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------- |
| `omnitron list` (alias `ls`) | Una riga per app, poi una per processo nella topologia |
| `omnitron status` | Panoramica a livello di daemon (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione dell'ecosistema risolta |
| `omnitron init [--force]` | Scrive uno starter nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma o `--force` esplicito. |
| `omnitron init --existing --check` | Mostra un'anteprima delle dichiarazioni di framework e della configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota di applicazione e stack per la registrazione. |

L'annullamento del prompt di sovrascrittura con Ctrl+C preserva la configurazione esistente e termina con stato `130`. La sostituzione non interattiva richiede `--force`. A partire da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano funzionalità indipendenti per un nuovo [starter di progetto](./projects.md#choose-a-project). Per i workspace esistenti, segui la [procedura guidata di registrazione](./projects.md#bring-an-existing-project).

**Lettura delle righe figlie di `omnitron list`.** Ogni riga rientrata è
una voce della topologia di processi dell'app e due delle sue colonne esprimono
qualcosa che un singolo numero non può indicare.

Una voce di tipo pool — che dichiara `instances > 1` — esegue diversi
processi e la riga stampa uno dei relativi PID, pertanto stampa anche
il conteggio dei worker attivi: `transform (worker) ×2`. Quando tale conteggio si
discosta da quanto dichiarato nella topologia, viene mostrato come `×1/2` in
giallo; `doctor` segnala la stessa deriva come anomalia rilevata.

`RST` mostra `-`, non `0`, quando nulla conteggia i riavvii di quella riga.
Il supervisor mantiene un conteggio dei riavvii per singolo figlio e un pool non è un
figlio del supervisor, quindi per una riga di pool l'informazione corretta è che non
viene tracciato. `0` farebbe sembrare identici "mai riavviato" e "non conteggiato".

`UPTIME` indica l'uptime del processo il cui PID è stampato sulla riga —
non quello dell'app. Un figlio riavviato un'ora fa sotto un'app attiva
da una settimana mostra un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector limitati della vista **System** della Console. Un nodo specificato viene interrogato tramite la mesh autenticata. Il JSON include il target, la tempistica di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per i guasti per singolo collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio host troppo avanti. Il JSON contiene comunque ogni misurazione riuscita.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, tutte le applicazioni segnalate online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout di trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia dei deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi owner e backend guardian indipendenti. Consulta [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per preparazione, ripristino da crash, ambito di sistema e limiti in caso di guasto dell'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Mostra la coda dei log. Ometti `[app]` per leggere il log del daemon stesso.

| Opzione | Effetto |
| ------- | ------- |
| `-f, --follow` | Trasmetti in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Gravità minima per `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
| `-g, --grep <pattern>` | Filtra tramite regex sul messaggio |
| `--file` | Legge dai file di log (fallback automatico quando il daemon è offline) |
| `--node <name-or-id>` | Legge i record replicati da un nodo remoto registrato; non ricorre mai ai file locali |

Usa l'handle completo dell'applicazione per la diagnostica in produzione:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` risolve il nome di un nodo o un prefisso univoco dell'ID tramite il registro e utilizza
lo stesso contratto `OmnitronLogs.streamLogs` della Console. `--node` e `--file`
sono mutuamente esclusivi. Ometti `--node` per la macchina locale. L'output JSON registra
l'origine e il nodo; un risultato vuoto non dimostra che non si sia verificata alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard TUI in tempo reale — applicazione da terminale che mostra in tempo reale
CPU / RSS / conteggi dei riavvii per processo. Esci con `q`.

### `omnitron health [app]` {#omnitron-health-app}

Report composito sullo stato di salute dagli indicatori di `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Istantanea dei contatori correnti di CPU / memoria / latenza / RPC.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata e la disponibilità HTTP/TCP.
Un processo attivo o un codice HTTP 200 non può prevalere su un controllo applicativo fallito. Senza un
nome di app, include ogni applicazione locale e l'infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per ottenere lo stesso report strutturato. Sia
la modalità leggibile che quella JSON terminano con stato 1 quando un qualsiasi controllo risulta degradato o non integro;
l'output JSON conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Scansiona Docker + SSH sugli host noti alla ricerca di processi gestiti da Omnitron
non ancora presenti nel registro. Utile durante la migrazione di una flotta
esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in esecuzione. Il nome
del processo è obbligatorio; le applicazioni classiche e i processi singleton non possono essere ridimensionati.
Il conteggio deve essere un intero sicuro positivo. Un pool fisso accetta da 1 fino al valore
`maxInstances` configurato (la dimensione dichiarata quando non è configurato alcun massimo).
Un pool automatico mantiene la dimensione iniziale dichiarata come minimo e utilizza il
massimo configurato, oppure quattro volte la dimensione iniziale se omesso.

Ciò modifica l'appartenenza a runtime fino al riavvio. Non riscrive la configurazione
dell'applicazione; il riavvio ripristina la dimensione dichiarata e lo scaling automatico rimane
attivo. Il risultato riporta il conteggio osservato del pool selezionato. Per gli agenti,
`omnitron --json scale <app> <count> --process <name>` restituisce la richiesta,
l'osservazione e `lifetime: "until-restart"`. Se una richiesta inviata scade o il suo
esito è sconosciuto, ispeziona quel pool prima di riprovare.

L'owner deve pubblicizzare `processPoolResize@1`. Un owner precedente rifiuta la richiesta
senza modificare l'applicazione. L'aggiornamento del solo backend non aggiunge questa
capacità a un owner in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un controllo completo dell'intera installazione, che segnala i problemi
insieme alle evidenze che li identificano e al comando per risolverli.

Legge il database direttamente anziché tramite il demone, perché un
demone il cui schema è andato perduto continua comunque a rispondere
perfettamente alle RPC.

**Cosa esamina.** L'`id` di ogni segnalazione inizia con l'area di
provenienza, quindi questa tabella corrisponde allo stesso elenco usato
nell'output:

| Area | Cosa controlla |
| ---- | -------------- |
| `daemon` | Se risponde, quanto velocemente, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | Le app gestite e i rispettivi sottoprocessi, oltre alle porte dichiarate rispetto alle porte su cui rispondono |
| `disk` | Spazio libero sul filesystem dell'istanza e stato di RAID Linux o NVMe. [Ispezionare un avviso di archiviazione](./diagnostics.md#host-storage-health). |
| `infra` | Container di infrastruttura, il loro stato di salute, le porte pubblicate e i container scollegati dallo stack |
| `db` | Raggiungibilità, le tabelle necessarie al demone, le migrazioni in sospeso e un'eventuale tabella gonfiata anziché semplicemente grande |
| `build` | Sorgenti più recenti del relativo output di build, sorgenti mai compilati e un demone più vecchio della build che sta eseguendo |
| `webapp` | Se la console viene servita e se il relativo proxy raggiunge il demone |
| `logs` | Un messaggio che domina gli errori della giornata; ripetizioni dominanti quando nessun singolo messaggio prevale; righe memorizzate due volte; un'operazione ritentata senza limite |
| `alerts` | Regole di avviso abilitate la cui espressione non può mai attivarsi |
| `metrics` | Se arrivano letture di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file anziché dal demone |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il demone è raggiungibile dall'esterno di questo host |
| `doctor` | Un controllo fallito per cause proprie, in modo che una lacuna non passi mai sotto silenzio |

| Opzione | Effetto |
| ------- | ------- |
| `--json` | Output leggibile da macchina (vedi sotto) |

Il codice di uscita è `1` quando almeno una segnalazione ha gravità
`error`, quindi funziona come gate CI.

**Cosa significa "nessun problema trovato".** Un controllo che non può
essere eseguito viene segnalato separatamente da uno che è stato
eseguito e non ha trovato nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca cinque controlli con sé e un demone
che non risponde ne blocca sette. Senza quella sezione, una lacuna
silenziosa e un risultato pulito verrebbero stampati in modo identico,
indirizzando l'operatore in direzioni opposte.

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

`ok` significa "non è stato trovato nulla"; `complete` significa "è
stato esaminato tutto". Un gate che legge solo `ok` non è in grado di
distinguere un'installazione integra da una non esaminata.

Le segnalazioni hanno un `id` stabile — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e così via. Una voce `skipped` indica l'id
con cui il relativo controllo avrebbe effettuato la segnalazione, oppure
`prefix.*` quando un controllo ne segnala diversi.

Vale la pena conoscere `project.config-unloadable` prima di averne
bisogno: il demone rifiuta di avviarsi con una configurazione che non
riesce a caricare, anziché avviarsi senza app, quindi questa
segnalazione corrisponde a ciò che avrebbe indicato un `omnitron up`
fallito nella directory di quel progetto. Il controllo legge i file
invece di interrogare il demone, perché un demone che conserva una
configurazione caricata ore prima non può sapere se il file è stato
modificato nel frattempo.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app: servizi esposti, dettaglio della
memoria, richieste in sospeso.

| Opzione | Effetto |
| ------- | ------- |
| `--graph` | Renderizza il grafo delle dipendenze DI live invece di memoria/servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un singolo token e alla relativa chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinito `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono interpretati come JSON quando hanno l'aspetto di
JSON, altrimenti come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'app (dopo aver unito gli
override di progetto / stack / per-app).

## Demoni remoti {#remote-daemons}

Usa gli stessi [controlli di ruoli e processi](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Rimuove la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias>` | Ispeziona i ruoli in esecuzione, le osservazioni dell'owner e i processi dell'applicazione |

## Operazioni sulla flotta {#fleet-operations}

Aggrega i dati su tutti i nodi remoti (e sul demone locale).

| Comando | Effetto |
| ------- | ------- |
| `omnitron fleet status` | Stato dell'intera flotta |
| `omnitron fleet health` | Salute dell'intera flotta |
| `omnitron fleet metrics` | Metriche aggregate sull'intera flotta |

Per un sistema Linux registrato, segui [distribuzione e transizione](./cluster.md#linux-system-delivery).
Per gli asset applicativi, consulta [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------- |
| `omnitron cluster status` | Autorità confermata, motivazione, freschezza del lease, epoca e operazioni con fencing per destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente come amministratore |

Le operazioni di cluster richiedono `cluster.enabled: true` nella
configurazione del demone.

## Segreti (crittografati a riposo) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------- |
| `omnitron secret set <key>` | Salva un segreto usando input nascosto da terminale o stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decifrato |
| `omnitron secret list` | Elenca tutte le chiavi (valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |

Il demone archivia una busta crittografata nel proprio archivio di stato SQLite; il
precedente `~/.omnitron/secrets.enc` è una sorgente di migrazione legacy. Un demone in
esecuzione detiene la proprietà delle scritture sul vault. Una scrittura RPC rifiutata
non ripiega mai sulla modifica dei suoi file.

Ometti il valore per inserirlo senza eco nel terminale oppure forniscilo da una
sorgente sicura su stdin. L'input è limitato a 64 KiB; un eventuale LF o CRLF finale
viene rimosso. L'input vuoto e sorgenti posizionali/`--stdin` in conflitto vengono
rifiutati. I valori posizionali restano compatibili, ma emettono un avviso perché la
cronologia della shell e gli argomenti di processo possono esporli. `secret get`
stampa intenzionalmente il valore; usalo solo quando tale output è voluto.

Mantieni i riferimenti nella configurazione del progetto, ad esempio
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano
quale applicazione riceve il valore. Non inserire credenziali nei file sorgente,
nei bundle frontend o negli argomenti dei comandi. La crittografia a riposo non
elimina la necessità di proteggere la passphrase del vault, i backup dello stato e
l'account dell'host.

Il deployment remoto invia la configurazione risolta e l'ambiente di migrazione
attraverso il canale stdin SSH di Xec, anziché incorporare credenziali negli argomenti
dei comandi. Il lease di deployment esistente continua a proteggere con fencing tali
operazioni. La configurazione del nodo viene materializzata in file privati (0600) in
modo che le applicazioni possano riavviarsi indipendentemente dal controller; un
amministratore di quell'host può leggerla. L'output della migrazione utilizza il
redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare
esse stesse i valori segreti. Le migrazioni fallite o interrotte non vengono ritentate
automaticamente: ispeziona il relativo registro prima di decidere se eseguirle
nuovamente.

## Deployment {#deployment}

### Deployment e rollback dello stack {#stack-deployment-and-rollback}

Distribuisci una release compilata con `omnitron stack start <project> <stack> --release <id>`.
Il ritorno a una release precedente utilizza lo stesso flusso di lavoro con l'ID
precedente verificato. Continuano ad applicarsi ammissione, controlli di trasferimento
applicabili e readiness. Per uno stack locale, consulta [Fissare uno stack locale](./releases.md#pin-a-local-stack)
per preparazione, cambio controllato e rollback.

`omnitron deploy app` e `omnitron rollback` sono rifiuti mantenuti: escono con codice
diverso da zero senza modificare le applicazioni. Il loro precedente percorso per
singola app poteva riavviare il codice corrente ma non poteva installare una versione
richiesta né ripristinare un artefatto precedente. Anche le corrispondenti mutazioni
RPC rifiutano l'operazione prima di modificare database o processi. L'accettazione di
un'etichetta di strategia in un record storico non implica alcun rollout rolling,
blue-green o canary.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefatto applicativo senza distribuirlo né avviarlo. Per compilare una
release con commit sorgente, manifest e gate, usa `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per lo stack in
esecuzione. Comando di primo livello; nessun flag.

## Infrastruttura {#infrastructure}

Gestisci i container di infrastruttura (Postgres / Redis / MinIO /
personalizzati) predisposti secondo `omnitronConfig.infrastructure` di ciascuna app.

| Comando | Effetto |
| ------- | ------- |
| `omnitron infra up` | Predispone e avvia tutti i servizi di infrastruttura |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente e preserva i relativi volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host oppure risolve uno stack registrato e mostra i suoi container locali o le osservazioni remote per nodo. [Lettura dell'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log per uno o tutti i servizi di infrastruttura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue una query SQL singola. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--dry-run]` | In un ecosistema standalone, risolve le applicazioni selezionate nei relativi script di migrazione del pacchetto ed esegue ogni pacchetto una volta in ordine di dipendenza. Visualizza un'anteprima dei pacchetti con `--dry-run`. Uno script che fallisce interrompe la sequenza e identifica la propria applicazione. |
| `omnitron infra reset --yes` | Ricrea i container posseduti utilizzando i volumi esistenti. |

Le mutazioni dirette dell'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack con nome, utilizza il ciclo di vita del progetto e dello stack per predisporre o rimuovere i container. Un nodo registrato richiede l'ammissione tramite il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la proprietà e utilizzano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------- |
| `omnitron pipeline check <file>` | Valida offline una definizione JSON e il relativo grafo delle dipendenze. |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON o sostituisce la revisione verificata senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline run <id> [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output]` | Ispeziona passaggi, tentativi, stato e facoltativamente l'output conservato |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende l'esecuzione posseduta |

Tutti i metodi RPC delle pipeline richiedono `admin`. I parametri sono dati, non sostituzioni di sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero per il comando di stato. Consulta [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------ |
| `omnitron backup create [database]` | Esegue il backup di un singolo database, oppure di ogni database di stack provisionato localmente se specificato senza argomenti |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto corrente degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Esamina i database degli stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del demone su questo host |
| `omnitron backup list` | Elenca i backup con il rispettivo ID, stack, destinazione e bucket |
| `omnitron backup restore <id>` | Ripristina verso l'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un singolo database, `all` (tutti i database) oppure un passaggio `full` |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, il loro ultimo esito e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per escludere un database locale da un passaggio ricorrente `all` o `full`, configura una
[esclusione pianificata del database](./configuration.md#scheduled-database-exclusions)
sul demone titolare della pianificazione. `omnitron backup schedules` identifica i
database disponibili solo per il backup manuale. Il suo output JSON include i valori caricati di
`scheduledDatabaseExclusions` e il campo `excludedDatabases` di ciascun passaggio. Un comando manuale
`omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Specifica esplicitamente progetto e stack per i backup delle risorse. L'infrastruttura mantenuta attiva
mentre i writer dell'applicazione sono arrestati rimane indirizzabile. Il demone verifica
la titolarità del container e utilizza il suo ID immutabile. L'indice degli archivi registra
progetto, stack e bucket; un ripristino rifiuta un'origine non disponibile anziché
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

Un passaggio `full` segnala ogni destinazione in modo indipendente, inclusi gli inventari dei bucket
non dichiarati e i relativi errori. Copre le risorse provisionate sul demone ricevente;
non contatta automaticamente i demoni remoti. L'inventario dei bucket MinIO proviene dai
`buckets` dichiarati dello stack. L'acquisizione esplicita di un artefatto può indicare un altro
bucket sullo stesso servizio provisionato.

I contenuti degli oggetti fluiscono attraverso la pipeline di backup condivisa con concorrenza limitata.
Ogni operazione possiede una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi sull'host. Uno snapshot viene pubblicato solo dopo il trasferimento e la validazione
dell'archivio. Modifiche all'inventario durante la copia, nomi di oggetti non supportati e nomi
che entrano in collisione su un filesystem portabile causano un fallimento esplicito.

Questi archivi di oggetti preservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Un passaggio completo non costituisce uno snapshot atomico tra servizi diversi.
Metti in quiescenza i writer quando è richiesta la coerenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare i writer.

I dump dei database utilizzano un file di staging privato e una singola scadenza per il processo locale,
la compressione, la scrittura su file e la pubblicazione. Il budget predefinito per il trasferimento del database è di
30 minuti per ogni dump o ripristino. Configuralo su ciascun demone, come descritto nella
[politica di backup dei database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory che lo contiene vengono sincronizzati prima che venga confermata la riuscita della pubblicazione. Se la pubblicazione
o l'indicizzazione non possono essere confermate, la destinazione completa viene conservata e l'errore
indica il file e l'incertezza riscontrata. Ispeziona quel percorso e l'indice dei backup prima di
ripetere l'operazione.

I record storici `.meta.json` vengono rimossi solo dopo che l'indice SQLite conferma in modo durevole
la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o una
rimozione del file non riuscita conserva l'origine per un tentativo successivo. Ciò protegge l'indice;
non verifica che un archivio sia in grado di ripristinare i dati della propria applicazione.

Richieste fallite, acquisizioni parziali e un passaggio di acquisizione vuoto restituiscono un codice di uscita
CLI diverso da zero. Le operazioni di ripristino e le modifiche alle pianificazioni richiedono una conferma positiva.
I comandi di lettura distinguono i dati diagnostici mancanti da un indice vuoto e mostrano comunque
gli stack non coperti quando non esistono backup o pianificazioni. Un passaggio pianificato precedentemente fallito
rimane segnalato come avviso in una query di stato altrimenti riuscita.

`omnitron backup schedules` riporta il budget effettivo di trasferimento del database accanto
alle pianificazioni e ai loro ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto costituisce un'operazione fallita, mai un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file di avvio personali di `psql` e si interrompono al primo errore
SQL. Né un errore SQL né un timeout annullano le istruzioni già applicate alla
destinazione: il ripristino non avviene in un'unica transazione. Mantieni i writer arrestati e
ispeziona la destinazione prima di decidere se eseguire nuovamente il ripristino o procedere al recupero
in altro modo.

L'uscita di un client Docker locale non dimostra che il comando eseguito nel container si sia
arrestato. La pipeline segnala una pulizia irrisolta anziché dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo demone;
i trasferimenti S3 e gli archivi Tor hanno limiti separati. Non sono implementati override per singolo database né la
terminazione verificata delle esecuzioni nel container.

### Ispezionare e riconciliare un'operazione {#backup-operation-recovery}

**Disponibile da Omnitron 0.4.13.** Questi comandi espongono il contratto delle operazioni
`OmnitronBackups` esistente. Utilizzano le stesse ricevute del controller;
non esiste un registro separato dei job per la CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` elenca i tentativi di backup e ripristino non completati. Con un UUID completo
legge quel tentativo, inclusa la sua cronologia terminale. L'ispezione è in sola lettura.
L'annullamento e la riconciliazione richiedono un amministratore e la revisione esatta
che è stata ispezionata. Una revisione obsoleta fallisce senza recuperare una versione più recente né
ripetere l'azione.

`reconcile` osserva la medesima esecuzione; non ripete mai un dump o un ripristino.
`cancel` chiede al titolare di interrompere quel tentativo e ne attende la conferma entro un limite di tempo.
Una riconciliazione riuscita può restituire un backup **fallito**: ciò significa che è stata confermata
la terminazione della sua esecuzione, non che sia stato creato un archivio. Un esito non concluso o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta completa
nell'errore JSON. Un tentativo non esaminato mantiene il proprio blocco sulla risorsa. Nessuno dei due comandi promuove
un archivio incompleto o inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggi il suo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` indica che la scadenza
è trascorsa e che l'esecuzione richiede ancora la riconciliazione. L'UUID dell'operazione collega la
ricevuta ai dati diagnostici del demone con la fase di trasferimento e il conteggio dei byte
dell'archivio. Nelle build precedenti, consulta il passaggio pianificato corrispondente o l'errore del demone
quando una ricevuta segnala soltanto `BACKUP_FAILED`.

### Esaminare un backup con esito sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può utilizzare `omnitron backup acknowledge`
per consentire un nuovo backup senza affermare che il precedente sia riuscito, fallito o terminato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, la motivazione, il timestamp e la revisione
esaminata nella ricevuta originale. Il suo stato rimane `unknown`; non vi è alcuna
prova di completamento né un archivio certificato. Gli archivi esistenti e i file di staging irrisolti
rimangono intatti. Il vecchio ID operazione non può essere eseguito nuovamente. Un **nuovo** ID di backup può
acquisire il controllo del database, mentre il ripristino e altri effetti su quella risorsa rimangono bloccati
finché la riconciliazione nativa non conferma che la vecchia esecuzione si è arrestata o è assente.
Il controller rifiuta la revisione mentre detiene ancora la titolarità del tentativo o sta preparando un
passaggio di consegne del runtime. `backup operations` continua a mostrare i tentativi con esito sconosciuto già esaminati.

Un codice di uscita pari a zero conferma soltanto che la revisione è stata registrata. Dopo una risposta
interrotta, ispeziona la ricevuta originale anziché ripetere la decisione con una
revisione più recente. L'annullamento e la riconciliazione mantengono i propri controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` utilizza lo stesso journal delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita, l'arresto
pulito del titolare registrato con relativa evidenza nativa del processo e un runtime selezionato
che supporti la revisione dei backup. Il comando **non** arresta i servizi autonomamente. Prepara
la finestra di manutenzione e il rollback prima di seguire questo percorso; il normale comando online
non richiede alcun arresto su un controller compatibile.

Una volta registrata una revisione, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non sia in grado di preservarne la cronologia e la restrizione di ripristino.
Il rollback deve mantenere un backend compatibile, anche qualora le release dell'applicazione o il
titolare dell'esecuzione tornino alle versioni precedenti. Si tratta di una decisione di ammissione,
non della riparazione della ricevuta di esecuzione mancante.

Le pianificazioni persistono tra i riavvii del demone; non vengono eseguite mentre il demone è fermo.
Acquisizioni attive, ripristini e conservazione pianificata bloccano il passaggio di consegne del backend. La preparazione
mette in pausa l'ammissione delle pianificazioni e un passaggio di consegne annullato riattiva le pianificazioni persistenti.

Omnitron 0.4.9 isola inoltre le operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione degli archivi è asincrona, pertanto l'eliminazione di file di grandi dimensioni non blocca
le RPC né gli heartbeat. Il ripristino e l'eliminazione di un singolo archivio sono serializzati; gli archivi
indipendenti restano indipendenti. Un'eliminazione viene confermata solo dopo che i relativi file e la voce
nell'indice sono stati rimossi. In caso di errore, ispeziona l'ID segnalato prima di riprovare:
i file potrebbero essere già assenti mentre l'indice conserva una pulizia non completata.
L'elenco dei backup non completa mai tale eliminazione implicitamente.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ridimensiona un deployment |

## Nodi (macchine dell'infrastruttura) {#nodes-infrastructure-machines}

Registra macchine fisiche o virtuali per operazioni sulla flotta e
deploy remoti. Diversamente dai `remote daemons`, i nodi sono target SSH
che possono eseguire o meno un daemon.

| Comando | Effetto |
| ------- | ------- |
| `omnitron node list` (alias `ls`) | Nodi registrati e ultima connettività osservata. `--json` restituisce gli ID completi in `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (vedi i flag di seguito) |
| `omnitron node update <id> ...` | Aggiorna un nodo |
| `omnitron node remove <id>` (alias `rm`) | Rimuove un nodo |
| `omnitron node check [id]` | Verifica della connettività (tutti i nodi se omesso) |
| `omnitron node ssh-keys` | Elenca le chiavi SSH disponibili in `~/.ssh/` |
| `omnitron node reconcile <node>` | Ispeziona le metriche storiche non verificate; solo amministratori |
| `omnitron node alert-drill <node> [--reconnect]` | Accoda e verifica un [incidente di test contrassegnato](./observability.md#alert-drill) da un worker registrato. Richiede un amministratore. |

Usa `omnitron --json node list` per l'automazione della flotta. Ogni nodo include il suo ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato null indica che il controller non ha ancora alcuna osservazione. Lo stesso comando funziona anche con i controller meno recenti.

Per l'autenticazione tramite chiave SSH, il registro dei nodi conserva un riferimento a un file oppure una chiave privata cifrata. La lettura o la modifica di un nodo mostra **Keep stored key** per una chiave inline. La modifica dell'host, della porta o dell'account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault durante l'avvio. Se il vault non è disponibile, la credenziale originale viene conservata per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è di sola lettura a meno che non venga specificato `--restore`. Confronta i campioni
sorgente conservati con PostgreSQL utilizzando il timestamp originale, il valore e le label
normalizzate. I campioni corrispondenti vengono riutilizzati; i campioni mancanti vengono ripristinati tramite la
transazione di archiviazione durevole di Titan. La sorgente accetta la prova solo dopo quel commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha come valore predefinito `1` e accetta `1..2000`; una pagina contiene al massimo 256 voci
e 2 MiB. L'output JSON include i conteggi, le righe sorgente irrisolte e un oggetto
`continuation`. Riprendi `after`, `through` ed `epoch` usando `--after`, `--through` e
`--epoch`. Dopo una conferma fallita, riprova con lo stesso cursore. La ripetizione di una
riparazione completata non genera nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo meno recente senza
voci non verificate risponde come no-op. Per un nodo meno recente con lacune, prepara un
aggiornamento compatibile o un worker di manutenzione revisionato; il comando non esegue
silenziosamente codice SSH. Vedi [riconciliazione storica](./cluster.md#reconcile-historical-metric-receipts).

### Flag di `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obbligatorio | Predefinito |
| ---- | ------------ | ----------- |
| `--name <name>` | sì | — |
| `--host <host>` | sì | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt da terminale nascosto o lettura da pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, un terminale interattivo mostra un prompt mascherato: **Invio**
invia la password o la passphrase della chiave, mentre **Ctrl+C** annulla senza modificare il nodo.
Una pipe viene letta fino a EOF; un singolo LF/CRLF finale viene rimosso, mentre gli spazi vengono preservati.
L'input è limitato a 64 KiB. I segreti non vengono mai passati come argomenti da riga di comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

In `node update`, il segreto appartiene al metodo di autenticazione registrato del nodo a meno che
`--ssh-auth` non lo modifichi esplicitamente. Pertanto un nodo esistente autenticato tramite chiave riceve una
passphrase della chiave senza dover ripetere `--ssh-auth key`.

## Webapp (interfaccia della Console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia la Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container appartenente a questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre la Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 fornisce un unico ciclo di vita della Console per CLI e daemon. Start utilizza
il socket amministratore locale del daemon attivo, insieme alle porte e alla policy di pubblicazione
configurate. Status e stop ispezionano Docker in modo indipendente, quindi un backend in errore
non impedisce di arrestare la relativa Console. Un aggiornamento del runtime attivo e revisionato
riserva le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale.
Queste operazioni locali sul ciclo di vita usano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano il flag globale `--json`. L'output di build include `distPath` e
`durationMs`; l'output del sottoprocesso del builder viene catturato. Start segnala i valori osservati
`running`, `healthy`, `port`, `url` e `autoStart`; stop segnala `stopped` e
`autoStart`. Un valore `autoStart` nullo indica che non esisteva alcuna configurazione salvata del daemon da
aggiornare. Open attende l'avvio del browser di sistema e segnala `browserOpened`
e se ha avviato prima la Console.

Gli errori del ciclo di vita distinguono `outcome: "not-started"` (ad esempio, il daemon
è assente), `"unknown"` (l'operazione sul container è fallita e potrebbe aver apportato modifiche
parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo,
come l'apertura del browser di sistema, è fallito). Un esito applied
non è un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Base di conoscenza (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron kb mcp` | Avvia il server stdio MCP per gli assistenti IA |
| `omnitron kb index [--full] [--watch]` | Reindicizza la base di conoscenza |
| `omnitron kb status` | Integrità e statistiche dell'indice KB |
| `omnitron kb query <question>` | Testa una query sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ------ | ----------- |
| `0`  | Successo |
| `1`  | Errore generico (errore RPC, errore di configurazione, ecc.) |
| `2`  | Daemon non raggiungibile |
| `3`  | Autorizzazione non riuscita |

Combinato con l'output `--json`, questo è sufficiente per pilotare qualsiasi pipeline CI o
di agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — indirizza tramite pipe a jq per qualsiasi
  controllo automatizzabile via script.
- **`omnitron logs my-app -f --grep error`** — restringe il follow su un
  pattern frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la
  stringa JSON tra virgolette per l'argomento.
- **`omnitron status` prima di `up`** — verificare ciò che è già
  in esecuzione evita avvii doppi accidentali.
- **`omnitron --json`** nei flussi di lavoro degli agenti — non analizzare mai
  l'output formattato; non è stabile.

## Release {#releases}

`omnitron release` compila e verifica gli artefatti a partire dai commit del progetto e del
runtime. Vedi [Release e verifica](./releases.md) per i comandi di build, attestazione,
trasferimento nell'artifact-store e conservazione.

Usa `omnitron release status <project>` per vedere gli stati attuali degli stack, la
raggiungibilità dei nodi e i conteggi delle applicazioni accanto agli ultimi deploy registrati.
`--json` trasporta le stesse evidenze. L'uscita `2` segnala una risposta incompleta,
inclusa un'identità di release corrente non segnalata; non deve essere interpretata come
"nessun deploy". `release list` e `show` descrivono gli artefatti del controller
e la cronologia di audit, non garantiscono che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita di sola
lettura degli archivi conservati di ciascuno stack, del bootstrap e della build del framework
segnalata. Non riavvia le applicazioni né modifica le loro evidenze di avvio. SHA-256
dell'archivio e conteggio dei byte identificano ogni release corrispondente del catalogo; modifiche,
corrispondenze ambigue e backend dei nodi non disponibili restano visibili. Il JSON mantiene questi
risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit.
Un bootstrap corrispondente è un controllo parziale, non la prova di tutto il codice installato o caricato.
L'operazione è disponibile per i viewer ed è vincolata da limiti di nodo, archivio e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni importanti |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento account del progetto su uno stack remoto. `--username` crea un account e salva la password generata nel vault; `--show` e `--census` lo ispezionano. `--remove` richiede l'ID dell'account. Il progetto fornisce il proprio modello dei ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Legge per impostazione predefinita il blocco di manutenzione del gateway. `on --minutes 15` imposta un blocco limitato nel tempo; `off` lo rilascia. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione specificata su un daemon remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Importazioni identiche riutilizzano la voce immutabile del catalogo. |
| `omnitron fleet rollout builds` | Elenca commit del catalogo, architetture, versioni di Node e digest. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build corrispondenti del catalogo. `--apply` invia il piano dopo che ogni nodo si è qualificato. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento revisionato del backend gestito nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato e il risultato di ogni server. Usa `--wait` per seguirlo. |
| `omnitron fleet rollout reconcile <id>` | Verifica un risultato incerto rispetto alle evidenze attuali del nodo. |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla le versioni conservate. Un albero di lavoro sporco richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un segreto del vault senza stamparne il valore. `--bytes` accetta 16–1024, predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una coppia composta da password RPC e valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi dell'host remoto senza modificarli. Selettori ripetibili opzionali: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche del control plane, dalla più recente. Filtra con `--action`, `--resource`, `--actor` e `--before`. Continua una pagina con `--before-id <entry-id>`; non combinare le due opzioni cursore. `--limit` accetta 1–500, predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` visualizza un'anteprima della rimozione in transazioni sottoposte a rollback,
e `--leftovers apply` richiede la rimozione con commit. Ispeziona il censimento e
la policy del progetto prima di applicare la pulizia.

Le ricevute dei piani della flotta espongono le `backupOperations` di ciascun target. La CLI e la Console
mostrano i relativi ID, revisioni e risorse prima di applicare il piano. Gli archivi completati
restano disponibili. Un tentativo terminato non richiede alcuna cancellazione; tentativi modificati o
nuovi tentativi attivi richiedono una nuova revisione. Il rollback automatico non dispone del permesso
di annullare i backup avviati dopo la pianificazione.

## Ripristino della fleet e ingress dell'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare l'attivazione di un bundle dalla relativa ricevuta. Utilizza la ricevuta prodotta dall'operazione pertinente; il ripristino non è un nuovo rilascio né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host in modo indipendente dagli stack applicativi. `status` legge la generazione configurata e quella osservata; `recover` ripristina una pubblicazione interrotta. Le operazioni guidate da manifest utilizzano la generazione attesa per i controlli compare-and-swap, in modo che un piano obsoleto non possa sovrascrivere uno stato più recente del proprietario. Consulta `omnitron infra ingress --help` per le operazioni disponibili e fornisci il manifest JSON appartenente all'host e al proprietario previsti.

Per una finestra di manutenzione controllata, preserva i domini del proprietario, il TLS e le porte riservate e utilizza `[{ "path": "/", "deny": 503 }]` per le location di ciascuna route. Valida e applica prima di modificare i relativi servizi o mount statici. HTTPS restituisce `503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie route. Conserva la generazione precedente e la revisione del proprietario in manutenzione per `infra ingress restore`. Apri il traffico solo dopo che i controlli di readiness privati hanno avuto esito positivo. Il ripristino dell'ingress modifica il routing, non i processi applicativi o i dati. Lo stato di manutenzione persiste tra i riavvii del daemon fino a una pubblicazione o a un ripristino esplicito.

## Accesso a Console e SSH interattivo {#console-access-and-interactive-ssh}

`omnitron access` e `omnitron terminal` utilizzano gli stessi servizi e le stesse policy di Console.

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

Consulta [Accesso a Console](./access.md) per l'inserimento della password, la paginazione degli account e le modifiche atomiche dei ruoli. Consulta [Area di lavoro SSH](./terminal.md) per i pin dell'host verificati in modo indipendente, la proprietà delle sessioni e la disconnessione tramite `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la registrazione revisionata sull'host di commissioning offline. Specifica `--key-file` e `--output` per scrivere la registrazione pubblica firmata. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal daemon in esecuzione |
| `omnitron access users` | Elenco sicuro degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account con una password letta da prompt nascosto o stdin |
| `omnitron access role` | Modifica del ruolo compare-and-swap e revoca della sessione |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o considera attendibile in modo esplicito l'impronta di un host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di proprietà |

## Area di lavoro dei file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit di Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate utilizzano un `--version` osservato. Per una directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` sceglie in modo esplicito un file di archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` interroga la coppia di nodi. Consulta [Area di lavoro dei file](./files.md) per flag, esempi, proprietà, limiti e ripristino.

Il JSON di arresto/stato dello stack include un oggetto durevole `stopOperation` con conferma per singolo nodo. Una risposta persa risulta non confermata e la CLI termina con esito negativo finché ogni nodo richiesto non conferma l'arresto. Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops) per i tentativi ripetuti, i binding di allocazione esistenti e i prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Daemon](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento ai servizi](./services-reference.md) — la superficie RPC a cui punta ogni comando della CLI
- [Console](./console.md) — l'equivalente GUI
