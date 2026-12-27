---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywny provisioning usług Postgres / Redis / S3 oraz niestandardowych kontenerów."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności Twoich aplikacji**. Aplikacja deklaruje, czego potrzebuje (bazę danych Postgres, instancję Redis, niestandardowego demona blockchain, cokolwiek). Stos będący właścicielem dostarcza brakujące usługi, rozwiązuje parametry połączenia i wstrzykuje je przy uruchomieniu aplikacji. Alokacja węzła lub stos zarządzany zewnętrznie korzystają z jawnych ustawień połączenia bez tworzenia kolejnej kopii tych usług.

Skorzystaj z [przestrzeni roboczej topologii](./topology.md), aby sprawdzić rozmieszczenie i powiązania. Naprawa międzywęzłowa, rozmieszczanie uwzględniające zasoby oraz odzyskiwanie danych są zgodne z [projektem płaszczyzny sterowania](./resilient-control-plane.md); samo uruchomienie kontenera nie zapewnia tych gwarancji.

Zweryfikowano względem `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera odpowiedniego dostawcę dla stosu
- `container-runtime.ts` — dostawca Docker
- `stack-infra-manager.ts` — cykl życia na poziomie stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — cykl życia współdzielonego ingressu hosta
- `host-ingress-config.ts` — konfiguracja bramy hosta
- `infrastructure-gate.ts` — bariera gotowości (blokuje start aplikacji do czasu osiągnięcia zdrowia przez zależności)
- `phantom-endpoint-janitor.ts` — czyszczenie nieaktualnych rozwiązań
- `presets/` — wbudowane presety (postgres, redis, minio, openresty, tor)
- `runtime/` — kontrakty środowiska uruchomieniowego dostawców
- `types.ts` — typy publiczne
:::

## Dwie warstwy deklaracji {#two-layers-of-declaration}

| Warstwa | Co deklarujesz | Gdzie |
| ----- | ---------------- | ----- |
| **Ekosystem** | Jakie usługi istnieją dla całego projektu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikacja** | Czego potrzebuje konkretna aplikacja | `config/default.json` → `omnitron: { ... }` |

Warstwa ekosystemu mówi: „uruchamiamy Postgres na porcie 5432 z tymi bazami danych”; warstwa aplikacji mówi: „potrzebuję dostępu do bazy `main` poprzez te zmienne środowiskowe”. Mechanizm rozwiązywania (resolver) łączy obie warstwy w całość.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności odpowiada na pytanie, czego potrzebuje aplikacja. Nie daje ono każdemu węzłowi uprawnień do dostarczania tej zależności ani uruchamiania jej migracji. Odpowiedzialność tę deklaruje właściwość `infrastructureOwnership` stosu:

| Tryb | Odpowiedzialność |
| --- | --- |
| `stack` (domyślny) | Stos scala wykryte wymagania z deklaracjami infrastruktury, dostarcza usługi i odpowiada za ich migracje |
| `controller` | Wygenerowana lokalna alokacja węzła uruchamia aplikacje, korzystając z ustawień połączenia dostarczonych przez kontroler; jej pole `managedOrigin` identyfikuje źródłowy projekt/stos |
| `external` | Stos uruchamia aplikacje względem jawnie skonfigurowanych istniejących usług; za dostarczanie i migracje odpowiada zewnętrzny operator |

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

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego. Ponowne uruchomienie jego alokacji węzła nie może ponownie interpretować wymagań aplikacji jako nowych kontenerów `sample/deployed`, podmieniać domyślnych punktów końcowych bazy danych/Redis ani ponownie uruchamiać migracji. Wygenerowana alokacja zachowuje rozwiązaną konfigurację aplikacji oraz jej jawne powiązanie źródłowe. Dotyczy to etapów dostarczania i migracji w Omnitron; własne hooki startowe aplikacji nadal podlegają jej własnej konfiguracji i muszą respektować tę samą politykę własności.

Tryby niebędące właścicielami dotyczą wyłącznie lokalnych alokacji aplikacji, a nie zdalnego/klastrowego stosu kontrolera. Odrzucają one deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślne ustawienia ekosystemu należące do innych stosów; połączenia aplikacji należy podać jawnie. Stos będący właścicielem może nadal używać zewnętrznych nadpisań dla poszczególnych usług, gdy tylko część zależności ma charakter zewnętrzny. Diagnostyka własności odróżnia te przypadki od niedostępnego demona Docker. Gotowość usług zewnętrznych pozostaje **nieznana** do momentu zweryfikowania osiągalności punktu końcowego, poświadczeń i schematu odpowiednimi testami; samo pominięcie dostarczania nie jest dowodem gotowości bazy danych.

Odświeżenie własności może zwolnić zbędne monitory wewnątrzprocesowe, gdy stos przestaje być właścicielem. Nie zatrzymuje ani nie usuwa ono kontenerów, nie modyfikuje woluminów i nie uruchamia migracji. Starsza alokacja z `managedOrigin`, ale bez jawnego trybu własności, kończy się bezpiecznym błędem (fail-closed) do czasu migracji. Starszej, niepowiązanej wygenerowanej konfiguracji nie można zidentyfikować po samej nazwie; wymaga ona zaudytowanego powiązania źródłowego i kompatybilnego środowiska uruchomieniowego. Nowy generator nie naprawia wstecznie działających węzłów.

Zatrzymanie serwisowe z flagą `--keep-infrastructure` zachowuje również trwałą politykę zachowania stanu. Zweryfikowane uruchomienie z zachowaniem infrastruktury ponownie sprawdza istniejące zasoby natywne bez dostarczania nowych ani ponownego uruchamiania konfiguracji i migracji. Zwykłe uruchomienia i autostart nie mogą obejść tej polityki. Postępuj zgodnie z [przeglądem uruchomienia z zachowaną infrastrukturą](./cli.md#restart-with-preserved-infrastructure) podczas wznawiania zachowanego wydania; osobno zweryfikowane uzgadnianie (reconciliation) wybierz wyłącznie wtedy, gdy takie zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usług {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda zdrowia (health probe) oraz ukończona konfiguracja usługi to osobne fakty. Omnitron rejestruje wszystkie trzy. Preset z `postProvision` musi zakończyć się pomyślnie, zanim infrastruktura osiągnie stan gotowości. Utworzenie bazy danych PostgreSQL wraz z wymaganymi rozszerzeniami oraz utworzenie bucketów MinIO z wyłączonym dostępem anonimowym to wymagane kroki konfiguracji. Częściowy sukces nie pozwala stosowi zgłosić gotowości; diagnostyka wskazuje nieudaną deklarację.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status <project> <stack>`, aby zobaczyć stan konfiguracji i jego przyczynę. Console wyświetla te same dane w sekcjach Containers oraz infrastruktura stosu. Kolumna stanu zdrowia Docker pozostaje wynikiem natywnej sondy; może wskazywać `healthy` mimo nieudanej konfiguracji. `pending` oznacza, że konfiguracja nie została jeszcze ukończona, `ready` potwierdza ukończenie dla obserwowanej generacji kontenera, a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji oznacza stan **niezweryfikowany**; starszy demon lub samo natywne listowanie nie mogą potwierdzić, że konfiguracja zakończyła się pomyślnie. Gdy lokalny demon jest niedostępny, nieograniczone zakresem polecenie `infra status` oznacza dane jako wyłącznie natywne.

