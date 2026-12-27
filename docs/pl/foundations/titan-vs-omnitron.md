---
sidebar_position: 4
id: "pl/foundations/titan-vs-omnitron"
slug: "/pl/docs/foundations/titan-vs-omnitron"
title: "Titan a Omnitron"
description: "Titan działa samodzielnie. Omnitron to opcjonalna platforma wyższego poziomu zbudowana na jego bazie."
locale: "pl"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan a Omnitron {#titan-vs-omnitron}

To **dwie odrębne warstwy**. Większość projektów korzysta z **samego frameworka Titan** — to kompletny framework backendowy. **Omnitron jest opcjonalny** — to platforma wyższego poziomu, która nadzoruje, wdraża i obsługuje wiele aplikacji Titan razem.

Na tej stronie precyzyjnie wyznaczamy granicę między nimi, abyś wiedział, co zainstalować, a co pominąć.

## W skrócie {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = środowisko uruchomieniowe (runtime).** Zbuduj backend, udostępnij RPC, uruchom go.

**Omnitron = operator.** Nadzoruj wiele backendów, zapewnij interfejs operatora (UI / CLI / interfejs dla agentów).

## Sam Titan (bez platformy Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` to **samowystarczalny framework backendowy**. Możesz zbudować kompletną usługę produkcyjną, używając wyłącznie frameworka Titan + potrzebnych modułów. Bez demona, bez dodatkowego środowiska uruchomieniowego, bez narzutu operatorskiego — po prostu proces Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

Uruchom za pomocą:

```bash
node dist/main.js
```

Otrzymujesz **wszystko**:

| Funkcja | Źródło |
| ------- | ------ |
| DI oparte na dekoratorach | rdzeń Titan |
| **Serwerowe Netron RPC** ze wszystkimi 4 transportami (HTTP/WS/TCP/Unix) | rdzeń Titan (eksporty podścieżek: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Serwerowe middleware uwierzytelniania (JWT, kontekst RLS, ograniczanie żądań) | rdzeń Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Serwerowy routing do wielu backendów | rdzeń Titan (`titan/netron/multi-backend`) |
| System modułów | rdzeń Titan |
| Hooki cyklu życia (`onInit` / `onStart` / `onStop` / `onDestroy`) | rdzeń Titan |
| Bezpieczne zamykanie (graceful shutdown) | rdzeń Titan |
| Walidacja | rdzeń Titan + zod |
| Typowane błędy przesyłane przez sieć | rdzeń Titan |
| Logowanie strukturalne | `LoggerModule` (wbudowany) |
| Konfiguracja walidowana schematem | `ConfigModule` (wbudowany) |
| Uwierzytelnianie JWT + JWKS | `titan-auth` |
| Baza danych + RLS + migracje | `titan-database` |
| Wielopoziomowa pamięć podręczna (cache) | `titan-cache` |
| Zadania cron / interwały / limity czasu | `titan-scheduler` |
| Sondy kondycji (health probes) dla k8s | `titan-health` |
| Rozproszone blokady | `titan-lock` |
| Ograniczanie przepustowości (rate limiting) | `titan-ratelimit` |
| Pule workerów / zarządzanie procesami | `titan-pm` |
| Rejestr metryk, historia i opcjonalny eksport tekstowy | `titan-metrics` |
| Kanały powiadomień i kontrakty rozszerzeń | `titan-notifications` |
| Wykrywanie usług (service discovery) | `titan-discovery` |
| Wewnątrzprocesowa szyna zdarzeń | `titan-events` |
| Uwierzytelnianie w przeglądarce między kartami | `netron-browser` + `AuthenticationClient` |
| Hooki React dla RPC | `netron-react` |
| System projektowania UI | `prism` |

**To kompletny stos technologiczny.** Uruchamiaj go pod kontrolą dowolnego nadzorcy procesów: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan to po prostu proces Node.

## Co dodaje Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` to **opcjonalna platforma wyższego poziomu**, która **wewnętrznie używa frameworka Titan** (sama jest aplikacją Titan) i **nadzoruje inne aplikacje Titan**.

Dodaje **ponad to**, co już daje Ci Titan:

| Możliwość | Co robi |
| --------- | ------- |
| **Nadzór** | W trybie rezydentnym właściciel (owner) zarządza aplikacjami, a strażnik (guardian) nadzoruje backend. [Granice ról](../omnitron/architecture.md#component-map) |
| **Cykl życia wielu aplikacji** | `omnitron up` uruchamia flotę aplikacji Titan z deklaratywną kolejnością (`dependsOn`) |
| **Ponad 75 podpoleceń CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` dla dowolnej aplikacji |
| **Konsola WWW (Omnitron Console)** | UI w React + Vite + Prism: dashboardy, logi, metryki, ślady (traces), widok floty, MCP — pod adresem `http://localhost:9800` |
| **20+ administracyjnych usług RPC** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Deklaratywna infrastruktura** | `omnitronConfig` dla każdej aplikacji deklaruje Postgres/Redis/S3/niestandardowe demony; uzgadniacz (reconciler) uruchamia zasoby przez Docker (dev) lub hooki bare-metal (prod) |
| **Model Projekt + Stos** | Wiele projektów × wiele środowisk (dev/staging/prod) nadzorowanych równolegle |
| **Tryb klastra** | Praca wielowęzłowa z uproszczonym wyborem lidera Raft + replikacją stanu |
| **Flota** | Inwentarz zdalnych demonów + operacje międzywęzłowe |
| **Hot reload w trybie dev** | Obserwator plików przebudowuje + restartuje aplikacje po zapisie |
| **Agregacja logów na poziomie aplikacji** | Rotacja, retencja, zapytania strukturalne — `omnitron logs api -f -g error -l warn` |
| **Trwały stan** | Wybrane wydanie oraz zatrzymania administracyjne przetrwają restart demona. [Zarządzanie stosem](../omnitron/cli.md#stack-management) |
| **Szyfrowany magazyn sekretów** | `omnitron secret set/get/list/delete` z szyfrowaniem w spoczynku (at-rest) |
| **Usługa kopii zapasowych** | `omnitron backup create/restore` dla zarządzanych baz danych |
| **Przepływy wdrożeniowe** | [Podgląd i weryfikacja wydania](../deployment/index.md#preview-the-change) dla zarejestrowanego stosu |
| **Potoki CI/CD** | Pełnoprawne definiowanie + wykonywanie potoków |
| **Integracja z Kubernetes** | `omnitron k8s pods/deploy scale` z poziomu tego samego CLI |
| **Inwentarz węzłów + monitor kondycji** | Kontrole stanu przez SSH, 90-dniowe paski dostępności (uptime) |
| **Serwer MCP dla agentów AI** | `omnitron kb mcp` udostępnia agentom ok. 40 typowanych narzędzi |
| **Baza wiedzy** | Hybrydowe wyszukiwanie pełnotekstowe + semantyczne w bazie kodu |
| **Bramka API** | Opcjonalna bramka OpenResty z trybem serwisowym w Lua |
| **Usługi ukryte Tor** | Opcjonalne udostępnianie interfejsów operatora pod adresem `.onion` |

To nie jest „Titan z dodatkami” — to osobna platforma, która akurat *używa* frameworka Titan jako swojego podłoża uruchomieniowego.

## Kiedy potrzebujesz platformy Omnitron {#when-you-need-omnitron}

Sięgnij po platformę Omnitron, gdy spełniony jest **którykolwiek** z poniższych warunków:

- **≥ 2 aplikacje Titan** do wspólnego uruchamiania, zatrzymywania i inspekcji.
- **Wiele środowisk** — stosy dev / staging / prod na tym samym hoście bez orkiestracji kontenerów.
- **Flota wielowęzłowa** — koordynowanie aplikacji na wielu maszynach z jednego panelu operatora.
- **Konsola WWW** — potrzebujesz interfejsu graficznego do operacji, a nie samego CLI.
- **Deklaratywna infrastruktura** — `omnitronConfig: { database: true, redis: true, s3: true }` i zapominasz o ręcznym konfigurowaniu zasobów.
- **Integracja agentów AI** — `omnitron kb mcp`, aby agenci mogli sterować platformą.
- **Kontrola dostępu RBAC na poziomie operatora** — trzy role (viewer / operator / admin) ponad uwierzytelnianiem użytkowników w Twojej aplikacji.

## Kiedy nie potrzebujesz platformy Omnitron {#when-you-dont}

Omnitron to **przesada** (overkill) w przypadku:

- **Pojedynczej aplikacji Titan** działającej na jednej maszynie — `node dist/main.js` w zupełności wystarczy.
- **Istniejącej konteneryzacji** — jeśli Docker Compose / Kubernetes / Fly pełni rolę nadzorcy, nadzór z poziomu platformy Omnitron się z nim dubluje. Uruchamiaj aplikacje Titan bezpośrednio w kontenerach.
- **Środowisk edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Demon Omnitron zakłada użycie Node + gniazd Unix; nie pasuje do tych środowisk uruchomieniowych.
- **Jednozadaniowego mikroserwisu** — jeden zespół, jedna usługa, jedno wdrożenie. Narzut platformy się nie zwraca.
- **Mniejszych projektów (≤ 2 aplikacje, jeden zespół)** — Titan + Twój preferowany menedżer procesów będą prostsze.

## Ścieżki migracji {#migration-paths}

### Zacznij z samym Titanem {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Dodaj Omnitron później {#add-omnitron-later}

Ta sama aplikacja Titan **działa bez żadnych zmian** pod kontrolą platformy Omnitron. Wystarczy dodać konfigurację ekosystemu:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Przekształć `main.ts` w `bootstrap.ts`:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Uruchom:

```bash
omnitron up                      # starts daemon + api
```

Kod źródłowy aplikacji Titan — `@Service`, `@Module`, `@Public`, logika biznesowa, moduły — **nie ulega zmianie**. Działają te same punkty końcowe Netron; klienci działają dalej bez modyfikacji.

### Zrezygnuj z platformy Omnitron później {#drop-omnitron-later}

W drugą stronę jest równie prosto: zastąp `omnitron up` poleceniem `node dist/main.js` (używając pierwotnego sposobu uruchamiania w stylu `main.ts`) albo swoim orkiestratorem kontenerów. Titan działa dalej.

## Porównanie kosztów {#cost-comparison}

| Aspekt | Sam Titan | Titan + Omnitron |
| ------ | --------- | ---------------- |
| Rozmiar pakietu w czasie działania | ~5–15 MB pamięci rezydentnej na aplikację | + demon ~50 MB |
| Czas uruchomienia | Kilka sekund (zależnie od modułów) | + demon ~1–2 s |
| Krzywa uczenia się dla operatora | Lektura dokumentacji Titan | Lektura dokumentacji Titan + Omnitron CLI |
| Powierzchnia operacyjna | Menedżer procesów + hosting DB/Redis | Demon + UI operacyjne |
| Hot-reload w trybie dev | `tsx watch` / `nodemon` | Wbudowane w `omnitron up` |
| Agregacja logów | stdout → narzędzie do przesyłania logów | Wbudowany bufor pierścieniowy + rotacja |
| Nadzór nad wieloma aplikacjami | Twój orkiestrator kontenerów | Wbudowany |
| Zarządzanie konfiguracją | `omnitron.config.ts` nie jest potrzebny | `omnitron.config.ts` deklaruje ekosystem |

## Co obejmuje dokumentacja dla każdej warstwy {#what-the-docs-cover-for-each}

| Sekcja | Warstwa |
| ------ | ------- |
| [Przegląd Titan](../titan/overview.md) | Rdzeń Titan |
| [Moduły Titan](../titan/modules) | Oficjalne pakiety modułów — wszystkie do użycia bez platformy Omnitron |
| [Frontend / Netron](../frontend/netron) | Warstwa przeglądarki; działa zarówno z samym Titanem, jak i pod nadzorem Omnitrona |
| [Przegląd Omnitron](../omnitron/overview.md) | Specyficzne dla platformy Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | Ponad 75 poleceń — istotne tylko wtedy, gdy używasz platformy Omnitron |
| [Przewodniki wdrożeniowe](../deployment) | Obie warstwy — ścieżki instalacji dla samego frameworka Titan oraz pod nadzorem platformy Omnitron |
| [Samouczek](../tutorial) | Buduje aplikację za pomocą frameworka Titan; ostatni krok dodaje Docker (bez platformy Omnitron) |

## Rzeczywiste liczby {#real-numbers}

Mały projekt (jedna aplikacja Titan, pojedynczy Postgres, dwie trasy HTTP):

| Konfiguracja | RAM | Czas startu | Liczba linii konfiguracji |
| ------------ | --- | ----------- | ------------------------- |
| Sam Titan, `node dist/main.js` | ~80 MB | 1,5 s | ~15 linii (`main.ts`) |
| Titan + demon Omnitron | ~130 MB (80 + 50 demon) | 2,5 s | + 20 linii (`omnitron.config.ts` + `bootstrap.ts`) |

Dla 1 aplikacji: proporcja jest niekorzystna. Dla 5 aplikacji: ten sam demon, łącznie ~150 MB zamiast 5 × 80 = 400 MB, gdyby nadzór każdej aplikacji był powielany.

## Podsumowanie (TL;DR) {#tldr}

**Titan to framework. Prawdopodobnie go potrzebujesz.**

**Omnitron to platforma. Prawdopodobnie jej nie potrzebujesz — dopóki nie zacznie być potrzebna.**

| Masz… | Użyj |
| ----- | ---- |
| Jedną aplikację Titan | Samego frameworka Titan + swojego menedżera procesów |
| 2–5 aplikacji Titan w jednym repozytorium | Titan + (PM2 lub Docker Compose lub Omnitron) |
| Wiele środowisk / wiele węzłów | Omnitron |
| Potrzebę UI operacyjnego + CLI + MCP dla agentów | Omnitron |
| Edge / serverless | Samego frameworka Titan (Omnitron nie pasuje) |
| Największą możliwą skalę | Titan + Kubernetes (Omnitron opcjonalnie wewnątrz k8s) |

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — jak komponuje się Titan
- [Zasady](./principles.md) — reguły stojące za obiema warstwami
- [Porównanie](../comparison.md) — jak cały stos wypada na tle alternatyw
- [Przegląd Omnitron](../omnitron/overview.md) — jeśli zdecydowałeś, że chcesz używać platformy Omnitron
- [Wdrażanie](../deployment) — jak dostarczać aplikację w obu wariantach
