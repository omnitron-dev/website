---
sidebar_position: 3
id: "pl/community/changelog"
slug: "/pl/docs/community/changelog"
title: "Informacje o wydaniach"
description: "Co trafiło do Omnitron, gdzie znaleźć odpowiadający kod źródłowy i jak zaplanować aktualizację."
locale: "pl"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# Informacje o wydaniach {#release-notes}

[Indeks API](../reference/api-index.mdx) obejmuje 35 pakietów w
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46).
Ta strona wyróżnia zmiany mające wpływ na konfigurację, kod aplikacji i operacje.
Pełną historię każdego wydania znajdziesz w [pełnym dzienniku zmian](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Co trafiło do wersji 0.4.46 {#where-to-find-release-notes}

| Obszar | Co sprawdzić |
| --- | --- |
| Utrwalanie ograniczonych zatwierdzeń pamięci masowej i uzgadnianie przerwanych zadań | [`openStorageJournal` i `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) w `@omnitron-dev/omnitron/storage-batch` pozwalają zaufanym harmonogramom utrwalać ograniczone zatwierdzenia zabezpieczone HMAC (domyślnie `1024` wpisów, limit `25.75 MiB`, `StorageJournalFullError`), rezerwować współdzieloną pojemność z `observedSettlement: true` i świeżym rozliczeniem po zapisie (`settleStorage({ ticket, outcome, snapshot })`), weryfikować bieżącego właściciela przed rozliczeniem, zachować możliwość rozliczenia, jeśli dostęp wygaśnie przy końcowym odczycie potwierdzenia, oraz wznawiać przerwane zadania według identyfikatora biznesowego (`reconcile`). Wymaga prywatnego katalogu POSIX `0700` oraz trybu obronnego `node:sqlite` (przetestowana baza: Node.js `24.13.0`, [zgodność](../reference/compatibility.md)). |
| Ochrona rezerw hostów wirtualnych podczas zbierania metryk i ograniczanie zapytań Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) sprawdza katalogi główne pamięci masowej `vm` i `backing` oraz odejmuje nierozliczone rezerwacje przed otwarciem transakcji zapisu metryk w PostgreSQL (zachowując dodatkową rezerwę `1/16`, gdy retencja nadal działa), dostosowuje częstotliwość archiwizacji z histerezą `3×`/`2×` (`60 s` pod obciążeniem, `5 s` dla współbieżnych pobrań `/metrics` przy dużym zapasie miejsca), czysto raportuje `sampledOut` w [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) bez ostrzeżenia i wyklucza wskaźniki zapytań eksportera z `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) dodaje `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, ograniczony czas oczekiwania ponownych prób automatycznego opróżniania bufora do `flushInterval` oraz `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Przypinanie docelowych lokalizacji S3 i wymuszanie jednoznacznych potwierdzeń zapisu/usunięcia w `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) dodaje `S3Destination`, `S3Adapter.createVerified` i `assertDestination`, aby przed każdym żądaniem i ponowieniem przypiąć bucket, jawny origin HTTP/HTTPS, region oraz tryb adresowania; dodaje [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` przy niejednoznacznych błędach po wysłaniu, `S3PutAcknowledgementError` przy braku lub pustym nagłówku ETag); oraz wymusza ścisłe rozliczanie kluczy 1 do 1 w ramach partii w [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Rozdzielenie początkowych odczytów, odświeżeń i pustych stron w `AdminDataTable` w Prism | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) dodaje opcjonalne właściwości `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` i `paginationLabels.previousPage`: utrzymuje oczekujące strony w stanie neutralnym, ukrywając przedwczesne sumy, blokuje edycję potwierdzonych wierszy za pomocą `inert` oraz blokowania portali w fazie przechwytywania podczas odświeżania (z zachowaniem `Tab`/`Escape`), wymaga od wywołujących wyczyszczenia wierszy i przełączenia w tryb `loading` przy zmianie zapytania lub zakresu oraz zachowuje nawigację wstecz `Previous page` na pustych dalszych stronach. |
| Weryfikacja commitów konsumenta SHA-1/SHA-256 i zachowanie łatki wycofania Prism przy pierwszym przejściu | [Przejścia SDK i `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) weryfikują pełne identyfikatory obiektów Git konsumenta zarówno w SHA-1 (40 znaków hex), jak i SHA-256 (64 znaki hex), zachowując commity frameworka w SHA-1; pierwsze przejście rejestru o określonym zakresie bez wcześniejszego potwierdzenia SDK może zachować jedną dokładną zatwierdzoną łatkę `@omnitron-dev/prism` na potrzeby wycofania (`plan.before.rollbackPatch` oraz [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) w `@omnitron-dev/omnitron/source-layout`), a wpisy pakietów w pliku blokady zawierające wyłącznie sumę kontrolną integralności są jawnie modelowane. |

## Co trafiło do wersji 0.4.45 {#release-0-4-45}

| Obszar | Co sprawdzić |
| --- | --- |
| Wzmocnienie przyjmowania do lokalnej pamięci masowej, natywnych sond i odzyskiwania Dockera | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) oraz [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) ograniczają współbieżny wzrost dysku i MinIO za pomocą trwałych rezerwacji kontrolera; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) sprawdzają zamontowane wolumeny na żądanie; natywne sondy Dockera (`probe-unverified`) oraz w Console **Check space** / **Not ready** weryfikują świeże kontrole stanu kontenerów; lokalne odzyskiwanie Dockera po kodzie wyjścia 255 oraz [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) przywracają bramy checkoutu. |
| Dodanie polityki pojemności klastra, wstrzymań rozmieszczania Fleet i ulepszeń przepływów w Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) i [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) obliczają budżety replik i wstrzymują aktualizacje kroczące przed przekroczeniem pojemności rezerwowej. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) zarządzają wstrzymaniami rozmieszczania dla dokładnych punktów końcowych (`OmnitronFleet`: 9 metod). [Console](../omnitron/console.md) dodaje zwijane grupy panelu **By project**, zakładkowane linki `?tab=` w Settings i Backups, współdzielony czytnik historii metryk, **Replica capacity**, **Remove registration**, zakresowe **Releases → Prune** ze skrótami przeglądu oraz izolację wersji roboczych Studio na poziomie konwersacji. |
| Ujednolicenie wdrożeń bezobsługowych, bezpośrednich aktualizacji systemu Linux i ponownej atestacji SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) i `xec update host-auto` koordynują bezpośrednie podmiany systemów Linux na zimno A→C (w tym systemd 249 oraz odzyskiwanie `observe-prepare`/`observe` przez `service system-preview` i `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) i `sdk status --explain` potwierdzają uruchomienia z zachowaniem stanu i modyfikacje `staticCheckoutFiles` na potwierdzeniach APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) waliduje przygotowane lokalne migracje wydań, a `--add-application` / `--return-expansion` umożliwiają odwracalne rozszerzenia pojedynczych aplikacji. |
| Zaostrzenie przełączania awaryjnego, limitów czasu, strumieni, metryk, pamięci masowej i PM w Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) domyślnie wykonuje teraz jedną próbę i wymaga `hints.idempotent: true` dla danego wywołania, aby włączyć przełączanie awaryjne; dodaje `setBackendDraining`, `hints.signal` i `getBackendCallFailure`. Transporty HTTP wymuszają limity czasu `min(requestTimeout, hints.timeout)` za pomocą `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) dodaje tokeny odczytu ES256 o zakresie ograniczonym do metody, [`PreparedWork`](../titan/application/shutdown.md) kontroluje `activation: 'after-ready'`, a [`checkResponseCompatibility`](../titan/validation/contracts.md) sprawdza kolejność wdrażania. [`titan-metrics`](../titan/modules/metrics.mdx) dodaje ograniczone `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, limity etykiet przed buforowaniem oraz wzmocnione uprawnienia `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) naprawia propagację błędów `S3Adapter.exists()` oraz dodaje `AbortSignal` i `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implementuje `heartbeat.maxMissed` oraz przekazanie niepotwierdzonego uruchomienia procesu; [`titan-notifications`](../titan/modules/notifications.mdx) dodaje `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) zamyka samodzielny Redis należący do modułu podczas niszczenia. |
| Potwierdzanie subskrypcji Netron, rewizje odczytów oraz wzmocnienie Prism/Lumen | [`netron-react`](../frontend/netron/react.md) dodaje `QueryRead` (`lastReadRevision`, `isReadConfirmed`), pasywnych wyłączonych obserwatorów `useQuery` bez `queryFn` oraz potwierdzone natywne subskrypcje WebSocket `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) dodaje opróżnianie nazwanych backendów, `HttpRefusalError`, pozycyjne ramkowanie `WebSocketPeer` oraz wzmocniony wybór lidera między kartami (przekazanie przy `pagehide`/`freeze`, sygnały heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) ogranicza domyślne ponowienia HTTP do bezpiecznych metod (`GET`/`HEAD`/`OPTIONS`) i odrzuca nieczytelne odpowiedzi JSON, re-eksportuje `EmptyConfig`/`DashboardBlockLabels` z `/blocks`, dodaje `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, responsywne `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` i `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) waliduje kotwice wyszukiwania i sygnalizuje brakujące tłumaczenia rozdziałów (`resolveSearchSelection`). |

