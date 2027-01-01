---
sidebar_position: 1
id: "pl/reference/packages"
slug: "/pl/docs/reference/packages"
title: "Indeks pakietów"
description: "Wszystkie pakiety publikowane z monorepo, pogrupowane według ról."
locale: "pl"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# Indeks pakietów {#package-index}

Pakiety te pochodzą z [prywatnego rejestru Omnitron](../getting-started/package-registry.md). Skonfiguruj swój projekt i sprawdź dostęp do odczytu przed uruchomieniem poleceń instalacji.

Wybierz pakiet odpowiednio do części systemu, którą budujesz. [Indeks API](./api-index.mdx) zawiera listę publicznych punktów wejścia oraz deklaracji symboli dla zaindeksowanego commita. W przypadku źródłowego SDK lub aplikacji łączącej różne wersje sprawdź [przewodnik zgodności](./compatibility.md) oraz [granice kompozycji](../foundations/composition.md).

## Strona serwerowa / Backend {#server-side--backend}

### Podstawowy framework {#core-framework}

| Pakiet | Opis | Wymagany? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backendowy — DI, moduły, cykl życia, **serwerowy Netron ze wszystkimi 4 wbudowanymi transportami (HTTP/WS/TCP/Unix)**, walidacja, błędy | ✓ |

`@omnitron-dev/titan` jest **samowystarczalny**. Serwerowy
Netron — w tym każdy z transportów — jest dostarczany wewnątrz niego
jako eksporty podścieżek (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Po stronie serwera nie jest potrzebny żaden dodatkowy pakiet.

### Moduły backendowe (opcjonalne) {#backend-modules-opt-in}

Osobno instalowane pakiety z tego samego wydania przestrzeni roboczej.
Zainstaluj zadeklarowane zależności równorzędne oraz opcjonalne sterowniki
dla wybranego backendu; nie wnioskuj o niezależnej kompatybilności wersji
na podstawie granic pakietów.

| Pakiet | Przeznaczenie |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Uwierzytelnianie JWT/JWKS (HS256 / RS256 / ES256), presety shared-session, session-authority i `service-token`, transporty tokenów cookie/bearer oraz odzyskiwanie właściciela |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | Pamięć podręczna LRU/LFU oraz opcjonalny adapter L2 dostarczany przez wywołującego |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migracje + wtyczka RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Wykrywanie usług oparte na Redisie + mechanizm heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Wewnątrzprocesowa szyna zdarzeń z historią |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sondy health + readiness (w stylu k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Rozproszone blokady w Redisie (skrypty Lua, własność UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentacji hostowane przez Titan, filtrowanie dostępu, edycja na żywo i adapter MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Usługa SMTP, szablony i opcjonalny trwały worker outbox oparty na SQL |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Natywne liczniki / wskaźniki (gauges) / histogramy i magazyn szeregów czasowych; opcjonalny eksport tekstowy |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Wielokanałowe dostarczanie + DLQ + komunikacja rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Menedżer procesów / pule workerów / autoskalowanie |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Klient Redisa (klastry, sentinel, nazwane instancje) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptery obiektowe: lokalny i S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interwały / timeouty z trwałością |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetria typu store-and-forward (oparta na WAL) |

## Strona przeglądarki / Frontend {#browser-side--frontend}

| Pakiet | Framework | Wymagany, gdy |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Niezależny od frameworka** — czysty JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Budujesz klienta przeglądarkowego wywołującego backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Tylko React** — opcjonalna warstwa nad netron-browser | Twój frontend korzysta z Reacta |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Tylko React** — system projektowy MUI v9 | Twój frontend korzysta z Reacta i potrzebujesz gotowych komponentów |

**Macierz zastosowań:**

| Stos frontendowy | Instalacja |
| -------------- | ------- |
| Czysty JS / TypeScript | tylko `netron-browser` |
| Vue 3 | tylko `netron-browser` (opakuj w `reactive`/`ref`) |
| Svelte | tylko `netron-browser` (opakuj w stores) |
| Solid | tylko `netron-browser` (opakuj w signals) |
| Angular | tylko `netron-browser` (opakuj w serwisy / RxJS) |
| Lit | tylko `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ opcjonalnie `prism`) |
| Web Worker | tylko `netron-browser` |

## Dokumentacja i publikacja (Lumen) {#documentation-and-publishing-lumen}

| Pakiet | Rola |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Kompilator statycznej dokumentacji, graf korpusu, bramki weryfikacyjne, wyszukiwarka Pagefind i CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Parser Markdown/PDX, typowane AST, transformacje HTML/Markdown/Typst, podświetlanie składni, diagramy i kontrakt MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Układy dokumentacji, zlokalizowane okno wyszukiwania i środowisko selektywnej hydracji wysp |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Migracja treści z Docusaurusa oraz porównywanie kontraktów tras i kotwic |

## Supervisor (opcjonalny) {#supervisor-opt-in}

| Pakiet | Opis |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Nadzorca aplikacji + CLI + konsola webowa + serwer MCP. Opcjonalny. Zobacz [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Wspólne narzędzia (niezależne od frameworka) {#shared-utilities-framework-agnostic}

Wyspecjalizowane pakiety. Używane wewnętrznie przez wszystkie powyższe
warstwy; nadają się do ponownego wykorzystania w projektach niezwiązanych z Omnitron.

| Pakiet | Przeznaczenie |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Role bez zależności zewnętrznych, katalogi uprawnień i kompilowane reguły sprawdzania dostępu |
| [`@omnitron-dev/common`](../utilities/common.md) | Predykaty typów, funkcje pomocnicze dla Promise, narzędzia do obiektów, struktury danych |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Odporne na kolizje, bezpieczne w URL unikalne identyfikatory |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Asynchroniczny emiter zdarzeń z obsługą trybów parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Rozszerzalny MessagePack z natywnymi typami JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework bazy wiedzy (zasila `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Wielośrodowiskowe narzędzia testowe (Node + Bun + Deno) |

### Wspólne komponenty wewnętrzne {#shared-internals}

Istnieją i są publikowane jeszcze dwa pakiety, jednak nie instalujesz
żadnego z nich: zarówno `titan`, jak i `netron-browser` od nich zależą,
i właśnie o to chodzi — każdy z nich to pojedyncza definicja w miejscu
dawnej pary kopii, które rozjeżdżały się po obu stronach połączenia.

| Pakiet | Przeznaczenie |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Pakiety przewodowe, definicje usług, identyfikatory i współdzielona hierarchia błędów. Bez zależności zewnętrznych |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Niezależne od środowiska prymitywy HTTP — menedżer pamięci podręcznej, menedżer ponowień, kreator zapytań, konfigurowalne proxy żądań |

Ich wersje zmieniają się wraz z pakietami, które z nich korzystają;
przypinaj wersje tamtych pakietów, a nie tych.

Zobacz [Protokół i prymitywy HTTP](./protocol.md), aby dowiedzieć się więcej o tych pakietach,
oraz [Indeks API](./api-index.mdx), aby poznać wszystkie zadeklarowane punkty wejścia.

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

## Zobacz także {#see-also}

- [Instalacja](../getting-started/installation.md) — szczegółowe ścieżki instalacji + importy podścieżek
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — co działa bez Omnitron
- [Architektura](../foundations/architecture.md) — jak łączą się poszczególne warstwy
- [Porównanie](../comparison.md) — zestawienie z alternatywnymi stosami
