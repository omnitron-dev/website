---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywna aprowizacja Postgres / Redis / S3 oraz własnych kontenerów."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności Twoich aplikacji**. Aplikacja deklaruje, czego potrzebuje (bazy danych Postgres, instancji Redis, niestandardowego demona blockchain — czegokolwiek). Stos będący właścicielem aprowizuje brakujące usługi, rozwiązuje parametry połączenia i wstrzykuje je przy starcie aplikacji. Alokacja węzła lub stos zarządzany zewnętrznie korzysta z jawnych ustawień połączenia bez aprowizowania kolejnej kopii tych usług.

Użyj [obszaru roboczego topologii](./topology.md), aby sprawdzić rozmieszczenie i powiązania. Naprawa między węzłami, rozmieszczanie uwzględniające zasoby oraz odzyskiwanie danych działają zgodnie z [projektem płaszczyzny sterowania](./resilient-control-plane.md); sama aprowizacja kontenera nie zapewnia tych gwarancji.

Zweryfikowano względem `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera odpowiedniego dostawcę dla każdego stosu
- `container-runtime.ts` — dostawca Docker
- `stack-infra-manager.ts` — cykl życia dla pojedynczego stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — cykl życia współdzielonego ingressu hosta
- `host-ingress-config.ts` — konfiguracja bramy hosta
- `infrastructure-gate.ts` — bariera gotowości (blokuje start aplikacji, dopóki zależności nie będą sprawne)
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

Warstwa ekosystemu mówi: „uruchamiamy Postgres na porcie 5432 z tymi bazami danych”; warstwa aplikacji mówi: „potrzebuję dostępu do bazy `main` z tymi zmiennymi środowiskowymi”. Resolver łączy obie warstwy w całość.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności odpowiada na pytanie, czego potrzebuje aplikacja. Nie daje ono jednak każdemu węzłowi uprawnień do aprowizowania tej zależności ani uruchamiania jej migracji. Pole `infrastructureOwnership` stosu deklaruje tę odpowiedzialność:

| Tryb | Odpowiedzialność |
| --- | --- |
| `stack` (domyślny) | Stos scala wykryte wymagania z deklaracjami infrastruktury, aprowizuje usługi i odpowiada za ich migracje |
| `controller` | Wygenerowana lokalna alokacja węzła uruchamia aplikacje przy użyciu ustawień połączenia dostarczonych przez kontroler; jej `managedOrigin` identyfikuje projekt/stos źródłowy |
| `external` | Stos uruchamia aplikacje względem jawnie skonfigurowanych istniejących usług; zewnętrzny operator odpowiada za aprowizację i migracje |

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

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego. Ponowne uruchomienie jego alokacji węzła nie może ponownie interpretować wymagań aplikacji jako nowych kontenerów `sample/deployed`, podstawiać domyślnych endpointów bazy danych/Redis ani ponownie uruchamiać migracji. Wygenerowana alokacja zachowuje rozwiązaną konfigurację aplikacji oraz swoje jawne powiązanie ze źródłem. Reguluje to etapy aprowizacji i migracji w Omnitron; hooki startowe należące do aplikacji nadal podlegają własnej konfiguracji aplikacji i muszą przestrzegać tej samej polityki własności.

Tryby niebędące właścicielem mają zastosowanie wyłącznie do lokalnych alokacji aplikacji, a nie do zdalnego/klastrowego stosu kontrolera. Odrzucają deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także ignorują ustawienia domyślne ekosystemu należące do innych stosów; połączenia aplikacji należy podać jawnie. Stos będący właścicielem nadal może używać zewnętrznych nadpisań dla poszczególnych usług, gdy tylko część zależności jest zewnętrzna. Diagnostyka własności odróżnia te przypadki od niedostępnego demona Docker. Zewnętrzna gotowość pozostaje **nieznana**, dopóki osiągalność endpointu, poświadczenia i schemat nie zostaną zweryfikowane odpowiednimi sprawdzeniami; pominięcie aprowizacji nie jest dowodem na to, że baza danych jest gotowa.

Odświeżenie własności może zwolnić przestarzałe monitory działające w procesie, gdy stos przestaje być właścicielem. Nie zatrzymuje ono ani nie usuwa kontenerów, nie zmienia wolumenów ani nie uruchamia migracji. Starsza alokacja z `managedOrigin`, ale bez jawnego trybu własności, kończy się bezpiecznym błędem (fail-closed) do czasu migracji. Starsza, niepowiązana wygenerowana konfiguracja nie może zostać zidentyfikowana na podstawie samej nazwy; wymaga poddanego audytowi powiązania źródłowego i kompatybilnego środowiska uruchomieniowego. Nowy generator nie naprawia wstecznie działających węzłów.

Zatrzymanie konserwacyjne z flagą `--keep-infrastructure` również zachowuje trwałą politykę zachowania zasobów. Przejrzany start z zachowaniem infrastruktury ponownie sprawdza istniejące zasoby natywne bez aprowizowania ani ponownego uruchamiania konfiguracji wstępnej i migracji. Zwykłe uruchomienia oraz autostart nie mogą obejść tej polityki. Postępuj zgodnie z [przeglądem startu z zachowaniem infrastruktury](./cli.md#restart-with-preserved-infrastructure) podczas wznawiania zachowanego wydania; wybierz osobno przejrzane uzgadnianie tylko wtedy, gdy te zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usług {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda kondycji oraz ukończona konfiguracja usługi to trzy odrębne fakty. Omnitron zachowuje wszystkie trzy. Preset z `postProvision` musi zakończyć się powodzeniem, zanim infrastruktura stanie się gotowa. Utworzenie bazy danych PostgreSQL i wymaganych rozszerzeń oraz utworzenie bucketa MinIO z wyłączonym dostępem anonimowym to wymagana konfiguracja. Częściowy sukces nie pozwala stosowi zgłosić gotowości; diagnostyka wskazuje nieudaną deklarację.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status <project> <stack>`, aby zobaczyć stan konfiguracji i jego przyczynę. Console pokazuje te same dowody w sekcjach Containers oraz infrastruktury stosu. Kolumna kondycji Dockera pozostaje wynikiem natywnej sondy; może wskazywać `healthy` obok nieudanej konfiguracji. Status `pending` oznacza, że konfiguracja nie została ukończona, `ready` potwierdza ukończenie dla obserwowanej generacji kontenera, a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji jest oznaczany jako **niezweryfikowany**; starszy demon lub samo natywne listowanie nie mogą udowodnić, że konfiguracja zakończyła się powodzeniem. Gdy lokalny demon jest niedostępny, nieograniczone polecenie `infra status` oznacza dane pochodzące wyłącznie z warstwy natywnej.

