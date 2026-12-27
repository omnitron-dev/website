---
sidebar_position: 7
id: "uk/omnitron/configuration"
slug: "/uk/docs/omnitron/configuration"
title: "Конфігурація"
description: "Усі поля omnitron.config.ts, defineEcosystem() та defineSystem()."
locale: "uk"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Конфігурація {#configuration}

Один репозиторій — це один [проєкт із багатьма стеками](./projects.md). Використовуйте кореневу
конфігурацію для спільних визначень застосунків; додаткові конфігурації можуть
додавати іменовані стеки без створення додаткових проєктів.

Omnitron керується двома файлами:

| Файл | Призначення | Імпорти |
| ---- | ----------- | ------- |
| `omnitron.config.ts` (корінь репозиторію) | **Екосистема** — які застосунки існують, стеки, інфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для кожного застосунку) | **Система** — які процеси запускає застосунок | `defineSystem({ ... })` |

Екосистема експортує дані або фабрику як `default`; bootstrap-файл експортує
визначення системи. Завантажувач екосистеми перевіряє вибраний каталог проєкту на
наявність `omnitron.config.ts`, потім `.js`, а потім `.mjs`. Явний файл можна вибрати
за допомогою `loadEcosystemConfigFile`. Демон зчитує bootstrap-файл кожного застосунку під час запуску.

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

Супервізор, моніторинг і логування використовують значення за замовчуванням, якщо відповідні розділи конфігурації пропущено.

### Фабрики та свіже зчитування конфігурації {#factories-and-fresh-configuration-reads}

Асинхронна фабрика може відокремлювати вхідні дані збірки від секретів часу виконання:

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

`runtime` — це фаза за замовчуванням. Звичайний складальник релізів передає `release`;
йому не потрібно зчитувати токен із прикладу. Вибраний застосунок у прикладі
все одно має оголошувати bootstrap, скрипт або точне посилання на реліз. Вхідні дані
збірки та імпортовані реєстрації беруть участь у [допуску вихідного коду](./releases.md).

Кожне зчитування виконує реальний файл і весь його нативний граф імпортів у новому,
короткоживучому процесі. Зміна транзитивного імпорту набуває чинності під час наступного
перезавантаження; кеш ESM або CommonJS від попереднього вибору не зберігається. TypeScript,
`import.meta.url`, `createRequire`, робочий каталог виклику та поточне середовище
зберігають свої звичайні значення. Відносні шляхи застосунків згодом прив'язуються до
каталогу конфігурації; явно заданий абсолютний `cwd` зберігається.

Фабрика повертає звичайні декларативні об'єкти, масиви та скінченні примітивні значення.
Необов'язкові значення `undefined` зберігаються. Функції всередині результату, аксесори,
екземпляри класів, цикли, символи та значення bigint відхиляються, а не тихо
видаляються чи приводяться до іншого типу. Розміщуйте виконувані хуки життєвого циклу в `defineSystem`,
а не в результаті екосистеми. Фабрика не повинна запускати сервіси або покладатися на зміну
`process.env` контролера: її процес завершується після зчитування. Конфігурація залишається
довіреним виконуваним кодом із доступом до файлової системи та мережі; ця ізоляція контролює
свіжість і час життя, а не дозволи.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` за замовчуванням становить 60 секунд і приймає додатне значення
до десяти хвилин. Зчитування визначень і екосистеми використовують однаковий життєвий цикл дочірнього процесу:
сторона виклику очікує результату та завершення процесу, дедлайн примусово завершує процес зчитування,
а розрив з'єднання з батьківським процесом припиняє незавершене асинхронне зчитування. Вивід є приватним і
обмеженим 1 МіБ; повернуті дані обмежені 16 МіБ. У разі збоїв зберігаються обмежені за розміром
причина та першопричина з прихованими обліковими даними. Вивід під час імпорту не забруднює JSON-вивід CLI.

### Поля верхнього рівня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                        | Обов'язкове | За замовчуванням                     |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓      | one_for_one / 5 / 60 000 мс / expo   |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓      | 15 с / 5 с                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓      | info / 50 МБ / 10 / true / 14 днів   |

`StackName` — це `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Кожен елемент в `apps[]`:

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

