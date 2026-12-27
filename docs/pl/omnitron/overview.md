---
sidebar_position: 1
id: "pl/omnitron/overview"
slug: "/pl/docs/omnitron/overview"
title: "Przegląd operacji"
description: "Używaj nadzorcy do uruchamiania projektów, zarządzania węzłami, automatyzacji pracy i odzyskiwania aplikacji na infrastrukturze, którą kontrolujesz."
locale: "pl"
canonicalId: "omnitron/overview"
canonicalSha256: "23fc54915ed00f6c"
---

# Praca z Omnitron {#operating-with-omnitron}

Nadzorca Omnitron zarządza projektami, procesami, wydaniami i infrastrukturą na maszynach, które kontrolujesz. Jego CLI, Console oraz integracje agentowe korzystają z tej samej płaszczyzny sterowania. Aplikacja Titan może również działać bezpośrednio pod Node.js. [Podział odpowiedzialności między środowiskiem uruchomieniowym a nadzorcą](../foundations/titan-vs-omnitron.md)

W trybie rezydentnym backend, właściciel (owner) i strażnik (guardian) pełnią odrębne role.
[Ilustrowana architektura](./architecture.md) pokazuje drogę polecenia przez te komponenty,
wyjaśnia pola wykonawcze w Console oraz przedstawia, jak węzły tworzą prywatną flotę.
[Przewodnik po własności danych](../foundations/privacy.md) opisuje granice danych.

