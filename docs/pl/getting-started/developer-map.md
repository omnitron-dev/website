---
id: "pl/getting-started/developer-map"
slug: "/pl/docs/getting-started/developer-map"
title: "Mapa programisty"
description: "Bezpośrednie ścieżki od zadania programistycznego do przewodnika, dokumentacji API oraz kroku weryfikacji."
locale: "pl"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# Mapa programisty {#developer-map}

Wybierz zadanie, nad którym teraz pracujesz. Każda ścieżka łączy praktyczny
przewodnik z dokumentacją potrzebną, gdy aplikacja staje się bardziej złożona.

## Tworzenie backendu {#build-a-backend}

| Zadanie | Przewodnik | Weryfikacja |
| --- | --- | --- |
| Konfiguracja dostępu do pakietów | [Konfiguracja rejestru](./package-registry.md) | Odczytaj metadane pakietu i sprawdź hosta archiwum |
| Uruchomienie usługi | [Szybki start](./quickstart.md) · [Cykl życia](../titan/application/lifecycle.md) | Skompiluj, wykonaj jedno wywołanie RPC, poprawnie zatrzymaj |
| Organizacja zależności | [System modułów](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | Rozwiąż graf zależności i przetestuj nadpisania |
| Przechowywanie danych | [Baza danych](../titan/modules/database.mdx) | Uruchom migracje i przetestuj wycofywanie transakcji |
| Uwierzytelnianie wywołań | [Wydawanie tokenów](../auth/token-issuance.md) · [Uwierzytelnianie RPC](../titan/netron/authentication.md) | Przetestuj brakujące, wygasłe i niewystarczające poświadczenia |
| Izolacja najemców | [Strażnicy kontekstu](../titan/modules/rls.md) · [Baza danych](../titan/modules/database.mdx) | Spróbuj odczytu i zapisu między najemcami |
| Koordynacja pracy | [Blokady](../titan/modules/lock.mdx) · [Harmonogram](../titan/modules/scheduler.mdx) | Przetestuj utratę blokady, nakładające się zadania i zamykanie |
| Odzyskiwanie po awariach zależności | [Odporność](../titan/resilience/overview.md) | Przetestuj przekroczenie czasu, wyczerpanie zasobów i przywracanie sprawności |

## Tworzenie interfejsu {#build-an-interface}

| Zadanie | Przewodnik | Weryfikacja |
| --- | --- | --- |
| Wywołanie RPC z dowolnego UI | [Klient przeglądarkowy](../frontend/netron/browser.md) | Połącz, wywołaj, obsłuż typowany błąd, rozłącz |
| Zapytania z Reacta | [Integracja z Reactem](../frontend/netron/react.md) · [Buforowanie](../frontend/netron/caching.md) | Stan ładowania, brak danych, błąd, mutacja i unieważnianie pamięci podręcznej |
| Komponowanie ekranu | [Komponenty Prism](../frontend/prism/components.md) · [Układy](../frontend/prism/layouts.md) | Nawigacja klawiaturą i wąski widok |
| Pobieranie danych wejściowych | [Formularze](../frontend/prism/forms.md) | Walidacja po stronie klienta i odrzucenie po stronie serwera |
| Utrwalanie preferencji | [Stan](../frontend/prism/state.md) · [Motyw](../frontend/prism/theme.md) | Hydracja i migracja utrwalonego stanu |
| Wywołanie endpointu REST | [Klient HTTP](../frontend/prism/http.md) | Anulowanie i jawna polityka ponowień |
| Dostosowanie kodu komponentu | [Prism CLI](../frontend/prism/cli.md) | Przejrzyj skopiowany kod i różnice względem rejestru |
| Walidacja dostępności | [Dostępność](../frontend/prism/accessibility.md) | Fokus, etykiety, oba motywy i powiększenie |

## Testowanie i utrzymanie {#test-and-operate}

| Zadanie | Przewodnik | Weryfikacja |
| --- | --- | --- |
| Testowanie modułu | [Testowanie](../testing/index.md) · [Narzędzia pomocnicze do testów](../testing/testing-package.md) | Zaczekaj na czyszczenie; odizoluj stan i pamięć masową |
| Nadzorowanie aplikacji | [Operacje](../omnitron/overview.md) · [Konfiguracja](../omnitron/configuration.md) | Zachowanie kontroli kondycji, restartu i zamykania |
| Wydanie wersji | [Cykl życia wydania](../omnitron/releases.md) | Zbuduj, zweryfikuj bramki, wdróż, poświadcz i przećwicz wycofanie |
| Diagnozowanie wdrożenia | [CLI](../omnitron/cli.md) · [Obserwowalność](../omnitron/observability.md) | Sprawdź rzeczywiste środowisko uruchomieniowe i jego wnioski diagnostyczne |
| Przygotowanie produkcji | [Gotowość produkcyjna](../deployment/production-readiness.md) | Przetestuj procedury awarii i odzyskiwania |

## Tworzenie projektów i automatyzacja pracy {#projects-and-automation}

| Zadanie | Przewodnik | Weryfikacja |
| --- | --- | --- |
| Wybór szablonu startowego | [Projekty i stosy](../omnitron/projects.md#choose-a-project) | Uruchom wygenerowaną usługę, operację bazodanową lub zadanie Xec |
| Podłączenie zespołu agentów | [Agent Studio](../omnitron/studio.md#team-room) | Przypisz ograniczone zadanie i sprawdź jego wynik w pokoju projektu |
| Reakcja na zdarzenie hosta | [Przepływy zdarzeń](../omnitron/flows.md#disk-space) | Podejrzyj odczyty normalne, niskiej przestrzeni i odzyskiwania przed aktywacją |
| Inspekcja przerwanego uruchomienia | [Potoki](../omnitron/automation.md) | Porównaj wyniki kroków ze zdalnymi potwierdzeniami przed wznowieniem |

## Znajdź dokładne API {#find-the-exact-api}

Skorzystaj z [indeksu pakietów](../reference/packages.md), aby wybrać zależność,
oraz z [indeksu API](../reference/api-index.mdx), aby znaleźć eksport lub ścieżkę
importu. [Mapa modułów](../titan/modules/module-map.mdx) wyjaśnia kompozycję.
[Słownik pojęć](../reference/glossary.md) ujednolica terminologię.

Strony oznaczone jako **Design RFC** opisują architekturę aplikacji wymagającą
dodatkowej implementacji. Przed przyjęciem struktury kodu z dokumentu RFC
przeczytaj dokumentację dostarczonego modułu.
