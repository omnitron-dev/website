---
sidebar_position: 7
id: "uk/omnitron/configuration"
slug: "/uk/docs/omnitron/configuration"
title: "Конфігурація"
description: "Усі поля omnitron.config.ts, defineEcosystem() та defineSystem()."
locale: "uk"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# Конфігурація {#configuration}

Один репозиторій — це один [проєкт із багатьма стеками](./projects.md). Використовуйте кореневу конфігурацію для спільних визначень застосунків; додаткові конфігурації можуть додавати іменовані стеки без створення додаткових проєктів.

Робота Omnitron керується двома файлами:

| Файл | Призначення | Імпорти |
| ---- | ----------- | ------- |
| `omnitron.config.ts` (корінь репозиторію) | **Екосистема** — які застосунки існують, стеки, інфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для кожного застосунку) | **Система** — які процеси запускає застосунок | `defineSystem({ ... })` |

Конфігурація екосистеми експортує дані або фабрику як `default`; файл початкового завантаження експортує визначення своєї системи. Завантажувач екосистеми перевіряє вибраний каталог проєкту на наявність `omnitron.config.ts`, потім `.js`, а потім `.mjs`. Конкретний файл можна вибрати за допомогою `loadEcosystemConfigFile`. Демон зчитує файл початкового завантаження кожного застосунку під час запуску.

Перевірено відповідно до `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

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

Супервізор, моніторинг і журналювання використовують усталені значення, якщо відповідні секції конфігурації не вказано.

### Фабрики та свіже зчитування конфігурації {#factories-and-fresh-configuration-reads}

Асинхронна фабрика може відокремлювати вхідні дані збирання від секретів середовища виконання:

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

`runtime` — це усталена фаза. Звичайний складальник релізів передає `release`; йому не потрібно зчитувати токен із прикладу. Вибраний застосунок у прикладі все одно має оголошувати bootstrap, скрипт або точне посилання на реліз. Вхідні дані збирання та імпортовані реєстрації беруть участь у [допуску джерел](./releases.md).

Кожне зчитування обчислює фактичний файл і весь його нативний граф імпортів у новому короткоживучому процесі. Зміна транзитивного імпорту набуває чинності під час наступного перезавантаження; від попереднього вибору не зберігається жодного кешу ESM чи CommonJS. TypeScript, `import.meta.url`, `createRequire`, робочий каталог виклику та поточне середовище зберігають свої звичайні значення. Відносні шляхи застосунків згодом прив'язуються до каталогу конфігурації; явно вказаний абсолютний `cwd` зберігається.

Фабрика повертає звичайні декларативні об'єкти, масиви та скінченні примітивні значення. Необов'язкові значення `undefined` зберігаються. Функції всередині результату, аксесори, екземпляри класів, цикли, символи та значення bigint відхиляються, а не тихо видаляються чи приводяться до іншого типу. Виконувані хуки життєвого циклу розміщуйте в `defineSystem`, а не в результаті екосистеми. Фабрика не повинна запускати сервіси або покладатися на зміну `process.env` контролера: її процес завершується після зчитування. Конфігурація залишається довіреним виконуваним кодом із доступом до файлової системи та мережі; ця ізоляція контролює актуальність і час життя, а не дозволи.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` усталено становить 60 секунд і приймає додатне значення до десяти хвилин. Зчитування визначень та екосистем використовують однаковий життєвий цикл дочірнього процесу: викликач очікує на результат і завершення процесу, дедлайн примусово завершує зчитувач, а від'єднання батьківського процесу припиняє асинхронне зчитування, що очікує виконання. Вивід є приватним і обмежений 1 МіБ; повернуті дані обмежені 16 МіБ. Збої зберігають обмежену причину та першопричину з прихованими обліковими даними. Вивід імпорту не забруднює JSON у CLI.

