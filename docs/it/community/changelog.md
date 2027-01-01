---
sidebar_position: 3
id: "it/community/changelog"
slug: "/it/docs/community/changelog"
title: "Note di rilascio"
description: "Novità incluse in Omnitron, dove trovare il codice sorgente corrispondente e come pianificare un aggiornamento."
locale: "it"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Note di rilascio {#release-notes}

L'[indice delle API](../reference/api-index.mdx) copre i 35 pacchetti di
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45).
Questa pagina evidenzia le modifiche che riguardano la configurazione iniziale, il codice applicativo e le operazioni.
Per ogni rilascio, consulta il [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Novità nella versione 0.4.45 {#where-to-find-release-notes}

| Area | Cosa verificare |
| --- | --- |
| Rafforzamento dell'ammissione dello storage locale, probe nativi e ripristino Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) e [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) regolano la crescita concorrente di disco e MinIO tramite prenotazioni persistenti sul controller; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) ispezionano su richiesta i volumi montati; i probe nativi Docker (`probe-unverified`) e gli stati **Check space** / **Not ready** della Console verificano gli health check dei nuovi container; il ripristino da uscita Docker 255 locale e [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) ripristinano i gateway di checkout. |
| Aggiunta della policy di capacità del cluster, blocchi di posizionamento Fleet e miglioramenti ai flussi della Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) e [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) calcolano i budget delle repliche e mettono in pausa i rolling update prima di superare la capacità di riserva. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) gestiscono i blocchi di posizionamento su endpoint esatti (`OmnitronFleet`: 9 metodi). La [Console](../omnitron/console.md) aggiunge gruppi dashboard comprimibili **By project**, link salvabili nei segnalibri `?tab=` in Settings e Backups, un lettore condiviso della cronologia delle metriche, **Replica capacity**, **Remove registration**, **Releases → Prune** con ambito ristretto e digest di revisione, oltre all'isolamento delle bozze di Studio per singola conversazione. |
| Unificazione dei deployment automatici, aggiornamenti diretti su Linux e riattestazione dell'SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) e `xec update host-auto` coordinano le sostituzioni dirette a freddo del sistema Linux A→C (inclusi systemd 249 e il ripristino `observe-prepare`/`observe` tramite `service system-preview` e `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) e `sdk status --explain` confermano gli avvii con preservazione dello stato e le modifiche a `staticCheckoutFiles` sulle ricevute con UUID APFS. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) valida le migrazioni preparate dei rilasci locali, mentre `--add-application` / `--return-expansion` abilitano espansioni reversibili per singola applicazione. |
| Irrigidimento di failover, deadline, stream, metriche, storage e PM in Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) ora effettua un solo tentativo per impostazione predefinita e richiede `hints.idempotent: true` per singola chiamata per abilitare il failover; aggiunge `setBackendDraining`, `hints.signal` e `getBackendCallFailure`. I trasporti HTTP applicano deadline `min(requestTimeout, hints.timeout)` con `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) aggiunge token di lettura ES256 limitati ai metodi, [`PreparedWork`](../titan/application/shutdown.md) controlla l'accesso per `activation: 'after-ready'` e [`checkResponseCompatibility`](../titan/validation/contracts.md) verifica l'ordine di rollout. [`titan-metrics`](../titan/modules/metrics.mdx) aggiunge `maxSeries` con limite (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, budget per le etichette pre-buffer e permessi rafforzati per `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) corregge la propagazione degli errori in `S3Adapter.exists()` e aggiunge `AbortSignal` e `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implementa `heartbeat.maxMissed` e il passaggio di consegne per spawn non confermati; [`titan-notifications`](../titan/modules/notifications.mdx) aggiunge `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) chiude alla distruzione l'istanza Redis standalone gestita dal modulo. |
| Conferma delle sottoscrizioni Netron, revisioni di lettura e rafforzamento di Prism/Lumen | [`netron-react`](../frontend/netron/react.md) aggiunge `QueryRead` (`lastReadRevision`, `isReadConfirmed`), observer `useQuery` passivi disabilitati senza `queryFn` e `useSubscription` nativo su WebSocket con conferma (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) aggiunge il draining per backend con nome, `HttpRefusalError`, framing posizionale di `WebSocketPeer` e l'elezione del leader multi-scheda rafforzata (passaggio su `pagehide`/`freeze`, heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) limita i retry HTTP predefiniti ai metodi sicuri (`GET`/`HEAD`/`OPTIONS`) e rifiuta risposte JSON illeggibili, riesporta `EmptyConfig`/`DashboardBlockLabels` da `/blocks`, aggiunge `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` responsive, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` e `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) valida gli anchor di ricerca ed evidenzia le traduzioni mancanti dei capitoli (`resolveSearchSelection`). |

