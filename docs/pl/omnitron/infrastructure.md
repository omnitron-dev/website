---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywne udostępnianie kontenerów Postgres / Redis / S3 / niestandardowych."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności Twoich aplikacji**. Aplikacja deklaruje, czego potrzebuje (bazę danych Postgres, instancję Redis, niestandardowego demona blockchain — cokolwiek). Stos będący właścicielem udostępnia brakujące usługi, rozwiązuje parametry połączenia i wstrzykuje je podczas uruchamiania aplikacji. Alokacja węzła lub stos zarządzany zewnętrznie korzysta z jawnych ustawień połączenia bez udostępniania kolejnej kopii tych usług.

Użyj [obszaru roboczego topologii](./topology.md), aby sprawdzić rozmieszczenie i powiązania. Naprawa międzywęzłowa, rozmieszczanie uwzględniające zasoby oraz odzyskiwanie danych są zgodne z [projektem płaszczyzny sterowania](./resilient-control-plane.md); samo udostępnienie kontenera nie zapewnia tych gwarancji.

Zweryfikowano względem `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera odpowiedniego dostawcę dla każdego stosu
- `container-runtime.ts` — dostawca Dockera
- `stack-infra-manager.ts` — cykl życia na poziomie stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — cykl życia współdzielonego ingressu hosta
- `host-ingress-config.ts` — konfiguracja bramy hosta
- `infrastructure-gate.ts` — bariera gotowości (blokuje start aplikacji do czasu, aż zależności będą zdrowe)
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

Warstwa ekosystemu mówi: „uruchamiamy Postgresa na porcie 5432 z tymi bazami danych”; warstwa aplikacji mówi: „potrzebuję dostępu do bazy danych `main` z tymi zmiennymi środowiskowymi”. Resolver łączy obie te warstwy.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności odpowiada na pytanie, czego potrzebuje aplikacja. Nie daje ono każdemu węzłowi uprawnień do udostępniania tej zależności ani uruchamiania jej migracji. Pole `infrastructureOwnership` stosu deklaruje tę odpowiedzialność:

| Tryb | Odpowiedzialność |
| --- | --- |
| `stack` (domyślny) | Stos scala wykryte wymagania z deklaracjami infrastruktury, udostępnia usługi i odpowiada za ich migracje |
| `controller` | Wygenerowana lokalna alokacja węzła uruchamia aplikacje przy użyciu ustawień połączenia dostarczonych przez kontroler; jej pole `managedOrigin` identyfikuje źródłowy projekt/stos |
| `external` | Stos uruchamia aplikacje względem jawnie skonfigurowanych, istniejących usług; zewnętrzny operator odpowiada za udostępnianie i migracje |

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

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego. Ponowne uruchomienie jego alokacji węzła nie może ponownie interpretować wymagań aplikacji jako nowych kontenerów `sample/deployed`, podstawiać domyślnych punktów końcowych bazy danych/Redisa ani ponownie uruchamiać migracji. Wygenerowana alokacja zachowuje rozwiązaną konfigurację aplikacji oraz jej jawne powiązanie źródłowe. Dotyczy to etapów udostępniania i migracji w Omnitron; własne hooki startowe aplikacji nadal podlegają jej własnej konfiguracji i muszą respektować tę samą politykę własności.

Tryby bez własności mają zastosowanie wyłącznie do lokalnych alokacji aplikacji, a nie do zdalnego/klastrowego stosu kontrolera. Odrzucają deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślne ustawienia ekosystemu należące do innych stosów; połączenia aplikacji należy podawać jawnie. Stos będący właścicielem może nadal używać zewnętrznych nadpisań dla poszczególnych usług, gdy tylko część zależności jest zewnętrzna. Diagnostyka własności odróżnia te przypadki od niedostępnego demona Dockera. Zewnętrzna gotowość pozostaje **nieznana**, dopóki osiągalność punktu końcowego, poświadczenia i schemat nie zostaną zweryfikowane odpowiednimi kontrolami; pominięcie udostępniania nie jest dowodem na to, że baza danych jest gotowa.

Odświeżenie własności może zwolnić przestarzałe monitory działające w procesie, gdy stos traci własność. Nie zatrzymuje ono ani nie usuwa kontenerów, nie modyfikuje wolumenów ani nie uruchamia migracji. Starsza alokacja z `managedOrigin`, ale bez jawnego trybu własności, kończy się błędem (fail-closed) do czasu migracji. Starsza niepowiązana wygenerowana konfiguracja nie może zostać zidentyfikowana na podstawie samej nazwy; wymaga zaudytowanego powiązania źródłowego i kompatybilnego środowiska uruchomieniowego. Nowy generator nie naprawia wstecznie działających węzłów.

Zatrzymanie konserwacyjne z opcją `--keep-infrastructure` również zachowuje trwałą politykę zachowania zasobów. Przejrzane uruchomienie z zachowaniem infrastruktury ponownie sprawdza istniejące zasoby natywne bez udostępniania ani ponownego uruchamiania konfiguracji i migracji. Zwykłe uruchomienia i autostart nie mogą obejść tej polityki. Postępuj zgodnie z [przeglądem uruchomienia z zachowaniem infrastruktury](./cli.md#restart-with-preserved-infrastructure) podczas wznawiania zachowanego wydania; osobno przejrzane uzgadnianie wybieraj wyłącznie wtedy, gdy takie zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usługi {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda kondycji oraz ukończona konfiguracja usługi to trzy odrębne fakty. Omnitron przechowuje wszystkie trzy. Preset z `postProvision` musi zakończyć się pomyślnie, zanim infrastruktura uzyska stan gotowości. Utworzenie bazy danych PostgreSQL wraz z wymaganymi rozszerzeniami oraz utworzenie zasobnika MinIO z wyłączonym dostępem anonimowym to wymagane elementy konfiguracji. Częściowe powodzenie nie pozwala stosowi zgłosić gotowości; diagnostyka wskazuje nieudaną deklarację.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status <project> <stack>`, aby zobaczyć stan konfiguracji i jego przyczynę. Console prezentuje te same dane w sekcjach Containers oraz infrastruktury stosu. Kolumna kondycji Dockera pozostaje wynikiem natywnej sondy; może wskazywać `healthy` obok nieudanej konfiguracji. `pending` oznacza, że konfiguracja nie została jeszcze ukończona, `ready` potwierdza ukończenie dla obserwowanej generacji kontenera, a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji oznacza stan **niezweryfikowany**; starszy demon lub samo zestawienie natywne nie mogą potwierdzić, że konfiguracja zakończyła się pomyślnie. Gdy lokalny demon jest niedostępny, nieograniczone polecenie `infra status` oznacza dane wyłącznie natywne.

