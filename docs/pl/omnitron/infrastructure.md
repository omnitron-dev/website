---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywne udostępnianie kontenerów Postgres, Redis, S3 i kontenerów niestandardowych."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "34ff68b3955845f2"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności
aplikacji**. Aplikacja deklaruje, czego potrzebuje (bazy danych Postgres,
instancji Redis, niestandardowego demona blockchain — czegokolwiek). Stos
będący właścicielem uruchamia brakujące usługi, rozwiązuje parametry połączenia i
wstrzykuje je podczas startu aplikacji. Alokacja węzła lub stos zarządzany
zewnętrznie korzysta z jawnych ustawień połączenia bez uruchamiania kolejnej
kopii tych usług.

Użyj [obszaru roboczego topologii](./topology.md), aby sprawdzić rozmieszczenia i powiązania.
Naprawa międzywęzłowa, rozmieszczanie uwzględniające zasoby oraz odzyskiwanie danych działają zgodnie z
[projektem płaszczyzny sterowania](./resilient-control-plane.md); samo uruchomienie kontenera
nie zapewnia tych gwarancji.

Zweryfikowano względem `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera odpowiedniego dostawcę dla każdego stosu
- `container-runtime.ts` — dostawca Docker
- `stack-infra-manager.ts` — cykl życia na poziomie stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — cykl życia współdzielonego ruchu przychodzącego hosta
- `host-ingress-config.ts` — konfiguracja bramy hosta
- `infrastructure-gate.ts` — bariera gotowości (blokuje start aplikacji, dopóki zależności nie są zdrowe)
- `phantom-endpoint-janitor.ts` — czyszczenie martwych rozwiązań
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
danych”; warstwa aplikacji mówi: „potrzebuję dostępu do bazy `main`
z tymi zmiennymi środowiskowymi”. Resolver łączy obie warstwy
w jedną całość.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności odpowiada na pytanie, czego potrzebuje aplikacja. Nie daje ono każdemu
węzłowi uprawnień do uruchomienia tej zależności ani do wykonania jej migracji. Pole
`infrastructureOwnership` stosu deklaruje tę odpowiedzialność:

| Tryb | Odpowiedzialność |
| ---- | ---------------- |
| `stack` (domyślny) | Stos scala wykryte wymagania z deklaracjami infrastruktury, uruchamia usługi i jest właścicielem ich migracji |
| `controller` | Wygenerowana lokalna alokacja węzła uruchamia aplikacje przy użyciu ustawień połączenia dostarczonych przez kontroler; jej `managedOrigin` identyfikuje źródłowy projekt/stos |
| `external` | Stos uruchamia aplikacje względem jawnie skonfigurowanych, istniejących usług; zewnętrzny operator odpowiada za uruchamianie i migracje |

Wygenerowane alokacje zawierają oba pola jednocześnie:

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

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego. Ponowne uruchomienie
jego alokacji węzła nie może ponownie interpretować wymagań aplikacji jako nowych
kontenerów `sample/deployed`, podstawiać domyślnych punktów końcowych bazy danych/Redis ani ponownie uruchamiać
migracji. Wygenerowana alokacja zachowuje rozwiązaną konfigurację aplikacji
oraz jej jawne powiązanie ze źródłem. Reguluje to etapy udostępniania i migracji
w Omnitron; hooki startowe należące do samej aplikacji nadal podlegają jej własnej
konfiguracji i muszą respektować tę samą politykę własności.

Tryby bez własności dotyczą wyłącznie lokalnych alokacji aplikacji, a nie zdalnego/klastrowego
stosu kontrolera. Odrzucają one deklaracje infrastruktury na poziomie stosu oraz
`serviceOverrides`, a także ignorują wartości domyślne ekosystemu należące do innych stosów;
połączenia aplikacji należy podać jawnie. Stos będący
właścicielem nadal może używać zewnętrznych nadpisań dla poszczególnych usług, gdy tylko część zależności
jest zewnętrzna. Diagnostyka własności odróżnia te przypadki od niedostępnego
demona Docker. Zewnętrzna gotowość pozostaje **nieznana** (`unknown`), dopóki osiągalność punktu końcowego,
dane uwierzytelniające i schemat nie zostaną zweryfikowane odpowiednimi kontrolami; pominięcie udostępniania
nie jest dowodem na to, że baza danych jest gotowa.

Odświeżenie własności może zwolnić przestarzałe monitory działające w procesie, gdy stos staje się
niebędący właścicielem. Nie zatrzymuje ono ani nie usuwa kontenerów, nie modyfikuje woluminów ani nie uruchamia migracji.
Starsza alokacja z `managedOrigin`, ale bez jawnego trybu własności, kończy się błędem typu fail-closed
do czasu migracji. Starszej, niepowiązanej wygenerowanej konfiguracji nie można zidentyfikować
na podstawie jej nazwy; wymaga ona zaudytowanego powiązania źródłowego i kompatybilnego środowiska uruchomieniowego. Nowy
generator nie naprawia wstecznie działających węzłów.

Zatrzymanie serwisowe za pomocą `--keep-infrastructure` zachowuje również trwałą
politykę zachowania zasobów. Przejrzany start z zachowaniem zasobów ponownie sprawdza istniejące zasoby
natywne bez udostępniania ani ponownego uruchamiania konfiguracji i migracji. Zwykłe uruchomienia
oraz autostart nie mogą obejść tej polityki. Postępuj zgodnie z [przeglądem startu z zachowaniem zasobów](./cli.md#restart-with-preserved-infrastructure)
podczas wznawiania zachowanego wydania; wybieraj osobno przejrzane uzgadnianie
tylko wtedy, gdy takie zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usługi {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda zdrowia (health probe) oraz ukończona konfiguracja usługi
to osobne fakty. Omnitron przechowuje wszystkie trzy. Preset z `postProvision` musi
zakończyć się powodzeniem, zanim infrastruktura osiągnie stan gotowości. Utworzenie bazy danych
PostgreSQL i wymaganych rozszerzeń oraz utworzenie zasobnika MinIO z wyłączonym dostępem
anonimowym to wymagane kroki konfiguracji. Częściowy sukces nie pozwala stosowi zgłosić
gotowości; diagnostyka wskazuje nieudaną deklarację.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status
<project> <stack>`, aby sprawdzić stan konfiguracji i jego przyczynę. Console wyświetla te same dowody
w widokach Containers oraz infrastruktury stosu. Kolumna stanu Docker pozostaje wynikiem
natywnej sondy; może wskazywać `healthy` obok nieudanej konfiguracji. `pending` oznacza, że konfiguracja
nie została ukończona, `ready` potwierdza ukończenie dla obserwowanej generacji kontenera,
a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji oznacza stan **niezweryfikowany**;
starszy demon lub samo natywne listowanie nie mogą udowodnić, że konfiguracja się powiodła. Gdy
lokalny demon jest niedostępny, `infra status` bez zakresu oznacza dane wyłącznie natywne.

