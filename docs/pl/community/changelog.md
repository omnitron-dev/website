---
sidebar_position: 3
id: "pl/community/changelog"
slug: "/pl/docs/community/changelog"
title: "Informacje o wydaniach"
description: "Co nowego pojawiło się w Omnitron, gdzie znaleźć odpowiedni kod źródłowy oraz jak zaplanować aktualizację."
locale: "pl"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# Informacje o wydaniach {#release-notes}

[Indeks API](../reference/api-index.mdx) obejmuje 35 pakietów wchodzących w skład
[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42).
Na tej stronie wyróżniono zmiany wpływające na konfigurację, kod aplikacji i operacje.
Informacje o każdym wydaniu znajdują się w [pełnej liście zmian](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Co nowego w 0.4.42 {#where-to-find-release-notes}

- Lumen stosuje style z serwera, zanim współdzielone komponenty zainicjują pamięć podręczną. Interaktywne przykłady wciąż ładują się na żądanie.
- Netron React i Prism mogą łączyć równoczesne odczyty w jawnie określonym zakresie dostępu. Titan udostępnia liczniki decyzji o przyjęciu żądań i przestrzega odstępów między ponowieniami.
- Administratorzy mogą osobno usuwać metryki i dzienniki operacyjne w CLI lub Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Sprawdź zmiany lokalnej bramy po zimnym starcie bez uruchamiania aplikacji. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Co nowego w 0.4.41 {#release-0-4-41}

| Zadanie | Co sprawdzić |
| --- | --- |
| Przećwiczenie addytywnej migracji PostgreSQL z niezależnym właścicielem danych | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) oraz `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) weryfikują wydanie bieżące, kandydujące oraz kompatybilne wydanie powrotne względem dedykowanego właściciela danych PostgreSQL (`OmnitronPreservedDataOwner`) z mechanizmem wykluczania zapisu (writer fencing), sprawdzaniem partycji miesięcznych oraz trwałymi potwierdzeniami odzyskiwania. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) przygotowuje powrót do procedury obsługi z tego samego SDK, a `reviewRegistryCliRelease` weryfikuje historyczne programy migracji rejestru. |
| Uruchamianie operacji PostgreSQL w trybie online pomiędzy zatwierdzonymi migracjami | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) dodaje wywołania zwrotne `afterMigration` oraz `afterMigrationPrefix` współdzielące jedną sesyjną blokadę doradczą (advisory lock), pożyczonego klienta `MigrationSqlClient`, pożyczoną instancję Kysely `db` oraz klucz `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` aplikuje prefiks włącznie ze wskazanym celem. |
| Współpraca nad dokumentami na żywo i ustrukturyzowane przepływy recenzji | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) rozszerza `LumenService` do 38 metod RPC w 14 migracjach (`lumen_001`–`lumen_014`): edycja zakresów ze wznawianymi kursorami, historia wersji i przywracanie, zakotwiczone dyskusje i wzmianki, sugestie, warunkowe ścieżki/etapy/kwora/przypomnienia/eskalacje/rebalansowanie recenzji, strumienie przeglądu i analityki recenzji, potwierdzenia odczytu w osobistej skrzynce odbiorczej oraz wieloinstancyjna synchronizacja zaznaczeń w Redis (`createRedisLiveEditBus`). [Przestrzenie badawcze Prism](../frontend/prism/research.md) dodają `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, wizualne równania/tabele TipTap oraz `useKnowledgeNavigation`. |
| Mapowanie zaznaczeń DOM na źródło Markdown i śledzenie alternatywnych dowodów matematycznych | `@omnitron-dev/lumen-ast` dodaje `projectTextRange` do dokładnego odwzorowania tekstu źródłowego UTF-16 ([Tworzenie treści](../lumen/authoring.md#programmatic-ast-and-ui)), a `@omnitron-dev/lumen` dodaje publikacje matematyczne `CorpusGraph` oraz ponowne przeliczanie wsparcia dla wielu dowodów ([Przegląd Lumen](../lumen/overview.md#mathematical-publications)). |
| Czyszczenie nieaktualnej pamięci podręcznej po odebraniu dostępu | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) czyści zarówno zwykłe, jak i nieskończone wpisy zapytań oraz `keepPreviousData` po ostatecznych odpowiedziach 401/403, a także anuluje oczekujące odczyty przy wywołaniu `setError`; `@omnitron-dev/netron-browser/middleware` (oraz `@omnitron-dev/prism/netron`) eksportują `errorStatus` obok `isAuthError`. |
| Obsługa alertów, przepływów, kontenerów, śladów i pulpitów w [Console](../omnitron/console.md) | Zunifikowana skrzynka powiadomień o alertach i przepływach (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` oraz `ReviewDialog`), optymistyczne strażniki wersji dla reguł alertów (`expectedRevision`), powiązanie `expectedContainerId` dla akcji kontenerów, nawigacja od logów do śladów (Logs-to-Traces), wyszukiwanie projektów i potoków, wygasanie nieaktualnej gotowości (readiness) oraz edycja pulpitów z klawiatury. |

## Co nowego w 0.4.40 {#release-0-4-40}

| Zadanie | Co sprawdzić |
| --- | --- |
| Przegląd kopii zapasowych i zakresu przestrzeni roboczej w [Console](../omnitron/console.md#backups) | Pasek boczny i paleta poleceń grupują zadania kontrolera oraz projektu w pięciu sekcjach. Nowa strona **Kopie zapasowe** (`/backups`) pokazuje pokrycie, przeszukiwalne rekordy archiwów i potwierdzenia operacji. Edycja docelowego adresu SSH węzła czyści wcześniejsze poświadczenia i wymaga jawnego wyboru. |
| Przeładowanie lokalnego modułu Lua bramy (gateway) | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) porównuje jedną zmianę `lua/*.lua` między dwoma commitami Git z działającymi podmontowanymi plikami i weryfikuje zastępcze procesy robocze OpenResty bez zatrzymywania kontenera. |
| Odzyskanie odrzuconego bezpośredniego przesyłania do bramy | Odbiorca zapisuje odbierane archiwa z uprawnieniami przypisanego konta usługi (`0600`) i weryfikuje tożsamość pliku przed publikacją. [Przygotowanie bramy](../omnitron/releases.md#prepare-gateway) obsługuje pojedynczą, zweryfikowaną ponowną próbę wyłącznie dla zasobów statycznych po odrzuceniu. |
| Wznowienie przerwanego przekazania backendu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) sprawdza przerwaną aktywację w trybie tylko do odczytu. Zarządzane instalacje użytkownika w systemie macOS weryfikują wyładowany nadzór (unloaded supervision) i obsługują [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) po zakończeniu przywróconego źródła. |
| Ograniczenie czasu łagodnego zamykania w [Titan](../titan/application/shutdown.md#appstop-options) | Bezpośrednie wywołanie `app.stop({ timeout })` współdzieli jeden monotoniczny limit czasu dla opróżniania, hooków, zadań zamykania, zwalniania zasobów, zatrzymania Netron i procedur czyszczących. |
| Zachowanie przewidywalnego fokusu i przewijania w interfejsie użytkownika | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) zamyka szufladę oraz zwalnia pułapkę fokusu i blokadę przewijania po przejściu na widok desktopowy. [Graf wiedzy](../frontend/prism/components.md#knowledgegraph) nadaje etykietę swojemu rozwiniętemu oknu dialogowemu na podstawie tytułu i przywraca fokus do przycisku Expand. [Karty Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) utrzymują aktywne panele z fokusem podczas hydracji i odraczają zwijanie panelu podczas naciśnięcia wskaźnika. |

## Co nowego w 0.4.39 {#release-0-4-39}

| Zadanie | Co sprawdzić |
| --- | --- |
| Zatwierdzenie [partii zdarzeń Titan](../titan/modules/events.mdx#transactions) | Zatwierdzanie czeka teraz na każde potwierdzenie i zatrzymuje się w przypadku błędu. Używaj każdej partii jednokrotnie i uzgadniaj wcześniejsze efekty. |
| Utrzymanie otwartej niezapisanej pracy | [Powiadomienia o aktualizacji Prism](../frontend/prism/components.md#update-notices) oddzielają nową kompilację od nieudanego ładowania zasobu. [Console](../omnitron/console.md#publishing-console-updates) oferuje przeładowanie z zachowaniem otwartych edytorów. |
| Diagnozowanie restartu | Podczas odczytu gotowości korzystaj z [generacji uruchomienia](../omnitron/console.md#which-launch). Historia logów może obejmować kolejne restarty. Odmowa dostępu czyści powiązane migawki. |
| Poprawa pierwszego wyrenderowania (first paint) | [Układy Lumen](../lumen/this-site.md#client-asset-url) mogą wstępnie ładować czcionkę z odciskiem palca w nazwie i współdzielić identyczne adresy URL arkuszy CSS. Prism ustawia aktywną stronę na pasku bocznym przed aktywacją. |
| Przegląd nowszej gałęzi | [Przypnij obie rewizje źródła](../omnitron/releases.md#published-source) dla pojedynczej aktualizacji. Zarejestrowana kopia robocza pozostaje na miejscu. |
| Weryfikacja wcześniejszych dowodów infrastrukturalnych | [Sprawdzanie montowań](../omnitron/backend-handoff.md#historical-mounts) pozwala zweryfikować kompletne historyczne potwierdzenie za pomocą tej samej obserwacji Docker. Natywne dostarczanie uwzględnia w budżecie czasu zarówno walidację archiwum, jak i jego rozpakowanie. |

## Co nowego w 0.4.38 {#release-0-4-38}

| Zadanie | Zmiana |
| --- | --- |
| Instalacja pakietów | Stacje robocze i środowiska CI mogą [pobierać pakiety bez logowania](../getting-started/package-registry.md). Publikacja nadal wymaga zarządzanego wydawcy. |
| Potwierdzenie lokalnego dostarczenia zdarzenia | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) pozwala producentowi poczekać na natychmiastowych odbiorców przed oznaczeniem elementu outbox jako dostarczonego. Konsumenci nadal muszą obsługiwać duplikaty. |
| Aktualizacja bramy | Zweryfikowana [zmiana bramy](../omnitron/releases.md#prepare-gateway) może przygotować jeden istniejący moduł Lua OpenResty na kompatybilnych hostach. Przegląd obejmuje działające procesy robocze, oba drzewa plików oraz wydanie powrotne. |
| Ocena nieudanego uruchomienia | Zachowana ścieżka wdrożenia sprawdza świeże wyniki sond HTTP. Wielokrotne zaobserwowanie tego samego błędu z pamięci podręcznej nie uprawnia do wycofania zmian. |
| Odzyskiwanie publikacji | Jeśli brakuje wyłącznie wydania w GitHub, [zweryfikuj oryginalną przestrzeń roboczą wydania](./contributing.md#browser-approval-for-a-package-batch) przed jej naprawą. |

## Ostatnie zmiany według zadań {#recent-changes}

- **0.4.37** sprawiło, że zachowanie infrastruktury stało się domyślne dla aktualizacji
  stosów Xec. Istniejące bezpośrednie bramy mogą wstępnie przygotować nowe zasoby statyczne przed
  przełączeniem. Najpierw sprawdź [dopuszczanie wydań](../omnitron/releases.md).
- **0.4.35–0.4.36** dodały weryfikowane przejście SDK rejestru oraz przygotowanie
  migawki wycofania (rollback), gdy aplikacje nadal działają.
- **0.4.32** dodało obsługiwane z klawiatury kopiowanie źródeł w Lumen. Netron
  React dodał usuwanie zapytań i czyszczenie pamięci podręcznej dla zamontowanych widoków.

## Co nowego w 0.4.17 {#release-0-4-17}

| Obszar | Co się zmienia dla Ciebie |
| --- | --- |
| Odzyskiwanie dostępu | Właściciel instalacji może zarejestrować klucz dostępu (passkey) i przechowywać kody jednorazowe offline. Sparowana aplikacja może następnie zastąpić hasło właściciela i unieważnić wcześniejsze sesje. [Odzyskiwanie konta właściciela](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK projektu | Wydanie może wymagać archiwów SDK zatwierdzonych w repozytorium razem z aplikacją. Po zakończeniu lokalnego rozwoju przywróć tę dystrybucję za pomocą `omnitron sdk vendored` i zweryfikuj zainstalowane pliki poleceniem `omnitron sdk status`. [Wybór SDK](../omnitron/releases.md) |
| Magazyn obiektowy | Operacje kopiowania S3 zachowują klucze zawierające znaki Unicode, spacje oraz dosłowne sekwencje procentowe. [Operacje magazynu](../titan/modules/storage.md#operations) |

## Co nowego w 0.4.16 {#release-0-4-16}

| Obszar | Co się zmienia dla Ciebie |
| --- | --- |
| Zdalne wdrożenia | Gdy połączenie zostanie zerwane, kontroler może wykorzystać wynik uruchomienia węzła odbierającego oraz sprawdzone pliki do ponowienia próby. Częściowy start raportuje aplikacje działające już online. [Odzyskiwanie wdrożenia](../omnitron/releases.md) |
| Dokumentacja | Lumen zachowuje nagłówki tabel oraz wyrównanie kolumn w formatach HTML, Markdown i PDF. Komentarze w kodzie pozostają czytelne w obu motywach. Ścieżka nawigacji (breadcrumbs) podąża za aktywnym motywem od pierwszej wyrenderowanej strony. [Lumen](../lumen/architecture.md) |
| Aplikacje React | Prism zachowuje stan komponentów podrzędnych po przebudowaniu listy dostawców. Netron izoluje domyślne sesje w pamięci dla każdego klienta i respektuje jawną pamięć przeglądarki w swoim kliencie React oraz dostawcy uwierzytelniania. [Netron dla React](../frontend/netron/multi-backend.md) |
| Powiadomienia | Zamknięcie Rotif podczas uruchamiania zwalnia oczekujących wydawców. Subskrypcje wieloprocesowe zachowują pełne wzorce kanałów. [Powiadomienia Titan](../titan/modules/notifications.mdx) |

## Co nowego w 0.4.15 {#release-0-4-15}

| Jeśli chcesz… | Zacznij tutaj |
| --- | --- |
| Pracować z wieloma agentami w jednym projekcie | Utwórz pokój, wybierz lidera i podłącz lokalne adaptery. Członkowie mogą udostępniać notatki i przejmować zadania. [Agent Studio](../omnitron/studio.md#team-room) |
| Zautomatyzować operację | Narysuj przepływ, wyświetl podgląd przykładowego zdarzenia i przejrzyj jego kolejną rewizję przed aktywacją. Inny zarejestrowany kontroler może otrzymać nieaktywny szkic do własnego przeglądu. [Przepływy zdarzeń](../omnitron/flows.md) |
| Dowiedzieć się, dlaczego węzeł zgłosił alert magazynu | Sprawdź w Console odczyty RAID i NVMe zgłaszającego węzła Linux. [Kondycja magazynu hosta](../omnitron/diagnostics.md#host-storage-health) |
| Zbudować witrynę dokumentacji | Lumen oddaje sterowanie pomiędzy stronami podczas renderowania równoległego i może serwować opublikowaną generację bez ładowania renderera. [Renderowanie dużego korpusu](../lumen/architecture.md#rendering-a-large-corpus) |

Wydanie obejmuje również aktualizacje kontrolera, retencję wydań, Netron React oraz Prism. Pełną listę i wcześniejsze wydania znajdziesz w [liście zmian repozytorium](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Dopasowanie instalacji do źródła {#versioning-policy}

1. Sprawdź zainstalowany pakiet poleceniem `npm ls @omnitron-dev/titan` lub podstaw nazwę pakietu używanego przez Twoją aplikację.
2. Otwórz odpowiadający mu tag Git. Jego manifesty deklarują obsługiwane środowiska uruchomieniowe oraz zakresy zależności równorzędnych (peer dependencies).
3. W przypadku zmian oznaczonych jako **main** sprawdź wskazany commit, zanim zaczniesz na nich polegać. **Design proposal** oznacza specyfikację zawierającą elementy, które nadal wymagają implementacji.

### Jak wersje pakietów są ze sobą powiązane {#per-package-versioning}

Przepływ pracy wydań w Xec przenosi przygotowane notatki z sekcji **Unreleased** do sekcji przypisanej do konkretnej wersji podczas przygotowywania wydania. Repozytorium stosuje jedną wspólną wersję wydania dla całego publikowanego zestawu pakietów. Niezależne projekty, takie jak Xec i Kysera, mają własne historie wydań. [Proces wydawania](./contributing.md#release-process)

### Zgodność przed wersją 1.0 {#pre-10-exception}

Wydanie podrzędne (minor) przed wersją 1.0 może zmieniać publiczne kontrakty. Podczas aktualizacji niezależnie wdrażanych usług sprawdzaj klienta i serwer razem.

## Planowanie aktualizacji {#upgrade-guides}

Przeczytaj wpisy w dzienniku zmian pomiędzy wersjami, przypnij graf zależności i przetestuj ścieżki używane przez Twój projekt. Aktualizacja środowiska uruchomieniowego wymaga również kompatybilnej kompilacji aplikacji oraz przetestowanej ścieżki przywracania. [Zgodność](../reference/compatibility.md) · [Aktualizacje środowiska uruchomieniowego](../omnitron/cli.md#local-runtime-updates)

### Identyfikacja zmian powodujących niezgodność {#breaking-change-communication}

Porównaj oba oznaczone tagami dzienniki zmian, deklaracje publiczne oraz uwagi dotyczące migracji dla ścieżek używanych przez Twoją aplikację. [Przewodniki migracji](../titan/migrations/index.md) opisują konkretne przejścia i wskazują proponowane rozwiązania.

### Sprawdzanie okresu wsparcia {#support-windows}

Wymagania dotyczące środowiska uruchomieniowego znajdziesz w sekcji [Zgodność](../reference/compatibility.md). [Polityka bezpieczeństwa](./security.md#supported-versions) wskazuje obsługiwane linie wydań na potrzeby zgłaszania podatności.

## Śledzenie wydań {#subscribe-to-releases}

### Daty publikacji {#release-cadence}

Użyj tagu Git, aby ustalić datę wydania. [Rejestr pakietów](../getting-started/package-registry.md) zapisuje czas importu zmigrowanych archiwów. Podczas porównywania wydań sprawdź dokładną wersję oraz integralność pakietu.

GitHub udostępnia [archiwum wydań](https://github.com/omnitron-dev/omni/releases) oraz [kanał Atom](https://github.com/omnitron-dev/omni/releases.atom). Aby sprawdzić pakiet niezależnie, uruchom `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Powiązane odniesienia {#see-also}

Znajdź pakiet według jego roli w [indeksie pakietów](../reference/packages.md) lub sprawdź publiczny symbol w [indeksie API](../reference/api-index.mdx).
