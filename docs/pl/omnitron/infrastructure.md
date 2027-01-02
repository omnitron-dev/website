---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywne udostępnianie Postgres / Redis / S3 oraz kontenerów niestandardowych."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności Twoich aplikacji**. Aplikacja deklaruje, czego potrzebuje (bazy danych Postgres, instancji Redis, niestandardowego demona blockchain — czegokolwiek). Stos będący właścicielem udostępnia brakujące usługi, rozwiązuje parametry połączenia i wstrzykuje je przy uruchamianiu aplikacji. Alokacja węzła lub stos zarządzany zewnętrznie korzysta z jawnych ustawień połączenia bez udostępniania kolejnej kopii tych usług.

Użyj [obszaru roboczego topologii](./topology.md), aby sprawdzić rozmieszczenia i powiązania. Naprawa między węzłami, rozmieszczanie uwzględniające zasoby oraz odzyskiwanie danych są zgodne z [projektem płaszczyzny sterowania](./resilient-control-plane.md); samo udostępnienie kontenera nie zapewnia tych gwarancji.

Zweryfikowano względem `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera odpowiedniego dostawcę dla każdego stosu
- `container-runtime.ts` — dostawca Docker
- `stack-infra-manager.ts` — cykl życia dla pojedynczego stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — współdzielony cykl życia ruchu przychodzącego hosta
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
| **Aplikacja** | Czego potrzebuje konkretna aplikacja | `config/default.json` → `omnitron: { ... }` |

Warstwa ekosystemu mówi: „uruchamiamy Postgresa na porcie 5432 z tymi bazami danych”; warstwa aplikacji mówi: „potrzebuję dostępu do bazy danych `main` z tymi zmiennymi środowiskowymi”. Resolver łączy obie te deklaracje.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności odpowiada na pytanie, czego potrzebuje aplikacja. Nie daje ono jednak każdemu węzłowi uprawnień do udostępniania tej zależności ani uruchamiania jej migracji. Za zadeklarowanie tej odpowiedzialności odpowiada pole `infrastructureOwnership` stosu:

| Tryb | Odpowiedzialność |
| ---- | ---------------- |
| `stack` (domyślny) | Stos scala wykryte wymagania z deklaracjami infrastruktury, udostępnia usługi i odpowiada za ich migracje |
| `controller` | Wygenerowana lokalna alokacja węzła uruchamia aplikacje przy użyciu ustawień połączenia dostarczonych przez kontroler; jej pole `managedOrigin` identyfikuje źródłowy projekt/stos |
| `external` | Stos uruchamia aplikacje względem jawnie skonfigurowanych, istniejących usług; za udostępnianie i migracje odpowiada zewnętrzny operator |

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

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego. Ponowne uruchomienie jego alokacji węzła nie może ponownie interpretować wymagań aplikacji jako nowych kontenerów `sample/deployed`, podstawiać domyślnych punktów końcowych bazy danych/Redis ani ponownie uruchamiać migracji. Wygenerowana alokacja zachowuje rozwiązaną konfigurację aplikacji oraz jej jawne powiązanie ze źródłem. Reguluje to etapy udostępniania i migracji w Omnitronie; haki startowe należące do samej aplikacji nadal podlegają jej własnej konfiguracji i muszą przestrzegać tej samej polityki własności.

Tryby niebędące właścicielem mają zastosowanie wyłącznie do lokalnych alokacji aplikacji, a nie do zdalnego/klastrowego stosu kontrolera. Odrzucają one deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślne ustawienia ekosystemu należące do innych stosów; połączenia aplikacji należy podać jawnie. Stos będący właścicielem nadal może używać zewnętrznych nadpisań dla poszczególnych usług, gdy tylko część zależności jest zewnętrzna. Diagnostyka własności odróżnia te przypadki od niedostępnego demona Dockera. Gotowość zewnętrzna pozostaje **nieznana**, dopóki osiągalność punktu końcowego, poświadczenia i schemat nie zostaną zweryfikowane odpowiednimi testami; pominięcie udostępniania nie jest dowodem na to, że baza danych jest gotowa.

Odświeżenie własności może zwolnić przestarzałe monitory działające w ramach procesu, gdy stos przestaje być właścicielem. Nie zatrzymuje ono ani nie usuwa kontenerów, nie modyfikuje wolumenów i nie uruchamia migracji. Starsza alokacja z polem `managedOrigin`, ale bez jawnego trybu własności, kończy się bezpiecznym błędem (fail-closed) do czasu jej migracji. Starsza, niepowiązana wygenerowana konfiguracja nie może zostać zidentyfikowana na podstawie swojej nazwy; wymaga ona poddanego audytowi powiązania źródłowego i kompatybilnego środowiska uruchomieniowego. Nowy generator nie naprawia wstecznie działających węzłów.

Zatrzymanie serwisowe z flagą `--keep-infrastructure` również zachowuje trwałą politykę ochrony zasobów. Zweryfikowany start z zachowaniem infrastruktury ponownie sprawdza istniejące zasoby natywne bez udostępniania oraz bez ponownego uruchamiania konfiguracji wstępnej i migracji. Zwykłe uruchomienia i autostart nie mogą obejść tej polityki. Postępuj zgodnie z [przeglądem startu z zachowaną infrastrukturą](./cli.md#restart-with-preserved-infrastructure) podczas wznawiania zachowanego wydania; osobno przeglądane uzgadnianie wybieraj wyłącznie wtedy, gdy takie zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usługi {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda kondycji oraz ukończona konfiguracja usługi to trzy odrębne fakty. Omnitron przechowuje informacje o wszystkich trzech. Preset zawierający `postProvision` musi zakończyć się pomyślnie, zanim infrastruktura osiągnie stan gotowości. Utworzenie bazy danych PostgreSQL wraz z wymaganymi rozszerzeniami oraz utworzenie zasobnika MinIO z wyłączonym dostępem anonimowym stanowią wymaganą konfigurację wstępną. Częściowy sukces nie pozwala stosowi zgłosić gotowości; komunikat diagnostyczny wskazuje deklarację, która zakończyła się niepowodzeniem.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status <project> <stack>`, aby zobaczyć stan konfiguracji i jego przyczynę. Console wyświetla te same dowody w widokach Containers oraz infrastruktury stosu. Kolumna kondycji Dockera pozostaje wynikiem sondy natywnej; może wskazywać `healthy` obok nieudanej konfiguracji. Stan `pending` oznacza, że konfiguracja nie została ukończona, `ready` potwierdza ukończenie dla zaobserwowanej generacji kontenera, a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji oznacza stan **niezweryfikowany**; starszy demon lub samo zestawienie natywne nie mogą dowieść, że konfiguracja się powiodła. Gdy lokalny demon jest niedostępny, nieokreślone zakresem polecenie `infra status` oznacza dane pochodzące wyłącznie z warstwy natywnej.

Bez flagi `--stack` inwentarz obejmuje bieżącą maszynę. Z flagą `--stack example/dev` kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne kontenery według ich zarejestrowanych etykiet własności. W przypadku stosu zdalnego lub klastrowego odpowiedź pochodzi z jego węzłów. Węzeł zgłaszający zero usług jest identyfikowany odrębnie od węzła, który nie zaraportował swojego inwentarza. Niepełne pokrycie na poziomie węzłów zwraca niezerowy kod wyjścia i zachowuje wiersze z węzłów, które odpowiedziały. Jeśli kontroler nie może rozwiązać żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym czasem oczekiwania (bounded backoff), dopóki pozwala na to kondycja natywna. Nie powoduje to restartu kontenera, który poza tym działa prawidłowo. Nowa tożsamość kontenera, czas restartu lub zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie. Przekazanie obsługi między instancjami backendu zachowuje obserwacje; odpytywanie natywne nie może wymazać informacji o nieudanej konfiguracji. Starsza wersja backendu nie egzekwuje tej nowej diagnostyki konfiguracji po wycofaniu zmian.

