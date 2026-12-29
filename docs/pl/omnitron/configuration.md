---
sidebar_position: 7
id: "pl/omnitron/configuration"
slug: "/pl/docs/omnitron/configuration"
title: "Konfiguracja"
description: "Wszystkie pola omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "pl"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# Konfiguracja {#configuration}

Jedno repozytorium to jeden [projekt z wieloma stosami](./projects.md). Głównej konfiguracji użyj do wspólnych definicji aplikacji; dodatkowe konfiguracje mogą dodawać nazwane stosy bez tworzenia kolejnych projektów.

Omnitron jest sterowany przez dwa pliki:

| Plik | Przeznaczenie | Importy |
| ---- | ------------- | ------- |
| `omnitron.config.ts` (katalog główny repozytorium) | **Ekosystem** — jakie aplikacje istnieją, stosy, infrastruktura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (na aplikację) | **System** — jakie procesy uruchamia aplikacja | `defineSystem({ ... })` |

Ekosystem eksportuje dane lub fabrykę jako `default`; plik bootstrap eksportuje swoją definicję systemu. Moduł ładujący ekosystem sprawdza wybrany katalog projektu pod kątem pliku `omnitron.config.ts`, następnie `.js`, a potem `.mjs`. Konkretny plik można wskazać za pomocą `loadEcosystemConfigFile`. Demon odczytuje plik bootstrap każdej aplikacji podczas uruchamiania.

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

Nadzorca, monitorowanie i logowanie używają swoich wartości domyślnych, gdy ich sekcje konfiguracyjne zostaną pominięte.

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

`runtime` to domyślna faza. Standardowy kreator wydań przekazuje fazę `release`; nie musi odczytywać tokena z przykładu. Wybrana w przykładzie aplikacja nadal musi deklarować plik bootstrap, skrypt lub dokładne odwołanie do wydania. Dane wejściowe budowania oraz zaimportowane rejestracje biorą udział w procesie [dopuszczania źródeł](./releases.md).

Każdy odczyt ewaluuje rzeczywisty plik oraz jego pełny natywny graf importów w nowym, krótkotrwałym procesie. Zmiana importu przechodniego zaczyna działać przy kolejnym przeładowaniu; nie jest zachowywana żadna pamięć podręczna ESM ani CommonJS z wcześniejszego wyboru. TypeScript, `import.meta.url`, `createRequire`, katalog roboczy wywołującego oraz bieżące środowisko zachowują swoje normalne znaczenie. Względne ścieżki aplikacji są następnie zakotwiczane w katalogu konfiguracji; jawnie podana bezwzględna ścieżka `cwd` zostaje zachowana.

Fabryka zwraca zwykłe obiekty deklaratywne, tablice oraz skończone wartości prymitywne. Opcjonalne wartości `undefined` są zachowywane. Funkcje wewnątrz wyniku, akcesory, instancje klas, cykle, symbole oraz wartości typu bigint są odrzucane, zamiast być po cichu usuwane lub konwertowane. Wykonywalne hooki cyklu życia umieszczaj w `defineSystem`, a nie w wyniku ekosystemu. Fabryka nie może uruchamiać usług ani polegać na modyfikowaniu `process.env` kontrolera: jej proces kończy działanie po odczycie. Konfiguracja pozostaje zaufanym kodem wykonywalnym z dostępem do systemu plików i sieci; ta izolacja kontroluje świeżość i czas życia, a nie uprawnienia.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ma domyślną wartość 60 sekund i przyjmuje dodatnią wartość do dziesięciu minut. Odczyty definicji i ekosystemu korzystają z tego samego cyklu życia procesu potomnego: wywołujący czeka na wynik i zakończenie procesu, przekroczenie limitu czasu zabija proces czytający, a rozłączenie procesu nadrzędnego kończy oczekujący odczyt asynchroniczny. Wyjście jest prywatne i ograniczone do 1 MiB; zwracane dane są ograniczone do 16 MiB. Błędy zachowują ograniczoną co do rozmiaru przyczynę i powód z usuniętymi poświadczeniami. Wyjście z importów nie zanieczyszcza JSON-a CLI.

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
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 dni   |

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
  readiness?:     AppReadinessConfig;
}
```

| Pole            | Przeznaczenie                                                             |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Unikalny identyfikator aplikacji — używany przez każde polecenie CLI      |
| `bootstrap`     | Ścieżka źródłowa lub skompilowana pliku bootstrap, względna względem `cwd` lub bezwzględna |
| `script`        | Ścieżka do klasycznego `main.ts` (starsze aplikacje jednoprocesowe)       |
| `enabled`       | `false` pomija aplikację podczas `startAll`                               |
| `critical`      | Awaria przekraczająca `maxRestarts` powoduje zatrzymanie **demona**        |
| `dependsOn`     | Czekaj, aż te aplikacje zgłoszą sprawność, zanim uruchomisz tę aplikację |
| `env`           | Zmienne środowiskowe aplikacji łączone nad zmiennymi środowiskowymi procesu |
| `cwd`           | Katalog bazowy dla ścieżek względnych; automatycznie ustawiany na katalog konfiguracji |
| `restartPolicy` | Nadpisanie `supervision` ekosystemu na poziomie aplikacji (w tym `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) importujące zweryfikowany artefakt wydania producenta |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Skompilowany punkt wejścia, punkt wejścia weryfikacji wyłącznie żądań oraz katalog główny zainstalowanej granicy dla aplikacji opartych na wydaniach |
| `startupTimeout`| Maks. liczba ms na uzgodnienie gotowości przed uznaniem za niepowodzenie (domyślnie: `60_000` ms dla procesów potomnych bootstrap, `30_000` ms dla klasycznych aplikacji `script`) |
| `watch`         | Śledzenie plików w trybie deweloperskim: ciąg znaków = katalog; pełna konfiguracja; lub `false` |

