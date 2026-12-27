---
sidebar_position: 5
id: "ru/titan/di/multi-injection"
slug: "/ru/docs/titan/di/multi-injection"
title: "Мультиинъекция"
description: "Один токен, множество провайдеров — канонический паттерн для плагинов, валидаторов и цепочек middleware."
locale: "ru"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Мультиинъекция {#multi-injection}

Мультиинъекция — это один токен с множеством провайдеров. Разрешение
токена возвращает массив всех этих провайдеров. Это основа каждого
паттерна плагинов или реестров в Titan.

## Базовый паттерн {#the-basic-pattern}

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

Потребитель внедряет массив:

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

Массив содержит все провайдеры, зарегистрированные для `VALIDATORS`,
в порядке их регистрации. Новые валидаторы в новых модулях
подключаются без изменения потребителя.

> В Titan также входит специальный декоратор `@InjectAll(token)`
> (`@omnitron-dev/titan`), который явно разрешает *все* провайдеры,
> привязанные к токену, в массив — используйте его, когда хотите,
> чтобы намерение было однозначным в месте внедрения.

## Почему это важно {#why-this-matters}

Альтернатива — реестр, который поддерживает сам потребитель, — жёстко
связывает потребителя и поставщиков. Добавление нового валидатора
означает редактирование потребителя. При мультиинъекции потребитель
зависит от токена, и поставщики зависят от токена. Они никогда не
встречаются напрямую.

Это основа каждой точки расширения в Titan:

- **Индикаторы состояния** — модули предоставляют их, агрегатор
  потребляет.
- **DI middleware** — модули предоставляют их, контейнер потребляет.
- **Netron RPC middleware** — модули предоставляют их, Netron потребляет.
- **Задачи фаз жизненного цикла** — модули предоставляют их,
  координатор потребляет.
- **Пользовательские обработчики событий** — модули предоставляют их,
  шина потребляет.

Все они используют мультиинъекцию под капотом.

## Межмодульные мультитокены {#cross-module-multi-tokens}

Мультитокены компонуются между модулями. Если модуль A регистрирует два
провайдера, а модуль B — один, потребитель, импортирующий оба модуля,
получает все три:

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

Такое накопление представляет собой композицию `imports` во время
выполнения. Удалите `ExtraValidatorsModule` из корневого модуля, и
`SignupService` будет видеть только базовые валидаторы — никаких
других изменений в коде не потребуется.

## Порядок {#order}

Провайдеры регистрируются в том порядке, в котором обнаруживаются их
модули, что следует графу `imports`. Внутри модуля регистрация идёт в
порядке перечисления в `providers`. Результат детерминирован, но
привязан к порядку импорта, поэтому, если порядок имеет значение
(например, в цепочках middleware), задайте его явно:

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

## Необязательные пустые массивы {#optional-empty-arrays}

Если не зарегистрирован ни один провайдер, разрешение мультитокена
возвращает пустой массив — не `undefined` и не выбрасывает исключение.
Это значит, что потребители могут писать код, который естественным
образом обрабатывает случай отсутствия поставщиков:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Смешивание multi и single {#mixing-multi-and-single}

Токен бывает либо множественным (multi), либо одиночным (single). Вы не
можете зарегистрировать для одного и того же токена один провайдер без
`multi: true`, а другой с `multi: true` — фреймворк выбросит ошибку на
этапе регистрации.

Если вам нужен паттерн «побеждает первый», используйте обычный одиночный
токен в сочетании с `useExisting` для создания псевдонима выбранной
реализации. Если вам нужен паттерн «все сразу», используйте `multi`.

## Реальный пример — индикаторы состояния {#a-real-example--health-indicators}

Модуль экосистемы `titan-health` использует мультиинъекцию, чтобы
любой модуль мог добавить индикатор без изменения потребителя:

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

Добавление `PaymentsModule` в корневой модуль добавляет индикатор в
агрегатор состояния. Удаление модуля убирает индикатор. Никаких
других изменений в коде.

Точное имя и структура токена определяются в `titan-health`;
показанный выше паттерн — это общий рецепт мультиинъекции.

## Антипаттерны {#anti-patterns}

- **Забытый флаг `multi: true`.** Без него вторая регистрация
  перезаписывает первую. Симптом: в массиве оказывается только один
  провайдер.
- **Мутирование разрешённого массива.** Контейнер не создаёт защитную
  копию. Изменение массива изменяет кешированный результат разрешения.
  Относитесь к разрешённым массивам как к доступным только для чтения.
- **Поведение, зависящее от порядка, без явной сортировки.** Если ваш
  потребитель рассчитывает на определённый порядок, задайте этот порядок
  в самих провайдерах (поле `priority`, шаг сортировки) — не полагайтесь
  на случайное совпадение порядка импорта.
