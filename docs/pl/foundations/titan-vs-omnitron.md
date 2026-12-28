---
sidebar_position: 4
id: "pl/foundations/titan-vs-omnitron"
slug: "/pl/docs/foundations/titan-vs-omnitron"
title: "Titan a Omnitron"
description: "Titan działa samodzielnie. Omnitron to opcjonalna platforma wyższego poziomu zbudowana na jego bazie."
locale: "pl"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "a3a58e575a3462c3"
---

# Titan a Omnitron {#titan-vs-omnitron}

To **dwie odrębne warstwy**. Większość projektów korzysta z **samego frameworka Titan** — to kompletny framework backendowy. **Omnitron jest opcjonalny** — to platforma wyższego poziomu, która nadzoruje, wdraża i obsługuje wiele aplikacji Titan naraz.

Ta strona precyzyjnie wyznacza granicę między nimi, abyś wiedział, co zainstalować, a co pominąć.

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

**Titan = środowisko uruchomieniowe.** Zbuduj backend, wystaw RPC, uruchom go.

**Omnitron = warstwa operatorska.** Nadzoruj wiele backendów, udostępnij interfejs operatora UI / CLI / dla agentów.

## Sam Titan (bez platformy Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` to **samodzielny framework backendowy**.
Możesz zbudować kompletną usługę produkcyjną, używając samego frameworka Titan + potrzebnych modułów. Bez demona, bez dodatkowego środowiska uruchomieniowego, bez narzutu operatorskiego — po prostu proces Node.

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
process.on('SIGTERM', () => app.stop());
```

Uruchom za pomocą:

```bash
node dist/main.js
```

Dostajesz **wszystko**:

| Funkcja | Skąd pochodzi |
| ------- | ------------- |
| Wstrzykiwanie zależności (DI) przez dekoratory | rdzeń Titan |
| **Serwerowe Netron RPC** ze wszystkimi 4 transportami (HTTP/WS/TCP/Unix) | rdzeń Titan (eksporty podścieżek: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Serwerowe middleware uwierzytelniania (JWT, kontekst RLS, ograniczanie żądań) | rdzeń Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Serwerowy routing wielobackendowy | rdzeń Titan (`titan/netron/multi-backend`) |
| System modułów | rdzeń Titan |
| Haki cyklu życia (`onInit` / `onStart` / `onStop` / `onDestroy`) | rdzeń Titan |
| Łagodne zamykanie (graceful shutdown) | rdzeń Titan |
| Walidacja | rdzeń Titan + zod |
| Typowane błędy przesyłane przez sieć | rdzeń Titan |
| Logowanie strukturalne | `LoggerModule` (wbudowany) |
| Konfiguracja walidowana schematem | `ConfigModule` (wbudowany) |
| Uwierzytelnianie JWT + JWKS | `titan-auth` |
| Baza danych + RLS + migracje | `titan-database` |
| Wielopoziomowa pamięć podręczna | `titan-cache` |
| Cron / interwały / limity czasu | `titan-scheduler` |
| Sondy kondycji dla k8s | `titan-health` |
| Rozproszone blokady | `titan-lock` |
| Ograniczanie przepustowości (rate limiting) | `titan-ratelimit` |
| Pule workerów / zarządzanie procesami | `titan-pm` |
| Rejestr metryk, historia i opcjonalny eksport tekstowy | `titan-metrics` |
| Kanały powiadomień i kontrakty rozszerzeń | `titan-notifications` |
| Wykrywanie usług (service discovery) | `titan-discovery` |
| Wewnątrzprocesowa szyna zdarzeń | `titan-events` |
| Uwierzytelnianie w przeglądarce między kartami | `netron-browser` + `AuthenticationClient` |
| Haki React dla RPC | `netron-react` |
| System projektowy UI | `prism` |

**To kompletny stos.** Uruchamiaj go pod dowolnym nadzorcą procesów: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan to po prostu proces Node.

## Co dodaje Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` to **opcjonalna platforma wyższego poziomu**, która **wewnętrznie używa frameworka Titan** (sama jest aplikacją Titan) i **nadzoruje inne aplikacje Titan**.

Dodaje **ponad to**, co Titan już Ci daje:

