---
sidebar_position: 3
id: "ru/titan/configuration/validation"
slug: "/ru/docs/titan/configuration/validation"
title: "Валидация конфигурации"
description: "Конфигурация с проверкой по схеме — сбой при запуске, а не в три часа ночи."
locale: "ru"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# Валидация конфигурации {#configuration-validation}

Типизированная схема для вашей конфигурации — это самый дешёвый способ повысить надёжность. Ошибка в настройках приведёт к сбою при запуске, а не к падению во время работы спустя несколько часов.

## Определение схемы {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title=".default({}) на вложенном объекте сбрасывает внутренние значения по умолчанию"}

В zod 4 `.default(v)` задаёт **выходное** значение по умолчанию: если ключ
отсутствует, `v` возвращается как есть, без разбора. Поэтому
`z.object({ tier: …default('memory') }).default({})` вернёт `{}` —
внутренние значения по умолчанию не применяются, и `config.cache.tier`
окажется `undefined`, хотя схема выглядит так, будто этого не может быть.
TypeScript отклоняет такой вариант (значение по умолчанию должно
соответствовать выходному типу), и это ограничение не стоит обходить
приведением типов.

`.prefault({})` задаёт **входное** значение по умолчанию: значение проходит
разбор, поэтому внутренние значения по умолчанию применяются, и вы
получаете `{ tier: 'memory', ttlMs: 60000 }`. Полная запись объекта —
`.default({ tier: 'memory', ttlMs: 60_000 })` — тоже работает, но ценой
дублирования каждого значения по умолчанию.
:::

Подключите схему. **Параметр `validateOnStartup` обязателен** — у него нет
значения по умолчанию, поэтому схема сама по себе ничем не проверяется и
некорректная конфигурация загрузится молча:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Что происходит при запуске {#what-happens-at-boot}

1. Источники загружаются и объединяются в объект-кандидат конфигурации.
2. Когда заданы и `validateOnStartup: true`, и `schema`, метод
   `ConfigService.onInit()` проверяет объединённую конфигурацию по схеме
   (примечание: `ConfigValidatorService` вызывает `schema.parse(config)`
   для проверки валидности и отбрасывает разобранную копию — он **не**
   замораживает `this.config` и **не** записывает значения Zod `.default()` /
   `.prefault({})` обратно в исходное хранилище `ConfigService`).
3. При успехе: загруженная конфигурация становится доступной через
   `ConfigService` (используйте `config.getTyped(AppConfigSchema)` или
   `ConfigModule.forFeature(name, schema)`, чтобы получить объект после
   разбора Zod с применёнными значениями по умолчанию из схемы).
4. При ошибке: `ConfigService.onInit()` выбрасывает
   `Errors.badRequest('Configuration validation failed', { errors })`, что
   проявляется как `TitanError` с кодом `BAD_REQUEST`. Отдельного класса
   `ConfigValidationError` не существует.

Каждое некорректное поле передаётся в `details.errors`, по одной записи
на каждую ошибку Zod:

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` — это путь к ошибке Zod, объединённый через `.`, поэтому вложенное
поле выглядит как `database.url`. Используйте это для быстрого выявления
ошибок в CI: конфигурация, которая не проходит валидацию локально, не
пройдёт её и в production.

Эта проверка выполняется только тогда, когда заданы оба параметра —
`validateOnStartup` и `schema`, как показано выше.

## Значения по умолчанию {#defaults}

Значения по умолчанию на уровне схемы (`z.number().default(60_000)`)
применяются при чтении через `config.getTyped(schema, path?)` или
`ConfigModule.forFeature(name, schema)` (сама по себе валидация при
запуске не записывает значения по умолчанию Zod обратно для прямых
обращений `config.get(...)` — передавайте резервное значение в
`config.get(path, fallback)`, используйте `ConfigModule.forRoot({ defaults })`,
когда `sources` опущен, или укажите `{ type: 'object', data: { ... } }`
первым элементом при явном задании `sources`). Это подходящее место для
«разумного значения по умолчанию для разработки»:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Не добавляйте сюда значения по умолчанию для production — они должны
поступать из `production.yaml`, чтобы быть явными.

## Приведение типов {#coercion}

`@omnitron-dev/titan/validation` реэкспортирует стандартный Zod
(`export { z } from 'zod'`) без собственной обёртки приведения типов.
Вместо этого `ConfigLoaderService.parseEnvValue()` предварительно
разбирает строки переменных окружения в логические значения
(`true` / `false`), целые и дробные числа, `null`, а также JSON-массивы
и объекты — поэтому поля `z.number()` или `z.boolean()` получают из
источника `env` уже разобранный примитив. Даты **не** разбираются
автоматически в `parseEnvValue()` (они остаются строками, если в вашей
схеме не используется `z.coerce.date()`).

## Валидация по секциям {#per-section-validation}

Вы можете провалидировать только часть конфигурации, не загружая всю
схему целиком:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` разбирает значение по пути `path` (или всю
конфигурацию, если `path` не указан) и выбрасывает исключение, если оно
не соответствует схеме.

Это удобно в динамических модулях, параметры которых представляют собой
поддерево глобальной конфигурации.

## Брендированные типы для безопасности {#branded-types-for-safety}

Для значений, которые никогда не должны случайно подменять друг друга
(например, URL и обычные строки), используйте `.brand` из Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

Теперь `DatabaseUrl` и `string` — это разные типы; вы не сможете передать
обычную строку туда, где ожидается `DatabaseUrl`. Это отлавливает ошибки
вида «я забыл прочитать нужный ключ конфигурации» ещё на уровне типов.

## Антипаттерны {#anti-patterns}

- **`z.unknown()` повсюду.** Сводит на нет весь смысл. Используйте
  конкретные типы; если значение может принимать одну из нескольких
  форм, используйте объединение (union).
- **Валидация в коде вместо схемы.** Проверка во время выполнения в
  `onInit` уместна для инвариантов, зависящих от состояния (например, что
  схема базы данных соответствует вашему коду), но не для структуры
  конфигурации — именно для этого предназначена схема.
- **Необязательные поля или значения по умолчанию для параметров production.**
  Используйте значения по умолчанию для удобства в разработке.
  Параметры для production должны быть обязательными, чтобы при
  отсутствии одного из них запуск завершался ошибкой.