Bez `--stack` inwentaryzacja obejmuje tę maszynę. Z `--stack example/dev`
kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne kontenery
na podstawie ich zarejestrowanych etykiet własności. W przypadku stosu zdalnego lub klastrowego odpowiedź
pochodzi z jego węzłów. Węzeł zgłaszający zero usług jest identyfikowany osobno
od węzła, który nie zgłosił swojej inwentaryzacji. Niepełne pokrycie międzywęzłowe zwraca
niezerowy kod wyjścia i zachowuje wiersze z odpowiadających węzłów. Jeśli kontroler
nie może rozwiązać żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym opóźnieniem (bounded backoff), dopóki pozwala na to natywny stan zdrowia. Nie
powoduje to restartu sprawnego pod innymi względami kontenera. Nowa tożsamość kontenera, czas
restartu lub zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie. Przekazanie
backendu zachowuje obserwacje; natywne odpytywanie nie może wymazać nieudanej konfiguracji. Starszy
backend nie egzekwuje tych nowych diagnostyk konfiguracji po wycofaniu wersji (rollback).

Niestandardowe hooki presetów muszą być idempotentne i rzucać wyjątek w przypadku niepowodzenia dowolnego wymaganego kroku.
Rozszerzenia PostgreSQL muszą istnieć w wybranym obrazie. Ponowne próby konfiguracji MinIO przywracają
`anonymous=none` nawet dla zasobnika utworzonego przez starszą konfigurację. Błędy konfiguracji
korzystają z diagnostyki Titan i maskują znane poświadczenia usług przed skróceniem tekstu.
Wynik gotowości infrastruktury nie potwierdza migracji schematów aplikacji,
usług zewnętrznych ani całościowej kondycji aplikacji; mają one osobne kontrole.

Natywny test regresyjny `node test/runtime/preset-readiness.mjs dist` (uruchamiany z
`apps/omnitron` po zbudowaniu) wymaga buforowanych obrazów presetów PostgreSQL i MinIO.
Tworzy on wyłącznie prywatne kontenery bez sieci ani opublikowanych portów, z ograniczonym
CPU/pamięcią oraz danymi w pamięci, a następnie usuwa dokładnie te same kontenery.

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

Dla każdego wpisu obsługiwane są dwie formy:

- **Skrót presetu** — `{ preset: 'postgres', config?: {...} }`. Rejestr
  presetów rozwija go do pełnego obiektu `IServiceRequirement`.
- **Pełne wymaganie** — bezpośredni obiekt `IServiceRequirement` dla
  usług niestandardowych.

### Wbudowane presety {#built-in-presets}

| Preset | Typ | Domyślne porty | Uwagi |
| ------ | --- | -------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | pamięć podręczna | `6379` | Konfigurowalna polityka `maxmemory` |
| `minio` | magazyn obiektów | `9000` (API), `9001` (konsola) | Zasobniki, limit (quota), publiczny/prywatny |
| `openresty` | brama | `8080` | Montuje `configDir`, Lua z przeładowaniem na gorąco |
| `tor` | demon | konfigurowalny | Obsługa usług ukrytych (hidden services) |

Presety są wersjonowane: podbicie wersji Omnitron może zmienić
domyślne ustawienia presetów, ale każdy projekt przypina własną konfigurację ekosystemu.

### Starszy format {#legacy-shape}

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

Nadal działa dla wstecznej kompatybilności, ale docelową, kanoniczną formą
jest ujednolicona mapa `services: { ... }`.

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

Resolver scala tę konfigurację z deklaracją na poziomie ekosystemu
i generuje wstrzykiwanie zmiennych środowiskowych dla danej aplikacji.

### Skróty logiczne {#shorthand-booleans}

| Deklaracja | Efekt |
| ---------- | ----- |
| `"database": true` | Automatycznie tworzy jedną bazę danych dla tej aplikacji we współdzielonym Postgresie; wstrzykuje `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Wskazówka dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest tylko `postgres`) |
| `"redis": true` | Automatycznie przydziela indeks bazy Redis we współdzielonym kontenerze Redis; wstrzykuje `REDIS_URL` |
| `"s3": true` | Domyślny zasobnik we współdzielonym MinIO (zbudowanym z dostarczonego pliku MinIO Dockerfile, chyba że przypięto przez `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany zasobnik z limitem (quota) |

Pola `database.dedicated` oraz `redis.dedicated` istnieją w interfejsie TypeScript z myślą o przyszłej kompatybilności, ale **nie są odczytywane** przez resolver — każda aplikacja w stosie współdzieli jeden kontener PostgreSQL (osobne bazy danych) oraz jeden kontener Redis (osobne indeksy DB). Użyj osobnego stosu lub jawnego hosta `serviceOverrides.external`, gdy aplikacja wymaga odizolowanego serwera.

### Infrastruktura niestandardowa {#custom-infrastructure}

Dla aplikacji wymagających infrastruktury wykraczającej poza presety zadeklaruj
pełny obiekt `IServiceRequirement` w `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — uniwersalny format {#iservicerequirement--the-universal-shape}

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

### Szablonowanie zmiennych środowiskowych {#env-variable-templating}

Wartości `env` obsługują trzy symbole zastępcze szablonu:

| Szablon | Rozwiązuje się do |
| ------- | ----------------- |
| `${host}` | Nazwa hosta / IP rozwiązana przez provisioner |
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

Aplikacja otrzymuje podczas startu dosłowne wartości `SEARCH_URL=http://localhost:9200` oraz
`SEARCH_API_KEY=<decrypted value>`.

### Tryby sieciowe {#network-modes}

Pole `networkMode` pozwala jednej deklaracji udostępniać zasoby inaczej w zależności od
środowiska:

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

Ustaw `networkMode` na poziomie stosu lub przez zmienną środowiskową;
resolver wybierze pasujący wariant.

## Przepływ udostępniania {#provisioning-flow}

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

