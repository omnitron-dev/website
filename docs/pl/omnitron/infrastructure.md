---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywny provisioning usług Postgres / Redis / S3 oraz niestandardowych kontenerów."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e480dc93dd20f4b7"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności
aplikacji**. Aplikacja deklaruje swoje potrzeby (bazę danych Postgres,
instancję Redis, niestandardowego demona blockchain — cokolwiek). Stos
będący właścicielem uruchamia brakujące usługi, rozwiązuje parametry połączenia i
wstrzykuje je podczas startu aplikacji. Alokacja węzła lub stos zarządzany zewnętrznie korzystają
z jawnych ustawień połączenia bez uruchamiania kolejnej kopii tych usług.

Użyj [obszaru roboczego topologii](./topology.md), aby sprawdzić rozmieszczenie i powiązania.
Naprawa międzywęzłowa, rozmieszczanie uwzględniające zasoby oraz odzyskiwanie danych działają zgodnie z
[projektem płaszczyzny sterowania](./resilient-control-plane.md); samo uruchomienie kontenera
nie zapewnia tych gwarancji.

Zweryfikowano względem `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera właściwego dostawcę dla każdego stosu
- `container-runtime.ts` — dostawca Docker
- `stack-infra-manager.ts` — cykl życia na poziomie stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — cykl życia współdzielonego ingressu hosta
- `host-ingress-config.ts` — konfiguracja bramy hosta
- `infrastructure-gate.ts` — bariera gotowości (blokuje start aplikacji, dopóki zależności nie są sprawne)
- `phantom-endpoint-janitor.ts` — czyszczenie martwych rozwiązań adresów
- `presets/` — wbudowane presety (postgres, redis, minio, openresty, tor)
- `runtime/` — kontrakty środowiska uruchomieniowego dostawców
- `types.ts` — typy publiczne
:::

## Dwie warstwy deklaracji {#two-layers-of-declaration}

| Warstwa | Co deklarujesz | Gdzie |
| ----- | ---------------- | ----- |
| **Ekosystem** | Jakie usługi istnieją dla całego projektu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikacja** | Czego potrzebuje ta konkretna aplikacja | `config/default.json` → `omnitron: { ... }` |

Warstwa ekosystemu mówi: „uruchamiamy Postgresa na porcie 5432 z tymi
bazami danych”; warstwa aplikacji mówi: „potrzebuję dostępu do bazy danych
`main` z tymi zmiennymi środowiskowymi”. Resolver łączy obie deklaracje
w całość.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności odpowiada na pytanie, czego potrzebuje aplikacja. Nie daje ono jednak każdemu
węzłowi uprawnień do uruchomienia tej zależności ani wykonywania jej migracji. Odpowiedzialność tę
deklaruje pole `infrastructureOwnership` stosu:

| Tryb | Odpowiedzialność |
| --- | --- |
| `stack` (domyślny) | Stos scala wykryte wymagania z deklaracjami infrastruktury, uruchamia usługi i odpowiada za ich migracje |
| `controller` | Wygenerowana lokalna alokacja węzła uruchamia aplikacje przy użyciu ustawień połączenia dostarczonych przez kontroler; jej pole `managedOrigin` identyfikuje źródłowy projekt/stos |
| `external` | Stos uruchamia aplikacje z wykorzystaniem jawnie skonfigurowanych istniejących usług; za provisioning i migracje odpowiada zewnętrzny operator |

Wygenerowane alokacje zawierają oba te pola razem:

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

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego. Restart
jego alokacji węzła nie może ponownie interpretować wymagań aplikacji jako nowych
kontenerów `sample/deployed`, podstawiać domyślnych punktów końcowych bazy danych/Redis ani ponownie uruchamiać
migracji. Wygenerowana alokacja zachowuje rozwiązaną konfigurację aplikacji
oraz jej jawne powiązanie ze źródłem. Reguluje to etapy provisioningu i migracji po stronie Omnitron;
hooki startowe należące do aplikacji nadal podlegają własnej konfiguracji aplikacji
i muszą przestrzegać tej samej polityki własności.

Tryby niebędące właścicielami dotyczą wyłącznie lokalnych alokacji aplikacji, a nie zdalnego/klastrowego
stosu kontrolera. Odrzucają one deklaracje infrastruktury na poziomie stosu oraz
`serviceOverrides` i ignorują domyślne ustawienia ekosystemu należące do innych stosów;
połączenia aplikacji należy podać jawnie. Stos będący właścicielem
nadal może używać zewnętrznych nadpisań dla poszczególnych usług, gdy tylko część zależności
jest zewnętrzna. Diagnostyka własności odróżnia te przypadki od niedostępnego
demona Docker. Gotowość usług zewnętrznych pozostaje **nieznana**, dopóki osiągalność punktu końcowego,
poświadczenia i schemat nie zostaną zweryfikowane odpowiednimi testami; pominięcie provisioningu
nie jest dowodem na to, że baza danych jest gotowa.

Odświeżenie własności może zwolnić zbędne monitory wewnątrzprocesowe, gdy stos przestaje być
właścicielem. Nie zatrzymuje ono ani nie usuwa kontenerów, nie modyfikuje wolumenów i nie uruchamia migracji.
Starsza alokacja z polem `managedOrigin`, ale bez jawnego trybu własności, kończy się błędem
typu fail-closed do czasu migracji. Starszej niepowiązanej wygenerowanej konfiguracji nie można zidentyfikować
po jej nazwie; wymaga ona zweryfikowanego powiązania źródłowego i zgodnego środowiska uruchomieniowego. Nowy
generator nie naprawia wstecznie działających węzłów.

Zatrzymanie serwisowe z flagą `--keep-infrastructure` również zachowuje trwałą
politykę zachowania infrastruktury. Zweryfikowane uruchomienie z zachowaniem infrastruktury ponownie sprawdza istniejące zasoby
natywne bez uruchamiania provisioningu, ponownej konfiguracji czy migracji. Zwykłe uruchomienie
i autostart nie mogą obejść tej polityki. Postępuj zgodnie z [przeglądem uruchomienia z zachowaniem infrastruktury](./cli.md#restart-with-preserved-infrastructure)
podczas wznawiania zachowanego wydania; osobno zweryfikowane uzgadnianie wybieraj
wyłącznie wtedy, gdy takie zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usług {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda stanu oraz ukończona konfiguracja usługi
to trzy odrębne fakty. Omnitron przechowuje wszystkie trzy. Preset z `postProvision` musi
zakończyć się pomyślnie, zanim infrastruktura uzyska stan gotowości. Utworzenie bazy danych PostgreSQL
i wymaganych rozszerzeń oraz utworzenie bucketa MinIO z wyłączonym dostępem anonimowym
są wymaganymi krokami konfiguracji. Częściowy sukces nie pozwala stosowi zgłosić
gotowości; diagnostyka wskazuje niespełnioną deklarację.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status
<project> <stack>`, aby zobaczyć stan konfiguracji i jego przyczynę. Console wyświetla te same dane
w sekcji Containers oraz w infrastrukturze stosu. Kolumna stanu Docker pozostaje wynikiem
natywnej sondy; może pokazywać `healthy` obok nieudanej konfiguracji. `pending` oznacza, że konfiguracja
nie została jeszcze zakończona, `ready` potwierdza jej ukończenie dla obserwowanej generacji kontenera,
a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji oznacza stan **niezweryfikowany**;
starszy demon lub lista ograniczona wyłącznie do danych natywnych nie mogą udowodnić, że konfiguracja się powiodła. Gdy
lokalny demon jest niedostępny, polecenie `infra status` bez określonego zakresu oznacza dane wyłącznie natywne.

