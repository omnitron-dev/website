---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Cerca i comandi per attività, verifica cosa autorizza una revisione e trova la guida operatore corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è l'unico eseguibile binario. I comandi di gestione utilizzano Netron RPC tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e migrazione vengono eseguiti nel processo della CLI; le migrazioni delle applicazioni possono essere eseguite senza un demone attivo.

Usa `omnitron <group> <command> --help` per verificare le opzioni nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

## Verifica un nodo in esecuzione {#check-a-running-node}

Inizia con controlli di sola lettura. Sostituisci `edge` con un nome dall'elenco.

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
| Perché un'app in esecuzione non ha un PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe di processo indentate per verificarne nomi, stati e PID. Un trattino indica che non è stato fornito alcun PID per quella riga. |
| L'app è pronta a servire le richieste? | Usa `omnitron stack status <project> <stack>` per la conferma di salute e rilascio. Un processo online potrebbe essere ancora in attesa di una dipendenza. |

I peer meno recenti possono omettere una versione o i processi figli. Considera `not reported` come prova mancante. Per l'automazione, richiedi `omnitron --json remote status edge` e ispeziona i ruoli e le generazioni applicative restituiti.

## Ispeziona uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi da `omnitron stack list`. Questo
strumento di composizione formatta solo comandi di sola lettura. I nomi restano nel tuo browser.
Esegui tu stesso il comando risultante sul controller desiderato.

<StackInspection hydrate="visible" locale="it" />

Ad esempio, inizia con uno snapshot, quindi attendi due osservazioni integre
degli stessi processi. Sostituisci `reports` e `dev` con il tuo progetto e il tuo stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Perché attendere due volte?** Un sostituto può andare online tra un'osservazione e l'altra.
La CLI verifica la generazione, il PID e il conteggio dei riavvii di ciascun processo, insieme
alle evidenze di rilascio, avvio e infrastruttura. Un cambio di identità
avvia una nuova coppia di osservazioni. Un timeout lascia lo stack invariato.

