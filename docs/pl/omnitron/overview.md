---
sidebar_position: 1
id: "pl/omnitron/overview"
slug: "/pl/docs/omnitron/overview"
title: "Przegląd operacyjny"
description: "Używaj nadzorcy do uruchamiania projektów, zarządzania węzłami, automatyzacji pracy i odzyskiwania aplikacji na kontrolowanej przez siebie infrastrukturze."
locale: "pl"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# Praca z Omnitron {#operating-with-omnitron}

Nadzorca Omnitron zarządza projektami, procesami, wydaniami i infrastrukturą na kontrolowanych przez Ciebie maszynach. Jego CLI, Console oraz integracje agentowe korzystają z tej samej płaszczyzny sterowania. Aplikacja Titan może również działać bezpośrednio pod kontrolą Node.js. [Zakres odpowiedzialności środowiska uruchomieniowego i nadzorcy](../foundations/titan-vs-omnitron.md)

W trybie rezydentnym backend, owner i guardian pełnią odrębne role.
[Ilustrowana architektura](./architecture.md) śledzi przepływ polecenia przez te komponenty,
wyjaśnia pola wykonania w Console i pokazuje, jak węzły tworzą prywatną flotę.
[Przewodnik po własności danych](../foundations/privacy.md) opisuje granice danych.

