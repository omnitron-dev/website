---
sidebar_position: 2
id: "uk/titan/best-practices/error-handling"
slug: "/uk/docs/titan/best-practices/error-handling"
title: "Обробка помилок"
description: "Викидання правильної помилки, у правильному місці та для правильного викликача."
locale: "uk"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# Обробка помилок {#error-handling}

Три правила та кілька патернів.

## Правило 1 — Викидайте типізовані помилки на межі системи {#rule-1--throw-typed-errors-at-the-boundary}

Кожен метод із декоратором `@Public` повинен викидати `TitanError` (через простір імен
`Errors` або його підкласи) для збоїв, видимих клієнту. Через HTTP нативна помилка
`Error` перетворюється на непрозору `500 INTERNAL_ERROR`; через бінарні транспорти
(WebSocket, TCP, Unix) її сире повідомлення передається мережею через msgpack ext `126`.
Використання `TitanError` забезпечує клієнтам узгоджений та продуманий контракт
для кожного транспорту.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Фреймворк зберігає код, статус і деталі під час передачі мережею.
Клієнти можуть перевірити `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
і реагувати на типізовану помилку.

## Правило 2 — Не перехоплюйте те, що не можете обробити {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Тепер викликач отримує `null` з двох різних причин (відсутність даних або
збій). Помилка вищого рівня стає невидимою.

Краще:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Або, якщо потрібен резервний варіант:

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

Перехоплюйте те, що можете обробити. Прокидайте далі те, що не можете.

## Правило 3 — Режими відмови мають бути явними {#rule-3--failure-modes-should-be-explicit}

Метод, який може завершитися невдачею по-різному, повинен сигналізувати про це
різними значеннями `ErrorCode`. Викликачі розгалужують логіку за кодом, а не за
парсингом тексту повідомлення.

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

Клієнт перевіряє код помилки (або використовує
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`), щоб
розрізнити причину.

## Патерни {#patterns}

### Обгортання сторонніх помилок {#wrap-third-party-errors}

Зовнішні бібліотеки викидають власні класи помилок. Обгортайте їх на межі
системи, щоб решта вашого коду (і ваші клієнти) бачили помилки
Titan:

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

### Використання поля cause {#use-the-cause-field}

Сучасні помилки JavaScript підтримують поле `cause`. `Errors.internal` приймає
початкову помилку другим аргументом, тож ви можете об'єднувати збої в ланцюжок,
не втрачаючи першопричину:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Розрізнення помилок валідації та бізнес-помилок {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed:
// - Automatic Netron RPC `@Contract` (placed above `@Service`) throws `400 INVALID_ARGUMENT`
// - `@Validate({ input: InputSchema })` wrapped with `ValidationMiddleware` throws `422 ValidationError`

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Обидві виглядають як «помилка користувача», але означають різні речі.

### Централізація доменних помилок {#centralise-domain-errors}

Визначення помилок на рівні модуля зменшує дублювання:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Викидайте з будь-якого місця:

```typescript
throw usersErrors.notFound(id);
```

## Логування помилок {#logging-errors}

Логуйте помилки на тій межі, де ви вирішуєте, що з ними робити —
а не на кожному рівні стеку викликів.

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

```typescript
// Netron HTTP middleware — logs the error and lets it propagate
// to the client.
import type { MiddlewareFunction } from '@omnitron-dev/titan/netron/transport/http';

const errorLoggingMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    return await next();
  } catch (e) {
    logger.error({
      service: ctx.serviceName,
      method:  ctx.methodName,
      err:     e,
    }, 'rpc.error');
    throw e;
  }
};
pipeline.use(errorLoggingMiddleware);
```

Логуйте кожну помилку один раз. Кілька записів у логах для однієї помилки
ускладнюють розслідування.

## Антипатерни (зведення) {#anti-patterns-consolidated}

- **Звичайна `Error`.** Без коду, статусу та структури — перетворюється
  на 500. Завжди використовуйте простір імен `Errors`.
- **Перехоплення з приховуванням (catch-and-swallow).** Приховує збій і породжує
  тихі баги з некоректними даними. Прокидайте далі те, що не можете обробити.
- **Перехоплення, логування і повторне викидання.** Подвоює обсяг логів і не додає
  цінності. Логуйте на найзовнішнішому рівні, а всередині просто викидайте помилку.
- **Поліморфні повернення.** `Promise<User | Error>` змушує викликачів
  перевіряти тип результату. Викидайте помилку — нехай фреймворк сам
  сигналізує про збій.
