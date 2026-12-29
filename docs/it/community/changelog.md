---
sidebar_position: 3
id: "it/community/changelog"
slug: "/it/docs/community/changelog"
title: "Note di rilascio"
description: "Le novità distribuite in Omnitron, dove trovare il codice sorgente corrispondente e come pianificare un aggiornamento."
locale: "it"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Note di rilascio {#release-notes}

L'[indice API](../reference/api-index.mdx) copre i 35 pacchetti di
[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43).
Questa pagina evidenzia le modifiche che interessano configurazione, codice applicativo e operatività.
Per tutte le release, consulta il [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Novità nella versione 0.4.43 {#where-to-find-release-notes}

| Area | Cosa verificare |
| --- | --- |
| Rafforzamento degli health check JSON-RPC Docker e delle credenziali di probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) aggiunge le opzioni opt-in `boundedProbe`, `requireResult`, `probeNetrcFile` e `probeNetrcAuth` (`'basic' \| 'digest'`), abbinate a [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) segnala `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) filtrati sull'istanza corrente del container. |
| Delimitazione dei gate di rilascio, parallelizzazione della retention SDK e tracciamento delle baseline di registry | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) imposta scadenze per singolo gate (`1..1440` min, predefinito `120` min) ancorate a Git e riverificate prima di ogni gate. La retention dell'SDK esegue copia e hashing in parallelo con output di avanzamento ogni 2 secondi, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifica le catene di aggiornamenti `local-sync` accettati (`registrySdk`) e gli [handoff del backend](../omnitron/backend-handoff.md#replace-the-backend) verificano sia gli artefatti candidati sia quelli di rollback oltre ai checkpoint `prepareBinding` del guardian. |
| Composizione degli strumenti MCP di Lumen e annullamento di evidenziazioni/scansioni obsolete | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) collega gli strumenti e le risorse di Lumen a un `McpServer` gestito dall'applicazione con limiti di 128 elementi per strumento e rollback atomico dei conflitti. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) accetta `{ signal }`, `CodeBlock` interrompe le evidenziazioni superate e comprime le code prive di stile, `DocumentCode` si aggiorna in modo incrementale e [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) interrompe le scansioni SQL annullate ai limiti di pagina. |
| Rafforzamento delle garanzie di cache, health, database, scheduler ed eventi in Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) consolida i controlli in cache concorrenti per generazione e isola i probe abbandonati dei driver DB/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) isola le transazioni annidate/esterne e limita i tentativi di finalizzazione PostgreSQL ai soli codici diretti `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) aggiunge `context.preventRetry()`, `observerTimeout` e `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) aggiunge `getL2TagStats()`, scritture di overflow solo L1 a 50.000 coppie di tag, `IL2CacheAdapter.expiresAt`, write-back serializzato con scadenze assolute e fencing dei decoratori. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) acquisisce uno snapshot dei listener confermati dopo gli interceptor `before` e verifica la corrispondenza delle versioni di `@omnitron-dev/eventemitter`. |
| Isolamento delle letture sensibili nel browser e rafforzamento dei trasporti Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (e `useNetronSensitiveQuery` in `@omnitron-dev/prism/netron`) cancella i dati privati in modo sincrono su `pagehide`, scheda nascosta o blur opzionale della finestra e resta escluso dalla deidratazione SSR. Il [`RetryManager`](../frontend/netron/errors.md#retry-classification) predefinito ora richiede `idempotent: true` per HTTP `429`, i retry di autenticazione HTTP richiedono `preRpc401` o `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) applicano le soglie minime `Retry-After` e [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) caricano in modo lazy solo il trasporto configurato. |
| Riduzione dei bundle di route in Prism e miglioramento dell'accessibilità | Prism aggiunge nove subpath mirati tra cui [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) con LTR fisso, [`/update-monitor`](../frontend/prism/components.md#update-notices) e [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) indipendenti dal server, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) e [`/components/emoji`](../frontend/prism/components.md#content); aggiunge [`ComparisonScale`](../frontend/prism/components.md#table) e [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); e carica su richiesta (lazy-load) MapLibre, PMTiles e i campi `DateRangePicker`. |

