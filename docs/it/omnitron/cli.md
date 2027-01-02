---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Cerca i comandi per attività, esamina cosa autorizza una revisione e trova la guida operativa corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è l'unico binario. I comandi di gestione utilizzano Netron RPC tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e migrazione vengono eseguiti nel processo della CLI; le migrazioni delle applicazioni possono essere eseguite senza un demone attivo.

Usa `omnitron <group> <command> --help` per verificare le opzioni disponibili nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice delle API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

## Verifica un nodo in esecuzione {#check-a-running-node}

Inizia con verifiche in sola lettura. Sostituisci `edge` con un nome dall'elenco.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Cosa vuoi sapere | Dove guardare |
| --- | --- |
| Quale codice ha emesso la richiesta? | La versione della CLI appartiene alla macchina che esegue il comando, anche per una richiesta remota. |
| L'intero nodo è stato aggiornato? | Confronta il pacchetto e il commit Git in ogni riga di backend, owner e guardian. Un passaggio di consegne del backend può lasciare gli altri ruoli su una build precedente. |
| L'osservazione è recente? | Controlla **Owner RPC**, l'età dell'osservazione e l'epoca dell'owner prima di interpretare lo stato del processo. |
| Perché un'app in esecuzione non ha un PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe indentate dei processi per vederne nomi, stati e PID. Un trattino indica che non è stato fornito alcun PID per quella riga. |
| L'app è pronta a servire le richieste? | Usa `omnitron stack status <project> <stack>` per confermare lo stato di salute e la release. Un processo online potrebbe essere ancora in attesa di una dipendenza. |

I peer meno recenti potrebbero omettere una versione o i processi figli. Tratta `not reported` come evidenza mancante. Per l'automazione, esegui `omnitron --json remote status edge` ed esamina i ruoli e le generazioni delle applicazioni restituiti.

## Ispeziona uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi ottenuti da `omnitron stack list`. Questo
strumento formatta esclusivamente comandi in sola lettura. I nomi restano nel tuo browser.
Esegui autonomamente il comando risultante sul controller desiderato.

<StackInspection hydrate="visible" locale="it" />

Ad esempio, inizia con uno snapshot, quindi attendi due osservazioni integre
degli stessi processi. Sostituisci `reports` e `dev` con il tuo progetto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Perché attendere due volte?** Un processo sostitutivo può andare online tra un'osservazione e l'altra.
La CLI verifica la generazione, il PID e il conteggio dei riavvii di ciascun processo, insieme
alle evidenze di release, avvio e infrastruttura. Un cambio di identità
avvia una nuova coppia di osservazioni. Un timeout lascia lo stack invariato.

