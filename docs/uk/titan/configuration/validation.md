---
sidebar_position: 3
id: "uk/titan/configuration/validation"
slug: "/uk/docs/titan/configuration/validation"
title: "Валідація конфігурації"
description: "Перевірка конфігурації за схемою — помилка при запуску, а не о 3-й ночі."
locale: "uk"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Валідація конфігурації {#configuration-validation}

Типізована схема для вашої конфігурації — це найпростіший спосіб підвищити надійність. Неправильна конфігурація призведе до збою ще на старті, а не під час роботи за кілька годин.

## Визначення схеми {#defining-a-schema}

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

:::warning{title=".default({}) на вкладеному об'єкті скидає внутрішні значення за замовчуванням"}

У zod 4 `.default(v)` є значенням за замовчуванням для **виходу** (output): коли ключ відсутній, `v` повертається як є, без парсингу. Тож `z.object({ tier: …default('memory') }).default({})` поверне `{}` — внутрішні значення за замовчуванням ніколи не застосуються, і `config.cache.tier` буде `undefined`, хоча схема виглядатиме так, ніби це неможливо. TypeScript відхиляє такий код (значення за замовчуванням має відповідати вихідному типу), і не варто обходити це приведенням типів.

`.prefault({})` — це значення за замовчуванням для **входу** (input): значення проходить парсинг, тому внутрішні значення за замовчуванням застосовуються, і ви отримуєте `{ tier: 'memory', ttlMs: 60000 }`. Повний запис об'єкта — `.default({ tier: 'memory', ttlMs: 60_000 })` — також працює, але доведеться вказувати кожне значення за замовчуванням двічі.
:::

Підключіть схему. **`validateOnStartup` є обов'язковим** — воно не має значення за замовчуванням, тож сама по собі схема нічим не перевіряється, і некоректна конфігурація завантажиться мовчки:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Що відбувається під час запуску {#what-happens-at-boot}

1. Джерела завантажуються та об'єднуються в об'єкт-кандидат конфігурації.
2. Коли задані обидва параметри `validateOnStartup: true` та `schema`,
   `ConfigService.onInit()` валідує об'єднану конфігурацію за схемою
   (зверніть увагу: `ConfigValidatorService` запускає `schema.parse(config)` для перевірки
   коректності й відкидає розпарсену копію — він **не** заморожує `this.config`
   і **не** записує значення Zod `.default()` / `.prefault({})` назад у
   сире сховище `ConfigService`).
3. У разі успіху: завантажена конфігурація надається через `ConfigService` (використовуйте
   `config.getTyped(AppConfigSchema)` або `ConfigModule.forFeature(name, schema)`,
   щоб отримати розпарсений Zod об'єкт із застосованими значеннями за замовчуванням зі схеми).
4. У разі помилки: `ConfigService.onInit()` викидає
   `Errors.badRequest('Configuration validation failed', { errors })`,
   що проявляється як `TitanError` із кодом `BAD_REQUEST`. Класу
   `ConfigValidationError` не існує.

Кожне некоректне поле передається в `details.errors` — по одному запису на кожну проблему Zod:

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

`path` — це шлях проблеми Zod, об'єднаний через `.`, тож вкладене поле матиме вигляд
`database.url`. Використовуйте це для швидкого виявлення помилок у CI: конфігурація, яка не проходить
валідацію локально, не пройде її й у продакшені.

Це виконується лише тоді, коли задані обидва параметри `validateOnStartup` і `schema`, як
показано вище.

## Значення за замовчуванням {#defaults}

Значення за замовчуванням на рівні схеми (`z.number().default(60_000)`) застосовуються під час читання через
`config.getTyped(schema, path?)` або `ConfigModule.forFeature(name, schema)`
(сама по собі валідація при запуску не записує значення за замовчуванням Zod назад у сирі
виклики `config.get(...)` — передавайте резервний аргумент у `config.get(path, fallback)`
або використовуйте `ConfigModule.forRoot({ defaults })` для сирих звернень). Це слушне
місце для «розумного значення за замовчуванням для розробки»:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Не розміщуйте тут продакшен-значення за замовчуванням — вони мають надходити з
`production.yaml`, щоб бути явними.

## Приведення типів {#coercion}

`@omnitron-dev/titan/validation` реекспортує стандартний Zod (`export { z } from 'zod'`)
без власної обгортки для приведення типів. Натомість `ConfigLoaderService.parseEnvValue()`
попередньо парсить рядки змінних середовища у булеві значення (`true` / `false`),
цілі числа або числа з рухомою комою, `null`, а також JSON-масиви й об'єкти — тож поле `z.number()` або
`z.boolean()` отримує вже розпарсений примітив із джерела `env`. Дати
**не** парсяться автоматично методом `parseEnvValue()` (вони залишаються рядками, якщо ваша
схема не використовує `z.coerce.date()`).

## Валідація окремих секцій {#per-section-validation}

Ви можете валідувати лише окрему частину конфігурації, не завантажуючи
всю схему:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` парсить значення за шляхом `path` (або всю
конфігурацію, якщо `path` не вказано) і викидає помилку в разі невідповідності.

Корисно в динамічних модулях, параметри яких є піддеревом глобальної
конфігурації.

## Брендовані типи для безпеки {#branded-types-for-safety}

Для значень, які ніколи не повинні випадково змішуватися одне з одним (наприклад, URL і
звичайні рядки), використовуйте `.brand` із Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

Тепер `DatabaseUrl` і `string` — це різні типи; ви не можете передати
звичайний рядок туди, де очікується `DatabaseUrl`. Це відловлює помилки на кшталт «я забув
прочитати правильний ключ конфігурації» ще на рівні типів.

## Антипатерни {#anti-patterns}

- **`z.unknown()` усюди.** Нівелює всю суть. Використовуйте конкретні
  типи; якщо значення може мати одну з кількох структур, застосовуйте об'єднання (`union`).
- **Валідація в коді замість схеми.** Перевірка під час виконання
  в `onInit` доречна для інваріантів, що залежать від стану (наприклад, чи відповідає схема
  бази даних коду), але не для структури конфігурації — для цього
  є схема.
- **Необов'язкові поля чи значення за замовчуванням для продакшену.** Використовуйте значення за замовчуванням для
  зручності під час розробки. Продакшен-параметри мають бути обов'язковими,
  щоб відсутність будь-якого з них зупиняла запуск.
