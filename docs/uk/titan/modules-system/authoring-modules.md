---
sidebar_position: 4
id: "uk/titan/modules-system/authoring-modules"
slug: "/uk/docs/titan/modules-system/authoring-modules"
title: "Створення модуля"
description: "Як створити, запакувати та опублікувати модуль Titan для поширення у спільноті."
locale: "uk"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# Створення модуля {#authoring-a-module}

Це канонічний рецепт створення модуля Titan. Кожен офіційний пакет `titan-*` побудований за цим шаблоном, і будь-який модуль від спільноти, вартий уваги, дотримується такої самої структури.

Мета — **модуль, який виглядає і поводиться як офіційний**: типізовані параметри `forRoot`, сервіси з підтримкою життєвого циклу, експортовані токени, документація у звичному форматі та готовність до підключення в наявний застосунок без несподіванок.

## Що означає «модуль» у Titan {#what-a-module-means-in-titan}

Модуль — це клас із декоратором `@Module`, який:

1. **Оголошує провайдери** — сервіси, які він додає до контейнера.
2. **Оголошує експорти** — провайдери, видимі для модулів, що його імпортують.
3. **За потреби надає статичну фабрику `forRoot` (та `forRootAsync`)**, яка повертає `DynamicModule`, налаштовуючи свої провайдери на основі переданих параметрів.

Такий патерн дає змогу кожному застосунку Titan формувати власний набір модулів із потрібною конфігурацією — той самий код, різні прив'язки.

## Структура пакета {#package-skeleton}

Почніть із такої структури:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — клас @Module + forRoot
  - `foo.service.ts` — основний сервіс, доступний споживачам
  - `foo.types.ts` — публічні типи (параметри, інтерфейси)
  - `foo.tokens.ts` — DI-токени для кожного експорту
  - `foo.decorators.ts` — необов'язково: декоратори, якщо потрібні
  - `index.ts` — публічний barrel-файл
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Основне в `package.json` {#packagejson-essentials}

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

**Завжди** оголошуйте `@omnitron-dev/titan` у `peerDependency` — ніколи як звичайну залежність. Інакше споживач отримає дві копії фреймворку, і DI непомітно зламається.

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

Узвичаєне іменування:

- Назва інтерфейсу = `I` + назва модуля + `ModuleOptions`
- Асинхронний варіант = те саме + `Async`
- Кожне поле задокументовано через JSDoc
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

Токени виносять в окремий файл, щоб споживачі могли імпортувати їх без підтягування реалізації.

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

**Ключові правила:**

- `@Injectable()`, щоб контейнер міг його розв'язати.
- Інжектуйте об'єкт параметрів через виділений токен; **ніколи** не інжектуйте `IFooModuleOptions` напряму.
- Інжектуйте логер, щоб споживачі бачили, що робить ваш модуль.
- Реалізуйте хуки життєвого циклу провайдерів (`OnInit`, `OnDestroy` / `dispose`) у ваших сервісах, якщо вони утримують ресурси, та хуки модуля (`onStart`, `onStop`) у класі `@Module` (`IModule`), коли модуль керує зовнішніми життєвими циклами.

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

**`@Module({})` навмисно порожній** на самому класі — методи `forRoot`/`forRootAsync` під час виклику формують `DynamicModule`, що містить фактичний список провайдерів.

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

Експортуйте лише те, що справді є публічним. Внутрішні допоміжні утиліти не експортуються.

## Крок 6 — напишіть README для споживачів {#step-6--write-the-consumer-facing-readme}

README — це публічний контракт. Використовуйте цей шаблон (ту саму структуру має кожен офіційний модуль):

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

## Необов'язково — патерни асинхронних параметрів {#optional--async-options-patterns}

Для модулів, параметри яких потрібно завантажувати з `ConfigModule` або іншого асинхронного джерела, `forRootAsync` підтримує кілька фабрик:

### `useFactory` (найпоширеніший) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — для фабрик із власними залежностями {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — коли клас фабрики вже зареєстровано як провайдер {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Необов'язково — декоратори {#optional--decorators}

Якщо вашому модулю стануть у пригоді декоратори (наприклад, `@FooCache`, `@FooLog`), розмістіть їх у `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Або для декораторів на рівні методів дотримуйтеся патерну `createMethodInterceptor` з `@omnitron-dev/titan/decorators`.

## Необов'язково — індикатор стану (health indicator) {#optional--health-indicator}

Якщо ваш модуль взаємодіє із зовнішньою залежністю, додайте індикатор стану, щоб споживачі могли зареєструвати його в [`titan-health`](../modules/health.mdx):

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

## Чекліст конвенцій модуля {#module-conventions-checklist}

Коли ваш модуль готовий до публікації, перевірте:

- [ ] `@omnitron-dev/titan` вказано у `peerDependency` (а не `dependency`)
- [ ] Клас модуля має назву `TitanFooModule` (відповідає офіційному іменуванню)
- [ ] `forRoot(options)` повертає `DynamicModule` з явно заданими `providers` / `exports`
- [ ] `forRootAsync(options)` реалізовано, якщо параметри можуть надходити з іншого модуля
- [ ] Усі публічні експорти зібрано в `index.ts`; нічого не витікає через глибокі імпорти
- [ ] Кожен DI-токен типізовано (`createToken<T>(name)`)
- [ ] Основний сервіс позначено декоратором `@Injectable()`
- [ ] Хуки життєвого циклу (`onInit` / `onDestroy` на провайдерах; `onStart` / `onStop` на класах `@Module`) реалізовано там, де цього вимагає стан
- [ ] Інтерфейс параметрів повністю задокументовано через JSDoc
- [ ] README відповідає структурі офіційних модулів
- [ ] Індикатор стану експортовано, якщо модуль керує зовнішньою залежністю
- [ ] Набір тестів покриває успішні сценарії, життєвий цикл та обробку помилок

## Публікація {#publishing}

Перевірте вміст пакета перед публікацією власного модуля. Оберіть реєстр, у якому ви контролюєте scope. [Читачі Omnitron](../../getting-started/package-registry.md#access) мають доступ лише для завантаження.

```bash
pnpm build
npm pack --dry-run
```

Щоб додати модуль до документації Titan:

1. Додайте запис у розділ [Модулі спільноти](../modules/community.mdx) із посиланням на пакет і однорядковим описом призначення.
2. Відкрийте PR у репозиторій `omnitron-dev/omni` з посиланням на ваш репозиторій, підтвердженням готовності до супроводу та посиланнями на документацію й тести.

## Практичний приклад — повний `titan-foo` {#worked-example--complete-titan-foo}

Збираємо все разом:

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

Споживач:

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

Споживач, який використовує ваш модуль, не повинен мати змоги відрізнити його від офіційного. Це і є стандарт якості.

## Див. також {#see-also}

- [Система модулів / Визначення модулів](./defining-modules.md) — основи модулів
- [Система модулів / Динамічні модулі](./dynamic-modules.md) — патерни forRoot / forRootAsync
- [Модулі спільноти](../modules/community.mdx) — як зареєструвати свій модуль у каталозі
- [Тестування / Модулі](../testing/modules.md) — як писати тести для модуля, на які зможуть покластися споживачі