Niestandardowe haki presetów muszą być idempotentne i rzucać wyjątek w przypadku niepowodzenia dowolnego wymaganego kroku. Rozszerzenia PostgreSQL muszą istnieć w wybranym obrazie. Ponowienia konfiguracji MinIO przywracają ustawienie `anonymous=none` nawet dla zasobnika utworzonego przez starszą konfigurację. Błędy konfiguracji korzystają z diagnostyki Titan i redagują znane poświadczenia usług przed obcięciem tekstu. Wynik gotowości infrastruktury nie poświadcza migracji schematu aplikacji, usług zewnętrznych ani kompleksowej kondycji aplikacji; te posiadają osobne mechanizmy sprawdzania.

Natywny test regresji `node test/runtime/preset-readiness.mjs dist` (uruchamiany z katalogu `apps/omnitron` po zbudowaniu) wymaga lokalnie zbuforowanych obrazów presetów PostgreSQL i MinIO. Tworzy on wyłącznie prywatne kontenery bez sieci i bez publikowanych portów, z ograniczonym użyciem CPU/pamięci oraz danymi przechowywanymi w pamięci, a następnie usuwa dokładnie te same kontenery.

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

- **Skrót presetu** — `{ preset: 'postgres', config?: {...} }`. Rejestr presetów rozwija ten zapis do pełnego obiektu `IServiceRequirement`.
- **Pełne wymaganie** — bezpośredni obiekt `IServiceRequirement` dla usług niestandardowych.

### Wbudowane presety {#built-in-presets}

| Preset | Typ | Domyślne porty | Uwagi |
| ------ | --- | -------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | pamięć podręczna | `6379` | Konfigurowalna polityka maxmemory |
| `minio` | magazyn obiektowy | `9000` (API), `9001` (konsola) | Zasobniki, limit przestrzeni (quota), tryb publiczny/prywatny |
| `openresty` | brama | `8080` | Montuje `configDir`, przeładowywany na gorąco kod Lua |
| `tor` | demon | konfigurowalne | Obsługa usług ukrytych (hidden services) |

Presety są wersjonowane: podbicie wersji omnitron może zmienić domyślne ustawienia presetów, jednak każdy projekt przypina własną konfigurację ekosystemu.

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

Nadal działa dla zachowania zgodności wstecznej, jednak docelową formą kanoniczną jest ujednolicona mapa `services: { ... }`.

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

Resolver scala to z deklaracją na poziomie ekosystemu i generuje zmienne środowiskowe wstrzykiwane dla danej aplikacji.

### Skróty logiczne {#shorthand-booleans}

| Deklaracja | Efekt |
| ---------- | ----- |
| `"database": true` | Automatycznie tworzy jedną bazę danych dla tej aplikacji we współdzielonym Postgresie; wstrzykuje `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Wskazówka dotycząca dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest tylko `postgres`) |
| `"redis": true` | Automatycznie przydziela indeks bazy Redis we współdzielonym kontenerze Redis; wstrzykuje `REDIS_URL` |
| `"s3": true` | Domyślny zasobnik we współdzielonym MinIO (budowanym z dostarczonego pliku Dockerfile dla MinIO, chyba że przypięto obraz przez `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany zasobnik z limitem przestrzeni (quota) |

Pola `database.dedicated` i `redis.dedicated` istnieją w interfejsie TypeScript z myślą o przyszłej kompatybilności, ale **nie są odczytywane** przez resolver — każda aplikacja w stosie współdzieli jeden kontener PostgreSQL (z osobnymi bazami danych) oraz jeden kontener Redis (z osobnymi indeksami baz). Gdy aplikacja wymaga odizolowanego serwera, użyj osobnego stosu lub jawnego hosta `serviceOverrides.external`.

### Niestandardowa infrastruktura {#custom-infrastructure}

W przypadku aplikacji wymagających infrastruktury wykraczającej poza presety, zadeklaruj pełny obiekt `IServiceRequirement` w sekcji `infrastructure: { <name>: {...} }`.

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
| `${host}` | Nazwa hosta / adres IP rozwiązany przez mechanizm udostępniający |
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

Pole `networkMode` pozwala jednej deklaracji udostępniać zasoby w różny sposób w zależności od środowiska:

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

Ustaw `networkMode` na poziomie stosu lub za pomocą zmiennej środowiskowej; resolver wybierze pasujący wariant. Gdy nadpisanie stosu przełącza `networkMode` w usłudze, która już deklaruje domyślne `networkMode`, wymagany jest zadeklarowany wariant dla aktywnego dostawcy (`docker` lub `bareMetal`), a każde pole polecenia lub szablonu obecne w bloku bazowym (`command`/`entrypoint` dla Dockera; `unitTemplate`/`configTemplate`/`installCommand` dla bare-metal) musi zostać jawnie dostarczone przez wariant lub nadpisanie, zamiast po cichu dziedziczyć polecenie z pierwotnej sieci.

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

