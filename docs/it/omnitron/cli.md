---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Cerca i comandi per attività, verifica cosa autorizza una revisione e trova la guida operatore corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è il binario singolo. I comandi di gestione utilizzano Netron RPC
tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e migrazione
vengono eseguiti nel processo della CLI; le migrazioni delle applicazioni possono essere
eseguite anche senza un daemon in esecuzione.

Usa `omnitron <group> <command> --help` per verificare le opzioni nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

## Controlla un nodo in esecuzione {#check-a-running-node}

Inizia con controlli di sola lettura. Sostituisci `edge` con un nome dall'elenco.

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
| Perché un'app in esecuzione non ha un PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe indentate dei processi per vederne nomi, stati e PID. Un trattino indica che non è stato fornito alcun PID per quella riga. |
| L'app è pronta a servire richieste? | Usa `omnitron stack status <project> <stack>` per la conferma dello stato di salute e della release. Un processo online potrebbe comunque essere in attesa di una dipendenza. |

I peer più vecchi possono omettere una versione o i processi figli. Considera `not reported` come evidenza mancante. Per l'automazione, richiedi `omnitron --json remote status edge` e ispeziona i ruoli e le generazioni delle applicazioni restituiti.

## Ispeziona uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi da `omnitron stack list`. Questo
strumento formatta esclusivamente comandi di sola lettura. I nomi restano nel tuo browser.
Esegui tu stesso il comando risultante sul controller previsto.

<StackInspection hydrate="visible" locale="it" />

Ad esempio, inizia con uno snapshot, poi attendi due osservazioni sane
degli stessi processi. Sostituisci `reports` e `dev` con il tuo progetto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Perché attendere due volte?** Una sostituzione può andare online tra un'osservazione e l'altra.
La CLI verifica la generazione, il PID e il conteggio dei riavvii di ciascun processo, insieme
alle evidenze di release, avvio e infrastruttura. Un cambio di identità
avvia una nuova coppia di osservazioni. Un timeout lascia lo stack intatto.

