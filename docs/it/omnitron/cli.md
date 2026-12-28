---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Cerca i comandi per attività, esamina ciò che una revisione autorizza e trova la guida per l'operatore corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è l'unico binario. I comandi di gestione utilizzano Netron RPC
tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e migrazione
vengono eseguiti nel processo della CLI; le migrazioni delle applicazioni possono essere
eseguite senza un demone attivo.

Usa `omnitron <group> <command> --help` per verificare le opzioni nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

## Verificare un nodo in esecuzione {#check-a-running-node}

Inizia con verifiche in sola lettura. Sostituisci `edge` con un nome dall'elenco.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Cosa vuoi sapere | Dove guardare |
| --- | --- |
| Quale codice ha inviato la richiesta? | La versione della CLI appartiene alla macchina che esegue il comando, anche per una richiesta remota. |
| L'intero nodo è stato aggiornato? | Confronta il pacchetto e il commit Git in ciascuna riga di backend, owner e guardian. Un passaggio di consegne del backend può lasciare gli altri ruoli su una build precedente. |
| L'osservazione è aggiornata? | Controlla **Owner RPC**, l'età dell'osservazione e l'epoca dell'owner prima di interpretare lo stato del processo. |
| Perché un'app in esecuzione non ha un PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe indentate dei processi per vederne nomi, stati e PID. Un trattino indica che per quella riga non è stato fornito alcun PID. |
| L'app è pronta a servire le richieste? | Usa `omnitron stack status <project> <stack>` per la conferma dello stato di salute e della release. Un processo online può comunque essere in attesa di una dipendenza. |

I peer più vecchi possono omettere una versione o i processi figli. Considera `not reported` come evidenza mancante. Per l'automazione, richiedi `omnitron --json remote status edge` ed esamina i ruoli e le generazioni delle applicazioni restituiti.

## Ispezionare uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi da `omnitron stack list`. Questo
builder formatta solo comandi in sola lettura. I nomi restano nel tuo browser.
Esegui tu stesso il comando risultante sul controller desiderato.

<StackInspection hydrate="visible" locale="it" />

Ad esempio, inizia con un'istantanea, poi attendi due osservazioni sane
degli stessi processi. Sostituisci `reports` e `dev` con il tuo progetto e il tuo stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Perché attendere due volte?** Tra un'osservazione e l'altra può andare online un processo sostitutivo.
La CLI verifica la generazione, il PID e il conteggio dei riavvii di ciascun processo,
insieme alle evidenze della release, dell'avvio e dell'infrastruttura. Un cambio di identità
avvia una nuova coppia di osservazioni. Un timeout lascia lo stack invariato.

