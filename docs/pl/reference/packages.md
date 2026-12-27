---
sidebar_position: 1
id: "pl/reference/packages"
slug: "/pl/docs/reference/packages"
title: "Indeks pakietów"
description: "Wszystkie pakiety publikowane z monorepo, pogrupowane według pełnionej roli."
locale: "pl"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# Indeks pakietów {#package-index}

Pakiety te pochodzą z [prywatnego rejestru Omnitron](../getting-started/package-registry.md). Skonfiguruj swój projekt i sprawdź uprawnienia do odczytu przed uruchomieniem poleceń instalacji.

Wybierz pakiet odpowiednio do budowanej części systemu. [Indeks API](./api-index.mdx) zawiera listę publicznych punktów wejścia i deklaracji symboli dla zindeksowanego commita. W przypadku SDK ze źródeł lub aplikacji łączącej różne wersje zapoznaj się z [przewodnikiem zgodności](./compatibility.md) oraz [granicami kompozycji](../foundations/composition.md).

## Po stronie serwera / Backend {#server-side--backend}

### Rdzeń frameworka {#core-framework}

| Pakiet | Opis | Wymagany? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backendowy — DI, moduły, cykl życia, **serwerowy Netron ze wszystkimi 4 wbudowanymi transportami (HTTP/WS/TCP/Unix)**, walidacja, błędy | ✓ |