## Novità nella versione 0.4.42 {#release-0-4-42}

- Lumen applica gli stili renderizzati lato server prima che i componenti condivisi inizializzino le proprie cache. Gli esempi interattivi continuano a essere caricati su richiesta.
- Netron React e Prism possono condividere letture concorrenti entro un ambito di accesso esplicito. Titan segnala i contatori di ammissione e osserva le finestre di retry.
- Gli amministratori possono azzerare separatamente metriche e log operativi da CLI o Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Verifica una modifica al gateway locale dopo un avvio a freddo senza avviare le applicazioni. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Novità nella versione 0.4.41 {#release-0-4-41}

| Attività | Cosa verificare |
| --- | --- |
| Simulare una migrazione PostgreSQL additiva con un owner dei dati indipendente | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) e `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verificano la release in esercizio, quella candidata e la release di ritorno compatibile rispetto a un owner dei dati PostgreSQL dedicato (`OmnitronPreservedDataOwner`) con fencing dei writer, controlli delle partizioni mensili e ricevute di ripristino durevoli. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prepara un ritorno dell'handler con lo stesso SDK e `reviewRegistryCliRelease` verifica i programmi di migrazione storici nel registry. |
| Eseguire operazioni PostgreSQL online tra migrazioni con commit effettuato | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) aggiunge i callback `afterMigration` e `afterMigrationPrefix` che condividono un singolo advisory lock di sessione, `MigrationSqlClient` in prestito, Kysely `db` in prestito e `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` applica un prefisso inclusivo. |
| Collaborare su documenti live e flussi di revisione strutturati | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) estende `LumenService` a 38 metodi RPC attraverso 14 migrazioni (`lumen_001`–`lumen_014`): modifiche su intervalli con cursori riprendibili, cronologia e ripristino delle revisioni, discussioni ancorate e menzioni, suggerimenti, percorsi/fasi/quorum/promemoria/escalation/ribilanciamento condizionali per le revisioni, stream di panoramica e analitiche delle revisioni, conferme di lettura nella casella personale e sincronizzazione delle selezioni multi-istanza tramite Redis (`createRedisLiveEditBus`). Gli [spazi di lavoro di ricerca Prism](../frontend/prism/research.md) aggiungono `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, equazioni/tabelle visuali TipTap e `useKnowledgeNavigation`. |
| Mappare le selezioni DOM al sorgente Markdown e tracciare alternative di dimostrazione matematica | `@omnitron-dev/lumen-ast` aggiunge `projectTextRange` per una proiezione esatta UTF-16 da sorgente a testo ([Authoring](../lumen/authoring.md#programmatic-ast-and-ui)), mentre `@omnitron-dev/lumen` aggiunge le pubblicazioni matematiche `CorpusGraph` e il ricalcolo del supporto multi-dimostrazione ([Panoramica di Lumen](../lumen/overview.md#mathematical-publications)). |
| Ripulire la cache obsoleta alla revoca dell'accesso | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) svuota sia le voci di query regolari che quelle infinite e `keepPreviousData` alle risposte 401/403 definitive, e annulla le letture in sospeso su `setError`; `@omnitron-dev/netron-browser/middleware` (e `@omnitron-dev/prism/netron`) esportano `errorStatus` insieme a `isAuthError`. |
| Gestire avvisi, flussi, container, trace e dashboard nella [Console](../omnitron/console.md) | Casella unificata per le notifiche di avvisi e flussi (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` e `ReviewDialog` di Prism), guardie di revisione ottimistiche sulle regole di avviso (`expectedRevision`), binding `expectedContainerId` per le azioni sui container, navigazione da Log a Trace, ricerca di progetti e pipeline, scadenza della readiness obsoleta e modifica delle dashboard da tastiera. |

## Novità nella versione 0.4.40 {#release-0-4-40}

| Attività | Cosa verificare |
| --- | --- |
| Verificare i backup e l'ambito dello spazio di lavoro nella [Console](../omnitron/console.md#backups) | Barra laterale e command palette raggruppano le attività di controller e progetto in cinque sezioni. La nuova pagina **Backup** (`/backups`) mostra la copertura, i record di archivio ricercabili e le ricevute delle operazioni. La modifica della destinazione SSH di un nodo cancella le credenziali precedenti e richiede una selezione esplicita. |
| Ricaricare un modulo Lua del gateway locale | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) esamina una modifica a `lua/*.lua` tra due commit Git rispetto ai file montati attivi e verifica i worker OpenResty sostitutivi preservando il container. |
| Ripristinare un caricamento diretto del gateway rifiutato | Il destinatario scrive gli archivi in ingresso come account di servizio registrato (`0600`) e convalida l'identità del file prima della pubblicazione. Lo [staging del gateway](../omnitron/releases.md#prepare-gateway) supporta un singolo nuovo tentativo solo statico soggetto a revisione dopo un rifiuto. |
| Riprendere un handoff del backend interrotto | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) ispeziona in sola lettura un'attivazione interrotta. Le installazioni utente macOS gestite verificano la supervisione scaricata e supportano [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) dopo l'uscita di una sorgente ripristinata. |
| Limitare lo shutdown controllato in [Titan](../titan/application/shutdown.md#appstop-options) | La chiamata diretta `app.stop({ timeout })` condivide un'unica scadenza monotonica tra drain, hook, attività di shutdown, rilascio delle risorse, arresto di Netron e handler di pulizia. |
| Mantenere prevedibili focus e scorrimento nell'interfaccia utente | [`MobileSidenav` di Prism](../frontend/prism/layouts.md#behaviour) chiude il proprio drawer e rilascia il focus trap e il blocco dello scorrimento quando subentra la vista desktop. Il [grafo della conoscenza](../frontend/prism/components.md#knowledgegraph) etichetta la finestra di dialogo espansa dal proprio titolo e restituisce il focus al pulsante Expand. Le [schede Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantengono attivi i pannelli con focus durante l'idratazione e rinviano la chiusura del pannello durante la pressione del puntatore. |

## Novità nella versione 0.4.39 {#release-0-4-39}

| Attività | Cosa verificare |
| --- | --- |
| Eseguire il commit di un [batch di eventi Titan](../titan/modules/events.mdx#transactions) | Il commit ora attende ogni conferma e si arresta in caso di errore. Usa ciascun batch una sola volta e riconcilia gli effetti precedenti. |
| Mantenere aperto il lavoro non salvato | Gli [avvisi di aggiornamento di Prism](../frontend/prism/components.md#update-notices) distinguono una nuova build da un caricamento di risorse non riuscito. [Console](../omnitron/console.md#publishing-console-updates) propone il ricaricamento preservando gli editor. |
| Diagnosticare un riavvio | Usa la [generazione di avvio](../omnitron/console.md#which-launch) quando leggi lo stato di readiness. La cronologia dei log può estendersi su più riavvii. Il rifiuto dell'accesso cancella gli snapshot interessati. |
| Migliorare il first paint | I [layout di Lumen](../lumen/this-site.md#client-asset-url) possono precaricare un font con fingerprint e condividere URL CSS identici. Prism posiziona la pagina attiva nella barra laterale prima dell'attivazione. |
| Esaminare un branch più recente | [Fissa entrambe le revisioni sorgente](../omnitron/releases.md#published-source) per un singolo aggiornamento. Il checkout registrato rimane al suo posto. |
| Verificare evidenze infrastrutturali precedenti | I [controlli di mount](../omnitron/backend-handoff.md#historical-mounts) possono validare una ricevuta storica completa utilizzando la stessa osservazione Docker. La distribuzione nativa calcola il budget sia per la validazione che per l'estrazione dell'archivio. |

## Novità nella versione 0.4.38 {#release-0-4-38}

| Attività | Modifica |
| --- | --- |
| Installare pacchetti | Le workstation e la CI possono [scaricare i pacchetti senza autenticazione](../getting-started/package-registry.md). La pubblicazione richiede comunque il publisher gestito. |
| Confermare la consegna locale degli eventi | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) consente al producer di attendere i listener immediati prima di contrassegnare un elemento dell'outbox come consegnato. I consumer devono comunque gestire i duplicati. |
| Aggiornare un gateway | Una [modifica al gateway](../omnitron/releases.md#prepare-gateway) sottoposta a revisione può predisporre in staging un modulo Lua OpenResty esistente su host compatibili. La revisione copre i worker in esecuzione, entrambi gli alberi e la release di ritorno. |
| Valutare un avvio non riuscito | Il percorso di deployment mantenuto verifica i risultati recenti dei probe HTTP. Rilevare più volte lo stesso errore memorizzato nella cache non può autorizzare un rollback. |
| Ripristinare la pubblicazione | Se manca soltanto la release GitHub, [verifica il workspace di release originale](./contributing.md#browser-approval-for-a-package-batch) prima di ripararla. |

## Modifiche recenti per attività {#recent-changes}

- **0.4.37** ha reso la preservazione dell'infrastruttura l'impostazione predefinita per gli aggiornamenti degli stack
  Xec. I gateway diretti esistenti possono predisporre in staging i nuovi asset statici prima
  dello switch. Controlla prima l'[ammissione della release](../omnitron/releases.md).
- **0.4.35–0.4.36** hanno introdotto una transizione dell'SDK del registry sottoposta a revisione e la preparazione
  di uno snapshot di rollback mentre le applicazioni continuano a essere eseguite.
- **0.4.32** ha aggiunto la copia del codice sorgente accessibile da tastiera in Lumen. Netron
  React ha aggiunto la rimozione delle query e lo svuotamento della cache per le viste montate.

## Novità nella versione 0.4.17 {#release-0-4-17}

| Area | Cosa cambia per te |
| --- | --- |
| Ripristino dell'accesso | Il proprietario dell'installazione può registrare una passkey e conservare offline i codici monouso. Un'applicazione associata può quindi sostituire la password del proprietario e revocare le sessioni precedenti. [Ripristino del proprietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK di progetto | Una release può richiedere archivi SDK inclusi nel commit dell'applicazione. Dopo lo sviluppo locale, ripristina quella distribuzione con `omnitron sdk vendored` e verifica i file installati con `omnitron sdk status`. [Selezione dell'SDK](../omnitron/releases.md) |
| Object storage | Le copie S3 preservano le chiavi contenenti caratteri Unicode, spazi ed escape percentuali letterali. [Operazioni di storage](../titan/modules/storage.md#operations) |

## Novità nella versione 0.4.16 {#release-0-4-16}

| Area | Cosa cambia per te |
| --- | --- |
| Deployment remoti | Quando cade una connessione, il controller può utilizzare il risultato di avvio del nodo ricevente e i file verificati per ritentare. Un avvio parziale segnala le applicazioni già online. [Ripristino del deployment](../omnitron/releases.md) |
| Documentazione | Lumen preserva le intestazioni delle tabelle e l'allineamento delle colonne tra HTML, Markdown e PDF. I commenti nel codice restano leggibili in entrambi i temi. I breadcrumb seguono il tema attivo fin dalla prima pagina renderizzata. [Lumen](../lumen/architecture.md) |
| Applicazioni React | Prism mantiene lo stato dei componenti figli quando viene ricostruita una lista di provider. Netron isola le sessioni in memoria predefinite per client e rispetta lo storage esplicito del browser nel proprio client React e nel provider di autenticazione. [Netron per React](../frontend/netron/multi-backend.md) |
| Notifiche | La chiusura di Rotif durante l'avvio sblocca i publisher in attesa. Le sottoscrizioni multi-processo preservano i pattern di canale completi. [Notifiche di Titan](../titan/modules/notifications.mdx) |

## Novità nella versione 0.4.15 {#release-0-4-15}

| Se vuoi… | Inizia da qui |
| --- | --- |
| Lavorare con più agenti nello stesso progetto | Crea una room, scegli un lead e collega gli adapter locali. I membri possono condividere note e prendere in carico incarichi. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizzare un'operazione | Disegna un flusso, visualizza l'anteprima di un evento di esempio ed esamina la revisione successiva prima dell'attivazione. Un altro controller registrato può ricevere una bozza inattiva per la propria revisione. [Flussi di eventi](../omnitron/flows.md) |
| Scoprire perché un nodo ha generato un avviso di storage | Ispeziona le osservazioni RAID e NVMe del nodo Linux segnalante in Console. [Stato dello storage dell'host](../omnitron/diagnostics.md#host-storage-health) |
| Creare un sito di documentazione | Lumen cede il controllo tra una pagina e l'altra durante il rendering parallelo e può servire una generazione pubblicata senza caricare il proprio renderer. [Rendering di un corpus esteso](../lumen/architecture.md#rendering-a-large-corpus) |

La release comprende anche aggiornamenti del controller, conservazione delle release, Netron React e Prism. Per l'elenco completo e le release precedenti, consulta il [changelog del repository](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Associare un'installazione al relativo sorgente {#versioning-policy}

1. Verifica il pacchetto installato con `npm ls @omnitron-dev/titan`, oppure sostituiscilo con il pacchetto utilizzato dalla tua applicazione.
2. Apri il tag Git corrispondente. I suoi manifest dichiarano i runtime supportati e gli intervalli delle peer dependency.
3. Per le modifiche descritte come **main**, verifica il commit indicato prima di dipenderne. **Design proposal** identifica una specifica con attività ancora da implementare.

### Allineamento delle versioni dei pacchetti {#per-package-versioning}

Il workflow di release di Xec promuove le note **Unreleased** redatte nella sezione con versione quando prepara una release. Il repository utilizza un'unica versione di release per l'intero set pubblicato. Progetti indipendenti come Xec e Kysera hanno una propria cronologia delle release. [Processo di release](./contributing.md#release-process)

### Compatibilità pre-1.0 {#pre-10-exception}

Una release minor pre-1.0 può modificare i contratti pubblici. Verifica insieme client e server quando aggiorni servizi distribuiti in modo indipendente.

## Pianificare un aggiornamento {#upgrade-guides}

Leggi le voci intermedie del changelog, fissa il grafo delle dipendenze ed esercita i percorsi utilizzati dal tuo progetto. Un aggiornamento del runtime richiede inoltre una build dell'applicazione compatibile e un percorso di ripristino testato. [Compatibilità](../reference/compatibility.md) · [Aggiornamenti del runtime](../omnitron/cli.md#local-runtime-updates)

### Identificare le breaking change {#breaking-change-communication}

Confronta i due changelog con tag, le dichiarazioni pubbliche e le note di migrazione per i percorsi utilizzati dalla tua applicazione. Le [guide alla migrazione](../titan/migrations/index.md) descrivono transizioni specifiche e identificano le proposte di design.

### Verificare il supporto {#support-windows}

Per i requisiti di runtime, consulta [Compatibilità](../reference/compatibility.md). La [policy di sicurezza](./security.md#supported-versions) identifica le linee di release supportate per le segnalazioni di vulnerabilità.

## Seguire le release {#subscribe-to-releases}

### Date di pubblicazione {#release-cadence}

Usa il tag Git per datare una release. Il [registry dei pacchetti](../getting-started/package-registry.md) registra il momento dell'importazione per gli archivi migrati. Verifica la versione esatta e l'integrità del pacchetto quando confronti le release.

GitHub fornisce l'[archivio delle release](https://github.com/omnitron-dev/omni/releases) e il [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Per verificare un pacchetto in modo indipendente, esegui `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Riferimenti correlati {#see-also}

Trova un pacchetto in base al suo ruolo nell'[indice dei pacchetti](../reference/packages.md), oppure ispeziona un simbolo pubblico nell'[indice API](../reference/api-index.mdx).
