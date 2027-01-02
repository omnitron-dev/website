---
sidebar_position: 8
id: "pl/omnitron/infrastructure"
slug: "/pl/docs/omnitron/infrastructure"
title: "Infrastruktura"
description: "Deklaratywne udostępnianie kontenerów Postgres / Redis / S3 / niestandardowych."
locale: "pl"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# Infrastruktura {#infrastructure}

Omnitron traktuje infrastrukturę jako **deklaratywne zależności aplikacji**.
Aplikacja deklaruje, czego potrzebuje (bazy danych Postgres, instancji Redis,
niestandardowego demona blockchain, czegokolwiek). Stos będący właścicielem
udostępnia brakujące usługi, rozwiązuje parametry połączenia i wstrzykuje je
przy uruchamianiu aplikacji. Alokacja węzła lub stos zarządzany zewnętrznie
korzystają z jawnych ustawień połączenia bez udostępniania kolejnej kopii tych usług.

Skorzystaj z [obszaru roboczego topologii](./topology.md), aby sprawdzić
rozmieszczenie i powiązania. Naprawa międzywęzłowa, rozmieszczanie uwzględniające
zasoby oraz odzyskiwanie danych są zgodne z [projektem płaszczyzny sterowania](./resilient-control-plane.md);
samo uruchomienie kontenera nie zapewnia tych gwarancji.

