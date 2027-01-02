---
sidebar_position: 4
id: "ru/titan/modules-system/authoring-modules"
slug: "/ru/docs/titan/modules-system/authoring-modules"
title: "Создание модуля"
description: "Как создать, упаковать и опубликовать модуль Titan для сообщества."
locale: "ru"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# Создание модуля {#authoring-a-module}

Это канонический рецепт создания модуля Titan. Каждый официальный пакет `titan-*` построен по этому шаблону, и любой достойный внимания модуль от сообщества следует той же структуре.

Цель — **модуль, который выглядит и ведёт себя как официальный**: типизированные опции `forRoot`, сервисы с поддержкой жизненного цикла, экспортированные токены, документация в едином формате — всё готово к подключению в существующее приложение без неожиданностей.

## Что такое «модуль» в Titan {#what-a-module-means-in-titan}

Модуль — это класс с декоратором `@Module`, который:

1. **Объявляет провайдеры** — сервисы, которые он предоставляет контейнеру.
2. **Объявляет экспорты** — провайдеры, доступные импортирующим модулям.
3. **Опционально предоставляет статическую фабрику `forRoot` (и `forRootAsync`)**, возвращающую `DynamicModule`, которая настраивает его провайдеры на основе опций, переданных вызывающей стороной.

Этот паттерн позволяет каждому приложению Titan собирать нужный набор модулей с требуемой конфигурацией: один и тот же код, разные привязки.

## Структура пакета {#package-skeleton}

Начните со следующей структуры:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — класс @Module + forRoot
  - `foo.service.ts` — основной сервис, предоставляемый потребителям
  - `foo.types.ts` — публичные типы (опции, интерфейсы)
  - `foo.tokens.ts` — DI-токены для каждого экспорта
  - `foo.decorators.ts` — опционально: декораторы при необходимости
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

**Всегда** объявляйте `@omnitron-dev/titan` как `peerDependency` — никогда как обычную зависимость (`dependencies`). В противном случае у потребителя окажутся две копии фреймворка, и DI перестанет работать без явных ошибок.

## Шаг 1 — определите интерфейс опций {#step-1--define-the-options-interface}

Метод `forRoot` каждого модуля принимает единый объект опций. Поместите интерфейс в `*.types.ts`:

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

import type { ModuleAsyncOptions, AsyncOptionsFactory } from '@omnitron-dev/titan/nexus';

export interface IFooOptionsFactory extends AsyncOptionsFactory<IFooModuleOptions> {
  createOptions(): Promise<IFooModuleOptions> | IFooModuleOptions;
}

export interface IFooModuleAsyncOptions extends ModuleAsyncOptions<IFooModuleOptions, IFooOptionsFactory> {}
```

Принятые соглашения по именованию:

- Имя интерфейса = `I` + имя модуля + `ModuleOptions`
- Асинхронный вариант = то же имя + `Async`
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

Токены выносятся в отдельный файл, чтобы потребители могли импортировать их, не подтягивая саму реализацию.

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
      this.logger.debug({ path }, 'fetch');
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

- `@Injectable()`, чтобы контейнер мог разрешить зависимость.
- Внедряйте объект опций через выделенный токен; **никогда** не внедряйте `IFooModuleOptions` напрямую.
- Внедряйте логгер, чтобы потребители видели, что делает ваш модуль.
- Реализуйте хуки жизненного цикла провайдеров (`OnInit`, `OnDestroy` / `dispose`) на ваших сервисах, если они удерживают ресурсы, и хуки модуля (`onStart`, `onStop`) на классе с `@Module` (`IModule`), когда модуль управляет внешними жизненными циклами.

## Шаг 4 — напишите класс модуля {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createAsyncOptionsProvider } from '@omnitron-dev/titan/nexus';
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
   * Configure FooModule with async options — supports `useFactory`,
   * `useClass`, and `useExisting` via `createAsyncOptionsProvider`.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        ...createAsyncOptionsProvider(FOO_OPTIONS_TOKEN, options),
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

**`@Module({})` на классе намеренно оставлен пустым** — методы `forRoot`/`forRootAsync` во время вызова формируют `DynamicModule`, который содержит фактический список провайдеров.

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

Экспортируйте только то, что действительно является публичным. Внутренние вспомогательные сущности должны оставаться неэкспортированными.

## Шаг 6 — напишите README для потребителей {#step-6--write-the-consumer-facing-readme}

README — это публичный контракт. Используйте этот каркас (ту же структуру применяет каждый официальный модуль):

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

## Опционально — паттерны асинхронных опций {#optional--async-options-patterns}

Для модулей, опции которых нужно загружать из `ConfigModule` или другого асинхронного источника, `forRootAsync` поддерживает несколько видов фабрик:

### `useFactory` (наиболее частый вариант) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — для фабрик с собственными зависимостями {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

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

## Опционально — декораторы {#optional--decorators}

Если вашему модулю полезен декоратор (например, `@FooCache`, `@FooLog`), разместите его в `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Или для декораторов уровня метода следуйте паттерну `createMethodInterceptor` из `@omnitron-dev/titan/decorators`.