**Bramka infrastruktury** (`infrastructure-gate.ts`) blokuje uruchomienie aplikacji, dopóki każda usługa z `critical: true` nie będzie sprawna. Usługi niekrytyczne są uruchamiane na zasadzie best-effort.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — wyłącza aprowizację i wskazuje na istniejący serwer.
- `docker: { ... }` — nadpisuje konfigurację Dockera.
- `bareMetal: { ... }` — nadpisuje konfigurację bare-metal.
- `startupTimeout?: number` — nadpisuje limit czasu gotowości podczas uruchamiania (w ms).
- `critical?: true` — podnosi usługę opcjonalną do rangi wymaganej dla tego stosu; nadpisanie w zakresie aplikacji (`app/service`) nie może osłabić współdzielonego ustawienia `critical: true`.
- `internalProbeAuth?: 'basic' | 'digest'` — wymusza [ograniczone sondy zdrowia JSON-RPC](#bounded-jsonrpc-probes) z dedykowanym wolumenem tylko do odczytu `probe-netrc` zamontowanym w `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, bez inline `jsonrpc.auth`). Nadpisania w zakresie aplikacji nie mogą zmieniać współdzielonego ustawienia `internalProbeAuth`.
- `disabled: true` — całkowicie pomija tę usługę w tym stosie.

Nadpisania mogą mieć także zakres ograniczony do aplikacji przy użyciu kluczy `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Dostawca Docker {#docker-provider}

Docker jest domyślnym dostawcą dla stosów `dev` / `test`. Dostawca:

1. Pobiera obraz (jeśli nie istnieje lokalnie).
2. Tworzy sieć kontenerów, jeśli jej brakuje.
3. Uruchamia kontener z zadeklarowanymi portami / wolumenami / zmiennymi środowiskowymi.
4. Odpytuje mechanizm healthcheck Dockera, aż kontener stanie się zdrowy (lub upłynie `startupTimeout`).
5. Zgłasza `ContainerState` do mechanizmu rozwiązywania (resolvera).

Cykl życia kontenerów jest uzgadniany — dostawca okresowo weryfikuje, czy zadeklarowane usługi odpowiadają uruchomionym kontenerom. Kontenery odbiegające od deklaracji są restartowane; osierocone są usuwane.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Zauważ, że `volumes` jest **mapą** (`name → path | spec`), a nie tablicą, natomiast zmienne środowiskowe kontenera to `environment` (nie `env`). Nie ma tu pola `privileged` ani `capabilities`.

#### Izolowane grupy usług wewnętrznych {#isolated-internal-service-groups}

Ustawienie `docker.network: { name: '<group>', internal: true }` włącza usługę do izolowanego mostka Dockera lokalnego dla stosu o nazwie `omni-internal-<sha256([project, stack, group])>` z etykietami własności (`omnitron.network-group`, `omnitron.network-id`). Zwykłe sieci oraz skrócone identyfikatory sieci Dockera są odrzucane przy próbie dołączenia do grupy wewnętrznej. Usługi wewnętrzne wymuszają ścisłe zabezpieczenia (hardening):

- **Brak nienadzorowanych restartów i eskalacji uprawnień:** `restart` przyjmuje domyślnie i wymaga wartości `'no'` (a zachowany nienadzorowany restart przy kodzie wyjścia 255 jest wyłączony), `critical` nie może mieć wartości `false`, opcje `extraHosts`, montowania `docker.sock`, przestrzenie nazw hosta i eskalacje uprawnień są zabronione, a publikowane nasłuchy działają wyłącznie na interfejsie loopback (`127.0.0.1`).
- **Jawna publikacja portów (`publishPorts`):** ogranicza nasłuchy loopback do niepustej listy unikalnych nazwanych portów. Szablony zmiennych środowiskowych aplikacji `${port:<name>}` mogą odwoływać się wyłącznie do opublikowanych portów, kontenerowe kontrole zdrowia nadal korzystają z wewnętrznych portów kontenera, a nadpisania w zakresie aplikacji nie mogą usuwać ani rozszerzać współdzielonej listy `publishPorts`.
- **Przypinanie prywatnych wolumenów rootless:** nowe nazwane wolumeny są alokowane wyłącznie w lokalnym silniku Docker w trybie rootless (`name=rootless`) z pustych katalogów `_data`, zapisują `omnitron.volume-owner`, świeży UUIDv4 `omnitron.volume-creation` oraz potwierdzenie SHA-256 `omnitron.internal-volumes` przenoszone wyłącznie przy zweryfikowanych odtworzeniach poprzedników.
- **Obserwacja workerów:** kontroler propaguje `managedServiceGroups` do alokacji węzłów, przypina tożsamości kontenera, procesu i punktu końcowego przed uruchomieniem, wymusza dla nadzorowanych procesów w tej aplikacji ustawienie `critical: true` i udostępnia `RUNTIME_CONTEXT.observeInternalGroup(group)` (zwracające `workersReady: true` dopiero wtedy, gdy wszystkie workery oraz ich wydanie startowe zostaną potwierdzone jako działające online). Zobacz [Orchestrator — obserwacja usług wewnętrznych](./orchestrator.md#internal-service-group-observation).

### Limity zasobów kontenera {#container-resource-limits}

Pole `docker.resources` ma zastosowanie zarówno do kontenerów usług, jak i aplikacji Docker poprzez ten sam alokator:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Rozmiary pamięci wykorzystują jednostki binarne Dockera. Dodatni limit lub rezerwacja RAM musi wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać niezerowego twardego limitu. Rezerwacja jest wartością docelową typu soft, a nie twardym ograniczeniem. Zerowa wartość pamięci lub CPU usuwa dany limit; nie konfiguruje przestrzeni wymiany (swap). Wartości CPU muszą być skończone, nieujemne i dokładnie reprezentowalne w jednostkach nano CPU. Zerowy rozmiar pamięci współdzielonej wybiera wartość domyślną Dockera. Najwyższego poziomu `docker.shmSize`, jeśli występuje, nadpisuje `docker.resources.shmSize`.

Walidacja uruchamiana jest przed utworzeniem sieci, wolumenów czy kontenerów. Po utworzeniu Omnitron sprawdza rzeczywisty obiekt `HostConfig` Dockera, w tym nadpisania limitów CPU (`cpu-quota`); sama etykieta pożądanej specyfikacji nie jest dowodem na to, że limity są egzekwowane. Ta sama obserwacja bierze udział w uzgadnianiu infrastruktury i przejmowaniu w ramach przekazania (handoff).

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów bez przekazywania ich do Dockera. Uzgadnianie zgłasza teraz takie kontenery jako wymagające odtworzenia, wliczając w to usługi stanowe. Przed oknem serwisowym sprawdź plan, nazwane wolumeny, przypięcia obrazów oraz rzeczywiste limity. Przekazanie backendu musi odrzucić niezgodną infrastrukturę zamiast po cichu ją akceptować; gdy wymagane jest odtworzenie, należy oczekiwać nowych identyfikatorów kontenerów zastępczych. Istniejące nazwane wolumeny są ponownie wykorzystywane, ale wymiana kontenera przerywa działanie usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane wolumeny są tworzone na żądanie i przetrwają restarty kontenera. Montowania typu bind odczytują ścieżki hosta bezpośrednio w niezmienionej postaci.

## Dostawca bare-metal {#bare-metal-provider}

W przypadku stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera) zadeklaruj wskazówki aprowizacji bare-metal. Informują one Omnitron, jak zainstalować / zlokalizować / zweryfikować usługę na hoście docelowym:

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

W przypadku zewnętrznego hosta, którym nie zarządzasz, preferuj nadpisanie `serviceOverride` na poziomie stosu z `external: { host, ports }` (zobacz poniżej) — wyłącza to aprowizację i jedynie podłącza połączenie.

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

Nie ma tu warstwy wykrywania usług (brak dostawcy `consul` / `k8s`) — konfiguracja bare-metal opisuje instalację oraz układ na dysku. Aktywne zewnętrzne punkty końcowe są podłączane przez `serviceOverrides.external`.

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

Opcjonalne repozytorium HTTPS wybiera kanał binarny `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle z kluczem o ograniczonym zakresie `Signed-By`. Bez repozytorium kandydata wybiera polityka APT hosta. Zależność systemd taka jak `Requires=tor@default.service` ustala kolejność usług i nie niesie ze sobą żadnych ograniczeń dotyczących wersji pakietu.

Polecenie `omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje zainstalowane oraz kandydujące wersje, blokady pakietów (holds) i niezgodności źródeł. Administratorzy mogą przeglądać te same dane w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Aprowizacja stosu odświeża listy pakietów w nieuprzywilejowanym, prywatnym katalogu stanu APT o uprawnieniach `0700` przed rozwiązaniem wersji. Podgląd zawiera listę wszelkich nowych zależności przechodnich. Aprowizacja ponownie sprawdza wybór i odrzuca usunięcia, obniżenia wersji (downgrade), zmiany innych zainstalowanych pakietów lub zmieniony zestaw zależności. Skrypty opiekunów pakietów mogą restartować usługi, więc aktualizację na działającym środowisku zweryfikuj w oknie serwisowym. Kontrole pakietów uruchamiają się podczas inspekcji i aprowizacji. Jeśli potrzebujesz aktualizacji między wdrożeniami, skonfiguruj na hoście zaplanowaną konserwację poprawek.

W przypadku usług bare-metal dostarczanych jako zweryfikowane archiwa zamiast pakietów dystrybucyjnych zadeklaruj `binaryRelease` (`name`, `version`, `executables` oraz przypisane do architektur `archives[arch]` z polami `url`, `sha256` i opcjonalnym `directory`). Aprowizacja weryfikuje sumę kontrolną archiwum i rozpakowuje pliki wykonywalne do `/opt/omnitron/binaries/<name>/<version>`, korzystając z weryfikatora Python 3.9+ na hoście.

Preset Docker `tor` ma oddzielny cykl życia pakietów. Jego punkt wejściowy oparty na Alpine 3.24 rozwiązuje pakiet Tor ze stabilnej gałęzi podczas uruchamiania, także wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje bieżące binaria do czasu restartu. Inspekcję systemowego proxy oraz bramy onion przeprowadzaj niezależnie.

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
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

Polecenia `omnitron infra status` / `omnitron infra ps` wypisują te informacje.

Stan `health` jest bieżącą sondą Dockera tylko wtedy, gdy kontener ma status `running`. Kontener zatrzymany, wstrzymany lub restartujący zgłasza swój status cyklu życia oraz `health: none`; zapisana sonda Dockera z poprzedniego uruchomienia nie jest ponownie wykorzystywana jako bieżący werdykt. Pola `startedAt` oraz `healthCheck` (`{ completedAt, exitCode }`) są wypełniane w `IStackInfraStatus['services'][name]` tylko wtedy, gdy kontener jest w stanie `running`, `exitCode` jest bezpieczną liczbą całkowitą, a porównanie z nanosekundową precyzją potwierdza, że `completedAt >= startedAt` — sondy z wcześniejszej inkarnacji kontenera są odrzucane nawet w obrębie tej samej milisekundy. `healthCheck` stanowi metadane diagnostyczne ostatniej ukończonej natywnej sondy (oddzielne od zagregowanego `health`, mogące powtarzać się pomiędzy odpytaniami, dopóki nie zakończy się nowsza sonda). Weryfikacja dopuszczenia zachowania stanu (preservation admission) oraz `doctor` (`infra.health-probe`) wymagają świeżych natywnych sond: zagregowany ciąg `healthy` Dockera nie wystarcza już, jeśli najnowsza ukończona sonda dla bieżącej pary `(containerId, startedAt)` jest nieobecna, nieaktualna (domyślnie starsza niż 60 sekund lub `interval + timeout`) albo zakończona niepowodzeniem (`exitCode !== 0` lub `failingStreak > 0`); wstępna weryfikacja (preflight) zachowania stanu zgłasza `probe-pending`, gdy nieaktualna lub nieudana sonda dotyczy skądinąd zdrowej, niezmienionej generacji kontenera (pozwalając akceptacji po uruchomieniu poczekać w ramach jej limitu czasu obserwacji) i blokuje operację komunikatem `probe-unverified`, gdy nie można ustalić dowodu z sondy. Błędy wyjścia, zabicia OOM oraz ich przyczyny pozostają dostępne w polu `error`. Ten sam odczyt zasila CLI, Console (**Not ready**) oraz topologię.

Po restarcie lokalnego demona Docker zachowane kontenery z polityką `always`/`unless-stopped`, które zakończyły działanie z kodem `255`, są automatycznie odzyskiwane, gdy powiązany kontener zrestartował się w ciągu dwóch minut, a przeładowana brama checkoutu weryfikuje swoje zamontowane drzewa i bajty Lua względem workerów zastępczych (użyj `omnitron stack revalidate --checkout-restart` lub `xec update revalidate`, aby obsłużyć starsze backendy).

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

Po ponownym odczytaniu konfiguracji projektu uruchomienie zatrzymanego lub uszkodzonego
stosu ponownie rozwiązuje bieżącą deklarację infrastruktury. Lokalny menedżer oraz
węzeł odbierający stosują ten plan tą samą ścieżką udostępniania. Istniejący obserwator
jest używany ponownie; jego pierwsza deklaracja nie stanowi trwałej pamięci podręcznej.
Uruchomienie już działającego stosu pozostaje idempotentne i nie wdraża zmian konfiguracji.

Zmieniony obraz, środowisko, punkt montowania, polecenie lub natywna kontrola kondycji
przechodzą przez standardowe uzgadnianie specyfikacji. Odtwarzane są wyłącznie kontenery
objęte zmianą; niezmienione usługi zachowują swoje natywne tożsamości. Wolumeny nazwane
pozostają na swoim miejscu. Zmiana konfiguracji bazy danych lub zasobnika (bucket)
unieważnia jego poprzedni wynik gotowości, nawet jeśli specyfikacja kontenera nie uległa
zmianie, a wymagana konfiguracja musi zakończyć się powodzeniem ponownie. Zastąpienie
kontenera może spowodować przerwę w działaniu danej usługi: zaplanuj tę przerwę i
zweryfikuj zgodność danych oraz schematu przed zastosowaniem zmienionej deklaracji.

Pełna konfiguracja kandydująca jest rozwiązywana przed zastąpieniem poprzedniej definicji.
Wcześniejsze przeglądy kondycji, natywne uzgadnianie i czyszczenie punktów końcowych są
najpierw doprowadzane do końca. Współbieżne udostępnianie, zatrzymywanie, odświeżanie
własności lub przekazanie backendu nie mogą po cichu potwierdzić kolidującej operacji
dla tego samego stosu. Nieudana ponowna próba zachowuje obserwatora oraz zaakceptowany
stan docelowy na potrzeby diagnostyki i kolejnej próby. Nieprawidłowe rozwiązanie
pozostawia poprzednią definicję nienaruszoną.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa ono jednak tego kontenera
ani jego danych. Jawne usunięcie nadal wymaga zwykłej, poddanej przeglądowi ścieżki
zatrzymania dla zasobów należących do stosu. Odświeżanie własności wyłącznie na
potrzeby monitorowania również pozostaje oddzielne: nie może zmienić specyfikacji
zachowanego kontenera.

Po zbudowaniu uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
z katalogu `apps/omnitron`, aby przetestować natywną rekonfigurację, idempotentne ponawianie
oraz poddane przeglądowi zatrzymanie/uruchomienie z zachowanym znacznikiem wolumenu
(volume sentinel). Środowisko testowe wykorzystuje dwa odizolowane kontenery z lokalnie
zapisanego obrazu `alpine:3.24`, nie publikuje żadnych portów i po weryfikacji usuwa
wyłącznie własne kontenery oraz tymczasowy wolumen.

### Zatrzymany kontener wraca {#a-container-you-stopped-comes-back}

To zachowanie operatorzy napotykają jako pierwsze i łatwo pomylić je z czymś
innym. **Zadeklarowana usługa, która nie działa, jest uruchamiana ponownie w ciągu
jednego cyklu** — nawet w ciągu 30 sekund po jej zatrzymaniu polecenie `docker stop`
wygląda na cofnięte. Demon zapisuje w dzienniku komunikat `Service not running — auto-restarting`.

Warto o tym wiedzieć przed próbą odtworzenia awarii infrastruktury:
`docker stop sample-dev-redis` działa tylko do następnego cyklu uzgadniania,
zamiast utrzymywać usługę zatrzymaną. Własny licznik `RestartCount` kontenera
pozostaje na poziomie `0` — nie zrobił tego Docker — podczas gdy `StartedAt` ulega
zmianie, po czym można odróżnić to od polityki restartu Dockera. Aby utrzymać usługę
wyłączoną, zatrzymaj ją za pomocą `omnitron infra down` (co jest zadeklarowaną intencją,
a nie odchyleniem korygowanym przez proces uzgadniający) albo uruchom jednorazowy
kontener, którym demon nie zarządza.

### Kiedy przestaje próbować {#when-it-stops-trying}

Nieudany restart przechodzi w wykładnicze wycofywanie (exponential backoff): 30 sekund,
podwajane aż do górnego limitu 15 minut. Naprawa działającego kontenera w stanie
**unhealthy** korzysta z tego samego opóźnienia i zlicza każdą próbę odtworzenia,
w tym udane utworzenie, którego nowy kontener nie osiągnął stanu zdrowego. Stan
`starting`, nieznany stan kondycji oraz samo udane wywołanie utworzenia nie oznaczają
odzyskania sprawności. Działający kontener zaobserwowany jako `healthy` (lub
niedeklarujący natywnej sondy), bez nieudanej wymaganej konfiguracji, zeruje opóźnienie.
Czas wycofywania pozostaje widoczny w dzienniku diagnostycznym demona.

Naprawa kontenera w stanie niezdrowym wymaga spełnienia wszystkich poniższych warunków:

- Różnych zakończonych, nieudanych sond Dockera dla tego samego pełnego identyfikatora
  kontenera i `StartedAt`; ponowne odczytanie jednego wyniku z pamięci podręcznej nie
  liczy się jako kolejna awaria.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tego niezdrowego wcielenia
  kontenera, z nową awarią w tym terminie lub po nim.
- Ostatniej sondy nie starszej niż 60 sekund, niedatowanej w przyszłości ani przed
  bieżącym uruchomieniem kontenera. Brakujące lub nieprawidłowe dane natywne
  pozostawiają kontener na miejscu i rejestrują powód oczekiwania na naprawę.
- Wygaśnięcia opóźnienia ponownej próby oraz świeżej natywnej inspekcji bezpośrednio
  przed usunięciem. Odzyskany, zrestartowany lub zastąpiony kontener anuluje tę decyzję.

Własny stan `restarting` Dockera jest pozostawiany jego natywnej polityce restartu.
Automatyczne odzyskiwanie kondycji oraz standardowe udostępnianie korzystają z tej
samej blokady mutacji na poziomie kontenera i oba procesy kończą pracę przed przekazaniem
własności monitorowania. Usunąć można wyłącznie dokładny identyfikator natywny ze zgodnymi
etykietami alokacji Omnitron. Wyjście polecenia sondy jest wyłączone z `healthCheck`;
metadane zawierają tylko czas zakończenia oraz kod wyjścia, więc treść wyjścia polecenia
nie może wyciec przez to pole diagnostyczne.

Przekazanie backendu zachowuje natywne dowody awarii oraz opóźnienia ponownych prób.
Zaimportowanie starszej migawki uruchamia nowe okno potwierdzania: historyczna liczba
odpytań nie może dowodzić odrębnych awarii. Wycofanie do starszej wersji backendu
przywraca politykę odzyskiwania tej wersji; nie zachowuje nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływający okres karencji,
po zbudowaniu uruchom `node test/runtime/native-health-recovery.mjs dist` z katalogu
`apps/omnitron`. Test używa lokalnie zapisanego obrazu `alpine:3.24` w jednym jednorazowym
kontenerze z limitem 0.25 CPU, 32 MiB pamięci, bez sieci, portów i wolumenów. Obserwuje
rzeczywistą awarię i odzyskiwanie przez co najmniej 60 sekund, a następnie usuwa wyłącznie
własny kontener.

## Oczyszczanie widmowych punktów końcowych {#phantom-endpoint-janitor}

Aplikacje, które ulegną awarii lub zostaną usunięte, pozostawiają w magazynie
stanu nieaktualne wstrzyknięcia zmiennych środowiskowych. Mechanizm oczyszczania
widmowych punktów końcowych (phantom janitor) usuwa je:

- Punkty końcowe wskazywane wyłącznie przez usunięte aplikacje → oznaczane jako widmowe (phantom).
- Widmowe punkty końcowe starsze niż okno retencji są usuwane z magazynu stanu.
- Powiązane kontenery Dockera nie są usuwane, chyba że zostanie to jawnie zażądane
  (operator może chcieć zachować dane).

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

Łańcuch przed `:` to nazwa logiczna używana w szablonach; zapis `{ secret: 'X' }`
odwołuje się do klucza w zaszyfrowanym magazynie sekretów demona
(`omnitron secret set X ...`). Sekrety są rozwiązywane **w momencie wstrzykiwania** —
nigdy nie są zapisywane na dysku.

## Kontrole kondycji dla poszczególnych usług {#health-checks-per-service}

Kontrola kondycji to pojedyncza para z dyskryminatorem `{ type, target }`,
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
i węzłów RPC). Bramka infrastruktury korzysta z nich, aby zdecydować, kiedy zwolnić
blokadę startu dla aplikacji zależnych.

### Ograniczone sondy JSON-RPC i prywatne konta sond {#bounded-jsonrpc-probes}

Kontrole kondycji JSON-RPC zachowują swoje dotychczasowe polecenie `CMD-SHELL` oraz
`containerSpecHash`, chyba że włączysz `boundedProbe: true` (jawnie podane
`docker.healthCheck` zawsze ma pierwszeństwo). Przełączenie `boundedProbe` zmienia
niezmienną kontrolę kondycji Dockera i wymaga poddanego przeglądowi zastąpienia
kontenera w obu kierunkach (`--infrastructure preserve` odrzuca niezgodności specyfikacji):

- **Budżetowane limity czasu i bezpieczne flagi `curl`:** Wymaga zewnętrznego parametru
  Dockera `timeout >= 2ms` (domyślnie `'10s'`). Omnitron przeznacza na całkowity czas
  transferu 80% limitu czasu Dockera, a na limit czasu połączenia połowę tej wartości,
  maksymalnie do `2s` (min. `1ms`; np. `10s` → `2s` na połączenie, `8s` dla `--max-time`)
  oraz uruchamia `curl -q -sf --globoff --noproxy '*'` (wyłączając `.curlrc`, serwery
  proxy i rozwijanie wzorców URL). Bez `requireResult` zastępuje zewnętrzną powłokę
  wywołaniem `exec curl ... --output /dev/null`.
- **Ścisła walidacja JSON-RPC 2.0 (`requireResult: true`):** Wymaga `boundedProbe: true`,
  `curl` 8.4+ oraz `jq` wewnątrz kontenera. Ogranicza rozmiar odpowiedzi przez
  `--max-filesize 65536` (64 KiB) i weryfikuje kod wyjścia curl `0`, kod HTTP `200`
  oraz pojedynczy obiekt JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, brak pola
  `error`, `has("result")`, `.result != null` — wartości `false` i `0` są prawidłowe —
  oraz skończone liczby). Brak `jq` powoduje niepowodzenie sondy; treść odpowiedzi
  i błędy parsowania są odrzucane, aby wyjście sondy nie mogło wyciec.
- **Ścisły profil strumieniowy (`resultProfile: 'strict-v1'`):** Opcjonalne wzmocnienie
  zabezpieczeń wymagające `boundedProbe: true`, `requireResult: true`, zewnętrznego
  parametru Dockera `timeout >= 1s`, powłoki POSIX `/bin/sh`, `curl` 8.4+, `jq` 1.7+
  (`--stream`), narzędzia `timeout` z GNU coreutils (sygnalizacja grupy procesów bez
  `--foreground`) oraz procesu init w kontenerze zbierającego zakończone procesy potomne.
  `curl` otrzymuje 70% limitu czasu Dockera (`--max-filesize 65536`), niezależny nadzorca
  `LC_ALL=C timeout --signal=KILL` ustawiony na 80% kończy całą grupę procesów (łącznie
  z zablokowanym parserem `jq`), a `jq -ne --stream` odrzuca zduplikowane pola
  najwyższego poziomu koperty (w tym zapisy z sekwencjami ucieczki oraz rozłączne
  wartości obiektowe), głębokość zagnieżdżenia `> 64` i liczby nieskończone/NaN, zanim
  `jq` zdąży je zwinąć. Pominięcie `resultProfile` zachowuje dotychczasowe generowane
  polecenia co do bajta.
- **Poświadczenia sond udostępniane ze skarbca (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Udostępniaj lub rotuj poświadczenia poleceniem
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  które zapisuje plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` w katalogu
  `0700`). Zamontuj **katalog nadrzędny** w trybie tylko do odczytu (`readonly: true`,
  nigdy jako bezpośrednie powiązanie pliku, które blokuje stary i-węzeł podczas atomowych
  rotacji) w `docker.volumes`, a następnie ustaw `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` i pomiń osadzone `auth`.
  W odizolowanych grupach usług ustawienie nadpisania stosu
  `internalProbeAuth: 'basic' | 'digest'` automatycznie wymusza
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'` oraz
  dedykowany wolumen `probe-netrc` tylko do odczytu zamontowany w `/run/probe/health.netrc`
  (wypełniany z przypiętego lokalnego i-węzła `health.netrc` po utworzeniu kontenera bez
  zapisywania poświadczeń w skrótach ani potwierdzeniach; osadzone `jsonrpc.auth` jest
  zabronione). Demony uwierzytelniane za pomocą ciasteczek wymagają własnego `command`
  lub `docker.healthCheck`.