Bez `--stack` inwentaryzacja obejmuje tę maszynę. Z `--stack example/dev` kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne kontenery na podstawie ich zarejestrowanych etykiet własności. W przypadku stosu zdalnego lub klastrowego odpowiedź pochodzi z jego węzłów. Węzeł zgłaszający zero usług jest identyfikowany osobno od węzła, który nie przesłał swojej inwentaryzacji. Niepełne pokrycie per węzeł zwraca niezerowy kod wyjścia i zachowuje wiersze z odpowiadających węzłów. Jeśli kontroler nie może rozwiązać żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym wycofywaniem (bounded backoff), o ile pozwala na to natywna kondycja. Nie powoduje to restartu kontenera, który poza tym jest zdrowy. Nowa tożsamość kontenera, czas restartu lub zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie. Przekazanie backendu zachowuje obserwacje; natywne odpytywanie nie może wymazać nieudanej konfiguracji. Starszy backend nie egzekwuje tych nowych mechanizmów diagnostyki konfiguracji po wycofaniu wersji.

Niestandardowe hooki presetów muszą być idempotentne i rzucać wyjątek w przypadku niepowodzenia dowolnego wymaganego kroku. Rozszerzenia PostgreSQL muszą istnieć w wybranym obrazie. Ponowne próby konfiguracji MinIO przywracają `anonymous=none` nawet dla zasobnika utworzonego przez starszą konfigurację. Błędy konfiguracji wykorzystują diagnostykę Titan i redagują znane poświadczenia usług przed skróceniem tekstu. Wynik gotowości infrastruktury nie potwierdza migracji schematu aplikacji, usług zewnętrznych ani kompleksowej kondycji aplikacji; te elementy mają osobne kontrole.

Natywny test regresji `node test/runtime/preset-readiness.mjs dist` (z katalogu `apps/omnitron` po zbudowaniu) wymaga buforowanych obrazów presetów PostgreSQL i MinIO. Tworzy on wyłącznie prywatne kontenery bez sieci i publikowanych portów, z ograniczonym CPU/pamięcią oraz danymi w pamięci, a następnie usuwa dokładnie te kontenery.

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

- **Skrót presetu** — `{ preset: 'postgres', config?: {...} }`. Rejestr presetów rozwija go do pełnego `IServiceRequirement`.
- **Pełne wymaganie** — bezpośredni obiekt `IServiceRequirement` dla usług niestandardowych.

### Wbudowane presety {#built-in-presets}

| Preset | Typ | Domyślne porty | Uwagi |
| ------ | --- | -------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | cache | `6379` | Konfigurowalna polityka `maxmemory` |
| `minio` | magazyn obiektów | `9000` (API), `9001` (konsola) | Zasobniki, limity (quota), dostęp publiczny/prywatny |
| `openresty` | brama | `8080` | Montuje `configDir`, Lua z przeładowaniem na gorąco |
| `tor` | demon | konfigurowalne | Obsługa usług ukrytych |

Presety są wersjonowane: podbicie wersji omnitron może zmienić domyślne ustawienia presetów, ale każdy projekt przypina własną konfigurację ekosystemu.

### Starsza struktura {#legacy-shape}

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

Nadal działa dla zachowania kompatybilności wstecznej, ale docelową, kanoniczną formą jest ujednolicona mapa `services: { ... }`.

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

Resolver scala tę konfigurację z deklaracją na poziomie ekosystemu i generuje wstrzykiwanie zmiennych środowiskowych dla poszczególnych aplikacji.

### Skrócone deklaracje logiczne {#shorthand-booleans}

| Deklaracja | Efekt |
| ---------- | ----- |
| `"database": true` | Automatycznie tworzy jedną bazę danych dla tej aplikacji we współdzielonym Postgresie; wstrzykuje `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Wskazówka dotycząca dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest wyłącznie `postgres`) |
| `"redis": true` | Automatycznie przypisuje indeks bazy Redis we współdzielonym kontenerze Redis; wstrzykuje `REDIS_URL` |
| `"s3": true` | Domyślny zasobnik we współdzielonym MinIO (zbudowanym z dostarczonego pliku Dockerfile dla MinIO, chyba że przypięto przez `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany zasobnik z limitem miejsca |

`database.dedicated` oraz `redis.dedicated` istnieją w interfejsie TypeScript dla przyszłej kompatybilności, ale **nie są odczytywane** przez resolver — każda aplikacja w stosie współdzieli jeden kontener PostgreSQL (osobne bazy danych) oraz jeden kontener Redis (osobne indeksy DB). Użyj osobnego stosu lub jawnego hosta `serviceOverrides.external`, gdy aplikacja wymaga odizolowanego serwera.

### Niestandardowa infrastruktura {#custom-infrastructure}

Dla aplikacji wymagających infrastruktury wykraczającej poza presety zadeklaruj pełny obiekt `IServiceRequirement` w sekcji `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — uniwersalna struktura {#iservicerequirement--the-universal-shape}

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

Wartości `env` obsługują trzy symbole zastępcze:

| Szablon | Rozwiązywana wartość |
| ------- | -------------------- |
| `${host}` | Rozwiązana przez provisioner nazwa hosta / adres IP |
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

Podczas uruchamiania aplikacja otrzymuje dosłowne wartości `SEARCH_URL=http://localhost:9200` oraz `SEARCH_API_KEY=<decrypted value>`.

### Tryby sieciowe {#network-modes}

`networkMode` pozwala jednej deklaracji udostępniać zasoby w różny sposób w zależności od środowiska:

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

Ustaw `networkMode` na poziomie stosu lub przez zmienną środowiskową; resolver wybierze pasujący wariant.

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

**Bramka infrastruktury** (`infrastructure-gate.ts`) blokuje uruchomienie aplikacji do momentu, aż każda usługa z `critical: true` będzie zdrowa. Usługi niekrytyczne działają w trybie best-effort.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — wyłącza udostępnianie, wskazuje na istniejący serwer.
- `docker: { ... }` — nadpisuje konfigurację Dockera.
- `bareMetal: { ... }` — nadpisuje konfigurację bare-metal.
- `startupTimeout?: number` — nadpisuje limit czasu gotowości przy uruchomieniu (ms).
- `disabled: true` — całkowicie pomija tę usługę dla tego stosu.

Nadpisania mogą również dotyczyć konkretnych aplikacji przy użyciu kluczy `<appName>/<serviceName>`:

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
3. Uruchamia kontener z zadeklarowanymi portami / wolumenami / zmiennymi środowiskowymi.
4. Odpytuje healthcheck Dockera aż do uzyskania stanu healthy (lub upłynięcia `startupTimeout`).
5. Raportuje `ContainerState` do resolvera.

Cykl życia kontenerów podlega uzgadnianiu — dostawca okresowo weryfikuje, czy zadeklarowane usługi odpowiadają uruchomionym kontenerom. Kontenery odbiegające od konfiguracji są restartowane, a osierocone są usuwane.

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

Zauważ, że `volumes` to **mapa** (`name → path | spec`), a nie tablica, natomiast zmienne środowiskowe kontenera konfiguruje się przez `environment` (nie `env`). Nie ma pól `privileged` ani `capabilities`.

### Limity zasobów kontenera {#container-resource-limits}

`docker.resources` ma zastosowanie zarówno do kontenerów usług, jak i aplikacji Dockerowych poprzez ten sam alokator:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Rozmiary pamięci wykorzystują binarne jednostki Dockera. Dodatni limit lub rezerwacja RAM muszą wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać niezerowego twardego limitu. Rezerwacja jest wartością docelową typu soft, a nie twardym ograniczeniem. Zerowa wartość pamięci lub CPU usuwa dany limit; nie konfiguruje ona przestrzeni wymiany (swap). Wartości CPU muszą być skończone, nieujemne i dokładnie reprezentowalne w jednostkach nano CPU. Zerowy rozmiar pamięci współdzielonej wybiera wartość domyślną Dockera. Pole najwyższego poziomu `docker.shmSize`, jeśli jest obecne, nadpisuje `docker.resources.shmSize`.

