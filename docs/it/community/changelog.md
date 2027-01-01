---
sidebar_position: 3
id: "it/community/changelog"
slug: "/it/docs/community/changelog"
title: "Note di rilascio"
description: "Novità distribuite in Omnitron, dove trovare il codice sorgente corrispondente e come pianificare un aggiornamento."
locale: "it"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# Note di rilascio {#release-notes}

L'[indice API](../reference/api-index.mdx) copre i 35 pacchetti di
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46).
Questa pagina evidenzia le modifiche che riguardano la configurazione, il codice applicativo e le operazioni.
Per ogni rilascio, consulta il [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Novità nella versione 0.4.46 {#where-to-find-release-notes}

| Area | Cosa verificare |
| --- | --- |
| Rendere persistenti le approvazioni di storage limitate e riconciliare i job interrotti | [`openStorageJournal` e `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) in `@omnitron-dev/omnitron/storage-batch` consentono agli scheduler attendibili di rendere persistenti approvazioni limitate sigillate con HMAC (valore predefinito `1024` voci, quota `25.75 MiB`, `StorageJournalFullError`), riservare capacità condivisa con `observedSettlement: true` e regolamento aggiornato post-scrittura (`settleStorage({ ticket, outcome, snapshot })`), verificare il proprietario corrente prima del regolamento, preservare l'idoneità al regolamento se l'accesso scade alla lettura finale della ricevuta e recuperare il lavoro interrotto per ID di business (`reconcile`). Richiede una directory POSIX privata `0700` e la modalità difensiva di `node:sqlite` (baseline testata: Node.js `24.13.0`, [compatibilità](../reference/compatibility.md)). |
| Proteggere le riserve degli host virtuali durante l'acquisizione delle metriche e limitare gli scrape Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) controlla le root di storage `vm` e `backing` e sottrae le prenotazioni non regolate prima di aprire una transazione di scrittura delle metriche su PostgreSQL (preservando una riserva aggiuntiva di `1/16` mentre la retention continua a girare), adatta la cadenza di archiviazione con isteresi `3×`/`2×` (`60 s` sotto pressione, `5 s` per scrape `/metrics` concorrenti con ampio margine), segnala `sampledOut` in modo pulito in [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) senza avvisi ed esclude i gauge di scrape dell'exporter da `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) aggiunge `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, backoff dei tentativi di auto-flush limitato a `flushInterval` e `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Fissare le destinazioni S3 e imporre ricevute di scrittura/eliminazione non ambigue in `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) aggiunge `S3Destination`, `S3Adapter.createVerified` e `assertDestination` per fissare bucket, origine HTTP/HTTPS esplicita, regione e modalità di indirizzamento prima di ogni richiesta e nuovo tentativo; aggiunge [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` su errori ambigui post-invio, `S3PutAcknowledgementError` su ETag mancante o vuoto); e impone una contabilizzazione rigorosa 1-a-1 delle chiavi per batch in [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Separare letture iniziali, aggiornamenti e pagine vuote in `AdminDataTable` di Prism | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) aggiunge in modalità opt-in `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` e `paginationLabels.previousPage`: mantiene neutrali le pagine in attesa sopprimendo i totali prematuri, blocca in sola lettura le righe confermate con `inert` e il blocco dei portali in fase di cattura durante l'aggiornamento (preservando `Tab`/`Escape`), richiede ai chiamanti di svuotare le righe e passare a `loading` al variare della query o dell'ambito e mantiene la navigazione all'indietro con `Previous page` sulle pagine successive vuote. |
| Verificare i commit consumer SHA-1/SHA-256 e conservare una patch di rollback Prism alla prima transizione | [Le transizioni SDK e `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) verificano gli ID completi degli oggetti Git consumer sia in SHA-1 (40 caratteri esadecimali) sia in SHA-256 (64 caratteri esadecimali) mantenendo in SHA-1 i commit del framework; una prima transizione di registro con ambito definito priva di ricevuta SDK precedente può conservare un'esatta patch committata di `@omnitron-dev/prism` per il rollback (`plan.before.rollbackPatch` e [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) in `@omnitron-dev/omnitron/source-layout`), e le voci dei pacchetti nel lockfile basate esclusivamente sull'integrità vengono modellate esplicitamente. |

## Novità nella versione 0.4.45 {#release-0-4-45}

| Area | Cosa verificare |
| --- | --- |
| Rafforzare l'ammissione dello storage locale, i probe nativi e il ripristino Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) e [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) controllano la crescita concorrente di disco e MinIO tramite prenotazioni persistenti del controller; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) ispezionano i volumi montati su richiesta; i probe Docker nativi (`probe-unverified`) e **Check space** / **Not ready** in Console verificano i nuovi controlli di integrità dei container; il ripristino da uscita 255 di Docker locale e [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) ripristinano i gateway dei checkout. |
| Aggiungere criteri di capacità del cluster, blocchi di posizionamento Fleet e miglioramenti dei flussi di lavoro in Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) e [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) calcolano i budget delle repliche e sospendono gli aggiornamenti rolling prima di superare la capacità di riserva. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) gestiscono i blocchi di posizionamento su endpoint esatti (`OmnitronFleet`: 9 metodi). [Console](../omnitron/console.md) aggiunge gruppi dashboard comprimibili **By project**, collegamenti `?tab=` salvabili nei segnalibri in Settings e Backups, un lettore condiviso della cronologia delle metriche, **Replica capacity**, **Remove registration**, **Releases → Prune** con ambito definito e digest di revisione e isolamento delle bozze Studio per conversazione. |
| Unificare i deployment non presidiati, gli aggiornamenti diretti Linux e la riattestazione SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) e `xec update host-auto` coordinano le sostituzioni dirette a freddo A→C di sistemi Linux (inclusi systemd 249 e il ripristino `observe-prepare`/`observe` tramite `service system-preview` e `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) e `sdk status --explain` confermano gli avvii con preservazione e le modifiche di `staticCheckoutFiles` sulle ricevute con UUID APFS. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) valida le migrazioni preparate dei rilasci locali, mentre `--add-application` / `--return-expansion` abilitano espansioni reversibili di singole applicazioni. |
| Irrigidire failover, scadenze, stream, metriche, storage e PM di Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) ora effettua un solo tentativo per impostazione predefinita e richiede `hints.idempotent: true` per singola chiamata per il failover; aggiunge `setBackendDraining`, `hints.signal` e `getBackendCallFailure`. I trasporti HTTP applicano scadenze `min(requestTimeout, hints.timeout)` con `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) aggiunge token di lettura ES256 con ambito limitato al metodo, [`PreparedWork`](../titan/application/shutdown.md) controlla `activation: 'after-ready'` e [`checkResponseCompatibility`](../titan/validation/contracts.md) verifica l'ordine di rollout. [`titan-metrics`](../titan/modules/metrics.mdx) aggiunge `maxSeries` limitato (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, budget per le etichette pre-buffer e permessi rafforzati su `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) corregge la propagazione degli errori di `S3Adapter.exists()` e aggiunge `AbortSignal` e `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implementa `heartbeat.maxMissed` e il passaggio di consegne per avvii non confermati; [`titan-notifications`](../titan/modules/notifications.mdx) aggiunge `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) chiude Redis standalone di proprietà del modulo alla distruzione. |
| Confermare le sottoscrizioni Netron, leggere le revisioni e rafforzare Prism/Lumen | [`netron-react`](../frontend/netron/react.md) aggiunge `QueryRead` (`lastReadRevision`, `isReadConfirmed`), observer `useQuery` passivi disabilitati senza `queryFn` e `useSubscription` nativo WebSocket confermato (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) aggiunge lo svuotamento dei backend con nome, `HttpRefusalError`, framing posizionale di `WebSocketPeer` ed elezione del leader multi-scheda rafforzata (passaggio di consegne su `pagehide`/`freeze`, heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) limita i nuovi tentativi HTTP predefiniti ai metodi sicuri (`GET`/`HEAD`/`OPTIONS`) e rifiuta le risposte JSON illeggibili, riesporta `EmptyConfig`/`DashboardBlockLabels` da `/blocks`, aggiunge `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` reattivo, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` e `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) valida gli ancoraggi di ricerca ed evidenzia le traduzioni dei capitoli mancanti (`resolveSearchSelection`). |

