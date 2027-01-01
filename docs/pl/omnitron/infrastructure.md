---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywne udostępnianie usług Postgres / Redis / S3 / własnych kontenerów."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności
aplikacji**. Aplikacja deklaruje, czego potrzebuje (bazy danych Postgres,
instancji Redis, własnego demona blockchain — czegokolwiek).
Stos będący właścicielem udostępnia brakujące usługi, rozwiązuje parametry połączenia i
wstrzykuje je przy uruchamianiu aplikacji. Alokacja węzła lub stos zarządzany zewnętrznie używa
jawnych ustawień połączenia bez udostępniania kolejnej kopii tych usług.

Użyj [obszaru roboczego topologii](./topology.md), aby sprawdzić rozmieszczenie i powiązania.
Naprawa międzywęzłowa, rozmieszczanie uwzględniające zasoby oraz odzyskiwanie danych działają zgodnie z
[projektem płaszczyzny sterowania](./resilient-control-plane.md); samo uruchomienie kontenera
nie zapewnia tych gwarancji.

Zweryfikowano względem `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera odpowiedniego dostawcę dla stosu
- `container-runtime.ts` — dostawca Docker
- `stack-infra-manager.ts` — cykl życia dla każdego stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — cykl życia współdzielonego ingressu hosta
- `host-ingress-config.ts` — konfiguracja bramy hosta
- `infrastructure-gate.ts` — bariera gotowości (blokuje start aplikacji, dopóki zależności nie będą zdrowe)
- `phantom-endpoint-janitor.ts` — czyszczenie nieaktualnych rozwiązań adresów
- `presets/` — wbudowane presety (postgres, redis, minio, openresty, tor)
- `runtime/` — kontrakty środowiska uruchomieniowego dostawców
- `types.ts` — typy publiczne
:::

## Dwie warstwy deklaracji {#two-layers-of-declaration}

| Warstwa | Co deklarujesz | Gdzie |
| ------- | -------------- | ----- |
| **Ekosystem** | Jakie usługi istnieją dla całego projektu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikacja** | Czego potrzebuje ta konkretna aplikacja | `config/default.json` → `omnitron: { ... }` |

Warstwa ekosystemu mówi „uruchamiamy Postgresa na porcie 5432 z tymi
bazami danych”; warstwa aplikacji mówi „potrzebuję dostępu do bazy `main`
z tymi zmiennymi środowiskowymi”. Resolver łączy obie
warstwy ze sobą.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności odpowiada na pytanie, czego potrzebuje aplikacja. Nie daje ono każdemu
węzłowi uprawnień do udostępniania tej zależności ani uruchamiania jej migracji. Właściwość
`infrastructureOwnership` stosu deklaruje tę odpowiedzialność:

| Tryb | Odpowiedzialność |
| --- | --- |
| `stack` (domyślny) | Stos scala wykryte wymagania z deklaracjami infrastruktury, udostępnia usługi i odpowiada za ich migracje |
| `controller` | Wygenerowana lokalna alokacja węzła uruchamia aplikacje z użyciem ustawień połączenia dostarczonych przez kontroler; jej `managedOrigin` identyfikuje źródłowy projekt/stos |
| `external` | Stos uruchamia aplikacje względem jawnie skonfigurowanych istniejących usług; za udostępnianie i migracje odpowiada zewnętrzny operator |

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

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego. Ponowne uruchomienie
jego alokacji węzła nie może ponownie interpretować wymagań aplikacji jako nowych
kontenerów `sample/deployed`, podstawiać domyślnych punktów końcowych bazy danych/Redisa ani ponownie uruchamiać
migracji. Wygenerowana alokacja zachowuje rozwiązaną konfigurację aplikacji
oraz swoje jawne powiązanie źródłowe. Dotyczy to etapów udostępniania i migracji w Omnitron;
hooki startowe należące do samej aplikacji nadal podlegają jej własnej
konfiguracji i muszą respektować tę samą politykę własności.

Tryby niebędące właścicielami dotyczą wyłącznie lokalnych alokacji aplikacji, a nie
zdalnego/klastrowego stosu kontrolera. Odrzucają deklaracje infrastruktury na poziomie stosu oraz
`serviceOverrides` i ignorują domyślne ustawienia ekosystemu należące do innych stosów;
połączenia aplikacji należy podać jawnie. Stos będący właścicielem
może nadal używać zewnętrznych nadpisań dla poszczególnych usług, gdy tylko część zależności
jest zewnętrzna. Diagnostyka własności odróżnia te przypadki od niedostępnego
demona Docker. Zewnętrzna gotowość pozostaje **nieznana**, dopóki osiągalność punktu końcowego,
poświadczenia i schemat nie zostaną zweryfikowane odpowiednimi testami; pominięcie udostępniania
nie jest dowodem na to, że baza danych jest gotowa.

Odświeżenie własności może zwolnić przestarzałe monitory działające w procesie, gdy stos staje się
niebędący właścicielem. Nie zatrzymuje ono ani nie usuwa kontenerów, nie modyfikuje wolumenów ani nie uruchamia migracji.
Starsza alokacja z `managedOrigin`, ale bez jawnego trybu własności, kończy się błędem
(fail-closed) do czasu migracji. Starszej niepowiązanej wygenerowanej konfiguracji nie można zidentyfikować
po samej nazwie; wymaga ona zaudytowanego powiązania źródłowego i kompatybilnego środowiska uruchomieniowego. Nowy
generator nie naprawia wstecznie działających węzłów.

Zatrzymanie serwisowe z użyciem `--keep-infrastructure` zachowuje również trwałą
politykę zachowania zasobów. Przejrzany start z zachowaniem zasobów ponownie sprawdza istniejące zasoby
natywne bez udostępniania ani ponownego uruchamiania konfiguracji i migracji. Zwykłe uruchomienia
oraz autostart nie mogą ominąć tej polityki. Postępuj zgodnie z [przeglądem startu z zachowaniem zasobów](./cli.md#restart-with-preserved-infrastructure)
podczas wznawiania zachowanego wydania; wybierz osobno przeglądane uzgadnianie
tylko wtedy, gdy te zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usług {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda zdrowia i zakończona konfiguracja usługi
to trzy odrębne fakty. Omnitron zachowuje wszystkie trzy. Preset z `postProvision` musi
zakończyć się pomyślnie, zanim infrastruktura stanie się gotowa. Tworzenie bazy danych PostgreSQL
oraz wymaganych rozszerzeń, a także tworzenie bucketów MinIO z wyłączonym dostępem anonimowym,
są wymaganymi elementami konfiguracji. Częściowy sukces nie pozwala stosowi zgłosić
gotowości; diagnostyka wskazuje deklarację, która zawiodła.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status
<project> <stack>`, aby sprawdzić stan konfiguracji i jej przyczynę. Console pokazuje te same dowody
w sekcji Containers oraz w infrastrukturze stosu. Kolumna zdrowia Docker pozostaje wynikiem
natywnej sondy; może wskazywać `healthy` obok nieudanej konfiguracji. `pending` oznacza, że konfiguracja
nie została ukończona, `ready` potwierdza ukończenie dla obserwowanej generacji kontenera,
a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji oznacza stan **niezweryfikowany**;
starszy demon lub samo natywne listowanie nie mogą udowodnić, że konfiguracja się powiodła. Gdy
lokalny demon jest niedostępny, nieograniczone zakresem polecenie `infra status` oznacza dane wyłącznie natywne.