Bez flagi `--stack` inwentaryzacja obejmuje tę maszynę. Z flagą `--stack example/dev` kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne kontenery według ich zarejestrowanych etykiet własności. W przypadku stosu zdalnego lub klastrowego odpowiedź pochodzi z jego węzłów. Węzeł zgłaszający zero usług jest identyfikowany oddzielnie od węzła, który nie zgłosił swojej inwentaryzacji. Niepełne pokrycie per węzeł zwraca niezerowy kod wyjścia i zachowuje wiersze z odpowiadających węzłów. Jeśli kontroler nie może rozwiązać żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym wycofywaniem (bounded backoff), dopóki pozwala na to natywna kondycja. Nie powoduje to restartu sprawnego pod innymi względami kontenera. Nowa tożsamość kontenera, czas restartu lub zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie. Przekazanie backendu zachowuje obserwacje; natywne odpytywanie nie może wymazać nieudanej konfiguracji. Starszy backend nie egzekwuje tych nowych mechanizmów diagnostyki konfiguracji po wycofaniu wersji.

Niestandardowe hooki presetów muszą być idempotentne i rzucać wyjątek przy niepowodzeniu dowolnego wymaganego kroku. Rozszerzenia PostgreSQL muszą istnieć w wybranym obrazie. Ponowne próby konfiguracji MinIO przywracają `anonymous=none` nawet dla bucketa utworzonego przez starszą konfigurację. Błędy konfiguracji wykorzystują diagnostykę Titan i redagują znane poświadczenia usług przed skróceniem tekstu. Wynik gotowości infrastruktury nie poświadcza migracji schematu aplikacji, usług zewnętrznych ani kompleksowej kondycji aplikacji; mają one osobne sprawdzenia.

Natywny test regresji `node test/runtime/preset-readiness.mjs dist` (uruchamiany z `apps/omnitron` po zbudowaniu) wymaga zapisanych w pamięci podręcznej obrazów presetów PostgreSQL i MinIO. Tworzy on wyłącznie prywatne kontenery bez sieci i bez opublikowanych portów, z ograniczonym użyciem CPU/pamięci oraz danymi przechowywanymi w pamięci, a następnie usuwa dokładnie te kontenery.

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

Obsługiwane są dwie formy na jeden wpis:

- **Skrót presetu** — `{ preset: 'postgres', config?: {...} }`. Rejestr presetów rozwija go do pełnego obiektu `IServiceRequirement`.
- **Pełne wymaganie** — bezpośredni obiekt `IServiceRequirement` dla niestandardowych usług.

### Wbudowane presety {#built-in-presets}

| Preset | Typ | Domyślne porty | Uwagi |
| ------ | --- | -------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | pamięć podręczna | `6379` | Konfigurowalna polityka `maxmemory` |
| `minio` | magazyn | `9000` (API), `9001` (konsola) | Buckety, limity, publiczny/prywatny |
| `openresty` | brama | `8080` | Montuje `configDir`, Lua z przeładowywaniem na gorąco |
| `tor` | demon | konfigurowalne | Obsługa usług ukrytych |

Presety są wersjonowane: podbicie wersji omnitron może zmienić domyślne ustawienia presetów, ale każdy projekt przypina własną konfigurację ekosystemu.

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

Nadal działa dla zachowania kompatybilności wstecznej, ale ujednolicona mapa `services: { ... }` jest kanoniczną formą na przyszłość.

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

Resolver scala to z deklaracją na poziomie ekosystemu i tworzy wstrzykiwanie zmiennych środowiskowych dla danej aplikacji.

### Skrócone wartości logiczne {#shorthand-booleans}

| Deklaracja | Efekt |
| ---------- | ----- |
| `"database": true` | Automatycznie tworzy jedną bazę danych dla tej aplikacji we współdzielonym Postgres; wstrzykuje `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Wskazówka dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest tylko `postgres`) |
| `"redis": true` | Automatycznie przydziela indeks bazy Redis we współdzielonym kontenerze Redis; wstrzykuje `REDIS_URL` |
| `"s3": true` | Domyślny bucket we współdzielonym MinIO (zbudowanym z dostarczonego pliku Dockerfile MinIO, chyba że obraz zostanie przypięty przez `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany bucket z limitem przestrzeni |

`database.dedicated` i `redis.dedicated` istnieją w interfejsie TypeScript dla przyszłej kompatybilności, ale **nie są odczytywane** przez resolver — każda aplikacja w stosie współdzieli jeden kontener PostgreSQL (osobne bazy danych) oraz jeden kontener Redis (osobne indeksy DB). Użyj osobnego stosu lub jawnego hosta `serviceOverrides.external`, gdy aplikacja wymaga izolowanego serwera.

