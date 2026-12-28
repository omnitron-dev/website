---
sidebar_position: 7
id: "pl/omnitron/configuration"
slug: "/pl/docs/omnitron/configuration"
title: "Konfiguracja"
description: "Wszystkie pola plików omnitron.config.ts, defineEcosystem() oraz defineSystem()."
locale: "pl"
canonicalId: "omnitron/configuration"
canonicalSha256: "6a0f66d625da390d"
---

# Konfiguracja {#configuration}

Jedno repozytorium stanowi jeden [projekt z wieloma stosami](./projects.md). Głównej
konfiguracji używa się do współdzielonych definicji aplikacji; dodatkowe konfiguracje mogą
udostępniać nazwane stosy bez tworzenia kolejnych projektów.

Pracą Omnitron sterują dwa pliki:

| Plik | Przeznaczenie | Importy |
| ---- | ------------- | ------- |
| `omnitron.config.ts` (katalog główny repozytorium) | **Ekosystem** — jakie aplikacje istnieją, stosy, infrastruktura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (dla każdej aplikacji) | **System** — jakie procesy uruchamia aplikacja | `defineSystem({ ... })` |

Ekosystem eksportuje dane lub fabrykę jako `default`; plik startowy (bootstrap) eksportuje swoją
definicję systemu. Mechanizm ładowania ekosystemu sprawdza wybrany katalog projektu pod kątem
`omnitron.config.ts`, następnie `.js`, a potem `.mjs`. Jawny plik można wskazać za pomocą
`loadEcosystemConfigFile`. Demon odczytuje plik startowy każdej aplikacji podczas uruchamiania.

Zweryfikowano względem `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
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

Nadzorca (supervisor), monitorowanie oraz logowanie używają wartości domyślnych, jeśli ich sekcje konfiguracyjne zostaną pominięte.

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

`runtime` jest fazą domyślną. Zwykły konstruktor wydań dostarcza fazę `release`;
nie musi on odczytywać tokenu z przykładu. Wybrana w przykładzie aplikacja
nadal musi deklarować plik startowy (bootstrap), skrypt lub dokładne odniesienie do wydania. Dane wejściowe budowania
oraz importowane rejestracje uczestniczą w [dopuszczaniu źródeł](./releases.md).

Każdy odczyt ewaluuje rzeczywisty plik oraz jego pełny natywny graf importów w nowym,
krótkotrwałym procesie. Zmiana importu przechodniego wchodzi w życie przy kolejnym przeładowaniu;
nie jest utrzymywana żadna pamięć podręczna ESM ani CommonJS z wcześniejszego wyboru. TypeScript,
`import.meta.url`, `createRequire`, katalog roboczy wywołania oraz bieżące
środowisko zachowują swoje normalne znaczenie. Względne ścieżki aplikacji są następnie
zakotwiczane w katalogu konfiguracji; jawna ścieżka bezwzględna `cwd` zostaje zachowana.

Fabryka zwraca zwykłe obiekty deklaratywne, tablice oraz skończone wartości prymitywne.
Opcjonalne wartości `undefined` są zachowywane. Funkcje wewnątrz wyniku, akcesory,
instancje klas, cykle, symbole oraz wartości bigint są odrzucane zamiast po cichu
usuwane lub konwertowane. Wykonywalne hooki cyklu życia należy umieszczać w `defineSystem`, a nie w wyniku
ekosystemu. Fabryka nie może uruchamiać usług ani polegać na modyfikacji `process.env`
kontrolera: jej proces kończy działanie po odczycie. Konfiguracja pozostaje
zaufanym kodem wykonywalnym z dostępem do systemu plików i sieci; ta izolacja kontroluje
świeżość i czas życia, a nie uprawnienia.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` przyjmuje domyślnie 60 sekund i akceptuje dodatnią wartość
do dziesięciu minut. Odczyty definicji i ekosystemu korzystają z tego samego cyklu życia procesu potomnego:
wywołujący czeka na wynik i zakończenie procesu, przekroczenie limitu czasu zabija proces odczytujący, a
odłączenie procesu nadrzędnego przerywa oczekujący odczyt asynchroniczny. Wyjście jest prywatne i
ograniczone do 1 MiB; zwracane dane mają limit 16 MiB. Błędy zachowują ograniczoną pod względem rozmiaru
przyczynę i powód z usuniętymi poświadczeniami. Wyjście z importów nie zanieczyszcza JSON-a zwracanego przez CLI.

