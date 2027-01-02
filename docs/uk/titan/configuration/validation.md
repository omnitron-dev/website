---
sidebar_position: 3
id: "uk/titan/configuration/validation"
slug: "/uk/docs/titan/configuration/validation"
title: "Валідація конфігурації"
description: "Перевірка конфігурації за схемою — помилка під час запуску, а не о 3-й ночі."
locale: "uk"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# Валідація конфігурації {#configuration-validation}

Типізована схема для вашої конфігурації — це найдешевший спосіб підвищити надійність. Помилки конфігурації призводять до збою під час запуску, а не до аварійної зупинки під час роботи через кілька годин.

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

:::warning{title=".default({}) на вкладеному об'єкті відкидає внутрішні значення за замовчуванням"}

У zod 4 `.default(v)` є **вихідним** (output) значенням за замовчуванням: коли ключ відсутній, `v` повертається як є, без парсингу. Тож `z.object({ tier: …default('memory') }).default({})` поверне `{}` — внутрішні значення за замовчуванням ніколи не застосуються, і `config.cache.tier` матиме значення `undefined`, хоча схема виглядає так, ніби цього не може бути. TypeScript відхилить це (значення за замовчуванням має відповідати вихідному типу), і не варто приводити тип примусово, щоб обійти цю перевірку.

`.prefault({})` — це **вхідне** (input) значення за замовчуванням: значення проходить парсинг, тому внутрішні значення за замовчуванням застосовуються, і ви отримуєте `{ tier: 'memory', ttlMs: 60000 }`. Повний запис об'єкта — `.default({ tier: 'memory', ttlMs: 60_000 })` — також працює, але за це доводиться вказувати кожне значення за замовчуванням двічі.
:::

Підключіть її. **Параметр `validateOnStartup` є обов'язковим** — він не має значення за замовчуванням, тому сама по собі схема нічим не перевіряється, і некоректна конфігурація завантажиться без жодного попередження:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Що відбувається під час запуску {#what-happens-at-boot}

1. Джерела завантажуються та об'єднуються в об'єкт-кандидат конфігурації.
2. Коли задано і `validateOnStartup: true`, і `schema`, `ConfigService.onInit()` перевіряє об'єднану конфігурацію за схемою (зверніть увагу: `ConfigValidatorService` викликає `schema.parse(config)` для перевірки коректності та відкидає розпарсену копію — він **не** заморожує `this.config` і **не** записує значення Zod `.default()` / `.prefault({})` назад у сире сховище `ConfigService`).
3. У разі успіху: завантажена конфігурація стає доступною через `ConfigService` (використовуйте `config.getTyped(AppConfigSchema)` або `ConfigModule.forFeature(name, schema)`, щоб отримати оброблений Zod об'єкт із застосованими значеннями за замовчуванням зі схеми).
4. У разі помилки: `ConfigService.onInit()` викидає `Errors.badRequest('Configuration validation failed', { errors })`, що проявляється як `TitanError` із кодом `BAD_REQUEST`. Окремого класу `ConfigValidationError` немає.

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

`path` — це шлях до проблеми Zod, об'єднаний через `.`, тому вкладене поле виглядає як `database.url`. Використовуйте це для швидкого виявлення помилок у CI: конфігурація, яка не проходить валідацію локально, не пройде її й у продакшені.

Це виконується лише тоді, коли задано і `validateOnStartup`, і `schema`, як показано вище.

## Значення за замовчуванням {#defaults}

Значення за замовчуванням на рівні схеми (`z.number().default(60_000)`) застосовуються під час читання через `config.getTyped(schema, path?)` або `ConfigModule.forFeature(name, schema)` (сама лише валідація під час запуску не записує значення за замовчуванням Zod назад для сирих викликів `config.get(...)` — передавайте резервний аргумент у `config.get(path, fallback)`, використовуйте `ConfigModule.forRoot({ defaults })`, коли `sources` не вказано, або ставте `{ type: 'object', data: { ... } }` першим елементом, коли задаєте явні `sources`). Це правильне місце для «розумних значень за замовчуванням для розробки»:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Не вказуйте тут значення за замовчуванням для продакшену — вони мають надходити з `production.yaml`, щоб бути явними.

## Приведення типів {#coercion}

`@omnitron-dev/titan/validation` повторно експортує стандартний Zod (`export { z } from 'zod'`) без власної обгортки приведення типів. Натомість `ConfigLoaderService.parseEnvValue()` попередньо розбирає рядки змінних середовища у булеві значення (`true` / `false`), цілі та дробові числа, `null` і JSON-масиви або JSON-об'єкти — тому поле `z.number()` чи `z.boolean()` отримує вже розпарсений примітив із джерела `env`. Дати **не** розбираються автоматично методом `parseEnvValue()` (вони залишаються рядками, якщо ваша схема не використовує `z.coerce.date()`).

## Валідація окремих секцій {#per-section-validation}

Ви можете провалідувати лише окремий фрагмент конфігурації, не завантажуючи всю схему:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` розбирає значення за шляхом `path` (або всю конфігурацію, якщо `path` не вказано) і викидає помилку в разі невідповідності.

Це корисно в динамічних модулях, параметри яких є піддеревом глобальної конфігурації.

## Брендовані типи для безпеки {#branded-types-for-safety}

Для значень, які ніколи не повинні випадково взаємозамінюватися (наприклад, URL-адреси та звичайні рядки), використовуйте метод `.brand` у Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

Тепер `DatabaseUrl` і `string` — це різні типи; ви не можете передати звичайний рядок туди, де очікується `DatabaseUrl`. Це відловлює помилки на кшталт «я забув прочитати потрібний ключ конфігурації» ще на рівні типів.

## Антипатерни {#anti-patterns}

- **Використання `z.unknown()` усюди.** Зводить нанівець весь сенс валідації. Використовуйте конкретні типи; якщо значення може мати одну з кількох структур, використовуйте об'єднання (union).
- **Валідація в коді замість схеми.** Перевірка під час виконання в `onInit` доречна для інваріантів, що залежать від стану (наприклад, відповідність схеми бази даних вашому коду), але не для структури конфігурації — саме для цього існує схема.
- **Необов'язкові поля або значення за замовчуванням для параметрів продакшену.** Використовуйте значення за замовчуванням для зручності під час розробки. Параметри продакшену мають бути обов'язковими, щоб відсутність будь-якого з них зупиняла запуск.