Wpis ekosystemu opisuje jedną aplikację. Liczbę replik deklaruje się w poszczególnych wpisach procesów `defineSystem` za pomocą `processes[].instances`; klasyczny wpis `script` uruchamia jeden proces. Nie istnieje nadpisanie `instances` na poziomie całej aplikacji. Mnożnik inny niż jedność w istniejącej konfiguracji jest odrzucany przed zmianami cyklu życia, zamiast po cichu uruchamiać mniej procesów niż zażądano. Zmiana rozmiaru puli w czasie wykonania używa polecenia `omnitron scale <app> <count> --process <pool>` i nie przepisuje zadeklarowanej topologii.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` zawiera od 1 do 16 unikalnie nazwanych sprawdzeń. `intervalMs` (1–300 sekund, domyślnie 5 sekund) ogranicza ponowne użycie wyników; `timeoutMs` (100 ms–10 sekund, domyślnie 3 sekundy) ogranicza każde sprawdzenie HTTP. Sondy HTTP deklarują `url`, opcjonalny kod sukcesu `expectedStatus` oraz opcjonalny obiekt `expect` z 1–16 dokładnymi polami skalarnymi JSON. Jedna sonda heartbeat na klasyczną aplikację deklaruje `file` względem `cwd` oraz `maxAgeMs` (1 sekunda–24 godziny). W tym raporcie należy łączyć wiele sprawdzeń domenowych. Aplikacje bootstrap raportują ukończoną pracę poprzez `hooks.onHealthCheck`. Zobacz [przykłady gotowości i sygnałów heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Obserwator systemu plików porównuje całe segmenty ścieżki: `['test']` wyklucza katalog testowy; `['test/**']` nie jest wzorcem glob i nie pasuje do żadnego segmentu. Wartości domyślne obejmują `node_modules`, `dist`, `.git` oraz katalogi testowe. Zmiany w źródłach bootstrap wykorzystują graf importów kompilatora, w tym biblioteki przestrzeni roboczej (workspace). Zobacz [przepis deweloperski](./recipes.md), aby poznać oba tryby obserwatora.

Obserwowanie (watch) to polityka aplikacji w ramach współdzielonego właściciela. Zainstalowane wydania są wykluczone zarówno z obserwatorów, jak i z kompilacji źródeł, nawet gdy inne aplikacje działają w trybie deweloperskim. Ich `releaseRoot` wyznacza zainstalowaną granicę wykonania; potwierdzenia uruchomienia oraz weryfikacje integralności nadal uwierzytelniają jej pliki. Nie dodawaj `releaseRoot` do wpisu źródłowego, aby ominąć dopuszczanie wydań.

`watch: false` wyłącza automatyczne przebudowywanie i restartowanie dla wpisu źródłowego; jawny restart nadal kompiluje jego bieżące źródła TypeScript. Wyłączenie obserwowania oczekuje na zwolnienie obserwatora i anuluje zakolejkowane automatyczne restarty. Włączenie go uzgadnia zmiany wprowadzone podczas gdy było wyłączone, bez konieczności kolejnej edycji.

Jeśli aplikacja zostanie jawnie przedefiniowana w trakcie zatrzymywania jej przez trwający restart, wcześniejsze żądanie restartu zostaje anulowane, włączając w to identyczną redefinicję. Aplikacja pozostaje zatrzymana z bieżącą definicją; należy ją sprawdzić i uruchomić jawnie. Samo wyłączenie globalnego obserwowania pozwala już dopuszczonemu restartowi zakończyć się, gdy definicja aplikacji nie uległa zmianie.

Zatrzymanie i wznowienie zainstalowanego stosu zachowuje jego zweryfikowane wydanie niezależnie od tej polityki obserwowania. Gwarancje te wymagają zaktualizowanego właściciela wykonania; aktualizacja samego kontrolera nie może zmienić obserwatora załadowanego już w starszym właścicielu.

### `IStackConfig` {#istackconfig}

Stos określa zakres środowiska w ramach projektu. Rozruch i automatyczne odzyskiwanie dopuszczają włączone stosy niezależnie: lokalna dostępność Dockera nie blokuje zdalnego dołączania ani stosów korzystających z zewnętrznej infrastruktury. Błędy udostępniania (provisioning) pozostają przypisane do danego stosu, który ponawia próby z własnym wykładniczym wycofywaniem (exponential backoff) od jednej do piętnastu minut. Działające i zdegradowane stosy pozostają pod nadzorem aplikacji; odzyskiwanie nie restartuje ich w całości.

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
| `type`            | `local` — pojedynczy host; `remote` — pojedynczy zdalny host; `cluster` — wielowęzłowy |
| `infrastructureOwnership` | `stack` (domyślnie) posiada udostępnianie/migracje; `controller` to wygenerowana alokacja węzła niebędącego właścicielem; `external` korzysta z jawnie skonfigurowanych istniejących usług |
| `managedOrigin`   | Wymagane powiązanie źródłowego projektu/stosu dla alokacji `controller`; nigdy nie jest wywnioskowywane z nazwy bazowej projektu |
| `watch`           | Domyślnie `true` dla zarządzanych aplikacji źródłowych; wyłącz jawnie, gdy jest to wymagane |
| `nodes`           | Dla `remote`/`cluster`: lista uczestników `IStackNode`                              |
| `infrastructure`  | Nadpisanie `infrastructure` ekosystemu na poziomie stosu                            |
| `settings`        | Prefiks kontenerów, przesunięcia portów, zmienne środowiskowe, poziom logowania     |
| `apps`            | `'all'` lub jawna lista — które aplikacje ekosystemu działają w tym stosie          |
| `portRange`       | Automatyczne przydzielanie portów dla usług stosu w tym zakresie                    |
| `serviceOverrides`| Nadpisanie zadeklarowanej infrastruktury dla konkretnej usługi (wskazanie zewnętrznego hosta itp.) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Lokalne u odbiorcy wskaźniki instalacji zweryfikowanego wydania (nigdy nieprzekazywane przez RPC przekazania) |

Tryby niebędące właścicielami dotyczą wyłącznie lokalnych alokacji aplikacji. Zachowują one jawne ustawienia połączeń aplikacji, odrzucają deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides` i ignorują domyślne ustawienia infrastruktury ekosystemu, które mogą należeć do innych stosów. Wykrywanie wymagań nie upoważnia węzła do tworzenia usług zastępczych ani uruchamiania ich migracji. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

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