Bez flagi `--stack` inwentaryzacja obejmuje tę maszynę. Z flagą `--stack example/dev`
kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne kontenery
na podstawie zarejestrowanych etykiet własności. W przypadku stosu zdalnego lub klastrowego odpowiedź
pochodzi z jego węzłów. Węzeł zgłaszający zero usług jest identyfikowany oddzielnie
od węzła, który nie przesłał swojej inwentaryzacji. Niepełne pokrycie węzłów zwraca
niezerowy kod wyjścia i zachowuje wiersze z odpowiadających węzłów. Jeśli kontroler
nie może rozwiązać żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym opóźnieniem, dopóki natywny stan zdrowia na to pozwala. Nie
powoduje to restartu skądinąd sprawnego kontenera. Nowa tożsamość kontenera, czas
restartu lub zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie. Przekazanie backendu
zachowuje obserwacje; natywne odpytywanie nie może wymazać nieudanej konfiguracji.
Starszy backend nie egzekwuje tych nowych mechanizmów diagnostyki konfiguracji po wycofaniu zmian.

Niestandardowe hooki presetów muszą być idempotentne i rzucać wyjątek przy błędzie dowolnego wymaganego kroku.
Rozszerzenia PostgreSQL muszą istnieć w wybranym obrazie. Ponowne próby konfiguracji MinIO przywracają
`anonymous=none` nawet dla bucketa utworzonego przez starszą konfigurację. Błędy konfiguracji
korzystają z diagnostyki Titan i maskują znane poświadczenia usług przed przycięciem tekstu.
Wynik gotowości infrastruktury nie potwierdza migracji schematu aplikacji,
usług zewnętrznych ani całościowego stanu działania aplikacji; do tego służą osobne testy.