Bez `--stack` inwentarz obejmuje tę maszynę. Z flagą `--stack example/dev` kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne kontenery według ich zarejestrowanych etykiet własności. W przypadku stosu zdalnego lub klastrowego odpowiedź pochodzi z jego węzłów. Węzeł zgłaszający zero usług jest identyfikowany oddzielnie od węzła, który nie przesłał swojego inwentarza. Niepełne pokrycie węzłów zwraca niezerowy kod wyjścia i zachowuje wiersze z odpowiadających węzłów. Jeśli kontroler nie może rozwiązać żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym wycofywaniem (bounded backoff), dopóki natywny stan zdrowia na to pozwala. Nie powoduje to restartu kontenera, który poza tym jest zdrowy. Nowa tożsamość kontenera, czas restartu lub zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie. Przekazanie backendu zachowuje obserwacje; natywne odpytywanie nie może wymazać nieudanej konfiguracji. Starszy backend nie egzekwuje tej nowej diagnostyki konfiguracji po wycofaniu zmian (rollback).

Niestandardowe hooki presetów muszą być idempotentne i rzucać wyjątek w przypadku niepowodzenia dowolnego wymaganego kroku. Rozszerzenia PostgreSQL muszą być obecne w wybranym obrazie. Ponowne próby konfiguracji MinIO przywracają `anonymous=none` nawet dla bucketu utworzonego przez starszą konfigurację. Błędy konfiguracji korzystają z diagnostyki Titan i maskują znane poświadczenia usług przed ograniczeniem długości tekstu. Wynik gotowości infrastruktury nie potwierdza migracji schematu aplikacji, usług zewnętrznych ani kompleksowego zdrowia aplikacji (end-to-end); podlegają one osobnym sprawdzeniom.

