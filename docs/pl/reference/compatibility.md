---
id: "pl/reference/compatibility"
slug: "/pl/docs/reference/compatibility"
title: "Kompatybilność i status"
description: "Wymagania środowiska uruchomieniowego, granice pakietów, wersjonowanie oraz rozróżnienie między zaimplementowanym API a propozycjami projektowymi."
locale: "pl"
canonicalId: "reference/compatibility"
canonicalSha256: "b42719a612b51724"
---

# Kompatybilność i status {#compatibility-and-status}

[Indeks API](./api-index.mdx) zapisuje migawkę Git publicznych eksportów. Porównaj widoczny tam commit z używanym buildem. W przypadku instalacji z rejestru sprawdź dostarczone deklaracje oraz tag odpowiadający dokładnej wersji pakietu. [Informacje o wydaniach](../community/changelog.md) zawierają odnośniki do wydanych funkcji i ich przewodników.

| Obszar | Wymaganie lub granica |
| --- | --- |
| Titan | Node.js 22 lub nowszy (opcjonalnie Bun `>=1.2.0`), ESM |
| Lumen, `titan-lumen`, `netron-react` i `testing` | Node.js 22.12 lub nowszy (`>=22.12.0`) |
| Omnitron CLI i demon | Node.js 22.14+ na linii 22.x, 23.6+ na linii 23.x lub 24+ ([wymagania instalacyjne](../getting-started/installation.md#prerequisites)) |
| Dziennik zadań pamięci masowej (`openStorageJournal`) | Host POSIX oraz `node:sqlite` w Node.js z `enableDefensive` i `StatementSync.prototype.iterate` (przetestowana baza: Node.js 24.13.0) |
| Źródłowa przestrzeń robocza | pnpm 12.31.0; użyj wersji wskazanej w polu `packageManager` w katalogu głównym |
| Aplikacje TypeScript | Starsze dekoratory i metadane dekoratorów; zobacz [szybki start](../getting-started/quickstart.md) |
| RPC w przeglądarce | `netron-browser`; HTTP i WebSocket, niezależnie od frameworka UI |
| Integracja z Reactem | `netron-react` i Prism; sprawdź ich `peerDependencies` pod kątem zależności Reacta i UI |
| Inne środowiska uruchomieniowe | [Testy międzyśrodowiskowe](../testing/cross-runtime.md) obejmują wybrane pakiety; nie potwierdzają obsługi demona na Bun ani Deno |
| IPC demona | Gniazda Uniksa; zweryfikuj swój system operacyjny i środowisko docelowe przed wdrożeniem demona |
| Prowizjonowanie infrastruktury | Docker dla infrastruktury kontenerowej; [bare-metal](../deployment/bare-metal.md) ma osobne wymagania |
| Witryna dokumentacji | Osobny konsument Lumen z własnym manifestem i wersją TypeScriptu; użyj kanonicznego mostka SDK dla nieopublikowanych źródeł oraz pliku blokady rejestru dla wydanych pakietów |

## Zaimplementowane API a projekt {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) oraz [Przepływy zdarzeń](../omnitron/flows.md) zawierają przepływy pracy dostępne od wersji 0.4.15 (bieżące wydanie: `0.4.47`). Strony oznaczone jako **Propozycja projektowa** lub **Projekt RFC** opisują dodatkowe gwarancje lub zachowanie na poziomie aplikacji. [Sekcja autoryzacji](../auth/index.md) zawiera tego typu projekty; nie jest to przełącznik instalujący kompletny system uprawnień.

Demon definiuje role operatorskie `admin`, `operator` oraz `viewer`. Dostęp jest sprawdzany względem jawnej listy ról przypisanej do każdej metody. Poświadczenia płaszczyzny sterowania korzystają z osobnej tożsamości usługi. Zobacz [Uwierzytelnianie i RBAC](../omnitron/auth-rbac.md), aby poznać granice tego modelu; aplikacje definiują własne role użytkowników końcowych.

## Wersjonowanie {#versioning}

Omnitron znajduje się przed wersją 1.0. Wydanie pomniejsze może zmienić publiczny kontrakt.
Przed aktualizacją:

1. Przeczytaj [listę zmian](../community/changelog.md) oraz odpowiedni przewodnik migracji.
2. Zatwierdź w repozytorium plik blokady pakietów i buduj dokładnie z tego grafu zależności.
3. Skompiluj zarówno serwer, jak i klienta względem docelowego kontraktu.
4. Przetestuj rzeczywiste wywołanie RPC, uwierzytelnianie oraz procedurę odzyskiwania.
5. Zachowaj poprzedni artefakt aplikacji oraz plan odzyskiwania bazy danych.

Współdzielony typ wykrywa niezgodny kod podczas kompilacji. Nie może jednak zapobiec sytuacji, w której starszy, już wdrożony klient wywołuje nowszy serwer. Zaplanuj wsteczną kompatybilność lub skoordynowane wdrożenie na taki przypadek.

## Zgłaszanie problemu z kompatybilnością {#reporting-a-compatibility-problem}

Dołącz wersję pakietu, wersję Node.js, system operacyjny, transport, konfigurację kompilatora oraz minimalną reprodukcję problemu w [zgłoszeniu](https://github.com/omnitron-dev/omni/issues).