Se manca un prerequisito, [ispeziona le modifiche pianificate](#stack-management)
prima di decidere l'avvio. Per un trasferimento remoto, confronta l'operazione
con il [registro dei deployment](#trace-a-deployment). Puoi anche
[verificare lo stesso ambito nella Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Variabile d'ambiente            | Effetto                                                         |
| ----------------------------------------- | --------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON leggibile da macchina; sopprime spinner e formattazione     |
| `--version`                               | Stampa la versione della CLI                                    |
| `--help`                                  | Guida per singolo comando                                       |

I comandi che supportano `--json` restituiscono un risultato `{ "ok": true, "data": ... }`
su stdout; gli errori usano `{ "ok": false, "error": ... }` su stderr. L'output
macchina è un contratto d'azione esplicito. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con codice di uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono
l'operazione per poi segnalare un errore sull'output. Ciò vale anche per
`OMNITRON_OUTPUT=json`, i comandi annidati e gli alias.

Un comando JSON dichiarato che termina senza restituire un risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. La sua operazione potrebbe essersi
completata: ispeziona lo stato prima di riprovare. I comandi finiti validano il proprio output
e svuotano stdout e stderr prima di uscire, così che esportazioni di log di grandi dimensioni restino complete
quando vengono inviate in pipe a un altro processo. Controlla sia il risultato JSON sia lo stato di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ----- | -------- |
| **Ciclo di vita del demone** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Build del controller** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Ammissione del rilascio** | `stack check-release <project> <stack> <id>` |
| **SDK di sviluppo** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Progetto** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Ciclo di vita delle app** | `start`, `stop`, `restart`, `reload` |
| **Informazioni** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitoraggio** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Scaling** | `scale` |
| **Diagnostica** | `doctor`, `inspect`, `exec`, `env` |
| **Schema del database** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flotta** | `fleet status`, `fleet health`, `fleet metrics`, [distribuzione di sistema Linux](./cluster.md#linux-system-delivery), [staging del gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segreti** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Deployment** | `deploy app`, `deploy build`, `rollback` |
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
delle dipendenze di bootstrap nel SQLite privato senza avviare le applicazioni. Richiede permessi admin,
usa processi reader separati e delimitati e restituisce gli errori per singola applicazione
mantenendo gli ultimi metadati riusciti. La lettura del grafo resta disponibile ai viewer.
Esegui il refresh dopo le rebuild dell'applicazione o delle dipendenze; ispeziona i tempi di sorgente/acquisizione
e gli avvisi di copertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di un candidato preparato per uno stack locale gestito in autonomia.
L'amministratore può acquisirle mentre il rilascio precedente è in esecuzione. Vedi
[preparazione del rilascio locale](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` legge il posizionamento configurato, desiderato
e osservato. `export` scrive JSON portabile; `draft <project> <stack> <file>` salva una
bozza protetta da revisione; `plan` la valida; `apply <project> <stack> <plan-id>`
accetta tale destinazione. L'accettazione non modifica la configurazione eseguibile né esegue una
migrazione. Vedi [revisione della topologia, permessi e limiti](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` come
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona esplicitamente il
database del demone. `up --dry-run` mostra un'anteprima, `up --to NAME` seleziona un prefisso e
`down --steps N` esegue il rollback di un suffisso. `verify` esce con 2 quando l'integrità è
sconosciuta o non corrisponde. I comandi diretti `up` e `down` richiedono un'installazione standalone. Per una modifica dello schema di un controller in cluster, usa il workflow revisionato per lo schema del backend. Vedi [configurazione e ripristino delle migrazioni](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` indica se il daemon in esecuzione supporta l'esecuzione
residente. `backend upgrade <sealed-dist> --check` convalida un artefatto candidato
e di rollback. Senza `--check` sostituisce soltanto un backend in modalità residente.
`backend abort <checkpoint>` annulla la preparazione prima del ritiro;
`backend recover <checkpoint>` rifiuta di sostituire forzatamente un backend attivo non correlato; può riconciliare un successore verificato quando la pubblicazione della selezione di avvio è stata interrotta.
Passa `--check` (`omnitron --json backend recover <checkpoint> --check`) per
un'ispezione in sola lettura di un'attivazione interrotta mentre l'API pubblica del backend
non è disponibile; `--check` non concede mai il controllo, non scrive ricevute e non avvia un backend.
Per un'installazione utente gestita su macOS la cui sorgente preparata ripristinata abbia pubblicato
un certificato di idoneità e sia poi uscita in stato di blocco `unconfirmed`, esegui
`omnitron --json backend recover --certified-source --check` per ispezionare il
record certificato e `omnitron --json backend recover --certified-source --review <sha256>`
per autorizzare la continuazione della stessa release senza combinarlo con un argomento
checkpoint o altri flag di ripristino. Passare `--review` insieme a un checkpoint
posizionale viene rifiutato in modo che un'ispezione non possa eseguire accidentalmente il ripristino.

`omnitron backend install <sealed-runtime>` copia una release verificata nell'archiviazione permanente senza attivarla. `omnitron backend installation --json` segnala la relativa selezione di avvio e l'eventuale attivazione incompiuta. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'execution owner sono arrestati. Le installazioni in esecuzione usano `backend upgrade`; questo esegue il commit della selezione dopo la verifica di disponibilità e preserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo al contempo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release precedente, esegui `omnitron backend launcher --json` con la CLI corrente. Questo verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock di installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta un'attivazione incompiuta. Le chiamate ordinarie di help e versione leggono la selezione privata senza ripetere l'ammissione completa dell'artefatto backend; gli avvii e le transizioni del backend continuano comunque a verificare l'intero runtime sigillato.

Prima di pianificare il riavvio di un owner, installa il candidato, quindi esegui la sua CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check
```

Il risultato identifica la release corrente, quella proposta e l'ambito della migrazione. Puoi eseguire questo controllo mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock di installazione dopo che il backend e l'owner sono stati arrestati. Un worker supervisionato in modo indipendente con il coordinamento del cluster disabilitato confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. I controller, i worker registrati e le installazioni prive di un ruolo gestito comprovato confrontano entrambi i registri. Le migrazioni dei worker modificate richiedono una transizione dei dati separata. Un controllo positivo della selezione a freddo non stabilisce la compatibilità con l'owner attivo. Usa `backend upgrade --check` per questa valutazione.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul controller
e sul guardian. `backend upgrade <sealed-dist> --check --json` riporta il controller
revisionato, il digest di configurazione e i tentativi di backup esatti. L'applicazione può
annullare solo tali tentativi posseduti tramite le rispettive revisioni di journal. Il candidato
convalida comunque il checkpoint congelato prima del ritiro; la revisione non pubblica un
certificato di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la transizione.
Un aggiornamento autonomo esegue una nuova ammissione in quel comando; un `--check` separato
è un'ispezione, non un'approvazione persistente. I piani Fleet e local-sync mantengono la loro
autorità revisionata tra una chiamata e l'altra.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime>` registra un piano di transizione privato. `omnitron backend guardian apply <plan>` lo applica o lo riprende mantenendo l'execution owner e i processi applicativi. La release esistente del backend viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per aggiunte compatibili esplicitamente revisionate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock condiviso delle migrazioni. Dopo un rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a un candidato corretto, verificando i runtime originali e la cronologia esatta del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due release sigillate. Bridge legacy, definizioni modificate, database estranei e transizioni di schema locali del nodo vengono rifiutati.

**Da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una selezione a freddo dopo un'espansione master già applicata. Controlla la ricevuta privata pubblicata, le release sigillate originali, il database effettivo e la cronologia completa delle migrazioni. Un candidato successivo deve avere esattamente lo stesso albero di migrazioni master e nodo del target del piano. Il comando si limita a ispezionare il database; non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque che backend e owner siano arrestati. `--check` esegue inoltre la normale revisione dell'infrastruttura e può rifiutare l'operazione finché un'altra operazione rimane irrisolta.

Usa la CLI del candidato per `backend upgrade --check`. Verifica i contratti del ciclo di vita dichiarati dall'owner prima di eseguire il drain o delegare; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend li segnala.

### Ripristino dopo un crash dell'execution owner {#recover-after-an-execution-owner-crash}

Un'uscita non pulita dell'owner può lasciare attivi i processi delle applicazioni. Un nuovo owner
non può adottare i loro handle di processo nativi e l'avvio ordinario rifiuta una ricevuta
non pulita dello stesso avvio di sistema. Conserva le prove del crash e prepara un drain
e un rollback specifici per il nodo prima di arrestare le applicazioni sopravvissute.

Su macOS con launchd, o su Linux con servizi di sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano di ripristino
privato. Fornisci ogni
PID registrato prima del crash di applicazioni, worker e discendenti come elenco separato
da virgole, inclusi i processi non Node. Il piano vincola i cicli di vita dei processi, l'avvio
dell'host, i servizi configurati, il journal del controller e la ricevuta non pulita dell'owner. Linux
registra anche i cgroup configurati; macOS registra il dominio launchd, la sessione di avvio
nativa, i discendenti osservati e i relativi gruppi di processi trattenuti. Il comando
scrive solo record privati di piano/sigillo; non apre SQLite, non arresta servizi e non
invia segnali alle applicazioni. I piani modificati o legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` richiede che le vecchie identità dell'owner siano terminate, entrambi i servizi
configurati arrestati, i gruppi di proprietà osservati vuoti, ogni ciclo di vita registrato scomparso
e i socket di esecuzione assenti dal kernel. Osservazioni sconosciute o incomplete,
modifiche alla configurazione, al journal, alla sessione di avvio o al piano rifiutano il ripristino. Può essere rimosso
solo un socket dell'owner dimostrato obsoleto. La ricevuta non pulita originale viene archiviata; non viene
mai modificata per attestare un arresto pulito.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e i
gruppi di processi trattenuti. I normali utenti launchd non dispongono di un contenimento
equivalente ai cgroup: un processo già scollegato e riassegnato a un nuovo padre, mai registrato in quella
coorte, non può essere rilevato in modo affidabile. Includi i discendenti registrati in modo indipendente
e verifica il drain; non considerare come prova una ricerca per nome di processo con esito vuoto.
Le osservazioni native di `ps`, `launchctl`, `sysctl` e `lsof` devono tutte avere successo.

La barriera di avvio su macOS utilizza `kern.bootsessionuuid`, condivisa con l'ispezione
del ciclo di vita dei processi. Il testo storico di `kern.boottime` può subire derive mentre lo stesso kernel continua
a essere eseguito; un timestamp modificato non dimostra mai un riavvio. Una ricevuta legacy sporca richiede
una riconciliazione esplicita anche quando il suo testo differisce. Un nuovo piano vincola l'UUID
corrente preservando la ricevuta originale completa e il relativo hash. I vecchi piani basati
sul testo del tempo di avvio devono essere preparati nuovamente. Le ricevute legacy autenticamente pulite restano
idonee per il normale avvio. Le identità legacy o malformate dei writer di log restano
non confermate finché il relativo PID è attivo; la diagnostica spiega l'incertezza e il
ripristino procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un lock del kernel
prima di avviare le applicazioni. Linux usa `flock`; macOS usa il proprio
`lockf` nativo. Node mantiene il descrittore di file bloccato dopo l'uscita dell'helper; la terminazione
del processo lo rilascia senza eliminare un file di lock né fidarsi di un PID obsoleto. Un record di
consumo durevole impedisce anche la riesecuzione quando la pubblicazione finale della conferma fallisce.
Questi record privati proteggono da race accidentali e ripristini interrotti;
non costituiscono attestazioni contro un altro processo con lo stesso UID di filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime precedente
privo di questo contratto di ripristino può essere ripristinato solo dopo che un sostituto ha
completato un arresto autenticamente pulito. Non promettere un rollback incondizionato al vecchio
binario dopo un altro crash dell'owner. L'adozione automatica dei processi orfani non è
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
| `omnitron runtime update status [digest]` | Legge offline la ricevuta persistente. Fornendo un digest verifica anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato attivo completamente osservato senza arrestare, avviare o rieseguire alcuna operazione |
| `omnitron runtime update recover <digest>` | Rilascia l'ammissione interrotta prima dell'arresto, oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |

Per monitorare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
Gli agenti possono usare `omnitron --json runtime update status --journal`
per leggere la ricevuta anche mentre il daemon è inattivo o il candidato non è disponibile.
`receipt.phaseEnteredAt` registra il primo istante in cui l'updater è entrato in ciascuna fase.
Per ottenere un percorso eseguibile verificato, richiedi `omnitron --json runtime update status <digest>`.

Esegui Xec da un checkout pulito di Omnitron per preparare l'aggiornamento.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Esamina l'ambito restituito, le condizioni di prontezza e le limitazioni di ripristino prima
di applicarlo. `pnpm exec xec update local-sync --review <digest>` esegue la
transizione e può riavviare le applicazioni elencate. Ispeziona
`pnpm exec xec update local-sync --status` dopo una risposta interrotta; non
ripetere un'operazione incerta. Se il candidato sta già servendo lo stato
revisionato, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
Il ripristino usa `pnpm exec xec update local-sync --review <digest> --rollback`.
La directory di cache deve essere privata per l'utente corrente. Xec riutilizza un runtime
verificato per lo stesso commit e producer Node nativo; un checkout modificato richiede
una nuova preparazione. Nel checkout di sviluppo, individua inoltre la build di release
locale completata per quell'esatto commit, piattaforma, architettura e versione di Node.
I byte vengono verificati localmente prima dell'uso, senza un'altra build, copia di archivio o
richiesta CI. Un artefatto selezionato non valido fallisce la verifica anziché ripiegare
silenziosamente su una build diversa. La preparazione non attiva il runtime.

**Da Omnitron 0.4.13:** la preparazione dell'host conserva la prova del filesystem locale al processo
relativa al target verificato. Il riutilizzo controlla identità, permessi,
proprietà e change time di ogni voce senza rileggere gli stessi contenuti. Un file,
collegamento o manifest modificato invalida tale prova; il ripristino dei vecchi byte non può riattivarla.
Un nuovo processo o una copia distinta verifica in modo indipendente. Un percorso serializzato e un
SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia fino a quattro pacchetti indipendenti contemporaneamente. L'installazione esegue il flush
di massimo 16 file regolari insieme, quindi delle directory dopo i relativi discendenti. Ogni
fase attende il proprio I/O ammesso prima di restituire un errore, e l'installazione
pubblica solo dopo che la verifica e la durabilità hanno avuto successo. Questi limiti riducono
il lavoro seriale senza modificare l'ammissione di backup, stato live o rollback.

Nelle build del repository Omnitron contenenti `1ffcb13c`, `local-stage` restituisce la
ricevuta di installazione non appena il runtime sigillato è installato. `local-sync`
restituisce il piano preparato per la revisione. Un processo separato recupera la directory
temporanea di build. Mantieni la stessa `OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per visualizzare ciascun workspace
registrato, il suo ultimo tentativo di rimozione ed eventuali errori. Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. Il worker verifica l'identità della
directory e il lock di build prima della rimozione. Il runtime installato e la ricevuta
di aggiornamento rimangono disponibili per tutta la durata della pulizia.

La preparazione è di sola lettura rispetto al lavoro in esecuzione. Il suo piano indica gli esatti
tentativi di backup di proprietà locale che l'applicazione dell'aggiornamento può annullare. Ripristini,
esiti sconosciuti e operazioni senza proprietà locale confermata continuano a bloccare
l'ammissione; non vengono mai trattati come annullamenti riusciti.

Lo stato di salute dell'applicazione preparata rimane la soglia minima di accettazione fino alla verifica
finale. Durante `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o delle modifiche
ai processi; il piano revisionato non viene sostituito con una baseline più debole. Il solo miglioramento
preserva il digest. Altre modifiche, incluse generazione dell'applicazione,
configurazione, ruoli e infrastruttura, richiedono comunque i controlli esistenti.
Questo non rende una rotazione dei worker compatibile con un piano precedente. Vedi
[limiti di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot privato di riavvio conserva il proprio digest di integrità completo. Il confronto del suo
intento di riavvio esclude solo i timestamp `loadedAt` del progetto, quindi il ricaricamento di definizioni
identiche non invalida un piano. Configurazione, ordine di avvio, ambiente,
selezioni di release e identità di owner/inventario restano vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, watch dei sorgenti, definizioni
di avvio conservate, Console e container nativi entro un'unica scadenza di 15 minuti.
Un'osservazione di avvio o prontezza esplicitamente in sospeso può stabilizzarsi entro tale
budget. Un intento modificato o una proprietà esterna provoca un rifiuto immediato. Una lettura persa o
un'osservazione scaduta registra `recovery-required` senza ritirare automaticamente un
candidato potenzialmente sano. Ispeziona la ricevuta e riconcilia lo stato completo
in servizio, oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` segnala il budget scaduto in `details.timeoutMs`.
Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation`
ne identifica la fase, il motivo ed eventuale PID segnalato. Lo stesso motivo compare in
`receipt.error` quando ispezioni l'aggiornamento offline. Un'osservazione `console`
può identificare una pubblicazione della Console in sospeso. Un'osservazione `applications` può
indicare il nome dell'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest revisionato registra per prima cosa `draining`. Nelle build contenenti
`d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx
mentre la Console corrente e le applicazioni sono in servizio. Il suo ID nativo, la porta,
la configurazione e la build montata devono corrispondere al piano. La ricevuta registra quando
l'allocazione è iniziata e terminata in `consoleAllocation.target`. Una volta che la vecchia
Console rilascia il proprio indirizzo, il controller avvia quello stesso container e legge
il suo build stamp tramite HTTP. Una risposta Docker persa viene riconciliata rispetto all'ID registrato.

Su un'istanza macOS con `d52ccdde`, launchd può terminare l'arresto del servizio
mentre il suo container nginx originale detiene ancora il nome e la porta della Console. In
quel caso l'aggiornamento segnala `The canonical Console belongs to another
allocation` e sospende l'avvio delle applicazioni. Lo stesso errore può bloccare il ripristino
su questa build. Ispeziona l'ID originale in `plan.consolePublication.containerId`,
la ricevuta di allocazione e la build servita tramite HTTP prima di pianificare
il ripristino assistito dall'operatore. Preserva il container esistente e la sua configurazione
finché non viene stabilita l'identità in servizio.

Il coordinatore compilato con `d1068168` verifica quale container detiene il
nome pubblico dopo l'arresto supervisionato. Rilascia il predecessore
revisionato tramite il suo ID Docker completo prima di avviare il controller selezionato. Se Docker perde
la risposta, il ripristino osserva tale ID utilizzando la stessa ricevuta di ritiro. Un
container diverso associato al nome pubblico blocca l'operazione. Il ricontrollo di un'allocazione
pronta preserva l'istante in cui è diventata pronta per la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i tentativi
incompiuti elencati nel piano. Un tentativo già terminato viene osservato senza
rieseguirlo. Il controller
richiede quindi un nuovo certificato di ripristino e un intento di riavvio invariato
prima di arrestare qualsiasi processo. Un nuovo tentativo di backup o una revisione attiva modificata
richiede una nuova revisione. Il controller in servizio annuncia
`runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la stessa ricevuta
di aggiornamento nativa prima di ripristinare le pianificazioni e ammettere gli effetti di backup. Le pianificazioni
salvate riprendono dopo che `accepted`, `rolled-back` o `aborted` è stato reso persistente, anche
se la risposta della CLI è andata persa. Finché è mantenuta, un singolo observer con ambito dedicato ricontrolla la
ricevuta dopo un secondo. Non cancella mai richieste di backup sconosciute né riscrive le
pianificazioni dell'operatore. `omnitron backup schedules` segnala la pausa; il suo campo JSON
`admission` include il digest/fase dell'aggiornamento o un motivo `unconfirmed` se
l'evidenza è mancante o non valida.

Se l'ammissione fallisce prima dell'arresto, l'aggiornamento rilascia la propria pausa e registra
`aborted`; le applicazioni continuano senza un riavvio di rollback. Una conferma di rilascio
persa lascia `draining` nella ricevuta. Il ripristino di quella fase rilascia
solamente l'ammissione dello stesso piano, senza arrestare o ripristinare le applicazioni.
`omnitron backend status` continua a segnalare tutte le attività e i blocchi al ripristino.

Anche il backend di rollback deve supportare l'avvio revisionato degli stack, a meno che ogni stack
non disponga già dell'esatta revisione salvata di preservazione dell'infrastruttura. L'installazione di un nuovo
candidato non aggiunge questa capacità al runtime precedente. Per un'installazione più
vecchia, verifica prima una transizione solo-backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Dopo che tale transizione è stata revisionata e attivata, prepara nuovamente `local-sync`.
Il passaggio solo-backend preserva l'owner e le applicazioni; il piano locale successivo
copre il loro riavvio e mantiene il backend aggiornato per il rollback dell'owner.
Vedi [passaggio di consegne del backend](./backend-handoff.md) per il suo ambito e il contratto di ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact` o `inspectRuntimeArtifact`
da `@omnitron-dev/omnitron/runtime-artifact`. Quest'ultimo restituisce un
controllo `assertUnchanged()` per uno snapshot del filesystem verificato. Uno snapshot modificato
invalida la prova; non costituisce un'autorizzazione durevole per eseguire o attivare.

## Tracciare un deployment {#trace-a-deployment}

Apri **Projects → Deployments** e seleziona lo stack di destinazione. Verifica che l'ID della release e il destinatario corrispondano all'operazione che stai seguendo. Un trasferimento completato conferma solo la consegna. Controlla l'avvio e lo stato di salute di ogni generazione prima di chiudere la finestra.

| Fase | Comando ed evidenza |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione Pipeline per l'emittente scelto e i commit fissati del progetto e del framework. Esamina il file di output prima di salvare. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori di ambiente. Mantieni privato l'output. Usa `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia arrestata di PostgreSQL e MinIO sui nodi registrati. |
| Prova di una migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Successivamente, `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registry delle app revisionato su quella copia privata. |
| Test di rientro dopo le scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione vincolata alla release di rientro, al commit della sonda e al nodo QA. Il relativo passaggio QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input fissati. |
| Controllo di ammissione | `omnitron stack check-release <project> <stack> <release>` segnala se la destinazione accetta questa release. Esamina gli eventuali elementi bloccanti prima di arrestare qualsiasi componente. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Ispeziona innanzitutto l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. Una risposta mancante da sola non può indicare se il destinatario abbia già agito.

- Per una release selezionata, **conferma le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Fornisci il `--release`, il digest `--manifest` e il `--node-id` originali. Questo controlla le applicazioni in esecuzione senza avviare un'altra copia.
- Per un arresto completo, **conferma l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Fai corrispondere `--operation`, `--source-node` e `--source-host` all'arresto revisionato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate dopo il fallimento di un prerequisito. Verifica l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per una fase passiva interrotta, usa `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il comando corrispondente per l'amministratore Linux è `omnitron service inspect-stage-fence`. Conserva l'osservazione e verifica le evidenze dell'host e del riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o la sua controparte locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un installer terminato e il relativo lease. Ritira solo il lease revisionato sull'istanza registrata. Il passaggio interno `omnitron fleet retain-bundles` appartiene al flusso di lavoro gestito. Conserva la relativa ricevuta insieme all'esecuzione.

## Ciclo di vita del demone {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il demone in background. Rileva automaticamente
`omnitron.config.ts` nella directory di lavoro corrente o in qualsiasi
directory superiore.

| Opzione                      | Effetto                                                             |
| ---------------------------- | ------------------------------------------------------------------- |
| `-c, --config <path>`        | Percorso esplicito a `omnitron.config.ts`                           |
| `-p, --project <name>`       | Nome iniziale del progetto (predefinito: rilevato automaticamente da CWD) |
| `-f, --foreground`           | Esegue il demone collegato al terminale o al supervisore           |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker                    |
| `--no-watch`                 | Disabilita il file watching a livello dell'intero demone            |
| `--master`                   | Primo avvio: configura come master in un cluster                    |
| `--slave [host:port]`        | Primo avvio: configura come slave; indirizzo master opzionale       |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico dell'interfaccia console       |

L'avvio in foreground restituisce il controllo al ciclo di vita del demone, non al gestore di uscita della CLI. Il processo continua a servire chiamate RPC dopo l'inizializzazione; Titan ne gestisce l'arresto. Se il demone è già in esecuzione, un altro `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il demone: arresta in modo controllato ogni progetto, stack e
container infrastrutturale.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti, la capacità configurata del builder, i job attivi e in coda e il supporto per la pubblicazione sullo store condiviso. Usa `--json` in una pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Elenca i job del controller, limitandoli opzionalmente a un singolo progetto. Usa `--json` in un agente o client CI.

### `omnitron release job` {#omnitron-release-job}

Legge un singolo job per ID. Usa `--follow` per osservarne le fasi fino al completamento.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Annulla il job specificato in coda o in esecuzione. Gli altri progetti mantengono i propri slot.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Controlla l'ammissione per un progetto, uno stack e un ID release specificati. Utilizza lo stesso metodo di sola lettura della finestra di dialogo di deployment della Console. Il codice di uscita è diverso da zero in caso di rifiuto.

### `omnitron ping` {#omnitron-ping}

Verifica se il demone è attivo. Codice di uscita `0` = attivo, diverso da zero =
inattivo.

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
| `omnitron service install --prepare` | Prepara le definizioni di servizio indipendenti per owner/backend senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione installata dell'owner separatamente dal guardian/backend selezionato |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e conserva il predecessore. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. Installazione e avvio richiedono la verifica esatta. |
| `omnitron service uninstall` | Arresta il demone supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta supervisionando il processo e cosa riporta |

La preparazione imposta per entrambi i ruoli il runtime sigillato selezionato come predefinito. `--owner-runtime`
seleziona un altro owner già installato e verificato tramite il suo SHA-256 completo. Il suo eseguibile
nativo e le capacità dichiarate devono soddisfare il backend selezionato. Installa
con lo stesso hash dell'owner, lo stesso hash del backend selezionato e lo stesso ambito di servizio dopo l'arresto
revisionato. Ripeti `service install --prepare` mentre è arrestato per esaminare diversi
ruoli installati. Il piano salvato deve continuare ad appartenere alla stessa istanza, directory di
esecuzione, ambito e agli stessi servizi nativi; il suo ambiente privato convalidato viene preservato
esattamente, inclusi i segreti assenti dalla shell corrente. Record salvati non validi
rifiutano la preparazione. L'installazione mantiene la corrispondenza rigorosa dei ruoli sotto il lock delle
operazioni del runtime e richiede processi arrestati e servizi nativi quiescenti; la sola
assenza di un PID non è sufficiente. Non arresta i servizi, non sceglie un fallback e non
aggiorna automaticamente le capacità di un vecchio owner. Gli aggiornamenti del solo backend usano `backend upgrade` e mantengono
l'owner corrente.

| Piattaforma | Cosa viene scritto |
| ----------- | ------------------ |
| macOS | LaunchAgent in `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unità utente systemd in `~/.config/systemd/user/omnitron-daemon.service` |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono il loro
significato abituale. Un `omnitron down` controllato esce con codice 0 e rimane arrestato; un
crash o un `SIGKILL` terminano in modo anomalo e vengono riavviati
(`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure`
su systemd). Installare il servizio non ti impedisce di usare `down`.

In modalità accoppiata, il supervisore esegue lo stesso `daemon-entry.js` di cui `omnitron up`
esegue il fork — un unico percorso di codice del demone con due launcher — e tale entry
point mantiene una guardia PID a istanza singola, quindi i due non possono mai effettuare il bind
contemporaneamente.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente aggiorna
i relativi contesti esbuild esistenti prima del lancio. Un'installazione di pacchetti riparata viene
risolta nuovamente anche quando i file sorgente dell'applicazione non sono cambiati. CLI e RPC
segnalano il successo solo per le applicazioni confermate online; ispeziona un avvio fallito o
in corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm del workspace consumer e il lockfile di distribuzione |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e osservalo; `--stack <name>` abilita l'aggiornamento delle applicazioni locali osservate |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia un working tree locale fermo sull'infrastruttura revisionata e continua l'osservazione. Aggiungi `--no-watch` per una singola esecuzione. |
| `omnitron sdk status [--stack <name>]` | Verifica gli import e mostra la sorgente attiva. Per uno stack, confronta i suoi output SDK e le generazioni correnti dell'owner con le ricevute di aggiornamento registrate. Supporta `--json` globale. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la prossima selezione di sviluppo richiede uno snapshot di ripristino. Ometti `--check` per conservarlo mentre i consumer sono in servizio. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un avvio SDK registrato rispetto all'owner. Ometti `--check` per confermare un avvio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer fermi, revisiona i file correnti. `--review <digest>` accetta lo stato revisionato e mantiene nella cronologia il precedente tentativo incerto. |
| `omnitron sdk registry` | Ripristina l'installazione congelata dal registry |
| `omnitron sdk vendored` | Ripristina gli archivi SDK committati e ne verifica l'integrità del lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte SDK conservati e i binding delle dipendenze senza ricompilare né reinstallare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è locale alla macchina.
Il watcher viene eseguito in foreground con `sdk dev`; salvare la selezione non
crea un watcher in background. Mantieni il comando in esecuzione oppure riprendilo dopo l'uscita.

`recover` richiede una transizione conservata con proprietà dei file verificata e applicazioni
sorgente ferme. Con `--stack`, verifica anche lo stack locale specificato. Si rifiuta
di sovrascrivere modifiche non correlate o output la cui proprietà non sia stata registrata
prima di una build o di un'installazione interrotta. Il ripristino recupera byte e binding;
non riavvia le applicazioni né certifica che siano pronte. Ispeziona `sdk status`
e lo stato dello stack revisionato prima di riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli input correnti della build
Turbo, il producer Node nativo e i digest di output. Segnala una build aggiornata solo
quando corrispondono al checkpoint di build salvato. Sorgenti o dipendenze modificati, una
build incompleta o un checkpoint precedente richiedono `sdk dev` per ricompilare; l'ispezione
non installa, non compila e non riavvia mai le applicazioni.

L'osservazione dell'SDK utilizza Xec Loader per il monitoraggio del filesystem. A partire da Omnitron 0.4.9, le directory osservate e i file condivisi seguono il grafo dei task Turbo; gli input Turbo decidono se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi generatori e configurazione condivisa. Root di osservazione non supportate o illimitate producono un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono aggregate e le modifiche apportate durante una build vengono elaborate in seguito. L'output generato e le dipendenze installate non attivano un ciclo di ricompilazione. L'annullamento chiude i watcher e attende il completamento della build attiva.
Vedi [sviluppo SDK locale e distribuzioni su registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un singolo repository con molti stack nominati. Registra il repository
una sola volta; le configurazioni nelle sottodirectory contribuiscono con gli stack a quell'owner. Vedi
[progetti e stack](./projects.md) per la composizione e il consolidamento sicuro.

| Comando | Effetto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione possedute |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; `--registration` opzionale preserva un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto opzionale, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta `--json` globale |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Rimuove la registrazione (non elimina i file) |
| `omnitron project scan` | Analizza i bootstrap delle app e segnala i relativi requisiti infrastrutturali |

Alias: `omnitron proj` funziona allo stesso modo di `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente con nome all'interno di un progetto (valori
tipici: `dev`, `staging`, `prod`). Gli stack delimitano l'ambito dei deployment e
dell'infrastruttura a un sottoinsieme delle app del progetto.

| Comando | Effetto |
| ------- | ------- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack di tutti i progetti (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgola o `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack>` | Stato per singola app all'interno dello stack |
| `omnitron stack progress <project> [stack]` | Ultima osservazione di trasferimento remoto per stack, nodo e app, inclusi il relativo ID operazione e l'eventuale ID release |
| `omnitron stack diagnose <project> <stack>` | Verifiche dei prerequisiti in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Anteprima o conferma da parte dell'amministratore delle [osservazioni dei container preservati](#revalidate-local). Lascia le applicazioni arrestate o in esecuzione così come trovate. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Anteprima o conferma da parte dell'amministratore di un [ricaricamento Lua del gateway locale](#reload-local-gateway) su uno stack locale in esecuzione da working tree con container preservati. |
| `omnitron stack prepare-release <project> <stack> <release>` | Recupera una release mancante dallo store configurato, verifica l'ammissione del target e prepara gli archivi su uno stack locale |
| `omnitron stack start <project> <stack> [--release <id>]` | Avvia lo stack. Una release esplicita diventa la selezione locale persistente. Gli avvii successivi la riutilizzano. |
| `omnitron stack start <project> <stack> --working-tree` | Avvia uno stack locale arrestato dal suo sorgente registrato e ne cancella la selezione della release. Gli stack solo-release rifiutano questa opzione. |
| `omnitron stack resume <project> <stack>` | Riprende la release mantenuta sui nodi in un arresto del cluster confermato. I risultati parziali e non confermati terminano con codice di uscita diverso da zero. Ispeziona ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. Il comportamento predefinito arresta le applicazioni e i container, mantenendo i volumi. Aggiungi `--keep-infrastructure` per arrestare le applicazioni preservando i container e la proprietà. Usa la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli di runtime (container, porte) |

Un arresto di manutenzione limitato alle sole applicazioni disabilita inoltre la
ripresa automatica delle applicazioni e preserva la release selezionata. Un riavvio
del backend o dell'owner non la riavvia automaticamente; usa un `stack start`
esplicito. Entrambe le modalità di arresto condividono gli stessi permessi, la stessa
revisione, la stessa barriera di esecuzione e le stesse ricevute per nodo. Un nodo
remoto legacy che non può confermare la conservazione blocca la preparazione invece
di ricevere un fallback distruttivo. Vedi [arresti confermati dello stack](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container tornano in stato integro ma la loro generazione osservata
è cambiata, un amministratore può esaminare le evidenze sul backend in esecuzione.
Ciò richiede uno stack locale registrato che possieda la propria infrastruttura,
un'allocazione mantenuta e un'approvazione esistente per l'avvio in modalità preserve.

```bash
omnitron --json stack revalidate sample dev
```

Confronta il progetto, lo stack, gli ID dei container e le modifiche nell'anteprima.
Ispeziona `data.launch` prima di decidere se confermare.

| Cosa è cambiato? | `data.launch` | Effetto della conferma |
| --- | --- | --- |
| L'approvazione corrisponde ancora | `unchanged` | L'approvazione di avvio salvata rimane valida. |
| Differisce solo l'osservazione nativa | `renew` | Omnitron rinnova l'approvazione utilizzando tale osservazione. |
| L'avvio precedente non può essere riprodotto dalle nuove evidenze | `separate-review-required` | Il monitoraggio riceve la nuova osservazione. L'avvio salvato rimane invariato. |

Se l'avvio richiede una propria revisione, ispezionalo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Per confermare, passa il `data.digest` esatto a
`omnitron stack revalidate sample dev --review <digest>`. Questo ispeziona
nuovamente i container. Un container sostitutivo oppure una modifica di owner,
configurazione o binding di ingress blocca la conferma. Nessuno dei due passaggi
avvia applicazioni, esegue il provisioning di container, seleziona una release o
esegue migrazioni.

### Ricaricamento di un modulo Lua del gateway locale {#reload-local-gateway}

Su uno stack locale da working tree in esecuzione e con proprietà indipendente
dotato di un container gateway preservato, un amministratore può revisionare e
ricaricare un singolo file `lua/*.lua` esistente (permessi `0644`) modificato tra
due commit Git distinti a 40 caratteri senza arrestare le applicazioni né sostituire
il container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'anteprima legge entrambi i commit dagli oggetti Git locali, verifica che HEAD,
l'indice Git e i file montati attivamente corrispondano a `--to`, convalida i
quattro mount in sola lettura del gateway (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) e restituisce `operation: "reload"` (oppure `"adopt"`
quando un ricaricamento confermato in precedenza attende soltanto la riconciliazione
del monitoraggio) insieme a un `digest` SHA-256 a 64 caratteri. Conferma con
`--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Il ricaricamento verifica la configurazione OpenResty, registra una ricevuta privata
di intento in `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, invia un
singolo segnale `HUP`, attende i worker sostitutivi sotto lo stesso processo master
e rinnova l'approvazione di avvio salvata solo quando `launch` è `renew`. Se la
conferma RPC viene persa durante l'operazione, la CLI termina con codice di uscita
diverso da zero e `outcome: "unknown"` e non ritenta automaticamente; ispeziona lo
stack ed esegui nuovamente l'anteprima prima di intraprendere un'altra azione.

### Riavvio con infrastruttura preservata {#restart-with-preserved-infrastructure}

Per una release mantenuta, ispeziona l'avvio con preservazione prima dell'esecuzione:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Dopo l'arresto revisionato, usa il digest restituito per quell'avvio esatto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

L'avvio con preservazione ricontrolla l'ammissione della release e le evidenze
dell'infrastruttura nativa. Salta il provisioning, il setup, le migrazioni, il
caricamento di file statici e il provisioning dell'ambiente; una mancata
corrispondenza rifiuta l'avvio. Una modifica del runtime o del percorso di
installazione può invalidare il digest precedente, richiedendo una nuova revisione.

`stack stop --keep-infrastructure` seleziona in modo persistente la politica di
preservazione. Un avvio semplice o un avvio automatico non può sostituirla
silenziosamente con la riconciliazione. `--infrastructure reconcile` esplicito è
un'operazione di provisioning, setup e migrazione soggetta a revisione separata.
Vedi [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership)
per il confine di responsabilità.

Prima di un primo avvio o dopo aver modificato un ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Lo stesso report appare sotto **Stacks → Diagnose** nella Console. Il formato JSON
include `checkedAt`, `durationMs`, `status`, `checks` strutturati e la copertura
esplicita `deferred`. Il codice di uscita `0` indica che le verifiche dei prerequisiti
sono state superate, eventualmente con creazione/download pianificati; `1` indica
che sono stati rilevati elementi bloccanti; `2` indica che le evidenze sono
incomplete o che la richiesta è fallita. Una verifica dei prerequisiti superata non
certifica le migrazioni del database né l'avvio delle applicazioni. Non viene
eseguito alcun provisioning né alcuna migrazione.

Le verifiche Docker locali includono la proprietà dei container dichiarati, le
modifiche alle specifiche, lo stato di salute, la disponibilità di immagini e volumi
con nome, i bind mount e i conflitti di porte sull'host. Le verifiche sull'host di
destinazione remoto rimangono esplicitamente incomplete; `infra inspect` e
`node check` forniscono evidenze complementari. La configurazione del progetto
corrisponde alla configurazione caricata dal daemon; ricaricala dopo aver modificato
i file di configurazione del progetto.

### Spostamento di uno stack arrestato su un nodo revisionato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce le dichiarazioni di deployment portabili sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione pubblica dell'host e i digest delle unità per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni dell'host revisionate utilizzando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i subaddress Monero mainnet emessi rispetto a un wallet utilizzando impronte con salt lette dallo standard input. |
| `omnitron stack select-placement <project> <stack>` | Revisiona la release e il destinatario di uno stack arrestato. Passando il digest restituito a `--review` si registra tale posizionamento. |

Una decisione di posizionamento identifica la destinazione. Verifica lo stato di
salute del runtime e i dati dell'applicazione dopo il lancio. [Ciclo di vita della release](./releases.md)

## Ciclo di vita delle app {#app-lifecycle}

`omnitron watch` controlla l'osservazione dei sorgenti per una applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione, `omnitron watch suspend <app>` per sospenderla mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per modifiche future.

Questi comandi accettano un argomento `[app]`. Senza specificare alcuna app,
operano su **tutte** le app gestite.

`start`, `stop` e `restart` usano l'output testuale nella versione 0.4.9. Rifiutano
`--json` e `OMNITRON_OUTPUT=json` prima di avviare un'azione. Usa `omnitron list --json`
per ottenere un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------- |
| `omnitron start [app]` | Avvia un'app con nome tramite il daemon in esecuzione. Un avvio sull'intera flotta può anche avviare un daemon fermo. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica un'applicazione supervisionata con nome un processo figlio alla volta. Le applicazioni classiche vengono riavviate. L'attuale comando globale invoca un riavvio completo. |

Usa un nome completo dell'applicazione come `omnitron start project/test/api` o `omnitron stop project/test/api` per limitare la richiesta a un singolo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di lancio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede che l'operatore selezioni il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal rispettivo progetto e stack corrispondente. Se un comando start con nome non riesce a raggiungere il daemon, termina con un errore. Avviare il daemon con `omnitron up` può anche avviare gli stack configurati. Usa `omnitron stop all` per indirizzare ogni applicazione gestita. Queste operazioni richiedono un daemon reattivo. Start e stop segnalano un errore di connessione con un codice di uscita diverso da zero. Nella versione 0.4.9, restart può restituire il codice di uscita 0 dopo aver segnalato un daemon non disponibile; conferma lo stato osservato dell'applicazione invece di fare affidamento solo su quel codice di uscita. Se la connessione cade dopo l'invio della richiesta, ispeziona `omnitron list` prima di ritentare. Usa `omnitron down` per un arresto esplicito del daemon.

Un comando `stop` con nome controlla il gruppo di processi corrente; **non** rende
persistente un'esclusione dell'applicazione in uno stack abilitato. Un successivo
avvio dello stack o un ripristino all'avvio del sistema può avviare nuovamente tale
applicazione. Non utilizzare una ricevuta di arresto riuscita come garanzia che una
porta o l'identità di un workload resti disponibile per una sostituzione. `stack stop`
registra un intento persistente per l'**intero stack**; non sostituisce l'esclusione
di una singola applicazione mentre le sue app sorelle rimangono attive. Il
[contratto di proprietà con ambito](./backend-handoff.md#owner-compatibility) fornisce
la barriera di livello inferiore, ma il ciclo di vita pubblico per singola applicazione
non espone ancora tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una riga per app, poi una per ogni processo della topologia |
| `omnitron status` | Panoramica a livello di daemon (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione dell'ecosistema risolta |
| `omnitron init [--force]` | Scrive uno starter nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma o `--force` esplicito. |
| `omnitron init --existing --check` | Visualizza in anteprima le dichiarazioni del framework e la configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota di applicazione e stack per la registrazione. |

Annullando il prompt di sovrascrittura con Ctrl+C si preserva la configurazione esistente e si esce con stato `130`. La sostituzione non interattiva richiede `--force`. A partire da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano capacità indipendenti per un nuovo [starter di progetto](./projects.md#choose-a-project). Per i workspace esistenti, segui la [procedura guidata di registrazione](./projects.md#bring-an-existing-project).

**Interpretazione delle righe figlie di `omnitron list`.** Ogni riga indentata rappresenta una voce della topologia dei processi dell'app, e due delle sue colonne comunicano qualcosa che un singolo numero non può esprimere.

Una voce di pool — che dichiara `instances > 1` — esegue diversi processi e la riga stampa uno dei loro pid, quindi stampa anche il conteggio dei worker attivi: `transform (worker) ×2`. Quando tale conteggio si discosta da quanto dichiarato dalla topologia, viene mostrato come `×1/2` in giallo; `doctor` segnala la stessa discrepanza come risultato dell'analisi.

`RST` mostra `-`, non `0`, quando nulla tiene traccia dei riavvii di quella riga. Il supervisor mantiene un conteggio dei riavvii per singolo figlio, e un pool non è un figlio del supervisor, quindi per una riga di pool l'indicazione corretta è che non viene tracciato. `0` farebbe sembrare identici "mai riavviato" e "non conteggiato".

`UPTIME` è l'uptime del processo il cui pid è stampato sulla riga, non quello dell'app. Un figlio riavviato un'ora fa sotto un'app attiva da una settimana mostrerà un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector delimitati della sezione **System** di Console. Un nodo specificato per nome viene interrogato attraverso la mesh autenticata. Il JSON include il target, la tempistica di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per verificare gli errori per singolo collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio host troppo avanti. Il JSON contiene comunque ogni misurazione riuscita.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, ogni applicazione segnalata online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout di trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia dei deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi owner e guardian del backend indipendenti. Consulta [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per preparazione, ripristino da crash, ambito di sistema e limiti di guasto dell'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Segue i log in coda. Ometti `[app]` per leggere il log del daemon stesso.

| Opzione | Effetto |
| ------ | ------ |
| `-f, --follow` | Trasmette in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Una severità minima per `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
| `-g, --grep <pattern>` | Filtra tramite espressione regolare sul messaggio |
| `--file` | Legge dai file di log (fallback automatico quando il daemon è offline) |
| `--node <name-or-id>` | Legge i record replicati da un nodo remoto registrato; non ricorre mai ai file locali |

Usa l'handle completo dell'applicazione per la diagnostica in produzione:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` risolve un nome di nodo o un prefisso ID univoco tramite il registro e utilizza lo stesso contratto `OmnitronLogs.streamLogs` di Console. `--node` e `--file` si escludono a vicenda. Ometti `--node` per la macchina locale. L'output JSON registra sorgente e nodo; un risultato vuoto non dimostra che non sia avvenuta alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard TUI in tempo reale — applicazione da terminale che mostra CPU / RSS / conteggi dei riavvii per processo in tempo reale. Esci con `q`.

### `omnitron health [app]` {#omnitron-health-app}

Report di stato composito dagli indicatori `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot dei contatori attuali di CPU / memoria / latenza / RPC.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata e la disponibilità HTTP/TCP. Un processo attivo o un HTTP 200 non possono prevalere su un controllo applicativo fallito. Senza un nome app, include ogni applicazione locale e l'infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per ottenere lo stesso report strutturato. Sia la modalità leggibile sia quella JSON escono con stato 1 quando un qualsiasi controllo risulta degradato o non integro; l'output JSON conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Esegue la scansione di Docker + SSH sugli host noti alla ricerca di processi gestiti da Omnitron non ancora presenti nel registro. Utile durante la migrazione di una flotta esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in esecuzione. Il nome del processo è obbligatorio; le applicazioni classiche e i processi singleton non possono essere ridimensionati. Il conteggio deve essere un intero sicuro positivo. Un pool fisso accetta da 1 fino al valore configurato di `maxInstances` (la dimensione dichiarata quando non è configurato alcun massimo). Un pool automatico mantiene la dimensione iniziale dichiarata come minimo e utilizza il massimo configurato, oppure quattro volte la dimensione iniziale se omesso.

Ciò modifica l'appartenenza a runtime fino al riavvio. Non riscrive la configurazione dell'applicazione; il riavvio ripristina la dimensione dichiarata e lo scaling automatico rimane attivo. Il risultato riporta il conteggio osservato del pool selezionato. Per gli agent, `omnitron --json scale <app> <count> --process <name>` restituisce la richiesta, l'osservazione e `lifetime: "until-restart"`. Se una richiesta inviata va in timeout o il suo esito è sconosciuto, ispeziona quel pool prima di riprovare.

L'owner deve annunciare `processPoolResize@1`. Un owner precedente rifiuta la richiesta senza modificare l'applicazione. Aggiornare solo il backend non aggiunge questa capacità a un owner in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un unico passaggio sull'intera installazione, che segnala i problemi insieme alle evidenze che li identificano e al comando che li risolve.

Legge direttamente il database anziché passare dal daemon, perché un daemon il cui schema è andato perduto continua comunque a rispondere perfettamente alle RPC.

**Cosa esamina.** L'`id` di ogni risultato inizia con l'area di provenienza, quindi questa tabella corrisponde esattamente all'elenco usato dall'output:

| Area | Cosa controlla |
| ---- | ---------------- |
| `daemon` | Se risponde, quanto velocemente, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | Le app gestite e i rispettivi sotto-processi, e le porte che dichiarano rispetto alle porte su cui rispondono |
| `disk` | Spazio libero sul filesystem dell'istanza e stato di RAID Linux o NVMe. [Ispeziona un avviso di archiviazione](./diagnostics.md#host-storage-health). |
| `infra` | Container infrastrutturali, il loro stato di salute, le porte pubblicate e i container scollegati dallo stack |
| `db` | Raggiungibilità, le tabelle necessarie al daemon, migrazioni pendenti e una tabella gonfia anziché semplicemente grande |
| `build` | Sorgenti più recenti dell'output di build, sorgenti mai compilati e un daemon più vecchio della build che sta eseguendo |
| `webapp` | Se la console è servita e se il suo proxy raggiunge il daemon |
| `logs` | Un singolo messaggio che domina gli errori della giornata; ripetizioni dominanti pur senza un singolo messaggio prevalente; righe archiviate due volte; un'operazione ritentata senza limite |
| `alerts` | Regole di allerta abilitate la cui espressione non può mai attivarsi |
| `metrics` | Se arrivano effettivamente letture di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file anziché dal daemon |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il daemon è raggiungibile dall'esterno di questo host |
| `doctor` | Un controllo che è fallito per conto proprio, affinché una lacuna non resti mai silenziosa |

| Opzione | Effetto |
| ------ | ------ |
| `--json` | Output leggibile automaticamente (vedi sotto) |

Il codice di uscita è `1` quando qualsiasi risultato ha severità `error`, quindi funziona come gate CI.

**Cosa significa "nessun problema rilevato".** Un controllo che non può essere eseguito viene segnalato separatamente rispetto a uno che è stato eseguito senza rilevare nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca cinque controlli con sé e un daemon che non risponde ne blocca sette. Senza quella sezione, una lacuna silenziosa e un risultato pulito verrebbero stampati in modo identico, indirizzando l'operatore in direzioni opposte.

In `--json` la stessa distinzione è espressa da due campi:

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

`ok` significa "non è stato trovato nulla"; `complete` significa "tutto è stato esaminato". Un gate che legge solo `ok` non è in grado di distinguere un'installazione sana da una non esaminata.

I risultati riportano un `id` stabile — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` e così via. Una voce `skipped` indica l'id sotto cui il relativo controllo avrebbe segnalato il risultato, oppure `prefix.*` dove un controllo ne segnala diversi.

È utile conoscere `project.config-unloadable` prima di averne bisogno: il daemon rifiuta di avviarsi con una configurazione che non riesce a caricare, anziché avviarsi senza app, quindi questo risultato corrisponde a ciò che ti avrebbe segnalato un `omnitron up` fallito nella directory di quel progetto. Il controllo legge i file anziché interrogare il daemon, perché un daemon che mantiene una configurazione caricata ore prima non può dirti se il file è stato modificato nel frattempo.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app — servizi esposti, ripartizione della memoria, richieste pendenti.

| Opzione | Effetto |
| ------ | ------ |
| `--graph` | Renderizza il grafo delle dipendenze DI attivo invece di memoria/servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un token + la relativa chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinito `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono analizzati come JSON quando hanno l'aspetto di JSON, altrimenti come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'app (dopo l'unione degli override di progetto / stack / per-app).

## Daemon remoti {#remote-daemons}

Usa gli stessi [controlli di ruoli e processi](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Rimuove la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias>` | Ispeziona i ruoli in esecuzione, le osservazioni dell'owner e i processi dell'applicazione |

## Operazioni sulla flotta {#fleet-operations}

Aggrega su tutti i nodi remoti (e sul daemon locale).

| Comando | Effetto |
| ------- | ------ |
| `omnitron fleet status` | Stato dell'intera flotta |
| `omnitron fleet health` | Salute dell'intera flotta |
| `omnitron fleet metrics` | Metriche aggregate su tutta la flotta |

Per un sistema Linux registrato, segui [distribuzione e transizione](./cluster.md#linux-system-delivery).
Per gli asset applicativi, consulta [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------ |
| `omnitron cluster status` | Autorità confermata, motivazione, freschezza del lease, epoch e operazioni isolate per destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente come amministratore |

Le operazioni di cluster richiedono `cluster.enabled: true` nella configurazione del daemon.

## Segreti (crittografati a riposo) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------- |
| `omnitron secret set <key>` | Memorizza un segreto tramite input nascosto da terminale o da stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decifrato |
| `omnitron secret list` | Elenca tutte le chiavi (valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |

Il daemon memorizza una busta crittografata nel proprio archivio di stato SQLite; il precedente
`~/.omnitron/secrets.enc` è una sorgente di migrazione legacy. Un daemon in esecuzione detiene
la proprietà delle scritture nel vault. Una scrittura RPC rifiutata non ripiega mai sulla modifica dei relativi file.

Ometti il valore per inserirlo senza eco in un terminale, oppure forniscilo da una sorgente
sicura su stdin. L'input è limitato a 64 KiB; viene rimosso un singolo LF o CRLF finale.
L'input vuoto e le sorgenti posizionali/`--stdin` in conflitto vengono rifiutati. I valori
posizionali rimangono compatibili, ma emettono un avviso perché la cronologia della shell e gli argomenti
del processo possono esporli. `secret get` stampa deliberatamente il valore; usalo
solo quando tale output è intenzionale.

Mantieni i riferimenti nella configurazione del progetto, ad esempio
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano
quale applicazione riceve il valore. Non inserire credenziali nei file sorgente,
nei bundle frontend o negli argomenti dei comandi. La crittografia a riposo non elimina la
necessità di proteggere la passphrase del vault, i backup dello stato e l'account dell'host.

Il deployment remoto invia la configurazione risolta e l'ambiente di migrazione attraverso
il canale stdin SSH di Xec, invece di incorporare le credenziali negli argomenti dei comandi.
Il lease di deployment esistente continua a delimitare tali operazioni. La configurazione del nodo
viene materializzata in file privati (0600) in modo che le applicazioni possano riavviarsi indipendentemente
dal controller; un amministratore di quell'host può leggerla. L'output della migrazione
utilizza il redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare
esse stesse i valori dei segreti. Le migrazioni fallite o interrotte non vengono ritentate
automaticamente: ispeziona il relativo registro prima di decidere se eseguirle di nuovo.

## Deployment {#deployment}

### Deployment e rollback dello stack {#stack-deployment-and-rollback}

Distribuisci una release compilata con `omnitron stack start <project> <stack> --release <id>`.
Il ritorno a una release precedente utilizza lo stesso workflow con l'ID precedente
esaminato. Continuano ad applicarsi l'ammissione, i controlli di trasferimento applicabili e la readiness. Per uno stack locale, consulta [Fissare uno stack locale](./releases.md#pin-a-local-stack) per la preparazione, il passaggio controllato e il rollback.

`omnitron deploy app` e `omnitron rollback` sono rifiuti mantenuti: terminano con un codice
diverso da zero senza modificare le applicazioni. Il loro precedente percorso per-app poteva riavviare
il codice corrente ma non poteva installare una versione richiesta o ripristinare un artefatto
precedente. Anche le corrispondenti mutazioni RPC rifiutano l'operazione prima che avvengano modifiche al database o ai processi.
Nessun rollout rolling, blue-green o canary è implicito nell'accettazione di
un'etichetta di strategia in un record storico.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila l'artefatto di un'applicazione senza distribuirlo né avviarlo. Per compilare una release
con commit sorgente, manifest e gate, usa `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per lo stack in
esecuzione. Comando di primo livello; nessun flag.

## Infrastruttura {#infrastructure}

Gestisci i container di infrastruttura (Postgres / Redis / MinIO /
personalizzati) forniti in base a `omnitronConfig.infrastructure` di ciascuna app.

| Comando | Effetto |
| ------- | ------- |
| `omnitron infra up` | Esegue il provisioning e avvia tutti i servizi infra |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente e preserva i relativi volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host, oppure risolve uno stack registrato e ne mostra i container locali o le osservazioni remote per nodo. [Lettura dell'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log di uno o di tutti i servizi infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue SQL una volta. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--dry-run]` | In un ecosistema standalone, risolve le applicazioni selezionate negli script di migrazione dei pacchetti ed esegue ogni pacchetto una volta in ordine di dipendenza. Visualizza un'anteprima dei pacchetti con `--dry-run`. Uno script che fallisce interrompe la sequenza e identifica la relativa applicazione. |
| `omnitron infra reset --yes` | Ricrea i container posseduti utilizzando i volumi esistenti. |

Le mutazioni dirette dell'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack con nome, utilizza il ciclo di vita del progetto e dello stack per eseguire il provisioning o rimuovere i container. Un nodo registrato richiede l'ammissione tramite il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la proprietà e utilizzano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------- |
| `omnitron pipeline check <file>` | Convalida offline una definizione JSON e il relativo grafo delle dipendenze. |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON o sostituisce la sua revisione esaminata senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline run <id> [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output]` | Ispeziona passaggi, tentativi, stato e facoltativamente l'output conservato |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende l'esecuzione posseduta |

Tutti i metodi RPC delle pipeline richiedono `admin`. I parametri sono dati, non sostituzioni di sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero per il comando status. Consulta [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------- |
| `omnitron backup create [database]` | Esegue il backup di un database oppure, senza argomenti, di ogni database di stack provisionato localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto corrente degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Ispeziona i database degli stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del demone su questo host |
| `omnitron backup list` | Elenca i backup con il relativo ID, stack, target e bucket |
| `omnitron backup restore <id>` | Ripristina verso l'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un database, `all` (tutti i database) o una passata `full` |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, l'ultimo esito e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per escludere un database locale da una passata ricorrente `all` o `full`, configura una
[esclusione pianificata di database](./configuration.md#scheduled-database-exclusions)
sul demone proprietario della relativa pianificazione. `omnitron backup schedules` identifica
i database disponibili esclusivamente per il backup manuale. Il suo output JSON include i valori
`scheduledDatabaseExclusions` caricati e i `excludedDatabases` di ciascuna passata. Un comando manuale
`omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Utilizza esplicitamente progetto e stack per i backup delle risorse. L'infrastruttura mantenuta
attiva mentre i writer applicativi sono fermi rimane indirizzabile. Il demone verifica la
proprietà del container e utilizza il suo ID immutabile. L'indice degli archivi registra il
progetto, lo stack e il bucket; un ripristino rifiuta un'origine non disponibile anziché
scegliere un altro stack. Gli archivi legacy privi di metadati di origine richiedono esattamente
un target locale idoneo. Gli archivi di oggetti legacy fanno riferimento al bucket `storage`.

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

Una passata `full` segnala ciascun target in modo indipendente, inclusi gli inventari di bucket
non dichiarati e gli eventuali errori. Copre le risorse di cui è stato eseguito il provisioning sul demone ricevente;
non contatta automaticamente i demoni remoti. L'inventario dei bucket MinIO proviene dai
`buckets` dichiarati dallo stack. L'acquisizione esplicita di artefatti può specificare un altro
bucket sullo stesso servizio provisionato.

I contenuti degli oggetti fluiscono attraverso la pipeline di backup condivisa con concorrenza limitata.
Ciascuna operazione possiede una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi sull'host. Uno snapshot viene pubblicato solo dopo il trasferimento e la convalida
dell'archivio. Modifiche all'inventario durante la copia, nomi di oggetti non supportati e nomi
che collidono su un filesystem portabile causano un errore esplicito.

Questi archivi di oggetti preservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Una passata completa non costituisce uno snapshot atomico tra i servizi.
Metti in quiescenza i writer quando è richiesta la coerenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare i writer.

I dump dei database utilizzano un file di staging privato e una scadenza unica per il processo locale,
la compressione, la scrittura su file e la pubblicazione. Il budget predefinito per il trasferimento del database è di
30 minuti per dump o ripristino. Configuralo su ciascun demone, come descritto in
[politica di backup dei database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory che lo contiene vengono sincronizzati prima che venga confermata la riuscita della pubblicazione. Se la pubblicazione
o l'indicizzazione non possono essere confermate, viene conservata una destinazione completa e l'errore
indica il nome del file e l'incertezza. Ispeziona quel percorso e l'indice dei backup prima di
ripetere l'operazione.

I record storici `.meta.json` vengono rimossi solo dopo che l'indice SQLite conferma in modo durevole
la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o una
rimozione del file non riuscita conserva l'origine per un tentativo successivo. Questo protegge l'indice;
non verifica che un archivio possa ripristinare i dati della propria applicazione.

Le richieste non riuscite, l'acquisizione parziale e una passata di acquisizione vuota restituiscono un codice di
uscita CLI diverso da zero. Le mutazioni di ripristino e pianificazione richiedono una conferma positiva.
I comandi di lettura distinguono i dati diagnostici mancanti da un indice vuoto e mostrano comunque
gli stack non coperti quando non esistono backup o pianificazioni. Una passata pianificata precedentemente
fallita rimane come avviso in un'interrogazione di stato altrimenti riuscita.

`omnitron backup schedules` segnala il budget effettivo di trasferimento del database accanto
alle pianificazioni e ai relativi ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto corrisponde a un'operazione fallita, mai a un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file di avvio personali di `psql` e si fermano al primo errore SQL.
Né un errore SQL né un timeout eseguono il rollback delle istruzioni già applicate al target:
il ripristino non è una singola transazione. Mantieni fermi i writer e ispeziona la destinazione prima
di decidere se eseguire nuovamente il ripristino o recuperare i dati in un altro modo.

L'uscita di un client Docker locale non dimostra che il relativo comando all'interno del container si sia
arrestato. La pipeline segnala la pulizia non risolta anziché dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo demone;
i trasferimenti S3 e gli archivi Tor hanno limiti separati. Gli override per singolo database e la
terminazione verificata dell'exec nel container non sono implementati.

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
che è stata ispezionata. Una revisione obsoleta fallisce senza recuperarne una più recente né
ripetere l'azione.

`reconcile` osserva la stessa esecuzione; non ripete mai un dump o un ripristino.
`cancel` chiede al proprietario di arrestare quel tentativo e attende la relativa conferma limitata nel tempo.
Una riconciliazione riuscita può restituire un backup **fallito**: ciò significa che è stato confermato
l'arresto della sua esecuzione, non che sia stato creato un archivio. Un esito non completato o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta completa
nell'errore JSON. Un tentativo non revisionato mantiene il proprio claim sulla risorsa. Nessuno dei due comandi promuove
un archivio incompleto né inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggi il relativo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` significa che la scadenza è trascorsa
e l'esecuzione richiede ancora la riconciliazione. L'UUID dell'operazione collega la ricevuta alla
diagnostica del demone con la fase di trasferimento e il conteggio dei byte dell'archivio. Nelle build precedenti,
consulta la passata pianificata corrispondente o l'errore del demone quando una ricevuta segnala soltanto `BACKUP_FAILED`.

### Revisionare un backup sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può utilizzare `omnitron backup acknowledge`
per consentire un nuovo backup senza affermare che il precedente sia riuscito, fallito o terminato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, il motivo, il timestamp e la revisione esaminata nella
ricevuta originale. Il suo stato rimane `unknown`; non vi è alcuna prova di completamento né un
archivio certificato. Gli archivi esistenti e i file di staging non risolti rimangono intatti. Il vecchio ID operazione
non può essere eseguito nuovamente. Un **nuovo** ID di backup può acquisire il claim sul database, mentre il ripristino
e altri effetti su quella risorsa rimangono bloccati finché la riconciliazione nativa non conferma che la vecchia
esecuzione si è arrestata o è assente. Il controller rifiuta la revisione finché è ancora proprietario del tentativo
o sta preparando un passaggio di consegne del runtime. `backup operations` continua a mostrare i tentativi sconosciuti revisionati.

Un codice di uscita pari a zero conferma soltanto che la revisione è stata salvata. Dopo una risposta interrotta,
ispeziona la ricevuta originale invece di ripetere la decisione con una revisione più recente.
L'annullamento e la riconciliazione mantengono i propri controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` utilizza lo stesso journal delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita, un arresto pulito del
proprietario registrato con evidenza dei processi nativi e un runtime selezionato che supporti la revisione dei backup.
Il comando **non** arresta i servizi autonomamente. Prepara la finestra di manutenzione e il rollback prima di seguire
questo percorso; il normale comando online non richiede alcun arresto su un controller compatibile.

Una volta registrata una revisione, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non sia in grado di preservarne la cronologia e la restrizione di ripristino.
Il rollback deve mantenere un backend compatibile, anche qualora le release applicative o il proprietario
dell'esecuzione tornino alle versioni precedenti. Questa è una decisione di ammissione, non una riparazione
della ricevuta di esecuzione mancante.

Le pianificazioni persistono tra i riavvii del demone; non vengono eseguite mentre il demone è fermo.
L'acquisizione attiva, il ripristino e la retention pianificata bloccano il passaggio di consegne del backend. La preparazione
mette in pausa l'ammissione delle pianificazioni e un passaggio di consegne interrotto riattiva le pianificazioni persistenti.

Omnitron 0.4.9 applica il fencing anche alle operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione dell'archivio è asincrona, pertanto l'eliminazione di file di grandi dimensioni non blocca
le RPC o gli heartbeat. Il ripristino e l'eliminazione di un singolo archivio sono serializzati; archivi indipendenti
rimangono indipendenti. Un'eliminazione viene confermata solo dopo la rimozione dei relativi file e della voce nell'indice.
In caso di errore, ispeziona l'ID segnalato prima di riprovare: i file potrebbero essere già assenti mentre l'indice
conserva una pulizia non completata. L'elencazione non completa mai implicitamente tale eliminazione.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------- |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Scala un deployment |

## Nodi (macchine di infrastruttura) {#nodes-infrastructure-machines}

Registra macchine fisiche o virtuali per operazioni di fleet e
deploy remoti. A differenza dei `remote daemons`, i nodi sono target SSH
che possono eseguire oppure no un daemon.

| Comando | Effetto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodi registrati e ultima connettività osservata. `--json` restituisce gli ID completi in `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (vedi i flag di seguito) |
| `omnitron node update <id> ...` | Aggiorna un nodo |
| `omnitron node remove <id>` (alias `rm`) | Rimuove un nodo |
| `omnitron node check [id]` | Controllo di connettività (tutti i nodi se omesso) |
| `omnitron node ssh-keys` | Elenca le chiavi SSH disponibili in `~/.ssh/` |
| `omnitron node reconcile <node>` | Ispeziona le metriche storiche non verificate; solo amministratori |
| `omnitron node alert-drill <node> [--reconnect]` | Accoda e verifica un [incidente di test contrassegnato](./observability.md#alert-drill) da un worker registrato. Richiede un amministratore. |

Usa `omnitron --json node list` per l'automazione della fleet. Ogni nodo include il proprio ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato null indica che il controller non dispone ancora di alcuna osservazione. Lo stesso comando funziona anche con i controller meno recenti.

Per l'autenticazione tramite chiave SSH, il registro dei nodi conserva un riferimento al file oppure una chiave privata cifrata. La lettura o la modifica di un nodo mostra **Keep stored key** per una chiave inline. La modifica di host, porta o account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault durante l'avvio. Se il vault non è disponibile, la credenziale originale viene mantenuta per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è di sola lettura a meno che non venga specificato `--restore`. Confronta i campioni
sorgente conservati con PostgreSQL utilizzando il timestamp originale, il valore e le etichette
normalizzate. I campioni corrispondenti vengono riutilizzati; i campioni mancanti vengono ripristinati
tramite la transazione di storage durevole di Titan. La sorgente accetta la prova solo dopo tale commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha come valore predefinito `1` e accetta `1..2000`; una pagina contiene al massimo 256 voci
e 2 MiB. L'output JSON include i conteggi, le righe sorgente non risolte e un oggetto
`continuation`. Riprendi i relativi `after`, `through` ed `epoch` utilizzando `--after`, `--through` e
`--epoch`. Dopo un acknowledgement fallito, riprova lo stesso cursore. Ripetere una
riparazione già completata non genera nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo meno recente privo di
voci non verificate risponde come no-op. Per un nodo meno recente con lacune, prepara un
aggiornamento compatibile o un worker di manutenzione revisionato; il comando non esegue silenziosamente
codice SSH. Vedi [riconciliazione storica](./cluster.md#reconcile-historical-metric-receipts).

### Flag di `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obbligatorio | Predefinito |
| ---- | -------- | ------- |
| `--name <name>` | sì | — |
| `--host <host>` | sì | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt di terminale nascosto o lettura da pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, un terminale interattivo mostra un prompt mascherato: **Invio**
trasmette la password o la passphrase della chiave, mentre **Ctrl+C** annulla senza modificare il nodo.
Una pipe viene letta fino a EOF; un singolo LF/CRLF finale viene rimosso, mentre gli spazi vengono preservati.
L'input è limitato a 64 KiB. I segreti non vengono mai passati come argomenti da riga di comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Con `node update`, il segreto appartiene al metodo di autenticazione registrato del nodo a meno che
`--ssh-auth` non lo modifichi esplicitamente. Pertanto, un nodo già autenticato con chiave riceve una
passphrase della chiave senza dover ripetere `--ssh-auth key`.

## Webapp (interfaccia Console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------ |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia la Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container appartenente a questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre la Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 fornisce un unico ciclo di vita della Console per CLI e daemon. Start utilizza
il socket amministratore locale del daemon attivo insieme alle relative porte configurate e
policy di pubblicazione. Status e stop ispezionano Docker in modo indipendente, quindi un backend
guasto non impedisce di arrestare la relativa Console. Un aggiornamento runtime revisionato attivo
riserva le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale.
Queste operazioni locali sul ciclo di vita utilizzano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano il flag globale `--json`. L'output di build include `distPath` e
`durationMs`; l'output del sottoprocesso del builder viene catturato. Start segnala i valori osservati
`running`, `healthy`, `port`, `url` e `autoStart`; stop segnala `stopped` e
`autoStart`. Un `autoStart` null indica che non esisteva alcuna configurazione salvata del daemon da
aggiornare. Open attende il launcher del browser di sistema e segnala `browserOpened`
e se ha dovuto avviare prima la Console.

Gli errori del ciclo di vita distinguono `outcome: "not-started"` (ad esempio, il daemon
è assente), `"unknown"` (l'operazione sul container è fallita e potrebbe aver apportato modifiche
parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo,
come l'apertura del browser di sistema, è fallito). Un esito applied
non costituisce un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Knowledge base (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------ |
| `omnitron kb mcp` | Avvia il server MCP stdio per assistenti AI |
| `omnitron kb index [--full] [--watch]` | Reindicizza la knowledge base |
| `omnitron kb status` | Stato di salute e statistiche dell'indice KB |
| `omnitron kb query <question>` | Testa una query sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ---- | ------- |
| `0`  | Successo |
| `1`  | Errore generico (errore RPC, errore di configurazione, ecc.) |
| `2`  | Daemon non raggiungibile |
| `3`  | Autorizzazione fallita |

In combinazione con l'output `--json`, è sufficiente per orchestrare qualsiasi pipeline CI o
di agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — invia l'output in pipe a jq per qualsiasi
  verifica automatizzabile.
- **`omnitron logs my-app -f --grep error`** — restringe il follow su un
  pattern frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la
  stringa JSON tra virgolette per l'argomento.
- **`omnitron status` prima di `up`** — verificare ciò che è già
  in esecuzione evita doppi avvii accidentali.
- **`omnitron --json`** nei flussi di lavoro degli agenti — non effettuare mai il parsing
  dell'output formattato; non è stabile.

## Release {#releases}

`omnitron release` compila e verifica gli artefatti a partire dai commit di progetto e
runtime. Vedi [Release e verifica](./releases.md) per i comandi di build, attestazione,
trasferimento su artifact-store e retention.

Usa `omnitron release status <project>` per vedere gli stati correnti degli stack, la raggiungibilità
dei nodi e il numero di applicazioni accanto agli ultimi deploy registrati.
`--json` trasporta le stesse evidenze. Il codice di uscita `2` segnala una risposta incompleta,
inclusa un'identità di release corrente non segnalata; non deve essere interpretato come
"nulla di deployato". `release list` e `show` descrivono gli artefatti del controller
e la cronologia di audit, non garantiscono che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita di sola lettura
degli archivi conservati di ciascuno stack, del bootstrap e della build del framework segnalata.
Non riavvia le applicazioni né modifica le loro evidenze di avvio. SHA-256 e conteggio dei byte
dell'archivio identificano ogni release corrispondente nel catalogo; modifiche,
corrispondenze ambigue e backend di nodi non disponibili restano visibili. Il JSON conserva questi
risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit.
Un bootstrap corrispondente è una verifica parziale, non una prova di tutto il codice installato o caricato.
L'operazione è disponibile per i viewer ed è vincolata da limiti di nodo, archivio e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni principali |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento di gestione account del progetto su uno stack remoto. `--username` crea un account e salva la password generata nel vault; `--show` e `--census` lo ispezionano. `--remove` richiede l'ID dell'account. Il progetto fornisce il proprio modello di ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Legge per impostazione predefinita il blocco di manutenzione del gateway. `on --minutes 15` imposta un blocco a durata limitata; `off` lo rilascia. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione specificata su un daemon remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Importazioni identiche riutilizzano la voce immutabile del catalogo. |
| `omnitron fleet rollout builds` | Elenca i commit del catalogo, le architetture, le versioni di Node e i digest. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build del catalogo corrispondenti. `--apply` invia il piano dopo la qualificazione di tutti i nodi. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento gestito e revisionato del backend nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato e il risultato di ciascun server. Usa `--wait` per seguirlo. |
| `omnitron fleet rollout reconcile <id>` | Verifica un risultato incerto rispetto alle evidenze attuali del nodo. |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla le versioni conservate. Un working tree sporco richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un segreto nel vault senza stamparne il valore. `--bytes` accetta 16–1024, predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una coppia di password RPC e valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi host remoti senza modificarli. Selettori opzionali ripetibili: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche del control plane, dalla più recente. Filtra con `--action`, `--resource`, `--actor` e `--before`. Continua una pagina con `--before-id <entry-id>`; non combinare le due opzioni di cursore. `--limit` accetta 1–500, predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` mostra un'anteprima della rimozione in transazioni sottoposte a rollback
e `--leftovers apply` richiede la rimozione con commit. Ispeziona il censimento e
la policy del progetto prima di applicare la pulizia.

Le ricevute dei piani fleet espongono i `backupOperations` di ciascun target. La CLI e la Console
mostrano i rispettivi ID, revisioni e risorse prima di applicare il piano. Gli archivi completati
rimangono disponibili. Un tentativo terminato non richiede annullamento; tentativi modificati o
nuovi tentativi attivi richiedono una nuova revisione. Il rollback automatico non dispone dei permessi
per annullare backup avviati dopo la pianificazione.

## Ripristino della flotta e ingress dell'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare l'attivazione di un bundle a partire dalla sua ricevuta. Usa la ricevuta prodotta dall'operazione pertinente; il ripristino non è un nuovo rilascio né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host in modo indipendente dagli stack applicativi. `status` legge la generazione configurata e quella osservata; `recover` ripristina una pubblicazione interrotta. Le operazioni guidate da manifest utilizzano la generazione attesa per i controlli compare-and-swap, così un piano obsoleto non può sovrascrivere uno stato più recente del proprietario. Consulta `omnitron infra ingress --help` per le operazioni disponibili e fornisci il manifest JSON appartenente all'host e al proprietario previsti.

Per una finestra di manutenzione controllata, preserva i domini, il TLS e le porte riservate del proprietario e usa `[{ "path": "/", "deny": 503 }]` per le location di ciascuna route. Valida e applica prima di modificare i relativi servizi o mount statici. HTTPS restituisce `503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie route. Conserva la generazione precedente e la revisione del proprietario in manutenzione per `infra ingress restore`. Apri il traffico solo dopo che i controlli di readiness privati hanno avuto esito positivo. Il ripristino dell'ingress modifica il routing, non i processi o i dati delle applicazioni. La modalità di manutenzione persiste tra i riavvii del daemon fino a una pubblicazione o a un ripristino esplicito.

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

Consulta [Accesso a Console](./access.md) per l'inserimento della password, la paginazione degli account e le modifiche atomiche dei ruoli. Consulta [Workspace SSH](./terminal.md) per i pin host verificati in modo indipendente, la proprietà delle sessioni e la disconnessione con `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la registrazione revisionata sull'host di commissioning offline. Fornisci `--key-file` e `--output` per scrivere la registrazione pubblica firmata. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal daemon in esecuzione |
| `omnitron access users` | Elenco sicuro degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account con una password letta da un prompt nascosto o da stdin |
| `omnitron access role` | Modifica del ruolo compare-and-swap e revoca delle sessioni |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o dichiara esplicitamente attendibile l'impronta di un host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di propria proprietà |

## Workspace dei file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit di Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate utilizzano un `--version` osservato. Per una singola directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` sceglie esplicitamente un file archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` interroga la coppia di nodi. Consulta [Workspace dei file](./files.md) per flag, esempi, proprietà, limiti e ripristino.

Il JSON di arresto/stato dello stack include un `stopOperation` durevole con conferma per singolo nodo. Una risposta persa risulta non confermata e la CLI termina con esito negativo finché ogni nodo richiesto non conferma l'arresto. Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops) per i tentativi ripetuti, i binding delle allocazioni esistenti e i prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Daemon](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento dei servizi](./services-reference.md) — la superficie RPC a cui si rivolge ogni comando CLI
- [Console](./console.md) — l'equivalente grafico (GUI)