Każdy zdalny węzeł uruchamia własnego demona omnitron (zazwyczaj w roli **slave**). Główny demon (master) koordynuje replikację stanu za pośrednictwem usługi `OmnitronSync`.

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

Przesunięcia portów (port offsets) pozwalają uruchamiać stosy `dev` i `staging` równolegle na tym samym hoście:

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

| Strategia       | Zachowanie                                                                       |
| --------------- | -------------------------------------------------------------------------------- |
| `one_for_one`   | Restartuje tylko aplikację, która uległa awarii; pozostałe działają dalej        |
| `one_for_all`   | Restartuje wszystkie aplikacje, gdy jedna ulegnie awarii (atomowy restart stosu) |
| `rest_for_one`  | Restartuje aplikację, która uległa awarii, oraz każdą aplikację uruchomioną po niej (kaskadowe odzyskiwanie) |

Wartości domyślne: `one_for_one` / `5` restartów / okno `60 000` ms /
wykładniczy backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Pole                      | Działanie                                       |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Częstotliwość wykonywania sond (domyślnie 15 s) |
| `healthCheck.timeout`     | Limit czasu na pojedynczą sondę (domyślnie 5 s) |
| `metrics.interval`        | Częstotliwość próbkowania (domyślnie 5 s)       |
| `metrics.historyMaxAge`   | Okres przechowywania trwałej historii (domyślnie `7d`); Titan waliduje czas trwania |
| `metrics.retention`       | Przestarzałe ustawienie liczbowe; nie steruje trwałym magazynem |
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

