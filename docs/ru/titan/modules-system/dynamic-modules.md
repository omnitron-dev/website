---
sidebar_position: 2
id: "ru/titan/modules-system/dynamic-modules"
slug: "/ru/docs/titan/modules-system/dynamic-modules"
title: "Динамические модули"
description: "Модули, принимающие конфигурацию — forRoot, forFeature и асинхронные фабрики."
locale: "ru"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e9197e46911211b8"
---

# Динамические модули {#dynamic-modules}

Динамический модуль — это модуль, создаваемый функцией. Используйте его в случаях, когда провайдеры модуля зависят от конфигурации, передаваемой вызывающей стороной.

## Структура {#the-shape}

Динамический модуль возвращает дескриптор `DynamicModule`:

```typescript
import { type DynamicModule, Module } from '@omnitron-dev/titan';

@Module({})
export class CacheModule {
  static forRoot(options: ICacheOptions): DynamicModule {
    return {
      module: CacheModule,
      providers: [
        { provide: CACHE_OPTIONS, useValue: options },
        CacheService,
      ],
      exports: [CacheService],
      global: false,
    };
  }
}
```

`DynamicModule` — это значение времени выполнения; статический декоратор `@Module({})` на классе нужен лишь для того, чтобы класс распознавался как модуль.

## `forRoot` и `forFeature` {#forroot-vs-forfeature}

Широко распространённое соглашение:

- **`forRoot(options)`** — вызывается один раз на приложение, в корневом модуле. Настраивает модуль глобально.
- **`forFeature(options)`** — вызывается многократно. Возвращает срез для конкретной функциональности, ограниченный областью видимости импортирующего модуля.

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature({ entities: [User, UserSession] }),
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

Не каждому динамическому модулю нужны оба метода. В большинстве случаев достаточно одного `forRoot`.

## Асинхронные динамические модули — `forRootAsync` {#async-dynamic-modules--forrootasync}

Используйте этот подход, когда сама конфигурация поступает из асинхронных источников (удалённый сервис конфигурации, менеджер секретов, файл для конкретной среды окружения):

```typescript
@Module({})
export class CacheModule {
  static forRootAsync(options: IAsyncCacheOptions): DynamicModule {
    return {
      module: CacheModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: CACHE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        CacheService,
      ],
      exports: [CacheService],
    };
  }
}
```

На стороне вызывающего кода:

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [ConfigService],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

Функция `useFactory` вызывается один раз на этапе инициализации с разрешёнными зависимостями из `inject`. Возвращаемое ею значение связывается с токеном `CACHE_OPTIONS`.

## Глобальные модули {#global-modules}

Установка `global: true` в `DynamicModule` делает его экспорты видимыми для каждого модуля в приложении без необходимости указывать `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Используйте с осторожностью — глобальные модули предназначены для инфраструктуры фреймворка (`ConfigModule`, `LoggerModule`). Доменные модули должны требовать явного импорта.

## Композиция параметров между вызовами `forRoot` {#composing-options-across-forroot-calls}

Некоторым модулям требуется композиция (например, несколько секретов JWT или несколько подключений к базе данных). Паттерн заключается в однократном вызове `forRoot` и многократных вызовах `forFeature`:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Обычно реализация устроена так:

- `forRoot` регистрирует подключение *по умолчанию* и реестр подключений.
- `forFeature` регистрирует *дополнительное* подключение в реестре и предоставляет сервис с областью видимости функциональности, который его использует.

## Создание динамического модуля {#authoring-a-dynamic-module}

Канонический шаблон:

```typescript
import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

export interface IMyModuleOptions {
  apiKey: string;
  timeout?: number;
}

// Hand-write the async-options shape, or use ModuleAsyncOptions from
// '@omnitron-dev/titan/nexus'. There is no IAsyncOptions / createOptionsToken
// export — use createToken<T>(name) for the options token.
export interface IMyModuleAsyncOptions {
  imports?: any[];
  useFactory: (...args: any[]) => IMyModuleOptions | Promise<IMyModuleOptions>;
  inject?: any[];
}

const MY_MODULE_OPTIONS = createToken<IMyModuleOptions>('MyModuleOptions');

@Module({})
export class MyModule {
  static forRoot(options: IMyModuleOptions): DynamicModule {
    return {
      module: MyModule,
      providers: [
        { provide: MY_MODULE_OPTIONS, useValue: options },
        MyService,
      ],
      exports: [MyService],
    };
  }

  static forRootAsync(options: IMyModuleAsyncOptions): DynamicModule {
    return {
      module: MyModule,
      imports: options.imports ?? [],
      providers: [
        {
          provide: MY_MODULE_OPTIONS,
          useFactory: options.useFactory,
          inject:     options.inject ?? [],
        },
        MyService,
      ],
      exports: [MyService],
    };
  }
}

@Injectable()
export class MyService {
  constructor(@Inject(MY_MODULE_OPTIONS) private readonly options: IMyModuleOptions) {}
}
```

Этот шаблон хорошо масштабируется: каждый модуль экосистемы в `@omnitron-dev/titan-*` построен на основе такого же каркаса.

## Антипаттерны {#anti-patterns}

- **Конфигурация в константах уровня модуля.** Если ваш модуль читает `process.env.X` во время загрузки файла, вы теряете гибкость настройки, которую дают динамические модули. Читайте конфигурацию внутри `forRoot` (чтобы вызывающая сторона могла её переопределить) или через `ConfigService`.
- **Мутация параметров после `forRoot`.** Параметры становятся провайдером `useValue` и замораживаются во время регистрации. Чтобы изменять конфигурацию, используйте горячую перезагрузку модуля [Конфигурация](../configuration/overview.md).
- **Смешивание семантики `forRoot` и `forFeature`.** Если вашему модулю не нужна конфигурация на уровне отдельной функциональности, не придумывайте `forFeature` — это лишь увеличивает поверхность API без какой-либо пользы.
