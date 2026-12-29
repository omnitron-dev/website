---
sidebar_position: 2
id: "uk/titan/configuration/sources"
slug: "/uk/docs/titan/configuration/sources"
title: "Джерела конфігурації"
description: "Файли, змінні середовища, argv, об'єкти, віддалені джерела — усі способи передати конфігурацію."
locale: "uk"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Джерела конфігурації {#configuration-sources}

Джерело формує частковий об'єкт конфігурації. Декілька джерел об'єднуються;
ваш застосунок бачить їхнє об'єднання.

Наведені нижче форми — це фактичне об'єднання типів `ConfigSource` із
`@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## П'ять вбудованих типів джерел {#five-built-in-source-types}

### Файл — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

Зчитує файл під час запуску. Якщо `format` не вказано, формат визначається
автоматично за розширенням.

> Тип `format` приймає `'toml' | 'ini'`, але поточна реалізація
> `ConfigLoaderService` розбирає лише `json`, `yaml`, `env` та
> `properties` — передавання `toml`/`ini` призводить до винятку під час
> завантаження. Використовуйте один із підтримуваних форматів, доки не
> з'явиться підтримка в завантажувачі.

#### Що пробачає `optional` {#what-optional-forgives}

`optional: true` означає, що файл може бути ВІДСУТНІЙ. Це не означає, що
файл може бути НЕКОРЕКТНИЙ.

Відсутній шлях повертає `{}` і запуск триває, у чому й полягає сенс цієї
опції — наприклад, ігнорований у git файл `config/local.yaml`, якого немає
на більшості машин. Проте файл, який ІСНУЄ і не може бути використаний —
вміст, що не піддається розбору, непідтримуваний `format`, шлях, який
неможливо прочитати — викидає помилку, незалежно від `optional`.

Межа проведена там, де її вже проводить завантажувач: на перевірці
існування. Раніше одруківка в необов'язковому YAML-файлі пропускалася так
само легко, як і відсутній файл, тож застосунок запускався зі значеннями
за замовчуванням без жодного свідчення того, що файл, який йому наказали
прочитати, було проігноровано. Це саме та відмова, яку `optional`
найменше може собі дозволити, адже оператор, який написав файл,
вважає, що він діє.

Ці два випадки розрізняються в коді — завантажувач позначає помилку
міткою `malformed` — а не зіставленням тексту повідомлення, тому така
поведінка не зміниться, навіть якщо зміниться формулювання.

### Змінні середовища {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Змінні середовища, що відповідають `prefix`, стають ключами конфігурації.
`APP_DATABASE__URL` перетворюється на `database.url`, якщо
`separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Зчитує прапорці командного рядка.

### Вбудований об'єкт {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Зверніть увагу на `data` (а не `value`). Літеральний об'єкт; корисний для
значень за замовчуванням, які не виправдовують створення окремого файлу.

### Віддалений HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Отримує конфігурацію один раз за виклик `load()` / `reload()` (він **не**
виконує періодичного опитування). `ConfigLoaderService.loadRemote()` за
замовчуванням має `timeout: 5_000` мс і `retry: 3` спроби з експоненційною
затримкою 200 мс–2 с + джитер для `5xx`, `408`, `429`, `AbortError` та
тимчасових мережевих помилок.

## Порядок джерел {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Джерела об'єднуються в зазначеному порядку (глибоке злиття — пізніше
перемагає для кожного кінцевого ключа):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Ви також можете призначити явний `priority` у базовому `IConfigSource`,
коли природний порядок виявляється незручним.

## Традиційна структура джерел {#conventional-source-layout}

Поширений патерн:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — закомічений у git, розумні значення за замовчуванням.
- `local.yaml` — ігнорований у git, локальні перевизначення розробника.
- Змінні середовища `APP_*` — продакшн-секрети, динамічні параметри інфраструктури.

Файли для конкретних середовищ (`production.yaml` тощо) можна
завантажувати, додавши ще одне джерело, чий `path` обчислюється під час
запуску на основі визначення середовища у вашому застосунку.

## Власні джерела {#custom-sources}

Надайте власний завантажувач, розширивши `ConfigLoaderService` або
реалізувавши `IConfigSource` разом із прошарком реєстрації. Обидва
експортуються з `@omnitron-dev/titan/module/config`.

## Антипатерни {#anti-patterns}

- **Секрети у файлах, закомічених у git.** `config/default.yaml` не
  повинен містити продакшн-секретів. Використовуйте змінні середовища або
  менеджер секретів.
- **Динамічні шляхи конфігурації з користувацького вводу.** Вразливість
  ін'єкції конфігурації. Використовуйте лише статичні шляхи або значення
  з довірених джерел.
- **Великий монолітний файл конфігурації.** 500-рядковий `default.yaml`
  важко аналізувати. Розділіть його на файли за доменами та
  завантажуйте їх окремо.