## Novità nella versione 0.4.44 {#release-0-4-44}

- **0.4.44** ha introdotto le prenotazioni batch limitate per lo storage locale (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, i nuovi tentativi HTTP di Prism solo per metodi sicuri, le sottoscrizioni WebSocket native confermate e le revisioni `QueryRead`. **0.4.45** ha completato il percorso di deployment diretto A→C su Linux, le migrazioni preparate dei rilasci locali (`infra migrate --release --ledger`), le ricevute SDK basate su UUID di volume APFS macOS, il raggruppamento **By project** e la diagnostica **Check space** / **Not ready** in Console, oltre all'aggiornamento dei vincoli del workspace a pnpm `12.31.0`, Xec `^0.13.11` e Kysera `0.10.8`.

## Novità della versione 0.4.43 {#release-0-4-43}

| Area | Cosa verificare |
| --- | --- |
| Rafforzamento dei controlli di integrità JSON-RPC Docker e delle credenziali di probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) aggiunge le opzioni opt-in `boundedProbe`, `requireResult`, `probeNetrcFile` e `probeNetrcAuth` (`'basic' \| 'digest'`), abbinate a [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) riporta `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) filtrati sull'incarnazione corrente del container. |
| Delimitazione dei gate di rilascio, parallelizzazione della retention SDK e tracciamento delle baseline del registro | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) imposta scadenze per singolo gate (`1..1440` min, predefinito `120` min) ancorate a Git e riverificate prima di ogni gate. La retention dell'SDK copia ed esegue l'hashing in parallelo con output di avanzamento ogni 2 secondi, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifica le catene di aggiornamenti `local-sync` accettati (`registrySdk`), e gli [handoff del backend](../omnitron/backend-handoff.md#replace-the-backend) verificano sia gli artefatti candidati sia quelli di rollback oltre ai checkpoint `prepareBinding` del guardian. |
| Composizione degli strumenti MCP di Lumen e annullamento di evidenziazioni/scansioni obsolete | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) collega gli strumenti e le risorse di Lumen a un `McpServer` di proprietà dell'applicazione con limiti di 128 elementi per strumento e rollback atomico dei conflitti. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) accetta `{ signal }`, `CodeBlock` interrompe le evidenziazioni superate e comprime le code prive di stile, `DocumentCode` si aggiorna in modo incrementale e [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) interrompe le scansioni SQL annullate ai limiti di pagina. |
| Rafforzamento delle garanzie di cache, health, database, scheduler ed eventi di Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) accorpa i controlli concorrenti in cache per generazione e isola le sonde abbandonate dei driver DB/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) isola le transazioni annidate/esterne e limita i tentativi di finalizzazione PostgreSQL ai codici diretti `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) aggiunge `context.preventRetry()`, `observerTimeout` e `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) aggiunge `getL2TagStats()`, scritture di overflow solo in L1 a 50.000 coppie di tag, `IL2CacheAdapter.expiresAt`, write-back serializzato con scadenze assolute e fencing dei decoratori. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) acquisisce uno snapshot dei listener confermati dopo gli interceptor `before` e verifica la corrispondenza delle versioni di `@omnitron-dev/eventemitter`. |
| Isolamento delle letture sensibili nel browser e rafforzamento dei trasporti Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (e `useNetronSensitiveQuery` in `@omnitron-dev/prism/netron`) cancella i dati privati in modo sincrono su `pagehide`, scheda nascosta o blur opzionale della finestra e rimane escluso dalla deidratazione SSR. Il [`RetryManager`](../frontend/netron/errors.md#retry-classification) predefinito ora richiede `idempotent: true` per HTTP `429`, il retry di autenticazione HTTP richiede `preRpc401` o `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) applicano i limiti minimi `Retry-After` e [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) caricano in modo lazy solo il trasporto configurato. |
| Riduzione dei bundle delle rotte Prism e miglioramento dell'accessibilità | Prism aggiunge nove subpath mirati tra cui [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) con LTR fisso, [`/update-monitor`](../frontend/prism/components.md#update-notices) e [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) indipendenti dal server, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) e [`/components/emoji`](../frontend/prism/components.md#content); aggiunge [`ComparisonScale`](../frontend/prism/components.md#table) e [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); e carica in modo lazy su richiesta MapLibre, PMTiles e i campi `DateRangePicker`. |

