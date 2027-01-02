---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywne dostarczanie baz Postgres / Redis / S3 oraz niestandardowych kontenerów."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności Twoich
aplikacji**. Aplikacja deklaruje, czego potrzebuje (bazy danych Postgres,
instancji Redis, niestandardowego demona blockchain — czegokolwiek). Stos
będący właścicielem uruchamia brakujące usługi, rozwiązuje parametry połączenia
i wstrzykuje je przy starcie aplikacji. Alokacja węzła lub stos zarządzany
zewnętrznie korzysta z jawnych ustawień połączenia bez uruchamiania kolejnej
kopii tych usług.

Użyj [obszaru roboczego topologii](./topology.md), aby sprawdzać rozmieszczenie i powiązania.
Naprawa między węzłami, rozmieszczanie uwzględniające zasoby oraz odzyskiwanie danych
realizowane są zgodnie z [projektem płaszczyzny sterowania](./resilient-control-plane.md);
samo uruchomienie kontenera nie zapewnia tych gwarancji.

Zweryfikowano względem `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera odpowiedniego dostawcę dla każdego stosu
- `container-runtime.ts` — dostawca Docker
- `stack-infra-manager.ts` — cykl życia na poziomie stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — współdzielony cykl życia host ingress
- `host-ingress-config.ts` — konfiguracja bramy hosta
- `infrastructure-gate.ts` — bariera gotowości (blokuje start aplikacji, dopóki zależności nie są sprawne)
- `phantom-endpoint-janitor.ts` — czyszczenie martwych rozwiązań endpointów
- `presets/` — wbudowane presety (postgres, redis, minio, openresty, tor)
- `runtime/` — kontrakty środowiska uruchomieniowego dostawców
- `types.ts` — typy publiczne
:::

## Dwie warstwy deklaracji {#two-layers-of-declaration}

| Warstwa | Co deklarujesz | Gdzie |
| ------- | -------------- | ----- |
| **Ekosystem** | Jakie usługi istnieją dla całego projektu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikacja** | Czego potrzebuje ta konkretna aplikacja | `config/default.json` → `omnitron: { ... }` |

Warstwa ekosystemu mówi: „uruchamiamy Postgres na porcie 5432 z tymi bazami
danych”; warstwa aplikacji mówi: „potrzebuję dostępu do bazy `main` z tymi
zmiennymi środowiskowymi”. Resolver łączy obie warstwy w całość.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności odpowiada na pytanie, czego potrzebuje aplikacja. Nie
nadaje jednak każdemu węzłowi uprawnień do uruchamiania tej zależności ani
wykonywania jej migracji. Pole `infrastructureOwnership` stosu deklaruje tę
odpowiedzialność:

| Tryb | Odpowiedzialność |
| ---- | ---------------- |
| `stack` (domyślny) | Stos scala wykryte wymagania z deklaracjami infrastruktury, uruchamia usługi i odpowiada za ich migracje |
| `controller` | Wygenerowana lokalna alokacja węzła uruchamia aplikacje przy użyciu ustawień połączenia dostarczonych przez kontroler; jej pole `managedOrigin` identyfikuje źródłowy projekt/stos |
| `external` | Stos uruchamia aplikacje względem jawnie skonfigurowanych istniejących usług; zewnętrzny operator odpowiada za dostarczanie usług i migracje |

Wygenerowane alokacje zawierają oba pola razem:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego.
Ponowne uruchomienie jego alokacji węzła nie może ponownie interpretować
wymagań aplikacji jako nowych kontenerów `sample/deployed`, podstawiać
domyślnych endpointów bazy danych/Redis ani ponownie uruchamiać migracji.
Wygenerowana alokacja zachowuje rozwiązaną konfigurację aplikacji oraz jej
jawne powiązanie ze źródłem. Reguluje to etapy dostarczania infrastruktury
i migracji w Omnitron; hooki startowe należące do samej aplikacji nadal
kierują się jej własną konfiguracją i muszą respektować tę samą politykę
własności.

Tryby niebędące właścicielem dotyczą wyłącznie lokalnych alokacji aplikacji,
a nie zdalnego/klastrowego stosu kontrolera. Odrzucają deklaracje infrastruktury
na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślne ustawienia
ekosystemu należące do innych stosów; połączenia aplikacji należy podać jawnie.
Stos będący właścicielem nadal może używać zewnętrznych nadpisań dla poszczególnych
usług, gdy tylko część zależności jest zewnętrzna. Diagnostyka własności
odróżnia te przypadki od niedostępnego demona Docker. Zewnętrzna gotowość
pozostaje **nieznana** (`unknown`), dopóki osiągalność endpointu, dane
uwierzytelniające oraz schemat nie zostaną zweryfikowane odpowiednimi testami;
pominięcie etapu dostarczania nie jest dowodem na to, że baza danych jest gotowa.

Odświeżenie własności może zwolnić przestarzałe monitory w procesie, gdy stos
przestaje być właścicielem. Nie zatrzymuje ani nie usuwa kontenerów, nie zmienia
wolumenów ani nie uruchamia migracji. Starsza alokacja z `managedOrigin`, ale
bez jawnego trybu własności, kończy się bezpiecznym błędem (fail closed) do czasu
migracji. Starsza niepowiązana wygenerowana konfiguracja nie może zostać
zidentyfikowana po samej nazwie; wymaga zweryfikowanego powiązania ze źródłem
oraz kompatybilnego środowiska uruchomieniowego. Nowy generator nie naprawia
wstecznie działających już węzłów.

Zatrzymanie serwisowe z użyciem `--keep-infrastructure` również zachowuje trwałą
politykę zachowania infrastruktury. Przejrzane uruchomienie z zachowaniem
infrastruktury ponownie sprawdza istniejące zasoby natywne bez tworzenia
nowych ani ponownego wykonywania konfiguracji wstępnej i migracji. Zwykłe
uruchomienia oraz autostart nie mogą ominąć tej polityki. Postępuj zgodnie z
[przeglądem uruchomienia z zachowaniem infrastruktury](./cli.md#restart-with-preserved-infrastructure)
podczas wznawiania zachowanego wydania; wybierz osobno przejrzaną rekoncyliację
tylko wtedy, gdy te zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usług {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda kondycji oraz ukończona konfiguracja
usługi to odrębne fakty. Omnitron przechowuje wszystkie trzy. Preset z
`postProvision` musi zakończyć się pomyślnie, zanim infrastruktura osiągnie
stan gotowości. Utworzenie bazy danych PostgreSQL wraz z wymaganymi rozszerzeniami
oraz utworzenie zasobnika MinIO z wyłączonym dostępem anonimowym to wymagana
konfiguracja. Częściowe powodzenie nie pozwala stosowi zgłosić gotowości;
diagnostyka wskazuje niespełnioną deklarację.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status
<project> <stack>`, aby zobaczyć stan konfiguracji i jego przyczynę. Console
pokazuje te same informacje w sekcji Containers oraz w infrastrukturze stosu.
Kolumna kondycji Docker pozostaje wynikiem natywnej sondy; może pokazywać
`healthy` obok nieudanej konfiguracji. `pending` oznacza, że konfiguracja nie
została ukończona, `ready` potwierdza ukończenie dla obserwowanej generacji
kontenera, a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji
oznacza stan **niezweryfikowany**; starszy demon lub samo zestawienie natywne
nie mogą dowieść, że konfiguracja zakończyła się powodzeniem. Gdy lokalny demon
jest niedostępny, nieokreślone zakresem `infra status` oznacza dane wyłącznie
natywne.