[Rejestr zezwala na publiczny odczyt](../getting-started/package-registry.md#access). W przypadku instalacji globalnej przekaż adres rejestru jawnie.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Jeśli masz już działający kontroler, zacznij od [sprawdzenia stanu tylko do
odczytu](./cli.md#check-a-running-node). W nowej instalacji przejrzyj jej
konfigurację przed uruchomieniem `omnitron up`. Uruchomienie demona może
również wystartować skonfigurowane stosy.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Gdy [konsola webowa](./console.md) jest uruchomiona, użyj polecenia `omnitron webapp open`,
aby ją otworzyć. Aby śledzić nowe wpisy w dziennikach, dodaj flagę `--follow` do polecenia logów.

## Co zyskujesz {#what-you-get}

| Warstwa | Odpowiedzialność |
| ------- | ---------------- |
| **CLI** | Jeden punkt wejścia `omnitron` dla aplikacji, stosów, wdrożeń, infrastruktury, diagnostyki i aktualizacji backendu. |
| **Daemon** | Typowana płaszczyzna sterowania Netron z trwałym stanem lokalnym. Tryb sprzężony zarządza aplikacjami bezpośrednio; tryb rezydentny utrzymuje je w niezależnym procesie owner. |
| **Orchestrator** | Potok uruchamiania dla każdej aplikacji: kompilacja TS / ładowanie modułu / rozwidlenie procesu / podpięcie DI / start cyklu życia / obserwacja plików w trybie dev |
| **Drzewo procesów** | Jeden proces systemu operacyjnego na każdy zadeklarowany wpis `IProcessEntry`; ≥ 1 instancja na proces; automatyczny restart z wykładniczym wycofywaniem (backoff) |
| **Usługi** | Chronione rolami RPC demona do uwierzytelniania, wdrażania, inwentaryzacji floty, sekretów, infrastruktury i diagnostyki. Dostępność zależy od roli demona. |
| **Agent Studio** | Podłączaj adaptery do pokoju projektu, przydzielaj zadania i zachowuj wspólne notatki. [Praca w zespole](./studio.md#team-room) |
| **Przepływy** | Podglądaj zdarzenia, weryfikuj rewizje grafu i sprawdzaj ich dostarczenia. [Zbuduj monitor przestrzeni dyskowej](./flows.md#disk-space) |
| **Webapp** | Konsola SPA w React + Vite — ta sama warstwa RPC; znajduje się w `apps/omnitron/webapp/` |
| **Infrastruktura** | Zapewnia kontenery Postgres / Redis / zgodne z S3 / niestandardowe przez Docker (dev) lub hooki bare-metal (prod) |
| **MCP** | Wbudowany interfejs Model Context Protocol — umożliwia agentom (asystentom IDE, botom CI) odczyt stanu i wywoływanie operacji |

## Kiedy warto sięgnąć po Omnitron {#when-you-reach-for-omnitron}

- **Uruchomienie projektu.** Zarejestruj repozytorium, wybierz jego aplikacje i zadeklaruj stos dla każdego środowiska. [Projekty i stosy](./projects.md)
- **Zarządzanie węzłem lub flotą.** Prześledź polecenie cyklu życia przez backend i owner, a następnie sprawdź host, który faktycznie je wykonał. [Architektura węzła](./architecture.md)
- **Delegowanie lub automatyzacja pracy.** Przydziel zespołowi projektu ograniczone zadanie w [Studio](./studio.md#team-room) lub podepnij zdarzenie hosta do jawnie zweryfikowanego [przepływu](./flows.md).
- **Analiza awarii.** [Prześledź ostrzeżenie o kondycji w Console](./console.md#read-a-warning) i porównaj aplikację z jej najnowszymi obserwacjami. [Diagnostyka operacyjna](./diagnostics.md)

## Model pojęciowy {#the-mental-model}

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

Diagram przedstawia **tryb rezydentny**: owner utrzymuje aplikacje, podczas gdy
guardian podmienia backend. W domyślnym trybie sprzężonym backend odpowiada również
za cykl życia aplikacji. Przejście z trybu sprzężonego do rezydentnego wymaga
wstępnego restartu aplikacji; późniejsze kompatybilne przekazania backendu mogą zachować
te procesy. Zobacz [podmianę backendu](./backend-handoff.md).

Zwykłe wywołania CLI to krótkotrwałe klienty RPC. Polecenia śledzenia i obserwacji
utrzymują połączenie lub pętlę odpytywania tak długo, jak potrzebuje tego operator.

## Układ systemu plików {#filesystem-layout}

Domyślnie Omnitron przechowuje pliki płaszczyzny sterowania w `~/.omnitron/`.
Zmienna `OMNITRON_HOME` wskazuje inny katalog instancji. Poniżej znajduje się wybrany układ:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Prywatny socket administracyjny
- `daemon.pid` — Identyfikator procesu backendu
- `data/`
  - `daemon-state.db` — Rejestry, zaszyfrowany magazyn sekretów (`state_kv`), intencje wykonania oraz utrwalony stan
  - `application-logs.sqlite` — Dziennik dostarczania logów aplikacji
  - `backend-logs.sqlite` — Dziennik dostarczania logów backendu
- `runtime/`
  - `releases/` — Zweryfikowane, zainstalowane środowiska uruchomieniowe backendu
- `execution/` — Pliki sterujące rezydentnego procesu owner oraz guardian
- `secrets.enc` — Starszy plik jednorazowego importu sekretów (migrowany do `daemon-state.db` i usuwany przy pierwszym załadowaniu)
- `logs/`
  - `omnitron.log` — Logi backendu
  - `omnitron.error.log` — Błędy backendu
- `projects/` — Stan projektów i stosów, w tym archiwa logów aplikacji
- `backups/` — Zrzuty baz danych oraz przechwycone archiwa zasobów
:::

Obecny magazyn stanu korzysta z SQLite; `state.json` jest wyłącznie źródłem importu dla
starszych instalacji. Kopie zapasowe trafiają do katalogu `backups/` w ramach wybranego `OMNITRON_HOME`;
nie ma osobnego ustawienia katalogu kopii zapasowych. Budowania projektów, wolumeny kontenerów
i definicje usług natywnych mają własne lokalizacje.
[Przewodnik po obserwowalności](./observability.md#putting-it-together--what-the-daemon-stores)
rozróżnia magazyn zapytań od dzienników dostarczania oraz archiwów logów.

## Domyślne punkty końcowe {#default-endpoints}

| Płaszczyzna | Punkt końcowy | Przeznaczenie |
| ------------ | ------------- | ------------- |
| Zarządzanie | `unix://~/.omnitron/daemon.sock` (tryb `0o600`, tylko dla właściciela) | CLI ↔ demon — usługa `OmnitronDaemon` + pozostałe wbudowane usługi |
| TCP | Domyślnie `tcp://127.0.0.1:9700` | Uwierzytelnione RPC demona; skonfiguruj adres powiązania dla dostępu zdalnego |
| Console | Domyślnie `http://localhost:9800` | Interfejs przeglądarkowy; publikacja i punkty końcowe backendu podążają za skonfigurowaną bramą |

Socket Unix stanowi **granicę zaufania** — uprawnienia do pliku wyłącznie dla
właściciela sprawiają, że lokalne wywołania CLI są uwierzytelniane niejawnie. TCP i HTTP
wymagają tokenu JWT.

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

Plik `bootstrap.ts` każdej aplikacji eksportuje `defineSystem(...)`, które
deklaruje **procesy** (jeden proces systemu operacyjnego na każdy wpis `IProcessEntry`).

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
dokładnie jednym procesem potomnym (lub pulą, gdy `instances > 1`). Proces potomny
importuje **wyłącznie** plik tego modułu — bez ponownego ładowania całego bootstrapu —
dzięki czemu zależności pozostają odizolowane na poziomie procesów.

## Wiele projektów / wiele stosów {#multi-project--multi-stack}

**Projekt** posiada jeden lub więcej **stosów**. Każdy stos wybiera konfigurację
aplikacji, infrastrukturę i rozmieszczenie dla danego środowiska:

| Projekt | Stos | Aplikacje |
| ------- | ---- | --------- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Polecenia świadome stosów (`omnitron stack status <project> <stack>`)
działają na wskazanym stosie. Środowiska mogą współdzielić węzeł lub kierować na różne
węzły; pozostają konfiguracjami tego samego projektu. Zobacz
[projekty i stosy](./projects.md), aby poznać polecenia rozmieszczania i cyklu życia.

## Wbudowana obserwowalność {#built-in-observability}

Nadzorca przechwytuje stan i wyjście procesów. Dodatkowe sygnały zależą od
instrumentacji aplikacji oraz skonfigurowanych kolektorów:

| Sygnał | Gdzie |
| ------ | ----- |
| Wyjście aplikacji i ustrukturyzowane logi | Trwałe przechwytywanie i rotowane pliki per aplikacja; zobacz [logi](./observability.md#logs) |
| Metryki per proces | agregowane przez demona, udostępniane przez RPC + format tekstowy Prometheus |
| Sondy kondycji | Mechanizmy sprawdzania dostarczone przez aplikację i zadeklarowane sondy gotowości |
| Śledzenie awarii | Liczba restartów, ostatni błąd, stan wycofywania (backoff) |
| Ślady rozproszone | Skonfigurowane śledzenie w aplikacji oraz kolektory |

Zarówno CLI, jak i aplikacja webowa odczytują te dane za pośrednictwem demona — nie ma
osobnego agenta metryk do wdrażania.

## Aplikacja webowa (Omnitron Console) {#webapp-omnitron-console}

Konsola to aplikacja SPA zbudowana w React + Vite + MUI, znajdująca się w
`apps/omnitron/webapp/`, która komunikuje się z demonem za pomocą integracji
`@omnitron-dev/netron-react` oraz klienta przeglądarkowego. Zapewnia:

- Widok projektu i stosu z kartami stanu poszczególnych aplikacji
- Strumienie logów na żywo z filtrowaniem
- Wykresy metryk (CPU / RSS / opóźnienie pętli zdarzeń / opóźnienie RPC)
- Sondy kondycji i historię restartów
- Inwentarz infrastruktury (kontenery Docker)
- Edytor sekretów (oparty o zaszyfrowany magazyn demona)
- Widok floty obejmujący zdalne demony

Opublikowany pakiet zawiera zasoby Console. `omnitron webapp start`
uzgadnia działającą bramę serwującą; `omnitron webapp open` otwiera skonfigurowany
adres. `omnitron webapp build` jest przeznaczone dla kopii źródłowej. W trakcie rozwoju uruchom `pnpm dev` w `apps/omnitron/webapp/`,
aby wystartować serwer deweloperski Vite z HMR.

→ Pełna dokumentacja aplikacji webowej: [console](./console.md).

## Zgodność {#compatibility}

| Komponent | Wymaganie |
| --------- | --------- |
| Node.js | Używaj wspieranego środowiska uruchomieniowego z [tabeli zgodności](../reference/compatibility.md); zależności natywne są kwalifikowane dla docelowej wersji Node i systemu operacyjnego |
| System operacyjny | macOS, Linux. Windows działa w przypadku CLI + poleceń niezwiązanych z nadzorcą; demon zakłada użycie gniazd Unix |
| Docker | Wymagany dla poleceń `infra` (tworzenie kontenerów Postgres / Redis / itp.) |
| Bun / Deno | Aplikacje mogą działać na Bun/Deno indywidualnie, ale demon oczekuje środowiska Node |

## Co dalej {#where-to-go-next}

- **Dogłębna analiza architektury:** [Architektura](./architecture.md) —
  każdy komponent, każda płaszczyzna, każdy przepływ danych.
- **Dokumentacja CLI:** [CLI](./cli.md) — każde polecenie, każda flaga.
- **Wnętrze demona:** [Daemon](./daemon.md) — PID, magazyn stanu,
  harmonogram, cykl życia.
- **Orchestrator:** [Orchestrator](./orchestrator.md) —
  bootstrap, obserwator plików, mechanizm rozwiązywania zależności.
- **Usługi RPC:** [Dokumentacja usług](./services-reference.md) —
  wszystkie wbudowane usługi i ich metody.
- **Interfejs Console:** [Console](./console.md).