### Pola najwyższego poziomu — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Pole           | Typ                                                        | Wymagane | Domyślnie                            |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, obraz `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo  |
| `monitoring`   | `{ healthCheck, metrics }`                                 |    ✓     | 15 s / 5 s                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 dni    |

`StackName` ma typ `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Każdy wpis w `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   { project: string; stack?: string; app?: string }; // imported producer release reference
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Pole            | Przeznaczenie                                                             |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Unikalny identyfikator aplikacji — używany przez każde polecenie CLI      |
| `bootstrap`     | Ścieżka do źródłowego lub skompilowanego pliku startowego, względna względem `cwd` lub bezwzględna |
| `script`        | Ścieżka do klasycznego `main.ts` (starsze aplikacje jednoprocesowe)       |
| `enabled`       | Wartość `false` powoduje pominięcie podczas `startAll`                    |
| `critical`      | Awaria przekraczająca `maxRestarts` powoduje zatrzymanie **demona**      |
| `dependsOn`     | Oczekiwanie na zgłoszenie stanu zdrowego przez te aplikacje przed uruchomieniem bieżącej |
| `env`           | Zmienne środowiskowe aplikacji nadpisujące środowisko procesu             |
| `cwd`           | Katalog bazowy dla ścieżek względnych; automatycznie ustawiany na katalog konfiguracji |
| `restartPolicy` | Nadpisanie ustawienia `supervision` ekosystemu dla danej aplikacji (w tym `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | Importuje zweryfikowany artefakt wydania pochodzący z odrębnego projektu/stosu producenta wpisanego do rejestru |
| `startupTimeout`| Maksymalny czas w ms na uzgodnienie gotowości, po którym uruchomienie uznaje się za nieudane |
| `watch`         | Obserwowanie plików w trybie deweloperskim: string=katalog; pełna konfiguracja; lub `false` |

Wpis ekosystemu opisuje jedną aplikację. Liczbę replik deklaruje się na
poszczególnych wpisach procesów w `defineSystem` za pomocą `processes[].instances`; klasyczny
wpis `script` uruchamia jeden proces. Nie istnieje nadpisanie `instances` na poziomie całej
aplikacji. Mnożnik różny od jedności w istniejącej konfiguracji jest odrzucany przed
zmianami cyklu życia, zamiast po cichu uruchamiać mniej procesów niż zażądano.
Zmiana rozmiaru puli w czasie wykonania używa `omnitron scale <app> <count> --process <pool>` i nie
przepisuje zadeklarowanej topologii.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` zawiera od 1 do 16 unikalnie nazwanych sprawdzeń. `intervalMs` (1–300 sekund,
domyślnie 5 sekund) ogranicza ponowne użycie wyniku; `timeoutMs` (100 ms–10 sekund, domyślnie
3 sekundy) ogranicza każde sprawdzenie HTTP. Sondy HTTP deklarują `url`, opcjonalny
kod sukcesu `expectedStatus` oraz opcjonalne `expect` z 1–16 dokładnymi polami skalarnymi JSON.
Jedna sonda heartbeat na klasyczną aplikację deklaruje `file` względnie wobec `cwd`
oraz `maxAgeMs` (1 sekunda–24 godziny). W tym raporcie należy połączyć wiele sprawdzeń domenowych.
Aplikacje z plikiem startowym (bootstrap) raportują ukończoną pracę przez `hooks.onHealthCheck`.
Zobacz [przykłady gotowości i sygnałów heartbeat](./diagnostics.md#classic-services-and-completed-work).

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
test; `['test/**']` nie jest wzorcem glob i nie pasuje do żadnego segmentu. Wartości domyślne obejmują
`node_modules`, `dist`, `.git` oraz katalogi testowe. Zmiany źródeł pliku startowego (bootstrap) wykorzystują
graf importów kompilatora, w tym biblioteki przestrzeni roboczej (workspace). Zobacz
[przepis deweloperski](./recipes.md), aby poznać oba tryby obserwatora.

Obserwowanie (watch) jest polityką aplikacji w ramach współdzielonego właściciela. Zainstalowane wydania są
wykluczone zarówno z obserwatorów, jak i z kompilacji źródeł, nawet gdy inne aplikacje
korzystają z trybu deweloperskiego. Ich `releaseRoot` wyznacza granicę zainstalowanego wykonania;
pokwitowania uruchomienia i sprawdzenia integralności nadal uwierzytelniają jego pliki. Nie dodawaj
`releaseRoot` do wpisu źródłowego, aby obejść dopuszczanie wydań.

`watch: false` wstrzymuje automatyczne przebudowywanie i restartowanie dla wpisu źródłowego;
jawny restart nadal kompiluje jego bieżące źródła TypeScript. Wyłączenie obserwowania
czeka na zwolnienie obserwatora i anuluje zakolejkowane automatyczne restarty. Jego ponowne włączenie
uzgadnia zmiany wprowadzone w czasie, gdy było wyłączone, bez konieczności kolejnej edycji.

Jeśli aplikacja zostanie jawnie przedefiniowana w momencie, gdy restart już ją zatrzymuje,
wcześniejsze żądanie restartu zostaje anulowane — dotyczy to również identycznej redefinicji.
Aplikacja pozostaje zatrzymana z bieżącą definicją; należy ją zweryfikować i uruchomić
jawnie. Samo wyłączenie globalnego obserwowania pozwala już dopuszczonemu restartowi
dokończyć działanie, gdy definicja aplikacji nie uległa zmianie.

Zatrzymanie i wznowienie zainstalowanego stosu zachowuje jego zweryfikowane wydanie niezależnie
od tej polityki obserwowania. Gwarancje te wymagają zaktualizowanego właściciela wykonania; aktualizacja
samego kontrolera nie może zmienić obserwatora załadowanego już w starszym właścicielu.

### `IStackConfig` {#istackconfig}

Stos wyznacza zakres środowiska w obrębie projektu. Rozruch i automatyczne odzyskiwanie
dopuszczają włączone stosy niezależnie: lokalna dostępność Dockera nie blokuje
zdalnego podłączenia ani stosów korzystających z zewnętrznej infrastruktury. Błędy aprowizacji
pozostają przypisane do danego stosu, który ponawia próby z własnym wykładniczym
opóźnieniem (exponential backoff) od jednej do piętnastu minut. Działające i zdegradowane stosy pozostają pod
nadzorem aplikacji; odzyskiwanie nie restartuje ich hurtem.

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
  release?:           StackReleaseRequirements;
}
```

| Pole              | Efekt                                                                               |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — pojedynczy host; `remote` — pojedynczy host zdalny; `cluster` — wiele węzłów |
| `infrastructureOwnership` | `stack` (domyślnie) zarządza aprowizacją i migracjami; `controller` to wygenerowana alokacja węzła niebędąca właścicielem; `external` używa jawnie skonfigurowanych istniejących usług |
| `managedOrigin`   | Wymagane powiązanie ze źródłowym projektem/stosem dla alokacji `controller`; nigdy nie jest wywnioskowywane z bazowej nazwy projektu |
| `watch`           | Domyślnie `true` dla zarządzanych aplikacji źródłowych; w razie potrzeby wyłącz jawnie |
| `nodes`           | Dla `remote`/`cluster`: lista węzłów uczestniczących `IStackNode`                  |
| `infrastructure`  | Nadpisanie `infrastructure` ekosystemu dla danego stosu                            |
| `settings`        | Prefiks kontenerów, przesunięcia portów, zmienne środowiskowe, poziom logowania    |
| `apps`            | `'all'` lub jawna lista — które aplikacje ekosystemu działają w tym stosie         |
| `portRange`       | Automatyczne przydzielanie portów dla usług stosu w tym zakresie                   |
| `serviceOverrides`| Nadpisanie zadeklarowanej infrastruktury dla pojedynczej usługi (wskazanie hosta zewnętrznego itp.) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote` |
| `installedHandoff`| Lokalne u odbiorcy wskaźniki instalacji zweryfikowanego wydania (nigdy nie są przesyłane przez RPC przekazania) |

Tryby niebędące właścicielem mają zastosowanie wyłącznie do lokalnych alokacji aplikacji. Zachowują one jawne ustawienia połączeń aplikacji, odrzucają deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślne ustawienia infrastruktury ekosystemu, które mogą należeć do innych stosów. Wykrywanie wymagań nie upoważnia węzła do tworzenia zastępczych usług ani uruchamiania ich migracji. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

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

Każdy zdalny węzeł uruchamia własnego demona omnitron (zazwyczaj w roli
**slave**). Demon master koordynuje replikację stanu za pośrednictwem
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

| Strategia       | Zachowanie                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------- |
| `one_for_one`   | Restartuje tylko aplikację, która uległa awarii; pozostałe działają dalej                     |
| `one_for_all`   | Restartuje wszystkie aplikacje, gdy jedna ulegnie awarii (atomowy restart stosu)               |
| `rest_for_one`  | Restartuje aplikację po awarii + każdą aplikację uruchomioną po niej (kaskadowa naprawa)       |

Wartości domyślne: `one_for_one` / `5` restartów / okno `60 000` ms /
wykładniczy backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Pole                      | Efekt                                                                     |
| ------------------------- | ------------------------------------------------------------------------- |
| `healthCheck.interval`    | Jak często wykonywane są sondy kontrolne (domyślnie 15 s)                 |
| `healthCheck.timeout`     | Limit czasu pojedynczej sondy (domyślnie 5 s)                             |
| `metrics.interval`        | Częstotliwość próbkowania (domyślnie 5 s)                                 |
| `metrics.historyMaxAge`   | Czas przechowywania trwałej historii (domyślnie `7d`); Titan waliduje ten czas trwania |
| `metrics.retention`       | Starsze ustawienie liczbowe; nie steruje trwałym magazynem                |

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
`databaseRetentionDays` ogranicza **tabelę** — osobny magazyn o innym
trybie awarii, a dopóki to ustawienie nie istniało, tabela nie miała żadnego limitu:
host deweloperski osiągnął 13 GB danych w `logs`. Dwa tygodnie to wystarczająco długo,
aby zbadać incydent z weekendu, i wystarczająco krótko, aby tabela przestała
być największym obiektem na dysku.

Retencja usuwa wiersze; nie zmniejsza pliku. Postgres zachowuje zwolnione
strony wewnątrz tabeli i wykorzystuje je ponownie, więc tabela, która była duża, pozostaje
duża na dysku — `doctor` zgłasza to osobno jako `db.bloated` i zaleca
odzyskanie miejsca za pomocą `VACUUM FULL` lub `pg_repack`. Tabela `logs` znacznie większa niż
liczba jej aktywnych wierszy oznacza, że retencja działa, a przestrzeń po prostu nie jest
zwracana.

Demon **wyłącza** retencję, gdy klucz nie występuje w otrzymywanej przez niego
konfiguracji — błędna wartość domyślna wybrana wewnątrz kolektora usunęłaby historię,
o której usunięcie nikt nie prosił. Konfiguracje ładowane standardową drogą zawierają powyższą
wartość domyślną; konfiguracja złożona ręcznie jej nie zawiera.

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

Po skonfigurowaniu Omnitron udostępnia kontener bramy OpenResty/Lua
dla każdego stosu — reverse proxy, tryb konserwacji (sterowany
z poziomu Redis), ograniczanie liczby żądań oraz przyszłą obsługę PoW captcha.

## `defineSystem(definition)` — plik `bootstrap.ts` dla pojedynczej aplikacji {#definesystemdefinition--per-app-bootstrapts}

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

| Pole             | Typ                                                                                                                                 | Wymagane |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — musi zawierać ≥ 1                                                                                               |    ✓     |
| `requires`       | `IAppRequirements` *(przestarzałe; użyj `omnitronConfig.infrastructure` w `config/default.json`)*                                   |          |
| `auth`           | Konfiguracja menedżera uwierzytelniania / JWT na poziomie aplikacji                                                                 |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — deklaratywna infrastruktura (baza danych, redis, s3, własne usługi)                                          |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — serce `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Każdy wpis staje się dokładnie jednym forkiem (lub pulą N forków, gdy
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
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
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
  z tego procesu i rejestruje proxy w prywatnym kontekście
  Netron aplikacji. Pule korzystają z rozsyłania z równoważeniem obciążenia; singletony podążają za swoim
  bieżącym procesem potomnym.
- `access: [...]` — lista nazw usług Netron potrzebnych temu procesowi.
  Bootstrap wstrzykuje proxy do DI pod tokenem
  `createToken('topology:{ServiceName}')`.

Nazwy usług są rozwiązywane w ramach jednego uruchomienia aplikacji. Identyczne nazwy w innym
projekcie lub stosie są niezależne; zduplikowani dostawcy wewnątrz jednej aplikacji powodują błąd
uruchomienia. Zobacz [izolacja usług aplikacji](./topology.md#application-service-isolation).

`access` deklaruje wstrzykiwane proxy procesów pokrewnych. Procesy w jednej aplikacji współdzielą
jej prywatną przestrzeń nazw usług. Nie tworzy to izolacji na poziomie systemu operacyjnego ani autoryzacji
poszczególnych metod między tymi procesami pokrewnymi.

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
na tych protokołach z poziomu tego konkretnego procesu.

#### Skalowanie (tryb puli, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

Strategia `auto` wykorzystuje autoskaler `titan-pm` — orkiestrator
dodaje lub usuwa workery na podstawie wartości docelowych. Strategia `fixed` utrzymuje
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

`auth: false` jawnie wyłącza uwierzytelnianie; pominięcie dziedziczy uwierzytelnianie
aplikacji.

### `OmnitronAppConfig` — deklaratywna infrastruktura (plik `config/default.json` aplikacji) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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

| Pole              | Typ                                                           |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja otrzymuje własną bazę danych we współdzielonym kontenerze PostgreSQL stosu) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja współdzieli kontener Redis stosu z przypisanym indeksem bazy) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — własne kontenery      |

`services` włącza współdzielone możliwości, które demon podłącza za Ciebie,
zamiast infrastruktury, którą sam udostępnia:

| Flaga | Co podłącza |
| ---- | ------------- |
| `discovery` | Rejestruje aplikację w wykrywaniu usług |
| `notifications` | Łączy aplikację z bazą danych Redis dla powiadomień |
| `pricing` | Wstrzykuje `pricingRedis` — host, port, hasło oraz **własny indeks bazy danych Redis aplikacji pricing** — dzięki czemu ta aplikacja może odczytywać dane cenowe u źródła, zamiast odpytywać przez RPC |

O `pricing` warto pamiętać: z założenia działa między aplikacjami,
indeks bazy danych jest przydzielany przez demona zamiast wpisywany przez Ciebie i
nic innego nie daje aplikacji połączenia do Redisa innej aplikacji.

Omnitron odczytuje te ustawienia, udostępnia brakującą infrastrukturę i
wstrzykuje rozwiązane zmienne środowiskowe (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) do aplikacji przy starcie. Aplikacja nigdy nie zapisuje na sztywno
adresów infrastruktury.

→ Pełna dokumentacja: [Infrastruktura](./infrastructure.md).

### Haki cyklu życia {#lifecycle-hooks}

Haki na poziomie aplikacji i procesu mają ten sam kształt:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Haki na poziomie procesu nadpisują haki na poziomie aplikacji. Użyj `beforeStart` do
weryfikacji poprawności schematu, `afterStart` do wstępnego wypełnienia pamięci podręcznej,
`onHealthCheck` do udostępnienia własnych testów sondzie kondycji. Zwracaj nazwane
elementy `checks` z czytelnymi wartościami `message` pozwalającymi na działanie: dowolne pola, takie jak `details`,
nie są częścią kontraktu kondycji procesu. Demon zachowuje nazwy testów
oraz komunikaty zarówno dla CLI, jak i Console. Zobacz [gotowość domeny](./diagnostics.md#domain-readiness).

### Własne trasy {#custom-routes}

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

Własne trasy działają obok usług wystawionych przez Netron na tym
samym transporcie HTTP.

## Konfiguracja demona — `IDaemonConfig` (nie konfiguracja projektu) {#daemon-config--idaemonconfig-not-project-config}

Własna konfiguracja demona — ścieżki, porty, rola, klaster, sekrety,
monitor stanu (`health-monitor`) — **nie** znajduje się w `omnitron.config.ts`. Wartości domyślne
są wbudowane (zobacz [Demon / domyślna konfiguracja](./daemon.md#daemon-configuration)).
Obsługiwaną politykę instancji zapisuj w `~/.omnitron/config.json` (lub w wybranym katalogu
`OMNITRON_HOME`). Flagi CLI oraz zmienne środowiskowe nadpisują wyłącznie te ustawienia,
które jawnie udostępniają. Są to ustawienia startowe, a nie modyfikacje wprowadzane na żywo.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  ownerRecovery?: { authorityFile?: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseStore?:     { root?: string; retention?: { keepPerStack?: number; maxAgeDays?: number } };
  releaseBuildConcurrency?: number;
  executionHost?:    { mode?: 'coupled' | 'resident'; socketPath?: string };
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  webapp?:           { enabled?: boolean; distDir?: string };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

### Polityka kopii zapasowych baz danych {#database-backup-policy}

Scal to pole z istniejącym plikiem `config.json` demona, zachowując pozostałe
ustawienia oraz prywatne uprawnienia pliku:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Wartość jest dodatnią liczbą całkowitą w milisekundach, maksymalnie `86400000` (24 godziny).
Pominięcie tego pola wybiera 30 minut. Ten sam limit czasu obejmuje każdy lokalny lub uruchomiony w Dockerze
zrzut i przywracanie PostgreSQL, w tym strumienie, kompresję oraz trwałą publikację
pliku. Nieprawidłowe wartości uniemożliwiają uruchomienie przed udostępnieniem RPC kopii zapasowych i harmonogramów.
Transfery obiektów S3 oraz archiwa Tor nie korzystają z tego ustawienia.

Zmienioną politykę wczytaj poprzez zaplanowany restart lub zweryfikowane
[przekazanie backendu](./backend-handoff.md). Odczytaj efektywną wartość
`databaseTimeoutMs` oraz ostatni zaplanowany przebieg poleceniem
`omnitron backup schedules --json`. Limit czasu obejmuje również czas spędzony na zapisie
rosnącego archiwum. Po jego przekroczeniu diagnostyka raportuje fazę oraz liczbę przetworzonych
bajtów archiwum. W przypadku zrzutu gzip jest to liczba bajtów po kompresji. PostgreSQL raportuje
postęp nieskompresowanego transferu osobno. Zwiększając ten limit, upewnij się, że pamięć masowa pomieści
całe archiwum. Kod SQL zastosowany przed wygaśnięciem czasu przywracania
może pozostać w bazie danych. Zobacz [kopie zapasowe i przywracanie](./cli.md#backups).

#### Wykluczanie lokalnych baz danych z zaplanowanych zrzutów {#scheduled-database-exclusions}

Wersja źródłowa 0.4.13 dodaje pole `backups.scheduledDatabaseExclusions` do pliku
`config.json` demona. Ustaw je jako listę dokładnych celów w formacie
`project/stack/database`. Wpis o postaci `project/stack` obejmuje każdą
bazę danych PostgreSQL w tym stosie na danym hoście. Przykładowo programista może
wykluczyć odtwarzalną pamięć podręczną i środowisko tymczasowe, podczas gdy istniejący
harmonogram godzinowy nadal chroni pozostałe bazy danych.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Pominięta lub pusta lista uwzględnia każdą kwalifikującą się bazę danych. Demon stosuje tę
politykę przy uruchomieniu dla zaplanowanych przebiegów `all`, `full` oraz pojedynczych baz danych.
Kopie zapasowe płaszczyzny sterowania, stanu demona i innych zasobów zachowują swój standardowy zakres.
Po zweryfikowanym restarcie lub przekazaniu backendu polecenie `omnitron backup schedules --json`
pokazuje wczytane wykluczenia, osiągalne bazy danych, które obejmują, oraz wykluczenia
zarejestrowane w każdym przebiegu. Ręczne tworzenie kopii zapasowych i przywracanie nadal korzystają z zapisanego
pochodzenia bazy danych. Zaplanowana rotacja zachowuje archiwa należące do wykluczonej bazy danych. Zachowuje
również starsze archiwa, jeśli ich zapisane pochodzenie mogłoby pasować do wykluczenia.
Pozostałe bazy danych podlegają standardowej rotacji.

## Obiekty DTO czasu wykonania (zwracane przez RPC) {#runtime-dtos-returned-by-rpc}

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
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Zdefiniowane w `src/config/types.ts` — zajrzyj tam po dokładne kształty
pól. CLI i aplikacja webowa korzystają z nich bezpośrednio poprzez
typowany obiekt `DaemonClient`.

## Walidacja {#validation}

`defineSystem()` wykonuje walidację synchronicznie przy ładowaniu modułu:

| Sprawdzenie                                   | Rzucany błąd                                    |
| --------------------------------------------- | ----------------------------------------------- |
| Brak `name` lub wartość nie jest łańcuchem znaków | `DefineSystemError`                             |
| Pusta tablica `processes`                     | `DefineSystemError('At least one process must be defined')` |
| Proces bez pola `name`                        | `DefineSystemError('Every process must have a name')` |
| Proces bez pola `module`                      | `DefineSystemError('Process X must have a module path')` |
| Zduplikowana nazwa procesu                    | `DefineSystemError('Duplicate process name X')` |
| Port HTTP nie jest liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket nie jest liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |

Nieprawidłowe konfiguracje kończą się błędem podczas `import('bootstrap.js')` — demon
ujawnia błąd i oznacza aplikację jako `errored`.

## Zachowanie mechanizmu ładowania {#loader-behaviour}

`loader.ts` automatycznie wykrywa `omnitron.config.ts` od bieżącego katalogu roboczego (CWD) w górę
podczas uruchamiania CLI. Kolejność wyszukiwania:

1. Jawna opcja `--config <path>` dla `omnitron up`.
2. Plik `omnitron.config.ts` w bieżącym katalogu roboczym (CWD).
3. Plik `omnitron.config.ts` odszukany przez przechodzenie po katalogach nadrzędnych aż do katalogu głównego systemu plików.

Pole `cwd` w `IEcosystemAppEntry` jest automatycznie ustawiane na katalog
konfiguracji, która zadeklarowała aplikację — ścieżki względne wewnątrz wpisu aplikacji
są rozwiązywane względem katalogu głównego projektu, a nie katalogu roboczego
demona. Ręczne nadpisywanie jest rzadko potrzebne.

## Zalecana struktura katalogów {#recommended-layout}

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
  - `nginx/` — konfiguracje bramy (wskazywane przez ecosystem.gateway)
- `package.json`
:::

## Antywzorce {#anti-patterns}

- **Umieszczanie sekretów w `omnitron.config.ts`.** Ten plik trafia do
  repozytorium. Używaj `omnitron secret set` i odczytuj wartości przez `process.env`
  wewnątrz aplikacji.
- **Mieszanie `bootstrap` i `script` w tej samej aplikacji.** Wybierz jedno podejście:
  `bootstrap` dla nowego kodu, `script` wyłącznie dla starszych, klasycznych
  aplikacji.
- **Wpisywanie numerów portów na sztywno między stosami.** Używaj `portOffsets`, aby
  środowiska dev i staging mogły współistnieć na jednym hoście.
- **`instances > 1` bez `topology.expose`.** Workery puli
  są niewidoczne dla sąsiednich procesów bez `expose`. Dodaj tę konfigurację albo
  zrezygnuj z puli.
- **`critical: true` wszędzie.** Wówczas każda awaria zatrzymuje całego
  demona. Zarezerwuj `critical` dla tej jednej aplikacji, której brak
  rzeczywiście unieważnia całe wdrożenie.
- **Ręczna edycja `config/default.json` w celu dodania infrastruktury**
  zamiast użycia `OmnitronAppConfig`. Schemat podlega
  walidacji — podejście deklaratywne jest właściwą drogą.

## Polityka interaktywnego SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` akceptuje pola `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` oraz `disconnectTimeoutMs` podczas programowego tworzenia lub uruchamiania demona (`DaemonStartOptions`). Nie są one odczytywane z `omnitron.config.ts`. Zobacz [tabelę polityki SSH i wartości domyślne](./terminal.md#session-lifetime-and-limits).


## Eksporty przestrzeni roboczej plików {#file-workspace-exports}

Pole `files` w `~/.omnitron/config.json` konfiguruje dostęp administratora do plików na poziomie węzła; nie jest to ustawienie ekosystemu projektu. Pominięcie udostępnia system plików `/` w ramach uprawnień systemowych demona. Ustaw `enabled: false` lub `roots: []`, aby wyłączyć eksporty. Jawna tablica `roots` zastępuje wartość domyślną wpisami `{ id, label, path, readOnly? }`. Zobacz [Przestrzeń robocza plików](./files.md#configure-access-per-node), aby poznać przykłady konfiguracji i ograniczenia.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — czym sterują te konfiguracje
- [Demon](./daemon.md) — własna konfiguracja i cykl życia
- [Orkiestrator](./orchestrator.md) — czym staje się `defineSystem`
  podczas uruchomienia
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig`
- [CLI](./cli.md) — polecenia odczytujące tę konfigurację