Walidacja uruchamia się przed utworzeniem sieci, wolumenów lub kontenerów. Po utworzeniu Omnitron sprawdza rzeczywistą konfigurację `HostConfig` Dockera, w tym nadpisania limitów CPU (CPU-quota); sama etykieta z pożądaną specyfikacją nie jest dowodem na to, że limity są egzekwowane. Ta sama obserwacja uczestniczy w uzgadnianiu infrastruktury oraz przejmowaniu zasobów podczas przekazania (handoff).

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów bez przekazywania ich do Dockera. Uzgadnianie zgłasza teraz takie kontenery jako wymagające ponownego utworzenia, w tym również w przypadku usług stanowych. Przed oknem serwisowym sprawdź plan, nazwane wolumeny, przypięcia obrazów oraz rzeczywiste limity. Przekazanie backendu musi odrzucić niezgodną infrastrukturę zamiast akceptować ją po cichu; gdy wymagane jest ponowne utworzenie, należy spodziewać się nowych identyfikatorów kontenerów. Istniejące nazwane wolumeny są ponownie wykorzystywane, ale zastąpienie kontenera przerywa działanie usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane wolumeny są tworzone na żądanie i przetrwają restarty kontenerów. Montowania typu bind odczytują ścieżki na hoście dokładnie tak, jak zostały podane.

## Dostawca bare-metal {#bare-metal-provider}

Dla stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera) zadeklaruj wskazówki provisioningowe dla bare-metal. Informują one Omnitrona, jak zainstalować / zlokalizować / zweryfikować usługę na hoście docelowym:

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

W przypadku zewnętrznego hosta, którym nie zarządzasz, preferuj użycie `serviceOverride` na poziomie stosu z `external: { host, ports }` (patrz niżej) — wyłącza to provisioning i jedynie spina połączenie.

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

Nie ma tu warstwy wykrywania usług (brak dostawcy `consul` / `k8s`) — konfiguracja bare-metal opisuje instalację oraz układ na dysku. Aktywne zewnętrzne punkty końcowe podpina się poprzez `serviceOverrides.external`.

### Śledzenie pakietów hosta {#tracking-host-packages}

Zadeklaruj zależności hosta w wariancie bare-metal, który z nich korzysta. Na przykład usługa używająca systemowego proxy Tor może śledzić wydanie stabilne dla dystrybucji hosta.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Opcjonalne repozytorium HTTPS wybiera swój kanał binarny `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle z ograniczonym zakresem klucza `Signed-By`. Bez repozytorium kandydata wybiera polityka APT hosta. Zależność systemd taka jak `Requires=tor@default.service` ustala kolejność usług i nie niesie ze sobą żadnego ograniczenia wersji pakietu.

Polecenie `omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje wersje zainstalowane oraz kandydujące, wstrzymania pakietów i niezgodności źródeł. Administratorzy mogą zapoznać się z tymi samymi danymi w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Provisioning stosu odświeża listy pakietów w nieuprzywilejowanym, prywatnym katalogu stanu APT o uprawnieniach `0700` przed rozwiązaniem wersji. Podgląd wymienia wszelkie nowe zależności przechodnie. Provisioning ponownie sprawdza wybór i odmawia wykonania usunięć, obniżeń wersji (downgrade), zmian w innych zainstalowanych pakietach oraz zmiany zestawu zależności. Skrypty opiekuna pakietu mogą restartować usługi, więc aktualizacje na żywo należy weryfikować w oknie serwisowym. Kontrole pakietów uruchamiają się podczas inspekcji i provisioningu. Jeśli potrzebujesz aktualizacji pomiędzy wdrożeniami, skonfiguruj zaplanowaną konserwację poprawek na hoście.

W przypadku usług bare-metal dostarczanych jako zweryfikowane archiwa zamiast pakietów dystrybucyjnych zadeklaruj `binaryRelease` (`name`, `version`, `executables` oraz specyficzne dla architektury `archives[arch]` z polami `url`, `sha256` i opcjonalnym `directory`). Provisioning weryfikuje skrót archiwum i wypakowuje pliki wykonywalne do katalogu `/opt/omnitron/binaries/<name>/<version>` przy użyciu weryfikatora Python 3.9+ hosta.

Preset Dockerowy `tor` ma odrębny cykl życia pakietów. Jego punkt wejścia oparty na Alpine 3.24 rozwiązuje pakiet Tor z gałęzi stabilnej podczas startu, również wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje bieżące pliki binarne aż do restartu. Inspekcję proxy systemowego oraz bramy onion należy przeprowadzać niezależnie.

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

Stan zdrowia jest bieżącą sondą Dockera wyłącznie wtedy, gdy kontener ma status `running`. Kontener zatrzymany, wstrzymany lub restartujący się zgłasza swój status cyklu życia oraz `health: none`; zapisany wynik sondy Dockera z poprzedniego uruchomienia nie jest ponownie używany jako bieżący werdykt. Pola `startedAt` i `healthCheck` (`{ completedAt, exitCode }`) są wypełniane w `IStackInfraStatus['services'][name]` tylko wtedy, gdy kontener ma status `running`, `exitCode` jest bezpieczną liczbą całkowitą, a porównanie z precyzją nanosekundową potwierdza `completedAt >= startedAt` — sondy z wcześniejszej inkarnacji kontenera są odrzucane nawet w obrębie tej samej milisekundy. `healthCheck` to metadane diagnostyczne dla ostatniej zakończonej natywnej sondy (odrębne od zagregowanego `health`, mogące się powtarzać między odpytaniami, dopóki nie zakończy się nowsza sonda). Dopuszczanie w ramach zachowania stanu (preservation admission) oraz `doctor` (`infra.health-probe`) wymuszają świeże natywne sondy: zagregowany ciąg `healthy` Dockera nie jest już wystarczający, jeśli najnowsza zakończona sonda dla bieżącej pary `(containerId, startedAt)` jest nieobecna, nieaktualna (domyślnie starsza niż 60 sekund lub `interval + timeout`) albo zakończyła się niepowodzeniem (`exitCode !== 0` lub `failingStreak > 0`); wstępna kontrola zachowania stanu zgłasza `probe-pending`, gdy nieaktualna lub nieudana sonda dotyczy skądinąd zdrowej, niezmienionej generacji kontenera (pozwalając akceptacji po uruchomieniu poczekać w ramach jej limitu czasu obserwacji), i blokuje proces statusem `probe-unverified`, gdy nie można potwierdzić dowodu z sondy. Błędy zakończenia, zabicia przez OOM oraz ich przyczyny pozostają dostępne w polu `error`. Ten sam odczyt zasila CLI, Console (**Not ready**) oraz topologię.