`@omnitron-dev/titan` jest **samowystarczalny**. Serwerowy
Netron — wraz ze wszystkimi transportami — jest dostarczany bezpośrednio w nim jako eksporty
podścieżek (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Po stronie serwera nie jest potrzebny żaden dodatkowy pakiet.

### Moduły backendowe (opcjonalne) {#backend-modules-opt-in}

Oddzielnie instalowane pakiety z tego samego wydania przestrzeni roboczej (workspace). Zainstaluj zadeklarowane
zależności peer oraz opcjonalne sterowniki dla wybranego backendu; nie wnioskuj o niezależnej
zgodności wersji na podstawie samego podziału na pakiety.

| Pakiet | Przeznaczenie |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Uwierzytelnianie JWT (HS256 / RS256 / ES256, JWKS, pamięć podręczna tokenów) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | Pamięć podręczna LRU/LFU i opcjonalny adapter L2 dostarczany przez wywołującego |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migracje + wtyczka RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Wykrywanie usług oparte na Redis + sygnały heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Wewnątrzprocesowa szyna zdarzeń z historią |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sondy kondycji i gotowości (zgodne z konwencją k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Rozproszone blokady Redis (skrypty Lua, własność oparta na UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentacji hostowane w Titan, filtrowanie dostępu, edycja na żywo i adapter MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Usługa SMTP, szablony i opcjonalny trwały worker typu SQL outbox |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Natywne liczniki (counters), wskaźniki (gauges), histogramy i magazyn szeregów czasowych; opcjonalny eksport tekstowy |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Wielokanałowe dostarczanie + DLQ + komunikacja rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Menedżer procesów / pule workerów / autoskalowanie |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Ograniczanie przepustowości: token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Klient Redis (klastry, Sentinel, nazwane instancje) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptery obiektów lokalnych i S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Harmonogram Cron / interval / timeout z trwałością stanu |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetria typu store-and-forward (oparta na WAL) |

## Po stronie przeglądarki / Frontend {#browser-side--frontend}

| Pakiet | Framework | Wymagany, gdy |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Niezależny od frameworka** — czysty JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Budujesz klienta przeglądarkowego komunikującego się z backendem Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Tylko React** — opcjonalna warstwa nad netron-browser | Twój frontend korzysta z Reacta |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Tylko React** — system projektowy oparty na MUI v9 | Twój frontend korzysta z Reacta i potrzebujesz gotowych komponentów |

**Macierz zastosowań:**

| Stos frontendowy | Instalacja |
| -------------- | ------- |
| Czysty JS / TypeScript | Tylko `netron-browser` |
| Vue 3 | Tylko `netron-browser` (opakuj w `reactive`/`ref`) |
| Svelte | Tylko `netron-browser` (opakuj w store'y) |
| Solid | Tylko `netron-browser` (opakuj w sygnały) |
| Angular | Tylko `netron-browser` (opakuj w serwisy / RxJS) |
| Lit | Tylko `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ opcjonalnie `prism`) |
| Web Worker | Tylko `netron-browser` |

## Dokumentacja i publikacja (Lumen) {#documentation-and-publishing-lumen}

| Pakiet | Rola |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Kompilator statycznej dokumentacji, graf korpusu, bramki weryfikacyjne, wyszukiwarka Pagefind i CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Parser Markdown/PDX, typowane AST, transformacje HTML/Markdown/Typst, podświetlanie składni, diagramy i kontrakt MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Układy dokumentacji, zlokalizowane okno wyszukiwania i środowisko selektywnej hydracji wysp (islands) |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Migracja treści z Docusaurusa i porównywanie kontraktów tras/kotwic |

## Nadzorca (opcjonalny) {#supervisor-opt-in}

| Pakiet | Opis |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Nadzorca aplikacji + CLI + konsola webowa + serwer MCP. Opcjonalny. Zobacz [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Wspólne narzędzia (niezależne od frameworka) {#shared-utilities-framework-agnostic}

Wyspecjalizowane pakiety. Używane wewnętrznie przez wszystkie powyższe
elementy; nadają się do ponownego użycia w projektach spoza ekosystemu Omnitron.

| Pakiet | Przeznaczenie |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Role bez zależności zewnętrznych, katalogi uprawnień i kompilowane reguły sprawdzania |
| [`@omnitron-dev/common`](../utilities/common.md) | Predykaty typów, funkcje pomocnicze dla Promise, narzędzia do obiektów, struktury danych |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Unikalne identyfikatory odporne na kolizje i bezpieczne dla adresów URL |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Asynchroniczny emiter zdarzeń z trybami parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Rozszerzalny MessagePack z natywnymi typami JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework bazy wiedzy (obsługuje `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Narzędzia testowe działające w wielu środowiskach uruchomieniowych (Node + Bun + Deno) |

### Wspólne moduły wewnętrzne {#shared-internals}

Istnieją i są publikowane jeszcze dwa pakiety, których nie instalujesz
bezpośrednio: zarówno `titan`, jak i `netron-browser` od nich zależą, i na tym
polega ich rola — każdy z nich stanowi pojedynczą definicję dla elementów, które dawniej
istniały jako dwie rozjeżdżające się kopie po obu stronach połączenia.

| Pakiet | Przeznaczenie |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Pakiety sieciowe, definicje usług, identyfikatory i wspólna hierarchia błędów. Bez zależności zewnętrznych |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Niezależne od środowiska prymitywy HTTP — menedżer pamięci podręcznej, menedżer ponowień, kreator zapytań, konfigurowalne proxy żądań |

Ich wersje zmieniają się razem z pakietami, które z nich korzystają; przypinaj wersje
tamtych pakietów, a nie tych.

Zobacz [Protokół i prymitywy HTTP](./protocol.md), aby dowiedzieć się więcej o tych pakietach, oraz
[Indeks API](./api-index.mdx), aby zobaczyć wszystkie zadeklarowane punkty wejścia.

## Licencja {#license}

MIT dla każdego pakietu.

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

### Backend + frontend React {#backend--react-frontend}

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

## Zobacz także {#see-also}

- [Instalacja](../getting-started/installation.md) — szczegółowe ścieżki instalacji + importy podścieżek
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — co działa bez Omnitron
- [Architektura](../foundations/architecture.md) — jak komponują się poszczególne warstwy
- [Porównanie](../comparison.md) — zestawienie z alternatywnymi stosami technologicznymi