## Integracja z bramką API {#api-gateway-integration}

Gdy skonfigurowano `gateway` (gotowy profil lub konfigurację własną), Omnitron
materializuje konfigurację OpenResty na podstawie katalogu `configDir` oraz
automatycznie generowanych map serwerów nadrzędnych (upstream) (renderowanych przez
`gateway-render.ts` i `presets/gateway-openresty.ts`).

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
konfiguracja nginx pozostaje bez zmian — wygenerowana mapa serwerów nadrzędnych
zawsze wskazuje bieżącą lokalizację. Ustaw `GATEWAY_UPSTREAM_TRANSPORT=unix`
podczas kierowania ruchu do lokalnych gniazd uniksowych (Unix domain sockets); Omnitron
otwiera warunkowe reguły zapory sieciowej TCP na hoście tylko wtedy, gdy wymagają
tego serwery nadrzędne TCP.

## Publiczny ingress zarządzany przez hosta {#host-owned-public-ingress}

Na wielodostępnych produkcyjnych hostach Linux `OmnitronInfra` utrzymuje jeden publiczny kontener OpenResty niezależnie od stosów aplikacji i restartów demona. Ma on dedykowane etykiety `omnitron.host-ingress.*` i celowo pomija `omnitron.managed` oraz etykiety projektu i stosu, dzięki czemu usuwanie stosów i zwykłe `infra down` nigdy go nie obejmują. Stan oraz prywatne, niezmienne migawki certyfikatów znajdują się w `~/.omnitron/host-ingress` (należy je archiwizować z restrykcyjnymi uprawnieniami); publikacja używa `--pull never` względem obrazu przypiętego skrótem `@sha256:...`, linuksowej blokady `flock` oraz ograniczonych limitów kontenera (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID-y, `64 MiB` tmpfs).

