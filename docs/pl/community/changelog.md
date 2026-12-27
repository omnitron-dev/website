---
sidebar_position: 3
id: "pl/community/changelog"
slug: "/pl/docs/community/changelog"
title: "Informacje o wydaniach"
description: "Co nowego pojawiło się w Omnitron, gdzie znaleźć odpowiadający kod źródłowy oraz jak zaplanować aktualizację."
locale: "pl"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# Informacje o wydaniach {#release-notes}

[Indeks API](../reference/api-index.mdx) obejmuje 35 pakietów w
[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39).
Na tej stronie wyróżniono zmiany wpływające na konfigurację, kod aplikacji i operacje.
Aby zobaczyć wszystkie wydania, zapoznaj się z [pełnym dziennikiem zmian](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md).

## Co nowego w 0.4.39 {#where-to-find-release-notes}

| Zadanie | Co sprawdzić |
| --- | --- |
| Zatwierdzanie [partii zdarzeń Titan](../titan/modules/events.mdx#transactions) | Operacja commit czeka teraz na każde potwierdzenie i zatrzymuje się w przypadku błędu. Użyj każdej partii tylko raz i uzgodnij wcześniejsze efekty. |
| Zachowanie otwartej niezapisanej pracy | [Powiadomienia o aktualizacjach Prism](../frontend/prism/components.md#update-notices) oddzielają nową kompilację od nieudanego wczytania zasobu. [Console](../omnitron/console.md#publishing-console-updates) oferuje przeładowanie z zachowaniem otwartych edytorów. |
| Diagnozowanie restartu | Podczas odczytywania gotowości korzystaj z [generacji uruchomienia](../omnitron/console.md#which-launch). Historia logów może obejmować kolejne restarty. Odmowa dostępu czyści powiązane migawki. |
| Poprawa pierwszego wyrenderowania (first paint) | [Układy Lumen](../lumen/this-site.md#client-asset-url) mogą wstępnie ładować czcionkę z odciskiem (fingerprint) i współdzielić identyczne adresy URL arkuszy CSS. Prism ustawia aktywną stronę na pasku bocznym przed aktywacją. |
| Przegląd nowszej gałęzi | [Przypnij obie rewizje źródłowe](../omnitron/releases.md#published-source) dla pojedynczej aktualizacji. Zarejestrowana kopia robocza pozostaje na miejscu. |
| Weryfikacja wcześniejszych dowodów infrastruktury | [Kontrole montowań](../omnitron/backend-handoff.md#historical-mounts) mogą zweryfikować kompletne historyczne potwierdzenie za pomocą tej samej obserwacji Dockera. Natywne dostarczanie uwzględnia budżet czasowy zarówno dla walidacji, jak i rozpakowania archiwum. |

## Co nowego w 0.4.38 {#release-0-4-38}

| Zadanie | Zmiana |
| --- | --- |
| Instalacja pakietów | Stacje robocze i środowiska CI mogą [pobierać pakiety bez logowania](../getting-started/package-registry.md). Publikowanie nadal wymaga zarządzanego publikatora. |
| Potwierdzanie lokalnego dostarczenia zdarzeń | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) pozwala producentowi poczekać na bezpośrednich odbiorców przed oznaczeniem elementu outbox jako dostarczonego. Konsumenci nadal muszą obsługiwać duplikaty. |
| Aktualizacja bramy (gateway) | Przejrzana [zmiana bramy](../omnitron/releases.md#prepare-gateway) może przygotować w fazie staging jeden istniejący moduł Lua dla OpenResty na zgodnych hostach. Przegląd obejmuje działające procesy robocze (workers), oba drzewa oraz wydanie powrotne. |
| Ocena nieudanego uruchomienia | Zachowana ścieżka wdrożenia sprawdza świeże wyniki sond HTTP. Kilkukrotne odnotowanie tego samego buforowanego błędu nie uprawnia do wycofania zmian (rollback). |
| Odzyskiwanie publikacji | Jeśli brakuje tylko wydania na GitHubie, przed jego naprawą [zweryfikuj oryginalną przestrzeń roboczą wydania](./contributing.md#browser-approval-for-a-package-batch). |

## Ostatnie zmiany według zadań {#recent-changes}

- **0.4.37** ustawiło zachowanie infrastruktury jako domyślne zachowanie dla
  aktualizacji stosu Xec. Istniejące bramy bezpośrednie mogą przygotować nowe zasoby statyczne przed
  przełączeniem. Najpierw sprawdź [dopuszczanie wydań](../omnitron/releases.md).
- **0.4.35–0.4.36** dodało przeglądane przejście SDK rejestru oraz przygotowanie
  migawki wycofania (rollback) podczas ciągłego działania aplikacji.
- **0.4.32** dodało kopiowanie źródeł dostępne z klawiatury w Lumen. Netron
  React dodał usuwanie zapytań oraz czyszczenie pamięci podręcznej dla zamontowanych widoków.

## Co nowego w 0.4.17 {#release-0-4-17}

| Obszar | Co się dla Ciebie zmienia |
| --- | --- |
| Odzyskiwanie dostępu | Właściciel instalacji może zarejestrować klucz dostępu (passkey) i przechowywać kody jednorazowe offline. Sparowana aplikacja może następnie zastąpić hasło właściciela i unieważnić poprzednie sesje. [Odzyskiwanie dostępu właściciela](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK projektu | Wydanie może wymagać archiwów SDK zatwierdzonych w repozytorium razem z aplikacją. Po lokalnym rozwoju przywróć tę dystrybucję za pomocą `omnitron sdk vendored` i zweryfikuj zainstalowane pliki poleceniem `omnitron sdk status`. [Wybór SDK](../omnitron/releases.md) |
| Pamięć obiektowa | Kopie S3 zachowują klucze zawierające znaki Unicode, spacje i dosłowne sekwencje procentowe. [Operacje na pamięci masowej](../titan/modules/storage.md#operations) |

## Co nowego w 0.4.16 {#release-0-4-16}

| Obszar | Co się dla Ciebie zmienia |
| --- | --- |
| Zdalne wdrożenia | Gdy połączenie zostanie przerwane, kontroler może ponowić próbę, korzystając z wyniku uruchomienia węzła odbierającego oraz sprawdzonych plików. Częściowe uruchomienie raportuje aplikacje działające już online. [Odzyskiwanie wdrożenia](../omnitron/releases.md) |
| Dokumentacja | Lumen zachowuje nagłówki tabel i wyrównanie kolumn w formatach HTML, Markdown i PDF. Komentarze w kodzie pozostają czytelne w obu motywach. Ścieżka nawigacyjna (breadcrumbs) dopasowuje się do aktywnego motywu już od pierwszej wyrenderowanej strony. [Lumen](../lumen/architecture.md) |
| Aplikacje React | Prism zachowuje stan komponentów podrzędnych po przebudowaniu listy dostawców (providers). Netron izoluje domyślne sesje w pamięci dla każdego klienta i respektuje jawnie wskazaną pamięć przeglądarki w kliencie React oraz dostawcy uwierzytelniania. [Netron dla React](../frontend/netron/multi-backend.md) |
| Powiadomienia | Zamknięcie Rotif podczas uruchamiania zwalnia oczekujących wydawców. Subskrypcje wieloprocesowe zachowują pełne wzorce kanałów. [Powiadomienia Titan](../titan/modules/notifications.mdx) |

## Co nowego w 0.4.15 {#release-0-4-15}

| Jeśli chcesz… | Zacznij tutaj |
| --- | --- |
| Pracować z kilkoma agentami w jednym projekcie | Utwórz pokój, wybierz lidera i podłącz lokalne adaptery. Członkowie mogą udostępniać notatki i przejmować zadania. [Agent Studio](../omnitron/studio.md#team-room) |
| Zautomatyzować operację | Narysuj przepływ, wyświetl podgląd przykładowego zdarzenia i przejrzyj jego następną rewizję przed aktywacją. Inny zarejestrowany kontroler może otrzymać nieaktywny szkic do własnego przeglądu. [Przepływy zdarzeń](../omnitron/flows.md) |
| Dowiedzieć się, dlaczego węzeł zgłosił alert pamięci masowej | Sprawdź obserwacje RAID i NVMe zgłaszającego węzła Linux w Console. [Stan pamięci masowej hosta](../omnitron/diagnostics.md#host-storage-health) |
| Zbudować witrynę z dokumentacją | Lumen oddaje sterowanie między stronami podczas równoległego renderowania i może serwować opublikowaną generację bez ładowania swojego renderera. [Renderowanie dużego korpusu](../lumen/architecture.md#rendering-a-large-corpus) |

Wydanie obejmuje również aktualizacje kontrolera, retencję wydań, Netron React oraz Prism. Pełną listę i wcześniejsze wydania znajdziesz w [dzienniku zmian repozytorium](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Dopasowanie instalacji do jej kodu źródłowego {#versioning-policy}

1. Sprawdź zainstalowany pakiet za pomocą `npm ls @omnitron-dev/titan` lub podstaw pakiet używany przez Twoją aplikację.
2. Otwórz pasujący tag Git. Jego manifesty deklarują obsługiwane środowiska uruchomieniowe oraz zakresy zależności równorzędnych (peer dependencies).
3. W przypadku zmian oznaczonych jako **main**, przed oparciem na nich kodu sprawdź wskazany commit. **Design proposal** oznacza specyfikację zawierającą prace, które dopiero wymagają implementacji.

### Jak wyrównywane są wersje pakietów {#per-package-versioning}

Przepływ wydań Xec przenosi przygotowane notatki **Unreleased** do sekcji z numerem wersji podczas przygotowywania wydania. Repozytorium używa jednej wersji wydania dla całego publikowanego zestawu. Niezależne projekty, takie jak Xec i Kysera, mają własne historie wydań. [Proces wydawniczy](./contributing.md#release-process)

### Zgodność przed wersją 1.0 {#pre-10-exception}

Wydanie pomocnicze (minor) przed wersją 1.0 może zmieniać publiczne kontrakty. Podczas aktualizowania niezależnie wdrażanych usług sprawdzaj klienta i serwer razem.

## Planowanie aktualizacji {#upgrade-guides}

Przeczytaj pośrednie wpisy w dzienniku zmian, przypnij swój graf zależności i przetestuj ścieżki używane przez Twój projekt. Aktualizacja środowiska uruchomieniowego wymaga również zgodnej kompilacji aplikacji oraz przetestowanej ścieżki odzyskiwania. [Zgodność](../reference/compatibility.md) · [Aktualizacje środowiska uruchomieniowego](../omnitron/cli.md#local-runtime-updates)

### Identyfikacja zmian łamiących zgodność {#breaking-change-communication}

Porównaj dzienniki zmian z obu tagów, publiczne deklaracje i notatki migracyjne dla ścieżek używanych przez Twoją aplikację. [Przewodniki migracji](../titan/migrations/index.md) opisują konkretne przejścia i wskazują proponowane rozwiązania projektowe.

### Sprawdzanie okresu wsparcia {#support-windows}

Wymagania dotyczące środowiska uruchomieniowego znajdziesz w dokumencie [Zgodność](../reference/compatibility.md). [Polityka bezpieczeństwa](./security.md#supported-versions) określa linie wydań objęte wsparciem dla zgłoszeń podatności.

## Śledzenie wydań {#subscribe-to-releases}

### Daty publikacji {#release-cadence}

Do określenia daty wydania użyj tagu Git. [Rejestr pakietów](../getting-started/package-registry.md) zapisuje czas importu dla zmigrowanych archiwów. Podczas porównywania wydań sprawdź dokładną wersję pakietu i jego sumę integralności.

GitHub udostępnia [archiwum wydań](https://github.com/omnitron-dev/omni/releases) oraz [kanał Atom](https://github.com/omnitron-dev/omni/releases.atom). Aby sprawdzić pakiet niezależnie, uruchom `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Powiązane odniesienia {#see-also}

Znajdź pakiet według jego roli w [indeksie pakietów](../reference/packages.md) lub sprawdź publiczny symbol w [indeksie API](../reference/api-index.mdx).
