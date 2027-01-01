---
sidebar_position: 7
id: "pl/omnitron/configuration"
slug: "/pl/docs/omnitron/configuration"
title: "Konfiguracja"
description: "Wszystkie pola pliku omnitron.config.ts oraz funkcji defineEcosystem() i defineSystem()."
locale: "pl"
canonicalId: "omnitron/configuration"
canonicalSha256: "9583dafb299a4363"
---

# Konfiguracja {#configuration}

Jedno repozytorium stanowi jeden [projekt z wieloma stosami](./projects.md). Konfiguracja główna służy do współdzielonych definicji aplikacji; dodatkowe konfiguracje mogą dostarczać nazwane stosy bez tworzenia kolejnych projektów.

Działanie systemu Omnitron opiera się na dwóch plikach:

| Plik | Przeznaczenie | Importuje |
| ---- | ------------- | --------- |
| `omnitron.config.ts` (katalog główny repozytorium) | **Ekosystem** — jakie aplikacje istnieją, stosy, infrastruktura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (dla każdej aplikacji) | **System** — jakie procesy uruchamia aplikacja | `defineSystem({ ... })` |

Ekosystem eksportuje dane lub fabrykę jako `default`; plik bootstrap eksportuje definicję swojego systemu. Moduł ładujący ekosystem sprawdza wybrany katalog projektu pod kątem obecności pliku `omnitron.config.ts`, następnie `.js`, a potem `.mjs`. Jawny plik można wskazać za pomocą `loadEcosystemConfigFile`. Demon odczytuje plik bootstrap każdej aplikacji podczas uruchamiania.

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

Nadzorca, monitoring oraz logowanie korzystają z wartości domyślnych, jeśli odpowiadające im sekcje konfiguracji zostaną pominięte.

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

`runtime` to domyślna faza. Zwykły mechanizm budowania wydań przekazuje wartość `release`; nie musi on odczytywać tokenu z przykładu. Wybrana w przykładzie aplikacja musi jednak nadal deklarować plik bootstrap, skrypt lub dokładne odniesienie do wydania. Dane wejściowe budowania oraz zaimportowane rejestracje podlegają [weryfikacji dopuszczenia źródeł](./releases.md).

Każdy odczyt wykonuje rzeczywisty plik wraz z jego pełnym natywnym grafem importów w nowym, krótkotrwałym procesie. Zmiana importu przechodniego staje się widoczna przy następnym przeładowaniu; z poprzedniego wyboru nie jest zachowywana żadna pamięć podręczna ESM ani CommonJS. TypeScript, `import.meta.url`, `createRequire`, katalog roboczy wywołania oraz bieżące środowisko zachowują swoje standardowe znaczenie. Względne ścieżki aplikacji są następnie wiązane z katalogiem konfiguracji; jawnie podana ścieżka bezwzględna `cwd` jest zachowywana.

Fabryka zwraca zwykłe obiekty deklaratywne, tablice oraz skończone wartości prymitywne. Opcjonalne wartości `undefined` są zachowywane. Funkcje wewnątrz wyniku, akcesory, instancje klas, cykle, symbole oraz wartości typu bigint są odrzucane, zamiast być po cichu usuwane lub konwertowane. Wykonywalne hooki cyklu życia należy umieszczać w `defineSystem`, a nie w wyniku ekosystemu. Fabryka nie może uruchamiać usług ani polegać na modyfikacji `process.env` kontrolera: jej proces kończy działanie po odczycie. Konfiguracja pozostaje zaufanym kodem wykonywalnym z dostępem do systemu plików i sieci; izolacja ta kontroluje świeżość danych i czas życia procesu, a nie uprawnienia.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

