---
sidebar_position: 8
id: "uk/omnitron/infrastructure"
slug: "/uk/docs/omnitron/infrastructure"
title: "Інфраструктура"
description: "Декларативне розгортання Postgres / Redis / S3 / користувацьких контейнерів."
locale: "uk"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# Інфраструктура {#infrastructure}

Omnitron розглядає інфраструктуру як **декларативні залежності ваших застосунків**. Застосунок декларує, що йому потрібно (база даних Postgres, екземпляр Redis, власний блокчейн-демон — будь-що). Стек-власник розгортає відсутні сервіси, визначає параметри підключення та передає їх під час запуску застосунку. Розподіл вузла або зовнішньо керований стек використовує явні налаштування підключення без розгортання ще однієї копії цих сервісів.

Використовуйте [робочу область топології](./topology.md) для перевірки розміщень і прив'язок. Міжвузлове відновлення, розміщення з урахуванням ресурсів та відновлення даних відповідають [архітектурі площини керування](./resilient-control-plane.md); саме лише розгортання контейнера не забезпечує цих гарантій.

Перевірено відповідно до `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — сервіс-оркестратор
- `service-resolver.ts` — вибирає відповідного провайдера для кожного стека
- `container-runtime.ts` — провайдер Docker
- `stack-infra-manager.ts` — життєвий цикл на рівні стека
- `server-registry.ts` — реєстр підключень bare-metal
- `config-normalizer.ts` — валідація схеми
- `host-ingress.service.ts` — спільний життєвий цикл host ingress
- `host-ingress-config.ts` — конфігурація хост-шлюзу
- `infrastructure-gate.ts` — бар'єр готовності (блокує запуск застосунку, доки залежності не стануть справними)
- `phantom-endpoint-janitor.ts` — очищення неактуальних розв'язань
- `presets/` — вбудовані пресети (postgres, redis, minio, openresty, tor)
- `runtime/` — контракти середовища виконання провайдера
- `types.ts` — публічні типи
:::

## Два рівні декларування {#two-layers-of-declaration}

| Рівень | Що ви декларуєте | Де |
| ----- | ---------------- | ----- |
| **Екосистема** | Які сервіси існують для всього проєкту | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Застосунок** | Що потрібно цьому конкретному застосунку | `config/default.json` → `omnitron: { ... }` |

Рівень екосистеми каже: «ми запускаємо Postgres на порту 5432 із цими базами даних»; рівень застосунку каже: «мені потрібен доступ до бази даних `main` із цими змінними середовища». Резолвер з'єднує обидва рівні разом.

## Володіння інфраструктурою {#infrastructure-ownership}

Виявлення залежностей визначає, що потрібно застосунку. Воно не надає кожному вузлу дозволу на розгортання цієї залежності чи виконання її міграцій. Поле `infrastructureOwnership` стека декларує цю відповідальність:

| Режим | Відповідальність |
| --- | --- |
| `stack` (типово) | Стек об'єднує виявлені вимоги з деклараціями інфраструктури, розгортає сервіси та відповідає за їхні міграції |
| `controller` | Згенерований локальний розподіл вузла запускає застосунки, використовуючи параметри підключення, надані контролером; його `managedOrigin` ідентифікує вихідний проєкт/стек |
| `external` | Стек запускає застосунки з явно налаштованими наявними сервісами; за розгортання та міграції відповідає зовнішній оператор |

Згенеровані розподіли містять обидва поля разом:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

Контролер залишається відповідальним за інфраструктуру вихідного стека. Перезапуск його розподілу вузла не повинен переосмислювати вимоги застосунку як нові контейнери `sample/deployed`, підставляти типові кінцеві точки бази даних/Redis чи повторно запускати міграції. Згенерований розподіл зберігає розв'язану конфігурацію застосунку та його явну прив'язку до джерела. Це регулює етапи розгортання та міграції Omnitron; хуки запуску, що належать самому застосунку, усе ще керуються власною конфігурацією застосунку й повинні дотримуватися тієї самої політики володіння.

Режими без права володіння застосовуються лише до локальних розподілів застосунків, а не до віддаленого/кластерного стека контролера. Вони відхиляють декларації інфраструктури на рівні стека та `serviceOverrides` і ігнорують типові налаштування екосистеми, що належать іншим стекам; передавайте підключення застосунку явно. Стек-власник усе ще може використовувати зовнішні перевизначення на рівні окремих сервісів, коли зовнішніми є лише деякі залежності. Діагностика володіння розрізняє ці випадки та недоступність демона Docker. Готовність зовнішніх сервісів залишається **невідомою**, доки досяжність кінцевої точки, облікові дані та схема не будуть підтверджені відповідними перевірками; пропуск розгортання не є доказом того, що база даних готова.

Оновлення володіння може звільнити застарілі внутрішньопроцесні монітори, коли стек перестає бути власником. Воно не зупиняє й не видаляє контейнери, не змінює томи та не виконує міграції. Застарілий розподіл із `managedOrigin`, але без явного режиму володіння, завершується відмовою (fail closed) до моменту міграції. Старішу неприв'язану згенеровану конфігурацію неможливо ідентифікувати за її назвою; їй потрібна перевірена прив'язка до джерела та сумісне середовище виконання. Новий генератор не виправляє ретроактивно вже запущені вузли.

Сервісна зупинка з `--keep-infrastructure` також зберігає тривку політику збереження. Перевірений запуск зі збереженням повторно перевіряє наявні нативні ресурси без розгортання або повторного запуску налаштування та міграцій. Звичайні запуски та автозапуск не можуть обійти цю політику. Дотримуйтеся [перегляду запуску зі збереженням](./cli.md#restart-with-preserved-infrastructure) під час відновлення збереженого релізу; обирайте окремо перевірену узгодженість лише тоді, коли такі зміни є навмисними.

## Готовність включає обов'язкове налаштування сервісів {#readiness-includes-required-service-setup}

Запущений контейнер, успішна нативна перевірка стану та завершене налаштування сервісу — це окремі факти. Omnitron зберігає всі три. Пресет із `postProvision` має завершитися успішно, перш ніж інфраструктура стане готовою. Створення бази даних PostgreSQL і необхідних розширень, а також створення бакета MinIO з вимкненим анонімним доступом є обов'язковим налаштуванням. Частковий успіх не дозволяє стеку звітувати про готовність; діагностика вказує на декларацію, що завершилася з помилкою.

Використовуйте `omnitron infra status --stack <project>/<stack>` або `omnitron stack status <project> <stack>`, щоб переглянути стан налаштування та причину. Console показує ті самі дані в розділах Containers та інфраструктурі стека. Стовпець стану Docker залишається результатом нативної перевірки; він може показувати `healthy` поруч із невдалим налаштуванням. `pending` означає, що налаштування ще не завершено, `ready` підтверджує завершення для спостережуваного покоління контейнера, а `failed` містить причину. Відсутнє спостереження налаштування означає **не перевірено**; старіший демон або суто нативний перелік не може довести, що налаштування пройшло успішно. Коли локальний демон недоступний, команда `infra status` без області видимості позначає суто нативні дані.

Без `--stack` інвентаризація охоплює цю машину. З `--stack example/dev` контролер розв'язує публічний проєкт і стек, а потім відбирає локальні контейнери за їхніми зареєстрованими мітками володіння. Для віддаленого або кластерного стека відповідь надходить від його вузлів. Вузол, який повідомляє про нуль сервісів, ідентифікується окремо від вузла, який не надав свою інвентаризацію. Неповне охоплення по вузлах повертає ненульовий код виходу та зберігає рядки від вузлів, що відповіли. Якщо контролер не може розв'язати запитаний стек, команда повідомляє про помилку.

Невдале налаштування повторюється з обмеженою затримкою (bounded backoff), доки це дозволяє нативний стан справності. Це не перезапускає в іншому справний контейнер. Новий ідентифікатор контейнера, час перезапуску або змінені декларації налаштування роблять попереднє підтвердження недійсним. Передача керування бекендом зберігає спостереження; нативне опитування не може стерти запис про невдале налаштування. Старіший бекенд не застосовує цю нову діагностику налаштування після відкоту.

Користувацькі хуки пресетів мають бути ідемпотентними та викидати виняток у разі збою будь-якого обов'язкового кроку. Розширення PostgreSQL мають бути присутні в обраному образі. Повторні спроби налаштування MinIO відновлюють `anonymous=none` навіть для бакета, створеного старішою конфігурацією. Помилки налаштування використовують діагностику Titan і приховують відомі облікові дані сервісів перед обрізанням тексту. Результат готовності інфраструктури не засвідчує міграції схеми застосунку, зовнішні сервіси або наскрізну справність застосунку; для цього існують окремі перевірки.

Нативна регресійна перевірка `node test/runtime/preset-readiness.mjs dist` (з `apps/omnitron` після збірки) вимагає кешованих образів пресетів PostgreSQL та MinIO. Вона створює лише приватні контейнери без мережі та опублікованих портів, з обмеженими ресурсами CPU/пам'яті та даними в оперативній пам'яті, а після завершення видаляє саме ці контейнери.

## Рівень екосистеми — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Для кожного запису підтримуються дві форми:

- **Скорочення пресета** — `{ preset: 'postgres', config?: {...} }`. Реєстр пресетів розгортає його в повний `IServiceRequirement`.
- **Повна вимога** — безпосередній об'єкт `IServiceRequirement` для користувацьких сервісів.

### Вбудовані пресети {#built-in-presets}

| Пресет | Тип | Типові порти | Примітки |
| ------ | ---- | ------------- | ----- |
| `postgres` | база даних | `5432` | Налаштовувані розширення, бази даних, версія |
| `redis` | кеш | `6379` | Налаштовувана політика maxmemory |
| `minio` | сховище | `9000` (API), `9001` (консоль) | Бакети, квота, публічний/приватний доступ |
| `openresty` | шлюз | `8080` | Монтує `configDir`, Lua з гарячим перезавантаженням |
| `tor` | демон | налаштовується | Підтримка прихованих сервісів |

Пресети версіонуються: підвищення версії omnitron може змінити типові налаштування пресетів, але кожен проєкт фіксує власну конфігурацію екосистеми.

### Застаріла форма {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Усе ще працює для зворотної сумісності, але уніфікована карта `services: { ... }` є канонічною формою надалі.

## Рівень застосунку — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

У файлі `config/default.json` кожного застосунку:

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

Резолвер об'єднує це з декларацією рівня екосистеми та формує ін'єкцію змінних середовища для кожного застосунку.

### Скорочені булеві форми {#shorthand-booleans}

| Декларація | Ефект |
| ----------- | ------ |
| `"database": true` | Автоматично створює одну базу даних для цього застосунку в спільному Postgres; передає `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Підказка діалекту (архітектура пресетів підтримує альтернативи; на сьогодні вбудованим постачається лише `postgres`) |
| `"redis": true` | Автоматично призначає індекс БД Redis у спільному контейнері Redis; передає `REDIS_URL` |
| `"s3": true` | Типовий бакет у спільному MinIO (зібраному з постачуваного MinIO Dockerfile, якщо не зафіксовано через `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Іменований бакет із квотою |

`database.dedicated` та `redis.dedicated` існують в інтерфейсі TypeScript для майбутньої сумісності, але **не зчитуються** резолвером — кожен застосунок у стеку спільно використовує один контейнер PostgreSQL (окремі бази даних) та один контейнер Redis (окремі індекси БД). Використовуйте окремий стек або явний хост `serviceOverrides.external`, коли застосунку потрібен ізольований сервер.

### Користувацька інфраструктура {#custom-infrastructure}

Для застосунків, яким потрібна інфраструктура поза межами пресетів, декларуйте повний об'єкт `IServiceRequirement` у `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — універсальна форма {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Шаблонізація змінних середовища {#env-variable-templating}

Значення `env` підтримують три шаблонні заповнювачі:

| Шаблон | Розв'язується у |
| -------- | ----------- |
| `${host}` | Визначене провізіонером ім'я хоста / IP |
| `${port:<name>}` | Визначений порт для іменованого порту |
| `${secret:<name>}` | Розшифроване значення секрету під час виконання |

Приклад:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

Застосунок отримує буквальне значення `SEARCH_URL=http://localhost:9200` та `SEARCH_API_KEY=<decrypted value>` під час запуску.

### Мережеві режими {#network-modes}

`networkMode` дає змогу одній декларації розгортатися по-різному для кожного середовища:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Задайте `networkMode` на рівні стека або через змінну середовища; резолвер вибере відповідний варіант.

## Потік розгортання {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

**Інфраструктурний бар'єр** (`infrastructure-gate.ts`) блокує запуск застосунку, доки кожен сервіс із `critical: true` не стане справним. Некритичні сервіси обробляються за принципом «якнайкращих зусиль» (best-effort).

## Перевизначення на рівні стека {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

Форма `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — вимикає розгортання та вказує на наявний сервер.
- `docker: { ... }` — перевизначає конфігурацію Docker.
- `bareMetal: { ... }` — перевизначає конфігурацію bare-metal.
- `startupTimeout?: number` — перевизначає граничний час готовності під час запуску (мс).
- `disabled: true` — повністю пропускає цей сервіс для цього стека.

Перевизначення також можна обмежувати рівнем застосунку за допомогою ключів `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Провайдер Docker {#docker-provider}

Docker використовується за замовчуванням для стеків `dev` / `test`. Провайдер:

1. Завантажує образ (якщо він відсутній локально).
2. Створює мережу контейнерів, якщо її ще немає.
3. Запускає контейнер із задекларованими портами, томами й змінними середовища.
4. Опитує перевірку стану (healthcheck) Docker до переходу в стан healthy (або до вичерпання `startupTimeout`).
5. Передає `ContainerState` до резолвера.

Життєвий цикл контейнерів узгоджується — провайдер періодично
перевіряє, чи відповідають задекларовані сервіси запущеним контейнерам. Контейнери
з відхиленням конфігурації перезапускаються; осиротілі контейнери видаляються.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Зверніть увагу, що `volumes` — це **відображення** (`name → path | spec`), а не масив,
а змінні середовища контейнера задаються полем `environment` (а не `env`). Полів
`privileged` або `capabilities` немає.

### Обмеження ресурсів контейнера {#container-resource-limits}

`docker.resources` застосовується до контейнерів сервісів і Docker-застосунків через
той самий алокатор:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Розміри пам'яті вказуються у двійкових одиницях Docker. Додатний ліміт або резервування ОЗП
має становити щонайменше 6 MiB; резервування не може перевищувати ненульовий жорсткий ліміт.
Резервування є м'яким орієнтиром, а не жорсткою межею. Нульове значення пам'яті чи CPU знімає відповідне
обмеження; воно не налаштовує swap. Значення CPU мають бути скінченними, невід'ємними й
точно представленими в нано-CPU. Нульовий розмір спільної пам'яті вибирає стандартне значення Docker.
Поле верхнього рівня `docker.shmSize`, якщо воно задане, перевизначає
`docker.resources.shmSize`.

Валідація виконується до створення мереж, томів або контейнерів. Після створення
Omnitron перевіряє фактичний `HostConfig` у Docker, включно з перевизначеннями квоти CPU;
лише мітка бажаної специфікації не є доказом того, що обмеження застосовано. Це саме
спостереження бере участь в узгодженні інфраструктури та прийнятті передачі (handoff).

**Наявні розгортання:** попередні версії могли зберігати декларації ресурсів,
не передаючи їх до Docker. Тепер узгодження позначає такі контейнери як
ті, що потребують перестворення, включно зі stateful-сервісами. Перед вікном
обслуговування перевірте план, іменовані томи, зафіксовані образи та фактичні ліміти.
Передача бекенду (handoff) має відхиляти невідповідну інфраструктуру замість мовчазного прийняття;
коли потрібне перестворення, очікуються нові ідентифікатори контейнерів заміни. Наявні
іменовані томи використовуються повторно, але заміна контейнера перериває роботу сервісу.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Іменовані томи створюються на вимогу й зберігаються після
перезапусків контейнера. Bind-монтування зчитують шляхи хоста безпосередньо.

## Провайдер Bare-metal {#bare-metal-provider}

Для стеків `prod` (або скрізь, де Docker небажаний) задекларуйте
підказки для розгортання на bare-metal. Вони вказують Omnitron, як
встановити, знайти й перевірити сервіс на цільовому хості:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

Для зовнішнього хоста, яким ви не керуєте, краще використати в стеку
`serviceOverride` з `external: { host, ports }` (див. нижче) —
це вимикає провізіонінг і лише налаштовує з'єднання.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Тут немає рівня виявлення сервісів (немає провайдера `consul` / `k8s`) —
конфігурація bare-metal описує встановлення та структуру на диску.
Робочі зовнішні кінцеві точки підключаються через `serviceOverrides.external`.

### Відстеження пакетів хоста {#tracking-host-packages}

Декларуйте залежності хоста в межах варіанта bare-metal, який їх використовує. Наприклад, сервіс, що застосовує системний проксі Tor, може відстежувати стабільний випуск для дистрибутива хоста.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Необов'язковий HTTPS-репозиторій вибирає свій бінарний канал `<VERSION_CODENAME>/main`. Налаштуйте його на вузлі за допомогою обмеженого за областю дії ключа `Signed-By`. Без репозиторію кандидата вибирає політика APT хоста. Залежність systemd, така як `Requires=tor@default.service`, задає порядок запуску сервісів і не містить обмежень версії пакета.

`omnitron infra inspect <project>/<stack>` зчитує локальні індекси та повідомляє про встановлені й доступні версії, утримані пакети (holds) і невідповідності джерел. Адміністратори можуть переглядати ті самі дані в розділі **Stacks → Diagnose → Inspect hosts** у Console. Провізіонінг стека оновлює списки пакетів у непривілейованому приватному каталозі стану APT із правами `0700` перед визначенням версій. Попередній перегляд показує всі нові транзитивні залежності. Під час провізіонінгу вибір перевіряється повторно, і система відхиляє видалення, відкати версій, зміни інших встановлених пакетів або зміну набору залежностей. Скрипти супроводжувачів пакетів можуть перезапускати сервіси, тому перевіряйте оперативне оновлення у вікні обслуговування. Перевірки пакетів виконуються під час інспектування та провізіонінгу. Якщо вам потрібні оновлення між розгортаннями, налаштуйте планове обслуговування патчів на хості.

Для сервісів bare-metal, які постачаються як перевірені архіви замість пакетів дистрибутива, задекларуйте `binaryRelease` (`name`, `version`, `executables` та поархітектурні `archives[arch]` із полями `url`, `sha256` і необов'язковим `directory`). Провізіонінг перевіряє контрольну суму архіву та розпаковує виконувані файли до `/opt/omnitron/binaries/<name>/<version>` за допомогою верифікатора Python 3.9+ на хості.

Пресет Docker `tor` має окремий життєвий цикл пакета. Його точка входу (entrypoint) в Alpine 3.24 визначає Tor зі стабільної гілки під час запуску, зокрема й тоді, коли пакет уже встановлено в контейнері. Запущені процеси зберігають свої поточні бінарні файли до перезапуску. Інспектуйте системний проксі та onion-шлюз окремо.

## Стан контейнера {#container-state}

RPC-сервіс `OmnitronInfra` надає:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

Ці дані виводять команди `omnitron infra status` / `omnitron infra ps`.

Стан здоров'я — це актуальна проба Docker лише тоді, коли контейнер перебуває у стані `running`. Зупинений,
призупинений або контейнер у стані перезапуску повідомляє свій статус життєвого циклу та `health: none`;
збережена проба Docker з попереднього запуску не використовується повторно як поточний вердикт.
`startedAt` і `healthCheck` (`{ completedAt, exitCode }`) заповнюються в
`IStackInfraStatus['services'][name]` лише тоді, коли контейнер має стан `running`,
`exitCode` є безпечним цілим числом, а порівняння з наносекундною точністю підтверджує
`completedAt >= startedAt` — проби попереднього втілення контейнера
відкидаються навіть у межах тієї самої мілісекунди. `healthCheck` є діагностичними метаданими
останньої завершеної нативної проби (на відміну від агрегованого поля `health`, і вона
може повторюватися між опитуваннями, доки не завершиться новіша проба). Допуск до збереження
стану (preservation admission) та `doctor` (`infra.health-probe`) вимагають свіжих нативних проб:
агрегованого рядка `healthy` від Docker більше недостатньо, якщо остання завершена
проба для поточного `(containerId, startedAt)` відсутня, застаріла (старша за
60 секунд за замовчуванням або `interval + timeout`) чи завершилася з помилкою (`exitCode !== 0` або
`failingStreak > 0`); передпольотна перевірка збереження блокує операцію з кодом `probe-unverified`.
Збої завершення, OOM-завершення та їхні причини залишаються доступними в `error`. Ті самі
показники надходять до CLI, Console (**Not ready**) і топології.

Після перезапуску локального демона Docker збережені контейнери з політикою `always`/`unless-stopped`,
які завершилися з кодом `255`, відновлюються автоматично, якщо сусідній контейнер перезапустився
протягом двох хвилин, а перезавантажений шлюз чекауту перевіряє свої змонтовані дерева
та байти Lua щодо воркерів заміни (використовуйте `omnitron stack revalidate --checkout-restart`
або `xec update revalidate` для сумісності зі старішими бекендами).

## Цикл узгодження {#reconcile-loop}

Усередині демона працює періодичний узгоджувач:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

Узгоджувач запускається кожні 30 с, а також за вимогою (`omnitron infra up` /
`infra down`).

### Застосування змінених декларацій {#applying-changed-declarations}

Після повторного зчитування конфігурації проєкту запуск зупиненого або аварійного
стека знову розв'язує поточну декларацію інфраструктури. Локальний менеджер і
вузол-одержувач застосовують цей план через той самий шлях розгортання ресурсів.
Наявний спостерігач використовується повторно; його перша декларація не є
постійним кешем. Запуск уже активного стека залишається ідемпотентним і не
розгортає зміни конфігурації.

Змінений образ, середовище, монтування, команда або нативна перевірка справності
проходять звичайне узгодження специфікації. Повторно створюються лише зачеплені
контейнери; незмінені сервіси зберігають свої нативні ідентифікатори. Іменовані
томи залишаються на місці. Зміна налаштувань бази даних або бакета анулює
попередній результат її готовності, навіть якщо специфікація контейнера не
змінилася, і обов'язкове налаштування має знову завершитися успішно. Заміна
контейнера може перервати роботу відповідного сервісу: сплануйте це переривання
та перевірте сумісність даних і схеми перед застосуванням зміненої декларації.

Повний кандидат розв'язується перед заміною попереднього визначення. Попередні
перевірки справності, нативне узгодження та очищення кінцевих точок спочатку
завершуються. Паралельне розгортання ресурсів, зупинка, оновлення права власності
або передача бекенда не можуть мовчки підтвердити конфліктну операцію для того
самого стека. Невдала повторна спроба зберігає спостерігача та прийнятий бажаний
стан для діагностики й повторного запуску. Невалідне розв'язання залишає
попереднє визначення без змін.

Видалення декларації звільняє її спостерігача; воно **не** видаляє сам контейнер
або його дані. Явне видалення все одно потребує звичайного переглянутого шляху
зупинки для ресурсів, що належать стеку. Оновлення права власності лише для
моніторингу також залишається окремим: воно не може змінити специфікацію
збереженого контейнера.

Після збірки запустіть `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
з каталогу `apps/omnitron`, щоб перевірити нативну переконфігурацію,
ідемпотентний повторний запуск та переглянуту зупинку/запуск зі збереженим
контрольним маркером тому. Тестовий стенд використовує два ізольовані контейнери
з кешованого образу `alpine:3.24`, не публікує жодних портів і після перевірки
видаляє лише власні контейнери та тимчасовий том.

### Зупинений вами контейнер повертається {#a-container-you-stopped-comes-back}

Це гілка поведінки, з якою оператори стикаються насамперед і яку легко сплутати з
чимось іншим. **Задекларований сервіс, який не працює, запускається знову
протягом одного такту** — щонайбільше через 30 секунд після того, як ви його
зупинили, дія `docker stop` виглядатиме скасованою. Демон записує в журнал
`Service not running — auto-restarting`.

Про це варто знати, перш ніж ви спробуєте відтворити збій інфраструктури: дія
`docker stop sample-dev-redis` триває лише до наступного такту узгодження, а не
утримує сервіс зупиненим. Власний лічильник контейнера `RestartCount` залишається
`0` — це зробив не Docker — тоді як `StartedAt` оновлюється; саме так це можна
відрізнити від політики перезапуску Docker. Щоб утримувати сервіс зупиненим,
зупиніть його через `omnitron infra down` (це задекларований намір, а не
розбіжність, яку виправляє узгоджувач), або запустіть тимчасовий контейнер, яким
демон не керує.

### Коли демон припиняє спроби {#when-it-stops-trying}

Невдалий перезапуск переходить у режим експоненційної затримки: 30 секунд із
подвоєнням до верхньої межі у 15 хвилин. Відновлення запущеного контейнера у
стані **unhealthy** використовує ту саму затримку й враховує кожну спробу
повторного створення, включно з успішним створенням, за якого новий контейнер ще
не став справним. Стан `starting`, невідомий стан справності та успішний виклик
створення не підтверджують відновлення. Запущений контейнер, зафіксований як
`healthy` (або такий, що не декларує нативної проби), без невдалого обов'язкового
налаштування скидає затримку. Затримка залишається видимою в діагностичному
журналі демона.

Для відновлення несправного контейнера потрібне виконання всіх наведених нижче
умов:

- Різні завершені невдалі проби Docker для того самого повного ідентифікатора
  контейнера та `StartedAt`; повторне зчитування одного кешованого результату не
  зараховується як ще один збій.
- Щонайменше 60 секунд із моменту першого валідного спостереження цього
  несправного екземпляра контейнера, із новим збоєм на межі або після завершення
  цього терміну.
- Остання проба не старіша за 60 секунд, не датована майбутнім часом і не раніша
  за поточний запуск контейнера. За відсутності або невалідності нативних даних
  контейнер залишається на місці, а в журнал записується причина очікування
  відновлення.
- Завершена затримка повторної спроби та свіжа нативна перевірка безпосередньо
  перед видаленням. Контейнер, що відновився, перезапустився або був замінений,
  скасовує це рішення.

Власний стан Docker `restarting` залишається під керуванням його нативної
політики перезапуску. Автоматичне відновлення справності та звичайне розгортання
ресурсів використовують те саме блокування змін на рівні контейнера, і обидва
процеси завершуються перед передачею права власності на моніторинг. Видалити
можна лише точний нативний ідентифікатор із відповідними мітками виділення
Omnitron. Вивід команди проби виключається з `healthCheck`; метадані містять
лише час завершення та код виходу, тож вивід команди не може просочитися через
це діагностичне поле.

Передача бекенда зберігає нативні свідчення про збої та затримки повторних
спроб. Імпорт старішого знімка запускає нове вікно підтвердження: історичні
лічильники опитувань не можуть довести наявність окремих збоїв. Відкат до
старішого бекенда відновлює політику відновлення тієї версії; він не зберігає
новіших гарантій безпеки.

Щоб перевірити реальні часові мітки проб Docker і тривалість пільгового періоду,
після збірки запустіть `node test/runtime/native-health-recovery.mjs dist` з
каталогу `apps/omnitron`. Тест використовує кешований образ `alpine:3.24` в
одному одноразовому контейнері з 0.25 CPU, 32 МіБ пам'яті, без мережі, портів і
томів. Він спостерігає за фактичним збоєм і відновленням щонайменше 60 секунд,
а потім видаляє лише власний контейнер.

## Очищувач фантомних кінцевих точок {#phantom-endpoint-janitor}

Застосунки, що аварійно завершили роботу або були видалені, залишають по собі
застарілі ін'єкції змінних середовища у сховищі стану. Очищувач фантомних точок
прибирає їх:

- Кінцеві точки, на які посилаються лише видалені застосунки → позначаються як
  фантомні.
- Фантомні кінцеві точки, старіші за вікно зберігання, видаляються зі сховища
  стану.
- Відповідні контейнери Docker не видаляються, якщо це не запитано явно
  (оператор може захотіти зберегти дані).

## Секрети в інфраструктурі {#secrets-in-infrastructure}

Декларуються через `secrets` для кожного сервісу:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

Рядок перед `:` — це логічна назва, що використовується в шаблонах;
`{ secret: 'X' }` посилається на ключ у зашифрованому сховищі секретів демона
(`omnitron secret set X ...`). Секрети розв'язуються **під час ін'єкції** — і
ніколи не записуються на диск.

## Перевірки справності для кожного сервісу {#health-checks-per-service}

Перевірка справності — це єдина дискримінована пара `{ type, target }`, а не
набір вкладених блоків проб:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Чотири типи проб — `http`, `tcp`, `command` та `jsonrpc` (для демонів JSON-RPC
2.0 і RPC-вузлів). Інфраструктурний шлюз використовує їх, щоб визначити, коли
відкривати запуск для залежних застосунків.

### Обмежені проби JSON-RPC та приватні облікові записи проб {#bounded-jsonrpc-probes}

Перевірки справності JSON-RPC зберігають наявну команду `CMD-SHELL` та
`containerSpecHash`, якщо ви явно не ввімкнете `boundedProbe: true` (явно задана
`docker.healthCheck` завжди має пріоритет). Перемикання `boundedProbe` змінює
незмінну перевірку справності Docker і потребує переглянутої заміни контейнера в
обох напрямках (`--infrastructure preserve` відхиляє невідповідності
специфікації):

- **Бюджетовані тайм-аути й безпечні прапорці `curl`:** Потребує зовнішнього
  тайм-ауту Docker `timeout >= 2ms` (типово `'10s'`). Omnitron виділяє на
  загальний час передачі 80% тайм-ауту Docker, а на тайм-аут з'єднання — половину
  від цього значення, але не більше `2s` (мін. `1ms`; наприклад, `10s` → `2s` на
  з'єднання, `8s` для `--max-time`), і запускає
  `curl -q -sf --globoff --noproxy '*'` (вимикаючи `.curlrc`, проксі та
  розгортання шаблонів URL). Без `requireResult` зовнішня оболонка замінюється на
  `exec curl ... --output /dev/null`.
- **Сувора валідація JSON-RPC 2.0 (`requireResult: true`):** Потребує
  `boundedProbe: true`, `curl` 8.4+ та `jq` усередині контейнера. Обмежує
  розмір відповіді через `--max-filesize 65536` (64 КіБ) і перевіряє код виходу
  curl `0`, HTTP `200` та один об'єкт JSON-RPC 2.0 (`jsonrpc == "2.0"`,
  `id == "health"`, без поля `error`, `has("result")`, `.result != null` —
  `false` і `0` є валідними — та скінченні числа). Відсутність `jq` призводить до
  збою проби; тіло відповіді та помилки парсингу відкидаються, щоб вивід проби
  не міг просочитися.
- **Облікові дані проб зі сховища секретів (`probeNetrcFile` / `probeNetrcAuth`):**
  Надайте або ротуйте облікові дані командою
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  яка записує `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` у каталозі
  `0700`). Змонтуйте **батьківський каталог** лише для читання (`readonly: true`,
  ніколи не прив'язуйте файл напряму, оскільки це фіксує старий inode під час
  атомарних ротацій) у `docker.volumes`, потім задайте
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` і не вказуйте
  вбудоване поле `auth`. Демони з автентифікацією через cookie потребують власної
  `command` або `docker.healthCheck`.

## Інтеграція з API-шлюзом {#api-gateway-integration}

Коли налаштовано `gateway` (пресет або власну конфігурацію), Omnitron формує
конфігурацію OpenResty з вашого `configDir` та автоматично згенерованих карт
upstream-серверів (рендеряться через `gateway-render.ts` і
`presets/gateway-openresty.ts`).

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Це означає, що процес вашого застосунку може змінювати порти, а написана
оператором конфігурація nginx залишається незмінною — згенерована карта
upstream-серверів завжди вказує на поточне розташування. Задайте
`GATEWAY_UPSTREAM_TRANSPORT=unix` під час маршрутизації до локальних сокетів
домену Unix; Omnitron відкриває умовні правила TCP-брандмауера хоста лише тоді,
коли цього вимагають TCP-апстріми.

## Публічний ingress під керуванням хоста {#host-owned-public-ingress}

Для багатоорендних промислових Linux-хостів `OmnitronInfra` володіє одним публічним контейнером OpenResty незалежно від стеків застосунків і перезапусків демона. Він має спеціальні мітки `omnitron.host-ingress.*` і навмисно не містить `omnitron.managed`, міток проєкту та стека, щоб видалення стека та звичайна команда `infra down` ніколи не обирали його. Стан і приватні незмінні знімки сертифікатів зберігаються в `~/.omnitron/host-ingress` (створюйте резервні копії з обмеженими правами доступу); публікація використовує `--pull never` для образу, зафіксованого за дайджестом `@sha256:...`, блокування Linux `flock` та обмежені ресурси контейнера (`1` воркер, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Налаштуйте хост один раз (після налаштування параметри є незмінними; контрольний слухач прив'язується лише до `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` визначає `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` та `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` або `{ "mode": "direct", "trustedCidrs": [] }`). Невідомі HTTP-хости та невідомі TLS SNI відхиляються.

Застосунки публікують маршрути через покоління compare-and-swap, ключем для яких є повний кортеж власника `(project, stack, app)` (`expectedGeneration: null` лише під час першої публікації; апстріми обмежені літеральними `127.0.0.1` або `::1`; `maxBodyBytes` за замовчуванням становить `16 MiB` у межах `1–128 MiB`):

| Команда | Дія |
| ------- | --- |
| `omnitron --json infra ingress status` | Статус лише для читання: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Перевірка допуску лише для читання (власність, зарезервовані порти, схема, відповідність SAN/ключа сертифіката; повідомляє `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Незмінна підготовка (staging) + реальний запуск `nginx -t` без зміни `current` (`nativeConfigValidated: true`, повертає `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Атомарна публікація символічного посилання + підтвердження покоління через loopback (підтримує `preparedOwnerRevision` і початковий застарілий `takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Видалити одного власника `(project, stack, app)`, залишаючи інших орендарів недоторканими |
| `omnitron --json infra ingress restore <manifest>` | Відкотити одного власника до `fromGeneration` із захистом через `expectedGeneration` + `expectedOwnerRevision`, не зачіпаючи інших орендарів |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Відкотити початкову передачу застарілого початкового вузла послідовності 1 до приєднання будь-якого другого орендаря |
| `omnitron --json infra ingress recover` | Завершити або відкотити перервану публікацію чи журнал передачі після збою |

Щоб перевести одного орендаря в режим обслуговування під час розгортання без порушення роботи інших орендарів, збережіть його домени, TLS та `reservedPorts` і замініть його `locations` на `[{ "path": "/", "deny": 503 }]` (повертає `503`, `Retry-After: 60`, `Cache-Control: no-store`). Для початкової міграції із застарілого вузла в мережі хоста, що належав застосунку, передайте дескриптор `takeover` (`containerId`, `containerName`, `expectedLabels` і зафіксовану перевірку DER-відбитка листового сертифіката `certificateSha256`) під час першого `validate`/`apply`; команда `stack start --infrastructure preserve --dry-run` відстежує перевіреного попередника в `retainedIngress`. Повне виконання `stack stop` тепер може завершити видалення вихідного проєкту після відкликання його маршрутів, перевіряючи новіше активне покоління, активний проксі хоста та ідентичність виведеного з експлуатації попередника, блокуючи автоматичне повторне створення під час незавершеної зупинки. Див. [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md).

## Корені сховища та пакетні резервування {#storage-roots-and-batch-reservations}

Тривалі завдання, які збільшують локальні томи або об'єктне сховище MinIO, можуть координувати ємність через резервування в SQLite, яким керує контролер, замість того щоб змагатися за вільне місце на диску. Збережіть локальні для екземпляра ідентифікатори файлових систем (`device` + `inode`) для образів ВМ, резервного сховища та тимчасових каталогів за допомогою `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (початкові значення можна задати через `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` і `OMNITRON_STORAGE_SCRATCH_ROOT`; вони зберігаються в `SavedDaemonConfig.storageRoots` і ніколи не відкриваються в RPC-налаштуваннях демона). На керованому головному демоні з налаштованими віртуальними коренями сховища ці самі корені також активують [захист резерву метрик контролера](./observability.md#metric-persistence-and-confirmation).

Два публічні підшляхи надають спільні допоміжні засоби допуску та бюджетування:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`, `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, а також типи `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`, `StorageRecovery`) — резервує пікове зростання між спільними пристроями, лімітами на точку монтування та коренями VM/backing/scratch (враховуючи `2x` зростання для `minio-data`), надсилає кожен пакет на основі свіжого спостереження (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) та зберігає незакриті квитки між перезапусками контролера. Передайте `observedSettlement: true` у `StorageBatch`, щоб вимагати точного збігу квитків у `submitStorage`/`settleStorage` та свіжого спостереження після запису (`settleStorage({ ticket, outcome, snapshot })`), яке відповідає поточному власнику й топології перед вивільненням ємності (якщо застарілий контролер не вказує `observedSettlement: true` у повернутому орендному дозволі, `runStorageBatch` скасовує невідправлене резервування і повертає `{ state: 'reconcile', batch }` замість переходу до незахищеного запису). Версіоновані пакети надсилають 64-символьний hex `jobVersion` та `withdrawalDigest` у `reserveStorage` (вимагаючи `snapshot.readyDecline === true`, коли задано `withdrawalDigest`) і перевіряють `outstandingVersionDigest`, `withdrawalDigest` та `outstandingTopology` через `storageStatus` як після `reserveStorage`, так і після `submitStorage` перед захопленням/виконанням або закриттям. Перед підготовкою перезапуску середовища виконання, утриманням відкоту або передачею бекенду `OmnitronDaemon` викликає `StorageAdmission.assertDrained()` і відмовляє в передачі, доки залишається будь-яке незакрите утримання сховища. Після втраченої відповіді узгодьте стан через `OmnitronInfra.storageStatus`, перш ніж знову виконувати закриття або надсилання.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — обчислює резерв для кожної файлової системи (1/64 ємності, обмежена діапазоном 1–8 GiB) і запас для запису в MinIO (мінімум 1% плюс 1 GiB для частин невідомого розміру або `2x` для частин відомого розміру). У Console **Containers → Check space** («Контейнери → Перевірити місце») та `omnitron doctor --volumes-only` зчитуються ті самі запаси.

### Довірені завдання сховища та обмежений локальний журнал {#trusted-storage-jobs}

Для довірених планувальників, які повинні переживати збої воркерів без подвійного виконання або передчасного вивільнення зарезервованої ємності, поєднуйте `openStorageJournal` із `bindStorageJob` (див. [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)):

- **Закріплення політики (`StorageJobPolicy`)**: фіксує `project`, `stack`, `job`, `expectedOwner`, до `32` унікальних призначень `(service, role)` (`role` зі значенням `'postgres-data' | 'postgres-wal' | 'minio-data'`, 64-символьний hex `containerId`, `startedAt`, абсолютний `mount`, додатне `maxBytes`) та необов'язковий `maxScratchBytes`. Будь-яке закріплення `'postgres-data'` вимагає відповідного закріплення `'postgres-wal'` для того самого `service` (і навпаки).
- **Інваріанти середовища виконання та файлової системи (`openStorageJournal`)**: завантажує `node:sqlite` ліниво й вимагає **POSIX + `node:sqlite` з `enableDefensive` та `StatementSync.prototype.iterate`** (протестований базовий рівень: **Node.js 24.13.0**). Шлях до журналу має бути канонічним шляхом без символічних посилань усередині каталогу з правами `0700`, що належить `process.getuid()`, з файлом з одним жорстким посиланням та правами `0600` (рекомендується `umask 077`) і стабільним 32-байтним `integrityKey`, що зберігається поза SQLite (обнуляється під час `close()`). Передавайте `create: true` **один раз** під час початкового налаштування та не вказуйте його під час звичайних запусків. Усі метадані та записи по слотах доповнюються до фіксованої ширини та опечатуються за допомогою HMAC-SHA256, тож термінальні оновлення ніколи не збільшують базу даних за досягнення ліміту, і жодні відкриті бізнес-ідентифікатори, власники, точки монтування чи хеші не з'являються на диску.
- **Обмежена ємність (`StorageJournalFullError`)**: `maxEntries` за замовчуванням дорівнює `1024` ідентифікаторам за весь час життя (включно із закритими та відкоченими записами). `store.capacity()` повертає `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — за `maxEntries = 1024` значення `maxDatabaseBytes` становить `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` становить `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), а `quotaBytes` — `25.75 MiB`. Вичерпання бюджету ідентифікаторів або квоти файлової системи спричиняє виняток `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Виконання, відкликання та відновлення з ізоляцією**: викликайте `store.approve(approval)` лише для авторизованої операції, яка раніше не зустрічалася, зберігайте повернутий `StorageJobKey` і запускайте `jobs.run(key.id)`. `run(id)` використовує `observedSettlement: true`, перевіряє поточного власника, збережену версію завдання, доказ відкликання та топологію сховища перед виконанням і повертає `{ state: 'reconcile', batch }` за будь-якого невизначеного результату. Після перезапуску повторно відкрийте журнал без `create: true`, перевірте `store.matchesApproval(reconstructed, savedKey)` і викличте `jobs.reconcile(savedKey.id)` — `reconcile` ніколи не резервує, не надсилає, не виконує нову роботу й ніколи не викликає `approve()`.
  - **`store.declineReady(options: StorageDeclineOptions)`**: атомарно переводить незахоплений запис `'ready'` у стан `'withdrawn'` (`StorageJobEntry['state']`), надсилає `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` і повертає `true` лише після підтвердження, що контролер зафіксував `declined` на `revision + 1` без квитанції застосунку (`StorageJobJournal.withdrawalDigest?` надає дайджест доказу). Відсутність підтвердження залишає зобов'язання відкритим.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: аварійне одноразове закриття для доведено зафіксованого, простроченого, надісланого, версіонованого завдання після несподіваної втрати власника за суворо новішого дозволу на виконання `successor` (вища епоха й ідентичний кореневий дайджест політики). Вимагає, щоб `readFence(key)` повертав `StorageRecovery` (`outcome: 'committed'`, `successor`, 64-символьний hex `fenceDigest`), два свіжі спостереження після закінчення строку дії квитка під керуванням `successor`, незмінну топологію сховища, а також записує довготривалу нижню межу `minimumEpoch` у реєстр.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Збережені прив'язки інфраструктури {#retained-infrastructure-bindings}

Під час міграції стека із застарілої інфраструктури, якою володіє хост (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) працює через локальний Unix-сокет як явний протокол зберігача із використанням двостороннього опечатування Ed25519 + X25519 ECDH-ES/A256GCM:

| Команда | Дія |
| ------- | --- |
| `omnitron retained-bindings identity` | Вивести ідентичність публічного ключа зберігача для двостороннього опечатування |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Схвалити перевірений квиток застарілої прив'язки відповідно до його точного дайджесту декларації |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Опечатати або застосувати схвалену капсулу прив'язки до нового вихідного файлу |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Відкликати раніше схвалений квиток прив'язки |

## Інтерфейс CLI {#cli-surface}

| Команда | Дія |
| ------- | --- |
| `omnitron infra up` | Розгорнути всю інфраструктуру |
| `omnitron infra down` | Зупинити та видалити власні автономні контейнери за їхніми виявленими ідентифікаторами Docker. Їхні томи зберігаються. Застарілий прапорець `--volumes` повертає помилку. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Інвентаризація локального хоста або виявлені контейнери й конфігурація вибраного стеку |
| `omnitron infra logs [service] [-f] [-n N]` | Переглядати журнали контейнера |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Відкрити оболонку PostgreSQL локального стеку або виконати SQL один раз. Команда повертає код завершення клієнта. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Відкрити оболонку Redis локального стеку або виконати команду Redis у вибраній базі даних. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Переглянути, виконати або перевірити міграції для зареєстрованого стеку (зокрема підготовлені локальні міграції релізу з `--release --ledger`) або запустити автономні скрипти міграції робочої області в порядку залежностей. Див. [Міграції баз даних](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Перестворити власні автономні контейнери та повторно використати їхні наявні томи. |

Коли кілька стеків мають один і той самий сервіс на одному хості, виберіть стек-власник явно. CLI зіставляє мітки проєкту й стеку та відкриває перевірений контейнер за ідентифікатором. Якщо база даних у межах області застосунку відсутня, команда завершується з помилкою. Для віддаленого стеку відкрийте термінал на його вузлі та виконайте команду там.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Повний довідник: [CLI / Інфраструктура](./cli.md#infrastructure).

## Режими збоїв {#failure-modes}

| Симптом | Причина | Виправлення |
| ------- | ------- | ----------- |
| Застосунок завис у стані «waiting for infrastructure» | Критичний сервіс несправний або перевищив час очікування | Виконайте `omnitron infra status` для перевірки; збільште `startupTimeout` |
| `omnitron infra up` повідомляє про колізію портів | Два стеки конкурують за один і той самий порт | Використайте `portOffsets` у налаштуваннях стеку |
| Узгоджувач постійно перестворює контейнер | Образ змінився, але кеш застарів | Виконайте `docker pull` або `omnitron infra reset` |
| Фантомні змінні середовища в застосунку | Старе оголошення сервісу не очищене | Прибиральник фантомів обробляє це автоматично; повторіть запуск після завершення вікна зберігання |
| Перевірка справності проходить, але застосунок не може підключитися | Мережевий брандмауер або невідповідність мережі Docker | Переконайтеся, що контейнер у правильній мережі; перевірте `omnitron infra logs <service>` |

## Антипатерни {#anti-patterns}

- **Жорстке кодування `DATABASE_URL` у коді застосунку.** Увесь сенс цієї підсистеми полягає в автоматичному впровадженні змінної. Зчитуйте `process.env.DATABASE_URL`.
- **Ігнорування `critical: true` для ключових сервісів.** Без цього застосунок запускається раніше за готовність бази даних і аварійно завершує роботу. Типово встановлено `true` — залиште це значення.
- **Спільне використання одного екземпляра `redis` між dev і staging без зміщень БД.** Простори ключів перетинатимуться. Використовуйте `portOffsets` та `redisDbOffset`.
- **Використання скидання контейнера для очищення бази даних.** Скидання зберігає іменовані томи. Щоб змінити вміст бази даних, скористайтеся її власною перевіреною процедурою обслуговування.
- **Вбудовування секретів у шаблони змінних середовища як літералів.** Використовуйте шаблон `${secret:X}`; демон розшифровує значення під час впровадження.
- **Обхід резолвера та написання Docker Compose вручну.** Розбіжності з `omnitron.config.ts` спричиняють циклічні перезапуски узгоджувача.

## Готовність перед розгортанням {#readiness-before-provisioning}

Використовуйте `omnitron stack diagnose <project> <stack>` або **Stacks → Diagnose** перед
запуском середовища. Це спостереження, а не пробне виконання хуків застосунку. Команда
формує локальний план інфраструктури за допомогою того самого резолвера, що й під час
розгортання, але без резервування портів і реєстрації нового власника.

Автоматично виведені вимоги до баз даних і бакетів зберігаються навіть після явного
перевизначення портів або облікових даних. Суперечливі оголошення для одного контейнера
відхиляють план замість того, щоб мовчки обирати специфікацію першого застосунку.
Недійсний пресет сервісу призводить до помилки формування плану, а не до переходу на інший
застарілий план. Детальніше про покриття див. у [Звітах готовності в Console](./console.md#stacks),
а про автоматизацію — у [Кодах завершення CLI](./cli.md#stack-management).

## Див. також {#see-also}

- [Конфігурація](./configuration.md) — де розміщується `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Довідник сервісів](./services-reference.md) — методи `OmnitronInfra`
- [Архітектура](./architecture.md#infrastructure-subsystem) — місце в загальній архітектурі
