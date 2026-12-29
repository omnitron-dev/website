---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywne udostępnianie kontenerów Postgres / Redis / S3 oraz kontenerów niestandardowych."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności aplikacji**. Aplikacja deklaruje, czego potrzebuje (bazy danych Postgres, instancji Redis, niestandardowego demona blockchain — czegokolwiek). Stos będący właścicielem udostępnia brakujące usługi, rozwiązuje parametry połączenia i wstrzykuje je podczas uruchamiania aplikacji. Alokacja węzła lub stos zarządzany zewnętrznie korzysta z jawnie podanych ustawień połączenia bez udostępniania kolejnej kopii tych usług.

Użyj [obszaru roboczego topologii](./topology.md), aby sprawdzić rozmieszczenie i powiązania. Naprawa między węzłami, rozmieszczanie uwzględniające zasoby oraz odzyskiwanie danych wynikają z [projektu płaszczyzny sterowania](./resilient-control-plane.md); samo uruchomienie kontenera nie zapewnia tych gwarancji.

Zweryfikowano na podstawie `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera właściwego dostawcę dla stosu
- `container-runtime.ts` — dostawca Docker
- `stack-infra-manager.ts` — cykl życia na poziomie stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — cykl życia współdzielonego ruchu przychodzącego hosta
- `host-ingress-config.ts` — konfiguracja bramy hosta
- `infrastructure-gate.ts` — bariera gotowości (blokuje start aplikacji do czasu osiągnięcia zdrowia przez zależności)
- `phantom-endpoint-janitor.ts` — czyszczenie martwych rozwiązań adresów
- `presets/` — wbudowane presety (postgres, redis, minio, openresty, tor)
- `runtime/` — kontrakty środowiska uruchomieniowego dostawców
- `types.ts` — typy publiczne
:::

## Dwie warstwy deklaracji {#two-layers-of-declaration}

| Warstwa | Co deklarujesz | Gdzie |
| ----- | -------------- | ----- |
| **Ekosystem** | Jakie usługi istnieją dla całego projektu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikacja** | Czego potrzebuje ta konkretna aplikacja | `config/default.json` → `omnitron: { ... }` |

Warstwa ekosystemu mówi: „uruchamiamy Postgresa na porcie 5432 z tymi bazami danych”; warstwa aplikacji mówi: „potrzebuję dostępu do bazy `main` z tymi zmiennymi środowiskowymi”. Resolver łączy obie warstwy w całość.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności odpowiada na pytanie, czego potrzebuje aplikacja. Nie daje jednak każdemu węzłowi uprawnień do udostępniania tej zależności ani uruchamiania jej migracji. Tę odpowiedzialność deklaruje pole `infrastructureOwnership` stosu:

| Tryb | Odpowiedzialność |
| --- | --- |
| `stack` (domyślny) | Stos scala wykryte wymagania z deklaracjami infrastruktury, udostępnia usługi i odpowiada za ich migracje |
| `controller` | Wygenerowana lokalna alokacja węzła uruchamia aplikacje przy użyciu ustawień połączenia dostarczonych przez kontroler; jej pole `managedOrigin` identyfikuje projekt/stos źródłowy |
| `external` | Stos uruchamia aplikacje wobec jawnie skonfigurowanych istniejących usług; za udostępnianie i migracje odpowiada operator zewnętrzny |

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

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego. Ponowne uruchomienie jego alokacji węzła nie może ponownie interpretować wymagań aplikacji jako nowych kontenerów `sample/deployed`, podstawiać domyślnych punktów końcowych bazy danych/Redis ani ponownie uruchamiać migracji. Wygenerowana alokacja zachowuje rozwiązaną konfigurację aplikacji oraz jawne powiązanie ze źródłem. Reguluje to etapy udostępniania i migracji po stronie Omnitron; własne hooki startowe aplikacji nadal działają zgodnie z konfiguracją samej aplikacji i muszą przestrzegać tej samej polityki własności.

Tryby niebędące właścicielami dotyczą wyłącznie lokalnych alokacji aplikacji, a nie zdalnego/klastrowego stosu kontrolera. Odrzucają one deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides` i ignorują domyślne ustawienia ekosystemu należące do innych stosów — połączenia aplikacji należy podać jawnie. Stos będący właścicielem nadal może używać zewnętrznych nadpisań dla poszczególnych usług, gdy tylko część zależności ma charakter zewnętrzny. Diagnostyka własności odróżnia te przypadki od niedostępnego demona Docker. Gotowość usług zewnętrznych pozostaje **nieznana**, dopóki osiągalność punktu końcowego, poświadczenia i schemat nie zostaną zweryfikowane odpowiednimi testami; samo pominięcie udostępniania nie jest dowodem gotowości bazy danych.

Odświeżenie własności może zwolnić nieaktualne monitory wewnątrzprocesowe, gdy stos przestaje być właścicielem. Nie zatrzymuje ani nie usuwa kontenerów, nie modyfikuje woluminów ani nie uruchamia migracji. Starsza alokacja z polem `managedOrigin`, ale bez jawnego trybu własności, kończy się błędem w trybie fail-closed do czasu migracji. Starszej niepowiązanej wygenerowanej konfiguracji nie można zidentyfikować po samej nazwie; wymaga ona zaudytowanego powiązania źródłowego oraz zgodnego środowiska uruchomieniowego. Nowy generator nie naprawia wstecznie działających węzłów.