Bez `--stack` inwentarz obejmuje bieżącą maszynę. Z `--stack example/dev`
kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne
kontenery na podstawie ich zarejestrowanych etykiet własności. W przypadku
stosu zdalnego lub klastrowego odpowiedź pochodzi z jego węzłów. Węzeł
zgłaszający zero usług jest identyfikowany osobno od węzła, który nie zgłosił
swojego inwentarza. Niepełne pokrycie per węzeł zwraca niezerowy kod wyjścia
i zachowuje wiersze z odpowiadających węzłów. Jeśli kontroler nie może
rozwiązać żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym opóźnieniem (bounded backoff),
dopóki pozwala na to natywna kondycja kontenera. Nie powoduje to restartu
sprawnego poza tym kontenera. Nowa tożsamość kontenera, czas restartu lub
zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie.
Przekazanie backendu (handoff) zachowuje obserwacje; natywne odpytywanie nie
może wymazać nieudanej konfiguracji. Starszy backend nie egzekwuje tych nowych
danych diagnostycznych konfiguracji po wycofaniu wersji (rollback).

Niestandardowe hooki presetów muszą być idempotentne i rzucać wyjątek przy
niepowodzeniu dowolnego wymaganego kroku. Rozszerzenia PostgreSQL muszą istnieć
w wybranym obrazie. Ponowienia konfiguracji MinIO przywracają `anonymous=none`
nawet dla zasobnika utworzonego przez starszą konfigurację. Błędy konfiguracji
korzystają z diagnostyki Titan i maskują znane dane uwierzytelniające usług
przed ograniczeniem długości tekstu. Wynik gotowości infrastruktury nie
poświadcza migracji schematu aplikacji, usług zewnętrznych ani kompleksowej
kondycji aplikacji (end-to-end); te posiadają osobne mechanizmy sprawdzania.

Natywny test regresji `node test/runtime/preset-readiness.mjs dist` (uruchamiany
z `apps/omnitron` po zbudowaniu) wymaga zbuforowanych lokalnie obrazów presetów
PostgreSQL i MinIO. Tworzy wyłącznie prywatne kontenery bez sieci ani
publikowanych portów, z ograniczonym CPU/pamięcią oraz danymi w pamięci, po
czym dokładnie te same kontenery usuwa.

## Warstwa ekosystemu — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Dla każdego wpisu obsługiwane są dwie postacie:

- **Skrót presetu** — `{ preset: 'postgres', config?: {...} }`. Rejestr
  presetów rozwija go do pełnego obiektu `IServiceRequirement`.
- **Pełne wymaganie** — bezpośredni obiekt `IServiceRequirement` dla usług
  niestandardowych.

### Wbudowane presety {#built-in-presets}

| Preset | Typ | Domyślne porty | Uwagi |
| ------ | --- | -------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | pamięć podręczna | `6379` | Konfigurowalna polityka `maxmemory` |
| `minio` | pamięć obiektowa | `9000` (API), `9001` (konsola) | Zasobniki, limity (quota), dostęp publiczny/prywatny |
| `openresty` | brama | `8080` | Montuje `configDir`, Lua z przeładowaniem na gorąco |
| `tor` | demon | konfigurowalne | Obsługa usług ukrytych (hidden service) |

Presety są wersjonowane: podbicie wersji Omnitron może zmienić domyślne
ustawienia presetów, lecz każdy projekt przypina własną konfigurację ekosystemu.

### Starsza postać {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Nadal działa dla zachowania kompatybilności wstecznej, jednak ujednolicona mapa
`services: { ... }` jest kanoniczną postacią na przyszłość.

## Warstwa aplikacji — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

W pliku `config/default.json` każdej aplikacji:

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

Resolver scala tę konfigurację z deklaracją na poziomie ekosystemu i tworzy
wstrzyknięcie zmiennych środowiskowych dla danej aplikacji.

### Skrócone wartości logiczne {#shorthand-booleans}

| Deklaracja | Efekt |
| ---------- | ----- |
| `"database": true` | Automatyczne utworzenie jednej bazy danych dla tej aplikacji we współdzielonym Postgres; wstrzyknięcie `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Wskazówka dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest wyłącznie `postgres`) |
| `"redis": true` | Automatyczne przypisanie indeksu bazy Redis we współdzielonym kontenerze Redis; wstrzyknięcie `REDIS_URL` |
| `"s3": true` | Domyślny zasobnik we współdzielonym MinIO (zbudowanym z dostarczonego pliku Dockerfile MinIO, o ile nie przypięto wersji przez `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany zasobnik z limitem miejsca (quota) |

Pola `database.dedicated` oraz `redis.dedicated` istnieją w interfejsie TypeScript
dla przyszłej kompatybilności, ale **nie są odczytywane** przez resolver — każda
aplikacja w stosie współdzieli jeden kontener PostgreSQL (osobne bazy danych)
oraz jeden kontener Redis (osobne indeksy baz danych). Użyj osobnego stosu lub
jawnego hosta w `serviceOverrides.external`, gdy aplikacja wymaga odizolowanego
serwera.

### Niestandardowa infrastruktura {#custom-infrastructure}

W przypadku aplikacji wymagających infrastruktury wykraczającej poza presety
zadeklaruj pełny obiekt `IServiceRequirement` w `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — uniwersalna postać {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Szablony zmiennych środowiskowych {#env-variable-templating}

Wartości w `env` obsługują trzy symbole zastępcze szablonów:

| Szablon | Rozwiązuje się do |
| ------- | ----------------- |
| `${host}` | Nazwa hosta / adres IP rozwiązany przez dostawcę |
| `${port:<name>}` | Rozwiązany port dla nazwanego portu |
| `${secret:<name>}` | Odszyfrowana wartość sekretu w czasie wykonywania |

Przykład:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

Aplikacja otrzymuje przy starcie dosłowne wartości `SEARCH_URL=http://localhost:9200`
oraz `SEARCH_API_KEY=<decrypted value>`.

### Tryby sieciowe {#network-modes}

Pole `networkMode` pozwala jednej deklaracji uruchamiać usługi w różny sposób
zależnie od środowiska:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Ustaw `networkMode` na poziomie stosu lub przez zmienną środowiskową; resolver
wybierze pasujący wariant.

