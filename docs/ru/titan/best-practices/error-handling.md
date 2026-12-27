---
sidebar_position: 2
id: "ru/titan/best-practices/error-handling"
slug: "/ru/docs/titan/best-practices/error-handling"
title: "Обработка ошибок"
description: "Как выбрасывать нужную ошибку в нужном месте и для нужного вызывающего кода."
locale: "ru"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# Обработка ошибок {#error-handling}

Три правила и несколько паттернов.

## Правило 1 — Выбрасывайте типизированные ошибки на границе {#rule-1--throw-typed-errors-at-the-boundary}

Каждый метод с декоратором `@Public` должен выбрасывать `TitanError` (через пространство имён `Errors` или его подклассы) при сбоях, видимых клиенту. Обычный `Error` превращается в `INTERNAL_ERROR` (статус 500) — клиент увидит лишь непрозрачную ошибку сервера.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Фреймворк сохраняет код, статус и детали при передаче по сети. Клиенты могут проверять `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` и обрабатывать типизированную ошибку.

## Правило 2 — Не перехватывайте то, что не можете обработать {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Теперь вызывающий код получает `null` по двум разным причинам (нет данных или произошёл сбой). Вышестоящий сбой становится невидимым.

Лучше:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Или, если нужен запасной вариант:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

try {
  return await this.upstream.fetch();
} catch (e) {
  if (isOperationalError(e)) {
    this.logger.warn({ err: e }, 'upstream unavailable, using cache');
    return await this.cache.get();
  }
  throw e;
}
```

Перехватывайте то, что можете обработать. Пробрасывайте дальше то, что не можете.

## Правило 3 — Сценарии сбоев должны быть явными {#rule-3--failure-modes-should-be-explicit}

Метод, который может завершиться с ошибкой по разным причинам, должен сигнализировать о них с помощью разных значений `ErrorCode`. Вызывающий код ветвится по коду ошибки, а не по разбору текста сообщения.

```typescript
import { Errors, DomainError, defineDomainCodes } from '@omnitron-dev/titan/errors';

const BillingCodes = defineDomainCodes('BILLING', {
  INSUFFICIENT_FUNDS: { status: 409, message: 'Insufficient funds' },
  ACCOUNT_FROZEN:     { status: 403, message: 'Account frozen'    },
});

class BillingAccounts {
  constructor(private readonly repo: AccountRepository) {}

  @Public()
  async transfer(from: string, to: string, amount: number) {
    const fromAcct = await this.repo.find(from);
    if (!fromAcct) throw Errors.notFound('account', from);

    const toAcct = await this.repo.find(to);
    if (!toAcct) throw Errors.notFound('account', to);

    if (fromAcct.balance < amount) {
      throw new DomainError({
        domainCode: BillingCodes.INSUFFICIENT_FUNDS,
        httpStatus: 409,
        message:    'Insufficient funds',
        details:    { available: fromAcct.balance, required: amount },
      });
    }

    if (fromAcct.frozen) {
      throw new DomainError({
        domainCode: BillingCodes.ACCOUNT_FROZEN,
        httpStatus: 403,
        message:    'Account frozen',
        details:    { accountId: from },
      });
    }

    return this.repo.transfer(from, to, amount);
  }
}
```

Клиент проверяет код ошибки (или использует `isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`), чтобы различить причины.

## Паттерны {#patterns}

### Оборачивайте ошибки сторонних библиотек {#wrap-third-party-errors}

Внешние библиотеки выбрасывают собственные классы ошибок. Оборачивайте их на границе, чтобы остальной ваш код (и ваши клиенты) видели ошибки Titan:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

async findById(id: string) {
  try {
    return await this.db.users.findOne({ id });
  } catch (e) {
    if (e instanceof MongoNetworkError) {
      throw Errors.unavailable('database', String(e));
    }
    throw e;          // unknown — let the framework wrap as INTERNAL_ERROR
  }
}
```

### Используйте поле cause {#use-the-cause-field}

Современные ошибки JavaScript поддерживают поле `cause`. `Errors.internal` принимает исходную ошибку вторым аргументом, позволяя связывать сбои в цепочку без потери первопричины:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Разделяйте ошибки валидации и бизнес-логики {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed (422).
@Validate({ input: InputSchema })    // throws via the framework

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Обе выглядят как «ошибка пользователя», но означают разные вещи.

### Централизуйте доменные ошибки {#centralise-domain-errors}

Определения ошибок на уровне модуля сокращают дублирование:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Выбрасывайте из любого места:

```typescript
throw usersErrors.notFound(id);
```

## Логирование ошибок {#logging-errors}

Логируйте ошибки на той границе, где вы принимаете решение, что с ними делать — а не на каждом уровне стека вызовов.

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}

// Middleware / interceptor — logs the error and lets it propagate
// to the client.
class ErrorLoggingInterceptor {
  async handle(ctx, next) {
    try {
      return await next();
    } catch (e) {
      this.logger.error({
        service: ctx.service,
        method:  ctx.method,
        err:     e,
      }, 'rpc.error');
      throw e;
    }
  }
}
```

Логируйте ошибку один раз. Несколько записей в логе для одной ошибки затрудняют расследование.

## Антипаттерны (сводка) {#anti-patterns-consolidated}

- **Обычный `Error`.** Нет кода, статуса и структуры — превращается в 500. Всегда используйте пространство имён `Errors`.
- **Перехватить и проглотить.** Скрывает сбой и порождает незаметные баги с некорректными данными. Пробрасывайте дальше то, что не можете обработать.
- **Перехватить, залогировать и пробросить.** Дублирует вывод в лог и не приносит пользы. Логируйте на самом внешнем уровне, а внутри просто выбрасывайте ошибку.
- **Полиморфные возвращаемые значения.** `Promise<User | Error>` вынуждает вызывающий код проверять тип результата. Выбрасывайте ошибку; пусть фреймворк сам сигнализирует о сбое.
