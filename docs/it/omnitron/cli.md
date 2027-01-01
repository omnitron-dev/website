---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Consulta i comandi per attività, verifica cosa autorizza una revisione e trova la guida operatore corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "5b274b0a0ab6cc68"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è il singolo eseguibile binario. I comandi di gestione utilizzano Netron RPC
tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e migrazione
vengono eseguiti nel processo CLI; le migrazioni delle applicazioni possono essere eseguite senza un
daemon in esecuzione.

Usa `omnitron <group> <command> --help` per verificare le opzioni nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

## Verifica di un nodo in esecuzione {#check-a-running-node}

Inizia con verifiche in sola lettura. Sostituisci `edge` con un nome dall'elenco.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Cosa vuoi sapere | Dove guardare |
| --- | --- |
| Quale codice ha inviato la richiesta? | La versione della CLI appartiene alla macchina che esegue il comando, anche per una richiesta remota. |
| L'intero nodo si è aggiornato? | Confronta il pacchetto e il commit Git in ciascuna riga backend, owner e guardian. Un handoff del backend può lasciare gli altri ruoli su una build precedente. |
| L'osservazione è aggiornata? | Controlla **Owner RPC**, l'età dell'osservazione e l'epoca dell'owner prima di interpretare lo stato dei processi. |
| Perché un'app in esecuzione non ha un PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe indentate dei processi per conoscere i loro nomi, stati e PID. Un trattino indica che non è stato fornito alcun PID per quella riga. |
| L'app è pronta a servire richieste? | Usa `omnitron stack status <project> <stack>` per confermare lo stato di salute e la release. Un processo online può comunque essere in attesa di una dipendenza. |

I peer più vecchi possono omettere una versione o i processi figli. Considera `not reported` come evidenza mancante. Per l'automazione, richiedi `omnitron --json remote status edge` e ispeziona i ruoli e le generazioni delle applicazioni restituiti.

## Ispezione di uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi da `omnitron stack list`. Questo
generatore formatta solo comandi in sola lettura. I nomi restano nel tuo browser.
Esegui tu stesso il comando risultante sul controller previsto.

<StackInspection hydrate="visible" locale="it" />

Ad esempio, inizia con uno snapshot, quindi attendi due osservazioni sane
degli stessi processi. Sostituisci `reports` e `dev` con il tuo progetto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Perché attendere due volte?** Un sostituto può andare online tra un'osservazione e l'altra.
La CLI verifica la generazione, il PID e il conteggio dei riavvii di ciascun processo, insieme
alle evidenze di release, avvio e infrastruttura. Un cambio di identità
avvia una nuova coppia di osservazioni. Un timeout lascia lo stack invariato.

