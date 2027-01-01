---
sidebar_position: 4
id: "ru/titan/modules-system/authoring-modules"
slug: "/ru/docs/titan/modules-system/authoring-modules"
title: "Создание модуля"
description: "Как разработать, упаковать и опубликовать модуль Titan для сообщества."
locale: "ru"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "55a4b1dbad4d9ab9"
---

# Создание модуля {#authoring-a-module}

Это каноническое руководство по созданию модуля Titan. Каждый официальный пакет `titan-*` построен по этому шаблону, и любой достойный модуль от сообщества следует той же структуре.

Цель — получить **модуль, который выглядит и ведёт себя как официальный**: типизированные параметры `forRoot`, сервисы с поддержкой жизненного цикла, экспортируемые токены и документация в едином формате, чтобы его можно было без неожиданностей подключить к существующему приложению.

## Что означает «модуль» в Titan {#what-a-module-means-in-titan}

Модуль — это класс с декоратором `@Module`, который:

1. **Объявляет провайдеры** — сервисы, которые он добавляет в контейнер.
2. **Объявляет экспорты** — провайдеры, видимые импортирующим модулям.
3. **При необходимости предоставляет статическую фабрику `forRoot` (и `forRootAsync`)**, возвращающую `DynamicModule` и настраивающую провайдеры на основе переданных вызывающей стороной параметров.

Такой паттерн позволяет каждому приложению Titan собирать свой набор модулей с нужной конфигурацией — один и тот же код, но разные привязки.

## Каркас пакета {#package-skeleton}