Opcja `EcosystemLoadOptions.timeoutMs` przyjmuje domyślnie wartość 60 sekund i akceptuje dodatnią wartość do dziesięciu minut. Odczyty definicji oraz ekosystemu wykorzystują ten sam cykl życia procesu potomnego: wywołujący czeka na wynik i zakończenie procesu, przekroczenie limitu czasu zabija proces odczytujący, a rozłączenie procesu nadrzędnego kończy oczekujący odczyt asynchroniczny. Wyjście jest prywatne i ograniczone do 1 MiB; zwracane dane są ograniczone do 16 MiB. Błędy zachowują ograniczony rozmiarowo powód i przyczynę z zamaskowanymi danymi uwierzytelniającymi. Wyjście z importów nie zanieczyszcza formatu JSON w CLI.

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
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| Pole            | Przeznaczenie                                                             |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Unikalny identyfikator aplikacji — używany przez każde polecenie CLI      |
| `bootstrap`     | Ścieżka do źródłowego lub skompilowanego pliku bootstrap, względna wobec `cwd` lub bezwzględna |
| `script`        | Ścieżka do klasycznego `main.ts` (starsze aplikacje jednoprocesowe)       |
| `enabled`       | `false` powoduje pominięcie podczas `startAll`                            |
| `critical`      | Awaria przekraczająca `maxRestarts` powoduje zatrzymanie **demona**       |
| `dependsOn`     | Oczekiwanie na zgłoszenie gotowości (healthy) przez wskazane aplikacje przed uruchomieniem tej aplikacji |
| `env`           | Zmienne środowiskowe na poziomie aplikacji scalane ze środowiskiem procesu |
| `cwd`           | Katalog bazowy dla ścieżek względnych; automatycznie ustawiany na katalog konfiguracji |
| `restartPolicy` | Nadpisanie `supervision` ekosystemu dla konkretnej aplikacji (w tym `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) importujący zweryfikowany artefakt wydania producenta |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Skompilowany punkt wejścia, punkt wejścia weryfikacji wyłącznie żądań oraz katalog główny zainstalowanej granicy dla aplikacji opartych na wydaniach |
| `startupTimeout`| Maksymalna liczba ms na uzgodnienie gotowości przed uznaniem uruchomienia za nieudane (domyślnie: `60_000` ms dla procesów potomnych bootstrap, `30_000` ms dla klasycznych aplikacji `script`) |
| `watch`         | Śledzenie plików w trybie deweloperskim: ciąg znaków = katalog; pełna konfiguracja; lub `false` |
| `staticCheckoutFiles` | Dokładne, względne wobec `cwd` śledzone statyczne zasoby przeglądarkowe (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) w klasycznych aplikacjach z `watch: false` kwalifikujących się do `omnitron sdk reattest` wyłącznie na podstawie checkoutu |

Wpis ekosystemu opisuje jedną aplikację. Liczbę replik deklaruje się w poszczególnych wpisach procesów `defineSystem` za pomocą `processes[].instances`; klasyczny wpis `script` uruchamia jeden proces. Nie istnieje globalne nadpisanie `instances` na poziomie całej aplikacji. Mnożnik inny niż jednostkowy w istniejącej konfiguracji jest odrzucany przed zmianami cyklu życia zamiast cichego uruchamiania mniejszej liczby procesów niż zażądano. Zmiana rozmiaru puli w czasie wykonania wykorzystuje polecenie `omnitron scale <app> <count> --process <pool>` i nie nadpisuje zadeklarowanej topologii.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` zawiera od 1 do 16 unikalnie nazwanych testów kontrolnych. `intervalMs` (1–300 sekund, domyślnie 5 sekund) ogranicza ponowne wykorzystanie wyniku; `timeoutMs` (100 ms–10 sekund, domyślnie 3 sekundy) ogranicza czas każdego sprawdzenia HTTP. Sondy HTTP deklarują `url`, opcjonalny kod sukcesu `expectedStatus` oraz opcjonalne pole `expect` z 1–16 dokładnymi skalarnymi polami JSON. Jedna sonda pulsu (heartbeat) na klasyczną aplikację deklaruje `file` względny wobec `cwd` oraz `maxAgeMs` (1 sekunda–24 godziny). W tym raporcie należy łączyć wiele sprawdzeń domenowych. Aplikacje bootstrap raportują wykonaną pracę poprzez `hooks.onHealthCheck`. Zobacz [przykłady gotowości i sygnałów heartbeat](./diagnostics.md#classic-services-and-completed-work).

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
testowy; `['test/**']` nie jest wzorcem glob i nie dopasowuje żadnego segmentu. Domyślne wykluczenia obejmują
`node_modules`, `dist`, `.git` oraz katalogi testowe. Zmiany w źródłach rozruchowych wykorzystują
graf importów kompilatora, w tym biblioteki obszaru roboczego. Zobacz
[przepis deweloperski](./recipes.md), aby poznać oba tryby obserwatora.

Obserwowanie (`watch`) to polityka aplikacji w ramach współdzielonego właściciela. Zainstalowane wydania są
wykluczone zarówno z obserwatorów, jak i z kompilacji źródeł, nawet jeśli inne aplikacje
działają w trybie deweloperskim. Ich `releaseRoot` wyznacza granicę zainstalowanego wykonania;
potwierdzenia uruchomienia i weryfikacje integralności nadal uwierzytelniają jej pliki. Nie dodawaj
`releaseRoot` do wpisu źródłowego, aby ominąć dopuszczenie wydania.

`watch: false` wyłącza automatyczne przebudowywanie i restartowanie dla wpisu źródłowego;
jawny restart nadal kompiluje jego bieżące źródła TypeScript. Wyłączenie obserwowania
oczekuje na zwolnienie obserwatora i anuluje zakolejkowane automatyczne restarty. Jego włączenie
uzgadnia zmiany wprowadzone w czasie, gdy było wyłączone, bez konieczności kolejnej edycji.

Jeśli aplikacja zostanie jawnie zredefiniowana w momencie, gdy restart już ją zatrzymuje,
wcześniejsze żądanie restartu zostaje anulowane, w tym przy identycznej redefinicji.
Aplikacja pozostaje zatrzymana ze swoją bieżącą definicją; zweryfikuj ją i uruchom
jawnie. Samo wyłączenie globalnego obserwowania pozwala już dopuszczonemu restartowi
zakończyć się, gdy definicja aplikacji nie uległa zmianie.

Zatrzymanie i wznowienie zainstalowanego stosu zachowuje jego zweryfikowane wydanie niezależnie
od tej polityki obserwowania. Gwarancje te wymagają zaktualizowanego właściciela wykonania; aktualizacja
samego kontrolera nie może zmienić obserwatora załadowanego już w starszym właścicielu.

### `IStackConfig` {#istackconfig}

Stos wyznacza zakres środowiska w ramach projektu. Rozruch i automatyczne odzyskiwanie
dopuszczają włączone stosy niezależnie: lokalna dostępność Dockera nie blokuje
zdalnego podłączania ani stosów korzystających z infrastruktury zewnętrznej. Błędy aprowizacji
pozostają powiązane z danym stosem, który ponawia próby z własnym wykładniczym
opóźnieniem od jednej do piętnastu minut. Działające i zdegradowane stosy pozostają pod
nadzorem aplikacji; odzyskiwanie nie restartuje ich w całości.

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
| `type`            | `local` — pojedynczy host; `remote` — pojedynczy host zdalny; `cluster` — wiele węzłów |
| `infrastructureOwnership` | `stack` (domyślnie) jest właścicielem aprowizacji/migracji; `controller` to wygenerowana alokacja węzła niebędącego właścicielem; `external` używa jawnie skonfigurowanych istniejących usług |
| `managedOrigin`   | Wymagane powiązanie źródłowego projektu/stosu dla alokacji `controller`; nigdy nie jest wnioskowane na podstawie nazwy bazowej projektu |
| `watch`           | Domyślnie `true` dla zarządzanych aplikacji źródłowych; w razie potrzeby wyłącz jawnie |
| `nodes`           | Dla `remote`/`cluster`: lista uczestników `IStackNode`                              |
| `infrastructure`  | Nadpisanie na poziomie stosu dla `infrastructure` ekosystemu                        |
| `settings`        | Prefiks kontenerów, przesunięcia portów, env, poziom logowania                      |
| `apps`            | `'all'` lub jawna lista — które aplikacje ekosystemu działają w tym stosie          |
| `portRange`       | Automatyczne przydzielanie portów dla usług stosu w tym zakresie                    |
| `serviceOverrides`| Nadpisanie per usługa zadeklarowanej infrastruktury (wskazanie na zewnętrzny host itp.) |
| `capacity`        | Opcjonalne `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, opcjonalnie `monthlyCostPerHost`) używane przez `omnitron topology capacity` oraz dopuszczenie wstrzymania wdrożenia kroczącego |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Lokalne u odbiorcy wskaźniki zainstalowanych zweryfikowanych wydań (nigdy nieprzekazywane przez RPC przekazania) |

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

Każdy zdalny węzeł uruchamia własnego demona omnitron (zazwyczaj jako
**slave**). Demon główny (master) koordynuje replikację stanu za pośrednictwem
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
| `one_for_one`   | Restartuje tylko aplikację, która uległa awarii; pozostałe działają dalej |
| `one_for_all`   | Restartuje wszystkie aplikacje, gdy jedna ulegnie awarii (atomowy restart stosu) |
| `rest_for_one`  | Restartuje aplikację po awarii + każdą aplikację uruchomioną po niej (naprawa kaskadowa) |

Wartości domyślne: `one_for_one` / `5` restartów / okno `60 000` ms /
opóźnienie wykładnicze `{ initial: 1 000, max: 30 000, factor: 2 }`.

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
| `healthCheck.interval`    | Jak często uruchamiane są sondy (domyślnie 15 s) |
| `healthCheck.timeout`     | Limit czasu na sondę (domyślnie 5 s)            |
| `metrics.interval`        | Częstotliwość próbkowania (domyślnie 5 s)       |
| `metrics.historyMaxAge`   | Czas przechowywania trwałej historii (domyślnie `7d`); Titan waliduje czas trwania |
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

`maxSize` i `maxFiles` ograniczają rotowane **pliki** na dysku.
`databaseRetentionDays` ogranicza **tabelę** — inny magazyn o
innym trybie awarii, a dopóki to ustawienie nie istniało, tabela nie miała żadnego limitu:
host deweloperski osiągnął 13 GB w tabeli `logs`. Dwa tygodnie to wystarczająco długo, aby
zbadać incydent z weekendu, i na tyle krótko, aby tabela przestała
być największym obiektem na dysku.

Retencja usuwa wiersze; nie zmniejsza rozmiaru pliku. Postgres zachowuje zwolnione
strony wewnątrz tabeli i wykorzystuje je ponownie, więc tabela, która była duża, pozostaje
duża na dysku — `doctor` zgłasza to osobno jako `db.bloated` i informuje, aby
odzyskać miejsce za pomocą `VACUUM FULL` lub `pg_repack`. Tabela `logs` znacznie większa niż
liczba jej aktywnych wierszy oznacza, że retencja działa, a miejsce po prostu nie jest
zwracane.

Demon **wyłącza** retencję, gdy klucz jest nieobecny w otrzymywanej przez niego
konfiguracji — błędna wartość domyślna wybrana wewnątrz kolektora usunęłaby historię,
o której usunięcie nikt nie prosił. Konfiguracje ładowane w standardowy sposób zawierają powyższą
wartość domyślną; konfiguracje składane ręcznie jej nie mają.

Nadpisania per aplikacja znajdują się w `IAppDefinition.observability.logging`
(zobacz `defineSystem` poniżej).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Po skonfigurowaniu Omnitron aprowizuje po jednym kontenerze bramy OpenResty/Lua
na stos — reverse proxy, tryb konserwacji (sterowany
z poziomu Redisa), ograniczanie liczby żądań (rate limiting), przyszłe PoW captcha.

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

| Pole             | Typ                                                                                                                                      | Wymagane |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                                 |    ✓     |
| `version`        | `string`                                                                                                                                 |    ✓     |
| `processes`      | `IProcessEntry[]` — musi zawierać ≥ 1                                                                                                    |    ✓     |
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

Każdy wpis staje się dokładnie jednym procesem potomnym (lub pulą N procesów, gdy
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

#### Topologia — siatka usług międzyprocesowych {#topology--cross-process-service-mesh}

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
  z tego procesu i rejestruje proxy w prywatnym kontekście Netron aplikacji.
  Pule korzystają z równoważonego przekierowywania wywołań; singletony podążają
  za swoim bieżącym procesem potomnym.
- `access: [...]` — lista nazw usług Netron, których ten proces
  potrzebuje. Etap bootstrap wstrzykuje obiekty proxy do kontenera DI pod
  tokenem `createToken('topology:{ServiceName}')`.

Nazwy usług są rozwiązywane w obrębie jednego uruchomienia aplikacji. Identyczne nazwy
w innym projekcie lub stosie są niezależne; zduplikowani dostawcy wewnątrz jednej
aplikacji powodują błąd uruchomienia. Zobacz [izolacja usług aplikacji](./topology.md#application-service-isolation).

`access` deklaruje wstrzykiwane obiekty proxy usług siostrzanych. Procesy w jednej aplikacji
współdzielą jej prywatną przestrzeń nazw usług. Nie tworzy to izolacji na poziomie systemu
operacyjnego ani autoryzacji dla poszczególnych metod między tymi procesami siostrzanymi.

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
dodaje lub usuwa workery na podstawie wartości docelowych. Strategia `fixed`
utrzymuje zadeklarowaną liczbę `instances` niezależnie od obciążenia.

#### Uwierzytelnianie dla pojedynczego procesu {#per-process-auth}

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

Znajduje się w `config/default.json` pod kluczem `omnitron` (a nie w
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
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja współdzieli kontener Redis stosu z przypisanym indeksem bazy DB) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — niestandardowe kontenery |

`services` włącza współdzielone mechanizmy, które demon spina dla Ciebie automatycznie,
a nie infrastrukturę, którą udostępnia:

| Flaga | Co spina |
| ----- | -------- |
| `discovery` | Rejestruje aplikację w usłudze wykrywania usług |
| `notifications` | Łączy aplikację z bazą Redis powiadomień |
| `pricing` | Wstrzykuje `pricingRedis` — host, port, hasło oraz **indeks bazy Redis należącej do aplikacji pricing** — dzięki czemu ta aplikacja może odczytywać dane cenowe u źródła zamiast odpytywać przez RPC |

Warto wiedzieć o istnieniu flagi `pricing`: z założenia działa ona między
aplikacjami, indeks bazy danych przydziela demon, a nie konfiguruje go
programista, i nic innego nie daje aplikacji połączenia z instancją Redis innej aplikacji.

Omnitron odczytuje te ustawienia, udostępnia brakującą infrastrukturę i
wstrzykuje rozwiązane zmienne środowiskowe (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) do aplikacji przy starcie. Aplikacja nigdy nie wpisuje na sztywno
adresów infrastruktury.

→ Pełna dokumentacja referencyjna: [Infrastruktura](./infrastructure.md).

### Hooki cyklu życia {#lifecycle-hooks}

Hooki na poziomie aplikacji i procesu mają ten sam kształt:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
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

Hooki na poziomie procesu nadpisują hooki aplikacji. Użyj `beforeStart` do
podstawowej weryfikacji schematu, `prepare` (z `activation: 'after-ready'` w procesach
jednoinstancyjnych, zamiast `afterStart`), aby uzależnić aktywację od potwierdzonej gotowości
workerów i sond (gdy dowolny proces deklaruje `activation`, domyślny `shutdown.timeout`
wynosi `15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` do wstępnego rozgrzewania pamięci podręcznej,
a `onHealthCheck` do zgłaszania niestandardowych testów do sondy kondycji. Zwracaj nazwane
obiekty `checks` z użytecznymi wartościami `message`: dowolne dodatkowe pola, takie jak `details`,
nie są częścią kontraktu kondycji procesu. Demon zachowuje nazwy testów i komunikaty
zarówno dla CLI, jak i dla Console. Zobacz [gotowość domenowa](./diagnostics.md#domain-readiness).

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

Niestandardowe trasy działają obok usług udostępnianych przez Netron w ramach tego
samego transportu HTTP.

## Konfiguracja demona — `IDaemonConfig` (nie konfiguracja projektu) {#daemon-config--idaemonconfig-not-project-config}

Własna konfiguracja demona — ścieżki, porty, rola, klaster, sekrety,
monitor kondycji — **nie** znajduje się w `omnitron.config.ts`. Wartości domyślne
są wbudowane (zobacz [Demon / domyślna konfiguracja](./daemon.md#daemon-configuration)).
Obsługiwane zasady instancji należy zapisywać w `~/.omnitron/config.json` (lub w wybranym
katalogu `OMNITRON_HOME`). Flagi CLI oraz zmienne środowiskowe nadpisują wyłącznie te ustawienia,
które jawnie udostępniają. Są to ustawienia startowe, a nie modyfikacje dokonywane na żywo.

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

Trzy dodatkowe ustawienia na poziomie instancji są przechowywane w `SavedDaemonConfig`
(`~/.omnitron/config.json`), a nie bezpośrednio w `IDaemonConfig`: `webapp?: boolean`
(czy uruchamiać serwer Console automatycznie), `releaseStore?: ReleaseStoreConfig`
(magazyn artefaktów zgodny z S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
oraz `storageRoots?: StorageRootPolicy` (lokalne tożsamości systemów plików instancji zapisywane przez
`omnitron storage roots`, możliwe do początkowego zainicjowania przez `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` i `OMNITRON_STORAGE_SCRATCH_ROOT`, i nigdy niescalane
z ustawieniami demona widocznymi przez RPC).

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
Pominięcie ustawia 30 minut. Ten sam budżet czasu obejmuje każdy lokalny lub kontenerowy (Docker)
zrzut i przywracanie bazy PostgreSQL, w tym strumienie, kompresję i trwałą publikację pliku.
Nieprawidłowe wartości blokują uruchomienie przed udostępnieniem RPC kopii zapasowych
i harmonogramów. Transfery obiektów S3 oraz archiwa Tor nie korzystają z tego ustawienia.

Zmienioną politykę załaduj poprzez planowany restart albo zweryfikowaną
[wymianę backendu](./backend-handoff.md). Odczytaj obowiązującą wartość
`databaseTimeoutMs` oraz ostatni zaplanowany przebieg za pomocą
`omnitron backup schedules --json`. Limit czasu obejmuje czas spędzony na zapisie
rosnącego archiwum. Po jego upływie diagnostyka raportuje fazę oraz liczbę
przetworzonych bajtów archiwum. W przypadku zrzutu gzip jest to liczba bajtów po kompresji.
PostgreSQL raportuje postęp nieskompresowanego transferu osobno. Zwiększając budżet czasu,
upewnij się, że pamięć masowa pomieści całe archiwum. Instrukcje SQL zastosowane przed
wygaśnięciem przywracania mogą pozostać w bazie danych. Zobacz [kopie zapasowe i przywracanie](./cli.md#backups).

#### Wykluczanie lokalnych baz danych z zaplanowanych zrzutów {#scheduled-database-exclusions}

Wersja źródłowa 0.4.13 dodaje pole `backups.scheduledDatabaseExclusions` do pliku
`config.json` demona. Ustaw je jako listę dokładnych
celów `project/stack/database`. Wpis o nazwie `project/stack` obejmuje każdą
bazę PostgreSQL w tym stosie na tym hoście. Na przykład programista może
wykluczyć odtwarzalną pamięć podręczną oraz środowisko robocze (scratch), podczas gdy istniejący
harmonogram godzinowy nadal chroni pozostałe bazy danych.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Pominięta lub pusta lista uwzględnia każdą kwalifikującą się bazę danych. Demon stosuje
tę politykę przy uruchomieniu do zaplanowanych przebiegów `all`, `full` oraz pojedynczych baz danych.
Kopie zapasowe płaszczyzny sterowania, stanu demona i innych zasobów zachowują swój zwykły zakres.
Po zweryfikowanym restarcie lub wymianie backendu polecenie `omnitron backup schedules --json`
wyświetla załadowane wykluczenia, osiągalne bazy danych, które obejmują, oraz wykluczenia
zarejestrowane przez każdy przebieg. Ręczne tworzenie kopii zapasowych i przywracanie nadal używa
zapisanego źródła bazy danych. Zaplanowana rotacja zachowuje archiwa należące do wykluczonej
bazy danych. Zachowuje także starsze archiwa, gdy ich zapisane źródło mogłoby pasować do wykluczenia.
Pozostałe bazy danych zachowują swoją zwykłą rotację.

## Obiekty DTO środowiska uruchomieniowego (zwracane przez RPC) {#runtime-dtos-returned-by-rpc}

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
  workspace?: string;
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

Zdefiniowane w `src/config/types.ts` — dokładne kształty pól znajdziesz w tym pliku
(`AggregatedHealthDto.apps[name]` zawiera również opcjonalne pole `observedAt`). CLI i aplikacja webowa
korzystają z nich bezpośrednio poprzez typowanego klienta `DaemonClient`.

## Walidacja {#validation}

`defineSystem()` wykonuje walidację synchronicznie podczas ładowania modułu za pomocą `validateProcessTopology`
(eksportowanej również z `@omnitron-dev/omnitron` oraz `@omnitron-dev/omnitron/config`):

| Sprawdzenie                                   | Rzucany wyjątek                                 |
| --------------------------------------------- | ----------------------------------------------- |
| Brakujące lub niebędące ciągiem znaków `name` | `DefineSystemError`                             |
| Puste `processes`                             | `DefineSystemError('At least one process must be defined')` |
| Deskryptory procesów inne niż zwykłe obiekty lub nieenumerowalne | `DefineSystemError` (`validateProcessTopology`) |
| Proces bez `name`                             | `DefineSystemError('Every process must have a name')` |
| Proces bez `module`                           | `DefineSystemError('Process X must have a module path')` |
| Zduplikowana nazwa procesu                    | `DefineSystemError('Duplicate process name X')` |
| Port HTTP niebędący liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket niebędący liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Stały port HTTP/WS przy `instances > 1` lub nakładające się adresy nasłuchiwania (`0.0.0.0`, `[::]`, kanonikalizowany IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Nieprawidłowe granice autoskalowania (muszą spełniać warunek `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` przy `instances > 1`, braku `hooks.prepare` lub w połączeniu z `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` na procesie bez portu HTTP/WS lub z polityką nienadającą się do serializacji | `DefineSystemError` (`validateRateLimits`) |

Nieprawidłowe konfiguracje kończą się błędem na etapie `import('bootstrap.js')` — demon
ujawnia błąd i oznacza aplikację jako `errored`.

## Zachowanie loadera {#loader-behaviour}

`loadEcosystemConfig(cwd)` w `loader.ts` sprawdza pliki `omnitron.config.ts`,
`omnitron.config.js` i `omnitron.config.mjs` **bezpośrednio w `cwd`** — nie
przeszukuje katalogów nadrzędnych. Podczas uruchamiania `omnitron up` rozwiązywanie konfiguracji sprawdza kolejno:

1. Jawnie podaną opcję `--config <path>`.
2. Jawnie podaną opcję `--project <name>` w rejestrze projektów.
3. Zarejestrowany projekt pasujący do `cwd` (`omnitron.config.ts` bezpośrednio w `cwd`).
4. Pierwszy zarejestrowany projekt, a następnie `loadEcosystemConfig(cwd)`.

Zdefiniowane przez użytkownika stosy zapisane w `omnitron.stacks.json` w katalogu projektu są
scalone poniżej deklaracji z `omnitron.config.ts` (`config.stacks` ma
pierwszeństwo w przypadku kolizji nazw). `@omnitron-dev/omnitron/config` eksportuje również
`createOmnitronConfigSchema(z)` (walidator Zod dla bloku `omnitron` w
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` oraz `DAEMON_SERVICE_ID`.

`cwd` w `IEcosystemAppEntry` jest automatycznie ustawiane na katalog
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
  - `nginx/` — konfiguracje bramy (wskazywane przez ecosystem.gateway)
- `package.json`
:::

## Antywzorce {#anti-patterns}

- **Umieszczanie sekretów w `omnitron.config.ts`.** Ten plik trafia do
  repozytorium. Użyj `omnitron secret set` i odczytuj je przez `process.env`
  wewnątrz aplikacji.
- **Mieszanie `bootstrap` i `script` w tej samej aplikacji.** Wybierz jedno:
  `bootstrap` dla nowego kodu, `script` wyłącznie dla starszych, klasycznych
  aplikacji.
- **Wpisywanie numerów portów na sztywno między stosami.** Używaj `portOffsets`, aby
  środowiska dev i staging mogły współistnieć na jednym hoście.
- **`instances > 1` bez `topology.expose`.** Workery w puli
  są niewidoczne dla sąsiednich procesów bez `expose`. Dodaj tę opcję albo
  zrezygnuj z puli.
- **`critical: true` wszędzie.** Wtedy każda awaria zatrzymuje
  demona. Zarezerwuj `critical` dla jednej aplikacji, której brak
  rzeczywiście unieważnia całe wdrożenie.
- **Ręczne edytowanie `config/default.json` w celu dodania infrastruktury**
  zamiast użycia `OmnitronAppConfig`. Schemat podlega
  walidacji — podejście deklaratywne jest właściwą ścieżką.

## Polityka interaktywnego SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` akceptuje opcje `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` oraz `disconnectTimeoutMs` podczas programowego konstruowania lub uruchamiania demona (`DaemonStartOptions`). Nie jest to odczytywane z `omnitron.config.ts`. Zobacz [tabelę polityki SSH i wartości domyślne](./terminal.md#session-lifetime-and-limits).


## Eksporty obszaru roboczego plików {#file-workspace-exports}

Sekcja `files` w `~/.omnitron/config.json` konfiguruje dostęp administratora do plików na poziomie węzła; nie jest to ustawienie ekosystemu projektu. Jej pominięcie udostępnia system plików `/` w ramach uprawnień systemowych demona. Ustaw `enabled: false` lub `roots: []`, aby wyłączyć eksporty. Jawna tablica `roots` zastępuje wartość domyślną wpisami `{ id, label, path, readOnly? }`. Zobacz [Obszar roboczy plików](./files.md#configure-access-per-node), aby poznać przykłady konfiguracji i ograniczenia.

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — czym sterują te konfiguracje
- [Demon](./daemon.md) — własna konfiguracja i cykl życia
- [Orkiestrator](./orchestrator.md) — czym staje się `defineSystem`
  przy uruchomieniu
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig`
- [CLI](./cli.md) — polecenia odczytujące tę konfigurację
