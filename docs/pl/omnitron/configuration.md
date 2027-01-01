---
sidebar_position: 7
id: "pl/omnitron/configuration"
slug: "/pl/docs/omnitron/configuration"
title: "Konfiguracja"
description: "Wszystkie pola omnitron.config.ts, defineEcosystem() i defineSystem()."
locale: "pl"
canonicalId: "omnitron/configuration"
canonicalSha256: "231866d03fd7c92c"
---

# Konfiguracja {#configuration}

Jedno repozytorium to jeden [projekt z wieloma stosami](./projects.md). Użyj konfiguracji
głównej dla współdzielonych definicji aplikacji; dodatkowe konfiguracje mogą
dostarczać nazwane stosy bez tworzenia kolejnych projektów.

Omnitron opiera się na dwóch plikach:

| Plik | Przeznaczenie | Importy |
| ---- | ------------- | ------- |
| `omnitron.config.ts` (katalog główny repozytorium) | **Ekosystem** — jakie aplikacje istnieją, stosy, infrastruktura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (na aplikację) | **System** — jakie procesy uruchamia aplikacja | `defineSystem({ ... })` |

Ekosystem eksportuje dane lub fabrykę jako `default`; plik bootstrap eksportuje
definicję systemu. Loader ekosystemu sprawdza wybrany katalog projektu w poszukiwaniu
`omnitron.config.ts`, następnie `.js`, a potem `.mjs`. Jawny plik można wskazać za pomocą
`loadEcosystemConfigFile`. Demon odczytuje plik bootstrap każdej aplikacji przy starcie.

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

Nadzorca, monitorowanie i logowanie używają wartości domyślnych, gdy ich sekcje konfiguracyjne zostaną pominięte.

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

`runtime` jest fazą domyślną. Zwykły kreator wydań dostarcza wartość `release`;
nie musi odczytywać tokenu z przykładu. Wybrana w przykładzie aplikacja nadal
musi deklarować bootstrap, skrypt lub dokładną referencję wydania. Dane wejściowe
budowania oraz zaimportowane rejestracje uczestniczą w procesie [dopuszczenia źródeł](./releases.md).

Każdy odczyt ewaluuje rzeczywisty plik oraz jego pełny natywny graf importów w nowym,
krótko żyjącym procesie. Zmiana importu przechodniego zaczyna działać przy następnym
przeładowaniu; nie jest zachowywana żadna pamięć podręczna ESM ani CommonJS z wcześniejszego
wyboru. TypeScript, `import.meta.url`, `createRequire`, katalog roboczy wywołania oraz bieżące
środowisko zachowują swoje normalne znaczenie. Względne ścieżki aplikacji są następnie
zakotwiczane w katalogu konfiguracji; jawna ścieżka bezwzględna `cwd` zostaje zachowana.

Fabryka zwraca zwykłe obiekty deklaratywne, tablice oraz skończone wartości prymitywne.
Opcjonalne wartości `undefined` są zachowywane. Funkcje wewnątrz wyniku, akcesory,
instancje klas, cykle, symbole oraz wartości `bigint` są odrzucane, a nie po cichu
usuwane czy konwertowane. Wykonywalne hooki cyklu życia umieszczaj w `defineSystem`,
a nie w wyniku ekosystemu. Fabryka nie może uruchamiać usług ani polegać na zmianie
`process.env` kontrolera: jej proces kończy działanie po odczycie. Konfiguracja pozostaje
zaufanym kodem wykonywalnym z dostępem do systemu plików i sieci; ta izolacja kontroluje
świeżość i czas życia, a nie uprawnienia.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ma domyślnie wartość 60 sekund i przyjmuje dodatnią
wartość do dziesięciu minut. Odczyty definicji i ekosystemu korzystają z tego samego cyklu
życia procesu potomnego: wywołujący czeka na wynik i zakończenie procesu, przekroczenie
limitu czasu zabija proces czytający, a rozłączenie rodzica kończy oczekujący odczyt
asynchroniczny. Wyjście jest prywatne i ograniczone do 1 MiB; zwracane dane mają limit 16 MiB.
Błędy zachowują ograniczony rozmiarowo powód i przyczynę z zanonimizowanymi poświadczeniami.
Wyjście z importów nie zanieczyszcza wyjścia JSON z CLI.