[Rejestr pozwala na publiczny odczyt](../getting-started/package-registry.md#access). Przy instalacji globalnej przekaż adres rejestru jawnie.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Jeśli masz już działający kontroler, zacznij od [sprawdzenia statusu tylko do
odczytu](./cli.md#check-a-running-node). W nowej instalacji przejrzyj
jej konfigurację przed uruchomieniem `omnitron up`. Uruchomienie demona może
również wystartować skonfigurowane stosy.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Gdy [konsola webowa](./console.md) jest uruchomiona, użyj `omnitron webapp open`,
aby ją otworzyć. Aby śledzić nowe wpisy w dziennikach, dodaj flagę `--follow` do polecenia logów.

## Co otrzymujesz {#what-you-get}

| Warstwa | Odpowiedzialność |
| ----- | -------------- |
| **CLI** | Jeden punkt wejścia `omnitron` dla aplikacji, stosów, wdrożeń, infrastruktury, diagnostyki i aktualizacji backendu. |
| **Daemon** | Typowana płaszczyzna sterowania Netron z trwałym stanem lokalnym. Tryb połączony obsługuje aplikacje bezpośrednio po stronie backendu; tryb rezydentny utrzymuje je w niezależnym procesie właściciela. |
| **Orkiestrator** | Potok uruchamiania dla każdej aplikacji: kompilacja TS / ładowanie modułów / fork procesu / powiązanie DI / uruchomienie cyklu życia / obserwowanie plików w trybie deweloperskim |
| **Drzewo procesów** | Jeden proces systemu operacyjnego na każdy zadeklarowany `IProcessEntry`; ≥ 1 instancja na proces; automatyczny restart z wykładniczym opóźnieniem (exponential backoff) |
| **Usługi** | Chronione rolami RPC demona do uwierzytelniania, wdrażania, inwentaryzacji floty, sekretów, infrastruktury i diagnostyki. Dostępność zależy od roli demona. |
| **Agent Studio** | Podłączaj adaptery do pokoju projektu, przydzielaj zadania i zachowuj wspólne notatki. [Praca w zespole](./studio.md#team-room) |
| **Przepływy** | Podglądaj zdarzenia, przeglądaj rewizję grafu i sprawdzaj jego dostarczenia. [Zbuduj monitor miejsca na dysku](./flows.md#disk-space) |
| **Aplikacja webowa** | Konsola SPA w React + Vite — ten sam interfejs RPC; znajduje się w `apps/omnitron/webapp/` |
| **Infrastruktura** | Przygotowuje Postgres / Redis / magazyny zgodne z S3 / niestandardowe kontenery przez Docker (dev) lub hooki bare-metal (prod) |
| **MCP** | Wbudowany interfejs Model Context Protocol — pozwala agentom (asystentom IDE, botom CI) odczytywać stan i wyzwalać operacje |

## Kiedy sięgnąć po Omnitron {#when-you-reach-for-omnitron}

- **Uruchamianie projektu.** Zarejestruj repozytorium, wybierz jego aplikacje i zadeklaruj stos dla każdego środowiska. [Projekty i stosy](./projects.md)
- **Zarządzanie węzłem lub flotą.** Prześledź polecenie cyklu życia przez backend i właściciela, a następnie sprawdź host, który faktycznie je wykonał. [Architektura węzła](./architecture.md)
- **Delegowanie lub automatyzacja pracy.** Przydziel zespołowi projektowemu ograniczone zadanie w [Studio](./studio.md#team-room) albo połącz zdarzenie hosta z jawnie zweryfikowanym [przepływem](./flows.md).
- **Badanie awarii.** [Prześledź ostrzeżenie o stanie zdrowia w Console](./console.md#read-a-warning) i porównaj aplikację z jej najnowszymi obserwacjami. [Diagnostyka operacyjna](./diagnostics.md)

## Model mentalny {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

Diagram przedstawia **tryb rezydentny**: właściciel utrzymuje działające aplikacje, podczas gdy
strażnik zastępuje backend. W domyślnym trybie połączonym backend zarządza również
cyklem życia aplikacji. Przejście z trybu połączonego na tryb rezydentny wymaga
początkowego restartu aplikacji; późniejsze zgodne przekazania backendu mogą zachować
te procesy. Zobacz [wymianę backendu](./backend-handoff.md).

Zwykłe wywołania CLI to krótkotrwałe klienty RPC. Polecenia śledzenia i obserwowania
utrzymują połączenie lub pętlę odpytywania tak długo, jak potrzebuje tego operator.

## Układ systemu plików {#filesystem-layout}

Domyślnie Omnitron zapisuje pliki płaszczyzny sterowania w `~/.omnitron/`.
Zmienna `OMNITRON_HOME` wybiera inny katalog instancji. Oto wybrane elementy struktury:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Prywatne gniazdo sterujące
- `daemon.pid` — Tożsamość procesu backendu
- `data/`
  - `daemon-state.db` — Rejestry, intencje wykonania i utrwalony stan
  - `application-logs.sqlite` — Dziennik dostarczania logów aplikacji
  - `backend-logs.sqlite` — Dziennik dostarczania logów backendu
- `runtime/`
  - `releases/` — Zweryfikowane, zainstalowane środowiska uruchomieniowe backendu
- `execution/` — Pliki sterujące rezydentnego właściciela i strażnika
- `secrets.enc` — Zaszyfrowane sekrety dostawcy plikowego
- `logs/`
  - `omnitron.log` — Log backendu
  - `omnitron.error.log` — Błędy backendu
- `projects/` — Stan projektów i stosów, w tym archiwa logów aplikacji
- `backups/` — Zrzuty baz danych i przechwycone archiwa zasobów
:::

Obecnym magazynem stanu jest SQLite; plik `state.json` służy wyłącznie jako źródło importu dla
starszych instalacji. Kopie zapasowe trafiają do `backups/` w wybranym katalogu `OMNITRON_HOME`;
nie ma osobnego ustawienia katalogu kopii zapasowych. Buildy projektów, wolumeny kontenerów
oraz definicje usług natywnych mają własne lokalizacje.
[Przewodnik po obserwowalności](./observability.md#putting-it-together--what-the-daemon-stores)
rozróżnia magazyn zapytań od dzienników dostarczania i archiwów logów.

## Domyślne punkty końcowe {#default-endpoints}

| Płaszczyzna | Punkt końcowy | Przeznaczenie |
| ----- | -------- | ------- |
| Zarządzanie | `unix://~/.omnitron/daemon.sock` (uprawnienia `0o600`, tylko właściciel) | CLI ↔ daemon — usługa `OmnitronDaemon` + pozostałe wbudowane usługi |
| TCP | domyślnie `tcp://127.0.0.1:9700` | Uwierzytelnione RPC demona; skonfiguruj adres nasłuchiwania dla dostępu zdalnego |
| Console | domyślnie `http://localhost:9800` | Interfejs przeglądarkowy; publikacja i punkty końcowe backendu zależą od skonfigurowanej bramy |

Gniazdo Unix stanowi **granicę zaufania** — uprawnienia pliku ograniczone do
właściciela zapewniają lokalnym wywołaniom CLI niejawne uwierzytelnianie. TCP i HTTP
wymagają JWT.

## Minimalny plik `omnitron.config.ts` {#a-minimal-omnitronconfigts}

Pojedynczy plik konfiguracyjny w katalogu głównym repozytorium:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

Plik `bootstrap.ts` każdej aplikacji eksportuje wywołanie `defineSystem(...)`, które
deklaruje **procesy** (jeden proces systemu operacyjnego na każdy `IProcessEntry`).

## Jak uruchamia się aplikacja {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

Każdy wpis `IProcessEntry` zadeklarowany w `defineSystem(...)` staje się
dokładnie jednym procesem potomnym fork (lub pulą, gdy `instances > 1`). Proces potomny
importuje **wyłącznie** plik tego modułu — bez ponownego ładowania całego bootstrapu —
dzięki czemu zależności pozostają odizolowane między procesami.

## Wiele projektów / wiele stosów {#multi-project--multi-stack}

**Projekt** posiada jeden lub więcej **stosów**. Każdy stos wybiera konfigurację
aplikacji, infrastrukturę i rozmieszczenie dla danego środowiska:

| Projekt | Stos | Aplikacje |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Polecenia świadome stosów (`omnitron stack status <project> <stack>`)
działają na wskazanym stosie. Środowiska mogą współdzielić węzeł albo trafiać na różne
węzły; nadal pozostają konfiguracjami tego samego projektu. Zobacz
[projekty i stosy](./projects.md), aby poznać polecenia rozmieszczania i cyklu życia.

## Wbudowana obserwowalność {#built-in-observability}

Nadzorca przechwytuje stan i wyjście procesów. Dodatkowe sygnały zależą od
instrumentacji aplikacji oraz skonfigurowanych kolektorów:

| Sygnał | Gdzie |
| ------ | ----- |
| Wyjście aplikacji i logi strukturalne | Trwałe przechwytywanie i rotowane pliki dla każdej aplikacji; zobacz [logi](./observability.md#logs) |
| Metryki dla każdego procesu | agregowane przez demona, udostępniane przez RPC + tekstowy format Prometheus |
| Sondy stanu zdrowia | Kontrole dostarczone przez aplikację i zadeklarowane sondy gotowości |
| Śledzenie awarii | Licznik restartów, ostatni błąd, stan opóźniania ponownych prób (backoff) |
| Śledzenie rozproszone (distributed traces) | Skonfigurowane śledzenie w aplikacji oraz kolektory |

Zarówno CLI, jak i aplikacja webowa odczytują te dane za pośrednictwem demona — nie trzeba
wdrażać osobnego agenta metryk.

## Aplikacja webowa (Omnitron Console) {#webapp-omnitron-console}

Konsola to aplikacja SPA w React + Vite + MUI znajdująca się w
`apps/omnitron/webapp/`, która komunikuje się z demonem poprzez
integrację `@omnitron-dev/netron-react` i klienta przeglądarkowego. Oferuje:

- Widok projektów i stosów z kartami statusu poszczególnych aplikacji
- Strumienie logów na żywo z filtrowaniem
- Wykresy metryk (CPU / RSS / opóźnienie pętli zdarzeń / opóźnienie RPC)
- Sondy stanu zdrowia i historię restartów
- Inwentarz infrastruktury (kontenery Docker)
- Edytor sekretów (działający na zaszyfrowanym magazynie demona)
- Widok floty obejmujący zdalne demony

Opublikowany pakiet zawiera zasoby Console. Polecenie `omnitron webapp start`
uzgadnia stan bramy serwującej aplikację, a `omnitron webapp open` otwiera skonfigurowany
adres. Polecenie `omnitron webapp build` jest przeznaczone dla lokalnej kopii repozytorium źródłowego. Podczas pracy deweloperskiej uruchom `pnpm dev` w `apps/omnitron/webapp/`,
aby wystartować serwer deweloperski Vite z HMR.

→ Pełna dokumentacja aplikacji webowej: [konsola](./console.md).

## Kompatybilność {#compatibility}

| Komponent | Wymaganie |
| --------- | ----------- |
| Node.js | Używaj wspieranego środowiska uruchomieniowego z [listy kompatybilności](../reference/compatibility.md); zależności natywne są kwalifikowane dla docelowej wersji Node i systemu operacyjnego |
| OS | macOS, Linux. Windows działa dla CLI i poleceń niezwiązanych z nadzorcą; demon zakłada użycie gniazd Unix |
| Docker | Wymagany dla poleceń `infra` (przygotowywanie Postgres / Redis / itp.) |
| Bun / Deno | Aplikacje mogą działać pojedynczo na Bun/Deno, ale demon oczekuje Node |

## Co dalej {#where-to-go-next}

- **Dogłębna architektura:** [Architektura](./architecture.md) —
  każdy komponent, każda płaszczyzna, każdy przepływ danych.
- **Dokumentacja CLI:** [CLI](./cli.md) — każde polecenie, każda flaga.
- **Wnętrze demona:** [Daemon](./daemon.md) — PID, magazyn stanu,
  harmonogram, cykl życia.
- **Orkiestrator:** [Orkiestrator](./orchestrator.md) —
  bootstrap, obserwator plików, resolver zależności.
- **Usługi RPC:** [Dokumentacja usług](./services-reference.md) —
  wszystkie wbudowane usługi i ich metody.
- **Interfejs konsoli:** [Console](./console.md).