## Novità nella versione 0.4.44 {#release-0-4-44}

- La versione **0.4.44** ha introdotto le prenotazioni batch limitate per lo storage locale (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, i retry HTTP di Prism limitati ai soli metodi sicuri, le sottoscrizioni WebSocket native con conferma e le revisioni `QueryRead`. La versione **0.4.45** ha completato il percorso di deployment diretto A→C su Linux, le migrazioni preparate dei rilasci locali (`infra migrate --release --ledger`), le ricevute SDK con UUID del volume APFS su macOS, il raggruppamento **By project** e la diagnostica **Check space** / **Not ready** nella Console, e ha aggiornato le versioni fissate nel workspace a pnpm `12.31.0`, Xec `^0.13.11` e Kysera `0.10.8`.

## Novità nella versione 0.4.43 {#release-0-4-43}

| Area | Cosa verificare |
| --- | --- |
| Rafforzamento degli health check JSON-RPC di Docker e delle credenziali dei probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) aggiunge le opzioni opt-in `boundedProbe`, `requireResult`, `probeNetrcFile` e `probeNetrcAuth` (`'basic' \| 'digest'`), in abbinamento a [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) segnala `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) filtrati sull'incarnazione corrente del container. |
| Limiti per i gate di rilascio, parallelizzazione della retention SDK e tracciamento delle baseline di registro | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) imposta deadline per singolo gate (`1..1440` min, predefinito `120` min) fissate a Git e riverificate prima di ogni gate. La retention dell'SDK copia e calcola gli hash in parallelo con output di avanzamento ogni 2 secondi, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifica le catene di aggiornamenti `local-sync` accettati (`registrySdk`) e i [passaggi di consegna del backend](../omnitron/backend-handoff.md#replace-the-backend) verificano sia gli artefatti candidati sia quelli di rollback oltre ai checkpoint `prepareBinding` del guardian. |
| Composizione degli strumenti MCP di Lumen e annullamento di evidenziazione/scansioni obsolete | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) collega gli strumenti e le risorse di Lumen a un `McpServer` gestito dall'applicazione con limiti di 128 elementi per strumento e rollback atomico in caso di conflitto. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) accetta `{ signal }`, `CodeBlock` interrompe le evidenziazioni superate e comprime le code prive di stile, `DocumentCode` si aggiorna in modo incrementale e [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) interrompe le scansioni SQL annullate ai limiti di pagina. |
| Rafforzamento delle garanzie di cache, health, database, scheduler ed eventi in Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) accorpa i controlli concorrenti in cache per generazione e isola i probe abbandonati dei driver DB/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) isola le transazioni annidate/esterne e limita i retry di finalizzazione su PostgreSQL agli errori diretti `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) aggiunge `context.preventRetry()`, `observerTimeout` e `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) aggiunge `getL2TagStats()`, scritture in overflow solo su L1 oltre le 50.000 coppie di tag, `IL2CacheAdapter.expiresAt`, write-back serializzato con deadline assolute e isolamento dei decoratori. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) acquisisce uno snapshot dei listener confermati dopo gli interceptor `before` e verifica la corrispondenza delle versioni di `@omnitron-dev/eventemitter`. |
| Isolamento delle letture sensibili nel browser e rafforzamento dei trasporti Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (e `useNetronSensitiveQuery` in `@omnitron-dev/prism/netron`) cancella in modo sincrono i dati privati su `pagehide`, scheda nascosta o perdita di focus della finestra opzionale, rimanendo escluso dalla deidratazione SSR. Il [`RetryManager`](../frontend/netron/errors.md#retry-classification) predefinito ora richiede `idempotent: true` per l'HTTP `429`, il retry di autenticazione HTTP richiede `preRpc401` o `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) applicano i limiti minimi di `Retry-After` e [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) caricano in modo lazy solo il trasporto configurato. |
| Riduzione dei bundle di route in Prism e miglioramento dell'accessibilità | Prism aggiunge nove sottopercorsi mirati tra cui [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) con direzione LTR fissa, [`/update-monitor`](../frontend/prism/components.md#update-notices) indipendente dal server e [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) e [`/components/emoji`](../frontend/prism/components.md#content); aggiunge [`ComparisonScale`](../frontend/prism/components.md#table) e [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); e carica su richiesta in modalità lazy MapLibre, PMTiles e i campi `DateRangePicker`. |