### Niestandardowa infrastruktura {#custom-infrastructure}

Dla aplikacji, które potrzebują infrastruktury wykraczającej poza presety, zadeklaruj pełny obiekt `IServiceRequirement` w `infrastructure: { <name>: {...} }`.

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

### Szablony zmiennych środowiskowych {#env-variable-templating}

Wartości `env` obsługują trzy symbole zastępcze szablonów:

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

Aplikacja otrzymuje przy starcie dosłowne wartości `SEARCH_URL=http://localhost:9200` oraz `SEARCH_API_KEY=<decrypted value>`.

### Tryby sieciowe {#network-modes}

`networkMode` pozwala jednej deklaracji aprowizować się różnie w zależności od środowiska:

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

Ustaw `networkMode` na poziomie stosu lub przez zmienną środowiskową; resolver wybiera pasujący wariant.

## Przepływ aprowizacji {#provisioning-flow}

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

**Brama infrastruktury** (`infrastructure-gate.ts`) blokuje start aplikacji, dopóki każda usługa z `critical: true` nie będzie sprawna. Usługi niekrytyczne działają w trybie best-effort.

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

Struktura `IServiceOverride`:

- `external: { host, ports }` — wyłącza aprowizację, wskazuje na istniejący serwer.
- `docker: { ... }` — nadpisuje konfigurację Docker.
- `bareMetal: { ... }` — nadpisuje konfigurację bare-metal.
- `disabled: true` — całkowicie pomija tę usługę dla tego stosu.

Nadpisania mogą być również ograniczone do konkretnej aplikacji za pomocą kluczy `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Dostawca Docker {#docker-provider}

Docker jest domyślnym rozwiązaniem dla stosów `dev` / `test`. Dostawca:

1. Pobiera obraz (jeśli nie istnieje lokalnie).
2. Tworzy sieć kontenerów, jeśli jej brakuje.
3. Uruchamia kontener z zadeklarowanymi portami, wolumenami i zmiennymi środowiskowymi.
4. Odpytuje kontrolę kondycji (healthcheck) Dockera do momentu osiągnięcia stanu healthy (lub upłynięcia `startupTimeout`).
5. Raportuje `ContainerState` do resolvera.

Cykl życia kontenerów podlega uzgadnianiu (reconciliation) — dostawca okresowo
weryfikuje, czy zadeklarowane usługi odpowiadają uruchomionym kontenerom. Kontenery
z wykrytym dryfem konfiguracji są restartowane, a osierocone są usuwane.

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

Zauważ, że `volumes` to **mapa** (`name → path | spec`), a nie tablica,
a zmienne środowiskowe kontenera to `environment` (nie `env`). Brak pola
`privileged` oraz `capabilities`.

### Limity zasobów kontenera {#container-resource-limits}

`docker.resources` ma zastosowanie do kontenerów usług oraz aplikacji Docker za
pośrednictwem tego samego alokatora:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Rozmiary pamięci wykorzystują binarne jednostki Dockera. Dodatni limit lub rezerwacja
pamięci RAM muszą wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać
niezerowego twardego limitu. Rezerwacja stanowi miękki cel, a nie twarde
ograniczenie. Wartość zero dla pamięci lub CPU znosi dany limit; nie konfiguruje
przestrzeni swap. Wartości CPU muszą być skończone, nieujemne i dokładnie
reprezentowalne w jednostkach nano-CPU. Zerowy rozmiar pamięci współdzielonej
wybiera wartość domyślną Dockera. Najwyższego poziomu pole `docker.shmSize`,
jeśli występuje, nadpisuje `docker.resources.shmSize`.

Walidacja wykonywana jest przed utworzeniem sieci, wolumenów lub kontenerów.
Po utworzeniu Omnitron sprawdza rzeczywistą konfigurację `HostConfig` Dockera,
w tym nadpisania przydziału CPU (CPU-quota); sama etykieta z pożądaną specyfikacją
nie jest dowodem na to, że limity są egzekwowane. Ta sama obserwacja bierze
udział w uzgadnianiu infrastruktury oraz przejmowaniu podczas przekazania (handoff).

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów
bez przekazywania ich do Dockera. Uzgadnianie zgłasza teraz takie kontenery jako
wymagające ponownego utworzenia, włącznie z usługami stanowymi. Przed oknem
serwisowym sprawdź plan, nazwane wolumeny, przypięcia obrazów (image pins) oraz
rzeczywiste limity. Przekazanie backendu (handoff) musi odrzucać niezgodną
infrastrukturę zamiast po cichu ją akceptować; gdy wymagane jest ponowne
utworzenie, oczekiwane są identyfikatory nowych kontenerów zastępczych. Istniejące
nazwane wolumeny są ponownie wykorzystywane, ale wymiana kontenera przerywa
działanie usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane wolumeny są tworzone na żądanie i przetrwają restarty
kontenerów. Montowania typu bind (bind mounts) odczytują ścieżki na hoście dosłownie.

## Dostawca bare-metal {#bare-metal-provider}

Dla stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera) zadeklaruj
wskazówki aprowizacji bare-metal. Informują one Omnitron, jak zainstalować,
zlokalizować i zweryfikować usługę na docelowym hoście:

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

W przypadku zewnętrznego hosta, którym nie zarządzasz, preferuj konfigurację
`serviceOverride` na poziomie stosu z `external: { host, ports }` (zobacz poniżej) —
wyłącza to aprowizację i jedynie zestawia połączenie.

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
konfiguracja bare-metal opisuje instalację oraz układ na dysku. Aktywne
punkty końcowe usług zewnętrznych są podłączane przez `serviceOverrides.external`.

### Śledzenie pakietów hosta {#tracking-host-packages}

Zadeklaruj zależności hosta w ramach wariantu bare-metal, który z nich korzysta. Na przykład usługa wykorzystująca systemowe proxy Tor może śledzić stabilne wydanie dla dystrybucji hosta.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Opcjonalne repozytorium HTTPS wybiera kanał binarny `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle z kluczem ograniczonym zakresem `Signed-By`. Bez repozytorium kandydata wybiera polityka APT hosta. Zależność systemd taka jak `Requires=tor@default.service` ustala kolejność uruchamiania usług i nie nakłada ograniczeń na wersję pakietu.

