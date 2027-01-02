---
sidebar_position: 4
id: "pl/foundations/titan-vs-omnitron"
slug: "/pl/docs/foundations/titan-vs-omnitron"
title: "Titan a Omnitron"
description: "Titan działa samodzielnie. Omnitron to opcjonalna platforma wyższego poziomu zbudowana na jego bazie."
locale: "pl"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan a Omnitron {#titan-vs-omnitron}

Są to **dwie odrębne warstwy**. Większość projektów korzysta **z samego
Titana** — to kompletny framework backendowy. **Omnitron jest
opcjonalny** — to platforma wyższego poziomu, która nadzoruje, wdraża
i obsługuje wiele aplikacji Titan jednocześnie.

Ta strona wyznacza dokładną granicę, dzięki czemu wiadomo, co zainstalować,
a co pominąć.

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

**Titan = środowisko uruchomieniowe (runtime).** Budujesz backend, udostępniasz RPC, uruchamiasz go.

**Omnitron = warstwa operacyjna.** Nadzorujesz wiele backendów, zyskujesz interfejs operatora UI / CLI / warstwę agentów.

## Sam Titan (bez Omnitrona) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` to **samodzielny framework backendowy**.
Możesz zbudować kompletną usługę produkcyjną przy użyciu samego Titana oraz
potrzebnych modułów. Bez demona, bez dodatkowego środowiska uruchomieniowego, bez narzutu
operacyjnego — po prostu zwykły proces Node.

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
| DI oparte na dekoratorach | rdzeń Titana |
| **Serwerowe Netron RPC** ze wszystkimi 4 transportami (HTTP/WS/TCP/Unix) | rdzeń Titana (eksporty podścieżek: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Serwerowe middleware uwierzytelniania (JWT, kontekst RLS, rate-limit) | rdzeń Titana (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Serwerowy routing do wielu backendów | rdzeń Titana (`titan/netron/multi-backend`) |
| System modułów | rdzeń Titana |
| Hooki cyklu życia (`onInit` / `onStart` / `onStop` / `onDestroy`) | rdzeń Titana |
| Kontrolowane zamykanie (graceful shutdown) | rdzeń Titana |
| Walidacja | rdzeń Titana + zod |
| Typowane błędy przesyłane przez sieć | rdzeń Titana |
| Logowanie strukturalne | `LoggerModule` (wbudowany) |
| Konfiguracja walidowana schematem | `ConfigModule` (wbudowany) |
| Uwierzytelnianie JWT + JWKS | `titan-auth` |
| Baza danych + RLS + migracje | `titan-database` |
| Wielopoziomowa pamięć podręczna (cache) | `titan-cache` |
| Zadania cron / interwały / timeouty | `titan-scheduler` |
| Sondy kondycji (health probes) dla k8s | `titan-health` |
| Rozproszone blokady (distributed locks) | `titan-lock` |
| Ograniczanie przepustowości (rate limiting) | `titan-ratelimit` |
| Pule workerów / zarządzanie procesami | `titan-pm` |
| Rejestr metryk, historia i opcjonalny eksport tekstowy | `titan-metrics` |
| Kanały powiadomień i kontrakty rozszerzeń | `titan-notifications` |
| Wykrywanie usług (service discovery) | `titan-discovery` |
| Wewnątrzprocesowa szyna zdarzeń (event bus) | `titan-events` |
| Zarządzany klient Redis | `titan-redis` |
| Lokalny i S3 magazyn obiektów | `titan-storage` |
| Wysyłka SMTP i SQL outbox | `titan-mailer` |
| Usługi dokumentacji i adapter MCP | `titan-lumen` |
| Przekaźnik telemetrii oparty na WAL | `titan-telemetry-relay` |
| Uwierzytelnianie w przeglądarce między kartami | `netron-browser` + `AuthenticationClient` |
| Hooki React dla RPC | `netron-react` |
| System projektowania UI | `prism` |

**To kompletny stos.** Uruchamiaj go pod dowolnym nadzorcą
procesów: PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render — Titan to po prostu proces Node.

## Co dodaje Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` to **opcjonalna platforma wyższego
poziomu**, która **wewnętrznie używa Titana** (sama jest aplikacją
Titan) i **nadzoruje inne aplikacje Titan**.

Dodaje, **oprócz** tego, co już zapewnia Titan:

| Możliwość | Co robi |
| --------- | ------- |
| **Nadzór (supervision)** | W trybie rezydentnym właściciel (owner) zarządza aplikacjami, a strażnik (guardian) nadzoruje backend. [Granice ról](../omnitron/architecture.md#component-map) |
| **Cykl życia wielu aplikacji** | `omnitron up` uruchamia flotę aplikacji Titan z deklaratywną kolejnością (`dependsOn`) |
| **75+ podkomend CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` dla dowolnej aplikacji |
| **Konsola webowa (Omnitron Console)** | Interfejs React + Vite + Prism: dashboardy, logi, metryki, ślady (traces), widok floty, Agent Studio, przepływy, wdrożenia, kopie zapasowe — pod adresem `http://localhost:9800` |
| **20+ usług RPC zarządzania** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Deklaratywna infrastruktura** | `omnitronConfig` na aplikację deklaruje Postgres/Redis/S3/własne demony; uzgadniacz (reconciler) uruchamia je przez Docker (dev) lub hooki bare-metal (prod) |
| **Model Projekt + Stos (Project + Stack)** | Wiele projektów × wiele środowisk (dev/staging/prod) nadzorowanych równolegle |
| **Tryb klastra** | Praca wielowęzłowa z wyborem lidera opartym na dzierżawach PostgreSQL (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + replikacją stanu |
| **Flota (Fleet)** | Inwentarz zdalnych demonów + operacje międzywęzłowe |
| **Hot reload w trybie dev** | Obserwator plików przebudowuje i restartuje aplikacje po zapisie |
| **Agregacja logów na aplikację** | Rotacja, retencja, zapytania strukturalne — `omnitron logs api -f -g error -l warn` |
| **Trwały stan** | Wybrane wydanie oraz zatrzymania administracyjne przetrwają restart demona. [Zarządzanie stosem](../omnitron/cli.md#stack-management) |
| **Szyfrowany magazyn sekretów** | `omnitron secret set/get/list/delete` z szyfrowaniem danych w spoczynku |
| **Usługa kopii zapasowych** | `omnitron backup create/restore` dla zarządzanych baz danych |
| **Przepływy wdrożeniowe** | [Podgląd i weryfikacja wydania](../deployment/index.md#preview-the-change) dla zarejestrowanego stosu |
| **Potoki CI/CD** | Natywne definiowanie i wykonywanie potoków |
| **Integracja z Kubernetes** | `omnitron k8s pods/deploy scale` z tego samego CLI |
| **Inwentarz węzłów + monitor kondycji** | Kontrole kondycji oparte na SSH, 90-dniowe paski dostępności (uptime) |
| **Serwer MCP dla agentów AI** | `omnitron kb mcp` udostępnia agentom 62 typowane narzędzia (51 narzędzi demona + 11 narzędzi KB) |
| **Baza wiedzy (Knowledge base)** | Hybrydowe wyszukiwanie pełnotekstowe i semantyczne w bazie kodu |
| **Brama API (API gateway)** | Opcjonalna brama OpenResty z trybem konserwacji w Lua |
| **Usługi ukryte Tor** | Opcjonalne wystawienie interfejsów operatora jako `.onion` |

To nie jest „Titan z dodatkami” — to osobna platforma, która
akurat *wykorzystuje* Titana jako swoje podłoże uruchomieniowe.

## Kiedy potrzebujesz Omnitrona {#when-you-need-omnitron}

Sięgnij po Omnitrona, gdy zachodzi **którykolwiek** z poniższych warunków:

- **≥ 2 aplikacje Titan** do wspólnego uruchamiania, zatrzymywania i inspekcji.
- **Wiele środowisk** — stosy dev / staging / prod na tym
  samym hoście bez orkiestracji kontenerów.
- **Flota wielowęzłowa** — koordynacja aplikacji między maszynami z
  jednej płaszczyzny operatorskiej.
- **Konsola webowa** — potrzebujesz UI do operacji, a nie tylko CLI.
- **Deklaratywna infrastruktura** — `omnitronConfig: { database: true,
  redis: true, s3: true }` i nie martwisz się o provisioning.
- **Integracja z agentami AI** — `omnitron kb mcp`, aby agenci mogli
  sterować platformą.
- **RBAC na poziomie operatora** — trzy role (viewer / operator /
  admin) ponad uwierzytelnianiem użytkowników w Twojej aplikacji.

## Kiedy go nie potrzebujesz {#when-you-dont}

Omnitron jest **przerostem formy nad treścią**, gdy masz:

- **Pojedynczą aplikację Titan** działającą na jednej maszynie — `node dist/main.js`
  w zupełności wystarczy.
- **Gotową konteneryzację** — jeśli Docker Compose / Kubernetes /
  Fly pełni rolę nadzorcy, nadzór Omnitrona dubluje tę funkcję. Uruchamiaj
  aplikacje Titan bezpośrednio w kontenerach.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Demon Omnitrona zakłada obecność Node i gniazd Unix;
  nie pasuje do tych środowisk.
- **Mikrousługę jednofunkcyjną** — jeden zespół, jedna usługa, jedno
  wdrożenie. Narzut platformy się nie zwróci.
- **Mniejsze projekty (≤ 2 aplikacje, jeden zespół)** — Titan + Twój
  ulubiony menedżer procesów są prostsze.

## Ścieżki migracji {#migration-paths}

### Zacznij od samego Titana {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Dodaj Omnitrona później {#add-omnitron-later}

Ta sama aplikacja Titan **działa bez zmian** pod Omnitronem. Wystarczy
dodać konfigurację ekosystemu:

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

Kod źródłowy aplikacji Titan — `@Service`, `@Module`, `@Public`,
logika biznesowa, moduły — **nie ulega zmianie**. Te same endpointy
Netron działają bez zakłóceń; klienci pracują dalej bez modyfikacji.

### Zrezygnuj z Omnitrona później {#drop-omnitron-later}

W drugą stronę jest równie łatwo: zastąp `omnitron up` przez `node
dist/main.js` (używając oryginalnego rozruchu w stylu `main.ts`) lub przez
swój orkiestrator kontenerów. Titan działa dalej.

## Porównanie kosztów {#cost-comparison}

| Aspekt | Sam Titan | Titan + Omnitron |
| ------ | --------- | ---------------- |
| Rozmiar w pamięci podczas pracy | ~5–15 MB rezydentnie na aplikację | + demon ~50 MB |
| Czas startu | Sekundy (zależy od modułów) | + demon ~1–2 s |
| Krzywa uczenia się operatora | Dokumentacja Titana | Dokumentacja Titana + CLI Omnitrona |
| Warstwa operacyjna | Menedżer procesów + hosting DB/Redis | Demon + UI operacyjne |
| Hot-reload w dev | `tsx watch` / `nodemon` | Wbudowany w `omnitron up` |
| Agregacja logów | stdout → narzędzie zbierające logi | Wbudowany bufor cykliczny + rotacja |
| Nadzór nad wieloma aplikacjami | Twój orkiestrator kontenerów | Wbudowany |
| Zarządzanie konfiguracją | `omnitron.config.ts` nie jest potrzebny | `omnitron.config.ts` deklaruje ekosystem |

## Co obejmuje dokumentacja dla każdej warstwy {#what-the-docs-cover-for-each}

| Sekcja | Warstwa |
| ------ | ------- |
| [Przegląd Titana](../titan/overview.md) | Rdzeń Titana |
| [Moduły Titana](../titan/modules) | Oficjalne pakiety modułów — wszystkie do użycia bez Omnitrona |
| [Frontend / Netron](../frontend/netron) | Po stronie przeglądarki; działa niezależnie od tego, czy backend to sam Titan, czy nadzorowany przez Omnitrona |
| [Przegląd Omnitrona](../omnitron/overview.md) | Specyficzne dla Omnitrona |
| [CLI Omnitrona](../omnitron/cli.md) | 75+ komend — istotne tylko, gdy używasz Omnitrona |
| [Przewodniki wdrożeniowe](../deployment) | Obie warstwy — ścieżki instalacji dla samego Titana oraz nadzorowanego przez Omnitrona |
| [Samouczek](../tutorial) | Buduje aplikację w Titanie; ostatni krok wdraża za pomocą Docker Compose i używa `@omnitron-dev/omnitron/migration` do samodzielnych migracji (bez demona Omnitrona) |

## Konkretne liczby {#real-numbers}

Przykładowy punkt odniesienia dla małego projektu (jedna aplikacja Titan, pojedynczy Postgres, dwie
trasy HTTP — przed doborem zasobów zmierz własne obciążenie i sprzęt):

| Konfiguracja | Orientacyjny RAM | Orientacyjny czas startu | Linie konfiguracji |
| ------------ | ---------------- | ------------------------ | ------------------ |
| Sam Titan, `node dist/main.js` | ~80 MB | ~1,5 s | ~15 linii (`main.ts`) |
| Titan + demon Omnitrona | ~130 MB (aplikacja + demon) | ~2,5 s | + 20 linii (`omnitron.config.ts` + `bootstrap.ts`) |

W przypadku pojedynczej aplikacji narzut demona jest zauważalny; przy wielu aplikacjach na
jednym hoście jeden demon nadzoruje wszystkie aplikacje razem, zamiast powielać
nadzór dla każdej usługi z osobna.

## Podsumowanie (TL;DR) {#tldr}

**Titan to framework. Prawdopodobnie go potrzebujesz.**

**Omnitron to platforma. Prawdopodobnie jej nie potrzebujesz — dopóki nie zaczniesz.**

| Gdy masz… | Użyj |
| --------- | ---- |
| Jedną aplikację Titan | Samego Titana + swojego menedżera procesów |
| 2–5 aplikacji Titan w jednym repozytorium | Titana + (PM2 lub Docker Compose lub Omnitrona) |
| Wiele środowisk / wiele węzłów | Omnitrona |
| Potrzebę UI operacyjnego + CLI + MCP dla agentów | Omnitrona |
| Edge / serverless | Samego Titana (Omnitron nie pasuje) |
| Możliwie największą skalę | Titana + Kubernetes (Omnitron opcjonalny wewnątrz k8s) |

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — jak zbudowany jest Titan
- [Zasady](./principles.md) — reguły stojące za obiema warstwami
- [Porównanie](../comparison.md) — jak cały stos wypada na tle alternatyw
- [Przegląd Omnitrona](../omnitron/overview.md) — jeśli zdecydowałeś, że chcesz użyć Omnitrona
- [Wdrożenie](../deployment) — jak dostarczać aplikacje w obu wariantach
