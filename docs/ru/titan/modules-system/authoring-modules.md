---
sidebar_position: 4
id: "ru/titan/modules-system/authoring-modules"
slug: "/ru/docs/titan/modules-system/authoring-modules"
title: "Создание модуля"
description: "Как создать, упаковать и опубликовать модуль Titan для сообщества."
locale: "ru"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "48270133ead9aeb2"
---

# Создание модуля {#authoring-a-module}

Это каноническое руководство по созданию модуля Titan. Каждый официальный пакет `titan-*` построен по этому шаблону, и любой достойный внимания модуль сообщества следует такой же структуре.

Цель — создать **модуль, который выглядит и ведёт себя как официальный**: типизированные параметры `forRoot`, сервисы с поддержкой жизненного цикла, экспортированные токены, единый формат документации и полная готовность к подключению в существующее приложение без неожиданностей.

## Что такое «модуль» в Titan {#what-a-module-means-in-titan}

Модуль — это класс с декоратором `@Module`, который:

1. **Объявляет провайдеры** — сервисы, которые он добавляет в контейнер.
2. **Объявляет экспорты** — провайдеры, видимые импортирующим модулям.
3. **Опционально предоставляет `forRoot` (и `forRootAsync`)** — статическую фабрику, возвращающую `DynamicModule` и настраивающую провайдеры на основе переданных вызывающей стороной параметров.

Этот паттерн позволяет каждому приложению Titan собирать нужный набор модулей с необходимой конфигурацией — один и тот же код, разные привязки.

## Структура пакета {#package-skeleton}

Начните с такой структуры файлов:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — класс @Module + forRoot
  - `foo.service.ts` — основной сервис, предоставляемый пользователям
  - `foo.types.ts` — публичные типы (параметры, интерфейсы)
  - `foo.tokens.ts` — DI-токены для каждого экспорта
  - `foo.decorators.ts` — опционально: декораторы, если они нужны
  - `index.ts` — публичный barrel-файл
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Основное в `package.json` {#packagejson-essentials}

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

**Всегда** объявляйте `@omnitron-dev/titan` в `peerDependency` — никогда не добавляйте его в обычные зависимости (`dependencies`). Иначе у конечного пользователя окажутся две копии фреймворка, и DI тихо сломается.

## Шаг 1 — определение интерфейса параметров {#step-1--define-the-options-interface}

Метод `forRoot` каждого модуля принимает единый объект с параметрами. Разместите интерфейс в `*.types.ts`:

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

Общепринятое именование:

- Имя интерфейса = `I` + имя модуля + `ModuleOptions`
- Асинхронный вариант = то же самое + `Async`
- Каждое поле задокументировано с помощью JSDoc
- Необязательные поля оканчиваются на `?`; обязательные — без него

## Шаг 2 — определение DI-токенов {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Токены выносятся в отдельный файл, чтобы пользователи могли импортировать их, не подтягивая реализацию.

## Шаг 3 — написание сервиса {#step-3--write-the-service}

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
- Внедряйте объект параметров через выделенный токен; **никогда** не внедряйте `IFooModuleOptions` напрямую.
- Внедряйте логгер, чтобы пользователи видели, что делает ваш модуль.
- Реализуйте хуки жизненного цикла провайдеров (`OnInit`, `OnDestroy` / `dispose`) в своих сервисах, если они удерживают ресурсы, а также хуки модуля (`onStart`, `onStop`) в классе `@Module` (`IModule`), когда модуль управляет внешними жизненными циклами.

## Шаг 4 — написание класса модуля {#step-4--write-the-module-class}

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

**`@Module({})` намеренно оставлен пустым** на классе — методы `forRoot`/`forRootAsync` во время вызова формируют `DynamicModule`, который и содержит фактический список провайдеров.

## Шаг 5 — создание публичного barrel-файла {#step-5--write-the-public-barrel}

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

Экспортируйте только то, что действительно является публичным. Внутренние вспомогательные функции должны оставаться неэкспортированными.

## Шаг 6 — написание README для пользователей {#step-6--write-the-consumer-facing-readme}

README — это публичный контракт. Используйте этот шаблон (такой же формат применяется в каждом официальном модуле):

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

### `useFactory` (наиболее распространённый) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — для фабрик со своими зависимостями {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — когда класс фабрики уже зарегистрирован {#useexisting--when-the-factory-class-is-already-provided}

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

А для декораторов уровня методов используйте паттерн `createMethodInterceptor` из `@omnitron-dev/titan/decorators`.

## Дополнительно — индикатор состояния {#optional--health-indicator}

Если ваш модуль взаимодействует с внешней зависимостью, добавьте в него индикатор состояния, чтобы пользователи могли зарегистрировать его в [`titan-health`](../modules/health.mdx):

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

## Чек-лист соглашений для модуля {#module-conventions-checklist}

Когда ваш модуль будет готов к публикации, проверьте следующее:

- [ ] `@omnitron-dev/titan` указан в `peerDependency` (а не в `dependency`)
- [ ] Класс модуля называется `TitanFooModule` (соответствует официальному именованию)
- [ ] `forRoot(options)` возвращает `DynamicModule` с явными `providers` / `exports`
- [ ] Реализован `forRootAsync(options)`, если параметры могут поступать из другого модуля
- [ ] Каждый публичный экспорт присутствует в `index.ts`; ничто не утекает через глубокие импорты
- [ ] Каждый DI-токен типизирован (`createToken<T>(name)`)
- [ ] Основной сервис помечен `@Injectable()`
- [ ] Хуки жизненного цикла (`onInit` / `onDestroy` на провайдерах; `onStart` / `onStop` на классах `@Module`) реализованы везде, где этого требует состояние
- [ ] Интерфейс параметров полностью задокументирован с помощью JSDoc
- [ ] README соответствует формату официальных модулей
- [ ] Индикатор состояния экспортирован, если модуль отвечает за внешнюю зависимость
- [ ] Набор тестов покрывает штатный сценарий, жизненный цикл и обработку ошибок

## Публикация {#publishing}

Проверьте содержимое пакета перед публикацией собственного модуля. Выберите реестр, в котором вы контролируете область видимости (`scope`). У [пользователей Omnitron с правами на чтение](../../getting-started/package-registry.md#access) есть доступ только на скачивание.

```bash
pnpm build
npm pack --dry-run
```

Чтобы попасть в документацию Titan:

1. Добавьте запись в раздел [Модули сообщества](../modules/community.mdx) со ссылкой на пакет и кратким однострочным описанием назначения.
2. Откройте PR в репозиторий `omnitron-dev/omni`, указав ссылку на ваш репозиторий, обязательства по поддержке и ссылки на документацию и тесты.

## Полный пример — готовый `titan-foo` {#worked-example--complete-titan-foo}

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

Использование в приложении:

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

Пользователь, подключающий ваш модуль, не должен замечать разницы между официальным модулем и модулем сообщества. Именно такой уровень качества является стандартом.

## См. также {#see-also}

- [Система модулей / Определение модулей](./defining-modules.md) — основы работы с модулями
- [Система модулей / Динамические модули](./dynamic-modules.md) — паттерны `forRoot` / `forRootAsync`
- [Модули сообщества](../modules/community.mdx) — как зарегистрировать ваш модуль в каталоге
- [Тестирование / Модули](../testing/modules.md) — написание надёжных тестов для вашего модуля, на которые смогут полагаться пользователи
