---
sidebar_position: 3
id: "ru/titan/configuration/validation"
slug: "/ru/docs/titan/configuration/validation"
title: "Валидация конфигурации"
description: "Конфигурация с проверкой по схеме — ошибка при запуске вместо сбоя в три часа ночи."
locale: "ru"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Валидация конфигурации {#configuration-validation}

Типизированная схема конфигурации — самый простой и доступный способ повысить надёжность. Ошибки конфигурации приведут к сбою при запуске, а не к падению приложения спустя несколько часов работы.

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

В zod 4 метод `.default(v)` задаёт значение по умолчанию **на выходе**: когда ключ отсутствует, `v` возвращается как есть, без парсинга. Поэтому `z.object({ tier: …default('memory') }).default({})` вернёт `{}` — внутренние значения по умолчанию не сработают, и `config.cache.tier` окажется `undefined`, хотя по схеме это кажется невозможным. TypeScript отклонит такой код (значение по умолчанию должно соответствовать выходному типу), и это приведение типов не стоит обходить.

Метод `.prefault({})` задаёт значение по умолчанию **на входе**: значение проходит парсинг, поэтому применяются внутренние значения по умолчанию, и вы получаете `{ tier: 'memory', ttlMs: 60000 }`. Полная запись объекта — `.default({ tier: 'memory', ttlMs: 60_000 })` — тоже работает, но ценой дублирования каждого значения по умолчанию.
:::

Подключите схему. **Параметр `validateOnStartup` обязателен** — у него нет значения по умолчанию, поэтому сама по себе схема не проверяется, и некорректная конфигурация загрузится без каких-либо предупреждений:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Что происходит при запуске {#what-happens-at-boot}

1. Источники загружаются и объединяются в объект-кандидат конфигурации.
2. Кандидат проходит парсинг и проверку по схеме.
3. При успехе: типизированный результат замораживается и предоставляется через `ConfigService`.
4. При ошибке: `ConfigService.initialize()` выбрасывает `Errors.badRequest('Configuration validation failed', { errors })`, что проявляется как `TitanError` с кодом `BAD_REQUEST`. Отдельного класса `ConfigValidationError` нет.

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

`path` представляет собой путь к проблеме Zod, объединённый через `.`, поэтому вложенное поле выглядит как `database.url`. Используйте это для раннего обнаружения ошибок в CI: конфигурация, которая не проходит валидацию локально, не пройдёт её и в продакшене.

Эта проверка выполняется только в том случае, если заданы оба параметра — `validateOnStartup` и `schema`, как показано выше.

## Значения по умолчанию {#defaults}

Значения по умолчанию на уровне схемы (`z.number().default(60_000)`) применяются, когда ни один источник не задаёт значение. Это подходящее место для «разумного значения по умолчанию для разработки»:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Не указывайте здесь значения по умолчанию для продакшена — они должны поступать из `production.yaml`, чтобы оставаться явными.

## Приведение типов {#coercion}

`@omnitron-dev/titan/validation` предоставляет Zod с включённым приведением типов для источников из переменных окружения. Поле `z.number()` может считать значение из строки `"3000"` и привести его к числу. То же самое касается логических значений и дат.

Для более строгого парсинга (когда источник обязан предоставлять точный тип) используйте `z.number().strict()` и т. п.

## Валидация отдельных секций {#per-section-validation}

Вы можете провалидировать только часть конфигурации, не загружая всю схему целиком:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` разбирает значение по пути `path` (или всю конфигурацию, если `path` не указан) и выбрасывает исключение, если оно не соответствует схеме.

Это удобно в динамических модулях, параметры которых представляют собой поддерево глобальной конфигурации.

## Брендированные типы для безопасности {#branded-types-for-safety}

Для значений, которые никогда не должны случайно преобразовываться друг в друга (например, URL и обычные строки), используйте `.brand` из Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

Теперь `DatabaseUrl` и `string` — разные типы; вы не сможете передать обычную строку туда, где ожидается `DatabaseUrl`. Это позволяет отлавливать ошибки вида «я забыл прочитать нужный ключ конфигурации» ещё на уровне типов.

## Антипаттерны {#anti-patterns}

- **`z.unknown()` повсюду.** Теряет весь смысл схемы. Используйте конкретные типы; если значение может принимать одну из нескольких структур, используйте объединение.
- **Валидация в коде вместо схемы.** Проверка во время выполнения в `onInit` уместна для инвариантов, зависящих от состояния (например, схема базы данных соответствует коду), но не для структуры конфигурации — для этого предназначена схема.
- **Опциональность вместо значений по умолчанию для продакшен-параметров.** Используйте значения по умолчанию для удобства в разработке. Параметры для продакшена должны быть обязательными, чтобы отсутствие любого из них приводило к сбою при запуске.
