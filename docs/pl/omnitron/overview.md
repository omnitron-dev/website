---
sidebar_position: 1
id: "pl/omnitron/overview"
slug: "/pl/docs/omnitron/overview"
title: "Przegląd operacyjny"
description: "Używaj nadzorcy do uruchamiania projektów, zarządzania węzłami, automatyzacji zadań oraz odzyskiwania aplikacji na kontrolowanej przez Ciebie infrastrukturze."
locale: "pl"
canonicalId: "omnitron/overview"
canonicalSha256: "17d6577235d123ec"
---

# Praca z platformą Omnitron {#operating-with-omnitron}

Nadzorca Omnitron zarządza projektami, procesami, wydaniami i infrastrukturą na maszynach, nad którymi masz kontrolę. Jego CLI, Console oraz integracje agentowe korzystają z tej samej płaszczyzny sterowania. Aplikacja Titan może być również uruchamiana bezpośrednio w środowisku Node.js. [Odpowiedzialność środowiska uruchomieniowego i nadzorcy](../foundations/titan-vs-omnitron.md)

W trybie rezydentnym backend, właściciel (owner) i strażnik (guardian) pełnią odrębne role.
[Ilustrowana architektura](./architecture.md) śledzi przepływ polecenia przez te komponenty,
wyjaśnia pola wykonania w Console i pokazuje, jak węzły tworzą prywatną flotę.
[Przewodnik po własności danych](../foundations/privacy.md) opisuje granice danych.