### Поля верхнього рівня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                        | Обов'язкове | Усталено                             |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓      | one_for_one / 5 / 60 000 мс / expo   |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓      | 15 с / 5 с                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓      | info / 50 МБ / 10 / true / 14 днів   |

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
  readiness?:     AppReadinessConfig;
}
```

| Поле            | Призначення                                                               |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Унікальний ідентифікатор застосунку — використовується кожною командою CLI |
| `bootstrap`     | Шлях до вихідного або скомпільованого файлу початкового завантаження, відносний до `cwd` або абсолютний |
| `script`        | Шлях до класичного `main.ts` (застарілі однопроцесні застосунки)          |
| `enabled`       | `false` пропускає застосунок під час `startAll`                           |
| `critical`      | Аварійне завершення понад `maxRestarts` зупиняє **демон**                 |
| `dependsOn`     | Очікувати, доки ці застосунки не повідомлять про справний стан, перед запуском цього |
| `env`           | Змінні середовища рівня застосунку, об'єднані поверх змінних середовища процесу |
| `cwd`           | Базовий шлях для відносних шляхів; автоматично прив'язується до каталогу конфігурації |
| `restartPolicy` | Перевизначення `supervision` екосистеми на рівні застосунку (включно з `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) для імпорту перевіреного артефакту релізу виробника |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Скомпільована точка входу, точка входу лише для перевірки запитів та встановлений корінь межі виконання для застосунків на основі релізів |
| `startupTimeout`| Максимальний час у мс для підтвердження готовності, перш ніж запуск вважатиметься невдалим (усталено: `60_000` мс для дочірніх процесів bootstrap, `30_000` мс для класичних застосунків зі `script`) |
| `watch`         | Відстеження файлів у режимі розробки: рядок = каталог; повна конфігурація; або `false` |