Bez `--stack` inwentarz obejmuje tę maszynę. Z `--stack example/dev`
kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne kontenery
na podstawie ich zarejestrowanych etykiet własności. Dla stosu zdalnego lub klastrowego odpowiedź
pochodzi z jego węzłów. Węzeł, który zgłasza zero usług, jest identyfikowany osobno
od węzła, który nie zgłosił swojego inwentarza. Niepełne pokrycie per węzeł zwraca
niezerowy kod wyjścia i zachowuje wiersze z odpowiadających węzłów. Jeśli kontroler
nie może rozwiązać żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym backoffem, dopóki pozwala na to natywny stan zdrowia.
Nie powoduje to restartu zdrowego pod innymi względami kontenera. Nowa tożsamość kontenera, czas
restartu lub zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie. Przekazanie
obsługi backendu zachowuje obserwacje; natywne odpytywanie nie może wymazać nieudanej konfiguracji.
Starszy backend nie wymusza tej nowej diagnostyki konfiguracji po wycofaniu wersji (rollback).

Własne hooki presetów muszą być idempotentne i rzucać wyjątek przy każdym niepowodzeniu wymaganego kroku.
Rozszerzenia PostgreSQL muszą istnieć w wybranym obrazie. Ponowne próby konfiguracji MinIO przywracają
`anonymous=none` nawet dla bucketu utworzonego przez starszą konfigurację. Błędy konfiguracji
używają diagnostyki Titan i ukrywają znane poświadczenia usług przed ograniczeniem długości tekstu.
Wynik gotowości infrastruktury nie potwierdza migracji schematu aplikacji,
usług zewnętrznych ani całościowej sprawności (end-to-end) aplikacji; mają one osobne kontrole.

Natywny test regresji `node test/runtime/preset-readiness.mjs dist` (uruchamiany z
`apps/omnitron` po zbudowaniu) wymaga zapisanych w pamięci podręcznej obrazów presetów PostgreSQL i MinIO.
Tworzy on wyłącznie prywatne kontenery bez sieci i publikowanych portów, z ograniczonym
CPU/pamięcią oraz danymi w pamięci operacyjnej, a następnie usuwa dokładnie te kontenery.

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
  presetów rozwija go do pełnego `IServiceRequirement`.
- **Pełne wymaganie** — bezpośredni obiekt `IServiceRequirement` dla
  własnych usług.

### Wbudowane presety {#built-in-presets}

| Preset | Typ | Domyślne porty | Uwagi |
| ------ | --- | -------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | cache | `6379` | Konfigurowalna polityka maxmemory |
| `minio` | pamięć masowa | `9000` (API), `9001` (konsola) | Buckety, limity (quota), dostęp publiczny/prywatny |
| `openresty` | brama (gateway) | `8080` | Montuje `configDir`, Lua z przeładowaniem na gorąco |
| `tor` | demon | konfigurowalne | Obsługa usług ukrytych (hidden services) |

Presety są wersjonowane: podbicie wersji omnitron może zmienić
domyślne ustawienia presetów, ale każdy projekt przypina własną konfigurację ekosystemu.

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

Nadal działa dla zachowania kompatybilności wstecznej, ale ujednolicona
mapa `services: { ... }` jest docelową formą kanoniczną.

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
i generuje wstrzykiwanie zmiennych środowiskowych dla poszczególnych aplikacji.

### Skróty logiczne (boolean) {#shorthand-booleans}

| Deklaracja | Efekt |
| ---------- | ----- |
| `"database": true` | Automatyczne utworzenie jednej bazy danych dla tej aplikacji we współdzielonym Postgresie; wstrzyknięcie `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Wskazówka dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest tylko `postgres`) |
| `"redis": true` | Automatyczne przypisanie indeksu bazy Redis we współdzielonym kontenerze Redis; wstrzyknięcie `REDIS_URL` |
| `"s3": true` | Domyślny bucket we współdzielonym MinIO (zbudowanym z dostarczonego pliku Dockerfile MinIO, o ile nie przypięto wersji przez `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany bucket z limitem (quota) |

`database.dedicated` i `redis.dedicated` istnieją w interfejsie TypeScript dla przyszłej kompatybilności, ale **nie są odczytywane** przez resolver — każda aplikacja w stosie współdzieli jeden kontener PostgreSQL (osobne bazy danych) i jeden kontener Redis (osobne indeksy DB). Użyj osobnego stosu lub jawnego hosta `serviceOverrides.external`, gdy aplikacja wymaga izolowanego serwera.

### Własna infrastruktura {#custom-infrastructure}

Dla aplikacji potrzebujących infrastruktury wykraczającej poza presety zadeklaruj
pełny obiekt `IServiceRequirement` w sekcji `infrastructure: { <name>: {...} }`.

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

Aplikacja otrzymuje przy starcie dosłowne `SEARCH_URL=http://localhost:9200` oraz
`SEARCH_API_KEY=<decrypted value>`.

### Tryby sieciowe {#network-modes}

`networkMode` pozwala jednej deklaracji udostępniać zasoby inaczej w zależności od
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

Ustaw `networkMode` na poziomie stosu lub przez zmienną środowiskową; resolver
wybiera pasujący wariant.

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