Po restarcie lokalnego demona Dockera zachowane kontenery z polityką `always`/`unless-stopped`, które zakończyły pracę z kodem `255`, są automatycznie odzyskiwane, jeśli kontener sąsiedni zrestartował się w ciągu dwóch minut, a przeładowana brama checkoutu weryfikuje swoje zamontowane drzewa i bajty Lua względem workerów zastępczych (użyj `omnitron stack revalidate --checkout-restart` lub `xec update revalidate`, aby połączyć starsze backendy).

## Pętla uzgadniania {#reconcile-loop}

Wewnątrz demona działa okresowy proces uzgadniający (reconciler):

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

Proces uzgadniający uruchamia się co 30 s, a także na żądanie (`omnitron infra up` /
`infra down`).

### Stosowanie zmienionych deklaracji {#applying-changed-declarations}

Po ponownym wczytaniu konfiguracji projektu uruchomienie zatrzymanego lub uszkodzonego stosu
ponownie rozwiązuje bieżącą deklarację infrastruktury. Lokalny menedżer oraz
węzeł docelowy stosują ten plan tą samą ścieżką aprowizacji. Istniejący
obserwator jest używany ponownie; jego pierwsza deklaracja nie stanowi trwałej pamięci podręcznej.
Uruchomienie już działającego stosu pozostaje idempotentne i nie wdraża zmian konfiguracji.

Zmiana obrazu, zmiennych środowiskowych, montowań, polecenia lub natywnej kontroli stanu przechodzi
przez standardowe uzgadnianie specyfikacji. Odtwarzane są wyłącznie kontenery, których dotyczy zmiana;
niezmienione usługi zachowują swoje natywne tożsamości. Nazwane wolumeny pozostają na miejscu.
Zmiana konfiguracji bazy danych lub bucketa unieważnia poprzedni wynik gotowości, nawet
jeśli specyfikacja kontenera nie uległa zmianie, a wymagana konfiguracja musi ponownie zakończyć się powodzeniem.
Zastąpienie kontenera może przerwać działanie danej usługi — zaplanuj tę przerwę
i zweryfikuj zgodność danych oraz schematu przed zastosowaniem zmienionej deklaracji.

Kompletny kandydat jest rozwiązywany przed zastąpieniem poprzedniej definicji.
Wcześniejsze cykle kontroli stanu, natywne uzgadnianie i czyszczenie endpointów są najpierw drenowane.
Współbieżne aprowizowanie, zatrzymanie, odświeżenie własności lub przekazanie backendu nie może po cichu
potwierdzić kolidującej operacji dla tego samego stosu. Nieudana ponowna próba zachowuje
obserwatora oraz zaakceptowany stan docelowy na potrzeby diagnostyki i ponowienia. Błędne rozwiązanie
pozostawia poprzednią definicję nienaruszoną.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa ono samego
kontenera ani jego danych. Jawne usunięcie nadal wymaga standardowej, weryfikowanej ścieżki
zatrzymania dla zasobów należących do stosu. Odświeżenie własności służące wyłącznie monitorowaniu
również pozostaje oddzielne — nie może zmienić specyfikacji zachowanego kontenera.

Uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
z katalogu `apps/omnitron` po zbudowaniu, aby przetestować natywną rekonfigurację, idempotentne
ponawianie oraz weryfikowane zatrzymanie/uruchomienie z zachowanym znacznikiem wolumenu (volume sentinel).
Środowisko testowe wykorzystuje dwa odizolowane kontenery z lokalnie zapisanego obrazu `alpine:3.24`,
nie publikuje żadnych portów i po weryfikacji usuwa wyłącznie własne kontenery oraz tymczasowy wolumen.

### Zatrzymany kontener uruchamia się ponownie {#a-container-you-stopped-comes-back}

To zachowanie operatorzy napotykają jako pierwsze i łatwo pomylić je z czymś innym.
**Zadeklarowana usługa, która nie działa, jest uruchamiana ponownie w ciągu jednego cyklu** —
do 30 sekund po zatrzymaniu polecenie `docker stop` wygląda na cofnięte.
Demon zapisuje w logach `Service not running — auto-restarting`.

Warto o tym wiedzieć przed próbą odtworzenia awarii infrastruktury:
`docker stop sample-dev-redis` działa tylko do następnego cyklu uzgadniania,
zamiast utrzymywać usługę wyłączoną. Własny licznik `RestartCount` kontenera
pozostaje na poziomie `0` — to nie Docker go zrestartował — podczas gdy `StartedAt` przesuwa się naprzód,
po czym można odróżnić to zachowanie od polityki restartów Dockera. Aby utrzymać usługę zatrzymaną,
zatrzymaj ją przez `omnitron infra down` (co jest zadeklarowaną intencją, a nie dryfem
korygowanym przez proces uzgadniający) albo uruchom jednorazowy kontener niezarządzany przez demona.

### Kiedy przestaje próbować {#when-it-stops-trying}

Nieudany restart uruchamia wykładnicze wycofywanie (exponential backoff): 30 sekund, podwajane
aż do limitu 15 minut. Odzyskiwanie działającego kontenera w stanie **unhealthy** korzysta z tego samego
opóźnienia i zlicza każdą próbę odtworzenia, włącznie z udanym utworzeniem, po którym nowy
kontener nie stał się sprawny. Stan `starting`, nieznany stan zdrowia oraz samo udane wywołanie
utworzenia nie potwierdzają odzyskania sprawności. Działający kontener zaobserwowany jako `healthy`
(lub niedeklarujący natywnej sondy), bez błędów w wymaganej konfiguracji wstępnej, zeruje opóźnienie.
Czas wycofania pozostaje widoczny w logu diagnostycznym demona.

Odzyskiwanie kontenera w stanie unhealthy wymaga spełnienia wszystkich poniższych warunków:

- Różnych ukończonych, nieudanych sond Dockera dla tego samego pełnego identyfikatora kontenera oraz
  `StartedAt`; ponowne odczytanie jednego wyniku z pamięci podręcznej nie liczy się jako kolejna awaria.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tego niesprawnego wcielenia
  kontenera, wraz z nową awarią w terminie lub po nim.
- Ostatniej sondy nie starszej niż 60 sekund, niedatowanej w przyszłości ani przed bieżącym
  uruchomieniem kontenera. Brakujące lub nieprawidłowe natywne dowody pozostawiają kontener
  na miejscu i logują powód oczekiwania na odzyskanie.
- Upłynięcia opóźnienia ponowienia oraz świeżej natywnej inspekcji bezpośrednio przed
  usunięciem. Kontener, który odzyskał sprawność, został zrestartowany lub zastąpiony, anuluje tę decyzję.

Własny stan `restarting` Dockera jest pozostawiany jego natywnej polityce restartów. Automatyczne
odzyskiwanie sprawności oraz zwykła aprowizacja korzystają z tej samej blokady mutacji na kontener
i oba procesy są drenowane przed przekazaniem własności monitorowania. Usunięty może zostać wyłącznie
dokładny natywny identyfikator z pasującymi etykietami alokacji Omnitron. Wyjście polecenia sondy
jest wykluczone z `healthCheck`; metadane zawierają wyłącznie czas zakończenia oraz kod wyjścia,
dzięki czemu dane wyjściowe polecenia nie mogą wyciec przez to pole diagnostyczne.