Zatrzymanie serwisowe z flagą `--keep-infrastructure` również zachowuje trwałą politykę ochrony zasobów. Przejrzany start z zachowaniem zasobów ponownie weryfikuje istniejące zasoby natywne bez ich ponownego udostępniania ani ponownego uruchamiania konfiguracji i migracji. Zwykłe uruchomienie oraz autostart nie mogą obejść tej polityki. Podczas wznawiania zachowanego wydania postępuj zgodnie z [przeglądem startu z zachowaną infrastrukturą](./cli.md#restart-with-preserved-infrastructure); osobno przejrzaną uzgodnioną synchronizację wybieraj wyłącznie wtedy, gdy te zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usług {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda zdrowia oraz ukończona konfiguracja usługi to trzy odrębne fakty. Omnitron śledzi wszystkie trzy. Preset z etapem `postProvision` musi zakończyć się powodzeniem, zanim infrastruktura uzyska status gotowości. Utworzenie bazy danych PostgreSQL wraz z wymaganymi rozszerzeniami oraz utworzenie bucketa MinIO z wyłączonym dostępem anonimowym stanowią wymaganą konfigurację. Częściowy sukces nie pozwala stosowi zgłosić gotowości; diagnostyka wskazuje deklarację, która zawiodła.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status <project> <stack>`, aby zobaczyć stan konfiguracji oraz jego przyczynę. Console pokazuje te same dane w sekcji Containers oraz w infrastrukturze stosu. Kolumna zdrowia Docker nadal prezentuje wynik natywnej sondy; może wyświetlać `healthy` obok nieudanej konfiguracji. Status `pending` oznacza, że konfiguracja jeszcze się nie zakończyła, `ready` potwierdza jej ukończenie dla obserwowanej generacji kontenera, a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji oznacza status **niezweryfikowany**; starszy demon lub samo zestawienie natywne nie może potwierdzić, że konfiguracja się powiodła. Gdy lokalny demon jest niedostępny, niezawężone polecenie `infra status` odpowiednio oznacza dane wyłącznie natywne.

Bez flagi `--stack` inwentarz obejmuje bieżącą maszynę. Z flagą `--stack example/dev` kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne kontenery według ich zarejestrowanych etykiet własności. W przypadku stosu zdalnego lub klastrowego odpowiedź pochodzi z jego węzłów. Węzeł zgłaszający zero usług jest rozróżniany od węzła, który nie przekazał swojego inwentarza. Niepełne pokrycie węzłów zwraca niezerowy kod wyjścia i zachowuje wiersze pochodzące z węzłów, które odpowiedziały. Jeśli kontroler nie może rozwiązać żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym opóźnieniem, dopóki pozwala na to natywny stan zdrowia. Nie powoduje to restartu sprawnego w pozostałym zakresie kontenera. Nowa tożsamość kontenera, czas restartu lub zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie. Przekazanie sterowania backendu zachowuje obserwacje; natywne odpytywanie nie może wymazać nieudanej konfiguracji. Starszy backend po wycofaniu zmian nie egzekwuje tej nowej diagnostyki konfiguracji.

Niestandardowe hooki presetów muszą być idempotentne i rzucać wyjątek w razie niepowodzenia dowolnego wymaganego kroku. Rozszerzenia PostgreSQL muszą istnieć w wybranym obrazie. Ponowne próby konfiguracji MinIO przywracają ustawienie `anonymous=none` nawet dla bucketa utworzonego przez starszą konfigurację. Błędy konfiguracji korzystają z diagnostyki Titan i maskują znane poświadczenia usług przed przycięciem tekstu. Wynik gotowości infrastruktury nie potwierdza migracji schematu aplikacji, usług zewnętrznych ani kompleksowego zdrowia aplikacji — podlegają one osobnym kontrolom.

Natywny test regresyjny `node test/runtime/preset-readiness.mjs dist` (uruchamiany z `apps/omnitron` po zbudowaniu) wymaga lokalnie zbuforowanych obrazów presetów PostgreSQL i MinIO. Tworzy wyłącznie prywatne kontenery bez sieci i publikowanych portów, z ograniczonymi zasobami CPU/pamięci oraz danymi przechowywanymi w pamięci, a następnie usuwa dokładnie te kontenery.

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
| ------ | --- | -------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | pamięć podręczna | `6379` | Konfigurowalna polityka maxmemory |
| `minio` | magazyn obiektowy | `9000` (API), `9001` (konsola) | Buckety, limity, dostęp publiczny/prywatny |
| `openresty` | brama | `8080` | Montuje `configDir`, przeładowywany w locie kod Lua |
| `tor` | demon | konfigurowalne | Obsługa usług ukrytych |

Presety są wersjonowane: podbicie wersji omnitron może zmienić domyślne ustawienia presetów, jednak każdy projekt przypina własną konfigurację ekosystemu.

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

Nadal działa w ramach kompatybilności wstecznej, jednak docelową formą kanoniczną jest ujednolicona mapa `services: { ... }`.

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

Resolver scala to z deklaracją na poziomie ekosystemu i generuje wstrzykiwanie zmiennych środowiskowych dla danej aplikacji.

### Skróty logiczne {#shorthand-booleans}

| Deklaracja | Efekt |
| ----------- | ------ |
| `"database": true` | Automatyczne utworzenie jednej bazy danych dla tej aplikacji we współdzielonym Postgresie; wstrzyknięcie `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Wskazówka dotycząca dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest wyłącznie `postgres`) |
| `"redis": true` | Automatyczne przypisanie indeksu bazy Redis we współdzielonym kontenerze Redis; wstrzyknięcie `REDIS_URL` |
| `"s3": true` | Domyślny bucket we współdzielonym MinIO (zbudowanym z dostarczonego pliku MinIO Dockerfile, o ile nie przypięto wersji przez `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany bucket z limitem przestrzeni |

`database.dedicated` oraz `redis.dedicated` istnieją w interfejsie TypeScript z myślą o przyszłej kompatybilności, ale **nie są odczytywane** przez resolver — każda aplikacja w stosie współdzieli jeden kontener PostgreSQL (oddzielne bazy danych) i jeden kontener Redis (oddzielne indeksy baz). Jeśli aplikacja wymaga odizolowanego serwera, użyj osobnego stosu lub jawnego hosta `serviceOverrides.external`.

### Niestandardowa infrastruktura {#custom-infrastructure}

W przypadku aplikacji wymagających infrastruktury wykraczającej poza presety zadeklaruj pełny obiekt `IServiceRequirement` w polu `infrastructure: { <name>: {...} }`.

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

Wartości `env` obsługują trzy znaczniki szablonów:

| Szablon | Rozwiązuje się do |
| -------- | ----------- |
| `${host}` | Nazwa hosta / adres IP rozwiązany przez mechanizm udostępniania |
| `${port:<name>}` | Rozwiązany port dla wskazanego nazwanego portu |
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

Aplikacja otrzymuje przy uruchomieniu dosłowną wartość `SEARCH_URL=http://localhost:9200` oraz `SEARCH_API_KEY=<decrypted value>`.

### Tryby sieciowe {#network-modes}

`networkMode` pozwala jednej deklaracji udostępniać usługi w różny sposób w zależności od środowiska:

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

Ustaw `networkMode` na poziomie stosu lub poprzez zmienną środowiskową; resolver wybierze pasujący wariant.

## Przebieg udostępniania {#provisioning-flow}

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

**Bramka infrastruktury** (`infrastructure-gate.ts`) blokuje start aplikacji, dopóki każda usługa z `critical: true` nie będzie zdrowa. Usługi niekrytyczne są uruchamiane w trybie best-effort.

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

- `external: { host, ports }` — wyłącza udostępnianie i wskazuje na istniejący serwer.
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

Docker jest domyślnym dostawcą dla stosów `dev` / `test`. Dostawca:

1. Pobiera obraz (jeśli nie jest dostępny lokalnie).
2. Tworzy sieć kontenerów, jeśli jej brakuje.
3. Uruchamia kontener z zadeklarowanymi portami / wolumenami / zmiennymi środowiskowymi.
4. Odpytuje mechanizm healthcheck Dockera do momentu uzyskania statusu zdrowego (lub upłynięcia `startupTimeout`).
5. Zgłasza `ContainerState` do resolvera.

Cykl życia kontenerów podlega rekoncyliacji — dostawca okresowo
weryfikuje, czy zadeklarowane usługi odpowiadają uruchomionym kontenerom. Kontenery
z rozbieżnością konfiguracji są restartowane, a osierocone — usuwane.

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

Zwróć uwagę, że `volumes` jest **mapą** (`name → path | spec`), a nie tablicą,
natomiast zmienne środowiskowe kontenera to `environment` (nie `env`). Nie ma
pola `privileged` ani `capabilities`.

### Limity zasobów kontenerów {#container-resource-limits}

`docker.resources` ma zastosowanie do kontenerów usług oraz aplikacji Dockerowych
poprzez ten sam alokator:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Rozmiary pamięci używają jednostek binarnych Dockera. Dodatni limit lub rezerwacja
pamięci RAM musi wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać niezerowego
limitu twardego. Rezerwacja jest celem miękkim, a nie twardym ograniczeniem. Zerowa
wartość pamięci lub CPU usuwa dany limit; nie konfiguruje natomiast przestrzeni wymiany
(swap). Wartości CPU muszą być skończone, nieujemne i dokładnie reprezentowalne w nano CPU.
Zerowy rozmiar pamięci współdzielonej wybiera wartość domyślną Dockera. Pole najwyższego
poziomu `docker.shmSize`, jeśli jest obecne, nadpisuje `docker.resources.shmSize`.

Walidacja wykonywana jest przed utworzeniem sieci, wolumenów lub kontenerów. Po utworzeniu
Omnitron sprawdza rzeczywistą konfigurację `HostConfig` Dockera, w tym nadpisania limitów
CPU; sama etykieta pożądanej specyfikacji nie jest dowodem na to, że limity są egzekwowane.
Ta sama obserwacja uczestniczy w rekoncyliacji infrastruktury oraz przejmowaniu podczas
przekazania (handoff).

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów
bez przekazywania ich do Dockera. Rekoncyliacja raportuje teraz takie kontenery jako
wymagające ponownego utworzenia, włącznie z usługami stanowymi. Przed oknem serwisowym
sprawdź plan, nazwane wolumeny, przypięte wersje obrazów oraz rzeczywiste limity.
Przekazanie backendu (handoff) musi odrzucić niedopasowaną infrastrukturę zamiast po
cichu ją akceptować; gdy wymagane jest ponowne utworzenie, należy spodziewać się nowych
identyfikatorów kontenerów. Istniejące nazwane wolumeny są ponownie używane, ale
zastąpienie kontenera przerywa działanie usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane wolumeny są tworzone na żądanie i przetrwają restarty
kontenerów. Montowania typu bind odczytują dokładnie wskazane ścieżki hosta.

## Dostawca bare-metal {#bare-metal-provider}

Dla stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera) zadeklaruj
wskazówki provisioningu bare-metal. Informują one Omnitron, jak
zainstalować / zlokalizować / zweryfikować usługę na docelowym hoście:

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