Skonfiguruj hosta jednorazowo (ustawienia są niezmienne po konfiguracji; listener sterujący nasłuchuje wyłącznie na `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

Plik `host.json` określa `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` oraz `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` lub `{ "mode": "direct", "trustedCidrs": [] }`). Nieznane hosty HTTP oraz nieznane TLS SNI są odrzucane.

Aplikacje publikują trasy poprzez generacje compare-and-swap kluczowane pełną krotką właściciela `(project, stack, app)` (`expectedGeneration: null` wyłącznie przy pierwszej publikacji; upstreamy są ograniczone do literału `127.0.0.1` lub `::1`; `maxBodyBytes` domyślnie wynosi `16 MiB` w zakresie `1–128 MiB`):

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status tylko do odczytu: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kontrola dopuszczenia (admission check) tylko do odczytu (własność, zarezerwowane porty, schemat, zgodność certyfikatu SAN/klucza; raportuje `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Niezmienny staging + rzeczywiste `nginx -t` bez mutowania `current` (`nativeConfigValidated: true`, zwraca `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomowa publikacja dowiązania symbolicznego + potwierdzenie generacji przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie legacy `takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Usunięcie jednego właściciela `(project, stack, app)` przy zachowaniu pozostałych dzierżawców w stanie nienaruszonym |
| `omnitron --json infra ingress restore <manifest>` | Wycofanie jednego właściciela do `fromGeneration` chronione przez `expectedGeneration` + `expectedOwnerRevision` bez wpływu na innych dzierżawców |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Wycofanie początkowego przekazania originu legacy o sekwencji 1, zanim dołączy drugi dzierżawca |
| `omnitron --json infra ingress recover` | Dokończenie lub wycofanie przerwanego dziennika publikacji albo przejęcia po awarii |

Aby wprowadzić jednego dzierżawcę w tryb konserwacji podczas wdrożenia bez zakłócania pracy innych dzierżawców, zachowaj jego domeny, TLS oraz `reservedPorts` i zastąp jego lokalizacje przez `[{ "path": "/", "deny": 503 }]` (zwraca `503`, `Retry-After: 60`, `Cache-Control: no-store`). W przypadku początkowej migracji z originu w sieci hosta zarządzanego przez aplikację dostarcz deskryptor `takeover` (`containerId`, `containerName`, `expectedLabels` oraz przypiętą sondę `certificateSha256` liścia w formacie DER) przy pierwszym wywołaniu `validate`/`apply`; `stack start --infrastructure preserve --dry-run` śledzi zweryfikowanego poprzednika pod `retainedIngress`. Pełne `stack stop` może teraz dokończyć usuwanie pierwotnego projektu po wycofaniu jego tras, weryfikując późniejszą generację serwującą, aktywne proxy hosta oraz wycofaną tożsamość poprzednika, jednocześnie blokując automatyczne odtwarzanie podczas niekompletnego zatrzymania. Zobacz [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md).

## Katalogi główne pamięci i rezerwacje wsadowe {#storage-roots-and-batch-reservations}

Długotrwałe zadania powiększające lokalne wolumeny lub pamięć obiektową MinIO mogą koordynować pojemność poprzez rezerwacje SQLite należące do kontrolera zamiast konkurować o wolne miejsce na dysku. Zapisz lokalne dla instancji tożsamości systemu plików (`device` + `inode`) dla obrazów VM, pamięci bazowej i katalogów roboczych (scratch) za pomocą `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (wartości początkowe można zainicjować przez `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` i `OMNITRON_STORAGE_SCRATCH_ROOT`; są one utrwalane w `SavedDaemonConfig.storageRoots` i nigdy nie są udostępniane w ustawieniach demona RPC). Na zarządzanym demonie nadrzędnym ze skonfigurowanymi wirtualnymi katalogami głównymi pamięci te same katalogi aktywują również [ochronę rezerwy metryk kontrolera](./observability.md#metric-persistence-and-confirmation).

Trzy publiczne podścieżki udostępniają wspólne funkcje pomocnicze dopuszczenia, budżetu oraz podłączania zaufanych workerów:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`, `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`, `storageTopology`, `storageSuccessor`, `StorageJournalFullError` oraz typy `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`, `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`, `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — rezerwuje szczytowy przyrost na współdzielonych urządzeniach, limitach per punkt montowania oraz katalogach głównych VM/backing/scratch (uwzględniając `2x` przyrost dla `minio-data`), zgłasza każdą partię na podstawie świeżej obserwacji (`OmnitronInfra.observeStorage`, `storageStatus`, `guardStorageDecline`, `reserveStorage`, `submitStorage`, `settleStorage`) i utrzymuje nierozliczone bilety pomiędzy restartami kontrolera. Przekaż `observedSettlement: true` w `StorageBatch`, aby wymagać dokładnej głębokiej równości biletów (`isDeepStrictEqual`) przy `submitStorage`/`settleStorage`, pełnej ponownej weryfikacji **każdej** aktywnej blokady przed wysłaniem (zakończonej błędem, jeśli którakolwiek blokada zmieniła się w trakcie wykonywania świeżej obserwacji) oraz świeżej obserwacji po zapisie (`settleStorage({ ticket, outcome, snapshot })`) zgodnej z bieżącym właścicielem i topologią przed zwolnieniem pojemności (jeśli starszy kontroler pominie `observedSettlement: true` w zwróconej dzierżawie, `runStorageBatch` anuluje niezgłoszoną rezerwację i zwraca `{ state: 'reconcile', batch }` zamiast przechodzić do niezabezpieczonego zapisu). Wywołaj `readStorageHeadroom(authority, policy, observation)` (opcjonalnie przekazując czwarty argument `peak: StoragePeak`), aby obliczyć pasywny bazowy zapas przestrzeni zweryfikowany pod kątem właściciela (`StorageHeadroom`) lub łączny zapas dla planowanego szczytu (`StoragePeakHeadroom`, w tym `requiredBytes`, `deficitBytes` oraz `fitsPeak`) przy użyciu dokładnie tego samego modelu budżetu puli co przy dopuszczaniu, bez odświeżania inwentarza ani rezerwowania miejsca (`storageStatus({ ...scope, headroom: snapshotId })` wiąże `StorageStatus.headroom` z migawką zachowaną przez właściciela i bieżącym stanem bazowym blokad). Użyj `storageTopology(snapshot)` oraz `storageSuccessor(previous, successor)`, aby sprawdzać klucze topologii i weryfikować nowsze epoki wykonania przy przełączeniach instancji. Wersjonowane partie wysyłają 64-znakowe szesnastkowe `jobVersion` i `withdrawalDigest` w `reserveStorage` (wymagając `snapshot.readyDecline === true`, gdy ustawiono `withdrawalDigest`) oraz weryfikują `outstandingVersionDigest`, `withdrawalDigest` i `outstandingTopology` przez `storageStatus` zarówno po `reserveStorage`, jak i po `submitStorage` przed przejęciem/wykonaniem lub rozliczeniem; gdy ustawiono `withdrawalDigest`, odmowy pojemnościowe (`paused_capacity` wraz z `insufficient` / `expired`), brak `observedSettlement: true` w zwróconej dzierżawie lub wygaśnięcie biletu przed wysłaniem zatrzymują rezerwację i zwracają `{ state: 'reconcile', batch }`, dopóki `declineReady` nie zweryfikuje wycofania i nie podniesie rewizji. Przed przygotowaniem do restartu środowiska uruchomieniowego, blokadą wycofania lub przekazaniem backendu `OmnitronDaemon` wywołuje `StorageAdmission.assertDrained()` i odmawia przekazania, dopóki jakakolwiek blokada pamięci lub aktywna osłona spadku pozostaje nierozliczona. Po utracie odpowiedzi uzgodnij stan przez `OmnitronInfra.storageStatus` przed ponownym rozliczeniem lub zgłoszeniem.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — oblicza rezerwę na system plików (1/64 pojemności ograniczone do przedziału 1–8 GiB) oraz zapas na zapisy MinIO (minimum 1% plus 1 GiB dla części o nieznanym rozmiarze lub `2x` dla części o znanym rozmiarze) oraz udostępnia `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) emitowane przez `omnitron --json backend install`, gdy kontrole rezerwy odrzucą operację przed utworzeniem kopii. Widok **Containers → Check space** w Console oraz `omnitron doctor --volumes-only` odczytują te same marginesy.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`, `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — uruchamia **nowy**, dedykowany, jednoinstancyjny zainstalowany proces `BootstrapProcess` wewnątrz zaufanego procesu właściciela i podłącza jeden obiekt `StorageExecutor` typu single-claim do zainstalowanej instancji Titan bez dołączania do istniejącego workera ani wyszukiwania executorów z eksportów workera lub konfiguracji. Waliduje ścisły, 9-kluczowy obiekt opcji (`bootstrapPath` jako oryginalny aktywny punkt wejścia, `processName`, opcjonalne `definitionName`, gdy alias wydania różni się od `defineSystem().name`, dokładny konstruktor `root`, zweryfikowany na żywo `InstalledRuntimeContext` z `entry.mode === 'bootstrap'`, `executor` typu single-claim, nie-nullish `approval`, opcjonalne `recoveryId` oraz kontrolę żywotności/dzierżawy `current()` wywoływaną na każdej granicy uruchamiania). Odrzuca tryb standby, `requestOnly`, `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, pule wieloinstancyjne oraz brakujący hook `afterCreate`. Uruchamia `executor.prepareAttachment(app, root, approval, recoveryId)` przed `afterCreate(app, ModuleClass)`, zawsze wywołuje `cancel()` w bloku `finally` i oczekuje na `attached`, gdy `{ staged: true }`, utrzymuje executor otwarty wyłącznie po potwierdzeniu `attached === true` oraz gwarantuje idempotentne, pojedyncze zamknięcie podczas czyszczenia przy odmowie, błędzie lub `shutdown()`.

### Zaufane zadania pamięci masowej i ograniczony dziennik lokalny {#trusted-storage-jobs}

W przypadku zaufanych harmonogramów, które muszą przetrwać awarie workerów bez podwójnego wykonania ani przedwczesnego zwalniania zarezerwowanej pojemności, połącz `openStorageJournal` z `bindStorageJob` (zobacz [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)):

- **Przypięcie polityki (`StorageJobPolicy`) i wstępna weryfikacja pokrycia (`doctor --storage-job`)**:
  przypina `project`, `stack`, `job`, `expectedOwner`, maksymalnie `32` unikalne miejsca docelowe `(service, role)` (`role` spośród `'postgres-data' | 'postgres-wal' | 'minio-data'`, 64-znakowy heksadecymalny `containerId`, `startedAt`, bezwzględny `mount`, dodatni `maxBytes`) oraz opcjonalne `maxScratchBytes`. Każde przypięcie `'postgres-data'` wymaga pasującego przypięcia `'postgres-wal'` dla tej samej usługi `service` (i odwrotnie). Uruchom `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, będący własnością wywołującego, bez dowiązań ani praw zapisu dla grupy/świata; wzajemnie wykluczające się z `--compare-volumes`), aby zweryfikować pokrycie polityki względem jednego wywołania `OmnitronInfra.observeStorage()` bez rezerwowania miejsca ani wysyłania zapisów (`data.jobCoverage` z indeksowanymi od 1 numerami porządkowymi miejsc docelowych, `'scratch'`, `writeVerified: false` oraz wynik `infra.storage-job` w razie niepełnego pokrycia).