Przekazanie backendu zachowuje natywne dowody awarii oraz opóźnienia ponownych prób. Zaimportowanie
starszej migawki rozpoczyna nowe okno potwierdzenia: historyczna liczba odpytań nie może
dowodzić odrębnych awarii. Wycofanie do starszego backendu przywraca politykę odzyskiwania
tej wersji; nie zachowuje ono nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływający okres karencji, uruchom
`node test/runtime/native-health-recovery.mjs dist` z katalogu `apps/omnitron` po
zbudowaniu. Test używa lokalnie zapisanego obrazu `alpine:3.24` w jednym jednorazowym kontenerze z limitem
0.25 CPU i 32 MiB pamięci, bez sieci, portów i wolumenów. Obserwuje rzeczywistą awarię
i odzyskanie sprawności przez co najmniej 60 sekund, a następnie usuwa wyłącznie własny kontener.

## Porządkowanie widmowych endpointów {#phantom-endpoint-janitor}

Aplikacje, które uległy awarii lub zostały usunięte, pozostawiają w magazynie stanu
nieaktualne wstrzyknięcia zmiennych środowiskowych. Proces porządkujący (phantom janitor) wymiata je w następujący sposób:

- Endpointy, do których odwołują się wyłącznie usunięte aplikacje → są oznaczane jako widmowe (phantom).
- Widmowe endpointy starsze niż okno retencji są usuwane
  z magazynu stanu.
- Bazowe kontenery Dockera nie są usuwane, chyba że zostanie to jawnie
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

Łańcuch znaków przed `:` to nazwa logiczna używana w szablonach;
`{ secret: 'X' }` odwołuje się do klucza w szyfrowanym magazynie sekretów
demona (`omnitron secret set X ...`). Sekrety są rozwiązywane
**w momencie wstrzyknięcia** — nigdy nie są zapisywane na dysku.

## Kontrole stanu dla usług {#health-checks-per-service}

Kontrola stanu to pojedyncza rozróżniana para `{ type, target }`,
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
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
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
zwolnić blokadę uruchomienia dla aplikacji zależnych.

### Ograniczone sondy JSON-RPC i prywatne konta sond {#bounded-jsonrpc-probes}

Kontrole stanu JSON-RPC zachowują swoje dotychczasowe polecenie `CMD-SHELL` oraz
`containerSpecHash`, chyba że włączysz `boundedProbe: true` (jawnie podane
`docker.healthCheck` zawsze ma pierwszeństwo). Przełączenie `boundedProbe` zmienia
niemutowalną kontrolę stanu Dockera i wymaga weryfikowanego zastąpienia kontenera w
obu kierunkach (`--infrastructure preserve` odrzuca niezgodności specyfikacji):

- **Budżetowane limity czasu i bezpieczne flagi `curl`:** Wymaga zewnętrznego parametru Dockera `timeout >= 2ms`
  (domyślnie `'10s'`). Omnitron przydziela całkowity czas transferu na poziomie 80% limitu czasu Dockera,
  a limit czasu połączenia na połowę tej wartości, maksymalnie do `2s` (min. `1ms`; np. `10s`
  → `2s` połączenia, `8s` `--max-time`) i uruchamia `curl -q -sf --globoff --noproxy '*'`
  (wyłączając `.curlrc`, serwery proxy oraz rozwijanie wzorców URL). Bez `requireResult`
  zastępuje zewnętrzną powłokę poleceniem `exec curl ... --output /dev/null`.
- **Ścisła walidacja JSON-RPC 2.0 (`requireResult: true`):** Wymaga
  `boundedProbe: true`, `curl` 8.4+ oraz `jq` wewnątrz kontenera. Ogranicza rozmiar odpowiedzi
  za pomocą `--max-filesize 65536` (64 KiB) i weryfikuje kod wyjścia curl `0`, kod HTTP `200`
  oraz pojedynczy obiekt JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, brak pola
  `error`, `has("result")`, `.result != null` — wartości `false` i `0` są poprawne —
  oraz skończone liczby). Brak `jq` powoduje niepowodzenie sondy; treść odpowiedzi oraz błędy parsowania są
  odrzucane, aby wyjście sondy nie mogło wyciec.
- **Ścisły profil strumieniowy (`resultProfile: 'strict-v1'`):** Opcjonalne utwardzenie
  wymagające `boundedProbe: true`, `requireResult: true`, zewnętrznego parametru Dockera
  `timeout >= 1s`, powłoki POSIX `/bin/sh`, `curl` 8.4+, `jq` 1.7+ (`--stream`), narzędzia GNU
  coreutils `timeout` (sygnalizacja grupy procesów bez `--foreground`) oraz
  procesu init kontenera zbierającego zakończone procesy potomne. `curl` otrzymuje 70%
  limitu czasu Dockera (`--max-filesize 65536`), niezależny watchdog `LC_ALL=C timeout
  --signal=KILL` ustawiony na 80% kończy całą grupę procesów (w tym
  zawieszony parser `jq`), a `jq -ne --stream` odrzuca zduplikowane pola najwyższego poziomu
  koperty (w tym zapisy z sekwencjami ucieczki oraz rozłączne wartości obiektów),
  głębokość zagnieżdżenia `> 64` oraz liczby nieskończone/NaN, zanim `jq` zdąży je
  zredukować. Pominięcie `resultProfile` zachowuje istniejące generowane polecenia
  co do bajta.
- **Poświadczenia sond dostarczane z sejfu (`probeNetrcFile` / `probeNetrcAuth`):**
  Aprowizuj lub rotuj poświadczenia poleceniem
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  które zapisuje plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (uprawnienia `0600` w katalogu
  `0700`). Zamontuj **katalog nadrzędny** w trybie tylko do odczytu (`readonly: true`,
  nigdy jako bezpośrednie powiązanie pliku, które przypina stary i-węzeł podczas atomowych rotacji) w
  `docker.volumes`, a następnie ustaw `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` i pomiń osadzone
  `auth`. Demony uwierzytelniane za pomocą ciasteczek wymagają własnego `command` lub `docker.healthCheck`.

## Integracja z bramą API {#api-gateway-integration}

