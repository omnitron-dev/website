---
sidebar_position: 2
id: "ru/titan/modules-system/dynamic-modules"
slug: "/ru/docs/titan/modules-system/dynamic-modules"
title: "Динамические модули"
description: "Модули, принимающие конфигурацию — forRoot, forFeature и асинхронные фабрики."
locale: "ru"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# Динамические модули {#dynamic-modules}

Динамический модуль — это модуль, создаваемый функцией. Используйте такие модули, когда провайдеры модуля зависят от конфигурации, передаваемой вызывающей стороной.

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

## Сравнение `forRoot` и `forFeature` {#forroot-vs-forfeature}

Широко принятое соглашение:

- **`forRoot(options)`** — вызывается один раз на приложение, в корневом модуле. Настраивает модуль глобально.
- **`forFeature(options)`** — вызывается многократно. Возвращает срез для конкретной функциональной области, ограниченный областью видимости импортирующего модуля.

```typescript
@Module({
  imports: [
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),                                                     // once, global
    UsersModule,                                            // imports DatabaseModule.forFeature internally
    OrdersModule,                                           // imports DatabaseModule.forFeature internally
  ],
})
export class AppModule {}

// Inside UsersModule:
@Module({
  imports: [
    DatabaseModule.forFeature([UsersRepository]),           // @Repository classes
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

Не каждому динамическому модулю нужны оба метода. В большинстве случаев достаточно одного `forRoot`.

## Асинхронные динамические модули — `forRootAsync` {#async-dynamic-modules--forrootasync}

Используйте этот подход, когда сама конфигурация поступает из асинхронных источников (удалённого сервиса конфигурации, менеджера секретов, файла для конкретного окружения):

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

Функция `useFactory` вызывается один раз при запуске с разрешёнными зависимостями из `inject`. Возвращаемое ею значение привязывается к `CACHE_OPTIONS`.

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

## Компоновка параметров между вызовами `forRoot` {#composing-options-across-forroot-calls}

Некоторые модули объявляют именованные ресурсы вместе в `forRoot` и привязывают функциональные срезы в `forFeature`. В случае `DatabaseModule` несколько именованных подключений объявляются в `forRoot({ connections })` (поддерживаются диалекты `'postgres'`, `'mysql'` и `'sqlite'`), тогда как `forFeature([...])` регистрирует классы `@Repository` для этих подключений:

```typescript
DatabaseModule.forRoot({
  connections: {
    default: { dialect: 'postgres', connection: env.DATABASE_URL },
    reports: { dialect: 'sqlite',   connection: './reports.db' },
  },
})

DatabaseModule.forFeature([UsersRepository])
DatabaseModule.forFeature([ReportsRepository])
```

Обычно реализация устроена так:

- `forRoot` регистрирует *основное* подключение (и все именованные подключения) в реестре подключений.
- `forFeature` регистрирует *дополнительное* подключение в реестре и предоставляет сервис уровня функциональной области, который его использует.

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

Этот шаблон хорошо масштабируется: каждый модуль экосистемы в `@omnitron-dev/titan-*` строится по такому же каркасу.

> **Типобезопасные вспомогательные средства для провайдеров и модулей:** `@omnitron-dev/titan/nexus` также экспортирует `defineFactory`, `defineClass`, `defineValue`, `defineExisting`, `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`, `createAliasProvider` и `ModuleBuilder` / `moduleBuilder` для создания строго типизированных массивов провайдеров и динамических модулей без ручного шаблонного кода.

## Антипаттерны {#anti-patterns}

- **Конфигурация в константах уровня модуля.** Если ваш модуль считывает `process.env.X` во время загрузки файла, вы теряете гибкость настройки, которую дают динамические модули. Читайте конфигурацию внутри `forRoot` (чтобы вызывающая сторона могла её переопределить) или через `ConfigService`.
- **Изменение параметров после `forRoot`.** Параметры становятся провайдером `useValue`; они замораживаются в момент регистрации. Чтобы изменить конфигурацию, используйте горячую перезагрузку модуля [Конфигурация](../configuration/overview.md).
- **Смешивание семантики `forRoot` и `forFeature`.** Если вашему модулю не нужна конфигурация уровня функциональной области, не придумывайте `forFeature` — это лишь расширяет поверхность API без какой-либо пользы.
