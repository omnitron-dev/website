---
sidebar_position: 3
id: "pl/community/changelog"
slug: "/pl/docs/community/changelog"
title: "Informacje o wydaniach"
description: "Co trafiło do Omnitron, gdzie znaleźć odpowiadający kod źródłowy oraz jak zaplanować aktualizację."
locale: "pl"
canonicalId: "community/changelog"
canonicalSha256: "270e13247ee784de"
---

# Informacje o wydaniach {#release-notes}

[Indeks API](../reference/api-index.mdx) obejmuje 35 pakietów w wydaniu
[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40).
Na tej stronie wyróżniono zmiany mające wpływ na konfigurację, kod aplikacji i operacje.
Pełną historię wszystkich wydań zawiera [kompletny dziennik zmian](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Co trafiło do wersji 0.4.40 {#where-to-find-release-notes}

| Zadanie | Co warto sprawdzić |
| --- | --- |
| Przegląd kopii zapasowych i zakresu przestrzeni roboczej w [Console](../omnitron/console.md#backups) | Pasek boczny i paleta poleceń grupują zadania kontrolera oraz projektu w pięciu sekcjach. Nowa strona **Kopie zapasowe** (`/backups`) prezentuje pokrycie, przeszukiwalne rekordy archiwów i potwierdzenia operacji. Edycja docelowego adresu SSH węzła czyści wcześniejsze poświadczenia i wymaga ich jawnego wskazania. |
| Przeładowanie lokalnego modułu Lua bramy | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) porównuje jedną zmianę `lua/*.lua` między dwoma commitami Git względem aktywnie zamontowanych plików i weryfikuje zastępcze procesy robocze OpenResty bez zatrzymywania kontenera. |
| Wznowienie po odrzuceniu bezpośredniego przesyłania do bramy | Odbiorca zapisuje otrzymywane pliki archiwów z uprawnieniami przypisanego konta usługi (`0600`) i przed publikacją sprawdza tożsamość pliku. [Przygotowanie bramy](../omnitron/releases.md#prepare-gateway) obsługuje po odrzuceniu jedną zweryfikowaną ponowną próbę dotyczącą wyłącznie zasobów statycznych. |
| Wznowienie przerwanego przekazania backendu | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspekcjonuje przerwane uruchomienie w trybie tylko do odczytu. Zarządzane instalacje użytkownika w systemie macOS weryfikują wyrejestrowanie nadzoru i obsługują [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) po zakończeniu działania przywróconego źródła. |
| Ograniczenie czasu łagodnego zamykania w [Titan](../titan/application/shutdown.md#appstop-options) | Bezpośrednie wywołanie `app.stop({ timeout })` współdzieli jeden monotoniczny limit czasu dla opróżniania ruchu, hooków, zadań zamykania, zwalniania zasobów, zatrzymania Netron oraz procedur czyszczących. |
| Przewidywalne zarządzanie fokusem i przewijaniem w UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) zamyka szufladę nawigacji oraz zwalnia pułapkę fokusu i blokadę przewijania po przejęciu widoku przez układ desktopowy. [Graf wiedzy](../frontend/prism/components.md#knowledgegraph) nadaje etykietę rozwiniętemu oknu dialogowemu na podstawie tytułu i przywraca fokus do przycisku Expand. [Karty Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) utrzymują aktywność zogniskowanych paneli podczas hydracji i odraczają zwijanie panelu na czas wciśnięcia wskaźnika. |

## Co trafiło do wersji 0.4.39 {#release-0-4-39}

| Zadanie | Co warto sprawdzić |
| --- | --- |
| Zatwierdzanie [partii zdarzeń Titan](../titan/modules/events.mdx#transactions) | Zatwierdzenie czeka teraz na każde potwierdzenie odbioru i przerywa działanie w razie błędu. Każdej partii używaj jednokrotnie i uzgadniaj wcześniejsze efekty. |
| Zachowanie niezapisanej pracy | [Powiadomienia o aktualizacjach Prism](../frontend/prism/components.md#update-notices) odróżniają nową kompilację od nieudanego wczytania zasobu. [Console](../omnitron/console.md#publishing-console-updates) oferuje przeładowanie z zachowaniem otwartych edytorów. |
| Diagnozowanie restartu | Podczas odczytu gotowości korzystaj z [generacji uruchomienia](../omnitron/console.md#which-launch). Historia logów może obejmować wiele restartów. Odmowa dostępu czyści powiązane migawki. |
| Poprawa pierwszego renderowania | [Układy Lumen](../lumen/this-site.md#client-asset-url) potrafią wstępnie ładować czcionki z odciskiem palca w nazwie i współdzielić identyczne adresy URL arkuszy CSS. Prism ustawia aktywną stronę na pasku bocznym jeszcze przed aktywacją. |
| Przegląd nowszej gałęzi | [Przypnij obie rewizje źródłowe](../omnitron/releases.md#published-source) dla pojedynczej aktualizacji. Zarejestrowana kopia robocza pozostaje na miejscu. |
| Weryfikacja wcześniejszych dowodów infrastrukturalnych | [Kontrole montowań](../omnitron/backend-handoff.md#historical-mounts) mogą zweryfikować kompletne potwierdzenie historyczne przy użyciu tej samej obserwacji Dockera. Natywne dostarczanie uwzględnia w budżecie czasu zarówno walidację archiwum, jak i jego rozpakowanie. |

## Co trafiło do wersji 0.4.38 {#release-0-4-38}

| Zadanie | Zmiana |
| --- | --- |
| Instalacja pakietów | Stacje robocze i środowiska CI mogą [pobierać pakiety bez logowania](../getting-started/package-registry.md). Publikacja nadal wymaga zarządzanego wydawcy. |
| Potwierdzanie lokalnego dostarczania zdarzeń | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) pozwala producentowi poczekać na natychmiastowych odbiorców przed oznaczeniem elementu skrzynki nadawczej jako dostarczonego. Konsumenci nadal muszą obsługiwać duplikaty. |
| Aktualizacja bramy | Zweryfikowana [zmiana bramy](../omnitron/releases.md#prepare-gateway) może przygotować jeden istniejący moduł Lua OpenResty na zgodnych hostach. Przegląd obejmuje działające procesy robocze, oba drzewa katalogów oraz wydanie powrotne. |
| Ocena nieudanego uruchomienia | Zachowana ścieżka wdrożeniowa sprawdza świeże wyniki sond HTTP. Wielokrotne zaobserwowanie tego samego błędu z pamięci podręcznej nie uprawnia do wycofania zmian. |
| Odzyskiwanie publikacji | Jeśli brakuje wyłącznie wydania w GitHub, przed jego naprawą [zweryfikuj oryginalną przestrzeń roboczą wydania](./contributing.md#browser-approval-for-a-package-batch). |

## Ostatnie zmiany według zadań {#recent-changes}

- **0.4.37** wprowadziło zachowywanie infrastruktury jako domyślne zachowanie
  dla aktualizacji stosów Xec. Istniejące bramy bezpośrednie mogą przygotować
  nowe zasoby statyczne przed przełączeniem. Najpierw sprawdź [warunki przyjęcia wydania](../omnitron/releases.md).
- **0.4.35–0.4.36** dodały nadzorowane przejście SDK rejestru oraz przygotowywanie
  migawki wycofania w trakcie dalszego działania aplikacji.
- **0.4.32** dodało obsługiwane z klawiatury kopiowanie kodu źródłowego w Lumen.
  Netron React wzbogacono o usuwanie zapytań i czyszczenie pamięci podręcznej dla zamontowanych widoków.

## Co trafiło do wersji 0.4.17 {#release-0-4-17}

| Obszar | Co się zmienia dla Ciebie |
| --- | --- |
| Odzyskiwanie dostępu | Właściciel instalacji może zarejestrować klucz dostępu (passkey) i przechowywać jednorazowe kody offline. Sparowana aplikacja może następnie zastąpić hasło właściciela oraz unieważnić wcześniejsze sesje. [Odzyskiwanie konta właściciela](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK projektu | Wydanie może wymagać archiwów SDK zatwierdzonych razem z aplikacją. Po zakończeniu lokalnego rozwoju przywróć tę dystrybucję za pomocą `omnitron sdk vendored` i zweryfikuj zainstalowane pliki poleceniem `omnitron sdk status`. [Wybór SDK](../omnitron/releases.md) |
| Magazyn obiektów | Operacje kopiowania w S3 zachowują klucze zawierające znaki Unicode, spacje i dosłowne sekwencje procentowe. [Operacje na magazynie](../titan/modules/storage.md#operations) |

## Co trafiło do wersji 0.4.16 {#release-0-4-16}

| Obszar | Co się zmienia dla Ciebie |
| --- | --- |
| Zdalne wdrożenia | Po zerwaniu połączenia kontroler może wykorzystać wynik uruchomienia z węzła docelowego i sprawdzone pliki do ponowienia próby. Częściowe uruchomienie raportuje aplikacje działające już online. [Odzyskiwanie wdrożeń](../omnitron/releases.md) |
| Dokumentacja | Lumen zachowuje nagłówki tabel i wyrównanie kolumn w formatach HTML, Markdown i PDF. Komentarze w kodzie pozostają czytelne w obu motywach. Ścieżka nawigacji podąża za aktywnym motywem już od pierwszej wyrenderowanej strony. [Lumen](../lumen/architecture.md) |
| Aplikacje React | Prism zachowuje stan komponentów podrzędnych po przebudowaniu listy dostawców. Netron izoluje domyślne sesje w pamięci na klienta i respektuje jawną pamięć przeglądarki w swoim kliencie React oraz dostawcy uwierzytelniania. [Netron dla React](../frontend/netron/multi-backend.md) |
| Powiadomienia | Zamknięcie Rotif podczas uruchamiania zwalnia oczekujących wydawców. Subskrypcje wieloprocesowe zachowują pełne wzorce kanałów. [Powiadomienia Titan](../titan/modules/notifications.mdx) |

## Co trafiło do wersji 0.4.15 {#release-0-4-15}

| Jeśli chcesz… | Zacznij tutaj |
| --- | --- |
| Pracować z wieloma agentami w jednym projekcie | Utwórz pokój, wybierz prowadzącego i podłącz lokalne adaptery. Członkowie mogą udostępniać notatki i przejmować zadania. [Agent Studio](../omnitron/studio.md#team-room) |
| Zautomatyzować operację | Narysuj przepływ, podejrzyj przykładowe zdarzenie i przejrzyj kolejną rewizję przed aktywacją. Inny zarejestrowany kontroler może otrzymać nieaktywną wersję roboczą do własnego przeglądu. [Przepływy zdarzeń](../omnitron/flows.md) |
| Ustalić, dlaczego węzeł zgłosił alert magazynu | Sprawdź w Console odczyty macierzy RAID i dysków NVMe raportującego węzła Linux. [Kondycja magazynu hosta](../omnitron/diagnostics.md#host-storage-health) |
| Zbudować witrynę dokumentacji | Lumen oddaje sterowanie między stronami podczas równoległego renderowania i potrafi serwować opublikowaną generację bez ładowania swojego renderera. [Renderowanie dużej kolekcji dokumentów](../lumen/architecture.md#rendering-a-large-corpus) |

To wydanie obejmuje również aktualizacje kontrolera, retencję wydań, Netron React oraz Prism. Pełną listę i starsze wydania znajdziesz w [dzienniku zmian repozytorium](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Dopasowanie instalacji do kodu źródłowego {#versioning-policy}

1. Sprawdź zainstalowany pakiet poleceniem `npm ls @omnitron-dev/titan` lub podstaw nazwę pakietu używanego przez Twoją aplikację.
2. Otwórz odpowiadający tag Git. Jego manifesty deklarują obsługiwane środowiska uruchomieniowe oraz zakresy zależności równorzędnych (peer dependencies).
3. W przypadku zmian oznaczonych jako **main**, przed oparciem na nich kodu sprawdź wskazany commit. **Design proposal** oznacza specyfikację zawierającą prace jeszcze do zaimplementowania.

### Jak wyrównywane są wersje pakietów {#per-package-versioning}

Przepływ wydawniczy Xec przenosi opracowane notatki z sekcji **Unreleased** do sekcji wersji podczas przygotowywania wydania. Repozytorium używa jednej wspólnej wersji wydania dla całego publikowanego zestawu. Niezależne projekty, takie jak Xec i Kysera, mają własną historię wydań. [Proces wydawniczy](./contributing.md#release-process)

### Zgodność przed wersją 1.0 {#pre-10-exception}

Wydanie minor przed wersją 1.0 może zmieniać kontrakty publiczne. Podczas aktualizacji niezależnie wdrażanych usług sprawdzaj jednocześnie klienta i serwer.

## Planowanie aktualizacji {#upgrade-guides}

Przeczytaj pośrednie wpisy w dzienniku zmian, przypnij graf zależności i przetestuj ścieżki używane przez Twój projekt. Aktualizacja środowiska uruchomieniowego wymaga również zgodnej kompilacji aplikacji oraz przetestowanej ścieżki odzyskiwania. [Zgodność](../reference/compatibility.md) · [Aktualizacje środowiska uruchomieniowego](../omnitron/cli.md#local-runtime-updates)

### Identyfikacja zmian łamiących zgodność {#breaking-change-communication}

Porównaj oba oznaczone tagami dzienniki zmian, deklaracje publiczne oraz uwagi migracyjne dla ścieżek używanych przez Twoją aplikację. [Przewodniki migracji](../titan/migrations/index.md) opisują konkretne przejścia i wskazują proponowane rozwiązania projektowe.

### Sprawdzanie wsparcia {#support-windows}

Wymagania dotyczące środowisk uruchomieniowych znajdziesz w dokumencie [Zgodność](../reference/compatibility.md). [Polityka bezpieczeństwa](./security.md#supported-versions) wskazuje obsługiwane linie wydań na potrzeby zgłaszania podatności.

## Śledzenie wydań {#subscribe-to-releases}

### Daty publikacji {#release-cadence}

Do ustalenia daty wydania użyj tagu Git. [Rejestr pakietów](../getting-started/package-registry.md) zapisuje czas importu dla zmigrowanych archiwów. Podczas porównywania wydań sprawdzaj dokładną wersję pakietu i jego sumę integralności.

GitHub udostępnia [archiwum wydań](https://github.com/omnitron-dev/omni/releases) oraz [kanał Atom](https://github.com/omnitron-dev/omni/releases.atom). Aby sprawdzić pakiet niezależnie, uruchom `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Powiązane odwołania {#see-also}

Znajdź pakiet według jego roli w [indeksie pakietów](../reference/packages.md) lub sprawdź publiczny symbol w [indeksie API](../reference/api-index.mdx).