Gdy `gateway` jest skonfigurowane (preset lub konfiguracja własna), Omnitron
materializuje konfigurację OpenResty na podstawie Twojego `configDir` oraz
automatycznie generowanych map upstreamów (renderowanych przez `gateway-render.ts` i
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

Oznacza to, że proces aplikacji może zmieniać porty, a napisana przez operatora
konfiguracja nginx pozostaje bez zmian — wygenerowana mapa upstreamów
zawsze wskazuje bieżącą lokalizację. Ustaw `GATEWAY_UPSTREAM_TRANSPORT=unix`,
gdy kierujesz ruch do lokalnych gniazd domeny Unix; Omnitron otwiera warunkowe
reguły zapory TCP na hoście tylko wtedy, gdy wymagają tego upstreamy TCP.

## Publiczny ingress zarządzany przez hosta {#host-owned-public-ingress}

Na wielodostępnych produkcyjnych hostach Linux `OmnitronInfra` zarządza jednym publicznym kontenerem OpenResty niezależnie od stosów aplikacji i restartów demona. Posiada on dedykowane etykiety `omnitron.host-ingress.*` i celowo pomija `omnitron.managed`, etykiety projektu oraz etykiety stosu, dzięki czemu usuwanie stosów i zwykłe `infra down` nigdy go nie obejmują. Stan oraz prywatne, niezmienne migawki certyfikatów znajdują się w `~/.omnitron/host-ingress` (twórz kopie zapasowe z restrykcyjnymi uprawnieniami); publikacja używa `--pull never` wobec obrazu przypiętego przez skrót `@sha256:...`, blokady `flock` systemu Linux oraz ograniczonych limitów kontenera (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID-y, `64 MiB` tmpfs).

Skonfiguruj hosta jednorazowo (ustawienia są niezmienne po konfiguracji; listener sterujący nasłuchuje wyłącznie na `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` określa `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` oraz `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` lub `{ "mode": "direct", "trustedCidrs": [] }`). Nieznane hosty HTTP oraz nieznane TLS SNI są odrzucane.

Aplikacje publikują trasy poprzez generacje compare-and-swap indeksowane pełną krotką właściciela `(project, stack, app)` (`expectedGeneration: null` wyłącznie przy pierwszej publikacji; upstreamy są ograniczone do literałów `127.0.0.1` lub `::1`; `maxBodyBytes` ma wartość domyślną `16 MiB` z zakresem `1–128 MiB`):

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron --json infra ingress status` | Status tylko do odczytu: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Weryfikacja dopuszczenia tylko do odczytu (własność, zarezerwowane porty, schemat, zgodność SAN/klucza certyfikatu; zgłasza `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Niezmienny staging + rzeczywiste `nginx -t` bez modyfikowania `current` (`nativeConfigValidated: true`, zwraca `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomowa publikacja dowiązania symbolicznego + potwierdzenie generacji przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie legacy `takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Usunięcie jednego właściciela `(project, stack, app)` przy zachowaniu pozostałych dzierżawców bez zmian |
| `omnitron --json infra ingress restore <manifest>` | Wycofanie jednego właściciela do `fromGeneration` chronione przez `expectedGeneration` + `expectedOwnerRevision` bez wpływu na pozostałych dzierżawców |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Wycofanie początkowego przekazania originu legacy o sekwencji 1, zanim dołączy jakikolwiek drugi dzierżawca |
| `omnitron --json infra ingress recover` | Dokończenie lub wycofanie przerwanego dziennika publikacji albo przejęcia po awarii |

Aby wprowadzić jednego dzierżawcę w tryb konserwacji podczas wdrożenia bez zakłócania pracy pozostałych dzierżawców, zachowaj jego domeny, TLS i `reservedPorts` oraz zastąp jego lokalizacje przez `[{ "path": "/", "deny": 503 }]` (zwraca `503`, `Retry-After: 60`, `Cache-Control: no-store`). W przypadku początkowej migracji z originu w sieci hosta zarządzanego przez aplikację dostarcz deskryptor `takeover` (`containerId`, `containerName`, `expectedLabels` oraz przypiętą sondę `certificateSha256` w formacie DER certyfikatu końcowego) przy pierwszym `validate`/`apply`; `stack start --infrastructure preserve --dry-run` śledzi zweryfikowanego poprzednika w ramach `retainedIngress`. Pełne `stack stop` może teraz dokończyć usuwanie oryginalnego projektu po wycofaniu jego tras, weryfikując późniejszą generację serwującą, aktywne proxy hosta oraz wycofaną tożsamość poprzednika, jednocześnie blokując automatyczne ponowne utworzenie podczas niepełnego zatrzymania. Zobacz [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md).

## Katalogi główne pamięci masowej i rezerwacje wsadowe {#storage-roots-and-batch-reservations}

Długotrwałe zadania powiększające lokalne wolumeny lub obiektową pamięć masową MinIO mogą koordynować dostępną pojemność za pomocą rezerwacji SQLite zarządzanych przez kontroler, zamiast konkurować o wolne miejsce na dysku. Zapisz lokalne dla instancji identyfikatory systemów plików (`device` + `inode`) dla obrazów maszyn wirtualnych, pamięci bazowej oraz katalogów roboczych za pomocą polecenia `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (wartości początkowe można przekazać przez `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz `OMNITRON_STORAGE_SCRATCH_ROOT`; są one utrwalane w `SavedDaemonConfig.storageRoots` i nigdy nie są udostępniane w ustawieniach RPC demona). W zarządzanym demonie głównym ze skonfigurowanymi wirtualnymi katalogami głównymi pamięci masowej te same katalogi aktywują również [ochronę rezerwy metryk kontrolera](./observability.md#metric-persistence-and-confirmation).

Trzy publiczne podścieżki udostępniają wspólne funkcje pomocnicze do obsługi dopuszczania zadań, budżetowania oraz dołączania zaufanych workerów:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, a także typy
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`, `StorageObligation`) — rezerwuje
  szczytowy przyrost zajętości na współdzielonych urządzeniach, z uwzględnieniem limitów per punkt montowania oraz katalogów głównych VM/backing/scratch
  (uwzględniając `2x` przyrostu dla `minio-data`), wysyła każdą partię na podstawie
  świeżej obserwacji (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`) i zachowuje nierozliczone bilety pomiędzy
  restartami kontrolera. Przekaż `observedSettlement: true` w `StorageBatch`, aby
  wymagać ścisłej równości biletu przy `submitStorage`/`settleStorage` oraz świeżej
  obserwacji po zapisie (`settleStorage({ ticket, outcome, snapshot })`)
  zgodnej z bieżącym właścicielem i topologią przed zwolnieniem pojemności (jeśli starszy
  kontroler pominie `observedSettlement: true` w zwróconej dzierżawie,
  `runStorageBatch` anuluje niewysłaną rezerwację i zwraca
  `{ state: 'reconcile', batch }` zamiast przechodzić do niezabezpieczonego
  zapisu). Wersjonowane partie wysyłają 64-znakowe wartości szesnastkowe `jobVersion` oraz `withdrawalDigest` w
  `reserveStorage` (wymagając `snapshot.readyDecline === true`, gdy
  ustawiono `withdrawalDigest`) i weryfikują `outstandingVersionDigest`,
  `withdrawalDigest` oraz `outstandingTopology` przez `storageStatus` zarówno po
  `reserveStorage`, jak i po `submitStorage` przed przejęciem/wykonaniem lub rozliczeniem;
  gdy ustawiono `withdrawalDigest`, odmowy z powodu pojemności (`paused_capacity`, w tym
  `insufficient` / `expired`), brak `observedSettlement: true` w
  zwróconej dzierżawie lub wygaśnięcie biletu przed wysłaniem zachowują rezerwację i
  zwracają `{ state: 'reconcile', batch }` do czasu, aż `declineReady` zweryfikuje
  wycofanie i podniesie rewizję.
  Przed przygotowaniem restartu środowiska uruchomieniowego, wstrzymaniem wycofania zmian lub przekazaniem backendu
  `OmnitronDaemon` wywołuje `StorageAdmission.assertDrained()` i odmawia przekazania,
  dopóki jakakolwiek blokada pamięci masowej pozostaje nierozliczona. Po utraconej odpowiedzi przeprowadź uzgodnienie przez
  `OmnitronInfra.storageStatus` przed ponownym rozliczeniem lub wysłaniem.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — oblicza
  rezerwę na system plików (1/64 pojemności ograniczoną do 1–8 GiB) oraz zapas zapisu MinIO
  (minimum 1% plus 1 GiB dla części o nieznanym rozmiarze lub `2x` dla części o znanym
  rozmiarze) oraz udostępnia `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`)
  emitowany przez `omnitron --json backend install`, gdy kontrole rezerwy odrzucą operację przed
  utworzeniem kopii. W Konsoli **Containers → Check space** oraz
  `omnitron doctor --volumes-only` odczytują te same marginesy.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — uruchamia
  **nowy**, dedykowany, jednoinstancyjny zainstalowany proces `BootstrapProcess` wewnątrz
  zaufanego procesu właściciela i dołącza jeden egzekutor `StorageExecutor` z wyłącznym prawem przejęcia do
  zainstalowanej instancji Titan bez dołączania do istniejącego workera ani wykrywania
  egzekutorów z eksportów workera czy konfiguracji. Waliduje ścisły 9-kluczowy obiekt opcji
  (`bootstrapPath` jako oryginalny aktywny punkt wejścia, `processName`, opcjonalny
  `definitionName`, gdy alias wydania różni się od `defineSystem().name`,
  dokładny konstruktor `root`, zweryfikowany na żywo `InstalledRuntimeContext` z
  `entry.mode === 'bootstrap'`, jednoznacznie przejmowalny `executor`, niepusty `approval`,
  opcjonalny `recoveryId` oraz kontrolę żywotności/dzierżawy `current()` wywoływaną na każdej
  granicy uruchamiania). Odrzuca tryb standby, `requestOnly`, `activation: 'after-ready'`,
  `portOffset`, `bundledModulePath`, pule wieloinstancyjne oraz brakujący hook
  `afterCreate`. Uruchamia `executor.prepareAttachment(app, root, approval,
  recoveryId)` przed `afterCreate(app, ModuleClass)`, zawsze wywołuje `cancel()`
  w bloku `finally` i oczekuje na `attached`, gdy `{ staged: true }`, utrzymuje egzekutor
  otwarty wyłącznie po potwierdzeniu `attached === true` oraz gwarantuje idempotentne,
  jednokrotne zamknięcie przy odmowie, błędzie lub wywołaniu `shutdown()`.

