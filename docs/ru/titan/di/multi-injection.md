---
sidebar_position: 5
id: "ru/titan/di/multi-injection"
slug: "/ru/docs/titan/di/multi-injection"
title: "Множественное внедрение"
description: "Один токен, множество провайдеров — канонический паттерн для плагинов, валидаторов и цепочек middleware."
locale: "ru"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "eae7cd9002252d86"
---

# Множественное внедрение {#multi-injection}

Множественное внедрение — это один токен с несколькими провайдерами. При разрешении токена возвращается массив всех зарегистрированных значений. Это основа любого паттерна плагинов или реестров в Titan.

## Базовый паттерн {#the-basic-pattern}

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

(`useExisting` также поддерживается во время выполнения через `defineExisting` / `@Module`, тогда как `ProviderWithToken` типизирует свойство псевдонима как `useToken`.)

Потребитель внедряет этот массив с помощью `@InjectAll` (или `@InjectMany`) из `@omnitron-dev/titan/decorators` — **а не** `@Inject`, который разрешает только первый провайдер:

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

Массив содержит каждый провайдер, зарегистрированный для `VALIDATORS`, в порядке их регистрации. Не-transient-регистрации мульти-провайдеров получают приватные ключи кэша `Symbol`, чтобы несколько провайдеров одного токена (или из родительских контейнеров) никогда не конфликтовали в `instances` или `scopedInstances`; `resolveAll` и `resolveMany` передают дочерним контейнерам владение унаследованными scoped/request-ресурсами, сохраняя при этом синглтоны на регистрирующем контейнере. Новые валидаторы в новых модулях подключаются без каких-либо изменений в потребителе.

> **Используйте `@InjectAll` / `resolveAll`, а не `@Inject` / `resolve`:**
> `@InjectAll(token)` и `@InjectMany(token)` экспортируются из
> `@omnitron-dev/titan/decorators` (не из корня `@omnitron-dev/titan`).
> Программно вызывайте `container.resolveAll(VALIDATORS)` — обычный вызов
> `container.resolve(VALIDATORS)` разрешает **только первый** зарегистрированный
> провайдер. При программной регистрации на обычном (не мульти-) токене передайте
> `{ multi: true }` третьим аргументом в `container.register(token, provider, { multi: true })`
> (или создайте токен через `createMultiToken<T>(name)`).

## Почему это важно {#why-this-matters}

Альтернатива — реестр, который ведёт сам потребитель, — жёстко связывает потребителя и поставщиков. Добавление нового валидатора в таком случае требует правки кода потребителя. При множественном внедрении потребитель зависит от токена, и поставщики зависят от токена. Они никогда не связаны напрямую.

На этом строится каждая точка расширения в Titan:

- **Индикаторы работоспособности (health indicators)** — модули предоставляют их, а агрегатор потребляет.
- **Middleware DI** — модули предоставляют их, а контейнер потребляет.
- **Middleware Netron RPC** — модули предоставляют их, а Netron потребляет.
- **Задачи фаз жизненного цикла** — модули предоставляют их, а координатор потребляет.
- **Пользовательские обработчики событий** — модули предоставляют их, а шина потребляет.

Все они используют множественное внедрение под капотом.

## Межмодульные мульти-токены {#cross-module-multi-tokens}

Мульти-токены объединяются между модулями. Если модуль A регистрирует два провайдера, а модуль B регистрирует один, потребитель, импортирующий оба модуля, получает все три:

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

Накопление представляет собой композицию `imports` во время выполнения. Уберите `ExtraValidatorsModule` из корневого модуля, и `SignupService` увидит только базовые валидаторы — никаких других изменений в коде не потребуется.

## Порядок {#order}

Провайдеры регистрируются в том порядке, в котором обнаруживаются их модули в соответствии с графом `imports`. Внутри модуля регистрация следует порядку элементов в `providers`. Результат детерминирован, но привязан к порядку импортов, поэтому, если порядок важен (например, для цепочек middleware), задавайте его явно:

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

## Необязательные пустые массивы {#optional-empty-arrays}

Если для `VALIDATORS` не зарегистрирован ни один провайдер, `container.resolveAll(VALIDATORS)` возвращает пустой массив `[]` (тогда как `container.resolve(VALIDATORS)` выбрасывает `DependencyNotFoundError`). Всегда используйте `resolveAll` / `@InjectAll`, чтобы случай отсутствия поставщиков обрабатывался корректно:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Смешивание мульти- и одиночных регистраций {#mixing-multi-and-single}

Регистрация провайдера с `multi: true` для токена, у которого уже есть одиночная регистрация, преобразует регистрацию этого токена в список мульти-провайдеров, содержащий и исходный провайдер, и новый (исключение при этом не выбрасывается). Регистрация *второго* одиночного провайдера без `multi: true` (и без `{ override: true }`) выбрасывает `DuplicateRegistrationError`. Используйте каждый токен последовательно либо как одиночный, либо как мульти-токен (`createMultiToken<T>`), чтобы избежать неоднозначности.

## Реальный пример — индикаторы работоспособности {#a-real-example--health-indicators}

Модуль экосистемы `titan-health` использует множественное внедрение, чтобы любой модуль мог добавить свой индикатор без изменения кода потребителя:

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

Добавление `PaymentsModule` в корневой модуль добавляет индикатор в агрегатор проверок работоспособности. Удаление модуля убирает индикатор. Никаких других правок кода.

Точное имя и структура токена определяются в `titan-health`; приведённый выше паттерн иллюстрирует общий принцип множественного внедрения.

## Антипаттерны {#anti-patterns}

- **Забытый флаг `multi: true`.** Без `multi: true` (или `createMultiToken`
  с явным `{ multi: true }` в `container.register`) вторая регистрация
  выбрасывает `DuplicateRegistrationError`, если не передано `{ override: true }`.
- **Использование `@Inject` / `container.resolve` для мульти-токена.** Оба
  возвращают только первый провайдер (а `resolve` выбрасывает ошибку, если
  список пуст); всегда используйте `@InjectAll` (из `@omnitron-dev/titan/decorators`)
  и `container.resolveAll`.
- **Поведение, зависящее от порядка, без явной сортировки.** `resolveAll`
  при каждом вызове возвращает новый массив в порядке регистрации. Если ваш
  потребитель рассчитывает на определённый порядок, задайте его в самих
  провайдерах (поле `priority`, этап сортировки) — не полагайтесь на случайное
  совпадение порядка импортов.
