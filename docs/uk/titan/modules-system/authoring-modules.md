---
sidebar_position: 4
id: "uk/titan/modules-system/authoring-modules"
slug: "/uk/docs/titan/modules-system/authoring-modules"
title: "Створення модуля"
description: "Як створити, запакувати та опублікувати модуль Titan, щоб поділитися ним зі спільнотою."
locale: "uk"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "48270133ead9aeb2"
---

# Створення модуля {#authoring-a-module}

Це канонічний рецепт створення модуля Titan. Кожен офіційний пакет `titan-*` побудований за цим шаблоном, і будь-який модуль спільноти, який варто використовувати, дотримується тієї самої структури.

Мета — **модуль, що виглядає та поводиться як офіційний**: типізовані параметри `forRoot`, сервіси з підтримкою життєвого циклу, експортовані токени, документація в тому ж форматі та готовність до підключення в наявний застосунок без несподіванок.

## Що означає «модуль» у Titan {#what-a-module-means-in-titan}

Модуль — це клас із декоратором `@Module`, який:

1. **Оголошує провайдери** — сервіси, які він передає в контейнер.
2. **Оголошує експорти** — провайдери, видимі для модулів, що його імпортують.
3. **За потреби надає статичну фабрику `forRoot` (та `forRootAsync`)**, яка повертає `DynamicModule`, налаштовуючи свої провайдери з переданих параметрів.

Цей патерн дозволяє кожному застосунку Titan формувати власний набір модулів із потрібною конфігурацією — той самий код, різні прив'язки.

## Каркас пакета {#package-skeleton}

