---
sidebar_position: 5
id: "uk/titan/di/multi-injection"
slug: "/uk/docs/titan/di/multi-injection"
title: "Мультиін’єкція"
description: "Один токен, багато провайдерів — канонічний патерн для плагінів, валідаторів і ланцюжків middleware."
locale: "uk"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# Мультиін’єкція {#multi-injection}

Мультиін’єкція — це один токен із багатьма провайдерами. Розв’язання цього токена повертає масив усіх зареєстрованих провайдерів. Це основа для кожного патерну плагінів або реєстрів у Titan.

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
тоді як `ProviderWithToken` типізує властивість аліаса як `useToken`.)

Споживач ін’єктує масив за допомогою `@InjectAll` (або `@InjectMany`) із
`@omnitron-dev/titan/decorators` — **не** `@Inject`, який розв’язує лише
перший провайдер:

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

Масив містить усі провайдери, зареєстровані для `VALIDATORS`,
у порядку їх реєстрації. Нетранзієнтні реєстрації мультипровайдерів
отримують приватні ключі кешу `Symbol`, тож кілька провайдерів на одному токені
(або в предкових контейнерах) ніколи не конфліктують у `instances` чи
`scopedInstances`; `resolveAll` і `resolveMany` передають дочірнім контейнерам
володіння успадкованими scoped/request-ресурсами, водночас залишаючи синглтони
в контейнері, що їх зареєстрував. Нові валідатори в нових модулях
підключаються без зміни коду споживача.

> **Використовуйте `@InjectAll` / `resolveAll` — не `@Inject` / `resolve`:**
> `@InjectAll(token)` і `@InjectMany(token)` експортуються з
> `@omnitron-dev/titan/decorators` (не з кореневого `@omnitron-dev/titan`).
> Програмно викликайте `container.resolveAll(VALIDATORS)` — звичайний
> `container.resolve(VALIDATORS)` розв’язує **лише перший** зареєстрований
> провайдер. Під час програмної реєстрації на не-мультитокені передайте
> `{ multi: true }` як третій аргумент до `container.register(token, provider, { multi: true })`
> (або створіть токен за допомогою `createMultiToken<T>(name)`).

## Чому це важливо {#why-this-matters}

Альтернатива — реєстр, який підтримує сам споживач — жорстко зв’язує споживача
й постачальника. Додавання нового валідатора означає редагування споживача.
З мультиін’єкцією споживач залежить від токена; постачальники
залежать від токена. Вони ніколи не перетинаються напряму.

Це основа кожної точки розширення в Titan:

- **Індикатори стану** — модулі додають їх, агрегатор
  споживає.
- **DI middleware** — модулі додають їх, контейнер споживає.
- **Netron RPC middleware** — модулі додають їх, Netron споживає.
- **Завдання фаз життєвого циклу** — модулі додають їх, координатор
  споживає.
- **Власні обробники подій** — модулі додають їх, шина подій споживає.

Усі вони під капотом використовують мультиін’єкцію.

## Міжмодульні мультитокени {#cross-module-multi-tokens}

Мультитокени композиційно об’єднуються між модулями. Якщо модуль A реєструє два
провайдери, а модуль B — один, споживач, який імпортує обидва модулі,
отримає всі три:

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

Накопичення відбувається як композиція `imports` під час виконання. Приберіть
`ExtraValidatorsModule` із кореневого модуля — і `SignupService` бачитиме лише
базові валідатори без жодних інших змін у коді.

## Порядок {#order}

Провайдери реєструються в порядку виявлення їхніх модулів, який
відповідає графу `imports`. У межах одного модуля реєстрація відбувається
в порядку переліку в `providers`. Результат детермінований, але прив’язаний до
порядку імпортів, тож якщо порядок має значення (наприклад, для ланцюжків middleware),
задайте його явно:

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

Якщо для `VALIDATORS` не зареєстровано жодного провайдера, `container.resolveAll(VALIDATORS)`
повертає порожній масив `[]` (тоді як `container.resolve(VALIDATORS)` викидає
`DependencyNotFoundError`). Завжди використовуйте `resolveAll` / `@InjectAll`, щоб
випадок без жодного постачальника працював коректно:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Поєднання множинної та одиночної реєстрацій {#mixing-multi-and-single}

Реєстрація провайдера з `multi: true` для токена, який уже має одиночну
реєстрацію, перетворює реєстрацію цього токена на список мультипровайдерів,
що містить і початковий провайдер, і новий (виняток не викидається).
Реєстрація *другого* одиночного провайдера без `multi: true` (і без
`{ override: true }`) викидає `DuplicateRegistrationError`. Тримайте кожен токен
послідовно або одиночним, або множинним (`createMultiToken<T>`), щоб уникати неоднозначності.

## Реальний приклад — індикатори стану {#a-real-example--health-indicators}

Модуль екосистеми `titan-health` використовує мультиін’єкцію, щоб будь-який
модуль міг додати індикатор без змін у споживачі:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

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
Жодних інших змін у коді не потрібно.

Точна назва та структура токена належать `titan-health`;
показаний вище патерн — це загальний рецепт мультиін’єкції.

## Антипатерни {#anti-patterns}

- **Забутий `multi: true`.** Без `multi: true` (або `createMultiToken`
  із явним `{ multi: true }` у `container.register`) друга
  реєстрація викине `DuplicateRegistrationError`, якщо не передано `{ override: true }`.
- **Використання `@Inject` / `container.resolve` для мультитокена.** Обидва повертають лише
  перший провайдер (а `resolve` викидає помилку, коли список порожній); завжди використовуйте
  `@InjectAll` (із `@omnitron-dev/titan/decorators`) і `container.resolveAll`.
- **Залежна від порядку поведінка без явного впорядкування.** `resolveAll` повертає
  новий масив під час кожного виклику в порядку реєстрації. Якщо ваш споживач покладається
  на певний порядок, зафіксуйте цей порядок у самих провайдерах (поле `priority`,
  крок сортування) — не покладайтеся на випадковий порядок імпортів.