### Pola najwyższego poziomu — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Pole           | Typ                                                        | Wymagane | Domyślnie                            |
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
| `bootstrap`     | Ścieżka do źródłowego lub skompilowanego pliku bootstrap, względna do `cwd` lub bezwzględna |
| `script`        | Ścieżka do klasycznego pliku `main.ts` (starsze aplikacje jednoprocesowe) |
| `enabled`       | `false` pomija aplikację podczas `startAll`                               |
| `critical`      | Awaria przekraczająca `maxRestarts` powoduje zatrzymanie **demona**       |
| `dependsOn`     | Oczekiwanie na zgłoszenie zdrowego stanu przez te aplikacje przed uruchomieniem bieżącej |
| `env`           | Zmienne środowiskowe na poziomie aplikacji łączone nad zmiennymi procesu  |
| `cwd`           | Katalog bazowy dla ścieżek względnych; automatycznie ustawiany na katalog konfiguracji |
| `restartPolicy` | Nadpisanie `supervision` ekosystemu dla konkretnej aplikacji (w tym `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) importujące zweryfikowany artefakt wydania producenta |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Skompilowany punkt wejścia, punkt wejścia weryfikacji tylko dla żądań oraz katalog główny granicy instalacji dla aplikacji opartych na wydaniach |
| `startupTimeout`| Maks. liczba ms na uzgodnienie gotowości przed uznaniem startu za nieudany (domyślnie: `60_000` ms dla procesów potomnych bootstrap, `30_000` ms dla klasycznych aplikacji `script`) |
| `watch`         | Śledzenie plików w trybie deweloperskim: ciąg znaków=katalog; pełna konfiguracja; lub `false` |
| `staticCheckoutFiles` | Dokładne śledzone statyczne zasoby przeglądarkowe względem `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) w klasycznych aplikacjach z `watch: false` kwalifikujące się do wyłącznie-checkoutowego `omnitron sdk reattest` |