**Bramka infrastruktury** (`infrastructure-gate.ts`) blokuje start
aplikacji, dopóki każda usługa z `critical: true` nie będzie zdrowa. Usługi niekrytyczne
działają na zasadzie best-effort.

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

Format `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — wyłącza udostępnianie, wskazuje na
  istniejący serwer.
- `docker: { ... }` — nadpisuje konfigurację Docker.
- `bareMetal: { ... }` — nadpisuje konfigurację bare-metal.
- `startupTimeout?: number` — nadpisuje limit czasu gotowości startowej (ms).
- `disabled: true` — całkowicie pomija tę usługę dla danego stosu.

Nadpisania mogą również dotyczyć konkretnej aplikacji przy użyciu kluczy
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Dostawca Docker {#docker-provider}

Docker jest domyślnym wyborem dla stosów `dev` / `test`. Dostawca:

1. Pobiera obraz (jeśli nie jest dostępny lokalnie).
2. Tworzy sieć kontenerów, jeśli jej brakuje.
3. Uruchamia kontener z zadeklarowanymi portami / wolumenami / zmiennymi środowiskowymi.
4. Odpytuje mechanizm healthcheck Dockera aż do osiągnięcia stanu zdrowego (lub upłynięcia `startupTimeout`).
5. Raportuje `ContainerState` do resolvera.

Cykl życia kontenerów podlega uzgadnianiu — dostawca okresowo
weryfikuje, czy zadeklarowane usługi odpowiadają działającym kontenerom.
Kontenery, których stan odbiega od deklaracji, są restartowane, a osierocone — usuwane.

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

Zauważ, że `volumes` jest **mapą** (`name → path | spec`), a nie tablicą,
natomiast zmienne środowiskowe kontenera konfiguruje się przez `environment` (a nie `env`).
Pola `privileged` / `capabilities` nie istnieją.

### Limity zasobów kontenera {#container-resource-limits}

`docker.resources` ma zastosowanie zarówno do kontenerów usług, jak i aplikacji Dockerowych
poprzez ten sam alokator:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Rozmiary pamięci wykorzystują binarne jednostki Dockera. Dodatni limit lub rezerwacja
pamięci RAM muszą wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać niezerowego
twardego limitu. Rezerwacja jest wartością docelową typu soft, a nie twardym ograniczeniem.
Wartość zero dla pamięci lub CPU usuwa dany limit; nie konfiguruje przestrzeni swap.
Wartości CPU muszą być skończone, nieujemne i dokładnie reprezentowalne w jednostkach
nano CPU. Zerowy rozmiar pamięci współdzielonej wybiera wartość domyślną Dockera.
Jeśli obecne jest pole najwyższego poziomu `docker.shmSize`, nadpisuje ono
`docker.resources.shmSize`.

Walidacja uruchamiana jest przed utworzeniem sieci, wolumenów lub kontenerów. Po utworzeniu
Omnitron sprawdza faktyczny `HostConfig` Dockera, w tym nadpisania przydziału CPU;
sama etykieta z pożądaną specyfikacją nie jest dowodem na to, że limity są egzekwowane.
Ta sama obserwacja bierze udział w uzgadnianiu infrastruktury oraz przejmowaniu przy przekazaniu (handoff adoption).

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów
bez przekazywania ich do Dockera. Uzgadnianie zgłasza teraz takie kontenery jako
wymagające ponownego utworzenia, włącznie z usługami stanowymi. Przed oknem serwisowym
sprawdź plan, nazwane wolumeny, przypięte wersje obrazów oraz rzeczywiste limity.
Przekazanie backendu musi odrzucać niedopasowaną infrastrukturę zamiast akceptować ją po cichu;
gdy wymagane jest ponowne utworzenie, należy spodziewać się nowych identyfikatorów
kontenerów zastępczych. Istniejące nazwane wolumeny są ponownie wykorzystywane, ale wymiana
kontenera przerywa działanie usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane wolumeny są tworzone na żądanie i przetrwają restarty
kontenera. Montowania typu bind odczytują ścieżki hosta bezpośrednio.

## Dostawca bare-metal {#bare-metal-provider}

Dla stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera)
zadeklaruj wskazówki aprowizacji bare-metal. Informują one Omnitron, jak
zainstalować / zlokalizować / zwalidować usługę na hoście docelowym:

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

Dla zewnętrznego hosta, którym nie zarządzasz, preferuj konfigurację
`serviceOverride` stosu z `external: { host, ports }` (patrz poniżej) —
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

Nie ma tu warstwy wykrywania usług (brak dostawcy `consul` / `k8s`) —
konfiguracja bare-metal opisuje instalację oraz układ na dysku.
Aktywne zewnętrzne endpointy są podłączane przez `serviceOverrides.external`.

### Śledzenie pakietów hosta {#tracking-host-packages}

Zadeklaruj zależności hosta w ramach wariantu bare-metal, który z nich korzysta. Na przykład usługa używająca systemowego proxy Tor może śledzić wydanie stabilne dla dystrybucji hosta.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Opcjonalne repozytorium HTTPS wybiera swój binarny kanał `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle z kluczem `Signed-By` o ograniczonym zakresie. Bez podanego repozytorium kandydata wybiera polityka APT hosta. Zależność systemd, taka jak `Requires=tor@default.service`, ustala kolejność usług i nie nakłada żadnych ograniczeń na wersję pakietu.

