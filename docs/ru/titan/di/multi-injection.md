---
sidebar_position: 5
id: "ru/titan/di/multi-injection"
slug: "/ru/docs/titan/di/multi-injection"
title: "Мультиинъекция"
description: "Один токен, множество провайдеров — канонический паттерн для плагинов, валидаторов и цепочек middleware."
locale: "ru"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# Мультиинъекция {#multi-injection}

Мультиинъекция — это один токен со множеством провайдеров. Разрешение
токена возвращает массив всех этих провайдеров. Это основа для любого
паттерна плагинов или реестров в Titan.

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

(`useExisting` также принимается во время выполнения через `defineExisting` / `@Module`,
тогда как `ProviderWithToken` типизирует свойство-псевдоним как `useToken`.)

Потребитель внедряет массив с помощью `@InjectAll` (или `@InjectMany`) из
`@omnitron-dev/titan/decorators` — а **не** `@Inject`, который разрешает только
первого провайдера:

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

Массив содержит каждого провайдера, зарегистрированного для `VALIDATORS`,
в порядке их регистрации. Новые валидаторы в новых модулях
подключаются без изменения потребителя.

> **Используйте `@InjectAll` / `resolveAll` — а не `@Inject` / `resolve`:**
> `@InjectAll(token)` и `@InjectMany(token)` экспортируются из
> `@omnitron-dev/titan/decorators` (а не из корневого `@omnitron-dev/titan`).
> Программно вызывайте `container.resolveAll(VALIDATORS)` — обычный
> `container.resolve(VALIDATORS)` разрешает **только первого** зарегистрированного
> провайдера. При программной регистрации на не-мультитокене передавайте
> `{ multi: true }` третьим аргументом в `container.register(token, provider, { multi: true })`
> (или создайте токен с помощью `createMultiToken<T>(name)`).

## Почему это важно {#why-this-matters}

Альтернатива — реестр, который поддерживает сам потребитель, — связывает потребителя
и поставщика. Добавление нового валидатора означает редактирование потребителя.
При мультиинъекции потребитель зависит от токена; поставщики
зависят от токена. Они никогда не пересекаются напрямую.

Это основа каждой точки расширения в Titan:

- **Индикаторы состояния (health indicators)** — модули предоставляют, агрегатор
  потребляет.
- **DI middleware** — модули предоставляют, контейнер потребляет.
- **Netron RPC middleware** — модули предоставляют, Netron потребляет.
- **Задачи фаз жизненного цикла** — модули предоставляют, координатор
  потребляет.
- **Пользовательские обработчики событий** — модули предоставляют, шина потребляет.

Все они используют мультиинъекцию под капотом.

## Межмодульные мультитокены {#cross-module-multi-tokens}

Мультитокены компонуются между модулями. Если модуль A регистрирует двух
провайдеров, а модуль B регистрирует одного, потребитель, импортирующий оба модуля,
получит всех трёх:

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

Накопление представляет собой композицию `imports` во время выполнения. Удалите
`ExtraValidatorsModule` из корневого модуля, и `SignupService` увидит только
базовые валидаторы — никаких других изменений в коде не потребуется.

## Порядок {#order}

Провайдеры регистрируются в том порядке, в котором обнаруживаются их модули, что
следует графу `imports`. Внутри модуля регистрация следует
порядку в `providers`. Результат детерминирован, но привязан к
порядку импорта, поэтому если порядок важен (например, для цепочек middleware),
задавайте его явно:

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

## Опциональные пустые массивы {#optional-empty-arrays}

Когда для `VALIDATORS` не зарегистрировано ни одного провайдера, `container.resolveAll(VALIDATORS)`
возвращает пустой массив `[]` (тогда как `container.resolve(VALIDATORS)` выбрасывает
`DependencyNotFoundError`). Всегда используйте `resolveAll` / `@InjectAll`, чтобы
случай отсутствия поставщиков обрабатывался корректно:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Смешивание множественной и одиночной регистрации {#mixing-multi-and-single}

Регистрация провайдера с `multi: true` для токена, у которого уже есть одиночная
регистрация, преобразует регистрацию этого токена в список мультипровайдеров,
содержащий как исходного провайдера, так и нового (ошибка не выбрасывается).
Регистрация *второго* одиночного провайдера без `multi: true` (и без
`{ override: true }`) выбрасывает `DuplicateRegistrationError`. Придерживайтесь для каждого токена
последовательно либо одиночной, либо множественной модели (`createMultiToken<T>`), чтобы избежать неоднозначности.

## Реальный пример — индикаторы состояния {#a-real-example--health-indicators}

Модуль экосистемы `titan-health` использует мультиинъекцию, чтобы любой
модуль мог предоставить индикатор без изменения потребителя:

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

Добавление `PaymentsModule` в корневой модуль добавляет индикатор в
агрегатор состояния. Удаление модуля удаляет индикатор.
Никаких других изменений в коде.

Точное имя и структура токена принадлежат `titan-health`;
показанный выше паттерн является общим рецептом мультиинъекции.

## Антипаттерны {#anti-patterns}

- **Забытый флаг `multi: true`.** Без `multi: true` (или `createMultiToken`
  с явным `{ multi: true }` в `container.register`) вторая
  регистрация выбрасывает `DuplicateRegistrationError`, если только не передан
  `{ override: true }`.
- **Использование `@Inject` / `container.resolve` с мультитокеном.** Оба возвращают только
  первого провайдера (а `resolve` выбрасывает исключение, если провайдеров нет); всегда используйте
  `@InjectAll` (из `@omnitron-dev/titan/decorators`) и `container.resolveAll`.
- **Поведение, зависящее от порядка, без явного упорядочивания.** `resolveAll` возвращает
  новый массив при каждом вызове в порядке регистрации. Если ваш потребитель предполагает
  определённый порядок, задайте этот порядок в самих провайдерах (поле `priority`,
  шаг сортировки) — не полагайтесь на случайный порядок импорта.