Natywny test regresyjny `node test/runtime/preset-readiness.mjs dist` (uruchamiany z `apps/omnitron` po zbudowaniu) wymaga buforowanych obrazów presetów PostgreSQL i MinIO. Tworzy on wyłącznie prywatne kontenery bez sieci ani publikowanych portów, z ograniczonym CPU/pamięcią oraz danymi przechowywanymi w pamięci, a następnie usuwa dokładnie te kontenery.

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

- **Skrót presetu** — `{ preset: 'postgres', config?: {...} }`. Rejestr presetów rozwija go do pełnego obiektu `IServiceRequirement`.
- **Pełne wymaganie** — bezpośredni obiekt `IServiceRequirement` dla usług niestandardowych.

### Wbudowane presety {#built-in-presets}

| Preset | Typ | Domyślne porty | Uwagi |
| ------ | ---- | ------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | pamięć podręczna | `6379` | Konfigurowalna polityka maxmemory |
| `minio` | magazyn obiektów | `9000` (API), `9001` (konsola) | Buckety, limity (quota), dostęp publiczny/prywatny |
| `openresty` | brama | `8080` | Montuje `configDir`, Lua z przeładowaniem na gorąco |
| `tor` | demon | konfigurowalne | Obsługa usług ukrytych (hidden services) |

Presety są wersjonowane: podbicie wersji omnitron może zmienić domyślne ustawienia presetów, ale każdy projekt przypina własną konfigurację ekosystemu.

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

Nadal działa dla zachowania kompatybilności wstecznej, jednak docelową, kanoniczną formą jest ujednolicona mapa `services: { ... }`.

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

Resolver scala tę deklarację z deklaracją na poziomie ekosystemu i generuje wstrzykiwane zmienne środowiskowe dla każdej aplikacji.

### Skróty logiczne {#shorthand-booleans}

| Deklaracja | Efekt |
| ----------- | ------ |
| `"database": true` | Automatycznie tworzy jedną bazę danych dla tej aplikacji we współdzielonym Postgres; wstrzykuje `DATABASE_URL` |
| `"database": { "dedicated": true }` | Dostarcza dedykowany kontener Postgres |
| `"database": { "dialect": "mysql" }` | Wskazówka dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest wyłącznie `postgres`) |
| `"redis": true` | Automatycznie przydziela indeks bazy Redis; wstrzykuje `REDIS_URL` |
| `"redis": { "dedicated": true }` | Dedykowany kontener Redis |
| `"s3": true` | Domyślny bucket we współdzielonym MinIO |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany bucket z limitem pojemności (quota) |

### Infrastruktura niestandardowa {#custom-infrastructure}

Dla aplikacji potrzebujących infrastruktury wykraczającej poza presety należy zadeklarować pełny obiekt `IServiceRequirement` pod kluczem `infrastructure: { <name>: {...} }`.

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

### Szablonowanie zmiennych środowiskowych {#env-variable-templating}

Wartości `env` obsługują trzy symbole zastępcze szablonów:

| Szablon | Rozwiązuje się do |
| -------- | ----------- |
| `${host}` | Nazwa hosta / adres IP rozwiązany przez mechanizm dostarczania |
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

Przy uruchomieniu aplikacja otrzymuje dosłowne wartości `SEARCH_URL=http://localhost:9200` oraz `SEARCH_API_KEY=<decrypted value>`.

### Tryby sieciowe {#network-modes}