Natywny test regresji `node test/runtime/preset-readiness.mjs dist` (uruchamiany z katalogu
`apps/omnitron` po zbudowaniu) wymaga zapisanych w pamięci podręcznej obrazów presetów PostgreSQL i MinIO.
Tworzy on wyłącznie prywatne kontenery bez sieci i bez publikowanych portów, z ograniczonymi
zasobami CPU/pamięci oraz danymi przechowywanymi w pamięci RAM, a następnie dokładnie te kontenery usuwa.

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
| ------ | ---- | ------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | pamięć podręczna | `6379` | Konfigurowalna polityka maxmemory |
| `minio` | magazyn obiektów | `9000` (API), `9001` (konsola) | Buckety, limity, tryb public/private |
| `openresty` | brama | `8080` | Montuje `configDir`, przeładowywany na gorąco Lua |
| `tor` | demon | konfigurowalne | Obsługa usług ukrytych |

Presety są wersjonowane: podbicie wersji omnitron może zmienić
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

Nadal działa dla zachowania kompatybilności wstecznej, jednak docelową formą kanoniczną jest ujednolicona
mapa `services: { ... }`.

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

Resolver scala to z deklaracją na poziomie ekosystemu
i generuje zmienne środowiskowe wstrzykiwane dla każdej aplikacji.

### Skrócone flagi logiczne {#shorthand-booleans}

| Deklaracja | Efekt |
| ----------- | ------ |
| `"database": true` | Automatycznie tworzy jedną bazę danych dla tej aplikacji we współdzielonym Postgresie; wstrzykuje `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Wskazówka dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest tylko `postgres`) |
| `"redis": true` | Automatycznie przydziela indeks bazy Redis we współdzielonym kontenerze Redis; wstrzykuje `REDIS_URL` |
| `"s3": true` | Domyślny bucket na współdzielonym MinIO (zbudowanym z dostarczonego pliku Dockerfile dla MinIO, chyba że przypięto wersję przez `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany bucket z limitem |

`database.dedicated` i `redis.dedicated` istnieją w interfejsie TypeScript na potrzeby przyszłej kompatybilności, ale **nie są odczytywane** przez resolver — każda aplikacja w stosie współdzieli jeden kontener PostgreSQL (osobne bazy danych) oraz jeden kontener Redis (osobne indeksy baz). Jeśli aplikacja wymaga odizolowanego serwera, użyj osobnego stosu lub jawnego hosta `serviceOverrides.external`.

### Niestandardowa infrastruktura {#custom-infrastructure}

W przypadku aplikacji wymagających infrastruktury wykraczającej poza presety zadeklaruj
pełny obiekt `IServiceRequirement` w sekcji `infrastructure: { <name>: {...} }`.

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

Wartości `env` obsługują trzy znaczniki szablonu:

| Szablon | Rozwiązuje się do |
| -------- | ----------- |
| `${host}` | Nazwa hosta / adres IP rozwiązany przez provisioner |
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

Podczas startu aplikacja otrzymuje dosłowne wartości `SEARCH_URL=http://localhost:9200` oraz
`SEARCH_API_KEY=<decrypted value>`.

### Tryby sieciowe {#network-modes}

`networkMode` pozwala jednej deklaracji uruchamiać zasoby w różny sposób zależnie od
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

Ustaw `networkMode` na poziomie stosu lub poprzez zmienną środowiskową;
resolver wybiera pasujący wariant.

## Przepływ provisioningu {#provisioning-flow}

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
do czasu, aż każda usługa z `critical: true` będzie sprawna. Usługi niekrytyczne
są uruchamiane w trybie best-effort.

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

- `external: { host, ports }` — wyłącza provisioning i wskazuje na
  istniejący serwer.
- `docker: { ... }` — nadpisuje konfigurację Docker.
- `bareMetal: { ... }` — nadpisuje konfigurację bare-metal.
- `disabled: true` — całkowicie pomija tę usługę dla tego stosu.

Nadpisania mogą mieć także zakres ograniczony do aplikacji przy użyciu kluczy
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
2. Tworzy sieć kontenerową, jeśli jej brakuje.
3. Uruchamia kontener z zadeklarowanymi portami / wolumenami / zmiennymi środowiskowymi.
4. Odpytuje healthcheck Dockera aż do uzyskania stanu healthy (lub upłynięcia `startupTimeout`).
5. Raportuje `ContainerState` do resolvera.

Cykl życia kontenera podlega uzgadnianiu — dostawca okresowo
weryfikuje, czy zadeklarowane usługi odpowiadają działającym kontenerom. Kontenery
z rozbieżnością konfiguracji są restartowane, a osierocone są usuwane.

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
zaś zmienne środowiskowe kontenera konfiguruje się przez `environment` (a nie `env`). Nie ma
pól `privileged` / `capabilities`.

### Limity zasobów kontenera {#container-resource-limits}