Se manca un prerequisito, [esamina le modifiche pianificate](#stack-management)
prima di decidere un avvio. Per un trasferimento remoto, confronta l'operazione
con il [registro di deployment](#trace-a-deployment). Puoi anche
[controllare lo stesso ambito in Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Variabile d'ambiente            | Effetto                                                |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON leggibile dalle macchine; sopprime spinner e formattazione |
| `--version`                               | Stampa la versione della CLI                           |
| `--help`                                  | Guida per singolo comando                              |

I comandi che supportano `--json` restituiscono un singolo risultato `{ "ok": true, "data": ... }`
su stdout; gli errori usano `{ "ok": false, "error": ... }` su stderr. L'output leggibile dalle macchine
è un contratto esplicito dell'azione. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con codice di uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono l'operazione
per poi lamentarsi del suo output. Questo vale anche per
`OMNITRON_OUTPUT=json`, i comandi annidati e gli alias.

Un comando JSON dichiarato che termina senza un risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. La sua operazione potrebbe essere stata
completata: ispeziona lo stato prima di riprovare. I comandi finiti validano il proprio output
e svuotano stdout e stderr prima di uscire, così le esportazioni di log di grandi dimensioni restano complete
quando vengono passate in pipe a un altro processo. Controlla sia il risultato JSON sia lo stato di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ------ | ------- |
| **Ciclo di vita del demone** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Aggiornamenti locali del runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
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
| **Scalabilità** | `scale` |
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
delle dipendenze di bootstrap in SQLite privato senza avviare le applicazioni. Richiede privilegi di amministratore,
utilizza processi reader separati e limitati e restituisce gli errori per singola applicazione
mantenendo gli ultimi metadati acquisiti con successo. Le letture del grafo restano disponibili ai viewer.
Esegui un refresh dopo le ricompilazioni delle applicazioni o delle dipendenze; esamina i timestamp di origine/acquisizione
e gli avvisi di copertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di un candidato preparato per uno stack locale gestito in modo indipendente.
L'amministratore può acquisirle mentre la release precedente è in esecuzione. Vedi
[preparazione locale delle release](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` legge il posizionamento configurato, desiderato e osservato.
`export` scrive JSON portabile; `draft <project> <stack> <file>` salva una
bozza protetta da revisione; `plan` la valida; `apply <project> <stack> <plan-id>`
accetta quella configurazione target. L'accettazione non modifica la configurazione eseguibile né esegue una
migrazione. Vedi [revisione della topologia, permessi e limiti](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilizza `omnitron.migrations.ts` per
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona esplicitamente il
database del demone. `up --dry-run` mostra un'anteprima, `up --to NAME` seleziona un prefisso e
`down --steps N` esegue il rollback di un suffisso. `verify` esce con codice 2 quando l'integrità è
sconosciuta o non corrisponde. I comandi diretti `up` e `down` richiedono un'installazione standalone. Per una modifica allo schema di un controller in cluster, utilizza il workflow revisionato per lo schema del backend. Vedi [configurazione e ripristino delle migrazioni](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` indica se il demone in esecuzione supporta l'esecuzione
in modalità resident. `backend upgrade <sealed-dist> --check` convalida un
artefatto candidato e di rollback. Senza `--check`, sostituisce solo un backend
in modalità resident. `backend abort <checkpoint>` annulla la preparazione prima
del ritiro; `backend recover <checkpoint>` rifiuta di sostituire forzatamente un
backend attivo non correlato; può riconciliare un successore verificato quando
la pubblicazione della selezione di avvio è stata interrotta. Passa `--check`
(`omnitron --json backend recover <checkpoint> --check`) per un'ispezione in
sola lettura di un'attivazione interrotta mentre l'API pubblica del backend non
è disponibile; `--check` non concede mai il controllo, non scrive ricevute e
non avvia alcun backend. Per un'installazione utente macOS gestita la cui
sorgente preparata ripristinata ha pubblicato un certificato pronto ed è poi
uscita in stato di blocco `unconfirmed`, esegui
`omnitron --json backend recover --certified-source --check` per ispezionare il
record certificato e `omnitron --json backend recover --certified-source --review <sha256>`
per autorizzare la continuazione della stessa release senza combinarlo con un
argomento checkpoint o altri flag di ripristino. Il passaggio di `--review` con
un checkpoint posizionale viene rifiutato affinché un'ispezione non possa
eseguire accidentalmente il ripristino.

`omnitron backend install <sealed-runtime>` copia una release verificata nell'archiviazione permanente senza attivarla. `omnitron backend installation --json` segnala la relativa selezione di avvio e l'eventuale attivazione incompiuta. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'execution owner sono arrestati. Le installazioni attive usano `backend upgrade`, che conferma la selezione una volta raggiunto lo stato pronto e conserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo al contempo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release più vecchia, esegui `omnitron backend launcher --json` con la CLI corrente. Questo verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock di installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta qualsiasi attivazione incompiuta. Le chiamate ordinarie di guida e versione leggono la selezione privata senza ripetere l'ammissione completa dell'artefatto del backend; gli avvii e le transizioni del backend continuano a verificare il runtime sigillato completo.

Prima di pianificare un riavvio dell'owner, installa il candidato e poi esegui la relativa CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check
```

Il risultato identifica la release corrente, quella proposta e l'ambito della migrazione. Puoi eseguire questo controllo mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock di installazione dopo che il backend e l'owner si sono arrestati. Un worker supervisionato in modo indipendente con il coordinamento del cluster disabilitato confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. I controller, i worker registrati e le installazioni senza un ruolo gestito comprovato confrontano entrambi i registri. Le migrazioni dei worker modificate richiedono una transizione dei dati separata. Un controllo di selezione a freddo riuscito non stabilisce la compatibilità con l'owner attivo; per questa decisione usa `backend upgrade --check`.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul
controller e sul guardian. `backend upgrade <sealed-dist> --check --json`
riporta il controller revisionato, il digest della configurazione e gli esatti
tentativi di backup. L'applicazione può annullare solo tali tentativi di proprietà
tramite le relative revisioni del journal. Il candidato convalida comunque il
checkpoint congelato prima del ritiro; la revisione non pubblica un certificato
di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la
transizione. Un aggiornamento standalone esegue una nuova ammissione in quel
comando; un `--check` separato è un'ispezione, non un'approvazione persistente.
I piani di flotta e local-sync conservano la propria autorità revisionata tra
una chiamata e l'altra.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime>` registra un piano di transizione privato. `omnitron backend guardian apply <plan>` lo applica o lo riprende mantenendo l'execution owner e i processi delle applicazioni. La release del backend esistente viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per aggiunte compatibili esplicitamente revisionate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock di migrazione condiviso. Dopo un rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a un candidato corretto, verificando i runtime originali e la cronologia esatta del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due release sigillate. Ponti legacy, definizioni modificate, database estranei e transizioni di schema locali del nodo vengono rifiutati.

**Da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una selezione a freddo dopo un'espansione master già applicata. Verifica la ricevuta privata pubblicata, le release sigillate originali, il database effettivo e la cronologia completa delle migrazioni. Un candidato successivo deve avere esattamente lo stesso albero delle migrazioni master e dei nodi della destinazione del piano. Il comando ispeziona soltanto il database: non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque che backend e owner siano arrestati. `--check` esegue inoltre la normale verifica dell'infrastruttura e può rifiutare finché un'altra operazione rimane irrisolta.

Usa la CLI del candidato per `backend upgrade --check`. Verifica i contratti del ciclo di vita dichiarati dall'owner prima di eseguire il drain o la delega; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend le segnala.

### Ripristino dopo un crash dell'execution owner {#recover-after-an-execution-owner-crash}

Un'uscita non pulita dell'owner può lasciare attivi i processi delle applicazioni.
Un nuovo owner non può adottare i rispettivi handle di processo nativi e l'avvio
ordinario rifiuta una ricevuta non pulita dello stesso avvio di sistema. Conserva
le prove del crash e prepara un drain e un rollback specifici per il nodo prima
di arrestare le applicazioni sopravvissute.

Su macOS con launchd, o su Linux con servizi di sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano di
ripristino privato. Fornisci ogni PID registrato prima del crash di applicazioni,
worker e discendenti come elenco separato da virgole, inclusi i processi non Node.
Il piano vincola i cicli di vita dei processi, l'avvio dell'host, i servizi
configurati, il journal del controller e la ricevuta non pulita dell'owner.
Linux registra anche i cgroup configurati; macOS registra il dominio launchd, la
sessione di boot nativa, i discendenti osservati e i relativi gruppi di processi
mantenuti. Il comando scrive solo record privati di piano/sigillo; non apre
SQLite, non arresta servizi e non invia segnali alle applicazioni. I piani
modificati o legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` richiede che le vecchie identità dell'owner siano terminate,
entrambi i servizi configurati arrestati, i gruppi di proprietà osservati vuoti,
ogni ciclo di vita registrato terminato e i socket di esecuzione assenti dal kernel.
Osservazioni sconosciute o incomplete, oppure modifiche a configurazione, journal,
sessione di boot o piano rifiutano il ripristino. Solo un socket dell'owner
dimostrabilmente obsoleto può essere rimosso. La ricevuta non pulita originale
viene archiviata; non viene mai modificata per attestare un arresto pulito.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e i
gruppi di processi mantenuti. Gli utenti launchd ordinari non dispongono di un
contenimento equivalente ai cgroup: un processo già staccato e riassegnato a un
altro padre, mai registrato in quella coorte, non può essere individuato in modo
affidabile. Includi i discendenti registrati in modo indipendente e verifica il
drain; non considerare una ricerca per nome di processo vuota come prova. Tutte
le osservazioni native di `ps`, `launchctl`, `sysctl` e `lsof` devono riuscire.

La barriera di boot su macOS usa `kern.bootsessionuuid`, condivisa con
l'ispezione del ciclo di vita dei processi. Il testo storico di `kern.boottime`
può subire derive mentre lo stesso kernel continua a girare; un timestamp
modificato non dimostra mai un riavvio. Una ricevuta legacy sporca richiede una
riconciliazione esplicita anche quando il suo testo differisce. Un nuovo piano
vincola l'UUID corrente preservando la ricevuta originale completa e il relativo
hash. I vecchi piani basati sul testo del boot time devono essere preparati di
nuovo. Le ricevute legacy effettivamente pulite restano idonee al normale avvio.
Le identità dei log writer legacy o malformate rimangono non confermate finché
il loro PID è attivo; la diagnostica spiega l'incertezza e il ripristino
procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un
lock del kernel prima di avviare le applicazioni. Linux usa `flock`; macOS usa
il proprio `lockf` nativo. Node mantiene il descrittore di file bloccato dopo
l'uscita dell'helper; la terminazione del processo lo rilascia senza eliminare
un file di lock né fidarsi di un PID obsoleto. Un record durevole di consumo
impedisce anche il replay quando la pubblicazione finale della conferma fallisce.
Questi record privati proteggono da race accidentali e ripristini interrotti;
non sono attestazioni contro un altro processo con lo stesso UID di filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime più
vecchio privo di questo contratto di ripristino può essere ripristinato solo dopo
che un sostituto ha completato un arresto effettivamente pulito. Non promettere
un rollback incondizionato a un vecchio binario dopo un altro crash dell'owner.
L'adozione automatica di processi orfani non è implementata.

Consulta [requisiti, prima transizione e ripristino](./backend-handoff.md).

## Aggiornamenti del runtime locale {#local-runtime-updates}

`omnitron runtime` gestisce la verifica degli artefatti nativi. `omnitron runtime update`
gestisce una transizione revisionata della supervisione locale, della Console e degli stack registrati.

| Comando | Risultato |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica i file sigillati, i collegamenti, i bit di eseguibilità e la compatibilità dell'host senza eseguire il candidato |
| `omnitron runtime update prepare <runtime>` | Installa il candidato verificato e registra l'installazione corrente, le selezioni degli stack, l'infrastruttura e il piano di ripristino |
| `omnitron runtime update apply <digest>` | Ricontrolla e applica quell'esatto piano SHA-256 una sola volta |
| `omnitron runtime update status [digest]` | Legge la ricevuta durevole offline. Fornendo un digest verifica anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato attivo completamente osservato senza arrestare, avviare o rieseguire un'operazione |
| `omnitron runtime update recover <digest>` | Rilascia un'ammissione interrotta prima dello spegnimento, oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |
| `omnitron runtime update reserve <directory>` | Registra uno workspace di build temporaneo sotto il lock di pulizia locale prima della compilazione |
| `omnitron runtime update discard <directory>` | Rilascia e rimuove uno workspace di build temporaneo registrato quando non è più necessario |

Imposta `OMNITRON_UPDATE_PROGRESS=1` per emettere eventi di avanzamento delimitati da newline su
stderr durante `omnitron --json runtime update`. Per un ambito di sviluppo invariato
in un checkout Omnitron pulito, `pnpm exec xec update local-auto --status`
ispeziona la ricevuta corrente e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mostra in anteprima o applica il commit qualificato successivo tramite `local-sync`.

Per verificare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
Gli agenti possono usare `omnitron --json runtime update status --journal`
per leggere la ricevuta anche mentre il demone è inattivo o il candidato non è disponibile.
`receipt.phaseEnteredAt` registra il primo istante in cui l'updater è entrato in ciascuna fase.
Per un percorso eseguibile verificato, richiedi `omnitron --json runtime update status <digest>`.

Esegui Xec da un checkout Omnitron pulito per preparare l'aggiornamento.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Esamina l'ambito restituito, le condizioni di prontezza e le limitazioni di ripristino prima
di applicarlo. `pnpm exec xec update local-sync --review <digest>` esegue la
transizione e può riavviare le applicazioni elencate. Ispeziona
`pnpm exec xec update local-sync --status` dopo una risposta interrotta; non
ripetere un'operazione incerta. Se il candidato serve già lo stato
revisionato, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
Il ripristino usa `pnpm exec xec update local-sync --review <digest> --rollback`.
La directory della cache deve essere privata per l'utente corrente. Xec riutilizza un runtime
verificato per lo stesso commit e lo stesso producer Node nativo; un checkout modificato richiede
una nuova preparazione. Nel checkout di sviluppo, individua inoltre la build
di release locale completata per quell'esatto commit, piattaforma, architettura e versione di Node.
I byte vengono verificati localmente prima dell'uso, senza un'altra build, copia di archivio o
richiesta CI. Un artefatto selezionato non valido fallisce la verifica invece di ripiegare
silenziosamente su una build diversa. La preparazione non attiva il runtime.

**Da Omnitron 0.4.13:** la preparazione sull'host conserva la prova del filesystem
locale al processo del relativo target verificato. Il riutilizzo controlla identità, permessi,
proprietà e change time di ogni voce senza rileggere gli stessi contenuti. Un file,
collegamento o manifest modificato invalida tale prova; il ripristino dei vecchi byte non può riattivarla.
Un nuovo processo o una copia distinta esegue la verifica in modo indipendente. Un percorso serializzato e
uno SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia fino a quattro pacchetti indipendenti contemporaneamente. L'installazione effettua il flush
di fino a 16 file regolari insieme, poi delle directory dopo i loro discendenti. Ciascuna
fase attende il completamento dell'I/O ammesso prima di restituire un errore, e l'installazione
pubblica solo dopo che verifica e durabilità hanno avuto successo. Questi limiti riducono
il lavoro seriale senza modificare l'ammissione di backup, stato live o rollback.

Nelle build del repository Omnitron che contengono `1ffcb13c`, `local-stage` restituisce la
ricevuta di installazione non appena il runtime sigillato è installato. `local-sync`
restituisce il piano preparato per la revisione. Un processo separato recupera la directory
di build temporanea. Mantieni lo stesso `OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per visualizzare ciascuno workspace
registrato, il relativo ultimo tentativo di rimozione ed eventuali errori. Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. Il worker controlla l'identità della directory
e il lock di build prima della rimozione. Il runtime installato e la ricevuta di aggiornamento
rimangono disponibili durante l'intera pulizia.

La preparazione è in sola lettura rispetto al lavoro in esecuzione. Il suo piano indica gli esatti
tentativi di backup di proprietà locale che l'applicazione dell'aggiornamento può annullare. Ripristini,
esiti sconosciuti e operazioni senza proprietà locale confermata continuano a bloccare
l'ammissione; non vengono mai trattati come annullamenti riusciti.

Lo stato di salute dell'applicazione preparata rimane la soglia minima di accettazione fino alla
verifica finale. In fase di `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o di modifiche
ai processi; il piano revisionato non viene sostituito con una baseline più debole. Il solo miglioramento
preserva il digest. Altre modifiche, incluse generazione dell'applicazione,
configurazione, ruoli e infrastruttura, richiedono comunque i controlli esistenti.
Questo non rende una rotazione dei worker compatibile con un piano precedente. Vedi
[limiti di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot privato di riavvio conserva il suo digest di integrità completo. Il confronto del relativo
intento di riavvio esclude solo i timestamp `loadedAt` del progetto, quindi ricaricare definizioni
identiche non invalida un piano. Configurazione, ordine di avvio, ambiente,
selezioni di release e identità di owner/inventario restano vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, watch sui sorgenti, definizioni
di avvio conservate, Console e container nativi entro un'unica scadenza di 15 minuti.
Un'osservazione di avvio o prontezza esplicitamente in sospeso può stabilizzarsi entro tale
budget. Un intento modificato o una proprietà esterna provoca un rifiuto immediato. Una lettura persa o
un'osservazione scaduta registra `recovery-required` senza ritirare automaticamente un
candidato potenzialmente sano. Ispeziona la ricevuta e riconcilia lo stato di erogazione
completo, oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` riporta il budget scaduto in `details.timeoutMs`.
Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation`
ne identifica la fase, il motivo e qualsiasi PID segnalato. Lo stesso motivo compare in
`receipt.error` quando ispezioni l'aggiornamento offline. Un'osservazione `console`
può identificare una pubblicazione della Console in sospeso. Un'osservazione `applications` può
indicare l'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest revisionato registra innanzitutto `draining`. Nelle build contenenti
`d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx
mentre la Console e le applicazioni correnti stanno servendo. Il relativo ID nativo, la porta,
la configurazione e la build montata devono corrispondere al piano. La ricevuta registra quando
l'allocazione è iniziata e terminata in `consoleAllocation.target`. Una volta che la vecchia
Console rilascia il proprio indirizzo, il controller avvia quello stesso container e legge
il suo build stamp tramite HTTP. Una risposta Docker persa viene riconciliata rispetto all'ID registrato.

Su un'istanza macOS che esegue `d52ccdde`, launchd può terminare l'arresto del servizio
mentre il suo container nginx originale detiene ancora il nome e la porta della Console. In
quel caso l'aggiornamento segnala `The canonical Console belongs to another
allocation` e sospende l'avvio delle applicazioni. Lo stesso errore può bloccare il ripristino
su questa build. Ispeziona l'ID originale in `plan.consolePublication.containerId`,
la ricevuta di allocazione e la build servita tramite HTTP prima di pianificare
un ripristino assistito dall'operatore. Preserva il container esistente e la sua configurazione
finché non è stata stabilita l'identità che sta servendo.

Il coordinatore compilato con `d1068168` verifica quale container detiene il
nome pubblico dopo lo spegnimento supervisionato. Rilascia il predecessore revisionato
tramite il suo ID Docker completo prima di avviare il controller selezionato. Se Docker perde
la risposta, il ripristino osserva tale ID utilizzando la stessa ricevuta di ritiro. Un
container diverso sul nome pubblico blocca l'operazione. Il ricontrollo di un'allocazione pronta
preserva l'istante in cui è diventata pronta per la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i tentativi
incompiuti elencati nel piano. Un tentativo già terminato viene osservato senza
rieseguirlo. Il controller
richiede quindi un nuovo certificato di ripristino e un intento di riavvio invariato
prima di arrestare qualsiasi processo. Un nuovo tentativo di backup o una revisione attiva modificata
richiede una nuova revisione. Il controller attivo annuncia
`runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la stessa ricevuta
di aggiornamento nativa prima di ripristinare le pianificazioni e ammettere gli effetti di backup. Le pianificazioni
salvate riprendono dopo che `accepted`, `rolled-back` o `aborted` è stato persistito, anche
se la risposta della CLI è andata persa. Mentre è trattenuta, un singolo observer con ambito delimitato ricontrolla la
ricevuta dopo un secondo. Non cancella mai claim di backup sconosciuti né riscrive le
pianificazioni dell'operatore. `omnitron backup schedules` segnala la pausa; il suo campo JSON
`admission` include il digest/fase dell'aggiornamento oppure un motivo `unconfirmed` se
l'evidenza è mancante o non valida.

Se l'ammissione fallisce prima dello spegnimento, l'aggiornamento rilascia la propria pausa e registra
`aborted`; le applicazioni continuano senza un riavvio di rollback. Una conferma di rilascio
persa lascia `draining` nella ricevuta. Il ripristino di quella fase rilascia soltanto
l'ammissione dello stesso piano, senza arrestare o ripristinare le applicazioni.
`omnitron backend status` continua a segnalare tutte le attività e i blocchi di ripristino.

Anche il backend di rollback deve supportare l'avvio revisionato degli stack, a meno che ogni stack
non disponga già dell'esatta revisione salvata di preservazione dell'infrastruttura. L'installazione di un nuovo
candidato non aggiunge questa capacità al runtime precedente. Per un'installazione più
vecchia, verifica prima una transizione solo backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Dopo che tale transizione è stata revisionata e attivata, prepara nuovamente `local-sync`.
Il passaggio solo backend preserva l'owner e le applicazioni; il successivo piano
locale copre il loro riavvio e mantiene il backend aggiornato per il rollback dell'owner.
Vedi [passaggio di consegne del backend](./backend-handoff.md) per il relativo ambito e contratto di ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` da `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` restituisce un controllo `assertUnchanged()` per uno
snapshot del filesystem verificato (`RuntimeArtifact`). Uno snapshot modificato invalida la
prova; non costituisce un'autorizzazione durevole per eseguire o attivare.

## Tracciare un deployment {#trace-a-deployment}

Apri **Projects → Deployments** e seleziona lo stack di destinazione. Abbina l'ID della release e il destinatario all'operazione che stai seguendo. Un trasferimento completato conferma soltanto la consegna. Verifica l'avvio e lo stato di salute di ciascuna generazione prima di chiudere la finestra.

| Fase | Comando ed evidenza |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione di Pipeline per il mittente scelto e per i commit fissati del progetto e del framework. Esamina il file di output prima di salvare. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori d'ambiente. Mantieni privato l'output. Usa `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia arrestata di PostgreSQL e MinIO sui nodi registrati. |
| Simulazione di una migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Successivamente `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registro delle applicazioni revisionato su quella copia privata. |
| Test del ritorno dopo le scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione associata alla release di ritorno, al commit del probe e al nodo QA. Il relativo passaggio QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input fissati. |
| Verifica dell'ammissione | `omnitron stack check-release <project> <stack> <release>` segnala se la destinazione accetta questa release. Esamina gli eventuali elementi bloccanti prima di arrestare qualsiasi componente. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Per prima cosa ispeziona l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. La sola mancanza di una risposta non può dirti se il destinatario abbia già agito.

- Per una release selezionata, **conferma le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Fornisci il `--release`, il digest di `--manifest` e il `--node-id` originali. Questo comando controlla le applicazioni in esecuzione senza avviarne un'altra copia.
- Per un arresto completo, **conferma l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Fai corrispondere `--operation`, `--source-node` e `--source-host` all'arresto revisionato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate dopo il fallimento di un prerequisito. Verifica l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per una fase passiva interrotta, usa `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il comando corrispondente per l'amministratore Linux è `omnitron service inspect-stage-fence`. Conserva l'osservazione e verifica le evidenze dell'host e del riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o il suo equivalente locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un installer terminato e il relativo lease. Ritira soltanto il lease revisionato sull'istanza registrata. Il passaggio interno `omnitron fleet retain-bundles` appartiene al flusso di lavoro gestito. Conserva la sua ricevuta insieme all'esecuzione.

## Ciclo di vita del demone {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il demone in background. Rileva automaticamente
`omnitron.config.ts` nella directory di lavoro corrente o in qualsiasi
directory padre.

| Opzione                      | Effetto                                                            |
| ---------------------------- | ------------------------------------------------------------------ |
| `-c, --config <path>`        | Percorso esplicito di `omnitron.config.ts`                         |
| `-p, --project <name>`       | Nome del progetto iniziale (predefinito: rilevamento da CWD)       |
| `-f, --foreground`           | Esegue il demone collegato al terminale o al supervisore           |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker                   |
| `--no-watch`                 | Disabilita il file watching per tutto il demone                    |
| `--master`                   | Primo avvio: configura come master in un cluster                   |
| `--slave [host:port]`        | Primo avvio: configura come slave; indirizzo master opzionale      |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico dell'interfaccia Console     |

L'avvio in foreground restituisce il controllo al ciclo di vita del demone, non all'handler di uscita della CLI. Il processo continua a servire richieste RPC dopo l'inizializzazione; Titan ne gestisce l'arresto. Se il demone è già in esecuzione, un altro `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il demone — arresta in modo controllato ogni progetto gestito, stack e
container infrastrutturale appartenente a questa installazione standalone. Supporta l'opzione globale
`--json` ed esce con codice diverso da zero se l'arresto fallisce o il demone non è raggiungibile.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti di build, la capacità configurata dei builder, i job attivi e in coda
e il supporto per la pubblicazione sullo store condiviso. Supporta `--json` per i gate di CI o
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Elenca i job di build del controller, eventualmente limitati a un `[project]` registrato.
Supporta `--json` per client agent o CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Legge un singolo job di build tramite ID, inclusi i suoi gate, l'avanzamento e l'ultimo errore.
Passa `--follow` per osservare le transizioni di fase finché il job non si stabilizza; supporta
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annulla un job di build in coda o in esecuzione tramite ID senza interferire con gli slot occupati da
altri progetti. Supporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Legge la decisione di ammissione al deployment per uno stack locale o remoto usando lo
stesso metodo di sola lettura della finestra di dialogo di deployment della Console. Supporta `--json` ed
esce con codice diverso da zero in caso di rifiuto.

| Opzione | Effetto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: esamina un riavvio dell'applicazione sullo stesso owner e con i container conservati |
| `--prepared <digest>` | Ricontrolla una sorgente di sostituzione preparata esatta |
| `--recovery-release <id>` | Esamina una release di ritorno qualificata per le scritture sullo schema migrato |
| `--recovery-run <uuid>` | ID nativo dell'esecuzione di qualificazione per la release di ripristino |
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
l'owner mantiene le applicazioni in esecuzione mentre il guardian indipendente supervisiona
il backend. In modalità coupled, il demone gestisce anche i processi delle applicazioni, quindi un suo
arresto anomalo può interromperli. La supervisione del sistema operativo e la supervisione delle applicazioni hanno
responsabilità separate.

| Comando | Effetto |
| ------- | ------- |
| `omnitron service install` | Registra la supervisione del sistema operativo; la modalità resident richiede che backend e owner siano arrestati |
| `omnitron service install --prepare` | Prepara definizioni di servizio indipendenti per owner/backend senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione dell'owner già installata separatamente dal guardian/backend selezionato |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e conserva il predecessore. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. L'installazione e l'avvio richiedono l'esame esatto. |
| `omnitron service uninstall` | Arresta il demone supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta supervisionando il servizio e cosa segnala |

La preparazione imposta in modo predefinito entrambi i ruoli sul runtime sigillato selezionato. `--owner-runtime`
seleziona un altro owner già installato e verificato tramite il suo SHA-256 completo. Il suo eseguibile
nativo e le capacità dichiarate devono soddisfare il backend selezionato. Esegui l'installazione
con lo stesso hash dell'owner, lo stesso hash del backend selezionato e lo stesso scope del servizio dopo l'arresto
revisionato. Ripeti `service install --prepare` mentre i processi sono arrestati per esaminare altri
ruoli installati. Il piano salvato deve continuare ad appartenere alla stessa istanza, alla stessa directory
di esecuzione, allo stesso scope e agli stessi servizi nativi; il suo ambiente privato validato viene preservato
esattamente, inclusi i segreti assenti dalla shell corrente. Record salvati non validi
rifiutano la preparazione. L'installazione mantiene una corrispondenza rigorosa dei ruoli sotto il lock
operativo del runtime e richiede processi arrestati e servizi nativi quiescenti; la sola
assenza di un PID non è sufficiente. Non arresta servizi, non sceglie un fallback né
aggiorna automaticamente le capacità di un vecchio owner. Gli aggiornamenti solo del backend utilizzano `backend upgrade` e mantengono
l'owner corrente.

| Piattaforma | Scope (`--scope user\|system`) | File creati |
| ----------- | ------------------------------ | ----------- |
| macOS | `user` (predefinito per master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |
| Linux | `system` (predefinito per slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono il loro significato
originario. Un arresto controllato con `omnitron down` esce con codice 0 e rimane spento; un
crash o un `SIGKILL` termina in modo anomalo e viene riavviato
(`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure`
su systemd). Installare il servizio non ti toglie la possibilità di usare `down`.

In modalità coupled, il supervisore esegue lo stesso `daemon-entry.js` di cui `omnitron up`
effettua il fork — un unico percorso di codice del demone con due launcher — e quell'entry
point mantiene una guardia PID a istanza singola, quindi i due non possono mai mettersi entrambi
in ascolto.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente aggiorna i suoi contesti esbuild esistenti prima del lancio. Un'installazione di pacchetti riparata viene risolta nuovamente anche quando i file sorgente dell'applicazione non sono cambiati. CLI e RPC segnalano il successo solo per le applicazioni confermate online; ispeziona un avvio fallito o in corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm e il lockfile di distribuzione del workspace consumer |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e lo monitora; `--stack <name>` abilita l'aggiornamento delle applicazioni locali monitorate; `--reuse-only <digest>` riutilizza una build verificata senza ricostruire |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia un working tree locale fermo sull'infrastruttura revisionata e continua il monitoraggio. Aggiungi `--no-watch` per una singola esecuzione. |
| `omnitron sdk status [--stack <name>]` | Verifica gli import e mostra la sorgente attiva. Per uno stack, confronta gli output dell'SDK e le generazioni correnti del proprietario con le ricevute di aggiornamento registrate. Supporta `--json` globale. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la selezione di sviluppo successiva richiede uno snapshot di ripristino. Ometti `--check` per conservarlo mentre i consumer sono in servizio. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un avvio SDK registrato rispetto al proprietario. Ometti `--check` per confermare un avvio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer fermi, revisiona i file correnti. `--review <digest>` accetta lo stato revisionato e mantiene nella cronologia il precedente tentativo incerto. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Ripristina o prepara una transizione SDK da registry congelato revisionata con artefatti di rollback espliciti |
| `omnitron sdk vendored` | Ripristina gli archivi SDK committati e ne verifica l'integrità del lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte dell'SDK conservati e i binding delle dipendenze senza ricostruire né installare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è locale alla macchina. Il watcher viene eseguito in foreground con `sdk dev`; salvare la selezione non crea un watcher in background. Mantieni il comando in esecuzione o riprendilo dopo l'uscita.

`recover` richiede una transizione conservata con proprietà dei file verificata e applicazioni sorgente ferme. Con `--stack`, verifica anche lo stack locale specificato. Rifiuta di sovrascrivere modifiche non correlate o output la cui proprietà non è stata registrata prima di una build o di un'installazione interrotta. Il ripristino recupera byte e binding; non riavvia le applicazioni né ne certifica la disponibilità operativa. Ispeziona `sdk status` e lo stato revisionato dello stack prima di riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli input di build Turbo correnti, il producer Node nativo e i digest di output. Segnala una build aggiornata solo quando corrispondono al checkpoint di build salvato. Sorgenti o dipendenze modificate, una build incompleta o un checkpoint precedente richiedono `sdk dev` per ricostruire; l'ispezione non installa, non compila e non riavvia mai le applicazioni.

Il monitoraggio dell'SDK utilizza Xec Loader per l'osservazione del filesystem. A partire da Omnitron 0.4.9, le directory monitorate e i file condivisi seguono il grafo dei task di Turbo; gli input di Turbo determinano se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi i generatori e la configurazione condivisa. Root di monitoraggio non supportate o illimitate producono un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono accorpate ed eventuali modifiche effettuate durante una build vengono elaborate successivamente. L'output generato e le dipendenze installate non attivano un ciclo di ricostruzione. L'annullamento chiude i watcher e attende il completamento della build attiva.
Vedi [sviluppo SDK locale e deployment da registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un singolo repository con più stack dotati di nome. Registra il repository una sola volta; le configurazioni nelle sottodirectory contribuiscono con i propri stack a quel proprietario. Vedi [progetti e stack](./projects.md) per la composizione e il consolidamento sicuro.

| Comando | Effetto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione possedute |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; l'opzione `--registration` facoltativa mantiene un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto facoltativo, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta `--json` globale |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Annulla la registrazione (non elimina i file) |
| `omnitron project scan` | Scansiona i bootstrap delle app e segnala i relativi requisiti infrastrutturali |

Alias: `omnitron proj` funziona allo stesso modo di `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente denominato all'interno di un progetto (valori tipici: `dev`, `staging`, `prod`). Gli stack delimitano i deployment e l'infrastruttura a un sottoinsieme delle app del progetto.

| Comando | Effetto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack di tutti i progetti (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgole oppure `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stato per singola app all'interno dello stack (e attesa opzionale della conferma del deployment remoto) |
| `omnitron stack progress <project> [stack]` | Ultima osservazione del trasferimento remoto per stack, nodo e app, inclusi l'ID operazione ed eventuali ID di release |
| `omnitron stack diagnose <project> <stack>` | Verifiche dei prerequisiti in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Anteprima o conferma da parte dell'amministratore delle [osservazioni sui container preservati](#revalidate-local). Lascia le applicazioni arrestate o in esecuzione così come trovate. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Anteprima o conferma da parte dell'amministratore di un [ricaricamento Lua del gateway locale](#reload-local-gateway) su uno stack locale in esecuzione da albero di lavoro con container preservati (`--revalidate` verifica dopo un riavvio di Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Verifica le modifiche al gateway locale dopo un avvio a freddo senza avviare le applicazioni.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Recupera una release mancante dallo store configurato, verifica l'ammissione del target e prepara gli archivi su uno stack locale o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Avvia lo stack. Una release esplicita diventa la selezione locale persistente. Gli avvii successivi la riutilizzano. |
| `omnitron stack start <project> <stack> --working-tree` | Avvia uno stack locale arrestato dal suo sorgente registrato e cancella la sua selezione di release. Gli stack basati esclusivamente su release rifiutano questa opzione. |
| `omnitron stack resume <project> <stack>` | Riprende la release mantenuta sui nodi in un arresto confermato del cluster. I risultati parziali e non confermati terminano con codice di uscita diverso da zero. Ispeziona ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. Il comportamento predefinito arresta le applicazioni e i container, mantenendo i volumi. Aggiungi `--keep-infrastructure` per arrestare le applicazioni preservando i container e la titolarità. Usa la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli del runtime (container, porte) |

Un arresto di manutenzione per le sole applicazioni disabilita inoltre la ripresa automatica delle applicazioni e preserva la release selezionata. Un riavvio del backend o del proprietario non la riavvia; usa un comando esplicito `stack start`. Entrambe le modalità di arresto condividono gli stessi permessi, la stessa revisione, la barriera di esecuzione e le ricevute per singolo nodo. Un nodo remoto legacy che non può confermare il mantenimento blocca la preparazione invece di ricevere un fallback distruttivo. Vedi [arresti confermati dello stack](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container sono tornati sani ma la loro generazione osservata è cambiata, un amministratore può esaminare le evidenze sul backend in esecuzione. Ciò richiede uno stack locale registrato che possieda la propria infrastruttura, un'allocazione mantenuta e un'approvazione esistente di avvio in modalità preserve.

```bash
omnitron --json stack revalidate sample dev
```

Confronta il progetto, lo stack, gli ID dei container e le modifiche nell'anteprima. Ispeziona `data.launch` prima di decidere se confermare.

| Cosa è cambiato? | `data.launch` | Effetto della conferma |
| --- | --- | --- |
| L'approvazione corrisponde ancora | `unchanged` | L'approvazione di avvio salvata rimane valida. |
| Differisce solo l'osservazione nativa | `renew` | Omnitron rinnova l'approvazione utilizzando tale osservazione. |
| L'avvio precedente non può essere riprodotto dalle nuove evidenze | `separate-review-required` | Il monitoraggio riceve la nuova osservazione. L'avvio salvato rimane invariato. |

Se l'avvio richiede una propria revisione, ispezionalo con `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Per confermare, passa l'esatto `data.digest` a `omnitron stack revalidate sample dev --review <digest>`. Questo comando ispeziona nuovamente i container. Un container sostitutivo oppure una modifica del proprietario, della configurazione o del binding di ingresso blocca la conferma. Nessuno dei due passaggi avvia applicazioni, esegue il provisioning dei container, seleziona una release o esegue migrazioni.

### Ricaricare un modulo Lua del gateway locale {#reload-local-gateway}

Su uno stack locale in esecuzione da albero di lavoro, con titolarità indipendente e un container gateway preservato, un amministratore può esaminare e ricaricare un singolo file `lua/*.lua` esistente (modalità `0644`) modificato tra due distinti commit Git da 40 caratteri senza arrestare le applicazioni né sostituire il container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'anteprima legge entrambi i commit dagli oggetti Git locali, verifica che HEAD, l'indice Git e i file montati attivi corrispondano a `--to`, valida i quattro mount in sola lettura del gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) e restituisce `operation: "reload"` (oppure `"adopt"` quando un ricaricamento precedentemente confermato attende solo la riconciliazione del monitor) insieme a un `digest` SHA-256 da 64 caratteri. Conferma con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Il ricaricamento verifica la configurazione di OpenResty, registra una ricevuta di intento privata in `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, invia un segnale `HUP`, attende i worker sostitutivi sotto lo stesso processo master e rinnova l'approvazione di avvio salvata solo quando `launch` è `renew`. Se la conferma RPC viene persa durante l'approvazione, la CLI termina con codice di uscita diverso da zero e `outcome: "unknown"` e non ritenta automaticamente; ispeziona lo stack ed esegui nuovamente l'anteprima prima di intraprendere un'altra azione.

Per uno stack locale disabilitato, usa `--retained-stop <uuid>` con l’UUID dell’arresto ancora valido completato con `--keep-infrastructure`. Ometti `--revalidate`. Verifica gli ID e gli orari di avvio di tutti i container conservati e gli hash Lua. Aggiungi `--review <digest>` per confermare con gli stessi commit e lo stesso UUID di arresto. Le applicazioni restano ferme. La ricevuta del gateway non autorizza migrazioni dell’SDK o del database.

### Riavvio con infrastruttura preservata {#restart-with-preserved-infrastructure}

Per una release mantenuta, ispeziona l'avvio con preservazione prima dell'esecuzione:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Dopo l'arresto revisionato, usa il digest restituito per quell'esatto avvio:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

L'avvio con preservazione riverifica l'ammissione della release e le evidenze dell'infrastruttura nativa. Salta il provisioning, il setup, le migrazioni, gli upload statici e il provisioning dell'ambiente; una mancata corrispondenza rifiuta l'avvio. Una modifica al runtime o al percorso di installazione può invalidare il digest precedente, richiedendo una nuova revisione.

`stack stop --keep-infrastructure` seleziona in modo persistente la politica di preservazione. Un avvio semplice o un avvio automatico non può sostituirla silenziosamente con la riconciliazione. `--infrastructure reconcile` esplicito è un'operazione di provisioning, setup e migrazione soggetta a revisione separata. Vedi [titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership) per il confine di responsabilità.

Prima di un primo avvio o dopo aver modificato un ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Lo stesso report appare in **Stacks → Diagnose** nella Console. Il JSON include `checkedAt`, `durationMs`, `status`, `checks` strutturati e la copertura `deferred` esplicita. Il codice di uscita `0` indica che le verifiche dei prerequisiti sono state superate, eventualmente con creazioni o download pianificati; `1` indica che sono stati rilevati elementi bloccanti; `2` indica che le evidenze sono incomplete o che la richiesta non è riuscita. Una verifica dei prerequisiti riuscita non certifica le migrazioni del database né l'avvio delle applicazioni. Non viene eseguito alcun provisioning né alcuna migrazione.

Le verifiche Docker locali includono la titolarità dichiarata dei container, le modifiche alle specifiche, lo stato di salute, la disponibilità di immagini e volumi denominati, i bind mount e i conflitti di porte sull'host. Le verifiche sugli host target remoti rimangono esplicitamente incomplete; `infra inspect` e `node check` forniscono evidenze complementari. La configurazione del progetto è la configurazione caricata dal daemon; ricaricala dopo aver modificato i file di configurazione del progetto.

### Spostare uno stack arrestato su un nodo revisionato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce le dichiarazioni di deployment portabili sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione pubblica dell'host e i digest delle unità per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni dell'host revisionate utilizzando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i subaddress Monero mainnet emessi rispetto a un wallet utilizzando impronte con salt lette dallo standard input. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Esamina la release e il destinatario di uno stack arrestato. Passando il digest restituito a `--review` si registra tale posizionamento (conferma gli avvii con `stack confirm-start --journal-run <ids...>`). |

Una decisione di posizionamento identifica la destinazione. Verifica la salute del runtime e i dati delle applicazioni dopo l'avvio. [Ciclo di vita delle release](./releases.md)

## Ciclo di vita delle app {#app-lifecycle}

`omnitron watch` controlla l'osservazione dei sorgenti per una singola applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione, `omnitron watch suspend <app>` per sospenderla mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per le modifiche future.

Questi comandi accettano un argomento `[app]`. Senza alcuna app, operano su **tutte** le app gestite.

`start`, `stop` e `restart` emettono solo output testuale e rifiutano `--json` e `OMNITRON_OUTPUT=json` prima di avviare un'azione. Usa `omnitron list --json` per un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------ |
| `omnitron start [app]` | Avvia un'app denominata tramite il daemon in esecuzione. Un avvio esteso all'intera flotta può anche avviare un daemon arrestato. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica un'applicazione supervisionata denominata un processo figlio alla volta. Le applicazioni classiche vengono riavviate. L'attuale comando globale invoca un riavvio completo. |

Usa un nome completo dell'applicazione come `omnitron start project/test/api` o `omnitron stop project/test/api` per limitare la richiesta a un singolo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di avvio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede all'operatore di selezionare il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal progetto e dallo stack corrispondenti. Se uno start con nome non riesce a raggiungere il daemon, termina con un errore. Avviare il daemon con `omnitron up` può anche avviare gli stack configurati. Usa `omnitron stop all` per indirizzare ogni applicazione gestita. Queste operazioni richiedono un daemon reattivo. Conferma sempre lo stato osservato dell'applicazione con `omnitron list --json` dopo un messaggio di daemon non disponibile o una connessione interrotta invece di ritentare alla cieca. Usa `omnitron down` per un arresto esplicito del daemon.

Un comando `stop` con nome controlla il gruppo di processi corrente; **non** rende persistente un'esclusione dell'applicazione in uno stack abilitato. Un successivo avvio dello stack o un ripristino all'avvio del sistema può avviare nuovamente tale applicazione. Non utilizzare una ricevuta di arresto riuscita come garanzia che una porta o un'identità di carico di lavoro rimanga disponibile per una sostituzione. `stack stop` registra un intento persistente per **l'intero stack**; non sostituisce l'esclusione di una singola applicazione mentre i suoi elementi fratelli rimangono attivi. Il [contratto di proprietà con ambito](./backend-handoff.md#owner-compatibility) fornisce la barriera a livello inferiore, ma il ciclo di vita pubblico per singola applicazione non espone ancora tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una riga per app, poi una per ogni processo della topologia |
| `omnitron status` | Panoramica dell'intero demone (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione risolta dell'ecosistema |
| `omnitron init [--force]` | Scrive uno starter nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma o l'opzione esplicita `--force`. |
| `omnitron init --existing --check` | Visualizza in anteprima le dichiarazioni del framework e la configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota dell'applicazione e dello stack per la registrazione. |

Annullando il prompt di sovrascrittura con Ctrl+C si mantiene la configurazione esistente e si esce con stato `130`. La sostituzione non interattiva richiede `--force`. Da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano funzionalità indipendenti per un nuovo [starter di progetto](./projects.md#choose-a-project). Per i workspace esistenti, segui la [guida alla registrazione](./projects.md#bring-an-existing-project).

**Come leggere le righe figlie di `omnitron list`.** Ogni riga rientrata rappresenta
una voce della topologia dei processi dell'app, e due delle sue colonne esprimono
un'informazione che un singolo numero non può rendere.

Una voce di tipo pool — ovvero che dichiara `instances > 1` — esegue più
processi e la riga stampa uno dei relativi PID, quindi riporta anche
il conteggio dei worker attivi: `transform (worker) ×2`. Quando tale conteggio si
discosta da quanto dichiarato dalla topologia viene mostrato come `×1/2` in
giallo; `doctor` segnala la stessa deriva come anomalia.

`RST` mostra `-`, non `0`, quando nulla tiene traccia dei riavvii di quella riga.
Il supervisore mantiene un conteggio dei riavvii per ciascun processo figlio e un pool non è un
processo figlio del supervisore, quindi per una riga pool la risposta onesta è che non viene
tracciata. `0` farebbe sembrare identici "mai riavviato" e "non conteggiato".

`UPTIME` è l'uptime del processo il cui PID è stampato nella riga —
non quello dell'app. Un processo figlio riavviato un'ora fa sotto un'app
attiva da una settimana mostra un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector limitati di Console **System**. Un nodo specificato per nome viene interrogato attraverso la mesh autenticata. L'output JSON include il target, i tempi di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per verificare eventuali errori dei singoli collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio dell'host troppo avanti. Il JSON contiene comunque tutte le misurazioni riuscite.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, tutte le applicazioni segnalate online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout di trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia dei deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi indipendenti per owner e guardian del backend. Consulta [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per preparazione, ripristino da crash, ambito di sistema e confini di errore dell'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Visualizza i log in tempo reale. Ometti `[app]` per leggere il log del demone stesso.

| Opzione | Effetto |
| ------ | ------ |
| `-f, --follow` | Trasmetti in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Severità minima per `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
| `-g, --grep <pattern>` | Filtra tramite espressione regolare sul messaggio |
| `--file` | Legge dai file di log (fallback automatico quando il demone è offline) |
| `--node <name-or-id>` | Legge i record replicati da un nodo remoto registrato; non effettua mai il fallback sui file locali |

Usa l'handle completo dell'applicazione per la diagnostica in produzione:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` risolve il nome di un nodo o un prefisso univoco dell'ID tramite il registro e utilizza
lo stesso contratto `OmnitronLogs.streamLogs` di Console. `--node` e `--file`
si escludono a vicenda. Ometti `--node` per la macchina locale. L'output JSON registra
l'origine e il nodo; un risultato vuoto non dimostra che non si sia verificata alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard interattiva da terminale che mostra in tempo reale lo stato per processo, la CPU, la memoria RSS
e i conteggi dei riavvii. Premi `q` per uscire; rifiuta `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Report composito dello stato di salute del demone e delle applicazioni ricavato dagli indicatori `titan-health`.
Ometti `[app]` per il riepilogo completo del demone; supporta `--json` ed esce con codice diverso da zero
quando lo stato complessivo è degradato o non integro.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot di CPU, memoria, latenza, contatori RPC correnti e conferma dell'archiviazione
delle metriche (`storage.status`). Supporta `--json`.

| Opzione | Effetto |
| --- | --- |
| `--local-postgres-waits` | Ispeziona le attese aggregate e i contatori delle tabelle utilizzando il profilo PostgreSQL locale del control-plane |

### `omnitron telemetry reset` {#telemetry-reset}

Gli amministratori possono cancellare separatamente metriche e log operativi dalla CLI o dalla Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Con `--dry-run` (predefinito), gli amministratori verificano le dimensioni della cronologia selezionata. `--scope` accetta `metrics`, `logs` o `both`. Il ripristino elimina definitivamente questa cronologia per tutte le applicazioni nel database PostgreSQL del controller, comprese le copie sincronizzate. I record di audit, i file e i database remoti rimangono intatti. In seguito possono comparire voci nuove o in coda.

Conferma una sola volta con `--review <uuid>` entro due minuti nella stessa sessione e con lo stesso ambito. Se la risposta va persa, verifica la ricevuta con `--receipt <uuid>` e il medesimo ambito. Non ripetere l’operazione.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata e la disponibilità HTTP/TCP.
Un processo attivo o una risposta HTTP 200 non possono prevalere su un controllo applicativo fallito. Senza nome
dell'app, include ogni applicazione locale e l'infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per ottenere lo stesso report strutturato. Sia la
modalità testuale sia quella JSON escono con stato 1 quando un controllo risulta degradato o non integro;
l'output JSON conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Scansiona i container Docker locali e gli host SSH registrati tramite
`OmnitronDiscovery.scanAll` per individuare processi e container gestiti da Omnitron
non ancora tracciati nel registro. Utile durante l'adozione di una flotta esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in esecuzione. Il nome del
processo è obbligatorio; le applicazioni classiche e i processi singleton non possono essere ridimensionati.
Il conteggio deve essere un intero positivo sicuro. Un pool fisso accetta da 1 fino al valore
configurato di `maxInstances` (la dimensione dichiarata quando non è configurato alcun massimo).
Un pool automatico mantiene la dimensione iniziale dichiarata come minimo e utilizza il massimo
configurato, oppure quattro volte la dimensione iniziale se omesso.

Questa operazione modifica i membri a runtime fino al riavvio. Non riscrive la configurazione
dell'applicazione; il riavvio ripristina la dimensione dichiarata e la scalabilità automatica rimane
attiva. Il risultato riporta il conteggio osservato del pool selezionato. Per gli agent,
`omnitron --json scale <app> <count> --process <name>` restituisce la richiesta,
l'osservazione e `lifetime: "until-restart"`. Se una richiesta inviata va in timeout o
il suo esito è sconosciuto, ispeziona quel pool prima di riprovare.

L'owner deve pubblicizzare `processPoolResize@1`. Un owner precedente rifiuta la richiesta
senza modificare l'applicazione. Aggiornare solo il backend non aggiunge questa
funzionalità a un owner in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un unico passaggio sull'intera installazione che segnala i problemi insieme alle
evidenze che li identificano e al comando per risolverli.

Legge direttamente il database anziché passare dal demone,
perché un demone il cui schema è scomparso continua comunque a rispondere
perfettamente alle RPC.

**Cosa esamina.** L'`id` di ogni segnalazione inizia con l'area da cui
proviene, quindi questa tabella corrisponde esattamente all'elenco usato nell'output:

| Area | Cosa controlla |
| ---- | ---------------- |
| `daemon` | Se risponde, quanto velocemente, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | Le app gestite e i rispettivi sottoprocessi, e le porte che dichiarano rispetto alle porte su cui rispondono |
| `disk` | Spazio libero sul filesystem dell'istanza e stato di RAID Linux o NVMe. [Ispeziona un avviso di archiviazione](./diagnostics.md#host-storage-health). |
| `infra` | Container dell'infrastruttura, il loro stato di salute, le porte pubblicate e i container scollegati dallo stack |
| `db` | Raggiungibilità, tabelle necessarie al demone, migrazioni pendenti e una tabella che presenta bloat anziché essere semplicemente grande |
| `build` | Sorgenti più recenti del relativo output di build, sorgenti mai compilati e un demone più vecchio della build che sta eseguendo |
| `webapp` | Se la Console viene servita e se il suo proxy raggiunge il demone |
| `logs` | Un singolo messaggio che domina gli errori della giornata; ripetizioni dominanti pur in assenza di un singolo messaggio prevalente; righe memorizzate due volte; un'operazione ritentata senza limite |
| `alerts` | Regole di avviso abilitate la cui espressione non può mai attivarsi |
| `metrics` | Se arrivano in generale misurazioni di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file anziché dal demone |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il demone è raggiungibile dall'esterno di questo host |
| `doctor` | Un controllo fallito per cause proprie, affinché nessuna lacuna passi sotto silenzio |

| Opzione | Effetto |
| ------ | ------ |
| `--json` | Output leggibile da macchina (vedi sotto) |

Il codice di uscita è `1` quando almeno una segnalazione ha severità `error`, quindi
funziona come gate CI.

**Cosa significa "nessun problema trovato".** Un controllo che non può essere eseguito viene
segnalato separatamente da uno che è stato eseguito e non ha trovato nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca cinque controlli e un
demone che non risponde ne blocca sette. Senza questa sezione, una
lacuna silenziosa e un risultato pulito verrebbero stampati in modo identico, indirizzando
l'operatore in direzioni opposte.

Con `--json` la stessa distinzione corrisponde a due campi:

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

`ok` significa "non è stato trovato nulla"; `complete` significa "è stato esaminato
tutto". Un gate che legge solo `ok` non può distinguere un'installazione sana
da una non esaminata.

Le segnalazioni hanno un `id` stabile — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e così via. Una voce `skipped` indica l'`id`
con cui il controllo avrebbe effettuato la segnalazione, oppure `prefix.*` quando un controllo
ne segnala diversi.

`project.config-unloadable` merita di essere conosciuto prima che ti serva:
il demone rifiuta di avviarsi con una configurazione che non riesce a caricare,
anziché avviarsi senza app, quindi questa segnalazione corrisponde a ciò che un
`omnitron up` fallito nella directory di quel progetto ti avrebbe mostrato. Il
controllo legge i file invece di interrogare il demone, perché un
demone che conserva in memoria una configurazione caricata ore prima non può sapere se il
file è stato modificato nel frattempo.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app — servizi esposti, ripartizione della
memoria, richieste in sospeso.

| Opzione | Effetto |
| ------ | ------ |
| `--graph` | Genera il grafo delle dipendenze DI live invece di memoria/servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un singolo token e alla sua chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinito `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono interpretati come JSON quando hanno l'aspetto di JSON, altrimenti
come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'applicazione (dopo l'unione degli override di progetto,
stack e per singola app) con i valori segreti oscurati per impostazione predefinita. Supporta
`--json`.

| Opzione | Effetto |
| --- | --- |
| `--reveal` | Mostra i valori segreti in chiaro (solo `admin`; chiama `OmnitronDaemon.revealEnv` e registra una voce nell'audit trail) |

## Demoni remoti {#remote-daemons}

Usa gli stessi [controlli di ruolo e processo](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Rimuove la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias>` | Ispeziona i ruoli in esecuzione, le osservazioni dell'owner e i processi delle applicazioni |

## Operazioni sulla flotta {#fleet-operations}

Aggrega su tutti i nodi remoti (e sul daemon locale).

| Comando | Effetto |
| ------- | ------ |
| `omnitron fleet status` | Stato dell'intera flotta |
| `omnitron fleet health` | Stato di salute dell'intera flotta |
| `omnitron fleet metrics` | Metriche aggregate dell'intera flotta |

Per un sistema Linux registrato, segui [distribuzione e transizione](./cluster.md#linux-system-delivery).
Per gli asset dell'applicazione, consulta [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------ |
| `omnitron cluster status` | Autorità confermata, motivazione, freschezza del lease, epoca e operazioni con fencing per destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente come amministratore |

Le operazioni di cluster richiedono `cluster.enabled: true` nella configurazione del daemon.

## Segreti (cifrati a riposo) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------ |
| `omnitron secret set <key>` | Memorizza un segreto tramite input nascosto da terminale o stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decifrato |
| `omnitron secret list` | Elenca tutte le chiavi (valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |

Il daemon memorizza una busta cifrata nel proprio archivio di stato SQLite; il precedente `~/.omnitron/secrets.enc` è una sorgente di migrazione legacy. Un daemon in esecuzione detiene la proprietà delle scritture sul vault. Una scrittura RPC rifiutata non ricorre mai alla modifica dei suoi file.

Ometti il valore per inserirlo senza eco nel terminale, oppure forniscilo da una sorgente sicura su stdin. L'input è limitato a 64 KiB; un eventuale LF o CRLF finale viene rimosso. L'input vuoto e sorgenti posizionali/`--stdin` in conflitto vengono rifiutati. I valori posizionali restano compatibili, ma emettono un avviso perché la cronologia della shell e gli argomenti del processo possono esporli. `secret get` stampa intenzionalmente il valore; usalo solo quando tale output è voluto.

Mantieni i riferimenti nella configurazione del progetto, ad esempio `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano quale applicazione riceve il valore. Non inserire credenziali nei file sorgente, nei bundle frontend o negli argomenti dei comandi. La cifratura a riposo non elimina la necessità di proteggere la passphrase del vault, i backup dello stato e l'account dell'host.

Il deployment remoto invia la configurazione risolta e l'ambiente di migrazione attraverso il canale SSH stdin di Xec, anziché incorporare le credenziali negli argomenti dei comandi. Il lease di deployment esistente continua a proteggere con fencing tali operazioni. La configurazione del nodo viene materializzata in file privati (0600) in modo che le applicazioni possano riavviarsi indipendentemente dal controller; un amministratore di quell'host può leggerla. L'output della migrazione utilizza il redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare esse stesse i valori segreti. Le migrazioni fallite o interrotte non vengono ritentate automaticamente: ispeziona il relativo registro prima di decidere se eseguirle nuovamente.

## Deployment {#deployment}

### Deployment del progetto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` esegue una pipeline di deployment a singolo passaggio registrata (verificata rispetto a `OMNITRON_DEPLOYMENT_TARGET` — vedi [Verifica di una ricevuta di deployment](./releases.md#deployment-target)) oppure una sostituzione nativa revisionata di una release immutabile:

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

Puoi anche distribuire o eseguire il rollback di una release compilata direttamente tramite `omnitron stack start <project> <stack> --release <id>`. Il ritorno a una release precedente utilizza lo stesso workflow revisionato con l'ID precedente. Per uno stack locale, vedi [Fissaggio di uno stack locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` sono comandi mantenuti solo per il rifiuto esplicito: terminano con un codice di uscita diverso da zero senza modificare le applicazioni perché il loro precedente percorso per singola app non poteva né installare una versione richiesta né ripristinare un artefatto precedente. Anche le corrispondenti mutazioni RPC oppongono un rifiuto prima che avvengano modifiche al database o ai processi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefatto applicativo senza distribuirlo né avviarlo. Per compilare una release con commit sorgente, manifest e gate, usa `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per ogni container Tor su questa macchina, oppure restringe la visualizzazione a un singolo `[project]` e `[stack]`. Supporta l'opzione globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruttura {#infrastructure}

Gestisci i container di infrastruttura (Postgres / Redis / MinIO / custom) predisposti secondo il campo `omnitronConfig.infrastructure` di ciascuna app.

| Comando | Effetto |
| ------- | ------ |
| `omnitron infra up` | Predispone e avvia tutti i servizi di infrastruttura |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente preservandone i volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host, oppure risolve uno stack registrato e ne mostra i container locali o le osservazioni remote per nodo. [Lettura dell'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log per uno o tutti i servizi di infrastruttura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue SQL una volta sola. Il comando restituisce lo stato di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisiona (`--dry-run`), esegue (`--review` + `--request-id` dopo aver arrestato le app con `--keep-infrastructure`) o ispeziona (`--status`) le migrazioni tramite il proprietario registrato dello stack (`OmnitronProject`). Senza `--stack` su un ecosistema standalone, esegue gli script `pnpm run migrate` del workspace in ordine di dipendenza. Vedi [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container di proprietà utilizzando i loro volumi esistenti. |

Le mutazioni dirette sull'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack con nome, utilizza il ciclo di vita del progetto e dello stack per predisporre o rimuovere i container. Un nodo registrato richiede l'ammissione attraverso il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la proprietà e utilizzano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida offline una definizione JSON e il relativo grafo delle dipendenze |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline show <id>` | Ispeziona una definizione e la sua revisione corrente |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON o sostituisce la sua revisione controllata senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Rende persistente una richiesta revisionata stabile senza eseguirla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Acquisisce e avvia una sola volta una richiesta preparata |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Riprende un checkpoint revisionato senza rieseguire il lavoro già completato |
| `omnitron pipeline reconcile <runId>` | Ispeziona le ricevute di avvio remote senza inviare nuovo lavoro |
| `omnitron pipeline run <id> [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Ispeziona passaggi, tentativi, stato, output conservato e verifica opzionale della ricevuta shell |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende l'esecuzione di propria competenza |

Tutti i metodi RPC delle pipeline richiedono `admin`. I parametri sono dati, non sostituzioni di codice sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero per il comando di stato. Consulta [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------- |
| `omnitron backup create [database]` | Esegue il backup di un database o, senza argomenti, di tutti i database dello stack con provisioning locale |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto corrente degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Esamina i database dello stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del daemon su questo host |
| `omnitron backup list` | Elenca i backup con il relativo ID, stack, target e bucket |
| `omnitron backup restore <id>` | Ripristina sull'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un database, `all` database o un passaggio `full` |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, il loro ultimo esito e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per omettere un database locale da un passaggio ricorrente `all` o `full`, configura una
[esclusione programmata del database](./configuration.md#scheduled-database-exclusions)
sul daemon proprietario della pianificazione. `omnitron backup schedules` identifica i
database disponibili solo per il backup manuale. Il suo output JSON include le
`scheduledDatabaseExclusions` caricate e gli `excludedDatabases` di ciascun passaggio. Un comando manuale
`omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Usa il progetto e lo stack espliciti per i backup delle risorse. L'infrastruttura mantenuta
mentre i writer dell'applicazione sono fermi rimane indirizzabile. Il daemon verifica
la proprietà del container e usa il suo ID immutabile. L'indice dell'archivio registra il
progetto, lo stack e il bucket; un ripristino rifiuta un'origine non disponibile invece di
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

Un passaggio `full` segnala ciascun target in modo indipendente, inclusi inventari di bucket
non dichiarati ed errori. Copre le risorse con provisioning sul daemon ricevente;
non contatta automaticamente i daemon remoti. L'inventario dei bucket MinIO proviene
dai `buckets` dichiarati dello stack. L'acquisizione esplicita di un artefatto può indicare un altro
bucket sullo stesso servizio con provisioning.

Il contenuto degli oggetti fluisce attraverso la pipeline di backup condivisa con concorrenza limitata.
Ogni operazione possiede una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi sull'host. Uno snapshot viene pubblicato solo dopo il trasferimento e la convalida
dell'archivio. Modifiche all'inventario durante la copia, nomi di oggetti non supportati e nomi
in collisione su un filesystem portabile causano un errore esplicito.

Questi archivi di oggetti preservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Un passaggio completo non è uno snapshot atomico tra i servizi.
Metti in quiescenza i writer quando è richiesta coerenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare i writer.

I dump dei database usano un file di staging privato e una scadenza unica per il processo locale,
la compressione, la scrittura su file e la pubblicazione. Il budget predefinito per il trasferimento del database è di
30 minuti per dump o ripristino. Configuralo su ciascun daemon, come descritto in
[policy di backup dei database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory che lo contiene vengono sincronizzati prima che venga confermata una pubblicazione riuscita. Se la pubblicazione
o l'indicizzazione non possono essere confermate, una destinazione completa viene conservata e l'errore
indica il file e l'incertezza. Ispeziona quel percorso e l'indice dei backup prima di
ripetere l'operazione.

I record `.meta.json` storici vengono rimossi solo dopo che l'indice SQLite conferma
in modo durevole la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o
una rimozione del file non riuscita conserva l'origine per un nuovo tentativo successivo. Questo protegge l'indice;
non verifica che un archivio possa ripristinare i dati della propria applicazione.

Richieste non riuscite, acquisizioni parziali e un passaggio di acquisizione vuoto restituiscono un exit status CLI
diverso da zero. Le mutazioni di ripristino e pianificazione richiedono una conferma positiva.
I comandi di lettura distinguono i dati diagnostici mancanti da un indice vuoto e mostrano
comunque gli stack non coperti quando non esistono backup o pianificazioni. Un passaggio pianificato precedentemente fallito
rimane un avviso in una query di stato altrimenti riuscita.

`omnitron backup schedules` segnala il budget effettivo di trasferimento del database accanto
alle pianificazioni e ai loro ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto è un'operazione non riuscita, mai un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file di avvio personali di `psql` e si fermano al primo errore
SQL. Né un errore SQL né un timeout eseguono il rollback delle istruzioni già applicate al
target: il ripristino non è una singola transazione. Mantieni fermi i writer e
ispeziona la destinazione prima di decidere se ripristinare di nuovo o recuperare
in un altro modo.

L'uscita di un client Docker locale non dimostra che il relativo comando nel container sia
terminato. La pipeline segnala una pulizia irrisolta invece di dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo daemon;
i trasferimenti S3 e gli archivi Tor hanno limiti separati. Override per singolo database e
terminazione verificata di exec nel container non sono implementati.

### Ispezionare e riconciliare un'operazione {#backup-operation-recovery}

**Disponibile da Omnitron 0.4.13.** Questi comandi espongono il contratto
di operazione `OmnitronBackups` esistente. Usano le stesse ricevute del controller;
non esiste un registro separato dei job della CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` elenca i tentativi di backup e ripristino non terminati. Con un UUID completo
legge quel tentativo, inclusa la sua cronologia terminale. L'ispezione è in sola lettura.
L'annullamento e la riconciliazione richiedono un amministratore e l'esatta revisione
ispezionata. Una revisione obsoleta fallisce senza recuperarne una più recente né
ripetere l'azione.

`reconcile` osserva la stessa esecuzione; non ripete mai un dump o un ripristino.
`cancel` chiede al proprietario di interrompere quel tentativo e attende la sua conferma con limite temporale.
Una riconciliazione riuscita può restituire un backup **non riuscito**: ciò significa che ne è stata
confermata l'esecuzione interrotta, non che sia stato creato un archivio. Un esito non terminato o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta
completa nell'errore JSON. Un tentativo non esaminato mantiene la propria rivendicazione sulla risorsa. Nessuno dei due comandi promuove
un archivio incompleto né inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggi il suo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` significa che la scadenza
è trascorsa e l'esecuzione necessita ancora di riconciliazione. L'UUID dell'operazione collega la
ricevuta alla diagnostica del daemon con la fase di trasferimento e il conteggio dei byte
dell'archivio. Nelle build precedenti, consulta il passaggio pianificato corrispondente o l'errore del daemon
quando una ricevuta segnala solo `BACKUP_FAILED`.

### Esaminare un backup sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può usare `omnitron backup acknowledge`
per consentire un nuovo backup senza affermare che il precedente sia riuscito, fallito o terminato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, il motivo, il timestamp e la revisione
esaminata nella ricevuta originale. Il suo stato rimane `unknown`; non esistono prove di
completamento né un archivio certificato. Gli archivi esistenti e i file di staging
irrisolti rimangono intatti. Il vecchio ID operazione non può essere eseguito di nuovo. Un **nuovo** ID backup può
rivendicare il database, mentre il ripristino e altri effetti su quella risorsa rimangono bloccati
finché la riconciliazione nativa non conferma che la vecchia esecuzione si è fermata o è assente.
Il controller rifiuta la revisione mentre detiene ancora il tentativo o sta preparando un
passaggio di runtime. `backup operations` continua a mostrare i tentativi sconosciuti esaminati.

Un exit status zero conferma solo che la revisione è stata registrata. Dopo una risposta
interrotta, ispeziona la ricevuta originale invece di ripetere la decisione con una
revisione più recente. L'annullamento e la riconciliazione mantengono i propri controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` usa lo stesso journal delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita,
l'arresto pulito del proprietario registrato e prove di processo native, e un runtime selezionato
che supporti la revisione dei backup. Il comando **non** arresta i servizi autonomamente. Prepara
la finestra di manutenzione e il rollback prima di questo percorso; il normale comando online
non richiede alcun arresto su un controller compatibile.

Una volta registrata una revisione, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non può preservarne la cronologia e la restrizione di ripristino.
Il rollback deve mantenere un backend compatibile, anche se le release dell'applicazione o il
proprietario dell'esecuzione tornano alle versioni precedenti. Questa è una decisione di ammissione,
non una riparazione della ricevuta di esecuzione mancante.

Le pianificazioni persistono tra i riavvii del daemon; non vengono eseguite mentre il daemon è fermo.
L'acquisizione attiva, il ripristino e la conservazione pianificata bloccano il passaggio di backend. La preparazione
mette in pausa l'ammissione delle pianificazioni e un passaggio annullato riattiva le pianificazioni persistite.

Omnitron 0.4.9 protegge inoltre le operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione dell'archivio è asincrona, quindi l'eliminazione di file di grandi dimensioni non blocca
RPC o heartbeat. Il ripristino e l'eliminazione di un archivio sono serializzati; archivi
indipendenti restano indipendenti. Un'eliminazione viene confermata solo dopo che i relativi file e la
voce nell'indice sono stati rimossi. In caso di errore, ispeziona l'ID segnalato prima di riprovare:
i file potrebbero essere già assenti mentre l'indice conserva la pulizia non completata.
L'elenco non completa mai implicitamente tale eliminazione.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------- |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Scala un deployment |

## Nodi (macchine infrastrutturali) {#nodes-infrastructure-machines}

Registra macchine fisiche o virtuali per le operazioni sulla flotta e i
deploy remoti. A differenza dei `remote daemons`, i nodi sono target SSH
su cui può essere in esecuzione o meno un daemon.

| Comando | Effetto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodi registrati e ultima connettività osservata. `--json` restituisce gli ID completi in `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (vedi i flag qui sotto) |
| `omnitron node update <id> ...` | Aggiorna un nodo |
| `omnitron node remove <id>` (alias `rm`) | Rimuove un nodo |
| `omnitron node check [id]` | Verifica della connettività (tutti i nodi se omesso) |
| `omnitron node ssh-keys` | Elenca le chiavi SSH disponibili in `~/.ssh/` |
| `omnitron node reconcile <node>` | Ispeziona le metriche storiche non verificate; solo amministratori |
| `omnitron node alert-drill <node> [--reconnect]` | Accoda e verifica un [incidente di test contrassegnato](./observability.md#alert-drill) da un worker registrato. Richiede un amministratore. |

Usa `omnitron --json node list` per l'automazione della flotta. Ogni nodo include il proprio ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato null significa che il controller non dispone ancora di alcuna osservazione. Lo stesso comando funziona anche con controller meno recenti.

Gli strumenti browser e CLI che interpretano i risultati grezzi di node-check possono importare
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e i tipi `OmnitronCheck` /
`OmnitronFinding` da `@omnitron-dev/omnitron/node-check`. Questa utility classifica
ogni osservazione in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
affinché i timeout SSH o un output malformato non vengano mai interpretati erroneamente come `not-installed` o
`not-running`.

Per l'autenticazione tramite chiave SSH, il registro dei nodi conserva un riferimento a file oppure una chiave privata cifrata. Durante la lettura o la modifica di un nodo viene mostrato **Keep stored key** per una chiave inline. La modifica dell'host, della porta o dell'account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault all'avvio. Se il vault non è disponibile, la credenziale originale viene mantenuta per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è di sola lettura a meno che non venga specificato `--restore`. Confronta i campioni
conservati dalla sorgente con PostgreSQL utilizzando il timestamp originale, il valore e le
etichette normalizzate. I campioni corrispondenti vengono riutilizzati; i campioni mancanti vengono ripristinati tramite la
transazione di storage durevole di Titan. La sorgente accetta la prova solo dopo tale commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha valore predefinito `1` e accetta `1..2000`; una pagina contiene al massimo 256 voci
e 2 MiB. L'output JSON include i conteggi, le righe sorgente non risolte e un oggetto `continuation`.
Riprendi i suoi campi `after`, `through` e `epoch` utilizzando `--after`, `--through` e
`--epoch`. Dopo una conferma fallita, riprova con lo stesso cursore. Ripetere una
riparazione completata non crea nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo meno recente senza
voci non verificate risponde con una no-op. Per un nodo meno recente con lacune, prepara un
aggiornamento compatibile o un worker di manutenzione revisionato; il comando non esegue silenziosamente
codice via SSH. Consulta [riconciliazione storica](./cluster.md#reconcile-historical-metric-receipts).

### Flag di `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obbligatorio | Predefinito |
| ---- | -------- | ------- |
| `--name <name>` | sì | — |
| `--host <host>` | sì | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt nascosto nel terminale, oppure lettura da una pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, un terminale interattivo mostra un prompt mascherato: **Invio**
invia la password o la passphrase della chiave e **Ctrl+C** annulla senza modificare il nodo.
Una pipe viene letta fino a EOF; un eventuale LF/CRLF finale viene rimosso, mentre gli spazi vengono preservati.
L'input è limitato a 64 KiB. I segreti non vengono mai passati come argomenti da riga di comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Con `node update`, il segreto appartiene al metodo di autenticazione registrato per il nodo, a meno che
`--ssh-auth` non lo modifichi esplicitamente. Pertanto, un nodo esistente autenticato tramite chiave riceve la passphrase
della chiave senza dover ripetere `--ssh-auth key`.

## Webapp (interfaccia Console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------ |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia la Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container di proprietà di questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre la Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 fornisce un ciclo di vita unificato della Console per CLI e daemon. Il comando start utilizza
il socket amministratore locale del daemon attivo insieme alle sue porte configurate e alla
policy di pubblicazione. Status e stop ispezionano Docker in modo indipendente, così un backend
in errore non impedisce l'arresto della relativa Console. Un aggiornamento del runtime revisionato attivo
riserva le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale.
Queste operazioni locali sul ciclo di vita utilizzano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano il flag globale `--json`. L'output di build include `distPath` e
`durationMs`; l'output del sottoprocesso di compilazione viene catturato. Start riporta i valori osservati
`running`, `healthy`, `port`, `url` e `autoStart`; stop riporta `stopped` e
`autoStart`. Un valore null per `autoStart` indica che non esisteva alcuna configurazione salvata del daemon da
aggiornare. Open attende il launcher del browser di sistema e riporta `browserOpened`
e se ha avviato prima la Console.

Gli errori del ciclo di vita distinguono `outcome: "not-started"` (ad esempio, il daemon
non è presente), `"unknown"` (l'operazione sul container è fallita e potrebbe aver apportato modifiche
parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo,
come l'apertura del browser di sistema, è fallito). Un esito applied
non costituisce un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Knowledge base (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------ |
| `omnitron kb mcp` | Avvia il server stdio MCP per gli assistenti AI |
| `omnitron kb index [--full] [--watch]` | Reindicizza la knowledge base |
| `omnitron kb status` | Stato di salute e statistiche dell'indice della KB |
| `omnitron kb query <question>` | Esegue una query di prova sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ---- | ------- |
| `0`  | Successo |
| `1`  | Errore generico (errore RPC, errore di configurazione, gate fallito o blocco) |
| `2`  | Daemon non raggiungibile, `JSON_OUTPUT_UNSUPPORTED`, mancata corrispondenza del checksum di `migrate verify` oppure evidenza incompleta di `stack diagnose` / `release status` |
| `3`  | Autorizzazione fallita |
| `130` | Interrotto con `Ctrl+C` (`SIGINT`) |

Combinato con l'output `--json`, questo è sufficiente per pilotare qualsiasi pipeline CI o
di agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — invia l'output in pipe a jq per qualsiasi
  controllo automatizzabile via script.
- **`omnitron logs my-app -f --grep error`** — restringe il follow su un
  pattern frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la
  stringa JSON racchiusa tra virgolette per l'argomento.
- **`omnitron status` prima di `up`** — verificare cosa è già in
  esecuzione previene doppi avvii accidentali.
- **`omnitron --json`** nei flussi di lavoro degli agenti — non effettuare mai il parsing
  dell'output formattato; non è stabile.

## Release {#releases}

`omnitron release` compila e verifica gli artefatti a partire dai commit di progetto e
runtime. Consulta [Release e verifica](./releases.md) per i comandi di build, attestazione,
trasferimento su artifact-store e conservazione.

Usa `omnitron release status <project>` per visualizzare gli stati correnti degli stack, la
raggiungibilità dei nodi e il numero di applicazioni accanto agli ultimi deploy registrati.
`--json` trasporta le stesse evidenze. L'uscita con codice `2` segnala una risposta incompleta,
inclusa un'identità di release corrente non segnalata; non deve essere interpretata come
«nulla di distribuito». `release list` e `show` descrivono gli artefatti del controller
e la cronologia di audit, non garantiscono che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita di sola
lettura degli archivi conservati di ciascuno stack, del bootstrap e della build del framework
riportata. Non riavvia le applicazioni né modifica le rispettive evidenze di avvio. L'hash SHA-256
e la dimensione in byte dell'archivio identificano ogni release corrispondente nel catalogo; modifiche,
corrispondenze ambigue e backend dei nodi non disponibili restano visibili. Il JSON mantiene questi
risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit.
Un bootstrap corrispondente rappresenta una verifica parziale, non la prova di tutto il codice installato o caricato.
L'operazione è disponibile per i viewer ed è soggetta a limiti su nodi, archivi e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni importanti |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento degli account del progetto su uno stack remoto. `--username` crea un account e salva la password generata nel vault; `--show` e `--census` consentono di ispezionarlo. `--remove` richiede l'id dell'account. Il progetto fornisce il proprio modello di ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Legge per impostazione predefinita il blocco di manutenzione del gateway. `on --minutes 15` imposta un blocco a tempo determinato; `off` lo rilascia. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione specificata su un demone remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Importazioni identiche riutilizzano la voce immutabile del catalogo. |
| `omnitron fleet rollout builds` | Elenca commit del catalogo, architetture, versioni di Node e digest. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build del catalogo corrispondenti. `--apply` invia il piano dopo la qualificazione di tutti i nodi. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento gestito del backend revisionato nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato e il risultato di ciascun server. Usa `--wait` per seguirlo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica un risultato incerto rispetto alle evidenze correnti del nodo (usa `--superseded-by` quando riconcili rispetto a un commit sigillato più recente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mantiene pool immutabili di asset statici tra le release su un nodo remoto o localmente (`--local`). Vedi [Pool immutabili di asset statici](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flusso di lavoro locale del custodian su socket Unix per l'approvazione bilaterale Ed25519 + X25519 dei binding di infrastruttura legacy. Vedi [Binding di infrastruttura mantenuti](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Ispeziona le CLI dei provider di Agent Studio installate localmente e la prontezza degli adapter. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Collega un adapter di abbonamento locale a un workspace di progetto o a una planning room. Vedi [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla le versioni conservate. Un working tree sporco richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un secret del vault senza stamparne il valore. `--bytes` accetta 16–1024, predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una coppia composta da password RPC e valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi dell'host remoto senza modificarli. Selettori opzionali ripetibili: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche del control-plane, dalla più recente. Filtra con `--action`, `--resource`, `--actor` e `--before`. Continua una pagina con `--before-id <entry-id>`; non combinare le due opzioni di cursore. `--limit` accetta 1–500, predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` mostra un'anteprima della rimozione in transazioni sottoposte a rollback
e `--leftovers apply` richiede la rimozione con commit. Ispeziona il censimento e la
policy del progetto prima di applicare la pulizia.

Le ricevute dei piani della flotta espongono le `backupOperations` di ciascuna destinazione. La CLI e la Console
ne mostrano ID, revisioni e risorse prima di applicare il piano. Gli archivi completati
restano disponibili. Un tentativo terminato non richiede annullamento; tentativi modificati o
nuovi tentativi attivi richiedono una nuova revisione. Il rollback automatico non ha il permesso
di annullare backup avviati dopo la pianificazione.

## Ripristino della flotta e ingress dell'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare
l'attivazione di un bundle a partire dalla sua ricevuta. Usa la ricevuta prodotta dall'operazione
pertinente; il ripristino non è una nuova release né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host in modo indipendente dagli stack
applicativi. Le operazioni guidate da manifest usano `expectedGeneration` per i controlli compare-and-swap,
in modo che un piano obsoleto non possa sovrascrivere uno stato del proprietario più recente:

- `omnitron --json infra ingress configure <host.json>` — configurazione immutabile una tantum del proxy dell'host
- `omnitron --json infra ingress status` — legge le generazioni configurate e osservate, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verifica di ammissione in sola lettura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging immutabile + `nginx -t` reale (`nativeConfigValidated: true`, restituisce `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — pubblicazione atomica tramite symlink + conferma in loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale)
- `omnitron --json infra ingress remove <manifest.json>` — rimuove un proprietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — esegue il rollback di un proprietario usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — esegue il rollback di un passaggio di consegne iniziale di origine legacy sequence-1 prima che si unisca un altro tenant
- `omnitron --json infra ingress recover` — riconcilia un journal di pubblicazione o takeover interrotto

Vedi [Ingress pubblico di proprietà dell'host](./infrastructure.md#host-owned-public-ingress) per gli schemi dei manifest e i prerequisiti di takeover.

Per una finestra di manutenzione controllata, preserva i domini, il TLS e le
porte riservate del proprietario e usa `[{ "path": "/", "deny": 503 }]` per le location di ciascuna route.
Valida e applica prima di modificare i relativi servizi o i mount statici. HTTPS restituisce
`503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie
route. Conserva la generazione precedente e la revisione del proprietario di manutenzione per
`infra ingress restore`. Apri il traffico solo dopo che i controlli privati di readiness hanno avuto successo.
Il ripristino dell'ingress modifica il routing, non i processi applicativi o i dati. Lo stato di manutenzione
persiste tra i riavvii del demone fino a una pubblicazione o a un ripristino esplicito.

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

Vedi [Accesso alla Console](./access.md) per l'inserimento della password, la paginazione degli account e le modifiche atomiche dei ruoli. Vedi [Workspace SSH](./terminal.md) per i pin host verificati in modo indipendente, la proprietà delle sessioni e la disconnessione con `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la registrazione revisionata sull'host di commissioning offline. Fornisci `--key-file` e `--output` per scrivere la registrazione pubblica firmata. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal demone in esecuzione |
| `omnitron access users` | Elenco sicuro degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account con una password letta da prompt nascosto o da stdin |
| `omnitron access role` | Modifica del ruolo compare-and-swap e revoca della sessione |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o considera esplicitamente attendibile l'impronta di un host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di proprietà |

## Workspace dei file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit della Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate usano un `--version` osservato. Per una directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` seleziona esplicitamente un file di archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` sonda la coppia di nodi. Vedi [Workspace dei file](./files.md) per flag, esempi, proprietà, limiti e ripristino.

Il JSON di arresto/stato dello stack include una `stopOperation` durevole con conferma per singolo nodo.
Una risposta persa risulta non confermata e la CLI termina con esito negativo finché ogni nodo richiesto
non conferma l'arresto. Vedi [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per i tentativi ripetuti, i binding di allocazione esistenti e i prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Demone](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento dei servizi](./services-reference.md) — la superficie RPC a cui si rivolge
  ogni comando della CLI
- [Console](./console.md) — l'equivalente GUI