Dla zewnętrznego hosta, którym nie zarządzasz, preferuj ustawienie
`serviceOverride` na poziomie stosu z `external: { host, ports }` (patrz niżej) —
wyłącza to provisioning i jedynie podłącza połączenie.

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
Aktywne zewnętrzne punkty końcowe są podłączane przez `serviceOverrides.external`.

### Śledzenie pakietów hosta {#tracking-host-packages}

Zadeklaruj zależności hosta w wariancie bare-metal, który z nich korzysta. Na przykład usługa wykorzystująca systemowe proxy Tor może śledzić stabilne wydanie dla dystrybucji hosta.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Opcjonalne repozytorium HTTPS wybiera swój kanał binarny `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle za pomocą klucza o ograniczonym zakresie (`Signed-By`). Bez repozytorium kandydata wybiera polityka APT hosta. Zależność systemd, taka jak `Requires=tor@default.service`, określa kolejność usług i nie narzuca żadnych ograniczeń dotyczących wersji pakietu.

Polecenie `omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje zainstalowane oraz kandydujące wersje, blokady pakietów (holds) i niezgodności źródeł. Administratorzy mogą przeglądać te same dane w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Provisioning stosu odświeża listy pakietów w nieuprzywilejowanym, prywatnym katalogu stanu APT o uprawnieniach `0700` przed rozwiązaniem wersji. Podgląd zawiera listę wszystkich nowych zależności przechodnich. Provisioning ponownie sprawdza wybór i odrzuca operacje usunięcia, obniżenia wersji (downgrade), zmiany innych zainstalowanych pakietów lub zmianę zestawu zależności. Skrypty opiekunów pakietów mogą restartować usługi, dlatego weryfikuj aktualizacje na żywo w oknie serwisowym. Sprawdzenia pakietów uruchamiają się podczas inspekcji oraz provisioningu. Skonfiguruj zaplanowaną konserwację poprawek na hoście, jeśli potrzebujesz aktualizacji między wdrożeniami.

