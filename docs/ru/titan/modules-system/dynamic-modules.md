---
sidebar_position: 2
id: "ru/titan/modules-system/dynamic-modules"
slug: "/ru/docs/titan/modules-system/dynamic-modules"
title: "Динамические модули"
description: "Модули, принимающие конфигурацию — forRoot, forFeature, асинхронные фабрики."
locale: "ru"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "9cd1e09fcb47e308"
---

# Динамические модули {#dynamic-modules}

Динамический модуль — это модуль, создаваемый функцией. Используйте их,
когда провайдеры модуля зависят от конфигурации, передаваемой вызывающим
кодом.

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

`DynamicModule` — это значение времени выполнения; статический декоратор
`@Module({})` на классе нужен лишь для того, чтобы класс распознавался как
модуль.

## `forRoot` и `forFeature` {#forroot-vs-forfeature}

Широко принятое соглашение:

- **`forRoot(options)`** — вызывается один раз на приложение, в корневом модуле.
  Настраивает модуль глобально.
- **`forFeature(options)`** — вызывается многократно. Возвращает срез,
  относящийся к конкретной фиче и ограниченный областью видимости
  импортирующего модуля.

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

Не каждому динамическому модулю нужны оба метода. В большинстве случаев
достаточно только `forRoot`.

## Асинхронные динамические модули — `forRootAsync` {#async-dynamic-modules--forrootasync}

Используйте этот подход, когда сама конфигурация поступает из асинхронных
источников (удалённый сервис конфигурации, менеджер секретов, файл для
конкретного окружения):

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

Функция `useFactory` вызывается один раз при запуске приложения с
разрешёнными зависимостями из `inject`. Возвращаемое ею значение становится
значением, привязанным к `CACHE_OPTIONS`.

## Глобальные модули {#global-modules}

Параметр `global: true` в `DynamicModule` делает его экспорты видимыми
каждому модулю приложения без необходимости указывать их в `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Используйте с осторожностью — глобальные модули предназначены для
инфраструктуры фреймворка (`ConfigModule`, `LoggerModule`). Доменные модули
должны требовать явного импорта.

## Композиция опций между вызовами `forRoot` {#composing-options-across-forroot-calls}

Некоторым модулям требуется композиция (например, несколько секретов JWT или
несколько подключений к базе данных). В этом случае применяется паттерн:
один раз `forRoot` и многократно `forFeature`:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Обычно реализация устроена так:

- `forRoot` регистрирует подключение *по умолчанию* и реестр подключений.
- `forFeature` регистрирует *дополнительное* подключение в реестре и
  предоставляет сервис уровня фичи, который его использует.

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

Этот шаблон хорошо масштабируется: каждый модуль экосистемы в
`@omnitron-dev/titan-*` построен по этому же скелету.

> **Типобезопасные хелперы для провайдеров и модулей:** `@omnitron-dev/titan/nexus`
> также экспортирует `defineFactory`, `defineClass`, `defineValue`,
> `defineExisting`, `defineProviders`, `createAsyncOptionsProvider`,
> `createServiceProvider`, `createAliasProvider` и `ModuleBuilder` /
> `moduleBuilder` для создания строго типизированных массивов провайдеров и
> динамических модулей без ручного шаблонного кода.

## Антипаттерны {#anti-patterns}

- **Конфигурация в константах уровня модуля.** Если ваш модуль читает
  `process.env.X` на этапе загрузки файла, вы теряете гибкость настройки,
  которую дают динамические модули. Читайте конфигурацию внутри `forRoot`
  (чтобы вызывающий код мог её переопределить) или через `ConfigService`.
- **Мутирование опций после `forRoot`.** Опции становятся провайдером
  `useValue` и фиксируются на этапе регистрации. Для изменения конфигурации
  используйте горячую перезагрузку модуля [Конфигурация](../configuration/overview.md).
- **Смешивание семантики `forRoot` и `forFeature`.** Если вашему модулю не
  нужна конфигурация уровня фичи, не придумывайте `forFeature` — это лишь
  раздувает поверхность API без всякой пользы.