## Przepływ dostarczania infrastruktury {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

**Bramka infrastruktury** (`infrastructure-gate.ts`) blokuje start aplikacji
do momentu, aż każda usługa z `critical: true` będzie sprawna. Usługi
niekrytyczne działają w trybie best-effort.

## Nadpisania na poziomie stosu {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

Postać `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` —
  wyłącza dostarczanie kontenera i wskazuje istniejący serwer.
- `docker: { ... }` — nadpisuje konfigurację Docker.
- `bareMetal: { ... }` — nadpisuje konfigurację bare-metal.
- `startupTimeout?: number` — nadpisuje limit czasu gotowości przy starcie (w ms).
- `disabled: true` — całkowicie pomija tę usługę dla tego stosu.

Nadpisania mogą również dotyczyć konkretnych aplikacji za pomocą kluczy
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Dostawca Docker {#docker-provider}

Docker jest domyślnym wyborem dla stosów `dev` / `test`. Dostawca:

1. Pobiera obraz (jeśli nie istnieje lokalnie).
2. Tworzy sieć kontenerów, jeśli jej brakuje.
3. Uruchamia kontener z zadeklarowanymi portami / woluminami / zmiennymi środowiskowymi.
4. Odpytuje healthcheck Dockera aż do uzyskania stanu gotowości (lub upłynięcia `startupTimeout`).
5. Raportuje `ContainerState` do resolvera.

Cykl życia kontenerów podlega uzgadnianiu — dostawca okresowo
weryfikuje, czy zadeklarowane usługi odpowiadają uruchomionym kontenerom. Kontenery
z rozbieżnościami konfiguracji są restartowane, a osierocone — usuwane.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Zwróć uwagę, że `volumes` to **mapa** (`name → path | spec`), a nie tablica,
natomiast zmienne środowiskowe kontenera konfiguruje się przez `environment` (nie `env`). Pola
`privileged` / `capabilities` nie istnieją.

### Limity zasobów kontenera {#container-resource-limits}

`docker.resources` ma zastosowanie zarówno do kontenerów usług, jak i aplikacji Dockerowych za pośrednictwem
tego samego alokatora:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Rozmiary pamięci wykorzystują jednostki binarne Dockera. Dodatni limit lub rezerwacja pamięci RAM
muszą wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać niezerowego twardego limitu. Rezerwacja
jest celem miękkim, a nie twardym ograniczeniem. Wartość zero dla pamięci lub CPU usuwa dany
limit; nie konfiguruje ona przestrzeni swap. Wartości CPU muszą być skończone, nieujemne oraz
dokładnie reprezentowalne w jednostkach nano-CPU. Zerowy rozmiar pamięci współdzielonej wybiera wartość domyślną
Dockera. Jeśli ustawiono pole najwyższego poziomu `docker.shmSize`, nadpisuje ono
`docker.resources.shmSize`.

Walidacja wykonywana jest przed utworzeniem sieci, woluminów lub kontenerów. Po utworzeniu
Omnitron sprawdza rzeczywistą konfigurację `HostConfig` Dockera, w tym nadpisania limitów CPU (CPU-quota);
sama etykieta z docelową specyfikacją nie stanowi dowodu, że limity są egzekwowane. Ta sama
obserwacja uczestniczy w uzgadnianiu infrastruktury oraz przejmowaniu zasobów podczas przekazania (handoff).

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów
bez przekazywania ich do Dockera. Uzgadnianie (reconciliation) zgłasza teraz takie kontenery jako
wymagające ponownego utworzenia, włącznie z usługami stanowymi. Przed oknem serwisowym sprawdź plan, nazwane
woluminy, przypięte wersje obrazów oraz rzeczywiste limity. Przekazanie backendu (handoff)
musi odrzucić niezgodną infrastrukturę zamiast po cichu ją akceptować;
gdy wymagane jest odtworzenie kontenerów, oczekiwane są nowe identyfikatory kontenerów zastępczych. Istniejące
nazwane woluminy są ponownie wykorzystywane, ale wymiana kontenera powoduje przerwę w działaniu usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane woluminy są tworzone na żądanie i przetrwają restarty
kontenerów. Montowania typu bind (bind mounts) odczytują ścieżki na hoście dosłownie.

## Dostawca bare-metal {#bare-metal-provider}

Dla stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera) zadeklaruj
wskazówki aprowizacji bare-metal. Informują one platformę Omnitron, jak
zainstalować / zlokalizować / zweryfikować usługę na hoście docelowym:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

W przypadku zewnętrznego hosta, którym nie zarządzasz, preferuj użycie w stosie
`serviceOverride` z `external: { host, ports }` (patrz poniżej) —
wyłącza to aprowizację i jedynie spina połączenie.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Nie ma tu warstwy wykrywania usług (brak dostawcy `consul` / `k8s`)
— konfiguracja bare-metal opisuje instalację oraz układ na dysku.
Aktywne zewnętrzne punkty końcowe są podłączane przez `serviceOverrides.external`.

### Śledzenie pakietów hosta {#tracking-host-packages}

Deklaruj zależności hosta w wariancie bare-metal, który z nich korzysta. Na przykład usługa używająca systemowego proxy Tor może śledzić stabilne wydanie dla dystrybucji hosta.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Opcjonalne repozytorium HTTPS wybiera kanał binarny `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle z kluczem o ograniczonym zakresie `Signed-By`. Bez podanego repozytorium kandydata wybiera polityka APT hosta. Zależność systemd taka jak `Requires=tor@default.service` ustala kolejność uruchamiania usług i nie narzuca żadnych ograniczeń wersji pakietu.

`omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje zainstalowane oraz kandydujące wersje, blokady pakietów (holds) i niezgodności źródeł. Administratorzy mogą przeglądać te same dane w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Aprowizacja stosu odświeża listy pakietów w nieuprzywilejowanym, prywatnym katalogu stanu APT o uprawnieniach `0700` przed rozwiązaniem wersji. Podgląd wypisuje wszelkie nowe zależności przechodnie. Aprowizacja ponownie sprawdza wybór i odrzuca operacje usuwania, obniżania wersji (downgrade), zmian w innych zainstalowanych pakietach lub zmiany zestawu zależności. Skrypty opiekunów pakietów mogą restartować usługi, dlatego aktualizacje na żywo należy weryfikować w oknie serwisowym. Kontrole pakietów uruchamiane są podczas inspekcji i aprowizacji. Jeśli potrzebujesz aktualizacji między wdrożeniami, skonfiguruj na hoście harmonogram konserwacji poprawek.

W przypadku usług bare-metal dostarczanych jako zweryfikowane archiwa zamiast pakietów dystrybucyjnych zadeklaruj `binaryRelease` (`name`, `version`, `executables` oraz przypisane do architektur `archives[arch]` z polami `url`, `sha256` i opcjonalnym `directory`). Aprowizacja weryfikuje sumę kontrolną archiwum i wypakowuje pliki wykonywalne do `/opt/omnitron/binaries/<name>/<version>` za pomocą weryfikatora hosta w języku Python 3.9+.

