---
sidebar_position: 7
id: "uk/omnitron/configuration"
slug: "/uk/docs/omnitron/configuration"
title: "Конфігурація"
description: "Усі поля omnitron.config.ts, defineEcosystem() та defineSystem()."
locale: "uk"
canonicalId: "omnitron/configuration"
canonicalSha256: "9583dafb299a4363"
---

# Конфігурація {#configuration}

Один репозиторій — це один [проєкт із багатьма стеками](./projects.md). Використовуйте кореневу
конфігурацію для спільних визначень застосунків; додаткові конфігурації можуть
додавати іменовані стеки без створення нових проєктів.

Роботою Omnitron керують два файли:

| Файл | Призначення | Імпортує |
| ---- | ----------- | -------- |
| `omnitron.config.ts` (корінь репозиторію) | **Екосистема** — які застосунки існують, стеки, інфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для кожного застосунку) | **Система** — які процеси запускає застосунок | `defineSystem({ ... })` |

Екосистема експортує дані або фабрику як `default`; bootstrap-файл експортує своє
визначення системи. Завантажувач екосистеми перевіряє вибрану директорію проєкту на наявність
`omnitron.config.ts`, далі `.js`, потім `.mjs`. Конкретний файл можна вказати явно за допомогою
`loadEcosystemConfigFile`. Демон зчитує bootstrap кожного застосунку під час запуску.

Перевірено за `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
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

Супервізор, моніторинг і журналювання використовують усталені значення, якщо відповідні розділи конфігурації пропущено.

### Фабрики та свіже зчитування конфігурації {#factories-and-fresh-configuration-reads}

Асинхронна фабрика дає змогу відокремити вхідні дані збірки від секретів часу виконання:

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

`runtime` — це усталена фаза. Звичайний збирач релізів передає `release`;
йому не потрібно зчитувати токен із прикладу. Вибраний у прикладі застосунок
усе одно має оголосити bootstrap, скрипт або точне посилання на реліз. Вхідні дані збірки
та імпортовані реєстрації беруть участь у [допуску вихідного коду](./releases.md).

Кожне зчитування виконує обчислення фактичного файлу та всього його нативного графа імпортів у новому
короткоживучому процесі. Зміна транзитивного імпорту набуває чинності під час наступного перезавантаження;
кеш ESM або CommonJS від попереднього вибору не зберігається. TypeScript,
`import.meta.url`, `createRequire`, робоча директорія виклику та поточне
оточення зберігають свої звичні значення. Відносні шляхи застосунків надалі
прив'язуються до директорії конфігурації; явно заданий абсолютний `cwd` зберігається.

Фабрика повертає прості декларативні об'єкти, масиви та скінченні примітивні значення.
Необов'язкові значення `undefined` зберігаються. Функції всередині результату, аксесори,
екземпляри класів, циклічні посилання, символи та значення bigint відхиляються, а не тихо
видаляються чи приводяться до іншого типу. Виконувані хуки життєвого циклу розміщуйте в `defineSystem`, а не в
результаті екосистеми. Фабрика не повинна запускати сервіси або покладатися на зміну
`process.env` контролера: її процес завершується після зчитування. Конфігурація залишається
довіреним виконуваним кодом із доступом до файлової системи та мережі; ця ізоляція контролює
свіжість даних і час життя, а не дозволи.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` усталено становить 60 секунд і приймає додатне значення
до десяти хвилин. Зчитування визначень та екосистем використовують однаковий життєвий цикл дочірнього процесу:
викликач очікує на результат і завершення процесу, перевищення дедлайну примусово завершує процес зчитування, а
розрив з'єднання з батьківським процесом припиняє незавершене асинхронне зчитування. Вивід є приватним і
обмежений 1 MiB; повернуті дані обмежені 16 MiB. Помилки зберігають обмежену за розміром
причину та першопричину з очищеними обліковими даними. Вивід імпорту не засмічує JSON-вивід CLI.

### Поля верхнього рівня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                        | Обов'язкове | Усталено                             |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓      | one_for_one / 5 / 60 000 мс / expo  |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓      | 15 с / 5 с                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓      | info / 50 MB / 10 / true / 14 днів   |

