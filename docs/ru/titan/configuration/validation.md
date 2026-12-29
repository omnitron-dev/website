---
sidebar_position: 3
id: "ru/titan/configuration/validation"
slug: "/ru/docs/titan/configuration/validation"
title: "Валидация конфигурации"
description: "Конфигурация, проверенная по схеме — падение при запуске, а не в три часа ночи."
locale: "ru"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Валидация конфигурации {#configuration-validation}

Типизированная схема для вашей конфигурации — самый дешёвый способ повысить надёжность. Ошибка в настройках становится сбоем при запуске, а не падением в рантайме спустя несколько часов.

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

В zod 4 `.default(v)` — это значение по умолчанию на **выходе**: когда ключ отсутствует, `v` возвращается как есть, без парсинга. Поэтому `z.object({ tier: …default('memory') }).default({})` даёт `{}` — внутренние значения по умолчанию не применяются, и `config.cache.tier` оказывается `undefined`, хотя схема выглядит так, будто этого не может быть. TypeScript отвергает такой код (значение по умолчанию должно соответствовать выходному типу), и это не стоит обходить приведением типов.

`.prefault({})` — это значение по умолчанию на **входе**: значение проходит парсинг, поэтому внутренние значения по умолчанию применяются, и вы получаете `{ tier: 'memory', ttlMs: 60000 }`. Полная запись объекта — `.default({ tier: 'memory', ttlMs: 60_000 })` — тоже работает, но ценой дублирования каждого значения по умолчанию.
:::

Подключите схему. **Параметр `validateOnStartup` обязателен** — у него нет значения по умолчанию, поэтому сама по себе схема ничем не парсится, и некорректная конфигурация загрузится без единой ошибки:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Что происходит при запуске {#what-happens-at-boot}

1. Источники загружаются и объединяются в кандидатный объект конфигурации.
2. Когда заданы и `validateOnStartup: true`, и `schema`, метод `ConfigService.onInit()` проверяет объединённую конфигурацию по схеме (обратите внимание: `ConfigValidatorService` вызывает `schema.parse(config)` для проверки корректности и отбрасывает распарсенную копию — он **не** замораживает `this.config` и **не** записывает значения Zod `.default()` / `.prefault({})` обратно в сырое хранилище `ConfigService`).
3. При успехе: загруженная конфигурация становится доступна через `ConfigService` (используйте `config.getTyped(AppConfigSchema)` или `ConfigModule.forFeature(name, schema)`, чтобы получить распарсенный Zod объект с применёнными значениями по умолчанию из схемы).
4. При ошибке: `ConfigService.onInit()` выбрасывает `Errors.badRequest('Configuration validation failed', { errors })`, что проявляется как `TitanError` с кодом `BAD_REQUEST`. Класса `ConfigValidationError` не существует.

Каждое некорректное поле передаётся в `details.errors`, по одной записи на каждую проблему Zod:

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

`path` — это путь к ошибке Zod, объединённый через `.`, поэтому вложенное поле записывается как `database.url`. Используйте это для раннего обнаружения ошибок в CI: конфигурация, не прошедшая валидацию локально, не пройдёт её и в продакшене.

Эта проверка выполняется только тогда, когда заданы оба параметра — `validateOnStartup` и `schema`, как показано выше.

## Значения по умолчанию {#defaults}

Значения по умолчанию на уровне схемы (`z.number().default(60_000)`) применяются при чтении через `config.getTyped(schema, path?)` или `ConfigModule.forFeature(name, schema)` (сама по себе валидация при запуске не записывает значения по умолчанию Zod обратно для прямых обращений `config.get(...)` — для сырых обращений передавайте резервное значение в `config.get(path, fallback)` или используйте `ConfigModule.forRoot({ defaults })`). Это подходящее место для «разумного значения по умолчанию для разработки»:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Не указывайте здесь продакшен-значения по умолчанию — они должны поступать из `production.yaml`, чтобы быть заданными явно.

## Приведение типов {#coercion}

`@omnitron-dev/titan/validation` реэкспортирует стандартный Zod (`export { z } from 'zod'`) без кастомной обёртки для приведения типов. Вместо этого `ConfigLoaderService.parseEnvValue()` предварительно парсит строки переменных окружения в булевы значения (`true` / `false`), целые числа и числа с плавающей точкой, `null`, а также JSON-массивы и JSON-объекты — поэтому поле `z.number()` или `z.boolean()` получает из источника `env` уже распарсенный примитив. Даты **не** парсятся автоматически функцией `parseEnvValue()` (они остаются строками, если только ваша схема не использует `z.coerce.date()`).

## Валидация отдельных секций {#per-section-validation}

Вы можете провалидировать только часть конфигурации, не загружая всю схему целиком:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` парсит значение по пути `path` (или всю конфигурацию, если `path` опущен) и выбрасывает исключение при несоответствии.

Это удобно в динамических модулях, параметры которых представляют собой поддерево глобальной конфигурации.

## Брендированные типы для безопасности {#branded-types-for-safety}

Для значений, которые никогда не должны случайно смешиваться друг с другом (например, URL и обычные строки), используйте `.brand` из Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

Теперь `DatabaseUrl` и `string` — это разные типы; вы не сможете передать обычную строку туда, где ожидается `DatabaseUrl`. Это отлавливает ошибки вроде «я забыл прочитать нужный ключ конфигурации» ещё на уровне типов.

## Антипаттерны {#anti-patterns}

- **`z.unknown()` повсюду.** Сводит на нет весь смысл. Используйте конкретные типы; если значение может принимать одну из нескольких форм, используйте объединение (union).
- **Валидация в коде вместо схемы.** Проверка в рантайме внутри `onInit` подходит для инвариантов, зависящих от состояния (например, что схема базы данных соответствует коду), но не для структуры конфигурации — для этого предназначена схема.
- **Необязательные поля или значения по умолчанию для продакшен-параметров.** Используйте значения по умолчанию для удобства разработки. Продакшен-параметры должны быть обязательными, чтобы отсутствие любого из них приводило к сбою при запуске.
