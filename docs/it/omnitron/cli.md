---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Cerca i comandi per attività, verifica ciò che una revisione autorizza e trova la guida operatore corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è il binario singolo. I comandi di gestione utilizzano Netron RPC
tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e migrazione
vengono eseguiti nel processo della CLI; le migrazioni delle applicazioni possono essere
eseguite senza un demone attivo.

Usa `omnitron <group> <command> --help` per verificare le opzioni nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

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
| L'osservazione è aggiornata? | Controlla **Owner RPC**, l'età dell'osservazione e l'epoca dell'owner prima di interpretare lo stato del processo. |
| Perché un'app in esecuzione non ha un PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe indentate dei processi per conoscerne nomi, stati e PID. Un trattino indica che per quella riga non è stato fornito alcun PID. |
| L'app è pronta a servire richieste? | Usa `omnitron stack status <project> <stack>` per la conferma dello stato di salute e del rilascio. Un processo online può essere ancora in attesa di una dipendenza. |

I peer più vecchi possono omettere una versione o i processi figli. Considera `not reported` come evidenza mancante. Per l'automazione, richiedi `omnitron --json remote status edge` e ispeziona i ruoli e le generazioni applicative restituiti.

## Ispeziona uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi da `omnitron stack list`. Questo
generatore formatta solo comandi in sola lettura. I nomi restano nel tuo browser.
Esegui tu stesso il comando risultante sul controller previsto.

<StackInspection hydrate="visible" locale="it" />

Ad esempio, inizia con un'istantanea, poi attendi due osservazioni sane
degli stessi processi. Modifica `reports` e `dev` con il tuo progetto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Perché attendere due volte?** Un sostituto può andare online tra un'osservazione e l'altra.
La CLI verifica la generazione, il PID e il conteggio dei riavvii di ogni processo, insieme
alle evidenze di rilascio, avvio e infrastruttura. Un cambio di identità
avvia una nuova coppia di osservazioni. Un timeout lascia lo stack invariato.

