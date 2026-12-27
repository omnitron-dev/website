---
sidebar_position: 7
id: "pl/omnitron/configuration"
slug: "/pl/docs/omnitron/configuration"
title: "Konfiguracja"
description: "Każde pole w omnitron.config.ts, defineEcosystem() i defineSystem()."
locale: "pl"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Konfiguracja {#configuration}

Jedno repozytorium to jeden [projekt z wieloma stosami](./projects.md). Konfiguracji
głównej należy używać do współdzielonych definicji aplikacji; dodatkowe
konfiguracje mogą dostarczać nazwane stosy bez tworzenia kolejnych projektów.

Omnitron jest sterowany przez dwa pliki:

| Plik | Przeznaczenie | Importy |
| ---- | ------------- | ------- |
| `omnitron.config.ts` (katalog główny repozytorium) | **Ekosystem** — istniejące aplikacje, stosy, infrastruktura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (na aplikację) | **System** — procesy uruchamiane przez aplikację | `defineSystem({ ... })` |

Ekosystem eksportuje dane lub fabrykę jako `default`, a plik bootstrap eksportuje
definicję systemu. Loader ekosystemu szuka w wybranym katalogu projektu pliku
`omnitron.config.ts`, następnie `.js`, a potem `.mjs`. Konkretny plik można
wskazać za pomocą `loadEcosystemConfigFile`. Demon odczytuje plik bootstrap
każdej aplikacji podczas uruchamiania.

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

Nadzorca, monitorowanie oraz logowanie używają wartości domyślnych, gdy ich sekcje konfiguracyjne zostaną pominięte.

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

`runtime` jest fazą domyślną. Zwykły kreator wydań przekazuje wartość `release`;
nie musi on odczytywać tokena z powyższego przykładu. Wybrana aplikacja z przykładu
nadal musi deklarować plik bootstrap, skrypt lub dokładną referencję wydania.
Dane wejściowe budowania oraz zaimportowane rejestracje uczestniczą w
[dopuszczeniu źródeł](./releases.md).

Każdy odczyt ewaluuje rzeczywisty plik oraz cały jego natywny graf importów w nowym,
krótkotrwałym procesie. Zmiana importu przechodniego zaczyna działać przy kolejnym
przeładowaniu; z wcześniejszego wyboru nie jest zachowywana żadna pamięć podręczna
ESM ani CommonJS. TypeScript, `import.meta.url`, `createRequire`, katalog roboczy
wywołania oraz bieżące środowisko zachowują swoje standardowe znaczenie. Względne
ścieżki aplikacji są następnie zakotwiczane względem katalogu konfiguracji;
jawnie podana bezwzględna ścieżka `cwd` zostaje zachowana.

Fabryka zwraca zwykłe obiekty deklaratywne, tablice oraz skończone wartości
prymitywne. Opcjonalne wartości `undefined` są zachowywane. Funkcje wewnątrz
wyniku, akcesory, instancje klas, cykle, symbole oraz wartości bigint są odrzucane,
a nie po cichu usuwane czy konwertowane. Wykonywalne hooki cyklu życia należy
umieszczać w `defineSystem`, a nie w wyniku ekosystemu. Fabryka nie może uruchamiać
usług ani polegać na modyfikowaniu `process.env` kontrolera: jej proces kończy
działanie po odczycie. Konfiguracja pozostaje zaufanym kodem wykonywalnym z
dostępem do systemu plików i sieci; ta izolacja kontroluje świeżość oraz czas
życia, a nie uprawnienia.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ma wartość domyślną 60 sekund i akceptuje wartość
dodatnią do dziesięciu minut. Odczyty definicji i ekosystemu korzystają z tego
samego cyklu życia procesu potomnego: wywołujący czeka na wynik i zakończenie
procesu, przekroczenie limitu czasu zabija proces czytający, a rozłączenie procesu
nadrzędnego przerywa oczekujący odczyt asynchroniczny. Wyjście jest prywatne i
ograniczone do 1 MiB; zwracane dane mają limit 16 MiB. Błędy zachowują ograniczony
rozmiarowo powód i przyczynę ze zredagowanymi poświadczeniami. Wyjście z importów
nie zanieczyszcza danych JSON zwracanych przez CLI.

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
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Pole            | Przeznaczenie                                                             |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Unikalny identyfikator aplikacji — używany przez każde polecenie CLI      |
| `bootstrap`     | Ścieżka do źródłowego lub skompilowanego pliku bootstrap, względna wobec `cwd` lub bezwzględna |
| `script`        | Ścieżka do klasycznego `main.ts` (starsze aplikacje jednoprocesowe)       |
| `enabled`       | `false` pomija aplikację podczas `startAll`                               |
| `critical`      | Awaria przekraczająca `maxRestarts` zatrzymuje **demona**                 |
| `dependsOn`     | Oczekuje, aż te aplikacje zgłoszą stan zdrowy przed uruchomieniem tej aplikacji |
| `env`           | Zmienne środowiskowe na poziomie aplikacji nakładane na zmienne procesu   |
| `cwd`           | Katalog bazowy dla ścieżek względnych; automatycznie ustawiany na katalog konfiguracji |
| `restartPolicy` | Nadpisanie `supervision` ekosystemu na poziomie aplikacji                 |
| `startupTimeout`| Maksymalny czas w ms na uzgodnienie gotowości przed uznaniem uruchomienia za nieudane |
| `watch`         | Obserwowanie plików w trybie dev: string=katalog; pełna konfiguracja; lub `false` |

Wpis ekosystemu opisuje jedną aplikację. Liczbę replik należy deklarować dla
poszczególnych wpisów procesów w `defineSystem` za pomocą `processes[].instances`;
klasyczny wpis `script` uruchamia jeden proces. Nie ma nadpisania `instances` na
poziomie całej aplikacji. Mnożnik różny od jedności w istniejącej konfiguracji jest
odrzucany przed zmianami cyklu życia zamiast po cichu uruchamiać mniej procesów,
niż zażądano. Zmiana rozmiaru puli w czasie wykonania używa polecenia
`omnitron scale <app> <count> --process <pool>` i nie przepisuje zadeklarowanej
topologii.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` zawiera od 1 do 16 unikalnie nazwanych testów. `intervalMs` (1–300 sekund,
domyślnie 5 sekund) ogranicza ponowne użycie wyniku; `timeoutMs` (100 ms–10 sekund,
domyślnie 3 sekundy) ogranicza każde sprawdzenie HTTP. Sondy HTTP deklarują `url`,
opcjonalny kod sukcesu `expectedStatus` oraz opcjonalne pole `expect` zawierające
od 1 do 16 dokładnych pól skalarnych JSON. Jedna sonda heartbeat na klasyczną
aplikację deklaruje `file` względem `cwd` oraz `maxAgeMs` (1 sekunda–24 godziny).
W tym raporcie należy łączyć wiele sprawdzeń domenowych. Aplikacje bootstrap
raportują ukończoną pracę przez `hooks.onHealthCheck`. Zobacz
[przykłady gotowości i sygnałów heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Obserwator systemu plików porównuje całe segmenty ścieżki: `['test']` wyklucza
katalog testowy; `['test/**']` nie jest wzorcem glob i nie pasuje do żadnego
segmentu. Wartości domyślne obejmują `node_modules`, `dist`, `.git` oraz katalogi
testowe. Zmiany źródeł bootstrap korzystają z grafu importów kompilatora, w tym z
bibliotek przestrzeni roboczej. Zobacz [przepis deweloperski](./recipes.md) dla
obu trybów obserwatora.

Obserwowanie to polityka aplikacji w ramach współdzielonego właściciela.
Zainstalowane wydania są wykluczone zarówno z obserwatorów, jak i z kompilacji
źródeł, nawet gdy inne aplikacje działają w trybie deweloperskim. Ich
`releaseRoot` wyznacza granicę wykonania zainstalowanego wydania; potwierdzenia
uruchomienia oraz kontrole integralności nadal uwierzytelniają jego pliki. Nie
należy dodawać `releaseRoot` do wpisu źródłowego, aby ominąć dopuszczenie wydania.

`watch: false` wstrzymuje automatyczne przebudowywanie i restartowanie dla wpisu
źródłowego; jawny restart nadal kompiluje jego bieżące źródła TypeScript.
Wyłączenie obserwowania oczekuje na zwolnienie obserwatora i anuluje zakolejkowane
automatyczne restarty. Włączenie go uzgadnia zmiany wprowadzone podczas wyłączenia
bez konieczności kolejnej edycji.

Jeśli aplikacja zostanie jawnie przedefiniowana w trakcie zatrzymywania jej przez
już trwający restart, wcześniejsze żądanie restartu zostaje anulowane, włącznie
z identyczną redefinicją. Aplikacja pozostaje zatrzymana z bieżącą definicją;
należy ją sprawdzić i uruchomić jawnie. Samo wyłączenie globalnego obserwowania
pozwala już dopuszczonemu restartowi dobiec końca, gdy definicja aplikacji nie
uległa zmianie.

Zatrzymanie i wznowienie zainstalowanego stosu zachowuje jego zweryfikowane
wydanie niezależnie od tej polityki obserwowania. Gwarancje te wymagają
zaktualizowanego właściciela wykonania; aktualizacja samego kontrolera nie zmieni
obserwatora załadowanego już w starszym właścicielu.

### `IStackConfig` {#istackconfig}

Stos wydziela środowisko w ramach projektu. Rozruch i automatyczne odzyskiwanie
dopuszczają włączone stosy niezależnie: lokalna dostępność Dockera nie blokuje
zdalnego dołączania ani stosów korzystających z zewnętrznej infrastruktury. Błędy
udostępniania pozostają przypisane do konkretnego stosu, który ponawia próby z
własnym wykładniczym wycofywaniem od jednej do piętnastu minut. Działające i
zdegradowane stosy pozostają pod nadzorem aplikacji; odzyskiwanie nie restartuje
ich hurtowo.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| Pole              | Efekt                                                                               |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — pojedynczy host; `remote` — pojedynczy host zdalny; `cluster` — wiele węzłów |
| `infrastructureOwnership` | `stack` (domyślnie) zarządza udostępnianiem/migracjami; `controller` to wygenerowana alokacja węzła niebędącego właścicielem; `external` korzysta z jawnie skonfigurowanych istniejących usług |
| `managedOrigin`   | Wymagane powiązanie źródłowego projektu/stosu dla alokacji `controller`; nigdy nie jest wywnioskowywane z nazwy bazowej projektu |
| `watch`           | Domyślnie `true` dla zarządzanych aplikacji źródłowych; wyłącz jawnie, gdy jest to wymagane |
| `nodes`           | Dla `remote`/`cluster`: lista uczestników `IStackNode`                              |
| `infrastructure`  | Nadpisanie `infrastructure` ekosystemu na poziomie stosu                            |
| `settings`        | Prefiks kontenerów, przesunięcia portów, zmienne środowiskowe, poziom logowania     |
| `apps`            | `'all'` lub jawna lista — które aplikacje ekosystemu działają w tym stosie          |
| `portRange`       | Automatyczne przydzielanie portów dla usług stosu w tym zakresie                    |
| `serviceOverrides`| Nadpisanie zadeklarowanej infrastruktury na poziomie usługi (wskazanie zewnętrznego hosta itp.) |

Tryby niebędące właścicielem mają zastosowanie wyłącznie do lokalnych alokacji
aplikacji. Zachowują one jawne ustawienia połączeń aplikacji, odrzucają
deklaracje infrastruktury na poziomie stosu oraz `serviceOverrides`, a także
ignorują domyślne ustawienia infrastruktury ekosystemu, które mogą należeć do
innych stosów. Wykrywanie wymagań nie upoważnia węzła do tworzenia zastępczych
usług ani uruchamiania ich migracji. Zobacz
[własność infrastruktury](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

Każdy zdalny węzeł uruchamia własnego demona omnitron (zazwyczaj jako
**slave**). Główny demon (master) koordynuje replikację stanu za pośrednictwem
usługi `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

Przesunięcia portów pozwalają uruchamiać stosy `dev` i `staging` obok siebie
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

| Strategia       | Zachowanie                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `one_for_one`   | Restartuje tylko aplikację, która uległa awarii; pozostałe działają dalej                              |
| `one_for_all`   | Restartuje wszystkie aplikacje, gdy jedna ulegnie awarii (atomowy restart stosu)                       |
| `rest_for_one`  | Restartuje aplikację, która uległa awarii, oraz każdą aplikację uruchomioną po niej (naprawa kaskadowa)|

Domyślnie: `one_for_one` / `5` restartów / okno `60 000` ms /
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
| `healthCheck.interval`    | Jak często uruchamiane są sondy (domyślnie 15 s)                          |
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

`maxSize` i `maxFiles` ograniczają rotowane **pliki** na dysku.
`databaseRetentionDays` ogranicza **tabelę** — to inny magazyn o
innym trybie awarii, a dopóki to ustawienie nie powstało, tabela nie miała żadnego limitu:
host deweloperski osiągnął 13 GB w `logs`. Dwa tygodnie to wystarczająco długo, aby
zbadać incydent z weekendu, i wystarczająco krótko, aby tabela przestała
być największym obiektem na dysku.

Retencja usuwa wiersze; nie zmniejsza rozmiaru pliku. Postgres zachowuje zwolnione
strony wewnątrz tabeli i używa ich ponownie, więc tabela, która była duża, pozostaje
duża na dysku — `doctor` zgłasza to osobno jako `db.bloated` i informuje
o konieczności odzyskania miejsca za pomocą `VACUUM FULL` lub `pg_repack`. Tabela `logs` znacznie większa niż
liczba jej aktywnych wierszy oznacza, że retencja działa, a jedynie przestrzeń nie jest
zwracana do systemu.

Demon **wyłącza** retencję, gdy klucz jest nieobecny w konfiguracji, którą
otrzymuje — błędna wartość domyślna wybrana wewnątrz kolektora usunęłaby historię,
o której usunięcie nikt nie prosił. Konfiguracje ładowane w standardowy sposób zawierają powyższą
wartość domyślną; konfiguracje składane ręcznie jej nie mają.

Nadpisania na poziomie aplikacji znajdują się w `IAppDefinition.observability.logging`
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
z poziomu Redis), ograniczanie liczby żądań (rate limiting), przyszła obsługa PoW captcha.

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
| `auth`           | Konfiguracja menedżera uwierzytelniania / JWT na poziomie aplikacji                                                                 |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — deklaratywna infrastruktura (database, redis, s3, custom services)                                            |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — serce `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Każdy wpis staje się dokładnie jednym procesem potomnym (fork) lub pulą N procesów, gdy
`instances > 1`.

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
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

#### Topologia — międzyprocesowa sieć usług {#topology--cross-process-service-mesh}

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
  aplikacji. Pule używają rozsyłania z równoważeniem obciążenia; singletony podążają za
  swoim bieżącym procesem potomnym.
- `access: [...]` — lista nazw usług Netron, których ten proces
  potrzebuje. Bootstrap wstrzykuje proxy do DI pod tokenem
  `createToken('topology:{ServiceName}')`.

Nazwy usług są rozwiązywane w obrębie jednego uruchomienia aplikacji. Identyczne nazwy w innym
projekcie lub stosie są niezależne; zduplikowani dostawcy wewnątrz jednej aplikacji powodują błąd
uruchomienia. Zobacz [izolacja usług aplikacji](./topology.md#application-service-isolation).

`access` deklaruje wstrzykiwane proxy procesów siostrzanych. Procesy w jednej aplikacji współdzielą
jej prywatną przestrzeń nazw usług. Nie tworzy to izolacji na poziomie systemu operacyjnego ani autoryzacji
na poziomie metod między tymi procesami siostrzanymi.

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

Strategia `auto` wykorzystuje autoscaler `titan-pm` — orkiestrator
dodaje / usuwa workery na podstawie wartości docelowych. Strategia `fixed` utrzymuje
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

`auth: false` jawnie je wyłącza; pominięcie tego pola dziedziczy uwierzytelnianie
aplikacji.

### `OmnitronAppConfig` — deklaratywna infrastruktura (plik `config/default.json` dla aplikacji) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`    |
| `redis`           | `boolean \| { prefix?, dedicated? }`                         |
| `s3`              | `boolean \| { bucket?, quota? }`                             |
| `services`        | `{ discovery?, notifications?, quotes? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — niestandardowe kontenery |

`services` włącza współdzielone możliwości, które demon podłącza automatycznie
zamiast infrastruktury, którą sam udostępnia:

| Flaga | Co podłącza |
| ---- | ------------- |
| `discovery` | Rejestruje aplikację w usłudze odkrywania usług (service discovery) |
| `notifications` | Podłącza aplikację do bazy Redis powiadomień |
| `quotes` | Wstrzykuje `quotesRedis` — host, port, hasło oraz **własny indeks bazy Redis aplikacji quotes** — dzięki czemu ta aplikacja może odczytywać dane cenowe bezpośrednio u źródła zamiast odpytywać `quotes` przez RPC |

Warto wiedzieć o istnieniu `quotes`: jest ono z założenia międzyaplikacyjne,
indeks bazy danych jest przydzielany przez demona, a nie wpisywany ręcznie, i
nic innego nie daje aplikacji połączenia z Redisem innej aplikacji.

Omnitron odczytuje te ustawienia, udostępnia brakującą infrastrukturę i
wstrzykuje rozwiązane zmienne środowiskowe (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) do aplikacji podczas uruchamiania. Aplikacja nigdy nie wpisuje adresów
infrastruktury na sztywno.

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
wstępnego sprawdzenia spójności schematu, `afterStart` do rozgrzania pamięci podręcznej (cache priming),
a `onHealthCheck` do przekazywania niestandardowych sprawdzeń do sondy zdrowia. Zwracaj nazwane
elementy `checks` z użytecznymi wartościami `message`: dowolne pola takie jak `details`
nie są częścią kontraktu kondycji procesu. Demon zachowuje nazwy sprawdzeń
i komunikaty zarówno dla CLI, jak i dla Console. Zobacz [gotowość domenowa](./diagnostics.md#domain-readiness).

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
monitor stanu — **nie** znajduje się w `omnitron.config.ts`. Wartości
domyślne są wbudowane (zob. [Demon / domyślna konfiguracja](./daemon.md#daemon-configuration)).
Wspieraną politykę instancji należy zapisać w `~/.omnitron/config.json` (lub w wybranym
katalogu `OMNITRON_HOME`). Flagi CLI oraz zmienne środowiskowe nadpisują wyłącznie te ustawienia,
które jawnie udostępniają. Są to ustawienia startowe, a nie modyfikacje wprowadzane na żywo.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### Polityka kopii zapasowych baz danych {#database-backup-policy}

Scal to pole z istniejącym plikiem `config.json` demona, zachowując jego pozostałe
ustawienia oraz prywatne uprawnienia do pliku:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Wartość jest dodatnią liczbą całkowitą w milisekundach, maksymalnie `86400000` (24 godziny).
Pominięcie oznacza wybór 30 minut. Ten sam budżet czasowy obejmuje każdy lokalny lub działający
w Dockerze zrzut i przywracanie bazy PostgreSQL, wliczając strumienie, kompresję oraz trwałą
publikację pliku. Nieprawidłowe wartości uniemożliwiają uruchomienie przed udostępnieniem RPC
kopii zapasowych i harmonogramów. Transfery obiektów S3 oraz archiwa Tor nie korzystają z tego ustawienia.

Zmienioną politykę należy załadować poprzez planowany restart lub zweryfikowaną
[wymianę backendu](./backend-handoff.md). Efektywną wartość
`databaseTimeoutMs` oraz ostatni zaplanowany przebieg można odczytać za pomocą
`omnitron backup schedules --json`. Limit czasu uwzględnia czas spędzony na zapisie
rosnącego archiwum. Po jego upłynięciu diagnostyka raportuje etap oraz liczbę przetworzonych
bajtów archiwum. W przypadku zrzutu gzip liczba ta oznacza bajty skompresowane. PostgreSQL raportuje
postęp transferu nieskompresowanego oddzielnie. Przy zwiększaniu budżetu czasowego upewnij się,
że pamięć masowa ma wystarczająco miejsca na całe archiwum. Kod SQL zastosowany przed wygaśnięciem
czasu przywracania może pozostać w bazie danych. Zob. [kopie zapasowe i przywracanie](./cli.md#backups).

#### Wykluczanie lokalnych baz danych z zaplanowanych zrzutów {#scheduled-database-exclusions}

Wydanie 0.4.13 dodaje pole `backups.scheduledDatabaseExclusions` do pliku `config.json`
demona. Należy przypisać mu listę dokładnych celów w formacie
`project/stack/database`. Wpis wskazujący `project/stack` obejmuje każdą bazę danych
PostgreSQL w tym stosie na tym hoście. Przykładowo programista może
wykluczyć odtwarzalną pamięć podręczną oraz środowisko robocze, podczas gdy istniejący harmonogram
godzinowy nadal chroni pozostałe bazy danych.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Pominięta lub pusta lista uwzględnia każdą kwalifikującą się bazę danych. Demon stosuje
tę politykę przy starcie dla zaplanowanych przebiegów `all`, `full` oraz pojedynczych baz danych.
Kopie zapasowe płaszczyzny sterowania, stanu demona oraz pozostałych zasobów zachowują swój zwykły zakres.
Po zweryfikowanym restarcie lub wymianie backendu polecenie `omnitron backup schedules --json`
pokazuje załadowane wykluczenia, osiągalne bazy danych przez nie objęte oraz wykluczenia
zarejestrowane przez każdy przebieg. Ręczne tworzenie i przywracanie kopii zapasowych nadal używa zapisanego
pochodzenia bazy danych. Zaplanowana rotacja zachowuje archiwa należące do wykluczonej bazy danych.
Chroni również starsze archiwa, gdy ich zapisane pochodzenie może pasować do wykluczenia.
Pozostałe bazy danych zachowują swoją zwykłą rotację.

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

Zdefiniowane w `src/config/types.ts` — tam znajdziesz dokładne definicje
pól. CLI oraz aplikacja webowa korzystają z nich bezpośrednio poprzez
typowanego klienta `DaemonClient`.

## Walidacja {#validation}

Funkcja `defineSystem()` wykonuje walidację synchronicznie przy ładowaniu modułu:

| Sprawdzenie                                   | Rzucany błąd                                    |
| --------------------------------------------- | ----------------------------------------------- |
| Brak `name` lub wartość nie jest ciągiem znaków | `DefineSystemError`                           |
| Pusta lista `processes`                       | `DefineSystemError('At least one process must be defined')` |
| Proces bez `name`                             | `DefineSystemError('Every process must have a name')` |
| Proces bez `module`                           | `DefineSystemError('Process X must have a module path')` |
| Zduplikowana nazwa procesu                    | `DefineSystemError('Duplicate process name X')` |
| Port HTTP nie jest liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket nie jest liczbą całkowitą z zakresu 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |

Nieprawidłowe konfiguracje powodują błąd na etapie `import('bootstrap.js')` — demon
prezentuje błąd i oznacza aplikację jako `errored`.

## Zachowanie loadera {#loader-behaviour}

Moduł `loader.ts` automatycznie wykrywa `omnitron.config.ts`, przeszukując drzewo katalogów w górę
od CWD podczas uruchamiania CLI. Kolejność rozwiązywania:

1. Jawna flaga `--config <path>` dla `omnitron up`.
2. `omnitron.config.ts` w bieżącym katalogu roboczym (CWD).
3. `omnitron.config.ts` szukany w katalogach nadrzędnych aż do korzenia systemu plików.

Pole `cwd` w `IEcosystemAppEntry` jest automatycznie ustawiane na katalog
konfiguracji, która zadeklarowała aplikację — ścieżki względne wewnątrz wpisu aplikacji
są rozwiązywane względem katalogu głównego projektu, a nie katalogu
roboczego demona. Ręczne nadpisywanie jest rzadko potrzebne.

## Zalecany układ {#recommended-layout}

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

- **Umieszczanie sekretów w `omnitron.config.ts`.** Plik jest
  zatwierdzany w repozytorium. Użyj `omnitron secret set` i odczytuj wartości przez `process.env`
  wewnątrz aplikacji.
- **Mieszanie `bootstrap` i `script` w tej samej aplikacji.** Wybierz jedną opcję:
  `bootstrap` dla nowego kodu, `script` wyłącznie dla starszych aplikacji klasycznych.
- **Wpisywanie numerów portów na sztywno między stosami.** Używaj `portOffsets`, aby środowiska
  dev / staging mogły współistnieć na jednym hoście.
- **`instances > 1` bez `topology.expose`.** Workery w puli
  są niewidoczne dla sąsiednich usług bez `expose`. Dodaj je albo
  zrezygnuj z puli.
- **`critical: true` wszędzie.** Wtedy każda awaria zatrzymuje
  demona. Zarezerwuj `critical` dla tej jednej aplikacji, której brak
  faktycznie unieważnia całe wdrożenie.
- **Ręczna edycja `config/default.json` w celu dodania infrastruktury**
  zamiast użycia `OmnitronAppConfig`. Schemat podlega
  walidacji — podejście deklaratywne jest właściwą ścieżką.

## Polityka interaktywnego SSH {#interactive-ssh-policy}

`daemon.terminal` akceptuje pola `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` oraz `disconnectTimeoutMs`. Zob. [tabelę i przykład polityki SSH](./terminal.md#session-lifetime-and-limits). Jest to polityka startowa egzekwowana przez demona, niezależna od ustawień przeglądarki.


## Eksporty przestrzeni roboczej plików {#file-workspace-exports}

Sekcja `files` w `~/.omnitron/config.json` konfiguruje dostęp administratora do plików na danym węźle; nie jest to ustawienie ekosystemu projektu. Pominięcie udostępnia system plików `/` w ramach uprawnień systemowych demona. Ustaw `enabled: false` lub `roots: []`, aby wyłączyć eksporty. Jawna tablica `roots` zastępuje wartość domyślną wpisami `{ id, label, path, readOnly? }`. Zob. [Przestrzeń robocza plików](./files.md#configure-access-per-node), aby zapoznać się z przykładami konfiguracji i ograniczeniami.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — czym sterują te konfiguracje
- [Demon](./daemon.md) — własna konfiguracja i cykl życia
- [Orkiestrator](./orchestrator.md) — czym staje się `defineSystem`
  przy uruchomieniu
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig`
- [CLI](./cli.md) — polecenia odczytujące tę konfigurację
