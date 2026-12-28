---
sidebar_position: 3
id: "ru/titan/decorators/method-traits"
slug: "/ru/docs/titan/decorators/method-traits"
title: "Трейты методов"
description: "Композиция декораторов на одном методе — порядок применения, семантика, типовые стеки."
locale: "ru"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Трейты методов {#method-traits}

«Трейт метода» (method trait) — это сквозная функциональность, применяемая с помощью декоратора.
У большинства методов один трейт или их нет вовсе; у некоторых методов объединяются сразу несколько.

## Два способа выразить одно и то же {#two-ways-to-express-the-same-thing}

`@Public(options)` принимает те же метаданные, которые `@Auth`, `@RateLimit` и
`@Cache` задают по отдельности (декоратора `@Audit` не существует; `audit` и
`prefetch` существуют только как ключи метаданных внутри `@Public(options)`).

> **Примечание о применении во время выполнения:** Netron обеспечивает выполнение `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` и `holds` на этапе диспетчеризации. `@RateLimit`, `@Cache`,
> `audit` и `prefetch` из `@omnitron-dev/titan/decorators` лишь сохраняют
> метаданные Reflect — Netron **не** ограничивает частоту запросов и не кэширует ответы
> на их основе. Ограничение частоты запросов настраивайте через `TransportRequestLimiter`, HTTP-middleware
> или `@omnitron-dev/titan-ratelimit`, а для общего кэширования используйте `@omnitron-dev/titan-cache`.

### Встроенный вариант (один декоратор): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Составной вариант (стек декораторов): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Выбирайте стиль в рамках проекта. Встроенный вариант лаконичнее; составной читается сверху вниз
и легко группируется.

## Правило порядка (при композиции) {#the-order-rule-when-composing}

Декораторы метаданных (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
вызывают только `Reflect.defineMetadata(...)` — изменение их порядка **не** влияет на
порядок выполнения при вызове, которым управляет фиксированный конвейер запросов Netron
(допуск транспорта → аутентификация/авторизация → валидация →
вызов метода).

Оборачивающие перехватчики (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` и пользовательские декораторы `createMethodInterceptor`)
перезаписывают `descriptor.value`: TypeScript применяет декораторы снизу вверх, поэтому
самая внешняя обёртка выполняется **первой** при входе в вызов и **последней** при возврате.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Типовые стеки {#common-stacks}

### Публичная конечная точка для чтения {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Конечная точка для записи с аутентификацией {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Ограничивайте квоты запросов по транспорту или на клиента с помощью `TransportRequestLimiter` или
  `@omnitron-dev/titan-ratelimit`.
- Аутентификация проверяет требуемую область доступа до запуска обработчика.

### Конечная точка только для администраторов {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Без ограничения частоты запросов — административные операции выполняются осознанно и редко.
Без кэша — административные операции должны выполняться всегда.

### Внутренний метод (не RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Во внутренних методах используются `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (все
экспортируются из `@omnitron-dev/titan/decorators`), но не `@Public` или `@Auth`,
которые применяются на границе RPC.

## Комбинирование с декораторами жизненного цикла {#combining-lifecycle-decorators}

`@PostConstruct` и `@PreDestroy` отмечают методы для фаз жизненного цикла.
Они **не** комбинируются с трейтами методов — отмеченный метод
выполняется в рамках жизненного цикла, а не как обёртка для обычного вызова.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Если вам нужна мемоизация при работе в фазе жизненного цикла, вынесите мемоизированный
вспомогательный метод:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Пользовательские трейты через `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Если вам нужен трейт, которого нет среди встроенных, напишите свой собственный:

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

Использование:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Пользовательские перехватчики оборачивают метод изнутри наружу вместе со встроенными.

## Уровень класса и уровень метода {#class-level-vs-method-level}

`@Auth`, `@RateLimit` и `@Cache` являются **декораторами только для методов** — попытка
применить их к классу приведёт к ошибке компиляции TypeScript и запишет метаданные, к которым
считыватель методов Netron никогда не обращается. Настройки уровня сервиса должны задаваться в `@Service(...)`
(например, `transports`) или в middleware Netron, а авторизация на уровне метода
указывается непосредственно на каждом методе `@Public()`:

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Антипаттерны {#anti-patterns}

- **Применение `@Auth` или `@RateLimit` к классу.** Оба декоратора предназначены только
  для методов; указывайте `@Auth` на каждом защищённом методе `@Public()`.
- **Расчёт на срабатывание `@RateLimit` / `@Cache`, задающих только метаданные.**
  Ни один из них не выполняется во время работы Netron; используйте вместо них `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` и `@omnitron-dev/titan-cache`.
- **Предположение, что порядок объявления декораторов меняет конвейер Netron.**
  Декораторы метаданных (`@Public`, `@Auth`, `@Validate`) не оборачивают метод;
  в порядке объявления наслаиваются только обёртки `createMethodInterceptor`.
- **Совместное использование `@Memoize` на уровне экземпляра между аутентифицированными субъектами.**
  `@Memoize` формирует ключ исключительно по сериализованным аргументам — никогда не используйте его на методах,
  результат которых зависит от личности вызывающего, не включив идентификатор субъекта в ключ.

→ Назад к разделу [Декораторы](./index.md).
