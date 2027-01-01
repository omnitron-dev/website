---
sidebar_position: 3
id: "pl/community/changelog"
slug: "/pl/docs/community/changelog"
title: "Informacje o wydaniach"
description: "Co trafiło do Omnitron, gdzie znaleźć odpowiadający kod źródłowy i jak zaplanować aktualizację."
locale: "pl"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Informacje o wydaniach {#release-notes}

[Indeks API](../reference/api-index.mdx) obejmuje 35 pakietów w
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45).
Na tej stronie wyróżniono zmiany wpływające na konfigurację, kod aplikacji i operacje.
Pełną listę zmian dla każdego wydania znajdziesz w [pełnym changelogu](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Co trafiło do wersji 0.4.45 {#where-to-find-release-notes}

| Obszar | Co warto sprawdzić |
| --- | --- |
| Wzmocnienie przyjmowania pamięci lokalnej, natywnych sond i odzyskiwania Dockera | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) oraz [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) ograniczają równoczesny przyrost dysku i MinIO za pomocą trwałych rezerwacji kontrolera; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) sprawdzają zamontowane wolumeny na żądanie; natywne sondy Dockera (`probe-unverified`) oraz widoki **Check space** / **Not ready** w Console weryfikują nowe kontrole kondycji kontenerów; lokalne odzyskiwanie po kodzie wyjścia 255 Dockera oraz [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) przywracają bramy checkout. |
| Polityka pojemności klastra, blokady rozmieszczenia Fleet i ulepszenia przepływów w Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) i [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) obliczają budżety replik oraz wstrzymują aktualizacje kroczące przed przekroczeniem pojemności rezerwowej. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) zarządzają blokadami rozmieszczenia dla konkretnych punktów końcowych (`OmnitronFleet`: 9 metod). [Console](../omnitron/console.md) dodaje zwijane grupy pulpitu **By project**, linki z parametrem `?tab=` możliwe do zapisania w zakładkach w Ustawieniach i Kopiach zapasowych, współdzielony czytnik historii metryk, **Replica capacity**, **Remove registration**, zakresowe **Releases → Prune** ze skrótami przeglądu oraz izolację szkiców Studio na poziomie konwersacji. |
| Ujednolicenie wdrożeń bezobsługowych, bezpośrednich aktualizacji systemu Linux i ponownej atestacji SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) i `xec update host-auto` koordynują bezpośrednie wymiany systemowe Linux A→C na zimno (w tym systemd 249 oraz odzyskiwanie `observe-prepare`/`observe` przez `service system-preview` i `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) oraz `sdk status --explain` potwierdzają uruchomienia w trybie preserve i edycje `staticCheckoutFiles` na potwierdzeniach APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) waliduje przygotowane lokalne migracje wydań, a `--add-application` / `--return-expansion` umożliwiają odwracalne rozszerzenia dla pojedynczych aplikacji. |
| Zaostrzenie mechanizmów failover, limitów czasu, strumieni, metryk, pamięci masowej i PM w Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) domyślnie wykonuje teraz jedną próbę i wymaga flagi `hints.idempotent: true` na poziomie wywołania do przełączenia awaryjnego; dodaje `setBackendDraining`, `hints.signal` i `getBackendCallFailure`. Transporty HTTP egzekwują limity czasu `min(requestTimeout, hints.timeout)` z `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) dodaje tokeny odczytu ES256 ograniczone do metody, [`PreparedWork`](../titan/application/shutdown.md) bramkuje `activation: 'after-ready'`, a [`checkResponseCompatibility`](../titan/validation/contracts.md) sprawdza kolejność wdrażania. [`titan-metrics`](../titan/modules/metrics.mdx) dodaje ograniczoną wartość `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, budżety etykiet przed buforowaniem i zaostrzone uprawnienia `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) naprawia propagację błędów `S3Adapter.exists()` oraz dodaje `AbortSignal` i `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implementuje `heartbeat.maxMissed` i przekazanie niepotwierdzonego uruchomienia procesu; [`titan-notifications`](../titan/modules/notifications.mdx) dodaje `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) zamyka samodzielną instancję Redis należącą do modułu przy zniszczeniu. |
| Potwierdzone subskrypcje Netron, rewizje odczytu oraz wzmocnienie Prism/Lumen | [`netron-react`](../frontend/netron/react.md) dodaje `QueryRead` (`lastReadRevision`, `isReadConfirmed`), pasywnych wyłączonych obserwatorów `useQuery` bez `queryFn` oraz potwierdzony natywny WebSocket `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) dodaje drenowanie nazwanych backendów, `HttpRefusalError`, pozycyjne ramkowanie `WebSocketPeer` oraz wzmocniony wybór lidera między kartami (przekazanie przy `pagehide`/`freeze`, sygnały heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) ogranicza domyślne ponowienia HTTP do bezpiecznych metod (`GET`/`HEAD`/`OPTIONS`) i odrzuca nieczytelne odpowiedzi JSON, reeksportuje `EmptyConfig`/`DashboardBlockLabels` z `/blocks`, dodaje `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, responsywne `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` i `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) waliduje kotwice wyszukiwania i sygnalizuje brakujące tłumaczenia rozdziałów (`resolveSearchSelection`). |

## Co trafiło do wersji 0.4.44 {#release-0-4-44}

- **0.4.44** wprowadziło ograniczone rezerwacje wsadowe pamięci lokalnej (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, ponowienia HTTP w Prism wyłącznie dla bezpiecznych metod, potwierdzone natywne subskrypcje WebSocket oraz rewizje `QueryRead`. **0.4.45** ukończyło bezpośrednią ścieżkę wdrożenia Linux A→C, przygotowane lokalne migracje wydań (`infra migrate --release --ledger`), potwierdzenia SDK na bazie UUID woluminów APFS w macOS, grupowanie **By project** i diagnostykę **Check space** / **Not ready** w Console oraz zaktualizowało przypięte wersje obszaru roboczego do pnpm `12.31.0`, Xec `^0.13.11` i Kysera `0.10.8`.

## Co trafiło do wersji 0.4.43 {#release-0-4-43}

| Obszar | Co warto sprawdzić |
| --- | --- |
| Wzmocnienie kontroli kondycji Docker JSON-RPC i poświadczeń sond | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) dodaje opcjonalne pola `boundedProbe`, `requireResult`, `probeNetrcFile` i `probeNetrcAuth` (`'basic' \| 'digest'`), powiązane z [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) raportuje `startedAt` oraz `healthCheck` (`{ completedAt, exitCode }`) odfiltrowane do bieżącego wcielenia kontenera. |
| Ograniczenie bramek wydania, zrównoleglenie retencji SDK i śledzenie baz rejestru | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) ustawia limity czasu na bramkę (`1..1440` min, domyślnie `120` min) przypięte do Git i sprawdzane ponownie przed każdą bramką. Retencja SDK kopiuje i oblicza skróty równolegle z komunikatami postępu co 2 sekundy, [`sdk status --stack`](../omnitron/cli.md#development-sdk) weryfikuje łańcuchy zaakceptowanych aktualizacji `local-sync` (`registrySdk`), a [przekazania backendu](../omnitron/backend-handoff.md#replace-the-backend) weryfikują zarówno artefakty kandydujące, jak i wycofania oraz punkty kontrolne `prepareBinding` guardiana. |
| Komponowanie narzędzi MCP w Lumen i anulowanie nieaktualnego podświetlania/skanowań | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) dołącza narzędzia i zasoby Lumen do należącego do aplikacji `McpServer` z limitami 128 elementów na narzędzie i atomowym wycofywaniem konfliktów. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) akceptuje `{ signal }`, `CodeBlock` przerywa zastąpione podświetlenia i zwija nieostylowane końcówki, `DocumentCode` odświeża się przyrostowo, a [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) przerywa anulowane skanowania SQL na granicach stron. |
| Zaostrzenie gwarancji pamięci podręcznej, kondycji, bazy danych, harmonogramu i zdarzeń w Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) łączy współbieżne buforowane kontrole na generację i izoluje porzucone sondy sterowników DB/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) odgradza zagnieżdżone/obce transakcje i ogranicza ponowienia finalizacji PostgreSQL do bezpośrednich kodów `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) dodaje `context.preventRetry()`, `observerTimeout` i `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) dodaje `getL2TagStats()`, zapisy przepełnienia wyłącznie do L1 przy 50 000 par tagów, `IL2CacheAdapter.expiresAt`, zserializowany zapis zwrotny z bezwzględnymi limitami czasu oraz odgradzanie dekoratorów. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) tworzy migawkę potwierdzonych odbiorników po interceptorach `before` i weryfikuje zgodność wersji `@omnitron-dev/eventemitter`. |
| Izolacja wrażliwych odczytów w przeglądarce i wzmocnienie transportów Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (oraz `useNetronSensitiveQuery` w `@omnitron-dev/prism/netron`) synchronicznie czyści prywatne dane przy zdarzeniu `pagehide`, ukryciu karty lub opcjonalnej utracie fokusu okna i nie trafia do dehydratacji SSR. Domyślny [`RetryManager`](../frontend/netron/errors.md#retry-classification) wymaga teraz `idempotent: true` dla HTTP `429`, ponowienie uwierzytelniania HTTP wymaga `preRpc401` lub `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) egzekwują minimalne czasy z `Retry-After`, a [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) ładują leniwie wyłącznie skonfigurowany transport. |
| Odchudzenie paczek tras w Prism i poprawa dostępności | Prism dodaje dziewięć dedykowanych podścieżek, w tym [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) ze stałym kierunkiem LTR, niezależne od serwera [`/update-monitor`](../frontend/prism/components.md#update-notices) i [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) oraz [`/components/emoji`](../frontend/prism/components.md#content); dodaje [`ComparisonScale`](../frontend/prism/components.md#table) i [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); oraz leniwie ładuje na żądanie MapLibre, PMTiles i pola `DateRangePicker`. |

## Co trafiło do wersji 0.4.42 {#release-0-4-42}

- Lumen aplikuje style wyrenderowane na serwerze, zanim współdzielone komponenty zainicjują swoje pamięci podręczne. Interaktywne przykłady nadal ładują się na żądanie.
- Netron React i Prism mogą współdzielić równoczesne odczyty w ramach jawnego zakresu dostępu. Titan raportuje liczniki przyjęć i obserwuje okna ponowień.
- Administratorzy mogą osobno resetować metryki i logi operacyjne w CLI lub Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Przeglądaj lokalne zmiany bramy po zimnym starcie bez uruchamiania aplikacji. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Nowości w wersji 0.4.41 {#release-0-4-41}

| Zadanie | Co sprawdzić |
| --- | --- |
| Przetestowanie addytywnej migracji PostgreSQL z niezależnym właścicielem danych | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) oraz `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) weryfikują wydanie bieżące, kandydujące oraz kompatybilne wydanie powrotne względem dedykowanego właściciela danych PostgreSQL (`OmnitronPreservedDataOwner`) z izolacją zapisujących (writer fencing), kontrolami partycji miesięcznych i trwałymi potwierdzeniami odzyskiwania. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) przygotowuje powrót handlera dla tego samego SDK, a `reviewRegistryCliRelease` weryfikuje historyczne programy migracji rejestru. |
| Wykonywanie operacji online w PostgreSQL między zatwierdzonymi migracjami | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) dodaje wywołania zwrotne `afterMigration` oraz `afterMigrationPrefix`, współdzielące jedną sesyjną blokadę doradczą (advisory lock), pożyczony `MigrationSqlClient`, pożyczoną instancję `db` Kysely oraz `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` aplikuje domknięty prefiks migracji. |
| Współpraca nad dokumentami na żywo i ustrukturyzowane przepływy przeglądów | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) rozszerza `LumenService` do 38 metod RPC w ramach 14 migracji (`lumen_001`–`lumen_014`): edycje zakresów ze wznawialnymi kursorami, historia wersji i przywracanie, zakotwiczone dyskusje i wzmianki, sugestie, warunkowe ścieżki przeglądów, etapy, kwora, przypomnienia, eskalacje i równoważenie obciążenia, strumienie przeglądu i analityki recenzji, potwierdzenia przeczytania w osobistej skrzynce odbiorczej oraz wieloinstancyjna synchronizacja zaznaczenia przez Redis (`createRedisLiveEditBus`). [Przestrzenie badawcze Prism](../frontend/prism/research.md) dodają komponenty `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, wizualne równania i tabele TipTap oraz `useKnowledgeNavigation`. |
| Mapowanie zaznaczeń DOM na źródło Markdown i śledzenie wariantów dowodów matematycznych | `@omnitron-dev/lumen-ast` dodaje `projectTextRange` do dokładnej projekcji UTF-16 między źródłem a tekstem ([Tworzenie treści](../lumen/authoring.md#programmatic-ast-and-ui)), a `@omnitron-dev/lumen` wprowadza publikacje matematyczne `CorpusGraph` oraz ponowne przeliczanie obsługi wielu dowodów ([Przegląd Lumen](../lumen/overview.md#mathematical-publications)). |
| Czyszczenie nieaktualnej pamięci podręcznej po odebraniu dostępu | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) usuwa zarówno standardowe wpisy zapytań, jak i zapytania nieskończone (`infinite`) oraz `keepPreviousData` po ostatecznych odpowiedziach 401/403, a także anuluje oczekujące odczyty przy `setError`; `@omnitron-dev/netron-browser/middleware` (oraz `@omnitron-dev/prism/netron`) eksportują `errorStatus` obok `isAuthError`. |
| Obsługa alertów, przepływów, kontenerów, śladów i pulpitów w [Console](../omnitron/console.md) | Ujednolicona skrzynka powiadomień o alertach i przepływach (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, komponenty Prism `NotificationCenter` i `ReviewDialog`), optymistyczna kontrola wersji reguł alertów (`expectedRevision`), powiązanie `expectedContainerId` dla akcji kontenerów, nawigacja z logów do śladów (Logs-to-Traces), wyszukiwanie projektów i potoków, wygasanie nieaktualnego stanu gotowości oraz edycja pulpitów z klawiatury. |

## Nowości w wersji 0.4.40 {#release-0-4-40}

| Zadanie | Co sprawdzić |
| --- | --- |
| Przegląd kopii zapasowych i zakresu przestrzeni roboczej w [Console](../omnitron/console.md#backups) | Pasek boczny i paleta poleceń grupują zadania kontrolera i projektu w pięciu sekcjach. Nowa strona **Backups** (`/backups`) prezentuje pokrycie kopiami zapasowymi, przeszukiwalne wpisy archiwów oraz potwierdzenia operacji. Edycja docelowego adresu SSH węzła czyści wcześniejsze poświadczenia i wymaga jawnego wyboru. |
| Przeładowanie lokalnego modułu Lua bramy | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) weryfikuje jedną zmianę `lua/*.lua` między dwoma commitami Git względem aktywnych zamontowanych plików i sprawdza nowe procesy robocze OpenResty bez zastępowania samego kontenera. |
| Odzyskiwanie odrzuconego bezpośredniego przesyłania do bramy | Odbiorca zapisuje odbierane pliki archiwum z użyciem uprawnień przyłączonego konta serwisowego (`0600`) i weryfikuje tożsamość pliku przed publikacją. [Przygotowanie bramy](../omnitron/releases.md#prepare-gateway) obsługuje pojedynczą, zweryfikowaną ponowną próbę wyłącznie dla zasobów statycznych po odrzuceniu. |
| Wznowienie przerwanego przekazania backendu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) bada przerwaną aktywację w trybie tylko do odczytu. Zarządzane instalacje użytkownika w systemie macOS weryfikują wyładowany nadzór (supervision) i obsługują [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) po zakończeniu działania przywróconego źródła. |
| Ograniczenie czasu łagodnego zamykania w [Titan](../titan/application/shutdown.md#appstop-options) | Bezpośrednie wywołanie `app.stop({ timeout })` współdzieli jeden monotoniczny limit czasu dla opróżniania, hooków, zadań zamykania, zwalniania zasobów, zatrzymania Netron oraz procedur czyszczących. |
| Przewidywalne zarządzanie fokusem i przewijaniem w UI | [`MobileSidenav` w Prism](../frontend/prism/layouts.md#behaviour) zamyka szufladę oraz zwalnia pułapkę fokusu i blokadę przewijania, gdy układ przechodzi w tryb desktopowy. [Graf wiedzy](../frontend/prism/components.md#knowledgegraph) nadaje etykietę rozwiniętego okna dialogowego na podstawie jego tytułu i zwraca fokus do przycisku Expand. [Karty Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) utrzymują aktywność paneli z fokusem podczas hydracji i odraczają zwijanie panelu w trakcie naciśnięcia wskaźnikiem. |

## Nowości w wersji 0.4.39 {#release-0-4-39}

| Zadanie | Co sprawdzić |
| --- | --- |
| Zatwierdzanie [partii zdarzeń Titan](../titan/modules/events.mdx#transactions) | Zatwierdzanie oczekuje teraz na każde potwierdzenie i zatrzymuje się w razie błędu. Każdej partii należy użyć jednokrotnie, a wcześniejsze efekty uzgodnić. |
| Zachowanie otwartej niezapisanej pracy | [Powiadomienia o aktualizacjach Prism](../frontend/prism/components.md#update-notices) oddzielają nową kompilację od nieudanego ładowania zasobu. [Console](../omnitron/console.md#publishing-console-updates) umożliwia przeładowanie z zachowaniem otwartych edytorów. |
| Diagnozowanie restartu | Podczas odczytu gotowości należy sprawdzać [generację uruchomienia](../omnitron/console.md#which-launch). Historia logów może obejmować kolejne restarty. Odmowa dostępu usuwa powiązane migawki. |
| Poprawa pierwszego wyrenderowania | [Układy Lumen](../lumen/this-site.md#client-asset-url) mogą wstępnie ładować czcionkę z sumą kontrolną i współdzielić identyczne adresy URL CSS. Prism ustawia pozycję aktywnej strony na pasku bocznym przed aktywacją. |
| Przegląd nowszej gałęzi | [Przypnij obie rewizje źródłowe](../omnitron/releases.md#published-source) dla pojedynczej aktualizacji. Zarejestrowana kopia robocza pozostaje na miejscu. |
| Weryfikacja wcześniejszych dowodów infrastruktury | [Kontrole montowań](../omnitron/backend-handoff.md#historical-mounts) mogą zweryfikować pełne historyczne potwierdzenie przy użyciu tej samej obserwacji Docker. Dostarczanie natywne uwzględnia budżet czasowy zarówno dla walidacji archiwum, jak i jego rozpakowania. |

## Nowości w wersji 0.4.38 {#release-0-4-38}

| Zadanie | Zmiana |
| --- | --- |
| Instalacja pakietów | Stacje robocze i środowiska CI mogą [pobierać pakiety bez logowania](../getting-started/package-registry.md). Publikacja nadal wymaga zarządzanego wydawcy. |
| Potwierdzanie lokalnego dostarczenia zdarzeń | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) pozwala producentowi poczekać na bezpośrednich odbiorców przed oznaczeniem elementu skrzynki nadawczej (outbox) jako dostarczonego. Konsumenci nadal muszą obsługiwać duplikaty. |
| Aktualizacja bramy | Zweryfikowana [zmiana bramy](../omnitron/releases.md#prepare-gateway) może przygotować jeden istniejący moduł Lua OpenResty na kompatybilnych hostach. Przegląd obejmuje działające procesy robocze, oba drzewa katalogów oraz wydanie powrotne. |
| Ocena nieudanego uruchomienia | Ścieżka zachowanego wdrożenia sprawdza aktualne wyniki sond HTTP. Wielokrotne zaobserwowanie tego samego buforowanego błędu nie uprawnia do wycofania zmian. |
| Odzyskiwanie publikacji | Jeśli brakuje wyłącznie wydania GitHub, [zweryfikuj pierwotną przestrzeń roboczą wydania](./contributing.md#browser-approval-for-a-package-batch) przed jej naprawieniem. |

## Ostatnie zmiany według zadań {#recent-changes}

- **0.4.37** domyślnie włączyła zachowywanie infrastruktury podczas aktualizacji
  stosów Xec. Istniejące bramy bezpośrednie mogą przygotować nowe zasoby
  statyczne przed przełączeniem. Najpierw sprawdź [dopuszczanie wydań](../omnitron/releases.md).
- **0.4.35–0.4.36** dodały weryfikowane przejście SDK rejestru oraz
  przygotowanie migawki wycofania (rollback) podczas ciągłej pracy aplikacji.
- **0.4.32** dodała w Lumen kopiowanie kodu źródłowego dostępne z klawiatury.
  Netron React dodał usuwanie zapytań oraz czyszczenie pamięci podręcznej dla zamontowanych widoków.

## Nowości w wersji 0.4.17 {#release-0-4-17}

| Obszar | Co się zmienia |
| --- | --- |
| Odzyskiwanie dostępu | Właściciel instalacji może zarejestrować klucz dostępu (passkey) i przechowywać kody jednorazowe offline. Sparowana aplikacja może następnie zastąpić hasło właściciela i unieważnić wcześniejsze sesje. [Odzyskiwanie dostępu właściciela](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK projektu | Wydanie może wymagać archiwów SDK zatwierdzonych razem z aplikacją. Po zakończeniu pracy lokalnej przywróć tę dystrybucję za pomocą `omnitron sdk vendored` i zweryfikuj zainstalowane pliki poleceniem `omnitron sdk status`. [Wybór SDK](../omnitron/releases.md) |
| Magazyn obiektów | Operacje kopiowania S3 zachowują klucze zawierające znaki Unicode, spacje oraz dosłowne sekwencje z procentem. [Operacje na magazynie](../titan/modules/storage.md#operations) |

## Nowości w wersji 0.4.16 {#release-0-4-16}

| Obszar | Co się zmienia |
| --- | --- |
| Zdalne wdrożenia | Po przerwaniu połączenia kontroler może użyć wyniku uruchomienia z węzła odbierającego oraz sprawdzonych plików do ponowienia próby. Częściowe uruchomienie raportuje aplikacje już działające online. [Odzyskiwanie wdrożeń](../omnitron/releases.md) |
| Dokumentacja | Lumen zachowuje nagłówki tabel i wyrównanie kolumn w formatach HTML, Markdown i PDF. Komentarze w kodzie pozostają czytelne w obu motywach. Ścieżka nawigacji (breadcrumbs) podąża za aktywnym motywem od pierwszej wyrenderowanej strony. [Lumen](../lumen/architecture.md) |
| Aplikacje React | Prism zachowuje stan komponentów podrzędnych po przebudowaniu listy dostawców (providerów). Netron izoluje domyślne sesje w pamięci na poziomie klienta i respektuje jawnie wskazaną pamięć przeglądarki w kliencie React oraz dostawcy uwierzytelniania. [Netron dla React](../frontend/netron/multi-backend.md) |
| Powiadomienia | Zamknięcie Rotif podczas uruchamiania zwalnia oczekujących wydawców. Subskrypcje wieloprocesowe zachowują pełne wzorce kanałów. [Powiadomienia Titan](../titan/modules/notifications.mdx) |

## Nowości w wersji 0.4.15 {#release-0-4-15}

| Jeśli chcesz… | Zacznij tutaj |
| --- | --- |
| Pracować z kilkoma agentami w jednym projekcie | Utwórz pokój, wybierz lidera i podłącz lokalne adaptery. Członkowie mogą wymieniać się notatkami i przyjmować zadania. [Agent Studio](../omnitron/studio.md#team-room) |
| Zautomatyzować operację | Narysuj przepływ, podejrzyj przykładowe zdarzenie i zweryfikuj jego kolejną wersję przed aktywacją. Inny przyłączony kontroler może otrzymać nieaktywny szkic do własnego przeglądu. [Przepływy zdarzeń](../omnitron/flows.md) |
| Ustalić, dlaczego węzeł zgłosił alert magazynu | Sprawdź w Console obserwacje RAID i NVMe zgłaszającego węzła Linux. [Kondycja magazynu hosta](../omnitron/diagnostics.md#host-storage-health) |
| Zbudować witrynę dokumentacji | Lumen oddaje sterowanie między stronami podczas równoległego renderowania i potrafi serwować opublikowaną generację bez ładowania renderera. [Renderowanie dużego korpusu](../lumen/architecture.md#rendering-a-large-corpus) |

Wydanie obejmuje również aktualizacje kontrolera, retencję wydań, Netron React oraz Prism. Pełną listę zmian i wcześniejsze wydania znajdziesz w [dzienniku zmian repozytorium](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Dopasuj instalację do jej źródła {#versioning-policy}

1. Sprawdź zainstalowany pakiet za pomocą `npm ls @omnitron-dev/titan` lub podstaw nazwę pakietu używanego przez Twoją aplikację.
2. Otwórz odpowiadający tag Git. Jego manifesty określają obsługiwane środowiska uruchomieniowe oraz zakresy zależności równorzędnych (peer dependencies).
3. W przypadku zmian opisanych jako **main** sprawdź wskazany commit przed oparciem się na nich. Określenie **Design proposal** oznacza specyfikację, której implementacja nie została jeszcze ukończona.

### Jak powiązane są wersje pakietów {#per-package-versioning}

Przepływ pracy wydań Xec przenosi przygotowane notatki z sekcji **Unreleased** do sekcji z numerem wersji podczas tworzenia wydania. Repozytorium używa jednej wersji wydania dla całego publikowanego zestawu. Niezależne projekty, takie jak Xec i Kysera, mają własne historie wydań. [Proces wydawniczy](./contributing.md#release-process)

### Zgodność przed wersją 1.0 {#pre-10-exception}

Wydanie poboczne (minor) przed wersją 1.0 może zmieniać kontrakty publiczne. Podczas aktualizacji niezależnie wdrażanych usług sprawdź wspólnie klienta i serwer.

## Zaplanuj aktualizację {#upgrade-guides}

Przeczytaj wpisy w dzienniku zmian dla wersji pośrednich, przypnij graf zależności i przetestuj ścieżki używane przez Twój projekt. Aktualizacja środowiska uruchomieniowego wymaga również zgodnej kompilacji aplikacji oraz sprawdzonej ścieżki przywracania. [Zgodność](../reference/compatibility.md) · [Aktualizacje środowiska uruchomieniowego](../omnitron/cli.md#local-runtime-updates)

### Zidentyfikuj zmiany powodujące niezgodność {#breaking-change-communication}

Porównaj dzienniki zmian dla obu otagowanych wersji, deklaracje publiczne oraz uwagi migracyjne dla ścieżek używanych przez Twoją aplikację. [Przewodniki migracji](../titan/migrations/index.md) opisują konkretne przejścia między wersjami i wskazują proponowane rozwiązania projektowe.

### Sprawdź wsparcie {#support-windows}

Wymagania dotyczące środowiska uruchomieniowego znajdziesz w dokumencie [Zgodność](../reference/compatibility.md). [Polityka bezpieczeństwa](./security.md#supported-versions) określa linie wydań objęte wsparciem w zakresie zgłoszeń podatności.

## Śledź wydania {#subscribe-to-releases}

### Daty publikacji {#release-cadence}

Aby ustalić datę wydania, użyj tagu Git. [Rejestr pakietów](../getting-started/package-registry.md) zapisuje czas importu zmigrowanych archiwów. Podczas porównywania wydań sprawdź dokładną wersję pakietu oraz jego sumę kontrolną (integralność).

GitHub udostępnia [archiwum wydań](https://github.com/omnitron-dev/omni/releases) oraz [kanał Atom](https://github.com/omnitron-dev/omni/releases.atom). Aby sprawdzić pakiet niezależnie, uruchom `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Powiązane odniesienia {#see-also}

Znajdź pakiet według jego roli w [indeksie pakietów](../reference/packages.md) lub sprawdź publiczny symbol w [indeksie API](../reference/api-index.mdx).