Wpis ekosystemu opisuje jedną aplikację. Liczbę replik deklaruje się w poszczególnych
wpisach procesów `defineSystem` za pomocą `processes[].instances`; klasyczny wpis
`script` uruchamia jeden proces. Nie istnieje ogólnoaplikacyjne nadpisanie `instances`.
Mnożnik inny niż jedność w istniejącej konfiguracji jest odrzucany przed zmianami
cyklu życia, zamiast po cichu uruchamiać mniej procesów niż zażądano. Zmiana rozmiaru
puli w czasie wykonania używa `omnitron scale <app> <count> --process <pool>` i nie
przepisuje zadeklarowanej topologii.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` zawiera 1–16 unikalnie nazwanych kontroli. `intervalMs` (1–300 sekund,
domyślnie 5 sekund) ogranicza ponowne użycie wyników; `timeoutMs` (100 ms–10 sekund,
domyślnie 3 sekundy) ogranicza każdą kontrolę HTTP. Sondy HTTP deklarują `url`,
opcjonalny kod sukcesu `expectedStatus` oraz opcjonalne `expect` zawierające 1–16
dokładnych pól skalarnych JSON. Jedna sonda heartbeat na klasyczną aplikację deklaruje
`file` względny wobec `cwd` oraz `maxAgeMs` (1 sekunda–24 godziny). W tym raporcie
można łączyć wiele kontroli domenowych. Aplikacje bootstrap raportują ukończoną pracę
poprzez `hooks.onHealthCheck`. Zobacz [przykłady gotowości i heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Obserwator systemu plików porównuje całe segmenty ścieżek: `['test']` wyklucza katalog testowy; `['test/**']` nie jest wzorcem glob i nie pasuje do żadnego segmentu. Wartości domyślne obejmują katalogi `node_modules`, `dist`, `.git` oraz katalogi testowe. Zmiany w źródłach rozruchowych korzystają z grafu importów kompilatora, w tym z bibliotek w przestrzeni roboczej. Zobacz [recepturę deweloperską](./recipes.md), aby poznać oba tryby działania obserwatora.

Obserwowanie zmian (`watch`) jest polityką na poziomie aplikacji w ramach współdzielonego właściciela wykonania. Zainstalowane wydania są wykluczone zarówno z obserwatorów plików, jak i z kompilacji źródeł, nawet jeśli inne aplikacje działają w trybie deweloperskim. Ich pole `releaseRoot` wyznacza granicę zainstalowanego środowiska uruchomieniowego; potwierdzenia uruchomienia oraz weryfikacja integralności nadal uwierzytelniają znajdujące się tam pliki. Nie dodawaj `releaseRoot` do wpisu źródłowego, aby ominąć procedurę dopuszczania wydania.

Ustawienie `watch: false` wstrzymuje automatyczne przebudowywanie i restartowanie dla wpisu źródłowego; jawny restart nadal kompiluje bieżące źródła TypeScript. Wyłączenie obserwacji oczekuje na zamknięcie obserwatora i anuluje zakolejkowane automatyczne restarty. Ponowne włączenie uzgadnia zmiany wprowadzone w czasie, gdy obserwacja była wyłączona, bez konieczności wykonywania kolejnej edycji.

Jeśli aplikacja zostanie jawnie przedefiniowana w trakcie, gdy restart już ją zatrzymuje, wcześniejsze żądanie restartu zostaje anulowane — dotyczy to również identycznej redefinicji. Aplikacja pozostaje zatrzymana z bieżącą definicją; sprawdź jej stan i uruchom ją jawnie. Samo wyłączenie globalnego obserwatora pozwala natomiast dokończyć już dopuszczony restart, gdy definicja aplikacji nie uległa zmianie.

Zatrzymanie i wznowienie zainstalowanego stosu zachowuje jego zweryfikowane wydanie niezależnie od tej polityki `watch`. Gwarancje te wymagają zaktualizowanego właściciela wykonania; aktualizacja samego kontrolera nie zmieni obserwatora załadowanego już w starszym właścicielu.

### `IStackConfig` {#istackconfig}

Stos wyznacza zakres środowiska w ramach projektu. Rozruch i automatyczne przywracanie dopuszczają włączone stosy niezależnie: dostępność lokalnego Dockera nie blokuje podłączania zdalnego ani stosów korzystających z infrastruktury zewnętrznej. Błędy aprowizacji pozostają przypisane do danego stosu, który ponawia próby z własnym wykładniczym czasem oczekiwania od jednej do piętnastu minut. Działające oraz zdegradowane stosy pozostają pod nadzorem aplikacji; mechanizm odzyskiwania nie restartuje ich w całości.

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

| Pole              | Działanie                                                                           |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — pojedynczy host; `remote` — pojedynczy zdalny host; `cluster` — konfiguracja wielowęzłowa |
| `infrastructureOwnership` | `stack` (domyślnie) odpowiada za aprowizację i migracje; `controller` to wygenerowana alokacja węzła niebędąca właścicielem; `external` korzysta z jawnie skonfigurowanych istniejących usług |
| `managedOrigin`   | Wymagane powiązanie ze źródłowym projektem/stosem dla alokacji `controller`; nigdy nie jest wywnioskowywane z nazwy bazowej projektu |
| `watch`           | Domyślnie `true` dla zarządzanych aplikacji źródłowych; w razie potrzeby wyłącz jawnie |
| `nodes`           | Dla `remote`/`cluster`: lista uczestników `IStackNode`                              |
| `infrastructure`  | Nadpisanie konfiguracji `infrastructure` ekosystemu na poziomie stosu               |
| `settings`        | Prefiks kontenerów, przesunięcia portów, zmienne środowiskowe, poziom logowania     |
| `apps`            | `'all'` lub jawna lista — które aplikacje z ekosystemu działają w tym stosie        |
| `portRange`       | Automatyczne przydzielanie portów dla usług stosu w obrębie tego zakresu            |
| `serviceOverrides`| Nadpisanie zadeklarowanej infrastruktury dla pojedynczej usługi (np. wskazanie zewnętrznego hosta itp.) |
| `capacity`        | Opcjonalne `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, opcjonalne `monthlyCostPerHost`) używane przez `omnitron topology capacity` oraz przy dopuszczaniu wstrzymania podczas wdrożeń kroczących |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Lokalne dla odbiorcy wskaźniki instalacji zweryfikowanych wydań (nigdy nie są przekazywane przez RPC przekazania) |