Dla usług bare-metal dostarczanych jako zweryfikowane archiwa zamiast pakietów dystrybucyjnych zadeklaruj `binaryRelease` (`name`, `version`, `executables` oraz dla poszczególnych architektur `archives[arch]` z polami `url`, `sha256` i opcjonalnym `directory`). Provisioning weryfikuje skrót archiwum i rozpakowuje pliki wykonywalne do `/opt/omnitron/binaries/<name>/<version>` przy użyciu weryfikatora w języku Python 3.9+ na hoście.

Preset Dockera `tor` ma oddzielny cykl życia pakietów. Jego punkt wejścia oparty na Alpine 3.24 rozwiązuje pakiet Tor z gałęzi stabilnej przy starcie, również wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje bieżące pliki binarne do momentu restartu. Systemowe proxy oraz bramę onion należy kontrolować niezależnie.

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

Stan zdrowia (`health`) jest bieżącą sondą Dockera wyłącznie wtedy, gdy kontener ma status `running`. Zatrzymany,
wstrzymany lub restartujący się kontener raportuje swój status cyklu życia oraz `health: none`;
zapisana przez Dockera sonda z poprzedniego uruchomienia nie jest ponownie używana jako bieżący werdykt.
Pola `startedAt` oraz `healthCheck` (`{ completedAt, exitCode }`) są wypełniane w
`IStackInfraStatus['services'][name]` wyłącznie wtedy, gdy kontener ma status `running`,
`exitCode` jest bezpieczną liczbą całkowitą (safe integer), a porównanie z dokładnością do nanosekund potwierdza,
że `completedAt >= startedAt` — sondy z wcześniejszego wcielenia kontenera są
odrzucane nawet w obrębie tej samej milisekundy. `healthCheck` to metadane diagnostyczne
dla ostatniej ukończonej natywnej sondy (oddzielne od zagregowanego `health`, a wartość ta może
powtarzać się w kolejnych odpytaniach, dopóki nie zakończy się nowsza sonda).
Błędy zakończenia, zabicia przez OOM oraz ich przyczyny pozostają dostępne w polu `error`. Ten sam
odczyt zasila CLI, Console oraz topologię.

## Pętla rekoncyliacji {#reconcile-loop}

Wewnątrz demona działa okresowy rekoncylator:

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

Rekoncylator uruchamia się co 30 s, a także na żądanie (`omnitron infra up` /
`infra down`).

### Stosowanie zmienionych deklaracji {#applying-changed-declarations}

Po ponownym odczytaniu konfiguracji projektu uruchomienie zatrzymanego lub uszkodzonego stosu
ponownie rozwiązuje bieżącą deklarację infrastruktury. Lokalny menedżer oraz
węzeł odbierający stosują ten plan za pośrednictwem tej samej ścieżki provisioningu. Istniejący
obserwator jest ponownie używany; jego pierwsza deklaracja nie jest trwałym cache'em. Uruchomienie
już działającego stosu pozostaje idempotentne i nie wdraża zmian konfiguracji.