Pole `docker.resources` dotyczy kontenerów usług oraz aplikacji Docker za pośrednictwem
tego samego alokatora:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Rozmiary pamięci używają jednostek binarnych Dockera. Dodatni limit lub rezerwacja pamięci RAM
musi wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać niezerowego twardego limitu.
Rezerwacja jest celem miękkim, a nie twardym ograniczeniem. Zerowa wartość pamięci lub CPU usuwa ten
limit; nie konfiguruje przestrzeni swap. Wartości CPU muszą być skończone, nieujemne i
dokładnie reprezentowalne w jednostkach nano CPU. Zerowy rozmiar pamięci współdzielonej wybiera wartość
domyślną Dockera. Najwyższego poziomu pole `docker.shmSize`, jeśli występuje, nadpisuje
`docker.resources.shmSize`.

Walidacja uruchamia się przed utworzeniem sieci, wolumenów lub kontenerów. Po utworzeniu
Omnitron sprawdza rzeczywisty obiekt `HostConfig` Dockera, w tym nadpisania kwoty CPU;
sama etykieta docelowej specyfikacji nie stanowi dowodu na to, że limity są egzekwowane. Ta sama
obserwacja bierze udział w uzgadnianiu infrastruktury i przejmowaniu podczas przekazania.

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów
bez przekazywania ich do Dockera. Uzgadnianie zgłasza teraz takie kontenery jako
wymagające ponownego utworzenia, włącznie z usługami stanowymi. Przed oknem serwisowym sprawdź plan, nazwane
wolumeny, przypięcia obrazów oraz rzeczywiste limity. Przekazanie
backendu musi odrzucić niedopasowaną infrastrukturę zamiast akceptować ją po cichu;
gdy wymagane jest ponowne utworzenie, oczekiwane są nowe identyfikatory zastępczych kontenerów. Istniejące
nazwane wolumeny są ponownie wykorzystywane, ale wymiana kontenera przerywa działanie usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane wolumeny są tworzone na żądanie i przetrwają restarty
kontenera. Montowania typu bind odczytują ścieżki na hoście dosłownie.

## Dostawca bare-metal {#bare-metal-provider}

Dla stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera) zadeklaruj
wskazówki provisioningowe dla bare-metal. Informują one Omnitron, jak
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

W przypadku zewnętrznego hosta, którym nie zarządzasz, preferuj ustawienie
`serviceOverride` stosu z `external: { host, ports }` (zobacz poniżej) —
wyłącza to provisioning i jedynie spina połączenie.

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

Nie ma tu warstwy service discovery (brak dostawcy `consul` / `k8s`) —
konfiguracja bare-metal opisuje instalację oraz układ na dysku.
Aktywne zewnętrzne endpointy podpina się poprzez `serviceOverrides.external`.

### Śledzenie pakietów hosta {#tracking-host-packages}

Zadeklaruj zależności hosta w wariancie bare-metal, który z nich korzysta. Na przykład usługa wykorzystująca systemowe proxy Tor może śledzić wydanie stabilne dla dystrybucji hosta.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Opcjonalne repozytorium HTTPS wybiera swój kanał binarny `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle z zawężonym kluczem `Signed-By`. Bez repozytorium kandydata wybiera polityka APT hosta. Zależność systemd taka jak `Requires=tor@default.service` ustala kolejność uruchamiania usług i nie narzuca żadnych ograniczeń wersji pakietu.

`omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje wersje zainstalowane oraz kandydujące, blokady pakietów i niezgodności źródeł. Administratorzy mogą przeglądać te same dane w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Provisioning stosu odświeża listy pakietów w nieuprzywilejowanym, prywatnym katalogu stanu APT o uprawnieniach `0700` przed rozwiązaniem wersji. Podgląd wypisuje wszelkie nowe zależności przechodnie. Provisioning ponownie sprawdza wybór i odrzuca usunięcia, degradacje wersji, zmiany w innych zainstalowanych pakietach lub zmieniony zestaw zależności. Skrypty opiekunów pakietów mogą restartować usługi, dlatego aktualizację na działającym systemie należy przejrzeć w ramach okna serwisowego. Kontrole pakietów uruchamiają się podczas inspekcji i provisioningu. Jeśli potrzebujesz aktualizacji między wdrożeniami, skonfiguruj zaplanowaną konserwację poprawek na hoście.

Dla usług bare-metal dostarczanych jako zweryfikowane archiwa zamiast pakietów dystrybucyjnych zadeklaruj `binaryRelease` (`name`, `version`, `executables` oraz zależne od architektury `archives[arch]` z polami `url`, `sha256` i opcjonalnym `directory`). Provisioning weryfikuje skrót archiwum i wypakowuje pliki wykonywalne do `/opt/omnitron/binaries/<name>/<version>` przy użyciu weryfikatora Python 3.9+ na hoście.

Preset `tor` dla Dockera ma odrębny cykl życia pakietu. Jego entrypoint oparty na Alpine 3.24 rozwiązuje pakiet Tor z gałęzi stabilnej przy starcie, również wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje dotychczasowe pliki binarne aż do restartu. Systemowe proxy oraz bramkę onion należy sprawdzać niezależnie.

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
  healthCheck?: { completedAt: string; exitCode: number };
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

