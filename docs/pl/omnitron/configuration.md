---
sidebar_position: 7
id: "pl/omnitron/configuration"
slug: "/pl/docs/omnitron/configuration"
title: "Konfiguracja"
description: "Każde pole w omnitron.config.ts, defineEcosystem() i defineSystem()."
locale: "pl"
canonicalId: "omnitron/configuration"
canonicalSha256: "cb817ef99f9a8814"
---

# Konfiguracja {#configuration}

Jedno repozytorium to jeden [projekt z wieloma stosami](./projects.md). Użyj konfiguracji
głównej dla współdzielonych definicji aplikacji; dodatkowe konfiguracje mogą
dostarczać nazwane stosy bez tworzenia kolejnych projektów.

Omnitron jest sterowany przez dwa pliki:

| Plik | Przeznaczenie | Importy |
| ---- | ------------- | ------- |
| `omnitron.config.ts` (katalog główny repozytorium) | **Ekosystem** — jakie aplikacje istnieją, stosy, infrastruktura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (na aplikację) | **System** — jakie procesy uruchamia aplikacja | `defineSystem({ ... })` |

Ekosystem eksportuje dane lub fabrykę jako `default`; plik bootstrap eksportuje swoją
definicję systemu. Loader ekosystemu sprawdza wybrany katalog projektu w poszukiwaniu
`omnitron.config.ts`, następnie `.js`, a potem `.mjs`. Jawny plik można wskazać za pomocą
`loadEcosystemConfigFile`. Demon odczytuje plik bootstrap każdej aplikacji przy starcie.

Zweryfikowano na podstawie `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

Nadzorca, monitorowanie i logowanie korzystają z wartości domyślnych, gdy ich sekcje konfiguracji zostaną pominięte.

### Fabryki i świeże odczyty konfiguracji {#factories-and-fresh-configuration-reads}

Asynchroniczna fabryka może oddzielać dane wejściowe budowania od sekretów czasu wykonania:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` to domyślna faza. Zwykły konstruktor wydań przekazuje `release`;
nie musi odczytywać tokenu z przykładu. Wybrana w przykładzie aplikacja
nadal musi deklarować bootstrap, skrypt lub dokładne odwołanie do wydania. Dane wejściowe budowania
oraz zaimportowane rejestracje biorą udział w [dopuszczeniu źródeł](./releases.md).

Każdy odczyt ewaluuje rzeczywisty plik oraz cały jego natywny graf importów w nowym,
krótko żyjącym procesie. Zmiana importu przechodniego zaczyna działać przy kolejnym przeładowaniu;
nie ma zachowanego cache'u ESM ani CommonJS z wcześniejszego wyboru. TypeScript,
`import.meta.url`, `createRequire`, katalog roboczy wywołującego oraz bieżące
środowisko zachowują swoje normalne znaczenie. Względne ścieżki aplikacji są następnie
kotwiczone względem katalogu konfiguracji; jawnie podana ścieżka bezwzględna `cwd` jest zachowywana.

Fabryka zwraca zwykłe obiekty deklaratywne, tablice oraz skończone wartości prymitywne.
Opcjonalne wartości `undefined` są zachowywane. Funkcje wewnątrz wyniku, akcesory,
instancje klas, cykle, symbole oraz wartości bigint są odrzucane zamiast być po cichu
usuwane lub konwertowane. Wykonywalne hooki cyklu życia umieszczaj w `defineSystem`, a nie w
wyniku ekosystemu. Fabryka nie może uruchamiać usług ani polegać na modyfikacji
`process.env` kontrolera: jej proces kończy działanie po odczycie. Konfiguracja pozostaje
zaufanym kodem wykonywalnym z dostępem do systemu plików i sieci; ta izolacja kontroluje
świeżość i czas życia, a nie uprawnienia.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` przyjmuje domyślnie 60 sekund i akceptuje dodatnią wartość
do dziesięciu minut. Odczyty definicji i ekosystemu używają tego samego cyklu życia procesu potomnego:
wywołujący czeka na wynik i zakończenie procesu, przekroczenie limitu czasu zabija proces czytający, a
rozłączenie procesu nadrzędnego kończy oczekujący odczyt asynchroniczny. Wyjście jest prywatne i
ograniczone do 1 MiB; zwracane dane są ograniczone do 16 MiB. Błędy zachowują ograniczony rozmiarowo
powód i przyczynę z usuniętymi poświadczeniami. Wyjście z importu nie zanieczyszcza wyjścia JSON narzędzia CLI.

### Pola najwyższego poziomu — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Pole           | Typ                                                        | Wymagane | Wartość domyślna                     |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, obraz `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo (opcjonalne w `defineEcosystem`, uzupełniane w rozwiązanym `IEcosystemConfig`) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 s / 5 s (opcjonalne w `defineEcosystem`, uzupełniane w rozwiązanym `IEcosystemConfig`) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 dni (opcjonalne w `defineEcosystem`, uzupełniane w rozwiązanym `IEcosystemConfig`) |