Zmieniony obraz, środowisko, montowanie, polecenie lub natywny health check przechodzi przez
standardową rekoncyliację specyfikacji. Ponownie tworzone są wyłącznie kontenery dotknięte zmianą;
niezmienione usługi zachowują swoje natywne tożsamości. Nazwane wolumeny pozostają na miejscu.
Zmiana konfiguracji bazy danych lub zasobnika (bucket) unieważnia jej wcześniejszy wynik gotowości, nawet
jeśli specyfikacja kontenera jest niezmieniona, i wymagana konfiguracja musi zakończyć się sukcesem ponownie.
Zastąpienie kontenera może przerwać działanie danej usługi: zaplanuj tę przerwę
i zweryfikuj zgodność danych/schematu przed zastosowaniem zmienionej deklaracji.

Pełny kandydat jest rozwiązywany przed zastąpieniem poprzedniej definicji.
Wcześniejsze sprawdzenia zdrowia, natywna rekoncyliacja oraz czyszczenie punktów końcowych kończą się najpierw.
Równoczesny provisioning, zatrzymanie, odświeżenie własności lub przekazanie backendu nie mogą po cichu
potwierdzić sprzecznej operacji dla tego samego stosu. Nieudana ponowna próba zachowuje
obserwatora oraz zaakceptowany stan docelowy na potrzeby diagnostyki i ponowienia. Nieprawidłowe rozwiązanie
pozostawia poprzednią definicję nienaruszoną.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa ono tego
kontenera ani jego danych. Jawne usunięcie nadal wymaga standardowej, weryfikowanej ścieżki zatrzymania
dla zasobów należących do stosu. Również odświeżenie własności wyłącznie na potrzeby monitorowania
pozostaje oddzielne: nie może zmienić specyfikacji zachowanego kontenera.

Uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
z katalogu `apps/omnitron` po zbudowaniu, aby przetestować natywną rekonfigurację, idempotentną
ponowną próbę oraz weryfikowane zatrzymanie/uruchomienie z zachowanym znacznikiem wolumenu. Zestaw testowy wykorzystuje
dwa izolowane kontenery z lokalnie zapisanego obrazu `alpine:3.24`, nie publikuje żadnych portów i po weryfikacji
usuwa wyłącznie własne kontenery oraz tymczasowy wolumen.

### Zatrzymany kontener wraca {#a-container-you-stopped-comes-back}

To pierwszy przypadek, z którym spotykają się operatorzy, i łatwo pomylić go z
czymś innym. **Zadeklarowana usługa, która nie działa, jest ponownie uruchamiana
w ciągu jednego cyklu (ticku)** — w ciągu maksymalnie 30 sekund od zatrzymania `docker stop`
wygląda na cofnięte. Demon loguje komunikat `Service not running — auto-restarting`.

Warto o tym wiedzieć przed próbą odtworzenia awarii na
infrastrukturze: `docker stop sample-dev-redis` utrzymuje się tylko do następnego
cyklu rekoncyliacji, zamiast trwale zatrzymać usługę. Własny licznik `RestartCount` kontenera
pozostaje równy `0` — to nie Docker go zrestartował — podczas gdy `StartedAt` ulega zmianie, co pozwala
odróżnić to zachowanie od polityki restartów Dockera. Aby utrzymać usługę zatrzymaną, wyłącz ją
przez `omnitron infra down` (co stanowi zadeklarowaną intencję, a nie rozbieżność korygowaną przez
rekoncylator), lub uruchom tymczasowy kontener, którym demon nie zarządza.

### Kiedy przestaje próbować {#when-it-stops-trying}

Nieudany restart uruchamia wykładnicze wycofywanie (exponential backoff): 30 sekund, podwajane do pułapu
15 minut. Odzyskiwanie działającego **niezdrowego** kontenera korzysta z tego samego opóźnienia
i zlicza każdą próbę ponownego utworzenia, włącznie z udanym utworzeniem, którego nowy
kontener nie stał się jeszcze zdrowy. Status `starting`, nieznany stan zdrowia oraz udane
wywołanie utworzenia nie oznaczają odzyskania sprawności. Działający kontener zaobserwowany jako `healthy`
(lub niedeklarujący natywnej sondy), bez nieudanej wymaganej konfiguracji, zeruje opóźnienie.
Opóźnienie backoff pozostaje widoczne w logu diagnostycznym demona.

Odzyskiwanie po stanie niezdrowym wymaga spełnienia wszystkich poniższych warunków:

- Różnych ukończonych, nieudanych sond Dockera dla tego samego pełnego ID kontenera oraz
  `StartedAt`; ponowny odczyt jednego zapisanego w cache'u wyniku nie liczy się jako kolejna awaria.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tego niezdrowego
  wcielenia, z nową awarią w tym terminie lub po nim.
- Ostatniej sondy nie starszej niż 60 sekund, niedatowanej w przyszłości ani przed
  bieżącym startem kontenera. Brakujące lub nieprawidłowe natywne dowody pozostawiają
  kontener na miejscu i logują powód oczekiwania na odzyskanie.