`networkMode` pozwala jednej deklaracji dostarczać usługi w różny sposób zależnie od środowiska:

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

## Przepływ dostarczania {#provisioning-flow}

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

**Brama infrastruktury** (`infrastructure-gate.ts`) blokuje start aplikacji, dopóki każda usługa z `critical: true` nie osiągnie stanu zdrowia. Usługi niekrytyczne są obsługiwane na zasadzie best-effort.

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

- `external: { host, ports }` — wyłącza dostarczanie i wskazuje na istniejący serwer.
- `docker: { ... }` — nadpisuje konfigurację Docker.
- `bareMetal: { ... }` — nadpisuje konfigurację bare-metal.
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

1. Pobiera obraz (jeśli nie jest dostępny lokalnie).
2. Tworzy sieć kontenerów, jeśli jej brakuje.
3. Uruchamia kontener z zadeklarowanymi portami / wolumenami / zmiennymi środowiskowymi.
4. Odpytuje mechanizm healthcheck Dockera aż do uzyskania stanu zdrowego (lub upłynięcia `startupTimeout`).
5. Zgłasza `ContainerState` do resolvera.

Cykl życia kontenera podlega uzgadnianiu — dostawca okresowo weryfikuje, czy zadeklarowane usługi odpowiadają uruchomionym kontenerom. Kontenery odbiegające od deklaracji są restartowane; osierocone są usuwane.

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

Zwróć uwagę, że `volumes` jest **mapą** (`nazwa → ścieżka | specyfikacja`), a nie tablicą, natomiast zmienne środowiskowe kontenera to `environment` (a nie `env`). Nie ma pola `privileged` ani `capabilities`.

### Limity zasobów kontenera {#container-resource-limits}

`docker.resources` ma zastosowanie do kontenerów usług i aplikacji Docker za pośrednictwem tego samego alokatora:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Rozmiary pamięci używają binarnych jednostek Dockera. Dodatni limit lub rezerwacja pamięci RAM musi wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać niezerowego twardego limitu. Rezerwacja jest celem miękkim, a nie twardym ograniczeniem. Zerowa wartość pamięci lub CPU usuwa ten limit; nie konfiguruje przestrzeni swap. Wartości CPU muszą być skończone, nieujemne i dokładnie reprezentowalne w jednostkach nano CPU. Zerowy rozmiar pamięci współdzielonej wybiera domyślną wartość Dockera. Pole najwyższego poziomu `docker.shmSize`, jeśli jest obecne, nadpisuje `docker.resources.shmSize`.

Walidacja jest uruchamiana przed utworzeniem sieci, wolumenów lub kontenerów. Po utworzeniu Omnitron sprawdza rzeczywistą konfigurację `HostConfig` Dockera, w tym nadpisania kwoty CPU; sama etykieta pożądanej specyfikacji nie stanowi dowodu, że limity są egzekwowane. Ta sama obserwacja uczestniczy w uzgadnianiu infrastruktury i przejmowaniu podczas przekazania (handoff).

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów bez przekazywania ich do Dockera. Uzgadnianie zgłasza teraz takie kontenery jako wymagające ponownego utworzenia, w tym usługi stanowe. Przed oknem serwisowym sprawdź plan, nazwane wolumeny, przypięte wersje obrazów i rzeczywiste limity. Przekazanie backendu musi odrzucić niezgodną infrastrukturę zamiast akceptować ją po cichu; gdy wymagane jest ponowne utworzenie, należy spodziewać się nowych identyfikatorów kontenerów. Istniejące nazwane wolumeny są ponownie używane, ale zastąpienie kontenera przerywa działanie usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane wolumeny są tworzone na żądanie i przetrwają restarty kontenera. Montowania typu bind odczytują ścieżki hosta bezpośrednio.

## Dostawca bare-metal {#bare-metal-provider}

Dla stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera) zadeklaruj wskazówki dotyczące aprowizacji bare-metal. Informują one Omnitron, jak zainstalować / zlokalizować / zweryfikować usługę na hoście docelowym:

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

W przypadku zewnętrznego hosta, którym nie zarządzasz, preferuj użycie `serviceOverride` na poziomie stosu z `external: { host, ports }` (patrz niżej) — wyłącza to aprowizację i jedynie podpina połączenie.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