**Brama infrastruktury** (`infrastructure-gate.ts`) blokuje start
aplikacji, dopóki każda usługa z `critical: true` nie będzie zdrowa. Usługi niekrytyczne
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

Postać `IServiceOverride`:

- `external: { host, ports }` — wyłącza udostępnianie, wskazuje na
  istniejący serwer.
- `docker: { ... }` — nadpisuje konfigurację Docker.
- `bareMetal: { ... }` — nadpisuje konfigurację bare-metal.
- `disabled: true` — całkowicie pomija tę usługę dla tego stosu.

Nadpisania mogą być również ograniczone do konkretnej aplikacji przy użyciu kluczy
`<appName>/<serviceName>`:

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
3. Uruchamia kontener z zadeklarowanymi portami / woluminami / zmiennymi środowiskowymi.
4. Odpytuje mechanizm healthcheck Dockera, aż kontener osiągnie stan zdrowy (lub upłynie `startupTimeout`).
5. Raportuje `ContainerState` do mechanizmu rozwiązywania zależności (resolvera).

Cykl życia kontenerów podlega uzgadnianiu — dostawca okresowo
weryfikuje, czy zadeklarowane usługi odpowiadają uruchomionym kontenerom. Rozbieżne
kontenery są restartowane, a osierocone są usuwane.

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
natomiast zmienne środowiskowe kontenera to `environment` (a nie `env`). Nie ma tu
pola `privileged` ani `capabilities`.

### Limity zasobów kontenera {#container-resource-limits}

`docker.resources` ma zastosowanie do kontenerów usług oraz aplikacji Dockerowych za pośrednictwem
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
musi wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać niezerowego twardego limitu.
Rezerwacja jest celem miękkim, a nie twardym ograniczeniem. Zerowa wartość pamięci lub CPU usuwa dany
limit; nie konfiguruje natomiast przestrzeni wymiany (swap). Wartości CPU muszą być skończone, nieujemne i
dokładnie reprezentowalne w jednostkach nano CPU. Zerowy rozmiar pamięci współdzielonej wybiera wartość
domyślną Dockera. Pole najwyższego poziomu `docker.shmSize`, jeśli jest obecne, nadpisuje
`docker.resources.shmSize`.

Walidacja jest uruchamiana przed utworzeniem sieci, woluminów lub kontenerów. Po utworzeniu
Omnitron sprawdza rzeczywisty obiekt Docker `HostConfig`, w tym nadpisania limitów CPU (CPU-quota);
sama etykieta pożądanej specyfikacji nie stanowi dowodu, że limity są egzekwowane. Ta sama
obserwacja uczestniczy w uzgadnianiu infrastruktury i przejmowaniu (adoption) podczas przekazania (handoff).

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów
bez przekazywania ich do Dockera. Mechanizm uzgadniania zgłasza teraz takie kontenery jako
wymagające ponownego utworzenia, włącznie z usługami stanowymi. Przejrzyj plan, nazwane
woluminy, przypięcia obrazów oraz rzeczywiste limity przed oknem serwisowym. Przekazanie (handoff)
backendu musi odrzucić niezgodną infrastrukturę zamiast akceptować ją po cichu;
zastępcze identyfikatory kontenerów są oczekiwane, gdy wymagane jest ponowne utworzenie. Istniejące
nazwane woluminy są ponownie używane, ale zastąpienie kontenera przerywa działanie usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane woluminy są tworzone na żądanie i przetrwają restarty
kontenerów. Montowania typu bind (bind mounts) odczytują ścieżki z hosta dosłownie.

## Dostawca bare-metal {#bare-metal-provider}

Dla stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera) zadeklaruj
wskazówki aprowizacji bare-metal. Informują one Omnitron, jak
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

W przypadku zewnętrznego hosta, którym nie zarządzasz, preferuj użycie
`serviceOverride` w stosie z `external: { host, ports }` (zobacz poniżej) —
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
Działające zewnętrzne punkty końcowe (endpoints) są podłączane przez `serviceOverrides.external`.

### Śledzenie pakietów hosta {#tracking-host-packages}

Zadeklaruj zależności hosta w wariancie bare-metal, który z nich korzysta. Na przykład usługa korzystająca z systemowego proxy Tor może śledzić wydanie stabilne dla dystrybucji hosta.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Opcjonalne repozytorium HTTPS wybiera kanał binarny `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle za pomocą klucza o ograniczonym zakresie (`Signed-By`). Bez repozytorium kandydata wybiera polityka APT hosta. Zależność systemd, taka jak `Requires=tor@default.service`, określa kolejność usług i nie narzuca żadnych ograniczeń wersji pakietu.

Polecenie `omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje zainstalowane oraz kandydackie wersje, blokady pakietów (holds) i niezgodności źródeł. Administratorzy mogą odczytać te same dowody w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Aprowizacja stosu odświeża listy pakietów w nieuprzywilejowanym, prywatnym katalogu stanu APT o uprawnieniach `0700` przed rozwiązaniem wersji. Podgląd wymienia wszelkie nowe zależności przechodnie. Aprowizacja ponownie sprawdza wybór i odmawia wykonania usunięć, obniżenia wersji (downgrades), zmian w innych zainstalowanych pakietach ani zmiany zestawu zależności. Skrypty opiekuna pakietu mogą restartować usługi, więc przetestuj i zaplanuj aktualizację na żywo w oknie serwisowym. Sprawdzenia pakietów są uruchamiane podczas inspekcji oraz aprowizacji. Skonfiguruj zaplanowaną konserwację poprawek na hoście, gdy potrzebujesz aktualizacji pomiędzy wdrożeniami.

W przypadku usług bare-metal dostarczanych jako zweryfikowane archiwa zamiast pakietów dystrybucyjnych zadeklaruj `binaryRelease` (`name`, `version`, `executables` oraz per-architekturowe `archives[arch]` z polami `url`, `sha256` i opcjonalnym `directory`). Aprowizacja weryfikuje skrót archiwum i rozpakowuje pliki wykonywalne do katalogu `/opt/omnitron/binaries/<name>/<version>` przy użyciu weryfikatora Python 3.9+ na hoście.