| Поле            | Призначення                                                               |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Унікальний ідентифікатор застосунку — використовується кожною командою CLI |
| `bootstrap`     | Шлях до вихідного або скомпільованого bootstrap-файлу, відносний до `cwd` або абсолютний |
| `script`        | Шлях до класичного `main.ts` (застарілі однопроцесні застосунки)         |
| `enabled`       | `false` пропускає під час `startAll`                                      |
| `critical`      | Аварійне завершення понад `maxRestarts` зупиняє **демон**                 |
| `dependsOn`     | Очікувати, доки ці застосунки не повідомлять про справність, перед запуском цього |
| `env`           | Змінні середовища рівня застосунку, що накладаються поверх середовища процесу |
| `cwd`           | Базовий каталог для відносних шляхів; автоматично встановлюється в каталог конфігурації |
| `restartPolicy` | Перевизначення `supervision` екосистеми на рівні окремого застосунку       |
| `startupTimeout`| Максимум мс для узгодження готовності, перш ніж запуск вважатиметься невдалим |
| `watch`         | Відстеження файлів у режимі розробки: рядок = каталог; повна конфігурація; або `false` |

Запис екосистеми описує один застосунок. Оголошуйте кількість реплік в окремих
записах процесів `defineSystem` за допомогою `processes[].instances`; класичний
запис `script` запускає один процес. Перевизначення `instances` на рівні всього застосунку
не існує. Неодиничний множник у наявній конфігурації відхиляється до змін
життєвого циклу, замість того щоб тихо запускати менше процесів, ніж запитано.
Зміна розміру пулу під час виконання використовує `omnitron scale <app> <count> --process <pool>` і не
перезаписує оголошену топологію.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` містить 1–16 перевірок з унікальними назвами. `intervalMs` (1–300 секунд,
за замовчуванням 5 секунд) обмежує повторне використання результату; `timeoutMs` (100 мс–10 секунд, за замовчуванням
3 секунди) обмежує кожну HTTP-перевірку. HTTP-проби оголошують `url`, необов'язковий успішний
`expectedStatus` і необов'язковий `expect` з 1–16 точними скалярними полями JSON.
Одна heartbeat-проба на класичний застосунок оголошує `file` відносно `cwd`
та `maxAgeMs` (1 секунда–24 години). Об'єднуйте кілька доменних перевірок у цьому звіті.
Застосунки з bootstrap повідомляють про виконану роботу через `hooks.onHealthCheck`.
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

Спостерігач файлової системи порівнює цілі сегменти шляху: `['test']` виключає тестовий
каталог; `['test/**']` не є glob-шаблоном і не збігається з жодним сегментом. Значення за замовчуванням включають
`node_modules`, `dist`, `.git` і тестові каталоги. Зміни вихідного коду bootstrap використовують
граф імпортів компілятора, включно з бібліотеками робочої області. Див.
[рецепт для розробки](./recipes.md) щодо обох режимів спостерігача.

Відстеження (`watch`) є політикою застосунку в межах спільного власника. Встановлені релізи
виключені як зі спостерігачів, так і з компіляції вихідного коду, навіть якщо інші застосунки
використовують режим розробки. Їхній `releaseRoot` позначає межу виконання встановленого релізу;
квитанції запуску та перевірки цілісності все одно автентифікують його файли. Не додавайте
`releaseRoot` до запису вихідного коду, щоб обійти допуск релізу.

`watch: false` пригнічує автоматичне перезбирання та перезапуск для запису вихідного коду;
явний перезапуск усе одно компілює його поточні вихідні файли TypeScript. Вимкнення відстеження
очікує звільнення спостерігача та скасовує поставлені в чергу автоматичні перезапуски. Його ввімкнення
узгоджує зміни, внесені під час вимкненого стану, без потреби в новому редагуванні.

Якщо застосунок явно перевизначено, коли перезапуск уже зупиняє його,
попередній запит на перезапуск скасовується, включно з ідентичним перевизначенням.
Застосунок залишається зупиненим зі своїм поточним визначенням; огляньте його та запустіть
явно. Саме по собі вимкнення глобального відстеження дозволяє вже допущеному перезапуску
завершитися, якщо визначення застосунку не змінилося.

Зупинення та відновлення встановленого стека зберігає його перевірений реліз незалежно
від цієї політики відстеження. Ці гарантії потребують оновленого власника виконання; оновлення
лише контролера не може змінити спостерігача, уже завантаженого в старішому власнику.

### `IStackConfig` {#istackconfig}

Стек обмежує середовище в межах проєкту. Початковий запуск і автоматичне відновлення
допускають увімкнені стеки незалежно: локальна доступність Docker не блокує
віддалене підключення або стеки, що використовують зовнішню інфраструктуру. Збої розгортання інфраструктури
залишаються прив'язаними до відповідного стека, який повторює спроби з власним експоненційним
відступом від однієї до п'ятнадцяти хвилин. Запущені та деградовані стеки залишаються під
супервізією застосунків; відновлення не перезапускає їх цілком.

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

| Поле              | Ефект                                                                               |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — один хост; `remote` — один віддалений хост; `cluster` — багатовузловий  |
| `infrastructureOwnership` | `stack` (за замовчуванням) володіє розгортанням/міграціями; `controller` — згенероване виділення вузла без володіння; `external` використовує явно налаштовані наявні сервіси |
| `managedOrigin`   | Обов'язкова прив'язка до вихідного проєкту/стека для виділень `controller`; ніколи не виводиться з базового імені проєкту |
| `watch`           | За замовчуванням `true` для керованих застосунків із вихідного коду; вимикайте явно за потреби |
| `nodes`           | Для `remote`/`cluster`: список учасників `IStackNode`                               |
| `infrastructure`  | Перевизначення `infrastructure` екосистеми на рівні стека                           |
| `settings`        | Префікс контейнерів, зміщення портів, змінні середовища, рівень логування           |
| `apps`            | `'all'` або явний список — які застосунки екосистеми запускаються в цьому стеку     |
| `portRange`       | Автоматично виділяти порти для сервісів стека в межах цього діапазону               |
| `serviceOverrides`| Перевизначення оголошеної інфраструктури на рівні окремого сервісу (вказує на зовнішній хост тощо) |

Режими без володіння застосовуються лише до локальних виділень застосунків. Вони зберігають явні налаштування підключення застосунку, відхиляють оголошення інфраструктури на рівні стека та `serviceOverrides`, а також ігнорують стандартні параметри інфраструктури екосистеми, які можуть належати іншим стекам. Виявлення вимог не уповноважує вузол створювати сервіси на заміну або запускати їхні міграції. Див. [володіння інфраструктурою](./infrastructure.md#infrastructure-ownership).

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

Кожен віддалений вузол запускає власний демон omnitron (зазвичай як
**slave**). Головний демон (master) координує реплікацію стану через
сервіс `OmnitronSync`.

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

Зміщення портів дають змогу запускати стеки `dev` та `staging` поруч
на одному хості:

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

| Стратегія       | Поведінка                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------ |
| `one_for_one`   | Перезапустити лише застосунок, що впав; інші продовжують роботу                                  |
| `one_for_all`   | Перезапустити всі застосунки, коли падає один (атомарний перезапуск стека)                       |
| `rest_for_one`  | Перезапустити застосунок, що впав + кожен застосунок, запущений після нього (каскадне відновлення) |

Типові значення: `one_for_one` / `5` перезапусків / вікно `60 000` мс /
експоненційна затримка `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Поле                      | Дія                                                                                 |
| ------------------------- | ----------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Як часто виконуються перевірки (типово 15 с)                                        |
| `healthCheck.timeout`     | Граничний час очікування однієї перевірки (типово 5 с)                              |
| `metrics.interval`        | Періодичність зняття замірів (типово 5 с)                                           |
| `metrics.historyMaxAge`   | Тривалість зберігання персистентної історії (типово `7d`); Titan валідує тривалість |
| `metrics.retention`       | Застаріле числове налаштування; не керує персистентним сховищем                     |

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