## Novità nella versione 0.4.42 {#release-0-4-42}

- Lumen applica gli stili renderizzati lato server prima che i componenti condivisi inizializzino le proprie cache. Gli esempi interattivi continuano a caricarsi su richiesta.
- Netron React e Prism possono condividere letture concorrenti all'interno di uno scope di accesso esplicito. Titan segnala i contatori di ammissione e osserva le finestre di retry.
- Gli amministratori possono azzerare metriche e log operativi separatamente dalla CLI o dalla Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Verifica una modifica al gateway locale dopo un avvio a freddo senza lanciare le applicazioni. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Novità nella versione 0.4.41 {#release-0-4-41}

| Attività | Cosa verificare |
| --- | --- |
| Simulare una migrazione PostgreSQL additiva con un proprietario dei dati indipendente | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) e `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verificano le release in produzione, candidate e di ritorno compatibili rispetto a un proprietario dei dati PostgreSQL dedicato (`OmnitronPreservedDataOwner`) con writer fencing, controlli sulle partizioni mensili e ricevute di ripristino durevoli. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prepara il ritorno di un handler con lo stesso SDK e `reviewRegistryCliRelease` verifica i programmi di migrazione storici del registry. |
| Eseguire operazioni PostgreSQL online tra migrazioni sottoposte a commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) aggiunge i callback `afterMigration` e `afterMigrationPrefix` che condividono un singolo session advisory lock, un `MigrationSqlClient` in prestito, un'istanza Kysely `db` in prestito e `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` applica un prefisso inclusivo. |
| Collaborare su documenti live e flussi di revisione strutturati | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) estende `LumenService` a 38 metodi RPC su 14 migrazioni (`lumen_001`–`lumen_014`): modifiche per intervallo con cursori riprendibili, cronologia e ripristino delle revisioni, discussioni ancorate e menzioni, suggerimenti, percorsi/fasi/quorum/promemoria/escalation/ribilanciamento condizionali per le revisioni, flussi di panoramica/analisi delle revisioni, conferme di lettura della casella personale e sincronizzazione multi-istanza della selezione su Redis (`createRedisLiveEditBus`). I [workspace di ricerca Prism](../frontend/prism/research.md) aggiungono `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, equazioni/tabelle visuali TipTap e `useKnowledgeNavigation`. |
| Mappare le selezioni DOM al sorgente Markdown e tracciare alternative per dimostrazioni matematiche | `@omnitron-dev/lumen-ast` aggiunge `projectTextRange` per la proiezione esatta UTF-16 da sorgente a testo ([Creazione contenuti](../lumen/authoring.md#programmatic-ast-and-ui)), e `@omnitron-dev/lumen` aggiunge le pubblicazioni matematiche `CorpusGraph` e il ricalcolo del supporto multi-dimostrazione ([Panoramica di Lumen](../lumen/overview.md#mathematical-publications)). |
| Svuotare la cache obsoleta alla revoca dell'accesso | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) svuota sia le voci di query normali che infinite e `keepPreviousData` in caso di risposte definitive 401/403 e annulla le letture in sospeso su `setError`; `@omnitron-dev/netron-browser/middleware` (e `@omnitron-dev/prism/netron`) esportano `errorStatus` insieme a `isAuthError`. |
| Gestire avvisi, flussi, container, tracce e dashboard in [Console](../omnitron/console.md) | Casella unificata delle notifiche per avvisi e flussi (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` e `ReviewDialog` di Prism), guardie di revisione ottimistiche sulle regole di avviso (`expectedRevision`), associazione `expectedContainerId` per le azioni sui container, navigazione da log a tracce, ricerca di progetti e pipeline, scadenza della readiness obsoleta e modifica delle dashboard da tastiera. |

## Novità nella versione 0.4.40 {#release-0-4-40}

| Attività | Cosa verificare |
| --- | --- |
| Esaminare backup e ambito del workspace in [Console](../omnitron/console.md#backups) | La barra laterale e la palette dei comandi raggruppano le attività di controller e progetto in cinque sezioni. La nuova pagina **Backup** (`/backups`) mostra copertura, record di archivio ricercabili e ricevute delle operazioni. La modifica della destinazione SSH di un nodo cancella le credenziali precedenti e richiede una selezione esplicita. |
| Ricaricare un modulo Lua di un gateway locale | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) verifica una modifica `lua/*.lua` tra due commit Git rispetto ai file montati attivi e controlla i worker OpenResty sostitutivi preservando il container. |
| Ripristinare un caricamento diretto su gateway rifiutato | Il destinatario scrive gli archivi in ingresso con l'account di servizio registrato (`0600`) e convalida l'identità del file prima della pubblicazione. La [preparazione del gateway](../omnitron/releases.md#prepare-gateway) supporta un singolo nuovo tentativo solo statico soggetto a revisione dopo un rifiuto. |
| Riprendere un passaggio di consegne del backend interrotto | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) ispeziona in sola lettura un'attivazione interrotta. Le installazioni utente gestite su macOS verificano la supervisione scaricata e supportano [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) dopo l'uscita di una sorgente ripristinata. |
| Limitare lo spegnimento controllato in [Titan](../titan/application/shutdown.md#appstop-options) | `app.stop({ timeout })` diretto condivide un'unica scadenza monotonica tra drain, hook, attività di spegnimento, rilascio delle risorse, arresto di Netron e handler di pulizia. |
| Mantenere prevedibili focus e scorrimento nell'interfaccia | [`MobileSidenav` di Prism](../frontend/prism/layouts.md#behaviour) chiude il proprio drawer e rilascia focus trap e blocco dello scorrimento quando subentra la vista desktop. Il [grafo della conoscenza](../frontend/prism/components.md#knowledgegraph) etichetta la finestra di dialogo espansa dal suo titolo e restituisce il focus al pulsante Espandi. Le [schede Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantengono attivi i pannelli con focus durante l'idratazione e rinviano la chiusura del pannello durante la pressione del puntatore. |

## Novità nella versione 0.4.39 {#release-0-4-39}

| Attività | Cosa verificare |
| --- | --- |
| Eseguire il commit di un [batch di eventi Titan](../titan/modules/events.mdx#transactions) | Il commit ora attende ogni conferma e si arresta in caso di errore. Usa ciascun batch una sola volta e riconcilia gli effetti precedenti. |
| Mantenere aperto il lavoro non salvato | Gli [avvisi di aggiornamento di Prism](../frontend/prism/components.md#update-notices) distinguono una nuova build da un caricamento di risorsa non riuscito. [Console](../omnitron/console.md#publishing-console-updates) propone un ricaricamento mantenendo aperti gli editor. |
| Diagnosticare un riavvio | Usa la [generazione di avvio](../omnitron/console.md#which-launch) quando leggi lo stato di readiness. La cronologia dei log può estendersi su più riavvii. Il rifiuto dell'accesso cancella gli snapshot interessati. |
| Migliorare il first paint | I [layout di Lumen](../lumen/this-site.md#client-asset-url) possono precaricare un font con fingerprint e condividere URL CSS identici. Prism posiziona la pagina attiva nella barra laterale prima dell'attivazione. |
| Verificare un branch più recente | [Fissa entrambe le revisioni sorgente](../omnitron/releases.md#published-source) per un singolo aggiornamento. Il checkout registrato rimane invariato. |
| Verificare prove infrastrutturali precedenti | I [controlli sui mount](../omnitron/backend-handoff.md#historical-mounts) possono convalidare una ricevuta storica completa utilizzando la stessa osservazione Docker. La distribuzione nativa ripartisce il budget tra convalida ed estrazione dell'archivio. |

## Novità nella versione 0.4.38 {#release-0-4-38}

| Attività | Modifica |
| --- | --- |
| Installare pacchetti | Workstation e CI possono [scaricare pacchetti senza login](../getting-started/package-registry.md). La pubblicazione richiede comunque il publisher gestito. |
| Confermare la consegna locale degli eventi | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) consente al producer di attendere i listener immediati prima di contrassegnare un elemento outbox come consegnato. I consumer devono comunque gestire i duplicati. |
| Aggiornare un gateway | Una [modifica del gateway](../omnitron/releases.md#prepare-gateway) revisionata può preparare un modulo Lua OpenResty esistente su host compatibili. La revisione copre i worker in esecuzione, entrambi gli alberi e la release di ritorno. |
| Valutare un avvio non riuscito | Il percorso di deployment mantenuto verifica risultati freschi delle probe HTTP. Rilevare più volte lo stesso errore memorizzato nella cache non può autorizzare un rollback. |
| Ripristinare la pubblicazione | Se manca solo la release GitHub, [verifica il workspace di rilascio originale](./contributing.md#browser-approval-for-a-package-batch) prima di ripararlo. |

## Modifiche recenti per attività {#recent-changes}

- **0.4.37** ha reso la preservazione dell'infrastruttura il comportamento predefinito per gli aggiornamenti dello stack Xec. I gateway diretti esistenti possono preparare i nuovi asset statici prima del passaggio. Controlla prima l'[ammissione della release](../omnitron/releases.md).
- **0.4.35–0.4.36** hanno aggiunto una transizione SDK del registry revisionata e la preparazione di uno snapshot di rollback mentre le applicazioni continuano a essere eseguite.
- **0.4.32** ha aggiunto in Lumen la copia del sorgente accessibile da tastiera. Netron React ha aggiunto la rimozione delle query e lo svuotamento della cache per le viste montate.

## Novità nella versione 0.4.17 {#release-0-4-17}

| Area | Cosa cambia per te |
| --- | --- |
| Ripristino dell'accesso | Il proprietario di un'installazione può registrare una passkey e conservare codici monouso offline. Un'applicazione associata può quindi sostituire la password del proprietario e revocare le sessioni precedenti. [Ripristino del proprietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK del progetto | Una release può richiedere archivi SDK inclusi nel repository dell'applicazione. Dopo lo sviluppo locale, ripristina quella distribuzione con `omnitron sdk vendored` e verifica i file installati con `omnitron sdk status`. [Selezione dell'SDK](../omnitron/releases.md) |
| Object storage | Le copie S3 preservano le chiavi contenenti caratteri Unicode, spazi ed escape percentuali letterali. [Operazioni di storage](../titan/modules/storage.md#operations) |

## Novità nella versione 0.4.16 {#release-0-4-16}

| Area | Cosa cambia per te |
| --- | --- |
| Deployment remoti | Quando cade una connessione, il controller può utilizzare il risultato di avvio del nodo ricevente e i file verificati per riprovare. Un avvio parziale segnala le applicazioni già online. [Ripristino del deployment](../omnitron/releases.md) |
| Documentazione | Lumen preserva le intestazioni delle tabelle e l'allineamento delle colonne tra HTML, Markdown e PDF. I commenti nel codice restano leggibili in entrambi i temi. I breadcrumb seguono il tema attivo fin dalla prima pagina renderizzata. [Lumen](../lumen/architecture.md) |
| Applicazioni React | Prism mantiene lo stato dei componenti figli quando viene ricostruita una lista di provider. Netron isola le sessioni in memoria predefinite per client e rispetta lo storage esplicito del browser nel proprio client React e provider di autenticazione. [Netron per React](../frontend/netron/multi-backend.md) |
| Notifiche | La chiusura di Rotif durante l'avvio rilascia i publisher in attesa. Le sottoscrizioni multi-processo preservano i pattern completi dei canali. [Notifiche Titan](../titan/modules/notifications.mdx) |

## Novità nella versione 0.4.15 {#release-0-4-15}

| Se vuoi… | Inizia qui |
| --- | --- |
| Lavorare con più agenti in un progetto | Crea una room, scegli un lead e collega gli adapter locali. I membri possono condividere note e prendere in carico incarichi. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizzare un'operazione | Disegna un flusso, visualizza l'anteprima di un evento di esempio e rivedi la revisione successiva prima dell'attivazione. Un altro controller registrato può ricevere una bozza inattiva per la propria revisione. [Flussi di eventi](../omnitron/flows.md) |
| Scoprire perché un nodo ha generato un avviso di storage | Ispeziona in Console le osservazioni RAID e NVMe del nodo Linux segnalante. [Integrità dello storage dell'host](../omnitron/diagnostics.md#host-storage-health) |
| Costruire un sito di documentazione | Lumen cede il controllo tra le pagine durante il rendering parallelo e può servire una generazione pubblicata senza caricare il proprio renderer. [Rendering di un corpus di grandi dimensioni](../lumen/architecture.md#rendering-a-large-corpus) |

La release include anche aggiornamenti del controller, conservazione delle release, Netron React e Prism. Per l'elenco completo e le release precedenti, consulta il [changelog del repository](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Associare un'installazione al relativo codice sorgente {#versioning-policy}

1. Verifica il pacchetto installato con `npm ls @omnitron-dev/titan`, oppure sostituiscilo con il pacchetto usato dalla tua applicazione.
2. Apri il tag Git corrispondente. I suoi manifest dichiarano i runtime supportati e gli intervalli delle peer dependency.
3. Per le modifiche descritte come **main**, controlla il commit indicato prima di farvi affidamento. **Proposta di progettazione** identifica una specifica con lavoro ancora da implementare.

### Allineamento delle versioni dei pacchetti {#per-package-versioning}

Il workflow di rilascio di Xec promuove le note redatte in **Unreleased** nella sezione versionata durante la preparazione di una release. Il repository utilizza un'unica versione di rilascio per l'intero set pubblicato. Progetti indipendenti come Xec e Kysera hanno una propria cronologia dei rilasci. [Processo di rilascio](./contributing.md#release-process)

### Compatibilità pre-1.0 {#pre-10-exception}

Una release minor pre-1.0 può modificare i contratti pubblici. Verifica insieme client e server quando aggiorni servizi distribuiti in modo indipendente.

## Pianificare un aggiornamento {#upgrade-guides}

Leggi le voci intermedie del changelog, fissa il grafo delle dipendenze ed esercita i percorsi utilizzati dal tuo progetto. Un aggiornamento del runtime richiede anche una build applicativa compatibile e un percorso di ripristino testato. [Compatibilità](../reference/compatibility.md) · [Aggiornamenti del runtime](../omnitron/cli.md#local-runtime-updates)

### Identificare le breaking change {#breaking-change-communication}

Confronta i due changelog dei tag, le dichiarazioni pubbliche e le note di migrazione per i percorsi utilizzati dalla tua applicazione. Le [guide alla migrazione](../titan/migrations/index.md) descrivono transizioni specifiche e identificano le proposte di progettazione.

### Verificare il supporto {#support-windows}

Per i requisiti di runtime, consulta [Compatibilità](../reference/compatibility.md). La [policy di sicurezza](./security.md#supported-versions) indica le linee di rilascio supportate per le segnalazioni di vulnerabilità.

## Seguire i rilasci {#subscribe-to-releases}

### Date di pubblicazione {#release-cadence}

Usa il tag Git per datare un rilascio. Il [registro dei pacchetti](../getting-started/package-registry.md) registra l'orario di importazione per gli archivi migrati. Controlla la versione esatta e l'integrità del pacchetto quando confronti i rilasci.

GitHub mette a disposizione l'[archivio dei rilasci](https://github.com/omnitron-dev/omni/releases) e il [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Per verificare un pacchetto in autonomia, esegui `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Riferimenti correlati {#see-also}

Trova un pacchetto in base al suo ruolo nell'[indice dei pacchetti](../reference/packages.md), oppure ispeziona un simbolo pubblico nell'[indice delle API](../reference/api-index.mdx).