`maxSize` oraz `maxFiles` ograniczają zrotowane **pliki** na dysku.
`databaseRetentionDays` ogranicza **tabelę** — inny magazyn o innym
trybie awarii, który zanim to pole powstało, nie miał żadnego limitu: na
hoście deweloperskim tabela `logs` osiągnęła 13 GB. Dwa tygodnie wystarczą do
zbadania incydentu z weekendu, a jednocześnie są na tyle krótkie, by tabela przestała
zajmować najwięcej miejsca na dysku.

Retencja usuwa wiersze; nie zmniejsza jednak pliku. Postgres zatrzymuje zwolnione
strony wewnątrz tabeli i wykorzystuje je ponownie, więc tabela, która była duża, pozostaje
duża na dysku — `doctor` zgłasza to osobno jako `db.bloated` i informuje o konieczności
odzyskania miejsca za pomocą `VACUUM FULL` lub `pg_repack`. Tabela `logs` znacznie większa niż
liczba jej aktualnych wierszy oznacza, że retencja działa, a miejsce po prostu nie zostało zwrócone do systemu.

Demon **wyłącza** retencję, gdy klucz nie występuje w otrzymanej
konfiguracji — błędna wartość domyślna wybrana wewnątrz kolektora usuwałaby historię,
o której usunięcie nikt nie prosił. Konfiguracje wczytywane w standardowy sposób zawierają powyższą
wartość domyślną; konfiguracje składane ręcznie jej nie mają.

Nadpisania dla poszczególnych aplikacji znajdują się w `IAppDefinition.observability.logging`
(zob. `defineSystem` poniżej).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Po skonfigurowaniu Omnitron uruchamia kontener bramy OpenResty/Lua
dla każdego stosu — reverse proxy, tryb konserwacji (sterowany
z Redis), limitowanie żądań (rate limiting) oraz przyszłe PoW captcha.