`StackName` має тип `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Кожен запис у `apps[]`:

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

| Поле            | Призначення                                                               |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Унікальний ідентифікатор застосунку — використовується в кожній команді CLI |
| `bootstrap`     | Шлях до вихідного або скомпільованого bootstrap, відносний до `cwd` або абсолютний |
| `script`        | Шлях до класичного `main.ts` (застарілі однопроцесні застосунки)          |
| `enabled`       | Значення `false` пропускає застосунок під час `startAll`                  |
| `critical`      | Падіння після вичерпання `maxRestarts` зупиняє **демон**                  |
| `dependsOn`     | Очікувати, доки перелічені застосунки не повідомлять про справність, перед запуском цього застосунку |
| `env`           | Змінні середовища рівня застосунку, що накладаються поверх змінних процесу |
| `cwd`           | Базова директорія для відносних шляхів; автоматично встановлюється на директорію конфігурації |
| `restartPolicy` | Перевизначення `supervision` екосистеми для окремого застосунку (включно з `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`), що імпортує перевірений артефакт релізу-виробника |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Скомпільована точка входу, точка входу для перевірки лише запитів і корінь установленої межі для застосунків на базі релізу |
| `startupTimeout`| Макс. час у мс для підтвердження готовності, перш ніж запуск вважатиметься невдалим (усталено: `60_000` мс для дочірніх bootstrap-процесів, `30_000` мс для класичних застосунків зі `script`) |
| `watch`         | Відстеження файлів у режимі розробки: рядок = директорія; повна конфігурація; або `false` |
| `staticCheckoutFiles` | Точні відстежувані статичні браузерні ресурси, вказані відносно `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`), у класичних застосунках із `watch: false`, придатні для `omnitron sdk reattest` лише на основі чекауту |

Один запис екосистеми описує один застосунок. Оголошуйте кількість реплік на
окремих записах процесів `defineSystem` за допомогою `processes[].instances`; класичний
запис `script` запускає один процес. Перевизначення `instances` на рівні всього застосунку немає.
Множник, відмінний від одиниці, у наявній конфігурації відхиляється до
змін життєвого циклу, замість того щоб мовчки запускати менше процесів, ніж запитано.
Зміна розміру пулу під час виконання використовує `omnitron scale <app> <count> --process <pool>` і
не перезаписує оголошену топологію.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` містить 1–16 перевірок з унікальними назвами. `intervalMs` (1–300 секунд,
усталено 5 секунд) обмежує повторне використання результату; `timeoutMs` (100 мс–10 секунд, усталено
3 секунди) обмежує кожну HTTP-перевірку. HTTP-зонди оголошують `url`, необов'язковий успішний
`expectedStatus` і необов'язковий `expect` із 1–16 точними скалярними JSON-полями.
Один heartbeat-зонд на класичний застосунок оголошує `file` відносно `cwd`
і `maxAgeMs` (1 секунда–24 години). Об'єднуйте кілька доменних перевірок у цьому звіті.
Bootstrap-застосунки повідомляють про виконану роботу через `hooks.onHealthCheck`.
Див. [приклади перевірки готовності та heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Спостерігач за файловою системою порівнює цілі сегменти шляху: `['test']` виключає каталог `test`; `['test/**']` не є glob-шаблоном і не збігається з жодним сегментом. Типові виключення містять `node_modules`, `dist`, `.git` і каталоги тестів. Зміни в початкових джерелах завантаження використовують граф імпортів компілятора, включно з бібліотеками робочої області. Див. [рецепт розробки](./recipes.md) щодо обох режимів роботи спостерігача.

Спостереження (`watch`) є політикою застосунку в межах спільного власника виконання. Встановлені релізи виключаються як зі спостерігачів, так і з компіляції вихідного коду, навіть якщо інші застосунки працюють у режимі розробки. Їхній `releaseRoot` позначає межу встановленого виконання; квитанції запуску та перевірки цілісності й надалі автентифікують його файли. Не додавайте `releaseRoot` до запису вихідного коду, щоб обійти допуск релізу.

`watch: false` вимикає автоматичне перезбирання та перезапуск для запису вихідного коду; явний перезапуск усе одно компілює його поточні TypeScript-джерела. Вимкнення спостереження очікує завершення роботи спостерігача та скасовує поставлені в чергу автоматичні перезапуски. Повторне ввімкнення узгоджує зміни, внесені під час вимкненого стану, без потреби в новому редагуванні.

Якщо застосунок явно перевизначається в момент, коли перезапуск уже зупиняє його, попередній запит на перезапуск скасовується, включно з ідентичним перевизначенням. Застосунок залишається зупиненим зі своїм поточним визначенням; перевірте його та запустіть явно. Саме лише вимкнення глобального спостереження дозволяє вже допущеному перезапуску завершитися, якщо визначення застосунку не змінилося.

Зупинка та відновлення встановленого стека зберігає його перевірений реліз незалежно від цієї політики спостереження. Ці гарантії вимагають оновленого власника виконання; оновлення лише контролера не може змінити спостерігач, уже завантажений у старішому власнику.

### `IStackConfig` {#istackconfig}

Стек визначає межі середовища в межах проєкту. Початковий запуск та автоматичне відновлення допускають увімкнені стеки незалежно один від одного: локальна доступність Docker не блокує віддалене підключення або стеки, що використовують зовнішню інфраструктуру. Збої розгортання інфраструктури залишаються прив'язаними до відповідного стека, який повторює спроби з власною експоненційною затримкою від однієї до п'ятнадцяти хвилин. Робочі та деградовані стеки залишаються під наглядом застосунків; відновлення не перезапускає їх цілком.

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

| Поле              | Дія                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — один хост; `remote` — один віддалений хост; `cluster` — кілька вузлів    |
| `infrastructureOwnership` | `stack` (типово) володіє розгортанням інфраструктури та міграціями; `controller` — згенерований розподіл на вузлі без володіння; `external` використовує явно налаштовані наявні сервіси |
| `managedOrigin`   | Обов'язкова прив'язка до вихідного проєкту/стека для розподілів `controller`; ніколи не визначається автоматично з базового імені проєкту |
| `watch`           | Типово `true` для керованих застосунків із вихідного коду; за потреби вимикайте явно |
| `nodes`           | Для `remote`/`cluster`: список учасників `IStackNode`                               |
| `infrastructure`  | Перевизначення `infrastructure` екосистеми на рівні стека                           |
| `settings`        | Префікс контейнерів, зміщення портів, змінні оточення, рівень журналювання          |
| `apps`            | `'all'` або явний список — які застосунки екосистеми запускаються в цьому стеку     |
| `portRange`       | Автоматичний розподіл портів для сервісів стека в межах цього діапазону             |
| `serviceOverrides`| Посервісне перевизначення оголошеної інфраструктури (спрямування на зовнішній хост тощо) |
| `capacity`        | Опційний `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, опційний `monthlyCostPerHost`), що використовується командою `omnitron topology capacity` та під час допуску паузи при поступовому розгортанні |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Локальні для отримувача вказівники на встановлений перевірений реліз (ніколи не передаються через RPC передавання керування) |

Режими без володіння застосовуються лише до локальних розподілів застосунків. Вони зберігають явні налаштування підключення застосунків, відхиляють оголошення інфраструктури на рівні стека та `serviceOverrides`, а також ігнорують типові параметри інфраструктури екосистеми, які можуть належати іншим стекам. Виявлення вимог не надає вузлу повноважень створювати замінники сервісів або запускати їхні міграції. Див. [володіння інфраструктурою](./infrastructure.md#infrastructure-ownership).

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

Кожен віддалений вузол запускає власний демон omnitron (зазвичай у ролі **slave**). Головний демон координує реплікацію стану через сервіс `OmnitronSync`.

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

Зміщення портів дозволяють запускати стеки `dev` і `staging` поруч на одному хості:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — політика перезапуску {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Стратегія       | Поведінка                                                          |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Перезапускати лише аварійний застосунок; інші продовжують роботу   |
| `one_for_all`   | Перезапускати всі застосунки при збої одного (атомарний перезапуск стека) |
| `rest_for_one`  | Перезапускати аварійний застосунок + кожен застосунок, запущений після нього (каскадне відновлення) |

Типові значення: `one_for_one` / `5` перезапусків / вікно `60 000` мс / експоненційна затримка `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Поле                      | Дія                                             |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Як часто виконуються перевірки стану (типово 15 с) |
| `healthCheck.timeout`     | Граничний час очікування на одну перевірку (типово 5 с) |
| `metrics.interval`        | Періодичність збору метрик (типово 5 с)         |
| `metrics.historyMaxAge`   | Тривалість постійного зберігання історії (типово `7d`); Titan перевіряє коректність тривалості |
| `metrics.retention`       | Застарілий числовий параметр; не керує постійним сховищем |
| `alertSink`               | Опційна ціль доставки Netron `{ app, service, method, host? }` для сповіщень демона |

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

`maxSize` і `maxFiles` обмежують ротовані **файли** на диску.
`databaseRetentionDays` обмежує **таблицю** — інше сховище з іншим сценарієм відмови, і до появи цього параметра таблиця взагалі не мала обмежень: хост розробки досяг 13 ГБ у `logs`. Два тижні — це достатній строк, щоб розслідувати інцидент із вихідних, і водночас достатньо короткий, щоб таблиця перестала бути найбільшим об'єктом на диску.

Зберігання видаляє рядки, але не зменшує розмір файлу. Postgres утримує звільнені сторінки всередині таблиці й використовує їх повторно, тому таблиця, яка колись була великою, залишається великою на диску — `doctor` повідомляє про це окремо як `db.bloated` і підказує звільнити місце за допомогою `VACUUM FULL` або `pg_repack`. Якщо таблиця `logs` значно більша за кількість живих рядків у ній, це означає, що політика зберігання працює, а місце просто не повертається.

Демон **вимикає** очищення за строком зберігання, коли цей ключ відсутній у конфігурації, яку він отримує — хибне типове значення, обране всередині збирача, видалило б історію, про видалення якої ніхто не просив. Конфігурації, завантажені звичайним способом, містять наведене вище типове значення; зібрана вручну конфігурація його не має.

Перевизначення для окремих застосунків містяться в `IAppDefinition.observability.logging`
(див. `defineSystem` нижче).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Якщо налаштовано, Omnitron розгортає по одному контейнеру шлюзу OpenResty/Lua на стек — зворотний проксі, режим обслуговування (керований з Redis), обмеження частоти запитів, майбутня PoW-капча.

## `defineSystem(definition)` — `bootstrap.ts` окремого застосунку {#definesystemdefinition--per-app-bootstrapts}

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

### Поля верхнього рівня — `IAppDefinition` {#top-level-fields--iappdefinition}

| Поле             | Тип                                                                                                                                      | Обов'язкове |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                                                 |      ✓      |
| `version`        | `string`                                                                                                                                 |      ✓      |
| `processes`      | `IProcessEntry[]` — має містити ≥ 1                                                                                                      |      ✓      |
| `requires`       | `IAppRequirements` *(застаріло; використовуйте `omnitronConfig.infrastructure` у `config/default.json`)*                                 |             |
| `auth`           | Конфігурація менеджера автентифікації / JWT на рівні застосунку                                                                          |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                               |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                             |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                   |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативна інфраструктура (база даних, redis, s3, власні сервіси)                                               |             |
| `env`            | `Record<string, string>`                                                                                                                 |             |
| `cwd`            | `string`                                                                                                                                 |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                       |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Кожен запис перетворюється рівно на один дочірній процес (fork) або на пул із N процесів, якщо `instances > 1`.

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

#### Топологія — міжпроцесна сервісна мережа {#topology--cross-process-service-mesh}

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

- `expose: true` — Omnitron автоматично виявляє метадані `@Service` із цього процесу та реєструє проксі у приватному контексті Netron застосунку. Пули використовують диспетчеризацію з балансуванням навантаження; синглтони прив'язані до свого поточного дочірнього процесу.
- `access: [...]` — список імен сервісів Netron, потрібних цьому процесу. Етап ініціалізації (bootstrap) впроваджує проксі у DI під токеном `createToken('topology:{ServiceName}')`.

Імена сервісів розв'язуються в межах одного запуску застосунку. Однакові імена в іншому проєкті або стеку є незалежними; дублювання постачальників у межах одного застосунку призводить до помилки запуску. Див. [ізоляція сервісів застосунку](./topology.md#application-service-isolation).

`access` оголошує впроваджені проксі сусідніх процесів. Процеси в одному застосунку спільно використовують його приватний простір імен сервісів. Це не створює ізоляції на рівні ОС або авторизації для окремих методів між цими сусідніми процесами.

#### Транспорти {#transports}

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

Укажіть `transports.http.port` або `.websocket.port`, щоб відкрити Netron за цими протоколами саме з цього процесу.

#### Масштабування (режим пулу, `instances > 1`) {#scaling-pool-mode-instances--1}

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

Стратегія `auto` використовує автомасштабувальник `titan-pm` — оркестратор додає або видаляє воркери відповідно до цільових показників. `fixed` підтримує оголошену кількість `instances` незалежно від навантаження.

#### Автентифікація на рівні процесу {#per-process-auth}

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

`auth: false` явно вимикає її; якщо параметр опущено, успадковується автентифікація застосунку.

### `OmnitronAppConfig` — декларативна інфраструктура (`config/default.json` окремого застосунку) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Розміщується у `config/default.json` під ключем `omnitron` (не в `bootstrap.ts`):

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

| Поле              | Тип                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` не зчитується; кожен застосунок отримує власну базу даних у спільному контейнері PostgreSQL стека) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` не зчитується; кожен застосунок спільно використовує контейнер Redis стека з призначеним індексом БД) |
| `s3`              | `boolean \| { bucket?, quota? }`                                                                                                            |
| `services`        | `{ discovery?, notifications?, pricing? }`                                                                                                  |
| `infrastructure`  | `Record<string, IServiceRequirement>` — власні контейнери                                                                                  |