Polecenie `omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje zainstalowane oraz kandydujące wersje, blokady pakietów (package holds) i niezgodności źródeł. Administratorzy mogą przeglądać te same dane w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Aprowizacja stosu odświeża listy pakietów w nieuprzywilejowanym, prywatnym katalogu stanu APT o uprawnieniach `0700` przed rozwiązaniem wersji. Podgląd wypisuje wszelkie nowe zależności przechodnie. Aprowizacja ponownie sprawdza wybór i odrzuca usunięcia, obniżenia wersji (downgrades), zmiany w innych zainstalowanych pakietach oraz zmieniony zestaw zależności. Skrypty opiekunów pakietów mogą restartować usługi, więc aktualizację na działającym systemie należy przejrzeć w ramach okna serwisowego. Kontrole pakietów uruchamiają się podczas inspekcji oraz aprowizacji. Jeśli potrzebujesz aktualizacji pomiędzy wdrożeniami, skonfiguruj na hoście harmonogram konserwacji poprawek.

Dla usług bare-metal dostarczanych jako zweryfikowane archiwa zamiast pakietów dystrybucyjnych zadeklaruj `binaryRelease` (`name`, `version`, `executables` oraz dla poszczególnych architektur `archives[arch]` z polami `url`, `sha256` i opcjonalnym `directory`). Aprowizacja weryfikuje skrót archiwum i rozpakowuje pliki wykonywalne do katalogu `/opt/omnitron/binaries/<name>/<version>` za pomocą weryfikatora Python 3.9+ na hoście.

Preset `tor` dla Dockera ma osobny cykl życia pakietów. Jego punkt wejścia oparty na Alpine 3.24 rozwiązuje pakiet Tor z gałęzi stabilnej podczas uruchamiania, także wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje bieżące pliki binarne aż do restartu. Inspekcję systemowego proxy oraz bramy onion przeprowadzaj niezależnie.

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

Stan kondycji jest bieżącą sondą Dockera wyłącznie wtedy, gdy kontener znajduje
się w stanie `running`. Kontener zatrzymany, wstrzymany lub restartujący się
raportuje swój status cyklu życia oraz `health: none`; zapisana przez Dockera
sonda z poprzedniego uruchomienia nie jest ponownie używana jako aktualny werdykt.
Pola `startedAt` oraz `healthCheck` (`{ completedAt, exitCode }`) w
`IStackInfraStatus['services'][name]` są wypełniane tylko wtedy, gdy kontener ma
status `running`, `exitCode` jest bezpieczną liczbą całkowitą (safe integer),
a porównanie z dokładnością nanosekundową potwierdza `completedAt >= startedAt` —
sondy z wcześniejszej inkarnacji kontenera są odrzucane nawet w obrębie tej samej
milisekundy. `healthCheck` to metadane diagnostyczne dla ostatniej ukończonej
natywnej sondy (odrębne od zagregowanego `health`, mogące powtarzać się między
odpytaniami, dopóki nie zakończy się nowsza sonda). Dopuszczanie do zachowania
stanu (preservation admission) oraz `doctor` (`infra.health-probe`) wymagają
świeżych natywnych sond: sam zagregowany ciąg znaków `healthy` z Dockera nie
wystarcza już, jeśli najnowsza ukończona sonda dla bieżącej pary
`(containerId, startedAt)` nie istnieje, jest przestarzała (domyślnie starsza niż
60 sekund lub `interval + timeout`) albo zakończyła się niepowodzeniem (`exitCode !== 0`
lub `failingStreak > 0`); wstępna weryfikacja zachowania stanu blokuje operację
kodem `probe-unverified`. Błędy zakończenia, zabicia przez OOM oraz ich przyczyny
pozostają dostępne w polu `error`. Ten sam odczyt zasila CLI, Console (**Not ready**)
oraz topologię.

Po restarcie lokalnego demona Dockera zachowane kontenery o polityce `always`/`unless-stopped`,
które zakończyły działanie z kodem `255`, są automatycznie odzyskiwane, jeśli
kontener sąsiedni zrestartował się w ciągu dwóch minut, a przeładowana brama
checkout weryfikuje swoje zamontowane drzewa i bajty Lua względem zastępczych
workerów (użyj `omnitron stack revalidate --checkout-restart` lub
`xec update revalidate`, aby obsłużyć starsze backendy).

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

Uzgadniacz uruchamia się co 30 s, a także na żądanie (`omnitron infra up` /
`infra down`).

### Stosowanie zmienionych deklaracji {#applying-changed-declarations}

Po ponownym odczytaniu konfiguracji projektu uruchomienie zatrzymanego lub uszkodzonego stosu
ponownie rozwiązuje bieżącą deklarację infrastruktury. Lokalny menedżer oraz
węzeł odbierający stosują ten plan przez tę samą ścieżkę aprowizacji. Istniejący
obserwator jest używany ponownie — jego pierwsza deklaracja nie jest trwałym buforem. Uruchomienie
już działającego stosu pozostaje idempotentne i nie wdraża zmian konfiguracji.

Zmieniony obraz, środowisko, punkt montowania, polecenie lub natywny test kondycji (health check) przechodzą
standardowe uzgadnianie specyfikacji. Odtwarzane są wyłącznie kontenery, których dotyczy zmiana;
niezmienione usługi zachowują swoje natywne tożsamości. Wolumeny nazwane pozostają na miejscu.
Zmiana konfiguracji bazy danych lub zasobnika (bucket) unieważnia jej poprzedni wynik gotowości, nawet
jeśli specyfikacja kontenera nie uległa zmianie, a wymagana konfiguracja musi ponownie zakończyć się powodzeniem.
Wymiana kontenera może spowodować przerwę w działaniu danej usługi: zaplanuj tę przerwę
i zweryfikuj zgodność danych oraz schematu przed zastosowaniem zmienionej deklaracji.

Kompletny kandydat jest rozwiązywany przed zastąpieniem poprzedniej definicji.
Wcześniejsze przeglądy kondycji, natywne uzgadnianie oraz czyszczenie punktów końcowych muszą najpierw dobiec końca.
Współbieżna aprowizacja, zatrzymanie, odświeżenie własności lub przekazanie backendu nie mogą po cichu
potwierdzić kolidującej operacji dla tego samego stosu. Nieudana ponowna próba zachowuje
obserwatora oraz zaakceptowany stan docelowy na potrzeby diagnostyki i ponowienia. Nieprawidłowe rozwiązanie
pozostawia poprzednią definicję nietkniętą.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa jednak samego
kontenera ani jego danych. Jawne usunięcie nadal wymaga przejścia standardowej, zweryfikowanej ścieżki zatrzymania
dla zasobów należących do stosu. Odświeżanie własności wyłącznie na potrzeby monitorowania również
pozostaje rozdzielone: nie może zmienić specyfikacji zachowanego kontenera.

Po zbudowaniu uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
z katalogu `apps/omnitron`, aby przetestować natywną rekonfigurację, idempotentne
ponowienie oraz zweryfikowane zatrzymanie i uruchomienie ze znacznikiem zachowanego wolumenu. Środowisko testowe używa
dwóch odizolowanych kontenerów z lokalnie buforowanego obrazu `alpine:3.24`, nie publikuje żadnych portów i po weryfikacji
usuwa wyłącznie własne kontenery oraz tymczasowy wolumen.

### Zatrzymany kontener wraca {#a-container-you-stopped-comes-back}

To ścieżka, na którą operatorzy trafiają jako pierwszą i którą łatwo pomylić z
czymś innym. **Zadeklarowana usługa, która nie działa, jest uruchamiana ponownie
w ciągu jednego cyklu** — do 30 sekund po jej zatrzymaniu polecenie `docker stop`
wygląda na cofnięte. Demon zapisuje w logach `Service not running — auto-restarting`.

Warto o tym wiedzieć, zanim spróbujesz odtworzyć awarię
infrastruktury: `docker stop sample-dev-redis` działa tylko do następnego
cyklu uzgadniania, zamiast utrzymywać usługę zatrzymaną. Własna wartość `RestartCount` kontenera
pozostaje równa `0` — to nie Docker ją zrestartował — podczas gdy `StartedAt` przesuwa się do przodu, po czym
odróżnisz to działanie od polityki restartu Dockera. Aby utrzymać usługę zatrzymaną, zatrzymaj ją
przez `omnitron infra down` (co stanowi zadeklarowaną intencję, a nie dryft korygowany przez
uzgadniacz), albo uruchom jednorazowy kontener, którym demon nie zarządza.

### Kiedy przestaje próbować {#when-it-stops-trying}

Nieudany restart uruchamia wycofywanie wykładnicze (exponential backoff): 30 sekund, podwajane aż do limitu
15 minut. Naprawa działającego, **niezdrowego** kontenera korzysta z tego samego opóźnienia
i zlicza każdą próbę odtworzenia, w tym udane utworzenie, którego nowy
kontener nie osiągnął stanu zdrowego. Stan `starting`, nieznana kondycja ani samo udane
wywołanie utworzenia nie oznaczają odzyskania sprawności. Działający kontener zaobserwowany jako `healthy`
(lub niedeklarujący natywnej sondy), bez nieudanej wymaganej konfiguracji, zeruje opóźnienie.
Wycofywanie pozostaje widoczne w logu diagnostycznym demona.

Naprawa niezdrowego kontenera wymaga spełnienia wszystkich poniższych warunków:

- Różnych zakończonych, nieudanych sond Dockera dla tego samego pełnego identyfikatora kontenera oraz
  `StartedAt`; ponowny odczyt jednego zbuforowanego wyniku nie liczy się jako kolejna awaria.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tego niezdrowego
  wcielenia kontenera, wraz z nową awarią w chwili upływu terminu lub po nim.
- Ostatniej sondy nie starszej niż 60 sekund, niedatowanej w przyszłości ani przed
  bieżącym uruchomieniem kontenera. Brakujące lub nieprawidłowe dane natywne pozostawiają
  kontener na miejscu i logują powód oczekiwania z naprawą.
- Upływu opóźnienia ponownej próby oraz świeżej natywnej inspekcji bezpośrednio przed
  usunięciem. Kontener, który odzyskał sprawność, został zrestartowany lub zastąpiony, anuluje tę decyzję.

Własny stan `restarting` Dockera jest pozostawiany jego natywnej polityce restartu. Automatyczne
odzyskiwanie kondycji oraz standardowa aprowizacja używają tej samej blokady mutacji
na kontener i oba procesy muszą się opróżnić przed przekazaniem własności monitorowania. Usunięty może zostać wyłącznie dokładny
natywny identyfikator z pasującymi etykietami alokacji Omnitron. Wyjście polecenia sondy
jest wyłączone z `healthCheck`; metadane zawierają wyłącznie czas
zakończenia i kod wyjścia, dzięki czemu dane wyjściowe polecenia nie mogą wyciec przez to pole diagnostyczne.

Przekazanie backendu zachowuje natywne dowody awarii oraz opóźnienia ponownych prób. Zaimportowanie
starszej migawki rozpoczyna nowe okno potwierdzenia: historyczne liczniki odpytywań nie mogą
udowodnić odrębnych awarii. Wycofanie do starszego backendu przywraca politykę odzyskiwania tej wersji; nie zachowuje ono nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływ okresu karencji, uruchom po zbudowaniu
`node test/runtime/native-health-recovery.mjs dist` z katalogu `apps/omnitron`.
Test używa zbuforowanego obrazu `alpine:3.24` w jednym jednorazowym kontenerze z
0,25 CPU, 32 MiB pamięci, bez sieci, portów ani wolumenów. Obserwuje rzeczywistą awarię
i powrót do sprawności przez co najmniej 60 sekund, po czym usuwa wyłącznie własny kontener.

## Oczyszczanie widmowych punktów końcowych {#phantom-endpoint-janitor}

Aplikacje, które uległy awarii lub zostały usunięte, pozostawiają po sobie nieaktualne wstrzyknięcia zmiennych środowiskowych
w magazynie stanu. Mechanizm czyszczenia widm (phantom janitor) usuwa je:

- Punkty końcowe, do których odwołują się wyłącznie usunięte aplikacje → oznaczane jako widmowe.
- Widmowe punkty końcowe starsze niż okno retencji są usuwane
  z magazynu stanu.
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

Ciąg przed `:` to nazwa logiczna używana w szablonach; zapis
`{ secret: 'X' }` odwołuje się do klucza w szyfrowanym
magazynie sekretów demona (`omnitron secret set X ...`). Sekrety są rozwiązywane
**w momencie wstrzykiwania** — nigdy nie są zapisywane na dysku.

## Testy kondycji dla usług {#health-checks-per-service}

Test kondycji (health check) to pojedyncza rozróżnialna para `{ type, target }`,
a nie zestaw zagnieżdżonych bloków sond:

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
    auth?: { user: string; password: string };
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
i węzłów RPC). Bramka infrastruktury używa ich do decydowania, kiedy
zwolnić bramkę startową dla aplikacji zależnych.

### Ograniczone sondy JSON-RPC i prywatne konta sond {#bounded-jsonrpc-probes}

Testy kondycji JSON-RPC zachowują swoje dotychczasowe polecenie `CMD-SHELL` oraz
`containerSpecHash`, chyba że włączysz `boundedProbe: true` (jawnie podany
`docker.healthCheck` zawsze ma pierwszeństwo). Przełączenie `boundedProbe` zmienia
niezmienny test kondycji Dockera i wymaga zweryfikowanej wymiany kontenera w
obie strony (`--infrastructure preserve` odrzuca niezgodności specyfikacji):

- **Budżetowane limity czasu i bezpieczne flagi `curl`:** Wymaga zewnętrznego `timeout >= 2ms` Dockera
  (domyślnie `'10s'`). Omnitron przeznacza na całkowity czas transferu 80% limitu czasu
  Dockera, a na limit czasu połączenia połowę tej wartości, maksymalnie do `2s` (min. `1ms`; np. `10s`
  → `2s` na połączenie, `8s` `--max-time`), oraz uruchamia `curl -q -sf --globoff --noproxy '*'`
  (wyłączając `.curlrc`, serwery proxy i rozwijanie wzorców URL). Bez `requireResult`
  zastępuje zewnętrzną powłokę poleceniem `exec curl ... --output /dev/null`.
- **Ścisła walidacja JSON-RPC 2.0 (`requireResult: true`):** Wymaga
  `boundedProbe: true`, `curl` 8.4+ oraz `jq` wewnątrz kontenera. Ogranicza rozmiar odpowiedzi
  parametrem `--max-filesize 65536` (64 KiB) i weryfikuje kod wyjścia curl `0`, status HTTP `200`
  oraz pojedynczy obiekt JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, brak pola
  `error`, `has("result")`, `.result != null` — `false` i `0` są poprawne —
  a także skończone liczby). Brak `jq` powoduje niepowodzenie sondy; treść odpowiedzi i błędy parsowania są
  odrzucane, aby wyjście sondy nie mogło wyciec.
- **Poświadczenia sond dostarczane ze skarbca (`probeNetrcFile` / `probeNetrcAuth`):**
  Twórz lub rotuj poświadczenia za pomocą
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  co zapisuje plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` w katalogu
  `0700`). Zamontuj **katalog nadrzędny** wyłącznie do odczytu (`readonly: true`,
  nigdy bezpośrednio pliku, ponieważ przypięłoby to stary i-węzeł przy atomowych rotacjach) w
  `docker.volumes`, a następnie ustaw `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` oraz pomiń osadzone
  `auth`. Demony uwierzytelniane ciasteczkami wymagają własnego `command` lub `docker.healthCheck`.

