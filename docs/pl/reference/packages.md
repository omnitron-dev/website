---
sidebar_position: 1
id: "pl/reference/packages"
slug: "/pl/docs/reference/packages"
title: "Indeks pakietów"
description: "Wszystkie pakiety publikowane z monorepo, pogrupowane według ról."
locale: "pl"
canonicalId: "reference/packages"
canonicalSha256: "22718acbe47e3425"
---

# Indeks pakietów {#package-index}

Pakiety te pochodzą z [prywatnego rejestru Omnitron](../getting-started/package-registry.md). Przed uruchomieniem poleceń instalacyjnych skonfiguruj projekt i sprawdź dostęp do odczytu.

Wybierz pakiet w zależności od budowanej części systemu. [Indeks API](./api-index.mdx) zawiera listę publicznych punktów wejścia oraz deklaracji symboli dla zaindeksowanego commita. W przypadku źródłowego SDK lub aplikacji łączącej różne wersje zapoznaj się z [przewodnikiem kompatybilności](./compatibility.md) oraz [granicami kompozycji](../foundations/composition.md).

## Po stronie serwera / Backend {#server-side--backend}

### Framework podstawowy {#core-framework}

| Pakiet | Opis | Wymagany? |
| ------ | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backendowy — DI, moduły, cykl życia, **wbudowany serwerowy Netron ze wszystkimi 4 transportami (HTTP/WS/TCP/Unix)**, walidacja, błędy | ✓ |