| Możliwość | Co robi |
| --------- | ------- |
| **Nadzór** | W trybie rezydentnym proces owner obsługuje aplikacje, a proces guardian nadzoruje backend. [Granice ról](../omnitron/architecture.md#component-map) |
| **Cykl życia wielu aplikacji** | `omnitron up` uruchamia flotę aplikacji Titan z deklaratywną kolejnością (`dependsOn`) |
| **Ponad 75 podkomend CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` dla dowolnej aplikacji |
| **Konsola webowa (Omnitron Console)** | Interfejs React + Vite + Prism: pulpity, logi, metryki, ślady, widok floty, MCP — pod adresem `http://localhost:9800` |
| **Ponad 20 operatorskich usług RPC** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Deklaratywna infrastruktura** | `omnitronConfig` dla każdej aplikacji deklaruje Postgres/Redis/S3/własne demony; uzgadniacz (reconciler) przygotowuje zasoby przez Docker (dev) lub haki bare-metal (prod) |
| **Model projekt + stos** | Wiele projektów × wiele środowisk (dev/staging/prod) nadzorowanych obok siebie |
| **Tryb klastra** | Wiele węzłów z uproszczonym wyborem lidera Raft + replikacją stanu |
| **Flota** | Inwentarz zdalnych demonów + operacje międzywęzłowe |
| **Hot reload w trybie dev** | Obserwator plików przebudowuje i restartuje aplikacje po zapisie |
| **Agregacja logów per aplikacja** | Rotacja, retencja, zapytania strukturalne — `omnitron logs api -f -g error -l warn` |
| **Trwały stan** | Wybrane wydanie i zatrzymania administracyjne przetrwają restart demona. [Zarządzanie stosami](../omnitron/cli.md#stack-management) |
| **Szyfrowany magazyn sekretów** | `omnitron secret set/get/list/delete` z szyfrowaniem w spoczynku |
| **Usługa kopii zapasowych** | `omnitron backup create/restore` dla zarządzanych baz danych |
| **Przepływy wdrożeń** | [Podgląd i weryfikacja wydania](../deployment/index.md#preview-the-change) dla zarejestrowanego stosu |
| **Potoki CI/CD** | Natywne definiowanie i wykonywanie potoków |
| **Integracja z Kubernetes** | `omnitron k8s pods/deploy scale` z poziomu tego samego CLI |
| **Inwentarz węzłów + monitor kondycji** | Kontrole kondycji przez SSH, 90-dniowe paski dostępności |
| **Serwer MCP dla agentów AI** | `omnitron kb mcp` udostępnia agentom 62 typowane narzędzia (51 narzędzi demona + 11 narzędzi bazy wiedzy) |
| **Baza wiedzy** | Hybrydowe wyszukiwanie pełnotekstowe i semantyczne w bazie kodu |
| **Brama API** | Opcjonalna brama OpenResty z trybem konserwacji w Lua |
| **Ukryte usługi Tor** | Opcjonalne wystawianie interfejsów operatorskich pod adresem `.onion` |

To nie jest „Titan z dodatkami” — to osobna platforma, która po prostu *wykorzystuje* framework Titan jako swoje podłoże uruchomieniowe.

## Kiedy potrzebujesz platformy Omnitron {#when-you-need-omnitron}

Sięgnij po Omnitron, gdy spełniony jest **którykolwiek** z poniższych warunków:

- **≥ 2 aplikacje Titan** do wspólnego uruchamiania, zatrzymywania i inspekcji.
- **Wiele środowisk** — stosy dev / staging / prod na tym samym hoście bez orkiestracji kontenerów.
- **Flota wielowęzłowa** — koordynacja aplikacji między maszynami z jednego interfejsu operatora.
- **Konsola webowa** — potrzebujesz interfejsu graficznego dla operacji, a nie tylko CLI.
- **Deklaratywna infrastruktura** — `omnitronConfig: { database: true, redis: true, s3: true }` i nie musisz już przejmować się konfiguracją środowiska.
- **Integracja z agentami AI** — `omnitron kb mcp` pozwalające agentom sterować platformą.
- **RBAC na poziomie operatora** — trzy role (viewer / operator / admin) ponad uwierzytelnianiem użytkowników aplikacji.

## Kiedy go nie potrzebujesz {#when-you-dont}

Omnitron to **przerost formy nad treścią**, gdy:

- **Pojedyncza aplikacja Titan** działająca na jednej maszynie — `node dist/main.js` w zupełności wystarczy.
- **Masz już konteneryzację** — jeśli Twoim nadzorcą jest Docker Compose / Kubernetes / Fly, nadzór platformy Omnitron się z nim pokrywa. Uruchamiaj aplikacje Titan bezpośrednio w kontenerach.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Demon Omnitron zakłada Node + gniazda Unix; nie pasuje do tych środowisk uruchomieniowych.
- **Mikrousługa o jednym przeznaczeniu** — jeden zespół, jedna usługa, jedno wdrożenie. Narzut platformy się nie zwraca.
- **Mniejsze projekty (≤ 2 aplikacje, jeden zespół)** — Titan + preferowany menedżer procesów będą prostsze.

## Ścieżki migracji {#migration-paths}

### Zacznij od samego frameworka Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Dodaj Omnitron później {#add-omnitron-later}

Ta sama aplikacja Titan **działa bez zmian** pod nadzorem platformy Omnitron. Wystarczy dodać konfigurację ekosystemu:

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

Kod źródłowy aplikacji Titan — `@Service`, `@Module`, `@Public`, logika biznesowa, moduły — **nie ulega zmianie**. Działają te same punkty końcowe Netron; klienci działają dalej bez żadnych modyfikacji.

### Zrezygnuj z platformy Omnitron później {#drop-omnitron-later}

Równie łatwo można zawrócić: zastąp `omnitron up` poleceniem `node dist/main.js` (używając pierwotnego startu w stylu `main.ts`) albo własnym orkiestratorem kontenerów. Titan działa dalej.

## Porównanie kosztów {#cost-comparison}

| Aspekt | Sam Titan | Titan + Omnitron |
| ------ | --------- | ---------------- |
| Rozmiar w pamięci w czasie działania | ~5–15 MB pamięci rezydentnej na aplikację | + demon ~50 MB |
| Czas uruchomienia | Sekundy (zależnie od modułów) | + demon ~1–2 s |
| Krzywa uczenia operatora | Lektura dokumentacji Titan | Lektura dokumentacji Titan + CLI Omnitron |
| Warstwa operacyjna | Menedżer procesów + hosting DB/Redis | Demon + interfejs operatorski UI |
| Hot-reload w trybie dev | `tsx watch` / `nodemon` | Wbudowany w `omnitron up` |
| Agregacja logów | stdout → narzędzie do wysyłki logów | Wbudowany bufor pierścieniowy + rotacja |
| Nadzór nad wieloma aplikacjami | Własny orkiestrator kontenerów | Wbudowany |
| Zarządzanie konfiguracją | `omnitron.config.ts` nie jest potrzebne | `omnitron.config.ts` deklaruje ekosystem |

## Co obejmuje dokumentacja dla każdej warstwy {#what-the-docs-cover-for-each}

| Sekcja | Warstwa |
| ------ | ------- |
| [Przegląd Titan](../titan/overview.md) | Rdzeń Titan |
| [Moduły Titan](../titan/modules) | Oficjalne pakiety modułów — wszystkich można używać bez platformy Omnitron |
| [Frontend / Netron](../frontend/netron) | Warstwa przeglądarki; działa niezależnie od tego, czy backend to sam Titan, czy pod nadzorem Omnitron |
| [Przegląd Omnitron](../omnitron/overview.md) | Specyficzne dla Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | Ponad 75 poleceń — istotne tylko wtedy, gdy używasz Omnitron |
| [Przewodniki wdrożeniowe](../deployment) | Obie warstwy — ścieżki instalacji dla samego frameworka Titan i pod nadzorem Omnitron |
| [Samouczek](../tutorial) | Budowanie z użyciem Titan; ostatni krok dodaje Docker (bez Omnitron) |

## Rzeczywiste liczby {#real-numbers}

Mały projekt (jedna aplikacja Titan, pojedyncza baza Postgres, dwie trasy HTTP):

| Konfiguracja | RAM | Czas uruchomienia | Linie konfiguracji |
| ------------ | --- | ----------------- | ------------------ |
| Sam Titan, `node dist/main.js` | ~80 MB | 1.5 s | ~15 linii (`main.ts`) |
| Titan + demon Omnitron | ~130 MB (80 + 50 demon) | 2.5 s | + 20 linii (`omnitron.config.ts` + `bootstrap.ts`) |

Dla 1 aplikacji: proporcja jest niekorzystna. Dla 5 aplikacji: ten sam demon, ~150 MB łącznie w porównaniu do 5 × 80 = 400 MB, gdyby nadzór nad każdą aplikacją był powielony.

## W skrócie (TL;DR) {#tldr}

**Titan to framework. Prawdopodobnie go potrzebujesz.**

**Omnitron to platforma. Prawdopodobnie jej nie potrzebujesz — dopóki nie nadejdzie ten moment.**

| Masz… | Użyj |
| ----- | ---- |
| Jedną aplikację Titan | Samego Titan + własny menedżer procesów |
| 2–5 aplikacji Titan w jednym repozytorium | Titan + (PM2 lub Docker Compose lub Omnitron) |
| Wiele środowisk / wiele węzłów | Omnitron |
| Potrzebujesz interfejsu operatorskiego UI + CLI + MCP dla agentów | Omnitron |
| Edge / serverless | Samego Titan (Omnitron tu nie pasuje) |
| Największa możliwa skala | Titan + Kubernetes (Omnitron opcjonalnie wewnątrz k8s) |

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — jak komponuje się Titan
- [Zasady](./principles.md) — reguły stojące za obiema warstwami
- [Porównanie](../comparison.md) — jak cały stos wypada na tle alternatyw
- [Przegląd Omnitron](../omnitron/overview.md) — jeśli zdecydowałeś, że chcesz używać platformy Omnitron
- [Wdrażanie](../deployment) — jak dostarczać aplikacje w obu wariantach
