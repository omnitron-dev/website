---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Cerca i comandi per attività, esamina ciò che una revisione autorizza e trova la guida operatore corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è l'unico binario. I comandi di gestione usano Netron RPC
tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e migrazione
vengono eseguiti nel processo della CLI; le migrazioni delle applicazioni possono essere eseguite senza un
daemon attivo.

Usa `omnitron <group> <command> --help` per verificare le opzioni disponibili nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

## Controllare un nodo in esecuzione {#check-a-running-node}

Inizia con controlli in sola lettura. Sostituisci `edge` con un nome presente nell'elenco.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Cosa vuoi sapere | Dove guardare |
| --- | --- |
| Quale codice ha emesso la richiesta? | La versione della CLI appartiene alla macchina che esegue il comando, anche per una richiesta remota. |
| L'intero nodo è stato aggiornato? | Confronta il pacchetto e il commit Git in ogni riga di backend, owner e guardian. Un handoff del backend può lasciare gli altri ruoli su una build precedente. |
| L'osservazione è aggiornata? | Controlla **Owner RPC**, l'età dell'osservazione e l'epoch dell'owner prima di interpretare lo stato del processo. |
| Perché un'app in esecuzione non ha PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe di processo rientrate per conoscerne nomi, stati e PID. Un trattino indica che non è stato fornito alcun PID per quella riga. |
| L'app è pronta a servire richieste? | Usa `omnitron stack status <project> <stack>` per la conferma dello stato di salute e della release. Un processo online potrebbe essere ancora in attesa di una dipendenza. |

I peer più datati potrebbero omettere una versione o i processi figli. Considera `not reported` come un'evidenza mancante. Per l'automazione, esegui `omnitron --json remote status edge` e ispeziona i ruoli e le generazioni delle applicazioni restituiti.

## Ispezionare uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi ricavati da `omnitron stack list`. Questo
strumento formatta solo comandi in sola lettura. I nomi restano nel tuo browser.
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
alle evidenze di release, avvio e infrastruttura. Un cambio di identità
fa ripartire una nuova coppia di osservazioni. Un timeout lascia lo stack invariato.

