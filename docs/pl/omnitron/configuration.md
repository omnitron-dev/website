---
sidebar_position: 7
id: "pl/omnitron/configuration"
slug: "/pl/docs/omnitron/configuration"
title: "Konfiguracja"
description: "Wszystkie pola omnitron.config.ts, defineEcosystem() oraz defineSystem()."
locale: "pl"
canonicalId: "omnitron/configuration"
canonicalSha256: "ac354c24f860d744"
---

# Konfiguracja {#configuration}

Jedno repozytorium to jeden [projekt z wieloma stosami](./projects.md). Użyj konfiguracji głównej dla współdzielonych definicji aplikacji; dodatkowe konfiguracje mogą dodawać nazwane stosy bez tworzenia kolejnych projektów.

Omnitron jest sterowany przez dwa pliki:

| Plik | Przeznaczenie | Importy |
| ---- | ------------- | ------- |
| `omnitron.config.ts` (katalog główny repo) | **Ekosystem** — jakie aplikacje istnieją, stosy, infrastruktura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (na aplikację) | **System** — jakie procesy uruchamia aplikacja | `defineSystem({ ... })` |

Ekosystem eksportuje dane lub fabrykę jako `default`; plik bootstrap eksportuje definicję swojego systemu. Loader ekosystemu sprawdza wybrany katalog projektu pod kątem pliku `omnitron.config.ts`, następnie `.js`, a potem `.mjs`. Jawny plik można wskazać za pomocą `loadEcosystemConfigFile`. Demon odczytuje plik bootstrap każdej aplikacji podczas uruchamiania.