Se manca un prerequisito, [esamina le modifiche pianificate](#stack-management)
prima di decidere se avviare. Per un trasferimento remoto, confronta l'operazione
con il [registro di deployment](#trace-a-deployment). Puoi anche
[verificare lo stesso ambito in Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Variabile d'ambiente            | Effetto                                                          |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON leggibile dalle macchine; disattiva spinner e formattazione |
| `--version`                               | Stampa la versione della CLI                                     |
| `--help`                                  | Guida specifica per il comando                                   |

I comandi che supportano `--json` restituiscono un risultato `{ "ok": true, "data": ... }`
su stdout; gli errori utilizzano `{ "ok": false, "error": ... }` su stderr. L'output
machine-readable è un contratto esplicito dell'azione. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con codice di uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono
l'operazione per poi segnalare un errore sull'output. Ciò vale anche per
`OMNITRON_OUTPUT=json`, i comandi annidati e gli alias.

Un comando dichiarato JSON che termina senza restituire un risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. La sua operazione potrebbe essersi
completata: esamina lo stato prima di riprovare. I comandi finiti validano il proprio output
e svuotano stdout e stderr prima di uscire, così le esportazioni di log di grandi dimensioni rimangono complete
quando vengono indirizzate tramite pipe verso un altro processo. Controlla sia il risultato JSON sia lo stato di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ------ | ------- |
| **Ciclo di vita del demone** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Aggiornamenti del runtime locale** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisione del sistema operativo** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build e release del controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Ammissione delle release** | `stack check-release <project> <stack> <id>` |
| **SDK di sviluppo** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Progetto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo di vita delle app e watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informazioni e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoraggio** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Scaling** | `scale` |
| **Diagnostica e archiviazione** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schema del database** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flotta** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [distribuzione di sistema Linux](./cluster.md#linux-system-delivery), [staging del gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segreti** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruttura e ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Backup** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodi** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Accessi e file** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH e Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Knowledge base** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Workspace della topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` acquisisce esplicitamente le dichiarazioni
delle dipendenze di bootstrap in SQLite privato senza avviare le applicazioni. Richiede i privilegi di amministratore,
utilizza processi di lettura separati e limitati e restituisce gli errori per singola applicazione
mantenendo gli ultimi metadati acquisiti con successo. Le letture del grafo restano disponibili ai viewer.
Esegui il refresh dopo le rebuild delle applicazioni o delle dipendenze; esamina i tempi di sorgente/acquisizione e
gli avvisi di copertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di una release candidata preparata per uno stack locale a proprietà indipendente.
L'amministratore può acquisirle mentre la release precedente è in esecuzione. Consulta
[preparazione della release locale](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` confronta la policy
`capacity` dichiarata dello stack con le repliche configurate, pronte e pianificate e,
opzionalmente, prepara le aggiunte idonee nella bozza della topologia.

`omnitron topology show <project> <stack>` legge il posizionamento configurato, desiderato e osservato.
`export` scrive un JSON portabile; `draft <project> <stack> <file>` salva una
bozza protetta da revisione; `plan` la valida; `apply <project> <stack> <plan-id>`
accetta tale target. L'accettazione non modifica la configurazione eseguibile né avvia una
migrazione. Consulta [revisione della topologia, permessi e limiti](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilizza `omnitron.migrations.ts` per
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona esplicitamente il
database del demone. `up --dry-run` mostra un'anteprima, `up --to NAME` seleziona un prefisso e
`down --steps N` esegue il rollback di un suffisso. `verify` esce con codice 2 quando l'integrità è
sconosciuta o non corrispondente. I comandi diretti `up` e `down` richiedono un'installazione standalone. Per modificare lo schema di un controller in cluster, utilizza il flusso di lavoro revisionato per lo schema del backend. Consulta [configurazione e ripristino delle migrazioni](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` indica se il demone in esecuzione supporta l'esecuzione residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` convalida una release candidata e l'artefatto di rollback. Senza `--check`, sostituisce solo un backend in modalità residente. `backend abort <checkpoint>` annulla la preparazione prima del ritiro; `backend recover <checkpoint>` rifiuta di sostituire forzatamente un backend attivo non correlato; può riconciliare un successore verificato quando la pubblicazione della selezione di avvio è stata interrotta. Passare `--check` (`omnitron --json backend recover <checkpoint> --check`) per un'ispezione in sola lettura di un'attivazione interrotta mentre l'API pubblica del backend non è disponibile; `--check` non concede mai il controllo, non scrive ricevute né avvia un backend. L'esecuzione di un ripristino revisionato (`--review <sha256>`) richiede una modalità esplicita: `--certified-source` (senza checkpoint; per un'installazione utente gestita su macOS la cui sorgente preparata e ripristinata ha pubblicato un certificato di disponibilità e poi è terminata sotto un blocco `unconfirmed`), `--current-state` (senza checkpoint) o `--certified-candidate` (che richiede sia un `<checkpoint>` posizionale sia `--check` oppure `--review <sha256>`). Il passaggio di `--review` con un semplice `<checkpoint>` posizionale senza `--certified-candidate` viene rifiutato, in modo che un'ispezione non possa eseguire accidentalmente il ripristino.

`omnitron backend install <sealed-runtime>` copia una release verificata nell'archiviazione permanente senza attivarla. `omnitron backend installation [--recovery] --json` segnala la selezione di avvio, l'attivazione incompleta e (con `--recovery`) i record di ripristino. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'execution owner sono arrestati. Le installazioni in esecuzione utilizzano `backend upgrade`, che conferma la selezione una volta raggiunto lo stato pronto e conserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo al contempo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release precedente, eseguire `omnitron backend launcher --json` con la CLI corrente. Questo verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock di installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta un'attivazione incompleta. Le chiamate ordinarie di aiuto e versione leggono la selezione privata senza ripetere l'ammissione completa degli artefatti del backend; gli avvii e le transizioni del backend continuano a verificare il runtime sigillato completo.

Prima di pianificare il riavvio di un owner, installare la release candidata, quindi eseguire la relativa CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check
```

Il risultato identifica la release corrente e quella proposta, oltre all'ambito della migrazione; il relativo JSON riporta inoltre `directPairRestartProtocol: 1` quando è supportata la sostituzione diretta a freddo A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) per le applicazioni gestite dal controller come servizi utente che richiedono una nuova consegna o verifica della ricevuta prima del cambio di owner. È possibile eseguire questa verifica mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock di installazione dopo l'arresto del backend e dell'owner. Un worker supervisionato in modo indipendente con il coordinamento del cluster disabilitato confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. I controller, i worker registrati e le installazioni prive di un ruolo gestito verificato confrontano entrambi i registri. Le migrazioni dei worker modificate richiedono una transizione dati separata. Una verifica di selezione a freddo riuscita non stabilisce la compatibilità con l'owner attivo. Per tale decisione utilizzare `backend upgrade --check`.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul controller e sul guardian. `backend upgrade <sealed-dist> --check --json` riporta il controller revisionato, il digest della configurazione e gli esatti tentativi di backup. L'applicazione può annullare solo tali tentativi posseduti tramite le rispettive revisioni del journal. La release candidata convalida comunque il checkpoint congelato prima del ritiro; la revisione non pubblica un certificato di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la transizione. Un aggiornamento autonomo effettua una nuova ammissione all'interno dello stesso comando; un `--check` separato è un'ispezione, non un'approvazione persistente. I piani fleet e local-sync mantengono la propria autorità revisionata tra una chiamata e l'altra.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra un piano di transizione privato. `omnitron backend guardian apply <plan> [--check]` lo convalida oppure lo applica/riprende mantenendo l'execution owner e i processi delle applicazioni. La release del backend esistente viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per aggiunte compatibili esplicitamente revisionate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock condiviso delle migrazioni. Dopo un rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a una release candidata corretta, verificando i runtime originali e la cronologia esatta del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due release sigillate. I bridge legacy, le definizioni modificate, i database estranei e le transizioni locali dello schema dei nodi vengono rifiutati.

**Da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una selezione a freddo dopo un'espansione master già applicata. Verifica la ricevuta privata pubblicata, le release sigillate originali, il database effettivo e la cronologia completa delle migrazioni. Una release candidata successiva deve avere esattamente lo stesso albero delle migrazioni master e dei nodi rispetto al target del piano. Il comando si limita a ispezionare il database; non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque l'arresto del backend e dell'owner. `--check` esegue anche la normale revisione dell'infrastruttura e può rifiutare finché un'altra operazione rimane irrisolta.

Utilizzare la CLI della release candidata per `backend upgrade --check`. Verifica i contratti del ciclo di vita dichiarati dall'owner prima di effettuare il drain o la delega; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend li segnala.

### Ripristino dopo un arresto anomalo dell'execution owner {#recover-after-an-execution-owner-crash}

Un'uscita non pulita dell'owner può lasciare attivi i processi delle applicazioni. Un nuovo owner non può adottarne gli handle di processo nativi e l'avvio ordinario rifiuta una ricevuta non pulita dello stesso avvio di sistema. Conservare le prove del crash e preparare un drain e un rollback specifici per il nodo prima di arrestare le applicazioni superstiti.

Su macOS con launchd, o su Linux con servizi di sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano di ripristino privato. Fornire ogni PID registrato prima del crash di applicazioni, worker e discendenti come elenco separato da virgole, inclusi i processi non Node. Il piano vincola i cicli di vita dei processi, l'avvio dell'host, i servizi configurati, il journal del controller e la ricevuta non pulita dell'owner. Linux registra anche i cgroup configurati; macOS registra il dominio launchd, la sessione di avvio nativa, i discendenti osservati e i rispettivi gruppi di processi mantenuti. Il comando scrive solo record privati del piano e del sigillo; non apre SQLite, non arresta servizi né invia segnali alle applicazioni. I piani modificati o legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge <absolute-plan>` richiede che le vecchie identità dell'owner siano terminate, entrambi i servizi configurati siano arrestati, i gruppi di appartenenza osservati siano vuoti, ogni ciclo di vita registrato sia terminato e i socket di esecuzione siano assenti dal kernel. Osservazioni sconosciute o incomplete, oppure modifiche a configurazione, journal, sessione di avvio o piano, fanno rifiutare il ripristino. Può essere rimosso solo un socket dell'owner comprovatamente obsoleto. La ricevuta originale non pulita viene archiviata; non viene mai alterata per attestare un arresto pulito.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e i gruppi di processi mantenuti. Gli utenti ordinari di launchd non dispongono di un contenimento equivalente ai cgroup: un processo già scollegato e riassegnato a un altro genitore, mai registrato in quella coorte, non può essere individuato in modo affidabile. Includere i discendenti registrati in modo indipendente e verificare il drain; non trattare una ricerca per nome di processo con esito vuoto come prova. Le osservazioni native di `ps`, `launchctl`, `sysctl` e `lsof` devono tutte avere successo.

Il boot fence su macOS utilizza `kern.bootsessionuuid`, condiviso con l'ispezione del ciclo di vita dei processi. Il testo storico di `kern.boottime` può subire variazioni mentre lo stesso kernel continua a girare; un timestamp modificato non dimostra mai un riavvio. Una ricevuta legacy sporca necessita di riconciliazione esplicita anche quando il suo testo differisce. Un nuovo piano vincola l'UUID corrente preservando la ricevuta originale completa e il relativo hash. I vecchi piani basati sul testo del tempo di avvio devono essere preparati nuovamente. Le ricevute legacy autenticamente pulite restano idonee per il normale avvio. Le identità dei log-writer legacy o malformate rimangono non confermate finché il rispettivo PID è attivo; la diagnostica spiega l'incertezza e il ripristino procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un lock del kernel prima di avviare le applicazioni. Linux utilizza `flock`; macOS utilizza la propria `lockf` nativa. Node mantiene il descrittore di file bloccato dopo l'uscita dell'helper; la terminazione del processo lo rilascia senza eliminare un file di lock né fidarsi di un PID obsoleto. Un record durevole di consumo impedisce inoltre la riesecuzione quando la pubblicazione finale della conferma fallisce. Questi record privati proteggono da race condition accidentali e ripristini interrotti; non costituiscono attestazioni contro un altro processo con lo stesso UID del filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime precedente privo di questo contratto di ripristino può essere ripristinato solo dopo che un sostituto ha completato un arresto autenticamente pulito. Non promettere un rollback incondizionato al vecchio binario dopo un altro arresto anomalo dell'owner. L'adozione automatica dei processi orfani non è implementata.

Vedere [requisiti, prima transizione e ripristino](./backend-handoff.md).

## Aggiornamenti locali del runtime {#local-runtime-updates}

`omnitron runtime` gestisce la verifica degli artefatti nativi. `omnitron runtime update`
gestisce una transizione revisionata della supervisione locale, della Console e degli stack registrati.

| Comando | Risultato |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica i file sigillati, i collegamenti, i bit di eseguibilità e la compatibilità con l'host senza eseguire il candidato |
| `omnitron runtime update prepare <runtime>` | Installa il candidato verificato e registra l'installazione corrente, le selezioni degli stack, l'infrastruttura e il piano di ripristino |
| `omnitron runtime update apply <digest>` | Ricontrolla e applica una sola volta quell'esatto piano SHA-256 |
| `omnitron runtime update status [digest]` | Legge la ricevuta durevole offline. Fornendo un digest controlla anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato in servizio completamente osservato senza arrestare, avviare o rieseguire un'operazione |
| `omnitron runtime update recover <digest>` | Rilascia l'ammissione interrotta prima dell'arresto oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Visualizza in anteprima o riprende le applicazioni rinviate dopo un aggiornamento del runtime rispetto al digest del piano registrato |
| `omnitron runtime update reserve` | Prealloca il container Console candidato senza arrestare i servizi in esecuzione |
| `omnitron runtime update discard` | Rilascia una prenotazione inutilizzata del container Console registrata da questa istanza |

Imposta `OMNITRON_UPDATE_PROGRESS=1` per emettere eventi di avanzamento delimitati da newline su
stderr durante `omnitron --json runtime update`. Per un ambito di sviluppo invariato
in un checkout pulito di Omnitron, `pnpm exec xec update local-auto --status`
ispeziona la ricevuta corrente e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mostra in anteprima o applica il commit qualificato successivo tramite `local-sync` (riutilizzando il
runtime installato verificato e il piano preparato corrispondente di un precedente
`--dry-run` quando nulla è cambiato). Imposta `OMNITRON_DEV_BUILD_ENV` per includere nella allowlist
ulteriori variabili d'ambiente del compilatore nelle build locali riutilizzabili.

Per verificare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
Gli agenti possono usare `omnitron --json runtime update status --journal`
per leggere la ricevuta anche mentre il demone è inattivo o il candidato non è disponibile.
`receipt.phaseEnteredAt` registra il primo istante in cui l'updater è entrato in ciascuna fase.
Per ottenere un percorso eseguibile verificato, esegui `omnitron --json runtime update status <digest>`.

Esegui Xec da un checkout pulito di Omnitron per preparare l'aggiornamento.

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
verificato per lo stesso commit e lo stesso produttore Node nativo; un checkout modificato richiede
una nuova preparazione. Nel checkout di sviluppo, individua inoltre la build
di release locale completata per quell'esatto commit, piattaforma, architettura e versione di Node.
I byte vengono verificati localmente prima dell'uso, senza un'altra build, copia di archivio o
richiesta CI. Un artefatto selezionato non valido fallisce la verifica anziché eseguire
silenziosamente il fallback su una build diversa. La preparazione non attiva il runtime.

**Da Omnitron 0.4.13:** la preparazione dell'host conserva la prova del filesystem
locale al processo del proprio target verificato. Il riutilizzo controlla l'identità, i permessi,
la proprietà e l'ora di modifica di ogni voce senza rileggere gli stessi contenuti. Un file,
collegamento o manifest modificato invalida tale prova; il ripristino dei vecchi byte non può riattivarla.
Un nuovo processo o una copia distinta verifica in modo indipendente. Un percorso serializzato e
uno SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia insieme fino a quattro pacchetti indipendenti. L'installazione esegue il flush
di fino a 16 file regolari insieme, quindi delle directory dopo i rispettivi discendenti. Ciascuna
fase attende il completamento del proprio I/O ammesso prima di restituire un errore, e l'installazione
pubblica solo dopo che verifica e durabilità hanno avuto successo. Questi limiti riducono il
lavoro seriale senza modificare l'ammissione del backup, dello stato attivo o del rollback.

Nelle build del repository Omnitron che contengono `1ffcb13c`, `local-stage` restituisce la
ricevuta di installazione non appena il runtime sigillato viene installato. `local-sync`
restituisce il piano preparato per la revisione. Un processo separato recupera la directory
di build temporanea. Mantieni lo stesso `OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per vedere ciascun
workspace registrato, il relativo ultimo tentativo di rimozione ed eventuali errori, oppure
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
per ispezionare e ritirare i runtime installati non referenziati in
`$OMNITRON_HOME/runtime/releases/` (proteggendo le 5 versioni più recenti, gli alberi
toccati di recente e i riferimenti attivi/di rollback/Docker). Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. I commit locali puliti riutilizzano un
albero `node_modules` congelato verificato sotto `.runtime-build.lock`, e i controlli dello spazio
di build rilevano automaticamente i volumi di supporto delle immagini disco macOS (aumenta la soglia minima di
capacità di 1/64, limitata tra 1 e 8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).
I sottocomandi di supporto di Xec per l'aggiornamento includono anche `xec update revalidate`,
`xec update reattest`, `xec update deploy` (che supporta sia systemd su Linux sia
le policy user-manager `kind: 'user'`), `xec update host-auto`,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`
(ritira una voce obsoleta `pending: 'prepare'` del journal dopo un'installazione diretta
accettata; mai una `apply` incerta), `xec update fetch <commit> ... --baseline-catalog <file>`
(separa i download degli archivi dai lock in lettura) e `xec host-operator <commit> ... --user-pair`
(registra un archivio user-manager verificato in `$OMNITRON_HOME/user-pair-operators/<review>`).
Il worker controlla l'identità della
directory e il lock di build prima della rimozione. Il runtime installato e la ricevuta
dell'aggiornamento rimangono disponibili per tutta la durata della pulizia.

La preparazione è in sola lettura rispetto al lavoro in esecuzione. Il suo piano indica gli esatti
tentativi di backup di proprietà locale che l'applicazione dell'aggiornamento può annullare. I ripristini,
gli esiti sconosciuti e le operazioni senza proprietà locale confermata bloccano comunque
l'ammissione; non vengono mai trattati come annullamenti riusciti.

Lo stato di salute preparato dell'applicazione rimane la soglia minima di accettazione fino alla
verifica finale. Durante `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o delle modifiche
ai processi; il piano revisionato non viene sostituito con una baseline più debole. Il solo miglioramento
preserva il digest. Altre modifiche, incluse la generazione dell'applicazione,
la configurazione, i ruoli e l'infrastruttura, richiedono comunque i controlli esistenti.
Le anteprime dell'infrastruttura a cold-start validano le generazioni del gateway mantenute nei checkout dei progetti
e etichettano i rifiuti con codici `issue` tipizzati
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), così che un servizio peer non sano o non verificato
venga segnalato distintamente dal gateway stesso.
Ciò non rende una rotazione dei worker compatibile con un piano precedente. Vedi
[limiti di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot privato di riavvio conserva il proprio digest completo di integrità. Il confronto del suo
intento di riavvio esclude solo i timestamp `loadedAt` dei progetti, così ricaricare definizioni
identiche non invalida un piano. Configurazione, ordine di avvio, ambiente,
selezioni di release e identità di proprietario/inventario rimangono vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, watch dei sorgenti, definizioni
di avvio mantenute, Console e container nativi entro un'unica scadenza di 15 minuti.
Un'osservazione di avvio o prontezza esplicitamente in sospeso può stabilizzarsi entro tale
budget. Un intento modificato o una proprietà esterna causano un rifiuto immediato. Una lettura persa o
un'osservazione scaduta registra `recovery-required` senza ritirare automaticamente un
candidato potenzialmente sano. Ispeziona la ricevuta e riconcilia lo stato completo
in servizio, oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` segnala il budget scaduto in `details.timeoutMs`.
Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation`
identifica la fase, il motivo e l'eventuale PID segnalato. Lo stesso motivo appare in
`receipt.error` quando ispezioni l'aggiornamento offline. Un'osservazione `console`
può identificare una pubblicazione Console in sospeso. Un'osservazione `applications` può
indicare l'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest revisionato registra innanzitutto `draining`. Nelle build che contengono
`d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx
mentre la Console corrente e le applicazioni sono in servizio. Il suo ID nativo, la porta,
la configurazione e la build montata devono corrispondere al piano. La ricevuta registra quando
l'allocazione è iniziata e terminata in `consoleAllocation.target`. Una volta che la vecchia
Console rilascia il proprio indirizzo, il controller avvia quello stesso container e legge
il suo build stamp tramite HTTP. Una risposta Docker persa viene riconciliata rispetto all'ID registrato.

Su un'istanza macOS che esegue `d52ccdde`, launchd può terminare l'arresto del servizio
mentre il suo container nginx originale detiene ancora il nome e la porta della Console. In
tal caso l'aggiornamento segnala `The canonical Console belongs to another
allocation` e trattiene l'avvio delle applicazioni. Lo stesso errore può bloccare il ripristino
su questa build. Ispeziona l'ID originale in `plan.consolePublication.containerId`,
la ricevuta di allocazione e la build servita tramite HTTP prima di pianificare il
ripristino assistito dall'operatore. Preserva il container esistente e la sua configurazione
finché non viene stabilita l'identità in servizio.

Il coordinatore compilato con `d1068168` verifica quale container detiene il
nome pubblico dopo lo spegnimento supervisionato. Rilascia il predecessore
revisionato tramite il suo ID Docker completo prima di avviare il controller
selezionato. Se Docker perde la risposta, il ripristino osserva tale ID usando
la stessa ricevuta di ritiro. Un container diverso associato al nome pubblico
blocca l'operazione. Una nuova verifica di un'allocazione pronta preserva
l'istante in cui è diventata pronta per la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i
tentativi incompiuti elencati nel piano. Un tentativo già terminato viene
osservato senza rieseguirlo. Il controller richiede quindi un certificato di
ripristino recente e un intento di riavvio invariato prima di arrestare
qualsiasi processo. Un nuovo tentativo di backup o una revisione attiva
modificata richiede una nuova revisione. Il controller attivo pubblicizza
`runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la
stessa ricevuta di aggiornamento nativa prima di ripristinare le pianificazioni
e ammettere gli effetti dei backup. Le pianificazioni salvate riprendono dopo la
persistenza dello stato `accepted`, `rolled-back` o `aborted`, anche se la
risposta della CLI è andata persa. Mentre è trattenuta, un singolo osservatore
con ambito dedicato ricontrolla la ricevuta dopo un secondo. Non cancella mai
claim di backup sconosciuti né riscrive le pianificazioni dell'operatore.
`omnitron backup schedules` segnala la pausa; il suo campo JSON `admission`
include il digest/fase dell'aggiornamento oppure un motivo `unconfirmed` se le
prove risultano mancanti o non valide.

Se l'ammissione fallisce prima dello spegnimento, l'aggiornamento rilascia la
propria pausa e registra `aborted`; le applicazioni continuano senza un riavvio
di rollback. La perdita della conferma di rilascio lascia `draining` nella
ricevuta. Il ripristino di quella fase rilascia soltanto l'ammissione dello
stesso piano, senza arrestare o ripristinare le applicazioni.
`omnitron backend status` continua a segnalare tutte le attività e i blocchi di
ripristino.

Anche il backend di rollback deve supportare l'avvio revisionato dello stack, a
meno che ogni stack non disponga già esattamente della revisione salvata per la
preservazione dell'infrastruttura. L'installazione di un nuovo candidato non
aggiunge questa capacità al runtime precedente. Per un'installazione più datata,
verifica prima una transizione solo backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Dopo che tale transizione è stata revisionata e attivata, prepara nuovamente
`local-sync`. Il passaggio solo backend preserva il proprietario e le
applicazioni; il piano locale successivo ne copre il riavvio e mantiene il
backend aggiornato per il rollback del proprietario. Consulta
[handoff del backend](./backend-handoff.md) per il relativo ambito e contratto di
ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact`,
`inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`,
`runtimeArtifactDigest` o `runtimeDigestRecord` da
`@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` restituisce
un controllo `assertUnchanged()` per uno snapshot del filesystem verificato
(`RuntimeArtifact`). Uno snapshot modificato invalida la prova; non costituisce
un'autorizzazione durevole all'esecuzione o all'attivazione.

## Tracciare un deployment {#trace-a-deployment}

Apri **Projects → Deployments** e seleziona lo stack di destinazione. Abbina l'ID della release e il destinatario all'operazione che stai seguendo. Un trasferimento completato conferma solo la consegna. Verifica l'avvio e lo stato di salute di ciascuna generazione prima di chiudere la finestra.

| Fase | Comando e riscontri |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione di Pipeline per l'emittente scelto e i commit bloccati di progetto e framework. Esamina il file di output prima di salvare. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori di ambiente. Mantieni privato l'output. Usa `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia arrestata di PostgreSQL e MinIO sui nodi registrati. |
| Prova di una migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Poi `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registro delle app revisionato su quella copia privata. |
| Test del ritorno dopo scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione vincolata alla release di ritorno, al commit della sonda e al nodo QA. Il relativo passaggio QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input bloccati. |
| Verifica dell'ammissione | `omnitron stack check-release <project> <stack> <release>` segnala se la destinazione accetta questa release. Esamina i relativi blocchi prima di arrestare qualsiasi componente. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Per prima cosa ispeziona l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. Una risposta mancante da sola non può indicarti se il destinatario abbia già agito.

- Per una release selezionata, **conferma le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Fornisci `--release`, il digest `--manifest` e `--node-id` originali. Questo controlla le applicazioni in esecuzione senza avviarne un'altra copia.
- Per un arresto completo, **conferma l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Abbina `--operation`, `--source-node` e `--source-host` all'arresto revisionato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate dopo il fallimento di un prerequisito. Verifica l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per una fase passiva interrotta, usa `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il comando corrispondente per l'amministratore Linux è `omnitron service inspect-stage-fence`. Conserva l'osservazione e verifica le prove dell'host e del riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o la sua controparte locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un installer terminato e il relativo lease. Ritira solo il lease revisionato sull'istanza registrata. Il passaggio interno `omnitron fleet retain-bundles` appartiene al flusso di lavoro gestito. Conserva la relativa ricevuta insieme all'esecuzione.

## Ciclo di vita del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il daemon in background. Rileva automaticamente
`omnitron.config.ts` nella directory di lavoro corrente o in qualsiasi
directory superiore.

| Opzione                      | Effetto                                               |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Percorso esplicito a `omnitron.config.ts`             |
| `-p, --project <name>`       | Nome iniziale del progetto (predefinito: rilevamento automatico dalla CWD) |
| `-f, --foreground`           | Esegue il daemon collegato al terminale o al supervisore |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker      |
| `--no-watch`                 | Disabilita il file watching sull'intero daemon        |
| `--master`                   | Prima esecuzione: configura come master in un cluster |
| `--slave [host:port]`        | Prima esecuzione: configura come slave; indirizzo master opzionale |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico dell'interfaccia Console |

L'avvio in foreground restituisce il controllo al ciclo di vita del daemon, non al gestore di uscita della CLI. Il processo continua a servire le chiamate RPC dopo l'inizializzazione; Titan ne gestisce lo spegnimento. Se il daemon è già in esecuzione, un altro `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il daemon: arresta in modo controllato ogni progetto gestito, stack e
container infrastrutturale di proprietà di questa installazione standalone. Supporta il flag globale
`--json` ed esce con un codice diverso da zero se lo spegnimento fallisce o il daemon non è raggiungibile.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti di build, la capacità configurata del builder, i job
attivi e in coda e il supporto per la pubblicazione su shared-store. Supporta `--json` per CI o
gate di pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Elenca i job di build del controller, facoltativamente limitati a un `[project]` registrato.
Supporta `--json` per client agent o CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Legge un singolo job di build tramite ID, inclusi i suoi gate, l'avanzamento e l'ultimo errore.
Passa `--follow` per osservare le transizioni di fase fino al completamento del job; supporta
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annulla un job di build in coda o in esecuzione tramite ID senza interferire con gli slot occupati da
altri progetti. Supporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Legge la decisione di ammissione al deployment per uno stack locale o remoto usando lo
stesso metodo in sola lettura della finestra di deployment della Console. Supporta `--json` ed
esce con un codice diverso da zero in caso di rifiuto.

| Opzione | Effetto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: riesamina un riavvio delle applicazioni sullo stesso owner e sui container mantenuti |
| `--add-application <name>` | Con `--infrastructure preserve`, riesamina l'aggiunta di un'applicazione indipendente (senza dipendenze di avvio né migrazioni) su un destinatario che supporta `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Con `--infrastructure preserve`, riesamina il rientro da un'espansione a singola applicazione (passa l'esito risultante a `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ricontrolla un'esatta sorgente di sostituzione preparata |
| `--recovery-release <id>` | Riesamina una release di rientro qualificata per la scrittura sullo schema migrato |
| `--recovery-run <uuid>` | ID dell'esecuzione di qualificazione nativa per la release di ripristino |
| `--recovery-probe <commit>` | Commit Git completo del probe di ripristino applicativo qualificato |
| `--first-write` | Ispeziona le applicazioni supervisionate e l'ammissione alla prima scrittura per una migrazione additiva |
| `--verify-run <uuid>` | Rilegge una copia fisica chiusa nativa durante l'ispezione della prima scrittura |

### `omnitron ping` {#omnitron-ping}

Verifica se il daemon risponde sul proprio socket. Il codice di uscita `0` indica che è raggiungibile;
un codice diverso da zero indica che il daemon è fermo o irraggiungibile. Supporta `--json`.

### `omnitron kill` {#omnitron-kill}

Termina forzatamente il processo daemon locale quando `omnitron down` non risponde. Non
esegue il draining controllato delle applicazioni; ispeziona successivamente i processi in esecuzione e le ricevute
dell'owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra i processi della piattaforma nel sistema operativo. In modalità resident,
l'owner mantiene le applicazioni in esecuzione mentre il guardian indipendente supervisiona
il backend. In modalità coupled, il daemon possiede anche i processi delle applicazioni, quindi un suo
guasto può interromperli. La supervisione del sistema operativo e la supervisione delle applicazioni hanno
responsabilità separate.

| Comando | Effetto |
| ------- | ------- |
| `omnitron service install` | Registra la supervisione del sistema operativo; la modalità resident richiede che backend e owner siano fermi |
| `omnitron service install --prepare` | Prepara le definizioni di servizio indipendenti di owner e backend senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione installata dell'owner separatamente rispetto al guardian/backend selezionato |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e conserva il predecessore. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. Installazione e avvio richiedono la revisione esatta. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Legge entrambe le anteprime di runtime conservate sotto l'identità di servizio Linux dedicata. |
| `omnitron service system-transition <operation>` | Supervisiona una transizione verificata della coppia systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` accetta anche lo SHA-256 di un precedente `prepared.json` quando si sostituisce un operatore diretto incompatibile rifiutato. |
| `omnitron service user-operator <operation> --review <digest>` | Riceve o ispeziona un operatore user-manager Linux qualificato e inattivo (`inbox`, `place`, `inspect`) sotto il lease Fleet attivo. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara una proposta user-manager Linux sotto il lease Fleet attivo senza emettere alcuna mutazione. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Associa un operatore verificato e un piano utente Fleet sull'host registrato (o ispeziona l'approvazione conservata). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Esegue una volta (`execute`) o osserva (`observe`) l'esatto comando user-manager approvato sotto il lease Fleet attivo (il worker nascosto `omnitron service user-pair-maintenance --selector <hex>` gestisce i blocchi del gateway verificati). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Ispeziona o ripristina una barriera di staging passiva legacy durante una transizione di consegna del sistema Linux |
| `omnitron service recover-installation` | Ispeziona o ripristina un'installazione di servizio del sistema operativo interrotta |
| `omnitron service uninstall` | Arresta il daemon supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta eseguendo la supervisione e cosa segnala |

Per impostazione predefinita, la preparazione assegna entrambi i ruoli al runtime sigillato selezionato. `--owner-runtime`
seleziona un altro owner già installato e verificato tramite il suo SHA-256 completo. Il suo eseguibile nativo
e le capacità dichiarate devono soddisfare i requisiti del backend selezionato. Esegui l'installazione
con lo stesso hash dell'owner, l'hash del backend selezionato e lo scope del servizio dopo lo spegnimento
esaminato. Ripeti `service install --prepare` a servizi fermi per riesaminare diversi
ruoli installati. Il piano salvato deve continuare ad appartenere alla stessa istanza, directory di
esecuzione, scope e servizi nativi; il suo ambiente privato convalidato viene preservato
esattamente, inclusi i segreti assenti dalla shell corrente. Record salvati non validi
rifiutano la preparazione. L'installazione mantiene una corrispondenza rigorosa dei ruoli sotto il lock
operativo del runtime e richiede processi arrestati e servizi nativi quiescenti; la sola
assenza del PID non è sufficiente. Non arresta i servizi, non sceglie un fallback né
aggiorna automaticamente le capacità di un vecchio owner. Gli aggiornamenti del solo backend usano `backend upgrade` e mantengono
l'owner corrente.

| Piattaforma | Scope (`--scope user\|system`) | Cosa viene scritto |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (predefinito per master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |
| Linux | `system` (predefinito per slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono il loro
significato originario. Un `omnitron down` controllato esce con codice 0 e rimane fermo; un
crash o un `SIGKILL` termina in modo anomalo e viene riavviato
(`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure`
su systemd). L'installazione del servizio non ti toglie la possibilità di usare `down`.

In modalità coupled, il supervisore esegue lo stesso `daemon-entry.js` di cui `omnitron up`
esegue il fork — un unico percorso di codice del daemon con due launcher — e questo entry
point mantiene una guardia sul PID a istanza singola, così i due non possono mai
effettuare il bind contemporaneamente.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente aggiorna i suoi contesti esbuild esistenti prima del lancio. Un'installazione di pacchetti riparata viene risolta nuovamente anche quando i file sorgente dell'applicazione non sono cambiati. CLI e RPC segnalano il successo solo per le applicazioni confermate online; ispeziona un avvio fallito o in corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm del workspace consumer e il lockfile di distribuzione |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e ne osserva le modifiche; `--stack <name>` abilita l'aggiornamento delle applicazioni locali osservate; `--reuse-only <digest>` riutilizza una build verificata senza ricostruire |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia un working tree locale arrestato sull'infrastruttura revisionata e continua l'osservazione. Aggiungi `--no-watch` per una singola esecuzione. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica gli import e mostra la sorgente attiva. Per uno stack, confronta i suoi output SDK e le generazioni correnti dell'owner con le ricevute di aggiornamento registrate. `--explain` esegue una diagnostica offline dei metadati del registro locale, della revisione/albero del checkout, del lockfile/input, delle versioni SDK risolte e di `previous.identity` (`device-changed-without-uuid`; le nuove ricevute macOS associano UUID del volume APFS + inode) senza contattare l'owner (`admission: "not-checked"`). Supporta l'opzione globale `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Conferma un nuovo avvio `preserve` (o una modifica limitata ai `staticCheckoutFiles` dichiarati) su un SDK del registro accettato e invariato, senza toccare altri stack. Accetta ID di commit consumer completi in minuscolo SHA-1 (40 esadecimali) o SHA-256 (64 esadecimali) corrispondenti al formato oggetto del repository. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la prossima selezione di sviluppo richiede uno snapshot di ripristino. Ometti `--check` per conservarlo mentre i consumer stanno servendo. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un avvio SDK registrato confrontandolo con l'owner. Ometti `--check` per confermare un avvio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer arrestati, esamina i file correnti. `--review <digest>` accetta lo stato revisionato e mantiene nella cronologia il precedente tentativo incerto. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Ripristina o prepara una transizione SDK congelata dal registro e revisionata con artefatti di rollback espliciti (verificando gli ID oggetto consumer completi SHA-1/SHA-256; alla prima transizione senza una ricevuta SDK precedente, può conservare esattamente una patch `@omnitron-dev/prism` committata per il rollback in `plan.before.rollbackPatch`; imposta `OMNITRON_SDK_INSPECTION_PNPM` a un binario pnpm assoluto quando si ispeziona un progetto locale peer che fissa una versione diversa di pnpm) |
| `omnitron sdk vendored` | Ripristina gli archivi SDK committati e ne verifica l'integrità del lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte SDK conservati e i binding delle dipendenze senza ricostruire né installare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è locale alla macchina.
Il watcher viene eseguito in primo piano dentro `sdk dev`; il salvataggio della selezione non crea un watcher in background. Mantieni il comando in esecuzione oppure riavvialo dopo l'uscita.

`recover` richiede una transizione conservata con proprietà dei file verificata e applicazioni sorgente arrestate. Con `--stack`, verifica anche lo stack locale specificato. Rifiuta di sovrascrivere modifiche non correlate o output la cui proprietà non è stata registrata prima di una build o installazione interrotta. Il ripristino recupera byte e binding; non riavvia le applicazioni né certifica la loro prontezza. Ispeziona `sdk status` e lo stato revisionato dello stack prima di riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli input di build Turbo correnti, il producer nativo Node e i digest degli output. Segnala una build aggiornata solo quando corrispondono al checkpoint di build salvato. Sorgenti o dipendenze modificate, una build incompleta o un checkpoint precedente richiedono `sdk dev` per ricostruire; l'ispezione non installa, non compila e non riavvia mai le applicazioni.

Per uno stack che esegue un'installazione SDK del registro confermata, `sdk status --stack` verifica anche le nuove generazioni di applicazioni prodotte da una catena di aggiornamenti runtime `local-sync` accettati (utilizzando la baseline di sola lettura `registrySdk` allegata da `runtime update prepare` quando un `registeredPath` collegato si risolve nella sua `root` fisica e le generazioni in servizio, l'ID dell'owner, lo stop ID conservato e l'inventario corrispondono tra prepare, admit, restore e accept). `registrySdk` costituisce un'evidenza di baseline esclusivamente per `sdk status --stack` — non modifica mai le ricevute di installazione né autorizza la selezione, il ripristino, la riconciliazione o la migrazione dell'SDK, e non può essere emesso da un piano interrotto, un rollback, un semplice stop/start, `preservationRenewal` o un checkout modificato. Durante la conservazione dell'SDK, le righe di avanzamento riportano i file regolari completati, i collegamenti simbolici e i MiB logici al massimo una volta ogni 2 secondi (e una volta in fase di `verify`).

L'osservazione dell'SDK utilizza Xec Loader per il monitoraggio del filesystem. A partire da Omnitron 0.4.9, le directory osservate e i file condivisi seguono il grafo dei task Turbo; gli input Turbo determinano se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi i generatori e la configurazione condivisa. Radici di osservazione non supportate o illimitate producono un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono accorpate e le modifiche effettuate durante una build vengono elaborate successivamente. Gli output generati e le dipendenze installate non innescano un ciclo di ricostruzione. L'annullamento chiude i watcher e attende il completamento della build attiva.
Consulta [sviluppo SDK locale e distribuzioni da registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un repository con molti stack denominati. Registra il repository una sola volta; le configurazioni nelle sottodirectory contribuiscono stack a quell'owner. Consulta [progetti e stack](./projects.md) per la composizione e il consolidamento sicuro.

| Comando | Effetto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione possedute |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; l'opzione `--registration` conserva un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto opzionale, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta l'opzione globale `--json` |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Rimuove la registrazione (non elimina i file) |
| `omnitron project scan` | Scansiona i bootstrap delle app e segnala i relativi requisiti infrastrutturali |

Alias: `omnitron proj` funziona allo stesso modo di `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente con nome all'interno di un progetto (valori tipici:
`dev`, `staging`, `prod`). Gli stack delimitano i deployment e l'infrastruttura
a un sottoinsieme delle applicazioni del progetto.

| Comando | Effetto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack di tutti i progetti (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgola o `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stato per singola applicazione all'interno dello stack (e attesa opzionale per la conferma del deployment remoto) |
| `omnitron stack progress <project> [stack]` | Ultima osservazione di trasferimento remoto per stack, nodo e applicazione, inclusi l'ID dell'operazione e l'eventuale ID della release |
| `omnitron stack diagnose <project> <stack>` | Verifiche dei prerequisiti in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Anteprima o conferma da parte dell'amministratore delle [osservazioni dei container preservati](#revalidate-local) (`--checkout-restart` fa da ponte rispetto a un backend locale precedente al ripristino del gateway checkout al riavvio). Lascia le applicazioni arrestate o in esecuzione nello stato in cui si trovano. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Anteprima o conferma da parte dell'amministratore di un [ricaricamento Lua del gateway locale](#reload-local-gateway) su uno stack working-tree locale in esecuzione con container preservati (`--revalidate` esegue la verifica dopo un riavvio di Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Esamina una modifica al gateway locale dopo un avvio a freddo senza avviare le applicazioni.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Recupera una release mancante dallo store configurato, verifica l'ammissione sul target e prepara gli archivi su uno stack locale o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Avvia lo stack. Una release esplicita diventa la selezione locale persistente e viene riutilizzata dagli avvii successivi. Con `--infrastructure preserve`, `--add-application` / `--return-expansion` applicano o annullano l'espansione di una singola applicazione. |
| `omnitron stack start <project> <stack> --working-tree` | Avvia uno stack locale arrestato dal relativo sorgente registrato e cancella la selezione della release. Gli stack solo-release rifiutano questa opzione. |
| `omnitron stack resume <project> <stack>` | Riprende la release mantenuta sui nodi in un arresto confermato del cluster. I risultati parziali o non confermati terminano con un codice di uscita diverso da zero. Ispeziona ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. Il comportamento predefinito arresta applicazioni e container, mantenendo i volumi. Aggiungi `--keep-infrastructure` per arrestare le applicazioni preservando i container e la titolarità. Usa la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli di runtime (container, porte) |

Un arresto di manutenzione riservato alle sole applicazioni disabilita inoltre la ripresa
automatica delle applicazioni e preserva la release selezionata. Un riavvio del backend o
dell'owner non la riavvia; utilizza un `stack start` esplicito. Entrambe le modalità di arresto
condividono le stesse autorizzazioni, revisione, barriera di esecuzione e ricevute per nodo.
Un nodo remoto legacy che non riesce a confermare la conservazione blocca la preparazione
anziché ricevere un fallback distruttivo. Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container tornano integri ma la loro generazione osservata è cambiata,
un amministratore può esaminare le evidenze sul backend in esecuzione. Ciò richiede
uno stack locale registrato che detenga la propria infrastruttura, un'allocazione
mantenuta e un'approvazione di avvio con preservazione esistente.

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

Per confermare, passa il valore esatto di `data.digest` a
`omnitron stack revalidate sample dev --review <digest>`. Questo ispeziona
nuovamente i container. Un container sostitutivo oppure una modifica a owner,
configurazione o binding di ingresso blocca la conferma. Nessuno dei due passaggi
avvia applicazioni, effettua il provisioning di container, seleziona una release o
esegue migrazioni.

### Ricaricamento di un modulo Lua del gateway locale {#reload-local-gateway}

Su uno stack working-tree locale in esecuzione e gestito in modo indipendente,
dotato di un container gateway preservato, un amministratore può esaminare e
ricaricare un singolo file `lua/*.lua` esistente (permessi `0644`) modificato
tra due commit Git distinti di 40 caratteri senza arrestare le applicazioni né
sostituire il container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'anteprima legge entrambi i commit dagli oggetti Git locali, verifica che HEAD,
l'indice Git e i file montati attivi corrispondano a `--to`, convalida i quattro
mount del gateway in sola lettura (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) e restituisce `operation: "reload"` (oppure `"adopt"`
quando un ricaricamento precedentemente confermato attende solo la riconciliazione
del monitor) insieme a un `digest` SHA-256 di 64 caratteri. Conferma con
`--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Il ricaricamento testa la configurazione OpenResty, registra una ricevuta di
intento privata in `~/.omnitron/gateway-reloads/<container-id>/checkout.json`,
invia un segnale `HUP`, attende i worker sostitutivi sotto lo stesso processo
master e rinnova l'approvazione di avvio salvata solo quando `launch` è `renew`.
Se la conferma RPC viene persa durante l'operazione, la CLI termina con un
codice di uscita diverso da zero e `outcome: "unknown"` senza ritentare
automaticamente; ispeziona lo stack ed esegui nuovamente l'anteprima prima di
intraprendere altre azioni.

Per uno stack locale disabilitato, usa `--retained-stop <uuid>` con l'arresto `--keep-infrastructure` corrente completato (un arresto a freddo del gateway in assenza di un monitor dell'infrastruttura attivo imposta `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` e richiede una conferma indipendente dell'inventario oltre a un `--review <digest>` esplicito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` si escludono a vicenda e `--retained-stop` deve essere un UUID v4 in minuscolo. Controlla l'ID, l'ora di avvio e l'hash Lua di ogni container mantenuto. Mantieni gli stessi commit e lo stesso UUID di arresto quando aggiungi `--review <digest>`. L'anteprima e la conferma riportano `savedStart: null` e `launch: "separate-review-required"`. Le applicazioni rimangono arrestate. La ricevuta del gateway non autorizza un SDK, un backup o una migrazione del database.

### Riavvio con infrastruttura preservata {#restart-with-preserved-infrastructure}

Per una release mantenuta, ispeziona l'avvio con preservazione prima dell'esecuzione:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Dopo l'arresto esaminato, utilizza il digest restituito per quell'avvio esatto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

L'avvio con preservazione ricontrolla l'ammissione della release e le evidenze
dell'infrastruttura nativa. Salta il provisioning, la configurazione iniziale, le
migrazioni, il caricamento dei file statici e il provisioning dell'ambiente;
qualsiasi discrepanza rifiuta l'avvio. Una modifica al runtime o al percorso di
installazione può invalidare il digest precedente, richiedendo una nuova revisione.

`stack stop --keep-infrastructure` seleziona in modo persistente la policy di
preservazione. Un avvio semplice o un avvio automatico non possono sostituirla
silenziosamente con la riconciliazione. L'opzione esplicita
`--infrastructure reconcile` è un'operazione di provisioning, configurazione e
migrazione sottoposta a revisione separata. Consulta
[titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership)
per il confine delle responsabilità.

Prima di un primo avvio o dopo la modifica di un ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Lo stesso report viene mostrato in **Stacks → Diagnose** nella Console. Il formato
JSON include `checkedAt`, `durationMs`, `status`, `checks` strutturati e la
copertura esplicita `deferred`. Il codice di uscita `0` indica che le verifiche
dei prerequisiti sono state superate, eventualmente con creazioni/download
pianificati; `1` indica che sono stati rilevati fattori bloccanti; `2` indica che
le evidenze sono incomplete o che la richiesta è fallita. Una verifica dei
prerequisiti superata non certifica le migrazioni del database né l'avvio delle
applicazioni. Non viene eseguito alcun provisioning né alcuna migrazione.

Le verifiche locali su Docker includono la titolarità dichiarata dei container, le
modifiche alle specifiche, lo stato di salute, la disponibilità di immagini e
volumi con nome, i bind mount e i conflitti sulle porte dell'host. Le verifiche
sugli host target remoti rimangono esplicitamente incomplete; `infra inspect` e
`node check` forniscono evidenze complementari. La configurazione del progetto
corrisponde alla configurazione caricata dal demone; ricaricala dopo aver
modificato i file di configurazione del progetto.

### Spostamento di uno stack arrestato su un nodo esaminato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce le dichiarazioni di deployment portabili sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione pubblica dell'host e i digest delle unità per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni host esaminate utilizzando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i subindirizzi Monero mainnet emessi rispetto a un wallet utilizzando impronte con salt lette dallo standard input. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Esamina la release e il destinatario di uno stack arrestato. Passando il digest restituito a `--review` si registra tale collocazione (la conferma avvia con `stack confirm-start --journal-run <ids...>`). |

Una decisione di collocazione identifica la destinazione. Verifica lo stato di salute del runtime e i dati dell'applicazione dopo il lancio. [Ciclo di vita della release](./releases.md)

## Ciclo di vita delle app {#app-lifecycle}

`omnitron watch` controlla l'osservazione dei sorgenti per una singola applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione (stampando `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` per sospenderla mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per le modifiche future.

Questi comandi accettano un argomento `[app]`. Senza alcuna app specificata,
operano su **tutte** le app gestite.

`start`, `stop` e `restart` emettono solo output testuale e rifiutano `--json` e
`OMNITRON_OUTPUT=json` prima di avviare qualsiasi azione. Usa `omnitron list --json`
per un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------- |
| `omnitron start [app]` | Avvia un'app specificata tramite il daemon in esecuzione. Un avvio esteso all'intera flotta può anche avviare un daemon fermo. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica in sequenza i processi figli supervisionati per un'applicazione bootstrap specificata, interrompendosi al primo errore di un figlio, cambio di identità o timeout di health di 30 secondi. Le applicazioni classiche vengono riavviate. L'attuale comando cumulativo invoca un riavvio completo. |

Usa un nome completo dell'applicazione, ad esempio `omnitron start project/test/api` o `omnitron stop project/test/api`, per limitare la richiesta a un singolo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di avvio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede che l'operatore selezioni il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal rispettivo progetto e stack corrispondenti. Se un avvio mirato non riesce a raggiungere il daemon, termina con un errore. L'avvio del daemon con `omnitron up` può anche avviare gli stack configurati. Usa `omnitron stop all` per rivolgerti a tutte le applicazioni gestite. Queste operazioni richiedono un daemon reattivo. Conferma sempre lo stato osservato dell'applicazione con `omnitron list --json` dopo un messaggio di daemon non disponibile o una connessione interrotta, invece di riprovare alla cieca. Usa `omnitron down` per un arresto esplicito del daemon.

Un comando `stop` mirato controlla il gruppo di processi corrente; **non** rende
persistente l'esclusione di un'applicazione in uno stack abilitato. Un successivo avvio dello stack o un ripristino al boot
può avviare nuovamente tale applicazione. Non interpretare una ricevuta di arresto riuscita come una
garanzia che una porta o un'identità di carico di lavoro resti disponibile per una sostituzione.
`stack stop` registra un'intenzione durevole per l'**intero stack**; non sostituisce
l'esclusione di una singola applicazione mentre le altre dello stesso stack rimangono attive. Il
[contratto di scoped owner](./backend-handoff.md#owner-compatibility) fornisce la
barriera di livello inferiore, ma il ciclo di vita pubblico per singola applicazione non espone ancora
tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------- |
| `omnitron list` (alias `ls`) | Una riga per app, poi una per ogni processo della topologia |
| `omnitron status` | Panoramica dell'intero daemon (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione risolta dell'ecosistema |
| `omnitron init [--force]` | Scrive uno starter nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma o l'opzione esplicita `--force`. |
| `omnitron init --existing --check` | Mostra un'anteprima delle dichiarazioni di framework e della configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota di applicazione e stack per la registrazione. |

L'annullamento del prompt di sovrascrittura con Ctrl+C preserva la configurazione esistente e termina con stato `130`. La sostituzione non interattiva richiede `--force`. A partire da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano capacità indipendenti per un nuovo [starter di progetto](./projects.md#choose-a-project). Per i workspace esistenti, segui la [procedura guidata di registrazione](./projects.md#bring-an-existing-project).

**Lettura delle righe figlie di `omnitron list`.** Ogni riga indentata rappresenta
una voce della topologia di processo dell'app, e due delle sue colonne esprimono
qualcosa che un singolo numero non può dire.

Una voce pool — ovvero una voce che dichiara `instances > 1` — esegue diversi
processi e la riga stampa uno dei loro PID, quindi stampa anche
il conteggio dei worker attivi: `transform (worker) ×2`. Quando tale conteggio
si discosta da quanto dichiarato dalla topologia, viene mostrato come `×1/2` in
giallo; `doctor` segnala la stessa discrepanza come anomalia.

`RST` mostra `-`, non `0`, quando nulla tiene traccia dei riavvii di quella riga.
Il supervisor mantiene un conteggio dei riavvii per ciascun figlio, e un pool non è un
figlio del supervisor, quindi per una riga pool la risposta corretta è che non viene
tracciato. `0` farebbe sembrare identici "mai riavviato" e "non conteggiato".

`UPTIME` è l'uptime del processo il cui PID è stampato nella riga —
non quello dell'app. Un figlio riavviato un'ora fa sotto un'app
attiva da una settimana mostra un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector delimitati di Console **System**. Un nodo specificato viene interrogato attraverso la mesh autenticata. Il JSON include il target, i tempi di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per eventuali errori dei singoli collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio host troppo avanti. Il JSON contiene comunque tutte le misurazioni riuscite.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, tutte le applicazioni segnalate online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout di trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia di deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi indipendenti di owner e guardian del backend. Consulta [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per preparazione, ripristino da crash, ambito di sistema e confini in caso di guasto dell'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Mostra la coda dei log. Ometti `[app]` per leggere il log del daemon stesso.

| Opzione | Effetto |
| ------- | ------- |
| `-f, --follow` | Trasmetti in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Una severità minima per `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
| `-g, --grep <pattern>` | Filtra tramite regex sul messaggio |
| `--file` | Legge dai file di log (fallback automatico quando il daemon è offline) |
| `--status` | Mostra lo stato dell'acquisizione locale, della coda durevole e del commit su database |
| `--node <name-or-id>` | Legge i record replicati da un nodo remoto registrato; non ricorre mai ai file locali |

Usa l'handle completo dell'applicazione per la diagnostica in produzione:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` risolve un nome di nodo o un prefisso univoco di ID tramite il registro e utilizza
lo stesso contratto `OmnitronLogs.streamLogs` della Console. `--node` e `--file`
sono reciprocamente esclusivi. Ometti `--node` per la macchina locale. L'output JSON registra
la sorgente e il nodo; un risultato vuoto non dimostra che non sia avvenuta alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard interattiva da terminale che mostra in tempo reale lo stato per processo, CPU, memoria RSS
e conteggio dei riavvii. Premi `q` per uscire; rifiuta `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Report composito dello stato di salute di daemon e applicazioni dagli indicatori `titan-health`.
Ometti `[app]` per il riepilogo completo del daemon; supporta `--json` e termina con codice diverso da zero
quando lo stato complessivo è degradato o non integro.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Istantanea di CPU, memoria, latenza, contatori RPC correnti e conferma dell'archiviazione delle metriche
(`storage.status`). Supporta `--json`.

| Opzione | Effetto |
| ------- | ------- |
| `--local-postgres-waits` | Ispeziona attese aggregate, contatori delle tabelle, `databaseBytes` dell'intero database, dimensioni delle relazioni (`metrics_samples`, `logs`, `sync_ingested`) e dimensioni/scansioni degli indici di `metrics_samples` utilizzando il profilo PostgreSQL locale del control plane |

### `omnitron telemetry reset` {#telemetry-reset}

Gli amministratori possono reimpostare metriche e log operativi separatamente dalla CLI o dalla Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Gli amministratori possono visualizzare in anteprima la dimensione della cronologia selezionata con `--dry-run` (comportamento predefinito). `--scope` accetta `metrics`, `logs` o `both`. `--review` e `--receipt` richiedono un UUID v4 in minuscolo e non possono essere combinati tra loro o con `--dry-run`; i flag `--scope`, `--review` o `--receipt` duplicati e gli argomenti posizionali in eccesso vengono rifiutati. Un reset elimina definitivamente tale cronologia per tutte le applicazioni nel database PostgreSQL del controller (`public.metrics_samples` e/o `public.logs`), incluse le copie sincronizzate. I record di audit, le ricevute di sincronizzazione, i file di log, i backup e i database remoti rimangono intatti. Dopo il reset possono apparire voci in coda o nuove voci.

Conferma una sola volta con `--review <uuid>` nella stessa sessione e nello stesso ambito entro due minuti. Gli errori di validazione pre-avvio riportano `outcome: "not-started"`. Se la risposta di conferma va persa, la CLI termina con stato `1` e restituisce `{ scope, outcome: "unknown", receiptCommand }`; ispeziona `--receipt <uuid>` con lo stesso ambito anziché ripetere il reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata e la disponibilità HTTP/TCP.
Un processo attivo o un HTTP 200 non può prevalere su un controllo applicativo fallito. Senza un
nome di app, include ogni applicazione locale e l'infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per ottenere lo stesso report strutturato. Entrambe
le modalità, testuale e JSON, terminano con stato 1 quando un qualsiasi controllo risulta degradato o non integro;
l'output JSON conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Esegue la scansione dei container Docker locali e degli host SSH registrati tramite
`OmnitronDiscovery.scanAll` per individuare processi e container gestiti da Omnitron
non ancora tracciati nel registro. Utile durante l'adozione di una flotta esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in esecuzione. Il nome
del processo è obbligatorio; le applicazioni classiche e i processi singleton non possono essere ridimensionati.
Il conteggio deve essere un intero positivo sicuro (safe integer). Un pool fisso accetta valori da 1 fino al valore
configurato di `maxInstances` (la dimensione dichiarata quando non è configurato alcun massimo).
Un pool automatico mantiene la dimensione iniziale dichiarata come minimo e usa il proprio
massimo configurato, oppure quattro volte la dimensione iniziale se omesso.

Questa operazione modifica l'appartenenza a runtime fino al riavvio. Non riscrive la configurazione
dell'applicazione; il riavvio ripristina la dimensione dichiarata e lo scaling automatico rimane
attivo. Il risultato riporta il conteggio osservato del pool selezionato. Per gli agenti,
`omnitron --json scale <app> <count> --process <name>` restituisce la richiesta,
l'osservazione e `lifetime: "until-restart"`. Se una richiesta inviata va in timeout o
il suo esito è sconosciuto, ispeziona quel pool prima di riprovare.

L'owner deve annunciare `processPoolResize@1`. Un owner precedente rifiuta la richiesta
senza modificare l'applicazione. L'aggiornamento del solo backend non aggiunge questa
capacità a un owner già in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Una singola scansione dell'intera installazione, che segnala i problemi insieme alle prove che li identificano e al comando per risolverli.

Legge il database direttamente invece che tramite il daemon, perché un daemon il cui schema è andato perduto continua comunque a rispondere perfettamente alle chiamate RPC.

**Cosa esamina.** L'`id` di ogni riscontro inizia con l'area da cui proviene, quindi questa tabella corrisponde esattamente all'elenco usato nell'output:

| Area | Cosa analizza |
| ---- | ------------- |
| `daemon` | Se risponde, quanto velocemente, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | Le app gestite e i rispettivi sottoprocessi, e le porte dichiarate rispetto a quelle su cui rispondono effettivamente |
| `disk` | Spazio libero sul filesystem dell'istanza e stato di RAID Linux o NVMe. [Ispeziona un avviso di archiviazione](./diagnostics.md#host-storage-health). |
| `infra` | Container dell'infrastruttura, freschezza delle loro probe native (`infra.health-probe`), margini di capacità dello storage/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), porte pubblicate e container scollegati dallo stack |
| `db` | Raggiungibilità, tabelle necessarie al daemon, migrazioni pendenti e dimensione/bloat delle tabelle su `public.logs` e `public.metrics_samples` (inclusa l'età della riga più vecchia e le indicazioni per visualizzare un'anteprima con `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sorgenti più recenti del rispettivo output di build, sorgenti mai compilati e un daemon più vecchio della build che sta eseguendo |
| `webapp` | Se la console è servita e se il suo proxy raggiunge il daemon |
| `logs` | Un singolo messaggio che domina gli errori della giornata; ripetizioni dominanti quando nessun singolo messaggio prevale; righe salvate due volte; un'operazione ritentata all'infinito |
| `alerts` | Regole di avviso abilitate la cui espressione non può mai attivarsi |
| `metrics` | Se sta effettivamente arrivando qualche lettura di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file invece che dal daemon |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il daemon è raggiungibile dall'esterno di questo host |
| `doctor` | Un controllo fallito per cause proprie, in modo che una lacuna non passi mai inosservata |

| Opzione | Effetto |
| ------- | ------- |
| `--json` | Output leggibile dalle macchine (vedi sotto) |
| `--volumes-only` | Ispeziona i volumi montati su richiesta (raggruppati per impronta del socket, dispositivo e ID del filesystem, rilevando `capacityVaries`) |
| `--compare-volumes <file>` | Confronta le osservazioni correnti dei volumi montati con uno snapshot JSON salvato tramite `--volumes-only` |

Il codice di uscita è `1` quando un qualsiasi riscontro ha severità `error`, quindi funziona come gate CI.

**Cosa significa "nessun problema rilevato".** Un controllo che non può essere eseguito viene segnalato separatamente da uno che è stato eseguito e non ha trovato nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca cinque controlli e un daemon che non risponde ne blocca sette. Senza questa sezione, una lacuna silenziosa e un risultato pulito apparirebbero identici, indirizzando l'operatore in direzioni opposte.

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

`ok` indica "non è stato trovato nulla"; `complete` indica "è stato esaminato tutto". Un gate che legge solo `ok` non è in grado di distinguere un'installazione sana da una non esaminata.

I riscontri hanno un `id` stabile — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` e così via. Una voce `skipped` indica l'`id` con cui il controllo avrebbe effettuato la segnalazione, oppure `prefix.*` dove un controllo produce più segnalazioni.

Vale la pena conoscere `project.config-unloadable` prima di averne bisogno: il daemon rifiuta di avviarsi con una configurazione che non riesce a caricare, invece di avviarsi senza app, quindi questo riscontro corrisponde a ciò che un `omnitron up` fallito nella directory di quel progetto ti avrebbe segnalato. Il controllo legge i file invece di interrogare il daemon, perché un daemon che mantiene in memoria una configurazione caricata ore prima non può sapere se il file è stato modificato nel frattempo.

### `omnitron storage roots` {#omnitron-storage-roots}

Visualizza in anteprima o salva le identità dei filesystem locali dell'istanza (`device` + `inode`) per le prenotazioni batch opzionali dello storage del controller (inizializzabili tramite `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Aggiungi `--native` per puntare direttamente all'host locale nativo. Su un master daemon gestito con radici virtuali configurate, queste radici attivano anche la [protezione della riserva delle metriche del controller](./observability.md#virtual-host-reserve-protection). Consulta [Radici di storage e prenotazioni batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app — servizi esposti, ripartizione della memoria, richieste in sospeso.

| Opzione | Effetto |
| ------- | ------- |
| `--graph` | Visualizza il grafo delle dipendenze DI live invece della memoria/servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un singolo token e alla sua chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinito `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono analizzati come JSON quando hanno l'aspetto di JSON, altrimenti come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'applicazione (dopo aver unito gli override di progetto, stack e singola app) con i valori segreti oscurati per impostazione predefinita. Supporta `--json`.

| Opzione | Effetto |
| --- | --- |
| `--reveal` | Mostra i valori segreti in chiaro (solo `admin`; chiama `OmnitronDaemon.revealEnv` e registra una voce nell'audit trail) |

## Daemon remoti {#remote-daemons}

Usa gli stessi [controlli su ruoli e processi](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Annulla la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias\|uuid> [--health]` | Ispeziona i ruoli in esecuzione, le osservazioni dell'owner e i processi dell'applicazione per alias o UUID esatto del nodo registrato (passa `--health` per includere lo stato di salute attuale di daemon/app con codici di errore delimitati) |

## Operazioni sulla flotta {#fleet-operations}

Aggrega tra tutti i nodi remoti (e il daemon locale).

| Comando | Effetto |
| ------- | ------- |
| `omnitron fleet status` | Stato dell'intera flotta |
| `omnitron fleet health` | Salute dell'intera flotta |
| `omnitron fleet metrics` | Metriche aggregate dell'intera flotta |
| `omnitron fleet list` | Elenca i membri della flotta con la freschezza dell'heartbeat e le revisioni dei blocchi di posizionamento attivi |
| `omnitron fleet drain <member-id> [--apply]` | Visualizza in anteprima (predefinito) o applica un blocco di posizionamento sull'endpoint esatto; i processi in esecuzione restano attivi |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Visualizza in anteprima o rimuove un blocco di posizionamento quando il membro ha un heartbeat recente (`<= 30s`) e una revisione corrispondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Visualizza in anteprima o rimuove un blocco di posizionamento su un membro offline e lo contrassegna come offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica un pool di asset statici locali precedentemente pubblicato rispetto ai byte fissati della richiesta e della ricevuta |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Osserva una transizione di sistema Linux diretta senza arrestare i carichi di lavoro |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Guida o ispeziona una transizione di sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` richiede `--review <sha256>` dal digest della ricevuta `runtime update status --journal` accettata dall'host per riconciliare un'installazione diretta completata in modo indipendente su un piano schema-5 non ancora tentato |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Posiziona o ispeziona un archivio operatore user-manager Linux revisionato senza attivazione |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Osserva un user-manager Linux registrato e restituisce un piano per un'approvazione separata |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Consegna un piano user-manager revisionato al destinatario registrato senza applicarlo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Esegue una sola volta (`execute`) o osserva (`observe`) l'esatto comando user-manager approvato |

Per un sistema Linux registrato, segui [distribuzione e transizione](./cluster.md#linux-system-delivery).
Per gli asset dell'applicazione, consulta [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------- |
| `omnitron cluster status` | Autorità confermata, motivazione, freschezza del lease, epoca e operazioni vincolate al destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente come amministratore |

Le operazioni sul cluster richiedono `cluster.enabled: true` nella configurazione del daemon.

## Segreti (cifrati a riposo) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------- |
| `omnitron secret set <key>` | Salva un segreto usando l'input nascosto da terminale o stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decifrato |
| `omnitron secret list` | Elenca tutte le chiavi (valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializza o ruota atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro `0700`) da un segreto JSON nel vault `{ "user", "password" }` per i [controlli di integrità JSON-RPC delimitati](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` si connette al controller locale attivo selezionato, esegue una lettura dal vault, convalida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e i token delle credenziali ASCII stampabili (rifiutando `"`, `#`, `\` e `:` in `user`), serializza gli scrittori concorrenti tramite una directory di staging `.{name}.pending` con permessi `0700`, esegue `fsync` sul file e sulla directory padre e rinomina atomicamente `health.netrc` nella posizione finale. Rifiuta symlink, hardlink, file non gestiti, permessi/UID errati o dimensioni > 4096 byte; uno scrittore interrotto lascia `.{name}.pending` a bloccare nuove sincronizzazioni finché l'operatore non verifica l'uscita e ripulisce la staging. Monta la directory padre in sola lettura nel container invece di effettuare il bind diretto del file.

Il daemon memorizza una busta cifrata nel proprio archivio di stato SQLite; il precedente `~/.omnitron/secrets.enc` è una sorgente di migrazione legacy. Un daemon in esecuzione detiene la proprietà delle scritture sul vault. Una scrittura RPC rifiutata non ricade mai sulla modifica dei suoi file.

Ometti il valore per inserirlo senza echo in un terminale oppure invialo da una sorgente sicura su stdin. L'input è limitato a 64 KiB; viene rimosso un eventuale LF o CRLF finale. L'input vuoto e le sorgenti posizionali/`--stdin` in conflitto vengono rifiutati. I valori posizionali restano compatibili, ma emettono un avviso perché la cronologia della shell e gli argomenti del processo possono esporli. `secret get` stampa intenzionalmente il valore; usalo solo quando tale output è voluto.

Mantieni i riferimenti nella configurazione del progetto, ad esempio `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano quale applicazione riceve il valore. Non inserire credenziali nei file sorgente, nei bundle frontend o negli argomenti dei comandi. La cifratura a riposo non elimina la necessità di proteggere la passphrase del vault, i backup dello stato e l'account dell'host.

Il deployment remoto invia la configurazione risolta e l'ambiente di migrazione attraverso il canale stdin SSH di Xec, invece di incorporare le credenziali negli argomenti dei comandi. Il lease di deployment esistente continua a delimitare tali operazioni. La configurazione del nodo viene materializzata in file privati (0600) in modo che le applicazioni possano riavviarsi indipendentemente dal controller; un amministratore di quell'host può leggerli. L'output della migrazione utilizza il redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare esse stesse i valori segreti. Le migrazioni fallite o interrotte non vengono ritentate automaticamente: ispeziona il loro registro prima di decidere se eseguirle di nuovo.

## Distribuzione {#deployment}

### Distribuzione del progetto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` esegue una pipeline di distribuzione a singolo passaggio registrata (verificata rispetto a `OMNITRON_DEPLOYMENT_TARGET` — vedere [Verificare una ricevuta di distribuzione](./releases.md#deployment-target)) oppure una sostituzione nativa ed esaminata di una release immutabile:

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

È inoltre possibile distribuire o eseguire il rollback di una release compilata direttamente tramite `omnitron stack start <project> <stack> --release <id>`. Il ritorno a una release precedente utilizza lo stesso flusso di lavoro esaminato con l'ID precedente. Per uno stack locale, vedere [Fissare uno stack locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` sono rifiuti intenzionalmente mantenuti: terminano con codice diverso da zero senza modificare le applicazioni perché il loro precedente percorso per singola app non poteva né installare una versione richiesta né ripristinare un artefatto precedente. Anche le corrispondenti mutazioni RPC rifiutano l'operazione prima di apportare modifiche al database o ai processi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefatto applicativo senza distribuirlo né avviarlo. Per compilare una release con commit sorgente, manifest e gate, utilizzare `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per ogni container Tor su questa macchina, oppure filtra per un singolo `[project]` e `[stack]`. Supporta l'opzione globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruttura {#infrastructure}

Gestisce i container infrastrutturali (Postgres / Redis / MinIO / personalizzati) sottoposti a provisioning in base a `omnitronConfig.infrastructure` di ciascuna app.

| Comando | Effetto |
| ------- | ------ |
| `omnitron infra up` | Esegue il provisioning e avvia tutti i servizi infrastrutturali |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente preservandone i volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host oppure risolve uno stack registrato e ne mostra i container locali o le osservazioni remote per singolo nodo. [Lettura dell'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log per uno o tutti i servizi infrastrutturali |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue una query SQL una tantum. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, esamina (`--dry-run`), esegue (`--review` + `--request-id` dopo aver arrestato le app con `--keep-infrastructure`) o ispeziona (`--status`) le migrazioni tramite il proprietario dello stack registrato (`OmnitronProject`); aggiungere `--release <id> --ledger <file>` per le migrazioni di release locali preparate con ledger per singolo programma. Senza `--stack` su un ecosistema standalone, esegue gli script `pnpm run migrate` del workspace in ordine di dipendenza. Vedere [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container di proprietà utilizzando i relativi volumi esistenti. |

Le mutazioni dirette dell'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack con nome, utilizzare il ciclo di vita del progetto e dello stack per eseguire il provisioning o rimuovere i container. Un nodo registrato richiede l'ammissione tramite il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la proprietà e utilizzano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida offline una definizione JSON e il relativo grafo delle dipendenze |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline show <id>` | Ispeziona una definizione e la sua revisione corrente |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON oppure ne sostituisce la revisione esaminata senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Rende persistente una richiesta esaminata stabile senza eseguirla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Acquisisce e avvia una volta una richiesta preparata |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Riprende un checkpoint esaminato senza rieseguire il lavoro già completato |
| `omnitron pipeline reconcile <runId>` | Ispeziona le ricevute di avvio remote senza inviare nuovo lavoro |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Ispeziona passaggi, tentativi, stato, output conservato e verifica opzionale della ricevuta della shell |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende l'esecuzione di propria competenza |

Tutti i metodi RPC delle pipeline richiedono `admin`. I parametri sono dati, non sostituzioni di codice sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero per il comando di stato. Vedere [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------ |
| `omnitron backup create [database]` | Esegue il backup di un database o, senza argomenti, di ogni database dello stack predisposto localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto corrente degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Esamina i database dello stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del demone su questo host |
| `omnitron backup list` | Elenca i backup con il rispettivo ID, stack, destinazione e bucket |
| `omnitron backup restore <id>` | Ripristina verso l'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un database, tutti i database (`all`) oppure un passaggio completo (`full`) |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, il relativo ultimo esito e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per escludere un database locale da un passaggio ricorrente `all` o `full`, configura una
[esclusione di database pianificata](./configuration.md#scheduled-database-exclusions)
sul demone che ne gestisce la pianificazione. `omnitron backup schedules` identifica
i database disponibili esclusivamente per il backup manuale. Il suo output JSON include
`scheduledDatabaseExclusions` caricato e `excludedDatabases` di ciascun passaggio. Un comando manuale
`omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Specifica esplicitamente progetto e stack per i backup delle risorse. L'infrastruttura mantenuta
mentre i writer applicativi sono arrestati resta indirizzabile. Il demone verifica la
proprietà del container e utilizza il suo ID immutabile. L'indice dell'archivio registra
progetto, stack e bucket; un ripristino rifiuta un'origine non disponibile anziché
scegliere un altro stack. Gli archivi legacy privi di metadati di origine richiedono esattamente
una destinazione locale idonea. Gli archivi legacy di oggetti fanno riferimento al bucket `storage`.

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
non dichiarati e gli errori. Copre le risorse predisposte sul demone ricevente;
non contatta automaticamente i demoni remoti. L'inventario dei bucket MinIO proviene
dai `buckets` dichiarati dallo stack. L'acquisizione esplicita degli artefatti può indicare un altro
bucket sullo stesso servizio predisposto.

I contenuti degli oggetti fluiscono attraverso la pipeline di backup condivisa con concorrenza limitata.
Ciascuna operazione possiede una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi sull'host. Uno snapshot viene pubblicato solo dopo il trasferimento e la convalida
dell'archivio. Modifiche all'inventario durante la copia, nomi di oggetti non supportati e nomi
che entrano in collisione su un filesystem portabile causano un errore esplicito.

Questi archivi di oggetti conservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Un passaggio completo non costituisce uno snapshot atomico tra servizi.
Metti in quiescenza i writer quando è richiesta la coerenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare i writer.

I dump dei database utilizzano un file di staging privato e una singola scadenza per il processo locale,
la compressione, la scrittura su file e la pubblicazione. Il budget predefinito per il trasferimento del database è
di 30 minuti per dump o ripristino. Configuralo su ciascun demone, come descritto in
[policy di backup dei database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory che lo contiene vengono sincronizzati prima che venga confermata una pubblicazione riuscita. Se la pubblicazione
o l'indicizzazione non possono essere confermate, una destinazione completa viene conservata e l'errore
indica il file e l'incertezza. Ispeziona quel percorso e l'indice dei backup prima
di ripetere l'operazione.

I record storici `.meta.json` vengono rimossi solo dopo che l'indice SQLite conferma
in modo duraturo la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o
una rimozione fallita del file conserva l'origine per un tentativo successivo. Ciò protegge l'indice;
non verifica che un archivio sia in grado di ripristinare i dati della propria applicazione.

Richieste fallite, acquisizioni parziali e un passaggio di acquisizione vuoto restituiscono un codice di uscita
CLI diverso da zero. Le operazioni di ripristino e di modifica delle pianificazioni richiedono una conferma positiva.
I comandi di lettura distinguono l'assenza di dati diagnostici da un indice vuoto e continuano a
mostrare gli stack non coperti quando non esistono backup o pianificazioni. Un passaggio pianificato fallito in precedenza
rimane un avviso in un'interrogazione di stato altrimenti riuscita.

`omnitron backup schedules` riporta il budget effettivo di trasferimento del database e
`databaseFreshness` (`source: 'postgres-index'`, che partiziona i database PostgreSQL locali
inventariati in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, oltre a `unreachableStacks` e `inventoryIncomplete`,
inclusi anche in `omnitron backup list`) accanto
alle pianificazioni e ai rispettivi ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto costituisce un'operazione fallita, mai un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file di avvio personali di `psql` e si arrestano al primo errore
SQL. Né un errore SQL né un timeout annullano le istruzioni già applicate alla
destinazione: il ripristino non è un'unica transazione. Mantieni i writer arrestati e
ispeziona la destinazione prima di decidere se eseguire nuovamente il ripristino o recuperare
in altro modo.

L'uscita di un client Docker locale non dimostra che il relativo comando nel container si sia
arrestato. La pipeline segnala una pulizia irrisolta anziché dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo demone;
i trasferimenti S3 e gli archivi Tor hanno limiti separati. Gli override per singolo database e
la terminazione verificata dell'exec nel container non sono implementati.

### Ispezionare e riconciliare un'operazione {#backup-operation-recovery}

**Disponibile da Omnitron 0.4.13.** Questi comandi espongono il contratto
operativo esistente di `OmnitronBackups`. Utilizzano le stesse ricevute del controller;
non esiste un registro separato dei job CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` elenca i tentativi di backup e ripristino non completati. Con un UUID completo
legge quel tentativo, inclusa la sua cronologia terminale. L'ispezione è in sola lettura.
L'annullamento e la riconciliazione richiedono un amministratore e la revisione esatta
che è stata ispezionata. Una revisione obsoleta fallisce senza recuperarne una più recente e
ripetere l'azione.

`reconcile` osserva la stessa esecuzione; non ripete mai un dump o un ripristino.
`cancel` chiede al proprietario di arrestare quel tentativo e ne attende la conferma limitata nel tempo.
Una riconciliazione riuscita può restituire un backup **fallito**: ciò significa che ne è stata confermata
l'esecuzione arrestata, non che sia stato creato un archivio. Un esito non completato o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta completa
nell'errore JSON. Un tentativo non esaminato mantiene la propria rivendicazione sulla risorsa. Nessuno dei due comandi promuove
un archivio incompleto o inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggine il campo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` indica che la scadenza
è trascorsa e l'esecuzione necessita ancora di riconciliazione. L'UUID dell'operazione collega la
ricevuta alla diagnostica del demone con la fase di trasferimento e il conteggio dei byte
dell'archivio. Sulle build precedenti, consulta il passaggio pianificato corrispondente o l'errore del demone
quando una ricevuta segnala soltanto `BACKUP_FAILED`.

### Esaminare un backup sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può utilizzare `omnitron backup acknowledge`
per consentire un nuovo backup senza affermare che il precedente sia riuscito, fallito o arrestato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, il motivo, il timestamp e la revisione
esaminata nella ricevuta originale. Il suo stato rimane `unknown`; non vi è alcuna
prova di completamento né un archivio certificato. Gli archivi esistenti e i file di staging
irrisolti restano intatti. Il vecchio ID operazione non può essere eseguito nuovamente. Un **nuovo** ID backup può
rivendicare il database, mentre il ripristino e altri effetti su quella risorsa restano bloccati
finché la riconciliazione nativa non conferma che la vecchia esecuzione è terminata o assente.
Il controller rifiuta la revisione finché possiede ancora il tentativo o sta preparando un
passaggio di consegne del runtime. `backup operations` continua a mostrare i tentativi sconosciuti esaminati.

Un codice di uscita pari a zero conferma soltanto che la revisione è stata registrata. Dopo una risposta
interrotta, ispeziona la ricevuta originale anziché ripetere la decisione con una
revisione più recente. L'annullamento e la riconciliazione mantengono i rispettivi controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` utilizza lo stesso registro delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita, l'arresto
pulito del proprietario registrato e le prove dei processi nativi, oltre a un runtime selezionato
che supporti la revisione dei backup. Il comando **non** arresta i servizi autonomamente. Prepara
la finestra di manutenzione e il rollback prima di seguire questo percorso; il normale comando online
non richiede alcun arresto su un controller compatibile.

Una volta registrata una revisione, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non sia in grado di preservarne la cronologia e la restrizione di ripristino.
Il rollback deve mantenere un backend compatibile, anche se le release applicative o il
proprietario dell'esecuzione tornano alle versioni precedenti. Questa è una decisione di ammissione,
non una riparazione della ricevuta di esecuzione mancante.

Le pianificazioni persistono tra i riavvii del demone; non vengono eseguite mentre il demone è fermo.
Acquisizioni attive, ripristini e conservazione pianificata bloccano il passaggio di consegne del backend. La preparazione
mette in pausa l'ammissione delle pianificazioni e un passaggio di consegne annullato riattiva le pianificazioni persistenti.

Omnitron 0.4.9 isola inoltre le operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione dell'archivio è asincrona, pertanto l'eliminazione di file di grandi dimensioni non blocca
le RPC o gli heartbeat. Il ripristino e l'eliminazione di un archivio sono serializzati; archivi
indipendenti restano indipendenti. Un'eliminazione viene confermata solo dopo la rimozione dei suoi file e
della voce nell'indice. In caso di errore, ispeziona l'ID segnalato prima di riprovare:
i file potrebbero essere già assenti mentre l'indice conserva una pulizia incompleta.
L'elenco non completa mai implicitamente tale eliminazione.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Scala un deployment |

## Nodi (macchine dell'infrastruttura) {#nodes-infrastructure-machines}

Registra macchine fisiche / virtuali per operazioni sulla flotta e
deploy remoti. A differenza dei `remote daemons`, i nodi sono target SSH
su cui può essere in esecuzione o meno un demone.

| Comando | Effetto |
| ------- | ------- |
| `omnitron node list` (alias `ls`) | Nodi registrati e ultima connettività osservata. `--json` restituisce gli ID completi in `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (vedi i flag di seguito) |
| `omnitron node update <id> ...` | Aggiorna un nodo |
| `omnitron node remove <id>` (alias `rm`) | Rimuove un nodo |
| `omnitron node check [id]` | Controllo della connettività (tutti i nodi se omesso) |
| `omnitron node ssh-keys` | Elenca le chiavi SSH disponibili in `~/.ssh/` |
| `omnitron node reconcile <node>` | Ispeziona le metriche storiche non verificate; solo amministratori |
| `omnitron node alert-drill <node> [--reconnect]` | Accoda e verifica un [incidente di test contrassegnato](./observability.md#alert-drill) da un worker registrato. Richiede un amministratore. |

Usa `omnitron --json node list` per l'automazione della flotta. Ogni nodo include il proprio ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato null indica che il controller non dispone ancora di alcuna osservazione. Lo stesso comando funziona anche con controller meno recenti.

Gli strumenti browser e CLI che interpretano i risultati grezzi del controllo dei nodi possono importare
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e i tipi `OmnitronCheck` /
`OmnitronFinding` da `@omnitron-dev/omnitron/node-check`. Classifica
ogni osservazione in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
in modo che i timeout SSH o un output malformato non vengano mai interpretati erroneamente come `not-installed` o
`not-running`.

Per l'autenticazione con chiave SSH, il registro dei nodi conserva un riferimento a file oppure una chiave privata cifrata. La lettura o la modifica di un nodo mostra **Keep stored key** per una chiave inline. La modifica dell'host, della porta o dell'account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault durante l'avvio. Se il vault non è disponibile, la credenziale originale viene conservata per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è in sola lettura a meno che non venga fornito `--restore`. Confronta i
campioni sorgente conservati con PostgreSQL usando il timestamp originale, il valore e le
label normalizzate. I campioni corrispondenti vengono riutilizzati; i campioni mancanti vengono ripristinati tramite la
transazione di storage durevole di Titan. La sorgente accetta la prova solo dopo quel commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha come valore predefinito `1` e accetta `1..2000`; una pagina contiene al massimo 256 voci
e 2 MiB. L'output JSON include i conteggi, le righe sorgente non risolte e un oggetto `continuation`.
Riprendi i suoi campi `after`, `through` ed `epoch` utilizzando `--after`, `--through` e
`--epoch`. Dopo una conferma fallita, riprova con lo stesso cursore. Ripetere una
riparazione già completata non genera nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo meno recente privo di
voci non verificate risponde come no-op. Per un nodo meno recente con lacune, prepara un
aggiornamento compatibile o un worker di manutenzione revisionato; il comando non esegue
silenziosamente codice via SSH. Vedi [riconciliazione storica](./cluster.md#reconcile-historical-metric-receipts).

### Flag di `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obbligatorio | Predefinito |
| ---- | -------- | ------- |
| `--name <name>` | sì | — |
| `--host <host>` | sì | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt nascosto da terminale o lettura da pipe |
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

Con `node update`, il segreto appartiene al metodo di autenticazione registrato del nodo, a meno che
`--ssh-auth` non lo modifichi esplicitamente. Pertanto un nodo esistente autenticato tramite chiave riceve una
passphrase della chiave senza dover ripetere `--ssh-auth key`.

## Webapp (interfaccia Console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia la Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container di proprietà di questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre la Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 offre un unico ciclo di vita della Console per CLI e demone. L'avvio utilizza
il socket locale di amministrazione del demone in servizio, insieme alle porte configurate e alla
politica di pubblicazione. Stato e arresto ispezionano Docker in modo indipendente, così un backend
in errore non impedisce l'arresto della relativa Console. Un aggiornamento runtime revisionato attivo
blocca le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale.
Queste operazioni locali sul ciclo di vita utilizzano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano il flag globale `--json`. L'output di build include `distPath` e
`durationMs`; l'output del sottoprocesso di build viene catturato. L'avvio riporta i valori osservati
`running`, `healthy`, `port`, `url` e `autoStart`; l'arresto riporta `stopped` e
`autoStart`. Un `autoStart` null indica che non esisteva alcuna configurazione salvata del demone da
aggiornare. L'apertura attende il launcher del browser di sistema e riporta `browserOpened`
e se ha avviato prima la Console.

Gli errori del ciclo di vita distinguono tra `outcome: "not-started"` (ad esempio, il demone
è assente), `"unknown"` (l'operazione sul container è fallita e potrebbe aver apportato modifiche
parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo,
come l'apertura del browser di sistema, è fallito). Un esito applied
non è un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Knowledge base (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron kb mcp` | Avvia il server stdio MCP per assistenti AI |
| `omnitron kb index [--full] [--watch]` | Reindicizza la knowledge base |
| `omnitron kb status` | Stato di salute e statistiche dell'indice KB |
| `omnitron kb query <question>` | Testa una query sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ---- | ------- |
| `0`  | Successo |
| `1`  | Errore generico (demone irraggiungibile, errore di autorizzazione/RPC, errore di configurazione, gate fallito o blocco) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, mancata corrispondenza del checksum in `migrate verify`, `OmnitronCluster` non disponibile su `cluster status` o evidenze incomplete per `stack diagnose` / `release status` |
| `130` | Interrotto da `Ctrl+C` (`SIGINT`) |

In combinazione con l'output `--json`, è sufficiente per orchestrare qualsiasi pipeline CI o
basata su agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — invia in pipe a jq per qualsiasi
  controllo automatizzabile via script.
- **`omnitron logs my-app -f --grep error`** — monitoraggio in tempo reale filtrato su un
  pattern critico.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la
  stringa JSON racchiusa tra virgolette per l'argomento.
- **`omnitron status` prima di `up`** — verificare cosa è già
  in esecuzione evita doppi avvii accidentali.
- **`omnitron --json`** nei workflow con agenti — non analizzare mai l'
  output formattato; non è stabile.

## Release {#releases}

`omnitron release` compila e verifica gli artefatti a partire dai commit del progetto e del runtime.
Vedi [Release e verifica](./releases.md) per i comandi di build, attestazione,
trasferimento nell'artifact-store e conservazione.

Usa `omnitron release status <project>` per vedere gli stati correnti dello stack, la
raggiungibilità dei nodi e il conteggio delle applicazioni accanto agli ultimi deploy registrati.
`--json` trasporta le stesse evidenze. Il codice di uscita `2` segnala una risposta incompleta,
inclusa un'identità della release corrente non segnalata; non deve essere interpretato come
"nulla di deployato". `release list` e `show` descrivono gli artefatti del controller
e la cronologia di audit, non garantiscono che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita in sola lettura
degli archivi conservati di ciascuno stack, del bootstrap e della build del framework
segnalata. Non riavvia le applicazioni né modifica le loro evidenze di avvio. Lo SHA-256
dell'archivio e il conteggio dei byte identificano ogni release corrispondente nel catalogo; modifiche,
corrispondenze ambigue e backend dei nodi non disponibili restano visibili. Il JSON mantiene questi
risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit.
Un bootstrap corrispondente è un controllo parziale, non la prova di tutto il codice installato o caricato.
L'operazione è disponibile per i viewer ed è vincolata da limiti su nodi, archivi e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni principali |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento degli account del progetto su uno stack remoto. `--username` crea un account e memorizza la password generata nel vault; `--show` e `--census` lo ispezionano. `--remove` richiede l'ID dell'account. Il progetto fornisce il proprio modello di ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Per impostazione predefinita legge il blocco di manutenzione del gateway. `on --minutes 15` imposta un blocco a durata limitata; `off` lo rilascia. Passa `--user-hold <hex>` con `--json` (vietando `--minutes`) per le azioni di manutenzione esaminate sulla coppia utente `review`, `hold`, `verify` e `release`. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione specificata su un demone remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Importazioni identiche riutilizzano la voce immutabile del catalogo. |
| `omnitron fleet rollout builds` | Elenca commit del catalogo, architetture, versioni di Node e digest. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build del catalogo corrispondenti. `--apply` invia il piano dopo che ogni nodo è stato qualificato. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento gestito del backend esaminato nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato (inclusi `Selection revision at preflight <N>` / `preflightSelectionRevision`) e il risultato di ciascun server. Usa `--wait` per seguirne l'avanzamento. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica un risultato incerto rispetto alle evidenze correnti del nodo (usa `--superseded-by` durante la riconciliazione rispetto a un commit sigillato più recente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Comandi per distribuzione di sistema Linux registrata, ammissione del ricevitore e ripristino passivo dello stage-fence. Vedi [Distribuzione di sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandi per distribuzione della coppia user-manager Linux, associazione al piano e passaggio di consegne residente monouso. Vedi [Distribuzione di sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mantiene pool immutabili di asset statici tra una release e l'altra su un nodo remoto o localmente (`--local`). Vedi [Pool immutabili di asset statici](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flusso di lavoro locale del custode su socket Unix per l'approvazione bilaterale Ed25519 + X25519 dei binding di infrastruttura legacy. Vedi [Binding di infrastruttura mantenuti](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Ispeziona le CLI dei provider di Agent Studio installate localmente e lo stato di disponibilità degli adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Collega un adapter di sottoscrizione locale a un workspace di progetto o a una planning room. Vedi [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla le versioni conservate. Un working tree non pulito richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un segreto nel vault senza stamparne il valore. `--bytes` accetta 16–1024, valore predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una password RPC accoppiata e un valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi dell'host remoto senza modificarli. Selettori opzionali ripetibili: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche del control plane, dalla più recente. Filtra con `--action`, `--resource`, `--actor` e `--before`. Continua una pagina con `--before-id <entry-id>`; non combinare le due opzioni di cursore. `--limit` accetta 1–500, valore predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` mostra un'anteprima della rimozione in transazioni sottoposte a rollback
e `--leftovers apply` richiede la rimozione con commit. Ispeziona il censimento e la
policy del progetto prima di applicare la pulizia.

Le ricevute dei piani della flotta espongono le `backupOperations` di ciascun target. La CLI e la Console
mostrano i relativi ID, revisioni e risorse prima dell'applicazione del piano. Gli archivi completati
restano disponibili. Un tentativo terminato non richiede annullamento; tentativi modificati o
nuovi tentativi attivi richiedono una nuova revisione. Il rollback automatico non dispone del permesso
di annullare i backup avviati dopo la pianificazione.

## Ripristino della flotta e ingress dell'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare
l'attivazione di un bundle a partire dalla sua ricevuta. Usa la ricevuta prodotta dall'operazione
pertinente; il ripristino non è una nuova release né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host indipendentemente dagli stack
applicativi. Le operazioni guidate da manifest usano `expectedGeneration` per controlli compare-and-swap,
in modo che un piano obsoleto non possa sovrascrivere uno stato del proprietario più recente:

- `omnitron --json infra ingress configure <host.json>` — configurazione iniziale immutabile una tantum del proxy dell'host
- `omnitron --json infra ingress status` — legge le generazioni configurate e osservate, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verifica di ammissione in sola lettura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging immutabile + `nginx -t` reale (`nativeConfigValidated: true`, restituisce `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — pubblicazione atomica tramite symlink + conferma su loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale)
- `omnitron --json infra ingress remove <manifest.json>` — rimuove un proprietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — esegue il rollback di un proprietario usando `fromGeneration`, `expectedGeneration` ed `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — esegue il rollback di un passaggio di consegne iniziale dell'origine legacy con sequenza 1 prima che un altro tenant si unisca
- `omnitron --json infra ingress recover` — riconcilia un journal di pubblicazione o takeover interrotto

Vedi [Ingress pubblico di proprietà dell'host](./infrastructure.md#host-owned-public-ingress) per gli schemi dei manifest e i prerequisiti del takeover.

Per una finestra di manutenzione controllata, preserva i domini, il TLS e le porte
riservate del proprietario e usa `[{ "path": "/", "deny": 503 }]` per le location di ciascuna rotta.
Esegui validate e apply prima di modificare i suoi servizi o mount statici. HTTPS restituisce
`503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie
rotte. Conserva la generazione precedente e la revisione del proprietario in manutenzione per
`infra ingress restore`. Apri il traffico solo dopo che i controlli privati di readiness sono superati.
Il ripristino dell'ingress modifica il routing, non i processi applicativi o i dati. La manutenzione
persiste tra i riavvii del demone fino a una pubblicazione o a un ripristino esplicito.

## Accesso alla Console e SSH interattiva {#console-access-and-interactive-ssh}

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

Vedi [Accesso alla Console](./access.md) per l'inserimento della password, la paginazione degli account e i cambi di ruolo atomici. Vedi [Workspace SSH](./terminal.md) per i pin dell'host verificati in modo indipendente, la titolarità della sessione e la disconnessione con `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la registrazione esaminata sull'host di commissioning offline. Fornisci `--key-file` e `--output` per scrivere la registrazione pubblica firmata. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal demone in esecuzione |
| `omnitron access users` | Directory sicura degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account con una password letta da un prompt nascosto o da stdin |
| `omnitron access role` | Cambio di ruolo compare-and-swap e revoca della sessione |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o considera esplicitamente attendibile un'impronta dell'host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di propria proprietà |

## Workspace dei file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit della Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate usano una `--version` osservata. Per una singola directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` seleziona esplicitamente un file di archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` interroga la coppia di nodi. Vedi [Workspace dei file](./files.md) per flag, esempi, titolarità, limiti e ripristino.

Il JSON di arresto/stato dello stack include una `stopOperation` durevole con conferma per nodo.
Una risposta persa risulta non confermata e la CLI termina con esito negativo finché ogni nodo richiesto
non conferma l'arresto. Vedi [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per i tentativi, i binding di allocazione esistenti e i prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Demone](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento ai servizi](./services-reference.md) — la superficie RPC a cui punta ogni
  comando CLI
- [Console](./console.md) — l'equivalente GUI