Polecenie `omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje zainstalowane oraz kandydujące wersje, blokady pakietów i niezgodności źródeł. Administratorzy mogą odczytać te same dane w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Aprowizacja stosu odświeża listy pakietów w nieuprzywilejowanym, prywatnym katalogu stanu APT o uprawnieniach `0700` przed rozwiązaniem wersji. Podgląd wymienia wszelkie nowe zależności przechodnie. Aprowizacja ponownie sprawdza wybór i odmawia usunięcia pakietów, obniżenia wersji, zmian w innych zainstalowanych pakietach ani zmiany zestawu zależności. Skrypty opiekunów pakietów mogą restartować usługi, dlatego aktualizację na produkcji należy przejrzeć w oknie serwisowym. Sprawdzenia pakietów uruchamiają się podczas inspekcji oraz aprowizacji. Jeśli potrzebujesz aktualizacji między wdrożeniami, skonfiguruj na hoście zaplanowaną konserwację poprawek.

W przypadku usług bare-metal dostarczanych jako zweryfikowane archiwa zamiast pakietów dystrybucyjnych zadeklaruj `binaryRelease` (`name`, `version`, `executables` oraz przypisane do architektur `archives[arch]` z polami `url`, `sha256` i opcjonalnym `directory`). Aprowizacja weryfikuje skrót archiwum i wypakowuje pliki wykonywalne do `/opt/omnitron/binaries/<name>/<version>` za pomocą hostowego weryfikatora Python 3.9+.

Dockerowy preset `tor` ma osobny cykl życia pakietów. Jego punkt wejścia oparty na Alpine 3.24 rozwiązuje pakiet Tor z gałęzi stabilnej przy starcie, również wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje bieżące binaria do czasu restartu. Inspekcję systemowego proxy oraz bramy onion należy przeprowadzać niezależnie.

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

Polecenia `omnitron infra status` / `omnitron infra ps` wypisują te informacje.

Stan zdrowia jest bieżącą sondą Dockera wyłącznie wtedy, gdy kontener ma status `running`.
Kontener zatrzymany, wstrzymany lub restartujący się raportuje swój status cyklu życia oraz `health: none`;
zapisana sonda Dockera z poprzedniego uruchomienia nie jest ponownie używana jako aktualny werdykt.
Pola `startedAt` oraz `healthCheck` (`{ completedAt, exitCode }`) są wypełniane w
`IStackInfraStatus['services'][name]` tylko wtedy, gdy kontener ma status `running`,
`exitCode` jest bezpieczną liczbą całkowitą, a porównanie z dokładnością do nanosekund potwierdza
`completedAt >= startedAt` — sondy z wcześniejszego wcielenia kontenera są
odrzucane nawet w obrębie tej samej milisekundy. `healthCheck` stanowi metadane diagnostyczne
dla ostatniej zakończonej natywnej sondy (oddzielne od zagregowanego `health` i może
powtarzać się w kolejnych odpytywaniach, dopóki nie zakończy się nowsza sonda). Dopuszczanie
w trybie preservation oraz `doctor` (`infra.health-probe`) wymuszają świeże natywne sondy:
zagregowany ciąg znaków `healthy` z Dockera nie wystarcza już, jeśli najnowszej zakończonej
sondy dla bieżącej pary `(containerId, startedAt)` brakuje, jest nieaktualna (domyślnie starsza niż
60 sekund lub `interval + timeout`) albo zakończyła się niepowodzeniem (`exitCode !== 0` lub
`failingStreak > 0`); kontrola wstępna preservation blokuje wtedy operację kodem `probe-unverified`.
Błędy zakończenia, zabicia przez OOM i ich przyczyny pozostają dostępne w polu `error`. Ten sam
odczyt zasila CLI, Console (**Not ready**) oraz topologię.

Po restarcie lokalnego demona Dockera zachowane kontenery z polityką `always`/`unless-stopped`,
które zakończyły się kodem `255`, są odzyskiwane automatycznie, gdy sąsiedni kontener zrestartował się
w ciągu dwóch minut, a przeładowana brama checkout weryfikuje swoje zamontowane drzewa
i bajty Lua względem workerów zastępczych (użyj `omnitron stack revalidate --checkout-restart`
lub `xec update revalidate`, aby połączyć ze starszymi backendami).

## Pętla uzgadniania {#reconcile-loop}

Wewnątrz demona działa okresowy uzgadniacz (reconciler):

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

Uzgadniacz uruchamia się co 30 s oraz na żądanie (`omnitron infra up` /
`infra down`).

### Stosowanie zmienionych deklaracji {#applying-changed-declarations}

Po ponownym odczytaniu konfiguracji projektu uruchomienie jego zatrzymanego lub
uszkodzonego stosu ponownie rozwiązuje bieżącą deklarację infrastruktury. Lokalny
menedżer oraz węzeł odbierający stosują ten plan tą samą ścieżką aprowizacji.
Istniejący obserwator jest wykorzystywany ponownie — jego pierwsza deklaracja nie
stanowi trwałej pamięci podręcznej. Uruchomienie już działającego stosu pozostaje
idempotentne i nie wdraża zmian konfiguracji.

Zmiana obrazu, środowiska, montowania, polecenia lub natywnego testu kondycji
przechodzi przez standardowe uzgadnianie specyfikacji. Odtwarzane są wyłącznie
kontenery objęte zmianą; niezmienione usługi zachowują swoje natywne tożsamości.
Nazwane wolumeny pozostają na miejscu. Zmiana konfiguracji bazy danych lub koszyka
unieważnia jej wcześniejszy wynik gotowości, nawet jeśli specyfikacja kontenera nie
uległa zmianie, a wymagana konfiguracja musi ponownie zakończyć się powodzeniem.
Zastąpienie kontenera może przerwać działanie danej usługi: zaplanuj tę przerwę
i zweryfikuj zgodność danych oraz schematu przed zastosowaniem zmienionej deklaracji.

Pełny kandydat jest rozwiązywany przed zastąpieniem poprzedniej definicji.
Wcześniejsze przeglądy kondycji, natywne uzgadnianie i czyszczenie punktów końcowych
są najpierw opróżniane (drain). Współbieżna aprowizacja, zatrzymanie, odświeżenie
własności lub przekazanie backendu nie mogą po cichu potwierdzić sprzecznej operacji
dla tego samego stosu. Nieudana ponowna próba zachowuje obserwatora oraz
zaakceptowany stan docelowy na potrzeby diagnostyki i ponowienia. Nieprawidłowe
rozwiązanie pozostawia poprzednią definicję nienaruszoną.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa jednak samego
kontenera ani jego danych. Jawne usunięcie nadal wymaga standardowej, zweryfikowanej
ścieżki zatrzymania dla zasobów należących do stosu. Odświeżenie własności
wyłącznie na potrzeby monitorowania również pozostaje oddzielne: nie może zmienić
specyfikacji zachowanego kontenera.

Po zbudowaniu uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
z katalogu `apps/omnitron`, aby przetestować natywną rekonfigurację, idempotentne
ponawianie oraz zweryfikowane zatrzymanie/uruchomienie z zachowanym znacznikiem
wolumenu. Zestaw testowy wykorzystuje dwa odizolowane kontenery z lokalnie
zapisanego obrazu `alpine:3.24`, nie publikuje żadnych portów i po weryfikacji
usuwa wyłącznie własne kontenery oraz tymczasowy wolumen.

### Zatrzymany przez Ciebie kontener wraca {#a-container-you-stopped-comes-back}

To gałąź logiki, z którą operatorzy stykają się jako pierwszą i którą łatwo pomylić
z czymś innym. **Zadeklarowana usługa, która nie działa, jest uruchamiana ponownie
w ciągu jednego cyklu** — do 30 sekund po zatrzymaniu `docker stop` wygląda na
cofnięte. Demon zapisuje w logu `Service not running — auto-restarting`.

Warto o tym wiedzieć, zanim spróbujesz odtworzyć awarię infrastruktury:
`docker stop sample-dev-redis` utrzymuje się tylko do następnego cyklu
uzgadniania, zamiast zatrzymać usługę na stałe. Własna wartość `RestartCount`
kontenera pozostaje równa `0` — to nie Docker go zrestartował — podczas gdy
`StartedAt` przesuwa się do przodu, co pozwala odróżnić to od polityki restartu
Dockera. Aby utrzymać usługę w stanie zatrzymanym, zatrzymaj ją za pomocą
`omnitron infra down` (co stanowi zadeklarowaną intencję, a nie dryf korygowany
przez uzgadniacz), albo uruchom jednorazowy kontener, którym demon nie zarządza.

### Kiedy przestaje próbować {#when-it-stops-trying}

Nieudany restart uruchamia wykładniczy backoff: 30 sekund, podwajane aż do limitu
15 minut. Odzyskiwanie działającego kontenera w stanie **unhealthy** korzysta
z tego samego opóźnienia i zlicza każdą próbę odtworzenia, w tym udane utworzenie,
którego nowy kontener nie osiągnął jeszcze stanu zdrowego. Stan `starting`, nieznana
kondycja oraz udane wywołanie utworzenia nie potwierdzają odzyskania sprawności.
Działający kontener zaobserwowany jako `healthy` (lub niedeklarujący natywnej
sondy), bez nieudanej wymaganej konfiguracji, zeruje opóźnienie. Backoff pozostaje
widoczny w logu diagnostycznym demona.

Odzyskiwanie kontenera w stanie unhealthy wymaga spełnienia wszystkich poniższych warunków:

- Różnych zakończonych niepowodzeniem sond Dockera dla tego samego pełnego
  identyfikatora kontenera oraz `StartedAt`; ponowne odczytanie jednego zapisanego
  wyniku nie liczy się jako kolejna awaria.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tego wadliwego
  wcielenia kontenera, z nową awarią w tym terminie lub po nim.
- Ostatniej sondy nie starszej niż 60 sekund, niedatowanej w przyszłości ani przed
  bieżącym uruchomieniem kontenera. Brakujące lub nieprawidłowe natywne dowody
  pozostawiają kontener na miejscu i logują powód oczekiwania na odzyskanie.
- Upływu opóźnienia ponownej próby oraz świeżej natywnej inspekcji bezpośrednio
  przed usunięciem. Odzyskany, zrestartowany lub zastąpiony kontener anuluje tę
  decyzję.

Własny stan `restarting` Dockera jest pozostawiany jego natywnej polityce restartu.
Automatyczne odzyskiwanie kondycji oraz standardowa aprowizacja używają tej samej
blokady mutacji na poziomie kontenera i oba procesy opróżniają się przed
przekazaniem własności monitorowania. Usunięty może zostać wyłącznie dokładny
natywny identyfikator z pasującymi etykietami alokacji Omnitron. Wyjście polecenia
sondy jest wykluczone z `healthCheck`; metadane zawierają wyłącznie czas
zakończenia oraz kod wyjścia, dzięki czemu wyjście polecenia nie może wyciec przez
to pole diagnostyczne.

Przekazanie backendu zachowuje natywne dowody awarii oraz opóźnienia ponownych
prób. Zaimportowanie starszej migawki rozpoczyna nowe okno potwierdzenia:
historyczne liczniki odpytywań nie mogą dowodzić odrębnych awarii. Wycofanie do
starszego backendu przywraca politykę odzyskiwania z tamtej wersji; nie zachowuje
nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływający okres
karencji, po zbudowaniu uruchom `node test/runtime/native-health-recovery.mjs dist`
z katalogu `apps/omnitron`. Test używa lokalnie zapisanego obrazu `alpine:3.24`
w jednym jednorazowym kontenerze z limitem 0.25 CPU, 32 MiB pamięci, bez sieci,
portów i wolumenów. Obserwuje faktyczną awarię i odzyskiwanie przez co najmniej
60 sekund, a następnie usuwa wyłącznie własny kontener.

## Porządkowanie osieroconych punktów końcowych {#phantom-endpoint-janitor}

Aplikacje, które ulegają awarii lub zostają usunięte, pozostawiają w magazynie
stanu nieaktualne wstrzyknięcia zmiennych środowiskowych. Mechanizm czyszczący
(phantom janitor) usuwa je:

- Punkty końcowe wskazywane wyłącznie przez usunięte aplikacje → oznaczane jako osierocone (phantom).
- Osierocone punkty końcowe starsze niż okno retencji są usuwane z magazynu stanu.
- Powiązane kontenery Dockera nie są usuwane, chyba że zostanie to wyraźnie
  zażądane (operator może chcieć zachować dane).

## Sekrety w infrastrukturze {#secrets-in-infrastructure}

Deklarowane przez `secrets` dla każdej usługi:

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

Ciąg przed `:` to nazwa logiczna używana w szablonach; `{ secret: 'X' }`
odwołuje się do klucza w zaszyfrowanym magazynie sekretów demona
(`omnitron secret set X ...`). Sekrety są rozwiązywane **w momencie wstrzykiwania**
— nigdy nie są zapisywane na dysku.

## Testy kondycji dla każdej usługi {#health-checks-per-service}

Test kondycji to pojedyncza rozróżnialna para `{ type, target }`, a nie zestaw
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

Cztery typy sond — `http`, `tcp`, `command` oraz `jsonrpc` (dla demonów JSON-RPC 2.0
i węzłów RPC). Bramka infrastruktury wykorzystuje je do decydowania, kiedy
zwolnić bramkę startową dla aplikacji zależnych.

### Ograniczone sondy JSON-RPC i prywatne konta sond {#bounded-jsonrpc-probes}

Testy kondycji JSON-RPC zachowują swoje dotychczasowe polecenie `CMD-SHELL` oraz
`containerSpecHash`, chyba że włączysz `boundedProbe: true` (jawne
`docker.healthCheck` zawsze ma pierwszeństwo). Przełączenie `boundedProbe` zmienia
niezmienny test kondycji Dockera i wymaga zweryfikowanego zastąpienia kontenera
w obu kierunkach (`--infrastructure preserve` odrzuca niezgodności specyfikacji):

- **Budżetowane limity czasu i bezpieczne flagi `curl`:** Wymaga zewnętrznego
  `timeout >= 2ms` Dockera (domyślnie `'10s'`). Omnitron rezerwuje całkowity czas
  transferu na poziomie 80% limitu Dockera, a limit czasu połączenia jako połowę
  tej wartości maksymalnie do `2s` (min. `1ms`; np. `10s` → `2s` na połączenie,
  `8s` dla `--max-time`) i uruchamia `curl -q -sf --globoff --noproxy '*'`
  (wyłączając `.curlrc`, serwery proxy oraz rozwijanie wzorców URL). Bez
  `requireResult` zastępuje zewnętrzną powłokę poleceniem
  `exec curl ... --output /dev/null`.
- **Ścisła walidacja JSON-RPC 2.0 (`requireResult: true`):** Wymaga
  `boundedProbe: true`, `curl` 8.4+ oraz `jq` wewnątrz kontenera. Ogranicza
  rozmiar odpowiedzi przez `--max-filesize 65536` (64 KiB) i weryfikuje kod
  wyjścia curl `0`, status HTTP `200` oraz pojedynczy obiekt JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, brak pola `error`, `has("result")`,
  `.result != null` — wartości `false` i `0` są poprawne — oraz skończone liczby).
  Brak `jq` powoduje niepowodzenie sondy; treść odpowiedzi i błędy parsowania są
  odrzucane, aby wyjście sondy nie mogło wyciec.
- **Poświadczenia sondy dostarczane ze skarbca (`probeNetrcFile` / `probeNetrcAuth`):**
  Aprowizuj lub rotuj poświadczenia poleceniem
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  które zapisuje `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (uprawnienia
  `0600` w katalogu `0700`). Zamontuj **katalog nadrzędny** wyłącznie do odczytu
  (`readonly: true`, nigdy jako bezpośrednie powiązanie pliku, które przypina
  stary i-węzeł podczas atomowych rotacji) w `docker.volumes`, następnie ustaw
  `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`,
  `boundedProbe: true` i pomiń wbudowane `auth`. Demony uwierzytelniane
  ciasteczkami wymagają niestandardowego `command` lub `docker.healthCheck`.