Zweryfikowano względem `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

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

Nadzorca (supervisor), monitoring i logowanie używają wartości domyślnych, gdy ich sekcje konfiguracyjne zostaną pominięte.

### Fabryki i świeże odczyty konfiguracji {#factories-and-fresh-configuration-reads}

Asynchroniczna fabryka pozwala oddzielić dane wejściowe budowania od sekretów czasu wykonania:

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

`runtime` jest fazą domyślną. Zwykły konstruktor wydań dostarcza wartość `release`; nie musi odczytywać tokena z przykładu. Wybrana aplikacja w przykładzie nadal musi deklarować plik bootstrap, skrypt lub dokładne odwołanie do wydania. Dane wejściowe budowania oraz zaimportowane rejestracje uczestniczą w procesie [dopuszczenia źródeł](./releases.md).

Każdy odczyt ewaluuje rzeczywisty plik oraz jego pełny natywny graf importów w nowym, krótkotrwałym procesie. Zmiana importu przechodniego zaczyna działać przy następnym przeładowaniu; pamięć podręczna ESM ani CommonJS z wcześniejszego wyboru nie jest zachowywana. TypeScript, `import.meta.url`, `createRequire`, katalog roboczy wywołania oraz bieżące środowisko zachowują swoje normalne znaczenie. Względne ścieżki aplikacji są następnie zakotwiczane względem katalogu konfiguracji; jawna ścieżka bezwzględna `cwd` jest zachowywana.

Fabryka zwraca zwykłe obiekty deklaratywne, tablice oraz skończone wartości prymitywne. Opcjonalne wartości `undefined` są zachowywane. Funkcje wewnątrz wyniku, akcesory, instancje klas, cykle, symbole oraz wartości bigint są odrzucane, a nie po cichu usuwane czy konwertowane. Wykonywalne hooki cyklu życia umieszczaj w `defineSystem`, a nie w wyniku ekosystemu. Fabryka nie może uruchamiać usług ani polegać na modyfikacji `process.env` kontrolera: jej proces kończy działanie po odczycie. Konfiguracja pozostaje zaufanym kodem wykonywalnym z dostępem do systemu plików i sieci; ta izolacja kontroluje świeżość i czas życia, a nie uprawnienia.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ma domyślną wartość 60 sekund i akceptuje dodatnią wartość do dziesięciu minut. Odczyty definicji i ekosystemu korzystają z tego samego cyklu życia procesu potomnego: wywołujący czeka na wynik i zakończenie procesu, przekroczenie limitu czasu zabija proces odczytujący, a rozłączenie procesu nadrzędnego kończy oczekujący odczyt asynchroniczny. Wyjście jest prywatne i ograniczone do 1 MiB; zwracane dane są ograniczone do 16 MiB. Błędy zachowują ograniczoną co do rozmiaru przyczynę i powód z zanonimizowanymi poświadczeniami. Wyjście z importów nie zanieczyszcza formatu JSON CLI.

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
| `bootstrap`     | Źródłowa lub skompilowana ścieżka bootstrap, względna względem `cwd` lub bezwzględna |
| `script`        | Ścieżka do klasycznego pliku `main.ts` (starsze aplikacje jednoprocesowe) |
| `enabled`       | `false` pomija aplikację podczas `startAll`                               |
| `critical`      | Awaria przekraczająca `maxRestarts` zatrzymuje **demona**                 |
| `dependsOn`     | Czeka, aż te aplikacje zgłoszą stan zdrowy (healthy) przed uruchomieniem tej aplikacji |
| `env`           | Zmienne środowiskowe poziomu aplikacji nadpisujące środowisko procesu     |
| `cwd`           | Baza dla ścieżek względnych; automatycznie ustawiana na katalog konfiguracji |
| `restartPolicy` | Nadpisanie `supervision` ekosystemu na poziomie aplikacji (w tym `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) importujące zweryfikowany artefakt wydania producenta |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Skompilowany punkt wejścia, punkt wejścia weryfikacji wyłącznie żądań (request-only) oraz zainstalowany katalog główny granicy dla aplikacji opartych na wydaniach |
| `startupTimeout`| Maksymalny czas (w ms) na uzgodnienie gotowości przed uznaniem startu za nieudany (domyślnie: `60_000` ms dla procesów potomnych bootstrap, `30_000` ms dla klasycznych aplikacji `script`) |
| `watch`         | Obserwowanie plików w trybie deweloperskim: string=katalog; pełna konfiguracja; lub `false` |
| `staticCheckoutFiles` | Dokładne śledzone statyczne zasoby przeglądarkowe względne względem `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) w klasycznych aplikacjach z `watch: false`, kwalifikujące się do `omnitron sdk reattest` tylko dla checkoutu |

Wpis ekosystemu opisuje jedną aplikację. Liczbę replik deklaruje się w poszczególnych wpisach procesów w `defineSystem` za pomocą `processes[].instances`; klasyczny wpis `script` uruchamia jeden proces. Nie istnieje nadpisanie `instances` na poziomie całej aplikacji. Mnożnik różny od jedności w istniejącej konfiguracji jest odrzucany przed zmianami cyklu życia zamiast po cichu uruchamiać mniej procesów niż zażądano. Zmiana rozmiaru puli w czasie wykonania używa `omnitron scale <app> <count> --process <pool>` i nie przepisuje zadeklarowanej topologii.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` zawiera od 1 do 16 unikalnie nazwanych kontroli. `intervalMs` (1–300 sekund, domyślnie 5 sekund) ogranicza ponowne użycie wyniku; `timeoutMs` (100 ms–10 sekund, domyślnie 3 sekundy) ogranicza czas każdej kontroli HTTP. Sondy HTTP deklarują `url`, opcjonalny kod sukcesu `expectedStatus` oraz opcjonalne `expect` z 1–16 dokładnymi polami skalarnymi JSON. Jedna sonda heartbeat na klasyczną aplikację deklaruje `file` względem `cwd` oraz `maxAgeMs` (1 sekunda–24 godziny). Połącz wiele kontroli domenowych w tym raporcie. Aplikacje bootstrap zgłaszają ukończoną pracę poprzez `hooks.onHealthCheck`. Zobacz [przykłady gotowości i sygnałów heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Obserwator systemu plików porównuje całe segmenty ścieżki: `['test']` wyklucza katalog
testowy; `['test/**']` nie jest wzorcem glob i nie dopasowuje żadnego segmentu. Wartości domyślne obejmują
`node_modules`, `dist`, `.git` oraz katalogi testowe. Zmiany w źródłach rozruchowych wykorzystują
graf importów kompilatora, w tym biblioteki przestrzeni roboczej. Zobacz oba tryby obserwatora w
[recepturze deweloperskiej](./recipes.md).

Obserwacja (`watch`) jest polityką aplikacji w ramach współdzielonego właściciela. Zainstalowane wydania są
wykluczone zarówno z obserwatorów, jak i z kompilacji źródeł, nawet gdy inne aplikacje
korzystają z trybu deweloperskiego. Ich `releaseRoot` wyznacza granicę wykonania zainstalowanego wydania;
potwierdzenia uruchomienia i weryfikacje integralności nadal uwierzytelniają jego pliki. Nie dodawaj
`releaseRoot` do wpisu źródłowego, aby ominąć procedurę dopuszczania wydań.

`watch: false` wyłącza automatyczne przebudowywanie i restartowanie dla wpisu źródłowego;
jawny restart nadal kompiluje jego bieżące źródła TypeScript. Wyłączenie obserwacji
oczekuje na zwolnienie obserwatora i anuluje zakolejkowane automatyczne restarty. Jej włączenie
uzgadnia zmiany wprowadzone w czasie, gdy była wyłączona, bez konieczności wykonywania kolejnej edycji.

Jeśli aplikacja zostanie jawnie przedefiniowana w momencie, gdy restart jest już na etapie jej zatrzymywania,
wcześniejsze żądanie restartu zostaje anulowane, w tym w przypadku identycznej redefinicji.
Aplikacja pozostaje zatrzymana ze swoją bieżącą definicją; zweryfikuj ją i uruchom
jawnie. Samo wyłączenie globalnej obserwacji pozwala już przyjętemu restartowi
dokończyć działanie, gdy definicja aplikacji nie uległa zmianie.

Zatrzymanie i wznowienie zainstalowanego stosu zachowuje jego zweryfikowane wydanie niezależnie
od tej polityki obserwacji. Gwarancje te wymagają zaktualizowanego właściciela wykonania; aktualizacja
samego kontrolera nie może zmienić obserwatora załadowanego już w starszym właścicielu.

### `IStackConfig` {#istackconfig}

Stos wyznacza zakres środowiska w obrębie projektu. Rozruch i automatyczne odzyskiwanie
dopuszczają włączone stosy niezależnie: dostępność lokalnego Dockera nie blokuje
dołączania zdalnego ani stosów korzystających z infrastruktury zewnętrznej. Błędy aprowizacji
pozostają przypisane do danego stosu, który ponawia próby z własnym wykładniczym
opóźnieniem od jednej do piętnastu minut. Działające oraz zdegradowane stosy pozostają pod
nadzorem aplikacji; odzyskiwanie nie restartuje ich hurtowo.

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

| Pole              | Efekt                                                                               |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — pojedynczy host; `remote` — pojedynczy host zdalny; `cluster` — układ wielowęzłowy |
| `infrastructureOwnership` | `stack` (domyślnie) zarządza aprowizacją i migracjami; `controller` to wygenerowana alokacja węzła niebędącego właścicielem; `external` korzysta z jawnie skonfigurowanych istniejących usług |
| `managedOrigin`   | Wymagane powiązanie ze źródłowym projektem/stosem dla alokacji `controller`; nigdy nie jest wnioskowane z nazwy bazowej projektu |
| `watch`           | Domyślnie `true` dla zarządzanych aplikacji źródłowych; wyłącz jawnie w razie potrzeby |
| `nodes`           | Dla `remote`/`cluster`: lista uczestników `IStackNode`                             |
| `infrastructure`  | Nadpisanie `infrastructure` ekosystemu na poziomie stosu                            |
| `settings`        | Prefiks kontenerów, przesunięcia portów, zmienne `env`, poziom logowania            |
| `apps`            | `'all'` lub jawna lista — które aplikacje ekosystemu działają w tym stosie          |
| `portRange`       | Automatyczna alokacja portów dla usług stosu w tym zakresie                         |
| `serviceOverrides`| Nadpisanie zadeklarowanej infrastruktury dla poszczególnych usług (wskazanie zewnętrznego hosta itp.) |
| `capacity`        | Opcjonalna konfiguracja `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, opcjonalnie `monthlyCostPerHost`) używana przez `omnitron topology capacity` oraz bramkę wstrzymywania wdrożeń kroczących |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Lokalne dla odbiorcy wskaźniki zweryfikowanej instalacji wydania (nigdy nie są przekazywane przez RPC przekazania) |

Tryby niebędące właścicielem mają zastosowanie wyłącznie do lokalnych alokacji aplikacji. Zachowują one jawne ustawienia połączeń aplikacji, odrzucają deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślne ustawienia infrastruktury ekosystemu, które mogą należeć do innych stosów. Wykrywanie wymagań nie upoważnia węzła do tworzenia usług zastępczych ani uruchamiania ich migracji. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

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

Każdy węzeł zdalny uruchamia własnego demona omnitron (zazwyczaj jako
**slave**). Główny demon (master) koordynuje replikację stanu za pośrednictwem
usługi `OmnitronSync`.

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

Przesunięcia portów pozwalają uruchamiać stosy `dev` i `staging` równolegle
na tym samym hoście:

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

| Strategia       | Zachowanie                                                         |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Restartuje wyłącznie aplikację, która uległa awarii; pozostałe działają dalej |
| `one_for_all`   | Restartuje wszystkie aplikacje, gdy jedna ulegnie awarii (atomowy restart stosu) |
| `rest_for_one`  | Restartuje aplikację, która uległa awarii, oraz każdą aplikację uruchomioną po niej (naprawa kaskadowa) |

Wartości domyślne: `one_for_one` / `5` restartów / okno `60 000` ms /
wykładnicze opóźnienie `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Pole                      | Efekt                                           |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Częstotliwość wykonywania sond (domyślnie 15 s) |
| `healthCheck.timeout`     | Limit czasu pojedynczej sondy (domyślnie 5 s)   |
| `metrics.interval`        | Częstotliwość próbkowania (domyślnie 5 s)       |
| `metrics.historyMaxAge`   | Okres trwałego przechowywania historii (domyślnie `7d`); Titan waliduje ten czas trwania. Na zarządzanych węzłach głównych (master) z wirtualnymi `storageRoots`, `ControllerMetricsStorage` chroni rezerwy hosta i dostosowuje rytm archiwizacji ([obserwowalność](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Starsze ustawienie numeryczne; nie steruje trwałym magazynem |
| `alertSink`               | Opcjonalny cel dostarczania Netron `{ app, service, method, host? }` dla alertów demona |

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

`maxSize` i `maxFiles` ograniczają zrotowane **pliki** na dysku.
`databaseRetentionDays` ogranicza **tabelę** — to inny magazyn o innym
trybie awarii i dopóki to ustawienie nie istniało, tabela nie miała żadnego limitu:
host deweloperski osiągnął 13 GB w tabeli `logs`. Dwa tygodnie to wystarczająco długo, aby
zbadać incydent z weekendu, i wystarczająco krótko, aby tabela przestała
być największym obiektem na dysku.

Retencja usuwa wiersze; nie zmniejsza rozmiaru pliku. Postgres zachowuje zwolnione
strony wewnątrz tabeli i wykorzystuje je ponownie, więc tabela, która była duża, pozostaje
duża na dysku — `doctor` zgłasza to osobno jako `db.bloated` i informuje, aby
odzyskać miejsce za pomocą `VACUUM FULL` lub `pg_repack`. Tabela `logs` znacznie większa niż
liczba jej aktywnych wierszy oznacza, że retencja działa, a miejsce po prostu nie jest
zwracane do systemu.

Demon wyłącza retencję (**off**), gdy klucza brakuje w otrzymywanej przez niego konfiguracji —
błędna wartość domyślna wybrana wewnątrz kolektora usuwałaby historię,
o której usunięcie nikt nie prosił. Konfiguracje ładowane w standardowy sposób zawierają powyższą
wartość domyślną; konfiguracja złożona ręcznie już nie.

Nadpisania dla poszczególnych aplikacji znajdują się w `IAppDefinition.observability.logging`
(zobacz `defineSystem` poniżej).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Po skonfigurowaniu Omnitron aprowizuje kontener bramy OpenResty/Lua
dla każdego stosu — odwrotne proxy, tryb konserwacji (sterowany
z Redisa), ograniczanie przepustowości, a w przyszłości captcha PoW.

## `defineSystem(definition)` — plik `bootstrap.ts` aplikacji {#definesystemdefinition--per-app-bootstrapts}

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

| Pole             | Typ                                                                                                                                    | Wymagane |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                               |    ✓     |
| `version`        | `string`                                                                                                                               |    ✓     |
| `processes`      | `IProcessEntry[]` — musi zawierać ≥ 1                                                                                                  |    ✓     |
| `requires`       | `IAppRequirements` *(przestarzałe; użyj `omnitronConfig.infrastructure` w `config/default.json`)*                                      |          |
| `auth`           | Menedżer uwierzytelniania / konfiguracja JWT na poziomie aplikacji                                                                     |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                             |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                           |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                 |          |
| `omnitronConfig` | `OmnitronAppConfig` — deklaratywna infrastruktura (baza danych, Redis, S3, usługi niestandardowe)                                       |          |
| `env`            | `Record<string, string>`                                                                                                               |          |
| `cwd`            | `string`                                                                                                                               |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                     |          |

### `IProcessEntry` — serce `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Każdy wpis tworzy dokładnie jeden proces potomny (lub pulę N procesów, gdy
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
  w tym procesie i rejestruje proxy w prywatnym kontekście Netron
  aplikacji. Pule korzystają z równoważonego obciążeniowo rozsyłania wywołań;
  singletony podążają za swoim bieżącym procesem potomnym.
- `access: [...]` — lista nazw usług Netron wymaganych przez ten proces.
  Bootstrap wstrzykuje proxy do DI pod tokenem
  `createToken('topology:{ServiceName}')`.

Nazwy usług są rozwiązywane w obrębie jednego uruchomienia aplikacji. Identyczne
nazwy w innym projekcie lub stosie są niezależne; zduplikowani dostawcy w ramach
jednej aplikacji powodują błąd uruchomienia. Zobacz
[izolacja usług aplikacji](./topology.md#application-service-isolation).

`access` deklaruje wstrzykiwane proxy sąsiednich procesów. Procesy w jednej
aplikacji współdzielą jej prywatną przestrzeń nazw usług. Nie tworzy to izolacji
na poziomie systemu operacyjnego ani autoryzacji na poziomie poszczególnych
metod między tymi procesami.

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

Ustaw `transports.http.port` lub `.websocket.port`, aby wystawić Netron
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
dodaje lub usuwa workery na podstawie docelowych progów (domyślnie
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10` oraz `cooldownPeriod: 30_000`, gdy pominięto). Strategia
`fixed` utrzymuje zadeklarowaną liczbę `instances` niezależnie od obciążenia.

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

`auth: false` jawnie wyłącza uwierzytelnianie; pominięcie tego pola dziedziczy
konfigurację uwierzytelniania aplikacji.

### `OmnitronAppConfig` — deklaratywna infrastruktura (plik `config/default.json` aplikacji) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Znajduje się w pliku `config/default.json` pod kluczem `omnitron` (nie w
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
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja współdzieli kontener Redis stosu z przydzielonym indeksem bazy danych) |
| `s3`              | `boolean \| { bucket?, quota? }`                             |
| `services`        | `{ discovery?, notifications?, pricing? }`                   |
| `infrastructure`  | `Record<string, IServiceRequirement>` — niestandardowe kontenery |

`services` włącza współdzielone możliwości automatycznie spinane przez demona,
a nie infrastrukturę przez niego prowizjonowaną:

| Flaga | Co spina |
| ---- | ------------- |
| `discovery` | Rejestruje aplikację w usłudze wykrywania usług |
| `notifications` | Łączy aplikację z bazą danych Redis dla powiadomień |
| `pricing` | Wstrzykuje `pricingRedis` — host, port, hasło oraz **własny indeks bazy danych Redis aplikacji wyceny (`pricing`)** — dzięki czemu aplikacja może odczytywać dane cenowe bezpośrednio u źródła zamiast odpytywać przez RPC |

O fladze `pricing` warto wiedzieć: z założenia działa między aplikacjami,
indeks bazy danych jest przydzielany przez demona zamiast wpisywany ręcznie,
i nic innego nie daje aplikacji połączenia do Redisa innej aplikacji.

Omnitron odczytuje te ustawienia, uruchamia brakującą infrastrukturę
i wstrzykuje rozwiązane zmienne środowiskowe (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) do aplikacji przy starcie. Aplikacja nigdy nie wpisuje na sztywno
adresów infrastruktury.

→ Pełna dokumentacja: [Infrastruktura](./infrastructure.md).

### Hooki cyklu życia {#lifecycle-hooks}

Hooki na poziomie aplikacji i procesu mają tę samą strukturę:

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

Hooki na poziomie procesu nadpisują hooki na poziomie aplikacji. W przypadku
wpisów modułów klasowych (w tym nazwanych eksportów),
`afterCreate(app, RootModule)` otrzymuje dokładnie załadowany `ModuleConstructor`
przekazany do `Application.create`, dzięki czemu wiązania lokalne workera oraz
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
współdzielą tożsamość klasy bez rozbieżności wynikających z podwójnego
bundlowania (nieobecne w przypadku fabryk lub przestrzeni nazw jako fallbacków;
istniejące jednoargumentowe hooki `afterCreate(app)` zachowują kompatybilność).
Użyj `beforeStart` do weryfikacji poprawności schematu, `prepare` (z
`activation: 'after-ready'` w procesach jednoinstancyjnych, zamiast
`afterStart`), aby uzależnić aktywację od zweryfikowanej gotowości workera i
sondy gotowości (gdy dowolny proces deklaruje `activation`, domyślny
`shutdown.timeout` zmienia się na `15_000` ms / `PREPARED_SHUTDOWN_MS`),
`afterStart` do wstępnego zapełnienia pamięci podręcznej, a `onHealthCheck` do
wystawienia niestandardowych sprawdzeń dla sondy zdrowia. Zwracaj nazwane
elementy `checks` z czytelnymi wartościami `message` opisującymi działanie:
dowolne pola, takie jak `details`, nie są częścią kontraktu kondycji procesu.
Demon zachowuje nazwy sprawdzeń i komunikaty zarówno dla CLI, jak i Console.
Zobacz [gotowość domenowa](./diagnostics.md#domain-readiness).

### Trasy niestandardowe {#custom-routes}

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

Trasy niestandardowe działają równolegle z usługami wystawionymi przez Netron
na tym samym transporcie HTTP.

## Konfiguracja demona — `IDaemonConfig` (nie konfiguracja projektu) {#daemon-config--idaemonconfig-not-project-config}

Własna konfiguracja demona — ścieżki, porty, rola, klaster, sekrety, monitor
kondycji — **nie** znajduje się w `omnitron.config.ts`. Wartości domyślne są
wbudowane (zobacz [Demon / domyślna konfiguracja](./daemon.md#daemon-configuration)).
Obsługiwane polityki instancji utrwalaj w `~/.omnitron/config.json` (lub w
wybranym katalogu `OMNITRON_HOME`). Flagi CLI i zmienne środowiskowe nadpisują
wyłącznie te ustawienia, które jawnie udostępniają. Są to ustawienia startowe,
a nie modyfikacje w locie.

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

Trzy dodatkowe ustawienia na poziomie instancji są przechowywane w
`SavedDaemonConfig` (`~/.omnitron/config.json`) zamiast bezpośrednio w
`IDaemonConfig`: `webapp?: boolean` (czy automatycznie uruchamiać serwer
Console), `releaseStore?: ReleaseStoreConfig` (magazyn artefaktów
kompatybilny z S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
oraz `storageRoots?: StorageRootPolicy` (lokalne dla instancji tożsamości
systemów plików zapisywane przez `omnitron storage roots`, możliwe do wstępnego
zainicjowania przez `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` oraz `OMNITRON_STORAGE_SCRATCH_ROOT`, nigdy
nie łączone z ustawieniami demona widocznymi przez RPC, a także aktywujące
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
na zarządzanych węzłach głównych przy konfiguracji w trybie wirtualnym).

### Polityka kopii zapasowych baz danych {#database-backup-policy}

Scal to pole z istniejącym plikiem `config.json` demona, zachowując
pozostałe ustawienia oraz prywatne uprawnienia pliku:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Wartość jest dodatnią liczbą całkowitą w milisekundach, wynoszącą maksymalnie
`86400000` (24 godziny). Pominięcie oznacza 30 minut. Ten sam limit czasowy
obejmuje każdy lokalny lub kontenerowy (Docker) zrzut i przywracanie
PostgreSQL, w tym strumienie, kompresję oraz trwałą publikację plików.
Nieprawidłowe wartości blokują uruchomienie, zanim staną się dostępne RPC
i harmonogramy kopii zapasowych. Transfery obiektów S3 oraz archiwa Tor nie
korzystają z tego ustawienia.

Załaduj zmienioną politykę poprzez planowy restart lub zweryfikowaną
[wymianę backendu](./backend-handoff.md). Odczytaj obowiązującą wartość
`databaseTimeoutMs` oraz ostatni zaplanowany przebieg za pomocą
`omnitron backup schedules --json`. Limit czasu obejmuje czas spędzony na
zapisywaniu rosnącego archiwum. Po wygaśnięciu diagnostyka raportuje etap oraz
liczbę przetworzonych bajtów archiwum. W przypadku zrzutu gzip liczba ta oznacza
skompresowane bajty. PostgreSQL raportuje postęp nieskompresowanego transferu
oddzielnie. Zwiększając limit czasu, upewnij się, że pamięć masowa ma
wystarczająco miejsca na całe archiwum. Polecenia SQL zastosowane przed
wygaśnięciem przywracania mogą pozostać w bazie danych. Zobacz
[kopia zapasowa i przywracanie](./cli.md#backups).

#### Wykluczanie lokalnych baz danych z zaplanowanych zrzutów {#scheduled-database-exclusions}

Wersja źródłowa 0.4.13 dodaje `backups.scheduledDatabaseExclusions` do pliku
`config.json` demona. Ustaw je jako listę dokładnych celów
`project/stack/database`. Wpis wskazujący `project/stack` obejmuje każdą bazę
danych PostgreSQL w tym stosie na tym hoście. Na przykład programista może
wykluczyć odtwarzalną pamięć podręczną oraz środowisko robocze (scratch),
podczas gdy istniejący harmonogram godzinowy nadal chroni pozostałe bazy
danych.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Pominięta lub pusta lista uwzględnia każdą kwalifikującą się bazę danych. Demon
stosuje tę politykę przy uruchomieniu dla zaplanowanych przebiegów `all`, `full`
oraz pojedynczych baz danych. Kopie zapasowe płaszczyzny sterowania, stanu
demona i innych zasobów zachowują swój standardowy zakres. Po zweryfikowanym
restarcie lub wymianie backendu polecenie `omnitron backup schedules --json`
pokazuje załadowane wykluczenia, osiągalne bazy danych, które obejmują, oraz
wykluczenia zarejestrowane przez każdy przebieg. Ręczne tworzenie i
przywracanie kopii zapasowych nadal korzysta z zapisanego pochodzenia bazy
danych. Zaplanowana rotacja zachowuje archiwa należące do wykluczonej bazy
danych. Zachowuje także starsze archiwa, gdy ich zapisane pochodzenie mogłoby
pasować do wykluczenia. Pozostałe bazy danych utrzymują swoją normalną rotację.

## DTO czasu wykonania (zwracane przez RPC) {#runtime-dtos-returned-by-rpc}

Te struktury pojawiają się w wyjściu JSON polecenia `omnitron status` oraz w
danych aplikacji webowej.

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

Zdefiniowane w `src/config/types.ts` — dokładne kształty pól znajdują się
w tym pliku (`AggregatedHealthDto.apps[name]` zawiera także opcjonalne pole
`observedAt`). CLI oraz aplikacja webowa korzystają z nich bezpośrednio poprzez
typowany `DaemonClient`.

## Walidacja {#validation}

`defineSystem()` wykonuje synchroniczną walidację podczas ładowania modułu za pomocą `validateProcessTopology`
(eksportowanej również z `@omnitron-dev/omnitron` oraz `@omnitron-dev/omnitron/config`):

| Sprawdzenie                                   | Rzuca wyjątek                                   |
| --------------------------------------------- | ----------------------------------------------- |
| Brak `name` lub wartość nie jest typu string  | `DefineSystemError`                             |
| Pusta tablica `processes`                     | `DefineSystemError('At least one process must be defined')` |
| Nieproste lub nieenumerowalne deskryptory procesów | `DefineSystemError` (`validateProcessTopology`) |
| Proces bez `name`                             | `DefineSystemError('Every process must have a name')` |
| Proces bez `module`                           | `DefineSystemError('Process X must have a module path')` |
| Zduplikowana nazwa procesu                    | `DefineSystemError('Duplicate process name X')` |
| Port HTTP nie jest liczbą całkowitą 1–65535   | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket nie jest liczbą całkowitą 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Stały port HTTP/WS przy `instances > 1` lub nakładające się adresy powiązania (`0.0.0.0`, `[::]`, kanoniczny IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Nieprawidłowe granice autoskalowania (muszą spełniać warunek `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` przy `instances > 1`, braku `hooks.prepare` lub połączeniu z `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` dla procesu bez portu HTTP/WS lub nieserializowalna polityka | `DefineSystemError` (`validateRateLimits`) |

Nieprawidłowe konfiguracje kończą się błędem na etapie `import('bootstrap.js')` — demon
ujawnia błąd i oznacza aplikację jako `errored`.

## Zachowanie loadera {#loader-behaviour}

`loadEcosystemConfig(cwd)` w `loader.ts` sprawdza `omnitron.config.ts`,
`omnitron.config.js` oraz `omnitron.config.mjs` **bezpośrednio w `cwd`** — nie
przeszukuje katalogów nadrzędnych. Podczas uruchamiania `omnitron up` rozwiązywanie sprawdza kolejno:

1. Jawnie podaną flagę `--config <path>`.
2. Jawnie podaną flagę `--project <name>` w rejestrze projektów.
3. Zarejestrowany projekt pasujący do `cwd` (`omnitron.config.ts` bezpośrednio w `cwd`).
4. Pierwszy zarejestrowany projekt, a następnie `loadEcosystemConfig(cwd)`.

Stosy zdefiniowane przez użytkownika i zapisane w `omnitron.stacks.json` w katalogu projektu są
scalane pod deklaracjami z `omnitron.config.ts` (`config.stacks` ma
pierwszeństwo w przypadku kolizji nazw). `@omnitron-dev/omnitron/config` eksportuje również
`createOmnitronConfigSchema(z)` (walidator Zod dla bloku `omnitron` w
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` oraz `DAEMON_SERVICE_ID`.

Pole `cwd` w `IEcosystemAppEntry` jest automatycznie ustawiane na katalog
konfiguracji, która zadeklarowała aplikację — ścieżki względne wewnątrz wpisu
aplikacji są rozwiązywane względem katalogu głównego projektu, a nie katalogu roboczego
demona. Ręczne nadpisywanie jest rzadko potrzebne.

## Zalecana struktura {#recommended-layout}

:::filetree{title="my-monorepo/"}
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
  - `nginx/` — konfiguracje gateway (wskazywane przez ecosystem.gateway)
- `package.json`
:::

## Antywzorce {#anti-patterns}

- **Umieszczanie sekretów w `omnitron.config.ts`.** Plik jest
  commitowany do repozytorium. Używaj `omnitron secret set` i odczytuj je przez `process.env`
  wewnątrz aplikacji.
- **Mieszanie `bootstrap` i `script` w tej samej aplikacji.** Wybierz jedno:
  `bootstrap` dla nowego kodu, `script` wyłącznie dla starszych aplikacji
  klasycznych.
- **Wpisywanie numerów portów na sztywno między stosami.** Używaj `portOffsets`, aby
  środowiska dev i staging mogły współistnieć na jednym hoście.
- **`instances > 1` bez `topology.expose`.** Workery puli
  są niewidoczne dla sąsiednich procesów bez `expose`. Dodaj tę konfigurację albo
  zrezygnuj z puli.
- **`critical: true` wszędzie.** Wtedy każda awaria zatrzymuje
  demona. Zarezerwuj `critical` dla tej jednej aplikacji, której brak
  rzeczywiście unieważnia całe wdrożenie.
- **Ręczne edytowanie `config/default.json` w celu dodania infrastruktury**
  zamiast korzystania z `OmnitronAppConfig`. Schemat podlega
  walidacji — deklaratywne podejście jest właściwe.

## Polityka interaktywnego SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` przyjmuje pola `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` oraz `disconnectTimeoutMs` podczas programowego konstruowania lub uruchamiania demona (`DaemonStartOptions`). Nie są one odczytywane z `omnitron.config.ts`. Zobacz [tabelę polityki SSH i wartości domyślne](./terminal.md#session-lifetime-and-limits).


## Eksporty przestrzeni roboczej plików {#file-workspace-exports}

Klucz `files` w `~/.omnitron/config.json` konfiguruje dostęp administratora do plików na poziomie węzła; nie jest to ustawienie ekosystemu projektu. Jego pominięcie udostępnia system plików `/` w ramach uprawnień systemowych demona. Ustaw `enabled: false` lub `roots: []`, aby wyłączyć eksporty. Jawna tablica `roots` zastępuje wartość domyślną wpisami `{ id, label, path, readOnly?, protectedPaths? }` (do 128 chronionych ścieżek względnych względem katalogu głównego na każdy wpis `root`). Zobacz [Przestrzeń robocza plików](./files.md#configure-access-per-node), aby zapoznać się z przykładami konfiguracji i ograniczeniami.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — czym sterują te konfiguracje
- [Demon](./daemon.md) — własna konfiguracja i cykl życia
- [Orkiestrator](./orchestrator.md) — czym staje się `defineSystem`
  po uruchomieniu
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig`
- [CLI](./cli.md) — polecenia odczytujące tę konfigurację
