---
sidebar_position: 5
id: "ru/titan/di/multi-injection"
slug: "/ru/docs/titan/di/multi-injection"
title: "Множественное внедрение"
description: "Один токен, множество провайдеров — канонический паттерн для плагинов, валидаторов и цепочек middleware."
locale: "ru"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# Множественное внедрение {#multi-injection}

Множественное внедрение — это один токен с множеством провайдеров. Разрешение токена возвращает массив всех зарегистрированных провайдеров. Это основа для любого паттерна плагинов или реестров в Titan.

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

(`useExisting` также принимается во время выполнения через `defineExisting` / `@Module`, тогда как `ProviderWithToken` типизирует свойство-псевдоним как `useToken`.)

Потребитель внедряет массив с помощью `@InjectAll` (или `@InjectMany`) из `@omnitron-dev/titan/decorators` — **не** `@Inject`, который разрешает только первый провайдер:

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

Массив содержит каждый провайдер, зарегистрированный для `VALIDATORS`, в порядке их регистрации. Не-transient регистрации мульти-провайдеров получают приватные ключи кеша типа `Symbol`, поэтому несколько провайдеров на одном токене (или в разных родительских контейнерах) никогда не конфликтуют в `instances` или `scopedInstances`; `resolveAll` и `resolveMany` передают дочерним контейнерам владение унаследованными scoped/request-ресурсами, сохраняя синглтоны в регистрирующем контейнере. Новые валидаторы в новых модулях подключаются без изменения потребителя.

> **Используйте `@InjectAll` / `resolveAll` — а не `@Inject` / `resolve`:**
> `@InjectAll(token)` и `@InjectMany(token)` экспортируются из `@omnitron-dev/titan/decorators` (а не из корня `@omnitron-dev/titan`). Программно вызывайте `container.resolveAll(VALIDATORS)` — обычный `container.resolve(VALIDATORS)` разрешает **только первый** зарегистрированный провайдер. При программной регистрации на обычном (не-multi) токене передавайте `{ multi: true }` третьим аргументом в `container.register(token, provider, { multi: true })` (или создайте токен с помощью `createMultiToken<T>(name)`).

## Почему это важно {#why-this-matters}

Альтернатива — реестр, который поддерживает сам потребитель, — жёстко связывает потребителя и поставщиков расширений. Добавление нового валидатора означает редактирование потребителя. При множественном внедрении потребитель зависит от токена, и поставщики зависят от токена. Они никогда не пересекаются напрямую.

Это основа каждой точки расширения в Titan:

- **Индикаторы состояния (health indicators)** — модули добавляют индикаторы, агрегатор потребляет их.
- **DI-middleware** — модули добавляют middleware, контейнер потребляет их.
- **Netron RPC middleware** — модули добавляют middleware, Netron потребляет их.
- **Задачи фаз жизненного цикла** — модули добавляют задачи, координатор потребляет их.
- **Пользовательские обработчики событий** — модули добавляют обработчики, шина событий потребляет их.

Все они внутри используют множественное внедрение.

## Межмодульные мульти-токены {#cross-module-multi-tokens}

Мульти-токены объединяются между модулями. Если модуль A регистрирует два провайдера, а модуль B — один, потребитель, импортирующий оба модуля, получит все три:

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

Накопление представляет собой композицию `imports` во время выполнения. Удалите `ExtraValidatorsModule` из корневого модуля, и `SignupService` увидит только базовые валидаторы — никаких других изменений в коде не потребуется.

## Порядок {#order}

Провайдеры регистрируются в том порядке, в котором обнаруживаются их модули, следуя графу `imports`. Внутри модуля регистрация идёт в порядке перечисления в `providers`. Результат детерминирован, но привязан к порядку импортов, поэтому если порядок важен (например, для цепочек middleware), задавайте его явно:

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

Когда для `VALIDATORS` не зарегистрировано ни одного провайдера, `container.resolveAll(VALIDATORS)` возвращает пустой массив `[]` (тогда как `container.resolve(VALIDATORS)` выбрасывает `DependencyNotFoundError`). Всегда используйте `resolveAll` / `@InjectAll`, чтобы случай без зарегистрированных провайдеров обрабатывался корректно:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Смешивание мульти- и одиночной регистрации {#mixing-multi-and-single}

Регистрация провайдера с `multi: true` для токена, который уже имеет одиночную регистрацию, преобразует регистрацию этого токена в список мульти-провайдеров, содержащий как исходный провайдер, так и новый (ошибка при этом не выбрасывается). Регистрация *второго* одиночного провайдера без `multi: true` (и без `{ override: true }`) выбрасывает `DuplicateRegistrationError`. Последовательно используйте каждый токен либо как одиночный, либо как мульти-токен (`createMultiToken<T>`), чтобы избежать неоднозначности.

## Реальный пример — индикаторы состояния {#a-real-example--health-indicators}

Модуль экосистемы `titan-health` использует множественное внедрение, чтобы любой модуль мог добавить индикатор, не изменяя потребителя:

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

Добавление `PaymentsModule` в корневой модуль добавляет индикатор в агрегатор состояния. Удаление модуля убирает индикатор. Никакой другой код не меняется.

Точное имя и структура токена принадлежат `titan-health`; показанный выше паттерн представляет собой общий рецепт множественного внедрения.

## Антипаттерны {#anti-patterns}

- **Забытый `multi: true`.** Без `multi: true` (или `createMultiToken` с явным `{ multi: true }` в `container.register`) вторая регистрация выбрасывает `DuplicateRegistrationError`, если только не передано `{ override: true }`.
- **Использование `@Inject` / `container.resolve` с мульти-токеном.** Оба варианта возвращают только первый провайдер (а `resolve` выбрасывает ошибку, если список пуст); всегда используйте `@InjectAll` (из `@omnitron-dev/titan/decorators`) и `container.resolveAll`.
- **Зависимость от порядка без явного упорядочивания.** `resolveAll` при каждом вызове возвращает новый массив, упорядоченный по порядку регистрации. Если ваш потребитель предполагает определённый порядок, задайте его в самих провайдерах (поле `priority`, этап сортировки) — не полагайтесь на случайный порядок импортов.
