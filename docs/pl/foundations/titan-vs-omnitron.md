---
sidebar_position: 4
id: "pl/foundations/titan-vs-omnitron"
slug: "/pl/docs/foundations/titan-vs-omnitron"
title: "Titan a Omnitron"
description: "Titan działa samodzielnie. Omnitron to opcjonalna platforma wyższego poziomu zbudowana na jego bazie."
locale: "pl"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan a Omnitron {#titan-vs-omnitron}

To **dwie odrębne warstwy**. Większość projektów korzysta z **samego Titana** — to kompletny framework backendowy. **Omnitron jest opcjonalny** — to platforma wyższego poziomu, która nadzoruje, wdraża i obsługuje wiele aplikacji Titan razem.

Ta strona wyznacza dokładną granicę, abyś wiedział, co zainstalować, a co pominąć.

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

**Titan = środowisko uruchomieniowe.** Zbuduj backend, udostępnij RPC, uruchom go.

**Omnitron = operator.** Nadzoruj wiele backendów, zapewnij interfejs operatora (UI / CLI / powierzchnię dla agentów).

## Sam Titan (bez Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` to **samodzielny framework backendowy**. Możesz zbudować kompletną usługę produkcyjną przy użyciu samego Titana i potrzebnych modułów. Bez demona, bez dodatkowego środowiska uruchomieniowego, bez narzutu operatorskiego — po prostu proces Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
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

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Uruchom za pomocą:

```bash
node dist/main.js
```

Otrzymujesz **wszystko**:

| Funkcja | Skąd pochodzi |
| ------- | ------------- |
| Wstrzykiwanie zależności (DI) oparte na dekoratorach | rdzeń Titan |
| **Serwerowy RPC Netron** ze wszystkimi 4 transportami (HTTP/WS/TCP/Unix) | rdzeń Titan (eksporty podścieżek: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Serwerowe middleware uwierzytelniania (JWT, kontekst RLS, ograniczanie żądań) | rdzeń Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Serwerowy routing wielobackendowy | rdzeń Titan (`titan/netron/multi-backend`) |
| System modułów | rdzeń Titan |
| Hooki cyklu życia (`onInit` / `onStart` / `onStop` / `onDestroy`) | rdzeń Titan |
| Bezpieczne zamykanie (graceful shutdown) | rdzeń Titan |
| Walidacja | rdzeń Titan + zod |
| Typowane błędy przesyłane przez sieć | rdzeń Titan |
| Logowanie strukturalne | `LoggerModule` (wbudowany) |
| Konfiguracja walidowana schematem | `ConfigModule` (wbudowany) |
| Uwierzytelnianie JWT + JWKS | `titan-auth` |
| Baza danych + RLS + migracje | `titan-database` |
| Wielowarstwowy cache | `titan-cache` |
| Cron / interwały / timeouty | `titan-scheduler` |
| Sondy kondycji (health probes) dla k8s | `titan-health` |
| Rozproszone blokady | `titan-lock` |
| Ograniczanie szybkości żądań (rate limiting) | `titan-ratelimit` |
| Pule workerów / zarządzanie procesami | `titan-pm` |
| Rejestr metryk, historia i opcjonalny eksport tekstowy | `titan-metrics` |
| Kanały powiadomień i kontrakty rozszerzeń | `titan-notifications` |
| Wykrywanie usług (service discovery) | `titan-discovery` |
| Wewnątrzprocesowa szyna zdarzeń | `titan-events` |
| Zarządzany klient Redis | `titan-redis` |
| Lokalny i S3 magazyn obiektów | `titan-storage` |
| Mailer SMTP i SQL outbox | `titan-mailer` |
| Usługi dokumentacji i adapter MCP | `titan-lumen` |
| Przekaźnik telemetrii oparty na WAL | `titan-telemetry-relay` |
| Uwierzytelnianie w przeglądarce między kartami | `netron-browser` + `AuthenticationClient` |
| Hooki React dla RPC | `netron-react` |
| System projektowania UI | `prism` |

**To kompletny stos.** Uruchom go pod dowolnym nadzorcą procesów: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan to po prostu proces Node.

## Co dodaje Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` to **opcjonalna platforma wyższego poziomu**, która **wewnętrznie używa Titana** (sama jest aplikacją Titan) i **nadzoruje inne aplikacje Titan**.

Dodaje **ponad to**, co już daje Ci Titan:

| Możliwość | Co robi |
| --------- | ------- |
| **Nadzór** | W trybie rezydentnym właściciel (owner) zarządza aplikacjami, a strażnik (guardian) nadzoruje backend. [Granice ról](../omnitron/architecture.md#component-map) |
| **Cykl życia wielu aplikacji** | `omnitron up` uruchamia flotę aplikacji Titan z deklaratywną kolejnością (`dependsOn`) |
| **Ponad 75 podkomend CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` dla dowolnej aplikacji |
| **Konsola webowa (Omnitron Console)** | UI w React + Vite + Prism: dashboardy, logi, metryki, ślady (traces), widok floty, MCP — pod adresem `http://localhost:9800` |
| **Ponad 20 usług zarządzających RPC** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Deklaratywna infrastruktura** | `omnitronConfig` na poziomie aplikacji deklaruje Postgres/Redis/S3/własne demony; reconciler udostępnia je przez Docker (dev) lub hooki bare-metal (prod) |
| **Model Projekt + Stos** | Wiele projektów × wiele środowisk (dev/staging/prod) nadzorowanych obok siebie |
| **Tryb klastra** | Wiele węzłów z wyborem lidera opartym na dzierżawach PostgreSQL (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + replikacją stanu |
| **Flota** | Inwentarz zdalnych demonów + operacje międzywęzłowe |
| **Hot reload w trybie dev** | Obserwator plików przebudowuje + restartuje aplikacje po zapisie |
| **Agregacja logów per aplikacja** | Rotacja, retencja, zapytania strukturalne — `omnitron logs api -f -g error -l warn` |
| **Trwały stan** | Wybrane wydanie i zatrzymania administracyjne przetrwają restart demona. [Zarządzanie stosem](../omnitron/cli.md#stack-management) |
| **Szyfrowany magazyn sekretów** | `omnitron secret set/get/list/delete` z szyfrowaniem danych w spoczynku (at-rest) |
| **Usługa kopii zapasowych** | `omnitron backup create/restore` dla zarządzanych baz danych |
| **Przepływy pracy wdrożeń** | [Podgląd i weryfikacja wydania](../deployment/index.md#preview-the-change) dla zarejestrowanego stosu |
| **Potoki CI/CD** | Pełnoprawne definiowanie + wykonywanie potoków |
| **Integracja z Kubernetes** | `omnitron k8s pods/deploy scale` z tego samego CLI |
| **Inwentarz węzłów + monitor kondycji** | Kontrole kondycji oparte na SSH, 90-dniowe paski dostępności (uptime) |
| **Serwer MCP dla agentów AI** | `omnitron kb mcp` udostępnia agentom 60 typowanych narzędzi (49 narzędzi demona + 11 narzędzi bazy wiedzy KB) |
| **Baza wiedzy** | Hybrydowe wyszukiwanie pełnotekstowe + semantyczne w bazie kodu |
| **Brama API** | Opcjonalna brama OpenResty z trybem konserwacji w Lua |
| **Ukryte usługi Tor** | Opcjonalne wystawienie powierzchni operatorskich pod adresem `.onion` |

To nie jest „Titan z dodatkami” — to osobna platforma, która po prostu *wykorzystuje* Titana jako swoją warstwę uruchomieniową.

## Kiedy potrzebujesz Omnitron {#when-you-need-omnitron}

Sięgnij po Omnitron, gdy spełniony jest **którykolwiek** z poniższych warunków:

- **≥ 2 aplikacje Titan** do wspólnego uruchamiania, zatrzymywania i inspekcji.
- **Wiele środowisk** — stosy dev / staging / prod na tym samym hoście bez orkiestracji kontenerów.
- **Flota wielowęzłowa** — koordynacja aplikacji na wielu maszynach z jednego panelu operatora.
- **Konsola webowa** — potrzebujesz UI do operacji, a nie tylko CLI.
- **Deklaratywna infrastruktura** — `omnitronConfig: { database: true, redis: true, s3: true }` i zapominasz o ręcznym udostępnianiu zasobów.
- **Integracja z agentami AI** — `omnitron kb mcp`, aby agenci mogli sterować platformą.
- **RBAC na poziomie operatora** — trzy role (viewer / operator / admin) ponad uwierzytelnianiem użytkowników w samej aplikacji.

## Kiedy nie potrzebujesz {#when-you-dont}

Omnitron to **przesada** w przypadku:

- **Pojedynczej aplikacji Titan** działającej na jednej maszynie — `node dist/main.js` w zupełności wystarczy.
- **Środowiska już skonteneryzowanego** — jeśli rolę nadzorcy pełni Docker Compose / Kubernetes / Fly, nadzór Omnitron się z nimi dubluje. Uruchamiaj aplikacje Titan bezpośrednio w kontenerach.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Demon Omnitron zakłada istnienie Node i gniazd Unix; nie pasuje do tych środowisk uruchomieniowych.
- **Mikrousługi o jednym zastosowaniu** — jeden zespół, jedna usługa, jedno wdrożenie. Narzut platformy się nie zwróci.
- **Mniejszych projektów (≤ 2 aplikacje, jeden zespół)** — Titan + Twój ulubiony menedżer procesów są prostszym wyborem.

## Ścieżki migracji {#migration-paths}

### Zacznij od samego Titana {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Dodaj Omnitron później {#add-omnitron-later}

Ta sama aplikacja Titan **działa bez żadnych zmian** pod nadzorem Omnitron. Wystarczy dodać konfigurację ekosystemu:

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

Kod źródłowy aplikacji Titan — `@Service`, `@Module`, `@Public`, logika biznesowa, moduły — **nie zmienia się**. Te same punkty końcowe Netron działają dalej; klienci działają bez modyfikacji.

### Zrezygnuj z Omnitron później {#drop-omnitron-later}

Równie łatwo w drugą stronę: zastąp `omnitron up` poleceniem `node dist/main.js` (używając oryginalnego uruchamiania w stylu `main.ts`) lub swoim orkiestratorem kontenerów. Titan działa dalej bez przeszkód.

## Porównanie kosztów {#cost-comparison}

| Aspekt | Sam Titan | Titan + Omnitron |
| ------ | --------- | ---------------- |
| Rozmiar pakietu w czasie wykonania | ~5–15 MB pamięci rezydentnej na aplikację | + demon ~50 MB |
| Czas startu | Sekundy (zależy od modułów) | + demon ~1–2 s |
| Krzywa uczenia się operatora | Przeczytaj dokumentację Titan | Przeczytaj dokumentację Titan + Omnitron CLI |
| Powierzchnia operacyjna | Menedżer procesów + hosting DB/Redis | Demon + UI operacyjne |
| Hot-reload w trybie dev | `tsx watch` / `nodemon` | Wbudowane w `omnitron up` |
| Agregacja logów | stdout → narzędzie zbierające logi | Wbudowany bufor kołowy + rotacja |
| Nadzór wielu aplikacji | Twój orkiestrator kontenerów | Wbudowany |
| Zarządzanie konfiguracją | `omnitron.config.ts` nie jest potrzebny | `omnitron.config.ts` deklaruje ekosystem |

## Co obejmuje dokumentacja dla każdej warstwy {#what-the-docs-cover-for-each}

| Sekcja | Warstwa |
| ------ | ------- |
| [Przegląd Titan](../titan/overview.md) | Rdzeń Titan |
| [Moduły Titan](../titan/modules) | Oficjalne pakiety modułów — wszystkie używalne bez Omnitron |
| [Frontend / Netron](../frontend/netron) | Warstwa przeglądarki; działa niezależnie od tego, czy backend działa jako sam Titan, czy pod nadzorem Omnitron |
| [Przegląd Omnitron](../omnitron/overview.md) | Specyficzne dla Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | Ponad 75 poleceń — istotne tylko wtedy, gdy używasz Omnitron |
| [Przewodniki wdrożeniowe](../deployment) | Obie warstwy — ścieżki instalacji dla samego Titana i aplikacji nadzorowanych przez Omnitron |
| [Samouczek](../tutorial) | Buduje aplikację w oparciu o Titan; ostatni krok wdraża ją z Docker Compose i używa `@omnitron-dev/omnitron/migration` do samodzielnych migracji (bez demona Omnitron) |

## Rzeczywiste liczby {#real-numbers}

Orientacyjny punkt odniesienia dla małego projektu (jedna aplikacja Titan, pojedynczy Postgres, dwie trasy HTTP — przed doborem zasobów zmierz własne obciążenie i sprzęt):

| Konfiguracja | Orientacyjny RAM | Orientacyjny czas startu | Linie konfiguracji |
| ------------ | ---------------- | ------------------------ | ------------------ |
| Sam Titan, `node dist/main.js` | ~80 MB | ~1,5 s | ~15 linii (`main.ts`) |
| Titan + demon Omnitron | ~130 MB (aplikacja + demon) | ~2,5 s | + 20 linii (`omnitron.config.ts` + `bootstrap.ts`) |

Dla pojedynczej aplikacji narzut demona jest zauważalny; przy wielu aplikacjach na jednym hoście jeden demon nadzoruje wszystkie aplikacje razem, zamiast duplikować mechanizm nadzoru dla każdej usługi.

## Podsumowanie (TL;DR) {#tldr}

**Titan to framework. Prawdopodobnie go potrzebujesz.**

**Omnitron to platforma. Prawdopodobnie jej nie potrzebujesz — dopóki nie zacznie być potrzebna.**

| Masz… | Użyj |
| ----- | ---- |
| Jedną aplikację Titan | Sam Titan + Twój menedżer procesów |
| 2–5 aplikacji Titan w jednym repozytorium | Titan + (PM2 lub Docker Compose lub Omnitron) |
| Wiele środowisk / wiele węzłów | Omnitron |
| Potrzebę UI operacyjnego + CLI + MCP dla agentów | Omnitron |
| Edge / serverless | Sam Titan (Omnitron nie pasuje) |
| Możliwie największą skalę | Titan + Kubernetes (Omnitron opcjonalny wewnątrz k8s) |

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — jak komponuje się Titan
- [Zasady](./principles.md) — reguły stojące za obiema warstwami
- [Porównanie](../comparison.md) — jak cały stos wypada na tle alternatyw
- [Przegląd Omnitron](../omnitron/overview.md) — jeśli zdecydowałeś, że chcesz używać Omnitron
- [Wdrażanie](../deployment) — jak dostarczać aplikacje w obu wariantach
