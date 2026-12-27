---
sidebar_position: 5
id: "uk/titan/di/multi-injection"
slug: "/uk/docs/titan/di/multi-injection"
title: "Мультиін’єкція"
description: "Один токен, багато провайдерів — канонічний патерн для плагінів, валідаторів та ланцюжків middleware."
locale: "uk"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Мультиін’єкція {#multi-injection}

Мультиін’єкція — це один токен із багатьма провайдерами. Розв’язання токена
повертає масив усіх із них. Це основа для кожного патерну плагінів
або реєстрів у Titan.

## Базовий патерн {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

Споживач ін’єктує цей масив:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Масив містить кожен провайдер, зареєстрований для `VALIDATORS`,
у порядку їхньої реєстрації. Нові валідатори в нових модулях
підключаються без жодних змін у споживачі.

> У Titan також є окремий декоратор `@InjectAll(token)`
> (`@omnitron-dev/titan`), який явно розв’язує *всі* провайдери,
> прив’язані до токена, у масив — використовуйте його, коли хочете
> зробити намір у місці ін’єкції однозначним.

## Чому це важливо {#why-this-matters}

Альтернатива — реєстр, який підтримує сам споживач — жорстко зв’язує
споживача та постачальників розширень. Додавання нового валідатора
означає редагування коду споживача. За використання мультиін’єкції
споживач залежить від токена, і постачальники залежать від токена.
Вони ніколи не перетинаються напряму.

Це основа кожної точки розширюваності в Titan:

- **Індикатори стану (health indicators)** — модулі надають,
  агрегатор споживає.
- **DI middleware** — модулі надають, контейнер споживає.
- **Netron RPC middleware** — модулі надають, Netron споживає.
- **Задачі фаз життєвого циклу** — модулі надають, координатор
  споживає.
- **Користувацькі обробники подій** — модулі надають, шина споживає.

Усі вони під капотом використовують мультиін’єкцію.

## Міжмодульні мультитокени {#cross-module-multi-tokens}

Мультитокени компонуються між модулями. Якщо модуль A реєструє два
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

Накопичення відбувається через композицію `imports` під час виконання.
Приберіть `ExtraValidatorsModule` з кореневого модуля — і `SignupService`
бачитиме лише базові валідатори без жодних інших змін у коді.

## Порядок {#order}

Провайдери реєструються в порядку виявлення їхніх модулів відповідно
до графа `imports`. У межах одного модуля реєстрація відбувається
в порядку переліку в `providers`. Результат детермінований, але прив’язаний
до порядку імпорту, тож якщо порядок має значення (наприклад, для
ланцюжків middleware), задавайте його явно:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Необов’язкові порожні масиви {#optional-empty-arrays}

Якщо жодного провайдера не зареєстровано, розв’язання мультитокена
повертає порожній масив — не `undefined` і без викидання помилки.
Це означає, що споживачі можуть писати код, який природно обробляє
випадок відсутності постачальників:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Змішування multi та одиничних провайдерів {#mixing-multi-and-single}

Токен може бути або множинним (multi), або одиничним (single). Не можна
зареєструвати для одного й того самого токена один провайдер без
`multi: true`, а інший — із `multi: true`: фреймворк викине помилку
на етапі реєстрації.

Якщо вам потрібен патерн «перемагає перший», використовуйте звичайний
одиничний токен разом із `useExisting` як псевдонімом для обраної
реалізації. Якщо потрібен патерн «усі разом», використовуйте multi.

## Реальний приклад — індикатори стану {#a-real-example--health-indicators}

Модуль екосистеми `titan-health` використовує мультиін’єкцію, щоб
будь-який модуль міг додати індикатор без змін у споживачі:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Додавання `PaymentsModule` до кореневого модуля додає індикатор до
агрегатора стану. Вилучення модуля прибирає індикатор. Жодних інших
змін коду не потрібно.

Точну назву та структуру токена визначає `titan-health`; наведений вище
патерн демонструє загальний підхід до мультиін’єкції.

## Антипатерни {#anti-patterns}

- **Забутий параметр `multi: true`.** Без нього друга реєстрація
  перезаписує першу. Симптом: у масиві з’являється лише один провайдер.
- **Мутація розв’язаного масиву.** Контейнер не створює захисну
  копію. Зміна масиву змінює кешований результат розв’язання. Ставтеся
  до отриманих масивів як до доступних лише для читання.
- **Поведінка, залежна від порядку, без явного впорядкування.** Якщо
  споживач очікує певний порядок, зафіксуйте його безпосередньо в самих
  провайдерах (поле `priority`, крок сортування) — не покладайтеся на
  випадковий збіг порядку імпорту.