`@omnitron-dev/titan` jest **samowystarczalny**. Serwerowy
Netron — wraz ze wszystkimi transportami — jest dostarczany w jego ramach jako eksporty
podścieżek (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Po stronie serwera nie jest potrzebny żaden dodatkowy pakiet.

### Moduły backendowe (opcjonalne) {#backend-modules-opt-in}

Oddzielnie instalowalne pakiety z tego samego wydania przestrzeni roboczej. Zainstaluj zadeklarowane
zależności peer oraz opcjonalne sterowniki dla wybranego backendu; nie zakładaj niezależnej
kompatybilności wersji na podstawie granic między pakietami.

| Pakiet | Przeznaczenie |
| ------ | ------------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Uwierzytelnianie JWT/JWKS (HS256 / RS256 / ES256), presety sesji współdzielonej i autorytetu sesji, transporty cookie/bearer token oraz odzyskiwanie właściciela |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU oraz opcjonalny adapter L2 dostarczany przez wywołującego |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migracje + wtyczka RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Odkrywanie usług oparte na Redis + sygnały heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Wewnątrzprocesowa szyna zdarzeń z historią |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sondy health i readiness (w stylu k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Rozproszone blokady Redis (skrypty Lua, własność oparta na UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentów hostowane w Titan, filtrowanie dostępu, edycja na żywo i adapter MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Usługa SMTP, szablony oraz opcjonalny trwały worker outbox oparty na SQL |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Natywne liczniki / mierniki / histogramy oraz magazyn szeregów czasowych; opcjonalny eksport tekstowy |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Wielokanałowe dostarczanie + DLQ + komunikacja rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Menedżer procesów / pule workerów / autoskalowanie |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Klient Redis (klastry, sentinel, nazwane instancje) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptery obiektowe lokalne i S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interwały / limity czasu z persystencją |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetria store-and-forward (oparta na WAL) |

## Po stronie przeglądarki / Frontend {#browser-side--frontend}

| Pakiet | Framework | Kiedy wymagany |
| ------ | --------- | -------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Niezależny od frameworka** — czysty JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workery | Budujesz klienta przeglądarkowego wywołującego backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Tylko React** — opcjonalna warstwa nad netron-browser | Twój frontend używa Reacta |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Tylko React** — system projektowy MUI v9 | Twój frontend używa Reacta i potrzebujesz gotowych komponentów |

**Macierz użycia:**

| Stack frontendowy | Instalacja |
| ----------------- | ---------- |
| Vanilla JS / TypeScript | Tylko `netron-browser` |
| Vue 3 | Tylko `netron-browser` (opakuj w `reactive`/`ref`) |
| Svelte | Tylko `netron-browser` (opakuj w store'y) |
| Solid | Tylko `netron-browser` (opakuj w sygnały) |
| Angular | Tylko `netron-browser` (opakuj w serwisy / RxJS) |
| Lit | Tylko `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ opcjonalnie `prism`) |
| Web Worker | Tylko `netron-browser` |

## Dokumentacja i publikacja (Lumen) {#documentation-and-publishing-lumen}

| Pakiet | Rola |
| ------ | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Kompilator dokumentacji statycznej, graf korpusu, bramki weryfikacyjne, wyszukiwarka Pagefind i CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Parser Markdown/PDX, typowane AST, transformacje HTML/Markdown/Typst, podświetlanie składni, diagramy i kontrakt MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Układy dokumentacji, zlokalizowane okno wyszukiwania oraz środowisko selektywnej hydracji wysp |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Migracja treści z Docusaurusa oraz porównywanie kontraktów tras i kotwic |

## Nadzorca (opcjonalny) {#supervisor-opt-in}

| Pakiet | Opis |
| ------ | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Nadzorca aplikacji + CLI + konsola webowa + serwer MCP. Opcjonalny. Zobacz [Titan a Omnitron](../foundations/titan-vs-omnitron.md). |

## Współdzielone narzędzia (niezależne od frameworka) {#shared-utilities-framework-agnostic}

Wyspecjalizowane pakiety. Używane wewnętrznie przez wszystkie
powyższe warstwy; nadają się również do ponownego użycia w projektach spoza Omnitron.

| Pakiet | Przeznaczenie |
| ------ | ------------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Role bez zewnętrznych zależności, katalogi uprawnień i kompilowane reguły sprawdzania |
| [`@omnitron-dev/common`](../utilities/common.md) | Predykaty typów, funkcje pomocnicze dla promise, narzędzia obiektowe, struktury danych |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Odporne na kolizje, bezpieczne dla URL unikalne identyfikatory |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Asynchroniczny emiter zdarzeń z trybami parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Rozszerzalny MessagePack z natywnymi typami JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework bazy wiedzy (obsługuje `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Wieloplatformowe narzędzia testowe (Node + Bun + Deno) |

### Współdzielone komponenty wewnętrzne {#shared-internals}

Istnieją i są publikowane jeszcze dwa pakiety, lecz nie instalujesz
żadnego z nich: zarówno `titan`, jak i `netron-browser` od nich zależą,
i właśnie taki jest ich cel — każdy z nich stanowi pojedynczą definicję dla elementów, które wcześniej były
parą kopii rozjeżdżających się po obu stronach połączenia.

| Pakiet | Przeznaczenie |
| ------ | ------------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Pakiety sieciowe, definicje usług, identyfikatory i współdzielona hierarchia błędów. Bez zewnętrznych zależności |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Niezależne od środowiska prymitywy HTTP — menedżer cache, menedżer ponowień, kreator zapytań, konfigurowalne proxy żądań |

Ich wersje zmieniają się wraz z pakietami, które z nich korzystają; przypinaj wersje
tamtych pakietów, a nie tych.

Zobacz [Protokół i prymitywy HTTP](./protocol.md), aby poznać szczegóły tych pakietów, oraz
[Indeks API](./api-index.mdx), gdzie znajdziesz wszystkie zadeklarowane punkty wejścia.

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

### Backend + frontend w Reactcie {#backend--react-frontend}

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
- [Titan a Omnitron](../foundations/titan-vs-omnitron.md) — co działa bez Omnitron
- [Architektura](../foundations/architecture.md) — jak łączą się poszczególne warstwy
- [Porównanie](../comparison.md) — zestawienie z alternatywnymi stackami