- Wygasłego opóźnienia ponowienia oraz świeżej natywnej inspekcji bezpośrednio przed
  usunięciem. Kontener, który odzyskał zdrowie, został zrestartowany lub zastąpiony, anuluje tę decyzję.

Własny stan `restarting` Dockera jest pozostawiany jego natywnej polityce restartów. Automatyczne
odzyskiwanie zdrowia i zwykły provisioning używają tej samej blokady mutacji na poziomie kontenera,
a obie operacje kończą pracę przed przekazaniem własności monitorowania. Usunąć można wyłącznie dokładne
natywne ID z pasującymi etykietami alokacji Omnitron. Wyjście polecenia sondy
jest wykluczone z `healthCheck`; metadane zawierają wyłącznie czas zakończenia oraz kod wyjścia, dzięki czemu
wyjście polecenia nie może wyciec przez to pole diagnostyczne.

Przekazanie backendu zachowuje dowody natywnych awarii oraz opóźnienia ponowień. Import
starszej migawki rozpoczyna nowe okno potwierdzenia: historyczne liczby odpytań nie mogą
dowodzić odrębnych awarii. Wycofanie (rollback) do starszego backendu przywraca politykę
odzyskiwania tej wersji; nie zachowuje nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływający okres karencji, uruchom
`node test/runtime/native-health-recovery.mjs dist` z katalogu `apps/omnitron` po
zbudowaniu. Test wykorzystuje lokalnie zapisany obraz `alpine:3.24` w jednym jednorazowym kontenerze z
0,25 CPU, 32 MiB pamięci, bez sieci, portów ani wolumenów. Obserwuje rzeczywistą awarię
oraz odzyskiwanie przez co najmniej 60 sekund, a następnie usuwa wyłącznie własny kontener.

## Czyszczenie fantomowych endpointów {#phantom-endpoint-janitor}

Aplikacje, które ulegną awarii lub zostaną usunięte, pozostawiają w magazynie stanu nieaktualne wstrzyknięcia zmiennych środowiskowych. Mechanizm czyszczący fantomowe endpointy (phantom janitor) usuwa je:

- Endpointy, do których odwołują się wyłącznie usunięte aplikacje → oznaczane jako fantomowe.
- Fantomowe endpointy starsze niż okno retencji są usuwane z magazynu stanu.
- Powiązane kontenery Dockera nie są usuwane, chyba że zostanie to wyraźnie zażądane (operator może chcieć zachować dane).

## Sekrety w infrastrukturze {#secrets-in-infrastructure}

Deklarowane za pomocą `secrets` dla każdej usługi:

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

Ciąg znaków przed `:` to nazwa logiczna używana w szablonach; zapis `{ secret: 'X' }` odwołuje się do klucza w szyfrowanym magazynie sekretów demona (`omnitron secret set X ...`). Sekrety są rozwiązywane **w momencie wstrzykiwania** — nigdy nie są zapisywane na dysk.

## Kontrole kondycji dla poszczególnych usług {#health-checks-per-service}

Kontrola kondycji to pojedyncza dyskryminowana para `{ type, target }`, a nie zestaw zagnieżdżonych bloków sond:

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

Cztery typy sond — `http`, `tcp`, `command` oraz `jsonrpc` (dla demonów JSON-RPC 2.0 i węzłów RPC). Bramka infrastruktury wykorzystuje je do określenia, kiedy zwolnić blokadę startu dla aplikacji zależnych.

### Ograniczone sondy JSON-RPC i prywatne konta sond {#bounded-jsonrpc-probes}

Kontrole kondycji JSON-RPC zachowują swoje dotychczasowe polecenie `CMD-SHELL` oraz `containerSpecHash`, chyba że włączysz opcję `boundedProbe: true` (jawnie zdefiniowane `docker.healthCheck` zawsze ma pierwszeństwo). Przełączenie `boundedProbe` zmienia niemutowalną kontrolę kondycji Dockera i wymaga zatwierdzonego zastąpienia kontenera w obu kierunkach (`--infrastructure preserve` odrzuca niezgodności specyfikacji):