## Novità della versione 0.4.42 {#release-0-4-42}

- Lumen applica gli stili renderizzati lato server prima che i componenti condivisi inizializzino le rispettive cache. Gli esempi interattivi continuano a caricarsi su richiesta.
- Netron React e Prism possono condividere letture concorrenti all'interno di un ambito di accesso esplicito. Titan segnala i contatori di ammissione e osserva le finestre di retry.
- Gli amministratori possono azzerare separatamente metriche e log operativi da CLI o Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Verifica una modifica al gateway locale dopo un avvio a freddo senza avviare le applicazioni. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Novità della versione 0.4.41 {#release-0-4-41}

| Attività | Cosa verificare |
| --- | --- |
| Simulare una migrazione PostgreSQL additiva con un proprietario dei dati indipendente | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) e `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verificano le release in esercizio, candidate e di rientro compatibili rispetto a un proprietario dei dati PostgreSQL dedicato (`OmnitronPreservedDataOwner`) con fencing degli scrittori, controlli delle partizioni mensili e ricevute di ripristino durevoli. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prepara il rientro di un handler con lo stesso SDK e `reviewRegistryCliRelease` verifica i programmi storici di migrazione del registro. |
| Eseguire operazioni PostgreSQL online tra migrazioni confermate | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) aggiunge i callback `afterMigration` e `afterMigrationPrefix` che condividono un singolo lock consultivo di sessione, `MigrationSqlClient` preso in prestito, `db` Kysely preso in prestito e `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` applica un prefisso inclusivo. |
| Collaborare su documenti live e flussi di revisione strutturati | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) espande `LumenService` a 38 metodi RPC su 14 migrazioni (`lumen_001`–`lumen_014`): modifiche per intervallo con cursori riprendibili, cronologia e ripristino delle revisioni, discussioni ancorate e menzioni, suggerimenti, percorsi/fasi/quorum/promemoria/escalation/ribilanciamenti di revisione condizionali, stream di panoramica/analitica delle revisioni, conferme di lettura della casella personale e sincronizzazione delle selezioni Redis multi-istanza (`createRedisLiveEditBus`). Gli [spazi di lavoro di ricerca Prism](../frontend/prism/research.md) aggiungono `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, equazioni/tabelle TipTap visuali e `useKnowledgeNavigation`. |
| Mappare le selezioni DOM al sorgente Markdown e tracciare alternative di dimostrazioni matematiche | `@omnitron-dev/lumen-ast` aggiunge `projectTextRange` per la proiezione esatta UTF-16 da sorgente a testo ([Creazione contenuti](../lumen/authoring.md#programmatic-ast-and-ui)), e `@omnitron-dev/lumen` aggiunge le pubblicazioni matematiche `CorpusGraph` e il ricalcolo del supporto multi-dimostrazione ([Panoramica di Lumen](../lumen/overview.md#mathematical-publications)). |
| Pulire la cache obsoleta alla revoca dell'accesso | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) cancella sia le voci delle query ordinarie sia quelle delle query infinite oltre a `keepPreviousData` sulle risposte finali 401/403 e annulla le letture in sospeso su `setError`; `@omnitron-dev/netron-browser/middleware` (e `@omnitron-dev/prism/netron`) esportano `errorStatus` insieme a `isAuthError`. |
| Classificare avvisi, flussi, container, tracce e dashboard in [Console](../omnitron/console.md) | Casella unificata per le notifiche di avvisi e flussi (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` e `ReviewDialog` di Prism), guardie di revisione ottimistiche sulle regole di avviso (`expectedRevision`), associazione `expectedContainerId` per le azioni sui container, navigazione da log a tracce, ricerca per progetti e pipeline, scadenza dello stato di readiness obsoleto e modifica da tastiera delle dashboard. |

## Novità della versione 0.4.40 {#release-0-4-40}

| Attività | Cosa verificare |
| --- | --- |
| Esaminare i backup e l'ambito dello spazio di lavoro in [Console](../omnitron/console.md#backups) | Barra laterale e command palette raggruppano le attività di controller e progetto in cinque sezioni. La nuova pagina **Backup** (`/backups`) mostra la copertura, i record di archivio ricercabili e le ricevute delle operazioni. La modifica della destinazione SSH di un nodo cancella le credenziali precedenti e richiede una selezione esplicita. |
| Ricaricare un modulo Lua del gateway locale | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) esamina una modifica a `lua/*.lua` tra due commit Git rispetto ai file montati attivi e verifica i worker OpenResty sostitutivi preservando il container. |
| Ripristinare un caricamento diretto sul gateway rifiutato | Il destinatario scrive gli archivi in ingresso come account di servizio registrato (`0600`) e convalida l'identità del file prima della pubblicazione. Lo [staging del gateway](../omnitron/releases.md#prepare-gateway) supporta un singolo nuovo tentativo verificato solo per file statici dopo un rifiuto. |
| Riprendere un handoff del backend interrotto | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) ispeziona in sola lettura un'attivazione interrotta. Le installazioni utente macOS gestite verificano la supervisione scaricata e supportano [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) dopo l'uscita di una sorgente ripristinata. |
| Delimitare l'arresto controllato in [Titan](../titan/application/shutdown.md#appstop-options) | La chiamata diretta `app.stop({ timeout })` condivide un'unica scadenza monotonica tra drain, hook, attività di arresto, rilascio delle risorse, arresto di Netron e handler di pulizia. |
| Mantenere prevedibili focus e scorrimento nell'interfaccia utente | [`MobileSidenav` di Prism](../frontend/prism/layouts.md#behaviour) chiude il proprio drawer e rilascia il focus trap e il blocco dello scorrimento quando subentra il layout desktop. Il [grafo della conoscenza](../frontend/prism/components.md#knowledgegraph) etichetta il proprio dialogo espanso a partire dal titolo e restituisce il focus a Espandi. Le [schede di Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantengono attivi i pannelli con focus durante l'idratazione e rinviano la chiusura dei pannelli durante la pressione del puntatore. |

## Novità della versione 0.4.39 {#release-0-4-39}

| Attività | Cosa verificare |
| --- | --- |
| Eseguire il commit di un [batch di eventi Titan](../titan/modules/events.mdx#transactions) | Il commit ora attende ogni conferma e si interrompe in caso di errore. Utilizza ciascun batch una sola volta e riconcilia gli effetti precedenti. |
| Mantenere aperto il lavoro non salvato | Gli [avvisi di aggiornamento di Prism](../frontend/prism/components.md#update-notices) distinguono una nuova build da un caricamento di risorse non riuscito. [Console](../omnitron/console.md#publishing-console-updates) propone un ricaricamento mantenendo aperti gli editor. |
| Diagnosticare un riavvio | Usa la [generazione di avvio](../omnitron/console.md#which-launch) durante la lettura dello stato di readiness. La cronologia dei log può estendersi attraverso i riavvii. Il rifiuto dell'accesso cancella gli snapshot interessati. |
| Migliorare il first paint | I [layout di Lumen](../lumen/this-site.md#client-asset-url) possono precaricare un font con fingerprint e condividere URL CSS identici. Prism posiziona la pagina attiva nella barra laterale prima dell'attivazione. |
| Verificare un ramo più recente | [Fissa entrambe le revisioni sorgente](../omnitron/releases.md#published-source) per un singolo aggiornamento. Il checkout registrato rimane al suo posto. |
| Verificare le evidenze infrastrutturali precedenti | I [controlli di mount](../omnitron/backend-handoff.md#historical-mounts) possono convalidare una ricevuta storica completa utilizzando la stessa osservazione Docker. La distribuzione nativa calcola il budget sia per la convalida sia per l'estrazione dell'archivio. |

## Novità della versione 0.4.38 {#release-0-4-38}

| Attività | Modifica |
| --- | --- |
| Installazione dei pacchetti | Le workstation e gli ambienti CI possono [scaricare i pacchetti senza autenticazione](../getting-started/package-registry.md). La pubblicazione richiede comunque il publisher gestito. |
| Conferma della consegna locale degli eventi | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) consente al producer di attendere i listener immediati prima di contrassegnare un elemento dell'outbox come consegnato. I consumer devono comunque gestire i duplicati. |
| Aggiornamento di un gateway | Una [modifica al gateway](../omnitron/releases.md#prepare-gateway) approvata può preparare in staging un modulo Lua OpenResty esistente sugli host compatibili. La verifica copre i worker in esecuzione, entrambi gli alberi e la release di ripristino. |
| Valutazione di un avvio non riuscito | Il percorso di deployment conservato verifica i risultati recenti delle probe HTTP. Rilevare più volte lo stesso errore memorizzato nella cache non può autorizzare un rollback. |
| Ripristino della pubblicazione | Se manca soltanto la release GitHub, [verifica il workspace di release originale](./contributing.md#browser-approval-for-a-package-batch) prima di ripararla. |

## Modifiche recenti per attività {#recent-changes}

- **0.4.37** ha reso la preservazione dell'infrastruttura l'impostazione predefinita per gli aggiornamenti dello stack Xec. I gateway diretti esistenti possono preparare in staging i nuovi asset statici prima dello switch. Controlla prima l'[ammissione della release](../omnitron/releases.md).
- **0.4.35–0.4.36** hanno introdotto una transizione verificata dell'SDK del registro e la preparazione di uno snapshot di rollback mentre le applicazioni continuano a essere eseguite.
- **0.4.32** ha aggiunto in Lumen la copia del sorgente accessibile da tastiera. Netron React ha aggiunto la rimozione delle query e lo svuotamento della cache per le viste montate.

## Novità della versione 0.4.17 {#release-0-4-17}

| Ambito | Cosa cambia per te |
| --- | --- |
| Ripristino dell'accesso | Il proprietario di un'installazione può registrare una passkey e conservare offline i codici monouso. Un'applicazione associata può quindi sostituire la password del proprietario e revocare le sessioni precedenti. [Ripristino del proprietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK di progetto | Una release può richiedere archivi SDK inclusi nei commit dell'applicazione. Dopo lo sviluppo locale, ripristina tale distribuzione con `omnitron sdk vendored` e verifica i file installati con `omnitron sdk status`. [Selezione dell'SDK](../omnitron/releases.md) |
| Object storage | Le copie S3 preservano le chiavi contenenti caratteri Unicode, spazi e sequenze di escape percentuali letterali. [Operazioni di storage](../titan/modules/storage.md#operations) |

## Novità della versione 0.4.16 {#release-0-4-16}

| Ambito | Cosa cambia per te |
| --- | --- |
| Deployment remoti | Quando cade una connessione, il controller può utilizzare il risultato di avvio del nodo ricevente e i file verificati per ritentare. Un avvio parziale segnala le applicazioni già online. [Ripristino del deployment](../omnitron/releases.md) |
| Documentazione | Lumen preserva le intestazioni delle tabelle e l'allineamento delle colonne tra HTML, Markdown e PDF. I commenti nel codice restano leggibili in entrambi i temi. I breadcrumb seguono il tema attivo fin dalla prima pagina renderizzata. [Lumen](../lumen/architecture.md) |
| Applicazioni React | Prism mantiene lo stato dei componenti figli quando viene ricostruito un elenco di provider. Netron isola le sessioni in memoria predefinite per singolo client e rispetta lo storage esplicito del browser nel proprio client React e nel provider di autenticazione. [Netron per React](../frontend/netron/multi-backend.md) |
| Notifiche | La chiusura di Rotif durante l'avvio sblocca i publisher in attesa. Le sottoscrizioni multi-processo preservano i pattern completi dei canali. [Notifiche di Titan](../titan/modules/notifications.mdx) |

## Novità della versione 0.4.15 {#release-0-4-15}

| Se vuoi… | Inizia qui |
| --- | --- |
| Lavorare con più agenti in un progetto | Crea una room, scegli un lead e collega gli adapter locali. I membri possono condividere note e assumere incarichi. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizzare un'operazione | Disegna un flusso, visualizza l'anteprima di un evento di esempio e verifica la revisione successiva prima dell'attivazione. Un altro controller registrato può ricevere una bozza inattiva per la propria revisione. [Flussi di eventi](../omnitron/flows.md) |
| Scoprire perché un nodo ha generato un avviso di storage | Esamina nella Console le rilevazioni RAID e NVMe del nodo Linux che ha inviato la segnalazione. [Integrità dello storage dell'host](../omnitron/diagnostics.md#host-storage-health) |
| Creare un sito di documentazione | Lumen cede il controllo tra una pagina e l'altra durante il rendering parallelo e può servire una generazione pubblicata senza caricare il proprio renderer. [Rendering di un corpus esteso](../lumen/architecture.md#rendering-a-large-corpus) |

La release include anche aggiornamenti del controller, conservazione delle release, Netron React e Prism. Per l'elenco completo e le versioni precedenti, consulta il [changelog del repository](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Associare un'installazione al relativo sorgente {#versioning-policy}

1. Verifica il pacchetto installato con `npm ls @omnitron-dev/titan`, oppure sostituiscilo con il pacchetto utilizzato dalla tua applicazione.
2. Apri il tag Git corrispondente. I relativi manifest dichiarano i runtime supportati e gli intervalli delle peer dependency.
3. Per le modifiche indicate come **main**, controlla il commit specificato prima di dipenderne. **Proposta di design** identifica una specifica con lavoro ancora da implementare.

### Come sono allineate le versioni dei pacchetti {#per-package-versioning}

Il workflow di release di Xec promuove le note scritte in **Unreleased** nella sezione versionata quando prepara una release. Il repository utilizza un'unica versione di release per l'insieme pubblicato. Progetti indipendenti come Xec e Kysera hanno cronologie di release proprie. [Processo di release](./contributing.md#release-process)

### Compatibilità pre-1.0 {#pre-10-exception}

Una release minor pre-1.0 può modificare i contratti pubblici. Verifica insieme client e server quando aggiorni servizi distribuiti in modo indipendente.

## Pianificare un aggiornamento {#upgrade-guides}

Leggi le voci intermedie del changelog, fissa il grafo delle dipendenze ed esercita i percorsi utilizzati dal tuo progetto. Un aggiornamento del runtime richiede anche una build dell'applicazione compatibile e un percorso di ripristino testato. [Compatibilità](../reference/compatibility.md) · [Aggiornamenti del runtime](../omnitron/cli.md#local-runtime-updates)

### Identificare le breaking change {#breaking-change-communication}

Confronta i due changelog con tag, le dichiarazioni pubbliche e le note di migrazione per i percorsi utilizzati dalla tua applicazione. Le [guide alla migrazione](../titan/migrations/index.md) descrivono le transizioni specifiche e identificano i design proposti.

### Verificare il supporto {#support-windows}

Per i requisiti di runtime, consulta [Compatibilità](../reference/compatibility.md). La [policy di sicurezza](./security.md#supported-versions) identifica le linee di release supportate per le segnalazioni di vulnerabilità.

## Seguire le release {#subscribe-to-releases}

### Date di pubblicazione {#release-cadence}

Usa il tag Git per datare una release. Il [registro dei pacchetti](../getting-started/package-registry.md) registra l'orario di importazione per gli archivi migrati. Verifica la versione esatta e l'integrità del pacchetto quando confronti le release.

GitHub mette a disposizione l'[archivio delle release](https://github.com/omnitron-dev/omni/releases) e il [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Per verificare un pacchetto in autonomia, esegui `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Riferimenti correlati {#see-also}

Trova un pacchetto in base al suo ruolo nell'[indice dei pacchetti](../reference/packages.md), oppure ispeziona un simbolo pubblico nell'[indice delle API](../reference/api-index.mdx).
