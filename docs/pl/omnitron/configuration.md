---
sidebar_position: 7
id: "pl/omnitron/configuration"
slug: "/pl/docs/omnitron/configuration"
title: "Konfiguracja"
description: "Wszystkie pola omnitron.config.ts, defineEcosystem() i defineSystem()."
locale: "pl"
canonicalId: "omnitron/configuration"
canonicalSha256: "1ccc3c62490236fa"
---

# Konfiguracja {#configuration}

Jedno repozytorium to jeden [projekt z wieloma stosami](./projects.md). Główną konfigurację wykorzystuj do współdzielonych definicji aplikacji; dodatkowe konfiguracje mogą dodawać nazwane stosy bez tworzenia kolejnych projektów.

Działaniem platformy Omnitron sterują dwa pliki:

| Plik | Przeznaczenie | Importy |
| ---- | ------------- | ------- |
| `omnitron.config.ts` (katalog główny repozytorium) | **Ekosystem** — jakie aplikacje istnieją, stosy, infrastruktura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (dla każdej aplikacji) | **System** — jakie procesy uruchamia aplikacja | `defineSystem({ ... })` |

Plik ekosystemu eksportuje dane lub fabrykę jako `default`; plik bootstrap eksportuje definicję swojego systemu. Loader ekosystemu sprawdza wybrany katalog projektu pod kątem pliku `omnitron.config.ts`, następnie `.js`, a potem `.mjs`. Konkretny plik można wskazać jawnie za pomocą `loadEcosystemConfigFile`. Demon odczytuje plik bootstrap każdej aplikacji podczas uruchamiania.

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

Gdy sekcje konfiguracji nadzorcy, monitorowania i logowania zostaną pominięte, używane są ich wartości domyślne.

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

`runtime` jest domyślną fazą. Standardowy mechanizm budowania wydań przekazuje wartość `release`; nie musi on odczytywać tokena z przykładu. Wybrana w przykładzie aplikacja nadal musi deklarować plik bootstrap, skrypt lub dokładną referencję wydania. Dane wejściowe budowania oraz zaimportowane rejestracje podlegają procesowi [akceptacji źródeł](./releases.md).

Każdy odczyt ewaluuje rzeczywisty plik oraz jego pełny natywny graf importów w nowym, krótkotrwałym procesie. Zmiana importu przechodniego wchodzi w życie przy kolejnym przeładowaniu; pamięć podręczna ESM ani CommonJS z wcześniejszego wyboru nie jest zachowywana. TypeScript, `import.meta.url`, `createRequire`, katalog roboczy wywołującego procesu oraz bieżące środowisko zachowują swoje standardowe znaczenie. Względne ścieżki aplikacji są następnie zakotwiczane względem katalogu konfiguracji; jawnie podana bezwzględna ścieżka `cwd` zostaje zachowana.

Fabryka zwraca zwykłe obiekty deklaratywne, tablice oraz skończone wartości prymitywne. Opcjonalne wartości `undefined` są zachowywane. Funkcje wewnątrz wyniku, akcesory, instancje klas, cykle, symbole oraz wartości bigint są odrzucane zamiast po cichu usuwane lub konwertowane. Wykonywalne hooki cyklu życia umieszczaj w `defineSystem`, a nie w wyniku fabryki ekosystemu. Fabryka nie może uruchamiać usług ani polegać na modyfikowaniu `process.env` kontrolera: jej proces kończy działanie po odczycie. Konfiguracja pozostaje zaufanym kodem wykonywalnym z dostępem do systemu plików i sieci; ta izolacja kontroluje świeżość danych i czas życia procesu, a nie uprawnienia.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ma wartość domyślną wynoszącą 60 sekund i przyjmuje wartość dodatnią do dziesięciu minut. Odczyty definicji i ekosystemu korzystają z tego samego cyklu życia procesu potomnego: wywołujący oczekuje na wynik oraz zakończenie procesu, przekroczenie limitu czasu przerywa proces odczytujący, a rozłączenie procesu nadrzędnego kończy oczekujący odczyt asynchroniczny. Wyjście jest prywatne i ograniczone do 1 MiB; zwracane dane mają limit 16 MiB. Błędy zachowują ograniczoną pod względem rozmiaru przyczynę i powód z usuniętymi poświadczeniami. Dane wypisywane podczas importu nie zanieczyszczają wyjścia JSON interfejsu CLI.