## Integracja z bramą API {#api-gateway-integration}

Gdy skonfigurowano `gateway` (preset lub konfigurację niestandardową), Omnitron
materializuje konfigurację OpenResty z Twojego `configDir` wraz z automatycznie
generowanymi mapami upstreamów (renderowanymi przez `gateway-render.ts` oraz
`presets/gateway-openresty.ts`).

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

Oznacza to, że proces Twojej aplikacji może zmieniać porty, a napisana przez
operatora konfiguracja nginx pozostaje niezmieniona — wygenerowana mapa upstreamów
zawsze wskazuje bieżącą lokalizację. Ustaw `GATEWAY_UPSTREAM_TRANSPORT=unix`, gdy
kierujesz ruch do lokalnych gniazd domeny Uniksa; Omnitron otwiera warunkowe reguły
zapory TCP na hoście tylko wtedy, gdy wymagają tego upstreamy TCP.

## Publiczny ingress zarządzany przez host {#host-owned-public-ingress}

Na wielodostępnych produkcyjnych hostach Linux usługa `OmnitronInfra` zarządza jednym publicznym kontenerem OpenResty niezależnie od stosów aplikacji oraz restartów demona. Kontener ma dedykowane etykiety `omnitron.host-ingress.*` i celowo pomija etykiety `omnitron.managed`, projektu oraz stosu, dzięki czemu zamykanie stosów i zwykłe polecenie `infra down` nigdy go nie wybierają. Stan oraz prywatne niezmienne migawki certyfikatów znajdują się w katalogu `~/.omnitron/host-ingress` (twórz kopie zapasowe z restrykcyjnymi uprawnieniami); publikacja używa flagi `--pull never` dla obrazu przypiętego skrótem `@sha256:...`, blokady `flock` systemu Linux oraz ograniczonych zasobów kontenera (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID-y, `64 MiB` tmpfs).