Dockerowy preset `tor` ma oddzielny cykl życia pakietu. Jego punkt wejścia (entrypoint) Alpine 3.24 rozwiązuje Tora ze stabilnej gałęzi przy uruchomieniu, również wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje bieżące binaria do momentu restartu. Inspekcję systemowego proxy oraz bramy onion przeprowadzaj niezależnie.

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

Stan zdrowia jest bieżącą sondą Dockera wyłącznie wtedy, gdy kontener ma status `running`. Zatrzymany,
wstrzymany lub restartujący się kontener raportuje swój status cyklu życia oraz `health: none`;
zapisana sonda Dockera z poprzedniego uruchomienia nie jest ponownie używana jako bieżący werdykt.
Pola `startedAt` oraz `healthCheck` (`{ completedAt, exitCode }`) są wypełniane w
`IStackInfraStatus['services'][name]` wyłącznie wtedy, gdy kontener ma status `running`,
`exitCode` jest bezpieczną liczbą całkowitą (safe integer), a porównanie z dokładnością do nanosekund potwierdza, że
`completedAt >= startedAt` — sondy z wcześniejszego wcielenia kontenera są
odrzucane nawet w obrębie tej samej milisekundy. `healthCheck` to metadane diagnostyczne
ostatniej ukończonej natywnej sondy (oddzielne od zagregowanego `health`; mogą się one
powtarzać pomiędzy odpytaniami, dopóki nie ukończy się nowsza sonda). Dopuszczenie zachowania stanu (preservation admission)
oraz `doctor` (`infra.health-probe`) wymuszają świeże natywne sondy:
zagregowany ciąg `healthy` Dockera nie jest już wystarczający, jeśli najnowsza ukończona
sonda dla bieżącej pary `(containerId, startedAt)` jest nieobecna, nieświeża (starsza niż
domyślnie 60 sekund lub `interval + timeout`) albo zakończona niepowodzeniem (`exitCode !== 0` lub
`failingStreak > 0`); kontrola wstępna zachowania stanu (preservation preflight) blokuje z kodem `probe-unverified`.
Błędy wyjścia, zabicia OOM i ich przyczyny pozostają dostępne w polu `error`. Ten sam
odczyt zasila CLI, Console (**Not ready**) oraz topologię.

Po lokalnym restarcie demona Dockera zachowane kontenery z polityką `always`/`unless-stopped`,
które zakończyły pracę z kodem `255`, są automatycznie odzyskiwane, gdy sąsiedni kontener został zrestartowany
w ciągu dwóch minut, a przeładowana brama checkout weryfikuje swoje zamontowane drzewa
i bajty Lua względem zastępczych workerów (użyj `omnitron stack revalidate --checkout-restart`
lub `xec update revalidate`, aby pomostować starsze backendy).

## Pętla uzgadniania {#reconcile-loop}

Wewnątrz demona działa okresowy mechanizm uzgadniania:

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

Mechanizm uzgadniania uruchamia się co 30 s, a także na żądanie (`omnitron infra up` /
`infra down`).

### Stosowanie zmienionych deklaracji {#applying-changed-declarations}

Po ponownym odczytaniu konfiguracji projektu uruchomienie zatrzymanego lub
uszkodzonego stosu ponownie rozwiązuje bieżącą deklarację infrastruktury.
Lokalny menedżer oraz węzeł odbierający stosują ten plan tą samą ścieżką
aprowizacji. Istniejący obserwator jest używany ponownie; jego pierwsza
deklaracja nie stanowi trwałej pamięci podręcznej. Uruchomienie już działającego
stosu pozostaje idempotentne i nie wdraża zmian konfiguracji.

Zmieniony obraz, środowisko, punkt montowania, polecenie lub natywny test kondycji
przechodzi przez standardowe uzgadnianie specyfikacji. Odtwarzane są wyłącznie
kontenery, których dotyczą zmiany; niezmienione usługi zachowują swoje natywne
tożsamości. Wolumeny nazwane pozostają na miejscu. Zmiana konfiguracji bazy
danych lub zasobnika unieważnia jej wcześniejszy wynik gotowości, nawet jeśli
specyfikacja kontenera nie uległa zmianie, a wymagana konfiguracja musi
zakończyć się powodzeniem ponownie. Wymiana kontenera może przerwać działanie
danej usługi: zaplanuj tę przerwę i zweryfikuj zgodność danych oraz schematu
przed zastosowaniem zmienionej deklaracji.

Kompletny kandydat jest rozwiązywany przed zastąpieniem poprzedniej definicji.
Wcześniejsze przeglądy kondycji, natywne uzgadnianie oraz czyszczenie punktów
końcowych są najpierw doprowadzane do końca. Równoległa aprowizacja,
zatrzymanie, odświeżenie własności lub przekazanie backendu nie mogą po cichu
potwierdzić kolidującej operacji dla tego samego stosu. Nieudana ponowna próba
zachowuje obserwatora oraz zaakceptowany stan docelowy na potrzeby diagnostyki
i ponowienia. Nieprawidłowe rozwiązanie pozostawia poprzednią definicję
nienaruszoną.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa ono jednak tego
kontenera ani jego danych. Jawne usunięcie nadal wymaga standardowej,
zweryfikowanej ścieżki zatrzymania dla zasobów należących do stosu. Odświeżenie
własności wyłącznie na potrzeby monitorowania również pozostaje oddzielne: nie
może zmienić specyfikacji zachowanego kontenera.

Uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
z katalogu `apps/omnitron` po zbudowaniu projektu, aby przetestować natywną
rekonfigurację, idempotentne ponawianie oraz zweryfikowane zatrzymanie i
uruchomienie z zachowaniem znacznika w wolumenie. Środowisko testowe korzysta
z dwóch odizolowanych kontenerów opartych na lokalnym obrazie `alpine:3.24`, nie
publikuje żadnych portów i po weryfikacji usuwa wyłącznie własne kontenery oraz
tymczasowy wolumen.

### Zatrzymany kontener uruchamia się ponownie {#a-container-you-stopped-comes-back}

To przypadek, z którym operatorzy stykają się jako pierwsi i który łatwo
pomylić z innym zachowaniem. **Zadeklarowana usługa, która nie działa, zostaje
ponownie uruchomiona w ciągu jednego cyklu** — do 30 sekund po jej zatrzymaniu
polecenie `docker stop` wygląda na cofnięte. Demon zapisuje w logach komunikat
`Service not running — auto-restarting`.