- **Limitowane czasy oczekiwania i bezpieczne flagi `curl`:** Wymaga zewnętrznego `timeout` Dockera `>= 2ms` (domyślnie `'10s'`). Omnitron przydziela na całkowity czas transferu 80% wartości `timeout` Dockera, a na czas nawiązywania połączenia połowę tej wartości, maksymalnie do `2s` (minimum `1ms`; np. `10s` → `2s` na połączenie, `8s` dla `--max-time`) i uruchamia `curl -q -sf --globoff --noproxy '*'` (wyłączając `.curlrc`, serwery proxy oraz rozwijanie wzorców URL). Bez `requireResult` zastępuje zewnętrzną powłokę przez `exec curl ... --output /dev/null`.
- **Ścisła walidacja JSON-RPC 2.0 (`requireResult: true`):** Wymaga `boundedProbe: true`, `curl` 8.4+ oraz `jq` wewnątrz kontenera. Ogranicza rozmiar odpowiedzi za pomocą `--max-filesize 65536` (64 KiB) i weryfikuje kod wyjścia `curl` równy `0`, kod HTTP `200` oraz pojedynczy obiekt JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, brak pola `error`, `has("result")`, `.result != null` — wartości `false` i `0` są poprawne — oraz skończone liczby). Brak `jq` powoduje niepowodzenie sondy; treść odpowiedzi i błędy parsowania są odrzucane, aby dane wyjściowe sondy nie mogły wyciec.
- **Poświadczenia sondy dostarczane ze skarbca (`probeNetrcFile` / `probeNetrcAuth`):** Udostępniaj lub rotuj poświadczenia za pomocą [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest), co zapisuje plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` w katalogu `0700`). Zamontuj **katalog nadrzędny** w trybie tylko do odczytu (`readonly: true`; nigdy nie używaj bezpośredniego bindowania pliku, ponieważ przypina ono stary i-węzeł podczas atomowych rotacji) w `docker.volumes`, a następnie ustaw `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` i pomiń wbudowane `auth`. Demony uwierzytelniane ciasteczkami wymagają niestandardowego `command` lub `docker.healthCheck`.

## Integracja z bramką API {#api-gateway-integration}

Gdy `gateway` jest skonfigurowane (jako preset lub konfiguracja niestandardowa), Omnitron generuje konfigurację OpenResty na podstawie Twojego `configDir` oraz automatycznie wygenerowanych map upstreamów. Odpowiada za to `gateway-generator.ts`.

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

Oznacza to, że proces Twojej aplikacji może zmieniać porty, a napisana przez operatora konfiguracja nginx pozostaje bez zmian — wygenerowana mapa upstreamów zawsze wskazuje aktualną lokalizację. Ustaw `GATEWAY_UPSTREAM_TRANSPORT=unix` podczas kierowania ruchu do lokalnych gniazd domeny Unixa; Omnitron otwiera warunkowe reguły zapory TCP na hoście tylko wtedy, gdy wymagają tego upstreamy TCP.

## Publiczny ingress zarządzany przez hosta {#host-owned-public-ingress}

Na wielodostępnych produkcyjnych hostach Linux `OmnitronInfra` zarządza jednym publicznym kontenerem OpenResty niezależnie od stosów aplikacji i restartów demona. Posiada on dedykowane etykiety `omnitron.host-ingress.*` i celowo pomija etykiety `omnitron.managed`, projektu oraz stosu, dzięki czemu likwidacja stosów ani zwykłe polecenie `infra down` nigdy go nie obejmują. Stan oraz prywatne, niemutowalne migawki certyfikatów znajdują się w `~/.omnitron/host-ingress` (kopie zapasowe należy wykonywać z restrykcyjnymi uprawnieniami); publikacja wykorzystuje `--pull never` dla obrazu przypiętego skrótem `@sha256:...`, blokadę `flock` systemu Linux oraz ograniczone limity kontenera (`1` worker, `1` CPU, `256 MiB` RAM, `64` PIDy, `64 MiB` tmpfs).

Skonfiguruj hosta jednorazowo (ustawienia są niemutowalne po konfiguracji; listener sterujący nasłuchuje wyłącznie na `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

Plik `host.json` określa pola `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` oraz `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` lub `{ "mode": "direct", "trustedCidrs": [] }`). Nieznane hosty HTTP oraz nieznane TLS SNI są odrzucane.

