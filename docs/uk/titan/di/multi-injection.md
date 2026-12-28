---
sidebar_position: 5
id: "uk/titan/di/multi-injection"
slug: "/uk/docs/titan/di/multi-injection"
title: "Множинне впровадження"
description: "Один токен, багато провайдерів — канонічний патерн для плагінів, валідаторів і ланцюжків middleware."
locale: "uk"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# Множинне впровадження {#multi-injection}

Множинне впровадження — це один токен із багатьма провайдерами. Розв’язання такого
токена повертає масив усіх зареєстрованих для нього провайдерів. Це основа будь-якого
патерну плагінів або реєстрів у Titan.

## Базовий патерн {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

(`useExisting` також приймається під час виконання через `defineExisting` / `@Module`,
тоді як `ProviderWithToken` типізує властивість псевдоніма як `useToken`.)

Споживач впроваджує масив за допомогою `@InjectAll` (або `@InjectMany`) з
`@omnitron-dev/titan/decorators` — **не** `@Inject`, який розв’язує лише
першого провайдера:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Масив містить кожного провайдера, зареєстрованого для `VALIDATORS`,
у порядку їхньої реєстрації. Нові валідатори в нових модулях
підключаються без змін у споживачі.

> **Використовуйте `@InjectAll` / `resolveAll` — не `@Inject` / `resolve`:**
> `@InjectAll(token)` і `@InjectMany(token)` експортуються з
> `@omnitron-dev/titan/decorators` (а не з кореневого модуля `@omnitron-dev/titan`).
> Програмно викликайте `container.resolveAll(VALIDATORS)` — звичайний
> `container.resolve(VALIDATORS)` розв’язує **лише першого** зареєстрованого
> провайдера. Під час програмної реєстрації на не-мультитокені передайте
> `{ multi: true }` третім аргументом у `container.register(token, provider, { multi: true })`
> (або створіть токен за допомогою `createMultiToken<T>(name)`).

## Чому це важливо {#why-this-matters}

Альтернатива — реєстр, який підтримує сам споживач — створює жорсткий зв’язок
між споживачем і постачальниками. Додавання нового валідатора змушує редагувати
споживача. За множинного впровадження споживач залежить від токена, і постачальники
залежать від токена. Вони ніколи не перетинаються напряму.

Це основа кожної точки розширення в Titan:

- **Індикатори стану** — модулі надають їх, агрегатор
  споживає.
- **DI middleware** — модулі надають їх, контейнер споживає.
- **Netron RPC middleware** — модулі надають їх, Netron споживає.
- **Завдання фаз життєвого циклу** — модулі надають їх, координатор
  споживає.
- **Користувацькі обробники подій** — модулі надають їх, шина споживає.

Усі вони під капотом використовують множинне впровадження.

## Міжмодульні мультитокени {#cross-module-multi-tokens}

Мультитокени компонуються між модулями. Якщо модуль A реєструє двох
провайдерів, а модуль B — одного, споживач, який імпортує обидва модулі,
отримає всіх трьох:

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

Накопичення є результатом компонування `imports` під час виконання. Приберіть
`ExtraValidatorsModule` з кореневого модуля, і `SignupService` бачитиме лише
базові валідатори — жодних інших змін у коді не потрібно.

## Порядок {#order}

Провайдери реєструються в порядку виявлення їхніх модулів, що визначається
графом `imports`. Усередині модуля реєстрація відбувається в порядку
переліку в `providers`. Результат є детермінованим, але прив’язаним до
порядку імпортів, тож якщо порядок має значення (наприклад, для ланцюжків middleware),
задавайте його явно:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Необов’язкові порожні масиви {#optional-empty-arrays}

Коли для `VALIDATORS` не зареєстровано жодного провайдера, `container.resolveAll(VALIDATORS)`
повертає порожній масив `[]` (тоді як `container.resolve(VALIDATORS)` викидає
`DependencyNotFoundError`). Завжди використовуйте `resolveAll` / `@InjectAll`, щоб
випадок без жодного постачальника працював коректно:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Поєднання множинних і одиночних реєстрацій {#mixing-multi-and-single}

Реєстрація провайдера з `multi: true` для токена, який уже має одиночну
реєстрацію, перетворює реєстрацію цього токена на список мультипровайдерів,
що містить і початкового провайдера, і нового (помилка не викидається).
Реєстрація *другого* одиночного провайдера без `multi: true` (і без
`{ override: true }`) викидає `DuplicateRegistrationError`. Послідовно
використовуйте кожен токен або як одиночний, або як множинний (`createMultiToken<T>`),
щоб уникнути неоднозначності.

## Реальний приклад — індикатори стану {#a-real-example--health-indicators}

Модуль екосистеми `titan-health` використовує множинне впровадження, щоб
будь-який модуль міг додати індикатор без змін у споживачі:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Додавання `PaymentsModule` до кореневого модуля додає індикатор до
агрегатора стану. Видалення модуля прибирає індикатор.
Жодних інших змін у коді.

Точну назву й структуру токена визначає `titan-health`; наведений
вище патерн є загальним рецептом для множинного впровадження.

## Антипатерни {#anti-patterns}

- **Забутий `multi: true`.** Без `multi: true` (або `createMultiToken`
  із явним `{ multi: true }` у `container.register`) друга
  реєстрація викидає `DuplicateRegistrationError`, якщо не передано `{ override: true }`.
- **Використання `@Inject` / `container.resolve` для мультитокена.** Обидва повертають
  лише першого провайдера (а `resolve` викидає помилку, коли список порожній); завжди
  використовуйте `@InjectAll` (з `@omnitron-dev/titan/decorators`) і `container.resolveAll`.
- **Залежність від порядку без явного впорядкування.** `resolveAll` повертає
  новий масив під час кожного виклику, відсортований за порядком реєстрації. Якщо ваш
  споживач розраховує на певний порядок, зафіксуйте цей порядок у самих провайдерах (поле `priority`,
  крок сортування) — не покладайтеся на випадковий порядок імпортів.
