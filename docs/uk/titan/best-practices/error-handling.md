---
sidebar_position: 2
id: "uk/titan/best-practices/error-handling"
slug: "/uk/docs/titan/best-practices/error-handling"
title: "Обробка помилок"
description: "Викидання правильної помилки в правильному місці для правильної сторони виклику."
locale: "uk"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# Обробка помилок {#error-handling}

Три правила й кілька патернів.

## Правило 1 — Викидайте типізовані помилки на межі {#rule-1--throw-typed-errors-at-the-boundary}

Кожен метод із `@Public` має викидати `TitanError` (через простір імен
`Errors` або його підкласи) для збоїв, видимих клієнту. Нативна
`Error` перетворюється на `INTERNAL_ERROR` (статус 500) — ваш клієнт
бачить непрозору помилку сервера.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Фреймворк зберігає код, статус і деталі під час передавання мережею.
Клієнти можуть виконати `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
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

Тепер сторона виклику отримує `null` із двох різних причин (відсутність
даних або збій). Помилка вище за рівнем стає невидимою.

Краще:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Або, якщо вам потрібне резервне значення:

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

Перехоплюйте те, що можете обробити. Повторно викидайте те, що не можете.

## Правило 3 — Режими збоїв мають бути явними {#rule-3--failure-modes-should-be-explicit}

Метод, який може завершитися збоєм різними способами, має сигналізувати
про них різними значеннями `ErrorCode`. Сторони виклику розгалужуються
за кодом, а не шляхом парсингу повідомлення.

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
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`) для
розрізнення.

## Патерни {#patterns}

### Обгортання сторонніх помилок {#wrap-third-party-errors}

Зовнішні бібліотеки викидають власні класи помилок. Обгортайте їх на
межі, щоб решта вашого коду (і ваші клієнти) бачили помилки Titan:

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

Сучасні помилки JavaScript підтримують `cause`. `Errors.internal` приймає
вихідну помилку другим аргументом, тож ви можете об'єднувати збої в
ланцюжок, не втрачаючи першопричину:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Розрізнення помилок валідації та бізнес-помилок {#differentiate-validation-from-business-errors}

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

Обидві виглядають як «помилка користувача», але означають різні речі.

### Централізація доменних помилок {#centralise-domain-errors}

Визначення помилок на рівні модуля зменшують повторення:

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

## Журналювання помилок {#logging-errors}

Журналюйте помилки на тій межі, де ви вирішуєте, що з ними робити —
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

Журналюйте кожну помилку один раз. Кілька рядків журналу для однієї
помилки ускладнюють розслідування.

## Антипатерни (зведення) {#anti-patterns-consolidated}

- **Звичайна `Error`.** Жодного коду, статусу чи структури — перетворюється
  на 500. Завжди використовуйте простір імен `Errors`.
- **Перехоплення з поглинанням.** Приховує збій і призводить до тихих
  помилок із неправильними даними. Повторно викидайте те, що не можете обробити.
- **Перехоплення, журналювання і повторне викидання.** Подвоює вивід
  у журналі й не додає жодної користі. Журналюйте на найзовнішнішому
  рівні, а викидайте всередині.
- **Поліморфні повернення.** `Promise<User | Error>` змушує сторони
  виклику перевіряти тип результату. Викидайте помилку; дозвольте
  фреймворку сигналізувати про збій.