- **Niezmienniki środowiska uruchomieniowego i systemu plików (`openStorageJournal`)**:
  ładuje `node:sqlite` leniwie i wymaga **POSIX + `node:sqlite` z `enableDefensive` oraz `StatementSync.prototype.iterate`** (przetestowana baza: **Node.js 24.13.0**). Ścieżka dziennika musi być kanoniczną ścieżką wolną od dowiązań symbolicznych wewnątrz katalogu `0700` należącego do `process.getuid()`, z plikiem `0600` o pojedynczym dowiązaniu (zalecane `umask 077`) oraz stabilnym 32-bajtowym `integrityKey` przechowywanym poza SQLite (zerowanym przy `close()`). Przekaż `create: true` **raz** podczas prowizjonowania i pomijaj je przy zwykłych uruchomieniach. Wszystkie metadane i rekordy poszczególnych slotów są dopełniane do stałej szerokości i pieczętowane HMAC-SHA256, dzięki czemu końcowe aktualizacje nigdy nie powiększają bazy danych po osiągnięciu pojemności, a na dysku nie pojawiają się żadne otwarte identyfikatory biznesowe, właściciele, punkty montowania ani skróty.
- **Ograniczona pojemność (`StorageJournalFullError`)**: `maxEntries` domyślnie wynosi `1024` identyfikatory w całym okresie życia (łącznie z wpisami rozliczonymi i wycofanymi). `store.capacity()` zwraca `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — przy `maxEntries = 1024` wartość `maxDatabaseBytes` wynosi `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` wynosi `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), a `quotaBytes` wynosi `25.75 MiB`. Wyczerpanie budżetu identyfikatorów lub kwoty systemu plików rzuca `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Wykonanie, wycofanie i odzyskiwanie z barierowaniem (fencing)**: wywołuj `store.approve(approval)` wyłącznie dla wcześniej niewidzianej autoryzowanej operacji, utrwal zwrócony `StorageJobKey` i uruchom `jobs.run(key.id)`. `run(id)` używa `observedSettlement: true`, weryfikuje bieżącego właściciela, utrwaloną wersję zadania, dowód wycofania oraz topologię pamięci masowej przed wykonaniem i zwraca `{ state: 'reconcile', batch }` przy każdym niepewnym wyniku. Po restarcie otwórz dziennik ponownie bez `create: true`, zweryfikuj `store.matchesApproval(reconstructed, savedKey)` i wywołaj `jobs.reconcile(savedKey.id)` — `reconcile` nigdy nie rezerwuje, nie zgłasza ani nie wykonuje nowej pracy i nigdy nie wywołuje `approve()`.
  - **`StorageApproval.evidence` oraz podgląd zobowiązań i roszczeń tylko do odczytu**:
    dołącz opcjonalne `evidence: { proofSha256, review }` (oba jako 64-znakowe heksadecymalne SHA-256 małymi literami), aby powiązać zatwierdzenia ze schematem `'storage-job/2'` (`+192` zarezerwowane bajty slotu, wymagane dosłownie w `matchesApproval`; starsze zatwierdzenia pozostają w `'storage-job/1'`). Użyj `store.readObligation(id, authority)` (`authority`: `storageStatus` + `observeStorage`), aby zbadać nierozwiązane, udokumentowane `StorageObligation` (w tym wygasłe, lecz wciąż otwarte rezerwacje) bez wystawiania, przejmowania, zgłaszania ani rozliczania, oraz `store.readClaim(key, approval)` do uzyskania lokalnego zrzutu `{ deadlineMs, dispatched }` nawet po zamknięciu zgłoszenia przez właściciela (wygaśnięcie nigdy nie usuwa roszczenia, a żadna z tych wartości nie dowodzi zatwierdzenia przez aplikację).
  - **Ochrona przed odrzuceniem przed zatwierdzeniem (`OmnitronInfra.guardStorageDecline` i `TrustedJournal.declineUnapproved`):**
    przy odrzucaniu kandydata przed zatwierdzeniem `approve()` uzyskaj trwałe wykluczenie przestrzeni nazw za pomocą `guardStorageDecline` (`StorageDeclineGuard`, powiązane z `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`, `topology` oraz SHA-256 `guardBinding`), blokujące `reserve`, `submit`, `declineReady` i przekazanie właściciela do momentu zwolnienia z `result: 'declined-unapproved' | 'approval-won'` i `receiptDigest` (lub odzyskania w ramach `recovery: { successor, fenceDigest }`). W dzienniku lokalnym `store.unapprovedKey(input)`, `store.declineUnapproved(input)` (zapisujące końcowe `'storage-job/declined-unapproved/1'` w tym samym slocie dziennika, aby atomowo konkurować z `approve()`) oraz `store.readUnapprovedDecline(input)` rejestrują i potwierdzają odrzucenia przed zatwierdzeniem w przypadku utraconych odpowiedzi.
  - **`store.declineReady(options: StorageDeclineOptions)`**: atomowo przenosi nieodebrany wpis `'ready'` do stanu `'withdrawn'` (`StorageJobEntry['state']`), sprawdza `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`), wymaga, aby `measuredAt` obserwacji wycofania było ściśle większe niż `sampledAfterMs` (zegar właściciela), wiąże ewentualną wcześniejszą ochronę `approval-won` przez `release?: Readonly<StorageDeclineRelease>`, zgłasza `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` i zwraca `true` dopiero po potwierdzeniu, że kontroler zapisał `declined` przy `revision + 1` bez potwierdzenia aplikacji (`StorageJobJournal.withdrawalDigest?` dostarcza skrót dowodu). Brak potwierdzenia pozostawia zobowiązanie otwarte.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: awaryjne jednorazowe rozliczenie dla udowodnionego jako zatwierdzone, wygasłego, zgłoszonego i wersjonowanego zadania po nieoczekiwanej utracie właściciela w ramach ściśle nowszego nadania wykonania `successor` (wyższa epoka i identyczny skrót polityki źródłowej). Wymaga, aby `readFence(key)` zwróciło `StorageRecovery` (`outcome: 'committed'`, `successor`, 64-znakowy heksadecymalny `fenceDigest`), dwóch świeżych obserwacji po wygaśnięciu zgłoszenia pod `successor`, niezmienionej topologii pamięci masowej, oraz zapisuje w księdze trwałe minimum epoki `minimumEpoch`.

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

Podczas migracji stosu ze starszej infrastruktury należącej do hosta (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) działa przez lokalne gniazdo Unix jako jawny protokół powierniczy wykorzystujący dwustronne pieczętowanie Ed25519 + X25519 ECDH-ES/A256GCM:

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron retained-bindings identity` | Wypisuje tożsamość klucza publicznego powiernika do dwustronnego pieczętowania |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Zatwierdza zweryfikowane starsze zgłoszenie powiązania względem jego dokładnego skrótu deklaracji |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Pieczętuje lub stosuje zatwierdzoną kapsułę powiązania do nowego pliku wyjściowego |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Unieważnia wcześniej zatwierdzone zgłoszenie powiązania |