Tryby nieposiadające własności mają zastosowanie wyłącznie do lokalnych alokacji aplikacji. Zachowują one jawne ustawienia połączeń aplikacji, odrzucają deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślną infrastrukturę ekosystemu, która może należeć do innych stosów. Wykrywanie wymagań nie upoważnia węzła do tworzenia usług zastępczych ani uruchamiania ich migracji. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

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

Każdy zdalny węzeł uruchamia własnego demona omnitron (zazwyczaj w roli **slave**). Demon master koordynuje replikację stanu za pośrednictwem usługi `OmnitronSync`.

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

| Strategia       | Zachowanie                                                                         |
| --------------- | ---------------------------------------------------------------------------------- |
| `one_for_one`   | Restartuje tylko aplikację, która uległa awarii; pozostałe działają dalej          |
| `one_for_all`   | Restartuje wszystkie aplikacje w razie awarii jednej z nich (atomowy restart stosu) |
| `rest_for_one`  | Restartuje uszkodzoną aplikację oraz każdą aplikację uruchomioną po niej (naprawa kaskadowa) |

Wartości domyślne: `one_for_one` / `5` restartów / okno `60 000` ms / wykładniczy czas oczekiwania `{ initial: 1 000, max: 30 000, factor: 2 }`.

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
| `healthCheck.timeout`     | Limit czasu dla pojedynczej sondy (domyślnie 5 s) |
| `metrics.interval`        | Częstotliwość próbkowania (domyślnie 5 s)       |
| `metrics.historyMaxAge`   | Okres przechowywania trwałej historii (domyślnie `7d`); Titan waliduje ten czas trwania. Na zarządzanych węzłach master z wirtualnymi `storageRoots`, `ControllerMetricsStorage` chroni rezerwy przestrzeni hosta i dostosowuje częstotliwość archiwizacji ([obserwowalność](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Starsze ustawienie liczbowe; nie kontroluje trwałego magazynu |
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

Pola `maxSize` i `maxFiles` ograniczają rozmiar i liczbę rotowanych **plików** na dysku.
`databaseRetentionDays` ogranicza **tabelę** — inny rodzaj magazynu o odmiennym trybie awarii, a dopóki to pole nie istniało, tabela nie miała żadnego limitu: na hoście deweloperskim tabela `logs` urosła do 13 GB. Dwa tygodnie to wystarczająco dużo czasu, aby zbadać incydent z weekendu, a zarazem na tyle krótko, by tabela przestała być największym obiektem na dysku.

Retencja usuwa wiersze, ale nie zmniejsza samego pliku. Postgres zachowuje zwolnione strony wewnątrz tabeli i wykorzystuje je ponownie, więc tabela, która była duża, pozostaje duża na dysku — `doctor` raportuje to osobno jako `db.bloated` i podpowiada odzyskanie przestrzeni za pomocą `VACUUM FULL` lub `pg_repack`. Tabela `logs` znacznie większa, niż wynikałoby to z liczby bieżących wierszy, oznacza, że retencja działa, a jedynie miejsce nie jest zwracane do systemu plików.

Demon **wyłącza** retencję, gdy w otrzymanej konfiguracji brakuje tego klucza — błędna wartość domyślna ustawiona wewnątrz kolektora usuwałaby historię, o której usunięcie nikt nie prosił. Konfiguracje wczytywane standardową ścieżką zawierają powyższą wartość domyślną; konfiguracja złożona ręcznie już nie.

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

Po skonfigurowaniu Omnitron aprowizuje dla każdego stosu kontener bramy OpenResty/Lua — odwrotne proxy, tryb konserwacji (sterowany z Redisa), ograniczanie liczby żądań oraz w przyszłości captcha PoW.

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

| Pole             | Typ                                                                                                                                      | Wymagane |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                                 |    ✓     |
| `version`        | `string`                                                                                                                                 |    ✓     |
| `processes`      | `IProcessEntry[]` — musi zawierać ≥ 1                                                                                                    |    ✓     |
| `requires`       | `IAppRequirements` *(przestarzałe; użyj `omnitronConfig.infrastructure` w `config/default.json`)*                                        |          |
| `auth`           | Menedżer uwierzytelniania / konfiguracja JWT na poziomie aplikacji                                                                       |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                               |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                             |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                   |          |
| `omnitronConfig` | `OmnitronAppConfig` — deklaratywna infrastruktura (baza danych, redis, s3, niestandardowe usługi)                                        |          |
| `env`            | `Record<string, string>`                                                                                                                 |          |
| `cwd`            | `string`                                                                                                                                 |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                       |          |

### `IProcessEntry` — serce `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Każdy wpis staje się dokładnie jednym procesem potomnym (fork) lub pulą N procesów potomnych, gdy `instances > 1`.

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
  aplikacji. Pule korzystają z rozsyłania z równoważeniem obciążenia (load balancing);
  singletony podążają za swoim bieżącym procesem potomnym.
- `access: [...]` — lista nazw usług Netron, których potrzebuje ten
  proces. Bootstrap wstrzykuje proxy do kontenera DI pod kluczem
  `createToken('topology:{ServiceName}')`.

Nazwy usług są rozwiązywane w ramach jednego uruchomienia aplikacji. Identyczne nazwy
w innym projekcie lub stosie są niezależne; zduplikowani dostawcy w obrębie jednej
aplikacji powodują błąd uruchomienia. Zobacz [izolację usług aplikacji](./topology.md#application-service-isolation).

`access` deklaruje wstrzykiwane proxy sąsiednich procesów. Procesy w ramach jednej aplikacji
współdzielą jej prywatną przestrzeń nazw usług. Nie tworzy to izolacji na poziomie systemu
operacyjnego ani autoryzacji na poziomie poszczególnych metod między tymi procesami.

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
dodaje / usuwa workery w oparciu o docelowe progi. Strategia `fixed`
utrzymuje zadeklarowaną liczbę `instances` niezależnie od obciążenia.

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

`auth: false` jawnie wyłącza uwierzytelnianie; pominięcie tego pola powoduje
dziedziczenie konfiguracji uwierzytelniania aplikacji.

### `OmnitronAppConfig` — deklaratywna infrastruktura (`config/default.json` dla pojedynczej aplikacji) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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

| Pole              | Typ                                                           |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja otrzymuje własną bazę danych we współdzielonym kontenerze PostgreSQL stosu) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja współdzieli kontener Redis stosu z przypisanym indeksem bazy DB) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — niestandardowe kontenery |

`services` włącza współdzielone możliwości, które demon podłącza za Ciebie,
zamiast infrastruktury, którą sam aprowizuje:

| Flaga | Co podłącza |
| ----- | ----------- |
| `discovery` | Rejestruje aplikację w usłudze wykrywania usług (service discovery) |
| `notifications` | Łączy aplikację z bazą danych Redis powiadomień |
| `pricing` | Wstrzykuje `pricingRedis` — host, port, hasło oraz **własny indeks bazy danych Redis aplikacji wyceniającej (pricing)** — dzięki czemu ta aplikacja może odczytywać dane cenowe u źródła zamiast odpytywać przez RPC |

O fladze `pricing` warto wiedzieć: z założenia działa między aplikacjami,
indeks bazy danych jest przydzielany przez demona, a nie wpisywany ręcznie,
i nic innego nie daje aplikacji połączenia z bazą Redis innej aplikacji.

Omnitron odczytuje te ustawienia, aprowizuje brakującą infrastrukturę
i wstrzykuje rozwiązane zmienne środowiskowe (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) do aplikacji podczas startu. Aplikacja nigdy nie wpisuje
adresów infrastruktury na sztywno.

→ Pełna dokumentacja: [Infrastruktura](./infrastructure.md).

### Hooki cyklu życia {#lifecycle-hooks}

Pola `hooks` na poziomie aplikacji i procesu mają tę samą strukturę:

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

Hooki na poziomie procesu nadpisują hooki na poziomie aplikacji. Użyj `beforeStart`
do weryfikacji poprawności schematu, `prepare` (z `activation: 'after-ready'` w procesach
jednoinstancyjnych, zamiast `afterStart`) do uzależnienia aktywacji od zweryfikowanej gotowości
workera i sondy gotowości (gdy dowolny proces deklaruje `activation`, domyślna wartość
`shutdown.timeout` zmienia się na `15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` do
rozgrzewania pamięci podręcznej (cache priming), a `onHealthCheck` do zgłaszania niestandardowych
sprawdzeń do sondy zdrowia. Zwracaj nazwane wpisy `checks` z użytecznymi wartościami `message`:
dowolne dodatkowe pola, takie jak `details`, nie są częścią kontraktu kondycji procesu. Demon
zachowuje nazwy sprawdzeń i komunikaty zarówno dla CLI, jak i dla Console. Zobacz [gotowość domenową](./diagnostics.md#domain-readiness).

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

Niestandardowe trasy działają obok usług wystawianych przez Netron
w ramach tego samego transportu HTTP.

## Konfiguracja demona — `IDaemonConfig` (nie jest to konfiguracja projektu) {#daemon-config--idaemonconfig-not-project-config}

Własna konfiguracja demona — ścieżki, porty, rola, klaster, sekrety,
monitor kondycji — **nie** znajduje się w `omnitron.config.ts`. Wartości
domyślne są wbudowane (zobacz [Demon / domyślna konfiguracja](./daemon.md#daemon-configuration)).
Obsługiwane zasady dla instancji utrwalaj w `~/.omnitron/config.json` (lub w wybranym
katalogu `OMNITRON_HOME`). Flagi CLI i zmienne środowiskowe nadpisują wyłącznie ustawienia,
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
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Trzy dodatkowe ustawienia na poziomie instancji są przechowywane w `SavedDaemonConfig`
(`~/.omnitron/config.json`) zamiast bezpośrednio w `IDaemonConfig`: `webapp?: boolean`
(czy automatycznie uruchamiać serwer Console), `releaseStore?: ReleaseStoreConfig`
(magazyn artefaktów kompatybilny z S3: `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
oraz `storageRoots?: StorageRootPolicy` (lokalne dla instancji identyfikatory systemów plików
zapisywane przez `omnitron storage roots`, wstępnie zasilane za pomocą
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz
`OMNITRON_STORAGE_SCRATCH_ROOT`, nigdy niełączone z ustawieniami demona widocznymi przez RPC,
a ponadto aktywujące [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
na zarządzanych węzłach głównych (master) skonfigurowanych w trybie wirtualnym).

### Polityka kopii zapasowych baz danych {#database-backup-policy}

Scal to pole z istniejącym plikiem `config.json` demona, zachowując pozostałe
ustawienia oraz prywatne uprawnienia do pliku:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Wartość jest dodatnią liczbą całkowitą w milisekundach, maksymalnie `86400000` (24 godziny).
Pominięcie wybiera 30 minut. Ten sam budżet czasowy obejmuje każdy lokalny lub kontenerowy
(Docker) zrzut i przywracanie PostgreSQL, w tym strumienie, kompresję oraz trwałą
publikację pliku. Nieprawidłowe wartości uniemożliwiają uruchomienie jeszcze przed
udostępnieniem RPC kopii zapasowych i harmonogramów. Transfery obiektów S3 oraz archiwa Tor
nie korzystają z tego ustawienia.

Zmienioną politykę wczytaj poprzez planowany restart lub zweryfikowaną
[podmianę backendu](./backend-handoff.md). Odczytaj efektywną wartość
`databaseTimeoutMs` oraz ostatni zaplanowany przebieg poleceniem
`omnitron backup schedules --json`. Limit czasu obejmuje czas spędzony na zapisywaniu
rosnącego archiwum. Po wygaśnięciu limitu diagnostyka zgłasza fazę oraz liczbę
przetworzonych bajtów archiwum. W przypadku zrzutu gzip liczba ta oznacza bajty po
kompresji. PostgreSQL raportuje postęp nieskompresowanego transferu oddzielnie. Przed
zwiększeniem budżetu upewnij się, że pamięć masowa pomieści całe archiwum. Instrukcje
SQL zastosowane przed wygaśnięciem przywracania mogą pozostać w bazie danych. Zobacz [kopie zapasowe i przywracanie](./cli.md#backups).

#### Wykluczanie lokalnych baz danych z zaplanowanych zrzutów {#scheduled-database-exclusions}

Źródło w wersji 0.4.13 dodaje pole `backups.scheduledDatabaseExclusions` do pliku
`config.json` demona. Ustaw je jako listę dokładnych celów
`project/stack/database`. Wpis o postaci `project/stack` obejmuje każdą
bazę danych PostgreSQL w tym stosie na tym hoście. Przykładowo programista może
wykluczyć odtwarzalną pamięć podręczną oraz środowisko robocze (scratch), podczas gdy
istniejący harmonogram godzinowy nadal chroni pozostałe bazy danych.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Pominięta lub pusta lista uwzględnia każdą kwalifikującą się bazę danych. Demon stosuje
tę politykę przy uruchomieniu dla zaplanowanych przebiegów `all`, `full` oraz dla
pojedynczych baz danych. Kopie zapasowe warstwy sterowania (control-plane), stanu demona
i innych zasobów zachowują swój standardowy zakres. Po zweryfikowanym restarcie lub
podmianie backendu polecenie `omnitron backup schedules --json` pokazuje wczytane
wykluczenia, osiągalne bazy danych, które one obejmują, oraz wykluczenia odnotowane w
każdym przebiegu. Ręczne tworzenie kopii zapasowej i przywracanie nadal korzystają z
zapisanego pochodzenia bazy danych. Zaplanowana rotacja zachowuje archiwa należące do
wykluczonej bazy danych. Chroni również starsze archiwa, jeśli ich zapisane pochodzenie
mogłoby pasować do wykluczenia. Pozostałe bazy danych zachowują standardową rotację.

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

Zdefiniowane w `src/config/types.ts` — dokładne kształty pól sprawdzisz
w tym pliku (`AggregatedHealthDto.apps[name]` zawiera również opcjonalne pole `observedAt`).
CLI i aplikacja webowa konsumują je bezpośrednio poprzez typowanego klienta `DaemonClient`.

## Walidacja {#validation}

`defineSystem()` waliduje konfigurację synchronicznie podczas ładowania modułu za pomocą `validateProcessTopology`
(eksportowanego również z `@omnitron-dev/omnitron` oraz `@omnitron-dev/omnitron/config`):

| Sprawdzenie                                   | Zgłaszany wyjątek                               |
| --------------------------------------------- | ----------------------------------------------- |
| Brak `name` lub wartość nie jest typu string  | `DefineSystemError`                             |
| Puste `processes`                             | `DefineSystemError('At least one process must be defined')` |
| Deskryptory procesów niebędące zwykłymi obiektami lub nieenumerowalne | `DefineSystemError` (`validateProcessTopology`) |
| Proces bez `name`                             | `DefineSystemError('Every process must have a name')` |
| Proces bez `module`                           | `DefineSystemError('Process X must have a module path')` |
| Zduplikowana nazwa procesu                    | `DefineSystemError('Duplicate process name X')` |
| Port HTTP nie jest liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket nie jest liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Stały port HTTP/WS przy `instances > 1` lub nakładające się adresy nasłuchiwania (`0.0.0.0`, `[::]`, kanonikalizowany IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Nieprawidłowe granice autoskalowania (muszą spełniać `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` przy `instances > 1`, brak `hooks.prepare` lub połączenie z `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` w procesie bez portu HTTP/WS lub nieserializowalna polityka | `DefineSystemError` (`validateRateLimits`) |

Nieprawidłowe konfiguracje kończą się błędem na etapie `import('bootstrap.js')` — demon
ujawnia błąd i oznacza aplikację jako `errored`.

## Zachowanie loadera {#loader-behaviour}

`loadEcosystemConfig(cwd)` w `loader.ts` sprawdza pliki `omnitron.config.ts`,
`omnitron.config.js` oraz `omnitron.config.mjs` **bezpośrednio w katalogu `cwd`** — nie
przeszukuje katalogów nadrzędnych. Podczas uruchamiania `omnitron up` wyszukiwanie konfiguracji sprawdza kolejno:

1. Jawnie podaną flagę `--config <path>`.
2. Jawnie podaną flagę `--project <name>` w rejestrze projektów.
3. Zarejestrowany projekt pasujący do `cwd` (`omnitron.config.ts` bezpośrednio w `cwd`).
4. Pierwszy zarejestrowany projekt, a następnie `loadEcosystemConfig(cwd)`.

Stosy zdefiniowane przez użytkownika i zapisane w `omnitron.stacks.json` w katalogu projektu są
scalaną warstwą bazową pod deklaracjami z `omnitron.config.ts` (w razie kolizji nazw pierwszeństwo ma
`config.stacks`). Pakiet `@omnitron-dev/omnitron/config` eksportuje również
`createOmnitronConfigSchema(z)` (walidator Zod dla bloku `omnitron` w
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` oraz `DAEMON_SERVICE_ID`.

Pole `cwd` w `IEcosystemAppEntry` jest automatycznie ustawiane na katalog
pliku konfiguracyjnego, który zadeklarował aplikację — ścieżki względne wewnątrz wpisu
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
  - `nginx/` — konfiguracje bramki (wskazywane przez ecosystem.gateway)
- `package.json`
:::

## Antywzorce {#anti-patterns}

- **Umieszczanie sekretów w `omnitron.config.ts`.** Ten plik trafia
  do repozytorium. Użyj `omnitron secret set` i odczytuj je przez `process.env`
  wewnątrz aplikacji.
- **Mieszanie `bootstrap` i `script` w tej samej aplikacji.** Wybierz jedno:
  `bootstrap` dla nowego kodu, a `script` wyłącznie dla starszych, klasycznych
  aplikacji.
- **Wpisywanie numerów portów na sztywno między stosami.** Użyj `portOffsets`, aby
  środowiska dev i staging mogły współistnieć na jednym hoście.
- **`instances > 1` bez `topology.expose`.** Workery w puli
  są niewidoczne dla sąsiednich procesów bez `expose`. Dodaj tę opcję albo
  zrezygnuj z puli.
- **`critical: true` wszędzie.** Wtedy każda awaria zatrzymuje
  demona. Zarezerwuj `critical` dla tej jednej aplikacji, której brak
  faktycznie unieważnia wdrożenie.
- **Ręczne edytowanie `config/default.json` w celu dodania infrastruktury**
  zamiast użycia `OmnitronAppConfig`. Schemat podlega
  walidacji — podejście deklaratywne jest właściwą drogą.

## Polityka interaktywnego SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` akceptuje opcje `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` oraz `disconnectTimeoutMs` podczas programowego tworzenia lub uruchamiania demona (`DaemonStartOptions`). Nie jest ono odczytywane z `omnitron.config.ts`. Zobacz [tabelę polityki SSH i wartości domyślne](./terminal.md#session-lifetime-and-limits).


## Eksporty przestrzeni plików {#file-workspace-exports}

Klucz `files` w `~/.omnitron/config.json` konfiguruje dostęp administratora do plików dla poszczególnych węzłów; nie jest to ustawienie ekosystemu projektu. Jego pominięcie udostępnia system plików `/` w ramach uprawnień systemowych demona. Ustaw `enabled: false` lub `roots: []`, aby wyłączyć eksporty. Jawna tablica `roots` zastępuje wartość domyślną wpisami `{ id, label, path, readOnly? }`. Zobacz [Przestrzeń plików](./files.md#configure-access-per-node), aby poznać przykłady konfiguracji i ograniczenia.

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — czym sterują te konfiguracje
- [Demon](./daemon.md) — własna konfiguracja i cykl życia
- [Orkiestrator](./orchestrator.md) — czym staje się `defineSystem`
  po uruchomieniu
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig`
- [CLI](./cli.md) — polecenia odczytujące tę konfigurację
