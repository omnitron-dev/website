---
sidebar_position: 2
id: "uk/titan/configuration/sources"
slug: "/uk/docs/titan/configuration/sources"
title: "Джерела конфігурації"
description: "Файли, змінні середовища, argv, об'єкти, віддалені джерела — усі способи передати конфігурацію."
locale: "uk"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Джерела конфігурації {#configuration-sources}

Джерело формує частковий об'єкт конфігурації. Декілька джерел об'єднуються; їх об'єднання і є тим, що бачить ваш застосунок.

Наведені нижче структури — це фактичне об'єднання `ConfigSource` із `@omnitron-dev/titan/module/config`:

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

Зчитує файл під час запуску. Якщо `format` не вказано, формат визначається автоматично за розширенням.

> Тип `format` приймає `'toml' | 'ini'`, але поточна реалізація
> `ConfigLoaderService` розбирає лише `json`, `yaml`, `env` і
> `properties` — передавання `toml`/`ini` призводить до винятку під час завантаження. Використовуйте один
> із підтримуваних форматів, доки не буде додано підтримку у завантажувачі.

#### Що пробачає `optional` {#what-optional-forgives}

`optional: true` означає, що файл може бути ВІДСУТНІМ. Це не означає, що файл може бути НЕКОРЕКТНИМ.

Якщо файл за вказаним шляхом відсутній, повертається `{}` і завантаження триває далі — саме для цього й призначена ця опція, наприклад для ігнорованого в git файлу `config/local.yaml`, якого немає на більшості машин. Проте якщо файл ІСНУЄ, але його неможливо використати — вміст не вдається розібрати, вказано непідтримуваний `format` або шлях неможливо прочитати — викидається виняток незалежно від значення `optional`.

Межа проходить там, де її вже проводить завантажувач: на перевірці існування. Раніше друкарська помилка в необов'язковому YAML-файлі пропускалася так само легко, як і відсутній файл, тож застосунок запускався зі значеннями за замовчуванням без жодного сигналу про те, що файл, який йому доручили прочитати, було проігноровано. Саме такої відмови `optional` найменше може собі дозволити, адже оператор, який написав файл, упевнений, що він діє.

Ці два випадки розрізняються в коді — завантажувач позначає помилку як `malformed` — а не через зіставлення тексту повідомлення, тож така поведінка не зміниться, навіть якщо зміниться формулювання.

### Змінні середовища {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Змінні середовища, що відповідають `prefix`, перетворюються на ключі конфігурації. `APP_DATABASE__URL` стає `database.url`, якщо задано `separator: '__'`.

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

Зверніть увагу на `data` (а не `value`). Літеральний об'єкт; корисний для значень за замовчуванням, які не вимагають окремого файлу.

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

Отримує конфігурацію за URL. Періодичне повторне завантаження залежить від реалізації; перевірте вихідний код `ConfigLoaderService`, щоб дізнатися про поточну поведінку.

## Порядок джерел {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Джерела об'єднуються в зазначеному порядку (глибоке злиття — пізніше джерело переважає для кожного кінцевого ключа):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Ви також можете задати явне поле `priority` у базовому `IConfigSource`, коли природний порядок є незручним.

## Типова структура джерел {#conventional-source-layout}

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

- `default.yaml` — закомічений у git файл із розумними значеннями за замовчуванням.
- `local.yaml` — ігнорований у git файл із локальними перевизначеннями розробника.
- змінні середовища `APP_*` — продакшн-секрети, динамічні параметри інфраструктури.

Файли для конкретних середовищ (`production.yaml` тощо) можна завантажити, додавши додаткове джерело, чий `path` обчислюється під час запуску на основі визначення середовища вашого застосунку.

## Власні джерела {#custom-sources}

Створіть власний завантажувач, розширивши `ConfigLoaderService` або реалізувавши `IConfigSource` разом із перехідником реєстрації. Інтерфейс джерела та завантажувач містяться в `@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Антипатерни {#anti-patterns}

- **Секрети у файлах, закомічених у git.** `config/default.yaml` не повинен містити продакшн-секретів. Використовуйте змінні середовища або менеджер секретів.
- **Динамічні шляхи конфігурації з введення користувача.** Це вразливість ін'єкції конфігурації. Використовуйте лише статичні шляхи або значення з довірених джерел.
- **Великий монолітний файл конфігурації.** 500-рядковий `default.yaml` важко аналізувати та супроводжувати. Розбивайте його на файли за доменами та завантажуйте їх окремо.