Nie ma tu warstwy wykrywania usług (brak dostawcy `consul` / `k8s`) — konfiguracja bare-metal opisuje instalację oraz układ na dysku. Aktywne zewnętrzne punkty końcowe są podpinane przez `serviceOverrides.external`.

### Śledzenie pakietów hosta {#tracking-host-packages}

Zadeklaruj zależności hosta w wariancie bare-metal, który z nich korzysta. Na przykład usługa używająca systemowego proxy Tor może śledzić stabilne wydanie dla dystrybucji hosta.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Opcjonalne repozytorium HTTPS wybiera kanał binarny `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle za pomocą klucza o ograniczonym zakresie `Signed-By`. Bez repozytorium kandydata wybiera polityka APT hosta. Zależność systemd taka jak `Requires=tor@default.service` ustala kolejność usług i nie nakłada ograniczenia na wersję pakietu.

`omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje zainstalowane oraz kandydujące wersje, blokady pakietów i niezgodności źródeł. Administratorzy mogą odczytać te same dane w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Aprowizacja stosu odświeża indeksy przed rozwiązaniem wersji. Podgląd wymienia wszelkie nowe zależności przechodnie. Aprowizacja ponownie sprawdza wybór i odrzuca usunięcia, obniżenia wersji, zmiany innych zainstalowanych pakietów lub zmieniony zestaw zależności. Skrypty opiekuna pakietu mogą restartować usługi, więc aktualizację na działającym systemie należy zaplanować w oknie serwisowym. Sprawdzenia pakietów są uruchamiane podczas inspekcji i aprowizacji. Gdy potrzebujesz aktualizacji między wdrożeniami, skonfiguruj na hoście zaplanowaną konserwację poprawek.

Preset `tor` dla Dockera ma oddzielny cykl życia pakietu. Jego punkt wejścia oparty na Alpine 3.24 rozwiązuje pakiet Tor ze stabilnej gałęzi podczas uruchamiania, także wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje bieżące pliki binarne do czasu restartu. Systemowe proxy oraz bramkę onion należy kontrolować niezależnie.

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

`omnitron infra status` / `omnitron infra ps` wypisują te informacje.

Stan zdrowia jest bieżącą sondą Dockera wyłącznie wtedy, gdy kontener ma status `running`. Zatrzymany, wstrzymany lub restartujący się kontener zgłasza swój status cyklu życia oraz `health: none`; zapisana sonda Dockera z poprzedniego uruchomienia nie jest ponownie używana jako bieżący werdykt. Błędy wyjścia, zabicia przez OOM i ich przyczyny pozostają dostępne w `error`. Ten sam odczyt zasila CLI, Console i topologię.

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

Uzgadniacz uruchamia się co 30 s, a także na żądanie (`omnitron infra up` / `infra down`).

### Stosowanie zmienionych deklaracji {#applying-changed-declarations}

Po ponownym odczytaniu konfiguracji projektu uruchomienie zatrzymanego lub zakończonego niepowodzeniem stosu ponownie rozwiązuje bieżącą deklarację infrastruktury. Lokalny menedżer oraz węzeł odbierający stosują ten plan tą samą ścieżką aprowizacji. Istniejący obserwator jest używany ponownie; jego pierwsza deklaracja nie stanowi trwałej pamięci podręcznej. Uruchomienie już działającego stosu pozostaje idempotentne i nie wdraża zmian konfiguracji.

Zmieniony obraz, środowisko, montowanie, polecenie lub natywny test zdrowia przechodzi przez normalne uzgadnianie specyfikacji. Ponownie tworzone są wyłącznie kontenery, których zmiana dotyczy; niezmienione usługi zachowują swoje natywne tożsamości. Nazwane wolumeny pozostają na miejscu. Zmiana konfiguracji bazy danych lub bucketa unieważnia poprzedni wynik gotowości, nawet jeśli specyfikacja kontenera się nie zmieniła, a wymagana konfiguracja musi ponownie zakończyć się powodzeniem. Zastąpienie kontenera może przerwać działanie danej usługi: zaplanuj tę przerwę i zweryfikuj zgodność danych oraz schematu przed zastosowaniem zmienionej deklaracji.