Dockerowy preset `tor` ma odrębny cykl życia pakietu. Jego punkt wejścia oparty na Alpine 3.24 podczas uruchamiania rozwiązuje pakiet Tor z gałęzi stabilnej, również wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje obecne pliki binarne aż do restartu. Inspekcję proxy systemowego oraz bramki onion należy przeprowadzać niezależnie.

## Stan kontenera {#container-state}

Usługa RPC `OmnitronInfra` udostępnia:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

Polecenia `omnitron infra status` / `omnitron infra ps` wyświetlają te informacje.

Stan zdrowia odpowiada bieżącej sondzie Dockera wyłącznie wtedy, gdy kontener ma stan `running`. Zatrzymany,
wstrzymany lub restartujący się kontener raportuje swój status cyklu życia oraz `health: none`;
zapisany wynik sondy z poprzedniego uruchomienia w Dockerze nie jest ponownie używany jako aktualny werdykt.
Pola `startedAt` oraz `healthCheck` (`{ completedAt, exitCode }`) są wypełniane w
`IStackInfraStatus['services'][name]` tylko wtedy, gdy kontener ma stan `running`,
`exitCode` jest bezpieczną liczbą całkowitą (safe integer), a porównanie z dokładnością nanosekundową potwierdza
`completedAt >= startedAt` — sondy z wcześniejszej inkarnacji kontenera są
odrzucane nawet w obrębie tej samej milisekundy. `healthCheck` stanowi metadane diagnostyczne
ostatniej ukończonej sondy natywnej (odróżniane od zagregowanego `health` i mogące
powtarzać się między kolejnymi odpytaniami, dopóki nie ukończy się nowsza sonda). Bramka dopuszczenia zachowania stanu (preservation
admission) oraz `doctor` (`infra.health-probe`) wymagają świeżych sond natywnych:
zagregowany napis `healthy` z Dockera nie jest już wystarczający, jeśli najnowsza ukończona
sonda dla bieżącej pary `(containerId, startedAt)` jest nieobecna, nieaktualna (domyślnie starsza niż
60 sekund lub `interval + timeout`) albo zakończyła się niepowodzeniem (`exitCode !== 0` lub
`failingStreak > 0`); weryfikacja wstępna zachowania stanu (preservation preflight) blokuje operację kodem `probe-unverified`.
Błędy zakończenia, ubicia przez OOM oraz ich przyczyny pozostają dostępne w polu `error`. Ten sam
odczyt zasila CLI, Console (**Not ready**) oraz topologię.

Po lokalnym restarcie demona Dockera zachowane kontenery z polityką `always`/`unless-stopped`,
które zakończyły się kodem `255`, są automatycznie odzyskiwane, jeśli powiązany kontener (sibling) zrestartował się
w ciągu dwóch minut, natomiast przeładowana bramka checkout weryfikuje zamontowane drzewa
i kod bajtowy Lua względem zastępczych workerów (użyj `omnitron stack revalidate --checkout-restart`
lub `xec update revalidate`, aby zapewnić zgodność ze starszymi backendami).

## Pętla uzgadniania {#reconcile-loop}

Wewnątrz demona działa okresowy proces uzgadniania:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

Proces uzgadniania uruchamia się co 30 s oraz na żądanie (`omnitron infra up` /
`infra down`).

### Stosowanie zmienionych deklaracji {#applying-changed-declarations}

Po ponownym odczytaniu konfiguracji projektu uruchomienie jego zatrzymanego lub
uszkodzonego stosu ponownie rozwiązuje bieżącą deklarację infrastruktury. Lokalny
menedżer oraz węzeł odbierający stosują ten plan za pośrednictwem tej samej ścieżki
aprowizacji. Istniejący obserwator jest używany ponownie; jego pierwsza deklaracja
nie jest trwałą pamięcią podręczną. Uruchomienie już działającego stosu pozostaje
idempotentne i nie wdraża zmian konfiguracji.

Zmieniony obraz, środowisko, montowanie, polecenie lub natywny test kondycji
przechodzi przez standardowe uzgadnianie specyfikacji. Odtwarzane są wyłącznie
dotknięte kontenery; niezmienione usługi zachowują swoje natywne tożsamości.
Nazwane wolumeny pozostają na miejscu. Zmiana konfiguracji bazy danych lub
zasobnika unieważnia jej poprzedni wynik gotowości, nawet jeśli specyfikacja
kontenera pozostaje bez zmian, a wymagana konfiguracja musi zakończyć się
powodzeniem ponownie. Zastąpienie kontenera może przerwać działanie danej usługi:
zaplanuj tę przerwę i zweryfikuj zgodność danych oraz schematu przed zastosowaniem
zmienionej deklaracji.

Pełny kandydat jest rozwiązywany przed zastąpieniem poprzedniej definicji.
Wcześniejsze przebiegi sprawdzania kondycji, natywne uzgadnianie oraz czyszczenie
punktów końcowych kończą się jako pierwsze. Współbieżna aprowizacja,
zatrzymanie, odświeżenie własności lub przekazanie backendu nie mogą po cichu
potwierdzić sprzecznej operacji dla tego samego stosu. Nieudana ponowna próba
zachowuje obserwatora oraz zaakceptowany stan docelowy do celów diagnostyki i
ponowienia. Nieprawidłowe rozwiązanie pozostawia poprzednią definicję nienaruszoną.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa ono jednak tego
kontenera ani jego danych. Jawne usunięcie nadal wymaga przejścia standardowej,
przejrzanej ścieżki zatrzymywania dla zasobów należących do stosu. Odświeżenie
własności wyłącznie w trybie monitorowania również pozostaje oddzielne: nie może
zmienić specyfikacji zachowanego kontenera.

Uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
z katalogu `apps/omnitron` po zbudowaniu projektu, aby przetestować natywną
rekonfigurację, idempotentne ponawianie oraz przejrzane zatrzymanie/uruchomienie
z zachowanym znacznikiem kontrolnym wolumenu. Środowisko testowe wykorzystuje dwa
izolowane kontenery z lokalnie zbuforowanego obrazu `alpine:3.24`, nie publikuje
żadnych portów i po weryfikacji usuwa wyłącznie własne kontenery oraz tymczasowy
wolumen.

### Zatrzymany przez Ciebie kontener wraca {#a-container-you-stopped-comes-back}

To jest gałąź zachowania, z którą operatorzy stykają się jako pierwsi i łatwo
pomylić ją z czymś innym. **Zadeklarowana usługa, która nie działa, jest
uruchamiana ponownie w ciągu jednego cyklu** — do 30 sekund po zatrzymaniu
wygląda to tak, jakby polecenie `docker stop` zostało cofnięte. Demon zapisuje w
dzienniku komunikat `Service not running — auto-restarting`.

