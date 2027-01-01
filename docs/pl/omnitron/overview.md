---
sidebar_position: 1
id: "pl/omnitron/overview"
slug: "/pl/docs/omnitron/overview"
title: "Przegląd operacyjny"
description: "Korzystaj z nadzorcy, aby uruchamiać projekty, zarządzać węzłami, automatyzować zadania i przywracać działanie aplikacji na kontrolowanej przez siebie infrastrukturze."
locale: "pl"
canonicalId: "omnitron/overview"
canonicalSha256: "d2b15ba8ecd0988a"
---

# Praca z Omnitronem {#operating-with-omnitron}

Nadzorca Omnitrona zarządza projektami, procesami, wydaniami i infrastrukturą na maszynach, nad którymi masz kontrolę. Jego CLI, Console oraz integracje agentowe korzystają z tej samej płaszczyzny sterowania. Aplikacja Titan może również działać bezpośrednio pod Node.js. [Zakres odpowiedzialności środowiska uruchomieniowego i nadzorcy](../foundations/titan-vs-omnitron.md)

W trybie rezydentnym backend, właściciel (owner) i strażnik (guardian) pełnią odrębne role.
[Ilustrowana architektura](./architecture.md) śledzi drogę polecenia przez te komponenty,
wyjaśnia pola wykonania w Console i pokazuje, jak węzły tworzą prywatną flotę.
[Przewodnik po własności danych](../foundations/privacy.md) opisuje granice dostępu do danych.