Stan zdrowia pochodzi z bieżącej sondy Dockera wyłącznie wtedy, gdy kontener jest w stanie `running`. Zatrzymany,
wstrzymany lub restartujący się kontener raportuje swój status cyklu życia oraz `health: none`;
zapisana przez Dockera sonda z poprzedniego uruchomienia nie jest ponownie używana jako bieżący werdykt.
Błędy zakończenia, zabicia przez OOM i ich przyczyny pozostają dostępne w polu `error`. Ten sam
odczyt zasila CLI, Console oraz topologię.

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

Uzgadniacz uruchamia się co 30 s, a ponadto na żądanie (`omnitron infra up` /
`infra down`).

### Stosowanie zmienionych deklaracji {#applying-changed-declarations}

Po ponownym wczytaniu konfiguracji projektu uruchomienie zatrzymanego lub uszkodzonego stosu
ponownie rozwiązuje bieżącą deklarację infrastruktury. Lokalny menedżer oraz
węzeł odbierający stosują ten plan tą samą ścieżką provisioningu. Istniejący
obserwator jest używany ponownie; jego pierwsza deklaracja nie jest trwałym buforem. Uruchomienie
już działającego stosu pozostaje idempotentne i nie wdraża zmian konfiguracji.

Zmieniony obraz, środowisko, montowanie, polecenie lub natywny healthcheck przechodzi przez
standardowe uzgadnianie specyfikacji. Ponownie tworzone są wyłącznie kontenery objęte zmianą;
niezmienione usługi zachowują swoje natywne identyfikatory. Nazwane wolumeny pozostają na miejscu.
Zmiana konfiguracji bazy danych lub zasobnika unieważnia jej poprzedni wynik gotowości nawet wtedy,
gdy specyfikacja kontenera nie uległa zmianie, a wymagana konfiguracja musi ponownie zakończyć się powodzeniem.
Wymiana kontenera może przerwać działanie danej usługi: zaplanuj tę przerwę
i zweryfikuj zgodność danych oraz schematu przed zastosowaniem zmienionej deklaracji.

Kompletny kandydat jest rozwiązywany przed zastąpieniem poprzedniej definicji.
Wcześniejsze przeglądy stanu zdrowia, natywne uzgadnianie oraz czyszczenie endpointów są najpierw drenowane.
Współbieżny provisioning, zatrzymanie, odświeżenie własności lub przekazanie backendu nie może po cichu
potwierdzić kolidującej operacji dla tego samego stosu. Nieudana ponowna próba zachowuje
obserwatora oraz zaakceptowany stan docelowy na potrzeby diagnostyki i kolejnej próby. Nieprawidłowe rozwiązanie
pozostawia poprzednią definicję nienaruszoną.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa jednak tego
kontenera ani jego danych. Jawne usunięcie nadal wymaga standardowej, przejrzanej ścieżki
zatrzymania dla zasobów należących do stosu. Odświeżenie własności przeznaczone wyłącznie do monitorowania również
pozostaje oddzielne: nie może zmienić specyfikacji zachowanego kontenera.

Uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
z katalogu `apps/omnitron` po zbudowaniu, aby przetestować natywną rekonfigurację, idempotentną
ponowną próbę oraz przejrzane zatrzymanie/uruchomienie z zachowanym znacznikiem wolumenu. Zestaw testowy używa
dwóch odizolowanych kontenerów z lokalnie buforowanego obrazu `alpine:3.24`, nie publikuje żadnych portów i usuwa
po weryfikacji wyłącznie własne kontenery oraz tymczasowy wolumen.

### Zatrzymany kontener wraca do życia {#a-container-you-stopped-comes-back}

To ścieżka, z którą operatorzy spotykają się jako pierwszą i którą łatwo pomylić z
czymś innym. **Zadeklarowana usługa, która nie działa, jest uruchamiana ponownie
w ciągu jednego cyklu** — do 30 sekund po zatrzymaniu operacja `docker stop`
wygląda na cofniętą. Demon loguje `Service not running — auto-restarting`.

Warto o tym wiedzieć przed próbą odtworzenia awarii
infrastruktury: `docker stop sample-dev-redis` działa tylko do następnego
cyklu uzgadniania, zamiast utrzymywać usługę zatrzymaną. Własny licznik `RestartCount` kontenera
pozostaje na poziomie `0` — to nie Docker go zrestartował — podczas gdy `StartedAt` przesuwa się naprzód, co pozwala
odróżnić tę sytuację od polityki restartu Dockera. Aby utrzymać usługę zatrzymaną, zatrzymaj ją
przez `omnitron infra down` (co stanowi zadeklarowaną intencję, a nie rozbieżność korygowaną przez
uzgadniacz) lub uruchom jednorazowy kontener, którym demon nie zarządza.

### Kiedy przestaje próbować {#when-it-stops-trying}