Warto o tym wiedzieć, zanim spróbujesz odtworzyć awarię infrastruktury:
`docker stop sample-dev-redis` działa tylko do następnego cyklu uzgadniania,
zamiast utrzymywać usługę zatrzymaną. Własny licznik `RestartCount` kontenera
pozostaje na `0` — nie zrobił tego Docker — podczas gdy `StartedAt` ulega
przesunięciu, co pozwala odróżnić to zachowanie od polityki restartu Dockera.
Aby utrzymać usługę w stanie zatrzymanym, zatrzymaj ją za pomocą
`omnitron infra down` (co stanowi zadeklarowaną intencję, a nie dryf korygowany
przez proces uzgadniania) albo uruchom tymczasowy kontener, którym demon nie
zarządza.

### Kiedy przestaje próbować {#when-it-stops-trying}

Nieudany restart uruchamia wykładnicze wycofywanie (exponential backoff): 30
sekund, podwajane aż do limitu 15 minut. Odzyskiwanie działającego kontenera w
stanie **unhealthy** korzysta z tego samego opóźnienia i zlicza każdą próbę
odtworzenia, w tym udane utworzenie, którego nowy kontener nie osiągnął jeszcze
stanu dobrej kondycji. Stan `starting`, nieznana kondycja oraz udane wywołanie
tworzenia nie potwierdzają odzyskania sprawności. Działający kontener
zaobserwowany jako `healthy` (lub niedeklarujący natywnej sondy), bez błędów
wymaganej konfiguracji, zeruje opóźnienie. Okres wycofywania pozostaje widoczny
w dzienniku diagnostycznym demona.

Odzyskiwanie kontenera w złej kondycji wymaga spełnienia wszystkich poniższych
warunków:

- Różnych zakończonych, nieudanych sond Dockera dla tego samego pełnego
  identyfikatora kontenera oraz wartości `StartedAt`; ponowny odczyt jednego
  zbuforowanego wyniku nie liczy się jako kolejna awaria.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tego wcielenia w złej
  kondycji, wraz z nową awarią w tym terminie lub po jego upływie.
- Ostatniej sondy nie starszej niż 60 sekund, niedatowanej w przyszłości ani
  przed bieżącym uruchomieniem kontenera. Brakujące lub nieprawidłowe natywne
  dowody pozostawiają kontener na miejscu i rejestrują w dzienniku przyczynę
  oczekiwania na odzyskanie.
- Wygasłego opóźnienia ponowienia oraz świeżej natywnej inspekcji bezpośrednio
  przed usunięciem. Kontener, który odzyskał sprawność, został zrestartowany lub
  zastąpiony, anuluje tę decyzję.

Własny stan `restarting` Dockera jest pozostawiany jego natywnej polityce
restartu. Automatyczne odzyskiwanie kondycji oraz standardowa aprowizacja używają
tej samej blokady mutacji na poziomie kontenera i obie operacje kończą się przed
przekazaniem własności monitorowania. Usunięty może zostać wyłącznie dokładny
natywny identyfikator z pasującymi etykietami alokacji Omnitron. Wyjście polecenia
sondy jest wykluczone z `healthCheck`; metadane zawierają wyłącznie czas
zakończenia oraz kod wyjścia, dzięki czemu wyjście polecenia nie może wyciec
przez to pole diagnostyczne.

Przekazanie backendu zachowuje natywne dowody awarii oraz opóźnienia ponowień.
Zaimportowanie starszej migawki rozpoczyna nowe okno potwierdzania: historyczne
liczby odpytywań nie mogą dowodzić odrębnych awarii. Wycofanie do starszego
backendu przywraca politykę odzyskiwania z tamtej wersji; nie zachowuje ono
nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływający okres
karencji, uruchom `node test/runtime/native-health-recovery.mjs dist` z katalogu
`apps/omnitron` po zbudowaniu projektu. Test wykorzystuje zbuforowany obraz
`alpine:3.24` w jednym jednorazowym kontenerze z limitem 0.25 CPU, 32 MiB
pamięci, bez sieci, portów ani wolumenów. Obserwuje on rzeczywistą awarię i
odzyskanie sprawności przez co najmniej 60 sekund, a następnie usuwa wyłącznie
własny kontener.

## Mechanizm czyszczenia widmowych punktów końcowych {#phantom-endpoint-janitor}

Aplikacje, które uległy awarii lub zostały usunięte, pozostawiają w magazynie
stanu nieaktualne wstrzyknięcia zmiennych środowiskowych. Mechanizm czyszczenia
widmowych punktów końcowych (phantom janitor) usuwa je w następujący sposób:

- Punkty końcowe wskazywane wyłącznie przez usunięte aplikacje → oznaczane jako
  widmowe (phantom).
- Widmowe punkty końcowe starsze niż okno retencji są usuwane z magazynu stanu.
- Bazowe kontenery Dockera nie są usuwane, chyba że zostanie to jawnie zażądane
  (operator może chcieć zachować dane).

## Sekrety w infrastrukturze {#secrets-in-infrastructure}

Deklarowane poprzez pole `secrets` dla każdej usługi:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

Łańcuch znaków przed `:` to nazwa logiczna używana w szablonach; konstrukcja
`{ secret: 'X' }` odwołuje się do klucza w zaszyfrowanym magazynie sekretów
demona (`omnitron secret set X ...`). Sekrety są rozwiązywane **w momencie
wstrzykiwania** — nigdy nie są zapisywane na dysku.

## Testy kondycji dla poszczególnych usług {#health-checks-per-service}

Test kondycji to pojedyncza dyskryminowana para `{ type, target }`, a nie zestaw
zagnieżdżonych bloków sond:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Dostępne są cztery typy sond — `http`, `tcp`, `command` oraz `jsonrpc` (dla
demonów JSON-RPC 2.0 i węzłów RPC). Bramka infrastruktury korzysta z nich, aby
zdecydować, kiedy zwolnić bramkę startową dla aplikacji zależnych.

### Ograniczone sondy JSON-RPC i prywatne konta sond {#bounded-jsonrpc-probes}

Testy kondycji JSON-RPC zachowują dotychczasowe polecenie `CMD-SHELL` oraz
`containerSpecHash`, chyba że zdecydujesz się na `boundedProbe: true` (jawnie
zdefiniowane pole `docker.healthCheck` zawsze ma pierwszeństwo). Przełączenie
`boundedProbe` zmienia niezmienny test kondycji Dockera i wymaga przejrzanego
zastąpienia kontenera w obu kierunkach (flaga `--infrastructure preserve` odrzuca
niezgodności specyfikacji):