Warto o tym pamiętać przed próbą odtworzenia awarii na infrastrukturze:
`docker stop sample-dev-redis` działa tylko do następnego cyklu uzgadniania,
zamiast utrzymywać usługę zatrzymaną. Własna wartość `RestartCount` kontenera
pozostaje równa `0` — nie zrobił tego Docker — podczas gdy `StartedAt` przesuwa
się do przodu, po czym można odróżnić to zachowanie od polityki restartów
Dockera. Aby utrzymać usługę w stanie zatrzymanym, zatrzymaj ją poleceniem
`omnitron infra down` (co jest zadeklarowaną intencją, a nie rozbieżnością
korygowaną przez mechanizm uzgadniania) albo uruchom tymczasowy kontener,
którym demon nie zarządza.

### Kiedy mechanizm przestaje ponawiać próby {#when-it-stops-trying}

Nieudany restart przechodzi w wykładnicze wycofywanie (backoff): 30 sekund,
podwajane aż do limitu 15 minut. Odzyskiwanie działającego kontenera w stanie
**unhealthy** korzysta z tego samego opóźnienia i zlicza każdą próbę
odtworzenia, w tym udane utworzenie, po którym nowy kontener nie osiągnął stanu
zdrowego. Stan `starting`, nieznany stan kondycji oraz udane wywołanie
utworzenia nie potwierdzają odzyskania sprawności. Działający kontener
zaobserwowany jako `healthy` (lub niedeklarujący natywnej sondy), bez
nieudanej wymaganej konfiguracji, zeruje to opóźnienie. Czas wycofywania
pozostaje widoczny w logu diagnostycznym demona.

Odzyskiwanie kontenera w stanie unhealthy wymaga spełnienia wszystkich poniższych warunków:

- Różnych zakończonych, nieudanych sond Dockera dla tego samego pełnego
  identyfikatora kontenera i `StartedAt`; ponowne odczytanie jednego
  zbuforowanego wyniku nie liczy się jako kolejna awaria.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tego niezdrowego
  wcielenia kontenera, z nowym niepowodzeniem w chwili upływu tego terminu lub
  po nim.
- Ostatniej sondy nie starszej niż 60 sekund, niedatowanej w przyszłości ani
  przed bieżącym uruchomieniem kontenera. Brakujące lub nieprawidłowe natywne
  dowody pozostawiają kontener na miejscu i zapisują w logach powód oczekiwania
  na odzyskanie.
- Wygasłego opóźnienia ponowienia oraz świeżej natywnej inspekcji bezpośrednio
  przed usunięciem. Odzyskany, zrestartowany lub zastąpiony kontener anuluje tę
  decyzję.

Własny stan `restarting` Dockera jest pozostawiany jego natywnej polityce
restartów. Automatyczne odzyskiwanie kondycji oraz standardowa aprowizacja
korzystają z tej samej blokady mutacji na poziomie kontenera i oba procesy
kończą działanie przed przekazaniem własności monitorowania. Usunąć można
wyłącznie dokładny natywny identyfikator z pasującymi etykietami alokacji
Omnitron. Wyjście polecenia sondy jest wykluczone z `healthCheck`; metadane
zawierają wyłącznie czas zakończenia oraz kod wyjścia, dzięki czemu wyjście
polecenia nie może wyciec przez to pole diagnostyczne.

Przekazanie backendu zachowuje natywne dowody awarii oraz opóźnienia ponowień.
Zaimportowanie starszej migawki uruchamia nowe okno potwierdzenia: historyczna
liczba odpytań nie może potwierdzić odrębnych awarii. Wycofanie do starszego
backendu przywraca politykę odzyskiwania właściwą dla tamtej wersji; nie
zachowuje ono nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływający okres
karencji, uruchom `node test/runtime/native-health-recovery.mjs dist` z katalogu
`apps/omnitron` po zbudowaniu projektu. Test używa lokalnego obrazu
`alpine:3.24` w jednym jednorazowym kontenerze z 0.25 CPU, 32 MiB pamięci, bez
sieci, portów i wolumenów. Obserwuje rzeczywistą awarię oraz odzyskanie
sprawności przez co najmniej 60 sekund, a następnie usuwa wyłącznie własny
kontener.

## Sprzątanie fantomowych punktów końcowych {#phantom-endpoint-janitor}

Aplikacje, które uległy awarii lub zostały usunięte, pozostawiają w magazynie
stanu nieaktualne wstrzyknięcia zmiennych środowiskowych. Mechanizm sprzątania
fantomowych wpisów usuwa je:

- Punkty końcowe, do których odwołują się wyłącznie usunięte aplikacje → oznaczane jako fantomowe.
- Fantomowe punkty końcowe starsze niż okno retencji są usuwane z magazynu
  stanu.
- Powiązane kontenery Dockera nie są usuwane, chyba że zostanie to jawnie
  zażądane (operator może chcieć zachować dane).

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

Ciąg przed `:` to nazwa logiczna używana w szablonach; `{ secret: 'X' }`
odwołuje się do klucza w szyfrowanym magazynie sekretów demona
(`omnitron secret set X ...`). Sekrety są rozwiązywane **w momencie
wstrzykiwania** — nigdy nie są zapisywane na dysku.

## Testy kondycji dla poszczególnych usług {#health-checks-per-service}

Test kondycji to pojedyncza dyskryminowana para `{ type, target }`, a nie
zestaw zagnieżdżonych bloków sond:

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

Dostępne są cztery typy sond — `http`, `tcp`, `command` oraz `jsonrpc` (dla
demonów JSON-RPC 2.0 i węzłów RPC). Bramka infrastruktury korzysta z nich, aby
zdecydować, kiedy zwolnić blokadę uruchomienia dla aplikacji zależnych.

### Ograniczone sondy JSON-RPC i prywatne konta sondowania {#bounded-jsonrpc-probes}

Testy kondycji JSON-RPC zachowują swoje dotychczasowe polecenie `CMD-SHELL` oraz
`containerSpecHash`, chyba że włączysz `boundedProbe: true` (jawnie określone
`docker.healthCheck` zawsze ma pierwszeństwo). Przełączenie `boundedProbe`
zmienia niezmienny test kondycji Dockera i wymaga zweryfikowanej wymiany
kontenera w obie strony (`--infrastructure preserve` odrzuca niezgodności
specyfikacji):