Nieudany restart uruchamia wycofywanie wykładnicze (exponential backoff): 30 sekund, podwajane aż do limitu
15 minut. Odzyskiwanie działającego kontenera w stanie **unhealthy** korzysta z tego samego opóźnienia
i zlicza każdą próbę ponownego utworzenia, włącznie z udanym utworzeniem, którego nowy
kontener nie osiągnął stanu healthy. Stan `starting`, nieznany stan zdrowia oraz udane
wywołanie utworzenia nie potwierdzają odzyskania sprawności. Działający kontener zaobserwowany jako `healthy`
(lub niedeklarujący natywnej sondy), bez nieudanej wymaganej konfiguracji, zeruje opóźnienie.
Okres wycofywania pozostaje widoczny w logu diagnostycznym demona.

Odzyskiwanie kontenera w stanie unhealthy wymaga spełnienia wszystkich poniższych warunków:

- Różnych zakończonych, nieudanych sond Dockera dla tego samego pełnego identyfikatora kontenera oraz
  `StartedAt`; ponowny odczyt jednego buforowanego wyniku nie liczy się jako kolejna awaria.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tego wcielenia
  kontenera w stanie unhealthy, z nową awarią w momencie upływu tego terminu lub po nim.
- Ostatniej sondy nie starszej niż 60 sekund, niedatowanej w przyszłości ani przed
  bieżącym uruchomieniem kontenera. Brakujące lub nieprawidłowe natywne dowody pozostawiają
  kontener na miejscu i logują powód wstrzymania odzyskiwania.
- Upłynięcia opóźnienia ponownej próby oraz świeżej natywnej inspekcji bezpośrednio przed
  usunięciem. Odzyskany, zrestartowany lub zastąpiony kontener anuluje tę decyzję.

Własny stan `restarting` Dockera jest pozostawiany jego natywnej polityce restartu. Automatyczne
odzyskiwanie sprawności oraz zwykły provisioning korzystają z tej samej blokady
mutacji na kontener i oba procesy są drenowane przed przekazaniem własności monitorowania. Usunąć można wyłącznie dokładny
natywny identyfikator z pasującymi etykietami alokacji Omnitron. Wyjście polecenia sondy
jest wykluczone z `healthCheck`; metadane zawierają wyłącznie czas zakończenia
oraz kod wyjścia, dzięki czemu wyjście polecenia nie może wyciec przez to pole diagnostyczne.

Przekazanie backendu zachowuje natywne dowody awarii oraz opóźnienia ponownych prób. Zaimportowanie
starszej migawki rozpoczyna nowe okno potwierdzenia: historyczna liczba odpytań nie może
dowodzić odrębnych awarii. Wycofanie do starszego backendu przywraca politykę
odzyskiwania tamtej wersji; nie zachowuje nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływający okres karencji, uruchom
`node test/runtime/native-health-recovery.mjs dist` z katalogu `apps/omnitron` po
zbudowaniu. Skrypt używa lokalnie buforowanego obrazu `alpine:3.24` w jednym jednorazowym kontenerze z limitem
0.25 CPU i 32 MiB pamięci, bez sieci, portów oraz wolumenów. Obserwuje rzeczywistą awarię
i odzyskiwanie przez co najmniej 60 sekund, a następnie usuwa wyłącznie własny kontener.

## Porządkowanie fantomowych endpointów {#phantom-endpoint-janitor}

Aplikacje, które uległy awarii lub zostały usunięte, pozostawiają nieaktualne wstrzyknięcia zmiennych środowiskowych
w magazynie stanu. Mechanizm czyszczenia fantomowych endpointów (phantom janitor) wymiata te pozostałości:

- Endpointy, do których odwołują się wyłącznie usunięte aplikacje → są oznaczane jako fantomowe.
- Fantomowe endpointy starsze niż okno retencji są usuwane
  z magazynu stanu.
- Bazowe kontenery Dockera nie są usuwane, chyba że zostanie to wyraźnie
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

Łańcuch znaków przed `:` to nazwa logiczna używana w szablonach; zapis
`{ secret: 'X' }` odwołuje się do klucza w zaszyfrowanym magazynie sekretów
demona (`omnitron secret set X ...`). Sekrety są rozwiązywane
**w momencie wstrzykiwania** — nigdy nie są zapisywane na dysku.

## Kontrole stanu dla poszczególnych usług {#health-checks-per-service}

Kontrola stanu to pojedyncza para z dyskryminatorem `{ type, target }`,
a nie zestaw zagnieżdżonych bloków sond:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Cztery typy sond — `http`, `tcp`, `command` oraz `jsonrpc` (ten
ostatni dla demonów blockchainowych). Bramka infrastruktury używa ich
do określenia, kiedy zwolnić bramkę startową dla aplikacji zależnych.

## Integracja z bramką API {#api-gateway-integration}