## `defineSystem(definition)` — plik `bootstrap.ts` dla aplikacji {#definesystemdefinition--per-app-bootstrapts}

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
| `auth`           | Menedżer uwierzytelniania / konfiguracja JWT na poziomie aplikacji                                                                  |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — deklaratywna infrastruktura (baza danych, redis, s3, własne usługi)                                           |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — serce `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Każdy wpis staje się dokładnie jednym procesem potomnym (fork) — lub pulą N procesów, gdy
`instances > 1`.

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
  z tego procesu i rejestruje proxy w prywatnym kontekście Netron
  aplikacji. Pule korzystają z równoważenia obciążenia (load-balanced dispatch); singletony podążają za swoim
  bieżącym procesem potomnym.
- `access: [...]` — lista nazw usług Netron, których ten proces
  potrzebuje. Bootstrap wstrzykuje proxy do kontenera DI pod tokenem
  `createToken('topology:{ServiceName}')`.

Nazwy usług są rozwiązywane w obrębie jednego uruchomienia aplikacji. Identyczne nazwy w innym
projekcie lub stosie są niezależne; duplikaty dostawców w obrębie jednej aplikacji powodują błąd
uruchomienia. Zobacz [izolację usług aplikacji](./topology.md#application-service-isolation).

`access` deklaruje wstrzykiwane proxy procesów siostrzanych. Procesy w jednej aplikacji współdzielą
jej prywatną przestrzeń nazw usług. Nie tworzy to izolacji na poziomie systemu operacyjnego ani autoryzacji
na poziomie metod między tymi procesami.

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
przez te protokoły z tego konkretnego procesu.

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
dodaje lub usuwa workery na podstawie docelowych wartości. `fixed` utrzymuje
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

`auth: false` jawnie wyłącza uwierzytelnianie; pominięcie tej opcji dziedziczy
uwierzytelnianie aplikacji.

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
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja współdzieli kontener Redis stosu z przypisanym indeksem bazy danych) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — własne kontenery      |

`services` włącza współdzielone mechanizmy, które demon podłącza za Ciebie,
a nie infrastrukturę, którą uruchamia:

| Flaga | Co podłącza |
| ---- | ------------- |
| `discovery` | Rejestruje aplikację w usłudze wykrywania usług (service discovery) |
| `notifications` | Podłącza aplikację do bazy Redis powiadomień |
| `pricing` | Wstrzykuje `pricingRedis` — host, port, hasło oraz **indeks bazy Redis samej aplikacji wyceny** — dzięki czemu ta aplikacja może odczytywać dane cenowe bezpośrednio u źródła zamiast odpytywać przez RPC |

O fladze `pricing` warto wiedzieć: z założenia działa między aplikacjami,
indeks bazy danych jest przydzielany przez demona zamiast wpisywania go ręcznie i
nic innego nie daje aplikacji połączenia z bazą Redis innej aplikacji.

Omnitron odczytuje te ustawienia, uruchamia brakującą infrastrukturę i
wstrzykuje rozwiązane zmienne środowiskowe (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) do aplikacji podczas startu. Aplikacja nigdy nie wpisuje
adresów infrastruktury na sztywno.

→ Pełna dokumentacja: [Infrastruktura](./infrastructure.md).

### Haki cyklu życia {#lifecycle-hooks}

`hooks` na poziomie aplikacji i na poziomie procesu mają tę samą strukturę:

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
wstępnego sprawdzania poprawności schematu, `afterStart` do rozgrzewania pamięci podręcznej (cache priming),
a `onHealthCheck` do przekazywania własnych testów do sondy kondycji (health probe). Zwracaj nazwane elementy
`checks` z czytelnymi wartościami `message` wskazującymi dalsze kroki: dowolne pola, takie jak `details`,
nie są częścią kontraktu kondycji procesu. Demon zachowuje nazwy testów
oraz komunikaty zarówno dla CLI, jak i dla Console. Zobacz [gotowość domenową](./diagnostics.md#domain-readiness).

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

Własne trasy działają równolegle z usługami udostępnianymi przez Netron na tym
samym transporcie HTTP.

## Konfiguracja demona — `IDaemonConfig` (nie konfiguracja projektu) {#daemon-config--idaemonconfig-not-project-config}

Własna konfiguracja demona — ścieżki, porty, rola, klaster, sekrety, monitor stanu — **nie** znajduje się w pliku `omnitron.config.ts`. Wartości domyślne są wbudowane (zobacz [Demon / domyślna konfiguracja](./daemon.md#daemon-configuration)). Obsługiwaną politykę instancji należy utrwalać w pliku `~/.omnitron/config.json` (lub w wybranym katalogu `OMNITRON_HOME`). Flagi CLI i zmienne środowiskowe nadpisują wyłącznie te ustawienia, które jawnie udostępniają. Są to ustawienia startowe, a nie mutacje w czasie działania.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Dwa dodatkowe ustawienia na poziomie instancji są przechowywane w `SavedDaemonConfig` (`~/.omnitron/config.json`), a nie bezpośrednio w `IDaemonConfig`: `webapp?: boolean` (czy uruchamiać serwer Console automatycznie) oraz `releaseStore?: ReleaseStoreConfig` (magazyn artefaktów zgodny z S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`).

### Polityka kopii zapasowych baz danych {#database-backup-policy}

Scal to pole z istniejącym plikiem `config.json` demona, zachowując jego pozostałe ustawienia oraz prywatne uprawnienia pliku:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Wartość jest dodatnią liczbą całkowitą w milisekundach, maksymalnie `86400000` (24 godziny). Pominięcie wybiera 30 minut. Ten sam budżet czasowy obejmuje każdy lokalny lub uruchamiany w Dockerze zrzut oraz odtworzenie PostgreSQL, w tym strumienie, kompresję i trwałą publikację pliku. Nieprawidłowe wartości uniemożliwiają uruchomienie, zanim RPC kopii zapasowych i harmonogramy staną się dostępne. Transfery obiektów S3 oraz archiwa Tor nie korzystają z tego ustawienia.

