---
id: "pl/reference/compatibility"
slug: "/pl/docs/reference/compatibility"
title: "Zgodność i status"
description: "Wymagania środowiska uruchomieniowego, granice pakietów, wersjonowanie oraz rozróżnienie między zaimplementowanymi API a propozycjami projektowymi."
locale: "pl"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# Zgodność i status {#compatibility-and-status}

[Indeks API](./api-index.mdx) rejestruje migawkę Git publicznych eksportów. Porównaj wyświetlony tam commit z używaną kompilacją. W przypadku instalacji z rejestru sprawdź dostarczone deklaracje oraz tag dla dokładnej wersji pakietu. [Informacje o wydaniu](../community/changelog.md) zawierają odnośniki do dostarczonych funkcji i ich przewodników.

| Obszar | Wymaganie lub granica |
| --- | --- |
| Titan | Node.js 22 lub nowszy, ESM |
| Omnitron CLI i demon | Node.js 22.14+ w gałęzi 22.x, 23.6+ w gałęzi 23.x lub 24+ ([wymagania instalacyjne](../getting-started/installation.md#prerequisites)) |
| Przestrzeń robocza źródeł | pnpm 12.16.1; użyj wersji z głównego pola `packageManager` |
| Aplikacje TypeScript | Starsze dekoratory (legacy decorators) i metadane dekoratorów; zobacz [szybki start](../getting-started/quickstart.md) |
| RPC w przeglądarce | `netron-browser`; HTTP i WebSocket, niezależne od frameworka UI |
| Integracja z Reactem | `netron-react` i Prism; sprawdź ich `peerDependencies` pod kątem zależności React i UI |
| Inne środowiska uruchomieniowe | [Testy międzyśrodowiskowe](../testing/cross-runtime.md) obejmują wybrane pakiety; nie potwierdzają obsługi demona na Bun ani Deno |
| IPC demona | Gniazda uniksowe (Unix sockets); zweryfikuj system operacyjny i cel wdrożenia przed przyjęciem demona |
| Prowizjonowanie infrastruktury | Docker dla infrastruktury kontenerowej; [bare-metal](../deployment/bare-metal.md) ma osobne wymagania |
| Witryna dokumentacji | Osobny konsument Lumen z własnym manifestem i wersją TypeScript; użyj kanonicznego mostka SDK dla nieopublikowanych źródeł oraz blokady rejestru dla wydanych pakietów |

## Zaimplementowane API a projekt {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) oraz [Przepływy zdarzeń](../omnitron/flows.md) zawierają przepływy pracy gotowe do użycia w wersji 0.4.15. Strony oznaczone jako **Design proposal** lub **Design RFC** opisują dodatkowe gwarancje lub zachowanie na poziomie aplikacji.
[Sekcja autoryzacji](../auth/index.md) zawiera takie projekty; nie jest to
przełącznik instalujący kompletny system uprawnień.

Demon definiuje role operatora `admin`, `operator` i `viewer`. Dostęp jest
sprawdzany względem jawnej listy ról każdej metody. Poświadczenia płaszczyzny sterowania
używają osobnej tożsamości usługi. Zobacz [Uwierzytelnianie i RBAC](../omnitron/auth-rbac.md),
aby poznać granice; aplikacje definiują własne role użytkowników końcowych.

## Wersjonowanie {#versioning}

Omnitron jest przed wersją 1.0. Wydanie minor może zmienić publiczny kontrakt.
Przed aktualizacją:

1. Przeczytaj [dziennik zmian](../community/changelog.md) i odpowiedni przewodnik migracji.
2. Zatwierdź plik blokady pakietów (lockfile) i zbuduj projekt z dokładnie tego grafu zależności.
3. Skompiluj zarówno serwer, jak i klienta względem docelowego kontraktu.
4. Przetestuj rzeczywiste wywołanie RPC, uwierzytelnianie oraz procedurę odzyskiwania.
5. Zachowaj poprzedni artefakt aplikacji oraz plan odzyskiwania bazy danych.

Współdzielony typ wyłapuje niekompatybilny kod podczas kompilacji. Nie zapobiegnie
jednak wywołaniu nowszego serwera przez starszego, już wdrożonego klienta.
Na taką okoliczność zaplanuj kompatybilność wsteczną lub skoordynowane wdrażanie.

## Zgłaszanie problemu ze zgodnością {#reporting-a-compatibility-problem}

Dołącz wersję pakietu, wersję Node.js, system operacyjny, transport,
konfigurację kompilatora oraz minimalną reprodukcję w
[zgłoszeniu](https://github.com/omnitron-dev/omni/issues).