[Rejestr umożliwia publiczny odczyt](../getting-started/package-registry.md#access). W przypadku instalacji globalnej wskaż rejestr jawnie.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Jeśli masz już uruchomiony kontroler, zacznij od [poleceń sprawdzających stan
w trybie tylko do odczytu](./cli.md#check-a-running-node). W nowej instalacji przejrzyj
jej konfigurację przed uruchomieniem `omnitron up`. Uruchomienie demona może
również wystartować skonfigurowane stosy.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Gdy [konsola webowa](./console.md) jest uruchomiona, użyj `omnitron webapp open`,
aby ją otworzyć. Aby na bieżąco obserwować nowe wpisy w logach, dodaj `--follow` do polecenia odczytu logów.

## Co zyskujesz {#what-you-get}

| Warstwa | Odpowiedzialność |
| ------- | ---------------- |
| **CLI** | Jeden punkt wejścia `omnitron` do obsługi aplikacji, stosów, wdrożeń, infrastruktury, diagnostyki oraz aktualizacji backendu. |
| **Daemon** | Typowana płaszczyzna sterowania Netron z trwałym stanem lokalnym. Tryb sprzężony zarządza aplikacjami bezpośrednio; tryb rezydentny utrzymuje je w niezależnym właścicielu (owner). |
| **Orchestrator** | Potok uruchamiania dla każdej aplikacji: kompilacja TS / ładowanie modułów / rozwidlenie procesu (fork) / spięcie DI / uruchomienie cyklu życia / obserwowanie plików w trybie deweloperskim |
| **Drzewo procesów** | Jeden proces systemu operacyjnego na każdy zadeklarowany `IProcessEntry`; ≥ 1 instancja na proces; automatyczny restart z wykładniczym wydłużaniem odstępów (exponential backoff) |
| **Usługi** | RPC demona chronione rolami do uwierzytelniania, wdrażania, inwentaryzacji floty, zarządzania sekretami, infrastruktury oraz diagnostyki. Dostępność zależy od roli demona. |
| **Agent Studio** | Podłączaj adaptery do pokoju projektu, przydzielaj zadania i zachowuj wspólne notatki. [Praca z zespołem](./studio.md#team-room) |
| **Przepływy** | Podglądaj zdarzenia, przeglądaj rewizje grafu i sprawdzaj ich dostarczenia. [Zbuduj monitor miejsca na dysku](./flows.md#disk-space) |
| **Webapp** | Konsola SPA w React + Vite — ta sama powierzchnia RPC; znajduje się w `apps/omnitron/webapp/` |
| **Infrastruktura** | Uruchamia kontenery Postgres / Redis / kompatybilne z S3 / niestandardowe przez Docker (dev) lub hooki bare-metal (prod) |
| **MCP** | Wbudowany interfejs Model Context Protocol — pozwól agentom (asystentom IDE, botom CI) odczytywać stan i wywoływać operacje |

## Kiedy sięgnąć po Omnitron {#when-you-reach-for-omnitron}

- **Uruchom projekt.** Zarejestruj repozytorium, wybierz jego aplikacje i zadeklaruj stos dla każdego środowiska. [Projekty i stosy](./projects.md)
- **Zarządzaj węzłem lub flotą.** Prześledź polecenie cyklu życia przez backend i właściciela (owner), a następnie zbadaj host, na którym zostało faktycznie wykonane. [Architektura węzła](./architecture.md)
- **Deleguj lub automatyzuj pracę.** Przydziel zespołowi projektowemu ściśle określone zadanie w [Studio](./studio.md#team-room) albo połącz zdarzenie hosta z jawnie zweryfikowanym [przepływem](./flows.md).
- **Zbadaj awarię.** [Prześledź ostrzeżenie o stanie zdrowia w Console](./console.md#read-a-warning) i porównaj aplikację z jej najnowszymi obserwacjami. [Diagnostyka operacyjna](./diagnostics.md)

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

Diagram przedstawia **tryb rezydentny**: właściciel (owner) utrzymuje aplikacje, podczas gdy
strażnik (guardian) wymienia backend. W domyślnym trybie sprzężonym to backend zarządza również
cyklem życia aplikacji. Przejście z trybu sprzężonego do trybu rezydentnego wymaga
początkowego restartu aplikacji; późniejsze kompatybilne przekazania backendu mogą zachować
te procesy. Zobacz [wymiana backendu](./backend-handoff.md).

Zwykłe wywołania CLI są krótkotrwałymi klientami RPC. Polecenia śledzące i obserwujące
utrzymują połączenie lub pętlę odpytywania tak długo, jak potrzebuje tego operator.

## Struktura systemu plików {#filesystem-layout}

Domyślnie Omnitron przechowuje pliki płaszczyzny sterowania w katalogu `~/.omnitron/`.
Zmienna `OMNITRON_HOME` pozwala wskazać inny katalog instancji. Poniżej przedstawiono wybrane elementy struktury:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Wewnętrzny kanał komunikacji administracyjnej
- `daemon.pid` — Identyfikator procesu backendu
- `data/`
  - `daemon-state.db` — Rejestry, zaszyfrowany magazyn sekretów (`state_kv`), intencje wykonania oraz utrwalony stan
  - `application-logs.sqlite` — Dziennik dostarczania logów aplikacji
  - `backend-logs.sqlite` — Dziennik dostarczania logów backendu
- `runtime/`
  - `releases/` — Zweryfikowane, zainstalowane środowiska uruchomieniowe backendu
- `execution/` — Pliki sterujące rezydentnego właściciela (owner) i strażnika (guardian)
- `secrets.enc` — Starszy jednorazowy plik importu sekretów (migrowany do `daemon-state.db` i usuwany przy pierwszym załadowaniu)
- `logs/`
  - `omnitron.log` — Log backendu
  - `omnitron.error.log` — Błędy backendu
- `projects/` — Stan projektów i stosów, w tym archiwa logów aplikacji
- `backups/` — Zrzuty baz danych i przechwycone archiwa zasobów
:::

Obecnie magazynem stanu jest SQLite; plik `state.json` służy wyłącznie jako źródło importu dla
starszych instalacji. Kopie zapasowe trafiają do katalogu `backups/` wewnątrz wybranego `OMNITRON_HOME`;
nie ma osobnego ustawienia ścieżki kopii zapasowych. Buildy projektów, wolumeny kontenerów
oraz natywne definicje usług mają własne lokalizacje.
[Przewodnik po obserwowalności](./observability.md#putting-it-together--what-the-daemon-stores)
rozróżnia magazyn zapytań od dzienników dostarczania oraz archiwów logów.

## Domyślne punkty końcowe {#default-endpoints}

| Płaszczyzna | Punkt końcowy | Przeznaczenie |
| ----------- | ------------- | ------------- |
| Zarządzanie | `unix://~/.omnitron/daemon.sock` (uprawnienia `0o600`, tylko właściciel) | CLI ↔ demon — usługa `OmnitronDaemon` oraz pozostałe wbudowane usługi |
| TCP | Domyślnie `tcp://127.0.0.1:9700` | Uwierzytelnione RPC demona; skonfiguruj adres nasłuchiwania (bind), aby umożliwić dostęp zdalny |
| Console | Domyślnie `http://localhost:9800` | Interfejs przeglądarkowy; punkty końcowe publikacji i backendu są zgodne ze skonfigurowaną bramą |

Gniazdo Unix stanowi **granicę zaufania** — uprawnienia pliku ograniczone
wyłącznie do właściciela sprawiają, że lokalne wywołania CLI są uwierzytelniane niejawnie.
Połączenia TCP i HTTP wymagają JWT.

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
dokładnie jednym procesem potomnym (fork) lub pulą procesów, gdy `instances > 1`. Proces potomny
importuje **wyłącznie** plik tego konkretnego modułu — bez ponownego ładowania całego pliku bootstrap —
dzięki czemu zależności pozostają odizolowane na poziomie procesów.

## Wiele projektów / wiele stosów {#multi-project--multi-stack}

**Projekt** jest właścicielem jednego lub większej liczby **stosów**. Każdy stos określa
konfigurację aplikacji, infrastrukturę oraz rozmieszczenie dla danego środowiska:

| Projekt | Stos | Aplikacje |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Polecenia świadome stosu (`omnitron stack status <project> <stack>`)
operują właśnie na tym stosie. Środowiska mogą współdzielić jeden węzeł lub być kierowane na różne
węzły; nadal pozostają konfiguracjami tego samego projektu. Zobacz
[projekty i stosy](./projects.md), aby poznać zasady rozmieszczania i polecenia cyklu życia.

## Wbudowana obserwowalność {#built-in-observability}

Nadzorca przechwytuje stan procesów oraz ich wyjście. Dodatkowe sygnały zależą od
instrumentacji aplikacji oraz skonfigurowanych kolektorów:

| Sygnał | Miejsce |
| ------ | ------- |
| Wyjście aplikacji i logi strukturalne | Trwałe przechwytywanie oraz rotowane pliki per aplikacja; zobacz [logi](./observability.md#logs) |
| Metryki dla każdego procesu | agregowane przez demona, udostępniane przez RPC + format tekstowy Prometheus |
| Sondy stanu zdrowia | Kontrole dostarczane przez aplikację oraz zadeklarowane sondy gotowości (readiness) |
| Śledzenie awarii | Liczba restartów, ostatni błąd, stan opóźnienia (backoff) |
| Ślady rozproszone | Skonfigurowane śledzenie w aplikacji oraz kolektory |

Zarówno CLI, jak i aplikacja webowa odczytują te dane za pośrednictwem demona — nie ma
potrzeby wdrażania osobnego agenta metryk.

## Aplikacja webowa (Omnitron Console) {#webapp-omnitron-console}

Konsola to aplikacja SPA zbudowana w React + Vite + MUI, która znajduje się w
`apps/omnitron/webapp/` i komunikuje się z demonem poprzez
integrację `@omnitron-dev/netron-react` oraz klienta przeglądarkowego. Zapewnia ona:

- Widok projektu i stosu z kartami statusu dla każdej aplikacji
- Strumienie logów na żywo z możliwością filtrowania
- Wykresy metryk (CPU / RSS / opóźnienie pętli zdarzeń / opóźnienie RPC)
- Sondy stanu zdrowia i historia restartów
- Inwentarz infrastruktury (kontenery Docker)
- Edytor sekretów (działający na zaszyfrowanym magazynie demona)
- Widok floty obejmujący zdalne demony

Opublikowany pakiet zawiera zasoby Console. Polecenie `omnitron webapp start`
uzgadnia stan bramy serwującej; `omnitron webapp open` otwiera skonfigurowany
adres. Polecenie `omnitron webapp build` przeznaczone jest dla kopii roboczej kodu źródłowego. Podczas prac programistycznych uruchom `pnpm dev` w katalogu `apps/omnitron/webapp/`,
aby wystartować serwer deweloperski Vite z obsługą HMR.

→ Pełna dokumentacja aplikacji webowej: [console](./console.md).

## Kompatybilność {#compatibility}

| Komponent | Wymaganie |
| --------- | --------- |
| Node.js | Użyj wspieranego środowiska uruchomieniowego z [dokumentacji kompatybilności](../reference/compatibility.md); natywne zależności są kwalifikowane pod docelową wersję Node i system operacyjny |
| System operacyjny | macOS, Linux. System Windows działa w przypadku CLI oraz poleceń niewymagających nadzorcy; demon zakłada obsługę gniazd Unix |
| Docker | Wymagany dla poleceń `infra` (uruchamianie Postgres / Redis itp.) |
| Bun / Deno | Poszczególne aplikacje mogą działać na Bun/Deno, ale demon wymaga Node |

## Co dalej {#where-to-go-next}

- **Szczegółowa architektura:** [Architektura](./architecture.md) —
  każdy komponent, każda płaszczyzna, każdy przepływ danych.
- **Dokumentacja CLI:** [CLI](./cli.md) — każde polecenie, każda flaga.
- **Wnętrze demona:** [Daemon](./daemon.md) — PID, magazyn stanu,
  harmonogram, cykl życia.
- **Orkiestrator:** [Orkiestrator](./orchestrator.md) —
  bootstrap, obserwator plików, rozwiązywanie zależności.
- **Usługi RPC:** [Dokumentacja usług](./services-reference.md) —
  wszystkie wbudowane usługi i ich metody.
- **Interfejs Console:** [Console](./console.md).
