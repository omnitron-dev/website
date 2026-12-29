---
sidebar_position: 2
id: "ru/titan/configuration/sources"
slug: "/ru/docs/titan/configuration/sources"
title: "Источники конфигурации"
description: "Файлы, переменные окружения, argv, объекты, удалённые источники — все способы передать конфигурацию."
locale: "ru"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Источники конфигурации {#configuration-sources}

Источник возвращает частичный объект конфигурации. Несколько источников объединяются,
и ваше приложение видит их итоговое объединение.

Ниже приведены фактические типы объединения `ConfigSource` из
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
> `ConfigLoaderService` разбирает только `json`, `yaml`, `env` и `properties` —
> передача `toml`/`ini` вызовет ошибку во время загрузки. Используйте один
> из поддерживаемых форматов, пока в загрузчике не появится поддержка остальных.

#### Что прощает `optional` {#what-optional-forgives}

`optional: true` означает, что файл может ОТСУТСТВОВАТЬ. Это не означает,
что файл может быть НЕКОРРЕКТНЫМ.

Если файл по указанному пути отсутствует, возвращается `{}` и загрузка
продолжается — именно для этого нужна данная опция, например для исключённого
из git файла `config/local.yaml`, которого нет на большинстве машин. Но если файл
СУЩЕСТВУЕТ и его невозможно использовать — содержимое не поддаётся разбору,
указан неподдерживаемый `format` или путь недоступен для чтения — выбрасывается
ошибка независимо от значения `optional`.

Граница проходит там же, где её проводит сам загрузчик: на проверке
существования файла. Раньше опечатка в опциональном YAML-файле пропускалась так же
легко, как и отсутствие самого файла, из-за чего приложение запускалось со
значениями по умолчанию и никак не сообщало, что указанный файл был
проигнорирован. Именно такой сбой `optional` меньше всего может себе позволить,
ведь оператор, создавший файл, уверен, что он применяется.

В коде эти два случая различаются программно — загрузчик помечает ошибку как
`malformed`, а не сопоставляет текст сообщения, поэтому поведение не изменится
при смене формулировок.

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
При `separator: '__'` переменная `APP_DATABASE__URL` преобразуется в `database.url`.

### Argv {#argv}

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

Обратите внимание на поле `data` (а не `value`). Это литеральный объект —
удобен для значений по умолчанию, ради которых не стоит заводить отдельный файл.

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

Загружает конфигурацию один раз при вызове `load()` / `reload()` (периодический
опрос **не** выполняется). Метод `ConfigLoaderService.loadRemote()` по умолчанию
использует `timeout: 5_000` мс и `retry: 3` попытки с экспоненциальной задержкой
от 200 мс до 2 с и случайным разбросом (jitter) при ответах `5xx`, `408`, `429`,
ошибке `AbortError` и временных сетевых сбоях.

## Порядок источников {#source-ordering}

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

Источники объединяются в том порядке, в котором они перечислены (глубокое слияние —
последующий источник перезаписывает предыдущий на уровне конечных ключей):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Вы также можете явно задать `priority` в базовом интерфейсе `IConfigSource`,
если естественный порядок неудобен.

## Типовая структура источников {#conventional-source-layout}

Распространённый подход:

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

- `default.yaml` — хранится в git, содержит разумные значения по умолчанию.
- `local.yaml` — игнорируется git, содержит локальные переопределения разработчика.
- Переменные окружения `APP_*` — продакшн-секреты и динамические параметры инфраструктуры.

Файлы для конкретных окружений (`production.yaml` и т. д.) можно загрузить,
добавив дополнительный источник, чей `path` вычисляется при запуске на основе
определения окружения в вашем приложении.

## Пользовательские источники {#custom-sources}

Вы можете реализовать собственный загрузчик, расширив `ConfigLoaderService` или
реализовав `IConfigSource` вместе с прослойкой регистрации. Оба экспортируются из
`@omnitron-dev/titan/module/config`.

## Антипаттерны {#anti-patterns}

- **Секреты в файлах, закоммиченных в git.** Файл `config/default.yaml`
  не должен содержать продакшн-секреты. Используйте переменные окружения или
  менеджер секретов.
- **Динамические пути к конфигурации из пользовательского ввода.** Это уязвимость
  внедрения конфигурации (config-injection). Используйте только статические пути
  или значения из доверенных источников.
- **Большая монолитная конфигурация.** В файле `default.yaml` на 500 строк сложно
  ориентироваться. Разбейте конфигурацию на файлы по доменам и загружайте их
  по отдельности.
