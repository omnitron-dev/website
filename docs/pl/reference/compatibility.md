---
id: "pl/reference/compatibility"
slug: "/pl/docs/reference/compatibility"
title: "Zgodność i status"
description: "Wymagania środowiska uruchomieniowego, granice pakietów, wersjonowanie oraz rozróżnienie między zaimplementowanymi API a propozycjami projektowymi."
locale: "pl"
canonicalId: "reference/compatibility"
canonicalSha256: "0fc9b649dfeaef01"
---

# Zgodność i status {#compatibility-and-status}

[Indeks API](./api-index.mdx) rejestruje migawkę Git publicznych eksportów. Porównaj wskazany tam commit z używaną kompilacją. W przypadku instalacji z rejestru sprawdź dostarczone deklaracje oraz tag dla dokładnej wersji swojego pakietu. [Informacje o wydaniach](../community/changelog.md) zawierają odnośniki do wdrożonych funkcji i ich przewodników.

| Obszar | Wymaganie lub granica |
| --- | --- |
| Titan | Node.js 22 lub nowszy (opcjonalnie Bun `>=1.2.0`), ESM |
| Lumen, `titan-lumen`, `netron-react` i `testing` | Node.js 22.12 lub nowszy (`>=22.12.0`) |
| CLI i demon Omnitron | Node.js 22.14+ dla gałęzi 22.x, 23.6+ dla 23.x lub 24+ ([wymagania instalacyjne](../getting-started/installation.md#prerequisites)) |
| Przestrzeń robocza ze źródłami | pnpm 12.16.1; używaj wersji z pola `packageManager` w katalogu głównym |
| Aplikacje TypeScript | Starsze dekoratory i metadane dekoratorów; zobacz [szybki start](../getting-started/quickstart.md) |
| RPC w przeglądarce | `netron-browser`; HTTP i WebSocket, niezależne od frameworka UI |
| Integracja z Reactem | `netron-react` i Prism; sprawdź ich `peerDependencies` w celu ustalenia zależności Reacta i UI |
| Inne środowiska uruchomieniowe | [Testy międzyśrodowiskowe](../testing/cross-runtime.md) obejmują wybrane pakiety; nie potwierdzają obsługi demona w środowiskach Bun ani Deno |
| IPC demona | Gniazda Unix; zweryfikuj system operacyjny i docelowe środowisko wdrożeniowe przed wdrożeniem demona |
| Udostępnianie infrastruktury | Docker dla infrastruktury opartej na kontenerach; [bare-metal](../deployment/bare-metal.md) ma osobne wymagania |
| Strona dokumentacji | Osobny konsument Lumen z własnym manifestem i wersją TypeScriptu; używaj kanonicznego mostka SDK dla nieopublikowanych źródeł oraz blokady rejestru dla wydanych pakietów |

## Zaimplementowane API a projekt {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) oraz [Przepływy zdarzeń](../omnitron/flows.md) obejmują przepływy pracy dostępne od wersji 0.4.15 (bieżące wydanie: `0.4.43`). Strony oznaczone jako **Design proposal** lub **Design RFC** opisują dodatkowe gwarancje lub zachowania na poziomie aplikacji. [Sekcja autoryzacji](../auth/index.md) zawiera takie propozycje; nie jest to przełącznik instalujący kompletny system uprawnień.

Demon definiuje role operatorskie `admin`, `operator` i `viewer`. Dostęp jest sprawdzany względem jawnej listy ról każdej metody. Poświadczenia płaszczyzny sterowania korzystają z osobnej tożsamości usługi. Zobacz [Uwierzytelnianie i RBAC](../omnitron/auth-rbac.md), aby poznać granice odpowiedzialności; aplikacje definiują własne role użytkowników końcowych.

## Wersjonowanie {#versioning}

Omnitron znajduje się przed wersją 1.0. Wydanie pomniejsze (minor) może zmienić publiczny kontrakt. Przed aktualizacją:

1. Przeczytaj [listę zmian](../community/changelog.md) i odpowiedni przewodnik migracji.
2. Zatwierdź plik blokady pakietów i buduj dokładnie z tego grafu zależności.
3. Skompiluj zarówno serwer, jak i klienta względem docelowego kontraktu.
4. Przetestuj rzeczywiste wywołanie RPC, uwierzytelnianie oraz procedurę odzyskiwania.
5. Zachowaj poprzedni artefakt aplikacji oraz plan odzyskiwania bazy danych.

Współdzielony typ wykrywa niezgodny kod podczas kompilacji. Nie zapobiegnie jednak wywołaniu nowszego serwera przez starszego, już wdrożonego klienta. Zaplanuj w takim przypadku zgodność wsteczną lub skoordynowane wdrożenie.

## Zgłaszanie problemu ze zgodnością {#reporting-a-compatibility-problem}

Dołącz wersję pakietu, wersję Node.js, system operacyjny, transport, konfigurację kompilatora oraz minimalną reprodukcję w [zgłoszeniu](https://github.com/omnitron-dev/omni/issues).