Почніть із такої структури:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — клас із декоратором @Module + forRoot
  - `foo.service.ts` — основний сервіс, доступний споживачам
  - `foo.types.ts` — публічні типи (параметри, інтерфейси)
  - `foo.tokens.ts` — DI-токени для кожного експорту
  - `foo.decorators.ts` — за потреби: декоратори, якщо потрібні
  - `index.ts` — публічний barrel-файл
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Основні поля `package.json` {#packagejson-essentials}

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

**Завжди** оголошуйте `@omnitron-dev/titan` як `peerDependency` — ніколи як звичайну залежність. Інакше споживач отримає дві копії фреймворку, і DI зламається без жодних повідомлень.

## Крок 1 — визначте інтерфейс параметрів {#step-1--define-the-options-interface}

Метод `forRoot` кожного модуля приймає єдиний об'єкт параметрів. Розмістіть інтерфейс у `*.types.ts`:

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

Загальноприйняті правила іменування:

- Назва інтерфейсу = `I` + назва модуля + `ModuleOptions`
- Асинхронний варіант = те саме + `Async`
- Кожне поле задокументовано за допомогою JSDoc
- Необов'язкові поля закінчуються на `?`; обов'язкові — ні

## Крок 2 — визначте DI-токени {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Токени виносяться в окремий файл, щоб споживачі могли імпортувати їх без підтягування самої реалізації.

## Крок 3 — напишіть сервіс {#step-3--write-the-service}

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

**Ключові домовленості:**

- `@Injectable()`, щоб контейнер міг його розв'язати.
- Впроваджуйте набір параметрів через виділений токен; **ніколи** не впроваджуйте `IFooModuleOptions` напряму.
- Впроваджуйте логер, щоб споживачі бачили, що робить ваш модуль.
- Реалізуйте хуки життєвого циклу провайдера (`OnInit`, `OnDestroy` / `dispose`) у своїх сервісах, якщо вони утримують ресурси, та хуки модуля (`onStart`, `onStop`) у вашому класі `@Module` (`IModule`), коли модуль керує зовнішніми життєвими циклами.

## Крок 4 — напишіть клас модуля {#step-4--write-the-module-class}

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

**`@Module({})` на класі навмисно порожній** — методи `forRoot`/`forRootAsync` під час виклику створюють `DynamicModule`, який містить фактичний список провайдерів.

## Крок 5 — напишіть публічний barrel-файл {#step-5--write-the-public-barrel}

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

Експортуйте лише те, що справді є публічним. Внутрішні допоміжні сутності залишайте неекспортованими.

## Крок 6 — напишіть README для споживачів {#step-6--write-the-consumer-facing-readme}

README — це публічний контракт. Використовуйте цей каркас (ту саму структуру використовує кожен офіційний модуль):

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

## Додатково — патерни асинхронних параметрів {#optional--async-options-patterns}

Для модулів, параметри яких потрібно завантажувати з `ConfigModule` або іншого асинхронного джерела, `forRootAsync` підтримує кілька типів фабрик:

### `useFactory` (найпоширеніший) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — для фабрик із власними залежностями {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — коли клас фабрики вже надано {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Додатково — декоратори {#optional--decorators}

Якщо вашому модулю стануть у пригоді декоратори (наприклад, `@FooCache`, `@FooLog`), розмістіть їх у `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Або для декораторів рівня методів дотримуйтеся патерну `createMethodInterceptor` із `@omnitron-dev/titan/decorators`.

## Додатково — індикатор справності {#optional--health-indicator}

Якщо ваш модуль взаємодіє із зовнішньою залежністю, додайте індикатор справності (health indicator), щоб споживачі могли зареєструвати його в [`titan-health`](../modules/health.mdx):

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

Експортуйте його як `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Чекліст стандартів модуля {#module-conventions-checklist}

Коли ваш модуль буде готовий до публікації, перевірте:

- [ ] `@omnitron-dev/titan` вказано як `peerDependency` (а не `dependency`)
- [ ] Клас модуля має назву `TitanFooModule` (відповідає офіційній конвенції іменування)
- [ ] `forRoot(options)` повертає `DynamicModule` із явно визначеними `providers` / `exports`
- [ ] `forRootAsync(options)` реалізовано, якщо параметри можуть надходити з іншого модуля
- [ ] Усі публічні експорти зібрано в `index.ts`; нічого не просочується через глибокі імпорти
- [ ] Кожен DI-токен типізовано (`createToken<T>(name)`)
- [ ] Основний сервіс декоровано `@Injectable()`
- [ ] Хуки життєвого циклу (`onInit` / `onDestroy` на провайдерах; `onStart` / `onStop` на класах `@Module`) реалізовано там, де цього вимагає стан
- [ ] Інтерфейс параметрів повністю задокументовано через JSDoc
- [ ] README відповідає структурі офіційного модуля
- [ ] Індикатор справності експортовано, якщо модуль керує зовнішньою залежністю
- [ ] Набір тестів покриває базовий сценарій, життєвий цикл і випадки помилок

## Публікація {#publishing}

Перевірте вміст пакета перед публікацією власного модуля. Оберіть реєстр, у якому ви контролюєте область видимості (scope). [Читачі Omnitron](../../getting-started/package-registry.md#access) мають доступ лише на завантаження.

```bash
pnpm build
npm pack --dry-run
```

Для включення до документації Titan:

1. Додайте запис у розділ [Модулі спільноти](../modules/community.mdx) з URL-адресою пакета та коротким однорядковим описом призначення.
2. Відкрийте PR до `omnitron-dev/omni` із посиланням на ваш репозиторій, зазначенням зобов'язань щодо супроводу та посиланнями на документацію і тести.

## Практичний приклад — завершений `titan-foo` {#worked-example--complete-titan-foo}

Зберемо все разом:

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

Використання споживачем:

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

Споживач, який використовує ваш модуль, не повинен помічати різниці між офіційним модулем і модулем спільноти. Саме такий рівень якості є орієнтиром.

## Дивіться також {#see-also}

- [Система модулів / Визначення модулів](./defining-modules.md) — основи роботи з модулями
- [Система модулів / Динамічні модулі](./dynamic-modules.md) — патерни forRoot / forRootAsync
- [Модулі спільноти](../modules/community.mdx) — як зареєструвати ваш модуль у каталозі
- [Тестування / Модулі](../testing/modules.md) — написання надійних тестів для вашого модуля