Aplikacje publikują trasy poprzez generacje compare-and-swap indeksowane pełną krotką właściciela `(project, stack, app)` (`expectedGeneration: null` wyłącznie przy pierwszej publikacji; upstreamy są ograniczone do literałów `127.0.0.1` lub `::1`; `maxBodyBytes` wynosi domyślnie `16 MiB` z przedziałem `1–128 MiB`):

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status tylko do odczytu: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Sprawdzenie dopuszczenia tylko do odczytu (własność, zarezerwowane porty, schemat, zgodność certyfikatu SAN/klucza; zgłasza `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Niemutowalny staging + rzeczywiste `nginx -t` bez modyfikowania `current` (`nativeConfigValidated: true`, zwraca `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomowa publikacja dowiązania symbolicznego + potwierdzenie generacji przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie legacy `takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Usunięcie jednego właściciela `(project, stack, app)` z zachowaniem pozostałych dzierżawców |
| `omnitron --json infra ingress restore <manifest>` | Wycofanie jednego właściciela do `fromGeneration` chronione przez `expectedGeneration` + `expectedOwnerRevision` bez wpływu na innych dzierżawców |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Wycofanie początkowego przekazania legacy origin o sekwencji 1 przed dołączeniem jakiegokolwiek drugiego dzierżawcy |
| `omnitron --json infra ingress recover` | Dokończenie lub wycofanie przerwanej publikacji bądź dziennika przejęcia po awarii |

Aby przełączyć jednego dzierżawcę w tryb konserwacji podczas wdrożenia bez zakłócania pracy innych dzierżawców, zachowaj jego domeny, konfigurację TLS oraz `reservedPorts`, a jego lokalizacje zastąp przez `[{ "path": "/", "deny": 503 }]` (zwraca `503`, `Retry-After: 60`, `Cache-Control: no-store`). W przypadku początkowej migracji ze źródła w sieci hosta zarządzanego przez aplikację, podaj deskryptor `takeover` (`containerId`, `containerName`, `expectedLabels` oraz przypiętą sondę certyfikatu liścia DER `certificateSha256`) podczas pierwszego wywołania `validate`/`apply`; polecenie `stack start --infrastructure preserve --dry-run` śledzi zweryfikowanego poprzednika w polu `retainedIngress`. Zobacz [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md).

## Zachowane powiązania infrastruktury {#retained-infrastructure-bindings}

Podczas migracji stosu ze starszej infrastruktury zarządzanej przez hosta (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) działa przez lokalne gniazdo Unix jako jawny protokół powiernika (custodian protocol) wykorzystujący dwustronne pieczętowanie Ed25519 + X25519 ECDH-ES/A256GCM:

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron retained-bindings identity` | Wypisanie tożsamości klucza publicznego powiernika do dwustronnego pieczętowania |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Zatwierdzenie przejrzanego zgłoszenia powiązania legacy względem dokładnego skrótu jego deklaracji |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Zapieczętowanie lub zastosowanie zatwierdzonej kapsuły powiązania do nowego pliku wyjściowego |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Odwołanie wcześniej zatwierdzonego zgłoszenia powiązania |

## Interfejs CLI {#cli-surface}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron infra up` | Uruchomienie i udostępnienie całej infrastruktury |
| `omnitron infra down` | Zatrzymanie i usunięcie zarządzanych samodzielnych kontenerów według ich zaobserwowanych identyfikatorów Docker ID. Ich wolumeny zostają zachowane. Starsza flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentarz lokalnego hosta lub zaobserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzenie logów kontenera |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwarcie powłoki PostgreSQL lokalnego stosu lub jednorazowe wykonanie zapytania SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwarcie powłoki Redis lokalnego stosu lub wykonanie polecenia Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--dry-run]` | Rozwiązanie i uruchomienie skryptów migracji pakietów przestrzeni roboczej w kolejności zależności. Użyj `--dry-run`, aby podejrzeć listę pakietów. |
| `omnitron infra reset --yes` | Ponowne utworzenie zarządzanych samodzielnych kontenerów i ponowne użycie ich istniejących wolumenów. |

Gdy na jednym hoście kilka stosów ma tę samą usługę, wskaż jawnie stos będący jej właścicielem. Interfejs CLI dopasowuje etykiety projektu i stosu oraz otwiera wskazany kontener po identyfikatorze. Brak docelowej bazy danych aplikacji kończy polecenie błędem. W przypadku stosu zdalnego otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Pełna dokumentacja: [CLI / Infrastruktura](./cli.md#infrastructure).

## Scenariusze awarii {#failure-modes}

| Objaw | Przyczyna | Rozwiązanie |
| ------- | ----- | --- |
| Aplikacja utknęła na „waiting for infrastructure” | Krytyczna usługa jest niesprawna lub przekroczyła limit czasu | Sprawdź za pomocą `omnitron infra status`; zwiększ `startupTimeout` |
| `omnitron infra up` zgłasza kolizję portów | Dwa stosy rywalizują o ten sam port | Użyj `portOffsets` w ustawieniach stosu |
| Rekoncylier ciągle odtwarza kontener | Obraz się zmienił, ale pamięć podręczna jest nieaktualna | `docker pull` lub `omnitron infra reset` |
| Fantomowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Mechanizm czyszczenia fantomowych endpointów obsłuży to automatycznie; uruchom ponownie po upływie okna retencji |
| Kontrola kondycji przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa / niezgodność sieci Dockera | Zweryfikuj, czy kontener znajduje się we właściwej sieci; sprawdź `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na sztywno w kodzie aplikacji.** Cały sens tego podsystemu polega na wstrzykiwaniu tej wartości. Odczytuj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` w kluczowych usługach.** Bez tej flagi aplikacja uruchamia się, zanim baza danych będzie gotowa, i ulega natychmiastowej awarii. Wartość domyślna to `true`; pozostaw ją.
- **Współdzielenie instancji `redis` między środowiskami dev i staging bez przesunięć baz danych.** Przestrzenie kluczy kolidują ze sobą. Użyj `portOffsets` oraz `redisDbOffset`.
- **Używanie resetu kontenera do wyczyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Aby zmienić zawartość bazy danych, użyj jej własnej, zatwierdzonej procedury konserwacyjnej.
- **Osadzanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj szablonu `${secret:X}`; demon odszyfrowuje je w momencie wstrzykiwania.
- **Omijanie mechanizmu rozwiązywania i ręczne pisanie konfiguracji Docker Compose.** Rozbieżności względem `omnitron.config.ts` powodują ciągłe przeładowania po stronie rekoncyliera (reconciler thrashing).

## Gotowość przed aprowizacją {#readiness-before-provisioning}

Przed uruchomieniem środowiska użyj polecenia `omnitron stack diagnose <project> <stack>` lub opcji **Stacks → Diagnose**. Jest to obserwacja stanu, a nie próbne wykonanie hooków aplikacji. Rozwiązuje ona lokalny plan infrastruktury za pomocą tego samego mechanizmu rozwiązywania co podczas aprowizacji, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i bucketów są zachowywane pomimo jawnych nadpisań portów lub poświadczeń. Sprzeczne deklaracje dla tego samego kontenera powodują odrzucenie planu, zamiast po cichu wybierać specyfikację pierwszej aplikacji. Nieprawidłowy preset usługi kończy rozwiązywanie błędem, zamiast przechodzić na inny starszy plan jako opcję zapasową. Zobacz [raporty gotowości Console](./console.md#stacks), aby poznać zakres pokrycia, oraz [kody wyjścia CLI](./cli.md#stack-management) na potrzeby automatyzacji.

## Zobacz także {#see-also}

- [Konfiguracja](./configuration.md) — miejsce, w którym znajduje się `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — miejsce w architekturze systemu
