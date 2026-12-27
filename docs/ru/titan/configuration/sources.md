---
sidebar_position: 2
id: "ru/titan/configuration/sources"
slug: "/ru/docs/titan/configuration/sources"
title: "Источники конфигурации"
description: "Файлы, переменные окружения, argv, объекты, удалённые источники — все способы загрузки конфигурации."
locale: "ru"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Источники конфигурации {#configuration-sources}

Источник формирует частичный объект конфигурации. Несколько источников объединяются,
и ваше приложение видит их итоговое слияние.

Ниже приведены актуальные варианты объединения `ConfigSource` из
`@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Пять встроенных типов источников {#five-built-in-source-types}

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

Читает файл при запуске. Если параметр `format` не указан, формат определяется
автоматически по расширению файла.

> Тип `format` допускает значения `'toml' | 'ini'`, однако текущая реализация
> `ConfigLoaderService` умеет разбирать только `json`, `yaml`, `env` и
> `properties` — передача `toml`/`ini` приведёт к исключению при загрузке. Пока
> поддержка в загрузчике не добавлена, используйте один из поддерживаемых форматов.

#### Что прощает `optional` {#what-optional-forgives}

`optional: true` означает, что файл может ОТСУТСТВОВАТЬ. Это не означает, что файл
может быть НЕКОРРЕКТНЫМ.

Если путь отсутствует, возвращается `{}` и запуск продолжается — именно в этом смысл
данной опции, например для исключённого из git файла `config/local.yaml`, которого
нет на большинстве машин. Но если файл СУЩЕСТВУЕТ и его невозможно использовать —
содержимое не удаётся разобрать, указан неподдерживаемый `format` или путь
недоступен для чтения — будет выброшено исключение независимо от значения `optional`.

Граница проходит там же, где её проводит сам загрузчик: на проверке существования файла.
Раньше опечатка в опциональном YAML-файле пропускалась так же легко, как и отсутствие
файла, поэтому приложение запускалось со значениями по умолчанию и никак не сообщало,
что указанный ему файл был проигнорирован. Именно такую ошибку `optional` не может
себе позволить, поскольку оператор, написавший файл, уверен, что он применяется.

Эти два случая различаются в коде явно — загрузчик помечает ошибку как `malformed`, —
а не путём сопоставления текста сообщения, поэтому поведение не изменится при изменении
формулировок.

### Переменные окружения {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Переменные окружения, соответствующие `prefix`, становятся ключами конфигурации.
При `separator: '__'` переменная `APP_DATABASE__URL` превращается в `database.url`.

### Аргументы командной строки (Argv) {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Читает флаги командной строки.

### Встроенный объект {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Обратите внимание на поле `data` (не `value`). Это литеральный объект; он удобен
для значений по умолчанию, ради которых не стоит заводить отдельный файл.

### Удалённый HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Загружает конфигурацию по URL. Периодическое повторное получение зависит от
реализации; актуальное поведение смотрите в исходном коде `ConfigLoaderService`.

## Порядок источников {#source-ordering}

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

Источники объединяются в порядке их перечисления (глубокое слияние — для каждого
листового ключа побеждает более поздний источник):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Вы также можете явно задать `priority` в базовом `IConfigSource`, если
естественный порядок неудобен.

## Типовая структура источников {#conventional-source-layout}

Распространённый шаблон:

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

- `default.yaml` — хранится в git, разумные значения по умолчанию.
- `local.yaml` — исключён из git, локальные переопределения разработчика.
- Переменные окружения `APP_*` — продакшен-секреты и динамические параметры инфраструктуры.

Файлы для конкретных окружений (`production.yaml` и т. д.) можно загрузить,
добавив дополнительный источник, чьё поле `path` вычисляется при запуске
на основе определения окружения в вашем приложении.

## Пользовательские источники {#custom-sources}

Вы можете реализовать собственный загрузчик, расширив `ConfigLoaderService` или
реализовав `IConfigSource` вместе с прослойкой регистрации. Интерфейс источника
и загрузчик находятся в
`@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Антипаттерны {#anti-patterns}

- **Секреты в файлах, зафиксированных в git.** `config/default.yaml` не должен
  содержать продакшен-секреты. Используйте переменные окружения или менеджер
  секретов.
- **Динамические пути к конфигурации из пользовательского ввода.** Это уязвимость
  внедрения конфигурации (config injection). Используйте только статические пути
  или значения из доверенных источников.
- **Крупная монолитная конфигурация.** В файле `default.yaml` на 500 строк трудно
  ориентироваться. Разбейте конфигурацию на файлы по доменам и загружайте их
  по отдельности.
