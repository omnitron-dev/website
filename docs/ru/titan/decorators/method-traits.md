---
sidebar_position: 3
id: "ru/titan/decorators/method-traits"
slug: "/ru/docs/titan/decorators/method-traits"
title: "Трейты методов"
description: "Композиция декораторов на одном методе — порядок, семантика и типовые комбинации."
locale: "ru"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Трейты методов {#method-traits}

«Трейт метода» — это сквозная функциональность, применяемая через декоратор.
У большинства методов есть один трейт или ни одного; некоторые методы объединяют сразу несколько.

## Два способа выразить одно и то же {#two-ways-to-express-the-same-thing}

`@Public(options)` принимает те же метаданные, которые `@Auth`, `@RateLimit` и
`@Cache` задают по отдельности (декоратора `@Audit` не существует; `audit` и
`prefetch` есть только как ключи метаданных внутри `@Public(options)`).

> **Примечание о выполнении в runtime:** Netron применяет `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` и `holds` во время диспетчеризации. `@RateLimit`, `@Cache`,
> `audit` и `prefetch` из `@omnitron-dev/titan/decorators` только сохраняют
> метаданные Reflect — Netron **не** применяет по ним ограничение частоты запросов или кэширование
> ответов. Ограничивайте частоту запросов через `TransportRequestLimiter`, HTTP-middleware
> или `@omnitron-dev/titan-ratelimit`, а для общего кэширования используйте `@omnitron-dev/titan-cache`.

### Встроенный стиль (один декоратор): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Композиционный стиль (стек декораторов): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Выберите единый стиль для проекта. Встроенный вариант лаконичнее; композиционный читается сверху вниз
и легко группируется.

## Правило порядка (при композиции) {#the-order-rule-when-composing}

Декораторы метаданных (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
вызывают только `Reflect.defineMetadata(...)` — изменение их порядка **не** меняет
порядок выполнения при вызове, который управляется фиксированным конвейером запросов
Netron (допуск транспорта → аутентификация/авторизация → валидация входных данных
через `@Contract` на уровне класса → вызов метода). Помните, что `@Validate` выполняется только при обёртке через
`new ValidationMiddleware(new ValidationEngine())`; для автоматической валидации входных данных Netron RPC
добавьте `@Contract` на уровне класса над `@Service`.

Оборачивающие перехватчики (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` и пользовательские декораторы `createMethodInterceptor`)
подменяют `descriptor.value`: TypeScript применяет декораторы снизу вверх, поэтому
внешняя обёртка выполняется **первой** при входе в вызов и **последней** при возврате.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Типовые комбинации {#common-stacks}

### Публичный эндпоинт для чтения {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Аутентифицированный эндпоинт для записи {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Задавайте квоты частоты запросов на транспорт или клиента с помощью `TransportRequestLimiter` или
  `@omnitron-dev/titan-ratelimit`.
- Проверка аутентификации обеспечивает наличие требуемой области доступа до запуска обработчика.

### Эндпоинт только для администраторов {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Без ограничения частоты запросов — административные операции выполняются осознанно и редко.
Без кэширования — административные операции должны выполняться всегда.

### Внутренний метод (не RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Во внутренних методах используются `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (все они
экспортируются из `@omnitron-dev/titan/decorators`) — а не `@Public` или `@Auth`,
которые применяются на границе RPC.

## Совмещение с декораторами жизненного цикла {#combining-lifecycle-decorators}

`@PostConstruct` и `@PreDestroy` отмечают методы для фаз жизненного цикла.
Они **не** комбинируются с трейтами методов — отмеченный метод
выполняется во время жизненного цикла, а не как обёртка для обычного вызова.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Если при работе жизненного цикла вам требуется мемоизация, вынесите мемоизированный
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

Если вам нужен трейт, которого нет среди встроенных, напишите собственный:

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

Пользовательские перехватчики комбинируются со встроенными изнутри наружу.

## Уровень класса и уровень метода {#class-level-vs-method-level}

`@Auth`, `@RateLimit` и `@Cache` — это **декораторы исключительно для методов**: их применение
к классу приведёт к ошибке компиляции TypeScript и запишет метаданные, к которым
обработчик методов Netron никогда не обращается. Значения по умолчанию для всего сервиса указываются в `@Service(...)`
(например, `transports` или `contract`) или в middleware Netron, тогда как
авторизация на уровне метода задаётся непосредственно на каждом методе `@Public()`.

> **Типы параметра транспорта различаются:** `@Service({ transports })` принимает
> **экземпляры** `ITransport[]` (передача строк выбрасывает `BadRequest` в момент
> декорирования класса), тогда как `@Public({ transports })` принимает массив имён транспортов
> `string[]`.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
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

- **Применение `@Auth` или `@RateLimit` к классу.** Оба являются декораторами
  только для методов; указывайте `@Auth` на каждом защищённом методе `@Public()`.
- **Расчёт на то, что `@RateLimit` / `@Cache` (содержащие только метаданные) сработают во время выполнения.**
  Ни один из них не выполняется в runtime Netron; вместо этого используйте `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` и `@omnitron-dev/titan-cache`.
- **Предположение, что порядок объявления декораторов меняет конвейер Netron.**
  Декораторы метаданных (`@Public`, `@Auth`, `@Validate`) не оборачивают метод;
  по порядку складываются только обёртки `createMethodInterceptor`.
- **Совместное использование `@Memoize` на уровне экземпляра между разными аутентифицированными субъектами.**
  `@Memoize` строит ключ исключительно по сериализованным аргументам — никогда не используйте его на методах,
  результат которых зависит от личности вызывающего, без включения субъекта в ключ.

→ Назад к разделу [Декораторы](./index.md).
