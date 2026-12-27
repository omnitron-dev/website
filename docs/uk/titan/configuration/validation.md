---
sidebar_position: 3
id: "uk/titan/configuration/validation"
slug: "/uk/docs/titan/configuration/validation"
title: "Валідація конфігурації"
description: "Конфігурація з перевіркою схеми — падіння під час запуску, а не о 3-й ночі."
locale: "uk"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Валідація конфігурації {#configuration-validation}

Типізована схема для вашої конфігурації — це найдешевший спосіб підвищити надійність, яким ви можете скористатися. Помилки конфігурації стають збоями під час запуску, а не падіннями під час виконання через кілька годин.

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

У zod 4 `.default(v)` є **вихідним** значенням за замовчуванням: коли ключ відсутній, `v` повертається як є, без парсингу. Тож `z.object({ tier: …default('memory') }).default({})` поверне `{}` — внутрішні значення за замовчуванням ніколи не застосовуються, і `config.cache.tier` матиме значення `undefined`, хоча схема виглядає так, ніби цього не може бути. TypeScript відхиляє це (значення за замовчуванням має відповідати вихідному типу), і цю перевірку не варто обходити приведенням типів.

`.prefault({})` — це **вхідне** значення за замовчуванням: значення проходить парсинг, тому внутрішні значення за замовчуванням застосовуються, і ви отримуєте `{ tier: 'memory', ttlMs: 60000 }`. Повний запис об'єкта — `.default({ tier: 'memory', ttlMs: 60_000 })` — також працює, але ціною дублювання кожного значення за замовчуванням.
:::

Підключіть її. **Параметр `validateOnStartup` є обов'язковим** — він не має значення за замовчуванням, тож сама по собі схема нічим не парситься, і невалідна конфігурація завантажиться мовчки:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Що відбувається під час запуску {#what-happens-at-boot}

1. Джерела завантажуються та об'єднуються в об'єкт-кандидат конфігурації.
2. Кандидат парситься відповідно до схеми.
3. У разі успіху: типізований результат заморожується та надається через `ConfigService`.
4. У разі помилки: `ConfigService.initialize()` викидає `Errors.badRequest('Configuration validation failed', { errors })`, що проявляється як `TitanError` із кодом `BAD_REQUEST`. Окремого класу `ConfigValidationError` немає.

Кожне невалідне поле передається в `details.errors`, по одному запису на кожну проблему Zod:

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

`path` — це шлях проблеми Zod, об'єднаний через `.`, тож вкладене поле виглядає як `database.url`. Використовуйте це для швидкого виявлення помилок у CI: конфігурація, яка не проходить валідацію локально, не пройде її і в продакшені.

Це виконується лише тоді, коли задано обидва параметри — `validateOnStartup` і `schema`, як показано вище.

## Значення за замовчуванням {#defaults}

Значення за замовчуванням на рівні схеми (`z.number().default(60_000)`) застосовуються, коли жодне джерело не надає значення. Це доречне місце для «розумних значень за замовчуванням для розробки»:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Не розміщуйте тут продакшен-значення за замовчуванням — вони мають надходити з `production.yaml`, щоб бути явними.

## Приведення типів {#coercion}

`@omnitron-dev/titan/validation` надає Zod з увімкненим приведенням типів для джерел зі змінних середовища. Поле `z.number()` може зчитати значення з рядка `"3000"` і привести його до числа. Те саме стосується булевих значень і дат.

Для суворішого парсингу (джерело має надавати саме правильний тип) використовуйте `z.number().strict()` тощо.

## Посекційна валідація {#per-section-validation}

Ви можете валідувати лише окрему частину конфігурації без завантаження всієї схеми:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` парсить значення за шляхом `path` (або всю конфігурацію, якщо `path` не вказано) і викидає помилку, якщо воно не відповідає схемі.

Це корисно в динамічних модулях, параметри яких є піддеревом глобальної конфігурації.

## Брендовані типи для безпеки {#branded-types-for-safety}

Для значень, які ніколи не повинні випадково взаємозамінюватися (наприклад, URL-адреси та звичайні рядки), використовуйте `.brand` із Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

Тепер `DatabaseUrl` і `string` є різними типами; ви не зможете передати звичайний рядок туди, де очікується `DatabaseUrl`. Це відловлює помилки на кшталт «я забув прочитати правильний ключ конфігурації» на рівні типів.

## Антипатерни {#anti-patterns}

- **`z.unknown()` усюди.** Нівелює сам сенс валідації. Використовуйте конкретні типи; якщо значення може мати одну з кількох форм, використовуйте union.
- **Валідація в коді замість схеми.** Перевірка під час виконання в `onInit` доречна для інваріантів, що залежать від стану (схема бази даних відповідає коду), але не для структури конфігурації — саме для цього призначена схема.
- **Необов'язкові поля або значення за замовчуванням для продакшен-параметрів.** Використовуйте значення за замовчуванням для зручності розробки. Продакшен-параметри мають бути обов'язковими, щоб відсутність будь-якого з них зупиняла запуск.