Se manca un prerequisito, [ispeziona le modifiche pianificate](#stack-management)
prima di decidere l'avvio. Per un trasferimento remoto, confronta l'operazione
con il [registro di deployment](#trace-a-deployment). Puoi anche
[controllare lo stesso ambito in Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Env                             | Effetto                                                |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON leggibile dalle macchine; disattiva spinner e stili |
| `--version`                               | Stampa la versione della CLI                           |
| `--help`                                  | Aiuto per singolo comando                              |

I comandi che supportano `--json` restituiscono un risultato `{ "ok": true, "data": ... }`
su stdout; gli errori usano `{ "ok": false, "error": ... }` su stderr. L'output
macchina è un contratto esplicito dell'azione. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono
l'operazione per poi lamentarsi del formato di output. Questo vale anche per
`OMNITRON_OUTPUT=json`, comandi annidati e alias.

Un comando dichiarato JSON che termina senza restituire un risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. L'operazione potrebbe essere
stata completata: ispeziona lo stato prima di riprovare. I comandi finiti validano il proprio output
e svuotano stdout e stderr prima di uscire, così le esportazioni di log di grandi dimensioni restano complete
quando vengono passate in pipe a un altro processo. Controlla sia il risultato JSON sia lo stato di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ------ | ------- |
| **Ciclo di vita del daemon** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Aggiornamenti locali del runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisione del sistema operativo** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [distribuzione del sistema Linux](./cluster.md#linux-system-delivery), [staging del gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segreti** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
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

`omnitron topology refresh <project> [stack]` acquisisce esplicitamente le dichiarazioni
delle dipendenze di bootstrap nel database SQLite privato senza avviare le applicazioni. Richiede i privilegi di admin,
utilizza processi lettori separati e limitati e restituisce eventuali errori per singola applicazione
mantenendo gli ultimi metadati validi. Le letture del grafo restano disponibili per i viewer.
Aggiorna dopo i rebuild delle applicazioni o delle dipendenze; ispeziona i tempi di sorgente/acquisizione e
gli avvisi di copertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di un candidato preparato per uno stack locale a gestione indipendente.
L'amministratore può acquisirle mentre la release precedente è in esecuzione. Vedi
[preparazione della release locale](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` confronta la politica
`capacity` dichiarata dallo stack rispetto alle repliche configurate, pronte e pianificate e,
facoltativamente, prepara le aggiunte idonee nella bozza di topologia.

`omnitron topology show <project> <stack>` legge il posizionamento configurato, desiderato e
osservato. `export` scrive JSON portabile; `draft <project> <stack> <file>` salva una
bozza protetta da revisione; `plan` la valida; `apply <project> <stack> <plan-id>`
accetta tale target. L'accettazione non modifica la configurazione eseguibile né avvia una
migrazione. Vedi [revisione, permessi e limiti della topologia](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` come
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona esplicitamente
il database del daemon. `up --dry-run` mostra un'anteprima, `up --to NAME` seleziona un prefisso e
`down --steps N` esegue il rollback di un suffisso. `verify` esce con 2 quando l'integrità è
sconosciuta o non corrispondente. I comandi diretti `up` e `down` richiedono un'installazione standalone. Per una modifica dello schema del controller in cluster, usa il flusso di lavoro revisionato dello schema del backend. Vedi [configurazione e ripristino delle migrazioni](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` segnala se il daemon in esecuzione supporta l'esecuzione
residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` convalida un artefatto candidato e
di rollback. Senza `--check`, sostituisce solo un backend in modalità residente.
`backend abort <checkpoint>` annulla la preparazione prima del ritiro;
`backend recover <checkpoint>` rifiuta di esautorare un backend attivo non correlato; può riconciliare un successore verificato quando la pubblicazione della selezione di avvio è stata interrotta.
Passa `--check` (`omnitron --json backend recover <checkpoint> --check`) per un'ispezione
in sola lettura di un'attivazione interrotta mentre l'API pubblica del backend non è
disponibile; `--check` non concede mai il controllo, non scrive ricevute e non avvia un backend.
L'esecuzione di un ripristino revisionato (`--review <sha256>`) richiede una modalità esplicita:
`--certified-source` (nessun checkpoint; per un'installazione utente macOS gestita la cui
sorgente preparata e ripristinata ha pubblicato un certificato di pronto ed è poi uscita in stato di blocco
`unconfirmed`), `--current-state` (nessun checkpoint) oppure
`--certified-candidate` (che richiede sia un `<checkpoint>` posizionale sia
`--check` o `--review <sha256>`). Il passaggio di `--review` con un semplice
`<checkpoint>` posizionale senza `--certified-candidate` viene rifiutato affinché un'ispezione
non possa eseguire accidentalmente il ripristino.

`omnitron backend install <sealed-runtime>` copia una release verificata nell'archiviazione permanente senza attivarla (emettendo `receiverRetentionProtocol: 1` per le installazioni su ricevitore amministrativo e JSON `RuntimeCopyRefused` con `kind: 'runtime-copy-refused'` quando i controlli di riserva pre-copia rifiutano prima della copia). `omnitron backend installation [--recovery] --json` riporta la relativa selezione di avvio, l'attivazione incompiuta e (con `--recovery`) i record di ripristino. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'execution owner sono arrestati. Le installazioni in esecuzione usano `backend upgrade`; quest'ultimo conferma la selezione dopo il raggiungimento della readiness e conserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo al contempo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release più vecchia, esegui `omnitron backend launcher --json` con la CLI corrente. Questo comando verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock di installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta un'attivazione incompiuta. Le chiamate ordinarie di help e versione leggono la selezione privata senza ripetere l'ammissione completa dell'artefatto backend; gli avvii e le transizioni del backend continuano invece a verificare l'intero sealed runtime.

Prima di pianificare il riavvio di un owner, installa il candidato, quindi esegui la sua CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Il risultato identifica la release corrente, quella proposta e l'ambito della migrazione;
passando `--check-return <selected-sha256>` (incompatibile con `--schema-plan`)
si verificano sia il runtime di distribuzione sia quello di ritorno, le migrazioni bidirezionali e le anteprime live
dell'infrastruttura di cold-start in un'unica ispezione in sola lettura (`returnCheck`).
Il relativo JSON riporta inoltre `directPairRestartProtocol: 1` quando è supportata la sostituzione
diretta a freddo A→C e `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) per le app gestite dal controller come servizio utente che
richiedono una nuova consegna o un controllo della ricevuta prima del cambio di owner. Puoi eseguire questo controllo mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock di installazione dopo l'arresto del backend e dell'owner. Un worker supervisionato in modo indipendente con coordinamento del cluster disabilitato confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. I controller, i worker registrati e le installazioni prive di un ruolo gestito verificato confrontano entrambi i registri. Le migrazioni dei worker modificate richiedono una transizione dei dati separata. Un controllo positivo della selezione a freddo non stabilisce la compatibilità live dell'owner. Usa `backend upgrade --check` per questa decisione.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul controller
e sul guardian. `backend upgrade <sealed-dist> --check --json` riporta il controller
revisionato, il digest di configurazione e gli esatti tentativi di backup. L'applicazione può annullare
solo tali tentativi di proprietà tramite le rispettive revisioni del journal. Il candidato
convalida comunque il checkpoint congelato prima del ritiro; la revisione non pubblica un
certificato di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la transizione.
Un aggiornamento standalone esegue una nuova ammissione in quel comando; un `--check` separato
è un'ispezione, non un'approvazione persistente. I piani fleet e local-sync mantengono la loro
autorità revisionata tra una chiamata e l'altra.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra un piano di transizione privato. `omnitron backend guardian apply <plan> [--check]` lo convalida o lo applica/riprende mantenendo l'execution owner e i processi delle applicazioni. La release backend esistente viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per aggiunte compatibili esplicitamente revisionate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock di migrazione condiviso. Dopo il rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a un candidato corretto, verificando i runtime originali e la cronologia esatta del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due release sigillate. I bridge legacy, le definizioni modificate, i database estranei e le transizioni locali dello schema del nodo vengono rifiutati.

**A partire da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una selezione a freddo dopo un'espansione master già applicata. Verifica la ricevuta privata pubblicata, le release sigillate originali, il database effettivo e la cronologia completa delle migrazioni. Un candidato successivo deve avere esattamente lo stesso albero delle migrazioni master e nodo della destinazione del piano. Il comando si limita a ispezionare il database; non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque che il backend e l'owner siano arrestati. `--check` esegue anche la consueta revisione dell'infrastruttura e può rifiutare finché un'altra operazione rimane irrisolta.

Usa la CLI del candidato per `backend upgrade --check`. Verifica i contratti del ciclo di vita dichiarati dall'owner prima di effettuare il drain o delegare; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend li segnala.

### Ripristino dopo un crash dell'execution owner {#recover-after-an-execution-owner-crash}

Un'uscita non pulita dell'owner può lasciare attivi i processi delle applicazioni. Un nuovo owner non può
adottare i relativi handle di processo nativi e l'avvio ordinario rifiuta una ricevuta
non pulita dello stesso boot. Conserva le prove del crash e prepara un drain specifico per il nodo
e il rollback prima di arrestare le applicazioni sopravvissute.

Su macOS con launchd, o su Linux con servizi di sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano di ripristino
privato. Fornisci ogni
PID registrato pre-crash di applicazioni, worker e discendenti come elenco separato da
virgole, inclusi i processi non Node. Il piano vincola i cicli di vita dei processi, il boot
dell'host, i servizi configurati, il journal del controller e la ricevuta non pulita dell'owner. Linux
registra inoltre i cgroup configurati; macOS registra il dominio launchd, la sessione di boot
nativa, i discendenti osservati e i relativi gruppi di processi trattenuti. Il comando
scrive solo record privati di piano/sigillo; non apre SQLite, non arresta i servizi né
invia segnali alle applicazioni. I piani modificati o legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` richiede che le vecchie identità dell'owner siano terminate, entrambi i servizi
configurati arrestati, i gruppi di proprietà osservati vuoti, ogni ciclo di vita registrato scomparso
e i socket di esecuzione assenti dal kernel. Osservazioni sconosciute o incomplete,
configurazione, journal, sessione di boot o piano modificati rifiutano il ripristino. Solo un socket
dell'owner dimostrato stantio può essere rimosso. La ricevuta originale non pulita viene archiviata; non viene
mai modificata per attestare un arresto pulito.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e i
gruppi di processi trattenuti. Gli utenti ordinari di launchd non dispongono di un contenimento
equivalente ai cgroup: un processo già scollegato e riassegnato a un altro padre mai registrato in quella
coorte non può essere individuato in modo affidabile. Includi i discendenti registrati in modo indipendente
e verifica il drain; non trattare una ricerca vuota per nome di processo come prova.
Tutte le osservazioni native tramite `ps`, `launchctl`, `sysctl` e `lsof` devono avere esito positivo.

Il boot fence di macOS utilizza `kern.bootsessionuuid`, condiviso con l'ispezione
del ciclo di vita dei processi. Il testo storico di `kern.boottime` può subire derive mentre lo stesso kernel continua
a essere eseguito; un timestamp modificato non dimostra mai un riavvio. Una ricevuta legacy sporca richiede
una riconciliazione esplicita anche quando il suo testo differisce. Un nuovo piano vincola l'UUID
corrente preservando al contempo l'intera ricevuta originale e il relativo hash. I vecchi piani basati
sul testo del boot-time devono essere preparati nuovamente. Le ricevute legacy autenticamente pulite rimangono
idonee per l'avvio normale. Le identità di log-writer legacy o malformate restano
non confermate finché il loro PID è attivo; la diagnostica spiega l'incertezza e il
ripristino procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un lock
del kernel prima di avviare le applicazioni. Linux usa `flock`; macOS usa la propria chiamata nativa
`lockf`. Node mantiene il descrittore di file bloccato dopo l'uscita dell'helper; la terminazione
del processo lo rilascia senza eliminare un file di lock né fidarsi di un PID stantio. Un record di
consumo durevole previene anche la riesecuzione quando la pubblicazione finale della conferma fallisce.
Questi record privati proteggono da race condition accidentali e ripristini interrotti;
non costituiscono attestazioni contro un altro processo con lo stesso UID del filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime precedente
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
| `omnitron runtime verify <directory>` | Verifica i file sigillati, i collegamenti, i bit di esecuzione e la compatibilità dell'host senza eseguire il candidato |
| `omnitron runtime update prepare <runtime>` | Installa il candidato verificato e registra l'installazione corrente, le selezioni degli stack, l'infrastruttura e il piano di ripristino |
| `omnitron runtime update apply <digest>` | Ricontrolla e applica quell'esatto piano SHA-256 una sola volta |
| `omnitron runtime update status [digest]` | Legge la ricevuta durevole offline. Fornendo un digest verifica anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato in servizio completamente osservato senza arrestare, avviare o rieseguire un'operazione |
| `omnitron runtime update recover <digest>` | Rilascia l'ammissione interrotta prima dello spegnimento, oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Visualizza in anteprima o riprende le applicazioni posticipate dopo un aggiornamento del runtime rispetto al digest del piano registrato |
| `omnitron runtime update reserve <directory>` | Prealloca il container Console candidato senza arrestare i servizi in esecuzione |
| `omnitron runtime update discard <directory>` | Rilascia una prenotazione inutilizzata del container Console registrata da questa istanza |

Imposta `OMNITRON_UPDATE_PROGRESS=1` per emettere eventi di avanzamento delimitati
da newline su stderr durante `omnitron --json runtime update`. Per un ambito di
sviluppo invariato in un checkout pulito di Omnitron, `pnpm exec xec update local-auto --status`
ispeziona la ricevuta corrente e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
mostra in anteprima o applica il commit qualificato successivo tramite `local-sync`
(attendendo che i worktree consumer registrati non puliti tornino puliti prima di
preparare un avvio locale fissato, riutilizzando il runtime installato verificato
e il piano preparato corrispondente di un precedente `--dry-run` quando nulla è
cambiato e — quando uno stack `scopedReview` accettato avanza a un nuovo commit
pulito — verificando un passaggio di consegne `stack-reattest` accettato in modo
indipendente per quell'esatto commit e un arresto/avvio con preservazione aggiornato
tramite `omnitron --json sdk status --project-dir <root> --stack <stack>` prima della
preparazione e di nuovo prima dell'attivazione, continuando a bloccare le modifiche
non committate o i riavvii non approvati). Imposta `OMNITRON_DEV_BUILD_ENV` per
includere nella lista consentita ulteriori variabili d'ambiente del compilatore
nelle build locali riutilizzabili.

Per verificare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
Gli agenti possono usare `omnitron --json runtime update status --journal`
per leggere la ricevuta anche mentre il daemon è fermo o il candidato non è disponibile.
`receipt.phaseEnteredAt` registra il primo istante in cui l'updater è entrato in ciascuna fase.
Per ottenere un percorso eseguibile verificato, richiedi `omnitron --json runtime update status <digest>`.

Esegui Xec da un checkout pulito di Omnitron per preparare l'aggiornamento.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Esamina l'ambito restituito, le condizioni di disponibilità e le limitazioni di
ripristino prima di applicarlo. `pnpm exec xec update local-sync --review <digest>`
esegue la transizione e può riavviare le applicazioni elencate. Ispeziona
`pnpm exec xec update local-sync --status` dopo una risposta interrotta; non
ripetere un'operazione incerta. Se il candidato serve già lo stato revisionato,
usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
Il ripristino utilizza `pnpm exec xec update local-sync --review <digest> --rollback`.
La directory della cache deve essere privata per l'utente corrente. Xec riutilizza
un runtime verificato per lo stesso commit e lo stesso producer Node nativo; un
checkout modificato richiede una nuova preparazione. Nel checkout di sviluppo,
rileva inoltre la build di rilascio locale completata per quell'esatto commit,
piattaforma, architettura e versione di Node. I byte vengono verificati localmente
prima dell'uso, senza un'altra build, copia di archivio o richiesta CI. Un artefatto
selezionato non valido fallisce la verifica invece di ripiegare silenziosamente su
una build diversa. La preparazione non attiva il runtime.

**A partire da Omnitron 0.4.13:** la preparazione dell'host conserva la prova del
filesystem locale al processo relativa alla destinazione verificata. Il riutilizzo
controlla l'identità, i permessi, la proprietà e l'orario di modifica di ogni voce
senza rileggere gli stessi contenuti. Un file, un collegamento o un manifest modificato
invalida tale prova; ripristinare i vecchi byte non può riattivarla. Un nuovo processo
o una copia distinta esegue la verifica in modo indipendente. Un percorso serializzato
e un SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia fino a quattro pacchetti indipendenti contemporaneamente.
L'installazione esegue il flush di massimo 16 file regolari insieme, poi delle
directory dopo i relativi discendenti. Ogni fase attende il completamento dell'I/O
ammesso prima di restituire un errore, e l'installazione pubblica solo dopo che la
verifica e la durabilità hanno avuto successo. Questi limiti riducono il lavoro
seriale senza modificare il backup, lo stato live o l'ammissione del rollback.

Nelle build del repository Omnitron che contengono `1ffcb13c`, `local-stage`
restituisce la ricevuta di installazione non appena il runtime sigillato viene
installato. `local-sync` restituisce il piano preparato per la revisione. Un
processo separato recupera la directory di build temporanea. Mantieni lo stesso
`OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per visualizzare ogni
workspace registrato, l'ultimo tentativo di rimozione, eventuali errori e lo
stato del worker di pulizia `automatic` post-accettazione da
`$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, mostrato anche come `cleanup` in
`xec update local-sync --status` e `xec update local-auto --status`;
il ritiro automatico rilascia i riferimenti di ruolo obsoleti in
`runtime/local-updates/` solo lungo una catena ininterrotta di passaggi di
consegne del proprietario accettati), oppure
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
per ispezionare e ritirare i runtime installati non referenziati in
`$OMNITRON_HOME/runtime/releases/` (proteggendo le 5 versioni più recenti, gli
alberi modificati di recente e i riferimenti attivi/rollback/Docker, segnalando
motivi strutturati di conservazione sotto `policy` / `reasons` e ritirando i
riferimenti Console sostituiti dopo la verifica). Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. I commit locali puliti
riutilizzano un albero `node_modules` congelato verificato sotto `.runtime-build.lock`
(funzionando tra checkout `pnpm exec` indipendenti, aggiornando le versioni patch
sulle dipendenze del workspace verificate senza una reinstallazione completa,
segnalando il tempo trascorso per l'installazione e i gruppi di input di cache
modificati separatamente dalla verifica, riutilizzando i collegamenti sigillati
del workspace per un singolo export di sottopercorso aggiuntivo sotto
`verifyDepsBeforeRun=error` annidato rigoroso, fallendo rapidamente prima delle
letture del payload in caso di collegamenti mancanti o hard link esterni e leggendo
i cloni APFS nell'ordine di scrittura dello store su macOS), e i controlli dello
spazio di build rilevano automaticamente i volumi di supporto delle immagini disco
di macOS (aumenta la soglia minima di capacità di 1/64, limitata a 1–8 GiB, con
`OMNITRON_DEV_CACHE_RESERVE_MIB`). I sottocomandi di aggiornamento Xec di supporto
includono inoltre `xec update revalidate`, `xec update reattest`, `xec update deploy`
(che supporta sia systemd di Linux sia le policy `kind: 'user'` dello user-manager),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(sigilla una preparazione diretta non confermata tramite un operatore verificato indipendente),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(rinnova una volta una selezione di avvio con stack preservato sigillata tramite
un operatore di rinnovo indipendente),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(ritira una voce del journal `pending: 'prepare'` obsoleta dopo un'installazione
diretta accettata o una rilocazione storica verificata; mai un'applicazione incerta),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(separa i download degli archivi dai lock dei lettori e riutilizza uno ZIP privato
verificato di GitHub Actions dopo un trasferimento fallito),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(genera una Pipeline di sola lettura che misura lo spazio disco Linux allocato; `capacity`
emette un report `df` di sola lettura su capacità e inode per `/` e `/home` senza
scansionare alberi di file),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(registra un archivio user-manager verificato in `$OMNITRON_HOME/user-pair-operators/<review>`
con riutilizzo opzionale dello ZIP locale; scrive l'avanzamento del download su `stderr`
e il risultato JSON su `stdout`),
`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`
(qualifica/riprende o importa una distribuzione di installazione iniziale Linux x64 `v24.10.0`
verificata con `@xec-sh/linux-fs` `0.13.10` fissato in
`$OMNITRON_HOME/initial-node-catalog/<artifact>` per **Install Omnitron** della Console),
e `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(riprende una preparazione di rilascio GitHub interrotta con download a intervalli limitati).
Il worker controlla l'identità della directory e il lock di build prima della
rimozione. Il runtime installato e la ricevuta di aggiornamento rimangono
disponibili durante l'intera pulizia.

La preparazione è di sola lettura rispetto al lavoro in esecuzione. Il suo piano
indica gli esatti tentativi di backup di proprietà locale che l'applicazione
dell'aggiornamento può annullare. I ripristini, gli esiti sconosciuti e le
operazioni senza proprietà locale confermata continuano a bloccare l'ammissione;
non vengono mai trattati come annullamenti riusciti.

Lo stato di salute preparato dell'applicazione rimane la soglia minima di accettazione fino alla verifica finale. Su `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o di modifiche ai processi; il piano revisionato non viene sostituito con una baseline più debole. Il solo miglioramento preserva il digest. Altre modifiche, incluse la generazione dell'applicazione, la configurazione, i ruoli e l'infrastruttura, richiedono comunque i controlli esistenti.
Le anteprime dell'infrastruttura a freddo (cold-start) convalidano le generazioni di gateway mantenute dal checkout del progetto ed etichettano i rifiuti con codici `issue` tipizzati (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), così un servizio peer non integro o non verificato viene segnalato distintamente rispetto al gateway stesso (e `probe-pending` su un'allocazione attiva invariata può stabilizzarsi entro la scadenza di osservazione post-avvio).
Questo non rende una rotazione dei worker compatibile con un piano precedente. Vedere [limiti di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot privato di riavvio mantiene il suo digest di integrità completo. Il confronto del suo intento di riavvio esclude solo i timestamp `loadedAt` del progetto, quindi ricaricare definizioni identiche non invalida un piano. Configurazione, ordine di avvio, ambiente, selezioni di release e identità di owner/inventario rimangono vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, watch dei sorgenti, definizioni di avvio mantenute, Console e container nativi entro un'unica scadenza di 15 minuti. Un'osservazione di avvio o di readiness esplicitamente in sospeso può stabilizzarsi entro tale budget. Un intento modificato o una proprietà esterna provoca un rifiuto immediato. Una lettura persa o un'osservazione scaduta registra `recovery-required` senza ritirare automaticamente un candidato potenzialmente sano. Ispeziona la ricevuta e riconcilia l'intero stato di erogazione, oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` riporta il budget scaduto in `details.timeoutMs`. Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation` ne identifica la fase, il motivo e qualsiasi PID segnalato. Lo stesso motivo appare in `receipt.error` quando ispezioni l'aggiornamento offline. Un'osservazione `console` può identificare una pubblicazione della Console in sospeso. Un'osservazione `applications` può indicare il nome dell'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest revisionato registra innanzitutto `draining`. Nelle build che contengono `d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx mentre la Console e le applicazioni correnti stanno erogando il servizio. Il suo ID nativo, la porta, la configurazione e la build montata devono corrispondere al piano. La ricevuta registra quando l'allocazione è iniziata e terminata in `consoleAllocation.target`. Una volta che la vecchia Console rilascia il proprio indirizzo, il controller avvia quello stesso container e legge il suo marcatore di build tramite HTTP. Una risposta Docker persa viene riconciliata rispetto all'ID registrato.

Su un'istanza macOS che esegue `d52ccdde`, launchd può terminare l'arresto del servizio mentre il container nginx originale detiene ancora il nome e la porta della Console. In tal caso l'aggiornamento segnala `The canonical Console belongs to another allocation` e sospende l'avvio delle applicazioni. Lo stesso errore può bloccare il ripristino su questa build. Ispeziona l'ID originale in `plan.consolePublication.containerId`, la ricevuta di allocazione e la build servita tramite HTTP prima di pianificare un ripristino assistito dall'operatore. Preserva il container esistente e la sua configurazione finché l'identità di erogazione non sia stata stabilita.

Il coordinatore compilato con `d1068168` verifica quale container detiene il nome pubblico dopo l'arresto supervisionato. Rilascia il predecessore revisionato tramite il suo ID Docker completo prima di avviare il controller selezionato. Se Docker perde la risposta, il ripristino osserva quell'ID utilizzando la stessa ricevuta di ritiro. Un container diverso al nome pubblico blocca l'operazione. La riverifica di un'allocazione pronta preserva l'orario in cui è diventata pronta per la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i tentativi incompiuti elencati nel piano. Un tentativo già terminato viene osservato senza ripeterlo. Il controller richiede quindi un certificato di ripristino aggiornato e un intento di riavvio invariato prima di arrestare qualsiasi processo. Un nuovo tentativo di backup o una revisione attiva modificata richiede una nuova revisione. Il controller in servizio annuncia `runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la stessa ricevuta di aggiornamento nativa prima di ripristinare le pianificazioni e ammettere gli effetti dei backup. Le pianificazioni salvate riprendono dopo la persistenza di `accepted`, `rolled-back` o `aborted`, anche se la risposta della CLI è andata persa. Mentre è trattenuta, un singolo observer con scope dedicato ricontrolla la ricevuta dopo un secondo. Non cancella mai richieste di backup sconosciute né riscrive le pianificazioni dell'operatore. `omnitron backup schedules` segnala la pausa; il suo campo JSON `admission` include il digest/fase dell'aggiornamento o un motivo `unconfirmed` se la prova è mancante o non valida.

Se l'ammissione fallisce prima dello spegnimento, l'aggiornamento rilascia la propria pausa e registra `aborted`; le applicazioni continuano senza un riavvio di rollback. Una conferma di rilascio persa lascia `draining` nella ricevuta. Il ripristino di quella fase rilascia soltanto l'ammissione dello stesso piano, senza arrestare o ripristinare le applicazioni. `omnitron backend status` continua a segnalare tutte le attività e i blocchi al ripristino.

Anche il backend di rollback deve supportare l'avvio revisionato degli stack, a meno che ogni stack non disponga già dell'esatta revisione salvata per la preservazione dell'infrastruttura. L'installazione di un nuovo candidato non aggiunge questa capacità al runtime precedente. Per un'installazione più vecchia, verifica prima una transizione solo backend con `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Dopo che tale transizione è stata revisionata e attivata, prepara nuovamente `local-sync`. Il passaggio solo backend preserva l'owner e le applicazioni; il piano locale successivo ne copre il riavvio e mantiene il backend aggiornato per il rollback dell'owner. Vedere [handoff del backend](./backend-handoff.md) per il suo ambito e il contratto di ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o `runtimeDigestRecord` da `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` restituisce un controllo `assertUnchanged()` per uno snapshot del filesystem verificato (`RuntimeArtifact`) e accetta un callback opzionale `readDetails` eseguito tra la verifica del digest e il controllo finale di freschezza a passaggio singolo. Uno snapshot modificato invalida la prova; non costituisce un'autorizzazione durevole per eseguire o attivare.

## Tracciare un deployment {#trace-a-deployment}

Apri **Projects → Deployments** e seleziona lo stack di destinazione. Abbina l'ID della release e il destinatario all'operazione che stai seguendo. Un trasferimento completato conferma soltanto la consegna. Controlla l'avvio e lo stato di salute di ogni generazione prima di chiudere la finestra.

| Fase | Comando ed evidenza |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione di Pipeline per l'emittente scelto e i commit del progetto e del framework fissati. Revisiona il relativo file di output prima di salvare. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori d'ambiente. Mantieni privato l'output. Usa `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia arrestata di PostgreSQL e MinIO sui nodi registrati. |
| Prova di una migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Poi `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registro delle app revisionato su quella copia privata. |
| Test di un ritorno dopo scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione vincolata alla release di ritorno, al commit di probe e al nodo QA. Il suo passaggio QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input fissati. |
| Verifica dell'ammissione | `omnitron stack check-release <project> <stack> <release>` segnala se la destinazione accetta questa release. Revisiona i relativi blocchi prima di arrestare qualsiasi cosa. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Ispeziona prima l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. Una risposta mancante da sola non può dirti se il destinatario abbia già agito.

- Per una release selezionata, **conferma le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Fornisci il `--release`, il digest `--manifest` e il `--node-id` originali. Questo controlla le applicazioni in esecuzione senza avviare un'altra copia.
- Per un arresto completo, **conferma l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Abbina `--operation`, `--source-node` e `--source-host` all'arresto revisionato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate dopo il fallimento di un prerequisito. Verifica l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per una fase passiva interrotta, usa `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il corrispondente comando di amministrazione Linux è `omnitron service inspect-stage-fence`. Conserva l'osservazione e verifica le evidenze dell'host e del riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o il suo equivalente locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un programma di installazione terminato e il relativo lease. Ritira solo il lease revisionato sull'istanza registrata. Il passaggio interno `omnitron fleet retain-bundles` appartiene al workflow gestito. Conserva la sua ricevuta insieme all'esecuzione.

## Ciclo di vita del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il daemon in background. Rileva automaticamente `omnitron.config.ts` nella directory di lavoro corrente o in una qualsiasi directory padre.

| Opzione                      | Effetto                                               |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Percorso esplicito per `omnitron.config.ts`           |
| `-p, --project <name>`       | Nome iniziale del progetto (predefinito: rilevamento automatico dalla CWD) |
| `-f, --foreground`           | Esegue il daemon collegato al terminale o al supervisore |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker      |
| `--no-watch`                 | Disabilita il file watching in tutto il daemon        |
| `--master`                   | Primo avvio: configura come master in un cluster      |
| `--slave [host:port]`        | Primo avvio: configura come slave; indirizzo del master opzionale |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico dell'interfaccia Console |

L'avvio in foreground restituisce il controllo al ciclo di vita del daemon, non al gestore di uscita della CLI. Il processo continua a servire le chiamate RPC dopo l'inizializzazione; Titan ne gestisce lo spegnimento. Se il daemon è già in esecuzione, un altro `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il daemon — arresta in modo controllato ogni progetto gestito, stack e container di infrastruttura di proprietà di questa installazione standalone. Emette solo output testuale (rifiuta `--json` e `OMNITRON_OUTPUT=json` con codice di uscita `2` prima di avviarsi) ed esce con codice diverso da zero se lo spegnimento fallisce o il daemon non è raggiungibile.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti di build, la capacità configurata del builder, i job attivi e in coda e il supporto per la pubblicazione sullo store condiviso. Supporta `--json` per i gate CI o di pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Elenca i job di build del controller, limitati opzionalmente a un singolo `[project]` registrato. Supporta `--json` per agent o client CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Legge un singolo job di build tramite ID, inclusi i suoi gate, l'avanzamento e l'ultimo errore. Passa `--follow` per osservare le transizioni di fase fino al completamento del job; supporta `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annulla un singolo job di build in coda o in esecuzione tramite ID senza interferire con gli slot occupati da altri progetti. Supporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Legge la decisione di ammissione al deployment per uno stack locale o remoto utilizzando lo stesso metodo in sola lettura della finestra di dialogo di deployment della Console. Supporta `--json` ed esce con codice diverso da zero in caso di rifiuto.

| Opzione | Effetto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: esamina un riavvio dell'applicazione sullo stesso owner e sui container mantenuti |
| `--add-application <name>` | Con `--infrastructure preserve`, esamina l'aggiunta di un'applicazione indipendente (senza dipendenze di avvio né migrazioni) su un destinatario che supporta `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Con `--infrastructure preserve`, esamina il ritorno da un'espansione a singola applicazione (passa la revisione risultante a `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ricontrolla un'esatta sorgente di sostituzione preparata |
| `--recovery-release <id>` | Esamina una release di ritorno qualificata per le scritture sullo schema migrato |
| `--recovery-run <uuid>` | ID della run di qualificazione nativa per la release di recovery |
| `--recovery-probe <commit>` | Commit Git completo del probe di recovery dell'applicazione qualificato |
| `--first-write` | Ispeziona le applicazioni supervisionate e l'ammissione alla prima scrittura per una migrazione additiva |
| `--verify-run <uuid>` | Rilegge una copia fisica chiusa nativa durante l'ispezione della prima scrittura |

### `omnitron ping` {#omnitron-ping}

Verifica se il daemon risponde sul proprio socket. Il codice di uscita `0` indica che è raggiungibile; un valore diverso da zero indica che il daemon è fermo o non raggiungibile. Emette solo output testuale (rifiuta `--json` e `OMNITRON_OUTPUT=json` con codice di uscita `2`; usa `omnitron --json status` o `omnitron --json health` per verifiche strutturate di liveness).

### `omnitron kill` {#omnitron-kill}

Termina forzatamente il processo daemon locale quando `omnitron down` non risponde. Non esegue il draining controllato delle applicazioni; ispeziona successivamente i processi in esecuzione e le ricevute dell'owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra i processi della piattaforma presso il sistema operativo. In modalità resident, l'owner mantiene le applicazioni in esecuzione mentre il guardian indipendente supervisiona il backend. In modalità coupled, il daemon gestisce direttamente anche i processi applicativi, quindi un suo guasto può interromperli. La supervisione del sistema operativo e la supervisione delle applicazioni hanno responsabilità separate.

| Comando | Effetto |
| ------- | ------ |
| `omnitron service install` | Registra la supervisione del sistema operativo; la modalità resident richiede che backend e owner siano arrestati |
| `omnitron service install --prepare` | Prepara definizioni indipendenti per i servizi owner/backend senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione dell'owner installata separatamente dal guardian/backend selezionato |
| `omnitron service initialize-system-slave [review] [--check]` | Verifica (`--check`) o inizializza solo la policy dello slave resident (`config.json` con `executionHost.enabled: true`) di un'installazione Linux vuota quando entrambi i gestori systemd di sistema e utente segnalano l'assenza di entrambi i ruoli |
| `omnitron service publish-initial-system-plan [review] [--check]` | Verifica (`--check`) o pubblica il primo record privato di supervisione resident (`supervision.json` ed `execution/`) su un'installazione Linux vuota dopo `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Comando operatore root (in un ambiente pulito senza `OMNITRON_HOME`, `NODE_OPTIONS` o `NODE_PATH`) per esaminare, installare o osservare la prima coppia di unità `/etc/systemd/system` arrestata; esce con `1` su `partial` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e conserva il predecessore. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. L'installazione e l'avvio richiedono la revisione esatta. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Legge entrambe le anteprime di runtime conservate sotto l'identità di servizio Linux dedicata. |
| `omnitron service system-transition <operation>` | Supervisiona una transizione esaminata della coppia systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` accetta lo SHA-256 di un `prepared.json` precedente quando si sostituisce un operatore diretto incompatibile rifiutato, e `--retention <hex>` guida `retire` per rimuovere un runtime sostituito dopo un aggiornamento a freddo confermato (il comando nascosto `omnitron service system-seal` sigilla una preparazione diretta non confermata; il comando nascosto `omnitron service system-revalidate` rinnova o osserva una volta una selezione di avvio sigillata per stack preservato). |
| `omnitron service receiver-completion --request <base64url>` | Completa un'installazione del ricevitore passivo non risolta dalla sua sorgente verificata conservata tramite un ispettore indipendente senza ripetere il caricamento. |
| `omnitron service receiver-retention --request <base64url>` | Ritira solo i duplicati verificati `source/` e `runtime.tgz` da una precedente fase del ricevitore passivo dopo una normale installazione successiva. |
| `omnitron service user-enrollment --request <input>` | Ispezione in sola lettura della registrazione dell'user-manager Linux (`--json` obbligatorio; non emette challenge di lease né mutazioni). |
| `omnitron service user-operator <operation> --review <digest>` | Riceve o ispeziona un operatore user-manager Linux qualificato e inattivo (`inbox`, `place`, `inspect`) sotto il lease Fleet attivo. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara una proposta per l'user-manager Linux sotto il lease Fleet attivo senza emettere alcuna mutazione. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Associa un operatore verificato e un piano utente Fleet sull'host registrato (oppure ispeziona l'approvazione conservata). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Esegue una volta (`execute`) o osserva (`observe`) l'esatto comando approvato dell'user-manager sotto il lease Fleet attivo (il comando nascosto `omnitron service user-pair-maintenance --selector <hex>` gestisce i blocchi del gateway esaminati; il comando nascosto `omnitron service user-pair-retention --request <hex>` ritira un runtime Linux in ambito utente sostituito dopo un aggiornamento a freddo confermato). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Ispeziona o ripristina una staging fence passiva legacy durante una transizione di distribuzione di sistema Linux |
| `omnitron service recover-installation` | Ispeziona o ripristina un'installazione del servizio di sistema operativo interrotta |
| `omnitron service uninstall` | Arresta il daemon supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta eseguendo la supervisione e cosa segnala |

La preparazione imposta per impostazione predefinita entrambi i ruoli sul runtime sigillato selezionato. `--owner-runtime` seleziona un altro owner già installato e verificato tramite il suo SHA-256 completo. Il suo eseguibile nativo e le capacità dichiarate devono soddisfare il backend selezionato. Esegui l'installazione con lo stesso hash dell'owner, lo stesso hash del backend selezionato e lo stesso scope del servizio dopo lo spegnimento esaminato. Ripeti `service install --prepare` a processi fermi per esaminare ruoli installati diversi. Il piano salvato deve comunque appartenere alla stessa istanza, directory di esecuzione, scope e servizi nativi; il suo ambiente privato validato viene preservato esattamente, inclusi i segreti assenti dalla shell corrente. Record salvati non validi rifiutano la preparazione. L'installazione mantiene una corrispondenza rigorosa dei ruoli sotto il lock operativo del runtime e richiede processi arrestati e servizi nativi quiescenti; la sola assenza del PID non è sufficiente. Non arresta i servizi, non sceglie un fallback e non aggiorna automaticamente le capacità di un vecchio owner. Gli aggiornamenti del solo backend usano `backend upgrade` e mantengono l'owner corrente.

| Piattaforma | Scope (`--scope user\|system`) | Cosa viene scritto |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (predefinito per master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |
| Linux | `system` (predefinito per slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono lo stesso significato. Un `omnitron down` controllato esce con codice 0 e rimane fermo; un crash o un `SIGKILL` terminano in modo anomalo e il processo viene riavviato automaticamente (`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure` su systemd). L'installazione del servizio non ti priva del comando `down`.

In modalità coupled, il supervisore esegue lo stesso `daemon-entry.js` di cui `omnitron up` fa il fork — un unico percorso di codice del daemon con due launcher — e tale entry point mantiene un pid guard a istanza singola, quindi i due non possono mai eseguire il bind contemporaneamente.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente aggiorna i suoi contesti esbuild esistenti prima dell'esecuzione. Un'installazione di pacchetti riparata viene risolta nuovamente anche quando i file sorgente dell'applicazione non sono cambiati. CLI e RPC segnalano esito positivo solo per le applicazioni confermate online; ispeziona un avvio non riuscito o in corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm e il lockfile di distribuzione del workspace consumer |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e osservalo; `--stack <name>` abilita l'aggiornamento delle applicazioni locali osservate; `--reuse-only <digest>` riutilizza una build verificata senza ricompilare |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia una working tree locale arrestata sull'infrastruttura revisionata e continua l'osservazione. Aggiungi `--no-watch` per una singola esecuzione. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica gli import e mostra il sorgente attivo. Per uno stack, confronta i suoi output SDK e le generazioni correnti dell'owner con le ricevute di aggiornamento registrate. `--explain` esegue una diagnostica offline dei metadati locali del registry, della revisione/albero del checkout, di lockfile/input, delle versioni SDK risolte e di `previous.identity` (`device-changed-without-uuid`; le nuove ricevute macOS associano UUID del volume APFS + inode) senza contattare l'owner (`admission: "not-checked"`). Supporta l'opzione globale `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Conferma un nuovo avvio `preserve` (o una modifica limitata ai file dichiarati in `staticCheckoutFiles`) su un SDK da registry accettato e invariato, senza toccare altri stack. Accetta ID di commit del consumer completi in formato esadecimale minuscolo SHA-1 (40 caratteri) o SHA-256 (64 caratteri) corrispondenti al formato degli oggetti del repository. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la prossima selezione di sviluppo necessita di uno snapshot di ripristino. Ometti `--check` per trattenerlo mentre i consumer sono attivi. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un avvio SDK registrato rispetto all'owner. Ometti `--check` per confermare un avvio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer arrestati, esamina i file correnti. `--review <digest>` accetta lo stato revisionato e mantiene nella cronologia il precedente tentativo incerto. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Ripristina o prepara una transizione revisionata di un SDK da registry congelato con artefatti di rollback espliciti (verificando gli ID oggetto SHA-1/SHA-256 completi del consumer; alla prima transizione senza ricevuta SDK precedente, può trattenere una patch committata esatta di `@omnitron-dev/prism` per il rollback sotto `plan.before.rollbackPatch`; imposta `OMNITRON_SDK_INSPECTION_PNPM` su un eseguibile pnpm assoluto quando ispezioni un progetto locale peer che fissa una versione diversa di pnpm) |
| `omnitron sdk vendored` | Ripristina gli archivi SDK committati e ne verifica l'integrità del lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte dell'SDK trattenuti e i binding delle dipendenze senza ricompilare né installare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è locale alla macchina.
Il watcher viene eseguito in primo piano all'interno di `sdk dev`; salvare la selezione non crea un watcher in background. Mantieni quel comando in esecuzione oppure riprendilo dopo l'uscita.

`recover` richiede una transizione trattenuta con proprietà dei file verificata e applicazioni sorgente arrestate. Con `--stack`, verifica anche lo stack locale specificato. Rifiuta di sovrascrivere modifiche non correlate o output la cui proprietà non sia stata registrata prima di una build o installazione interrotta. Il ripristino recupera byte e binding; non riavvia le applicazioni né ne certifica la disponibilità. Ispeziona `sdk status` e lo stato dello stack revisionato prima di riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli input di build Turbo correnti, il producer Node nativo e i digest di output. Segnala una build aggiornata solo quando corrispondono al checkpoint di build salvato. Sorgenti o dipendenze modificati, una build incompleta o un checkpoint precedente richiedono l'esecuzione di `sdk dev` per ricompilare; l'ispezione non installa, non compila e non riavvia mai le applicazioni.

Per uno stack che esegue un'installazione SDK da registry confermata, `sdk status --stack` verifica anche le nuove generazioni di applicazioni prodotte da una catena di aggiornamenti runtime `local-sync` accettati (utilizzando la baseline di sola lettura `registrySdk` allegata da `runtime update prepare` quando un `registeredPath` collegato si risolve nella propria `root` fisica e le generazioni in servizio, l'ID dell'owner, l'ID di arresto trattenuto e l'inventario coincidono tra prepare, admit, restore e accept). `registrySdk` costituisce un'evidenza di baseline esclusivamente per `sdk status --stack`: non modifica mai le ricevute di installazione né autorizza la selezione, il ripristino, la riconciliazione o la migrazione dell'SDK, e non può essere emesso da un piano interrotto, un rollback, un semplice stop/start, `preservationRenewal` o un checkout modificato. Durante la ritenzione dell'SDK, le righe di avanzamento riportano i file regolari completati, i collegamenti simbolici e i MiB logici al massimo una volta ogni 2 secondi (e una volta alla fase `verify`). Gli errori di revisione dell'avvio emettono diagnostiche strutturate `[<code>]` (`native-probe-failed`, `infrastructure.preservation-blocked`, `infrastructure-review-changed`, `infrastructure-review-unavailable`, `infrastructure-review-invalid`, `infrastructure-review-required`), e la verifica del checkout indica il `<project>/<stack>` interessato distinguendo tra `SDK consumer` e `SDK rollback checkout (--previous)` e tra modifiche non committate e un commit `scopedReview` non corrispondente.

L'osservazione dell'SDK utilizza Xec Loader per il monitoraggio del filesystem. A partire da Omnitron 0.4.9, le directory osservate e i file condivisi seguono il grafo dei task Turbo; gli input Turbo determinano se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi i generatori e la configurazione condivisa. Directory radice di osservazione non supportate o illimitate producono un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono accorpate e le modifiche apportate durante una build vengono elaborate successivamente. Gli output generati e le dipendenze installate non innescano un ciclo di ricompilazione. L'annullamento chiude i watcher e attende il completamento della build attiva.
Consulta [sviluppo locale dell'SDK e distribuzioni da registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un singolo repository con molti stack denominati. Registra il repository una sola volta; le configurazioni nelle sottodirectory contribuiscono con i propri stack a quell'owner. Consulta [progetti e stack](./projects.md) per la composizione e il consolidamento sicuro.

| Comando | Effetto |
| ------- | ------- |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione possedute |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; l'opzione `--registration` facoltativa preserva un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto opzionale, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta l'opzione globale `--json` |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Annulla la registrazione (non elimina i file) |
| `omnitron project scan` | Scansiona i bootstrap delle app e segnala i rispettivi requisiti di infrastruttura |

Alias: `omnitron proj` funziona esattamente come `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente dotato di nome all'interno di un progetto (valori tipici:
`dev`, `staging`, `prod`). Gli stack delimitano i deployment e
l'infrastruttura a un sottoinsieme delle applicazioni del progetto.

| Comando | Effetto |
| ------- | ------- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack di tutti i progetti (filtrabili con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgola o `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stato per singola app nello stack (e attesa facoltativa di conferma del deployment remoto) |
| `omnitron stack progress <project> [stack]` | Ultima osservazione di trasferimento remoto per stack, nodo e app, inclusi il relativo ID operazione e l'eventuale ID release |
| `omnitron stack diagnose <project> <stack>` | Verifiche dei prerequisiti in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Anteprima o conferma da parte dell'amministratore delle [osservazioni dei container preservati](#revalidate-local) (`--checkout-restart` fa da ponte con un precedente backend locale anteriore al ripristino del riavvio del gateway di checkout). Lascia le applicazioni ferme o in esecuzione nello stato in cui si trovano. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Anteprima o conferma da parte dell'amministratore di un [ricaricamento Lua del gateway locale](#reload-local-gateway) su uno stack locale working-tree in esecuzione con container preservati (`--revalidate` esegue la verifica dopo un riavvio di Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Esamina una modifica al gateway locale dopo un avvio a freddo senza lanciare le applicazioni.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Recupera una release mancante dallo store configurato, verifica l'ammissione del target e prepara gli archivi su uno stack locale o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Avvia lo stack. Una release esplicita diventa la selezione locale persistente; gli avvii successivi la riutilizzano. Con `--infrastructure preserve`, `--add-application` / `--return-expansion` applicano o annullano un'espansione di una singola applicazione. |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | Avvia uno stack locale fermo dai sorgenti registrati e cancella la selezione della release. Gli stack solo release rifiutano questa opzione. Dopo un arresto `--keep-infrastructure` confermato, passando `--infrastructure preserve --review <digest> --wait-healthy <seconds>` attende due osservazioni distinte di stato sano delle stesse generazioni di processo riconosciute (`stopOperationId` e `infrastructureReview` nell'output `--json`; incompatibile con `--dry-run`, `--release`, `--prepared`, `--reinstall`, `--allow-dirty` e `--deployment-review`). In caso di risposta persa o timeout, ispezionare `omnitron stack status <project> <stack> --json` prima di agire nuovamente. |
| `omnitron stack resume <project> <stack>` | Riprende la release mantenuta sui nodi in un arresto cluster confermato. Risultati parziali e non confermati escono con codice diverso da zero. Ispezionare ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. Il comportamento predefinito arresta applicazioni e container, mantenendo i volumi. Aggiungere `--keep-infrastructure` per arrestare le applicazioni preservando container e titolarità. Usare la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli di runtime (container, porte) |

Un arresto di manutenzione delle sole applicazioni disabilita inoltre la ripresa automatica
delle applicazioni e preserva la release selezionata. Un riavvio del backend o dell'owner non le riavvia;
utilizzare un comando esplicito `stack start`. Entrambe le modalità di arresto condividono gli stessi permessi,
revisione, barriera di esecuzione e ricevute per nodo. Un nodo remoto legacy che non è in grado di
confermare il mantenimento blocca la preparazione invece di ricevere un fallback distruttivo.
Vedere [arresti di stack confermati](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container tornano in stato sano ma la loro generazione osservata
è cambiata, un amministratore può esaminare le evidenze sul backend in esecuzione.
Ciò richiede uno stack locale registrato che detenga la titolarità della propria infrastruttura,
un'allocazione mantenuta e un'approvazione esistente per l'avvio con preservazione.

```bash
omnitron --json stack revalidate sample dev
```

Confrontare progetto, stack, ID dei container e modifiche nell'anteprima.
Ispezionare `data.launch` prima di decidere se confermare.

| Cosa è cambiato? | `data.launch` | Effetto della conferma |
| --- | --- | --- |
| L'approvazione corrisponde ancora | `unchanged` | L'approvazione di avvio salvata rimane valida. |
| Solo l'osservazione nativa differisce | `renew` | Omnitron rinnova l'approvazione utilizzando tale osservazione. |
| L'avvio precedente non può essere riprodotto dalle nuove evidenze | `separate-review-required` | Il monitoraggio riceve la nuova osservazione. L'avvio salvato rimane invariato. |

Se l'avvio richiede una propria revisione, ispezionarlo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Per confermare, passare il valore esatto di `data.digest` a
`omnitron stack revalidate sample dev --review <digest>`. Questo comando ispeziona
nuovamente i container. Un container sostitutivo o una modifica a titolarità, configurazione
o binding di ingress blocca la conferma. Nessuno dei due passaggi avvia applicazioni,
effettua il provisioning di container, seleziona una release o esegue migrazioni.

### Ricaricare un modulo Lua del gateway locale {#reload-local-gateway}

Su uno stack locale working-tree in esecuzione, di titolarità indipendente e con un container
gateway preservato, un amministratore può esaminare e ricaricare un singolo file
`lua/*.lua` esistente (permessi `0644`) modificato tra due distinti commit Git
a 40 caratteri senza arrestare le applicazioni né sostituire il container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'anteprima legge entrambi i commit dagli oggetti Git locali, verifica che HEAD, l'indice Git
e i file montati attivi corrispondano a `--to`, valida i quattro mount in sola lettura
del gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
e restituisce `operation: "reload"` (oppure `"adopt"` quando un ricaricamento precedentemente
confermato attende solo la riconciliazione del monitor) insieme a un `digest` SHA-256
di 64 caratteri. Confermare con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Il ricaricamento testa la configurazione OpenResty, registra una ricevuta privata di intento in
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, invia un segnale `HUP`,
attende i worker sostitutivi sotto lo stesso processo master e rinnova l'approvazione
di avvio salvata solo quando `launch` è `renew`. Se la conferma RPC va persa
durante l'operazione, la CLI esce con codice diverso da zero e `outcome: "unknown"` e non
ritenta automaticamente; ispezionare lo stack ed eseguire nuovamente l'anteprima prima di intraprendere un'altra azione.

Per uno stack locale disabilitato, usare `--retained-stop <uuid>` con l'arresto `--keep-infrastructure` attualmente completato (un arresto a freddo del gateway in cui non è in esecuzione alcun monitor attivo dell'infrastruttura imposta `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` e richiede una conferma indipendente dell'inventario oltre a un esplicito `--review <digest>`, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` sono mutuamente esclusivi e `--retained-stop` deve essere un UUID v4 in minuscolo. Verificare ogni ID di container mantenuto, l'ora di avvio e l'hash Lua. Mantenere gli stessi commit e lo stesso UUID di arresto quando si aggiunge `--review <digest>`. Anteprima e conferma riportano `savedStart: null` e `launch: "separate-review-required"`. Le applicazioni restano ferme. La ricevuta del gateway non autorizza un SDK, un backup o una migrazione del database.

### Riavvio con infrastruttura preservata {#restart-with-preserved-infrastructure}

Per una release mantenuta, ispezionare l'avvio con preservazione prima dell'esecuzione:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Dopo l'arresto revisionato, utilizzare il digest restituito per quell'avvio esatto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

L'avvio con preservazione ricontrolla l'ammissione della release e le evidenze dell'infrastruttura nativa.
Salta provisioning, setup, migrazioni, caricamento di file statici e provisioning
dell'ambiente; una discrepanza rifiuta l'avvio. Una modifica del runtime o del percorso di installazione
può invalidare il digest precedente, richiedendo una nuova revisione.

`stack stop --keep-infrastructure` seleziona in modo persistente la policy di preservazione. Un avvio
semplice o un avvio automatico non può sostituirla silenziosamente con la riconciliazione. L'opzione esplicita
`--infrastructure reconcile` è un'operazione di provisioning, setup e
migrazione revisionata separatamente. Vedere [titolarità dell'infrastruttura](./infrastructure.md#infrastructure-ownership)
per il confine delle responsabilità.

Prima di un primo avvio o dopo aver modificato un ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Lo stesso report compare in **Stacks → Diagnose** in Console. Il JSON include
`checkedAt`, `durationMs`, `status`, `checks` strutturati e la copertura `deferred`
esplicita. Il codice di uscita `0` indica che i controlli dei prerequisiti sono stati superati, eventualmente con
creazioni o download pianificati; `1` indica che sono stati rilevati elementi bloccanti; `2` indica che le evidenze sono incomplete
o che la richiesta è fallita. Un controllo dei prerequisiti riuscito non certifica le migrazioni
del database né l'avvio delle applicazioni. Non viene eseguito alcun provisioning né alcuna migrazione.

I controlli locali su Docker includono la titolarità dichiarata dei container, le modifiche alle specifiche,
lo stato di salute, la disponibilità di immagini e volumi con nome, i bind mount e i conflitti delle porte sull'host.
I controlli sugli host target remoti rimangono esplicitamente incompleti; `infra inspect` e
`node check` forniscono evidenze complementari. La configurazione del progetto è quella
caricata dal daemon; ricaricarla dopo aver modificato i file di configurazione del progetto.

### Spostare uno stack fermo su un nodo revisionato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce le dichiarazioni di deployment portabili sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione pubblica dell'host e i digest delle unit per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni dell'host revisionate utilizzando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i subaddress Monero mainnet emessi rispetto a un wallet utilizzando impronte con salt lette dallo standard input. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Esamina la release e il destinatario di uno stack fermo. Passando il digest restituito a `--review` si registra tale posizionamento (confermare gli avvii con `stack confirm-start --journal-run <ids...>`). |

Una decisione di posizionamento identifica la destinazione. Verificare lo stato di salute del runtime e i dati dell'applicazione dopo l'avvio. [Ciclo di vita delle release](./releases.md)

## Ciclo di vita delle applicazioni {#app-lifecycle}

`omnitron watch` controlla l'osservazione dei sorgenti per una singola applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione (che stampa `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` per sospenderla mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per le modifiche future.

Questi comandi accettano un argomento `[app]`. Se non viene specificata alcuna app, operano su **tutte** le app gestite.

`start`, `stop` e `restart` producono solo output testuale e rifiutano `--json` e `OMNITRON_OUTPUT=json` prima di avviare un'azione. Usa `omnitron list --json` per un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------- |
| `omnitron start [app]` | Avvia un'app specificata tramite il daemon in esecuzione. Un avvio su tutta la flotta può anche avviare un daemon fermo. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica in sequenza i processi figli supervisionati per un'applicazione bootstrap specificata, interrompendosi al primo errore di un figlio, al cambio di identità o al timeout di integrità di 30 secondi. Le applicazioni classiche vengono riavviate. L'attuale comando globale invoca un riavvio completo. |

Usa un nome completo dell'applicazione, ad esempio `omnitron start project/test/api` o `omnitron stop project/test/api`, per limitare la richiesta a un singolo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di avvio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede all'operatore di selezionare il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal progetto e dallo stack corrispondenti. Se un avvio con nome specifico non riesce a raggiungere il daemon, termina con un errore. L'avvio del daemon con `omnitron up` può avviare anche gli stack configurati. Usa `omnitron stop all` per rivolgerti a ogni applicazione gestita. Queste operazioni richiedono un daemon reattivo. Conferma sempre lo stato osservato dell'applicazione con `omnitron list --json` dopo un messaggio di daemon non disponibile o una connessione interrotta, invece di riprovare alla cieca. Usa `omnitron down` per un arresto esplicito del daemon.

Uno `stop` mirato controlla il gruppo di processi corrente; **non** rende persistente l'esclusione di un'applicazione in uno stack abilitato. Un successivo avvio dello stack o un ripristino al boot può avviare nuovamente tale applicazione. Non interpretare una ricevuta di arresto riuscita come garanzia che una porta o l'identità di un workload rimangano disponibili per una sostituzione. `stack stop` registra un'intenzione durevole per l'**intero stack**; non sostituisce l'esclusione di una singola applicazione mentre le sue sorelle restano attive. Il [contratto del proprietario con ambito](./backend-handoff.md#owner-compatibility) fornisce la protezione di livello inferiore, ma il ciclo di vita pubblico per singola applicazione non espone ancora tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------- |
| `omnitron list` (alias `ls`) | Una riga per app, poi una per ciascun processo della topologia |
| `omnitron status` | Panoramica dell'intero daemon (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione dell'ecosistema risolta |
| `omnitron init [--force]` | Crea una configurazione iniziale nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma oppure `--force` esplicito. |
| `omnitron init --existing --check` | Visualizza in anteprima le dichiarazioni del framework e la configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota di applicazione e stack per la registrazione. |

L'annullamento della richiesta di sovrascrittura con Ctrl+C preserva la configurazione esistente e termina con stato `130`. La sostituzione non interattiva richiede `--force`. A partire da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano funzionalità indipendenti per un nuovo [starter di progetto](./projects.md#choose-a-project). Per i workspace esistenti, segui la [guida alla registrazione](./projects.md#bring-an-existing-project).

**Lettura delle righe figlio di `omnitron list`.** Ogni riga indentata rappresenta una voce della topologia dei processi dell'app e due delle sue colonne comunicano qualcosa che un singolo numero non può esprimere.

Una voce di pool — ovvero una che dichiara `instances > 1` — esegue più processi e la riga stampa uno dei relativi PID, quindi mostra anche il conteggio dei worker attivi: `transform (worker) ×2`. Quando tale conteggio si discosta da quanto dichiarato nella topologia, viene mostrato come `×1/2` in giallo; `doctor` segnala lo stesso scostamento come anomalia rilevata.

`RST` mostra `-`, non `0`, quando nulla tiene traccia dei riavvii di quella riga. Il supervisore mantiene un conteggio dei riavvii per ciascun figlio, e un pool non è un figlio del supervisore, quindi per una riga di pool l'indicazione corretta è che non viene tracciato. `0` farebbe sembrare identici "mai riavviato" e "non conteggiato".

`UPTIME` è il tempo di attività del processo il cui PID è stampato nella riga — non quello dell'app. Un figlio riavviato un'ora fa sotto un'app attiva da una settimana mostra un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector con limiti di tempo di Console **System**. Un nodo specificato viene interrogato tramite la mesh autenticata. Il JSON include la destinazione, i tempi di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per i guasti dei singoli collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio host troppo avanti. Il JSON contiene comunque ogni misurazione riuscita.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, ogni applicazione segnalata online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout di trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia dei deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi indipendenti per il proprietario e per il guardian del backend. Consulta [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per la preparazione, il ripristino dopo un crash, l'ambito di sistema e i limiti in caso di guasto del proprietario.

### `omnitron logs [app]` {#omnitron-logs-app}

Mostra la coda dei log. Ometti `[app]` per leggere il log del daemon stesso.

| Opzione | Effetto |
| ------- | ------- |
| `-f, --follow` | Trasmetti in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Una severità minima tra `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
| `-g, --grep <pattern>` | Filtra per espressione regolare sul messaggio |
| `--file` | Legge dai file di log (fallback automatico quando il daemon è offline) |
| `--status` | Mostra lo stato dell'acquisizione locale, della coda durevole e del commit su database |
| `--node <name-or-id>` | Legge i record replicati da un nodo remoto registrato; non ricorre mai ai file locali |

Usa l'handle completo dell'applicazione per la diagnostica in produzione:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` risolve il nome di un nodo o un prefisso ID univoco tramite il registro e utilizza lo stesso contratto `OmnitronLogs.streamLogs` di Console. `--node` e `--file` si escludono a vicenda. Ometti `--node` per la macchina locale. L'output JSON registra la sorgente e il nodo; un risultato vuoto non dimostra che non si sia verificata alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard interattiva da terminale che mostra in tempo reale lo stato per processo, CPU, memoria RSS e conteggio dei riavvii. Premi `q` per uscire; rifiuta `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Report composito sullo stato di salute del daemon e delle applicazioni dagli indicatori `titan-health`. Ometti `[app]` per il riepilogo completo del daemon; supporta `--json` ed esce con codice diverso da zero quando lo stato complessivo è degradato o non sano.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot di CPU corrente, memoria, latenza, contatori RPC e conferma di archiviazione delle metriche (`storage.status`). Supporta `--json`.

| Opzione | Effetto |
| --- | --- |
| `--local-postgres-waits` | Ispeziona le attese aggregate, i contatori delle tabelle, `databaseBytes` dell'intero database, le dimensioni delle relazioni (`metrics_samples`, `logs`, `sync_ingested`) e le dimensioni/scansioni degli indici di `metrics_samples` usando il profilo PostgreSQL locale del control plane |

### `omnitron telemetry reset` {#telemetry-reset}

Gli amministratori possono reimpostare metriche e log operativi separatamente nella CLI o in Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Gli amministratori possono visualizzare in anteprima la dimensione della cronologia selezionata con `--dry-run` (impostazione predefinita). `--scope` accetta `metrics`, `logs` o `both`. `--review` e `--receipt` richiedono un UUID v4 in minuscolo e non possono essere combinati tra loro né con `--dry-run`; flag `--scope`, `--review` o `--receipt` duplicati e argomenti posizionali in eccesso vengono rifiutati. Un reset elimina definitivamente tale cronologia per tutte le applicazioni nel database PostgreSQL del controller (`public.metrics_samples` e/o `public.logs`), incluse le copie sincronizzate. I record di audit, le ricevute di sincronizzazione, i file di log, i backup e i database remoti rimangono intatti. Dopo il reset possono apparire voci in coda o nuove voci.

Conferma una sola volta con `--review <uuid>` nella stessa sessione e nello stesso ambito entro due minuti. Gli errori di validazione pre-avvio segnalano `outcome: "not-started"`. Se la risposta di conferma va persa, la CLI termina con stato `1` e restituisce `{ scope, outcome: "unknown", receiptCommand }`; ispeziona `--receipt <uuid>` con lo stesso ambito anziché ripetere il reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata e la disponibilità HTTP/TCP. Un processo attivo o un HTTP 200 non possono prevalere su un controllo applicativo fallito. Senza il nome di un'app, include ogni applicazione locale e l'infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per ottenere lo stesso report strutturato. Sia la modalità testuale sia quella JSON terminano con stato 1 quando un qualsiasi controllo risulta degradato o non sano; l'output JSON conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Esegue la scansione dei container Docker locali e degli host SSH registrati tramite `OmnitronDiscovery.scanAll` per individuare processi e container gestiti da Omnitron non ancora tracciati nel registro. Utile quando si adotta una flotta esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in esecuzione. Il nome del processo è obbligatorio; le applicazioni classiche e i processi singleton non possono essere ridimensionati. Il conteggio deve essere un intero sicuro positivo. Un pool fisso accetta valori da 1 fino al proprio `maxInstances` configurato (la dimensione dichiarata quando non è configurato alcun massimo). Un pool automatico mantiene la dimensione iniziale dichiarata come minimo e utilizza il massimo configurato, oppure quattro volte la dimensione iniziale se omesso.

Ciò modifica l'appartenenza a runtime fino al riavvio. Non riscrive la configurazione dell'applicazione; il riavvio ripristina la dimensione dichiarata e lo scaling automatico rimane attivo. Il risultato riporta il conteggio osservato del pool selezionato. Per gli agenti, `omnitron --json scale <app> <count> --process <name>` restituisce la richiesta, l'osservazione e `lifetime: "until-restart"`. Se una richiesta inviata va in timeout o il suo esito è sconosciuto, ispeziona quel pool prima di riprovare.

Il proprietario deve pubblicizzare `processPoolResize@1`. Un proprietario più vecchio rifiuta la richiesta senza modificare l'applicazione. Aggiornare solo il backend non aggiunge questa capacità a un proprietario già in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un'unica scansione dell'intera installazione, che segnala i problemi insieme alle
evidenze che li identificano e al comando per risolverli.

Legge direttamente dal database anziché passare dal daemon,
perché un daemon il cui schema sia andato perso continua comunque a rispondere
alle RPC senza problemi.

**Cosa esamina.** L'`id` di ogni risultato inizia con l'area da cui
proviene, quindi questa tabella corrisponde allo stesso elenco usato nell'output:

| Area | Cosa controlla |
| ---- | -------------- |
| `daemon` | Se risponde, in quanto tempo, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | Le app gestite e i rispettivi sottoprocessi, oltre alle porte che dichiarano rispetto a quelle su cui rispondono effettivamente |
| `disk` | Spazio libero sul filesystem dell'istanza e stato di RAID o NVMe su Linux. [Ispeziona un avviso di storage](./diagnostics.md#host-storage-health). |
| `infra` | Container di infrastruttura, aggiornamento dei rispettivi probe nativi (`infra.health-probe`), margini di capacità dello storage/MinIO e copertura delle policy dei job (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), porte pubblicate e container scollegati dallo stack |
| `db` | Raggiungibilità, tabelle necessarie al daemon, migrazioni in sospeso e dimensione/bloat delle tabelle su `public.logs` e `public.metrics_samples` (inclusa l'età della riga più vecchia e le indicazioni per eseguire un'anteprima con `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sorgenti più recenti del relativo output di build, sorgenti mai compilati e un daemon più vecchio della build che sta eseguendo |
| `webapp` | Se la console viene servita e se il suo proxy raggiunge il daemon |
| `logs` | Un singolo messaggio che domina gli errori della giornata; ripetizioni predominanti quando nessun singolo messaggio domina; righe salvate due volte; un'operazione ritentata senza limiti |
| `alerts` | Regole di avviso abilitate la cui espressione non può mai attivarsi |
| `metrics` | Se arriva almeno qualche rilevazione di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file anziché dal daemon |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il daemon è raggiungibile dall'esterno di questo host |
| `doctor` | Un controllo fallito per cause proprie, in modo che nessuna lacuna passi inosservata |

| Opzione | Effetto |
| ------- | ------- |
| `--json` | Output leggibile automaticamente (vedi sotto) |
| `--volumes-only` | Ispeziona i volumi montati su richiesta (raggruppati per impronta del socket, dispositivo e ID del filesystem, rilevando `capacityVaries`) |
| `--compare-volumes <file>` | Confronta le osservazioni correnti dei volumi montati con uno snapshot JSON salvato tramite `--volumes-only` |
| `--storage-job <file>` | Verifica un JSON `StorageJobPolicy` locale (`<= 128 KiB`, di proprietà del chiamante, senza link né permessi di scrittura per gruppo/altri; mutuamente esclusivo con `--compare-volumes`) rispetto a `OmnitronInfra.observeStorage()` senza riservare spazio né verificare scritture (`data.jobCoverage`, `writeVerified: false`, risultato `infra.storage-job` in caso di copertura incompleta) |

Il codice di uscita è `1` quando almeno un risultato ha severità `error`, quindi
funziona come gate CI.

**Cosa significa "no problems found".** Un controllo che non può essere eseguito viene
segnalato separatamente rispetto a uno eseguito che non ha rilevato nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca con sé cinque controlli e un
daemon che non risponde ne blocca sette. Senza quella sezione, una
lacuna silenziosa e un risultato pulito verrebbero stampati in modo identico, ma indirizzano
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

`ok` significa "non è stato trovato nulla"; `complete` significa "è stato
controllato tutto". Un gate che legge solo `ok` non può distinguere un'installazione
sana da una non esaminata.

I risultati includono un `id` stabile — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e così via. Una voce `skipped` indica
l'id con cui il controllo avrebbe segnalato il risultato, oppure `prefix.*` quando un controllo
ne segnala diversi.

Vale la pena conoscere `project.config-unloadable` prima di averne bisogno:
il daemon rifiuta di avviarsi con una configurazione che non riesce a caricare,
anziché avviarsi senza app, quindi questo risultato equivale a ciò che ti avrebbe
segnalato un comando `omnitron up` fallito nella directory di quel progetto. Il
controllo legge i file direttamente anziché interrogare il daemon, perché un
daemon che mantiene una configurazione caricata ore prima non può sapere che il
file è stato modificato nel frattempo.

### `omnitron storage roots` {#omnitron-storage-roots}

Visualizza in anteprima o salva le identità del filesystem locali all'istanza (`device` + `inode`) per
le prenotazioni batch opzionali dello storage del controller (inizializzabili tramite
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Aggiungi `--native` per indirizzare direttamente l'host locale nativo. Su un daemon master
gestito con root virtuali configurate, queste root attivano anche
[la protezione della riserva delle metriche del controller](./observability.md#virtual-host-reserve-protection).
Consulta [Root di storage e prenotazioni batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app: servizi esposti, dettaglio della
memoria e richieste in sospeso.

| Opzione | Effetto |
| ------- | ------- |
| `--graph` | Genera il grafo delle dipendenze DI attivo anziché memoria e servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un singolo token e alla relativa chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinito `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono interpretati come JSON quando hanno l'aspetto di JSON, altrimenti
come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'applicazione (dopo aver unito gli override
di progetto, stack e per singola app) con i valori segreti oscurati per impostazione predefinita. Supporta
`--json`.

| Opzione | Effetto |
| ------- | ------- |
| `--reveal` | Mostra i valori segreti in chiaro (solo `admin`; invoca `OmnitronDaemon.revealEnv` e registra una voce nell'audit trail) |

## Daemon remoti {#remote-daemons}

Usa gli stessi [controlli su ruoli e processi](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Rimuovi la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias\|uuid> [--health]` | Ispeziona i ruoli in esecuzione, le osservazioni dell'owner e i processi dell'applicazione per alias o UUID esatto del nodo registrato (passa `--health` per includere lo stato corrente di daemon e app con codici di errore delimitati) |

## Operazioni sulla flotta {#fleet-operations}

Aggregazione su tutti i nodi remoti (e sul daemon locale).

| Comando | Effetto |
| ------- | ------- |
| `omnitron fleet status` | Stato dell'intera flotta |
| `omnitron fleet health` | Salute dell'intera flotta |
| `omnitron fleet metrics` | Metriche aggregate sull'intera flotta |
| `omnitron fleet list` | Elenca i membri della flotta con aggiornamento dell'heartbeat e revisioni attive di placement-hold |
| `omnitron fleet drain <member-id> [--apply]` | Visualizza in anteprima (predefinito) o applica un placement hold su un endpoint esatto; i processi in esecuzione restano attivi |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Visualizza in anteprima o rimuove un placement hold quando il membro ha un heartbeat recente (`<= 30s`) e una revisione corrispondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Visualizza in anteprima o rimuove un placement hold su un membro offline e lo contrassegna come offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica un pool locale di asset statici pubblicato in precedenza rispetto ai byte fissati di richiesta e ricevuta |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Osserva una transizione diretta del sistema Linux e l'anteprima di avvio del rollback salvata senza arrestare i workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Guida o ispeziona una transizione di sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` richiede `--review <sha256>` dal digest della ricevuta `runtime update status --journal` accettata dall'host per riconciliare un'installazione diretta completata autonomamente su un piano schema-5 non ancora tentato |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Sigilla una preparazione Linux diretta non confermata tramite un operatore indipendente verificato senza avviare una sostituzione |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Revisiona, applica una sola volta o osserva un rinnovo monouso di una selezione di avvio con stack preservato e sigillata tramite un operatore di rinnovo indipendente |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Completa o ispeziona un'installazione receiver passiva non risolta utilizzando un inspector installato indipendente |
| `omnitron fleet rollout user-enrollment <file>` | Ispeziona in sola lettura un user manager Linux registrato prima di costruire una `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Posiziona o ispeziona un archivio operatore user-manager Linux revisionato senza attivazione |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Osserva un user manager Linux registrato e restituisce un piano per approvazione separata |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Consegna un piano user-manager revisionato al destinatario registrato senza applicarlo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Esegue una sola volta (`execute`) o osserva (`observe`) l'esatto comando user-manager approvato |

Per un sistema Linux registrato, segui [distribuzione e transizione](./cluster.md#linux-system-delivery).
Per gli asset applicativi, consulta [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------- |
| `omnitron cluster status` | Autorità confermata, motivazione, aggiornamento del lease, epoca e operazioni isolate per destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente come amministratore |

Le operazioni del cluster richiedono `cluster.enabled: true` nella
configurazione del daemon.

## Segreti (cifrati at rest) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------- |
| `omnitron secret set <key>` | Memorizza un segreto tramite input nascosto da terminale o stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decifrato |
| `omnitron secret list` | Elenca tutte le chiavi (valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializza o ruota in modo atomico `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro `0700`) da un segreto JSON del vault `{ "user", "password" }` per i [controlli di integrità JSON-RPC delimitati](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` si connette al controller locale attivo selezionato,
esegue una lettura dal vault, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e
i token delle credenziali ASCII stampabili (rifiutando `"`, `#`, `\` e `:` in `user`),
serializza i writer concorrenti tramite una directory di staging `.{name}.pending` `0700`,
esegue `fsync` sul file e sulla directory padre e rinomina in modo atomico `health.netrc`
nella posizione finale. Rifiuta symlink, hardlink, file non gestiti, permessi/UID errati o
dimensioni > 4096 byte; un writer interrotto lascia `.{name}.pending` a bloccare le nuove
sincronizzazioni finché l'operatore non verifica l'uscita e ripulisce lo staging. Monta la directory
padre in sola lettura nel container invece di eseguire il bind diretto del file.

Il demone memorizza una busta cifrata nel proprio state store SQLite; il precedente
`~/.omnitron/secrets.enc` è una sorgente di migrazione legacy. Un demone in esecuzione detiene
la proprietà delle scritture sul vault. Una scrittura RPC rifiutata non ripiega mai sulla modifica dei relativi file.

Ometti il valore per inserirlo senza echo in un terminale oppure forniscilo da una sorgente
sicura su stdin. L'input è limitato a 64 KiB; un eventuale LF o CRLF finale viene rimosso.
L'input vuoto e le sorgenti posizionali/`--stdin` in conflitto vengono rifiutati. I valori
posizionali restano compatibili, ma emettono un avviso perché la cronologia della shell e gli
argomenti di processo possono esporli. `secret get` stampa intenzionalmente il valore; usalo
solo quando tale output è voluto.

Mantieni i riferimenti nella configurazione del progetto, ad esempio
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano
quale applicazione riceve il valore. Non inserire credenziali nei file sorgente,
nei bundle frontend o negli argomenti dei comandi. La cifratura at rest non elimina la
necessità di proteggere la passphrase del vault, i backup dello stato e l'account host.

Il deployment remoto invia la configurazione risolta e l'ambiente di migrazione tramite
il canale stdin SSH di Xec, invece di incorporare le credenziali negli argomenti dei comandi.
Il lease di deployment esistente continua a proteggere tali operazioni. La configurazione del nodo
viene materializzata in file privati (0600) in modo che le applicazioni possano riavviarsi indipendentemente
dal controller; un amministratore di quell'host può leggerla. L'output delle migrazioni
usa il redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare
direttamente i valori dei segreti. Le migrazioni fallite o interrotte non vengono ritentate
automaticamente: ispeziona il relativo registro prima di decidere se eseguirle di nuovo.

## Deployment {#deployment}

### Deployment del progetto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` esegue una pipeline di deployment a singolo passaggio
registrata (verificata rispetto a `OMNITRON_DEPLOYMENT_TARGET` — vedi
[Verifica una ricevuta di deployment](./releases.md#deployment-target)) oppure una sostituzione
nativa di release immutabile revisionata:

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
`omnitron stack start <project> <stack> --release <id>`. Il ritorno a una release precedente
utilizza lo stesso workflow revisionato con l'ID precedente. Per uno stack locale,
vedi [Fissa uno stack locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` sono rifiuti mantenuti: terminano con codice
diverso da zero senza modificare le applicazioni perché il loro precedente percorso per singola app
non poteva né installare una versione richiesta né ripristinare un artefatto precedente. Anche le
corrispondenti mutazioni RPC rifiutano l'operazione prima che avvengano modifiche al database o ai processi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila l'artefatto di un'applicazione senza distribuirlo né avviarlo. Per compilare una release
con commit sorgente, manifest e gate, usa `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per ogni container Tor su questa macchina,
oppure restringi a un singolo `[project]` e `[stack]`. Supporta il flag globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruttura {#infrastructure}

Gestisci i container di infrastruttura (Postgres / Redis / MinIO /
personalizzati) predisposti secondo `omnitronConfig.infrastructure` di ciascuna app.

| Comando | Effetto |
| ------- | ------- |
| `omnitron infra up` | Predispone e avvia tutti i servizi di infrastruttura |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente e ne preserva i volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host, oppure risolve uno stack registrato e ne mostra i container locali o le osservazioni remote per nodo. [Lettura dell'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log di uno o tutti i servizi di infrastruttura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue SQL una sola volta. Il comando restituisce lo stato di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisiona (`--dry-run`), esegue (`--review` + `--request-id` dopo aver arrestato le app con `--keep-infrastructure`) o ispeziona (`--status`) le migrazioni tramite il proprietario registrato dello stack (`OmnitronProject`); aggiungi `--release <id> --ledger <file>` per le migrazioni di release locali preparate con registri per programma. Senza `--stack` su un ecosistema standalone, esegue gli script `pnpm run migrate` del workspace in ordine di dipendenza. Vedi [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container di proprietà utilizzando i volumi esistenti. |

Le mutazioni dirette dell'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack con nome, usa il ciclo di vita del progetto e dello stack per predisporre o rimuovere i container. Un nodo registrato richiede l'ammissione tramite il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la proprietà e usano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------- |
| `omnitron pipeline check <file>` | Valida offline una definizione JSON e il relativo grafo delle dipendenze |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline show <id>` | Ispeziona una definizione e la sua revisione corrente |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON o sostituisce la sua revisione revisionata senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Rende persistente una richiesta revisionata stabile senza eseguirla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Acquisisce e avvia una sola volta una richiesta preparata |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Prosegue un checkpoint revisionato senza rieseguire il lavoro completato |
| `omnitron pipeline reconcile <runId>` | Ispeziona le ricevute di avvio remoto senza inviare nuovo lavoro |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Ispeziona passaggi, tentativi, stato, esito `· remote command <unconfirmed\|completed>` per passaggio, avvisi di lavoro remoto sulle esecuzioni `cancelling`/`cancelled`/`interrupted`, output conservato e verifica opzionale della ricevuta della shell |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende l'esecuzione di proprietà (avvisa di verificare il lavoro remoto prima di riprovare; stampa `status` e avvisa riguardo ai passaggi `unconfirmed`; in caso di risposta RPC persa o fallita, legge `getRunStatus` ed emette `{ runId, outcome: 'unconfirmed', observedStatus }` con codice di uscita `1`) |

Tutti i metodi RPC delle pipeline richiedono `admin`. I parametri sono dati, non sostituzioni di sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero per il comando status. Vedi [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------- |
| `omnitron backup create [database]` | Esegue il backup di un database oppure, senza argomenti, di ogni database di stack predisposto localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto attuale degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Esamina i database dello stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del demone su questo host |
| `omnitron backup list` | Elenca i backup con i rispettivi ID, stack, destinazione e bucket |
| `omnitron backup restore <id>` | Ripristina verso l'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un database, `all` (tutti i database) o un'esecuzione `full` |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, il loro ultimo esito e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per escludere un database locale da un'esecuzione ricorrente `all` o `full`, configura una
[esclusione pianificata del database](./configuration.md#scheduled-database-exclusions)
sul demone che ne gestisce la pianificazione. `omnitron backup schedules` identifica
i database disponibili solo per il backup manuale. Il suo output JSON include i valori
`scheduledDatabaseExclusions` caricati e i `excludedDatabases` di ciascuna esecuzione. Un comando manuale
`omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Usa il progetto e lo stack espliciti per i backup delle risorse. L'infrastruttura mantenuta
attiva mentre gli writer applicativi sono fermi rimane indirizzabile. Il demone verifica
la proprietà del container e utilizza il suo ID immutabile. L'indice degli archivi registra
il progetto, lo stack e il bucket; un ripristino rifiuta un'origine non disponibile invece di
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

Un'esecuzione `full` segnala ciascuna destinazione in modo indipendente, inclusi gli inventari
di bucket non dichiarati e gli errori. Copre le risorse predisposte sul demone ricevente;
non contatta automaticamente i demoni remoti. L'inventario dei bucket MinIO proviene
dai `buckets` dichiarati dello stack. L'acquisizione esplicita di artefatti può indicare un altro
bucket sullo stesso servizio predisposto.

Il contenuto degli oggetti viene trasmesso in streaming attraverso la pipeline di backup condivisa con concorrenza limitata.
Ciascuna operazione possiede una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi sull'host. Uno snapshot viene pubblicato solo dopo il trasferimento e la validazione
dell'archivio. Modifiche all'inventario durante la copia, nomi di oggetti non supportati e nomi
che entrano in collisione su un filesystem portabile provocano un errore esplicito.

Questi archivi di oggetti conservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Un'esecuzione completa non è uno snapshot atomico tra i servizi.
Metti in quiescenza gli writer quando è richiesta la coerenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare gli writer.

I dump dei database utilizzano un file di staging privato e una singola scadenza per il processo locale,
la compressione, le scritture su file e la pubblicazione. Il budget predefinito per il trasferimento del database è
di 30 minuti per dump o ripristino. Configuralo su ciascun demone, come descritto nella
[policy di backup del database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory che lo contiene vengono sincronizzati prima che venga confermata una pubblicazione riuscita. Se la pubblicazione
o l'indicizzazione non possono essere confermate, una destinazione completa viene conservata e l'errore
indica il file e l'incertezza. Ispeziona quel percorso e l'indice dei backup prima di
ripetere l'operazione.

I record storici `.meta.json` vengono rimossi solo dopo che l'indice SQLite conferma in modo durevole
la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o una
rimozione del file non riuscita conserva l'origine per un tentativo successivo. Ciò protegge l'indice;
non verifica che un archivio possa ripristinare i dati della propria applicazione.

Le richieste non riuscite, l'acquisizione parziale e un'esecuzione di acquisizione vuota restituiscono un codice di uscita CLI
diverso da zero. Le modifiche a ripristini e pianificazioni richiedono una conferma positiva.
I comandi di lettura distinguono i dati diagnostici mancanti da un indice vuoto e mostrano
comunque gli stack non coperti quando non esistono backup o pianificazioni. Un'esecuzione pianificata
precedentemente non riuscita rimane un avviso in una query di stato altrimenti riuscita.

`omnitron backup schedules` segnala il budget effettivo di trasferimento del database e
`databaseFreshness` (`source: 'postgres-index'`, suddividendo i database PostgreSQL locali
inventariati in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, oltre a `unreachableStacks` e `inventoryIncomplete`,
inclusi anche in `omnitron backup list`) accanto alle
pianificazioni e ai loro ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto corrisponde a un'operazione non riuscita, mai a un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file di avvio personali di `psql` e si fermano al primo errore SQL.
Né un errore SQL né un timeout eseguono il rollback delle istruzioni già applicate alla
destinazione: il ripristino non è una singola transazione. Mantieni fermi gli writer e
ispeziona la destinazione prima di decidere se eseguire nuovamente il ripristino o recuperare
in un altro modo.

L'uscita di un client Docker locale non dimostra che il suo comando all'interno del container si sia
fermato. La pipeline segnala una pulizia irrisolta invece di dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo demone;
i trasferimenti S3 e gli archivi Tor hanno limiti separati. Le sostituzioni per singolo database e
la terminazione verificata delle esecuzioni nel container non sono implementate.

### Ispezionare e riconciliare un'operazione {#backup-operation-recovery}

**Disponibile da Omnitron 0.4.13.** Questi comandi espongono il contratto operativo esistente
`OmnitronBackups`. Utilizzano le stesse ricevute del controller;
non esiste un registro separato dei job nella CLI.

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
`cancel` chiede al proprietario di interrompere quel tentativo e ne attende la conferma entro un tempo limitato.
Una riconciliazione riuscita può restituire un backup **non riuscito**: ciò significa che l'arresto della sua
esecuzione è stato confermato, non che sia stato creato un archivio. Un esito non completato o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta completa
nell'errore JSON. Un tentativo non revisionato mantiene il proprio claim sulla risorsa. Nessuno dei due comandi promuove
un archivio incompleto o inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggi il suo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` significa che la scadenza
è trascorsa e l'esecuzione richiede ancora la riconciliazione. L'UUID dell'operazione collega la
ricevuta alla diagnostica del demone con la fase di trasferimento e il conteggio dei byte
dell'archivio. Nelle build precedenti, consulta l'esecuzione pianificata corrispondente o l'errore del demone
quando una ricevuta segnala solo `BACKUP_FAILED`.

### Revisionare un backup sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può usare `omnitron backup acknowledge`
per consentire un nuovo backup senza affermare che il precedente sia riuscito, fallito o arrestato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, il motivo, il timestamp e la revisione
esaminata nella ricevuta originale. Il suo stato rimane `unknown`; non vi è alcuna
prova di completamento né un archivio certificato. Gli archivi esistenti e i file di staging irrisolti
rimangono intatti. Il vecchio ID operazione non può essere eseguito nuovamente. Un **nuovo** ID di backup può
acquisire il claim sul database, mentre il ripristino e altri effetti su quella risorsa rimangono bloccati
finché la riconciliazione nativa non conferma che la vecchia esecuzione si è arrestata o è assente.
Il controller rifiuta la revisione mentre detiene ancora la proprietà del tentativo o sta preparando un
passaggio di consegne del runtime. `backup operations` continua a mostrare i tentativi sconosciuti revisionati.

Un codice di uscita pari a zero conferma soltanto che la revisione è stata registrata. Dopo una risposta
interrotta, ispeziona la ricevuta originale invece di ripetere la decisione con una
revisione più recente. L'annullamento e la riconciliazione mantengono i propri controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` utilizza lo stesso journal delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita, lo
spegnimento pulito del proprietario registrato e le relative prove sui processi nativi, oltre a un runtime selezionato
che supporti la revisione dei backup. Il comando **non** arresta i servizi autonomamente. Prepara
la finestra di manutenzione e il rollback prima di seguire questo percorso; il normale comando online
non richiede alcuno spegnimento su un controller compatibile.

Una volta registrata una revisione, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non possa preservarne la cronologia e la restrizione sul ripristino.
Il rollback deve mantenere un backend compatibile, anche se le release delle applicazioni o
l'execution owner tornano alle versioni precedenti. Questa è una decisione di ammissione,
non una riparazione della ricevuta di esecuzione mancante.

Le pianificazioni persistono tra i riavvii del demone; non vengono eseguite mentre il demone è fermo.
L'acquisizione attiva, il ripristino e la retention pianificata bloccano il passaggio di consegne del backend. La preparazione
sospende l'ammissione delle pianificazioni e un passaggio di consegne interrotto riattiva le pianificazioni salvate.

Omnitron 0.4.9 delimita inoltre con fencing le operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione degli archivi è asincrona, quindi l'eliminazione di file di grandi dimensioni non blocca
RPC o heartbeat. Il ripristino e l'eliminazione di un archivio sono serializzati; gli archivi
indipendenti rimangono indipendenti. Un'eliminazione viene confermata solo dopo che i suoi file e
la voce nell'indice sono stati rimossi. In caso di errore, ispeziona l'ID segnalato prima di riprovare:
i file potrebbero essere già assenti mentre l'indice conserva una pulizia incompleta.
L'elencazione non completa mai tale eliminazione implicitamente.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------- |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ridimensiona un deployment |

## Nodi (macchine di infrastruttura) {#nodes-infrastructure-machines}

Registra macchine fisiche / virtuali per le operazioni sulla flotta e i
deploy remoti. A differenza dei `remote daemons`, i nodi sono target SSH
che possono eseguire o meno un demone.

| Comando | Effetto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodi registrati e ultima connettività osservata. `--json` restituisce gli ID completi in `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (vedi i flag di seguito) |
| `omnitron node update <id> ...` | Aggiorna un nodo |
| `omnitron node remove <id>` (alias `rm`) | Rimuove un nodo |
| `omnitron node check [id]` | Verifica la connettività (tutti i nodi se omesso) |
| `omnitron node ssh-keys` | Elenca le chiavi SSH disponibili in `~/.ssh/` |
| `omnitron node reconcile <node>` | Ispeziona le metriche storiche non verificate; solo amministratori |
| `omnitron node alert-drill <node> [--reconnect]` | Accoda e verifica un [incidente di test contrassegnato](./observability.md#alert-drill) da un worker registrato. Richiede un amministratore. |

Usa `omnitron --json node list` per l'automazione della flotta. Ogni nodo include il proprio ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato null indica che il controller non ha ancora alcuna osservazione. Lo stesso comando funziona anche con controller meno recenti.

Gli strumenti browser e CLI che interpretano i risultati grezzi di node-check possono importare
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e i tipi `OmnitronCheck` /
`OmnitronFinding` da `@omnitron-dev/omnitron/node-check`. Classificano
ogni osservazione in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
in modo che i timeout SSH o gli output malformati non vengano mai interpretati erroneamente come `not-installed` o
`not-running`.

Per l'autenticazione con chiave SSH, il registro dei nodi conserva un riferimento a un file oppure una chiave privata cifrata. La lettura o la modifica di un nodo mostra **Keep stored key** per una chiave inline. La modifica dell'host, della porta o dell'account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault all'avvio. Se il vault non è disponibile, le credenziali originali vengono conservate per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è di sola lettura a meno che non venga fornito `--restore`. Confronta i campioni
sorgente conservati con PostgreSQL utilizzando il timestamp originale, il valore e le etichette
normalizzate. I campioni corrispondenti vengono riutilizzati; i campioni mancanti vengono ripristinati tramite la
transazione di storage durevole di Titan. La sorgente accetta la prova solo dopo quel commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha come valore predefinito `1` e accetta `1..2000`; una pagina contiene al massimo 256 voci
e 2 MiB. L'output JSON include i conteggi, le righe sorgente non risolte e un oggetto `continuation`.
Riprendi i relativi `after`, `through` ed `epoch` usando `--after`, `--through` ed
`--epoch`. Dopo una conferma non riuscita, riprova con lo stesso cursore. Ripetere una
riparazione completata non crea nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo meno recente senza
voci non verificate risponde come no-op. Per un nodo meno recente con lacune, prepara un
aggiornamento compatibile o un worker di manutenzione revisionato; il comando non esegue
codice SSH in modo silenzioso. Vedi [riconciliazione storica](./cluster.md#reconcile-historical-metric-receipts).

### Flag di `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obbligatorio | Predefinito |
| ---- | ------------ | ----------- |
| `--name <name>` | sì | — |
| `--host <host>` | sì | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt nascosto nel terminale, o lettura da pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, un terminale interattivo mostra un prompt mascherato: **Invio**
invia la password o la passphrase della chiave e **Ctrl+C** annulla senza modificare il nodo.
Una pipe viene letta fino a EOF; viene rimosso un singolo LF/CRLF finale, mentre gli spazi vengono preservati.
L'input è limitato a 64 KiB. I segreti non vengono mai passati come argomenti da riga di comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

In `node update`, il segreto appartiene al metodo di autenticazione registrato del nodo, a meno che
`--ssh-auth` non lo modifichi esplicitamente. Pertanto, un nodo esistente autenticato tramite chiave riceve una
passphrase della chiave senza dover ripetere `--ssh-auth key`.

## Webapp (UI della Console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia la Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container di proprietà di questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre la Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 fornisce un unico ciclo di vita della Console per CLI e demone. L'avvio utilizza
il socket amministratore locale del demone attivo, insieme alle porte configurate e alla
policy di pubblicazione. `status` e `stop` ispezionano Docker in modo indipendente, quindi un backend
guasto non impedisce l'arresto della relativa Console. Un aggiornamento del runtime revisionato e attivo
riserva le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale.
Queste operazioni locali sul ciclo di vita utilizzano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano il flag globale `--json`. L'output di build include `distPath` e
`durationMs`; l'output del sottoprocesso del builder viene acquisito. `start` segnala i valori osservati
`running`, `healthy`, `port`, `url` e `autoStart`; `stop` segnala `stopped` e
`autoStart`. Un valore null per `autoStart` indica che non esisteva alcuna configurazione salvata del demone da
aggiornare. `open` attende l'avvio del browser di sistema e segnala `browserOpened`
e se ha avviato prima la Console.

Gli errori del ciclo di vita distinguono tra `outcome: "not-started"` (ad esempio, il demone
è assente), `"unknown"` (l'operazione sul container è fallita e potrebbe aver apportato modifiche
parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo,
come l'apertura del browser di sistema, è fallito). Un esito `applied`
non è un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Knowledge base (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron kb mcp` | Avvia il server stdio MCP per gli assistenti AI |
| `omnitron kb index [--full]` | Reindicizza la knowledge base (`--watch` è accettato dal parser in `v0.4.51`, ma esegue una reindicizzazione una tantum ed esce) |
| `omnitron kb status` | Stato di salute e statistiche dell'indice della KB |
| `omnitron kb query <question>` | Testa una query sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ------ | ----------- |
| `0`  | Successo |
| `1`  | Errore generico (demone non raggiungibile, errore di autorizzazione/RPC, errore di configurazione, gate fallito o elemento bloccante) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, mancata corrispondenza del checksum in `migrate verify`, `OmnitronCluster` non disponibile in `cluster status` o evidenze incomplete in `stack diagnose` / `release status` |
| `130` | Interrotto da `Ctrl+C` (`SIGINT`) |

Combinato con l'output `--json`, questo è sufficiente per gestire qualsiasi pipeline CI o
di agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — invia l'output in pipe a jq per qualsiasi
  controllo automatizzabile tramite script.
- **`omnitron logs my-app -f --grep error`** — restringe il follow su un
  pattern critico.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la
  stringa JSON tra virgolette per l'argomento.
- **`omnitron status` prima di `up`** — verificare cosa è già in
  esecuzione previene doppi avvii accidentali.
- **`omnitron --json`** nei workflow con agenti — non parsare mai
  l'output formattato; non è stabile.

## Release {#releases}

`omnitron release` compila e verifica gli artefatti dai commit del progetto e del
runtime. Quando si invoca `omnitron release build <project> --issuer <node> --run-id <id>`,
`--run-id` viene validato prima di risolvere le baseline di test (gli ID non validi o vuoti
falliscono immediatamente con `outcome: 'not-started'` e codice di uscita `1`). Vedi
[Release e verifica](./releases.md) per i comandi di build, attestazione,
trasferimento nell'artifact store e retention.

Usa `omnitron release status <project>` per visualizzare gli stati correnti degli stack, la raggiungibilità
dei nodi e il numero di applicazioni accanto agli ultimi deploy registrati.
`--json` trasporta le stesse evidenze. L'uscita con codice `2` segnala una risposta incompleta,
inclusa un'identità di release corrente non segnalata; non deve essere interpretata come
"nulla di distribuito". `release list` e `show` descrivono gli artefatti del controller
e la cronologia di audit, non attestano che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita di sola
lettura degli archivi conservati di ciascuno stack, del bootstrap e della build del framework
segnalata. Non riavvia le applicazioni né modifica le relative evidenze di avvio. L'hash SHA-256
e la dimensione in byte dell'archivio identificano ogni release corrispondente nel catalogo; eventuali modifiche,
corrispondenze ambigue e backend dei nodi non disponibili restano visibili. Il formato JSON mantiene questi
risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit.
Un bootstrap corrispondente rappresenta una verifica parziale, non la prova di tutto il codice installato o caricato.
L'operazione è disponibile per i viewer ed è soggetta a limiti di nodi, archivi e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni principali |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento degli account del progetto su uno stack remoto. `--username` crea un account e salva la password generata nel vault; `--show` e `--census` lo ispezionano. `--remove` richiede l'ID dell'account. Il progetto fornisce il proprio modello di ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Interroga direttamente per impostazione predefinita il blocco di manutenzione del gateway (distinguendo errori di trasporto, del canale dati, di comando e JSON senza leggere l'ambiente del container). `on --minutes 15` imposta un blocco a durata limitata e `off` lo rilascia (separando i gateway arrestati dalle ispezioni di container fallite). Passa `--user-hold <hex>` con `--json` (vietando `--minutes`, vincolato strettamente alla release remota selezionata dello stack e al destinatario registrato) per le azioni di manutenzione revisionate su coppia utente `review`, `hold`, `verify` e `release`. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione specificata su un daemon remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Importazioni identiche riutilizzano la voce immutabile del catalogo. |
| `omnitron fleet rollout builds` | Elenca commit, architetture, versioni di Node e digest presenti nel catalogo. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build del catalogo corrispondenti. `--apply` invia il piano dopo che ogni nodo ha completato la qualificazione. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento gestito del backend revisionato nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato (inclusi `Selection revision at preflight <N>` / `preflightSelectionRevision`) e il risultato di ciascun server. Usa `--wait` per seguirne l'avanzamento. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica un risultato incerto rispetto alle evidenze attuali del nodo (usa `--superseded-by` quando riconcili rispetto a un commit sigillato più recente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Comandi per la consegna di sistema su Linux con registrazione, ammissione/completamento del receiver, sigillatura della preparazione, rivalidazione monouso della selezione di avvio e recupero passivo dello stage-fence. Consulta [Consegna di sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandi per la registrazione in sola lettura del user-manager Linux, consegna della coppia, associazione al piano e passaggio monouso al processo residente. Consulta [Consegna di sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mantiene pool immutabili di asset statici tra una release e l'altra su un nodo remoto o localmente (`--local`). Consulta [Pool immutabili di asset statici](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flusso di custodia su socket Unix locale per l'approvazione bilaterale Ed25519 + X25519 dei binding di infrastruttura legacy. Consulta [Binding di infrastruttura mantenuti](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Ispeziona le CLI dei provider di Agent Studio installate localmente e lo stato di disponibilità degli adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Collega un adapter di abbonamento locale a un workspace di progetto o a una planning room. Consulta [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla il numero di versioni mantenute. Un albero di lavoro sporco richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un segreto nel vault senza stamparne il valore. `--bytes` accetta valori tra 16 e 1024, predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una coppia di password RPC e valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi dell'host remoto senza modificarli. Selettori opzionali ripetibili: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche al control plane, dalla più recente. Filtra con `--action`, `--resource`, `--actor` e `--before`. Prosegui alla pagina successiva con `--before-id <entry-id>`; non combinare le due opzioni di cursore. `--limit` accetta valori da 1 a 500, predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` simula la rimozione in transazioni annullate tramite rollback
e `--leftovers apply` richiede la rimozione effettiva con commit. Ispeziona il censimento e la
policy del progetto prima di applicare la pulizia.

Le ricevute dei piani di flotta espongono i `backupOperations` di ciascun target. La CLI e la Console
ne mostrano ID, revisioni e risorse prima di applicare il piano. Gli archivi completati
restano disponibili. Un tentativo terminato non richiede annullamento; tentativi attivi modificati o
nuovi richiedono una nuova revisione. Il rollback automatico non ha il permesso
di annullare backup avviati dopo la pianificazione.

## Ripristino della flotta e ingress dell'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare
l'attivazione di un bundle a partire dalla sua ricevuta. Usa la ricevuta prodotta dall'operazione
pertinente; il ripristino non è una nuova release né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host indipendentemente dagli stack
applicativi. Le operazioni guidate da manifest utilizzano `expectedGeneration` per i controlli
compare-and-swap, impedendo a un piano obsoleto di sovrascrivere uno stato di proprietà più recente:

- `omnitron --json infra ingress configure <host.json>` — configurazione iniziale e immutabile del proxy host
- `omnitron --json infra ingress status` — legge le generazioni configurate e osservate, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — controllo di ammissione in sola lettura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging immutabile + `nginx -t` reale (`nativeConfigValidated: true`, restituisce `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — pubblicazione atomica tramite symlink + conferma in loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale)
- `omnitron --json infra ingress remove <manifest.json>` — rimuove un proprietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — esegue il rollback di un proprietario usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — esegue il rollback di un passaggio di consegne iniziale legacy di sequenza 1 prima che si aggiunga un altro tenant
- `omnitron --json infra ingress recover` — riconcilia una pubblicazione interrotta o un journal di takeover

Consulta [Ingress pubblico di proprietà dell'host](./infrastructure.md#host-owned-public-ingress) per gli schemi dei manifest e i prerequisiti del takeover.

Per una finestra di manutenzione controllata, preserva i domini, il TLS e le porte riservate
del proprietario e usa `[{ "path": "/", "deny": 503 }]` per le location di ogni rotta.
Valida e applica prima di modificare i relativi servizi o mount statici. HTTPS restituisce
`503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie
rotte. Conserva la generazione precedente e la owner revision di manutenzione per
`infra ingress restore`. Apri il traffico solo dopo il superamento dei controlli di readiness privati.
Il ripristino dell'ingress modifica il routing, non i processi o i dati dell'applicazione. Lo stato di manutenzione
persiste tra i riavvii del daemon fino a una pubblicazione o un ripristino espliciti.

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

Consulta [Accesso alla Console](./access.md) per l'inserimento della password, la paginazione degli account e le modifiche atomiche dei ruoli. Consulta [Workspace SSH](./terminal.md) per i pin host verificati indipendentemente, la proprietà delle sessioni e la disconnessione con `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la registrazione revisionata sull'host di commissioning offline. Fornisci `--key-file` e `--output` per scrivere la registrazione pubblica firmata. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal daemon in esecuzione |
| `omnitron access users` | Elenco sicuro degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account leggendo la password da un prompt nascosto o da stdin |
| `omnitron access role` | Cambio di ruolo compare-and-swap e revoca delle sessioni |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o dichiara esplicitamente attendibile il fingerprint di un host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di propria proprietà |

## Workspace dei file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit della Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate utilizzano un `--version` osservato. Per una singola directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` sceglie esplicitamente un file archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` sonda la coppia di nodi. Consulta [Workspace dei file](./files.md) per flag, esempi, proprietà, limiti e ripristino.

Il JSON di stop/status dello stack include una `stopOperation` durevole con conferma per singolo nodo.
Una risposta persa non è confermata e la CLI termina con errore finché ogni nodo richiesto non
conferma l'arresto. Consulta [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per tentativi successivi, binding di allocazione esistenti e prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Daemon](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento ai servizi](./services-reference.md) — la superficie RPC a cui punta
  ogni comando CLI
- [Console](./console.md) — l'equivalente GUI