### Zaufane zadania pamięci masowej i ograniczony dziennik lokalny {#trusted-storage-jobs}

W przypadku zaufanych harmonogramów, które muszą przetrwać awarie workerów bez podwójnego wykonania
lub przedwczesnego zwolnienia zarezerwowanej pojemności, połącz `openStorageJournal` z
`bindStorageJob` (zobacz
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)):

- **Przypięcie polityki (`StorageJobPolicy`) i wstępna weryfikacja pokrycia (`doctor --storage-job`)**:
  przypina `project`, `stack`, `job`, `expectedOwner`, do `32` unikalnych
  miejsc docelowych `(service, role)` (`role` z `'postgres-data' | 'postgres-wal' |
  'minio-data'`, 64-znakowy szesnastkowy `containerId`, `startedAt`, bezwzględna ścieżka `mount`, dodatnie
  `maxBytes`) oraz opcjonalny `maxScratchBytes`. Każde przypięcie `'postgres-data'` wymaga
  odpowiadającego mu przypięcia `'postgres-wal'` dla tej samej usługi `service` (i odwrotnie). Uruchom
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, własność
  wywołującego, bez dowiązań ani uprawnień zapisu dla grupy/wszystkich; wzajemnie wykluczające się z
  `--compare-volumes`), aby zweryfikować pokrycie polityki względem jednego
  wywołania `OmnitronInfra.observeStorage()` bez rezerwowania miejsca ani wysyłania zapisów
  (`data.jobCoverage` z indeksowanymi od 1 numerami porządkowymi miejsc docelowych, `'scratch'`,
  `writeVerified: false` oraz wynikiem `infra.storage-job` przy niepełnym pokryciu).
- **Niezmienniki środowiska uruchomieniowego i systemu plików (`openStorageJournal`)**: ładuje
  `node:sqlite` leniwie i wymaga **POSIX + `node:sqlite` z obsługą
  `enableDefensive` oraz `StatementSync.prototype.iterate`** (przetestowana baza odniesienia:
  **Node.js 24.13.0**). Ścieżka dziennika musi być kanoniczną ścieżką bez dowiązań symbolicznych
  wewnątrz katalogu `0700` będącego własnością `process.getuid()`, z pojedynczo dowiązanym plikiem `0600`
  (zalecane `umask 077`) oraz stabilnym 32-bajtowym kluczem
  `integrityKey` przechowywanym poza SQLite (zerowanym przy `close()`). Przekaż
  `create: true` **jednorazowo** podczas inicjalizacji i pomijaj tę opcję przy zwykłych uruchomieniach.
  Wszystkie metadane i rekordy per slot mają stałą szerokość i są zapieczętowane za pomocą HMAC-SHA256,
  dzięki czemu końcowe aktualizacje nigdy nie powiększają bazy danych po osiągnięciu limitu pojemności, a
  na dysku nie pojawiają się otwartym tekstem identyfikatory biznesowe, właściciele, punkty montowania ani skróty.