### Pola najwyższego poziomu — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Pole | Typ | Wymagane | Domyślnie |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | port `8080`, obraz `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | | one_for_one / 5 / 60 000 ms / expo (opcjonalne w `defineEcosystem`, uzupełniane w rozwiązanym `IEcosystemConfig`) |
| `monitoring` | `{ healthCheck, metrics }` | | 15 s / 5 s (opcjonalne w `defineEcosystem`, uzupełniane w rozwiązanym `IEcosystemConfig`) |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | | info / 50 MB / 10 / true / 14 dni (opcjonalne w `defineEcosystem`, uzupełniane w rozwiązanym `IEcosystemConfig`) |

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
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| Pole | Przeznaczenie |
| --------------- | ------------------------------------------------------------------------- |
| `name` | Unikalny identyfikator aplikacji — używany przez każde polecenie CLI |
| `bootstrap` | Ścieżka do pliku bootstrap w wersji źródłowej lub skompilowanej, względna względem `cwd` lub bezwzględna |
| `script` | Ścieżka do klasycznego pliku `main.ts` (starsze aplikacje jednoprocesowe) |
| `enabled` | `false` pomija aplikację podczas `startAll` |
| `critical` | Awaria przekraczająca `maxRestarts` powoduje zatrzymanie **demona** |
| `dependsOn` | Oczekuj na zgłoszenie gotowości (healthy) przez te aplikacje przed uruchomieniem bieżącej |
| `env` | Zmienne środowiskowe na poziomie aplikacji nakładane na zmienne środowiska procesu |
| `cwd` | Katalog bazowy dla ścieżek względnych; automatycznie ustawiany na katalog pliku konfiguracyjnego |
| `restartPolicy` | Nadpisanie konfiguracji `supervision` ekosystemu dla konkretnej aplikacji (w tym `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom` | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) importujące zweryfikowany artefakt wydania producenta |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Skompilowany punkt wejścia, punkt wejścia weryfikacji wyłącznie żądań oraz zainstalowany katalog główny granicy wydania dla aplikacji opartych na wydaniach |
| `startupTimeout` | Maksymalna liczba ms na uzgodnienie gotowości przed uznaniem uruchomienia za nieudane (domyślnie: `60_000` ms dla procesów potomnych bootstrap, `30_000` ms dla klasycznych aplikacji `script`) |
| `watch` | Obserwowanie plików w trybie deweloperskim: ciąg znaków = katalog; pełna konfiguracja; lub `false` |
| `staticCheckoutFiles` | Dokładne śledzone statyczne zasoby przeglądarkowe względne względem `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) w klasycznych aplikacjach z `watch: false`, kwalifikujące się do `omnitron sdk reattest` wykonywanego wyłącznie na podstawie checkoutu |
| `internalServices` | Wygenerowany przez właściciela obiekt `InternalServicePlan` przenoszący przypięte metadane kontenerów i punktów końcowych izolowanej sieci dla zainstalowanych workerów; odrzucany, jeśli zostanie podany w konfiguracji projektu |

Wpis ekosystemu opisuje jedną aplikację. Liczbę replik deklaruje się w poszczególnych wpisach procesów w `defineSystem` za pomocą `processes[].instances`; klasyczny wpis `script` uruchamia jeden proces. Nie istnieje nadpisanie `instances` obejmujące całą aplikację. Mnożnik inny niż jednostkowy w istniejącej konfiguracji jest odrzucany przed wprowadzeniem zmian cyklu życia zamiast po cichu uruchamiać mniejszą liczbę procesów niż żądano. Zmiana rozmiaru puli w czasie wykonania wykorzystuje `omnitron scale <app> <count> --process <pool>` i nie nadpisuje zadeklarowanej topologii.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` zawiera od 1 do 16 unikalnie nazwanych sprawdzeń. `intervalMs` (1–300 sekund,
domyślnie 5 sekund) ogranicza ponowne wykorzystanie wyników; `timeoutMs` (100 ms–10 sekund,
domyślnie 3 sekundy) ogranicza każde sprawdzenie HTTP. Sondy HTTP deklarują `url`, opcjonalny
kod sukcesu `expectedStatus` oraz opcjonalne pole `expect` z 1–16 dokładnymi polami skalarnymi JSON.
Jedna sonda heartbeat na aplikację klasyczną deklaruje `file` względnie do `cwd`
oraz `maxAgeMs` (1 sekunda–24 godziny). W tym raporcie należy łączyć wiele sprawdzeń domenowych.
Aplikacje bootstrapowe raportują zakończoną pracę przez `hooks.onHealthCheck`.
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

