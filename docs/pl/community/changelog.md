---
sidebar_position: 3
id: "pl/community/changelog"
slug: "/pl/docs/community/changelog"
title: "Informacje o wydaniach"
description: "Co trafiło do wydań Omnitron, gdzie znaleźć odpowiadający kod źródłowy oraz jak zaplanować aktualizację."
locale: "pl"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Informacje o wydaniach {#release-notes}

[Indeks API](../reference/api-index.mdx) obejmuje 35 pakietów w wydaniu
[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43).
Ta strona wyróżnia zmiany wpływające na konfigurację, kod aplikacji i utrzymanie operacyjne.
Pełną listę zmian dla każdego wydania zawiera [pełny rejestr zmian](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Co trafiło do 0.4.43 {#where-to-find-release-notes}

| Obszar | Co sprawdzić |
| --- | --- |
| Wzmocnienie kontroli kondycji JSON-RPC Dockera i poświadczeń sond | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) dodaje opcjonalne pola `boundedProbe`, `requireResult`, `probeNetrcFile` oraz `probeNetrcAuth` (`'basic' \| 'digest'`), w parze z poleceniem [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) raportuje `startedAt` i `healthCheck` (`{ completedAt, exitCode }`) przefiltrowane do bieżącej inkarnacji kontenera. |
| Ograniczenie bramek wydania, zrównoleglenie retencji SDK i śledzenie linii bazowych rejestru | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) ustawia limity czasu dla poszczególnych bramek (`1..1440` min, domyślnie `120` min) powiązane z Gitem i ponownie sprawdzane przed każdą bramką. Retencja SDK kopiuje i wylicza skróty równolegle z komunikatami o postępie co 2 sekundy, [`sdk status --stack`](../omnitron/cli.md#development-sdk) weryfikuje łańcuchy zaakceptowanych aktualizacji `local-sync` (`registrySdk`), a [przekazania backendu](../omnitron/backend-handoff.md#replace-the-backend) weryfikują zarówno artefakty kandydujące, jak i wycofania (rollback) oraz punkty kontrolne `prepareBinding` guardiana. |
| Komponowanie narzędzi MCP Lumen i anulowanie nieaktualnego podświetlania/skanów | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) dołącza narzędzia i zasoby Lumen do należącego do aplikacji serwera `McpServer` z limitem 128 elementów na narzędzie i atomowym wycofywaniem konfliktów. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) akceptuje `{ signal }`, `CodeBlock` przerywa zastąpione podświetlenia i zwija nieostylowane końcówki, `DocumentCode` odświeża się przyrostowo, a [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) przerywa anulowane skany SQL na granicach stron. |
| Zaostrzenie gwarancji pamięci podręcznej, kondycji, bazy danych, harmonogramu i zdarzeń Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) scala współbieżne kontrole z pamięci podręcznej na poziomie generacji i izoluje porzucone sondy sterowników DB/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) odgradza transakcje zagnieżdżone i obce oraz ogranicza ponowienia finalizacji w PostgreSQL do bezpośrednich kodów `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) dodaje `context.preventRetry()`, `observerTimeout` oraz `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) dodaje `getL2TagStats()`, zapisy przepełnienia tylko do L1 po przekroczeniu 50 000 par tagów, `IL2CacheAdapter.expiresAt`, szeregowane zapisy zwrotne (write-back) z bezwzględnymi terminami oraz izolację dekoratorów. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) tworzy migawki potwierdzonych nasłuchiwaczy po interceptorach `before` i weryfikuje zgodność wersji `@omnitron-dev/eventemitter`. |
| Izolacja wrażliwych odczytów w przeglądarce i wzmocnienie transportów Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (oraz `useNetronSensitiveQuery` w `@omnitron-dev/prism/netron`) synchronicznie czyści prywatne dane przy zdarzeniu `pagehide`, ukryciu karty lub opcjonalnej utracie fokusu okna i nie bierze udziału w dehydracji SSR. Domyślny [`RetryManager`](../frontend/netron/errors.md#retry-classification) wymaga teraz `idempotent: true` dla HTTP `429`, ponowienie uwierzytelniania HTTP wymaga `preRpc401` lub `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) wymuszają dolne progi `Retry-After`, a [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) leniwie ładują wyłącznie skonfigurowany transport. |
| Odchudzenie paczek tras Prism i poprawa dostępności | Prism dodaje dziewięć dedykowanych podścieżek, w tym stałe LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), neutralne względem serwera [`/update-monitor`](../frontend/prism/components.md#update-notices) oraz [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) i [`/components/emoji`](../frontend/prism/components.md#content); dodaje [`ComparisonScale`](../frontend/prism/components.md#table) oraz [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); a także leniwie ładuje MapLibre, PMTiles i pola `DateRangePicker` na żądanie. |

## Co trafiło do 0.4.42 {#release-0-4-42}

- Lumen stosuje style wyrenderowane po stronie serwera przed zainicjowaniem pamięci podręcznych przez współdzielone komponenty. Interaktywne przykłady nadal ładują się na żądanie.
- Netron React i Prism mogą współdzielić współbieżne odczyty w ramach jawnego zakresu dostępu. Titan raportuje liczniki dopuszczeń i monitoruje okna ponowień.
- Administratorzy mogą osobno resetować metryki i logi operacyjne w CLI lub Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Przegląd lokalnej zmiany bramy po zimnym starcie bez uruchamiania aplikacji. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Co trafiło do 0.4.41 {#release-0-4-41}

| Zadanie | Co sprawdzić |
| --- | --- |
| Przeprowadzenie próby addytywnej migracji PostgreSQL z niezależnym właścicielem danych | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) oraz `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) weryfikują bieżące, kandydujące oraz kompatybilne wydania powrotne względem dedykowanego właściciela danych PostgreSQL (`OmnitronPreservedDataOwner`) z izolacją zapisujących, kontrolami partycji miesięcznych i trwałymi potwierdzeniami odzyskiwania. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) przygotowuje powrót handlera z tego samego SDK, a `reviewRegistryCliRelease` weryfikuje historyczne programy migracji z rejestru. |
| Uruchamianie zadań online PostgreSQL pomiędzy zatwierdzonymi migracjami | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) dodaje wywołania zwrotne `afterMigration` i `afterMigrationPrefix` współdzielące jedną sesyjną blokadę doradczą (advisory lock), pożyczonego klienta `MigrationSqlClient`, pożyczone Kysely `db` oraz `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` aplikuje domknięty prefiks. |
| Współpraca nad dokumentami na żywo i ustrukturyzowane przepływy recenzji | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) rozszerza `LumenService` do 38 metod RPC w 14 migracjach (`lumen_001`–`lumen_014`): edycje zakresów ze wznawianymi kursorami, historię rewizji i przywracanie, zakotwiczone dyskusje i wzmianki, sugestie, warunkowe trasy/etapy/kwora/przypomnienia/eskalacje/równoważenie recenzji, strumienie przeglądu i analityki recenzji, potwierdzenia odczytu w osobistej skrzynce odbiorczej oraz wieloinstancyjną synchronizację zaznaczenia przez Redis (`createRedisLiveEditBus`). [Przestrzenie badawcze Prism](../frontend/prism/research.md) dodają `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, wizualne równania i tabele TipTap oraz `useKnowledgeNavigation`. |
| Mapowanie zaznaczeń DOM na źródło Markdown i śledzenie alternatyw dowodów matematycznych | `@omnitron-dev/lumen-ast` dodaje `projectTextRange` do dokładnej projekcji źródła na tekst w UTF-16 ([Tworzenie treści](../lumen/authoring.md#programmatic-ast-and-ui)), a `@omnitron-dev/lumen` dodaje publikacje matematyczne `CorpusGraph` oraz ponowne przeliczanie wsparcia wielu dowodów ([Przegląd Lumen](../lumen/overview.md#mathematical-publications)). |
| Czyszczenie nieaktualnej pamięci podręcznej po odebraniu dostępu | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) czyści wpisy zwykłych zapytań, zapytań nieskończonych oraz `keepPreviousData` przy końcowych odpowiedziach 401/403 i anuluje oczekujące odczyty przy `setError`; `@omnitron-dev/netron-browser/middleware` (oraz `@omnitron-dev/prism/netron`) eksportują `errorStatus` obok `isAuthError`. |
| Klasyfikacja alertów, przepływów, kontenerów, śladów i pulpitów w [Console](../omnitron/console.md) | Ujednolicona skrzynka powiadomień o alertach i przepływach (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` i `ReviewDialog`), optymistyczne strażniki rewizji w regułach alertów (`expectedRevision`), powiązanie `expectedContainerId` dla akcji kontenerów, nawigacja od logów do śladów (Logs-to-Traces), wyszukiwanie projektów i potoków, wygasanie nieaktualnego stanu gotowości oraz edycja pulpitów z klawiatury. |

## Co trafiło do 0.4.40 {#release-0-4-40}

| Zadanie | Co sprawdzić |
| --- | --- |
| Przegląd kopii zapasowych i zakresu przestrzeni roboczej w [Console](../omnitron/console.md#backups) | Pasek boczny i paleta poleceń grupują zadania kontrolera i projektu w pięć sekcji. Nowa strona **Kopie zapasowe** (`/backups`) pokazuje pokrycie, przeszukiwalne rekordy archiwów i potwierdzenia operacji. Edycja docelowego adresu SSH węzła czyści poprzednie poświadczenia i wymaga jawnego wyboru. |
| Przeładowanie lokalnego modułu Lua bramy | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) weryfikuje pojedynczą zmianę `lua/*.lua` między dwoma commitami Git względem zamontowanych na żywo plików oraz sprawdza zastępcze procesy robocze OpenResty przy zachowaniu kontenera. |
| Odzyskiwanie po odrzuconym bezpośrednim przesłaniu do bramy | Odbiorca zapisuje napływające paczki przy użyciu przypisanego konta serwisowego (`0600`) i przed publikacją weryfikuje tożsamość pliku. [Przygotowanie bramy](../omnitron/releases.md#prepare-gateway) obsługuje pojedyncze, sprawdzone ponowienie wyłącznie dla zasobów statycznych po odrzuceniu. |
| Wznowienie przerwanego przekazania backendu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) przeprowadza inspekcję przerwanej aktywacji w trybie tylko do odczytu. Zarządzane instalacje użytkownika w systemie macOS weryfikują wyładowany nadzór usług i obsługują [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) po zakończeniu działania przywróconego źródła. |
| Ograniczenie czasu kontrolowanego zamykania w [Titan](../titan/application/shutdown.md#appstop-options) | Bezpośrednie `app.stop({ timeout })` współdzieli jeden monotoniczny limit czasu na opróżnianie, hooki, zadania zamykania, zwalnianie zasobów, zatrzymanie Netron oraz procedury czyszczące. |
| Zachowanie przewidywalnego fokusu i przewijania w interfejsie | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) zamyka szufladę oraz zwalnia pułapkę fokusu i blokadę przewijania po przejęciu układu przez widok desktopowy. [Graf wiedzy](../frontend/prism/components.md#knowledgegraph) nadaje etykietę swojemu rozwiniętemu oknu dialogowemu na podstawie tytułu i przywraca fokus do przycisku Rozwiń. [Karty Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) utrzymują aktywność paneli z fokusem podczas hydracji i odraczają zwijanie panelu podczas naciśnięć wskaźnika. |

## Co nowego w wersji 0.4.39 {#release-0-4-39}

| Zadanie | Co sprawdzić |
| --- | --- |
| Zatwierdzanie [partii zdarzeń Titan](../titan/modules/events.mdx#transactions) | Zatwierdzanie czeka teraz na każde potwierdzenie i zatrzymuje się w razie błędu. Każdej partii należy użyć raz, a wcześniejsze efekty uzgodnić. |
| Zachowanie otwartej niezapisanej pracy | [Powiadomienia o aktualizacjach Prism](../frontend/prism/components.md#update-notices) oddzielają nową kompilację od nieudanego wczytania zasobu. [Console](../omnitron/console.md#publishing-console-updates) oferuje przeładowanie z zachowaniem otwartych edytorów. |
| Diagnozowanie restartu | Podczas odczytu gotowości użyj [generacji uruchomienia](../omnitron/console.md#which-launch). Historia logów może obejmować kolejne restarty. Odmowa dostępu czyści powiązane migawki. |
| Poprawa pierwszego wyrenderowania | [Układy Lumen](../lumen/this-site.md#client-asset-url) mogą wstępnie wczytywać czcionkę z odciskiem w nazwie i współdzielić identyczne adresy URL plików CSS. Prism ustawia aktywną stronę w panelu bocznym przed aktywacją. |
| Przegląd nowszej gałęzi | [Przypnij obie rewizje źródłowe](../omnitron/releases.md#published-source) dla pojedynczej aktualizacji. Zarejestrowana kopia robocza pozostaje na miejscu. |
| Weryfikacja wcześniejszych dowodów infrastruktury | [Sprawdzenia montowań](../omnitron/backend-handoff.md#historical-mounts) mogą walidować pełne historyczne potwierdzenie przy użyciu tej samej obserwacji Dockera. Natywne dostarczanie uwzględnia w budżecie czasu zarówno walidację, jak i rozpakowanie archiwum. |

## Co nowego w wersji 0.4.38 {#release-0-4-38}

| Zadanie | Zmiana |
| --- | --- |
| Instalacja pakietów | Stacje robocze i środowiska CI mogą [pobierać pakiety bez logowania](../getting-started/package-registry.md). Publikacja nadal wymaga zarządzanego publikatora. |
| Potwierdzanie lokalnego dostarczania zdarzeń | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) pozwala producentowi poczekać na bezpośrednich odbiorców przed oznaczeniem elementu outbox jako dostarczonego. Konsumenci nadal muszą obsługiwać duplikaty. |
| Aktualizacja bramy | Przejrzana [zmiana bramy](../omnitron/releases.md#prepare-gateway) może przygotować jeden istniejący moduł Lua dla OpenResty na zgodnych hostach. Przegląd obejmuje działające procesy robocze, oba drzewa oraz wydanie powrotne. |
| Ocena nieudanego uruchomienia | Zachowana ścieżka wdrożenia sprawdza świeże wyniki sond HTTP. Wielokrotne zaobserwowanie tego samego błędu z pamięci podręcznej nie uprawnia do wycofania zmian. |
| Odzyskiwanie publikacji | Jeśli brakuje wyłącznie wydania GitHub, przed jego naprawą [zweryfikuj oryginalny obszar roboczy wydania](./contributing.md#browser-approval-for-a-package-batch). |

## Ostatnie zmiany według zadań {#recent-changes}

- Wersja **0.4.37** ustawiła zachowywanie infrastruktury jako domyślne dla
  aktualizacji stosu Xec. Istniejące bezpośrednie bramy mogą przygotować nowe
  zasoby statyczne przed przełączeniem. Najpierw sprawdź [dopuszczanie wydań](../omnitron/releases.md).
- Wersje **0.4.35–0.4.36** dodały przeglądane przejście na SDK z rejestru oraz
  przygotowanie migawki wycofania bez przerywania działania aplikacji.
- Wersja **0.4.32** dodała w Lumen kopiowanie kodu źródłowego obsługiwane z
  klawiatury. Netron React zyskał usuwanie zapytań i czyszczenie pamięci
  podręcznej dla zamontowanych widoków.

## Co nowego w wersji 0.4.17 {#release-0-4-17}

| Obszar | Co się zmienia |
| --- | --- |
| Odzyskiwanie dostępu | Właściciel instalacji może dodać klucz dostępu (passkey) i przechowywać kody jednorazowe offline. Sparowana aplikacja może następnie zastąpić hasło właściciela i unieważnić wcześniejsze sesje. [Odzyskiwanie dostępu właściciela](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK projektu | Wydanie może wymagać archiwów SDK zatwierdzonych razem z aplikacją. Po zakończeniu lokalnych prac przywróć tę dystrybucję poleceniem `omnitron sdk vendored` i zweryfikuj zainstalowane pliki poleceniem `omnitron sdk status`. [Wybór SDK](../omnitron/releases.md) |
| Pamięć obiektowa | Kopie S3 zachowują klucze zawierające znaki Unicode, spacje oraz dosłowne sekwencje z procentem. [Operacje na pamięci masowej](../titan/modules/storage.md#operations) |

## Co nowego w wersji 0.4.16 {#release-0-4-16}

| Obszar | Co się zmienia |
| --- | --- |
| Zdalne wdrożenia | Po zerwaniu połączenia kontroler może użyć wyniku uruchomienia z węzła docelowego oraz sprawdzonych plików, aby ponowić próbę. Częściowy start raportuje aplikacje, które już działają. [Odzyskiwanie wdrożeń](../omnitron/releases.md) |
| Dokumentacja | Lumen zachowuje nagłówki tabel i wyrównanie kolumn w formatach HTML, Markdown i PDF. Komentarze w kodzie pozostają czytelne w obu motywach. Ścieżka nawigacji (breadcrumbs) podąża za aktywnym motywem już od pierwszej wyrenderowanej strony. [Lumen](../lumen/architecture.md) |
| Aplikacje React | Prism zachowuje stan komponentów podrzędnych podczas przebudowy listy dostawców. Netron izoluje domyślne sesje w pamięci dla każdego klienta oraz respektuje jawnie skonfigurowany magazyn przeglądarki w swoim kliencie React i dostawcy uwierzytelniania. [Netron dla React](../frontend/netron/multi-backend.md) |
| Powiadomienia | Zamknięcie Rotif podczas uruchamiania zwalnia oczekujących publikujących. Subskrypcje wieloprocesowe zachowują pełne wzorce kanałów. [Powiadomienia Titan](../titan/modules/notifications.mdx) |

## Co nowego w wersji 0.4.15 {#release-0-4-15}

| Jeśli chcesz… | Zacznij tutaj |
| --- | --- |
| Pracować z kilkoma agentami w jednym projekcie | Utwórz pokój, wybierz lidera i podłącz lokalne adaptery. Członkowie mogą udostępniać notatki i przejmować zadania. [Agent Studio](../omnitron/studio.md#team-room) |
| Zautomatyzować operację | Narysuj przepływ, podejrzyj przykładowe zdarzenie i przejrzyj kolejną rewizję przed aktywacją. Inny przyłączony kontroler może otrzymać nieaktywny szkic do własnego przeglądu. [Przepływy zdarzeń](../omnitron/flows.md) |
| Sprawdzić, dlaczego węzeł zgłosił alert pamięci masowej | Przejrzyj obserwacje RAID i NVMe zgłaszającego węzła Linux w Console. [Stan pamięci masowej hosta](../omnitron/diagnostics.md#host-storage-health) |
| Zbudować witrynę dokumentacji | Lumen oddaje sterowanie między stronami podczas równoległego renderowania i potrafi serwować opublikowaną generację bez ładowania swojego silnika renderującego. [Renderowanie dużego korpusu](../lumen/architecture.md#rendering-a-large-corpus) |

Wydanie obejmuje także aktualizacje kontrolera, retencję wydań, Netron React oraz Prism. Pełną listę zmian i wcześniejsze wydania znajdziesz w [dzienniku zmian repozytorium](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Dopasowanie instalacji do kodu źródłowego {#versioning-policy}

1. Sprawdź zainstalowany pakiet poleceniem `npm ls @omnitron-dev/titan` lub podstaw nazwę pakietu używanego przez Twoją aplikację.
2. Otwórz odpowiadający mu tag Git. Jego manifesty deklarują obsługiwane środowiska uruchomieniowe oraz zakresy zależności równorzędnych (peer dependencies).
3. W przypadku zmian oznaczonych jako **main** sprawdź wskazany commit, zanim zaczniesz na nich polegać. Etykieta **Design proposal** oznacza specyfikację, której implementacja nie została jeszcze ukończona.

### Jak dopasowane są wersje pakietów {#per-package-versioning}

Przepływ wydawniczy Xec przenosi przygotowane notatki z sekcji **Unreleased** do sekcji opatrzonej numerem wersji podczas tworzenia wydania. Repozytorium stosuje jedną wspólną wersję wydania dla całego publikowanego zestawu pakietów. Niezależne projekty, takie jak Xec i Kysera, mają własną historię wydań. [Proces wydawniczy](./contributing.md#release-process)

### Zgodność przed wersją 1.0 {#pre-10-exception}

Wydanie podrzędne przed wersją 1.0 może zmieniać publiczne kontrakty. Podczas aktualizacji niezależnie wdrażanych usług sprawdzaj klienta i serwer łącznie.

## Planowanie aktualizacji {#upgrade-guides}

Przeczytaj wszystkie pośrednie wpisy w dzienniku zmian, przypnij graf zależności i przetestuj ścieżki używane przez Twój projekt. Aktualizacja środowiska uruchomieniowego wymaga również zgodnej kompilacji aplikacji oraz sprawdzonej ścieżki odzyskiwania. [Zgodność](../reference/compatibility.md) · [Aktualizacje środowiska uruchomieniowego](../omnitron/cli.md#local-runtime-updates)

### Identyfikowanie zmian niekompatybilnych wstecz {#breaking-change-communication}

Porównaj dzienniki zmian między oboma tagami, publiczne deklaracje oraz notatki migracyjne dla ścieżek używanych przez Twoją aplikację. [Przewodniki migracji](../titan/migrations/index.md) opisują konkretne przejścia i wskazują proponowane rozwiązania projektowe.

### Sprawdzanie okresu wsparcia {#support-windows}

Wymagania dotyczące środowiska uruchomieniowego znajdziesz na stronie [Zgodność](../reference/compatibility.md). [Polityka bezpieczeństwa](./security.md#supported-versions) określa linie wydań objęte wsparciem w zakresie zgłoszeń podatności.

## Śledzenie wydań {#subscribe-to-releases}

### Daty publikacji {#release-cadence}

Do określenia daty wydania używaj tagu Git. [Rejestr pakietów](../getting-started/package-registry.md) zapisuje czas importu zmigrowanych archiwów. Podczas porównywania wydań weryfikuj dokładną wersję pakietu oraz jego sumę kontrolną (integrity).

GitHub udostępnia [archiwum wydań](https://github.com/omnitron-dev/omni/releases) oraz [kanał Atom](https://github.com/omnitron-dev/omni/releases.atom). Aby niezależnie sprawdzić pakiet, uruchom `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Powiązane odnośniki {#see-also}

Znajdź pakiet według jego roli w [indeksie pakietów](../reference/packages.md) lub sprawdź publiczny symbol w [indeksie API](../reference/api-index.mdx).