Se manca un prerequisito, [esamina le modifiche pianificate](#stack-management)
prima di decidere se avviare. Per un trasferimento remoto, confronta l'operazione
con il [registro di distribuzione](#trace-a-deployment). Puoi anche
[verificare lo stesso ambito in Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Variabile d'ambiente            | Effetto                                                          |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON leggibile automaticamente; sopprime spinner e formattazione |
| `--version`                               | Stampa la versione della CLI                                     |
| `--help`                                  | Aiuto per singolo comando                                        |

I comandi che supportano `--json` restituiscono un risultato `{ "ok": true, "data": ... }`
su stdout; gli errori usano `{ "ok": false, "error": ... }` su stderr. L'output
machine-readable è un contratto esplicito dell'azione. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con codice di uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono
l'operazione per poi lamentarsi del relativo output. Questo vale anche per
`OMNITRON_OUTPUT=json`, i comandi annidati e gli alias.

Un comando JSON dichiarato che termina senza risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. La sua operazione potrebbe essere
stata completata: ispeziona lo stato prima di riprovare. I comandi finiti validano il proprio output
e svuotano stdout e stderr prima di terminare, così le esportazioni di log di grandi dimensioni restano complete
quando vengono indirizzate tramite pipe a un altro processo. Controlla sia il risultato JSON sia lo stato di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ----- | -------- |
| **Ciclo di vita del daemon** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Aggiornamenti del runtime locale** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisione del sistema operativo** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build e release del controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Ammissione delle release** | `stack check-release <project> <stack> <id>` |
| **SDK di sviluppo** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Progetto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo di vita app e watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informazioni e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoraggio** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Scalabilità** | `scale` |
| **Diagnostica e archiviazione** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schema del database** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flotta** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [distribuzione sistema Linux](./cluster.md#linux-system-delivery), [staging del gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segreti** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Distribuzione** | `deploy [project]`, `deploy build` |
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

## Spazio di lavoro della topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` acquisisce esplicitamente le dichiarazioni
delle dipendenze di bootstrap in SQLite privato senza avviare le applicazioni. Richiede privilegi admin,
utilizza processi lettori separati e limitati e restituisce gli errori per singola applicazione
mantenendo gli ultimi metadati acquisiti con successo. Le letture del grafo restano disponibili ai viewer.
Aggiorna dopo la ricostruzione di applicazioni o dipendenze; ispeziona i tempi di sorgente/acquisizione e
gli avvisi di copertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di un candidato preparato per uno stack locale gestito in autonomia.
L'amministratore può acquisirle mentre la release precedente è in esecuzione. Consulta la
[preparazione della release locale](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` confronta la politica
`capacity` dichiarata dello stack con le repliche configurate, pronte e pianificate e,
opzionalmente, prepara le aggiunte idonee nella bozza della topologia.

`omnitron topology show <project> <stack>` legge il posizionamento configurato, desiderato e osservato.
`export` scrive JSON portabile; `draft <project> <stack> <file>` salva una
bozza protetta da revisione; `plan` la valida; `apply <project> <stack> <plan-id>`
accetta tale target. L'accettazione non modifica la configurazione eseguibile né esegue una
migrazione. Consulta [revisione della topologia, permessi e limiti](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilizza `omnitron.migrations.ts` per
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona esplicitamente il
database del daemon. `up --dry-run` mostra un'anteprima, `up --to NAME` seleziona un prefisso e
`down --steps N` esegue il rollback di un suffisso. `verify` esce con codice 2 quando l'integrità è
sconosciuta o non corrisponde. I comandi diretti `up` e `down` richiedono un'installazione standalone. Per una modifica dello schema su un controller in cluster, utilizza il flusso di lavoro revisionato dello schema del backend. Consulta [configurazione delle migrazioni e ripristino](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` segnala se il daemon in esecuzione supporta l'esecuzione residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` convalida un candidato e l'artefatto di rollback. Senza `--check` sostituisce solo un backend in modalità residente. `backend abort <checkpoint>` annulla la preparazione prima del ritiro; `backend recover <checkpoint>` rifiuta di sostituire forzatamente un backend attivo non correlato; può riconciliare un successore verificato quando la pubblicazione della selezione di avvio è stata interrotta. Passa `--check` (`omnitron --json backend recover <checkpoint> --check`) per un'ispezione in sola lettura di un'attivazione interrotta mentre l'API pubblica del backend non è disponibile; `--check` non concede mai il controllo, non scrive ricevute né avvia un backend. L'esecuzione di un ripristino sottoposto a revisione (`--review <sha256>`) richiede una modalità esplicita: `--certified-source` (nessun checkpoint; per un'installazione utente macOS gestita la cui sorgente preparata e ripristinata ha pubblicato un certificato di pronto ed è poi uscita sotto un blocco `unconfirmed`), `--current-state` (nessun checkpoint), oppure `--certified-candidate` (che richiede sia un `<checkpoint>` posizionale sia `--check` o `--review <sha256>`). Il passaggio di `--review` con un semplice `<checkpoint>` posizionale senza `--certified-candidate` viene rifiutato in modo che un'ispezione non possa eseguire accidentalmente il ripristino.

`omnitron backend install <sealed-runtime>` copia una release verificata nello spazio di archiviazione permanente senza attivarla. `omnitron backend installation [--recovery] --json` riporta la relativa selezione di avvio, l'attivazione incompiuta e (con `--recovery`) i record di ripristino. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'execution owner sono arrestati. Le installazioni in esecuzione usano `backend upgrade`; questo consolida la selezione dopo il raggiungimento dello stato di pronto e preserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo al contempo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release precedente, esegui `omnitron backend launcher --json` con la CLI corrente. Questo verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock di installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta un'attivazione incompiuta. Le chiamate di routine di aiuto e versione leggono la selezione privata senza ripetere l'ammissione completa dell'artefatto del backend; gli avvii e le transizioni del backend continuano a verificare il runtime sigillato completo.

Prima di pianificare un riavvio dell'owner, installa il candidato, quindi esegui la sua CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check
```

Il risultato identifica la release corrente, quella proposta e l'ambito della migrazione; il relativo JSON segnala inoltre `directPairRestartProtocol: 1` quando è supportata la sostituzione a freddo diretta A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) per le app gestite dal controller come servizi utente che necessitano di una nuova consegna o di una verifica della ricevuta prima di un cambio di owner. Puoi eseguire questo controllo mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock di installazione dopo l'arresto del backend e dell'owner. Un worker supervisionato in modo indipendente con il coordinamento del cluster disabilitato confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. I controller, i worker registrati e le installazioni prive di un ruolo gestito dimostrato confrontano entrambi i registri. Le migrazioni dei worker modificate richiedono una transizione dei dati separata. Un controllo di selezione a freddo riuscito non stabilisce la compatibilità dell'owner attivo. Per tale decisione utilizza `backend upgrade --check`.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul controller e sul guardian. `backend upgrade <sealed-dist> --check --json` riporta il controller revisionato, il digest della configurazione e gli esatti tentativi di backup. L'applicazione può annullare solo tali tentativi posseduti tramite le rispettive revisioni del journal. Il candidato convalida comunque il checkpoint congelato prima del ritiro; la revisione non pubblica un certificato di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la transizione. Un aggiornamento autonomo acquisisce una nuova ammissione in quel comando; un `--check` separato è un'ispezione, non un'approvazione persistente. I piani Fleet e local-sync conservano la propria autorità revisionata tra una chiamata e l'altra.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra un piano di transizione privato. `omnitron backend guardian apply <plan> [--check]` lo convalida oppure lo applica/riprende mantenendo l'execution owner e i processi delle applicazioni. La release esistente del backend viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per aggiunte compatibili esplicitamente revisionate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock di migrazione condiviso. Dopo un rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a un candidato corretto, verificando i runtime originali e la cronologia esatta del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due release sigillate. I bridge legacy, le definizioni modificate, i database estranei e le transizioni di schema dei nodi locali vengono rifiutati.

**Da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una selezione a freddo dopo un'espansione master già applicata. Verifica la ricevuta privata pubblicata, le release sigillate originali, il database effettivo e la cronologia completa delle migrazioni. Un candidato successivo deve avere esattamente lo stesso albero di migrazioni master e dei nodi della destinazione del piano. Il comando si limita a ispezionare il database; non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque che il backend e l'owner siano arrestati. `--check` esegue inoltre la normale revisione dell'infrastruttura e può rifiutare mentre un'altra operazione rimane irrisolta.

Usa la CLI del candidato per `backend upgrade --check`. Verifica i contratti del ciclo di vita dichiarati dall'owner prima di eseguire il drain o la delega; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend le segnala.

### Ripristino dopo un crash dell'execution owner {#recover-after-an-execution-owner-crash}

Un'uscita anomala dell'owner può lasciare attivi i processi delle applicazioni. Un nuovo owner non può adottarne gli handle di processo nativi e l'avvio ordinario rifiuta una ricevuta non pulita dello stesso avvio di sistema. Conserva le prove del crash e prepara un drain specifico del nodo e un rollback prima di arrestare le applicazioni superstiti.

Su macOS con launchd, o su Linux con i servizi di sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano di ripristino privato. Fornisci ogni PID registrato prima del crash di applicazioni, worker e discendenti come elenco separato da virgole, inclusi i processi non Node. Il piano vincola i cicli di vita dei processi, l'avvio dell'host, i servizi configurati, il journal del controller e la ricevuta dell'owner non pulita. Linux registra anche i cgroup configurati; macOS registra il dominio launchd, la sessione di avvio nativa, i discendenti osservati e i relativi gruppi di processi trattenuti. Il comando scrive solo record privati di piano/sigillo; non apre SQLite, non arresta servizi né invia segnali alle applicazioni. I piani modificati o legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge <absolute-plan>` richiede che le vecchie identità dell'owner siano terminate, entrambi i servizi configurati arrestati, i gruppi di proprietà osservati vuoti, ogni ciclo di vita registrato scomparso e i socket di esecuzione assenti dal kernel. Osservazioni sconosciute o incomplete, configurazione modificata, journal, sessione di avvio o piano rifiutano il ripristino. Solo un socket dell'owner dimostrato obsoleto può essere rimosso. La ricevuta originale non pulita viene archiviata; non viene mai modificata per dichiarare un arresto pulito.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e i gruppi di processi trattenuti. Gli utenti ordinari di launchd non dispongono di un contenimento equivalente ai cgroup: un processo già staccato e riassegnato a un altro padre mai registrato in quella coorte non può essere scoperto in modo affidabile. Includi i discendenti registrati in modo indipendente e verifica il drain; non trattare una ricerca per nome di processo vuota come prova. Le osservazioni native di `ps`, `launchctl`, `sysctl` e `lsof` devono tutte avere successo.

La barriera di avvio di macOS utilizza `kern.bootsessionuuid`, condivisa con l'ispezione del ciclo di vita dei processi. Il testo storico di `kern.boottime` può subire derive mentre lo stesso kernel continua a girare; un timestamp modificato non dimostra mai un riavvio. Una ricevuta legacy sporca necessita di riconciliazione esplicita anche quando il suo testo differisce. Un nuovo piano vincola l'UUID corrente preservando la ricevuta originale completa e il relativo hash. I vecchi piani basati sul testo del tempo di avvio devono essere preparati nuovamente. Le ricevute legacy genuinamente pulite restano idonee al normale avvio. Le identità legacy o malformate dei writer di log rimangono non confermate finché il rispettivo PID è attivo; la diagnostica spiega l'incertezza e il ripristino procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un lock del kernel prima di avviare le applicazioni. Linux usa `flock`; macOS usa la propria `lockf` nativa. Node mantiene il descrittore di file bloccato dopo l'uscita dell'helper; la terminazione del processo lo rilascia senza eliminare un file di lock né fidarsi di un PID obsoleto. Un record di consumo durevole impedisce inoltre la ripetizione quando la pubblicazione finale della conferma fallisce. Questi record privati proteggono da race condition accidentali e da ripristini interrotti; non costituiscono attestazioni contro un altro processo con lo stesso UID di filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime precedente privo di questo contratto di ripristino può essere ripristinato solo dopo che un sostituto ha completato un arresto genuinamente pulito. Non promettere un rollback incondizionato al vecchio binario dopo un altro crash dell'owner. L'adozione automatica di processi orfani non è implementata.

Vedi [requisiti, prima transizione e ripristino](./backend-handoff.md).

## Aggiornamenti del runtime locale {#local-runtime-updates}

`omnitron runtime` gestisce la verifica degli artefatti nativi. `omnitron runtime update`
gestisce una transizione revisionata della supervisione locale, di Console e degli stack registrati.

| Comando | Risultato |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica i file sigillati, i collegamenti, i bit eseguibili e la compatibilità dell'host senza eseguire il candidato |
| `omnitron runtime update prepare <runtime>` | Installa il candidato verificato e registra l'installazione corrente, le selezioni degli stack, l'infrastruttura e il piano di ripristino |
| `omnitron runtime update apply <digest>` | Ricontrolla e applica quell'esatto piano SHA-256 una sola volta |
| `omnitron runtime update status [digest]` | Legge la ricevuta durevole offline. Fornendo un digest verifica anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato completamente osservato come attivo senza arrestare, avviare o rieseguire un'operazione |
| `omnitron runtime update recover <digest>` | Rilascia l'ammissione interrotta prima dello spegnimento, oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Visualizza in anteprima o riprende le applicazioni posticipate dopo un aggiornamento del runtime rispetto al digest del piano registrato |
| `omnitron runtime update reserve` | Prealloca il container Console candidato senza arrestare i servizi in esecuzione |
| `omnitron runtime update discard` | Rilascia una prenotazione del container Console inutilizzata registrata da questa istanza |

Imposta `OMNITRON_UPDATE_PROGRESS=1` per emettere eventi di avanzamento delimitati da newline su
stderr durante `omnitron --json runtime update`. Per uno scope di sviluppo invariato
in un checkout Omnitron pulito, `pnpm exec xec update local-auto --status`
ispeziona la ricevuta corrente e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
visualizza in anteprima o applica il commit qualificato successivo tramite `local-sync`.

Per controllare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
Gli agenti possono usare `omnitron --json runtime update status --journal`
per leggere la ricevuta anche mentre il demone è fermo o il candidato non è disponibile.
`receipt.phaseEnteredAt` registra la prima volta in cui l'updater è entrato in ciascuna fase.
Per ottenere un percorso eseguibile verificato, richiedi `omnitron --json runtime update status <digest>`.

Esegui Xec da un checkout Omnitron pulito per preparare l'aggiornamento.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Esamina lo scope restituito, le condizioni di prontezza e le limitazioni di ripristino prima
di applicarlo. `pnpm exec xec update local-sync --review <digest>` esegue la
transizione e può riavviare le applicazioni elencate. Ispeziona
`pnpm exec xec update local-sync --status` dopo una risposta interrotta; non
ripetere un'operazione incerta. Se il candidato sta già servendo lo stato
revisionato, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
Il ripristino usa `pnpm exec xec update local-sync --review <digest> --rollback`.
La directory della cache deve essere privata per l'utente corrente. Xec riutilizza un
runtime verificato per lo stesso commit e produttore Node nativo; un checkout modificato richiede
una nuova preparazione. Nel checkout di sviluppo, individua inoltre la build di
rilascio locale completata per quell'esatto commit, piattaforma, architettura e versione di Node.
I byte vengono verificati localmente prima dell'uso, senza un'altra build, copia di archivio o
richiesta CI. Un artefatto selezionato non valido fallisce la verifica anziché eseguire
silenziosamente il fallback su una build diversa. La preparazione non attiva il runtime.

**Da Omnitron 0.4.13:** la preparazione dell'host conserva la prova del filesystem
locale al processo del proprio target verificato. Il riutilizzo controlla identità, permessi,
proprietà e tempo di modifica di ogni voce senza rileggere gli stessi contenuti. Un file,
collegamento o manifest modificato invalida tale prova; il ripristino dei vecchi byte non può riattivarla.
Un nuovo processo o una copia distinta verifica in modo indipendente. Un percorso serializzato e
uno SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia fino a quattro pacchetti indipendenti contemporaneamente. L'installazione effettua il flush
di fino a 16 file regolari insieme, poi delle directory dopo i relativi discendenti. Ogni
fase attende il proprio I/O ammesso prima di restituire un errore, e l'installazione
pubblica solo dopo che la verifica e la durabilità hanno avuto successo. Questi limiti riducono
il lavoro seriale senza modificare l'ammissione di backup, stato live o rollback.

Nelle build del repository Omnitron contenenti `1ffcb13c`, `local-stage` restituisce la
ricevuta di installazione non appena il runtime sigillato viene installato. `local-sync`
restituisce il piano preparato per la revisione. Un processo separato recupera la directory
di build temporanea. Mantieni lo stesso `OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per vedere ciascun workspace
registrato, il relativo ultimo tentativo di rimozione ed eventuali errori, oppure
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
per ispezionare e ritirare i runtime installati non referenziati sotto
`$OMNITRON_HOME/runtime/releases/` (proteggendo le 5 versioni più recenti, gli alberi
toccati di recente e i riferimenti attivi/rollback/Docker). Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. I commit locali puliti riutilizzano un
albero `node_modules` frozen verificato sotto `.runtime-build.lock`, e i controlli sullo spazio di build
rilevano automaticamente i volumi di supporto delle immagini disco macOS (alza la soglia minima
di capacità di 1/64, limitata a 1–8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).
I sottocomandi Xec di supporto all'aggiornamento includono anche `xec update revalidate`,
`xec update reattest`, `xec update deploy` e `xec update host-auto`. Il worker controlla l'identità
della directory e il lock di build prima della rimozione. Il runtime installato e la ricevuta
di aggiornamento rimangono disponibili durante tutta la pulizia.

La preparazione è di sola lettura rispetto al lavoro in esecuzione. Il suo piano indica gli esatti
tentativi di backup di proprietà locale che l'applicazione dell'aggiornamento può annullare. Ripristini,
esiti sconosciuti e operazioni senza proprietà locale confermata continuano a bloccare
l'ammissione; non vengono mai trattati come annullamenti riusciti.

Lo stato di salute dell'applicazione preparata rimane la soglia minima di accettazione fino alla
verifica finale. Su `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o di modifiche
ai processi; il piano revisionato non viene sostituito con una baseline più debole. Il solo miglioramento
preserva il digest. Altre modifiche, tra cui generazione dell'applicazione,
configurazione, ruoli e infrastruttura, richiedono comunque i controlli esistenti.
Le anteprime dell'infrastruttura con avvio a freddo validano le generazioni del gateway mantenute dal checkout del progetto
ed etichettano i rifiuti con codici `issue` tipizzati
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), così un servizio peer non integro o non verificato
viene segnalato distintamente rispetto al gateway stesso.
Ciò non rende una rotazione dei worker compatibile con un piano precedente. Vedi
[confini di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot privato di riavvio conserva il proprio digest di integrità completo. Il confronto del suo
intento di riavvio esclude solo i timestamp `loadedAt` del progetto, pertanto ricaricare definizioni
identiche non invalida un piano. Configurazione, ordine di avvio, ambiente,
selezioni di rilascio e identità di owner/inventario rimangono vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, watch dei sorgenti, definizioni
di avvio mantenute, Console e container nativi entro un'unica scadenza di 15 minuti.
Un'osservazione di avvio o prontezza esplicitamente in sospeso può stabilizzarsi entro tale
budget. Un intento modificato o una proprietà esterna causano un rifiuto immediato. Una lettura persa o
un'osservazione scaduta registra `recovery-required` senza ritirare automaticamente un
candidato potenzialmente integro. Ispeziona la ricevuta e riconcilia lo stato di servizio
completo, oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` segnala il budget scaduto in `details.timeoutMs`.
Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation`
identifica la sua fase, il motivo ed eventuale PID segnalato. Lo stesso motivo compare in
`receipt.error` quando ispezioni l'aggiornamento offline. Un'osservazione `console`
può identificare una pubblicazione di Console in sospeso. Un'osservazione `applications` può
indicare l'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest revisionato registra innanzitutto `draining`. Nelle build contenenti
`d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx
mentre la Console e le applicazioni correnti stanno servendo. Il suo ID nativo, la porta,
la configurazione e la build montata devono corrispondere al piano. La ricevuta registra quando
l'allocazione è iniziata e terminata in `consoleAllocation.target`. Una volta che la vecchia
Console rilascia il proprio indirizzo, il controller avvia quello stesso container e legge
il suo build stamp via HTTP. Una risposta Docker persa viene riconciliata rispetto all'ID registrato.

Su un'istanza macOS che esegue `d52ccdde`, launchd può terminare l'arresto del servizio
mentre il suo container nginx originale detiene ancora il nome e la porta della Console. In
quel caso l'aggiornamento segnala `The canonical Console belongs to another
allocation` e sospende l'avvio delle applicazioni. Lo stesso errore può bloccare il ripristino
su questa build. Ispeziona l'ID originale in `plan.consolePublication.containerId`,
la ricevuta di allocazione e la build servita via HTTP prima di pianificare
il ripristino assistito dall'operatore. Preserva il container esistente e la sua configurazione
finché l'identità in servizio non sia stata stabilita.

Il coordinatore compilato con `d1068168` verifica quale container detiene il
nome pubblico dopo lo spegnimento supervisionato. Rilascia il predecessore revisionato
tramite il suo ID Docker completo prima di avviare il controller selezionato. Se Docker perde
la risposta, il ripristino osserva quell'ID usando la stessa ricevuta di ritiro. Un
container diverso sul nome pubblico blocca l'operazione. Il ricontrollo di un'allocazione pronta
preserva il momento in cui è diventata pronta la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i tentativi
non completati elencati nel piano. Un tentativo già terminato viene osservato senza
rieseguirlo. Il controller
richiede quindi un certificato di ripristino recente e un intento di riavvio invariato
prima di arrestare qualsiasi processo. Un nuovo tentativo di backup o una revisione attiva modificata
richiede una nuova revisione. Il controller in servizio espone
`runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la stessa ricevuta
di aggiornamento nativa prima di ripristinare le pianificazioni e ammettere gli effetti dei backup. Le pianificazioni
salvate riprendono dopo che `accepted`, `rolled-back` o `aborted` è stato reso persistente, anche
se la risposta della CLI è andata persa. Mentre è trattenuta, un singolo observer con scope dedicato ricontrolla la
ricevuta dopo un secondo. Non cancella mai claim di backup sconosciuti né riscrive le
pianificazioni dell'operatore. `omnitron backup schedules` segnala la pausa; il suo campo JSON
`admission` include il digest/fase dell'aggiornamento o un motivo `unconfirmed` se
l'evidenza è mancante o non valida.

Se l'ammissione fallisce prima dello spegnimento, l'aggiornamento rilascia la propria pausa e registra
`aborted`; le applicazioni continuano senza un riavvio di rollback. Una conferma di rilascio
persa lascia `draining` nella ricevuta. Il ripristino di quella fase rilascia soltanto
l'ammissione dello stesso piano, senza arrestare o ripristinare le applicazioni.
`omnitron backend status` continua a segnalare tutte le attività e i blocchi al ripristino.

Anche il backend di rollback deve supportare l'avvio revisionato degli stack, a meno che ogni stack
non abbia già l'esatta revisione salvata di preservazione dell'infrastruttura. L'installazione di un nuovo
candidato non aggiunge questa capacità al runtime precedente. Per un'installazione più
vecchia, verifica prima una transizione di solo backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Dopo che tale transizione è stata revisionata e attivata, prepara nuovamente `local-sync`.
Il passaggio di solo backend preserva l'owner e le applicazioni; il piano locale successivo
copre il loro riavvio e mantiene il backend aggiornato per il rollback dell'owner.
Vedi [passaggio di consegne del backend](./backend-handoff.md) per il suo scope e contratto di ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` da `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` restituisce un controllo `assertUnchanged()` per uno
snapshot verificato del filesystem (`RuntimeArtifact`). Uno snapshot modificato invalida la
prova; non costituisce un'autorizzazione durevole per eseguire o attivare.

## Tracciare una distribuzione {#trace-a-deployment}

Apri **Projects → Deployments** e seleziona lo stack di destinazione. Abbina l'ID della release e il destinatario all'operazione che stai seguendo. Un trasferimento completato conferma soltanto la consegna. Verifica l'avvio e lo stato di salute di ogni generazione prima di chiudere la finestra.

| Fase | Comando ed evidenza |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione di Pipeline per l'emittente scelto e per i commit fissati del progetto e del framework. Esamina il file di output prima di salvare. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori di ambiente. Mantieni privato l'output. Usa `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia arrestata di PostgreSQL e MinIO sui nodi registrati. |
| Prova di migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Poi `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registro delle app revisionato su quella copia privata. |
| Test di rientro dopo le scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione associata alla release di rientro, al commit del probe e al nodo QA. Il suo passaggio QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input fissati. |
| Verifica dell'ammissione | `omnitron stack check-release <project> <stack> <release>` indica se la destinazione accetta questa release. Esamina gli eventuali elementi bloccanti prima di arrestare qualsiasi cosa. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Esamina prima l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. La sola assenza di risposta non permette di stabilire se il destinatario abbia già agito.

- Per una release selezionata, **conferma le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Fornisci il `--release`, il digest `--manifest` e il `--node-id` originali. Questo verifica le applicazioni in esecuzione senza avviarne un'altra copia.
- Per un arresto completo, **conferma l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Abbina `--operation`, `--source-node` e `--source-host` all'arresto revisionato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate dopo il fallimento di un prerequisito. Verifica l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per una fase passiva interrotta, usa `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il corrispondente comando per l'amministratore Linux è `omnitron service inspect-stage-fence`. Conserva l'osservazione e verifica l'host e le evidenze del riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o il suo equivalente locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un installer terminato in modo anomalo e il relativo lease. Ritira solo il lease revisionato sull'istanza registrata. Il passaggio interno `omnitron fleet retain-bundles` appartiene al flusso di lavoro gestito. Conserva la sua ricevuta insieme all'esecuzione.

## Ciclo di vita del demone {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il demone in background. Rileva automaticamente `omnitron.config.ts` nella directory di lavoro corrente o in qualsiasi directory superiore.

| Opzione                      | Effetto                                                             |
| ---------------------------- | ------------------------------------------------------------------- |
| `-c, --config <path>`        | Percorso esplicito di `omnitron.config.ts`                          |
| `-p, --project <name>`       | Nome del progetto iniziale (predefinito: rilevamento automatico dalla CWD) |
| `-f, --foreground`           | Esegue il demone collegato al terminale o al supervisore            |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker                    |
| `--no-watch`                 | Disabilita il file watching a livello di intero demone              |
| `--master`                   | Primo avvio: configura come master in un cluster                    |
| `--slave [host:port]`        | Primo avvio: configura come slave; indirizzo master opzionale       |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico dell'interfaccia Console      |

L'avvio in foreground restituisce il controllo al ciclo di vita del demone, non al gestore di uscita della CLI. Il processo continua a servire le chiamate RPC dopo l'inizializzazione; Titan ne gestisce l'arresto. Se il demone è già in esecuzione, un altro `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il demone: arresta in modo controllato ogni progetto gestito, stack e container infrastrutturale appartenente a questa installazione standalone. Supporta il flag globale `--json` e termina con codice diverso da zero se l'arresto fallisce o il demone non è raggiungibile.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti di build, la capacità configurata dei builder, i job attivi e in coda e il supporto per la pubblicazione su shared-store. Supporta `--json` per gate CI o di pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Elenca i job di build del controller, limitandoli facoltativamente a un `[project]` registrato. Supporta `--json` per agenti o client CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Legge un singolo job di build tramite ID, inclusi gate, avanzamento e ultimo errore. Passa `--follow` per osservare le transizioni di fase fino al completamento del job; supporta `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annulla un job di build in coda o in esecuzione tramite ID senza interferire con gli slot occupati da altri progetti. Supporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Legge la decisione di ammissione alla distribuzione per uno stack locale o remoto usando lo stesso metodo di sola lettura della finestra di distribuzione nella Console. Supporta `--json` e termina con codice diverso da zero in caso di rifiuto.

| Opzione | Effetto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: esamina un riavvio dell'applicazione sullo stesso owner e con i container mantenuti |
| `--add-application <name>` | Con `--infrastructure preserve`, esamina l'aggiunta di una singola applicazione indipendente (senza dipendenze di avvio o migrazioni) su un destinatario che supporta `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Con `--infrastructure preserve`, esamina il rientro da un'espansione a singola applicazione (passa la revisione risultante a `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ricontrolla un'esatta sorgente di sostituzione preparata |
| `--recovery-release <id>` | Esamina una release di rientro qualificata per le scritture sullo schema migrato |
| `--recovery-run <uuid>` | ID dell'esecuzione di qualificazione nativa per la release di rientro |
| `--recovery-probe <commit>` | Commit Git completo del probe di ripristino dell'applicazione qualificato |
| `--first-write` | Ispeziona le applicazioni supervisionate e l'ammissione alla prima scrittura per una migrazione additiva |
| `--verify-run <uuid>` | Rilegge una copia fisica chiusa nativa durante l'ispezione della prima scrittura |

### `omnitron ping` {#omnitron-ping}

Verifica se il demone risponde sul proprio socket. Il codice di uscita `0` indica che è raggiungibile; un valore diverso da zero indica che il demone è arrestato o non raggiungibile. Supporta `--json`.

### `omnitron kill` {#omnitron-kill}

Termina forzatamente il processo del demone locale quando `omnitron down` non risponde. Non esegue il draining controllato delle applicazioni; ispeziona successivamente i processi in esecuzione e le ricevute dell'owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra i processi della piattaforma presso il sistema operativo. In modalità resident, l'owner mantiene le applicazioni in esecuzione mentre il guardian indipendente supervisiona il backend. In modalità coupled, il demone gestisce anche i processi delle applicazioni, quindi un suo errore può interromperli. La supervisione del sistema operativo e la supervisione delle applicazioni hanno responsabilità separate.

| Comando | Effetto |
| ------- | ------- |
| `omnitron service install` | Registra la supervisione del sistema operativo; la modalità resident richiede che backend e owner siano arrestati |
| `omnitron service install --prepare` | Prepara definizioni di servizio indipendenti per owner/backend senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione installata dell'owner separatamente dal guardian/backend selezionato |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e conserva il predecessore. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. Installazione e avvio richiedono la revisione esatta. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Legge entrambe le anteprime di runtime conservate sotto l'identità di servizio Linux dedicata. |
| `omnitron service system-transition <operation>` | Supervisiona una transizione revisionata della coppia systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` accetta anche lo SHA-256 di un precedente `prepared.json` quando si sostituisce un operatore diretto incompatibile e rifiutato. |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Ispeziona o ripristina una barriera di staging passiva legacy durante una transizione di consegna di sistema Linux |
| `omnitron service recover-installation` | Ispeziona o ripristina un'installazione di servizio di sistema operativo interrotta |
| `omnitron service uninstall` | Arresta il demone supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta supervisionando il servizio e cosa riporta |

La preparazione imposta per impostazione predefinita entrambi i ruoli sul runtime sigillato selezionato. `--owner-runtime` seleziona un altro owner già installato e verificato tramite il suo SHA-256 completo. Il suo eseguibile nativo e le capacità dichiarate devono soddisfare i requisiti del backend selezionato. Installa con lo stesso hash dell'owner, lo stesso hash del backend selezionato e lo stesso ambito di servizio dopo l'arresto revisionato. Ripeti `service install --prepare` a processi arrestati per esaminare altri ruoli installati. Il piano salvato deve continuare ad appartenere alla stessa istanza, directory di esecuzione, ambito e servizi nativi; il suo ambiente privato validato viene preservato esattamente, inclusi i segreti assenti dalla shell corrente. Record salvati non validi rifiutano la preparazione. L'installazione mantiene una corrispondenza rigorosa dei ruoli sotto il lock delle operazioni di runtime e richiede processi arrestati e servizi nativi in stato quiescente; la sola assenza del PID non è sufficiente. Non arresta i servizi, non sceglie un fallback né aggiorna automaticamente le capacità di un vecchio owner. Gli aggiornamenti del solo backend utilizzano `backend upgrade` e mantengono l'owner attuale.

| Piattaforma | Ambito (`--scope user\|system`) | Cosa viene scritto |
| ----------- | ------------------------------ | ------------------ |
| macOS | `user` (predefinito per master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |
| Linux | `system` (predefinito per slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono il loro significato abituale. Un arresto controllato con `omnitron down` esce con codice 0 e rimane fermo; un crash o un `SIGKILL` termina in modo anomalo e viene riavviato (`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure` su systemd). Installare il servizio non ti toglie la possibilità di usare `down`.

In modalità coupled, il supervisore esegue lo stesso `daemon-entry.js` che `omnitron up` avvia tramite fork — un unico percorso di codice del demone con due launcher — e tale entry point mantiene una guardia PID a istanza singola, quindi i due non possono mai effettuare il bind contemporaneamente.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente aggiorna i relativi contesti esbuild esistenti prima del lancio. Un'installazione di pacchetti riparata viene risolta nuovamente anche quando i file sorgente dell'applicazione non sono cambiati. La CLI e le RPC segnalano il successo solo per le applicazioni confermate online; ispeziona un avvio non riuscito o in corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm del workspace consumer e il lockfile di distribuzione |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e lo osserva; `--stack <name>` abilita l'aggiornamento delle applicazioni locali osservate; `--reuse-only <digest>` riutilizza una build verificata senza ricostruire |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia una working tree locale arrestata sull'infrastruttura revisionata e continua l'osservazione. Aggiungi `--no-watch` per una singola esecuzione. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica gli import e mostra la sorgente attiva. Per uno stack, confronta i suoi output SDK e le generazioni correnti del proprietario con le ricevute di aggiornamento registrate. `--explain` esegue una diagnostica offline dei metadati del registry locale, revisione/albero del checkout, lockfile/input, versioni SDK risolte e `previous.identity` (`device-changed-without-uuid`; le nuove ricevute macOS associano UUID del volume APFS + inode) senza contattare il proprietario (`admission: "not-checked"`). Supporta `--json` globale. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Conferma un nuovo avvio `preserve` (o una modifica limitata ai `staticCheckoutFiles` dichiarati) su un SDK di registry accettato e invariato, senza toccare altri stack. Accetta ID di commit consumer completi in formato SHA-1 (40 caratteri esadecimali) o SHA-256 (64 caratteri esadecimali) in minuscolo corrispondenti al formato oggetto del repository. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la prossima selezione di sviluppo richiede uno snapshot di ripristino. Ometti `--check` per conservarlo mentre i consumer sono in servizio. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un avvio SDK registrato rispetto al proprietario. Ometti `--check` per confermare un avvio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer arrestati, esamina i file correnti. `--review <digest>` accetta lo stato esaminato e mantiene nella cronologia il precedente tentativo incerto. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Ripristina o prepara una transizione SDK congelata da registry revisionata con artefatti di rollback espliciti (verificando gli ID oggetto consumer SHA-1/SHA-256 completi; in una prima transizione senza ricevuta SDK precedente, può conservare una patch `@omnitron-dev/prism` committata esatta per il rollback sotto `plan.before.rollbackPatch`; imposta `OMNITRON_SDK_INSPECTION_PNPM` su un binario pnpm assoluto quando ispezioni un progetto locale peer che blocca una versione diversa di pnpm) |
| `omnitron sdk vendored` | Ripristina gli archivi SDK committati e ne verifica l'integrità del lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte dell'SDK conservati e i binding delle dipendenze senza ricostruire o installare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è locale alla macchina.
Il watcher viene eseguito in primo piano da `sdk dev`; il salvataggio della selezione non crea un watcher in background. Mantieni quel comando in esecuzione oppure riprendilo dopo l'uscita.

`recover` richiede una transizione conservata con proprietà dei file verificata e applicazioni sorgente arrestate. Con `--stack`, controlla anche lo stack locale specificato. Rifiuta di sovrascrivere modifiche non correlate o output la cui proprietà non sia stata registrata prima di una build o installazione interrotta. Il ripristino reintegra byte e binding; non riavvia le applicazioni né ne certifica la disponibilità. Ispeziona `sdk status` e lo stato dello stack revisionato prima di riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli input correnti della build Turbo, il producer Node nativo e i digest di output. Segnala una build aggiornata solo quando corrispondono al checkpoint di build salvato. Sorgenti o dipendenze modificate, una build incompleta o un checkpoint precedente richiedono `sdk dev` per ricostruire; l'ispezione non installa, non compila e non riavvia mai le applicazioni.

Per uno stack che esegue un'installazione SDK da registry confermata, `sdk status --stack` verifica anche le nuove generazioni dell'applicazione prodotte da una catena di aggiornamenti runtime `local-sync` accettati (utilizzando la baseline di sola lettura `registrySdk` allegata da `runtime update prepare` quando un `registeredPath` collegato si risolve al relativo `root` fisico e le generazioni in servizio, l'ID proprietario, l'ID di arresto conservato e l'inventario corrispondono tra prepare, admit, restore e accept). `registrySdk` funge solo da evidenza di baseline per `sdk status --stack`: non modifica mai le ricevute di installazione né autorizza la selezione, il ripristino, la riconciliazione o la migrazione dell'SDK e non può essere emesso da un piano interrotto, un rollback, un semplice stop/start, una `preservationRenewal` o un checkout modificato. Durante la conservazione dell'SDK, le righe di avanzamento segnalano i file regolari completati, i collegamenti simbolici e i MiB logici al massimo una volta ogni 2 secondi (e una volta in fase di `verify`).

L'osservazione dell'SDK utilizza Xec Loader per il monitoraggio del filesystem. A partire da Omnitron 0.4.9, le directory osservate e i file condivisi seguono il grafo dei task Turbo; gli input Turbo determinano se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi i generatori e la configurazione condivisa. Root di osservazione non supportate o illimitate producono un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono accorpate e le modifiche apportate durante una build vengono elaborate successivamente. Gli output generati e le dipendenze installate non innescano un ciclo di ricostruzione. L'annullamento chiude i watcher e attende il completamento della build attiva.
Consulta [sviluppo locale con SDK e deployment da registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un singolo repository con molti stack denominati. Registra il repository una sola volta; le configurazioni nelle sottodirectory contribuiscono con gli stack a quel proprietario. Consulta [progetti e stack](./projects.md) per la composizione e il consolidamento sicuro.

| Comando | Effetto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione possedute |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; `--registration` opzionale preserva un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto opzionale, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta `--json` globale |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Annulla la registrazione (non elimina i file) |
| `omnitron project scan` | Scansiona i bootstrap delle app e segnala i relativi requisiti infrastrutturali |

Alias: `omnitron proj` funziona allo stesso modo di `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente con nome all'interno di un progetto (valori tipici: `dev`, `staging`, `prod`). Gli stack delimitano i deployment e l'infrastruttura a un sottoinsieme delle app del progetto.

| Comando | Effetto |
| ------- | ------- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack di tutti i progetti (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgola o `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stato per singola app nello stack (e attesa opzionale di conferma del deployment remoto) |
| `omnitron stack progress <project> [stack]` | Ultima osservazione del trasferimento remoto per stack, nodo e app, inclusi il relativo ID operazione e l'eventuale ID release |
| `omnitron stack diagnose <project> <stack>` | Verifiche dei prerequisiti in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Anteprima o conferma dell'amministratore delle [osservazioni dei container preservati](#revalidate-local) (`--checkout-restart` collega un backend locale precedente al ripristino da riavvio del gateway di checkout). Lascia le applicazioni ferme o in esecuzione così come trovate. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Anteprima o conferma dell'amministratore di un [ricaricamento Lua del gateway locale](#reload-local-gateway) su uno stack locale in esecuzione da working tree con container preservati (`--revalidate` verifica dopo un riavvio di Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Esamina una modifica al gateway locale dopo un avvio a freddo senza avviare le applicazioni.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Recupera una release mancante dallo store configurato, verifica l'ammissione del target e prepara gli archivi su uno stack locale o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Avvia lo stack. Una release esplicita diventa la selezione locale durevole. Gli avvii successivi la riutilizzano. Con `--infrastructure preserve`, `--add-application` / `--return-expansion` applicano o annullano un'espansione a singola applicazione. |
| `omnitron stack start <project> <stack> --working-tree` | Avvia uno stack locale fermo dai sorgenti registrati e cancella la selezione della release. Gli stack solo release rifiutano questa opzione. |
| `omnitron stack resume <project> <stack>` | Ripristina la release mantenuta sui nodi in seguito a un arresto confermato del cluster. I risultati parziali o non confermati escono con codice diverso da zero. Ispeziona ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. Il comportamento predefinito arresta le applicazioni e i container, mantenendo i volumi. Aggiungi `--keep-infrastructure` per arrestare le applicazioni preservando i container e la proprietà. Usa la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli di runtime (container, porte) |

Un arresto di manutenzione per le sole applicazioni disabilita anche la ripresa automatica delle applicazioni e preserva la release selezionata. Un riavvio del backend o dell'owner non la riavvia; usa un comando esplicito `stack start`. Entrambe le modalità di arresto condividono le stesse autorizzazioni, revisione, barriera di esecuzione e ricevute per nodo. Un nodo remoto legacy che non è in grado di confermare il mantenimento blocca la preparazione anziché ricevere un fallback distruttivo. Vedi [arresti confermati degli stack](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container sono nuovamente in stato healthy ma la loro generazione osservata è cambiata, un amministratore può esaminare le evidenze sul backend in esecuzione. Ciò richiede uno stack locale registrato che possieda la propria infrastruttura, un'allocazione mantenuta e un'approvazione esistente per l'avvio con preservazione.

```bash
omnitron --json stack revalidate sample dev
```

Confronta il progetto, lo stack, gli ID dei container e le modifiche nell'anteprima. Ispeziona `data.launch` prima di decidere se confermare.

| Cosa è cambiato? | `data.launch` | Effetto della conferma |
| --- | --- | --- |
| L'approvazione corrisponde ancora | `unchanged` | L'approvazione di avvio salvata rimane valida. |
| Differisce solo l'osservazione nativa | `renew` | Omnitron rinnova l'approvazione usando tale osservazione. |
| L'avvio precedente non può essere riprodotto dalle nuove evidenze | `separate-review-required` | Il monitoraggio riceve la nuova osservazione. L'avvio salvato rimane invariato. |

Se l'avvio richiede una propria revisione, ispezionalo con `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Per confermare, passa il valore esatto di `data.digest` a `omnitron stack revalidate sample dev --review <digest>`. Questo ispeziona nuovamente i container. Un container sostituito o una modifica a owner, configurazione o binding di ingress blocca la conferma. Nessuno dei due passaggi avvia le applicazioni, effettua il provisioning dei container, seleziona una release o esegue migrazioni.

### Ricaricamento di un modulo Lua del gateway locale {#reload-local-gateway}

Su uno stack locale da working tree in esecuzione, di proprietà indipendente e con un container gateway preservato, un amministratore può esaminare e ricaricare un singolo file `lua/*.lua` esistente (permessi `0644`) modificato tra due commit Git distinti di 40 caratteri, senza arrestare le applicazioni né sostituire il container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'anteprima legge entrambi i commit dagli oggetti Git locali, verifica che HEAD, l'indice Git e i file montati attivi corrispondano a `--to`, convalida i quattro mount in sola lettura del gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) e restituisce `operation: "reload"` (oppure `"adopt"` quando un ricaricamento precedentemente confermato attende solo la riconciliazione del monitor) insieme a un `digest` SHA-256 di 64 caratteri. Conferma con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Il ricaricamento testa la configurazione di OpenResty, registra una ricevuta privata di intento in `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, invia un segnale `HUP`, attende i worker sostitutivi sotto lo stesso processo master e rinnova l'approvazione di avvio salvata solo quando `launch` è `renew`. Se la conferma RPC va persa durante la conferma, la CLI esce con codice diverso da zero e `outcome: "unknown"` senza riprovare automaticamente; ispeziona lo stack ed esegui nuovamente l'anteprima prima di intraprendere un'altra azione.

Per uno stack locale disabilitato, usa `--retained-stop <uuid>` con l'arresto `--keep-infrastructure` attualmente completato (un arresto a freddo del gateway in cui non è in esecuzione alcun monitor attivo dell'infrastruttura imposta `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` e richiede una conferma indipendente dell'inventario più un `--review <digest>` esplicito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` sono reciprocamente esclusivi e `--retained-stop` deve essere un UUID v4 in minuscolo. Verifica ogni ID di container mantenuto, l'ora di avvio e l'hash Lua. Mantieni gli stessi commit e lo stesso UUID di arresto quando aggiungi `--review <digest>`. L'anteprima e la conferma riportano `savedStart: null` e `launch: "separate-review-required"`. Le applicazioni restano ferme. La ricevuta del gateway non autorizza un SDK, un backup o una migrazione del database.

### Riavvio con infrastruttura preservata {#restart-with-preserved-infrastructure}

Per una release mantenuta, ispeziona l'avvio con preservazione prima dell'esecuzione:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Dopo l'arresto esaminato, usa il digest restituito per quello specifico avvio:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

L'avvio con preservazione riverifica l'ammissione della release e le evidenze native dell'infrastruttura. Salta il provisioning, la configurazione, le migrazioni, i caricamenti statici e il provisioning dell'ambiente; una mancata corrispondenza rifiuta l'avvio. Una modifica al runtime o al percorso installato può invalidare il digest precedente, richiedendo una nuova revisione.

`stack stop --keep-infrastructure` seleziona in modo durevole la policy di preservazione. Un avvio semplice o un avvio automatico non può sostituirla silenziosamente con la riconciliazione. L'opzione esplicita `--infrastructure reconcile` è un'operazione di provisioning, configurazione e migrazione esaminata separatamente. Vedi [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership) per i limiti di responsabilità.

Prima di un primo avvio o dopo la modifica di un ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Lo stesso report appare in **Stacks → Diagnose** nella Console. L'output JSON include `checkedAt`, `durationMs`, `status`, `checks` strutturati e la copertura `deferred` esplicita. Il codice di uscita `0` indica che le verifiche dei prerequisiti sono state superate, eventualmente con creazione/download pianificati; `1` indica che sono stati rilevati blocchi; `2` indica che le evidenze sono incomplete o che la richiesta non è riuscita. Una verifica dei prerequisiti riuscita non certifica le migrazioni del database né l'avvio delle applicazioni. Non viene eseguito alcun provisioning né alcuna migrazione.

Le verifiche locali di Docker includono la proprietà dichiarata dei container, le modifiche alle specifiche, lo stato di salute, la disponibilità di immagini e volumi con nome, i bind mount e i conflitti delle porte dell'host. Le verifiche sull'host di destinazione remoto rimangono esplicitamente incomplete; `infra inspect` e `node check` forniscono evidenze complementari. La configurazione del progetto è la configurazione caricata dal daemon; ricaricala dopo aver modificato i file di configurazione del progetto.

### Spostamento di uno stack fermo su un nodo revisionato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce le dichiarazioni portabili di deployment sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione pubblica dell'host e i digest delle unità per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni dell'host esaminate usando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i subaddress Monero mainnet emessi rispetto a un wallet utilizzando impronte salate lette dallo standard input. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Esamina la release e il destinatario di uno stack fermo. Passando il digest restituito a `--review` si registra tale posizionamento (conferma gli avvii con `stack confirm-start --journal-run <ids...>`). |

Una decisione di posizionamento identifica la destinazione. Verifica lo stato di salute del runtime e i dati delle applicazioni dopo l'avvio. [Ciclo di vita delle release](./releases.md)

## Ciclo di vita delle app {#app-lifecycle}

`omnitron watch` controlla l'osservazione dei sorgenti per una singola applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione (che stampa `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` per sospenderla mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per le modifiche future.

Questi comandi accettano un argomento `[app]`. Senza specificare un'app,
operano su **tutte** le app gestite.

`start`, `stop` e `restart` producono solo output testuale e rifiutano `--json` e
`OMNITRON_OUTPUT=json` prima di avviare un'azione. Usa `omnitron list --json`
per un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------- |
| `omnitron start [app]` | Avvia un'app specificata per nome tramite il demone in esecuzione. Un avvio esteso all'intera flotta può anche avviare un demone arrestato. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica in sequenza i processi figli supervisionati per un'applicazione bootstrap specificata per nome, fermandosi al primo errore di un figlio, cambio di identità o timeout di salute di 30 secondi. Le applicazioni classiche vengono riavviate. Il comando collettivo attuale invoca un riavvio completo. |

Usa un nome completo dell'applicazione come `omnitron start project/test/api` o `omnitron stop project/test/api` per limitare la richiesta a un singolo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di avvio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede all'operatore di selezionare il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal progetto e dallo stack corrispondenti. Se un avvio con nome specificato non riesce a raggiungere il demone, termina con un errore. L'avvio del demone con `omnitron up` può avviare anche gli stack configurati. Usa `omnitron stop all` per indirizzare tutte le applicazioni gestite. Queste operazioni richiedono un demone reattivo. Conferma sempre lo stato osservato dell'applicazione con `omnitron list --json` dopo un messaggio di demone non disponibile o una connessione interrotta, invece di riprovare alla cieca. Usa `omnitron down` per un arresto esplicito del demone.

Uno `stop` con nome specificato controlla il gruppo di processi corrente; **non** rende persistente
l'esclusione di un'applicazione in uno stack abilitato. Un successivo avvio dello stack o un ripristino al boot
può avviare nuovamente quell'applicazione. Non considerare una ricevuta di arresto riuscita come
una garanzia che una porta o l'identità di un carico di lavoro resti disponibile per una sostituzione.
`stack stop` registra un'intenzione durevole per **l'intero stack**; non sostituisce
l'esclusione di una singola applicazione mentre le altre applicazioni sorelle restano attive. Il
[contratto dell'owner con ambito](./backend-handoff.md#owner-compatibility) fornisce la
barriera di livello inferiore, ma il ciclo di vita pubblico per singola applicazione non espone ancora
tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------- |
| `omnitron list` (alias `ls`) | Una riga per app, poi una per ciascun processo della topologia |
| `omnitron status` | Panoramica dell'intero demone (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione risolta dell'ecosistema |
| `omnitron init [--force]` | Scrive uno starter nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma oppure `--force` esplicito. |
| `omnitron init --existing --check` | Visualizza in anteprima le dichiarazioni dei framework e la configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota per applicazione e stack ai fini della registrazione. |

L'annullamento del prompt di sovrascrittura con Ctrl+C preserva la configurazione esistente e termina con stato `130`. La sostituzione non interattiva richiede `--force`. A partire da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano funzionalità indipendenti per un nuovo [starter di progetto](./projects.md#choose-a-project). Per i workspace esistenti, segui la [guida alla registrazione](./projects.md#bring-an-existing-project).

**Lettura delle righe figlie di `omnitron list`.** Ogni riga indentata è
una voce della topologia di processo dell'app e due delle sue colonne esprimono
qualcosa che un singolo numero non può dire.

Una voce di pool — che dichiara `instances > 1` — esegue diversi
processi e la riga stampa uno dei relativi PID, quindi mostra anche
il conteggio dei worker attivi: `transform (worker) ×2`. Quando tale conteggio
si è discostato da quanto dichiarato dalla topologia viene mostrato come `×1/2` in
giallo; `doctor` segnala lo stesso scostamento come anomalia.

`RST` mostra `-`, non `0`, quando nulla tiene il conteggio dei riavvii di quella riga.
Il supervisor mantiene un conteggio dei riavvii per ciascun processo figlio e un pool non è un
figlio del supervisor, quindi per una riga di pool la risposta corretta è che non è
tracciato. `0` farebbe apparire identici "mai riavviato" e "non conteggiato".

`UPTIME` è il tempo di attività del processo di cui la riga stampa il PID,
non quello dell'app. Un figlio riavviato un'ora fa sotto un'app attiva
da una settimana mostra un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector con limiti della sezione **System** della Console. Un nodo specificato per nome viene interrogato attraverso la mesh autenticata. Il JSON include il target, la tempistica di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per i guasti dei singoli collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio host troppo avanti. Il JSON contiene comunque tutte le misurazioni riuscite.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, tutte le applicazioni segnalate online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout di trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia dei deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi indipendenti di owner e guardian del backend. Consulta la sezione sulla [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per preparazione, ripristino da crash, ambito di sistema e limiti in caso di guasto dell'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Segue i log in coda. Ometti `[app]` per leggere il log del demone stesso.

| Opzione | Effetto |
| ------- | ------- |
| `-f, --follow` | Trasmette in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Severità minima tra `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
| `-g, --grep <pattern>` | Filtra tramite regex sul messaggio |
| `--file` | Legge dai file di log (fallback automatico quando il demone è offline) |
| `--status` | Mostra lo stato dell'acquisizione locale, della coda durevole e del commit su database |
| `--node <name-or-id>` | Legge i record replicati da un nodo remoto registrato; non effettua mai il fallback sui file locali |

Usa l'handle completo dell'applicazione per la diagnostica in produzione:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` risolve un nome nodo o un prefisso ID univoco tramite il registro e utilizza
lo stesso contratto `OmnitronLogs.streamLogs` della Console. `--node` e `--file`
si escludono a vicenda. Ometti `--node` per la macchina locale. L'output JSON registra
la sorgente e il nodo; un risultato vuoto non dimostra che non sia avvenuta alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard interattiva da terminale che mostra in tempo reale lo stato per singolo processo, CPU, memoria RSS
e conteggi dei riavvii. Premi `q` per uscire; rifiuta `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Report composito sullo stato di salute di demone e applicazione dagli indicatori `titan-health`.
Ometti `[app]` per il riepilogo completo del demone; supporta `--json` e termina con codice diverso da zero
quando lo stato complessivo è degradato o non integro.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Istantanea di CPU, memoria, latenza, contatori RPC correnti e conferma
dell'archiviazione delle metriche (`storage.status`). Supporta `--json`.

| Opzione | Effetto |
| --- | --- |
| `--local-postgres-waits` | Ispeziona le attese aggregate, i contatori delle tabelle, `databaseBytes` dell'intero database, le dimensioni delle relazioni (`metrics_samples`, `logs`, `sync_ingested`) e le dimensioni/scansioni degli indici di `metrics_samples` usando il profilo PostgreSQL locale del control plane |

### `omnitron telemetry reset` {#telemetry-reset}

Gli amministratori possono reimpostare metriche e log operativi separatamente dalla CLI o dalla Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Gli amministratori possono visualizzare in anteprima la dimensione della cronologia selezionata con `--dry-run` (impostazione predefinita). `--scope` accetta `metrics`, `logs` o `both`. `--review` e `--receipt` richiedono un UUID v4 in minuscolo e non possono essere combinati tra loro né con `--dry-run`; i flag `--scope`, `--review` o `--receipt` duplicati e gli argomenti posizionali in eccesso vengono rifiutati. Un reset elimina definitivamente tale cronologia per tutte le applicazioni nel database PostgreSQL del controller (`public.metrics_samples` e/o `public.logs`), comprese le copie sincronizzate. I record di audit, le ricevute di sincronizzazione, i file di log, i backup e i database remoti rimangono intatti. Dopo il reset possono comparire voci in coda o nuove voci.

Conferma una sola volta con `--review <uuid>` nella stessa sessione e nello stesso ambito entro due minuti. Gli errori di validazione pre-avvio segnalano `outcome: "not-started"`. Se la risposta di conferma va persa, la CLI termina con stato `1` e restituisce `{ scope, outcome: "unknown", receiptCommand }`; ispeziona `--receipt <uuid>` con lo stesso ambito invece di ripetere il reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata e la disponibilità HTTP/TCP.
Un processo attivo o un HTTP 200 non può prevalere su un controllo applicativo fallito. Senza il nome di
un'app, include ogni applicazione locale e infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per lo stesso report strutturato. Sia la modalità
leggibile dall'utente sia quella JSON terminano con stato 1 quando qualsiasi controllo risulta degradato o non integro;
l'output JSON conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Esegue la scansione dei container Docker locali e degli host SSH registrati tramite
`OmnitronDiscovery.scanAll` per individuare processi e container gestiti da Omnitron
non ancora tracciati nel registro. Utile quando si adotta una flotta esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in esecuzione. Il nome
del processo è obbligatorio; le applicazioni classiche e i processi singleton non possono essere ridimensionati.
Il conteggio deve essere un intero sicuro positivo. Un pool fisso accetta valori da 1 fino a
`maxInstances` configurato (la dimensione dichiarata quando non è configurato alcun massimo).
Un pool automatico mantiene la dimensione iniziale dichiarata come minimo e utilizza il
massimo configurato, oppure quattro volte la dimensione iniziale se omesso.

Questo modifica l'appartenenza a runtime fino al riavvio. Non riscrive la configurazione
dell'applicazione; il riavvio ripristina la dimensione dichiarata e lo scaling automatico rimane
attivo. Il risultato riporta il conteggio osservato per il pool selezionato. Per gli agenti,
`omnitron --json scale <app> <count> --process <name>` restituisce la richiesta,
l'osservazione e `lifetime: "until-restart"`. Se una richiesta inviata scade o
il suo esito è sconosciuto, ispeziona quel pool prima di riprovare.

L'owner deve annunciare `processPoolResize@1`. Un owner precedente rifiuta la richiesta
senza modificare l'applicazione. L'aggiornamento del solo backend non aggiunge questa
funzionalità a un owner in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un'unica scansione dell'intera installazione, che segnala i problemi insieme alle
evidenze che li identificano e al comando per risolverli.

Legge direttamente il database anziché passare dal demone,
perché un demone il cui schema è andato perso continua comunque a rispondere
perfettamente alle RPC.

**Cosa esamina.** L'`id` di ogni riscontro inizia con l'area da cui
proviene, quindi questa tabella corrisponde esattamente all'elenco usato nell'output:

| Area | Cosa controlla |
| ---- | -------------- |
| `daemon` | Se risponde, quanto velocemente, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | App gestite e relativi sottoprocessi, e le porte dichiarate rispetto alle porte su cui rispondono |
| `disk` | Spazio libero sul filesystem dell'istanza e stato di salute di RAID o NVMe su Linux. [Ispezionare un avviso di archiviazione](./diagnostics.md#host-storage-health). |
| `infra` | Container dell'infrastruttura, freschezza delle relative probe native (`infra.health-probe`), margini di capacità di archiviazione/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), porte pubblicate e container scollegati dallo stack |
| `db` | Raggiungibilità, tabelle necessarie al demone, migrazioni in sospeso e dimensione/bloat delle tabelle su `public.logs` e `public.metrics_samples` (inclusa l'età della riga più vecchia e l'indicazione di visualizzare l'anteprima con `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sorgenti più recenti rispetto al relativo output di build, sorgenti mai compilati e un demone più vecchio della build che sta eseguendo |
| `webapp` | Se la console viene servita e se il suo proxy raggiunge il demone |
| `logs` | Un messaggio che domina gli errori della giornata; ripetizioni dominanti quando nessun singolo messaggio prevale; righe memorizzate due volte; un'operazione ritentata senza limiti |
| `alerts` | Regole di avviso abilitate la cui espressione non può mai attivarsi |
| `metrics` | Se stanno arrivando rilevazioni di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file anziché dal demone |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il demone è raggiungibile dall'esterno di questo host |
| `doctor` | Un controllo che è fallito autonomamente, in modo che una lacuna non passi mai sotto silenzio |

| Opzione | Effetto |
| ------- | ------- |
| `--json` | Output leggibile dalla macchina (vedi sotto) |
| `--volumes-only` | Ispeziona su richiesta i volumi montati (raggruppati per impronta del socket, dispositivo e ID del filesystem, rilevando `capacityVaries`) |
| `--compare-volumes <file>` | Confronta le osservazioni correnti dei volumi montati con uno snapshot JSON salvato tramite `--volumes-only` |

Il codice di uscita è `1` quando almeno un riscontro ha severità `error`, quindi
funziona come gate CI.

**Cosa significa «nessun problema trovato».** Un controllo che non può essere eseguito viene
segnalato separatamente rispetto a uno che è stato eseguito e non ha trovato nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca cinque controlli e un
demone che non risponde ne blocca sette. Senza quella sezione, una
lacuna silenziosa e un risultato pulito producono lo stesso output, pur indicando
all'operatore direzioni opposte.

Con `--json` la stessa distinzione è espressa da due campi:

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

`ok` significa «non è stato trovato nulla»; `complete` significa «è stato
esaminato tutto». Un gate che legge solo `ok` non può distinguere un'installazione
integra da una non esaminata.

I riscontri hanno un `id` stabile — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e così via. Una voce `skipped` indica l'`id`
con cui il controllo avrebbe segnalato il riscontro, oppure `prefix.*` quando un controllo
ne segnala diversi.

Vale la pena conoscere `project.config-unloadable` prima di averne bisogno:
il demone rifiuta di avviarsi con una configurazione che non riesce a caricare,
anziché avviarsi senza app, quindi questo riscontro corrisponde a ciò che un
`omnitron up` fallito nella directory di quel progetto avrebbe segnalato. Il
controllo legge direttamente i file anziché interrogare il demone, perché un
demone che mantiene in memoria una configurazione caricata ore prima non può sapere che il
file è stato modificato nel frattempo.

### `omnitron storage roots` {#omnitron-storage-roots}

Visualizza in anteprima o salva le identità dei filesystem locali dell'istanza (`device` + `inode`) per
le prenotazioni batch opzionali dello storage del controller (inizializzabili tramite
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Aggiungi `--native` per puntare direttamente all'host locale nativo. Su un demone
master gestito con radici virtuali configurate, queste radici attivano anche la
[protezione delle riserve per le metriche del controller](./observability.md#virtual-host-reserve-protection).
Consulta [Radici di storage e prenotazioni batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app — servizi esposti, suddivisione della
memoria, richieste in sospeso.

| Opzione | Effetto |
| ------- | ------- |
| `--graph` | Visualizza il grafo live delle dipendenze DI invece di memoria/servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un singolo token + la relativa chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinito `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono interpretati come JSON quando hanno l'aspetto di JSON, altrimenti
come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'applicazione (dopo l'unione degli override
di progetto, stack e per singola app) con i valori dei segreti oscurati per impostazione predefinita. Supporta
`--json`.

| Opzione | Effetto |
| --- | --- |
| `--reveal` | Mostra i valori dei segreti in chiaro (solo `admin`; chiama `OmnitronDaemon.revealEnv` e registra una voce nell'audit trail) |

## Demoni remoti {#remote-daemons}

Usa gli stessi [controlli di ruoli e processi](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Rimuove la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias\|uuid> [--health]` | Ispeziona i ruoli in esecuzione, le osservazioni dell'owner e i processi applicativi per alias o UUID esatto del nodo registrato (passa `--health` per includere lo stato di salute attuale di demone/app con codici di errore delimitati) |

## Operazioni sulla flotta {#fleet-operations}

Aggrega su tutti i nodi remoti (e sul demone locale).

| Comando | Effetto |
| ------- | ------- |
| `omnitron fleet status` | Stato complessivo della flotta |
| `omnitron fleet health` | Salute complessiva della flotta |
| `omnitron fleet metrics` | Metriche aggregate della flotta |
| `omnitron fleet list` | Elenca i membri della flotta con freschezza dell'heartbeat e revisioni attive del blocco di posizionamento |
| `omnitron fleet drain <member-id> [--apply]` | Mostra l'anteprima (predefinito) o applica un blocco di posizionamento sull'endpoint esatto; i processi in esecuzione restano attivi |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Mostra l'anteprima o rimuove un blocco di posizionamento quando il membro ha un heartbeat recente (`<= 30s`) e una revisione corrispondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Mostra l'anteprima o rimuove un blocco di posizionamento su un membro offline e lo contrassegna come offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica un pool locale di asset statici pubblicato in precedenza rispetto ai byte fissati di richiesta e ricevuta |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Osserva una transizione diretta del sistema Linux senza arrestare i carichi di lavoro |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Guida o ispeziona una transizione del sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Per un sistema Linux registrato, segui [consegna e transizione](./cluster.md#linux-system-delivery).
Per gli asset applicativi, consulta [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------- |
| `omnitron cluster status` | Autorità confermata, motivazione, freschezza del lease, epoca e operazioni isolate per destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente come amministratore |

Le operazioni sul cluster richiedono `cluster.enabled: true` nella
configurazione del demone.

## Segreti (cifrati a riposo) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------- |
| `omnitron secret set <key>` | Memorizza un segreto tramite input nascosto da terminale o stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decifrato |
| `omnitron secret list` | Elenca tutte le chiavi (valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializza o ruota atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro `0700`) da un segreto JSON del vault `{ "user", "password" }` per i [controlli di salute JSON-RPC delimitati](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` si connette al controller locale attivo selezionato,
esegue una lettura dal vault, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e
i token delle credenziali ASCII stampabili (rifiutando `"`, `#`, `\` e `:` in `user`),
serializza i writer concorrenti tramite una directory di staging `.{name}.pending` con permessi `0700`,
esegue `fsync` sul file e sulla directory padre e rinomina atomicamente `health.netrc`
nella destinazione finale. Rifiuta collegamenti simbolici, hardlink, file non gestiti, permessi/UID errati o
dimensioni > 4096 byte; un writer interrotto lascia `.{name}.pending` bloccando nuove
sincronizzazioni finché l'operatore non verifica l'uscita e ripulisce lo staging. Monta la directory
padre in sola lettura nel container invece di associare direttamente il file.

Il demone archivia una busta cifrata nel proprio state store SQLite; il precedente
`~/.omnitron/secrets.enc` è una sorgente di migrazione legacy. Un demone in esecuzione detiene
le scritture sul vault. Una scrittura RPC rifiutata non ripiega mai sulla modifica dei suoi file.

Ometti il valore per inserirlo senza eco nel terminale oppure forniscilo da una sorgente
sicura su stdin. L'input è limitato a 64 KiB; un eventuale LF o CRLF finale viene rimosso.
L'input vuoto e sorgenti posizionali/`--stdin` in conflitto vengono rifiutati. I valori
posizionali restano compatibili, ma emettono un avviso perché la cronologia della shell e gli argomenti
del processo possono esporli. `secret get` stampa intenzionalmente il valore; usalo
solo quando tale output è voluto.

Mantieni i riferimenti nella configurazione del progetto, ad esempio
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano
quale applicazione riceve il valore. Non inserire credenziali nei file sorgente,
nei bundle frontend o negli argomenti dei comandi. La cifratura a riposo non elimina la
necessità di proteggere la passphrase del vault, i backup dello stato e l'account dell'host.

Il deployment remoto invia la configurazione risolta e l'ambiente di migrazione tramite
il canale stdin SSH di Xec, anziché incorporare le credenziali negli argomenti dei comandi.
Il lease di deployment esistente continua a delimitare tali operazioni. La configurazione del nodo
viene materializzata in file privati (0600) in modo che le applicazioni possano riavviarsi indipendentemente
dal controller; un amministratore di quell'host può leggerla. L'output della migrazione
utilizza il redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare
direttamente i valori dei segreti. Le migrazioni fallite o interrotte non vengono ritentate
automaticamente: ispeziona il relativo registro prima di decidere se eseguirle di nuovo.

## Distribuzione {#deployment}

### Distribuzione del progetto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` esegue una pipeline di distribuzione a singolo passaggio
registrata (verificata rispetto a `OMNITRON_DEPLOYMENT_TARGET` — vedi
[Verifica di una ricevuta di distribuzione](./releases.md#deployment-target)) oppure una sostituzione
nativa revisionata di una release immutabile:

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

Puoi anche distribuire o eseguire il rollback di una release compilata direttamente tramite
`omnitron stack start <project> <stack> --release <id>`. Il ritorno a una release
precedente utilizza lo stesso flusso di lavoro revisionato con l'ID precedente. Per uno stack locale,
vedi [Fissare uno stack locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` sono rifiuti mantenuti: terminano
con codice diverso da zero senza modificare le applicazioni perché il loro precedente percorso per-app non poteva
né installare una versione richiesta né ripristinare un artefatto precedente. Anche le
corrispondenti mutazioni RPC rifiutano l'operazione prima di apportare modifiche al database o ai processi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefatto applicativo senza distribuirlo né avviarlo. Per compilare una release
con commit sorgente, manifest e gate, usa `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per ogni container Tor su questa macchina,
oppure restringe la ricerca a un singolo `[project]` e `[stack]`. Supporta il flag globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruttura {#infrastructure}

Gestisce i container di infrastruttura (Postgres / Redis / MinIO /
personalizzati) di cui è stato effettuato il provisioning in base a `omnitronConfig.infrastructure` di ciascuna app.

| Comando | Effetto |
| ------- | ------- |
| `omnitron infra up` | Effettua il provisioning e avvia tutti i servizi di infrastruttura |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente preservandone i volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host, oppure risolve uno stack registrato e ne mostra i container locali o le osservazioni remote per nodo. [Lettura dell'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log di uno o di tutti i servizi di infrastruttura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue una query SQL una sola volta. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisiona (`--dry-run`), esegue (`--review` + `--request-id` dopo aver arrestato le app con `--keep-infrastructure`) o ispeziona (`--status`) le migrazioni tramite il proprietario dello stack registrato (`OmnitronProject`); aggiungi `--release <id> --ledger <file>` per le migrazioni di release locali preparate con ledger per programma. Senza `--stack` su un ecosistema standalone, esegue gli script `pnpm run migrate` del workspace in ordine di dipendenza. Vedi [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container posseduti utilizzando i relativi volumi esistenti. |

Le mutazioni dirette dell'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack con nome, utilizza il ciclo di vita di progetto e stack per effettuare il provisioning o rimuovere i container. Un nodo registrato richiede l'ammissione tramite il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la proprietà e utilizzano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------- |
| `omnitron pipeline check <file>` | Valida offline una definizione JSON e il relativo grafo delle dipendenze |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline show <id>` | Ispeziona una definizione e la sua revisione corrente |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON, oppure sostituisce la sua revisione esaminata senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Rende persistente una richiesta revisionata stabile senza eseguirla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Acquisisce e avvia una sola volta una richiesta preparata |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Prosegue da un checkpoint revisionato senza rieseguire il lavoro già completato |
| `omnitron pipeline reconcile <runId>` | Ispeziona le ricevute di avvio remote senza inviare nuovo lavoro |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Ispeziona passaggi, tentativi, stato, output conservato e verifica opzionale della ricevuta della shell |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende il termine dell'esecuzione gestita |

Tutti i metodi RPC delle pipeline richiedono il ruolo `admin`. I parametri sono dati, non sostituzioni di codice sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero per il comando di stato. Vedi [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------- |
| `omnitron backup create [database]` | Esegue il backup di un database o, senza argomenti, di tutti i database degli stack di cui è stato effettuato il provisioning locale |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto corrente degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Esamina i database degli stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del daemon su questo host |
| `omnitron backup list` | Elenca i backup con il rispettivo ID, stack, target e bucket |
| `omnitron backup restore <id>` | Ripristina sull'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un database, `all` (tutti i database) o un passaggio `full` |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, il loro ultimo esito e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per omettere un database locale da un passaggio ricorrente `all` o `full`, configura una
[esclusione di database pianificata](./configuration.md#scheduled-database-exclusions)
sul daemon proprietario della pianificazione. `omnitron backup schedules` identifica
i database disponibili solo per il backup manuale. Il relativo output JSON include le
`scheduledDatabaseExclusions` caricate e gli `excludedDatabases` di ciascun passaggio. Un comando manuale
`omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Usa il progetto e lo stack espliciti per i backup delle risorse. L'infrastruttura mantenuta
mentre i writer dell'applicazione sono fermi rimane indirizzabile. Il daemon verifica
la titolarità del container e ne utilizza l'ID immutabile. L'indice degli archivi registra il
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

Un passaggio `full` segnala ciascun target in modo indipendente, inclusi gli inventari dei bucket non dichiarati
e gli errori. Copre le risorse di cui è stato effettuato il provisioning sul daemon ricevente;
non contatta automaticamente i daemon remoti. L'inventario dei bucket MinIO proviene
dai `buckets` dichiarati dello stack. L'acquisizione esplicita di un artefatto può indicare un altro
bucket sullo stesso servizio di cui è stato effettuato il provisioning.

I contenuti degli oggetti vengono trasmessi in streaming attraverso la pipeline di backup condivisa con concorrenza limitata.
Ciascuna operazione possiede una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi sull'host. Uno snapshot viene pubblicato solo dopo il trasferimento e la convalida
dell'archivio. Modifiche all'inventario durante la copia, nomi di oggetti non supportati e nomi
che collidono su un filesystem portabile causano un errore esplicito.

Questi archivi di oggetti preservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Un passaggio completo non è uno snapshot atomico tra i servizi.
Metti in quiescenza i writer quando è richiesta la consistenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare i writer.

I dump dei database utilizzano un file di staging privato e una scadenza unica per il processo locale,
la compressione, le scritture su file e la pubblicazione. Il budget predefinito per il trasferimento del database è
di 30 minuti per dump o ripristino. Configuralo su ciascun daemon, come descritto in
[criteri di backup del database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory che lo contiene vengono sincronizzati prima che venga confermata una pubblicazione riuscita. Se la pubblicazione
o l'indicizzazione non possono essere confermate, viene mantenuta una destinazione completa e l'errore
indica il file e l'incertezza. Ispeziona quel percorso e l'indice dei backup prima
di ripetere l'operazione.

I record storici `.meta.json` vengono rimossi solo dopo che l'indice SQLite conferma in modo durevole
la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o una
rimozione non riuscita del file mantiene l'origine per un tentativo successivo. Ciò protegge l'indice;
non verifica che un archivio possa ripristinare i dati della propria applicazione.

Richieste fallite, acquisizioni parziali e un passaggio di acquisizione vuoto restituiscono un codice di uscita CLI
diverso da zero. Le mutazioni di ripristino e pianificazione richiedono una conferma positiva.
I comandi di lettura distinguono i dati diagnostici mancanti da un indice vuoto e mostrano comunque
gli stack non coperti quando non esistono backup o pianificazioni. Un passaggio pianificato precedentemente fallito
rimane come avviso in una query di stato altrimenti riuscita.

`omnitron backup schedules` riporta il budget effettivo di trasferimento del database e
`databaseFreshness` (`source: 'postgres-index'`, che suddivide i database PostgreSQL locali
inventariati in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, oltre a `unreachableStacks` e `inventoryIncomplete`,
inclusi anche in `omnitron backup list`) accanto
alle pianificazioni e ai loro ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto costituisce un'operazione fallita, mai un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file di avvio personali di `psql` e si fermano al primo errore SQL.
Né un errore SQL né un timeout annullano le istruzioni già applicate al
target: il ripristino non è una singola transazione. Mantieni fermi i writer e
ispeziona la destinazione prima di decidere se eseguire nuovamente il ripristino o recuperare
in altro modo.

L'uscita di un client Docker locale non dimostra che il comando all'interno del container sia
terminato. La pipeline segnala una pulizia irrisolta anziché dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo daemon;
i trasferimenti S3 e gli archivi Tor hanno limiti separati. Non sono implementati override per singolo database
né la terminazione verificata delle esecuzioni in-container.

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
`cancel` chiede al proprietario di fermare quel tentativo e ne attende la conferma entro un tempo limitato.
Una riconciliazione riuscita può restituire un backup **failed** (fallito): ciò significa che la sua esecuzione
interrotta è stata confermata, non che sia stato creato un archivio. Un esito non completato o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta completa
nell'errore JSON. Un tentativo non revisionato mantiene la propria prenotazione della risorsa. Nessuno dei due comandi promuove
un archivio incompleto o inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggi il suo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` significa che la scadenza
è trascorsa e l'esecuzione necessita ancora di riconciliazione. L'UUID dell'operazione collega la
ricevuta alla diagnostica del daemon con la fase di trasferimento e il conteggio dei byte
dell'archivio. Nelle build precedenti, consulta il passaggio pianificato corrispondente o l'errore del daemon
quando una ricevuta segnala solo `BACKUP_FAILED`.

### Revisionare un backup sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può utilizzare `omnitron backup acknowledge`
per consentire un nuovo backup senza dichiarare che quello precedente sia riuscito, fallito o si sia fermato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, il motivo, il timestamp e la revisione
esaminata nella ricevuta originale. Il suo stato rimane `unknown`; non vi è alcuna
prova di completamento né un archivio certificato. Gli archivi esistenti e i file di staging
irrisolti rimangono intatti. Il vecchio ID operazione non può essere eseguito nuovamente. Un **nuovo** ID di backup può
richiedere il database, mentre il ripristino e altri effetti su quella risorsa rimangono bloccati
finché la riconciliazione nativa non conferma che la vecchia esecuzione si è fermata o è assente.
Il controller rifiuta la revisione finché è ancora proprietario del tentativo o sta preparando un
passaggio di consegne del runtime. `backup operations` continua a mostrare i tentativi sconosciuti revisionati.

Uno stato di uscita pari a zero conferma solo che la revisione è stata registrata. Dopo una risposta
interrotta, ispeziona la ricevuta originale anziché ripetere la decisione con una
revisione più recente. L'annullamento e la riconciliazione mantengono i propri controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` utilizza lo stesso journal delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita, l'arresto
pulito del proprietario registrato e le prove dei processi nativi, nonché un runtime selezionato
che supporti la revisione dei backup. Il comando **non** arresta i servizi da solo. Prepara
la finestra di manutenzione e il rollback prima di seguire questo percorso; il normale comando online
non richiede alcun arresto su un controller compatibile.

Una volta registrata una revisione, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non possa preservarne la cronologia e la restrizione di ripristino.
Il rollback deve mantenere un backend compatibile, anche se le release applicative o il
proprietario dell'esecuzione tornano alle versioni precedenti. Questa è una decisione di ammissione,
non una riparazione della ricevuta di esecuzione mancante.

Le pianificazioni persistono tra i riavvii del daemon; non vengono eseguite mentre il daemon è fermo.
Acquisizioni attive, ripristini e conservazione pianificata bloccano il passaggio di consegne del backend. La preparazione
mette in pausa l'ammissione delle pianificazioni e un passaggio di consegne interrotto riarma le pianificazioni persistenti.

Omnitron 0.4.9 isola inoltre le operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione dell'archivio è asincrona, pertanto l'eliminazione di file di grandi dimensioni non blocca
le RPC o gli heartbeat. Il ripristino e l'eliminazione di un archivio sono serializzati; gli archivi
indipendenti rimangono indipendenti. Un'eliminazione viene confermata solo dopo che i relativi file e
la voce nell'indice sono stati rimossi. In caso di errore, ispeziona l'ID segnalato prima di riprovare:
i file potrebbero essere già assenti mentre l'indice conserva una pulizia non completata.
L'elenco non completa mai implicitamente tale eliminazione.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------- |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Scala un deployment |

## Nodi (macchine dell'infrastruttura) {#nodes-infrastructure-machines}

Registra macchine fisiche o virtuali per le operazioni sulla flotta e
i deploy remoti. A differenza dei `remote daemons`, i nodi sono target SSH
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

Usa `omnitron --json node list` per l'automazione della flotta. Ogni nodo include il proprio ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato nullo indica che il controller non ha ancora effettuato alcuna osservazione. Lo stesso comando funziona anche con i controller meno recenti.

Gli strumenti browser e CLI che interpretano i risultati grezzi del controllo dei nodi possono importare
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e i tipi `OmnitronCheck` /
`OmnitronFinding` da `@omnitron-dev/omnitron/node-check`. Il modulo classifica
ogni osservazione in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
in modo che i timeout SSH o un output malformato non vengano mai interpretati erroneamente come `not-installed` o
`not-running`.

Per l'autenticazione tramite chiave SSH, il registro dei nodi conserva un riferimento a un file oppure una chiave privata cifrata. La lettura o la modifica di un nodo mostra **Keep stored key** per una chiave inline. La modifica dell'host, della porta o dell'account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault all'avvio. Se il vault non è disponibile, la credenziale originale viene mantenuta per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è in sola lettura a meno che non venga specificato `--restore`. Confronta i campioni
sorgente conservati con PostgreSQL utilizzando il timestamp originale, il valore e le etichette
normalizzate. I campioni corrispondenti vengono riutilizzati; quelli mancanti vengono ripristinati tramite la
transazione di archiviazione durevole di Titan. La sorgente accetta la prova solo dopo tale commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha come valore predefinito `1` e accetta valori in `1..2000`; una pagina contiene al massimo 256 voci
e 2 MiB. L'output JSON include i conteggi, le righe sorgente non risolte e un oggetto `continuation`.
Riprendi i relativi `after`, `through` ed `epoch` utilizzando `--after`, `--through` e
`--epoch`. Dopo una conferma non riuscita, riprova con lo stesso cursore. Ripetere una
riparazione già completata non genera nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo meno recente senza
voci non verificate risponde come no-op. Per un nodo meno recente con lacune, prepara un
aggiornamento compatibile o un worker di manutenzione revisionato; il comando non esegue silenziosamente
codice SSH. Vedi [riconciliazione storica](./cluster.md#reconcile-historical-metric-receipts).

### Flag di `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obbligatorio | Predefinito |
| ---- | ------------ | ----------- |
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

Con `--ssh-secret-stdin`, un terminale interattivo mostra un prompt mascherato: **Invio**
invia la password o la passphrase della chiave e **Ctrl+C** annulla senza modificare il nodo.
Una pipe viene letta fino a EOF; un eventuale LF/CRLF finale viene rimosso, mentre gli spazi vengono preservati.
L'input è limitato a 64 KiB. I segreti non vengono mai passati come argomenti da riga di comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Con `node update`, il segreto appartiene al metodo di autenticazione registrato del nodo, a meno che
`--ssh-auth` non lo modifichi esplicitamente. Pertanto, un nodo già configurato con autenticazione a chiave riceve una
passphrase della chiave senza dover ripetere `--ssh-auth key`.

## Webapp (UI della Console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia la Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container di proprietà di questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre la Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 fornisce un unico ciclo di vita della Console per CLI e daemon. L'avvio utilizza
il socket di amministratore locale del daemon attivo e le porte e la policy di pubblicazione
configurate. Stato e arresto ispezionano Docker in modo indipendente, quindi un backend
non funzionante non impedisce di arrestare la relativa Console. Un aggiornamento del runtime revisionato attivo
riserva le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale.
Queste operazioni locali sul ciclo di vita utilizzano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano il flag globale `--json`. L'output della build include `distPath` e
`durationMs`; l'output del sottoprocesso di build viene acquisito. L'avvio riporta i valori osservati
`running`, `healthy`, `port`, `url` e `autoStart`; l'arresto riporta `stopped` e
`autoStart`. Un `autoStart` nullo indica che non esisteva alcuna configurazione salvata del daemon da
aggiornare. Open attende il launcher del browser di sistema e riporta `browserOpened`
e se ha avviato prima la Console.

Gli errori del ciclo di vita distinguono tra `outcome: "not-started"` (ad esempio, il daemon
è assente), `"unknown"` (l'operazione sul container non è riuscita e potrebbe aver apportato modifiche
parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo,
come l'apertura del browser di sistema, non è riuscito). Un esito applied
non è un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Base di conoscenza (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron kb mcp` | Avvia il server MCP stdio per gli assistenti AI |
| `omnitron kb index [--full] [--watch]` | Reindicizza la base di conoscenza |
| `omnitron kb status` | Stato di salute e statistiche dell'indice KB |
| `omnitron kb query <question>` | Esegue una query di test sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ------ | ----------- |
| `0`  | Successo |
| `1`  | Errore generico (daemon non raggiungibile, errore di autorizzazione/RPC, errore di configurazione, gate non superato o elemento bloccante) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, mancata corrispondenza del checksum in `migrate verify`, `OmnitronCluster` non disponibile su `cluster status` o evidenze incomplete per `stack diagnose` / `release status` |
| `130` | Interrotto da `Ctrl+C` (`SIGINT`) |

Combinato con l'output `--json`, questo è sufficiente per pilotare qualsiasi pipeline CI o
di agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — invia l'output in pipe a jq per qualsiasi
  verifica automatizzabile.
- **`omnitron logs my-app -f --grep error`** — restringe il follow su un
  pattern frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la
  stringa JSON tra virgolette per l'argomento.
- **`omnitron status` prima di `up`** — verificare cosa è già in
  esecuzione evita doppi avvii accidentali.
- **`omnitron --json`** nei workflow di agenti — non fare mai il parsing dell'output
  formattato; non è stabile.

## Rilasci {#releases}

`omnitron release` compila e verifica gli artefatti a partire dai commit del progetto e del
runtime. Vedi [Rilasci e verifica](./releases.md) per i comandi di build, attestazione,
trasferimento nell'artifact-store e conservazione.

Usa `omnitron release status <project>` per visualizzare gli stati attuali degli stack, la raggiungibilità
dei nodi e i conteggi delle applicazioni accanto agli ultimi deploy registrati.
`--json` trasporta le stesse evidenze. Il codice di uscita `2` segnala una risposta incompleta,
inclusa un'identità della release corrente non riportata; non deve essere interpretato come
"nulla di distribuito". `release list` e `show` descrivono gli artefatti del controller
e la cronologia di audit, non affermano che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita in sola lettura
degli archivi conservati, del bootstrap e della build del framework segnalata per ciascuno stack.
Non riavvia le applicazioni né modifica le relative evidenze di avvio. SHA-256 dell'archivio
e conteggio dei byte identificano ogni release corrispondente nel catalogo; modifiche,
corrispondenze ambigue e backend dei nodi non disponibili restano visibili. Il formato JSON mantiene questi
risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit.
Un bootstrap corrispondente costituisce una verifica parziale, non la prova di tutto il codice installato o caricato.
L'operazione è disponibile per i viewer ed è vincolata ai limiti di nodo, archivio e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni principali |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento di gestione account del progetto su uno stack remoto. `--username` crea un account e salva la password generata nel vault; `--show` e `--census` lo ispezionano. `--remove` richiede l'ID dell'account. Il progetto fornisce il proprio modello di ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Per impostazione predefinita legge il blocco di manutenzione del gateway. `on --minutes 15` imposta un blocco a tempo limitato; `off` lo rilascia. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione specificata su un demone remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Importazioni identiche riutilizzano la voce immutabile del catalogo. |
| `omnitron fleet rollout builds` | Elenca commit del catalogo, architetture, versioni di Node e digest. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build corrispondenti dal catalogo. `--apply` invia il piano dopo che ogni nodo risulta qualificato. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento gestito del backend già revisionato nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato e il risultato di ciascun server. Usa `--wait` per seguirne l'avanzamento. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica un risultato incerto confrontandolo con le evidenze correnti del nodo (usa `--superseded-by` quando riconcili rispetto a un commit sigillato più recente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Comandi per il recapito di sistema Linux registrato, l'ammissione dei receiver e il ripristino passivo dello stage-fence. Vedi [Recapito di sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Conserva pool immutabili di asset statici tra le release su un nodo remoto o localmente (`--local`). Vedi [Pool immutabili di asset statici](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flusso di lavoro del custode su socket Unix locale per l'approvazione bilaterale Ed25519 + X25519 dei binding infrastrutturali legacy. Vedi [Binding infrastrutturali mantenuti](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Ispeziona le CLI dei provider di Agent Studio installate localmente e lo stato di disponibilità degli adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Collega un adapter di sottoscrizione locale a un workspace di progetto o a una planning room. Vedi [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla il numero di versioni conservate. Un working tree sporco richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un segreto nel vault senza stamparne il valore. `--bytes` accetta 16–1024, predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra due chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una coppia formata da password RPC e valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi dell'host remoto senza modificarli. Selettori opzionali ripetibili: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche al control plane, dalla più recente alla più vecchia. Filtra con `--action`, `--resource`, `--actor` e `--before`. Prosegui alla pagina successiva con `--before-id <entry-id>`; non combinare le due opzioni di cursore. `--limit` accetta 1–500, predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` mostra un'anteprima della rimozione in transazioni sottoposte a rollback
e `--leftovers apply` richiede la rimozione effettiva con commit. Esamina il censimento e la
policy del progetto prima di applicare la pulizia.

Le ricevute dei piani della flotta espongono le `backupOperations` di ciascun target. La CLI e la Console
ne mostrano ID, revisioni e risorse prima dell'applicazione del piano. Gli archivi completati
restano disponibili. Un tentativo terminato non richiede annullamento; tentativi attivi nuovi o
modificati richiedono una nuova revisione. Il rollback automatico non ha il permesso
di annullare i backup avviati dopo la pianificazione.

## Ripristino della flotta e ingress dell'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare l'attivazione
di un bundle a partire dalla sua ricevuta. Usa la ricevuta prodotta dall'operazione
pertinente; il ripristino non è una nuova release né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host in modo indipendente dagli stack
applicativi. Le operazioni guidate da manifest utilizzano `expectedGeneration` per i controlli compare-and-swap,
così un piano obsoleto non può sovrascrivere uno stato del proprietario più recente:

- `omnitron --json infra ingress configure <host.json>` — configurazione iniziale immutabile una tantum del proxy host
- `omnitron --json infra ingress status` — legge le generazioni configurate e osservate, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — controllo di ammissione in sola lettura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging immutabile + `nginx -t` reale (`nativeConfigValidated: true`, restituisce `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — pubblicazione atomica tramite symlink + conferma di loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale)
- `omnitron --json infra ingress remove <manifest.json>` — rimuove un proprietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — esegue il rollback di un proprietario usando `fromGeneration`, `expectedGeneration` ed `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — annulla un passaggio di consegne iniziale legacy di sequenza 1 prima che si unisca un altro tenant
- `omnitron --json infra ingress recover` — riconcilia un journal di pubblicazione o takeover interrotto

Vedi [Ingress pubblico gestito dall'host](./infrastructure.md#host-owned-public-ingress) per gli schemi dei manifest e i prerequisiti di takeover.

Per una finestra di manutenzione controllata, preserva i domini, il TLS e le
porte riservate del proprietario e usa `[{ "path": "/", "deny": 503 }]` per le location di ciascuna rotta.
Esegui la validazione e l'applicazione prima di modificare i relativi servizi o i mount statici. HTTPS restituisce
`503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie
rotte. Conserva la generazione precedente e la revisione di manutenzione del proprietario per
`infra ingress restore`. Riapri il traffico solo dopo il superamento dei controlli privati di readiness.
Il ripristino dell'ingress modifica il routing, non i processi applicativi né i dati. Lo stato di manutenzione
persiste tra i riavvii del demone fino a una pubblicazione o a un ripristino esplicito.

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

Vedi [Accesso alla Console](./access.md) per l'inserimento della password, la paginazione degli account e le modifiche atomiche dei ruoli. Vedi [Workspace SSH](./terminal.md) per i pin dell'host verificati in modo indipendente, la titolarità delle sessioni e la disconnessione con `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la registrazione revisionata sull'host di commissioning offline. Specifica `--key-file` e `--output` per scrivere la registrazione pubblica firmata. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal demone in esecuzione |
| `omnitron access users` | Elenco sicuro degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account con una password letta da un prompt nascosto o da stdin |
| `omnitron access role` | Cambio di ruolo compare-and-swap e revoca delle sessioni |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o dichiara esplicitamente attendibile il fingerprint di un host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di propria titolarità |

## Workspace dei file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit della Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate utilizzano un `--version` osservato. Per una singola directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` sceglie esplicitamente un file archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` sonda la coppia di nodi. Vedi [Workspace dei file](./files.md) per flag, esempi, titolarità, limiti e ripristino.

Il JSON di arresto/stato dello stack include una `stopOperation` durevole con conferma per singolo nodo.
Una risposta persa non è confermata e la CLI termina con esito negativo finché ogni nodo richiesto
non conferma l'arresto. Vedi [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per i tentativi di ripetizione, i binding di allocazione esistenti e i prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Demone](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento ai servizi](./services-reference.md) — la superficie RPC a cui punta ogni comando della CLI
- [Console](./console.md) — l'equivalente GUI