Watcher systemu plików porównuje całe segmenty ścieżki: `['test']` wyklucza katalog
testowy; `['test/**']` nie jest wzorcem glob i nie pasuje do żadnego segmentu. Domyślne wykluczenia obejmują
`node_modules`, `dist`, `.git` oraz katalogi testowe. Zmiany w źródłach aplikacji bootstrapowych wykorzystują
graf importów kompilatora, w tym biblioteki workspace. Zobacz
[przepis deweloperski](./recipes.md), aby poznać oba tryby watchera.

Mechanizm watch jest polityką aplikacji w ramach współdzielonego właściciela. Zainstalowane wydania są
wykluczone zarówno z watcherów, jak i z kompilacji źródeł, nawet gdy inne aplikacje
działają w trybie deweloperskim. Ich `releaseRoot` wyznacza granicę wykonania zainstalowanego wydania;
potwierdzenia uruchomienia (launch receipts) i kontrole integralności nadal uwierzytelniają jego pliki. Nie dodawaj
`releaseRoot` do wpisu źródłowego, aby ominąć dopuszczenie wydania.

`watch: false` wstrzymuje automatyczne przebudowywanie i restartowanie dla wpisu źródłowego;
jawny restart nadal kompiluje jego bieżące źródła TypeScript. Wyłączenie watch
oczekuje na zwolnienie zasobów watchera i anuluje zakolejkowane automatyczne restarty. Włączenie go
uzgadnia zmiany wprowadzone podczas gdy był wyłączony, bez konieczności kolejnej edycji.

Jeśli aplikacja zostanie jawnie zredefiniowana w trakcie zatrzymywania jej przez trwający restart,
wcześniejsze żądanie restartu zostaje anulowane, włącznie z identyczną redefinicją.
Aplikacja pozostaje zatrzymana ze swoją bieżącą definicją; sprawdź ją i uruchom
jawnie. Samo wyłączenie globalnego watch pozwala już dopuszczonemu restartowi
dokończyć działanie, gdy definicja aplikacji nie uległa zmianie.

Zatrzymanie i wznowienie zainstalowanego stosu zachowuje jego zweryfikowane wydanie niezależnie
od tej polityki watch. Gwarancje te wymagają zaktualizowanego właściciela wykonania (execution owner); aktualizacja
samego kontrolera nie zmieni watchera załadowanego już w starszym właścicielu.

### `IStackConfig` {#istackconfig}