Zweryfikowano względem `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — usługa orkiestratora
- `service-resolver.ts` — wybiera odpowiedniego dostawcę dla danego stosu
- `container-runtime.ts` — dostawca Docker
- `stack-infra-manager.ts` — cykl życia w ramach stosu
- `server-registry.ts` — rejestr połączeń bare-metal
- `config-normalizer.ts` — walidacja schematu
- `host-ingress.service.ts` — cykl życia współdzielonego ingressu hosta
- `host-ingress-config.ts` — konfiguracja bramy hosta
- `infrastructure-gate.ts` — bariera gotowości (blokuje uruchomienie aplikacji do czasu osiągnięcia sprawności zależności)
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

Warstwa ekosystemu mówi: „uruchamiamy Postgres na porcie 5432 z tymi bazami
danych”; warstwa aplikacji mówi: „potrzebuję dostępu do bazy danych `main`
z tymi zmiennymi środowiskowymi”. Resolver łączy obie te deklaracje.

## Własność infrastruktury {#infrastructure-ownership}

Wykrywanie zależności określa, czego potrzebuje aplikacja. Nie daje ono jednak
każdemu węzłowi uprawnień do udostępniania tej zależności ani uruchamiania jej
migracji. Właściwość `infrastructureOwnership` stosu deklaruje tę odpowiedzialność:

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

Kontroler pozostaje odpowiedzialny za infrastrukturę stosu źródłowego. Ponowne
uruchomienie jego alokacji węzła nie może ponownie interpretować wymagań aplikacji
jako nowych kontenerów `sample/deployed`, podstawiać domyślnych punktów końcowych
bazy danych/Redis ani ponownie uruchamiać migracji. Wygenerowana alokacja zachowuje
rozwiązaną konfigurację aplikacji oraz jej jawne powiązanie ze źródłem. Dotyczy to
etapów udostępniania i migracji w Omnitron; własne hooki startowe aplikacji nadal
podlegają konfiguracji samej aplikacji i muszą przestrzegać tej samej polityki własności.

Tryby niebędące właścicielami dotyczą wyłącznie lokalnych alokacji aplikacji, a nie
zdalnego ani klastrowego stosu kontrolera. Odrzucają one deklaracje infrastruktury
na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślne ustawienia
ekosystemu należące do innych stosów; połączenia aplikacji należy podać jawnie.
Stos będący właścicielem nadal może używać zewnętrznych nadpisań dla poszczególnych
usług, gdy tylko część zależności ma charakter zewnętrzny. Diagnostyka własności
odróżnia te przypadki od niedostępnego demona Docker. Zewnętrzna gotowość pozostaje
**nieznana**, dopóki osiągalność punktu końcowego, poświadczenia i schemat nie
zostaną zweryfikowane za pomocą odpowiednich testów; pominięcie udostępniania nie
stanowi dowodu na to, że baza danych jest gotowa.

Odświeżenie własności może zwolnić przestarzałe monitory działające wewnątrz
procesu, gdy stos przestaje być właścicielem. Nie zatrzymuje ono ani nie usuwa
kontenerów, nie modyfikuje wolumenów i nie uruchamia migracji. Starsza alokacja z
`managedOrigin`, ale bez jawnego trybu własności, kończy się bezpiecznym błędem
(fail closed) do czasu migracji. Starsza, niepowiązana wygenerowana konfiguracja
nie może zostać zidentyfikowana na podstawie samej nazwy; wymaga ona poddanego
audytowi powiązania ze źródłem oraz zgodnego środowiska uruchomieniowego. Nowy
generator nie naprawia wstecznie działających węzłów.

Zatrzymanie serwisowe z flagą `--keep-infrastructure` zachowuje również trwałą
politykę ochrony zasobów. Zatwierdzone uruchomienie z zachowaniem infrastruktury
ponownie sprawdza istniejące zasoby natywne bez udostępniania nowych ani ponownego
wykonywania konfiguracji i migracji. Zwykłe uruchomienia oraz autostart nie mogą
ominąć tej polityki. Postępuj zgodnie z [przeglądem uruchomienia z zachowaną infrastrukturą](./cli.md#restart-with-preserved-infrastructure)
podczas wznawiania zachowanego wydania; wybieraj osobno zweryfikowaną rekoncyliację
tylko wtedy, gdy takie zmiany są zamierzone.

## Gotowość obejmuje wymaganą konfigurację usług {#readiness-includes-required-service-setup}

Działający kontener, pomyślna natywna sonda kondycji oraz ukończona konfiguracja
usługi to trzy odrębne fakty. Omnitron przechowuje wszystkie trzy. Preset z
`postProvision` musi zakończyć się pomyślnie, zanim infrastruktura uzyska stan
gotowości. Utworzenie bazy danych PostgreSQL wraz z wymaganymi rozszerzeniami oraz
utworzenie zasobnika MinIO z wyłączonym dostępem anonimowym należą do wymaganej
konfiguracji. Częściowy sukces nie pozwala stosowi zgłosić gotowości; diagnostyka
wskazuje deklarację, która zawiodła.

Użyj `omnitron infra status --stack <project>/<stack>` lub `omnitron stack status <project> <stack>`,
aby sprawdzić stan konfiguracji i jego przyczynę. Console pokazuje te same
informacje w sekcji Containers oraz w infrastrukturze stosu. Kolumna kondycji
Docker nadal prezentuje wynik natywnej sondy; może wyświetlać `healthy` obok
nieudanej konfiguracji. `pending` oznacza, że konfiguracja jeszcze się nie
zakończyła, `ready` potwierdza ukończenie dla obserwowanej generacji kontenera,
a `failed` zawiera przyczynę błędu. Brak obserwacji konfiguracji oznacza stan
**niezweryfikowany**; starszy demon lub zestawienie wyłącznie natywne nie mogą
potwierdzić powodzenia konfiguracji. Gdy lokalny demon jest niedostępny,
nieograniczone zakresem polecenie `infra status` oznacza dane jako wyłącznie natywne.

Bez flagi `--stack` inwentarz obejmuje tę maszynę. Z flagą `--stack example/dev`
kontroler rozwiązuje publiczny projekt i stos, a następnie wybiera lokalne
kontenery na podstawie zarejestrowanych etykiet własności. W przypadku stosu
zdalnego lub klastrowego odpowiedź pochodzi z jego węzłów. Węzeł zgłaszający zero
usług jest identyfikowany oddzielnie od węzła, który nie zaraportował swojego
inwentarza. Niepełne pokrycie węzłów zwraca niezerowy kod wyjścia i zachowuje
wiersze z węzłów, które odpowiedziały. Jeśli kontroler nie może rozwiązać
żądanego stosu, polecenie zgłasza błąd.

Nieudana konfiguracja jest ponawiana z ograniczonym wycofywaniem (bounded backoff),
dopóki pozwala na to natywna kondycja. Nie powoduje to ponownego uruchomienia
sprawnego w pozostałym zakresie kontenera. Nowa tożsamość kontenera, czas restartu
lub zmienione deklaracje konfiguracji unieważniają poprzednie potwierdzenie.
Przekazanie backendu zachowuje obserwacje; natywne odpytywanie nie może wymazać
nieudanej konfiguracji. Starszy backend nie wymusza tej nowej diagnostyki
konfiguracji po wycofaniu wersji (rollback).

Niestandardowe hooki presetów muszą być idempotentne i rzucać wyjątek w
przypadku niepowodzenia dowolnego wymaganego kroku. Rozszerzenia PostgreSQL muszą
znajdować się w wybranym obrazie. Ponowienia konfiguracji MinIO przywracają
`anonymous=none` nawet dla zasobnika utworzonego przez starszą konfigurację.
Błędy konfiguracji korzystają z diagnostyki Titan i redagują znane poświadczenia
usług przed obcięciem tekstu. Wynik gotowości infrastruktury nie potwierdza
migracji schematów aplikacji, usług zewnętrznych ani kompleksowej sprawności
aplikacji; do tego służą osobne testy.

Natywny test regresyjny `node test/runtime/preset-readiness.mjs dist` (uruchamiany
z `apps/omnitron` po zbudowaniu) wymaga zapisanych w pamięci podręcznej obrazów
presetów PostgreSQL i MinIO. Tworzy wyłącznie prywatne kontenery bez sieci i bez
publikowanych portów, z ograniczonym CPU/pamięcią oraz danymi przechowywanymi w
pamięci, a następnie usuwa dokładnie te kontenery.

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

- **Skrócona forma presetu** — `{ preset: 'postgres', config?: {...} }`. Rejestr
  presetów rozwija ją do pełnego obiektu `IServiceRequirement`.
- **Pełne wymaganie** — bezpośredni obiekt `IServiceRequirement` dla usług
  niestandardowych.

### Wbudowane presety {#built-in-presets}

| Preset | Typ | Domyślne porty | Uwagi |
| ------ | --- | -------------- | ----- |
| `postgres` | baza danych | `5432` | Konfigurowalne rozszerzenia, bazy danych, wersja |
| `redis` | pamięć podręczna | `6379` | Konfigurowalna polityka maxmemory |
| `minio` | magazyn | `9000` (API), `9001` (konsola) | Zasobniki, limit (quota), publiczny/prywatny |
| `openresty` | brama | `8080` | Montuje `configDir`, przeładowywany na gorąco Lua |
| `tor` | demon | konfigurowalne | Obsługa usług ukrytych (hidden service) |

Presety są wersjonowane: podbicie wersji omnitron może zmienić wartości
domyślne presetów, ale każdy projekt przypina własną konfigurację ekosystemu.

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

Nadal działa w celu zachowania kompatybilności wstecznej, jednak ujednolicona
mapa `services: { ... }` jest kanoniczną formą na przyszłość.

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

Resolver scala tę konfigurację z deklaracją na poziomie ekosystemu i generuje
wstrzykiwanie zmiennych środowiskowych dla poszczególnych aplikacji.

### Skróty logiczne {#shorthand-booleans}

| Deklaracja | Efekt |
| ---------- | ----- |
| `"database": true` | Automatycznie tworzy jedną bazę danych dla tej aplikacji we współdzielonym Postgres; wstrzykuje `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Wskazówka dialektu (architektura presetów obsługuje alternatywy; obecnie wbudowany jest wyłącznie `postgres`) |
| `"redis": true` | Automatycznie przydziela indeks bazy Redis we współdzielonym kontenerze Redis; wstrzykuje `REDIS_URL` |
| `"s3": true` | Domyślny zasobnik we współdzielonym MinIO (zbudowanym z dostarczonego pliku Dockerfile dla MinIO, chyba że przypięto wersję przez `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Nazwany zasobnik z limitem (quota) |

Pola `database.dedicated` oraz `redis.dedicated` istnieją w interfejsie TypeScript z myślą o przyszłej kompatybilności, ale **nie są odczytywane** przez resolver — każda aplikacja w stosie współdzieli jeden kontener PostgreSQL (osobne bazy danych) i jeden kontener Redis (osobne indeksy baz danych). Jeśli aplikacja wymaga odizolowanego serwera, użyj osobnego stosu lub jawnego hosta `serviceOverrides.external`.

### Niestandardowa infrastruktura {#custom-infrastructure}

W przypadku aplikacji wymagających infrastruktury wykraczającej poza presety
zadeklaruj pełny obiekt `IServiceRequirement` w sekcji `infrastructure: { <name>: {...} }`.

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

### Szablony zmiennych środowiskowych {#env-variable-templating}

Wartości `env` obsługują trzy symbole zastępcze szablonów:

| Szablon | Rozwiązuje się do |
| ------- | ----------------- |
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

Aplikacja otrzymuje przy uruchomieniu dosłowną wartość `SEARCH_URL=http://localhost:9200`
oraz `SEARCH_API_KEY=<decrypted value>`.

### Tryby sieciowe {#network-modes}

`networkMode` pozwala jednej deklaracji udostępniać zasoby w różny sposób w zależności
od środowiska:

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

Ustaw `networkMode` na poziomie stosu lub poprzez zmienną środowiskową; resolver
wybierze pasujący wariant. Gdy nadpisanie stosu przełącza `networkMode` dla usługi,
która deklaruje już domyślny `networkMode`, wymagany jest zadeklarowany wariant dla
aktywnego provisionera (`docker` lub `bareMetal`), a każde pole polecenia lub szablonu
obecne w bloku bazowym (`command`/`entrypoint` dla Docker; `unitTemplate`/`configTemplate`/`installCommand`
dla bare-metal) musi zostać jawnie dostarczone przez wariant lub nadpisanie, zamiast
po cichu dziedziczyć polecenie z pierwotnej sieci.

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

**Bramka infrastruktury** (`infrastructure-gate.ts`) blokuje uruchomienie
aplikacji do momentu, aż każda usługa z `critical: true` osiągnie stan sprawności.
Usługi niekrytyczne działają na zasadzie best-effort.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — wyłącza provisioning i wskazuje na istniejący serwer.
- `docker: { ... }` — nadpisuje konfigurację Dockera.
- `bareMetal: { ... }` — nadpisuje konfigurację bare-metal.
- `startupTimeout?: number` — nadpisuje limit czasu gotowości przy uruchomieniu (ms).
- `critical?: true` — podnosi usługę opcjonalną do rangi wymaganej dla tego stosu; nadpisanie w zakresie aplikacji (`app/service`) nie może złagodzić współdzielonego `critical: true`.
- `internalProbeAuth?: 'basic' | 'digest'` — wymusza [ograniczone sondy kondycji JSON-RPC](#bounded-jsonrpc-probes) z dedykowanym wolumenem `probe-netrc` w trybie tylko do odczytu zamontowanym w `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, bez osadzonego `jsonrpc.auth`). Nadpisania w zakresie aplikacji nie mogą zmieniać współdzielonego `internalProbeAuth`.
- `disabled: true` — całkowicie pomija tę usługę dla danego stosu.

Nadpisania mogą mieć również zakres ograniczony do aplikacji przy użyciu kluczy `<appName>/<serviceName>`:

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
3. Uruchamia kontener z zadeklarowanymi portami, wolumenami i zmiennymi środowiskowymi.
4. Odpytuje healthcheck Dockera aż do uzyskania stanu gotowości (lub upłynięcia `startupTimeout`).
5. Raportuje `ContainerState` do resolvera.

Cykl życia kontenera podlega uzgadnianiu — dostawca okresowo weryfikuje, czy zadeklarowane usługi odpowiadają działającym kontenerom. Kontenery odbiegające od konfiguracji są restartowane, a osierocone — usuwane.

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

Zwróć uwagę, że `volumes` jest **mapą** (`name → path | spec`), a nie tablicą, a zmienne środowiskowe kontenera znajdują się w polu `environment` (nie `env`). Nie ma tu pól `privileged` ani `capabilities`.

#### Izolowane wewnętrzne grupy usług {#isolated-internal-service-groups}

Ustawienie `docker.network: { name: '<group>', internal: true }` dołącza usługę do izolowanego mostka Dockera o zasięgu stosu o nazwie `omni-internal-<sha256([project, stack, group])>` z etykietami własności (`omnitron.network-group`, `omnitron.network-id`). Zwykłe sieci oraz skrócone identyfikatory sieci Dockera nie mogą zostać dołączone do grupy wewnętrznej. Usługi wewnętrzne wymuszają ścisłe zabezpieczenia (hardening):

- **Brak nienadzorowanych restartów i eskalacji uprawnień:** `restart` domyślnie przyjmuje i wymaga wartości `'no'` (a zachowany nienadzorowany restart przy kodzie wyjścia 255 jest wyłączony), `critical` nie może mieć wartości `false`, zabronione są `extraHosts`, montowania `docker.sock`, przestrzenie nazw hosta oraz eskalacja uprawnień, a publikowane gniazda nasłuchujące działają wyłącznie na pętli zwrotnej (`127.0.0.1`).
- **Jawna publikacja portów (`publishPorts`):** ogranicza gniazda nasłuchujące pętli zwrotnej do niepustej listy unikalnych nazwanych portów. Szablony zmiennych środowiskowych aplikacji `${port:<name>}` mogą odwoływać się wyłącznie do opublikowanych portów, sprawdzenia kondycji kontenera nadal korzystają z wewnętrznych portów kontenera, a nadpisania w zakresie aplikacji nie mogą usuwać ani rozszerzać współdzielonej listy `publishPorts`.
- **Przypinanie prywatnych wolumenów w trybie rootless:** nowe nazwane wolumeny są alokowane wyłącznie na lokalnym silniku Docker w trybie rootless (`name=rootless`) z pustych katalogów `_data`, zapisują `omnitron.volume-owner`, świeże UUIDv4 `omnitron.volume-creation` oraz pokwitowanie SHA-256 `omnitron.internal-volumes` przenoszone wyłącznie między zweryfikowanymi odtworzeniami poprzednika.
- **Obserwacja workerów:** kontroler propaguje `managedServiceGroups` do alokacji węzłów, przypina tożsamości kontenerów, procesów i punktów końcowych przed uruchomieniem, wymusza `critical: true` dla nadzorowanych procesów w tej aplikacji oraz udostępnia `RUNTIME_CONTEXT.observeInternalGroup(group)` (zwracające `workersReady: true` tylko wtedy, gdy wszystkie workery i ich wydanie startowe zostaną potwierdzone jako działające). Zobacz [Orkiestrator — obserwacja usług wewnętrznych](./orchestrator.md#internal-service-group-observation).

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

Rozmiary pamięci wykorzystują jednostki binarne Dockera. Dodatni limit lub rezerwacja pamięci RAM muszą wynosić co najmniej 6 MiB; rezerwacja nie może przekraczać niezerowego twardego limitu. Rezerwacja stanowi miękki cel, a nie twarde ograniczenie. Zero dla pamięci lub CPU usuwa dany limit; nie konfiguruje przestrzeni wymiany (swap). Wartości CPU muszą być skończone, nieujemne i dokładnie reprezentowalne w jednostkach nano CPU. Zerowy rozmiar pamięci współdzielonej wybiera wartość domyślną Dockera. Pole najwyższego poziomu `docker.shmSize`, jeśli jest obecne, nadpisuje `docker.resources.shmSize`.

Walidacja uruchamia się przed utworzeniem sieci, wolumenów lub kontenerów. Po utworzeniu Omnitron sprawdza rzeczywisty obiekt `HostConfig` Dockera, w tym nadpisania limitu CPU; sama etykieta z pożądaną specyfikacją nie jest dowodem na to, że limity są egzekwowane. Ta sama obserwacja uczestniczy w uzgadnianiu infrastruktury oraz przejmowaniu podczas przekazania (handoff).

**Istniejące wdrożenia:** wcześniejsze wersje mogły zachowywać deklaracje zasobów bez przekazywania ich do Dockera. Uzgadnianie zgłasza teraz takie kontenery jako wymagające odtworzenia, w tym również w przypadku usług stanowych. Przed oknem serwisowym sprawdź plan, nazwane wolumeny, przypięcia obrazów oraz rzeczywiste limity. Przekazanie backendu musi odrzucić niezgodną infrastrukturę zamiast po cichu ją akceptować; gdy wymagane jest odtworzenie, należy oczekiwać nowych identyfikatorów kontenerów. Istniejące nazwane wolumeny są ponownie wykorzystywane, ale zastąpienie kontenera przerywa działanie usługi.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Nazwane wolumeny są tworzone na żądanie i przetrwają restarty kontenerów. Montowania powiązane (bind mounts) odczytują ścieżki hosta bezpośrednio (dosłownie).

## Dostawca bare-metal {#bare-metal-provider}

Dla stosów `prod` (lub wszędzie tam, gdzie nie chcesz używać Dockera) zadeklaruj wskazówki dotyczące provisioningu bare-metal. Informują one platformę Omnitron, jak zainstalować, zlokalizować i zweryfikować usługę na hoście docelowym:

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

Nie ma tu warstwy wykrywania usług (brak dostawcy `consul` / `k8s`) — konfiguracja bare-metal opisuje instalację oraz układ na dysku. Aktywne zewnętrzne punkty końcowe są podłączane przez `serviceOverrides.external`.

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

Opcjonalne repozytorium HTTPS wybiera swój kanał binarny `<VERSION_CODENAME>/main`. Skonfiguruj je na węźle z przypisanym do niego kluczem `Signed-By`. Bez zdefiniowanego repozytorium kandydata wybiera polityka APT hosta. Zależność systemd, taka jak `Requires=tor@default.service`, określa kolejność uruchamiania usług i nie nakłada żadnych ograniczeń na wersję pakietu.

`omnitron infra inspect <project>/<stack>` odczytuje lokalne indeksy i raportuje wersje zainstalowane oraz kandydujące, blokady pakietów (holds) i niezgodności źródeł. Administratorzy mogą przeglądać te same dane w Console w sekcji **Stacks → Diagnose → Inspect hosts**. Provisioning stosu odświeża listy pakietów w nieuprzywilejowanym, prywatnym katalogu stanu APT o uprawnieniach `0700` przed rozwiązaniem wersji. Podgląd zawiera listę wszelkich nowych zależności przechodnich. Provisioning ponownie sprawdza wybór i odrzuca usunięcia, obniżenia wersji (downgrades), zmiany w innych zainstalowanych pakietach oraz zmodyfikowany zestaw zależności. Skrypty opiekunów pakietów mogą restartować usługi, dlatego aktualizacje na żywo należy weryfikować w oknie serwisowym. Sprawdzanie pakietów odbywa się podczas inspekcji i provisioningu. Jeśli potrzebujesz aktualizacji między wdrożeniami, skonfiguruj na hoście zaplanowaną konserwację poprawek.

W przypadku usług bare-metal dostarczanych jako zweryfikowane archiwa zamiast pakietów dystrybucyjnych zadeklaruj `binaryRelease` (`name`, `version`, `executables` oraz dla poszczególnych architektur `archives[arch]` z polami `url`, `sha256` i opcjonalnym `directory`). Provisioning weryfikuje skrót archiwum i rozpakowuje pliki wykonywalne do `/opt/omnitron/binaries/<name>/<version>` za pomocą weryfikatora w Pythonie 3.9+ na hoście.

Preset Dockera `tor` ma oddzielny cykl życia pakietu. Jego punkt wejścia (entrypoint) oparty na Alpine 3.24 rozwiązuje pakiet Tor z gałęzi stabilnej przy uruchomieniu, również wtedy, gdy kontener ma już zainstalowany pakiet. Działające procesy zachowują swoje bieżące pliki binarne do czasu restartu. Inspekcję systemowego proxy oraz bramy onion należy przeprowadzać niezależnie.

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

Polecenia `omnitron infra status` / `omnitron infra ps` wyświetlają te informacje.

Kondycja (`health`) odzwierciedla bieżącą sondę Dockera wyłącznie wtedy, gdy kontener jest w stanie `running`. Zatrzymany, wstrzymany lub restartujący się kontener raportuje swój status cyklu życia oraz `health: none`; zapisana przez Dockera sonda z poprzedniego uruchomienia nie jest ponownie używana jako bieżący werdykt. Pola `startedAt` oraz `healthCheck` (`{ completedAt, exitCode }`) są wypełniane w `IStackInfraStatus['services'][name]` tylko wtedy, gdy kontener ma stan `running`, `exitCode` jest bezpieczną liczbą całkowitą (safe integer), a porównanie z dokładnością do nanosekund potwierdza `completedAt >= startedAt` — sondy z wcześniejszej inkarnacji kontenera są odrzucane nawet w obrębie tej samej milisekundy. `healthCheck` stanowi metadane diagnostyczne dla ostatniej zakończonej natywnej sondy (oddzielne od zagregowanego `health` i mogące powtarzać się między odpytaniami, dopóki nie zakończy się nowsza sonda). Procedura dopuszczenia z zachowaniem stanu (preservation admission) oraz `doctor` (`infra.health-probe`) wymagają świeżych natywnych sond: zagregowany ciąg `healthy` z Dockera nie jest już wystarczający, jeśli najnowsza zakończona sonda dla bieżącej pary `(containerId, startedAt)` nie istnieje, jest nieaktualna (domyślnie starsza niż 60 sekund lub `interval + timeout`) albo zakończyła się niepowodzeniem (`exitCode !== 0` lub `failingStreak > 0`); kontrola wstępna przed zachowaniem stanu (preservation preflight) raportuje `probe-pending`, gdy nieaktualna lub nieudana sonda dotyczy zdrowej w pozostałym zakresie, niezmienionej generacji kontenera (pozwalając akceptacji po uruchomieniu poczekać w ramach limitu czasu obserwacji), i blokuje z komunikatem `probe-unverified`, gdy nie można uzyskać dowodu z sondy. Błędy zakończenia, zabicia przez OOM i ich przyczyny pozostają dostępne w `error`. Ten sam odczyt zasila CLI, Console (**Not ready**) oraz topologię.

Po restarcie lokalnego demona Dockera zachowane kontenery o polityce `always`/`unless-stopped`, które zakończyły działanie z kodem `255`, są automatycznie odzyskiwane, jeśli kontener siostrzany uruchomił się ponownie w ciągu dwóch minut, a przeładowana brama checkout weryfikuje swoje zamontowane drzewa i bajty Lua względem zastępczych workerów (użyj `omnitron stack revalidate --checkout-restart` lub `xec update revalidate` jako pomostu dla starszych backendów).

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

Po ponownym odczytaniu konfiguracji projektu uruchomienie zatrzymanego lub
uszkodzonego stosu ponownie rozwiązuje bieżącą deklarację infrastruktury.
Lokalny menedżer oraz węzeł odbierający stosują ten plan tą samą ścieżką
aprowizacji. Istniejący obserwator jest używany ponownie; jego pierwsza
deklaracja nie stanowi trwałej pamięci podręcznej. Uruchomienie już działającego
stosu pozostaje idempotentne i nie wdraża zmian konfiguracji.

Zmieniony obraz, środowisko, montowanie, polecenie lub natywna kontrola kondycji
przechodzą przez standardowe uzgadnianie specyfikacji. Odtwarzane są wyłącznie
kontenery objęte zmianą; niezmienione usługi zachowują swoje natywne
tożsamości. Nazwane wolumeny pozostają na miejscu. Zmiana konfiguracji bazy
danych lub zasobnika unieważnia poprzedni wynik gotowości, nawet jeśli
specyfikacja kontenera nie uległa zmianie, a wymagana konfiguracja musi ponownie
zakończyć się powodzeniem. Zastąpienie kontenera może przerwać działanie danej
usługi: zaplanuj tę przerwę i zweryfikuj zgodność danych oraz schematu przed
zastosowaniem zmienionej deklaracji.

Pełny kandydat jest rozwiązywany przed zastąpieniem poprzedniej definicji.
Wcześniejsze przebiegi kontroli kondycji, natywne uzgadnianie oraz czyszczenie
endpointów kończą się jako pierwsze. Współbieżna aprowizacja, zatrzymanie,
odświeżenie własności lub przekazanie backendu nie mogą po cichu potwierdzić
kolidującej operacji dla tego samego stosu. Nieudana ponowna próba zachowuje
obserwatora oraz zaakceptowany stan docelowy na potrzeby diagnostyki i
ponowienia. Nieprawidłowe rozwiązanie pozostawia poprzednią definicję
nienaruszoną.

Usunięcie deklaracji zwalnia jej obserwatora; **nie** usuwa jednak tego
kontenera ani jego danych. Jawne usunięcie nadal wymaga standardowej, poddawanej
przeglądowi ścieżki zatrzymania dla zasobów będących własnością stosu.
Odświeżenie własności wyłącznie na potrzeby monitorowania również pozostaje
oddzielne: nie może zmienić specyfikacji zachowanego kontenera.

Uruchom `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
w katalogu `apps/omnitron` po zbudowaniu, aby przetestować natywną
rekonfigurację, idempotentne ponawianie oraz poddane przeglądowi
zatrzymanie/uruchomienie z zachowanym znacznikiem wolumenu. Zestaw testowy
wykorzystuje dwa izolowane kontenery z lokalnie zapisanego obrazu
`alpine:3.24`, nie publikuje żadnych portów i po weryfikacji usuwa wyłącznie
własne kontenery oraz tymczasowy wolumen.

### Zatrzymany kontener uruchamia się ponownie {#a-container-you-stopped-comes-back}

To ścieżka, na którą operatorzy trafiają jako pierwszą i łatwo pomylić ją z
czymś innym. **Zadeklarowana usługa, która nie działa, jest uruchamiana
ponownie w ciągu jednego cyklu** — nawet do 30 sekund po jej zatrzymaniu
`docker stop` wygląda na cofnięte. Demon zapisuje w logach
`Service not running — auto-restarting`.

Warto o tym wiedzieć przed próbą odtworzenia awarii infrastruktury:
`docker stop sample-dev-redis` utrzymuje się tylko do następnego cyklu
uzgadniania, zamiast utrzymywać usługę w stanie zatrzymanym. Własny licznik
`RestartCount` kontenera pozostaje na `0` — nie zrobił tego Docker — podczas gdy
`StartedAt` ulega przesunięciu, co pozwala odróżnić to zachowanie od polityki
restartu Dockera. Aby utrzymać usługę w stanie zatrzymanym, zatrzymaj ją za
pomocą `omnitron infra down` (co stanowi zadeklarowaną intencję, a nie dryf
korygowany przez uzgadniacz) albo uruchom tymczasowy kontener niezarządzany
przez demona.

### Kiedy przestaje próbować {#when-it-stops-trying}

Nieudany restart przechodzi w wykładnicze wycofywanie (backoff): 30 sekund,
podwajane aż do limitu 15 minut. Naprawa działającego kontenera w stanie
**unhealthy** korzysta z tego samego opóźnienia i zlicza każdą próbę
odtworzenia, włącznie z udanym utworzeniem, którego nowy kontener nie osiągnął
jeszcze stanu healthy. Stan `starting`, nieznana kondycja oraz samo udane
wywołanie utworzenia nie oznaczają odzyskania sprawności. Działający kontener
zaobserwowany jako `healthy` (lub niedeklarujący natywnej sondy), bez nieudanej
wymaganej konfiguracji, zeruje opóźnienie. Backoff pozostaje widoczny w logu
diagnostycznym demona.

Odzyskiwanie po stanie unhealthy wymaga spełnienia wszystkich poniższych
warunków:

- Różnych, zakończonych niepowodzeniem sond Dockera dla tego samego pełnego
  identyfikatora kontenera oraz `StartedAt`; ponowne odczytanie jednego wyniku z
  pamięci podręcznej nie liczy się jako kolejna awaria.
- Co najmniej 60 sekund od pierwszej prawidłowej obserwacji tej instancji w
  stanie unhealthy, wraz z nowym błędem w tym terminie lub po jego upływie.
- Ostatniej sondy nie starszej niż 60 sekund, niedatowanej w przyszłości ani
  przed bieżącym uruchomieniem kontenera. Brakujące lub nieprawidłowe dowody
  natywne pozostawiają kontener na miejscu i rejestrują powód oczekiwania na
  naprawę.
- Upływu opóźnienia ponownej próby oraz świeżej inspekcji natywnej bezpośrednio
  przed usunięciem. Kontener, który odzyskał sprawność, został zrestartowany lub
  zastąpiony, anuluje tę decyzję.

Własny stan `restarting` Dockera pozostawia się jego natywnej polityce restartu.
Automatyczne odzyskiwanie kondycji oraz standardowa aprowizacja korzystają z tej
samej blokady mutacji na poziomie kontenera i obie kończą bieżące operacje przed
przekazaniem własności monitorowania. Usunięty może zostać wyłącznie dokładny
identyfikator natywny z pasującymi etykietami alokacji Omnitron. Dane wyjściowe
polecenia sondy są wykluczone z `healthCheck`; metadane zawierają wyłącznie czas
zakończenia oraz kod wyjścia, dzięki czemu wyjście polecenia nie może wyciec
przez to pole diagnostyczne.

Przekazanie backendu zachowuje natywne dowody awarii oraz opóźnienia ponownych
prób. Zaimportowanie starszego snapshotu rozpoczyna nowe okno potwierdzania:
historyczna liczba odpytań nie może dowodzić odrębnych awarii. Wycofanie
(rollback) do starszego backendu przywraca politykę odzyskiwania z tamtej
wersji; nie zachowuje nowszych gwarancji bezpieczeństwa.

Aby zweryfikować rzeczywiste znaczniki czasu sond Dockera oraz upływający okres
karencji, uruchom `node test/runtime/native-health-recovery.mjs dist` w katalogu
`apps/omnitron` po zbudowaniu. Test używa lokalnie zapisanego obrazu
`alpine:3.24` w jednym jednorazowym kontenerze z limitem 0,25 CPU, 32 MiB
pamięci, bez sieci, portów ani wolumenów. Obserwuje rzeczywistą awarię oraz
odzyskiwanie przez co najmniej 60 sekund, a następnie usuwa wyłącznie własny
kontener.

## Czyszczenie widmowych endpointów {#phantom-endpoint-janitor}

Aplikacje, które uległy awarii lub zostały usunięte, pozostawiają w magazynie
stanu nieaktualne wstrzyknięcia zmiennych środowiskowych. Mechanizm czyszczenia
widmowych endpointów (phantom janitor) usuwa je w następujący sposób:

- Endpointy przywoływane wyłącznie przez usunięte aplikacje → oznaczane jako
  widmowe.
- Widmowe endpointy starsze niż okno retencji są usuwane z magazynu stanu.
- Powiązane kontenery Dockera nie są usuwane, chyba że zostanie to jawnie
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

Ciąg przed `:` to nazwa logiczna używana w szablonach; zapis `{ secret: 'X' }`
odwołuje się do klucza w szyfrowanym magazynie sekretów demona
(`omnitron secret set X ...`). Sekrety są rozwiązywane **w momencie
wstrzykiwania** — nigdy nie są zapisywane na dysku.

## Kontrole kondycji poszczególnych usług {#health-checks-per-service}

Kontrola kondycji to pojedyncza dyskryminowana para `{ type, target }`, a nie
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

Cztery typy sond — `http`, `tcp`, `command` oraz `jsonrpc` (dla demonów
JSON-RPC 2.0 i węzłów RPC). Bramka infrastruktury używa ich do decydowania,
kiedy zwolnić bramkę startową dla zależnych aplikacji.

### Ograniczone sondy JSON-RPC i prywatne konta sond {#bounded-jsonrpc-probes}

Kontrole kondycji JSON-RPC zachowują swoje dotychczasowe polecenie `CMD-SHELL`
oraz `containerSpecHash`, chyba że włączysz `boundedProbe: true` (jawne
`docker.healthCheck` zawsze ma pierwszeństwo). Przełączenie `boundedProbe`
zmienia niezmienną kontrolę kondycji Dockera i wymaga poddanego przeglądowi
zastąpienia kontenera w obu kierunkach (`--infrastructure preserve` odrzuca
niezgodności specyfikacji):

- **Budżetowane limity czasu i bezpieczne flagi `curl`:** Wymaga zewnętrznego
  parametru Docker `timeout >= 2ms` (domyślnie `'10s'`). Omnitron przydziela
  całkowity czas transferu jako 80% limitu czasu Dockera, a limit czasu
  połączenia jako połowę tej wartości, maksymalnie do `2s` (min. `1ms`; np.
  `10s` → `2s` na połączenie, `8s` `--max-time`) i uruchamia
  `curl -q -sf --globoff --noproxy '*'` (wyłączając `.curlrc`, serwery proxy i
  rozwijanie wzorców URL). Bez `requireResult` zastępuje zewnętrzną powłokę
  poleceniem `exec curl ... --output /dev/null`.
- **Ścisła walidacja JSON-RPC 2.0 (`requireResult: true`):** Wymaga
  `boundedProbe: true`, `curl` 8.4+ oraz `jq` wewnątrz kontenera. Ogranicza
  rozmiar odpowiedzi za pomocą `--max-filesize 65536` (64 KiB) i weryfikuje kod
  wyjścia curl `0`, status HTTP `200` oraz pojedynczy obiekt JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, brak pola `error`, `has("result")`,
  `.result != null` — wartości `false` i `0` są prawidłowe — oraz skończone
  liczby). Brak `jq` powoduje niepowodzenie sondy; treść odpowiedzi i błędy
  parsowania są odrzucane, aby wyjście sondy nie mogło wyciec.
- **Ścisły profil strumieniowy (`resultProfile: 'strict-v1'`):** Opcjonalne
  utwardzenie wymagające `boundedProbe: true`, `requireResult: true`,
  zewnętrznego parametru Docker `timeout >= 1s`, powłoki POSIX `/bin/sh`, `curl`
  8.4+, `jq` 1.7+ (`--stream`), narzędzia `timeout` z GNU coreutils
  (sygnalizacja grupy procesów bez `--foreground`) oraz procesu init w
  kontenerze zbierającego zakończone procesy potomne. `curl` otrzymuje 70%
  limitu czasu Dockera (`--max-filesize 65536`), niezależny watchdog
  `LC_ALL=C timeout --signal=KILL` na poziomie 80% kończy całą grupę procesów
  (w tym zawieszony parser `jq`), a `jq -ne --stream` odrzuca zduplikowane pola
  najwyższego poziomu koperty (w tym zapisy z sekwencjami ucieczki i rozłączne
  wartości obiektów), głębokość zagnieżdżenia `> 64` oraz liczby
  nieskończone/`NaN`, zanim `jq` zdąży je zredukować. Pominięcie
  `resultProfile` zachowuje dotychczas generowane polecenia co do bajtu.
- **Poświadczenia sond udostępniane z sejfu (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Udostępniaj lub rotuj poświadczenia za pomocą
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  co zapisuje `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` w katalogu
  `0700`). Zamontuj **katalog nadrzędny** tylko do odczytu (`readonly: true`,
  nigdy bezpośrednie dowiązanie do pliku, które przypina stary i-węzeł podczas
  atomowych rotacji) w `docker.volumes`, a następnie ustaw
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` i pomiń wbudowane
  `auth`. W izolowanych grupach usług ustawienie nadpisania stosu
  `internalProbeAuth: 'basic' | 'digest'` automatycznie wymusza
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'` oraz
  dedykowany wolumen `probe-netrc` tylko do odczytu zamontowany pod
  `/run/probe/health.netrc` (wypełniany z przypiętego lokalnego i-węzła
  `health.netrc` po utworzeniu kontenera bez zapisywania poświadczeń w skrótach
  ani potwierdzeniach; wbudowane `jsonrpc.auth` jest zabronione). Demony
  uwierzytelniane ciasteczkami wymagają niestandardowego `command` lub
  `docker.healthCheck`.

## Integracja z bramą API {#api-gateway-integration}

Gdy skonfigurowano `gateway` (gotowy preset lub konfigurację niestandardową),
Omnitron materializuje konfigurację OpenResty z Twojego `configDir` oraz
automatycznie generowanych map upstreamów (renderowanych przez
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

Oznacza to, że proces Twojej aplikacji może zmieniać porty, a napisana przez
operatora konfiguracja nginx pozostaje bez zmian — wygenerowana mapa upstreamów
zawsze wskazuje bieżącą lokalizację. Ustaw `GATEWAY_UPSTREAM_TRANSPORT=unix`
podczas kierowania ruchu do lokalnych gniazd domeny Uniksa; Omnitron otwiera
warunkowe reguły zapory sieciowej TCP na hoście tylko wtedy, gdy wymagają tego
upstreamy TCP.

## Publiczny ingress zarządzany przez hosta {#host-owned-public-ingress}

W przypadku wielodostępnych produkcyjnych hostów z systemem Linux `OmnitronInfra` utrzymuje jeden publiczny kontener OpenResty niezależnie od stosów aplikacji i restartów demona. Posiada on dedykowane etykiety `omnitron.host-ingress.*` i celowo pomija `omnitron.managed` oraz etykiety projektu i stosu, dzięki czemu usuwanie stosów ani zwykłe `infra down` nigdy go nie wybiorą. Stan oraz prywatne niezmienne migawki certyfikatów znajdują się w `~/.omnitron/host-ingress` (należy wykonywać ich kopie zapasowe z restrykcyjnymi uprawnieniami); publikacja używa `--pull never` względem obrazu przypiętego skrótem `@sha256:...`, blokady linuksowej `flock` oraz ograniczonych limitów kontenera (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID-y, `64 MiB` tmpfs).

Skonfiguruj hosta jednorazowo (ustawienia po konfiguracji są niezmienne; nasłuchiwanie kontrolne wiąże się wyłącznie z `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

Plik `host.json` określa pola `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` oraz `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` lub `{ "mode": "direct", "trustedCidrs": [] }`). Nieznane hosty HTTP oraz nieznane wartości TLS SNI są odrzucane.

Aplikacje publikują trasy poprzez generacje typu compare-and-swap kluczowane pełną krotką właściciela `(project, stack, app)` (`expectedGeneration: null` wyłącznie przy pierwszej publikacji; upstreamy są ograniczone do dosłownych adresów `127.0.0.1` lub `::1`; `maxBodyBytes` ma domyślną wartość `16 MiB` w zakresie `1–128 MiB`):

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status tylko do odczytu: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kontrola dopuszczenia tylko do odczytu (własność, zarezerwowane porty, schemat, zgodność SAN certyfikatu i klucza; zwraca `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Niezmienne przygotowanie w stagingu oraz rzeczywiste `nginx -t` bez modyfikacji `current` (`nativeConfigValidated: true`, zwraca `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Atomowa publikacja dowiązania symbolicznego oraz potwierdzenie generacji przez pętlę zwrotną (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie `takeover` ze starszej konfiguracji) |
| `omnitron --json infra ingress remove <manifest>` | Usuwa jednego właściciela `(project, stack, app)`, pozostawiając pozostałych dzierżawców bez zmian |
| `omnitron --json infra ingress restore <manifest>` | Wycofuje jednego właściciela do `fromGeneration` pod ochroną `expectedGeneration` + `expectedOwnerRevision` bez wpływu na innych dzierżawców |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Wycofuje początkowe przekazanie starszego źródła o sekwencji 1, zanim dołączy jakikolwiek drugi dzierżawca |
| `omnitron --json infra ingress recover` | Dokańcza lub wycofuje przerwany dziennik publikacji albo przejęcia po awarii |

Aby przełączyć jednego dzierżawcę w tryb konserwacji podczas wdrażania bez zakłócania pracy pozostałych dzierżawców, zachowaj jego domeny, TLS oraz `reservedPorts`, a jego lokalizacje zastąp przez `[{ "path": "/", "deny": 503 }]` (serwuje `503`, `Retry-After: 60`, `Cache-Control: no-store`). W przypadku początkowej migracji ze źródła zarządzanego przez aplikację w sieci hosta podaj deskryptor `takeover` (`containerId`, `containerName`, `expectedLabels` oraz przypiętą sondę certyfikatu końcowego DER `certificateSha256`) przy pierwszym wywołaniu `validate`/`apply`; polecenie `stack start --infrastructure preserve --dry-run` śledzi zweryfikowanego poprzednika w polu `retainedIngress`. Pełne `stack stop` może teraz dokończyć usuwanie pierwotnego projektu po wycofaniu jego tras, weryfikując późniejszą generację obsługującą ruch, aktywne proxy hosta oraz tożsamość wycofanego poprzednika, jednocześnie blokując automatyczne odtworzenie podczas niepełnego zatrzymania. Zobacz [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md).

## Katalogi główne pamięci masowej i rezerwacje wsadowe {#storage-roots-and-batch-reservations}

Długotrwałe zadania powiększające wolumeny lokalne lub pamięć obiektową MinIO mogą koordynować pojemność za pomocą rezerwacji SQLite zarządzanych przez kontroler, zamiast konkurować o wolne miejsce na dysku. Zapisz lokalne dla instancji identyfikatory systemu plików (`device` + `inode`) dla obrazów VM, pamięci bazowej i katalogów roboczych za pomocą polecenia `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (wartości początkowe można przekazać przez zmienne `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz `OMNITRON_STORAGE_SCRATCH_ROOT`; są one utrwalane w `SavedDaemonConfig.storageRoots` i nigdy nie są udostępniane w ustawieniach RPC demona). W zarządzanym demonie głównym ze skonfigurowanymi wirtualnymi katalogami głównymi pamięci masowej te same katalogi aktywują również [ochronę rezerwy metryk kontrolera](./observability.md#metric-persistence-and-confirmation).

Trzy publiczne podścieżki udostępniają wspólne funkcje pomocnicze do kontroli dopuszczenia, budżetowania oraz podłączania zaufanych workerów:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`,
  `StorageJournalFullError`, oraz typy
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`,
  `StorageCommitReceipt`, `StorageCommitReadOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — rezerwuje
  szczytowy przyrost przestrzeni na współdzielonych urządzeniach, w ramach limitów
  per punkt montowania oraz w katalogach głównych VM/backing/scratch
  (uwzględniając przyrost `2x` w przypadku `minio-data`), wysyła każdą partię na
  podstawie świeżej obserwacji (`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `guardStorageRecovery`, `readStorageRecovery`,
  `reserveStorage`, `submitStorage`, `settleStorage`,
  `acknowledgeStorageCommit`) i utrzymuje otwarte tickety pomiędzy restartami
  kontrolera. Przekaż `observedSettlement: true` w `StorageBatch`, aby wymagać
  dokładnej głębokiej równości ticketu (`isDeepStrictEqual`) przy
  `submitStorage`/`settleStorage`, pełnego ponownego sprawdzenia **każdej**
  aktywnej blokady przed wysłaniem (zakończonego błędem, jeśli jakakolwiek
  blokada uległa zmianie w trakcie wykonywania świeżej obserwacji) oraz świeżej
  obserwacji po zapisie (`settleStorage({ ticket, outcome, snapshot })`) zgodnej
  z bieżącym właścicielem i topologią przed zwolnieniem pojemności (jeśli starszy
  kontroler pominie `observedSettlement: true` w zwróconej dzierżawie,
  `runStorageBatch` anuluje nieprzesłaną rezerwację i zwraca
  `{ state: 'reconcile', batch }` zamiast przełączać się na niechroniony zapis).
  Wywołaj `readStorageHeadroom(authority, policy, observation)` (opcjonalnie
  przekazując 4. argument `peak: StoragePeak`), aby obliczyć pasywny bazowy zapas
  przestrzeni zweryfikowany przez właściciela (`StorageHeadroom`) lub łączny
  zapas dla planowanego szczytu (`StoragePeakHeadroom`, zawierający
  `requiredBytes`, `deficitBytes` oraz `fitsPeak`) przy użyciu dokładnie tego
  samego modelu budżetu puli co podczas dopuszczenia, bez odświeżania inwentarza
  ani rezerwowania miejsca (`storageStatus({ ...scope, headroom: snapshotId })`
  wiąże `StorageStatus.headroom` z migawką utrzymywaną przez właściciela i
  bieżącym stanem bazowym blokad). Użyj `storageTopology(snapshot)` oraz
  `storageSuccessor(previous, successor)` do inspekcji kluczy topologii i
  walidacji nowszych epok wykonania podczas przełączania instancji. Partie
  wersjonowane wysyłają 64-znakowy heksadecymalny `jobVersion` oraz
  `withdrawalDigest` w `reserveStorage` (wymagając
  `snapshot.readyDecline === true`, gdy ustawiono `withdrawalDigest`) i weryfikują
  `outstandingVersionDigest`, `withdrawalDigest` oraz `outstandingTopology` przez
  `storageStatus` zarówno po `reserveStorage`, jak i po `submitStorage` przed
  przejęciem/wykonaniem lub rozliczeniem; gdy ustawiono `withdrawalDigest`, odmowy
  z powodu pojemności (`paused_capacity`, w tym `insufficient` / `expired`), brak
  `observedSettlement: true` w zwróconej dzierżawie lub wygaśnięcie ticketu przed
  wysłaniem zachowują rezerwację i zwracają `{ state: 'reconcile', batch }` do
  momentu, aż `declineReady` zweryfikuje wycofanie i podbije rewizję.
  Przed przygotowaniem do restartu środowiska uruchomieniowego, wstrzymaniem na
  potrzeby wycofania lub przekazaniem backendu `OmnitronDaemon` wywołuje
  `StorageAdmission.assertDrained()` i odmawia przekazania, dopóki jakakolwiek
  blokada pamięci masowej, aktywna ochrona wycofania lub odtwarzania albo
  niepotwierdzone rozliczenie `retainCommit` (`commits.pending`) pozostają
  nierozliczone. Po utracie odpowiedzi uzgodnij stan przez
  `OmnitronInfra.storageStatus` przed ponownym rozliczeniem lub wysłaniem.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — oblicza rezerwę na
  system plików (1/64 pojemności ograniczoną do przedziału 1–8 GiB) oraz zapas na
  zapis dla MinIO (minimum 1% plus 1 GiB dla części o nieznanym rozmiarze lub
  `2x` dla części o znanym rozmiarze), a także udostępnia błąd
  `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) emitowany przez
  `omnitron --json backend install`, gdy kontrole rezerwy odrzucą operację przed
  utworzeniem kopii. Widok **Kontenery → Sprawdź miejsce** w Console oraz
  polecenie `omnitron doctor --volumes-only` odczytują te same marginesy.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — uruchamia
  **nowy**, dedykowany, jednoinstancyjny zainstalowany `BootstrapProcess`
  wewnątrz zaufanego procesu właściciela i podłącza jeden obiekt
  `StorageExecutor` o pojedynczym przejęciu do zainstalowanej instancji Titan,
  bez dołączania do istniejącego workera ani wyszukiwania executorów w
  eksportach workerów czy konfiguracji. Waliduje ścisły 9-kluczowy obiekt opcji
  (`bootstrapPath` jako oryginalny aktywny punkt wejścia, `processName`,
  opcjonalny `definitionName`, gdy alias wydania różni się od
  `defineSystem().name`, dokładny konstruktor `root`, zweryfikowany na żywo
  `InstalledRuntimeContext` z `entry.mode === 'bootstrap'`, jednokrotnego
  przejęcia `executor`, niebędący `null` ani `undefined` `approval`, opcjonalne
  `recoveryId` oraz funkcję `current()` sprawdzającą żywotność/dzierżawę na
  każdej granicy uruchamiania). Odrzuca tryb standby, `requestOnly`,
  `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, pule
  wieloinstancyjne oraz brak haka `afterCreate`. Uruchamia
  `executor.prepareAttachment(app, root, approval, recoveryId)` przed
  `afterCreate(app, ModuleClass)`, w bloku `finally` zawsze wywołuje `cancel()`
  i oczekuje na `attached`, gdy `{ staged: true }`, utrzymuje executor otwarty
  wyłącznie po potwierdzeniu `attached === true` oraz gwarantuje idempotentne,
  jednokrotne zamknięcie przy odmowie, błędzie lub `shutdown()`.

### Zaufane zadania pamięci masowej i ograniczony lokalny dziennik {#trusted-storage-jobs}

W przypadku zaufanych harmonogramów, które muszą przetrwać awarie workerów bez podwójnego wykonania ani przedwczesnego zwalniania zarezerwowanej pojemności, połącz `openStorageJournal` z `bindStorageJob` (zob. [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)):

- **Przypinanie polityki (`StorageJobPolicy`) i wstępna weryfikacja pokrycia (`doctor --storage-job`)**:
  przypina `project`, `stack`, `job`, `expectedOwner`, maksymalnie `32` unikalne
  miejsca docelowe `(service, role)` (`role` z zakresu `'postgres-data' | 'postgres-wal' |
  'minio-data'`, 64-znakowy szesnastkowy `containerId`, `startedAt`, bezwzględny `mount`, dodatni
  `maxBytes`) oraz opcjonalny `maxScratchBytes`. Każde przypięcie `'postgres-data'` wymaga
  pasującego przypięcia `'postgres-wal'` dla tej samej usługi `service` (i odwrotnie). Uruchom
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, należący do
  wywołującego, bez dowiązań ani praw zapisu dla grupy/świata; wzajemnie wykluczające się z
  `--compare-volumes`), aby zweryfikować pokrycie polityki względem jednego
  wywołania `OmnitronInfra.observeStorage()` bez rezerwowania miejsca ani wysyłania zapisów
  (`data.jobCoverage` z indeksowanymi od 1 numerami porządkowymi miejsc docelowych, `'scratch'`,
  `writeVerified: false` oraz wykryciem `infra.storage-job` przy niepełnym pokryciu).
- **Niezmienniki środowiska uruchomieniowego i systemu plików (`openStorageJournal`)**: ładuje
  `node:sqlite` leniwie i wymaga **POSIX + `node:sqlite` z
  `enableDefensive` oraz `StatementSync.prototype.iterate`** (przetestowana baza:
  **Node.js 24.13.0**). Ścieżka dziennika musi być kanoniczną ścieżką bez dowiązań symbolicznych
  wewnątrz katalogu o uprawnieniach `0700` należącego do `process.getuid()`, z plikiem o uprawnieniach `0600`
  z pojedynczym dowiązaniem (zalecane `umask 077`) oraz stabilnym 32-bajtowym
  kluczem `integrityKey` przechowywanym poza SQLite (zerowanym przy `close()`). Przekaż
  `create: true` **raz** podczas udostępniania (provisioning) i pomiń tę opcję przy zwykłych uruchomieniach.
  Wszystkie metadane oraz rekordy per slot mają dopełnienie o stałej szerokości i są
  opieczętowane za pomocą HMAC-SHA256, dzięki czemu aktualizacje końcowe nigdy nie powiększają bazy danych po osiągnięciu limitu pojemności, a na dysku nie pojawiają się
  żadne niezaszyfrowane identyfikatory biznesowe, właściciele, punkty montowania ani skróty.
- **Ograniczona pojemność (`StorageJournalFullError`)**: `maxEntries` domyślnie wynosi
  `1024` identyfikatorów w całym cyklu życia (wliczając wpisy rozliczone i wycofane).
  `store.capacity()` zwraca `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — przy `maxEntries = 1024`,
  `maxDatabaseBytes` wynosi `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` wynosi `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), a
  `quotaBytes` wynosi `25.75 MiB`. Wyczerpanie budżetu identyfikatorów lub limitu systemu plików
  rzuca wyjątek `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Wykonywanie, wycofywanie i odtwarzanie z barierą (fenced recovery)**: wywołuj `store.approve(approval)`
  wyłącznie dla wcześniej niewidzianej autoryzowanej operacji, utrwal zwrócony
  klucz `StorageJobKey` i uruchom `jobs.run(key.id)`. `run(id)` używa
  `observedSettlement: true`, weryfikuje bieżącego właściciela, utrwaloną wersję zadania,
  dowód wycofania oraz topologię pamięci masowej przed wykonaniem i zwraca
  `{ state: 'reconcile', batch }` przy dowolnym niepewnym wyniku. Po restarcie
  otwórz dziennik ponownie bez `create: true`, zweryfikuj
  `store.matchesApproval(reconstructed, savedKey)` i wywołaj
  `jobs.reconcile(savedKey.id)` — `reconcile` nigdy nie rezerwuje, nie zgłasza ani nie
  wykonuje nowej pracy i nigdy nie wywołuje `approve()`.
  - **`StorageApproval.evidence` i odczyt zobowiązań/roszczeń w trybie tylko do odczytu**: dołącz
    opcjonalne `evidence: { proofSha256, review }` (oba jako 64-znakowe skróty SHA-256 małymi literami w zapisie szesnastkowym),
    aby powiązać zatwierdzenia ze schematem `'storage-job/2'` (`+192` zarezerwowane bajty w slocie,
    wymagane dosłownie w `matchesApproval`; starsze zatwierdzenia pozostają
    w schemacie `'storage-job/1'`). Użyj `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`), aby sprawdzić nierozstrzygnięte, udokumentowane
    zobowiązanie `StorageObligation` (w tym wygasłe, ale wciąż otwarte rezerwacje) bez
    wystawiania, przejmowania, zgłaszania ani rozliczania, oraz `store.readClaim(key,
    approval)` w celu uzyskania lokalnego migawkowego stanu `{ deadlineMs, dispatched }` nawet po
    zamknięciu zgłoszenia przez właściciela (wygaśnięcie nigdy nie usuwa roszczenia, a żadna z tych wartości
    nie dowodzi zatwierdzenia po stronie aplikacji).
  - **Strażnicy odrzucenia przed zatwierdzeniem (`OmnitronInfra.guardStorageDecline` i `TrustedJournal.declineUnapproved`):**
    odrzucając kandydata przed zatwierdzeniem `approve()`, pozyskaj
    trwałe wykluczenie przestrzeni nazw przez `guardStorageDecline` (`StorageDeclineGuard`,
    powiązane z `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`,
    `topology` oraz SHA-256 `guardBinding`), blokując `reserve`, `submit`,
    `declineReady` oraz przekazanie właściciela do momentu zwolnienia z
    `result: 'declined-unapproved' | 'approval-won'` i `receiptDigest` (lub
    odzyskania pod `recovery: { successor, fenceDigest }`). W lokalnym
    dzienniku `store.unapprovedKey(input)`, `store.declineUnapproved(input)`
    (zapisujące końcowy stan `'storage-job/declined-unapproved/1'` w tym samym slocie dziennika,
    aby atomowo konkurować z `approve()`) oraz
    `store.readUnapprovedDecline(input)` rejestrują i potwierdzają odrzucenia przed zatwierdzeniem
    w przypadku utraconych odpowiedzi.
  - **`store.declineReady(options: StorageDeclineOptions)`**: atomowo
    przełącza nieprzejęty wpis `'ready'` w stan `'withdrawn'` (`StorageJobEntry['state']`),
    sprawdza `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`),
    wymaga, aby `measuredAt` obserwacji wycofania było ostro większe
    od `sampledAfterMs` (zegar właściciela), wiąże dowolnego wcześniejszego strażnika `approval-won`
    przez `release?: Readonly<StorageDeclineRelease>`, wysyła
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`
    i zwraca `true` dopiero po potwierdzeniu, że kontroler zapisał `declined`
    przy `revision + 1` bez potwierdzenia aplikacji (`StorageJobJournal.withdrawalDigest?`
    dostarcza skrót dowodu). Brak potwierdzenia pozostawia zobowiązanie otwarte.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` oraz wyłączne przypisanie sesji odzyskiwania (`guardStorageRecovery` / `readStorageRecovery`)**: awaryjne
    jednopróbowe rozliczenie dla udowodnionego jako zatwierdzone, wygasłego, zgłoszonego,
    wersjonowanego zadania po nieoczekiwanej utracie właściciela pod ostro nowszym
    nadaniem wykonania `successor` (wyższa epoka i identyczny skrót polityki głównej).
    Wymaga, aby `readFence(key)` zwracało `StorageRecovery`
    (`outcome: 'committed'`, `successor`, 64-znakowy szesnastkowy `fenceDigest`, plus
    `permitDigest`, gdy przypisano sesję odzyskiwania), dwóch świeżych
    obserwacji po wygaśnięciu zgłoszenia pod `successor`, niezmienionej topologii
    pamięci masowej oraz zapisuje w rejestrze trwałe dolne ograniczenie `minimumEpoch`. Gdy
    sesja odbierająca jest tworzona podczas odzyskiwania, utrwal świeże UUIDv4 oraz
    pełny `StorageRecoveryPermit` (wliczając napisany małymi literami SHA-256 `effectDigest` i
    `sessionDigest` o pełnej precyzji) przed wywołaniem
    `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`, potwierdź
    `state: 'assigned'` oraz `storageRecoveryDigest(permit)` przez
    `readStorageRecovery(permit)`, powiąż `permitDigest` w `readFence(key)` i
    przekaż `permit` do `store.recoverCommitted` (wymagając obserwacji ostro
    późniejszej niż `recoveryAcquiredMs`), potwierdź `state: 'settled'`, utrwal po stronie
    odbiorcy, a następnie zwolnij za pomocą `{ action: 'release', permit, recovery,
    snapshot }`, używając świeżej obserwacji porozliczeniowej, aż
    `readStorageRecovery(permit)` zgłosi `state: 'released'`. Dopóki strażnik
    odzyskiwania jest aktywny, przyjmowanie zadań (admission), strażnicy odrzucenia, `declineReady` (`declineCheck`
    jest wstrzymywane) oraz przekazanie właściciela pozostają zablokowane, a współbieżne czytniki odzyskiwania
    pozostają pasywne.
  - **Zachowane potwierdzenia zatwierdzenia (`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**:
    włącz tę funkcję w **nowym** dzienniku, ustawiając `retainCommit: true` zarówno w
    `StorageJobPolicy`, jak i w `openStorageJournal` (zmienia to pieczęć polityki i wersję
    zadania; wymaga `snapshot.commitReceipts === true` oraz
    `StorageApproval.evidence` z `proofSha256` + `review`). Kontroler
    rezerwuje 1 z **256** współdzielonych slotów zatwierdzeń dla trwających zachowanych blokad (holds)
    oraz niepotwierdzonych rozliczeń (`paused_capacity` z `reason: 'busy'`,
    `resource: 'commit limit'` przy zapełnieniu, bez eksmisji; wycofanie lub
    anulowanie zwalnia slot, podczas gdy zwykłe zatwierdzenie zastępuje go atomowo
    skrótem rozliczenia i blokuje `assertDrained()` do momentu potwierdzenia).
    Nawet po rozpoczęciu kolejnej partii (batch) lub po awarii właściciela (z jawnym
    nadaniem `successor`), `store.readCommitted({ key, approval, authority,
    successor? })` wykonuje dwa pasywne sprawdzenia `storageStatus` po dokładnym kluczu (bez
    modyfikowania najnowszej próbki pojemności) oraz dwa niezależne sprawdzenia `readReceipt`
    i zwraca `{ key, outcome: 'committed', settledRevision,
    successor?, proofSha256, review }`. Najpierw zatwierdź lokalną transakcję aplikacji,
    a następnie wywołuj `authority.acknowledgeStorageCommit(receipt)` szeregowo
    (powtarzając wyłącznie ostatnie dokładne potwierdzenie ACK na zakres po utraconej odpowiedzi).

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
działa przez lokalne gniazdo Unix jako jawny protokół powiernika (custodian protocol) wykorzystujący
dwustronne pieczętowanie Ed25519 + X25519 ECDH-ES/A256GCM:

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron retained-bindings identity` | Wypisuje tożsamość klucza publicznego powiernika do dwustronnego pieczętowania |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Zatwierdza przejrzane zgłoszenie starszego powiązania względem dokładnego skrótu jego deklaracji |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Pieczętuje lub aplikuje zatwierdzoną kapsułę powiązania do nowego pliku wyjściowego |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Unieważnia wcześniej zatwierdzone zgłoszenie powiązania |

## Interfejs CLI {#cli-surface}

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron infra up` | Udostępnia całą infrastrukturę |
| `omnitron infra down` | Zatrzymuje i usuwa własne samodzielne kontenery na podstawie ich zaobserwowanych identyfikatorów Docker ID. Ich woluminy zostają zachowane. Starsza flaga `--volumes` zwraca błąd. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inwentarz lokalnego hosta lub zaobserwowane kontenery i konfiguracja wybranego stosu |
| `omnitron infra logs [service] [-f] [-n N]` | Śledzi końcówkę logów kontenerów |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub uruchamia zapytanie SQL jednorazowo. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Przegląda, wykonuje lub kontroluje migracje dla zarejestrowanego stosu (w tym przygotowane lokalne migracje wydania z `--release --ledger`) albo uruchamia samodzielne skrypty migracji przestrzeni roboczej w kolejności zależności. Zob. [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwarza własne samodzielne kontenery i ponownie wykorzystuje ich istniejące woluminy. |

Gdy kilka stosów ma tę samą usługę na jednym hoście, wybierz jawnie stos będący właścicielem. CLI dopasowuje etykiety projektu i stosu oraz otwiera kontrolowany kontener po identyfikatorze ID. Brakująca baza danych aplikacji w danym zakresie kończy polecenie błędem. W przypadku zdalnego stosu otwórz terminal na jego węźle i uruchom polecenie bezpośrednio tam.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Pełna dokumentacja referencyjna: [CLI / Infrastruktura](./cli.md#infrastructure).

## Tryby awarii {#failure-modes}

| Objaw | Przyczyna | Rozwiązanie |
| ----- | --------- | ----------- |
| Aplikacja utknęła na „waiting for infrastructure” | Usługa krytyczna jest niesprawna lub przekracza limit czasu | Sprawdź przez `omnitron infra status`; zwiększ `startupTimeout` |
| `omnitron infra up` zgłasza kolizję portów | Dwa stosy rywalizują o ten sam port | Użyj `portOffsets` w ustawieniach stosu |
| Reconciler ciągle odtwarza kontener | Obraz uległ zmianie, ale pamięć podręczna jest nieaktualna | Wykonaj `docker pull` lub `omnitron infra reset` |
| Widmowe zmienne środowiskowe w aplikacji | Stara deklaracja usługi nie została wyczyszczona | Phantom janitor obsługuje to automatycznie; uruchom ponownie po upływie okna retencji |
| Health check przechodzi, ale aplikacja nie może się połączyć | Zapora sieciowa / niezgodność sieci Docker | Zweryfikuj, czy kontener znajduje się we właściwej sieci; sprawdź `omnitron infra logs <service>` |

## Antywzorce {#anti-patterns}

- **Wpisywanie `DATABASE_URL` na sztywno w kodzie aplikacji.** Cały sens tego podsystemu polega na jej wstrzykiwaniu. Odczytuj `process.env.DATABASE_URL`.
- **Pomijanie `critical: true` dla kluczowych usług.** Bez tego aplikacja uruchamia się przed osiągnięciem gotowości przez bazę danych i ulega twardej awarii. Domyślną wartością jest `true`; pozostaw ją.
- **Współdzielenie instancji `redis` między środowiskiem dev i staging bez przesunięć baz danych (DB offsets).** Przestrzenie kluczy kolidują ze sobą. Użyj `portOffsets` oraz `redisDbOffset`.
- **Używanie resetu kontenera do czyszczenia bazy danych.** Reset zachowuje nazwane wolumeny. Aby zmienić zawartość bazy danych, skorzystaj z jej własnej, zweryfikowanej procedury konserwacyjnej.
- **Osadzanie sekretów w szablonach zmiennych środowiskowych jako literałów.** Użyj szablonu `${secret:X}`; demon odszyfruje go w momencie wstrzykiwania.
- **Omijanie resolvera i ręczne pisanie konfiguracji Docker Compose.** Rozbieżności względem `omnitron.config.ts` powodują ciągłe, jałowe przeładowania (thrashing) reconcilera.

## Gotowość przed provisioningiem {#readiness-before-provisioning}

Użyj `omnitron stack diagnose <project> <stack>` lub **Stacks → Diagnose** przed uruchomieniem środowiska. Jest to operacja obserwacyjna, a nie próbne wykonanie (dry-run) hooków aplikacji. Rozwiązuje ona lokalny plan infrastruktury za pomocą tego samego resolvera, który jest używany podczas provisioningu, bez rezerwowania portów ani rejestrowania nowego właściciela.

Automatycznie wywnioskowane wymagania dotyczące baz danych i bucketów są zachowywane mimo jawnych nadpisań portów lub poświadczeń. Konfliktujące deklaracje dla tego samego kontenera powodują odrzucenie planu zamiast cichego wybrania specyfikacji pierwszej aplikacji. Nieprawidłowy preset usługi kończy rozwiązywanie planu błędem, zamiast wycofywać się do innego starszego (legacy) planu. Zobacz [raporty gotowości w Console](./console.md#stacks), aby poznać zakres pokrycia, oraz [kody wyjścia CLI](./cli.md#stack-management) na potrzeby automatyzacji.

## Zobacz także {#see-also}

- [Konfiguracja](./configuration.md) — gdzie znajduje się `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dokumentacja usług](./services-reference.md) — metody `OmnitronInfra`
- [Architektura](./architecture.md#infrastructure-subsystem) — miejsce tego elementu w systemie