Gdy skonfigurowano `gateway` (gotowy preset lub własną konfigurację), Omnitron
materializuje konfigurację OpenResty z Twojego `configDir` wraz
z automatycznie generowanymi mapami upstreamów. Odpowiada za to `gateway-generator.ts`.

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

Oznacza to, że proces Twojej aplikacji może zmieniać porty, a napisana
przez operatora konfiguracja nginx pozostaje bez zmian — wygenerowana mapa
upstreamów zawsze wskazuje na bieżącą lokalizację. Ustaw `GATEWAY_UPSTREAM_TRANSPORT=unix`
podczas kierowania ruchu do lokalnych gniazd domeny Unix; Omnitron otwiera warunkowe
reguły zapory TCP na hoście tylko wtedy, gdy wymagają tego upstreamy TCP.

## Publiczny ingress zarządzany przez hosta {#host-owned-public-ingress}

W przypadku wielodostępnych produkcyjnych hostów z systemem Linux `OmnitronInfra` jest właścicielem jednego
publicznego kontenera OpenResty, niezależnie od stosów aplikacji i restartów demona.
Ma on dedykowane etykiety `omnitron.host-ingress.*` i celowo pomija
`omnitron.managed`, etykiety projektu oraz stosu, dzięki czemu usuwanie stosów i zwykłe
`infra down` nigdy go nie wybierają. Stan oraz prywatne, niemodyfikowalne migawki certyfikatów
znajdują się w `~/.omnitron/host-ingress` (wykonuj kopię zapasową z restrykcyjnymi uprawnieniami);
publikacja używa `--pull never` wobec obrazu przypiętego skrótem `@sha256:...`,
blokady `flock` systemu Linux oraz ograniczonych limitów kontenera (`1` worker, `1` CPU,
`256 MiB` RAM, `64` PID-y, `64 MiB` tmpfs).