Stos wyznacza zakres środowiska w obrębie projektu. Uruchamianie i automatyczne przywracanie
dopuszczają włączone stosy niezależnie: lokalna dostępność Dockera nie blokuje
zdalnego dołączania ani stosów korzystających z zewnętrznej infrastruktury. Błędy provisioningu
pozostają przypisane do danego stosu, który ponawia próby z własnym wykładniczym
wycofywaniem (exponential backoff) od jednej do piętnastu minut. Działające i zdegradowane stosy pozostają pod
nadzorem aplikacji; przywracanie nie restartuje ich hurtowo.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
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
| `infrastructureOwnership` | `stack` (domyślnie) jest właścicielem provisioningu i migracji; `controller` to generowana alokacja węzła niebędącego właścicielem; `external` korzysta z jawnie skonfigurowanych istniejących usług |
| `managedOrigin`   | Wymagane powiązanie ze źródłowym projektem/stosem dla alokacji `controller`; nigdy nie jest wnioskowane na podstawie nazwy bazowej projektu |
| `managedServiceGroups` | Generowane przez kontroler powiązania `{ app, service, group }` propagowane do alokacji węzłów dla [izolowanych grup usług wewnętrznych](./infrastructure.md#isolated-internal-service-groups) |
| `watch`           | Domyślnie `true` dla zarządzanych aplikacji źródłowych; wyłącz jawnie w razie potrzeby |
| `nodes`           | Dla `remote`/`cluster`: lista uczestniczących węzłów `IStackNode`                  |
| `infrastructure`  | Nadpisanie `infrastructure` ekosystemu na poziomie stosu                            |
| `settings`        | Prefiks kontenerów, przesunięcia portów, zmienne środowiskowe, poziom logowania     |
| `apps`            | `'all'` lub jawna lista — które aplikacje ekosystemu działają w tym stosie        |
| `portRange`       | Automatyczna alokacja portów dla usług stosu w tym zakresie                         |
| `serviceOverrides`| Nadpisanie zadeklarowanej infrastruktury dla poszczególnych usług (`external`, `docker`, `bareMetal`, `startupTimeout`, `critical: true`, `internalProbeAuth: 'basic' \| 'digest'`, `disabled`) |
| `capacity`        | Opcjonalne `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, opcjonalne `monthlyCostPerHost`) używane przez `omnitron topology capacity` i dopuszczanie wstrzymywania wdrożeń kroczących |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Lokalne u odbiorcy wskaźniki instalacji zweryfikowanych wydań (nigdy nieprzekazywane przez RPC przekazania) |

Tryby bez własności (non-owning) mają zastosowanie wyłącznie do lokalnych alokacji aplikacji. Zachowują one jawne ustawienia połączeń aplikacji, odrzucają deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także ignorują domyślne ustawienia infrastruktury ekosystemu mogące należeć do innych stosów. Wykrywanie wymagań nie upoważnia węzła do tworzenia usług zastępczych ani uruchamiania ich migracji. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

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

Każdy węzeł zdalny uruchamia własnego demona omnitron (zazwyczaj w roli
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

| Strategia       | Zachowanie                                                                |
| --------------- | ------------------------------------------------------------------------- |
| `one_for_one`   | Restartuje tylko aplikację, która uległa awarii; pozostałe działają dalej |
| `one_for_all`   | Restartuje wszystkie aplikacje, gdy jedna ulegnie awarii (atomowy restart stosu) |
| `rest_for_one`  | Restartuje aplikację po awarii + każdą aplikację uruchomioną po niej (naprawa kaskadowa) |

Wartości domyślne: `one_for_one` / `5` restartów / okno `60 000` ms /
wykładnicze wycofywanie `{ initial: 1 000, max: 30 000, factor: 2 }`.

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
| `healthCheck.interval`    | Częstotliwość uruchamiania sond (domyślnie 15 s) |
| `healthCheck.timeout`     | Limit czasu na pojedynczą sondę (domyślnie 5 s) |
| `metrics.interval`        | Częstotliwość próbkowania (domyślnie 5 s)       |
| `metrics.historyMaxAge`   | Czas przechowywania trwałej historii (domyślnie `7d`); Titan waliduje ten czas. Na zarządzanych węzłach master z wirtualnymi `storageRoots` komponent `ControllerMetricsStorage` chroni rezerwy hosta i dostosowuje rytm archiwizacji ([obserwowalność](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Przestarzałe ustawienie liczbowe; nie kontroluje trwałego magazynu |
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
`databaseRetentionDays` ogranicza **tabelę** — inny magazyn o innym
trybie awarii; dopóki to ustawienie nie istniało, tabela nie miała żadnego limitu:
host deweloperski osiągnął 13 GB dla `logs`. Dwa tygodnie to wystarczająco długo, aby
zbadać incydent z weekendu, i wystarczająco krótko, aby tabela przestała
być największym obiektem na dysku.

Retencja usuwa wiersze; nie zmniejsza samego pliku. Postgres zachowuje zwolnione
strony wewnątrz tabeli i ponownie je wykorzystuje, więc tabela, która była duża, pozostaje
duża na dysku — `doctor` zgłasza to osobno jako `db.bloated` i informuje
o konieczności odzyskania miejsca za pomocą `VACUUM FULL` lub `pg_repack`. Tabela `logs` znacznie większa niż
liczba jej aktywnych wierszy oznacza, że retencja działa, a miejsce po prostu nie jest
zwracane do systemu.

Demon **wyłącza** retencję, gdy klucz nie występuje w otrzymanej konfiguracji
— błędna wartość domyślna wybrana wewnątrz kolektora usunęłaby historię,
o której usunięcie nikt nie prosił. Konfiguracje ładowane standardowo zawierają powyższą wartość
domyślną; konfiguracja złożona ręcznie jej nie posiada.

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

Po skonfigurowaniu Omnitron uruchamia kontener bramy OpenResty/Lua
dla każdego stosu — reverse proxy, tryb konserwacji (sterowany
z poziomu Redisa), ograniczanie liczby żądań (rate limiting) oraz przyszła captcha PoW.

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
| `processes`      | `IProcessEntry[]` — musi zawierać ≥ 1                                                                                                    |    ✓     |
| `requires`       | `IAppRequirements` *(przestarzałe; użyj `omnitronConfig.infrastructure` w `config/default.json`)*                                        |          |
| `auth`           | Menedżer uwierzytelniania / konfiguracja JWT na poziomie aplikacji                                                                       |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                               |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                             |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                   |          |
| `omnitronConfig` | `OmnitronAppConfig` — deklaratywna infrastruktura (baza danych, redis, s3, usługi niestandardowe)                                          |          |
| `env`            | `Record<string, string>`                                                                                                                 |          |
| `cwd`            | `string`                                                                                                                                 |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                       |          |

### `IProcessEntry` — serce `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Każdy wpis staje się dokładnie jednym procesem potomnym (fork) lub pulą N
procesów potomnych, gdy `instances > 1`.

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

#### Topologia — międzyprocesowa siatka usług (service mesh) {#topology--cross-process-service-mesh}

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
  aplikacji. Pule korzystają z równoważenia obciążenia; singletony podążają za
  swoim bieżącym procesem potomnym.
- `access: [...]` — lista nazw usług Netron, których potrzebuje ten proces.
  Bootstrap wstrzykuje proxy do kontenera DI pod tokenem
  `createToken('topology:{ServiceName}')`.

Nazwy usług są rozwiązywane w ramach jednego uruchomienia aplikacji. Identyczne
nazwy w innym projekcie lub stosie są niezależne; zduplikowani dostawcy w obrębie
jednej aplikacji powodują błąd uruchomienia. Zobacz
[izolacja usług aplikacji](./topology.md#application-service-isolation).

`access` deklaruje wstrzykiwane proxy procesów sąsiednich. Procesy w ramach
jednej aplikacji współdzielą jej prywatną przestrzeń nazw usług. Nie tworzy to
izolacji na poziomie systemu operacyjnego ani autoryzacji poszczególnych metod
między tymi procesami.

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
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

Strategia `auto` wykorzystuje mechanizm autoskalowania `titan-pm` — orkiestrator
dodaje lub usuwa workery na podstawie wartości docelowych (domyślnie
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10` oraz `cooldownPeriod: 30_000`, jeśli zostaną pominięte).
Strategia `fixed` utrzymuje zadeklarowaną liczbę `instances` niezależnie od
obciążenia.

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
konfigurację uwierzytelniania aplikacji.

### `OmnitronAppConfig` — deklaratywna infrastruktura (`config/default.json` na poziomie aplikacji) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Znajduje się w pliku `config/default.json` pod kluczem `omnitron` (a nie w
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

| Pole             | Typ                                                           |
| ---------------- | ------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja otrzymuje własną bazę danych we współdzielonym kontenerze PostgreSQL stosu) |
| `redis`          | `boolean \| { prefix?, dedicated? }` (`dedicated` nie jest odczytywane; każda aplikacja współdzieli kontener Redis stosu z przypisanym indeksem bazy danych) |
| `s3`             | `boolean \| { bucket?, quota? }`                              |
| `services`       | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure` | `Record<string, IServiceRequirement>` — niestandardowe kontenery |

`services` włącza współdzielone mechanizmy, które demon spina za Ciebie, zamiast
infrastruktury, którą udostępnia:

| Flaga | Co podpina |
| ----- | ---------- |
| `discovery` | Rejestruje aplikację w usłudze wykrywania usług (service discovery) |
| `notifications` | Łączy aplikację z bazą danych Redis dla powiadomień |
| `pricing` | Wstrzykuje `pricingRedis` — host, port, hasło oraz **własny indeks bazy danych Redis aplikacji wyceniającej** — dzięki czemu ta aplikacja może odczytywać dane cenowe u źródła zamiast odpytywać przez RPC |

O opcji `pricing` warto wiedzieć: z założenia działa ona między aplikacjami,
indeks bazy danych jest przydzielany przez demona, a nie wpisywany ręcznie, i
żaden inny mechanizm nie daje aplikacji połączenia do instancji Redis innej
aplikacji.

Omnitron odczytuje te ustawienia, udostępnia brakującą infrastrukturę i
wstrzykuje rozwiązane zmienne środowiskowe (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) do aplikacji podczas uruchamiania. Aplikacja nigdy nie wpisuje
adresów infrastruktury na sztywno.

→ Pełna dokumentacja: [Infrastruktura](./infrastructure.md).

### Haki cyklu życia {#lifecycle-hooks}

Haki (`hooks`) na poziomie aplikacji i procesu mają tę samą strukturę:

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

Haki na poziomie procesu nadpisują haki na poziomie aplikacji. W przypadku
klasowych punktów wejścia modułu (w tym eksportów nazwanych),
`afterCreate(app, RootModule)` otrzymuje dokładnie ten załadowany
`ModuleConstructor`, który przekazano do `Application.create`, dzięki czemu
lokalne powiązania workera oraz
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
współdzielą tożsamość klasy bez rozbieżności wynikających z podwójnego
pakietowania (parametr ten nie występuje przy rozwiązaniach awaryjnych opartych na
fabrykach lub przestrzeniach nazw; dotychczasowe jednoargumentowe haki
`afterCreate(app)` pozostają kompatybilne). Użyj `beforeStart` do wstępnej
weryfikacji poprawności schematu, `prepare` (z `activation: 'after-ready'` na
procesach jednoinstancyjnych, zamiast `afterStart`), aby uzależnić aktywację od
zweryfikowanej gotowości workera i sondy (gdy dowolny proces deklaruje
`activation`, domyślny `shutdown.timeout` przyjmuje wartość `15_000` ms /
`PREPARED_SHUTDOWN_MS`), `afterStart` do wstępnego wypełniania pamięci
podręcznej (cache priming), a `onHealthCheck` do przekazywania własnych testów
do sondy kondycji. Zainstalowane workery startowe (bootstrap workers) przypisane
do izolowanej grupy usług otrzymują również
`observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>`
w zweryfikowanym kontekście `InstalledRuntimeContext` (`RUNTIME_CONTEXT` z
`@omnitron-dev/omnitron/runtime`), który zwraca przypięty status usługi oraz
`workersReady: boolean`, dzięki czemu zadania w tle mogą uzależniać wykonanie
od potwierdzenia gotowości równorzędnych workerów. Zwracaj nazwane elementy
`checks` z konkretnymi wartościami `message`: dowolne pola takie jak `details`
nie są częścią kontraktu kondycji procesu. Demon zachowuje nazwy testów oraz
komunikaty zarówno dla CLI, jak i dla Console. Zobacz
[gotowość domenowa](./diagnostics.md#domain-readiness).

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

Trasy niestandardowe działają obok usług udostępnianych przez Netron na tym
samym transporcie HTTP.

## Konfiguracja demona — `IDaemonConfig` (poza konfiguracją projektu) {#daemon-config--idaemonconfig-not-project-config}

Własna konfiguracja demona — ścieżki, porty, rola, klaster, sekrety, monitor
kondycji — **nie** znajduje się w pliku `omnitron.config.ts`. Wartości domyślne
są wbudowane (zobacz
[Demon / domyślna konfiguracja](./daemon.md#daemon-configuration)).
Obsługiwaną politykę instancji zapisuj w `~/.omnitron/config.json` (lub w
wybranym katalogu `OMNITRON_HOME`). Flagi CLI i zmienne środowiskowe nadpisują
wyłącznie te ustawienia, które jawnie udostępniają. Są to ustawienia startowe,
a nie modyfikacje wprowadzane na żywo.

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
`SavedDaemonConfig` (`~/.omnitron/config.json`), a nie bezpośrednio w
`IDaemonConfig`: `webapp?: boolean` (czy uruchamiać serwer Console
automatycznie), `releaseStore?: ReleaseStoreConfig` (magazyn artefaktów zgodny
z S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
oraz `storageRoots?: StorageRootPolicy` (lokalne dla instancji tożsamości
systemu plików zapisywane przez `omnitron storage roots`, które można wstępnie
zainicjować przez `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`
oraz `OMNITRON_STORAGE_SCRATCH_ROOT`, nigdy niełączone z ustawieniami demona
widocznymi przez RPC, a ponadto aktywujące
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
na zarządzanych węzłach głównych (master) w trybie wirtualnym).

### Polityka kopii zapasowych baz danych {#database-backup-policy}

Scal to pole z istniejącym plikiem `config.json` demona, zachowując jego
pozostałe ustawienia oraz prywatne uprawnienia pliku:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Wartość jest dodatnią liczbą całkowitą w milisekundach, maksymalnie `86400000`
(24 godziny). Pominięcie tej wartości ustawia 30 minut. Ten sam limit czasu
obejmuje każdy lokalny lub kontenerowy (Docker) zrzut i przywracanie bazy
PostgreSQL, wliczając strumienie, kompresję i trwałe zapisanie pliku.
Nieprawidłowe wartości uniemożliwiają uruchomienie jeszcze przed udostępnieniem
RPC kopii zapasowych i harmonogramów. Transfery obiektów S3 oraz archiwa Tor nie
korzystają z tego ustawienia.

Wczytaj zmienioną politykę poprzez planowany restart lub zweryfikowaną
[wymianę backendu](./backend-handoff.md). Efektywną wartość
`databaseTimeoutMs` oraz ostatni zaplanowany przebieg odczytasz za pomocą
`omnitron backup schedules --json`. Limit czasu obejmuje również czas zapisu
rosnącego archiwum. Po przekroczeniu limitu diagnostyka raportuje fazę oraz
liczbę przetworzonych bajtów archiwum. W przypadku zrzutu gzip jest to liczba
skompresowanych bajtów. PostgreSQL raportuje postęp nieskompresowanego transferu
osobno. Zwiększając limit czasu, upewnij się, że pamięć masowa pomieści całe
archiwum. Kod SQL wykonany przed wygaśnięciem limitu podczas przywracania może
pozostać w bazie danych. Zobacz
[kopie zapasowe i przywracanie](./cli.md#backups).

#### Wykluczanie lokalnych baz danych z zaplanowanych zrzutów {#scheduled-database-exclusions}

Wersja źródłowa 0.4.13 dodaje pole `backups.scheduledDatabaseExclusions` do
pliku `config.json` demona. Ustaw je jako listę dokładnych celów
`project/stack/database`. Wpis określający `project/stack` obejmuje każdą bazę
danych PostgreSQL w tym stosie na danym hoście. Przykładowo programista może
wykluczyć odtwarzalną pamięć podręczną oraz środowisko robocze (scratch), podczas
gdy istniejący harmonogram godzinowy nadal chroni pozostałe bazy danych.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Pominięta lub pusta lista uwzględnia każdą kwalifikującą się bazę danych. Demon
stosuje tę politykę przy uruchamianiu dla zaplanowanych przebiegów `all`, `full`
oraz pojedynczych baz danych. Kopie zapasowe płaszczyzny sterowania, stanu
demona oraz pozostałych zasobów zachowują swój standardowy zakres. Po
zweryfikowanym restarcie lub wymianie backendu polecenie
`omnitron backup schedules --json` pokazuje wczytane wykluczenia, osiągalne bazy
danych, które one obejmują, oraz wykluczenia zarejestrowane w każdym przebiegu.
Ręczne tworzenie i przywracanie kopii zapasowych nadal korzysta z zapisanego
pochodzenia bazy danych. Zaplanowana rotacja zachowuje archiwa należące do
wykluczonej bazy danych. Chroni również starsze archiwa, jeśli ich zapisane
pochodzenie mogłoby pasować do wykluczenia. Pozostałe bazy danych podlegają
standardowej rotacji.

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

Zdefiniowane w `src/config/types.ts` — sprawdź tam dokładne kształty pól (`AggregatedHealthDto.apps[name]` zawiera również opcjonalne pole `observedAt`). CLI i aplikacja webowa konsumują je bezpośrednio poprzez typowany `DaemonClient`.

## Walidacja {#validation}

`defineSystem()` wykonuje walidację synchronicznie podczas ładowania modułu za pomocą `validateProcessTopology` (eksportowanego również z `@omnitron-dev/omnitron` oraz `@omnitron-dev/omnitron/config`):

| Sprawdzenie                                   | Rzucany wyjątek                                 |
| --------------------------------------------- | ----------------------------------------------- |
| Brak `name` lub wartość nie jest ciągiem znaków | `DefineSystemError`                             |
| Puste `processes`                             | `DefineSystemError('At least one process must be defined')` |
| Deskryptory procesów niebędące zwykłymi obiektami lub niewyliczalne | `DefineSystemError` (`validateProcessTopology`) |
| Proces bez pola `name`                        | `DefineSystemError('Every process must have a name')` |
| Proces bez pola `module`                      | `DefineSystemError('Process X must have a module path')` |
| Zduplikowana nazwa procesu                    | `DefineSystemError('Duplicate process name X')` |
| Port HTTP niebędący liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket niebędący liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Stały port HTTP/WS przy `instances > 1` lub nakładające się adresy nasłuchiwania (`0.0.0.0`, `[::]`, zkanonizowany adres IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Nieprawidłowe granice autoskalowania (musi być spełniony warunek `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` przy `instances > 1`, braku `hooks.prepare` lub w połączeniu z `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` dla procesu bez portu HTTP/WS lub z polityką niemożliwą do serializacji | `DefineSystemError` (`validateRateLimits`) |

Nieprawidłowe konfiguracje kończą się błędem na etapie `import('bootstrap.js')` — demon zgłasza błąd i oznacza aplikację jako `errored`.

## Zachowanie loadera {#loader-behaviour}

Funkcja `loadEcosystemConfig(cwd)` w `loader.ts` szuka plików `omnitron.config.ts`, `omnitron.config.js` i `omnitron.config.mjs` **bezpośrednio w katalogu `cwd`** — nie przeszukuje katalogów nadrzędnych. Podczas uruchamiania `omnitron up` wyszukiwanie przebiega w następującej kolejności:

1. Jawnie podana opcja `--config <path>`.
2. Jawnie podana opcja `--project <name>` w rejestrze projektów.
3. Zarejestrowany projekt pasujący do `cwd` (`omnitron.config.ts` bezpośrednio w `cwd`).
4. Pierwszy zarejestrowany projekt, a następnie `loadEcosystemConfig(cwd)`.

Stosy zdefiniowane przez użytkownika i zapisane w pliku `omnitron.stacks.json` w katalogu projektu są scalane poniżej deklaracji z `omnitron.config.ts` (w razie kolizji nazw pierwszeństwo ma `config.stacks`). Pakiet `@omnitron-dev/omnitron/config` eksportuje również `createOmnitronConfigSchema(z)` (walidator Zod dla bloku `omnitron` w `config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` oraz `DAEMON_SERVICE_ID`.

Pole `cwd` w `IEcosystemAppEntry` jest automatycznie ustawiane na katalog pliku konfiguracyjnego, w którym zadeklarowano aplikację — ścieżki względne wewnątrz wpisu aplikacji są rozwiązywane względem katalogu głównego projektu, a nie katalogu roboczego demona. Ręczne nadpisywanie jest rzadko potrzebne.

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
  - `nginx/` — konfiguracje bramki (wskazywane przez ecosystem.gateway)
- `package.json`
:::

## Antywzorce {#anti-patterns}

- **Umieszczanie sekretów w `omnitron.config.ts`.** Ten plik jest commitowany do repozytorium. Używaj `omnitron secret set` i odczytuj je przez `process.env` wewnątrz aplikacji.
- **Mieszanie `bootstrap` i `script` w tej samej aplikacji.** Wybierz jedno rozwiązanie: `bootstrap` dla nowego kodu, `script` wyłącznie dla starszych klasycznych aplikacji.
- **Wpisywanie numerów portów na sztywno między stosami.** Używaj `portOffsets`, aby środowiska dev i staging mogły współistnieć na jednym hoście.
- **`instances > 1` bez `topology.expose`.** Workery w puli są niewidoczne dla procesów równorzędnych bez `expose`. Dodaj tę konfigurację albo zrezygnuj z puli.
- **`critical: true` wszędzie.** Wówczas każda wyczerpana pętla restartów oznacza aplikację jako `crashed` i eskaluje do jej supervisora (zamykając równorzędne procesy potomne w trybach `one_for_all` / `rest_for_one`, bez zabijania demona ani niepowiązanych aplikacji). Zarezerwuj `critical` dla procesów lub aplikacji, których brak rzeczywiście unieważnia cały stos.
- **Ręczne edytowanie `config/default.json` w celu dodania infrastruktury** zamiast użycia `OmnitronAppConfig`. Schemat podlega walidacji — podejście deklaratywne jest właściwą drogą.

## Polityka interaktywnego SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` przyjmuje pola `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` oraz `disconnectTimeoutMs` podczas programowego tworzenia lub uruchamiania demona (`DaemonStartOptions`). Nie jest ono odczytywane z `omnitron.config.ts`. Zobacz [tabelę polityki SSH i wartości domyślne](./terminal.md#session-lifetime-and-limits).


## Eksporty przestrzeni roboczej plików {#file-workspace-exports}

Sekcja `files` w `~/.omnitron/config.json` konfiguruje dostęp administratora do plików dla poszczególnych węzłów; nie jest to ustawienie ekosystemu projektu. Jej pominięcie udostępnia system plików `/` w ramach uprawnień systemowych demona. Ustaw `enabled: false` lub `roots: []`, aby wyłączyć eksporty. Jawna tablica `roots` zastępuje ustawienie domyślne wpisami `{ id, label, path, readOnly?, protectedPaths? }` (do 128 ścieżek chronionych względem katalogu głównego na każdy wpis `root`). Zobacz [Przestrzeń roboczą plików](./files.md#configure-access-per-node), aby poznać przykłady konfiguracji i ograniczenia.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — czym sterują te konfiguracje
- [Demon](./daemon.md) — własna konfiguracja i cykl życia
- [Orkiestrator](./orchestrator.md) — w co przekształca się `defineSystem` podczas uruchamiania
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig`
- [CLI](./cli.md) — polecenia odczytujące tę konfigurację