Запис екосистеми описує один застосунок. Кількість реплік оголошуйте на окремих записах процесів `defineSystem` за допомогою `processes[].instances`; класичний запис `script` запускає один процес. Загального перевизначення `instances` на рівні застосунку немає. Неодиничний множник у наявній конфігурації відхиляється до змін життєвого циклу, замість того щоб тихо запускати менше процесів, ніж запитано. Зміна розміру пулу під час виконання використовує `omnitron scale <app> <count> --process <pool>` і не перезаписує оголошену топологію.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` містить від 1 до 16 перевірок з унікальними назвами. `intervalMs` (1–300 секунд, усталено 5 секунд) обмежує повторне використання результатів; `timeoutMs` (100 мс–10 секунд, усталено 3 секунди) обмежує кожну HTTP-перевірку. HTTP-проби оголошують `url`, необов'язковий статус успіху `expectedStatus` та необов'язковий об'єкт `expect` із 1–16 точними скалярними полями JSON. Одна проба пульсу (heartbeat) на класичний застосунок оголошує `file` відносно `cwd` та `maxAgeMs` (1 секунда–24 години). Об'єднуйте кілька доменних перевірок у цьому звіті. Застосунки з bootstrap повідомляють про виконану роботу через `hooks.onHealthCheck`. Див. [приклади перевірок готовності та пульсу](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Спостерігач файлової системи порівнює цілі сегменти шляху: `['test']` виключає каталог test; `['test/**']` не є glob-шаблоном і не збігається з жодним сегментом. Усталені виключення охоплюють `node_modules`, `dist`, `.git` та каталоги тестів. Зміни вихідного коду bootstrap використовують граф імпортів компілятора, включно з бібліотеками робочого простору. Див. [рецепт для розробки](./recipes.md) щодо обох режимів спостерігача.

Відстеження (`watch`) — це політика застосунку в межах спільного власника виконання. Встановлені релізи виключені як зі спостерігачів, так і з компіляції вихідного коду, навіть коли інші застосунки використовують режим розробки. Їхній `releaseRoot` позначає встановлену межу виконання; квитанції запуску та перевірки цілісності все одно автентифікують його файли. Не додавайте `releaseRoot` до запису з вихідним кодом, щоб обійти допуск релізів.

`watch: false` пригнічує автоматичне перезбирання та перезапуск для запису з вихідним кодом; явний перезапуск усе одно компілює поточні вихідні файли TypeScript. Вимкнення відстеження очікує завершення роботи спостерігача та скасовує автоматичні перезапуски в черзі. Його ввімкнення узгоджує зміни, внесені під час вимкнення, без потреби в новому редагуванні.

Якщо застосунок явно перевизначено, поки перезапуск уже зупиняє його, попередній запит на перезапуск скасовується, включно з ідентичним перевизначенням. Застосунок залишається зупиненим із його поточним визначенням; перевірте його та запустіть явно. Саме лише вимкнення глобального відстеження дозволяє вже допущеному перезапуску завершитися, якщо визначення застосунку не змінилося.

Зупинка та відновлення встановленого стека зберігає його перевірений реліз незалежно від цієї політики відстеження. Ці гарантії вимагають оновленого власника виконання; оновлення лише контролера не може змінити спостерігач, уже завантажений у старішому власнику.

### `IStackConfig` {#istackconfig}

Стек окреслює середовище в межах проєкту. Початковий запуск та автоматичне відновлення допускають увімкнені стеки незалежно: локальна доступність Docker не блокує віддалене підключення або стеки, що використовують зовнішню інфраструктуру. Збої розгортання інфраструктури (provisioning) залишаються прив'язаними до відповідного стека, який повторює спроби з власною експоненційною затримкою від однієї до п'ятнадцяти хвилин. Працюючі та деградовані стеки залишаються під наглядом застосунків; відновлення не перезапускає їх цілком.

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

| Поле              | Вплив                                                                               |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — один хост; `remote` — один віддалений хост; `cluster` — багатовузловий    |
| `infrastructureOwnership` | `stack` (усталено) володіє розгортанням/міграціями; `controller` — згенероване виділення вузла без володіння; `external` використовує явно налаштовані наявні сервіси |
| `managedOrigin`   | Обов'язкова прив'язка вихідного проєкту/стека для виділень `controller`; ніколи не виводиться з базової назви проєкту |
| `watch`           | Усталено `true` для керованих застосунків із вихідного коду; за потреби вимикайте явно |
| `nodes`           | Для `remote`/`cluster`: список учасників `IStackNode`                               |
| `infrastructure`  | Перевизначення `infrastructure` екосистеми на рівні стека                           |
| `settings`        | Префікс контейнерів, зміщення портів, змінні середовища, рівень журналювання        |
| `apps`            | `'all'` або явний список — які застосунки екосистеми запускаються в цьому стеку    |
| `portRange`       | Автоматичне виділення портів для сервісів стека в межах цього діапазону             |
| `serviceOverrides`| Посервісне перевизначення оголошеної інфраструктури (наприклад, вказівка на зовнішній хост тощо) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Локальні для отримувача вказівники на встановлення перевіреного релізу (ніколи не передаються через handoff RPC) |

Режими без володіння застосовуються лише до локальних виділень застосунків. Вони зберігають явні налаштування підключення застосунку, відхиляють оголошення інфраструктури рівня стека та `serviceOverrides`, і ігнорують усталені налаштування інфраструктури екосистеми, які можуть належати іншим стекам. Виявлення вимог не уповноважує вузол створювати сервіси-замінники або запускати їхні міграції. Див. [володіння інфраструктурою](./infrastructure.md#infrastructure-ownership).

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

Кожен віддалений вузол запускає власний демон omnitron (зазвичай як
**slave**). Головний демон координує реплікацію стану через сервіс
`OmnitronSync`.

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

Зміщення портів дають вам змогу запускати стеки `dev` і `staging`
одночасно на одному хості:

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
| `one_for_one`   | Перезапустити лише аварійно завершений застосунок; інші продовжують роботу |
| `one_for_all`   | Перезапустити всі застосунки, якщо один зазнає збою (атомарний перезапуск стека) |
| `rest_for_one`  | Перезапустити аварійно завершений застосунок + кожен застосунок, запущений після нього (каскадне відновлення) |

Типові значення: `one_for_one` / `5` перезапусків / вікно `60 000` мс /
експоненційна затримка `{ initial: 1 000, max: 30 000, factor: 2 }`.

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
| `healthCheck.interval`    | Як часто запускаються перевірки (типово 15 с)   |
| `healthCheck.timeout`     | Таймаут на одну перевірку (типово 5 с)          |
| `metrics.interval`        | Інтервал збору семплів (типово 5 с)             |
| `metrics.historyMaxAge`   | Тривалість збереження постійної історії (`7d` типово); Titan перевіряє коректність тривалості |
| `metrics.retention`       | Застаріле числове налаштування; не керує постійним сховищем |
| `alertSink`               | Необов'язкова ціль доставляння Netron `{ app, service, method, host? }` для сповіщень демона |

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
`databaseRetentionDays` обмежує **таблицю** — це інше сховище з іншим
режимом відмови, і до його появи таблиця взагалі не мала обмежень: на хості
розробки таблиця `logs` досягла 13 ГБ. Двох тижнів достатньо, щоб
розслідувати інцидент, що стався на вихідних, і водночас достатньо мало,
щоб таблиця перестала бути найбільшим об'єктом на диску.

Політика зберігання видаляє рядки, але не зменшує розмір файлу. Postgres
зберігає звільнені сторінки всередині таблиці та використовує їх повторно,
тому таблиця, яка колись була великою, залишається великою на диску —
`doctor` повідомляє про це окремо як `db.bloated` і підказує звільнити місце
за допомогою `VACUUM FULL` або `pg_repack`. Якщо таблиця `logs` набагато
більша за кількість її активних рядків, це означає, що очищення працює, а
місце просто не повертається системі.

Демон **вимикає** очищення за терміном зберігання, коли цей ключ відсутній
в отриманій конфігурації — неправильне типове значення, обране всередині
колектора, видаляло б історію, яку ніхто не просив видаляти. Конфігурації,
завантажені звичайним способом, містять зазначене вище типове значення;
зібрані вручну — ні.

Перевизначення на рівні окремого застосунку містяться в
`IAppDefinition.observability.logging` (див. `defineSystem` нижче).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Коли цей параметр налаштовано, Omnitron розгортає контейнер шлюзу
OpenResty/Lua для кожного стека — зворотний проксі, режим обслуговування
(керований через Redis), обмеження частоти запитів та майбутня PoW-капча.

## `defineSystem(definition)` — `bootstrap.ts` на рівні застосунку {#definesystemdefinition--per-app-bootstrapts}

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

| Поле             | Тип                                                                                                                                 | Обов'язкове |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                                            |      ✓      |
| `version`        | `string`                                                                                                                            |      ✓      |
| `processes`      | `IProcessEntry[]` — має містити ≥ 1 елемента                                                                                        |      ✓      |
| `requires`       | `IAppRequirements` *(застаріле; використовуйте `omnitronConfig.infrastructure` у `config/default.json`)*                            |             |
| `auth`           | Менеджер автентифікації на рівні застосунку / конфігурація JWT                                                                      |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативна інфраструктура (база даних, redis, s3, користувацькі сервіси)                                    |             |
| `env`            | `Record<string, string>`                                                                                                            |             |
| `cwd`            | `string`                                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Кожен запис стає рівно одним дочірнім процесом (або пулом із N дочірніх
процесів, якщо `instances > 1`).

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

- `expose: true` — Omnitron автоматично виявляє метадані `@Service` із
  цього процесу та реєструє проксі у приватному контексті Netron цього
  застосунку. Пули використовують диспетчеризацію з балансуванням
  навантаження; синглтони прив'язуються до свого поточного дочірнього
  процесу.
- `access: [...]` — список імен сервісів Netron, потрібних цьому процесу.
  Bootstrap впроваджує проксі в DI під токеном
  `createToken('topology:{ServiceName}')`.

Імена сервісів розв'язуються в межах одного запуску застосунку. Ідентичні
імена в іншому проєкті або стеку є незалежними; дублювання провайдерів
усередині одного застосунку призводить до помилки запуску. Див.
[ізоляцію сервісів застосунку](./topology.md#application-service-isolation).

`access` оголошує впроваджені проксі сусідніх процесів. Процеси в одному
застосунку спільно використовують його приватний простір імен сервісів.
Це не створює ізоляції на рівні ОС чи авторизації для окремих методів між
такими сусідніми процесами.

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

Стратегія `auto` використовує автоскейлер `titan-pm` — оркестратор додає
або видаляє воркери залежно від цільових показників. Стратегія `fixed`
підтримує оголошену кількість `instances` незалежно від навантаження.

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

`auth: false` явно вимикає автентифікацію; якщо параметр опущено,
успадковується автентифікація застосунку.

### `OmnitronAppConfig` — декларативна інфраструктура (`config/default.json` на рівні застосунку) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Розміщується у `config/default.json` під ключем `omnitron` (а не в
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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` не зчитується; кожен застосунок отримує власну базу даних у спільному контейнері PostgreSQL стека) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` не зчитується; кожен застосунок спільно використовує контейнер Redis стека з призначеним індексом БД) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — користувацькі контейнери |

`services` вмикає спільні можливості, які демон підключає для вас
автоматично, а не інфраструктуру, яку він розгортає:

| Прапорець | Що підключає |
| --------- | ------------ |
| `discovery` | Реєструє застосунок у сервісі виявлення |
| `notifications` | Підключає застосунок до бази даних Redis для сповіщень |
| `pricing` | Впроваджує `pricingRedis` — хост, порт, пароль та **власний індекс бази даних Redis застосунку ціноутворення**, щоб цей застосунок міг зчитувати дані про ціни безпосередньо з джерела замість запитів через RPC |

Про `pricing` варто знати окремо: він за задумом є міжзастосунковим,
індекс бази даних виділяє демон, а не ви вручну, і ніщо інше не надає
застосунку підключення до Redis іншого застосунку.

Omnitron зчитує ці параметри, розгортає відсутню інфраструктуру та передає
обчислені змінні середовища (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) у
застосунок під час запуску. Застосунок ніколи не жорстко кодує адреси
інфраструктури.

→ Повний довідник: [Інфраструктура](./infrastructure.md).

### Хуки життєвого циклу {#lifecycle-hooks}

`hooks` на рівні застосунку та процесу мають однакову структуру:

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

Хуки рівня процесу перевизначають хуки рівня застосунку. Використовуйте
`beforeStart` для перевірки коректності схем, `afterStart` для
попереднього прогріву кешу, а `onHealthCheck` — для передавання
користувацьких перевірок у пробу стану здоров'я. Повертайте іменовані
`checks` зі змістовними значеннями `message`: довільні поля на кшталт
`details` не входять до контракту перевірки стану процесу. Демон зберігає
імена перевірок і повідомлення як для CLI, так і для Console. Див.
[готовність домену](./diagnostics.md#domain-readiness).

### Користувацькі маршрути {#custom-routes}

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

Користувацькі маршрути працюють поруч із сервісами, відкритими через
Netron, на тому самому HTTP-транспорті.

## Конфігурація демона — `IDaemonConfig` (не конфігурація проєкту) {#daemon-config--idaemonconfig-not-project-config}

Власна конфігурація демона — шляхи, порти, роль, кластер, секрети, монітор стану — **не** міститься в `omnitron.config.ts`. Значення за замовчуванням закладено в коді (див. [Демон / конфігурація за замовчуванням](./daemon.md#daemon-configuration)). Зберігайте підтримувану політику екземпляра в `~/.omnitron/config.json` (або у вибраному каталозі `OMNITRON_HOME`). Прапорці CLI та змінні середовища перевизначають лише ті параметри, які вони явно відкривають. Це параметри запуску, а не зміни під час роботи.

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

Два додаткові параметри рівня екземпляра зберігаються в `SavedDaemonConfig` (`~/.omnitron/config.json`), а не в самому `IDaemonConfig`: `webapp?: boolean` (чи запускати сервер Console автоматично) та `releaseStore?: ReleaseStoreConfig` (S3-сумісне сховище артефактів `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`).

### Політика резервного копіювання баз даних {#database-backup-policy}

Додайте це поле до наявного файлу `config.json` демона, зберігши інші параметри та приватні права доступу до файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значення має бути додатним цілим числом у мілісекундах, не більше `86400000` (24 години). Якщо параметр не вказано, вибирається 30 хвилин. Той самий ліміт часу охоплює кожне створення дампа та відновлення локальної або Docker PostgreSQL, включно з потоками, стисненням і надійною публікацією файлу. Некоректні значення блокують запуск ще до того, як стануть доступними RPC резервного копіювання та розклади. Передавання об'єктів S3 та архіви Tor не використовують цей параметр.

Завантажте змінену політику через плановий перезапуск або перевірену [заміну бекенда](./backend-handoff.md). Зчитайте чинне значення `databaseTimeoutMs` та останній плановий прохід за допомогою `omnitron backup schedules --json`. Обмеження часу включає час, витрачений на запис архіву, що зростає. Після вичерпання часу діагностика повідомляє фазу та кількість оброблених байтів архіву. Для дампа gzip це кількість стиснених байтів. PostgreSQL повідомляє прогрес передавання нестиснених даних окремо. Під час збільшення ліміту переконайтеся, що у сховищі вистачить місця для всього архіву. SQL-команди, застосовані до завершення часу очікування відновлення, можуть залишатися в базі даних. Див. [резервне копіювання та відновлення](./cli.md#backups).

#### Виключення локальних баз даних із планових дампів {#scheduled-database-exclusions}

Починаючи з версії 0.4.13, до `config.json` демона додано `backups.scheduledDatabaseExclusions`. Установіть для нього список точних цілей у форматі `project/stack/database`. Запис із назвою `project/stack` охоплює кожну базу даних PostgreSQL у цьому стеку на поточному хості. Наприклад, розробник може виключити відтворюваний кеш і тимчасове тестове середовище, поки наявний щогодинний розклад продовжує захищати інші бази даних.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Відсутній або порожній список включає кожну придатну базу даних. Демон застосовує цю політику під час запуску до планових проходів `all`, `full` та окремих баз даних. Резервні копії панелі керування, стану демона та інших ресурсів зберігають свою звичайну область дії. Після перевіреного перезапуску або заміни бекенда команда `omnitron backup schedules --json` показує завантажені виключення, доступні бази даних, які вони охоплюють, а також виключення, зафіксовані кожним проходом. Ручне резервне копіювання та відновлення й надалі використовують зафіксоване походження бази даних. Планова ротація зберігає архіви, що належать виключеній базі даних. Вона також зберігає старіші архіви, якщо їхнє зафіксоване походження може відповідати виключенню. Інші бази даних зберігають звичайну ротацію.

## DTO часу виконання (повертаються через RPC) {#runtime-dtos-returned-by-rpc}

Ці структури з'являються у JSON-виводі `omnitron status` та в даних вебзастосунку.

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

Визначені у `src/config/types.ts` — зверніться туди, щоб переглянути точні структури полів. CLI та вебзастосунок використовують їх безпосередньо через типізований `DaemonClient`.

## Валідація {#validation}

`defineSystem()` виконує синхронну валідацію під час завантаження модуля:

| Перевірка | Викидає виняток |
| --------------------------------------------- | ----------------------------------------------- |
| `name` відсутнє або не є рядком | `DefineSystemError` |
| Порожній масив `processes` | `DefineSystemError('At least one process must be defined')` |
| Процес без `name` | `DefineSystemError('Every process must have a name')` |
| Процес без `module` | `DefineSystemError('Process X must have a module path')` |
| Дубльована назва процесу | `DefineSystemError('Duplicate process name X')` |
| Порт HTTP не є цілим числом у діапазоні 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Порт WebSocket не є цілим числом у діапазоні 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `rateLimit` на процесі без порту HTTP/WS або з несеріалізовною політикою | `DefineSystemError` (`validateRateLimits`) |

Некоректні конфігурації завершуються помилкою на етапі `import('bootstrap.js')` — демон виводить помилку та позначає застосунок як `errored`.

## Поведінка завантажувача {#loader-behaviour}

`loadEcosystemConfig(cwd)` у `loader.ts` перевіряє наявність `omnitron.config.ts`, `omnitron.config.js` та `omnitron.config.mjs` **безпосередньо всередині `cwd`** — він не підіймається батьківськими каталогами. Під час запуску `omnitron up` пошук перевіряє:

1. Явний прапорець `--config <path>`.
2. Явний прапорець `--project <name>` у реєстрі проєктів.
3. Зареєстрований проєкт, що відповідає `cwd` (`omnitron.config.ts` безпосередньо в `cwd`).
4. Перший зареєстрований проєкт, а потім `loadEcosystemConfig(cwd)`.

Визначені користувачем стеки, збережені в `omnitron.stacks.json` у каталозі проєкту, об'єднуються під оголошеннями з `omnitron.config.ts` (`config.stacks` має пріоритет у разі збігу імен). `@omnitron-dev/omnitron/config` також експортує `createOmnitronConfigSchema(z)` (валідатор Zod для блока `omnitron` у `config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` і `DAEMON_SERVICE_ID`.

Полю `cwd` у `IEcosystemAppEntry` автоматично присвоюється каталог конфігурації, що оголосила застосунок — відносні шляхи всередині запису застосунку розв'язуються відносно кореня проєкту, а не робочого каталогу демона. Ручне перевизначення потрібне рідко.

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
  - `nginx/` — конфігурації шлюзу (на них посилається ecosystem.gateway)
- `package.json`
:::

## Антипатерни {#anti-patterns}

- **Зберігання секретів у `omnitron.config.ts`.** Цей файл потрапляє до репозиторію. Використовуйте `omnitron secret set` і зчитуйте значення через `process.env` усередині застосунку.
- **Змішування `bootstrap` і `script` в одному застосунку.** Оберіть щось одне: `bootstrap` для нового коду, `script` лише для застарілих класичних застосунків.
- **Жорстке задання номерів портів у різних стеках.** Використовуйте `portOffsets`, щоб середовища dev / staging могли співіснувати на одному хості.
- **`instances > 1` без `topology.expose`.** Воркери пулу невидимі для сусідніх компонентів без `expose`. Або додайте його, або відмовтеся від пулу.
- **`critical: true` усюди.** Тоді будь-який збій зупиняє демон. Залишайте `critical` лише для того єдиного застосунку, відсутність якого справді робить розгортання непрацездатним.
- **Редагування `config/default.json` вручну для додавання інфраструктури** замість використання `OmnitronAppConfig`. Схема проходить валідацію — декларативний підхід є правильним шляхом.

## Політика інтерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` приймає `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` та `disconnectTimeoutMs` під час програмного створення або запуску демона (`DaemonStartOptions`). Він не зчитується з `omnitron.config.ts`. Див. [таблицю політик SSH і значення за замовчуванням](./terminal.md#session-lifetime-and-limits).


## Експорти файлового робочого простору {#file-workspace-exports}

Параметр `files` у `~/.omnitron/config.json` налаштовує доступ адміністратора до файлів для кожного вузла; це не параметр екосистеми проєкту. Якщо його не вказано, відкривається файлова система `/` у межах прав ОС демона. Установіть `enabled: false` або `roots: []`, щоб вимкнути експорти. Явно заданий масив `roots` замінює значення за замовчуванням записами вигляду `{ id, label, path, readOnly? }`. Див. [Файловий робочий простір](./files.md#configure-access-per-node), щоб переглянути приклади конфігурації та обмеження.

## Див. також {#see-also}

- [Архітектура](./architecture.md) — чим керують ці конфігурації
- [Демон](./daemon.md) — власна конфігурація та життєвий цикл
- [Оркестратор](./orchestrator.md) — у що перетворюється `defineSystem` під час запуску
- [Інфраструктура](./infrastructure.md) — детальний розбір `OmnitronAppConfig`
- [CLI](./cli.md) — команди, які зчитують цю конфігурацію