## Integracja z bramą API {#api-gateway-integration}

Gdy skonfigurowano `gateway` (gotowy profil lub konfigurację własną), Omnitron
materializuje konfigurację OpenResty z Twojego katalogu `configDir` oraz
automatycznie wygenerowanych map upstreamów. Odpowiada za to `gateway-generator.ts`.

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

Oznacza to, że proces Twojej aplikacji może zmieniać porty, a napisana przez operatora
konfiguracja nginx pozostaje bez zmian — wygenerowana mapa upstreamów
zawsze wskazuje bieżącą lokalizację. Ustaw `GATEWAY_UPSTREAM_TRANSPORT=unix`
podczas trasowania do lokalnych gniazd uniksowych (Unix domain sockets); Omnitron otwiera warunkowe
reguły zapory TCP na hoście tylko wtedy, gdy wymagają tego upstreamy TCP.

## Publiczny ingress zarządzany przez hosta {#host-owned-public-ingress}

Na wielodostępnych produkcyjnych hostach Linux usługa `OmnitronInfra` zarządza jednym publicznym kontenerem OpenResty niezależnie od stosów aplikacji i restartów demona. Posiada on dedykowane etykiety `omnitron.host-ingress.*` i celowo pomija etykiety `omnitron.managed`, projektu oraz stosu, dzięki czemu usuwanie stosów i zwykłe `infra down` nigdy go nie obejmują. Stan oraz prywatne niezmienne migawki certyfikatów znajdują się w `~/.omnitron/host-ingress` (twórz kopie zapasowe z restrykcyjnymi uprawnieniami); publikacja używa `--pull never` względem obrazu przypiętego skrótem `@sha256:...`, blokady `flock` systemu Linux oraz ograniczonych zasobów kontenera (`1` proces roboczy, `1` CPU, `256 MiB` RAM, `64` procesy PID, `64 MiB` tmpfs).