## Опционально — индикатор работоспособности {#optional--health-indicator}

Если ваш модуль взаимодействует с внешней зависимостью, поставляйте индикатор работоспособности (health indicator), чтобы потребители могли зарегистрировать его в [`titan-health`](../modules/health.mdx):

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

## Чек-лист соглашений по модулям {#module-conventions-checklist}

Когда ваш модуль готов к публикации, проверьте:

- [ ] `@omnitron-dev/titan` указан в `peerDependency` (а не в `dependency`)
- [ ] Класс модуля называется `TitanFooModule` (соответствует официальному именованию)
- [ ] `forRoot(options)` возвращает `DynamicModule` с явными `providers` / `exports`
- [ ] Реализован `forRootAsync(options)`, если опции могут поступать из другого модуля
- [ ] Каждый публичный экспорт находится в `index.ts`; ничего не утекает через глубокие импорты
- [ ] Каждый DI-токен типизирован (`createToken<T>(name)`)
- [ ] Основной сервис помечен `@Injectable()`
- [ ] Хуки жизненного цикла (`onInit` / `onDestroy` на провайдерах; `onStart` / `onStop` на классах `@Module`) реализованы там, где этого требует состояние
- [ ] Интерфейс опций полностью документирован с помощью JSDoc
- [ ] README соответствует структуре официальных модулей
- [ ] Экспортирован индикатор работоспособности, если модуль владеет внешней зависимостью
- [ ] Набор тестов покрывает успешный сценарий, жизненный цикл и случаи ошибок

## Публикация {#publishing}

Проверьте содержимое пакета перед публикацией собственного модуля. Выберите реестр, в котором вы контролируете область (scope). [Читатели Omnitron](../../getting-started/package-registry.md#access) имеют доступ только на скачивание.

```bash
pnpm build
npm pack --dry-run
```

Для включения в документацию Titan:

1. Добавьте запись в [Модули сообщества](../modules/community.mdx) с URL пакета и однострочным описанием назначения.
2. Откройте PR в `omnitron-dev/omni` со ссылкой на ваш репозиторий, обязательством по сопровождению и ссылками на документацию / тесты.

## Практический пример — полный `titan-foo` {#worked-example--complete-titan-foo}

Собираем всё вместе:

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

Потребитель:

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

Потребитель, использующий ваш модуль, не должен замечать разницы между официальным модулем и модулем сообщества. Такова планка качества.

## Смотрите также {#see-also}

- [Система модулей / Определение модулей](./defining-modules.md) — основы работы с модулями
- [Система модулей / Динамические модули](./dynamic-modules.md) — паттерны `forRoot` / `forRootAsync`
- [Модули сообщества](../modules/community.mdx) — как зарегистрировать ваш модуль в каталоге
- [Тестирование / Модули](../testing/modules.md) — написание тестов для вашего модуля, на которые смогут полагаться потребители