Se manca un prerequisito, [ispeziona le modifiche pianificate](#stack-management)
prima di decidere l'avvio. Per un trasferimento remoto, confronta l'operazione
con il [registro di distribuzione](#trace-a-deployment). Puoi anche
[verificare lo stesso ambito in Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Variabile d'ambiente            | Effetto                                                            |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON leggibile dalle macchine; disattiva spinner e formattazione   |
| `--version`                               | Stampa la versione della CLI                                       |
| `--help`                                  | Guida per singolo comando                                          |

I comandi che supportano `--json` restituiscono un risultato `{ "ok": true, "data": ... }`
su stdout; gli errori usano `{ "ok": false, "error": ... }` su stderr. L'output
macchina è un contratto esplicito dell'azione. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con codice di uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono l'operazione
per poi lamentarsi del suo output. Ciò si applica anche a
`OMNITRON_OUTPUT=json`, ai comandi annidati e agli alias.

Un comando JSON dichiarato che termina senza restituire un risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. La sua operazione potrebbe essere stata
completata: ispeziona lo stato prima di riprovare. I comandi finiti convalidano il proprio output
e svuotano stdout e stderr prima di uscire, così da mantenere completi i grandi export di log
quando vengono inviati tramite pipe a un altro processo. Verifica sia il risultato JSON sia lo stato di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ----- | -------- |
| **Ciclo di vita del daemon** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Aggiornamenti runtime locali** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisione del sistema operativo** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Build e release del controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Ammissione delle release** | `stack check-release <project> <stack> <id>` |
| **SDK di sviluppo** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Progetto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo di vita e watch delle app** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informazioni e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoraggio** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Scaling** | `scale` |
| **Diagnostica e storage** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schema del database** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [distribuzione di sistema Linux](./cluster.md#linux-system-delivery), [staging del gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segreti** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Distribuzione** | `deploy [project]`, `deploy build` |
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

## Spazio di lavoro della topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` acquisisce esplicitamente le dichiarazioni
delle dipendenze di bootstrap in SQLite privato senza avviare le applicazioni. Richiede privilegi di amministratore,
utilizza processi lettori separati e limitati e restituisce gli errori per singola applicazione
mantenendo gli ultimi metadati acquisiti con successo. Le letture del grafo restano disponibili ai visualizzatori.
Aggiorna dopo il rebuild delle applicazioni o delle dipendenze; verifica i timestamp di origine/acquisizione e
gli avvisi di copertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di un candidato preparato per uno stack locale con proprietà indipendente.
L'amministratore può acquisirle mentre la release precedente è in esecuzione. Consulta
[preparazione della release locale](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` confronta la politica
`capacity` dichiarata dello stack rispetto alle repliche configurate, pronte e pianificate e
opzionalmente prepara le aggiunte idonee nella bozza della topologia.

`omnitron topology show <project> <stack>` legge il posizionamento configurato, desiderato e osservato.
`export` scrive JSON portabile; `draft <project> <stack> <file>` salva una
bozza protetta da revisione; `plan` la convalida; `apply <project> <stack> <plan-id>`
accetta quel target. L'accettazione non modifica la configurazione eseguibile né esegue una
migrazione. Consulta [revisione della topologia, permessi e limiti](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` per
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona esplicitamente il
database del daemon. `up --dry-run` mostra un'anteprima, `up --to NAME` seleziona un prefisso e
`down --steps N` esegue il rollback di un suffisso. `verify` esce con codice 2 quando l'integrità è
sconosciuta o non corrisponde. I comandi diretti `up` e `down` richiedono un'installazione standalone. Per una modifica allo schema di un controller in cluster, usa il flusso di lavoro revisionato per lo schema del backend. Consulta [configurazione e ripristino delle migrazioni](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` segnala se il demone in esecuzione supporta l'esecuzione
residente. `backend upgrade <sealed-dist> --check` valida un artefatto candidato
e di rollback. Senza `--check` sostituisce solo un backend in modalità residente.
`backend abort <checkpoint>` annulla la preparazione prima del ritiro;
`backend recover <checkpoint>` rifiuta di sostituire forzatamente un backend attivo non correlato; può riconciliare un successore verificato quando la pubblicazione della selezione di avvio è stata interrotta.
Passare `--check` (`omnitron --json backend recover <checkpoint> --check`) per un'ispezione
in sola lettura di un'attivazione interrotta mentre l'API pubblica del backend non è
disponibile; `--check` non concede mai il controllo, non scrive ricevute né avvia un backend.
Per un'installazione utente macOS gestita il cui sorgente preparato e ripristinato ha pubblicato un
certificato di pronto e poi è terminato in stato di blocco `unconfirmed`, eseguire
`omnitron --json backend recover --certified-source --check` per ispezionare il
record certificato e `omnitron --json backend recover --certified-source --review <sha256>`
per autorizzare la continuazione della stessa release senza combinarlo con un argomento
di checkpoint o altri flag di ripristino. Il passaggio di `--review` con un checkpoint posizionale
viene rifiutato in modo che un'ispezione non possa eseguire accidentalmente il ripristino.

`omnitron backend install <sealed-runtime>` copia una release verificata nello storage permanente senza attivarla. `omnitron backend installation --json` segnala la selezione di avvio e l'eventuale attivazione incompleta. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'execution owner sono arrestati. Le installazioni in esecuzione utilizzano `backend upgrade`; questo conferma la selezione dopo il raggiungimento dello stato di pronto e preserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo al contempo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release precedente, eseguire `omnitron backend launcher --json` con la CLI corrente. Questo verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock di installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta un'attivazione incompleta. Le chiamate ordinarie di help e version leggono la selezione privata senza ripetere l'ammissione completa dell'artefatto del backend; gli avvii e le transizioni del backend verificano comunque l'intero runtime sigillato.

Prima di pianificare un riavvio dell'owner, installare il candidato, quindi eseguire la relativa CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check
```

Il risultato identifica la release corrente, quella proposta e l'ambito della migrazione;
il relativo JSON segnala inoltre `directPairRestartProtocol: 1` quando è supportata la sostituzione
a freddo diretta A→C e `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) per le app gestite dal controller tramite servizio utente che
necessitano di una nuova consegna o di una verifica della ricevuta prima di un cambio dell'owner. È possibile eseguire questo controllo mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock di installazione dopo che il backend e l'owner si sono arrestati. Un worker supervisionato in modo indipendente con coordinamento del cluster disabilitato confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. I controller, i worker registrati e le installazioni prive di un ruolo gestito verificato confrontano entrambi i registri. Le migrazioni dei worker modificate richiedono una transizione dei dati separata. Un controllo positivo della selezione a freddo non stabilisce la compatibilità dell'owner live. Per tale decisione, utilizzare `backend upgrade --check`.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul controller
e sul guardian. `backend upgrade <sealed-dist> --check --json` riporta il controller
revisionato, il digest della configurazione e gli esatti tentativi di backup. L'applicazione può annullare
solo tali tentativi di proprietà tramite le rispettive revisioni del journal. Il candidato
valida comunque il checkpoint congelato prima del ritiro; la revisione non pubblica un
certificato di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la transizione.
Un aggiornamento autonomo acquisisce una nuova ammissione in quel comando; un `--check` separato
è un'ispezione, non un'approvazione persistente. I piani fleet e local-sync mantengono la loro
autorità revisionata tra una chiamata e l'altra.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime>` registra un piano di transizione privato. `omnitron backend guardian apply <plan>` lo applica o lo riprende mantenendo l'execution owner e i processi applicativi. La release esistente del backend viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per aggiunte compatibili esplicitamente revisionate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock condiviso di migrazione. Dopo un rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a un candidato corretto, verificando i runtime originali e la cronologia esatta del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due release sigillate. Bridge legacy, definizioni modificate, database estranei e transizioni dello schema di nodi locali vengono rifiutati.

**Da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una selezione a freddo dopo un'espansione master già applicata. Verifica la ricevuta privata pubblicata, le release sigillate originali, il database effettivo e la cronologia completa delle migrazioni. Un candidato successivo deve avere esattamente lo stesso albero delle migrazioni master e nodo del target del piano. Il comando si limita a ispezionare il database; non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque che il backend e l'owner siano arrestati. `--check` esegue inoltre la verifica ordinaria dell'infrastruttura e può opporre un rifiuto finché un'altra operazione rimane irrisolta.

Utilizzare la CLI del candidato per `backend upgrade --check`. Verifica i contratti del ciclo di vita dichiarati dall'owner prima di eseguire il drain o delegare; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend le segnala.

### Ripristino dopo il crash dell'execution owner {#recover-after-an-execution-owner-crash}

Un'uscita anomala dell'owner può lasciare attivi i processi applicativi. Un nuovo owner non può
adottare i relativi handle di processo nativi e l'avvio ordinario rifiuta una ricevuta
anomala dello stesso avvio di sistema. Conservare le prove del crash e preparare un drain
e un rollback specifici per il nodo prima di arrestare le applicazioni superstiti.

Su macOS con launchd, o su Linux con servizi di sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano di ripristino
privato. Fornire ogni PID registrato pre-crash di applicazioni, worker e discendenti come elenco
separato da virgole, inclusi i processi non-Node. Il piano vincola i cicli di vita dei processi, l'avvio
dell'host, i servizi configurati, il journal del controller e la ricevuta anomala dell'owner. Linux
registra anche i cgroup configurati; macOS registra il dominio launchd, la sessione di avvio
nativa, i discendenti osservati e i relativi gruppi di processi trattenuti. Il comando
scrive solo record privati di piano/sigillo; non apre SQLite, non arresta servizi né
invia segnali alle applicazioni. Piani modificati o piani legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` richiede che le vecchie identità dell'owner siano terminate, entrambi i servizi
configurati arrestati, i gruppi di proprietà osservati vuoti, ogni ciclo di vita registrato estinto
e i socket di esecuzione assenti dal kernel. Osservazioni sconosciute o incomplete,
configurazione, journal, sessione di avvio o piano modificati rifiutano il ripristino. Può essere rimosso solo un socket
dell'owner dimostrato obsoleto. La ricevuta anomala originale viene archiviata; non viene
mai modificata per dichiarare un arresto pulito.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e
i gruppi di processi trattenuti. I normali utenti launchd non dispongono di un contenimento
equivalente ai cgroup: un processo già staccato e riassegnato a un altro genitore, mai registrato in quella
coorte, non può essere rilevato in modo affidabile. Includere i discendenti registrati in modo indipendente
e verificare il drain; non considerare come prova una ricerca vuota per nome di processo.
Le osservazioni native tramite `ps`, `launchctl`, `sysctl` e `lsof` devono tutte avere esito positivo.

La barriera di avvio su macOS utilizza `kern.bootsessionuuid`, condivisa con l'ispezione
del ciclo di vita dei processi. Il testo storico di `kern.boottime` può subire derive mentre lo stesso kernel continua
a funzionare; un timestamp modificato non dimostra mai un riavvio. Una ricevuta legacy sporca necessita
di una riconciliazione esplicita anche quando il relativo testo differisce. Un nuovo piano vincola l'UUID
corrente preservando la ricevuta originale completa e il suo hash. I vecchi piani basati
sul testo del boot-time devono essere preparati nuovamente. Le ricevute legacy autenticamente pulite rimangono
idonee per il normale avvio. Le identità legacy o malformate dei log-writer restano
non confermate finché il loro PID è attivo; la diagnostica spiega l'incertezza e
il ripristino procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un lock del kernel
prima di avviare le applicazioni. Linux utilizza `flock`; macOS utilizza il proprio `lockf`
nativo. Node mantiene il descrittore di file bloccato dopo l'uscita dell'helper; la terminazione del processo
lo rilascia senza eliminare un file di lock né fidarsi di un PID obsoleto. Un record di consumo durevole
impedisce inoltre il replay quando la pubblicazione finale della conferma fallisce.
Questi record privati proteggono da race condition accidentali e ripristini interrotti;
non costituiscono attestazioni nei confronti di un altro processo con lo stesso UID di filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime precedente
privo di questo contratto di ripristino può essere ripristinato solo dopo che un sostituto ha
completato un arresto autenticamente pulito. Non promettere un rollback incondizionato al vecchio binario
dopo un altro crash dell'owner. L'adozione automatica dei processi orfani non è
implementata.

Vedere [requisiti, prima transizione e ripristino](./backend-handoff.md).

## Aggiornamenti del runtime locale {#local-runtime-updates}

`omnitron runtime` gestisce la verifica degli artefatti nativi. `omnitron runtime update`
gestisce una transizione sottoposta a revisione della supervisione locale, della Console e degli stack registrati.

| Comando | Risultato |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica i file sigillati, i collegamenti, i bit di eseguibilità e la compatibilità dell'host senza eseguire il candidato |
| `omnitron runtime update prepare <runtime>` | Installa il candidato verificato e registra l'installazione corrente, le selezioni degli stack, l'infrastruttura e il piano di ripristino |
| `omnitron runtime update apply <digest>` | Ricontrolla e applica quell'esatto piano SHA-256 una sola volta |
| `omnitron runtime update status [digest]` | Legge la ricevuta durevole offline. Fornendo un digest verifica anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato in servizio completamente osservato senza arrestare, avviare o rieseguire un'operazione |
| `omnitron runtime update recover <digest>` | Rilascia l'ammissione interrotta prima dell'arresto oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |
| `omnitron runtime update reserve <directory>` | Registra un workspace di build temporaneo sotto il lock di pulizia locale prima della compilazione |
| `omnitron runtime update discard <directory>` | Rilascia e rimuove un workspace di build temporaneo registrato quando non è più necessario |

Imposta `OMNITRON_UPDATE_PROGRESS=1` per emettere eventi di avanzamento delimitati da newline su
stderr durante `omnitron --json runtime update`. Per un ambito di sviluppo invariato
in un checkout pulito di Omnitron, `pnpm exec xec update local-auto --status`
ispeziona la ricevuta corrente e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mostra l'anteprima o applica il commit qualificato successivo tramite `local-sync`.

Per monitorare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
Gli agenti possono usare `omnitron --json runtime update status --journal`
per leggere la ricevuta anche mentre il demone è fermo o il candidato non è disponibile.
`receipt.phaseEnteredAt` registra la prima volta in cui l'updater è entrato in ciascuna fase.
Per un percorso eseguibile verificato, richiedi `omnitron --json runtime update status <digest>`.

Esegui Xec da un checkout pulito di Omnitron per preparare l'aggiornamento.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Esamina l'ambito restituito, le condizioni di prontezza e le limitazioni di ripristino prima
di applicarlo. `pnpm exec xec update local-sync --review <digest>` esegue la
transizione e può riavviare le applicazioni elencate. Ispeziona
`pnpm exec xec update local-sync --status` dopo una risposta interrotta; non
ripetere un'operazione incerta. Se il candidato serve già lo stato sottoposto a
revisione, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
Il ripristino usa `pnpm exec xec update local-sync --review <digest> --rollback`.
La directory della cache deve essere privata per l'utente corrente. Xec riutilizza un runtime
verificato per lo stesso commit e lo stesso producer Node nativo; un checkout modificato richiede
una nuova preparazione. Nel checkout di sviluppo, individua inoltre la build
di rilascio locale completata per quell'esatto commit, piattaforma, architettura e versione di Node.
I byte vengono verificati localmente prima dell'uso, senza un'altra build, copia di archivio o
richiesta CI. Un artefatto selezionato non valido fallisce la verifica anziché effettuare
silenziosamente il fallback su una build diversa. La preparazione non attiva il runtime.

**Da Omnitron 0.4.13:** la preparazione dell'host conserva la prova su filesystem
locale al processo del proprio target verificato. Il riutilizzo verifica l'identità, i permessi,
la proprietà e il tempo di modifica di ogni voce senza rileggere gli stessi contenuti. Un file,
un collegamento o un manifest modificato invalida tale prova; il ripristino dei vecchi byte non può riattivarla.
Un nuovo processo o una copia distinta verifica indipendentemente. Un percorso serializzato e un
SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia fino a quattro pacchetti indipendenti insieme. L'installazione esegue il flush
di un massimo di 16 file regolari insieme, poi delle directory dopo i relativi discendenti. Ogni
fase attende il proprio I/O ammesso prima di restituire un errore e l'installazione
pubblica solo dopo il successo della verifica e della durabilità. Questi limiti riducono il
lavoro seriale senza modificare l'ammissione di backup, stato attivo o rollback.

Nelle build del repository Omnitron contenenti `1ffcb13c`, `local-stage` restituisce la
ricevuta di installazione non appena il runtime sigillato viene installato. `local-sync`
restituisce il piano preparato per la revisione. Un processo separato recupera la directory
di build temporanea. Mantieni lo stesso `OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per vedere ciascun workspace
registrato, il suo ultimo tentativo di rimozione ed eventuali errori, oppure
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
per ispezionare e ritirare i runtime installati non referenziati in
`$OMNITRON_HOME/runtime/releases/` (proteggendo le 5 versioni più recenti, gli alberi
toccati di recente e i riferimenti attivi/di rollback/Docker). Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. I commit locali puliti riutilizzano un
albero `node_modules` frozen verificato sotto `.runtime-build.lock`, e i controlli sullo
spazio di build rilevano automaticamente i volumi di backing su immagine disco di macOS (aumenta la soglia minima di
capacità di 1/64, limitata a 1–8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).
I sottocomandi Xec di supporto all'aggiornamento includono anche `xec update revalidate`,
`xec update reattest`, `xec update deploy` e `xec update host-auto`. Il worker verifica l'identità
della directory e il lock di build prima della rimozione. Il runtime installato e la ricevuta
di aggiornamento rimangono disponibili per tutta la durata della pulizia.

La preparazione è di sola lettura rispetto al lavoro in esecuzione. Il suo piano nomina gli esatti
tentativi di backup di proprietà locale che l'applicazione dell'aggiornamento può annullare. Ripristini,
esiti sconosciuti e operazioni senza proprietà locale confermata bloccano ancora
l'ammissione; non vengono mai trattati come annullamento riuscito.

Lo stato di salute dell'applicazione preparata rimane la soglia di accettazione fino alla verifica
finale. Su `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o di modifiche
ai processi; il piano sottoposto a revisione non viene sostituito con una baseline più debole. Il solo miglioramento
preserva il digest. Altre modifiche, tra cui generazione dell'applicazione,
configurazione, ruoli e infrastruttura, richiedono comunque i controlli esistenti.
Le anteprime dell'infrastruttura a freddo (cold-start) convalidano le generazioni del gateway
mantenute dal checkout del progetto ed etichettano i rifiuti con codici `issue` tipizzati
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), in modo che un servizio peer non integro o non verificato
venga segnalato distintamente rispetto al gateway stesso.
Questo non rende una rotazione di worker compatibile con un piano precedente. Vedi
[limiti di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot privato di riavvio conserva il suo digest di integrità completo. Il confronto del suo
intento di riavvio esclude solo i timestamp `loadedAt` del progetto, quindi ricaricare definizioni
identiche non invalida un piano. Configurazione, ordine di avvio, ambiente,
selezioni di rilascio e identità di owner/inventario rimangono vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, watch dei sorgenti, definizioni di avvio
mantenute, Console e container nativi sotto un'unica scadenza di 15 minuti.
Un'osservazione di avvio o prontezza esplicitamente in sospeso può stabilizzarsi entro tale
budget. Un intento modificato o una proprietà esterna rifiuta immediatamente. Una lettura persa o
un'osservazione scaduta registra `recovery-required` senza ritirare automaticamente un
candidato potenzialmente integro. Ispeziona la ricevuta e riconcilia lo stato di servizio
completo, oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` segnala il budget scaduto in `details.timeoutMs`.
Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation`
ne identifica la fase, il motivo e l'eventuale PID segnalato. Lo stesso motivo compare in
`receipt.error` quando ispezioni l'aggiornamento offline. Un'osservazione `console`
può identificare una pubblicazione della Console in sospeso. Un'osservazione `applications`
può indicare il nome dell'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest sottoposto a revisione registra prima `draining`. Nelle build contenenti
`d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx
mentre la Console e le applicazioni correnti sono in servizio. Il suo ID nativo, la porta, la
configurazione e la build montata devono corrispondere al piano. La ricevuta registra quando
l'allocazione è iniziata ed è terminata in `consoleAllocation.target`. Una volta che la vecchia
Console rilascia il proprio indirizzo, il controller avvia quello stesso container e ne legge il
build stamp tramite HTTP. Una risposta Docker persa viene riconciliata rispetto all'ID registrato.

Su un'istanza macOS che esegue `d52ccdde`, launchd può terminare l'arresto del servizio
mentre il suo container nginx originale possiede ancora il nome e la porta della Console. In
tal caso l'aggiornamento segnala `The canonical Console belongs to another
allocation` e blocca l'avvio dell'applicazione. Lo stesso errore può bloccare il ripristino
su questa build. Ispeziona l'ID originale in `plan.consolePublication.containerId`,
la ricevuta di allocazione e la build servita tramite HTTP prima di pianificare il
ripristino assistito dall'operatore. Preserva il container esistente e la sua configurazione
finché non sia stata stabilita l'identità di servizio.

Il coordinatore compilato con `d1068168` verifica quale container detiene il
nome pubblico dopo l'arresto supervisionato. Rilascia il predecessore sottoposto a revisione
tramite il suo ID Docker completo prima di avviare il controller selezionato. Se Docker perde
la risposta, il ripristino osserva quell'ID usando la stessa ricevuta di ritiro. Un
container diverso sul nome pubblico blocca l'operazione. Il ricontrollo di un'allocazione
pronta conserva l'ora in cui è diventata pronta per la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i tentativi
non completati elencati nel piano. Un tentativo già terminato viene osservato senza
rieseguirlo. Il controller
richiede quindi un certificato di ripristino aggiornato e un intento di riavvio invariato
prima di arrestare qualsiasi processo. Un nuovo tentativo di backup o una revisione attiva modificata
richiede una nuova revisione. Il controller in servizio annuncia
`runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la stessa ricevuta
di aggiornamento nativa prima di ripristinare le pianificazioni e ammettere gli effetti di backup. Le
pianificazioni salvate riprendono dopo che `accepted`, `rolled-back` o `aborted` viene reso persistente, anche
se la risposta della CLI è andata persa. Mentre è trattenuta, un singolo osservatore con ambito definito ricontrolla la
ricevuta dopo un secondo. Non cancella mai le attestazioni di backup sconosciute né riscrive le
pianificazioni dell'operatore. `omnitron backup schedules` segnala la pausa; il suo campo JSON
`admission` include il digest/fase dell'aggiornamento o un motivo `unconfirmed` se
l'evidenza è mancante o non valida.

Se l'ammissione fallisce prima dell'arresto, l'aggiornamento rilascia la propria pausa e registra
`aborted`; le applicazioni continuano senza un riavvio di rollback. Una conferma di rilascio
persa lascia `draining` nella ricevuta. Il ripristino di quella fase rilascia
solo l'ammissione dello stesso piano, senza arrestare o ripristinare le applicazioni.
`omnitron backend status` continua a segnalare tutte le attività e i blocchi al ripristino.

Il backend di rollback deve inoltre supportare l'avvio dello stack sottoposto a revisione, a meno che ogni stack
non disponga già dell'esatta revisione salvata di preservazione dell'infrastruttura. L'installazione di un nuovo
candidato non aggiunge questa capacità al runtime precedente. Per un'installazione più
vecchia, verifica prima una transizione solo backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Dopo che tale transizione è stata sottoposta a revisione e attivata, prepara nuovamente `local-sync`.
Il passaggio solo backend preserva l'owner e le applicazioni; il successivo piano
locale copre il loro riavvio e conserva il backend aggiornato per il rollback dell'owner.
Vedi [handoff del backend](./backend-handoff.md) per il suo ambito e contratto di ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` da `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` restituisce un controllo `assertUnchanged()` per uno snapshot
del filesystem verificato (`RuntimeArtifact`). Uno snapshot modificato invalida la
prova; non costituisce un'autorizzazione durevole per l'esecuzione o l'attivazione.

## Tracciare un deployment {#trace-a-deployment}

Apri **Projects → Deployments** e seleziona lo stack di destinazione. Abbina l'ID della release e il destinatario all'operazione che stai seguendo. Un trasferimento completato conferma soltanto la consegna. Verifica l'avvio e lo stato di salute di ogni generazione prima di chiudere la finestra.

| Fase | Comando ed evidenza |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione di Pipeline per l'emittente scelto e per i commit bloccati di progetto e framework. Esamina il file di output prima di salvarlo. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori delle variabili d'ambiente. Mantieni privato l'output. Usa `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia PostgreSQL e MinIO arrestata sui nodi registrati. |
| Prova di una migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Successivamente, `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registro delle app revisionato su tale copia privata. |
| Test di ritorno dopo le scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione vincolata alla release di ritorno, al commit del probe e al nodo QA. Il suo step QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input bloccati. |
| Verifica dell'ammissione | `omnitron stack check-release <project> <stack> <release>` segnala se la destinazione accetta questa release. Esamina gli eventuali elementi bloccanti prima di arrestare qualsiasi servizio. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Per prima cosa ispeziona l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. Una risposta mancante da sola non può dirti se il destinatario abbia già agito.

- Per una release selezionata, **conferma le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Fornisci i parametri originali `--release`, il digest `--manifest` e `--node-id`. Questo comando verifica le applicazioni in esecuzione senza avviarne un'altra copia.
- Per un arresto completo, **conferma l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Abbina `--operation`, `--source-node` e `--source-host` all'arresto revisionato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate dopo il fallimento di un prerequisito. Verifica l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per una fase passiva interrotta, usa `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il comando amministrativo Linux corrispondente è `omnitron service inspect-stage-fence`. Conserva l'osservazione e verifica l'host e le evidenze di riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o la sua controparte locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un installer terminato in modo anomalo e il relativo lease. Ritira soltanto il lease revisionato sull'istanza registrata. Lo step interno `omnitron fleet retain-bundles` appartiene al workflow gestito. Conservane la ricevuta insieme all'esecuzione.

## Ciclo di vita del demone {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il demone in background. Rileva automaticamente
`omnitron.config.ts` nella directory di lavoro corrente o in qualsiasi
directory superiore.

| Opzione                      | Effetto                                                         |
| ---------------------------- | --------------------------------------------------------------- |
| `-c, --config <path>`        | Percorso esplicito a `omnitron.config.ts`                       |
| `-p, --project <name>`       | Nome del progetto iniziale (predefinito: rilevamento da CWD)    |
| `-f, --foreground`           | Esegue il demone collegato al terminale o al supervisore        |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker                |
| `--no-watch`                 | Disabilita il file watching a livello di demone                 |
| `--master`                   | Primo avvio: configura come master in un cluster                |
| `--slave [host:port]`        | Primo avvio: configura come slave; indirizzo master opzionale   |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico dell'interfaccia Console  |

L'avvio in foreground restituisce il controllo al ciclo di vita del demone, non all'handler di uscita della CLI. Il processo continua a servire RPC dopo l'inizializzazione; Titan ne gestisce lo spegnimento. Se il demone è già in esecuzione, un altro `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il demone — arresta in modo controllato ogni progetto gestito, stack e
container infrastrutturale di proprietà di questa installazione standalone. Supporta il flag globale
`--json` ed esce con codice diverso da zero se l'arresto fallisce o se il demone non è raggiungibile.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti di build, la capacità configurata del builder, i job attivi e in coda
e il supporto per la pubblicazione su shared-store. Supporta `--json` per gate CI o di
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Elenca i job di build del controller, opzionalmente limitati a un singolo `[project]` registrato.
Supporta `--json` per client agenti o CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Legge un singolo job di build tramite ID, inclusi i suoi gate, l'avanzamento e l'ultimo errore.
Passa `--follow` per osservare le transizioni di fase finché il job non si stabilizza; supporta
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annulla un job di build in coda o in esecuzione tramite ID senza interferire con gli slot occupati da
altri progetti. Supporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Legge la decisione di ammissione al deployment per uno stack locale o remoto usando lo stesso
metodo in sola lettura della finestra di dialogo di deployment della Console. Supporta `--json` ed
esce con codice diverso da zero in caso di rifiuto.

| Opzione | Effetto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: esamina un riavvio delle applicazioni sullo stesso owner e con container mantenuti |
| `--add-application <name>` | Con `--infrastructure preserve`, esamina l'aggiunta di una singola applicazione indipendente (senza dipendenze di avvio o migrazioni) su un destinatario che supporta `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Con `--infrastructure preserve` e `--deployment-review`, esamina il ritorno da un'espansione a singola applicazione |
| `--prepared <digest>` | Ricontrolla un'esatta sorgente di sostituzione preparata |
| `--recovery-release <id>` | Esamina una release di ritorno qualificata per le scritture sullo schema migrato |
| `--recovery-run <uuid>` | ID dell'esecuzione di qualificazione nativa per la release di ripristino |
| `--recovery-probe <commit>` | Commit Git completo del probe di ripristino dell'applicazione qualificato |
| `--first-write` | Ispeziona le applicazioni supervisionate e l'ammissione alla prima scrittura per una migrazione additiva |
| `--verify-run <uuid>` | Rilegge una copia fisica chiusa nativa durante l'ispezione della prima scrittura |

### `omnitron ping` {#omnitron-ping}

Verifica se il demone risponde sul proprio socket. Il codice di uscita `0` indica che è raggiungibile;
un codice diverso da zero indica che il demone è arrestato o irraggiungibile. Supporta `--json`.

### `omnitron kill` {#omnitron-kill}

Termina forzatamente il processo del demone locale quando `omnitron down` non risponde. Non
esegue un draining controllato delle applicazioni; ispeziona successivamente i processi in esecuzione e le ricevute
dell'owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra i processi della piattaforma con il sistema operativo. In modalità resident,
l'owner mantiene in esecuzione le applicazioni mentre il guardian indipendente supervisiona
il backend. In modalità coupled, il demone possiede anche i processi delle applicazioni, quindi un suo
guasto può interromperli. La supervisione del sistema operativo e la supervisione delle applicazioni hanno
responsabilità separate.

| Comando | Effetto |
| ------- | ------- |
| `omnitron service install` | Registra la supervisione del sistema operativo; la modalità resident richiede un backend e un owner arrestati |
| `omnitron service install --prepare` | Prepara definizioni di servizio owner/backend indipendenti senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione owner installata separatamente dal guardian/backend selezionato |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e mantiene il predecessore. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. L'installazione e l'avvio richiedono la revisione esatta. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Legge entrambe le anteprime di runtime mantenute sotto l'identità di servizio Linux dedicata. |
| `omnitron service system-transition <operation>` | Supervisiona una transizione revisionata della coppia systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` accetta anche lo SHA-256 di un precedente `prepared.json` quando si sostituisce un operatore diretto incompatibile rifiutato. |
| `omnitron service uninstall` | Arresta il demone supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta effettuando la supervisione e cosa segnala |

La preparazione imposta come predefinito per entrambi i ruoli il runtime sigillato selezionato. `--owner-runtime`
seleziona un altro owner già installato e verificato tramite il suo SHA-256 completo. Il suo eseguibile
nativo e le capacità dichiarate devono soddisfare il backend selezionato. Esegui l'installazione
con lo stesso hash dell'owner, l'hash del backend selezionato e lo scope del servizio dopo l'arresto
revisionato. Ripeti `service install --prepare` mentre è arrestato per esaminare diversi
ruoli installati. Il piano salvato deve continuare ad appartenere alla stessa istanza, directory di
esecuzione, scope e servizi nativi; il suo ambiente privato validato viene preservato
esattamente, inclusi i secret assenti dalla shell corrente. Record salvati non validi
rifiutano la preparazione. L'installazione mantiene una corrispondenza rigorosa dei ruoli sotto il lock
dell'operazione di runtime e richiede processi arrestati e servizi nativi quiescenti; un PID mancante
da solo non è sufficiente. Non arresta i servizi, non sceglie un fallback né
aggiorna automaticamente le capacità di un vecchio owner. Gli aggiornamenti del solo backend usano `backend upgrade` e mantengono
l'owner corrente.

| Piattaforma | Scope (`--scope user\|system`) | Cosa viene scritto |
| ----------- | ------------------------------ | ------------------ |
| macOS | `user` (predefinito per master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |
| Linux | `system` (predefinito per slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono il loro significato
originale. Un `omnitron down` controllato esce con 0 e rimane spento; un
crash o un `SIGKILL` esce in modo anomalo e viene riavviato
(`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure`
su systemd). L'installazione del servizio non ti toglie la possibilità di usare `down`.

In modalità coupled, il supervisore esegue lo stesso `daemon-entry.js` che `omnitron up`
avvia tramite fork — un unico percorso di codice del demone con due launcher — e tale entry
point mantiene un pid guard a istanza singola, quindi i due non possono mai effettuare entrambi
il bind.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente aggiorna
i relativi contesti esbuild esistenti prima del lancio. Un'installazione di pacchetti riparata
viene risolta nuovamente anche quando i file sorgente dell'applicazione non sono cambiati. CLI e RPC
segnalano il successo solo per le applicazioni confermate online; ispeziona un avvio fallito o
in corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm del workspace consumer e il lockfile di distribuzione |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e ne osserva le modifiche; `--stack <name>` abilita l'aggiornamento delle applicazioni locali osservate; `--reuse-only <digest>` riutilizza una build verificata senza ricostruire |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia una working tree locale arrestata sull'infrastruttura revisionata e continua l'osservazione. Aggiungi `--no-watch` per un'esecuzione singola. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica gli import e mostra la sorgente attiva. Per uno stack, confronta gli output dell'SDK e le generazioni attuali dell'owner con le ricevute di aggiornamento registrate. `--explain` esegue una diagnostica offline dei metadati del registry locale, della revisione/tree del checkout, del lockfile/degli input, delle versioni SDK risolte e di `previous.identity` (`device-changed-without-uuid`; le nuove ricevute macOS associano UUID del volume APFS + inode) senza contattare l'owner (`admission: "not-checked"`). Supporta il flag globale `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Conferma un nuovo avvio `preserve` (o una modifica limitata ai file dichiarati in `staticCheckoutFiles`) su un SDK di registry accettato e invariato senza toccare gli altri stack. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la prossima selezione di sviluppo richiede uno snapshot di ripristino. Ometti `--check` per trattenerlo mentre i consumer stanno servendo traffico. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un avvio SDK registrato confrontandolo con l'owner. Ometti `--check` per confermare un avvio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer arrestati, esamina i file correnti. `--review <digest>` accetta lo stato revisionato e mantiene nella cronologia il precedente tentativo incerto. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Ripristina o prepara una transizione revisionata di un SDK di registry congelato con artefatti di rollback espliciti (imposta `OMNITRON_SDK_INSPECTION_PNPM` su un binario pnpm assoluto quando ispezioni un progetto locale peer che fissa una versione diversa di pnpm) |
| `omnitron sdk vendored` | Ripristina gli archivi SDK committati e verifica l'integrità del relativo lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte dell'SDK trattenuti e i binding delle dipendenze senza ricostruire né reinstallare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è locale alla macchina.
Il watcher viene eseguito in foreground da `sdk dev`; salvare la selezione non
crea un watcher in background. Mantieni il comando in esecuzione oppure riavvialo dopo l'uscita.

`recover` richiede una transizione trattenuta con proprietà dei file verificata e applicazioni
sorgente arrestate. Con `--stack`, verifica anche lo stack locale indicato. Rifiuta
di sovrascrivere modifiche non correlate o output la cui proprietà non sia stata registrata
prima di una build o un'installazione interrotta. Il ripristino recupera byte e binding;
non riavvia le applicazioni né certifica la loro disponibilità. Ispeziona `sdk status`
e lo stato revisionato dello stack prima di riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli attuali input di build
Turbo, il producer Node nativo e i digest di output. Segnala una build aggiornata solo
quando corrispondono al checkpoint di build salvato. Sorgenti o dipendenze modificati, una
build incompleta o un checkpoint precedente richiedono l'esecuzione di `sdk dev` per ricostruire; l'ispezione
non installa, non compila e non riavvia mai le applicazioni.

Per uno stack che esegue un'installazione SDK di registry confermata, `sdk status --stack`
verifica anche le nuove generazioni dell'applicazione prodotte da una catena di aggiornamenti
runtime `local-sync` accettati (utilizzando la baseline di sola lettura `registrySdk`
allegata da `runtime update prepare` quando un `registeredPath` collegato si risolve nel
relativo `root` fisico e le generazioni in esecuzione, l'ID dell'owner, l'ID di arresto trattenuto e
l'inventario corrispondono tra prepare, admit, restore e accept). `registrySdk` costituisce
un'evidenza di baseline esclusivamente per `sdk status --stack`: non modifica mai le ricevute
di installazione né autorizza la selezione, il ripristino, la riconciliazione o la migrazione dell'SDK, e
non può essere emesso da un piano annullato, da un rollback, da un semplice arresto/avvio, da
`preservationRenewal` o da un checkout modificato. Durante la conservazione dell'SDK, le righe di avanzamento
segnalano i file regolari completati, i collegamenti simbolici e i MiB logici al massimo una volta
ogni 2 secondi (e una volta in fase di `verify`).

Il watching dell'SDK utilizza Xec Loader per l'osservazione del filesystem. A partire da Omnitron 0.4.9, le directory osservate e i file condivisi seguono il grafo dei task Turbo; gli input Turbo determinano se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi i generatori e la configurazione condivisa. Radici di osservazione non supportate o illimitate generano un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono accorpate e le modifiche apportate durante una build vengono elaborate in seguito. L'output generato e le dipendenze installate non innescano un ciclo di ricostruzione. L'annullamento chiude i watcher e attende il completamento della build attiva.
Vedi [sviluppo SDK locale e deployment da registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un singolo repository con molti stack denominati. Registra il repository
una sola volta; le configurazioni nelle sottodirectory contribuiscono stack a tale owner. Vedi
[progetti e stack](./projects.md) per composizione e consolidamento sicuro.

| Comando | Effetto |
| ------- | ------- |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione possedute |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; l'opzione `--registration` mantiene un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto opzionale, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta il flag globale `--json` |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Annulla la registrazione (non elimina i file) |
| `omnitron project scan` | Scansiona i bootstrap delle app e segnala i relativi requisiti infrastrutturali |

Alias: `omnitron proj` funziona allo stesso modo di `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente con nome all'interno di un progetto (valori tipici:
`dev`, `staging`, `prod`). Gli stack delimitano i deployment e
l'infrastruttura a un sottoinsieme delle app del progetto.

| Comando | Effetto |
| ------- | ------- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack di tutti i progetti (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgola o `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stato per app all'interno dello stack (e attesa facoltativa della conferma di deployment remoto) |
| `omnitron stack progress <project> [stack]` | Ultima osservazione di trasferimento remoto per stack, nodo e app, inclusi l'ID operazione ed eventuali ID di release |
| `omnitron stack diagnose <project> <stack>` | Verifiche preliminari in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Anteprima o conferma dell'amministratore delle [osservazioni dei container preservati](#revalidate-local) (`--checkout-restart` funge da ponte per un backend locale precedente antecedente al ripristino del riavvio del gateway di checkout). Lascia le applicazioni arrestate o in esecuzione così come trovate. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Anteprima o conferma dell'amministratore di un [ricaricamento Lua del gateway locale](#reload-local-gateway) su uno stack locale in esecuzione da albero di lavoro con container preservati (`--revalidate` verifica dopo un riavvio di Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Esamina una modifica del gateway locale dopo un avvio a freddo senza lanciare le applicazioni.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Recupera una release mancante dallo store configurato, verifica l'ammissione del target ed effettua lo staging degli archivi su uno stack locale o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Avvia lo stack. Una release esplicita diventa la selezione locale persistente. Gli avvii successivi la riutilizzano. Con `--infrastructure preserve`, `--add-application` / `--return-expansion` applicano o annullano l'espansione di una singola applicazione. |
| `omnitron stack start <project> <stack> --working-tree` | Avvia uno stack locale arrestato dai sorgenti registrati e cancella la relativa selezione di release. Gli stack solo-release rifiutano questa opzione. |
| `omnitron stack resume <project> <stack>` | Ripristina la release mantenuta sui nodi in un arresto del cluster confermato. I risultati parziali e non confermati terminano con codice diverso da zero. Ispeziona ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. Il comportamento predefinito arresta applicazioni e container, mantenendo i volumi. Aggiungi `--keep-infrastructure` per arrestare le applicazioni preservando container e titolarità. Usa la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli di runtime (container, porte) |

Un arresto di manutenzione riservato alle sole applicazioni disabilita inoltre la ripresa automatica
delle applicazioni e preserva la release selezionata. Un riavvio del backend o dell'owner non la riavvia;
usa un `stack start` esplicito. Entrambe le modalità di arresto condividono gli stessi permessi,
la stessa revisione, la barriera di esecuzione e le ricevute per nodo. Un nodo remoto legacy che non è
in grado di confermare il mantenimento blocca la preparazione anziché ricevere un fallback distruttivo.
Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container tornano integri ma la loro generazione osservata
è cambiata, un amministratore può esaminare le evidenze sul backend in esecuzione.
Ciò richiede uno stack locale registrato che detenga la propria infrastruttura, un'allocazione
mantenuta e un'approvazione di avvio con preservazione già esistente.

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
nuovamente i container. Un container sostitutivo oppure una modifica di owner, configurazione
o binding di ingress blocca la conferma. Nessuno dei due passaggi avvia applicazioni,
effettua il provisioning di container, seleziona una release o esegue migrazioni.

### Ricaricare un modulo Lua del gateway locale {#reload-local-gateway}

Su uno stack locale da albero di lavoro in esecuzione, di titolarità indipendente e con un container
gateway preservato, un amministratore può esaminare e ricaricare un singolo file
`lua/*.lua` esistente (permessi `0644`) modificato tra due commit Git distinti di 40 caratteri
senza arrestare le applicazioni né sostituire il container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'anteprima legge entrambi i commit dagli oggetti Git locali, verifica che HEAD, l'indice Git
e i file montati attivi corrispondano a `--to`, valida i quattro mount in sola lettura
del gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
e restituisce `operation: "reload"` (oppure `"adopt"` quando un ricaricamento precedentemente confermato
attende solo la riconciliazione del monitor) insieme a un `digest` SHA-256
di 64 caratteri. Conferma con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Il ricaricamento testa la configurazione OpenResty, registra una ricevuta di intento privata in
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, invia un segnale `HUP`,
attende i worker sostitutivi sotto lo stesso processo master e rinnova l'approvazione
di avvio salvata solo quando `launch` è `renew`. Se la conferma RPC va persa
durante la conferma, la CLI termina con codice diverso da zero e `outcome: "unknown"` e non
ritenta automaticamente; ispeziona lo stack ed esegui nuovamente l'anteprima prima di intraprendere un'altra azione.

Per uno stack locale disabilitato, usa `--retained-stop <uuid>` con l'arresto `--keep-infrastructure` attualmente completato (un arresto a freddo del gateway in cui non è in esecuzione alcun monitor di infrastruttura attivo imposta `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` e richiede una conferma indipendente dell'inventario oltre a un `--review <digest>` esplicito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` si escludono a vicenda e `--retained-stop` deve essere un UUID v4 in minuscolo. Verifica ogni ID dei container mantenuti, l'ora di avvio e l'hash Lua. Mantieni gli stessi commit e lo stesso UUID di arresto quando aggiungi `--review <digest>`. Anteprima e conferma riportano `savedStart: null` e `launch: "separate-review-required"`. Le applicazioni restano arrestate. La ricevuta del gateway non autorizza un SDK, un backup o una migrazione del database.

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

L'avvio con preservazione ricontrolla l'ammissione della release e le evidenze dell'infrastruttura nativa.
Salta provisioning, setup, migrazioni, caricamenti statici e provisioning
dell'ambiente; una mancata corrispondenza rifiuta l'avvio. Una modifica del runtime o del percorso installato
può invalidare il digest precedente, richiedendo una nuova revisione.

`stack stop --keep-infrastructure` seleziona in modo persistente la policy di preservazione. Un avvio
semplice o un avvio automatico non può sostituirla silenziosamente con la riconciliazione. L'opzione esplicita
`--infrastructure reconcile` è un'operazione di provisioning, setup e
migrazione revisionata separatamente. Consulta [titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership)
per il confine di responsabilità.

Prima di un primo avvio o dopo aver modificato un ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Lo stesso report compare in **Stacks → Diagnose** nella Console. Il JSON include
`checkedAt`, `durationMs`, `status`, `checks` strutturati e copertura `deferred`
esplicita. Il codice di uscita `0` indica che i controlli preliminari sono stati superati, eventualmente con creazioni/download pianificati;
`1` indica che sono stati rilevati elementi bloccanti; `2` indica che le evidenze sono incomplete
o che la richiesta è fallita. Un controllo preliminare riuscito non certifica le migrazioni del database
né l'avvio delle applicazioni. Non viene eseguito alcun provisioning né alcuna migrazione.

I controlli Docker locali includono la titolarità dichiarata dei container, le modifiche alle specifiche,
lo stato di integrità, la disponibilità di immagini e volumi con nome, i bind mount e i conflitti sulle porte dell'host.
I controlli remoti sull'host di destinazione restano esplicitamente incompleti; `infra inspect` e
`node check` forniscono evidenze complementari. La configurazione del progetto è la configurazione
caricata dal demone; ricaricala dopo aver modificato i file di configurazione del progetto.

### Spostare uno stack arrestato su un nodo revisionato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce dichiarazioni di deployment portabili sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione pubblica dell'host e i digest delle unità per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni dell'host revisionate utilizzando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i subaddress Monero mainnet emessi rispetto a un wallet utilizzando impronte con salt lette dallo standard input. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Esamina la release e il destinatario di uno stack arrestato. Passando il digest restituito a `--review` si registra tale collocamento (conferma gli avvii con `stack confirm-start --journal-run <ids...>`). |

Una decisione di collocamento identifica la destinazione. Verifica l'integrità del runtime e i dati dell'applicazione dopo l'avvio. [Ciclo di vita della release](./releases.md)

## Ciclo di vita delle app {#app-lifecycle}

`omnitron watch` controlla il monitoraggio dei sorgenti per una singola applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione (che stampa `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` per sospenderla mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per le modifiche future.

Questi comandi accettano un argomento `[app]`. Se non viene specificata alcuna app,
operano su **tutte** le app gestite.

`start`, `stop` e `restart` emettono solo output testuale e rifiutano `--json` e
`OMNITRON_OUTPUT=json` prima di avviare un'azione. Usa `omnitron list --json`
per ottenere un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------- |
| `omnitron start [app]` | Avvia un'app specificata per nome tramite il daemon in esecuzione. Un avvio esteso all'intera flotta può anche avviare un daemon fermo. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica in sequenza i processi figli supervisionati per un'applicazione bootstrap specificata per nome, arrestandosi al primo fallimento di un figlio, cambio di identità o timeout di salute di 30 secondi. Le applicazioni classiche vengono riavviate. L'attuale comando cumulativo invoca un riavvio completo. |

Usa un nome completo dell'applicazione, come `omnitron start project/test/api` o `omnitron stop project/test/api`, per limitare la richiesta a un singolo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di avvio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede all'operatore di selezionare il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal progetto e dallo stack corrispondenti. Se un avvio per nome non riesce a raggiungere il daemon, termina con un errore. Avviare il daemon con `omnitron up` può anche avviare gli stack configurati. Usa `omnitron stop all` per agire su ogni applicazione gestita. Queste operazioni richiedono un daemon reattivo. Conferma sempre lo stato osservato dell'applicazione con `omnitron list --json` dopo un messaggio di daemon non disponibile o una connessione interrotta, invece di riprovare alla cieca. Usa `omnitron down` per uno spegnimento esplicito del daemon.

Uno `stop` per nome controlla il gruppo di processi corrente; **non** rende persistente l'esclusione di un'applicazione in uno stack abilitato. Un successivo avvio dello stack o un ripristino all'avvio può avviare nuovamente tale applicazione. Non interpretare una ricevuta di arresto riuscita come una garanzia che una porta o l'identità di un carico di lavoro rimanga disponibile per una sostituzione. `stack stop` registra un'intenzione durevole per l'**intero stack**; non sostituisce l'esclusione di una singola applicazione mentre le sue applicazioni sorelle restano attive. Il [contratto di owner con ambito](./backend-handoff.md#owner-compatibility) fornisce la protezione a livello inferiore, ma il ciclo di vita pubblico per singola applicazione non espone ancora tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------- |
| `omnitron list` (alias `ls`) | Una riga per app, poi una per ogni processo della topologia |
| `omnitron status` | Panoramica dell'intero daemon (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione risolta dell'ecosistema |
| `omnitron init [--force]` | Scrive un progetto iniziale nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma o `--force` esplicito. |
| `omnitron init --existing --check` | Mostra in anteprima le dichiarazioni del framework e la configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota di applicazione e stack per la registrazione. |

L'annullamento della richiesta di sovrascrittura con Ctrl+C preserva la configurazione esistente e termina con stato `130`. La sostituzione non interattiva richiede `--force`. A partire da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano capacità indipendenti per un nuovo [progetto iniziale](./projects.md#choose-a-project). Per i workspace esistenti, segui la [procedura guidata di registrazione](./projects.md#bring-an-existing-project).

**Lettura delle righe figlie di `omnitron list`.** Ogni riga indentata è
una voce della topologia dei processi dell'app, e due delle sue colonne esprimono
un'informazione che un singolo numero non può rendere.

Una voce di pool — ovvero una che dichiara `instances > 1` — esegue più
processi e la riga stampa uno dei relativi PID, quindi stampa anche
il conteggio dei worker attivi: `transform (worker) ×2`. Quando tale conteggio
si discosta da quanto dichiarato dalla topologia viene mostrato come `×1/2` in
giallo; `doctor` segnala la stessa discrepanza come riscontro.

`RST` mostra `-`, non `0`, quando nulla conteggia i riavvii di quella riga.
Il supervisor mantiene un conteggio dei riavvii per ciascun processo figlio e un pool non è un
figlio del supervisor, quindi per una riga di pool la risposta onesta è che non viene
tracciato. `0` farebbe sembrare identici "mai riavviato" e "non conteggiato".

`UPTIME` è l'uptime del processo il cui PID è stampato nella riga,
non quello dell'app. Un figlio riavviato un'ora fa sotto un'app che
è attiva da una settimana mostra un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector limitati della sezione **System** della Console. Un nodo specificato per nome viene interrogato sulla mesh autenticata. Il JSON include il target, la tempistica di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per verificare eventuali errori dei singoli collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio host troppo avanti. Il JSON contiene comunque tutte le misurazioni riuscite.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, tutte le applicazioni segnalate online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout di trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia dei deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi indipendenti per l'owner e il guardian del backend. Vedi [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per preparazione, ripristino da crash, ambito di sistema e limiti in caso di guasto dell'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Segue i log in tempo reale. Ometti `[app]` per leggere il log del daemon stesso.

| Opzione | Effetto |
| ------- | ------- |
| `-f, --follow` | Trasmette in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Una gravità minima tra `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
| `-g, --grep <pattern>` | Filtra tramite regex sul messaggio |
| `--file` | Legge dai file di log (ripiego automatico quando il daemon è offline) |
| `--node <name-or-id>` | Legge i record replicati da un nodo remoto registrato; non ripiega mai sui file locali |

Usa l'handle completo dell'applicazione per la diagnostica in produzione:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` risolve un nome di nodo o un prefisso di ID univoco tramite il registry e utilizza
lo stesso contratto `OmnitronLogs.streamLogs` della Console. `--node` e `--file`
si escludono a vicenda. Ometti `--node` per la macchina locale. L'output JSON registra
la sorgente e il nodo; un risultato vuoto non dimostra che non sia avvenuta alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard interattiva da terminale che mostra in tempo reale lo stato per processo, CPU, memoria RSS
e conteggi dei riavvii. Premi `q` per uscire; rifiuta `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Report composito sullo stato di salute del daemon e delle applicazioni basato sugli indicatori `titan-health`.
Ometti `[app]` per il riepilogo completo del daemon; supporta `--json` e termina con codice diverso da zero
quando lo stato complessivo è degraded o unhealthy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot di CPU, memoria, latenza, contatori RPC correnti e conferma dello storage delle metriche
(`storage.status`). Supporta `--json`.

| Opzione | Effetto |
| --- | --- |
| `--local-postgres-waits` | Ispeziona le attese aggregate, i contatori delle tabelle, `databaseBytes` dell'intero database, le dimensioni delle relazioni (`metrics_samples`, `logs`, `sync_ingested`) e le dimensioni/scansioni degli indici di `metrics_samples` usando il profilo PostgreSQL locale del control plane |

### `omnitron telemetry reset` {#telemetry-reset}

Gli amministratori possono reimpostare metriche e log operativi separatamente nella CLI o nella Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Gli amministratori possono visualizzare in anteprima la dimensione della cronologia selezionata con `--dry-run` (comportamento predefinito). `--scope` accetta `metrics`, `logs` o `both`. `--review` e `--receipt` richiedono un UUID v4 minuscolo e non possono essere combinati tra loro o con `--dry-run`; flag `--scope`, `--review` o `--receipt` duplicati e argomenti posizionali in eccesso vengono rifiutati. Un reset elimina definitivamente tale cronologia per tutte le applicazioni nel database PostgreSQL del controller (`public.metrics_samples` e/o `public.logs`), incluse le copie sincronizzate. I record di audit, le ricevute di sincronizzazione, i file di log, i backup e i database remoti rimangono intatti. Dopo il reset possono comparire voci in coda o nuove voci.

Conferma una sola volta con `--review <uuid>` nella stessa sessione e nello stesso ambito entro due minuti. I fallimenti di validazione pre-avvio segnalano `outcome: "not-started"`. Se la risposta di conferma viene persa, la CLI termina con stato `1` e restituisce `{ scope, outcome: "unknown", receiptCommand }`; ispeziona `--receipt <uuid>` con lo stesso ambito anziché ripetere il reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata e la disponibilità HTTP/TCP.
Un processo attivo o una risposta HTTP 200 non può prevalere su un controllo applicativo fallito. Senza un
nome di app, include ogni applicazione locale e l'infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per ottenere lo stesso report strutturato. Sia la modalità
leggibile dall'utente sia quella JSON terminano con stato 1 quando un qualsiasi controllo è degraded o unhealthy;
l'output JSON conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Scansiona i container Docker locali e gli host SSH registrati tramite
`OmnitronDiscovery.scanAll` per individuare i processi e i container gestiti da Omnitron
non ancora tracciati nel registry. Utile quando si adotta una flotta esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in esecuzione. Il nome
del processo è obbligatorio; le applicazioni classiche e i processi singleton non possono essere ridimensionati.
Il conteggio deve essere un intero positivo sicuro. Un pool fisso accetta valori da 1 fino al valore
`maxInstances` configurato (la dimensione dichiarata quando non è configurato alcun massimo).
Un pool automatico mantiene la dimensione iniziale dichiarata come minimo e utilizza il proprio
massimo configurato, oppure quattro volte la dimensione iniziale se omesso.

Questo modifica l'appartenenza a runtime fino al riavvio. Non riscrive la configurazione
dell'applicazione; il riavvio ripristina la dimensione dichiarata e la scalabilità automatica rimane
attiva. Il risultato riporta il conteggio osservato del pool selezionato. Per gli agenti,
`omnitron --json scale <app> <count> --process <name>` restituisce la richiesta,
l'osservazione e `lifetime: "until-restart"`. Se una richiesta inviata va in timeout o
il suo esito è sconosciuto, ispeziona quel pool prima di riprovare.

L'owner deve annunciare `processPoolResize@1`. Un owner più vecchio rifiuta la richiesta
senza modificare l'applicazione. L'aggiornamento del solo backend non aggiunge questa
capacità a un owner in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un'unica scansione sull'intera installazione, che segnala i problemi insieme
alle evidenze che li identificano e al comando per risolverli.

Legge il database direttamente invece che tramite il demone,
perché un demone il cui schema è andato perso risponde comunque
perfettamente alle chiamate RPC.

**Cosa esamina.** L'`id` di ogni segnalazione inizia con l'area da cui
proviene, quindi questa tabella corrisponde allo stesso elenco usato nell'output:

| Area | Cosa esamina |
| ---- | ------------ |
| `daemon` | Se risponde, quanto velocemente, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | Le app gestite e i rispettivi sottoprocessi, e le porte che dichiarano rispetto alle porte su cui rispondono |
| `disk` | Spazio libero sul filesystem dell'istanza e stato di integrità di Linux RAID o NVMe. [Ispezionare un avviso di archiviazione](./diagnostics.md#host-storage-health). |
| `infra` | Container di infrastruttura, freschezza delle relative sonde native (`infra.health-probe`), margini di capacità dello storage/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), le relative porte pubblicate e i container scollegati dallo stack |
| `db` | Raggiungibilità, tabelle necessarie al demone, migrazioni pendenti e dimensione/bloat delle tabelle su `public.logs` e `public.metrics_samples` (inclusa l'età della riga più vecchia e le indicazioni per visualizzare l'anteprima di `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sorgenti più recenti del relativo output di build, sorgenti mai compilati e un demone più vecchio della build che sta eseguendo |
| `webapp` | Se la console viene servita e se il relativo proxy raggiunge il demone |
| `logs` | Un messaggio che domina gli errori della giornata; ripetizioni predominanti in assenza di un singolo messaggio dominante; righe salvate due volte; un'operazione ritentata senza limite |
| `alerts` | Regole di allerta abilitate la cui espressione non può mai attivarsi |
| `metrics` | Se arrivano effettivamente letture di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file anziché dal demone |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il demone è raggiungibile al di fuori di questo host |
| `doctor` | Un controllo fallito per cause proprie, in modo che una lacuna non passi mai inosservata |

| Opzione | Effetto |
| ------- | ------- |
| `--json` | Output leggibile da macchina (vedi sotto) |
| `--volumes-only` | Ispeziona i volumi montati su richiesta (raggruppati per impronta del socket, dispositivo e ID del filesystem, rilevando `capacityVaries`) |
| `--compare-volumes <file>` | Confronta le osservazioni correnti dei volumi montati con uno snapshot JSON `--volumes-only` salvato |

Il codice di uscita è `1` quando almeno una segnalazione ha gravità `error`,
quindi funziona come gate CI.

**Cosa significa "no problems found".** Un controllo che non può essere eseguito
viene segnalato separatamente da uno che è stato eseguito e non ha rilevato nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca con sé cinque controlli e un
demone che non risponde ne blocca sette. Senza quella sezione, una
lacuna silenziosa e un risultato pulito produrrebbero lo stesso output, indirizzando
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

`ok` significa "non è stato trovato nulla"; `complete` significa "tutto è stato
esaminato". Un gate che legge solo `ok` non può distinguere un'installazione
sana da una non esaminata.

Le segnalazioni riportano un `id` stabile — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e così via. Una voce `skipped` indica
l'id con cui il proprio controllo avrebbe effettuato la segnalazione, oppure `prefix.*` quando un controllo
segnala più voci.

Vale la pena conoscere `project.config-unloadable` prima di averne
bisogno: il demone rifiuta di avviarsi a fronte di una configurazione che non riesce a caricare,
piuttosto che avviarsi senza app, quindi questa segnalazione corrisponde a ciò che avrebbe indicato un
`omnitron up` fallito nella directory di quel progetto. Il controllo
legge i file anziché interrogare il demone, perché un
demone che mantiene una configurazione caricata ore prima non può sapere se il
file è stato modificato nel frattempo.

### `omnitron storage roots` {#omnitron-storage-roots}

Visualizza in anteprima o salva le identità dei filesystem locali all'istanza (`device` + `inode`) per
prenotazioni batch facoltative dello storage del controller (inizializzabili tramite
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Aggiungi `--native` per puntare direttamente all'host locale nativo. Consulta
[Radici di archiviazione e prenotazioni batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app: servizi esposti, ripartizione della
memoria, richieste in sospeso.

| Opzione | Effetto |
| ------- | ------- |
| `--graph` | Esegue il rendering del grafo delle dipendenze DI live invece di memoria/servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un token + la sua chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinito `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono analizzati come JSON quando hanno l'aspetto di JSON, altrimenti
come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'applicazione (dopo aver unito gli override di progetto,
stack e per singola app) con i valori segreti oscurati per impostazione predefinita. Supporta
`--json`.

| Opzione | Effetto |
| --- | --- |
| `--reveal` | Mostra i valori segreti in chiaro (solo `admin`; chiama `OmnitronDaemon.revealEnv` e registra una voce nell'audit trail) |

## Demoni remoti {#remote-daemons}

Usa gli stessi [controlli di ruolo e processo](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Rimuove la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias\|uuid> [--health]` | Ispeziona i ruoli in esecuzione, le osservazioni del proprietario e i processi applicativi tramite alias o UUID esatto del nodo registrato (passa `--health` per includere lo stato di integrità corrente di demone/app con codici di errore delimitati) |

## Operazioni sulla flotta {#fleet-operations}

Aggrega tra tutti i nodi remoti (e il demone locale).

| Comando | Effetto |
| ------- | ------- |
| `omnitron fleet status` | Stato su tutta la flotta |
| `omnitron fleet health` | Integrità su tutta la flotta |
| `omnitron fleet metrics` | Metriche aggregate su tutta la flotta |
| `omnitron fleet list` | Elenca i membri della flotta con la freschezza dell'heartbeat e le revisioni dei blocchi di posizionamento attivi |
| `omnitron fleet drain <member-id> [--apply]` | Visualizza l'anteprima (predefinito) o applica un blocco di posizionamento su endpoint esatto; i processi in esecuzione restano attivi |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Visualizza l'anteprima o rimuove un blocco di posizionamento quando il membro ha un heartbeat recente (`<= 30s`) e una revisione corrispondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Visualizza l'anteprima o rimuove un blocco di posizionamento su un membro offline e lo contrassegna come offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica un pool di asset statici locali pubblicato in precedenza rispetto ai byte fissati di richiesta e ricevuta |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Osserva una transizione diretta di sistema Linux senza fermare i carichi di lavoro |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Guida o ispeziona una transizione di sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Per un sistema Linux registrato, segui [distribuzione e transizione](./cluster.md#linux-system-delivery).
Per gli asset dell'applicazione, consulta [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------- |
| `omnitron cluster status` | Autorità confermata, motivo, freschezza del lease, epoca e operazioni recintate per destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente come amministratore |

Le operazioni di cluster richiedono `cluster.enabled: true` nella
configurazione del demone.

## Segreti (crittografati a riposo) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------- |
| `omnitron secret set <key>` | Salva un segreto usando l'input nascosto da terminale o stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decifrato |
| `omnitron secret list` | Elenca tutte le chiavi (valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializza o ruota atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro `0700`) da un segreto JSON del vault `{ "user", "password" }` per i [controlli di integrità JSON-RPC delimitati](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` si connette al controller locale attivo selezionato,
esegue una lettura dal vault, convalida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e i
token delle credenziali ASCII stampabili (rifiutando `"`, `#`, `\` e `:` in `user`),
serializza gli scrittori concorrenti tramite una directory di staging `.{name}.pending` con permessi `0700`,
esegue `fsync` sul file e sulla directory padre e rinomina atomicamente `health.netrc`
nella destinazione finale. Rifiuta symlink, hardlink, file non gestiti, permessi/UID errati o
dimensione > 4096 byte; uno scrittore interrotto lascia `.{name}.pending` bloccando le nuove
sincronizzazioni finché l'operatore non verifica l'uscita e ripulisce lo staging. Monta la directory
padre in sola lettura nel container invece di collegare direttamente il file.

Il demone archivia una busta crittografata nel proprio state store SQLite; il precedente
`~/.omnitron/secrets.enc` è una sorgente di migrazione legacy. Un demone in esecuzione detiene
le scritture sul vault. Una scrittura RPC rifiutata non ripiega mai sulla modifica dei propri file.

Ometti il valore per inserirlo senza echo in un terminale, oppure forniscilo da una sorgente
sicura su stdin. L'input è limitato a 64 KiB; un eventuale LF o CRLF finale viene rimosso.
Input vuoto e sorgenti posizionali/`--stdin` in conflitto vengono rifiutati. I valori
posizionali restano compatibili, ma emettono un avviso perché la cronologia della shell e gli
argomenti di processo possono esporli. `secret get` stampa intenzionalmente il valore; usalo
solo quando tale output è desiderato.

Mantieni i riferimenti nella configurazione del progetto, ad esempio
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano
quale applicazione riceve il valore. Non inserire credenziali nei file sorgente,
nei bundle frontend o negli argomenti dei comandi. La crittografia a riposo non elimina la
necessità di proteggere la passphrase del vault, i backup dello stato e l'account dell'host.

La distribuzione remota invia la configurazione risolta e l'ambiente di migrazione attraverso
il canale SSH stdin di Xec, invece di incorporare credenziali negli argomenti dei comandi.
Il lease di distribuzione esistente continua a recintare tali operazioni. La configurazione del nodo
viene materializzata in file privati (0600) in modo che le applicazioni possano riavviarsi indipendentemente
dal controller; un amministratore di quell'host può leggerla. L'output della migrazione
usa il redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare
esse stesse i valori segreti. Le migrazioni fallite o interrotte non vengono ritentate automaticamente:
ispeziona il relativo ledger prima di decidere se eseguirle nuovamente.

## Distribuzione {#deployment}

### Distribuzione del progetto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` esegue una pipeline di distribuzione a singolo passaggio registrata (verificata rispetto a `OMNITRON_DEPLOYMENT_TARGET` — vedi [Verifica una ricevuta di distribuzione](./releases.md#deployment-target)) oppure una sostituzione nativa di release immutabile sottoposta a revisione:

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

Puoi anche distribuire o eseguire il rollback di una release compilata direttamente tramite `omnitron stack start <project> <stack> --release <id>`. Il ritorno a una release precedente utilizza lo stesso flusso di lavoro sottoposto a revisione con l'ID precedente. Per uno stack locale, vedi [Fissa uno stack locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` sono rifiuti mantenuti: terminano con codice di uscita diverso da zero senza modificare le applicazioni perché il loro precedente percorso per-app non poteva né installare una versione richiesta né ripristinare un artefatto precedente. Anche le corrispondenti mutazioni RPC vengono rifiutate prima di qualsiasi modifica al database o ai processi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefatto dell'applicazione senza distribuirlo né avviarlo. Per compilare una release con commit sorgente, manifest e gate, usa `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per ogni container Tor su questa macchina, oppure restringi la ricerca a un singolo `[project]` e `[stack]`. Supporta il flag globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruttura {#infrastructure}

Gestisci i container dell'infrastruttura (Postgres / Redis / MinIO / personalizzati) predisposti in base a `omnitronConfig.infrastructure` di ciascuna app.

| Comando | Effetto |
| ------- | ------ |
| `omnitron infra up` | Predispone e avvia tutti i servizi di infrastruttura |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente e ne preserva i volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host oppure risolve uno stack registrato e ne mostra i container locali o le osservazioni remote per singolo nodo. [Lettura dell'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log per uno o tutti i servizi di infrastruttura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue SQL una sola volta. Il comando restituisce lo stato di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, esamina (`--dry-run`), esegue (`--review` + `--request-id` dopo aver arrestato le app con `--keep-infrastructure`) o ispeziona (`--status`) le migrazioni tramite il proprietario registrato dello stack (`OmnitronProject`); aggiungi `--release <id> --ledger <file>` per migrazioni di release locali preparate con ledger per singolo programma. Senza `--stack` su un ecosistema standalone, esegue gli script `pnpm run migrate` del workspace in ordine di dipendenza. Vedi [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container di proprietà utilizzando i volumi esistenti. |

Le mutazioni dirette dell'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack con nome, utilizza il ciclo di vita del progetto e dello stack per predisporre o rimuovere i container. Un nodo registrato richiede l'ammissione tramite il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la proprietà e utilizzano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida offline una definizione JSON e il relativo grafo delle dipendenze |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline show <id>` | Ispeziona una definizione e la sua revisione corrente |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON oppure ne sostituisce la revisione esaminata senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Salva in modo persistente una richiesta stabile esaminata senza eseguirla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Rivendica e avvia una sola volta una richiesta preparata |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Riprende un checkpoint esaminato senza rieseguire il lavoro già completato |
| `omnitron pipeline reconcile <runId>` | Ispeziona le ricevute di avvio remote senza inviare nuovo lavoro |
| `omnitron pipeline run <id> [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Ispeziona passaggi, tentativi, stato, output conservato e verifica opzionale della ricevuta della shell |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende l'esecuzione di proprietà |

Tutti i metodi RPC delle pipeline richiedono `admin`. I parametri sono dati, non sostituzioni di codice sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero per il comando di stato. Vedi [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------ |
| `omnitron backup create [database]` | Esegue il backup di un database, oppure di ogni database dello stack con provisioning locale se non viene passato alcun argomento |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto corrente degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Esamina i database dello stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del daemon su questo host |
| `omnitron backup list` | Elenca i backup con il relativo ID, stack, destinazione e bucket |
| `omnitron backup restore <id>` | Ripristina verso l'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un database, `all` (tutti i database) o un passaggio `full` |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, il relativo esito più recente e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per escludere un database locale da un passaggio ricorrente `all` o `full`, configura una
[esclusione programmata del database](./configuration.md#scheduled-database-exclusions)
sul daemon che detiene la relativa pianificazione. `omnitron backup schedules` identifica
i database disponibili esclusivamente per il backup manuale. Il suo output JSON include le
`scheduledDatabaseExclusions` caricate e gli `excludedDatabases` di ciascun passaggio. Un comando manuale
`omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Usa il progetto e lo stack espliciti per i backup delle risorse. L'infrastruttura mantenuta attiva
mentre gli scrittori dell'applicazione sono arrestati rimane indirizzabile. Il daemon verifica
la proprietà del container e utilizza il suo ID immutabile. L'indice dell'archivio registra
il progetto, lo stack e il bucket; un ripristino rifiuta un'origine non disponibile anziché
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

Un passaggio `full` segnala ciascuna destinazione in modo indipendente, inclusi gli inventari di bucket
non dichiarati e gli errori. Copre le risorse con provisioning sul daemon ricevente;
non contatta automaticamente i daemon remoti. L'inventario dei bucket MinIO proviene
dai `buckets` dichiarati dello stack. L'acquisizione esplicita di un artefatto può indicare un altro
bucket sullo stesso servizio con provisioning.

Il contenuto degli oggetti viene trasmesso in streaming attraverso la pipeline di backup condivisa con concorrenza limitata.
Ciascuna operazione dispone di una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi sull'host. Uno snapshot viene pubblicato solo dopo il trasferimento e la convalida
dell'archivio. Modifiche all'inventario durante la copia, nomi di oggetti non supportati e nomi
che collidono su un filesystem portabile causano un errore esplicito.

Questi archivi di oggetti preservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Un passaggio completo non è uno snapshot atomico tra più servizi.
Metti in quiescenza gli scrittori quando è richiesta la coerenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare gli scrittori.

I dump dei database utilizzano un file di staging privato e una scadenza unica per il processo locale,
la compressione, le scritture su file e la pubblicazione. Il budget predefinito per il trasferimento del database è di
30 minuti per dump o ripristino. Configuralo su ciascun daemon, come descritto nella
[policy di backup del database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory che lo contiene vengono sincronizzati prima che una pubblicazione riuscita venga confermata. Se la pubblicazione
o l'indicizzazione non può essere confermata, viene conservata una destinazione completa e l'errore
indica il file e l'incertezza. Ispeziona quel percorso e l'indice dei backup prima di
ripetere l'operazione.

I record storici `.meta.json` vengono rimossi solo dopo che l'indice SQLite conferma in modo durevole
la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o una
rimozione non riuscita del file mantiene l'origine per un nuovo tentativo successivo. Ciò protegge l'indice;
non verifica che un archivio sia in grado di ripristinare i dati della propria applicazione.

Le richieste non riuscite, l'acquisizione parziale e un passaggio di acquisizione vuoto restituiscono un codice di uscita CLI
diverso da zero. Le mutazioni di ripristino e pianificazione richiedono una conferma positiva.
I comandi di lettura distinguono i dati diagnostici mancanti da un indice vuoto e mostrano comunque
gli stack non coperti quando non esistono backup o pianificazioni. Un passaggio pianificato precedentemente fallito
rimane come avviso in una query di stato altrimenti riuscita.

`omnitron backup schedules` segnala il budget effettivo di trasferimento del database e
`databaseFreshness` (`source: 'postgres-index'`, suddividendo i database PostgreSQL locali inventariati
in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, oltre a `unreachableStacks` e `inventoryIncomplete`,
inclusi anche in `omnitron backup list`) accanto
alle pianificazioni e ai loro ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto costituisce un'operazione fallita, mai un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file di avvio personali di `psql` e si arrestano al primo errore SQL.
Né un errore SQL né un timeout annulla le istruzioni già applicate alla
destinazione: il ripristino non è una singola transazione. Mantieni fermi gli scrittori e
ispeziona la destinazione prima di decidere se ripristinare nuovamente o eseguire il recupero in
un altro modo.

L'uscita di un client Docker locale non dimostra che il relativo comando all'interno del container si sia
arrestato. La pipeline segnala una pulizia irrisolta anziché dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo daemon;
i trasferimenti S3 e gli archivi Tor dispongono di limiti separati. Le sostituzioni per singolo database e la
terminazione verificata dell'esecuzione nel container non sono implementate.

### Ispeziona e riconcilia un'operazione {#backup-operation-recovery}

**Disponibile da Omnitron 0.4.13.** Questi comandi espongono il contratto di operazione
`OmnitronBackups` esistente. Utilizzano le stesse ricevute del controller;
non esiste un registro dei job CLI separato.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` elenca i tentativi di backup e ripristino non completati. Con un UUID completo
legge quel tentativo, inclusa la sua cronologia terminale. L'ispezione è di sola lettura.
L'annullamento e la riconciliazione richiedono un amministratore e la revisione esatta
che è stata ispezionata. Una revisione obsoleta fallisce senza recuperare una versione più recente e
ripetere l'azione.

`reconcile` osserva la stessa esecuzione; non ripete mai un dump o un ripristino.
`cancel` chiede al proprietario di arrestare quel tentativo e attende la sua conferma entro un tempo limitato.
Una riconciliazione riuscita può restituire un backup **fallito**: ciò significa che l'arresto della sua
esecuzione è stato confermato, non che sia stato creato un archivio. Un esito non completato o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta
completa nell'errore JSON. Un tentativo non esaminato mantiene la propria rivendicazione sulla risorsa. Nessuno dei due comandi promuove
un archivio incompleto né inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggi il suo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` significa che la scadenza
è trascorsa e l'esecuzione richiede ancora la riconciliazione. L'UUID dell'operazione collega la
ricevuta alla diagnostica del daemon con la fase di trasferimento e il conteggio dei byte
dell'archivio. Sulle build precedenti, consulta il passaggio pianificato corrispondente o l'errore del daemon
quando una ricevuta segnala soltanto `BACKUP_FAILED`.

### Esamina un backup sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può usare `omnitron backup acknowledge`
per consentire un nuovo backup senza affermare che quello precedente sia riuscito, fallito o arrestato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, il motivo, il timestamp e la revisione esaminata
nella ricevuta originale. Il suo stato rimane `unknown`; non vi è alcuna
prova di completamento né alcun archivio certificato. Gli archivi esistenti e i file di staging irrisolti
rimangono intatti. Il vecchio ID operazione non può essere eseguito nuovamente. Un **nuovo** ID backup può
rivendicare il database, mentre il ripristino e gli altri effetti su quella risorsa rimangono bloccati
finché la riconciliazione nativa non conferma che la vecchia esecuzione si è arrestata o è assente.
Il controller rifiuta l'esame mentre detiene ancora il tentativo o sta preparando un
passaggio di runtime. `backup operations` continua a mostrare i tentativi sconosciuti esaminati.

Un codice di uscita pari a zero conferma soltanto che l'esame è stato registrato. Dopo una risposta
interrotta, ispeziona la ricevuta originale anziché ripetere la decisione con una
revisione più recente. L'annullamento e la riconciliazione mantengono i propri controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` utilizza lo stesso journal delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita,
l'arresto pulito del proprietario registrato e le prove dei processi nativi, oltre a un runtime selezionato
che supporti l'esame dei backup. Il comando **non** arresta i servizi da solo. Prepara
la finestra di manutenzione e il rollback prima di seguire questo percorso; il normale comando online non
richiede alcun arresto su un controller compatibile.

Una volta registrato un esame, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non possa preservarne la cronologia e la restrizione al ripristino.
Il rollback deve mantenere un backend compatibile, anche qualora le release dell'applicazione o il
proprietario dell'esecuzione tornino alle versioni precedenti. Questa è una decisione di ammissione,
non una riparazione della ricevuta di esecuzione mancante.

Le pianificazioni persistono tra i riavvii del daemon; non vengono eseguite mentre il daemon è fermo.
L'acquisizione attiva, il ripristino e la conservazione pianificata bloccano il passaggio di consegne del backend. La preparazione
mette in pausa l'ammissione delle pianificazioni e un passaggio di consegne interrotto riattiva le pianificazioni persistenti.

Omnitron 0.4.9 protegge inoltre le operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione dell'archivio è asincrona, quindi l'eliminazione di file di grandi dimensioni non arresta
le RPC né gli heartbeat. Il ripristino e l'eliminazione di un archivio sono serializzati; gli archivi indipendenti
rimangono indipendenti. Un'eliminazione viene confermata solo dopo che i relativi file e la
voce dell'indice sono stati rimossi. In caso di errore, ispeziona l'ID segnalato prima di riprovare:
i file potrebbero essere già assenti mentre l'indice conserva la pulizia non completata.
L'elenco non completa mai tale eliminazione implicitamente.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Scala un deployment |

## Nodi (macchine di infrastruttura) {#nodes-infrastructure-machines}

Registra macchine fisiche o virtuali per le operazioni sulla flotta e i deploy remoti. A differenza dei `remote daemons`, i nodi sono target SSH che possono eseguire o meno un demone.

| Comando | Effetto |
| ------- | ------- |
| `omnitron node list` (alias `ls`) | Nodi registrati e ultima connettività rilevata. `--json` restituisce gli ID completi in `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (vedi i flag qui sotto) |
| `omnitron node update <id> ...` | Aggiorna un nodo |
| `omnitron node remove <id>` (alias `rm`) | Rimuove un nodo |
| `omnitron node check [id]` | Verifica di connettività (tutti i nodi se omesso) |
| `omnitron node ssh-keys` | Elenca le chiavi SSH disponibili in `~/.ssh/` |
| `omnitron node reconcile <node>` | Ispeziona le metriche storiche non verificate; solo amministratori |
| `omnitron node alert-drill <node> [--reconnect]` | Accoda e verifica un [incidente di test contrassegnato](./observability.md#alert-drill) da un worker registrato. Richiede un amministratore. |

Usa `omnitron --json node list` per l'automazione della flotta. Ogni nodo include il proprio ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato null indica che il controller non dispone ancora di alcuna osservazione. Lo stesso comando funziona anche con controller meno recenti.

Gli strumenti browser e CLI che interpretano i risultati grezzi dei controlli sui nodi possono importare `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e i tipi `OmnitronCheck` / `OmnitronFinding` da `@omnitron-dev/omnitron/node-check`. Classificano ogni osservazione in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` in modo che i timeout SSH o gli output malformati non vengano mai interpretati erroneamente come `not-installed` o `not-running`.

Per l'autenticazione con chiave SSH, il registro dei nodi conserva un riferimento a file oppure una chiave privata cifrata. La lettura o la modifica di un nodo mostra **Mantieni chiave memorizzata** per una chiave inline. La modifica di host, porta o account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault durante l'avvio. Se il vault non è disponibile, la credenziale originale viene mantenuta per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è di sola lettura a meno che non venga specificato `--restore`. Confronta i campioni sorgente conservati con PostgreSQL utilizzando il timestamp originale, il valore e le etichette normalizzate. I campioni corrispondenti vengono riutilizzati; quelli mancanti vengono ripristinati tramite la transazione di archiviazione durevole di Titan. La sorgente accetta la prova solo dopo tale commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha come valore predefinito `1` e accetta `1..2000`; una pagina contiene al massimo 256 voci e 2 MiB. L'output JSON include i conteggi, le righe sorgente non risolte e un oggetto `continuation`. Riprendi i relativi `after`, `through` ed `epoch` usando `--after`, `--through` e `--epoch`. Dopo una conferma non riuscita, riprova con lo stesso cursore. Ripetere una riparazione già completata non genera nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo meno recente senza voci non verificate risponde come un'operazione nulla (no-op). Per un nodo meno recente con lacune, prepara un aggiornamento compatibile o un worker di manutenzione verificato; il comando non esegue silenziosamente codice via SSH. Consulta [riconciliazione storica](./cluster.md#reconcile-historical-metric-receipts).

### Flag di `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obbligatorio | Predefinito |
| ---- | ------------ | ----------- |
| `--name <name>` | sì | — |
| `--host <host>` | sì | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt nascosto nel terminale, oppure lettura da pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, un terminale interattivo mostra un prompt mascherato: **Invio** invia la password o la passphrase della chiave e **Ctrl+C** annulla senza modificare il nodo. Una pipe viene letta fino a EOF; un eventuale LF/CRLF finale viene rimosso, mentre gli spazi vengono preservati. L'input è limitato a 64 KiB. I segreti non vengono mai passati come argomenti da riga di comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

In `node update`, il segreto appartiene al metodo di autenticazione registrato per il nodo, a meno che `--ssh-auth` non lo modifichi esplicitamente. Pertanto, un nodo esistente autenticato tramite chiave riceve una passphrase della chiave senza dover ripetere `--ssh-auth key`.

## Webapp (interfaccia Console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia la Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container di proprietà di questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre la Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 fornisce un unico ciclo di vita della Console per CLI e demone. L'avvio utilizza il socket amministratore locale del demone attivo, insieme alle relative porte configurate e policy di pubblicazione. Stato e arresto ispezionano Docker in modo indipendente, quindi un backend in errore non impedisce l'arresto della relativa Console. Un aggiornamento di runtime revisionato attivo riserva le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale. Queste operazioni locali sul ciclo di vita utilizzano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano l'opzione globale `--json`. L'output della build include `distPath` e `durationMs`; l'output del sottoprocesso di build viene catturato. L'avvio segnala i valori rilevati `running`, `healthy`, `port`, `url` e `autoStart`; l'arresto segnala `stopped` e `autoStart`. Un valore `autoStart` nullo indica che non esisteva alcuna configurazione del demone salvata da aggiornare. L'apertura attende il launcher del browser di sistema e segnala `browserOpened` e se la Console sia stata avviata prima.

Gli errori del ciclo di vita distinguono `outcome: "not-started"` (ad esempio quando il demone è assente), `"unknown"` (l'operazione sul container non è riuscita e potrebbe aver apportato modifiche parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo, come l'apertura del browser di sistema, non è riuscito). Un esito applicato non comporta un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Knowledge base (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron kb mcp` | Avvia il server stdio MCP per gli assistenti AI |
| `omnitron kb index [--full] [--watch]` | Reindicizza la knowledge base |
| `omnitron kb status` | Stato di integrità e statistiche dell'indice KB |
| `omnitron kb query <question>` | Testa una query sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ------ | ----------- |
| `0`  | Operazione riuscita |
| `1`  | Errore generico (errore RPC, errore di configurazione, gate o blocco non superato) |
| `2`  | Demone non raggiungibile, `JSON_OUTPUT_UNSUPPORTED`, mancata corrispondenza del checksum in `migrate verify` oppure evidenze incomplete in `stack diagnose` / `release status` |
| `3`  | Autorizzazione non riuscita |
| `130` | Interrotto tramite `Ctrl+C` (`SIGINT`) |

In combinazione con l'output `--json`, ciò è sufficiente per orchestrare qualsiasi pipeline CI o di agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — invia in pipe a jq per qualsiasi controllo via script.
- **`omnitron logs my-app -f --grep error`** — restringe il monitoraggio continuo (`follow`) su un pattern critico.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la stringa JSON tra virgolette per l'argomento.
- **`omnitron status` prima di `up`** — verificare ciò che è già in esecuzione evita doppi avvii accidentali.
- **`omnitron --json`** nei flussi degli agenti — non effettuare mai il parsing dell'output formattato; non è stabile.

## Release {#releases}

`omnitron release` compila e verifica gli artefatti a partire dai commit del progetto e del runtime. Consulta [Release e verifica](./releases.md) per i comandi di build, attestazione, trasferimento nell'artifact store e retention.

Usa `omnitron release status <project>` per visualizzare gli stati correnti degli stack, la raggiungibilità dei nodi e il conteggio delle applicazioni accanto agli ultimi deploy registrati. `--json` trasporta le stesse evidenze. Il codice di uscita `2` segnala una risposta incompleta, inclusa un'identità di release corrente non segnalata; non deve essere interpretato come «nulla di distribuito». `release list` e `show` descrivono gli artefatti del controller e la cronologia di audit, non attestano che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita di sola lettura degli archivi conservati di ciascuno stack, del bootstrap e della build del framework segnalata. Non riavvia le applicazioni né modifica le loro evidenze di avvio. Lo SHA-256 e il conteggio dei byte dell'archivio identificano ogni release corrispondente nel catalogo; modifiche, corrispondenze ambigue e backend dei nodi non disponibili restano visibili. Il formato JSON conserva questi risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit. Un bootstrap corrispondente costituisce una verifica parziale, non la prova di tutto il codice installato o caricato. L'operazione è disponibile per i viewer ed è vincolata da limiti su nodi, archivi e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni importanti |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento di gestione degli account del progetto su uno stack remoto. `--username` crea un account e archivia la password generata nel vault; `--show` e `--census` lo ispezionano. `--remove` richiede l'ID dell'account. Il progetto fornisce il proprio modello di ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Per impostazione predefinita legge il blocco di manutenzione del gateway. `on --minutes 15` imposta un blocco a tempo determinato; `off` lo rilascia. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione specificata su un daemon remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Le importazioni identiche riutilizzano la voce immutabile del catalogo. |
| `omnitron fleet rollout builds` | Elenca i commit del catalogo, le architetture, le versioni di Node e i digest. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build del catalogo corrispondenti. `--apply` invia il piano dopo che ogni nodo si è qualificato. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento gestito del backend revisionato nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato e il risultato di ciascun server. Usa `--wait` per seguirne l'avanzamento. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica un risultato incerto rispetto alle evidenze correnti del nodo (usa `--superseded-by` per riconciliare rispetto a un commit sigillato più recente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mantiene pool immutabili di asset statici tra le release su un nodo remoto o localmente (`--local`). Vedi [Pool immutabili di asset statici](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flusso di lavoro del custode su socket Unix locale per l'approvazione bilaterale Ed25519 + X25519 dei binding di infrastruttura legacy. Vedi [Binding di infrastruttura mantenuti](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Ispeziona le CLI dei provider di Agent Studio installate localmente e la disponibilità degli adapter. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Collega un adapter di abbonamento locale a un workspace di progetto o a una planning room. Vedi [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla le versioni mantenute. Un working tree non pulito richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un segreto nel vault senza stamparne il valore. `--bytes` accetta 16–1024, predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una coppia di password RPC e valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi dell'host remoto senza modificarli. Selettori opzionali ripetibili: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche del control plane, dalle più recenti. Filtra con `--action`, `--resource`, `--actor` e `--before`. Continua la paginazione con `--before-id <entry-id>`; non combinare le due opzioni cursore. `--limit` accetta 1–500, predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` mostra un'anteprima della rimozione in transazioni sottoposte a rollback
e `--leftovers apply` richiede la rimozione effettiva con commit. Ispeziona il censimento e
la policy del progetto prima di applicare la pulizia.

Le ricevute dei piani della flotta espongono le `backupOperations` di ciascun target. La CLI e la Console
mostrano i relativi ID, revisioni e risorse prima di applicare il piano. Gli archivi completati
restano disponibili. Un tentativo terminato non richiede annullamento; tentativi attivi nuovi o
modificati richiedono una nuova revisione. Il rollback automatico non dispone del permesso
di annullare i backup avviati dopo la pianificazione.

## Ripristino della flotta e ingress dell'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare
l'attivazione di un bundle a partire dalla sua ricevuta. Usa la ricevuta prodotta dall'operazione
pertinente; il ripristino non è una nuova release né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host indipendentemente dagli stack
applicativi. Le operazioni guidate da manifest usano `expectedGeneration` per controlli
compare-and-swap, così che un piano obsoleto non possa sovrascrivere uno stato del proprietario più recente:

- `omnitron --json infra ingress configure <host.json>` — configurazione iniziale una tantum e immutabile del proxy dell'host
- `omnitron --json infra ingress status` — legge le generazioni configurate e osservate, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verifica di ammissione in sola lettura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging immutabile + `nginx -t` reale (`nativeConfigValidated: true`, restituisce `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — pubblicazione atomica tramite symlink + conferma di loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale)
- `omnitron --json infra ingress remove <manifest.json>` — rimuove un proprietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — esegue il rollback di un proprietario usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — esegue il rollback di un passaggio di consegne iniziale di origine legacy con sequenza 1 prima che un altro tenant si unisca
- `omnitron --json infra ingress recover` — riconcilia un journal di pubblicazione o takeover interrotto

Vedi [Ingress pubblico di proprietà dell'host](./infrastructure.md#host-owned-public-ingress) per gli schemi dei manifest e i prerequisiti di takeover.

Per una finestra di manutenzione controllata, preserva i domini, il TLS e le porte
riservate del proprietario e usa `[{ "path": "/", "deny": 503 }]` per le location di ogni rotta.
Convalida e applica prima di modificare i relativi servizi o mount statici. HTTPS restituisce
`503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie
rotte. Conserva la generazione precedente e la revisione del proprietario di manutenzione per
`infra ingress restore`. Apri il traffico solo dopo che i controlli di readiness privati hanno successo.
Il ripristino dell'ingress modifica il routing, non i processi applicativi o i dati. La manutenzione
persiste tra i riavvii del daemon fino a una pubblicazione o un ripristino esplicito.

## Accesso alla Console e SSH interattivo {#console-access-and-interactive-ssh}

`omnitron access` e `omnitron terminal` usano gli stessi servizi e le stesse policy della Console.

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

Vedi [Accesso alla Console](./access.md) per l'inserimento della password, la paginazione degli account e le modifiche atomiche dei ruoli. Vedi [Workspace SSH](./terminal.md) per i pin dell'host verificati in modo indipendente, la proprietà della sessione e la disconnessione con `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma l'enrollment revisionato sull'host di commissioning offline. Fornisci `--key-file` e `--output` per scrivere l'enrollment pubblico firmato. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal daemon in esecuzione |
| `omnitron access users` | Elenco sicuro degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account con una password letta da un prompt nascosto o da stdin |
| `omnitron access role` | Modifica del ruolo con compare-and-swap e revoca della sessione |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o considera esplicitamente attendibile il fingerprint di un host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di propria proprietà |

## Workspace dei file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit della Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate usano un `--version` osservato. Per una directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` sceglie esplicitamente un file archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` esegue il probe della coppia di nodi. Vedi [Workspace dei file](./files.md) per flag, esempi, proprietà, limiti e ripristino.

Il JSON di arresto/stato dello stack include una `stopOperation` durevole con conferma per singolo nodo.
Una risposta persa non è confermata e la CLI termina con errore finché ogni nodo richiesto
non conferma l'arresto. Vedi [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per i tentativi di ripetizione, i binding di allocazione esistenti e i prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Daemon](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento ai servizi](./services-reference.md) — la superficie RPC a cui punta ogni
  comando CLI
- [Console](./console.md) — l'equivalente GUI