Se manca un prerequisito, [ispeziona le modifiche pianificate](#stack-management)
prima di decidere l'avvio. Per un trasferimento remoto, confronta l'operazione
con il [registro di distribuzione](#trace-a-deployment). Puoi anche
[verificare lo stesso ambito in Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Env                             | Effetto                                                      |
| ----------------------------------------- | ------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON leggibile da macchina; sopprime spinner e formattazione |
| `--version`                               | Stampa la versione della CLI                                 |
| `--help`                                  | Guida per singolo comando                                    |

I comandi che supportano `--json` restituiscono un risultato `{ "ok": true, "data": ... }`
su stdout; gli errori utilizzano `{ "ok": false, "error": ... }` su stderr. L'output machine-readable
è un contratto d'azione esplicito. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con codice di uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono
l'operazione per poi lamentarsi dell'output. Questo vale anche per
`OMNITRON_OUTPUT=json`, i comandi annidati e gli alias.

Un comando JSON dichiarato che termina senza risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. La sua operazione potrebbe essersi
completata: ispeziona lo stato prima di riprovare. I comandi finiti convalidano il proprio output
e svuotano stdout e stderr prima di uscire, così le esportazioni di log di grandi dimensioni rimangono complete
quando inviate in pipe a un altro processo. Verifica sia il risultato JSON sia il codice di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ------ | ------- |
| **Ciclo di vita del demone** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Aggiornamenti runtime locali** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisione del sistema operativo** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build e rilasci del controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Ammissione dei rilasci** | `stack check-release <project> <stack> <id>` |
| **SDK di sviluppo** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Progetto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo di vita e watch delle app** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informazioni e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoraggio** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Scaling** | `scale` |
| **Diagnostica e archiviazione** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schema del database** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [distribuzione di sistema Linux](./cluster.md#linux-system-delivery), [staging del gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segreti** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Distribuzione** | `deploy [project]`, `deploy build` |
| **Infrastruttura e ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Backup** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodi** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Accesso e file** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH e Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Knowledge base** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Area di lavoro della topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` acquisisce esplicitamente le dichiarazioni delle dipendenze
di bootstrap in SQLite privato senza avviare le applicazioni. Richiede permessi di admin,
usa processi lettori separati e limitati e restituisce gli errori per singola applicazione
mantenendo gli ultimi metadati acquisiti con successo. Le letture del grafo restano disponibili ai viewer.
Esegui il refresh dopo rebuild delle applicazioni o delle dipendenze; ispeziona i tempi di sorgente/acquisizione e
gli avvisi di copertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di un candidato preparato per uno stack locale con ownership indipendente.
L'amministratore può acquisirle mentre la release precedente è in esecuzione. Vedi
[preparazione della release locale](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` confronta la politica
`capacity` dichiarata dello stack rispetto alle repliche configurate, pronte e pianificate e
facoltativamente prepara le aggiunte idonee nella bozza di topologia.

`omnitron topology show <project> <stack>` legge il posizionamento configurato, desiderato e
osservato. `export` scrive JSON portabile; `draft <project> <stack> <file>` salva una
bozza protetta da revisione; `plan` la convalida; `apply <project> <stack> <plan-id>`
accetta tale target. L'accettazione non modifica la configurazione eseguibile né esegue una
migrazione. Vedi [revisione, permessi e limiti della topologia](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilizza `omnitron.migrations.ts` per
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona esplicitamente il
database del demone. `up --dry-run` mostra un'anteprima, `up --to NAME` seleziona un prefisso e
`down --steps N` esegue il rollback di un suffisso. `verify` termina con codice 2 quando l'integrità è
sconosciuta o non corrisponde. `up` e `down` diretti richiedono un'installazione standalone. Per una modifica dello schema di un controller in cluster, utilizza il flusso di lavoro revisionato per lo schema del backend. Vedi [configurazione e ripristino delle migrazioni](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` segnala se il demone in esecuzione supporta l'esecuzione
residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` valida un candidato e un
artefatto di rollback. Senza `--check` sostituisce esclusivamente un backend in modalità residente.
`backend abort <checkpoint>` annulla la preparazione prima del ritiro;
`backend recover <checkpoint>` rifiuta di sostituire forzatamente un backend attivo non correlato; può riconciliare un successore verificato quando la pubblicazione della selezione di avvio è stata interrotta.
Passa `--check` (`omnitron --json backend recover <checkpoint> --check`) per un'ispezione
in sola lettura di un'attivazione interrotta mentre l'API pubblica del backend non è
disponibile; `--check` non concede mai il controllo, non scrive ricevute né avvia un backend.
L'esecuzione di un ripristino esaminato (`--review <sha256>`) richiede una modalità esplicita:
`--certified-source` (senza checkpoint; per un'installazione utente macOS gestita la cui
sorgente preparata e ripristinata ha pubblicato un certificato pronto ed è poi uscita in stato di
blocco `unconfirmed`), `--current-state` (senza checkpoint) oppure
`--certified-candidate` (che richiede sia un `<checkpoint>` posizionale sia
`--check` o `--review <sha256>`). Passare `--review` con un semplice
`<checkpoint>` posizionale senza `--certified-candidate` viene rifiutato in modo che
un'ispezione non possa eseguire accidentalmente il ripristino.

`omnitron backend install <sealed-runtime>` copia una release verificata nell'archiviazione permanente senza attivarla (emettendo `receiverRetentionProtocol: 1` per le installazioni amministrative del ricevitore e un JSON `RuntimeCopyRefused` con `kind: 'runtime-copy-refused'` quando i controlli di riserva pre-copia rifiutano l'operazione prima della copia). `omnitron backend installation [--recovery] --json` segnala la selezione di avvio, l'attivazione incompleta e (con `--recovery`) i record di ripristino. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'owner di esecuzione sono arrestati. Le installazioni in esecuzione utilizzano `backend upgrade`; questo conferma la selezione dopo il raggiungimento dello stato pronto e preserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo al contempo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release più vecchia, esegui `omnitron backend launcher --json` con la CLI corrente. Questo verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock dell'installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta un'attivazione incompleta. Le chiamate ordinarie di aiuto e versione leggono la selezione privata senza ripetere l'ammissione completa dell'artefatto del backend; gli avvii e le transizioni del backend continuano a verificare l'intero runtime sigillato.

Prima di pianificare un riavvio dell'owner, installa il candidato, quindi esegui la relativa CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Il risultato identifica la release corrente, quella proposta e l'ambito della migrazione;
passando `--check-return <selected-sha256>` (incompatibile con `--schema-plan`)
si verificano sia i runtime di distribuzione che di ritorno, le migrazioni bidirezionali e le anteprime live
dell'infrastruttura di avvio a freddo in un'unica ispezione in sola lettura (`returnCheck`).
Il suo JSON segnala inoltre `directPairRestartProtocol: 1` quando è supportata la sostituzione diretta a freddo A→C
e `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) per le app gestite dal controller come servizi utente che
necessitano di una nuova consegna o verifica della ricevuta prima del cambio di owner. Puoi eseguire questa verifica mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock dell'installazione dopo l'arresto del backend e dell'owner. Un worker supervisionato in modo indipendente con coordinamento del cluster disabilitato confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. Controller, worker registrati e installazioni senza un ruolo gestito verificato confrontano entrambi i registri. Le migrazioni dei worker modificate richiedono una transizione dati separata. Un controllo positivo della selezione a freddo non stabilisce la compatibilità dell'owner attivo. Usa `backend upgrade --check` per questa decisione.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul controller
e sul guardian. `backend upgrade <sealed-dist> --check --json` segnala il controller
esaminato, il digest di configurazione e gli esatti tentativi di backup. L'applicazione può annullare
solo quei tentativi posseduti tramite le rispettive revisioni di journal. Il candidato
valida comunque il checkpoint congelato prima del ritiro; la revisione non pubblica un
certificato di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la transizione.
Un aggiornamento autonomo acquisisce una nuova ammissione in quel comando; un `--check` separato
è un'ispezione, non un'approvazione persistente. I piani di fleet e local-sync conservano la propria
autorità esaminata tra le chiamate.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra un piano di transizione privato. `omnitron backend guardian apply <plan> [--check]` lo valida o lo applica/riprende mantenendo l'owner di esecuzione e i processi delle applicazioni. La release esistente del backend viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per aggiunte compatibili esplicitamente esaminate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock condiviso delle migrazioni. Dopo un rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a un candidato corretto, verificando i runtime originali e la cronologia esatta del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due release sigillate. Bridge legacy, definizioni modificate, database estranei e transizioni dello schema del nodo locale vengono rifiutati.

**Da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una selezione a freddo dopo un'espansione master già applicata. Verifica la ricevuta privata pubblicata, le release sigillate originali, il database effettivo e la cronologia completa delle migrazioni. Un candidato successivo deve avere esattamente lo stesso albero di migrazioni master e node del target del piano. Il comando si limita a ispezionare il database; non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque un backend e un owner arrestati. `--check` esegue anche l'ordinaria revisione dell'infrastruttura e può rifiutare finché un'altra operazione rimane irrisolta.

Usa la CLI del candidato per `backend upgrade --check`. Questa verifica i contratti del ciclo di vita dichiarati dall'owner prima di effettuare il drain o delegare; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend li segnala.

### Ripristino dopo un crash dell'owner di esecuzione {#recover-after-an-execution-owner-crash}

Un'uscita anomala dell'owner può lasciare attivi i processi delle applicazioni. Un nuovo owner non può
adottare i relativi handle di processo nativi e l'avvio ordinario rifiuta una ricevuta anomala
dello stesso avvio di sistema. Conserva le prove del crash e prepara un drain e un
rollback specifici del nodo prima di arrestare le applicazioni superstiti.

Su macOS con launchd, o su Linux con servizi di sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano privato di
ripristino. Fornisci ogni PID registrato pre-crash di applicazioni, worker e processi discendenti
come elenco separato da virgole, inclusi i processi non-Node. Il piano vincola i cicli di vita dei processi, l'avvio
dell'host, i servizi configurati, il journal del controller e la ricevuta anomala dell'owner. Linux
registra inoltre i cgroup configurati; macOS registra il dominio launchd, la sessione di avvio
nativa, i discendenti osservati e i relativi gruppi di processi trattenuti. Il comando
scrive solo record privati di piano/sigillo; non apre SQLite, non arresta servizi né
invia segnali alle applicazioni. Piani modificati o legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` richiede che le vecchie identità dell'owner siano terminate, entrambi i servizi
configurati siano arrestati, i gruppi di proprietà osservati siano vuoti, ogni ciclo di vita registrato sia terminato
e i socket di esecuzione siano assenti dal kernel. Osservazioni sconosciute o incomplete,
configurazione, journal, sessione di avvio o piano modificati rifiutano il ripristino. Solo un socket
dell'owner dimostrato obsoleto può essere rimosso. La ricevuta anomala originale viene archiviata; non viene
mai modificata per attestare un arresto regolare.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e i
gruppi di processi trattenuti. Gli utenti ordinari di launchd non dispongono di un contenimento
equivalente ai cgroup: un processo già staccato e riassegnato mai registrato in quella
coorte non può essere scoperto in modo affidabile. Includi i discendenti registrati in modo indipendente
e verifica il drain; non trattare una ricerca per nome di processo con esito vuoto come prova.
Le osservazioni native di `ps`, `launchctl`, `sysctl` e `lsof` devono tutte avere successo.

La barriera di avvio su macOS utilizza `kern.bootsessionuuid`, condivisa con l'ispezione del
ciclo di vita dei processi. Il testo storico di `kern.boottime` può subire derive mentre lo stesso kernel continua
a funzionare; un timestamp modificato non dimostra mai un riavvio. Una ricevuta legacy sporca necessita di
una riconciliazione esplicita anche quando il suo testo differisce. Un nuovo piano vincola l'UUID
corrente preservando al contempo l'intera ricevuta originale e il relativo hash. I vecchi piani basati
sul testo del tempo di avvio devono essere preparati nuovamente. Le ricevute legacy autenticamente pulite restano
idonee per l'avvio normale. Le identità di log-writer legacy o malformate rimangono
non confermate finché il loro PID è attivo; la diagnostica spiega l'incertezza e il
ripristino procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un lock del
kernel prima di avviare le applicazioni. Linux usa `flock`; macOS usa la propria chiamata nativa
`lockf`. Node mantiene il descrittore di file bloccato dopo l'uscita dell'helper; la terminazione del
processo lo rilascia senza eliminare un file di lock o fidarsi di un PID obsoleto. Un record di
consumo durevole impedisce inoltre la ripetizione quando la pubblicazione finale della conferma fallisce.
Questi record privati proteggono da race condition accidentali e ripristini interrotti;
non costituiscono attestazioni contro un altro processo con lo stesso UID di filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime precedente
privo di questo contratto di ripristino può essere ripristinato solo dopo che un sostituto ha
completato un arresto autenticamente regolare. Non promettere un rollback incondizionato al vecchio binario
dopo un altro crash dell'owner. L'adozione automatica dei processi orfani non è
implementata.

Consulta [requisiti, prima transizione e ripristino](./backend-handoff.md).

## Aggiornamenti del runtime locale {#local-runtime-updates}

`omnitron runtime` gestisce la verifica degli artefatti nativi. `omnitron runtime update`
gestisce una transizione revisionata della supervisione locale, di Console e degli stack registrati.

| Comando | Risultato |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica i file sigillati, i collegamenti, i bit eseguibili e la compatibilità dell'host senza eseguire il candidato |
| `omnitron runtime update prepare <runtime>` | Installa il candidato verificato e registra l'installazione corrente, le selezioni degli stack, l'infrastruttura e il piano di ripristino |
| `omnitron runtime update apply <digest>` | Ricontrolla e applica una sola volta quell'esatto piano SHA-256 |
| `omnitron runtime update status [digest]` | Legge la ricevuta durevole offline. Fornendo un digest verifica anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato completamente osservato in esecuzione senza arrestare, avviare o rieseguire un'operazione |
| `omnitron runtime update recover <digest>` | Rilascia un'ammissione interrotta prima dello spegnimento, oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Mostra in anteprima o riprende le applicazioni posticipate dopo un aggiornamento del runtime rispetto al digest del piano registrato |
| `omnitron runtime update reserve <directory>` | Prealloca il container Console candidato senza arrestare i servizi in esecuzione |
| `omnitron runtime update discard <directory>` | Rilascia una prenotazione inutilizzata del container Console registrata da questa istanza |

Imposta `OMNITRON_UPDATE_PROGRESS=1` per emettere eventi di avanzamento delimitati da newline su
stderr durante `omnitron --json runtime update`. Per un ambito di sviluppo invariato
in un checkout Omnitron pulito, `pnpm exec xec update local-auto --status`
ispeziona la ricevuta corrente e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mostra in anteprima o applica il commit qualificato successivo tramite `local-sync` (riutilizzando il
runtime installato verificato e il piano preparato corrispondente da un precedente
`--dry-run` quando non è cambiato nulla). Imposta `OMNITRON_DEV_BUILD_ENV` per consentire
ulteriori variabili d'ambiente del compilatore nelle build locali riutilizzabili.

Per controllare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
Gli agenti possono usare `omnitron --json runtime update status --journal`
per leggere la ricevuta anche mentre il demone è inattivo o il candidato non è disponibile.
`receipt.phaseEnteredAt` registra la prima volta in cui l'updater è entrato in ciascuna fase.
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
verificato per lo stesso commit e produttore Node nativo; un checkout modificato richiede
una nuova preparazione. Nel checkout di sviluppo, individua inoltre la build
di rilascio locale completata per quell'esatto commit, piattaforma, architettura e versione di Node.
I byte vengono verificati localmente prima dell'uso, senza un'altra build, copia d'archivio o
richiesta CI. Un artefatto selezionato non valido fallisce la verifica invece di ripiegare
silenziosamente su una build diversa. La preparazione non attiva il runtime.

**Da Omnitron 0.4.13:** la preparazione dell'host conserva la prova su filesystem
locale al processo del proprio target verificato. Il riutilizzo controlla identità, permessi,
proprietà e tempo di modifica di ogni voce senza rileggere gli stessi contenuti. Un file,
collegamento o manifest modificato invalida tale prova; ripristinare i vecchi byte non può riattivarla.
Un nuovo processo o una copia distinta verifica in modo indipendente. Un percorso serializzato e uno
SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia fino a quattro pacchetti indipendenti contemporaneamente. L'installazione esegue il flush
fino a 16 file regolari insieme, poi delle directory dopo i relativi discendenti. Ciascuna
fase attende il proprio I/O ammesso prima di restituire un errore, e l'installazione
pubblica solo dopo che verifica e durabilità hanno avuto successo. Questi limiti riducono il
lavoro seriale senza modificare l'ammissione di backup, stato live o rollback.

Nelle build del repository Omnitron che contengono `1ffcb13c`, `local-stage` restituisce la
ricevuta di installazione non appena il runtime sigillato è installato. `local-sync`
restituisce il piano preparato per la revisione. Un processo separato recupera la directory
di build temporanea. Mantieni lo stesso `OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per visualizzare ciascun
workspace registrato, il suo ultimo tentativo di rimozione, eventuali errori e lo stato `automatic` del worker di pulizia
post-accettazione da `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, esposto anche come `cleanup` in
`xec update local-sync --status` e `xec update local-auto --status`;
il ritiro automatico rilascia i riferimenti di ruolo obsoleti in
`runtime/local-updates/` solo lungo una catena ininterrotta di passaggi di consegne del proprietario
accettati), oppure
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
per ispezionare e ritirare i runtime installati non referenziati in
`$OMNITRON_HOME/runtime/releases/` (proteggendo le 5 versioni più recenti, gli alberi
toccati di recente e i riferimenti attivi/di rollback/Docker). Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. I commit locali puliti riutilizzano un
albero `node_modules` congelato verificato sotto `.runtime-build.lock` (operando tra
checkout `pnpm exec` indipendenti, riutilizzando i collegamenti di workspace sigillati per una singola
esportazione di sottopercorso additiva sotto `verifyDepsBeforeRun=error` annidato rigoroso, fallendo
rapidamente prima delle letture del payload su collegamenti mancanti o hard link esterni e leggendo i
cloni APFS nell'ordine di scrittura dello store su macOS), e i controlli dello spazio
di build rilevano automaticamente i volumi di supporto delle immagini disco macOS (alza la soglia minima di capacità di 1/64,
limitata tra 1 e 8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).
I sottocomandi di supporto per gli aggiornamenti Xec includono anche `xec update revalidate`,
`xec update reattest`, `xec update deploy` (che supporta sia systemd Linux sia
le policy user-manager `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(sigilla una preparazione diretta non confermata tramite un operatore verificato indipendente),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(ritira una voce del journal `pending: 'prepare'` obsoleta dopo un'installazione diretta
accettata o una rilocazione storica verificata; mai un'applicazione incerta),
`xec update fetch <commit> ... --baseline-catalog <file>`
(separa i download degli archivi dai lock di lettura),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(genera una Pipeline di sola lettura che misura l'utilizzo allocato del disco Linux),
`xec host-operator <commit> ... --user-pair`
(registra un archivio user-manager verificato in `$OMNITRON_HOME/user-pair-operators/<review>`),
e `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(riprende una preparazione di rilascio GitHub interrotta con download a intervalli delimitati).
Il worker verifica l'identità della
directory e il lock di build prima della rimozione. Il runtime installato e la ricevuta
di aggiornamento restano disponibili durante tutta la pulizia.

La preparazione è di sola lettura rispetto al lavoro in esecuzione. Il suo piano nomina gli esatti
tentativi di backup di proprietà locale che l'applicazione dell'aggiornamento può annullare. Ripristini,
esiti sconosciuti e operazioni senza proprietà locale confermata continuano a bloccare
l'ammissione; non vengono mai trattati come annullamenti riusciti.

Lo stato di salute dell'applicazione preparata rimane la soglia minima di accettazione fino alla
verifica finale. In fase di `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o di modifiche
ai processi; il piano revisionato non viene sostituito con una baseline più debole. Il solo miglioramento
preserva il digest. Altre modifiche, incluse generazione dell'applicazione,
configurazione, ruoli e infrastruttura, richiedono comunque i controlli esistenti.
Le anteprime dell'infrastruttura di avvio a freddo convalidano le generazioni di gateway conservate nel checkout del progetto
ed etichettano i rifiuti con codici `issue` tipizzati
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), in modo che un
servizio peer non integro o non verificato venga segnalato distintamente dal gateway
stesso (e `probe-pending` su un'allocazione live invariata possa stabilizzarsi entro
la scadenza di osservazione post-avvio).
Questo non rende una rotazione dei worker compatibile con un piano precedente. Consulta
[confini di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot di riavvio privato conserva il proprio digest di integrità completo. Il confronto del suo
intento di riavvio esclude soltanto i timestamp `loadedAt` del progetto, in modo che il ricaricamento di definizioni
identiche non invalidi un piano. Configurazione, ordine di avvio, ambiente,
selezioni di rilascio e identità di proprietario/inventario restano vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, monitoraggi dei sorgenti, definizioni
di avvio conservate, Console e container nativi entro un'unica scadenza di 15 minuti.
Un'osservazione di avvio o prontezza esplicitamente in sospeso può stabilizzarsi entro tale
budget. Un intento modificato o una proprietà esterna comporta un rifiuto immediato. Una lettura persa o
un'osservazione scaduta registra `recovery-required` senza ritirare automaticamente un
candidato potenzialmente integro. Ispeziona la ricevuta e riconcilia lo stato di servizio
completo, oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` segnala il budget scaduto in `details.timeoutMs`.
Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation`
ne identifica la fase, il motivo e l'eventuale PID segnalato. Lo stesso motivo compare in
`receipt.error` quando si ispeziona l'aggiornamento offline. Un'osservazione `console`
può identificare una pubblicazione della Console in sospeso. Un'osservazione `applications` può
indicare l'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest revisionato registra innanzitutto lo stato `draining`. Nelle build che contengono
`d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx
mentre la Console e le applicazioni correnti stanno servendo le richieste. Il relativo ID nativo, la porta,
la configurazione e la build montata devono corrispondere al piano. La ricevuta registra l'inizio e la fine
dell'allocazione in `consoleAllocation.target`. Non appena la vecchia
Console rilascia il proprio indirizzo, il controller avvia quello stesso container e legge
il relativo stamp di build tramite HTTP. Una risposta Docker persa viene riconciliata rispetto all'ID registrato.

Su un'istanza macOS che esegue `d52ccdde`, launchd può completare l'arresto del servizio
mentre il suo container nginx originale detiene ancora il nome e la porta della Console. In
questo caso l'aggiornamento segnala `The canonical Console belongs to another
allocation` e sospende l'avvio delle applicazioni. Lo stesso errore può bloccare il ripristino
su questa build. Ispezionare l'ID originale in `plan.consolePublication.containerId`,
la ricevuta di allocazione e la build servita tramite HTTP prima di pianificare
il ripristino assistito dall'operatore. Conservare il container esistente e la sua configurazione
finché non sia stata stabilita l'identità che sta servendo le richieste.

Il coordinatore compilato con `d1068168` verifica quale container detiene il
nome pubblico dopo l'arresto supervisionato. Rilascia il predecessore revisionato
tramite il suo ID Docker completo prima di avviare il controller selezionato. Se Docker perde
la risposta, il ripristino osserva quell'ID utilizzando la stessa ricevuta di ritiro. Un
container diverso associato al nome pubblico blocca l'operazione. La riverifica di un'allocazione
pronta conserva l'istante in cui è diventata pronta per la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i tentativi
non completati elencati nel piano. Un tentativo già concluso viene osservato senza
ripeterlo. Il controller
richiede quindi un certificato di ripristino recente e un intento di riavvio invariato
prima di arrestare qualsiasi processo. Un nuovo tentativo di backup o una modifica della revisione attiva
richiede una nuova revisione. Il controller attivo annuncia
`runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la stessa ricevuta nativa
di aggiornamento prima di ripristinare le pianificazioni e ammettere gli effetti dei backup. Le pianificazioni
salvate riprendono dopo che è stato reso persistente `accepted`, `rolled-back` o `aborted`, anche
se la risposta della CLI è andata persa. Durante la sospensione, un singolo observer con ambito limitato riverifica la
ricevuta dopo un secondo. Non cancella mai claim di backup sconosciuti né riscrive le
pianificazioni dell'operatore. `omnitron backup schedules` segnala la pausa; il suo campo JSON
`admission` include il digest/la fase dell'aggiornamento oppure un motivo `unconfirmed` se
l'evidenza è mancante o non valida.

Se l'ammissione fallisce prima dell'arresto, l'aggiornamento rilascia la propria pausa e registra
`aborted`; le applicazioni continuano senza un riavvio di rollback. Una conferma di rilascio
persa lascia `draining` nella ricevuta. Il ripristino di quella fase rilascia
esclusivamente l'ammissione dello stesso piano, senza arrestare né ripristinare le applicazioni.
`omnitron backend status` continua a segnalare tutte le attività e i blocchi al ripristino.

Anche il backend di rollback deve supportare l'avvio revisionato degli stack, a meno che ogni stack
non disponga già dell'esatta revisione salvata di preservazione dell'infrastruttura. L'installazione di un nuovo
candidato non aggiunge questa capacità al runtime precedente. Per un'installazione
precedente, verificare prima una transizione solo backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Dopo aver revisionato e attivato tale transizione, preparare nuovamente `local-sync`.
Il passaggio solo backend preserva il proprietario e le applicazioni; il successivo piano
locale copre il loro riavvio e mantiene il backend aggiornato per il rollback del proprietario.
Consultare [passaggio di consegne del backend](./backend-handoff.md) per il relativo ambito e contratto di ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` da `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` restituisce un controllo `assertUnchanged()` per uno snapshot
del filesystem verificato (`RuntimeArtifact`) e accetta una callback opzionale `readDetails`
eseguita tra la verifica del digest e il controllo finale di freschezza a passaggio
singolo. Uno snapshot modificato invalida la
prova; non costituisce un'autorizzazione durevole all'esecuzione o all'attivazione.

## Tracciare una distribuzione {#trace-a-deployment}

Aprire **Projects → Deployments** e selezionare lo stack di destinazione. Associare l'ID della release e il destinatario all'operazione che si sta seguendo. Un trasferimento completato conferma soltanto la consegna. Verificare l'avvio e lo stato di salute di ciascuna generazione prima di chiudere la finestra.

| Fase | Comando ed evidenza |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione di Pipeline per l'issuer scelto e i commit fissati del progetto e del framework. Revisionare il file di output prima di salvare. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori di ambiente. Mantenere privato l'output. Usare `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia arrestata di PostgreSQL e MinIO sui nodi registrati. |
| Prova di una migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Poi `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registro delle app revisionato su quella copia privata. |
| Test di un ritorno dopo scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione vincolata alla release di ritorno, al commit del probe e al nodo QA. Il relativo passaggio QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input fissati. |
| Verifica dell'ammissione | `omnitron stack check-release <project> <stack> <release>` segnala se la destinazione accetta questa release. Revisionarne i blocchi prima di arrestare qualsiasi componente. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Ispezionare innanzitutto l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. Una risposta mancante da sola non può indicare se il destinatario abbia già agito.

- Per una release selezionata, **confermare le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Fornire i valori originali di `--release`, digest `--manifest` e `--node-id`. Questo verifica le applicazioni in esecuzione senza avviarne un'altra copia.
- Per un arresto completo, **confermare l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Far corrispondere `--operation`, `--source-node` e `--source-host` all'arresto revisionato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate dopo il fallimento di un prerequisito. Verificare l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per una fase passiva interrotta, utilizzare `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il corrispondente comando di amministrazione Linux è `omnitron service inspect-stage-fence`. Conservare l'osservazione e verificare le evidenze dell'host e del riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o il relativo equivalente locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un programma di installazione terminato e il relativo lease. Ritirare solo il lease revisionato sull'istanza registrata. Il passaggio interno `omnitron fleet retain-bundles` appartiene al workflow gestito. Conservarne la ricevuta insieme all'esecuzione.

## Ciclo di vita del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il daemon in background. Rileva automaticamente
`omnitron.config.ts` nella directory di lavoro corrente o in qualsiasi
directory superiore.

| Opzione                      | Effetto                                                      |
| ---------------------------- | ------------------------------------------------------------ |
| `-c, --config <path>`        | Percorso esplicito per `omnitron.config.ts`                  |
| `-p, --project <name>`       | Nome iniziale del progetto (predefinito: rilevamento automatico dalla CWD) |
| `-f, --foreground`           | Esegue il daemon collegato al terminale o al supervisore     |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker             |
| `--no-watch`                 | Disabilita il monitoraggio dei file a livello dell'intero daemon |
| `--master`                   | Al primo avvio: configura come master in un cluster          |
| `--slave [host:port]`        | Al primo avvio: configura come slave; indirizzo master opzionale |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico della UI della console |

L'avvio in foreground restituisce il controllo al ciclo di vita del daemon, non al gestore di uscita della CLI. Il processo continua a servire le chiamate RPC dopo l'inizializzazione; Titan ne gestisce l'arresto. Se il daemon è già in esecuzione, un altro `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il daemon — arresta in modo controllato ogni progetto gestito, stack e
container di infrastruttura di proprietà di questa installazione standalone. Emette
solo output testuale (rifiuta `--json` e `OMNITRON_OUTPUT=json` con codice di uscita `2`
prima dell'avvio) ed esce con codice diverso da zero se l'arresto fallisce o se il daemon
non è raggiungibile.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti di build, la capacità configurata del builder,
i job attivi e in coda e il supporto per la pubblicazione sullo store condiviso. Supporta
`--json` per gate CI o di pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Elenca i job di build del controller, opzionalmente limitati a un singolo `[project]`
registrato. Supporta `--json` per client agent o CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Legge un singolo job di build tramite ID, inclusi i relativi gate, l'avanzamento e
l'ultimo errore. Passa `--follow` per osservare le transizioni di fase fino al
completamento del job; supporta `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annulla tramite ID un job di build in coda o in esecuzione senza interferire con gli
slot occupati da altri progetti. Supporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Legge la decisione di ammissione del deployment per uno stack locale o remoto utilizzando
lo stesso metodo in sola lettura della finestra di dialogo di deployment della Console.
Supporta `--json` ed esce con codice diverso da zero in caso di rifiuto.

| Opzione | Effetto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: verifica un riavvio dell'applicazione sullo stesso owner e sui container mantenuti |
| `--add-application <name>` | Con `--infrastructure preserve`, verifica l'aggiunta di una singola applicazione indipendente (senza dipendenze di avvio né migrazioni) su un destinatario che supporta `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Con `--infrastructure preserve`, verifica il rientro da un'espansione di una singola applicazione (passa la verifica risultante a `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ricontrolla un'esatta sorgente di sostituzione preparata |
| `--recovery-release <id>` | Verifica una release di rientro qualificata per le scritture sullo schema migrato |
| `--recovery-run <uuid>` | ID dell'esecuzione nativa di qualificazione per la release di ripristino |
| `--recovery-probe <commit>` | Commit Git completo della sonda di ripristino qualificata dell'applicazione |
| `--first-write` | Ispeziona le applicazioni supervisionate e l'ammissione della prima scrittura per una migrazione additiva |
| `--verify-run <uuid>` | Rilegge una copia fisica chiusa nativa durante l'ispezione della prima scrittura |

### `omnitron ping` {#omnitron-ping}

Verifica se il daemon risponde sul proprio socket. Il codice di uscita `0` indica che
è raggiungibile; un codice diverso da zero indica che il daemon è fermo o irraggiungibile.
Emette solo output testuale (rifiuta `--json` e `OMNITRON_OUTPUT=json` con codice di uscita `2`;
usa `omnitron --json status` o `omnitron --json health` per verifiche di liveness
strutturate).

### `omnitron kill` {#omnitron-kill}

Termina forzatamente il processo del daemon locale quando `omnitron down` non risponde.
Non esegue il draining controllato delle applicazioni; ispeziona successivamente i
processi in esecuzione e le ricevute dell'owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra i processi della piattaforma presso il sistema operativo. In modalità resident,
l'owner mantiene le applicazioni in esecuzione mentre il guardian indipendente supervisiona
il backend. In modalità coupled, il daemon possiede anche i processi applicativi, quindi
un suo guasto può interromperli. La supervisione del sistema operativo e la supervisione
delle applicazioni hanno responsabilità distinte.

| Comando | Effetto |
| ------- | ------- |
| `omnitron service install` | Registra la supervisione del sistema operativo; la modalità resident richiede che backend e owner siano arrestati |
| `omnitron service install --prepare` | Prepara definizioni di servizio owner/backend indipendenti senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione dell'owner installata separatamente dal guardian/backend selezionato |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e conserva il predecessore. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. L'installazione e l'avvio richiedono la verifica esatta. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Legge entrambe le anteprime di runtime conservate sotto l'identità di servizio Linux dedicata. |
| `omnitron service system-transition <operation>` | Supervisiona una transizione verificata della coppia systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` accetta anche l'SHA-256 di un precedente `prepared.json` quando si sostituisce un operatore diretto incompatibile rifiutato (il comando nascosto `omnitron service system-seal` sigilla una preparazione diretta non confermata). |
| `omnitron service receiver-completion --request <base64url>` | Completa un'installazione passiva del receiver non risolta a partire dalla relativa sorgente verificata conservata tramite un ispettore indipendente senza ripetere l'upload. |
| `omnitron service receiver-retention --request <base64url>` | Ritira solo i duplicati verificati `source/` e `runtime.tgz` di una precedente fase passiva del receiver dopo una normale installazione successiva. |
| `omnitron service user-enrollment --request <input>` | Ispezione in sola lettura dell'enrollment dello user-manager Linux (`--json` richiesto; non emette alcuna challenge di lease né mutazione). |
| `omnitron service user-operator <operation> --review <digest>` | Riceve o ispeziona un operatore user-manager Linux qualificato e inattivo (`inbox`, `place`, `inspect`) sotto il lease Fleet attivo. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara una proposta per lo user-manager Linux sotto il lease Fleet attivo senza emettere alcuna mutazione. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Associa un operatore verificato e un piano utente Fleet sull'host registrato (o ispeziona l'approvazione conservata). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Esegue una volta (`execute`) o osserva (`observe`) l'esatto comando dello user-manager approvato sotto il lease Fleet attivo (il worker nascosto `omnitron service user-pair-maintenance --selector <hex>` gestisce i blocchi del gateway verificati). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Ispeziona o ripristina una fence di staging passiva legacy durante una transizione di consegna di sistema Linux |
| `omnitron service recover-installation` | Ispeziona o ripristina un'installazione interrotta del servizio di sistema operativo |
| `omnitron service uninstall` | Arresta il daemon supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta supervisionando e cosa riporta |

La preparazione imposta per impostazione predefinita entrambi i ruoli sul runtime sigillato
selezionato. `--owner-runtime` seleziona un altro owner già installato e verificato tramite
il suo SHA-256 completo. Il suo eseguibile nativo e le capacità dichiarate devono soddisfare
il backend selezionato. Esegui l'installazione con lo stesso hash dell'owner, lo stesso hash
del backend selezionato e lo stesso ambito del servizio dopo l'arresto verificato. Ripeti
`service install --prepare` mentre è arrestato per verificare diversi ruoli installati. Il
piano salvato deve comunque appartenere alla stessa istanza, directory di esecuzione, ambito
e servizi nativi; il suo ambiente privato validato viene preservato esattamente, inclusi i
segreti assenti dalla shell corrente. Record salvati non validi rifiutano la preparazione.
L'installazione mantiene la corrispondenza rigorosa dei ruoli sotto il lock delle operazioni
di runtime e richiede processi arrestati e servizi nativi quiescenti; la sola assenza di un
PID è insufficiente. Non arresta servizi, non sceglie fallback né aggiorna automaticamente
le capacità di un vecchio owner. Gli aggiornamenti del solo backend utilizzano
`backend upgrade` e mantengono l'owner attuale.

| Piattaforma | Ambito (`--scope user\|system`) | Cosa viene scritto |
| ----------- | ------------------------------- | ------------------ |
| macOS | `user` (predefinito per master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |
| Linux | `system` (predefinito per slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono
il loro significato originario. Un `omnitron down` controllato esce con codice 0 e rimane
fermo; un crash o un `SIGKILL` esce in modo anomalo e viene riavviato automaticamente
(`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure` su systemd).
L'installazione del servizio non ti priva dell'uso di `down`.

In modalità coupled, il supervisore esegue lo stesso `daemon-entry.js` di cui
`omnitron up` effettua il fork — un unico percorso di codice del daemon con due launcher —
e tale punto di ingresso mantiene un pid guard a istanza singola, così i due non possono
mai effettuare entrambi il bind.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente aggiorna
i relativi contesti esbuild esistenti prima del lancio. Un'installazione di pacchetti
riparata viene risolta nuovamente anche quando i file sorgente dell'applicazione non
sono cambiati. CLI e RPC segnalano il successo solo per le applicazioni confermate
online; ispeziona un lancio fallito o in corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm del workspace consumer e il lockfile di distribuzione |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e lo osserva; `--stack <name>` abilita l'aggiornamento delle applicazioni locali osservate; `--reuse-only <digest>` riutilizza una build verificata senza ricompilare |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia una working tree locale arrestata sull'infrastruttura revisionata e continua l'osservazione. Aggiungi `--no-watch` per una singola esecuzione. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica gli import e mostra la sorgente attiva. Per uno stack, confronta i relativi output SDK e le generazioni attuali del proprietario con le ricevute di aggiornamento registrate. `--explain` esegue una diagnostica offline dei metadati del registry locale, della revisione/albero del checkout, di lockfile/input, delle versioni SDK risolte e di `previous.identity` (`device-changed-without-uuid`; le nuove ricevute macOS associano UUID del volume APFS + inode) senza contattare il proprietario (`admission: "not-checked"`). Supporta l'opzione globale `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Conferma un nuovo lancio `preserve` (o una modifica limitata ai `staticCheckoutFiles` dichiarati) su un registry SDK accettato e invariato senza toccare gli altri stack. Accetta ID di commit consumer completi in formato SHA-1 (40 caratteri esadecimali) o SHA-256 (64 caratteri esadecimali) minuscoli corrispondenti al formato oggetto del repository. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la prossima selezione di sviluppo richiede uno snapshot di ripristino. Ometti `--check` per conservarlo mentre i consumer stanno servendo. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un lancio SDK registrato rispetto al proprietario. Ometti `--check` per confermare un lancio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer arrestati, revisiona i file attuali. `--review <digest>` accetta lo stato revisionato e mantiene nella cronologia il precedente tentativo incerto. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Ripristina o prepara una transizione revisionata di un registry SDK congelato con artefatti di rollback espliciti (verificando gli ID oggetto consumer SHA-1/SHA-256 completi; alla prima transizione senza una ricevuta SDK precedente, può conservare un'esatta patch `@omnitron-dev/prism` committata per il rollback sotto `plan.before.rollbackPatch`; imposta `OMNITRON_SDK_INSPECTION_PNPM` su un binario pnpm assoluto quando ispezioni un progetto locale peer che blocca una versione diversa di pnpm) |
| `omnitron sdk vendored` | Ripristina gli archivi SDK committati e ne verifica l'integrità del lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte SDK conservati e i binding delle dipendenze senza ricompilare né installare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è locale
alla macchina. Il watcher viene eseguito in primo piano in `sdk dev`; il salvataggio
della selezione non crea un watcher in background. Mantieni quel comando in esecuzione
oppure riprendilo dopo l'uscita.

`recover` richiede una transizione conservata con proprietà dei file verificata e
applicazioni sorgente arrestate. Con `--stack`, controlla anche lo stack locale
specificato. Rifiuta di sovrascrivere modifiche non correlate o output la cui proprietà
non sia stata registrata prima di una build o di un'installazione interrotta. Il
ripristino recupera byte e binding; non riavvia le applicazioni né ne certifica la
disponibilità. Ispeziona `sdk status` e lo stato revisionato dello stack prima di
riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli input attuali della build
Turbo, il producer Node nativo e i digest di output. Segnala una build aggiornata solo
quando corrispondono al checkpoint di build salvato. Sorgenti o dipendenze modificate,
una build incompleta o un checkpoint precedente richiedono `sdk dev` per ricompilare;
l'ispezione non installa, non compila e non riavvia mai le applicazioni.

Per uno stack che esegue un'installazione confermata di un registry SDK, `sdk status --stack`
verifica anche le nuove generazioni di applicazioni prodotte da una catena di
aggiornamenti runtime `local-sync` accettati (utilizzando la baseline di sola lettura
`registrySdk` allegata da `runtime update prepare` quando un `registeredPath` collegato
si risolve al relativo `root` fisico e le generazioni attive, l'ID proprietario, l'ID
di arresto conservato e l'inventario corrispondono tra prepare, admit, restore e accept).
`registrySdk` funge da evidenza di baseline esclusivamente per `sdk status --stack`:
non modifica mai le ricevute di installazione né autorizza la selezione, il ripristino,
la riconciliazione o la migrazione dell'SDK, e non può essere emessa da un piano
interrotto, un rollback, un semplice stop/start, `preservationRenewal` o un checkout
modificato. Durante la conservazione dell'SDK, le righe di avanzamento riportano i file
regolari completati, i collegamenti simbolici e i MiB logici al massimo una volta ogni
2 secondi (e una volta in fase di `verify`).

L'osservazione dell'SDK utilizza Xec Loader per il monitoraggio del filesystem. A partire da Omnitron 0.4.9, le directory osservate e i file condivisi seguono il grafo dei task Turbo; gli input Turbo determinano se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi generatori e configurazione condivisa. Radici di osservazione non supportate o illimitate producono un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono accorpate e gli interventi effettuati durante una build vengono elaborati successivamente. L'output generato e le dipendenze installate non innescano un ciclo di ricompilazione. L'annullamento chiude i watcher e attende il completamento della build attiva.
Vedi [sviluppo SDK locale e deploy da registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un singolo repository con molti stack denominati. Registra il
repository una sola volta; le configurazioni nelle sottodirectory contribuiscono stack
a quel proprietario. Vedi [progetti e stack](./projects.md) per la composizione e il
consolidamento sicuro.

| Comando | Effetto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione possedute |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; l'opzione `--registration` preserva un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto opzionale, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta l'opzione globale `--json` |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Rimuove la registrazione (non elimina i file) |
| `omnitron project scan` | Scansiona i bootstrap delle app e ne segnala i requisiti infrastrutturali |

Alias: `omnitron proj` funziona allo stesso modo di `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente denominato all'interno di un progetto (valori tipici:
`dev`, `staging`, `prod`). Gli stack delimitano i deployment e l'infrastruttura
a un sottoinsieme delle app del progetto.

| Comando | Effetto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack tra tutti i progetti (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgole oppure `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stato per singola app all'interno dello stack (e attesa opzionale di conferma del deployment remoto) |
| `omnitron stack progress <project> [stack]` | Ultima osservazione di trasferimento remoto per stack, nodo e app, inclusi l'ID dell'operazione e l'eventuale ID della release |
| `omnitron stack diagnose <project> <stack>` | Verifiche dei prerequisiti in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Anteprima o conferma da parte dell'amministratore delle [osservazioni dei container preservati](#revalidate-local) (`--checkout-restart` funge da ponte per un precedente backend locale anteriore al ripristino del gateway al riavvio del checkout). Lascia le applicazioni arrestate o in esecuzione così come trovate. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Anteprima o conferma da parte dell'amministratore di un [ricaricamento Lua del gateway locale](#reload-local-gateway) su uno stack locale in esecuzione da working tree con container preservati (`--revalidate` verifica dopo un riavvio di Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revisiona una modifica del gateway locale dopo un avvio a freddo senza avviare le applicazioni.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Recupera una release mancante dallo store configurato, verifica l'ammissione del target e prepara gli archivi su uno stack locale o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Avvia lo stack. Una release esplicita diventa la selezione locale persistente. Gli avvii successivi la riutilizzano. Con `--infrastructure preserve`, `--add-application` / `--return-expansion` applicano o annullano l'espansione di una singola applicazione. |
| `omnitron stack start <project> <stack> --working-tree` | Avvia uno stack locale arrestato dal suo sorgente registrato e cancella la sua selezione di release. Gli stack solo-release rifiutano questa opzione. |
| `omnitron stack resume <project> <stack>` | Riprende la release mantenuta sui nodi in un arresto confermato del cluster. I risultati parziali e non confermati terminano con codice diverso da zero. Ispeziona ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. Il comportamento predefinito arresta applicazioni e container, mantenendo i volumi. Aggiungi `--keep-infrastructure` per arrestare le applicazioni preservando container e titolarità. Usa la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli di runtime (container, porte) |

Un arresto di manutenzione riservato alle sole applicazioni disabilita anche il ripristino
automatico delle applicazioni e preserva la release selezionata. Un riavvio del backend o
dell'owner non la riavvia; usa un comando `stack start` esplicito. Entrambe le modalità di arresto
condividono le stesse autorizzazioni, la revisione, il fence di esecuzione e le ricevute per nodo.
Un nodo remoto legacy che non è in grado di confermare la ritenzione blocca la preparazione
invece di ricevere un fallback distruttivo.
Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container sono nuovamente integri ma la loro generazione osservata
è cambiata, un amministratore può esaminare le evidenze sul backend in esecuzione.
Ciò richiede uno stack locale registrato che detenga la titolarità della propria infrastruttura,
un'allocazione mantenuta e un'approvazione di avvio `preserve` esistente.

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
o binding ingress bloccano la conferma. Nessuno dei due passaggi avvia applicazioni,
effettua il provisioning di container, seleziona una release o esegue migrazioni.

### Ricaricare un modulo Lua del gateway locale {#reload-local-gateway}

Su uno stack locale da working tree in esecuzione, con titolarità indipendente e con
un container gateway preservato, un amministratore può revisionare e ricaricare un singolo file
`lua/*.lua` esistente (modalità `0644`) modificato tra due commit Git distinti di 40 caratteri
senza arrestare le applicazioni o sostituire il container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'anteprima legge entrambi i commit dagli oggetti Git locali, verifica che HEAD, l'indice Git
e i file montati attivi corrispondano a `--to`, convalida i quattro mount in sola lettura
del gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
e restituisce `operation: "reload"` (oppure `"adopt"` quando un ricaricamento precedentemente
confermato attende solo la riconciliazione del monitor) insieme a un `digest` SHA-256
di 64 caratteri. Conferma con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Il ricaricamento verifica la configurazione di OpenResty, registra una ricevuta privata di intento in
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, invia un singolo segnale `HUP`,
attende i worker sostitutivi sotto lo stesso processo master e rinnova l'approvazione
di avvio salvata solo quando `launch` è `renew`. Se la conferma RPC va persa
durante l'operazione, la CLI termina con codice diverso da zero con `outcome: "unknown"` e non
riprova automaticamente; ispeziona nuovamente lo stack e l'anteprima prima di intraprendere un'altra azione.

Per uno stack locale disabilitato, usa `--retained-stop <uuid>` con l'arresto `--keep-infrastructure` corrente completato (un arresto a freddo del gateway in cui non è in esecuzione alcun monitor di infrastruttura attivo imposta `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` e richiede una conferma indipendente dell'inventario oltre a un `--review <digest>` esplicito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` si escludono a vicenda e `--retained-stop` deve essere un UUID v4 in minuscolo. Verifica ogni ID di container mantenuto, ora di avvio e hash Lua. Mantieni gli stessi commit e lo stesso UUID di arresto quando aggiungi `--review <digest>`. L'anteprima e la conferma riportano `savedStart: null` e `launch: "separate-review-required"`. Le applicazioni rimangono arrestate. La ricevuta del gateway non autorizza un SDK, un backup o una migrazione del database.

### Riavvio con infrastruttura preservata {#restart-with-preserved-infrastructure}

Per una release mantenuta, ispeziona l'avvio con preservazione prima dell'esecuzione:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Dopo l'arresto revisionato, utilizza il digest restituito per quell'esatto avvio:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

L'avvio con preservazione ricontrolla l'ammissione della release e le evidenze dell'infrastruttura nativa.
Salta il provisioning, il setup, le migrazioni, i caricamenti statici e il provisioning
dell'ambiente; una mancata corrispondenza rifiuta l'avvio. Una modifica al runtime o al percorso di installazione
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

Lo stesso report viene visualizzato in **Stacks → Diagnose** nella Console. Il JSON include
`checkedAt`, `durationMs`, `status`, `checks` strutturati e la copertura esplicita `deferred`.
Il codice di uscita `0` indica che i controlli dei prerequisiti sono stati superati, eventualmente con creazioni/download
pianificati; `1` indica che sono stati rilevati elementi bloccanti; `2` indica che le evidenze sono incomplete
o la richiesta non è riuscita. Un controllo dei prerequisiti riuscito non certifica le migrazioni del database
o l'avvio delle applicazioni. Non viene eseguito alcun provisioning né alcuna migrazione.

I controlli Docker locali includono la titolarità dichiarata dei container, le modifiche alle specifiche,
lo stato di salute, la disponibilità di immagini e volumi denominati, i bind mount e i conflitti delle porte dell'host.
I controlli sugli host di destinazione remoti rimangono esplicitamente incompleti; `infra inspect` e
`node check` forniscono evidenze complementari. La configurazione del progetto è la configurazione
caricata dal demone; ricaricala dopo aver modificato i file di configurazione del progetto.

### Spostare uno stack arrestato su un nodo revisionato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce dichiarazioni di deployment portabili sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione pubblica dell'host e i digest delle unità per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni dell'host revisionate utilizzando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i sottoindirizzi Monero mainnet emessi rispetto a un wallet utilizzando impronte con salt lette dallo standard input. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisiona la release e il destinatario di uno stack arrestato. Passando il digest restituito a `--review` si registra tale posizionamento (conferma gli avvii con `stack confirm-start --journal-run <ids...>`). |

Una decisione di posizionamento identifica la destinazione. Verifica lo stato di salute del runtime e i dati dell'applicazione dopo il lancio. [Ciclo di vita della release](./releases.md)

## Ciclo di vita dell'app {#app-lifecycle}

`omnitron watch` controlla l'osservazione dei sorgenti per una singola applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione (stampando `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` per sospenderla mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per le modifiche future.

Questi comandi accettano un argomento `[app]`. Senza specificare alcuna app,
operano su **tutte** le app gestite.

`start`, `stop` e `restart` producono solo output testuale e rifiutano `--json` e
`OMNITRON_OUTPUT=json` prima di avviare un'azione. Usa `omnitron list --json`
per un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------ |
| `omnitron start [app]` | Avvia un'app specificata tramite il demone in esecuzione. Un avvio esteso all'intera flotta può anche avviare un demone fermo. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica in sequenza i figli supervisionati per una specifica applicazione bootstrap, fermandosi al primo errore di un figlio, cambio di identità o timeout di salute di 30 secondi. Le applicazioni classiche vengono riavviate. L'attuale comando cumulativo invoca un riavvio completo. |

Usa un nome completo dell'applicazione come `omnitron start project/test/api` o `omnitron stop project/test/api` per limitare la richiesta a un solo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di avvio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede all'operatore di selezionare il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal progetto e dallo stack corrispondenti. Se un avvio nominale non riesce a raggiungere il demone, termina con un errore. Avviare il demone con `omnitron up` può anche avviare gli stack configurati. Usa `omnitron stop all` per indirizzare tutte le applicazioni gestite. Queste operazioni richiedono un demone reattivo. Conferma sempre lo stato osservato dell'applicazione con `omnitron list --json` dopo un messaggio di demone non disponibile o una connessione interrotta anziché riprovare alla cieca. Usa `omnitron down` per uno spegnimento esplicito del demone.

Uno `stop` nominale controlla il gruppo di processi corrente; **non** rende
persistente l'esclusione di un'applicazione in uno stack abilitato. Un successivo
avvio dello stack o un ripristino al boot può avviare nuovamente tale applicazione.
Non utilizzare una ricevuta di arresto riuscita come garanzia che una porta o
un'identità del workload rimanga disponibile per una sostituzione. `stack stop`
registra un'intenzione durevole per l'**intero stack**; non sostituisce
l'esclusione di una singola applicazione mentre le sue consorelle rimangono attive.
Il [contratto di owner con ambito](./backend-handoff.md#owner-compatibility) fornisce
la protezione di livello inferiore, ma il ciclo di vita pubblico per singola
applicazione non espone ancora tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una riga per app, poi una per processo della topologia |
| `omnitron status` | Panoramica dell'intero demone (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione risolta dell'ecosistema |
| `omnitron init [--force]` | Scrive uno starter nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma o `--force` esplicito. |
| `omnitron init --existing --check` | Visualizza in anteprima le dichiarazioni dei framework e la configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota di applicazione e stack per la registrazione. |

L'annullamento del prompt di sovrascrittura con Ctrl+C preserva la configurazione esistente ed esce con stato `130`. La sostituzione non interattiva richiede `--force`. A partire da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano funzionalità indipendenti per un nuovo [starter di progetto](./projects.md#choose-a-project). Per i workspace esistenti, segui la [guida alla registrazione](./projects.md#bring-an-existing-project).

**Lettura delle righe figlie di `omnitron list`.** Ogni riga rientrata
rappresenta una voce della topologia di processo dell'app, e due delle sue
colonne esprimono ciò che un singolo numero non può dire.

Una voce di pool — ovvero una che dichiara `instances > 1` — esegue più
processi e la riga stampa uno dei relativi PID, quindi mostra anche il
conteggio live dei worker: `transform (worker) ×2`. Quando tale conteggio si
discosta da quanto dichiarato dalla topologia, viene mostrato come `×1/2` in
giallo; `doctor` segnala la stessa discrepanza come riscontro.

`RST` mostra `-`, non `0`, quando nulla conteggia i riavvii di quella riga.
Il supervisore mantiene un conteggio dei riavvii per singolo figlio, e un pool
non è un figlio del supervisore, quindi per una riga di pool la risposta
accurata è che non viene tracciato. `0` farebbe sembrare identici "mai riavviato"
e "non conteggiato".

`UPTIME` è il tempo di attività del processo il cui PID è stampato nella riga —
non quello dell'app. Un figlio riavviato un'ora fa sotto un'app attiva da una
settimana indicherà un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector limitati della sezione **System** della Console. Un nodo specificato viene interrogato tramite la mesh autenticata. Il JSON include il target, i tempi di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per gli errori dei singoli collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio host troppo avanti. Il JSON contiene comunque tutte le misurazioni riuscite.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, tutte le applicazioni segnalate online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout di trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia dei deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi indipendenti di owner e guardian del backend. Consulta [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per preparazione, ripristino da crash, ambito di sistema e confini in caso di guasto dell'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Segue i log. Ometti `[app]` per leggere il log del demone stesso.

| Opzione | Effetto |
| ------ | ------ |
| `-f, --follow` | Trasmette in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Severità minima per `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
| `-g, --grep <pattern>` | Filtra tramite regex sul messaggio |
| `--file` | Legge dai file di log (fallback automatico quando il demone è offline) |
| `--status` | Mostra lo stato dell'acquisizione locale, della coda durevole e del commit su database |
| `--node <name-or-id>` | Legge i record replicati da un nodo remoto registrato; non ricorre mai ai file locali |

Usa l'handle completo dell'applicazione per la diagnostica in produzione:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` risolve un nome nodo o un prefisso ID univoco tramite il registro e
utilizza lo stesso contratto `OmnitronLogs.streamLogs` della Console. `--node` e
`--file` si escludono a vicenda. Ometti `--node` per la macchina locale. L'output
JSON registra l'origine e il nodo; un risultato vuoto non dimostra che non sia
avvenuta alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard interattiva da terminale che mostra in tempo reale lo stato per
singolo processo, CPU, memoria RSS e conteggio dei riavvii. Premi `q` per uscire;
rifiuta `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Report composito sullo stato di salute del demone e dell'applicazione basato
sugli indicatori di `titan-health`. Ometti `[app]` per il riepilogo completo
del demone; supporta `--json` ed esce con codice diverso da zero quando lo stato
complessivo è degradato o non sano.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Istantanea di CPU, memoria, latenza, contatori RPC correnti e conferma
dell'archiviazione delle metriche (`storage.status`). Supporta `--json`.

| Opzione | Effetto |
| --- | --- |
| `--local-postgres-waits` | Ispeziona le attese aggregate, i contatori delle tabelle, `databaseBytes` dell'intero database, le dimensioni delle relazioni (`metrics_samples`, `logs`, `sync_ingested`) e le dimensioni/scansioni degli indici di `metrics_samples` utilizzando il profilo PostgreSQL locale del control plane |

### `omnitron telemetry reset` {#telemetry-reset}

Gli amministratori possono azzerare separatamente le metriche e i log operativi dalla CLI o dalla Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Gli amministratori possono visualizzare in anteprima la dimensione della cronologia selezionata con `--dry-run` (comportamento predefinito). `--scope` accetta `metrics`, `logs` o `both`. `--review` e `--receipt` richiedono un UUID v4 in minuscolo e non possono essere combinati tra loro né con `--dry-run`; i flag duplicati `--scope`, `--review` o `--receipt` e gli argomenti posizionali in eccesso vengono rifiutati. Un reset elimina definitivamente tale cronologia per tutte le applicazioni nel database PostgreSQL del controller (`public.metrics_samples` e/o `public.logs`), incluse le copie sincronizzate. I record di audit, le ricevute di sincronizzazione, i file di log, i backup e i database remoti rimangono intatti. Dopo il reset possono comparire voci in coda o nuove voci.

Conferma una volta con `--review <uuid>` nella stessa sessione e nello stesso scope entro due minuti. Gli errori di validazione pre-avvio segnalano `outcome: "not-started"`. Se la risposta di conferma va persa, la CLI esce con stato `1` e restituisce `{ scope, outcome: "unknown", receiptCommand }`; ispeziona `--receipt <uuid>` con lo stesso scope invece di ripetere il reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata
e la disponibilità HTTP/TCP. Un processo attivo o un codice HTTP 200 non può
prevalere su un controllo applicativo fallito. Senza nome dell'app, include ogni
applicazione locale e l'infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per ottenere lo stesso report
strutturato. Sia la modalità leggibile sia la modalità JSON escono con stato 1
quando un qualsiasi controllo risulta degradato o non sano; l'output JSON
conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Scansiona i container Docker locali e gli host SSH registrati tramite
`OmnitronDiscovery.scanAll` per far emergere processi e container gestiti da
Omnitron non ancora tracciati nel registro. Utile quando si adotta una flotta
esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in
esecuzione. Il nome del processo è obbligatorio; le applicazioni classiche e i
processi singleton non possono essere ridimensionati. Il conteggio deve essere un
intero positivo sicuro. Un pool fisso accetta valori da 1 fino al valore
configurato di `maxInstances` (la dimensione dichiarata quando non è configurato
alcun massimo). Un pool automatico mantiene la propria dimensione iniziale
dichiarata come minimo e utilizza il massimo configurato, oppure quattro volte
la dimensione iniziale quando omesso.

Ciò modifica la composizione a runtime fino al riavvio. Non riscrive la
configurazione dell'applicazione; il riavvio ripristina la dimensione dichiarata
e lo scaling automatico rimane attivo. Il risultato riporta il conteggio osservato
del pool selezionato. Per gli agenti, `omnitron --json scale <app> <count> --process <name>`
restituisce la richiesta, l'osservazione e `lifetime: "until-restart"`. Se una
richiesta inviata va in timeout o il suo esito è sconosciuto, ispeziona quel pool
prima di riprovare.

L'owner deve annunciare `processPoolResize@1`. Un owner precedente rifiuta la
richiesta senza modificare l'applicazione. Aggiornare soltanto il backend non
aggiunge questa capacità a un owner in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un'unica scansione dell'intera installazione, che segnala i problemi
insieme alle evidenze che li identificano e al comando per risolverli.

Legge direttamente il database anziché passare dal demone,
perché un demone il cui schema è andato perduto continua comunque a rispondere
perfettamente alle RPC.

**Cosa esamina.** L'`id` di ogni rilevamento inizia con l'area da cui
proviene, quindi questa tabella corrisponde esattamente all'elenco usato nell'output:

| Area | Cosa controlla |
| ---- | -------------- |
| `daemon` | Se risponde, con quale rapidità, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | Le app gestite e i rispettivi sottoprocessi, e le porte dichiarate rispetto alle porte su cui rispondono |
| `disk` | Spazio libero sul filesystem dell'istanza e stato di salute di RAID o NVMe su Linux. [Ispeziona un avviso di archiviazione](./diagnostics.md#host-storage-health). |
| `infra` | I container dell'infrastruttura, la freschezza delle relative probe native (`infra.health-probe`), i margini di capacità di storage/MinIO e la copertura delle policy dei job (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), le porte pubblicate e i container scollegati dallo stack |
| `db` | Raggiungibilità, tabelle necessarie al demone, migrazioni in sospeso e dimensioni/bloat delle tabelle su `public.logs` e `public.metrics_samples` (inclusa l'età della riga più vecchia e le indicazioni per eseguire un'anteprima con `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sorgenti più recenti del rispettivo output di build, sorgenti mai compilati e un demone più vecchio della build che sta eseguendo |
| `webapp` | Se la console viene servita e se il suo proxy raggiunge il demone |
| `logs` | Un singolo messaggio che domina gli errori della giornata; ripetizioni predominanti pur senza un singolo messaggio dominante; righe salvate due volte; un'operazione ritentata senza limiti |
| `alerts` | Regole di avviso abilitate la cui espressione non può mai attivarsi |
| `metrics` | Se stanno arrivando letture di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file anziché dal demone |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il demone è raggiungibile dall'esterno di questo host |
| `doctor` | Un controllo fallito per cause proprie, affinché una lacuna non resti mai silenziosa |

| Opzione | Effetto |
| ------- | ------- |
| `--json` | Output leggibile da macchina (vedi sotto) |
| `--volumes-only` | Ispeziona i volumi montati su richiesta (raggruppati per impronta del socket, ID del dispositivo e del filesystem, rilevando `capacityVaries`) |
| `--compare-volumes <file>` | Confronta le osservazioni correnti dei volumi montati con uno snapshot JSON `--volumes-only` salvato |
| `--storage-job <file>` | Verifica un JSON `StorageJobPolicy` locale (`<= 128 KiB`, di proprietà del chiamante, senza link né permessi di scrittura per gruppo/altri; mutuamente esclusivo con `--compare-volumes`) rispetto a `OmnitronInfra.observeStorage()` senza riservare spazio né verificare le scritture (`data.jobCoverage`, `writeVerified: false`, rilevamento `infra.storage-job` in caso di copertura incompleta) |

Il codice di uscita è `1` quando almeno un rilevamento ha severità `error`,
quindi funziona come gate CI.

**Cosa significa "nessun problema rilevato".** Un controllo che non può essere
eseguito viene segnalato separatamente da uno che è stato eseguito e non ha trovato nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca cinque controlli e un
demone che non risponde ne blocca sette. Senza questa sezione, una
lacuna silenziosa e un risultato pulito produrrebbero lo stesso output, indirizzando
l'operatore in direzioni opposte.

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

`ok` significa "non è stato trovato nulla"; `complete` significa "è stato
esaminato tutto". Un gate che legge solo `ok` non è in grado di distinguere
un'installazione sana da una non esaminata.

I rilevamenti hanno un `id` stabile — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e così via. Una voce `skipped` indica l'id
con cui il controllo avrebbe segnalato il problema, oppure `prefix.*` quando un controllo
ne segnala diversi.

Vale la pena conoscere `project.config-unloadable` prima di averne bisogno:
il demone rifiuta di avviarsi con una configurazione che non riesce a caricare,
anziché avviarsi senza app, quindi questo rilevamento mostra ciò che avrebbe indicato un
`omnitron up` fallito nella directory di quel progetto. Il controllo
legge direttamente i file anziché interrogare il demone, perché un
demone che conserva una configurazione caricata ore prima non può sapere se il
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

Aggiungi `--native` per puntare direttamente all'host locale nativo. Su un demone master
gestito con radici virtuali configurate, queste radici attivano anche la
[protezione della riserva delle metriche del controller](./observability.md#virtual-host-reserve-protection).
Vedi [Radici di archiviazione e prenotazioni batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app — servizi esposti, dettaglio della
memoria, richieste in sospeso.

| Opzione | Effetto |
| ------- | ------- |
| `--graph` | Mostra il grafo delle dipendenze DI attivo anziché memoria/servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un singolo token e alla relativa chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinito `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono interpretati come JSON quando hanno l'aspetto di JSON,
altrimenti come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'applicazione (dopo aver unito le sovrascritture
di progetto, stack e per singola app) con i valori segreti oscurati per impostazione predefinita. Supporta
`--json`.

| Opzione | Effetto |
| ------- | ------- |
| `--reveal` | Mostra i valori segreti in chiaro (solo `admin`; chiama `OmnitronDaemon.revealEnv` e registra una voce nell'audit trail) |

## Demoni remoti {#remote-daemons}

Usa gli stessi [controlli di ruoli e processi](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Rimuove la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias\|uuid> [--health]` | Ispeziona i ruoli in esecuzione, le osservazioni dei proprietari e i processi delle applicazioni tramite alias o UUID esatto del nodo registrato (passa `--health` per includere lo stato di salute attuale di demone/app con codici di errore delimitati) |

## Operazioni sulla flotta {#fleet-operations}

Aggrega su tutti i nodi remoti (e sul demone locale).

| Comando | Effetto |
| ------- | ------- |
| `omnitron fleet status` | Stato complessivo della flotta |
| `omnitron fleet health` | Stato di salute della flotta |
| `omnitron fleet metrics` | Metriche aggregate della flotta |
| `omnitron fleet list` | Elenca i membri della flotta con freschezza dell'heartbeat e revisioni attive dei blocchi di posizionamento |
| `omnitron fleet drain <member-id> [--apply]` | Visualizza in anteprima (predefinito) o applica un blocco di posizionamento sull'endpoint esatto; i processi in esecuzione restano attivi |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Visualizza in anteprima o rimuove un blocco di posizionamento quando il membro ha un heartbeat recente (`<= 30s`) e una revisione corrispondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Visualizza in anteprima o rimuove un blocco di posizionamento su un membro offline e lo contrassegna come offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica un pool di asset statici locali pubblicato in precedenza rispetto ai byte fissati di richiesta e ricevuta |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Osserva una transizione diretta di sistema Linux e l'anteprima di avvio del rollback salvato senza arrestare i carichi di lavoro |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Guida o ispeziona una transizione di sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` richiede `--review <sha256>` dal digest della ricevuta accettata `runtime update status --journal` dell'host per riconciliare un'installazione diretta completata in modo indipendente su un piano schema-5 non tentato |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Sigilla una preparazione Linux diretta non confermata tramite un operatore indipendente verificato senza avviare una sostituzione |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Completa o ispeziona un'installazione passiva del ricevitore non risolta utilizzando un ispettore indipendente installato |
| `omnitron fleet rollout user-enrollment <file>` | Ispeziona in sola lettura un gestore utenti Linux registrato prima di costruire una `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Posiziona o ispeziona un archivio operatore del gestore utenti Linux revisionato senza attivazione |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Osserva un gestore utenti Linux registrato e restituisce un piano per approvazione separata |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Consegna un piano del gestore utenti revisionato al destinatario registrato senza applicarlo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Esegue una sola volta (`execute`) o osserva (`observe`) l'esatto comando del gestore utenti approvato |

Per un sistema Linux registrato, segui [consegna e transizione](./cluster.md#linux-system-delivery).
Per gli asset dell'applicazione, vedi [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------- |
| `omnitron cluster status` | Autorità confermata, motivo, freschezza del lease, epoca e operazioni delimitate al destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente come amministratore |

Le operazioni sul cluster richiedono `cluster.enabled: true` nella
configurazione del demone.

## Segreti (crittografati a riposo) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------ |
| `omnitron secret set <key>` | Memorizza un segreto tramite input da terminale nascosto o stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decrittografato |
| `omnitron secret list` | Elenca tutte le chiavi (valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializza o ruota atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` all'interno di `0700`) a partire da un segreto JSON nel vault `{ "user", "password" }` per i [controlli di integrità JSON-RPC limitati](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` si connette al controller locale attivo selezionato, esegue una lettura dal vault, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e i token delle credenziali in ASCII stampabile (rifiutando `"`, `#`, `\` e `:` in `user`), serializza i writer concorrenti tramite una directory di staging `.{name}.pending` con permessi `0700`, esegue `fsync` sul file e sulla directory padre e rinomina atomicamente `health.netrc` nella destinazione finale. Rifiuta symlink, hardlink, file non gestiti, permessi o UID errati o dimensioni superiori a 4096 byte; un writer interrotto lascia `.{name}.pending` a bloccare nuove sincronizzazioni finché l'operatore non verifica l'uscita e ripulisce lo staging. Monta la directory padre in sola lettura nel container anziché eseguire il bind diretto del file.

Il daemon memorizza una busta crittografata nel proprio state store SQLite; il precedente file `~/.omnitron/secrets.enc` è una sorgente di migrazione legacy. Un daemon in esecuzione detiene la proprietà delle scritture nel vault. Una scrittura RPC rifiutata non ricorre mai al fallback della modifica diretta dei suoi file.

Ometti il valore per inserirlo senza eco nel terminale oppure forniscilo da una sorgente sicura su stdin. L'input è limitato a 64 KiB; viene rimosso un eventuale LF o CRLF finale. L'input vuoto e le sorgenti in conflitto (posizionale/`--stdin`) vengono rifiutati. I valori posizionali restano compatibili, ma emettono un avviso perché la cronologia della shell e gli argomenti di processo possono esporli. `secret get` stampa intenzionalmente il valore; usalo solo quando tale output è previsto.

Mantieni i riferimenti nella configurazione del progetto, ad esempio `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano quale applicazione riceve il valore. Non inserire credenziali nei file sorgente, nei bundle frontend o negli argomenti dei comandi. La crittografia a riposo non elimina la necessità di proteggere la passphrase del vault, i backup dello stato e l'account dell'host.

Il deployment remoto invia la configurazione risolta e l'ambiente di migrazione attraverso il canale SSH stdin di Xec, anziché incorporare le credenziali negli argomenti dei comandi. Il lease di deployment esistente continua a delimitare tali operazioni. La configurazione del nodo viene materializzata in file privati (0600) in modo che le applicazioni possano riavviarsi indipendentemente dal controller; un amministratore di quell'host può leggerla. L'output della migrazione utilizza il redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare direttamente i valori dei segreti. Le migrazioni fallite o interrotte non vengono ritentate automaticamente: ispeziona il relativo registro prima di decidere se eseguirle nuovamente.

## Deployment {#deployment}

### Deployment del progetto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` esegue una pipeline di deployment a singolo passaggio registrata (verificata rispetto a `OMNITRON_DEPLOYMENT_TARGET` — vedi [Verifica di una ricevuta di deployment](./releases.md#deployment-target)) oppure una sostituzione nativa di release immutabile sottoposta a revisione:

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

Puoi anche distribuire o eseguire il rollback di una release compilata direttamente tramite `omnitron stack start <project> <stack> --release <id>`. Il ritorno a una release precedente utilizza lo stesso flusso di lavoro revisionato con l'ID precedente. Per uno stack locale, vedi [Fissaggio di uno stack locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` sono rifiuti mantenuti deliberatamente: escono con codice diverso da zero senza modificare le applicazioni perché il loro precedente percorso per-app non poteva né installare una versione richiesta né ripristinare un artefatto precedente. Anche le corrispondenti mutazioni RPC rifiutano prima di apportare modifiche al database o ai processi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefatto applicativo senza distribuirlo né avviarlo. Per compilare una release con commit sorgente, manifest e gate, usa `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per ogni container Tor su questa macchina, oppure restringi la vista a un singolo `[project]` e `[stack]`. Supporta l'opzione globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruttura {#infrastructure}

Gestisce i container di infrastruttura (Postgres / Redis / MinIO / personalizzati) predisposti secondo la configurazione `omnitronConfig.infrastructure` di ogni app.

| Comando | Effetto |
| ------- | ------ |
| `omnitron infra up` | Predispone e avvia tutti i servizi di infrastruttura |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente e ne preserva i volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host oppure risolve uno stack registrato e ne mostra i container locali o le osservazioni remote per singolo nodo. [Lettura dell'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log di uno o di tutti i servizi di infrastruttura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue una query SQL singola. Il comando restituisce lo stato di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisiona (`--dry-run`), esegue (`--review` + `--request-id` dopo aver arrestato le app con `--keep-infrastructure`) o ispeziona (`--status`) le migrazioni tramite il proprietario dello stack registrato (`OmnitronProject`); aggiungi `--release <id> --ledger <file>` per le migrazioni locali di release preparate con registri per programma. Senza `--stack` su un ecosistema standalone, esegue gli script `pnpm run migrate` del workspace in ordine di dipendenza. Vedi [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container di proprietà utilizzando i loro volumi esistenti. |

Le mutazioni dirette dell'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack denominati, usa il ciclo di vita di progetto e stack per predisporre o rimuovere i container. Un nodo registrato richiede l'ammissione tramite il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la proprietà e utilizzano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida offline una definizione JSON e il relativo grafo delle dipendenze |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline show <id>` | Ispeziona una definizione e la sua revisione corrente |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON oppure sostituisce la sua revisione sottoposta a revisione senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Persiste una richiesta stabile sottoposta a revisione senza eseguirla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Acquisisce e avvia una sola volta una richiesta preparata |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Riprende un checkpoint sottoposto a revisione senza rieseguire il lavoro già completato |
| `omnitron pipeline reconcile <runId>` | Ispeziona le ricevute di avvio remote senza inviare nuovo lavoro |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Ispeziona passaggi, tentativi, stato, output conservato e verifica opzionale della ricevuta shell |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende l'esecuzione di proprietà |

Tutti i metodi RPC delle pipeline richiedono `admin`. I parametri sono dati, non sostituzioni di codice sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero per il comando di stato. Vedi [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------ |
| `omnitron backup create [database]` | Esegue il backup di un database oppure di tutti i database degli stack provvigionati localmente se non viene specificato alcun argomento |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto corrente degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Esamina i database dello stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del daemon su questo host |
| `omnitron backup list` | Elenca i backup con i rispettivi ID, stack, destinazione e bucket |
| `omnitron backup restore <id>` | Ripristina all'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un database, tutti i database (`all`) o un passaggio `full` |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, il relativo esito più recente e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per omettere un database locale da un passaggio ricorrente `all` o `full`, configura
un'[esclusione pianificata del database](./configuration.md#scheduled-database-exclusions)
sul daemon proprietario della relativa pianificazione. `omnitron backup schedules` identifica
i database disponibili esclusivamente per il backup manuale. Il relativo output JSON include la proprietà
`scheduledDatabaseExclusions` caricata e gli `excludedDatabases` di ciascun passaggio. Un comando manuale
`omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Usa esplicitamente il progetto e lo stack per i backup delle risorse. L'infrastruttura mantenuta
mentre i writer dell'applicazione sono arrestati rimane indirizzabile. Il daemon verifica
la proprietà del container e utilizza il suo ID immutabile. L'indice degli archivi registra il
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

Un passaggio `full` segnala ciascuna destinazione in modo indipendente, inclusi gli inventari dei bucket
non dichiarati e gli errori. Copre le risorse provvigionate sul daemon ricevente;
non contatta automaticamente i daemon remoti. L'inventario dei bucket MinIO proviene
dai `buckets` dichiarati dello stack. L'acquisizione esplicita di un artefatto può indicare un altro
bucket su quello stesso servizio provvigionato.

I contenuti degli oggetti vengono trasmessi in streaming attraverso la pipeline di backup condivisa con concorrenza limitata.
Ciascuna operazione possiede una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi host. Uno snapshot viene pubblicato solo dopo il trasferimento e la convalida
dell'archivio. Modifiche dell'inventario durante la copia, nomi di oggetti non supportati e nomi
che entrano in collisione su un filesystem portabile causano un errore esplicito.

Questi archivi di oggetti preservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Un passaggio completo non è uno snapshot atomico tra servizi.
Metti in quiescenza i writer quando è richiesta la coerenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare i writer.

I dump dei database utilizzano un file di staging privato e una scadenza unica per il processo locale,
la compressione, le scritture su file e la pubblicazione. Il budget predefinito per il trasferimento del database è di
30 minuti per dump o ripristino. Configuralo su ciascun daemon, come descritto in
[policy di backup del database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory che lo contiene vengono sincronizzati prima che venga confermata l'avvenuta pubblicazione. Se non è possibile
confermare la pubblicazione o l'indicizzazione, una destinazione completa viene conservata e l'errore
indica il file e l'incertezza. Ispeziona quel percorso e l'indice dei backup prima di
ripetere l'operazione.

I record `.meta.json` storici vengono rimossi solo dopo che l'indice SQLite conferma in modo durevole
la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o una
rimozione non riuscita del file conservano l'origine per un nuovo tentativo successivo. Ciò protegge l'indice;
non verifica che un archivio possa ripristinare i dati della relativa applicazione.

Richieste non riuscite, acquisizioni parziali e un passaggio di acquisizione vuoto restituiscono uno stato di uscita CLI
diverso da zero. Le mutazioni di ripristino e pianificazione richiedono una conferma positiva.
I comandi di lettura distinguono i dati diagnostici mancanti da un indice vuoto e mostrano comunque
gli stack non coperti quando non esistono backup o pianificazioni. Un passaggio pianificato precedentemente non riuscito
rimane come avviso in una query di stato altrimenti riuscita.

`omnitron backup schedules` segnala il budget effettivo per il trasferimento del database e
`databaseFreshness` (`source: 'postgres-index'`, che suddivide i database PostgreSQL locali
inventariati in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, oltre a `unreachableStacks` e `inventoryIncomplete`,
inclusi anche in `omnitron backup list`) accanto
alle pianificazioni e ai relativi ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto costituisce un'operazione non riuscita, mai un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file di avvio personali di `psql` e si arrestano al primo errore
SQL. Né un errore SQL né un timeout eseguono il rollback delle istruzioni già applicate alla
destinazione: il ripristino non è una singola transazione. Mantieni fermi i writer e
ispeziona la destinazione prima di decidere se eseguire nuovamente il ripristino o recuperare
in altro modo.

L'uscita di un client Docker locale non dimostra che il comando all'interno del container sia stato
arrestato. La pipeline segnala la pulizia non risolta anziché dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo daemon;
i trasferimenti S3 e gli archivi Tor hanno limiti separati. Gli override per singolo database e
la terminazione verificata di `exec` all'interno del container non sono implementati.

### Ispezionare e riconciliare un'operazione {#backup-operation-recovery}

**Disponibile da Omnitron 0.4.13.** Questi comandi espongono il contratto delle operazioni
`OmnitronBackups` esistente. Utilizzano le stesse ricevute del controller;
non esiste un registro separato dei job nella CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` elenca i tentativi di backup e ripristino non completati. Con un UUID completo
legge quel tentativo, inclusa la relativa cronologia terminale. L'ispezione è di sola lettura.
L'annullamento e la riconciliazione richiedono un amministratore e la revisione esatta
che è stata ispezionata. Una revisione obsoleta fallisce senza recuperare una versione più recente e
ripetere l'azione.

`reconcile` osserva la stessa esecuzione; non ripete mai un dump o un ripristino.
`cancel` chiede al proprietario di arrestare quel tentativo e ne attende la conferma entro il limite temporale.
Una riconciliazione riuscita può restituire un backup **non riuscito** (`failed`): ciò significa che l'arresto
della sua esecuzione è stato confermato, non che sia stato creato un archivio. Un esito non completato o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta completa
nell'errore JSON. Un tentativo non esaminato mantiene la propria rivendicazione sulla risorsa. Nessuno dei due comandi promuove
un archivio incompleto o inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggi il relativo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` indica che la scadenza è
trascorsa e che l'esecuzione richiede ancora la riconciliazione. L'UUID dell'operazione collega la
ricevuta alla diagnostica del daemon con la fase di trasferimento e il conteggio dei byte
dell'archivio. Nelle build precedenti, cerca il passaggio pianificato corrispondente o l'errore del daemon
quando una ricevuta segnala soltanto `BACKUP_FAILED`.

### Esaminare un backup sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può utilizzare `omnitron backup acknowledge`
per consentire un nuovo backup senza affermare che quello precedente sia riuscito, fallito o arrestato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, il motivo, il timestamp e la revisione
esaminata nella ricevuta originale. Il suo stato rimane `unknown`; non esistono
prove di completamento né un archivio certificato. Gli archivi esistenti e i file di staging
non risolti rimangono intatti. Il vecchio ID operazione non può essere eseguito nuovamente. Un **nuovo** ID di backup può
rivendicare il database, mentre il ripristino e gli altri effetti su quella risorsa rimangono bloccati
finché la riconciliazione nativa non conferma che la vecchia esecuzione si è arrestata o è assente.
Il controller rifiuta l'esame mentre possiede ancora il tentativo o sta preparando un
handoff del runtime. `backup operations` continua a mostrare i tentativi sconosciuti esaminati.

Uno stato di uscita pari a zero conferma soltanto che la revisione è stata salvata. Dopo una risposta
interrotta, ispeziona la ricevuta originale anziché ripetere la decisione con una
revisione più recente. L'annullamento e la riconciliazione mantengono i propri controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` utilizza lo stesso journal delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita, lo
spegnimento pulito del proprietario registrato e le prove dei processi nativi, oltre a un runtime selezionato
che supporti l'esame dei backup. Il comando **non** arresta i servizi autonomamente. Prepara
la finestra di manutenzione e il rollback prima di seguire questo percorso; il normale comando online
non richiede alcun arresto su un controller compatibile.

Una volta registrato un esame, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non possa preservarne la cronologia e la restrizione sul ripristino.
Il rollback deve mantenere un backend compatibile, anche se le release applicative o il
proprietario dell'esecuzione tornano alle versioni precedenti. Si tratta di una decisione di ammissione,
non della riparazione della ricevuta di esecuzione mancante.

Le pianificazioni persistono tra i riavvii del daemon; non vengono eseguite mentre il daemon è inattivo.
L'acquisizione attiva, il ripristino e la conservazione pianificata bloccano l'handoff del backend. La preparazione
sospende l'ammissione delle pianificazioni e un handoff interrotto riattiva le pianificazioni persistenti.

Omnitron 0.4.9 protegge inoltre le operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione dell'archivio è asincrona, pertanto l'eliminazione di file di grandi dimensioni non arresta
le RPC né gli heartbeat. Il ripristino e l'eliminazione di un singolo archivio sono serializzati; gli archivi indipendenti
rimangono indipendenti. Un'eliminazione viene confermata solo dopo che i relativi file e la
voce dell'indice sono stati rimossi. In caso di errore, ispeziona l'ID segnalato prima di riprovare:
i file potrebbero essere già assenti mentre l'indice conserva la pulizia incompiuta.
L'elenco non completa mai implicitamente tale eliminazione.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Scala un deployment |

## Nodi (macchine dell'infrastruttura) {#nodes-infrastructure-machines}

Registra macchine fisiche o virtuali per operazioni sulla flotta e
deploy remoti. A differenza dei `remote daemons`, i nodi sono target SSH
che possono eseguire o meno un demone.

| Comando | Effetto |
| ------- | ------- |
| `omnitron node list` (alias `ls`) | Nodi registrati e ultima connettività osservata. `--json` restituisce gli ID completi in `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (vedi i flag di seguito) |
| `omnitron node update <id> ...` | Aggiorna un nodo |
| `omnitron node remove <id>` (alias `rm`) | Rimuovi un nodo |
| `omnitron node check [id]` | Controllo di connettività (tutti i nodi se omesso) |
| `omnitron node ssh-keys` | Elenca le chiavi SSH disponibili in `~/.ssh/` |
| `omnitron node reconcile <node>` | Ispeziona le metriche storiche non verificate; solo amministratori |
| `omnitron node alert-drill <node> [--reconnect]` | Accoda e verifica un [incidente di test contrassegnato](./observability.md#alert-drill) da un worker registrato. Richiede un amministratore. |

Usa `omnitron --json node list` per l'automazione della flotta. Ogni nodo include il proprio ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato null indica che il controller non ha ancora alcuna osservazione. Lo stesso comando funziona anche con controller meno recenti.

Gli strumenti browser e CLI che interpretano i risultati grezzi del node-check possono importare
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e i tipi `OmnitronCheck` /
`OmnitronFinding` da `@omnitron-dev/omnitron/node-check`. Classificano
ogni osservazione in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
in modo che timeout SSH o output malformati non vengano mai interpretati erroneamente come `not-installed` o
`not-running`.

Per l'autenticazione con chiave SSH, il registro dei nodi conserva un riferimento a un file o una chiave privata cifrata. La lettura o la modifica di un nodo mostra **Keep stored key** per una chiave inline. La modifica di host, porta o account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault durante l'avvio. Se il vault non è disponibile, la credenziale originale viene conservata per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è di sola lettura a meno che non venga specificato `--restore`. Confronta i campioni
conservati dalla sorgente con PostgreSQL usando il timestamp originale, il valore e le etichette
normalizzate. I campioni corrispondenti vengono riutilizzati; i campioni mancanti vengono ripristinati tramite la
transazione di storage durevole di Titan. La sorgente accetta la prova solo dopo tale commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha come valore predefinito `1` e accetta `1..2000`; una pagina contiene al massimo 256 voci
e 2 MiB. L'output JSON include i conteggi, le righe sorgente non risolte e un oggetto `continuation`.
Riprendi i suoi campi `after`, `through` ed `epoch` usando `--after`, `--through` ed
`--epoch`. Dopo una conferma fallita, riprova con lo stesso cursore. Ripetere una
riparazione completata non crea nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo più vecchio senza
voci non verificate risponde come no-op. Per un nodo più vecchio con lacune, prepara un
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
| `--ssh-secret-stdin` | — | Prompt nascosto da terminale, oppure lettura da pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, un terminale interattivo mostra un prompt mascherato: **Invio**
invia la password o la passphrase della chiave e **Ctrl+C** annulla senza modificare il nodo.
Una pipe viene letta fino a EOF; un singolo LF/CRLF finale viene rimosso, mentre gli spazi vengono preservati.
L'input è limitato a 64 KiB. I segreti non vengono mai passati come argomenti da riga di comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

In `node update`, il segreto appartiene al metodo di autenticazione registrato del nodo, a meno che
`--ssh-auth` non lo modifichi esplicitamente. Pertanto un nodo esistente autenticato tramite chiave riceve una
passphrase per la chiave senza dover ripetere `--ssh-auth key`.

## Webapp (interfaccia Console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia la Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container appartenente a questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre la Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 fornisce un unico ciclo di vita della Console per CLI e demone. `start` utilizza
il socket amministratore locale del demone attivo, le sue porte configurate e la
policy di pubblicazione. `status` e `stop` ispezionano Docker in modo indipendente, quindi un
backend guasto non impedisce di arrestare la relativa Console. Un aggiornamento del runtime revisionato attivo
riserva le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale.
Queste operazioni locali sul ciclo di vita utilizzano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano il flag globale `--json`. L'output di `build` include `distPath` e
`durationMs`; l'output del sottoprocesso di build viene catturato. `start` riporta i valori osservati
`running`, `healthy`, `port`, `url` e `autoStart`; `stop` riporta `stopped` e
`autoStart`. Un `autoStart` null indica che non esisteva alcuna configurazione salvata del demone da
aggiornare. `open` attende il launcher del browser di sistema e riporta `browserOpened`
e se ha prima avviato la Console.

Gli errori del ciclo di vita distinguono tra `outcome: "not-started"` (ad esempio, il demone
è assente), `"unknown"` (l'operazione sul container è fallita e potrebbe aver apportato modifiche
parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo,
come l'apertura del browser di sistema, è fallito). Un esito `applied`
non comporta un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Knowledge base (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron kb mcp` | Avvia il server stdio MCP per assistenti AI |
| `omnitron kb index [--full]` | Reindicizza la knowledge base (`--watch` è accettato dal parser nella `v0.4.48`, ma esegue una reindicizzazione una tantum ed esce) |
| `omnitron kb status` | Stato di salute e statistiche dell'indice KB |
| `omnitron kb query <question>` | Esegui una query di test sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ------ | ----------- |
| `0`  | Successo |
| `1`  | Errore generico (demone non raggiungibile, errore di autorizzazione/RPC, errore di configurazione, gate fallito o elemento bloccante) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, mancata corrispondenza del checksum in `migrate verify`, `OmnitronCluster` non disponibile in `cluster status`, oppure evidenze incomplete in `stack diagnose` / `release status` |
| `130` | Interrotto con `Ctrl+C` (`SIGINT`) |

In combinazione con l'output `--json`, questo è sufficiente per orchestrare qualsiasi pipeline CI o
di agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — invia in pipe a jq per qualsiasi
  verifica automatizzabile.
- **`omnitron logs my-app -f --grep error`** — segui i log filtrando su un
  pattern critico.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la
  stringa JSON tra virgolette per l'argomento.
- **`omnitron status` prima di `up`** — verificare cosa è già in
  esecuzione evita doppi avvii accidentali.
- **`omnitron --json`** nei flussi di lavoro con agenti — non effettuare mai il parsing
  dell'output formattato; non è stabile.

## Release {#releases}

`omnitron release` compila e verifica gli artefatti dai commit di progetto e di
runtime. Vedi [Release e verifica](./releases.md) per i comandi di build, attestazione,
trasferimento nell'artifact store e retention.

Usa `omnitron release status <project>` per vedere gli stati attuali degli stack, la raggiungibilità
dei nodi e i conteggi delle applicazioni accanto agli ultimi deploy registrati.
`--json` trasporta le stesse evidenze. L'uscita con codice `2` segnala una risposta incompleta,
inclusa un'identità di release corrente non riportata; non deve essere interpretata come
"nessun deploy presente". `release list` e `show` descrivono gli artefatti sul controller
e la cronologia di audit, non attestano che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita di sola lettura
degli archivi conservati di ciascuno stack, del bootstrap e della build del framework
segnalata. Non riavvia le applicazioni né modifica le loro evidenze di avvio. Lo
SHA-256 dell'archivio e il conteggio dei byte identificano ogni release corrispondente nel catalogo; modifiche,
corrispondenze ambigue e backend di nodo non disponibili restano visibili. Il JSON mantiene questi
risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit.
Un bootstrap corrispondente è un controllo parziale, non la prova di tutto il codice installato o caricato.
L'operazione è disponibile per i viewer ed è vincolata a limiti di nodi, archivi e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni importanti |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento per gli account del progetto su uno stack remoto. `--username` crea un account e salva la relativa password generata nel vault; `--show` e `--census` lo ispezionano. `--remove` richiede l'ID dell'account. Il progetto fornisce il proprio modello dei ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Interroga direttamente il blocco di manutenzione del gateway per impostazione predefinita (distinguendo errori di trasporto, canale dati, comando e JSON senza leggere l'ambiente del container). `on --minutes 15` imposta un blocco a tempo limitato e `off` lo rilascia (separando i gateway arrestati dalle ispezioni di container non riuscite). Passa `--user-hold <hex>` con `--json` (vietando `--minutes`, vincolato rigorosamente alla release remota selezionata dello stack e al destinatario registrato) per le azioni di manutenzione user-pair revisionate `review`, `hold`, `verify` e `release`. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione indicata su un daemon remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Le importazioni identiche riutilizzano la voce immutabile del catalogo. |
| `omnitron fleet rollout builds` | Elenca i commit del catalogo, le architetture, le versioni di Node e i digest. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build del catalogo corrispondenti. `--apply` invia il piano dopo che ogni nodo si è qualificato. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento gestito del backend revisionato nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato (inclusi `Selection revision at preflight <N>` / `preflightSelectionRevision`) e il risultato di ciascun server. Usa `--wait` per seguirlo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica un risultato incerto rispetto alle evidenze correnti del nodo (usa `--superseded-by` quando riconcili rispetto a un commit sigillato più recente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Comandi per la consegna di sistema Linux registrata, l'ammissione/completamento del ricevitore, la sigillatura della preparazione e il ripristino passivo degli stage-fence. Consulta [Consegna di sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandi per la registrazione in sola lettura del user-manager Linux, la consegna di coppia, il binding al piano e il passaggio di consegne residente monouso. Consulta [Consegna di sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mantiene i pool immutabili di asset statici tra le release su un nodo remoto o localmente (`--local`). Consulta [Pool immutabili di asset statici](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flusso di lavoro locale del custode su socket Unix per l'approvazione bilaterale Ed25519 + X25519 dei binding infrastrutturali legacy. Consulta [Binding infrastrutturali mantenuti](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Ispeziona le CLI dei provider Agent Studio installate localmente e la disponibilità degli adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Collega un adapter di sottoscrizione locale a uno spazio di lavoro del progetto o a una sala di pianificazione. Consulta [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla le versioni mantenute. Un working tree sporco richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un segreto del vault senza stamparne il valore. `--bytes` accetta 16–1024, valore predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una coppia formata da password RPC e valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi dell'host remoto senza modificarli. Selettori opzionali ripetibili: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche del control plane, dalle più recenti. Filtra con `--action`, `--resource`, `--actor` e `--before`. Prosegui alla pagina successiva con `--before-id <entry-id>`; non combinare le due opzioni di cursore. `--limit` accetta 1–500, valore predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` mostra un'anteprima della rimozione in transazioni sottoposte a rollback
e `--leftovers apply` richiede la rimozione con commit. Ispeziona il censimento e la
policy del progetto prima di applicare la pulizia.

Le ricevute dei piani della flotta espongono le `backupOperations` di ciascun target. La CLI e la Console
mostrano i rispettivi ID, revisioni e risorse prima di applicare il piano. Gli archivi completati
restano disponibili. Un tentativo terminato non richiede alcuna cancellazione; i tentativi attivi
modificati o nuovi richiedono una nuova revisione. Il rollback automatico non possiede l'autorizzazione
per annullare i backup avviati dopo la pianificazione.

## Ripristino della flotta e ingress gestito dall'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare
l'attivazione di un bundle dalla relativa ricevuta. Usa la ricevuta prodotta dall'operazione
pertinente; il ripristino non è una nuova release né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host in modo indipendente dagli stack
applicativi. Le operazioni guidate da manifest utilizzano `expectedGeneration` per i controlli
compare-and-swap, così che un piano obsoleto non possa sovrascrivere uno stato del proprietario più recente:

- `omnitron --json infra ingress configure <host.json>` — configurazione iniziale immutabile una tantum del proxy dell'host
- `omnitron --json infra ingress status` — legge le generazioni configurate e osservate, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verifica di ammissione in sola lettura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging immutabile + `nginx -t` reale (`nativeConfigValidated: true`, restituisce `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — pubblicazione atomica del symlink + conferma di loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale)
- `omnitron --json infra ingress remove <manifest.json>` — rimuove un proprietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — esegue il rollback di un proprietario usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — esegue il rollback di un passaggio di consegne iniziale legacy di sequenza 1 dell'origin prima che si unisca un altro tenant
- `omnitron --json infra ingress recover` — riconcilia una pubblicazione interrotta o un journal di takeover

Consulta [Ingress pubblico di proprietà dell'host](./infrastructure.md#host-owned-public-ingress) per gli schemi dei manifest e i prerequisiti di takeover.

Per una finestra di manutenzione controllata, preserva i domini, il TLS e le
porte riservate del proprietario e usa `[{ "path": "/", "deny": 503 }]` per le location di ciascuna rotta.
Esegui la validazione e l'applicazione prima di modificare i relativi servizi o i mount statici. HTTPS restituisce
`503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie
rotte. Conserva la generazione precedente e la revisione del proprietario in manutenzione per
`infra ingress restore`. Apri il traffico solo dopo il superamento dei controlli privati di readiness.
Il ripristino dell'ingress modifica il routing, non i processi applicativi o i dati. Lo stato di manutenzione
persiste tra i riavvii del daemon fino a una pubblicazione o a un ripristino esplicito.

## Accesso Console e SSH interattivo {#console-access-and-interactive-ssh}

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

Consulta [Accesso Console](./access.md) per l'inserimento della password, la paginazione degli account e le modifiche atomiche dei ruoli. Consulta [Spazio di lavoro SSH](./terminal.md) per i pin host verificati indipendentemente, la proprietà delle sessioni e la disconnessione con `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la registrazione revisionata sull'host di commissioning offline. Fornisci `--key-file` e `--output` per scrivere la registrazione pubblica firmata. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal daemon in esecuzione |
| `omnitron access users` | Elenco sicuro degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account con una password letta da un prompt nascosto o da stdin |
| `omnitron access role` | Modifica del ruolo compare-and-swap e revoca della sessione |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o considera esplicitamente attendibile il fingerprint di un host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di proprietà |

## Spazio di lavoro file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit di Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate usano un `--version` osservato. Per una singola directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` sceglie esplicitamente un file archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` verifica la coppia di nodi. Consulta [Spazio di lavoro file](./files.md) per flag, esempi, proprietà, limiti e ripristino.

Il JSON di stop/status dello stack include una `stopOperation` durevole con conferma per singolo nodo.
Una risposta persa risulta non confermata e la CLI termina con esito negativo finché ogni nodo richiesto
non conferma l'arresto. Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per i tentativi ripetuti, i binding di allocazione esistenti e i prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Daemon](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento servizi](./services-reference.md) — la superficie RPC a cui punta ogni comando CLI
- [Console](./console.md) — l'equivalente GUI
