---
sidebar_position: 5
id: "uk/titan/di/multi-injection"
slug: "/uk/docs/titan/di/multi-injection"
title: "Множинна ін'єкція"
description: "Один токен, багато провайдерів — канонічний патерн для плагінів, валідаторів і ланцюжків middleware."
locale: "uk"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Множинна ін'єкція {#multi-injection}

Множинна ін'єкція — це один токен із багатьма провайдерами. Під час розв'язання
токена повертається масив усіх цих провайдерів. Це основа будь-якого патерну
плагінів або реєстру в Titan.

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
тоді як `ProviderWithToken` типізує властивість-псевдонім як `useToken`.)

Споживач ін'єктує масив за допомогою `@InjectAll` (або `@InjectMany`) з
`@omnitron-dev/titan/decorators` — **а не** `@Inject`, який розв'язує лише
перший провайдер:

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

Масив містить усі провайдери, зареєстровані для `VALIDATORS`, у порядку їхньої
реєстрації. Нетранзієнтні мультипровайдерні реєстрації отримують приватні ключі
кешу `Symbol`, щоб кілька провайдерів на одному токені (або в межах контейнерів-предків)
ніколи не конфліктували в `instances` чи `scopedInstances`; `resolveAll` та
`resolveMany` надають дочірнім контейнерам володіння успадкованими scoped- та
request-ресурсами, зберігаючи синглтони в контейнері, що їх реєстрував. Нові
валідатори в нових модулях підключаються без змін у споживачі.

> **Використовуйте `@InjectAll` / `resolveAll` — не `@Inject` / `resolve`:**
> `@InjectAll(token)` та `@InjectMany(token)` експортуються з
> `@omnitron-dev/titan/decorators` (а не з кореневого `@omnitron-dev/titan`).
> Програмно викликайте `container.resolveAll(VALIDATORS)` — звичайний
> `container.resolve(VALIDATORS)` розв'язує **лише перший** зареєстрований
> провайдер. Під час програмної реєстрації на не-мультитокені передавайте
> `{ multi: true }` третім аргументом у `container.register(token, provider, { multi: true })`
> (або створіть токен через `createMultiToken<T>(name)`).

## Чому це важливо {#why-this-matters}

Альтернатива — реєстр, який підтримує сам споживач — жорстко зв'язує споживача
та постачальника розширень. Додавання нового валідатора вимагає редагування споживача.
За множинної ін'єкції споживач залежить від токена, і постачальники залежать від
токена. Вони ніколи не зустрічаються безпосередньо.

Цей патерн підходить для точок розширюваності на рівні застосунку, де кілька
функціональних модулів надають реалізації без редагування сервісу-споживача:

- **Валідатори вхідних даних і доменної логіки** — функціональні модулі реєструють
  правила, а сервіс застосунку запускає їх усі.
- **Хуки плагінів або приймачі аудиту** — модулі додають спостерігачів,
  а диспетчер розсилає події кожному зареєстрованому обробнику.
- **Форматери звітів та експорту** — модулі надають форматери,
  прив'язані до формату виводу, а експортер збирає їх через `@InjectAll`.

(Вбудовані підсистеми Titan, як-от `titan-health`, RPC-middleware Netron та
обробники подій, використовують явні опції модулів або API декораторів/реєстрів
замість токенів множинної ін'єкції DI.)

## Міжмодульні мультитокени {#cross-module-multi-tokens}

Мультитокени компонуються між модулями. Якщо модуль A реєструє два провайдери,
а модуль B реєструє один, споживач, який імпортує обидва, отримує всі три:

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
`ExtraValidatorsModule` з кореневого модуля — і `SignupService` бачитиме лише
базові валідатори без жодних інших змін у коді.

## Порядок {#order}

Провайдери реєструються в порядку виявлення їхніх модулів, який відповідає
графу `imports`. У межах одного модуля реєстрація відбувається в порядку,
зазначеному в `providers`. Результат детермінований, але прив'язаний до порядку
імпортів, тому якщо порядок важливий (наприклад, для ланцюжків middleware),
робіть його явним:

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

## Необов'язкові порожні масиви {#optional-empty-arrays}

Коли для `VALIDATORS` не зареєстровано жодного провайдера, `container.resolveAll(VALIDATORS)`
повертає порожній масив `[]` (тоді як `container.resolve(VALIDATORS)` викидає
`DependencyNotFoundError`). Завжди використовуйте `resolveAll` / `@InjectAll`, щоб
випадок без жодного постачальника працював коректно:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Змішування множинних і одиничних реєстрацій {#mixing-multi-and-single}

Реєстрація провайдера з `multi: true` для токена, який уже має одиничну
реєстрацію, перетворює реєстрацію цього токена на список мультипровайдерів,
що містить і початковий провайдер, і новий (помилка при цьому не викидається).
Реєстрація *другого* одиничного провайдера без `multi: true` (і без
`{ override: true }`) викидає `DuplicateRegistrationError`. Послідовно
використовуйте кожен токен або як одиничний, або як множинний (`createMultiToken<T>`),
щоб уникнути неоднозначності.

## Реальний приклад — реєстр плагінів застосунку та приймачів аудиту {#a-real-example--health-indicators}

Припустімо, ваш застосунок дозволяє незалежним доменним модулям додавати
приймачі аудиту або плагіни експорту без зміни центрального сервісу
(примітка: `titan-health` реєструє індикатори явно через
`HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])`
або `healthService.registerIndicator(...)`, а не через DI-мультитокен):

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

Додавання `BillingAuditModule` до кореневого модуля підключає
`BillingAuditSink` до будь-якого сервісу, що ін'єктує `@InjectAll(AUDIT_SINKS)`.
Видалення модуля прибирає цей приймач без жодних змін у споживачі.

## Антипатерни {#anti-patterns}

- **Забутий `multi: true`.** Без `multi: true` (або `createMultiToken`
  із явним `{ multi: true }` у `container.register`) друга реєстрація
  викидає `DuplicateRegistrationError`, якщо не передано `{ override: true }`.
- **Використання `@Inject` / `container.resolve` для мультитокена.** Обидва
  повертають лише перший провайдер (а `resolve` викидає помилку, коли список порожній);
  завжди використовуйте `@InjectAll` (з `@omnitron-dev/titan/decorators`) та `container.resolveAll`.
- **Поведінка, залежна від порядку, без явного впорядкування.** `resolveAll`
  щоразу повертає новий масив у порядку реєстрації. Якщо ваш споживач очікує
  певний порядок, задавайте його в самих провайдерах (поле `priority`,
  етап сортування) — не покладайтеся на збіг порядку імпортів.