Zmienioną politykę należy załadować poprzez zaplanowany restart lub zweryfikowaną [wymianę backendu](./backend-handoff.md). Efektywną wartość `databaseTimeoutMs` oraz ostatni zaplanowany przebieg można odczytać poleceniem `omnitron backup schedules --json`. Limit czasu obejmuje czas spędzony na zapisie rosnącego archiwum. Po wygaśnięciu diagnostyka raportuje fazę oraz liczbę przetworzonych bajtów archiwum. W przypadku zrzutu gzip liczba ta oznacza skompresowane bajty. PostgreSQL raportuje postęp nieskompresowanego transferu oddzielnie. Przy zwiększaniu budżetu czasowego upewnij się, że pamięć masowa ma wystarczająco miejsca na całe archiwum. Polecenia SQL zastosowane przed wygaśnięciem limitu czasu odtwarzania mogą pozostać w bazie danych. Zobacz [kopie zapasowe i odtwarzanie](./cli.md#backups).

#### Wykluczanie lokalnych baz danych z zaplanowanych zrzutów {#scheduled-database-exclusions}

Kod źródłowy wersji 0.4.13 dodaje `backups.scheduledDatabaseExclusions` do pliku `config.json` demona. Ustaw je jako listę dokładnych celów `project/stack/database`. Wpis wskazujący `project/stack` obejmuje każdą bazę danych PostgreSQL w tym stosie na tym hoście. Na przykład programista może wykluczyć odtwarzalną pamięć podręczną oraz środowisko robocze, podczas gdy istniejący harmonogram godzinowy nadal chroni pozostałe bazy danych.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Pominięta lub pusta lista obejmuje każdą kwalifikującą się bazę danych. Demon stosuje tę politykę podczas uruchamiania do zaplanowanych przebiegów `all`, `full` oraz pojedynczych baz danych. Kopie zapasowe płaszczyzny sterowania, stanu demona oraz pozostałych zasobów zachowują swój standardowy zakres. Po zweryfikowanym restarcie lub wymianie backendu polecenie `omnitron backup schedules --json` pokazuje załadowane wykluczenia, osiągalne bazy danych, które obejmują, oraz wykluczenia zarejestrowane podczas każdego przebiegu. Ręczne tworzenie kopii zapasowych i odtwarzanie nadal korzystają z zapisanego pochodzenia bazy danych. Zaplanowana rotacja zachowuje archiwa należące do wykluczonej bazy danych. Chroni także starsze archiwa, jeśli ich zapisane pochodzenie mogłoby pasować do wykluczenia. Pozostałe bazy danych zachowują standardową rotację.

## DTO czasu wykonania (zwracane przez RPC) {#runtime-dtos-returned-by-rpc}

Te struktury pojawiają się w wyjściu JSON polecenia `omnitron status` oraz w danych aplikacji webowej.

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
  workspace?: string;
  release?:   unknown;
  generation?: string;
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

Zdefiniowane w `src/config/types.ts` — zajrzyj tam, aby poznać dokładne kształty pól. CLI i aplikacja webowa konsumują je bezpośrednio poprzez typowanego klienta `DaemonClient`.

## Walidacja {#validation}

`defineSystem()` przeprowadza walidację synchronicznie przy ładowaniu modułu:

| Sprawdzenie | Rzuca |
| --------------------------------------------- | ----------------------------------------------- |
| Brakujące `name` lub wartość niebędąca łańcuchem znaków | `DefineSystemError` |
| Pusta tablica `processes` | `DefineSystemError('At least one process must be defined')` |
| Proces bez `name` | `DefineSystemError('Every process must have a name')` |
| Proces bez `module` | `DefineSystemError('Process X must have a module path')` |
| Zduplikowana nazwa procesu | `DefineSystemError('Duplicate process name X')` |
| Port HTTP nie jest liczbą całkowitą 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket nie jest liczbą całkowitą 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `rateLimit` w procesie bez portu HTTP/WS lub z nieserializowalną polityką | `DefineSystemError` (`validateRateLimits`) |

Nieprawidłowe konfiguracje kończą się błędem na etapie `import('bootstrap.js')` — demon przekazuje błąd i oznacza aplikację jako `errored`.

## Zachowanie loadera {#loader-behaviour}

`loadEcosystemConfig(cwd)` w `loader.ts` sprawdza pliki `omnitron.config.ts`, `omnitron.config.js` i `omnitron.config.mjs` **bezpośrednio w `cwd`** — nie przeszukuje katalogów nadrzędnych. Podczas uruchamiania `omnitron up` rozwiązywanie konfiguracji sprawdza kolejno:

1. Jawnie podaną flagę `--config <path>`.
2. Jawnie podaną flagę `--project <name>` w rejestrze projektów.
3. Zarejestrowany projekt pasujący do `cwd` (`omnitron.config.ts` bezpośrednio w `cwd`).
4. Pierwszy zarejestrowany projekt, a następnie `loadEcosystemConfig(cwd)`.

Zdefiniowane przez użytkownika stosy zapisane w `omnitron.stacks.json` w katalogu projektu są scalane poniżej deklaracji z `omnitron.config.ts` (`config.stacks` ma pierwszeństwo w przypadku kolizji nazw). Pakiet `@omnitron-dev/omnitron/config` eksportuje również `createOmnitronConfigSchema(z)` (walidator Zod dla bloku `omnitron` w `config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` oraz `DAEMON_SERVICE_ID`.

Pole `cwd` w `IEcosystemAppEntry` jest automatycznie ustawiane na katalog pliku konfiguracyjnego, który zadeklarował aplikację — ścieżki względne wewnątrz wpisu aplikacji są rozwiązywane względem katalogu głównego projektu, a nie katalogu roboczego demona. Ręczne nadpisywanie jest rzadko potrzebne.

## Zalecany układ katalogów {#recommended-layout}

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

- **Umieszczanie sekretów w `omnitron.config.ts`.** Plik jest commitowany do repozytorium. Użyj `omnitron secret set` i odczytuj je w aplikacji przez `process.env`.
- **Mieszanie `bootstrap` i `script` w tej samej aplikacji.** Wybierz jedno: `bootstrap` dla nowego kodu, `script` wyłącznie dla starszych aplikacji klasycznych.
- **Wpisywanie numerów portów na sztywno w różnych stosach.** Używaj `portOffsets`, aby środowiska dev i staging mogły współistnieć na jednym hoście.
- **`instances > 1` bez `topology.expose`.** Workery w puli są niewidoczne dla równorzędnych aplikacji bez `expose`. Dodaj je albo zrezygnuj z puli.
- **`critical: true` wszędzie.** Wtedy każda awaria zatrzymuje demona. Zarezerwuj `critical` dla tej jednej aplikacji, której brak rzeczywiście unieważnia wdrożenie.
- **Ręczne edytowanie `config/default.json` w celu dodania infrastruktury** zamiast użycia `OmnitronAppConfig`. Schemat jest walidowany — podejście deklaratywne jest właściwą drogą.

## Polityka interaktywnego SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` przyjmuje `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` oraz `disconnectTimeoutMs` podczas programowego konstruowania lub uruchamiania demona (`DaemonStartOptions`). Nie jest ono odczytywane z `omnitron.config.ts`. Zobacz [tabelę polityki SSH i wartości domyślne](./terminal.md#session-lifetime-and-limits).

## Eksporty przestrzeni plików {#file-workspace-exports}

Sekcja `files` w `~/.omnitron/config.json` konfiguruje dostęp administratora do plików na poziomie węzła; nie jest to ustawienie ekosystemu projektu. Jej pominięcie udostępnia system plików `/` w granicach uprawnień demona w systemie operacyjnym. Ustaw `enabled: false` lub `roots: []`, aby wyłączyć eksporty. Jawna tablica `roots` zastępuje ustawienie domyślne wpisami `{ id, label, path, readOnly? }`. Zobacz [Przestrzeń plików](./files.md#configure-access-per-node), aby poznać przykłady konfiguracji oraz ograniczenia.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — czym sterują te konfiguracje
- [Demon](./daemon.md) — własna konfiguracja i cykl życia
- [Orkiestrator](./orchestrator.md) — czym staje się `defineSystem` przy uruchomieniu
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig`
- [CLI](./cli.md) — polecenia odczytujące tę konfigurację
