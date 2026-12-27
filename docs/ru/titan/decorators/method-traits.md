---
sidebar_position: 3
id: "ru/titan/decorators/method-traits"
slug: "/ru/docs/titan/decorators/method-traits"
title: "Трейты методов"
description: "Композиция декораторов на одном методе — порядок, семантика и типовые стеки."
locale: "ru"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Трейты методов {#method-traits}

«Трейт метода» — это сквозная функциональность, применяемая через декоратор. У большинства методов есть один трейт или нет ни одного; некоторые методы объединяют сразу несколько.

## Два способа выразить одно и то же {#two-ways-to-express-the-same-thing}

`@Public(options)` принимает ту же конфигурацию, которую `@Auth`,
`@RateLimit`, `@Cache` и `@Audit` задают по отдельности. Оба стиля
эквивалентны.

### Встроенный стиль (один декоратор): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Композиционный стиль (стек декораторов): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Выберите стиль для своего проекта. Встроенный вариант лаконичнее;
композиционный читается сверху вниз и его проще группировать.

## Правило порядка (при композиции) {#the-order-rule-when-composing}

При объявлении декораторы вычисляются **снаружи внутрь**, а во время
вызова выполняются **изнутри наружу**.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

Сначала выполняется `@Validate`, затем `@RateLimit`, затем `@Auth`, а
`@Public` завершает диспетчеризацию. Порядок выполнения во время работы
критически важен для таких стеков, как «валидация до ограничения частоты
запросов», чтобы некорректные запросы не расходовали лимит.

## Типовые стеки {#common-stacks}

### Публичная конечная точка для чтения {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Кэш на самом внешнем уровне — попадания в кэш пропускают всё остальное.
- Ограничение частоты запросов перед валидацией.

### Аутентифицированная конечная точка для записи {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Ограничение частоты запросов применяется ко *всем* вызывающим сторонам (аутентифицированным или нет).
- Аутентификация проверяет область доступа (scope).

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

Внутренние методы используют `@Retry`, `@Memoize`, `@Timeout` (из
`/decorators/utility.ts`) и т. п., но не `@Public`, `@Auth` или
`@RateLimit`, которые имеют смысл только на границе сети.

## Сочетание с декораторами жизненного цикла {#combining-lifecycle-decorators}

`@PostConstruct` и `@PreDestroy` помечают методы для фаз жизненного цикла.
Они **не** комбинируются с трейтами методов — помеченный метод
выполняется во время жизненного цикла, а не как обёртка для обычного вызова.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Если вам нужна мемоизация при работе в жизненном цикле, вынесите
мемоизированную вспомогательную функцию:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Собственные трейты через `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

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

Пользовательские перехватчики комбинируются изнутри наружу вместе со встроенными.

## Уровень класса и уровень метода {#class-level-vs-method-level}

Многие трейты также поддерживают применение на уровне класса — они применяются
к каждому методу `@Public` в классе:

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

Декораторы уровня метода **переопределяют** декораторы уровня класса для
этого метода.

## Антипаттерны {#anti-patterns}

- **Кэш снаружи метода с проверкой аутентификации.** Попадания в кэш
  пропускают проверку аутентификации — любой, кто может прогреть кэш,
  сможет прочитать его содержимое. Размещайте `@Auth` снаружи `@Cache`
  или кэшируйте для каждого пользователя с помощью `keyGenerator`,
  включающего идентификатор пользователя.
- **Ограничение частоты запросов внутри аутентификации.** Неаутентифицированные
  злоумышленники нагружают ваш бэкенд аутентификации на полной скорости.
  Ограничивайте частоту *до* аутентификации (или применяйте ограничение
  частоты на уровне класса, чтобы оно охватывало все методы).
- **Валидация после ограничения частоты запросов на дешёвых конечных точках.**
  Некорректные запросы должны отклоняться до расходования лимита — место
  `@Validate` внутри (выполняется первым).
- **Объединение похожих декораторов.** `@Cache` и `@Memoize` вместе
  кэшируют один и тот же вызов дважды. Выберите один вариант — `@Cache`
  для общего кэша, `@Memoize` для кэша на уровне экземпляра.

→ Назад к разделу [Декораторы](./index.md).
