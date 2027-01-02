---
sidebar_position: 5
id: "ru/titan/di/multi-injection"
slug: "/ru/docs/titan/di/multi-injection"
title: "Множественное внедрение"
description: "Один токен, множество провайдеров — канонический паттерн для плагинов, валидаторов и цепочек middleware."
locale: "ru"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Множественное внедрение {#multi-injection}

Множественное внедрение — это один токен с множеством провайдеров. Разрешение такого токена возвращает массив из всех них. Это основа для любого паттерна плагинов или реестров в Titan.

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

(`useExisting` также принимается во время выполнения через `defineExisting` / `@Module`, тогда как `ProviderWithToken` типизирует свойство псевдонима как `useToken`.)

Потребитель внедряет этот массив с помощью `@InjectAll` (или `@InjectMany`) из `@omnitron-dev/titan/decorators` — **не** `@Inject`, который разрешает только первый провайдер:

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

Массив содержит все провайдеры, зарегистрированные для `VALIDATORS`, в порядке их регистрации. Не-transient регистрации множественных провайдеров получают приватные ключи кеша типа `Symbol`, поэтому несколько провайдеров на одном токене (или в родительских контейнерах) никогда не конфликтуют в `instances` или `scopedInstances`; `resolveAll` и `resolveMany` передают дочерним контейнерам владение унаследованными scoped/request-ресурсами, сохраняя при этом синглтоны в регистрирующем контейнере. Новые валидаторы в новых модулях подключаются без изменений в потребителе.

> **Используйте `@InjectAll` / `resolveAll`, а не `@Inject` / `resolve`:**
> `@InjectAll(token)` и `@InjectMany(token)` экспортируются из
> `@omnitron-dev/titan/decorators` (а не из корневого `@omnitron-dev/titan`).
> Программно вызывайте `container.resolveAll(VALIDATORS)` — обычный
> `container.resolve(VALIDATORS)` разрешает **только первый** зарегистрированный
> провайдер. При программной регистрации для не-мульти-токена передавайте
> `{ multi: true }` третьим аргументом в `container.register(token, provider, { multi: true })`
> (или создайте токен с помощью `createMultiToken<T>(name)`).

## Почему это важно {#why-this-matters}

Альтернатива — реестр, который ведёт сам потребитель — создаёт связность между потребителем и поставщиками реализаций. Добавление нового валидатора в таком случае требует правки кода потребителя. При множественном внедрении потребитель зависит от токена, и поставщики зависят от токена — напрямую они никогда не пересекаются.

Этот паттерн подходит для точек расширения уровня приложения, в которых несколько функциональных модулей предоставляют свои реализации без редактирования потребляющего сервиса:

- **Валидаторы входных данных и доменной логики** — функциональные модули регистрируют правила, а сервис приложения запускает их все.
- **Хуки плагинов или приёмники аудита** — модули добавляют наблюдателей, а диспетчер рассылает события каждому зарегистрированному обработчику.
- **Форматтеры отчётов и экспорта** — модули предоставляют форматтеры с привязкой к формату вывода, а экспортёр собирает их через `@InjectAll`.

(Встроенные подсистемы Titan, такие как `titan-health`, middleware для Netron RPC и обработчики событий, используют явные параметры модулей или API декораторов и реестров, а не DI-токены множественного внедрения.)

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

Накопление представляет собой композицию `imports` во время выполнения. Уберите `ExtraValidatorsModule` из корневого модуля — и `SignupService` будет видеть только базовые валидаторы, без каких-либо других изменений в коде.

## Порядок {#order}

Провайдеры регистрируются в том порядке, в котором обнаруживаются их модули согласно графу `imports`. Внутри модуля регистрация следует порядку в `providers`. Результат детерминирован, но привязан к порядку импортов, поэтому если порядок важен (например, в цепочках middleware), задавайте его явно:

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

Если для `VALIDATORS` не зарегистрировано ни одного провайдера, `container.resolveAll(VALIDATORS)` возвращает пустой массив `[]` (тогда как `container.resolve(VALIDATORS)` выбрасывает `DependencyNotFoundError`). Всегда используйте `resolveAll` / `@InjectAll`, чтобы случай без единого провайдера обрабатывался корректно:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Смешивание одиночной и множественной регистрации {#mixing-multi-and-single}

Регистрация провайдера с `multi: true` для токена, у которого уже есть одиночная регистрация, преобразует регистрацию этого токена в список множественных провайдеров, содержащий и исходный, и новый провайдер (исключение не выбрасывается). Регистрация *второго* одиночного провайдера без `multi: true` (и без `{ override: true }`) выбрасывает `DuplicateRegistrationError`. Используйте каждый токен последовательно либо как одиночный, либо как множественный (`createMultiToken<T>`), чтобы избежать неоднозначности.

## Реальный пример — реестр плагинов или приёмников аудита приложения {#a-real-example--health-indicators}

Предположим, ваше приложение позволяет независимым доменным модулям добавлять плагины приёмников аудита или экспорта без изменения центрального сервиса (примечание: `titan-health` регистрирует индикаторы явно через `HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])` или `healthService.registerIndicator(...)`, а не через DI-мульти-токен):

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

Добавление `BillingAuditModule` в корневой модуль добавляет `BillingAuditSink` в любой сервис, внедряющий `@InjectAll(AUDIT_SINKS)`. Удаление модуля убирает этот приёмник без каких-либо изменений в потребителе.

## Антипаттерны {#anti-patterns}

- **Забытый параметр `multi: true`.** Без `multi: true` (или `createMultiToken` с явным `{ multi: true }` в `container.register`) вторая регистрация выбрасывает `DuplicateRegistrationError`, если не передано `{ override: true }`.
- **Использование `@Inject` / `container.resolve` для мульти-токена.** Оба возвращают только первый провайдер (а `resolve` выбрасывает ошибку, если провайдеров нет); всегда используйте `@InjectAll` (из `@omnitron-dev/titan/decorators`) и `container.resolveAll`.
- **Зависимость от порядка без явной сортировки.** `resolveAll` при каждом вызове возвращает новый массив, упорядоченный по порядку регистрации. Если ваш потребитель рассчитывает на определённый порядок, задайте его в самих провайдерах (поле `priority`, шаг сортировки) — не полагайтесь на случайное совпадение порядка импортов.