- **Budżetowane limity czasu i bezpieczne flagi `curl`:** Wymaga zewnętrznego
  parametru Dockera `timeout >= 2ms` (domyślnie `'10s'`). Omnitron przydziela
  na całkowity czas transferu 80% limitu czasu Dockera, a na limit czasu
  połączenia połowę tej wartości, maksymalnie do `2s` (min. `1ms`; np. `10s`
  → `2s` na połączenie, `8s` dla `--max-time`) i uruchamia
  `curl -q -sf --globoff --noproxy '*'` (wyłączając `.curlrc`, serwery proxy oraz
  rozwijanie wzorców URL). Bez `requireResult` zastępuje zewnętrzną powłokę
  poleceniem `exec curl ... --output /dev/null`.
- **Ścisła walidacja JSON-RPC 2.0 (`requireResult: true`):** Wymaga
  `boundedProbe: true`, narzędzia `curl` 8.4+ oraz `jq` wewnątrz kontenera.
  Ogranicza rozmiar odpowiedzi flagą `--max-filesize 65536` (64 KiB) i weryfikuje
  kod wyjścia curl `0`, kod HTTP `200` oraz pojedynczy obiekt JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, brak pola `error`, `has("result")`,
  `.result != null` — wartości `false` i `0` są prawidłowe — oraz skończone
  liczby). Brak `jq` powoduje niepowodzenie sondy; treść odpowiedzi oraz błędy
  parsowania są odrzucane, aby wyjście sondy nie mogło wyciec.
- **Poświadczenia sondowania dostarczane ze skarbca (`probeNetrcFile` / `probeNetrcAuth`):**
  Udostępniaj lub rotuj poświadczenia poleceniem
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  które zapisuje plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`
  (uprawnienia `0600` w katalogu `0700`). Zamontuj **katalog nadrzędny** w trybie
  tylko do odczytu (`readonly: true`, nigdy jako bezpośrednie powiązanie pliku,
  które przypina stary i-węzeł przy atomowych rotacjach) w `docker.volumes`,
  następnie ustaw `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` i pomiń osadzone
  `auth`. Demony uwierzytelniane ciasteczkami wymagają niestandardowego `command`
  lub `docker.healthCheck`.

## Integracja z bramką API {#api-gateway-integration}

Gdy skonfigurowano `gateway` (gotowy profil lub konfigurację niestandardową),
Omnitron materializuje konfigurację OpenResty na podstawie Twojego `configDir`
oraz automatycznie wygenerowanych map serwerów nadrzędnych (upstream). Odpowiada
za to `gateway-generator.ts`.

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
konfiguracja nginx pozostaje bez zmian — wygenerowana mapa upstream zawsze
wskazuje bieżącą lokalizację. Ustaw `GATEWAY_UPSTREAM_TRANSPORT=unix`, gdy
kierujesz ruch do lokalnych gniazd domeny Unix; Omnitron otwiera warunkowe reguły
zapory TCP na hoście tylko wtedy, gdy wymagają tego upstreamy TCP.

## Publiczny ingress zarządzany przez hosta {#host-owned-public-ingress}

Na wielodostępnych produkcyjnych hostach Linux `OmnitronInfra` zarządza jednym publicznym kontenerem OpenResty niezależnie od stosów aplikacji i restartów demona. Kontener ma dedykowane etykiety `omnitron.host-ingress.*` i celowo pomija etykiety `omnitron.managed`, projektu oraz stosu, aby zamykanie stosów i zwykłe `infra down` nigdy go nie wybierały. Stan oraz prywatne, niezmienne migawki certyfikatów znajdują się w `~/.omnitron/host-ingress` (twórz kopie zapasowe z restrykcyjnymi uprawnieniami); publikacja używa `--pull never` dla obrazu przypiętego skrótem `@sha256:...`, linuksowej blokady `flock` oraz ograniczonych zasobów kontenera (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID-y, `64 MiB` tmpfs).

Skonfiguruj hosta raz (ustawienia są niezmienne po konfiguracji; listener sterujący nasłuchuje wyłącznie na `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

Plik `host.json` określa `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` oraz `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` lub `{ "mode": "direct", "trustedCidrs": [] }`). Nieznane hosty HTTP i nieznane TLS SNI są odrzucane.

Aplikacje publikują trasy poprzez generacje compare-and-swap identyfikowane pełną krotką właściciela `(project, stack, app)` (`expectedGeneration: null` wyłącznie przy pierwszej publikacji; upstreamy są ograniczone do dosłownych adresów `127.0.0.1` lub `::1`; `maxBodyBytes` ma wartość domyślną `16 MiB` z zakresem `1–128 MiB`):

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status tylko do odczytu: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kontrola dopuszczenia tylko do odczytu (własność, zarezerwowane porty, schemat, zgodność SAN/klucza certyfikatu; zgłasza `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Niezmienny staging + rzeczywiste `nginx -t` bez modyfikowania `current` (`nativeConfigValidated: true`, zwraca `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomowa publikacja dowiązania symbolicznego + potwierdzenie generacji przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie `takeover` ze starszej konfiguracji) |
| `omnitron --json infra ingress remove <manifest>` | Usuwa jednego właściciela `(project, stack, app)`, pozostawiając innych dzierżawców bez zmian |
| `omnitron --json infra ingress restore <manifest>` | Wycofuje jednego właściciela do `fromGeneration` pod ochroną `expectedGeneration` + `expectedOwnerRevision` bez wpływu na innych dzierżawców |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Wycofuje początkowe przekazanie starszego originu o sekwencji 1, zanim dołączy drugi dzierżawca |
| `omnitron --json infra ingress recover` | Kończy lub wycofuje przerwany dziennik publikacji lub przejęcia po awarii |