Начните со следующей структуры:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — класс @Module + forRoot
  - `foo.service.ts` — основной сервис, предоставляемый потребителям
  - `foo.types.ts` — публичные типы (параметры, интерфейсы)
  - `foo.tokens.ts` — DI-токены для каждого экспорта
  - `foo.decorators.ts` — необязательно: декораторы при необходимости
  - `index.ts` — публичный barrel-файл
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Основы `package.json` {#packagejson-essentials}

```json
{
  "name": "@your-scope/titan-foo",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" }
  },
  "peerDependencies": {
    "@omnitron-dev/titan": "^0.1.0"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json"
  }
}
```

**Всегда** объявляйте `@omnitron-dev/titan` в `peerDependencies` (`peerDependency`) — никогда не добавляйте его в обычные зависимости (`dependencies`). В противном случае потребитель получит две копии фреймворка, и DI перестанет работать без явных ошибок.

## Шаг 1 — определите интерфейс параметров {#step-1--define-the-options-interface}

Метод `forRoot` каждого модуля принимает единый объект параметров. Поместите интерфейс в файл `*.types.ts`:

```typescript
// src/foo.types.ts

export interface IFooModuleOptions {
  /** Required: API key for the upstream service */
  apiKey: string;

  /** Optional: request timeout in milliseconds */
  timeoutMs?: number;

  /** Optional: enable verbose logging */
  debug?: boolean;

  /** Optional: make module global */
  isGlobal?: boolean;
}

export interface IFooModuleAsyncOptions {
  imports?: any[];
  useFactory?: (...args: any[]) => Promise<IFooModuleOptions> | IFooModuleOptions;
  inject?: any[];
  isGlobal?: boolean;
}
```

Принятые соглашения об именовании:

- Имя интерфейса = `I` + имя модуля + `ModuleOptions`
- Асинхронный вариант = то же самое + `Async`
- Каждое поле документируется с помощью JSDoc
- Необязательные поля помечаются `?`; обязательные — нет

## Шаг 2 — определите DI-токены {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Токены выносятся в отдельный файл, чтобы потребители могли импортировать их, не подтягивая реализацию.

## Шаг 3 — напишите сервис {#step-3--write-the-service}

```typescript
// src/foo.service.ts

import { Injectable, Inject } from '@omnitron-dev/titan';
import { LOGGER_SERVICE_TOKEN, type ILoggerModule }
  from '@omnitron-dev/titan/module/logger';
import { FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import type { IFooModuleOptions } from './foo.types.js';

@Injectable()
export class FooService {
  private readonly logger;

  constructor(
    @Inject(FOO_OPTIONS_TOKEN)        private readonly options: IFooModuleOptions,
    @Inject(LOGGER_SERVICE_TOKEN)     loggerModule: ILoggerModule,
  ) {
    this.logger = loggerModule.child({ context: 'FooService' });
  }

  async fetch(path: string): Promise<unknown> {
    if (this.options.debug) {
      this.logger.debug('fetch', { path });
    }
    // …actual work using this.options.apiKey, this.options.timeoutMs
    return { path };
  }

  // Lifecycle hooks — implement if the service holds external state
  async onInit(): Promise<void> {
    // E.g. validate credentials before serving traffic
  }

  async onDestroy(): Promise<void> {
    // E.g. close connections / drain queues
  }
}
```

**Ключевые соглашения:**

- Используйте `@Injectable()`, чтобы контейнер мог разрешить зависимость.
- Внедряйте объект параметров через выделенный токен; **никогда** не внедряйте `IFooModuleOptions` напрямую.
- Внедряйте логгер, чтобы потребители видели, что делает ваш модуль.
- Реализуйте хуки жизненного цикла провайдера (`OnInit`, `OnDestroy` / `dispose`) в своих сервисах, если они удерживают ресурсы, и хуки модуля (`onStart`, `onStop`) в классе `@Module` (`IModule`), если модуль управляет внешними жизненными циклами.

## Шаг 4 — напишите класс модуля {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN, FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import { FooService } from './foo.service.js';
import type { IFooModuleOptions, IFooModuleAsyncOptions } from './foo.types.js';

@Module({})
export class TitanFooModule {
  /**
   * Configure FooModule with static options.
   */
  static forRoot(options: IFooModuleOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      providers: [
        { provide: FOO_OPTIONS_TOKEN, useValue: options },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }

  /**
   * Configure FooModule with async options — resolves options via
   * a factory that can inject other providers.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        {
          provide:    FOO_OPTIONS_TOKEN,
          useFactory: options.useFactory!,
          inject:     options.inject ?? [],
        },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

**Декоратор `@Module({})` на классе намеренно оставлен пустым** — методы `forRoot`/`forRootAsync` во время вызова формируют `DynamicModule`, который и содержит фактический список провайдеров.

## Шаг 5 — напишите публичный barrel-файл {#step-5--write-the-public-barrel}

```typescript
// src/index.ts

export { TitanFooModule } from './foo.module.js';
export { FooService } from './foo.service.js';
export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';
export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
} from './foo.tokens.js';

// Decorators, if any:
// export { Foo } from './foo.decorators.js';
```

Экспортируйте только то, что действительно является публичным API. Внутренние вспомогательные модули не должны экспортироваться.

## Шаг 6 — напишите README для пользователей {#step-6--write-the-consumer-facing-readme}

README — это публичный контракт. Используйте этот каркас (ту же структуру применяют все официальные модули):

```markdown
# @your-scope/titan-foo

> One-sentence description.

## Install

\`\`\`bash
pnpm add @your-scope/titan-foo @omnitron-dev/titan
\`\`\`

## Quickstart

\`\`\`typescript
import { TitanFooModule } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
})
class AppModule {}
\`\`\`

## Options

| Option       | Type     | Default | Description |
| ------------ | -------- | ------- | ----------- |
| `apiKey`     | string   | —       | …           |
| `timeoutMs`  | number   | 5000    | …           |

## Services

| Class         | Token                  | Purpose |
| ------------- | ---------------------- | ------- |
| `FooService`  | `FOO_SERVICE_TOKEN`    | …       |

## Lifecycle

…

## Anti-patterns

…
```

## Дополнительно — паттерны асинхронных параметров {#optional--async-options-patterns}

Для модулей, параметры которых нужно загружать из `ConfigModule` или другого асинхронного источника, `forRootAsync` поддерживает несколько фабрик:

### `useFactory` (наиболее частый вариант) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — для фабрик с собственными зависимостями {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — когда класс фабрики уже зарегистрирован как провайдер {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Дополнительно — декораторы {#optional--decorators}

Если вашему модулю полезен декоратор (например, `@FooCache`, `@FooLog`), поместите его в `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Или для декораторов уровня методов следуйте паттерну `createMethodInterceptor` из `@omnitron-dev/titan/decorators`.

## Дополнительно — индикатор состояния (health indicator) {#optional--health-indicator}

Если ваш модуль взаимодействует с внешней зависимостью, добавьте в поставку индикатор состояния, чтобы потребители могли зарегистрировать его в [`titan-health`](../modules/health.mdx):

```typescript
// src/foo.health.ts

import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator, HealthIndicatorResult }
  from '@omnitron-dev/titan-health';

@Injectable()
export class FooHealthIndicator implements IHealthIndicator {
  name = 'foo';

  constructor(private readonly foo: FooService) {}

  async check(): Promise<HealthIndicatorResult> {
    try {
      await this.foo.ping();
      return { status: 'healthy' };
    } catch (e) {
      return { status: 'unhealthy', message: String(e) };
    }
  }
}
```

Экспортируйте его как `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Чек-лист соглашений для модулей {#module-conventions-checklist}

Когда модуль будет готов к публикации, проверьте следующее:

- [ ] `@omnitron-dev/titan` указан в `peerDependencies` (а не в `dependencies`)
- [ ] Класс модуля называется `TitanFooModule` (соответствует официальному именованию)
- [ ] `forRoot(options)` возвращает `DynamicModule` с явными `providers` / `exports`
- [ ] Реализован `forRootAsync(options)`, если параметры могут поступать из другого модуля
- [ ] Весь публичный экспорт находится в `index.ts`; ничего не утекает через глубокие импорты
- [ ] Каждый DI-токен типизирован (`createToken<T>(name)`)
- [ ] Основной сервис отмечен декоратором `@Injectable()`
- [ ] Реализованы хуки жизненного цикла (`onInit` / `onDestroy` на провайдерах; `onStart` / `onStop` на классах `@Module`), где этого требует состояние
- [ ] Интерфейс параметров полностью документирован с помощью JSDoc
- [ ] README следует структуре официальных модулей
- [ ] Экспортирован индикатор состояния, если модуль владеет внешней зависимостью
- [ ] Набор тестов покрывает успешный сценарий, жизненный цикл и обработку ошибок

## Публикация {#publishing}

Проверьте содержимое пакета перед публикацией собственного модуля. Выберите реестр, в котором вы контролируете область видимости (scope). [Читатели Omnitron](../../getting-started/package-registry.md#access) имеют доступ только на скачивание.

```bash
pnpm build
npm pack --dry-run
```

Чтобы включить модуль в документацию Titan:

1. Добавьте запись в раздел [Модули сообщества](../modules/community.mdx) с URL пакета и однострочным описанием назначения.
2. Откройте PR в репозиторий `omnitron-dev/omni` со ссылкой на ваш репозиторий, подтверждением сопровождения и ссылками на документацию и тесты.

## Практический пример — полный `titan-foo` {#worked-example--complete-titan-foo}

Собираем всё воедино:

```typescript
// src/index.ts (final state)

export { TitanFooModule }       from './foo.module.js';
export { FooService }           from './foo.service.js';
export { FooHealthIndicator }   from './foo.health.js';

export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
  FOO_HEALTH_INDICATOR_TOKEN,
} from './foo.tokens.js';

export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';

export { InjectFoo } from './foo.decorators.js';
```

Использование потребителем:

```typescript
import { TitanFooModule, InjectFoo, type FooService } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
  providers: [MyService],
})
class AppModule {}

@Injectable()
class MyService {
  constructor(@InjectFoo() private readonly foo: FooService) {}

  async fetchSomething() {
    return this.foo.fetch('/data');
  }
}
```

Потребитель вашего модуля не должен замечать разницы между официальным модулем и модулем от сообщества. Именно такой уровень качества является ориентиром.

## Смотрите также {#see-also}

- [Система модулей / Определение модулей](./defining-modules.md) — основы работы с модулями
- [Система модулей / Динамические модули](./dynamic-modules.md) — паттерны `forRoot` / `forRootAsync`
- [Модули сообщества](../modules/community.mdx) — как зарегистрировать ваш модуль в каталоге
- [Тестирование / Модули](../testing/modules.md) — как писать надёжные тесты для вашего модуля
