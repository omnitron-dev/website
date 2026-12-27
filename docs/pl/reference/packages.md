---
sidebar_position: 1
id: "pl/reference/packages"
slug: "/pl/docs/reference/packages"
title: "Indeks pakietów"
description: "Wszystkie pakiety publikowane z monorepo, pogrupowane według roli."
locale: "pl"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# Indeks pakietów {#package-index}

Te pakiety pochodzą z [prywatnego rejestru Omnitron](../getting-started/package-registry.md). Skonfiguruj projekt i sprawdź dostęp do odczytu przed uruchomieniem poleceń instalacyjnych.

Wybierz pakiet odpowiednio do części systemu, którą budujesz. [Indeks API](./api-index.mdx) zawiera listę publicznych punktów wejścia oraz deklaracji symboli dla zindeksowanego commita. W przypadku źródłowego SDK lub aplikacji z mieszanymi wersjami sprawdź [przewodnik kompatybilności](./compatibility.md) oraz [granice kompozycji](../foundations/composition.md).

## Po stronie serwera / Backend {#server-side--backend}

### Rdzeń frameworka {#core-framework}

| Pakiet | Opis | Wymagany? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backendowy — DI, moduły, cykl życia, **serwerowy Netron z wbudowanymi wszystkimi 4 transportami (HTTP/WS/TCP/Unix)**, walidacja, obsługa błędów | ✓ |

`@omnitron-dev/titan` jest **samowystarczalny**. Serwerowy
Netron — w tym wszystkie transporty — jest dostarczany wewnątrz niego jako eksporty
podścieżek (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Po stronie serwera nie jest potrzebny żaden dodatkowy pakiet.

### Moduły backendowe (opcjonalne) {#backend-modules-opt-in}

Oddzielnie instalowane pakiety z tego samego wydania przestrzeni roboczej. Zainstaluj zadeklarowane
zależności peer oraz opcjonalne sterowniki dla wybranego backendu; nie wnioskuj o niezależnej
kompatybilności wersji na podstawie granic pakietów.

| Pakiet | Przeznaczenie |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Uwierzytelnianie JWT (HS256 / RS256 / ES256, JWKS, pamięć podręczna tokenów) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | Pamięć podręczna LRU/LFU oraz opcjonalny adapter L2 dostarczany przez wywołującego |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migracje + wtyczka RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Wykrywanie usług oparte na Redis + sygnalizacja heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Wewnątrzprocesowa szyna zdarzeń z historią |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sondy zdrowia i gotowości (w stylu k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Rozproszone blokady Redis (skrypty Lua, własność oparta na UUID) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Usługi dokumentacji hostowane w Titan, filtrowanie dostępu, edycja na żywo i adapter MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Usługa SMTP, szablony oraz opcjonalny trwały worker outbox oparty na SQL |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Natywne liczniki / wskaźniki / histogramy i magazyn szeregów czasowych; opcjonalny eksport tekstowy |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Wielokanałowe dostarczanie + DLQ + komunikacja rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Menedżer procesów / pule workerów / autoskalowanie |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Ograniczanie ruchu (token-bucket / sliding-window / fixed-window) |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Klient Redis (klastry, sentinel, nazwane instancje) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptery obiektowe dla lokalnego systemu plików i S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Zadania cron / interwały / timeouty z utrwalaniem stanu |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetria typu store-and-forward (oparta na WAL) |

## Po stronie przeglądarki / Frontend {#browser-side--frontend}

| Pakiet | Framework | Kiedy wymagany |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Niezależny od frameworka** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Budujesz klienta przeglądarkowego wywołującego backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Tylko React** — opcjonalna warstwa na bazie netron-browser | Twój frontend używa biblioteki React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Tylko React** — system projektowy oparty na MUI v9 | Twój frontend używa biblioteki React i potrzebujesz gotowych komponentów |

**Macierz zastosowań:**

| Stack frontendowy | Co zainstalować |
| -------------- | ------- |
| Vanilla JS / TypeScript | tylko `netron-browser` |
| Vue 3 | tylko `netron-browser` (opakuj w `reactive`/`ref`) |
| Svelte | tylko `netron-browser` (opakuj w stores) |
| Solid | tylko `netron-browser` (opakuj w signals) |
| Angular | tylko `netron-browser` (opakuj w serwisy / RxJS) |
| Lit | tylko `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ opcjonalnie `prism`) |
| Web Worker | tylko `netron-browser` |

## Nadzorca (opcjonalny) {#supervisor-opt-in}

| Pakiet | Opis |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Nadzorca aplikacji + CLI + konsola webowa + serwer MCP. Opcjonalny. Zobacz [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Wspólne narzędzia (niezależne od frameworka) {#shared-utilities-framework-agnostic}

Wyspecjalizowane pakiety. Używane wewnętrznie przez wszystkie
powyższe warstwy; nadają się do ponownego użycia w projektach spoza ekosystemu Omnitron.

| Pakiet | Przeznaczenie |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Role bez zależności zewnętrznych, katalogi uprawnień i kompilowane sprawdzenia |
| [`@omnitron-dev/common`](../utilities/common.md) | Predykaty typów, pomocniki dla Promise, narzędzia obiektowe, struktury danych |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Odporne na kolizje, bezpieczne w adresach URL unikalne identyfikatory |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Asynchroniczny emiter zdarzeń z trybami parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Rozszerzalny MessagePack z obsługą natywnych typów JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework bazy wiedzy (obsługuje `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Narzędzia testowe działające w wielu środowiskach uruchomieniowych (Node + Bun + Deno) |

### Wspólne pakiety wewnętrzne {#shared-internals}

Istnieją jeszcze dwa opublikowane pakiety, jednak żadnego z nich
nie instalujesz bezpośrednio: zależą od nich zarówno `titan`, jak i `netron-browser`, i właśnie
o to chodzi — każdy z nich stanowi pojedynczą definicję w miejscu dawnych
dwóch kopii, które rozjeżdżały się po obu stronach połączenia.

| Pakiet | Przeznaczenie |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Pakiety sieciowe, definicje usług, identyfikatory i wspólna hierarchia błędów. Bez zależności zewnętrznych |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Niezależne od środowiska prymitywy HTTP — menedżer pamięci podręcznej, menedżer ponowień, kreator zapytań, konfigurowalne proxy żądań |

Ich wersje zmieniają się wraz z pakietami, które z nich korzystają; przypinaj
wersje tamtych pakietów, a nie tych.

Zobacz [Protokół i prymitywy HTTP](./protocol.md), aby dowiedzieć się więcej o tych pakietach, oraz
[Indeks API](./api-index.mdx), aby przejrzeć wszystkie zadeklarowane punkty wejścia.

## Licencja {#license}

Licencja MIT dla każdego pakietu.

## Macierze instalacji {#install-matrices}

### Tylko usługa backendowa {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + klient przeglądarkowy (dowolny framework) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend w React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Pełna platforma nadzorowana przez Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Zobacz też {#see-also}

- [Instalacja](../getting-started/installation.md) — szczegółowe ścieżki instalacji + importy podścieżek
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — co działa bez Omnitron
- [Architektura](../foundations/architecture.md) — jak komponują się poszczególne warstwy
- [Porównanie](../comparison.md) — zestawienie z alternatywnymi stackami