Skonfiguruj hosta jednorazowo (ustawienia są niemodyfikowalne po konfiguracji; nasłuchiwanie
warstwy sterowania wiąże się wyłącznie z `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` określa `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` oraz `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
lub `{ "mode": "direct", "trustedCidrs": [] }`). Nieznane hosty HTTP oraz nieznane
TLS SNI są odrzucane.

Aplikacje publikują trasy poprzez generacje compare-and-swap indeksowane
pełną krotką właściciela `(project, stack, app)` (`expectedGeneration: null` wyłącznie przy
pierwszej publikacji; upstreamy są ograniczone do literałów `127.0.0.1` lub
`::1`; `maxBodyBytes` domyślnie wynosi `16 MiB` z granicami `1–128 MiB`):

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron --json infra ingress status` | Status tylko do odczytu: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kontrola dopuszczenia tylko do odczytu (własność, zarezerwowane porty, schemat, zgodność SAN/klucza certyfikatu; raportuje `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Niemodyfikowalny staging + rzeczywiste `nginx -t` bez mutowania `current` (`nativeConfigValidated: true`, zwraca `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomowa publikacja dowiązania symbolicznego + potwierdzenie generacji przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie starszego układu `takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Usunięcie jednego właściciela `(project, stack, app)` przy jednoczesnym zachowaniu pozostałych dzierżawców w stanie nienaruszonym |
| `omnitron --json infra ingress restore <manifest>` | Wycofanie jednego właściciela do `fromGeneration` zabezpieczone przez `expectedGeneration` + `expectedOwnerRevision` bez wpływu na innych dzierżawców |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Wycofanie początkowego przekazania starszego źródła o sekwencji 1, zanim dołączy jakikolwiek drugi dzierżawca |
| `omnitron --json infra ingress recover` | Dokończenie lub wycofanie przerwanej publikacji bądź dziennika przejęcia po awarii |

Aby podczas wdrożenia przełączyć jednego dzierżawcę w tryb konserwacji bez zakłócania pracy
pozostałych, zachowaj jego domeny, TLS oraz `reservedPorts` i zastąp jego
lokalizacje wartością `[{ "path": "/", "deny": 503 }]` (serwuje `503`, `Retry-After: 60`,
`Cache-Control: no-store`). W celu początkowej migracji ze źródła zarządzanego przez aplikację w sieci hosta
przekaż deskryptor `takeover` (`containerId`, `containerName`,
`expectedLabels` oraz przypiętą sondę `certificateSha256` w formacie DER certyfikatu końcowego) przy pierwszym
wywołaniu `validate`/`apply`; `stack start --infrastructure preserve --dry-run` śledzi
zweryfikowanego poprzednika w ramach `retainedIngress`. Zobacz
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-INGRESS.md).

## Zachowane powiązania infrastruktury {#retained-infrastructure-bindings}

Podczas migracji stosu ze starszej infrastruktury zarządzanej przez hosta (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
działa przez lokalne gniazdo Unix jako jawny protokół powiernika wykorzystujący
dwustronne pieczętowanie Ed25519 + X25519 ECDH-ES/A256GCM:

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron retained-bindings identity` | Wyświetlenie tożsamości klucza publicznego powiernika na potrzeby dwustronnego pieczętowania |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Zatwierdzenie przejrzanego zgłoszenia starszego powiązania względem jego dokładnego skrótu deklaracji |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Zapieczętowanie lub zastosowanie zatwierdzonej kapsuły powiązania do nowego pliku wyjściowego |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Unieważnienie wcześniej zatwierdzonego zgłoszenia powiązania |

## Interfejs CLI {#cli-surface}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron infra up` | Uruchomienie całej infrastruktury |
| `omnitron infra down` | Zatrzymanie i usunięcie własnych samodzielnych kontenerów na podstawie zaobserwowanych identyfikatorów Docker ID. Ich wolumeny są zachowywane. Przestarzała flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentarz lokalnego hosta lub zaobserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzenie logów kontenera |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwarcie powłoki PostgreSQL lokalnego stosu lub jednorazowe wykonanie zapytania SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwarcie powłoki Redis lokalnego stosu lub wykonanie polecenia Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--dry-run]` | Rozwiązanie i uruchomienie skryptów migracji pakietów przestrzeni roboczej w kolejności zależności. Użyj `--dry-run`, aby podejrzeć pakiety. |
| `omnitron infra reset --yes` | Odtworzenie własnych samodzielnych kontenerów i ponowne użycie ich istniejących wolumenów. |

Gdy na jednym hoście działa kilka stosów z tą samą usługą, wskaż jawnie stos będący właścicielem. CLI dopasowuje etykiety projektu i stosu oraz otwiera badany kontener po identyfikatorze ID. Brakująca baza danych w zakresie aplikacji kończy polecenie błędem. W przypadku zdalnego stosu otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Pełna dokumentacja: [CLI / Infrastruktura](./cli.md#infrastructure).

## Tryby awarii {#failure-modes}

| Objaw | Przyczyna | Rozwiązanie |
| ----- | --------- | ----------- |
| Aplikacja utknęła na „waiting for infrastructure” | Krytyczna usługa jest niesprawna lub przekracza limit czasu | Sprawdź przez `omnitron infra status`; zwiększ `startupTimeout` |
| `omnitron infra up` zgłasza kolizję portów | Dwa stosy rywalizują o ten sam port | Użyj `portOffsets` w ustawieniach stosu |
| Reconciler ciągle odtwarza kontener | Obraz uległ zmianie, ale pamięć podręczna jest nieaktualna | `docker pull` lub `omnitron infra reset` |
| Widmowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Moduł czyszczący (phantom janitor) obsługuje to automatycznie; uruchom ponownie po upływie okna retencji |
| Kontrola stanu przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa / niezgodność sieci Docker | Sprawdź, czy kontener znajduje się we właściwej sieci; sprawdź `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na sztywno w kodzie aplikacji.** Cały sens tego
  podsystemu polega na jego wstrzykiwaniu. Czytaj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` przy kluczowych usługach.** Bez tego
  aplikacja uruchamia się przed gotowością bazy danych i ulega gwałtownej
  awarii. Domyślną wartością jest `true`; pozostaw ją.
- **Współdzielenie instancji `redis` między środowiskiem dev i staging bez przesunięć
  baz danych.** Przestrzenie kluczy kolidują ze sobą. Użyj `portOffsets` oraz
  `redisDbOffset`.
- **Używanie resetu kontenera do czyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Aby zmienić zawartość bazy danych, skorzystaj z jej własnej, zweryfikowanej procedury konserwacyjnej.
- **Osadzanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj
  szablonu `${secret:X}`; demon odszyfrowuje go w momencie wstrzykiwania.
- **Omijanie resolvera i ręczne pisanie konfiguracji Docker compose.**
  Rozbieżności względem `omnitron.config.ts` powodują ciągłe przeładowania reconcilera.

## Weryfikacja gotowości przed udostępnieniem {#readiness-before-provisioning}

Użyj `omnitron stack diagnose <project> <stack>` lub **Stacks → Diagnose** przed
uruchomieniem środowiska. Jest to obserwacja, a nie próbne wykonanie (dry-run)
hooków aplikacji. Rozwiązuje lokalny plan infrastruktury przy użyciu tego samego
resolvera co podczas udostępniania, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i zasobników przetrwają jawne nadpisania
portów lub poświadczeń. Sprzeczne deklaracje dla tego samego kontenera odrzucają
plan zamiast po cichu wybierać specyfikację pierwszej aplikacji.
Nieprawidłowy preset usługi powoduje błąd rozwiązywania zamiast powrotu do innego
starszego planu. Zobacz [raporty gotowości w Console](./console.md#stacks) w celu poznania zakresu oraz
[kody wyjścia CLI](./cli.md#stack-management) na potrzeby automatyzacji.

## Zobacz także {#see-also}

- [Konfiguracja](./configuration.md) — gdzie znajduje się `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — gdzie to pasuje w całości
