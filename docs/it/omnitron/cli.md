---
sidebar_position: 3
id: "it/omnitron/cli"
slug: "/it/docs/omnitron/cli"
title: "Riferimento CLI"
description: "Cerca i comandi per attività, verifica cosa autorizza una revisione e trova la guida operatore corrispondente."
locale: "it"
canonicalId: "omnitron/cli"
canonicalSha256: "0751851854fd2d77"
---

# Riferimento CLI {#cli-reference}

`omnitron <command>` è il binario unico. I comandi di gestione utilizzano Netron RPC
tramite `~/.omnitron/daemon.sock`. I comandi locali di build, configurazione e migrazione
vengono eseguiti nel processo della CLI; le migrazioni delle applicazioni possono essere
eseguite senza un daemon attivo.

Usa `omnitron <group> <command> --help` per verificare le opzioni nella tua installazione. Questa pagina segue la [revisione sorgente nell'indice API](../reference/api-index.mdx). Alcuni comandi richiedono un controller più recente rispetto a quello presente in un pacchetto pubblicato.

## Verificare un nodo in esecuzione {#check-a-running-node}

Inizia con controlli in sola lettura. Sostituisci `edge` con un nome dalla lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Cosa vuoi sapere | Dove guardare |
| --- | --- |
| Quale codice ha emesso la richiesta? | La versione della CLI appartiene alla macchina che esegue il comando, anche per una richiesta remota. |
| L'intero nodo è stato aggiornato? | Confronta il pacchetto e il commit Git in ogni riga di backend, owner e guardian. Un handoff del backend può lasciare gli altri ruoli su una build precedente. |
| L'osservazione è recente? | Controlla **Owner RPC**, l'età dell'osservazione e l'epoca dell'owner prima di interpretare lo stato dei processi. |
| Perché un'app in esecuzione non ha un PID? | Un gruppo può avere più processi. Espandi il terminale e leggi le righe indentate dei processi per i rispettivi nomi, stati e PID. Un trattino indica che per quella riga non è stato fornito alcun PID. |
| L'app è pronta a servire richieste? | Usa `omnitron stack status <project> <stack>` per la conferma dello stato di salute e della release. Un processo online potrebbe comunque essere in attesa di una dipendenza. |

I peer più datati possono omettere una versione o i processi figli. Considera `not reported` come evidenza mancante. Per l'automazione, richiedi `omnitron --json remote status edge` e ispeziona i ruoli e le generazioni applicative restituiti.

## Ispezionare uno stack {#inspect-one-stack}

Scegli una domanda e inserisci i nomi da `omnitron stack list`. Questo
generatore formatta esclusivamente comandi in sola lettura. I nomi restano nel tuo browser.
Esegui personalmente il comando risultante sul controller previsto.

<StackInspection hydrate="visible" locale="it" />

Ad esempio, inizia con uno snapshot, poi attendi due osservazioni sane
degli stessi processi. Sostituisci `reports` e `dev` con il tuo progetto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Perché attendere due volte?** Un processo sostitutivo può andare online tra un'osservazione e l'altra.
La CLI verifica la generazione, il PID e il conteggio dei riavvii di ciascun processo, insieme
alle evidenze della release, dell'avvio e dell'infrastruttura. Un cambio di identità
avvia una nuova coppia di osservazioni. Un timeout lascia lo stack invariato.

Se manca un prerequisito, [ispeziona le modifiche pianificate](#stack-management)
prima di decidere un avvio. Per un trasferimento remoto, confronta l'operazione
con il [registro di deployment](#trace-a-deployment). Puoi anche
[verificare lo stesso ambito in Console](./console.md#workspace-and-stack-scope).

## Opzioni globali {#global-options}

| Opzione / Variabile d'ambiente          | Effetto                                                         |
| ----------------------------------------- | --------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON leggibile dalle macchine; sopprime gli spinner e gli stili |
| `--version`                               | Stampa la versione della CLI                                    |
| `--help`                                  | Guida specifica per il comando                                  |

I comandi che supportano `--json` restituiscono un singolo risultato `{ "ok": true, "data": ... }`
su stdout; gli errori usano `{ "ok": false, "error": ... }` su stderr. L'output
macchina è un contratto esplicito dell'azione. I comandi non supportati rifiutano il flag **prima
di caricare o eseguire la propria azione**, con codice di uscita `2`, codice
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; non eseguono
l'operazione per poi segnalare un errore sull'output. Questo vale anche per
`OMNITRON_OUTPUT=json`, i comandi annidati e gli alias.

Un comando dichiarato JSON che termina senza un risultato segnala
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. La relativa operazione potrebbe essere
stata completata: ispeziona lo stato prima di riprovare. I comandi finiti validano il proprio output
e svuotano stdout e stderr prima di uscire, così le esportazioni di log di grandi dimensioni restano integre
quando vengono inviate in pipe a un altro processo. Verifica sia il risultato JSON sia il codice di uscita.

## Indice dei comandi {#command-index}

| Gruppo | Comandi |
| ----- | ------- |
| **Ciclo di vita del daemon** | `up`, `down`, `ping`, `kill` |
| **Installazione e sostituzione del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Aggiornamenti runtime locali** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisione del sistema operativo** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build e release del controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Ammissione delle release** | `stack check-release <project> <stack> <id>` |
| **SDK di sviluppo** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Progetto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo di vita app e watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informazioni e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoraggio** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Scaling** | `scale` |
| **Diagnostica e storage** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schema del database** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [consegna di sistema Linux](./cluster.md#linux-system-delivery), [staging del gateway](./releases.md#prepare-gateway) |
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

## Area di lavoro della topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` acquisisce esplicitamente le dichiarazioni
delle dipendenze di bootstrap in SQLite privato senza avviare le applicazioni. Richiede
privilegi admin, utilizza processi reader separati e limitati e restituisce gli errori per
singola applicazione mantenendo gli ultimi metadati riusciti. Le letture del grafo restano
disponibili ai viewer. Esegui il refresh dopo la ricostruzione delle applicazioni o delle
dipendenze; ispeziona i tempi di origine/acquisizione e gli avvisi di copertura con
`project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` per leggere le
dichiarazioni di una release candidata preparata per uno stack locale di proprietà
indipendente. L'amministratore può acquisirle mentre la release precedente è in
esecuzione. Consulta [preparazione della release locale](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` confronta la policy
`capacity` dichiarata dello stack con le repliche configurate, pronte e pianificate e,
opzionalmente, prepara le aggiunte idonee nella bozza della topologia.

`omnitron topology show <project> <stack>` legge il posizionamento configurato,
desiderato e osservato. `export` scrive JSON portabile; `draft <project> <stack> <file>`
salva una bozza protetta da revisione; `plan` la valida; `apply <project> <stack> <plan-id>`
accetta tale destinazione. L'accettazione non modifica la configurazione eseguibile né
esegue una migrazione. Consulta [revisione della topologia, permessi e limiti](./topology.md).

## Migrazioni del database {#database-migrations}

`omnitron migrate [status|verify|up|down]` utilizza `omnitron.migrations.ts` come
impostazione predefinita. `--config` seleziona una configurazione; `--daemon` seleziona
esplicitamente il database del daemon. `up --dry-run` mostra l'anteprima, `up --to NAME`
seleziona un prefisso e `down --steps N` esegue il rollback di un suffisso. `verify` esce
con codice 2 quando l'integrità è sconosciuta o non corrispondente. I comandi diretti `up`
e `down` richiedono un'installazione standalone. Per una modifica allo schema di un
controller in cluster, usa il flusso di lavoro revisionato per lo schema del backend. Consulta [configurazione e ripristino delle migrazioni](./migrations.md).

## Sostituzione del backend {#backend-replacement}

`backend status --json` indica se il demone in esecuzione supporta l'esecuzione residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` valida una build candidata e il relativo artefatto di rollback. Senza `--check`, sostituisce solo un backend in modalità residente. `backend abort <checkpoint>` annulla la preparazione prima della dismissione; `backend recover <checkpoint>` rifiuta di sostituire forzatamente un backend attivo non correlato; può riconciliare un successore verificato quando la pubblicazione della selezione di avvio è stata interrotta. Passa `--check` (`omnitron --json backend recover <checkpoint> --check`) per un'ispezione in sola lettura di un'attivazione interrotta mentre l'API pubblica del backend non è disponibile; `--check` non concede mai il controllo, non scrive ricevute né avvia un backend. L'esecuzione di un ripristino sottoposto a revisione (`--review <sha256>`) richiede una modalità esplicita: `--certified-source` (senza checkpoint; per un'installazione utente macOS gestita il cui sorgente preparato e ripristinato ha pubblicato un certificato di pronto e poi è terminato con un blocco `unconfirmed`), `--current-state` (senza checkpoint), oppure `--certified-candidate` (che richiede sia un argomento posizionale `<checkpoint>` sia `--check` o `--review <sha256>`). Il passaggio di `--review` con un semplice `<checkpoint>` posizionale senza `--certified-candidate` viene rifiutato, in modo che un'ispezione non possa eseguire accidentalmente il ripristino.

`omnitron backend install <sealed-runtime>` copia una release verificata nello spazio di archiviazione permanente senza attivarla (emettendo `receiverRetentionProtocol: 1` per le installazioni del ricevitore amministrativo e JSON `RuntimeCopyRefused` con `kind: 'runtime-copy-refused'` quando i controlli di riserva pre-copia rifiutano l'operazione prima della copia). `omnitron backend installation [--recovery] --json` riporta la selezione di avvio, l'attivazione non completata e (con `--recovery`) i record di ripristino. `omnitron backend select <sha256>` seleziona una release installata solo mentre il backend e l'execution owner sono arrestati. Le installazioni in esecuzione usano `backend upgrade`; questo conferma la selezione dopo il raggiungimento della disponibilità e preserva il rollback. Il launcher stabile è `$OMNITRON_HOME/runtime/bin/omnitron`.

Il launcher segue la CLI selezionata mantenendo al contempo il bootstrap di gestione separato per il ripristino. Se un aggiornamento precedente ha lasciato il launcher su una release meno recente, esegui `omnitron backend launcher --json` con la CLI corrente. Questo comando verifica il runtime installato selezionato e aggiorna atomicamente il launcher sotto il lock di installazione. Non seleziona un backend diverso né riavvia servizi o applicazioni, e rifiuta un'attivazione non completata. Le chiamate ordinarie di help e versione leggono la selezione privata senza ripetere l'intera ammissione dell'artefatto del backend; gli avvii e le transizioni del backend continuano invece a verificare l'intero runtime sigillato.

Prima di pianificare un riavvio dell'owner, installa il candidato, quindi esegui la relativa CLI sull'istanza.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Il risultato identifica la release corrente, quella proposta e l'ambito della migrazione; passando `--check-return <selected-sha256>` (incompatibile con `--schema-plan`) si verificano sia il runtime di deployment sia quello di ritorno, le migrazioni bidirezionali e le anteprime dell'infrastruttura di avvio a freddo live in un'unica ispezione in sola lettura (`returnCheck`). Il relativo JSON riporta inoltre `directPairRestartProtocol: 1` quando è supportata la sostituzione diretta a freddo A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) per le app gestite dal controller del servizio utente che necessitano di una nuova consegna o di una verifica della ricevuta prima di un cambio dell'owner. È possibile eseguire questo controllo mentre le applicazioni sono online. La selezione ripete i controlli sotto il lock di installazione dopo che il backend e l'owner si sono arrestati. Un worker supervisionato in modo indipendente con il coordinamento del cluster disabilitato confronta il proprio registro completo delle migrazioni SQLite in entrambe le release. I controller, i worker registrati e le installazioni prive di un ruolo gestito comprovato confrontano entrambi i registri. Le migrazioni dei worker modificate richiedono una transizione dei dati separata. Un controllo di selezione a freddo riuscito non stabilisce la compatibilità con l'owner live: per tale decisione usa `backend upgrade --check`.

La revisione a caldo del backend richiede `backendHandoffReviewProtocol: 1` sul controller e sul guardian. `backend upgrade <sealed-dist> --check --json` riporta il controller revisionato, il digest della configurazione e gli esatti tentativi di backup. L'applicazione può annullare solo tali tentativi posseduti tramite le rispettive revisioni del journal. Il candidato valida comunque il checkpoint congelato prima della dismissione; la revisione non pubblica un certificato di ripristino. Esiti sconosciuti e nuovi tentativi di backup bloccano la transizione. Un aggiornamento autonomo esegue una nuova ammissione all'interno di tale comando; un `--check` separato è un'ispezione, non un'approvazione persistente. I piani fleet e local-sync conservano la propria autorità revisionata tra le chiamate.

Per i servizi indipendenti supportati, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra un piano di transizione privato. `omnitron backend guardian apply <plan> [--check]` lo valida oppure lo applica/riprende mantenendo l'execution owner e i processi delle applicazioni. La release del backend esistente viene ripristinata sotto il guardian aggiornato.

`omnitron backend schema prepare <sealed-runtime>` legge il database master e salva un piano per aggiunte compatibili esplicitamente revisionate. `omnitron backend schema apply <plan>` lo applica o lo riprende sotto il lock di migrazione condiviso. Dopo un rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` associa la stessa espansione già applicata a un candidato corretto, verificando i runtime originali e l'esatta cronologia del database. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` richiede esattamente quel piano applicato per un aggiornamento o un rollback tra le sue due release sigillate. I bridge legacy, le definizioni modificate, i database estranei e le transizioni dello schema dei nodi locali vengono rifiutati.

**Da Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` ammette una selezione a freddo dopo un'espansione master già applicata. Verifica la ricevuta privata pubblicata, le release sigillate originali, il database effettivo e la cronologia completa delle migrazioni. Un candidato successivo deve avere esattamente lo stesso albero delle migrazioni master e dei nodi della destinazione del piano. Il comando si limita a ispezionare il database; non applica migrazioni né approva una nuova espansione. La selezione effettiva richiede comunque che il backend e l'owner siano arrestati. `--check` esegue anche l'ordinaria revisione dell'infrastruttura e può opporre un rifiuto finché un'altra operazione rimane irrisolta.

Usa la CLI del candidato per `backend upgrade --check`. Verifica i contratti del ciclo di vita dichiarati dall'owner prima di eseguire il drain o la delega; un owner incompatibile richiede una transizione pianificata dell'owner. `backend status --json` include `execution.ownerCapabilities` quando il backend li riporta.

### Ripristino dopo un crash dell'execution owner {#recover-after-an-execution-owner-crash}

Un'uscita anomala dell'owner può lasciare attivi i processi delle applicazioni. Un nuovo owner non può adottare i relativi handle nativi di processo e l'avvio ordinario rifiuta una ricevuta anomala dello stesso avvio di sistema. Conserva le prove del crash e prepara un drain specifico per il nodo e il rollback prima di arrestare le applicazioni sopravvissute.

Su macOS con launchd, o su Linux con i servizi di sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sigilla un piano di ripristino privato. Fornisci ogni PID registrato prima del crash di applicazioni, worker e discendenti come elenco separato da virgole, inclusi i processi non Node. Il piano vincola i tempi di vita dei processi, l'avvio dell'host, i servizi configurati, il journal del controller e la ricevuta anomala dell'owner. Linux registra anche i cgroup configurati; macOS registra il dominio launchd, la sessione di avvio nativa, i discendenti osservati e i relativi gruppi di processi mantenuti. Il comando scrive solo record privati di piano/sigillo; non apre SQLite, non arresta servizi né invia segnali alle applicazioni. I piani modificati o legacy non sigillati richiedono una nuova preparazione.

Dopo il drain approvato separatamente, `omnitron backend owner-reconcile acknowledge <absolute-plan>` richiede che le vecchie identità dell'owner siano terminate, entrambi i servizi configurati arrestati, i gruppi di appartenenza osservati vuoti, ogni tempo di vita registrato estinto e i socket di esecuzione assenti dal kernel. Osservazioni sconosciute o incomplete, oppure modifiche a configurazione, journal, sessione di avvio o piano rifiutano il ripristino. Solo un socket dell'owner dimostratamente obsoleto può essere rimosso. La ricevuta anomala originale viene archiviata; non viene mai modificata per dichiarare un arresto pulito.

Su macOS, questa prova copre le identità fornite, i discendenti osservati e i gruppi di processi mantenuti. I comuni utenti launchd non dispongono di un contenimento equivalente ai cgroup: un processo già staccato e riassegnato a un altro padre mai registrato in quella coorte non può essere individuato in modo affidabile. Includi i discendenti registrati in modo indipendente e verifica il drain tramite audit; non considerare una ricerca vuota per nome di processo come prova. Le osservazioni native di `ps`, `launchctl`, `sysctl` e `lsof` devono tutte avere successo.

La barriera di avvio di macOS utilizza `kern.bootsessionuuid`, condiviso con l'ispezione del tempo di vita dei processi. Il testo storico di `kern.boottime` può subire derive mentre lo stesso kernel continua a girare; un timestamp modificato non dimostra mai un riavvio. Una ricevuta legacy sporca richiede una riconciliazione esplicita anche quando il suo testo differisce. Un nuovo piano vincola l'UUID corrente preservando la ricevuta originale completa e il relativo hash. I vecchi piani basati sul testo del tempo di avvio devono essere preparati nuovamente. Le ricevute legacy autenticamente pulite restano idonee al normale avvio. Le identità dei log-writer legacy o malformate rimangono non confermate finché il relativo PID è attivo; la diagnostica spiega l'incertezza e il ripristino procede solo dopo aver accertato la terminazione nativa.

Un owner sostitutivo compatibile consuma la conferma una sola volta sotto un lock del kernel prima di avviare le applicazioni. Linux utilizza `flock`; macOS utilizza il proprio `lockf` nativo. Node mantiene il file descriptor bloccato dopo l'uscita dell'helper; la terminazione del processo lo rilascia senza eliminare un file di lock né fidarsi di un PID obsoleto. Un record durevole di consumo impedisce inoltre il replay quando la pubblicazione finale della conferma fallisce. Questi record privati proteggono da race condition accidentali e ripristini interrotti; non costituiscono attestazioni contro un altro processo con lo stesso UID sul filesystem.

Un avvio fallito richiede un nuovo piano e nuove prove native. Un runtime più vecchio privo di questo contratto di ripristino può essere ripristinato solo dopo che un sostituto ha completato un arresto autenticamente pulito. Non promettere un rollback incondizionato a un vecchio binario dopo un altro crash dell'owner. L'adozione automatica dei processi orfani non è implementata.

Vedi [requisiti, prima transizione e ripristino](./backend-handoff.md).

## Aggiornamenti del runtime locale {#local-runtime-updates}

`omnitron runtime` gestisce la verifica degli artefatti nativi. `omnitron runtime update`
gestisce una transizione revisionata della supervisione locale, della Console e degli stack registrati.

| Comando | Risultato |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica i file sigillati, i collegamenti, i bit eseguibili e la compatibilità dell'host senza eseguire il candidato |
| `omnitron runtime update prepare <runtime>` | Installa il candidato verificato e registra l'installazione corrente, le selezioni degli stack, l'infrastruttura e il piano di ripristino |
| `omnitron runtime update apply <digest>` | Ricontrolla e applica una sola volta quell'esatto piano SHA-256 |
| `omnitron runtime update status [digest]` | Legge la ricevuta durevole offline. Specificando un digest verifica anche il candidato installato. |
| `omnitron runtime update reconcile <digest>` | Accetta un candidato attivo pienamente osservato senza arrestare, avviare o rieseguire un'operazione |
| `omnitron runtime update recover <digest>` | Rilascia l'ammissione interrotta prima dello spegnimento, oppure ripristina e ispeziona l'installazione precedente dopo una transizione di processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Visualizza in anteprima o riprende le applicazioni posticipate dopo un aggiornamento del runtime rispetto al digest del piano registrato |
| `omnitron runtime update reserve <directory>` | Prealloca il container Console candidato senza arrestare i servizi in esecuzione |
| `omnitron runtime update discard <directory>` | Rilascia una prenotazione inutilizzata del container Console registrata da questa istanza |

Imposta `OMNITRON_UPDATE_PROGRESS=1` per emettere eventi di avanzamento delimitati da newline su
stderr durante `omnitron --json runtime update`. Per un ambito di sviluppo invariato
in un checkout pulito di Omnitron, `pnpm exec xec update local-auto --status`
ispeziona la ricevuta corrente e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
visualizza in anteprima o applica il commit qualificato successivo tramite `local-sync` (attendendo che
i worktree consumer registrati con modifiche non salvate diventino puliti prima di preparare un avvio
locale fissato e riutilizzando il runtime installato verificato e il piano preparato corrispondente
da un precedente `--dry-run` quando nulla è cambiato). Imposta
`OMNITRON_DEV_BUILD_ENV` per consentire ulteriori variabili d'ambiente del compilatore
nelle build locali riutilizzabili.

Per verificare l'avanzamento durante un aggiornamento locale, esegui `omnitron runtime update status`.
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
ripetere un'operazione incerta. Se il candidato serve già lo stato
revisionato, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
Il ripristino usa `pnpm exec xec update local-sync --review <digest> --rollback`.
La directory della cache deve essere privata per l'utente corrente. Xec riutilizza un runtime
verificato per lo stesso commit e produttore Node nativo; un checkout modificato richiede
una nuova preparazione. Nel checkout di sviluppo, individua inoltre la build
di release locale completata per quell'esatto commit, piattaforma, architettura e versione di Node.
I byte vengono verificati localmente prima dell'uso, senza un'altra build, copia di archivio o
richiesta CI. Un artefatto selezionato non valido non supera la verifica anziché eseguire silenziosamente
il fallback su una build diversa. La preparazione non attiva il runtime.

**Da Omnitron 0.4.13:** la preparazione dell'host conserva la prova su filesystem locale al processo
del proprio target verificato. Il riutilizzo controlla identità, permessi,
proprietà e timestamp di modifica di ogni voce senza rileggere gli stessi contenuti. Un file,
collegamento o manifest modificato invalida tale prova; il ripristino dei vecchi byte non può riattivarla.
Un nuovo processo o una copia distinta verifica in modo indipendente. Un percorso serializzato e un
SHA-256 non autorizzano mai a saltare la verifica.

Il packaging copia insieme fino a quattro pacchetti indipendenti. L'installazione esegue il flush
di fino a 16 file regolari insieme, poi delle directory dopo i rispettivi discendenti. Ciascuna
fase attende il proprio I/O ammesso prima di restituire un errore, e l'installazione
pubblica solo dopo che verifica e durabilità hanno avuto successo. Questi limiti riducono il
lavoro seriale senza modificare l'ammissione di backup, stato attivo o rollback.

Nelle build del repository Omnitron contenenti `1ffcb13c`, `local-stage` restituisce la
ricevuta di installazione non appena il runtime sigillato viene installato. `local-sync`
restituisce il piano preparato per la revisione. Un processo separato recupera la directory
di build temporanea. Mantieni lo stesso valore di `OMNITRON_DEV_CACHE` quando ispezioni la pulizia.

Esegui `pnpm exec xec update local-cleanup --status` per visualizzare ciascun workspace
registrato, il relativo ultimo tentativo di rimozione, eventuali errori e lo stato del worker di pulizia
`automatic` post-accettazione da `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, esposto anche come `cleanup` in
`xec update local-sync --status` e `xec update local-auto --status`;
il ritiro automatico rilascia i riferimenti di ruolo obsoleti in
`runtime/local-updates/` solo lungo una catena ininterrotta di passaggi di consegne accettati dal proprietario), oppure
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
per ispezionare e ritirare i runtime installati non referenziati sotto
`$OMNITRON_HOME/runtime/releases/` (proteggendo le 5 versioni più recenti, gli alberi
toccati di recente e i riferimenti attivi/rollback/Docker, segnalando motivi di
conservazione strutturati sotto `policy` / `reasons` e ritirando i riferimenti Console
sostituiti dopo la verifica). Dopo un'interruzione, esegui
`pnpm exec xec update local-cleanup` per riprendere. I commit locali puliti riutilizzano un
albero `node_modules` congelato verificato sotto `.runtime-build.lock` (funzionando tra
checkout `pnpm exec` indipendenti, aggiornando le versioni patch sulle dipendenze verificate del
workspace senza una reinstallazione completa, segnalando separatamente dalla verifica il tempo trascorso
di installazione e i gruppi di input della cache modificati, riutilizzando i collegamenti sigillati del
workspace per una singola esportazione subpath additiva sotto `verifyDepsBeforeRun=error` rigoroso, fallendo rapidamente prima delle letture del payload su collegamenti mancanti
o hard link esterni, e leggendo i cloni APFS nell'ordine di scrittura dello store su macOS),
e i controlli dello spazio di build rilevano automaticamente i volumi di supporto delle immagini disco macOS
(aumenta la soglia minima di capacità di 1/64, limitata a 1–8 GiB, con
`OMNITRON_DEV_CACHE_RESERVE_MIB`). I sottocomandi Xec di aggiornamento di supporto
includono anche `xec update revalidate`, `xec update reattest`, `xec update deploy`
(con supporto sia per systemd Linux sia per policy user-manager `kind: 'user'`),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(sigilla una preparazione diretta non confermata tramite un operatore verificato indipendente),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(rinnova una sola volta una selezione di avvio con stack preservato sigillata tramite un operatore di rinnovo
indipendente),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(ritira una voce di journal obsoleta `pending: 'prepare'` dopo un'installazione diretta
accettata o una rilocazione storica verificata; mai un apply incerto),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(separa i download degli archivi dai lock dei lettori e riutilizza uno ZIP di
GitHub Actions privato verificato dopo un trasferimento fallito),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(genera una Pipeline di sola lettura che misura lo spazio su disco Linux allocato; `capacity`
emette un report di sola lettura su capacità `df` e inode per `/` e `/home` senza
scansionare gli alberi di file),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(registra un archivio user-manager verificato sotto `$OMNITRON_HOME/user-pair-operators/<review>`
con riutilizzo opzionale dello ZIP locale),
e `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(riprende una preparazione interrotta della release GitHub con download a intervalli delimitati).
Il worker verifica l'identità della
directory e il build lock prima della rimozione. Il runtime installato e la ricevuta
di aggiornamento restano disponibili durante tutta la pulizia.

La preparazione è di sola lettura rispetto al lavoro in esecuzione. Il relativo piano indica gli esatti
tentativi di backup di proprietà locale che l'applicazione dell'aggiornamento può annullare. Ripristini,
esiti sconosciuti e operazioni senza proprietà locale confermata bloccano comunque
l'ammissione; non vengono mai trattati come annullamenti riusciti.

Lo stato di salute dell'applicazione preparata rimane la soglia di accettazione fino alla
verifica finale. Su `apply`, uno stato di salute peggiore viene rifiutato prima dell'ammissione o di modifiche
ai processi; il piano revisionato non viene sostituito con una baseline più debole. Il solo
miglioramento preserva il digest. Altre modifiche, incluse generazione dell'applicazione,
configurazione, ruoli e infrastruttura, richiedono comunque i controlli esistenti.
Le anteprime dell'infrastruttura a freddo convalidano le generazioni gateway conservate nei checkout di progetto
ed etichettano i rifiuti con codici `issue` tipizzati
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), così che un
servizio peer non integro o non verificato venga segnalato distintamente dal gateway
stesso (e `probe-pending` su un'allocazione attiva invariata possa stabilizzarsi entro
la scadenza di osservazione post-avvio).
Questo non rende una rotazione di worker compatibile con un piano precedente. Vedi
[limiti di implementazione e attivazione](./backend-handoff.md#choose-the-update-mechanism).

Lo snapshot privato di riavvio conserva il proprio digest di integrità completo. Il confronto dell'intento di riavvio esclude esclusivamente i timestamp `loadedAt` del progetto, quindi il ricaricamento di definizioni identiche non invalida un piano. Configurazione, ordine di avvio, ambiente, selezioni delle release e identità di proprietario e inventario restano vincolati.

L'accettazione finale osserva ruoli, applicazioni, stato di salute, watch dei sorgenti, definizioni di avvio conservate, Console e container nativi entro un'unica scadenza di 15 minuti. Un'osservazione di avvio o di prontezza esplicitamente in sospeso può risolversi entro tale margine. Un intento modificato o una titolarità estranea comporta un rifiuto immediato. Una lettura persa o un'osservazione scaduta registra `recovery-required` senza dismettere automaticamente un candidato potenzialmente sano. Ispeziona la ricevuta e riconcilia lo stato completo di erogazione, oppure richiedi il ripristino; nessuna delle due operazioni ripete un avvio incerto.

Una CLI compilata con `af43c7e3` segnala il tempo limite scaduto in `details.timeoutMs`. Quando un sottosistema ha fornito un'osservazione in sospeso, `details.lastObservation` ne identifica la fase, il motivo e l'eventuale PID segnalato. Lo stesso motivo compare in `receipt.error` quando si ispeziona l'aggiornamento offline. Un'osservazione `console` può identificare una pubblicazione della Console in sospeso. Un'osservazione `applications` può indicare il nome dell'applicazione in attesa di una nuova generazione di processo.

L'applicazione del digest revisionato registra innanzitutto `draining`. Nelle build che contengono `d52ccdde`, un piano con `consolePublication` alloca il nuovo container nginx mentre la Console corrente e le applicazioni sono in servizio. Il relativo ID nativo, la porta, la configurazione e la build montata devono corrispondere al piano. La ricevuta registra l'inizio e la fine dell'allocazione in `consoleAllocation.target`. Una volta che la vecchia Console rilascia il proprio indirizzo, il controller avvia quello stesso container e ne legge il build stamp tramite HTTP. Una risposta Docker persa viene riconciliata rispetto all'ID registrato.

Su un'istanza macOS che esegue `d52ccdde`, launchd può terminare l'arresto del servizio mentre il container nginx originale detiene ancora il nome e la porta della Console. In tal caso l'aggiornamento segnala `The canonical Console belongs to another allocation` e sospende l'avvio delle applicazioni. Lo stesso errore può bloccare il ripristino su questa build. Ispeziona l'ID originale in `plan.consolePublication.containerId`, la ricevuta di allocazione e la build servita tramite HTTP prima di pianificare un ripristino assistito dall'operatore. Conserva il container esistente e la relativa configurazione finché non sia stata stabilita l'identità in servizio.

Il coordinatore compilato con `d1068168` verifica quale container detiene il nome pubblico dopo l'arresto supervisionato. Rilascia il predecessore revisionato tramite il suo ID Docker completo prima di avviare il controller selezionato. Se Docker perde la risposta, il ripristino osserva quell'ID utilizzando la stessa ricevuta di dismissione. Un container diverso associato al nome pubblico blocca l'operazione. Una nuova verifica di un'allocazione pronta conserva l'istante in cui è diventata pronta per la prima volta.

All'ammissione, il controller mette in pausa i nuovi backup e può annullare i tentativi incompiuti elencati nel piano. Un tentativo già terminato viene osservato senza ripeterlo. Il controller richiede quindi un certificato di ripristino recente e un intento di riavvio invariato prima di arrestare qualsiasi processo. Un nuovo tentativo di backup o una revisione attiva modificata richiede una nuova revisione. Il controller in servizio espone `runtimeRestartAdmissionProtocol: 1` per questo contratto di ammissione.

La pausa sopravvive alla sostituzione del backend: il nuovo controller legge la stessa ricevuta di aggiornamento nativa prima di ripristinare le pianificazioni e ammettere gli effetti dei backup. Le pianificazioni salvate riprendono dopo che `accepted`, `rolled-back` o `aborted` è stato reso persistente, anche se la risposta della CLI è andata persa. Durante la sospensione, un singolo observer con ambito limitato ricontrolla la ricevuta dopo un secondo. Non cancella mai claim di backup sconosciuti né riscrive le pianificazioni dell'operatore. `omnitron backup schedules` segnala la pausa; il suo campo JSON `admission` include il digest/la fase dell'aggiornamento oppure un motivo `unconfirmed` se l'evidenza è mancante o non valida.

Se l'ammissione fallisce prima dell'arresto, l'aggiornamento rilascia la propria pausa e registra `aborted`; le applicazioni continuano senza un riavvio di rollback. Una conferma di rilascio persa lascia `draining` nella ricevuta. Il ripristino di quella fase rilascia soltanto l'ammissione dello stesso piano, senza arrestare né ripristinare le applicazioni. `omnitron backend status` continua a segnalare tutte le attività e i blocchi al ripristino.

Anche il backend di rollback deve supportare l'avvio revisionato dello stack, a meno che ogni stack non disponga già dell'esatta revisione salvata di preservazione dell'infrastruttura. L'installazione di un nuovo candidato non aggiunge questa capacità al runtime precedente. Per un'installazione meno recente, verifica prima una transizione limitata al solo backend con `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Dopo che tale transizione è stata revisionata e attivata, prepara nuovamente `local-sync`. Il passaggio relativo al solo backend preserva il proprietario e le applicazioni; il piano locale successivo ne copre il riavvio e mantiene il backend aggiornato per il rollback del proprietario. Consulta [passaggio di consegne del backend](./backend-handoff.md) per il relativo ambito e contratto di ripristino.

I verificatori programmatici importano `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o `runtimeDigestRecord` da `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` restituisce un controllo `assertUnchanged()` per uno snapshot verificato del filesystem (`RuntimeArtifact`) e accetta un callback opzionale `readDetails` eseguito tra la verifica del digest e il controllo finale di freschezza a passaggio singolo. Uno snapshot modificato invalida la prova; non costituisce un'autorizzazione durevole all'esecuzione o all'attivazione.

## Tracciare una distribuzione {#trace-a-deployment}

Apri **Projects → Deployments** e seleziona lo stack di destinazione. Abbina l'ID della release e il destinatario all'operazione che stai seguendo. Un trasferimento completato conferma soltanto la consegna. Verifica l'avvio e lo stato di salute di ciascuna generazione prima di chiudere la finestra.

| Fase | Comando ed evidenza |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` scrive una definizione di Pipeline per l'emittente scelto e i commit fissati del progetto e del framework. Esamina il file di output prima di salvare. |
| Ispezione | `omnitron pipeline show <id>` legge una definizione salvata, inclusi i valori di ambiente. Mantieni privato l'output. Usa `omnitron pipeline status <runId>` per un'esecuzione. |
| Verifica della copia di ripristino | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia arrestata di PostgreSQL e MinIO sui nodi registrati. |
| Prova di una migrazione | `omnitron stack prepare-rehearsal <project> <stack> <release>` utilizza l'esecuzione di verifica fisica. Poi `omnitron stack rehearse-migrations <project> <stack> <release>` esegue il registro delle app revisionato su quella copia privata. |
| Test di rientro dopo le scritture | `omnitron stack plan-recovery <project> <stack> <release>` produce una definizione vincolata alla release di rientro, al commit della sonda e al nodo QA. Il suo passaggio QA esegue `omnitron pipeline qualify-recovery` con il verificatore e l'input fissati. |
| Verifica dell'ammissione | `omnitron stack check-release <project> <stack> <release>` segnala se la destinazione accetta questa release. Esamina i relativi blocchi prima di arrestare qualsiasi componente. |

### Recuperare una risposta persa {#recover-a-lost-reply}

Ispeziona prima l'esecuzione originale con `omnitron pipeline reconcile <runId>`. La riconciliazione legge le ricevute. Una risposta mancante da sola non può indicare se il destinatario abbia già agito.

- Per una release selezionata, **conferma le generazioni in esecuzione** con `omnitron stack confirm-start <project> <stack>`. Fornisci il `--release`, il digest `--manifest` e il `--node-id` originali. Questo controlla le applicazioni in esecuzione senza avviarne un'altra copia.
- Per un arresto completo, **conferma l'operazione originale** con `omnitron stack confirm-stop <project> <stack>`. Fai corrispondere `--operation`, `--source-node` e `--source-host` all'arresto revisionato.
- Per un aggiornamento locale interrotto, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra in anteprima le applicazioni saltate dopo il fallimento di un prerequisito. Verifica l'elenco proposto prima di fornire `--review`.

### Ispezionare un'installazione interrotta {#inspect-an-interrupted-installation}

Per una fase passiva interrotta, usa `omnitron fleet rollout inspect-stage-fence <node>` con un ispettore qualificato. Il corrispondente comando per l'amministratore Linux è `omnitron service inspect-stage-fence`. Conserva l'osservazione e verifica le evidenze dell'host e del riavvio prima di usare `omnitron fleet rollout recover-stage-fence` o la sua controparte locale `omnitron service recover-stage-fence`.

`omnitron service recover-installation` esamina un programma di installazione terminato in modo anomalo e il relativo lease. Dismetti soltanto il lease revisionato sull'istanza registrata. Il passaggio interno `omnitron fleet retain-bundles` appartiene al flusso di lavoro gestito. Conserva la sua ricevuta insieme all'esecuzione.

## Ciclo di vita del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Avvia il daemon in background. Rileva automaticamente `omnitron.config.ts` nella directory di lavoro corrente o in una qualsiasi directory padre.

| Opzione                      | Effetto                                               |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Percorso esplicito a `omnitron.config.ts`             |
| `-p, --project <name>`       | Nome iniziale del progetto (predefinito: rilevamento automatico dalla CWD) |
| `-f, --foreground`           | Esegue il daemon collegato al terminale o al supervisore |
| `--no-infra`                 | Salta il provisioning dell'infrastruttura Docker      |
| `--no-watch`                 | Disabilita il file watching a livello di daemon       |
| `--master`                   | Primo avvio: configura come master in un cluster      |
| `--slave [host:port]`        | Primo avvio: configura come slave; indirizzo del master opzionale |
| `--webapp` / `--no-webapp`   | Attiva o disattiva l'avvio automatico dell'interfaccia Console |

L'avvio in foreground restituisce il controllo al ciclo di vita del daemon, non all'handler di uscita della CLI. Il processo continua a servire le chiamate RPC dopo l'inizializzazione; Titan ne gestisce l'arresto. Se il daemon è già in esecuzione, un altro comando `up --foreground` segnala tale stato e termina senza avviare un secondo controller.

### `omnitron down` {#omnitron-down}

Arresta il daemon — arresta in modo controllato ogni progetto, stack e container infrastrutturale gestito di proprietà di questa installazione standalone. Emette esclusivamente output testuale (rifiuta `--json` e `OMNITRON_OUTPUT=json` con codice di uscita `2` prima di avviarsi) ed esce con codice diverso da zero se l'arresto fallisce o il daemon non è raggiungibile.

### `omnitron release preflight` {#omnitron-release-preflight}

Ispeziona la disponibilità degli strumenti di build, la capacità configurata dei builder, i job attivi e in coda e il supporto per la pubblicazione sullo store condiviso. Supporta `--json` per i gate di CI o pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Elenca i job di build del controller, limitandoli opzionalmente a un singolo `[project]` registrato. Supporta `--json` per client agent o CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Legge un singolo job di build tramite ID, inclusi i relativi gate, l'avanzamento e l'ultimo errore. Passa `--follow` per osservare le transizioni di fase fino al completamento del job; supporta `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Annulla un job di build in coda o in esecuzione tramite ID senza interferire con gli slot occupati da altri progetti. Supporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Legge la decisione di ammissione del deployment per uno stack locale o remoto usando lo stesso metodo in sola lettura della finestra di dialogo di deployment della Console. Supporta `--json` ed esce con codice diverso da zero in caso di rifiuto.

| Opzione | Effetto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: esamina un riavvio applicativo sullo stesso owner e sui container mantenuti |
| `--add-application <name>` | Con `--infrastructure preserve`, esamina l'aggiunta di una singola applicazione indipendente (senza dipendenze di avvio né migrazioni) su un destinatario che supporta `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Con `--infrastructure preserve`, esamina il rientro da un'espansione a singola applicazione (passa la revisione risultante a `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Riverifica un'esatta sorgente sostitutiva preparata |
| `--recovery-release <id>` | Esamina una release di rientro qualificata per le scritture sullo schema migrato |
| `--recovery-run <uuid>` | ID nativo dell'esecuzione di qualificazione per la release di ripristino |
| `--recovery-probe <commit>` | Commit Git completo del probe applicativo di ripristino qualificato |
| `--first-write` | Ispeziona le applicazioni supervisionate e l'ammissione alla prima scrittura per una migrazione additiva |
| `--verify-run <uuid>` | Rilegge una copia fisica chiusa nativa durante l'ispezione di prima scrittura |

### `omnitron ping` {#omnitron-ping}

Verifica se il daemon risponde sul proprio socket. Il codice di uscita `0` indica che è raggiungibile; un valore diverso da zero indica che il daemon è fermo o non raggiungibile. Emette esclusivamente output testuale (rifiuta `--json` e `OMNITRON_OUTPUT=json` con codice di uscita `2`; usa `omnitron --json status` o `omnitron --json health` per verifiche di liveness strutturate).

### `omnitron kill` {#omnitron-kill}

Termina forzatamente il processo daemon locale quando `omnitron down` non risponde. Non esegue il draining controllato delle applicazioni; ispeziona successivamente i processi in esecuzione e le ricevute dell'owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra i processi della piattaforma presso il sistema operativo. In modalità resident, l'owner mantiene attive le applicazioni mentre il guardian indipendente supervisiona il backend. In modalità coupled, il daemon gestisce direttamente anche i processi applicativi, quindi un suo guasto può interromperli. La supervisione del sistema operativo e la supervisione delle applicazioni hanno responsabilità separate.

| Comando | Effetto |
| ------- | ------- |
| `omnitron service install` | Registra la supervisione del sistema operativo; la modalità resident richiede che backend e owner siano arrestati |
| `omnitron service install --prepare` | Prepara le definizioni indipendenti dei servizi owner/backend senza arrestare i processi |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versione installata dell'owner separatamente dal guardian/backend selezionato |
| `omnitron service initialize-system-slave [review] [--check]` | Verifica (`--check`) o inizializza soltanto la policy dello slave resident (`config.json` con `executionHost.enabled: true`) di un'installazione Linux vuota quando entrambi i manager systemd di sistema e utente segnalano entrambi i ruoli assenti |
| `omnitron service publish-initial-system-plan [review] [--check]` | Verifica (`--check`) o pubblica il primo record privato di supervisione resident (`supervision.json` ed `execution/`) su un'installazione Linux vuota dopo `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Comando per operatore root (in un ambiente pulito privo di `OMNITRON_HOME`, `NODE_OPTIONS` o `NODE_PATH`) per esaminare, installare o osservare la prima coppia di unit `/etc/systemd/system` arrestate; esce con `1` su `partial` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | L'account di servizio Linux dedicato pubblica il proprio record di supervisione verificato e mantiene il predecessore. |
| `omnitron service system-pair <action>` | L'amministratore dell'host esamina, installa o avvia la coppia systemd dedicata. L'installazione e l'avvio richiedono la revisione esatta. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Legge entrambe le anteprime di runtime mantenute sotto l'identità di servizio Linux dedicata. |
| `omnitron service system-transition <operation>` | Supervisiona una transizione revisionata della coppia systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` accetta lo SHA-256 di un precedente `prepared.json` quando si sostituisce un operatore diretto incompatibile rifiutato e `--retention <hex>` guida `retire` per rimuovere un runtime sostituito dopo un aggiornamento a freddo confermato (il comando nascosto `omnitron service system-seal` sigilla una preparazione diretta non confermata; il comando nascosto `omnitron service system-revalidate` rinnova o osserva una sola volta una selezione di avvio sigillata per stack preservato). |
| `omnitron service receiver-completion --request <base64url>` | Completa un'installazione receiver passiva non risolta dalla sua sorgente verificata mantenuta tramite un ispettore indipendente senza ripetere il caricamento. |
| `omnitron service receiver-retention --request <base64url>` | Rimuove esclusivamente i duplicati verificati `source/` e `runtime.tgz` provenienti da una fase precedente di receiver passivo dopo una normale installazione successiva. |
| `omnitron service user-enrollment --request <input>` | Ispezione in sola lettura dell'enrollment dello user-manager Linux (`--json` obbligatorio; non emette alcuna sfida di lease né mutazione). |
| `omnitron service user-operator <operation> --review <digest>` | Riceve o ispeziona un operatore user-manager Linux qualificato e inattivo (`inbox`, `place`, `inspect`) sotto il lease Fleet attivo. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara una proposta user-manager Linux sotto il lease Fleet attivo senza emettere alcuna mutazione. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Associa un operatore verificato e un piano utente Fleet sull'host registrato (oppure ispeziona l'approvazione mantenuta). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Esegue una volta (`execute`) oppure osserva (`observe`) l'esatto comando user-manager approvato sotto il lease Fleet attivo (il comando nascosto `omnitron service user-pair-maintenance --selector <hex>` gestisce i blocchi gateway revisionati; il comando nascosto `omnitron service user-pair-retention --request <hex>` rimuove un runtime user-scope Linux sostituito dopo un aggiornamento a freddo confermato). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Ispeziona o ripristina un fence di staging passivo legacy durante una transizione di consegna di sistema Linux |
| `omnitron service recover-installation` | Ispeziona o ripristina un'installazione di servizio del sistema operativo interrotta |
| `omnitron service uninstall` | Arresta il daemon supervisionato e rimuove il servizio |
| `omnitron service status` | Indica se il sistema operativo sta supervisionando il servizio e cosa segnala |

La preparazione assegna per impostazione predefinita entrambi i ruoli al runtime sigillato selezionato. `--owner-runtime` seleziona un altro owner già installato e verificato tramite il suo SHA-256 completo. Il relativo eseguibile nativo e le capacità dichiarate devono soddisfare il backend selezionato. Esegui l'installazione con lo stesso hash dell'owner, lo stesso hash del backend selezionato e lo stesso scope di servizio dopo l'arresto esaminato. Ripeti `service install --prepare` a servizi fermi per esaminare diversi ruoli installati. Il piano salvato deve continuare ad appartenere alla stessa istanza, directory di esecuzione, scope e servizi nativi; il suo ambiente privato validato viene preservato esattamente, inclusi i segreti assenti dalla shell corrente. Record salvati non validi rifiutano la preparazione. L'installazione mantiene la corrispondenza rigorosa dei ruoli sotto il lock delle operazioni di runtime e richiede processi arrestati e servizi nativi quiescenti; la sola assenza di un PID non è sufficiente. Non arresta i servizi, non sceglie un fallback né aggiorna automaticamente le capacità di un vecchio owner. Gli aggiornamenti del solo backend usano `backend upgrade` e mantengono l'owner corrente.

| Piattaforma | Scope (`--scope user\|system`) | Cosa viene scritto |
| ----------- | ------------------------------ | ------------------ |
| macOS | `user` (predefinito per il master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` in modalità resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |
| Linux | `system` (predefinito per lo slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` in modalità resident) |

**I riavvii avvengono solo in caso di crash**, quindi `up` e `down` mantengono il loro significato originario. Un `omnitron down` controllato esce con 0 e rimane fermo; un crash o un `SIGKILL` termina in modo anomalo e viene riavviato (`KeepAlive={SuccessfulExit:false}` su launchd, `Restart=on-failure` su systemd). L'installazione del servizio non ti priva del comando `down`.

In modalità coupled, il supervisore esegue lo stesso `daemon-entry.js` di cui `omnitron up` esegue il fork — un unico percorso di codice del daemon con due launcher — e tale entry point mantiene un controllo PID a singola istanza, quindi i due non possono mai mettersi entrambi in ascolto.

## SDK di sviluppo {#development-sdk}

A partire da Omnitron 0.4.9, l'avvio o il riavvio di un'applicazione sorgente aggiorna i suoi contesti esbuild esistenti prima del lancio. Un'installazione di pacchetti riparata viene risolta nuovamente anche quando i file sorgente dell'applicazione non sono cambiati. La CLI e l'RPC segnalano il successo solo per le applicazioni confermate online; ispeziona un avvio fallito o in corso prima di riprovare.

| Comando | Risultato |
| --- | --- |
| `omnitron sdk init` | Prepara l'hook pnpm dello spazio di lavoro consumer e il lockfile di distribuzione |
| `omnitron sdk dev [checkout]` | Seleziona un SDK locale e lo monitora; `--stack <name>` abilita l'aggiornamento delle applicazioni locali monitorate; `--reuse-only <digest>` riutilizza una build verificata senza ricostruire |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila l'SDK, avvia una working tree locale arrestata sull'infrastruttura revisionata e continua il monitoraggio. Aggiungi `--no-watch` per una singola esecuzione. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica gli import e mostra il sorgente attivo. Per uno stack, confronta gli output del suo SDK e le generazioni correnti dell'owner con le ricevute di aggiornamento registrate. `--explain` esegue una diagnostica offline dei metadati del registro locale, della revisione/albero del checkout, del lockfile/input, delle versioni SDK risolte e di `previous.identity` (`device-changed-without-uuid`; le nuove ricevute macOS associano UUID del volume APFS + inode) senza contattare l'owner (`admission: "not-checked"`). Supporta `--json` globale. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Conferma un nuovo avvio `preserve` (o una modifica limitata ai file dichiarati in `staticCheckoutFiles`) su un SDK di registro accettato e invariato senza toccare altri stack. Accetta ID di commit consumer completi in minuscolo SHA-1 (40 caratteri esadecimali) o SHA-256 (64 caratteri esadecimali) corrispondenti al formato degli oggetti del repository. |
| `omnitron sdk prepare [checkout] --check` | Verifica se la selezione di sviluppo successiva richiede uno snapshot di ripristino. Ometti `--check` per conservarlo mentre i consumer stanno servendo traffico. |
| `omnitron sdk reconcile --stack <name> --check` | Ispeziona un avvio SDK registrato rispetto all'owner. Ometti `--check` per confermare un avvio riconosciuto. |
| `omnitron sdk adopt --stack <name> --check` | Con i consumer arrestati, esamina i file correnti. `--review <digest>` accetta lo stato revisionato e mantiene nella cronologia il precedente tentativo incerto. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Ripristina o prepara una transizione SDK da registro congelata e revisionata con artefatti di rollback espliciti (verifica gli ID oggetto consumer completi SHA-1/SHA-256; alla prima transizione senza alcuna ricevuta SDK precedente, può conservare un'esatta patch committata di `@omnitron-dev/prism` per il rollback sotto `plan.before.rollbackPatch`; imposta `OMNITRON_SDK_INSPECTION_PNPM` su un binario pnpm assoluto quando ispezioni un progetto locale peer che fissa una versione diversa di pnpm) |
| `omnitron sdk vendored` | Ripristina gli archivi SDK committati e verifica l'integrità del loro lockfile, i file installati e i pacchetti transitivi |
| `omnitron sdk recover [--stack <name>]` | Ripristina i byte dell'SDK conservati e i binding delle dipendenze senza ricostruire né installare |

Ogni comando accetta `--project-dir <path>`. La selezione dello sviluppatore è locale alla macchina.
Il watcher viene eseguito in primo piano da `sdk dev`; salvare la selezione non
crea un watcher in background. Mantieni il comando in esecuzione oppure riprendilo dopo l'uscita.

`recover` richiede una transizione conservata con proprietà dei file verificata e applicazioni
sorgente arrestate. Con `--stack`, verifica anche lo stack locale indicato. Rifiuta
di sovrascrivere modifiche non correlate o output la cui proprietà non sia stata registrata
prima di una build o di un'installazione interrotta. Il ripristino recupera byte e binding;
non riavvia le applicazioni né ne certifica la disponibilità. Ispeziona `sdk status`
e lo stato revisionato dello stack prima di riprendere il lavoro.

A partire da Omnitron 0.4.9, `sdk status` verifica anche gli input di build
Turbo correnti, il producer Node nativo e i digest di output. Segnala una build aggiornata solo
quando corrispondono al checkpoint di build salvato. Sorgenti o dipendenze modificati, una
build incompleta o un checkpoint precedente richiedono `sdk dev` per ricostruire; l'ispezione
non installa, compila o riavvia mai le applicazioni.

Per uno stack che esegue un'installazione SDK da registro confermata, `sdk status --stack`
verifica anche le nuove generazioni dell'applicazione prodotte da una catena di aggiornamenti
runtime `local-sync` accettati (utilizzando la baseline di sola lettura `registrySdk`
allegata da `runtime update prepare` quando un `registeredPath` collegato si risolve nella
sua `root` fisica e le generazioni in servizio, l'ID owner, l'ID di arresto conservato e
l'inventario corrispondono tra prepare, admit, restore e accept). `registrySdk` costituisce
un'evidenza di baseline solo per `sdk status --stack`: non modifica mai le ricevute di
installazione né autorizza la selezione, il ripristino, la riconciliazione o la migrazione
dell'SDK, e non può essere emessa da un piano annullato, un rollback, un semplice stop/start,
`preservationRenewal` o un checkout modificato. Durante la conservazione dell'SDK, le righe di
avanzamento riportano i file regolari completati, i collegamenti simbolici e i MiB logici al massimo
una volta ogni 2 secondi (e una volta in fase di `verify`).

Il monitoraggio dell'SDK utilizza Xec Loader per l'osservazione del filesystem. A partire da Omnitron 0.4.9, le directory e i file condivisi monitorati seguono il grafo dei task Turbo; gli input Turbo determinano se una modifica richiede una build. Dichiara gli input di build in Turbo, inclusi i generatori e la configurazione condivisa. Radici di monitoraggio non supportate o illimitate producono un errore esplicito. I salvataggi atomici vengono rilevati, le modifiche vengono accorpate e le modifiche apportate durante una build vengono elaborate successivamente. L'output generato e le dipendenze installate non attivano un ciclo di ricostruzione. L'annullamento chiude i watcher e attende la conclusione della build attiva.
Vedi [sviluppo SDK locale e distribuzioni da registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestione dei progetti {#project-management}

Un *progetto* è un singolo repository con molti stack denominati. Registra il repository
una sola volta; le configurazioni nelle sottodirectory contribuiscono stack a tale owner. Vedi
[progetti e stack](./projects.md) per la composizione e il consolidamento sicuro.

| Comando | Effetto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repository una sola volta |
| `omnitron project configuration list <project>` | Elenca le sorgenti di configurazione possedute |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa ogni stack sorgente; il flag opzionale `--registration` preserva un namespace precedente |
| `omnitron project configuration detach <project> <name>` | Ripristina una sorgente importata come registrazione autonoma senza riavviare le applicazioni |
| `omnitron project topology` (progetto opzionale, `--stack <name>`) | Dipendenze configurate e avvisi di copertura; supporta `--json` globale |
| `omnitron project list` (alias `proj list`) | Elenca i progetti registrati |
| `omnitron project remove <name>` | Annulla la registrazione (non elimina i file) |
| `omnitron project scan` | Analizza i bootstrap delle app e segnala i relativi requisiti infrastrutturali |

Alias: `omnitron proj` funziona esattamente come `omnitron project`.

## Gestione degli stack {#stack-management}

Uno *stack* è un ambiente con nome all'interno di un progetto (valori
tipici: `dev`, `staging`, `prod`). Gli stack delimitano i deployment e
l'infrastruttura a un sottoinsieme delle applicazioni del progetto.

| Comando | Effetto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Tutti gli stack di tutti i progetti (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuovo stack (`-t, --type local\|remote\|cluster`, predefinito `local`; `-a, --apps` nomi separati da virgola o `all`, predefinito `all`) |
| `omnitron stack delete <project> <stack>` | Elimina uno stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stato per singola applicazione all'interno dello stack (e attesa opzionale per la conferma del deployment remoto) |
| `omnitron stack progress <project> [stack]` | Ultima osservazione del trasferimento remoto per stack, nodo e applicazione, inclusi il relativo ID operazione e l'eventuale ID release |
| `omnitron stack diagnose <project> <stack>` | Verifiche preliminari in sola lettura e modifiche pianificate prima dell'avvio |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Anteprima o conferma dell'amministratore delle [osservazioni dei container preservati](#revalidate-local) (`--checkout-restart` funge da ponte per un backend locale precedente antecedente al ripristino al riavvio del gateway di checkout). Lascia le applicazioni arrestate o in esecuzione così come trovate. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Anteprima o conferma dell'amministratore di un [ricaricamento Lua del gateway locale](#reload-local-gateway) su uno stack locale in esecuzione da working tree con container preservati (`--revalidate` verifica dopo un riavvio di Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Esamina una modifica al gateway locale dopo un avvio a freddo senza avviare le applicazioni.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Recupera una release mancante dallo store configurato, verifica l'ammissione del target e predispone gli archivi su uno stack locale o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Avvia lo stack. Una release esplicita diventa la selezione locale durevole. Gli avvii successivi la riutilizzano. Con `--infrastructure preserve`, `--add-application` / `--return-expansion` applicano o annullano un'espansione di una singola applicazione. |
| `omnitron stack start <project> <stack> --working-tree` | Avvia uno stack locale arrestato dal relativo codice sorgente registrato e ne cancella la selezione della release. Gli stack solo-release rifiutano questa opzione. |
| `omnitron stack resume <project> <stack>` | Riprende la release mantenuta sui nodi in un arresto confermato del cluster. I risultati parziali e non confermati terminano con codice diverso da zero. Ispeziona ciascun nodo nell'output `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Ispeziona ogni target con `--dry-run`. Il comportamento predefinito arresta le applicazioni e i container, mantenendo i volumi. Aggiungi `--keep-infrastructure` per arrestare le applicazioni preservando i container e la proprietà. Usa la stessa modalità e lo stesso digest per l'esecuzione. |
| `omnitron stack runtime <project> <stack>` | Mostra i dettagli di runtime (container, porte) |

Un arresto di manutenzione limitato alle sole applicazioni disabilita anche la ripresa
automatica delle applicazioni e preserva la release selezionata. Un riavvio del backend o
dell'owner non la riavvia; utilizza un comando `stack start` esplicito. Entrambe le modalità
di arresto condividono gli stessi permessi, la stessa revisione, la stessa barriera di esecuzione
e le stesse ricevute per nodo. Un nodo remoto legacy che non è in grado di confermare il
mantenimento blocca la preparazione invece di ricevere un fallback distruttivo.
Vedi [arresti confermati dello stack](./projects.md#confirmed-stack-stops).

### Dopo un riavvio locale di Docker {#revalidate-local}

Se gli stessi container sono tornati integri ma la loro generazione osservata è
cambiata, un amministratore può esaminare le evidenze sul backend in esecuzione.
Ciò richiede uno stack locale registrato che possieda la propria infrastruttura,
un'allocazione mantenuta e un'approvazione di avvio con preservazione esistente.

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
nuovamente i container. Un container sostituito o una modifica a owner, configurazione
o binding di ingress blocca la conferma. Nessuno dei due passaggi avvia le applicazioni,
esegue il provisioning dei container, seleziona una release o esegue migrazioni.

### Ricaricare un modulo Lua del gateway locale {#reload-local-gateway}

Su uno stack locale da working tree in esecuzione, di proprietà indipendente e con un
container gateway preservato, un amministratore può esaminare e ricaricare un singolo
file `lua/*.lua` esistente (modalità `0644`) modificato tra due distinti commit Git di
40 caratteri senza arrestare le applicazioni né sostituire il container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

L'anteprima legge entrambi i commit dagli oggetti Git locali, verifica che HEAD, l'indice
Git e i file montati live corrispondano a `--to`, convalida i quattro mount in sola lettura
del gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
e restituisce `operation: "reload"` (oppure `"adopt"` quando un ricaricamento precedentemente
confermato è solo in attesa della riconciliazione del monitor) insieme a un `digest` SHA-256
di 64 caratteri. Conferma con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Il ricaricamento testa la configurazione di OpenResty, registra una ricevuta privata di intento in
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, invia un segnale `HUP`,
attende i worker sostitutivi sotto lo stesso master e rinnova l'approvazione di avvio
salvata solo quando `launch` è `renew`. Se la conferma di ricezione RPC viene persa
durante la conferma, la CLI termina con codice diverso da zero e `outcome: "unknown"` e non
ritenta automaticamente; ispeziona nuovamente lo stack e l'anteprima prima di intraprendere un'altra azione.

Per uno stack locale disabilitato, usa `--retained-stop <uuid>` con l'arresto `--keep-infrastructure` corrente completato (un arresto a freddo del gateway in cui nessun monitor attivo dell'infrastruttura è in esecuzione imposta `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` e richiede una conferma indipendente dell'inventario più un `--review <digest>` esplicito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` si escludono a vicenda e `--retained-stop` deve essere un UUID v4 in minuscolo. Verifica ogni ID container mantenuto, ora di avvio e hash Lua. Mantieni gli stessi commit e lo stesso UUID di arresto quando aggiungi `--review <digest>`. L'anteprima e la conferma riportano `savedStart: null` e `launch: "separate-review-required"`. Le applicazioni rimangono arrestate. La ricevuta del gateway non autorizza un SDK, un backup o una migrazione del database.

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

L'avvio con preservazione riverifica l'ammissione della release e le evidenze dell'infrastruttura nativa.
Salta provisioning, setup, migrazioni, caricamenti statici e provisioning dell'ambiente;
una mancata corrispondenza rifiuta l'avvio. Una modifica al runtime o al percorso di installazione
può invalidare il digest precedente, richiedendo una nuova revisione.

`stack stop --keep-infrastructure` seleziona in modo durevole la policy di preservazione. Un avvio
semplice o un avvio automatico non può sostituirla silenziosamente con la riconciliazione. L'opzione esplicita
`--infrastructure reconcile` è un'operazione di provisioning, setup e migrazione esaminata
separatamente. Vedi [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership)
per il confine delle responsabilità.

Prima di un primo avvio o dopo la modifica di un ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Lo stesso report compare sotto **Stacks → Diagnose** nella Console. Il JSON include
`checkedAt`, `durationMs`, `status`, `checks` strutturati e la copertura esplicita `deferred`.
Il codice di uscita `0` indica che le verifiche preliminari sono state superate, eventualmente con
creazioni/download pianificati; `1` indica che sono stati rilevati elementi bloccanti; `2` indica che le
evidenze sono incomplete o la richiesta è fallita. Una verifica preliminare riuscita non certifica
le migrazioni del database né l'avvio delle applicazioni. Non viene eseguito alcun provisioning né alcuna migrazione.

Le verifiche locali su Docker includono la proprietà dei container dichiarati, le modifiche alle specifiche,
lo stato di salute, la disponibilità di immagini e volumi con nome, i bind mount e i conflitti delle porte dell'host.
Le verifiche sull'host di destinazione remoto rimangono esplicitamente incomplete; `infra inspect` e
`node check` forniscono evidenze complementari. La configurazione del progetto è la configurazione
caricata dal demone; ricaricala dopo aver modificato i file di configurazione del progetto.

### Spostamento di uno stack arrestato su un nodo esaminato {#move-a-stopped-stack}

| Comando | Cosa stabilisce |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Acquisisce le dichiarazioni di deployment portabili sulla macchina di build qualificata. |
| `omnitron stack review-host-bindings <project> <stack>` | Legge la configurazione pubblica dell'host e i digest delle unit per la release e il destinatario. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Attesta una configurazione privata installata e autorizza un'installazione passiva di breve durata sul destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Installa le configurazioni dell'host esaminate utilizzando il ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica i subaddress Monero mainnet emessi rispetto a un wallet utilizzando fingerprint con salt letti dallo standard input. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Esamina la release e il destinatario di uno stack arrestato. Passando il digest restituito a `--review` si registra tale posizionamento (per confermare gli avvii usa `stack confirm-start --journal-run <ids...>`). |

Una decisione di posizionamento identifica la destinazione. Verifica lo stato di salute del runtime e i dati dell'applicazione dopo l'avvio. [Ciclo di vita della release](./releases.md)

## Ciclo di vita delle applicazioni {#app-lifecycle}

`omnitron watch` controlla l'osservazione dei sorgenti per una singola applicazione. Usa `omnitron watch status <app>` per ispezionarne la registrazione (stampando `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` per sospenderla mentre il processo è in esecuzione e `omnitron watch resume <app> <receipt>` per ripristinare tale registrazione per le modifiche future.

Questi comandi accettano un argomento `[app]`. Senza specificare alcuna applicazione,
operano su **tutte** le applicazioni gestite.

`start`, `stop` e `restart` emettono solo output testuale e rifiutano `--json` e
`OMNITRON_OUTPUT=json` prima di avviare un'azione. Usa `omnitron list --json`
per un'osservazione strutturata dello stato risultante dell'applicazione.

| Comando | Effetto |
| ------- | ------- |
| `omnitron start [app]` | Avvia un'applicazione specificata per nome tramite il daemon in esecuzione. Un avvio esteso all'intera flotta può anche avviare un daemon fermo. |
| `omnitron stop [app] [-f]` | Arresta le applicazioni selezionate. Passa `--force` per richiedere un arresto forzato. |
| `omnitron restart [app]` | Arresto + avvio |
| `omnitron reload [app]` | Ricarica sequenzialmente i processi figli supervisionati per un'applicazione bootstrap specificata per nome, fermandosi al primo errore di un figlio, cambio di identità o timeout di integrità di 30 secondi. Le applicazioni classiche vengono riavviate. Il comando massivo attuale invoca un riavvio completo. |

Usa il nome completo di un'applicazione come `omnitron start project/test/api` o `omnitron stop project/test/api` per limitare la richiesta a un singolo gruppo di processi. Un'applicazione esistente utilizza la propria definizione di avvio registrata, anche dopo un ricaricamento del progetto. Un nome breve condiviso da due stack richiede all'operatore di selezionare il nome completo. Quando manca un handle registrato, start e restart accettano una dichiarazione dal progetto e dallo stack corrispondenti. Se un avvio per nome non riesce a raggiungere il daemon, termina con un errore. L'avvio del daemon con `omnitron up` può anche avviare i relativi stack configurati. Usa `omnitron stop all` per indirizzare ogni applicazione gestita. Queste operazioni richiedono un daemon reattivo. Conferma sempre lo stato osservato dell'applicazione con `omnitron list --json` dopo un messaggio di daemon non disponibile o una connessione interrotta, invece di riprovare alla cieca. Usa `omnitron down` per un arresto esplicito del daemon.

Un `stop` specificato per nome controlla il gruppo di processi corrente; **non** rende persistente l'esclusione di un'applicazione in uno stack abilitato. Un successivo avvio dello stack o un ripristino all'avvio del sistema può avviare nuovamente tale applicazione. Non utilizzare una ricevuta di arresto riuscito come promessa che una porta o un'identità del carico di lavoro resti disponibile per una sostituzione.
`stack stop` registra l'intenzione durevole per l'**intero stack**; non è un sostituto per l'esclusione di una singola applicazione mentre le applicazioni sorelle rimangono attive. Il [contratto del proprietario con ambito](./backend-handoff.md#owner-compatibility) fornisce la recinzione di basso livello, ma il ciclo di vita pubblico per singola applicazione non espone ancora tale garanzia.

## Informazioni {#information}

| Comando | Effetto |
| ------- | ------- |
| `omnitron list` (alias `ls`) | Una riga per applicazione, poi una per ogni processo della topologia |
| `omnitron status` | Panoramica dell'intero daemon (app, uptime, leader, infrastruttura) |
| `omnitron config [--json]` | Stampa la configurazione risolta dell'ecosistema |
| `omnitron init [--force]` | Scrive uno starter nella directory corrente. La sovrascrittura di una configurazione esistente richiede conferma o `--force` esplicito. |
| `omnitron init --existing --check` | Mostra un'anteprima delle dichiarazioni di framework e della configurazione per un pacchetto o workspace esistente. |
| `omnitron init --existing` | Scrive una configurazione vuota di applicazione e stack per la registrazione. |

Annullare il prompt di sovrascrittura con Ctrl+C preserva la configurazione esistente ed esce con stato `130`. La sostituzione non interattiva richiede `--force`. A partire da Omnitron 0.4.15, `--automation`, `--database` e `--service` selezionano capacità indipendenti per un nuovo [progetto starter](./projects.md#choose-a-project). Per i workspace esistenti, segui la [procedura guidata di registrazione](./projects.md#bring-an-existing-project).

**Leggere le righe figlie di `omnitron list`.** Ogni riga indentata rappresenta
una voce della topologia dei processi dell'app, e due delle sue colonne comunicano
qualcosa che un singolo numero non può esprimere.

Una voce di tipo pool — che dichiara `instances > 1` — esegue diversi
processi e la riga stampa uno dei loro PID, quindi stampa anche il
conteggio attivo dei worker: `transform (worker) ×2`. Quando tale conteggio
ha deviato rispetto a quanto dichiarato dalla topologia, viene mostrato come `×1/2` in
giallo; `doctor` segnala la stessa deviazione come risultato dell'analisi.

`RST` mostra `-`, non `0`, quando nulla conteggia i riavvii di quella riga.
Il supervisore mantiene un conteggio dei riavvii per ciascun figlio, e un pool non è un
figlio del supervisore, quindi per una riga di pool la risposta corretta è che non viene
tracciato. `0` farebbe sembrare identici "mai riavviato" e "non conteggiato".

`UPTIME` è il tempo di attività del processo il cui PID è stampato nella riga —
non quello dell'app. Un figlio riavviato un'ora fa sotto un'app attiva
da una settimana mostra un'ora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Il comando utilizza gli stessi collector con limiti di risorse di **System** nella Console. Un nodo specificato per nome viene interrogato attraverso la mesh autenticata. Il JSON include il target, la tempistica di raccolta, la completezza e lo snapshot completo. Ispeziona `snapshot.unanswered` per i fallimenti per singolo collector. Il codice di uscita 1 indica una lettura non disponibile, obsoleta o parziale, oppure un orologio host troppo avanti. Il JSON contiene comunque ogni misurazione riuscita.

Anche l'avvio di uno stack espone il proprio esito in JSON. `outcome: "confirmed"` richiede uno stack in esecuzione, ogni applicazione segnalata online e nessuna infrastruttura o nodo mancante. Una risposta parziale include le risorse interessate e imposta il codice di uscita 1. Un timeout del trasporto lascia il risultato non confermato. Ispeziona lo stack e la cronologia dei deployment prima di ripetere la richiesta.

## Monitoraggio {#monitoring}

La modalità residente utilizza servizi indipendenti di owner e backend guardian. Consulta [sostituzione del backend](./backend-handoff.md#independent-os-supervision) per la preparazione, il ripristino da crash, l'ambito di sistema e i confini in caso di guasto dell'owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Mostra la coda dei log. Ometti `[app]` per leggere il log del daemon stesso.

| Opzione | Effetto |
| ------- | ------- |
| `-f, --follow` | Trasmette in streaming le nuove voci |
| `-n, --lines <N>` | Mostra le ultime N voci (predefinito `50`) |
| `-l, --level <lvl>` | Una severità minima tra `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un livello definito dall'applicazione per una corrispondenza esatta. |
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

`--node` risolve un nome di nodo o un prefisso ID univoco tramite il registro e utilizza
lo stesso contratto `OmnitronLogs.streamLogs` della Console. `--node` e `--file`
sono mutuamente esclusivi. Ometti `--node` per la macchina locale. L'output JSON registra
la sorgente e il nodo; un risultato vuoto non dimostra che non sia avvenuta alcuna richiesta.

### `omnitron monit` {#omnitron-monit}

Dashboard interattiva da terminale che mostra in tempo reale stato per processo, CPU, memoria RSS
e conteggi dei riavvii. Premi `q` per uscire; rifiuta `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Report composito sullo stato di salute del daemon e delle applicazioni dagli indicatori di `titan-health`.
Ometti `[app]` per il riepilogo completo del daemon; supporta `--json` ed esce con codice diverso da zero
quando lo stato complessivo è degradato o non integro.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Istantanea di CPU corrente, memoria, latenza, contatori RPC e conferma dello storage
delle metriche (`storage.status`). Supporta `--json`.

| Opzione | Effetto |
| --- | --- |
| `--local-postgres-waits` | Ispeziona attese aggregate, contatori delle tabelle, `databaseBytes` dell'intero database, dimensioni delle relazioni (`metrics_samples`, `logs`, `sync_ingested`) e dimensioni/scansioni degli indici di `metrics_samples` utilizzando il profilo PostgreSQL locale del control plane |

### `omnitron telemetry reset` {#telemetry-reset}

Gli amministratori possono reimpostare separatamente le metriche e i log operativi dalla CLI o dalla Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Gli amministratori possono visualizzare in anteprima la dimensione della cronologia selezionata con `--dry-run` (l'impostazione predefinita). `--scope` accetta `metrics`, `logs` o `both`. `--review` e `--receipt` richiedono un UUID v4 in minuscolo e non possono essere combinati tra loro o con `--dry-run`; i flag `--scope`, `--review` o `--receipt` duplicati e gli argomenti posizionali in eccesso vengono rifiutati. Un reset elimina permanentemente tale cronologia per tutte le applicazioni nel database PostgreSQL del controller (`public.metrics_samples` e/o `public.logs`), incluse le copie sincronizzate. I record di audit, le ricevute di sincronizzazione, i file di log, i backup e i database remoti rimangono intatti. Voci accodate o nuove possono apparire dopo il reset.

Conferma una volta con `--review <uuid>` nella stessa sessione e nello stesso ambito entro due minuti. I fallimenti di validazione pre-avvio segnalano `outcome: "not-started"`. Se la risposta di conferma viene persa, la CLI esce con stato `1` e restituisce `{ scope, outcome: "unknown", receiptCommand }`; ispeziona `--receipt <uuid>` con lo stesso ambito anziché ripetere il reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica lo stato di salute segnalato dall'applicazione, la readiness dichiarata e la disponibilità HTTP/TCP.
Un processo attivo o un HTTP 200 non possono prevalere su un controllo applicativo fallito. Senza un
nome di applicazione, include ogni applicazione locale e l'infrastruttura di stack dichiarata.

Usa `omnitron --json health-check [app]` per ottenere lo stesso report strutturato. Entrambe
le modalità, umana e JSON, escono con stato 1 quando qualsiasi controllo è degradato o non integro;
l'output JSON conserva i singoli controlli e le relative motivazioni.

### `omnitron discover` {#omnitron-discover}

Esegue la scansione dei container Docker locali e degli host SSH registrati tramite
`OmnitronDiscovery.scanAll` per far emergere processi e container gestiti da Omnitron
non ancora tracciati nel registro. Utile quando si adotta una flotta esistente.

## Scalabilità {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ridimensiona un pool di processi dichiarato in un'applicazione bootstrap in esecuzione. Il nome
del processo è obbligatorio; le applicazioni classiche e i processi singleton non possono essere ridimensionati.
Il conteggio deve essere un intero positivo sicuro. Un pool fisso accetta valori da 1 fino al proprio
`maxInstances` configurato (la dimensione dichiarata quando non è configurato alcun massimo).
Un pool automatico mantiene la propria dimensione iniziale dichiarata come minimo e usa il proprio
massimo configurato, oppure quattro volte la dimensione iniziale quando omesso.

Questo modifica l'appartenenza a runtime fino al riavvio. Non riscrive la configurazione
dell'applicazione; il riavvio ripristina la dimensione dichiarata e la scalabilità automatica rimane
attiva. Il risultato segnala il conteggio osservato per il pool selezionato. Per gli agenti,
`omnitron --json scale <app> <count> --process <name>` restituisce la richiesta,
l'osservazione e `lifetime: "until-restart"`. Se una richiesta inviata va in timeout o
il suo esito è sconosciuto, ispeziona tale pool prima di riprovare.

L'owner deve annunciare `processPoolResize@1`. Un owner precedente rifiuta la richiesta
senza modificare l'applicazione. L'aggiornamento del solo backend non aggiunge questa
capacità a un owner già in esecuzione.

## Diagnostica {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un'unica scansione sull'intera installazione, che segnala i problemi insieme
alle evidenze che li identificano e al comando per risolverli.

Legge direttamente il database anziché passare dal demone,
perché un demone il cui schema è andato perso continua a rispondere
perfettamente alle chiamate RPC.

**Cosa esamina.** L'`id` di ogni risultato inizia con l'area da cui
proviene, quindi questa tabella corrisponde allo stesso elenco usato nell'output:

| Area | Cosa analizza |
| ---- | ---------------- |
| `daemon` | Se risponde, quanto velocemente, se si è riavviato di recente, se sta aggregando le metriche |
| `app` | Le app gestite e i relativi sottoprocessi, e le porte dichiarate rispetto a quelle su cui rispondono |
| `disk` | Lo spazio libero sul filesystem dell'istanza e lo stato di salute di Linux RAID o NVMe. [Ispeziona un avviso di archiviazione](./diagnostics.md#host-storage-health). |
| `infra` | I container infrastrutturali, la freschezza dei relativi probe nativi (`infra.health-probe`), i margini di capacità dello storage/MinIO e la copertura delle policy dei job (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), le relative porte pubblicate e i container scollegati dallo stack |
| `db` | La raggiungibilità, le tabelle necessarie al demone, le migrazioni in sospeso e la dimensione/bloat delle tabelle su `public.logs` e `public.metrics_samples` (inclusa l'età della riga più vecchia e l'indicazione per eseguire l'anteprima con `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Sorgenti più recenti del relativo output di build, sorgenti mai compilati e un demone più vecchio della build che sta eseguendo |
| `webapp` | Se la console viene servita e se il suo proxy raggiunge il demone |
| `logs` | Un messaggio che domina gli errori della giornata; ripetizioni dominanti pur senza un singolo messaggio prevalente; righe memorizzate due volte; un'operazione ritentata senza limite |
| `alerts` | Regole di avviso abilitate la cui espressione non può mai scattare |
| `metrics` | Se arrivano effettivamente letture di CPU o memoria |
| `project` | La configurazione di ogni progetto registrato, letta dal file anziché dal demone |
| `auth` | Quali metodi RPC rispondono senza credenziali e se il demone è raggiungibile dall'esterno di questo host |
| `doctor` | Un controllo che ha fallito autonomamente, così nessuna lacuna passa sotto silenzio |

| Opzione | Effetto |
| ------ | ------ |
| `--json` | Output leggibile automaticamente (vedi sotto) |
| `--volumes-only` | Ispeziona i volumi montati su richiesta (raggruppati per impronta del socket, dispositivo e ID del filesystem, rilevando `capacityVaries`) |
| `--compare-volumes <file>` | Confronta le osservazioni correnti sui volumi montati con uno snapshot JSON `--volumes-only` salvato |
| `--storage-job <file>` | Verifica un JSON locale `StorageJobPolicy` (`<= 128 KiB`, di proprietà del chiamante, senza collegamenti né permessi di scrittura per gruppo/altri; mutuamente esclusivo con `--compare-volumes`) rispetto a `OmnitronInfra.observeStorage()` senza riservare spazio né verificare le scritture (`data.jobCoverage`, `writeVerified: false`, risultato `infra.storage-job` in caso di copertura incompleta) |

Il codice di uscita è `1` quando almeno un risultato ha gravità `error`, quindi
funziona come gate CI.

**Cosa significa "no problems found".** Un controllo che non può essere eseguito viene
segnalato separatamente rispetto a uno eseguito che non ha rilevato nulla:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Un database irraggiungibile blocca cinque controlli con sé e un
demone che non risponde ne blocca sette. Senza quella sezione, una
lacuna silenziosa e un risultato pulito verrebbero stampati in modo identico, indirizzando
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

`ok` indica "non è stato trovato nulla"; `complete` indica "è stato
esaminato tutto". Un gate che legge soltanto `ok` non riesce a distinguere un'installazione
sana da una non esaminata.

I risultati riportano un `id` stabile — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e così via. Una voce `skipped` indica
l'`id` sotto cui il controllo avrebbe segnalato il risultato, oppure `prefix.*` quando un controllo
ne segnala diversi.

`project.config-unloadable` merita di essere conosciuto prima che serva:
il demone rifiuta di avviarsi con una configurazione che non riesce a caricare,
anziché avviarsi senza app, quindi questo risultato corrisponde a ciò che avrebbe segnalato un comando
`omnitron up` fallito nella directory di quel progetto. Il controllo
legge direttamente i file anziché interrogare il demone, perché un
demone che conserva una configurazione caricata ore prima non può sapere che il
file è stato modificato nel frattempo.

### `omnitron storage roots` {#omnitron-storage-roots}

Visualizza in anteprima o salva le identità del filesystem locali all'istanza (`device` + `inode`) per
le prenotazioni batch opzionali dello storage del controller (impostabili tramite
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Aggiungi `--native` per indirizzare direttamente l'host locale nativo. Su un demone master
gestito con root virtuali configurate, queste root attivano anche
[la protezione della riserva delle metriche del controller](./observability.md#virtual-host-reserve-protection).
Consulta [Storage roots e prenotazioni batch](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnostica approfondita per un'app — servizi esposti, dettaglio
della memoria, richieste in sospeso.

| Opzione | Effetto |
| ------ | ------ |
| `--graph` | Mostra il grafo delle dipendenze DI live anziché memoria/servizi |
| `--format <mermaid|dot|json>` | Formato del grafo (predefinito `mermaid`) |
| `--focus <token>` | Limita il grafo a un token + la sua chiusura |
| `--direction <ancestors|descendants|both>` | Direzione della chiusura (predefinito `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un metodo RPC su un'app gestita:

```bash
omnitron exec api users findById u_42
```

Gli argomenti vengono interpretati come JSON quando sembrano JSON, altrimenti
come stringhe.

### `omnitron env <app>` {#omnitron-env-app}

Mostra le variabili d'ambiente risolte per un'applicazione (dopo l'unione degli override
di progetto, stack e per singola app) con i valori segreti oscurati per impostazione predefinita. Supporta
`--json`.

| Opzione | Effetto |
| --- | --- |
| `--reveal` | Mostra i valori segreti in chiaro (solo `admin`; chiama `OmnitronDaemon.revealEnv` e registra una voce nell'audit trail) |

## Demoni remoti {#remote-daemons}

Usa gli stessi [controlli di ruoli e processi](#check-a-running-node) per i nodi locali e remoti.

| Comando | Effetto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (porta predefinita `9700`) |
| `omnitron remote remove <alias>` | Rimuove la registrazione |
| `omnitron remote list` | Elenca i nodi remoti registrati |
| `omnitron remote status <alias\|uuid> [--health]` | Ispeziona i ruoli in esecuzione, le osservazioni del proprietario e i processi applicativi per alias o UUID esatto del nodo registrato (passa `--health` per includere lo stato corrente di salute del demone/delle app con codici di errore delimitati) |

## Operazioni sulla flotta {#fleet-operations}

Aggrega i dati tra tutti i nodi remoti (e il demone locale).

| Comando | Effetto |
| ------- | ------ |
| `omnitron fleet status` | Stato dell'intera flotta |
| `omnitron fleet health` | Salute dell'intera flotta |
| `omnitron fleet metrics` | Metriche aggregate dell'intera flotta |
| `omnitron fleet list` | Elenca i membri della flotta con la freschezza dell'heartbeat e le revisioni attive di placement-hold |
| `omnitron fleet drain <member-id> [--apply]` | Mostra un'anteprima (predefinito) o applica un placement hold su endpoint esatto; i processi in esecuzione restano attivi |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Mostra un'anteprima o rimuove un placement hold quando il membro ha un heartbeat recente (`<= 30s`) e una revisione corrispondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Mostra un'anteprima o rimuove un placement hold su un membro offline e lo contrassegna come offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica un pool locale di asset statici precedentemente pubblicato rispetto ai byte fissati di richiesta e ricevuta |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Osserva una transizione diretta di sistema Linux e l'anteprima di avvio del rollback salvato senza arrestare i workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Guida o ispeziona una transizione di sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` richiede `--review <sha256>` dal digest della ricevuta accettata `runtime update status --journal` dell'host per riconciliare un'installazione diretta completata in modo indipendente su un piano schema-5 non tentato |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Sigilla una preparazione diretta Linux non confermata tramite un operatore indipendente verificato senza avviare una sostituzione |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Esamina, applica una volta o osserva un rinnovo monouso di una selezione di avvio con stack preservato sigillata tramite un operatore di rinnovo indipendente |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Completa o ispeziona un'installazione irrisolta di un ricevitore passivo utilizzando un ispettore installato indipendente |
| `omnitron fleet rollout user-enrollment <file>` | Ispeziona in sola lettura un user manager Linux registrato prima di costruire una `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Posiziona o ispeziona un archivio operatore revisionato per user manager Linux senza attivazione |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Osserva un user manager Linux registrato e restituisce un piano per approvazione separata |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Consegna un piano revisionato per user manager al destinatario registrato senza applicarlo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Esegue una volta (`execute`) o osserva (`observe`) l'esatto comando approvato per user manager |

Per un sistema Linux registrato, segui [consegna e transizione](./cluster.md#linux-system-delivery).
Per gli asset applicativi, consulta [staging e pubblicazione del gateway](./releases.md#prepare-gateway).

## Cluster (elezione del leader) {#cluster-leader-election}

| Comando | Effetto |
| ------- | ------ |
| `omnitron cluster status` | Autorità confermata, motivo, freschezza del lease, epoca e operazioni delimitate al destinatario. Supporta `--json` |
| `omnitron cluster step-down` | Rilascia il lease corrente come amministratore |

Le operazioni di cluster richiedono `cluster.enabled: true` nella
configurazione del demone.

## Segreti (cifrati a riposo) {#secrets-encrypted-at-rest}

| Comando | Effetto |
| ------- | ------ |
| `omnitron secret set <key>` | Salva un segreto utilizzando l'input nascosto da terminale o stdin |
| `omnitron secret set <key> --stdin` | Input esplicito da stdin per l'automazione |
| `omnitron secret get <key>` | Legge un segreto decifrato |
| `omnitron secret list` | Elenca tutte le chiavi (valori nascosti) |
| `omnitron secret delete <key>` | Elimina un segreto |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializza o ruota atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro `0700`) a partire da un segreto JSON del vault `{ "user", "password" }` per i [controlli di integrità JSON-RPC delimitati](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` si connette al controller locale attivo selezionato,
esegue una lettura del vault, convalida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e
i token di credenziali ASCII stampabili (rifiutando `"`, `#`, `\` e `:` in `user`),
serializza i writer concorrenti tramite una directory di staging `.{name}.pending` con permessi `0700`,
esegue `fsync` sul file e sulla directory padre e rinomina atomicamente `health.netrc`
nella destinazione finale. Rifiuta symlink, hardlink, file non gestiti, permessi/UID errati o
dimensioni > 4096 byte; un writer interrotto lascia `.{name}.pending` a bloccare le nuove
sincronizzazioni finché l'operatore non verifica l'uscita e ripulisce lo staging. Montare la directory
padre in sola lettura nel container anziché eseguire il bind diretto del file.

Il demone archivia una busta cifrata nel proprio archivio di stato SQLite; il precedente
`~/.omnitron/secrets.enc` è una sorgente di migrazione legacy. Un demone in esecuzione detiene
la titolarità delle scritture sul vault. Una scrittura RPC rifiutata non ricorre mai alla modifica dei relativi file.

Omettere il valore per inserirlo senza echo in un terminale, oppure fornirlo da una sorgente
sicura su stdin. L'input è limitato a 64 KiB; un eventuale LF o CRLF finale viene rimosso.
L'input vuoto e le sorgenti posizionali/`--stdin` in conflitto vengono rifiutati. I valori
posizionali restano compatibili, ma emettono un avviso perché la cronologia della shell e gli argomenti
di processo possono esporli. `secret get` stampa intenzionalmente il valore; usarlo
solo quando tale output è previsto.

Mantenere i riferimenti nella configurazione del progetto, ad esempio
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. I riferimenti limitano
quale applicazione riceve il valore. Non inserire credenziali nei file sorgente,
nei bundle frontend o negli argomenti dei comandi. La cifratura a riposo non elimina la
necessità di proteggere la passphrase del vault, i backup dello stato e l'account dell'host.

Il deployment remoto invia la configurazione risolta e l'ambiente di migrazione tramite il
canale stdin SSH di Xec, anziché incorporare le credenziali negli argomenti del comando.
Il lease di deployment esistente continua a delimitare tali operazioni. La configurazione del nodo
viene materializzata in file privati (0600) in modo che le applicazioni possano riavviarsi indipendentemente
dal controller; un amministratore di quell'host può leggerla. L'output della migrazione
utilizza il redattore diagnostico comune, ma le applicazioni devono comunque evitare di stampare
direttamente i valori dei segreti. Le migrazioni fallite o interrotte non vengono riprovate
automaticamente: ispezionare il relativo ledger prima di decidere se eseguirle nuovamente.

## Distribuzione {#deployment}

### Distribuzione del progetto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` esegue una pipeline di deployment a passaggio singolo registrata
(verificata rispetto a `OMNITRON_DEPLOYMENT_TARGET` — vedere
[Verifica una ricevuta di deployment](./releases.md#deployment-target)) oppure una sostituzione nativa
e revisionata di release immutabile:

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

È inoltre possibile distribuire o eseguire il rollback di una release compilata direttamente tramite
`omnitron stack start <project> <stack> --release <id>`. Il ritorno a una release precedente
utilizza lo stesso flusso di lavoro revisionato con l'ID precedente. Per uno stack locale,
vedere [Fissa uno stack locale](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` sono rifiuti mantenuti: terminano con
codice diverso da zero senza modificare le applicazioni perché il loro precedente percorso per singola app non poteva
né installare una versione richiesta né ripristinare un artefatto precedente. Anche le
corrispondenti mutazioni RPC rifiutano l'operazione prima di apportare modifiche al database o ai processi.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila l'artefatto di un'applicazione senza distribuirlo né avviarlo. Per compilare una release
con commit sorgente, manifest e gate, usare `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra gli indirizzi onion dei servizi nascosti Tor per ogni container Tor su questa macchina,
oppure restringe la visualizzazione a un singolo `[project]` e `[stack]`. Supporta il flag globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruttura {#infrastructure}

Gestisce i container dell'infrastruttura (Postgres / Redis / MinIO /
personalizzati) di cui viene effettuato il provisioning in base a `omnitronConfig.infrastructure` di ciascuna app.

| Comando | Effetto |
| ------- | ------ |
| `omnitron infra up` | Esegue il provisioning e avvia tutti i servizi dell'infrastruttura |
| `omnitron infra down` | Rimuove i container di proprietà della configurazione standalone corrente e ne preserva i volumi. L'opzione legacy `--volumes` viene rifiutata. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Ispeziona questo host, oppure risolve uno stack registrato e ne mostra i container locali o le osservazioni remote per singolo nodo. [Lettura dell'inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizza i log per uno o tutti i servizi dell'infrastruttura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale oppure esegue una query SQL una tantum. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale oppure esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisiona (`--dry-run`), esegue (`--review` + `--request-id` dopo aver arrestato le app con `--keep-infrastructure`) o ispeziona (`--status`) le migrazioni tramite il proprietario registrato dello stack (`OmnitronProject`); aggiungere `--release <id> --ledger <file>` per le migrazioni di release locali preparate con ledger per programma. Senza `--stack` su un ecosistema standalone, esegue gli script `pnpm run migrate` del workspace in ordine di dipendenza. Vedere [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container posseduti utilizzando i volumi esistenti. |

Le mutazioni dirette dell'infrastruttura richiedono un'installazione standalone. Per i progetti che dichiarano stack con nome, utilizzare il ciclo di vita di progetto e stack per eseguire il provisioning o rimuovere i container. Un nodo registrato richiede l'ammissione tramite il protocollo del ciclo di vita del cluster. Le operazioni dirette sui container verificano la proprietà e utilizzano l'ID Docker osservato prima della rimozione.

## Pipeline (automazione Xec) {#pipelines-xec-automation}

| Comando | Effetto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Convalida offline una definizione JSON e il relativo grafo delle dipendenze |
| `omnitron pipeline list` | Elenca tutte le pipeline |
| `omnitron pipeline show <id>` | Ispeziona una definizione e la relativa revisione corrente |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definizione JSON oppure ne sostituisce la revisione esaminata senza sovrascrivere modifiche concorrenti |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Rende persistente una richiesta revisionata stabile senza eseguirla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Acquisisce e avvia una volta una richiesta preparata |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Riprende un checkpoint revisionato senza rieseguire il lavoro completato |
| `omnitron pipeline reconcile <runId>` | Ispeziona le ricevute di avvio remoto senza inviare nuovo lavoro |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Legge la revisione corrente e la invia per l'esecuzione |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Ispeziona passaggi, tentativi, stato, esito per singolo passaggio `· remote command <unconfirmed\|completed>`, avvisi sul lavoro remoto per le esecuzioni `cancelling`/`cancelled`/`interrupted`, output conservato e verifica opzionale della ricevuta shell |
| `omnitron pipeline cancel <runId>` | Richiede l'annullamento e attende l'esecuzione posseduta (avvisa di verificare il lavoro remoto prima di riprovare; stampa `status` e avvisa riguardo ai passaggi `unconfirmed`; in caso di risposta RPC persa o fallita, legge `getRunStatus` ed emette `{ runId, outcome: 'unconfirmed', observedStatus }` con codice di uscita `1`) |

Tutti i metodi RPC delle pipeline richiedono `admin`. I parametri sono dati, non sostituzioni di sorgente. Le esecuzioni fallite, annullate e interrotte producono un codice di uscita diverso da zero per il comando status. Vedere [Automazione Xec](./automation.md) per definizioni, limiti e comportamento di ripristino.

## Backup {#backups}

| Comando | Effetto |
| ------- | ------ |
| `omnitron backup create [database]` | Esegue il backup di un database oppure, senza argomenti, di tutti i database degli stack di cui è stato effettuato il provisioning localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Acquisisce il contenuto corrente degli oggetti di un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Acquisisce l'identità onion di uno stack |
| `omnitron backup full` | Esamina i database dello stack, i bucket MinIO dichiarati, le chiavi Tor e lo stato del daemon su questo host |
| `omnitron backup list` | Elenca i backup con il relativo ID, stack, target e bucket |
| `omnitron backup restore <id>` | Ripristina sull'origine registrata |
| `omnitron backup schedule <target> <cron>` | Pianifica un database, tutti i database (`all`) oppure un passaggio `full` |
| `omnitron backup schedules` | Mostra le pianificazioni configurate, il rispettivo esito più recente e la prossima esecuzione |
| `omnitron backup unschedule <target>` | Rimuove una pianificazione |

Per escludere un database locale da un passaggio ricorrente `all` o `full`, configura
un'[esclusione pianificata di database](./configuration.md#scheduled-database-exclusions)
sul daemon che ne detiene la pianificazione. `omnitron backup schedules` identifica
i database disponibili solo per il backup manuale. Il relativo output JSON include
i valori caricati di `scheduledDatabaseExclusions` e l'elenco `excludedDatabases` di ciascun passaggio.
Un comando manuale `omnitron backup create catalog/dev/cache` acquisisce comunque il database selezionato.

Usa il progetto e lo stack espliciti per i backup delle risorse. L'infrastruttura mantenuta
attiva mentre i writer dell'applicazione sono fermi rimane indirizzabile. Il daemon verifica
la titolarità del container e ne utilizza l'ID immutabile. L'indice degli archivi registra
il progetto, lo stack e il bucket; un ripristino rifiuta un'origine non disponibile anziché
scegliere un altro stack. Gli archivi legacy privi di metadati sull'origine richiedono esattamente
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

Un passaggio `full` segnala ogni target in modo indipendente, inclusi gli inventari dei bucket
non dichiarati e gli errori. Copre le risorse di cui è stato effettuato il provisioning sul daemon ricevente;
non contatta automaticamente i daemon remoti. L'inventario dei bucket MinIO proviene
dai `buckets` dichiarati dello stack. L'acquisizione esplicita degli artefatti può specificare un altro
bucket sullo stesso servizio di cui è stato effettuato il provisioning.

I contenuti degli oggetti fluiscono attraverso la pipeline di backup condivisa con concorrenza limitata.
Ogni operazione possiede una directory privata per le credenziali; le credenziali non compaiono negli
argomenti dei comandi sull'host. Uno snapshot viene pubblicato solo dopo il trasferimento e la convalida
dell'archivio. Modifiche all'inventario durante la copia, nomi di oggetti non supportati e nomi
che entrano in collisione su un filesystem portabile causano un errore esplicito.

Questi archivi di oggetti preservano i byte correnti, non la cronologia delle versioni S3, le policy,
i metadati degli oggetti o i tag. Un passaggio completo non costituisce uno snapshot atomico tra servizi diversi.
Metti in quiescenza i writer quando è richiesta la coerenza applicativa. Il ripristino sovrascrive le
chiavi archiviate, lascia intatte le altre chiavi e richiede un bucket esistente. Se il ripristino
viene interrotto, riconcilia la destinazione prima di riavviare i writer.

I dump dei database usano un file di staging privato e un'unica scadenza per il processo locale,
la compressione, le scritture su file e la pubblicazione. Il budget predefinito per il trasferimento del database è
di 30 minuti per dump o ripristino. Configuralo su ciascun daemon, come descritto in
[policy di backup dei database](./configuration.md#database-backup-policy). La destinazione
viene creata in modo esclusivo; un file esistente non viene mai sovrascritto. Il contenuto del file e
la directory che lo contiene vengono sincronizzati prima che venga confermata una pubblicazione riuscita. Se la pubblicazione
o l'indicizzazione non possono essere confermate, una destinazione completa viene mantenuta e l'errore
indica il nome del file e l'incertezza. Ispeziona quel percorso e l'indice dei backup prima
di ripetere l'operazione.

I record storici `.meta.json` vengono rimossi solo dopo che l'indice SQLite conferma in modo durevole
la stessa identità e gli stessi metadati. Un errore del database, un record in conflitto o una
rimozione di file non riuscita mantiene l'origine per un tentativo successivo. Ciò protegge l'indice;
non verifica che un archivio sia in grado di ripristinare i dati della relativa applicazione.

Richieste non riuscite, acquisizioni parziali e un passaggio di acquisizione vuoto restituiscono un codice
di uscita CLI diverso da zero. Le modifiche a ripristini e pianificazioni richiedono una conferma positiva.
I comandi di lettura distinguono i dati diagnostici mancanti da un indice vuoto e mostrano
comunque gli stack non coperti quando non esistono backup o pianificazioni. Un passaggio pianificato
precedentemente fallito rimane un avviso in una query di stato altrimenti riuscita.

`omnitron backup schedules` riporta il budget effettivo di trasferimento dei database e
`databaseFreshness` (`source: 'postgres-index'`, suddividendo i database PostgreSQL locali
inventariati in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, oltre a `unreachableStacks` e `inventoryIncomplete`,
inclusi anche in `omnitron backup list`) accanto
alle pianificazioni e ai loro ultimi esiti; `--json` restituisce gli stessi dati diagnostici.
Un budget scaduto corrisponde a un'operazione fallita, mai a un backup parziale riuscito.
I ripristini PostgreSQL ignorano i file personali di avvio di `psql` e si fermano al primo errore SQL.
Né un errore SQL né un timeout annullano le istruzioni già applicate al target:
il ripristino non è una singola transazione. Mantieni fermi i writer e
ispeziona la destinazione prima di decidere se eseguire nuovamente il ripristino o recuperare
in un altro modo.

L'uscita di un client Docker locale non dimostra che il comando all'interno del container si sia
fermato. La pipeline segnala una pulizia irrisolta anziché dichiarare la terminazione.
Il budget del database si applica a ciascun dump o ripristino PostgreSQL su questo daemon;
i trasferimenti S3 e gli archivi Tor hanno limiti separati. Override per singolo database e
la terminazione verificata di exec all'interno del container non sono implementati.

### Ispezionare e riconciliare un'operazione {#backup-operation-recovery}

**Disponibile da Omnitron 0.4.13.** Questi comandi espongono il contratto operativo
esistente `OmnitronBackups`. Utilizzano le stesse ricevute del controller;
non esiste un registro separato dei job CLI.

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
`cancel` chiede al titolare di fermare quel tentativo e ne attende la conferma entro un tempo limitato.
Una riconciliazione riuscita può restituire un backup **failed**: ciò significa che l'arresto dell'esecuzione
è stato confermato, non che sia stato creato un archivio. Un esito non completato o sconosciuto
restituisce un codice di uscita diverso da zero e `BACKUP_OUTCOME_UNCONFIRMED`, con la ricevuta completa
nell'errore JSON. Un tentativo non revisionato mantiene il proprio blocco sulla risorsa. Nessuno dei due comandi promuove
un archivio incompleto né inventa un ID container quando la sua creazione non è stata confermata.

In un backend compilato con `982499fb`, un trasferimento di database scaduto riporta il
codice `BACKUP_DEADLINE_EXCEEDED`. Leggi il suo `state` prima di agire. Una ricevuta `failed`
conferma che l'esecuzione è terminata. Una ricevuta `unknown` indica che la scadenza è
trascorsa e che l'esecuzione necessita ancora di riconciliazione. L'UUID dell'operazione collega la
ricevuta alla diagnostica del daemon con la fase di trasferimento e il conteggio dei byte
dell'archivio. Nelle build precedenti, consulta il passaggio pianificato corrispondente o l'errore del daemon
quando una ricevuta segnala soltanto `BACKUP_FAILED`.

### Revisionare un backup sconosciuto {#backup-unknown-review}

**Disponibile da Omnitron 0.4.13.** Quando la riconciliazione dell'esecutore non riesce a stabilire
l'esito di un backup del database, un amministratore può utilizzare `omnitron backup acknowledge`
per consentire un nuovo backup senza affermare che il precedente sia riuscito, fallito o terminato:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Il comando registra l'attore autenticato, il motivo, il timestamp e la revisione esaminata
nella ricevuta originale. Il suo stato rimane `unknown`; non vi è alcuna
prova di completamento né alcun archivio certificato. Gli archivi esistenti e i file di staging irrisolti
rimangono intatti. Il vecchio ID operazione non può essere eseguito nuovamente. Un **nuovo** ID di backup può
acquisire il controllo del database, mentre il ripristino e altri effetti su tale risorsa rimangono bloccati
finché la riconciliazione nativa non conferma che la vecchia esecuzione si è arrestata o è assente.
Il controller rifiuta la revisione finché detiene ancora la titolarità del tentativo o sta preparando un
passaggio di runtime. `backup operations` continua a mostrare i tentativi sconosciuti già revisionati.

Un codice di uscita pari a zero conferma soltanto che la revisione è stata registrata. Dopo una risposta
interrotta, ispeziona la ricevuta originale invece di ripetere la decisione con una
revisione più recente. L'annullamento e la riconciliazione mantengono i rispettivi controlli sull'esito.

Per un controller precedente a questa RPC, `--offline` utilizza lo stesso journal delle operazioni.
Richiede che tutti i servizi gestiti siano arrestati tramite il normale ciclo di vita, lo spegnimento
pulito del titolare registrato con evidenza nativa dei processi, e un runtime selezionato
che supporti la revisione dei backup. Il comando **non** arresta i servizi autonomamente. Prepara
la finestra di manutenzione e il rollback prima di seguire questo percorso; il normale comando online
non richiede alcuno spegnimento su un controller compatibile.

Una volta registrata una revisione, la selezione del runtime, la sostituzione del backend e il ripristino
rifiutano un controller che non sia in grado di preservarne la cronologia e la restrizione di ripristino.
Il rollback deve mantenere un backend compatibile, anche se le release applicative o il
titolare dell'esecuzione tornano alle versioni precedenti. Si tratta di una decisione di ammissione,
non di una riparazione della ricevuta di esecuzione mancante.

Le pianificazioni persistono tra i riavvii del daemon; non vengono eseguite mentre il daemon è fermo.
L'acquisizione attiva, il ripristino e la conservazione pianificata bloccano il passaggio di consegne del backend. La preparazione
sospende l'ammissione delle pianificazioni e un passaggio annullato riarma le pianificazioni persistenti.

Omnitron 0.4.9 isola inoltre le operazioni esplicite `OmnitronBackups.deleteBackup`.
La rimozione degli archivi è asincrona, così l'eliminazione di file di grandi dimensioni non blocca
le RPC né gli heartbeat. Il ripristino e l'eliminazione di uno stesso archivio sono serializzati; archivi
indipendenti restano indipendenti. Un'eliminazione viene confermata solo dopo la rimozione dei suoi file e della
voce nell'indice. In caso di errore, ispeziona l'ID segnalato prima di riprovare:
i file potrebbero essere già assenti mentre l'indice conserva la pulizia non completata.
L'elenco dei backup non completa mai implicitamente tale eliminazione.

## Kubernetes {#kubernetes}

| Comando | Effetto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Elenca i pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Scala un deployment |

## Nodi (macchine dell'infrastruttura) {#nodes-infrastructure-machines}

Registra macchine fisiche o virtuali per operazioni sulla flotta e
deploy remoti. Diversi dai `remote daemons`, i nodi sono target SSH
che possono eseguire o meno un daemon.

| Comando | Effetto |
| ------- | ------- |
| `omnitron node list` (alias `ls`) | Nodi registrati e ultima connettività osservata. `--json` restituisce gli ID completi in `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (vedi i flag di seguito) |
| `omnitron node update <id> ...` | Aggiorna un nodo |
| `omnitron node remove <id>` (alias `rm`) | Rimuove un nodo |
| `omnitron node check [id]` | Verifica della connettività (tutti i nodi se omesso) |
| `omnitron node ssh-keys` | Elenca le chiavi SSH disponibili in `~/.ssh/` |
| `omnitron node reconcile <node>` | Ispeziona le metriche storiche non verificate; solo per amministratori |
| `omnitron node alert-drill <node> [--reconnect]` | Accoda e verifica un [incidente di test contrassegnato](./observability.md#alert-drill) da un worker registrato. Richiede un amministratore. |

Usa `omnitron --json node list` per l'automazione della flotta. Ogni nodo include il proprio ID completo, gli endpoint, il runtime, i tag e lo stato più recente. Uno stato null indica che il controller non ha ancora alcuna osservazione. Lo stesso comando funziona anche con controller precedenti.

Gli strumenti browser e CLI che interpretano i risultati grezzi di node-check possono importare
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e i tipi `OmnitronCheck` /
`OmnitronFinding` da `@omnitron-dev/omnitron/node-check`. Questi classificano
ogni osservazione in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
in modo che timeout SSH o output malformati non vengano mai interpretati erroneamente come `not-installed` o
`not-running`.

Per l'autenticazione con chiave SSH, il registro dei nodi conserva un riferimento a file oppure una chiave privata cifrata. La lettura o la modifica di un nodo mostra **Keep stored key** per una chiave inline. La modifica dell'host, della porta o dell'account SSH di un nodo richiede una scelta esplicita delle credenziali. Le chiavi inline esistenti vengono spostate nel vault all'avvio. Se il vault non è disponibile, la credenziale originale viene mantenuta per il ripristino e il controller segnala la migrazione in sospeso.

`node reconcile` è di sola lettura a meno che non venga specificato `--restore`. Confronta
i campioni sorgente conservati con PostgreSQL utilizzando il timestamp originale, il valore e le etichette
normalizzate. I campioni corrispondenti vengono riutilizzati; quelli mancanti vengono ripristinati tramite la transazione
di storage durevole di Titan. La sorgente accetta la prova solo dopo tale commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ha come valore predefinito `1` e accetta `1..2000`; una pagina contiene al massimo 256 voci
e 2 MiB. L'output JSON include i conteggi, le righe sorgente non risolte e un oggetto `continuation`.
Riprendi i suoi campi `after`, `through` ed `epoch` usando `--after`, `--through` e
`--epoch`. Dopo una conferma fallita, riprova con lo stesso cursore. Ripetere una
riparazione già completata non genera nuovi campioni.

La sorgente deve supportare il protocollo di riconciliazione. Un nodo precedente privo di
voci non verificate risponde come un no-op. Per un nodo precedente con lacune, prepara un
aggiornamento compatibile oppure un worker di manutenzione revisionato; il comando non esegue
codice SSH in modo silenzioso. Consulta [riconciliazione storica](./cluster.md#reconcile-historical-metric-receipts).

### Flag di `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obbligatorio | Predefinito |
| ---- | ------------ | ----------- |
| `--name <name>` | sì | — |
| `--host <host>` | sì | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt nascosto nel terminale oppure lettura da pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, un terminale interattivo mostra un prompt mascherato: **Invio**
invia la password o la passphrase della chiave, mentre **Ctrl+C** annulla senza modificare il nodo.
Una pipe viene letta fino a EOF; viene rimosso un solo LF/CRLF finale, mentre gli spazi vengono preservati.
L'input è limitato a 64 KiB. I segreti non vengono mai passati come argomenti da riga di comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Con `node update`, il segreto appartiene al metodo di autenticazione registrato del nodo, a meno che
`--ssh-auth` non lo modifichi esplicitamente. Pertanto un nodo già configurato per l'autenticazione tramite chiave
riceve una passphrase della chiave senza dover ripetere `--ssh-auth key`.

## Webapp (UI della Console) {#webapp-console-ui}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle React + Vite |
| `omnitron webapp start [-f]` | Avvia Console e abilita l'avvio automatico; `-f, --force` sostituisce esplicitamente il container di proprietà di questa istanza |
| `omnitron webapp stop` | Arresta la Console di questa istanza e disabilita l'avvio automatico |
| `omnitron webapp status` | Legge lo stato del container e l'indirizzo pubblicato |
| `omnitron webapp open` | Apre Console, avviandola temporaneamente se necessario senza modificare l'avvio automatico |

Omnitron 0.4.13 fornisce un unico ciclo di vita della Console per CLI e daemon. Start utilizza
il socket amministratore locale del daemon in esecuzione e le relative porte configurate e
policy di pubblicazione. Status e stop ispezionano Docker in modo indipendente, quindi un backend
guasto non impedisce l'arresto della relativa Console. Un aggiornamento del runtime revisionato attivo
riserva le modifiche alla Console finché la sua ricevuta non raggiunge uno stato terminale.
Queste operazioni locali sul ciclo di vita utilizzano il locking nativo di macOS/Linux.

Tutti e cinque i comandi supportano il flag globale `--json`. L'output di build include `distPath` e
`durationMs`; l'output del sottoprocesso di build viene catturato. Start segnala i valori osservati
`running`, `healthy`, `port`, `url` e `autoStart`; stop segnala `stopped` e
`autoStart`. Un valore `autoStart` nullo indica che non esisteva alcuna configurazione salvata del daemon da
aggiornare. Open attende il launcher del browser di sistema e segnala `browserOpened`
e se ha avviato prima la Console.

Gli errori del ciclo di vita distinguono `outcome: "not-started"` (ad esempio, il daemon
è assente), `"unknown"` (l'operazione sul container è fallita e potrebbe aver apportato modifiche
parziali) e `"applied"` (l'azione sulla Console è stata completata, ma un passaggio successivo,
come l'apertura del browser di sistema, è fallito). Un esito applied
non è un rollback. Ispeziona `omnitron --json webapp status` prima di riprovare.


## Base di conoscenza (MCP) {#knowledge-base-mcp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron kb mcp` | Avvia il server MCP stdio per assistenti AI |
| `omnitron kb index [--full]` | Reindicizza la base di conoscenza (`--watch` è accettato dal parser nella `v0.4.49`, ma esegue una reindicizzazione una tantum ed esce) |
| `omnitron kb status` | Stato di salute e statistiche dell'indice della KB |
| `omnitron kb query <question>` | Testa una query sulla KB |

## Codici di uscita {#exit-codes}

| Codice | Significato |
| ------ | ----------- |
| `0`  | Successo |
| `1`  | Errore generico (daemon non raggiungibile, errore di autorizzazione/RPC, errore di configurazione, gate o blocco non superato) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, mancata corrispondenza del checksum di `migrate verify`, `OmnitronCluster` non disponibile su `cluster status`, oppure evidenza incompleta di `stack diagnose` / `release status` |
| `130` | Interrotto da `Ctrl+C` (`SIGINT`) |

Combinato con l'output `--json`, questo è sufficiente per pilotare qualsiasi pipeline CI o
di agenti.

## Suggerimenti {#tips}

- **`omnitron --json status | jq ...`** — invia in pipe a jq per qualsiasi
  verifica automatizzabile tramite script.
- **`omnitron logs my-app -f --grep error`** — restringe il follow su un
  pattern critico.
- **`omnitron exec my-app users findById '"u_42"'`** — nota la
  stringa JSON racchiusa tra virgolette per l'argomento.
- **`omnitron status` prima di `up`** — verificare cosa è già
  in esecuzione evita doppi avvii accidentali.
- **`omnitron --json`** nei workflow degli agenti — non effettuare mai il parsing
  dell'output formattato; non è stabile.

## Release {#releases}

`omnitron release` compila e verifica gli artefatti a partire dai commit del progetto e del
runtime. Quando si invoca `omnitron release build <project> --issuer <node> --run-id <id>`,
`--run-id` viene validato prima di risolvere le baseline di test (ID non validi o vuoti
falliscono immediatamente con `outcome: 'not-started'` e codice di uscita `1`). Consulta
[Release e verifica](./releases.md) per i comandi di build, attestazione,
trasferimento su artifact-store e retention.

Usa `omnitron release status <project>` per vedere gli stati attuali degli stack, la raggiungibilità
dei nodi e il numero di applicazioni accanto agli ultimi deploy registrati.
`--json` trasporta la stessa evidenza. L'uscita `2` segnala una risposta incompleta,
inclusa un'identità della release corrente non segnalata; non deve essere interpretata come
"nulla di distribuito". `release list` e `show` descrivono gli artefatti del controller
e la cronologia di audit, non un'affermazione che tali artefatti siano attualmente in esecuzione.

`omnitron release status <project> --inspect-installed` aggiunge un'ispezione esplicita di sola lettura
degli archivi conservati di ciascuno stack, del bootstrap e della build del framework segnalata.
Non riavvia le applicazioni né modifica la loro evidenza di avvio. SHA-256 dell'archivio
e conteggio dei byte identificano ogni release del catalogo corrispondente; modifiche,
corrispondenze ambigue e backend di nodi non disponibili restano visibili. Il JSON mantiene questi
risultati in `installed`, separati dalle ricevute di avvio verificate e dalla cronologia di audit.
Un bootstrap corrispondente è una verifica parziale, non la prova di tutto il codice installato o caricato.
L'operazione è disponibile per i viewer ed è vincolata da limiti di nodi, archivi e tempo.

## Comandi operativi aggiuntivi {#additional-operational-commands}

| Comando | Comportamento e opzioni principali |
| --- | --- |
| `omnitron stack account <project> <stack>` | Esegue lo strumento degli account del progetto su uno stack remoto. `--username` crea un account e salva la password generata nel vault; `--show` e `--census` lo ispezionano. `--remove` richiede l'ID dell'account. Il progetto fornisce il proprio modello di ruoli e l'implementazione dello strumento. |
| `omnitron stack maintenance <project> <stack> [action]` | Per impostazione predefinita interroga direttamente il lock di manutenzione del gateway (distinguendo gli errori di trasporto, data-channel, comando e JSON senza leggere le variabili d'ambiente del container). `on --minutes 15` imposta un lock a durata limitata e `off` lo rilascia (separando i gateway arrestati dalle ispezioni dei container non riuscite). Passa `--user-hold <hex>` con `--json` (vietando `--minutes`, vincolato rigorosamente alla release remota selezionata dello stack e al destinatario registrato) per le azioni di manutenzione esaminate su coppia utente `review`, `hold`, `verify` e `release`. |
| `omnitron remote restart <alias> <app>` | Riavvia l'applicazione indicata su un daemon remoto registrato. |
| `omnitron fleet rollout import <runtimes...>` | Ammette build Linux sigillate sotto l'account del controller. Le importazioni identiche riutilizzano la voce immutabile del catalogo. |
| `omnitron fleet rollout builds` | Elenca commit del catalogo, architetture, versioni di Node e digest. Supporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva un batch e avvia la qualificazione. `--stage` distribuisce le build del catalogo corrispondenti. `--apply` invia il piano dopo che ogni nodo ha superato la qualificazione. `--wait` segue la qualificazione o l'attivazione. Usa `--request-id <uuid>` per un invio idempotente. |
| `omnitron fleet rollout apply <id>` | Avvia l'aggiornamento gestito ed esaminato del backend nell'ordine pianificato. |
| `omnitron fleet rollout status [id]` | Legge il piano salvato (inclusi `Selection revision at preflight <N>` / `preflightSelectionRevision`) e il risultato di ciascun server. Usa `--wait` per seguirne l'avanzamento. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica un risultato incerto rispetto alle evidenze correnti del nodo (usa `--superseded-by` quando riconcili con un commit sigillato più recente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Comandi per il recapito del sistema Linux registrato, l'ammissione/il completamento del ricevitore, la sigillatura della preparazione, la rivalidazione monouso della selezione di avvio e il ripristino passivo dello stage-fence. Vedi [Recapito del sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandi per la registrazione in sola lettura dello user-manager Linux, il recapito della coppia, il binding del piano e il passaggio di consegne residente monouso. Vedi [Recapito del sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mantiene pool immutabili di asset statici tra le release su un nodo remoto o localmente (`--local`). Vedi [Pool immutabili di asset statici](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flusso di lavoro locale del custode su socket Unix per l'approvazione bilaterale Ed25519 + X25519 dei binding di infrastruttura legacy. Vedi [Binding infrastrutturali mantenuti](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Ispeziona le CLI dei provider Agent Studio installate localmente e la disponibilità degli adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Connette un adapter di sottoscrizione locale a un workspace di progetto o a una planning room. Vedi [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e installa Omnitron sui nodi registrati. Inizia con `--dry-run`; `--keep` controlla le versioni conservate. Un working tree non pulito richiede `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un segreto nel vault senza stamparne il valore. `--bytes` accetta 16–1024, predefinito 32; `--encoding` accetta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valore tra chiavi del vault senza stamparlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una coppia composta da password RPC e valore di autenticazione bitcoind. Richiede `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Ispeziona i servizi dell'host remoto senza modificarli. Selettori opzionali ripetibili: `--unit`, `--path`, `--snap`, `--config`. Le chiavi di configurazione delle credenziali vengono rifiutate. |
| `omnitron audit` | Elenca le modifiche del control plane, dalle più recenti. Filtra con `--action`, `--resource`, `--actor` e `--before`. Continua una pagina con `--before-id <entry-id>`; non combinare le due opzioni di cursore. `--limit` accetta 1–500, predefinito 50. |

Le modalità di pulizia degli account appartengono allo strumento del progetto: `--leftovers` esegue un
censimento, `--leftovers rehearse` mostra un'anteprima della rimozione in transazioni sottoposte a rollback
e `--leftovers apply` richiede la rimozione effettiva con commit. Ispeziona il censimento e
la policy del progetto prima di applicare la pulizia.

Le ricevute dei piani fleet espongono i campi `backupOperations` di ciascun target. La CLI e la Console
mostrano i relativi ID, revisioni e risorse prima di applicare il piano. Gli archivi completati
restano disponibili. Un tentativo terminato non richiede cancellazione; i tentativi attivi modificati o
nuovi richiedono una nuova revisione. Il rollback automatico non dispone del permesso
di annullare i backup avviati dopo la pianificazione.

## Ripristino fleet e ingress dell'host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` chiede al nodo selezionato di ripristinare
l'attivazione di un bundle dalla sua ricevuta. Usa la ricevuta prodotta dall'operazione
pertinente; il ripristino non è una nuova release né un comando per distribuire file arbitrari.

`omnitron infra ingress` gestisce l'ingress di proprietà dell'host indipendentemente dagli stack
applicativi. Le operazioni guidate da manifest usano `expectedGeneration` per controlli
compare-and-swap, così un piano obsoleto non può sovrascrivere uno stato del proprietario più recente:

- `omnitron --json infra ingress configure <host.json>` — configurazione iniziale immutabile e una tantum del proxy dell'host
- `omnitron --json infra ingress status` — legge le generazioni configurate e osservate, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — controllo di ammissione in sola lettura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging immutabile + `nginx -t` reale (`nativeConfigValidated: true`, restituisce `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — pubblicazione atomica del symlink + conferma su loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale)
- `omnitron --json infra ingress remove <manifest.json>` — rimuove un proprietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — esegue il rollback di un proprietario usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — esegue il rollback di un passaggio di consegne legacy iniziale con sequenza 1 prima che un altro tenant si aggiunga
- `omnitron --json infra ingress recover` — riconcilia una pubblicazione o un journal di takeover interrotto

Vedi [Ingress pubblico di proprietà dell'host](./infrastructure.md#host-owned-public-ingress) per gli schemi dei manifest e i prerequisiti di takeover.

Per una finestra di manutenzione controllata, preserva i domini, il TLS e le porte
riservate del proprietario e usa `[{ "path": "/", "deny": 503 }]` per le location di ciascuna rotta.
Esegui la validazione e l'applicazione prima di modificare i relativi servizi o i mount statici. HTTPS restituisce
`503`, `Retry-After: 60` e `Cache-Control: no-store`; gli altri proprietari mantengono le proprie
rotte. Conserva la generazione precedente e la revisione del proprietario in manutenzione per
`infra ingress restore`. Riapri il traffico solo dopo che i controlli privati di readiness hanno avuto successo.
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

Vedi [Accesso alla Console](./access.md) per l'inserimento della password, la paginazione degli account e le modifiche atomiche dei ruoli. Vedi [Workspace SSH](./terminal.md) per i pin host verificati in modo indipendente, la proprietà della sessione e la disconnessione con `Ctrl+]`.

| Comando | Risultato |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la registrazione esaminata sull'host di commissioning offline. Fornisci `--key-file` e `--output` per scrivere la registrazione pubblica firmata. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permessi RPC effettivi dal daemon in esecuzione |
| `omnitron access users` | Directory sicura degli account, con cursore di continuazione |
| `omnitron access create` | Crea un account con una password letta da prompt nascosto o da stdin |
| `omnitron access role` | Modifica del ruolo compare-and-swap e revoca della sessione |
| `omnitron access revoke` | Revoca le sessioni di un account |
| `omnitron node ssh-key` | Ispeziona o considera esplicitamente attendibile il fingerprint di un host |
| `omnitron node ssh` | Shell interattiva tramite Xec |
| `omnitron terminal list` | Elenca le sessioni di proprietà di questo chiamante |
| `omnitron terminal close` | Chiude un terminale di propria proprietà |

## Workspace dei file {#file-workspace}

`omnitron files` condivide il servizio file sottoposto ad audit della Console. I comandi includono `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Tutti supportano `--json`; le mutazioni verificate usano un `--version` osservato. Per una singola directory, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` sceglie esplicitamente un file di archivio o una cartella ripristinata; `archive-formats --node <source> --to-node <destination>` sonda la coppia di nodi. Vedi [Workspace dei file](./files.md) per flag, esempi, proprietà, limiti e ripristino.

Il JSON di stop/stato dello stack include un campo durevole `stopOperation` con conferma per singolo nodo.
Una risposta persa risulta non confermata e la CLI termina con errore finché ogni nodo richiesto
non conferma l'arresto. Vedi [arresti confermati dello stack](./projects.md#confirmed-stack-stops)
per i tentativi, i binding di allocazione esistenti e i prerequisiti di aggiornamento.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa fa ciascun componente
- [Daemon](./daemon.md) — cosa fanno effettivamente `up` / `down`
- [Riferimento ai servizi](./services-reference.md) — la superficie RPC a cui
  si rivolge ogni comando della CLI
- [Console](./console.md) — l'equivalente grafico (GUI)