`StackName` to `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Każdy wpis w `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| Pole            | Przeznaczenie                                                             |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Unikalny identyfikator aplikacji — używany przez każde polecenie CLI      |
| `bootstrap`     | Źródłowa lub skompilowana ścieżka pliku bootstrap, względna wobec `cwd` lub bezwzględna |
| `script`        | Ścieżka do klasycznego pliku `main.ts` (starsze aplikacje jednoprocesowe) |
| `enabled`       | `false` pomija aplikację podczas `startAll`                               |
| `critical`      | Awarie przekraczające `maxRestarts` powodują zatrzymanie **demona**       |
| `dependsOn`     | Czeka przed uruchomieniem tej aplikacji, aż te aplikacje zgłoszą stan healthy |
| `env`           | Zmienne środowiskowe na poziomie aplikacji łączone ze środowiskiem procesu (nadpisujące je) |
| `cwd`           | Baza dla ścieżek względnych; automatycznie ustawiana na katalog konfiguracji |
| `restartPolicy` | Nadpisanie `supervision` ekosystemu na poziomie aplikacji (w tym `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) importujące zweryfikowany artefakt wydania producenta |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Skompilowany punkt wejścia, punkt wejścia weryfikacji tylko dla żądań oraz katalog główny granicy instalacji dla aplikacji opartych na wydaniach |
| `startupTimeout`| Maks. liczba ms na uzgodnienie gotowości przed uznaniem za nieudane (domyślnie: `60_000` ms dla procesów potomnych bootstrap, `30_000` ms dla klasycznych aplikacji `script`) |
| `watch`         | Śledzenie plików w trybie dev: string=katalog; pełna konfiguracja; lub `false` |
| `staticCheckoutFiles` | Dokładne, względne wobec `cwd`, śledzone statyczne zasoby przeglądarkowe (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) w klasycznych aplikacjach z `watch: false` kwalifikujących się do `omnitron sdk reattest` tylko z checkoutu |

Wpis ekosystemu opisuje jedną aplikację. Liczbę replik deklaruj na
poszczególnych wpisach procesów w `defineSystem` za pomocą `processes[].instances`; klasyczny
wpis `script` uruchamia jeden proces. Nie ma nadpisania `instances` na poziomie całej
aplikacji. Mnożnik inny niż jedność w istniejącej konfiguracji jest odrzucany przed
zmianami cyklu życia zamiast cichego uruchamiania mniejszej liczby procesów niż żądano.
Zmiana rozmiaru puli w czasie działania używa `omnitron scale <app> <count> --process <pool>` i
nie przepisuje zadeklarowanej topologii.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` zawiera 1–16 unikalnie nazwanych sprawdzeń. `intervalMs` (1–300 sekund,
domyślnie 5 sekund) ogranicza ponowne użycie wyniku; `timeoutMs` (100 ms–10 sekund, domyślnie
3 sekundy) ogranicza każde sprawdzenie HTTP. Sondy HTTP deklarują `url`, opcjonalny pomyślny
`expectedStatus` oraz opcjonalne `expect` z 1–16 dokładnymi polami skalarnymi JSON.
Jedna sonda heartbeat na klasyczną aplikację deklaruje `file` względne wobec `cwd`
oraz `maxAgeMs` (1 sekunda–24 godziny). W tym raporcie łącz wiele sprawdzeń domenowych.
Aplikacje bootstrap zgłaszają wykonaną pracę przez `hooks.onHealthCheck`.
Zobacz [przykłady gotowości i sygnału heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Obserwator systemu plików porównuje całe segmenty ścieżki: `['test']` wyklucza katalog `test`; `['test/**']` nie jest wzorcem glob i nie dopasowuje żadnego segmentu. Domyślne wykluczenia obejmują `node_modules`, `dist`, `.git` oraz katalogi testowe. Zmiany w źródłach rozruchowych korzystają z grafu importów kompilatora, w tym z bibliotek przestrzeni roboczej. Zobacz [przepis deweloperski](./recipes.md), aby poznać oba tryby obserwatora.

Obserwowanie (`watch`) to polityka na poziomie aplikacji w ramach współdzielonego właściciela. Zainstalowane wydania są wykluczone zarówno z obserwatorów, jak i z kompilacji źródeł, nawet gdy inne aplikacje działają w trybie deweloperskim. Ich właściwość `releaseRoot` wyznacza zainstalowaną granicę wykonania; potwierdzenia uruchomienia oraz kontrole integralności nadal uwierzytelniają ich pliki. Nie dodawaj `releaseRoot` do wpisu źródłowego, aby obejść dopuszczanie wydań.

Ustawienie `watch: false` wyłącza automatyczne przebudowywanie i restartowanie dla wpisu źródłowego; jawny restart nadal kompiluje jego bieżące źródła TypeScript. Wyłączenie obserwacji oczekuje na zwolnienie zasobów obserwatora i anuluje zakolejkowane automatyczne restarty. Jej włączenie uzgadnia zmiany wprowadzone w czasie, gdy była wyłączona, bez konieczności wykonywania kolejnej edycji.

Jeśli aplikacja zostanie jawnie przedefiniowana w momencie, gdy restart już ją zatrzymuje, wcześniejsze żądanie restartu zostaje anulowane — dotyczy to również identycznej redefinicji. Aplikacja pozostaje zatrzymana z bieżącą definicją; należy ją zweryfikować i uruchomić jawnie. Samo wyłączenie globalnej obserwacji pozwala już dopuszczonemu restartowi zakończyć działanie, jeśli definicja aplikacji nie uległa zmianie.

Zatrzymanie i wznowienie zainstalowanego stosu zachowuje jego zweryfikowane wydanie niezależnie od tej polityki obserwacji. Gwarancje te wymagają zaktualizowanego właściciela wykonania; aktualizacja samego kontrolera nie może zmienić obserwatora załadowanego już w starszym właścicielu.

### `IStackConfig` {#istackconfig}

Stos wyznacza zakres środowiska w obrębie projektu. Rozruch i automatyczne odzyskiwanie dopuszczają włączone stosy niezależnie: dostępność lokalnego Dockera nie blokuje podłączania zdalnego ani stosów korzystających z zewnętrznej infrastruktury. Błędy provisioningu pozostają przypisane do danego stosu, który ponawia próby z własnym wykładniczym czasem oczekiwania od jednej do piętnastu minut. Działające i zdegradowane stosy pozostają pod nadzorem aplikacji; odzyskiwanie nie restartuje ich hurtowo.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Pole | Efekt |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type` | `local` — pojedynczy host; `remote` — pojedynczy host zdalny; `cluster` — konfiguracja wielowęzłowa |
| `infrastructureOwnership` | `stack` (domyślnie) odpowiada za provisioning i migracje; `controller` to generowana alokacja węzła niebędąca właścicielem; `external` korzysta z jawnie skonfigurowanych istniejących usług |
| `managedOrigin` | Wymagane powiązanie źródłowego projektu/stosu dla alokacji `controller`; nigdy nie jest wnioskowane z nazwy bazowej projektu |
| `watch` | Domyślnie `true` dla zarządzanych aplikacji źródłowych; wyłącz jawnie, gdy jest to wymagane |
| `nodes` | Dla `remote`/`cluster`: lista uczestników `IStackNode` |
| `infrastructure` | Nadpisanie `infrastructure` ekosystemu na poziomie stosu |
| `settings` | Prefiks kontenerów, przesunięcia portów, zmienne środowiskowe, poziom logowania |
| `apps` | `'all'` lub jawna lista — które aplikacje ekosystemu działają w tym stosie |
| `portRange` | Automatyczne przydzielanie portów dla usług stosu w tym zakresie |
| `serviceOverrides` | Nadpisanie zadeklarowanej infrastruktury dla pojedynczej usługi (np. wskazanie zewnętrznego hosta) |
| `capacity` | Opcjonalna konfiguracja `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, opcjonalnie `monthlyCostPerHost`) używana przez `omnitron topology capacity` oraz dopuszczanie wstrzymań podczas wdrożeń kroczących |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff` | Lokalne u odbiorcy wskaźniki zainstalowanych, zweryfikowanych wydań (nigdy nie są przesyłane przez RPC przekazania) |

Tryby niebędące właścicielami dotyczą wyłącznie lokalnych alokacji aplikacji. Zachowują one jawne ustawienia połączeń aplikacji, odrzucają deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślną infrastrukturę ekosystemu, która może należeć do innych stosów. Wykrywanie wymagań nie upoważnia węzła do tworzenia zastępczych usług ani uruchamiania ich migracji. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Każdy zdalny węzeł uruchamia własnego demona omnitron (zwykle jako **slave**). Demon główny koordynuje replikację stanu za pośrednictwem usługi `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Przesunięcia portów pozwalają uruchamiać stosy `dev` i `staging` obok siebie na tym samym hoście:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — polityka restartów {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strategia | Zachowanie |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one` | Restartuje tylko aplikację, która uległa awarii; pozostałe działają dalej |
| `one_for_all` | Restartuje wszystkie aplikacje, gdy jedna ulegnie awarii (atomowy restart stosu) |
| `rest_for_one` | Restartuje aplikację po awarii + każdą aplikację uruchomioną po niej (naprawa kaskadowa) |

Wartości domyślne: `one_for_one` / `5` restartów / okno `60 000` ms / wykładniczy backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Pole | Efekt |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval` | Częstotliwość wykonywania sond (domyślnie 15 s) |
| `healthCheck.timeout` | Limit czasu pojedynczej sondy (domyślnie 5 s) |
| `metrics.interval` | Częstotliwość próbkowania (domyślnie 5 s) |
| `metrics.historyMaxAge` | Okres przechowywania trwałej historii (domyślnie `7d`); Titan waliduje czas trwania. Na zarządzanych masterach z wirtualnymi `storageRoots`, `ControllerMetricsStorage` chroni rezerwy hosta i dostosowuje rytm archiwizacji ([obserwowalność](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention` | Starsze ustawienie liczbowe; nie kontroluje trwałego magazynu |
| `alertSink` | Opcjonalny docelowy punkt dostarczania Netron `{ app, service, method, host? }` dla alertów demona |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` i `maxFiles` ograniczają rozmiar i liczbę zrotowanych **plików** na dysku. `databaseRetentionDays` ogranicza **tabelę** — inny magazyn o innym trybie awarii; zanim ten parametr powstał, tabela nie miała żadnego limitu: na hoście deweloperskim `logs` osiągnęła 13 GB. Dwa tygodnie to wystarczająco długo, by zbadać incydent z weekendu, i wystarczająco krótko, aby tabela przestała zajmować najwięcej miejsca na dysku.

Retencja usuwa wiersze; nie zmniejsza rozmiaru pliku. Postgres zatrzymuje zwolnione strony wewnątrz tabeli i wykorzystuje je ponownie, więc tabela, która była duża, pozostaje duża na dysku — `doctor` zgłasza to osobno jako `db.bloated` i informuje, aby odzyskać przestrzeń za pomocą `VACUUM FULL` lub `pg_repack`. Tabela `logs` znacznie większa niż wynikałoby to z liczby aktywnych wierszy oznacza, że retencja działa, ale miejsce po prostu nie jest zwracane do systemu plików.

Demon wyłącza retencję (**off**), gdy klucz nie występuje w otrzymanej konfiguracji — błędna wartość domyślna wybrana wewnątrz kolektora usuwałaby historię, o której usunięcie nikt nie prosił. Konfiguracje wczytywane w standardowy sposób zawierają powyższą wartość domyślną; konfiguracja złożona ręcznie jej nie zawiera.

Nadpisania dla poszczególnych aplikacji znajdują się w `IAppDefinition.observability.logging` (zobacz `defineSystem` poniżej).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Po skonfigurowaniu Omnitron udostępnia kontener bramy OpenResty/Lua dla każdego stosu — reverse proxy, tryb konserwacji (sterowany z poziomu Redis), ograniczanie szybkości żądań oraz przyszłą obsługę PoW captcha.

## `defineSystem(definition)` — `bootstrap.ts` na poziomie aplikacji {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Pola najwyższego poziomu — `IAppDefinition` {#top-level-fields--iappdefinition}

| Pole             | Typ                                                                                                                                      | Wymagane |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                                 |    ✓     |
| `version`        | `string`                                                                                                                                 |    ✓     |
| `processes`      | `IProcessEntry[]` — musi zawierać ≥ 1 element                                                                                            |    ✓     |
| `requires`       | `IAppRequirements` *(przestarzałe; użyj `omnitronConfig.infrastructure` w `config/default.json`)*                                        |          |
| `auth`           | Konfiguracja menedżera uwierzytelniania / JWT na poziomie aplikacji                                                                      |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                               |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                             |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                   |          |
| `omnitronConfig` | `OmnitronAppConfig` — deklaratywna infrastruktura (baza danych, Redis, S3, niestandardowe usługi)                                        |          |
| `env`            | `Record<string, string>`                                                                                                                 |          |
| `cwd`            | `string`                                                                                                                                 |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                       |          |

### `IProcessEntry` — serce `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Każdy wpis staje się dokładnie jednym procesem potomnym (lub pulą N procesów potomnych, gdy
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### Topologia — międzyprocesowa siatka usług {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron automatycznie wykrywa metadane `@Service`
  z tego procesu i rejestruje proxy w prywatnym kontekście Netron
  aplikacji. Pule wykorzystują równoważenie obciążenia; singletony podążają za
  swoim bieżącym procesem potomnym.
- `access: [...]` — lista nazw usług Netron potrzebnych temu procesowi.
  Bootstrap wstrzykuje proxy do DI pod tokenem
  `createToken('topology:{ServiceName}')`.

Nazwy usług są rozwiązywane w ramach jednego uruchomienia aplikacji. Identyczne
nazwy w innym projekcie lub stosie są niezależne; zduplikowani dostawcy wewnątrz
jednej aplikacji powodują błąd uruchomienia. Zobacz [izolacja usług aplikacji](./topology.md#application-service-isolation).

`access` deklaruje wstrzykiwane proxy procesów równorzędnych. Procesy w jednej
aplikacji współdzielą jej prywatną przestrzeń nazw usług. Nie tworzy to izolacji
na poziomie systemu operacyjnego ani autoryzacji na poziomie metod między tymi procesami.

#### Transporty {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Ustaw `transports.http.port` lub `.websocket.port`, aby udostępnić Netron
na tych protokołach z tego konkretnego procesu.

#### Skalowanie (tryb puli, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

Strategia `auto` wykorzystuje autoskaler `titan-pm` — orkiestrator
dodaje i usuwa workery na podstawie wartości docelowych (domyślnie:
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10` oraz `cooldownPeriod: 30_000`, jeśli zostaną pominięte). `fixed` utrzymuje
zadeklarowaną liczbę `instances` niezależnie od obciążenia.

#### Uwierzytelnianie na poziomie procesu {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` jawnie wyłącza uwierzytelnianie; pominięcie powoduje dziedziczenie
konfiguracji uwierzytelniania aplikacji.

### `OmnitronAppConfig` — deklaratywna infrastruktura (`config/default.json` na poziomie aplikacji) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Znajduje się w `config/default.json` pod kluczem `omnitron` (nie w
`bootstrap.ts`):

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

| Pole              | Typ                                                          |
| ----------------- | ------------------------------------------------------------ |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja otrzymuje własną bazę danych we współdzielonym kontenerze PostgreSQL stosu) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja współdzieli kontener Redis stosu z przypisanym indeksem bazy danych) |
| `s3`              | `boolean \| { bucket?, quota? }`                             |
| `services`        | `{ discovery?, notifications?, pricing? }`                   |
| `infrastructure`  | `Record<string, IServiceRequirement>` — niestandardowe kontenery |

`services` włącza współdzielone możliwości, które demon spina za Ciebie,
zamiast infrastruktury, którą udostępnia:

| Flaga | Co podpina |
| ----- | ---------- |
| `discovery` | Rejestruje aplikację w usłudze wykrywania usług (service discovery) |
| `notifications` | Podłącza aplikację do bazy Redis dla powiadomień |
| `pricing` | Wstrzykuje `pricingRedis` — host, port, hasło oraz **własny indeks bazy danych Redis aplikacji cennika** — dzięki czemu ta aplikacja może odczytywać dane cenowe u źródła zamiast pytać przez RPC |

O istnieniu flagi `pricing` warto wiedzieć: z założenia działa ona między aplikacjami,
indeks bazy danych jest przydzielany przez demona, a nie wpisywany ręcznie, i nic
innego nie daje aplikacji połączenia z Redisem innej aplikacji.

Omnitron odczytuje te ustawienia, uruchamia brakującą infrastrukturę i
wstrzykuje rozwiązane zmienne środowiskowe (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) do aplikacji przy starcie. Aplikacja nigdy nie wpisuje na sztywno
adresów infrastruktury.

→ Pełna dokumentacja: [Infrastruktura](./infrastructure.md).

### Hooki cyklu życia {#lifecycle-hooks}

Hooki (`hooks`) na poziomie aplikacji i procesu mają ten sam kształt:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Hooki na poziomie procesu nadpisują hooki na poziomie aplikacji. W przypadku wpisów modułów klasowych (w tym eksportów nazwanych) `afterCreate(app, RootModule)` otrzymuje dokładnie ten załadowany `ModuleConstructor`, który został przekazany do `Application.create`, dzięki czemu lokalne powiązania workera oraz [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) współdzielą tożsamość klasy bez rozbieżności wynikających z podwójnego bundlowania (brak w przypadku wariantów fabrycznych lub przestrzeni nazw; istniejące jednoargumentowe hooki `afterCreate(app)` zachowują kompatybilność). Używaj `beforeStart` do wstępnej weryfikacji schematu, `prepare` (z `activation: 'after-ready'` w procesach jednoinstancyjnych, zamiast `afterStart`), aby uzależnić aktywację od zweryfikowanej gotowości workera i sond (gdy dowolny proces deklaruje `activation`, domyślny `shutdown.timeout` zmienia się na `15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` do wstępnego wypełniania pamięci podręcznej (cache priming), a `onHealthCheck` do przekazywania niestandardowych testów do sondy kondycji. Zwracaj nazwane `checks` z użytecznymi wartościami `message`: dowolne pola takie jak `details` nie są częścią kontraktu kondycji procesu. Demon zachowuje nazwy testów i komunikaty zarówno dla CLI, jak i dla Console. Zobacz [gotowość domenowa](./diagnostics.md#domain-readiness).

### Niestandardowe trasy {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Niestandardowe trasy działają obok usług udostępnianych przez Netron na tym
samym transporcie HTTP.

## Konfiguracja demona — `IDaemonConfig` (nie konfiguracja projektu) {#daemon-config--idaemonconfig-not-project-config}

Własna konfiguracja demona — ścieżki, porty, rola, klaster, sekrety,
monitor kondycji — **nie** znajduje się w `omnitron.config.ts`. Wartości domyślne
są wbudowane (zobacz [Demon / domyślna konfiguracja](./daemon.md#daemon-configuration)).
Obsługiwane zasady instancji zapisuj w `~/.omnitron/config.json` (lub w wybranym
`OMNITRON_HOME`). Flagi CLI i zmienne środowiskowe nadpisują wyłącznie te ustawienia,
które jawnie udostępniają. Są to ustawienia startowe, a nie mutacje w czasie rzeczywistym.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Trzy dodatkowe ustawienia na poziomie instancji są przechowywane w `SavedDaemonConfig`
(`~/.omnitron/config.json`), a nie bezpośrednio w `IDaemonConfig`: `webapp?: boolean`
(czy automatycznie uruchamiać serwer Console), `releaseStore?: ReleaseStoreConfig`
(magazyn artefaktów zgodny z S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
oraz `storageRoots?: StorageRootPolicy` (lokalne dla instancji identyfikatory systemu plików zapisywane przez
`omnitron storage roots`, początkowo zasilane przez `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` oraz `OMNITRON_STORAGE_SCRATCH_ROOT`, nigdy niełączone
z ustawieniami demona widocznymi przez RPC, a także aktywujące
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) na
zarządzanych masterach po skonfigurowaniu w trybie wirtualnym).

### Polityka kopii zapasowych baz danych {#database-backup-policy}

Scal to pole z istniejącym plikiem `config.json` demona, zachowując jego pozostałe
ustawienia i prywatne uprawnienia pliku:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Wartość jest dodatnią liczbą całkowitą w milisekundach, maksymalnie `86400000` (24 godziny).
Pominięcie ustawia 30 minut. Ten sam limit czasu obejmuje każdy lokalny lub kontenerowy (Docker)
zrzut i przywracanie PostgreSQL, w tym strumienie, kompresję i trwałą publikację pliku.
Nieprawidłowe wartości blokują uruchomienie, zanim RPC kopii zapasowych i harmonogramy staną się
dostępne. Transfery obiektów S3 i archiwa Tor nie korzystają z tego ustawienia.

Wczytaj zmienioną politykę poprzez planowany restart lub zweryfikowaną
[wymianę backendu](./backend-handoff.md). Odczytaj efektywną wartość
`databaseTimeoutMs` oraz ostatni zaplanowany przebieg za pomocą
`omnitron backup schedules --json`. Limit czasu obejmuje czas zapisu
rosnącego archiwum. Po jego przekroczeniu diagnostyka raportuje fazę oraz liczbę
przetworzonych bajtów archiwum. Dla zrzutu gzip liczba ta oznacza bajty skompresowane.
PostgreSQL raportuje postęp nieskompresowanego transferu osobno. Zwiększając ten limit,
upewnij się, że pamięć masowa pomieści całe archiwum. Polecenia SQL wykonane przed
wygaśnięciem czasu przywracania mogą pozostać w bazie danych. Zobacz [kopie zapasowe i przywracanie](./cli.md#backups).

#### Wykluczanie lokalnych baz danych z zaplanowanych zrzutów {#scheduled-database-exclusions}

Źródła wersji 0.4.13 dodają `backups.scheduledDatabaseExclusions` do pliku
`config.json` demona. Ustaw je jako listę dokładnych celów
`project/stack/database`. Wpis wskazujący `project/stack` obejmuje każdą
bazę danych PostgreSQL w tym stosie na tym hoście. Na przykład programista może
wykluczyć odtwarzalny cache oraz środowisko robocze, podczas gdy istniejący
harmonogram godzinowy nadal chroni pozostałe bazy danych.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Pominięta lub pusta lista uwzględnia każdą kwalifikującą się bazę danych. Demon stosuje
politykę przy uruchomieniu do zaplanowanych przebiegów `all`, `full` oraz pojedynczych baz danych.
Kopie zapasowe płaszczyzny sterowania, stanu demona i innych zasobów zachowują swój zwykły zakres.
Po zweryfikowanym restarcie lub wymianie backendu polecenie `omnitron backup schedules --json`
pokazuje wczytane wykluczenia, osiągalne bazy danych, które obejmują, oraz wykluczenia
zarejestrowane przez każdy przebieg. Ręczne tworzenie kopii i przywracanie nadal korzysta z zapisanego źródła
bazy danych. Zaplanowana rotacja zachowuje archiwa należące do wykluczonej bazy danych.
Zachowuje również starsze archiwa, jeśli ich zapisane źródło mogłoby pasować do wykluczenia.
Pozostałe bazy danych zachowują standardową rotację.

## DTO czasu wykonania (zwracane przez RPC) {#runtime-dtos-returned-by-rpc}

Te struktury pojawiają się w wyjściu JSON polecenia `omnitron status` oraz w danych
aplikacji webowej.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Zdefiniowane w `src/config/types.ts` — tam znajdziesz dokładne kształty pól
(`AggregatedHealthDto.apps[name]` zawiera także opcjonalne pole `observedAt`). CLI
i aplikacja webowa korzystają z nich bezpośrednio przez typowanego klienta `DaemonClient`.

## Walidacja {#validation}

`defineSystem()` wykonuje walidację synchronicznie podczas ładowania modułu za pomocą `validateProcessTopology`
(eksportowanej również z `@omnitron-dev/omnitron` oraz `@omnitron-dev/omnitron/config`):

| Sprawdzenie                                   | Rzucany wyjątek                                 |
| --------------------------------------------- | ----------------------------------------------- |
| Brak pola `name` lub wartość niebędąca ciągiem znaków | `DefineSystemError`                             |
| Pusta tablica `processes`                     | `DefineSystemError('At least one process must be defined')` |
| Deskryptory procesów niebędące zwykłymi obiektami lub niewyliczalne | `DefineSystemError` (`validateProcessTopology`) |
| Proces bez pola `name`                        | `DefineSystemError('Every process must have a name')` |
| Proces bez pola `module`                      | `DefineSystemError('Process X must have a module path')` |
| Zduplikowana nazwa procesu                    | `DefineSystemError('Duplicate process name X')` |
| Port HTTP niebędący liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket niebędący liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Stały port HTTP/WS przy `instances > 1` lub nakładających się adresach powiązania (`0.0.0.0`, `[::]`, kanonikalizowany IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Nieprawidłowe granice autoskalowania (muszą spełniać `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` z `instances > 1`, brakiem `hooks.prepare` lub w połączeniu z `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` w procesie bez portu HTTP/WS lub z nieserializowalną polityką | `DefineSystemError` (`validateRateLimits`) |

Nieprawidłowe konfiguracje kończą się błędem na etapie `import('bootstrap.js')` — demon
zgłasza błąd i oznacza aplikację jako `errored`.

## Zachowanie loadera {#loader-behaviour}

`loadEcosystemConfig(cwd)` w `loader.ts` sprawdza obecność `omnitron.config.ts`,
`omnitron.config.js` oraz `omnitron.config.mjs` **bezpośrednio w katalogu `cwd`** — nie
przeszukuje katalogów nadrzędnych. Podczas uruchamiania `omnitron up` kolejność wyszukiwania sprawdza:

1. Jawnie podaną flagę `--config <path>`.
2. Jawnie podaną flagę `--project <name>` w rejestrze projektów.
3. Zarejestrowany projekt pasujący do `cwd` (`omnitron.config.ts` bezpośrednio w `cwd`).
4. Pierwszy zarejestrowany projekt, a następnie `loadEcosystemConfig(cwd)`.

Zdefiniowane przez użytkownika stosy zapisane w `omnitron.stacks.json` w katalogu projektu są
scalone pod deklaracjami z `omnitron.config.ts` (`config.stacks` ma
pierwszeństwo w przypadku kolizji nazw). `@omnitron-dev/omnitron/config` eksportuje również
`createOmnitronConfigSchema(z)` (walidator Zod dla bloku `omnitron` w
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` oraz `DAEMON_SERVICE_ID`.

Pole `cwd` w `IEcosystemAppEntry` jest automatycznie ustawiane na katalog
konfiguracji, która zadeklarowała aplikację — ścieżki względne wewnątrz wpisu
aplikacji są rozwiązywane względem katalogu głównego projektu, a nie katalogu roboczego
demona. Ręczne nadpisywanie jest rzadko potrzebne.

## Zalecana struktura {#recommended-layout}

:::filetree{title="moje-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — skompilowany artefakt
  - `ingest/`
- `infra/`
  - `nginx/` — konfiguracje bramy (wskazywane przez ecosystem.gateway)
- `package.json`
:::

## Antywzorce {#anti-patterns}

- **Umieszczanie sekretów w `omnitron.config.ts`.** Plik jest
  commitowany do repozytorium. Używaj `omnitron secret set` i odczytuj je przez `process.env`
  wewnątrz aplikacji.
- **Mieszanie `bootstrap` i `script` w tej samej aplikacji.** Wybierz jedną opcję:
  `bootstrap` dla nowego kodu, `script` wyłącznie dla starszych aplikacji
  klasycznych.
- **Wpisywanie numerów portów na sztywno między stosami.** Używaj `portOffsets`, aby
  środowiska dev i staging mogły współistnieć na jednym hoście.
- **`instances > 1` bez `topology.expose`.** Workery w puli
  są niewidoczne dla sąsiednich procesów bez `expose`. Dodaj tę konfigurację albo
  zrezygnuj z puli.
- **`critical: true` wszędzie.** Wówczas każda wyczerpana pętla restartów oznacza
  aplikację jako `crashed` i eskaluje jej nadzorcę (wycofując równorzędne procesy potomne w trybie
  `one_for_all` / `rest_for_one`, bez zatrzymywania demona ani niepowiązanych
  aplikacji). Zarezerwuj `critical` dla procesów lub aplikacji, których brak rzeczywiście
  unieważnia działanie całego stosu.
- **Ręczne edytowanie `config/default.json` w celu dodania infrastruktury**
  zamiast korzystania z `OmnitronAppConfig`. Schemat jest
  walidowany — podejście deklaratywne jest właściwą drogą.

## Polityka interaktywnego SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` akceptuje pola `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` oraz `disconnectTimeoutMs` podczas programowego tworzenia lub uruchamiania demona (`DaemonStartOptions`). Nie są one odczytywane z `omnitron.config.ts`. Zobacz [tabelę polityki SSH i wartości domyślne](./terminal.md#session-lifetime-and-limits).


## Eksporty przestrzeni plików {#file-workspace-exports}

Sekcja `files` w `~/.omnitron/config.json` konfiguruje dostęp administratora do plików na danym węźle; nie jest to ustawienie ekosystemu projektu. Pominięcie jej udostępnia system plików `/` w ramach uprawnień systemowych demona. Ustaw `enabled: false` lub `roots: []`, aby wyłączyć eksporty. Jawna tablica `roots` zastępuje wartość domyślną wpisami `{ id, label, path, readOnly?, protectedPaths? }` (do 128 ścieżek chronionych względem katalogu głównego na każdy wpis root). Zobacz [Przestrzeń plików](./files.md#configure-access-per-node), aby poznać przykłady konfiguracji i ograniczenia.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — czym sterują te konfiguracje
- [Demon](./daemon.md) — własna konfiguracja i cykl życia
- [Orkiestrator](./orchestrator.md) — w co przekształca się `defineSystem`
  podczas uruchomienia
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig`
- [CLI](./cli.md) — polecenia odczytujące tę konfigurację