Pełny kandydat jest rozwiązywany przed zastąpieniem poprzedniej definicji. Wcześniejsze przeglądy stanu zdrowia, natywne uzgadnianie oraz czyszczenie punktów końcowych kończą się w pierwszej kolejności. Współbieżna aprowizacja, zatrzymanie, odświeżenie własności ani przekazanie backendu nie mogą po cichu potwierdzić sprzecznej operacji dla tego samego stosu. Nieudana ponowna próba zachowuje obserwatora oraz zaakceptowany stan pożądany do celów diagnostyki i ponowienia. Nieprawidłowe rozwiązanie pozostawia poprzednią definicję nienaruszoną.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa jednak tego kontenera ani jego danych. Jawne usunięcie nadal wymaga standardowej, podlegającej przeglądowi ścieżki zatrzymania dla zasobów będących własnością stosu. Odświeżenie własności służące wyłącznie do monitorowania również pozostaje oddzielne: nie może zmienić specyfikacji zachowanego kontenera.

Po zbudowaniu uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` z katalogu `apps/omnitron`, aby przetestować natywną rekonfigurację, idempotentne ponawianie oraz podlegające przeglądowi zatrzymywanie/uruchamianie z zachowanym znacznikiem wolumenu. Środowisko testowe używa dwóch odizolowanych kontenerów z lokalnego obrazu `alpine:3.24`, nie publikuje żadnych portów i po weryfikacji usuwa wyłącznie własne kontenery oraz tymczasowy wolumen.

### Zatrzymany przez Ciebie kontener wraca {#a-container-you-stopped-comes-back}

To pierwszy przypadek, z którym spotykają się operatorzy, i łatwo pomylić go z czymś innym. **Zadeklarowana usługa, która nie działa, jest uruchamiana ponownie w ciągu jednego cyklu** — do 30 sekund po zatrzymaniu `docker stop` wygląda na cofnięte. Demon zapisuje w logach `Service not running — auto-restarting`.

Warto o tym wiedzieć przed próbą odtworzenia awarii infrastruktury: `docker stop sample-dev-redis` działa tylko do następnego cyklu uzgadniania, zamiast utrzymywać usługę zatrzymaną. Własny licznik `RestartCount` kontenera pozostaje na wartości `0` — to nie Docker go zrestartował — podczas gdy `StartedAt` ulega zmianie, co pozwala odróżnić to od polityki restartów Dockera. Aby utrzymać usługę zatrzymaną, zatrzymaj ją przez `omnitron infra down` (co stanowi zadeklarowaną intencję, a nie dryf korygowany przez uzgadniacza) albo uruchom tymczasowy kontener, którym demon nie zarządza.

### Kiedy przestaje próbować {#when-it-stops-trying}

Nieudany restart wchodzi w wykładnicze wycofywanie (exponential backoff): 30 sekund, podwajane aż do limitu 15 minut. Odzyskiwanie działającego **niezdrowego** kontenera używa tego samego opóźnienia i zlicza każdą próbę ponownego utworzenia, w tym udane utworzenie, którego nowy kontener nie osiągnął jeszcze stanu zdrowego. Stan `starting`, nieznany stan zdrowia oraz udane wywołanie utworzenia nie oznaczają odzyskania sprawności. Działający kontener zaobserwowany jako `healthy` (lub niedeklarujący natywnej sondy), bez nieudanej wymaganej konfiguracji, zeruje opóźnienie. Backoff pozostaje widoczny w logu diagnostycznym demona.

Odzyskiwanie niezdrowego kontenera wymaga spełnienia wszystkich poniższych warunków:

- Różnych ukończonych, nieudanych sond Dockera dla tego samego pełnego identyfikatora kontenera oraz `StartedAt`; ponowny odczyt jednego zapisanego wyniku w pamięci podręcznej nie liczy się jako kolejne niepowodzenie.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tego niezdrowego wcielenia, z nowym niepowodzeniem w terminie granicznym lub po nim.
- Ostatniej sondy nie starszej niż 60 sekund, nie datowanej w przyszłości ani przed bieżącym uruchomieniem kontenera. Brakujące lub nieprawidłowe natywne dowody pozostawiają kontener na miejscu i logują, dlaczego odzyskiwanie czeka.
- Wygasłego opóźnienia ponownej próby oraz świeżej natywnej inspekcji bezpośrednio przed usunięciem. Kontener, który odzyskał sprawność, został zrestartowany lub zastąpiony, anuluje tę decyzję.

Własny stan `restarting` Dockera jest pozostawiany jego natywnej polityce restartów. Automatyczne odzyskiwanie sprawności oraz zwykła aprowizacja używają tej samej blokady mutacji na kontener i oba procesy kończą się przed przekazaniem własności monitorowania. Usunąć można wyłącznie dokładny natywny identyfikator z pasującymi etykietami alokacji Omnitron. Wyjście polecenia sondy jest wykluczone z `healthCheck`; metadane zawierają wyłącznie czas ukończenia oraz kod wyjścia, więc wyjście polecenia nie może wyciec przez to pole diagnostyczne.

Przekazanie backendu zachowuje natywne dowody niepowodzeń oraz opóźnienia ponownych prób. Zaimportowanie starszej migawki uruchamia nowe okno potwierdzenia: historyczne liczby odpytań nie mogą dowodzić odrębnych niepowodzeń. Cofnięcie do starszego backendu przywraca politykę odzyskiwania tej wersji; nie zachowuje nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływający okres karencji, po zbudowaniu uruchom `node test/runtime/native-health-recovery.mjs dist` z katalogu `apps/omnitron`. Test używa lokalnego obrazu `alpine:3.24` w jednym jednorazowym kontenerze z 0.25 CPU, 32 MiB pamięci, bez sieci, portów i wolumenów. Obserwuje rzeczywiste niepowodzenie oraz odzyskiwanie przez co najmniej 60 sekund, a następnie usuwa wyłącznie własny kontener.

## Porządkowanie widmowych punktów końcowych {#phantom-endpoint-janitor}

Aplikacje, które ulegną awarii lub zostaną usunięte, pozostawiają w magazynie stanu nieaktualne wstrzyknięcia zmiennych środowiskowych. Mechanizm czyszczenia widmowych punktów końcowych (phantom janitor) usuwa je:

- Punkty końcowe, do których odwołują się wyłącznie usunięte aplikacje → oznaczane jako widmowe.
- Widmowe punkty końcowe starsze niż okno retencji są usuwane z magazynu stanu.
- Bazowe kontenery Dockera nie są usuwane, chyba że zostanie to wyraźnie zażądane (operator może chcieć zachować dane).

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

Ciąg znaków przed `:` to nazwa logiczna używana w szablonach; `{ secret: 'X' }` odnosi się do klucza w szyfrowanym magazynie sekretów demona (`omnitron secret set X ...`). Sekrety są rozwiązywane **w momencie wstrzykiwania** — nigdy nie są zapisywane na dysku.

## Testy zdrowia dla poszczególnych usług {#health-checks-per-service}

Test zdrowia to pojedyncza dyskryminowana para `{ type, target }`, a nie zestaw zagnieżdżonych bloków sond:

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

Cztery typy sond — `http`, `tcp`, `command` oraz `jsonrpc` (ten ostatni dla demonów blockchainowych). Bramka infrastruktury używa ich do decydowania, kiedy zwolnić bramkę startową dla zależnych aplikacji.

## Integracja z bramą API {#api-gateway-integration}

Gdy `gateway` jest skonfigurowany (za pomocą presetu lub konfiguracji niestandardowej), Omnitron materializuje konfigurację OpenResty na podstawie katalogu `configDir` oraz automatycznie wygenerowanych map upstreamów. Odpowiada za to moduł `gateway-generator.ts`.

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

Oznacza to, że proces aplikacji może zmieniać porty, a konfiguracja nginx napisana przez operatora pozostaje bez zmian — wygenerowana mapa upstreamów zawsze wskazuje aktualną lokalizację.

## Interfejs CLI {#cli-surface}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron infra up` | Udostępnia całą infrastrukturę |
| `omnitron infra down` | Zatrzymuje i usuwa zarządzane kontenery wolnostojące na podstawie ich zaobserwowanych identyfikatorów Docker ID. Ich wolumeny są zachowywane. Przestarzała flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentarz lokalnego hosta lub zaobserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzenie logów kontenera na bieżąco |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub wykonuje pojedyncze zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--dry-run]` | Rozwiązuje i uruchamia skrypty migracji pakietów przestrzeni roboczej w kolejności zależności. Użyj `--dry-run`, aby podejrzeć listę pakietów. |
| `omnitron infra reset --yes` | Odtwarza zarządzane kontenery wolnostojące i ponownie wykorzystuje ich istniejące wolumeny. |

Gdy kilka stosów uruchamia tę samą usługę na jednym hoście, wskaż jawnie stos będący właścicielem. CLI dopasowuje etykiety projektu i stosu, a następnie otwiera zbadany kontener po jego identyfikatorze ID. Brak docelowej bazy danych w zakresie aplikacji kończy polecenie błędem. W przypadku stosu zdalnego otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Pełna dokumentacja: [CLI / Infrastruktura](./cli.md#infrastructure).

## Typowe awarie {#failure-modes}

| Objaw | Przyczyna | Rozwiązanie |
| ------- | ----- | --- |
| Aplikacja utknęła w stanie „waiting for infrastructure” | Usługa krytyczna jest niesprawna lub przekracza limit czasu | Sprawdź stan za pomocą `omnitron infra status`; zwiększ `startupTimeout` |
| `omnitron infra up` zgłasza kolizję portów | Dwa stosy rywalizują o ten sam port | Użyj `portOffsets` w ustawieniach stosu |
| Reconciler ciągle odtwarza kontener | Obraz uległ zmianie, ale pamięć podręczna jest nieaktualna | Wykonaj `docker pull` lub `omnitron infra reset` |
| Widmowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Mechanizm czyszczący (phantom janitor) obsługuje to automatycznie; uruchom ponownie po upływie okna retencji |
| Test sprawności (health check) przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa lub niezgodność sieci Docker | Sprawdź, czy kontener znajduje się we właściwej sieci; przejrzyj `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na sztywno w kodzie aplikacji.** Cały sens tego podsystemu polega na wstrzykiwaniu tej zmiennej. Odczytuj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` dla kluczowych usług.** Bez tej opcji aplikacja uruchamia się zanim baza danych będzie gotowa i ulega gwałtownej awarii. Wartość domyślna to `true`; pozostaw ją bez zmian.
- **Współdzielenie instancji `redis` między środowiskiem deweloperskim a stagingiem bez przesunięć DB.** Przestrzenie kluczy wchodzą w kolizję. Użyj `portOffsets` oraz `redisDbOffset`.
- **Używanie resetu kontenera do czyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Aby zmienić zawartość bazy danych, skorzystaj z jej własnej, zweryfikowanej procedury konserwacji.
- **Osadzanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj szablonu `${secret:X}`; demon odszyfrowuje je w momencie wstrzykiwania.
- **Omijanie resolvera i ręczne pisanie konfiguracji Docker Compose.** Rozbieżności względem `omnitron.config.ts` powodują ciągłe przeładowania reconcilera.

## Gotowość przed udostępnieniem {#readiness-before-provisioning}

Przed uruchomieniem środowiska użyj polecenia `omnitron stack diagnose <project> <stack>` lub opcji **Stacks → Diagnose**. Jest to operacja obserwacyjna, a nie próbne wykonanie (dry-run) hooków aplikacji. Rozwiązuje ona lokalny plan infrastruktury przy użyciu tego samego resolvera, co podczas udostępniania, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i bucketów zachowują ważność mimo jawnego nadpisania portów lub poświadczeń. Sprzeczne deklaracje dla tego samego kontenera powodują odrzucenie planu zamiast cichego wybrania specyfikacji pierwszej aplikacji. Nieprawidłowy preset usługi powoduje błąd rozwiązywania planu zamiast powrotu do innego starszego planu. Zobacz [raporty gotowości w Console](./console.md#stacks), aby poznać zakres analizy, oraz [kody wyjścia CLI](./cli.md#stack-management) na potrzeby automatyzacji.

## Zobacz także {#see-also}

- [Konfiguracja](./configuration.md) — gdzie znajduje się sekcja `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — gdzie to pasuje w systemie