- **Budżetowane limity czasu i bezpieczne flagi `curl`:** Wymaga zewnętrznego
  parametru `timeout >= 2ms` (domyślnie `'10s'`). Omnitron przydziela
  całkowity czas transferu na poziomie 80% limitu czasu Dockera, a limit czasu
  połączenia na poziomie połowy tej wartości do maksymalnie `2s` (min. `1ms`; np.
  `10s` → `2s` na połączenie, `8s` dla `--max-time`) i uruchamia
  `curl -q -sf --globoff --noproxy '*'` (wyłączając `.curlrc`, serwery proxy oraz
  rozwijanie wzorców URL). Bez opcji `requireResult` zastępuje zewnętrzną powłokę
  poleceniem `exec curl ... --output /dev/null`.
- **Ścisła walidacja JSON-RPC 2.0 (`requireResult: true`):** Wymaga
  `boundedProbe: true`, narzędzia `curl` 8.4+ oraz `jq` wewnątrz kontenera.
  Ogranicza rozmiar odpowiedzi za pomocą `--max-filesize 65536` (64 KiB) oraz
  weryfikuje kod wyjścia curl `0`, kod HTTP `200` i pojedynczy obiekt JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, brak pola `error`, `has("result")`,
  `.result != null` — wartości `false` i `0` są prawidłowe — oraz skończone
  liczby). Brak narzędzia `jq` powoduje niepowodzenie sondy; treść odpowiedzi oraz
  błędy parsowania są odrzucane, aby wyjście sondy nie mogło wyciec.
- **Poświadczenia sondy dostarczane ze skarbca (`probeNetrcFile` / `probeNetrcAuth`):**
  Aprowizuj lub rotuj poświadczenia za pomocą polecenia
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  które zapisuje plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (z
  uprawnieniami `0600` w katalogu `0700`). Zamontuj **katalog nadrzędny** w trybie
  tylko do odczytu (`readonly: true`, nigdy jako bezpośrednie powiązanie pliku,
  które przypina stary i-węzeł podczas atomowych rotacji) w `docker.volumes`,
  następnie ustaw `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` i pomiń osadzone
  pole `auth`. Demony uwierzytelniane plikami cookie wymagają niestandardowego
  pole `command` lub `docker.healthCheck`.

## Integracja z bramką API {#api-gateway-integration}

Gdy pole `gateway` jest skonfigurowane (jako preset lub konfiguracja
niestandardowa), Omnitron materializuje konfigurację OpenResty na podstawie
Twojego `configDir` oraz automatycznie wygenerowanych map serwerów upstream
(renderowanych przez `gateway-render.ts` oraz `presets/gateway-openresty.ts`).

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Oznacza to, że proces aplikacji może zmieniać porty, a napisana przez operatora
konfiguracja nginx nie ulega zmianie — wygenerowana mapa upstream zawsze wskazuje
bieżącą lokalizację. Ustaw `GATEWAY_UPSTREAM_TRANSPORT=unix` podczas kierowania
ruchu do lokalnych gniazd domeny Unixa; Omnitron otwiera warunkowe reguły zapory
sieciowej TCP na hoście tylko wtedy, gdy wymagają tego upstreamy TCP.

## Publiczny ingress zarządzany przez hosta {#host-owned-public-ingress}

Na wielodostępnych produkcyjnych hostach Linux `OmnitronInfra` zarządza jednym publicznym
kontenerem OpenResty niezależnie od stosów aplikacji i restartów demona.
Ma on dedykowane etykiety `omnitron.host-ingress.*` i celowo pomija
`omnitron.managed`, a także etykiety projektu i stosu, dzięki czemu usuwanie stosów oraz zwykłe
polecenie `infra down` nigdy go nie obejmują. Stan oraz prywatne, niezmienne migawki certyfikatów
znajdują się w `~/.omnitron/host-ingress` (należy wykonywać ich kopie zapasowe z restrykcyjnymi uprawnieniami);
publikacja wykorzystuje flagę `--pull never` względem obrazu przypiętego skrótem `@sha256:...`,
linuksową blokadę `flock` oraz ograniczone limity kontenera (`1` worker, `1` CPU,
`256 MiB` RAM, `64` procesy PID, `64 MiB` tmpfs).

Skonfiguruj hosta jednokrotnie (ustawienia są niezmienne po konfiguracji;
listener sterujący nasłuchuje wyłącznie na `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

Plik `host.json` określa pola `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` oraz `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
lub `{ "mode": "direct", "trustedCidrs": [] }`). Nieznane hosty HTTP oraz nieznane
wartości TLS SNI są odrzucane.

Aplikacje publikują trasy poprzez generacje typu compare-and-swap indeksowane
pełną krotką właściciela `(project, stack, app)` (`expectedGeneration: null` wyłącznie przy
pierwszej publikacji; serwery upstream są ograniczone do literałów `127.0.0.1` lub
`::1`; `maxBodyBytes` przyjmuje domyślnie `16 MiB` w granicach `1–128 MiB`):

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status tylko do odczytu: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kontrola dopuszczenia tylko do odczytu (własność, zarezerwowane porty, schemat, zgodność SAN certyfikatu i klucza; zwraca `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Niezmienny staging + rzeczywiste `nginx -t` bez modyfikowania `current` (`nativeConfigValidated: true`, zwraca `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomowa publikacja dowiązania symbolicznego + potwierdzenie generacji przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie `takeover` ze starszej konfiguracji) |
| `omnitron --json infra ingress remove <manifest>` | Usunięcie jednego właściciela `(project, stack, app)` przy jednoczesnym zachowaniu pozostałych dzierżawców w stanie nienaruszonym |
| `omnitron --json infra ingress restore <manifest>` | Wycofanie jednego właściciela do `fromGeneration` chronione przez `expectedGeneration` + `expectedOwnerRevision` bez wpływu na innych dzierżawców |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Wycofanie początkowego przekazania starszego originu o sekwencji 1, zanim dołączy drugi dzierżawca |
| `omnitron --json infra ingress recover` | Dokończenie lub wycofanie przerwanego dziennika publikacji albo przejęcia po awarii |

Aby przełączyć jednego dzierżawcę w tryb konserwacji podczas wdrożenia bez zakłócania
pracy innych dzierżawców, zachowaj jego domeny, konfigurację TLS i `reservedPorts`, a jego
lokalizacje zastąp przez `[{ "path": "/", "deny": 503 }]` (zwraca `503`, `Retry-After: 60`,
`Cache-Control: no-store`). W przypadku początkowej migracji ze starszego originu w sieci hosta
należącego do aplikacji dostarcz deskryptor `takeover` (`containerId`, `containerName`,
`expectedLabels` oraz przypiętą sondę skrótu DER certyfikatu liścia `certificateSha256`) przy pierwszym
wywołaniu `validate`/`apply`; polecenie `stack start --infrastructure preserve --dry-run` śledzi
zweryfikowanego poprzednika w polu `retainedIngress`. Pełne `stack stop` może teraz
dokończyć usuwanie pierwotnego projektu po wycofaniu jego tras,
weryfikując późniejszą generację obsługującą ruch, aktywne proxy hosta oraz wycofaną
tożsamość poprzednika, a jednocześnie blokując automatyczne odtworzenie podczas niekompletnego
zatrzymania. Zobacz [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md).