`maxSize` та `maxFiles` обмежують ротовані **файли** на диску.
`databaseRetentionDays` обмежує **таблицю** — інше сховище з іншим
режимом відмови, і до появи цього параметра таблиця не мала жодних обмежень:
на хості розробки таблиця `logs` сягнула 13 ГБ. Два тижні — це достатньо довгий строк,
щоб розслідувати інцидент із вихідних, і достатньо короткий, щоб таблиця перестала
займати найбільше місця на диску.

Політика зберігання видаляє рядки, але не зменшує розмір файлу. Postgres утримує
звільнені сторінки всередині таблиці та використовує їх повторно, тому таблиця,
яка вже встигла вирости, залишається великою на диску — `doctor` повідомляє про це
окремо як `db.bloated` і підказує вивільнити місце за допомогою `VACUUM FULL` або
`pg_repack`. Якщо таблиця `logs` значно більша за кількість актуальних рядків у ній,
це означає, що політика зберігання працює, а простір просто не повертається ОС.

Демон **вимикає** політику зберігання, коли цей ключ відсутній в отриманій ним
конфігурації — неправильне типове значення всередині колектора видаляло б історію,
про видалення якої ніхто не просив. Конфігурації, завантажені звичайним способом,
містять наведене вище типове значення; зібрані вручну — ні.