## Co trafiło do wersji 0.4.44 {#release-0-4-44}

- Wersja **0.4.44** wprowadziła ograniczone lokalne rezerwacje wsadowe pamięci masowej (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, ponawianie żądań HTTP w Prism wyłącznie dla bezpiecznych metod, potwierdzone natywne subskrypcje WebSocket oraz rewizje `QueryRead`. Wersja **0.4.45** ukończyła bezpośrednią ścieżkę wdrażania Linux A→C, przygotowane lokalne migracje wydań (`infra migrate --release --ledger`), potwierdzenia SDK oparte na UUID woluminu APFS w macOS, grupowanie **By project** oraz diagnostykę **Check space** / **Not ready** w Console, a także zaktualizowała przypięte wersje przestrzeni roboczej do pnpm `12.31.0`, Xec `^0.13.11` i Kysera `0.10.8`.

## Co nowego w wersji 0.4.43 {#release-0-4-43}

| Obszar | Co sprawdzić |
| --- | --- |
| Wzmocnienie kontroli kondycji JSON-RPC Dockera i poświadczeń sond | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) dodaje opcjonalne pola `boundedProbe`, `requireResult`, `probeNetrcFile` oraz `probeNetrcAuth` (`'basic' \| 'digest'`), powiązane z [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) raportuje `startedAt` oraz `healthCheck` (`{ completedAt, exitCode }`) odfiltrowane do bieżącego uruchomienia kontenera. |
| Ograniczenie czasowe bramek wydań, zrównoleglenie retencji SDK i śledzenie punktów odniesienia rejestru | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) określa limity czasu na bramkę (`1..1440` min, domyślnie `120` min) powiązane z Git i ponownie sprawdzane przed każdą bramką. Retencja SDK kopiuje i wylicza skróty równolegle z odświeżaniem postępu co 2 sekundy, [`sdk status --stack`](../omnitron/cli.md#development-sdk) weryfikuje łańcuchy zaakceptowanych aktualizacji `local-sync` (`registrySdk`), a [przekazania backendu](../omnitron/backend-handoff.md#replace-the-backend) weryfikują zarówno artefakty kandydata i wycofania (rollback), jak i punkty kontrolne `prepareBinding` guardiana. |
| Komponowanie narzędzi Lumen MCP i anulowanie nieaktualnego podświetlania oraz skanów | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) dołącza narzędzia i zasoby Lumen do instancji `McpServer` zarządzanej przez aplikację, z limitem 128 elementów na narzędzie i atomowym wycofywaniem konfliktów. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) akceptuje `{ signal }`, `CodeBlock` przerywa zastąpione podświetlenia i zwija nieostylowane końcówki, `DocumentCode` odświeża się przyrostowo, a [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) przerywa anulowane skany SQL na granicach stron. |
| Zaostrzenie gwarancji pamięci podręcznej, kondycji, bazy danych, harmonogramu i zdarzeń w Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) łączy współbieżne sprawdzenia z pamięci podręcznej w ramach generacji i izoluje porzucone sondy sterowników DB/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) odgradza zagnieżdżone i obce transakcje oraz ogranicza ponowienia finalizacji PostgreSQL do bezpośrednich błędów `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) dodaje `context.preventRetry()`, `observerTimeout` oraz `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) dodaje `getL2TagStats()`, zapisy przepełnienia wyłącznie do L1 przy 50 000 par tagów, `IL2CacheAdapter.expiresAt`, zserializowany zapis zwrotny (write-back) z bezwzględnymi terminami oraz izolację dekoratorów. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) tworzy migawkę potwierdzonych odbiorców po interceptorach `before` i weryfikuje zgodność wersji `@omnitron-dev/eventemitter`. |
| Izolacja wrażliwych odczytów w przeglądarce i wzmocnienie transportów Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (oraz `useNetronSensitiveQuery` w `@omnitron-dev/prism/netron`) synchronicznie czyści prywatne dane przy zdarzeniu `pagehide`, ukryciu karty lub opcjonalnie utracie fokusu okna i nie trafia do dehydratacji SSR. Domyślny [`RetryManager`](../frontend/netron/errors.md#retry-classification) wymaga teraz `idempotent: true` dla HTTP `429`, ponowienie uwierzytelniania HTTP wymaga `preRpc401` lub `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) wymuszają dolne progi `Retry-After`, a [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) ładują leniwie wyłącznie skonfigurowany transport. |
| Odchudzenie paczek tras Prism i poprawa dostępności | Prism dodaje dziewięć dedykowanych podścieżek, w tym wymuszone LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), neutralne serwerowo [`/update-monitor`](../frontend/prism/components.md#update-notices) i [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) oraz [`/components/emoji`](../frontend/prism/components.md#content); dodaje [`ComparisonScale`](../frontend/prism/components.md#table) i [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); a także ładuje na żądanie MapLibre, PMTiles i pola `DateRangePicker`. |

## Co nowego w wersji 0.4.42 {#release-0-4-42}

- Lumen aplikuje style wyrenderowane po stronie serwera, zanim współdzielone komponenty zainicjują swoje pamięci podręczne. Interaktywne przykłady nadal ładują się na żądanie.
- Netron React i Prism mogą współdzielić współbieżne odczyty w ramach jawnie określonego zakresu dostępu. Titan raportuje liczniki dopuszczeń i monitoruje okna ponowień.
- Administratorzy mogą osobno resetować metryki i logi operacyjne w CLI lub Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Sprawdź zmianę lokalnego gatewaya po zimnym starcie bez uruchamiania aplikacji. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Co nowego w wersji 0.4.41 {#release-0-4-41}

| Zadanie | Co sprawdzić |
| --- | --- |
| Przećwiczenie addytywnej migracji PostgreSQL z niezależnym właścicielem danych | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) oraz `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) weryfikują obecne, kandydujące oraz kompatybilne wydania powrotne względem dedykowanego właściciela danych PostgreSQL (`OmnitronPreservedDataOwner`) z izolacją zapisujących, kontrolą partycji miesięcznych i trwałymi potwierdzeniami odzyskiwania. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) przygotowuje powrót do procedury obsługi z tym samym SDK, a `reviewRegistryCliRelease` weryfikuje historyczne programy migracji z rejestru. |
| Wykonywanie operacji PostgreSQL online między zatwierdzonymi migracjami | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) dodaje wywołania zwrotne `afterMigration` i `afterMigrationPrefix` współdzielące jedną sesyjną blokadę doradczą (advisory lock), pożyczonego klienta `MigrationSqlClient`, pożyczoną instancję Kysely `db` oraz `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` aplikuje prefiks włącznie z celem. |
| Współpraca nad dokumentami na żywo i ustrukturyzowanymi przepływami recenzji | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) rozszerza `LumenService` do 38 metod RPC w 14 migracjach (`lumen_001`–`lumen_014`): edycje zakresów ze wznawianymi kursorami, historia wersji i przywracanie, zakotwiczone dyskusje i wzmianki, sugestie, warunkowe ścieżki recenzji, etapy, kwora, przypomnienia, eskalacje i równoważenie obciążenia, strumienie przeglądu i analityki recenzji, potwierdzenia odczytu w osobistej skrzynce odbiorczej oraz wieloinstancyjna synchronizacja zaznaczenia przez Redis (`createRedisLiveEditBus`). [Przestrzenie badawcze Prism](../frontend/prism/research.md) dodają komponenty `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, wizualne równania i tabele TipTap oraz `useKnowledgeNavigation`. |
| Mapowanie zaznaczeń DOM na źródło Markdown i śledzenie alternatywnych dowodów matematycznych | `@omnitron-dev/lumen-ast` dodaje `projectTextRange` do dokładnej projekcji UTF-16 między źródłem a tekstem ([Tworzenie treści](../lumen/authoring.md#programmatic-ast-and-ui)), a `@omnitron-dev/lumen` dodaje publikacje matematyczne `CorpusGraph` oraz ponowne przeliczanie wsparcia wielodowodowego ([Przegląd Lumen](../lumen/overview.md#mathematical-publications)). |
| Czyszczenie nieaktualnej pamięci podręcznej po cofnięciu dostępu | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) czyści zarówno zwykłe, jak i nieskończone wpisy zapytań oraz `keepPreviousData` przy końcowych odpowiedziach 401/403 i anuluje oczekujące odczyty przy `setError`; `@omnitron-dev/netron-browser/middleware` (oraz `@omnitron-dev/prism/netron`) eksportują `errorStatus` obok `isAuthError`. |
| Przegląd i triaż alertów, przepływów, kontenerów, śladów i pulpitów w [Console](../omnitron/console.md) | Ujednolicona skrzynka powiadomień o alertach i przepływach (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` i `ReviewDialog` w Prism), optymistyczne strażniki rewizji w regułach alertów (`expectedRevision`), powiązanie `expectedContainerId` dla akcji na kontenerach, nawigacja z logów do śladów (Logs-to-Traces), wyszukiwanie projektów i potoków, wygasanie nieaktualnego stanu gotowości oraz edycja pulpitów z klawiatury. |

## Co nowego w wersji 0.4.40 {#release-0-4-40}

| Zadanie | Co sprawdzić |
| --- | --- |
| Przegląd kopii zapasowych i zakresu przestrzeni roboczej w [Console](../omnitron/console.md#backups) | Pasek boczny i paleta poleceń grupują zadania kontrolera i projektu w pięciu sekcjach. Nowa strona **Kopie zapasowe** (`/backups`) pokazuje pokrycie, przeszukiwalny rejestr archiwów oraz potwierdzenia operacji. Edycja docelowego adresu SSH węzła czyści wcześniejsze poświadczenia i wymaga jawnego wyboru. |
| Przeładowanie lokalnego modułu Lua w gatewayu | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) weryfikuje jedną zmianę `lua/*.lua` między dwoma commitami Git względem zamontowanych plików na żywo oraz sprawdza zamienne procesy robocze OpenResty bez zatrzymywania kontenera. |
| Odzyskanie po odrzuconym bezpośrednim przesłaniu do gatewaya | Odbiorca zapisuje przesyłane archiwa pod przypisanym kontem usługi (`0600`) i sprawdza tożsamość pliku przed publikacją. [Przygotowanie gatewaya](../omnitron/releases.md#prepare-gateway) obsługuje pojedyncze, zweryfikowane ponowienie wyłącznie dla plików statycznych po odrzuceniu. |
| Wznowienie przerwanego przekazania backendu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) bada przerwaną aktywację w trybie tylko do odczytu. Zarządzane instalacje użytkownika w systemie macOS weryfikują wyładowany nadzór i obsługują [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) po zakończeniu działania przywróconego źródła. |
| Ograniczenie czasowe łagodnego zamykania w [Titan](../titan/application/shutdown.md#appstop-options) | Bezpośrednie wywołanie `app.stop({ timeout })` współdzieli jeden monotoniczny termin dla opróżniania żądań, hooków, zadań zamykania, zwalniania zasobów, zatrzymania Netron i procedur czyszczących. |
| Przewidywalne zachowanie fokusu i przewijania w UI | [`MobileSidenav` w Prism](../frontend/prism/layouts.md#behaviour) zamyka szufladę oraz zwalnia pułapkę fokusu i blokadę przewijania, gdy kontrolę przejmuje widok desktopowy. [Graf wiedzy](../frontend/prism/components.md#knowledgegraph) nadaje etykietę rozwiniętemu oknu dialogowemu na podstawie tytułu i przywraca fokus na przycisk Rozwiń. [Karty Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) utrzymują aktywne panele z fokusem podczas hydracji i odraczają zwijanie panelu podczas naciśnięcia wskaźnika. |

## Co nowego w wersji 0.4.39 {#release-0-4-39}

| Zadanie | Co sprawdzić |
| --- | --- |
| Zatwierdzenie [paczki zdarzeń Titan](../titan/modules/events.mdx#transactions) | Zatwierdzenie czeka teraz na każde potwierdzenie i zatrzymuje się w razie błędu. Każdej paczki należy użyć raz i uzgodnić wcześniejsze efekty. |
| Zachowanie otwartej niezapisanej pracy | [Powiadomienia o aktualizacjach Prism](../frontend/prism/components.md#update-notices) odróżniają nową kompilację od nieudanego wczytania zasobu. [Console](../omnitron/console.md#publishing-console-updates) oferuje przeładowanie przy zachowaniu otwartych edytorów. |
| Diagnozowanie restartu | Podczas odczytu stanu gotowości używaj [generacji uruchomienia](../omnitron/console.md#which-launch). Historia logów może obejmować kolejne restarty. Odmowa dostępu czyści powiązane migawki. |
| Poprawa pierwszego wyrenderowania | [Układy Lumen](../lumen/this-site.md#client-asset-url) mogą wstępnie ładować czcionkę z odciskiem palca w nazwie i współdzielić identyczne adresy URL arkuszy CSS. Prism ustawia aktywną stronę w pasku bocznym przed aktywacją. |
| Przegląd nowszej gałęzi | [Przypnij obie rewizje źródłowe](../omnitron/releases.md#published-source) dla pojedynczej aktualizacji. Zarejestrowana kopia robocza pozostaje na miejscu. |
| Weryfikacja wcześniejszych dowodów infrastruktury | [Sprawdzenia montowań](../omnitron/backend-handoff.md#historical-mounts) mogą walidować kompletne historyczne potwierdzenie przy użyciu tej samej obserwacji Dockera. Natywne dostarczanie budżetuje zarówno walidację archiwum, jak i rozpakowywanie. |

## Co nowego w wersji 0.4.38 {#release-0-4-38}

| Zadanie | Zmiana |
| --- | --- |
| Instalacja pakietów | Stacje robocze i środowiska CI mogą [pobierać pakiety bez logowania](../getting-started/package-registry.md). Publikacja nadal wymaga zarządzanego publikatora. |
| Potwierdzanie lokalnego dostarczania zdarzeń | Funkcja [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) pozwala producentowi zaczekać na bezpośrednich odbiorców przed oznaczeniem elementu skrzynki nadawczej jako dostarczonego. Konsumenci nadal muszą obsługiwać duplikaty. |
| Aktualizacja bramy | Przejrzana [zmiana bramy](../omnitron/releases.md#prepare-gateway) umożliwia przygotowanie jednego istniejącego modułu OpenResty Lua na zgodnych hostach. Przegląd obejmuje działające procesy robocze, oba drzewa oraz wydanie powrotne. |
| Ocena nieudanego uruchomienia | Zachowana ścieżka wdrożenia sprawdza aktualne wyniki sond HTTP. Wielokrotne odczytanie tego samego błędu z pamięci podręcznej nie może autoryzować wycofania zmian. |
| Odzyskiwanie publikacji | Jeśli brakuje wyłącznie wydania w serwisie GitHub, przed jego naprawą [zweryfikuj oryginalną przestrzeń roboczą wydania](./contributing.md#browser-approval-for-a-package-batch). |

## Ostatnie zmiany według zadań {#recent-changes}

- **0.4.37** ustawiła zachowywanie infrastruktury jako domyślne zachowanie podczas
  aktualizacji stosów Xec. Istniejące bramy bezpośrednie mogą przygotowywać nowe
  zasoby statyczne przed przełączeniem. Najpierw zapoznaj się z [dopuszczaniem wydań](../omnitron/releases.md).
- **0.4.35–0.4.36** dodały przeglądane przejście na SDK z rejestru oraz przygotowywanie
  migawki wycofania bez przerywania działania aplikacji.
- **0.4.32** dodała w Lumen kopiowanie kodu źródłowego obsługiwane z klawiatury. Netron
  React zyskał usuwanie zapytań i czyszczenie pamięci podręcznej dla zamontowanych widoków.

## Co nowego w wersji 0.4.17 {#release-0-4-17}

| Obszar | Co się zmienia |
| --- | --- |
| Odzyskiwanie dostępu | Właściciel instalacji może zarejestrować klucz dostępu (passkey) i przechowywać kody jednorazowe offline. Sparowana aplikacja może wówczas zastąpić hasło właściciela i unieważnić poprzednie sesje. [Odzyskiwanie dostępu właściciela](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK projektu | Wydanie może wymagać paczek SDK zatwierdzonych w repozytorium aplikacji. Po zakończeniu lokalnego programowania przywróć tę dystrybucję za pomocą `omnitron sdk vendored` i zweryfikuj zainstalowane pliki poleceniem `omnitron sdk status`. [Wybór SDK](../omnitron/releases.md) |
| Pamięć obiektowa | Operacje kopiowania w S3 zachowują klucze zawierające znaki Unicode, spacje oraz dosłowne sekwencje ucieczki z procentem. [Operacje na pamięci masowej](../titan/modules/storage.md#operations) |

## Co nowego w wersji 0.4.16 {#release-0-4-16}

| Obszar | Co się zmienia |
| --- | --- |
| Zdalne wdrożenia | Gdy połączenie zostanie zerwane, kontroler może ponowić próbę, wykorzystując wynik uruchomienia węzła docelowego oraz sprawdzone pliki. Częściowe uruchomienie raportuje aplikacje, które działają już online. [Wznawianie wdrożeń](../omnitron/releases.md) |
| Dokumentacja | Lumen zachowuje nagłówki tabel i wyrównanie kolumn w formatach HTML, Markdown i PDF. Komentarze w kodzie pozostają czytelne w obu motywach. Ścieżka nawigacji stosuje aktywny motyw już od pierwszej wyrenderowanej strony. [Lumen](../lumen/architecture.md) |
| Aplikacje React | Prism zachowuje stan komponentów podrzędnych podczas przebudowy listy dostawców. Netron izoluje domyślne sesje w pamięci dla każdego klienta osobno i respektuje jawnie wskazany magazyn przeglądarki w kliencie React oraz dostawcy uwierzytelniania. [Netron dla Reacta](../frontend/netron/multi-backend.md) |
| Powiadomienia | Zamknięcie Rotif podczas uruchamiania zwalnia oczekujących nadawców. Subskrypcje wieloprocesowe zachowują pełne wzorce kanałów. [Powiadomienia Titan](../titan/modules/notifications.mdx) |

## Co nowego w wersji 0.4.15 {#release-0-4-15}

| Jeśli chcesz… | Zacznij tutaj |
| --- | --- |
| Pracować z kilkoma agentami w jednym projekcie | Utwórz pokój, wybierz agenta prowadzącego i podłącz lokalne adaptery. Członkowie mogą dzielić się notatkami i podejmować zadania. [Agent Studio](../omnitron/studio.md#team-room) |
| Zautomatyzować operację | Rozrysuj przepływ, wyświetl podgląd przykładowego zdarzenia i przejrzyj kolejną rewizję przed aktywacją. Inny zarejestrowany kontroler może otrzymać nieaktywny szkic do własnego przeglądu. [Przepływy zdarzeń](../omnitron/flows.md) |
| Ustalić, dlaczego węzeł zgłosił alert pamięci masowej | Sprawdź odczyty RAID i NVMe zgłaszającego węzła Linux w Console. [Stan pamięci masowej hosta](../omnitron/diagnostics.md#host-storage-health) |
| Zbudować witrynę dokumentacji | Lumen oddaje sterowanie między stronami podczas równoległego renderowania i potrafi serwować opublikowaną generację bez ładowania modułu renderującego. [Renderowanie dużego korpusu](../lumen/architecture.md#rendering-a-large-corpus) |

Wydanie obejmuje również aktualizacje kontrolera, retencję wydań, Netron React oraz Prism. Pełną listę zmian i wcześniejsze wydania znajdziesz w [dzienniku zmian repozytorium](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Dopasowywanie instalacji do źródeł {#versioning-policy}

1. Sprawdź zainstalowany pakiet poleceniem `npm ls @omnitron-dev/titan` lub podstaw nazwę pakietu używanego przez Twoją aplikację.
2. Otwórz odpowiadający tag Git. Jego manifesty deklarują obsługiwane środowiska uruchomieniowe oraz zakresy zależności równorzędnych.
3. W przypadku zmian oznaczonych jako **main** sprawdź wskazany commit przed oparciem się na nich. **Propozycja projektu** oznacza specyfikację z zadaniami wciąż wymagającymi implementacji.

### Jak powiązane są wersje pakietów {#per-package-versioning}

Przepływ wydań Xec przenosi przygotowane notatki z sekcji **Unreleased** do sekcji opatrzonej numerem wersji podczas przygotowywania wydania. Repozytorium stosuje jedną wspólną wersję wydania dla całego publikowanego zestawu. Niezależne projekty, takie jak Xec i Kysera, mają własną historię wydań. [Proces wydawniczy](./contributing.md#release-process)

### Zgodność przed wersją 1.0 {#pre-10-exception}

Wydanie podrzędne przed wersją 1.0 może zmieniać publiczne kontrakty. Podczas aktualizacji niezależnie wdrażanych usług sprawdź klienta i serwer razem.

## Planowanie aktualizacji {#upgrade-guides}

Przeczytaj wpisy w dzienniku zmian z wersji pośrednich, przypnij graf zależności i przetestuj ścieżki używane przez Twój projekt. Aktualizacja środowiska uruchomieniowego wymaga także zgodnej kompilacji aplikacji oraz przetestowanej ścieżki odzyskiwania. [Zgodność](../reference/compatibility.md) · [Aktualizacje środowiska uruchomieniowego](../omnitron/cli.md#local-runtime-updates)

### Identyfikowanie zmian niekompatybilnych wstecz {#breaking-change-communication}

Porównaj dzienniki zmian obu otagowanych wersji, deklaracje publiczne oraz notatki migracyjne dla ścieżek używanych przez Twoją aplikację. [Przewodniki migracji](../titan/migrations/index.md) opisują konkretne przejścia i wskazują proponowane rozwiązania.

### Sprawdzanie okresu wsparcia {#support-windows}

Wymagania dotyczące środowiska uruchomieniowego opisano w dokumencie [Zgodność](../reference/compatibility.md). [Polityka bezpieczeństwa](./security.md#supported-versions) wskazuje obsługiwane linie wydań na potrzeby zgłaszania podatności.

## Śledzenie wydań {#subscribe-to-releases}

### Daty publikacji {#release-cadence}

Użyj tagu Git do ustalenia daty wydania. [Rejestr pakietów](../getting-started/package-registry.md) zapisuje czas importu zmigrowanych pakietów archiwalnych. Podczas porównywania wydań sprawdzaj dokładną wersję pakietu oraz sumę kontrolną integralności.

GitHub udostępnia [archiwum wydań](https://github.com/omnitron-dev/omni/releases) oraz [kanał Atom](https://github.com/omnitron-dev/omni/releases.atom). Aby niezależnie sprawdzić pakiet, uruchom `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Powiązane materiały {#see-also}

Znajdź pakiet według jego roli w [indeksie pakietów](../reference/packages.md) lub sprawdź symbol publiczny w [indeksie API](../reference/api-index.mdx).