Skonfiguruj host jednorazowo (po skonfigurowaniu ustawienia są niezmienne; listener sterujący wiąże się wyłącznie z `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

Plik `host.json` określa `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` oraz `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` lub `{ "mode": "direct", "trustedCidrs": [] }`). Nieznane hosty HTTP oraz nieznane TLS SNI są odrzucane.

Aplikacje publikują trasy poprzez generacje compare-and-swap kluczowane pełną krotką właściciela `(project, stack, app)` (`expectedGeneration: null` wyłącznie przy pierwszej publikacji; upstreamy są ograniczone do literałów `127.0.0.1` lub `::1`; `maxBodyBytes` ma domyślną wartość `16 MiB` w zakresie `1–128 MiB`):

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status tylko do odczytu: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Weryfikacja dopuszczenia tylko do odczytu (własność, zarezerwowane porty, schemat, dopasowanie SAN/klucza certyfikatu; zgłasza `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Niezmienne przygotowanie (staging) + rzeczywiste `nginx -t` bez modyfikacji `current` (`nativeConfigValidated: true`, zwraca `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomowa publikacja dowiązania symbolicznego + potwierdzenie generacji przez loopback (obsługuje `preparedOwnerRevision` oraz początkowy `takeover` ze starszej konfiguracji) |
| `omnitron --json infra ingress remove <manifest>` | Usunięcie jednego właściciela `(project, stack, app)` przy zachowaniu pozostałych najemców w nienaruszonym stanie |
| `omnitron --json infra ingress restore <manifest>` | Wycofanie jednego właściciela do `fromGeneration` chronione przez `expectedGeneration` + `expectedOwnerRevision` bez wpływu na pozostałych najemców |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Wycofanie początkowego przekazania starszego originu o sekwencji 1, zanim dołączy drugi najemca |
| `omnitron --json infra ingress recover` | Dokończenie lub wycofanie przerwanego dziennika publikacji albo przejęcia po awarii |

Aby przełączyć jednego najemcę w tryb konserwacji podczas wdrożenia bez zakłócania pracy pozostałych najemców, zachowaj jego domeny, TLS oraz `reservedPorts`, a `locations` zastąp przez `[{ "path": "/", "deny": 503 }]` (zwraca `503`, `Retry-After: 60`, `Cache-Control: no-store`). W przypadku początkowej migracji z originu w sieci hosta zarządzanego przez aplikację podaj deskryptor `takeover` (`containerId`, `containerName`, `expectedLabels` oraz przypiętą sondę `certificateSha256` certyfikatu końcowego w formacie DER) przy pierwszym wywołaniu `validate`/`apply`; `stack start --infrastructure preserve --dry-run` śledzi zweryfikowanego poprzednika w polu `retainedIngress`. Pełne `stack stop` może teraz dokończyć usuwanie pierwotnego projektu po wycofaniu jego tras, weryfikując późniejszą generację serwującą, aktywne proxy hosta oraz tożsamość wycofanego poprzednika, jednocześnie blokując automatyczne odtworzenie podczas niepełnego zatrzymania. Zobacz [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Katalogi główne pamięci masowej i rezerwacje wsadowe {#storage-roots-and-batch-reservations}

Długotrwałe zadania powiększające lokalne woluminy lub obiektową pamięć masową MinIO mogą koordynować pojemność poprzez rezerwacje SQLite zarządzane przez kontroler zamiast konkurować o wolne miejsce na dysku. Zapisz lokalne dla instancji identyfikatory systemów plików (`device` + `inode`) dla obrazów VM, pamięci bazowej (backing) i katalogów roboczych (scratch) za pomocą `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (wartości początkowe można przekazać przez `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz `OMNITRON_STORAGE_SCRATCH_ROOT`, są one utrwalane w `SavedDaemonConfig.storageRoots` i nigdy nie są udostępniane w ustawieniach demona RPC). W zarządzanym demonie głównym ze skonfigurowanymi wirtualnymi katalogami głównymi pamięci te same katalogi aktywują również [ochronę rezerwy metryk kontrolera](./observability.md#metric-persistence-and-confirmation).

Dwie publiczne ścieżki podrzędne udostępniają wspólne funkcje pomocnicze do dopuszczania zadań i zarządzania budżetem:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — rezerwuje
  szczytowy przyrost na współdzielonych urządzeniach, limitach na punkt montowania
  oraz katalogach głównych VM/backing/scratch (uwzględniając `2x` przyrost dla
  `minio-data`), wysyła każdą partię na podstawie świeżej obserwacji
  (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`,
  `settleStorage`) i utrzymuje otwarte bilety pomiędzy restartami kontrolera.
  Przekaż `observedSettlement: true` w `StorageBatch`, aby wymagać dokładnej
  zgodności biletu w `submitStorage`/`settleStorage` oraz świeżej obserwacji po
  zapisie (`settleStorage({ ticket, outcome, snapshot })`) zgodnej z bieżącym
  właścicielem i topologią przed zwolnieniem pojemności (jeśli starszy kontroler
  pominie `observedSettlement: true` w zwróconej dzierżawie, `runStorageBatch`
  anuluje niewysłaną rezerwację i zwraca `{ state: 'reconcile', batch }` zamiast
  przechodzić do niechronionego zapisu). Po utracie odpowiedzi uzgodnij stan
  przez `OmnitronInfra.storageStatus` przed ponownym rozliczeniem lub wysłaniem.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — oblicza rezerwę na system plików (1/64
  pojemności ograniczoną do 1–8 GiB) oraz zapas zapisu MinIO (minimum 1% plus
  1 GiB dla części o nieznanym rozmiarze lub `2x` dla części o znanym
  rozmiarze). Widok **Kontenery → Sprawdź miejsce** w Console oraz polecenie
  `omnitron doctor --volumes-only` odczytują te same marginesy.

### Zaufane zadania pamięci masowej i ograniczony dziennik lokalny {#trusted-storage-jobs}

Dla zaufanych harmonogramów (schedulerów), które muszą przetrwać awarie workerów bez podwójnego wykonania ani przedwczesnego zwolnienia zarezerwowanej pojemności, połącz `openStorageJournal` z `bindStorageJob` (zobacz [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Przypięcie polityki (`StorageJobPolicy`)**: przypina `project`, `stack`,
  `job`, `expectedOwner`, maksymalnie `32` unikalne miejsca docelowe `(service, role)`
  (`role` z zakresu `'postgres-data' | 'postgres-wal' | 'minio-data'`, 64-znakowy
  szesnastkowy `containerId`, `startedAt`, bezwzględną ścieżkę `mount`, dodatnią
  wartość `maxBytes`) oraz opcjonalne `maxScratchBytes`. Każde przypięcie
  `'postgres-data'` wymaga odpowiadającego mu przypięcia `'postgres-wal'` dla tej
  samej usługi `service` (i odwrotnie).
- **Niezmienniki środowiska uruchomieniowego i systemu plików (`openStorageJournal`)**:
  ładuje `node:sqlite` leniwie i wymaga **POSIX + `node:sqlite` z
  `enableDefensive` oraz `StatementSync.prototype.iterate`** (przetestowana baza:
  **Node.js 24.13.0**). Ścieżka dziennika musi być kanoniczną ścieżką bez dowiązań
  symbolicznych wewnątrz katalogu `0700` należącego do `process.getuid()`, z
  pojedynczo dowiązanym plikiem `0600` (zalecane `umask 077`) i stabilnym
  32-bajtowym kluczem `integrityKey` przechowywanym poza SQLite (zerowanym przy
  `close()`). Przekaż `create: true` **jednorazowo** podczas udostępniania i
  pomijaj tę opcję przy zwykłych uruchomieniach. Wszystkie metadane i rekordy
  poszczególnych slotów są dopełniane do stałej szerokości oraz pieczętowane przez
  HMAC-SHA256, dzięki czemu końcowe aktualizacje nigdy nie powiększają bazy
  danych po osiągnięciu pojemności, a na dysku nie pojawiają się żadne jawne
  identyfikatory biznesowe, właściciele, punkty montowania ani skróty.
- **Ograniczona pojemność (`StorageJournalFullError`)**: `maxEntries` przyjmuje
  domyślnie `1024` identyfikatorów w całym cyklu życia (łącznie z wpisami
  rozliczonymi i wycofanymi). `store.capacity()` zwraca `{ limit, used, remaining,
  maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — przy `maxEntries = 1024`
  wartość `maxDatabaseBytes` wynosi `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` wynosi `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), a
  `quotaBytes` wynosi `25.75 MiB`. Wyczerpanie budżetu identyfikatorów lub limitu
  systemu plików rzuca `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Wykonanie a odzyskiwanie**: wywołuj `store.approve(approval)` wyłącznie dla
  nieznanej wcześniej autoryzowanej operacji, utrwal zwrócony `StorageJobKey` i
  uruchom `jobs.run(key.id)`. `run(id)` używa `observedSettlement: true`,
  weryfikuje bieżącego właściciela i potwierdzenie przed zużyciem jednorazowego
  trwałego roszczenia rozliczeniowego (zachowując możliwość rozliczenia, jeśli
  dostęp wygaśnie podczas końcowego odczytu potwierdzenia), i zwraca
  `{ state: 'reconcile', batch }` w przypadku dowolnego niepewnego wyniku. Po
  restarcie otwórz dziennik ponownie bez `create: true`, zweryfikuj
  `store.matchesApproval(reconstructed, savedKey)` i wywołaj
  `jobs.reconcile(savedKey.id)` — `reconcile` nigdy nie rezerwuje, nie wysyła
  ani nie wykonuje nowej pracy i nigdy nie wywołuje `approve()`.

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

Podczas migracji stosu ze starszej infrastruktury zarządzanej przez host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
działa po lokalnym gnieździe Unix jako jawny protokół powierniczy wykorzystujący
dwustronne pieczętowanie Ed25519 + X25519 ECDH-ES/A256GCM:

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron retained-bindings identity` | Wypisanie tożsamości klucza publicznego powiernika do dwustronnego pieczętowania |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Zatwierdzenie przejrzanego biletu starszego powiązania względem dokładnego skrótu deklaracji |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Zapieczętowanie lub zastosowanie zatwierdzonej kapsuły powiązania do nowego pliku wyjściowego |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Odwołanie wcześniej zatwierdzonego biletu powiązania |

## Interfejs CLI {#cli-surface}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron infra up` | Uruchomienie i udostępnienie całej infrastruktury |
| `omnitron infra down` | Zatrzymanie i usunięcie zarządzanych samodzielnych kontenerów po ich zaobserwowanych identyfikatorach Docker. Ich woluminy zostają zachowane. Starsza flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentaryzacja lokalnego hosta lub zaobserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzenie logów kontenera |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwarcie powłoki PostgreSQL lokalnego stosu lub jednorazowe wykonanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwarcie powłoki Redis lokalnego stosu lub wykonanie polecenia Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Przegląd, wykonanie lub inspekcja migracji dla zarejestrowanego stosu (w tym przygotowanych lokalnych migracji wydania z `--release --ledger`) albo uruchomienie samodzielnych skryptów migracji obszaru roboczego w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtworzenie zarządzanych samodzielnych kontenerów z ponownym użyciem istniejących woluminów. |

Gdy kilka stosów ma na jednym hoście tę samą usługę, wskaż jawnie stos będący właścicielem. CLI dopasowuje etykiety projektu oraz stosu i otwiera wskazany kontener po identyfikatorze. Brak przypisanej bazy danych aplikacji kończy polecenie błędem. Dla zdalnego stosu otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Pełna dokumentacja: [CLI / Infrastruktura](./cli.md#infrastructure).

## Tryby awarii {#failure-modes}

| Objaw | Przyczyna | Rozwiązanie |
| ------- | ----- | --- |
| Aplikacja utknęła w stanie „waiting for infrastructure” | Krytyczna usługa jest niezdrowa lub przekracza limit czasu | Sprawdź za pomocą `omnitron infra status`; zwiększ `startupTimeout` |
| `omnitron infra up` zgłasza kolizję portów | Dwa stosy rywalizują o ten sam port | Użyj `portOffsets` w ustawieniach stosu |
| Reconciler ciągle odtwarza kontener | Obraz uległ zmianie, ale pamięć podręczna jest nieaktualna | Uruchom `docker pull` lub `omnitron infra reset` |
| Widmowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Phantom janitor obsługuje to automatycznie; uruchom ponownie po upływie okna retencji |
| Test kondycji (health check) przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa lub niezgodność sieci Docker | Zweryfikuj, czy kontener znajduje się we właściwej sieci; sprawdź `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na stałe w kodzie aplikacji.** Cały sens tego
  podsystemu polega na jej wstrzykiwaniu. Odczytuj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` w kluczowych usługach.** Bez tego
  aplikacja uruchamia się przed osiągnięciem gotowości przez bazę danych i kończy
  pracę awarią. Wartość domyślna to `true`; pozostaw ją bez zmian.
- **Współdzielenie instancji `redis` między środowiskiem dev i staging bez przesunięć
  baz danych.** Przestrzenie kluczy kolidują ze sobą. Użyj `portOffsets` oraz
  `redisDbOffset`.
- **Używanie resetu kontenera do czyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Aby zmienić zawartość bazy danych, skorzystaj z jej własnej, zatwierdzonej procedury konserwacyjnej.
- **Osadzanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj
  szablonu `${secret:X}`; demon odszyfrowuje je w momencie wstrzykiwania.
- **Omijanie resolvera i ręczne pisanie konfiguracji Docker Compose.**
  Rozbieżności względem `omnitron.config.ts` powodują ciągłe, jałowe próby uzgadniania stanu przez reconciler.

## Gotowość przed provisioningiem {#readiness-before-provisioning}

Użyj `omnitron stack diagnose <project> <stack>` lub **Stacks → Diagnose** przed
uruchomieniem środowiska. Jest to operacja obserwacji, a nie próbne wykonanie
hooków aplikacji. Rozwiązuje ona lokalny plan infrastruktury za pomocą tego samego
resolvera co provisioning, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i bucketów są zachowywane
mimo jawnego nadpisania portów lub danych uwierzytelniających. Sprzeczne deklaracje dla
tego samego kontenera powodują odrzucenie planu zamiast cichego wyboru specyfikacji pierwszej
aplikacji. Nieprawidłowy preset usługi powoduje błąd rozwiązywania planu zamiast wycofania się
do innego starszego planu. Zobacz [raporty gotowości Console](./console.md#stacks), aby poznać zakres
weryfikacji, oraz [kody wyjścia CLI](./cli.md#stack-management) na potrzeby automatyzacji.

## Zobacz też {#see-also}

- [Konfiguracja](./configuration.md) — gdzie znajduje się `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — miejsce tego podsystemu w całości