[Rejestr zezwala na publiczny odczyt](../getting-started/package-registry.md#access). W przypadku instalacji globalnej podaj adres rejestru jawnie.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Jeśli masz już działający kontroler, zacznij od [sprawdzenia statusu w trybie tylko do odczytu](./cli.md#check-a-running-node). W przypadku nowej instalacji przejrzyj jej konfigurację przed uruchomieniem `omnitron up`. Uruchomienie demona może również wystartować skonfigurowane stosy.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Gdy [konsola webowa](./console.md) jest uruchomiona, użyj `omnitron webapp open`,
aby ją otworzyć. Aby śledzić nowe wpisy w logach na bieżąco, dodaj flagę `--follow` do polecenia logów.

## Co zyskujesz {#what-you-get}

| Warstwa | Odpowiedzialność |
| ------- | ---------------- |
| **CLI** | Jeden punkt wejścia `omnitron` dla aplikacji, stosów, wdrożeń, infrastruktury, diagnostyki i aktualizacji backendu. |
| **Daemon** | Typowana płaszczyzna sterowania Netron z trwałym stanem lokalnym. Tryb sprzężony zarządza aplikacjami bezpośrednio; tryb rezydentny utrzymuje je w niezależnym właścicielu. |
| **Orchestrator** | Potok uruchamiania dla każdej aplikacji: kompilacja TS / ładowanie modułów / rozwidlenie procesu (fork) / spięcie DI / uruchomienie cyklu życia / obserwowanie plików w trybie deweloperskim |
| **Drzewo procesów** | Jeden proces systemu operacyjnego na każdy zadeklarowany `IProcessEntry`; ≥ 1 instancja na proces; automatyczny restart z wykładniczym wycofywaniem (exponential backoff) |
| **Usługi** | Chronione rolami RPC demona do uwierzytelniania, wdrażania, inwentaryzacji floty, sekretów, infrastruktury i diagnostyki. Dostępność zależy od roli demona. |
| **Agent Studio** | Podłączaj adaptery do pokoju projektu, przydzielaj zadania i zachowuj wspólne notatki. [Praca w zespole](./studio.md#team-room) |
| **Flows** | Podglądaj zdarzenia, przeglądaj rewizje grafu i sprawdzaj ich dostarczanie. [Zbuduj monitor miejsca na dysku](./flows.md#disk-space) |
| **Webapp** | Konsola SPA w React + Vite — ta sama powierzchnia RPC; znajduje się w `apps/omnitron/webapp/` |
| **Infrastruktura** | Uruchamia kontenery Postgres / Redis / kompatybilne z S3 / niestandardowe za pomocą Dockera (dev) lub hooków bare-metal (prod) |
| **MCP** | Wbudowany interfejs Model Context Protocol — pozwala agentom (asystentom IDE, botom CI) odczytywać stan i wywoływać operacje |

## Kiedy warto sięgnąć po Omnitrona {#when-you-reach-for-omnitron}

- **Uruchomienie projektu.** Zarejestruj repozytorium, wybierz jego aplikacje i zadeklaruj stos dla każdego środowiska. [Projekty i stosy](./projects.md)
- **Zarządzanie węzłem lub flotą.** Prześledź polecenie cyklu życia przez backend i właściciela, a następnie sprawdź host, na którym faktycznie zostało wykonane. [Architektura węzła](./architecture.md)
- **Delegowanie lub automatyzacja pracy.** Przydziel zespołowi projektowemu ograniczone zadanie w [Studio](./studio.md#team-room) albo połącz zdarzenie z hosta z jawnie zweryfikowanym [przepływem](./flows.md).
- **Analiza awarii.** [Prześledź ostrzeżenie o stanie zdrowia w Console](./console.md#read-a-warning) i porównaj aplikację z jej najnowszymi obserwacjami. [Diagnostyka operacyjna](./diagnostics.md)

## Model koncepcyjny {#the-mental-model}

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

Diagram przedstawia **tryb rezydentny**: właściciel utrzymuje aplikacje, podczas gdy
strażnik wymienia backend. W domyślnym trybie sprzężonym backend odpowiada również
za cykl życia aplikacji. Przejście z trybu sprzężonego do rezydentnego wymaga
początkowego restartu aplikacji; późniejsze kompatybilne przekazania backendu mogą
zachować te procesy. Zobacz [wymianę backendu](./backend-handoff.md).

Zwykłe wywołania CLI to krótkotrwałe klienty RPC. Polecenia śledzące i obserwujące
utrzymują połączenie lub pętlę odpytywania tak długo, jak potrzebuje tego operator.

## Struktura systemu plików {#filesystem-layout}

Domyślnie Omnitron przechowuje pliki płaszczyzny sterowania w `~/.omnitron/`.
Zmienna `OMNITRON_HOME` pozwala wybrać inny katalog instancji. Poniżej znajduje się skrócona struktura:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Prywatny socket administracyjny
- `daemon.pid` — Identyfikator procesu backendu
- `data/`
  - `daemon-state.db` — Rejestry, zaszyfrowany skarbiec sekretów (`state_kv`), intencje wykonania oraz utrwalony stan
  - `application-logs.sqlite` — Dziennik dostarczania logów aplikacji
  - `backend-logs.sqlite` — Dziennik dostarczania logów backendu
- `runtime/`
  - `releases/` — Zweryfikowane, zainstalowane środowiska uruchomieniowe backendu
- `execution/` — Pliki sterujące rezydentnego właściciela i strażnika
- `secrets.enc` — Starszy plik jednorazowego importu sekretów (migrowany do `daemon-state.db` i usuwany przy pierwszym załadowaniu)
- `logs/`
  - `omnitron.log` — Log backendu
  - `omnitron.error.log` — Błędy backendu
- `projects/` — Stan projektów i stosów, w tym archiwa logów aplikacji
- `backups/` — Zrzuty baz danych i przechwycone archiwa zasobów
:::

Obecnym magazynem stanu jest SQLite; plik `state.json` służy wyłącznie jako źródło importu dla
starszych instalacji. Kopie zapasowe korzystają z katalogu `backups/` w wybranej lokalizacji `OMNITRON_HOME`;
nie ma osobnego ustawienia dla katalogu kopii zapasowych. Budowania projektów, wolumeny kontenerów
oraz definicje usług natywnych mają własne lokalizacje.
[Przewodnik po obserwowalności](./observability.md#putting-it-together--what-the-daemon-stores)
rozróżnia magazyn zapytań od dzienników dostarczania i archiwów logów.

## Domyślne punkty końcowe {#default-endpoints}

| Płaszczyzna | Punkt końcowy | Przeznaczenie |
| ----------- | ------------- | ------------- |
| Zarządzanie | `unix://~/.omnitron/daemon.sock` (uprawnienia `0o600`, tylko właściciel) | CLI ↔ daemon — usługa `OmnitronDaemon` + pozostałe wbudowane usługi |
| TCP | domyślnie `tcp://127.0.0.1:9700` | Uwierzytelnione RPC demona; skonfiguruj adres nasłuchiwania (bind) dla dostępu zdalnego |
| Console | domyślnie `http://localhost:9800` | Interfejs przeglądarkowy; punkty końcowe publikacji i backendu podążają za skonfigurowaną bramą |

Socket Unix stanowi **granicę zaufania** — uprawnienia pliku ograniczone do właściciela
sprawiają, że lokalne wywołania CLI są uwierzytelniane niejawnie. Protokoły TCP i HTTP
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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

Każdy wpis `IProcessEntry` zadeklarowany w `defineSystem(...)` staje się
dokładnie jednym procesem potomnym (lub pulą procesów, gdy `instances > 1`). Proces potomny
importuje **wyłącznie** plik tego modułu — bez ponownego ładowania całego bootstrapu —
dzięki czemu zależności pozostają odizolowane między procesami.

## Wiele projektów / wiele stosów {#multi-project--multi-stack}

**Projekt** posiada jeden lub więcej **stosów**. Każdy stos określa konfigurację
aplikacji, infrastrukturę oraz rozmieszczenie dla danego środowiska:

| Projekt | Stos | Aplikacje |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Polecenia świadome stosu (`omnitron stack status <project> <stack>`)
działają w kontekście tego konkretnego stosu. Środowiska mogą współdzielić węzeł lub trafiać na różne
węzły; pozostają konfiguracjami tego samego projektu. Zobacz
[projekty i stosy](./projects.md), aby poznać polecenia rozmieszczania i cyklu życia.

## Wbudowana obserwowalność {#built-in-observability}

Nadzorca rejestruje stan oraz wyjście procesów. Dodatkowe sygnały zależą od
instrumentacji aplikacji i skonfigurowanych kolektorów:

| Sygnał | Miejsce |
| ------ | ------- |
| Wyjście aplikacji i logi strukturalne | Trwałe przechwytywanie i rotowane pliki per aplikacja; zobacz [logi](./observability.md#logs) |
| Metryki per proces | Agregowane przez demona, udostępniane przez RPC + format tekstowy Prometheusa |
| Sondy zdrowia | Sprawdzenia dostarczane przez aplikację oraz zadeklarowane sondy gotowości (readiness) |
| Śledzenie awarii | Liczba restartów, ostatni błąd, stan wycofywania (backoff) |
| Śledzenie rozproszone | Skonfigurowane śledzenie w aplikacji i kolektory |

Zarówno CLI, jak i aplikacja webowa odczytują te dane za pośrednictwem demona — nie ma potrzeby
wdrażania osobnego agenta metryk.

## Aplikacja webowa (Omnitron Console) {#webapp-omnitron-console}

Konsola to aplikacja SPA w React + Vite + MUI znajdująca się w
`apps/omnitron/webapp/`, która komunikuje się z demonem poprzez
`@omnitron-dev/prism/netron` (`createMultiBackendClient`). Zapewnia ona:

- Widok projektów i stosów z kartami statusu dla każdej aplikacji
- Strumienie logów na żywo z filtrowaniem
- Wykresy metryk (CPU / RSS / opóźnienie pętli zdarzeń / opóźnienie RPC)
- Sondy zdrowia i historia restartów
- Inwentarz infrastruktury (kontenery Docker)
- Widok floty obejmujący zdalne demony

(Zaszyfrowanymi sekretami ze skarbca zarządza się za pomocą `omnitron secret` w CLI lub lokalnego MCP, a nie przez edytor w przeglądarce.)

Opublikowany pakiet zawiera zasoby Console. `omnitron webapp start`
uzgadnia bramę serwującą aplikację; `omnitron webapp open` otwiera skonfigurowany
adres. `omnitron webapp build` jest przeznaczone do pracy na repozytorium źródłowym. Na potrzeby programowania uruchom `pnpm dev` w katalogu `apps/omnitron/webapp/`,
aby wystartować serwer deweloperski Vite z HMR.

→ Pełna dokumentacja aplikacji webowej: [console](./console.md).

## Kompatybilność {#compatibility}

| Komponent | Wymaganie |
| --------- | --------- |
| Node.js | Użyj wspieranego środowiska uruchomieniowego z [dokumentacji kompatybilności](../reference/compatibility.md); zależności natywne są kwalifikowane dla docelowej wersji Node i systemu operacyjnego |
| System operacyjny | macOS, Linux. Windows działa w przypadku CLI oraz poleceń niekorzystających z nadzorcy; demon zakłada obsługę socketów Unix |
| Docker | Wymagany dla poleceń `infra` (uruchamianie Postgres / Redis / itd.) |
| Bun / Deno | Poszczególne aplikacje mogą działać na Bun/Deno, jednak demon wymaga środowiska Node |

## Co dalej {#where-to-go-next}

- **Szczegółowa architektura:** [Architektura](./architecture.md) —
  każdy komponent, każda płaszczyzna, każdy przepływ danych.
- **Dokumentacja CLI:** [CLI](./cli.md) — każde polecenie, każda flaga.
- **Wnętrze demona:** [Daemon](./daemon.md) — PID, magazyn stanu,
  harmonogram, cykl życia.
- **Orchestrator:** [Orchestrator](./orchestrator.md) —
  bootstrap, obserwator plików, rozwiązywanie zależności.
- **Usługi RPC:** [Dokumentacja usług](./services-reference.md) —
  wszystkie wbudowane usługi i ich metody.
- **Interfejs Console:** [Console](./console.md).