Перевизначення на рівні окремого застосунку задаються в `IAppDefinition.observability.logging`
(див. `defineSystem` нижче).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

За наявності налаштувань Omnitron розгортає контейнер шлюзу OpenResty/Lua
для кожного стека — зворотний проксі, режим обслуговування (керується
через Redis), обмеження частоти запитів, майбутня PoW-капча.

## `defineSystem(definition)` — `bootstrap.ts` для кожного застосунку {#definesystemdefinition--per-app-bootstrapts}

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

| Поле             | Тип                                                                                                    | Обов'язкове |
| ---------------- | ------------------------------------------------------------------------------------------------------ | :---------: |
| `name`           | `string`                                                                                               |      ✓      |
| `version`        | `string`                                                                                               |      ✓      |
| `processes`      | `IProcessEntry[]` — має містити ≥ 1                                                                    |      ✓      |
| `requires`       | `IAppRequirements` *(застаріле; використовуйте `omnitronConfig.infrastructure` у `config/default.json`)* |             |
| `auth`           | Конфігурація менеджера автентифікації / JWT на рівні застосунку                                        |             |
| `config`         | `{ sources?, envPrefix? }`                                                                             |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                           |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck` |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативна інфраструктура (database, redis, s3, власні сервіси)                |             |
| `env`            | `Record<string, string>`                                                                               |             |
| `cwd`            | `string`                                                                                               |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                     |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Кожен запис стає рівно одним дочірнім процесом fork (або пулом із N процесів, коли
`instances > 1`).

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

- `expose: true` — Omnitron автоматично виявляє метадані `@Service`
  з цього процесу та реєструє проксі у приватному контексті Netron
  застосунку. Пули використовують диспетчеризацію з балансуванням навантаження;
  синглтони слідують за своїм поточним дочірнім процесом.
- `access: [...]` — список імен сервісів Netron, які потрібні цьому процесу.
  Етап початкового завантаження впроваджує проксі в DI під токеном
  `createToken('topology:{ServiceName}')`.

Імена сервісів розв'язуються в межах одного запуску застосунку. Ідентичні імена в іншому
проєкті чи стеку є незалежними; дублювання провайдерів усередині одного застосунку
призводить до збою запуску. Див. [ізоляція сервісів застосунку](./topology.md#application-service-isolation).

`access` оголошує впроваджені проксі сусідніх процесів. Процеси в межах одного застосунку
спільно використовують його приватний простір імен сервісів. Це не створює ізоляції на рівні ОС
або авторизації для окремих методів між такими сусідніми процесами.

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

Задайте `transports.http.port` або `.websocket.port`, щоб відкрити Netron
за цими протоколами саме з цього процесу.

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

Стратегія `auto` використовує автоскейлер `titan-pm` — оркестратор
додає або видаляє воркери відповідно до цільових показників. `fixed` підтримує
оголошену кількість `instances` незалежно від навантаження.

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

`auth: false` явно вимикає автентифікацію; якщо поле пропущене,
успадковується конфігурація автентифікації застосунку.

### `OmnitronAppConfig` — декларативна інфраструктура (`config/default.json` застосунку) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Міститься у `config/default.json` під ключем `omnitron` (не в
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

| Поле              | Тип                                                           |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`     |
| `redis`           | `boolean \| { prefix?, dedicated? }`                          |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, quotes? }`                     |
| `infrastructure`  | `Record<string, IServiceRequirement>` — власні контейнери     |

`services` вмикає спільні можливості, які демон підключає для вас автоматично,
а не інфраструктуру, яку він розгортає:

| Прапор | Що він підключає |
| ------ | ---------------- |
| `discovery` | Реєструє застосунок у системі виявлення сервісів |
| `notifications` | Підключає застосунок до бази даних Redis для сповіщень |
| `quotes` | Впроваджує `quotesRedis` — хост, порт, пароль та **власний індекс бази даних Redis застосунку quotes** — щоб цей застосунок міг зчитувати дані про ціни безпосередньо з джерела, замість того щоб запитувати їх у quotes через RPC |

Про `quotes` варто знати окремо: він за задумом працює між застосунками,
індекс бази даних виділяється демоном, а не задається вами вручну, і жоден
інший механізм не надає застосунку підключення до Redis іншого застосунку.

Omnitron зчитує ці параметри, розгортає відсутню інфраструктуру та
передає визначені змінні середовища (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) у застосунок під час запуску. Застосунок ніколи не зашиває
адреси інфраструктури в коді.

→ Повний довідник: [Інфраструктура](./infrastructure.md).

### Хуки життєвого циклу {#lifecycle-hooks}

Поля `hooks` на рівні застосунку та на рівні процесу мають однакову структуру:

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

Хуки рівня процесу перевизначають хуки рівня застосунку. Використовуйте `beforeStart`
для перевірок коректності схеми, `afterStart` для попереднього прогріву кешу, а
`onHealthCheck` для передачі власних перевірок до проби стану здоров'я. Повертайте
іменовані `checks` із практичними значеннями `message`: довільні поля, такі як
`details`, не входять до контракту стану здоров'я процесу. Демон зберігає назви перевірок
і повідомлення як для CLI, так і для Console. Див. [готовність домену](./diagnostics.md#domain-readiness).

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

Власні маршрути працюють поруч із сервісами, відкритими через Netron,
на тому самому HTTP-транспорті.

## Конфігурація демона — `IDaemonConfig` (не конфігурація проєкту) {#daemon-config--idaemonconfig-not-project-config}

Власна конфігурація демона — шляхи, порти, роль, кластер, секрети, моніторинг стану — **не** міститься в `omnitron.config.ts`. Стандартні значення вбудовано в код (див. [Демон / стандартні налаштування конфігурації](./daemon.md#daemon-configuration)). Зберігайте підтримувану політику екземпляра у `~/.omnitron/config.json` (або у вибраному каталозі `OMNITRON_HOME`). Прапорці CLI та змінні середовища перевизначають лише ті параметри, які вони явно відкривають. Це налаштування запуску, а не зміни під час виконання.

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

### Політика резервного копіювання баз даних {#database-backup-policy}

Об’єднайте це поле з наявним файлом `config.json` демона, зберігши решту його налаштувань і приватні права доступу до файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значення задається як додатне ціле число в мілісекундах, щонайбільше `86400000` (24 години). Якщо поле пропущено, використовується значення 30 хвилин. Цей самий ліміт часу охоплює кожне локальне або Docker-дампування та відновлення PostgreSQL, включно з потоковою передачею, стисненням і надійною публікацією файлу. Некоректні значення блокують запуск ще до того, як стануть доступними RPC резервного копіювання та розклади. Передача об’єктів S3 та архіви Tor не використовують це налаштування.

Завантажуйте змінену політику через плановий перезапуск або перевірену [заміну бекенду](./backend-handoff.md). Зчитайте фактичне значення `databaseTimeoutMs` та інформацію про останній плановий прохід за допомогою команди `omnitron backup schedules --json`. Дедлайн враховує час, витрачений на запис зростаючого архіву. Після вичерпання часу діагностика повідомляє етап і кількість оброблених байтів архіву. Для дампа у форматі gzip це число відповідає стисненим байтам. PostgreSQL повідомляє прогрес передачі нестиснених даних окремо. Збільшуючи часовий бюджет, переконайтеся, що у сховищі достатньо місця для всього архіву. SQL, застосований до завершення часу очікування відновлення, може залишитися в базі даних. Див. [резервне копіювання та відновлення](./cli.md#backups).

#### Виключення локальних баз даних із планових дампів {#scheduled-database-exclusions}

У вихідному коді версії 0.4.13 до файлу `config.json` демона додано параметр `backups.scheduledDatabaseExclusions`. Передайте йому список точних цілей у форматі `project/stack/database`. Запис із назвою `project/stack` охоплює кожну базу даних PostgreSQL у цьому стеку на поточному хості. Наприклад, розробник може виключити відтворюваний кеш і тимчасове тестове середовище, поки чинний погодинний розклад продовжує захищати інші бази даних.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Якщо список пропущено або він порожній, включається кожна придатна база даних. Демон застосовує цю політику під час запуску до планових проходів типів `all`, `full` та проходів для окремої бази даних. Резервне копіювання панелі керування, стану демона та інших ресурсів зберігає свій звичайний обсяг. Після перевіреного перезапуску або заміни бекенду команда `omnitron backup schedules --json` показує завантажені виключення, доступні бази даних, які вони охоплюють, а також виключення, зафіксовані кожним проходом. Ручне резервне копіювання та відновлення й надалі використовують зафіксоване походження бази даних. Планова ротація зберігає архіви, що належать до виключеної бази даних. Вона також зберігає старіші архіви, якщо їхнє зафіксоване походження може збігатися з виключенням. Для інших баз даних зберігається їхня звичайна ротація.

## DTO часу виконання (повертаються через RPC) {#runtime-dtos-returned-by-rpc}

Ці структури з’являються у JSON-виводі `omnitron status` та в даних вебзастосунку.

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

Визначені у `src/config/types.ts` — точні структури полів дивіться там. CLI та вебзастосунок використовують їх безпосередньо через типізований `DaemonClient`.

## Валідація {#validation}

`defineSystem()` виконує валідацію синхронно під час завантаження модуля:

| Перевірка | Викидає |
| --------------------------------------------- | ----------------------------------------------- |
| Відсутній `name` або значення не є рядком | `DefineSystemError` |
| Порожній масив `processes` | `DefineSystemError('At least one process must be defined')` |
| Процес без `name` | `DefineSystemError('Every process must have a name')` |
| Процес без `module` | `DefineSystemError('Process X must have a module path')` |
| Дубльоване ім’я процесу | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не є цілим числом у діапазоні 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не є цілим числом у діапазоні 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |

Некоректні конфігурації завершуються помилкою на етапі `import('bootstrap.js')` — демон виводить помилку й позначає застосунок як `errored`.

## Поведінка завантажувача {#loader-behaviour}

`loader.ts` автоматично виявляє `omnitron.config.ts` від поточного робочого каталогу (CWD) вгору за деревом каталогів під час запуску CLI. Порядок пошуку:

1. Явний прапорець `--config <path>` у команді `omnitron up`.
2. `omnitron.config.ts` у CWD.
3. `omnitron.config.ts` під час обходу батьківських каталогів аж до кореня файлової системи.

Поле `cwd` в `IEcosystemAppEntry` автоматично встановлюється на каталог конфігурації, яка оголосила застосунок — відносні шляхи всередині запису застосунку розв’язуються відносно кореня проєкту, а не робочого каталогу демона. Ручне перевизначення потрібне рідко.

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

- **Зберігання секретів у `omnitron.config.ts`.** Цей файл потрапляє до репозиторію. Використовуйте `omnitron secret set` і зчитуйте значення через `process.env` усередині застосунку.
- **Змішування `bootstrap` і `script` в одному застосунку.** Оберіть одне: `bootstrap` для нового коду, `script` лише для застарілих класичних застосунків.
- **Жорстке задання номерів портів між стеками.** Використовуйте `portOffsets`, щоб середовища dev / staging могли співіснувати на одному хості.
- **`instances > 1` без `topology.expose`.** Воркери пулу невидимі для сусідніх сервісів без `expose`. Або додайте цей параметр, або приберіть пул.
- **`critical: true` скрізь.** Тоді будь-який збій зупинить увесь демон. Залиште `critical` для того єдиного застосунку, відсутність якого справді робить розгортання недієздатним.
- **Ручне редагування `config/default.json` для додавання інфраструктури** замість використання `OmnitronAppConfig`. Схема проходить валідацію — декларативний підхід є правильним.

## Політика інтерактивного SSH {#interactive-ssh-policy}

`daemon.terminal` приймає `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` та `disconnectTimeoutMs`. Див. [таблицю та приклад політики SSH](./terminal.md#session-lifetime-and-limits). Це політика запуску, яку примусово застосовує демон незалежно від налаштувань браузера.

## Експорти файлового робочого простору {#file-workspace-exports}

Параметр `files` у `~/.omnitron/config.json` налаштовує доступ адміністратора до файлів для кожного вузла; це не налаштування екосистеми проєкту. Якщо параметр пропущено, відкривається файлова система `/` у межах прав ОС демона. Встановіть `enabled: false` або `roots: []`, щоб вимкнути експорти. Явний масив `roots` замінює стандартне значення на записи `{ id, label, path, readOnly? }`. Приклади конфігурації та обмеження див. у розділі [Файловий робочий простір](./files.md#configure-access-per-node).

## Див. також {#see-also}

- [Архітектура](./architecture.md) — чим керують ці конфігурації
- [Демон](./daemon.md) — власна конфігурація та життєвий цикл
- [Оркестратор](./orchestrator.md) — чим стає `defineSystem` під час запуску
- [Інфраструктура](./infrastructure.md) — детальний розбір `OmnitronAppConfig`
- [CLI](./cli.md) — команди, які зчитують цю конфігурацію