Skonfiguruj hosta jednorazowo (ustawienia są niezmienne po konfiguracji; listener sterujący nasłuchuje wyłącznie na `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

Plik `host.json` określa pola `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` oraz `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` lub `{ "mode": "direct", "trustedCidrs": [] }`). Nieznane hosty HTTP oraz nieznane TLS SNI są odrzucane.

Aplikacje publikują trasy poprzez generacje typu compare-and-swap indeksowane pełną krotką właściciela `(project, stack, app)` (`expectedGeneration: null` wyłącznie przy pierwszej publikacji; upstreamy są ograniczone do dosłownych adresów `127.0.0.1` lub `::1`; `maxBodyBytes` przyjmuje domyślnie `16 MiB` w zakresie `1–128 MiB`):

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron --json infra ingress status` | Status tylko do odczytu: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Sprawdzenie dopuszczenia tylko do odczytu (własność, zarezerwowane porty, schemat, dopasowanie SAN/klucza certyfikatu; zgłasza `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Niezmienny staging + właściwe `nginx -t` bez modyfikacji `current` (`nativeConfigValidated: true`, zwraca `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomowa publikacja dowiązania symbolicznego + potwierdzenie generacji przez loopback (obsługuje `preparedOwnerRevision` oraz początkowy `takeover` dla starszej konfiguracji) |
| `omnitron --json infra ingress remove <manifest>` | Usunięcie jednego właściciela `(project, stack, app)` z zachowaniem pozostałych najemców w nienaruszonym stanie |
| `omnitron --json infra ingress restore <manifest>` | Wycofanie jednego właściciela do `fromGeneration` chronione przez `expectedGeneration` + `expectedOwnerRevision` bez wpływu na innych najemców |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Wycofanie początkowego przekazania ze starszego originu o sekwencji 1 przed dołączeniem jakiegokolwiek drugiego najemcy |
| `omnitron --json infra ingress recover` | Dokończenie lub wycofanie przerwanego dziennika publikacji albo przejęcia po awarii |

Aby przełączyć jednego najemcę w tryb konserwacji podczas wdrożenia bez zakłócania pracy innych najemców, zachowaj jego domeny, konfigurację TLS oraz `reservedPorts`, a następnie zastąp jego lokalizacje przez `[{ "path": "/", "deny": 503 }]` (zwraca `503`, `Retry-After: 60`, `Cache-Control: no-store`). Aby przeprowadzić początkową migrację z originu działającego w sieci hosta zarządzanego przez aplikację, przekaż deskryptor `takeover` (`containerId`, `containerName`, `expectedLabels` oraz przypiętą sondę DER `certificateSha256` certyfikatu końcowego) przy pierwszym `validate`/`apply`; polecenie `stack start --infrastructure preserve --dry-run` śledzi zweryfikowanego poprzednika w polu `retainedIngress`. Pełne `stack stop` może teraz dokończyć usuwanie pierwotnego projektu po wycofaniu jego tras, weryfikując późniejszą generację obsługującą ruch, aktywne proxy hosta oraz wycofaną tożsamość poprzednika, jednocześnie blokując automatyczne odtwarzanie w trakcie niepełnego zatrzymania. Zobacz [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md).

## Katalogi główne pamięci i rezerwacje wsadowe {#storage-roots-and-batch-reservations}

Długotrwałe zadania powiększające lokalne wolumeny lub obiektową pamięć masową MinIO mogą koordynować dostępną pojemność za pomocą rezerwacji SQLite zarządzanych przez kontroler, zamiast konkurować o wolne miejsce na dysku. Zapisz lokalne dla instancji identyfikatory systemów plików (`device` + `inode`) dla obrazów VM, pamięci bazowej i katalogów roboczych scratch poleceniem `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (początkowe wartości można wstępnie ustawić przez `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz `OMNITRON_STORAGE_SCRATCH_ROOT`, są one utrwalane w `SavedDaemonConfig.storageRoots` i nigdy nie są udostępniane w ustawieniach demona RPC).

Dwie publiczne ścieżki podrzędne udostępniają wspólne funkcje pomocnicze do dopuszczania i budżetowania przestrzeni:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — rezerwuje szczytowy przyrost na współdzielonych urządzeniach, limitach na punkt montowania oraz katalogach głównych VM/backing/scratch (uwzględniając `2x` przyrostu dla `minio-data`), wysyła każdą partię na podstawie świeżej obserwacji (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) i utrzymuje otwarte bilety pomiędzy restartami kontrolera. Po utraconej odpowiedzi uzgodnij stan przez `OmnitronInfra.storageStatus` przed ponownym rozliczeniem lub wysłaniem.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — oblicza rezerwę na system plików (1/64 pojemności ograniczoną do 1–8 GiB) oraz zapas zapisu MinIO (minimum 1% plus 1 GiB dla części o nieznanym rozmiarze lub `2x` dla części o znanym rozmiarze). Widok **Containers → Check space** w Console oraz `omnitron doctor --volumes-only` odczytują te same marginesy.

## Zachowane powiązania infrastruktury {#retained-infrastructure-bindings}

Podczas migracji stosu ze starszej infrastruktury zarządzanej przez hosta (`postgres`, `minio`, `nominatim`), usługa `OmnitronRetainedBindings` (`omnitron retained-bindings`) działa przez lokalne gniazdo Unix jako jawny protokół powiernika wykorzystujący dwustronne pieczętowanie Ed25519 + X25519 ECDH-ES/A256GCM:

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron retained-bindings identity` | Wyświetla tożsamość klucza publicznego powiernika do dwustronnego pieczętowania |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Zatwierdza zweryfikowany bilet starszego powiązania względem dokładnego skrótu jego deklaracji |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Pieczętuje lub stosuje zatwierdzoną kapsułę powiązania do nowego pliku wyjściowego |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Unieważnia wcześniej zatwierdzony bilet powiązania |

## Interfejs CLI {#cli-surface}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron infra up` | Uruchamia i aprowizuje całą infrastrukturę |
| `omnitron infra down` | Zatrzymuje i usuwa zarządzane kontenery samodzielne na podstawie zaobserwowanych identyfikatorów Docker ID. Ich wolumeny są zachowywane. Starsza flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentarz lokalnego hosta lub zaobserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzi logi kontenera |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub jednorazowo wykonuje zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--dry-run]` | Rozwiązuje i uruchamia skrypty migracji pakietów przestrzeni roboczej w kolejności zależności. Użyj `--dry-run`, aby sprawdzić pakiety. |
| `omnitron infra reset --yes` | Odtwarza zarządzane kontenery samodzielne i ponownie wykorzystuje ich istniejące wolumeny. |

Gdy kilka stosów uruchamia tę samą usługę na jednym hoście, wskaż jawnie stos będący właścicielem. CLI dopasowuje etykiety projektu i stosu oraz otwiera wskazany kontener po jego ID. Brak docelowej bazy danych aplikacji kończy polecenie błędem. W przypadku zdalnego stosu otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Pełna dokumentacja: [CLI / Infrastruktura](./cli.md#infrastructure).

## Typowe awarie {#failure-modes}

| Objaw | Przyczyna | Rozwiązanie |
| ----- | --------- | ----------- |
| Aplikacja zatrzymana na etapie „waiting for infrastructure” | Krytyczna usługa jest niesprawna lub przekroczyła limit czasu | Sprawdź przez `omnitron infra status`; zwiększ `startupTimeout` |
| `omnitron infra up` zgłasza kolizję portów | Dwa stosy konkurują o ten sam port | Użyj `portOffsets` w ustawieniach stosu |
| Reconciler ciągle odtwarza kontener | Obraz się zmienił, ale pamięć podręczna jest nieaktualna | Wykonaj `docker pull` lub `omnitron infra reset` |
| Widmowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Mechanizm czyszczenia (phantom janitor) obsługuje to automatycznie; uruchom ponownie po upływie okna retencji |
| Test kondycji (health check) przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa / niezgodność sieci Docker | Zweryfikuj, czy kontener znajduje się we właściwej sieci; sprawdź `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na sztywno w kodzie aplikacji.** Cały sens tego podsystemu polega na wstrzykiwaniu tej wartości. Odczytuj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` przy kluczowych usługach.** Bez tego aplikacja uruchamia się przed osiągnięciem gotowości przez bazę danych i natychmiast ulega awarii. Wartością domyślną jest `true`; pozostaw ją.
- **Współdzielenie jednej instancji `redis` między środowiskami dev i staging bez przesunięć baz danych.** Przestrzenie kluczy kolidują ze sobą. Używaj `portOffsets` oraz `redisDbOffset`.
- **Używanie resetu kontenera do czyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Aby zmienić zawartość bazy danych, skorzystaj z jej własnej, zatwierdzonej procedury konserwacyjnej.
- **Osadzanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj szablonu `${secret:X}`; demon odszyfruje wartość w momencie wstrzykiwania.
- **Omijanie mechanizmu rozwiązywania (resolvera) i ręczne pisanie konfiguracji Docker compose.** Rozbieżności względem `omnitron.config.ts` powodują ciągłe, jałowe restarty ze strony reconcilera.

## Gotowość przed aprowizacją {#readiness-before-provisioning}

Przed uruchomieniem środowiska użyj `omnitron stack diagnose <project> <stack>` lub opcji **Stacks → Diagnose**. Jest to obserwacja, a nie próbne wykonanie hooków aplikacji. Rozwiązuje ona lokalny plan infrastruktury za pomocą tego samego mechanizmu co aprowizacja, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i bucketów są zachowywane pomimo jawnych nadpisań portów lub poświadczeń. Sprzeczne deklaracje dla tego samego kontenera odrzucają plan zamiast po cichu wybierać specyfikację pierwszej aplikacji. Nieprawidłowy preset usługi powoduje błąd rozwiązywania zamiast powrotu do innego starszego planu. Zobacz [raporty gotowości w Console](./console.md#stacks), aby poznać zakres, oraz [kody wyjścia CLI](./cli.md#stack-management) na potrzeby automatyzacji.

## Zobacz także {#see-also}

- [Konfiguracja](./configuration.md) — miejsce, w którym znajduje się `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — miejsce tego podsystemu w systemie