- **Ograniczona pojemność (`StorageJournalFullError`)**: `maxEntries` przyjmuje domyślnie
  `1024` identyfikatorów na cały cykl życia (wliczając wpisy rozliczone i wycofane).
  `store.capacity()` raportuje `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — przy `maxEntries = 1024` wartość
  `maxDatabaseBytes` wynosi `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` wynosi `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), a
  `quotaBytes` wynosi `25.75 MiB`. Wyczerpanie budżetu identyfikatorów lub limitu systemu plików
  zgłasza `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Wykonywanie, wycofywanie i odzyskiwanie z barierą epoki**: wywołuj `store.approve(approval)`
  wyłącznie dla wcześniej niewidzianej, autoryzowanej operacji, utrwal zwrócony
  `StorageJobKey` i uruchom `jobs.run(key.id)`. `run(id)` używa
  `observedSettlement: true`, weryfikuje przed wykonaniem bieżącego właściciela, utrwaloną wersję zadania,
  dowód wycofania oraz topologię pamięci masowej i zwraca
  `{ state: 'reconcile', batch }` przy każdym niepewnym wyniku. Po restarcie
  otwórz dziennik ponownie bez `create: true`, zweryfikuj
  `store.matchesApproval(reconstructed, savedKey)` i wywołaj
  `jobs.reconcile(savedKey.id)` — `reconcile` nigdy nie rezerwuje, nie wysyła ani nie
  wykonuje nowej pracy i nigdy nie wywołuje `approve()`.
  - **`StorageApproval.evidence` i odczytowy podgląd zobowiązań/roszczeń**: dołącz
    opcjonalne `evidence: { proofSha256, review }` (oba jako 64-znakowe skróty SHA-256 małymi literami szesnastkowymi),
    aby powiązać zatwierdzenia ze schematem `'storage-job/2'` (`+192` zarezerwowane bajty slotu,
    wymagane dosłownie w `matchesApproval`; starsze zatwierdzenia pozostają w
    `'storage-job/1'`). Użyj `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`), aby podejrzeć nierozstrzygnięte, udokumentowane dowodem zobowiązanie
    `StorageObligation` (w tym wygasłe, lecz nadal nierozliczone rezerwacje) bez
    wystawiania, przejmowania, wysyłania ani rozliczania, oraz `store.readClaim(key,
    approval)` w celu uzyskania lokalnej migawki `{ deadlineMs, dispatched }` nawet po
    zamknięciu biletu przez właściciela (wygaśnięcie nigdy nie usuwa roszczenia, a żadna z tych wartości
    nie dowodzi zatwierdzenia po stronie aplikacji).
  - **`store.declineReady(options: StorageDeclineOptions)`**: atomowo
    zmienia stan nieprzejętego wpisu `'ready'` na `'withdrawn'` (`StorageJobEntry['state']`),
    wysyła `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`
    i zwraca `true` dopiero po potwierdzeniu, że kontroler zapisał `declined`
    dla `revision + 1` bez potwierdzenia aplikacji (`StorageJobJournal.withdrawalDigest?`
    dostarcza skrót dowodu). Brak potwierdzenia pozostawia zobowiązanie otwarte.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: awaryjne,
    jednopróbowe rozliczenie dla udowodnionego jako zatwierdzone, wygasłego, wysłanego i
    wersjonowanego zadania po nieoczekiwanej utracie właściciela w ramach ściśle nowszego
    nadania wykonania `successor` (wyższa epoka i identyczny skrót polityki głównej).
    Wymaga, aby `readFence(key)` zwracało `StorageRecovery`
    (`outcome: 'committed'`, `successor`, 64-znakowy szesnastkowy `fenceDigest`), dwóch świeżych
    obserwacji po wygaśnięciu biletu w ramach `successor`, niezmienionej topologii pamięci
    masowej oraz zapisuje w rejestrze trwały próg minimalny `minimumEpoch`.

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

Podczas migracji stosu ze starszej infrastruktury należącej do hosta (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
działa przez lokalne gniazdo Unix jako jawny protokół powierniczy wykorzystujący
dwustronne pieczętowanie Ed25519 + X25519 ECDH-ES/A256GCM:

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron retained-bindings identity` | Wypisz tożsamość klucza publicznego powiernika do dwustronnego pieczętowania |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Zatwierdź zweryfikowany bilet starszego powiązania względem jego dokładnego skrótu deklaracji |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Zapieczętuj lub zastosuj zatwierdzoną kapsułę powiązania do nowego pliku wyjściowego |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Unieważnij wcześniej zatwierdzony bilet powiązania |

## Interfejs CLI {#cli-surface}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron infra up` | Uruchomienie i skonfigurowanie całej infrastruktury |
| `omnitron infra down` | Zatrzymanie i usunięcie zarządzanych samodzielnych kontenerów na podstawie ich obserwowanych identyfikatorów Docker ID. Ich wolumeny są zachowywane. Przestarzała flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentaryzacja lokalnego hosta lub obserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzenie logów kontenera |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwarcie powłoki PostgreSQL lokalnego stosu lub jednorazowe wykonanie zapytania SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwarcie powłoki Redis lokalnego stosu lub wykonanie polecenia Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Przegląd, wykonanie lub inspekcja migracji dla zarejestrowanego stosu (w tym przygotowanych migracji lokalnego wydania z `--release --ledger`) albo uruchomienie samodzielnych skryptów migracyjnych w przestrzeni roboczej w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ponowne utworzenie zarządzanych samodzielnych kontenerów z ponownym użyciem ich istniejących wolumenów. |

Gdy na jednym hoście kilka stosów ma tę samą usługę, wskaż jawnie stos będący właścicielem. CLI dopasowuje etykiety projektu oraz stosu i otwiera badany kontener po identyfikatorze. Brak docelowej bazy danych aplikacji kończy polecenie błędem. W przypadku zdalnego stosu otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Pełna dokumentacja: [CLI / Infrastruktura](./cli.md#infrastructure).

## Tryby awarii {#failure-modes}

| Objaw | Przyczyna | Rozwiązanie |
| ----- | --------- | ----------- |
| Aplikacja utknęła na etapie „waiting for infrastructure” | Usługa krytyczna jest niesprawna lub przekroczyła limit czasu | Sprawdź stan za pomocą `omnitron infra status`; zwiększ `startupTimeout` |
| `omnitron infra up` zgłasza kolizję portów | Dwa stosy rywalizują o ten sam port | Użyj `portOffsets` w ustawieniach stosu |
| Reconciler ciągle odtwarza kontener | Obraz uległ zmianie, ale pamięć podręczna jest nieaktualna | `docker pull` lub `omnitron infra reset` |
| Widmowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Mechanizm czyszczący (phantom janitor) usuwa je automatycznie; uruchom ponownie po upływie okna retencji |
| Health check przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa / niezgodność sieci Docker | Sprawdź, czy kontener znajduje się we właściwej sieci; przejrzyj `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na sztywno w kodzie aplikacji.** Cały sens tego
  podsystemu polega na jej wstrzykiwaniu. Odczytuj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` w przypadku kluczowych usług.** Bez tego
  aplikacja uruchamia się przed gotowością bazy danych i natychmiast ulega awarii.
  Domyślna wartość to `true`; pozostaw ją.
- **Współdzielenie instancji `redis` między środowiskiem dev i staging bez
  przesunięć baz danych.** Przestrzenie kluczy kolidują ze sobą. Użyj `portOffsets` oraz
  `redisDbOffset`.
- **Używanie resetu kontenera do czyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Do zmiany zawartości bazy użyj jej własnej, zweryfikowanej procedury konserwacyjnej.
- **Umieszczanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj
  szablonu `${secret:X}`; demon odszyfrowuje je w momencie wstrzykiwania.
- **Omijanie mechanizmu rozwiązywania (resolver) i ręczne pisanie konfiguracji Docker Compose.**
  Rozbieżności względem `omnitron.config.ts` powodują ciągłe przeładowania po stronie reconcilera.

## Gotowość przed uruchomieniem infrastruktury {#readiness-before-provisioning}

Użyj `omnitron stack diagnose <project> <stack>` lub **Stacks → Diagnose** przed
uruchomieniem środowiska. Jest to operacja obserwacyjna, a nie próbne wykonanie
hooków aplikacji. Rozwiązuje lokalny plan infrastruktury przy użyciu tego samego
resolvera co proces konfiguracji, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i bucketów są zachowywane nawet przy jawnych
nadpisaniach portów lub danych uwierzytelniających. Sprzeczne deklaracje dla tego samego kontenera odrzucają
plan, zamiast po cichu wybierać specyfikację pierwszej aplikacji.
Nieprawidłowy preset usługi powoduje błąd rozwiązywania planu zamiast powrotu do innego
starszego planu. Zobacz [Raporty gotowości w Console](./console.md#stacks) w celu poznania zakresu oraz
[Kody wyjścia CLI](./cli.md#stack-management) pod kątem automatyzacji.

## Zobacz także {#see-also}

- [Konfiguracja](./configuration.md) — miejsce, w którym znajduje się `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — miejsce tego elementu w architekturze