## Katalogi główne pamięci masowej i rezerwacje wsadowe {#storage-roots-and-batch-reservations}

Długotrwałe zadania powiększające lokalne wolumeny lub pamięć obiektową MinIO mogą koordynować
dostępną pojemność za pomocą rezerwacji SQLite zarządzanych przez kontroler, zamiast konkurować o wolne
miejsce na dysku. Zapisz lokalne dla instancji tożsamości systemów plików (`device` + `inode`)
dla obrazów maszyn wirtualnych, pamięci bazowej i katalogów roboczych za pomocą
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(wartości początkowe można zasilić przez `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` i `OMNITRON_STORAGE_SCRATCH_ROOT`, są one utrwalane
w `SavedDaemonConfig.storageRoots` i nigdy nie są udostępniane w ustawieniach demona RPC).
Na zarządzanym demonie głównym ze skonfigurowanymi wirtualnymi katalogami głównymi pamięci masowej te same
katalogi aktywują również [ochronę rezerwy metryk kontrolera](./observability.md#metric-persistence-and-confirmation).

Dwie publiczne podścieżki udostępniają wspólne narzędzia dopuszczania i budżetowania:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError` oraz typy
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`) — rezerwuje
  szczytowy przyrost na współdzielonych urządzeniach, w ramach limitów punktów montowania oraz katalogów głównych VM/backing/scratch
  (uwzględniając `2x` przyrost dla `minio-data`), przesyła każdą partię względem
  świeżej obserwacji (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`) i utrzymuje otwarte bilety pomiędzy
  restartami kontrolera. Przekaż `observedSettlement: true` w `StorageBatch`, aby
  wymagać dokładnej równości biletu przy `submitStorage`/`settleStorage` oraz świeżej
  obserwacji po zapisie (`settleStorage({ ticket, outcome, snapshot })`)
  zgodnej z bieżącym właścicielem i topologią przed zwolnieniem pojemności (jeśli starszy
  kontroler pominie `observedSettlement: true` w zwróconej dzierżawie,
  `runStorageBatch` anuluje nieprzesłaną rezerwację i zwraca
  `{ state: 'reconcile', batch }` zamiast przechodzić na niezabezpieczony
  zapis). Wersjonowane partie wysyłają 64-znakowy szesnastkowy `jobVersion` i `withdrawalDigest` w
  `reserveStorage` (wymagając `snapshot.readyDecline === true`, gdy ustawiono
  `withdrawalDigest`) i weryfikują `outstandingVersionDigest`,
  `withdrawalDigest` oraz `outstandingTopology` przez `storageStatus` zarówno po
  `reserveStorage`, jak i po `submitStorage` przed przejęciem/wykonaniem lub rozliczeniem.
  Przed przygotowaniem restartu środowiska uruchomieniowego, wstrzymaniem wycofania lub przekazaniem backendu
  `OmnitronDaemon` wywołuje `StorageAdmission.assertDrained()` i odmawia przekazania,
  dopóki jakakolwiek blokada pamięci masowej pozostaje nierozliczona. Po utraconej odpowiedzi uzgodnij stan przez
  `OmnitronInfra.storageStatus` przed ponownym rozliczeniem lub przesłaniem.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — oblicza rezerwę na system plików
  (1/64 pojemności ograniczona do 1–8 GiB) oraz zapas zapisu MinIO (minimum 1% plus
  1 GiB dla części o nieznanym rozmiarze lub `2x` dla części o znanym rozmiarze). Konsola **Containers →
  Check space** i polecenie `omnitron doctor --volumes-only` odczytują te same marginesy.

### Zaufane zadania pamięci masowej i ograniczony dziennik lokalny {#trusted-storage-jobs}

Dla zaufanych harmonogramów, które muszą przetrwać awarie workerów bez podwójnego wykonania
ani przedwczesnego zwolnienia zarezerwowanej pojemności, połącz `openStorageJournal` z
`bindStorageJob` (zobacz
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)):

- **Przypięcie polityki (`StorageJobPolicy`)**: przypina `project`, `stack`, `job`,
  `expectedOwner`, do `32` unikalnych miejsc docelowych `(service, role)` (`role` z zakresu
  `'postgres-data' | 'postgres-wal' | 'minio-data'`, 64-znakowy szesnastkowy `containerId`,
  `startedAt`, bezwzględna ścieżka `mount`, dodatni `maxBytes`) oraz opcjonalny
  `maxScratchBytes`. Każde przypięcie `'postgres-data'` wymaga pasującego
  przypięcia `'postgres-wal'` dla tej samej usługi `service` (i odwrotnie).
- **Niezmienniki środowiska uruchomieniowego i systemu plików (`openStorageJournal`)**: ładuje
  `node:sqlite` leniwie i wymaga **POSIX + `node:sqlite` z
  `enableDefensive` oraz `StatementSync.prototype.iterate`** (przetestowana baza:
  **Node.js 24.13.0**). Ścieżka dziennika musi być kanoniczną ścieżką bez dowiązań symbolicznych
  wewnątrz katalogu `0700` należącego do `process.getuid()`, z plikiem o pojedynczym dowiązaniu `0600`
  (zalecane `umask 077`) oraz stabilnym 32-bajtowym kluczem
  `integrityKey` przechowywanym poza bazą SQLite (zerowanym przy `close()`). Przekaż
  `create: true` **jednorazowo** podczas inicjalizacji i pomiń tę opcję podczas zwykłych uruchomień.
  Wszystkie metadane i rekordy poszczególnych slotów są dopełniane do stałej szerokości i zabezpieczane pieczęcią
  HMAC-SHA256, dzięki czemu aktualizacje końcowe nigdy nie powiększają bazy danych po osiągnięciu limitu pojemności, a na dysku nie pojawiają się
  żadne jawne identyfikatory biznesowe, właściciele, punkty montowania ani skróty.
- **Ograniczona pojemność (`StorageJournalFullError`)**: `maxEntries` przyjmuje domyślnie
  `1024` identyfikatory w całym cyklu życia (wliczając wpisy rozliczone i wycofane).
  `store.capacity()` zwraca `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — przy `maxEntries = 1024` wartość
  `maxDatabaseBytes` wynosi `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` wynosi `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), a
  `quotaBytes` wynosi `25.75 MiB`. Wyczerpanie budżetu identyfikatorów lub limitu systemu plików
  rzuca wyjątek `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Wykonanie, wycofanie i odzyskiwanie z barierą epokową (fenced recovery)**: wywołaj `store.approve(approval)`
  wyłącznie dla wcześniej niewidzianej, autoryzowanej operacji, zapisz trwale zwrócony
  `StorageJobKey` i uruchom `jobs.run(key.id)`. Metoda `run(id)` używa
  `observedSettlement: true`, weryfikuje bieżącego właściciela, utrwaloną wersję zadania,
  dowód wycofania oraz topologię pamięci masowej przed wykonaniem i zwraca
  `{ state: 'reconcile', batch }` w przypadku jakiegokolwiek niepewnego wyniku. Po restarcie
  otwórz dziennik ponownie bez `create: true`, zweryfikuj
  `store.matchesApproval(reconstructed, savedKey)` i wywołaj
  `jobs.reconcile(savedKey.id)` — `reconcile` nigdy nie rezerwuje, nie przesyła ani nie
  wykonuje nowej pracy i nigdy nie wywołuje `approve()`.
  - **`store.declineReady(options: StorageDeclineOptions)`**: atomowo
    zmienia stan nieprzejętego wpisu `'ready'` na `'withdrawn'` (`StorageJobEntry['state']`),
    przesyła `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`
    i zwraca `true` dopiero po potwierdzeniu, że kontroler zapisał `declined`
    przy `revision + 1` bez pokwitowania aplikacji (`StorageJobJournal.withdrawalDigest?`
    dostarcza skrót dowodu). Brak potwierdzenia pozostawia zobowiązanie otwarte.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: awaryjne
    jednorazowe rozliczenie dla udowodnionego, zatwierdzonego, wygasłego, przesłanego i
    wersjonowanego zadania po nieoczekiwanej utracie właściciela pod ściśle nowszym
    nadaniem wykonania `successor` (wyższa epoka i identyczny główny skrót polityki).
    Wymaga wywołania `readFence(key)` zwracającego `StorageRecovery`
    (`outcome: 'committed'`, `successor`, 64-znakowy szesnastkowy `fenceDigest`), dwóch świeżych
    obserwacji po wygaśnięciu biletu pod `successor`, niezmienionej topologii
    pamięci masowej oraz zapisuje trwałą dolną granicę `minimumEpoch` w rejestrze.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Zachowane powiązania infrastruktury {#retained-infrastructure-bindings}

Podczas migracji stosu ze starszej infrastruktury zarządzanej przez hosta (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
działa przez lokalne gniazdo Unix jako jawny protokół powiernika wykorzystujący
dwustronne pieczętowanie Ed25519 + X25519 ECDH-ES/A256GCM:

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron retained-bindings identity` | Wyświetlenie tożsamości klucza publicznego powiernika do dwustronnego pieczętowania |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Zatwierdzenie zweryfikowanego biletu starszego powiązania względem dokładnego skrótu jego deklaracji |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Zapieczętowanie lub zastosowanie zatwierdzonej kapsuły powiązania do nowego pliku wyjściowego |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Unieważnienie wcześniej zatwierdzonego biletu powiązania |

## Interfejs CLI {#cli-surface}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron infra up` | Aprowizuje całą infrastrukturę |
| `omnitron infra down` | Zatrzymuje i usuwa własne kontenery samodzielne na podstawie ich zaobserwowanych identyfikatorów Docker. Ich wolumeny pozostają zachowane. Przestarzała flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentarz lokalnego hosta albo zaobserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzi logi kontenera |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub jednorazowo wykonuje zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Przegląda, wykonuje lub bada migracje dla zarejestrowanego stosu (w tym przygotowane migracje lokalnego wydania z `--release --ledger`) albo uruchamia samodzielne skrypty migracji obszaru roboczego w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwarza własne kontenery samodzielne i ponownie wykorzystuje ich istniejące wolumeny. |

Gdy na jednym hoście działa kilka stosów z tą samą usługą, wskaż jawnie stos będący właścicielem. CLI dopasowuje etykiety projektu i stosu oraz otwiera badany kontener po identyfikatorze. Brak docelowej bazy danych aplikacji kończy polecenie błędem. W przypadku zdalnego stosu otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Pełna dokumentacja: [CLI / Infrastruktura](./cli.md#infrastructure).

## Tryby awarii {#failure-modes}

| Objaw | Przyczyna | Rozwiązanie |
| ------- | ----- | --- |
| Aplikacja utknęła w stanie „waiting for infrastructure” | Krytyczna usługa jest niesprawna lub przekroczyła limit czasu | Sprawdź przez `omnitron infra status`; zwiększ `startupTimeout` |
| `omnitron infra up` zgłasza kolizję portów | Dwa stosy konkurują o ten sam port | Użyj `portOffsets` w ustawieniach stosu |
| Reconciler ciągle odtwarza kontener | Zmienił się obraz, ale pamięć podręczna jest nieaktualna | Wykonaj `docker pull` lub `omnitron infra reset` |
| Widmowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Phantom janitor obsługuje to automatycznie; uruchom ponownie po upływie okna retencji |
| Sprawdzenie kondycji (health check) przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa / niezgodność sieci Docker | Zweryfikuj, czy kontener znajduje się we właściwej sieci; sprawdź `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na sztywno w kodzie aplikacji.** Cały sens tego podsystemu polega na jej wstrzykiwaniu. Odczytuj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` przy kluczowych usługach.** Bez tego aplikacja uruchamia się przed osiągnięciem gotowości przez bazę danych i ulega gwałtownej awarii. Wartość domyślna to `true` — pozostaw ją.
- **Współdzielenie instancji `redis` między środowiskami dev i staging bez przesunięć baz (DB offsets).** Przestrzenie kluczy wchodzą w kolizję. Użyj `portOffsets` oraz `redisDbOffset`.
- **Używanie resetu kontenera do wyczyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Do zmiany zawartości bazy danych użyj jej własnej, zweryfikowanej procedury utrzymaniowej.
- **Umieszczanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj szablonu `${secret:X}`; demon odszyfrowuje wartość w momencie wstrzykiwania.
- **Omijanie mechanizmu rozpoznawania (resolver) i ręczne pisanie plików Docker Compose.** Rozbieżności względem `omnitron.config.ts` powodują ciągłe odtwarzanie kontenerów przez reconciler (thrashing).

## Gotowość przed aprowizacją {#readiness-before-provisioning}

Użyj `omnitron stack diagnose <project> <stack>` lub opcji **Stacks → Diagnose** przed uruchomieniem środowiska. Jest to operacja obserwacyjna, a nie próbne wykonanie (dry-run) hooków aplikacji. Rozwiązuje lokalny plan infrastruktury za pomocą tego samego mechanizmu (resolver) co aprowizacja, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i bucketów są zachowywane mimo jawnych nadpisań portów lub poświadczeń. Konfliktujące deklaracje dla tego samego kontenera powodują odrzucenie planu zamiast cichego wyboru specyfikacji pierwszej aplikacji. Nieprawidłowy preset usługi przerywa rozpoznawanie zamiast cofania się do innego starszego planu. Zobacz [Raporty gotowości w Console](./console.md#stacks), aby poznać zakres pokrycia, oraz [Kody wyjścia CLI](./cli.md#stack-management) pod kątem automatyzacji.

## Zobacz też {#see-also}

- [Konfiguracja](./configuration.md) — gdzie znajduje się `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — miejsce tego podsystemu w całości
