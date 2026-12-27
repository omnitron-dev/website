---
sidebar_position: 3
id: "uk/titan/decorators/method-traits"
slug: "/uk/docs/titan/decorators/method-traits"
title: "Риси методів"
description: "Компонування декораторів на одному методі — порядок, семантика, поширені комбінації."
locale: "uk"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Риси методів {#method-traits}

«Риса методу» (method trait) — це наскрізна функціональність, що застосовується через декоратор.
Більшість методів мають одну рису або не мають жодної; деякі методи поєднують декілька.

## Два способи виразити те саме {#two-ways-to-express-the-same-thing}

`@Public(options)` приймає ту саму конфігурацію, яку `@Auth`,
`@RateLimit`, `@Cache` та `@Audit` задають окремо. Обидва стилі
є еквівалентними.

### Вбудований стиль (один декоратор): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Компонований стиль (стек декораторів): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Оберіть один стиль для всього проєкту. Вбудований стиль лаконічніший; компонований читається згори донизу
і легко групується.

## Правило порядку (під час компонування) {#the-order-rule-when-composing}

Декоратори обчислюються **ззовні всередину** під час оголошення, а виконуються
**зсередини назовні** під час виклику.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

Спочатку виконується `@Validate`, потім `@RateLimit`, далі `@Auth`, і нарешті `@Public`
завершує диспетчеризацію. Порядок виконання під час роботи програми є критичним для таких комбінацій, як
«валідація перед обмеженням частоти запитів», щоб некоректні запити не витрачали ліміт запитів.

## Поширені комбінації {#common-stacks}

### Публічний ендпоінт для читання {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Кеш ззовні — влучання в кеш пропускають усе інше.
- Обмеження частоти запитів перед валідацією.

### Автентифікований ендпоінт для запису {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Обмеження частоти запитів застосовується до *усіх* клієнтів (автентифікованих чи ні).
- Автентифікація перевіряє область доступу.

### Ендпоінт лише для адміністраторів {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Без обмеження частоти запитів — адміністративні операції є усвідомленими та нечастими.
Без кешу — адміністративні операції мають виконуватися завжди.

### Внутрішній метод (не RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Внутрішні методи використовують `@Retry`, `@Memoize`, `@Timeout` (з
`/decorators/utility.ts`) тощо — але не `@Public`, `@Auth` чи
`@RateLimit`, які мають сенс лише на межі мережі.

## Комбінування з декораторами життєвого циклу {#combining-lifecycle-decorators}

`@PostConstruct` і `@PreDestroy` позначають методи для фаз життєвого циклу.
Вони **не** поєднуються з рисами методів — позначений метод
виконується під час життєвого циклу, а не як обгортка для звичайного виклику.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Якщо вам потрібна мемоізація під час роботи в життєвому циклі, винесіть мемоізований
допоміжний метод:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Власні риси через `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Якщо вам потрібна риса, яку не покривають вбудовані декоратори, напишіть власну:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Використання:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Власні перехоплювачі компонуються з вбудованими в порядку зсередини назовні.

## Рівень класу проти рівня методу {#class-level-vs-method-level}

Багато рис також підтримують застосування на рівні класу — вони застосовуються до
кожного методу `@Public` у класі:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

Декоратори на рівні методу **перевизначають** декоратори рівня класу для цього
методу.

## Антипатерни {#anti-patterns}

- **Кеш зовні методу, захищеного автентифікацією.** Влучання в кеш пропускають
  перевірку автентифікації — будь-хто, хто може прогріти кеш, зможе прочитати його вміст. Розміщуйте
  `@Auth` зовні від `@Cache` або кешуйте окремо для кожного користувача за допомогою `keyGenerator`,
  який включає ідентифікатор користувача.
- **Обмеження частоти запитів усередині автентифікації.** Неавтентифіковані зловмисники навантажуватимуть
  ваш бекенд автентифікації на повній швидкості. Застосовуйте обмеження частоти запитів *перед* автентифікацією (або
  на рівні класу, щоб воно охоплювало всі методи).
- **Валідація після обмеження частоти запитів на дешевих ендпоінтах.** Некоректні
  запити мають відхилятися до того, як витратять ліміт запитів —
  `@Validate` має бути всередині (виконуватися першим).
- **Поєднання схожих декораторів.** `@Cache` і `@Memoize` разом
  кешують один і той самий виклик двічі. Оберіть один — `@Cache` для спільного кешу,
  `@Memoize` для кешу на рівні екземпляра.

→ Повернутися до розділу [Декоратори](./index.md).