`services` вмикає спільні можливості, які демон підключає для вас автоматично, а не інфраструктуру, яку він розгортає:

| Прапорець | Що підключає |
| --------- | ------------ |
| `discovery` | Реєструє застосунок у сервісі виявлення (service discovery) |
| `notifications` | Підключає застосунок до бази даних Redis для сповіщень |
| `pricing` | Впроваджує `pricingRedis` — хост, порт, пароль та **власний індекс бази даних Redis застосунку ціноутворення** — щоб цей застосунок міг читати дані про ціни безпосередньо з джерела замість запитів через RPC |

Про `pricing` варто знати: він міжзастосунковий за своєю архітектурою, індекс бази даних виділяється демоном, а не вказується вами вручну, і ніщо інше не надає застосунку підключення до Redis іншого застосунку.

Omnitron зчитує ці параметри, розгортає відсутню інфраструктуру та передає обчислені змінні середовища (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) у застосунок під час запуску. Застосунок ніколи не жорстко кодує адреси інфраструктури.

→ Повний довідник: [Інфраструктура](./infrastructure.md).

### Хуки життєвого циклу {#lifecycle-hooks}

`hooks` на рівні застосунку та процесу мають однакову структуру:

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

Хуки рівня процесу перевизначають хуки рівня застосунку. Використовуйте `beforeStart` для перевірки цілісності схеми, `prepare` (з `activation: 'after-ready'` для процесів з одним екземпляром замість `afterStart`) для блокування активації до підтвердженої готовності воркера та перевірок (коли будь-який процес оголошує `activation`, стандартний `shutdown.timeout` стає `15_000` мс / `PREPARED_SHUTDOWN_MS`), `afterStart` для попереднього прогріву кешу, а `onHealthCheck` — для передавання власних перевірок до проби стану. Повертайте іменовані `checks` із практичними значеннями `message`: довільні поля на кшталт `details` не входять до контракту перевірки стану процесу. Демон зберігає назви перевірок та повідомлення як для CLI, так і для Console. Див. [готовність домену](./diagnostics.md#domain-readiness).

### Власні маршрути {#custom-routes}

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

Власні маршрути працюють поряд із сервісами, відкритими через Netron, на тому самому HTTP-транспорті.

## Конфігурація демона — `IDaemonConfig` (не конфігурація проєкту) {#daemon-config--idaemonconfig-not-project-config}

Власна конфігурація демона — шляхи, порти, роль, кластер, секрети, монітор стану — **не** міститься в `omnitron.config.ts`. Стандартні значення вбудовані в код (див. [Демон / стандартні параметри конфігурації](./daemon.md#daemon-configuration)). Зберігайте підтримувану політику екземпляра у `~/.omnitron/config.json` (або у вибраному `OMNITRON_HOME`). Прапорці CLI та змінні середовища перевизначають лише ті параметри, які вони явно надають. Це параметри запуску, а не зміни в реальному часі.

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

Три додаткові налаштування рівня екземпляра зберігаються в `SavedDaemonConfig` (`~/.omnitron/config.json`), а не безпосередньо в `IDaemonConfig`: `webapp?: boolean` (чи запускати сервер Console автоматично), `releaseStore?: ReleaseStoreConfig` (S3-сумісне сховище артефактів `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`) та `storageRoots?: StorageRootPolicy` (локальні для екземпляра ідентифікатори файлової системи, збережені командою `omnitron storage roots`, які можна початково задати через `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` і `OMNITRON_STORAGE_SCRATCH_ROOT`, і які ніколи не об'єднуються з видимими через RPC налаштуваннями демона).

### Політика резервного копіювання баз даних {#database-backup-policy}

Об'єднайте це поле з наявним `config.json` демона, зберігши інші його налаштування та приватні права доступу до файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значення — додатне ціле число в мілісекундах, щонайбільше `86400000` (24 години). Якщо параметр опущено, вибирається 30 хвилин. Той самий часовий бюджет охоплює кожен локальний або Docker-дамп та відновлення PostgreSQL, включно з потоками, стисненням і надійною публікацією файлів. Некоректні значення блокують запуск ще до того, як стануть доступними RPC та розклади резервного копіювання. Передавання об'єктів S3 та архіви Tor не використовують цей параметр.

Завантажуйте змінену політику через плановий перезапуск або перевірену [заміну бекенду](./backend-handoff.md). Зчитайте чинне значення `databaseTimeoutMs` і останній плановий запуск за допомогою `omnitron backup schedules --json`. Обмеження часу включає час, витрачений на запис архіву, що зростає. Після вичерпання часу діагностика повідомляє етап і кількість оброблених байтів архіву. Для дампа у форматі gzip це число позначає стиснуті байти. PostgreSQL повідомляє прогрес передавання нестиснутих даних окремо. Збільшуючи часовий бюджет, переконайтеся, що у сховищі достатньо місця для всього архіву. SQL-інструкції, застосовані до завершення часу відновлення, можуть залишатися в базі даних. Див. [резервне копіювання та відновлення](./cli.md#backups).

#### Виключення локальних баз даних із планових дампів {#scheduled-database-exclusions}

Вихідний код версії 0.4.13 додає `backups.scheduledDatabaseExclusions` до `config.json` демона. Задайте в ньому список точних цілей у форматі `project/stack/database`. Запис із назвою `project/stack` охоплює кожну базу даних PostgreSQL у цьому стеку на поточному хості. Наприклад, розробник може виключити відтворюваний кеш і тимчасове середовище, тоді як наявний погодинний розклад продовжить захищати інші бази даних.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Якщо список опущено або порожній, включається кожна придатна база даних. Демон застосовує політику під час запуску до планових проходів `all`, `full` та однобазових проходів. Резервні копії панелі керування, стану демона та інших ресурсів зберігають свою звичайну область дії. Після перевіреного перезапуску або заміни бекенду команда `omnitron backup schedules --json` показує завантажені виключення, доступні бази даних, які вони охоплюють, і виключення, зафіксовані в кожному проході. Ручне резервне копіювання та відновлення й надалі використовують зафіксовану вихідну базу даних. Планова ротація зберігає архіви, що належать виключеній базі даних. Вона також зберігає старіші архіви, якщо їхнє зафіксоване походження може відповідати виключенню. Для інших баз даних зберігається їхня звичайна ротація.

## DTO середовища виконання (повертаються через RPC) {#runtime-dtos-returned-by-rpc}

Ці структури з'являються у виводі JSON команди `omnitron status` і в даних вебзастосунку.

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

Визначено в `src/config/types.ts` — зверніться туди, щоб переглянути точну структуру полів (`AggregatedHealthDto.apps[name]` також містить необов'язкове поле `observedAt`). CLI та вебзастосунок використовують їх безпосередньо через типізований `DaemonClient`.

## Валідація {#validation}

`defineSystem()` виконує валідацію синхронно під час завантаження модуля за допомогою `validateProcessTopology`
(також експортується з `@omnitron-dev/omnitron` та `@omnitron-dev/omnitron/config`):

| Перевірка                                     | Викидає                                         |
| --------------------------------------------- | ----------------------------------------------- |
| `name` відсутній або не є рядком              | `DefineSystemError`                             |
| `processes` порожній                          | `DefineSystemError('At least one process must be defined')` |
| Непрості (non-plain) або неперелічувані дескриптори процесів | `DefineSystemError` (`validateProcessTopology`) |
| Процес без `name`                             | `DefineSystemError('Every process must have a name')` |
| Процес без `module`                           | `DefineSystemError('Process X must have a module path')` |
| Дубльована назва процесу                      | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не є цілим числом 1–65535           | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не є цілим числом 1–65535      | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Фіксований HTTP/WS-порт із `instances > 1` або перетинні адреси прив'язки (`0.0.0.0`, `[::]`, канонізована IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Некоректні межі автомасштабування (має виконуватися `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` із `instances > 1`, відсутнім `hooks.prepare` або в поєднанні з `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` у процесі без HTTP/WS-порту або з несеріалізовною політикою | `DefineSystemError` (`validateRateLimits`) |

Некоректні конфігурації завершуються помилкою на етапі `import('bootstrap.js')` — демон
виводить помилку й позначає застосунок як `errored`.

## Поведінка завантажувача {#loader-behaviour}

`loadEcosystemConfig(cwd)` у `loader.ts` перевіряє наявність `omnitron.config.ts`,
`omnitron.config.js` та `omnitron.config.mjs` **безпосередньо всередині `cwd`** — вона
не обходить батьківські каталоги. Під час запуску `omnitron up` пошук перевіряє:

1. Явно переданий `--config <path>`.
2. Явно переданий `--project <name>` у реєстрі проєктів.
3. Зареєстрований проєкт, що відповідає `cwd` (`omnitron.config.ts` безпосередньо в `cwd`).
4. Перший зареєстрований проєкт, а потім `loadEcosystemConfig(cwd)`.

Визначені користувачем стеки, збережені у `omnitron.stacks.json` у каталозі проєкту,
об'єднуються під оголошеннями з `omnitron.config.ts` (`config.stacks` має
пріоритет у разі збігу назв). `@omnitron-dev/omnitron/config` також експортує
`createOmnitronConfigSchema(z)` (Zod-валідатор для блоку `omnitron` у
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` та `DAEMON_SERVICE_ID`.

Поле `cwd` в `IEcosystemAppEntry` автоматично встановлюється на каталог
конфігурації, що оголосила застосунок — відносні шляхи всередині запису застосунку
розв'язуються відносно кореня проєкту, а не робочого каталогу демона.
Ручне перевизначення потрібне рідко.

## Рекомендована структура {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — скомпільований артефакт
  - `ingest/`
- `infra/`
  - `nginx/` — конфігурації шлюзу (на які посилається ecosystem.gateway)
- `package.json`
:::

## Антипатерни {#anti-patterns}

- **Зберігання секретів у `omnitron.config.ts`.** Цей файл потрапляє до
  репозиторію. Використовуйте `omnitron secret set` і читайте значення через
  `process.env` усередині застосунку.
- **Змішування `bootstrap` і `script` в одному застосунку.** Оберіть одне:
  `bootstrap` для нового коду, `script` лише для застарілих класичних
  застосунків.
- **Жорстке задання номерів портів у стеках.** Використовуйте `portOffsets`, щоб
  dev / staging могли співіснувати на одному хості.
- **`instances > 1` без `topology.expose`.** Воркери пулу
  невидимі для сусідніх процесів без `expose`. Або додайте його, або
  відмовтеся від пулу.
- **`critical: true` усюди.** У такому разі будь-який збій зупиняє
  демон. Залиште `critical` лише для того застосунку, відсутність якого
  справді робить розгортання непрацездатним.
- **Ручне редагування `config/default.json` для додавання інфраструктури**
  замість використання `OmnitronAppConfig`. Схема проходить
  валідацію — декларативний підхід є правильним шляхом.

## Політика інтерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` приймає `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` та `disconnectTimeoutMs` під час програмного створення або запуску демона (`DaemonStartOptions`). Ці параметри не зчитуються з `omnitron.config.ts`. Дивіться [таблицю політик SSH та значення за замовчуванням](./terminal.md#session-lifetime-and-limits).


## Експорти файлового робочого простору {#file-workspace-exports}

Параметр `files` у `~/.omnitron/config.json` налаштовує доступ адміністратора до файлів на рівні вузла; це не параметр екосистеми проєкту. Якщо його не вказано, відкривається файлова система `/` у межах прав ОС демона. Встановіть `enabled: false` або `roots: []`, щоб вимкнути експорти. Явний масив `roots` замінює стандартну поведінку записами `{ id, label, path, readOnly? }`. Дивіться [Файловий робочий простір](./files.md#configure-access-per-node), щоб переглянути приклади конфігурації та обмеження.

## Дивіться також {#see-also}

- [Архітектура](./architecture.md) — чим керують ці конфігурації
- [Демон](./daemon.md) — власна конфігурація та життєвий цикл
- [Оркестратор](./orchestrator.md) — у що перетворюється `defineSystem`
  під час запуску
- [Інфраструктура](./infrastructure.md) — детальний розбір `OmnitronAppConfig`
- [CLI](./cli.md) — команди, що читають цю конфігурацію