Aby przełączyć jednego dzierżawcę w tryb konserwacji podczas wdrożenia bez zakłócania pracy pozostałych dzierżawców, zachowaj jego domeny, TLS oraz `reservedPorts` i zastąp jego lokalizacje przez `[{ "path": "/", "deny": 503 }]` (zwraca `503`, `Retry-After: 60`, `Cache-Control: no-store`). W przypadku początkowej migracji z originu w sieci hosta zarządzanego przez aplikację podaj deskryptor `takeover` (`containerId`, `containerName`, `expectedLabels` oraz przypiętą sondę `certificateSha256` liścia DER) przy pierwszym `validate`/`apply`; polecenie `stack start --infrastructure preserve --dry-run` śledzi zweryfikowanego poprzednika pod kluczem `retainedIngress`. Pełne `stack stop` może teraz dokończyć usuwanie pierwotnego projektu po wycofaniu jego tras, weryfikując późniejszą generację obsługującą ruch, aktywne proxy hosta oraz tożsamość wycofanego poprzednika, jednocześnie blokując automatyczne odtworzenie podczas niepełnego zatrzymania. Zobacz [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Katalogi główne pamięci masowej i rezerwacje wsadowe {#storage-roots-and-batch-reservations}

Długotrwałe zadania powiększające wolumeny lokalne lub obiektową pamięć masową MinIO mogą koordynować pojemność za pomocą rezerwacji SQLite zarządzanych przez kontroler, zamiast konkurować o wolne miejsce na dysku. Zapisz lokalne dla instancji tożsamości systemów plików (`device` + `inode`) dla obrazów maszyn wirtualnych, pamięci bazowej i katalogów roboczych za pomocą `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (wartości początkowe można przekazać przez `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` i `OMNITRON_STORAGE_SCRATCH_ROOT`; są one zapisywane w `SavedDaemonConfig.storageRoots` i nigdy nie są udostępniane w ustawieniach demona RPC). Na zarządzanym głównym demonie ze skonfigurowanymi wirtualnymi katalogami głównymi pamięci masowej te same katalogi aktywują również [ochronę rezerwy metryk kontrolera](./observability.md#metric-persistence-and-confirmation).

Dwie publiczne podścieżki udostępniają wspólne funkcje pomocnicze do kontroli dopuszczenia i budżetu:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — rezerwuje
  szczytowy przyrost w ramach współdzielonych urządzeń, limitów dla poszczególnych
  punktów montowania oraz katalogów głównych VM/backing/scratch (uwzględniając
  przyrost `2x` w `minio-data`), przesyła każdą partię na podstawie świeżej
  obserwacji (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`) i zachowuje aktywne bilety między restartami
  kontrolera. Przekaż `observedSettlement: true` w `StorageBatch`, aby wymagać
  dokładnej równości biletu w `submitStorage`/`settleStorage` oraz świeżej
  obserwacji po zapisie (`settleStorage({ ticket, outcome, snapshot })`) zgodnej
  z bieżącym właścicielem i topologią przed zwolnieniem pojemności (jeśli starszy
  kontroler pominie `observedSettlement: true` w zwróconej dzierżawie,
  `runStorageBatch` anuluje nieprzesłaną rezerwację i zwraca
  `{ state: 'reconcile', batch }` zamiast przechodzić do niezabezpieczonego
  zapisu). Po utraconej odpowiedzi przeprowadź uzgodnienie przez
  `OmnitronInfra.storageStatus` przed ponownym rozliczeniem lub przesłaniem.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — oblicza rezerwę na system plików (1/64
  pojemności ograniczone do 1–8 GiB) oraz zapas zapisu MinIO (minimum 1% plus
  1 GiB dla części o nieznanym rozmiarze lub `2x` dla części o znanym rozmiarze).
  Widok **Containers → Check space** w Console oraz
  `omnitron doctor --volumes-only` korzystają z tych samych marginesów.

### Zaufane zadania pamięci masowej i ograniczony dziennik lokalny {#trusted-storage-jobs}

W przypadku zaufanych harmonogramów, które muszą przetrwać awarie workerów bez
podwójnego wykonania ani przedwczesnego zwolnienia zarezerwowanej pojemności,
połącz `openStorageJournal` z `bindStorageJob` (zobacz
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Przypinanie zasad (`StorageJobPolicy`)**: przypina `project`, `stack`, `job`,
  `expectedOwner`, do `32` unikalnych miejsc docelowych `(service, role)` (`role`
  o wartości `'postgres-data' | 'postgres-wal' | 'minio-data'`, 64-znakowy
  szesnastkowy `containerId`, `startedAt`, bezwzględny `mount`, dodatni
  `maxBytes`) oraz opcjonalne `maxScratchBytes`. Każde przypięcie
  `'postgres-data'` wymaga pasującego przypięcia `'postgres-wal'` dla tej samej
  usługi `service` (i odwrotnie).
- **Niezmienniki środowiska uruchomieniowego i systemu plików (`openStorageJournal`)**:
  ładuje `node:sqlite` leniwie i wymaga **POSIX + `node:sqlite` z
  `enableDefensive` oraz `StatementSync.prototype.iterate`** (przetestowana
  wersja bazowa: **Node.js 24.13.0**). Ścieżka dziennika musi być kanoniczną
  ścieżką bez dowiązań symbolicznych wewnątrz katalogu `0700` należącego do
  `process.getuid()`, z plikiem `0600` o jednym dowiązaniu (zalecane
  `umask 077`) oraz stabilnym 32-bajtowym kluczem `integrityKey` przechowywanym
  poza SQLite (zerowanym przy `close()`). Przekaż `create: true` **raz** podczas
  udostępniania i pomijaj ten parametr przy zwykłych uruchomieniach. Wszystkie
  metadane i rekordy poszczególnych slotów są dopełniane do stałej szerokości
  i pieczętowane HMAC-SHA256, dzięki czemu aktualizacje końcowe nigdy nie
  zwiększają rozmiaru bazy danych przy pełnym zapełnieniu, a na dysku nie
  pojawiają się żadne otwarte identyfikatory biznesowe, właściciele, punkty
  montowania ani skróty.
- **Ograniczona pojemność (`StorageJournalFullError`)**: `maxEntries` ma
  domyślną wartość `1024` identyfikatorów w całym cyklu życia (wliczając wpisy
  rozliczone i wycofane). `store.capacity()` zwraca `{ limit, used, remaining,
  maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — przy
  `maxEntries = 1024` wartość `maxDatabaseBytes` wynosi `8.25 MiB`
  (`(maxEntries + 32) * 8192`), `settlementReserveBytes` wynosi `17.5 MiB`
  (`2 * maxDatabaseBytes + 1 MiB`), a `quotaBytes` wynosi `25.75 MiB`.
  Wyczerpanie budżetu identyfikatorów lub limitu systemu plików zgłasza wyjątek
  `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Wykonanie a odzyskiwanie**: wywołuj `store.approve(approval)` wyłącznie dla
  wcześniej niewidzianej, autoryzowanej operacji, zapisz trwale zwrócony
  `StorageJobKey` i uruchom `jobs.run(key.id)`. Metoda `run(id)` używa
  `observedSettlement: true`, weryfikuje bieżącego właściciela i potwierdzenie
  przed wykorzystaniem pojedynczego trwałego roszczenia rozliczeniowego
  (zachowując uprawnienie do rozliczenia, jeśli dostęp wygaśnie podczas
  końcowego odczytu potwierdzenia) i zwraca `{ state: 'reconcile', batch }` przy
  każdym niepewnym wyniku. Po restarcie otwórz dziennik ponownie bez
  `create: true`, zweryfikuj `store.matchesApproval(reconstructed, savedKey)`
  i wywołaj `jobs.reconcile(savedKey.id)` — `reconcile` nigdy nie rezerwuje,
  nie przesyła ani nie wykonuje nowej pracy oraz nigdy nie wywołuje `approve()`.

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

Podczas migracji stosu ze starszej infrastruktury zarządzanej przez hosta
(`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings`
(`omnitron retained-bindings`) działa przez lokalne gniazdo Unix jako jawny
protokół powiernika wykorzystujący dwustronne pieczętowanie Ed25519 + X25519
ECDH-ES/A256GCM:

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron retained-bindings identity` | Wypisuje tożsamość klucza publicznego powiernika do dwustronnego pieczętowania |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Zatwierdza zweryfikowany bilet starszego powiązania względem dokładnego skrótu deklaracji |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Pieczętuje lub stosuje zatwierdzoną kapsułę powiązania do nowego pliku wyjściowego |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Odwołuje wcześniej zatwierdzony bilet powiązania |

## Interfejs CLI {#cli-surface}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron infra up` | Uruchamia i konfiguruje całą infrastrukturę |
| `omnitron infra down` | Zatrzymuje i usuwa zarządzane samodzielne kontenery według ich zaobserwowanych identyfikatorów Docker ID. Ich wolumeny są zachowywane. Starsza flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentarz lokalnego hosta lub zaobserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzi logi kontenera |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub uruchamia jednorazowo zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--dry-run]` | Rozwiązuje i uruchamia skrypty migracji pakietów obszaru roboczego w kolejności zależności. Użyj `--dry-run`, aby podejrzeć pakiety. |
| `omnitron infra reset --yes` | Odtwarza zarządzane samodzielne kontenery i ponownie wykorzystuje ich istniejące wolumeny. |

Gdy kilka stosów ma tę samą usługę na jednym hoście, wskaż jawnie stos będący właścicielem. CLI dopasowuje etykiety projektu i stosu oraz otwiera wskazany kontener po ID. Brakująca baza danych wskazanej aplikacji kończy polecenie błędem. W przypadku stosu zdalnego otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Pełna dokumentacja: [CLI / Infrastruktura](./cli.md#infrastructure).

## Tryby awarii {#failure-modes}

| Objaw | Przyczyna | Rozwiązanie |
| ------- | ----- | --- |
| Aplikacja utknęła na „waiting for infrastructure” | Krytyczna usługa jest niesprawna lub przekroczyła limit czasu | Sprawdź za pomocą `omnitron infra status`; zwiększ `startupTimeout` |
| `omnitron infra up` zgłasza kolizję portów | Dwa stosy rywalizują o ten sam port | Użyj `portOffsets` w ustawieniach stosu |
| Reconciler ciągle odtwarza kontener | Obraz uległ zmianie, ale pamięć podręczna jest nieaktualna | Wykonaj `docker pull` lub `omnitron infra reset` |
| Widmowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Phantom janitor obsługuje to automatycznie; uruchom ponownie po upływie okna retencji |
| Test kondycji (health check) przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa / niezgodność sieci Docker | Zweryfikuj, czy kontener znajduje się we właściwej sieci; sprawdź `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na sztywno w kodzie aplikacji.** Całym celem
  tego podsystemu jest wstrzykiwanie tej zmiennej. Odczytuj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` dla kluczowych usług.** Bez tego
  aplikacja uruchamia się przed gotowością bazy danych i ulega
  twardej awarii. Wartość domyślna to `true`; pozostaw ją.
- **Współdzielenie instancji `redis` między środowiskiem dev i staging bez
  przesunięć baz danych (DB offsets).** Przestrzenie kluczy kolidują ze sobą. Użyj `portOffsets` oraz
  `redisDbOffset`.
- **Używanie resetu kontenera do czyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Aby zmienić zawartość bazy danych, skorzystaj z jej własnej, zweryfikowanej procedury konserwacyjnej.
- **Umieszczanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj
  szablonu `${secret:X}`; demon odszyfrowuje je w momencie wstrzykiwania.
- **Omijanie resolvera i ręczne pisanie konfiguracji Docker Compose.**
  Rozbieżności względem `omnitron.config.ts` powodują zbędne cykle odtwarzania po stronie reconcilera.

## Gotowość przed aprowizacją {#readiness-before-provisioning}

Użyj `omnitron stack diagnose <project> <stack>` lub **Stacks → Diagnose** przed
uruchomieniem środowiska. Jest to operacja obserwacyjna, a nie próbne wykonanie (dry-run)
hooków aplikacji. Wyznacza ona lokalny plan infrastruktury za pomocą tego samego
resolvera co podczas aprowizacji, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i zasobników (bucketów) przetrwają jawne
nadpisania portów lub poświadczeń. Sprzeczne deklaracje dla tego samego kontenera powodują odrzucenie
planu zamiast cichego wyboru specyfikacji pierwszej aplikacji.
Nieprawidłowy preset usługi powoduje błąd wyznaczania planu zamiast wycofania się do innego,
starszego planu. Zobacz [raporty gotowości w Console](./console.md#stacks), aby poznać zakres pokrycia, oraz
[kody wyjścia CLI](./cli.md#stack-management) na potrzeby automatyzacji.

## Zobacz też {#see-also}

- [Konfiguracja](./configuration.md) — gdzie znajduje się `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja referencyjna usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — gdzie ten element pasuje w systemie