## Interfejs CLI {#cli-surface}

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron infra up` | Prowizjonuje całą infrastrukturę |
| `omnitron infra down` | Zatrzymuje i usuwa własne samodzielne kontenery według ich zaobserwowanych identyfikatorów Docker ID. Ich wolumeny zostają zachowane. Starsza flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentarz lokalnego hosta lub zaobserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzi logi kontenera |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub wykonuje pojedyncze zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Przegląda, wykonuje lub bada migracje dla zarejestrowanego stosu (w tym przygotowane lokalne migracje wydań z `--release --ledger`) albo uruchamia samodzielne skrypty migracji obszaru roboczego w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwarza własne samodzielne kontenery i ponownie wykorzystuje ich istniejące wolumeny. |

Gdy kilka stosów ma tę samą usługę na jednym hoście, wskaż jawnie stos będący właścicielem. CLI dopasowuje etykiety projektu i stosu oraz otwiera badany kontener po identyfikatorze. Brak wskazanej bazy danych aplikacji kończy polecenie błędem. W przypadku zdalnego stosu otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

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
| Reconciler ciągle odtwarza kontener | Obraz się zmienił, ale pamięć podręczna jest nieaktualna | `docker pull` lub `omnitron infra reset` |
| Widmowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Mechanizm czyszczenia widm (phantom janitor) obsługuje to automatycznie; uruchom ponownie po oknie retencji |
| Test kondycji przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa / niezgodność sieci Docker | Sprawdź, czy kontener znajduje się we właściwej sieci; sprawdź `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na stałe w kodzie aplikacji.** Cały sens podsystemu polega na jego wstrzykiwaniu. Odczytuj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` dla kluczowych usług.** Bez tego aplikacja uruchamia się przed gotowością bazy danych i ulega twardej awarii. Wartość domyślna to `true`; pozostaw ją.
- **Współdzielenie instancji `redis` między środowiskiem deweloperskim i staging bez przesunięć baz danych.** Przestrzenie kluczy kolidują ze sobą. Użyj `portOffsets` i `redisDbOffset`.
- **Używanie resetu kontenera do czyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Aby zmienić zawartość bazy danych, użyj jej własnej zweryfikowanej procedury konserwacyjnej.
- **Osadzanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj szablonu `${secret:X}`; demon odszyfrowuje je w momencie wstrzykiwania.
- **Omijanie mechanizmu rozwiązywania (resolver) przez ręczne pisanie Docker Compose.** Rozbieżności względem `omnitron.config.ts` powodują ciągłe przeładowania reconcilera.

## Gotowość przed prowizjonowaniem {#readiness-before-provisioning}

Użyj `omnitron stack diagnose <project> <stack>` lub **Stacks → Diagnose** przed uruchomieniem środowiska. Jest to obserwacja, a nie próbne wykonanie (dry-run) haków aplikacji. Rozwiązuje ona lokalny plan infrastruktury przy użyciu tego samego mechanizmu rozwiązywania co prowizjonowanie, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i zasobników (bucketów) przetrwają jawne nadpisania portów lub poświadczeń. Sprzeczne deklaracje dla tego samego kontenera odrzucają plan zamiast po cichu wybierać specyfikację pierwszej aplikacji. Nieprawidłowy preset usługi powoduje błąd rozwiązywania zamiast powrotu do innego starszego planu. Zobacz [Raporty gotowości w Console](./console.md#stacks), aby poznać zakres pokrycia, oraz [Kody wyjścia CLI](./cli.md#stack-management) na potrzeby automatyzacji.

## Zobacz także {#see-also}

- [Konfiguracja](./configuration.md) — gdzie znajduje się `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — gdzie ten element pasuje
